import React, { useState } from 'react';
import { ImageOff, Plus } from 'lucide-react';
import type { Product } from '../../types/models';
import { handleDriveImageError } from '../../utils/driveImage';
import { formatCurrency, getProductImages } from './types';

interface ProductCardProps {
  product: Product;
  onInspect: (product: Product) => void;
  onQuickAdd: (product: Product) => void;
  inBagQuantity?: number;
}

export const ProductCard: React.FC<ProductCardProps> = ({
  product,
  onInspect,
  onQuickAdd,
  inBagQuantity = 0,
}) => {
  const images = getProductImages(product);
  const coverImage = images[0] ?? '';
  const [imageBroken, setImageBroken] = useState(false);

  const isOutOfStock = product.stock_quantity <= 0;
  const isLowStock = !isOutOfStock && product.stock_quantity <= 5;
  const reachedBagLimit = inBagQuantity >= product.stock_quantity;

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
      <div className="relative aspect-[4/5] w-full overflow-hidden bg-[#F7F7F7]">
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

        {/* Top-left stock status micro-label */}
        {(isOutOfStock || isLowStock) && (
          <span
            className={`pointer-events-none absolute left-2.5 top-2.5 px-2 py-0.5 text-[10px] font-medium uppercase tracking-[0.08em] ${
              isOutOfStock
                ? 'bg-[#0A0A0A] text-[#FFFFFF]'
                : 'border border-[#0A0A0A]/20 bg-[#FFFFFF]/95 text-[#0A0A0A]'
            }`}
          >
            {isOutOfStock ? 'Sold Out' : `${product.stock_quantity} Left`}
          </span>
        )}

        {/* Top-right gallery count */}
        {images.length > 1 && (
          <span className="pointer-events-none absolute right-2.5 top-2.5 border border-[#0A0A0A]/[0.14] bg-[#FFFFFF]/90 px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-[0.08em] text-[#0A0A0A] tabular-nums">
            {String(images.length).padStart(2, '0')} IMG
          </span>
        )}

        {/* Quick-add button */}
        <button
          type="button"
          disabled={isOutOfStock || reachedBagLimit}
          onClick={(e) => {
            e.stopPropagation();
            onQuickAdd(product);
          }}
          aria-label={
            isOutOfStock
              ? `${product.title} is sold out`
              : reachedBagLimit
              ? `Maximum stock of ${product.title} in bag`
              : `Add ${product.title} to bag`
          }
          className="absolute bottom-2.5 right-2.5 inline-flex items-center gap-1 border border-[#0A0A0A] bg-[#FFFFFF]/95 px-2.5 py-1.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-[#0A0A0A] transition-all duration-200 hover:bg-[#0A0A0A] hover:text-[#FFFFFF] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0A0A0A] disabled:cursor-not-allowed disabled:border-[#0A0A0A]/20 disabled:bg-[#F7F7F7] disabled:text-[#737373]"
        >
          {!isOutOfStock && !reachedBagLimit && <Plus className="h-3 w-3" aria-hidden="true" />}
          <span>{isOutOfStock ? 'Sold Out' : reachedBagLimit ? 'In Bag' : 'Bag'}</span>
        </button>
      </div>

      {/* Quiet bottom metadata rows */}
      <button
        type="button"
        onClick={() => onInspect(product)}
        className="flex flex-1 flex-col justify-between gap-2 p-3 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#0A0A0A]"
      >
        <div>
          <p className="text-[10px] font-medium uppercase tracking-[0.08em] text-[#737373] truncate">
            {product.club_name}
            {product.category_name ? ` · ${product.category_name}` : ''}
          </p>
          <h3 className="mt-1 line-clamp-2 text-sm font-medium leading-snug text-[#0A0A0A]">
            {product.title}
          </h3>
        </div>

        <div className="flex items-center justify-between border-t border-[#0A0A0A]/[0.08] pt-2">
          <span className="text-xs font-semibold text-[#0A0A0A] tabular-nums">
            {formatCurrency(product.price)}
          </span>
          <span className="font-serif text-xs italic text-[#525252] transition-transform duration-200 group-hover:translate-x-0.5">
            Inspect →
          </span>
        </div>
      </button>
    </article>
  );
};
