import assert from 'node:assert/strict';
import { readFile, access } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Window } from 'happy-dom';
import { FEATURED, PUBLIC_PATHS, SITE_URL } from '../dist-ssr/entry-server.js';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'dist');
const titles = new Set();
const manifest = JSON.parse(await readFile(resolve(root, '.vite/manifest.json'), 'utf8'));
const styles = new Set(Object.values(manifest).flatMap(entry => entry.css || []));

for (const path of [...PUBLIC_PATHS, '/404']) {
  const file = path === '/' ? 'index.html' : `${path.slice(1)}.html`;
  const window = new Window();
  const document = new window.DOMParser().parseFromString(await readFile(resolve(root, file), 'utf8'), 'text/html');
  assert.equal(document.querySelectorAll('h1').length, 1, `${path}: one visible page heading`);
  assert.equal(document.querySelectorAll('[hidden][id^="S:"]').length, 0, `${path}: every section is in place without JavaScript`);
  assert.ok(!titles.has(document.title), `${path}: unique title`);
  titles.add(document.title);
  assert.equal(document.querySelectorAll('link[rel="canonical"]').length, 1, `${path}: one canonical`);
  assert.equal(document.querySelector('link[rel="canonical"]').getAttribute('href'), `${SITE_URL}${path}`);
  const description = document.querySelector('meta[name="description"]').content;
  assert.ok(description.length > 50, `${path}: descriptive summary`);
  assert.equal(document.querySelector('meta[property="og:title"]').content, document.title);
  assert.equal(document.querySelector('meta[name="twitter:title"]').content, document.title);
  assert.equal(document.querySelector('meta[property="og:description"]').content, description);
  assert.equal(document.querySelector('meta[name="twitter:description"]').content, description);
  assert.equal(document.querySelector('meta[property="og:url"]').content, `${SITE_URL}${path}`);
  assert.equal(document.querySelectorAll('script[type="application/ld+json"]').length, 1);
  const schema = JSON.parse(document.querySelector('#portfolio-schema').textContent);
  assert.equal(schema['@context'], 'https://schema.org');
  assert.ok(schema['@graph'].some(item => item['@type'] === 'Person'));
  const page = schema['@graph'].find(item => item.url === `${SITE_URL}${path}` && item['@id']?.endsWith('#webpage'));
  if (path !== '/404') {
    assert.equal(page.name, document.title);
    assert.equal(page.description, description);
    assert.equal(document.querySelector('meta[name="robots"]').content, 'index, follow');
  } else assert.equal(document.querySelector('meta[name="robots"]').content, 'noindex, follow');
  for (const style of styles) assert.ok(document.querySelector(`link[rel="stylesheet"][href="/${style}"]`), `${path}: static styles for ${style}`);
  for (const element of document.querySelectorAll('img[src], script[src], link[rel="stylesheet"], a[download]')) {
    const resource = element.getAttribute('src') || element.getAttribute('href');
    if (resource?.startsWith('/')) await access(resolve(root, resource.slice(1)));
  }
  if (path === '/') {
    assert.ok(document.querySelectorAll('#experience ol li').length > 0, 'Course certificates are rendered');
    assert.equal(document.querySelectorAll('#projects article a[href^="/systems/"]').length, PUBLIC_PATHS.filter(item => item.startsWith('/systems/')).length, 'Every case study is in the home page row');
    assert.ok(document.querySelector('a[href="/Aditya_Tawde_Resume.pdf"]'));
    assert.ok(document.querySelector('a[download][href="/Aditya_Tawde_Resume.docx"]'));
    await access(resolve(root, 'Aditya_Tawde_Resume.pdf'));
  }
  // Pages carry the database text: every system on the home page, every note on its case study.
  for (const project of FEATURED) {
    if (path === '/') assert.ok(document.getElementById(project.id).textContent.includes(project.problem), `${project.id}: stored problem on the home page`);
    if (path === `/systems/${project.id}`) {
      // Notes that start with a number give way to the detailed results, when there are any.
      const notes = project.notes.filter(note => !project.results.length || !/^\d/.test(note));
      const texts = [...notes, project.statement, ...project.results.map(row => row.label), ...project.features.map(row => row.text), ...project.flowDetails.map(row => row.text)];
      for (const text of texts) assert.ok(document.body.textContent.includes(text), `${project.id}: "${text}" is on its case study`);
    }
  }
  await window.happyDOM.close();
}
const sitemap = await readFile(resolve(root, 'sitemap.xml'), 'utf8');
const locations = [...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map(match => match[1]);
assert.deepEqual(locations.sort(), PUBLIC_PATHS.map(path => `${SITE_URL}${path}`).sort());
console.log(`SEO checks passed: ${PUBLIC_PATHS.length} public pages, 404 metadata, static content/assets, and sitemap.`);
