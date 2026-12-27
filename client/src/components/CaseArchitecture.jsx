import { useState } from 'react';
import styles from './CaseArchitecture.module.css';

/**
 * A project's stored flow, one step at a time: what it does, what it receives
 * and what it passes on. Without JavaScript every explanation is listed (CSS).
 */
export default function CaseArchitecture({ project }) {
  const { flow, flowDetails, detail, title } = project;
  const [chosen, setChosen] = useState(0);
  const explain = step => flowDetails.find(item => item.step === step)?.text;
  return <figure className={styles.figure} data-motion="diagram" aria-label={`${title} system architecture`}>
    <ol role="list" className={styles.steps} style={{ '--steps': flow.length }}>{flow.map((step, index) => {
      const open = index === chosen;
      return <li key={step} style={{ '--step': index }}>
        <button type="button" aria-expanded={open} aria-controls={`step-${index}`} onClick={() => setChosen(index)}><i aria-hidden="true" /><span>{String(index + 1).padStart(2, '0')}</span>{step}</button>
        <div id={`step-${index}`} className={styles.panel} data-open={open || undefined}>
          <h3>{step}</h3>
          {explain(step) && <p>{explain(step)}</p>}
          <dl>
            {index > 0 && <div><dt>Receives from</dt><dd>{flow[index - 1]}</dd></div>}
            {index < flow.length - 1 && <div><dt>Passes to</dt><dd>{flow[index + 1]}</dd></div>}
          </dl>
        </div>
      </li>;
    })}</ol>
    <figcaption><b>Diagram</b>{detail && ` ${detail.replaceAll(' · ', '; ').replace(/\.?$/, '.')}`}</figcaption>
  </figure>;
}
