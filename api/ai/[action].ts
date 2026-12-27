import { handleAi, MAX_BODY_BYTES, type Json } from '../../server/aiCore.js';

/** Vercel Function for /api/ai/status, /api/ai/search and /api/ai/describe (see server/aiCore.ts). */

const json = (status: number, body: Json) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });

async function handle(request: Request): Promise<Response> {
  const path = new URL(request.url).pathname;
  let body: Json = {};
  if (request.method === 'POST') {
    const raw = await request.text();
    if (raw.length > MAX_BODY_BYTES) return json(413, { error: 'Request too large' });
    try { body = raw ? (JSON.parse(raw) as Json) : {}; } catch { return json(400, { error: 'Invalid JSON' }); }
  }
  const result = await handleAi(path, request.method, body, {
    GEMINI_API_KEY: process.env.GEMINI_API_KEY,
    GEMINI_MODEL: process.env.GEMINI_MODEL,
  });
  return json(result.status, result.body);
}

export const GET = handle;
export const POST = handle;
