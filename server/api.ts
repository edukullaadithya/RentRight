import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Connect, Plugin } from 'vite';
import {
  AMENITIES,
  DEFAULT_CITIES,
  FURNISHINGS,
  PROPERTY_TYPES,
  TENANT_PREFERENCES,
  VISIT_SLOTS,
  type ApiStats,
  type Inquiry,
  type InquiryStatus,
  type ListingStatus,
  type Property,
  type Role,
  type User,
  type VisitRequest,
  type VisitStatus,
} from '../src/types';
import { SEED_INQUIRIES, SEED_PROPERTIES, SEED_USERS, SEED_VISITS } from '../src/data/seed';

/**
 * Essential REST API for RentRight, mounted inside Vite dev & preview servers.
 * Persists data to server/data/db.json (auto-seeded on first run).
 *
 * Endpoints:
 *   GET    /api/health
 *   GET    /api/meta
 *
 *   GET    /api/properties
 *   GET    /api/properties/:id
 *   POST   /api/properties
 *   PATCH  /api/properties/:id
 *   DELETE /api/properties/:id
 *   GET    /api/properties/:id/visits
 *
 *   GET    /api/users
 *   GET    /api/users/:id
 *   POST   /api/users
 *   PATCH  /api/users/:id
 *   DELETE /api/users/:id
 *   GET    /api/users/:id/favourites
 *   POST   /api/users/:id/favourites/toggle
 *
 *   GET    /api/visits
 *   GET    /api/visits/:id
 *   POST   /api/visits
 *   PATCH  /api/visits/:id
 *   DELETE /api/visits/:id
 *
 *   GET    /api/inquiries
 *   GET    /api/inquiries/:id
 *   POST   /api/inquiries
 *   PATCH  /api/inquiries/:id
 *   DELETE /api/inquiries/:id
 *
 *   GET    /api/admin/stats
 *   POST   /api/admin/mode
 *   POST   /api/admin/reset
 */

interface CredentialRecord {
  userId: string;
  salt: string;
  hash: string;
}

interface Database {
  properties: Property[];
  users: User[];
  visits: VisitRequest[];
  inquiries: Inquiry[];
  credentials: Record<string, CredentialRecord>;
  updatedAt: string;
}

function hashPassword(password: string, salt?: string): { salt: string; hash: string } {
  const s = salt ?? crypto.randomBytes(16).toString('hex');
  const h = crypto.scryptSync(password, s, 64).toString('hex');
  return { salt: s, hash: h };
}

function verifyPassword(password: string, record: CredentialRecord): boolean {
  const derived = crypto.scryptSync(password, record.salt, 64);
  const stored = Buffer.from(record.hash, 'hex');
  return derived.length === stored.length && crypto.timingSafeEqual(derived, stored);
}

const DB_DIR = path.resolve(process.cwd(), 'server', 'data');
const DB_FILE = path.join(DB_DIR, 'db.json');

const LISTING_STATUSES: ListingStatus[] = ['available', 'occupied', 'hidden'];
const VISIT_STATUSES: VisitStatus[] = ['pending', 'confirmed', 'declined', 'completed', 'cancelled'];
const INQUIRY_STATUSES: InquiryStatus[] = ['open', 'replied', 'closed'];

function cloneSeed(): Database {
  return {
    properties: structuredClone(SEED_PROPERTIES),
    users: structuredClone(SEED_USERS),
    visits: structuredClone(SEED_VISITS),
    inquiries: structuredClone(SEED_INQUIRIES),
    credentials: {},
    updatedAt: new Date().toISOString(),
  };
}

function loadDb(): Database {
  try {
    if (fs.existsSync(DB_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(DB_FILE, 'utf8')) as Partial<Database>;
      return {
        properties: Array.isArray(parsed.properties) ? parsed.properties : structuredClone(SEED_PROPERTIES),
        users: Array.isArray(parsed.users) ? parsed.users : structuredClone(SEED_USERS),
        visits: Array.isArray(parsed.visits) ? parsed.visits : structuredClone(SEED_VISITS),
        inquiries: Array.isArray(parsed.inquiries) ? parsed.inquiries : structuredClone(SEED_INQUIRIES),
        credentials: parsed.credentials && typeof parsed.credentials === 'object' ? parsed.credentials : {},
        updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : new Date().toISOString(),
      };
    }
  } catch (err) {
    console.warn('[rentright-api] Failed to read db.json, re-seeding:', (err as Error).message);
  }
  const fresh = cloneSeed();
  saveDb(fresh);
  return fresh;
}

function saveDb(db: Database) {
  db.updatedAt = new Date().toISOString();
  fs.mkdirSync(DB_DIR, { recursive: true });
  fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2), 'utf8');
}

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

