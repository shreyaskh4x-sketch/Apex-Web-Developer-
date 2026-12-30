import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Heart,
  Minus,
  Plus,
  ShoppingBag,
  X,
  ZoomIn,
} from 'lucide-react';
import type { Product, ProductPhoto } from '../../shared/types';
import { formatINR, formatPrice, METAL_LABELS } from '../utils/format';
import { ProductCard } from './ProductCard';

interface ProductModalProps {
  product: Product;
  allProducts: Product[];
  isOwner: boolean;
  wishlistIds: string[];
  onToggleWishlist: (productId: string) => void;
  onSelectProduct: (product: Product) => void;
  onQuickAdd: (product: Product) => void;
  onEditProduct: (product: Product) => void;
  onDeleteProduct: (product: Product) => void;
  onClose: () => void;
  onAddToCart: (
    product: Product,
    variantLabel: string,
    unitPrice: number,
    quantity: number,
    imageUrl?: string,
  ) => void;
}

export function ProductModal({
  product,
  allProducts,
  isOwner,
  wishlistIds,
  onToggleWishlist,
  onSelectProduct,
  onQuickAdd,
  onEditProduct,
  onDeleteProduct,
  onClose,
  onAddToCart,
}: ProductModalProps) {
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const photos: ProductPhoto[] =
    product.photos && product.photos.length > 0
      ? product.photos
      : [{ id: 'cover', url: product.imageUrl, title: product.name, price: product.price }];

  const [photoIdx, setPhotoIdx] = useState(0);
  const [usePhotoPrice, setUsePhotoPrice] = useState(false);
  const [selectedVariantIdx, setSelectedVariantIdx] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [zoomed, setZoomed] = useState(false);

  useEffect(() => {
    setPhotoIdx(0);
    setUsePhotoPrice(false);
    setSelectedVariantIdx(0);
    setQuantity(1);
    setZoomed(false);
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [product]);

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (zoomed) setZoomed(false);
        else onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose, zoomed]);

  const activePhoto = photos[photoIdx] || photos[0];
  const variant = product.variants[selectedVariantIdx] || {
    label: 'Standard',
    price: product.price,
    weightGrams: product.weightGrams,
    dimensions: product.dimensions,
  };

  const activePrice =
    usePhotoPrice && activePhoto?.price ? activePhoto.price : variant.price;
  const activeLabel =
    usePhotoPrice && activePhoto?.title ? activePhoto.title : variant.label;

  const compareAt =
    product.compareAtPrice && product.compareAtPrice > activePrice
      ? product.compareAtPrice
      : null;
  const discountPercent = compareAt
    ? Math.round(((compareAt - activePrice) / compareAt) * 100)
    : 0;
  const savingsAmount = compareAt ? compareAt - activePrice : 0;

  const outOfStock = product.stock <= 0;
  const isWishlisted = wishlistIds.includes(product.id);

  // Show ALL products (both Main Products and More Products) in 2-per-row grid below
  const orderedAllProducts = allProducts;

  function selectPhoto(idx: number) {
    setPhotoIdx(idx);
    setUsePhotoPrice(Boolean(photos[idx]?.price));
  }

  return (
    <div
      ref={scrollContainerRef}
      className="gm-animate-fade fixed inset-0 z-50 overflow-y-auto bg-[#111116] text-[#F5F2EB]"
      role="dialog"
      aria-modal="true"
      aria-label={product.name}
    >
      {/* Sticky Top Navigation Bar */}
      <div className="sticky top-0 z-30 border-b border-[#2E2E38] bg-[#141418]/95">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-3 py-3 sm:px-6">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 border border-[#2E2E38] bg-[#1B1B21] px-3 py-1.5 text-xs font-medium text-[#F5F2EB] transition-colors hover:border-[#D4A84F] hover:text-[#D4A84F] shrink-0"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back</span>
          </button>

          <div className="min-w-0 flex-1 text-center">
            <div className="truncate font-display text-lg font-semibold text-[#F5F2EB] sm:text-xl">
              {product.name}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onToggleWishlist(product.id)}
              aria-label={isWishlisted ? 'Remove from wishlist' : 'Save to wishlist'}
              className={`inline-flex h-8 w-8 items-center justify-center border transition-colors ${
                isWishlisted
                  ? 'border-[#D4A84F] bg-[#D4A84F] text-[#141418]'
                  : 'border-[#2E2E38] bg-[#1B1B21] text-[#F5F2EB] hover:border-[#D4A84F]'
              }`}
            >
              <Heart className="h-4 w-4" fill={isWishlisted ? 'currentColor' : 'none'} />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-8 w-8 items-center justify-center border border-[#2E2E38] bg-[#1B1B21] text-[#F5F2EB] hover:border-[#D4A84F] hover:text-[#D4A84F]"
              aria-label="Close product page"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Main Spacious Product View */}
      <div className="gm-animate-pop mx-auto max-w-6xl px-3 py-5 sm:px-6 sm:py-8">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:gap-8">
          {/* BIG NEAT PHOTO STAGE (Expands small uploaded photos cleanly without distortion or cropping) */}
          <div className="lg:col-span-7">
            <div className="relative overflow-hidden border border-[#2E2E38] bg-[#0B0B0F]">
              <button
                type="button"
                onClick={() => setZoomed(true)}
                className="flex aspect-square max-h-[72vh] w-full items-center justify-center p-2 sm:aspect-[4/3] sm:p-4"
                aria-label="Tap to view full-screen photo"
              >
                <img
                  src={activePhoto.url}
                  alt={activePhoto.title || product.name}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-contain"
                />
              </button>

              {/* Discount badge overlay */}
              {discountPercent > 0 && (
                <span className="absolute top-3 left-3 bg-[#1F8A4C] px-2.5 py-1 text-[11px] font-bold tracking-wider text-white uppercase">
                  {discountPercent}% OFF
                </span>
              )}

              {/* Zoom button */}
              <button
                type="button"
                onClick={() => setZoomed(true)}
                className="absolute right-3 bottom-3 inline-flex items-center gap-1.5 border border-[#2E2E38] bg-[#141418]/90 px-2.5 py-1.5 text-[11px] font-medium text-[#F5F2EB] hover:border-[#D4A84F] hover:text-[#D4A84F]"
              >
                <ZoomIn className="h-3.5 w-3.5" />
                Full View
              </button>

              {photos.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() => selectPhoto((photoIdx - 1 + photos.length) % photos.length)}
                    className="absolute top-1/2 left-2.5 -translate-y-1/2 border border-[#2E2E38] bg-[#141418]/90 p-2 text-[#F5F2EB] hover:border-[#D4A84F] hover:text-[#D4A84F]"
                    aria-label="Previous photo"
                  >
                    <ChevronLeft className="h-5 w-5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => selectPhoto((photoIdx + 1) % photos.length)}
                    className="absolute top-1/2 right-2.5 -translate-y-1/2 border border-[#2E2E38] bg-[#141418]/90 p-2 text-[#F5F2EB] hover:border-[#D4A84F] hover:text-[#D4A84F]"
                    aria-label="Next photo"
                  >
                    <ChevronRight className="h-5 w-5" />
                  </button>
                  <div className="absolute bottom-3 left-3 border border-[#2E2E38] bg-[#141418]/90 px-2.5 py-1 font-mono text-[11px] text-[#F5F2EB] tabular-nums">
                    Photo {photoIdx + 1} / {photos.length}
                  </div>
                </>
              )}
            </div>

            {/* Thumbnail Strip for Unlimited Photos */}
            {photos.length > 1 && (
              <div className="mt-3 flex items-center gap-2 overflow-x-auto pb-1">
                {photos.map((ph, idx) => (
                  <button
                    key={ph.id}
                    type="button"
                    onClick={() => selectPhoto(idx)}
                    className={`relative h-16 w-16 shrink-0 overflow-hidden border bg-[#0B0B0F] transition-all sm:h-20 sm:w-20 ${
                      idx === photoIdx
                        ? 'border-[#D4A84F] ring-1 ring-[#D4A84F]'
                        : 'border-[#2E2E38] opacity-70 hover:opacity-100'
                    }`}
                    title={ph.title || `Photo ${idx + 1}`}
                  >
                    <img
                      src={ph.url}
                      alt={ph.title || `Photo ${idx + 1}`}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-contain"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* PRODUCT DETAILS + PRICE + % DISCOUNT */}
          <div className="flex flex-col lg:col-span-5">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#A7A29A]">
              {product.badge && (
                <span className="bg-[#D4A84F] px-2.5 py-0.5 text-[10px] font-semibold tracking-wider text-[#141418] uppercase">
                  {product.badge}
                </span>
              )}
              <span>{product.category}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono">{product.sku}</span>
              <span aria-hidden="true">·</span>
              <span className="text-[#CFCAC0]">
                {product.section === 'more' ? 'More Products' : 'Main Products'}
              </span>
            </div>

            <h1 className="mt-2 font-display text-3xl leading-tight font-semibold text-[#F5F2EB] sm:text-4xl">
              {product.name}
            </h1>

            {/* Price + Compare-at + % Discount Block */}
            <div className="mt-4 border border-[#2E2E38] bg-[#191920] p-4">
              <div className="flex flex-wrap items-baseline gap-2.5">
                <span className="font-mono text-2xl font-bold text-[#D4A84F] tabular-nums sm:text-3xl">
                  {formatPrice(activePrice, product.priceFormat)}
                </span>
                {compareAt && (
                  <span className="font-mono text-sm text-[#8A847C] line-through tabular-nums sm:text-base">
                    {formatPrice(compareAt, product.priceFormat)}
                  </span>
                )}
                {discountPercent > 0 && (
                  <span className="bg-[#1F8A4C] px-2 py-0.5 font-mono text-xs font-bold text-white">
                    {discountPercent}% OFF
                  </span>
                )}
              </div>
              <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                {savingsAmount > 0 ? (
                  <span className="font-medium text-[#68D391]">
                    You save {formatINR(savingsAmount)} ({discountPercent}% discount)
                  </span>
                ) : (
                  <span className="text-[#A7A29A]">Direct showroom price · Inclusive of GST</span>
                )}
              </div>
            </div>

            {/* Active Photo Note / Detail */}
            {(activePhoto.title || activePhoto.detail) && (
              <div className="mt-4 border border-[#2E2E38] bg-[#22222A] px-3.5 py-2.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-[#F5F2EB]">
                    {activePhoto.title || `Photo ${photoIdx + 1}`}
                  </span>
                  {activePhoto.price && (
                    <span className="font-mono font-medium text-[#D4A84F] tabular-nums">
                      {formatPrice(activePhoto.price, product.priceFormat)}
                    </span>
                  )}
                </div>
                {activePhoto.detail && <p className="mt-1 text-[#CFCAC0]">{activePhoto.detail}</p>}
              </div>
            )}

            {/* Description */}
            <p className="mt-4 text-sm leading-relaxed text-[#D8D3C9]">{product.description}</p>

            {/* Variants */}
            {product.variants.length > 0 && (
              <div className="mt-5">
                <div className="mb-2 text-xs font-semibold text-[#F5F2EB]">
                  Size &amp; Specification
                </div>
                <div className="grid grid-cols-1 gap-2">
                  {product.variants.map((v, i) => (
                    <button
                      key={v.label}
                      type="button"
                      onClick={() => {
                        setSelectedVariantIdx(i);
                        setUsePhotoPrice(false);
                      }}
                      className={`flex items-center justify-between border px-3.5 py-2.5 text-left text-xs transition-colors ${
                        !usePhotoPrice && i === selectedVariantIdx
                          ? 'border-[#D4A84F] bg-[#22222A] text-[#F5F2EB]'
                          : 'border-[#2E2E38] bg-[#141418] text-[#A7A29A] hover:border-[#6A655D]'
                      }`}
                    >
                      <span className="font-medium">{v.label}</span>
                      <span className="font-mono font-medium text-[#D4A84F] tabular-nums">
                        {formatPrice(v.price, product.priceFormat)}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Specs Table */}
            <dl className="mt-5 divide-y divide-[#2E2E38] border-y border-[#2E2E38] text-xs">
              <div className="flex justify-between py-2.5">
                <dt className="text-[#A7A29A]">Material</dt>
                <dd className="font-medium text-[#F5F2EB]">{METAL_LABELS[product.metal]}</dd>
              </div>
              <div className="flex justify-between py-2.5">
                <dt className="text-[#A7A29A]">Craft / Gauge</dt>
                <dd className="font-medium text-[#F5F2EB]">{product.gauge}</dd>
              </div>
              <div className="flex justify-between py-2.5">
                <dt className="text-[#A7A29A]">Weight</dt>
                <dd className="font-mono text-[#F5F2EB] tabular-nums">{variant.weightGrams} g</dd>
              </div>
              <div className="flex justify-between py-2.5">
                <dt className="text-[#A7A29A]">Dimensions</dt>
                <dd className="font-medium text-[#F5F2EB] tabular-nums">{variant.dimensions}</dd>
              </div>
              <div className="flex justify-between py-2.5">
                <dt className="text-[#A7A29A]">Availability</dt>
                <dd className={`font-medium ${outOfStock ? 'text-[#E06C65]' : 'text-[#68D391]'}`}>
                  {outOfStock ? 'Out of stock' : `${product.stock} in showroom stock`}
                </dd>
              </div>
            </dl>

            <p className="mt-4 text-xs leading-relaxed text-[#A7A29A]">
              <strong className="font-medium text-[#F5F2EB]">Care:</strong> {product.careNote}
            </p>

            {/* Quantity + Add to Cart */}
            <div className="mt-6 flex items-center gap-2.5">
              <div className="inline-flex items-center border border-[#2E2E38] bg-[#141418]">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  className="px-3 py-3 text-[#F5F2EB] hover:bg-[#22222A]"
                  aria-label="Decrease quantity"
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>
                <span className="w-8 text-center font-mono text-sm tabular-nums">{quantity}</span>
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.min(Math.max(1, product.stock), q + 1))}
                  className="px-3 py-3 text-[#F5F2EB] hover:bg-[#22222A]"
                  aria-label="Increase quantity"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>

              <button
                type="button"
                disabled={outOfStock}
                onClick={() => {
                  onAddToCart(product, activeLabel, activePrice, quantity, activePhoto.url);
                }}
                className="inline-flex flex-1 items-center justify-center gap-2 bg-[#D4A84F] px-4 py-3 text-sm font-semibold text-[#141418] transition-colors hover:bg-[#E3BA68] disabled:cursor-not-allowed disabled:bg-[#2E2E38] disabled:text-[#7C776F]"
              >
                <ShoppingBag className="h-4 w-4" />
                {outOfStock
                  ? 'Currently Unavailable'
                  : `Add to Cart · ${formatPrice(activePrice * quantity, product.priceFormat)}`}
              </button>
            </div>
          </div>
        </div>

        {/* ALL PRODUCTS GRID BELOW (Main + More combined, 2 per row: 1 1 / 1 1 / 1 1) */}
        <section className="mt-12 border-t border-[#2E2E38] pt-8 pb-8">
          <div className="mb-5 flex items-end justify-between gap-3">
            <div>
              <h2 className="font-display text-2xl font-semibold text-[#F5F2EB] sm:text-3xl">
                All Products
              </h2>
              <p className="mt-0.5 text-xs text-[#A7A29A]">
                Main Products &amp; More Products ({orderedAllProducts.length} items)
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:gap-5">
            {orderedAllProducts.map((p) => (
              <ProductCard
                key={p.id}
                product={p}
                isOwner={isOwner}
                isWishlisted={wishlistIds.includes(p.id)}
                addToCartLabel="Add"
                onToggleWishlist={onToggleWishlist}
                onInspect={(picked) => onSelectProduct(picked)}
                onQuickAdd={onQuickAdd}
                onEdit={(picked) => {
                  onClose();
                  onEditProduct(picked);
                }}
                onDelete={(picked) => {
                  onClose();
                  onDeleteProduct(picked);
                }}
              />
            ))}
          </div>
        </section>
      </div>

      {/* FULL-SCREEN PHOTO LIGHTBOX */}
      {zoomed && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/95 p-3"
          onClick={() => setZoomed(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Full screen photo view"
        >
          <button
            type="button"
            onClick={() => setZoomed(false)}
            className="absolute top-4 right-4 z-10 inline-flex h-10 w-10 items-center justify-center border border-[#2E2E38] bg-[#141418] text-[#F5F2EB] hover:border-[#D4A84F]"
            aria-label="Close full screen photo"
          >
            <X className="h-5 w-5" />
          </button>
          <img
            src={activePhoto.url}
            alt={activePhoto.title || product.name}
            referrerPolicy="no-referrer"
            className="max-h-[92vh] max-w-[96vw] object-contain"
          />
        </div>
      )}
    </div>
  );
}
