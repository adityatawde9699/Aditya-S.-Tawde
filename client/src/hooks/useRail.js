import { useCallback, useEffect, useRef, useState } from 'react';

const DURATION = 900;
const ease = t => (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2);
const offset = (rail, index) => rail.children[index].offsetLeft - rail.children[0].offsetLeft;

const remember = (rail, index) => {
  const { id } = rail.children[index];
  if (window.history.state?.project !== id) window.history.replaceState({ ...window.history.state, project: id }, '');
};

/** Tracks the current panel of a sideways scroller and moves it to a given one.
 * The scroller stays native: this only reads its position, and `go` can be
 * interrupted at any point by a touch or another `go`. A sideways swipe on a
 * trackpad moves one panel, since snapping would undo its small steps. */
export default function useRail(ref) {
  const [current, setCurrent] = useState(0);
  const position = useRef(0);
  useEffect(() => {
    const rail = ref.current;
    if (!rail) return undefined;
    let frame = 0;
    const read = () => {
      frame = 0;
      // Mid-glide the destination is already current, so repeated presses add up.
      if (rail.stopGlide) return;
      const distances = [...rail.children].map((_, index) => Math.abs(offset(rail, index) - rail.scrollLeft));
      const index = distances.indexOf(Math.min(...distances));
      position.current = index;
      setCurrent(index);
      remember(rail, index);
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(read); };
    const interrupt = () => { rail.stopGlide?.(); schedule(); };
    // Going back returns to the panel that was open. Otherwise a link such as
    // /#ledger has already scrolled the row by now.
    const saved = [...rail.children].findIndex(panel => panel.id && panel.id === window.history.state?.project);
    if (saved >= 0) rail.scrollLeft = offset(rail, saved);
    schedule();
    rail.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    ['pointerdown', 'touchstart'].forEach(type => rail.addEventListener(type, interrupt, { passive: true }));
    return () => {
      rail.stopGlide?.();
      cancelAnimationFrame(frame);
      rail.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      ['pointerdown', 'touchstart'].forEach(type => rail.removeEventListener(type, interrupt));
    };
  }, [ref]);

  const go = useCallback(index => {
    const rail = ref.current;
    if (!rail) return;
    const target = Math.max(0, Math.min(rail.children.length - 1, index));
    rail.stopGlide?.();
    position.current = target;
    setCurrent(target);
    remember(rail, target);
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) { rail.scrollLeft = offset(rail, target); return; }
    const from = rail.scrollLeft, distance = offset(rail, target) - from;
    if (!distance) return;
    const start = performance.now();
    let frame = 0;
    // Snapping would fight the glide; it returns once the panel is in place.
    rail.style.scrollSnapType = 'none';
    rail.stopGlide = () => { cancelAnimationFrame(frame); rail.style.scrollSnapType = ''; rail.stopGlide = null; };
    const step = now => {
      const progress = Math.min(1, Math.max(0, (now - start) / DURATION));
      rail.scrollLeft = from + distance * ease(progress);
      if (progress < 1) frame = requestAnimationFrame(step);
      else rail.stopGlide?.();
    };
    frame = requestAnimationFrame(step);
  }, [ref]);
  useEffect(() => {
    const rail = ref.current;
    if (!rail) return undefined;
    let travelled = 0, moved = false, quiet = 0;
    const wheel = event => {
      // Vertical scrolling and pinch zoom belong to the page.
      if (event.ctrlKey || Math.abs(event.deltaX) <= Math.abs(event.deltaY)) return;
      event.preventDefault();
      clearTimeout(quiet);
      quiet = setTimeout(() => { travelled = 0; moved = false; }, 140);
      travelled += event.deltaX * (event.deltaMode === 1 ? 30 : 1);
      // The rest of the swipe, momentum included, is the same gesture.
      if (moved || Math.abs(travelled) < 40) return;
      moved = true;
      go(position.current + Math.sign(travelled));
    };
    rail.addEventListener('wheel', wheel, { passive: false });
    return () => { clearTimeout(quiet); rail.removeEventListener('wheel', wheel); };
  }, [ref, go]);
  return [current, go];
}