async function readJson(req: IncomingMessage): Promise<Record<string, unknown>> {
  let raw = '';
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > 8_000_000) throw new Error('Payload too large');
  }
  if (!raw.trim()) return {};
  return JSON.parse(raw) as Record<string, unknown>;
}

function send(res: ServerResponse, status: number, body: unknown) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PATCH,PUT,DELETE,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type,Authorization,X-Admin-Mode');
  res.end(JSON.stringify(body));
}

function sanitizeUser(u: User): User {
  const { password: _pw, ...rest } = u;
  void _pw;
  return rest;
}

function validatePropertyInput(body: Record<string, unknown>, partial = false): string | null {
  if (!partial || 'title' in body) {
    if (typeof body.title !== 'string' || body.title.trim().length < 6)
      return 'Title must be at least 6 characters.';
  }
  if (!partial || 'city' in body) {
    if (typeof body.city !== 'string' || !body.city.trim()) return 'City is required.';
  }
  if (!partial || 'locality' in body) {
    if (typeof body.locality !== 'string' || !body.locality.trim()) return 'Locality is required.';
  }
  if (!partial || 'rent' in body) {
    if (typeof body.rent !== 'number' || !Number.isFinite(body.rent) || body.rent < 1000)
      return 'Rent must be at least ₹1,000.';
  }
  if ('deposit' in body && (typeof body.deposit !== 'number' || body.deposit < 0)) {
    return 'Deposit cannot be negative.';
  }
  if (!partial || 'areaSqft' in body) {
    if (typeof body.areaSqft !== 'number' || !Number.isFinite(body.areaSqft) || body.areaSqft < 50)
      return 'Area must be at least 50 sq ft.';
  }
  if (!partial || 'description' in body) {
    if (typeof body.description !== 'string' || body.description.trim().length < 30)
      return 'Description must be at least 30 characters.';
  }
  if (!partial || 'images' in body) {
    if (!Array.isArray(body.images) || body.images.length === 0)
      return 'Add at least one image.';
  }
  if (!partial || 'ownerName' in body) {
    if (typeof body.ownerName !== 'string' || !body.ownerName.trim())
      return 'Owner name is required.';
  }
  if ('latitude' in body && body.latitude !== null && body.latitude !== undefined) {
    if (typeof body.latitude !== 'number' || !Number.isFinite(body.latitude) || body.latitude < -90 || body.latitude > 90) {
      return 'Latitude must be between -90 and 90.';
    }
  }
  if ('longitude' in body && body.longitude !== null && body.longitude !== undefined) {
    if (typeof body.longitude !== 'number' || !Number.isFinite(body.longitude) || body.longitude < -180 || body.longitude > 180) {
      return 'Longitude must be between -180 and 180.';
    }
  }
  if ('status' in body && !LISTING_STATUSES.includes(body.status as ListingStatus)) {
    return `Invalid status. Allowed: ${LISTING_STATUSES.join(', ')}.`;
  }
  return null;
}

function computeStats(db: Database): ApiStats {
  const listed = db.properties.filter((p) => p.status !== 'hidden');
  const occupied = listed.filter((p) => p.status === 'occupied').length;
  const now = new Date();
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - start.getDay() - 7 * 7);

  const weeklyVisits = Array.from({ length: 8 }, (_, i) => {
    const from = new Date(start);
    from.setDate(from.getDate() + i * 7);
    const to = new Date(from);
    to.setDate(to.getDate() + 7);
    const count = db.visits.filter((v) => {
      const c = new Date(v.createdAt);
      return c >= from && c < to;
    }).length;
    const fmt = from.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
    return { label: i === 7 ? 'This wk' : fmt, value: count, detail: `Week of ${fmt}` };
  });

  const cityMap = new Map<string, number[]>();
  listed.forEach((p) => cityMap.set(p.city, [...(cityMap.get(p.city) ?? []), p.rent]));
  const rentByCity = [...cityMap.entries()]
    .map(([city, rents]) => ({
      label: city,
      value: Math.round(rents.reduce((a, b) => a + b, 0) / rents.length),
      detail: `${rents.length} listings`,
    }))
    .sort((a, b) => b.value - a.value);

  return {
    live: listed.length,
    available: listed.length - occupied,
    occupied,
    hidden: db.properties.length - listed.length,
    occupancy: listed.length ? Math.round((occupied / listed.length) * 100) : 0,
    pendingVisits: db.visits.filter((v) => v.status === 'pending').length,
    confirmedVisits: db.visits.filter((v) => v.status === 'confirmed').length,
    openInquiries: db.inquiries.filter((q) => q.status === 'open').length,
    avgRent: listed.length ? Math.round(listed.reduce((s, p) => s + p.rent, 0) / listed.length) : 0,
    renters: db.users.filter((u) => u.role === 'user').length,
    admins: db.users.filter((u) => u.role === 'admin').length,
    weeklyVisits,
    rentByCity,
    totalProperties: db.properties.length,
    totalVisits: db.visits.length,
    totalInquiries: db.inquiries.length,
    totalUsers: db.users.length,
  };
}

