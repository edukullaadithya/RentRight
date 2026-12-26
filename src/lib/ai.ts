import { useEffect, useState } from 'react';
import { AMENITIES, FURNISHINGS, PROPERTY_TYPES, type Property } from '../types';
import { EMPTY_FILTERS, type Filters } from './filters';

/** Browser client for the server-side Gemini proxy (server/ai.ts). The API key never reaches the browser. */

async function post<T>(path: string, body: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  } catch {
    throw new Error('Couldn’t reach the AI service. Check your connection and try again.');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'The AI service is unavailable right now. Try again in a moment.');
  return data as T;
}

let status: Promise<boolean> | null = null;
/** True when the server has a Gemini key configured; false (and features hidden) otherwise. */
export function useAiEnabled() {
  const [enabled, setEnabled] = useState(false);
  useEffect(() => {
    status ??= fetch('/api/ai/status').then((r) => r.json()).then((d) => !!d.enabled).catch(() => false);
    let live = true;
    status.then((v) => live && setEnabled(v));
    return () => { live = false; };
  }, []);
  return enabled;
}

const only = <T extends string>(allowed: readonly T[], v: unknown): T[] =>
  Array.isArray(v) ? (v.filter((x) => allowed.includes(x as T)) as T[]) : [];
const amount = (v: unknown) => (typeof v === 'number' && v > 0 ? Math.round(v) : null);

/** Turn a plain-language request ("furnished 2BHK in Indiranagar under 40k") into search filters. */
export async function aiSearch(query: string, cities: string[]): Promise<Filters> {
  const { filters: f } = await post<{ filters: Record<string, unknown> }>('/api/ai/search', { query, cities });
  const rawCity = typeof f.city === 'string' ? f.city.trim() : '';
  const matchedCity = rawCity ? (cities.find((c) => c.toLowerCase() === rawCity.toLowerCase()) ?? '') : '';
  return {
    ...EMPTY_FILTERS,
    city: matchedCity,
    q: typeof f.q === 'string' ? f.q.trim() : '',
    types: only(PROPERTY_TYPES, f.types),
    furnishing: only(FURNISHINGS, f.furnishing),
    amenities: only(AMENITIES, f.amenities),
    min: amount(f.min),
    max: amount(f.max),
    readyNow: f.readyNow === true,
  };
}

type ListingFacts = Pick<Property, 'title' | 'type' | 'city' | 'locality' | 'areaSqft' | 'bathrooms' | 'floor' | 'furnishing' | 'amenities' | 'tenantPreference' | 'availableFrom'>;

/** Draft a listing description from the listing's own fields. */
export async function aiDescribe(l: ListingFacts): Promise<string> {
  const { title, type, city, locality, areaSqft, bathrooms, floor, furnishing, amenities, tenantPreference, availableFrom } = l;
  const { description } = await post<{ description: string }>('/api/ai/describe', {
    listing: { title, type, city, locality, areaSqft, bathrooms, floor, furnishing, amenities, tenantPreference, availableFrom },
  });
  return description;
}
