import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Archive,
  CheckCircle2,
  ImagePlus,
  Package,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  deleteProduct,
  fetchCategories,
  fetchOwnClubProfile,
  fetchProducts,
  updateOwnClubProfile,
} from '../../api/apiClient';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { ProductTable } from '../../components/common/ProductTable';
import { ProductModal } from '../../components/forms/ProductModal';
import { AdminShell } from '../../components/layout/AdminShell';
import { useAuth } from '../../context/AuthContext';
import type { Category, Product, ProductStatus } from '../../types/models';
import { handleDriveImageError, normalizeImageUrl } from '../../utils/driveImage';

export const ClubProducts: React.FC = () => {
  const { user, updateClubLogoInSession } = useAuth();

  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [categoryFilter, setCategoryFilter] = useState<string>('');
  const [customizableFilter, setCustomizableFilter] = useState<'true' | 'false' | ''>('');
  const [statusFilter, setStatusFilter] = useState<ProductStatus | ''>('');
  const [search, setSearch] = useState<string>('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);

  const [deletingTarget, setDeletingTarget] = useState<Product | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Club Logo Modal State
  const [logoModalOpen, setLogoModalOpen] = useState(false);
  const [clubLogoUrl, setClubLogoUrl] = useState<string>(user?.club_logo_url ?? '');
  const [clubDescription, setClubDescription] = useState<string>('');
  const [logoInput, setLogoInput] = useState<string>('');
  const [logoError, setLogoError] = useState<string | null>(null);
  const [savingLogo, setSavingLogo] = useState(false);

  useEffect(() => {
    fetchCategories()
      .then((res) => setCategories(res.categories))
      .catch(() => {
        // Non-fatal fallback
      });
    fetchOwnClubProfile()
      .then((res) => {
        setClubLogoUrl(res.club.logo_url ?? '');
        setClubDescription(res.club.description ?? '');
        updateClubLogoInSession(res.club.logo_url ?? null);
      })
      .catch(() => {
        // Non-fatal fallback
      });
  }, [updateClubLogoInSession]);

  const loadClubProducts = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchProducts('club', {
        category_id: categoryFilter || undefined,
        status: statusFilter,
        is_customizable: customizableFilter,
        search,
      });
      setProducts(res.products);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load club products.');
    } finally {
      setLoading(false);
    }
  }, [categoryFilter, customizableFilter, statusFilter, search]);

  useEffect(() => {
    if (!search.trim()) {
      void loadClubProducts();
      return;
    }
    const timer = window.setTimeout(() => {
      void loadClubProducts();
    }, 200);
    return () => window.clearTimeout(timer);
  }, [loadClubProducts, search]);

  const summary = useMemo(() => {
    const published = products.filter((p) => p.status === 'published').length;
    const lowStock = products.filter((p) => p.stock_quantity <= 5).length;
    const draftsOrArchived = products.filter((p) => p.status !== 'published').length;
    return {
      total: products.length,
      published,
      lowStock,
      draftsOrArchived,
    };
  }, [products]);

  const handleSaved = (saved: Product) => {
    setProducts((prev) => {
      const exists = prev.some((p) => p.id === saved.id);
      return exists ? prev.map((p) => (p.id === saved.id ? saved : p)) : [saved, ...prev];
    });
  };

  const handleConfirmDelete = async () => {
    if (!deletingTarget) return;
    setDeleting(true);
    setError(null);
    try {
      await deleteProduct('club', deletingTarget.id);
      setProducts((prev) => prev.filter((p) => p.id !== deletingTarget.id));
      setDeletingTarget(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete product.');
    } finally {
      setDeleting(false);
    }
  };

  const openLogoModal = () => {
    setLogoInput(clubLogoUrl);
    setLogoError(null);
    setLogoModalOpen(true);
  };

  const previewLogoResult = logoInput.trim() ? normalizeImageUrl(logoInput.trim()) : null;
  const previewLogoSrc =
    previewLogoResult && previewLogoResult.ok ? previewLogoResult.url : null;

  const handleSaveClubProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setLogoError(null);

    let normalizedLogo: string | null = null;
    if (logoInput.trim()) {
      const check = normalizeImageUrl(logoInput.trim());
      if (!check.ok) {
        setLogoError(check.error);
        return;
      }
      normalizedLogo = check.url;
    }

    setSavingLogo(true);
    try {
      const res = await updateOwnClubProfile({
        logo_url: normalizedLogo,
        description: clubDescription.trim(),
      });
      setClubLogoUrl(res.club.logo_url ?? '');
      setClubDescription(res.club.description ?? '');
      updateClubLogoInSession(res.club.logo_url ?? null);
      setLogoModalOpen(false);
    } catch (err) {
      setLogoError(err instanceof Error ? err.message : 'Failed to update club logo.');
    } finally {
      setSavingLogo(false);
    }
  };

  return (
    <AdminShell
      title={user?.club_name ? `${user.club_name} Inventory` : 'Club Inventory'}
      subtitle="Manage your club's product listings, stock levels, and club logo"
    >
      <div className="space-y-5">
        {error && (
          <div className="rounded-xl border border-maroon/25 bg-maroon-tint px-4 py-3 text-sm text-maroon">
            {error}
          </div>
        )}

        {/* Club Branding Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border-gray bg-white p-4 shadow-sm">
          <div className="flex items-center gap-3.5">
            {clubLogoUrl ? (
              <img
                src={clubLogoUrl}
                alt={user?.club_name ?? 'Club logo'}
                referrerPolicy="no-referrer"
                onError={handleDriveImageError}
                className="h-12 w-12 shrink-0 rounded-xl border border-border-gray object-cover bg-surface"
              />
            ) : (
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-maroon-tint text-sm font-bold text-maroon">
                {(user?.club_name ?? 'CL').slice(0, 2).toUpperCase()}
              </div>
            )}
            <div>
              <p className="text-sm font-semibold text-charcoal">{user?.club_name ?? 'Club Profile'}</p>
              <p className="text-xs text-muted-slate">
                {clubLogoUrl
                  ? 'Club logo active across admin sidebar and public storefront.'
                  : 'Add a Google Drive share link to display your club logo on the storefront.'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={openLogoModal}
            className="inline-flex items-center gap-1.5 rounded-lg border border-maroon/30 bg-maroon-tint px-3.5 py-2 text-xs font-semibold text-maroon transition-colors hover:bg-maroon hover:text-white"
          >
            <ImagePlus className="h-4 w-4" />
            <span>{clubLogoUrl ? 'Update Club Logo' : 'Add Club Logo'}</span>
          </button>
        </div>

        {/* Club Summary KPIs with 3D Card Elevation */}
        <div className="scene-3d grid grid-cols-2 gap-4 lg:grid-cols-4">
          <div className="card-3d rounded-xl border border-border-gray bg-white p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wide text-muted-slate">Listings</span>
              <Package className="h-4 w-4 text-maroon" />
            </div>
            <p className="mt-2 text-2xl font-bold text-charcoal">{summary.total}</p>
          </div>
          <div className="card-3d rounded-xl border border-border-gray bg-white p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wide text-muted-slate">Published</span>
              <CheckCircle2 className="h-4 w-4 text-maroon" />
            </div>
            <p className="mt-2 text-2xl font-bold text-charcoal">{summary.published}</p>
          </div>
          <div className="card-3d rounded-xl border border-border-gray bg-white p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wide text-muted-slate">Low Stock</span>
              <AlertCircle className="h-4 w-4 text-maroon" />
            </div>
            <p className="mt-2 text-2xl font-bold text-charcoal">{summary.lowStock}</p>
          </div>
          <div className="card-3d rounded-xl border border-border-gray bg-white p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wide text-muted-slate">Draft / Archived</span>
              <Archive className="h-4 w-4 text-maroon" />
            </div>
            <p className="mt-2 text-2xl font-bold text-charcoal">{summary.draftsOrArchived}</p>
          </div>
        </div>

        {/* Filter & Action Bar */}
        <div className="flex flex-col gap-3 rounded-xl border border-border-gray bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
          <div className="grid flex-1 grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-slate" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search your club products…"
                className="w-full rounded-lg border border-border-gray bg-white py-2 pl-9 pr-3 text-sm text-charcoal focus:border-maroon focus:outline-none focus:ring-2 focus:ring-maroon/20"
              />
            </div>

            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="w-full rounded-lg border border-border-gray bg-white px-3 py-2 text-sm text-charcoal focus:border-maroon focus:outline-none focus:ring-2 focus:ring-maroon/20"
            >
              <option value="">All Categories</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>

            <select
              value={customizableFilter}
              onChange={(e) => setCustomizableFilter(e.target.value as 'true' | 'false' | '')}
              className="w-full rounded-lg border border-border-gray bg-white px-3 py-2 text-sm text-charcoal focus:border-maroon focus:outline-none focus:ring-2 focus:ring-maroon/20"
            >
              <option value="">All Product Types</option>
              <option value="true">Customizable</option>
              <option value="false">Non-Customizable</option>
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as ProductStatus | '')}
              className="w-full rounded-lg border border-border-gray bg-white px-3 py-2 text-sm text-charcoal focus:border-maroon focus:outline-none focus:ring-2 focus:ring-maroon/20"
            >
              <option value="">All Statuses</option>
              <option value="published">Published</option>
              <option value="draft">Draft</option>
              <option value="archived">Archived</option>
            </select>
          </div>

          <button
            type="button"
            onClick={() => {
              setEditingProduct(null);
              setModalOpen(true);
            }}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-maroon px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-maroon-deep shrink-0"
          >
            <Plus className="h-4 w-4" />
            Add Product
          </button>
        </div>

        <ProductTable
          products={products}
          showClubColumn={false}
          loading={loading}
          onEdit={(product) => {
            setEditingProduct(product);
            setModalOpen(true);
          }}
          onDelete={(product) => setDeletingTarget(product)}
        />
      </div>

      {/* Club Logo & Description Modal */}
      {logoModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-xl border border-border-gray bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-border-gray px-6 py-4">
              <div>
                <h2 className="text-base font-semibold text-charcoal">Club Logo &amp; Bio</h2>
                <p className="text-xs text-muted-slate">
                  Paste a Google Drive share link (Anyone with the link → Viewer).
                </p>
              </div>
              <button
                type="button"
                onClick={() => setLogoModalOpen(false)}
                className="rounded-lg p-1 text-muted-slate hover:bg-maroon-tint hover:text-maroon"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveClubProfile} className="p-6 space-y-4">
              {logoError && (
                <div className="rounded-lg border border-maroon/25 bg-maroon-tint px-4 py-3 text-sm text-maroon">
                  {logoError}
                </div>
              )}

              <div className="flex items-center gap-4">
                <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-border-gray bg-surface">
                  {previewLogoSrc ? (
                    <img
                      src={previewLogoSrc}
                      alt="Club logo preview"
                      referrerPolicy="no-referrer"
                      onError={handleDriveImageError}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <ImagePlus className="h-6 w-6 text-muted-slate" />
                  )}
                </div>
                <div className="flex-1">
                  <label className="block text-xs font-semibold uppercase tracking-wide text-charcoal mb-1.5">
                    Club Logo Link
                  </label>
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={logoInput}
                      onChange={(e) => setLogoInput(e.target.value)}
                      placeholder="https://drive.google.com/file/d/.../view"
                      className="w-full rounded-lg border border-border-gray bg-white px-3 py-2 text-xs text-charcoal focus:border-maroon focus:outline-none focus:ring-2 focus:ring-maroon/20"
                    />
                    {logoInput && (
                      <button
                        type="button"
                        onClick={() => setLogoInput('')}
                        title="Remove logo"
                        className="rounded-lg border border-border-gray px-2.5 text-muted-slate hover:bg-maroon-tint hover:text-maroon"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-charcoal mb-1.5">
                  Club Description
                </label>
                <textarea
                  rows={3}
                  value={clubDescription}
                  onChange={(e) => setClubDescription(e.target.value)}
                  placeholder="Describe your club's craft focus…"
                  className="w-full rounded-lg border border-border-gray bg-white px-3 py-2 text-sm text-charcoal focus:border-maroon focus:outline-none focus:ring-2 focus:ring-maroon/20"
                />
              </div>

              <div className="flex items-center justify-end gap-3 border-t border-border-gray pt-4">
                <button
                  type="button"
                  onClick={() => setLogoModalOpen(false)}
                  className="rounded-lg border border-border-gray bg-white px-4 py-2 text-sm font-medium text-charcoal hover:bg-surface"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingLogo}
                  className="rounded-lg bg-maroon px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-maroon-deep disabled:opacity-60"
                >
                  {savingLogo ? 'Saving…' : 'Save Club Profile'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ProductModal
        isOpen={modalOpen}
        scope="club"
        categories={categories}
        defaultClubId={user?.club_id ?? null}
        product={editingProduct}
        onClose={() => setModalOpen(false)}
        onSaved={handleSaved}
      />

      <ConfirmDialog
        isOpen={Boolean(deletingTarget)}
        title="Delete Product"
        description={`Are you sure you want to delete "${deletingTarget?.title ?? ''}"?`}
        confirmLabel="Delete Product"
        loading={deleting}
        onCancel={() => setDeletingTarget(null)}
        onConfirm={() => void handleConfirmDelete()}
      />
    </AdminShell>
  );
};
