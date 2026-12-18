export type BrandName =
  | 'Nike'
  | 'Adidas'
  | 'Salomon'
  | 'New Balance'
  | 'Asics'
  | 'Puma'
  | 'Hoka'
  | 'Under Armour';

export type ProductCategory =
  | 'Calçat Running'
  | 'Roba Tècnica'
  | 'Trail & Muntanya'
  | 'Gimnàs & Training'
  | 'Lifestyle Esportiu';

export type MusicMoodKey = 'deep-house' | 'lofi-beats' | 'funk-afro' | 'ambient-chill' | 'none';

export type UrgencyTier = 'urgent' | 'soon' | 'plenty';

export type SortMode = 'urgency' | 'proximity' | 'brand' | 'music';

export interface Store {
  id: string;
  name: string;
  brandFocus: BrandName[];
  neighborhood: string;
  address: string;
  lat: number;
  lng: number;
  openUntil: string;
  hasBackgroundMusic: boolean;
  musicGenre: string;
  musicMood: MusicMoodKey;
  musicBpm?: number;
  musicLevel: 'Ambient suau' | 'Ritme moderat' | 'Energètic' | 'Sense música';
  phone: string;
}

export interface Offer {
  id: string;
  storeId: string;
  brand: BrandName;
  title: string;
  subtitle: string;
  category: ProductCategory;
  discountPercent: number;
  originalPrice: number;
  offerPrice: number;
  expiresAtMs: number;
  imageUrl?: string;
  sizesSummary: string;
  stockNote: string;
  inStoreOnly?: boolean;
}

export interface UserCoordinates {
  lat: number;
  lng: number;
  label: string;
  isGps: boolean;
}

export interface AlertPreferences {
  browserNotificationsEnabled: boolean;
  onlyUrgentUnderHours: number; // e.g., 24 or 6 or 72
  favoriteBrands: BrandName[];
  preferMusicStores: boolean;
  maxDistanceKm: number;
}
