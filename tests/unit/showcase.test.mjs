// Unit tests for showcase helpers (src/utils/showcase.ts).
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { buildShowcaseDoc, normalizeUrl, validateShowcase } from '../../src/utils/showcase.ts';

const base = { title: 'Bangla OCR baseline', type: 'paper', venue: 'ICDAR', year: '2025', url: 'doi.org/10.1/abc', description: '' };

describe('showcase helpers', () => {
  it('normalises links and bare DOIs', () => {
    assert.equal(normalizeUrl(' arxiv.org/abs/1 '), 'https://arxiv.org/abs/1');
    assert.equal(normalizeUrl('10.1145/3292500.3330701'), 'https://doi.org/10.1145/3292500.3330701');
    assert.equal(normalizeUrl('http://x.org'), 'http://x.org');
    assert.equal(normalizeUrl('   '), null);
  });
  it('validates title, year and link', () => {
    assert.deepEqual(validateShowcase(base), {});
    assert.ok(validateShowcase({ ...base, title: '  ' }).title);
    assert.ok(validateShowcase({ ...base, year: '1800' }).year);
    assert.ok(validateShowcase({ ...base, year: '25' }).year);
    assert.ok(validateShowcase({ ...base, url: 'not a link' }).url);
  });
  it('builds the document (trimmed, nulls, numeric year, kept createdAt)', () => {
    const d = buildShowcaseDoc({ ...base, venue: ' ', description: ' Short note ' }, 'NOW', 'BEFORE');
    assert.equal(d.venue, null);
    assert.equal(d.year, 2025);
    assert.equal(d.url, 'https://doi.org/10.1/abc');
    assert.equal(d.description, 'Short note');
    assert.equal(d.createdAt, 'BEFORE');
    assert.equal(d.updatedAt, 'NOW');
  });
});
