export const DEFAULT_CITIES = ['Bengaluru', 'Mumbai', 'Pune', 'Hyderabad', 'Chennai', 'Gurugram'] as const;

export const PROPERTY_TYPES = ['1BHK', '2BHK', '3BHK', 'Room', 'Hostel'] as const;
export type PropertyType = (typeof PROPERTY_TYPES)[number];

export const FURNISHINGS = ['Furnished', 'Semi-furnished', 'Unfurnished'] as const;
export type Furnishing = (typeof FURNISHINGS)[number];

export const AMENITIES = [
  'Wi-Fi',
  'Power backup',
  'Lift',
  'Parking',
  'Gym',
  'Swimming pool',
  'Security',
  'Air conditioning',
  'Washing machine',
  'Meals included',
  'Housekeeping',
  'Balcony',
  'Pet friendly',
  'Gated society',
] as const;
export type Amenity = (typeof AMENITIES)[number];

export const TENANT_PREFERENCES = ['Anyone', 'Family', 'Bachelors', 'Women only', 'Men only', 'Students'] as const;
export type TenantPreference = (typeof TENANT_PREFERENCES)[number];

export type ListingStatus = 'available' | 'occupied' | 'hidden';

export interface Property {
  id: string;
  title: string;
  type: PropertyType;
  city: string;
  locality: string;
  address: string;
  latitude?: number;
  longitude?: number;
  rent: number;
  deposit: number;
  areaSqft: number;
  bathrooms: number;
  floor: string;
  furnishing: Furnishing;
  amenities: Amenity[];
  tenantPreference: TenantPreference;
  images: string[];
  description: string;
  availableFrom: string; // ISO date
  status: ListingStatus;
  ownerName: string;
  ownerEmail?: string;
  createdAt: string;
  updatedAt: string;
}

export type Role = 'user' | 'admin';

export interface User {
  id: string;
  name: string;
  email: string;
  password?: string;
  phone: string;
  role: Role;
  status: 'active' | 'suspended';
  favourites: string[];
  createdAt: string;
}

export type VisitStatus = 'pending' | 'confirmed' | 'declined' | 'completed' | 'cancelled';

export const VISIT_SLOTS = ['10:00 – 11:00', '11:30 – 12:30', '14:00 – 15:00', '16:00 – 17:00', '18:00 – 19:00'] as const;

export interface VisitRequest {
  id: string;
  propertyId: string;
  userId: string;
  date: string; // ISO date
  slot: string;
  note: string;
  status: VisitStatus;
  adminNote?: string;
  createdAt: string;
}

export type InquiryStatus = 'open' | 'replied' | 'closed';

export interface Inquiry {
  id: string;
  propertyId: string;
  userId?: string;
  name: string;
  email: string;
  phone: string;
  message: string;
  status: InquiryStatus;
  adminNote?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ApiStats {
  live: number;
  available: number;
  occupied: number;
  hidden: number;
  occupancy: number;
  pendingVisits: number;
  confirmedVisits: number;
  openInquiries: number;
  avgRent: number;
  renters: number;
  admins: number;
  weeklyVisits: { label: string; value: number; detail: string }[];
  rentByCity: { label: string; value: number; detail: string }[];
  totalProperties: number;
  totalVisits: number;
  totalInquiries: number;
  totalUsers: number;
}
