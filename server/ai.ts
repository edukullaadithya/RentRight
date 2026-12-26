import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Connect, Plugin } from 'vite';
import { AMENITIES, FURNISHINGS, PROPERTY_TYPES } from '../src/types';

/**
 * Server-side proxy for Google Gemini. The API key is read from GEMINI_API_KEY
 * (no VITE_/NEXT_PUBLIC_ prefix), so it stays on the server and is never bundled.
 *
 *   POST /api/ai/search    { query, cities }   -> { filters }
 *   POST /api/ai/describe  { listing }         -> { description }
 *   GET  /api/ai/status                        -> { enabled }
 */

const ENDPOINT = 'https://generativelanguage.googleapis.com/v1beta/models';
const FALLBACK_MODELS = ['gemini-flash-lite-latest', 'gemini-flash-latest'];

type Json = Record<string, unknown>;

async function gemini(apiKey: string, models: string[], prompt: string, schema?: Json): Promise<string> {
  let lastError = 'No model responded';
  for (const model of models) {
    const res = await fetch(`${ENDPOINT}/${model}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: schema ? { responseMimeType: 'application/json', responseSchema: schema, temperature: 0 } : { temperature: 0.7 },
      }),
      signal: AbortSignal.timeout(30_000),
    });
    const data = (await res.json().catch(() => ({}))) as Json;
    if (res.ok) {
      const parts = ((data.candidates as Json[] | undefined)?.[0]?.content as Json | undefined)?.parts as { text?: string; thought?: boolean }[] | undefined;
      const text = parts?.filter((p) => !p.thought).map((p) => p.text ?? '').join('').trim();
      if (text) return text;
      lastError = 'The model returned an empty response';
      continue;
    }
    lastError = ((data.error as Json | undefined)?.message as string) || `Gemini error ${res.status}`;
    // Try the next model only for overload / unavailable-model errors.
    if (![404, 429, 500, 503].includes(res.status)) break;
  }
  throw new Error(lastError);
}

const searchSchema = {
  type: 'OBJECT',
  properties: {
    city: { type: 'STRING', description: 'One of the known cities, or empty string' },
    q: { type: 'STRING', description: 'Locality or neighbourhood name mentioned, else empty string' },
    types: { type: 'ARRAY', items: { type: 'STRING', enum: [...PROPERTY_TYPES] } },
    furnishing: { type: 'ARRAY', items: { type: 'STRING', enum: [...FURNISHINGS] } },
    amenities: { type: 'ARRAY', items: { type: 'STRING', enum: [...AMENITIES] } },
    min: { type: 'INTEGER', nullable: true },
    max: { type: 'INTEGER', nullable: true },
    readyNow: { type: 'BOOLEAN' },
  },
  required: ['city', 'q', 'types', 'furnishing', 'amenities', 'min', 'max', 'readyNow'],
};

function searchPrompt(query: string, cities: string[]) {
  return `You turn a renter's request on an Indian home-rental site into search filters.
Known cities: ${cities.join(', ') || 'any'}. Map city names and common aliases (e.g. Bangalore -> Bengaluru, Gurgaon -> Gurugram) to a known city; otherwise leave city empty and put the place in q.
Rent is monthly in rupees: "30k" = 30000, "1.2L" = 120000. "under/below/max X" sets max; "above/at least X" sets min; "around X" sets min 0.8X and max 1.2X.
"flat"/"apartment" with no size means no type. "PG"/"hostel"/"bed" means Hostel; "room" means Room.
Only include amenities and furnishing the renter explicitly asked for. readyNow is true only for phrases like "immediately", "ready to move", "right away".
Request: """${query.slice(0, 500)}"""`;
}

function describePrompt(l: Json) {
  return `Write a listing description for a rental home on an Indian rental site.
Facts (use only these; never invent amenities, distances, landmarks or numbers not given):
${JSON.stringify(l, null, 2)}
Style: 2–3 short sentences, 45–80 words, warm but factual, plain prose, no emoji, no headings, no exclamation marks, no price (it is shown separately). Return only the description.`;
}

async function readJson(req: IncomingMessage): Promise<Json> {
  let raw = '';
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > 50_000) throw new Error('Request too large');
  }
  return raw ? (JSON.parse(raw) as Json) : {};
}

function send(res: ServerResponse, status: number, body: Json) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(body));
}

export function aiPlugin(env: Record<string, string>): Plugin {
  const apiKey = env.GEMINI_API_KEY;
  const models = env.GEMINI_MODEL ? [env.GEMINI_MODEL, ...FALLBACK_MODELS.filter((m) => m !== env.GEMINI_MODEL)] : FALLBACK_MODELS;

  const handler: Connect.NextHandleFunction = async (req, res, next) => {
    const path = req.url?.split('?')[0];
    if (!path?.startsWith('/api/ai/')) return next();
    if (path === '/api/ai/status') return send(res, 200, { enabled: !!apiKey });
    if (!apiKey) return send(res, 503, { error: 'AI is not configured. Set GEMINI_API_KEY in .env.local.' });
    if (req.method !== 'POST') return send(res, 405, { error: 'Method not allowed' });

    try {
      const body = await readJson(req);
      if (path === '/api/ai/search') {
        const query = String(body.query ?? '').trim();
        if (!query) return send(res, 400, { error: 'Type what you are looking for.' });
        const cities = Array.isArray(body.cities) ? body.cities.map(String).slice(0, 100) : [];
        const text = await gemini(apiKey, models, searchPrompt(query, cities), searchSchema);
        return send(res, 200, { filters: JSON.parse(text) });
      }
      if (path === '/api/ai/describe') {
        const listing = (body.listing ?? {}) as Json;
        const description = await gemini(apiKey, models, describePrompt(listing));
        return send(res, 200, { description });
      }
      return send(res, 404, { error: 'Not found' });
    } catch (err) {
      return send(res, 502, { error: (err as Error).message || 'AI request failed' });
    }
  };

  return {
    name: 'rentright-ai',
    configureServer: (server) => { server.middlewares.use(handler); },
    configurePreviewServer: (server) => { server.middlewares.use(handler); },
  };
}
