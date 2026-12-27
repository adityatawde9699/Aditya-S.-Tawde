import { asc } from 'drizzle-orm';

import { db } from '../db/client.js';
import type { CaseChallenge, CaseFeature, CaseImage, CaseResult, CaseStep } from '../db/schema.js';
import {
  certifications,
  currentWork,
  education,
  experiences,
  projects,
  siteIntro,
  skills,
  workHabits,
} from '../db/schema.js';
import { toCategory } from './categories.js';

/**
 * Site content in the exact shape the portfolio renders
 * (mirrors client/src/data/contentShape.js, version 1).
 */
export const CONTENT_VERSION = 1;

export type FeaturedProject = {
  id: string; category: string; title: string; subtitle: string; categoryDisplay: string; status: string;
  problem: string; system: string; built: string; techStack: string[]; notes: string[]; flow: string[];
  detail: string; visual: string; seoDescription: string; githubLink: string | null; liveLink: string | null;
  blogLink?: string | null;
  liveAccess: string;
  role: string;
  screen: { url: string; alt: string; caption: string } | null;
  figures: string;
  statement: string; overview: string; accent: string;
  features: CaseFeature[]; results: CaseResult[]; challenges: CaseChallenge[]; lessons: string[]; future: CaseFeature[];
  flowDetails: CaseStep[]; gallery: CaseImage[]; code: { text: string; caption: string } | null;
  /** ISO time of the last CMS edit; used for sitemap <lastmod>. */
  updatedAt?: string;
  caseStudy: { challenge: string; approach: string; implementation: string; boundaries: string };
};
export type ArchiveProject = {
  id: string; category: string; title: string; purpose: string; techStack: string[];
  githubLink: string | null; liveLink: string | null; liveAccess: string; blogLink?: string | null; sourceNote: string;
};
export type SiteContent = {
  version: number;
  intro: { hero: string; focus: string[]; workSubtitle: string; workStatement: string };
  habits: { title: string; detail: string }[];
  featured: FeaturedProject[];
  archive: ArchiveProject[];
  skills: { title: string; badges: string[] }[];
  professionalCertification: { name: string; issuer: string; date: string; courses: number | null } | null;
  certifications: { name: string; issuer: string; date: string; courses: number | null; url: string | null }[];
  activities: { name: string; date: string; detail: string }[];
  currentWork: { name: string; focus: string; status: string; projectId: string | null }[];
  education: { degree: string; field: string; institution: string; location: string; start: string; end: string }[];
};

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const ACTIVITIES_TITLE = 'Activities & milestones';

/** "June 2024" -> "2024-06-01"; anything unparseable -> null. */
export function monthYearToDate(label: string): string | null {
  const match = /^([A-Za-z]+)\s+(\d{4})$/.exec(label.trim());
  if (!match) return null;
  const month = MONTHS.findIndex((m) => m.toLowerCase() === match[1].toLowerCase());
  return month < 0 ? null : `${match[2]}-${String(month + 1).padStart(2, '0')}-01`;
}

/** "2024-06-01" -> "June 2024". */
export function dateToMonthYear(value: string | null): string {
  if (!value) return '';
  const [year, month] = value.split('-').map(Number);
  return MONTHS[month - 1] ? `${MONTHS[month - 1]} ${year}` : '';
}

