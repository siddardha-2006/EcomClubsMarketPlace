import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  ChevronRight,
  ClipboardList,
  Heart,
  Menu,
  Search,
  ShoppingBag,
  User as UserIcon,
  X,
} from 'lucide-react';
import type { PublicCategory, PublicClub, User } from '../../types/models';
import type { StorefrontTab } from './types';

interface StorefrontHeaderProps {
  onLogoClick: () => void;
  onOrdersClick: () => void;
  onAccountClick: () => void;
  onSelectTab: (tab: StorefrontTab) => void;
  onSelectCategory: (categorySlug: string) => void;
  onSelectClub: (clubSlug: string) => void;
  onOpenWishlist: () => void;
  onSearchSubmit: (query: string) => void;
  customerUser: User | null;
  clubs: PublicClub[];
  categories: PublicCategory[];
  ordersCount: number;
  bagCount: number;
  wishlistCount: number;
  totalCatalogCount: number;
  searchQuery: string;
  loading: boolean;
}

const ANNOUNCEMENTS = [
  'FREE CAMPUS PICKUP ON ALL CLUB DROPS  •  DIRECT FROM STUDENT MAKERS',
  'IN-CAMPUS & TRACKED COURIER DELIVERY  •  FOLLOW LIVE IN MY ORDERS',
  'HANDCRAFTED PORTRAITS, CROCHET, RESIN ART & CUSTOM CAMPUS RELEASES',
];

