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
import { ACCENTS, CATEGORY_LABELS, FIGURE_OPTIONS, IMAGE_KINDS, IMAGE_PLACES, LIVE_ACCESS, PROJECT_CATEGORIES, WORK_STATES } from '../lib/categories.js';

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
  | 'code' // textarea kept exactly as typed
  | 'url'
  | 'image' // https:// link or a path on the site
  | 'json'
  | 'lines' // string[] edited as one item per line
  | 'rows' // objects edited as one per line, parts separated by |
  | 'slug';

/** One part of a `rows` line, in the order it is typed. */
export type Column = {
  key: string;
  label: string;
  required?: boolean;
  image?: boolean; // https:// link or a path on the site
  options?: readonly string[]; // stored values; the first is used when left out
  optionLabels?: Record<string, string>; // what is typed and shown instead
};

export type Field = {
  key: string; // Drizzle column property AND form field name
  label: string;
  type: FieldType;
  required?: boolean;
  options?: string[];
  optionLabels?: Record<string, string>; // shown instead of the stored value
  help?: string;
  columns?: Column[]; // rows only
  section?: string; // heading shown above this field in the form
};

export type Resource = {
  slug: string;
  label: string;
  table: any;
  fields: Field[];
  listColumns: string[];
  hasTechStack?: boolean; // projects only — M2M tech stack editor
  singleton?: boolean; // one row, edited as a single form
  readOnly?: boolean; // contact inbox
  orderBy?: string; // column property to order the list by
};

const STATE_LABELS = { built: 'Built', progress: 'In progress', planned: 'Planned', research: 'Research idea' };
const STATE = (first: string): Column => ({
  key: 'state', label: 'state', optionLabels: STATE_LABELS,
  options: [first, ...WORK_STATES.filter((state) => state !== first)],
});

