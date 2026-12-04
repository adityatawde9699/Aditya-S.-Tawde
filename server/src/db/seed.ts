import { readFileSync } from 'node:fs';

import { eq } from 'drizzle-orm';

import { config } from '../config.js';
import { hashPassword } from '../lib/auth.js';
import { importContent, type SiteContent } from '../lib/content.js';
import { db } from './client.js';
import { adminUsers, projects } from './schema.js';

/**
 * Runs on every Render deploy. Fills an EMPTY database with the site content
 * from src/db/content.json and keeps the admin user in sync with
 * ADMIN_USERNAME / ADMIN_PASSWORD. Existing content is never overwritten:
 * once the database has projects, the CMS is the source of truth.
 * To replace existing content on purpose, use `npm run db:import-content`.
 */
async function ensureAdminUser(): Promise<void> {
  const [existing] = await db.select().from(adminUsers).where(eq(adminUsers.username, config.adminUsername)).limit(1);
  const passwordHash = await hashPassword(config.adminPassword);
  if (existing) {
    await db.update(adminUsers).set({ passwordHash }).where(eq(adminUsers.id, existing.id));
    console.log(`Admin user '${config.adminUsername}' password synced.`);
  } else {
    await db.insert(adminUsers).values({ username: config.adminUsername, passwordHash });
    console.log(`Admin user '${config.adminUsername}' created.`);
  }
}

async function main() {
  const [anyProject] = await db.select({ id: projects.id }).from(projects).limit(1);
  if (anyProject) {
    console.log('Content exists; leaving it to the CMS.');
  } else {
    const content = JSON.parse(readFileSync(new URL('./content.json', import.meta.url), 'utf8')) as SiteContent;
    await importContent(content);
    console.log('Seeded site content from content.json.');
  }
  await ensureAdminUser();
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('Seeding failed:', err);
    process.exit(1);
  });
