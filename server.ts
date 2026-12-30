import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import express, { type Request, type Response, type NextFunction } from 'express';
import type {
  GalleryPhoto,
  MediaSlots,
  MetalFinish,
  ModelPreset,
  Order,
  OrderItem,
  OrderStatus,
  PaymentMethod,
  PriceFormat,
  Product,
  ProductCategory,
  ProductPhoto,
  ProductSection,
  ProductVariant,
  SearchPosition,
  StoreInfo,
} from './shared/types.js';

dotenv.config();

const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';
const ROOT_DIR = process.cwd();
const DATA_DIR = path.resolve(ROOT_DIR, 'data');
const UPLOADS_DIR = path.resolve(DATA_DIR, 'uploads');
const DATA_FILE = path.resolve(DATA_DIR, 'geetha_store.json');

const SESSION_TTL_MS = 12 * 60 * 60 * 1000;
const OTP_TTL_MS = 5 * 60 * 1000;
const OTP_COOLDOWN_MS = 30 * 1000;
const OTP_MAX_ATTEMPTS = 5;

const ALLOWED_CATEGORIES: ProductCategory[] = [
  'Copper',
  'Brass',
  'Steel',
  'Kitchen Items',
  'Brass Tools',
  'Idols',
  'Panchaloha',
  'German Silver',
  'White Metal & Marble',
];
const ALLOWED_METALS: MetalFinish[] = ['brass', 'copper', 'bronze', 'steel', 'antique'];
const ALLOWED_PRESETS: ModelPreset[] = [
  'lamp',
  'uruli',
  'kalash',
  'thali',
  'davara',
  'deepam',
  'pot',
  'incense',
];
const ALLOWED_ORDER_STATUSES: OrderStatus[] = [
  'Confirmed',
  'Preparing',
  'Ready for Pickup',
  'Out for Delivery',
  'Delivered',
  'Cancelled',
];
const ALLOWED_PAYMENT_METHODS: PaymentMethod[] = [
  'PhonePe UPI',
  'Google Pay UPI',
  'Paytm UPI',
  'Any UPI App',
  'COD',
  'Store Pickup',
];

const DEFAULT_QR_PATH = '/assets/aistudio/download.bin__4__9781d62a.jpg';

function normalizePhone10(raw: string): string {
  const digits = String(raw || '').replace(/\D/g, '');
  if (digits.length >= 10) return digits.slice(-10);
  return digits;
}

const OWNER_PHONE_10 = normalizePhone10(process.env.OWNER_PHONE || '9620183101');
const OTP_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

function maskPhone(phone10: string): string {
  return `+91 ••••• ${phone10.slice(-5)}`;
}

function isSafeMediaUrl(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return '';
  if (trimmed.length > 600) return null;
  if (
    (trimmed.startsWith('/src/assets/images/') ||
      trimmed.startsWith('/assets/aistudio/') ||
      trimmed.startsWith('/uploads/')) &&
    !trimmed.includes('..') &&
    !trimmed.includes('\\')
  ) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

function isSafeExternalLink(value: unknown, fallback: string): string {
  if (typeof value !== 'string') return fallback;
  const trimmed = value.trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return fallback;
  } catch {
    return fallback;
  }
}

function isValidUpiId(raw: string): boolean {
  return /^[a-zA-Z0-9._-]{2,256}@[a-zA-Z]{2,64}$/.test(raw.trim());
}

function mapLegacyCategory(raw: string): ProductCategory {
  if (ALLOWED_CATEGORIES.includes(raw as ProductCategory)) return raw as ProductCategory;
  if (raw === 'Brassware') return 'Brass';
  if (raw === 'Bronze & Kansa') return 'Panchaloha';
  if (raw === 'Pooja & Lamps') return 'Idols';
  if (raw === 'Steel & Cookware') return 'Steel';
  return 'Brass';
}

function hashPassword(password: string, salt?: string): string {
  const useSalt = salt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, useSalt, 64).toString('hex');
  return `${useSalt}:${derived}`;
}

