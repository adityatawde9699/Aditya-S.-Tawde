import { writeFileSync } from 'node:fs';

import { getContent } from '../lib/content.js';

/**
 * Copies the current site content from the database to src/db/content.json,
 * which fills an empty database (see seed.ts) and is the test data. Read-only.
 */
const { version, featured, ...rest } = await getContent();
const content = { version, featured: featured.map(({ updatedAt: _omit, ...project }) => project), ...rest };
writeFileSync(new URL('./content.json', import.meta.url), `${JSON.stringify(content, null, 2)}\n`);
console.log(`Exported ${featured.length} case studies and ${rest.archive.length} archive projects.`);
process.exit(0);
