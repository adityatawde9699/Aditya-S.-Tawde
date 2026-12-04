import { bundledContent, normalizeContent } from './contentShape';

// Written by scripts/fetch-content.mjs before each build from the CMS. When it
// is missing (local dev, tests, backend unreachable) the bundled copy is used.
const snapshots = import.meta.glob('./content.generated.json', { eager: true, import: 'default' });

export const INITIAL_CONTENT = normalizeContent(Object.values(snapshots)[0]) || bundledContent();
