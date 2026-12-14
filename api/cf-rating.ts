/**
 * GET /api/cf-rating?handle=<handle>
 * Proxies Codeforces `user.rating` and returns the contest rating history:
 *   { handle, changes: [{ contestId, contestName, rank, oldRating, newRating, time }] }
 * `time` is in Unix seconds. Responses are cached for an hour.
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

interface CfRatingChange {
  contestId: number;
  contestName: string;
  handle: string;
  rank: number;
  ratingUpdateTimeSeconds: number;
  oldRating: number;
  newRating: number;
}
interface CfApiEnvelope<T> {
  status: 'OK' | 'FAILED';
  comment?: string;
  result?: T;
}

function firstParam(v: string | string[] | undefined): string {
  return (Array.isArray(v) ? v[0] : v)?.trim() ?? '';
}

export default async function handler(req: ApiRequest, res: ApiResponse) {
  const handle = firstParam(req.query.handle);
  if (!HANDLE_RE.test(handle)) {
    return res
      .status(400)
      .json({ error: 'Invalid handle. Use 3–24 letters, digits, "_", "." or "-".' });
  }

  let data: CfApiEnvelope<CfRatingChange[]>;
  try {
    const r = await fetch(
      `https://codeforces.com/api/user.rating?handle=${encodeURIComponent(handle)}`,
      { signal: AbortSignal.timeout(8000) },
    );
    data = (await r.json()) as CfApiEnvelope<CfRatingChange[]>;
  } catch {
    return res.status(502).json({ error: 'Could not reach Codeforces. Please try again.' });
  }

  if (data.status !== 'OK' || !Array.isArray(data.result)) {
    if (data.comment?.toLowerCase().includes('not found')) {
      return res.status(404).json({ error: `Codeforces user "${handle}" was not found.` });
    }
    return res.status(502).json({ error: data.comment ?? 'Codeforces returned an error.' });
  }

  // Browsers and Vercel's CDN may reuse this for an hour (ratings change at most a few times a week).
  res.setHeader('Cache-Control', 'public, max-age=3600, s-maxage=3600, stale-while-revalidate=600');
  return res.status(200).json({
    handle,
    changes: data.result.map((c) => ({
      contestId: c.contestId,
      contestName: c.contestName,
      rank: c.rank,
      oldRating: c.oldRating,
      newRating: c.newRating,
      time: c.ratingUpdateTimeSeconds,
    })),
  });
}
