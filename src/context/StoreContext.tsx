import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Inquiry, InquiryStatus, Property, User, VisitRequest, VisitStatus } from '../types';
import { SEED_INQUIRIES, SEED_PROPERTIES, SEED_USERS, SEED_VISITS } from '../data/seed';
import { clearAll, load, save } from '../lib/storage';
import { uid } from '../lib/format';
import { api } from '../lib/api';
import { useToast } from './ToastContext';

export type PropertyInput = Omit<Property, 'id' | 'createdAt' | 'updatedAt'>;
export type InquiryInput = Pick<Inquiry, 'propertyId' | 'name' | 'email' | 'phone' | 'message'> & { userId?: string };

interface StoreApi {
  properties: Property[];
  users: User[];
  visits: VisitRequest[];
  inquiries: Inquiry[];
  apiConnected: boolean;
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
  const [apiConnected, setApiConnected] = useState(false);
  const { notify } = useToast();

  const refreshFromApi = useMemo(() => async () => {
    try {
      const data = await api.bootstrap();
      if (!Array.isArray(data.properties) || !Array.isArray(data.users) || !Array.isArray(data.visits) || !Array.isArray(data.inquiries)) {
        throw new Error('Invalid bootstrap payload');
      }
      setProperties(data.properties);
      setUsers(data.users);
      setVisits(data.visits);
      setInquiries(data.inquiries);
      setApiConnected(true);
    } catch {
      setApiConnected(false);
    }
  }, [setProperties, setUsers, setVisits, setInquiries]);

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
    return {
      properties,
      users,
      visits,
      inquiries,
      apiConnected,
      getProperty: (id) => properties.find((p) => p.id === id),

      addProperty: (input) => {
        const id = uid('p');
        const p: Property = { ...input, id, createdAt: now(), updatedAt: now() };
        setProperties((list) => [p, ...list]);
        void api.properties.create({ ...input, id })
          .then(({ data }) => {
            setApiConnected(true);
            setProperties((list) => list.map((item) => (item.id === id ? data : item)));
          })
          .catch((err: Error) => {
            notify(`Saved locally; API sync failed: ${err.message}`, 'error');
          });
        return p;
      },

      updateProperty: (id, patch) => {
        setProperties((list) => list.map((p) => (p.id === id ? { ...p, ...patch, updatedAt: now() } : p)));
        void api.properties.update(id, patch)
          .then(({ data }) => {
            setApiConnected(true);
            setProperties((list) => list.map((p) => (p.id === id ? data : p)));
          })
          .catch((err: Error) => {
            notify(`Updated locally; API sync failed: ${err.message}`, 'error');
          });
      },

      deleteProperty: (id) => {
        setProperties((list) => list.filter((p) => p.id !== id));
        setVisits((list) => list.filter((v) => v.propertyId !== id));
        setInquiries((list) => list.filter((q) => q.propertyId !== id));
        setUsers((list) => list.map((u) => ({ ...u, favourites: u.favourites.filter((f) => f !== id) })));
        void api.properties.delete(id).catch((err: Error) => {
          notify(`Removed locally; API sync failed: ${err.message}`, 'error');
        });
      },

      addUser: (input) => {
        const tempId = uid('u-');
        const user: User = { ...input, id: tempId, createdAt: now() };
        setUsers((list) => [...list, user]);
        void api.users.create(input)
          .then(({ data }) => {
            setApiConnected(true);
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
        const tempId = uid('v');
        const visit: VisitRequest = { ...v, id: tempId, status: 'pending', createdAt: now() };
        setVisits((list) => [visit, ...list]);
        void api.visits.create(v)
          .then(({ data }) => {
            setApiConnected(true);
            setVisits((list) => list.map((item) => (item.id === tempId ? data : item)));
          })
          .catch((err: Error) => {
            notify(`Requested locally; API note: ${err.message}`, 'error');
          });
        return visit;
      },

      setVisitStatus: (id, status, adminNote) => {
        setVisits((list) => list.map((v) => (v.id === id ? { ...v, status, adminNote: adminNote ?? v.adminNote } : v)));
        void api.visits.update(id, { status, ...(adminNote !== undefined ? { adminNote } : {}) }).catch(() => { /* keep local */ });
      },

      addInquiry: (input) => {
        const tempId = uid('inq');
        const inq: Inquiry = {
          ...input,
          id: tempId,
          status: 'open',
          createdAt: now(),
          updatedAt: now(),
        };
        setInquiries((list) => [inq, ...list]);
        void api.inquiries.create(input)
          .then(({ data }) => {
            setApiConnected(true);
            setInquiries((list) => list.map((item) => (item.id === tempId ? data : item)));
          })
          .catch((err: Error) => {
            notify(`Inquiry saved locally; API sync failed: ${err.message}`, 'error');
          });
        return inq;
      },

      setInquiryStatus: (id, status, adminNote) => {
        setInquiries((list) =>
          list.map((q) => (q.id === id ? { ...q, status, adminNote: adminNote ?? q.adminNote, updatedAt: now() } : q)),
        );
        void api.inquiries.update(id, { status, ...(adminNote !== undefined ? { adminNote } : {}) }).catch(() => { /* keep local */ });
      },

      deleteInquiry: (id) => {
        setInquiries((list) => list.filter((q) => q.id !== id));
        void api.inquiries.delete(id).catch(() => { /* keep local */ });
      },

      refreshFromApi,

      resetDemo: () => {
        clearAll();
        setProperties(SEED_PROPERTIES);
        setUsers(SEED_USERS);
        setVisits(SEED_VISITS);
        setInquiries(SEED_INQUIRIES);
        void api.admin.reset()
          .then((data) => {
            setApiConnected(true);
            setProperties(data.properties);
            setUsers(data.users);
            setVisits(data.visits);
            setInquiries(data.inquiries);
          })
          .catch(() => { /* local reset already applied */ });
      },
    };
  }, [properties, users, visits, inquiries, apiConnected, setProperties, setUsers, setVisits, setInquiries, refreshFromApi, notify]);

  return <StoreCtx.Provider value={apiMethods}>{children}</StoreCtx.Provider>;
}

export function useStore() {
  const ctx = useContext(StoreCtx);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
