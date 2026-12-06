/**
 * src/utils/showcase.ts
 *
 * Researcher showcase items (users/{uid}/showcase/{id}): papers, projects…
 * with a link. Pure helpers (validation + document builder) shared by the app
 * and the Firestore rules tests. Mirrors isValidShowcaseItem in firestore.rules.
 */

export type ShowcaseType = 'paper' | 'preprint' | 'project' | 'thesis' | 'poster' | 'other';

export const SHOWCASE_TYPES: { id: ShowcaseType; label: string }[] = [
  { id: 'paper', label: 'Paper' },
  { id: 'preprint', label: 'Preprint' },
  { id: 'project', label: 'Project' },
  { id: 'thesis', label: 'Thesis' },
  { id: 'poster', label: 'Poster' },
  { id: 'other', label: 'Other' },
];

export const SHOWCASE_LIMITS = { titleMax: 200, venueMax: 150, urlMax: 500, descriptionMax: 500, itemsMax: 20, yearMin: 1990, yearMax: 2100 } as const;

export interface ShowcaseInput {
  title: string;
  type: ShowcaseType;
  venue: string;
  year: string; // as typed
  url: string;
  description: string;
}

export interface ShowcaseItem {
  id: string;
  title: string;
  type: ShowcaseType;
  venue: string | null;
  year: number | null;
  url: string | null;
  description: string | null;
  createdAt: unknown;
  updatedAt: unknown;
}

/** "doi.org/…" / "arxiv.org/…" → https://…; trims; empty → null. */
export function normalizeUrl(raw: string): string | null {
  const t = raw.trim();
  if (!t) return null;
  if (/^10\.\d{4,9}\/\S+$/.test(t)) return `https://doi.org/${t}`; // bare DOI
  return /^https?:\/\//i.test(t) ? t : `https://${t}`;
}

/** Field → message; empty object when valid. */
export function validateShowcase(input: ShowcaseInput): Partial<Record<keyof ShowcaseInput, string>> {
  const e: Partial<Record<keyof ShowcaseInput, string>> = {};
  const title = input.title.trim();
  if (!title) e.title = 'Add a title.';
  else if (title.length > SHOWCASE_LIMITS.titleMax) e.title = `Keep it under ${SHOWCASE_LIMITS.titleMax} characters.`;
  if (input.venue.trim().length > SHOWCASE_LIMITS.venueMax) e.venue = `Keep it under ${SHOWCASE_LIMITS.venueMax} characters.`;
  const y = input.year.trim();
  if (y) {
    const n = Number(y);
    if (!/^\d{4}$/.test(y) || n < SHOWCASE_LIMITS.yearMin || n > SHOWCASE_LIMITS.yearMax) e.year = 'Use a 4-digit year, e.g. 2025.';
  }
  const url = normalizeUrl(input.url);
  if (url && (url.length > SHOWCASE_LIMITS.urlMax || !/^https?:\/\/[^\s.]+\.[^\s]+$/i.test(url))) e.url = 'Enter a valid link, e.g. https://doi.org/…';
  if (input.description.trim().length > SHOWCASE_LIMITS.descriptionMax) e.description = `Keep it under ${SHOWCASE_LIMITS.descriptionMax} characters.`;
  return e;
}

/** Firestore document. `createdAt` = timestamp on create, the existing value on edit. */
export function buildShowcaseDoc(input: ShowcaseInput, timestamp: unknown, createdAt?: unknown): Record<string, unknown> {
  const year = input.year.trim();
  return {
    title: input.title.trim(),
    type: input.type,
    venue: input.venue.trim() || null,
    year: year ? Number(year) : null,
    url: normalizeUrl(input.url),
    description: input.description.trim() || null,
    createdAt: createdAt ?? timestamp,
    updatedAt: timestamp,
  };
}
