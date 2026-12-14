# CSES Tracker

A calm, simple personal progress tracker for the [CSES Problem Set](https://cses.fi/problemset): sign up, link your Codeforces handle, tick problems as you solve them, and watch your topic-wise progress and activity heatmap grow.

**Live:** https://cses-tracker-seven.vercel.app

## Screenshots

_Coming soon._ Add images to `docs/` and reference them here, e.g. `![Dashboard](docs/dashboard.png)`.

## Features

- **Accounts**: email/password or Google sign-in (Firebase Auth), plus password reset.
- **Codeforces handle linking**: looks up your avatar, rating and rank; each handle can be linked to one account only. Optional **handle verification** (submit a compile error to CF 4A within 5 minutes) earns a check badge.
- **Dashboard**: a Codeforces-style profile card (rank-colored handle, contest rating and max, and a **rating graph** with rank bands), a LeetCode-style solved gauge with an Easy / Medium / Hard breakdown, a streak card (current, longest, active days), a **daily goal** (1–10 problems, with confetti when reached unless reduced motion is on), "Up next", a random unsolved problem (optionally from one topic), a GitHub-style **activity heatmap** with a year selector, per-topic progress and recent solves.
- **Sheet**: all 18 CSES sections (400 problems) as accordions, with search (press `/`), status and difficulty filters, Up next, Random, expand/collapse all, ★ revision stars, per-problem notes and a **zen mode** that hides everything but the list. Deep links like `/sheet#graph-algorithms` and `/sheet#problem-1068` work.
- **Public profile** at `/u/<handle>`: a read-only page with your rank, solved counts, streaks, heatmap and topic progress. Anyone can view it without logging in. It's on by default, and you can turn it off on the Profile page. It never includes your email or notes.
- **Optimistic updates**: ticks show instantly and roll back with a toast if the write fails.
- **Live footer counter**: "● 7 online · 128 coders tracking CSES". Online uses Realtime Database presence with anonymous random session ids (no uid, email or handle). The coder count comes from a server-side Firestore `count()` over `handles`.
- **Light/dark theme**, saved per user.
- Responsive, keyboard-accessible, visible focus rings.

**Tech:** React 18, Vite, TypeScript (strict), Tailwind CSS, React Router 6, Firebase 10 (Auth + Firestore), lucide-react, and Vercel serverless functions. Tests use Vitest.

## Project structure

```
api/                 Vercel serverless functions (Codeforces proxy)
  cf-user.ts         GET /api/cf-user?handle=      -> { handle, rating, rank, avatar }
  cf-verify.ts       GET /api/cf-verify?handle=&since=  -> { verified }
  cf-rating.ts       GET /api/cf-rating?handle=    -> { handle, changes[] } (cached 1 h)
  stats.ts           GET /api/stats                -> { users } (firebase-admin count(), cached 5 min)
scripts/
  fetch-cses.mjs     One-off scraper that writes src/data/problems.json
src/
  components/        UI building blocks (Navbar, Heatmap, Modal, ...)
  context/           Auth, Theme, Progress and Toast React contexts
  data/problems.json CSES sections/problems (names, IDs, links only)
  lib/               firebase, stats (pure + memoized selectors), cf client, errors
  pages/             Route pages
firestore.rules      Security rules
```

## Local setup

### 1. Firebase project

1. In the [Firebase console](https://console.firebase.google.com), **Add project**.
2. **Build → Authentication → Get started → Sign-in method**: enable **Email/Password** and **Google**.
3. **Authentication → Settings → Authorized domains**: make sure `localhost` is listed (and later, your Vercel domain).
4. **Build → Firestore Database → Create database**, choosing **production mode**.
5. **Project settings → Your apps → Web (`</>`)**: register a web app and copy its config.

### 2. Environment variables

```bash
cp .env.example .env
```

Fill in `.env`:

```
VITE_FIREBASE_API_KEY=...
VITE_FIREBASE_AUTH_DOMAIN=...
VITE_FIREBASE_PROJECT_ID=...
VITE_FIREBASE_STORAGE_BUCKET=...
VITE_FIREBASE_MESSAGING_SENDER_ID=...
VITE_FIREBASE_APP_ID=...
VITE_FIREBASE_DATABASE_URL=https://<project>-default-rtdb.<region>.firebasedatabase.app
FIREBASE_SERVICE_ACCOUNT=<base64 of the service-account JSON>
```

The Firebase web config isn't secret; the Firestore rules protect your data. `.env` is still gitignored.

`FIREBASE_SERVICE_ACCOUNT` **is** a secret. It's only read by `api/stats.ts` on the server (no `VITE_` prefix, so it's never bundled). Create it under Project settings → Service accounts → Generate new private key, then run `base64 -w0 key.json`. Keep the JSON file out of the repo; `.gitignore` covers the usual key file names. On Vercel, add it as a **sensitive** variable for Production and Preview.

### 3. Deploy the Firestore security rules

The database is in production mode, so **nothing works until the rules are deployed**:

```bash
npx firebase-tools login
npx firebase-tools deploy --only firestore:rules
npx firebase-tools deploy --only database   # Realtime Database presence rules
```

(`.firebaserc` sets the default project; add `--project <id>` to target a different one.)

### 4. Run

```bash
npm install
npm run dev        # http://localhost:5173
```

### How `/api/*` works locally

In production, Vercel serves `api/*.ts` as serverless functions. For `npm run dev`, a small Vite plugin in [vite.config.ts](vite.config.ts) (`devApi`) intercepts requests to `/api/<name>`. It loads `api/<name>.ts` through Vite's SSR module loader, so edits hot-reload, and calls its default export with a tiny shim of Vercel's `req.query` / `res.status().json()` API. The same handler code runs in both places, and you don't need the Vercel CLI. (`vercel dev` also works if you prefer it.) Note that `npm run preview` serves only static files, without `/api`.

## Scripts

| Command              | What it does                                |
| -------------------- | ------------------------------------------- |
| `npm run dev`        | Dev server with the `/api` middleware       |
| `npm run build`      | Type-check and production build to `dist/`  |
| `npm run test`       | Vitest unit tests (`src/lib/stats.test.ts`) |
| `npm run lint`       | ESLint                                      |
| `npm run format`     | Prettier                                    |
| `npm run fetch:cses` | Re-scrape the CSES problem list             |

## Updating the problem list

The app never contacts CSES at runtime. It reads the committed `src/data/problems.json`. To refresh it:

```bash
npm run fetch:cses
```

The script prints per-section counts so you can sanity-check the result (currently 18 sections, 400 problems). Review the diff and commit it. It stores only names, IDs and links, never problem statements.

**Difficulty** is a heuristic, not official data. Each section is split by position into thirds: the first third is Easy, the middle third Medium, and the last third Hard.

## Data model (Firestore)

| Path                               | Fields                                                                                                                                             |
| ---------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `users/{uid}`                      | `handle, handleLower, cfRating, cfRank, cfAvatar, verified, theme, createdAt`                                                                      |
| `handles/{handleLower}`            | `uid` (enforces one account per Codeforces handle)                                                                                                 |
| `users/{uid}/progress/{problemId}` | `solved, solvedAt, starred, note, updatedAt`                                                                                                       |
| `publicProfiles/{handleLower}`     | `handle, cfRating, cfRank, cfAvatar, verified, totalSolved, sectionCounts, difficultyCounts, currentStreak, longestStreak, dailyCounts, updatedAt` |

`users/{uid}` can also hold `dailyGoal` (1–10) and `isPublic`. The public profile is a summary the owner's browser writes, at most once every few seconds.

The rules ([firestore.rules](firestore.rules)):

- Only the owner can read or write their user doc and progress.
- Handle claims can be created only if they don't exist yet and only in the same batch as the owner's user doc.
- Only the owner can delete a handle claim.
- Anyone can read `publicProfiles`, but only the account that owns the handle (per `handles/{h}`) can write or delete one, and only with the whitelisted, type-checked fields.
- Field types are validated, notes must be under 500 characters, and everything else is denied.

> Verification note: the `verified` flag is set by the client after `/api/cf-verify` succeeds. That's fine for a badge on your own profile, but it isn't tamper-proof. Making it tamper-proof would require setting it from a server with Firebase Admin credentials.

## Deploying to Vercel

1. Push this repo to GitHub, then in Vercel choose **Add New → Project** and import it. The framework preset is detected as Vite, and `vercel.json` sets the SPA rewrites and the function config.
2. Under **Settings → Environment Variables**, add the same six `VITE_FIREBASE_*` variables (for Production and Preview), then deploy or redeploy.
3. In Firebase, go to **Authentication → Settings → Authorized domains** and add your Vercel domain (e.g. `cses-tracker.vercel.app`). Without it, Google sign-in fails with `auth/unauthorized-domain`.

## License and attribution

Problems come from the [CSES Problem Set](https://cses.fi/problemset) by Antti Laaksonen, licensed [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/). This project is non-commercial and not affiliated with CSES or Codeforces.
