/**
 * The shape of the site content the API returns from the database
 * (/portfolio/content/), and its validation. The client holds no content of its
 * own. Plain JS with no Vite features so Node scripts can import it too.
 */
export const CONTENT_VERSION = 1;
/** Whether the home page has a "How I work" section. */
export const hasWorkSection = content => Boolean(content.intro.workStatement || content.habits.length);
export const PROJECT_CATEGORIES = [
  ['GENERATIVE_AI', 'Generative AI'],
  ['MACHINE_LEARNING', 'Machine learning'],
  ['COMPUTER_VISION', 'Computer vision & geospatial'],
  ['AI_RESEARCH', 'AI research & simulation'],
  ['FULL_STACK', 'Full-stack apps'],
  ['MOBILE_DESKTOP', 'Mobile & desktop'],
  ['GAMES_FRONTEND', 'Games & interactive frontends'],
];
const CATEGORY_IDS = PROJECT_CATEGORIES.map(([id]) => id);
export const categoryLabel = id => PROJECT_CATEGORIES.find(([value]) => value === id)?.[1] || 'Full-stack apps';
/** Which figures a case study shows; mirrors FIGURE_OPTIONS in server/src/lib/categories.ts. */
export const FIGURE_OPTIONS = ['screen', 'diagram', 'screen-only', 'diagram-only'];
/** The figures a project shows, in order: its CMS choice, limited to what it has. */
export function figuresFor(project) {
  const existing = ['screen', 'diagram'].filter(key => (key === 'screen' ? project.screen : project.flow.length));
  const only = project.figures.endsWith('-only') && project.figures.replace('-only', '');
  if (existing.includes(only)) return [only];
  return project.figures === 'diagram' ? existing.reverse() : existing;
}
/** How a live link is offered; mirrors LIVE_ACCESS in server/src/lib/categories.ts. */
const LIVE_ACCESS = ['open', 'sign-in', 'hidden'];
/** The live link to show, with its label, or null. */
export function liveLinkFor(project, label = 'Demo') {
  if (!project.liveLink || project.liveAccess === 'hidden') return null;
  return { href: project.liveLink, label: project.liveAccess === 'sign-in' ? `${label} (sign-in needed)` : label };
}
export const DIAGRAM_TYPES = ['runtime', 'classification', 'finance', 'planner', 'lunar', 'map', 'support', 'reader'];

/** What the site starts from until the database content arrives. */
export const EMPTY_CONTENT = {
  version: CONTENT_VERSION, intro: { hero: '', focus: [], workSubtitle: '', workStatement: '' }, habits: [], featured: [], archive: [], skills: [], professionalCertification: null,
  certifications: [], activities: [], currentWork: [], education: [],
};

const text = value => (typeof value === 'string' ? value : '');
const list = value => (Array.isArray(value) ? value.filter(item => typeof item === 'string' && item.trim()) : []);
const link = value => (typeof value === 'string' && /^https?:\/\//i.test(value) ? value : null);
/** https:// image, or a path on this site (never //host). */
const image = value => (typeof value === 'string' && /^(https:\/\/[^\s/]|\/(?![/\\]))\S*$/i.test(value) ? value : null);
function figureFields(p) {
  const url = image(p.screen?.url);
  return {
    role: text(p.role).trim(),
    screen: url ? { url, alt: text(p.screen.alt), caption: text(p.screen.caption) } : null,
    figures: FIGURE_OPTIONS.includes(p.figures) ? p.figures : 'screen',
  };
}
/** Values the CMS can store; mirror server/src/lib/categories.ts. */
export const WORK_STATES = { built: 'Built', progress: 'In progress', planned: 'Planned', research: 'Research idea' };
const IMAGE_KINDS = ['screenshot', 'chart', 'concept', 'video'];
const IMAGE_PLACES = ['half', 'wide', 'before', 'after'];
const ACCENTS = ['amber', 'sage', 'blue', 'clay', 'violet'];
// An unknown state is shown as planned: nothing may claim to be built by mistake.
const work = value => records(value).filter(row => text(row.text)).map(row => ({ text: row.text, state: Object.hasOwn(WORK_STATES, row.state) ? row.state : 'planned' }));
/** The case-study page. Everything is optional, and an older server sends none of it. */
function caseFields(p) {
  return {
    statement: text(p.statement).trim(), overview: text(p.overview).trim(), accent: ACCENTS.includes(p.accent) ? p.accent : '',
    features: work(p.features), future: work(p.future), lessons: list(p.lessons),
    results: records(p.results).filter(row => text(row.value) && text(row.label)).map(row => ({ value: row.value, label: row.label, method: text(row.method) })),
    challenges: records(p.challenges).filter(row => text(row.problem) && text(row.fix)).map(row => ({ problem: row.problem, tried: text(row.tried), fix: row.fix })),
    flowDetails: records(p.flowDetails).filter(row => text(row.step) && text(row.text)).map(row => ({ step: row.step, text: row.text })),
    gallery: records(p.gallery).filter(row => image(row.url)).map(row => ({
      url: row.url, kind: IMAGE_KINDS.includes(row.kind) ? row.kind : 'concept', alt: text(row.alt), caption: text(row.caption),
      place: IMAGE_PLACES.includes(row.place) ? row.place : 'half',
    })),
    code: text(p.code?.text).trim() ? { text: p.code.text, caption: text(p.code.caption) } : null,
  };
}
const liveAccess = value => (LIVE_ACCESS.includes(value) ? value : 'open');
/** ISO timestamp -> "YYYY-MM-DD" (sitemap lastmod); anything else -> null. */
const isoDate = value => (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}/.test(value) && !Number.isNaN(Date.parse(value)) ? value.slice(0, 10) : null);
const category = value => (CATEGORY_IDS.includes(value) ? value : 'FULL_STACK');
const records = value => (Array.isArray(value) ? value.filter(item => item && typeof item === 'object') : []);

