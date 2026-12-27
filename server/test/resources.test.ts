import { describe, expect, it } from 'vitest';

import { coerceField, FieldError, type Field } from '../src/admin/resources.js';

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
