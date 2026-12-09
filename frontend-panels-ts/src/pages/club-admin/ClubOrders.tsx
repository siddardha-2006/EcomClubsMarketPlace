import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ClipboardList,
  ExternalLink,
  MapPin,
  Package,
  RefreshCw,
  Search,
  Star,
  Truck,
  X,
} from 'lucide-react';
import { fetchClubOrders, updateClubOrder } from '../../api/apiClient';
import { AdminShell } from '../../components/layout/AdminShell';
import { useAuth } from '../../context/AuthContext';
import type { Order, OrderDeliveryType, OrderStatus } from '../../types/models';
import { handleDriveImageError } from '../../utils/driveImage';

const STATUS_OPTIONS: { value: OrderStatus; label: string; inCampusLabel?: string }[] = [
  { value: 'placed', label: 'Placed' },
  { value: 'confirmed', label: 'Confirmed' },
  { value: 'preparing', label: 'Preparing' },
  {
    value: 'ready_for_pickup',
    label: 'Ready for Dispatch',
    inCampusLabel: 'Ready for Campus Pickup',
  },
  {
    value: 'shipped',
    label: 'Shipped (Requires Link)',
    inCampusLabel: 'Out for Campus Handover',
  },
  { value: 'completed', label: 'Delivered', inCampusLabel: 'Collected / Completed' },
  { value: 'cancelled', label: 'Cancelled' },
];

function getStatusBadgeClass(status: OrderStatus): string {
  switch (status) {
    case 'completed':
      return 'border-emerald-200 bg-emerald-50 text-emerald-800';
    case 'cancelled':
      return 'border-red-200 bg-red-50 text-red-700';
    case 'shipped':
    case 'ready_for_pickup':
      return 'border-blue-200 bg-blue-50 text-blue-800';
    case 'confirmed':
    case 'preparing':
      return 'border-amber-200 bg-amber-50 text-amber-800';
    default:
      return 'border-neutral-200 bg-neutral-100 text-neutral-700';
  }
}

function getStatusLabel(status: OrderStatus, deliveryType: OrderDeliveryType): string {
  const match = STATUS_OPTIONS.find((opt) => opt.value === status);
  if (!match) return status;
  if (deliveryType === 'in_campus' && match.inCampusLabel) {
    return match.inCampusLabel;
  }
  return status === 'shipped' ? 'Shipped' : match.label;
}

