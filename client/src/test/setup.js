import { vi } from 'vitest';
// Setup file for Vitest - runs before each test file
// Note: Using happy-dom for DOM environment

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

// Tests use the repository's copy of the database, never a local build snapshot.
vi.mock('../data/content', async () => ({ INITIAL_CONTENT: (await import('./fixture')).CONTENT }));
