/**
 * GET /api/cf-verify?handle=<handle>&since=<unixSeconds>
 * Returns { verified: true } if the user's 10 most recent Codeforces submissions
 * include a COMPILATION_ERROR on problem 4A created at or after `since`.
 */

const HANDLE_RE = /^[A-Za-z0-9_.-]{3,24}$/;

interface ApiRequest {
  query: Record<string, string | string[] | undefined>;
}
interface ApiResponse {
  status(code: number): ApiResponse;
  setHeader(name: string, value: string): unknown;
  json(body: unknown): unknown;
}

interface CfSubmission {
  creationTimeSeconds: number;
  verdict?: string;
  problem: { contestId?: number; index: string };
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
  res.setHeader('Cache-Control', 'no-store');

  const handle = firstParam(req.query.handle);
  const sinceRaw = firstParam(req.query.since);
  const since = Number(sinceRaw);
  if (!HANDLE_RE.test(handle)) {
    return res.status(400).json({ error: 'Invalid handle.' });
  }
  if (!/^\d{1,12}$/.test(sinceRaw) || !Number.isSafeInteger(since)) {
    return res.status(400).json({ error: 'Invalid "since" timestamp.' });
  }

  let data: CfApiEnvelope<CfSubmission[]>;
  try {
    const r = await fetch(
      `https://codeforces.com/api/user.status?handle=${encodeURIComponent(handle)}&from=1&count=10`,
      { signal: AbortSignal.timeout(8000) },
    );
    data = (await r.json()) as CfApiEnvelope<CfSubmission[]>;
  } catch {
    return res.status(502).json({ error: 'Could not reach Codeforces. Please try again.' });
  }

  if (data.status !== 'OK' || !data.result) {
    if (data.comment?.toLowerCase().includes('not found')) {
      return res.status(404).json({ error: `Codeforces user "${handle}" was not found.` });
    }
    return res.status(502).json({ error: data.comment ?? 'Codeforces returned an error.' });
  }

  const verified = data.result.some(
    (s) =>
      s.problem.contestId === 4 &&
      s.problem.index === 'A' &&
      s.verdict === 'COMPILATION_ERROR' &&
      s.creationTimeSeconds >= since,
  );
  return res.status(200).json({ verified });
}
