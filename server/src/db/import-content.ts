import { readFileSync } from 'node:fs';

import { importContent, type SiteContent } from '../lib/content.js';

/**
 * Replaces the site content in the database with src/db/content.json
 * (exported from the client's bundled data by client/scripts/export-content.mjs).
 * Contact messages and admin users are not touched.
 *
 *   npm run db:dump            # back up first
 *   npm run db:import-content -- --yes
 */
async function main() {
  if (!process.argv.includes('--yes')) {
    console.error('This replaces all projects, skills, certifications, education, activities and current work.\nBack up with `npm run db:dump`, then re-run with --yes.');
    process.exit(1);
  }
  const content = JSON.parse(readFileSync(new URL('./content.json', import.meta.url), 'utf8')) as SiteContent;
  await importContent(content);
  console.log(`Imported ${content.featured.length} case studies, ${content.archive.length} archive projects, ${content.certifications.length + (content.professionalCertification ? 1 : 0)} certifications.`);
}

main().then(() => process.exit(0)).catch((err) => {
  console.error('Import failed:', err);
  process.exit(1);
});
