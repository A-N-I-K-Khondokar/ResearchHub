/**
 * src/hooks/useApplicantInsights.ts
 *
 * For the author of a collaboration post: loads each applicant's public
 * profile and published research (once per applicant) and analyses how well
 * the profile fits the post (src/utils/applicantMatch.ts).
 *
 * Reads only what any approved researcher can already read
 * (public_profiles + published research_works) — no rules change.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { getPublicProfile } from '@/services/user.service';
import { getPublishedWorksByAuthor } from '@/services/research.service';
import { analyzeApplicant, latestWork, type MatchResult, type MatchWork } from '@/utils/applicantMatch';
import type { ResearchWork } from '@/types/research.types';
import type { CollabRequest } from '@/types/collab.types';
import type { PublicProfile } from '@/types/user.types';
import type { CurrentWork } from '@/types';

export interface ApplicantInsight {
  loading: boolean;
  match: MatchResult | null;
  works: MatchWork[];
  latest: MatchWork | null;
}

interface Loaded {
  profile: PublicProfile | null;
  works: MatchWork[];
}

const toMs = (ts: any): number => ts?.toMillis?.() ?? (ts instanceof Date ? ts.getTime() : 0);

/**
 * `posts`: the author's collaboration posts the applications belong to (each
 * request is scored against its own post, by `workId`).
 * `currentWorks`: the published feed the screen already loads (for team counts).
 */
export function useApplicantInsights(posts: ResearchWork[], applicants: CollabRequest[], currentWorks: CurrentWork[]) {
  const [loaded, setLoaded] = useState<Record<string, Loaded>>({});
  const inFlight = useRef(new Set<string>());

  const postById = useMemo(() => new Map(posts.map((p) => [p.id, p] as const)), [posts]);
  const scorable = useMemo(() => applicants.filter((a) => postById.has(a.workId)), [applicants, postById]);
  const uids = useMemo(() => [...new Set(scorable.map((a) => a.applicantUid))], [scorable]);

  useEffect(() => {
    uids
      .filter((uid) => !loaded[uid] && !inFlight.current.has(uid))
      .forEach((uid) => {
        inFlight.current.add(uid);
        Promise.all([getPublicProfile(uid).catch(() => null), getPublishedWorksByAuthor(uid).catch(() => [] as ResearchWork[])])
          .then(([profile, works]) => {
            const mapped: MatchWork[] = works.map((w) => ({
              id: w.id,
              title: w.title,
              tags: w.tags ?? [],
              stage: w.stage,
              createdAtMs: toMs(w.createdAt),
            }));
            setLoaded((prev) => ({ ...prev, [uid]: { profile, works: mapped } }));
          })
          .finally(() => inFlight.current.delete(uid));
      });
  }, [uids, loaded]);

  return useMemo(() => {
    const out: Record<string, ApplicantInsight> = {};
    for (const r of scorable) {
      const post = postById.get(r.workId)!;
      const data = loaded[r.applicantUid];
      if (!data) {
        out[r.id] = { loading: true, match: null, works: [], latest: null };
        continue;
      }
      const p = data.profile;
      const works = data.works.filter((w) => w.id !== post.id);
      const teamCount = currentWorks.filter(
        (w) => w.id !== post.id && (w.team ?? []).some((m) => m.uid === r.applicantUid),
      ).length;
      const match = analyzeApplicant(
        { title: post.title, description: post.description, tags: post.tags ?? [], lookingFor: post.lookingFor ?? [] },
        {
          interests: p?.researchInterests ?? [],
          designation: p?.designation ?? r.applicant.designation,
          bio: p?.bio ?? null,
          linkCount: Object.values(p?.socialLinks ?? {}).filter(Boolean).length,
          teamCount,
          works,
          role: r.role,
          message: r.message,
        },
      );
      out[r.id] = { loading: false, match, works, latest: latestWork(works) };
    }
    return out;
  }, [scorable, postById, loaded, currentWorks]);
}

/** Highest-scoring request among `requests` (ties → earlier in the list), or null. */
export function bestMatch(requests: CollabRequest[], insights: Record<string, ApplicantInsight>) {
  let best: { request: CollabRequest; score: number } | null = null;
  for (const r of requests) {
    const score = insights[r.id]?.match?.score;
    if (score === undefined) continue;
    if (!best || score > best.score) best = { request: r, score };
  }
  return best;
}
