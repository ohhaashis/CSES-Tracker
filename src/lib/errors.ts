import { FirebaseError } from 'firebase/app';

const MESSAGES: Record<string, string> = {
  'auth/invalid-credential': 'Incorrect email or password.',
  'auth/invalid-email': 'That email address is not valid.',
  'auth/user-not-found': 'No account found with that email.',
  'auth/wrong-password': 'Incorrect password.',
  'auth/email-already-in-use': 'An account with this email already exists. Try logging in.',
  'auth/weak-password': 'Password must be at least 6 characters.',
  'auth/too-many-requests': 'Too many attempts. Please wait a moment and try again.',
  'auth/popup-closed-by-user': 'The sign-in popup was closed before finishing.',
  'auth/cancelled-popup-request': 'The sign-in popup was closed before finishing.',
  'auth/popup-blocked': 'Your browser blocked the sign-in popup. Allow popups and try again.',
  'auth/network-request-failed': 'Network error. Check your connection and try again.',
  'auth/requires-recent-login': 'For security, please sign in again and retry.',
  'auth/unauthorized-domain':
    'This domain is not authorized for sign-in. Add it in Firebase → Authentication → Settings.',
  'permission-denied': 'You do not have permission to do that.',
  unavailable: 'The server is unreachable. Check your connection.',
};

export function errorMessage(err: unknown): string {
  if (err instanceof FirebaseError) return MESSAGES[err.code] ?? err.message;
  if (err instanceof Error) return err.message;
  return 'Something went wrong. Please try again.';
}

export function isCode(err: unknown, code: string): boolean {
  return err instanceof FirebaseError && err.code === code;
}
