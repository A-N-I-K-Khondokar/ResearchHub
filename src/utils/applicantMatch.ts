/**
 * src/utils/applicantMatch.ts
 *
 * Rule-based analysis of how well an applicant's profile fits a collaboration
 * post, plus "recent work" helpers for filtering applicants.
 *
 * Pure (no React Native / Firebase imports) so it runs in Node unit tests.
 *
 * Score = weighted sum of five parts (0–100):
 *   interests 35 · related work 25 · role fit 20 · keywords 15 · track record 5
 */

// ---------------------------------------------------------------------------
// Inputs
// ---------------------------------------------------------------------------

export interface MatchPost {
  title: string;
  description: string;
  /** Post topics, e.g. ['#BanglaNLP', 'Machine Learning']. */
  tags: string[];
  /** Roles the post is looking for. */
  lookingFor: string[];
}

export interface MatchWork {
  id: string;
  title: string;
  tags: string[];
  stage?: string | null;
  /** Milliseconds since epoch. */
  createdAtMs: number;
}

export interface MatchApplicant {
  interests: string[];
  designation?: string | null;
  bio?: string | null;
  /** Number of profile links (GitHub, Scholar, website…). */
  linkCount: number;
  /** Teams they are already on (other posts). */
  teamCount: number;
  /** Their own published research posts (not this post). */
  works: MatchWork[];
  /** From the application. */
  role: string;
  message?: string | null;
}

// ---------------------------------------------------------------------------
// Output
// ---------------------------------------------------------------------------

export type MatchLevel = 'strong' | 'good' | 'low';

export interface MatchPart {
  key: 'interests' | 'work' | 'role' | 'keywords' | 'record';
  label: string;
  weight: number;
  /** 0–1 */
  value: number;
}

export interface MatchReason {
  ok: boolean;
  text: string;
}

export interface MatchResult {
  score: number;
  level: MatchLevel;
  parts: MatchPart[];
  reasons: MatchReason[];
  matchedTopics: string[];
  relatedWorks: MatchWork[];
  keywords: string[];
}

// ---------------------------------------------------------------------------
// Text helpers
// ---------------------------------------------------------------------------

/** Same normalisation as tagMatchKey (case, '#', spaces, punctuation ignored). */
export const topicKey = (value: string): string => value.toLowerCase().replace(/[^a-z0-9]/g, '');

