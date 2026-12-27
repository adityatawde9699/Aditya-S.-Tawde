import { useState, useRef, useEffect } from 'react';
import { sendContact, warmUp } from '../services/api';
import { CONTACT_EMAIL, SOCIAL_LINKS, RESUME_PATH, RESUME_WORD_PATH } from '../config/social';
import usePointerMotion from '../hooks/usePointerMotion';
import SectionHeader from './SectionHeader';
import styles from './Contact.module.css';
const initialForm = { name: '', email: '', message: '', website: '' };
export default function Contact() {
  const [form, setForm] = useState(initialForm);
  const [errors, setErrors] = useState({});
  const [status, setStatus] = useState('');
  const [statusType, setStatusType] = useState('');
  const [loading, setLoading] = useState(false);
  const formRef = useRef(null);
  const submitting = useRef(false);
  const send = useRef(null);
  usePointerMotion(send);
  const [copied, setCopied] = useState('');
  useEffect(() => {
    if (!copied) return undefined;
    const timer = setTimeout(() => setCopied(''), 2500);
    return () => clearTimeout(timer);
  }, [copied]);
  const copyEmail = async () => {
    try { await navigator.clipboard.writeText(CONTACT_EMAIL); setCopied('Copied'); }
    catch { setCopied('Select the address to copy it'); }
  };
  const [slow, setSlow] = useState(false);
  // When the form appeared (reset after each send); the server drops submits
  // made faster than a person could fill it in.
  const shownAt = useRef(0);
  useEffect(() => { shownAt.current = Date.now(); }, []);
  // Wake the backend once the contact section is close to view, so a sleeping
  // free-tier server is ready by the time the visitor hits "Send".
  useEffect(() => {
    const node = formRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') { warmUp(); return undefined; }
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) { warmUp(); observer.disconnect(); }
    }, { rootMargin: '600px 0px' });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  const change = event => {
    const { name, value } = event.target;
    setForm(previous => ({ ...previous, [name]: value }));
    setErrors(previous => ({ ...previous, [name]: '' }));
    setStatus('');
  };
  const submit = async event => {
    event.preventDefault();
    if (submitting.current) return;
    const invalid = {};
    if (!form.name.trim()) invalid.name = 'Name is required';
    else if (form.name.trim().length < 2 || form.name.trim().length > 100) invalid.name = 'Name must be between 2 and 100 characters.';
    if (!form.email.trim()) invalid.email = 'Email is required';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) invalid.email = 'Enter a valid email address.';
    if (!form.message.trim()) invalid.message = 'Message is required';
    else if (form.message.trim().length < 10 || form.message.trim().length > 5000) invalid.message = 'Message must be between 10 and 5000 characters.';
    setErrors(invalid);
    if (Object.keys(invalid).length) {
      formRef.current?.querySelector(`[name="${Object.keys(invalid)[0]}"]`)?.focus();
      return;
    }
    submitting.current = true; setLoading(true); setStatus(''); setSlow(false);
    const slowTimer = setTimeout(() => setSlow(true), 5000);
    try {
      const response = await sendContact({ name: form.name.trim(), email: form.email.trim(), message: form.message.trim(), website: form.website, elapsed_ms: Date.now() - shownAt.current });
      setStatus(response.data.message || 'Message sent successfully!'); setStatusType('success'); setForm(initialForm); shownAt.current = Date.now();
    } catch (error) {
      setStatus(error.message || 'Failed to send. Please email me directly.'); setStatusType('error');
      const fields = error.data?.error;
      if (fields && typeof fields === 'object') setErrors(Object.fromEntries(Object.entries(fields).map(([key, value]) => [key, Array.isArray(value) ? value.join(' ') : String(value)])));
    } finally { clearTimeout(slowTimer); submitting.current = false; setLoading(false); setSlow(false); }
  };
  const links = [
    { name: 'GitHub', href: SOCIAL_LINKS.find(link => link.name === 'GitHub')?.href },
    { name: 'LinkedIn', href: SOCIAL_LINKS.find(link => link.name === 'LinkedIn')?.href },
    { name: 'Email', href: `mailto:${CONTACT_EMAIL}` },
    { name: 'Résumé', href: RESUME_PATH },
  ];
  return <section id="contact" className="lab-section light-panel light-panel-last" aria-labelledby="contact-heading"><SectionHeader id="contact-heading" title="Contact" subtitle="Open to AI/ML internships, generative AI applications, and software collaborations" />
    <div className={styles.lead} data-motion><p>Email is the fastest way to reach me, or use the form.</p><a href={`mailto:${CONTACT_EMAIL}`} className={styles.email}>{CONTACT_EMAIL}</a><button type="button" className={`text-link ${styles.copy}`} onClick={copyEmail}><span key={copied} aria-live="polite">{copied || 'Copy email'}</span></button></div>
    <div className={styles.contactGrid}><div className={styles.note}><div className={styles.links}>{links.filter(link => link.href).map(link => <a key={link.name} className="button secondary" href={link.href} target={link.name === 'Email' ? undefined : '_blank'} rel={link.name === 'Email' ? undefined : 'noopener noreferrer'}>{link.name}<span aria-hidden="true">{link.name === 'Email' ? '' : '↗'}</span></a>)}</div><a className="text-link" href={RESUME_WORD_PATH} download>Résumé as a Word file <span aria-hidden="true">↓</span></a><span className="mono muted">Based in India (IST)</span></div>
      <form ref={formRef} className={styles.form} onSubmit={submit} onFocus={warmUp} noValidate aria-label="Send a message" aria-busy={loading}>
        <div className={styles.inputRow}>{['name', 'email'].map(name => <div className={styles.field} key={name}><label htmlFor={`contact-${name}`} className="mono">{name === 'email' ? 'Email' : 'Name'} <span aria-hidden="true">*</span></label><input id={`contact-${name}`} name={name} type={name === 'email' ? 'email' : 'text'} autoComplete={name} value={form[name]} onChange={change} required maxLength={name === 'email' ? 254 : 100} aria-invalid={!!errors[name]} aria-describedby={errors[name] ? `${name}-error` : undefined} placeholder={name === 'email' ? 'you@example.com' : 'Your name'} />{errors[name] && <span id={`${name}-error`} className={styles.error}>{errors[name]}</span>}</div>)}</div>
        <div className={styles.trap} aria-hidden="true"><label htmlFor="contact-website">Leave this field empty</label><input id="contact-website" name="website" type="text" tabIndex={-1} autoComplete="off" value={form.website} onChange={change} /></div>
        <div className={styles.field}><label htmlFor="contact-message" className="mono">Message <span aria-hidden="true">*</span></label><textarea id="contact-message" name="message" value={form.message} onChange={change} required minLength={10} maxLength={5000} rows={4} aria-invalid={!!errors.message} aria-describedby={errors.message ? 'message-error' : undefined} placeholder="Tell me about the problem…" />{errors.message && <span id="message-error" className={styles.error}>{errors.message}</span>}</div>
        <div role="status" aria-live="polite" aria-atomic="true">{loading && slow && <p className={styles.feedback}><span className="mono">Waking / </span>The server is waking up from sleep — this can take up to a minute. Hang tight.</p>}{status && <p className={styles.feedback}><span className="mono">{statusType === 'success' ? 'Sent / ' : 'Notice / '}</span>{status}</p>}</div>
        <button ref={send} data-magnetic type="submit" className={`button ${styles.send}`} disabled={loading} data-state={loading ? 'sending' : statusType === 'success' && status ? 'sent' : 'idle'}>{loading ? 'Sending…' : statusType === 'success' && status ? 'Message sent' : 'Send message'}</button>
      </form>
    </div>
  </section>;
}