export const StorefrontHeader: React.FC<StorefrontHeaderProps> = ({
  onLogoClick,
  onOrdersClick,
  onAccountClick,
  onSelectTab,
  onSelectCategory,
  onSelectClub,
  onOpenWishlist,
  onSearchSubmit,
  customerUser,
  clubs,
  categories,
  ordersCount,
  bagCount,
  wishlistCount,
  totalCatalogCount,
  searchQuery,
  loading,
}) => {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [localSearch, setLocalSearch] = useState(searchQuery);
  const [tickerIdx, setTickerIdx] = useState(0);

  useEffect(() => {
    setLocalSearch(searchQuery);
  }, [searchQuery]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setTickerIdx((prev) => (prev + 1) % ANNOUNCEMENTS.length);
    }, 4500);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!drawerOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDrawerOpen(false);
    };
    const orig = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKey);
    return () => {
      document.body.style.overflow = orig;
      window.removeEventListener('keydown', handleKey);
    };
  }, [drawerOpen]);

  const handleSearchFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSearchSubmit(localSearch);
    setSearchOpen(false);
  };

  return (
    <>
      {/* Elan-style Top Announcement Bar */}
      <div className="bg-[#0A0A0A] px-3 py-1.5 text-center text-[9.5px] font-medium uppercase tracking-[0.14em] text-[#FFFFFF] sm:text-[10px]">
        <p className="mx-auto max-w-7xl truncate">{ANNOUNCEMENTS[tickerIdx]}</p>
      </div>

      <header className="sf-sticky-header sticky z-30 border-b border-[#0A0A0A]/[0.12] bg-[#FFFFFF]/95 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-3 sm:px-6 lg:px-8">
          {/* Left: Mobile Hamburger | Desktop Wordmark */}
          <div className="flex items-center gap-1.5 sm:gap-3">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open navigation menu"
              className="inline-flex h-9 w-9 items-center justify-center text-[#0A0A0A] transition-colors hover:bg-[#F7F7F7] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0A0A0A] md:hidden"
            >
              <Menu className="h-5 w-5 stroke-[1.6]" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={onLogoClick}
              className="hidden items-baseline gap-2.5 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0A0A0A] md:flex"
            >
              <span className="text-sm font-bold uppercase tracking-[0.18em] text-[#0A0A0A]">
                CAMPUS CLUBS
              </span>
              <span className="font-serif text-sm italic text-[#525252]">
                Student Makers Archive
              </span>
            </button>
          </div>

          {/* Center: Mobile Centered Wordmark */}
          <button
            type="button"
            onClick={onLogoClick}
            className="text-center focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0A0A0A] md:hidden"
          >
            <span className="text-xs font-bold uppercase tracking-[0.18em] text-[#0A0A0A]">
              CAMPUS CLUBS
            </span>
          </button>

          {/* Right: Orders (desktop) + Bag (in Profile's place) + Search (in Bag's place) */}
          <div className="flex items-center gap-1.5 sm:gap-2.5">
            <span className="hidden text-[11px] uppercase tracking-[0.08em] text-[#737373] tabular-nums lg:inline">
              {loading ? 'Syncing…' : `${totalCatalogCount} drops`}
            </span>

            {customerUser && (
              <button
                type="button"
                onClick={onOrdersClick}
                className="hidden border border-[#0A0A0A]/[0.16] bg-[#FFFFFF] px-3 py-1.5 text-[11px] font-medium uppercase tracking-[0.08em] text-[#0A0A0A] transition-colors hover:border-[#0A0A0A] hover:bg-[#F7F7F7] sm:inline-flex sm:items-center sm:gap-1.5"
              >
                <span>My Orders</span>
                {ordersCount > 0 && <span className="tabular-nums opacity-75">({ordersCount})</span>}
              </button>
            )}

            <button
              type="button"
              onClick={() => onSelectTab('bag')}
              aria-label={`Open bag (${bagCount} items)`}
              className="relative inline-flex h-9 w-9 items-center justify-center border border-[#0A0A0A]/[0.14] bg-[#FFFFFF] text-[#0A0A0A] transition-colors hover:border-[#0A0A0A] hover:bg-[#0A0A0A] hover:text-[#FFFFFF] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0A0A0A]"
            >
              <ShoppingBag className="h-4 w-4 stroke-[1.6]" aria-hidden="true" />
              {bagCount > 0 && (
                <span className="absolute -right-1.5 -top-1.5 inline-flex h-4 min-w-[16px] items-center justify-center bg-[#0A0A0A] px-1 text-[9px] font-bold text-[#FFFFFF] tabular-nums">
                  {bagCount > 99 ? '99+' : bagCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setSearchOpen((prev) => !prev)}
              aria-label="Search catalog"
              aria-expanded={searchOpen}
              className={`inline-flex h-9 w-9 items-center justify-center border transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0A0A0A] ${
                searchOpen
                  ? 'border-[#0A0A0A] bg-[#0A0A0A] text-[#FFFFFF]'
                  : 'border-[#0A0A0A]/[0.14] bg-[#FFFFFF] text-[#0A0A0A] hover:border-[#0A0A0A] hover:bg-[#F7F7F7]'
              }`}
            >
              <Search className="h-4 w-4 stroke-[1.6]" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Expandable Inline Search Strip */}
        {searchOpen && (
          <div className="border-t border-[#0A0A0A]/[0.1] bg-[#FFFFFF] px-3 py-2.5 sm:px-6 lg:px-8">
            <form onSubmit={handleSearchFormSubmit} className="mx-auto flex max-w-7xl items-center gap-2">
              <div className="relative flex-1">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#737373]"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  autoFocus
                  value={localSearch}
                  onChange={(e) => setLocalSearch(e.target.value)}
                  placeholder="Search portraits, crochet, resin art, or clubs…"
                  className="w-full border border-[#0A0A0A]/20 bg-[#F7F7F7] py-2 pl-9 pr-3 text-xs text-[#0A0A0A] placeholder:text-[#737373] focus:border-[#0A0A0A] focus:bg-[#FFFFFF] focus:outline-none"
                />
              </div>
              <button
                type="submit"
                className="bg-[#0A0A0A] px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#FFFFFF] hover:bg-[#262626]"
              >
                Search
              </button>
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                aria-label="Close search"
                className="inline-flex h-8 w-8 items-center justify-center border border-[#0A0A0A]/15 text-[#0A0A0A]"
              >
                <X className="h-4 w-4" />
              </button>
            </form>
          </div>
        )}
      </header>

      {/* Mobile Slide-Out Menu Drawer (Elan-style navigation) */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-50 flex bg-[#0A0A0A]/55 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile storefront menu"
          onClick={() => setDrawerOpen(false)}
        >
          <aside
            className="flex h-full w-[84%] max-w-xs flex-col bg-[#FFFFFF] text-[#0A0A0A] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#0A0A0A]/[0.12] px-5 py-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#0A0A0A]">
                  CAMPUS CLUBS
                </p>
                <p className="mt-0.5 font-serif text-xs italic text-[#525252]">
                  Student Makers Archive
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close navigation menu"
                className="inline-flex h-8 w-8 items-center justify-center border border-[#0A0A0A]/15 text-[#0A0A0A]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-6 overflow-y-auto px-5 py-5">
              {/* Quick Access */}
              <div className="space-y-1">
                <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#737373]">
                  Explore
                </p>
                <button
                  type="button"
                  onClick={() => {
                    onSelectTab('home');
                    setDrawerOpen(false);
                  }}
                  className="flex w-full items-center justify-between border-b border-[#0A0A0A]/[0.08] py-2.5 text-left text-xs font-semibold uppercase tracking-[0.08em]"
                >
                  <span>Home Showcase</span>
                  <ChevronRight className="h-3.5 w-3.5 text-[#737373]" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onSelectTab('catalog');
                    setDrawerOpen(false);
                  }}
                  className="flex w-full items-center justify-between border-b border-[#0A0A0A]/[0.08] py-2.5 text-left text-xs font-semibold uppercase tracking-[0.08em]"
                >
                  <span>All Drops ({totalCatalogCount})</span>
                  <ChevronRight className="h-3.5 w-3.5 text-[#737373]" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onOpenWishlist();
                    setDrawerOpen(false);
                  }}
                  className="flex w-full items-center justify-between border-b border-[#0A0A0A]/[0.08] py-2.5 text-left text-xs font-semibold uppercase tracking-[0.08em]"
                >
                  <span className="inline-flex items-center gap-2">
                    <Heart className="h-3.5 w-3.5" aria-hidden="true" />
                    Saved Wishlist ({wishlistCount})
                  </span>
                  <ChevronRight className="h-3.5 w-3.5 text-[#737373]" />
                </button>
              </div>

              {/* Categories */}
              {categories.length > 0 && (
                <div>
                  <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#737373]">
                    Categories
                  </p>
                  <div className="space-y-1">
                    {categories.map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => {
                          onSelectCategory(cat.slug);
                          setDrawerOpen(false);
                        }}
                        className="flex w-full items-center justify-between py-2 text-left text-sm text-[#0A0A0A] hover:underline"
                      >
                        <span>{cat.name}</span>
                        <span className="text-[11px] text-[#737373] tabular-nums">
                          {cat.published_count}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Campus Clubs */}
              {clubs.length > 0 && (
                <div>
                  <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#737373]">
                    Campus Clubs
                  </p>
                  <div className="space-y-1">
                    {clubs.map((club) => (
                      <button
                        key={club.id}
                        type="button"
                        onClick={() => {
                          onSelectClub(club.slug);
                          setDrawerOpen(false);
                        }}
                        className="flex w-full items-center justify-between py-2 text-left text-sm text-[#0A0A0A] hover:underline"
                      >
                        <span>{club.name}</span>
                        <ArrowRight className="h-3.5 w-3.5 text-[#737373]" />
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Bottom Account & Track Order Utilities */}
            <div className="space-y-2 border-t border-[#0A0A0A]/[0.12] bg-[#F7F7F7] p-4">
              <button
                type="button"
                onClick={() => {
                  onOrdersClick();
                  setDrawerOpen(false);
                }}
                className="flex w-full items-center justify-center gap-2 border border-[#0A0A0A] bg-[#FFFFFF] px-4 py-2.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#0A0A0A]"
              >
                <ClipboardList className="h-3.5 w-3.5" />
                <span>My Orders {ordersCount > 0 ? `(${ordersCount})` : ''}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onAccountClick();
                  setDrawerOpen(false);
                }}
                className="flex w-full items-center justify-center gap-2 bg-[#0A0A0A] px-4 py-2.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#FFFFFF]"
              >
                <UserIcon className="h-3.5 w-3.5" />
                <span>{customerUser ? `${customerUser.full_name}` : 'Sign In / Create Account'}</span>
              </button>
            </div>
          </aside>
        </div>
      )}
    </>
  );
};
