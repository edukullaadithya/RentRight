import type { Amenity, Furnishing, Property, PropertyType } from '../types';
import { todayISO } from './format';
import { haversineKm } from './geo';

export type SortKey = 'recommended' | 'newest' | 'rent-asc' | 'rent-desc' | 'nearest';

export interface Filters {
  city: string;
  q: string;
  types: PropertyType[];
  furnishing: Furnishing[];
  amenities: Amenity[];
  min: number | null;
  max: number | null;
  readyNow: boolean;
  nearLat: number | null;
  nearLng: number | null;
  radiusKm: number | null;
  sort: SortKey;
}

const list = <T extends string>(v: string | null) => (v ? (v.split(',').filter(Boolean) as T[]) : []);
const num = (v: string | null) => (v && !Number.isNaN(Number(v)) ? Number(v) : null);

export function parseFilters(sp: URLSearchParams): Filters {
  return {
    city: sp.get('city') ?? '',
    q: sp.get('q') ?? '',
    types: list<PropertyType>(sp.get('type')),
    furnishing: list<Furnishing>(sp.get('furnishing')),
    amenities: list<Amenity>(sp.get('amenities')),
    min: num(sp.get('min')),
    max: num(sp.get('max')),
    readyNow: sp.get('ready') === '1',
    nearLat: num(sp.get('lat')),
    nearLng: num(sp.get('lng')),
    radiusKm: num(sp.get('radius')),
    sort: (sp.get('sort') as SortKey) || 'recommended',
  };
}

export function toParams(f: Filters): URLSearchParams {
  const sp = new URLSearchParams();
  if (f.city) sp.set('city', f.city);
  if (f.q.trim()) sp.set('q', f.q.trim());
  if (f.types.length) sp.set('type', f.types.join(','));
  if (f.furnishing.length) sp.set('furnishing', f.furnishing.join(','));
  if (f.amenities.length) sp.set('amenities', f.amenities.join(','));
  if (f.min != null) sp.set('min', String(f.min));
  if (f.max != null) sp.set('max', String(f.max));
  if (f.readyNow) sp.set('ready', '1');
  if (f.nearLat != null && f.nearLng != null) {
    sp.set('lat', String(f.nearLat));
    sp.set('lng', String(f.nearLng));
    if (f.radiusKm != null) sp.set('radius', String(f.radiusKm));
  }
  if (f.sort !== 'recommended') sp.set('sort', f.sort);
  return sp;
}

export const activeFilterCount = (f: Filters) =>
  [f.city, f.q.trim(), f.min != null || f.max != null, f.readyNow, f.nearLat != null && f.nearLng != null].filter(Boolean).length
  + f.types.length
  + f.furnishing.length
  + f.amenities.length;

export function applyFilters(all: Property[], f: Filters): Property[] {
  const city = f.city.trim().toLowerCase();
  const q = f.q.trim().toLowerCase();
  const today = todayISO();
  const out = all.filter((p) => {
    if (p.status === 'hidden') return false;
    if (city && p.city.trim().toLowerCase() !== city) return false;
    if (q && !`${p.locality} ${p.title} ${p.address} ${p.city}`.toLowerCase().includes(q)) return false;
    if (f.types.length && !f.types.includes(p.type)) return false;
    if (f.furnishing.length && !f.furnishing.includes(p.furnishing)) return false;
    if (f.amenities.length && !f.amenities.every((a) => p.amenities.includes(a))) return false;
    if (f.min != null && p.rent < f.min) return false;
    if (f.max != null && p.rent > f.max) return false;
    if (f.readyNow && (p.status !== 'available' || p.availableFrom > today)) return false;
    if (f.nearLat != null && f.nearLng != null) {
      if (typeof p.latitude !== 'number' || typeof p.longitude !== 'number') return false;
      const maxKm = f.radiusKm ?? 15;
      if (haversineKm({ lat: f.nearLat, lng: f.nearLng }, { lat: p.latitude, lng: p.longitude }) > maxKm) return false;
    }
    return true;
  });
  const dist = (p: Property) =>
    f.nearLat != null && f.nearLng != null && typeof p.latitude === 'number' && typeof p.longitude === 'number'
      ? haversineKm({ lat: f.nearLat, lng: f.nearLng }, { lat: p.latitude, lng: p.longitude })
      : Number.POSITIVE_INFINITY;
  const sorters: Record<SortKey, (a: Property, b: Property) => number> = {
    // available homes first, then the most recently listed
    recommended: (a, b) => Number(a.status === 'occupied') - Number(b.status === 'occupied') || b.createdAt.localeCompare(a.createdAt),
    newest: (a, b) => b.createdAt.localeCompare(a.createdAt),
    'rent-asc': (a, b) => a.rent - b.rent,
    'rent-desc': (a, b) => b.rent - a.rent,
    nearest: (a, b) => dist(a) - dist(b),
  };
  return out.sort(sorters[f.sort]);
}

export const EMPTY_FILTERS: Filters = {
  city: '',
  q: '',
  types: [],
  furnishing: [],
  amenities: [],
  min: null,
  max: null,
  readyNow: false,
  nearLat: null,
  nearLng: null,
  radiusKm: null,
  sort: 'recommended',
};
