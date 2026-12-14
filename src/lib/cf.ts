export const HANDLE_RE = /^[A-Za-z0-9_.-]{3,24}$/;

export interface CfUser {
  handle: string;
  rating: number | null;
  rank: string | null;
  avatar: string | null;
}

async function getJson<T>(url: string): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url);
  } catch {
    throw new Error('Network error. Check your connection and try again.');
  }
  const body = (await res.json().catch(() => null)) as (T & { error?: string }) | null;
  if (!res.ok || body === null) {
    throw new Error(body?.error ?? `Request failed (${res.status}).`);
  }
  return body;
}

export function fetchCfUser(handle: string): Promise<CfUser> {
  return getJson<CfUser>(`/api/cf-user?handle=${encodeURIComponent(handle)}`);
}

export async function checkCfVerification(handle: string, since: number): Promise<boolean> {
  const body = await getJson<{ verified: boolean }>(
    `/api/cf-verify?handle=${encodeURIComponent(handle)}&since=${since}`,
  );
  return body.verified === true;
}

const RANK_COLORS: Record<string, string> = {
  newbie: 'text-gray-500 dark:text-gray-400',
  pupil: 'text-green-700 dark:text-green-400',
  specialist: 'text-cyan-700 dark:text-cyan-400',
  expert: 'text-blue-600 dark:text-blue-400',
  'candidate master': 'text-violet-600 dark:text-violet-400',
  master: 'text-orange-600 dark:text-orange-400',
  'international master': 'text-orange-600 dark:text-orange-400',
  grandmaster: 'text-red-600 dark:text-red-400',
  'international grandmaster': 'text-red-600 dark:text-red-400',
  'legendary grandmaster': 'text-red-600 dark:text-red-400',
};

/** Tailwind text color for a Codeforces rank (unrated -> neutral). */
export function rankColorClass(rank: string | null | undefined): string {
  return (rank && RANK_COLORS[rank.toLowerCase()]) || 'text-gray-900 dark:text-gray-100';
}

export function formatRank(rank: string | null | undefined): string {
  if (!rank) return 'Unrated';
  return rank.replace(/\b\w/g, (c) => c.toUpperCase());
}
