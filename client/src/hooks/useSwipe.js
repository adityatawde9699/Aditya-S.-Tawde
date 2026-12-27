import { useEffect } from 'react';

const COMMIT = 90;
const EDGE = 28;

/** Horizontal touch swipes on `ref`. The element follows the finger through
 * --swipe and vertical scrolling stays with the browser (touch-action: pan-y).
 * Touches that begin at a screen edge are left to the system back gesture. */
export default function useSwipe(ref, { left, right }) {
  useEffect(() => {
    const element = ref.current;
    if (!element) return undefined;
    let start = null;
    const reset = () => { start = null; delete element.dataset.swiping; element.style.removeProperty('--swipe'); };
    const down = event => {
      if (event.pointerType !== 'touch') return;
      // A second finger means a pinch, not a swipe.
      if (!event.isPrimary) { reset(); return; }
      // Enlarged pictures and code are moved with the finger themselves.
      if (event.target.closest?.('dialog, pre')) return;
      if (event.clientX < EDGE || event.clientX > window.innerWidth - EDGE) return;
      start = { x: event.clientX, y: event.clientY };
    };
    const move = event => {
      if (!start || !event.isPrimary) return;
      const x = event.clientX - start.x;
      if (Math.abs(x) < 12 || Math.abs(x) < Math.abs(event.clientY - start.y) * 1.5) return;
      element.dataset.swiping = '';
      element.style.setProperty('--swipe', `${Math.round(x * ((x < 0 ? left : right) ? 0.5 : 0.12))}px`);
    };
    const up = event => {
      if (!start || !event.isPrimary) return;
      const x = event.clientX - start.x;
      const go = Math.abs(x) > COMMIT && Math.abs(x) > Math.abs(event.clientY - start.y) * 1.5 && (x < 0 ? left : right);
      reset();
      if (go) window.location.assign(go);
    };
    element.addEventListener('pointerdown', down);
    element.addEventListener('pointermove', move, { passive: true });
    element.addEventListener('pointerup', up);
    element.addEventListener('pointercancel', reset);
    return () => {
      element.removeEventListener('pointerdown', down);
      element.removeEventListener('pointermove', move);
      element.removeEventListener('pointerup', up);
      element.removeEventListener('pointercancel', reset);
    };
  }, [ref, left, right]);
}
