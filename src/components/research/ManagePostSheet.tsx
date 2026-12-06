/**
 * src/components/research/ManagePostSheet.tsx
 *
 * Author-only "Manage post" sheet: edit, accepting applications (open /
 * team formed), applicants with Accept / Decline, and delete. Keeps every
 * owner control out of the public reading layout.
 */

import React, { useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, ScrollView, StyleSheet, Switch, Text, TouchableOpacity, View } from 'react-native';
import { ToastOutlet } from '@/context/ToastContext';
import { ProfileLink } from '@/components/common/ProfileLink';
import { COMPACT_FONT_SCALE } from '@/constants/typography';
import { useRouter } from 'expo-router';
import { ArrowLeft, Check, ChevronRight, Pencil, Send, Settings2, UserMinus, X, XCircle } from '@/components/icons';
import { RemoveMemberPanel } from './RemoveMemberSheet';
import { ApplicantControls, ApplicantMatch, type ApplicantSort } from './ApplicantInsights';
import { bestMatch, type ApplicantInsight } from '@/hooks/useApplicantInsights';
import { passesRecentFilter, type RecentFilter, type RecentWindow } from '@/utils/applicantMatch';
import { useTheme } from '@/context/ThemeContext';
import { Avatar } from '@/components/common/Avatar';
import { SoftDangerButton } from '@/components/common/SoftDangerButton';
import { formatWorkDate } from '@/services/research.service';
import type { ResearchWork } from '@/types/research.types';
import type { CollabRequest } from '@/types/collab.types';
import { fontFamilies, radius, spacing, typography } from '@/constants';

interface ManagePostSheetProps {
  visible: boolean;
  onClose: () => void;
  work: ResearchWork;
  applicants: CollabRequest[];
  busyRequest: string | null;
  statusBusy: boolean;
  isDeleting: boolean;
  onEdit: () => void;
  /** Drafts only: publish to the feed. */
  onPublish?: () => void;
  onToggleOpen: (open: boolean) => void;
  onRespond: (request: CollabRequest, accept: boolean) => void;
  /** Remove an accepted member (reason required). Resolves null on success, or an error message. */
  onRemoveMember: (request: CollabRequest, message: string) => Promise<string | null>;
  onDelete: () => void;
  /** Profile-match analysis per request id (author only). */
  insights?: Record<string, ApplicantInsight>;
}

