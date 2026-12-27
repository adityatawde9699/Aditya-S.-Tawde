// Saves the database content to src/data/content.generated.json, so prerendered
// pages show exactly what is in the CMS. There is no other source: if the API
// cannot be reached the build stops, and the last published site stays online.
// `--optional` (npm run dev) only warns; the page then asks the API itself.
import { readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { normalizeContent } from '../src/data/contentShape.js';

const out = resolve(dirname(fileURLToPath(import.meta.url)), '../src/data/content.generated.json');
const DEFAULT_ORIGIN = 'https://portfolio-backend-jblq.onrender.com';
const optional = process.argv.includes('--optional');
const base = (process.env.API_ORIGIN || process.env.VITE_API_URL || DEFAULT_ORIGIN).trim().replace(/\/+$/, '').replace(/\/api$/, '');

async function read() {
  // CI builds without the network from the copy in the repository. Never for a real deployment.
  if (process.env.CONTENT_FILE && !process.env.VERCEL) return JSON.parse(await readFile(process.env.CONTENT_FILE, 'utf8'));
  const response = await fetch(`${base}/api/portfolio/content/`, { signal: AbortSignal.timeout(60000) });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
}

async function main() {
  // Allow for a free-tier backend waking up.
  for (let attempt = 1; attempt <= (optional ? 1 : 3); attempt++) {
    try {
      const raw = await read();
      const content = normalizeContent(raw);
      if (!content) throw new Error('response did not match the content shape');
      // Publishing against a server that is not updated yet would blank the introduction.
      if (!raw.intro) {
        if (!optional) throw new Error('the server is older than this site; deploy the server first');
        console.warn('Content: the server does not send the introduction yet; deploy the server to see it.');
      }
      await writeFile(out, `${JSON.stringify(content)}\n`);
      console.log(`Content: ${content.featured.length} case studies and ${content.archive.length} archive projects from ${process.env.CONTENT_FILE && !process.env.VERCEL ? process.env.CONTENT_FILE : 'the CMS'}.`);
      return;
    } catch (error) {
      console.warn(`Content: attempt ${attempt} failed (${error.message}).`);
    }
  }
  if (optional) return;
  await rm(out, { force: true });
  console.error('Content: no usable content from the CMS (see above), so nothing was built.');
  process.exit(1);
}
await main();
