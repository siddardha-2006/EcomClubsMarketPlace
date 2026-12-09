import React, { useCallback, useEffect, useState } from 'react';
import {
  Edit3,
  ImagePlus,
  Link2,
  Palette,
  Plus,
  Star,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import {
  createClubArtist,
  deleteClubArtist,
  fetchClubArtists,
  updateClubArtist,
} from '../../api/apiClient';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { Loader3D } from '../../components/common/Loader3D';
import { AdminShell } from '../../components/layout/AdminShell';
import { useAuth } from '../../context/AuthContext';
import type { Artist } from '../../types/models';
import { handleDriveImageError, normalizeImageUrl } from '../../utils/driveImage';

const MAX_ARTWORKS = 10;

export const ClubArtists: React.FC = () => {
  const { user } = useAuth();

  const [artists, setArtists] = useState<Artist[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingArtist, setEditingArtist] = useState<Artist | null>(null);

  const [name, setName] = useState('');
  const [specialty, setSpecialty] = useState('');
  const [bio, setBio] = useState('');
  const [avatarInput, setAvatarInput] = useState('');
  const [artworkInput, setArtworkInput] = useState('');
  const [artworkUrls, setArtworkUrls] = useState<string[]>([]);
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [deletingTarget, setDeletingTarget] = useState<Artist | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadArtists = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchClubArtists();
      setArtists(res.artists ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load club artists.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadArtists();
  }, [loadArtists]);

  const openModal = (artist: Artist | null) => {
    setEditingArtist(artist);
    setFormError(null);
    setArtworkInput('');
    if (artist) {
      setName(artist.name);
      setSpecialty(artist.specialty ?? '');
      setBio(artist.bio ?? '');
      setAvatarInput(artist.avatar_url ?? '');
      setArtworkUrls(artist.artwork_urls ?? []);
      setIsActive(artist.is_active !== false);
    } else {
      setName('');
      setSpecialty('');
      setBio('');
      setAvatarInput('');
      setArtworkUrls([]);
      setIsActive(true);
    }
    setModalOpen(true);
  };

  const addArtworkLinks = (rawText: string) => {
    const candidates = rawText
      .split(/[\r\n,]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (candidates.length === 0) return;

    const next = [...artworkUrls];
    for (const candidate of candidates) {
      if (next.length >= MAX_ARTWORKS) {
        setFormError(`You can attach up to ${MAX_ARTWORKS} sample artworks per artist.`);
        break;
      }
      const normalized = normalizeImageUrl(candidate);
      if (!normalized.ok) {
        setFormError(normalized.error);
        return;
      }
      if (!next.includes(normalized.url)) {
        next.push(normalized.url);
      }
    }

    setFormError(null);
    setArtworkUrls(next);
    setArtworkInput('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!name.trim()) {
      setFormError('Artist name is required.');
      return;
    }

    let normalizedAvatar: string | null = null;
    if (avatarInput.trim()) {
      const avatarCheck = normalizeImageUrl(avatarInput.trim());
      if (!avatarCheck.ok) {
        setFormError(avatarCheck.error);
        return;
      }
      normalizedAvatar = avatarCheck.url;
    }

    let finalArtworks = [...artworkUrls];
    if (artworkInput.trim()) {
      const check = normalizeImageUrl(artworkInput.trim());
      if (!check.ok) {
        setFormError(check.error);
        return;
      }
      if (!finalArtworks.includes(check.url)) {
        if (finalArtworks.length >= MAX_ARTWORKS) {
          setFormError(`You can attach up to ${MAX_ARTWORKS} sample artworks per artist.`);
          return;
        }
        finalArtworks = [...finalArtworks, check.url];
      }
    }

    if (finalArtworks.length === 0) {
      setFormError(
        'Add at least one sample artwork Google Drive link so customers can preview this artist\'s work.'
      );
      return;
    }

    setSaving(true);
    try {
      const payload = {
        name: name.trim(),
        specialty: specialty.trim(),
        bio: bio.trim(),
        avatar_url: normalizedAvatar,
        artwork_urls: finalArtworks,
        is_active: isActive,
      };
      const res = editingArtist
        ? await updateClubArtist({ ...payload, id: editingArtist.id })
        : await createClubArtist(payload);

      setArtists((prev) => {
        const exists = prev.some((a) => a.id === res.artist.id);
        return exists
          ? prev.map((a) => (a.id === res.artist.id ? res.artist : a))
          : [res.artist, ...prev];
      });
      setModalOpen(false);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to save artist profile.');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingTarget) return;
    setDeleting(true);
    setError(null);
    try {
      await deleteClubArtist(deletingTarget.id);
      setArtists((prev) => prev.filter((a) => a.id !== deletingTarget.id));
      setDeletingTarget(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete artist.');
    } finally {
      setDeleting(false);
    }
  };

  const avatarPreview = avatarInput.trim() ? normalizeImageUrl(avatarInput.trim()) : null;
  const avatarPreviewSrc = avatarPreview && avatarPreview.ok ? avatarPreview.url : null;

  return (
    <AdminShell
      title={`${user?.club_name ?? 'Club'} Artists`}
      subtitle="Manage club artists and their sample artwork portfolios for customizable products"
    >
      <div className="space-y-5">
        {error && (
          <div className="rounded-xl border border-maroon/25 bg-maroon-tint px-4 py-3 text-sm text-maroon">
            {error}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border-gray bg-white p-4 shadow-sm">
          <div>
            <p className="text-sm font-semibold text-charcoal">
              Artists ({artists.length})
            </p>
            <p className="text-xs text-muted-slate">
              Assign multiple artists to any customizable product so buyers can view their artworks and pick who crafts their order.
            </p>
          </div>

          <button
            type="button"
            onClick={() => openModal(null)}
            className="inline-flex items-center gap-2 rounded-lg bg-maroon px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-maroon-deep"
          >
            <Plus className="h-4 w-4" />
            <span>Add Artist</span>
          </button>
        </div>

        {loading ? (
          <div className="flex items-center justify-center rounded-xl border border-border-gray bg-white py-16 shadow-sm">
            <Loader3D size="md" label="Loading club artists…" />
          </div>
        ) : artists.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-xl border border-border-gray bg-white px-4 py-16 text-center shadow-sm">
            <Palette className="h-10 w-10 text-maroon/60" />
            <p className="mt-3 text-sm font-semibold text-charcoal">No artists added yet</p>
            <p className="mt-1 max-w-md text-xs text-muted-slate">
              Add your club&apos;s artists and attach Google Drive links to their sample artworks so customers can choose an artist on customizable products.
            </p>
            <button
              type="button"
              onClick={() => openModal(null)}
              className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-maroon px-4 py-2 text-xs font-semibold text-white hover:bg-maroon-deep"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add First Artist</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {artists.map((artist) => (
              <div
                key={artist.id}
                className="flex flex-col justify-between rounded-xl border border-border-gray bg-white p-5 shadow-sm"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      {artist.avatar_url ? (
                        <img
                          src={artist.avatar_url}
                          alt={artist.name}
                          referrerPolicy="no-referrer"
                          onError={handleDriveImageError}
                          className="h-12 w-12 shrink-0 rounded-full border border-border-gray object-cover bg-surface"
                        />
                      ) : (
                        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-maroon-tint text-sm font-bold text-maroon">
                          {artist.name.slice(0, 2).toUpperCase()}
                        </div>
                      )}
                      <div className="min-w-0">
                        <h3 className="truncate text-sm font-semibold text-charcoal">{artist.name}</h3>
                        <p className="truncate text-xs text-maroon">
                          {artist.specialty || 'Club Artist'}
                        </p>
                      </div>
                    </div>

                    <span
                      className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase ${
                        artist.is_active !== false
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                          : 'border-border-gray bg-surface text-muted-slate'
                      }`}
                    >
                      {artist.is_active !== false ? 'Active' : 'Inactive'}
                    </span>
                  </div>

                  {artist.bio && (
                    <p className="mt-3 line-clamp-2 text-xs leading-relaxed text-muted-slate">
                      {artist.bio}
                    </p>
                  )}

                  {/* Artwork Portfolio Preview Grid */}
                  <div className="mt-4">
                    <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-muted-slate">
                      Sample Artworks ({artist.artwork_urls.length})
                    </p>
                    <div className="grid grid-cols-4 gap-2">
                      {artist.artwork_urls.slice(0, 4).map((url, idx) => (
                        <a
                          key={url}
                          href={url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="relative aspect-square overflow-hidden rounded-lg border border-border-gray bg-surface hover:border-maroon"
                          title={`Open artwork #${idx + 1}`}
                        >
                          <img
                            src={url}
                            alt={`${artist.name} artwork ${idx + 1}`}
                            referrerPolicy="no-referrer"
                            onError={handleDriveImageError}
                            className="h-full w-full object-cover"
                          />
                        </a>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-border-gray pt-3">
                  <div className="flex flex-wrap items-center gap-2.5 text-xs text-muted-slate">
                    <span className="inline-flex items-center gap-1">
                      <UserCheck className="h-3.5 w-3.5 text-maroon" />
                      <span>{artist.product_count ?? 0} products</span>
                    </span>
                    {(artist.rating_count ?? 0) > 0 && (
                      <span className="inline-flex items-center gap-1 font-semibold text-maroon">
                        <Star className="h-3.5 w-3.5 fill-current" />
                        <span>
                          {(artist.rating_avg ?? 0).toFixed(1)} ({artist.rating_count})
                        </span>
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openModal(artist)}
                      className="rounded-lg border border-border-gray p-1.5 text-charcoal hover:border-maroon/40 hover:bg-maroon-tint hover:text-maroon"
                      title="Edit artist"
                    >
                      <Edit3 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeletingTarget(artist)}
                      className="rounded-lg border border-border-gray p-1.5 text-muted-slate hover:border-maroon/40 hover:bg-maroon-tint hover:text-maroon"
                      title="Delete artist"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Add / Edit Artist Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 sm:p-4">
          <div className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-border-gray bg-white shadow-xl">
            <div className="flex shrink-0 items-center justify-between border-b border-border-gray px-6 py-4">
              <div>
                <h2 className="text-lg font-semibold text-charcoal">
                  {editingArtist ? 'Edit Artist Profile' : 'Add Club Artist'}
                </h2>
                <p className="text-xs text-muted-slate">
                  Attach Google Drive links to sample artworks so buyers can inspect them before ordering.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1.5 text-muted-slate hover:bg-maroon-tint hover:text-maroon"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
              <div className="flex-1 space-y-4 overflow-y-auto p-6">
              {formError && (
                <div className="rounded-lg border border-maroon/25 bg-maroon-tint px-4 py-3 text-sm text-maroon">
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-charcoal">
                    Artist Name *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={120}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g., Ananya Sharma"
                    className="w-full rounded-lg border border-border-gray bg-white px-3 py-2 text-sm text-charcoal focus:border-maroon focus:outline-none focus:ring-2 focus:ring-maroon/20"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-charcoal">
                    Specialty / Style
                  </label>
                  <input
                    type="text"
                    maxLength={180}
                    value={specialty}
                    onChange={(e) => setSpecialty(e.target.value)}
                    placeholder="e.g., Charcoal & Pencil Portraits"
                    className="w-full rounded-lg border border-border-gray bg-white px-3 py-2 text-sm text-charcoal focus:border-maroon focus:outline-none focus:ring-2 focus:ring-maroon/20"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-charcoal">
                  Bio / Experience
                </label>
                <textarea
                  rows={2}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="Short note about this artist's style and custom craft turnaround..."
                  className="w-full rounded-lg border border-border-gray bg-white px-3 py-2 text-sm text-charcoal focus:border-maroon focus:outline-none focus:ring-2 focus:ring-maroon/20"
                />
              </div>

              <div className="flex items-center gap-4">
                <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-full border border-border-gray bg-surface">
                  {avatarPreviewSrc ? (
                    <img
                      src={avatarPreviewSrc}
                      alt="Artist avatar preview"
                      referrerPolicy="no-referrer"
                      onError={handleDriveImageError}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <ImagePlus className="h-5 w-5 text-muted-slate" />
                  )}
                </div>
                <div className="flex-1">
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-charcoal">
                    Artist Photo (Optional Drive Link)
                  </label>
                  <input
                    type="text"
                    value={avatarInput}
                    onChange={(e) => setAvatarInput(e.target.value)}
                    placeholder="https://drive.google.com/file/d/.../view"
                    className="w-full rounded-lg border border-border-gray bg-white px-3 py-2 text-xs text-charcoal focus:border-maroon focus:outline-none focus:ring-2 focus:ring-maroon/20"
                  />
                </div>
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label className="text-xs font-semibold uppercase tracking-wide text-charcoal">
                    Sample Artworks * ({artworkUrls.length}/{MAX_ARTWORKS})
                  </label>
                  <span className="text-[11px] text-muted-slate">Drive: Anyone with link</span>
                </div>
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <Link2 className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-slate" />
                    <input
                      type="text"
                      value={artworkInput}
                      onChange={(e) => setArtworkInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          addArtworkLinks(artworkInput);
                        }
                      }}
                      placeholder="https://drive.google.com/file/d/.../view"
                      className="w-full rounded-lg border border-border-gray bg-white py-2 pl-9 pr-3 text-xs text-charcoal focus:border-maroon focus:outline-none focus:ring-2 focus:ring-maroon/20"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => addArtworkLinks(artworkInput)}
                    disabled={!artworkInput.trim() || artworkUrls.length >= MAX_ARTWORKS}
                    className="inline-flex items-center gap-1 rounded-lg border border-maroon bg-maroon-tint px-3 py-2 text-xs font-semibold text-maroon hover:bg-maroon hover:text-white disabled:opacity-50"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add
                  </button>
                </div>

                {artworkUrls.length > 0 && (
                  <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {artworkUrls.map((url, idx) => (
                      <div
                        key={url}
                        className="flex items-center justify-between gap-2 rounded-lg border border-border-gray bg-surface p-1.5"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <img
                            src={url}
                            alt={`Artwork ${idx + 1}`}
                            referrerPolicy="no-referrer"
                            onError={handleDriveImageError}
                            className="h-9 w-9 shrink-0 rounded object-cover"
                          />
                          <span className="truncate text-[11px] font-medium text-charcoal">
                            Artwork #{idx + 1}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setArtworkUrls((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="rounded p-1 text-muted-slate hover:bg-maroon-tint hover:text-maroon"
                          title="Remove artwork"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-charcoal">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  className="h-4 w-4 rounded border-border-gray text-maroon focus:ring-maroon"
                />
                <span>Active (available for buyers to select on customizable products)</span>
              </label>

              </div>

              <div className="flex shrink-0 items-center justify-end gap-3 border-t border-border-gray bg-white px-6 py-4">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-lg border border-border-gray bg-white px-4 py-2 text-sm font-medium text-charcoal hover:bg-surface"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-maroon px-5 py-2 text-sm font-semibold text-white hover:bg-maroon-deep disabled:opacity-60"
                >
                  {saving ? 'Saving…' : editingArtist ? 'Save Artist' : 'Create Artist'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        isOpen={Boolean(deletingTarget)}
        title="Remove Artist"
        description={`Remove "${deletingTarget?.name ?? ''}" from your club? Any customizable products using them will keep their existing orders intact.`}
        confirmLabel="Remove Artist"
        loading={deleting}
        onCancel={() => setDeletingTarget(null)}
        onConfirm={() => void handleConfirmDelete()}
      />
    </AdminShell>
  );
};