export const ManagePostSheet: React.FC<ManagePostSheetProps> = ({
  visible,
  onClose,
  work,
  applicants,
  busyRequest,
  statusBusy,
  isDeleting,
  onEdit,
  onPublish,
  onToggleOpen,
  onRespond,
  onRemoveMember,
  onDelete,
  insights = {},
}) => {
  const { colors } = useTheme();
  const router = useRouter();
  const isCollab = work.postType === 'collaboration';
  // Team = accepted applications (each one can be removed with a reason).
  const members = applicants.filter((a) => a.status === 'accepted');
  const others = applicants.filter((a) => a.status !== 'accepted');
  // Sort / filter applicants: pending always first, then the chosen order.
  const [sortBy, setSortBy] = useState<ApplicantSort>('newest');
  const [recentFilter, setRecentFilter] = useState<RecentFilter>('all');
  const [recentWindow, setRecentWindow] = useState<RecentWindow>(30);
  const createdMs = (r: CollabRequest) => r.createdAt?.toMillis?.() ?? 0;
  const sorted = others
    .filter((r) => {
      const ins = insights[r.id];
      if (!ins || ins.loading) return recentFilter === 'all';
      return passesRecentFilter(recentFilter, ins.works, work.tags ?? [], recentWindow);
    })
    .sort((a, b) => {
      const pa = a.status === 'pending' ? 0 : 1;
      const pb = b.status === 'pending' ? 0 : 1;
      if (pa !== pb) return pa - pb;
      if (sortBy === 'match') return (insights[b.id]?.match?.score ?? -1) - (insights[a.id]?.match?.score ?? -1);
      if (sortBy === 'recent') return (insights[b.id]?.latest?.createdAtMs ?? 0) - (insights[a.id]?.latest?.createdAtMs ?? 0);
      return createdMs(b) - createdMs(a);
    });
  // Best match among applicants still waiting (falls back to everyone listed).
  const waiting = others.filter((r) => r.status === 'pending');
  const top = bestMatch(waiting.length ? waiting : others, insights);
  const topLevel = top ? insights[top.request.id]?.match?.level : undefined;
  const topTone =
    topLevel === 'strong'
      ? { fg: colors.success, bg: colors.successLight, word: 'Strong' }
      : topLevel === 'good'
        ? { fg: colors.warning, bg: colors.warningLight, word: 'Good' }
        : { fg: colors.textSecondary, bg: colors.surfaceSubtle, word: 'Low' };
  const pending = applicants.filter((a) => a.status === 'pending').length;
  // "Remove from team" is a step inside this sheet (no second modal).
  const [removing, setRemoving] = useState<CollabRequest | null>(null);
  const [removeBusy, setRemoveBusy] = useState(false);
  const [removeError, setRemoveError] = useState<string | null>(null);
  const startRemove = (m: CollabRequest) => {
    setRemoveError(null);
    setRemoving(m);
  };
  const cancelRemove = () => {
    if (removeBusy) return;
    setRemoveError(null);
    setRemoving(null);
  };
  const confirmRemove = async (message: string) => {
    if (!removing) return;
    setRemoveBusy(true);
    setRemoveError(null);
    const error = await onRemoveMember(removing, message);
    setRemoveBusy(false);
    if (error) setRemoveError(error);
    else setRemoving(null);
  };
  const close = () => {
    if (removeBusy) return;
    setRemoving(null);
    setRemoveError(null);
    onClose();
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={removing ? cancelRemove : close}>
      <KeyboardAvoidingView style={styles.overlay} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <TouchableOpacity style={StyleSheet.absoluteFill} onPress={close} accessibilityLabel="Close" />
        <View style={[styles.sheet, { backgroundColor: colors.surface, borderColor: colors.borderSubtle }]}>
          <View style={[styles.grabber, { backgroundColor: colors.border }]} />
          <View style={styles.header}>
            {removing ? (
              <TouchableOpacity
                onPress={cancelRemove}
                hitSlop={10}
                style={[styles.iconBadge, { backgroundColor: colors.surfaceSubtle }]}
                accessibilityRole="button"
                accessibilityLabel="Back to Manage post"
              >
                <ArrowLeft size={18} color={colors.textPrimary} />
              </TouchableOpacity>
            ) : (
              <View style={[styles.iconBadge, { backgroundColor: colors.primaryMuted }]}>
                <Settings2 size={17} color={colors.primary} />
              </View>
            )}
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={[styles.title, { color: colors.textPrimary }]}>
                {removing ? 'Remove from team' : 'Manage post'}
              </Text>
              <Text style={[styles.subtitle, { color: colors.textSecondary }]} numberOfLines={1}>
                {work.title}
              </Text>
            </View>
            <TouchableOpacity
              onPress={close}
              hitSlop={10}
              style={[styles.close, { backgroundColor: colors.surfaceSubtle }]}
              accessibilityRole="button"
              accessibilityLabel="Close"
            >
              <X size={18} color={colors.textSecondary} />
            </TouchableOpacity>
          </View>

          <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
            {removing ? (
              <RemoveMemberPanel
                request={removing}
                busy={removeBusy}
                error={removeError}
                onCancel={cancelRemove}
                onConfirm={confirmRemove}
              />
            ) : (
            <>
            {/* Publish (drafts) */}
            {work.status === 'draft' && onPublish ? (
              <TouchableOpacity
        activeOpacity={0.9}
                onPress={() => {
                  onClose();
                  setTimeout(onPublish, 250);
                }}
                style={[styles.row, { backgroundColor: colors.primary, borderColor: colors.primary }]}
                accessibilityRole="button"
              >
                <Send size={18} color="#FFFFFF" />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.rowTitle, { color: '#FFFFFF' }]}>Publish now</Text>
                  <Text style={[styles.rowSub, { color: 'rgba(255,255,255,0.85)' }]}>
                    This is a draft — only you can see it.
                  </Text>
                </View>
                <ChevronRight size={18} color="#FFFFFF" />
              </TouchableOpacity>
            ) : null}

            {/* Edit */}
            <TouchableOpacity
        activeOpacity={0.9}
              onPress={() => {
                onClose();
                onEdit();
              }}
              style={[styles.row, { backgroundColor: colors.surfaceSubtle, borderColor: colors.borderSubtle }]}
              accessibilityRole="button"
            >
              <Pencil size={18} color={colors.primary} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.rowTitle, { color: colors.textPrimary }]}>
                  {isCollab ? 'Edit collaboration post' : 'Edit research work'}
                </Text>
                <Text style={[styles.rowSub, { color: colors.textSecondary }]}>
                  Title, description, stage, topics{isCollab ? ', roles' : ''} and link
                </Text>
              </View>
              <ChevronRight size={18} color={colors.textMuted} />
            </TouchableOpacity>

            {isCollab ? (
              <>
                {/* Open / Team formed */}
                <View style={[styles.row, { backgroundColor: colors.surfaceSubtle, borderColor: colors.borderSubtle }]}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.rowTitle, { color: colors.textPrimary }]}>Accepting applications</Text>
                    <Text style={[styles.rowSub, { color: colors.textSecondary }]}>
                      {work.collabStatus === 'closed'
                        ? 'Shown as "Team formed" — no new applications.'
                        : 'Researchers can apply for your roles.'}
                    </Text>
                  </View>
                  <Switch
                    value={work.collabStatus !== 'closed'}
                    onValueChange={onToggleOpen}
                    disabled={statusBusy}
                    accessibilityLabel="Accepting applications"
                  />
                </View>

                {/* Team */}
                <Text style={[styles.section, { color: colors.textSecondary }]}>Team ({members.length})</Text>
                {members.length === 0 ? (
                  <Text style={[styles.empty, { color: colors.textSecondary }]}>
                    No members yet. Accepted applicants appear here.
                  </Text>
                ) : (
                  members.map((m) => (
                    <View key={m.id} style={[styles.memberRow, { borderColor: colors.borderSubtle }]}>
                      <TouchableOpacity
                        style={styles.person}
                        onPress={() => {
                          onClose();
                          router.push(`/(profile)/${m.applicantUid}` as any);
                        }}
                        accessibilityRole="button"
                        accessibilityLabel={`${m.applicant.displayName}, ${m.role}`}
                      >
                        <Avatar name={m.applicant.displayName} uri={m.applicant.photoURL} size="sm" />
                        <View style={{ flex: 1, minWidth: 0 }}>
                          <Text style={[styles.rowTitle, { color: colors.textPrimary }]} numberOfLines={1}>
                            {m.applicant.displayName}
                          </Text>
                          <Text style={[styles.rowSub, { color: colors.textSecondary }]} numberOfLines={1}>
                            {m.role}
                          </Text>
                        </View>
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() => startRemove(m)}
                        hitSlop={6}
                        style={[styles.removeBtn, { borderColor: colors.borderSubtle }]}
                        accessibilityRole="button"
                        accessibilityLabel={`Remove ${m.applicant.displayName} from the team`}
                      >
                        <UserMinus size={14} color={colors.error} />
                        <Text maxFontSizeMultiplier={COMPACT_FONT_SCALE} style={[styles.removeText, { color: colors.error }]}>Remove</Text>
                      </TouchableOpacity>
                    </View>
                  ))
                )}

                {/* Applicants */}
                <Text style={[styles.section, { color: colors.textSecondary }]}>
                  Applicants ({others.length}){pending ? ` · ${pending} waiting` : ''}
                </Text>
                {/* Best match summary */}
                {top && others.length > 1 ? (
                  <TouchableOpacity
                    activeOpacity={0.85}
                    onPress={() => setSortBy('match')}
                    style={[styles.bestCard, { borderColor: topTone.fg, backgroundColor: topTone.bg }]}
                    accessibilityRole="button"
                    accessibilityLabel={`Best match: ${top.request.applicant.displayName}, ${top.score} percent. Sort by best match`}
                  >
                    <ProfileLink uid={top.request.applicantUid} name={top.request.applicant.displayName} onBeforeOpen={onClose}>
                      <Avatar name={top.request.applicant.displayName} uri={top.request.applicant.photoURL} size="sm" />
                    </ProfileLink>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text maxFontSizeMultiplier={COMPACT_FONT_SCALE} style={[styles.bestLabel, { color: topTone.fg }]}>
                        Best match{waiting.length ? ' · waiting for you' : ''}
                      </Text>
                      <Text style={[styles.rowTitle, { color: colors.textPrimary }]} numberOfLines={1}>
                        {top.request.applicant.displayName}
                      </Text>
                      <Text style={[styles.rowSub, { color: colors.textSecondary }]} numberOfLines={1}>
                        Applied as {top.request.role}
                      </Text>
                    </View>
                    <View style={styles.bestScoreBox}>
                      <Text maxFontSizeMultiplier={COMPACT_FONT_SCALE} style={[styles.bestScore, { color: topTone.fg }]}>
                        {top.score}%
                      </Text>
                      <Text maxFontSizeMultiplier={COMPACT_FONT_SCALE} style={[styles.bestWord, { color: topTone.fg }]}>
                        {topTone.word}
                      </Text>
                    </View>
                  </TouchableOpacity>
                ) : null}
                {others.length > 1 ? (
                  <ApplicantControls
                    sort={sortBy}
                    onSort={setSortBy}
                    filter={recentFilter}
                    onFilter={setRecentFilter}
                    window={recentWindow}
                    onWindow={setRecentWindow}
                    shown={sorted.length}
                    total={others.length}
                  />
                ) : null}
                {sorted.length === 0 ? (
                  <Text style={[styles.empty, { color: colors.textSecondary }]}>
                    {others.length === 0
                      ? 'No applications yet. They appear here and in Notifications.'
                      : 'No applicants match this filter. Try another filter or time window.'}
                  </Text>
                ) : (
                  sorted.map((r) => (
                    <View key={r.id} style={[styles.applicant, { borderColor: colors.borderSubtle }]}>
                      <TouchableOpacity
                        style={styles.person}
                        onPress={() => {
                          onClose();
                          router.push(`/(profile)/${r.applicantUid}` as any);
                        }}
                        accessibilityRole="button"
                      >
                        <Avatar name={r.applicant.displayName} uri={r.applicant.photoURL} size="sm" />
                        <View style={{ flex: 1, minWidth: 0 }}>
                          <Text style={[styles.rowTitle, { color: colors.textPrimary }]} numberOfLines={1}>
                            {r.applicant.displayName}
                          </Text>
                          <Text style={[styles.rowSub, { color: colors.textSecondary }]} numberOfLines={1}>
                            {r.applicant.designation} · {formatWorkDate(r.createdAt)}
                          </Text>
                        </View>
                        {top && top.request.id === r.id && others.length > 1 ? (
                          <View style={[styles.topTag, { backgroundColor: topTone.bg }]}>
                            <Text maxFontSizeMultiplier={COMPACT_FONT_SCALE} style={[styles.topTagText, { color: topTone.fg }]}>Top match</Text>
                          </View>
                        ) : null}
                        <View style={[styles.rolePill, { backgroundColor: colors.primaryMuted }]}>
                          <Text maxFontSizeMultiplier={COMPACT_FONT_SCALE} style={[styles.roleText, { color: colors.primary }]} numberOfLines={1}>
                            {r.role}
                          </Text>
                        </View>
                      </TouchableOpacity>
                      {r.message ? (
                        <Text style={[styles.message, { color: colors.textPrimary, backgroundColor: colors.surfaceSubtle, borderLeftColor: colors.primaryLight }]}>
                          {r.message}
                        </Text>
                      ) : null}
                      <ApplicantMatch
                        insight={insights[r.id]}
                        postTags={work.tags ?? []}
                        window={recentWindow}
                        onOpenWork={(id) => {
                          onClose();
                          router.push(`/(research)/${id}` as any);
                        }}
                      />
                      {r.status === 'pending' ? (
                        <View style={styles.actions}>
                          <TouchableOpacity
                            onPress={() => onRespond(r, false)}
                            disabled={busyRequest === r.id}
                            style={[styles.actionBtn, { borderColor: colors.border, backgroundColor: colors.surface }]}
                            accessibilityRole="button"
                          >
                            <Text maxFontSizeMultiplier={COMPACT_FONT_SCALE} style={[styles.actionText, { color: colors.textPrimary }]}>Decline</Text>
                          </TouchableOpacity>
                          <TouchableOpacity
                            onPress={() => onRespond(r, true)}
                            disabled={busyRequest === r.id}
                            style={[styles.actionBtn, { backgroundColor: colors.primary, borderColor: colors.primary }]}
                            accessibilityRole="button"
                          >
                            <Check size={15} color="#FFFFFF" />
                            <Text maxFontSizeMultiplier={COMPACT_FONT_SCALE} style={[styles.actionText, { color: '#FFFFFF' }]}>
                              {busyRequest === r.id ? 'Saving…' : 'Accept'}
                            </Text>
                          </TouchableOpacity>
                        </View>
                      ) : (
                        <View style={styles.statusRow}>
                          {r.status === 'removed' ? (
                            <UserMinus size={14} color={colors.textMuted} />
                          ) : (
                            <XCircle size={14} color={colors.textMuted} />
                          )}
                          <Text style={[styles.rowSub, { color: colors.textMuted, flexShrink: 1 }]} numberOfLines={2}>
                            {r.status === 'removed'
                              ? `Removed from the team${r.removalMessage ? ` — “${r.removalMessage}”` : ''}`
                              : 'Declined'}
                          </Text>
                        </View>
                      )}
                    </View>
                  ))
                )}
              </>
            ) : null}

            {/* Delete */}
            <View style={[styles.danger, { borderTopColor: colors.borderSubtle }]}>
              <SoftDangerButton
                label={isCollab ? 'Delete collaboration post' : 'Delete research work'}
                onPress={onDelete}
                loading={isDeleting}
              />
            </View>
            </>
            )}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
      <ToastOutlet />
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.45)' },
  sheet: {
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    borderWidth: 1,
    paddingTop: spacing.xs,
    maxHeight: '88%',
  },
  grabber: { width: 40, height: 4, borderRadius: 2, alignSelf: 'center', marginBottom: spacing.sm },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.md },
  iconBadge: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  title: { ...typography.title },
  subtitle: { ...typography.bodySmall },
  close: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  body: { padding: spacing.md, paddingBottom: spacing.xl, gap: spacing.sm },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderWidth: 1,
    borderRadius: radius.md,
    padding: spacing.md,
  },
  rowTitle: { ...typography.label, fontFamily: fontFamilies.sansSemiBold },
  rowSub: { ...typography.caption },
  section: { ...typography.overline, marginTop: spacing.sm },
  empty: { ...typography.bodySmall },
  applicant: { borderWidth: 1, borderRadius: radius.md, padding: spacing.sm },
  person: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  rolePill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.full, maxWidth: 140 },
  roleText: { ...typography.caption, fontFamily: fontFamilies.sansSemiBold },
  message: { ...typography.bodySmall, paddingVertical: 6, paddingHorizontal: spacing.sm, borderLeftWidth: 3, borderTopRightRadius: radius.sm, borderBottomRightRadius: radius.sm, marginTop: spacing.sm },
  actions: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm },
  actionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: spacing.compactButtonHeight,
    borderRadius: radius.button,
    borderWidth: 1,
  },
  actionText: { ...typography.buttonSmall },
  memberRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, borderWidth: 1, borderRadius: radius.md, padding: spacing.sm },
  removeBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, height: spacing.compactButtonHeight, paddingHorizontal: 12, borderWidth: 1, borderRadius: radius.button },
  removeText: { ...typography.buttonSmall },
  bestCard: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, borderWidth: 1, borderRadius: radius.md, padding: 12 },
  bestLabel: { ...typography.overline },
  bestScoreBox: { alignItems: 'flex-end' },
  bestScore: { ...typography.title, fontFamily: fontFamilies.sansBold, fontSize: 22, lineHeight: 26, fontVariant: ['tabular-nums'] },
  bestWord: { ...typography.caption, fontFamily: fontFamilies.sansSemiBold },
  topTag: { paddingHorizontal: 8, height: 22, borderRadius: radius.full, justifyContent: 'center' },
  topTagText: { ...typography.micro, fontFamily: fontFamilies.sansBold },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: spacing.xs },
  danger: { borderTopWidth: 1, paddingTop: spacing.md, marginTop: spacing.sm },
});
