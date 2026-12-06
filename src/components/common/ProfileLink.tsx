/**
 * src/components/common/ProfileLink.tsx
 *
 * Makes a researcher's avatar / name tappable → their profile (own → Profile
 * tab). Nested inside a larger tappable card, it takes the tap for itself.
 */
import React from 'react';
import { TouchableOpacity, type StyleProp, type ViewStyle } from 'react-native';
import { useOpenProfile } from '@/hooks/useOpenProfile';

export const ProfileLink: React.FC<{
  uid?: string | null;
  name?: string;
  /** Runs before navigating (e.g. close a sheet). */
  onBeforeOpen?: () => void;
  style?: StyleProp<ViewStyle>;
  hitSlop?: number;
  children: React.ReactNode;
}> = ({ uid, name, onBeforeOpen, style, hitSlop = 4, children }) => {
  const openProfile = useOpenProfile();
  if (!uid) return <>{children}</>;
  return (
    <TouchableOpacity
      activeOpacity={0.7}
      hitSlop={hitSlop}
      style={style}
      onPress={() => {
        onBeforeOpen?.();
        if (onBeforeOpen) setTimeout(() => openProfile(uid), 200);
        else openProfile(uid);
      }}
      accessibilityRole="link"
      accessibilityLabel={name ? `Open ${name}'s profile` : 'Open profile'}
    >
      {children}
    </TouchableOpacity>
  );
};
