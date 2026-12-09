import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronLeft, ChevronRight, ImageOff, Palette, Star, X, ZoomIn, ZoomOut } from 'lucide-react';
import type { Artist } from '../../types/models';
import { handleDriveImageError } from '../../utils/driveImage';

interface ArtistPortfolioModalProps {
  artist: Artist | null;
  isSelected?: boolean;
  onSelectArtist?: (artist: Artist) => void;
  onClose: () => void;
}

export const ArtistPortfolioModal: React.FC<ArtistPortfolioModalProps> = ({
  artist,
  isSelected = false,
  onSelectArtist,
  onClose,
}) => {
  const [imageIndex, setImageIndex] = useState(0);
  const [brokenUrls, setBrokenUrls] = useState<Record<string, boolean>>({});
  const [zoomed, setZoomed] = useState(false);

  useEffect(() => {
    setImageIndex(0);
    setBrokenUrls({});
    setZoomed(false);
  }, [artist?.id]);

  useEffect(() => {
    setZoomed(false);
  }, [imageIndex]);

  useEffect(() => {
    if (!artist) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKey);
    };
  }, [artist, onClose]);

  if (!artist || typeof document === 'undefined') return null;

  const artworks = artist.artwork_urls ?? [];
  const currentUrl = artworks[imageIndex] ?? '';

  const handleImgError = (url: string, e: React.SyntheticEvent<HTMLImageElement>) => {
    const img = e.currentTarget;
    if (img.dataset.driveFallbackTried === '1' || !img.src.includes('drive.google.com')) {
      setBrokenUrls((prev) => ({ ...prev, [url]: true }));
      return;
    }
    handleDriveImageError(e);
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-[#0A0A0A]/75 p-3 backdrop-blur-[2px] sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sf-artist-modal-title"
      onClick={onClose}
    >
      <div
        className="sf-zoom-enter flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden border border-[#0A0A0A]/20 bg-[#FFFFFF] text-[#0A0A0A] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#0A0A0A]/[0.12] px-5 py-4">
          <div className="flex items-center gap-3 min-w-0">
            {artist.avatar_url ? (
              <img
                src={artist.avatar_url}
                alt={artist.name}
                referrerPolicy="no-referrer"
                onError={handleDriveImageError}
                className="h-11 w-11 shrink-0 rounded-full border border-[#0A0A0A]/15 bg-[#F7F7F7] object-cover"
              />
            ) : (
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#0A0A0A] text-xs font-semibold text-[#FFFFFF]">
                {artist.name.slice(0, 2).toUpperCase()}
              </div>
            )}
            <div className="min-w-0">
              <p className="text-[10px] font-medium uppercase tracking-[0.1em] text-[#737373]">
                Artist Portfolio
              </p>
              <h3 id="sf-artist-modal-title" className="truncate font-serif text-xl font-medium text-[#0A0A0A]">
                {artist.name}
              </h3>
              {artist.specialty && (
                <p className="truncate text-[11px] text-[#525252]">{artist.specialty}</p>
              )}
              {(artist.rating_count ?? 0) > 0 && (
                <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-semibold text-[#0A0A0A] tabular-nums">
                  <Star className="h-3 w-3 fill-[#0A0A0A]" />
                  <span>
                    {(artist.rating_avg ?? 0).toFixed(1)} ({artist.rating_count}{' '}
                    {artist.rating_count === 1 ? 'rating' : 'ratings'})
                  </span>
                </p>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close artist portfolio"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center border border-[#0A0A0A]/[0.16] text-[#0A0A0A] hover:bg-[#0A0A0A] hover:text-[#FFFFFF]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Artworks Viewer */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {artist.bio && (
            <p className="text-xs leading-relaxed text-[#525252]">{artist.bio}</p>
          )}

          {artworks.length > 0 ? (
            <>
              <div className="relative aspect-[4/3] w-full overflow-hidden border border-[#0A0A0A]/[0.12] bg-[#F7F7F7]">
                {currentUrl && !brokenUrls[currentUrl] ? (
                  <button
                    type="button"
                    onClick={() => setZoomed((z) => !z)}
                    className={`block h-full w-full focus:outline-none ${
                      zoomed ? 'cursor-zoom-out overflow-auto' : 'cursor-zoom-in'
                    }`}
                    aria-label={zoomed ? 'Zoom out artwork' : 'Zoom in artwork'}
                  >
                    <img
                      key={currentUrl}
                      src={currentUrl}
                      alt={`${artist.name} artwork ${imageIndex + 1}`}
                      referrerPolicy="no-referrer"
                      onError={(e) => handleImgError(currentUrl, e)}
                      className={`h-full w-full object-contain bg-[#F7F7F7] transition-transform duration-300 ${
                        zoomed ? 'scale-150' : 'scale-100'
                      }`}
                    />
                  </button>
                ) : (
                  <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-[#737373]">
                    <ImageOff className="h-6 w-6 stroke-[1.5]" />
                    <span className="text-[11px] uppercase tracking-[0.08em]">
                      Artwork Preview Unavailable
                    </span>
                  </div>
                )}

                <span className="pointer-events-none absolute left-3 top-3 border border-[#0A0A0A]/[0.14] bg-[#FFFFFF]/95 px-2 py-0.5 text-[10px] font-medium uppercase tracking-[0.08em] text-[#0A0A0A] tabular-nums">
                  {String(imageIndex + 1).padStart(2, '0')} / {String(artworks.length).padStart(2, '0')}
                </span>

                {currentUrl && !brokenUrls[currentUrl] && (
                  <button
                    type="button"
                    onClick={() => setZoomed((z) => !z)}
                    aria-label={zoomed ? 'Zoom out' : 'Zoom in'}
                    className="absolute right-3 top-3 inline-flex items-center gap-1 border border-[#0A0A0A]/20 bg-[#FFFFFF]/95 px-2 py-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-[#0A0A0A] hover:bg-[#0A0A0A] hover:text-[#FFFFFF]"
                  >
                    {zoomed ? <ZoomOut className="h-3.5 w-3.5" /> : <ZoomIn className="h-3.5 w-3.5" />}
                    <span>{zoomed ? 'Reset' : 'Zoom'}</span>
                  </button>
                )}

                {artworks.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        setImageIndex((prev) => (prev - 1 + artworks.length) % artworks.length)
                      }
                      aria-label="Previous artwork"
                      className="absolute left-3 top-1/2 -translate-y-1/2 border border-[#0A0A0A]/20 bg-[#FFFFFF]/95 p-2 text-[#0A0A0A] hover:bg-[#0A0A0A] hover:text-[#FFFFFF]"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setImageIndex((prev) => (prev + 1) % artworks.length)}
                      aria-label="Next artwork"
                      className="absolute right-3 top-1/2 -translate-y-1/2 border border-[#0A0A0A]/20 bg-[#FFFFFF]/95 p-2 text-[#0A0A0A] hover:bg-[#0A0A0A] hover:text-[#FFFFFF]"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </>
                )}
              </div>

              {artworks.length > 1 && (
                <div className="sf-no-scrollbar flex items-center gap-2 overflow-x-auto pb-1">
                  {artworks.map((url, idx) => (
                    <button
                      key={`${url}-${idx}`}
                      type="button"
                      onClick={() => setImageIndex(idx)}
                      className={`h-14 w-14 shrink-0 overflow-hidden border transition-all ${
                        idx === imageIndex
                          ? 'border-[#0A0A0A] ring-1 ring-[#0A0A0A]'
                          : 'border-[#0A0A0A]/15 opacity-65 hover:opacity-100'
                      }`}
                    >
                      <img
                        src={url}
                        alt={`Sample ${idx + 1}`}
                        referrerPolicy="no-referrer"
                        onError={(e) => handleImgError(url, e)}
                        className="h-full w-full object-cover"
                      />
                    </button>
                  ))}
                </div>
              )}
            </>
          ) : (
            <div className="flex flex-col items-center border border-[#0A0A0A]/[0.12] bg-[#F7F7F7] py-10 text-center text-[#737373]">
              <Palette className="h-6 w-6 stroke-[1.5]" />
              <p className="mt-2 text-xs">No sample artworks uploaded for this artist yet.</p>
            </div>
          )}
        </div>

        {/* Footer Action */}
        <div className="flex items-center justify-end gap-2.5 border-t border-[#0A0A0A]/[0.12] bg-[#F7F7F7] px-5 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="border border-[#0A0A0A]/20 bg-[#FFFFFF] px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#0A0A0A] hover:border-[#0A0A0A]"
          >
            Close
          </button>
          {onSelectArtist && (
            <button
              type="button"
              onClick={() => {
                onSelectArtist(artist);
                onClose();
              }}
              className="inline-flex items-center gap-1.5 bg-[#0A0A0A] px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#FFFFFF] hover:bg-[#262626]"
            >
              {isSelected && <Check className="h-3.5 w-3.5" />}
              <span>{isSelected ? 'Selected Artist' : 'Choose This Artist'}</span>
            </button>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
};
