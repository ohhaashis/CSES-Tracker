/**
 * GET /api/cf-user?handle=<handle>
 * Proxies Codeforces `user.info` and returns { handle, rating, rank, avatar }.
 *
 * Runs as a Vercel serverless function in production and through the Vite dev
 * middleware (see vite.config.ts) during `npm run dev`.
 */

const HANDLE_RE = /^[A-Za-z0-9_.-]{3,24}$/;

/** Minimal request/response shapes; Vercel's Node runtime objects satisfy these. */
interface ApiRequest {
  query: Record<string, string | string[] | undefined>;
}
interface ApiResponse {
  status(code: number): ApiResponse;
  setHeader(name: string, value: string): unknown;
  json(body: unknown): unknown;
}

interface CfApiUser {
  handle: string;
  rating?: number;
  rank?: string;
  titlePhoto?: string;
  avatar?: string;
}
interface CfApiEnvelope<T> {
  status: 'OK' | 'FAILED';
  comment?: string;
  result?: T;
}

function firstParam(v: string | string[] | undefined): string {
  return (Array.isArray(v) ? v[0] : v)?.trim() ?? '';
}

function absoluteUrl(url: string | undefined): string | null {
  if (!url) return null;
  return url.startsWith('//') ? `https:${url}` : url;
}

export default async function handler(req: ApiRequest, res: ApiResponse) {
  const handle = firstParam(req.query.handle);
  if (!HANDLE_RE.test(handle)) {
    return res
      .status(400)
      .json({ error: 'Invalid handle. Use 3–24 letters, digits, "_", "." or "-".' });
  }

  let data: CfApiEnvelope<CfApiUser[]>;
  try {
    const r = await fetch(
      `https://codeforces.com/api/user.info?handles=${encodeURIComponent(handle)}`,
      { signal: AbortSignal.timeout(8000) },
    );
    data = (await r.json()) as CfApiEnvelope<CfApiUser[]>;
  } catch {
    return res.status(502).json({ error: 'Could not reach Codeforces. Please try again.' });
  }

  const user = data.status === 'OK' ? data.result?.[0] : undefined;
  if (!user) {
    if (data.comment?.toLowerCase().includes('not found')) {
      return res.status(404).json({ error: `Codeforces user "${handle}" was not found.` });
    }
    return res.status(502).json({ error: data.comment ?? 'Codeforces returned an error.' });
  }

  res.setHeader('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=300');
  return res.status(200).json({
    handle: user.handle,
    rating: typeof user.rating === 'number' ? user.rating : null,
    rank: user.rank ?? null,
    avatar: absoluteUrl(user.titlePhoto ?? user.avatar),
  });
}