export function apiPlugin(): Plugin {
  let db = loadDb();
  let lastMtimeMs = fs.existsSync(DB_FILE) ? fs.statSync(DB_FILE).mtimeMs : 0;

  const syncFromDisk = () => {
    try {
      if (fs.existsSync(DB_FILE)) {
        const mtime = fs.statSync(DB_FILE).mtimeMs;
        if (mtime !== lastMtimeMs) {
          db = loadDb();
          lastMtimeMs = mtime;
        }
      }
    } catch {
      // keep in-memory db
    }
  };

  const handler: Connect.NextHandleFunction = async (req, res, next) => {
    const rawUrl = req.url ?? '/';
    const urlObj = new URL(rawUrl, 'http://localhost');
    const pathname = urlObj.pathname;

    // Leave /api/ai/* to server/ai.ts
    if (!pathname.startsWith('/api/') || pathname.startsWith('/api/ai/')) return next();

    if (req.method === 'OPTIONS') return send(res, 204, {});

    syncFromDisk();

    const method = (req.method ?? 'GET').toUpperCase();
    const parts = pathname.split('/').filter(Boolean); // ['api', ...]
    const params = urlObj.searchParams;

    try {
      // --- HEALTH ---
      if (pathname === '/api/health' && method === 'GET') {
        return send(res, 200, {
          ok: true,
          service: 'rentright-api',
          timestamp: new Date().toISOString(),
          updatedAt: db.updatedAt,
          counts: {
            properties: db.properties.length,
            users: db.users.length,
            visits: db.visits.length,
            inquiries: db.inquiries.length,
          },
        });
      }

      // --- META ---
      if (pathname === '/api/meta' && method === 'GET') {
        const cities = [...new Set([...DEFAULT_CITIES, ...db.properties.map((p) => p.city)])].sort();
        return send(res, 200, {
          propertyTypes: [...PROPERTY_TYPES],
          furnishings: [...FURNISHINGS],
          amenities: [...AMENITIES],
          tenantPreferences: [...TENANT_PREFERENCES],
          visitSlots: [...VISIT_SLOTS],
          cities,
        });
      }

      // --- BOOTSTRAP (single round-trip for initial frontend sync) ---
      if (pathname === '/api/bootstrap' && method === 'GET') {
        return send(res, 200, {
          properties: db.properties,
          users: db.users.map(sanitizeUser),
          visits: db.visits,
          inquiries: db.inquiries,
          updatedAt: db.updatedAt,
        });
      }

      // --- LOCAL AUTH FALLBACK ---
      if (parts[1] === 'auth') {
        if (parts[2] === 'signup' && method === 'POST') {
          const body = await readJson(req);
          const name = String(body.name ?? '').trim();
          const email = String(body.email ?? '').trim().toLowerCase();
          const phone = String(body.phone ?? '').trim();
          const password = String(body.password ?? '');
          const role: Role = body.role === 'admin' ? 'admin' : 'user';

          if (name.length < 2) return send(res, 400, { error: 'Enter your full name.' });
          if (!/^\S+@\S+\.\S+$/.test(email)) return send(res, 400, { error: 'Enter a valid email address.' });
          if (password.length < 6) return send(res, 400, { error: 'Use at least 6 characters for the password.' });

          if (db.credentials[email]) {
            return send(res, 409, { error: 'An account with this email already exists. Log in instead.' });
          }

          let user = db.users.find((u) => u.email.toLowerCase() === email);
          if (!user) {
            user = {
              id: makeId('u'),
              name,
              email,
              phone,
              role,
              status: 'active',
              favourites: [],
              createdAt: new Date().toISOString(),
            };
            db.users.push(user);
          } else {
            user.name = name;
            user.phone = phone;
            user.role = role;
          }

          const { salt, hash } = hashPassword(password);
          db.credentials[email] = { userId: user.id, salt, hash };
          saveDb(db);
          return send(res, 201, { user: sanitizeUser(user) });
        }

        if (parts[2] === 'login' && method === 'POST') {
          const body = await readJson(req);
          const email = String(body.email ?? '').trim().toLowerCase();
          const password = String(body.password ?? '');
          const expectedRole = body.expectedRole === 'admin' || body.expectedRole === 'user' ? body.expectedRole : undefined;

          const cred = db.credentials[email];
          if (!cred || !verifyPassword(password, cred)) {
            return send(res, 401, { code: 'invalid', error: 'That email and password don’t match an account.' });
          }

          const user = db.users.find((u) => u.id === cred.userId || u.email.toLowerCase() === email);
          if (!user) return send(res, 404, { code: 'invalid', error: 'Account not found.' });
          if (user.status === 'suspended') {
            return send(res, 403, { code: 'other', error: 'This account is suspended. Contact support@rentright.in.' });
          }
          if (expectedRole && user.role !== expectedRole) {
            return send(res, 403, {
              code: 'wrong_role',
              error: expectedRole === 'admin'
                ? 'This account is registered as a Renter, not an Admin. Switch to Renter login or create an Admin account.'
                : 'This account is registered as an Admin. Switch to Admin login to access the admin dashboard.',
            });
          }

          return send(res, 200, { user: sanitizeUser(user) });
        }
      }

      // --- PROPERTIES ---
      if (parts[1] === 'properties') {
        const id = parts[2];
        const sub = parts[3];

        // GET /api/properties
        if (!id && method === 'GET') {
          let list = [...db.properties];
          const q = (params.get('q') ?? '').trim().toLowerCase();
          const city = (params.get('city') ?? '').trim();
          const types = (params.get('type') ?? '').split(',').map((s) => s.trim()).filter(Boolean);
          const furnishing = (params.get('furnishing') ?? '').split(',').map((s) => s.trim()).filter(Boolean);
          const amenities = (params.get('amenities') ?? '').split(',').map((s) => s.trim()).filter(Boolean);
          const tenantPref = (params.get('tenantPreference') ?? '').trim();
          const status = (params.get('status') ?? '').trim();
          const ownerEmail = (params.get('ownerEmail') ?? '').trim().toLowerCase();
          const minRent = params.get('minRent') ? Number(params.get('minRent')) : null;
          const maxRent = params.get('maxRent') ? Number(params.get('maxRent')) : null;
          const readyNow = params.get('readyNow') === 'true';
          const today = new Date().toISOString().slice(0, 10);

          if (q) {
            list = list.filter((p) =>
              `${p.title} ${p.locality} ${p.city} ${p.address} ${p.ownerName} ${p.type}`.toLowerCase().includes(q),
            );
          }
          if (city) list = list.filter((p) => p.city.toLowerCase() === city.toLowerCase());
          if (types.length) list = list.filter((p) => types.includes(p.type));
          if (furnishing.length) list = list.filter((p) => furnishing.includes(p.furnishing));
          if (amenities.length) list = list.filter((p) => amenities.every((a) => p.amenities.includes(a as Property['amenities'][number])));
          if (tenantPref) list = list.filter((p) => p.tenantPreference === tenantPref || p.tenantPreference === 'Anyone');
          if (status) list = list.filter((p) => p.status === status);
          if (ownerEmail) list = list.filter((p) => (p.ownerEmail ?? '').toLowerCase() === ownerEmail);
          if (minRent !== null && Number.isFinite(minRent)) list = list.filter((p) => p.rent >= minRent);
          if (maxRent !== null && Number.isFinite(maxRent)) list = list.filter((p) => p.rent <= maxRent);
          if (readyNow) list = list.filter((p) => p.status === 'available' && p.availableFrom <= today);

          const sort = params.get('sort') ?? 'newest';
          if (sort === 'rent_asc') list.sort((a, b) => a.rent - b.rent);
          else if (sort === 'rent_desc') list.sort((a, b) => b.rent - a.rent);
          else if (sort === 'area_desc') list.sort((a, b) => b.areaSqft - a.areaSqft);
          else list.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

          const page = params.get('page') ? Math.max(1, Number(params.get('page'))) : 1;
          const limit = params.get('limit') ? Math.max(1, Number(params.get('limit'))) : 0;
          const total = list.length;
          const data = limit > 0 ? list.slice((page - 1) * limit, page * limit) : list;

          return send(res, 200, { data, total, page, limit: limit || total });
        }

        // POST /api/properties
        if (!id && method === 'POST') {
          const body = await readJson(req);
          const error = validatePropertyInput(body, false);
          if (error) return send(res, 400, { error });

          const now = new Date().toISOString();
          const property: Property = {
            id: typeof body.id === 'string' && body.id.trim() ? body.id.trim() : makeId('p'),
            title: String(body.title).trim(),
            type: (PROPERTY_TYPES.includes(body.type as Property['type']) ? body.type : '2BHK') as Property['type'],
            city: String(body.city).trim(),
            locality: String(body.locality).trim(),
            address: String(body.address ?? '').trim() || `${String(body.locality).trim()}, ${String(body.city).trim()}`,
            ...(typeof body.latitude === 'number' && Number.isFinite(body.latitude) ? { latitude: body.latitude } : {}),
            ...(typeof body.longitude === 'number' && Number.isFinite(body.longitude) ? { longitude: body.longitude } : {}),
            rent: Number(body.rent),
            deposit: Number(body.deposit ?? 0),
            areaSqft: Number(body.areaSqft),
            bathrooms: Math.max(1, Number(body.bathrooms ?? 1)),
            floor: String(body.floor ?? '').trim() || 'Ground floor',
            furnishing: (FURNISHINGS.includes(body.furnishing as Property['furnishing']) ? body.furnishing : 'Semi-furnished') as Property['furnishing'],
            amenities: Array.isArray(body.amenities)
              ? body.amenities.filter((a): a is Property['amenities'][number] => AMENITIES.includes(a as Property['amenities'][number]))
              : [],
            tenantPreference: (TENANT_PREFERENCES.includes(body.tenantPreference as Property['tenantPreference']) ? body.tenantPreference : 'Anyone') as Property['tenantPreference'],
            images: (body.images as unknown[]).map(String).filter(Boolean),
            description: String(body.description).trim(),
            availableFrom: typeof body.availableFrom === 'string' && body.availableFrom ? body.availableFrom : now.slice(0, 10),
            status: (LISTING_STATUSES.includes(body.status as ListingStatus) ? body.status : 'available') as ListingStatus,
            ownerName: String(body.ownerName).trim(),
            ...(typeof body.ownerEmail === 'string' && body.ownerEmail.trim()
              ? { ownerEmail: body.ownerEmail.trim().toLowerCase() }
              : {}),
            createdAt: now,
            updatedAt: now,
          };

          db.properties.unshift(property);
          saveDb(db);
          return send(res, 201, { data: property });
        }

        // GET /api/properties/:id/visits
        if (id && sub === 'visits' && method === 'GET') {
          const exists = db.properties.some((p) => p.id === id);
          if (!exists) return send(res, 404, { error: 'Property not found.' });
          const visits = db.visits.filter((v) => v.propertyId === id).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
          return send(res, 200, { data: visits, total: visits.length });
        }

        // GET /api/properties/:id
        if (id && !sub && method === 'GET') {
          const property = db.properties.find((p) => p.id === id);
          if (!property) return send(res, 404, { error: 'Property not found.' });
          return send(res, 200, { data: property });
        }

        // PATCH /api/properties/:id
        if (id && !sub && (method === 'PATCH' || method === 'PUT')) {
          const idx = db.properties.findIndex((p) => p.id === id);
          if (idx === -1) return send(res, 404, { error: 'Property not found.' });
          const body = await readJson(req);
          const error = validatePropertyInput(body, true);
          if (error) return send(res, 400, { error });

          const current = db.properties[idx];
          const updated: Property = {
            ...current,
            ...(typeof body.title === 'string' ? { title: body.title.trim() } : {}),
            ...(PROPERTY_TYPES.includes(body.type as Property['type']) ? { type: body.type as Property['type'] } : {}),
            ...(typeof body.city === 'string' ? { city: body.city.trim() } : {}),
            ...(typeof body.locality === 'string' ? { locality: body.locality.trim() } : {}),
            ...(typeof body.address === 'string' ? { address: body.address.trim() } : {}),
            ...(typeof body.latitude === 'number' && Number.isFinite(body.latitude) ? { latitude: body.latitude } : {}),
            ...(typeof body.longitude === 'number' && Number.isFinite(body.longitude) ? { longitude: body.longitude } : {}),
            ...(typeof body.rent === 'number' ? { rent: body.rent } : {}),
            ...(typeof body.deposit === 'number' ? { deposit: body.deposit } : {}),
            ...(typeof body.areaSqft === 'number' ? { areaSqft: body.areaSqft } : {}),
            ...(typeof body.bathrooms === 'number' ? { bathrooms: Math.max(1, body.bathrooms) } : {}),
            ...(typeof body.floor === 'string' ? { floor: body.floor.trim() } : {}),
            ...(FURNISHINGS.includes(body.furnishing as Property['furnishing']) ? { furnishing: body.furnishing as Property['furnishing'] } : {}),
            ...(Array.isArray(body.amenities)
              ? { amenities: body.amenities.filter((a): a is Property['amenities'][number] => AMENITIES.includes(a as Property['amenities'][number])) }
              : {}),
            ...(TENANT_PREFERENCES.includes(body.tenantPreference as Property['tenantPreference'])
              ? { tenantPreference: body.tenantPreference as Property['tenantPreference'] }
              : {}),
            ...(Array.isArray(body.images) ? { images: body.images.map(String).filter(Boolean) } : {}),
            ...(typeof body.description === 'string' ? { description: body.description.trim() } : {}),
            ...(typeof body.availableFrom === 'string' ? { availableFrom: body.availableFrom } : {}),
            ...(LISTING_STATUSES.includes(body.status as ListingStatus) ? { status: body.status as ListingStatus } : {}),
            ...(typeof body.ownerName === 'string' ? { ownerName: body.ownerName.trim() } : {}),
            ...(typeof body.ownerEmail === 'string' ? { ownerEmail: body.ownerEmail.trim().toLowerCase() } : {}),
            updatedAt: new Date().toISOString(),
          };
          db.properties[idx] = updated;
          saveDb(db);
          return send(res, 200, { data: updated });
        }

        // DELETE /api/properties/:id
        if (id && !sub && method === 'DELETE') {
          const idx = db.properties.findIndex((p) => p.id === id);
          if (idx === -1) return send(res, 404, { error: 'Property not found.' });
          const [removed] = db.properties.splice(idx, 1);
          db.visits = db.visits.filter((v) => v.propertyId !== id);
          db.inquiries = db.inquiries.filter((q) => q.propertyId !== id);
          db.users = db.users.map((u) => ({ ...u, favourites: u.favourites.filter((f) => f !== id) }));
          saveDb(db);
          return send(res, 200, { ok: true, deletedId: removed.id });
        }
      }

      // --- USERS & FAVOURITES ---
      if (parts[1] === 'users') {
        const id = parts[2];
        const sub = parts[3];
        const sub2 = parts[4];

        // GET /api/users
        if (!id && method === 'GET') {
          let list = db.users.map(sanitizeUser);
          const q = (params.get('q') ?? '').trim().toLowerCase();
          const role = (params.get('role') ?? '').trim();
          const status = (params.get('status') ?? '').trim();
          if (q) list = list.filter((u) => `${u.name} ${u.email} ${u.phone}`.toLowerCase().includes(q));
          if (role) list = list.filter((u) => u.role === role);
          if (status) list = list.filter((u) => u.status === status);
          list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
          return send(res, 200, { data: list, total: list.length });
        }

        // POST /api/users
        if (!id && method === 'POST') {
          const body = await readJson(req);
          const email = String(body.email ?? '').trim().toLowerCase();
          if (!email || !/^\S+@\S+\.\S+$/.test(email)) return send(res, 400, { error: 'Valid email is required.' });
          const name = String(body.name ?? '').trim();
          if (name.length < 2) return send(res, 400, { error: 'Name must be at least 2 characters.' });

          const existing = db.users.find((u) => u.email.toLowerCase() === email);
          if (existing) return send(res, 200, { data: sanitizeUser(existing), existed: true });

          const user: User = {
            id: typeof body.id === 'string' && body.id.trim() ? body.id.trim() : makeId('u'),
            name,
            email,
            phone: String(body.phone ?? '').trim(),
            role: body.role === 'admin' ? 'admin' : 'user',
            status: body.status === 'suspended' ? 'suspended' : 'active',
            favourites: Array.isArray(body.favourites) ? body.favourites.map(String) : [],
            createdAt: new Date().toISOString(),
          };
          db.users.push(user);
          saveDb(db);
          return send(res, 201, { data: sanitizeUser(user) });
        }

        // GET /api/users/:id/favourites
        if (id && sub === 'favourites' && !sub2 && method === 'GET') {
          const user = db.users.find((u) => u.id === id);
          if (!user) return send(res, 404, { error: 'User not found.' });
          const saved = db.properties.filter((p) => user.favourites.includes(p.id) && p.status !== 'hidden');
          return send(res, 200, { data: saved, ids: user.favourites });
        }

        // POST /api/users/:id/favourites/toggle
        if (id && sub === 'favourites' && sub2 === 'toggle' && method === 'POST') {
          const user = db.users.find((u) => u.id === id);
          if (!user) return send(res, 404, { error: 'User not found.' });
          const body = await readJson(req);
          const propertyId = String(body.propertyId ?? '').trim();
          if (!propertyId) return send(res, 400, { error: 'propertyId is required.' });
          const exists = user.favourites.includes(propertyId);
          user.favourites = exists
            ? user.favourites.filter((f) => f !== propertyId)
            : [...user.favourites, propertyId];
          saveDb(db);
          return send(res, 200, { saved: !exists, favourites: user.favourites });
        }

        // GET /api/users/:id
        if (id && !sub && method === 'GET') {
          const user = db.users.find((u) => u.id === id);
          if (!user) return send(res, 404, { error: 'User not found.' });
          return send(res, 200, { data: sanitizeUser(user) });
        }

        // PATCH /api/users/:id
        if (id && !sub && (method === 'PATCH' || method === 'PUT')) {
          const idx = db.users.findIndex((u) => u.id === id);
          if (idx === -1) return send(res, 404, { error: 'User not found.' });
          const body = await readJson(req);
          const current = db.users[idx];
          const updated: User = {
            ...current,
            ...(typeof body.name === 'string' && body.name.trim() ? { name: body.name.trim() } : {}),
            ...(typeof body.email === 'string' && body.email.trim() ? { email: body.email.trim().toLowerCase() } : {}),
            ...(typeof body.phone === 'string' ? { phone: body.phone.trim() } : {}),
            ...(body.role === 'admin' || body.role === 'user' ? { role: body.role as Role } : {}),
            ...(body.status === 'active' || body.status === 'suspended' ? { status: body.status } : {}),
            ...(Array.isArray(body.favourites) ? { favourites: body.favourites.map(String) } : {}),
          };
          db.users[idx] = sanitizeUser(updated);
          saveDb(db);
          return send(res, 200, { data: db.users[idx] });
        }

        // DELETE /api/users/:id
        if (id && !sub && method === 'DELETE') {
          const idx = db.users.findIndex((u) => u.id === id);
          if (idx === -1) return send(res, 404, { error: 'User not found.' });
          const [removed] = db.users.splice(idx, 1);
          db.visits = db.visits.filter((v) => v.userId !== id);
          saveDb(db);
          return send(res, 200, { ok: true, deletedId: removed.id });
        }
      }

      // --- VISITS ---
      if (parts[1] === 'visits') {
        const id = parts[2];

        // GET /api/visits
        if (!id && method === 'GET') {
          let list = [...db.visits];
          const status = (params.get('status') ?? '').trim();
          const userId = (params.get('userId') ?? '').trim();
          const propertyId = (params.get('propertyId') ?? '').trim();
          if (status) list = list.filter((v) => v.status === status);
          if (userId) list = list.filter((v) => v.userId === userId);
          if (propertyId) list = list.filter((v) => v.propertyId === propertyId);
          list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
          return send(res, 200, { data: list, total: list.length });
        }

        // POST /api/visits
        if (!id && method === 'POST') {
          const body = await readJson(req);
          const propertyId = String(body.propertyId ?? '').trim();
          const userId = String(body.userId ?? '').trim();
          const date = String(body.date ?? '').trim();
          const slot = String(body.slot ?? '').trim();
          if (!propertyId || !userId || !date || !slot) {
            return send(res, 400, { error: 'propertyId, userId, date, and slot are required.' });
          }
          const prop = db.properties.find((p) => p.id === propertyId);
          if (!prop) return send(res, 404, { error: 'Property not found.' });
          const duplicate = db.visits.find(
            (v) => v.propertyId === propertyId && v.userId === userId && v.date === date && ['pending', 'confirmed'].includes(v.status),
          );
          if (duplicate) return send(res, 409, { error: 'You already have an active visit request for this property on that date.' });

          const visit: VisitRequest = {
            id: typeof body.id === 'string' && body.id.trim() ? body.id.trim() : makeId('v'),
            propertyId,
            userId,
            date,
            slot,
            note: String(body.note ?? '').trim().slice(0, 500),
            status: 'pending',
            createdAt: new Date().toISOString(),
          };
          db.visits.unshift(visit);
          saveDb(db);
          return send(res, 201, { data: visit });
        }

        // GET /api/visits/:id
        if (id && method === 'GET') {
          const visit = db.visits.find((v) => v.id === id);
          if (!visit) return send(res, 404, { error: 'Visit not found.' });
          return send(res, 200, { data: visit });
        }

        // PATCH /api/visits/:id
        if (id && (method === 'PATCH' || method === 'PUT')) {
          const idx = db.visits.findIndex((v) => v.id === id);
          if (idx === -1) return send(res, 404, { error: 'Visit not found.' });
          const body = await readJson(req);
          if ('status' in body && !VISIT_STATUSES.includes(body.status as VisitStatus)) {
            return send(res, 400, { error: `Invalid status. Allowed: ${VISIT_STATUSES.join(', ')}.` });
          }
          const current = db.visits[idx];
          const updated: VisitRequest = {
            ...current,
            ...(VISIT_STATUSES.includes(body.status as VisitStatus) ? { status: body.status as VisitStatus } : {}),
            ...(typeof body.adminNote === 'string' ? { adminNote: body.adminNote.trim() } : {}),
            ...(typeof body.date === 'string' ? { date: body.date } : {}),
            ...(typeof body.slot === 'string' ? { slot: body.slot } : {}),
          };
          db.visits[idx] = updated;
          saveDb(db);
          return send(res, 200, { data: updated });
        }

        // DELETE /api/visits/:id
        if (id && method === 'DELETE') {
          const idx = db.visits.findIndex((v) => v.id === id);
          if (idx === -1) return send(res, 404, { error: 'Visit not found.' });
          const [removed] = db.visits.splice(idx, 1);
          saveDb(db);
          return send(res, 200, { ok: true, deletedId: removed.id });
        }
      }

      // --- INQUIRIES ---
      if (parts[1] === 'inquiries') {
        const id = parts[2];

        // GET /api/inquiries
        if (!id && method === 'GET') {
          let list = [...db.inquiries];
          const status = (params.get('status') ?? '').trim();
          const propertyId = (params.get('propertyId') ?? '').trim();
          if (status) list = list.filter((q) => q.status === status);
          if (propertyId) list = list.filter((q) => q.propertyId === propertyId);
          list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
          return send(res, 200, { data: list, total: list.length });
        }

        // POST /api/inquiries
        if (!id && method === 'POST') {
          const body = await readJson(req);
          const propertyId = String(body.propertyId ?? '').trim();
          const name = String(body.name ?? '').trim();
          const email = String(body.email ?? '').trim().toLowerCase();
          const phone = String(body.phone ?? '').trim();
          const message = String(body.message ?? '').trim();
          if (!propertyId || !db.properties.some((p) => p.id === propertyId)) {
            return send(res, 400, { error: 'A valid propertyId is required.' });
          }
          if (name.length < 2) return send(res, 400, { error: 'Please enter your name.' });
          if (!/^\S+@\S+\.\S+$/.test(email)) return send(res, 400, { error: 'Please enter a valid email.' });
          if (message.length < 10) return send(res, 400, { error: 'Message must be at least 10 characters.' });

          const now = new Date().toISOString();
          const inquiry: Inquiry = {
            id: makeId('inq'),
            propertyId,
            ...(typeof body.userId === 'string' && body.userId.trim() ? { userId: body.userId.trim() } : {}),
            name,
            email,
            phone,
            message: message.slice(0, 1000),
            status: 'open',
            createdAt: now,
            updatedAt: now,
          };
          db.inquiries.unshift(inquiry);
          saveDb(db);
          return send(res, 201, { data: inquiry });
        }

        // GET /api/inquiries/:id
        if (id && method === 'GET') {
          const inquiry = db.inquiries.find((q) => q.id === id);
          if (!inquiry) return send(res, 404, { error: 'Inquiry not found.' });
          return send(res, 200, { data: inquiry });
        }

        // PATCH /api/inquiries/:id
        if (id && (method === 'PATCH' || method === 'PUT')) {
          const idx = db.inquiries.findIndex((q) => q.id === id);
          if (idx === -1) return send(res, 404, { error: 'Inquiry not found.' });
          const body = await readJson(req);
          if ('status' in body && !INQUIRY_STATUSES.includes(body.status as InquiryStatus)) {
            return send(res, 400, { error: `Invalid status. Allowed: ${INQUIRY_STATUSES.join(', ')}.` });
          }
          const current = db.inquiries[idx];
          const updated: Inquiry = {
            ...current,
            ...(INQUIRY_STATUSES.includes(body.status as InquiryStatus) ? { status: body.status as InquiryStatus } : {}),
            ...(typeof body.adminNote === 'string' ? { adminNote: body.adminNote.trim() } : {}),
            updatedAt: new Date().toISOString(),
          };
          db.inquiries[idx] = updated;
          saveDb(db);
          return send(res, 200, { data: updated });
        }

        // DELETE /api/inquiries/:id
        if (id && method === 'DELETE') {
          const idx = db.inquiries.findIndex((q) => q.id === id);
          if (idx === -1) return send(res, 404, { error: 'Inquiry not found.' });
          const [removed] = db.inquiries.splice(idx, 1);
          saveDb(db);
          return send(res, 200, { ok: true, deletedId: removed.id });
        }
      }

      // --- ADMIN ---
      if (parts[1] === 'admin') {
        if (parts[2] === 'stats' && method === 'GET') {
          return send(res, 200, { data: computeStats(db) });
        }

        if (parts[2] === 'mode' && method === 'POST') {
          const body = await readJson(req);
          const enabled = body.enabled === true;
          const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
          const name = typeof body.name === 'string' ? body.name.trim() : '';
          if (enabled && email) {
            const existing = db.users.find((u) => u.email.toLowerCase() === email);
            if (!existing) {
              db.users.push({
                id: typeof body.userId === 'string' && body.userId ? body.userId : makeId('u'),
                name: name || email.split('@')[0],
                email,
                phone: typeof body.phone === 'string' ? body.phone.trim() : '',
                role: 'admin',
                status: 'active',
                favourites: [],
                createdAt: new Date().toISOString(),
              });
              saveDb(db);
            }
          }
          return send(res, 200, { ok: true, adminMode: enabled });
        }

        if (parts[2] === 'reset' && method === 'POST') {
          db = cloneSeed();
          saveDb(db);
          return send(res, 200, {
            ok: true,
            properties: db.properties,
            users: db.users.map(sanitizeUser),
            visits: db.visits,
            inquiries: db.inquiries,
          });
        }
      }

      return send(res, 404, { error: `API route not found: ${method} ${pathname}` });
    } catch (err) {
      return send(res, 500, { error: (err as Error).message || 'Internal API error' });
    }
  };

  return {
    name: 'rentright-api',
    configureServer: (server) => {
      server.middlewares.use(handler);
    },
    configurePreviewServer: (server) => {
      server.middlewares.use(handler);
    },
  };
}
