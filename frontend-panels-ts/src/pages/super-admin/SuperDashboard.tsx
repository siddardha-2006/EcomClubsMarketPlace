import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, ArrowRight, Building2, CheckCircle2, Package, Plus, Users } from 'lucide-react';
import { fetchClubsAndStats } from '../../api/apiClient';
import { Loader3D } from '../../components/common/Loader3D';
import { AdminShell } from '../../components/layout/AdminShell';
import type { Club, DashboardStats } from '../../types/models';
import { handleDriveImageError } from '../../utils/driveImage';

export const SuperDashboard: React.FC = () => {
  const [clubs, setClubs] = useState<Club[]>([]);
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadOverview = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchClubsAndStats();
      setClubs(data.clubs);
      setStats(data.stats);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load dashboard overview.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadOverview();
  }, []);

  const statCards = [
    {
      label: 'Total Clubs',
      value: stats?.total_clubs ?? 0,
      helper: `${stats?.active_clubs ?? 0} active on platform`,
      icon: <Building2 className="h-5 w-5 text-maroon" />,
    },
    {
      label: 'Registered Users',
      value: stats?.total_users ?? 0,
      helper: `${stats?.customer_users ?? 0} student members`,
      icon: <Users className="h-5 w-5 text-maroon" />,
    },
    {
      label: 'Published Listings',
      value: stats?.published_products ?? 0,
      helper: `${stats?.total_products ?? 0} total across clubs`,
      icon: <CheckCircle2 className="h-5 w-5 text-maroon" />,
    },
    {
      label: 'Low Stock Alerts',
      value: stats?.low_stock_products ?? 0,
      helper: 'Items with 5 or fewer units',
      icon: <AlertCircle className="h-5 w-5 text-maroon" />,
    },
  ];

  return (
    <AdminShell
      title="Super Admin Overview"
      subtitle="Monitor campus clubs, coordinator assignments, and catalog readiness"
    >
      <div className="space-y-6">
        {error && (
          <div className="flex items-center justify-between rounded-xl border border-maroon/25 bg-maroon-tint px-4 py-3 text-sm text-maroon">
            <span>{error}</span>
            <button
              type="button"
              onClick={() => void loadOverview()}
              className="rounded-md bg-maroon px-3 py-1 text-xs font-semibold text-white hover:bg-maroon-deep"
            >
              Retry
            </button>
          </div>
        )}

        {/* Quick Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="text-sm text-muted-slate">
            Platform summary across all registered student clubs.
          </div>
          <div className="flex items-center gap-2.5">
            <Link
              to="/super-admin/clubs"
              className="inline-flex items-center gap-1.5 rounded-lg bg-maroon px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-maroon-deep"
            >
              <Plus className="h-4 w-4" />
              Manage Clubs
            </Link>
            <Link
              to="/super-admin/users"
              className="inline-flex items-center gap-1.5 rounded-lg border border-border-gray bg-white px-4 py-2 text-xs font-semibold text-charcoal transition-colors hover:border-maroon/40 hover:bg-maroon-tint hover:text-maroon"
            >
              <Users className="h-3.5 w-3.5" />
              <span>View Users</span>
            </Link>
            <Link
              to="/super-admin/products"
              className="inline-flex items-center gap-1.5 rounded-lg border border-border-gray bg-white px-4 py-2 text-xs font-semibold text-charcoal transition-colors hover:border-maroon/40 hover:bg-maroon-tint hover:text-maroon"
            >
              <Package className="h-3.5 w-3.5" />
              <span>All Products</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>

        {/* KPI Grid with 3D Card Elevation */}
        <div className="scene-3d grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {statCards.map((card) => (
            <div
              key={card.label}
              className="card-3d rounded-xl border border-border-gray bg-white p-5"
            >
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-slate">
                  {card.label}
                </p>
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-maroon-tint">
                  {card.icon}
                </div>
              </div>
              <p className="mt-3 text-3xl font-bold text-charcoal">
                {loading ? '—' : card.value}
              </p>
              <p className="mt-1 text-xs text-muted-slate">{card.helper}</p>
            </div>
          ))}
        </div>

        {/* Club Performance Breakdown */}
        <div className="overflow-hidden rounded-xl border border-border-gray bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-border-gray px-5 py-4">
            <div>
              <h2 className="text-sm font-semibold text-charcoal">Clubs Breakdown</h2>
              <p className="text-xs text-muted-slate">
                Inventory volume, published listings, and low-stock flags per club
              </p>
            </div>
            <Link
              to="/super-admin/clubs"
              className="text-xs font-semibold text-maroon hover:text-maroon-deep"
            >
              View all clubs →
            </Link>
          </div>

          {loading ? (
            <div className="flex items-center justify-center py-14">
              <Loader3D size="md" label="Loading club metrics…" />
            </div>
          ) : clubs.length === 0 ? (
            <div className="py-12 text-center text-sm text-muted-slate">
              No clubs created yet. Visit Manage Clubs to add your first campus club.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-border-gray text-left text-sm">
                <thead className="bg-maroon text-white">
                  <tr>
                    <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider">Club</th>
                    <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider">Coordinator</th>
                    <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider">Products</th>
                    <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider">Published</th>
                    <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider">Low Stock</th>
                    <th className="px-4 py-3 text-xs font-semibold uppercase tracking-wider">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-gray bg-white">
                  {clubs.map((club) => (
                    <tr key={club.id} className="transition-colors hover:bg-maroon-tint/55">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          {club.logo_url ? (
                            <img
                              src={club.logo_url}
                              alt={club.name}
                              referrerPolicy="no-referrer"
                              onError={handleDriveImageError}
                              className="h-9 w-9 shrink-0 rounded-lg border border-border-gray object-cover bg-surface"
                            />
                          ) : (
                            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-maroon-tint text-xs font-bold text-maroon">
                              {club.name.slice(0, 2).toUpperCase()}
                            </div>
                          )}
                          <div>
                            <p className="font-semibold text-charcoal">{club.name}</p>
                            <p className="text-xs text-muted-slate">/{club.slug}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <p className="text-xs font-medium text-charcoal">
                          {club.coordinator_name ?? 'Unassigned'}
                        </p>
                        <p className="text-xs text-muted-slate">{club.coordinator_email ?? '—'}</p>
                      </td>
                      <td className="px-4 py-3 font-semibold text-charcoal">
                        {club.product_count ?? 0}
                      </td>
                      <td className="px-4 py-3 text-xs font-medium text-charcoal">
                        {club.published_count ?? 0}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`text-xs font-semibold ${
                            (club.low_stock_count ?? 0) > 0 ? 'text-maroon' : 'text-muted-slate'
                          }`}
                        >
                          {club.low_stock_count ?? 0}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                            club.is_active
                              ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                              : 'border-border-gray bg-gray-100 text-muted-slate'
                          }`}
                        >
                          {club.is_active ? 'Active' : 'Disabled'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </AdminShell>
  );
};
