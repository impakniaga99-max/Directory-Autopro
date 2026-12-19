export type CustomerStatus = 'aktif' | 'prospek' | 'susulan';

export type NavPage = 'home' | 'customers' | 'map' | 'templates';

export type PostCategory = 'bantuan' | 'info' | 'bekalan';

export interface CommunityPost {
  id: string;
  authorId: string;
  authorUid?: string;
  authorName: string;
  authorCompany: string;
  category: PostCategory;
  state: string;
  title: string;
  details: string;
  createdDate: string; // ISO YYYY-MM-DD
  resolved?: boolean;
}

export interface Customer {
  id: string;
  name: string;
  company: string;
  phone: string;
  email: string;
  website: string;
  address: string;
  city: string;
  state: string;
  lat: number;
  lng: number;
  status: CustomerStatus;
  lastContactDate: string; // ISO YYYY-MM-DD
  notes: string;
}

export interface MessageTemplate {
  id: string;
  title: string;
  category: string;
  whatsappBody: string;
  emailSubject: string;
  emailBody: string;
  isDefault?: boolean;
}

export interface RegionPreset {
  id: string;
  label: string;
  center: { lat: number; lng: number };
  zoom: number;
}
