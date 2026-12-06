/**
 * src/components/profile/RecentWork.tsx
 *
 * "Recent work" — top of a researcher's profile. Answers "is this person
 * active, and on what?" before anyone reaches out to collaborate:
 *   - activity summary (last active, posts in 90 days, open collaborations)
 *   - the latest post, highlighted
 *   - a short timeline of the next most recent posts
 *
 * Uses published research posts only (visible to every approved researcher);
 * contact details stay connection-only elsewhere on the profile.
 */

import React, { useMemo } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Activity, BookOpen, ChevronRight, Clock, Layers, Users } from '@/components/icons';
import { useTheme } from '@/context/ThemeContext';
import { StatusChip } from '@/components/common/StatusChip';
import { card, cardShadow } from '@/constants/cards';
import { COMPACT_FONT_SCALE } from '@/constants/typography';
import { fontFamilies, radius, spacing, typography } from '@/constants';
import type { ResearchWork } from '@/types/research.types';

const DAY = 86_400_000;
const TIMELINE_MAX = 4;

const ms = (ts: any): number => ts?.toMillis?.() ?? (ts instanceof Date ? ts.getTime() : 0);

function ago(t: number, now = Date.now()): string {
  if (!t) return 'some time ago';
  const d = Math.floor((now - t) / DAY);
  if (d <= 0) return 'today';
  if (d === 1) return 'yesterday';
  if (d < 30) return `${d} days ago`;
  const m = Math.floor(d / 30);
  if (m < 12) return `${m} month${m === 1 ? '' : 's'} ago`;
  const y = Math.floor(m / 12);
  return `${y} year${y === 1 ? '' : 's'} ago`;
}

const asTag = (t: string) => (t.startsWith('#') ? t : `#${t.replace(/\s+/g, '')}`);

