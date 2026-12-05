import { useContent } from '../hooks/usePortfolio';
import SystemDiagram from './SystemDiagram';
import styles from './ProjectCasePage.module.css';

export default function ProjectCasePage({ project }) {
  const { featured } = useContent();
  const index = Math.max(0, featured.findIndex(item => item.id === project.id));
  const next = featured.length > 1 ? featured[(index + 1) % featured.length] : null;
  return <article className={styles.page}>
    <div className={styles.breadcrumb}><a href="/#projects">← Selected systems</a><span>Case study {index + 1} of {featured.length}</span></div>
    <header className={styles.header}>
      <div className={styles.kicker}><span>{project.categoryDisplay}</span><span><i className="status-dot" />{project.status}</span></div>
      <h1>{project.title}</h1>
      <p className={styles.subtitle}>{project.subtitle}</p>
      <div className={styles.summary}><p>{project.caseStudy?.challenge || project.problem}</p><div><span className="mono muted">Stack / implementation</span><ul>{project.techStack.map(tech => <li key={tech}>{tech}</li>)}</ul></div></div>
    </header>
    <section className={styles.figure} aria-labelledby="system-architecture"><div className={styles.figureHeading}><h2 id="system-architecture">Fig. 01 / system architecture</h2><span>{project.visual.charAt(0).toUpperCase() + project.visual.slice(1)} study</span></div><SystemDiagram project={project} showPipeline={false} /></section>
    <div className={styles.studies}>
      <section><div className={styles.studyHeading}><span>01 /</span><h2>Design approach</h2></div><p>{project.caseStudy?.approach || project.system}</p></section>
      <section><div className={styles.studyHeading}><span>02 /</span><h2>System flow</h2></div><ol className={styles.flow}>{project.flow.map((step, i) => <li key={step}><span>{String(i + 1).padStart(2, '0')}</span>{step}</li>)}</ol></section>
      <section><div className={styles.studyHeading}><span>03 /</span><h2>What I built</h2></div><p>{project.caseStudy?.implementation || project.built}</p><ul className={styles.notes}>{project.notes.map((note, i) => <li key={note}><span>{String(i + 1).padStart(2, '0')}</span>{note}</li>)}</ul></section>
      <section><div className={styles.studyHeading}><span>04 /</span><h2>Constraints & status</h2></div><p>{project.caseStudy?.boundaries || project.detail}</p></section>
    </div>
    <div className={styles.outbound}>{project.githubLink && <a className="text-link" href={project.githubLink} target="_blank" rel="noopener noreferrer">View source ↗</a>}{project.liveLink && <a className="text-link" href={project.liveLink} target="_blank" rel="noopener noreferrer">View demo ↗</a>}{project.blogLink && <a className="text-link" href={project.blogLink} target="_blank" rel="noopener">Read the blog post ↗</a>}</div>
    {next && <a className={styles.next} href={`/systems/${next.id}`}><span>Next case study</span><strong>{next.title}</strong></a>}
  </article>;
}
