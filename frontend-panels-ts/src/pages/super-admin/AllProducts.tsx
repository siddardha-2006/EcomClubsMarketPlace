import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Plus, Search, Sparkles, Star } from 'lucide-react';
import { deleteProduct, fetchCategories, fetchClubsAndStats, fetchProducts, updateProduct } from '../../api/apiClient';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { ProductTable } from '../../components/common/ProductTable';
import { ProductModal } from '../../components/forms/ProductModal';
import { AdminShell } from '../../components/layout/AdminShell';
import type { Category, Club, Product, ProductStatus } from '../../types/models';

type PlacementFilter = 'spotlight' | 'highlighted' | '';

export const AllProducts: React.FC = () => {
  const [clubs, setClubs] = useState<Club[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [clubFilter, setClubFilter] = useState<string>('');
  const [categoryFilter, setCategoryFilter] = useState<string>('');
  const [customizableFilter, setCustomizableFilter] = useState<'true' | 'false' | ''>('');
  const [statusFilter, setStatusFilter] = useState<ProductStatus | ''>('');
  const [placementFilter, setPlacementFilter] = useState<PlacementFilter>('');
  const [search, setSearch] = useState<string>('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);

  const [togglingCurationKey, setTogglingCurationKey] = useState<string | null>(null);
  const [deletingTarget, setDeletingTarget] = useState<Product | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    fetchClubsAndStats()
      .then((res) => setClubs(res.clubs))
      .catch(() => {
        // Handled in product fetch error banner if backend is unreachable
      });
    fetchCategories()
      .then((res) => setCategories(res.categories))
      .catch(() => {
        // Non-fatal fallback
      });
  }, []);

  const loadProducts = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchProducts('admin', {
        club_id: clubFilter || undefined,
        category_id: categoryFilter || undefined,
        status: statusFilter,
        placement: placementFilter,
        is_customizable: customizableFilter,
        search,
      });
      setProducts(res.products);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load products.');
    } finally {
      setLoading(false);
    }
  }, [clubFilter, categoryFilter, customizableFilter, statusFilter, placementFilter, search]);

  useEffect(() => {
    if (!search.trim()) {
      void loadProducts();
      return;
    }
    const timer = window.setTimeout(() => {
      void loadProducts();
    }, 200);
    return () => window.clearTimeout(timer);
  }, [loadProducts, search]);

  const curationCounts = useMemo(() => {
    const spotlight = products.filter((p) => Boolean(p.is_spotlight)).length;
    const highlighted = products.filter((p) => Boolean(p.is_highlighted)).length;
    return { spotlight, highlighted };
  }, [products]);

  const handleSaved = (saved: Product) => {
    setProducts((prev) => {
      const exists = prev.some((p) => p.id === saved.id);
      return exists ? prev.map((p) => (p.id === saved.id ? saved : p)) : [saved, ...prev];
    });
  };

  const handleToggleCuration = async (
    product: Product,
    field: 'is_spotlight' | 'is_highlighted'
  ) => {
    const key = `${product.id}:${field}`;
    setTogglingCurationKey(key);
    setError(null);
    try {
      const res = await updateProduct('admin', {
        id: product.id,
        [field]: !product[field],
      });
      setProducts((prev) => prev.map((p) => (p.id === product.id ? res.product : p)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update storefront placement.');
    } finally {
      setTogglingCurationKey(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingTarget) return;
    setDeleting(true);
    setError(null);
    try {
      await deleteProduct('admin', deletingTarget.id);
      setProducts((prev) => prev.filter((p) => p.id !== deletingTarget.id));
      setDeletingTarget(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete product.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <AdminShell
      title="All Club Products"
      subtitle="Manage global inventory and curate Spotlight & Highlighted storefront items"
    >
      <div className="space-y-5">
        {error && (
          <div className="rounded-xl border border-maroon/25 bg-maroon-tint px-4 py-3 text-sm text-maroon">
            {error}
          </div>
        )}

        {/* Storefront Curation Quick Strip */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border-gray bg-white px-4 py-3 shadow-sm">
          <div className="flex flex-wrap items-center gap-3 text-xs text-charcoal">
            <span className="font-semibold uppercase tracking-wide text-muted-slate">
              Storefront Curation:
            </span>
            <button
              type="button"
              onClick={() =>
                setPlacementFilter((prev) => (prev === 'spotlight' ? '' : 'spotlight'))
              }
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-semibold transition-colors ${
                placementFilter === 'spotlight'
                  ? 'border-maroon bg-maroon text-white'
                  : 'border-maroon/25 bg-maroon-tint text-maroon hover:bg-maroon hover:text-white'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Spotlight ({curationCounts.spotlight})</span>
            </button>
            <button
              type="button"
              onClick={() =>
                setPlacementFilter((prev) => (prev === 'highlighted' ? '' : 'highlighted'))
              }
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-semibold transition-colors ${
                placementFilter === 'highlighted'
                  ? 'border-maroon bg-maroon text-white'
                  : 'border-maroon/25 bg-maroon-tint text-maroon hover:bg-maroon hover:text-white'
              }`}
            >
              <Star className="h-3.5 w-3.5" />
              <span>Highlighted ({curationCounts.highlighted})</span>
            </button>
          </div>
          <p className="text-[11px] text-muted-slate">
            Toggle <strong>Spotlight</strong> or <strong>Highlight</strong> on published products to
            feature them on the storefront Home view.
          </p>
        </div>

        {/* Filter & Action Bar */}
        <div className="flex flex-col gap-3 rounded-xl border border-border-gray bg-white p-4 shadow-sm lg:flex-row lg:items-center lg:justify-between">
          <div className="grid flex-1 grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-slate" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search title or description…"
                className="w-full rounded-lg border border-border-gray bg-white py-2 pl-9 pr-3 text-sm text-charcoal focus:border-maroon focus:outline-none focus:ring-2 focus:ring-maroon/20"
              />
            </div>

            <select
              value={clubFilter}
              onChange={(e) => setClubFilter(e.target.value)}
              className="w-full rounded-lg border border-border-gray bg-white px-3 py-2 text-sm text-charcoal focus:border-maroon focus:outline-none focus:ring-2 focus:ring-maroon/20"
            >
              <option value="">All Clubs</option>
              {clubs.map((club) => (
                <option key={club.id} value={club.id}>
                  {club.name}
                </option>
              ))}
            </select>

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
              <option value="">All Types</option>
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

            <select
              value={placementFilter}
              onChange={(e) => setPlacementFilter(e.target.value as PlacementFilter)}
              className="w-full rounded-lg border border-border-gray bg-white px-3 py-2 text-sm text-charcoal focus:border-maroon focus:outline-none focus:ring-2 focus:ring-maroon/20"
            >
              <option value="">All Placements</option>
              <option value="spotlight">Spotlight Items</option>
              <option value="highlighted">Highlighted Items</option>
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
          showClubColumn
          showCurationControls
          togglingCurationKey={togglingCurationKey}
          loading={loading}
          onEdit={(product) => {
            setEditingProduct(product);
            setModalOpen(true);
          }}
          onDelete={(product) => setDeletingTarget(product)}
          onToggleCuration={(product, field) => void handleToggleCuration(product, field)}
        />
      </div>

      <ProductModal
        isOpen={modalOpen}
        scope="admin"
        clubs={clubs}
        categories={categories}
        defaultClubId={clubFilter || clubs[0]?.id || null}
        product={editingProduct}
        onClose={() => setModalOpen(false)}
        onSaved={handleSaved}
      />

      <ConfirmDialog
        isOpen={Boolean(deletingTarget)}
        title="Delete Product"
        description={`Are you sure you want to permanently delete "${deletingTarget?.title ?? ''}" from ${deletingTarget?.club_name ?? 'this club'}?`}
        confirmLabel="Delete Product"
        loading={deleting}
        onCancel={() => setDeletingTarget(null)}
        onConfirm={() => void handleConfirmDelete()}
      />
    </AdminShell>
  );
};
