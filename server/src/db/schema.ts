import { relations } from 'drizzle-orm';
import {
  boolean,
  date,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  serial,
  text,
  timestamp,
  varchar,
} from 'drizzle-orm/pg-core';

/**
 * Drizzle schema mirroring the original Django models in
 * server/portfolio/models.py. Table/column names are kept explicit so the
 * schema is self-documenting and independent of Django's naming.
 */

export const techStacks = pgTable('tech_stacks', {
  id: serial('id').primaryKey(),
  name: varchar('name', { length: 100 }).notNull(),
  iconClass: varchar('icon_class', { length: 100 }).notNull().default(''),
  isVisible: boolean('is_visible').notNull().default(true),
});

export const projects = pgTable('projects', {
  id: serial('id').primaryKey(),
  title: varchar('title', { length: 200 }).notNull(),
  description: text('description').notNull(),
  status: varchar('status', { length: 10 }).notNull().default('PUBLISHED'),
  category: varchar('category', { length: 20 }).notNull().default('WEB'),
  imageUrl: text('image_url'),
  githubLink: text('github_link'),
  liveLink: text('live_link'),
  // Whether the live link shows, and how it is labelled; see LIVE_ACCESS in lib/categories.ts.
  liveAccess: varchar('live_access', { length: 10 }).notNull().default('open'),
  // Optional write-up about the project (e.g. a post on the blog).
  blogLink: text('blog_link'),
  order: integer('order').notNull().default(0),
  isFeatured: boolean('is_featured').notNull().default(false),
  // Site content (see client/src/data/contentShape.js). `slug` is the public
  // URL id (/systems/<slug>); lists are stored in display order.
  slug: varchar('slug', { length: 100 }).unique(),
  subtitle: text('subtitle').notNull().default(''),
  categoryDisplay: varchar('category_display', { length: 100 }).notNull().default(''),
  statusLabel: varchar('status_label', { length: 40 }).notNull().default(''),
  problem: text('problem').notNull().default(''),
  system: text('system').notNull().default(''),
  built: text('built').notNull().default(''),
  techList: jsonb('tech_list').$type<string[]>().notNull().default([]),
  notes: jsonb('notes').$type<string[]>().notNull().default([]),
  flow: jsonb('flow').$type<string[]>().notNull().default([]),
  detail: text('detail').notNull().default(''),
  visual: varchar('visual', { length: 20 }).notNull().default(''),
  seoDescription: text('seo_description').notNull().default(''),
  caseChallenge: text('case_challenge').notNull().default(''),
  caseApproach: text('case_approach').notNull().default(''),
  caseImplementation: text('case_implementation').notNull().default(''),
  caseBoundaries: text('case_boundaries').notNull().default(''),
  // What the owner did on the project, e.g. "Solo project". Hidden when empty.
  role: text('role').notNull().default(''),
  // A real screen of the project: https:// link or a path on the site.
  screenUrl: text('screen_url').notNull().default(''),
  screenAlt: text('screen_alt').notNull().default(''),
  screenCaption: text('screen_caption').notNull().default(''),
  // Which figures show, and which comes first; see FIGURE_OPTIONS in lib/categories.ts.
  figures: varchar('figures', { length: 20 }).notNull().default('screen'),
  // Case study page. Every field is optional; the page hides what is empty.
  statement: text('statement').notNull().default(''),
  overview: text('overview').notNull().default(''),
  features: jsonb('features').$type<CaseFeature[]>().notNull().default([]),
  results: jsonb('results').$type<CaseResult[]>().notNull().default([]),
  challenges: jsonb('challenges').$type<CaseChallenge[]>().notNull().default([]),
  lessons: jsonb('lessons').$type<string[]>().notNull().default([]),
  future: jsonb('future').$type<CaseFeature[]>().notNull().default([]),
  flowDetails: jsonb('flow_details').$type<CaseStep[]>().notNull().default([]),
  gallery: jsonb('gallery').$type<CaseImage[]>().notNull().default([]),
  codeSnippet: text('code_snippet').notNull().default(''),
  codeCaption: text('code_caption').notNull().default(''),
  accent: varchar('accent', { length: 20 }).notNull().default(''),
  sourceNote: varchar('source_note', { length: 100 }).notNull().default(''),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

/** Parts of a case study that are lists; see CASE_ROWS in lib/categories.ts for the allowed values. */
export type CaseFeature = { text: string; state: string };
export type CaseResult = { value: string; label: string; method: string };
export type CaseChallenge = { problem: string; tried: string; fix: string };
export type CaseStep = { step: string; text: string };
export type CaseImage = { url: string; kind: string; alt: string; caption: string; place: string };

/** Many-to-many join between projects and tech stacks. */
export const projectTechStacks = pgTable(
  'project_tech_stacks',
  {
    projectId: integer('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    techStackId: integer('tech_stack_id')
      .notNull()
      .references(() => techStacks.id, { onDelete: 'cascade' }),
  },
  (t) => [primaryKey({ columns: [t.projectId, t.techStackId] })],
);

export const education = pgTable('education', {
  id: serial('id').primaryKey(),
  institution: varchar('institution', { length: 200 }).notNull(),
  degree: varchar('degree', { length: 200 }).notNull(),
  startDate: date('start_date').notNull(),
  endDate: date('end_date'),
  description: text('description').notNull().default(''),
  field: varchar('field', { length: 200 }).notNull().default(''),
  location: varchar('location', { length: 200 }).notNull().default(''),
  order: integer('order').notNull().default(0),
});

export const skills = pgTable('skills', {
  id: serial('id').primaryKey(),
  name: varchar('name', { length: 100 }).notNull(),
  category: varchar('category', { length: 40 }).notNull().default('OTHER'),
  order: integer('order').notNull().default(0),
});

export const certifications = pgTable('certifications', {
  id: serial('id').primaryKey(),
  name: varchar('name', { length: 200 }).notNull(),
  issuer: varchar('issuer', { length: 200 }).notNull(),
  dateIssued: date('date_issued'),
  description: text('description').notNull().default(''),
  url: text('url'),
  imageUrl: text('image_url'),
  dateLabel: varchar('date_label', { length: 40 }).notNull().default(''),
  courses: integer('courses'),
  isProfessional: boolean('is_professional').notNull().default(false),
  order: integer('order').notNull().default(0),
});

export type ExperienceItem = { name: string; date: string; detail: string };

export const experiences = pgTable('experiences', {
  id: serial('id').primaryKey(),
  title: varchar('title', { length: 200 }).notNull(),
  category: varchar('category', { length: 20 }).notNull().default('engineering'),
  icon: varchar('icon', { length: 10 }).notNull().default('🔬'),
  color: varchar('color', { length: 10 }).notNull().default('purple'),
  items: jsonb('items').$type<ExperienceItem[]>().notNull().default([]),
  order: integer('order').notNull().default(0),
  isVisible: boolean('is_visible').notNull().default(true),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export const contactSubmissions = pgTable('contact_submissions', {
  id: serial('id').primaryKey(),
  name: varchar('name', { length: 100 }).notNull(),
  email: varchar('email', { length: 254 }).notNull(),
  message: text('message').notNull(),
  submittedAt: timestamp('submitted_at', { withTimezone: true }).notNull().defaultNow(),
  isRead: boolean('is_read').notNull().default(false),
});

export const currentWork = pgTable('current_work', {
  id: serial('id').primaryKey(),
  name: varchar('name', { length: 200 }).notNull(),
  focus: varchar('focus', { length: 200 }).notNull().default(''),
  status: varchar('status', { length: 40 }).notNull().default(''),
  projectSlug: varchar('project_slug', { length: 100 }),
  order: integer('order').notNull().default(0),
  isVisible: boolean('is_visible').notNull().default(true),
});

/** The words around the projects. One row; the CMS edits it as a single form. */
export const siteIntro = pgTable('site_intro', {
  id: serial('id').primaryKey(),
  hero: text('hero').notNull().default(''),
  focus: jsonb('focus').$type<string[]>().notNull().default([]),
  workSubtitle: varchar('work_subtitle', { length: 200 }).notNull().default(''),
  workStatement: text('work_statement').notNull().default(''),
});

/** The points under "How I work". */
export const workHabits = pgTable('work_habits', {
  id: serial('id').primaryKey(),
  title: varchar('title', { length: 100 }).notNull(),
  detail: text('detail').notNull().default(''),
  order: integer('order').notNull().default(0),
  isVisible: boolean('is_visible').notNull().default(true),
});

export const adminUsers = pgTable('admin_users', {
  id: serial('id').primaryKey(),
  username: varchar('username', { length: 150 }).notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

// ── Relations ────────────────────────────────────────────────────────────

export const projectsRelations = relations(projects, ({ many }) => ({
  projectTechStacks: many(projectTechStacks),
}));

export const techStacksRelations = relations(techStacks, ({ many }) => ({
  projectTechStacks: many(projectTechStacks),
}));

export const projectTechStacksRelations = relations(projectTechStacks, ({ one }) => ({
  project: one(projects, {
    fields: [projectTechStacks.projectId],
    references: [projects.id],
  }),
  techStack: one(techStacks, {
    fields: [projectTechStacks.techStackId],
    references: [techStacks.id],
  }),
}));

// ── Inferred types ───────────────────────────────────────────────────────

export type Project = typeof projects.$inferSelect;
export type TechStack = typeof techStacks.$inferSelect;
export type Education = typeof education.$inferSelect;
export type Skill = typeof skills.$inferSelect;
export type Certification = typeof certifications.$inferSelect;
export type Experience = typeof experiences.$inferSelect;
export type ContactSubmission = typeof contactSubmissions.$inferSelect;
export type AdminUser = typeof adminUsers.$inferSelect;
