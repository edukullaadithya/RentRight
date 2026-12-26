import type { ApiStats, Inquiry, InquiryStatus, Property, Role, User, VisitRequest, VisitStatus } from '../types';

export type PropertyPayload = Omit<Property, 'id' | 'createdAt' | 'updatedAt'> & { id?: string };

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  });
  const contentType = res.headers.get('content-type') ?? '';
  if (!contentType.includes('application/json')) {
    throw new Error(`Expected JSON from ${path}, got ${contentType || 'non-JSON'}`);
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as { error?: string }).error || `Request failed (${res.status})`);
  }
  return data as T;
}

function buildQuery(params: Record<string, string | number | boolean | undefined | null>) {
  const sp = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') sp.set(k, String(v));
  });
  const qs = sp.toString();
  return qs ? `?${qs}` : '';
}

export const api = {
  // Health & Metadata
  health: () =>
    request<{
      ok: boolean;
      service: string;
      timestamp: string;
      updatedAt: string;
      counts: { properties: number; users: number; visits: number; inquiries: number };
    }>('/api/health'),

  meta: () =>
    request<{
      propertyTypes: string[];
      furnishings: string[];
      amenities: string[];
      tenantPreferences: string[];
      visitSlots: string[];
      cities: string[];
    }>('/api/meta'),

  bootstrap: () =>
    request<{
      properties: Property[];
      users: User[];
      visits: VisitRequest[];
      inquiries: Inquiry[];
      updatedAt: string;
    }>('/api/bootstrap'),

  // Local auth fallback (used when Supabase email rate limit is reached)
  auth: {
    signup: (payload: { name: string; email: string; phone: string; password: string; role: Role }) =>
      request<{ user: User }>('/api/auth/signup', { method: 'POST', body: JSON.stringify(payload) }),
    login: (payload: { email: string; password: string; expectedRole?: Role }) =>
      request<{ user: User }>('/api/auth/login', { method: 'POST', body: JSON.stringify(payload) }),
  },

  // Properties
  properties: {
    list: (query?: {
      q?: string;
      city?: string;
      type?: string;
      furnishing?: string;
      amenities?: string;
      tenantPreference?: string;
      status?: string;
      ownerEmail?: string;
      minRent?: number;
      maxRent?: number;
      readyNow?: boolean;
      sort?: string;
      page?: number;
      limit?: number;
    }) => request<{ data: Property[]; total: number; page: number; limit: number }>(`/api/properties${buildQuery(query ?? {})}`),

    get: (id: string) => request<{ data: Property }>(`/api/properties/${encodeURIComponent(id)}`),

    create: (payload: PropertyPayload) =>
      request<{ data: Property }>('/api/properties', { method: 'POST', body: JSON.stringify(payload) }),

    update: (id: string, patch: Partial<PropertyPayload>) =>
      request<{ data: Property }>(`/api/properties/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(patch) }),

    delete: (id: string) =>
      request<{ ok: boolean; deletedId: string }>(`/api/properties/${encodeURIComponent(id)}`, { method: 'DELETE' }),

    visits: (id: string) =>
      request<{ data: VisitRequest[]; total: number }>(`/api/properties/${encodeURIComponent(id)}/visits`),
  },

  // Users & Favourites
  users: {
    list: (query?: { q?: string; role?: Role; status?: 'active' | 'suspended' }) =>
      request<{ data: User[]; total: number }>(`/api/users${buildQuery(query ?? {})}`),

    get: (id: string) => request<{ data: User }>(`/api/users/${encodeURIComponent(id)}`),

    create: (payload: Omit<User, 'id' | 'createdAt'> & { id?: string }) =>
      request<{ data: User; existed?: boolean }>('/api/users', { method: 'POST', body: JSON.stringify(payload) }),

    update: (id: string, patch: Partial<User>) =>
      request<{ data: User }>(`/api/users/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(patch) }),

    delete: (id: string) =>
      request<{ ok: boolean; deletedId: string }>(`/api/users/${encodeURIComponent(id)}`, { method: 'DELETE' }),

    favourites: (id: string) =>
      request<{ data: Property[]; ids: string[] }>(`/api/users/${encodeURIComponent(id)}/favourites`),

    toggleFavourite: (userId: string, propertyId: string) =>
      request<{ saved: boolean; favourites: string[] }>(`/api/users/${encodeURIComponent(userId)}/favourites/toggle`, {
        method: 'POST',
        body: JSON.stringify({ propertyId }),
      }),
  },

  // Visits
  visits: {
    list: (query?: { status?: VisitStatus; userId?: string; propertyId?: string }) =>
      request<{ data: VisitRequest[]; total: number }>(`/api/visits${buildQuery(query ?? {})}`),

    get: (id: string) => request<{ data: VisitRequest }>(`/api/visits/${encodeURIComponent(id)}`),

    create: (payload: Pick<VisitRequest, 'propertyId' | 'userId' | 'date' | 'slot' | 'note'>) =>
      request<{ data: VisitRequest }>('/api/visits', { method: 'POST', body: JSON.stringify(payload) }),

    update: (id: string, patch: Partial<Pick<VisitRequest, 'status' | 'adminNote' | 'date' | 'slot'>>) =>
      request<{ data: VisitRequest }>(`/api/visits/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(patch) }),

    delete: (id: string) =>
      request<{ ok: boolean; deletedId: string }>(`/api/visits/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  },

  // Inquiries
  inquiries: {
    list: (query?: { status?: InquiryStatus; propertyId?: string }) =>
      request<{ data: Inquiry[]; total: number }>(`/api/inquiries${buildQuery(query ?? {})}`),

    get: (id: string) => request<{ data: Inquiry }>(`/api/inquiries/${encodeURIComponent(id)}`),

    create: (payload: Pick<Inquiry, 'propertyId' | 'name' | 'email' | 'phone' | 'message'> & { userId?: string }) =>
      request<{ data: Inquiry }>('/api/inquiries', { method: 'POST', body: JSON.stringify(payload) }),

    update: (id: string, patch: Partial<Pick<Inquiry, 'status' | 'adminNote'>>) =>
      request<{ data: Inquiry }>(`/api/inquiries/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(patch) }),

    delete: (id: string) =>
      request<{ ok: boolean; deletedId: string }>(`/api/inquiries/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  },

  // Admin
  admin: {
    stats: () => request<{ data: ApiStats }>('/api/admin/stats'),

    setMode: (payload: { enabled: boolean; userId?: string; email?: string; name?: string; phone?: string }) =>
      request<{ ok: boolean; adminMode: boolean }>('/api/admin/mode', { method: 'POST', body: JSON.stringify(payload) }),

    reset: () =>
      request<{
        ok: boolean;
        properties: Property[];
        users: User[];
        visits: VisitRequest[];
        inquiries: Inquiry[];
      }>('/api/admin/reset', { method: 'POST' }),
  },
};
