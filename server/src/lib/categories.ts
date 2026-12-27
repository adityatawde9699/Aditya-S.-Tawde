/** Project categories (stored in projects.category). Keep in step with client/src/data/contentShape.js. */
export const PROJECT_CATEGORIES = [
  'GENERATIVE_AI',
  'MACHINE_LEARNING',
  'COMPUTER_VISION',
  'AI_RESEARCH',
  'FULL_STACK',
  'MOBILE_DESKTOP',
  'GAMES_FRONTEND',
] as const;

export const toCategory = (value: string) =>
  (PROJECT_CATEGORIES as readonly string[]).includes(value) ? value : 'FULL_STACK';

export const CATEGORY_LABELS: Record<string, string> = {
  GENERATIVE_AI: 'Generative AI',
  MACHINE_LEARNING: 'Machine learning',
  COMPUTER_VISION: 'Computer vision & geospatial',
  AI_RESEARCH: 'AI research & simulation',
  FULL_STACK: 'Full-stack apps',
  MOBILE_DESKTOP: 'Mobile & desktop',
  GAMES_FRONTEND: 'Games & interactive frontends',
};

/** Which figures a case study shows. The screenshot counts only when one is set. */
export const FIGURE_OPTIONS = ['screen', 'diagram', 'screen-only', 'diagram-only'] as const;

/** How a live link is offered: as is, with a sign-in note, or not at all. */
export const LIVE_ACCESS = ['open', 'sign-in', 'hidden'] as const;

/** How far along a feature or plan is, so nothing planned reads as finished. */
export const WORK_STATES = ['built', 'progress', 'planned', 'research'] as const;
/** What a case-study picture is, so a concept never reads as a real screen. */
export const IMAGE_KINDS = ['screenshot', 'chart', 'concept', 'video'] as const;
export const IMAGE_PLACES = ['half', 'wide', 'before', 'after'] as const;
/** One muted colour for a case study; empty keeps it black and white. */
export const ACCENTS = ['', 'amber', 'sage', 'blue', 'clay', 'violet'] as const;
