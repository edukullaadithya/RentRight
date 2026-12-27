import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Inquiry, InquiryStatus, Property, User, VisitRequest, VisitStatus } from '../types';
import { SEED_INQUIRIES, SEED_PROPERTIES, SEED_USERS, SEED_VISITS } from '../data/seed';
import { clearAll, load, save } from '../lib/storage';
import { uid } from '../lib/format';
import { api } from '../lib/api';
import { supabaseDb } from '../lib/supabaseDb';
import { useToast } from './ToastContext';

export type PropertyInput = Omit<Property, 'id' | 'createdAt' | 'updatedAt'>;
export type InquiryInput = Pick<Inquiry, 'propertyId' | 'name' | 'email' | 'phone' | 'message'> & { userId?: string };
export type DbBackend = 'supabase' | 'api' | 'local';

interface StoreApi {
  properties: Property[];
  users: User[];
  visits: VisitRequest[];
  inquiries: Inquiry[];
  apiConnected: boolean;
  dbBackend: DbBackend;
  getProperty: (id: string) => Property | undefined;
  addProperty: (input: PropertyInput) => Property;
  updateProperty: (id: string, patch: Partial<PropertyInput>) => void;
  deleteProperty: (id: string) => void;
  addUser: (user: Omit<User, 'id' | 'createdAt'>) => User;
  updateUser: (id: string, patch: Partial<User>) => void;
  deleteUser: (id: string) => void;
  requestVisit: (v: Pick<VisitRequest, 'propertyId' | 'userId' | 'date' | 'slot' | 'note'>) => VisitRequest;
  setVisitStatus: (id: string, status: VisitStatus, adminNote?: string) => void;
  addInquiry: (input: InquiryInput) => Inquiry;
  setInquiryStatus: (id: string, status: InquiryStatus, adminNote?: string) => void;
  deleteInquiry: (id: string) => void;
  refreshFromApi: () => Promise<void>;
  /** Listings saved only in this browser (before the database was connected). */
  unsyncedProperties: Property[];
  uploadUnsynced: () => Promise<{ uploaded: number; failed: number; error?: string }>;
  discardUnsynced: () => void;
  resetDemo: () => void;
}

const StoreCtx = createContext<StoreApi | null>(null);

