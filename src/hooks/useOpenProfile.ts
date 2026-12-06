/**
 * src/hooks/useOpenProfile.ts
 *
 * One way to open a researcher's profile from anywhere: your own uid opens the
 * Profile tab, anyone else opens their public profile.
 */
import { useCallback } from 'react';
import { useRouter } from 'expo-router';
import { useAuth } from '@/context/AuthContext';

export function useOpenProfile() {
  const router = useRouter();
  const { firebaseUser } = useAuth();
  const myUid = firebaseUser?.uid;
  return useCallback(
    (uid?: string | null) => {
      if (!uid) return;
      router.push((uid === myUid ? '/(tabs)/profile' : `/(profile)/${uid}`) as any);
    },
    [router, myUid],
  );
}
