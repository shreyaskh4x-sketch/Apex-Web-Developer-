import type { MetalFinish, ModelPreset, PriceFormat, ProductCategory } from '../../shared/types';

const inrFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});

export function formatINR(amount: number): string {
  return inrFormatter.format(Math.round(amount));
}

export function formatPrice(amount: number, format: PriceFormat = 'inr'): string {
  if (format === 'lakh' || amount >= 100000) {
    const lakhs = amount / 100000;
    const formatted = lakhs % 1 === 0 ? lakhs.toFixed(0) : lakhs.toFixed(2).replace(/0+$/, '').replace(/\.$/, '');
    return `₹${formatted} Lakh`;
  }
  return formatINR(amount);
}

export const METAL_LABELS: Record<MetalFinish, string> = {
  brass: 'Pure Brass',
  copper: 'Pure Copper',
  bronze: 'Panchaloha / Bronze',
  steel: 'Stainless Steel',
  antique: 'Antique Brass',
};

export const MODEL_PRESET_LABELS: Record<ModelPreset, string> = {
  lamp: 'Kamakshi Vilakku',
  uruli: 'Panchaloha Uruli',
  kalash: 'Copper Kalash',
  thali: 'Pooja Thali Set',
  davara: 'Davara Tumbler Set',
  deepam: 'Standing Deepam',
  pot: 'Brass Lagan Handi',
  incense: 'Dhoop Stand',
};

export const CATEGORIES: ProductCategory[] = [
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

export const BUILTIN_PRODUCT_IMAGES: Array<{ label: string; url: string }> = [
  { label: 'Kamakshi Brass Lamp', url: '/src/assets/images/brass_kamakshi_lamp_1798557516383.jpg' },
  { label: 'Hammered Copper Kalash', url: '/src/assets/images/copper_water_kalash_1798557515673.jpg' },
  { label: 'Kansa Bronze Uruli', url: '/src/assets/images/kansa_bronze_uruli_1798557516990.jpg' },
  { label: 'Filter Coffee Davara', url: '/src/assets/images/steel_davara_tumbler_1798557516948.jpg' },
  { label: 'Brass Pooja Thali', url: '/src/assets/images/brass_pooja_thali_1798557517477.jpg' },
  { label: 'Malleshwaram Craft', url: '/src/assets/images/malleshwaram_metal_craft_1798557518551.jpg' },
  { label: 'HDFC UPI QR Code', url: '/assets/aistudio/download.bin__4__9781d62a.jpg' },
];
