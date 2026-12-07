import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowRight, Check } from 'lucide-react';
import {
  CUSTOMER_TOKEN_STORAGE_KEY,
  CUSTOMER_USER_STORAGE_KEY,
  fetchCurrentCustomer,
  fetchCustomerOrders,
  fetchPublicStorefront,
  placeCustomerOrders,
} from '../api/apiClient';
import { AccountView } from '../components/storefront/AccountView';
import { BagView } from '../components/storefront/BagView';
import { BottomTabNav } from '../components/storefront/BottomTabNav';
import { CatalogView } from '../components/storefront/CatalogView';
import { ClubSquareCard } from '../components/storefront/ClubSquareCard';
import { ClubsView } from '../components/storefront/ClubsView';
import { OrdersView } from '../components/storefront/OrdersView';
import { ProductCard } from '../components/storefront/ProductCard';
import { ProductDetailModal } from '../components/storefront/ProductDetailModal';
import { StorefrontHeader } from '../components/storefront/StorefrontHeader';
import { StorefrontHero } from '../components/storefront/StorefrontHero';
import type { BagItem, StorefrontTab } from '../components/storefront/types';
import type {
  Order,
  OrderDeliveryType,
  Product,
  PublicCategory,
  PublicClub,
  User,
} from '../types/models';

const BAG_STORAGE_KEY = 'campus_clubs_storefront_bag_v1';
const STOREFRONT_CACHE_KEY = 'campus_clubs_storefront_swr_v1';

interface CachedStorefront {
  clubs: PublicClub[];
  categories: PublicCategory[];
  products: Product[];
}

