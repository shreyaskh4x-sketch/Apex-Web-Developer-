import { useState } from 'react';
import { Heart, Image as ImageIcon, Pencil, Plus, Trash2 } from 'lucide-react';
import type { Product } from '../../shared/types';
import { formatPrice, METAL_LABELS } from '../utils/format';
import { Tilt3D } from './Tilt3D';

interface ProductCardProps {
  product: Product;
  isOwner: boolean;
  isWishlisted: boolean;
  addToCartLabel?: string;
  onToggleWishlist: (productId: string) => void;
  onInspect: (product: Product) => void;
  onQuickAdd: (product: Product) => void;
  onEdit: (product: Product) => void;
  onDelete: (product: Product) => void;
}

export function ProductCard({
  product,
  isOwner,
  isWishlisted,
  addToCartLabel = 'Add',
  onToggleWishlist,
  onInspect,
  onQuickAdd,
  onEdit,
  onDelete,
}: ProductCardProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const outOfStock = product.stock <= 0;
  const photoCount = product.photos?.length || 1;
  const discountPercent =
    product.compareAtPrice && product.compareAtPrice > product.price
      ? Math.round(((product.compareAtPrice - product.price) / product.compareAtPrice) * 100)
      : 0;

  return (
    <Tilt3D maxTilt={4.5} glare={true} className="h-full">
      <article className="gm-card-3d group flex h-full flex-col overflow-hidden border border-[#D4A84F]/28 bg-[#14141D]/68 transition-colors duration-200 hover:border-[#E3BA68]/80">
        {/* Square / 4:3 Responsive Image Frame */}
        <div className="relative aspect-square w-full overflow-hidden bg-[#101014] sm:aspect-[4/3]">
          <button
            type="button"
            onClick={() => onInspect(product)}
            className="block h-full w-full text-left focus-visible:outline-offset-[-2px]"
            aria-label={`View ${product.name}`}
          >
            {!imgFailed && product.imageUrl ? (
              <img
                src={product.imageUrl}
                alt={product.name}
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.06]"
              />
            ) : (
              <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#25252D] to-[#121216] p-3 text-center">
                <ImageIcon className="mb-1.5 h-6 w-6 text-[#D4A84F]/80" />
                <span className="font-display text-sm text-[#F5F2EB] sm:text-base">{product.name}</span>
              </div>
            )}
          </button>

          {/* Subtle vignette */}
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-[#101014]/85 to-transparent" />

          {/* Badge */}
          {product.badge && !isOwner && (
            <span className="absolute top-2 left-2 bg-[#D4A84F] px-1.5 py-0.5 text-[9px] font-semibold tracking-wider text-[#141418] uppercase sm:top-3 sm:left-3 sm:px-2.5 sm:py-1 sm:text-[10px]">
              {product.badge}
            </span>
          )}

          {/* Wishlist heart */}
          <button
            type="button"
            onClick={() => onToggleWishlist(product.id)}
            aria-label={isWishlisted ? `Remove ${product.name} from wishlist` : `Save ${product.name} to wishlist`}
            className={`absolute top-2 right-2 z-20 inline-flex h-7 w-7 items-center justify-center border transition-colors sm:top-3 sm:right-3 sm:h-8 sm:w-8 ${
              isWishlisted
                ? 'border-[#D4A84F] bg-[#D4A84F] text-[#141418]'
                : 'border-[#2E2E38] bg-[#141418]/85 text-[#F5F2EB] hover:border-[#D4A84F] hover:text-[#D4A84F]'
            }`}
          >
            <Heart className="h-3.5 w-3.5 sm:h-4 sm:w-4" fill={isWishlisted ? 'currentColor' : 'none'} />
          </button>

          {/* Photo count */}
          {photoCount > 1 && (
            <span className="absolute bottom-2 left-2 border border-[#2E2E38] bg-[#141418]/85 px-1.5 py-0.5 font-mono text-[9px] text-[#F5F2EB] tabular-nums sm:bottom-3 sm:left-3 sm:px-2 sm:py-1 sm:text-[10px]">
              {photoCount} photos
            </span>
          )}

          {/* Owner Edit/Delete controls */}
          {isOwner && (
            <div className="absolute top-2 left-2 z-20 flex items-center gap-1 sm:top-3 sm:left-3 sm:gap-1.5">
              <button
                type="button"
                onClick={() => onEdit(product)}
                className="inline-flex items-center gap-1 bg-[#F5F2EB] px-2 py-1 text-[10px] font-medium text-[#141418] transition-colors hover:bg-[#D4A84F] sm:px-2.5 sm:py-1.5 sm:text-[11px]"
              >
                <Pencil className="h-3 w-3" />
                <span className="hidden sm:inline">Edit</span>
              </button>
              <button
                type="button"
                onClick={() => onDelete(product)}
                className="inline-flex items-center border border-[#2E2E38] bg-[#141418]/90 p-1 text-[#F5F2EB] transition-colors hover:border-[#B94A48] hover:bg-[#B94A48] sm:p-1.5"
                aria-label={`Delete ${product.name}`}
              >
                <Trash2 className="h-3 w-3" />
              </button>
            </div>
          )}
        </div>

        {/* Clean Metadata & Price Row tuned for 2-column mobile & desktop */}
        <div className="flex flex-1 flex-col p-3 sm:p-5">
          <div className="truncate text-[10px] text-[#A7A29A] sm:text-[11px]">
            {product.category} · {METAL_LABELS[product.metal]}
          </div>

          <button
            type="button"
            onClick={() => onInspect(product)}
            className="mt-1 line-clamp-2 text-left font-display text-[17px] leading-tight font-semibold text-[#F5F2EB] transition-colors hover:text-[#D4A84F] sm:mt-1.5 sm:text-[23px] sm:leading-snug"
          >
            {product.name}
          </button>

          <div className="mt-auto flex flex-col gap-2.5 border-t border-[#2E2E38] pt-3 sm:flex-row sm:items-end sm:justify-between sm:gap-3 sm:pt-4">
            <div className="min-w-0">
              <div className="flex flex-wrap items-baseline gap-1.5 sm:gap-2">
                <span className="font-mono text-sm font-semibold text-[#D4A84F] tabular-nums sm:text-lg">
                  {formatPrice(product.price, product.priceFormat)}
                </span>
                {product.compareAtPrice && product.compareAtPrice > product.price && (
                  <span className="font-mono text-[10px] text-[#7C776F] line-through tabular-nums sm:text-xs">
                    {formatPrice(product.compareAtPrice, product.priceFormat)}
                  </span>
                )}
                {discountPercent > 0 && (
                  <span className="bg-[#1F8A4C] px-1.5 py-0.5 font-mono text-[9px] font-bold text-white sm:text-[10px]">
                    {discountPercent}% OFF
                  </span>
                )}
              </div>
              <div
                className={`mt-0.5 text-[10px] font-medium sm:text-[11px] ${
                  outOfStock
                    ? 'text-[#E06C65]'
                    : product.stock <= 5
                      ? 'text-[#D4A84F]'
                      : 'text-[#A7A29A]'
                }`}
              >
                {outOfStock
                  ? 'Out of stock'
                  : product.stock <= 5
                    ? `Only ${product.stock} left`
                    : 'In stock'}
              </div>
            </div>

            <button
              type="button"
              disabled={outOfStock}
              onClick={() => onQuickAdd(product)}
              className="gm-btn-3d inline-flex w-full items-center justify-center gap-1 bg-[#D4A84F] px-2.5 py-2 text-[11px] font-semibold text-[#141418] hover:bg-[#E3BA68] disabled:cursor-not-allowed disabled:bg-[#2E2E38] disabled:text-[#7C776F] disabled:shadow-none sm:w-auto sm:px-3.5 sm:text-xs whitespace-nowrap shrink-0"
            >
              <Plus className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
              <span>{addToCartLabel}</span>
            </button>
          </div>
        </div>
      </article>
    </Tilt3D>
  );
}
