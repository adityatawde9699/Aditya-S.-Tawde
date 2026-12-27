import { useRef } from 'react';
import { useContent } from '../hooks/usePortfolio';
import usePointerMotion from '../hooks/usePointerMotion';
import { RESUME_PATH } from '../config/social';
import styles from './Hero.module.css';

export default function Hero() {
  const { intro, education, professionalCertification: certificate } = useContent();
  const current = education.find(item => !item.end);
  const facts = [current?.location, current?.start && `${current.start} – present`, certificate?.name].filter(Boolean);
  const hero = useRef(null);
  const work = useRef(null);
  const resume = useRef(null);
  usePointerMotion(hero);
  usePointerMotion(work);
  usePointerMotion(resume);
  return <section ref={hero} id="home" className={styles.hero} aria-labelledby="hero-heading">
    <div className={styles.scene} aria-hidden="true">
      <picture>
        <source media="(max-width: 640px)" srcSet="/images/workstation/hero-mobile.webp" />
        <img src="/images/workstation/hero-back.webp" alt="" width="1920" height="711" fetchPriority="high" decoding="async" />
      </picture>
      <span className={styles.chair}><img src="/images/workstation/hero-chair.webp" alt="" width="1920" height="711" loading="lazy" decoding="async" /></span>
      <span className={styles.leaves}><img src="/images/workstation/hero-leaves.webp" alt="" width="1920" height="711" loading="lazy" decoding="async" /></span>
      <span className={styles.light} />
    </div>
    <div className={styles.layout}>
      <div className={styles.identity}>
        <h1 id="hero-heading" className={styles.name}><span className={styles.line}><span>Aditya S.</span></span> <span className={styles.line}><span>Tawde</span></span></h1>
        {intro.hero && <p className={styles.copy}>{intro.hero}</p>}
        <div className={styles.actions}>
          <a ref={work} data-magnetic href="#projects" className="button">View my work</a>
          <a ref={resume} data-magnetic href={RESUME_PATH} target="_blank" rel="noopener" className="button secondary">Read résumé <span aria-hidden="true">↗</span></a>
        </div>
        {facts.length > 0 && <p className={styles.metadata}>{facts.join(' / ')}</p>}
      </div>
    </div>
    {intro.focus.length > 0 && <dl className={styles.focusLine}><div><dt>Focus</dt><dd><ul>{intro.focus.map(item => <li key={item}>{item}</li>)}</ul></dd></div></dl>}
  </section>;
}
