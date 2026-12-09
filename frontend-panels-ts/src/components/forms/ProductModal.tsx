import React, { useEffect, useMemo, useState } from 'react';
import { ImagePlus, Link2, Palette, Plus, Sparkles, Star, Trash2, X } from 'lucide-react';
import {
  createProduct,
  fetchCategories,
  fetchClubArtists,
  updateProduct,
  type PanelScope,
} from '../../api/apiClient';
import type { Artist, Category, Club, Product, ProductStatus } from '../../types/models';
import { handleDriveImageError, normalizeImageUrl } from '../../utils/driveImage';
import { Loader3D } from '../common/Loader3D';

const MAX_IMAGES = 10;
const EMPTY_CLUBS: Club[] = [];

interface ProductModalProps {
  isOpen: boolean;
  scope: PanelScope;
  clubs?: Club[];
  categories?: Category[];
  defaultClubId?: string | null;
  product?: Product | null;
  onClose: () => void;
  onSaved: (product: Product) => void;
}

export const ProductModal: React.FC<ProductModalProps> = ({
  isOpen,
  scope,
  clubs = EMPTY_CLUBS,
  categories: categoriesProp,
  defaultClubId = null,
  product = null,
  onClose,
  onSaved,
}) => {
  const isEditing = Boolean(product);

  const [fetchedCategories, setFetchedCategories] = useState<Category[]>([]);
  const activeCategories = useMemo(
    () => (categoriesProp && categoriesProp.length > 0 ? categoriesProp : fetchedCategories).filter((c) => c.is_active),
    [categoriesProp, fetchedCategories]
  );

  const [clubId, setClubId] = useState<string>('');
  const [categoryId, setCategoryId] = useState<string>('');
  const [subcategory, setSubcategory] = useState<string>('');
  const [title, setTitle] = useState<string>('');
  const [description, setDescription] = useState<string>('');
  const [originalPrice, setOriginalPrice] = useState<string>('');
  const [price, setPrice] = useState<string>('0.00');
  const [stockQuantity, setStockQuantity] = useState<string>('0');
  const [status, setStatus] = useState<ProductStatus>('draft');
  const [isSpotlight, setIsSpotlight] = useState<boolean>(false);
  const [isHighlighted, setIsHighlighted] = useState<boolean>(false);
  const [isCustomizable, setIsCustomizable] = useState<boolean>(false);
  const [allowReferenceImage, setAllowReferenceImage] = useState<boolean>(false);
  const [selectedArtistIds, setSelectedArtistIds] = useState<string[]>([]);
  const [clubArtists, setClubArtists] = useState<Artist[]>([]);
  const [loadingArtists, setLoadingArtists] = useState<boolean>(false);

  const [imageInput, setImageInput] = useState<string>('');
  const [imageUrls, setImageUrls] = useState<string[]>([]);
  const [previewIndex, setPreviewIndex] = useState<number>(0);

  const [submitting, setSubmitting] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    if (categoriesProp && categoriesProp.length > 0) return;

    fetchCategories()
      .then((res) => setFetchedCategories(res.categories))
      .catch(() => {
        // Non-fatal fallback
      });
  }, [isOpen, categoriesProp]);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    setError(null);
    setImageInput('');
    setPreviewIndex(0);

    if (product) {
      setClubId(product.club_id);
      setCategoryId(product.category_id ?? '');
      setSubcategory(product.subcategory ?? '');
      setTitle(product.title);
      setDescription(product.description);
      setOriginalPrice(
        product.original_price !== null && product.original_price !== undefined
          ? product.original_price.toFixed(2)
          : ''
      );
      setPrice(product.price.toFixed(2));
      setStockQuantity(String(product.stock_quantity));
      setStatus(product.status);
      setIsSpotlight(Boolean(product.is_spotlight));
      setIsHighlighted(Boolean(product.is_highlighted));
      setIsCustomizable(Boolean(product.is_customizable));
      setAllowReferenceImage(Boolean(product.allow_reference_image));
      setSelectedArtistIds(
        product.artist_ids ?? product.artists?.map((a) => a.id) ?? []
      );
      const initialImages =
        product.image_urls?.length > 0
          ? product.image_urls
          : product.thumbnail_url
          ? [product.thumbnail_url]
          : [];
      setImageUrls(initialImages);
    } else {
      const defaultCat = activeCategories[0] ?? null;
      setClubId(defaultClubId ?? clubs[0]?.id ?? '');
      setCategoryId(defaultCat?.id ?? '');
      setSubcategory(defaultCat?.subcategories?.[0] ?? 'Other');
      setTitle('');
      setDescription('');
      setOriginalPrice('');
      setPrice('0.00');
      setStockQuantity('10');
      setStatus('published');
      setIsSpotlight(false);
      setIsHighlighted(false);
      setIsCustomizable(false);
      setAllowReferenceImage(false);
      setSelectedArtistIds([]);
      setImageUrls([]);
    }
    // Only reset form state when modal opens or the target product changes — never on background prop/array reference updates
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, product?.id]);

  const targetArtistClubId = scope === 'admin' ? clubId : defaultClubId ?? '';

  useEffect(() => {
    if (!isOpen || !isCustomizable) {
      return;
    }
    if (scope === 'admin' && !targetArtistClubId) {
      setClubArtists([]);
      return;
    }

    let cancelled = false;
    setLoadingArtists(true);
    fetchClubArtists(scope === 'admin' ? targetArtistClubId : undefined)
      .then((res) => {
        if (!cancelled) {
          setClubArtists(res.artists ?? []);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setClubArtists([]);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoadingArtists(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, isCustomizable, scope, targetArtistClubId]);

  useEffect(() => {
    if (!isOpen || clubId || scope !== 'admin' || clubs.length === 0) return;
    setClubId(defaultClubId ?? clubs[0].id);
  }, [isOpen, clubId, scope, defaultClubId, clubs]);

  useEffect(() => {
    if (!isOpen || categoryId || activeCategories.length === 0) return;
    const fallbackCat = activeCategories[0];
    setCategoryId(fallbackCat.id);
    if (!subcategory) {
      setSubcategory(fallbackCat.subcategories[0] ?? 'Other');
    }
  }, [isOpen, categoryId, subcategory, activeCategories]);

  const selectedCategory = useMemo(
    () => activeCategories.find((c) => c.id === categoryId) ?? null,
    [activeCategories, categoryId]
  );

  const subcategoryOptions = useMemo(() => {
    const subs = selectedCategory?.subcategories ?? [];
    const withOther = subs.some((s) => s.toLowerCase() === 'other') ? subs : [...subs, 'Other'];
    if (subcategory && !withOther.includes(subcategory)) {
      return [subcategory, ...withOther];
    }
    return withOther;
  }, [selectedCategory, subcategory]);

  if (!isOpen) {
    return null;
  }

  const addLinksFromInput = (rawText: string) => {
    const candidates = rawText
      .split(/[\r\n,]+/)
      .map((s) => s.trim())
      .filter(Boolean);

    if (candidates.length === 0) {
      return;
    }

    const next = [...imageUrls];
    for (const candidate of candidates) {
      if (next.length >= MAX_IMAGES) {
        setError(`You can attach up to ${MAX_IMAGES} images per product.`);
        break;
      }
      const normalized = normalizeImageUrl(candidate);
      if (!normalized.ok) {
        setError(normalized.error);
        return;
      }
      if (!next.includes(normalized.url)) {
        next.push(normalized.url);
      }
    }

    setError(null);
    setImageUrls(next);
    setPreviewIndex(Math.max(0, next.length - 1));
    setImageInput('');
  };

  const handleRemoveImage = (idx: number) => {
    const next = imageUrls.filter((_, i) => i !== idx);
    setImageUrls(next);
    setPreviewIndex((prev) => {
      if (next.length === 0) return 0;
      if (prev >= next.length) return next.length - 1;
      return prev;
    });
  };

  const handleSetPrimary = (idx: number) => {
    if (idx === 0 || idx >= imageUrls.length) return;
    const target = imageUrls[idx];
    const reordered = [target, ...imageUrls.filter((_, i) => i !== idx)];
    setImageUrls(reordered);
    setPreviewIndex(0);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!title.trim()) {
      setError('Product title is required.');
      return;
    }
    if (scope === 'admin' && !clubId) {
      setError('Please select a target club.');
      return;
    }

    // If user typed a link in the box without clicking "Add", include it automatically
    let finalImages = [...imageUrls];
    if (imageInput.trim()) {
      const normalized = normalizeImageUrl(imageInput.trim());
      if (!normalized.ok) {
        setError(normalized.error);
        return;
      }
      if (!finalImages.includes(normalized.url)) {
        if (finalImages.length >= MAX_IMAGES) {
          setError(`You can attach up to ${MAX_IMAGES} images per product.`);
          return;
        }
        finalImages = [...finalImages, normalized.url];
      }
    }

    if (finalImages.length === 0) {
      setError('Please add at least one Google Drive or HTTPS image link.');
      return;
    }

    const parsedPrice = Number.parseFloat(price);
    if (!Number.isFinite(parsedPrice) || parsedPrice < 0) {
      setError('Selling / discounted price must be a valid non-negative number.');
      return;
    }

    let parsedOriginalPrice: number | null = null;
    if (originalPrice.trim() !== '') {
      const candidate = Number.parseFloat(originalPrice);
      if (!Number.isFinite(candidate) || candidate < 0) {
        setError('Actual (slashed) price must be a valid non-negative number.');
        return;
      }
      if (candidate < parsedPrice) {
        setError('Actual (slashed) price must be greater than or equal to the selling price.');
        return;
      }
      parsedOriginalPrice = candidate;
    }

    setSubmitting(true);
    try {
      const basePayload = {
        ...(scope === 'admin'
          ? { club_id: clubId, is_spotlight: isSpotlight, is_highlighted: isHighlighted }
          : { allow_reference_image: isCustomizable ? allowReferenceImage : false }),
        category_id: categoryId || null,
        subcategory: subcategory.trim() || 'Other',
        title: title.trim(),
        description: description.trim(),
        original_price: parsedOriginalPrice,
        price: parsedPrice,
        stock_quantity: Number.parseInt(stockQuantity, 10) || 0,
        status,
        image_urls: finalImages,
        is_customizable: isCustomizable,
        artist_ids: isCustomizable ? selectedArtistIds : [],
      };

      const res =
        isEditing && product
          ? await updateProduct(scope, { ...basePayload, id: product.id })
          : await createProduct(scope, basePayload);
      onSaved(res.product);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save product.');
    } finally {
      setSubmitting(false);
    }
  };

  const activePreviewUrl = imageUrls[previewIndex] ?? imageUrls[0] ?? null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 sm:p-4">
      <div className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-border-gray bg-white shadow-xl">
        <div className="flex shrink-0 items-center justify-between border-b border-border-gray px-6 py-4">
          <div>
            <h2 className="text-lg font-semibold text-charcoal">
              {isEditing ? 'Edit Product' : 'Add New Product'}
            </h2>
            <p className="text-xs text-muted-slate">
              Attach up to {MAX_IMAGES} Google Drive image links per product (zero storage cost).
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-muted-slate hover:bg-maroon-tint hover:text-maroon"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          <div className="flex-1 space-y-6 overflow-y-auto p-6">
          {error && (
            <div className="rounded-lg border border-maroon/25 bg-maroon-tint px-4 py-3 text-sm text-maroon">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* Left Column: Product Metadata */}
            <div className="space-y-4">
              {scope === 'admin' && (
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wide text-charcoal mb-1.5">
                    Club
                  </label>
                  <select
                    value={clubId}
                    onChange={(e) => {
                      setClubId(e.target.value);
                      setSelectedArtistIds([]);
                    }}
                    required
                    className="w-full rounded-lg border border-border-gray bg-white px-3 py-2 text-sm text-charcoal focus:border-maroon focus:outline-none focus:ring-2 focus:ring-maroon/20"
                  >
                    <option value="">Select a club…</option>
                    {clubs.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} {!c.is_active ? '(Inactive)' : ''}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-charcoal mb-1.5">
                  Product Title
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Hand-Painted Ceramic Mug"
                  required
                  maxLength={180}
                  className="w-full rounded-lg border border-border-gray bg-white px-3 py-2 text-sm text-charcoal focus:border-maroon focus:outline-none focus:ring-2 focus:ring-maroon/20"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wide text-charcoal mb-1.5">
                    Category
                  </label>
                  <select
                    value={categoryId}
                    onChange={(e) => {
                      const nextId = e.target.value;
                      setCategoryId(nextId);
                      const nextCat = activeCategories.find((c) => c.id === nextId);
                      setSubcategory(nextCat?.subcategories?.[0] ?? 'Other');
                    }}
                    className="w-full rounded-lg border border-border-gray bg-white px-3 py-2 text-sm text-charcoal focus:border-maroon focus:outline-none focus:ring-2 focus:ring-maroon/20"
                  >
                    {activeCategories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wide text-charcoal mb-1.5">
                    Subcategory
                  </label>
                  <select
                    value={subcategory}
                    onChange={(e) => setSubcategory(e.target.value)}
                    className="w-full rounded-lg border border-border-gray bg-white px-3 py-2 text-sm text-charcoal focus:border-maroon focus:outline-none focus:ring-2 focus:ring-maroon/20"
                  >
                    {subcategoryOptions.map((sub) => (
                      <option key={sub} value={sub}>
                        {sub}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-charcoal mb-1.5">
                  Description
                </label>
                <textarea
                  rows={4}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Materials, dimensions, pickup instructions…"
                  className="w-full rounded-lg border border-border-gray bg-white px-3 py-2 text-sm text-charcoal focus:border-maroon focus:outline-none focus:ring-2 focus:ring-maroon/20"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wide text-charcoal mb-1.5">
                    Actual Price (₹) <span className="font-normal text-muted-slate">(Slashed)</span>
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={originalPrice}
                    onChange={(e) => setOriginalPrice(e.target.value)}
                    placeholder="Optional MRP"
                    className="w-full rounded-lg border border-border-gray bg-white px-3 py-2 text-sm text-charcoal focus:border-maroon focus:outline-none focus:ring-2 focus:ring-maroon/20"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wide text-charcoal mb-1.5">
                    Discounted / Selling Price (₹) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    required
                    className="w-full rounded-lg border border-border-gray bg-white px-3 py-2 text-sm text-charcoal focus:border-maroon focus:outline-none focus:ring-2 focus:ring-maroon/20"
                  />
                </div>
              </div>

              {(() => {
                const mrp = Number.parseFloat(originalPrice);
                const sell = Number.parseFloat(price);
                if (Number.isFinite(mrp) && Number.isFinite(sell) && mrp > sell && mrp > 0) {
                  const pct = Math.max(1, Math.round(((mrp - sell) / mrp) * 100));
                  const save = (mrp - sell).toLocaleString('en-IN', {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  });
                  return (
                    <div className="flex items-center justify-between rounded-lg border border-maroon/25 bg-maroon-tint px-3 py-2 text-xs">
                      <span className="text-charcoal">
                        Storefront Preview:{' '}
                        <span className="line-through text-muted-slate">
                          ₹{mrp.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </span>{' '}
                        <strong className="text-maroon">
                          ₹{sell.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                        </strong>
                      </span>
                      <span className="rounded bg-maroon px-2 py-0.5 text-[10px] font-bold text-white">
                        {pct}% OFF · Save ₹{save}
                      </span>
                    </div>
                  );
                }
                return null;
              })()}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wide text-charcoal mb-1.5">
                    Stock
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={stockQuantity}
                    onChange={(e) => setStockQuantity(e.target.value)}
                    required
                    className="w-full rounded-lg border border-border-gray bg-white px-3 py-2 text-sm text-charcoal focus:border-maroon focus:outline-none focus:ring-2 focus:ring-maroon/20"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wide text-charcoal mb-1.5">
                    Status
                  </label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as ProductStatus)}
                    className="w-full rounded-lg border border-border-gray bg-white px-3 py-2 text-sm text-charcoal focus:border-maroon focus:outline-none focus:ring-2 focus:ring-maroon/20"
                  >
                    <option value="published">Published</option>
                    <option value="draft">Draft</option>
                    <option value="archived">Archived</option>
                  </select>
                </div>
              </div>

              {/* Super Category: Customizable vs Non-Customizable */}
              <div className="rounded-lg border border-border-gray bg-surface p-3 space-y-3">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wide text-charcoal mb-1.5">
                    Super Category
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setIsCustomizable(false);
                        setAllowReferenceImage(false);
                      }}
                      className={`rounded-lg border px-3 py-2 text-xs font-semibold transition-colors ${
                        !isCustomizable
                          ? 'border-maroon bg-maroon text-white'
                          : 'border-border-gray bg-white text-charcoal hover:border-maroon/40'
                      }`}
                    >
                      Non-Customizable
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsCustomizable(true)}
                      className={`rounded-lg border px-3 py-2 text-xs font-semibold transition-colors ${
                        isCustomizable
                          ? 'border-maroon bg-maroon text-white'
                          : 'border-border-gray bg-white text-charcoal hover:border-maroon/40'
                      }`}
                    >
                      Customizable
                    </button>
                  </div>
                </div>

                {isCustomizable && (
                  <div className="space-y-3 border-t border-border-gray pt-3">
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-charcoal">
                          <Palette className="h-3.5 w-3.5 text-maroon" />
                          Available Artists ({selectedArtistIds.length} selected)
                        </span>
                      </div>

                      {loadingArtists ? (
                        <p className="text-xs text-muted-slate">Loading club artists…</p>
                      ) : clubArtists.length === 0 ? (
                        <p className="rounded-md border border-dashed border-border-gray bg-white px-3 py-2 text-[11px] text-muted-slate">
                          No artists found for this club yet. Add artists and their sample artworks in{' '}
                          <strong>Club Artists</strong> so buyers can choose an artist.
                        </p>
                      ) : (
                        <div className="max-h-36 space-y-1.5 overflow-y-auto pr-1">
                          {clubArtists
                            .filter((a) => a.is_active !== false || selectedArtistIds.includes(a.id))
                            .map((artist) => {
                              const checked = selectedArtistIds.includes(artist.id);
                              return (
                                <label
                                  key={artist.id}
                                  className={`flex cursor-pointer items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-xs transition-colors ${
                                    checked
                                      ? 'border-maroon bg-maroon-tint/70'
                                      : 'border-border-gray bg-white hover:bg-surface'
                                  }`}
                                >
                                  <span className="flex items-center gap-2 min-w-0">
                                    <input
                                      type="checkbox"
                                      checked={checked}
                                      onChange={() =>
                                        setSelectedArtistIds((prev) =>
                                          prev.includes(artist.id)
                                            ? prev.filter((id) => id !== artist.id)
                                            : [...prev, artist.id]
                                        )
                                      }
                                      className="h-3.5 w-3.5 rounded border-border-gray text-maroon focus:ring-maroon"
                                    />
                                    <span className="truncate font-medium text-charcoal">
                                      {artist.name}
                                    </span>
                                    {artist.specialty && (
                                      <span className="truncate text-[11px] text-muted-slate">
                                        · {artist.specialty}
                                      </span>
                                    )}
                                  </span>
                                  <span className="shrink-0 text-[10px] font-semibold text-maroon">
                                    {artist.artwork_urls?.length ?? 0} artworks
                                  </span>
                                </label>
                              );
                            })}
                        </div>
                      )}
                    </div>

                    {scope === 'club' ? (
                      <label className="flex cursor-pointer items-start gap-2.5 rounded-lg border border-border-gray bg-white p-2.5 text-xs">
                        <input
                          type="checkbox"
                          checked={allowReferenceImage}
                          onChange={(e) => setAllowReferenceImage(e.target.checked)}
                          className="mt-0.5 h-4 w-4 rounded border-border-gray text-maroon focus:ring-maroon"
                        />
                        <span>
                          <span className="font-semibold text-charcoal">
                            Allow Customer Reference Image (Google Drive Link)
                          </span>
                          <span className="block text-[11px] text-muted-slate">
                            Enable for portraits, sketches, or drawing artworks so buyers can share a Drive photo link for the artist to draw.
                          </span>
                        </span>
                      </label>
                    ) : (
                      <p className="text-[11px] text-muted-slate">
                        Portrait/Drawing reference photo option:{' '}
                        <strong className="text-charcoal">
                          {allowReferenceImage ? 'Enabled by Club' : 'Disabled by Club'}
                        </strong>{' '}
                        (managed by the club coordinator).
                      </p>
                    )}
                  </div>
                )}
              </div>

              {scope === 'admin' && (
                <div className="rounded-lg border border-border-gray bg-surface p-3 space-y-2.5">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-charcoal">
                    Storefront Placement
                  </p>
                  <label className="flex cursor-pointer items-start gap-2.5 text-xs">
                    <input
                      type="checkbox"
                      checked={isSpotlight}
                      onChange={(e) => setIsSpotlight(e.target.checked)}
                      className="mt-0.5 h-4 w-4 rounded border-border-gray text-maroon focus:ring-maroon"
                    />
                    <span>
                      <span className="inline-flex items-center gap-1 font-semibold text-charcoal">
                        <Sparkles className="h-3.5 w-3.5 text-maroon" />
                        Feature in Hero Spotlight
                      </span>
                      <span className="block text-[11px] text-muted-slate">
                        Displays this product in the Storefront hero spotlight carousel.
                      </span>
                    </span>
                  </label>
                  <label className="flex cursor-pointer items-start gap-2.5 text-xs">
                    <input
                      type="checkbox"
                      checked={isHighlighted}
                      onChange={(e) => setIsHighlighted(e.target.checked)}
                      className="mt-0.5 h-4 w-4 rounded border-border-gray text-maroon focus:ring-maroon"
                    />
                    <span>
                      <span className="inline-flex items-center gap-1 font-semibold text-charcoal">
                        <Star className="h-3.5 w-3.5 text-maroon" />
                        Feature in Highlighted Drops
                      </span>
                      <span className="block text-[11px] text-muted-slate">
                        Pins this product into the Storefront Highlighted Drops section.
                      </span>
                    </span>
                  </label>
                </div>
              )}
            </div>

            {/* Right Column: Multiple Google Drive Image Links & 3D Card Preview */}
            <div className="flex flex-col space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold uppercase tracking-wide text-charcoal flex items-center gap-1.5">
                  <ImagePlus className="h-4 w-4 text-maroon" />
                  Product Images ({imageUrls.length}/{MAX_IMAGES})
                </label>
                <span className="text-[11px] text-muted-slate">Drive: Anyone with link</span>
              </div>

              {/* 3D Tilt Preview Frame */}
              <div className="scene-3d flex h-48 items-center justify-center rounded-lg border border-border-gray bg-maroon-tint/40 p-4">
                {activePreviewUrl ? (
                  <div className="tilt-3d-frame h-full w-full max-w-[240px] overflow-hidden rounded-xl border border-maroon/25 bg-white">
                    <img
                      src={activePreviewUrl}
                      alt={title || 'Product preview'}
                      referrerPolicy="no-referrer"
                      onError={handleDriveImageError}
                      className="h-full w-full object-cover"
                    />
                  </div>
                ) : (
                  <div className="flex flex-col items-center text-center">
                    <ImagePlus className="h-8 w-8 text-maroon/60" />
                    <p className="mt-2 text-xs font-medium text-charcoal">No product images added yet</p>
                    <p className="mt-0.5 text-[11px] text-muted-slate">
                      Paste Google Drive share links below to preview them here.
                    </p>
                  </div>
                )}
              </div>

              {/* Add Google Drive Link Input */}
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Link2 className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-slate" />
                  <input
                    type="text"
                    value={imageInput}
                    onChange={(e) => setImageInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        addLinksFromInput(imageInput);
                      }
                    }}
                    placeholder="https://drive.google.com/file/d/.../view"
                    className="w-full rounded-lg border border-border-gray bg-white py-2 pl-9 pr-3 text-xs text-charcoal focus:border-maroon focus:outline-none focus:ring-2 focus:ring-maroon/20"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => addLinksFromInput(imageInput)}
                  disabled={!imageInput.trim() || imageUrls.length >= MAX_IMAGES}
                  className="inline-flex items-center gap-1 rounded-lg border border-maroon bg-maroon-tint px-3 py-2 text-xs font-semibold text-maroon transition-colors hover:bg-maroon hover:text-white disabled:opacity-50"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add
                </button>
              </div>

              <p className="text-[11px] text-muted-slate">
                In Google Drive, right-click each image → <strong>Share</strong> → set access to{' '}
                <strong>Anyone with the link (Viewer)</strong>. You can add multiple links for one product.
              </p>

              {/* Multi-Image List */}
              {imageUrls.length > 0 && (
                <div className="max-h-36 space-y-2 overflow-y-auto pr-1">
                  {imageUrls.map((url, idx) => (
                    <div
                      key={url}
                      onClick={() => setPreviewIndex(idx)}
                      className={`flex cursor-pointer items-center justify-between gap-2.5 rounded-lg border p-2 transition-colors ${
                        previewIndex === idx
                          ? 'border-maroon bg-maroon-tint/70'
                          : 'border-border-gray bg-white hover:bg-surface'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <img
                          src={url}
                          alt={`Product view ${idx + 1}`}
                          referrerPolicy="no-referrer"
                          onError={handleDriveImageError}
                          className="h-9 w-9 shrink-0 rounded border border-border-gray object-cover bg-surface"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-semibold text-charcoal">Image #{idx + 1}</span>
                            {idx === 0 && (
                              <span className="rounded bg-maroon px-1.5 py-0.5 text-[10px] font-semibold text-white">
                                Primary
                              </span>
                            )}
                          </div>
                          <p className="truncate text-[11px] text-muted-slate max-w-[185px]">{url}</p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        {idx > 0 && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleSetPrimary(idx);
                            }}
                            title="Set as primary thumbnail"
                            className="rounded p-1 text-muted-slate hover:bg-maroon-tint hover:text-maroon"
                          >
                            <Star className="h-3.5 w-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleRemoveImage(idx);
                          }}
                          title="Remove image"
                          className="rounded p-1 text-muted-slate hover:bg-maroon-tint hover:text-maroon"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
          </div>

          <div className="flex shrink-0 items-center justify-end gap-3 border-t border-border-gray bg-white px-6 py-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-border-gray bg-white px-4 py-2 text-sm font-medium text-charcoal hover:bg-surface"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 rounded-lg bg-maroon px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-maroon-deep disabled:opacity-60"
            >
              {submitting ? (
                <Loader3D size="sm" variant="light" inline label="Saving…" />
              ) : isEditing ? (
                'Save Changes'
              ) : (
                'Publish Product'
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
