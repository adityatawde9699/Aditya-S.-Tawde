import { SOCIAL_LINKS } from '../config/social';
import styles from './Footer.module.css';
export default function Footer() {
  return <footer id="site-footer" className={`container ${styles.footer}`}><div className={styles.inner}><a href="/#home" className={styles.brand} aria-label="Back to top">Aditya S. Tawde</a><span className="mono muted" suppressHydrationWarning>© {new Date().getFullYear()} Aditya S. Tawde</span><div className={styles.links}>{SOCIAL_LINKS.map(({ name, href }) => <a key={name} href={href} target="_blank" rel="noopener noreferrer">{name} ↗</a>)}</div><a href="/#home" className="mono" aria-label="Back to top">Back to top ↑</a></div></footer>;
}