/** Content -> database rows (in display order). */
export function contentToRows(content: SiteContent) {
  const featuredRows = content.featured.map((p, i) => ({
    slug: p.id, title: p.title, description: p.subtitle, status: 'PUBLISHED', isFeatured: true, order: i + 1,
    category: toCategory(p.category),
    subtitle: p.subtitle, categoryDisplay: p.categoryDisplay, statusLabel: p.status,
    problem: p.problem, system: p.system, built: p.built, techList: p.techStack, notes: p.notes, flow: p.flow,
    detail: p.detail, visual: p.visual, seoDescription: p.seoDescription,
    githubLink: p.githubLink, liveLink: p.liveLink, liveAccess: p.liveAccess || 'open', blogLink: p.blogLink ?? null,
    caseChallenge: p.caseStudy.challenge, caseApproach: p.caseStudy.approach,
    caseImplementation: p.caseStudy.implementation, caseBoundaries: p.caseStudy.boundaries,
    role: p.role ?? '', figures: p.figures || 'screen',
    statement: p.statement ?? '', overview: p.overview ?? '', accent: p.accent ?? '',
    features: p.features ?? [], results: p.results ?? [], challenges: p.challenges ?? [], lessons: p.lessons ?? [], future: p.future ?? [],
    flowDetails: p.flowDetails ?? [], gallery: p.gallery ?? [], codeSnippet: p.code?.text ?? '', codeCaption: p.code?.caption ?? '',
    screenUrl: p.screen?.url ?? '', screenAlt: p.screen?.alt ?? '', screenCaption: p.screen?.caption ?? '',
  }));
  const archiveRows = content.archive.map((p, i) => ({
    slug: p.id, title: p.title, description: p.purpose, status: 'PUBLISHED', isFeatured: false, order: 100 + i,
    category: toCategory(p.category), techList: p.techStack, githubLink: p.githubLink, liveLink: p.liveLink, liveAccess: p.liveAccess || 'open', blogLink: p.blogLink ?? null, sourceNote: p.sourceNote,
  }));
  const certificationRows = [
    ...(content.professionalCertification ? [{
      name: content.professionalCertification.name, issuer: content.professionalCertification.issuer,
      dateLabel: content.professionalCertification.date, courses: content.professionalCertification.courses,
      isProfessional: true, order: 0,
    }] : []),
    ...content.certifications.map((c, i) => ({
      name: c.name, issuer: c.issuer, dateLabel: c.date, courses: c.courses, url: c.url, isProfessional: false, order: i + 1,
    })),
  ];
  let skillOrder = 0;
  const skillRows = content.skills.flatMap((group) => group.badges.map((name) => ({ name, category: group.title, order: ++skillOrder })));
  const experienceRows = content.activities.length
    ? [{ title: ACTIVITIES_TITLE, category: 'engineering', icon: '', color: 'cyan', items: content.activities, order: 1, isVisible: true }]
    : [];
  const educationRows = content.education.map((e, i) => ({
    degree: e.degree, field: e.field, institution: e.institution, location: e.location,
    startDate: monthYearToDate(e.start) ?? '2000-01-01', endDate: monthYearToDate(e.end), order: i + 1,
  }));
  const currentWorkRows = content.currentWork.map((w, i) => ({
    name: w.name, focus: w.focus, status: w.status, projectSlug: w.projectId, order: i + 1, isVisible: true,
  }));
  const introRows = content.intro ? [content.intro] : [];
  const habitRows = (content.habits ?? []).map((h, i) => ({ title: h.title, detail: h.detail, order: i + 1, isVisible: true }));
  return { introRows, habitRows, projectRows: [...featuredRows, ...archiveRows], certificationRows, skillRows, experienceRows, educationRows, currentWorkRows };
}

type Rows = {
  intro: (typeof siteIntro.$inferSelect)[];
  habits: (typeof workHabits.$inferSelect)[];
  projects: (typeof projects.$inferSelect)[];
  certifications: (typeof certifications.$inferSelect)[];
  skills: (typeof skills.$inferSelect)[];
  experiences: (typeof experiences.$inferSelect)[];
  education: (typeof education.$inferSelect)[];
  currentWork: (typeof currentWork.$inferSelect)[];
};

