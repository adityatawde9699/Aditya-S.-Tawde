import styles from './SystemDiagram.module.css';

const number = index => String(index + 1).padStart(2, '0');

function Flow({ steps, arrows = '↓' }) {
  return <ol className={styles.flow}>{steps.map((step, index) => <li key={step} style={{ '--motion-order': index }}>
    <span className={styles.flowNumber}>{number(index)}</span>
    <span className={styles.flowNode}>{step}</span>
    {index < steps.length - 1 && <span className={styles.flowArrow} aria-hidden="true">{arrows}</span>}
  </li>)}</ol>;
}

function Steps({ steps, className, place }) {
  return <ol className={className}>{steps.map((step, index) => <li key={step} style={{ '--motion-order': index, ...place?.(index) }}><span>{number(index)}</span><strong>{step}</strong></li>)}</ol>;
}

// Joins the middle of each row to the next, in percent of the figure's box.
function Links({ steps, x }) {
  return <svg className={styles.links} viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">{steps.slice(1).map((step, index) => <line key={step} style={{ '--motion-order': index }}
    x1={x(index)} y1={((index + 0.5) / steps.length) * 100} x2={x(index + 1)} y2={((index + 1.5) / steps.length) * 100} />)}</svg>;
}

function Pairs({ steps }) {
  return <div className={styles.linked}><Links steps={steps} x={index => (index % 2 ? 56 : 44)} /><Steps steps={steps} className={styles.pairs} place={index => ({ gridColumn: (index % 2) + 1 })} /></div>;
}

function Route({ steps }) {
  const x = index => 6 + (index * 23) % 40;
  return <div className={styles.linked}><Links steps={steps} x={x} /><Steps steps={steps} className={styles.route} place={index => ({ '--x': `${x(index)}%` })} /></div>;
}

/** The CMS picks how a project's flow is drawn; every word in it is a stored step. */
const DRAWINGS = {
  runtime: steps => <Flow steps={steps} />,
  classification: steps => <Flow steps={steps} />,
  support: steps => <Flow steps={steps} arrows="↕" />,
  finance: steps => <Steps steps={steps} className={styles.stack} />,
  planner: steps => <Steps steps={steps} className={styles.stagger} />,
  reader: steps => <Steps steps={steps} className={styles.lines} />,
  lunar: steps => <Pairs steps={steps} />,
  map: steps => <Route steps={steps} />,
};

export default function SystemDiagram({ project, compact = false }) {
  return <figure data-motion="diagram" data-visual={project.visual} className={`${styles.figure} ${compact ? styles.compact : ''}`} style={{ '--steps': project.flow.length }} aria-label={`${project.title} system flow`}>
    <div className={styles.canvas}>{DRAWINGS[project.visual](project.flow)}</div>
    {project.detail && <figcaption className={styles.caption}>{project.detail.replaceAll(' · ', '; ').replace(/\.?$/, '.')}</figcaption>}
  </figure>;
}
