import { createContext, useContext, useEffect, useState } from 'react';
import { INITIAL_CONTENT } from '../data/content';
import { normalizeContent } from '../data/contentShape';
import { getContent } from '../services/api';

export const ContentContext = createContext(INITIAL_CONTENT);

/** Starts from the content saved at build time (it matches the prerendered HTML),
 * then swaps in the current database content so edits appear without a redeploy.
 * `failed` is set when the API cannot be reached. */
export function useLiveContent() {
  const [state, setState] = useState({ content: INITIAL_CONTENT, failed: false });
  useEffect(() => {
    let active = true;
    getContent().then(raw => {
      const content = normalizeContent(raw);
      if (active) setState(previous => (content ? { content, failed: false } : { ...previous, failed: true }));
    }).catch(() => { if (active) setState(previous => ({ ...previous, failed: true })); });
    return () => { active = false; };
  }, []);
  return state;
}

export function useContent() {
  return useContext(ContentContext);
}
