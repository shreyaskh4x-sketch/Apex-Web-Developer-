import { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Image as ImageIcon,
  KeyRound,
  Package,
  Pencil,
  Plus,
  ShoppingBag,
  Store,
  Trash2,
  Upload,
  Video,
  X,
} from 'lucide-react';
import type {
  GalleryPhoto,
  MediaSlots,
  MetalFinish,
  ModelPreset,
  Order,
  OrderStatus,
  PriceFormat,
  Product,
  ProductCategory,
  ProductPhoto,
  ProductSection,
  SearchPosition,
  StoreInfo,
} from '../../shared/types';
import {
  BUILTIN_PRODUCT_IMAGES,
  CATEGORIES,
  formatINR,
  formatPrice,
  METAL_LABELS,
  MODEL_PRESET_LABELS,
} from '../utils/format';

export type OwnerTab = 'products' | 'media' | 'orders' | 'store' | 'password';

interface OwnerDashboardDrawerProps {
  open: boolean;
  initialTab?: OwnerTab;
  initialAddSection?: ProductSection | null;
  editingProduct: Product | null;
  ownerToken: string;
  products: Product[];
  media: MediaSlots;
  storeInfo: StoreInfo;
  onClose: () => void;
  onRefreshStore: () => Promise<void>;
  onTokenRotated: (token: string) => void;
  onLogout: () => void;
  onClearEditingProduct: () => void;
}

const ORDER_STATUSES: OrderStatus[] = [
  'Confirmed',
  'Preparing',
  'Ready for Pickup',
  'Out for Delivery',
  'Delivered',
  'Cancelled',
];

