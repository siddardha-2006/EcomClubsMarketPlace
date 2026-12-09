import React, { useEffect, useState } from 'react';
import { ClipboardList, Compass, Grid2X2, Home, User as UserIcon } from 'lucide-react';
import type { User } from '../../types/models';
import { handleDriveImageError } from '../../utils/driveImage';
import type { StorefrontTab } from './types';

interface BottomTabNavProps {
  activeTab: StorefrontTab;
  onSelectTab: (tab: StorefrontTab) => void;
  ordersCount: number;
  customerUser?: User | null;
}

const TABS: Array<{
  id: StorefrontTab;
  label: string;
  icon: React.FC<{ className?: string }>;
}> = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'catalog', label: 'Catalog', icon: Grid2X2 },
  { id: 'clubs', label: 'Clubs', icon: Compass },
  { id: 'orders', label: 'My Orders', icon: ClipboardList },
  { id: 'account', label: 'Profile', icon: UserIcon },
];

export const BottomTabNav: React.FC<BottomTabNavProps> = ({
  activeTab,
  onSelectTab,
  ordersCount,
  customerUser,
}) => {
  const [avatarBroken, setAvatarBroken] = useState(false);

  useEffect(() => {
    setAvatarBroken(false);
  }, [customerUser?.avatar_url]);

  return (
    <nav
      aria-label="Storefront navigation"
      className="sf-bottom-nav pointer-events-none fixed z-40 flex justify-center md:px-4"
    >
      <div className="pointer-events-auto pb-safe w-full border-t border-[#0A0A0A]/[0.12] bg-[#FFFFFF]/95 backdrop-blur-xl md:w-auto md:min-w-[540px] md:border md:border-[#0A0A0A]/[0.14] md:pb-1.5 md:shadow-[0_14px_38px_-12px_rgba(10,10,10,0.22)]">
        <div className="grid grid-cols-5 gap-1 px-1.5 py-1 md:py-0">
          {TABS.map(({ id, label, icon: Icon }) => {
            const isActive = activeTab === id;
            const badgeCount = id === 'orders' ? ordersCount : 0;
            const showAvatar =
              id === 'account' && Boolean(customerUser?.avatar_url) && !avatarBroken;

            return (
              <button
                key={id}
                type="button"
                onClick={() => onSelectTab(id)}
                aria-current={isActive ? 'page' : undefined}
                aria-label={id === 'account' ? 'Profile' : label}
                className={`relative flex flex-col items-center justify-center gap-0.5 px-1 py-1.5 text-[9px] font-medium uppercase tracking-[0.05em] transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0A0A0A] md:flex-row md:gap-2 md:px-3.5 md:py-2.5 md:text-[11px] ${
                  isActive
                    ? 'bg-[#0A0A0A] text-[#FFFFFF]'
                    : 'bg-transparent text-[#525252] hover:bg-[#F7F7F7] hover:text-[#0A0A0A]'
                }`}
              >
                <span className="relative inline-flex items-center justify-center">
                  {showAvatar ? (
                    <img
                      src={customerUser?.avatar_url ?? ''}
                      alt={customerUser?.full_name ?? 'Profile'}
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
                      className={`h-3.5 w-3.5 rounded-full object-cover ring-1 md:h-4 md:w-4 ${
                        isActive ? 'ring-[#FFFFFF]' : 'ring-[#0A0A0A]/25'
                      }`}
                    />
                  ) : (
                    <Icon className="h-3.5 w-3.5 md:h-4 md:w-4" aria-hidden="true" />
                  )}
                  {badgeCount > 0 && (
                    <span
                      className={`absolute -right-2.5 -top-1.5 inline-flex h-4 min-w-[16px] items-center justify-center px-1 text-[9px] font-semibold tabular-nums md:static md:ml-0.5 ${
                        isActive
                          ? 'bg-[#FFFFFF] text-[#0A0A0A]'
                          : 'bg-[#0A0A0A] text-[#FFFFFF]'
                      }`}
                    >
                      {badgeCount > 99 ? '99+' : badgeCount}
                    </span>
                  )}
                </span>
                <span className="whitespace-nowrap">{label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </nav>
  );
};
