import { useEffect, useRef, useState } from 'react';
import useSwipe from '../hooks/useSwipe';
import usePointerMotion from '../hooks/usePointerMotion';
import { useContent } from '../hooks/usePortfolio';
import SystemDiagram from './SystemDiagram';
import CaseArchitecture from './CaseArchitecture';
import CaseGallery, { CaseImage, CaseViewer } from './CaseGallery';
import { WORK_STATES, figuresFor, liveLinkFor } from '../data/contentShape';
import { readNotes } from '../data/projectNotes';
import styles from './ProjectCasePage.module.css';

const number = index => String(index + 1).padStart(2, '0');

/** Stored text, split where the CMS has a blank line. */
function Text({ children, className }) {
  const paragraphs = (children || '').split(/\r?\n\s*\r?\n/).map(item => item.trim()).filter(Boolean);
  return paragraphs.length > 0 && <div className={className || styles.text}>{paragraphs.map(item => <p key={item}>{item}</p>)}</div>;
}

function Links({ project }) {
  const demo = liveLinkFor(project);
  return <>{project.githubLink && <a className="text-link" href={project.githubLink} target="_blank" rel="noopener noreferrer">View source ↗</a>}{demo && <a className="text-link" href={demo.href} target="_blank" rel="noopener noreferrer">{demo.label} ↗</a>}{project.blogLink && <a className="text-link" href={project.blogLink} target="_blank" rel="noopener">Read the blog post ↗</a>}</>;
}

/** Features or plans, each with how far along it is. */
function Work({ items }) {
  return <ul className={styles.work}>{items.map(({ text, state }) => <li key={text}><span>{text}</span> <b data-state={state}>{WORK_STATES[state]}</b></li>)}</ul>;
}

/** The sections this project has something to say in, in reading order. */
function sectionsOf(project, { figures, images, open }) {
  const { approach, implementation, boundaries, challenge } = project.caseStudy;
  const notes = readNotes(project);
  const results = project.results.length ? project.results : notes.figures.map(({ figure, label }) => ({ value: figure, label, method: '' }));
  const overview = project.overview || project.built;
  const interactive = figures.includes('diagram');
  return [
    overview && { id: 'overview', title: 'Overview', body: <Text className={styles.lead}>{overview}</Text> },
    (project.problem || challenge) && { id: 'problem', title: 'The problem', body: <><Text className={styles.pull}>{project.problem}</Text><Text>{challenge}</Text></> },
    (approach || notes.facts.length > 0) && { id: 'approach', title: 'The approach', body: <div className={styles.beside}><Text>{approach}</Text>{notes.facts.length > 0 && <ul className={styles.side}>{notes.facts.map(note => <li key={note}>{note}</li>)}</ul>}</div> },
    (project.system || project.flow.length > 0) && { id: 'architecture', title: 'System architecture', body: <><Text>{project.system}</Text>{project.flow.length > 0 && (interactive ? <CaseArchitecture project={project} /> : <ol className={styles.steps}>{project.flow.map(step => <li key={step}>{step}</li>)}</ol>)}</> },
    (implementation || project.features.length > 0 || images.length > 0 || project.code) && { id: 'implementation', title: 'Implementation', body: <>
      {images.length > 0 && <CaseGallery images={images} onOpen={open} />}
      <Text>{implementation}</Text>
      {project.features.length > 0 && <Work items={project.features} />}
      {project.code && <figure className={styles.code}><pre tabIndex="0" aria-label="Code"><code>{project.code.text}</code></pre>{project.code.caption && <figcaption>{project.code.caption}</figcaption>}</figure>}
    </> },
    project.challenges.length > 0 && { id: 'challenges', title: 'Challenges & solutions', body: <ol className={styles.challenges}>{project.challenges.map(({ problem, tried, fix }) => <li key={problem}><h3>{problem}</h3><dl>{tried && <div><dt>What failed first</dt><dd>{tried}</dd></div>}<div><dt>Solution</dt><dd>{fix}</dd></div></dl></li>)}</ol> },
    results.length > 0 && { id: 'results', title: 'Results & evaluation', body: <ul className={styles.results}>{results.map(({ value, label, method }) => <li key={value + label}><strong>{value}</strong> <span>{label}</span>{method && <p><b>Measured</b> {method}</p>}</li>)}</ul> },
    (project.lessons.length > 0 || boundaries) && { id: 'learned', title: project.lessons.length ? 'What I learned' : 'Limits & status', body: <>
      {project.lessons.length > 0 && <ul className={styles.lessons}>{project.lessons.map(lesson => <li key={lesson}>{lesson}</li>)}</ul>}
      {boundaries && <div className={styles.limits}>{project.lessons.length > 0 && <h3>Limits and status</h3>}<Text>{boundaries}</Text></div>}
    </> },
    project.future.length > 0 && { id: 'future', title: 'Future direction', body: <Work items={project.future} /> },
  ].filter(Boolean);
}

