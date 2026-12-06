/**
 * src/services/showcase.service.ts
 *
 * A researcher's showcase (users/{uid}/showcase): papers / projects with links,
 * added by hand. Readable by every approved researcher; only the owner writes
 * (firestore.rules → isValidShowcaseItem, TEST-191…195).
 */

import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  type Firestore,
} from 'firebase/firestore';
import { db } from '@/config/firebase';
import { buildShowcaseDoc, type ShowcaseInput, type ShowcaseItem } from '@/utils/showcase';

function getFirestoreDb(): Firestore {
  if (!db) throw new Error('[showcase.service] Firestore is not initialised.');
  return db;
}

const yearOrTime = (i: ShowcaseItem) => (i.year ?? 0) * 1e13 + ((i.createdAt as any)?.toMillis?.() ?? 0);

/** Live list, newest first (by year, then when it was added). */
export function subscribeShowcase(
  uid: string,
  onUpdate: (items: ShowcaseItem[]) => void,
  onError?: (e: Error) => void,
): () => void {
  if (!db || !uid) return () => {};
  return onSnapshot(
    collection(db, 'users', uid, 'showcase'),
    (snap) =>
      onUpdate(
        snap.docs
          .map((d) => ({ id: d.id, ...(d.data({ serverTimestamps: 'estimate' }) as Omit<ShowcaseItem, 'id'>) }))
          .sort((a, b) => yearOrTime(b) - yearOrTime(a)),
      ),
    (err) => {
      console.error('[showcase.service] listener error:', err);
      onError?.(err);
    },
  );
}

export async function addShowcaseItem(uid: string, input: ShowcaseInput): Promise<void> {
  await addDoc(collection(getFirestoreDb(), 'users', uid, 'showcase'), buildShowcaseDoc(input, serverTimestamp()));
}

export async function updateShowcaseItem(uid: string, item: ShowcaseItem, input: ShowcaseInput): Promise<void> {
  await setDoc(doc(getFirestoreDb(), 'users', uid, 'showcase', item.id), buildShowcaseDoc(input, serverTimestamp(), item.createdAt));
}

export async function deleteShowcaseItem(uid: string, id: string): Promise<void> {
  await deleteDoc(doc(getFirestoreDb(), 'users', uid, 'showcase', id));
}
