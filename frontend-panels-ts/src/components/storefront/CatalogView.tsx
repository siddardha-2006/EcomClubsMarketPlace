import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Eye, Heart, PackageOpen, Palette, Search, SlidersHorizontal, Star, X } from 'lucide-react';
import type { Product, PublicArtist, PublicCategory, PublicClub } from '../../types/models';
import { handleDriveImageError } from '../../utils/driveImage';
import { ArtistPortfolioModal } from './ArtistPortfolioModal';
import { ProductCard } from './ProductCard';
import type { SuperCategoryFilter } from './types';

export type CatalogSortOption = 'featured' | 'newest' | 'price_asc' | 'price_desc';

interface CatalogFilters {
  clubSlug: string;
  categorySlugs: string[];
  subcategories: string[];
  superCategory: SuperCategoryFilter;
  artistId: string;
}

interface CatalogViewProps {
  products: Product[];
  allProducts: Product[];
  clubs: PublicClub[];
  categories: PublicCategory[];
  artists: PublicArtist[];
  selectedClubSlug: string;
  selectedCategorySlugs: string[];
  selectedSubcategories: string[];
  selectedSuperCategory: SuperCategoryFilter;
  selectedArtistId: string;
  searchQuery: string;
  sortBy: CatalogSortOption;
  wishlistOnly: boolean;
  wishlistIds: string[];
  loading: boolean;
  error: string | null;
  bagQuantities: Record<string, number>;
  onApplyFilters: (filters: CatalogFilters) => void;
  onSelectSuperCategory: (value: SuperCategoryFilter) => void;
  onSelectArtistFilter: (artistId: string) => void;
  onResetFilters: () => void;
  onSearchChange: (value: string) => void;
  onSortChange: (sort: CatalogSortOption) => void;
  onToggleWishlistOnly: () => void;
  onToggleWishlist: (product: Product) => void;
  onInspectProduct: (product: Product) => void;
  onQuickAdd: (product: Product) => void;
  onRetry: () => void;
  onGoToClubs: () => void;
}

