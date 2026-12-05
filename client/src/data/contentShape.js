/**
 * One content shape shared by the bundled fallback (projectData.js), the
 * build-time snapshot (content.generated.json) and the API (/portfolio/content/).
 * Plain JS with no Vite features so Node scripts can import it too.
 */
import {
  ACTIVITIES, ARCHIVE_PROJECTS, CERTIFICATIONS, CURRENT_WORK, EDUCATION,
  FEATURED_PROJECTS, PROFESSIONAL_CERTIFICATION, SKILLS_DATA,
} from './projectData.js';

export const CONTENT_VERSION = 1;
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
export const DIAGRAM_TYPES = ['runtime', 'classification', 'finance', 'planner', 'lunar', 'map', 'support', 'reader'];

export function bundledContent() {
  return {
    version: CONTENT_VERSION,
    featured: FEATURED_PROJECTS.map(p => ({
      id: p.id, category: p.category, title: p.title, subtitle: p.subtitle, categoryDisplay: p.categoryDisplay, status: p.status,
      problem: p.problem, system: p.system, built: p.built, techStack: [...p.techStack], notes: [...p.notes],
      flow: [...p.flow], detail: p.detail, visual: p.visual, seoDescription: p.seoDescription,
      githubLink: p.githubLink || null, liveLink: p.liveLink || null, blogLink: p.blogLink || null,
      caseStudy: { challenge: '', approach: '', implementation: '', boundaries: '', ...p.caseStudy },
    })),
    archive: ARCHIVE_PROJECTS.map(p => ({
      id: p.id, category: p.category, title: p.title, purpose: p.purpose, techStack: [...p.techStack],
      githubLink: p.githubLink || null, liveLink: p.liveLink || null, blogLink: p.blogLink || null, sourceNote: p.sourceNote || '',
    })),
    skills: SKILLS_DATA.map(g => ({ title: g.title, badges: [...g.badges] })),
    professionalCertification: { ...PROFESSIONAL_CERTIFICATION },
    certifications: CERTIFICATIONS.map(c => ({ name: c.name, issuer: c.issuer, date: c.date || '', courses: c.courses || null, url: c.url || null })),
    activities: ACTIVITIES.map(a => ({ ...a })),
    currentWork: CURRENT_WORK.map(([name, focus, status, projectId]) => ({ name, focus, status, projectId: projectId || null })),
    education: EDUCATION.map(e => ({ ...e })),
  };
}

const text = value => (typeof value === 'string' ? value : '');
const list = value => (Array.isArray(value) ? value.filter(item => typeof item === 'string' && item.trim()) : []);
const link = value => (typeof value === 'string' && /^https?:\/\//i.test(value) ? value : null);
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
    githubLink: link(p.githubLink), liveLink: link(p.liveLink), blogLink: link(p.blogLink),
    updatedAt: isoDate(p.updatedAt) || undefined,
    caseStudy: {
      challenge: text(p.caseStudy?.challenge), approach: text(p.caseStudy?.approach),
      implementation: text(p.caseStudy?.implementation), boundaries: text(p.caseStudy?.boundaries),
    },
  }));
  if (!featured.length) return null;
  const professional = raw.professionalCertification;
  return {
    version: CONTENT_VERSION,
    featured,
    archive: records(raw.archive).filter(p => text(p.id) && text(p.title)).map(p => ({
      id: p.id, category: category(p.category), title: p.title, purpose: text(p.purpose), techStack: list(p.techStack),
      githubLink: link(p.githubLink), liveLink: link(p.liveLink), blogLink: link(p.blogLink), sourceNote: text(p.sourceNote),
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
