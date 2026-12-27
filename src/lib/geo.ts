export interface Coords {
  lat: number;
  lng: number;
}

export const CITY_CENTERS: Record<string, Coords> = {
  Bengaluru: { lat: 12.9716, lng: 77.5946 },
  Mumbai: { lat: 19.076, lng: 72.8777 },
  Pune: { lat: 18.5204, lng: 73.8567 },
  Hyderabad: { lat: 17.385, lng: 78.4867 },
  Chennai: { lat: 13.0827, lng: 80.2707 },
  Gurugram: { lat: 28.4595, lng: 77.0266 },
};

export const INDIA_CENTER: Coords = { lat: 20.5937, lng: 78.9629 };

export function cityCenter(city?: string): Coords {
  if (!city) return INDIA_CENTER;
  const key = Object.keys(CITY_CENTERS).find((c) => c.toLowerCase() === city.trim().toLowerCase());
  return key ? CITY_CENTERS[key] : INDIA_CENTER;
}

/** Great-circle distance in kilometers between two coordinates. */
export function haversineKm(a: Coords, b: Coords): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const s =
    Math.sin(dLat / 2) ** 2
    + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(s), Math.sqrt(1 - s));
}

export interface GeocodeResult {
  lat: number;
  lng: number;
  displayName: string;
  city?: string;
  locality?: string;
}

export async function geocodeAddress(query: string): Promise<GeocodeResult[]> {
  const q = query.trim();
  if (!q) return [];
  const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&limit=5&countrycodes=in&q=${encodeURIComponent(q)}`;
  const res = await fetch(url, { headers: { Accept: 'application/json' } });
  if (!res.ok) throw new Error('Address search is temporarily unavailable.');
  const rows = (await res.json()) as {
    lat: string;
    lon: string;
    display_name: string;
    address?: Record<string, string>;
  }[];
  return rows.map((r) => ({
    lat: Number(r.lat),
    lng: Number(r.lon),
    displayName: r.display_name,
    city: r.address?.city || r.address?.town || r.address?.state_district,
    locality: r.address?.suburb || r.address?.neighbourhood || r.address?.road,
  }));
}

export async function reverseGeocode(lat: number, lng: number): Promise<GeocodeResult | null> {
  const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&addressdetails=1&lat=${lat}&lon=${lng}`;
  const res = await fetch(url, { headers: { Accept: 'application/json' } });
  if (!res.ok) return null;
  const r = (await res.json()) as {
    lat: string;
    lon: string;
    display_name?: string;
    address?: Record<string, string>;
  };
  if (!r.display_name) return null;
  return {
    lat: Number(r.lat ?? lat),
    lng: Number(r.lon ?? lng),
    displayName: r.display_name,
    city: r.address?.city || r.address?.town || r.address?.state_district,
    locality: r.address?.suburb || r.address?.neighbourhood || r.address?.road,
  };
}

export function directionsUrl(lat?: number, lng?: number, address?: string): string {
  if (typeof lat === 'number' && typeof lng === 'number') {
    return `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
  }
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(address || 'India')}`;
}
