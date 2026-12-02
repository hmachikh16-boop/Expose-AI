import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';
import { handleAiRequest } from './api/_lib/handler';
import { handleLibraryRequest } from './api/_lib/libraryHandler';

/**
 * Adds the same secure /api/ai endpoint that Vercel serves from /api/ai.ts.
 * This keeps `npm run dev` fully functional without exposing AI keys to the client.
 */
function devAiApi(env: Record<string, string>): Plugin {
  return {
    name: 'expose-ai-dev-api',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const pathname = (req.url ?? '').split('?')[0];
        if (pathname === '/api/library') {
          void handleLibraryRequest(new URL(req.url ?? '/api/library', 'http://localhost'))
            .then((payload) => {
              res.statusCode = 200;
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
              res.setHeader('Cache-Control', 'no-store');
              res.end(JSON.stringify(payload));
            })
            .catch((error: unknown) => {
              res.statusCode = 500;
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
              res.end(JSON.stringify({ items: [], sources: [], hasMore: false, error: String(error) }));
            });
          return;
        }
        if (pathname !== '/api/ai') {
          next();
          return;
        }
        void handleAiRequest(req, res, {
          AI_PROVIDER: env.AI_PROVIDER,
          AI_API_KEY: env.AI_API_KEY,
          AI_MODEL: env.AI_MODEL,
          AI_BASE_URL: env.AI_BASE_URL,
          AI_REQUEST_TIMEOUT_MS: env.AI_REQUEST_TIMEOUT_MS,
        }).catch((error: unknown) => {
          console.error('[api/ai] unhandled error', error);
          if (!res.headersSent) {
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json; charset=utf-8');
          }
          res.end(JSON.stringify({ error: { code: 'server_error' } }));
        });
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  return {
    plugins: [react(), devAiApi(env)],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, './src'),
        '@shared': path.resolve(__dirname, './shared'),
      },
    },
    server: {
      port: 5173,
      host: true,
      watch: {
        ignored: ['**/src-tauri/**', '**/library/**'],
      },
    },
    build: {
      outDir: 'dist',
      sourcemap: false,
      chunkSizeWarningLimit: 1200,
    },
  };
});
