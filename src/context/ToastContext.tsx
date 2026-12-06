/**
 * src/context/ToastContext.tsx
 *
 * Modern in-app toasts: the feedback after every confirmation and deletion
 * ("Application sent", "Post deleted", "Removed from Saved Items"…).
 * No external library.
 *
 *   ┌──────────────────────────────────────────────┐
 *   │ (icon)  Title (optional)               Undo ✕ │
 *   │         Message                               │
 *   │ ▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬▬ time-left bar               │
 *   └──────────────────────────────────────────────┘
 *
 *   - elevated card with a tinted icon badge per type:
 *       success ✓ · error ! · info i · warning ⚠ · delete 🗑
 *   - optional action button (e.g. Undo) and close button
 *   - swipe sideways to dismiss; a thin bar shows the time left
 *   - one toast at a time; a new one replaces the current one
 *   - screen readers announce the message
 *   - shows above open sheets too: a native <Modal> covers the app root, so
 *     sheets render <ToastOutlet /> and the newest open outlet shows the toast
 *
 * Usage (unchanged): const toast = useToast(); toast.show('Saved to your library');
 *        toast.show('Post deleted', 'delete');
 *        toast.show('Removed "X"', 'delete', { title: 'Removed from Saved', action: { label: 'Undo', onPress } });
 */

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Easing,
  PanResponder,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AlertCircle, AlertTriangle, CheckCircle2, Info, Trash2, X, type LucideIcon } from '@/components/icons';
import { useTheme } from '@/context/ThemeContext';
import { COMPACT_FONT_SCALE } from '@/constants/typography';
import { fontFamilies, radius, spacing, typography } from '@/constants';

export type ToastType = 'success' | 'error' | 'info' | 'warning' | 'delete';

export interface ToastOptions {
  /** Bold first line; the message becomes the secondary line. */
  title?: string;
  /** One action button, e.g. { label: 'Undo', onPress }. */
  action?: { label: string; onPress: () => void };
  /** Visible time in ms (defaults depend on type / action). */
  duration?: number;
}

interface ToastState extends ToastOptions {
  id: number;
  message: string;
  type: ToastType;
}

interface ToastContextType {
  show: (message: string, type?: ToastType, options?: ToastOptions) => void;
  hide: () => void;
}

const ToastContext = createContext<ToastContextType>({ show: () => {}, hide: () => {} });

/** Internal: lets <ToastOutlet /> inside a Modal render the current toast. */
interface OutletContextType {
  render: (bottom: number) => React.ReactNode;
  register: (id: number) => () => void;
  top: number | null;
}
const OutletContext = createContext<OutletContextType>({ render: () => null, register: () => () => {}, top: null });
let outletSeq = 0;

/** Height of the bottom tab bar area the toast should float above. */
const TAB_BAR_CLEARANCE = 72;
const DURATION = { base: 2800, long: 4200, action: 5000 };
const SWIPE_DISMISS = 80;
/** Strong red that reads well on both themes (same as the confirm dialog). */
const DANGER = '#DC2626';
const NATIVE = Platform.OS !== 'web';

