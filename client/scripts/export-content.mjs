// Writes the bundled site content to server/src/db/content.json, the file the
// backend imports into the database (npm run db:import-content in server/).
import { writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { bundledContent } from '../src/data/contentShape.js';

const out = resolve(dirname(fileURLToPath(import.meta.url)), '../../server/src/db/content.json');
await writeFile(out, `${JSON.stringify(bundledContent(), null, 2)}\n`);
console.log(`Wrote ${out}`);
