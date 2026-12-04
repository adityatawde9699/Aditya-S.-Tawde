import { useEffect, useRef, useState } from 'react';
import styles from './Header.module.css';
const sections = [['projects', 'Work'], ['about', 'About'], ['skills', 'Stack'], ['experience', 'Journey'], ['contact', 'Contact']];
export default function Header() {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState('');
  const toggle = useRef(null);
  const nav = useRef(null);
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
      <a href="/#home" className={styles.brand} aria-label="Aditya S. Tawde — home"><img className={styles.mark} src="/favicon.svg" width="28" height="28" alt="" /><span className={styles.name}>Aditya S. Tawde</span></a>
      <button ref={toggle} className={styles.toggle} aria-expanded={open} aria-controls="lab-nav" aria-label="Main menu" onClick={() => setOpen(!open)}>{open ? 'Close' : 'Menu'}</button>
      <nav ref={nav} id="lab-nav" aria-label="Main navigation" className={`${styles.nav} ${open ? styles.open : ''}`}>
        {sections.map(([id, label]) => <a href={`/#${id}`} key={id} aria-current={active === id ? 'location' : undefined} onClick={e => navigate(e, id)}>{label}</a>)}
      </nav>
      <span className={`eyebrow ${styles.available}`}><span className="status-dot" />Open to internships</span>
    </div>
  </header>;
}