const pretty = (tag: string) => tag.replace(/^#/, '').replace(/([a-z])([A-Z])/g, '$1 $2');

const STOP = new Set(
  (
    'a an the and or of for to in on at by with from into about as is are be been was were this that these those it its ' +
    'we our you your i my me they their them he she his her will would can could should may might also using use used ' +
    'work working research project projects study studies new based team help looking want need'
  ).split(' '),
);

/** Lowercase word set (≥3 letters, no stop words); also splits #CamelCase tags. */
export function keywordsOf(text: string): Set<string> {
  const expanded = text.replace(/#/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2');
  const out = new Set<string>();
  for (const w of expanded.toLowerCase().split(/[^a-z0-9]+/)) {
    if (w.length >= 3 && !STOP.has(w)) out.add(w);
  }
  return out;
}


// ---------------------------------------------------------------------------
// Analysis
// ---------------------------------------------------------------------------

export function analyzeApplicant(post: MatchPost, a: MatchApplicant): MatchResult {
  const postTopics = [...new Map(post.tags.map((t) => [topicKey(t), t] as const)).entries()].filter(([k]) => k);
  const postTopicKeys = new Set(postTopics.map(([k]) => k));
  const interestKeys = new Set(a.interests.map(topicKey).filter(Boolean));

  // 1. Interests vs post topics
  const matchedTopics = postTopics.filter(([k]) => interestKeys.has(k)).map(([, t]) => pretty(t));
  const interestsValue = postTopics.length ? matchedTopics.length / postTopics.length : 0;

  // 2. Their own work: shares a topic, or its title shares keywords with the post
  const postWords = keywordsOf(`${post.title} ${post.tags.join(' ')}`);
  const relatedWorks = a.works.filter(
    (w) => w.tags.some((t) => postTopicKeys.has(topicKey(t))) || [...keywordsOf(w.title)].some((x) => postWords.has(x)),
  );
  const workValue = Math.min(1, relatedWorks.length / 2); // 2+ related works = full marks

  // 3. Role fit: applied role is one the post wants (+ bio/designation mention it)
  const roleKeys = new Set(post.lookingFor.map(topicKey));
  const roleListed = roleKeys.has(topicKey(a.role));
  const roleWords = keywordsOf(a.role);
  const aboutWords = keywordsOf(`${a.designation ?? ''} ${a.bio ?? ''} ${a.message ?? ''}`);
  const roleMentioned = [...roleWords].some((w) => aboutWords.has(w));
  const roleValue = (roleListed ? 0.7 : 0) + (roleMentioned ? 0.3 : 0);

  // 4. Keywords: bio + message vs post title / description / topics
  const postAllWords = keywordsOf(`${post.title} ${post.description} ${post.tags.join(' ')}`);
  const theirWords = keywordsOf(`${a.bio ?? ''} ${a.message ?? ''}`);
  const keywords = [...postAllWords].filter((w) => theirWords.has(w)).slice(0, 6);
  const keywordValue = Math.min(1, keywords.length / 4); // 4+ shared keywords = full marks

  // 5. Track record: links and teams
  const recordValue = Math.min(1, (a.linkCount > 0 ? 0.5 : 0) + (a.teamCount > 0 ? 0.5 : 0));

  const parts: MatchPart[] = [
    { key: 'interests', label: 'Research interests', weight: 35, value: interestsValue },
    { key: 'work', label: 'Related work', weight: 25, value: workValue },
    { key: 'role', label: 'Role fit', weight: 20, value: roleValue },
    { key: 'keywords', label: 'Bio & message', weight: 15, value: keywordValue },
    { key: 'record', label: 'Track record', weight: 5, value: recordValue },
  ];
  const score = Math.round(parts.reduce((s, p) => s + p.weight * p.value, 0));
  const level: MatchLevel = score >= 70 ? 'strong' : score >= 40 ? 'good' : 'low';

  const reasons: MatchReason[] = [
    matchedTopics.length
      ? { ok: true, text: `Interests match: ${matchedTopics.join(', ')}` }
      : { ok: false, text: postTopics.length ? 'No interests match this post’s topics' : 'This post has no topics to compare' },
    relatedWorks.length
      ? { ok: true, text: `Posted ${relatedWorks.length} related work${relatedWorks.length === 1 ? '' : 's'}: ${relatedWorks.slice(0, 2).map((w) => `“${w.title}”`).join(', ')}` }
      : { ok: false, text: a.works.length ? 'Their posts are on other topics' : 'Hasn’t posted any research yet' },
    roleListed
      ? { ok: true, text: `Applied as ${a.role}, a role you’re looking for${roleMentioned ? ' (and mentions it)' : ''}` }
      : { ok: false, text: `Applied as ${a.role}, which isn’t in your “looking for” list` },
    keywords.length
      ? { ok: true, text: `Bio / message mentions: ${keywords.join(', ')}` }
      : { ok: false, text: 'Bio and message don’t mention this post’s keywords' },
    {
      ok: recordValue > 0,
      text: [a.teamCount > 0 ? `On ${a.teamCount} other team${a.teamCount === 1 ? '' : 's'}` : null, a.linkCount > 0 ? 'Has profile links' : 'No GitHub / Scholar links']
        .filter(Boolean)
        .join(' · '),
    },
  ];

  return { score, level, parts, reasons, matchedTopics, relatedWorks, keywords };
}

// ---------------------------------------------------------------------------
// Recent work
// ---------------------------------------------------------------------------

/** null = any time */
export type RecentWindow = 30 | 90 | null;

const DAY = 86_400_000;

export function latestWork(works: MatchWork[]): MatchWork | null {
  return works.reduce<MatchWork | null>((best, w) => (!best || w.createdAtMs > best.createdAtMs ? w : best), null);
}

export function recentWorks(works: MatchWork[], window: RecentWindow, now = Date.now()): MatchWork[] {
  return window === null ? works : works.filter((w) => now - w.createdAtMs <= window * DAY);
}

export type RecentFilter = 'all' | 'active' | 'related' | 'none';

/** Does an applicant pass the recent-work filter? */
export function passesRecentFilter(
  filter: RecentFilter,
  works: MatchWork[],
  postTags: string[],
  window: RecentWindow,
  now = Date.now(),
): boolean {
  if (filter === 'all') return true;
  const recent = recentWorks(works, window, now);
  if (filter === 'active') return recent.length > 0;
  if (filter === 'none') return recent.length === 0;
  const keys = new Set(postTags.map(topicKey));
  return recent.some((w) => w.tags.some((t) => keys.has(topicKey(t))));
}
