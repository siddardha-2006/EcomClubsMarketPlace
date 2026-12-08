import React, { useEffect, useMemo, useState } from 'react';
import { Building2, Edit3, Eye, EyeOff, Plus, Power, Search, X } from 'lucide-react';
import { createClub, fetchClubsAndStats, updateClub } from '../../api/apiClient';
import { Loader3D } from '../../components/common/Loader3D';
import { AdminShell } from '../../components/layout/AdminShell';
import type { Club } from '../../types/models';
import { handleDriveImageError, normalizeImageUrl } from '../../utils/driveImage';

function previewSlug(value: string): string {
  return (
    value
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'club-slug'
  );
}

export const ManageClubs: React.FC = () => {
  const [clubs, setClubs] = useState<Club[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [togglingId, setTogglingId] = useState<string | null>(null);

  // Create Club Modal State
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [logoUrl, setLogoUrl] = useState('');
  const [coordinatorName, setCoordinatorName] = useState('');
  const [coordinatorEmail, setCoordinatorEmail] = useState('');
  const [coordinatorPassword, setCoordinatorPassword] = useState('');
  const [showCoordinatorPassword, setShowCoordinatorPassword] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  // Edit Club Modal State
  const [editingClub, setEditingClub] = useState<Club | null>(null);
  const [editName, setEditName] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editLogoUrl, setEditLogoUrl] = useState('');
  const [editError, setEditError] = useState<string | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);

  const loadClubs = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchClubsAndStats();
      setClubs(data.clubs);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load clubs.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadClubs();
  }, []);

  const filteredClubs = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return clubs;
    return clubs.filter(
      (club) =>
        club.name.toLowerCase().includes(query) ||
        club.slug.toLowerCase().includes(query) ||
        (club.coordinator_email ?? '').toLowerCase().includes(query) ||
        (club.coordinator_name ?? '').toLowerCase().includes(query)
    );
  }, [clubs, search]);

  const openCreateModal = () => {
    setName('');
    setDescription('');
    setLogoUrl('');
    setCoordinatorName('');
    setCoordinatorEmail('');
    setCoordinatorPassword('');
    setCreateError(null);
    setIsCreateOpen(true);
  };

  const handleCreateClub = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError(null);

    if (!name.trim()) {
      setCreateError('Club name is required.');
      return;
    }
    let normalizedLogo: string | null = null;
    if (logoUrl.trim()) {
      const check = normalizeImageUrl(logoUrl.trim());
      if (!check.ok) {
        setCreateError(check.error);
        return;
      }
      normalizedLogo = check.url;
    }
    if (!coordinatorEmail.trim()) {
      setCreateError('Coordinator email is required.');
      return;
    }
    if (coordinatorPassword.length < 6) {
      setCreateError('Coordinator password must be at least 6 characters.');
      return;
    }

    setCreating(true);
    try {
      const res = await createClub({
        name: name.trim(),
        description: description.trim(),
        logo_url: normalizedLogo,
        coordinator_name: coordinatorName.trim(),
        coordinator_email: coordinatorEmail.trim(),
        coordinator_password: coordinatorPassword,
      });
      setClubs((prev) => [res.club, ...prev]);
      setIsCreateOpen(false);
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : 'Failed to create club.');
    } finally {
      setCreating(false);
    }
  };

  const handleToggleActive = async (club: Club) => {
    setTogglingId(club.id);
    setError(null);
    try {
      const res = await updateClub({ id: club.id, is_active: !club.is_active });
      setClubs((prev) =>
        prev.map((c) => (c.id === club.id ? { ...c, ...res.club } : c))
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update club status.');
    } finally {
      setTogglingId(null);
    }
  };

  const openEditModal = (club: Club) => {
    setEditingClub(club);
    setEditName(club.name);
    setEditDescription(club.description);
    setEditLogoUrl(club.logo_url ?? '');
    setEditError(null);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingClub) return;

    setEditError(null);
    if (!editName.trim()) {
      setEditError('Club name is required.');
      return;
    }
    let normalizedLogo: string | null = null;
    if (editLogoUrl.trim()) {
      const check = normalizeImageUrl(editLogoUrl.trim());
      if (!check.ok) {
        setEditError(check.error);
        return;
      }
      normalizedLogo = check.url;
    }

    setSavingEdit(true);
    try {
      const res = await updateClub({
        id: editingClub.id,
        name: editName.trim(),
        description: editDescription.trim(),
        logo_url: normalizedLogo,
      });
      setClubs((prev) =>
        prev.map((c) => (c.id === editingClub.id ? { ...c, ...res.club } : c))
      );
      setEditingClub(null);
    } catch (err) {
      setEditError(err instanceof Error ? err.message : 'Failed to update club.');
    } finally {
      setSavingEdit(false);
    }
  };

  return (
    <AdminShell
      title="Manage Clubs"
      subtitle="Create new campus clubs with coordinator accounts and control club availability"
    >
      <div className="space-y-5">
        {error && (
          <div className="rounded-xl border border-maroon/25 bg-maroon-tint px-4 py-3 text-sm text-maroon">
            {error}
          </div>
        )}

        {/* Toolbar */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-slate" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search clubs or coordinators…"
              className="w-full rounded-lg border border-border-gray bg-white py-2 pl-9 pr-3 text-sm text-charcoal focus:border-maroon focus:outline-none focus:ring-2 focus:ring-maroon/20"
            />
          </div>

          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-maroon px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-maroon-deep"
          >
            <Plus className="h-4 w-4" />
            Add Club
          </button>
        </div>

        {/* Clubs Table */}
        {loading ? (
          <div className="flex items-center justify-center rounded-xl border border-border-gray bg-white py-16 shadow-sm">
            <Loader3D size="md" label="Loading clubs…" />
          </div>
        ) : filteredClubs.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-xl border border-border-gray bg-white py-16 px-4 text-center">
            <Building2 className="h-10 w-10 text-maroon/60" />
            <p className="mt-3 text-sm font-semibold text-charcoal">No matching clubs found</p>
            <p className="mt-1 text-xs text-muted-slate">
              Add a new campus club or adjust your search filter.
            </p>
          </div>
        ) : (
          <div className="overflow-hidden rounded-xl border border-border-gray bg-white shadow-sm">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-border-gray text-left text-sm">
                <thead className="bg-maroon text-white">
                  <tr>
                    <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider">Club</th>
                    <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider">Coordinator</th>
                    <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider">Catalog</th>
                    <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider">Status</th>
                    <th className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wider">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-gray bg-white">
                  {filteredClubs.map((club) => (
                    <tr key={club.id} className="transition-colors hover:bg-maroon-tint/55">
                      <td className="px-4 py-3.5">
                        <div className="flex items-start gap-3">
                          {club.logo_url ? (
                            <img
                              src={club.logo_url}
                              alt={club.name}
                              referrerPolicy="no-referrer"
                              onError={handleDriveImageError}
                              className="h-10 w-10 shrink-0 rounded-lg border border-border-gray object-cover bg-surface"
                            />
                          ) : (
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-maroon-tint text-xs font-bold text-maroon">
                              {club.name.slice(0, 2).toUpperCase()}
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="font-semibold text-charcoal">{club.name}</p>
                            <p className="text-xs text-maroon">/{club.slug}</p>
                            {club.description && (
                              <p className="mt-1 max-w-md truncate text-xs text-muted-slate">
                                {club.description}
                              </p>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="text-xs font-medium text-charcoal">
                          {club.coordinator_name ?? 'Unassigned'}
                        </p>
                        <p className="text-xs text-muted-slate">{club.coordinator_email ?? '—'}</p>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap text-xs text-charcoal">
                        <span className="font-semibold">{club.product_count ?? 0}</span> total ·{' '}
                        <span className="font-semibold text-maroon">{club.published_count ?? 0}</span> published
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <span
                          className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                            club.is_active
                              ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                              : 'border-border-gray bg-gray-100 text-muted-slate'
                          }`}
                        >
                          {club.is_active ? 'Active' : 'Disabled'}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => openEditModal(club)}
                            className="rounded-lg border border-border-gray p-1.5 text-charcoal hover:border-maroon/40 hover:bg-maroon-tint hover:text-maroon"
                            title="Edit club details"
                          >
                            <Edit3 className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            disabled={togglingId === club.id}
                            onClick={() => void handleToggleActive(club)}
                            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors disabled:opacity-60 ${
                              club.is_active
                                ? 'border-border-gray bg-white text-charcoal hover:border-maroon/40 hover:bg-maroon-tint hover:text-maroon'
                                : 'border-maroon bg-maroon text-white hover:bg-maroon-deep'
                            }`}
                          >
                            <Power className="h-3.5 w-3.5" />
                            <span>
                              {togglingId === club.id
                                ? 'Updating…'
                                : club.is_active
                                ? 'Disable'
                                : 'Enable'}
                            </span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Create Club + Coordinator Modal */}
      {isCreateOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto">
          <div className="w-full max-w-lg rounded-xl border border-border-gray bg-white shadow-xl my-8">
            <div className="flex items-center justify-between border-b border-border-gray px-6 py-4">
              <div>
                <h2 className="text-lg font-semibold text-charcoal">Add New Campus Club</h2>
                <p className="text-xs text-muted-slate">
                  Creates the club and provisions its dedicated Club Admin login.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsCreateOpen(false)}
                className="rounded-lg p-1.5 text-muted-slate hover:bg-maroon-tint hover:text-maroon"
                aria-label="Close modal"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreateClub} className="p-6 space-y-4">
              {createError && (
                <div className="rounded-lg border border-maroon/25 bg-maroon-tint px-4 py-3 text-sm text-maroon">
                  {createError}
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-charcoal mb-1.5">
                  Club Name
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., Robotics Club"
                  required
                  maxLength={120}
                  className="w-full rounded-lg border border-border-gray bg-white px-3 py-2 text-sm text-charcoal focus:border-maroon focus:outline-none focus:ring-2 focus:ring-maroon/20"
                />
                <p className="mt-1 text-[11px] text-muted-slate">
                  Generated URL slug:{' '}
                  <code className="rounded bg-maroon-tint px-1.5 py-0.5 text-maroon">
                    {previewSlug(name)}
                  </code>
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-charcoal mb-1.5">
                  Description
                </label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Short description of club products and craft focus…"
                  className="w-full rounded-lg border border-border-gray bg-white px-3 py-2 text-sm text-charcoal focus:border-maroon focus:outline-none focus:ring-2 focus:ring-maroon/20"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-charcoal mb-1.5">
                  Club Logo Link (Optional · Google Drive or HTTPS)
                </label>
                <input
                  type="text"
                  value={logoUrl}
                  onChange={(e) => setLogoUrl(e.target.value)}
                  placeholder="https://drive.google.com/file/d/.../view"
                  className="w-full rounded-lg border border-border-gray bg-white px-3 py-2 text-sm text-charcoal focus:border-maroon focus:outline-none focus:ring-2 focus:ring-maroon/20"
                />
              </div>

              <div className="border-t border-border-gray pt-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-maroon mb-3">
                  Club Coordinator Account
                </p>
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wide text-charcoal mb-1.5">
                      Coordinator Full Name
                    </label>
                    <input
                      type="text"
                      value={coordinatorName}
                      onChange={(e) => setCoordinatorName(e.target.value)}
                      placeholder="e.g., Robotics Coordinator"
                      className="w-full rounded-lg border border-border-gray bg-white px-3 py-2 text-sm text-charcoal focus:border-maroon focus:outline-none focus:ring-2 focus:ring-maroon/20"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wide text-charcoal mb-1.5">
                      Coordinator Email
                    </label>
                    <input
                      type="email"
                      value={coordinatorEmail}
                      onChange={(e) => setCoordinatorEmail(e.target.value)}
                      placeholder="robotics.admin@campus.edu"
                      required
                      className="w-full rounded-lg border border-border-gray bg-white px-3 py-2 text-sm text-charcoal focus:border-maroon focus:outline-none focus:ring-2 focus:ring-maroon/20"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wide text-charcoal mb-1.5">
                      Temporary Password (Min 6 chars)
                    </label>
                    <div className="relative">
                      <input
                        type={showCoordinatorPassword ? 'text' : 'password'}
                        value={coordinatorPassword}
                        onChange={(e) => setCoordinatorPassword(e.target.value)}
                        placeholder="Set coordinator password"
                        required
                        minLength={6}
                        className="w-full rounded-lg border border-border-gray bg-white px-3 py-2 pr-10 text-sm text-charcoal focus:border-maroon focus:outline-none focus:ring-2 focus:ring-maroon/20"
                      />
                      <button
                        type="button"
                        onClick={() => setShowCoordinatorPassword((prev) => !prev)}
                        aria-label={showCoordinatorPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-muted-slate hover:text-charcoal"
                      >
                        {showCoordinatorPassword ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 border-t border-border-gray pt-4">
                <button
                  type="button"
                  onClick={() => setIsCreateOpen(false)}
                  className="rounded-lg border border-border-gray bg-white px-4 py-2 text-sm font-medium text-charcoal hover:bg-surface"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="rounded-lg bg-maroon px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-maroon-deep disabled:opacity-60"
                >
                  {creating ? 'Creating Club…' : 'Create Club'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Club Modal */}
      {editingClub && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-xl border border-border-gray bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-border-gray px-6 py-4">
              <h2 className="text-base font-semibold text-charcoal">Edit Club Details</h2>
              <button
                type="button"
                onClick={() => setEditingClub(null)}
                className="rounded-lg p-1 text-muted-slate hover:bg-maroon-tint hover:text-maroon"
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
                  Club Name
                </label>
                <input
                  type="text"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  required
                  maxLength={120}
                  className="w-full rounded-lg border border-border-gray bg-white px-3 py-2 text-sm text-charcoal focus:border-maroon focus:outline-none focus:ring-2 focus:ring-maroon/20"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-charcoal mb-1.5">
                  Description
                </label>
                <textarea
                  rows={3}
                  value={editDescription}
                  onChange={(e) => setEditDescription(e.target.value)}
                  className="w-full rounded-lg border border-border-gray bg-white px-3 py-2 text-sm text-charcoal focus:border-maroon focus:outline-none focus:ring-2 focus:ring-maroon/20"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wide text-charcoal mb-1.5">
                  Club Logo Link (Google Drive or HTTPS)
                </label>
                <input
                  type="text"
                  value={editLogoUrl}
                  onChange={(e) => setEditLogoUrl(e.target.value)}
                  placeholder="https://drive.google.com/file/d/.../view"
                  className="w-full rounded-lg border border-border-gray bg-white px-3 py-2 text-sm text-charcoal focus:border-maroon focus:outline-none focus:ring-2 focus:ring-maroon/20"
                />
              </div>

              <div className="flex items-center justify-end gap-3 border-t border-border-gray pt-4">
                <button
                  type="button"
                  onClick={() => setEditingClub(null)}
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
