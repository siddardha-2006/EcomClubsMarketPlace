import React, { useEffect, useMemo, useState } from 'react';
import { Check, Heart, PackageOpen, Search, SlidersHorizontal, X } from 'lucide-react';
import type { Product, PublicCategory, PublicClub } from '../../types/models';
import { ProductCard } from './ProductCard';

export type CatalogSortOption = 'featured' | 'newest' | 'price_asc' | 'price_desc';

interface CatalogFilters {
  clubSlug: string;
  categorySlugs: string[];
  subcategories: string[];
}

interface CatalogViewProps {
  products: Product[];
  allProducts: Product[];
  clubs: PublicClub[];
  categories: PublicCategory[];
  selectedClubSlug: string;
  selectedCategorySlugs: string[];
  selectedSubcategories: string[];
  searchQuery: string;
  sortBy: CatalogSortOption;
  wishlistOnly: boolean;
  wishlistIds: string[];
  loading: boolean;
  error: string | null;
  bagQuantities: Record<string, number>;
  onApplyFilters: (filters: CatalogFilters) => void;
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
  selectedClubSlug,
  selectedCategorySlugs,
  selectedSubcategories,
  searchQuery,
  sortBy,
  wishlistOnly,
  wishlistIds,
  loading,
  error,
  bagQuantities,
  onApplyFilters,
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

  // Draft selections inside the slide-over panel (applied on "Confirm")
  const [draftClubSlug, setDraftClubSlug] = useState(selectedClubSlug);
  const [draftCategorySlugs, setDraftCategorySlugs] = useState<string[]>(selectedCategorySlugs);
  const [draftSubcategories, setDraftSubcategories] = useState<string[]>(selectedSubcategories);

  const openFilterPanel = () => {
    setDraftClubSlug(selectedClubSlug);
    setDraftCategorySlugs(selectedCategorySlugs);
    setDraftSubcategories(selectedSubcategories);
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
  }, [allProducts, draftClubSlug, draftCategorySlugs, draftSubcategories, searchQuery]);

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
    });
    setFilterPanelOpen(false);
  };

  const handleClearDraft = () => {
    setDraftClubSlug('');
    setDraftCategorySlugs([]);
    setDraftSubcategories([]);
  };

  const activeCategoryNames = categories
    .filter((c) => selectedCategorySlugs.includes(c.slug))
    .map((c) => c.name);
  const activeClubName = clubs.find((c) => c.slug === selectedClubSlug)?.name ?? '';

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
      <div className="sf-sticky-catalog-bar sticky z-20 -mx-4 border-b border-[#0A0A0A]/[0.12] bg-[#FFFFFF]/95 px-4 py-3 backdrop-blur-md sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[160px] flex-1">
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
              className="w-full border border-[#0A0A0A]/[0.16] bg-[#F7F7F7] py-2.5 pl-9 pr-8 text-xs text-[#0A0A0A] placeholder:text-[#737373] focus:border-[#0A0A0A] focus:bg-[#FFFFFF] focus:outline-none"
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

          <button
            type="button"
            onClick={onToggleWishlistOnly}
            aria-pressed={wishlistOnly}
            className={`inline-flex shrink-0 items-center gap-1.5 border px-3 py-2.5 text-[10px] font-semibold uppercase tracking-[0.08em] transition-colors sm:text-[11px] ${
              wishlistOnly
                ? 'border-[#0A0A0A] bg-[#0A0A0A] text-[#FFFFFF]'
                : 'border-[#0A0A0A]/[0.2] bg-[#FFFFFF] text-[#0A0A0A] hover:border-[#0A0A0A] hover:bg-[#F7F7F7]'
            }`}
          >
            <Heart className={`h-3.5 w-3.5 ${wishlistOnly ? 'fill-current' : ''}`} aria-hidden="true" />
            <span className="hidden sm:inline">Saved</span>
            {wishlistIds.length > 0 && (
              <span className="tabular-nums opacity-80">({wishlistIds.length})</span>
            )}
          </button>

          <select
            aria-label="Sort products"
            value={sortBy}
            onChange={(e) => onSortChange(e.target.value as CatalogSortOption)}
            className="shrink-0 border border-[#0A0A0A]/[0.2] bg-[#FFFFFF] px-2.5 py-2.5 text-[10px] font-semibold uppercase tracking-[0.06em] text-[#0A0A0A] focus:border-[#0A0A0A] focus:outline-none sm:px-3 sm:text-[11px]"
          >
            <option value="featured">Sort: Featured</option>
            <option value="newest">Sort: Newest</option>
            <option value="price_asc">Price: Low–High</option>
            <option value="price_desc">Price: High–Low</option>
          </select>

          <button
            type="button"
            onClick={openFilterPanel}
            className={`inline-flex shrink-0 items-center gap-1.5 border px-3.5 py-2.5 text-[10px] font-semibold uppercase tracking-[0.08em] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0A0A0A] sm:px-4 sm:text-[11px] ${
              activeFilterCount > 0
                ? 'border-[#0A0A0A] bg-[#0A0A0A] text-[#FFFFFF]'
                : 'border-[#0A0A0A]/[0.2] bg-[#FFFFFF] text-[#0A0A0A] hover:border-[#0A0A0A] hover:bg-[#F7F7F7]'
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Filter</span>
            {activeFilterCount > 0 && (
              <span className="inline-flex h-4 min-w-[16px] items-center justify-center bg-[#FFFFFF] px-1 text-[10px] font-bold text-[#0A0A0A] tabular-nums">
                {activeFilterCount}
              </span>
            )}
          </button>
        </div>

        {/* Applied Filters Summary Strip (no dragging needed — wraps cleanly) */}
        {activeFilterCount > 0 && (
          <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[10px] uppercase tracking-[0.08em]">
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
        <div className="mt-8 grid grid-cols-2 gap-3.5 sm:gap-6 md:grid-cols-3 lg:grid-cols-4">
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
      {filterPanelOpen && (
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
              {/* 1. Multi-Select Categories */}
              <div>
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
        </div>
      )}
    </section>
  );
};
