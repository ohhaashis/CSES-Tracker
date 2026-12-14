/// <reference types="vitest" />
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

/**
 * Dev-only middleware that serves `api/<name>.ts` at `/api/<name>`, mimicking
 * Vercel's serverless functions so `npm run dev` works without `vercel dev`.
 * Each request loads the handler via Vite's SSR loader (so edits hot-reload)
 * and passes it a tiny shim of Vercel's `req.query` / `res.status().json()` API.
 */
function devApi(): Plugin {
  return {
    name: 'dev-api',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/api', async (req, res, next) => {
        const url = new URL(req.url ?? '/', 'http://localhost');
        const name = url.pathname.replace(/^\/+|\/+$/g, '');
        const file = resolve(server.config.root, 'api', `${name}.ts`);
        if (!/^[a-z0-9-]+$/.test(name) || !existsSync(file)) return next();

        const shim = {
          status(code: number) {
            res.statusCode = code;
            return shim;
          },
          setHeader(key: string, value: string) {
            res.setHeader(key, value);
            return shim;
          },
          json(body: unknown) {
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify(body));
            return shim;
          },
        };
        try {
          const mod = await server.ssrLoadModule(file);
          await mod.default(
            { query: Object.fromEntries(url.searchParams), method: req.method },
            shim,
          );
        } catch (err) {
          server.config.logger.error(String(err));
          if (!res.writableEnded) shim.status(500).json({ error: 'Internal error' });
        }
      });
    },
  };
}

/** Server-only secrets the dev API needs (never exposed to the browser: no VITE_ prefix). */
const SERVER_ENV = ['FIREBASE_SERVICE_ACCOUNT'];

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  for (const key of SERVER_ENV) if (env[key] && !process.env[key]) process.env[key] = env[key];
  return {
    plugins: [react(), devApi()],
    build: {
      rollupOptions: {
        output: {
          manualChunks: {
            react: ['react', 'react-dom', 'react-router-dom'],
            firebase: ['firebase/app', 'firebase/auth', 'firebase/firestore'],
          },
        },
      },
    },
    test: {
      environment: 'node',
      include: ['src/**/*.test.ts'],
      env: { TZ: 'America/New_York' },
    },
  };
});