export const CatalogView: React.FC<CatalogViewProps> = ({
  products,
  allProducts,
  clubs,
  categories,
  artists,
  selectedClubSlug,
  selectedCategorySlugs,
  selectedSubcategories,
  selectedSuperCategory,
  selectedArtistId,
  searchQuery,
  sortBy,
  wishlistOnly,
  wishlistIds,
  loading,
  error,
  bagQuantities,
  onApplyFilters,
  onSelectSuperCategory,
  onSelectArtistFilter,
  onResetFilters,
  onSearchChange,
  onSortChange,
  onToggleWishlistOnly,
  onToggleWishlist,
  onInspectProduct,
  onQuickAdd,
  onRetry,
  onGoToClubs,
}) => {
  const [filterPanelOpen, setFilterPanelOpen] = useState(false);
  const [portfolioArtist, setPortfolioArtist] = useState<PublicArtist | null>(null);

  // Draft selections inside the slide-over panel (applied on "Confirm")
  const [draftClubSlug, setDraftClubSlug] = useState(selectedClubSlug);
  const [draftCategorySlugs, setDraftCategorySlugs] = useState<string[]>(selectedCategorySlugs);
  const [draftSubcategories, setDraftSubcategories] = useState<string[]>(selectedSubcategories);
  const [draftSuperCategory, setDraftSuperCategory] = useState<SuperCategoryFilter>(selectedSuperCategory);
  const [draftArtistId, setDraftArtistId] = useState(selectedArtistId);

  const openFilterPanel = () => {
    setDraftClubSlug(selectedClubSlug);
    setDraftCategorySlugs(selectedCategorySlugs);
    setDraftSubcategories(selectedSubcategories);
    setDraftSuperCategory(selectedSuperCategory);
    setDraftArtistId(selectedArtistId);
    setFilterPanelOpen(true);
  };

  useEffect(() => {
    if (!filterPanelOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setFilterPanelOpen(false);
      }
    };

    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = originalOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [filterPanelOpen]);

  const activeFilterCount =
    (selectedClubSlug ? 1 : 0) +
    selectedCategorySlugs.length +
    selectedSubcategories.length +
    (selectedSuperCategory !== 'all' ? 1 : 0) +
    (selectedArtistId ? 1 : 0) +
    (wishlistOnly ? 1 : 0);
  const hasAnyFilter = activeFilterCount > 0 || searchQuery.trim() !== '';

  const draftSubcategoryOptions = useMemo(() => {
    if (draftCategorySlugs.length === 0) return [];
    const seen = new Set<string>();
    const combined: string[] = [];
    for (const cat of categories) {
      if (!draftCategorySlugs.includes(cat.slug)) continue;
      for (const sub of cat.subcategories) {
        if (!seen.has(sub)) {
          seen.add(sub);
          combined.push(sub);
        }
      }
    }
    return combined;
  }, [categories, draftCategorySlugs]);

  // Live preview count of how many products match the draft filters + current search
  const draftMatchCount = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allProducts.filter((product) => {
      if (draftSuperCategory === 'customizable' && !product.is_customizable) return false;
      if (draftSuperCategory === 'non_customizable' && product.is_customizable) return false;
      if (
        draftArtistId &&
        !(product.artists ?? []).some((a) => a.id === draftArtistId)
      ) {
        return false;
      }
      if (draftClubSlug && product.club_slug !== draftClubSlug) return false;
      if (draftCategorySlugs.length > 0 && !draftCategorySlugs.includes(product.category_slug)) {
        return false;
      }
      if (draftSubcategories.length > 0 && !draftSubcategories.includes(product.subcategory)) {
        return false;
      }
      if (q) {
        const hay =
          `${product.title} ${product.description} ${product.club_name} ${product.category_name} ${product.subcategory}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    }).length;
  }, [
    allProducts,
    draftSuperCategory,
    draftArtistId,
    draftClubSlug,
    draftCategorySlugs,
    draftSubcategories,
    searchQuery,
  ]);

  const toggleDraftCategory = (slug: string) => {
    setDraftCategorySlugs((prev) => {
      const next = prev.includes(slug) ? prev.filter((s) => s !== slug) : [...prev, slug];
      if (next.length === 0) {
        setDraftSubcategories([]);
      } else {
        const allowed = new Set(
          categories.filter((c) => next.includes(c.slug)).flatMap((c) => c.subcategories)
        );
        setDraftSubcategories((subs) => subs.filter((s) => allowed.has(s)));
      }
      return next;
    });
  };

  const toggleDraftSubcategory = (sub: string) => {
    setDraftSubcategories((prev) =>
      prev.includes(sub) ? prev.filter((s) => s !== sub) : [...prev, sub]
    );
  };

  const handleConfirmFilters = () => {
    onApplyFilters({
      clubSlug: draftClubSlug,
      categorySlugs: draftCategorySlugs,
      subcategories: draftSubcategories,
      superCategory: draftSuperCategory,
      artistId: draftArtistId,
    });
    setFilterPanelOpen(false);
  };

  const handleClearDraft = () => {
    setDraftClubSlug('');
    setDraftCategorySlugs([]);
    setDraftSubcategories([]);
    setDraftSuperCategory('all');
    setDraftArtistId('');
  };

  const activeCategoryNames = categories
    .filter((c) => selectedCategorySlugs.includes(c.slug))
    .map((c) => c.name);
  const activeClubName = clubs.find((c) => c.slug === selectedClubSlug)?.name ?? '';
  const activeArtistName = artists.find((a) => a.id === selectedArtistId)?.name ?? '';

  const visibleArtists = useMemo(() => {
    const productMatchIds = new Set(
      allProducts
        .filter((p) => {
          if (selectedClubSlug && p.club_slug !== selectedClubSlug) return false;
          if (
            selectedCategorySlugs.length > 0 &&
            !selectedCategorySlugs.includes(p.category_slug)
          ) {
            return false;
          }
          return true;
        })
        .map((p) => p.id)
    );

    return artists.filter((artist) => {
      if (selectedClubSlug && artist.club_slug !== selectedClubSlug) return false;
      if (selectedCategorySlugs.length > 0) {
        return (artist.product_ids ?? []).some((pid) => productMatchIds.has(pid));
      }
      return true;
    });
  }, [artists, allProducts, selectedClubSlug, selectedCategorySlugs]);

  return (
    <section
      aria-label="Product Catalog"
      className="sf-tab-enter mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8"
    >
      {/* Section Heading */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#0A0A0A]/[0.12] pb-5">
        <div>
          <span className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#737373]">
            Student Releases
          </span>
          <h1 className="mt-1 font-serif text-3xl font-medium text-[#0A0A0A] sm:text-4xl">
            Full <span className="italic">Catalog</span>
          </h1>
        </div>

        <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#525252] tabular-nums">
          {loading ? 'Loading…' : `${products.length} ${products.length === 1 ? 'Piece' : 'Pieces'}`}
        </p>
      </div>

      {/* Clean Sticky Search + Sort + Filter Drawer Trigger Bar */}
      <div className="sf-sticky-catalog-bar sticky z-20 -mx-4 border-b border-[#0A0A0A]/[0.12] bg-[#FFFFFF]/95 px-4 py-3.5 backdrop-blur-md sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#737373]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search pieces, crafts, or clubs…"
              aria-label="Search catalog products"
              className="w-full border border-[#0A0A0A]/[0.16] bg-[#F7F7F7] py-2 pl-9 pr-8 text-xs text-[#0A0A0A] placeholder:text-[#737373] focus:border-[#0A0A0A] focus:bg-[#FFFFFF] focus:outline-none sm:py-2.5"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                aria-label="Clear search"
                className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-[#525252] hover:text-[#0A0A0A]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="grid grid-cols-3 gap-2 sm:flex sm:items-center">
            <button
              type="button"
              onClick={onToggleWishlistOnly}
              aria-pressed={wishlistOnly}
              className={`inline-flex items-center justify-center gap-1.5 border px-2.5 py-2 text-[10px] font-semibold uppercase tracking-[0.07em] transition-colors sm:px-3 sm:py-2.5 sm:text-[11px] ${
                wishlistOnly
                  ? 'border-[#0A0A0A] bg-[#0A0A0A] text-[#FFFFFF]'
                  : 'border-[#0A0A0A]/[0.2] bg-[#FFFFFF] text-[#0A0A0A] hover:border-[#0A0A0A] hover:bg-[#F7F7F7]'
              }`}
            >
              <Heart className={`h-3 w-3 sm:h-3.5 sm:w-3.5 ${wishlistOnly ? 'fill-current' : ''}`} aria-hidden="true" />
              <span>Saved</span>
              {wishlistIds.length > 0 && (
                <span className="tabular-nums opacity-80">({wishlistIds.length})</span>
              )}
            </button>

            <select
              aria-label="Sort products"
              value={sortBy}
              onChange={(e) => onSortChange(e.target.value as CatalogSortOption)}
              className="border border-[#0A0A0A]/[0.2] bg-[#FFFFFF] px-2 py-2 text-[10px] font-semibold uppercase tracking-[0.05em] text-[#0A0A0A] focus:border-[#0A0A0A] focus:outline-none sm:px-3 sm:py-2.5 sm:text-[11px]"
            >
              <option value="featured">Featured</option>
              <option value="newest">Newest</option>
              <option value="price_asc">Price ↑</option>
              <option value="price_desc">Price ↓</option>
            </select>

            <button
              type="button"
              onClick={openFilterPanel}
              className={`inline-flex items-center justify-center gap-1.5 border px-2.5 py-2 text-[10px] font-semibold uppercase tracking-[0.07em] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0A0A0A] sm:px-4 sm:py-2.5 sm:text-[11px] ${
                activeFilterCount > 0
                  ? 'border-[#0A0A0A] bg-[#0A0A0A] text-[#FFFFFF]'
                  : 'border-[#0A0A0A]/[0.2] bg-[#FFFFFF] text-[#0A0A0A] hover:border-[#0A0A0A] hover:bg-[#F7F7F7]'
              }`}
            >
              <SlidersHorizontal className="h-3 w-3 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
              <span>Filter</span>
              {activeFilterCount > 0 && (
                <span className="inline-flex h-4 min-w-[16px] items-center justify-center bg-[#FFFFFF] px-1 text-[9.5px] font-bold text-[#0A0A0A] tabular-nums">
                  {activeFilterCount}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Super Category Quick Switcher (Customizable vs Non-Customizable) */}
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {(
            [
              { value: 'all', label: 'All Types' },
              { value: 'customizable', label: 'Customizable' },
              { value: 'non_customizable', label: 'Non-Customizable' },
            ] as Array<{ value: SuperCategoryFilter; label: string }>
          ).map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => onSelectSuperCategory(opt.value)}
              className={`border px-2.5 py-1 text-[9.5px] font-semibold uppercase tracking-[0.07em] transition-colors sm:px-3 sm:text-[10px] ${
                selectedSuperCategory === opt.value
                  ? 'border-[#0A0A0A] bg-[#0A0A0A] text-[#FFFFFF]'
                  : 'border-[#0A0A0A]/[0.16] bg-[#FFFFFF] text-[#525252] hover:border-[#0A0A0A] hover:text-[#0A0A0A]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {/* Applied Filters Summary Strip (no dragging needed — wraps cleanly) */}
        {activeFilterCount > 0 && (
          <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[10px] uppercase tracking-[0.08em]">
            {selectedSuperCategory !== 'all' && (
              <span className="border border-[#0A0A0A]/20 bg-[#F7F7F7] px-2 py-1 text-[#0A0A0A]">
                {selectedSuperCategory === 'customizable' ? 'Customizable' : 'Non-Customizable'}
              </span>
            )}
            {activeArtistName && (
              <span className="border border-[#0A0A0A]/20 bg-[#F7F7F7] px-2 py-1 text-[#0A0A0A]">
                Artist: {activeArtistName}
              </span>
            )}
            {activeClubName && (
              <span className="border border-[#0A0A0A]/20 bg-[#F7F7F7] px-2 py-1 text-[#0A0A0A]">
                Club: {activeClubName}
              </span>
            )}
            {activeCategoryNames.map((name) => (
              <span
                key={name}
                className="border border-[#0A0A0A]/20 bg-[#F7F7F7] px-2 py-1 text-[#0A0A0A]"
              >
                {name}
              </span>
            ))}
            {selectedSubcategories.map((sub) => (
              <span
                key={sub}
                className="border border-[#0A0A0A]/15 bg-[#FFFFFF] px-2 py-1 text-[#525252]"
              >
                {sub}
              </span>
            ))}
            <button
              type="button"
              onClick={onResetFilters}
              className="ml-1 font-semibold text-[#0A0A0A] underline underline-offset-4 hover:text-[#525252]"
            >
              Clear
            </button>
          </div>
        )}
      </div>

      {/* Artists & Sample Artworks Showcase inside Products Catalog */}
      {visibleArtists.length > 0 && selectedSuperCategory !== 'non_customizable' && (
        <div className="mt-7 border border-[#0A0A0A]/[0.12] bg-[#F7F7F7] p-4 sm:p-5">
          <div className="flex flex-wrap items-end justify-between gap-2 pb-3.5">
            <div>
              <span className="inline-flex items-center gap-1.5 text-[9.5px] font-semibold uppercase tracking-[0.1em] text-[#737373] sm:text-[10px]">
                <Palette className="h-3 w-3 text-[#0A0A0A] sm:h-3.5 sm:w-3.5" />
                Customizable Product Artists
              </span>
              <h2 className="mt-0.5 font-serif text-lg font-medium text-[#0A0A0A] sm:text-xl">
                Browse Artists &amp; <span className="italic">Artworks</span>
              </h2>
            </div>
            {selectedArtistId && (
              <button
                type="button"
                onClick={() => onSelectArtistFilter('')}
                className="text-[10px] font-semibold uppercase tracking-[0.08em] text-[#0A0A0A] underline underline-offset-4"
              >
                Show All Artists
              </button>
            )}
          </div>

          <div className="sf-no-scrollbar flex gap-3.5 overflow-x-auto pb-1">
            {visibleArtists.map((artist) => {
              const isChosen = selectedArtistId === artist.id;
              return (
                <div
                  key={artist.id}
                  className={`flex w-52 shrink-0 flex-col justify-between border bg-[#FFFFFF] p-3 transition-colors sm:w-64 sm:p-3.5 ${
                    isChosen ? 'border-[#0A0A0A] ring-1 ring-[#0A0A0A]' : 'border-[#0A0A0A]/[0.14]'
                  }`}
                >
                  <div>
                    <button
                      type="button"
                      onClick={() => setPortfolioArtist(artist)}
                      className="flex w-full items-center gap-2.5 text-left group"
                      title={`View ${artist.name}'s artworks`}
                    >
                      {artist.avatar_url ? (
                        <img
                          src={artist.avatar_url}
                          alt={artist.name}
                          referrerPolicy="no-referrer"
                          onError={handleDriveImageError}
                          className="h-9 w-9 shrink-0 rounded-full border border-[#0A0A0A]/15 object-cover"
                        />
                      ) : (
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#0A0A0A] text-[10px] font-semibold text-[#FFFFFF]">
                          {artist.name.slice(0, 2).toUpperCase()}
                        </div>
                      )}
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-[#0A0A0A] group-hover:underline">
                          {artist.name}
                        </p>
                        <p className="truncate text-[10px] text-[#737373]">
                          {artist.club_name}
                          {artist.specialty ? ` · ${artist.specialty}` : ''}
                        </p>
                        {(artist.rating_count ?? 0) > 0 && (
                          <p className="mt-0.5 inline-flex items-center gap-1 text-[10px] font-semibold text-[#0A0A0A] tabular-nums">
                            <Star className="h-2.5 w-2.5 fill-[#0A0A0A]" />
                            <span>
                              {(artist.rating_avg ?? 0).toFixed(1)} ({artist.rating_count})
                            </span>
                          </p>
                        )}
                      </div>
                    </button>

                    {artist.artwork_urls.length > 0 && (
                      <div className="mt-2.5 grid grid-cols-3 gap-1.5">
                        {artist.artwork_urls.slice(0, 3).map((url, idx) => (
                          <button
                            key={url}
                            type="button"
                            onClick={() => setPortfolioArtist(artist)}
                            className="aspect-square overflow-hidden border border-[#0A0A0A]/10 bg-[#F7F7F7]"
                            title={`View ${artist.name}'s artworks`}
                          >
                            <img
                              src={url}
                              alt={`${artist.name} sample ${idx + 1}`}
                              referrerPolicy="no-referrer"
                              onError={handleDriveImageError}
                              className="h-full w-full object-cover"
                            />
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="mt-3 flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setPortfolioArtist(artist)}
                      className="inline-flex flex-1 items-center justify-center gap-1 border border-[#0A0A0A]/20 bg-[#FFFFFF] px-2 py-1.5 text-[10px] font-semibold uppercase tracking-[0.06em] text-[#0A0A0A] hover:border-[#0A0A0A]"
                    >
                      <Eye className="h-3 w-3" />
                      <span>Artworks ({artist.artwork_urls.length})</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onSelectArtistFilter(isChosen ? '' : artist.id)}
                      className={`px-2.5 py-1.5 text-[10px] font-semibold uppercase tracking-[0.06em] transition-colors ${
                        isChosen
                          ? 'bg-[#0A0A0A] text-[#FFFFFF]'
                          : 'border border-[#0A0A0A] bg-[#FFFFFF] text-[#0A0A0A] hover:bg-[#0A0A0A] hover:text-[#FFFFFF]'
                      }`}
                    >
                      {isChosen ? 'Selected' : 'Filter'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Body States */}
      {error ? (
        <div className="my-10 border border-[#0A0A0A]/[0.18] bg-[#F7F7F7] p-8 text-center">
          <p className="font-serif text-2xl text-[#0A0A0A]">Unable to load catalog</p>
          <p className="mt-2 text-xs text-[#525252]">{error}</p>
          <button
            type="button"
            onClick={onRetry}
            className="mt-5 bg-[#0A0A0A] px-5 py-2.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#FFFFFF] hover:bg-[#262626]"
          >
            Retry Request
          </button>
        </div>
      ) : loading ? (
        <div className="mt-8 grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 lg:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="animate-pulse border border-[#0A0A0A]/[0.12] bg-[#FFFFFF]">
              <div className="aspect-[4/5] w-full bg-[#F7F7F7]" />
              <div className="space-y-2 p-3">
                <div className="h-2.5 w-16 bg-[#E5E5E5]" />
                <div className="h-4 w-3/4 bg-[#E5E5E5]" />
                <div className="h-3 w-12 bg-[#E5E5E5]" />
              </div>
            </div>
          ))}
        </div>
      ) : products.length === 0 ? (
        <div className="my-14 flex flex-col items-center border border-[#0A0A0A]/[0.12] bg-[#F7F7F7] px-6 py-16 text-center">
          <PackageOpen className="h-7 w-7 stroke-[1.4] text-[#525252]" aria-hidden="true" />
          {allProducts.length === 0 ? (
            <>
              <h3 className="mt-4 font-serif text-2xl text-[#0A0A0A]">
                No Published Products Yet
              </h3>
              <p className="mt-2 max-w-md text-xs leading-relaxed text-[#525252]">
                Student clubs have not published any storefront items at the moment. Explore the
                active clubs directory or check back soon for new campus releases.
              </p>
              <div className="mt-6 flex flex-wrap justify-center gap-3">
                <button
                  type="button"
                  onClick={onGoToClubs}
                  className="bg-[#0A0A0A] px-5 py-2.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#FFFFFF] transition-colors hover:bg-[#262626]"
                >
                  View Active Clubs
                </button>
              </div>
            </>
          ) : (
            <>
              <h3 className="mt-4 font-serif text-2xl text-[#0A0A0A]">No Matching Pieces</h3>
              <p className="mt-2 max-w-md text-xs leading-relaxed text-[#525252]">
                No published pieces matched your selected filters or keyword search.
              </p>
              {hasAnyFilter && (
                <button
                  type="button"
                  onClick={onResetFilters}
                  className="mt-5 bg-[#0A0A0A] px-4 py-2.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#FFFFFF] transition-colors hover:bg-[#262626]"
                >
                  Reset Filters
                </button>
              )}
            </>
          )}
        </div>
      ) : (
        <div className="mt-7 grid grid-cols-2 gap-4 sm:mt-8 sm:gap-6 md:grid-cols-3 lg:grid-cols-4">
          {products.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              onInspect={onInspectProduct}
              onQuickAdd={(p) => onQuickAdd(p)}
              inBagQuantity={bagQuantities[product.id] ?? 0}
              isWishlisted={wishlistIds.includes(product.id)}
              onToggleWishlist={onToggleWishlist}
            />
          ))}
        </div>
      )}

      {/* Slide-Over Monochrome Filter Side Panel */}
      {filterPanelOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-50 flex justify-end bg-[#0A0A0A]/55 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="sf-filter-title"
          onClick={() => setFilterPanelOpen(false)}
        >
          <aside
            className="sf-drawer-enter flex h-full w-full max-w-md flex-col border-l border-[#0A0A0A]/15 bg-[#FFFFFF] text-[#0A0A0A] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-[#0A0A0A]/[0.12] px-5 py-4 sm:px-6">
              <div>
                <span className="text-[10px] font-medium uppercase tracking-[0.1em] text-[#737373]">
                  Catalog Preferences
                </span>
                <h2 id="sf-filter-title" className="font-serif text-2xl font-medium text-[#0A0A0A]">
                  Filter <span className="italic">Products</span>
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setFilterPanelOpen(false)}
                aria-label="Close filter panel"
                className="inline-flex h-9 w-9 items-center justify-center border border-[#0A0A0A]/[0.16] text-[#0A0A0A] transition-colors hover:bg-[#0A0A0A] hover:text-[#FFFFFF]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Scrollable Filter Sections */}
            <div className="flex-1 space-y-7 overflow-y-auto px-5 py-6 sm:px-6">
              {/* 0. Super Category */}
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#0A0A0A]">
                  Super Category
                </p>
                <div className="mt-3 grid grid-cols-3 gap-2">
                  {(
                    [
                      { value: 'all', label: 'All' },
                      { value: 'customizable', label: 'Customizable' },
                      { value: 'non_customizable', label: 'Non-Custom' },
                    ] as Array<{ value: SuperCategoryFilter; label: string }>
                  ).map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setDraftSuperCategory(opt.value)}
                      className={`border px-2.5 py-2 text-[11px] font-medium uppercase tracking-[0.06em] transition-colors ${
                        draftSuperCategory === opt.value
                          ? 'border-[#0A0A0A] bg-[#0A0A0A] text-[#FFFFFF]'
                          : 'border-[#0A0A0A]/[0.14] bg-[#FFFFFF] text-[#525252] hover:border-[#0A0A0A] hover:text-[#0A0A0A]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* 1. Multi-Select Categories */}
              <div className="border-t border-[#0A0A0A]/[0.12] pt-6">
                <div className="flex items-center justify-between">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#0A0A0A]">
                    Categories (Select Multiple)
                  </p>
                  {draftCategorySlugs.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setDraftCategorySlugs([]);
                        setDraftSubcategories([]);
                      }}
                      className="text-[10px] font-medium uppercase tracking-[0.08em] text-[#525252] underline underline-offset-4 hover:text-[#0A0A0A]"
                    >
                      Clear
                    </button>
                  )}
                </div>

                <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {categories.map((cat) => {
                    const checked = draftCategorySlugs.includes(cat.slug);
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        aria-pressed={checked}
                        onClick={() => toggleDraftCategory(cat.slug)}
                        className={`flex items-center justify-between gap-2 border px-3 py-2.5 text-left text-xs transition-colors ${
                          checked
                            ? 'border-[#0A0A0A] bg-[#0A0A0A] text-[#FFFFFF]'
                            : 'border-[#0A0A0A]/[0.14] bg-[#FFFFFF] text-[#0A0A0A] hover:border-[#0A0A0A] hover:bg-[#F7F7F7]'
                        }`}
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          <span
                            className={`flex h-4 w-4 shrink-0 items-center justify-center border ${
                              checked
                                ? 'border-[#FFFFFF] bg-[#FFFFFF] text-[#0A0A0A]'
                                : 'border-[#0A0A0A]/30 bg-transparent'
                            }`}
                          >
                            {checked && <Check className="h-3 w-3 stroke-[2.5]" />}
                          </span>
                          <span className="truncate font-medium">{cat.name}</span>
                        </span>
                        <span
                          className={`text-[10px] tabular-nums ${
                            checked ? 'text-[#FFFFFF]/75' : 'text-[#737373]'
                          }`}
                        >
                          {cat.published_count}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 2. Multi-Select Subcategories (shown when 1+ categories are checked) */}
              {draftSubcategoryOptions.length > 0 && (
                <div className="border-t border-[#0A0A0A]/[0.12] pt-6">
                  <div className="flex items-center justify-between">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#0A0A0A]">
                      Subcategories (Select Multiple)
                    </p>
                    {draftSubcategories.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setDraftSubcategories([])}
                        className="text-[10px] font-medium uppercase tracking-[0.08em] text-[#525252] underline underline-offset-4 hover:text-[#0A0A0A]"
                      >
                        Clear
                      </button>
                    )}
                  </div>

                  <div className="mt-3 flex flex-wrap gap-2">
                    {draftSubcategoryOptions.map((sub) => {
                      const active = draftSubcategories.includes(sub);
                      return (
                        <button
                          key={sub}
                          type="button"
                          aria-pressed={active}
                          onClick={() => toggleDraftSubcategory(sub)}
                          className={`inline-flex items-center gap-1.5 border px-3 py-1.5 text-[11px] font-medium transition-colors ${
                            active
                              ? 'border-[#0A0A0A] bg-[#0A0A0A] text-[#FFFFFF]'
                              : 'border-[#0A0A0A]/[0.14] bg-[#F7F7F7] text-[#0A0A0A] hover:border-[#0A0A0A]'
                          }`}
                        >
                          {active && <Check className="h-3 w-3" />}
                          <span>{sub}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* 3. Club Filter */}
              <div className="border-t border-[#0A0A0A]/[0.12] pt-6">
                <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#0A0A0A]">
                  Campus Club
                </p>

                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    aria-pressed={draftClubSlug === ''}
                    onClick={() => setDraftClubSlug('')}
                    className={`border px-3 py-1.5 text-[11px] font-medium uppercase tracking-[0.06em] transition-colors ${
                      draftClubSlug === ''
                        ? 'border-[#0A0A0A] bg-[#0A0A0A] text-[#FFFFFF]'
                        : 'border-[#0A0A0A]/[0.14] bg-[#FFFFFF] text-[#525252] hover:border-[#0A0A0A] hover:text-[#0A0A0A]'
                    }`}
                  >
                    All Clubs
                  </button>
                  {clubs.map((club) => {
                    const active = draftClubSlug === club.slug;
                    return (
                      <button
                        key={club.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setDraftClubSlug(active ? '' : club.slug)}
                        className={`border px-3 py-1.5 text-[11px] font-medium uppercase tracking-[0.06em] transition-colors ${
                          active
                            ? 'border-[#0A0A0A] bg-[#0A0A0A] text-[#FFFFFF]'
                            : 'border-[#0A0A0A]/[0.14] bg-[#FFFFFF] text-[#525252] hover:border-[#0A0A0A] hover:text-[#0A0A0A]'
                        }`}
                      >
                        {club.name} ({club.published_count})
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Sticky Bottom Footer with Clear All + Confirm */}
            <div className="pb-safe border-t border-[#0A0A0A]/[0.12] bg-[#FFFFFF] px-5 py-4 sm:px-6">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={handleClearDraft}
                  className="border border-[#0A0A0A]/[0.2] bg-[#FFFFFF] px-4 py-3 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#0A0A0A] transition-colors hover:border-[#0A0A0A] hover:bg-[#F7F7F7]"
                >
                  Clear All
                </button>
                <button
                  type="button"
                  onClick={handleConfirmFilters}
                  className="flex-1 bg-[#0A0A0A] px-5 py-3 text-[11px] font-semibold uppercase tracking-[0.1em] text-[#FFFFFF] transition-colors hover:bg-[#262626]"
                >
                  Confirm ({draftMatchCount} {draftMatchCount === 1 ? 'Product' : 'Products'})
                </button>
              </div>
            </div>
          </aside>
        </div>,
          document.body
        )}

      <ArtistPortfolioModal
        artist={portfolioArtist}
        isSelected={Boolean(portfolioArtist && selectedArtistId === portfolioArtist.id)}
        onSelectArtist={(artist) => onSelectArtistFilter(artist.id)}
        onClose={() => setPortfolioArtist(null)}
      />
    </section>
  );
};
