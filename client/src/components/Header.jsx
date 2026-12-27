import { useEffect, useRef, useState } from 'react';
import { useContent } from '../hooks/usePortfolio';
import { hasWorkSection } from '../data/contentShape';
import { BLOG_URL } from '../config/social';
import styles from './Header.module.css';
const sections = [['projects', 'Work'], ['about', 'About'], ['skills', 'Stack'], ['experience', 'Journey'], ['contact', 'Contact']];
export default function Header() {
  const hasAbout = hasWorkSection(useContent());
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState('');
  const toggle = useRef(null);
  const nav = useRef(null);
  const meter = useRef(null);
  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    nav.current?.querySelector('a')?.focus();
    const close = (event) => {
      if (event.key === 'Escape') { setOpen(false); toggle.current?.focus(); }
      if (event.key === 'Tab') {
        const items = [toggle.current, ...nav.current.querySelectorAll('a')];
        const first = items[0], last = items.at(-1);
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
      }
    };
    const resize = () => { if (window.innerWidth > 900) setOpen(false); };
    document.addEventListener('keydown', close);
    window.addEventListener('resize', resize);
    return () => { document.body.style.overflow = previous; document.removeEventListener('keydown', close); window.removeEventListener('resize', resize); };
  }, [open]);
  // Reading meter: the line grows with the page and the avatar rides its tip.
  useEffect(() => {
    const el = meter.current;
    if (!el) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const progress = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
      el.style.setProperty('--progress', progress.toFixed(4));
      const x = (el.clientWidth - 32) * progress;
      el.style.setProperty('--x', `${Math.round(x)}px`);
      // Roll without slipping: one turn per circumference travelled (32px ball).
      el.style.setProperty('--spin', `${Math.round((x / (Math.PI * 32)) * 360)}deg`);
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(update); };
    update();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    return () => { cancelAnimationFrame(frame); window.removeEventListener('scroll', schedule); window.removeEventListener('resize', schedule); };
  }, []);
  // Underline the nav item for the section being read.
  useEffect(() => {
    if (!window.IntersectionObserver) return;
    const targets = sections.map(([id]) => document.getElementById(id)).filter(Boolean);
    if (!targets.length) return;
    const visible = new Map();
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => visible.set(entry.target.id, entry.isIntersecting));
      setActive(sections.map(([id]) => id).find(id => visible.get(id)) || '');
    }, { rootMargin: '-35% 0px -55% 0px' });
    targets.forEach(target => observer.observe(target));
    return () => observer.disconnect();
  }, []);
  const navigate = (event, id) => {
    if (!open) return;
    setOpen(false);
    requestAnimationFrame(() => {
      const heading = document.querySelector(`#${id} h2`);
      if (heading) { heading.setAttribute('tabindex', '-1'); heading.focus({ preventScroll: true }); }
    });
  };
  return <header className={styles.header}>
    <div className={`container ${styles.inner}`}>
      <a href="/#home" className={styles.brand} aria-label="Aditya S. Tawde — home"><span className={styles.name}>Aditya S. Tawde</span></a>
      <button ref={toggle} className={styles.toggle} aria-expanded={open} aria-controls="lab-nav" aria-label="Main menu" onClick={() => setOpen(!open)}>{open ? 'Close' : 'Menu'}</button>
      <nav ref={nav} id="lab-nav" aria-label="Main navigation" className={`${styles.nav} ${open ? styles.open : ''}`}>
        {sections.filter(([id]) => id !== 'about' || hasAbout).map(([id, label]) => <a href={`/#${id}`} key={id} aria-current={active === id ? 'location' : undefined} onClick={e => navigate(e, id)}>{label}</a>)}
        {BLOG_URL && <a href={BLOG_URL} className={styles.external} target="_blank" rel="noopener" aria-label="Blog (opens in a new tab)" onClick={() => setOpen(false)}>Blog<span aria-hidden="true">↗</span></a>}
      </nav>
      <span className={`eyebrow ${styles.available}`}><span className="status-dot" />Open to internships</span>
    </div>
    <div ref={meter} className={styles.meter} aria-hidden="true">
      <span className={styles.meterLine} />
      <span className={styles.rider}>
        <svg className={styles.ball} viewBox="0 0 32 32" width="32" height="32">
          <defs><clipPath id="ball-clip"><circle cx="16" cy="16" r="15" /></clipPath></defs>
          <circle cx="16" cy="16" r="15" />
          <g clipPath="url(#ball-clip)"><path d="M4.6 4.4C12.2 10.2 12.2 21.8 4.6 27.6M27.4 4.4C19.8 10.2 19.8 21.8 27.4 27.6" /></g>
        </svg>
        {active && <i key={active} className={styles.pulse} />}
      </span>
    </div>
  </header>;
}
