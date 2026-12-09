import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, ChevronLeft, ChevronRight, ImageOff } from 'lucide-react';
import type { Product } from '../../types/models';
import { handleDriveImageError } from '../../utils/driveImage';
import { formatCurrency, getDiscountMetrics, getProductImages } from './types';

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
  const [dragOffsetX, setDragOffsetX] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [isPaused, setIsPaused] = useState(false);

  const gestureRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    axisLocked: 'x' | 'y' | null;
    didSwipe: boolean;
  }>({
    active: false,
    startX: 0,
    startY: 0,
    axisLocked: null,
    didSwipe: false,
  });

  useEffect(() => {
    if (activeIndex >= featuredProducts.length) {
      setActiveIndex(0);
    }
  }, [featuredProducts.length, activeIndex]);

  // Continuous auto-swipe across Spotlight items (resets cleanly on manual swipe)
  useEffect(() => {
    if (featuredProducts.length <= 1 || isPaused || isDragging) return;
    const timer = window.setTimeout(() => {
      setActiveIndex((prev) => (prev + 1) % featuredProducts.length);
    }, 2600);
    return () => window.clearTimeout(timer);
  }, [featuredProducts.length, activeIndex, isPaused, isDragging]);

  const activeProduct = featuredProducts[activeIndex] ?? null;
  const activeDiscount = activeProduct
    ? getDiscountMetrics(activeProduct.price, activeProduct.original_price)
    : null;

  const handlePrev = () => {
    if (featuredProducts.length <= 1) return;
    setActiveIndex((prev) => (prev - 1 + featuredProducts.length) % featuredProducts.length);
  };

  const handleNext = () => {
    if (featuredProducts.length <= 1) return;
    setActiveIndex((prev) => (prev + 1) % featuredProducts.length);
  };

  const beginSwipe = (clientX: number, clientY: number) => {
    if (featuredProducts.length <= 1) return;
    gestureRef.current = {
      active: true,
      startX: clientX,
      startY: clientY,
      axisLocked: null,
      didSwipe: false,
    };
    setIsDragging(true);
    setDragOffsetX(0);
  };

  const moveSwipe = (clientX: number, clientY: number) => {
    const g = gestureRef.current;
    if (!g.active) return;
    const dx = clientX - g.startX;
    const dy = clientY - g.startY;

    if (!g.axisLocked) {
      if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
      g.axisLocked = Math.abs(dx) >= Math.abs(dy) ? 'x' : 'y';
    }

    if (g.axisLocked === 'x') {
      if (Math.abs(dx) > 10) g.didSwipe = true;
      setDragOffsetX(dx);
    }
  };

  const endSwipe = () => {
    const g = gestureRef.current;
    if (!g.active) return;
    g.active = false;
    setIsDragging(false);

    if (g.axisLocked === 'x' && Math.abs(dragOffsetX) > 40) {
      if (dragOffsetX < 0) {
        handleNext();
      } else {
        handlePrev();
      }
    }
    setDragOffsetX(0);
    window.setTimeout(() => {
      gestureRef.current.didSwipe = false;
    }, 60);
  };

  const handleSpotlightError = (productId: string, e: React.SyntheticEvent<HTMLImageElement>) => {
    const img = e.currentTarget;
    if (img.dataset.driveFallbackTried === '1' || !img.src.includes('drive.google.com')) {
      setBrokenImages((prev) => ({ ...prev, [productId]: true }));
      return;
    }
    handleDriveImageError(e);
  };

  const trackTransform = isDragging
    ? `translate3d(calc(-${activeIndex * 100}% + ${dragOffsetX}px), 0, 0)`
    : `translate3d(-${activeIndex * 100}%, 0, 0)`;

  return (
    <section
      aria-label="Campus Clubs Editorial Showcase"
      className="border-b border-[#0A0A0A]/[0.12] bg-[#FFFFFF]"
    >
      {/* MOBILE FIRST HERO — Continuous Auto-Swipe + Live Touch Swipe */}
      <div className="lg:hidden">
        <div
          className="relative aspect-[4/4.2] max-h-[430px] w-full touch-pan-y overflow-hidden bg-[#0A0A0A] text-[#FFFFFF] select-none"
          onTouchStart={(e) => beginSwipe(e.touches[0].clientX, e.touches[0].clientY)}
          onTouchMove={(e) => moveSwipe(e.touches[0].clientX, e.touches[0].clientY)}
          onTouchEnd={endSwipe}
          onTouchCancel={endSwipe}
        >
          {featuredProducts.length > 0 ? (
            <div
              className={`flex h-full w-full ${
                isDragging ? 'transition-none' : 'transition-transform duration-700 ease-out'
              }`}
              style={{ transform: trackTransform }}
            >
              {featuredProducts.map((product) => {
                const imgs = getProductImages(product);
                const cover = imgs[0] ?? '';
                const isBroken = Boolean(brokenImages[product.id]);

                return (
                  <div key={product.id} className="relative h-full w-full shrink-0 overflow-hidden">
                    {cover && !isBroken ? (
                      <img
                        src={cover}
                        alt={product.title}
                        draggable={false}
                        referrerPolicy="no-referrer"
                        onError={(e) => handleSpotlightError(product.id, e)}
                        className="sf-kenburns h-full w-full object-cover opacity-80"
                      />
                    ) : (
                      <div className="sf-stage-grid h-full w-full bg-[#0A0A0A]" />
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="sf-stage-grid h-full w-full bg-[#0A0A0A]" />
          )}

          {/* Editorial dark gradient scrim for legibility */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0A0A0A] via-[#0A0A0A]/55 to-[#0A0A0A]/25"
          />

          {/* Top Bar inside Mobile Hero */}
          <div className="absolute inset-x-0 top-0 z-10 flex items-center justify-between px-4 pt-4">
            <span className="border border-[#FFFFFF]/25 bg-[#0A0A0A]/65 px-2.5 py-1 text-[10px] font-medium uppercase tracking-[0.12em] text-[#FFFFFF] backdrop-blur-sm">
              Spotlight · {clubCount} {clubCount === 1 ? 'Club' : 'Clubs'}
            </span>
            {featuredProducts.length > 1 && (
              <div className="flex items-center gap-1 border border-[#FFFFFF]/25 bg-[#0A0A0A]/65 backdrop-blur-sm">
                <button
                  type="button"
                  onClick={handlePrev}
                  aria-label="Previous spotlight"
                  className="p-1.5 text-[#FFFFFF]"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                </button>
                <span className="px-1 text-[10px] tabular-nums text-[#FFFFFF]/85">
                  {activeIndex + 1}/{featuredProducts.length}
                </span>
                <button
                  type="button"
                  onClick={handleNext}
                  aria-label="Next spotlight"
                  className="p-1.5 text-[#FFFFFF]"
                >
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>

          {/* Bottom Content Overlay */}
          <div className="absolute inset-x-0 bottom-0 z-10 p-5">
            {activeProduct ? (
              <div className="mb-3 inline-flex flex-wrap items-center gap-2 border border-[#FFFFFF]/25 bg-[#0A0A0A]/70 px-2.5 py-1 text-[10px] uppercase tracking-[0.08em] text-[#FFFFFF]/90 backdrop-blur-sm">
                <span className="max-w-[160px] truncate">{activeProduct.title}</span>
                <span>•</span>
                {activeDiscount?.hasDiscount && (
                  <span className="text-[#FFFFFF]/60 line-through tabular-nums">
                    {formatCurrency(activeDiscount.originalPrice)}
                  </span>
                )}
                <span className="font-semibold tabular-nums">
                  {formatCurrency(activeProduct.price)}
                </span>
                {activeDiscount?.hasDiscount && (
                  <span className="bg-[#FFFFFF] px-1.5 py-0.5 text-[9px] font-bold text-[#0A0A0A] tabular-nums">
                    -{activeDiscount.discountPercent}%
                  </span>
                )}
              </div>
            ) : null}

            <h1 className="text-2xl font-semibold uppercase leading-[1.06] tracking-[-0.02em] text-[#FFFFFF] sm:text-3xl">
              CAMPUS CLUBS{' '}
              <span className="font-serif font-normal italic lowercase tracking-normal text-[#FFFFFF]/90">
                edition
              </span>
            </h1>

            <p className="mt-1.5 line-clamp-2 max-w-md text-[11.5px] leading-relaxed text-[#FFFFFF]/80">
              Handcrafted creations by student clubs — reserve pieces for free campus pickup.
            </p>

            <div className="mt-3.5 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onBrowseCatalog}
                className="inline-flex items-center gap-1.5 bg-[#FFFFFF] px-3.5 py-2 text-[9.5px] font-semibold uppercase tracking-[0.1em] text-[#0A0A0A]"
              >
                <span>Shop All Drops</span>
                <ArrowRight className="h-3 w-3" aria-hidden="true" />
              </button>

              {activeProduct ? (
                <button
                  type="button"
                  onClick={() => onInspectProduct(activeProduct)}
                  className="border border-[#FFFFFF]/40 bg-[#0A0A0A]/60 px-3.5 py-2 text-[9.5px] font-medium uppercase tracking-[0.1em] text-[#FFFFFF] backdrop-blur-sm"
                >
                  Quick View
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onBrowseClubs}
                  className="border border-[#FFFFFF]/40 bg-[#0A0A0A]/60 px-3.5 py-2 text-[9.5px] font-medium uppercase tracking-[0.1em] text-[#FFFFFF] backdrop-blur-sm"
                >
                  Browse Clubs
                </button>
              )}
            </div>

            {featuredProducts.length > 1 && (
              <div className="mt-4 flex items-center gap-1.5">
                {featuredProducts.map((item, idx) => (
                  <button
                    key={item.id}
                    type="button"
                    aria-label={`Slide ${idx + 1}`}
                    onClick={() => setActiveIndex(idx)}
                    className={`h-1 transition-all duration-300 ${
                      idx === activeIndex ? 'w-6 bg-[#FFFFFF]' : 'w-2 bg-[#FFFFFF]/35'
                    }`}
                  />
                ))}
              </div>
            )}
          </div>

          {/* Continuous Bottom Auto-Swipe Progress Bar */}
          {featuredProducts.length > 1 && (
            <div className="absolute inset-x-0 bottom-0 z-20 h-[2px] bg-[#FFFFFF]/20">
              <div key={activeIndex} className="sf-slide-progress h-full w-full bg-[#FFFFFF]" />
            </div>
          )}
        </div>
      </div>

      {/* DESKTOP SPLIT STAGE */}
      <div className="mx-auto hidden max-w-7xl lg:grid lg:grid-cols-12">
        {/* Left Dark Stage (#0A0A0A) with 3D Rotating Monochrome Prism */}
        <div className="sf-stage-grid relative flex flex-col justify-between overflow-hidden bg-[#0A0A0A] px-14 py-16 text-[#FFFFFF] lg:col-span-7 lg:min-h-[600px]">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-[#FFFFFF]/[0.05] blur-3xl"
          />

          <div className="relative z-10 flex flex-wrap items-center justify-between gap-4 border-b border-[#FFFFFF]/15 pb-4">
            <div className="flex items-center gap-3">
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

          <div className="relative z-10 my-12 grid grid-cols-12 items-center gap-10">
            <div className="col-span-8">
              <h1 className="text-[44px] font-semibold uppercase leading-[1.05] tracking-[-0.02em] text-[#FFFFFF]">
                CAMPUS
                <br />
                CLUBS{' '}
                <span className="font-serif font-normal italic lowercase tracking-normal text-[#FFFFFF]/85">
                  edition
                </span>
              </h1>
              <p className="mt-4 max-w-md text-[15px] leading-relaxed text-[#FFFFFF]/75">
                An editorial marketplace connecting campus artists, makers, and student clubs
                directly with the campus community. Discover limited student-built pieces and
                reserve them for campus pickup or tracked courier delivery.
              </p>
            </div>

            <div className="col-span-4 flex items-center justify-center py-4">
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

        {/* Right Showcase Panel (#F7F7F7): Live Auto-Swiping + Drag-Swipeable Spotlight */}
        <div
          className="col-span-5 flex flex-col justify-between border-l border-[#0A0A0A]/[0.12] bg-[#F7F7F7] p-12"
          onMouseEnter={() => setIsPaused(true)}
          onMouseLeave={() => {
            setIsPaused(false);
            endSwipe();
          }}
        >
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
              <div
                className="relative mx-auto aspect-[4/5] w-full max-w-[320px] cursor-grab select-none overflow-hidden border border-[#0A0A0A]/[0.12] bg-[#FFFFFF] active:cursor-grabbing"
                onPointerDown={(e) => {
                  if (e.pointerType !== 'touch') beginSwipe(e.clientX, e.clientY);
                }}
                onPointerMove={(e) => {
                  if (e.pointerType !== 'touch') moveSwipe(e.clientX, e.clientY);
                }}
                onPointerUp={endSwipe}
                onPointerCancel={endSwipe}
                onTouchStart={(e) => beginSwipe(e.touches[0].clientX, e.touches[0].clientY)}
                onTouchMove={(e) => moveSwipe(e.touches[0].clientX, e.touches[0].clientY)}
                onTouchEnd={endSwipe}
              >
                <div
                  className={`flex h-full w-full ${
                    isDragging ? 'transition-none' : 'transition-transform duration-700 ease-out'
                  }`}
                  style={{ transform: trackTransform }}
                >
                  {featuredProducts.map((product) => {
                    const imgs = getProductImages(product);
                    const cover = imgs[0] ?? '';
                    const isBroken = Boolean(brokenImages[product.id]);

                    return (
                      <button
                        key={product.id}
                        type="button"
                        onClick={() => {
                          if (gestureRef.current.didSwipe) return;
                          onInspectProduct(product);
                        }}
                        className="group relative h-full w-full shrink-0 overflow-hidden text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0A0A0A]"
                      >
                        {cover && !isBroken ? (
                          <img
                            src={cover}
                            alt={product.title}
                            draggable={false}
                            referrerPolicy="no-referrer"
                            onError={(e) => handleSpotlightError(product.id, e)}
                            className="sf-kenburns h-full w-full object-cover"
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
                    );
                  })}
                </div>

                {featuredProducts.length > 1 && (
                  <div className="absolute inset-x-0 bottom-0 h-[2px] bg-[#0A0A0A]/15">
                    <div key={activeIndex} className="sf-slide-progress h-full w-full bg-[#0A0A0A]" />
                  </div>
                )}
              </div>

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
                  <div className="shrink-0 text-right">
                    <div className="flex items-baseline justify-end gap-2">
                      {activeDiscount?.hasDiscount && (
                        <span className="text-xs text-[#737373] line-through tabular-nums">
                          {formatCurrency(activeDiscount.originalPrice)}
                        </span>
                      )}
                      <p className="text-sm font-semibold text-[#0A0A0A] tabular-nums">
                        {formatCurrency(activeProduct.price)}
                      </p>
                    </div>
                    {activeDiscount?.hasDiscount && (
                      <span className="mt-1 inline-block bg-[#0A0A0A] px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-[0.08em] text-[#FFFFFF] tabular-nums">
                        {activeDiscount.discountPercent}% OFF · Save {formatCurrency(activeDiscount.savingsAmount)}
                      </span>
                    )}
                  </div>
                </div>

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
            <div className="my-6 flex flex-1 flex-col justify-between border border-[#0A0A0A]/[0.12] bg-[#FFFFFF] p-7">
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
