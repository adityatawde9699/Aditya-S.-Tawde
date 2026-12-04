import SectionHeader from './SectionHeader';
import styles from './Engineering.module.css';
const principles = [
  ['Build systems', 'Think in data flows, boundaries, and failure modes. The interface is one part of the system.'],
  ['Evaluate the method', 'Compare baselines, use cross-validation, and report held-out results with their dataset context.'],
  ['Engineer for constraints', 'Design around memory, compute, connectivity, and privacy. Constraints shape the architecture.'],
  ['Ship → measure → iterate', 'Make it work, inspect its behavior, and improve it with evidence.'],
];
export default function Engineering() {
  return <section id="about" className={`lab-section ${styles.engineering}`} aria-labelledby="engineering-heading"><SectionHeader id="engineering-heading" title="How I work" subtitle="Four habits behind every project" />
    <p className={styles.statement}>From a model in a notebook to software someone can use.</p>
    <div className={styles.principles}>{principles.map(([title, copy]) => <article key={title}><h3>{title}</h3><p>{copy}</p></article>)}</div>
  </section>;
}
