/**
 * src/constants/icons.ts
 *
 * One icon language for the whole app: the duotone set in
 * src/components/icons ("D · Soft duotone" — clean line + soft fill inside
 * closed shapes; same set in the admin portal). Always import icons from
 * '@/components/icons', never from lucide directly; after using a new icon
 * name run `npm run icons` to regenerate the set.
 *
 * Stroke weights:
 *   - regular   2     every inline / button / header icon (lucide default)
 *   - emphasis  2.5   tiny glyphs on a solid fill (badges, check dots, FAB +)
 *   - light     1.75  large illustrative icons (empty states, hero art, >= 28px)
 *
 * Meaning (keep these consistent when adding screens):
 *   research work → BookOpen      collaboration / team → Users
 *   topic         → Hash          stage                → Layers
 *   edit          → Pencil        success              → CheckCircle2
 *   shared interest / your topic → Star
 *   personalised suggestion      → Sparkles
 *   needs attention              → BellRing
 *
 * No emoji or text glyphs (✓ ★ → 🎉) as icons — use an icon from @/components/icons.
 */
export const ICON_STROKE = {
  regular: 2,
  emphasis: 2.5,
  light: 1.75,
} as const;
