/**
 * GET /api/stats
 * Returns { users } = number of linked Codeforces handles (documents in the
 * `handles` collection), counted with a Firestore count() aggregation through
 * the Admin SDK. Firestore rules stay closed: the admin credentials never
 * leave the server.
 *
 * Credentials: FIREBASE_SERVICE_ACCOUNT = the service-account JSON, base64
 * encoded. It's a server-only env var (no VITE_ prefix), so Vite never inlines
 * it into the browser bundle.
 *
 * Runs as a Vercel serverless function in production and through the Vite dev
 * middleware (see vite.config.ts) during `npm run dev`.
 */
import { cert, getApp, getApps, initializeApp, type App } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

interface ApiRequest {
  query: Record<string, string | string[] | undefined>;
}
interface ApiResponse {
  status(code: number): ApiResponse;
  setHeader(name: string, value: string): unknown;
  json(body: unknown): unknown;
}

const APP_NAME = 'stats';

function adminApp(): App {
  if (getApps().some((a) => a.name === APP_NAME)) return getApp(APP_NAME);
  const encoded = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (!encoded) throw new Error('FIREBASE_SERVICE_ACCOUNT is not set');
  const account = JSON.parse(Buffer.from(encoded, 'base64').toString('utf8')) as {
    project_id: string;
    client_email: string;
    private_key: string;
  };
  return initializeApp(
    {
      credential: cert({
        projectId: account.project_id,
        clientEmail: account.client_email,
        privateKey: account.private_key,
      }),
    },
    APP_NAME,
  );
}

export default async function handler(_req: ApiRequest, res: ApiResponse) {
  try {
    const snap = await getFirestore(adminApp()).collection('handles').count().get();
    // Cached at Vercel's edge for 5 minutes; served stale for up to 10 more while refreshing.
    res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=600');
    return res.status(200).json({ users: snap.data().count });
  } catch (err) {
    // Log the reason server-side only; never echo credentials or internals to the client.
    console.error('api/stats failed:', err instanceof Error ? err.message : err);
    res.setHeader('Cache-Control', 'no-store');
    return res.status(500).json({ error: 'Stats are unavailable right now.' });
  }
}
