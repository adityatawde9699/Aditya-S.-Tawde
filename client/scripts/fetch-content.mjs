// Before each build: snapshot the live CMS content into
// src/data/content.generated.json so prerendered pages match the CMS.
// If the backend is unreachable the build still succeeds and the bundled
// content in src/data/projectData.js is used instead.
import { rm, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { normalizeContent } from '../src/data/contentShape.js';

const out = resolve(dirname(fileURLToPath(import.meta.url)), '../src/data/content.generated.json');
const base = (process.env.API_ORIGIN || process.env.VITE_API_URL || '').trim().replace(/\/+$/, '').replace(/\/api$/, '');

async function main() {
  await rm(out, { force: true });
  if (!base || process.env.SKIP_CONTENT_FETCH) {
    console.log('Content: using bundled content (no remote API configured).');
    return;
  }
  // Allow for a free-tier backend waking up.
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const response = await fetch(`${base}/api/portfolio/content/`, { signal: AbortSignal.timeout(60000) });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const content = normalizeContent(await response.json());
      if (!content) throw new Error('response did not match the content shape');
      await writeFile(out, `${JSON.stringify(content)}\n`);
      console.log(`Content: snapshot of ${content.featured.length} case studies and ${content.archive.length} archive projects from the CMS.`);
      return;
    } catch (error) {
      console.warn(`Content: attempt ${attempt} failed (${error.message}).`);
    }
  }
  console.warn('Content: CMS unreachable, building with bundled content.');
}
await main();