function makePhotoId(): string {
  return `ph-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function readFileAsOptimizedDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read file.'));
    reader.onload = () => {
      const raw = String(reader.result || '');
      if (file.type === 'image/gif') {
        resolve(raw);
        return;
      }
      const img = new Image();
      img.onerror = () => resolve(raw);
      img.onload = () => {
        const maxSide = 1400;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        if (scale >= 1 && file.size < 1.2 * 1024 * 1024) {
          resolve(raw);
          return;
        }
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(raw);
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.86));
      };
      img.src = raw;
    };
    reader.readAsDataURL(file);
  });
}

function readFileAsRawDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read file.'));
    reader.onload = () => resolve(String(reader.result || ''));
    reader.readAsDataURL(file);
  });
}

function blankProductDraft(section: ProductSection = 'main'): Partial<Product> {
  const defaultUrl = BUILTIN_PRODUCT_IMAGES[0].url;
  return {
    name: '',
    sku: '',
    category: 'Brass',
    metal: 'brass',
    modelPreset: 'kalash',
    section,
    priceFormat: 'inr',
    badge: '',
    price: 1500,
    compareAtPrice: undefined,
    stock: 10,
    weightGrams: 600,
    gauge: 'Heavy Gauge Solid Metal',
    dimensions: '16 cm H × 12 cm Ø',
    description: '',
    careNote: 'Clean gently with mild paste, rinse, and wipe completely dry.',
    imageUrl: defaultUrl,
    photos: [{ id: makePhotoId(), url: defaultUrl, title: 'Main View', detail: '', price: 1500 }],
    featured: true,
    variants: [{ label: 'Standard', price: 1500, weightGrams: 600, dimensions: '16 cm H × 12 cm Ø' }],
  };
}

const IMAGE_SLOT_CONFIG: Array<{
  key: Exclude<keyof MediaSlots, 'storeVideoUrl' | 'galleryPhotos'>;
  label: string;
  hint: string;
}> = [
  { key: 'logoUrl', label: 'Brand Logo Photo Slot', hint: 'Square or compact horizontal mark shown in the header bar.' },
  { key: 'heroPhotoUrl', label: 'Hero Photo Slot (Slot 1)', hint: 'First showcase image below the category intro strip.' },
  { key: 'storePhotoUrl', label: 'Store Photo Slot (Slot 2)', hint: 'Second showcase image paired next to the hero photo.' },
  { key: 'upiQrUrl', label: 'UPI QR Code Photo Slot', hint: 'Shown in the Direct UPI section above store details.' },
  { key: 'shopPhotoUrl', label: 'Shop Photo Slot (Footer Top)', hint: 'Storefront photo displayed right above Store & Owner Details.' },
];

export function OwnerDashboardDrawer({
  open,
  initialTab = 'products',
  initialAddSection = null,
  editingProduct,
  ownerToken,
  products,
  media,
  storeInfo,
  onClose,
  onRefreshStore,
  onTokenRotated,
  onLogout,
  onClearEditingProduct,
}: OwnerDashboardDrawerProps) {
  const [tab, setTab] = useState<OwnerTab>(initialTab);
  const [draft, setDraft] = useState<Partial<Product> | null>(null);
  const [draftId, setDraftId] = useState<string | null>(null);
  const [pickSectionOpen, setPickSectionOpen] = useState(false);
  const [newPhotoUrl, setNewPhotoUrl] = useState('');
  const [uploadingPhotos, setUploadingPhotos] = useState(false);

  const [mediaDraft, setMediaDraft] = useState<MediaSlots>(media);
  const [uploadingSlot, setUploadingSlot] = useState<Exclude<keyof MediaSlots, 'galleryPhotos'> | null>(null);
  const [uploadingGallery, setUploadingGallery] = useState(false);
  const [newGalleryUrl, setNewGalleryUrl] = useState('');

  const [storeDraft, setStoreDraft] = useState<StoreInfo>(storeInfo);
  const [marqueeText, setMarqueeText] = useState(storeInfo.marqueeItems.join(', '));
  const [orders, setOrders] = useState<Order[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');

  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'error'; text: string } | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setTab(initialTab);
      setMediaDraft({
        ...media,
        galleryPhotos: Array.isArray(media.galleryPhotos)
          ? media.galleryPhotos.map((g) => ({ ...g }))
          : [],
      });
      setStoreDraft(storeInfo);
      setMarqueeText(storeInfo.marqueeItems.join(', '));
      setFeedback(null);
      if (editingProduct) {
        setDraftId(editingProduct.id);
        setDraft({
          ...editingProduct,
          photos:
            editingProduct.photos && editingProduct.photos.length > 0
              ? editingProduct.photos.map((ph) => ({ ...ph }))
              : [
                  {
                    id: makePhotoId(),
                    url: editingProduct.imageUrl,
                    title: editingProduct.name,
                    price: editingProduct.price,
                  },
                ],
          variants: editingProduct.variants.map((v) => ({ ...v })),
        });
        setTab('products');
      } else if (initialAddSection) {
        setDraftId(null);
        setPickSectionOpen(false);
        setDraft(blankProductDraft(initialAddSection));
        setTab('products');
      } else {
        setDraftId(null);
        setDraft(null);
        setPickSectionOpen(false);
      }
    }
  }, [open, initialTab, initialAddSection, editingProduct, storeInfo, media]);

  useEffect(() => {
    if (!open || tab !== 'orders') return;
    setOrdersLoading(true);
    fetch('/api/orders', {
      headers: { Authorization: `Bearer ${ownerToken}` },
    })
      .then((r) => {
        if (r.status === 401) {
          onLogout();
          throw new Error('Unauthorized');
        }
        return r.json();
      })
      .then((data) => {
        if (Array.isArray(data.orders)) setOrders(data.orders);
      })
      .catch(() => {})
      .finally(() => setOrdersLoading(false));
  }, [open, tab, ownerToken, onLogout]);

  if (!open) return null;

  const draftPhotos: ProductPhoto[] = draft?.photos || [];
  const inputCls =
    'w-full border border-[#2E2E38] bg-[#141418] px-3 py-2 text-sm text-[#F5F2EB] placeholder:text-[#6E6A63] focus:border-[#D4A84F] focus:outline-none';

  function updatePhotoField(id: string, patch: Partial<ProductPhoto>) {
    setDraft((prev) => {
      if (!prev) return prev;
      const next = (prev.photos || []).map((ph) => (ph.id === id ? { ...ph, ...patch } : ph));
      return { ...prev, photos: next, imageUrl: next[0]?.url || prev.imageUrl };
    });
  }

  function removePhoto(id: string) {
    setDraft((prev) => {
      if (!prev) return prev;
      const next = (prev.photos || []).filter((ph) => ph.id !== id);
      return { ...prev, photos: next, imageUrl: next[0]?.url || prev.imageUrl };
    });
  }

  function movePhoto(idx: number, dir: -1 | 1) {
    setDraft((prev) => {
      if (!prev) return prev;
      const next = [...(prev.photos || [])];
      const target = idx + dir;
      if (target < 0 || target >= next.length) return prev;
      [next[idx], next[target]] = [next[target], next[idx]];
      return { ...prev, photos: next, imageUrl: next[0]?.url || prev.imageUrl };
    });
  }

  function setCoverPhoto(idx: number) {
    setDraft((prev) => {
      if (!prev) return prev;
      const next = [...(prev.photos || [])];
      const [picked] = next.splice(idx, 1);
      if (!picked) return prev;
      next.unshift(picked);
      return { ...prev, photos: next, imageUrl: picked.url };
    });
  }

  function addPhotoEntry(url: string, title = '') {
    const clean = url.trim();
    if (!clean) return;
    setDraft((prev) => {
      if (!prev) return prev;
      const next = [
        ...(prev.photos || []),
        {
          id: makePhotoId(),
          url: clean,
          title: title || `Photo ${(prev.photos || []).length + 1}`,
          detail: '',
          price: prev.price,
        },
      ];
      return { ...prev, photos: next, imageUrl: next[0]?.url || clean };
    });
  }

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setUploadingPhotos(true);
    setFeedback(null);
    let uploadedCount = 0;
    try {
      for (const file of Array.from(files)) {
        const dataUrl = await readFileAsOptimizedDataUrl(file);
        const resp = await fetch('/api/uploads', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${ownerToken}`,
          },
          body: JSON.stringify({ dataUrl }),
        });
        if (resp.status === 401) {
          onLogout();
          return;
        }
        const data = await resp.json();
        if (resp.ok && data.url) {
          const cleanName = file.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').slice(0, 60);
          addPhotoEntry(data.url, cleanName);
          uploadedCount += 1;
        } else {
          setFeedback({ type: 'error', text: data.error || `Failed to upload ${file.name}.` });
        }
      }
      if (uploadedCount > 0) {
        setFeedback({ type: 'ok', text: `Added ${uploadedCount} photo(s). Enter details & price below.` });
      }
    } catch {
      setFeedback({ type: 'error', text: 'Failed to upload one or more photos.' });
    } finally {
      setUploadingPhotos(false);
      e.target.value = '';
    }
  }

  function addGalleryPhoto(url: string, caption = '') {
    const clean = url.trim();
    if (!clean) return;
    setMediaDraft((prev) => ({
      ...prev,
      galleryPhotos: [
        ...(prev.galleryPhotos || []),
        {
          id: `gp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          url: clean,
          caption: caption.trim(),
        },
      ],
    }));
  }

  function updateGalleryCaption(id: string, caption: string) {
    setMediaDraft((prev) => ({
      ...prev,
      galleryPhotos: (prev.galleryPhotos || []).map((g) => (g.id === id ? { ...g, caption } : g)),
    }));
  }

  function removeGalleryPhoto(id: string) {
    setMediaDraft((prev) => ({
      ...prev,
      galleryPhotos: (prev.galleryPhotos || []).filter((g) => g.id !== id),
    }));
  }

  function moveGalleryPhoto(index: number, dir: -1 | 1) {
    setMediaDraft((prev) => {
      const next = [...(prev.galleryPhotos || [])];
      const target = index + dir;
      if (target < 0 || target >= next.length) return prev;
      [next[index], next[target]] = [next[target], next[index]];
      return { ...prev, galleryPhotos: next };
    });
  }

  async function handleGalleryMultiUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    setUploadingGallery(true);
    setFeedback(null);
    let added = 0;
    try {
      for (const file of files) {
        const dataUrl = await readFileAsOptimizedDataUrl(file);
        const resp = await fetch('/api/uploads', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${ownerToken}`,
          },
          body: JSON.stringify({ dataUrl }),
        });
        if (resp.status === 401) {
          onLogout();
          return;
        }
        const data = await resp.json();
        if (resp.ok && data.url) {
          const cleanName = file.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').slice(0, 60);
          addGalleryPhoto(data.url, cleanName);
          added += 1;
        }
      }
      if (added > 0) {
        setFeedback({
          type: 'ok',
          text: `Added ${added} image slot(s). Click "Save Media Slots" to publish.`,
        });
      }
    } catch {
      setFeedback({ type: 'error', text: 'Failed to upload one or more showcase photos.' });
    } finally {
      setUploadingGallery(false);
      e.target.value = '';
    }
  }

  async function handleMediaSlotUpload(
    slot: Exclude<keyof MediaSlots, 'galleryPhotos'>,
    e: React.ChangeEvent<HTMLInputElement>,
  ) {
    const file = e.target.files?.[0];
    if (!file) return;
    const isVideo = slot === 'storeVideoUrl';
    if (isVideo && file.size > 26 * 1024 * 1024) {
      setFeedback({ type: 'error', text: 'Video file must be under 26 MB (MP4 or WebM).' });
      e.target.value = '';
      return;
    }
    setUploadingSlot(slot);
    setFeedback(null);
    try {
      const dataUrl = isVideo ? await readFileAsRawDataUrl(file) : await readFileAsOptimizedDataUrl(file);
      const resp = await fetch('/api/uploads', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${ownerToken}`,
        },
        body: JSON.stringify({ dataUrl }),
      });
      if (resp.status === 401) {
        onLogout();
        return;
      }
      const data = await resp.json();
      if (resp.ok && data.url) {
        setMediaDraft((prev) => ({ ...prev, [slot]: data.url }));
        setFeedback({ type: 'ok', text: `Uploaded ${isVideo ? 'video' : 'photo'}! Click "Save Media Slots" to publish.` });
      } else {
        setFeedback({ type: 'error', text: data.error || 'Upload failed.' });
      }
    } catch {
      setFeedback({ type: 'error', text: 'Network error while uploading media.' });
    } finally {
      setUploadingSlot(null);
      e.target.value = '';
    }
  }

  async function saveMediaSlots(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setFeedback(null);
    try {
      const [mediaResp, infoResp] = await Promise.all([
        fetch('/api/media', {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${ownerToken}`,
          },
          body: JSON.stringify(mediaDraft),
        }),
        fetch('/api/store-info', {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${ownerToken}`,
          },
          body: JSON.stringify({ ...storeDraft, searchPosition: storeDraft.searchPosition }),
        }),
      ]);
      if (mediaResp.status === 401 || infoResp.status === 401) {
        onLogout();
        return;
      }
      if (!mediaResp.ok) {
        const d = await mediaResp.json();
        setFeedback({ type: 'error', text: d.error || 'Could not save media slots.' });
        return;
      }
      await onRefreshStore();
      setFeedback({ type: 'ok', text: 'All media slots and search bar position saved.' });
    } catch {
      setFeedback({ type: 'error', text: 'Network error while saving media.' });
    } finally {
      setBusy(false);
    }
  }

  async function saveProduct(e: React.FormEvent) {
    e.preventDefault();
    if (!draft) return;
    setBusy(true);
    setFeedback(null);
    try {
      const photosToSave =
        draft.photos && draft.photos.length > 0
          ? draft.photos
          : [
              {
                id: makePhotoId(),
                url: draft.imageUrl || BUILTIN_PRODUCT_IMAGES[0].url,
                title: draft.name || 'Main Photo',
                price: Number(draft.price || 1000),
              },
            ];
      const section: ProductSection = draft.section === 'more' ? 'more' : 'main';
      const payload = {
        ...draft,
        section,
        priceFormat: (draft.priceFormat || 'inr') as PriceFormat,
        featured: section === 'main',
        imageUrl: photosToSave[0].url,
        photos: photosToSave,
        variants:
          draft.variants && draft.variants.length > 0
            ? draft.variants
            : [
                {
                  label: 'Standard',
                  price: Number(draft.price || 1000),
                  weightGrams: Number(draft.weightGrams || 500),
                  dimensions: draft.dimensions || 'Standard',
                },
              ],
      };
      const url = draftId ? `/api/products/${draftId}` : '/api/products';
      const method = draftId ? 'PUT' : 'POST';
      const resp = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${ownerToken}`,
        },
        body: JSON.stringify(payload),
      });
      if (resp.status === 401) {
        onLogout();
        return;
      }
      const data = await resp.json();
      if (!resp.ok) {
        setFeedback({ type: 'error', text: data.error || 'Could not save product.' });
        return;
      }
      await onRefreshStore();
      setFeedback({ type: 'ok', text: draftId ? 'Product updated.' : 'New product added to storefront.' });
      setDraft(null);
      setDraftId(null);
      onClearEditingProduct();
    } catch {
      setFeedback({ type: 'error', text: 'Network error while saving product.' });
    } finally {
      setBusy(false);
    }
  }

  async function deleteProduct(id: string) {
    setBusy(true);
    setFeedback(null);
    try {
      const resp = await fetch(`/api/products/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${ownerToken}` },
      });
      if (resp.status === 401) {
        onLogout();
        return;
      }
      if (!resp.ok) {
        const data = await resp.json();
        setFeedback({ type: 'error', text: data.error || 'Could not delete product.' });
        return;
      }
      setConfirmDeleteId(null);
      await onRefreshStore();
      setFeedback({ type: 'ok', text: 'Product removed.' });
    } finally {
      setBusy(false);
    }
  }

  async function saveStoreInfo(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setFeedback(null);
    try {
      const marqueeItems = marqueeText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const resp = await fetch('/api/store-info', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${ownerToken}`,
        },
        body: JSON.stringify({ ...storeDraft, marqueeItems }),
      });
      if (resp.status === 401) {
        onLogout();
        return;
      }
      const data = await resp.json();
      if (!resp.ok) {
        setFeedback({ type: 'error', text: data.error || 'Could not update store details.' });
        return;
      }
      await onRefreshStore();
      setFeedback({ type: 'ok', text: 'Store details & UPI settings saved.' });
    } finally {
      setBusy(false);
    }
  }

  async function updateOrderStatus(orderId: string, status: OrderStatus) {
    try {
      const resp = await fetch(`/api/orders/${orderId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${ownerToken}`,
        },
        body: JSON.stringify({ status }),
      });
      if (resp.status === 401) {
        onLogout();
        return;
      }
      const data = await resp.json();
      if (resp.ok && data.order) {
        setOrders((prev) => prev.map((o) => (o.id === orderId ? data.order : o)));
        setFeedback({ type: 'ok', text: `Order ${orderId} updated to ${status}.` });
      }
    } catch {
      setFeedback({ type: 'error', text: 'Failed to update order status.' });
    }
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    if (newPassword.length < 8) {
      setFeedback({ type: 'error', text: 'New password must be at least 8 characters.' });
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setFeedback({ type: 'error', text: 'New passwords do not match.' });
      return;
    }
    setBusy(true);
    try {
      const resp = await fetch('/api/auth/change-password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${ownerToken}`,
        },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        setFeedback({ type: 'error', text: data.error || 'Could not change password.' });
        return;
      }
      onTokenRotated(data.token);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      setFeedback({ type: 'ok', text: 'Owner password updated successfully.' });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="gm-animate-fade fixed inset-0 z-50 flex justify-end bg-[#09090C]/75"
      role="dialog"
      aria-modal="true"
      aria-label="Owner Edit Dashboard"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="gm-animate-drawer-right flex h-full w-full max-w-2xl flex-col border-l border-[#2E2E38] bg-[#1B1B21] text-[#F5F2EB]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#2E2E38] bg-[#141418] px-6 py-4">
          <div>
            <div className="text-[11px] font-medium tracking-wider text-[#D4A84F] uppercase">
              Owner Edit Dashboard
            </div>
            <h2 className="font-display text-2xl font-semibold text-[#F5F2EB]">
              Manage {storeInfo.storeName}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-9 w-9 items-center justify-center text-[#A7A29A] hover:text-[#F5F2EB]"
            aria-label="Close owner dashboard"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex items-center gap-1 overflow-x-auto border-b border-[#2E2E38] bg-[#141418] px-4 py-2">
          {(
            [
              { id: 'products', label: 'Products', icon: Package },
              { id: 'media', label: 'Media Slots', icon: ImageIcon },
              { id: 'store', label: 'Store Info', icon: Store },
              { id: 'orders', label: 'Orders', icon: ShoppingBag },
              { id: 'password', label: 'Password', icon: KeyRound },
            ] as const
          ).map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                setTab(id);
                setFeedback(null);
              }}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                tab === id
                  ? 'bg-[#D4A84F] text-[#141418]'
                  : 'text-[#A7A29A] hover:bg-[#22222A] hover:text-[#F5F2EB]'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {label}
            </button>
          ))}
        </div>

        {feedback && (
          <div
            className={`border-b px-6 py-2.5 text-xs ${
              feedback.type === 'ok'
                ? 'border-[#D4A84F]/40 bg-[#D4A84F]/10 text-[#F5F2EB]'
                : 'border-[#B94A48]/50 bg-[#B94A48]/15 text-[#F2A4A2]'
            }`}
          >
            {feedback.text}
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6">
          {/* PRODUCTS LIST */}
          {tab === 'products' && !draft && (
            <div>
              <div className="mb-4 flex items-center justify-between gap-4">
                <div>
                  <h3 className="font-display text-2xl font-semibold text-[#F5F2EB]">
                    Catalog ({products.length})
                  </h3>
                  <p className="text-xs text-[#A7A29A]">
                    Assign products to Main Products (front 2-per-row grid) or More Products page. Add unlimited photos per item.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setPickSectionOpen(true)}
                  className="inline-flex items-center gap-1.5 bg-[#D4A84F] px-4 py-2 text-xs font-semibold text-[#141418] hover:bg-[#E3BA68] whitespace-nowrap shrink-0"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Product
                </button>
              </div>

              {pickSectionOpen && (
                <div className="gm-animate-pop mb-5 border border-[#D4A84F] bg-[#22222A] p-4">
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-sm font-semibold text-[#F5F2EB]">
                      Where do you want to add this product?
                    </div>
                    <button
                      type="button"
                      onClick={() => setPickSectionOpen(false)}
                      className="text-xs text-[#A7A29A] hover:text-[#F5F2EB]"
                    >
                      Cancel
                    </button>
                  </div>
                  <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <button
                      type="button"
                      onClick={() => {
                        setPickSectionOpen(false);
                        setDraftId(null);
                        setDraft(blankProductDraft('main'));
                      }}
                      className="border border-[#D4A84F]/60 bg-[#141418] p-4 text-left transition-colors hover:border-[#D4A84F] hover:bg-[#1B1B21]"
                    >
                      <div className="font-display text-xl font-semibold text-[#D4A84F]">
                        Main Products Section
                      </div>
                      <div className="mt-1 text-xs text-[#A7A29A]">
                        Shown on the front page in the 2-per-row Main Products grid (unlimited slots).
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setPickSectionOpen(false);
                        setDraftId(null);
                        setDraft(blankProductDraft('more'));
                      }}
                      className="border border-[#2E2E38] bg-[#141418] p-4 text-left transition-colors hover:border-[#D4A84F] hover:bg-[#1B1B21]"
                    >
                      <div className="font-display text-xl font-semibold text-[#F5F2EB]">
                        More Products Section
                      </div>
                      <div className="mt-1 text-xs text-[#A7A29A]">
                        Shown on the separate &ldquo;More Products →&rdquo; page (2 per row, unlimited).
                      </div>
                    </button>
                  </div>
                </div>
              )}

              <div className="divide-y divide-[#2E2E38] border border-[#2E2E38] bg-[#141418]">
                {products.map((p) => (
                  <div key={p.id} className="flex items-center gap-3.5 p-3.5">
                    <img
                      src={p.imageUrl}
                      alt={p.name}
                      referrerPolicy="no-referrer"
                      className="h-14 w-18 shrink-0 border border-[#2E2E38] object-cover bg-[#101014]"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="truncate font-display text-lg font-semibold text-[#F5F2EB]">
                          {p.name}
                        </span>
                        {p.badge && (
                          <span className="shrink-0 bg-[#D4A84F]/20 px-1.5 py-0.5 text-[10px] font-medium text-[#D4A84F]">
                            {p.badge}
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-[#A7A29A] tabular-nums">
                        {p.category} ·{' '}
                        <span className="font-mono text-[#D4A84F]">
                          {formatPrice(p.price, p.priceFormat)}
                        </span>{' '}
                        · {p.photos?.length || 1} photo(s) · Stock: {p.stock} ·{' '}
                        <span className="text-[#F5F2EB]">
                          {p.section === 'more' ? 'More Products' : 'Main Products'}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setDraftId(p.id);
                          setDraft({
                            ...p,
                            photos:
                              p.photos && p.photos.length > 0
                                ? p.photos.map((ph) => ({ ...ph }))
                                : [{ id: makePhotoId(), url: p.imageUrl, title: p.name, price: p.price }],
                            variants: p.variants.map((v) => ({ ...v })),
                          });
                        }}
                        className="inline-flex items-center gap-1 border border-[#2E2E38] bg-[#1B1B21] px-2.5 py-1.5 text-xs text-[#F5F2EB] hover:border-[#D4A84F]"
                      >
                        <Pencil className="h-3 w-3" />
                        Edit
                      </button>
                      {confirmDeleteId === p.id ? (
                        <button
                          type="button"
                          onClick={() => deleteProduct(p.id)}
                          className="bg-[#B94A48] px-2.5 py-1.5 text-xs font-medium text-white"
                        >
                          Confirm
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(p.id)}
                          className="border border-[#2E2E38] p-1.5 text-[#A7A29A] hover:border-[#B94A48] hover:text-[#E06C65]"
                          aria-label={`Delete ${p.name}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* PRODUCT EDITOR */}
          {tab === 'products' && draft && (
            <form onSubmit={saveProduct} className="space-y-4">
              <div className="flex items-center justify-between border-b border-[#2E2E38] pb-3">
                <h3 className="font-display text-2xl font-semibold text-[#F5F2EB]">
                  {draftId ? 'Edit Product' : 'Add New Product'}
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    setDraft(null);
                    setDraftId(null);
                    onClearEditingProduct();
                  }}
                  className="text-xs text-[#A7A29A] underline hover:text-[#F5F2EB]"
                >
                  Cancel
                </button>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-medium text-[#F5F2EB]">Product Name</label>
                  <input
                    required
                    value={draft.name || ''}
                    onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                    className={inputCls}
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="mb-1.5 block text-xs font-semibold text-[#D4A84F]">
                    Which Section Should This Product Appear In?
                  </label>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {(
                      [
                        {
                          value: 'main' as ProductSection,
                          title: 'Main Products Section',
                          sub: 'Front page (2 per row)',
                        },
                        {
                          value: 'more' as ProductSection,
                          title: 'More Products Section',
                          sub: 'More Products → page (2 per row)',
                        },
                      ]
                    ).map((opt) => {
                      const active = (draft.section || 'main') === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => setDraft({ ...draft, section: opt.value })}
                          className={`border px-3.5 py-2.5 text-left transition-colors ${
                            active
                              ? 'border-[#D4A84F] bg-[#D4A84F] text-[#141418]'
                              : 'border-[#2E2E38] bg-[#141418] text-[#F5F2EB] hover:border-[#D4A84F]/60'
                          }`}
                        >
                          <div className="text-xs font-semibold">{opt.title}</div>
                          <div className={`text-[10px] ${active ? 'text-[#141418]/80' : 'text-[#A7A29A]'}`}>
                            {opt.sub}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-[#F5F2EB]">Category</label>
                  <select
                    value={draft.category || 'Brass'}
                    onChange={(e) => setDraft({ ...draft, category: e.target.value as ProductCategory })}
                    className={inputCls}
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-[#F5F2EB]">SKU</label>
                  <input
                    value={draft.sku || ''}
                    onChange={(e) => setDraft({ ...draft, sku: e.target.value })}
                    placeholder="GM-BRS-120"
                    className={`${inputCls} font-mono`}
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-[#F5F2EB]">Badge (Optional)</label>
                  <input
                    value={draft.badge || ''}
                    onChange={(e) => setDraft({ ...draft, badge: e.target.value })}
                    placeholder="Bestseller, New, Temple Grade"
                    className={inputCls}
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-[#F5F2EB]">Metal Finish</label>
                  <select
                    value={draft.metal || 'brass'}
                    onChange={(e) => setDraft({ ...draft, metal: e.target.value as MetalFinish })}
                    className={inputCls}
                  >
                    {(Object.keys(METAL_LABELS) as MetalFinish[]).map((m) => (
                      <option key={m} value={m}>
                        {METAL_LABELS[m]}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-[#F5F2EB]">3D Showroom Model</label>
                  <select
                    value={draft.modelPreset || 'kalash'}
                    onChange={(e) => setDraft({ ...draft, modelPreset: e.target.value as ModelPreset })}
                    className={inputCls}
                  >
                    {(Object.keys(MODEL_PRESET_LABELS) as ModelPreset[]).map((preset) => (
                      <option key={preset} value={preset}>
                        {MODEL_PRESET_LABELS[preset]}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-[#F5F2EB]">Price Display Format</label>
                  <select
                    value={draft.priceFormat || 'inr'}
                    onChange={(e) => setDraft({ ...draft, priceFormat: e.target.value as PriceFormat })}
                    className={inputCls}
                  >
                    <option value="inr">Standard ₹ (e.g. ₹2,850)</option>
                    <option value="lakh">Lakh Format (e.g. ₹1.25 Lakh)</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-[#F5F2EB]">Base Price (₹)</label>
                  <input
                    required
                    type="number"
                    min={1}
                    value={draft.price ?? ''}
                    onChange={(e) => setDraft({ ...draft, price: Number(e.target.value) })}
                    className={`${inputCls} font-mono tabular-nums`}
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-[#F5F2EB]">Compare-at Price (₹, Optional)</label>
                  <input
                    type="number"
                    min={0}
                    value={draft.compareAtPrice ?? ''}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        compareAtPrice: e.target.value ? Number(e.target.value) : undefined,
                      })
                    }
                    className={`${inputCls} font-mono tabular-nums`}
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-[#F5F2EB]">Stock Quantity</label>
                  <input
                    required
                    type="number"
                    min={0}
                    value={draft.stock ?? 0}
                    onChange={(e) => setDraft({ ...draft, stock: Number(e.target.value) })}
                    className={`${inputCls} font-mono tabular-nums`}
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-[#F5F2EB]">Weight (grams)</label>
                  <input
                    required
                    type="number"
                    min={50}
                    value={draft.weightGrams ?? 500}
                    onChange={(e) => setDraft({ ...draft, weightGrams: Number(e.target.value) })}
                    className={`${inputCls} font-mono tabular-nums`}
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-[#F5F2EB]">Dimensions</label>
                  <input
                    value={draft.dimensions || ''}
                    onChange={(e) => setDraft({ ...draft, dimensions: e.target.value })}
                    className={inputCls}
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-medium text-[#F5F2EB]">Craft / Material Gauge</label>
                  <input
                    value={draft.gauge || ''}
                    onChange={(e) => setDraft({ ...draft, gauge: e.target.value })}
                    className={inputCls}
                  />
                </div>

                {/* UNLIMITED PHOTOS MANAGER */}
                <div className="space-y-3 border border-[#2E2E38] bg-[#22222A] p-4 sm:col-span-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-semibold text-[#F5F2EB]">
                        Product Photos ({draftPhotos.length}) · Unlimited
                      </div>
                      <div className="text-[11px] text-[#A7A29A]">
                        Upload unlimited photos from your phone/PC or paste URLs, each with its own detail &amp; price.
                      </div>
                    </div>

                    <label className="inline-flex cursor-pointer items-center gap-1.5 bg-[#D4A84F] px-3 py-2 text-xs font-semibold text-[#141418] hover:bg-[#E3BA68] whitespace-nowrap shrink-0">
                      <Upload className="h-3.5 w-3.5" />
                      {uploadingPhotos ? 'Uploading…' : 'Upload Photos'}
                      <input
                        type="file"
                        multiple
                        accept="image/*"
                        disabled={uploadingPhotos}
                        onChange={handleFileUpload}
                        className="sr-only"
                      />
                    </label>
                  </div>

                  {/* Quick studio picker */}
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[11px] text-[#A7A29A]">Quick pick:</span>
                    {BUILTIN_PRODUCT_IMAGES.filter((img) => !img.label.includes('QR')).map((img) => (
                      <button
                        key={img.url}
                        type="button"
                        onClick={() => addPhotoEntry(img.url, img.label)}
                        className="overflow-hidden border border-[#2E2E38] bg-[#141418] p-0.5 hover:border-[#D4A84F]"
                        title={`Add ${img.label}`}
                      >
                        <img src={img.url} alt={img.label} className="h-8 w-11 object-cover" />
                      </button>
                    ))}
                  </div>

                  {/* Paste URL */}
                  <div className="flex gap-2">
                    <input
                      value={newPhotoUrl}
                      onChange={(e) => setNewPhotoUrl(e.target.value)}
                      placeholder="Paste image URL (https://...)"
                      className={`${inputCls} font-mono text-xs`}
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (newPhotoUrl.trim()) {
                          addPhotoEntry(newPhotoUrl);
                          setNewPhotoUrl('');
                        }
                      }}
                      className="border border-[#D4A84F] bg-[#141418] px-3 py-2 text-xs font-medium text-[#D4A84F] hover:bg-[#D4A84F] hover:text-[#141418] whitespace-nowrap shrink-0"
                    >
                      + Add URL
                    </button>
                  </div>

                  <div className="space-y-2.5">
                    {draftPhotos.map((ph, idx) => (
                      <div
                        key={ph.id}
                        className="flex flex-col gap-3 border border-[#2E2E38] bg-[#141418] p-3 sm:flex-row sm:items-start"
                      >
                        <div className="relative h-20 w-24 shrink-0 overflow-hidden bg-[#101014]">
                          <img
                            src={ph.url}
                            alt={ph.title || `Photo ${idx + 1}`}
                            referrerPolicy="no-referrer"
                            className="h-full w-full object-cover"
                          />
                          {idx === 0 && (
                            <div className="absolute inset-x-0 bottom-0 bg-[#D4A84F] py-0.5 text-center text-[10px] font-semibold text-[#141418]">
                              Cover
                            </div>
                          )}
                        </div>

                        <div className="grid flex-1 grid-cols-1 gap-2 sm:grid-cols-3">
                          <div className="sm:col-span-2">
                            <input
                              value={ph.title || ''}
                              onChange={(e) => updatePhotoField(ph.id, { title: e.target.value })}
                              placeholder="Photo title / variant name"
                              className="w-full border border-[#2E2E38] bg-[#1B1B21] px-2.5 py-1.5 text-xs text-[#F5F2EB] placeholder:text-[#6E6A63]"
                            />
                          </div>
                          <div>
                            <input
                              type="number"
                              min={0}
                              value={ph.price ?? ''}
                              onChange={(e) =>
                                updatePhotoField(ph.id, {
                                  price: e.target.value ? Number(e.target.value) : undefined,
                                })
                              }
                              placeholder="Price (₹)"
                              className="w-full border border-[#2E2E38] bg-[#1B1B21] px-2.5 py-1.5 font-mono text-xs text-[#F5F2EB] tabular-nums"
                            />
                          </div>
                          <div className="sm:col-span-3">
                            <input
                              value={ph.detail || ''}
                              onChange={(e) => updatePhotoField(ph.id, { detail: e.target.value })}
                              placeholder="Photo details (weight, size, finish note…)"
                              className="w-full border border-[#2E2E38] bg-[#1B1B21] px-2.5 py-1.5 text-xs text-[#F5F2EB] placeholder:text-[#6E6A63]"
                            />
                          </div>
                        </div>

                        <div className="flex items-center gap-1 sm:flex-col">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => movePhoto(idx, -1)}
                            className="border border-[#2E2E38] p-1 text-[#A7A29A] hover:text-[#F5F2EB] disabled:opacity-30"
                            title="Move up"
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === draftPhotos.length - 1}
                            onClick={() => movePhoto(idx, 1)}
                            className="border border-[#2E2E38] p-1 text-[#A7A29A] hover:text-[#F5F2EB] disabled:opacity-30"
                            title="Move down"
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </button>
                          {idx > 0 && (
                            <button
                              type="button"
                              onClick={() => setCoverPhoto(idx)}
                              className="border border-[#2E2E38] px-1.5 py-1 text-[10px] text-[#A7A29A] hover:border-[#D4A84F] hover:text-[#D4A84F]"
                            >
                              Cover
                            </button>
                          )}
                          {draftPhotos.length > 1 && (
                            <button
                              type="button"
                              onClick={() => removePhoto(ph.id)}
                              className="border border-[#2E2E38] p-1 text-[#A7A29A] hover:border-[#B94A48] hover:text-[#E06C65]"
                              title="Remove photo"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-medium text-[#F5F2EB]">Description</label>
                  <textarea
                    rows={3}
                    value={draft.description || ''}
                    onChange={(e) => setDraft({ ...draft, description: e.target.value })}
                    className={inputCls}
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-medium text-[#F5F2EB]">Care Instructions</label>
                  <input
                    value={draft.careNote || ''}
                    onChange={(e) => setDraft({ ...draft, careNote: e.target.value })}
                    className={inputCls}
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 border-t border-[#2E2E38] pt-4">
                <button
                  type="button"
                  onClick={() => {
                    setDraft(null);
                    setDraftId(null);
                    onClearEditingProduct();
                  }}
                  className="border border-[#2E2E38] px-4 py-2.5 text-xs font-medium text-[#F5F2EB] hover:bg-[#22222A]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy || uploadingPhotos}
                  className="bg-[#D4A84F] px-5 py-2.5 text-xs font-semibold text-[#141418] hover:bg-[#E3BA68] disabled:bg-[#2E2E38] disabled:text-[#7C776F]"
                >
                  {busy ? 'Saving…' : draftId ? 'Save Changes' : 'Create Product'}
                </button>
              </div>
            </form>
          )}

          {/* MEDIA SLOTS TAB */}
          {tab === 'media' && (
            <form onSubmit={saveMediaSlots} className="space-y-5">
              <div>
                <h3 className="font-display text-2xl font-semibold text-[#F5F2EB]">
                  Photos, Video &amp; Search Position
                </h3>
                <p className="mt-1 text-xs text-[#A7A29A]">
                  Upload or change every storefront photo slot (Logo, Hero, Store, UPI QR, Shop photo) and the store video slot.
                </p>
              </div>

              {/* Search bar position toggle */}
              <div className="border border-[#2E2E38] bg-[#22222A] p-4">
                <label className="mb-2 block text-xs font-semibold text-[#F5F2EB]">
                  Search Bar Position on Home Page
                </label>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {(
                    [
                      { value: 'after-video', label: 'Right After Video Slot (Default)' },
                      { value: 'above-products', label: 'Right Above Main Products' },
                    ] as Array<{ value: SearchPosition; label: string }>
                  ).map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setStoreDraft({ ...storeDraft, searchPosition: opt.value })}
                      className={`border px-3 py-2 text-left text-xs font-medium transition-colors ${
                        storeDraft.searchPosition === opt.value
                          ? 'border-[#D4A84F] bg-[#D4A84F] text-[#141418]'
                          : 'border-[#2E2E38] bg-[#141418] text-[#A7A29A] hover:border-[#6A655D]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* 5 Image Slots */}
              {IMAGE_SLOT_CONFIG.map(({ key, label, hint }) => {
                const value = mediaDraft[key];
                return (
                  <div key={key} className="border border-[#2E2E38] bg-[#141418] p-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-semibold text-[#F5F2EB]">{label}</div>
                        <div className="mt-0.5 text-[11px] text-[#A7A29A]">{hint}</div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <label className="inline-flex cursor-pointer items-center gap-1.5 bg-[#D4A84F] px-3 py-1.5 text-[11px] font-semibold text-[#141418] hover:bg-[#E3BA68]">
                          <Upload className="h-3 w-3" />
                          {uploadingSlot === key ? 'Uploading…' : 'Upload'}
                          <input
                            type="file"
                            accept="image/*"
                            disabled={uploadingSlot !== null}
                            onChange={(e) => handleMediaSlotUpload(key, e)}
                            className="sr-only"
                          />
                        </label>
                        {value && (
                          <button
                            type="button"
                            onClick={() => setMediaDraft((prev) => ({ ...prev, [key]: '' }))}
                            className="border border-[#2E2E38] px-2.5 py-1.5 text-[11px] text-[#A7A29A] hover:border-[#B94A48] hover:text-[#E06C65]"
                          >
                            Remove
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center">
                      <div className="h-16 w-24 shrink-0 overflow-hidden border border-[#2E2E38] bg-[#101014]">
                        {value ? (
                          <img src={value} alt={label} className="h-full w-full object-cover" />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-[10px] text-[#6E6A63]">
                            Empty
                          </div>
                        )}
                      </div>
                      <input
                        value={value}
                        onChange={(e) => setMediaDraft((prev) => ({ ...prev, [key]: e.target.value }))}
                        placeholder="Or paste image URL (https://... or /assets/...)"
                        className={`${inputCls} font-mono text-xs`}
                      />
                    </div>
                  </div>
                );
              })}

              {/* UNLIMITED EXTRA SHOWCASE IMAGE SLOTS */}
              <div className="space-y-3 border border-[#D4A84F]/45 bg-[#1B1B24] p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-[#F5F2EB]">
                      <ImageIcon className="h-3.5 w-3.5 text-[#D4A84F]" />
                      Extra Showcase Image Slots ({(mediaDraft.galleryPhotos || []).length}) · Unlimited
                    </div>
                    <div className="mt-0.5 text-[11px] text-[#A7A29A]">
                      Add as many storefront/banner photos as you want below Hero &amp; Store photos. No limit—every photo you add creates a new slot.
                    </div>
                  </div>
                  <label className="inline-flex cursor-pointer items-center gap-1.5 bg-[#D4A84F] px-3 py-1.5 text-[11px] font-semibold text-[#141418] hover:bg-[#E3BA68] whitespace-nowrap shrink-0">
                    <Upload className="h-3 w-3" />
                    {uploadingGallery ? 'Uploading…' : 'Upload More Photos'}
                    <input
                      type="file"
                      multiple
                      accept="image/*"
                      disabled={uploadingGallery || uploadingSlot !== null}
                      onChange={handleGalleryMultiUpload}
                      className="sr-only"
                    />
                  </label>
                </div>

                <div className="flex gap-2">
                  <input
                    value={newGalleryUrl}
                    onChange={(e) => setNewGalleryUrl(e.target.value)}
                    placeholder="Or paste image URL (https://...) to add a new slot"
                    className={`${inputCls} font-mono text-xs`}
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (newGalleryUrl.trim()) {
                        addGalleryPhoto(newGalleryUrl);
                        setNewGalleryUrl('');
                      }
                    }}
                    className="border border-[#D4A84F] bg-[#141418] px-3 py-2 text-xs font-medium text-[#D4A84F] hover:bg-[#D4A84F] hover:text-[#141418] whitespace-nowrap shrink-0"
                  >
                    + Add Slot
                  </button>
                </div>

                {(mediaDraft.galleryPhotos || []).length === 0 ? (
                  <div className="border border-dashed border-[#2E2E38] bg-[#141418] px-4 py-5 text-center text-[11px] text-[#8E8980]">
                    No extra image slots added yet. Upload one or multiple photos above—or paste URLs—to add unlimited slots.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {(mediaDraft.galleryPhotos || []).map((g: GalleryPhoto, idx: number) => (
                      <div
                        key={g.id}
                        className="flex flex-col gap-2.5 border border-[#2E2E38] bg-[#141418] p-3 sm:flex-row sm:items-center"
                      >
                        <img
                          src={g.url}
                          alt={g.caption || `Showcase Photo ${idx + 3}`}
                          referrerPolicy="no-referrer"
                          className="h-16 w-24 shrink-0 border border-[#2E2E38] bg-[#101014] object-cover"
                        />
                        <div className="min-w-0 flex-1 space-y-1.5">
                          <div className="text-[10px] font-medium text-[#D4A84F]">
                            Image Slot #{idx + 3}
                          </div>
                          <input
                            value={g.caption || ''}
                            onChange={(e) => updateGalleryCaption(g.id, e.target.value)}
                            placeholder="Optional caption / title"
                            className="w-full border border-[#2E2E38] bg-[#1B1B21] px-2.5 py-1.5 text-xs text-[#F5F2EB] placeholder:text-[#6E6A63]"
                          />
                        </div>
                        <div className="flex items-center gap-1 sm:flex-col">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => moveGalleryPhoto(idx, -1)}
                            className="border border-[#2E2E38] p-1 text-[#A7A29A] hover:text-[#F5F2EB] disabled:opacity-30"
                            title="Move up"
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === (mediaDraft.galleryPhotos || []).length - 1}
                            onClick={() => moveGalleryPhoto(idx, 1)}
                            className="border border-[#2E2E38] p-1 text-[#A7A29A] hover:text-[#F5F2EB] disabled:opacity-30"
                            title="Move down"
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => removeGalleryPhoto(g.id)}
                            className="border border-[#2E2E38] p-1 text-[#A7A29A] hover:border-[#B94A48] hover:text-[#E06C65]"
                            title="Remove slot"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Store Video Slot */}
              <div className="border border-[#2E2E38] bg-[#141418] p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-[#F5F2EB]">
                      <Video className="h-3.5 w-3.5 text-[#D4A84F]" />
                      Store Video Slot (MP4 / WebM or URL)
                    </div>
                    <div className="mt-0.5 text-[11px] text-[#A7A29A]">
                      Upload a showroom clip (up to 26 MB) or paste a direct video URL. Visitors can also switch to the interactive 3D showcase anytime.
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <label className="inline-flex cursor-pointer items-center gap-1.5 bg-[#D4A84F] px-3 py-1.5 text-[11px] font-semibold text-[#141418] hover:bg-[#E3BA68]">
                      <Upload className="h-3 w-3" />
                      {uploadingSlot === 'storeVideoUrl' ? 'Uploading…' : 'Upload Video'}
                      <input
                        type="file"
                        accept="video/mp4,video/webm"
                        disabled={uploadingSlot !== null}
                        onChange={(e) => handleMediaSlotUpload('storeVideoUrl', e)}
                        className="sr-only"
                      />
                    </label>
                    {mediaDraft.storeVideoUrl && (
                      <button
                        type="button"
                        onClick={() => setMediaDraft((prev) => ({ ...prev, storeVideoUrl: '' }))}
                        className="border border-[#2E2E38] px-2.5 py-1.5 text-[11px] text-[#A7A29A] hover:border-[#B94A48] hover:text-[#E06C65]"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                </div>
                <input
                  value={mediaDraft.storeVideoUrl}
                  onChange={(e) => setMediaDraft((prev) => ({ ...prev, storeVideoUrl: e.target.value }))}
                  placeholder="Paste video URL (https://.../showroom.mp4)"
                  className={`${inputCls} mt-3 font-mono text-xs`}
                />
              </div>

              <button
                type="submit"
                disabled={busy || uploadingSlot !== null || uploadingGallery}
                className="w-full bg-[#D4A84F] py-3 text-sm font-semibold text-[#141418] hover:bg-[#E3BA68] disabled:bg-[#2E2E38] disabled:text-[#7C776F]"
              >
                {busy ? 'Saving Media…' : 'Save Media Slots'}
              </button>
            </form>
          )}

          {/* ORDERS TAB */}
          {tab === 'orders' && (
            <div>
              <h3 className="mb-3 font-display text-2xl font-semibold text-[#F5F2EB]">Customer Orders</h3>
              {ordersLoading ? (
                <div className="py-12 text-center text-xs text-[#A7A29A]">Loading orders…</div>
              ) : orders.length === 0 ? (
                <div className="border border-[#2E2E38] bg-[#141418] p-8 text-center text-sm text-[#A7A29A]">
                  No orders yet. Orders placed via PhonePe, Google Pay, Paytm, COD, or Store Pickup will appear here.
                </div>
              ) : (
                <div className="space-y-3">
                  {orders.map((order) => (
                    <div key={order.id} className="border border-[#2E2E38] bg-[#141418] p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#2E2E38] pb-2.5">
                        <div>
                          <span className="font-mono text-xs font-medium text-[#D4A84F]">{order.id}</span>
                          <span className="mx-2 text-[#5C5852]">·</span>
                          <span className="text-xs font-medium text-[#F5F2EB]">{order.customerName}</span>
                          <span className="mx-2 text-[#5C5852]">·</span>
                          <span className="font-mono text-xs text-[#A7A29A]">+91 {order.customerPhone}</span>
                        </div>
                        <select
                          value={order.status}
                          onChange={(e) => updateOrderStatus(order.id, e.target.value as OrderStatus)}
                          className="border border-[#2E2E38] bg-[#1B1B21] px-2.5 py-1 text-xs font-medium text-[#F5F2EB]"
                        >
                          {ORDER_STATUSES.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                      </div>
                      <ul className="mt-2.5 space-y-1 text-xs text-[#CFCAC0]">
                        {order.items.map((item, idx) => (
                          <li key={idx} className="flex justify-between">
                            <span>
                              {item.name} ({item.variantLabel}) × {item.quantity}
                            </span>
                            <span className="font-mono tabular-nums text-[#F5F2EB]">
                              {formatINR(item.unitPrice * item.quantity)}
                            </span>
                          </li>
                        ))}
                      </ul>
                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#2E2E38] pt-2.5 text-xs text-[#A7A29A]">
                        <span>
                          {order.paymentMethod}
                          {order.upiReference ? ` (UTR: ${order.upiReference})` : ''} · {order.customerAddress}
                        </span>
                        <span className="font-mono font-medium text-[#D4A84F] tabular-nums">
                          Total {formatINR(order.total)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* STORE INFO TAB */}
          {tab === 'store' && (
            <form onSubmit={saveStoreInfo} className="space-y-4">
              <h3 className="font-display text-2xl font-semibold text-[#F5F2EB]">
                Store Details &amp; UPI Settings
              </h3>

              <div className="grid grid-cols-1 gap-4 border border-[#2E2E38] bg-[#22222A] p-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#F5F2EB]">
                    UPI ID (PhonePe / GPay / Paytm)
                  </label>
                  <input
                    required
                    value={storeDraft.upiId}
                    onChange={(e) => setStoreDraft({ ...storeDraft, upiId: e.target.value })}
                    placeholder="9443377205@hdfc"
                    className={`${inputCls} font-mono`}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#F5F2EB]">UPI Payee Name</label>
                  <input
                    required
                    value={storeDraft.upiPayeeName}
                    onChange={(e) => setStoreDraft({ ...storeDraft, upiPayeeName: e.target.value })}
                    className={inputCls}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#F5F2EB]">Brand Name</label>
                  <input
                    value={storeDraft.storeName}
                    onChange={(e) => setStoreDraft({ ...storeDraft, storeName: e.target.value })}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#F5F2EB]">Tagline</label>
                  <input
                    value={storeDraft.tagline}
                    onChange={(e) => setStoreDraft({ ...storeDraft, tagline: e.target.value })}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#F5F2EB]">Owner Name</label>
                  <input
                    value={storeDraft.ownerName}
                    onChange={(e) => setStoreDraft({ ...storeDraft, ownerName: e.target.value })}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#F5F2EB]">Email</label>
                  <input
                    type="email"
                    value={storeDraft.email}
                    onChange={(e) => setStoreDraft({ ...storeDraft, email: e.target.value })}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#F5F2EB]">Primary Phone</label>
                  <input
                    value={storeDraft.phoneDisplay}
                    onChange={(e) => setStoreDraft({ ...storeDraft, phoneDisplay: e.target.value })}
                    className={`${inputCls} font-mono`}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#F5F2EB]">Alternate Phone</label>
                  <input
                    value={storeDraft.altPhoneDisplay}
                    onChange={(e) => setStoreDraft({ ...storeDraft, altPhoneDisplay: e.target.value })}
                    className={`${inputCls} font-mono`}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-medium text-[#F5F2EB]">Top Bar Location</label>
                  <input
                    value={storeDraft.headerLocation}
                    onChange={(e) => setStoreDraft({ ...storeDraft, headerLocation: e.target.value })}
                    className={inputCls}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-medium text-[#F5F2EB]">Full Footer Address</label>
                  <textarea
                    rows={2}
                    value={storeDraft.address}
                    onChange={(e) => setStoreDraft({ ...storeDraft, address: e.target.value })}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#F5F2EB]">Opening Hours</label>
                  <input
                    value={storeDraft.hours}
                    onChange={(e) => setStoreDraft({ ...storeDraft, hours: e.target.value })}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#F5F2EB]">Search Bar Position</label>
                  <select
                    value={storeDraft.searchPosition}
                    onChange={(e) =>
                      setStoreDraft({ ...storeDraft, searchPosition: e.target.value as SearchPosition })
                    }
                    className={inputCls}
                  >
                    <option value="after-video">After Video Slot</option>
                    <option value="above-products">Above Main Products</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#F5F2EB]">Instagram URL</label>
                  <input
                    value={storeDraft.instagramUrl}
                    onChange={(e) => setStoreDraft({ ...storeDraft, instagramUrl: e.target.value })}
                    className={`${inputCls} font-mono text-xs`}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#F5F2EB]">YouTube URL</label>
                  <input
                    value={storeDraft.youtubeUrl}
                    onChange={(e) => setStoreDraft({ ...storeDraft, youtubeUrl: e.target.value })}
                    className={`${inputCls} font-mono text-xs`}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-medium text-[#F5F2EB]">
                    Marquee Items (comma-separated)
                  </label>
                  <input
                    value={marqueeText}
                    onChange={(e) => setMarqueeText(e.target.value)}
                    placeholder="Panchaloha Idols, German Silver, Pure Brass & Copper, White Metal & Marble"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#F5F2EB]">Free Delivery Above (₹)</label>
                  <input
                    type="number"
                    min={0}
                    value={storeDraft.freeDeliveryThreshold}
                    onChange={(e) =>
                      setStoreDraft({ ...storeDraft, freeDeliveryThreshold: Number(e.target.value) })
                    }
                    className={`${inputCls} font-mono tabular-nums`}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[#F5F2EB]">Delivery Fee (₹)</label>
                  <input
                    type="number"
                    min={0}
                    value={storeDraft.deliveryFee}
                    onChange={(e) => setStoreDraft({ ...storeDraft, deliveryFee: Number(e.target.value) })}
                    className={`${inputCls} font-mono tabular-nums`}
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={busy}
                className="w-full bg-[#D4A84F] py-3 text-sm font-semibold text-[#141418] hover:bg-[#E3BA68] disabled:bg-[#2E2E38] disabled:text-[#7C776F]"
              >
                {busy ? 'Saving…' : 'Save Store Info'}
              </button>
            </form>
          )}

          {/* PASSWORD TAB */}
          {tab === 'password' && (
            <form onSubmit={handleChangePassword} className="max-w-md space-y-4">
              <h3 className="font-display text-2xl font-semibold text-[#F5F2EB]">Change Owner Password</h3>
              <p className="text-xs leading-relaxed text-[#A7A29A]">
                Password recovery via OTP remains bound to registered phone +91 96201 83101.
              </p>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#F5F2EB]">Current Password</label>
                <input
                  required
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className={inputCls}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#F5F2EB]">New Password</label>
                <input
                  required
                  minLength={8}
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className={inputCls}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-[#F5F2EB]">Confirm New Password</label>
                <input
                  required
                  minLength={8}
                  type="password"
                  value={confirmNewPassword}
                  onChange={(e) => setConfirmNewPassword(e.target.value)}
                  className={inputCls}
                />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="w-full bg-[#D4A84F] py-3 text-sm font-semibold text-[#141418] hover:bg-[#E3BA68] disabled:bg-[#2E2E38] disabled:text-[#7C776F]"
              >
                {busy ? 'Updating…' : 'Update Password'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
