import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Clock,
  Copy,
  Globe,
  Heart,
  Image as ImageIcon,
  Instagram,
  LogOut,
  Mail,
  MapPin,
  Menu,
  MessageCircle,
  Pencil,
  Phone,
  Plus,
  Search,
  Settings,
  ShoppingBag,
  Smartphone,
  Trash2,
  Upload,
  User,
  Video,
  X,
  Youtube,
} from 'lucide-react';
import type {
  LanguageCode,
  MediaSlots,
  Order,
  Product,
  ProductCategory,
  ProductSection,
  StoreInfo,
  StorePayload,
} from '../shared/types';
import { Ambient3DBackground } from './components/Ambient3DBackground';
import { CartDrawer, type CartEntry } from './components/CartDrawer';
import { OwnerAuthModal } from './components/OwnerAuthModal';
import { OwnerDashboardDrawer, type OwnerTab } from './components/OwnerDashboardDrawer';
import { ProductCard } from './components/ProductCard';
import { ProductModal } from './components/ProductModal';
import { Reveal3D } from './components/Reveal3D';
import { Tilt3D } from './components/Tilt3D';
import { CATEGORIES, formatINR, formatPrice } from './utils/format';
import { LANGUAGES, UI_STRINGS } from './utils/i18n';
import { buildUpiDeepLink, type UpiAppId } from './utils/upi';

const CART_STORAGE_KEY = 'geetha_metals_cart_v2';
const WISHLIST_STORAGE_KEY = 'geetha_metals_wishlist_v1';
const LANG_STORAGE_KEY = 'geetha_metals_lang_v1';

