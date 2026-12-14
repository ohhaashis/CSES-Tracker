import { deleteDoc, doc, updateDoc } from 'firebase/firestore';
import { db } from './firebase';
import { normalizeGoal } from './stats';

export function saveDailyGoal(uid: string, goal: number): Promise<void> {
  return updateDoc(doc(db, 'users', uid), { dailyGoal: normalizeGoal(goal) });
}

/**
 * Turning the public profile off flips the flag first (which stops the sync)
 * and then deletes the published summary. Turning it on lets the sync recreate it.
 */
export async function setProfilePublic(uid: string, handleLower: string, isPublic: boolean) {
  await updateDoc(doc(db, 'users', uid), { isPublic });
  if (!isPublic) await deleteDoc(doc(db, 'publicProfiles', handleLower));
}
