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