const FALLBACK_STORE_INFO: StoreInfo = {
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

const FALLBACK_MEDIA: MediaSlots = {
  logoUrl: '',
  heroPhotoUrl: '',
  storePhotoUrl: '',
  storeVideoUrl: '',
  upiQrUrl: '/assets/aistudio/download.bin__4__9781d62a.jpg',
  shopPhotoUrl: '/src/assets/images/brass_pooja_thali_1798557517477.jpg',
  galleryPhotos: [],
};

const UPI_APPS: Array<{ id: UpiAppId; label: string; accent: string }> = [
  { id: 'gpay', label: 'Google Pay', accent: '#4285F4' },
  { id: 'phonepe', label: 'PhonePe', accent: '#7B3FE4' },
  { id: 'paytm', label: 'Paytm', accent: '#00BAF2' },
];

export default function App() {
  const [storeInfo, setStoreInfo] = useState<StoreInfo>(FALLBACK_STORE_INFO);
  const [media, setMedia] = useState<MediaSlots>(FALLBACK_MEDIA);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  const [route, setRoute] = useState<'home' | 'products'>(() =>
    window.location.hash === '#/products' ? 'products' : 'home',
  );
  const [selectedCategory, setSelectedCategory] = useState<'All' | ProductCategory>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [language, setLanguage] = useState<LanguageCode>(() => {
    try {
      const saved = window.localStorage.getItem(LANG_STORAGE_KEY) as LanguageCode | null;
      return saved && UI_STRINGS[saved] ? saved : 'en';
    } catch {
      return 'en';
    }
  });

  // Direct UPI section amount
  const [directAmount, setDirectAmount] = useState('1500');
  const [copiedUpi, setCopiedUpi] = useState(false);
  const [copiedAddress, setCopiedAddress] = useState(false);

  // Overlays & Drawers
  const [categoriesOpen, setCategoriesOpen] = useState(false);
  const [wishlistOpen, setWishlistOpen] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [dashboardOpen, setDashboardOpen] = useState(false);
  const [dashboardTab, setDashboardTab] = useState<OwnerTab>('products');
  const [initialAddSection, setInitialAddSection] = useState<ProductSection | null>(null);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [pendingDelete, setPendingDelete] = useState<Product | null>(null);

  // Active Product Detail Modal
  const [modalProduct, setModalProduct] = useState<Product | null>(null);

  // Owner auth token strictly in memory (never in localStorage/sessionStorage)
  const [ownerToken, setOwnerToken] = useState<string | null>(null);

  // Persisted cart & wishlist
  const [cart, setCart] = useState<CartEntry[]>(() => {
    try {
      const saved = window.localStorage.getItem(CART_STORAGE_KEY);
      return saved ? (JSON.parse(saved) as CartEntry[]) : [];
    } catch {
      return [];
    }
  });

  const [wishlist, setWishlist] = useState<string[]>(() => {
    try {
      const saved = window.localStorage.getItem(WISHLIST_STORAGE_KEY);
      return saved ? (JSON.parse(saved) as string[]) : [];
    } catch {
      return [];
    }
  });

  const [toast, setToast] = useState<string | null>(null);

  const t = UI_STRINGS[language] || UI_STRINGS.en;
  const isOwner = Boolean(ownerToken);

  const showToast = useCallback((message: string) => {
    setToast(message);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(id);
  }, [toast]);

  useEffect(() => {
    try {
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {}
  }, [cart]);

  useEffect(() => {
    try {
      window.localStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify(wishlist));
    } catch {}
  }, [wishlist]);

  useEffect(() => {
    try {
      window.localStorage.setItem(LANG_STORAGE_KEY, language);
    } catch {}
  }, [language]);

  useEffect(() => {
    const onHash = () => {
      setRoute(window.location.hash === '#/products' ? 'products' : 'home');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const refreshStore = useCallback(async () => {
    try {
      const resp = await fetch('/api/store');
      if (!resp.ok) throw new Error('Failed to load store');
      const data = (await resp.json()) as StorePayload;
      if (data.storeInfo) setStoreInfo(data.storeInfo);
      if (data.media) setMedia(data.media);
      if (Array.isArray(data.products)) setProducts(data.products);
    } catch {
      showToast('Could not refresh catalog from server.');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    refreshStore();
  }, [refreshStore]);

  const navigateTo = useCallback((target: 'home' | 'products') => {
    window.location.hash = target === 'products' ? '#/products' : '#/';
    setRoute(target);
    setCategoriesOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleSelectCategory = useCallback(
    (category: 'All' | ProductCategory) => {
      setSelectedCategory(category);
      setCategoriesOpen(false);
      if (route === 'home') {
        document.getElementById('main-products')?.scrollIntoView({ behavior: 'smooth' });
      }
    },
    [route],
  );

  const toggleWishlist = useCallback(
    (productId: string) => {
      setWishlist((prev) => {
        const exists = prev.includes(productId);
        showToast(exists ? 'Removed from Wishlist.' : 'Saved to Wishlist.');
        return exists ? prev.filter((id) => id !== productId) : [...prev, productId];
      });
    },
    [showToast],
  );

  const handleAddToCart = useCallback(
    (product: Product, variantLabel: string, unitPrice: number, quantity: number, imageUrl?: string) => {
      const key = `${product.id}::${variantLabel}`;
      setCart((prev) => {
        const existing = prev.find((i) => i.key === key);
        if (existing) {
          return prev.map((i) => (i.key === key ? { ...i, quantity: i.quantity + quantity } : i));
        }
        return [
          ...prev,
          {
            key,
            productId: product.id,
            name: product.name,
            variantLabel,
            unitPrice,
            quantity,
            imageUrl: imageUrl || product.imageUrl,
          },
        ];
      });
      showToast(`Added ${product.name} to cart.`);
    },
    [showToast],
  );

  const handleQuickAdd = useCallback(
    (product: Product) => {
      const firstVariant = product.variants[0];
      handleAddToCart(
        product,
        firstVariant?.label || 'Standard',
        firstVariant?.price ?? product.price,
        1,
        product.imageUrl,
      );
    },
    [handleAddToCart],
  );

  const handleUpdateQty = useCallback((key: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) => (item.key === key ? { ...item, quantity: item.quantity + delta } : item))
        .filter((item) => item.quantity > 0),
    );
  }, []);

  const handleRemoveItem = useCallback((key: string) => {
    setCart((prev) => prev.filter((item) => item.key !== key));
  }, []);

  const handleOrderConfirmed = useCallback(
    (_order: Order) => {
      setCart([]);
      refreshStore();
    },
    [refreshStore],
  );

  const handleAuthenticated = useCallback(
    (token: string, message?: string) => {
      setOwnerToken(token);
      setAuthModalOpen(false);
      setInitialAddSection(null);
      setDashboardTab('products');
      setDashboardOpen(true);
      if (message) showToast(message);
    },
    [showToast],
  );

  const handleLogout = useCallback(() => {
    if (ownerToken) {
      fetch('/api/auth/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${ownerToken}` },
      }).catch(() => {});
    }
    setOwnerToken(null);
    setDashboardOpen(false);
    setEditingProduct(null);
    setInitialAddSection(null);
    showToast('Signed out of Owner Mode.');
  }, [ownerToken, showToast]);

  const openMediaEditor = useCallback(() => {
    if (!ownerToken) {
      setAuthModalOpen(true);
      return;
    }
    setEditingProduct(null);
    setInitialAddSection(null);
    setDashboardTab('media');
    setDashboardOpen(true);
  }, [ownerToken]);

  const openAddProduct = useCallback(
    (section: ProductSection | null = null) => {
      if (!ownerToken) {
        setAuthModalOpen(true);
        return;
      }
      setEditingProduct(null);
      setInitialAddSection(section);
      setDashboardTab('products');
      setDashboardOpen(true);
    },
    [ownerToken],
  );

  const handleConfirmDeleteProduct = useCallback(async () => {
    if (!pendingDelete || !ownerToken) return;
    try {
      const resp = await fetch(`/api/products/${pendingDelete.id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${ownerToken}` },
      });
      if (resp.status === 401) {
        handleLogout();
        return;
      }
      if (!resp.ok) {
        showToast('Could not delete product.');
        return;
      }
      showToast(`Deleted ${pendingDelete.name}.`);
      setPendingDelete(null);
      await refreshStore();
    } catch {
      showToast('Network error while deleting.');
    }
  }, [pendingDelete, ownerToken, handleLogout, refreshStore, showToast]);

  function copyText(value: string, setter: (v: boolean) => void) {
    navigator.clipboard?.writeText(value).catch(() => {});
    setter(true);
    window.setTimeout(() => setter(false), 2000);
  }

  function launchDirectUpi(appId: UpiAppId) {
    const parsed = Math.max(1, Number(directAmount) || 0);
    const link = buildUpiDeepLink(appId, {
      upiId: storeInfo.upiId,
      payeeName: storeInfo.upiPayeeName,
      amount: parsed,
      note: 'Geetha Metals Payment',
    });
    const a = document.createElement('a');
    a.href = link;
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const matchesFilter = useCallback(
    (p: Product) => {
      const catOk = selectedCategory === 'All' || p.category === selectedCategory;
      if (!catOk) return false;
      if (!normalizedQuery) return true;
      return (
        p.name.toLowerCase().includes(normalizedQuery) ||
        p.category.toLowerCase().includes(normalizedQuery) ||
        p.metal.toLowerCase().includes(normalizedQuery) ||
        p.description.toLowerCase().includes(normalizedQuery) ||
        (p.badge || '').toLowerCase().includes(normalizedQuery)
      );
    },
    [selectedCategory, normalizedQuery],
  );

  // Main Products: strictly products in 'main' section (shows 6 by default, unlimited if owner adds more)
  const mainProducts = useMemo(() => {
    const filtered = products.filter(matchesFilter);
    if (selectedCategory !== 'All' || normalizedQuery) {
      return filtered.filter((p) => p.section !== 'more');
    }
    return filtered.filter((p) => p.section !== 'more');
  }, [products, matchesFilter, selectedCategory, normalizedQuery]);

  // More Products page (#/products): strictly products owner added to 'more' section
  const moreProducts = useMemo(() => {
    return products.filter((p) => p.section === 'more').filter(matchesFilter);
  }, [products, matchesFilter]);

  const wishlistProducts = useMemo(
    () => products.filter((p) => wishlist.includes(p.id)),
    [products, wishlist],
  );

  const cartCount = cart.reduce((sum, i) => sum + i.quantity, 0);
  const phoneDigits = storeInfo.phoneDisplay.replace(/\D/g, '').slice(-10) || '9620183101';
  const altPhoneDigits = storeInfo.altPhoneDisplay.replace(/\D/g, '').slice(-10) || '9443377205';

  const marqueeItems =
    storeInfo.marqueeItems && storeInfo.marqueeItems.length > 0
      ? storeInfo.marqueeItems
      : FALLBACK_STORE_INFO.marqueeItems;

  const renderSearchBar = () => (
    <section className="mx-auto max-w-7xl px-3 py-5 sm:px-6 sm:py-6">
      <div className="gm-card-3d relative flex items-center border border-[#D4A84F]/35 bg-[#12121A]/60 transition-colors focus-within:border-[#D4A84F]">
        <Search className="ml-3.5 h-4 w-4 shrink-0 text-[#D4A84F]" />
        <input
          type="search"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder={t.searchPlaceholder}
          className="w-full bg-transparent px-3 py-3 text-sm text-[#F5F2EB] placeholder:text-[#7C776F] focus:outline-none sm:py-3.5"
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => setSearchQuery('')}
            className="mr-3 p-1 text-[#A7A29A] hover:text-[#F5F2EB]"
            aria-label="Clear search"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>
    </section>
  );

  const renderMediaSlot = (label: string, subtitle: string, url: string, aspectClass = 'aspect-[16/10]') => (
    <Tilt3D maxTilt={4} glare={true}>
      <div className={`gm-card-3d group relative ${aspectClass} w-full overflow-hidden border border-[#D4A84F]/35 bg-[#12121A]/38`}>
        {url ? (
          <>
            <img
              src={url}
              alt={label}
              className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.04]"
            />
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#0F0F13]/85 to-transparent" />
            <div className="gm-text-3d absolute bottom-3 left-4 font-display text-lg font-medium text-[#F5F2EB]">
              {label}
            </div>
            {isOwner && (
              <button
                type="button"
                onClick={openMediaEditor}
                className="gm-btn-3d absolute top-3 right-3 z-20 inline-flex items-center gap-1.5 bg-[#D4A84F] px-3 py-1.5 text-[11px] font-semibold text-[#141418]"
              >
                <Pencil className="h-3 w-3" />
                Change Photo
              </button>
            )}
          </>
        ) : (
          <button
            type="button"
            onClick={() => (isOwner ? openMediaEditor() : undefined)}
            disabled={!isOwner}
            className={`relative flex h-full w-full flex-col items-center justify-center border border-dashed border-[#D4A84F]/45 bg-gradient-to-br from-[#1B1B28]/35 via-[#111118]/30 to-[#0D0D13]/45 p-6 text-center transition-colors ${
              isOwner ? 'cursor-pointer hover:border-[#E3BA68]' : 'cursor-default'
            }`}
          >
            {/* Rotating 3D orbital rings inside empty slot */}
            <div
              aria-hidden="true"
              className="gm-orb-ring pointer-events-none absolute h-36 w-36 rounded-full border border-[#D4A84F]/45 sm:h-44 sm:w-44"
            />
            <div
              aria-hidden="true"
              className="gm-orb-ring-rev pointer-events-none absolute h-24 w-24 rounded-full border border-[#CF7C4A]/40 sm:h-32 sm:w-32"
            />
            <div className="gm-card-3d relative z-10 flex h-12 w-12 items-center justify-center border border-[#D4A84F]/70 bg-[#141418]/70 text-[#F0C96F]">
              {isOwner ? <Upload className="h-5 w-5" /> : <ImageIcon className="h-5 w-5" />}
            </div>
            <div className="gm-text-3d relative z-10 mt-3 font-display text-xl font-semibold text-[#F5F2EB]">
              {label}
            </div>
            <div className="relative z-10 mt-1 text-[11px] text-[#CFCAC0]">
              {isOwner ? 'Tap to upload photo or paste URL' : subtitle}
            </div>
          </button>
        )}
      </div>
    </Tilt3D>
  );

  return (
    <div className="relative min-h-screen overflow-x-clip text-[#F5F2EB]">
      {/* LIVE 3D AMBIENT WEBSITE BACKGROUND (Floating shapes, orbital rings, embers, scroll + pointer parallax) */}
      <Ambient3DBackground />

      {/* ALL FOREGROUND CONTENT */}
      <div className="relative z-10">
        {/* 1. TOP HEADER BAR */}
        <header className="border-b border-[#D4A84F]/25 bg-[#111118]/68">
          {/* 1a. Location, phone & social links */}
          <div className="border-b border-[#23232B]/80 bg-[#0B0B10]/78">
            <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-3 gap-y-1 px-3 py-1.5 text-[10px] text-[#CFCAC0] sm:px-6 sm:py-2 sm:text-[11px]">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5">
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3 w-3 shrink-0 text-[#D4A84F]" />
                  <span>{storeInfo.headerLocation}</span>
                </span>
                <a
                  href={`tel:+91${phoneDigits}`}
                  className="inline-flex items-center gap-1 font-mono hover:text-[#D4A84F]"
                >
                  <Phone className="h-3 w-3 shrink-0 text-[#D4A84F]" />
                  {storeInfo.phoneDisplay}
                </a>
              </div>
              <div className="flex items-center gap-2.5">
                {storeInfo.instagramUrl && (
                  <a
                    href={storeInfo.instagramUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 hover:text-[#D4A84F]"
                    aria-label="Instagram"
                  >
                    <Instagram className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Instagram</span>
                  </a>
                )}
                {storeInfo.youtubeUrl && (
                  <a
                    href={storeInfo.youtubeUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 hover:text-[#D4A84F]"
                    aria-label="YouTube"
                  >
                    <Youtube className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">YouTube</span>
                  </a>
                )}
              </div>
            </div>
          </div>

          {/* 1b. Scrolling Black-and-Gold Marquee Banner */}
          <div className="gm-marquee-wrap overflow-hidden border-b border-[#D4A84F]/30 bg-[#09090C]/95 py-2">
            <div className="gm-marquee-track items-center">
              {[...marqueeItems, ...marqueeItems, ...marqueeItems, ...marqueeItems].map((item, idx) => (
                <span
                  key={`${item}-${idx}`}
                  className="mx-5 inline-flex items-center gap-5 text-[10px] font-medium tracking-[0.18em] text-[#D4A84F] uppercase whitespace-nowrap sm:mx-6 sm:gap-6 sm:text-[11px]"
                >
                  <span>{item}</span>
                  <span className="gm-diamond-pulse h-1 w-1 rotate-45 bg-[#D4A84F]" aria-hidden="true" />
                </span>
              ))}
            </div>
          </div>

          {/* 1c. Uploadable Logo Slot (NO "GM" box!) + Full Brand Name + Actions */}
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-3 py-3 sm:gap-3 sm:px-6 sm:py-3.5">
            <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
              {media.logoUrl ? (
                <button
                  type="button"
                  onClick={() => navigateTo('home')}
                  className="relative h-10 w-10 shrink-0 overflow-hidden border border-[#D4A84F]/50 bg-[#1B1B21] sm:h-12 sm:w-12"
                >
                  <img
                    src={media.logoUrl}
                    alt={storeInfo.storeName}
                    className="h-full w-full object-contain"
                  />
                </button>
              ) : isOwner ? (
                <button
                  type="button"
                  onClick={openMediaEditor}
                  className="flex h-10 w-10 shrink-0 flex-col items-center justify-center border border-dashed border-[#D4A84F]/70 bg-[#1B1B21] text-[8px] font-medium leading-tight text-[#D4A84F] hover:border-[#D4A84F] hover:bg-[#22222A] sm:h-12 sm:w-12 sm:text-[9px]"
                  title="Upload brand logo"
                >
                  <Upload className="mb-0.5 h-3 w-3" />
                  Logo
                </button>
              ) : null}

              <button
                type="button"
                onClick={() => navigateTo('home')}
                className="min-w-0 text-left"
              >
                <div className="gm-text-3d font-display text-[22px] leading-none font-bold tracking-wide text-[#F5F2EB] sm:text-3xl whitespace-nowrap">
                  {storeInfo.storeName}
                </div>
                <div className="mt-1 text-[10px] leading-tight text-[#D4A84F] sm:text-[11px] whitespace-nowrap">
                  {storeInfo.tagline}
                </div>
              </button>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              {isOwner ? (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingProduct(null);
                      setInitialAddSection(null);
                      setDashboardTab('products');
                      setDashboardOpen(true);
                    }}
                    className="inline-flex h-8 items-center gap-1 bg-[#D4A84F] px-2.5 text-[11px] font-semibold text-[#141418] hover:bg-[#E3BA68] sm:h-9 sm:px-3 sm:text-xs whitespace-nowrap"
                  >
                    <Settings className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">{t.ownerStudio}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="inline-flex h-8 w-8 items-center justify-center border border-[#2E2E38] bg-[#1B1B21] text-[#CFCAC0] hover:border-[#D4A84F] hover:text-[#D4A84F] sm:h-9 sm:w-9"
                    aria-label="Sign out"
                  >
                    <LogOut className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => setAuthModalOpen(true)}
                  className="inline-flex h-8 items-center gap-1.5 border border-[#2E2E38] bg-[#1B1B21] px-2 text-xs font-medium text-[#F5F2EB] transition-colors hover:border-[#D4A84F] hover:text-[#D4A84F] sm:h-9 sm:px-3 whitespace-nowrap"
                  aria-label={t.ownerLogin}
                >
                  <User className="h-3.5 w-3.5 text-[#D4A84F]" />
                  <span className="hidden md:inline">{t.ownerLogin}</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setWishlistOpen(true)}
                className="relative inline-flex h-8 items-center gap-1 border border-[#2E2E38] bg-[#1B1B21] px-2 text-xs font-medium text-[#F5F2EB] hover:border-[#D4A84F] sm:h-9 sm:gap-1.5 sm:px-2.5"
                aria-label={t.wishlist}
              >
                <Heart className="h-3.5 w-3.5 text-[#D4A84F] sm:h-4 sm:w-4" />
                <span className="font-mono text-[10px] tabular-nums sm:text-[11px]">{wishlist.length}</span>
              </button>

              <button
                type="button"
                onClick={() => setCartOpen(true)}
                className="relative inline-flex h-8 items-center gap-1 border border-[#D4A84F]/60 bg-[#1B1B21] px-2 text-xs font-medium text-[#F5F2EB] hover:bg-[#D4A84F] hover:text-[#141418] sm:h-9 sm:gap-1.5 sm:px-2.5"
                aria-label={t.cart}
              >
                <ShoppingBag className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                <span className="font-mono text-[10px] tabular-nums sm:text-[11px]">{cartCount}</span>
              </button>

              <button
                type="button"
                onClick={() => setCategoriesOpen(true)}
                className="inline-flex h-8 w-8 items-center justify-center border border-[#2E2E38] bg-[#1B1B21] text-[#F5F2EB] hover:border-[#D4A84F] sm:h-9 sm:w-9"
                aria-label="Open menu"
              >
                <Menu className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
              </button>
            </div>
          </div>

          {/* 1d. 3-line Categories Button (single crisp icon!) + 10-Language Selector */}
          <div className="border-t border-[#23232B] bg-[#18181E]/90">
            <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-3 py-2 sm:px-6">
              <button
                type="button"
                onClick={() => setCategoriesOpen(true)}
                className="inline-flex items-center gap-2 border border-[#2E2E38] bg-[#141418] px-3 py-1.5 text-xs font-medium text-[#F5F2EB] hover:border-[#D4A84F] hover:text-[#D4A84F] whitespace-nowrap"
              >
                <Menu className="h-3.5 w-3.5 text-[#D4A84F]" />
                <span>{t.categories}</span>
              </button>

              <div className="flex items-center gap-1.5 sm:gap-2">
                <Globe className="h-3.5 w-3.5 shrink-0 text-[#D4A84F]" />
                <select
                  value={language}
                  onChange={(e) => setLanguage(e.target.value as LanguageCode)}
                  aria-label="Select Language"
                  className="max-w-[175px] border border-[#2E2E38] bg-[#141418] px-2 py-1.5 text-xs text-[#F5F2EB] focus:border-[#D4A84F] focus:outline-none sm:max-w-none sm:px-2.5"
                >
                  {LANGUAGES.map((lang) => (
                    <option key={lang.code} value={lang.code}>
                      {lang.native} ({lang.label})
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Shimmering animated gold accent hairline */}
          <div className="gm-gold-shimmer-line h-[1px] w-full" aria-hidden="true" />
        </header>

        {/* OWNER MODE QUICK BAR */}
        {isOwner && (
          <div className="border-b border-[#D4A84F]/35 bg-[#1E1A12]/95">
            <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs sm:px-6">
              <span className="text-[#F5F2EB]">
                <strong className="text-[#D4A84F]">Owner Mode Active:</strong> Tap any slot to upload logo, photos, video, or add products.
              </span>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={openMediaEditor}
                  className="inline-flex items-center gap-1 border border-[#D4A84F]/60 px-2.5 py-1 text-[11px] font-medium text-[#D4A84F] hover:bg-[#D4A84F] hover:text-[#141418]"
                >
                  <ImageIcon className="h-3 w-3" />
                  Logo / Photos / Video
                </button>
                <button
                  type="button"
                  onClick={() => openAddProduct(null)}
                  className="inline-flex items-center gap-1 bg-[#D4A84F] px-2.5 py-1 text-[11px] font-semibold text-[#141418] hover:bg-[#E3BA68]"
                >
                  <Plus className="h-3 w-3" />
                  Add Product
                </button>
              </div>
            </div>
          </div>
        )}

        {/* DEDICATED MORE PRODUCTS PAGE (#/products) */}
        {route === 'products' ? (
          <main className="mx-auto max-w-7xl px-3 py-7 sm:px-6 sm:py-9">
            <button
              type="button"
              onClick={() => navigateTo('home')}
              className="inline-flex items-center gap-2 text-xs font-medium text-[#D4A84F] hover:text-[#E3BA68]"
            >
              <ArrowLeft className="h-4 w-4" />
              {t.backToHome}
            </button>

            <div className="mt-4 flex flex-wrap items-end justify-between gap-3 border-b border-[#2E2E38] pb-4">
              <div>
                <h1 className="font-display text-3xl font-semibold text-[#F5F2EB] sm:text-4xl">
                  {t.moreProducts}
                </h1>
                <p className="mt-1 text-xs text-[#A7A29A] sm:text-sm">{t.moreProductsDesc}</p>
              </div>
              <div className="flex items-center gap-3">
                <span className="font-mono text-xs text-[#A7A29A] tabular-nums">
                  {moreProducts.length} item(s)
                </span>
                {isOwner && (
                  <button
                    type="button"
                    onClick={() => openAddProduct('more')}
                    className="inline-flex items-center gap-1.5 bg-[#D4A84F] px-3 py-2 text-xs font-semibold text-[#141418] hover:bg-[#E3BA68]"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add to More
                  </button>
                )}
              </div>
            </div>

            {/* Category filter row */}
            <div className="mt-5 flex gap-2 overflow-x-auto pb-2">
              {(['All', ...CATEGORIES] as const).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`border px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors sm:px-3.5 sm:py-2 ${
                    selectedCategory === cat
                      ? 'border-[#D4A84F] bg-[#D4A84F] text-[#141418]'
                      : 'border-[#2E2E38] bg-[#191920]/85 text-[#CFCAC0] hover:border-[#D4A84F]'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="mt-3">
              <div className="relative flex items-center border border-[#2E2E38] bg-[#191920]/85 focus-within:border-[#D4A84F]">
                <Search className="ml-3.5 h-4 w-4 shrink-0 text-[#D4A84F]" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t.searchPlaceholder}
                  className="w-full bg-transparent px-3 py-3 text-sm text-[#F5F2EB] placeholder:text-[#7C776F] focus:outline-none"
                />
              </div>
            </div>

            {/* ALWAYS 2 PER ROW (1 1 / 1 1 ...) — unlimited, only shows added items */}
            {moreProducts.length === 0 ? (
              <div className="mt-7 border border-[#2E2E38] bg-[#191920]/80 p-10 text-center text-sm text-[#A7A29A]">
                {selectedCategory !== 'All' || normalizedQuery ? (
                  <>
                    No products match your filter.{' '}
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedCategory('All');
                        setSearchQuery('');
                      }}
                      className="text-[#D4A84F] underline"
                    >
                      Reset filters
                    </button>
                  </>
                ) : (
                  <div className="space-y-3">
                    <p>No extra products have been added to this section yet.</p>
                    {isOwner && (
                      <button
                        type="button"
                        onClick={() => openAddProduct('more')}
                        className="inline-flex items-center gap-1.5 bg-[#D4A84F] px-4 py-2 text-xs font-semibold text-[#141418] hover:bg-[#E3BA68]"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Add First Product to More Products
                      </button>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <div className="mt-6 grid grid-cols-2 gap-3 sm:gap-5">
                {moreProducts.map((product, idx) => (
                  <Reveal3D key={product.id} delayMs={Math.min(idx * 40, 200)}>
                    <ProductCard
                      product={product}
                      isOwner={isOwner}
                      isWishlisted={wishlist.includes(product.id)}
                      addToCartLabel="Add"
                      onToggleWishlist={toggleWishlist}
                      onInspect={(p) => setModalProduct(p)}
                      onQuickAdd={handleQuickAdd}
                      onEdit={(p) => {
                        setEditingProduct(p);
                        setInitialAddSection(null);
                        setDashboardTab('products');
                        setDashboardOpen(true);
                      }}
                      onDelete={(p) => setPendingDelete(p)}
                    />
                  </Reveal3D>
                ))}
              </div>
            )}
          </main>
        ) : (
          /* HOME PAGE — EXACT 1 TO 11 ORDER */
          <main>
            {/* 2. DISPLAY BANNER / INTRO STRIP (Transparent 3D stage with live rotating 3D gold cube!) */}
            <section className="relative overflow-hidden border-b border-[#D4A84F]/25 bg-gradient-to-b from-[#13131E]/28 via-transparent to-[#0D0D13]/38">
              <div className="relative mx-auto max-w-7xl px-3 py-7 sm:px-6 sm:py-10">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <h1 className="gm-text-3d font-display text-[28px] leading-tight font-bold text-[#F5F2EB] sm:text-5xl">
                      Explore Sacred &amp; Heritage Metalware
                    </h1>
                    {selectedCategory !== 'All' && (
                      <button
                        type="button"
                        onClick={() => setSelectedCategory('All')}
                        className="mt-1 text-xs font-medium text-[#D4A84F] underline underline-offset-4 hover:text-[#E3BA68]"
                      >
                        Showing {selectedCategory} · Clear filter
                      </button>
                    )}
                  </div>

                  {/* Live rotating CSS 3D Metallic Gold Cube (always visible on phone & desktop!) */}
                  <div className="gm-cube-scene mr-2 shrink-0" aria-hidden="true">
                    <div className="gm-cube-3d">
                      <div className="gm-cube-face gm-cube-front" />
                      <div className="gm-cube-face gm-cube-back" />
                      <div className="gm-cube-face gm-cube-right" />
                      <div className="gm-cube-face gm-cube-left" />
                      <div className="gm-cube-face gm-cube-top" />
                      <div className="gm-cube-face gm-cube-bottom" />
                    </div>
                  </div>
                </div>

                <div className="mt-5 flex gap-2 overflow-x-auto pb-1.5">
                  {CATEGORIES.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => handleSelectCategory(selectedCategory === cat ? 'All' : cat)}
                      className={`border px-3 py-2 text-xs font-medium whitespace-nowrap shrink-0 transition-all duration-200 sm:px-3.5 ${
                        selectedCategory === cat
                          ? 'gm-btn-3d border-[#F0C96F] bg-[#D4A84F] font-semibold text-[#141418]'
                          : 'gm-card-3d border-[#D4A84F]/30 bg-[#14141D]/55 text-[#E5E0D6] hover:border-[#D4A84F] hover:text-[#F0C96F]'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>
            </section>

            {/* 3. SHOWCASE PHOTO SLOTS (2 starter slots + UNLIMITED extra image slots added by owner) */}
            <section className="mx-auto max-w-7xl px-3 py-6 sm:px-6 sm:py-8">
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 md:gap-5">
                <Reveal3D>
                  {renderMediaSlot('Hero Photo Slot', 'Photo slot reserved for owner showcase', media.heroPhotoUrl)}
                </Reveal3D>
                <Reveal3D delayMs={80}>
                  {renderMediaSlot('Store Photo Slot', 'Photo slot reserved for showroom view', media.storePhotoUrl)}
                </Reveal3D>
                {(media.galleryPhotos || []).map((photo, idx) => (
                  <Reveal3D key={photo.id} delayMs={Math.min((idx % 4) * 50, 180)}>
                    {renderMediaSlot(
                      photo.caption || `Showcase Photo ${idx + 3}`,
                      'Added by store owner',
                      photo.url,
                    )}
                  </Reveal3D>
                ))}
              </div>
              {isOwner && (
                <div className="mt-4 flex justify-center">
                  <button
                    type="button"
                    onClick={openMediaEditor}
                    className="gm-btn-3d inline-flex items-center gap-1.5 border border-[#F0C96F] bg-[#D4A84F] px-4 py-2 text-xs font-semibold text-[#141418]"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add More Image Slots (Unlimited)
                  </button>
                </div>
              )}
            </section>

            {/* 4. 1 VIDEO SLOT (Directly below the 2 photo slots — owner uploads 1 video!) */}
            <section className="mx-auto max-w-7xl px-3 pb-2 sm:px-6">
              <Reveal3D>
                <Tilt3D maxTilt={2.5} glare={false}>
                  <div className="gm-card-3d overflow-hidden border border-[#D4A84F]/35 bg-[#12121A]/42">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#D4A84F]/25 bg-[#15151E]/65 px-4 py-2.5">
                      <div className="flex items-center gap-2 text-xs font-medium text-[#F5F2EB]">
                        <Video className="h-4 w-4 text-[#D4A84F]" />
                        <span>Store Video Slot</span>
                      </div>
                      {isOwner && (
                        <button
                          type="button"
                          onClick={openMediaEditor}
                          className="gm-btn-3d inline-flex items-center gap-1 bg-[#D4A84F] px-2.5 py-1 text-[11px] font-semibold text-[#141418]"
                        >
                          <Upload className="h-3 w-3" />
                          {media.storeVideoUrl ? 'Change Video' : 'Add Video'}
                        </button>
                      )}
                    </div>

                    <div className="relative aspect-[16/9] max-h-[420px] w-full">
                      {media.storeVideoUrl ? (
                        <video
                          src={media.storeVideoUrl}
                          controls
                          playsInline
                          className="h-full w-full bg-black object-cover"
                        />
                      ) : (
                        <button
                          type="button"
                          onClick={() => (isOwner ? openMediaEditor() : undefined)}
                          disabled={!isOwner}
                          className={`relative flex h-full w-full flex-col items-center justify-center border-t border-dashed border-[#D4A84F]/40 bg-gradient-to-br from-[#1B1B28]/30 via-[#101018]/25 to-[#0D0D13]/40 p-6 text-center transition-colors ${
                            isOwner ? 'cursor-pointer hover:border-[#E3BA68]' : 'cursor-default'
                          }`}
                        >
                          <div
                            aria-hidden="true"
                            className="gm-orb-ring-rev pointer-events-none absolute h-40 w-40 rounded-full border border-[#B8734B]/25 sm:h-52 sm:w-52"
                          />
                          <div
                            aria-hidden="true"
                            className="gm-orb-ring pointer-events-none absolute h-28 w-28 rounded-full border border-[#D4A84F]/25 sm:h-36 sm:w-36"
                          />
                          <div className="relative z-10 flex h-14 w-14 items-center justify-center border border-[#D4A84F]/55 bg-[#141418]/85 text-[#D4A84F]">
                            <Video className="h-6 w-6" />
                          </div>
                          <div className="relative z-10 mt-3 font-display text-2xl font-semibold text-[#F5F2EB]">
                            Store Video Slot
                          </div>
                          <div className="relative z-10 mt-1 text-xs text-[#A7A29A]">
                            {isOwner ? 'Tap to upload MP4 / WebM video or paste URL' : 'Showroom video coming soon'}
                          </div>
                        </button>
                      )}
                    </div>
                  </div>
                </Tilt3D>
              </Reveal3D>
            </section>

            {/* 5. SEARCH BAR (Default position: right after Video slot) */}
            {storeInfo.searchPosition !== 'above-products' && renderSearchBar()}

            {/* Optional search bar above products if owner toggled */}
            {storeInfo.searchPosition === 'above-products' && <div className="pt-4">{renderSearchBar()}</div>}

            {/* 6. MAIN PRODUCTS SECTION — ALWAYS 2 PER ROW (1 1 / 1 1 / 1 1), unlimited, NO empty slots shown */}
            <section id="main-products" className="mx-auto max-w-7xl px-3 py-5 sm:px-6 sm:py-7">
              <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[#2E2E38] pb-4">
                <div>
                  <h2 className="font-display text-3xl font-semibold text-[#F5F2EB] sm:text-4xl">
                    {selectedCategory === 'All' ? t.mainProducts : selectedCategory}
                  </h2>
                  <p className="mt-1 text-xs text-[#A7A29A]">
                    Tap any item to view full details &amp; photos.
                  </p>
                </div>
                {isOwner && (
                  <button
                    type="button"
                    onClick={() => openAddProduct('main')}
                    className="inline-flex items-center gap-1.5 bg-[#D4A84F] px-3 py-2 text-xs font-semibold text-[#141418] hover:bg-[#E3BA68]"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add to Main
                  </button>
                )}
              </div>

              {loading ? (
                <div className="mt-5 grid grid-cols-2 gap-3 sm:gap-5">
                  {[1, 2, 3, 4, 5, 6].map((n) => (
                    <div key={n} className="aspect-[3/4] animate-pulse border border-[#2E2E38] bg-[#191920]/70 sm:aspect-[4/4.2]" />
                  ))}
                </div>
              ) : mainProducts.length === 0 ? (
                <div className="mt-6 border border-[#2E2E38] bg-[#191920]/80 p-10 text-center text-sm text-[#A7A29A]">
                  {selectedCategory !== 'All' || normalizedQuery ? (
                    <>
                      No matching products found.{' '}
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedCategory('All');
                          setSearchQuery('');
                        }}
                        className="text-[#D4A84F] underline"
                      >
                        Show all products
                      </button>
                    </>
                  ) : (
                    <div className="space-y-3">
                      <p>No products in Main Products yet.</p>
                      {isOwner && (
                        <button
                          type="button"
                          onClick={() => openAddProduct('main')}
                          className="inline-flex items-center gap-1.5 bg-[#D4A84F] px-4 py-2 text-xs font-semibold text-[#141418]"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          Add First Product
                        </button>
                      )}
                    </div>
                  )}
                </div>
              ) : (
                <div className="mt-5 grid grid-cols-2 gap-3 sm:gap-5">
                  {mainProducts.map((product, idx) => (
                    <Reveal3D key={product.id} delayMs={Math.min(idx * 45, 220)}>
                      <ProductCard
                        product={product}
                        isOwner={isOwner}
                        isWishlisted={wishlist.includes(product.id)}
                        addToCartLabel="Add"
                        onToggleWishlist={toggleWishlist}
                        onInspect={(p) => setModalProduct(p)}
                        onQuickAdd={handleQuickAdd}
                        onEdit={(p) => {
                          setEditingProduct(p);
                          setInitialAddSection(null);
                          setDashboardTab('products');
                          setDashboardOpen(true);
                        }}
                        onDelete={(p) => setPendingDelete(p)}
                      />
                    </Reveal3D>
                  ))}
                </div>
              )}

              {/* 7. MORE PRODUCTS ARROW (Opens dedicated separate page showing only owner's More Products) */}
              <Reveal3D className="mt-7">
                <Tilt3D maxTilt={2.5} glare={true}>
                  <button
                    type="button"
                    onClick={() => navigateTo('products')}
                    className="gm-card-3d group flex w-full items-center justify-between border border-[#D4A84F]/55 bg-[#15151E]/62 px-5 py-4 text-left transition-colors hover:border-[#E3BA68] hover:bg-[#1E1E2A]/75 sm:px-6 sm:py-5"
                  >
                    <div>
                      <div className="gm-text-3d font-display text-2xl font-semibold text-[#F5F2EB] group-hover:text-[#F0C96F] sm:text-3xl">
                        {t.moreProducts} →
                      </div>
                      <div className="mt-0.5 text-xs text-[#CFCAC0]">
                        {t.moreProductsDesc}
                        {moreProducts.length > 0 ? ` (${moreProducts.length} items)` : ''}
                      </div>
                    </div>
                    <ArrowRight className="h-6 w-6 shrink-0 text-[#D4A84F] transition-transform duration-200 group-hover:translate-x-1.5" />
                  </button>
                </Tilt3D>
              </Reveal3D>
            </section>

            {/* 8. UPI QR CODE PHOTO SLOT + 9. UPI PAYMENT OPTIONS */}
            <section className="mx-auto max-w-7xl px-3 py-7 sm:px-6">
              <Reveal3D>
                <div className="gm-card-3d grid grid-cols-1 gap-6 border border-[#D4A84F]/35 bg-[#14141D]/62 p-5 sm:p-8 lg:grid-cols-12">
                  {/* 8. UPI QR Code Photo Slot */}
                  <div className="flex flex-col items-center justify-center lg:col-span-5">
                    <Tilt3D maxTilt={5} glare={true} className="w-full max-w-xs">
                      <div className="relative overflow-hidden border border-[#D4A84F]/55 bg-[#101014] p-2">
                        {media.upiQrUrl ? (
                          <img
                            src={media.upiQrUrl}
                            alt={`UPI QR Code for ${storeInfo.upiPayeeName}`}
                            className="aspect-square w-full bg-[#131722] object-contain"
                          />
                        ) : (
                          <div className="flex aspect-square w-full flex-col items-center justify-center p-6 text-center text-[#A7A29A]">
                            <ImageIcon className="mb-2 h-8 w-8 text-[#D4A84F]/60" />
                            <span className="text-xs">UPI QR Code Slot</span>
                          </div>
                        )}
                        {isOwner && (
                          <button
                            type="button"
                            onClick={openMediaEditor}
                            className="absolute top-3 right-3 z-20 inline-flex items-center gap-1 border border-[#D4A84F]/60 bg-[#141418]/90 px-2.5 py-1 text-[10px] font-medium text-[#D4A84F] hover:bg-[#D4A84F] hover:text-[#141418]"
                          >
                            <Pencil className="h-3 w-3" />
                            Change QR
                          </button>
                        )}
                      </div>
                    </Tilt3D>
                    <div className="mt-3 text-center text-xs text-[#A7A29A]">
                      Scan using PhonePe, Google Pay, or Paytm
                    </div>
                  </div>

                  {/* 9. UPI Payment Options */}
                  <div className="flex flex-col justify-center lg:col-span-7">
                    <div className="inline-flex items-center gap-2 text-xs font-medium tracking-wider text-[#D4A84F] uppercase">
                      <Smartphone className="h-4 w-4" />
                      {t.upiPayment}
                    </div>
                    <h2 className="mt-2 font-display text-3xl font-semibold text-[#F5F2EB]">
                      {storeInfo.upiPayeeName}
                    </h2>
                    <p className="mt-1.5 text-sm text-[#A7A29A]">
                      Pay directly from your UPI app — enter your amount and tap Google Pay, PhonePe, or Paytm.
                    </p>

                    <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border border-[#2E2E38] bg-[#141418]/90 px-4 py-3">
                      <div className="min-w-0">
                        <div className="text-[10px] tracking-wider text-[#A7A29A] uppercase">UPI ID</div>
                        <div className="truncate font-mono text-base font-medium text-[#F5F2EB]">
                          {storeInfo.upiId}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => copyText(storeInfo.upiId, setCopiedUpi)}
                        className="inline-flex items-center gap-1.5 bg-[#D4A84F] px-3.5 py-2 text-xs font-semibold text-[#141418] hover:bg-[#E3BA68] whitespace-nowrap shrink-0"
                      >
                        {copiedUpi ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                        {copiedUpi ? 'Copied!' : t.copyUpi}
                      </button>
                    </div>

                    <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-center">
                      <label htmlFor="direct-upi-amount" className="text-xs font-medium text-[#CFCAC0] whitespace-nowrap">
                        Amount (₹)
                      </label>
                      <input
                        id="direct-upi-amount"
                        type="number"
                        min={1}
                        value={directAmount}
                        onChange={(e) => setDirectAmount(e.target.value)}
                        placeholder="Enter amount"
                        className="w-full max-w-[200px] border border-[#2E2E38] bg-[#141418] px-3 py-2 font-mono text-sm text-[#F5F2EB] tabular-nums focus:border-[#D4A84F] focus:outline-none"
                      />
                      <span className="text-xs text-[#A7A29A]">
                        Preview: <span className="font-mono text-[#D4A84F]">{formatINR(Number(directAmount) || 0)}</span>
                      </span>
                    </div>

                    <div className="mt-4 grid grid-cols-3 gap-2">
                      {UPI_APPS.map((app) => (
                        <button
                          key={app.id}
                          type="button"
                          onClick={() => launchDirectUpi(app.id)}
                          className="flex flex-col items-center justify-center gap-1.5 border border-[#2E2E38] bg-[#141418] px-2 py-3 text-xs font-semibold text-[#F5F2EB] transition-colors hover:border-[#D4A84F] hover:bg-[#22222A]"
                        >
                          <span
                            className="h-2.5 w-2.5 rounded-full"
                            style={{ backgroundColor: app.accent }}
                            aria-hidden="true"
                          />
                          <span>{app.label}</span>
                        </button>
                      ))}
                    </div>

                    <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#A7A29A]">
                      <a
                        href={buildUpiDeepLink('generic', {
                          upiId: storeInfo.upiId,
                          payeeName: storeInfo.upiPayeeName,
                          amount: Math.max(1, Number(directAmount) || 0),
                          note: 'Geetha Metals Payment',
                        })}
                        className="font-medium text-[#D4A84F] underline underline-offset-2 hover:text-[#E3BA68]"
                      >
                        Open any other UPI app
                      </a>
                      <span>On desktop or if an app doesn&apos;t open, scan the QR code.</span>
                    </div>

                    <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      <a
                        href={`https://wa.me/91${phoneDigits}?text=${encodeURIComponent(
                          `Hello ${storeInfo.storeName}, I have made a UPI payment of ₹${directAmount || ''} to ${storeInfo.upiId}. Sharing the screenshot here.`,
                        )}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center justify-center gap-2 bg-[#1F8A4C] px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#26A058]"
                      >
                        <MessageCircle className="h-4 w-4" />
                        {t.whatsappScreenshot}
                      </a>
                      <a
                        href={`tel:+91${phoneDigits}`}
                        className="inline-flex items-center justify-center gap-2 border border-[#D4A84F] bg-[#141418] px-4 py-2.5 text-xs font-semibold text-[#D4A84F] transition-colors hover:bg-[#D4A84F] hover:text-[#141418]"
                      >
                        <Phone className="h-4 w-4" />
                        {t.callShop}
                      </a>
                    </div>
                  </div>
                </div>
              </Reveal3D>
            </section>

            {/* 10. 1 PHOTO SLOT (SHOP PHOTO) */}
            <section className="mx-auto max-w-7xl px-3 pb-8 sm:px-6">
              <Reveal3D>
                {renderMediaSlot(t.shopPhoto, storeInfo.headerLocation, media.shopPhotoUrl, 'aspect-[16/8]')}
              </Reveal3D>
            </section>
          </main>
        )}

        {/* 11. STORE & OWNER DETAILS FOOTER */}
        <footer className="border-t border-[#D4A84F]/25 bg-[#0B0B11]/72 text-[#CFCAC0]">
          <div className="gm-gold-shimmer-line h-[1px] w-full" aria-hidden="true" />
          <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
            <div className="grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-3">
              <div>
                <h3 className="font-display text-2xl font-semibold text-[#F5F2EB]">
                  {storeInfo.storeName}
                </h3>
                <p className="mt-1 text-xs text-[#D4A84F]">{storeInfo.tagline}</p>
                <p className="mt-3 text-xs text-[#A7A29A]">
                  Proprietor: <span className="text-[#F5F2EB]">{storeInfo.ownerName}</span>
                </p>
                <div className="mt-4 flex items-center gap-3">
                  {storeInfo.instagramUrl && (
                    <a
                      href={storeInfo.instagramUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex h-8 w-8 items-center justify-center border border-[#2E2E38] bg-[#1B1B21] text-[#CFCAC0] hover:border-[#D4A84F] hover:text-[#D4A84F]"
                      aria-label="Instagram"
                    >
                      <Instagram className="h-4 w-4" />
                    </a>
                  )}
                  {storeInfo.youtubeUrl && (
                    <a
                      href={storeInfo.youtubeUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex h-8 w-8 items-center justify-center border border-[#2E2E38] bg-[#1B1B21] text-[#CFCAC0] hover:border-[#D4A84F] hover:text-[#D4A84F]"
                      aria-label="YouTube"
                    >
                      <Youtube className="h-4 w-4" />
                    </a>
                  )}
                </div>
              </div>

              <div>
                <div className="text-xs font-semibold tracking-wider text-[#D4A84F] uppercase">
                  {t.storeDetails}
                </div>
                <p className="mt-3 flex items-start gap-2 text-xs leading-relaxed text-[#CFCAC0]">
                  <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#D4A84F]" />
                  <span>{storeInfo.address}</span>
                </p>
                <button
                  type="button"
                  onClick={() => copyText(storeInfo.address, setCopiedAddress)}
                  className="mt-2.5 inline-flex items-center gap-1.5 border border-[#2E2E38] bg-[#1B1B21] px-3 py-1.5 text-[11px] font-medium text-[#F5F2EB] hover:border-[#D4A84F] hover:text-[#D4A84F]"
                >
                  {copiedAddress ? <Check className="h-3 w-3 text-[#D4A84F]" /> : <Copy className="h-3 w-3 text-[#D4A84F]" />}
                  {copiedAddress ? 'Address Copied!' : t.copyAddress}
                </button>
                <p className="mt-3 flex items-center gap-2 text-xs text-[#CFCAC0]">
                  <Clock className="h-3.5 w-3.5 shrink-0 text-[#D4A84F]" />
                  <span>{storeInfo.hours}</span>
                </p>
                <a
                  href={`mailto:${storeInfo.email}`}
                  className="mt-2 flex items-center gap-2 text-xs text-[#CFCAC0] hover:text-[#D4A84F]"
                >
                  <Mail className="h-3.5 w-3.5 shrink-0 text-[#D4A84F]" />
                  <span>{storeInfo.email}</span>
                </a>
              </div>

              <div>
                <div className="text-xs font-semibold tracking-wider text-[#D4A84F] uppercase">
                  Contact &amp; Quick Actions
                </div>
                <div className="mt-3 space-y-2 text-xs">
                  <a
                    href={`tel:+91${phoneDigits}`}
                    className="flex items-center gap-2 font-mono text-[#F5F2EB] hover:text-[#D4A84F]"
                  >
                    <Phone className="h-3.5 w-3.5 text-[#D4A84F]" />
                    <span>Primary: {storeInfo.phoneDisplay}</span>
                  </a>
                  <a
                    href={`tel:+91${altPhoneDigits}`}
                    className="flex items-center gap-2 font-mono text-[#CFCAC0] hover:text-[#D4A84F]"
                  >
                    <Phone className="h-3.5 w-3.5 text-[#D4A84F]" />
                    <span>Alternate: {storeInfo.altPhoneDisplay}</span>
                  </a>
                </div>
                <div className="mt-4 flex flex-wrap gap-2">
                  <a
                    href={`tel:+91${phoneDigits}`}
                    className="inline-flex items-center gap-1.5 bg-[#D4A84F] px-3.5 py-2 text-xs font-semibold text-[#141418] hover:bg-[#E3BA68]"
                  >
                    <Phone className="h-3.5 w-3.5" />
                    {t.callStore}
                  </a>
                  <a
                    href={`https://wa.me/91${phoneDigits}?text=${encodeURIComponent(
                      `Hello ${storeInfo.storeName}, I would like to enquire about your products.`,
                    )}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 bg-[#1F8A4C] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#26A058]"
                  >
                    <MessageCircle className="h-3.5 w-3.5" />
                    {t.whatsappChat}
                  </a>
                </div>
              </div>
            </div>

            <div className="mt-8 flex flex-wrap items-center justify-between gap-2 border-t border-[#23232B] pt-5 text-[11px] text-[#7C776F]">
              <span>© {new Date().getFullYear()} {storeInfo.storeName}, Malleshwaram, Bengaluru.</span>
              <button
                type="button"
                onClick={() => (isOwner ? setDashboardOpen(true) : setAuthModalOpen(true))}
                className="text-[#A7A29A] underline underline-offset-4 hover:text-[#D4A84F]"
              >
                {isOwner ? 'Open Owner Edit Dashboard' : 'Owner Login'}
              </button>
            </div>
          </div>
        </footer>
      </div>

      {/* CATEGORIES SLIDE-OUT DRAWER (LEFT) */}
      {categoriesOpen && (
        <div
          className="gm-animate-fade fixed inset-0 z-50 flex justify-start bg-[#09090C]/75"
          role="dialog"
          aria-modal="true"
          aria-label="Categories"
          onClick={(e) => {
            if (e.target === e.currentTarget) setCategoriesOpen(false);
          }}
        >
          <div className="gm-animate-drawer-left flex h-full w-full max-w-xs flex-col border-r border-[#2E2E38] bg-[#1B1B21] text-[#F5F2EB]">
            <div className="flex items-center justify-between border-b border-[#2E2E38] px-5 py-4">
              <span className="font-display text-2xl font-semibold">{t.categories}</span>
              <button
                type="button"
                onClick={() => setCategoriesOpen(false)}
                className="p-1 text-[#A7A29A] hover:text-[#F5F2EB]"
                aria-label="Close categories"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-3">
              <button
                type="button"
                onClick={() => handleSelectCategory('All')}
                className={`mb-1 flex w-full items-center justify-between px-3.5 py-2.5 text-left text-sm ${
                  selectedCategory === 'All'
                    ? 'bg-[#D4A84F] font-semibold text-[#141418]'
                    : 'text-[#CFCAC0] hover:bg-[#22222A]'
                }`}
              >
                <span>All Products</span>
                <span className="font-mono text-xs tabular-nums">{products.length}</span>
              </button>
              {CATEGORIES.map((cat) => {
                const count = products.filter((p) => p.category === cat).length;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => handleSelectCategory(cat)}
                    className={`mb-1 flex w-full items-center justify-between px-3.5 py-2.5 text-left text-sm ${
                      selectedCategory === cat
                        ? 'bg-[#D4A84F] font-semibold text-[#141418]'
                        : 'text-[#CFCAC0] hover:bg-[#22222A]'
                    }`}
                  >
                    <span>{cat}</span>
                    <span className="font-mono text-xs tabular-nums opacity-75">{count}</span>
                  </button>
                );
              })}

              <div className="mt-4 border-t border-[#2E2E38] pt-4">
                <button
                  type="button"
                  onClick={() => navigateTo('products')}
                  className="flex w-full items-center justify-between border border-[#D4A84F]/50 bg-[#141418] px-3.5 py-2.5 text-xs font-medium text-[#D4A84F] hover:bg-[#D4A84F] hover:text-[#141418]"
                >
                  <span>{t.moreProducts}</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* WISHLIST SLIDE-OUT DRAWER (RIGHT) */}
      {wishlistOpen && (
        <div
          className="gm-animate-fade fixed inset-0 z-50 flex justify-end bg-[#09090C]/75"
          role="dialog"
          aria-modal="true"
          aria-label="Wishlist"
          onClick={(e) => {
            if (e.target === e.currentTarget) setWishlistOpen(false);
          }}
        >
          <div className="gm-animate-drawer-right flex h-full w-full max-w-md flex-col border-l border-[#2E2E38] bg-[#1B1B21] text-[#F5F2EB]">
            <div className="flex items-center justify-between border-b border-[#2E2E38] px-6 py-4">
              <span className="font-display text-2xl font-semibold">
                {t.wishlist} ({wishlistProducts.length})
              </span>
              <button
                type="button"
                onClick={() => setWishlistOpen(false)}
                className="p-1 text-[#A7A29A] hover:text-[#F5F2EB]"
                aria-label="Close wishlist"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-5">
              {wishlistProducts.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center text-center">
                  <Heart className="mb-2 h-8 w-8 text-[#D4A84F]/60" />
                  <p className="font-display text-xl text-[#F5F2EB]">Your wishlist is empty</p>
                  <p className="mt-1 text-xs text-[#A7A29A]">
                    Tap the heart icon on any product to save it here.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {wishlistProducts.map((p) => (
                    <div key={p.id} className="flex gap-3 border border-[#2E2E38] bg-[#141418] p-3">
                      <img
                        src={p.imageUrl}
                        alt={p.name}
                        className="h-20 w-24 shrink-0 bg-[#101014] object-cover"
                      />
                      <div className="flex min-w-0 flex-1 flex-col">
                        <button
                          type="button"
                          onClick={() => {
                            setWishlistOpen(false);
                            setModalProduct(p);
                          }}
                          className="truncate text-left font-display text-lg font-semibold text-[#F5F2EB] hover:text-[#D4A84F]"
                        >
                          {p.name}
                        </button>
                        <div className="font-mono text-xs text-[#D4A84F]">
                          {formatPrice(p.price, p.priceFormat)}
                        </div>
                        <div className="mt-auto flex items-center gap-2 pt-2">
                          <button
                            type="button"
                            onClick={() => handleQuickAdd(p)}
                            className="bg-[#D4A84F] px-3 py-1 text-[11px] font-semibold text-[#141418] hover:bg-[#E3BA68]"
                          >
                            {t.addToCart}
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleWishlist(p.id)}
                            className="p-1 text-[#A7A29A] hover:text-[#E06C65]"
                            aria-label="Remove from wishlist"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* FULL PRODUCT DETAIL PAGE (Big Photo + Details + % Discount + All Products 2-per-row Grid) */}
      {modalProduct && (
        <ProductModal
          product={modalProduct}
          allProducts={products}
          isOwner={isOwner}
          wishlistIds={wishlist}
          onToggleWishlist={toggleWishlist}
          onSelectProduct={(picked) => setModalProduct(picked)}
          onQuickAdd={handleQuickAdd}
          onEditProduct={(picked) => {
            setEditingProduct(picked);
            setInitialAddSection(null);
            setDashboardTab('products');
            setDashboardOpen(true);
          }}
          onDeleteProduct={(picked) => setPendingDelete(picked)}
          onClose={() => setModalProduct(null)}
          onAddToCart={handleAddToCart}
        />
      )}

      {/* CART & DIRECT UPI CHECKOUT DRAWER */}
      <CartDrawer
        open={cartOpen}
        items={cart}
        storeInfo={storeInfo}
        onClose={() => setCartOpen(false)}
        onUpdateQty={handleUpdateQty}
        onRemove={handleRemoveItem}
        onOrderConfirmed={handleOrderConfirmed}
      />

      {/* OWNER AUTH MODAL */}
      <OwnerAuthModal
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        onAuthenticated={handleAuthenticated}
      />

      {/* OWNER EDIT DASHBOARD */}
      {ownerToken && (
        <OwnerDashboardDrawer
          open={dashboardOpen}
          initialTab={dashboardTab}
          initialAddSection={initialAddSection}
          editingProduct={editingProduct}
          ownerToken={ownerToken}
          products={products}
          media={media}
          storeInfo={storeInfo}
          onClose={() => {
            setDashboardOpen(false);
            setEditingProduct(null);
            setInitialAddSection(null);
          }}
          onRefreshStore={refreshStore}
          onTokenRotated={setOwnerToken}
          onLogout={handleLogout}
          onClearEditingProduct={() => {
            setEditingProduct(null);
            setInitialAddSection(null);
          }}
        />
      )}

      {/* INLINE DELETE CONFIRMATION MODAL */}
      {pendingDelete && (
        <div
          className="gm-animate-fade fixed inset-0 z-50 flex items-center justify-center bg-[#09090C]/80 p-4"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setPendingDelete(null);
          }}
        >
          <div className="gm-animate-pop w-full max-w-sm border border-[#2E2E38] bg-[#1B1B21] p-6 text-[#F5F2EB]">
            <h3 className="font-display text-2xl font-semibold">Delete Product?</h3>
            <p className="mt-2 text-xs text-[#A7A29A]">
              Are you sure you want to remove <strong className="text-[#F5F2EB]">{pendingDelete.name}</strong> from your store?
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPendingDelete(null)}
                className="border border-[#2E2E38] px-4 py-2 text-xs text-[#F5F2EB] hover:bg-[#22222A]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteProduct}
                className="bg-[#B94A48] px-4 py-2 text-xs font-semibold text-white hover:bg-[#CE5856]"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TOAST */}
      {toast && (
        <div
          role="status"
          className="gm-animate-pop fixed bottom-5 left-1/2 z-[60] -translate-x-1/2 border border-[#D4A84F]/60 bg-[#141418] px-4 py-2.5 text-xs font-medium text-[#F5F2EB] shadow-xl"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
