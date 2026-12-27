import { useEffect } from 'react';

const EASE = 0.09;
const PROPERTIES = { mx: ['--mx', ''], my: ['--my', ''], lx: ['--lx', 'px'], ly: ['--ly', 'px'] };

/** Publishes a smoothed mouse position on `ref` for CSS to use:
 * --mx / --my run from -1 to 1 around the centre, --lx / --ly are pixels from
 * the top left, and data-pointer is present while the mouse is over it.
 * Touch, pen and reduced-motion visitors never trigger it. */
export default function usePointerMotion(ref) {
  useEffect(() => {
    const element = ref.current;
    if (!element || !window.matchMedia) return undefined;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    const current = { mx: 0, my: 0, lx: 0, ly: 0 };
    const target = { ...current };
    let frame = 0;
    const paint = () => {
      frame = 0;
      let moving = false;
      for (const key of Object.keys(current)) {
        const distance = target[key] - current[key];
        const settled = Math.abs(distance) < (key[0] === 'm' ? 0.002 : 0.2);
        current[key] = settled ? target[key] : current[key] + distance * EASE;
        if (!settled) moving = true;
        const [property, unit] = PROPERTIES[key];
        element.style.setProperty(property, `${current[key].toFixed(3)}${unit}`);
      }
      if (moving) frame = requestAnimationFrame(paint);
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(paint); };
    const leave = () => {
      if (!('pointer' in element.dataset)) return;
      delete element.dataset.pointer;
      target.mx = 0; target.my = 0;
      schedule();
    };
    const move = event => {
      if (event.pointerType !== 'mouse') return;
      if (reduced.matches) { leave(); return; }
      const box = element.getBoundingClientRect();
      if (!box.width || !box.height) return;
      target.lx = event.clientX - box.left;
      target.ly = event.clientY - box.top;
      target.mx = Math.max(-1, Math.min(1, (target.lx / box.width) * 2 - 1));
      target.my = Math.max(-1, Math.min(1, (target.ly / box.height) * 2 - 1));
      if (!('pointer' in element.dataset)) {
        // Start under the mouse instead of flying in from the last position.
        current.lx = target.lx; current.ly = target.ly;
        element.dataset.pointer = '';
      }
      schedule();
    };
    element.addEventListener('pointermove', move, { passive: true });
    element.addEventListener('pointerleave', leave);
    return () => {
      cancelAnimationFrame(frame);
      element.removeEventListener('pointermove', move);
      element.removeEventListener('pointerleave', leave);
    };
  }, [ref]);
}