function readCachedStorefront(): CachedStorefront | null {
  try {
    const raw = sessionStorage.getItem(STOREFRONT_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedStorefront;
    if (!parsed || !Array.isArray(parsed.clubs) || !Array.isArray(parsed.products)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function readStoredCustomer(): User | null {
  try {
    const raw = localStorage.getItem(CUSTOMER_USER_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as User) : null;
  } catch {
    return null;
  }
}

function readInitialBag(): BagItem[] {
  try {
    const raw = localStorage.getItem(BAG_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (entry): entry is BagItem =>
        Boolean(
          entry &&
            typeof entry === 'object' &&
            'product' in entry &&
            'quantity' in entry &&
            typeof (entry as BagItem).quantity === 'number' &&
            (entry as BagItem).quantity > 0 &&
            (entry as BagItem).product?.id
        )
    );
  } catch {
    return [];
  }
}

export const Storefront: React.FC<{ initialTab?: StorefrontTab }> = ({
  initialTab = 'home',
}) => {
  const initialCache = useMemo(() => readCachedStorefront(), []);

  const [activeTab, setActiveTab] = useState<StorefrontTab>(initialTab);
  const [clubs, setClubs] = useState<PublicClub[]>(() => initialCache?.clubs ?? []);
  const [categories, setCategories] = useState<PublicCategory[]>(
    () => initialCache?.categories ?? []
  );
  const [products, setProducts] = useState<Product[]>(() => initialCache?.products ?? []);
  const [loading, setLoading] = useState<boolean>(() => !initialCache);
  const [error, setError] = useState<string | null>(null);

  const [customerToken, setCustomerToken] = useState<string | null>(() =>
    localStorage.getItem(CUSTOMER_TOKEN_STORAGE_KEY)
  );
  const [customerUser, setCustomerUser] = useState<User | null>(() => readStoredCustomer());
  const [verifyingCustomer, setVerifyingCustomer] = useState<boolean>(() =>
    Boolean(localStorage.getItem(CUSTOMER_TOKEN_STORAGE_KEY))
  );

  const [selectedClubSlug, setSelectedClubSlug] = useState<string>('');
  const [selectedCategorySlugs, setSelectedCategorySlugs] = useState<string[]>([]);
  const [selectedSubcategories, setSelectedSubcategories] = useState<string[]>([]);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [inspectedProduct, setInspectedProduct] = useState<Product | null>(null);

  const [bag, setBag] = useState<BagItem[]>(readInitialBag);
  const [orders, setOrders] = useState<Order[]>([]);
  const [ordersLoading, setOrdersLoading] = useState<boolean>(false);
  const [ordersError, setOrdersError] = useState<string | null>(null);
  const [placingOrder, setPlacingOrder] = useState<boolean>(false);
  const [orderError, setOrderError] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  const handleCustomerSignOut = useCallback(() => {
    localStorage.removeItem(CUSTOMER_TOKEN_STORAGE_KEY);
    localStorage.removeItem(CUSTOMER_USER_STORAGE_KEY);
    setCustomerToken(null);
    setCustomerUser(null);
    setOrders([]);
    setOrdersError(null);
    setOrderError(null);
  }, []);

  const handleCustomerAuthSuccess = useCallback((token: string, user: User) => {
    localStorage.setItem(CUSTOMER_TOKEN_STORAGE_KEY, token);
    localStorage.setItem(CUSTOMER_USER_STORAGE_KEY, JSON.stringify(user));
    setCustomerToken(token);
    setCustomerUser(user);
    setToastMessage(`Welcome, ${user.full_name.split(' ')[0]}`);
  }, []);

  const handleCustomerProfileUpdated = useCallback((user: User) => {
    localStorage.setItem(CUSTOMER_USER_STORAGE_KEY, JSON.stringify(user));
    setCustomerUser(user);
    setToastMessage('Profile updated');
  }, []);

  useEffect(() => {
    if (!customerToken) {
      setVerifyingCustomer(false);
      return;
    }

    let cancelled = false;
    fetchCurrentCustomer(customerToken)
      .then((res) => {
        if (!cancelled) {
          setCustomerUser(res.user);
          localStorage.setItem(CUSTOMER_USER_STORAGE_KEY, JSON.stringify(res.user));
        }
      })
      .catch(() => {
        if (!cancelled) {
          handleCustomerSignOut();
        }
      })
      .finally(() => {
        if (!cancelled) {
          setVerifyingCustomer(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [customerToken, handleCustomerSignOut]);

  const loadCustomerOrders = useCallback(async () => {
    if (!customerToken) {
      setOrders([]);
      setOrdersLoading(false);
      return;
    }
    setOrdersLoading(true);
    setOrdersError(null);
    try {
      const data = await fetchCustomerOrders();
      setOrders(data.orders ?? []);
    } catch (err) {
      setOrdersError(err instanceof Error ? err.message : 'Unable to load your orders.');
    } finally {
      setOrdersLoading(false);
    }
  }, [customerToken]);

  useEffect(() => {
    void loadCustomerOrders();
  }, [loadCustomerOrders]);

  const loadStorefront = useCallback(async (background = false) => {
    if (!background) {
      setLoading(true);
    }
    setError(null);
    try {
      const data = await fetchPublicStorefront();
      setClubs(data.clubs);
      setCategories(data.categories ?? []);
      setProducts(data.products);
      try {
        sessionStorage.setItem(STOREFRONT_CACHE_KEY, JSON.stringify(data));
      } catch {
        // Ignore sessionStorage errors
      }
    } catch (err) {
      if (!background) {
        setError(
          err instanceof Error ? err.message : 'Unable to load the Campus Clubs storefront.'
        );
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadStorefront(Boolean(initialCache));
  }, [loadStorefront, initialCache]);

  // Persist local pickup bag and reconcile against latest live product prices/stock
  useEffect(() => {
    try {
      localStorage.setItem(BAG_STORAGE_KEY, JSON.stringify(bag));
    } catch {
      // Ignore storage quota issues gracefully
    }
  }, [bag]);

  useEffect(() => {
    if (products.length === 0) return;
    const byId = new Map(products.map((p) => [p.id, p]));
    setBag((prev) =>
      prev
        .map((item) => {
          const fresh = byId.get(item.product.id);
          if (!fresh || fresh.stock_quantity <= 0) return null;
          return {
            product: fresh,
            quantity: Math.min(item.quantity, fresh.stock_quantity),
          };
        })
        .filter((item): item is BagItem => item !== null)
    );
  }, [products]);

  const showToast = useCallback((message: string) => {
    setToastMessage(message);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(null), 2200);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  const switchTab = useCallback((tab: StorefrontTab) => {
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleSelectClubFilter = useCallback(
    (clubSlug: string) => {
      setSelectedClubSlug(clubSlug);
      setSelectedCategorySlugs([]);
      setSelectedSubcategories([]);
      switchTab('catalog');
    },
    [switchTab]
  );

  const handleSelectCategoryFilter = useCallback(
    (categorySlug: string) => {
      setSelectedCategorySlugs([categorySlug]);
      setSelectedSubcategories([]);
      setSelectedClubSlug('');
      switchTab('catalog');
    },
    [switchTab]
  );

  const handleApplyCatalogFilters = useCallback(
    (filters: { clubSlug: string; categorySlugs: string[]; subcategories: string[] }) => {
      setSelectedClubSlug(filters.clubSlug);
      setSelectedCategorySlugs(filters.categorySlugs);
      setSelectedSubcategories(filters.subcategories);
    },
    []
  );

  const handleResetCatalogFilters = useCallback(() => {
    setSelectedClubSlug('');
    setSelectedCategorySlugs([]);
    setSelectedSubcategories([]);
    setSearchQuery('');
  }, []);

  const bagQuantities = useMemo(() => {
    const map: Record<string, number> = {};
    for (const item of bag) {
      map[item.product.id] = item.quantity;
    }
    return map;
  }, [bag]);

  const bagCount = useMemo(
    () => bag.reduce((sum, item) => sum + item.quantity, 0),
    [bag]
  );

  const handleAddToBag = useCallback(
    (product: Product, quantityToAdd = 1) => {
      if (product.stock_quantity <= 0) return;
      setBag((prev) => {
        const existing = prev.find((item) => item.product.id === product.id);
        const currentQty = existing ? existing.quantity : 0;
        const nextQty = Math.min(product.stock_quantity, currentQty + quantityToAdd);
        if (nextQty <= currentQty) return prev;
        if (existing) {
          return prev.map((item) =>
            item.product.id === product.id ? { product, quantity: nextQty } : item
          );
        }
        return [...prev, { product, quantity: nextQty }];
      });
      showToast(`Added "${product.title}" to pickup bag`);
    },
    [showToast]
  );

  const handleUpdateBagQuantity = useCallback((productId: string, nextQuantity: number) => {
    setBag((prev) => {
      if (nextQuantity <= 0) {
        return prev.filter((item) => item.product.id !== productId);
      }
      return prev.map((item) =>
        item.product.id === productId
          ? {
              ...item,
              quantity: Math.min(nextQuantity, Math.max(1, item.product.stock_quantity)),
            }
          : item
      );
    });
  }, []);

  const handleRemoveBagItem = useCallback((productId: string) => {
    setBag((prev) => prev.filter((item) => item.product.id !== productId));
  }, []);

  const handleClearBag = useCallback(() => {
    setBag([]);
  }, []);

  const handleOrderUpdated = useCallback((updated: Order) => {
    setOrders((prev) => prev.map((o) => (o.id === updated.id ? updated : o)));
    showToast(`Order ${updated.order_number} updated`);
  }, [showToast]);

  const handlePlaceOrder = useCallback(
    async (details: {
      delivery_type: OrderDeliveryType;
      shipping_address: string;
      contact_phone: string;
      campus_pickup_note: string;
    }) => {
      if (bag.length === 0) return;
      setPlacingOrder(true);
      setOrderError(null);
      try {
        const res = await placeCustomerOrders({
          items: bag.map((item) => ({
            product_id: item.product.id,
            quantity: item.quantity,
          })),
          delivery_type: details.delivery_type,
          shipping_address: details.shipping_address,
          contact_phone: details.contact_phone,
          campus_pickup_note: details.campus_pickup_note,
        });
        const created = res.orders ?? [];
        setOrders((prev) => [...created, ...prev]);
        setBag([]);
        void loadStorefront(true);
        showToast(
          created.length === 1
            ? `Order ${created[0].order_number} placed`
            : `Placed ${created.length} club orders`
        );
        switchTab('orders');
      } catch (err) {
        setOrderError(err instanceof Error ? err.message : 'Failed to place order.');
      } finally {
        setPlacingOrder(false);
      }
    },
    [bag, loadStorefront, showToast, switchTab]
  );

  const featuredProducts = useMemo(() => {
    const spotlighted = products.filter((p) => Boolean(p.is_spotlight));
    return spotlighted.length > 0 ? spotlighted : products.slice(0, 5);
  }, [products]);

  const highlightedDrops = useMemo(() => {
    const highlighted = products.filter((p) => Boolean(p.is_highlighted));
    return highlighted.length > 0 ? highlighted : products.slice(0, 4);
  }, [products]);

  const filteredCatalogProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((product) => {
      if (selectedClubSlug && product.club_slug !== selectedClubSlug) {
        return false;
      }
      if (
        selectedCategorySlugs.length > 0 &&
        !selectedCategorySlugs.includes(product.category_slug)
      ) {
        return false;
      }
      if (
        selectedSubcategories.length > 0 &&
        !selectedSubcategories.includes(product.subcategory)
      ) {
        return false;
      }
      if (q) {
        const hay =
          `${product.title} ${product.description} ${product.club_name} ${product.category_name} ${product.subcategory}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [products, selectedClubSlug, selectedCategorySlugs, selectedSubcategories, searchQuery]);

  return (
    <div className="min-h-screen bg-[#FFFFFF] text-[#0A0A0A] selection:bg-[#0A0A0A] selection:text-[#FFFFFF]">
      <StorefrontHeader
        onLogoClick={() => switchTab('home')}
        onOrdersClick={() => switchTab('orders')}
        onAccountClick={() => switchTab('account')}
        customerUser={customerUser}
        ordersCount={orders.length}
        totalCatalogCount={products.length}
        loading={loading}
      />

      <main className="pb-28 md:pb-32">
        {activeTab === 'home' && (
          <div className="sf-tab-enter">
            <StorefrontHero
              featuredProducts={featuredProducts}
              clubCount={clubs.length}
              loading={loading}
              onInspectProduct={setInspectedProduct}
              onBrowseCatalog={() => switchTab('catalog')}
              onBrowseClubs={() => switchTab('clubs')}
            />

            {/* Highlighted Drops Section — Minimal & Spacious */}
            <section
              aria-label="Highlighted Drops"
              className="mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-20 lg:px-8"
            >
              <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#0A0A0A]/[0.12] pb-5">
                <div>
                  <span className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#737373]">
                    Curated Selection
                  </span>
                  <h2 className="mt-1.5 font-serif text-3xl font-medium text-[#0A0A0A]">
                    Highlighted <span className="italic">Drops</span>
                  </h2>
                </div>

                {products.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedClubSlug('');
                      setSelectedCategorySlugs([]);
                      setSelectedSubcategories([]);
                      switchTab('catalog');
                    }}
                    className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#0A0A0A] underline underline-offset-4 hover:text-[#525252]"
                  >
                    <span>View All ({products.length})</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>

              {error ? (
                <div className="mt-8 border border-[#0A0A0A]/[0.14] bg-[#F7F7F7] p-8 text-center">
                  <p className="font-serif text-xl text-[#0A0A0A]">Could not load drops</p>
                  <p className="mt-1 text-xs text-[#525252]">{error}</p>
                  <button
                    type="button"
                    onClick={() => void loadStorefront(false)}
                    className="mt-4 bg-[#0A0A0A] px-4 py-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#FFFFFF]"
                  >
                    Retry
                  </button>
                </div>
              ) : loading ? (
                <div className="mt-8 grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-4">
                  {Array.from({ length: 4 }).map((_, i) => (
                    <div
                      key={i}
                      className="animate-pulse border border-[#0A0A0A]/[0.12] bg-[#FFFFFF]"
                    >
                      <div className="aspect-[4/5] w-full bg-[#F7F7F7]" />
                      <div className="space-y-2 p-3">
                        <div className="h-2.5 w-14 bg-[#E5E5E5]" />
                        <div className="h-4 w-3/4 bg-[#E5E5E5]" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : highlightedDrops.length === 0 ? (
                <div className="mt-8 border border-[#0A0A0A]/[0.12] bg-[#F7F7F7] px-6 py-16 text-center">
                  <h3 className="font-serif text-2xl text-[#0A0A0A]">
                    Storefront Catalog Is Ready for First Drops
                  </h3>
                  <p className="mx-auto mt-2.5 max-w-md text-xs leading-relaxed text-[#525252]">
                    No student club products have been published yet. Explore craft categories and
                    active campus clubs below.
                  </p>
                  <div className="mt-6 flex flex-wrap justify-center gap-3">
                    <button
                      type="button"
                      onClick={() => switchTab('clubs')}
                      className="border border-[#0A0A0A] bg-[#FFFFFF] px-5 py-2.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#0A0A0A] hover:bg-[#0A0A0A] hover:text-[#FFFFFF]"
                    >
                      View Active Clubs
                    </button>
                    {!customerUser && (
                      <button
                        type="button"
                        onClick={() => switchTab('account')}
                        className="bg-[#0A0A0A] px-5 py-2.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#FFFFFF] hover:bg-[#262626]"
                      >
                        Member Sign In
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <div className="mt-8 grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-4">
                  {highlightedDrops.map((product) => (
                    <ProductCard
                      key={product.id}
                      product={product}
                      onInspect={setInspectedProduct}
                      onQuickAdd={(p) => handleAddToBag(p, 1)}
                      inBagQuantity={bagQuantities[product.id] ?? 0}
                    />
                  ))}
                </div>
              )}
            </section>

            {/* Minimal Shop by Category Index */}
            {categories.length > 0 && (
              <section
                aria-label="Shop by Category"
                className="border-t border-[#0A0A0A]/[0.12] bg-[#FFFFFF]"
              >
                <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-20 lg:px-8">
                  <div className="flex flex-wrap items-end justify-between gap-4 pb-6">
                    <div>
                      <span className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#737373]">
                        Disciplines
                      </span>
                      <h2 className="mt-1.5 font-serif text-2xl font-medium text-[#0A0A0A] sm:text-3xl">
                        Browse by <span className="italic">Category</span>
                      </h2>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedCategorySlugs([]);
                        setSelectedSubcategories([]);
                        switchTab('catalog');
                      }}
                      className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#0A0A0A] underline underline-offset-4 hover:text-[#525252]"
                    >
                      <span>Explore All</span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 sm:gap-5 lg:grid-cols-6">
                    {categories.map((cat, idx) => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => handleSelectCategoryFilter(cat.slug)}
                        className="group flex flex-col justify-between border border-[#0A0A0A]/[0.12] bg-[#F7F7F7]/60 p-5 text-left transition-colors hover:border-[#0A0A0A] hover:bg-[#FFFFFF]"
                      >
                        <div className="flex items-center justify-between text-[10px] uppercase tracking-[0.08em] text-[#737373]">
                          <span className="font-serif text-sm italic text-[#525252] tabular-nums">
                            {String(idx + 1).padStart(2, '0')}
                          </span>
                          <span className="tabular-nums">{cat.published_count}</span>
                        </div>
                        <p className="mt-5 font-serif text-lg font-medium leading-snug text-[#0A0A0A]">
                          {cat.name}
                        </p>
                      </button>
                    ))}
                  </div>
                </div>
              </section>
            )}

            {/* Spacious Active Clubs Strip */}
            <section
              aria-label="Active Clubs Strip"
              className="border-t border-[#0A0A0A]/[0.12] bg-[#F7F7F7]"
            >
              <div className="mx-auto max-w-5xl px-4 py-14 sm:px-6 sm:py-20 lg:px-8">
                <div className="flex flex-wrap items-end justify-between gap-4 pb-6">
                  <div>
                    <span className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#737373]">
                      Collectives
                    </span>
                    <h2 className="mt-1.5 font-serif text-2xl font-medium text-[#0A0A0A] sm:text-3xl">
                      Active Campus <span className="italic">Clubs</span>
                    </h2>
                  </div>

                  <button
                    type="button"
                    onClick={() => switchTab('clubs')}
                    className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#0A0A0A] underline underline-offset-4 hover:text-[#525252]"
                  >
                    <span>All Clubs</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>

                {clubs.length === 0 && !loading ? (
                  <p className="border border-[#0A0A0A]/[0.12] bg-[#FFFFFF] p-6 text-xs text-[#525252]">
                    No active clubs are currently listed.
                  </p>
                ) : (
                  <div className="grid grid-cols-2 gap-3.5 sm:gap-6">
                    {clubs.map((club, index) => (
                      <ClubSquareCard
                        key={club.id}
                        club={club}
                        index={index}
                        onSelect={handleSelectClubFilter}
                      />
                    ))}
                  </div>
                )}
              </div>
            </section>
          </div>
        )}

        {activeTab === 'catalog' && (
          <CatalogView
            products={filteredCatalogProducts}
            allProducts={products}
            clubs={clubs}
            categories={categories}
            selectedClubSlug={selectedClubSlug}
            selectedCategorySlugs={selectedCategorySlugs}
            selectedSubcategories={selectedSubcategories}
            searchQuery={searchQuery}
            loading={loading}
            error={error}
            bagQuantities={bagQuantities}
            onApplyFilters={handleApplyCatalogFilters}
            onResetFilters={handleResetCatalogFilters}
            onSearchChange={setSearchQuery}
            onInspectProduct={setInspectedProduct}
            onQuickAdd={(p) => handleAddToBag(p, 1)}
            onRetry={() => void loadStorefront(false)}
            onGoToClubs={() => switchTab('clubs')}
          />
        )}

        {activeTab === 'clubs' && (
          <ClubsView
            clubs={clubs}
            loading={loading}
            error={error}
            onSelectClub={handleSelectClubFilter}
            onRetry={() => void loadStorefront(false)}
          />
        )}

        {activeTab === 'bag' && (
          <BagView
            items={bag}
            customerUser={customerUser}
            placingOrder={placingOrder}
            orderError={orderError}
            onUpdateQuantity={handleUpdateBagQuantity}
            onRemoveItem={handleRemoveBagItem}
            onClearBag={handleClearBag}
            onInspectProduct={setInspectedProduct}
            onBrowseCatalog={() => switchTab('catalog')}
            onGoToAccount={() => switchTab('account')}
            onPlaceOrder={handlePlaceOrder}
          />
        )}

        {activeTab === 'orders' && (
          <OrdersView
            customerUser={customerUser}
            orders={orders}
            loading={ordersLoading}
            error={ordersError}
            onRefresh={() => void loadCustomerOrders()}
            onOrderUpdated={handleOrderUpdated}
            onGoToSignIn={() => switchTab('account')}
            onBrowseCatalog={() => switchTab('catalog')}
          />
        )}

        {activeTab === 'account' && (
          <AccountView
            customerUser={customerUser}
            verifyingSession={verifyingCustomer}
            bagCount={bagCount}
            ordersCount={orders.length}
            onAuthSuccess={handleCustomerAuthSuccess}
            onProfileUpdated={handleCustomerProfileUpdated}
            onSignOut={() => {
              handleCustomerSignOut();
              setToastMessage('Signed out');
            }}
            onBrowseCatalog={() => switchTab('catalog')}
            onOpenBag={() => switchTab('bag')}
            onOpenOrders={() => switchTab('orders')}
          />
        )}
      </main>

      {/* Monochrome Add-to-Bag Toast */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-none fixed bottom-20 left-1/2 z-50 flex max-w-[calc(100vw-2rem)] -translate-x-1/2 items-center gap-2 border border-[#FFFFFF]/15 bg-[#0A0A0A] px-4 py-2 text-[11px] font-medium uppercase tracking-[0.08em] text-[#FFFFFF] shadow-lg md:bottom-24"
        >
          <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span className="truncate">{toastMessage}</span>
        </div>
      )}

      <BottomTabNav
        activeTab={activeTab}
        onSelectTab={switchTab}
        bagCount={bagCount}
        ordersCount={orders.length}
      />

      <ProductDetailModal
        product={inspectedProduct}
        inBagQuantity={inspectedProduct ? bagQuantities[inspectedProduct.id] ?? 0 : 0}
        onClose={() => setInspectedProduct(null)}
        onAddToBag={handleAddToBag}
      />
    </div>
  );
};
