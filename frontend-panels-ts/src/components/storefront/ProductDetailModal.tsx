import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertCircle,
  Check,
  ChevronLeft,
  ChevronRight,
  Eye,
  Heart,
  ImageOff,
  Link2,
  Minus,
  Palette,
  Plus,
  ShoppingBag,
  Star,
  X,
} from 'lucide-react';
import type { Artist, Product } from '../../types/models';
import { handleDriveImageError, normalizeImageUrl } from '../../utils/driveImage';
import { ArtistPortfolioModal } from './ArtistPortfolioModal';
import {
  formatCurrency,
  getDiscountMetrics,
  getProductImages,
  type ProductCustomizationSelection,
} from './types';

interface ProductDetailModalProps {
  product: Product | null;
  inBagQuantity: number;
  isWishlisted?: boolean;
  onToggleWishlist?: (product: Product) => void;
  onClose: () => void;
  onAddToBag: (
    product: Product,
    quantity: number,
    customization?: ProductCustomizationSelection
  ) => void;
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

  const [selectedArtistId, setSelectedArtistId] = useState<string>('');
  const [customizationNote, setCustomizationNote] = useState<string>('');
  const [referenceImageInput, setReferenceImageInput] = useState<string>('');
  const [customError, setCustomError] = useState<string | null>(null);
  const [portfolioArtist, setPortfolioArtist] = useState<Artist | null>(null);

