import type { IncomingMessage, ServerResponse } from 'node:http';
import { handleAiRequest } from './_lib/handler';

export const maxDuration = 60;

export default async function handler(
  req: IncomingMessage,
  res: ServerResponse,
): Promise<void> {
  await handleAiRequest(req, res, process.env);
}
