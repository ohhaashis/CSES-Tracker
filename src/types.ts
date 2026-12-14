import type { Timestamp } from 'firebase/firestore';

export type Theme = 'light' | 'dark';

/** Shape of `users/{uid}` in Firestore. */
export interface UserProfile {
  handle: string;
  handleLower: string;
  cfRating: number | null;
  cfRank: string | null;
  cfAvatar: string | null;
  verified: boolean;
  theme: Theme;
  createdAt: Timestamp | null;
  /** Problems per day the user aims for (1–10). Defaults to 2 when unset. */
  dailyGoal: number;
  /** Whether `publicProfiles/{handleLower}` is published. Defaults to true when unset. */
  isPublic: boolean;
}

/** Shape of `publicProfiles/{handleLower}` (readable by anyone). */
export interface PublicProfile {
  handle: string;
  cfRating: number | null;
  cfRank: string | null;
  cfAvatar: string | null;
  verified: boolean;
  totalSolved: number;
  sectionCounts: Record<string, number>;
  difficultyCounts: { Easy: number; Medium: number; Hard: number };
  currentStreak: number;
  longestStreak: number;
  dailyCounts: Record<string, number>;
  updatedAt: Timestamp | null;
}
