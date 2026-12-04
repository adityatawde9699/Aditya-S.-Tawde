import { useContent } from '../hooks/usePortfolio';
import SectionHeader from './SectionHeader';
import styles from './Skills.module.css';
export default function Skills() {
  const groups = useContent().skills;
  return <section id="skills" className="lab-section" aria-labelledby="skills-heading"><SectionHeader id="skills-heading" title="Technical skills" subtitle="Grouped by where I use them" />
    <div className={styles.matrix}>{groups.map(group => <div key={group.title} className={styles.group}><h3 className={styles.groupTitle}>{group.title}</h3><ul>{group.badges.map(badge => <li key={badge}>{badge}</li>)}</ul></div>)}</div>
  </section>;
}
