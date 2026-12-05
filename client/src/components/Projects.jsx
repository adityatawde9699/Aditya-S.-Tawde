import { useContent } from '../hooks/usePortfolio';
import SectionHeader from './SectionHeader';
import SystemDiagram from './SystemDiagram';
import styles from './Projects.module.css';
export default function Projects() {
  const selected = useContent().featured;
  return <section id="projects" className="lab-section" aria-labelledby="projects-heading">
    <SectionHeader id="projects-heading" title="Selected systems" subtitle="For each project: the problem, the system, and what was built" />
    {selected.map((project, index) => <article key={project.id} id={project.id} className={styles.caseStudy} aria-labelledby={`${project.id}-title`}>
      <div className={styles.projectGrid}>
        <div className={styles.copy} data-motion><h3 id={`${project.id}-title`}>{project.title}</h3><p className={styles.subtitle}>{project.subtitle}</p>
          <p className={styles.projectMeta}><span>{project.categoryDisplay}</span><span className="eyebrow"><span className="status-dot" />{project.status}</span></p>
          <dl className={styles.explanation}>{[['Problem', project.problem], ['System', project.system], ['Built', project.built]].map(([key, value]) => <div key={key}><dt className="mono muted">{key}</dt><dd>{value}</dd></div>)}</dl>
          <ul className={styles.notes}>{project.notes.map(note => <li key={note}>{note}</li>)}</ul>
          <ul className={styles.tech} aria-label={`${project.title} technology stack`}>{project.techStack.map(tech => <li key={tech}>{tech}</li>)}</ul>
          <div className={styles.links}><a href={`/systems/${project.id}`} className="text-link">Read the case study</a>{project.githubLink && <a href={project.githubLink} className="text-link" target="_blank" rel="noopener noreferrer" aria-label={`${project.title} GitHub source`}>GitHub <span aria-hidden="true">↗</span></a>}{project.liveLink && <a href={project.liveLink} className="text-link" target="_blank" rel="noopener noreferrer" aria-label={`${project.title} demo`}>Demo <span aria-hidden="true">↗</span></a>}{project.blogLink && <a href={project.blogLink} className="text-link" target="_blank" rel="noopener" aria-label={`${project.title} blog post`}>Blog <span aria-hidden="true">↗</span></a>}</div>
        </div>
        <div className={styles.visual}><p className={styles.visualHeading}><span>Fig. {index + 1}</span>{project.visual === 'lunar' ? 'Feature correspondence between two lunar images' : `${project.title} architecture`}</p><SystemDiagram project={project} showPipeline={false} /></div>
      </div>
    </article>)}
  </section>;
}
