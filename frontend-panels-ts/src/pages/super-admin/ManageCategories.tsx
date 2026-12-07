import React, { useEffect, useMemo, useState } from 'react';
import { Edit3, FolderTree, Plus, Power, Search, X } from 'lucide-react';
import { createCategory, fetchCategories, updateCategory } from '../../api/apiClient';
import { Loader3D } from '../../components/common/Loader3D';
import { AdminShell } from '../../components/layout/AdminShell';
import type { Category } from '../../types/models';

function parseSubcategoriesInput(raw: string): string[] {
  const parts = raw
    .split(/[\r\n,]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const seen = new Set<string>();
  const unique: string[] = [];
  for (const part of parts) {
    const lower = part.toLowerCase();
    if (!seen.has(lower)) {
      seen.add(lower);
      unique.push(part);
    }
  }
  return unique;
}

export const ManageCategories: React.FC = () => {
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [togglingId, setTogglingId] = useState<string | null>(null);

  // Create Modal
  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newSubsText, setNewSubsText] = useState('');
  const [createError, setCreateError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  // Edit Modal
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [editName, setEditName] = useState('');
  const [editSubsText, setEditSubsText] = useState('');
  const [editError, setEditError] = useState<string | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);

  const loadCategories = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchCategories();
      setCategories(res.categories);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load categories.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadCategories();
  }, []);

  const filteredCategories = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return categories;
    return categories.filter(
      (cat) =>
        cat.name.toLowerCase().includes(q) ||
        cat.subcategories.some((sub) => sub.toLowerCase().includes(q))
    );
  }, [categories, search]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError(null);
    if (!newName.trim()) {
      setCreateError('Category name is required.');
      return;
    }

    const subs = parseSubcategoriesInput(newSubsText);
    setCreating(true);
    try {
      const res = await createCategory({
        name: newName.trim(),
        subcategories: subs.length > 0 ? subs : ['General'],
      });
      setCategories((prev) => [...prev, res.category]);
      setCreateOpen(false);
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : 'Failed to create category.');
    } finally {
      setCreating(false);
    }
  };

  const openEdit = (cat: Category) => {
    setEditingCategory(cat);
    setEditName(cat.name);
    setEditSubsText(cat.subcategories.join(', '));
    setEditError(null);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCategory) return;

    setEditError(null);
    if (!editName.trim()) {
      setEditError('Category name is required.');
      return;
    }

    const subs = parseSubcategoriesInput(editSubsText);
    setSavingEdit(true);
    try {
      const res = await updateCategory({
        id: editingCategory.id,
        name: editName.trim(),
        subcategories: subs.length > 0 ? subs : ['Other'],
      });
      setCategories((prev) =>
        prev.map((cat) => (cat.id === editingCategory.id ? res.category : cat))
      );
      setEditingCategory(null);
    } catch (err) {
      setEditError(err instanceof Error ? err.message : 'Failed to update category.');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleToggleActive = async (cat: Category) => {
    setTogglingId(cat.id);
    setError(null);
    try {
      const res = await updateCategory({
        id: cat.id,
        is_active: !cat.is_active,
      });
      setCategories((prev) => prev.map((c) => (c.id === cat.id ? res.category : c)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update category status.');
    } finally {
      setTogglingId(null);
    }
  };

  return (
    <AdminShell
      title="Manage Categories"
      subtitle="Configure product categories, subcategories, and add new categories for clubs"
    >
      <div className="space-y-5">
        {error && (
          <div className="rounded-xl border border-maroon/25 bg-maroon-tint px-4 py-3 text-sm text-maroon">
            {error}
          </div>
        )}

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-slate" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search categories or subcategories…"
              className="w-full rounded-lg border border-border-gray bg-white py-2 pl-9 pr-3 text-sm text-charcoal focus:border-maroon focus:outline-none focus:ring-2 focus:ring-maroon/20"
            />
          </div>

          <button
            type="button"
            onClick={() => {
              setNewName('');
              setNewSubsText('');
              setCreateError(null);
              setCreateOpen(true);
            }}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-maroon px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-maroon-deep"
          >
            <Plus className="h-4 w-4" />
            Add Category
          </button>
        </div>

        {loading ? (
          <div className="flex items-center justify-center rounded-xl border border-border-gray bg-white py-16 shadow-sm">
            <Loader3D size="md" label="Loading categories…" />
          </div>
        ) : filteredCategories.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-xl border border-border-gray bg-white py-16 px-4 text-center">
            <FolderTree className="h-10 w-10 text-maroon/60" />
            <p className="mt-3 text-sm font-semibold text-charcoal">No matching categories</p>
            <p className="mt-1 text-xs text-muted-slate">
              Add a new category or adjust your search query.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {filteredCategories.map((cat) => (
              <div
                key={cat.id}
                className="flex flex-col justify-between rounded-xl border border-border-gray bg-white p-5 shadow-sm"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <h2 className="text-base font-semibold text-charcoal">{cat.name}</h2>
                        <span
                          className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-semibold ${
                            cat.is_active
                              ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                              : 'border-border-gray bg-gray-100 text-muted-slate'
                          }`}
                        >
                          {cat.is_active ? 'Active' : 'Disabled'}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-muted-slate">
                        /{cat.slug} · {cat.product_count ?? 0}{' '}
                        {(cat.product_count ?? 0) === 1 ? 'product' : 'products'}
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEdit(cat)}
                        className="rounded-lg border border-border-gray p-1.5 text-charcoal hover:border-maroon/40 hover:bg-maroon-tint hover:text-maroon"
                        title="Edit category & subcategories"
                      >
                        <Edit3 className="h-4 w-4" />
                      </button>
                      {cat.slug !== 'others' && (
                        <button
                          type="button"
                          disabled={togglingId === cat.id}
                          onClick={() => void handleToggleActive(cat)}
                          className="rounded-lg border border-border-gray p-1.5 text-charcoal hover:border-maroon/40 hover:bg-maroon-tint hover:text-maroon disabled:opacity-50"
                          title={cat.is_active ? 'Disable category' : 'Enable category'}
                        >
                          <Power className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="mt-4 flex flex-wrap gap-1.5">
                    {cat.subcategories.map((sub) => (
                      <span
                        key={sub}
                        className="rounded-md border border-maroon/15 bg-maroon-tint px-2.5 py-1 text-xs font-medium text-maroon"
                      >
                        {sub}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Create Category Modal */}
      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-lg rounded-xl border border-border-gray bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-border-gray px-6 py-4">
              <div>
                <h2 className="text-lg font-semibold text-charcoal">Add New Category</h2>
                <p className="text-xs text-muted-slate">
                  Immediately available to Super Admin, Club Admins, and the Storefront.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="rounded-lg p-1.5 text-muted-slate hover:bg-maroon-tint hover:text-maroon"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreate} className="p-6 space-y-4">
              {createError && (
                <div className="rounded-lg border border-maroon/25 bg-maroon-tint px-4 py-3 text-sm text-maroon">
                  {createError}
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-charcoal mb-1.5">
                  Category Name
                </label>
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="e.g., Robotics & Electronics"
                  required
                  maxLength={100}
                  className="w-full rounded-lg border border-border-gray bg-white px-3 py-2 text-sm text-charcoal focus:border-maroon focus:outline-none focus:ring-2 focus:ring-maroon/20"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-charcoal mb-1.5">
                  Subcategories (comma or newline separated)
                </label>
                <textarea
                  rows={4}
                  value={newSubsText}
                  onChange={(e) => setNewSubsText(e.target.value)}
                  placeholder="Arduino Kits, Custom PCBs, Sensor Modules"
                  className="w-full rounded-lg border border-border-gray bg-white px-3 py-2 text-sm text-charcoal focus:border-maroon focus:outline-none focus:ring-2 focus:ring-maroon/20"
                />
              </div>

              <div className="flex items-center justify-end gap-3 border-t border-border-gray pt-4">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="rounded-lg border border-border-gray bg-white px-4 py-2 text-sm font-medium text-charcoal hover:bg-surface"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="rounded-lg bg-maroon px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-maroon-deep disabled:opacity-60"
                >
                  {creating ? 'Creating…' : 'Create Category'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Category Modal */}
      {editingCategory && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-lg rounded-xl border border-border-gray bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-border-gray px-6 py-4">
              <div>
                <h2 className="text-lg font-semibold text-charcoal">Edit Category</h2>
                <p className="text-xs text-muted-slate">
                  Rename category or add/remove subcategories.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingCategory(null)}
                className="rounded-lg p-1.5 text-muted-slate hover:bg-maroon-tint hover:text-maroon"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="p-6 space-y-4">
              {editError && (
                <div className="rounded-lg border border-maroon/25 bg-maroon-tint px-4 py-3 text-sm text-maroon">
                  {editError}
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-charcoal mb-1.5">
                  Category Name
                </label>
                <input
                  type="text"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  required
                  maxLength={100}
                  disabled={editingCategory.slug === 'others'}
                  className="w-full rounded-lg border border-border-gray bg-white px-3 py-2 text-sm text-charcoal focus:border-maroon focus:outline-none focus:ring-2 focus:ring-maroon/20 disabled:bg-surface"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-charcoal mb-1.5">
                  Subcategories (comma or newline separated)
                </label>
                <textarea
                  rows={4}
                  value={editSubsText}
                  onChange={(e) => setEditSubsText(e.target.value)}
                  className="w-full rounded-lg border border-border-gray bg-white px-3 py-2 text-sm text-charcoal focus:border-maroon focus:outline-none focus:ring-2 focus:ring-maroon/20"
                />
              </div>

              <div className="flex items-center justify-end gap-3 border-t border-border-gray pt-4">
                <button
                  type="button"
                  onClick={() => setEditingCategory(null)}
                  className="rounded-lg border border-border-gray bg-white px-4 py-2 text-sm font-medium text-charcoal hover:bg-surface"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="rounded-lg bg-maroon px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-maroon-deep disabled:opacity-60"
                >
                  {savingEdit ? 'Saving…' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AdminShell>
  );
};
