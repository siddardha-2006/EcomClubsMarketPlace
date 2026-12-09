import React, { useState } from 'react';
import { ChevronLeft, ChevronRight, Edit3, Eye, PackageOpen, Sparkles, Star, Trash2, X } from 'lucide-react';
import type { Product, ProductStatus } from '../../types/models';
import { handleDriveImageError } from '../../utils/driveImage';
import { Loader3D } from './Loader3D';

interface ProductTableProps {
  products: Product[];
  showClubColumn?: boolean;
  showCurationControls?: boolean;
  togglingCurationKey?: string | null;
  loading?: boolean;
  onEdit: (product: Product) => void;
  onDelete: (product: Product) => void;
  onToggleCuration?: (product: Product, field: 'is_spotlight' | 'is_highlighted') => void;
}

const STATUS_BADGE: Record<ProductStatus, string> = {
  published: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  draft: 'bg-amber-50 text-amber-700 border-amber-200',
  archived: 'bg-gray-100 text-muted-slate border-border-gray',
};

export const ProductTable: React.FC<ProductTableProps> = ({
  products,
  showClubColumn = false,
  showCurationControls = false,
  togglingCurationKey = null,
  loading = false,
  onEdit,
  onDelete,
  onToggleCuration,
}) => {
  const [previewProduct, setPreviewProduct] = useState<Product | null>(null);
  const [galleryIndex, setGalleryIndex] = useState<number>(0);

  const openPreview = (product: Product) => {
    setPreviewProduct(product);
    setGalleryIndex(0);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center rounded-xl border border-border-gray bg-white py-16 shadow-sm">
        <Loader3D size="md" label="Loading products…" />
      </div>
    );
  }

  if (products.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-xl border border-border-gray bg-white py-16 px-4 text-center">
        <PackageOpen className="h-10 w-10 text-maroon/60" />
        <p className="mt-3 text-sm font-semibold text-charcoal">No products found</p>
        <p className="mt-1 text-xs text-muted-slate">
          Try adjusting your filters or add a new product listing.
        </p>
      </div>
    );
  }

  const galleryImages = previewProduct
    ? previewProduct.image_urls?.length > 0
      ? previewProduct.image_urls
      : [previewProduct.thumbnail_url]
    : [];

  return (
    <>
      <div className="overflow-hidden rounded-xl border border-border-gray bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-border-gray text-left text-sm">
            <thead className="bg-maroon text-white">
              <tr>
                <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider">Product</th>
                {showClubColumn && (
                  <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider">Club</th>
                )}
                <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider">Category</th>
                <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider">Price</th>
                <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider">Stock</th>
                <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider">Status</th>
                {showCurationControls && (
                  <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider">Storefront</th>
                )}
                <th className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wider">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-gray bg-white">
              {products.map((product) => {
                const isLowStock = product.stock_quantity <= 5;
                const imageCount = product.image_urls?.length || 1;
                return (
                  <tr key={product.id} className="transition-colors hover:bg-maroon-tint/55">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => openPreview(product)}
                          className="group relative h-12 w-12 shrink-0 overflow-hidden rounded-lg border border-border-gray bg-surface transition-transform duration-200 hover:-translate-y-0.5 hover:shadow-md"
                          title={`Preview ${imageCount} image${imageCount > 1 ? 's' : ''}`}
                        >
                          <img
                            src={product.thumbnail_url}
                            alt={product.title}
                            referrerPolicy="no-referrer"
                            onError={handleDriveImageError}
                            className="h-full w-full object-cover"
                          />
                          {imageCount > 1 && (
                            <span className="absolute bottom-0.5 right-0.5 rounded bg-maroon/90 px-1 text-[9px] font-bold text-white">
                              +{imageCount - 1}
                            </span>
                          )}
                          <span className="absolute inset-0 flex items-center justify-center bg-maroon/40 opacity-0 transition-opacity group-hover:opacity-100">
                            <Eye className="h-3.5 w-3.5 text-white" />
                          </span>
                        </button>
                        <div className="min-w-0">
                          <p className="font-semibold text-charcoal truncate max-w-[260px]">
                            {product.title}
                          </p>
                          <p className="text-xs text-muted-slate truncate max-w-[260px]">
                            {product.description || 'No description'}
                          </p>
                          {(product.rating_count ?? 0) > 0 && (
                            <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-semibold text-maroon">
                              <Star className="h-3 w-3 fill-current" />
                              <span>
                                {(product.rating_avg ?? 0).toFixed(1)} ({product.rating_count})
                              </span>
                            </p>
                          )}
                        </div>
                      </div>
                    </td>

                    {showClubColumn && (
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span className="rounded-md bg-maroon-tint px-2.5 py-1 text-xs font-medium text-maroon">
                          {product.club_name}
                        </span>
                      </td>
                    )}

                    <td className="px-4 py-3 whitespace-nowrap">
                      <p className="text-xs font-medium text-charcoal">
                        {product.category_name || 'Others'}
                      </p>
                      {product.subcategory && (
                        <p className="text-[11px] text-muted-slate">{product.subcategory}</p>
                      )}
                      <div className="mt-1 flex flex-wrap items-center gap-1">
                        <span
                          className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                            product.is_customizable
                              ? 'bg-maroon-tint text-maroon'
                              : 'bg-surface text-muted-slate border border-border-gray'
                          }`}
                        >
                          {product.is_customizable
                            ? `Customizable${
                                product.artists && product.artists.length > 0
                                  ? ` (${product.artists.length} artists)`
                                  : ''
                              }`
                            : 'Non-Customizable'}
                        </span>
                        {product.is_customizable && product.allow_reference_image && (
                          <span className="rounded border border-maroon/25 bg-white px-1.5 py-0.5 text-[10px] font-medium text-maroon">
                            Ref Link
                          </span>
                        )}
                      </div>
                    </td>

                    <td className="px-4 py-3 font-medium text-charcoal whitespace-nowrap">
                      <div>
                        <span>
                          ₹{product.price.toLocaleString('en-IN', {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })}
                        </span>
                        {product.original_price != null && product.original_price > product.price && (
                          <div className="mt-0.5 flex items-center gap-1.5 text-[11px]">
                            <span className="line-through text-muted-slate">
                              ₹{product.original_price.toLocaleString('en-IN', {
                                minimumFractionDigits: 2,
                                maximumFractionDigits: 2,
                              })}
                            </span>
                            <span className="rounded bg-maroon-tint px-1.5 py-0.5 text-[10px] font-bold text-maroon">
                              {Math.max(
                                1,
                                Math.round(
                                  ((product.original_price - product.price) / product.original_price) *
                                    100
                                )
                              )}
                              % OFF
                            </span>
                          </div>
                        )}
                      </div>
                    </td>

                    <td className="px-4 py-3 whitespace-nowrap">
                      <span
                        className={`text-xs font-semibold ${
                          isLowStock ? 'text-maroon' : 'text-charcoal'
                        }`}
                      >
                        {product.stock_quantity} units
                      </span>
                      {isLowStock && (
                        <span className="ml-1.5 rounded bg-maroon-tint px-1.5 py-0.5 text-[10px] font-semibold text-maroon">
                          Low
                        </span>
                      )}
                    </td>

                    <td className="px-4 py-3 whitespace-nowrap">
                      <span
                        className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold capitalize ${
                          STATUS_BADGE[product.status]
                        }`}
                      >
                        {product.status}
                      </span>
                    </td>

                    {showCurationControls && onToggleCuration && (
                      <td className="px-4 py-3 whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={togglingCurationKey === `${product.id}:is_spotlight`}
                            onClick={() => onToggleCuration(product, 'is_spotlight')}
                            title={
                              product.status !== 'published'
                                ? 'Publish product so Spotlight appears on Storefront'
                                : product.is_spotlight
                                ? 'Remove from Hero Spotlight'
                                : 'Add to Hero Spotlight'
                            }
                            className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-semibold transition-colors disabled:opacity-50 ${
                              product.is_spotlight
                                ? 'border-maroon bg-maroon text-white hover:bg-maroon-deep'
                                : 'border-border-gray bg-white text-charcoal hover:border-maroon/40 hover:bg-maroon-tint hover:text-maroon'
                            }`}
                          >
                            <Sparkles className="h-3 w-3" />
                            <span>Spotlight</span>
                          </button>
                          <button
                            type="button"
                            disabled={togglingCurationKey === `${product.id}:is_highlighted`}
                            onClick={() => onToggleCuration(product, 'is_highlighted')}
                            title={
                              product.status !== 'published'
                                ? 'Publish product so Highlight appears on Storefront'
                                : product.is_highlighted
                                ? 'Remove from Highlighted Drops'
                                : 'Add to Highlighted Drops'
                            }
                            className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-semibold transition-colors disabled:opacity-50 ${
                              product.is_highlighted
                                ? 'border-maroon bg-maroon text-white hover:bg-maroon-deep'
                                : 'border-border-gray bg-white text-charcoal hover:border-maroon/40 hover:bg-maroon-tint hover:text-maroon'
                            }`}
                          >
                            <Star className="h-3 w-3" />
                            <span>Highlight</span>
                          </button>
                        </div>
                      </td>
                    )}

                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onEdit(product)}
                          className="rounded-lg border border-border-gray p-1.5 text-charcoal hover:border-maroon/40 hover:bg-maroon-tint hover:text-maroon"
                          title="Edit product"
                        >
                          <Edit3 className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDelete(product)}
                          className="rounded-lg border border-border-gray p-1.5 text-muted-slate hover:border-maroon/40 hover:bg-maroon-tint hover:text-maroon"
                          title="Delete product"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Multi-Image 3D-Tilt Gallery Modal */}
      {previewProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-lg rounded-xl border border-border-gray bg-white p-5 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-charcoal">{previewProduct.title}</h3>
                <p className="text-xs text-muted-slate">
                  {previewProduct.club_name} · ₹
                  {previewProduct.price.toLocaleString('en-IN', {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}{' '}
                  · Image{' '}
                  {galleryIndex + 1} of {galleryImages.length}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewProduct(null)}
                className="rounded-lg p-1 text-muted-slate hover:bg-maroon-tint hover:text-maroon"
                aria-label="Close preview"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="scene-3d relative py-2">
              <div className="tilt-3d-frame overflow-hidden rounded-xl border border-maroon/20 bg-maroon-tint/40">
                <img
                  src={galleryImages[galleryIndex]}
                  alt={`${previewProduct.title} view ${galleryIndex + 1}`}
                  referrerPolicy="no-referrer"
                  onError={handleDriveImageError}
                  className="h-72 w-full object-cover"
                />
                <div className="bg-white p-3 border-t border-border-gray">
                  <p className="text-xs text-muted-slate line-clamp-2">
                    {previewProduct.description || 'No description provided.'}
                  </p>
                </div>
              </div>

              {galleryImages.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      setGalleryIndex((prev) => (prev - 1 + galleryImages.length) % galleryImages.length)
                    }
                    className="absolute left-2 top-1/2 -translate-y-1/2 rounded-full bg-white/90 p-1.5 text-maroon shadow-md hover:bg-maroon hover:text-white"
                    aria-label="Previous image"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setGalleryIndex((prev) => (prev + 1) % galleryImages.length)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full bg-white/90 p-1.5 text-maroon shadow-md hover:bg-maroon hover:text-white"
                    aria-label="Next image"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </>
              )}
            </div>

            {galleryImages.length > 1 && (
              <div className="mt-4 flex gap-2 overflow-x-auto pb-1">
                {galleryImages.map((url, idx) => (
                  <button
                    key={url}
                    type="button"
                    onClick={() => setGalleryIndex(idx)}
                    className={`h-12 w-12 shrink-0 overflow-hidden rounded-lg border-2 transition-all ${
                      galleryIndex === idx
                        ? 'border-maroon ring-2 ring-maroon/20'
                        : 'border-border-gray opacity-70 hover:opacity-100'
                    }`}
                  >
                    <img
                      src={url}
                      alt={`Thumbnail ${idx + 1}`}
                      referrerPolicy="no-referrer"
                      onError={handleDriveImageError}
                      className="h-full w-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
};
