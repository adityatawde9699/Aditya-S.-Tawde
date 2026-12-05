import {
  certifications,
  currentWork,
  education,
  experiences,
  projects,
  skills,
} from '../db/schema.js';
import { CATEGORY_LABELS, PROJECT_CATEGORIES } from '../lib/categories.js';

/**
 * Declarative descriptors that drive the generic CMS CRUD UI. Each field maps
 * a form key to a Drizzle column property name plus an input type used for both
 * rendering and coercion.
 */

export type FieldType =
  | 'text'
  | 'textarea'
  | 'number'
  | 'boolean'
  | 'select'
  | 'date'
  | 'url'
  | 'json'
  | 'lines' // string[] edited as one item per line
  | 'slug';

export type Field = {
  key: string; // Drizzle column property AND form field name
  label: string;
  type: FieldType;
  required?: boolean;
  options?: string[];
  optionLabels?: Record<string, string>; // shown instead of the stored value
  help?: string;
};

export type Resource = {
  slug: string;
  label: string;
  table: any;
  fields: Field[];
  listColumns: string[];
  hasTechStack?: boolean; // projects only — M2M tech stack editor
  readOnly?: boolean; // contact inbox
  orderBy?: string; // column property to order the list by
};

export const RESOURCES: Record<string, Resource> = {
  projects: {
    slug: 'projects',
    label: 'Projects',
    table: projects,
    orderBy: 'order',
    listColumns: ['title', 'category', 'isFeatured', 'status', 'order'],
    fields: [
      { key: 'title', label: 'Title', type: 'text', required: true },
      { key: 'slug', label: 'URL id', type: 'slug', required: true, help: 'Lowercase words joined by hyphens, e.g. amadeus-ai. Case studies live at /systems/<URL id>.' },
      { key: 'category', label: 'Category', type: 'select', required: true, options: [...PROJECT_CATEGORIES], optionLabels: CATEGORY_LABELS, help: 'Groups the project in the archive filters.' },
      { key: 'status', label: 'Status', type: 'select', options: ['PUBLISHED', 'DRAFT'], optionLabels: { PUBLISHED: 'Published', DRAFT: 'Draft' }, help: 'Drafts are hidden from the site.' },
      { key: 'isFeatured', label: 'Case study (shown under Selected systems)', type: 'boolean', help: 'Off: listed in the archive only.' },
      { key: 'order', label: 'Order', type: 'number', help: 'Lower numbers come first.' },
      { key: 'description', label: 'Summary', type: 'textarea', required: true, help: 'One sentence. Archive rows show this; case studies use the subtitle below.' },
      { key: 'techList', label: 'Tech stack', type: 'lines', help: 'One technology per line, in display order.' },
      { key: 'githubLink', label: 'GitHub link', type: 'url' },
      { key: 'liveLink', label: 'Live / demo link', type: 'url' },
      { key: 'blogLink', label: 'Blog post link (optional)', type: 'url', help: 'A post about this project, e.g. on https://coffeenme.vercel.app/. Shown as "Read the blog post" on the site. Leave empty if there is none.' },
      { key: 'sourceNote', label: 'Note when there is no GitHub link', type: 'text', help: 'e.g. Source unavailable' },
      { key: 'subtitle', label: 'Case study: subtitle', type: 'text' },
      { key: 'categoryDisplay', label: 'Case study: category label', type: 'text', help: 'e.g. Generative AI / RAG' },
      { key: 'statusLabel', label: 'Case study: development status', type: 'text', help: 'e.g. Iterating, Building, Evaluated' },
      { key: 'problem', label: 'Case study: problem', type: 'textarea' },
      { key: 'system', label: 'Case study: system', type: 'textarea' },
      { key: 'built', label: 'Case study: what was built', type: 'textarea' },
      { key: 'notes', label: 'Case study: key notes', type: 'lines', help: 'One per line.' },
      { key: 'flow', label: 'Case study: system flow steps', type: 'lines', help: 'One step per line, in order.' },
      { key: 'visual', label: 'Case study: diagram', type: 'select', options: ['runtime', 'classification', 'finance', 'planner', 'lunar', 'map', 'support', 'reader'] },
      { key: 'detail', label: 'Case study: diagram caption', type: 'text' },
      { key: 'caseChallenge', label: 'Case study page: challenge', type: 'textarea' },
      { key: 'caseApproach', label: 'Case study page: design approach', type: 'textarea' },
      { key: 'caseImplementation', label: 'Case study page: what I built', type: 'textarea' },
      { key: 'caseBoundaries', label: 'Case study page: constraints & status', type: 'textarea' },
      { key: 'seoDescription', label: 'Search engine description', type: 'textarea', help: 'About 150 characters. Used for Google and link previews.' },
    ],
  },
  skills: {
    slug: 'skills',
    label: 'Skills',
    table: skills,
    orderBy: 'order',
    listColumns: ['name', 'category', 'order'],
    fields: [
      { key: 'name', label: 'Name', type: 'text', required: true },
      { key: 'category', label: 'Group', type: 'text', required: true, help: 'The heading it appears under, e.g. AI / ML, Backend, Data. Use the exact same text for every skill in a group.' },
      { key: 'order', label: 'Order', type: 'number' },
    ],
  },
  education: {
    slug: 'education',
    label: 'Education',
    table: education,
    orderBy: 'order',
    listColumns: ['degree', 'institution', 'startDate', 'order'],
    fields: [
      { key: 'degree', label: 'Degree', type: 'text', required: true, help: 'e.g. B.Tech' },
      { key: 'field', label: 'Field of study', type: 'text' },
      { key: 'institution', label: 'Institution', type: 'text', required: true },
      { key: 'location', label: 'Location / university', type: 'text' },
      { key: 'startDate', label: 'Start date', type: 'date', required: true, help: 'Shown as month and year.' },
      { key: 'endDate', label: 'End date', type: 'date', help: 'Leave empty while in progress.' },
      { key: 'order', label: 'Order', type: 'number' },
    ],
  },
  certifications: {
    slug: 'certifications',
    label: 'Certifications',
    table: certifications,
    orderBy: 'order',
    listColumns: ['name', 'issuer', 'isProfessional', 'order'],
    fields: [
      { key: 'name', label: 'Name', type: 'text', required: true },
      { key: 'issuer', label: 'Issuer', type: 'text', required: true },
      { key: 'isProfessional', label: 'Headline professional certificate', type: 'boolean', help: 'Shown on its own above the list. Use for one entry only.' },
      { key: 'dateLabel', label: 'Date', type: 'text', help: 'As shown on the site, e.g. July 2026. Optional.' },
      { key: 'courses', label: 'Number of courses', type: 'number', help: 'For multi-course certificates; 0 to hide.' },
      { key: 'url', label: 'Verify URL', type: 'url' },
      { key: 'order', label: 'Order', type: 'number' },
    ],
  },
  experiences: {
    slug: 'experiences',
    label: 'Experience',
    table: experiences,
    orderBy: 'order',
    listColumns: ['title', 'order', 'isVisible'],
    fields: [
      { key: 'title', label: 'Title (not shown on the site)', type: 'text', required: true },
      {
        key: 'category',
        label: 'Category',
        type: 'select',
        options: ['hackathons', 'engineering', 'academic', 'education'],
      },
      { key: 'icon', label: 'Icon (emoji)', type: 'text' },
      {
        key: 'color',
        label: 'Color',
        type: 'select',
        options: ['purple', 'cyan', 'green', 'pink', 'orange'],
      },
      {
        key: 'items',
        label: 'Items (JSON)',
        type: 'json',
        help: 'Shown under Activities & milestones: [{"name": "...", "date": "02 / 2026", "detail": "..."}]',
      },
      { key: 'order', label: 'Order', type: 'number' },
      { key: 'isVisible', label: 'Visible', type: 'boolean' },
    ],
  },
  'current-work': {
    slug: 'current-work',
    label: 'Currently building',
    table: currentWork,
    orderBy: 'order',
    listColumns: ['name', 'focus', 'status', 'order', 'isVisible'],
    fields: [
      { key: 'name', label: 'Name', type: 'text', required: true },
      { key: 'focus', label: 'Focus', type: 'text', help: 'e.g. Computer vision' },
      { key: 'status', label: 'Status', type: 'text', help: 'e.g. Building, Learning' },
      { key: 'projectSlug', label: 'Linked project URL id', type: 'slug', help: 'Optional; links to that case study.' },
      { key: 'order', label: 'Order', type: 'number' },
      { key: 'isVisible', label: 'Visible', type: 'boolean' },
    ],
  },
};

