import type { Inquiry, Property, User, VisitRequest } from '../types';

export const daysFromNow = (n: number) => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export const SEED_PROPERTIES: Property[] = [];
export const SEED_USERS: User[] = [];
export const SEED_VISITS: VisitRequest[] = [];
export const SEED_INQUIRIES: Inquiry[] = [];
