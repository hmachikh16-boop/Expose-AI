import type { IncomingMessage, ServerResponse } from 'node:http';
import { handleLibraryRequest } from './_lib/libraryHandler';

export const maxDuration = 30;

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const url = new URL(req.url ?? '/api/library', `https://${req.headers.host ?? 'localhost'}`);
  try {
    const payload = await handleLibraryRequest(url);
    res.statusCode = 200;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=300');
    res.end(JSON.stringify(payload));
  } catch (error) {
    res.statusCode = 500;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify({ items: [], sources: [], hasMore: false, error: String(error) }));
  }
}
