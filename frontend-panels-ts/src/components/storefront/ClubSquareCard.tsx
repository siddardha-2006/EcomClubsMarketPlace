import React, { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import type { PublicClub } from '../../types/models';
import { handleDriveImageError } from '../../utils/driveImage';

interface ClubSquareCardProps {
  club: PublicClub;
  index: number;
  onSelect: (clubSlug: string) => void;
}

function getClubMonogram(name: string): string {
  const words = name
    .replace(/&/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length >= 2) {
    return `${words[0][0]}${words[1][0]}`.toUpperCase();
  }
  return name.slice(0, 2).toUpperCase() || 'CL';
}

export const ClubSquareCard: React.FC<ClubSquareCardProps> = ({
  club,
  index,
  onSelect,
}) => {
  const [logoBroken, setLogoBroken] = useState(false);
  const showLogo = Boolean(club.logo_url) && !logoBroken;
  const monogram = getClubMonogram(club.name);

  return (
    <button
      type="button"
      onClick={() => onSelect(club.slug)}
      className="group flex aspect-square w-full flex-col justify-between border border-[#0A0A0A]/[0.12] bg-[#FFFFFF] p-3.5 text-left transition-all duration-200 hover:border-[#0A0A0A] hover:bg-[#F7F7F7] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0A0A0A] sm:p-6"
    >
      {/* Top index & listing count */}
      <div className="flex w-full items-center justify-between text-[10px] font-medium uppercase tracking-[0.08em] text-[#737373]">
        <span className="font-serif text-sm italic text-[#525252] tabular-nums sm:text-base">
          {String(index + 1).padStart(2, '0')}
        </span>
        <span className="tabular-nums">
          {club.published_count}
          <span className="hidden sm:inline">
            {' '}
            {club.published_count === 1 ? 'Piece' : 'Pieces'}
          </span>
        </span>
      </div>

      {/* Center Prominent Club Logo */}
      <div className="flex flex-1 items-center justify-center py-2 sm:py-4">
        {showLogo ? (
          <div className="h-16 w-16 overflow-hidden rounded-full border border-[#0A0A0A]/15 bg-[#F7F7F7] transition-transform duration-300 group-hover:scale-105 sm:h-24 sm:w-24 md:h-28 md:w-28">
            <img
              src={club.logo_url ?? ''}
              alt={`${club.name} logo`}
              loading="lazy"
              referrerPolicy="no-referrer"
              onError={(e) => {
                const img = e.currentTarget;
                if (img.dataset.driveFallbackTried === '1' || !img.src.includes('drive.google.com')) {
                  setLogoBroken(true);
                  return;
                }
                handleDriveImageError(e);
              }}
              className="h-full w-full object-cover"
            />
          </div>
        ) : (
          <div className="flex h-16 w-16 items-center justify-center rounded-full border border-[#0A0A0A]/20 bg-[#F7F7F7] font-serif text-xl italic text-[#0A0A0A] transition-colors duration-200 group-hover:border-[#0A0A0A] group-hover:bg-[#0A0A0A] group-hover:text-[#FFFFFF] sm:h-24 sm:w-24 sm:text-3xl md:h-28 md:w-28">
            {monogram}
          </div>
        )}
      </div>

      {/* Bottom Club Name & Browse Trigger */}
      <div className="w-full border-t border-[#0A0A0A]/[0.08] pt-2.5 sm:pt-3.5">
        <h3 className="truncate font-serif text-base font-medium leading-tight text-[#0A0A0A] sm:text-xl md:text-2xl">
          {club.name}
        </h3>
        {club.description?.trim() && (
          <p className="mt-1 hidden truncate text-xs text-[#525252] sm:block">
            {club.description}
          </p>
        )}
        <div className="mt-1.5 flex items-center justify-between text-[10px] font-semibold uppercase tracking-[0.08em] text-[#0A0A0A] sm:mt-2.5">
          <span>Explore</span>
          <ArrowRight
            className="h-3 w-3 transition-transform duration-200 group-hover:translate-x-1 sm:h-3.5 sm:w-3.5"
            aria-hidden="true"
          />
        </div>
      </div>
    </button>
  );
};
