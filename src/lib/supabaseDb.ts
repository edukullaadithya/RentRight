import { supabase } from './supabase';
import type { Amenity, Furnishing, Inquiry, InquiryStatus, ListingStatus, Property, PropertyType, TenantPreference, VisitRequest, VisitStatus } from '../types';

interface PropertyRow {
  id: string;
  title: string;
  type: PropertyType;
  city: string;
  locality: string;
  address: string;
  latitude: number | null;
  longitude: number | null;
  rent: number;
  deposit: number;
  area_sqft: number;
  bathrooms: number;
  floor: string;
  furnishing: Furnishing;
  amenities: Amenity[];
  tenant_preference: TenantPreference;
  images: string[];
  description: string;
  available_from: string;
  status: ListingStatus;
  owner_name: string;
  owner_email: string | null;
  created_at: string;
  updated_at: string;
}

interface VisitRow {
  id: string;
  property_id: string;
  user_id: string;
  date: string;
  slot: string;
  note: string;
  status: VisitStatus;
  admin_note: string | null;
  created_at: string;
}

interface InquiryRow {
  id: string;
  property_id: string;
  user_id: string | null;
  name: string;
  email: string;
  phone: string;
  message: string;
  status: InquiryStatus;
  admin_note: string | null;
  created_at: string;
  updated_at: string;
}

