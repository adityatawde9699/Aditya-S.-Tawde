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
    expect(coerceField(f('select', { options: ['A', 'B'] }), 'B')).toBe('B');
  });

  it.each([
    ['number', 'abc', {}],
    ['json', '{bad', {}],
    ['date', 'yesterday', {}],
    ['url', 'javascript:alert(1)', {}],
    ['url', '//evil.test', {}],
    ['select', 'C', { options: ['A', 'B'] }],
    ['text', '   ', { required: true }],
  ] as const)('rejects bad %s input %j', (type, raw, extra) => {
    expect(() => coerceField(f(type, extra), raw)).toThrow(FieldError);
  });
});
