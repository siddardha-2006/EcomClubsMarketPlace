import React, { useEffect, useMemo, useState } from 'react';
import { ImagePlus, Link2, Plus, Sparkles, Star, Trash2, X } from 'lucide-react';
import { createProduct, fetchCategories, updateProduct, type PanelScope } from '../../api/apiClient';
import type { Category, Club, Product, ProductStatus } from '../../types/models';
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
  const [price, setPrice] = useState<string>('0.00');
  const [stockQuantity, setStockQuantity] = useState<string>('0');
  const [status, setStatus] = useState<ProductStatus>('draft');
  const [isSpotlight, setIsSpotlight] = useState<boolean>(false);
  const [isHighlighted, setIsHighlighted] = useState<boolean>(false);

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
      setPrice(product.price.toFixed(2));
      setStockQuantity(String(product.stock_quantity));
      setStatus(product.status);
      setIsSpotlight(Boolean(product.is_spotlight));
      setIsHighlighted(Boolean(product.is_highlighted));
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
      setPrice('0.00');
      setStockQuantity('10');
      setStatus('published');
      setIsSpotlight(false);
      setIsHighlighted(false);
      setImageUrls([]);
    }
    // Only reset form state when modal opens or the target product changes — never on background prop/array reference updates
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, product?.id]);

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

    setSubmitting(true);
    try {
      const basePayload = {
        ...(scope === 'admin'
          ? { club_id: clubId, is_spotlight: isSpotlight, is_highlighted: isHighlighted }
          : {}),
        category_id: categoryId || null,
        subcategory: subcategory.trim() || 'Other',
        title: title.trim(),
        description: description.trim(),
        price: Number.parseFloat(price) || 0,
        stock_quantity: Number.parseInt(stockQuantity, 10) || 0,
        status,
        image_urls: finalImages,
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto">
      <div className="w-full max-w-4xl rounded-xl border border-border-gray bg-white shadow-xl my-8">
        <div className="flex items-center justify-between border-b border-border-gray px-6 py-4">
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

        <form onSubmit={handleSubmit} className="p-6 space-y-6">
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
                    onChange={(e) => setClubId(e.target.value)}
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

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wide text-charcoal mb-1.5">
                    Price ($)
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

          <div className="flex items-center justify-end gap-3 border-t border-border-gray pt-4">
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
