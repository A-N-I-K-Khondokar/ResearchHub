/**
 * src/components/profile/Showcase.tsx
 *
 * A researcher's hand-picked showcase: papers, preprints, projects, theses,
 * posters… each with a link. Shown at the top of their profile to everyone
 * on the platform; edited from their own Profile tab.
 *
 *   - <ShowcaseSection>      list (read-only or editable) with "Show all"
 *   - <ShowcaseEditorSheet>  add / edit / delete one item
 */

import React, { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  AlertCircle,
  BookOpen,
  Eye,
  HelpCircle,
  Lightbulb,
  Code2,
  ExternalLink,
  FileText,
  GraduationCap,
  Link2,
  Pencil,
  Plus,
  Presentation,
  Sparkles,
  Users,
  X,
  type LucideIcon,
} from '@/components/icons';
import { useTheme } from '@/context/ThemeContext';
import { useToast, ToastOutlet } from '@/context/ToastContext';
import { Button } from '@/components/common/Button';
import { TextField } from '@/components/common/TextField';
import { SoftDangerButton } from '@/components/common/SoftDangerButton';
import { confirmAction } from '@/utils/dialogs';
import { COMPACT_FONT_SCALE } from '@/constants/typography';
import { card, cardShadow } from '@/constants/cards';
import { fontFamilies, radius, spacing, typography } from '@/constants';
import {
  SHOWCASE_LIMITS,
  SHOWCASE_TYPES,
  validateShowcase,
  type ShowcaseInput,
  type ShowcaseItem,
  type ShowcaseType,
} from '@/utils/showcase';

const TYPE_ICON: Record<ShowcaseType, LucideIcon> = {
  paper: BookOpen,
  preprint: FileText,
  project: Code2,
  thesis: GraduationCap,
  poster: Presentation,
  other: Link2,
};
const TYPE_LABEL = Object.fromEntries(SHOWCASE_TYPES.map((t) => [t.id, t.label])) as Record<ShowcaseType, string>;
const SHOWN = 3;

const TYPE_HINT: Record<ShowcaseType, string> = {
  paper: 'Published in a journal or conference.',
  preprint: 'Shared before peer review, e.g. on arXiv.',
  project: 'Software, a system, a dataset or a prototype — a GitHub or demo link works well.',
  thesis: 'Your undergraduate, master’s or PhD thesis.',
  poster: 'A poster or talk you presented.',
  other: 'Anything else that shows your research.',
};

