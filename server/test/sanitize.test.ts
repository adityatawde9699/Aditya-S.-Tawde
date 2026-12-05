import { describe, expect, it } from 'vitest';

import { containsHtml, sanitizeText } from '../src/lib/sanitize.js';

describe('sanitizeText / containsHtml', () => {
  it('strips tags, script blocks and comments', () => {
    expect(sanitizeText('<b>hi</b> there')).toBe('hi there');
    expect(sanitizeText('<script>alert(1)</script>ok')).toBe('ok');
    expect(sanitizeText('a<!-- note -->b')).toBe('ab');
    expect(containsHtml('<img src=x onerror=alert(1)>')).toBe(true);
    expect(containsHtml('hello <a href="x">link')).toBe(true);
  });

  it('keeps plain text that only uses angle brackets', () => {
    for (const text of ['a < b and c > d', 'latency x<5ms', 'I <3 this', '2 > 1']) {
      expect(containsHtml(text)).toBe(false);
      expect(sanitizeText(text)).toBe(text);
    }
  });
});