export const RESOURCES: Record<string, Resource> = {
  introduction: {
    slug: 'introduction',
    label: 'Introduction',
    table: siteIntro,
    singleton: true,
    listColumns: [],
    fields: [
      { key: 'hero', label: 'Hero introduction', type: 'textarea', required: true, help: 'The paragraph under your name at the top of the home page.' },
      { key: 'focus', label: 'Focus', type: 'lines', help: 'One per line, shown at the bottom of the hero. Leave empty to hide the list.' },
      { key: 'workStatement', label: 'How I work: large sentence', type: 'textarea', help: 'Leave empty to hide it.' },
      { key: 'workSubtitle', label: 'How I work: note beside the heading', type: 'text' },
    ],
  },
  habits: {
    slug: 'habits',
    label: 'How I work',
    table: workHabits,
    orderBy: 'order',
    listColumns: ['title', 'detail', 'order', 'isVisible'],
    fields: [
      { key: 'title', label: 'Title', type: 'text', required: true, help: 'e.g. Build systems' },
      { key: 'detail', label: 'Text', type: 'textarea', required: true, help: 'One or two sentences.' },
      { key: 'order', label: 'Order', type: 'number', help: 'Four fit on one line.' },
      { key: 'isVisible', label: 'Visible', type: 'boolean' },
    ],
  },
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
      { key: 'liveAccess', label: 'Live link: visitors', type: 'select', options: [...LIVE_ACCESS], optionLabels: { open: 'Can open it straight away', 'sign-in': 'Need to sign in first', hidden: 'Hide the link for now' }, help: 'Hiding keeps the address here, e.g. while a demo is down.' },
      { key: 'blogLink', label: 'Blog post link (optional)', type: 'url', help: 'A post about this project, e.g. on https://coffeenme.vercel.app/. Shown as "Read the blog post" on the site. Leave empty if there is none.' },
      { key: 'sourceNote', label: 'Note when there is no GitHub link', type: 'text', help: 'e.g. Source unavailable' },
      { key: 'subtitle', label: 'Case study: subtitle', type: 'text', section: 'Case study: summary and home page' },
      { key: 'categoryDisplay', label: 'Case study: category label', type: 'text', help: 'e.g. Generative AI / RAG' },
      { key: 'statusLabel', label: 'Case study: development status', type: 'text', help: 'e.g. Iterating, Building, Evaluated' },
      { key: 'problem', label: 'Case study: problem', type: 'textarea' },
      { key: 'system', label: 'Case study: system', type: 'textarea' },
      { key: 'built', label: 'Case study: what was built', type: 'textarea' },
      { key: 'notes', label: 'Case study: key notes', type: 'lines', help: 'One per line. A line that starts with a number, e.g. "94.75% recorded test accuracy", is shown as a large result; the first one leads on the home page.' },
      { key: 'flow', label: 'Case study: system flow steps', type: 'lines', help: 'One step per line, in order.' },
      { key: 'statement', label: 'Opening sentence', type: 'textarea', section: 'Case study page: opening', help: 'One sentence under the name: what it is and why it matters. The subtitle is used when this is empty.' },
      { key: 'accent', label: 'Accent colour', type: 'select', options: [...ACCENTS], optionLabels: { '': 'None (black and white)', amber: 'Amber', sage: 'Sage', blue: 'Blue', clay: 'Clay', violet: 'Violet' }, help: 'Used only for small marks on this page.' },
      { key: 'role', label: 'Case study: your role', type: 'textarea', help: 'What you did, e.g. "Solo project" or "Team of 4: I built the matching pipeline". Leave empty to hide it.' },
      { key: 'figures', label: 'Case study: figures', type: 'select', options: [...FIGURE_OPTIONS], optionLabels: { screen: 'Screenshot first, diagram second', diagram: 'Diagram first, screenshot second', 'screen-only': 'Screenshot only', 'diagram-only': 'Diagram only' }, help: 'Only what exists is shown: the diagram needs system flow steps, the screenshot needs an image.' },
      { key: 'screenUrl', label: 'Case study: screenshot', type: 'image', help: 'An https:// image link, or a file on the site such as /images/screens/sonara.webp. Best at 1600 × 1012 pixels; other shapes are fitted inside that frame. Leave empty for none.' },
      { key: 'screenAlt', label: 'Case study: screenshot description', type: 'text', help: 'What the image shows, for people using a screen reader.' },
      { key: 'screenCaption', label: 'Case study: screenshot caption', type: 'text', help: 'Shown under the image. Say so if the data in it is sample data.' },
      { key: 'visual', label: 'Case study: diagram', type: 'select', options: ['runtime', 'classification', 'finance', 'planner', 'lunar', 'map', 'support', 'reader'], optionLabels: { runtime: 'Steps from top to bottom', classification: 'Steps that narrow to a result', finance: 'Stack of entries', planner: 'Staggered steps', lunar: 'Linked pairs of steps', map: 'Stops along a route', support: 'Two-way steps', reader: 'Lines read one by one' }, help: 'Only the drawing style. Everything written in it comes from "system flow steps" above.' },
      { key: 'detail', label: 'Case study: diagram caption', type: 'text' },
      { key: 'overview', label: 'Overview', type: 'textarea', section: 'Case study page: sections', help: 'What it is and who it is for. Leave a blank line between paragraphs. "What was built" is used when this is empty.' },
      { key: 'caseChallenge', label: 'The problem: detail', type: 'textarea', help: 'Follows the "problem" text above.' },
      { key: 'caseApproach', label: 'The approach', type: 'textarea' },
      { key: 'flowDetails', label: 'System architecture: what each step does', type: 'rows', columns: [{ key: 'step', label: 'step', required: true }, { key: 'text', label: 'what it does', required: true }], help: 'Use the exact step names from "system flow steps".' },
      { key: 'caseImplementation', label: 'Implementation', type: 'textarea' },
      { key: 'features', label: 'Implementation: features', type: 'rows', columns: [{ key: 'text', label: 'feature', required: true }, STATE('built')] },
      { key: 'gallery', label: 'Implementation: images and video', type: 'rows', columns: [
        { key: 'url', label: 'link', required: true, image: true },
        { key: 'kind', label: 'kind', required: true, options: IMAGE_KINDS },
        { key: 'alt', label: 'what it shows', required: true },
        { key: 'caption', label: 'caption' },
        { key: 'place', label: 'size', options: IMAGE_PLACES },
      ], help: 'Call something a screenshot only if it is the real product. "before" and "after" on two lines in a row make a pair.' },
      { key: 'codeSnippet', label: 'Implementation: code', type: 'code' },
      { key: 'codeCaption', label: 'Implementation: code caption', type: 'text' },
      { key: 'challenges', label: 'Challenges & solutions', type: 'rows', columns: [{ key: 'problem', label: 'problem', required: true }, { key: 'tried', label: 'what failed first' }, { key: 'fix', label: 'solution', required: true }], help: 'Leave the middle part empty when nothing failed first: problem | | solution.' },
      { key: 'results', label: 'Results & evaluation', type: 'rows', columns: [{ key: 'value', label: 'figure', required: true }, { key: 'label', label: 'what it is', required: true }, { key: 'method', label: 'how it was measured' }], help: 'Marked "Measured" only when you say how. When empty, the key notes that start with a number are used.' },
      { key: 'lessons', label: 'What I learned', type: 'lines', help: 'One per line.' },
      { key: 'caseBoundaries', label: 'What I learned: limits and status', type: 'textarea' },
      { key: 'future', label: 'Future direction', type: 'rows', columns: [{ key: 'text', label: 'next step', required: true }, STATE('planned')] },
      { key: 'seoDescription', label: 'Search engine description', type: 'textarea', section: 'Search engines', help: 'About 150 characters. Used for Google and link previews.' },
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
      { key: 'projectSlug', label: 'Linked project URL id', type: 'slug', help: 'Marks that project as being worked on now. Leave empty for something you are learning; it is then named below the project list.' },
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

const IMAGE_RE = /^(https:\/\/[^\s/]|\/(?![/\\]))\S*$/i;

const shown = (column: Column, value: string) => column.optionLabels?.[value] ?? value;

/** Stored rows -> the text edited in the form. Empty parts at the end are left out. */
export function formatRows(field: Field, value: unknown): string {
  return (Array.isArray(value) ? value : [])
    .map((row) => (field.columns ?? []).map((column) => shown(column, String(row?.[column.key] ?? ''))).join(' | ').replace(/(\s*\|\s*)+$/, ''))
    .join('\n');
}

/** One line of the form -> an object, or a FieldError naming the line. */
function parseRow(field: Field, line: string, index: number): Record<string, string> {
  const columns = field.columns ?? [];
  const parts = line.split('|').map((part) => part.trim());
  const fail = (message: string) => new FieldError(field, `line ${index + 1} ${message}`);
  if (parts.length > columns.length) throw fail(`has ${parts.length} parts; use ${columns.map((c) => c.label).join(' | ')}.`);
  return Object.fromEntries(columns.map((column, i) => {
    const part = parts[i] ?? '';
    if (part === '') {
      if (column.required) throw fail(`needs “${column.label}” (part ${i + 1}).`);
      return [column.key, column.options?.[0] ?? ''];
    }
    if (column.image && !IMAGE_RE.test(part)) throw fail('needs a link that starts with https:// or / and has no spaces.');
    if (!column.options) return [column.key, part];
    const option = column.options.find((value) => [value, shown(column, value)].some((name) => name.toLowerCase() === part.toLowerCase()));
    if (!option) throw fail(`has “${part}”; use ${column.options.map((value) => shown(column, value)).join(', ')}.`);
    return [column.key, option];
  }));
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
    case 'image':
      // The site is served over https, so a plain http image would be blocked.
      if (value !== '' && !IMAGE_RE.test(value)) {
        throw new FieldError(field, 'must start with https:// or / and contain no spaces.');
      }
      return value;
    case 'rows':
      return (raw ?? '').split(/\r?\n/).map((line) => line.trim()).filter(Boolean).map((line, i) => parseRow(field, line, i));
    case 'code':
      return (raw ?? '').replace(/\r\n/g, '\n').replace(/^\n+|\s+$/g, '');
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
