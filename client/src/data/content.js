import { EMPTY_CONTENT, normalizeContent } from './contentShape';

// The database content, saved by scripts/fetch-content.mjs before each build.
// Without it the site starts empty and waits for the API.
const snapshots = import.meta.glob('./content.generated.json', { eager: true, import: 'default' });

export const INITIAL_CONTENT = normalizeContent(Object.values(snapshots)[0]) || EMPTY_CONTENT;