function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(keyHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function hashOtp(otp: string, salt: string): string {
  return crypto.createHmac('sha256', OTP_SECRET).update(`${salt}:${otp}`).digest('hex');
}

interface PersistedData {
  ownerPasswordHash: string | null;
  ownerPasswordUpdatedAt: string | null;
  storeInfo: StoreInfo;
  media: MediaSlots;
  products: Product[];
  orders: Order[];
  nextOrderSeq: number;
}

const DEFAULT_MEDIA: MediaSlots = {
  logoUrl: '',
  heroPhotoUrl: '',
  storePhotoUrl: '',
  storeVideoUrl: '',
  upiQrUrl: DEFAULT_QR_PATH,
  shopPhotoUrl: '/src/assets/images/brass_pooja_thali_1798557517477.jpg',
  galleryPhotos: [],
};

const DEFAULT_STORE_INFO: StoreInfo = {
  storeName: 'Geetha Metals',
  tagline: 'Tradition in Every Product',
  ownerName: 'Geetha Parasurama Rao G',
  headerLocation: '8th Cross, 2nd Temple Street, Malleshwaram, Bengaluru',
  address:
    '93, 1st Temple Road, 8th Cross, Opp. Pragathi Co-operative Bank, Malleshwaram, Bengaluru 560003',
  phoneDisplay: '+91 96201 83101',
  altPhoneDisplay: '+91 9443377205',
  email: 'geethametalsblr@gmail.com',
  hours: 'Daily 10:00 AM – 9:00 PM',
  instagramUrl: 'https://instagram.com/',
  youtubeUrl: 'https://youtube.com/',
  upiId: '9443377205@hdfc',
  upiPayeeName: 'GEETHA PARASURAMA RAO G',
  marqueeItems: [
    'Panchaloha Idols',
    'German Silver',
    'Pure Brass & Copper',
    'White Metal & Marble',
  ],
  searchPosition: 'after-video',
  freeDeliveryThreshold: 2500,
  deliveryFee: 149,
};

function createSeedProducts(): Product[] {
  const now = new Date().toISOString();
  return [
    {
      id: 'gm-kamakshi-lamp',
      sku: 'GM-BRS-101',
      name: 'Antique Brass Kamakshi Vilakku',
      category: 'Brass',
      metal: 'antique',
      modelPreset: 'lamp',
      section: 'main',
      priceFormat: 'inr',
      badge: 'Bestseller',
      price: 2850,
      compareAtPrice: 3400,
      stock: 18,
      weightGrams: 780,
      gauge: 'Sand-Cast Solid Brass',
      dimensions: '18 cm H × 11 cm W',
      description:
        'Traditional five-wick Kamakshi Amman oil lamp cast in heavy solid brass with carved prabhavali arch and stepped lotus pedestal.',
      careNote: 'Clean with mild tamarind or pitambari paste, rinse well, and wipe immediately with cotton cloth.',
      imageUrl: '/src/assets/images/brass_kamakshi_lamp_1798557516383.jpg',
      photos: [
        {
          id: 'ph-lamp-1',
          url: '/src/assets/images/brass_kamakshi_lamp_1798557516383.jpg',
          title: 'Standard Altar Edition (18 cm)',
          detail: 'Antique matte finish · 780 g solid cast brass',
          price: 2850,
        },
        {
          id: 'ph-lamp-2',
          url: '/src/assets/images/brass_pooja_thali_1798557517477.jpg',
          title: 'Festive Pooja Ensemble',
          detail: 'Paired with embossed brass thali',
          price: 4950,
        },
      ],
      featured: true,
      variants: [
        { label: 'Compact (14 cm)', price: 1950, weightGrams: 520, dimensions: '14 cm H × 9 cm W' },
        { label: 'Standard (18 cm)', price: 2850, weightGrams: 780, dimensions: '18 cm H × 11 cm W' },
        { label: 'Temple (25 cm)', price: 4950, weightGrams: 1480, dimensions: '25 cm H × 15 cm W' },
      ],
      updatedAt: now,
    },
    {
      id: 'gm-copper-kalash',
      sku: 'GM-COP-204',
      name: 'Hand-Hammered Pure Copper Kalash',
      category: 'Copper',
      metal: 'copper',
      modelPreset: 'kalash',
      section: 'main',
      priceFormat: 'inr',
      badge: 'Pure 99.7%',
      price: 1650,
      compareAtPrice: 1990,
      stock: 26,
      weightGrams: 540,
      gauge: '22 Gauge · 99.7% Copper',
      dimensions: '15 cm H × 13 cm Ø (1.2 L)',
      description:
        'Artisan-dimpled pure copper water vessel with rolled lip and fitted domed lid for naturally cool drinking water and pooja rituals.',
      careNote: 'Restore lustre with lemon juice and a pinch of rock salt.',
      imageUrl: '/src/assets/images/copper_water_kalash_1798557515673.jpg',
      photos: [
        {
          id: 'ph-kalash-1',
          url: '/src/assets/images/copper_water_kalash_1798557515673.jpg',
          title: 'Classic Hammered Kalash (1.2 L)',
          detail: 'Includes snug domed copper lid',
          price: 1650,
        },
      ],
      featured: true,
      variants: [
        { label: 'Small (750 ml)', price: 1180, weightGrams: 380, dimensions: '12 cm H × 11 cm Ø' },
        { label: 'Classic (1.2 L)', price: 1650, weightGrams: 540, dimensions: '15 cm H × 13 cm Ø' },
        { label: 'Family (2.0 L)', price: 2590, weightGrams: 820, dimensions: '19 cm H × 16 cm Ø' },
      ],
      updatedAt: now,
    },
    {
      id: 'gm-panchaloha-uruli',
      sku: 'GM-PNC-309',
      name: 'Heritage Panchaloha Kansa Uruli',
      category: 'Panchaloha',
      metal: 'bronze',
      modelPreset: 'uruli',
      section: 'main',
      priceFormat: 'inr',
      badge: 'Temple Grade',
      price: 4400,
      compareAtPrice: 5200,
      stock: 11,
      weightGrams: 1850,
      gauge: 'Heavy Cast Bell Metal (78:22)',
      dimensions: '28 cm Ø × 9 cm H',
      description:
        'Wide hammered kansa uruli bowl with gracefully arched side handles and resonant rim, crafted for entryways and festive diyas.',
      careNote: 'Hand-wash with warm water and dry thoroughly after use.',
      imageUrl: '/src/assets/images/kansa_bronze_uruli_1798557516990.jpg',
      photos: [
        {
          id: 'ph-uruli-1',
          url: '/src/assets/images/kansa_bronze_uruli_1798557516990.jpg',
          title: 'Centerpiece Uruli (28 cm Ø)',
          detail: '1.85 kg heavy bell-metal cast',
          price: 4400,
        },
      ],
      featured: true,
      variants: [
        { label: 'Accent (22 cm Ø)', price: 3150, weightGrams: 1200, dimensions: '22 cm Ø × 8 cm H' },
        { label: 'Centerpiece (28 cm Ø)', price: 4400, weightGrams: 1850, dimensions: '28 cm Ø × 9 cm H' },
        { label: 'Grand Foyer (36 cm Ø)', price: 7200, weightGrams: 3100, dimensions: '36 cm Ø × 11 cm H' },
      ],
      updatedAt: now,
    },
    {
      id: 'gm-davara-set',
      sku: 'GM-STL-412',
      name: 'Filter Coffee Davara & Tumbler Set',
      category: 'Steel',
      metal: 'steel',
      modelPreset: 'davara',
      section: 'main',
      priceFormat: 'inr',
      badge: 'Kitchen Classic',
      price: 890,
      compareAtPrice: 1100,
      stock: 42,
      weightGrams: 460,
      gauge: '304 Food-Grade Stainless Steel',
      dimensions: 'Pair · 150 ml each',
      description:
        'Mirror-finished heavy-gauge 304 stainless steel davara and tumbler pair with wide cooling rim for authentic Malleshwaram degree coffee.',
      careNote: 'Dishwasher safe for steel components. Wipe brass tray dry.',
      imageUrl: '/src/assets/images/steel_davara_tumbler_1798557516948.jpg',
      photos: [
        {
          id: 'ph-davara-1',
          url: '/src/assets/images/steel_davara_tumbler_1798557516948.jpg',
          title: 'Steel Pair + Brass Tray',
          detail: 'Heavy-gauge 304 steel · 150 ml',
          price: 890,
        },
      ],
      featured: true,
      variants: [
        { label: 'Pair (2 Sets)', price: 890, weightGrams: 460, dimensions: '150 ml each' },
        { label: 'Family (4 Sets)', price: 1680, weightGrams: 920, dimensions: '150 ml each' },
        { label: 'Pure Brass Pair', price: 1490, weightGrams: 540, dimensions: '150 ml each' },
      ],
      updatedAt: now,
    },
    {
      id: 'gm-pooja-thali',
      sku: 'GM-GS-508',
      name: 'Engraved Pooja Thali & Nandi Bell Set',
      category: 'German Silver',
      metal: 'brass',
      modelPreset: 'thali',
      section: 'main',
      priceFormat: 'inr',
      badge: 'Gift Ready',
      price: 2350,
      compareAtPrice: 2800,
      stock: 19,
      weightGrams: 920,
      gauge: '18 Gauge Embossed Brass / GS Finish',
      dimensions: '26 cm Ø Plate · 5-Piece Set',
      description:
        'Complete five-piece pooja ensemble featuring embossed plate, turned Nandi bell, footed oil diya, and twin kumkum-haldi katoris.',
      careNote: 'Buff gently with a dry microfiber cloth.',
      imageUrl: '/src/assets/images/brass_pooja_thali_1798557517477.jpg',
      photos: [
        {
          id: 'ph-thali-1',
          url: '/src/assets/images/brass_pooja_thali_1798557517477.jpg',
          title: '5-Piece Heritage Thali',
          detail: 'Plate, bell, diya & kumkum bowls',
          price: 2350,
        },
      ],
      featured: true,
      variants: [
        { label: 'Essential (22 cm Ø)', price: 1850, weightGrams: 680, dimensions: '22 cm Ø · 5 pcs' },
        { label: 'Heritage (26 cm Ø)', price: 2350, weightGrams: 920, dimensions: '26 cm Ø · 5 pcs' },
        { label: 'Wedding Box (30 cm Ø)', price: 3250, weightGrams: 1320, dimensions: '30 cm Ø · 7 pcs' },
      ],
      updatedAt: now,
    },
    {
      id: 'gm-panchaloha-idol',
      sku: 'GM-IDL-615',
      name: 'Temple Panchaloha Standing Deepam',
      category: 'Idols',
      metal: 'brass',
      modelPreset: 'deepam',
      section: 'main',
      priceFormat: 'inr',
      badge: 'Heirloom',
      price: 5600,
      compareAtPrice: 6500,
      stock: 7,
      weightGrams: 2650,
      gauge: 'Threaded Solid Cast Brass',
      dimensions: '46 cm H × 16 cm Base Ø',
      description:
        'Precision-threaded five-wick standing oil lamp with lotus base and bud finial. Disassembles cleanly for festival storage.',
      careNote: 'Wipe oil residue with warm soapy water and keep threads lightly oiled.',
      imageUrl: '/src/assets/images/brass_kamakshi_lamp_1798557516383.jpg',
      photos: [
        {
          id: 'ph-deepam-1',
          url: '/src/assets/images/brass_kamakshi_lamp_1798557516383.jpg',
          title: '18 Inch Standing Deepam',
          detail: '2.65 kg modular 3-piece brass',
          price: 5600,
        },
      ],
      featured: true,
      variants: [
        { label: '14 Inch (36 cm)', price: 3950, weightGrams: 1850, dimensions: '36 cm H × 13 cm Base' },
        { label: '18 Inch (46 cm)', price: 5600, weightGrams: 2650, dimensions: '46 cm H × 16 cm Base' },
        { label: '24 Inch (61 cm)', price: 8900, weightGrams: 4200, dimensions: '61 cm H × 20 cm Base' },
      ],
      updatedAt: now,
    },
    {
      id: 'gm-brass-lagan',
      sku: 'GM-KIT-702',
      name: 'Tin-Lined Brass Lagan Handi',
      category: 'Kitchen Items',
      metal: 'brass',
      modelPreset: 'pot',
      section: 'more',
      priceFormat: 'inr',
      badge: 'Pure Kalai',
      price: 3890,
      compareAtPrice: 4500,
      stock: 9,
      weightGrams: 2100,
      gauge: 'Heavy Forged Brass · Tin Lined',
      dimensions: '24 cm Ø × 12 cm H (3.0 L)',
      description:
        'Slow-cooking brass lagan handi hand-lined inside with pure food-grade tin (kalai) for authentic bisibelebath and festive biryani.',
      careNote: 'Use wooden or silicone ladles only.',
      imageUrl: '/src/assets/images/malleshwaram_metal_craft_1798557518551.jpg',
      photos: [
        {
          id: 'ph-lagan-1',
          url: '/src/assets/images/malleshwaram_metal_craft_1798557518551.jpg',
          title: '3.0 L Kalai Brass Handi',
          detail: 'Artisan hammered heavy gauge base',
          price: 3890,
        },
      ],
      featured: false,
      variants: [
        { label: '2.0 Litre (20 cm)', price: 2950, weightGrams: 1550, dimensions: '20 cm Ø × 10 cm H' },
        { label: '3.0 Litre (24 cm)', price: 3890, weightGrams: 2100, dimensions: '24 cm Ø × 12 cm H' },
        { label: '5.0 Litre (28 cm)', price: 5850, weightGrams: 3200, dimensions: '28 cm Ø × 14 cm H' },
      ],
      updatedAt: now,
    },
    {
      id: 'gm-dhoop-burner',
      sku: 'GM-BTL-811',
      name: 'Temple Brass Dhoop & Loban Stand',
      category: 'Brass Tools',
      metal: 'antique',
      modelPreset: 'incense',
      section: 'more',
      priceFormat: 'inr',
      badge: 'Antique',
      price: 1290,
      compareAtPrice: 1550,
      stock: 23,
      weightGrams: 490,
      gauge: 'Cast Antique Finish Brass',
      dimensions: '14 cm H × 10 cm Ø',
      description:
        'Ventilated temple dhoop burner with cool-grip brass ring handle and footed ash saucer.',
      careNote: 'Empty cooled ash after each use.',
      imageUrl: '/src/assets/images/brass_pooja_thali_1798557517477.jpg',
      photos: [
        {
          id: 'ph-dhoop-1',
          url: '/src/assets/images/brass_pooja_thali_1798557517477.jpg',
          title: 'Classic Dhoop Burner',
          detail: 'Cool-grip ring handle',
          price: 1290,
        },
      ],
      featured: false,
      variants: [
        { label: 'Compact (11 cm)', price: 950, weightGrams: 340, dimensions: '11 cm H × 8 cm Ø' },
        { label: 'Classic (14 cm)', price: 1290, weightGrams: 490, dimensions: '14 cm H × 10 cm Ø' },
      ],
      updatedAt: now,
    },
    {
      id: 'gm-marble-nataraja',
      sku: 'GM-WMM-905',
      name: 'Carved White Metal & Marble Shrine',
      category: 'White Metal & Marble',
      metal: 'steel',
      modelPreset: 'lamp',
      section: 'more',
      priceFormat: 'lakh',
      badge: 'Custom Order',
      price: 125000,
      stock: 2,
      weightGrams: 18500,
      gauge: 'Makrana Marble + Silver-Tone White Metal',
      dimensions: '90 cm H × 60 cm W',
      description:
        'Grand home mandir and sculpted white-metal ornament piece crafted to order for Malleshwaram homes and wedding gifting.',
      careNote: 'Dust gently with a dry silk or soft cotton cloth.',
      imageUrl: '/src/assets/images/kansa_bronze_uruli_1798557516990.jpg',
      photos: [
        {
          id: 'ph-marble-1',
          url: '/src/assets/images/kansa_bronze_uruli_1798557516990.jpg',
          title: 'Grand Showroom Edition',
          detail: 'Made to order · ₹1.25 Lakh',
          price: 125000,
        },
      ],
      featured: false,
      variants: [{ label: 'Grand Edition (90 cm)', price: 125000, weightGrams: 18500, dimensions: '90 cm H × 60 cm W' }],
      updatedAt: now,
    },
  ];
}

function hydrateProduct(p: Product): Product {
  const photos =
    Array.isArray(p.photos) && p.photos.length > 0
      ? p.photos
      : [
          {
            id: `ph-${p.id}-0`,
            url: p.imageUrl,
            title: p.name,
            detail: `${p.weightGrams} g · ${p.dimensions}`,
            price: p.price,
          },
        ];
  return {
    ...p,
    category: mapLegacyCategory(String(p.category || 'Brass')),
    section: p.section === 'more' ? 'more' : p.section === 'main' ? 'main' : p.featured ? 'main' : 'more',
    priceFormat: p.priceFormat === 'lakh' ? 'lakh' : 'inr',
    photos,
  };
}

function loadOrInitStore(): PersistedData {
  try {
    if (fs.existsSync(DATA_FILE)) {
      const raw = fs.readFileSync(DATA_FILE, 'utf8');
      const parsed = JSON.parse(raw) as Partial<PersistedData>;
      if (parsed && Array.isArray(parsed.products) && parsed.storeInfo) {
        const mergedInfo: StoreInfo = {
          ...DEFAULT_STORE_INFO,
          ...parsed.storeInfo,
          upiId: DEFAULT_STORE_INFO.upiId, // ensure updated HDFC QR UPI ID unless explicitly changed later via v2 flag
          upiPayeeName: DEFAULT_STORE_INFO.upiPayeeName,
          address: parsed.storeInfo.address?.includes('Pragathi')
            ? parsed.storeInfo.address
            : DEFAULT_STORE_INFO.address,
          email: parsed.storeInfo.email === 'namaste@geethametals.in'
            ? DEFAULT_STORE_INFO.email
            : parsed.storeInfo.email || DEFAULT_STORE_INFO.email,
        };
        const mergedMedia: MediaSlots = {
          ...DEFAULT_MEDIA,
          ...(parsed.media || {}),
          upiQrUrl: parsed.media?.upiQrUrl || DEFAULT_QR_PATH,
          galleryPhotos: sanitizeGalleryPhotos(parsed.media?.galleryPhotos),
        };
        return {
          ownerPasswordHash: typeof parsed.ownerPasswordHash === 'string' ? parsed.ownerPasswordHash : null,
          ownerPasswordUpdatedAt:
            typeof parsed.ownerPasswordUpdatedAt === 'string' ? parsed.ownerPasswordUpdatedAt : null,
          storeInfo: mergedInfo,
          media: mergedMedia,
          products: parsed.products.map(hydrateProduct),
          orders: Array.isArray(parsed.orders) ? parsed.orders : [],
          nextOrderSeq: typeof parsed.nextOrderSeq === 'number' ? parsed.nextOrderSeq : 1041,
        };
      }
    }
  } catch (err) {
    console.error('Failed to read existing store file, initializing defaults:', err);
  }
  const initial: PersistedData = {
    ownerPasswordHash: null,
    ownerPasswordUpdatedAt: null,
    storeInfo: DEFAULT_STORE_INFO,
    media: DEFAULT_MEDIA,
    products: createSeedProducts(),
    orders: [],
    nextOrderSeq: 1041,
  };
  saveStore(initial);
  return initial;
}

function saveStore(data: PersistedData): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmpFile = `${DATA_FILE}.${process.pid}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmpFile, DATA_FILE);
}

fs.mkdirSync(UPLOADS_DIR, { recursive: true });
let store = loadOrInitStore();

// Active owner sessions (tokenHash -> expiry timestamp)
const activeSessions = new Map<string, number>();

interface OtpRecord {
  otpHash: string;
  salt: string;
  expiresAt: number;
  lastSentAt: number;
  attempts: number;
}
let currentOtp: OtpRecord | null = null;

const rateBuckets = new Map<string, number[]>();
function isRateLimited(key: string, maxRequests: number, windowMs: number): boolean {
  const now = Date.now();
  const prev = rateBuckets.get(key) || [];
  const active = prev.filter((ts) => now - ts < windowMs);
  if (active.length >= maxRequests) {
    rateBuckets.set(key, active);
    return true;
  }
  active.push(now);
  rateBuckets.set(key, active);
  return false;
}

function hasEnvPasswordOverride(): boolean {
  return typeof process.env.OWNER_PASSWORD === 'string' && process.env.OWNER_PASSWORD.trim().length > 0;
}

function isSmsProviderConfigured(): boolean {
  const hasTwilio =
    Boolean(process.env.TWILIO_ACCOUNT_SID?.trim()) &&
    Boolean(process.env.TWILIO_AUTH_TOKEN?.trim()) &&
    Boolean(process.env.TWILIO_FROM_NUMBER?.trim());
  const hasFast2Sms = Boolean(process.env.FAST2SMS_API_KEY?.trim());
  return hasTwilio || hasFast2Sms;
}

async function sendOtpSms(phone10: string, otp: string): Promise<boolean> {
  const twilioSid = process.env.TWILIO_ACCOUNT_SID?.trim();
  const twilioToken = process.env.TWILIO_AUTH_TOKEN?.trim();
  const twilioFrom = process.env.TWILIO_FROM_NUMBER?.trim();
  if (twilioSid && twilioToken && twilioFrom) {
    const auth = Buffer.from(`${twilioSid}:${twilioToken}`).toString('base64');
    const body = new URLSearchParams({
      To: `+91${phone10}`,
      From: twilioFrom,
      Body: `Your Geetha Metals owner password reset OTP is ${otp}. Valid for 5 minutes.`,
    });
    const resp = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${twilioSid}/Messages.json`, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${auth}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: body.toString(),
    });
    return resp.ok;
  }

  const fast2smsKey = process.env.FAST2SMS_API_KEY?.trim();
  if (fast2smsKey) {
    const resp = await fetch('https://www.fast2sms.com/dev/bulkV2', {
      method: 'POST',
      headers: {
        authorization: fast2smsKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        route: 'otp',
        variables_values: otp,
        numbers: phone10,
      }),
    });
    return resp.ok;
  }

  return false;
}

