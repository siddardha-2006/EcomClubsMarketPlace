import React, { useState } from 'react';
import { NavLink } from 'react-router-dom';
import { Building2, ClipboardList, FolderTree, LayoutDashboard, Package, Palette, ShoppingBag, Users, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { handleDriveImageError } from '../../utils/driveImage';

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
}

interface NavItem {
  to: string;
  label: string;
  icon: React.ReactNode;
  end?: boolean;
}

export const Sidebar: React.FC<SidebarProps> = ({ isOpen, onClose }) => {
  const { isSuperAdmin, user, theme } = useAuth();
  const [logoBroken, setLogoBroken] = useState(false);

  const navItems: NavItem[] = isSuperAdmin
    ? [
        { to: '/super-admin', label: 'Overview', icon: <LayoutDashboard className="h-4 w-4" />, end: true },
        { to: '/super-admin/clubs', label: 'Manage Clubs', icon: <Building2 className="h-4 w-4" /> },
        { to: '/super-admin/users', label: 'Users', icon: <Users className="h-4 w-4" /> },
        { to: '/super-admin/categories', label: 'Categories', icon: <FolderTree className="h-4 w-4" /> },
        { to: '/super-admin/products', label: 'All Products', icon: <Package className="h-4 w-4" /> },
      ]
    : [
        { to: '/club-admin', label: 'Club Inventory', icon: <ShoppingBag className="h-4 w-4" />, end: true },
        { to: '/club-admin/artists', label: 'Club Artists', icon: <Palette className="h-4 w-4" /> },
        { to: '/club-admin/orders', label: 'Club Orders', icon: <ClipboardList className="h-4 w-4" /> },
      ];

  const showClubLogo = !isSuperAdmin && Boolean(user?.club_logo_url) && !logoBroken;

  return (
    <>
      {/* Mobile backdrop */}
      {isOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/40 lg:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col bg-maroon text-white transition-transform duration-200 lg:static lg:translate-x-0 ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-white/15 px-5">
          <div className="flex items-center gap-2.5">
            {showClubLogo ? (
              <img
                src={user?.club_logo_url ?? ''}
                alt={user?.club_name ?? 'Club Logo'}
                referrerPolicy="no-referrer"
                onError={(e) => {
                  const img = e.currentTarget;
                  if (img.dataset.driveFallbackTried === '1' || !img.src.includes('drive.google.com')) {
                    setLogoBroken(true);
                    return;
                  }
                  handleDriveImageError(e);
                }}
                className="h-8 w-8 shrink-0 rounded-md border border-white/25 bg-white object-cover"
              />
            ) : (
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-white text-maroon font-bold text-sm">
                {isSuperAdmin ? 'CC' : theme.monogram}
              </div>
            )}
            <div className="leading-tight">
              <p className="text-sm font-semibold tracking-wide">Campus Clubs</p>
              <p className="text-[11px] text-white/75 truncate max-w-[140px]">
                {isSuperAdmin ? 'Super Admin Portal' : user?.club_name ?? 'Club Portal'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1 text-white/80 hover:bg-maroon-deep hover:text-white lg:hidden"
            aria-label="Close sidebar"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 px-3 py-4">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={onClose}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg px-3.5 py-2.5 text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-maroon-deep text-white shadow-sm ring-1 ring-white/25'
                    : 'text-white/85 hover:bg-maroon-deep hover:text-white'
                }`
              }
            >
              {item.icon}
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="border-t border-white/15 px-5 py-4 text-xs text-white/75">
          <p className="font-medium text-white/95">Phase 1 Admin Suite</p>
          <p className="mt-0.5">Google Drive Images · Zero Storage Cost</p>
        </div>
      </aside>
    </>
  );
};
