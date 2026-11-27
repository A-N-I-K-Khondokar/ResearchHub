/**
 * src/services/onboarding.ts
 *
 * "Has this account seen the first-run welcome on this device?"
 * Stored locally (AsyncStorage, per uid) — nothing is written to Firestore.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Keyed by account AND approval time, so an account that is reset by an admin
 * and approved again sees the welcome again on the same device.
 */
const keyFor = (uid: string, approvedAtMs: number | null) => `cse_onboarding_done_v2:${uid}:${approvedAtMs ?? 'na'}`;

export async function isOnboardingDone(uid: string, approvedAtMs: number | null): Promise<boolean> {
  try {
    return (await AsyncStorage.getItem(keyFor(uid, approvedAtMs))) === '1';
  } catch {
    return true; // never block the app on a storage error
  }
}

export async function markOnboardingDone(uid: string, approvedAtMs: number | null): Promise<void> {
  try {
    await AsyncStorage.setItem(keyFor(uid, approvedAtMs), '1');
  } catch {
    /* ignore */
  }
}