export default function ProjectCasePage({ project }) {
  const nextLink = useRef(null);
  usePointerMotion(nextLink);
  const { featured } = useContent();
  const index = Math.max(0, featured.findIndex(item => item.id === project.id));
  const next = featured.length > 1 ? featured[(index + 1) % featured.length] : null;
  const previous = featured.length > 2 ? featured[(index - 1 + featured.length) % featured.length] : null;
  const page = useRef(null);
  const [shown, setShown] = useState(null);
  const [menu, setMenu] = useState(false);
  const [current, setCurrent] = useState('');
  const figures = figuresFor(project);
  const screen = figures.includes('screen') ? { ...project.screen, alt: project.screen.alt || `${project.title} screenshot`, kind: 'screenshot', place: 'wide' } : null;
  // The first figure opens the page; a screenshot that comes second leads the gallery.
  const screenLeads = figures[0] === 'screen';
  const gallery = [...(screen && !screenLeads ? [screen] : []), ...project.gallery];
  const enlargeable = [...(screen && screenLeads ? [screen] : []), ...gallery].filter(image => image.kind !== 'video');
  const open = image => setShown(image.url);
  const sections = sectionsOf(project, { figures, images: gallery, open });
  const ids = sections.map(section => section.id).join();
  useSwipe(page, { left: next && `/systems/${next.id}`, right: previous && `/systems/${previous.id}` });
  // Mark the section crossing the middle of the screen.
  useEffect(() => {
    if (!window.IntersectionObserver) return undefined;
    const observer = new IntersectionObserver(entries => {
      const entered = entries.find(entry => entry.isIntersecting);
      setCurrent(entered ? entered.target.id : '');
    }, { rootMargin: '-45% 0px -55% 0px' });
    ids.split(',').forEach(id => { const section = document.getElementById(id); if (section) observer.observe(section); });
    return () => observer.disconnect();
  }, [ids]);
  const place = Math.max(0, sections.findIndex(section => section.id === current));
  return <article ref={page} className={styles.page} data-accent={project.accent || undefined}>
    <div className={styles.breadcrumb}><a href={`/#${project.id}`}>← Selected systems</a><span>Case study {index + 1} of {featured.length}</span></div>
    <header className={styles.header}>
      <h1 className="vt-title" style={{ '--vt': `project-${project.id}` }}>{project.title}</h1>
      <p className={styles.statement}>{project.statement || project.subtitle}</p>
      <dl className={styles.facts}>
        {project.categoryDisplay && <div><dt>Category</dt><dd>{project.categoryDisplay}</dd></div>}
        {project.status && <div><dt>Status</dt><dd>{project.status}</dd></div>}
        {project.role && <div><dt>My role</dt><dd className={styles.role}>{project.role}</dd></div>}
        {project.techStack.length > 0 && <div className={styles.stack}><dt>Built with</dt><dd><ul>{project.techStack.map(tech => <li key={tech}>{tech}</li>)}</ul></dd></div>}
      </dl>
      <div className={styles.links}><Links project={project} /></div>
    </header>
    {figures.length > 0 && <div className={styles.opening}>{screenLeads ? <CaseImage image={screen} onOpen={open} lead /> : <div className={styles.drawing}><SystemDiagram project={{ ...project, detail: '' }} /><p><b>Diagram</b> {project.title}, step by step.</p></div>}</div>}
    <div className={styles.body}>
      <nav className={styles.contents} aria-label="Case study sections" data-open={menu || undefined}>
        <button type="button" aria-expanded={menu} aria-controls="case-sections" onClick={() => setMenu(!menu)}><span>{number(place)}</span>{sections[place]?.title}<i aria-hidden="true">{menu ? 'Close' : 'Sections'}</i></button>
        <ol id="case-sections">{sections.map(({ id, title }) => <li key={id}><a href={`#${id}`} aria-current={current === id ? 'location' : undefined} onClick={() => setMenu(false)}>{title}</a></li>)}</ol>
      </nav>
      <div className={styles.sections}>{sections.map(({ id, title, body }, i) => <section key={id} id={id} aria-labelledby={`${id}-title`} data-motion><div className={styles.heading}><span aria-hidden="true">{number(i)}</span><h2 id={`${id}-title`}>{title}</h2></div>{body}</section>)}</div>
    </div>
    <div className={styles.outbound}><Links project={project} /></div>
    {next && <a ref={nextLink} className={styles.next} href={`/systems/${next.id}`}><span>Next case study</span><strong className="vt-title" style={{ '--vt': `project-${next.id}` }}>{next.title}</strong><i className={styles.cursorLabel} aria-hidden="true">Open</i></a>}
    {previous && <a className={styles.previous} href={`/systems/${previous.id}`}>← Previous: {previous.title}</a>}
    {enlargeable.length > 0 && <CaseViewer images={enlargeable} shown={enlargeable.find(image => image.url === shown) || null} onShow={image => setShown(image?.url || null)} />}
  </article>;
}
