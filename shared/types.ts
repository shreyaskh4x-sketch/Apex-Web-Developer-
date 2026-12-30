export type MetalFinish = 'brass' | 'copper' | 'bronze' | 'steel' | 'antique';

export type ModelPreset =
  | 'lamp'
  | 'uruli'
  | 'kalash'
  | 'thali'
  | 'davara'
  | 'deepam'
  | 'pot'
  | 'incense';

export type ProductCategory =
  | 'Copper'
  | 'Brass'
  | 'Steel'
  | 'Kitchen Items'
  | 'Brass Tools'
  | 'Idols'
  | 'Panchaloha'
  | 'German Silver'
  | 'White Metal & Marble';

export type ProductSection = 'main' | 'more';
export type PriceFormat = 'inr' | 'lakh';
export type SearchPosition = 'after-video' | 'above-products';

export type LanguageCode =
  | 'en'
  | 'kn'
  | 'ta'
  | 'te'
  | 'hi'
  | 'sa'
  | 'ml'
  | 'mr'
  | 'gu'
  | 'bn';

export type OrderStatus =
  | 'Confirmed'
  | 'Preparing'
  | 'Ready for Pickup'
  | 'Out for Delivery'
  | 'Delivered'
  | 'Cancelled';

export type PaymentMethod =
  | 'PhonePe UPI'
  | 'Google Pay UPI'
  | 'Paytm UPI'
  | 'Any UPI App'
  | 'COD'
  | 'Store Pickup';

export interface ProductPhoto {
  id: string;
  url: string;
  title?: string;
  detail?: string;
  price?: number;
}

export interface ProductVariant {
  label: string;
  price: number;
  weightGrams: number;
  dimensions: string;
}

export interface Product {
  id: string;
  sku: string;
  name: string;
  category: ProductCategory;
  metal: MetalFinish;
  modelPreset: ModelPreset;
  section: ProductSection;
  priceFormat: PriceFormat;
  badge?: string;
  price: number;
  compareAtPrice?: number;
  stock: number;
  weightGrams: number;
  gauge: string;
  dimensions: string;
  description: string;
  careNote: string;
  imageUrl: string;
  photos: ProductPhoto[];
  featured: boolean;
  variants: ProductVariant[];
  updatedAt: string;
}

export interface GalleryPhoto {
  id: string;
  url: string;
  caption?: string;
}

export interface MediaSlots {
  logoUrl: string;
  heroPhotoUrl: string;
  storePhotoUrl: string;
  storeVideoUrl: string;
  upiQrUrl: string;
  shopPhotoUrl: string;
  galleryPhotos?: GalleryPhoto[];
}

export interface StoreInfo {
  storeName: string;
  tagline: string;
  ownerName: string;
  headerLocation: string;
  address: string;
  phoneDisplay: string;
  altPhoneDisplay: string;
  email: string;
  hours: string;
  instagramUrl: string;
  youtubeUrl: string;
  upiId: string;
  upiPayeeName: string;
  marqueeItems: string[];
  searchPosition: SearchPosition;
  freeDeliveryThreshold: number;
  deliveryFee: number;
}

export interface OrderItem {
  productId: string;
  name: string;
  variantLabel: string;
  metal: MetalFinish;
  unitPrice: number;
  quantity: number;
  imageUrl: string;
}

export interface Order {
  id: string;
  customerName: string;
  customerPhone: string;
  customerAddress: string;
  postalCode: string;
  paymentMethod: PaymentMethod;
  upiReference?: string;
  notes: string;
  items: OrderItem[];
  subtotal: number;
  deliveryFee: number;
  total: number;
  status: OrderStatus;
  createdAt: string;
}

export interface AuthStatusResponse {
  setupRequired: boolean;
  envOverrideActive: boolean;
  maskedPhone: string;
  smsConfigured: boolean;
}

export interface ForgotPasswordResponse {
  ok: boolean;
  message: string;
  maskedPhone: string;
  expiresInSeconds: number;
  cooldownSeconds: number;
  deliveryMode: 'sms' | 'preview';
  previewOtp?: string;
}

export interface StorePayload {
  storeInfo: StoreInfo;
  media: MediaSlots;
  products: Product[];
}
