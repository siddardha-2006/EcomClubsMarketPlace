import React, { useEffect, useState } from 'react';
import { ArrowRight, ChevronLeft, ChevronRight, ImageOff } from 'lucide-react';
import type { Product } from '../../types/models';
import { handleDriveImageError } from '../../utils/driveImage';
import { formatCurrency, getProductImages } from './types';

interface StorefrontHeroProps {
  featuredProducts: Product[];
  clubCount: number;
  loading: boolean;
  onInspectProduct: (product: Product) => void;
  onBrowseCatalog: () => void;
  onBrowseClubs: () => void;
}

export const StorefrontHero: React.FC<StorefrontHeroProps> = ({
  featuredProducts,
  clubCount,
  loading,
  onInspectProduct,
  onBrowseCatalog,
  onBrowseClubs,
}) => {
  const [activeIndex, setActiveIndex] = useState(0);
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (activeIndex >= featuredProducts.length) {
      setActiveIndex(0);
    }
  }, [featuredProducts.length, activeIndex]);

  useEffect(() => {
    if (featuredProducts.length <= 1) return;
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % featuredProducts.length);
    }, 5500);
    return () => window.clearInterval(timer);
  }, [featuredProducts.length]);

  const activeProduct = featuredProducts[activeIndex] ?? null;
  const activeImages = activeProduct ? getProductImages(activeProduct) : [];
  const activeCover = activeImages[0] ?? '';
  const isCoverBroken = activeProduct ? Boolean(brokenImages[activeProduct.id]) : false;

  const handlePrev = () => {
    if (featuredProducts.length <= 1) return;
    setActiveIndex((prev) => (prev - 1 + featuredProducts.length) % featuredProducts.length);
  };

  const handleNext = () => {
    if (featuredProducts.length <= 1) return;
    setActiveIndex((prev) => (prev + 1) % featuredProducts.length);
  };

  const handleSpotlightError = (productId: string, e: React.SyntheticEvent<HTMLImageElement>) => {
    const img = e.currentTarget;
    if (img.dataset.driveFallbackTried === '1' || !img.src.includes('drive.google.com')) {
      setBrokenImages((prev) => ({ ...prev, [productId]: true }));
      return;
    }
    handleDriveImageError(e);
  };

  return (
    <section
      aria-label="Campus Clubs Editorial Showcase"
      className="border-b border-[#0A0A0A]/[0.12] bg-[#FFFFFF]"
    >
      <div className="mx-auto grid max-w-7xl grid-cols-1 lg:grid-cols-12">
        {/* Left Dark Stage (#0A0A0A) with 3D Rotating Monochrome Prism */}
        <div className="sf-stage-grid relative flex flex-col justify-between overflow-hidden bg-[#0A0A0A] px-6 py-12 text-[#FFFFFF] sm:px-12 sm:py-16 lg:col-span-7 lg:min-h-[600px] lg:px-14 lg:py-16">
          {/* Subtle architectural radial glow */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-[#FFFFFF]/[0.05] blur-3xl"
          />

          {/* Top Editorial Eyebrow */}
          <div className="relative z-10 flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 border-b border-[#FFFFFF]/15 pb-4">
            <div className="flex items-center gap-2.5 sm:gap-3">
              <span className="whitespace-nowrap font-serif text-base italic text-[#FFFFFF]/90">
                No. 01
              </span>
              <span className="h-3 w-px bg-[#FFFFFF]/25" aria-hidden="true" />
              <span className="whitespace-nowrap text-[11px] font-medium uppercase tracking-[0.12em] text-[#FFFFFF]/70">
                Crafted by students
              </span>
            </div>
            <span className="whitespace-nowrap text-[11px] uppercase tracking-[0.08em] text-[#FFFFFF]/60 tabular-nums">
              {clubCount} {clubCount === 1 ? 'Club' : 'Clubs'} Active
            </span>
          </div>

          {/* Center Split: Headline + 3D Rotating Showcase Prism */}
          <div className="relative z-10 my-10 grid grid-cols-1 items-center gap-10 sm:my-12 sm:grid-cols-12">
            <div className="sm:col-span-8">
              <h1 className="text-3xl font-semibold uppercase tracking-[-0.02em] text-[#FFFFFF] sm:text-4xl lg:text-[44px] lg:leading-[1.05]">
                CAMPUS
                <br />
                CLUBS{' '}
                <span className="font-serif font-normal italic lowercase tracking-normal text-[#FFFFFF]/85">
                  edition
                </span>
              </h1>
              <p className="mt-4 max-w-md text-sm leading-relaxed text-[#FFFFFF]/75 sm:text-[15px]">
                An editorial marketplace connecting campus artists, makers, and student clubs
                directly with the campus community. Discover limited student-built pieces and
                reserve them for campus pickup.
              </p>
            </div>

            {/* 3D Rotating Monochrome Showcase Prism */}
            <div className="flex items-center justify-center py-4 sm:col-span-4">
              <div className="sf-prism-scene" aria-hidden="true">
                <div className="sf-prism">
                  <div className="sf-prism-face sf-prism-front flex flex-col justify-between p-3">
                    <span className="text-[8px] uppercase tracking-[0.16em] text-[#FFFFFF]/55">
                      Archive
                    </span>
                    <div>
                      <p className="font-serif text-lg italic leading-none text-[#FFFFFF]">
                        CC—01
                      </p>
                      <p className="mt-1 text-[8px] uppercase tracking-[0.14em] text-[#FFFFFF]/60">
                        Student Made
                      </p>
                    </div>
                  </div>
                  <div className="sf-prism-face sf-prism-back flex flex-col justify-between p-3">
                    <span className="text-[8px] uppercase tracking-[0.16em] text-[#FFFFFF]/45">
                      Campus
                    </span>
                    <span className="font-serif text-base italic text-[#FFFFFF]/80">
                      Original
                    </span>
                  </div>
                  <div className="sf-prism-face sf-prism-right flex items-end p-3">
                    <span className="text-[8px] uppercase tracking-[0.16em] text-[#FFFFFF]/50">
                      Drop · 26
                    </span>
                  </div>
                  <div className="sf-prism-face sf-prism-left flex items-end p-3">
                    <span className="font-serif text-sm italic text-[#FFFFFF]/75">
                      Makers
                    </span>
                  </div>
                  <div className="sf-prism-face sf-prism-top" />
                  <div className="sf-prism-face sf-prism-bottom" />
                </div>
              </div>
            </div>
          </div>

          {/* Bottom CTAs */}
          <div className="relative z-10 flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              onClick={onBrowseCatalog}
              className="inline-flex items-center gap-2 bg-[#FFFFFF] px-5 py-3 text-[11px] font-semibold uppercase tracking-[0.1em] text-[#0A0A0A] transition-colors hover:bg-[#E5E5E5] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FFFFFF]"
            >
              <span>Explore Catalog</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={onBrowseClubs}
              className="inline-flex items-center gap-2 border border-[#FFFFFF]/30 bg-transparent px-5 py-3 text-[11px] font-medium uppercase tracking-[0.1em] text-[#FFFFFF] transition-colors hover:border-[#FFFFFF] hover:bg-[#FFFFFF]/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FFFFFF]"
            >
              <span>Browse Clubs</span>
            </button>
          </div>
        </div>

        {/* Right Showcase Panel (#F7F7F7): Live Product Highlight Carousel */}
        <div className="flex flex-col justify-between border-t border-[#0A0A0A]/[0.12] bg-[#F7F7F7] p-7 sm:p-10 lg:col-span-5 lg:border-l lg:border-t-0 lg:p-12">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#525252]">
              Live Spotlight
            </span>
            {featuredProducts.length > 0 && (
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-medium text-[#0A0A0A] tabular-nums">
                  {String(activeIndex + 1).padStart(2, '0')} /{' '}
                  {String(featuredProducts.length).padStart(2, '0')}
                </span>
                {featuredProducts.length > 1 && (
                  <div className="flex items-center border border-[#0A0A0A]/[0.14] bg-[#FFFFFF]">
                    <button
                      type="button"
                      onClick={handlePrev}
                      aria-label="Previous featured product"
                      className="p-1.5 text-[#0A0A0A] transition-colors hover:bg-[#0A0A0A] hover:text-[#FFFFFF] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0A0A0A]"
                    >
                      <ChevronLeft className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={handleNext}
                      aria-label="Next featured product"
                      className="border-l border-[#0A0A0A]/[0.14] p-1.5 text-[#0A0A0A] transition-colors hover:bg-[#0A0A0A] hover:text-[#FFFFFF] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0A0A0A]"
                    >
                      <ChevronRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          {loading ? (
            <div className="my-6 flex flex-1 flex-col items-center justify-center border border-[#0A0A0A]/[0.12] bg-[#FFFFFF] py-16">
              <div className="h-7 w-7 animate-spin border border-[#0A0A0A]/20 border-t-[#0A0A0A]" />
              <p className="mt-3 text-[11px] uppercase tracking-[0.08em] text-[#525252]">
                Loading featured pieces…
              </p>
            </div>
          ) : activeProduct ? (
            <div className="mt-5 flex flex-1 flex-col justify-between gap-4">
              <button
                type="button"
                onClick={() => onInspectProduct(activeProduct)}
                className="group relative mx-auto aspect-[4/5] w-full max-w-[320px] overflow-hidden border border-[#0A0A0A]/[0.12] bg-[#FFFFFF] text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0A0A0A]"
              >
                {activeCover && !isCoverBroken ? (
                  <img
                    src={activeCover}
                    alt={activeProduct.title}
                    referrerPolicy="no-referrer"
                    onError={(e) => handleSpotlightError(activeProduct.id, e)}
                    className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                  />
                ) : (
                  <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-[#737373]">
                    <ImageOff className="h-6 w-6 stroke-[1.5]" aria-hidden="true" />
                    <span className="text-[11px] uppercase tracking-[0.08em]">
                      Image unavailable
                    </span>
                  </div>
                )}
                <span className="absolute bottom-3 right-3 border border-[#0A0A0A]/20 bg-[#FFFFFF]/95 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-[#0A0A0A]">
                  Quick View
                </span>
              </button>

              <div className="border-t border-[#0A0A0A]/[0.12] pt-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[10px] font-medium uppercase tracking-[0.08em] text-[#737373]">
                      {activeProduct.club_name}
                    </p>
                    <h2 className="mt-1 truncate font-serif text-2xl font-medium text-[#0A0A0A]">
                      {activeProduct.title}
                    </h2>
                  </div>
                  <p className="shrink-0 text-sm font-semibold text-[#0A0A0A] tabular-nums">
                    {formatCurrency(activeProduct.price)}
                  </p>
                </div>

                {/* Live Pager Dots + Jump */}
                <div className="mt-4 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-1.5" role="tablist" aria-label="Featured slides">
                    {featuredProducts.map((item, idx) => (
                      <button
                        key={item.id}
                        type="button"
                        role="tab"
                        aria-selected={idx === activeIndex}
                        aria-label={`Show ${item.title}`}
                        onClick={() => setActiveIndex(idx)}
                        className={`h-1.5 transition-all duration-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0A0A0A] ${
                          idx === activeIndex ? 'w-6 bg-[#0A0A0A]' : 'w-1.5 bg-[#0A0A0A]/25 hover:bg-[#0A0A0A]/50'
                        }`}
                      />
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => onInspectProduct(activeProduct)}
                    className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#0A0A0A] underline underline-offset-4 hover:text-[#525252] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0A0A0A]"
                  >
                    Inspect Piece →
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="my-6 flex flex-1 flex-col justify-between border border-[#0A0A0A]/[0.12] bg-[#FFFFFF] p-6 sm:p-7">
              <div className="flex items-center justify-between border-b border-[#0A0A0A]/[0.1] pb-3">
                <span className="text-[10px] font-medium uppercase tracking-[0.1em] text-[#737373]">
                  Edition Index
                </span>
                <span className="font-serif text-sm italic text-[#525252] tabular-nums">
                  01 / Preview
                </span>
              </div>

              <div className="my-6">
                <p className="font-serif text-2xl font-medium leading-snug text-[#0A0A0A]">
                  Campus Makers <span className="italic">Collective</span>
                </p>
                <p className="mt-2 text-xs leading-relaxed text-[#525252]">
                  {clubCount > 0
                    ? `${clubCount} student ${clubCount === 1 ? 'club is' : 'clubs are'} active in the archive and preparing upcoming campus pickup releases.`
                    : 'Student collectives curate limited handmade editions, hardware kits, and apparel here.'}
                </p>
              </div>

              <div className="flex items-center justify-between border-t border-[#0A0A0A]/[0.1] pt-3 text-[11px] uppercase tracking-[0.08em]">
                <span className="text-[#737373]">Campus Pickup</span>
                <button
                  type="button"
                  onClick={onBrowseClubs}
                  className="font-semibold text-[#0A0A0A] underline underline-offset-4 hover:text-[#525252]"
                >
                  Directory →
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
