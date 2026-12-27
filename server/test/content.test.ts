import { readFileSync } from 'node:fs';

import { describe, expect, it, vi } from 'vitest';

// These tests cover pure conversions; never open a database connection (CI has no DATABASE_URL).
vi.mock('../src/db/client.js', () => ({ db: {} }));

import { contentToRows, dateToMonthYear, monthYearToDate, rowsToContent, type SiteContent } from '../src/lib/content.js';

const content = JSON.parse(readFileSync(new URL('../src/db/content.json', import.meta.url), 'utf8')) as SiteContent;

/** Simulate the database: apply column defaults and assign ids. */
function asDbRows(content: SiteContent) {
  const r = contentToRows(content);
  let id = 0;
  const withIds = <T extends object>(rows: T[], defaults: Record<string, unknown>) =>
    rows.map((row) => ({ ...defaults, ...row, id: ++id })) as any[];
  return {
    intro: withIds(r.introRows, {}),
    habits: withIds(r.habitRows, {}),
    projects: withIds(r.projectRows, {
      status: 'PUBLISHED', category: 'OTHER', imageUrl: null, githubLink: null, liveLink: null, blogLink: null, slug: null,
      subtitle: '', categoryDisplay: '', statusLabel: '', problem: '', system: '', built: '', techList: [], notes: [], flow: [],
      detail: '', visual: '', seoDescription: '', caseChallenge: '', caseApproach: '', caseImplementation: '', caseBoundaries: '', sourceNote: '',
      role: '', screenUrl: '', screenAlt: '', screenCaption: '', figures: 'screen', liveAccess: 'open',
    }),
    certifications: withIds(r.certificationRows, { dateIssued: null, description: '', url: null, imageUrl: null, dateLabel: '', courses: null }),
    skills: withIds(r.skillRows, {}),
    experiences: withIds(r.experienceRows, {}),
    education: withIds(r.educationRows, { description: '', endDate: null }),
    currentWork: withIds(r.currentWorkRows, {}),
  };
}

describe('site content mapping', () => {
  it('round-trips the bundled content through database rows unchanged', () => {
    // content.json predates blog links; the mapping reports "none" as null.
    const expected = {
      ...content,
      featured: content.featured.map((p) => ({ ...p, blogLink: p.blogLink ?? null })),
      archive: content.archive.map((p) => ({ ...p, blogLink: p.blogLink ?? null })),
    };
    expect(rowsToContent(asDbRows(content))).toEqual(expected);
  });

  it('carries blog links both ways and exposes the last edit time of case studies', () => {
    const withBlog = {
      ...content,
      featured: content.featured.map((p, i) => (i === 0 ? { ...p, blogLink: 'https://coffeenme.vercel.app/posts/a' } : p)),
      archive: content.archive.map((p, i) => (i === 0 ? { ...p, blogLink: 'https://coffeenme.vercel.app/posts/b' } : p)),
    };
    const rows = asDbRows(withBlog);
    rows.projects[0].updatedAt = new Date('2026-11-30T10:00:00Z');
    const out = rowsToContent(rows);
    expect(out.featured[0].blogLink).toBe('https://coffeenme.vercel.app/posts/a');
    expect(out.featured[0].updatedAt).toBe('2026-11-30T10:00:00.000Z');
    expect(out.featured[2].blogLink).toBeNull();
    expect(out.archive[0].blogLink).toBe('https://coffeenme.vercel.app/posts/b');
  });

  it('carries the role, screenshot and figure choice both ways', () => {
    const screen = { url: 'https://example.com/a.webp', alt: 'A dashboard', caption: 'Sample data.' };
    const edited = { ...content, featured: content.featured.map((p, i) => (i === 0 ? { ...p, role: 'Solo project', screen, figures: 'diagram' } : p)) };
    const [first] = rowsToContent(asDbRows(edited)).featured;
    expect(first).toMatchObject({ role: 'Solo project', screen, figures: 'diagram' });
    const rows = asDbRows(edited);
    rows.projects[0].screenUrl = '';
    expect(rowsToContent(rows).featured[0].screen).toBeNull();
  });

  it('carries how the live link is offered both ways', () => {
    const edited = { ...content, featured: content.featured.map((p, i) => (i === 0 ? { ...p, liveAccess: 'hidden' } : p)), archive: content.archive.map((p, i) => (i === 0 ? { ...p, liveAccess: 'sign-in' } : p)) };
    const out = rowsToContent(asDbRows(edited));
    expect([out.featured[0].liveAccess, out.archive[0].liveAccess]).toEqual(['hidden', 'sign-in']);
  });

  it('carries the introduction and visible habits, and stays empty without them', () => {
    const rows = asDbRows(content);
    rows.habits[1].isVisible = false;
    const out = rowsToContent(rows);
    expect(out.intro).toEqual(content.intro);
    expect(out.habits.map((h) => h.title)).toEqual(content.habits.filter((_, i) => i !== 1).map((h) => h.title));
    expect(rowsToContent({ ...rows, intro: [], habits: [] })).toMatchObject({ intro: { hero: '', focus: [], workSubtitle: '', workStatement: '' }, habits: [] });
  });

  it('hides drafts and keeps case studies separate from the archive', () => {
    const rows = asDbRows(content);
    rows.projects[0].status = 'DRAFT';
    const out = rowsToContent(rows);
    expect(out.featured.map((p) => p.id)).not.toContain(content.featured[0].id);
    expect(out.featured).toHaveLength(content.featured.length - 1);
    expect(out.archive).toHaveLength(content.archive.length);
  });

  it('orders projects and groups skills by their CMS order', () => {
    const rows = asDbRows(content);
    rows.projects[1].order = -1;
    expect(rowsToContent(rows).featured[0].id).toBe(content.featured[1].id);
    expect(rowsToContent(rows).skills.map((g) => g.title)).toEqual(content.skills.map((g) => g.title));
  });

  it('converts month labels and dates both ways', () => {
    expect(monthYearToDate('June 2024')).toBe('2024-06-01');
    expect(monthYearToDate('')).toBeNull();
    expect(dateToMonthYear('2024-06-01')).toBe('June 2024');
    expect(dateToMonthYear(null)).toBe('');
  });
});