const byOrder = <T extends { order: number; id: number }>(a: T, b: T) => a.order - b.order || a.id - b.id;
const slugify = (value: string) => value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** Database rows -> content. Drafts and hidden rows are left out. */
export function rowsToContent(rows: Rows): SiteContent {
  const published = rows.projects.filter((p) => p.status === 'PUBLISHED').sort(byOrder);
  const groups = new Map<string, string[]>();
  for (const s of [...rows.skills].sort(byOrder)) {
    const list = groups.get(s.category) ?? [];
    list.push(s.name);
    groups.set(s.category, list);
  }
  const certs = [...rows.certifications].sort(byOrder);
  const professional = certs.find((c) => c.isProfessional);
  return {
    version: CONTENT_VERSION,
    intro: {
      hero: rows.intro[0]?.hero ?? '', focus: rows.intro[0]?.focus ?? [],
      workSubtitle: rows.intro[0]?.workSubtitle ?? '', workStatement: rows.intro[0]?.workStatement ?? '',
    },
    habits: rows.habits.filter((h) => h.isVisible).sort(byOrder).map((h) => ({ title: h.title, detail: h.detail })),
    featured: published.filter((p) => p.isFeatured).map((p) => ({
      id: p.slug || slugify(p.title) || `project-${p.id}`, category: toCategory(p.category), title: p.title, subtitle: p.subtitle || p.description,
      categoryDisplay: p.categoryDisplay, status: p.statusLabel, problem: p.problem, system: p.system, built: p.built,
      techStack: p.techList, notes: p.notes, flow: p.flow, detail: p.detail, visual: p.visual, seoDescription: p.seoDescription,
      githubLink: p.githubLink || null, liveLink: p.liveLink || null, liveAccess: p.liveAccess || 'open', blogLink: p.blogLink || null,
      role: p.role.trim(), figures: p.figures || 'screen',
      screen: p.screenUrl ? { url: p.screenUrl, alt: p.screenAlt, caption: p.screenCaption } : null,
      statement: p.statement, overview: p.overview, accent: p.accent,
      features: p.features, results: p.results, challenges: p.challenges, lessons: p.lessons, future: p.future,
      flowDetails: p.flowDetails, gallery: p.gallery, code: p.codeSnippet.trim() ? { text: p.codeSnippet, caption: p.codeCaption } : null,
      updatedAt: p.updatedAt instanceof Date ? p.updatedAt.toISOString() : undefined,
      caseStudy: { challenge: p.caseChallenge, approach: p.caseApproach, implementation: p.caseImplementation, boundaries: p.caseBoundaries },
    })),
    archive: published.filter((p) => !p.isFeatured).map((p) => ({
      id: p.slug || slugify(p.title) || `project-${p.id}`, category: toCategory(p.category), title: p.title, purpose: p.description, techStack: p.techList,
      githubLink: p.githubLink || null, liveLink: p.liveLink || null, liveAccess: p.liveAccess || 'open', blogLink: p.blogLink || null, sourceNote: p.sourceNote,
    })),
    skills: [...groups].map(([title, badges]) => ({ title, badges })),
    professionalCertification: professional
      ? { name: professional.name, issuer: professional.issuer, date: professional.dateLabel || dateToMonthYear(professional.dateIssued), courses: professional.courses }
      : null,
    certifications: certs.filter((c) => !c.isProfessional).map((c) => ({
      name: c.name, issuer: c.issuer, date: c.dateLabel || dateToMonthYear(c.dateIssued), courses: c.courses, url: c.url || null,
    })),
    activities: [...rows.experiences].filter((e) => e.isVisible).sort(byOrder).flatMap((e) => (Array.isArray(e.items) ? e.items : []))
      .map((item) => ({ name: String(item?.name ?? ''), date: String(item?.date ?? ''), detail: String(item?.detail ?? '') }))
      .filter((item) => item.name),
    currentWork: [...rows.currentWork].filter((w) => w.isVisible).sort(byOrder).map((w) => ({
      name: w.name, focus: w.focus, status: w.status, projectId: w.projectSlug || null,
    })),
    education: [...rows.education].sort(byOrder).map((e) => ({
      degree: e.degree, field: e.field, institution: e.institution, location: e.location || e.description,
      start: dateToMonthYear(e.startDate), end: dateToMonthYear(e.endDate),
    })),
  };
}

export async function getContent(): Promise<SiteContent> {
  const [p, c, s, e, ed, w, i, h] = await Promise.all([
    db.select().from(projects).orderBy(asc(projects.order)),
    db.select().from(certifications),
    db.select().from(skills),
    db.select().from(experiences),
    db.select().from(education),
    db.select().from(currentWork),
    db.select().from(siteIntro).orderBy(asc(siteIntro.id)).limit(1),
    db.select().from(workHabits),
  ]);
  return rowsToContent({ projects: p, certifications: c, skills: s, experiences: e, education: ed, currentWork: w, intro: i, habits: h });
}

/**
 * Replace all site content in one transaction (neon-http batch). Contact
 * messages, admin users and tech stacks are left untouched.
 */
export async function importContent(content: SiteContent): Promise<void> {
  if (content.version !== CONTENT_VERSION || !content.featured?.length) {
    throw new Error('Refusing to import: content file is missing or has an unexpected version.');
  }
  const r = contentToRows(content);
  // One HTTP batch = one transaction: either everything is replaced or nothing.
  await db.batch([
    db.delete(projects),
    db.delete(certifications),
    db.delete(skills),
    db.delete(experiences),
    db.delete(education),
    db.delete(currentWork),
    db.delete(siteIntro),
    db.delete(workHabits),
    db.insert(projects).values(r.projectRows),
    db.insert(certifications).values(r.certificationRows),
    db.insert(skills).values(r.skillRows),
    ...(r.experienceRows.length ? [db.insert(experiences).values(r.experienceRows)] : []),
    ...(r.educationRows.length ? [db.insert(education).values(r.educationRows)] : []),
    ...(r.introRows.length ? [db.insert(siteIntro).values(r.introRows)] : []),
    ...(r.habitRows.length ? [db.insert(workHabits).values(r.habitRows)] : []),
    ...(r.currentWorkRows.length ? [db.insert(currentWork).values(r.currentWorkRows)] : []),
  ] as unknown as Parameters<typeof db.batch>[0]);
}
