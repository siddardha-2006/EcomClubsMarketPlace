import React from 'react';
import { LogOut, Menu, ShieldCheck, Store } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

interface TopHeaderProps {
  title: string;
  subtitle?: string;
  onMenuClick: () => void;
}

export const TopHeader: React.FC<TopHeaderProps> = ({ title, subtitle, onMenuClick }) => {
  const { user, isSuperAdmin, logout } = useAuth();

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-border-gray bg-white px-4 sm:px-6">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onMenuClick}
          className="rounded-md border border-border-gray p-2 text-charcoal hover:bg-maroon-tint hover:text-maroon lg:hidden"
          aria-label="Open navigation menu"
        >
          <Menu className="h-5 w-5" />
        </button>
        <div>
          <h1 className="text-base sm:text-lg font-semibold text-charcoal">{title}</h1>
          {subtitle && <p className="hidden sm:block text-xs text-muted-slate">{subtitle}</p>}
        </div>
      </div>

      <div className="flex items-center gap-3">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-maroon-tint px-3 py-1 text-xs font-semibold text-maroon border border-maroon/15">
          {isSuperAdmin ? (
            <>
              <ShieldCheck className="h-3.5 w-3.5" />
              Super Admin
            </>
          ) : (
            <>
              <Store className="h-3.5 w-3.5" />
              {user?.club_name ?? 'Club Admin'}
            </>
          )}
        </span>

        <div className="hidden md:block text-right">
          <p className="text-xs font-medium text-charcoal">{user?.full_name}</p>
          <p className="text-[11px] text-muted-slate">{user?.email}</p>
        </div>

        <button
          type="button"
          onClick={logout}
          className="inline-flex items-center gap-1.5 rounded-lg border border-border-gray bg-white px-3 py-1.5 text-xs font-medium text-charcoal transition-colors hover:border-maroon/40 hover:bg-maroon-tint hover:text-maroon"
        >
          <LogOut className="h-3.5 w-3.5" />
          <span>Logout</span>
        </button>
      </div>
    </header>
  );
};
