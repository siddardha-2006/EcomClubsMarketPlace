import React, { useState } from 'react';
import { Heart, ImageOff, Plus, Star } from 'lucide-react';
import type { Product } from '../../types/models';
import { handleDriveImageError } from '../../utils/driveImage';
import { formatCurrency, getDiscountMetrics, getProductImages } from './types';

interface ProductCardProps {
  product: Product;
  onInspect: (product: Product) => void;
  onQuickAdd: (product: Product) => void;
  inBagQuantity?: number;
  isWishlisted?: boolean;
  onToggleWishlist?: (product: Product) => void;
}

export const ProductCard: React.FC<ProductCardProps> = ({
  product,
  onInspect,
  onQuickAdd,
  inBagQuantity = 0,
  isWishlisted = false,
  onToggleWishlist,
}) => {
  const images = getProductImages(product);
  const coverImage = images[0] ?? '';
  const [imageBroken, setImageBroken] = useState(false);

  const isOutOfStock = product.stock_quantity <= 0;
  const isLowStock = !isOutOfStock && product.stock_quantity <= 5;
  const reachedBagLimit = inBagQuantity >= product.stock_quantity;
  const discount = getDiscountMetrics(product.price, product.original_price);

  const handleImgError = (e: React.SyntheticEvent<HTMLImageElement>) => {
    const img = e.currentTarget;
    if (img.dataset.driveFallbackTried === '1' || !img.src.includes('drive.google.com')) {
      setImageBroken(true);
      return;
    }
    handleDriveImageError(e);
  };

  return (
    <article className="group flex flex-col border border-[#0A0A0A]/[0.12] bg-[#FFFFFF] transition-colors duration-200 hover:border-[#0A0A0A]/40">
      <div className="relative aspect-[4/4.8] w-full overflow-hidden bg-[#F7F7F7]">
        <button
          type="button"
          onClick={() => onInspect(product)}
          aria-label={`Inspect ${product.title}`}
          className="block h-full w-full text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#0A0A0A]"
        >
          {coverImage && !imageBroken ? (
            <img
              src={coverImage}
              alt={product.title}
              loading="lazy"
              referrerPolicy="no-referrer"
              onError={handleImgError}
              className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
            />
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-[#F7F7F7] px-4 text-center text-[#737373]">
              <ImageOff className="h-5 w-5 stroke-[1.5]" aria-hidden="true" />
              <span className="text-[10px] uppercase tracking-[0.08em]">Preview Unavailable</span>
            </div>
          )}
        </button>

        {/* Top-left compact micro-labels */}
        <div className="pointer-events-none absolute left-2 top-2 flex flex-col items-start gap-1">
          {(isOutOfStock || isLowStock) && (
            <span
              className={`px-1.5 py-0.5 text-[8.5px] font-medium uppercase tracking-[0.07em] sm:px-2 sm:text-[9.5px] ${
                isOutOfStock
                  ? 'bg-[#0A0A0A] text-[#FFFFFF]'
                  : 'border border-[#0A0A0A]/20 bg-[#FFFFFF]/95 text-[#0A0A0A]'
              }`}
            >
              {isOutOfStock ? 'Sold Out' : `${product.stock_quantity} Left`}
            </span>
          )}
          {discount.hasDiscount && (
            <span className="bg-[#0A0A0A] px-1.5 py-0.5 text-[8.5px] font-bold uppercase tracking-[0.08em] text-[#FFFFFF] tabular-nums shadow-sm sm:px-2 sm:text-[9.5px]">
              -{discount.discountPercent}%
            </span>
          )}
        </div>

        {/* Top-right Wishlist Heart + Desktop Gallery Count */}
        <div className="pointer-events-none absolute right-2 top-2 flex flex-col items-end gap-1">
          {onToggleWishlist && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleWishlist(product);
              }}
              aria-label={isWishlisted ? `Remove ${product.title} from wishlist` : `Save ${product.title} to wishlist`}
              aria-pressed={isWishlisted}
              className={`pointer-events-auto inline-flex h-6 w-6 items-center justify-center border transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0A0A0A] sm:h-7 sm:w-7 ${
                isWishlisted
                  ? 'border-[#0A0A0A] bg-[#0A0A0A] text-[#FFFFFF]'
                  : 'border-[#0A0A0A]/[0.14] bg-[#FFFFFF]/90 text-[#0A0A0A] hover:border-[#0A0A0A]'
              }`}
            >
              <Heart
                className={`h-3 w-3 sm:h-3.5 sm:w-3.5 ${isWishlisted ? 'fill-current' : ''}`}
                aria-hidden="true"
              />
            </button>
          )}
          {images.length > 1 && (
            <span className="hidden border border-[#0A0A0A]/[0.14] bg-[#FFFFFF]/90 px-1.5 py-0.5 text-[9px] font-medium uppercase tracking-[0.08em] text-[#0A0A0A] tabular-nums sm:inline-block">
              {String(images.length).padStart(2, '0')} IMG
            </span>
          )}
        </div>

        {/* Compact Quick-add / Customize button */}
        <button
          type="button"
          disabled={isOutOfStock || reachedBagLimit}
          onClick={(e) => {
            e.stopPropagation();
            if (product.is_customizable) {
              onInspect(product);
            } else {
              onQuickAdd(product);
            }
          }}
          aria-label={
            isOutOfStock
              ? `${product.title} is sold out`
              : reachedBagLimit
              ? `Maximum stock of ${product.title} in bag`
              : product.is_customizable
              ? `Customize ${product.title}`
              : `Add ${product.title} to bag`
          }
          className="absolute bottom-2 right-2 inline-flex items-center gap-1 border border-[#0A0A0A] bg-[#FFFFFF]/95 px-2 py-1 text-[9px] font-semibold uppercase tracking-[0.07em] text-[#0A0A0A] transition-all duration-200 hover:bg-[#0A0A0A] hover:text-[#FFFFFF] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0A0A0A] disabled:cursor-not-allowed disabled:border-[#0A0A0A]/20 disabled:bg-[#F7F7F7] disabled:text-[#737373] sm:bottom-2.5 sm:right-2.5 sm:px-2.5 sm:py-1.5 sm:text-[10px]"
        >
          {!isOutOfStock && !reachedBagLimit && <Plus className="h-2.5 w-2.5 sm:h-3 sm:w-3" aria-hidden="true" />}
          <span>
            {isOutOfStock
              ? 'Sold Out'
              : reachedBagLimit
              ? 'In Bag'
              : product.is_customizable
              ? 'Custom'
              : 'Bag'}
          </span>
        </button>
      </div>

      {/* Spacious compact bottom metadata rows */}
      <button
        type="button"
        onClick={() => onInspect(product)}
        className="flex flex-1 flex-col justify-between gap-2 p-3 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#0A0A0A] sm:gap-2.5 sm:p-3.5"
      >
        <div className="space-y-1">
          <p className="truncate text-[9px] font-medium uppercase tracking-[0.07em] text-[#737373] sm:text-[10px]">
            {product.club_name}
            {product.is_customizable ? ' · Custom' : ''}
          </p>
          <h3 className="line-clamp-2 text-[12px] font-medium leading-[16px] text-[#0A0A0A] sm:text-sm sm:leading-[19px]">
            {product.title}
          </h3>
          {(product.rating_count ?? 0) > 0 && (
            <p className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#0A0A0A] tabular-nums">
              <Star className="h-2.5 w-2.5 fill-[#0A0A0A] text-[#0A0A0A] sm:h-3 sm:w-3" aria-hidden="true" />
              <span>{(product.rating_avg ?? 0).toFixed(1)}</span>
              <span className="font-normal text-[#737373]">({product.rating_count})</span>
            </p>
          )}
          {product.is_customizable && product.artists && product.artists.length > 0 && (
            <p className="truncate text-[9.5px] text-[#525252] sm:text-[10px]">
              {product.artists.length} {product.artists.length === 1 ? 'Artist' : 'Artists'}
            </p>
          )}
        </div>

        <div className="flex items-end justify-between gap-1.5 border-t border-[#0A0A0A]/[0.08] pt-2">
          <div className="min-w-0">
            <div className="flex flex-wrap items-baseline gap-1.5">
              <span className="text-[11.5px] font-semibold text-[#0A0A0A] tabular-nums sm:text-[13px]">
                {formatCurrency(product.price)}
              </span>
              {discount.hasDiscount && (
                <span className="text-[9.5px] text-[#737373] line-through tabular-nums sm:text-[10.5px]">
                  {formatCurrency(discount.originalPrice)}
                </span>
              )}
            </div>
            {discount.hasDiscount && (
              <p className="mt-0.5 text-[9px] font-semibold uppercase tracking-[0.05em] text-[#0A0A0A] tabular-nums sm:text-[9.5px]">
                Save {formatCurrency(discount.savingsAmount)}
              </p>
            )}
          </div>
          <span className="shrink-0 font-serif text-[11px] italic text-[#525252] transition-transform duration-200 group-hover:translate-x-0.5 sm:text-xs">
            View →
          </span>
        </div>
      </button>
    </article>
  );
};