function issueSession(): string {
  const now = Date.now();
  for (const [k, exp] of activeSessions.entries()) {
    if (exp <= now) activeSessions.delete(k);
  }
  const token = crypto.randomBytes(32).toString('hex');
  activeSessions.set(hashToken(token), now + SESSION_TTL_MS);
  return token;
}

function verifyBearerToken(req: Request): boolean {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) return false;
  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) return false;
  const hashed = hashToken(token);
  const exp = activeSessions.get(hashed);
  if (!exp || exp <= Date.now()) {
    activeSessions.delete(hashed);
    return false;
  }
  return true;
}

function requireOwner(req: Request, res: Response, next: NextFunction): void {
  if (!verifyBearerToken(req)) {
    res.status(401).json({ error: 'Owner sign-in required.' });
    return;
  }
  next();
}

function verifyOwnerPassword(password: string): boolean {
  if (hasEnvPasswordOverride()) {
    const expected = Buffer.from(process.env.OWNER_PASSWORD!.trim(), 'utf8');
    const actual = Buffer.from(password, 'utf8');
    if (expected.length !== actual.length) return false;
    return crypto.timingSafeEqual(expected, actual);
  }
  if (!store.ownerPasswordHash) return false;
  return verifyPassword(password, store.ownerPasswordHash);
}

