import { useMemo, useState } from 'react';
import { useContent } from '../hooks/usePortfolio';
import { projectsUsing } from '../data/skillEvidence';
import SectionHeader from './SectionHeader';
import styles from './Skills.module.css';

export default function Skills() {
  const { skills: groups, featured, archive } = useContent();
  const [chosen, setChosen] = useState(null);
  const evidence = useMemo(() => new Map(groups.flatMap(group => group.badges).map(skill => [skill, {
    systems: projectsUsing(skill, featured), archived: projectsUsing(skill, archive),
  }])), [groups, featured, archive]);
  // A CMS update can remove the skill that was chosen.
  const used = evidence.get(chosen);
  const hasEvidence = skill => { const { systems, archived } = evidence.get(skill); return systems.length + archived.length > 0; };
  return <section id="skills" className="lab-section" aria-labelledby="skills-heading"><SectionHeader id="skills-heading" title="Technical skills" subtitle="Choose a skill to see the projects that use it" />
    <div className={styles.matrix} data-motion="stagger">{groups.map(group => <div key={group.title} className={styles.group}><h3 className={styles.groupTitle}>{group.title}</h3><ul>{group.badges.map(badge => <li key={badge}>
      {hasEvidence(badge) ? <button type="button" aria-pressed={chosen === badge} onClick={() => setChosen(chosen === badge ? null : badge)}>{badge}</button> : badge}
    </li>)}</ul></div>)}</div>
    <div className={styles.evidence} data-active={used ? '' : undefined}>
      <p className={styles.used} role="status">{used ? <>{chosen}<span>{used.systems.length + used.archived.length} {used.systems.length + used.archived.length === 1 ? 'project' : 'projects'}</span></> : <span>Projects</span>}</p>
      <div>
        <ul className={styles.systems}>{featured.map(project => <li key={project.id} data-used={used?.systems.includes(project) || undefined}><a href={`/systems/${project.id}`}>{project.title}</a></li>)}</ul>
        {used?.archived.length > 0 && <p className={styles.archived}>In the archive: {used.archived.map(project => project.title).join(', ')}</p>}
      </div>
    </div>
  </section>;
}
