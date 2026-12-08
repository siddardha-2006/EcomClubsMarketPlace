import React, { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Heart, ImageOff, Minus, Plus, ShoppingBag, X } from 'lucide-react';
import type { Product } from '../../types/models';
import { handleDriveImageError } from '../../utils/driveImage';
import { formatCurrency, getProductImages } from './types';

interface ProductDetailModalProps {
  product: Product | null;
  inBagQuantity: number;
  isWishlisted?: boolean;
  onToggleWishlist?: (product: Product) => void;
  onClose: () => void;
  onAddToBag: (product: Product, quantity: number) => void;
}

export const ProductDetailModal: React.FC<ProductDetailModalProps> = ({
  product,
  inBagQuantity,
  isWishlisted = false,
  onToggleWishlist,
  onClose,
  onAddToBag,
}) => {
  const [imageIndex, setImageIndex] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [brokenUrls, setBrokenUrls] = useState<Record<string, boolean>>({});
  const [addedFeedback, setAddedFeedback] = useState(false);

  useEffect(() => {
    setImageIndex(0);
    setQuantity(1);
    setBrokenUrls({});
    setAddedFeedback(false);
  }, [product?.id]);

  useEffect(() => {
    if (!product) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };

    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = originalOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [product, onClose]);

  if (!product) return null;

  const images = getProductImages(product);
  const currentUrl = images[imageIndex] ?? '';
  const availableToAdd = Math.max(0, product.stock_quantity - inBagQuantity);
  const isOutOfStock = product.stock_quantity <= 0;
  const isAtBagLimit = !isOutOfStock && availableToAdd === 0;

  const availabilityLabel = isOutOfStock
    ? 'Sold Out'
    : product.stock_quantity <= 5
    ? `Limited — ${product.stock_quantity} remaining`
    : `In Stock (${product.stock_quantity} available)`;

  const handleImgError = (url: string, e: React.SyntheticEvent<HTMLImageElement>) => {
    const img = e.currentTarget;
    if (img.dataset.driveFallbackTried === '1' || !img.src.includes('drive.google.com')) {
      setBrokenUrls((prev) => ({ ...prev, [url]: true }));
      return;
    }
    handleDriveImageError(e);
  };

  const handlePrevImage = () => {
    if (images.length <= 1) return;
    setImageIndex((prev) => (prev - 1 + images.length) % images.length);
  };

  const handleNextImage = () => {
    if (images.length <= 1) return;
    setImageIndex((prev) => (prev + 1) % images.length);
  };

  const handleSubmitAdd = () => {
    if (availableToAdd <= 0) return;
    const clampedQty = Math.min(quantity, availableToAdd);
    onAddToBag(product, clampedQty);
    setAddedFeedback(true);
    setQuantity(1);
    window.setTimeout(() => setAddedFeedback(false), 1600);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#0A0A0A]/65 backdrop-blur-[2px] md:items-center md:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sf-detail-title"
      onClick={onClose}
    >
      <div
        className="sf-sheet-enter relative flex max-h-[92vh] w-full flex-col overflow-y-auto border border-[#0A0A0A]/15 bg-[#FFFFFF] text-[#0A0A0A] shadow-2xl md:grid md:max-w-4xl md:grid-cols-12 md:overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Sticky top bar for mobile close + editorial label */}
        <div className="sticky top-0 z-20 flex items-center justify-between border-b border-[#0A0A0A]/[0.12] bg-[#FFFFFF]/95 px-4 py-3 backdrop-blur-md md:hidden">
          <span className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#525252]">
            {product.club_name}
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close product details"
            className="inline-flex h-8 w-8 items-center justify-center border border-[#0A0A0A]/[0.14] bg-[#FFFFFF] text-[#0A0A0A] hover:bg-[#0A0A0A] hover:text-[#FFFFFF]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Left Column: Multi-Image Google Drive Gallery */}
        <div className="flex flex-col border-b border-[#0A0A0A]/[0.12] bg-[#F7F7F7] md:col-span-6 md:border-b-0 md:border-r">
          <div className="relative aspect-square max-h-[42vh] w-full overflow-hidden bg-[#F7F7F7] md:aspect-[4/5] md:max-h-none">
            {currentUrl && !brokenUrls[currentUrl] ? (
              <img
                key={currentUrl}
                src={currentUrl}
                alt={`${product.title} — image ${imageIndex + 1}`}
                referrerPolicy="no-referrer"
                onError={(e) => handleImgError(currentUrl, e)}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-[#737373]">
                <ImageOff className="h-7 w-7 stroke-[1.5]" aria-hidden="true" />
                <span className="text-[11px] uppercase tracking-[0.08em]">
                  Image Preview Unavailable
                </span>
              </div>
            )}

            {images.length > 0 && (
              <span className="absolute left-3 top-3 border border-[#0A0A0A]/[0.14] bg-[#FFFFFF]/95 px-2 py-0.5 text-[10px] font-medium uppercase tracking-[0.08em] text-[#0A0A0A] tabular-nums">
                {String(imageIndex + 1).padStart(2, '0')} / {String(images.length).padStart(2, '0')}
              </span>
            )}

            {images.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={handlePrevImage}
                  aria-label="Previous image"
                  className="absolute left-3 top-1/2 -translate-y-1/2 border border-[#0A0A0A]/20 bg-[#FFFFFF]/95 p-2 text-[#0A0A0A] shadow-sm transition-colors hover:bg-[#0A0A0A] hover:text-[#FFFFFF] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0A0A0A]"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={handleNextImage}
                  aria-label="Next image"
                  className="absolute right-3 top-1/2 -translate-y-1/2 border border-[#0A0A0A]/20 bg-[#FFFFFF]/95 p-2 text-[#0A0A0A] shadow-sm transition-colors hover:bg-[#0A0A0A] hover:text-[#FFFFFF] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0A0A0A]"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </>
            )}
          </div>

          {/* Clickable Thumbnails */}
          {images.length > 1 && (
            <div className="sf-no-scrollbar flex items-center gap-2 overflow-x-auto border-t border-[#0A0A0A]/[0.12] bg-[#FFFFFF] p-3">
              {images.map((url, idx) => {
                const isSelected = idx === imageIndex;
                return (
                  <button
                    key={`${url}-${idx}`}
                    type="button"
                    onClick={() => setImageIndex(idx)}
                    aria-label={`View image ${idx + 1}`}
                    aria-pressed={isSelected}
                    className={`relative h-14 w-12 shrink-0 overflow-hidden border transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0A0A0A] ${
                      isSelected
                        ? 'border-[#0A0A0A] ring-1 ring-[#0A0A0A]'
                        : 'border-[#0A0A0A]/15 opacity-65 hover:opacity-100'
                    }`}
                  >
                    {!brokenUrls[url] ? (
                      <img
                        src={url}
                        alt=""
                        referrerPolicy="no-referrer"
                        onError={(e) => handleImgError(url, e)}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center bg-[#F7F7F7]">
                        <ImageOff className="h-3.5 w-3.5 text-[#737373]" />
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Column: Editorial Specs, Description & Bag Action */}
        <div className="flex flex-1 flex-col justify-between p-5 sm:p-7 md:col-span-6 md:overflow-y-auto">
          <div>
            <div className="hidden items-center justify-between border-b border-[#0A0A0A]/[0.12] pb-3 md:flex">
              <span className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#525252]">
                {product.club_name}
              </span>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close product details"
                className="inline-flex h-8 w-8 items-center justify-center border border-[#0A0A0A]/[0.14] text-[#0A0A0A] transition-colors hover:bg-[#0A0A0A] hover:text-[#FFFFFF] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0A0A0A]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-1 md:mt-5">
              <h2
                id="sf-detail-title"
                className="font-serif text-3xl font-medium leading-tight text-[#0A0A0A]"
              >
                {product.title}
              </h2>
              <p className="mt-2 font-serif text-xl italic text-[#525252] tabular-nums">
                {formatCurrency(product.price)}
              </p>
            </div>

            <p className="mt-4 text-sm leading-relaxed text-[#525252]">
              {product.description?.trim()
                ? product.description
                : 'Handcrafted student club release available for campus pickup.'}
            </p>

            {/* Hairline <dl> Specs Rhythm */}
            <dl className="mt-6 border-t border-[#0A0A0A]/[0.12] text-xs">
              <div className="flex items-center justify-between border-b border-[#0A0A0A]/[0.12] py-2.5">
                <dt className="uppercase tracking-[0.08em] text-[#737373]">Club</dt>
                <dd className="font-medium text-[#0A0A0A]">{product.club_name}</dd>
              </div>
              <div className="flex items-center justify-between border-b border-[#0A0A0A]/[0.12] py-2.5">
                <dt className="uppercase tracking-[0.08em] text-[#737373]">Category</dt>
                <dd className="font-medium text-[#0A0A0A]">
                  {product.category_name || 'Others'}
                  {product.subcategory ? ` · ${product.subcategory}` : ''}
                </dd>
              </div>
              <div className="flex items-center justify-between border-b border-[#0A0A0A]/[0.12] py-2.5">
                <dt className="uppercase tracking-[0.08em] text-[#737373]">Availability</dt>
                <dd className="font-medium text-[#0A0A0A] tabular-nums">{availabilityLabel}</dd>
              </div>
              <div className="flex items-center justify-between border-b border-[#0A0A0A]/[0.12] py-2.5">
                <dt className="uppercase tracking-[0.08em] text-[#737373]">Price</dt>
                <dd className="font-medium text-[#0A0A0A] tabular-nums">
                  {formatCurrency(product.price)}
                </dd>
              </div>
              <div className="flex items-center justify-between border-b border-[#0A0A0A]/[0.12] py-2.5">
                <dt className="uppercase tracking-[0.08em] text-[#737373]">Images</dt>
                <dd className="font-medium text-[#0A0A0A] tabular-nums">
                  {images.length} {images.length === 1 ? 'photo' : 'photos'}
                </dd>
              </div>
            </dl>
          </div>

          {/* Quantity + Monochrome Add to Bag CTA */}
          <div className="mt-6 space-y-3 pt-2">
            {inBagQuantity > 0 && (
              <p className="text-[11px] uppercase tracking-[0.08em] text-[#525252] tabular-nums">
                Currently in your pickup bag: {inBagQuantity}
              </p>
            )}

            <div className="flex items-stretch gap-2.5">
              {/* Quantity Stepper */}
              <div className="flex items-center border border-[#0A0A0A]/[0.2]">
                <button
                  type="button"
                  disabled={availableToAdd <= 0 || quantity <= 1}
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  aria-label="Decrease quantity"
                  className="px-3 py-3 text-[#0A0A0A] transition-colors hover:bg-[#F7F7F7] disabled:cursor-not-allowed disabled:opacity-35"
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>
                <span className="min-w-[34px] text-center text-xs font-semibold text-[#0A0A0A] tabular-nums">
                  {availableToAdd > 0 ? quantity : 0}
                </span>
                <button
                  type="button"
                  disabled={availableToAdd <= 0 || quantity >= availableToAdd}
                  onClick={() => setQuantity((q) => Math.min(availableToAdd, q + 1))}
                  aria-label="Increase quantity"
                  className="px-3 py-3 text-[#0A0A0A] transition-colors hover:bg-[#F7F7F7] disabled:cursor-not-allowed disabled:opacity-35"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>

              <button
                type="button"
                disabled={isOutOfStock || isAtBagLimit}
                onClick={handleSubmitAdd}
                className="flex flex-1 items-center justify-center gap-2 bg-[#0A0A0A] px-4 py-3 text-[11px] font-semibold uppercase tracking-[0.1em] text-[#FFFFFF] transition-colors hover:bg-[#262626] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0A0A0A] disabled:cursor-not-allowed disabled:bg-[#0A0A0A]/25"
              >
                <ShoppingBag className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {isOutOfStock
                    ? 'Sold Out'
                    : isAtBagLimit
                    ? 'Max Stock In Bag'
                    : addedFeedback
                    ? 'Added to Bag ✓'
                    : `Add to Bag — ${formatCurrency(product.price * quantity)}`}
                </span>
              </button>

              {onToggleWishlist && (
                <button
                  type="button"
                  onClick={() => onToggleWishlist(product)}
                  aria-label={isWishlisted ? 'Remove from saved items' : 'Save to wishlist'}
                  aria-pressed={isWishlisted}
                  className={`inline-flex w-11 shrink-0 items-center justify-center border transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0A0A0A] ${
                    isWishlisted
                      ? 'border-[#0A0A0A] bg-[#0A0A0A] text-[#FFFFFF]'
                      : 'border-[#0A0A0A]/[0.2] bg-[#FFFFFF] text-[#0A0A0A] hover:border-[#0A0A0A]'
                  }`}
                >
                  <Heart
                    className={`h-4 w-4 ${isWishlisted ? 'fill-current' : ''}`}
                    aria-hidden="true"
                  />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
