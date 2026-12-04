import { useContent } from '../hooks/usePortfolio';
import SectionHeader from './SectionHeader';
import styles from './Experience.module.css';
export default function Experience() {
  const { certifications: certificates, professionalCertification: professional, activities, education } = useContent();
  return <section id="experience" className="lab-section" aria-labelledby="experience-heading"><SectionHeader id="experience-heading" title="Journey" subtitle="Education, certificates, and events" />
    {education.map(item => <div key={item.degree + item.institution} className={styles.education}>
      <div className={styles.timeline}><span>{item.start}</span><div aria-hidden="true"><i /></div><span>{item.end || 'Present'}</span></div>
      <div className={styles.degree}><p className="mono muted">{item.end ? 'Completed' : 'In progress'}</p><h3>{item.degree}{item.field && <><br /><span>{item.field}</span></>}</h3><p className={styles.college}>{item.institution}{item.location && <><br /><span>{item.location}</span></>}</p></div>
    </div>)}
    <div className={styles.archiveHeader}><h3 className="mono">Certifications</h3><span className="mono muted">{certificates.length} courses and certificates</span></div>
    {professional && <div className={styles.credential}><p className="mono muted">Professional certificate</p><h4>{professional.name}</h4><p>{[professional.issuer, professional.date, professional.courses && `${professional.courses} courses`].filter(Boolean).join(', ')}</p></div>}
    <ol className={styles.certificates}>{certificates.map(certificate => <li key={certificate.name}><span>{certificate.name}{certificate.courses && <small className={styles.courseCount}>{certificate.courses}-course professional certificate</small>}</span><span className="mono muted">{certificate.issuer}{certificate.date && <><br />{certificate.date}</>}</span>{certificate.url && <a className="text-link" href={certificate.url} target="_blank" rel="noopener noreferrer" aria-label={`Verify ${certificate.name}`}>Verify ↗</a>}</li>)}</ol>
    {activities.length > 0 && <><div className={styles.archiveHeader}><h3 className="mono">Activities &amp; milestones</h3></div>
    <div className={styles.activities}>{activities.map(activity => <div key={activity.name}><span className="mono muted">{activity.date}</span><h4>{activity.name}</h4><p>{activity.detail}</p></div>)}</div></>}
  </section>;
}