const ICONS: Record<ToastType, LucideIcon> = {
  success: CheckCircle2,
  error: AlertCircle,
  info: Info,
  warning: AlertTriangle,
  delete: Trash2,
};

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { colors, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const [toast, setToast] = useState<ToastState | null>(null);
  const anim = useRef(new Animated.Value(0)).current; // 0 hidden → 1 shown
  const pan = useRef(new Animated.Value(0)).current; // horizontal swipe
  const progress = useRef(new Animated.Value(1)).current; // time left
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const counter = useRef(0);

  const clearTimer = () => {
    if (hideTimer.current) clearTimeout(hideTimer.current);
    hideTimer.current = null;
  };

  const hide = useCallback(() => {
    clearTimer();
    progress.stopAnimation();
    Animated.timing(anim, { toValue: 0, duration: 160, easing: Easing.in(Easing.cubic), useNativeDriver: NATIVE }).start(
      ({ finished }) => finished && setToast(null),
    );
  }, [anim, progress]);

  const show = useCallback(
    (message: string, type: ToastType = 'success', options: ToastOptions = {}) => {
      counter.current += 1;
      const duration =
        options.duration ?? (options.action ? DURATION.action : type === 'error' || options.title ? DURATION.long : DURATION.base);
      setToast({ id: counter.current, message, type, ...options });
      clearTimer();

      pan.setValue(0);
      anim.setValue(0);
      Animated.spring(anim, { toValue: 1, friction: 8, tension: 90, useNativeDriver: NATIVE }).start();

      progress.stopAnimation();
      progress.setValue(1);
      Animated.timing(progress, { toValue: 0, duration, easing: Easing.linear, useNativeDriver: false }).start();

      hideTimer.current = setTimeout(hide, duration);
      if (NATIVE) AccessibilityInfo.announceForAccessibility(options.title ? `${options.title}. ${message}` : message);
    },
    [anim, hide, pan, progress],
  );

  const swipe = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 8 && Math.abs(g.dx) > Math.abs(g.dy),
        onPanResponderMove: (_, g) => pan.setValue(g.dx),
        onPanResponderRelease: (_, g) => {
          if (Math.abs(g.dx) > SWIPE_DISMISS || Math.abs(g.vx) > 0.8) {
            clearTimer();
            Animated.timing(pan, { toValue: g.dx > 0 ? 500 : -500, duration: 180, useNativeDriver: NATIVE }).start(() =>
              setToast(null),
            );
          } else {
            Animated.spring(pan, { toValue: 0, friction: 7, useNativeDriver: NATIVE }).start();
          }
        },
        onPanResponderTerminate: () => Animated.spring(pan, { toValue: 0, useNativeDriver: NATIVE }).start(),
      }),
    [pan],
  );

  const value = useMemo(() => ({ show, hide }), [show, hide]);

  const accent = !toast
    ? colors.success
    : {
        success: colors.success,
        error: colors.error,
        info: colors.primary,
        warning: colors.warning,
        delete: isDark ? colors.error : DANGER,
      }[toast.type];
  const Icon = toast ? ICONS[toast.type] : CheckCircle2;

  const runAction = () => {
    const action = toast?.action;
    hide();
    action?.onPress();
  };

  // Outlets (one per open sheet); the newest one shows the toast.
  const [outlets, setOutlets] = useState<number[]>([]);
  const register = useCallback((id: number) => {
    setOutlets((o) => [...o, id]);
    return () => setOutlets((o) => o.filter((x) => x !== id));
  }, []);
  const top = outlets.length ? outlets[outlets.length - 1] : null;

  const render = (bottom: number) =>
    toast ? (
        <View pointerEvents="box-none" style={[styles.host, { bottom }]}>
          <Animated.View
            {...swipe.panHandlers}
            accessibilityLiveRegion="polite"
            accessibilityRole="alert"
            style={[
              styles.toast,
              {
                backgroundColor: colors.surfaceElevated,
                borderColor: isDark ? colors.border : colors.borderSubtle,
                shadowOpacity: isDark ? 0.45 : 0.14,
                opacity: anim,
                transform: [
                  { translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [24, 0] }) },
                  { scale: anim.interpolate({ inputRange: [0, 1], outputRange: [0.96, 1] }) },
                  { translateX: pan },
                ],
              },
            ]}
          >
            <View style={styles.row}>
              <View style={[styles.badge, { backgroundColor: accent + (isDark ? '33' : '1F') }]}>
                <Icon size={18} color={accent} strokeWidth={2.25} />
              </View>

              <View style={styles.body}>
                {toast.title ? (
                  <Text maxFontSizeMultiplier={COMPACT_FONT_SCALE} style={[styles.title, { color: colors.textPrimary }]} numberOfLines={1}>
                    {toast.title}
                  </Text>
                ) : null}
                <Text
                  maxFontSizeMultiplier={COMPACT_FONT_SCALE}
                  style={[
                    toast.title ? styles.message : styles.messageOnly,
                    { color: toast.title ? colors.textSecondary : colors.textPrimary },
                  ]}
                  numberOfLines={2}
                >
                  {toast.message}
                </Text>
              </View>

              {toast.action ? (
                <TouchableOpacity
                  onPress={runAction}
                  hitSlop={8}
                  style={[styles.action, { backgroundColor: colors.primaryMuted }]}
                  accessibilityRole="button"
                  accessibilityLabel={toast.action.label}
                >
                  <Text maxFontSizeMultiplier={COMPACT_FONT_SCALE} style={[styles.actionText, { color: colors.primary }]}>
                    {toast.action.label}
                  </Text>
                </TouchableOpacity>
              ) : null}

              <TouchableOpacity onPress={hide} hitSlop={10} style={styles.close} accessibilityRole="button" accessibilityLabel="Dismiss">
                <X size={16} color={colors.textMuted} />
              </TouchableOpacity>
            </View>

            <View style={[styles.track, { backgroundColor: accent + '1A' }]}>
              <Animated.View
                style={[
                  styles.bar,
                  { backgroundColor: accent, width: progress.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) },
                ]}
              />
            </View>
          </Animated.View>
        </View>
    ) : null;

  return (
    <ToastContext.Provider value={value}>
      <OutletContext.Provider value={{ render, register, top }}>
        {children}
        {top === null ? render(insets.bottom + TAB_BAR_CLEARANCE) : null}
      </OutletContext.Provider>
    </ToastContext.Provider>
  );
};

/**
 * Place inside a native <Modal> (as the last child of its full-screen root)
 * so toasts appear above the sheet instead of behind it.
 */
export const ToastOutlet: React.FC<{ bottomOffset?: number }> = ({ bottomOffset = spacing.lg }) => {
  const { render, register, top } = useContext(OutletContext);
  const insets = useSafeAreaInsets();
  const id = useRef(++outletSeq).current;
  useEffect(() => register(id), [id, register]);
  return top === id ? <>{render(insets.bottom + bottomOffset)}</> : null;
};

export const useToast = (): ToastContextType => useContext(ToastContext);

const styles = StyleSheet.create({
  host: {
    position: 'absolute',
    left: spacing.md,
    right: spacing.md,
    alignItems: 'center',
  },
  toast: {
    width: '100%',
    maxWidth: 480,
    borderWidth: 1,
    borderRadius: radius.md,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowRadius: 20,
    elevation: 10,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingLeft: 12,
    paddingRight: 10,
    paddingVertical: 12,
  },
  badge: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: { flex: 1, minWidth: 0, gap: 1 },
  title: { ...typography.label, fontFamily: fontFamilies.sansBold },
  message: { ...typography.caption },
  messageOnly: { ...typography.label, fontFamily: fontFamilies.sansSemiBold },
  action: {
    paddingHorizontal: 12,
    height: 30,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionText: { ...typography.buttonSmall },
  close: { width: 24, height: 24, alignItems: 'center', justifyContent: 'center' },
  track: { height: 3 },
  bar: { height: 3 },
});
