import React from 'react';
import type { PublicClub } from '../../types/models';
import { ClubSquareCard } from './ClubSquareCard';

interface ClubsViewProps {
  clubs: PublicClub[];
  loading: boolean;
  error: string | null;
  onSelectClub: (clubSlug: string) => void;
  onRetry: () => void;
}

export const ClubsView: React.FC<ClubsViewProps> = ({
  clubs,
  loading,
  error,
  onSelectClub,
  onRetry,
}) => {
  return (
    <section
      aria-label="Active Campus Clubs"
      className="sf-tab-enter mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8"
    >
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#0A0A0A]/[0.12] pb-5">
        <div>
          <span className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#737373]">
            Directory
          </span>
          <h1 className="mt-1 font-serif text-3xl font-medium text-[#0A0A0A] sm:text-4xl">
            Campus <span className="italic">Clubs</span>
          </h1>
        </div>

        <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#525252] tabular-nums">
          {loading ? 'Syncing…' : `${clubs.length} Active ${clubs.length === 1 ? 'Club' : 'Clubs'}`}
        </p>
      </div>

      {error ? (
        <div className="my-10 border border-[#0A0A0A]/[0.18] bg-[#F7F7F7] p-8 text-center">
          <p className="font-serif text-2xl text-[#0A0A0A]">Unable to load clubs</p>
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
        <div className="mt-8 grid grid-cols-2 gap-3.5 sm:gap-6">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div
              key={idx}
              className="aspect-square animate-pulse border border-[#0A0A0A]/[0.12] bg-[#F7F7F7] p-5"
            />
          ))}
        </div>
      ) : clubs.length === 0 ? (
        <div className="my-12 border border-[#0A0A0A]/[0.12] bg-[#F7F7F7] px-6 py-16 text-center">
          <h3 className="font-serif text-2xl text-[#0A0A0A]">No Active Clubs Found</h3>
          <p className="mt-2 text-xs text-[#525252]">
            Student clubs are currently preparing their collections. Please check back shortly.
          </p>
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-2 gap-3.5 sm:gap-6">
          {clubs.map((club, index) => (
            <ClubSquareCard
              key={club.id}
              club={club}
              index={index}
              onSelect={onSelectClub}
            />
          ))}
        </div>
      )}
    </section>
  );
};
