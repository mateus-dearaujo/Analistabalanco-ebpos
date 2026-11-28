import type { IncomingMessage, ServerResponse } from 'http';
import { processOpenRouterTestRequest } from '../_lib/analysisService.js';

interface VercelRequest extends IncomingMessage {
  body?: unknown;
  method?: string;
}

interface VercelResponse extends ServerResponse {
  status(code: number): VercelResponse;
  json(data: unknown): void;
}

async function readJsonBody(req: VercelRequest): Promise<unknown> {
  if (req.body !== undefined && req.body !== null) {
    if (typeof req.body === 'string') {
      return JSON.parse(req.body);
    }
    return req.body;
  }

  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim();
  return raw ? JSON.parse(raw) : {};
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Método não permitido. Utilize POST.' });
    return;
  }

  try {
    const body = await readJsonBody(req);
    const result = await processOpenRouterTestRequest(body);
    res.status(result.status).json(result.body);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Erro ao processar requisição JSON.';
    res.status(400).json({ error: msg });
  }
}