/** Validate untrusted content (API or snapshot). Returns null when unusable. */
export function normalizeContent(raw) {
  if (!raw || typeof raw !== 'object' || raw.version !== CONTENT_VERSION || !Array.isArray(raw.featured)) return null;
  const featured = records(raw.featured).filter(p => text(p.id) && text(p.title)).map(p => ({
    id: p.id, category: category(p.category), title: p.title, subtitle: text(p.subtitle), categoryDisplay: text(p.categoryDisplay), status: text(p.status),
    problem: text(p.problem), system: text(p.system), built: text(p.built),
    techStack: list(p.techStack), notes: list(p.notes), flow: list(p.flow),
    detail: text(p.detail), visual: DIAGRAM_TYPES.includes(p.visual) ? p.visual : 'runtime',
    seoDescription: text(p.seoDescription) || `${p.title}: ${text(p.subtitle)}. By Aditya S. Tawde.`,
    githubLink: link(p.githubLink), liveLink: link(p.liveLink), liveAccess: liveAccess(p.liveAccess), blogLink: link(p.blogLink),
    updatedAt: isoDate(p.updatedAt) || undefined,
    ...figureFields(p),
    ...caseFields(p),
    caseStudy: {
      challenge: text(p.caseStudy?.challenge), approach: text(p.caseStudy?.approach),
      implementation: text(p.caseStudy?.implementation), boundaries: text(p.caseStudy?.boundaries),
    },
  }));
  if (!featured.length) return null;
  const professional = raw.professionalCertification;
  return {
    version: CONTENT_VERSION,
    intro: { hero: text(raw.intro?.hero), focus: list(raw.intro?.focus), workSubtitle: text(raw.intro?.workSubtitle), workStatement: text(raw.intro?.workStatement).trim() },
    habits: records(raw.habits).filter(h => text(h.title)).map(h => ({ title: h.title, detail: text(h.detail) })),
    featured,
    archive: records(raw.archive).filter(p => text(p.id) && text(p.title)).map(p => ({
      id: p.id, category: category(p.category), title: p.title, purpose: text(p.purpose), techStack: list(p.techStack),
      githubLink: link(p.githubLink), liveLink: link(p.liveLink), liveAccess: liveAccess(p.liveAccess), blogLink: link(p.blogLink), sourceNote: text(p.sourceNote),
    })),
    skills: records(raw.skills).filter(g => text(g.title)).map(g => ({ title: g.title, badges: list(g.badges) })),
    professionalCertification: professional && text(professional.name)
      ? { name: professional.name, issuer: text(professional.issuer), date: text(professional.date), courses: Number(professional.courses) || null }
      : null,
    certifications: records(raw.certifications).filter(c => text(c.name)).map(c => ({
      name: c.name, issuer: text(c.issuer), date: text(c.date), courses: Number(c.courses) || null, url: link(c.url),
    })),
    activities: records(raw.activities).filter(a => text(a.name)).map(a => ({ name: a.name, date: text(a.date), detail: text(a.detail) })),
    currentWork: records(raw.currentWork).filter(w => text(w.name)).map(w => ({
      name: w.name, focus: text(w.focus), status: text(w.status), projectId: text(w.projectId) || null,
    })),
    education: records(raw.education).filter(e => text(e.degree)).map(e => ({
      degree: e.degree, field: text(e.field), institution: text(e.institution), location: text(e.location),
      start: text(e.start), end: text(e.end),
    })),
  };
}