function sanitizePhotos(raw: unknown, fallbackUrl: string, fallbackName: string, fallbackPrice: number): ProductPhoto[] {
  if (!Array.isArray(raw)) {
    return [{ id: `ph-${crypto.randomBytes(4).toString('hex')}`, url: fallbackUrl, title: fallbackName, price: fallbackPrice }];
  }
  const clean: ProductPhoto[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const safeUrl = isSafeMediaUrl(obj.url);
    if (!safeUrl) continue;
    const id =
      typeof obj.id === 'string' && obj.id.trim().length > 0
        ? obj.id.trim().slice(0, 60)
        : `ph-${crypto.randomBytes(4).toString('hex')}`;
    const title = typeof obj.title === 'string' ? obj.title.trim().slice(0, 120) : '';
    const detail = typeof obj.detail === 'string' ? obj.detail.trim().slice(0, 260) : '';
    let price: number | undefined;
    if (obj.price !== undefined && obj.price !== null && obj.price !== '') {
      const pNum = Math.round(Number(obj.price));
      if (Number.isFinite(pNum) && pNum > 0 && pNum <= 50000000) {
        price = pNum;
      }
    }
    clean.push({
      id,
      url: safeUrl,
      ...(title ? { title } : {}),
      ...(detail ? { detail } : {}),
      ...(price !== undefined ? { price } : {}),
    });
  }
  if (clean.length === 0) {
    return [{ id: `ph-${crypto.randomBytes(4).toString('hex')}`, url: fallbackUrl, title: fallbackName, price: fallbackPrice }];
  }
  return clean;
}