const hostOf = (url: string) => {
  try {
    return url.replace(/^https?:\/\//i, '').split('/')[0].replace(/^www\./, '');
  } catch {
    return url;
  }
};

// ---------------------------------------------------------------------------
// List
// ---------------------------------------------------------------------------

export const ShowcaseSection: React.FC<{
  items: ShowcaseItem[];
  /** Editable (own profile): shows Add + tap-to-edit. */
  editable?: boolean;
  onAdd?: () => void;
  onEdit?: (item: ShowcaseItem) => void;
  firstName?: string;
}> = ({ items, editable = false, onAdd, onEdit, firstName }) => {
  const { colors, isDark } = useTheme();
  const toast = useToast();
  const [all, setAll] = useState(false);
  const [guide, setGuide] = useState(false);
  const visible = all ? items : items.slice(0, SHOWN);

  if (!editable && items.length === 0) return null;

  const open = (url: string) => Linking.openURL(url).catch(() => toast.show('Unable to open this link', 'error'));

  return (
    <View style={styles.section}>
      <View style={styles.headRow}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.title, { color: colors.textPrimary }]} accessibilityRole="header">
            {editable ? 'Showcase' : 'Featured work'}
          </Text>
          <Text style={[styles.sub, { color: colors.textSecondary }]}>
            {editable
              ? 'Your best papers and projects, shown first on your profile.'
              : `Papers and projects ${firstName ?? 'they'} chose to highlight. Tap one to open its link.`}
          </Text>
        </View>
        {editable ? (
          <TouchableOpacity onPress={() => setGuide(true)} hitSlop={8} style={styles.helpBtn} accessibilityRole="button" accessibilityLabel="What is Showcase?">
            <HelpCircle size={20} color={colors.textSecondary} />
          </TouchableOpacity>
        ) : null}
        {editable && onAdd && items.length < SHOWCASE_LIMITS.itemsMax ? (
          <TouchableOpacity onPress={onAdd} style={[styles.addBtn, { borderColor: colors.primaryLight, backgroundColor: colors.primaryMuted }]} accessibilityRole="button" accessibilityLabel="Add to showcase">
            <Plus size={15} color={colors.primary} />
            <Text maxFontSizeMultiplier={COMPACT_FONT_SCALE} style={[styles.addText, { color: colors.primary }]}>Add</Text>
          </TouchableOpacity>
        ) : null}
      </View>

      {items.length === 0 ? (
        <TouchableOpacity
          onPress={onAdd}
          style={[styles.empty, { borderColor: colors.border }]}
          accessibilityRole="button"
          accessibilityLabel="Add your first paper or project"
        >
          <Sparkles size={20} color={colors.primary} />
          <View style={{ flex: 1 }}>
            <Text style={[styles.itemTitle, { color: colors.textPrimary }]}>Showcase your recent work</Text>
            <Text style={[styles.meta, { color: colors.textSecondary }]}>
              Add a paper, preprint, project or thesis with its link, so others can see what you’ve done before they collaborate with you.
            </Text>
            <Text style={[styles.link, { color: colors.primary, marginTop: 6 }]} onPress={() => setGuide(true)} accessibilityRole="link">
              What is Showcase?
            </Text>
          </View>
        </TouchableOpacity>
      ) : (
        visible.map((it) => {
          const Icon = TYPE_ICON[it.type] ?? Link2;
          const metaLine = [TYPE_LABEL[it.type], it.venue, it.year ? String(it.year) : null].filter(Boolean).join(' · ');
          return (
            <TouchableOpacity
              key={it.id}
              activeOpacity={card.pressOpacity}
              onPress={() => (editable ? onEdit?.(it) : it.url ? open(it.url) : undefined)}
              disabled={!editable && !it.url}
              style={[styles.item, { backgroundColor: colors.surface, borderColor: colors.borderSubtle }, cardShadow(isDark)]}
              accessibilityRole="button"
              accessibilityLabel={`${it.title}. ${metaLine}${editable ? '. Edit' : it.url ? '. Open link' : ''}`}
            >
              <View style={[styles.icon, { backgroundColor: colors.primaryMuted }]}>
                <Icon size={18} color={colors.primary} />
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={[styles.itemTitle, { color: colors.textPrimary }]} numberOfLines={2}>
                  {it.title}
                </Text>
                <Text maxFontSizeMultiplier={COMPACT_FONT_SCALE} style={[styles.meta, { color: colors.textSecondary }]} numberOfLines={1}>
                  {metaLine}
                </Text>
                {it.description ? (
                  <Text style={[styles.desc, { color: colors.textSecondary }]} numberOfLines={2}>
                    {it.description}
                  </Text>
                ) : null}
                {it.url ? (
                  <TouchableOpacity onPress={() => open(it.url!)} hitSlop={6} style={styles.linkRow} accessibilityRole="link" accessibilityLabel={`Open ${hostOf(it.url)}`}>
                    <ExternalLink size={12} color={colors.primary} />
                    <Text maxFontSizeMultiplier={COMPACT_FONT_SCALE} style={[styles.link, { color: colors.primary }]} numberOfLines={1}>
                      {hostOf(it.url)}
                    </Text>
                  </TouchableOpacity>
                ) : null}
              </View>
              {editable ? <Pencil size={15} color={colors.textMuted} /> : null}
            </TouchableOpacity>
          );
        })
      )}

      <ShowcaseGuideSheet
        visible={guide}
        onClose={() => setGuide(false)}
        onAdd={
          editable && onAdd
            ? () => {
                setGuide(false);
                setTimeout(onAdd, 250);
              }
            : undefined
        }
      />

      {items.length > SHOWN ? (
        <TouchableOpacity onPress={() => setAll((v) => !v)} hitSlop={8} accessibilityRole="button" style={{ alignSelf: 'flex-start' }}>
          <Text maxFontSizeMultiplier={COMPACT_FONT_SCALE} style={[styles.addText, { color: colors.primary }]}>
            {all ? 'Show less' : `Show all ${items.length}`}
          </Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
};

// ---------------------------------------------------------------------------
// Editor
// ---------------------------------------------------------------------------

/** Message shown inside the sheet (a toast would sit behind this modal). */
function failureMessage(e: unknown): string {
  const code = (e as { code?: string } | null)?.code;
  if (code === 'permission-denied') {
    return "The server didn't accept this. Showcase needs the updated Firestore rules to be deployed.";
  }
  if (code === 'unavailable') return "You're offline. Check your connection and try again.";
  return 'Could not save. Please try again.';
}

const EMPTY: ShowcaseInput = { title: '', type: 'paper', venue: '', year: '', url: '', description: '' };

export const ShowcaseEditorSheet: React.FC<{
  visible: boolean;
  /** null = new item */
  item: ShowcaseItem | null;
  onClose: () => void;
  onSave: (input: ShowcaseInput) => Promise<void>;
  onDelete?: () => Promise<void>;
}> = ({ visible, item, onClose, onSave, onDelete }) => {
  const { colors } = useTheme();
  const [input, setInput] = useState<ShowcaseInput>(EMPTY);
  const [touched, setTouched] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) return;
    setTouched(false);
    setFailure(null);
    setInput(
      item
        ? {
            title: item.title,
            type: item.type,
            venue: item.venue ?? '',
            year: item.year ? String(item.year) : '',
            url: item.url ?? '',
            description: item.description ?? '',
          }
        : { ...EMPTY, year: String(new Date().getFullYear()) },
    );
  }, [visible, item]);

  const errors = validateShowcase(input);
  const err = (k: keyof ShowcaseInput) => (touched ? errors[k] : undefined);
  const set = (k: keyof ShowcaseInput) => (v: string) => setInput((p) => ({ ...p, [k]: v }));

  const save = async () => {
    setTouched(true);
    if (Object.keys(errors).length) return;
    setSaving(true);
    setFailure(null);
    try {
      await onSave(input);
      onClose();
    } catch (e) {
      setFailure(failureMessage(e));
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!onDelete) return;
    const ok = await confirmAction({
      title: 'Remove from showcase?',
      message: `“${input.title}” will no longer appear on your profile.`,
      confirmLabel: 'Remove',
      destructive: true,
    });
    if (!ok) return;
    setDeleting(true);
    setFailure(null);
    try {
      await onDelete();
      onClose();
    } catch (e) {
      setFailure(failureMessage(e));
    } finally {
      setDeleting(false);
    }
  };

  const field = (k: keyof ShowcaseInput, label: string, { hint, ...props }: Record<string, unknown> = {}) => (
    <View style={styles.field}>
      <Text style={[styles.label, { color: colors.textPrimary }]}>{label}</Text>
      {hint ? <Text style={[styles.hint, { color: colors.textSecondary }]}>{String(hint)}</Text> : null}
      <TextField
        value={input[k]}
        onChangeText={set(k)}
        style={err(k) ? { borderColor: colors.error } : undefined}
        {...props}
      />
      {err(k) ? <Text style={[styles.error, { color: colors.error }]}>{err(k)}</Text> : null}
    </View>
  );

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAvoidingView style={styles.overlay} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <TouchableOpacity style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close" />
        <View style={[styles.sheet, { backgroundColor: colors.surface, borderColor: colors.borderSubtle }]}>
          <View style={[styles.grabber, { backgroundColor: colors.border }]} />
          <View style={styles.sheetHead}>
            <Text style={[styles.sheetTitle, { color: colors.textPrimary }]}>{item ? 'Edit showcase item' : 'Add to showcase'}</Text>
            <TouchableOpacity onPress={onClose} hitSlop={8} style={[styles.close, { backgroundColor: colors.surfaceSubtle }]} accessibilityRole="button" accessibilityLabel="Close">
              <X size={18} color={colors.textSecondary} />
            </TouchableOpacity>
          </View>

          <ScrollView contentContainerStyle={styles.sheetBody} keyboardShouldPersistTaps="handled">
            <Text style={[styles.label, { color: colors.textPrimary }]}>Type</Text>
            <Text style={[styles.hint, { color: colors.textSecondary }]}>{TYPE_HINT[input.type]}</Text>
            <View style={styles.types}>
              {SHOWCASE_TYPES.map((t) => {
                const on = input.type === t.id;
                const Icon = TYPE_ICON[t.id];
                return (
                  <TouchableOpacity
                    key={t.id}
                    onPress={() => setInput((p) => ({ ...p, type: t.id }))}
                    style={[styles.typeChip, on ? { backgroundColor: colors.primary, borderColor: colors.primary } : { borderColor: colors.border }]}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: on }}
                  >
                    <Icon size={14} color={on ? '#FFFFFF' : colors.textSecondary} />
                    <Text maxFontSizeMultiplier={COMPACT_FONT_SCALE} style={[styles.typeText, { color: on ? '#FFFFFF' : colors.textPrimary }]}>
                      {t.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {field('title', 'Title *', { placeholder: 'e.g. A Baseline for Bangla Handwriting OCR', maxLength: SHOWCASE_LIMITS.titleMax })}
            {field('url', 'Link (paper, DOI, PDF, GitHub…)', {
              hint: 'Where others can read or see it. You can paste a DOI like 10.1145/… and we turn it into a link.',
              placeholder: 'https://doi.org/10.… or arxiv.org/abs/…',
              autoCapitalize: 'none',
              autoCorrect: false,
              keyboardType: 'url',
              maxLength: SHOWCASE_LIMITS.urlMax,
            })}
            <View style={styles.row2}>
              <View style={{ flex: 2 }}>{field('venue', 'Venue', { placeholder: 'Journal, conference…', maxLength: SHOWCASE_LIMITS.venueMax })}</View>
              <View style={{ flex: 1 }}>{field('year', 'Year', { placeholder: '2025', keyboardType: 'number-pad', maxLength: 4 })}</View>
            </View>
            {field('description', 'Short description', {
              placeholder: 'One or two lines about the work (optional)',
              multiline: true,
              maxLength: SHOWCASE_LIMITS.descriptionMax,
            })}

            {failure ? (
              <View style={[styles.failure, { backgroundColor: colors.errorLight, borderColor: colors.error }]} accessibilityLiveRegion="polite">
                <AlertCircle size={16} color={colors.error} />
                <Text style={[styles.failureText, { color: colors.error }]}>{failure}</Text>
              </View>
            ) : null}
            <Button label={item ? 'Save changes' : 'Add to showcase'} size="lg" fullWidth loading={saving} onPress={save} />
            {item && onDelete ? (
              <SoftDangerButton label="Remove from showcase" onPress={remove} loading={deleting} />
            ) : null}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
      <ToastOutlet />
    </Modal>
  );
};

// ---------------------------------------------------------------------------
// "What is Showcase?" guide
// ---------------------------------------------------------------------------

const GUIDE: { icon: LucideIcon; title: string; text: string }[] = [
  {
    icon: Sparkles,
    title: 'What it is',
    text: 'Showcase is where you highlight your best and most recent work — papers, preprints, projects, theses or posters — each with a link people can open.',
  },
  {
    icon: Users,
    title: 'Why it matters',
    text: 'When someone considers collaborating with you, recent work matters most. Showcase lets them see what you have done at a glance, right at the top of your profile.',
  },
  {
    icon: Eye,
    title: 'Who can see it',
    text: 'Every approved researcher on CSE Research Hub. Your contact details stay private to your connections, as before.',
  },
  {
    icon: Lightbulb,
    title: 'Tips',
    text: 'Add 2–5 items you are proud of. Use a link that opens the work (DOI, arXiv, PDF, GitHub). Add the year so the newest shows first, and a one-line description of what you did.',
  },
];

export const ShowcaseGuideSheet: React.FC<{ visible: boolean; onClose: () => void; onAdd?: () => void }> = ({ visible, onClose, onAdd }) => {
  const { colors } = useTheme();
  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.overlay}>
        <TouchableOpacity style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close" />
        <View style={[styles.sheet, { backgroundColor: colors.surface, borderColor: colors.borderSubtle }]}>
          <View style={[styles.grabber, { backgroundColor: colors.border }]} />
          <View style={styles.sheetHead}>
            <Text style={[styles.sheetTitle, { color: colors.textPrimary }]} accessibilityRole="header">What is Showcase?</Text>
            <TouchableOpacity onPress={onClose} hitSlop={8} style={[styles.close, { backgroundColor: colors.surfaceSubtle }]} accessibilityRole="button" accessibilityLabel="Close">
              <X size={18} color={colors.textSecondary} />
            </TouchableOpacity>
          </View>
          <ScrollView contentContainerStyle={styles.sheetBody}>
            {GUIDE.map(({ icon: Icon, title, text }) => (
              <View key={title} style={styles.guideRow}>
                <View style={[styles.icon, { backgroundColor: colors.primaryMuted }]}>
                  <Icon size={18} color={colors.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.guideTitle, { color: colors.textPrimary }]}>{title}</Text>
                  <Text style={[styles.guideText, { color: colors.textSecondary }]}>{text}</Text>
                </View>
              </View>
            ))}

            <View style={[styles.example, { borderColor: colors.border }]}>
              <Text maxFontSizeMultiplier={COMPACT_FONT_SCALE} style={[styles.exampleLabel, { color: colors.textSecondary }]}>EXAMPLE</Text>
              <Text style={[styles.itemTitle, { color: colors.textPrimary }]}>A Baseline for Bangla Handwriting OCR</Text>
              <Text style={[styles.meta, { color: colors.textSecondary }]}>Paper · ICDAR · 2025</Text>
              <Text style={[styles.desc, { color: colors.textSecondary }]}>Built a 10k-sample dataset and a CRNN baseline.</Text>
              <View style={styles.linkRow}>
                <ExternalLink size={12} color={colors.primary} />
                <Text style={[styles.link, { color: colors.primary }]}>doi.org</Text>
              </View>
            </View>

            {onAdd ? <Button label="Add your first item" size="lg" fullWidth icon={<Plus size={17} color="#FFFFFF" />} onPress={onAdd} /> : null}
          </ScrollView>
        </View>
      </View>
      <ToastOutlet />
    </Modal>
  );
};

