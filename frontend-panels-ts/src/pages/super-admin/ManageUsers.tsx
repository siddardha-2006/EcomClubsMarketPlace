import React, { useCallback, useEffect, useState } from 'react';
import { Power, Search, ShieldCheck, Store, User as UserIcon, Users } from 'lucide-react';
import { fetchAdminUsers, toggleAdminUserStatus } from '../../api/apiClient';
import { Loader3D } from '../../components/common/Loader3D';
import { AdminShell } from '../../components/layout/AdminShell';
import { useAuth } from '../../context/AuthContext';
import type { AdminUserRecord, UserRole, UsersListResponseData } from '../../types/models';
import { handleDriveImageError } from '../../utils/driveImage';

const ROLE_LABELS: Record<UserRole, string> = {
  customer: 'Student Member',
  club_admin: 'Club Admin',
  super_admin: 'Super Admin',
};

const ROLE_BADGE: Record<UserRole, string> = {
  customer: 'border-border-gray bg-surface text-charcoal',
  club_admin: 'border-maroon/25 bg-maroon-tint text-maroon',
  super_admin: 'border-maroon bg-maroon text-white',
};

export const ManageUsers: React.FC = () => {
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState<AdminUserRecord[]>([]);
  const [stats, setStats] = useState<UsersListResponseData['stats'] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [roleFilter, setRoleFilter] = useState<string>('');
  const [search, setSearch] = useState<string>('');
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchAdminUsers({ role: roleFilter || undefined, search });
      setUsers(data.users);
      setStats(data.stats);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load users.');
    } finally {
      setLoading(false);
    }
  }, [roleFilter, search]);

  useEffect(() => {
    if (!search.trim()) {
      void loadUsers();
      return;
    }
    const timer = window.setTimeout(() => {
      void loadUsers();
    }, 200);
    return () => window.clearTimeout(timer);
  }, [loadUsers, search]);

  const handleToggleStatus = async (target: AdminUserRecord) => {
    setTogglingId(target.id);
    setError(null);
    try {
      const res = await toggleAdminUserStatus(target.id, !target.is_active);
      setUsers((prev) =>
        prev.map((u) => (u.id === target.id ? { ...u, is_active: res.user.is_active } : u))
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update user status.');
    } finally {
      setTogglingId(null);
    }
  };

  return (
    <AdminShell
      title="Platform Users"
      subtitle="View student members, club coordinators, and administrator accounts"
    >
      <div className="space-y-5">
        {error && (
          <div className="rounded-xl border border-maroon/25 bg-maroon-tint px-4 py-3 text-sm text-maroon">
            {error}
          </div>
        )}

        {/* User KPIs */}
        <div className="scene-3d grid grid-cols-2 gap-4 lg:grid-cols-4">
          <div className="card-3d rounded-xl border border-border-gray bg-white p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wide text-muted-slate">
                Total Users
              </span>
              <Users className="h-4 w-4 text-maroon" />
            </div>
            <p className="mt-2 text-2xl font-bold text-charcoal">{stats?.total_users ?? 0}</p>
          </div>
          <div className="card-3d rounded-xl border border-border-gray bg-white p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wide text-muted-slate">
                Student Members
              </span>
              <UserIcon className="h-4 w-4 text-maroon" />
            </div>
            <p className="mt-2 text-2xl font-bold text-charcoal">{stats?.customers ?? 0}</p>
          </div>
          <div className="card-3d rounded-xl border border-border-gray bg-white p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wide text-muted-slate">
                Club Admins
              </span>
              <Store className="h-4 w-4 text-maroon" />
            </div>
            <p className="mt-2 text-2xl font-bold text-charcoal">{stats?.club_admins ?? 0}</p>
          </div>
          <div className="card-3d rounded-xl border border-border-gray bg-white p-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wide text-muted-slate">
                Active Accounts
              </span>
              <ShieldCheck className="h-4 w-4 text-maroon" />
            </div>
            <p className="mt-2 text-2xl font-bold text-charcoal">{stats?.active_users ?? 0}</p>
          </div>
        </div>

        {/* Filter Bar */}
        <div className="flex flex-col gap-3 rounded-xl border border-border-gray bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-slate" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, email, or club…"
              className="w-full rounded-lg border border-border-gray bg-white py-2 pl-9 pr-3 text-sm text-charcoal focus:border-maroon focus:outline-none focus:ring-2 focus:ring-maroon/20"
            />
          </div>

          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="w-full rounded-lg border border-border-gray bg-white px-3 py-2 text-sm text-charcoal focus:border-maroon focus:outline-none focus:ring-2 focus:ring-maroon/20 sm:w-52"
          >
            <option value="">All Roles</option>
            <option value="customer">Student Members</option>
            <option value="club_admin">Club Admins</option>
            <option value="super_admin">Super Admins</option>
          </select>
        </div>

        {/* Users Table */}
        {loading ? (
          <div className="flex items-center justify-center rounded-xl border border-border-gray bg-white py-16 shadow-sm">
            <Loader3D size="md" label="Loading users…" />
          </div>
        ) : users.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-xl border border-border-gray bg-white py-16 px-4 text-center">
            <Users className="h-10 w-10 text-maroon/60" />
            <p className="mt-3 text-sm font-semibold text-charcoal">No matching users found</p>
            <p className="mt-1 text-xs text-muted-slate">
              Try adjusting your role filter or search query.
            </p>
          </div>
        ) : (
          <div className="overflow-hidden rounded-xl border border-border-gray bg-white shadow-sm">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-border-gray text-left text-sm">
                <thead className="bg-maroon text-white">
                  <tr>
                    <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider">User</th>
                    <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider">Role</th>
                    <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider">Club</th>
                    <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider">Status</th>
                    <th className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wider">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-gray bg-white">
                  {users.map((u) => {
                    const isSelf = currentUser?.user_id === u.id;
                    return (
                      <tr key={u.id} className="transition-colors hover:bg-maroon-tint/55">
                        <td className="px-4 py-3.5">
                          <div className="flex items-center gap-3">
                            {u.avatar_url ? (
                              <img
                                src={u.avatar_url}
                                alt={u.full_name}
                                referrerPolicy="no-referrer"
                                onError={handleDriveImageError}
                                className="h-9 w-9 shrink-0 rounded-full border border-border-gray object-cover bg-surface"
                              />
                            ) : (
                              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-maroon-tint text-xs font-bold text-maroon">
                                {u.full_name.slice(0, 2).toUpperCase()}
                              </div>
                            )}
                            <div className="min-w-0">
                              <p className="font-semibold text-charcoal truncate max-w-[240px]">
                                {u.full_name}
                              </p>
                              <p className="text-xs text-muted-slate truncate max-w-[240px]">
                                {u.email}
                              </p>
                              {u.phone && (
                                <p className="text-[11px] text-muted-slate/80 tabular-nums">
                                  {u.phone}
                                </p>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <span
                            className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${ROLE_BADGE[u.role]}`}
                          >
                            {ROLE_LABELS[u.role]}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 whitespace-nowrap text-xs text-charcoal">
                          {u.club_name ? (
                            <span className="rounded-md bg-maroon-tint px-2 py-1 font-medium text-maroon">
                              {u.club_name}
                            </span>
                          ) : (
                            <span className="text-muted-slate">—</span>
                          )}
                        </td>
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <span
                            className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                              u.is_active
                                ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                                : 'border-border-gray bg-gray-100 text-muted-slate'
                            }`}
                          >
                            {u.is_active ? 'Active' : 'Disabled'}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 text-right whitespace-nowrap">
                          <button
                            type="button"
                            disabled={isSelf || togglingId === u.id}
                            onClick={() => void handleToggleStatus(u)}
                            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors disabled:opacity-50 ${
                              u.is_active
                                ? 'border-border-gray bg-white text-charcoal hover:border-maroon/40 hover:bg-maroon-tint hover:text-maroon'
                                : 'border-maroon bg-maroon text-white hover:bg-maroon-deep'
                            }`}
                          >
                            <Power className="h-3.5 w-3.5" />
                            <span>
                              {isSelf
                                ? 'Current'
                                : togglingId === u.id
                                ? 'Updating…'
                                : u.is_active
                                ? 'Disable'
                                : 'Enable'}
                            </span>
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </AdminShell>
  );
};
