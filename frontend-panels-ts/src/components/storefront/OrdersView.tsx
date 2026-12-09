import React, { useState } from 'react';
import {
  ArrowRight,
  Check,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  ExternalLink,
  ImageOff,
  KeyRound,
  MapPin,
  RefreshCw,
  Star,
  Truck,
} from 'lucide-react';
import { submitCustomerItemRating, updateCustomerOrderDelivery } from '../../api/apiClient';
import type { Order, OrderDeliveryType, OrderItem, OrderStatus, User } from '../../types/models';
import { handleDriveImageError } from '../../utils/driveImage';
import { formatCurrency } from './types';

interface OrdersViewProps {
  customerUser: User | null;
  orders: Order[];
  loading: boolean;
  error: string | null;
  onRefresh: () => void;
  onOrderUpdated: (order: Order) => void;
  onRatingSaved?: () => void;
  onGoToSignIn: () => void;
  onBrowseCatalog: () => void;
}

const IN_CAMPUS_STEPS: Array<{ key: OrderStatus; label: string; helper: string }> = [
  { key: 'placed', label: 'Order Placed', helper: 'Received by the club' },
  { key: 'confirmed', label: 'Confirmed', helper: 'Accepted by club coordinator' },
  { key: 'preparing', label: 'Preparing', helper: 'Being crafted or packed' },
  { key: 'ready_for_pickup', label: 'Ready on Campus', helper: 'Available for pickup / handover' },
  { key: 'completed', label: 'Collected', helper: 'Order completed on campus' },
];

const OUTSIDE_CAMPUS_STEPS: Array<{ key: OrderStatus; label: string; helper: string }> = [
  { key: 'placed', label: 'Order Placed', helper: 'Received by the club' },
  { key: 'confirmed', label: 'Confirmed', helper: 'Accepted by club coordinator' },
  { key: 'preparing', label: 'Packed', helper: 'Prepared for courier dispatch' },
  { key: 'shipped', label: 'Shipped', helper: 'Dispatched with courier link' },
  { key: 'completed', label: 'Delivered', helper: 'Order completed' },
];

const STATUS_DISPLAY: Record<OrderStatus, string> = {
  placed: 'Order Placed',
  confirmed: 'Confirmed',
  preparing: 'Preparing',
  ready_for_pickup: 'Ready for Pickup',
  shipped: 'Shipped',
  completed: 'Completed',
  cancelled: 'Cancelled',
};

function getStepIndex(status: OrderStatus, deliveryType: OrderDeliveryType): number {
  const steps = deliveryType === 'in_campus' ? IN_CAMPUS_STEPS : OUTSIDE_CAMPUS_STEPS;
  const idx = steps.findIndex((s) => s.key === status);
  if (idx !== -1) return idx;
  if (status === 'shipped' && deliveryType === 'in_campus') return 3;
  if (status === 'ready_for_pickup' && deliveryType === 'outside_campus') return 2;
  return 0;
}

