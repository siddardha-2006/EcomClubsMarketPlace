import React, { useEffect, useState } from 'react';
import { User as UserIcon } from 'lucide-react';
import type { User } from '../../types/models';
import { handleDriveImageError } from '../../utils/driveImage';

interface StorefrontHeaderProps {
  onLogoClick: () => void;
  onOrdersClick: () => void;
  onAccountClick: () => void;
  customerUser: User | null;
  ordersCount: number;
  totalCatalogCount: number;
  loading: boolean;
}

export const StorefrontHeader: React.FC<StorefrontHeaderProps> = ({
  onLogoClick,
  onOrdersClick,
  onAccountClick,
  customerUser,
  ordersCount,
  totalCatalogCount,
  loading,
}) => {
  const [avatarBroken, setAvatarBroken] = useState(false);

  useEffect(() => {
    setAvatarBroken(false);
  }, [customerUser?.avatar_url]);

  return (
    <header className="sticky top-0 z-30 border-b border-[#0A0A0A]/[0.12] bg-[#FFFFFF]/95 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <button
          type="button"
          onClick={onLogoClick}
          className="group flex items-baseline gap-2.5 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0A0A0A]"
        >
          <span className="text-xs font-bold uppercase tracking-[0.18em] text-[#0A0A0A] sm:text-sm">
            CAMPUS CLUBS
          </span>
          <span className="hidden font-serif text-sm italic text-[#525252] sm:inline">
            Student Makers Archive
          </span>
        </button>

        <div className="flex items-center gap-2.5 sm:gap-4">
          <span className="hidden text-[11px] uppercase tracking-[0.08em] text-[#737373] tabular-nums md:inline">
            {loading ? 'Syncing catalog…' : `${totalCatalogCount} published`}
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
            onClick={onAccountClick}
            className="inline-flex items-center gap-2 border border-[#0A0A0A]/[0.16] bg-[#FFFFFF] px-3 py-1.5 text-[11px] font-medium uppercase tracking-[0.08em] text-[#0A0A0A] transition-colors hover:border-[#0A0A0A] hover:bg-[#0A0A0A] hover:text-[#FFFFFF] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0A0A0A]"
          >
            {customerUser?.avatar_url && !avatarBroken ? (
              <img
                src={customerUser.avatar_url}
                alt={customerUser.full_name}
                referrerPolicy="no-referrer"
                onError={(e) => {
                  const img = e.currentTarget;
                  if (
                    img.dataset.driveFallbackTried === '1' ||
                    !img.src.includes('drive.google.com')
                  ) {
                    setAvatarBroken(true);
                    return;
                  }
                  handleDriveImageError(e);
                }}
                className="h-4 w-4 rounded-full object-cover"
              />
            ) : (
              <UserIcon className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span className="max-w-[120px] truncate">
              {customerUser ? customerUser.full_name.split(' ')[0] : 'Sign In'}
            </span>
          </button>
        </div>
      </div>
    </header>
  );
};
