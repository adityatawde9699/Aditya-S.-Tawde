import { useRef, useState } from 'react';
import { useContent } from '../hooks/usePortfolio';
import useRail from '../hooks/useRail';
import SectionHeader from './SectionHeader';
import SystemDiagram from './SystemDiagram';
import ProjectScreen from './ProjectScreen';
import { figuresFor, liveLinkFor } from '../data/contentShape';
import { readNotes } from '../data/projectNotes';
import styles from './Projects.module.css';

// The key notes from the CMS: a recorded figure with the notes that qualify it, or the first note.
function Proof({ project }) {
  const { figures: [lead, ...figures], facts } = readNotes(project);
  if (!lead) return facts[0] ? <p className={styles.proof}><span>{facts[0]}</span></p> : null;
  const rest = [...figures.map(item => item.note), ...facts].slice(0, 3);
  return <><p className={styles.proof}><strong>{lead.figure}</strong> <span>{lead.label}</span></p>{rest.length > 0 && <p className={styles.context}>{rest.join(' / ')}</p>}</>;
}

// The figures chosen in the CMS: the first one shows, the other is a click away.
function Visual({ project, index }) {
  const figures = figuresFor(project);
  const [chosen, setView] = useState(null);
  // A CMS update can remove the figure that was chosen.
  const view = figures.includes(chosen) ? chosen : figures[0];
  if (!view) return null;
  const title = view === 'screen' ? `${project.title} in use` : `${project.title} architecture`;
  return <div className={styles.visual}>
    <div className={styles.visualHeading}><p><span>Fig. {index + 1}</span>{title}</p>
      {figures.length > 1 && <div className={styles.views} role="group" aria-label={`${project.title} figure`}>{figures.map(key => <button key={key} type="button" aria-pressed={view === key} onClick={() => setView(key)}>{key === 'screen' ? 'Screen' : 'Diagram'}</button>)}</div>}
    </div>
    {view === 'screen' ? <ProjectScreen project={project} /> : <SystemDiagram project={project} />}
  </div>;
}

function Panel({ project, index, current, onSelect }) {
  // A click on the part of a neighbour that shows brings it in; its links still work.
  const select = event => { if (!current && !event.target.closest('a, button')) onSelect(); };
  const demo = liveLinkFor(project);
  return <article id={project.id} className={styles.panel} data-current={current || undefined} aria-labelledby={`${project.id}-title`} onClick={select}>
    <div className={styles.copy}>
      <h3 id={`${project.id}-title`} className="vt-title" style={{ '--vt': `project-${project.id}` }}>{project.title}</h3>
      <p className={styles.subtitle}>{project.subtitle}</p>
      <p className={styles.projectMeta}><span>{project.categoryDisplay}</span><span className="eyebrow"><span className="status-dot" />{project.status}</span></p>
      <Proof project={project} />
      <dl className={styles.explanation}>{[['Problem', project.problem], ['System', project.system], ['Built', project.built]].map(([key, value]) => <div key={key} data-part={key}><dt className="mono muted">{key}</dt><dd>{value}</dd></div>)}</dl>
      <div className={styles.links}><a href={`/systems/${project.id}`} className="text-link" aria-label={`Read the ${project.title} case study`}>Read the case study</a>{project.githubLink && <a href={project.githubLink} className="text-link" target="_blank" rel="noopener noreferrer" aria-label={`${project.title} GitHub source`}>GitHub <span aria-hidden="true">↗</span></a>}{demo && <a href={demo.href} className="text-link" target="_blank" rel="noopener noreferrer" aria-label={`${project.title}: ${demo.label}`}>{demo.label} <span aria-hidden="true">↗</span></a>}{project.blogLink && <a href={project.blogLink} className="text-link" target="_blank" rel="noopener" aria-label={`${project.title} blog post`}>Blog <span aria-hidden="true">↗</span></a>}</div>
    </div>
    <Visual project={project} index={index} />
  </article>;
}

// CMS entries under "Currently building": those with a case study are marked in
// the index, the rest (something being learned) are named below it.
export default function Projects() {
  const { featured, currentWork } = useContent();
  const projects = featured;
  const active = new Set(currentWork.map(entry => entry.projectId));
  const others = currentWork.filter(entry => !featured.some(project => project.id === entry.projectId));
  const rail = useRef(null);
  const controls = useRef(null);
  const [position, go] = useRail(rail);
  const current = Math.min(position, projects.length - 1);
  const keys = event => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const target = { ArrowLeft: current - 1, ArrowRight: current + 1, Home: 0, End: projects.length - 1 }[event.key];
    if (target === undefined) return;
    event.preventDefault();
    go(target);
  };
  const jump = index => event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey) return;
    event.preventDefault();
    go(index);
    // The index can fill a small screen; bring the project itself into view.
    const top = rail.current.getBoundingClientRect().top;
    if (top > window.innerHeight * 0.55) controls.current.scrollIntoView({ block: 'start' });
  };
  return <section id="projects" className="lab-section" aria-labelledby="projects-heading">
    <SectionHeader id="projects-heading" title="Selected systems" subtitle="For each project: the problem, the system, and what was built" />
    <div className={styles.stage} data-motion onKeyDown={keys}>
      <nav aria-label="Selected systems"><ol className={styles.index}>{projects.map((project, index) => <li key={project.id}><a href={`#${project.id}`} aria-current={index === current ? 'true' : undefined} onClick={jump(index)}>
        <strong>{project.title}</strong><span>{project.categoryDisplay}</span><span className={styles.indexStatus} data-active={active.has(project.id) || undefined}><span className="status-dot" />{project.status}{active.has(project.id) && <span className="sr-only">, working on now</span>}</span>
      </a></li>)}</ol></nav>
      <div id="building" className={styles.building}>
        {projects.some(project => active.has(project.id)) && <p><i className={styles.activeDot} aria-hidden="true" />Working on now</p>}
        {others.map(entry => <p key={entry.name}><span>{entry.status || 'Learning'} now</span>{entry.name}</p>)}
      </div>
      <div ref={controls} className={styles.controls}>
        <span className={styles.count} aria-live="polite">{current + 1} / {projects.length}</span>
        <button type="button" aria-label="Previous system" aria-disabled={current === 0} onClick={() => go(current - 1)}><span aria-hidden="true">←</span></button>
        <button type="button" aria-label="Next system" aria-disabled={current === projects.length - 1} onClick={() => go(current + 1)}><span aria-hidden="true">→</span></button>
      </div>
      <div ref={rail} className={styles.rail} data-rail tabIndex={0} role="group" aria-label="Selected systems, scrolls sideways">
        {projects.map((project, index) => <Panel key={project.id} project={project} index={index} current={index === current} onSelect={() => go(index)} />)}
      </div>
    </div>
  </section>;
}