const styles = StyleSheet.create({
  section: { marginBottom: spacing.lg, gap: spacing.sm },
  headRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  title: { ...typography.sectionTitle },
  sub: { ...typography.caption, marginTop: 2 },
  addBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, height: 32, paddingHorizontal: 12, borderRadius: radius.button, borderWidth: 1 },
  addText: { ...typography.buttonSmall },
  empty: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderStyle: 'dashed', borderRadius: radius.md, padding: spacing.md },
  item: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, borderWidth: 1, borderRadius: card.radius, padding: 14 },
  icon: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  itemTitle: { ...typography.cardTitle, fontSize: 15, lineHeight: 21 },
  meta: { ...typography.caption, marginTop: 2 },
  desc: { ...typography.bodySmall, marginTop: 4 },
  linkRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 6, alignSelf: 'flex-start' },
  link: { ...typography.caption, fontFamily: fontFamilies.sansSemiBold },

  overlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.45)' },
  sheet: { borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, borderWidth: 1, paddingTop: spacing.xs, maxHeight: '92%' },
  grabber: { width: 40, height: 4, borderRadius: 2, alignSelf: 'center', marginBottom: spacing.sm },
  sheetHead: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.md, gap: spacing.sm },
  sheetTitle: { ...typography.title, flex: 1 },
  close: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  sheetBody: { padding: spacing.md, paddingBottom: spacing.xl, gap: spacing.md },
  label: { ...typography.label, fontFamily: fontFamilies.sansSemiBold, marginBottom: 8 },
  field: {},
  error: { ...typography.caption, marginTop: 6 },
  types: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: -spacing.xs },
  typeChip: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 34, paddingHorizontal: 12, borderRadius: radius.full, borderWidth: 1 },
  typeText: { ...typography.buttonSmall },
  row2: { flexDirection: 'row', gap: spacing.sm },
  hint: { ...typography.caption, marginTop: -4, marginBottom: 8 },
  helpBtn: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  guideRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  guideTitle: { ...typography.label, fontFamily: fontFamilies.sansSemiBold },
  guideText: { ...typography.bodySmall, marginTop: 2 },
  example: { borderWidth: 1, borderStyle: 'dashed', borderRadius: radius.md, padding: 14, gap: 2 },
  exampleLabel: { ...typography.overline, marginBottom: 4 },
  failure: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, padding: 12, borderRadius: radius.md, borderWidth: 1 },
  failureText: { ...typography.bodySmall, flex: 1 },
});
