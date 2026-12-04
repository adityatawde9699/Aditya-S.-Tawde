import styles from './About.module.css';
export default function About() {
  const fields = [['Role', 'B.Tech AI & Data Science student'], ['Focus', 'Generative AI / Machine Learning'], ['Primary', 'Python / scikit-learn / LangGraph'], ['Credential', 'IBM Generative AI Engineering'], ['Location', 'Chh. Sambhajinagar, India'], ['Education', 'JNEC / MGM University']];
  return <div className={styles.profile} role="region" aria-label="Profile">
    <p className={`mono ${styles.label}`}>Profile</p>
    <dl className={styles.fields}>{fields.map(([label, value]) => <div key={label}><dt className="mono muted">{label}</dt><dd>{value}</dd></div>)}</dl>
  </div>;
}
