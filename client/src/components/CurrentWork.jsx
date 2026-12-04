import { useContent } from '../hooks/usePortfolio';
import SectionHeader from './SectionHeader';
import styles from './CurrentWork.module.css';
export default function CurrentWork() {
  const { currentWork, featured } = useContent();
  const published = new Set(featured.map(project => project.id));
  return <section id="building" className="lab-section" aria-labelledby="building-heading"><SectionHeader id="building-heading" title="Currently building" subtitle="Projects in progress and what I’m learning next" />
    <div className={styles.board}>{currentWork.map(({ name, focus, status, projectId: id }) => <div key={name} className={styles.row}>
      {id && published.has(id) ? <a href={`#${id}`} className={styles.name}>{name}</a> : <span className={styles.name}>{name}</span>}
      <span className={`mono muted ${styles.focus}`}>{focus}</span><span className={`mono eyebrow ${styles.status}`}><span className="status-dot" />{status}</span>
    </div>)}</div>
  </section>;
}
