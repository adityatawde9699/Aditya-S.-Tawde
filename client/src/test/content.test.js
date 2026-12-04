import { describe, expect, it } from 'vitest';
import { bundledContent, normalizeContent, PROJECT_CATEGORIES } from '../data/contentShape';
import { INITIAL_CONTENT } from '../data/content';

describe('site content', () => {
  it('ships the full bundled catalog as a fallback', () => {
    const content = bundledContent();
    expect(content.featured).toHaveLength(9);
    expect(content.archive).toHaveLength(16);
    const categories = PROJECT_CATEGORIES.map(([id]) => id);
    for (const project of [...content.featured, ...content.archive]) expect(categories, project.id).toContain(project.category);
    expect(content.certifications).toHaveLength(18);
    expect(INITIAL_CONTENT.featured.length).toBeGreaterThan(0);
  });
  it('round-trips bundled content through validation unchanged', () => {
    const content = bundledContent();
    expect(normalizeContent(JSON.parse(JSON.stringify(content)))).toEqual(content);
  });
  it('rejects unusable payloads so the snapshot stays on screen', () => {
    expect(normalizeContent(null)).toBeNull();
    expect(normalizeContent({ version: 99, featured: [] })).toBeNull();
    expect(normalizeContent({ version: 1, featured: [] })).toBeNull();
  });
  it('drops unsafe links and unknown diagram types from CMS data', () => {
    const raw = bundledContent();
    raw.featured[0].githubLink = 'javascript:alert(1)';
    raw.featured[0].visual = 'unknown';
    raw.archive[0].liveLink = 'data:text/html,x';
    const content = normalizeContent(raw);
    expect(content.featured[0].githubLink).toBeNull();
    expect(content.featured[0].visual).toBe('runtime');
    expect(content.archive[0].liveLink).toBeNull();
  });
});
