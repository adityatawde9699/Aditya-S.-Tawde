import styles from './ProjectScreen.module.css';

/** A real screen of the project, in greyscale until pointed at. Opens full size. */
export default function ProjectScreen({ project }) {
  const { url, alt, caption } = project.screen;
  return <figure className={styles.screen}>
    <a href={url} target="_blank" rel="noopener noreferrer" aria-label={`Open the ${project.title} screenshot full size`}><img src={url} alt={alt || `${project.title} screenshot`} width="1600" height="1012" loading="lazy" decoding="async" /></a>
    {caption && <figcaption>{caption}</figcaption>}
  </figure>;
}
