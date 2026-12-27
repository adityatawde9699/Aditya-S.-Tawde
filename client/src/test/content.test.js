import { describe, expect, it } from 'vitest';
import { EMPTY_CONTENT, normalizeContent, PROJECT_CATEGORIES } from '../data/contentShape';
import { readNotes } from '../data/projectNotes';
import { rawContent } from './fixture';

describe('site content', () => {
  it('reads the whole database copy', () => {
    const content = rawContent();
    expect(content.featured).toHaveLength(9);
    expect(content.archive).toHaveLength(16);
    const categories = PROJECT_CATEGORIES.map(([id]) => id);
    for (const project of [...content.featured, ...content.archive]) expect(categories, project.id).toContain(project.category);
    expect(content.certifications).toHaveLength(18);
    expect(content.education.map(item => item.degree)).toContain('Higher Secondary Certificate (HSC)');
  });
  it('passes stored content through validation unchanged', () => {
    const content = rawContent();
    expect(normalizeContent(content)).toEqual(content);
  });
  it('rejects unusable payloads so the snapshot stays on screen', () => {
    expect(normalizeContent(null)).toBeNull();
    expect(normalizeContent({ version: 99, featured: [] })).toBeNull();
    expect(normalizeContent({ version: 1, featured: [] })).toBeNull();
  });
  it('drops unsafe links and unknown diagram types from CMS data', () => {
    const raw = rawContent();
    raw.featured[0].githubLink = 'javascript:alert(1)';
    raw.featured[0].visual = 'unknown';
    raw.archive[0].liveLink = 'data:text/html,x';
    const content = normalizeContent(raw);
    expect(content.featured[0].githubLink).toBeNull();
    expect(content.featured[0].visual).toBe('runtime');
    expect(content.archive[0].liveLink).toBeNull();
  });
  it('takes role, screenshot and figures from the CMS and drops unsafe images', () => {
    const raw = rawContent();
    Object.assign(raw.featured[0], { role: ' Solo project ', screen: { url: 'https://example.com/a.png', alt: 'A', caption: 'B' }, figures: 'diagram' });
    Object.assign(raw.featured[1], { screen: { url: 'javascript:alert(1)' }, figures: 'video' });
    raw.featured[2].screen = { url: '//evil.test/a.png' };
    const [first, second, third] = normalizeContent(raw).featured;
    expect(first).toMatchObject({ role: 'Solo project', screen: { url: 'https://example.com/a.png', alt: 'A', caption: 'B' }, figures: 'diagram' });
    expect(second).toMatchObject({ role: '', screen: null, figures: 'screen' });
    expect(third.screen).toBeNull();
  });
  it('adds nothing of its own: missing fields stay empty', () => {
    const raw = rawContent();
    for (const key of ['screen', 'figures', 'role', 'liveAccess', 'notes', 'flow', 'detail']) for (const project of raw.featured) delete project[key];
    for (const project of normalizeContent(raw).featured) expect(project).toMatchObject({ screen: null, role: '', liveAccess: 'open', notes: [], flow: [], detail: '' });
    const { intro, version: _version, ...rest } = EMPTY_CONTENT;
    for (const value of [...Object.values(intro), ...Object.values(rest)]) expect(value?.length || 0).toBe(0);
    delete raw.intro; delete raw.habits;
    expect(normalizeContent(raw)).toMatchObject({ intro: EMPTY_CONTENT.intro, habits: [] });
  });
  it('finds recorded figures in the key notes', () => {
    expect(readNotes({ notes: ['94.75% recorded test accuracy', '2.3× faster', '1,142 held-out reviews', 'Offline-first'] })).toEqual({
      figures: [
        { note: '94.75% recorded test accuracy', figure: '94.75%', label: 'recorded test accuracy' },
        { note: '2.3× faster', figure: '2.3×', label: 'faster' },
        { note: '1,142 held-out reviews', figure: '1,142', label: 'held-out reviews' },
      ],
      facts: ['Offline-first'],
    });
  });
  it('keeps safe blog links and edit dates from the CMS, drops unsafe ones', () => {
    const raw = rawContent();
    raw.featured[0].blogLink = 'https://coffeenme.vercel.app/posts/one';
    raw.featured[0].updatedAt = '2026-11-30T10:00:00.000Z';
    raw.featured[1].blogLink = 'javascript:alert(1)';
    raw.featured[1].updatedAt = 'yesterday';
    raw.archive[0].blogLink = 'https://coffeenme.vercel.app/posts/two';
    const content = normalizeContent(raw);
    expect(content.featured[0].blogLink).toBe('https://coffeenme.vercel.app/posts/one');
    expect(content.featured[0].updatedAt).toBe('2026-11-30');
    expect(content.featured[1].blogLink).toBeNull();
    expect(content.featured[1].updatedAt).toBeUndefined();
    expect(content.archive[0].blogLink).toBe('https://coffeenme.vercel.app/posts/two');
  });
});
