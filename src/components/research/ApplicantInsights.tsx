/**
 * src/components/research/ApplicantInsights.tsx
 *
 * Author-side applicant analysis UI (Manage post → Applicants):
 *   - ApplicantControls: sort (Newest · Best match · Recent work), recent-work
 *     filter (All · Active · Related · No recent work) and window (30d · 90d · Any).
 *   - ApplicantMatch: "78% match · Strong" badge, expandable "Why this score",
 *     and the applicant's latest research post.
 */

import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { BookOpen, Check, ChevronDown, ChevronUp, Minus } from '@/components/icons';
import { useTheme } from '@/context/ThemeContext';
import { COMPACT_FONT_SCALE } from '@/constants/typography';
import { fontFamilies, radius, spacing, typography } from '@/constants';
import type { ApplicantInsight } from '@/hooks/useApplicantInsights';
import { topicKey, type RecentFilter, type RecentWindow } from '@/utils/applicantMatch';

export type ApplicantSort = 'newest' | 'match' | 'recent';

const SORTS: { key: ApplicantSort; label: string }[] = [
  { key: 'newest', label: 'Newest' },
  { key: 'match', label: 'Best match' },
  { key: 'recent', label: 'Recent work' },
];
const FILTERS: { key: RecentFilter; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'active', label: 'Active recently' },
  { key: 'related', label: 'Related recent work' },
  { key: 'none', label: 'No recent work' },
];
const WINDOWS: { key: RecentWindow; label: string }[] = [
  { key: 30, label: '30 days' },
  { key: 90, label: '90 days' },
  { key: null, label: 'Any time' },
];

const DAY = 86_400_000;
const ago = (ms: number) => {
  const d = Math.max(0, Math.floor((Date.now() - ms) / DAY));
  if (d === 0) return 'today';
  if (d === 1) return 'yesterday';
  if (d < 30) return `${d} days ago`;
  const m = Math.floor(d / 30);
  return m < 12 ? `${m} mo ago` : `${Math.floor(m / 12)} yr ago`;
};

// ---------------------------------------------------------------------------
// Controls
// ---------------------------------------------------------------------------

