import { useMemo, useState } from 'react';
import { useContent } from '../hooks/usePortfolio';
import { PROJECT_CATEGORIES, categoryLabel } from '../data/contentShape';
import styles from './ArchivePage.module.css';

export default function ArchivePage() {
  const { featured, archive } = useContent();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('All');
  const entries = useMemo(() => [
    ...featured.map(project => ({ ...project, purpose: project.subtitle, featured: true })),
    ...archive,
  ], [featured, archive]);
  const filters = [['All', 'All'], ...PROJECT_CATEGORIES.filter(([id]) => entries.some(project => project.category === id))];
  const matching = entries.filter(project => {
    const text = [project.title, project.purpose, ...project.techStack].join(' ').toLowerCase();
    return text.includes(query.trim().toLowerCase()) && (filter === 'All' || project.category === filter);
  });
  return <div className={styles.page}>
    <div className={styles.breadcrumb}><a href="/#archive">← Back to home</a></div>
    <header className={styles.header}><h1>The archive</h1><p>Systems, experiments, and earlier builds. Search by project, purpose, or technology.</p></header>
    <div className={styles.controls}><label htmlFor="archive-search" className="sr-only">Search projects</label><input id="archive-search" type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Search projects or technologies" />
      <div role="group" aria-label="Filter projects" className={styles.filters}>{filters.map(([id, name]) => <button key={id} type="button" aria-pressed={filter === id} onClick={() => setFilter(id)}>{name}</button>)}</div></div>
    <div className={styles.results}><span>Showing {matching.length} of {entries.length} projects</span></div>
    <div className={styles.list}>{matching.length ? matching.map(project => <article key={project.id} className={styles.row}><div className={styles.identity}><p className={styles.category}>{categoryLabel(project.category)}</p><h2>{project.title}</h2><p>{project.purpose}</p><ul>{project.techStack.map(tech => <li key={tech}>{tech}</li>)}</ul></div><div className={styles.actions}>{project.featured && <a href={`/systems/${project.id}`}>Case study</a>}{project.liveLink && <a href={project.liveLink} target="_blank" rel="noopener noreferrer">Site ↗</a>}{project.githubLink && <a href={project.githubLink} target="_blank" rel="noopener noreferrer">GitHub ↗</a>}{project.blogLink && <a href={project.blogLink} target="_blank" rel="noopener" aria-label={`${project.title} blog post`}>Blog ↗</a>}</div></article>) : <p className={styles.empty}>No projects match this search. Try another term or filter.</p>}</div>
  </div>;
}
