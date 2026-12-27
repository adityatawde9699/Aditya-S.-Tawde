import { useMemo, useRef, useState } from 'react';
import { useContent } from '../hooks/usePortfolio';
import { PROJECT_CATEGORIES, categoryLabel, liveLinkFor } from '../data/contentShape';
import filterTransition from '../hooks/filterTransition';
import usePointerMotion from '../hooks/usePointerMotion';
import SystemDiagram from './SystemDiagram';
import styles from './ArchivePage.module.css';

export default function ArchivePage() {
  const { featured, archive } = useContent();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('All');
  const list = useRef(null);
  usePointerMotion(list);
  // The last hovered project stays mounted so the preview can fade out.
  const [preview, setPreview] = useState({ project: null, visible: false });
  const show = (event, project) => { if (event.pointerType === 'mouse') setPreview(project.featured && project.flow.length ? { project, visible: true } : previous => ({ ...previous, visible: false })); };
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
      <div role="group" aria-label="Filter projects" className={styles.filters}>{filters.map(([id, name]) => <button key={id} type="button" aria-pressed={filter === id} onClick={() => { if (id !== filter) filterTransition(() => setFilter(id)); }}>{name}</button>)}</div></div>
    <div className={styles.results}><span>Showing {matching.length} of {entries.length} projects</span></div>
    <div ref={list} className={styles.list} onPointerLeave={() => setPreview(previous => ({ ...previous, visible: false }))}>{matching.length ? matching.map(project => <article key={project.id} className={styles.row} style={{ '--row': `row-${project.id}` }} onPointerEnter={event => show(event, project)}><div className={styles.identity}><p className={styles.category}>{categoryLabel(project.category)}</p><h2 className={project.featured ? 'vt-title' : undefined} style={project.featured ? { '--vt': `project-${project.id}` } : undefined}>{project.title}</h2><p>{project.purpose}</p><ul>{project.techStack.map(tech => <li key={tech}>{tech}</li>)}</ul></div><div className={styles.actions}>{project.featured && <a href={`/systems/${project.id}`}>Case study</a>}{liveLinkFor(project, 'Site') && <a href={project.liveLink} target="_blank" rel="noopener noreferrer">{liveLinkFor(project, 'Site').label} ↗</a>}{project.githubLink && <a href={project.githubLink} target="_blank" rel="noopener noreferrer">GitHub ↗</a>}{project.blogLink && <a href={project.blogLink} target="_blank" rel="noopener" aria-label={`${project.title} blog post`}>Blog ↗</a>}</div></article>) : <p className={styles.empty}>No projects match this search. Try another term or filter.</p>}{preview.project && <div className={styles.preview} data-visible={preview.visible || undefined} aria-hidden="true" inert><SystemDiagram key={preview.project.id} project={preview.project} compact /></div>}</div>
  </div>;
}
