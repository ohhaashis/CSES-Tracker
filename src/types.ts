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
}
