import { useEffect, useRef } from 'react';
import styles from './CaseGallery.module.css';

const KINDS = { screenshot: 'Screenshot', chart: 'Chart', concept: 'Concept', video: 'Video' };
const PLACES = { before: 'Before', after: 'After' };
const plainClick = event => event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;

/** Says what a picture is, so a concept never reads as a real screen. */
function Caption({ image }) {
  return <figcaption><b>{[PLACES[image.place], KINDS[image.kind]].filter(Boolean).join(' / ')}</b>{image.caption && ` ${image.caption}`}</figcaption>;
}

/** One picture. It opens larger in place, or as a plain link without JavaScript. */
export function CaseImage({ image, onOpen, lead = false }) {
  if (image.kind === 'video') {
    const file = /\.(mp4|webm)(\?|$)/i.test(image.url);
    return <figure className={styles.figure} data-place={image.place}>
      {file ? <video src={image.url} controls playsInline preload="metadata" aria-label={image.alt} /> : <a className={styles.video} href={image.url} target="_blank" rel="noopener noreferrer">{image.alt} <span aria-hidden="true">↗</span></a>}
      <Caption image={image} />
    </figure>;
  }
  return <figure className={styles.figure} data-place={image.place}>
    <a href={image.url} aria-label={`Enlarge: ${image.alt}`} onClick={event => { if (!plainClick(event)) return; event.preventDefault(); onOpen(image); }}>
      <img src={image.url} alt={image.alt} width="1600" height="1012" decoding="async" {...(lead ? { fetchPriority: 'high' } : { loading: 'lazy' })} />
    </a>
    <Caption image={image} />
  </figure>;
}

/** The enlarged view. The browser keeps the keyboard inside it and Escape closes it. */
export function CaseViewer({ images, shown, onShow }) {
  const dialog = useRef(null);
  const index = images.indexOf(shown);
  useEffect(() => {
    if (shown && !dialog.current.open) dialog.current.showModal();
    if (!shown && dialog.current.open) dialog.current.close();
  }, [shown]);
  const step = by => onShow(images[(index + by + images.length) % images.length]);
  const keys = event => {
    if (images.length < 2 || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    step(event.key === 'ArrowRight' ? 1 : -1);
  };
  return <dialog ref={dialog} className={styles.viewer} aria-label="Enlarged picture" onClose={() => onShow(null)} onKeyDown={keys} onClick={event => { if (event.target === dialog.current) dialog.current.close(); }}>
    {shown && <div className={styles.stage}>
      <div className={styles.bar}>
        <span aria-live="polite">{index + 1} of {images.length}</span>
        {images.length > 1 && <><button type="button" onClick={() => step(-1)}>Previous</button><button type="button" onClick={() => step(1)}>Next</button></>}
        <button type="button" onClick={() => dialog.current.close()}>Close</button>
      </div>
      <figure><img key={shown.url} src={shown.url} alt={shown.alt} /><Caption image={shown} /></figure>
    </div>}
  </dialog>;
}

export default function CaseGallery({ images, onOpen }) {
  return <div className={styles.gallery}>{images.map(image => <CaseImage key={image.url + image.place} image={image} onOpen={onOpen} />)}</div>;
}
