import React, { useState } from 'react';
import { ChevronDown, MapPin, ShieldCheck, Sparkles, Truck } from 'lucide-react';
import type { PublicCategory } from '../../types/models';
import type { StorefrontTab } from './types';

interface StorefrontFooterProps {
  categories: PublicCategory[];
  wishlistCount: number;
  onNavigateTab: (tab: StorefrontTab) => void;
  onSelectCategory: (categorySlug: string) => void;
  onOpenWishlist: () => void;
}

const VALUE_PILLARS = [
  {
    icon: MapPin,
    title: 'Free Campus Pickup',
    subtitle: 'Collect directly at verified student club desks with zero fee.',
  },
  {
    icon: Truck,
    title: 'Live Order Tracking',
    subtitle: 'Follow every stage & courier tracking link in My Orders.',
  },
  {
    icon: ShieldCheck,
    title: '100% Student Makers',
    subtitle: 'Handcrafted drops fulfilled directly by campus clubs.',
  },
];

export const StorefrontFooter: React.FC<StorefrontFooterProps> = ({
  categories,
  wishlistCount,
  onNavigateTab,
  onSelectCategory,
  onOpenWishlist,
}) => {
  const [openSection, setOpenSection] = useState<'links' | 'categories' | 'about' | null>('links');

  const toggleSection = (key: 'links' | 'categories' | 'about') => {
    setOpenSection((prev) => (prev === key ? null : key));
  };

  return (
    <div className="border-t border-[#0A0A0A]/[0.12] bg-[#FFFFFF]">
      {/* Trust / Value Strip */}
      <section aria-label="Marketplace Highlights" className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 sm:gap-6">
          {VALUE_PILLARS.map(({ icon: Icon, title, subtitle }) => (
            <div
              key={title}
              className="flex items-start gap-3.5 border border-[#0A0A0A]/[0.1] bg-[#F7F7F7]/70 p-4 sm:flex-col sm:items-center sm:p-6 sm:text-center"
            >
              <div className="flex h-9 w-9 shrink-0 items-center justify-center border border-[#0A0A0A]/15 bg-[#FFFFFF] text-[#0A0A0A]">
                <Icon className="h-4 w-4 stroke-[1.6]" aria-hidden="true" />
              </div>
              <div>
                <h3 className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#0A0A0A]">
                  {title}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-[#525252]">{subtitle}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Monochrome Footer with Collapsible Mobile Accordions */}
      <footer className="bg-[#0A0A0A] text-[#FFFFFF]">
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
          {/* Brand Summary */}
          <div className="flex flex-col gap-3 border-b border-[#FFFFFF]/15 pb-7 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <div className="inline-flex items-center gap-2">
                <Sparkles className="h-3.5 w-3.5 text-[#FFFFFF]/80" aria-hidden="true" />
                <span className="text-xs font-bold uppercase tracking-[0.2em]">CAMPUS CLUBS</span>
              </div>
              <p className="mt-2 max-w-md text-xs leading-relaxed text-[#FFFFFF]/70">
                Student Makers Archive connecting campus clubs and creators directly with buyers
                across in-campus pickup and tracked courier delivery.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('orders')}
              className="self-start border border-[#FFFFFF]/30 px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.1em] text-[#FFFFFF] transition-colors hover:border-[#FFFFFF] hover:bg-[#FFFFFF] hover:text-[#0A0A0A]"
            >
              Track My Order
            </button>
          </div>

          {/* Mobile Accordions + Desktop Columns */}
          <div className="grid grid-cols-1 divide-y divide-[#FFFFFF]/15 md:grid-cols-3 md:gap-8 md:divide-y-0 md:pt-8">
            {/* Quick Links */}
            <div className="py-3.5 md:py-0">
              <button
                type="button"
                onClick={() => toggleSection('links')}
                className="flex w-full items-center justify-between text-left text-[11px] font-semibold uppercase tracking-[0.12em] text-[#FFFFFF] md:pointer-events-none"
                aria-expanded={openSection === 'links'}
              >
                <span>Quick Links</span>
                <ChevronDown
                  className={`h-4 w-4 transition-transform md:hidden ${
                    openSection === 'links' ? 'rotate-180' : ''
                  }`}
                />
              </button>
              <ul
                className={`mt-3 space-y-2.5 text-xs text-[#FFFFFF]/75 ${
                  openSection === 'links' ? 'block' : 'hidden md:block'
                }`}
              >
                <li>
                  <button
                    type="button"
                    onClick={() => onNavigateTab('catalog')}
                    className="hover:text-[#FFFFFF] hover:underline"
                  >
                    Explore Full Catalog
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => onNavigateTab('clubs')}
                    className="hover:text-[#FFFFFF] hover:underline"
                  >
                    Browse Campus Clubs
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={onOpenWishlist}
                    className="hover:text-[#FFFFFF] hover:underline"
                  >
                    Saved Wishlist {wishlistCount > 0 ? `(${wishlistCount})` : ''}
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => onNavigateTab('bag')}
                    className="hover:text-[#FFFFFF] hover:underline"
                  >
                    Pickup & Delivery Bag
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => onNavigateTab('orders')}
                    className="hover:text-[#FFFFFF] hover:underline"
                  >
                    My Orders & Tracking
                  </button>
                </li>
              </ul>
            </div>

            {/* Categories */}
            <div className="py-3.5 md:py-0">
              <button
                type="button"
                onClick={() => toggleSection('categories')}
                className="flex w-full items-center justify-between text-left text-[11px] font-semibold uppercase tracking-[0.12em] text-[#FFFFFF] md:pointer-events-none"
                aria-expanded={openSection === 'categories'}
              >
                <span>Categories</span>
                <ChevronDown
                  className={`h-4 w-4 transition-transform md:hidden ${
                    openSection === 'categories' ? 'rotate-180' : ''
                  }`}
                />
              </button>
              <ul
                className={`mt-3 space-y-2.5 text-xs text-[#FFFFFF]/75 ${
                  openSection === 'categories' ? 'block' : 'hidden md:block'
                }`}
              >
                {categories.map((cat) => (
                  <li key={cat.id}>
                    <button
                      type="button"
                      onClick={() => onSelectCategory(cat.slug)}
                      className="hover:text-[#FFFFFF] hover:underline"
                    >
                      {cat.name}
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            {/* Who We Are */}
            <div className="py-3.5 md:py-0">
              <button
                type="button"
                onClick={() => toggleSection('about')}
                className="flex w-full items-center justify-between text-left text-[11px] font-semibold uppercase tracking-[0.12em] text-[#FFFFFF] md:pointer-events-none"
                aria-expanded={openSection === 'about'}
              >
                <span>Who We Are</span>
                <ChevronDown
                  className={`h-4 w-4 transition-transform md:hidden ${
                    openSection === 'about' ? 'rotate-180' : ''
                  }`}
                />
              </button>
              <div
                className={`mt-3 space-y-2 text-xs leading-relaxed text-[#FFFFFF]/70 ${
                  openSection === 'about' ? 'block' : 'hidden md:block'
                }`}
              >
                <p>
                  Every item is crafted by student artists and makers inside recognized campus
                  clubs.
                </p>
                <p>
                  Choose free in-campus pickup or tracked off-campus delivery fulfilled directly by
                  the club managing each release.
                </p>
              </div>
            </div>
          </div>

          <div className="mt-8 flex flex-wrap items-center justify-between gap-2 border-t border-[#FFFFFF]/15 pt-5 text-[10px] uppercase tracking-[0.1em] text-[#FFFFFF]/55">
            <span>© {new Date().getFullYear()} Campus Clubs Marketplace</span>
            <span>In-Campus Pickup · Tracked Courier Delivery</span>
          </div>
        </div>
      </footer>
    </div>
  );
};