/** Raised when a submitted CMS value is invalid; rendered as a 400. */
export class FieldError extends Error {
  constructor(public field: Field, message: string) {
    super(`${field.label}: ${message}`);
    this.name = 'FieldError';
  }
}

const SAFE_URL_RE = /^(https?:\/\/|mailto:|\/(?!\/))/i;

/**
 * Coerce and validate a raw form value to the typed value for its field.
 * Throws FieldError instead of letting bad input reach the database.
 */
export function coerceField(field: Field, raw: string | undefined): unknown {
  const value = (raw ?? '').trim();
  if (field.required && field.type !== 'boolean' && value === '') {
    throw new FieldError(field, 'is required.');
  }
  switch (field.type) {
    case 'boolean':
      return raw === 'on' || raw === 'true';
    case 'number': {
      if (value === '') return 0;
      const n = Number(value);
      if (!Number.isFinite(n)) throw new FieldError(field, 'must be a number.');
      return n;
    }
    case 'json': {
      if (value === '') return [];
      try {
        return JSON.parse(value);
      } catch {
        throw new FieldError(field, 'is not valid JSON.');
      }
    }
    case 'date': {
      if (value === '') return null;
      if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || Number.isNaN(Date.parse(value))) {
        throw new FieldError(field, 'must be a date (YYYY-MM-DD).');
      }
      return value;
    }
    case 'url':
      if (value !== '' && !SAFE_URL_RE.test(value)) {
        throw new FieldError(field, 'must start with http://, https://, mailto: or /.');
      }
      return value;
    case 'lines':
      return (raw ?? '').split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
    case 'slug':
      if (value === '') return null;
      if (!/^[a-z0-9]+(?:[-.][a-z0-9]+)*$/.test(value)) {
        throw new FieldError(field, 'use lowercase letters, numbers and hyphens only.');
      }
      return value;
    case 'select':
      if (value !== '' && field.options && !field.options.includes(value)) {
        throw new FieldError(field, `must be one of ${field.options.join(', ')}.`);
      }
      return value;
    case 'text':
    case 'textarea':
    default:
      return raw ?? '';
  }
}