export const RecentWork: React.FC<{
  works: ResearchWork[];
  firstName: string;
  onOpen: (work: ResearchWork) => void;
  /** Scrolls to the full lists further down. */
  onSeeAll?: () => void;
}> = ({ works, firstName, onOpen, onSeeAll }) => {
  const { colors, isDark } = useTheme();

  const data = useMemo(() => {
    const now = Date.now();
    const sorted = [...works].sort((a, b) => ms(b.createdAt) - ms(a.createdAt));
    const lastActive = works.reduce((m, w) => Math.max(m, ms(w.createdAt), ms(w.updatedAt)), 0);
    const in90 = works.filter((w) => now - ms(w.createdAt) <= 90 * DAY).length;
    const openCollabs = works.filter((w) => w.postType === 'collaboration' && w.collabStatus !== 'closed').length;
    const daysSince = lastActive ? Math.floor((now - lastActive) / DAY) : Infinity;
    return { sorted, lastActive, in90, openCollabs, daysSince };
  }, [works]);

  const latest = data.sorted[0];
  const rest = data.sorted.slice(1, 1 + TIMELINE_MAX);
  const activeTone = data.daysSince <= 30 ? colors.success : data.daysSince <= 90 ? colors.warning : colors.textMuted;

  return (
    <View style={styles.section} accessibilityLabel="Recent work">
      <View style={styles.headRow}>
        <Text style={[styles.title, { color: colors.textPrimary }]} accessibilityRole="header">
          Recent work
        </Text>
        {works.length > 1 && onSeeAll ? (
          <TouchableOpacity onPress={onSeeAll} hitSlop={8} style={styles.seeAll} accessibilityRole="button">
            <Text maxFontSizeMultiplier={COMPACT_FONT_SCALE} style={[styles.seeAllText, { color: colors.primary }]}>
              All {works.length}
            </Text>
            <ChevronRight size={15} color={colors.primary} />
          </TouchableOpacity>
        ) : null}
      </View>

      {/* Activity summary */}
      <View style={styles.summary}>
        <View style={styles.summaryItem}>
          <Activity size={14} color={activeTone} />
          <Text maxFontSizeMultiplier={COMPACT_FONT_SCALE} style={[styles.summaryText, { color: activeTone }]}>
            {data.lastActive ? `Active ${ago(data.lastActive)}` : 'No activity yet'}
          </Text>
        </View>
        <View style={styles.summaryItem}>
          <BookOpen size={14} color={colors.textSecondary} />
          <Text maxFontSizeMultiplier={COMPACT_FONT_SCALE} style={[styles.summaryText, { color: colors.textSecondary }]}>
            {data.in90} post{data.in90 === 1 ? '' : 's'} in 90 days
          </Text>
        </View>
        {data.openCollabs > 0 ? (
          <View style={styles.summaryItem}>
            <Users size={14} color={colors.primary} />
            <Text maxFontSizeMultiplier={COMPACT_FONT_SCALE} style={[styles.summaryText, { color: colors.primary }]}>
              {data.openCollabs} open collaboration{data.openCollabs === 1 ? '' : 's'}
            </Text>
          </View>
        ) : null}
      </View>

      {!latest ? (
        <View style={[styles.empty, { backgroundColor: colors.surfaceSubtle }]}>
          <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
            {firstName} hasn’t shared any research yet.
          </Text>
        </View>
      ) : (
        <>
          {/* Latest post, highlighted */}
          <TouchableOpacity
            activeOpacity={card.pressOpacity}
            onPress={() => onOpen(latest)}
            style={[styles.latest, { backgroundColor: colors.surface, borderColor: colors.primaryLight }, cardShadow(isDark)]}
            accessibilityRole="button"
            accessibilityLabel={`Latest: ${latest.postType === 'collaboration' ? 'collaboration' : 'research work'}, ${latest.stage}, ${latest.title}, ${ago(ms(latest.createdAt))}`}
          >
            <View style={styles.latestHead}>
              <Text maxFontSizeMultiplier={COMPACT_FONT_SCALE} style={[styles.overline, { color: colors.primary }]}>
                Latest · {ago(ms(latest.createdAt))}
              </Text>
            </View>
            <View style={styles.chips}>
              {latest.postType === 'collaboration' ? (
                <StatusChip
                  label={latest.collabStatus === 'closed' ? 'Collaboration · Team formed' : 'Collaboration · Open'}
                  tone={latest.collabStatus === 'closed' ? 'success' : 'primary'}
                  icon={Users}
                />
              ) : (
                <StatusChip label="Research" icon={BookOpen} />
              )}
              {latest.stage ? <StatusChip label={latest.stage} icon={Layers} /> : null}
            </View>
            <Text style={[styles.latestTitle, { color: colors.textPrimary }]} numberOfLines={2}>
              {latest.title}
            </Text>
            <Text style={[styles.latestDesc, { color: colors.textSecondary }]} numberOfLines={2}>
              {latest.description}
            </Text>
            {latest.tags?.length ? (
              <Text maxFontSizeMultiplier={COMPACT_FONT_SCALE} style={[styles.tags, { color: colors.textMuted }]} numberOfLines={1}>
                {latest.tags.slice(0, 3).map(asTag).join('  ')}
                {latest.tags.length > 3 ? `  +${latest.tags.length - 3}` : ''}
              </Text>
            ) : null}
          </TouchableOpacity>

          {/* Timeline */}
          {rest.length > 0 ? (
            <View style={styles.timeline}>
              {rest.map((w, i) => (
                <TouchableOpacity
                  key={w.id}
                  activeOpacity={0.7}
                  onPress={() => onOpen(w)}
                  style={styles.tRow}
                  accessibilityRole="button"
                  accessibilityLabel={`${w.title}, ${ago(ms(w.createdAt))}`}
                >
                  <View style={styles.tRail}>
                    <View style={[styles.tDot, { backgroundColor: w.postType === 'collaboration' ? colors.primary : colors.textMuted }]} />
                    {i < rest.length - 1 ? <View style={[styles.tLine, { backgroundColor: colors.border }]} /> : null}
                  </View>
                  <View style={styles.tBody}>
                    <Text style={[styles.tTitle, { color: colors.textPrimary }]} numberOfLines={1}>
                      {w.title}
                    </Text>
                    <View style={styles.tMeta}>
                      <Clock size={11} color={colors.textMuted} />
                      <Text maxFontSizeMultiplier={COMPACT_FONT_SCALE} style={[styles.tMetaText, { color: colors.textMuted }]} numberOfLines={1}>
                        {ago(ms(w.createdAt))} · {w.postType === 'collaboration' ? 'Collaboration' : 'Research'} · {w.stage}
                      </Text>
                    </View>
                  </View>
                  <ChevronRight size={16} color={colors.textMuted} />
                </TouchableOpacity>
              ))}
            </View>
          ) : null}
        </>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  section: { marginBottom: spacing.lg, gap: spacing.sm },
  headRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { ...typography.sectionTitle },
  seeAll: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  seeAllText: { ...typography.buttonSmall },
  summary: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md, rowGap: 6 },
  summaryItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  summaryText: { ...typography.caption, fontFamily: fontFamilies.sansSemiBold },
  empty: { borderRadius: radius.md, padding: spacing.md },
  emptyText: { ...typography.bodySmall },
  latest: { borderWidth: 1, borderRadius: card.radius, padding: card.padding, gap: 8 },
  latestHead: { flexDirection: 'row', alignItems: 'center' },
  overline: { ...typography.overline },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  latestTitle: { ...typography.cardTitle, fontSize: 17, lineHeight: 23 },
  latestDesc: { ...typography.bodySmall },
  tags: { ...typography.caption },
  timeline: { paddingTop: 2 },
  tRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, minHeight: 48 },
  tRail: { width: 12, alignItems: 'center', paddingTop: 5 },
  tDot: { width: 8, height: 8, borderRadius: 4 },
  tLine: { width: 2, flex: 1, marginTop: 4, minHeight: 28 },
  tBody: { flex: 1, minWidth: 0, paddingBottom: 10 },
  tTitle: { ...typography.label, fontFamily: fontFamilies.sansSemiBold },
  tMeta: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 },
  tMetaText: { ...typography.caption, flexShrink: 1 },
});