export const ApplicantControls: React.FC<{
  sort: ApplicantSort;
  onSort: (s: ApplicantSort) => void;
  filter: RecentFilter;
  onFilter: (f: RecentFilter) => void;
  window: RecentWindow;
  onWindow: (w: RecentWindow) => void;
  shown: number;
  total: number;
}> = ({ sort, onSort, filter, onFilter, window, onWindow, shown, total }) => {
  const { colors } = useTheme();
  const showWindow = sort === 'recent' || filter !== 'all';

  const seg = (active: boolean) => [
    styles.segItem,
    active ? { backgroundColor: colors.surface, borderColor: colors.border } : { borderColor: 'transparent' },
  ];

  return (
    <View style={styles.controls}>
      {/* Sort */}
      <View style={[styles.seg, { backgroundColor: colors.surfaceSubtle }]} accessibilityRole="tablist" accessibilityLabel="Sort applicants">
        {SORTS.map((s) => (
          <TouchableOpacity
            key={s.key}
            onPress={() => onSort(s.key)}
            style={seg(sort === s.key)}
            accessibilityRole="tab"
            accessibilityState={{ selected: sort === s.key }}
          >
            <Text
              maxFontSizeMultiplier={COMPACT_FONT_SCALE}
              style={[styles.segText, { color: sort === s.key ? colors.textPrimary : colors.textSecondary }]}
            >
              {s.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Recent-work filter */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        {FILTERS.map((f) => {
          const on = filter === f.key;
          return (
            <TouchableOpacity
              key={f.key}
              onPress={() => onFilter(f.key)}
              style={[
                styles.chip,
                on ? { backgroundColor: colors.primaryMuted, borderColor: colors.primary } : { borderColor: colors.border },
              ]}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
            >
              <Text maxFontSizeMultiplier={COMPACT_FONT_SCALE} style={[styles.chipText, { color: on ? colors.primary : colors.textSecondary }]}>
                {f.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {/* Window (only when it matters) */}
      {showWindow ? (
        <View style={styles.windowRow}>
          <Text maxFontSizeMultiplier={COMPACT_FONT_SCALE} style={[styles.windowLabel, { color: colors.textSecondary }]}>
            Recent means
          </Text>
          {WINDOWS.map((w) => {
            const on = window === w.key;
            return (
              <TouchableOpacity
                key={String(w.key)}
                onPress={() => onWindow(w.key)}
                hitSlop={6}
                style={[styles.windowItem, on && { backgroundColor: colors.primary }]}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
              >
                <Text maxFontSizeMultiplier={COMPACT_FONT_SCALE} style={[styles.windowText, { color: on ? '#FFFFFF' : colors.textSecondary }]}>
                  {w.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      ) : null}

      {shown !== total ? (
        <Text maxFontSizeMultiplier={COMPACT_FONT_SCALE} style={[styles.count, { color: colors.textMuted }]}>
          Showing {shown} of {total}
        </Text>
      ) : null}
    </View>
  );
};

// ---------------------------------------------------------------------------
// Per-applicant: match badge + why + latest work
// ---------------------------------------------------------------------------

export const ApplicantMatch: React.FC<{
  insight: ApplicantInsight | undefined;
  postTags: string[];
  window: RecentWindow;
  onOpenWork: (id: string) => void;
}> = ({ insight, postTags, window, onOpenWork }) => {
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);

  if (!insight || insight.loading || !insight.match) {
    return (
      <Text maxFontSizeMultiplier={COMPACT_FONT_SCALE} style={[styles.loading, { color: colors.textMuted }]}>
        Analysing profile…
      </Text>
    );
  }

  const { match, latest } = insight;
  const tone =
    match.level === 'strong'
      ? { fg: colors.success, bg: colors.successLight, word: 'Strong' }
      : match.level === 'good'
        ? { fg: colors.warning, bg: colors.warningLight, word: 'Good' }
        : { fg: colors.textSecondary, bg: colors.surfaceSubtle, word: 'Low' };
  const postKeys = new Set(postTags.map(topicKey));
  const latestRelated = latest ? latest.tags.some((t) => postKeys.has(topicKey(t))) : false;
  const latestRecent = latest ? window === null || Date.now() - latest.createdAtMs <= window * DAY : false;

  return (
    <View style={styles.matchWrap}>
      <TouchableOpacity
        onPress={() => setOpen((v) => !v)}
        style={styles.badgeRow}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={`${match.score} percent profile match, ${tone.word}. ${open ? 'Hide' : 'Show'} why`}
      >
        <View style={[styles.badge, { backgroundColor: tone.bg }]}>
          <Text maxFontSizeMultiplier={COMPACT_FONT_SCALE} style={[styles.badgeText, { color: tone.fg }]}>
            {match.score}% match · {tone.word}
          </Text>
        </View>
        {/* Mini bar */}
        <View style={[styles.bar, { backgroundColor: colors.borderSubtle }]}>
          <View style={[styles.barFill, { width: `${match.score}%`, backgroundColor: tone.fg }]} />
        </View>
        <Text maxFontSizeMultiplier={COMPACT_FONT_SCALE} style={[styles.why, { color: colors.primary }]}>
          Why
        </Text>
        {open ? <ChevronUp size={15} color={colors.primary} /> : <ChevronDown size={15} color={colors.primary} />}
      </TouchableOpacity>

      {open ? (
        <View style={[styles.reasons, { backgroundColor: colors.surfaceSubtle }]}>
          {match.parts.map((p) => (
            <View key={p.key} style={styles.partRow}>
              <Text style={[styles.partLabel, { color: colors.textSecondary }]}>{p.label}</Text>
              <View style={[styles.partBar, { backgroundColor: colors.border }]}>
                <View style={[styles.barFill, { width: `${Math.round(p.value * 100)}%`, backgroundColor: colors.primary }]} />
              </View>
              <Text maxFontSizeMultiplier={COMPACT_FONT_SCALE} style={[styles.partPts, { color: colors.textSecondary }]}>
                {Math.round(p.weight * p.value)}/{p.weight}
              </Text>
            </View>
          ))}
          <View style={[styles.sep, { backgroundColor: colors.border }]} />
          {match.reasons.map((r) => (
            <View key={r.text} style={styles.reasonRow}>
              {r.ok ? <Check size={14} color={colors.success} /> : <Minus size={14} color={colors.textMuted} />}
              <Text style={[styles.reasonText, { color: r.ok ? colors.textPrimary : colors.textSecondary }]}>{r.text}</Text>
            </View>
          ))}
        </View>
      ) : null}

      {/* Latest work */}
      {latest ? (
        <TouchableOpacity
          onPress={() => onOpenWork(latest.id)}
          style={styles.latestRow}
          accessibilityRole="button"
          accessibilityLabel={`Latest work: ${latest.title}, ${ago(latest.createdAtMs)}`}
        >
          <BookOpen size={14} color={latestRecent ? colors.primary : colors.textMuted} />
          <Text style={[styles.latestText, { color: colors.textSecondary }]} numberOfLines={1}>
            Latest: <Text style={{ color: colors.textPrimary, fontFamily: fontFamilies.sansSemiBold }}>{latest.title}</Text> · {ago(latest.createdAtMs)}
            {latest.stage ? ` · ${latest.stage}` : ''}
          </Text>
          {latestRelated ? (
            <View style={[styles.relTag, { backgroundColor: colors.primaryMuted }]}>
              <Text maxFontSizeMultiplier={COMPACT_FONT_SCALE} style={[styles.relText, { color: colors.primary }]}>Related</Text>
            </View>
          ) : null}
        </TouchableOpacity>
      ) : (
        <View style={styles.latestRow}>
          <BookOpen size={14} color={colors.textMuted} />
          <Text style={[styles.latestText, { color: colors.textMuted }]}>No research posted yet</Text>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  controls: { gap: spacing.sm, marginBottom: spacing.xs },
  seg: { flexDirection: 'row', borderRadius: radius.button, padding: 3 },
  segItem: { flex: 1, height: 32, borderRadius: radius.button - 3, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  segText: { ...typography.buttonSmall },
  chips: { gap: 6, paddingRight: spacing.sm },
  chip: { height: 30, paddingHorizontal: 12, borderRadius: radius.full, borderWidth: 1, justifyContent: 'center' },
  chipText: { ...typography.caption, fontFamily: fontFamilies.sansSemiBold },
  windowRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  windowLabel: { ...typography.caption },
  windowItem: { paddingHorizontal: 10, height: 26, borderRadius: radius.full, justifyContent: 'center' },
  windowText: { ...typography.caption, fontFamily: fontFamilies.sansSemiBold },
  count: { ...typography.caption },

  loading: { ...typography.caption, marginTop: spacing.sm },
  matchWrap: { marginTop: spacing.sm, gap: 6 },
  badgeRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  badge: { paddingHorizontal: 10, height: 24, borderRadius: radius.full, justifyContent: 'center' },
  badgeText: { ...typography.caption, fontFamily: fontFamilies.sansBold, fontVariant: ['tabular-nums'] },
  bar: { flex: 1, height: 6, borderRadius: 3, overflow: 'hidden' },
  barFill: { height: '100%', borderRadius: 3 },
  why: { ...typography.caption, fontFamily: fontFamilies.sansSemiBold },
  reasons: { borderRadius: radius.md, padding: 12, gap: 8 },
  partRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  partLabel: { ...typography.caption, width: 118 },
  partBar: { flex: 1, height: 5, borderRadius: 3, overflow: 'hidden' },
  partPts: { ...typography.caption, width: 40, textAlign: 'right', fontVariant: ['tabular-nums'] },
  sep: { height: StyleSheet.hairlineWidth, marginVertical: 2 },
  reasonRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  reasonText: { ...typography.bodySmall, flex: 1 },
  latestRow: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 24 },
  latestText: { ...typography.caption, flex: 1 },
  relTag: { paddingHorizontal: 8, height: 20, borderRadius: radius.full, justifyContent: 'center' },
  relText: { ...typography.micro, fontFamily: fontFamilies.sansSemiBold },
});
