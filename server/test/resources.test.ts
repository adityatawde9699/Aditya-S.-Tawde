import { describe, expect, it } from 'vitest';

import { coerceField, FieldError, type Field, formatRows, RESOURCES } from '../src/admin/resources.js';

const f = (type: Field['type'], extra: Partial<Field> = {}): Field => ({ key: 'k', label: 'K', type, ...extra });

describe('coerceField', () => {
  it('parses valid values', () => {
    expect(coerceField(f('number'), '42')).toBe(42);
    expect(coerceField(f('number'), '')).toBe(0);
    expect(coerceField(f('json'), '[1,2]')).toEqual([1, 2]);
    expect(coerceField(f('boolean'), 'on')).toBe(true);
    expect(coerceField(f('boolean'), undefined)).toBe(false);
    expect(coerceField(f('date'), '2026-01-31')).toBe('2026-01-31');
    expect(coerceField(f('url'), 'https://example.com')).toBe('https://example.com');
    expect(coerceField(f('image'), ' /images/screens/sonara.webp ')).toBe('/images/screens/sonara.webp');
    expect(coerceField(f('image'), 'https://example.com/a.png')).toBe('https://example.com/a.png');
    expect(coerceField(f('image'), '')).toBe('');
    expect(coerceField(f('select', { options: ['A', 'B'] }), 'B')).toBe('B');
  });

  it.each([
    ['number', 'abc', {}],
    ['json', '{bad', {}],
    ['date', 'yesterday', {}],
    ['url', 'javascript:alert(1)', {}],
    ['url', '//evil.test', {}],
    ['image', 'javascript:alert(1)', {}],
    ['image', '//evil.test/a.png', {}],
    ['image', 'http://example.com/a.png', {}],
    ['image', 'https://example.com/a b.png', {}],
    ['select', 'C', { options: ['A', 'B'] }],
    ['text', '   ', { required: true }],
  ] as const)('rejects bad %s input %j', (type, raw, extra) => {
    expect(() => coerceField(f(type, extra), raw)).toThrow(FieldError);
  });
});

describe('list and URL id fields', () => {
  it('splits one item per line and drops blanks', async () => {
    const { coerceField } = await import('../src/admin/resources.js');
    expect(coerceField({ key: 'techList', label: 'Tech', type: 'lines' }, ' React\r\n\nVite \n')).toEqual(['React', 'Vite']);
  });
  it('accepts only lowercase hyphenated URL ids', async () => {
    const { coerceField, FieldError } = await import('../src/admin/resources.js');
    const field = { key: 'slug', label: 'URL id', type: 'slug' as const };
    expect(coerceField(field, 'amadeus-ai')).toBe('amadeus-ai');
    expect(coerceField(field, 'crystalreadymades.com')).toBe('crystalreadymades.com');
    expect(() => coerceField(field, 'Bad id/')).toThrow(FieldError);
  });
});

describe('case study rows', () => {
  const field = (key: string) => RESOURCES.projects.fields.find((f) => f.key === key)!;
  const both = (key: string, text: string) => { const rows = coerceField(field(key), text); return { rows, text: formatRows(field(key), rows) }; };

  it('reads one row per line and writes it back the same way', () => {
    expect(both('features', ' Read-along | Built\r\n\r\nWindows | in progress ')).toEqual({
      rows: [{ text: 'Read-along', state: 'built' }, { text: 'Windows', state: 'progress' }], text: 'Read-along | Built\nWindows | In progress',
    });
    expect(both('challenges', 'No sound | | A local server')).toEqual({ rows: [{ problem: 'No sound', tried: '', fix: 'A local server' }], text: 'No sound |  | A local server' });
    expect(both('results', '94% | in the top five').text).toBe('94% | in the top five');
    expect(both('results', '')).toEqual({ rows: [], text: '' });
  });
  it('uses the safe default for a part that is left out', () => {
    expect(coerceField(field('future'), 'Study')).toEqual([{ text: 'Study', state: 'planned' }]);
    expect(coerceField(field('gallery'), '/a.webp | Chart | Errors by class')).toEqual([{ url: '/a.webp', kind: 'chart', alt: 'Errors by class', caption: '', place: 'half' }]);
  });
  it('names the line and the problem', () => {
    const bad: [string, string, RegExp][] = [
      ['features', 'Fine | Built\nOther | Done', /line 2 has “Done”; use Built, In progress, Planned, Research idea/],
      ['results', '94%', /line 1 needs “what it is”/],
      ['results', 'a | b | c | d', /line 1 has 4 parts/],
      ['gallery', 'http://a.test/x.png | Chart | X', /needs a link that starts with https/],
      ['gallery', '/a.webp | | X', /needs “kind”/],
    ];
    for (const [key, text, message] of bad) expect(() => coerceField(field(key), text), text).toThrow(message);
  });
  it('keeps code exactly as typed', () => {
    expect(coerceField(field('codeSnippet'), '\r\n  if x:\r\n    go()\r\n')).toBe('  if x:\n    go()');
  });
});
