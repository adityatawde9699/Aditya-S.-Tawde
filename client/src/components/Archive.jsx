import { useContent } from '../hooks/usePortfolio';
import SectionHeader from './SectionHeader';
import { categoryLabel, liveLinkFor } from '../data/contentShape';
import styles from './Archive.module.css';
export default function Archive() {
  const entries = useContent().archive;
  return <section id="archive" className="lab-section" aria-labelledby="archive-heading"><SectionHeader id="archive-heading" title="Archive" subtitle="Earlier builds and smaller experiments" />
    <div className={styles.table} data-motion="stagger">
      <div className={`mono muted ${styles.tableHeader}`}><span>Repository</span><span>Purpose / implementation</span><span>Source</span></div>
      {entries.slice(0, 4).map(project => <article key={project.id} className={styles.row}><div className={styles.name}><h3>{project.title}</h3><span className="mono muted">{categoryLabel(project.category)}</span></div><div><p>{project.purpose}</p>{project.techStack.length > 0 && <span className="mono muted">{project.techStack.join(' / ')}</span>}</div><div className={styles.sources}>{liveLinkFor(project, 'Site') && <a href={project.liveLink} target="_blank" rel="noopener noreferrer" className="text-link" aria-label={`${project.title} live site`}>{liveLinkFor(project, 'Site').label} <span aria-hidden="true">↗</span></a>}{project.githubLink ? <a href={project.githubLink} target="_blank" rel="noopener noreferrer" className="text-link" aria-label={`${project.title} GitHub source`}>GitHub <span aria-hidden="true">↗</span></a> : <span className={`mono muted ${styles.sourceNote}`}>{project.sourceNote || 'Source unavailable'}</span>}{project.blogLink && <a href={project.blogLink} target="_blank" rel="noopener" className="text-link" aria-label={`${project.title} blog post`}>Blog <span aria-hidden="true">↗</span></a>}</div></article>)}
    </div>
    <a className="text-link" href="/archive">Explore full archive ↗</a>
  </section>;
}
