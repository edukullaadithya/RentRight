import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Connect, Plugin } from 'vite';
import { handleAi, MAX_BODY_BYTES, type AiEnv, type Json } from './aiCore.js';

/** Serves /api/ai/* inside the Vite dev & preview servers. On Vercel, api/ai/[action].ts does the same. */

async function readJson(req: IncomingMessage): Promise<Json> {
  let raw = '';
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > MAX_BODY_BYTES) throw new Error('Request too large');
  }
  return raw ? (JSON.parse(raw) as Json) : {};
}

function send(res: ServerResponse, status: number, body: Json) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(body));
}

export function aiPlugin(env: AiEnv): Plugin {
  const handler: Connect.NextHandleFunction = async (req, res, next) => {
    const path = req.url?.split('?')[0];
    if (!path?.startsWith('/api/ai/')) return next();
    let body: Json = {};
    if (req.method === 'POST') {
      try { body = await readJson(req); } catch (err) { return send(res, 400, { error: (err as Error).message }); }
    }
    const result = await handleAi(path, req.method ?? 'GET', body, env);
    send(res, result.status, result.body);
  };

  return {
    name: 'rentright-ai',
    configureServer: (server) => { server.middlewares.use(handler); },
    configurePreviewServer: (server) => { server.middlewares.use(handler); },
  };
}