function sanitizeGalleryPhotos(raw: unknown): GalleryPhoto[] {
  if (!Array.isArray(raw)) return [];
  const clean: GalleryPhoto[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const safeUrl = isSafeMediaUrl(obj.url);
    if (!safeUrl) continue;
    const id =
      typeof obj.id === 'string' && obj.id.trim().length > 0
        ? obj.id.trim().slice(0, 60)
        : `gp-${crypto.randomBytes(4).toString('hex')}`;
    const caption = typeof obj.caption === 'string' ? obj.caption.trim().slice(0, 120) : '';
    clean.push({
      id,
      url: safeUrl,
      ...(caption ? { caption } : {}),
    });
  }
  return clean;
}

function sanitizeVariants(raw: unknown, fallbackPrice: number, fallbackWeight: number, fallbackDims: string): ProductVariant[] {
  if (!Array.isArray(raw) || raw.length === 0) {
    return [{ label: 'Standard', price: fallbackPrice, weightGrams: fallbackWeight, dimensions: fallbackDims }];
  }
  const clean: ProductVariant[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const label = typeof obj.label === 'string' ? obj.label.trim().slice(0, 80) : '';
    const price = Number(obj.price);
    const weightGrams = Number(obj.weightGrams);
    const dimensions = typeof obj.dimensions === 'string' ? obj.dimensions.trim().slice(0, 80) : fallbackDims;
    if (label && Number.isFinite(price) && price > 0 && price <= 50000000) {
      clean.push({
        label,
        price: Math.round(price),
        weightGrams: Number.isFinite(weightGrams) && weightGrams > 0 ? Math.round(weightGrams) : fallbackWeight,
        dimensions,
      });
    }
  }
  if (clean.length === 0) {
    return [{ label: 'Standard', price: fallbackPrice, weightGrams: fallbackWeight, dimensions: fallbackDims }];
  }
  return clean;
}