function formatPrice(amount: number): string {
  return `₹${Number(amount).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export const ClubOrders: React.FC = () => {
  const { user } = useAuth();

  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [statusFilter, setStatusFilter] = useState<OrderStatus | ''>('');
  const [deliveryFilter, setDeliveryFilter] = useState<OrderDeliveryType | ''>('');
  const [search, setSearch] = useState('');

  // Modal state for editing an order
  const [editingOrder, setEditingOrder] = useState<Order | null>(null);
  const [formStatus, setFormStatus] = useState<OrderStatus>('placed');
  const [formTrackingUrl, setFormTrackingUrl] = useState('');
  const [formCourierName, setFormCourierName] = useState('');
  const [formPickupNote, setFormPickupNote] = useState('');
  const [formClubNotes, setFormClubNotes] = useState('');
  const [formDeliveryCode, setFormDeliveryCode] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchClubOrders({
        status: statusFilter,
        delivery_type: deliveryFilter,
        search: search.trim() || undefined,
      });
      setOrders(res.orders ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load club orders.');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, deliveryFilter, search]);

  useEffect(() => {
    if (!search.trim()) {
      void loadOrders();
      return;
    }
    const timer = window.setTimeout(() => {
      void loadOrders();
    }, 280);
    return () => window.clearTimeout(timer);
  }, [search, loadOrders]);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 2600);
    return () => window.clearTimeout(t);
  }, [toast]);

  const stats = useMemo(() => {
    const active = orders.filter(
      (o) => o.status !== 'completed' && o.status !== 'cancelled'
    ).length;
    const inCampus = orders.filter((o) => o.delivery_type === 'in_campus').length;
    const outsideCampus = orders.filter((o) => o.delivery_type === 'outside_campus').length;
    const needsTrackingLink = orders.filter(
      (o) =>
        o.delivery_type === 'outside_campus' &&
        o.status !== 'completed' &&
        o.status !== 'cancelled' &&
        !o.delivery_tracking_url
    ).length;
    return { total: orders.length, active, inCampus, outsideCampus, needsTrackingLink };
  }, [orders]);

  const openEditor = (order: Order) => {
    setEditingOrder(order);
    setFormStatus(order.status);
    setFormTrackingUrl(order.delivery_tracking_url ?? '');
    setFormCourierName(order.courier_name ?? '');
    setFormPickupNote(order.campus_pickup_note ?? '');
    setFormClubNotes(order.club_notes ?? '');
    setFormDeliveryCode('');
    setSaveError(null);
  };

  const closeEditor = () => {
    if (saving) return;
    setEditingOrder(null);
    setSaveError(null);
  };

  const handleSaveOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingOrder) return;

    const trimmedTrackingUrl = formTrackingUrl.trim();
    if (
      editingOrder.delivery_type === 'outside_campus' &&
      formStatus === 'shipped' &&
      !trimmedTrackingUrl
    ) {
      setSaveError(
        'Please provide a valid courier delivery tracking URL before marking an outside-campus order as Shipped.'
      );
      return;
    }

    const trimmedDeliveryCode = formDeliveryCode.trim();
    const needsDeliveryCode =
      editingOrder.status !== 'completed' && formStatus === 'completed';

    if (needsDeliveryCode && !/^\d{6}$/.test(trimmedDeliveryCode)) {
      setSaveError(
        'Please enter the customer\'s 6-digit delivery code to mark this order as Delivered / Completed.'
      );
      return;
    }

    setSaving(true);
    setSaveError(null);
    try {
      const res = await updateClubOrder({
        id: editingOrder.id,
        status: formStatus,
        delivery_tracking_url:
          editingOrder.delivery_type === 'outside_campus'
            ? trimmedTrackingUrl || null
            : null,
        courier_name:
          editingOrder.delivery_type === 'outside_campus' ? formCourierName.trim() : '',
        campus_pickup_note:
          editingOrder.delivery_type === 'in_campus' ? formPickupNote.trim() : '',
        club_notes: formClubNotes.trim(),
        ...(needsDeliveryCode ? { delivery_code: trimmedDeliveryCode } : {}),
      });
      const updated = res.order;
      setOrders((prev) => prev.map((o) => (o.id === updated.id ? updated : o)));
      setEditingOrder(null);
      setToast(`Order ${updated.order_number} updated.`);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : 'Unable to update order.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <AdminShell
      title={`${user?.club_name ?? 'Club'} Orders`}
      subtitle="Manage incoming customer orders, update fulfillment progress, and publish courier tracking links for off-campus deliveries."
    >
      {toast && (
        <div className="mb-5 flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm font-medium text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{toast}</span>
        </div>
      )}

      {/* KPI Cards */}
      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-xl border border-neutral-200 bg-white p-4">
          <p className="text-xs font-medium text-neutral-500">Total Club Orders</p>
          <p className="mt-1 text-2xl font-bold text-neutral-900">{stats.total}</p>
        </div>
        <div className="rounded-xl border border-neutral-200 bg-white p-4">
          <p className="text-xs font-medium text-neutral-500">Active / In Progress</p>
          <p className="mt-1 text-2xl font-bold text-maroon">{stats.active}</p>
        </div>
        <div className="rounded-xl border border-neutral-200 bg-white p-4">
          <p className="text-xs font-medium text-neutral-500">In Campus / Outside</p>
          <p className="mt-1 text-2xl font-bold text-neutral-900">
            {stats.inCampus} <span className="text-sm font-normal text-neutral-400">/</span>{' '}
            {stats.outsideCampus}
          </p>
        </div>
        <div className="rounded-xl border border-neutral-200 bg-white p-4">
          <p className="text-xs font-medium text-neutral-500">Needs Tracking Link</p>
          <p className="mt-1 text-2xl font-bold text-amber-700">{stats.needsTrackingLink}</p>
        </div>
      </div>

      {/* Filters */}
      <div className="mb-6 flex flex-col gap-3 rounded-xl border border-neutral-200 bg-white p-4 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search order #, student name, email, or courier..."
            className="w-full rounded-lg border border-neutral-200 py-2 pl-9 pr-3 text-sm text-neutral-900 outline-none focus:border-maroon"
          />
        </div>

        <select
          value={deliveryFilter}
          onChange={(e) => setDeliveryFilter(e.target.value as OrderDeliveryType | '')}
          className="rounded-lg border border-neutral-200 bg-white px-3 py-2 text-sm text-neutral-800 outline-none focus:border-maroon"
        >
          <option value="">All Delivery Modes</option>
          <option value="in_campus">In Campus Pickup</option>
          <option value="outside_campus">Outside Campus Shipping</option>
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as OrderStatus | '')}
          className="rounded-lg border border-neutral-200 bg-white px-3 py-2 text-sm text-neutral-800 outline-none focus:border-maroon"
        >
          <option value="">All Statuses</option>
          {STATUS_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>

        <button
          type="button"
          onClick={() => void loadOrders()}
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 rounded-lg border border-neutral-200 bg-white px-3.5 py-2 text-xs font-semibold text-neutral-700 transition hover:bg-neutral-50 disabled:opacity-60"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh</span>
        </button>
      </div>

      {error && (
        <div className="mb-6 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Orders List */}
      {loading ? (
        <div className="space-y-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <div
              key={i}
              className="h-36 animate-pulse rounded-xl border border-neutral-200 bg-white p-5"
            />
          ))}
        </div>
      ) : orders.length === 0 ? (
        <div className="rounded-xl border border-neutral-200 bg-white px-6 py-14 text-center">
          <ClipboardList className="mx-auto h-9 w-9 text-neutral-300" />
          <h3 className="mt-3 text-base font-semibold text-neutral-900">No club orders found</h3>
          <p className="mt-1 text-sm text-neutral-500">
            Orders containing your club&apos;s products will appear here as soon as students place
            them.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((order) => {
            const isOutside = order.delivery_type === 'outside_campus';
            return (
              <div
                key={order.id}
                className="overflow-hidden rounded-xl border border-neutral-200 bg-white shadow-sm"
              >
                {/* Header */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-100 bg-neutral-50/70 px-5 py-3.5">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="font-mono text-sm font-bold text-neutral-900">
                      {order.order_number}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                        isOutside
                          ? 'border-maroon/25 bg-maroon-tint text-maroon'
                          : 'border-neutral-300 bg-white text-neutral-800'
                      }`}
                    >
                      {isOutside ? (
                        <>
                          <Truck className="h-3 w-3" /> Outside Campus
                        </>
                      ) : (
                        <>
                          <MapPin className="h-3 w-3" /> In Campus
                        </>
                      )}
                    </span>
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${getStatusBadgeClass(
                        order.status
                      )}`}
                    >
                      {getStatusLabel(order.status, order.delivery_type)}
                    </span>
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="text-sm font-bold text-neutral-900">
                      {formatPrice(order.total_amount)}
                    </span>
                    <button
                      type="button"
                      onClick={() => openEditor(order)}
                      className="rounded-lg bg-maroon px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-maroon-deep"
                    >
                      Manage Order
                    </button>
                  </div>
                </div>

                {/* Body */}
                <div className="grid gap-5 p-5 lg:grid-cols-12">
                  {/* Items */}
                  <div className="space-y-2.5 lg:col-span-7">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-neutral-400">
                      Items ({order.items.length})
                    </p>
                    <div className="space-y-2">
                      {order.items.map((item) => (
                        <div
                          key={item.id}
                          className="flex items-center gap-3 rounded-lg border border-neutral-100 bg-neutral-50/50 p-2.5"
                        >
                          <div className="h-11 w-11 shrink-0 overflow-hidden rounded border border-neutral-200 bg-white">
                            {item.thumbnail_url ? (
                              <img
                                src={item.thumbnail_url}
                                alt={item.product_title}
                                onError={handleDriveImageError}
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <div className="flex h-full w-full items-center justify-center text-neutral-300">
                                <Package className="h-4 w-4" />
                              </div>
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-medium text-neutral-900">
                              {item.product_title}
                            </p>
                            <p className="text-xs text-neutral-500">
                              Qty {item.quantity} × {formatPrice(item.unit_price)}
                            </p>
                            {item.artist_name && (
                              <p className="mt-1 text-xs font-semibold text-maroon">
                                Artist: {item.artist_name}
                              </p>
                            )}
                            {item.customization_note && (
                              <p className="mt-1 whitespace-pre-line rounded border border-neutral-200 bg-white px-2 py-1 text-xs text-neutral-700">
                                <span className="font-semibold">Customization:</span>{' '}
                                {item.customization_note}
                              </p>
                            )}
                            {item.reference_image_url && (
                              <div className="mt-1.5 flex items-center gap-2">
                                <img
                                  src={item.reference_image_url}
                                  alt="Customer reference"
                                  referrerPolicy="no-referrer"
                                  onError={handleDriveImageError}
                                  className="h-9 w-9 shrink-0 rounded border border-neutral-200 object-cover bg-white"
                                />
                                <a
                                  href={item.reference_image_url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 text-xs font-semibold text-maroon hover:underline"
                                >
                                  <span>Open Customer Reference Photo</span>
                                  <ExternalLink className="h-3 w-3" />
                                </a>
                              </div>
                            )}
                            {item.product_rating != null && (
                              <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[11px] font-semibold text-maroon">
                                <span className="inline-flex items-center gap-1">
                                  <Star className="h-3 w-3 fill-current" />
                                  Product: {item.product_rating}/5
                                </span>
                                {item.artist_rating != null && (
                                  <span className="inline-flex items-center gap-1">
                                    <Star className="h-3 w-3 fill-current" />
                                    Artist: {item.artist_rating}/5
                                  </span>
                                )}
                                {item.review_comment && (
                                  <span className="font-normal text-neutral-600">
                                    &ldquo;{item.review_comment}&rdquo;
                                  </span>
                                )}
                              </div>
                            )}
                          </div>
                          <span className="text-sm font-semibold text-neutral-800">
                            {formatPrice(item.quantity * item.unit_price)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Customer & Delivery Details */}
                  <div className="space-y-2.5 border-t border-neutral-100 pt-4 text-xs text-neutral-600 lg:col-span-5 lg:border-l lg:border-t-0 lg:pl-5 lg:pt-0">
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-neutral-400">
                        Customer
                      </p>
                      <p className="mt-1 text-sm font-semibold text-neutral-900">
                        {order.customer_name || 'Student Customer'}
                      </p>
                      {order.customer_email && <p>{order.customer_email}</p>}
                      {order.contact_phone && <p>Phone: {order.contact_phone}</p>}
                    </div>

                    {isOutside ? (
                      <div className="rounded-lg border border-neutral-200 bg-neutral-50 p-3">
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
                          Off-Campus Shipping
                        </p>
                        <p className="mt-1 whitespace-pre-line text-neutral-800">
                          {order.shipping_address || 'No shipping address provided'}
                        </p>
                        {order.delivery_tracking_url ? (
                          <div className="mt-2.5 flex flex-wrap items-center gap-2 border-t border-neutral-200 pt-2">
                            {order.courier_name && (
                              <span className="rounded border border-neutral-200 bg-white px-2 py-0.5 text-[11px] font-medium text-neutral-700">
                                {order.courier_name}
                              </span>
                            )}
                            <a
                              href={order.delivery_tracking_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 font-semibold text-maroon hover:underline"
                            >
                              <span>Open Tracking Link</span>
                              <ExternalLink className="h-3 w-3" />
                            </a>
                          </div>
                        ) : (
                          <p className="mt-2 font-medium text-amber-700">
                            No courier tracking link added yet.
                          </p>
                        )}
                      </div>
                    ) : (
                      <div className="rounded-lg border border-neutral-200 bg-neutral-50 p-3">
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
                          Campus Pickup Note
                        </p>
                        <p className="mt-1 text-neutral-800">
                          {order.campus_pickup_note || 'No pickup instructions added yet.'}
                        </p>
                      </div>
                    )}

                    {order.club_notes && (
                      <p className="text-neutral-700">
                        <span className="font-semibold">Club Note:</span> {order.club_notes}
                      </p>
                    )}

                    <p className="text-[11px] text-neutral-400">
                      Placed {new Date(order.created_at).toLocaleString()}
                    </p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Manage Order Modal */}
      {editingOrder && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Manage order ${editingOrder.order_number}`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
        >
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-4 border-b border-neutral-100 pb-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-maroon">
                  {editingOrder.delivery_type === 'outside_campus'
                    ? 'Outside Campus Delivery'
                    : 'In Campus Pickup'}
                </p>
                <h2 className="mt-0.5 text-lg font-bold text-neutral-900">
                  Manage {editingOrder.order_number}
                </h2>
              </div>
              <button
                type="button"
                onClick={closeEditor}
                className="rounded-lg p-1.5 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700"
                aria-label="Close modal"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveOrder} className="mt-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-neutral-600">
                  Order Status
                </label>
                <select
                  value={formStatus}
                  onChange={(e) => setFormStatus(e.target.value as OrderStatus)}
                  className="mt-1.5 w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-900 outline-none focus:border-maroon"
                >
                  {STATUS_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {editingOrder.delivery_type === 'in_campus' && opt.inCampusLabel
                        ? opt.inCampusLabel
                        : opt.label}
                    </option>
                  ))}
                </select>
              </div>

              {editingOrder.status !== 'completed' && formStatus === 'completed' && (
                <div className="rounded-xl border border-maroon/30 bg-maroon-tint/50 p-3.5">
                  <label className="block text-xs font-semibold uppercase tracking-wider text-maroon">
                    Customer 6-Digit Delivery Code *
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    required
                    value={formDeliveryCode}
                    onChange={(e) =>
                      setFormDeliveryCode(e.target.value.replace(/\D+/g, '').slice(0, 6))
                    }
                    placeholder="Enter 6-digit code (e.g. 482910)"
                    className="mt-1.5 w-full rounded-lg border border-maroon/30 bg-white px-3 py-2 font-mono text-base font-bold tracking-[0.22em] text-neutral-900 outline-none focus:border-maroon"
                  />
                  <p className="mt-1.5 text-xs text-neutral-600">
                    Ask the customer to read out the 6-digit delivery code from their{' '}
                    <strong>My Orders</strong> screen to confirm handover.
                  </p>
                </div>
              )}

              {editingOrder.delivery_type === 'outside_campus' ? (
                <>
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-neutral-600">
                      Delivery Tracking Link{' '}
                      {formStatus === 'shipped' && <span className="text-red-600">*</span>}
                    </label>
                    <input
                      type="url"
                      value={formTrackingUrl}
                      onChange={(e) => setFormTrackingUrl(e.target.value)}
                      placeholder="https://track.courier.com/..."
                      required={formStatus === 'shipped'}
                      className="mt-1.5 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm text-neutral-900 outline-none focus:border-maroon"
                    />
                    <p className="mt-1 text-xs text-neutral-500">
                      Shown directly to the student in My Orders. Required when marking status as
                      Shipped.
                    </p>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-neutral-600">
                      Courier Partner Name
                    </label>
                    <input
                      type="text"
                      value={formCourierName}
                      onChange={(e) => setFormCourierName(e.target.value)}
                      placeholder="e.g., BlueDart, India Post, Delhivery"
                      className="mt-1.5 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm text-neutral-900 outline-none focus:border-maroon"
                    />
                  </div>
                </>
              ) : (
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-neutral-600">
                    Campus Pickup Location & Timing Note
                  </label>
                  <textarea
                    rows={3}
                    value={formPickupNote}
                    onChange={(e) => setFormPickupNote(e.target.value)}
                    placeholder="e.g., Collect from Student Activity Centre Room 204 between 4:00 PM - 6:00 PM."
                    className="mt-1.5 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm text-neutral-900 outline-none focus:border-maroon"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-neutral-600">
                  Club Update Note (Visible to Customer)
                </label>
                <textarea
                  rows={2}
                  value={formClubNotes}
                  onChange={(e) => setFormClubNotes(e.target.value)}
                  placeholder="Optional update message on crafting progress or handover..."
                  className="mt-1.5 w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm text-neutral-900 outline-none focus:border-maroon"
                />
              </div>

              {saveError && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                  {saveError}
                </div>
              )}

              <div className="flex items-center justify-end gap-3 border-t border-neutral-100 pt-4">
                <button
                  type="button"
                  onClick={closeEditor}
                  disabled={saving}
                  className="rounded-lg border border-neutral-300 px-4 py-2 text-sm font-medium text-neutral-700 hover:bg-neutral-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-maroon px-5 py-2 text-sm font-semibold text-white transition hover:bg-maroon-deep disabled:opacity-60"
                >
                  {saving ? 'Saving...' : 'Save Order Update'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AdminShell>
  );
};
