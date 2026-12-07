import React, { useState } from 'react';
import {
  ArrowRight,
  ImageOff,
  MapPin,
  Minus,
  Plus,
  ShoppingBag,
  Trash2,
  Truck,
} from 'lucide-react';
import type { OrderDeliveryType, Product, User } from '../../types/models';
import { handleDriveImageError } from '../../utils/driveImage';
import { formatCurrency, getProductImages, type BagItem } from './types';

interface BagViewProps {
  items: BagItem[];
  customerUser: User | null;
  placingOrder: boolean;
  orderError: string | null;
  onUpdateQuantity: (productId: string, nextQuantity: number) => void;
  onRemoveItem: (productId: string) => void;
  onClearBag: () => void;
  onInspectProduct: (product: Product) => void;
  onBrowseCatalog: () => void;
  onGoToAccount: () => void;
  onPlaceOrder: (details: {
    delivery_type: OrderDeliveryType;
    shipping_address: string;
    contact_phone: string;
    campus_pickup_note: string;
  }) => Promise<void>;
}

export const BagView: React.FC<BagViewProps> = ({
  items,
  customerUser,
  placingOrder,
  orderError,
  onUpdateQuantity,
  onRemoveItem,
  onClearBag,
  onInspectProduct,
  onBrowseCatalog,
  onGoToAccount,
  onPlaceOrder,
}) => {
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});
  const [deliveryType, setDeliveryType] = useState<OrderDeliveryType>('in_campus');
  const [shippingAddress, setShippingAddress] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [campusPickupNote, setCampusPickupNote] = useState('');
  const [localError, setLocalError] = useState<string | null>(null);

  const totalItems = items.reduce((sum, item) => sum + item.quantity, 0);
  const subtotal = items.reduce((sum, item) => sum + item.product.price * item.quantity, 0);
  const clubCount = new Set(items.map((i) => i.product.club_id)).size;

  const handleImgError = (productId: string, e: React.SyntheticEvent<HTMLImageElement>) => {
    const img = e.currentTarget;
    if (img.dataset.driveFallbackTried === '1' || !img.src.includes('drive.google.com')) {
      setBrokenImages((prev) => ({ ...prev, [productId]: true }));
      return;
    }
    handleDriveImageError(e);
  };

  const handleCheckoutSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);

    if (deliveryType === 'outside_campus') {
      if (shippingAddress.trim().length < 6) {
        setLocalError('Please enter your full shipping address for outside-campus delivery.');
        return;
      }
      if (contactPhone.trim().length < 7) {
        setLocalError('Please enter a valid contact phone number.');
        return;
      }
    }

    await onPlaceOrder({
      delivery_type: deliveryType,
      shipping_address: shippingAddress.trim(),
      contact_phone: contactPhone.trim(),
      campus_pickup_note: campusPickupNote.trim(),
    });
  };

  return (
    <section
      aria-label="Order Bag"
      className="sf-tab-enter mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8"
    >
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#0A0A0A]/[0.12] pb-4">
        <div>
          <span className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#737373]">
            Checkout &amp; Fulfillment
          </span>
          <h1 className="mt-1 font-serif text-3xl font-medium text-[#0A0A0A] sm:text-4xl">
            Your <span className="italic">Bag</span>
          </h1>
        </div>

        <div className="flex items-center gap-4">
          <span className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#525252] tabular-nums">
            {totalItems} {totalItems === 1 ? 'Item' : 'Items'}
          </span>
          {items.length > 0 && (
            <button
              type="button"
              onClick={onClearBag}
              className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#525252] underline underline-offset-4 hover:text-[#0A0A0A]"
            >
              Clear Bag
            </button>
          )}
        </div>
      </div>

      {items.length === 0 ? (
        <div className="my-12 flex flex-col items-center border border-[#0A0A0A]/[0.12] bg-[#F7F7F7] px-6 py-16 text-center">
          <ShoppingBag className="h-7 w-7 stroke-[1.4] text-[#525252]" aria-hidden="true" />
          <h3 className="mt-4 font-serif text-2xl text-[#0A0A0A]">Your Bag is Empty</h3>
          <p className="mt-2 max-w-sm text-xs leading-relaxed text-[#525252]">
            Explore student club collections to add crafts, portraits, and custom accessories to your
            order.
          </p>
          <button
            type="button"
            onClick={onBrowseCatalog}
            className="mt-6 inline-flex items-center gap-2 bg-[#0A0A0A] px-5 py-3 text-[11px] font-semibold uppercase tracking-[0.1em] text-[#FFFFFF] transition-colors hover:bg-[#262626]"
          >
            <span>Browse Catalog</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Item List */}
          <div className="divide-y divide-[#0A0A0A]/[0.12] border-y border-[#0A0A0A]/[0.12] lg:col-span-7">
            {items.map(({ product, quantity }) => {
              const images = getProductImages(product);
              const cover = images[0] ?? '';
              const broken = Boolean(brokenImages[product.id]);
              const maxQty = Math.max(1, product.stock_quantity);

              return (
                <div key={product.id} className="flex gap-4 py-4">
                  <button
                    type="button"
                    onClick={() => onInspectProduct(product)}
                    className="h-24 w-20 shrink-0 overflow-hidden border border-[#0A0A0A]/[0.12] bg-[#F7F7F7] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0A0A0A]"
                  >
                    {cover && !broken ? (
                      <img
                        src={cover}
                        alt={product.title}
                        referrerPolicy="no-referrer"
                        onError={(e) => handleImgError(product.id, e)}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-[#737373]">
                        <ImageOff className="h-4 w-4" aria-hidden="true" />
                      </div>
                    )}
                  </button>

                  <div className="flex flex-1 flex-col justify-between">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-[10px] font-medium uppercase tracking-[0.08em] text-[#737373]">
                          {product.club_name}
                        </p>
                        <button
                          type="button"
                          onClick={() => onInspectProduct(product)}
                          className="mt-0.5 text-left text-sm font-medium text-[#0A0A0A] hover:underline"
                        >
                          {product.title}
                        </button>
                        <p className="mt-1 text-xs text-[#525252] tabular-nums">
                          {formatCurrency(product.price)} each
                        </p>
                      </div>

                      <p className="text-sm font-semibold text-[#0A0A0A] tabular-nums">
                        {formatCurrency(product.price * quantity)}
                      </p>
                    </div>

                    <div className="mt-3 flex items-center justify-between">
                      <div className="inline-flex items-center border border-[#0A0A0A]/[0.18]">
                        <button
                          type="button"
                          onClick={() => onUpdateQuantity(product.id, quantity - 1)}
                          aria-label={`Decrease ${product.title} quantity`}
                          className="px-2.5 py-1.5 text-[#0A0A0A] hover:bg-[#F7F7F7]"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="min-w-[28px] text-center text-xs font-semibold text-[#0A0A0A] tabular-nums">
                          {quantity}
                        </span>
                        <button
                          type="button"
                          disabled={quantity >= maxQty}
                          onClick={() => onUpdateQuantity(product.id, quantity + 1)}
                          aria-label={`Increase ${product.title} quantity`}
                          className="px-2.5 py-1.5 text-[#0A0A0A] hover:bg-[#F7F7F7] disabled:cursor-not-allowed disabled:opacity-35"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => onRemoveItem(product.id)}
                        aria-label={`Remove ${product.title} from bag`}
                        className="inline-flex items-center gap-1 text-[11px] uppercase tracking-[0.08em] text-[#737373] transition-colors hover:text-[#0A0A0A]"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Remove</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Checkout & Fulfillment Summary */}
          <aside className="h-fit border border-[#0A0A0A]/[0.14] bg-[#F7F7F7] p-6 lg:col-span-5">
            <h3 className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#0A0A0A]">
              Order Summary
            </h3>

            <dl className="mt-4 border-t border-[#0A0A0A]/[0.12] text-xs">
              <div className="flex items-center justify-between border-b border-[#0A0A0A]/[0.12] py-2.5">
                <dt className="uppercase tracking-[0.08em] text-[#737373]">Items</dt>
                <dd className="font-medium text-[#0A0A0A] tabular-nums">{totalItems}</dd>
              </div>
              <div className="flex items-center justify-between border-b border-[#0A0A0A]/[0.12] py-2.5">
                <dt className="uppercase tracking-[0.08em] text-[#737373]">Fulfilling Clubs</dt>
                <dd className="font-medium text-[#0A0A0A] tabular-nums">
                  {clubCount} {clubCount === 1 ? 'Club' : 'Clubs'}
                </dd>
              </div>
              <div className="flex items-center justify-between py-3">
                <dt className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#0A0A0A]">
                  Total
                </dt>
                <dd className="font-serif text-2xl font-medium text-[#0A0A0A] tabular-nums">
                  {formatCurrency(subtotal)}
                </dd>
              </div>
            </dl>

            {customerUser ? (
              <form onSubmit={handleCheckoutSubmit} className="mt-4 space-y-4 border-t border-[#0A0A0A]/[0.12] pt-4">
                {(localError || orderError) && (
                  <div className="border border-[#0A0A0A] bg-[#FFFFFF] px-3 py-2 text-xs text-[#0A0A0A]">
                    {localError || orderError}
                  </div>
                )}

                <div>
                  <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.08em] text-[#0A0A0A]">
                    Select Delivery Preference
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setDeliveryType('in_campus')}
                      className={`flex items-center justify-center gap-1.5 border px-3 py-2.5 text-[11px] font-semibold uppercase tracking-[0.06em] transition-colors ${
                        deliveryType === 'in_campus'
                          ? 'border-[#0A0A0A] bg-[#0A0A0A] text-[#FFFFFF]'
                          : 'border-[#0A0A0A]/[0.18] bg-[#FFFFFF] text-[#525252] hover:border-[#0A0A0A] hover:text-[#0A0A0A]'
                      }`}
                    >
                      <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>In Campus</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeliveryType('outside_campus')}
                      className={`flex items-center justify-center gap-1.5 border px-3 py-2.5 text-[11px] font-semibold uppercase tracking-[0.06em] transition-colors ${
                        deliveryType === 'outside_campus'
                          ? 'border-[#0A0A0A] bg-[#0A0A0A] text-[#FFFFFF]'
                          : 'border-[#0A0A0A]/[0.18] bg-[#FFFFFF] text-[#525252] hover:border-[#0A0A0A] hover:text-[#0A0A0A]'
                      }`}
                    >
                      <Truck className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Outside Campus</span>
                    </button>
                  </div>
                </div>

                {deliveryType === 'in_campus' ? (
                  <div className="space-y-3">
                    <div>
                      <label className="mb-1 block text-[10px] font-semibold uppercase tracking-[0.08em] text-[#525252]">
                        Campus Pickup Note (Optional)
                      </label>
                      <input
                        type="text"
                        value={campusPickupNote}
                        onChange={(e) => setCampusPickupNote(e.target.value)}
                        placeholder="e.g., Hostel Block B / Main Quad after 4 PM"
                        className="w-full border border-[#0A0A0A]/[0.18] bg-[#FFFFFF] px-3 py-2 text-xs text-[#0A0A0A] focus:border-[#0A0A0A] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[10px] font-semibold uppercase tracking-[0.08em] text-[#525252]">
                        Phone Number (Optional)
                      </label>
                      <input
                        type="tel"
                        value={contactPhone}
                        onChange={(e) => setContactPhone(e.target.value)}
                        placeholder="For quick campus handover"
                        className="w-full border border-[#0A0A0A]/[0.18] bg-[#FFFFFF] px-3 py-2 text-xs text-[#0A0A0A] focus:border-[#0A0A0A] focus:outline-none"
                      />
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div>
                      <label className="mb-1 block text-[10px] font-semibold uppercase tracking-[0.08em] text-[#525252]">
                        Full Shipping Address *
                      </label>
                      <textarea
                        rows={3}
                        value={shippingAddress}
                        onChange={(e) => setShippingAddress(e.target.value)}
                        placeholder="House / Street, City, State, PIN Code"
                        required
                        className="w-full border border-[#0A0A0A]/[0.18] bg-[#FFFFFF] px-3 py-2 text-xs text-[#0A0A0A] focus:border-[#0A0A0A] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[10px] font-semibold uppercase tracking-[0.08em] text-[#525252]">
                        Contact Phone Number *
                      </label>
                      <input
                        type="tel"
                        value={contactPhone}
                        onChange={(e) => setContactPhone(e.target.value)}
                        placeholder="Required for courier delivery"
                        required
                        className="w-full border border-[#0A0A0A]/[0.18] bg-[#FFFFFF] px-3 py-2 text-xs text-[#0A0A0A] focus:border-[#0A0A0A] focus:outline-none"
                      />
                    </div>
                    <p className="text-[11px] leading-relaxed text-[#525252]">
                      The fulfilling club will attach a live courier tracking link once dispatched.
                    </p>
                  </div>
                )}

                {clubCount > 1 && (
                  <p className="text-[11px] text-[#525252]">
                    Items from {clubCount} clubs will create {clubCount} club-managed orders so each
                    club can update your tracking individually.
                  </p>
                )}

                <button
                  type="submit"
                  disabled={placingOrder}
                  className="w-full bg-[#0A0A0A] px-4 py-3 text-[11px] font-semibold uppercase tracking-[0.1em] text-[#FFFFFF] transition-colors hover:bg-[#262626] disabled:opacity-50"
                >
                  {placingOrder ? 'Placing Order…' : `Place Order — ${formatCurrency(subtotal)}`}
                </button>
              </form>
            ) : (
              <div className="mt-4 space-y-3 border-t border-[#0A0A0A]/[0.12] pt-4">
                <p className="text-xs leading-relaxed text-[#525252]">
                  Sign in with your campus account to place your order, choose In-Campus or Outside
                  Delivery, and track progress in <strong>My Orders</strong>.
                </p>
                <button
                  type="button"
                  onClick={onGoToAccount}
                  className="w-full bg-[#0A0A0A] px-4 py-3 text-[11px] font-semibold uppercase tracking-[0.1em] text-[#FFFFFF] transition-colors hover:bg-[#262626]"
                >
                  Sign In to Place Order
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={onBrowseCatalog}
              className="mt-2.5 w-full border border-[#0A0A0A]/[0.2] bg-[#FFFFFF] px-4 py-2.5 text-[11px] font-semibold uppercase tracking-[0.1em] text-[#0A0A0A] transition-colors hover:border-[#0A0A0A]"
            >
              Continue Browsing
            </button>
          </aside>
        </div>
      )}
    </section>
  );
};