export const OrdersView: React.FC<OrdersViewProps> = ({
  customerUser,
  orders,
  loading,
  error,
  onRefresh,
  onOrderUpdated,
  onRatingSaved,
  onGoToSignIn,
  onBrowseCatalog,
}) => {
  const [openTrackingIds, setOpenTrackingIds] = useState<Record<string, boolean>>({});
  const [editingOrderId, setEditingOrderId] = useState<string | null>(null);
  const [editType, setEditType] = useState<OrderDeliveryType>('in_campus');
  const [editPhone, setEditPhone] = useState('');
  const [editCampusNote, setEditCampusNote] = useState('');
  const [editError, setEditError] = useState<string | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);

  const [ratingItemId, setRatingItemId] = useState<string | null>(null);
  const [draftProductRating, setDraftProductRating] = useState<number>(5);
  const [draftArtistRating, setDraftArtistRating] = useState<number>(5);
  const [draftReviewComment, setDraftReviewComment] = useState<string>('');
  const [ratingError, setRatingError] = useState<string | null>(null);
  const [savingRating, setSavingRating] = useState<boolean>(false);

  const openRatingForm = (item: OrderItem) => {
    setRatingItemId(item.id);
    setDraftProductRating(item.product_rating ?? 5);
    setDraftArtistRating(item.artist_rating ?? 5);
    setDraftReviewComment(item.review_comment ?? '');
    setRatingError(null);
  };

  const handleSaveRating = async (e: React.FormEvent, item: OrderItem) => {
    e.preventDefault();
    setRatingError(null);
    setSavingRating(true);
    try {
      const res = await submitCustomerItemRating({
        order_item_id: item.id,
        product_rating: draftProductRating,
        artist_rating: item.artist_id ? draftArtistRating : null,
        review_comment: draftReviewComment.trim(),
      });
      if (res.order) {
        onOrderUpdated(res.order);
      }
      onRatingSaved?.();
      setRatingItemId(null);
    } catch (err) {
      setRatingError(err instanceof Error ? err.message : 'Unable to save your rating.');
    } finally {
      setSavingRating(false);
    }
  };

  const renderStarPicker = (
    heading: string,
    subject: string,
    value: number,
    onChange: (next: number) => void
  ) => (
    <div className="space-y-1.5">
      <div>
        <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-[#0A0A0A]">
          {heading}
        </p>
        {subject && <p className="truncate text-[11px] text-[#525252]">{subject}</p>}
      </div>
      <div className="flex items-center gap-2" role="radiogroup" aria-label={heading}>
        <div className="flex items-center gap-1">
          {[1, 2, 3, 4, 5].map((score) => (
            <button
              key={score}
              type="button"
              onClick={() => onChange(score)}
              aria-label={`${score} out of 5 stars`}
              className="p-0.5 text-[#0A0A0A] transition-transform hover:scale-110"
            >
              <Star
                className={`h-4 w-4 ${score <= value ? 'fill-[#0A0A0A] text-[#0A0A0A]' : 'text-[#0A0A0A]/25'}`}
              />
            </button>
          ))}
        </div>
        <span className="text-[11px] font-semibold text-[#0A0A0A] tabular-nums">
          {value}/5
        </span>
      </div>
    </div>
  );

  const toggleTracking = (orderId: string) => {
    setOpenTrackingIds((prev) => ({ ...prev, [orderId]: !prev[orderId] }));
  };

  const startAdjustDelivery = (order: Order) => {
    setEditingOrderId(order.id);
    setEditType(order.delivery_type);
    setEditPhone(order.contact_phone);
    setEditCampusNote(order.campus_pickup_note);
    setEditError(null);
  };

  const handleSaveAdjustment = async (e: React.FormEvent, orderId: string) => {
    e.preventDefault();
    setEditError(null);
    if (editType === 'outside_campus') {
      setEditError(
        'Out of campus deliveries are currently not available. Please choose In Campus pickup.'
      );
      return;
    }

    const digits = editPhone.replace(/\D+/g, '');
    if (digits.length < 10 || digits.length > 15) {
      setEditError(
        'A valid 10-digit mobile number is mandatory for calling during delivery.'
      );
      return;
    }

    setSavingEdit(true);
    try {
      const res = await updateCustomerOrderDelivery({
        id: orderId,
        delivery_type: editType,
        shipping_address: '',
        contact_phone: editPhone.trim(),
        campus_pickup_note: editCampusNote.trim(),
      });
      onOrderUpdated(res.order);
      setEditingOrderId(null);
    } catch (err) {
      setEditError(err instanceof Error ? err.message : 'Unable to update delivery details.');
    } finally {
      setSavingEdit(false);
    }
  };

  return (
    <section
      aria-label="My Orders"
      className="sf-tab-enter mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8"
    >
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#0A0A0A]/[0.12] pb-4">
        <div>
          <span className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#737373]">
            Live Fulfillment Tracking
          </span>
          <h1 className="mt-1 font-serif text-3xl font-medium text-[#0A0A0A] sm:text-4xl">
            My <span className="italic">Orders</span>
          </h1>
        </div>

        {customerUser && (
          <div className="flex items-center gap-3">
            <span className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#525252] tabular-nums">
              {orders.length} {orders.length === 1 ? 'Order' : 'Orders'}
            </span>
            <button
              type="button"
              onClick={onRefresh}
              disabled={loading}
              className="inline-flex items-center gap-1.5 border border-[#0A0A0A]/[0.18] bg-[#FFFFFF] px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-[#0A0A0A] hover:border-[#0A0A0A] disabled:opacity-50"
            >
              <RefreshCw className={`h-3 w-3 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>
        )}
      </div>

      {!customerUser ? (
        <div className="my-12 flex flex-col items-center border border-[#0A0A0A]/[0.12] bg-[#F7F7F7] px-6 py-16 text-center">
          <ClipboardList className="h-7 w-7 stroke-[1.4] text-[#525252]" aria-hidden="true" />
          <h3 className="mt-4 font-serif text-2xl text-[#0A0A0A]">Sign In to View Your Orders</h3>
          <p className="mt-2 max-w-md text-xs leading-relaxed text-[#525252]">
            Track every order from placement to campus handover or courier delivery with live links
            from the fulfilling student club.
          </p>
          <button
            type="button"
            onClick={onGoToSignIn}
            className="mt-6 bg-[#0A0A0A] px-6 py-3 text-[11px] font-semibold uppercase tracking-[0.1em] text-[#FFFFFF] hover:bg-[#262626]"
          >
            Sign In / Create Account
          </button>
        </div>
      ) : error ? (
        <div className="my-10 border border-[#0A0A0A]/[0.18] bg-[#F7F7F7] p-8 text-center">
          <p className="font-serif text-2xl text-[#0A0A0A]">Unable to load your orders</p>
          <p className="mt-2 text-xs text-[#525252]">{error}</p>
          <button
            type="button"
            onClick={onRefresh}
            className="mt-5 bg-[#0A0A0A] px-5 py-2.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#FFFFFF]"
          >
            Retry
          </button>
        </div>
      ) : loading && orders.length === 0 ? (
        <div className="my-10 border border-[#0A0A0A]/[0.12] bg-[#F7F7F7] p-12 text-center">
          <div className="mx-auto h-6 w-6 animate-spin border-2 border-[#0A0A0A] border-t-transparent" />
          <p className="mt-3 text-xs uppercase tracking-[0.08em] text-[#525252]">
            Loading your orders…
          </p>
        </div>
      ) : orders.length === 0 ? (
        <div className="my-12 flex flex-col items-center border border-[#0A0A0A]/[0.12] bg-[#F7F7F7] px-6 py-16 text-center">
          <ClipboardList className="h-7 w-7 stroke-[1.4] text-[#525252]" aria-hidden="true" />
          <h3 className="mt-4 font-serif text-2xl text-[#0A0A0A]">No Orders Placed Yet</h3>
          <p className="mt-2 max-w-sm text-xs leading-relaxed text-[#525252]">
            Add items from any club to your bag and place an order for In-Campus pickup or
            Outside-Campus courier delivery.
          </p>
          <button
            type="button"
            onClick={onBrowseCatalog}
            className="mt-6 inline-flex items-center gap-2 bg-[#0A0A0A] px-5 py-3 text-[11px] font-semibold uppercase tracking-[0.1em] text-[#FFFFFF] hover:bg-[#262626]"
          >
            <span>Explore Catalog</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      ) : (
        <div className="mt-7 space-y-6">
          {orders.map((order) => {
            const isTrackingOpen = Boolean(openTrackingIds[order.id]);
            const steps =
              order.delivery_type === 'in_campus' ? IN_CAMPUS_STEPS : OUTSIDE_CAMPUS_STEPS;
            const activeStepIndex = getStepIndex(order.status, order.delivery_type);
            const isCancelled = order.status === 'cancelled';

            return (
              <article
                key={order.id}
                className="border border-[#0A0A0A]/[0.14] bg-[#FFFFFF] transition-colors"
              >
                {/* Order Summary Header */}
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#0A0A0A]/[0.08] p-4 sm:p-5">
                  <div className="flex items-center gap-3.5">
                    {order.club_logo_url ? (
                      <img
                        src={order.club_logo_url}
                        alt={order.club_name}
                        referrerPolicy="no-referrer"
                        onError={handleDriveImageError}
                        className="h-10 w-10 shrink-0 rounded-full border border-[#0A0A0A]/15 bg-[#F7F7F7] object-cover"
                      />
                    ) : (
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#0A0A0A] text-xs font-semibold text-[#FFFFFF]">
                        {order.club_name.slice(0, 2).toUpperCase()}
                      </div>
                    )}
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-bold uppercase tracking-[0.08em] text-[#0A0A0A] tabular-nums">
                          {order.order_number}
                        </span>
                        <span className="inline-flex items-center gap-1 border border-[#0A0A0A]/15 bg-[#F7F7F7] px-2 py-0.5 text-[10px] font-medium uppercase tracking-[0.06em] text-[#0A0A0A]">
                          {order.delivery_type === 'in_campus' ? (
                            <>
                              <MapPin className="h-2.5 w-2.5" />
                              In Campus
                            </>
                          ) : (
                            <>
                              <Truck className="h-2.5 w-2.5" />
                              Outside Campus
                            </>
                          )}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-[#525252]">
                        Managed by <strong className="text-[#0A0A0A]">{order.club_name}</strong> ·{' '}
                        {new Date(order.created_at).toLocaleDateString()}
                      </p>
                    </div>
                  </div>

                  <div className="text-right">
                    <span
                      className={`inline-block px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.08em] ${
                        isCancelled
                          ? 'border border-[#0A0A0A]/25 bg-[#F7F7F7] text-[#525252]'
                          : 'bg-[#0A0A0A] text-[#FFFFFF]'
                      }`}
                    >
                      {STATUS_DISPLAY[order.status]}
                    </span>
                    <p className="mt-1 text-sm font-semibold text-[#0A0A0A] tabular-nums">
                      {formatCurrency(order.total_amount)}
                    </p>
                  </div>
                </div>

                {/* 6-Digit Delivery Confirmation Code (Visible ONLY to the customer) */}
                {!isCancelled && order.delivery_code && order.status !== 'completed' && (
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#0A0A0A]/[0.08] bg-[#F7F7F7] px-4 py-3 sm:px-5">
                    <div className="flex items-start gap-2.5 min-w-0 flex-1">
                      <KeyRound className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0A0A0A] sm:h-4 sm:w-4" aria-hidden="true" />
                      <div className="min-w-0">
                        <p className="text-[9.5px] font-semibold uppercase tracking-[0.1em] text-[#0A0A0A] sm:text-[10px]">
                          Delivery Confirmation Code
                        </p>
                        <p className="mt-0.5 text-[10.5px] leading-snug text-[#525252] sm:text-[11px]">
                          Tell this 6-digit code to the club when receiving your order.
                        </p>
                      </div>
                    </div>
                    <span className="shrink-0 border border-[#0A0A0A] bg-[#FFFFFF] px-3 py-1 font-mono text-sm font-bold tracking-[0.2em] text-[#0A0A0A] tabular-nums sm:px-3.5 sm:py-1.5 sm:text-base">
                      {order.delivery_code}
                    </span>
                  </div>
                )}

                {/* Ordered Items Summary */}
                <div className="space-y-4 px-4 py-4 sm:px-5">
                  {order.items.map((item) => {
                    const canRate = order.status === 'completed';
                    const isRated = item.product_rating != null;
                    const isEditingRating = ratingItemId === item.id;

                    return (
                      <div key={item.id} className="space-y-2 border-b border-[#0A0A0A]/[0.06] pb-2.5 last:border-b-0 last:pb-0">
                        <div className="flex items-center justify-between gap-3 text-xs">
                          <div className="flex min-w-0 items-center gap-2.5">
                            {item.thumbnail_url ? (
                              <img
                                src={item.thumbnail_url}
                                alt={item.product_title}
                                referrerPolicy="no-referrer"
                                onError={handleDriveImageError}
                                className="h-10 w-9 shrink-0 border border-[#0A0A0A]/15 bg-[#F7F7F7] object-cover"
                              />
                            ) : (
                              <div className="flex h-10 w-9 shrink-0 items-center justify-center border border-[#0A0A0A]/15 bg-[#F7F7F7]">
                                <ImageOff className="h-3.5 w-3.5 text-[#737373]" />
                              </div>
                            )}
                            <div className="min-w-0">
                              <p className="truncate font-medium text-[#0A0A0A]">
                                {item.product_title}
                              </p>
                              <p className="text-[11px] text-[#737373] tabular-nums">
                                Qty {item.quantity} × {formatCurrency(item.unit_price)}
                              </p>
                              {(item.artist_name || item.customization_note || item.reference_image_url) && (
                                <div className="mt-1.5 space-y-1 border-l-2 border-[#0A0A0A]/25 pl-2 text-[11px] text-[#525252]">
                                  {item.artist_name && (
                                    <p className="font-medium text-[#0A0A0A]">
                                      Artist: {item.artist_name}
                                    </p>
                                  )}
                                  {item.customization_note && (
                                    <p className="whitespace-pre-line">
                                      <span className="font-medium text-[#0A0A0A]">Customization:</span>{' '}
                                      {item.customization_note}
                                    </p>
                                  )}
                                  {item.reference_image_url && (
                                    <a
                                      href={item.reference_image_url}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex items-center gap-1 font-medium text-[#0A0A0A] underline underline-offset-2"
                                    >
                                      <span>View Reference Image</span>
                                      <ExternalLink className="h-3 w-3" />
                                    </a>
                                  )}
                                </div>
                              )}
                            </div>
                          </div>
                          <span className="shrink-0 font-semibold text-[#0A0A0A] tabular-nums">
                            {formatCurrency(item.unit_price * item.quantity)}
                          </span>
                        </div>

                        {/* Customer Rating Section (Strictly available after delivery / completed) */}
                        {canRate && (
                          <div className="bg-[#F7F7F7] px-3 py-2.5 text-[11px]">
                            {isEditingRating ? (
                              <form
                                onSubmit={(e) => void handleSaveRating(e, item)}
                                className="space-y-3"
                              >
                                {ratingError && (
                                  <p className="border border-[#0A0A0A] bg-[#FFFFFF] px-2.5 py-1.5 text-[11px] text-[#0A0A0A]">
                                    {ratingError}
                                  </p>
                                )}
                                <div className="border border-[#0A0A0A]/[0.12] bg-[#FFFFFF] p-3">
                                  {renderStarPicker(
                                    'Product Review',
                                    item.product_title,
                                    draftProductRating,
                                    setDraftProductRating
                                  )}
                                </div>
                                {item.artist_id && (
                                  <div className="border border-[#0A0A0A]/[0.12] bg-[#FFFFFF] p-3">
                                    {renderStarPicker(
                                      'Artist Review',
                                      item.artist_name || 'Assigned Artist',
                                      draftArtistRating,
                                      setDraftArtistRating
                                    )}
                                  </div>
                                )}
                                <div className="space-y-1">
                                  <label className="block text-[10px] font-semibold uppercase tracking-[0.08em] text-[#525252]">
                                    Written Feedback (Optional)
                                  </label>
                                  <input
                                    type="text"
                                    maxLength={500}
                                    value={draftReviewComment}
                                    onChange={(e) => setDraftReviewComment(e.target.value)}
                                    placeholder="Share details about the product or artist…"
                                    className="w-full border border-[#0A0A0A]/20 bg-[#FFFFFF] px-2.5 py-1.5 text-xs text-[#0A0A0A] placeholder:text-[#737373] focus:border-[#0A0A0A] focus:outline-none"
                                  />
                                </div>
                                <div className="flex justify-end gap-2">
                                  <button
                                    type="button"
                                    onClick={() => setRatingItemId(null)}
                                    className="border border-[#0A0A0A]/20 bg-[#FFFFFF] px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-[#525252]"
                                  >
                                    Cancel
                                  </button>
                                  <button
                                    type="submit"
                                    disabled={savingRating}
                                    className="bg-[#0A0A0A] px-3.5 py-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-[#FFFFFF] disabled:opacity-50"
                                  >
                                    {savingRating ? 'Saving…' : 'Submit Rating'}
                                  </button>
                                </div>
                              </form>
                            ) : isRated ? (
                              <div className="flex flex-wrap items-start justify-between gap-3">
                                <div className="space-y-2">
                                  <div>
                                    <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-[#525252]">
                                      Product Review
                                    </p>
                                    <p className="mt-0.5 inline-flex items-center gap-1.5 font-semibold text-[#0A0A0A] tabular-nums">
                                      <Star className="h-3.5 w-3.5 fill-[#0A0A0A] text-[#0A0A0A]" />
                                      <span>{item.product_rating}/5</span>
                                    </p>
                                  </div>
                                  {item.artist_id && item.artist_rating != null && (
                                    <div>
                                      <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-[#525252]">
                                        Artist Review · {item.artist_name}
                                      </p>
                                      <p className="mt-0.5 inline-flex items-center gap-1.5 font-semibold text-[#0A0A0A] tabular-nums">
                                        <Star className="h-3.5 w-3.5 fill-[#0A0A0A] text-[#0A0A0A]" />
                                        <span>{item.artist_rating}/5</span>
                                      </p>
                                    </div>
                                  )}
                                  {item.review_comment && (
                                    <p className="text-[11px] text-[#525252]">
                                      &ldquo;{item.review_comment}&rdquo;
                                    </p>
                                  )}
                                </div>
                                <button
                                  type="button"
                                  onClick={() => openRatingForm(item)}
                                  className="text-[10px] font-semibold uppercase tracking-[0.08em] text-[#0A0A0A] underline underline-offset-4 hover:text-[#525252]"
                                >
                                  Edit Rating
                                </button>
                              </div>
                            ) : (
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="text-[#525252]">
                                  Delivered — share your rating for this{' '}
                                  {item.artist_id ? 'product & artist' : 'product'}.
                                </span>
                                <button
                                  type="button"
                                  onClick={() => openRatingForm(item)}
                                  className="inline-flex items-center gap-1 bg-[#0A0A0A] px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-[#FFFFFF] hover:bg-[#262626]"
                                >
                                  <Star className="h-3 w-3 fill-current" />
                                  <span>{item.artist_id ? 'Rate Product & Artist' : 'Rate Product'}</span>
                                </button>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Order Tracking Dropdown Trigger (only expands when user taps) */}
                <div className="border-t border-[#0A0A0A]/[0.1]">
                  <button
                    type="button"
                    onClick={() => toggleTracking(order.id)}
                    aria-expanded={isTrackingOpen}
                    className="flex w-full items-center justify-between bg-[#F7F7F7]/60 px-4 py-3 text-left transition-colors hover:bg-[#F7F7F7] sm:px-5"
                  >
                    <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#0A0A0A]">
                      Order Tracking
                      <span className="ml-2 font-normal text-[#525252]">
                        · {STATUS_DISPLAY[order.status]}
                      </span>
                    </span>
                    <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-[#525252]">
                      <span>{isTrackingOpen ? 'Hide' : 'Track'}</span>
                      {isTrackingOpen ? (
                        <ChevronUp className="h-4 w-4 text-[#0A0A0A]" />
                      ) : (
                        <ChevronDown className="h-4 w-4 text-[#0A0A0A]" />
                      )}
                    </span>
                  </button>
                </div>

                {/* Collapsible Order Tracking Section (Shown ONLY when dropdown is tapped) */}
                {isTrackingOpen && (
                  <div className="space-y-5 border-t border-[#0A0A0A]/[0.12] bg-[#F7F7F7]/50 p-4 sm:p-6">
                    {/* Adaptive Tracking Timeline */}
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2 pb-4">
                        <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#0A0A0A]">
                          {order.delivery_type === 'in_campus'
                            ? 'In-Campus Order Tracking'
                            : 'Outside-Campus Delivery Tracking'}
                        </p>
                        {order.status === 'placed' && editingOrderId !== order.id && (
                          <button
                            type="button"
                            onClick={() => startAdjustDelivery(order)}
                            className="text-[10px] font-semibold uppercase tracking-[0.08em] text-[#0A0A0A] underline underline-offset-4 hover:text-[#525252]"
                          >
                            Adjust Delivery Preference
                          </button>
                        )}
                      </div>

                      {isCancelled ? (
                        <div className="border border-[#0A0A0A]/20 bg-[#FFFFFF] p-4 text-xs text-[#525252]">
                          This order was cancelled.
                          {order.club_notes && (
                            <p className="mt-1 text-[#0A0A0A]">Club note: {order.club_notes}</p>
                          )}
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-5">
                          {steps.map((step, idx) => {
                            const done = idx <= activeStepIndex;
                            const isCurrent = idx === activeStepIndex;
                            return (
                              <div
                                key={step.key}
                                className={`border p-3 transition-colors ${
                                  isCurrent
                                    ? 'border-[#0A0A0A] bg-[#0A0A0A] text-[#FFFFFF]'
                                    : done
                                    ? 'border-[#0A0A0A]/40 bg-[#FFFFFF] text-[#0A0A0A]'
                                    : 'border-[#0A0A0A]/[0.1] bg-[#FFFFFF]/60 text-[#737373]'
                                }`}
                              >
                                <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-[0.08em]">
                                  <span className="tabular-nums">
                                    {String(idx + 1).padStart(2, '0')}
                                  </span>
                                  {done && <Check className="h-3 w-3" aria-hidden="true" />}
                                </div>
                                <p className="mt-2 text-xs font-semibold">{step.label}</p>
                                <p
                                  className={`mt-0.5 text-[11px] leading-snug ${
                                    isCurrent ? 'text-[#FFFFFF]/75' : 'text-[#737373]'
                                  }`}
                                >
                                  {step.helper}
                                </p>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {/* User Delivery Preference Adjuster (when status === 'placed') */}
                    {editingOrderId === order.id && (
                      <form
                        onSubmit={(e) => void handleSaveAdjustment(e, order.id)}
                        className="space-y-4 border border-[#0A0A0A]/20 bg-[#FFFFFF] p-4"
                      >
                        {editError && (
                          <div className="border border-[#0A0A0A] bg-[#F7F7F7] px-3 py-2 text-xs text-[#0A0A0A]">
                            {editError}
                          </div>
                        )}
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => setEditType('in_campus')}
                            className={`border px-3 py-2 text-[11px] font-semibold uppercase tracking-[0.08em] ${
                              editType === 'in_campus'
                                ? 'border-[#0A0A0A] bg-[#0A0A0A] text-[#FFFFFF]'
                                : 'border-[#0A0A0A]/20 bg-[#FFFFFF] text-[#525252]'
                            }`}
                          >
                            In Campus
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditType('outside_campus')}
                            className={`border px-3 py-2 text-[11px] font-semibold uppercase tracking-[0.08em] ${
                              editType === 'outside_campus'
                                ? 'border-[#0A0A0A] bg-[#0A0A0A] text-[#FFFFFF]'
                                : 'border-[#0A0A0A]/20 bg-[#FFFFFF] text-[#525252]'
                            }`}
                          >
                            Outside Campus
                          </button>
                        </div>

                        {editType === 'in_campus' ? (
                          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                            <input
                              type="text"
                              value={editCampusNote}
                              onChange={(e) => setEditCampusNote(e.target.value)}
                              placeholder="Campus pickup note"
                              className="border border-[#0A0A0A]/20 px-3 py-2 text-xs text-[#0A0A0A] focus:border-[#0A0A0A] focus:outline-none"
                            />
                            <input
                              type="tel"
                              value={editPhone}
                              onChange={(e) => setEditPhone(e.target.value)}
                              placeholder="Mobile number * (for delivery calls)"
                              required
                              minLength={10}
                              className="border border-[#0A0A0A]/20 px-3 py-2 text-xs text-[#0A0A0A] focus:border-[#0A0A0A] focus:outline-none"
                            />
                          </div>
                        ) : (
                          <div
                            role="alert"
                            className="border border-[#0A0A0A] bg-[#F7F7F7] px-3.5 py-3 text-xs text-[#0A0A0A]"
                          >
                            <p className="font-semibold uppercase tracking-[0.06em]">
                              Out of Campus Delivery Unavailable
                            </p>
                            <p className="mt-1 text-[#525252]">
                              Out of campus deliveries are currently not available. Please keep{' '}
                              <strong className="text-[#0A0A0A]">In Campus</strong> pickup.
                            </p>
                          </div>
                        )}

                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setEditingOrderId(null)}
                            className="border border-[#0A0A0A]/20 px-3.5 py-2 text-[11px] font-medium uppercase tracking-[0.08em] text-[#525252]"
                          >
                            Cancel
                          </button>
                          <button
                            type="submit"
                            disabled={savingEdit || editType === 'outside_campus'}
                            className="bg-[#0A0A0A] px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#FFFFFF] disabled:cursor-not-allowed disabled:opacity-45"
                          >
                            {savingEdit ? 'Saving…' : 'Save Preference'}
                          </button>
                        </div>
                      </form>
                    )}

                    {/* Delivery Details & External Tracking Link Card */}
                    <div className="space-y-2 border border-[#0A0A0A]/[0.12] bg-[#FFFFFF] p-4 text-xs">
                      <p className="text-[10px] font-semibold uppercase tracking-[0.08em] text-[#737373]">
                        {order.delivery_type === 'in_campus'
                          ? 'Campus Handover Details'
                          : 'Shipping & Courier Tracking'}
                      </p>

                      {order.delivery_type === 'in_campus' ? (
                        <>
                          <p className="text-[#0A0A0A]">
                            <span className="text-[#737373]">Pickup Note: </span>
                            {order.campus_pickup_note ||
                              'Coordinated directly with club desk on campus.'}
                          </p>
                          {order.contact_phone && (
                            <p className="text-[#525252]">Phone: {order.contact_phone}</p>
                          )}
                        </>
                      ) : (
                        <>
                          <p className="text-[#0A0A0A]">{order.shipping_address}</p>
                          <p className="text-[#525252]">Phone: {order.contact_phone}</p>
                          {order.delivery_tracking_url ? (
                            <a
                              href={order.delivery_tracking_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="mt-2 inline-flex items-center gap-1.5 bg-[#0A0A0A] px-3.5 py-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#FFFFFF] hover:bg-[#262626]"
                            >
                              <span>
                                Track Delivery
                                {order.courier_name ? ` (${order.courier_name})` : ''}
                              </span>
                              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                            </a>
                          ) : (
                            <p className="mt-1 border-t border-[#0A0A0A]/[0.08] pt-2 text-[11px] text-[#737373]">
                              Delivery link will be provided here by{' '}
                              <strong className="text-[#0A0A0A]">{order.club_name}</strong> once
                              your package ships.
                            </p>
                          )}
                        </>
                      )}

                      {order.club_notes && (
                        <p className="border-t border-[#0A0A0A]/[0.08] pt-2 text-[11px] text-[#0A0A0A]">
                          <span className="font-semibold uppercase tracking-[0.06em] text-[#737373]">
                            Club Update:{' '}
                          </span>
                          {order.club_notes}
                        </p>
                      )}
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
};
