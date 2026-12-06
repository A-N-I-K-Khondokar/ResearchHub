// Unit tests for the applicant match score and recent-work filters (src/utils/applicantMatch.ts).
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { analyzeApplicant, keywordsOf, latestWork, passesRecentFilter } from '../../src/utils/applicantMatch.ts';

const DAY = 86_400_000;
const NOW = Date.UTC(2026, 11, 6);

const post = {
  title: 'Bangla OCR dataset',
  description: 'Build a handwriting dataset and a baseline OCR model for Bangla script.',
  tags: ['#BanglaNLP', '#OCR', 'Machine Learning'],
  lookingFor: ['#DataAnnotation', 'ML Engineer'],
};

const strong = {
  interests: ['Bangla NLP', 'machine learning', 'Computer Vision'],
  designation: 'Graduate Researcher',
  bio: 'I work on OCR and dataset annotation for Bangla handwriting.',
  linkCount: 2,
  teamCount: 1,
  works: [
    { id: 'w1', title: 'Bangla OCR baseline', tags: ['#OCR'], createdAtMs: NOW - 5 * DAY },
    { id: 'w2', title: 'Handwriting dataset cleanup', tags: ['#BanglaNLP'], createdAtMs: NOW - 60 * DAY },
  ],
  role: '#DataAnnotation',
  message: 'I have annotated 5k handwriting samples.',
};

const weak = {
  interests: ['Cybersecurity'],
  designation: 'Undergraduate Researcher',
  bio: 'Network security enthusiast.',
  linkCount: 0,
  teamCount: 0,
  works: [{ id: 'w3', title: 'Firewall rules study', tags: ['#Cybersecurity'], createdAtMs: NOW - 200 * DAY }],
  role: 'Frontend Developer',
  message: null,
};

describe('analyzeApplicant', () => {
  it('scores a well-matched profile as strong, with reasons', () => {
    const r = analyzeApplicant(post, strong);
    assert.ok(r.score >= 70, `score ${r.score}`);
    assert.equal(r.level, 'strong');
    assert.deepEqual(r.matchedTopics.sort(), ['Bangla NLP', 'Machine Learning']);
    assert.equal(r.relatedWorks.length, 2);
    assert.ok(r.reasons.every((x) => x.ok));
  });

  it('scores an unrelated profile as low and explains why', () => {
    const r = analyzeApplicant(post, weak);
    assert.ok(r.score < 40, `score ${r.score}`);
    assert.equal(r.level, 'low');
    assert.equal(r.matchedTopics.length, 0);
    assert.ok(r.reasons.some((x) => !x.ok && /isn’t in your/.test(x.text)));
  });

  it('matches topics regardless of case, # and spaces', () => {
    const r = analyzeApplicant(post, { ...weak, interests: ['#bangla-nlp', 'OCR'] });
    assert.equal(r.matchedTopics.length, 2);
  });

  it('weights add up to 100 and the score stays within 0–100', () => {
    const r = analyzeApplicant(post, strong);
    assert.equal(r.parts.reduce((s, p) => s + p.weight, 0), 100);
    assert.ok(r.score >= 0 && r.score <= 100);
  });

  it('keywordsOf drops stop words and splits #CamelCase', () => {
    const k = keywordsOf('We are using #BanglaNLP for the project');
    assert.ok(k.has('bangla') && k.has('nlp'));
    assert.ok(!k.has('the') && !k.has('using') && !k.has('project'));
  });
});

describe('recent work', () => {
  it('finds the latest work', () => {
    assert.equal(latestWork(strong.works).id, 'w1');
    assert.equal(latestWork([]), null);
  });

  it('filters by window: 30 days, 90 days, any time', () => {
    assert.equal(passesRecentFilter('active', strong.works, post.tags, 30, NOW), true);
    assert.equal(passesRecentFilter('active', weak.works, post.tags, 90, NOW), false);
    assert.equal(passesRecentFilter('active', weak.works, post.tags, null, NOW), true);
    assert.equal(passesRecentFilter('none', weak.works, post.tags, 30, NOW), true);
  });

  it('"related" needs a recent work sharing a post topic', () => {
    assert.equal(passesRecentFilter('related', strong.works, post.tags, 30, NOW), true);
    assert.equal(passesRecentFilter('related', weak.works, post.tags, null, NOW), false);
  });
});
