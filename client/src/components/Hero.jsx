import { RESUME_PATH } from '../config/social';
import styles from './Hero.module.css';

const focus = ['Generative AI', 'RAG / LLMs', 'NLP classification', 'Machine learning', 'Full-stack apps'];

export default function Hero() {
  return <section id="home" className={styles.hero} aria-labelledby="hero-heading">
    <div className={styles.scene} aria-hidden="true">
      <picture>
        <source media="(max-width: 640px)" srcSet="/images/workstation/hero-mobile.webp" />
        <img src="/images/workstation/hero.webp" alt="" width="1920" height="711" fetchPriority="high" decoding="async" />
      </picture>
    </div>
    <div className={styles.layout}>
      <div className={styles.identity}>
        <h1 id="hero-heading" className={styles.name}><span className={styles.line}><span>Aditya S.</span></span> <span className={styles.line}><span>Tawde</span></span></h1>
        <p className={styles.copy}>I’m a B.Tech AI &amp; Data Science student at JNEC, MGM University. I build LLM applications, retrieval-augmented generation systems, and supervised machine-learning projects with working interfaces.</p>
        <div className={styles.actions}>
          <a href="#projects" className="button">View my work</a>
          <a href={RESUME_PATH} download className="button secondary">Download résumé <span aria-hidden="true">↓</span></a>
        </div>
        <p className={styles.metadata}>India / June 2024 – present / IBM Generative AI Engineering certified</p>
      </div>
    </div>
    <div className={styles.focusLine}><span>Focus</span><ul>{focus.map(item => <li key={item}>{item}</li>)}</ul></div>
  </section>;
}