function toProperty(r: PropertyRow): Property {
  return {
    id: r.id,
    title: r.title,
    type: r.type,
    city: r.city,
    locality: r.locality,
    address: r.address,
    ...(typeof r.latitude === 'number' ? { latitude: r.latitude } : {}),
    ...(typeof r.longitude === 'number' ? { longitude: r.longitude } : {}),
    rent: r.rent,
    deposit: r.deposit,
    areaSqft: r.area_sqft,
    bathrooms: r.bathrooms,
    floor: r.floor,
    furnishing: r.furnishing,
    amenities: r.amenities ?? [],
    tenantPreference: r.tenant_preference,
    images: r.images ?? [],
    description: r.description,
    availableFrom: r.available_from,
    status: r.status,
    ownerName: r.owner_name,
    ...(r.owner_email ? { ownerEmail: r.owner_email } : {}),
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

function toPropertyRow(p: Partial<Property>): Partial<PropertyRow> {
  return {
    ...(p.id !== undefined ? { id: p.id } : {}),
    ...(p.title !== undefined ? { title: p.title } : {}),
    ...(p.type !== undefined ? { type: p.type } : {}),
    ...(p.city !== undefined ? { city: p.city } : {}),
    ...(p.locality !== undefined ? { locality: p.locality } : {}),
    ...(p.address !== undefined ? { address: p.address } : {}),
    ...(p.latitude !== undefined ? { latitude: p.latitude ?? null } : {}),
    ...(p.longitude !== undefined ? { longitude: p.longitude ?? null } : {}),
    ...(p.rent !== undefined ? { rent: p.rent } : {}),
    ...(p.deposit !== undefined ? { deposit: p.deposit } : {}),
    ...(p.areaSqft !== undefined ? { area_sqft: p.areaSqft } : {}),
    ...(p.bathrooms !== undefined ? { bathrooms: p.bathrooms } : {}),
    ...(p.floor !== undefined ? { floor: p.floor } : {}),
    ...(p.furnishing !== undefined ? { furnishing: p.furnishing } : {}),
    ...(p.amenities !== undefined ? { amenities: p.amenities } : {}),
    ...(p.tenantPreference !== undefined ? { tenant_preference: p.tenantPreference } : {}),
    ...(p.images !== undefined ? { images: p.images } : {}),
    ...(p.description !== undefined ? { description: p.description } : {}),
    ...(p.availableFrom !== undefined ? { available_from: p.availableFrom } : {}),
    ...(p.status !== undefined ? { status: p.status } : {}),
    ...(p.ownerName !== undefined ? { owner_name: p.ownerName } : {}),
    ...(p.ownerEmail !== undefined ? { owner_email: p.ownerEmail ?? null } : {}),
    ...(p.createdAt !== undefined ? { created_at: p.createdAt } : {}),
    ...(p.updatedAt !== undefined ? { updated_at: p.updatedAt } : {}),
  };
}

function toVisit(r: VisitRow): VisitRequest {
  return {
    id: r.id,
    propertyId: r.property_id,
    userId: r.user_id,
    date: r.date,
    slot: r.slot,
    note: r.note,
    status: r.status,
    ...(r.admin_note ? { adminNote: r.admin_note } : {}),
    createdAt: r.created_at,
  };
}

function toInquiry(r: InquiryRow): Inquiry {
  return {
    id: r.id,
    propertyId: r.property_id,
    ...(r.user_id ? { userId: r.user_id } : {}),
    name: r.name,
    email: r.email,
    phone: r.phone,
    message: r.message,
    status: r.status,
    ...(r.admin_note ? { adminNote: r.admin_note } : {}),
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

export const supabaseDb = {
  async loadAll(): Promise<{ properties: Property[]; visits: VisitRequest[]; inquiries: Inquiry[] } | null> {
    const propsRes = await supabase
      .from('properties')
      .select('*')
      .order('updated_at', { ascending: false });

    if (propsRes.error) {
      return null;
    }

    const [visitsRes, inquiriesRes] = await Promise.all([
      supabase.from('visits').select('*').order('created_at', { ascending: false }),
      supabase.from('inquiries').select('*').order('created_at', { ascending: false }),
    ]);

    return {
      properties: ((propsRes.data ?? []) as PropertyRow[]).map(toProperty),
      visits: visitsRes.error ? [] : ((visitsRes.data ?? []) as VisitRow[]).map(toVisit),
      inquiries: inquiriesRes.error ? [] : ((inquiriesRes.data ?? []) as InquiryRow[]).map(toInquiry),
    };
  },

  async createProperty(p: Property) {
    const { data, error } = await supabase
      .from('properties')
      .insert(toPropertyRow(p))
      .select('*')
      .single();
    if (error) throw new Error(error.message);
    return toProperty(data as PropertyRow);
  },

  async updateProperty(id: string, patch: Partial<Property>) {
    const { data, error } = await supabase
      .from('properties')
      .update(toPropertyRow({ ...patch, updatedAt: new Date().toISOString() }))
      .eq('id', id)
      .select('*')
      .single();
    if (error) throw new Error(error.message);
    return toProperty(data as PropertyRow);
  },

  async deleteProperty(id: string) {
    const { error } = await supabase.from('properties').delete().eq('id', id);
    if (error) throw new Error(error.message);
  },

  async createVisit(v: VisitRequest) {
    const { data, error } = await supabase
      .from('visits')
      .insert({
        id: v.id,
        property_id: v.propertyId,
        user_id: v.userId,
        date: v.date,
        slot: v.slot,
        note: v.note,
        status: v.status,
        created_at: v.createdAt,
      })
      .select('*')
      .single();
    if (error) throw new Error(error.message);
    return toVisit(data as VisitRow);
  },

  async updateVisitStatus(id: string, status: VisitStatus, adminNote?: string) {
    const { data, error } = await supabase
      .from('visits')
      .update({
        status,
        ...(adminNote !== undefined ? { admin_note: adminNote } : {}),
      })
      .eq('id', id)
      .select('*')
      .single();
    if (error) throw new Error(error.message);
    return toVisit(data as VisitRow);
  },

  async createInquiry(q: Inquiry) {
    // Only admins may read inquiries back, so insert without returning the row.
    const { error } = await supabase
      .from('inquiries')
      .insert({
        id: q.id,
        property_id: q.propertyId,
        user_id: q.userId ?? null,
        name: q.name,
        email: q.email,
        phone: q.phone,
        message: q.message,
        status: q.status,
        created_at: q.createdAt,
        updated_at: q.updatedAt,
      });
    if (error) throw new Error(error.message);
    return q;
  },

  async updateInquiryStatus(id: string, status: InquiryStatus, adminNote?: string) {
    const { data, error } = await supabase
      .from('inquiries')
      .update({
        status,
        ...(adminNote !== undefined ? { admin_note: adminNote } : {}),
        updated_at: new Date().toISOString(),
      })
      .eq('id', id)
      .select('*')
      .single();
    if (error) throw new Error(error.message);
    return toInquiry(data as InquiryRow);
  },

  async deleteInquiry(id: string) {
    const { error } = await supabase.from('inquiries').delete().eq('id', id);
    if (error) throw new Error(error.message);
  },
};
