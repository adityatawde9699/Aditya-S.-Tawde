import { useEffect, useRef, useState } from 'react';
import useSwipe from '../hooks/useSwipe';
import usePointerMotion from '../hooks/usePointerMotion';
import { useContent } from '../hooks/usePortfolio';
import SystemDiagram from './SystemDiagram';
import ProjectScreen from './ProjectScreen';
import { figuresFor, liveLinkFor } from '../data/contentShape';
import { readNotes } from '../data/projectNotes';
import styles from './ProjectCasePage.module.css';

// The step list appears only without the diagram, which already shows the steps.
function partsOf(project, hasDiagram) {
  const { approach, implementation, boundaries, challenge } = project.caseStudy || {};
  const steps = !hasDiagram && project.flow.length > 0;
  return [
    { id: 'approach', title: challenge ? 'Challenge & approach' : 'Design approach', text: [challenge, approach || project.system] },
    { id: 'flow', title: steps ? 'System flow' : 'System', text: [approach && project.system], steps },
    { id: 'built', title: 'What I built', text: [implementation || project.built] },
    { id: 'constraints', title: 'Constraints & status', text: [boundaries || project.detail] },
  ].map(part => ({ ...part, text: part.text.filter(Boolean) })).filter(part => part.text.length || part.steps);
}

function Links({ project }) {
  const demo = liveLinkFor(project);
  return <>{project.githubLink && <a className="text-link" href={project.githubLink} target="_blank" rel="noopener noreferrer">View source ↗</a>}{demo && <a className="text-link" href={demo.href} target="_blank" rel="noopener noreferrer">{demo.label} ↗</a>}{project.blogLink && <a className="text-link" href={project.blogLink} target="_blank" rel="noopener">Read the blog post ↗</a>}</>;
}

export default function ProjectCasePage({ project }) {
  const nextLink = useRef(null);
  usePointerMotion(nextLink);
  const { featured } = useContent();
  const index = Math.max(0, featured.findIndex(item => item.id === project.id));
  const next = featured.length > 1 ? featured[(index + 1) % featured.length] : null;
  const previous = featured.length > 2 ? featured[(index - 1 + featured.length) % featured.length] : null;
  const page = useRef(null);
  const figures = figuresFor(project);
  const parts = partsOf(project, figures.includes('diagram'));
  const partIds = parts.map(part => part.id).join();
  const { figures: results, facts } = readNotes(project);
  useSwipe(page, { left: next && `/systems/${next.id}`, right: previous && `/systems/${previous.id}` });
  const [current, setCurrent] = useState('');
  // Mark the part crossing the middle of the screen.
  useEffect(() => {
    if (!window.IntersectionObserver) return undefined;
    const observer = new IntersectionObserver(entries => {
      const entered = entries.find(entry => entry.isIntersecting);
      if (entered) setCurrent(entered.target.id);
    }, { rootMargin: '-50% 0px -50% 0px' });
    partIds.split(',').forEach(id => { const part = document.getElementById(id); if (part) observer.observe(part); });
    return () => observer.disconnect();
  }, [partIds]);
  return <article ref={page} className={styles.page}>
    <div className={styles.breadcrumb}><a href={`/#${project.id}`}>← Selected systems</a><span>Case study {index + 1} of {featured.length}</span></div>
    <header className={styles.header}>
      <div className={styles.kicker}><span>{project.categoryDisplay}</span></div>
      <h1 className="vt-title" style={{ '--vt': `project-${project.id}` }}>{project.title}</h1>
      <p className={styles.subtitle}>{project.subtitle}</p>
      <div className={styles.links}><Links project={project} /></div>
      <div className={styles.summary}>
        <section aria-labelledby="problem"><h2 id="problem" className="mono muted">Problem</h2><p>{project.problem || project.caseStudy?.challenge}</p></section>
        <dl className={styles.facts}>
          {project.role && <div><dt>My role</dt><dd className={styles.role}>{project.role}</dd></div>}
          {project.status && <div><dt>Status</dt><dd className={styles.status}><i className="status-dot" />{project.status}</dd></div>}
          <div><dt>Stack</dt><dd><ul>{project.techStack.map(tech => <li key={tech}>{tech}</li>)}</ul></dd></div>
        </dl>
      </div>
      {results.length > 0 && <section className={styles.results} aria-labelledby="results" data-count={results.length}><h2 id="results" className="mono muted">Results</h2><ul>{results.map(({ note, figure, label }) => <li key={note}><strong>{figure}</strong> <span>{label}</span></li>)}</ul></section>}
    </header>
    {figures.includes('screen') && <div className={styles.screen}><ProjectScreen project={project} /></div>}
    <div className={styles.body} data-scrub><div className={styles.aside}>{figures.includes('diagram') && <section className={styles.figure} aria-labelledby="system-architecture"><div className={styles.figureHeading}><h2 id="system-architecture">Fig. 01 / system architecture</h2></div><SystemDiagram project={project} /></section>}
      <nav className={styles.parts} aria-label="Case study parts">{parts.map(({ id, title }) => <a key={id} href={`#${id}`} aria-current={current === id ? 'location' : undefined}>{title}</a>)}</nav></div>
    <div className={styles.studies}>
      {parts.map(({ id, title, text, steps }, i) => <section key={id} id={id} data-motion><div className={styles.studyHeading}><span>{String(i + 1).padStart(2, '0')} /</span><h2>{title}</h2></div>{text.map(paragraph => <p key={paragraph}>{paragraph}</p>)}
        {steps && <ol className={styles.flow}>{project.flow.map((step, n) => <li key={step}><span>{String(n + 1).padStart(2, '0')}</span>{step}</li>)}</ol>}
        {id === 'built' && facts.length > 0 && <ul className={styles.notes}>{facts.map((note, n) => <li key={note}><span>{String(n + 1).padStart(2, '0')}</span>{note}</li>)}</ul>}</section>)}
    </div></div>
    <div className={styles.outbound}><Links project={project} /></div>
    {next && <a ref={nextLink} className={styles.next} href={`/systems/${next.id}`}><span>Next case study</span><strong className="vt-title" style={{ '--vt': `project-${next.id}` }}>{next.title}</strong><i className={styles.cursorLabel} aria-hidden="true">Open</i></a>}
    {previous && <a className={styles.previous} href={`/systems/${previous.id}`}>← Previous: {previous.title}</a>}
  </article>;
}
