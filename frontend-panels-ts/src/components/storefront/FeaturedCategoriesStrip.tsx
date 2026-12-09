import React, { useEffect, useRef } from 'react';
import { ArrowRight } from 'lucide-react';
import type { PublicCategory } from '../../types/models';

interface FeaturedCategoriesStripProps {
  categories: PublicCategory[];
  categoryPreviewImages: Record<string, string>;
  onSelectCategory: (categorySlug: string) => void;
  onExploreAll: () => void;
}

export const FeaturedCategoriesStrip: React.FC<FeaturedCategoriesStripProps> = ({
  categories,
  categoryPreviewImages,
  onSelectCategory,
  onExploreAll,
}) => {
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const pausedRef = useRef(false);
  const resumeTimerRef = useRef<number | null>(null);
  const exactScrollRef = useRef(0);
  const dragStateRef = useRef<{
    active: boolean;
    startX: number;
    startScrollLeft: number;
    moved: boolean;
  }>({
    active: false,
    startX: 0,
    startScrollLeft: 0,
    moved: false,
  });

  const pauseTemporarily = (delayMs = 900) => {
    pausedRef.current = true;
    if (resumeTimerRef.current !== null) {
      window.clearTimeout(resumeTimerRef.current);
    }
    resumeTimerRef.current = window.setTimeout(() => {
      if (scrollerRef.current) {
        exactScrollRef.current = scrollerRef.current.scrollLeft;
      }
      pausedRef.current = false;
    }, delayMs);
  };

  useEffect(() => {
    if (categories.length === 0) return;

    let rafId = 0;
    let lastTs = performance.now();

    const step = (now: number) => {
      const dt = Math.min(48, Math.max(0, now - lastTs));
      lastTs = now;

      const el = scrollerRef.current;
      if (el && !pausedRef.current) {
        const halfWidth = el.scrollWidth / 2;
        if (halfWidth > el.clientWidth * 0.25) {
          exactScrollRef.current += 0.045 * dt;
          if (exactScrollRef.current >= halfWidth) {
            exactScrollRef.current -= halfWidth;
          }
          el.scrollLeft = exactScrollRef.current;
        }
      }

      rafId = window.requestAnimationFrame(step);
    };

    rafId = window.requestAnimationFrame(step);

    return () => {
      window.cancelAnimationFrame(rafId);
      if (resumeTimerRef.current !== null) {
        window.clearTimeout(resumeTimerRef.current);
      }
    };
  }, [categories.length]);

  const handleScroll = () => {
    const el = scrollerRef.current;
    if (!el) return;
    const halfWidth = el.scrollWidth / 2;
    if (halfWidth <= 0) return;

    // Seamless infinite wrap when user manually swipes past seam
    if (el.scrollLeft >= halfWidth) {
      el.scrollLeft -= halfWidth;
    }

    if (pausedRef.current) {
      exactScrollRef.current = el.scrollLeft;
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'touch') return; // Touch uses native inertial scrolling cleanly
    const el = scrollerRef.current;
    if (!el) return;
    pausedRef.current = true;
    dragStateRef.current = {
      active: true,
      startX: e.clientX,
      startScrollLeft: el.scrollLeft,
      moved: false,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const state = dragStateRef.current;
    const el = scrollerRef.current;
    if (!state.active || !el) return;
    const dx = e.clientX - state.startX;
    if (Math.abs(dx) > 6) {
      state.moved = true;
    }
    el.scrollLeft = state.startScrollLeft - dx;
    exactScrollRef.current = el.scrollLeft;
  };

  const handlePointerUpOrLeave = () => {
    if (!dragStateRef.current.active) return;
    dragStateRef.current.active = false;
    pauseTemporarily(700);
    window.setTimeout(() => {
      dragStateRef.current.moved = false;
    }, 50);
  };

  return (
    <section
      aria-label="Featured Categories"
      className="border-b border-[#0A0A0A]/[0.12] bg-[#FFFFFF]"
    >
      <div className="mx-auto max-w-7xl px-4 py-9 sm:px-6 sm:py-12 lg:px-8">
        <div className="flex items-end justify-between gap-4 pb-5">
          <div>
            <span className="text-[10px] font-medium uppercase tracking-[0.1em] text-[#737373]">
              Disciplines
            </span>
            <h2 className="mt-1 font-serif text-2xl font-medium text-[#0A0A0A]">
              Featured <span className="italic">Categories</span>
            </h2>
          </div>
          <button
            type="button"
            onClick={onExploreAll}
            className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-[0.1em] text-[#0A0A0A] underline underline-offset-4 hover:text-[#525252] sm:text-[11px]"
          >
            <span>View All</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>

        {/* Continuous auto-scrolling & swipeable container */}
        <div
          ref={scrollerRef}
          onScroll={handleScroll}
          onTouchStart={() => {
            if (resumeTimerRef.current !== null) window.clearTimeout(resumeTimerRef.current);
            pausedRef.current = true;
          }}
          onTouchEnd={() => pauseTemporarily(850)}
          onTouchCancel={() => pauseTemporarily(850)}
          onMouseEnter={() => {
            pausedRef.current = true;
          }}
          onMouseLeave={() => {
            handlePointerUpOrLeave();
            pauseTemporarily(300);
          }}
          onWheel={() => pauseTemporarily(900)}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUpOrLeave}
          onPointerCancel={handlePointerUpOrLeave}
          className="sf-no-scrollbar -mx-4 flex cursor-grab select-none overflow-x-auto active:cursor-grabbing sm:mx-0"
        >
          {[0, 1].map((copyIdx) => (
            <div
              key={copyIdx}
              aria-hidden={copyIdx === 1}
              className="flex shrink-0 gap-3 pr-3 sm:gap-4 sm:pr-4"
            >
              {categories.map((cat, idx) => {
                const previewImg = categoryPreviewImages[cat.slug];
                return (
                  <button
                    key={`${copyIdx}-${cat.id}`}
                    type="button"
                    tabIndex={copyIdx === 1 ? -1 : undefined}
                    onClick={() => {
                      if (dragStateRef.current.moved) return;
                      onSelectCategory(cat.slug);
                    }}
                    className="group flex w-[126px] shrink-0 flex-col justify-between border border-[#0A0A0A]/[0.12] bg-[#F7F7F7]/70 text-left transition-colors hover:border-[#0A0A0A] hover:bg-[#FFFFFF] sm:w-[172px]"
                  >
                    <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#F7F7F7]">
                      {previewImg ? (
                        <img
                          src={previewImg}
                          alt={copyIdx === 0 ? cat.name : ''}
                          loading="lazy"
                          draggable={false}
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center font-serif text-2xl italic text-[#737373]">
                          {String(idx + 1).padStart(2, '0')}
                        </div>
                      )}
                      <span className="absolute right-2 top-2 border border-[#0A0A0A]/15 bg-[#FFFFFF]/90 px-1.5 py-0.5 text-[9px] font-medium tabular-nums text-[#0A0A0A]">
                        {cat.published_count}
                      </span>
                    </div>
                    <div className="p-2.5 sm:p-3">
                      <p className="line-clamp-1 text-[10px] font-semibold uppercase tracking-[0.06em] text-[#0A0A0A] sm:text-[11px]">
                        {cat.name}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
