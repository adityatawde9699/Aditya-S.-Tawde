import { createContext, useContext, useEffect, useState } from 'react';
import { INITIAL_CONTENT } from '../data/content';
import { normalizeContent } from '../data/contentShape';
import { getContent } from '../services/api';

export const ContentContext = createContext(INITIAL_CONTENT);

/** Starts from the build-time snapshot (matches the prerendered HTML), then
 * swaps in the live CMS content so edits appear without a redeploy. */
export function useLiveContent() {
  const [content, setContent] = useState(INITIAL_CONTENT);
  useEffect(() => {
    let active = true;
    getContent().then(raw => {
      const live = normalizeContent(raw);
      if (active && live) setContent(live);
    }).catch(() => { /* keep the snapshot */ });
    return () => { active = false; };
  }, []);
  return content;
}

export function useContent() {
  return useContext(ContentContext);
}