  useEffect(() => {
    setImageIndex(0);
    setQuantity(1);
    setBrokenUrls({});
    setAddedFeedback(false);
    setSelectedArtistId(product?.artists?.[0]?.id ?? '');
    setCustomizationNote('');
    setReferenceImageInput('');
    setCustomError(null);
    setPortfolioArtist(null);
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

  if (!product || typeof document === 'undefined') return null;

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

  const productArtists = product.artists ?? [];
  const isCustomizable = Boolean(product.is_customizable);
  const allowRefImage = isCustomizable && Boolean(product.allow_reference_image);
  const discount = getDiscountMetrics(product.price, product.original_price);

  const refUrlValidation = referenceImageInput.trim()
    ? normalizeImageUrl(referenceImageInput.trim())
    : null;
  const refPreviewUrl =
    refUrlValidation && refUrlValidation.ok ? refUrlValidation.url : null;

  const handleSubmitAdd = () => {
    if (availableToAdd <= 0) return;
    setCustomError(null);

    let chosenArtistId: string | null = null;
    let chosenArtistName = '';
    let finalRefUrl: string | null = null;

    if (isCustomizable) {
      if (productArtists.length > 0) {
        const chosen = productArtists.find((a) => a.id === selectedArtistId);
        if (!chosen) {
          setCustomError('Please choose an artist for this customizable product.');
          return;
        }
        chosenArtistId = chosen.id;
        chosenArtistName = chosen.name;
      }

      if (!customizationNote.trim()) {
        setCustomError('Please describe the customization you want before adding to bag.');
        return;
      }

      if (allowRefImage && referenceImageInput.trim()) {
        const normalized = normalizeImageUrl(referenceImageInput.trim());
        if (!normalized.ok) {
          setCustomError(normalized.error);
          return;
        }
        finalRefUrl = normalized.url;
      }
    }

    const clampedQty = Math.min(quantity, availableToAdd);
    onAddToBag(
      product,
      clampedQty,
      isCustomizable
        ? {
            artistId: chosenArtistId,
            artistName: chosenArtistName,
            customizationNote: customizationNote.trim(),
            referenceImageUrl: finalRefUrl,
          }
        : undefined
    );
    setAddedFeedback(true);
    setQuantity(1);
    if (isCustomizable) {
      setCustomizationNote('');
      setReferenceImageInput('');
    }
    window.setTimeout(() => setAddedFeedback(false), 1600);
  };

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0A0A0A]/65 p-3 backdrop-blur-[2px] md:p-6"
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
        <div className="sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-[#0A0A0A]/[0.12] bg-[#FFFFFF]/95 px-4 py-3 backdrop-blur-md md:hidden">
          <span className="min-w-0 truncate text-[11px] font-medium uppercase tracking-[0.08em] text-[#525252]">
            {product.club_name}
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close product details"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center border border-[#0A0A0A]/[0.14] bg-[#FFFFFF] text-[#0A0A0A] hover:bg-[#0A0A0A] hover:text-[#FFFFFF]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Left Column: Multi-Image Google Drive Gallery */}
        <div className="flex flex-col border-b border-[#0A0A0A]/[0.12] bg-[#F7F7F7] md:col-span-6 md:border-b-0 md:border-r">
          <div className="relative aspect-[4/3.6] max-h-[34vh] w-full overflow-hidden bg-[#F7F7F7] md:aspect-[4/5] md:max-h-none">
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
        <div className="flex min-w-0 flex-1 flex-col justify-between p-4 sm:p-7 md:col-span-6 md:overflow-y-auto">
          <div className="min-w-0">
            <div className="hidden items-center justify-between gap-3 border-b border-[#0A0A0A]/[0.12] pb-3 md:flex">
              <span className="min-w-0 truncate text-[11px] font-medium uppercase tracking-[0.08em] text-[#525252]">
                {product.club_name}
              </span>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close product details"
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center border border-[#0A0A0A]/[0.14] text-[#0A0A0A] transition-colors hover:bg-[#0A0A0A] hover:text-[#FFFFFF] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0A0A0A]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-1 md:mt-5">
              <h2
                id="sf-detail-title"
                className="break-words font-serif text-2xl font-medium leading-tight text-[#0A0A0A] sm:text-3xl"
              >
                {product.title}
              </h2>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <p className="font-serif text-xl font-semibold text-[#0A0A0A] tabular-nums sm:text-2xl">
                  {formatCurrency(product.price)}
                </p>
                {discount.hasDiscount && (
                  <>
                    <p className="font-serif text-base italic text-[#737373] line-through tabular-nums sm:text-lg">
                      {formatCurrency(discount.originalPrice)}
                    </p>
                    <span className="bg-[#0A0A0A] px-2 py-0.5 text-[9.5px] font-bold uppercase tracking-[0.08em] text-[#FFFFFF] tabular-nums sm:px-2.5 sm:text-[10px]">
                      {discount.discountPercent}% OFF · Save {formatCurrency(discount.savingsAmount)}
                    </span>
                  </>
                )}
              </div>
              {(product.rating_count ?? 0) > 0 && (
                <div className="mt-2 inline-flex items-center gap-1.5 border border-[#0A0A0A]/15 bg-[#F7F7F7] px-2.5 py-1 text-[11px] font-semibold text-[#0A0A0A] tabular-nums">
                  <Star className="h-3.5 w-3.5 fill-[#0A0A0A] text-[#0A0A0A]" aria-hidden="true" />
                  <span>{(product.rating_avg ?? 0).toFixed(1)} / 5</span>
                  <span className="font-normal text-[#525252]">
                    ({product.rating_count} {product.rating_count === 1 ? 'rating' : 'ratings'})
                  </span>
                </div>
              )}
            </div>

            <p className="mt-4 break-words text-sm leading-relaxed text-[#525252]">
              {product.description?.trim()
                ? product.description
                : 'Handcrafted student club release available for campus pickup.'}
            </p>

            {/* Hairline <dl> Specs Rhythm */}
            <dl className="mt-6 border-t border-[#0A0A0A]/[0.12] text-xs">
              <div className="flex items-start justify-between gap-4 border-b border-[#0A0A0A]/[0.12] py-2.5">
                <dt className="shrink-0 whitespace-nowrap uppercase tracking-[0.08em] text-[#737373]">
                  Club
                </dt>
                <dd className="min-w-0 flex-1 break-words text-right font-medium text-[#0A0A0A]">
                  {product.club_name}
                </dd>
              </div>
              <div className="flex items-start justify-between gap-4 border-b border-[#0A0A0A]/[0.12] py-2.5">
                <dt className="shrink-0 whitespace-nowrap uppercase tracking-[0.08em] text-[#737373]">
                  Super Category
                </dt>
                <dd className="min-w-0 flex-1 break-words text-right font-medium text-[#0A0A0A]">
                  {isCustomizable ? 'Customizable' : 'Non-Customizable'}
                </dd>
              </div>
              <div className="flex items-start justify-between gap-4 border-b border-[#0A0A0A]/[0.12] py-2.5">
                <dt className="shrink-0 whitespace-nowrap uppercase tracking-[0.08em] text-[#737373]">
                  Category
                </dt>
                <dd className="min-w-0 flex-1 break-words text-right font-medium text-[#0A0A0A]">
                  {product.category_name || 'Others'}
                  {product.subcategory ? ` · ${product.subcategory}` : ''}
                </dd>
              </div>
              <div className="flex items-start justify-between gap-4 border-b border-[#0A0A0A]/[0.12] py-2.5">
                <dt className="shrink-0 whitespace-nowrap uppercase tracking-[0.08em] text-[#737373]">
                  Availability
                </dt>
                <dd className="min-w-0 flex-1 break-words text-right font-medium text-[#0A0A0A] tabular-nums">
                  {availabilityLabel}
                </dd>
              </div>
              <div className="flex items-start justify-between gap-4 border-b border-[#0A0A0A]/[0.12] py-2.5">
                <dt className="shrink-0 whitespace-nowrap uppercase tracking-[0.08em] text-[#737373]">
                  Price
                </dt>
                <dd className="flex min-w-0 flex-1 flex-wrap items-center justify-end gap-2 text-right font-medium text-[#0A0A0A] tabular-nums">
                  {discount.hasDiscount && (
                    <span className="text-[#737373] line-through">
                      {formatCurrency(discount.originalPrice)}
                    </span>
                  )}
                  <span>{formatCurrency(product.price)}</span>
                </dd>
              </div>
              <div className="flex items-start justify-between gap-4 border-b border-[#0A0A0A]/[0.12] py-2.5">
                <dt className="shrink-0 whitespace-nowrap uppercase tracking-[0.08em] text-[#737373]">
                  Images
                </dt>
                <dd className="min-w-0 flex-1 text-right font-medium text-[#0A0A0A] tabular-nums">
                  {images.length} {images.length === 1 ? 'photo' : 'photos'}
                </dd>
              </div>
            </dl>

            {/* Customization Workflow (Artist Choice, Description, Extra Charges Notice & Portrait Ref Link) */}
            {isCustomizable && (
              <div className="mt-5 space-y-4 border border-[#0A0A0A]/[0.16] bg-[#F7F7F7] p-4">
                <div className="flex items-center justify-between border-b border-[#0A0A0A]/[0.12] pb-2">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#0A0A0A]">
                    <Palette className="h-3.5 w-3.5" aria-hidden="true" />
                    Customize This Piece
                  </span>
                  <span className="text-[10px] uppercase tracking-[0.06em] text-[#525252]">
                    {productArtists.length > 0
                      ? `${productArtists.length} ${productArtists.length === 1 ? 'Artist' : 'Artists'}`
                      : 'Club Crafted'}
                  </span>
                </div>

                {/* Artist Selector with Sample Artworks Preview */}
                {productArtists.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-[#525252]">
                      Choose Your Artist * (Tap &ldquo;View Artworks&rdquo; to see samples)
                    </p>
                    <div className="space-y-2">
                      {productArtists.map((artist) => {
                        const selected = selectedArtistId === artist.id;
                        return (
                          <div
                            key={artist.id}
                            className={`flex items-center justify-between gap-2.5 border p-2.5 transition-colors ${
                              selected
                                ? 'border-[#0A0A0A] bg-[#FFFFFF]'
                                : 'border-[#0A0A0A]/[0.14] bg-[#FFFFFF]/70 hover:border-[#0A0A0A]/50'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => setSelectedArtistId(artist.id)}
                              className="flex flex-1 items-center gap-2.5 text-left min-w-0"
                            >
                              <span
                                className={`flex h-4 w-4 shrink-0 items-center justify-center border ${
                                  selected
                                    ? 'border-[#0A0A0A] bg-[#0A0A0A] text-[#FFFFFF]'
                                    : 'border-[#0A0A0A]/30 bg-[#FFFFFF]'
                                }`}
                              >
                                {selected && <Check className="h-3 w-3 stroke-[2.5]" />}
                              </span>
                              {artist.avatar_url ? (
                                <img
                                  src={artist.avatar_url}
                                  alt={artist.name}
                                  referrerPolicy="no-referrer"
                                  onError={handleDriveImageError}
                                  className="h-8 w-8 shrink-0 rounded-full border border-[#0A0A0A]/15 object-cover"
                                />
                              ) : (
                                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#0A0A0A] text-[10px] font-semibold text-[#FFFFFF]">
                                  {artist.name.slice(0, 2).toUpperCase()}
                                </span>
                              )}
                              <span className="min-w-0">
                                <span className="block truncate text-xs font-semibold text-[#0A0A0A]">
                                  {artist.name}
                                </span>
                                <span className="block truncate text-[10px] text-[#737373]">
                                  {artist.specialty || 'Club Artist'} · {artist.artwork_urls?.length ?? 0}{' '}
                                  artworks
                                  {(artist.rating_count ?? 0) > 0
                                    ? ` · ★ ${(artist.rating_avg ?? 0).toFixed(1)} (${artist.rating_count})`
                                    : ''}
                                </span>
                              </span>
                            </button>

                            <button
                              type="button"
                              onClick={() => setPortfolioArtist(artist)}
                              className="inline-flex shrink-0 items-center gap-1 border border-[#0A0A0A]/25 bg-[#FFFFFF] px-2.5 py-1.5 text-[10px] font-semibold uppercase tracking-[0.06em] text-[#0A0A0A] hover:bg-[#0A0A0A] hover:text-[#FFFFFF]"
                            >
                              <Eye className="h-3 w-3" />
                              <span>View Artworks</span>
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Customization Description */}
                <div>
                  <label className="mb-1 block text-[10px] font-semibold uppercase tracking-[0.08em] text-[#525252]">
                    Describe Your Customization *
                  </label>
                  <textarea
                    rows={3}
                    maxLength={1000}
                    value={customizationNote}
                    onChange={(e) => setCustomizationNote(e.target.value)}
                    placeholder="Describe custom name, colors, size, theme, message, or layout details…"
                    className="w-full border border-[#0A0A0A]/20 bg-[#FFFFFF] px-3 py-2 text-xs text-[#0A0A0A] placeholder:text-[#737373] focus:border-[#0A0A0A] focus:outline-none"
                  />
                </div>

                {/* Extra Charges Notice */}
                <div className="flex items-start gap-2 border border-[#0A0A0A] bg-[#FFFFFF] px-3 py-2.5 text-[11px] text-[#0A0A0A]">
                  <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <p className="leading-relaxed">
                    <strong>Note:</strong> Extra customization requires extra charges. The club will
                    confirm any additional charges based on your customization details.
                  </p>
                </div>

                {/* Club-Enabled Reference Image Google Drive Link (Portraits / Drawings) */}
                {allowRefImage && (
                  <div className="space-y-2 border-t border-[#0A0A0A]/[0.12] pt-3">
                    <label className="mb-1 block text-[10px] font-semibold uppercase tracking-[0.08em] text-[#0A0A0A]">
                      Reference Image for Portrait / Drawing (Google Drive Link)
                    </label>
                    <div className="relative">
                      <Link2 className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#737373]" />
                      <input
                        type="url"
                        value={referenceImageInput}
                        onChange={(e) => setReferenceImageInput(e.target.value)}
                        placeholder="https://drive.google.com/file/d/.../view"
                        className="w-full border border-[#0A0A0A]/20 bg-[#FFFFFF] py-2 pl-8 pr-3 text-xs text-[#0A0A0A] placeholder:text-[#737373] focus:border-[#0A0A0A] focus:outline-none"
                      />
                    </div>
                    <p className="text-[10px] leading-relaxed text-[#737373]">
                      Share your Google Drive photo as <strong>Anyone with the link → Viewer</strong>{' '}
                      so your chosen artist can draw from it.
                    </p>
                    {refPreviewUrl && (
                      <div className="flex items-center gap-2.5 border border-[#0A0A0A]/15 bg-[#FFFFFF] p-2">
                        <img
                          src={refPreviewUrl}
                          alt="Reference preview"
                          referrerPolicy="no-referrer"
                          onError={handleDriveImageError}
                          className="h-12 w-12 shrink-0 border border-[#0A0A0A]/15 object-cover"
                        />
                        <span className="text-[11px] font-medium text-[#0A0A0A]">
                          Reference image ready to attach to order
                        </span>
                      </div>
                    )}
                  </div>
                )}

                {customError && (
                  <div className="border border-[#0A0A0A] bg-[#FFFFFF] px-3 py-2 text-xs font-medium text-[#0A0A0A]">
                    {customError}
                  </div>
                )}
              </div>
            )}

            {/* Verified Customer Reviews */}
            {product.recent_reviews && product.recent_reviews.length > 0 && (
              <div className="mt-5 space-y-2.5 border-t border-[#0A0A0A]/[0.12] pt-4">
                <p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-[#737373]">
                  Verified Buyer Ratings ({product.rating_count ?? product.recent_reviews.length})
                </p>
                <div className="space-y-2">
                  {product.recent_reviews.map((rev) => (
                    <div
                      key={rev.id}
                      className="border border-[#0A0A0A]/[0.1] bg-[#F7F7F7] px-3 py-2 text-[11px]"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold text-[#0A0A0A]">{rev.reviewer_name}</span>
                        <span className="inline-flex items-center gap-2 font-semibold text-[#0A0A0A] tabular-nums">
                          <span className="inline-flex items-center gap-1">
                            <Star className="h-3 w-3 fill-[#0A0A0A]" />
                            {rev.product_rating}/5
                          </span>
                          {rev.artist_rating != null && rev.artist_name && (
                            <span className="text-[#525252]">
                              · Artist ({rev.artist_name}): ★ {rev.artist_rating}/5
                            </span>
                          )}
                        </span>
                      </div>
                      {rev.review_comment && (
                        <p className="mt-1 text-[#525252]">{rev.review_comment}</p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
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

      <ArtistPortfolioModal
        artist={portfolioArtist}
        isSelected={Boolean(portfolioArtist && selectedArtistId === portfolioArtist.id)}
        onSelectArtist={(artist) => setSelectedArtistId(artist.id)}
        onClose={() => setPortfolioArtist(null)}
      />
    </div>,
    document.body
  );
};
