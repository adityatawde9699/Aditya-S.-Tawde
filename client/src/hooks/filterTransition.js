import { flushSync } from 'react-dom';

let latest = 0;

/** Applies a state update inside a view transition so list rows glide to their
 * new places. Without support, or with reduced motion, it just updates. */
export default function filterTransition(update) {
  if (!document.startViewTransition || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) { update(); return; }
  const id = ++latest;
  const root = document.documentElement;
  root.dataset.filtering = '';
  const transition = document.startViewTransition(() => flushSync(update));
  // A newer click skips this transition; only the last one cleans up.
  const done = () => { if (id === latest) delete root.dataset.filtering; };
  transition.ready?.catch(() => {});
  transition.finished.then(done, done);
}
