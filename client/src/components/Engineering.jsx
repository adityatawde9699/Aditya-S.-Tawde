import { Fragment } from 'react';
import { useContent } from '../hooks/usePortfolio';
import { hasWorkSection } from '../data/contentShape';
import SectionHeader from './SectionHeader';
import styles from './Engineering.module.css';
export default function Engineering() {
  const content = useContent();
  const { intro, habits } = content;
  if (!hasWorkSection(content)) return null;
  return <section id="about" className={"lab-section light-panel"} aria-labelledby="engineering-heading"><SectionHeader id="engineering-heading" title="How I work" subtitle={intro.workSubtitle} />
    {intro.workStatement && <p className={styles.statement} style={{ '--words': intro.workStatement.split(/\s+/).length }}>{intro.workStatement.split(/\s+/).map((word, index) => <Fragment key={index}>{index > 0 && ' '}<span style={{ '--word': index }}>{word}</span></Fragment>)}</p>}
    {habits.length > 0 && <div className={styles.principles} data-motion="stagger">{habits.map(({ title, detail }) => <article key={title}><h3>{title}</h3><p>{detail}</p></article>)}</div>}
  </section>;
}
