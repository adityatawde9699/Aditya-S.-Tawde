import copy from '../../../server/src/db/content.json';
import { normalizeContent } from '../data/contentShape';

/** The database copy, as fresh raw data the API could return. */
export const rawContent = () => JSON.parse(JSON.stringify(copy));
export const CONTENT = normalizeContent(rawContent());
export const FEATURED_PROJECTS = CONTENT.featured;