function validateProductPayload(body: unknown, existingId?: string): { product?: Product; error?: string } {
  if (!body || typeof body !== 'object') return { error: 'Invalid product payload.' };
  const input = body as Record<string, unknown>;

  const name = typeof input.name === 'string' ? input.name.trim().slice(0, 90) : '';
  if (name.length < 2) return { error: 'Product name must be at least 2 characters.' };

  const sku =
    typeof input.sku === 'string' && input.sku.trim().length > 0
      ? input.sku.trim().slice(0, 30)
      : `GM-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;

  const category = mapLegacyCategory(String(input.category || 'Brass'));
  const metal = ALLOWED_METALS.includes(input.metal as MetalFinish) ? (input.metal as MetalFinish) : 'brass';
  const modelPreset = ALLOWED_PRESETS.includes(input.modelPreset as ModelPreset)
    ? (input.modelPreset as ModelPreset)
    : 'kalash';
  const section: ProductSection = input.section === 'more' ? 'more' : 'main';
  const priceFormat: PriceFormat = input.priceFormat === 'lakh' ? 'lakh' : 'inr';
  const badge = typeof input.badge === 'string' ? input.badge.trim().slice(0, 28) : undefined;

  const price = Math.round(Number(input.price));
  if (!Number.isFinite(price) || price <= 0 || price > 50000000) {
    return { error: 'Price must be a valid positive amount.' };
  }

  let compareAtPrice: number | undefined;
  if (input.compareAtPrice !== undefined && input.compareAtPrice !== null && input.compareAtPrice !== '') {
    const cap = Math.round(Number(input.compareAtPrice));
    if (Number.isFinite(cap) && cap > price && cap <= 50000000) {
      compareAtPrice = cap;
    }
  }

  const stock = Math.max(0, Math.min(9999, Math.round(Number(input.stock ?? 0))));
  const weightGrams = Math.max(50, Math.min(200000, Math.round(Number(input.weightGrams ?? 500))));
  const gauge = typeof input.gauge === 'string' ? input.gauge.trim().slice(0, 80) : 'Heavy Gauge Metal';
  const dimensions = typeof input.dimensions === 'string' ? input.dimensions.trim().slice(0, 80) : 'Standard Size';
  const description = typeof input.description === 'string' ? input.description.trim().slice(0, 1200) : '';
  const careNote =
    typeof input.careNote === 'string' && input.careNote.trim().length > 0
      ? input.careNote.trim().slice(0, 400)
      : 'Wipe clean and dry immediately with a soft cotton cloth after washing.';

  const fallbackImg =
    isSafeMediaUrl(input.imageUrl) || '/src/assets/images/brass_kamakshi_lamp_1798557516383.jpg';
  const photos = sanitizePhotos(input.photos, fallbackImg, name, price);
  const coverUrl = photos[0]?.url || fallbackImg;
  const featured = section === 'main';
  const variants = sanitizeVariants(input.variants, price, weightGrams, dimensions);

  const id =
    existingId ||
    `gm-${name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 28)}-${crypto.randomBytes(2).toString('hex')}`;

  return {
    product: {
      id,
      sku,
      name,
      category,
      metal,
      modelPreset,
      section,
      priceFormat,
      ...(badge ? { badge } : {}),
      price,
      compareAtPrice,
      stock,
      weightGrams,
      gauge,
      dimensions,
      description,
      careNote,
      imageUrl: coverUrl,
      photos,
      featured,
      variants,
      updatedAt: new Date().toISOString(),
    },
  };
}

function detectImageExt(buf: Buffer): { ext: string; mime: string } | null {
  if (buf.length < 12) return null;
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return { ext: 'png', mime: 'image/png' };
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return { ext: 'jpg', mime: 'image/jpeg' };
  if (buf[0] === 0x47 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x38) return { ext: 'gif', mime: 'image/gif' };
  if (buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP') {
    return { ext: 'webp', mime: 'image/webp' };
  }
  return null;
}

function detectVideoExt(buf: Buffer): string | null {
  if (buf.length < 12) return null;
  // MP4 / MOV ('ftyp' at offset 4)
  if (buf.subarray(4, 8).toString('ascii') === 'ftyp') return 'mp4';
  // WebM / MKV (EBML header 1A 45 DF A3)
  if (buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3) return 'webm';
  return null;
}

const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '40mb' }));

app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

// Serve uploaded images and videos safely
app.get('/uploads/:filename', (req, res) => {
  const filename = String(req.params.filename || '');
  if (!/^[a-zA-Z0-9_-]+\.(jpg|png|webp|gif|mp4|webm)$/.test(filename)) {
    res.status(400).json({ error: 'Invalid filename.' });
    return;
  }
  const resolved = path.resolve(UPLOADS_DIR, filename);
  if (!resolved.startsWith(UPLOADS_DIR + path.sep) || !fs.existsSync(resolved)) {
    res.status(404).end();
    return;
  }
  res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
  res.sendFile(resolved);
});

// Owner: upload image OR video file (MP4/WebM)
app.post('/api/uploads', requireOwner, (req, res) => {
  const dataUrl = typeof req.body?.dataUrl === 'string' ? req.body.dataUrl : '';
  const imgMatch = /^data:image\/(jpeg|jpg|png|webp|gif);base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
  if (imgMatch) {
    const buf = Buffer.from(imgMatch[2], 'base64');
    if (buf.length === 0 || buf.length > 10 * 1024 * 1024) {
      res.status(413).json({ error: 'Each photo must be under 10 MB.' });
      return;
    }
    const verified = detectImageExt(buf);
    if (!verified) {
      res.status(400).json({ error: 'Uploaded file is not a valid image.' });
      return;
    }
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
    const filename = `gm_${Date.now()}_${crypto.randomBytes(6).toString('hex')}.${verified.ext}`;
    const target = path.resolve(UPLOADS_DIR, filename);
    if (!target.startsWith(UPLOADS_DIR + path.sep)) {
      res.status(400).json({ error: 'Invalid upload path.' });
      return;
    }
    fs.writeFileSync(target, buf);
    res.status(201).json({ ok: true, url: `/uploads/${filename}`, kind: 'image' });
    return;
  }

  const vidMatch = /^data:video\/(mp4|webm|quicktime);base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
  if (vidMatch) {
    const buf = Buffer.from(vidMatch[2], 'base64');
    if (buf.length === 0 || buf.length > 28 * 1024 * 1024) {
      res.status(413).json({ error: 'Video must be under 28 MB (or paste a video URL).' });
      return;
    }
    const ext = detectVideoExt(buf);
    if (!ext) {
      res.status(400).json({ error: 'Uploaded file is not a valid MP4/WebM video.' });
      return;
    }
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
    const filename = `gmv_${Date.now()}_${crypto.randomBytes(6).toString('hex')}.${ext}`;
    const target = path.resolve(UPLOADS_DIR, filename);
    if (!target.startsWith(UPLOADS_DIR + path.sep)) {
      res.status(400).json({ error: 'Invalid upload path.' });
      return;
    }
    fs.writeFileSync(target, buf);
    res.status(201).json({ ok: true, url: `/uploads/${filename}`, kind: 'video' });
    return;
  }

  res.status(400).json({ error: 'Unsupported file format. Upload JPG, PNG, WebP, GIF, MP4, or WebM.' });
});

// Public store payload
app.get('/api/store', (_req, res) => {
  res.json({
    storeInfo: store.storeInfo,
    media: store.media,
    products: store.products,
  });
});

// Owner: update media slots (Logo, Hero, Store, Video, UPI QR, Shop photo, + unlimited galleryPhotos)
app.put('/api/media', requireOwner, (req, res) => {
  const input = req.body as Record<string, unknown>;
  const pick = (key: Exclude<keyof MediaSlots, 'galleryPhotos'>): string => {
    if (input[key] === undefined) return store.media[key];
    const safe = isSafeMediaUrl(input[key]);
    return safe !== null ? safe : store.media[key];
  };
  store.media = {
    logoUrl: pick('logoUrl'),
    heroPhotoUrl: pick('heroPhotoUrl'),
    storePhotoUrl: pick('storePhotoUrl'),
    storeVideoUrl: pick('storeVideoUrl'),
    upiQrUrl: pick('upiQrUrl'),
    shopPhotoUrl: pick('shopPhotoUrl'),
    galleryPhotos:
      input.galleryPhotos !== undefined
        ? sanitizeGalleryPhotos(input.galleryPhotos)
        : sanitizeGalleryPhotos(store.media.galleryPhotos),
  };
  saveStore(store);
  res.json({ ok: true, media: store.media });
});

// Auth status
app.get('/api/auth/status', (req, res) => {
  res.json({
    authenticated: verifyBearerToken(req),
    setupRequired: !hasEnvPasswordOverride() && !store.ownerPasswordHash,
    envOverrideActive: hasEnvPasswordOverride(),
    maskedPhone: maskPhone(OWNER_PHONE_10),
    smsConfigured: isSmsProviderConfigured(),
  });
});

app.post('/api/auth/setup', (req, res) => {
  if (hasEnvPasswordOverride()) {
    res.status(409).json({ error: 'Owner password is managed via environment configuration.' });
    return;
  }
  if (store.ownerPasswordHash) {
    res.status(409).json({ error: 'Owner password is already set. Use Sign In or Forgot Password.' });
    return;
  }
  const phone = normalizePhone10(String(req.body?.phone || ''));
  const password = String(req.body?.password || '');
  if (phone !== OWNER_PHONE_10) {
    res.status(400).json({ error: `Enter the registered owner phone number (${maskPhone(OWNER_PHONE_10)}).` });
    return;
  }
  if (password.length < 8 || password.length > 128) {
    res.status(400).json({ error: 'Password must be between 8 and 128 characters.' });
    return;
  }
  store.ownerPasswordHash = hashPassword(password);
  store.ownerPasswordUpdatedAt = new Date().toISOString();
  saveStore(store);
  res.status(201).json({ ok: true, token: issueSession(), message: 'Owner password configured successfully.' });
});

app.post('/api/auth/login', (req, res) => {
  const ip = req.ip || 'unknown';
  if (isRateLimited(`login:${ip}`, 10, 15 * 60 * 1000)) {
    res.status(429).json({ error: 'Too many sign-in attempts. Please wait a few minutes.' });
    return;
  }
  if (!hasEnvPasswordOverride() && !store.ownerPasswordHash) {
    res.status(400).json({ error: 'Owner password has not been set up yet.' });
    return;
  }
  const password = String(req.body?.password || '');
  if (!password || !verifyOwnerPassword(password)) {
    res.status(401).json({ error: 'Incorrect owner password.' });
    return;
  }
  res.json({ ok: true, token: issueSession() });
});

app.post('/api/auth/logout', (req, res) => {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice('Bearer '.length).trim();
    if (token) activeSessions.delete(hashToken(token));
  }
  res.json({ ok: true });
});

app.post('/api/auth/forgot-password', async (req, res) => {
  const ip = req.ip || 'unknown';
  if (isRateLimited(`otp:${ip}`, 8, 15 * 60 * 1000)) {
    res.status(429).json({ error: 'Too many OTP requests. Please wait before trying again.' });
    return;
  }
  if (hasEnvPasswordOverride()) {
    res.status(409).json({ error: 'OWNER_PASSWORD is set in server environment secrets.' });
    return;
  }
  const submittedPhone = normalizePhone10(String(req.body?.phone || ''));
  if (!submittedPhone || submittedPhone.length !== 10) {
    res.status(400).json({ error: 'Please enter a valid 10-digit mobile number.' });
    return;
  }
  if (submittedPhone !== OWNER_PHONE_10) {
    res.status(403).json({ error: 'This phone number does not match the registered Geetha Metals owner number.' });
    return;
  }
  const now = Date.now();
  if (currentOtp && now - currentOtp.lastSentAt < OTP_COOLDOWN_MS) {
    const waitSec = Math.ceil((OTP_COOLDOWN_MS - (now - currentOtp.lastSentAt)) / 1000);
    res.status(429).json({ error: `Please wait ${waitSec}s before requesting a new OTP.` });
    return;
  }
  const otp = String(crypto.randomInt(100000, 1000000));
  const salt = crypto.randomBytes(12).toString('hex');
  currentOtp = {
    otpHash: hashOtp(otp, salt),
    salt,
    expiresAt: now + OTP_TTL_MS,
    lastSentAt: now,
    attempts: 0,
  };
  if (isSmsProviderConfigured()) {
    try {
      const sent = await sendOtpSms(OWNER_PHONE_10, otp);
      if (!sent) {
        currentOtp = null;
        res.status(502).json({ error: 'Unable to send SMS OTP right now.' });
        return;
      }
      res.json({
        ok: true,
        message: `OTP sent via SMS to ${maskPhone(OWNER_PHONE_10)}.`,
        maskedPhone: maskPhone(OWNER_PHONE_10),
        expiresInSeconds: OTP_TTL_MS / 1000,
        cooldownSeconds: OTP_COOLDOWN_MS / 1000,
        deliveryMode: 'sms',
      });
      return;
    } catch {
      currentOtp = null;
      res.status(502).json({ error: 'Failed to reach SMS provider.' });
      return;
    }
  }
  res.json({
    ok: true,
    message: `SMS gateway is not configured in Secrets yet. Preview OTP generated for ${maskPhone(OWNER_PHONE_10)}.`,
    maskedPhone: maskPhone(OWNER_PHONE_10),
    expiresInSeconds: OTP_TTL_MS / 1000,
    cooldownSeconds: OTP_COOLDOWN_MS / 1000,
    deliveryMode: 'preview',
    previewOtp: otp,
  });
});

app.post('/api/auth/reset-password', (req, res) => {
  const ip = req.ip || 'unknown';
  if (isRateLimited(`reset:${ip}`, 12, 15 * 60 * 1000)) {
    res.status(429).json({ error: 'Too many reset attempts. Please wait a few minutes.' });
    return;
  }
  if (hasEnvPasswordOverride()) {
    res.status(409).json({ error: 'Password is managed via OWNER_PASSWORD environment variable.' });
    return;
  }
  const submittedPhone = normalizePhone10(String(req.body?.phone || ''));
  const otp = String(req.body?.otp || '').replace(/\D/g, '').trim();
  const newPassword = String(req.body?.newPassword || '');
  if (submittedPhone !== OWNER_PHONE_10) {
    res.status(403).json({ error: 'Phone number does not match the registered owner number.' });
    return;
  }
  if (!currentOtp) {
    res.status(400).json({ error: 'No active OTP found. Please request a new OTP.' });
    return;
  }
  if (Date.now() > currentOtp.expiresAt) {
    currentOtp = null;
    res.status(400).json({ error: 'OTP has expired. Please request a new one.' });
    return;
  }
  if (currentOtp.attempts >= OTP_MAX_ATTEMPTS) {
    currentOtp = null;
    res.status(429).json({ error: 'Too many incorrect OTP attempts. Please request a new OTP.' });
    return;
  }
  if (otp.length !== 6) {
    res.status(400).json({ error: 'Please enter the 6-digit OTP.' });
    return;
  }
  if (newPassword.length < 8 || newPassword.length > 128) {
    res.status(400).json({ error: 'New password must be between 8 and 128 characters.' });
    return;
  }
  const actualHash = Buffer.from(hashOtp(otp, currentOtp.salt), 'hex');
  const expectedHash = Buffer.from(currentOtp.otpHash, 'hex');
  if (actualHash.length !== expectedHash.length || !crypto.timingSafeEqual(actualHash, expectedHash)) {
    currentOtp.attempts += 1;
    res.status(401).json({ error: `Invalid OTP code. ${Math.max(0, OTP_MAX_ATTEMPTS - currentOtp.attempts)} attempt(s) left.` });
    return;
  }
  store.ownerPasswordHash = hashPassword(newPassword);
  store.ownerPasswordUpdatedAt = new Date().toISOString();
  saveStore(store);
  currentOtp = null;
  activeSessions.clear();
  res.json({ ok: true, token: issueSession(), message: 'Password reset complete. You are now signed in as Owner.' });
});

app.post('/api/auth/change-password', requireOwner, (req, res) => {
  if (hasEnvPasswordOverride()) {
    res.status(409).json({ error: 'Password is managed via OWNER_PASSWORD environment variable.' });
    return;
  }
  const currentPassword = String(req.body?.currentPassword || '');
  const newPassword = String(req.body?.newPassword || '');
  if (!verifyOwnerPassword(currentPassword)) {
    res.status(401).json({ error: 'Current password is incorrect.' });
    return;
  }
  if (newPassword.length < 8 || newPassword.length > 128) {
    res.status(400).json({ error: 'New password must be between 8 and 128 characters.' });
    return;
  }
  store.ownerPasswordHash = hashPassword(newPassword);
  store.ownerPasswordUpdatedAt = new Date().toISOString();
  saveStore(store);
  activeSessions.clear();
  res.json({ ok: true, token: issueSession(), message: 'Password updated successfully.' });
});

app.put('/api/store-info', requireOwner, (req, res) => {
  const input = req.body as Record<string, unknown>;
  const pickStr = (key: keyof StoreInfo, maxLen: number): string => {
    const val = input?.[key];
    return typeof val === 'string' && val.trim().length > 0 ? val.trim().slice(0, maxLen) : String(store.storeInfo[key]);
  };
  const thresholdNum = Number(input?.freeDeliveryThreshold);
  const feeNum = Number(input?.deliveryFee);
  const rawUpi = typeof input?.upiId === 'string' ? input.upiId.trim() : store.storeInfo.upiId;
  if (!isValidUpiId(rawUpi)) {
    res.status(400).json({ error: 'Please enter a valid UPI ID (e.g. 9443377205@hdfc).' });
    return;
  }
  const searchPosition: SearchPosition =
    input?.searchPosition === 'above-products' ? 'above-products' : 'after-video';

  store.storeInfo = {
    storeName: pickStr('storeName', 60),
    tagline: pickStr('tagline', 90),
    ownerName: pickStr('ownerName', 80),
    headerLocation: pickStr('headerLocation', 120),
    address: pickStr('address', 260),
    phoneDisplay: pickStr('phoneDisplay', 30),
    altPhoneDisplay: pickStr('altPhoneDisplay', 30),
    email: pickStr('email', 100),
    hours: pickStr('hours', 90),
    instagramUrl: isSafeExternalLink(input?.instagramUrl, store.storeInfo.instagramUrl),
    youtubeUrl: isSafeExternalLink(input?.youtubeUrl, store.storeInfo.youtubeUrl),
    upiId: rawUpi,
    upiPayeeName: pickStr('upiPayeeName', 80),
    marqueeItems: Array.isArray(input?.marqueeItems)
      ? input.marqueeItems.map((x) => String(x || '').trim().slice(0, 60)).filter(Boolean).slice(0, 10)
      : store.storeInfo.marqueeItems,
    searchPosition,
    freeDeliveryThreshold:
      Number.isFinite(thresholdNum) && thresholdNum >= 0 && thresholdNum <= 200000
        ? Math.round(thresholdNum)
        : store.storeInfo.freeDeliveryThreshold,
    deliveryFee:
      Number.isFinite(feeNum) && feeNum >= 0 && feeNum <= 10000
        ? Math.round(feeNum)
        : store.storeInfo.deliveryFee,
  };
  saveStore(store);
  res.json({ ok: true, storeInfo: store.storeInfo });
});

app.post('/api/products', requireOwner, (req, res) => {
  const { product, error } = validateProductPayload(req.body);
  if (error || !product) {
    res.status(400).json({ error: error || 'Invalid product.' });
    return;
  }
  store.products.unshift(product);
  saveStore(store);
  res.status(201).json({ ok: true, product });
});

app.put('/api/products/:id', requireOwner, (req, res) => {
  const idx = store.products.findIndex((p) => p.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: 'Product not found.' });
    return;
  }
  const { product, error } = validateProductPayload(req.body, store.products[idx].id);
  if (error || !product) {
    res.status(400).json({ error: error || 'Invalid product.' });
    return;
  }
  store.products[idx] = product;
  saveStore(store);
  res.json({ ok: true, product });
});

app.delete('/api/products/:id', requireOwner, (req, res) => {
  const idx = store.products.findIndex((p) => p.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: 'Product not found.' });
    return;
  }
  const [removed] = store.products.splice(idx, 1);
  saveStore(store);
  res.json({ ok: true, deletedId: removed.id });
});

app.post('/api/orders', (req, res) => {
  const body = req.body as Record<string, unknown>;
  const customerName = typeof body?.customerName === 'string' ? body.customerName.trim().slice(0, 80) : '';
  const customerPhone = normalizePhone10(String(body?.customerPhone || ''));
  const customerAddress = typeof body?.customerAddress === 'string' ? body.customerAddress.trim().slice(0, 260) : '';
  const postalCode = String(body?.postalCode || '').replace(/\D/g, '').slice(0, 6);
  const paymentMethodRaw = body?.paymentMethod;
  const paymentMethod: PaymentMethod = ALLOWED_PAYMENT_METHODS.includes(paymentMethodRaw as PaymentMethod)
    ? (paymentMethodRaw as PaymentMethod)
    : 'PhonePe UPI';
  const upiReference =
    typeof body?.upiReference === 'string' && body.upiReference.trim().length > 0
      ? body.upiReference.trim().slice(0, 64)
      : undefined;
  const notes = typeof body?.notes === 'string' ? body.notes.trim().slice(0, 240) : '';
  const rawItems = Array.isArray(body?.items) ? body.items : [];

  if (customerName.length < 2) {
    res.status(400).json({ error: 'Please enter your full name.' });
    return;
  }
  if (customerPhone.length !== 10) {
    res.status(400).json({ error: 'Please enter a valid 10-digit phone number.' });
    return;
  }
  if (paymentMethod !== 'Store Pickup' && (customerAddress.length < 6 || postalCode.length !== 6)) {
    res.status(400).json({ error: 'Please provide a complete delivery address and 6-digit pincode.' });
    return;
  }
  if (rawItems.length === 0 || rawItems.length > 40) {
    res.status(400).json({ error: 'Your bag is empty.' });
    return;
  }

  const verifiedItems: OrderItem[] = [];
  const stockAdjustments: Array<{ product: Product; qty: number }> = [];
  let subtotal = 0;

  for (const item of rawItems) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const product = store.products.find((p) => p.id === obj.productId);
    if (!product) {
      res.status(400).json({ error: 'One of the items in your bag is no longer available.' });
      return;
    }
    const qty = Math.round(Number(obj.quantity));
    if (!Number.isFinite(qty) || qty < 1 || qty > 50) {
      res.status(400).json({ error: `Invalid quantity for ${product.name}.` });
      return;
    }
    if (product.stock < qty) {
      res.status(409).json({ error: `Only ${product.stock} unit(s) of ${product.name} in stock.` });
      return;
    }
    const variantLabel = typeof obj.variantLabel === 'string' ? obj.variantLabel.trim() : '';
    const matchedVariant = product.variants.find((v) => v.label === variantLabel);
    const matchedPhoto = product.photos.find((ph) => ph.title && ph.title === variantLabel && ph.price);
    const unitPrice = matchedVariant
      ? matchedVariant.price
      : matchedPhoto?.price
        ? matchedPhoto.price
        : product.price;
    const resolvedLabel = matchedVariant
      ? matchedVariant.label
      : matchedPhoto?.title
        ? matchedPhoto.title
        : product.variants[0]?.label || 'Standard';

    verifiedItems.push({
      productId: product.id,
      name: product.name,
      variantLabel: resolvedLabel,
      metal: product.metal,
      unitPrice,
      quantity: qty,
      imageUrl: matchedPhoto?.url || product.imageUrl,
    });
    stockAdjustments.push({ product, qty });
    subtotal += unitPrice * qty;
  }

  for (const adj of stockAdjustments) {
    adj.product.stock = Math.max(0, adj.product.stock - adj.qty);
  }

  const deliveryFee =
    paymentMethod === 'Store Pickup' || subtotal >= store.storeInfo.freeDeliveryThreshold
      ? 0
      : store.storeInfo.deliveryFee;

  const orderId = `GM-${store.nextOrderSeq}`;
  store.nextOrderSeq += 1;

  const order: Order = {
    id: orderId,
    customerName,
    customerPhone,
    customerAddress: paymentMethod === 'Store Pickup' ? 'In-Store Pickup · Malleshwaram Showroom' : customerAddress,
    postalCode: paymentMethod === 'Store Pickup' ? '560003' : postalCode,
    paymentMethod,
    ...(upiReference ? { upiReference } : {}),
    notes,
    items: verifiedItems,
    subtotal,
    deliveryFee,
    total: subtotal + deliveryFee,
    status: 'Confirmed',
    createdAt: new Date().toISOString(),
  };

  store.orders.unshift(order);
  saveStore(store);
  res.status(201).json({ ok: true, order });
});

app.get('/api/orders', requireOwner, (_req, res) => {
  res.json({ orders: store.orders });
});

app.patch('/api/orders/:id', requireOwner, (req, res) => {
  const order = store.orders.find((o) => o.id === req.params.id);
  if (!order) {
    res.status(404).json({ error: 'Order not found.' });
    return;
  }
  const status = req.body?.status;
  if (!ALLOWED_ORDER_STATUSES.includes(status as OrderStatus)) {
    res.status(400).json({ error: 'Invalid order status.' });
    return;
  }
  order.status = status as OrderStatus;
  saveStore(store);
  res.json({ ok: true, order });
});

app.post('/api/orders/track', (req, res) => {
  const orderId = String(req.body?.orderId || '').trim().toUpperCase();
  const phoneTail = String(req.body?.phoneLast4 || '').replace(/\D/g, '').slice(-4);
  if (!orderId || phoneTail.length !== 4) {
    res.status(400).json({ error: 'Enter your Order ID and last 4 phone digits.' });
    return;
  }
  const order = store.orders.find((o) => o.id === orderId && o.customerPhone.endsWith(phoneTail));
  if (!order) {
    res.status(404).json({ error: 'No matching order found.' });
    return;
  }
  res.json({
    ok: true,
    order: {
      id: order.id,
      status: order.status,
      paymentMethod: order.paymentMethod,
      total: order.total,
    },
  });
});

async function startServer(): Promise<void> {
  if (!IS_PROD) {
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(ROOT_DIR, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Geetha Metals server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