function usePersisted<T>(key: string, seed: T) {
  const [value, setValue] = useState<T>(() => load(key, seed));
  const { notify } = useToast();
  const warned = useRef(false);
  useEffect(() => {
    if (!save(key, value) && !warned.current) {
      warned.current = true;
      notify('Browser storage is full, so recent changes won’t survive a reload. Remove some uploaded photos.', 'error');
    }
  }, [key, value, notify]);
  return [value, setValue] as const;
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [properties, setProperties] = usePersisted<Property[]>('properties', SEED_PROPERTIES);
  const [users, setUsers] = usePersisted<User[]>('users', SEED_USERS);
  const [visits, setVisits] = usePersisted<VisitRequest[]>('visits', SEED_VISITS);
  const [inquiries, setInquiries] = usePersisted<Inquiry[]>('inquiries', SEED_INQUIRIES);
  const [unsyncedProperties, setUnsyncedProperties] = usePersisted<Property[]>('unsynced-properties', []);
  const [lastBackend, setLastBackend] = usePersisted<DbBackend>('last-backend', 'local');
  const [dbBackend, setDbBackend] = useState<DbBackend>('local');
  const { notify } = useToast();
  // Latest values for the async loader, which must not re-run on every change.
  const propertiesRef = useRef(properties);
  propertiesRef.current = properties;
  const lastBackendRef = useRef(lastBackend);
  lastBackendRef.current = lastBackend;

  const refreshFromApi = useMemo(() => async () => {
    // 1. Prefer Supabase Postgres when schema tables exist
    try {
      const remote = await supabaseDb.loadAll();
      if (remote) {
        // Listings created while the database was unreachable live only in this browser.
        // Keep them aside for upload instead of overwriting them with the database copy.
        if (lastBackendRef.current !== 'supabase') {
          const remoteIds = new Set(remote.properties.map((p) => p.id));
          const localOnly = propertiesRef.current.filter((p) => !remoteIds.has(p.id));
          if (localOnly.length) {
            setUnsyncedProperties((cur) => {
              const byId = new Map(cur.map((p) => [p.id, p]));
              localOnly.forEach((p) => byId.set(p.id, p));
              return [...byId.values()].filter((p) => !remoteIds.has(p.id));
            });
          }
        }
        setLastBackend('supabase');
        setProperties(remote.properties);
        setVisits(remote.visits);
        setInquiries(remote.inquiries);
        setDbBackend('supabase');
        return;
      }
    } catch {
      // fall through to local API
    }

    // 2. Otherwise try local Vite REST API (/api/bootstrap)
    try {
      const data = await api.bootstrap();
      if (!Array.isArray(data.properties) || !Array.isArray(data.users) || !Array.isArray(data.visits) || !Array.isArray(data.inquiries)) {
        throw new Error('Invalid bootstrap payload');
      }
      setProperties(data.properties);
      setUsers(data.users);
      setVisits(data.visits);
      setInquiries(data.inquiries);
      setDbBackend('api');
    } catch {
      setDbBackend('local');
    }
  }, [setProperties, setUsers, setVisits, setInquiries, setUnsyncedProperties, setLastBackend]);

  const uploadUnsynced = useMemo(() => async () => {
    let uploaded = 0;
    let failed = 0;
    let error: string | undefined;
    const remaining: Property[] = [];
    for (const p of unsyncedProperties) {
      try {
        const saved = await supabaseDb.createProperty(p);
        uploaded += 1;
        setProperties((list) => [saved, ...list.filter((item) => item.id !== saved.id)]);
      } catch (err) {
        failed += 1;
        error = (err as Error).message;
        remaining.push(p);
      }
    }
    setUnsyncedProperties(remaining);
    return { uploaded, failed, error };
  }, [unsyncedProperties, setProperties, setUnsyncedProperties]);


  useEffect(() => {
    void refreshFromApi();
  }, [refreshFromApi]);

  useEffect(() => {
    if (users.some((user) => user.password !== undefined)) {
      setUsers((current) => current.map((user) => {
        const sanitized = { ...user };
        delete sanitized.password;
        return sanitized;
      }));
    }
  }, [users, setUsers]);

  const apiMethods = useMemo<StoreApi>(() => {
    const now = () => new Date().toISOString();
    const apiConnected = dbBackend !== 'local';

    return {
      properties,
      users,
      visits,
      inquiries,
      apiConnected,
      dbBackend,
      getProperty: (id) => properties.find((p) => p.id === id),

      addProperty: (input) => {
        const id = uid('p');
        const p: Property = { ...input, id, createdAt: now(), updatedAt: now() };
        setProperties((list) => [p, ...list]);
        if (dbBackend === 'supabase') {
          void supabaseDb.createProperty(p)
            .then((saved) => setProperties((list) => list.map((item) => (item.id === id ? saved : item))))
            .catch((err: Error) => notify(`Supabase error: ${err.message}`, 'error'));
        } else {
          void api.properties.create({ ...input, id })
            .then(({ data }) => {
              setDbBackend('api');
              setProperties((list) => list.map((item) => (item.id === id ? data : item)));
            })
            .catch((err: Error) => {
              if (dbBackend === 'api') notify(`Saved locally; API sync failed: ${err.message}`, 'error');
            });
        }
        return p;
      },

      updateProperty: (id, patch) => {
        setProperties((list) => list.map((p) => (p.id === id ? { ...p, ...patch, updatedAt: now() } : p)));
        if (dbBackend === 'supabase') {
          void supabaseDb.updateProperty(id, patch)
            .then((saved) => setProperties((list) => list.map((p) => (p.id === id ? saved : p))))
            .catch((err: Error) => notify(`Supabase error: ${err.message}`, 'error'));
        } else {
          void api.properties.update(id, patch)
            .then(({ data }) => {
              setDbBackend('api');
              setProperties((list) => list.map((p) => (p.id === id ? data : p)));
            })
            .catch((err: Error) => {
              if (dbBackend === 'api') notify(`Updated locally; API sync failed: ${err.message}`, 'error');
            });
        }
      },

      deleteProperty: (id) => {
        setProperties((list) => list.filter((p) => p.id !== id));
        setVisits((list) => list.filter((v) => v.propertyId !== id));
        setInquiries((list) => list.filter((q) => q.propertyId !== id));
        setUsers((list) => list.map((u) => ({ ...u, favourites: u.favourites.filter((f) => f !== id) })));
        if (dbBackend === 'supabase') {
          void supabaseDb.deleteProperty(id).catch((err: Error) => notify(`Supabase error: ${err.message}`, 'error'));
        } else {
          void api.properties.delete(id).catch((err: Error) => {
            if (dbBackend === 'api') notify(`Removed locally; API sync failed: ${err.message}`, 'error');
          });
        }
      },

      addUser: (input) => {
        const tempId = uid('u-');
        const user: User = { ...input, id: tempId, createdAt: now() };
        setUsers((list) => [...list, user]);
        void api.users.create(input)
          .then(({ data }) => {
            setUsers((list) => list.map((u) => (u.id === tempId ? data : u)));
          })
          .catch(() => { /* keep local fallback */ });
        return user;
      },

      updateUser: (id, patch) => {
        setUsers((list) => list.map((u) => (u.id === id ? { ...u, ...patch } : u)));
        void api.users.update(id, patch).catch(() => { /* keep local fallback */ });
      },

      deleteUser: (id) => {
        setUsers((list) => list.filter((u) => u.id !== id));
        setVisits((list) => list.filter((v) => v.userId !== id));
        void api.users.delete(id).catch(() => { /* keep local fallback */ });
      },

      requestVisit: (v) => {
        const id = uid('v');
        const visit: VisitRequest = { ...v, id, status: 'pending', createdAt: now() };
        setVisits((list) => [visit, ...list]);
        if (dbBackend === 'supabase') {
          void supabaseDb.createVisit(visit)
            .then((saved) => setVisits((list) => list.map((item) => (item.id === id ? saved : item))))
            .catch((err: Error) => notify(`Supabase error: ${err.message}`, 'error'));
        } else {
          void api.visits.create(v)
            .then(({ data }) => {
              setDbBackend('api');
              setVisits((list) => list.map((item) => (item.id === id ? data : item)));
            })
            .catch((err: Error) => {
              if (dbBackend === 'api') notify(`Requested locally; API note: ${err.message}`, 'error');
            });
        }
        return visit;
      },

      setVisitStatus: (id, status, adminNote) => {
        setVisits((list) => list.map((v) => (v.id === id ? { ...v, status, adminNote: adminNote ?? v.adminNote } : v)));
        if (dbBackend === 'supabase') {
          void supabaseDb.updateVisitStatus(id, status, adminNote)
            .catch((err: Error) => notify(`Supabase error: ${err.message}`, 'error'));
        } else {
          void api.visits.update(id, { status, ...(adminNote !== undefined ? { adminNote } : {}) }).catch(() => { /* keep local */ });
        }
      },

      addInquiry: (input) => {
        const id = uid('inq');
        const inq: Inquiry = {
          ...input,
          id,
          status: 'open',
          createdAt: now(),
          updatedAt: now(),
        };
        setInquiries((list) => [inq, ...list]);
        if (dbBackend === 'supabase') {
          void supabaseDb.createInquiry(inq)
            .then((saved) => setInquiries((list) => list.map((item) => (item.id === id ? saved : item))))
            .catch((err: Error) => notify(`Supabase error: ${err.message}`, 'error'));
        } else {
          void api.inquiries.create(input)
            .then(({ data }) => {
              setDbBackend('api');
              setInquiries((list) => list.map((item) => (item.id === id ? data : item)));
            })
            .catch((err: Error) => {
              if (dbBackend === 'api') notify(`Inquiry saved locally; API sync failed: ${err.message}`, 'error');
            });
        }
        return inq;
      },

      setInquiryStatus: (id, status, adminNote) => {
        setInquiries((list) =>
          list.map((q) => (q.id === id ? { ...q, status, adminNote: adminNote ?? q.adminNote, updatedAt: now() } : q)),
        );
        if (dbBackend === 'supabase') {
          void supabaseDb.updateInquiryStatus(id, status, adminNote)
            .catch((err: Error) => notify(`Supabase error: ${err.message}`, 'error'));
        } else {
          void api.inquiries.update(id, { status, ...(adminNote !== undefined ? { adminNote } : {}) }).catch(() => { /* keep local */ });
        }
      },

      deleteInquiry: (id) => {
        setInquiries((list) => list.filter((q) => q.id !== id));
        if (dbBackend === 'supabase') {
          void supabaseDb.deleteInquiry(id).catch((err: Error) => notify(`Supabase error: ${err.message}`, 'error'));
        } else {
          void api.inquiries.delete(id).catch(() => { /* keep local */ });
        }
      },

      refreshFromApi,
      unsyncedProperties,
      uploadUnsynced,
      discardUnsynced: () => setUnsyncedProperties([]),

      resetDemo: () => {
        clearAll();
        setProperties(SEED_PROPERTIES);
        setUsers(SEED_USERS);
        setVisits(SEED_VISITS);
        setInquiries(SEED_INQUIRIES);
        void api.admin.reset()
          .then((data) => {
            setDbBackend('api');
            setProperties(data.properties);
            setUsers(data.users);
            setVisits(data.visits);
            setInquiries(data.inquiries);
          })
          .catch(() => { /* local reset already applied */ });
      },
    };
  }, [properties, users, visits, inquiries, dbBackend, setProperties, setUsers, setVisits, setInquiries, refreshFromApi, notify, unsyncedProperties, uploadUnsynced, setUnsyncedProperties]);

  return <StoreCtx.Provider value={apiMethods}>{children}</StoreCtx.Provider>;
}

export function useStore() {
  const ctx = useContext(StoreCtx);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
