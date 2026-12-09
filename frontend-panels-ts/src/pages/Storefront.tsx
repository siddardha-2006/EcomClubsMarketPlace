import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Check } from 'lucide-react';
import {
  CUSTOMER_TOKEN_STORAGE_KEY,
  CUSTOMER_USER_STORAGE_KEY,
  fetchCurrentCustomer,
  fetchCustomerOrders,
  fetchPublicStorefrontConditional,
  placeCustomerOrders,
} from '../api/apiClient';
import { AccountView } from '../components/storefront/AccountView';
import { BagView } from '../components/storefront/BagView';
import { BottomTabNav } from '../components/storefront/BottomTabNav';
import { CatalogView, type CatalogSortOption } from '../components/storefront/CatalogView';
import { ClubSquareCard } from '../components/storefront/ClubSquareCard';
import { ClubsView } from '../components/storefront/ClubsView';
import { FeaturedCategoriesStrip } from '../components/storefront/FeaturedCategoriesStrip';
import { OrdersView } from '../components/storefront/OrdersView';
import { ProductCard } from '../components/storefront/ProductCard';
import { ProductDetailModal } from '../components/storefront/ProductDetailModal';
import { StorefrontFooter } from '../components/storefront/StorefrontFooter';
import { StorefrontHeader } from '../components/storefront/StorefrontHeader';
import { StorefrontHero } from '../components/storefront/StorefrontHero';
import {
  getProductImages,
  type BagItem,
  type ProductCustomizationSelection,
  type StorefrontTab,
  type SuperCategoryFilter,
} from '../components/storefront/types';
import type {
  Order,
  OrderDeliveryType,
  Product,
  PublicArtist,
  PublicCategory,
  PublicClub,
  User,
} from '../types/models';

const BAG_STORAGE_KEY = 'campus_clubs_storefront_bag_v1';
const WISHLIST_STORAGE_KEY = 'campus_clubs_storefront_wishlist_v1';
const STOREFRONT_CACHE_KEY = 'campus_clubs_storefront_swr_v2';
const AUTO_SYNC_INTERVAL_MS = 20000;

function readInitialWishlist(): string[] {
  try {
    const raw = localStorage.getItem(WISHLIST_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

interface CachedStorefront {
  clubs: PublicClub[];
  categories: PublicCategory[];
  products: Product[];
  artists?: PublicArtist[];
  etag?: string | null;
  savedAt?: number;
}

function readCachedStorefront(): CachedStorefront | null {
  try {
    const raw = localStorage.getItem(STOREFRONT_CACHE_KEY);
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
    return parsed
      .filter(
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
      )
      .map((entry) => ({
        ...entry,
        lineId: entry.lineId || entry.product.id,
      }));
  } catch {
    return [];
  }
}

interface FullscreenDocument extends Document {
  webkitFullscreenEnabled?: boolean;
  webkitFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => Promise<void> | void;
}

interface FullscreenElement extends HTMLElement {
  webkitRequestFullscreen?: () => Promise<void> | void;
}

function getFullscreenElement(): Element | null {
  const doc = document as FullscreenDocument;
  return doc.fullscreenElement ?? doc.webkitFullscreenElement ?? null;
}

async function enterFullscreenSafely(): Promise<boolean> {
  if (getFullscreenElement()) return true;
  const el = document.documentElement as FullscreenElement;
  try {
    if (typeof el.requestFullscreen === 'function') {
      await el.requestFullscreen({ navigationUI: 'hide' });
      return true;
    }
    if (typeof el.webkitRequestFullscreen === 'function') {
      await el.webkitRequestFullscreen();
      return true;
    }
  } catch {
    // Browsers block automatic fullscreen before the first user interaction
  }
  return false;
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
  const [artists, setArtists] = useState<PublicArtist[]>(() => initialCache?.artists ?? []);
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
  const [selectedSuperCategory, setSelectedSuperCategory] = useState<SuperCategoryFilter>('all');
  const [selectedArtistId, setSelectedArtistId] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [sortBy, setSortBy] = useState<CatalogSortOption>('featured');
  const [wishlistOnly, setWishlistOnly] = useState<boolean>(false);
  const [homeCategoryTab, setHomeCategoryTab] = useState<string>('');
  const [wishlistIds, setWishlistIds] = useState<string[]>(readInitialWishlist);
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

  // Attempt fullscreen on open/reload and automatically on first real tap/click in mobile/desktop views
  useEffect(() => {
    const el = document.documentElement as FullscreenElement;
    const standaloneMedia = window.matchMedia('(display-mode: fullscreen)');
    const supported = Boolean(
      typeof el.requestFullscreen === 'function' ||
        typeof el.webkitRequestFullscreen === 'function'
    );

    const updateFullscreenClass = () => {
      const active = Boolean(getFullscreenElement()) || standaloneMedia.matches;
      document.documentElement.classList.toggle('sf-fullscreen-active', active);
      return active;
    };

    let completedThisLoad = updateFullscreenClass();

    const removeGestureListeners = () => {
      window.removeEventListener('click', handleFirstTap, true);
      window.removeEventListener('keydown', handleFirstTap, true);
    };

    const syncFullscreenState = () => {
      const active = updateFullscreenClass();
      if (active) {
        completedThisLoad = true;
        removeGestureListeners();
      }
    };

    const handleFirstTap = () => {
      if (completedThisLoad || getFullscreenElement()) {
        completedThisLoad = true;
        removeGestureListeners();
        return;
      }
      void enterFullscreenSafely().then((entered) => {
        if (entered) {
          completedThisLoad = true;
          updateFullscreenClass();
          removeGestureListeners();
        }
      });
    };

    document.addEventListener('fullscreenchange', syncFullscreenState);
    document.addEventListener('webkitfullscreenchange', syncFullscreenState);
    standaloneMedia.addEventListener('change', syncFullscreenState);

    if (supported && !completedThisLoad) {
      void enterFullscreenSafely().then((entered) => {
        if (entered) {
          completedThisLoad = true;
          updateFullscreenClass();
          return;
        }
        if (!completedThisLoad && !getFullscreenElement()) {
          window.addEventListener('click', handleFirstTap, { capture: true, passive: true });
          window.addEventListener('keydown', handleFirstTap, { capture: true, passive: true });
        }
      });
    }

    return () => {
      removeGestureListeners();
      document.removeEventListener('fullscreenchange', syncFullscreenState);
      document.removeEventListener('webkitfullscreenchange', syncFullscreenState);
      standaloneMedia.removeEventListener('change', syncFullscreenState);
      document.documentElement.classList.remove('sf-fullscreen-active');
    };
  }, []);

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

  const etagRef = useRef<string | null>(initialCache?.etag ?? null);
  const lastSyncAtRef = useRef<number>(0);
  const syncInFlightRef = useRef<boolean>(false);
  const hasLoadedOnceRef = useRef<boolean>(Boolean(initialCache));
  const knownProductIdsRef = useRef<Set<string>>(
    new Set((initialCache?.products ?? []).map((p) => p.id))
  );

  const loadStorefront = useCallback(async (background = false, force = false) => {
    if (syncInFlightRef.current) return;
    if (background && !force && Date.now() - lastSyncAtRef.current < 4000) {
      return;
    }

    syncInFlightRef.current = true;
    if (!background) {
      setLoading(true);
    }
    setError(null);
    try {
      const result = await fetchPublicStorefrontConditional({}, etagRef.current);
      lastSyncAtRef.current = Date.now();

      if (result.notModified || !result.data) {
        return;
      }

      const data = result.data;
      const nextIds = new Set(data.products.map((p) => p.id));
      const addedCount = hasLoadedOnceRef.current
        ? data.products.filter((p) => !knownProductIdsRef.current.has(p.id)).length
        : 0;

      knownProductIdsRef.current = nextIds;
      hasLoadedOnceRef.current = true;
      etagRef.current = result.etag ?? null;

      setClubs(data.clubs);
      setCategories(data.categories ?? []);
      setProducts(data.products);
      setArtists(data.artists ?? []);

      try {
        localStorage.setItem(
          STOREFRONT_CACHE_KEY,
          JSON.stringify({
            clubs: data.clubs,
            categories: data.categories ?? [],
            products: data.products,
            artists: data.artists ?? [],
            etag: result.etag ?? null,
            savedAt: Date.now(),
          })
        );
      } catch {
        // Ignore localStorage quota issues
      }

      if (background && addedCount > 0) {
        setToastMessage(
          addedCount === 1 ? '1 new drop added to catalog' : `${addedCount} new drops added`
        );
      }
    } catch (err) {
      if (!background) {
        setError(
          err instanceof Error ? err.message : 'Unable to load the Campus Clubs storefront.'
        );
      }
    } finally {
      syncInFlightRef.current = false;
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadStorefront(Boolean(initialCache), true);
  }, [loadStorefront, initialCache]);

  // Automatic live updates without manual page refresh: poll when visible + sync on focus/unlock/reconnect
  useEffect(() => {
    const syncWhenVisible = () => {
      if (document.visibilityState === 'visible') {
        void loadStorefront(true);
        if (customerToken) {
          void loadCustomerOrders();
        }
      }
    };

    const intervalId = window.setInterval(syncWhenVisible, AUTO_SYNC_INTERVAL_MS);
    document.addEventListener('visibilitychange', syncWhenVisible);
    window.addEventListener('focus', syncWhenVisible);
    window.addEventListener('online', syncWhenVisible);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', syncWhenVisible);
      window.removeEventListener('focus', syncWhenVisible);
      window.removeEventListener('online', syncWhenVisible);
    };
  }, [loadStorefront, loadCustomerOrders, customerToken]);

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
            ...item,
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
      setSelectedArtistId('');
      setWishlistOnly(false);
      switchTab('catalog');
    },
    [switchTab]
  );

  const handleSelectCategoryFilter = useCallback(
    (categorySlug: string) => {
      setSelectedCategorySlugs([categorySlug]);
      setSelectedSubcategories([]);
      setSelectedClubSlug('');
      setSelectedArtistId('');
      setWishlistOnly(false);
      switchTab('catalog');
    },
    [switchTab]
  );

  const handleApplyCatalogFilters = useCallback(
    (filters: {
      clubSlug: string;
      categorySlugs: string[];
      subcategories: string[];
      superCategory: SuperCategoryFilter;
      artistId: string;
    }) => {
      setSelectedClubSlug(filters.clubSlug);
      setSelectedCategorySlugs(filters.categorySlugs);
      setSelectedSubcategories(filters.subcategories);
      setSelectedSuperCategory(filters.superCategory);
      setSelectedArtistId(filters.artistId);
    },
    []
  );

  const handleResetCatalogFilters = useCallback(() => {
    setSelectedClubSlug('');
    setSelectedCategorySlugs([]);
    setSelectedSubcategories([]);
    setSelectedSuperCategory('all');
    setSelectedArtistId('');
    setSearchQuery('');
    setWishlistOnly(false);
  }, []);

  const handleOpenWishlist = useCallback(() => {
    setSelectedClubSlug('');
    setSelectedCategorySlugs([]);
    setSelectedSubcategories([]);
    setSelectedSuperCategory('all');
    setSelectedArtistId('');
    setSearchQuery('');
    setWishlistOnly(true);
    switchTab('catalog');
  }, [switchTab]);

  const handleHeaderSearchSubmit = useCallback(
    (q: string) => {
      setSearchQuery(q);
      setWishlistOnly(false);
      switchTab('catalog');
    },
    [switchTab]
  );

  useEffect(() => {
    try {
      localStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify(wishlistIds));
    } catch {
      // Ignore storage quota issues
    }
  }, [wishlistIds]);

  const handleToggleWishlist = useCallback(
    (product: Product) => {
      setWishlistIds((prev) => {
        const exists = prev.includes(product.id);
        const next = exists ? prev.filter((id) => id !== product.id) : [product.id, ...prev];
        showToast(exists ? `Removed "${product.title}" from saved` : `Saved "${product.title}" to wishlist`);
        return next;
      });
    },
    [showToast]
  );

  const bagQuantities = useMemo(() => {
    const map: Record<string, number> = {};
    for (const item of bag) {
      map[item.product.id] = (map[item.product.id] ?? 0) + item.quantity;
    }
    return map;
  }, [bag]);

  const bagCount = useMemo(
    () => bag.reduce((sum, item) => sum + item.quantity, 0),
    [bag]
  );

  const handleAddToBag = useCallback(
    (
      product: Product,
      quantityToAdd = 1,
      customization?: ProductCustomizationSelection
    ) => {
      if (product.stock_quantity <= 0) return;
      const lineId = product.is_customizable
        ? `${product.id}::${customization?.artistId ?? 'any'}::${
            customization?.customizationNote ?? ''
          }::${customization?.referenceImageUrl ?? ''}`
        : product.id;

      setBag((prev) => {
        const totalInBagForProduct = prev
          .filter((i) => i.product.id === product.id)
          .reduce((sum, i) => sum + i.quantity, 0);
        const remaining = Math.max(0, product.stock_quantity - totalInBagForProduct);
        if (remaining <= 0) return prev;
        const addQty = Math.min(quantityToAdd, remaining);

        const existing = prev.find((item) => item.lineId === lineId);
        if (existing) {
          return prev.map((item) =>
            item.lineId === lineId
              ? { ...item, product, quantity: item.quantity + addQty }
              : item
          );
        }
        return [
          ...prev,
          {
            lineId,
            product,
            quantity: addQty,
            artistId: customization?.artistId ?? null,
            artistName: customization?.artistName ?? '',
            customizationNote: customization?.customizationNote ?? '',
            referenceImageUrl: customization?.referenceImageUrl ?? null,
          },
        ];
      });
      showToast(`Added "${product.title}" to pickup bag`);
    },
    [showToast]
  );

  const handleUpdateBagQuantity = useCallback((lineId: string, nextQuantity: number) => {
    setBag((prev) => {
      if (nextQuantity <= 0) {
        return prev.filter((item) => item.lineId !== lineId);
      }
      const target = prev.find((i) => i.lineId === lineId);
      if (!target) return prev;
      const otherQtyForSameProduct = prev
        .filter((i) => i.lineId !== lineId && i.product.id === target.product.id)
        .reduce((sum, i) => sum + i.quantity, 0);
      const maxForLine = Math.max(1, target.product.stock_quantity - otherQtyForSameProduct);

      return prev.map((item) =>
        item.lineId === lineId
          ? {
              ...item,
              quantity: Math.min(nextQuantity, maxForLine),
            }
          : item
      );
    });
  }, []);

  const handleRemoveBagItem = useCallback((lineId: string) => {
    setBag((prev) => prev.filter((item) => item.lineId !== lineId));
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
            artist_id: item.artistId ?? null,
            customization_note: item.customizationNote ?? '',
            reference_image_url: item.referenceImageUrl ?? null,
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
    const base = highlighted.length > 0 ? highlighted : products;
    if (!homeCategoryTab) {
      return base.slice(0, 8);
    }
    return products.filter((p) => p.category_slug === homeCategoryTab).slice(0, 8);
  }, [products, homeCategoryTab]);

  const categoryPreviewImages = useMemo(() => {
    const map: Record<string, string> = {};
    for (const p of products) {
      if (!p.category_slug || map[p.category_slug]) continue;
      const imgs = getProductImages(p);
      if (imgs[0]) {
        map[p.category_slug] = imgs[0];
      }
    }
    return map;
  }, [products]);

  const filteredCatalogProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = products.filter((product) => {
      if (wishlistOnly && !wishlistIds.includes(product.id)) {
        return false;
      }
      if (selectedSuperCategory === 'customizable' && !product.is_customizable) {
        return false;
      }
      if (selectedSuperCategory === 'non_customizable' && product.is_customizable) {
        return false;
      }
      if (
        selectedArtistId &&
        !(product.artists ?? []).some((a) => a.id === selectedArtistId)
      ) {
        return false;
      }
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

    if (sortBy === 'price_asc') {
      return [...filtered].sort((a, b) => a.price - b.price);
    }
    if (sortBy === 'price_desc') {
      return [...filtered].sort((a, b) => b.price - a.price);
    }
    if (sortBy === 'newest') {
      return [...filtered].sort(
        (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      );
    }
    return filtered;
  }, [
    products,
    selectedSuperCategory,
    selectedArtistId,
    selectedClubSlug,
    selectedCategorySlugs,
    selectedSubcategories,
    searchQuery,
    wishlistOnly,
    wishlistIds,
    sortBy,
  ]);

  return (
    <div
      className="min-h-dvh bg-[#FFFFFF] text-[#0A0A0A] selection:bg-[#0A0A0A] selection:text-[#FFFFFF]"
      style={{
        paddingTop: 'var(--sf-fs-top)',
        paddingLeft: 'var(--sf-fs-side)',
        paddingRight: 'var(--sf-fs-side)',
        paddingBottom: 'var(--sf-fs-bottom)',
      }}
    >
      {/* 4-sided outer cushion + crisp monochrome border shown only in fullscreen */}
      <div aria-hidden="true" className="sf-fs-frame pointer-events-none">
        <div
          className="fixed inset-x-0 top-0 z-[31] bg-[#F7F7F7]"
          style={{ height: 'var(--sf-fs-top)' }}
        />
        <div
          className="fixed inset-x-0 bottom-0 z-[31] bg-[#F7F7F7]"
          style={{ height: 'var(--sf-fs-bottom)' }}
        />
        <div
          className="fixed inset-y-0 left-0 z-[31] bg-[#F7F7F7]"
          style={{ width: 'var(--sf-fs-side)' }}
        />
        <div
          className="fixed inset-y-0 right-0 z-[31] bg-[#F7F7F7]"
          style={{ width: 'var(--sf-fs-side)' }}
        />
        <div
          className="fixed z-[32] border border-[#0A0A0A]/25"
          style={{
            top: 'var(--sf-fs-top)',
            left: 'var(--sf-fs-side)',
            right: 'var(--sf-fs-side)',
            bottom: 'var(--sf-fs-bottom)',
          }}
        />
      </div>

      <StorefrontHeader
        onLogoClick={() => switchTab('home')}
        onOrdersClick={() => switchTab('orders')}
        onAccountClick={() => switchTab('account')}
        onSelectTab={switchTab}
        onSelectCategory={handleSelectCategoryFilter}
        onSelectClub={handleSelectClubFilter}
        onOpenWishlist={handleOpenWishlist}
        onSearchSubmit={handleHeaderSearchSubmit}
        customerUser={customerUser}
        clubs={clubs}
        categories={categories}
        ordersCount={orders.length}
        bagCount={bagCount}
        wishlistCount={wishlistIds.length}
        totalCatalogCount={products.length}
        searchQuery={searchQuery}
        loading={loading}
      />

      <main className="pb-24 md:pb-28">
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

            {/* Featured Categories Continuous Auto-Scroll & Swipe Strip */}
            {categories.length > 0 && (
              <FeaturedCategoriesStrip
                categories={categories}
                categoryPreviewImages={categoryPreviewImages}
                onSelectCategory={handleSelectCategoryFilter}
                onExploreAll={() => {
                  setSelectedCategorySlugs([]);
                  setSelectedSubcategories([]);
                  setWishlistOnly(false);
                  switchTab('catalog');
                }}
              />
            )}

            {/* New & Highlighted Section with Elan-style Inline Category Switcher Tabs */}
            <section
              aria-label="New and Highlighted Drops"
              className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-16 lg:px-8"
            >
              <div className="flex flex-wrap items-end justify-between gap-4 pb-4">
                <div>
                  <span className="text-[10px] font-medium uppercase tracking-[0.1em] text-[#737373]">
                    Curated Drops
                  </span>
                  <h2 className="mt-1 font-serif text-2xl font-medium text-[#0A0A0A] sm:text-3xl">
                    New &amp; <span className="italic">Popular</span>
                  </h2>
                </div>

                {products.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedClubSlug('');
                      setSelectedCategorySlugs([]);
                      setSelectedSubcategories([]);
                      setWishlistOnly(false);
                      switchTab('catalog');
                    }}
                    className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-[#0A0A0A] underline underline-offset-4 hover:text-[#525252] sm:text-[11px]"
                  >
                    <span>Shop All ({products.length})</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>

              {/* Inline Category Switcher Tabs */}
              {categories.length > 0 && products.length > 0 && (
                <div className="sf-no-scrollbar -mx-4 mb-6 flex items-center gap-2 overflow-x-auto border-b border-[#0A0A0A]/[0.1] px-4 pb-3 sm:mx-0 sm:px-0">
                  <button
                    type="button"
                    onClick={() => setHomeCategoryTab('')}
                    className={`shrink-0 border px-3.5 py-1.5 text-[10px] font-semibold uppercase tracking-[0.08em] transition-colors ${
                      homeCategoryTab === ''
                        ? 'border-[#0A0A0A] bg-[#0A0A0A] text-[#FFFFFF]'
                        : 'border-[#0A0A0A]/15 bg-[#FFFFFF] text-[#525252] hover:border-[#0A0A0A] hover:text-[#0A0A0A]'
                    }`}
                  >
                    All
                  </button>
                  {categories.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setHomeCategoryTab(cat.slug)}
                      className={`shrink-0 border px-3.5 py-1.5 text-[10px] font-semibold uppercase tracking-[0.08em] transition-colors ${
                        homeCategoryTab === cat.slug
                          ? 'border-[#0A0A0A] bg-[#0A0A0A] text-[#FFFFFF]'
                          : 'border-[#0A0A0A]/15 bg-[#FFFFFF] text-[#525252] hover:border-[#0A0A0A] hover:text-[#0A0A0A]'
                      }`}
                    >
                      {cat.name}
                    </button>
                  ))}
                </div>
              )}

              {error ? (
                <div className="mt-6 border border-[#0A0A0A]/[0.14] bg-[#F7F7F7] p-8 text-center">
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
                <div className="mt-4 grid grid-cols-2 gap-3.5 sm:gap-6 lg:grid-cols-4">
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
                <div className="mt-4 border border-[#0A0A0A]/[0.12] bg-[#F7F7F7] px-6 py-12 text-center">
                  <h3 className="font-serif text-2xl text-[#0A0A0A]">
                    {homeCategoryTab
                      ? 'No Drops In This Category Yet'
                      : 'Storefront Catalog Is Ready for First Drops'}
                  </h3>
                  <p className="mx-auto mt-2 max-w-md text-xs leading-relaxed text-[#525252]">
                    {homeCategoryTab
                      ? 'Try switching tabs above or browse the full catalog.'
                      : 'No student club products have been published yet. Explore active campus clubs below.'}
                  </p>
                  <div className="mt-5 flex flex-wrap justify-center gap-3">
                    {homeCategoryTab ? (
                      <button
                        type="button"
                        onClick={() => setHomeCategoryTab('')}
                        className="bg-[#0A0A0A] px-5 py-2.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#FFFFFF]"
                      >
                        Show All Highlights
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => switchTab('clubs')}
                        className="border border-[#0A0A0A] bg-[#FFFFFF] px-5 py-2.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#0A0A0A] hover:bg-[#0A0A0A] hover:text-[#FFFFFF]"
                      >
                        View Active Clubs
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <div className="mt-5 grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-4">
                  {highlightedDrops.map((product) => (
                    <ProductCard
                      key={product.id}
                      product={product}
                      onInspect={setInspectedProduct}
                      onQuickAdd={(p) => handleAddToBag(p, 1)}
                      inBagQuantity={bagQuantities[product.id] ?? 0}
                      isWishlisted={wishlistIds.includes(product.id)}
                      onToggleWishlist={handleToggleWishlist}
                    />
                  ))}
                </div>
              )}
            </section>

            {/* Spacious Active Clubs Strip (2-per-row square cards with logos) */}
            <section
              aria-label="Active Clubs Strip"
              className="border-t border-[#0A0A0A]/[0.12] bg-[#F7F7F7]"
            >
              <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
                <div className="flex flex-wrap items-end justify-between gap-4 pb-6">
                  <div>
                    <span className="text-[10px] font-medium uppercase tracking-[0.1em] text-[#737373]">
                      Collectives
                    </span>
                    <h2 className="mt-1 font-serif text-2xl font-medium text-[#0A0A0A] sm:text-3xl">
                      Active Campus <span className="italic">Clubs</span>
                    </h2>
                  </div>

                  <button
                    type="button"
                    onClick={() => switchTab('clubs')}
                    className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-[#0A0A0A] underline underline-offset-4 hover:text-[#525252] sm:text-[11px]"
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
                  <div className="grid grid-cols-2 gap-4 sm:gap-6">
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
            artists={artists}
            selectedClubSlug={selectedClubSlug}
            selectedCategorySlugs={selectedCategorySlugs}
            selectedSubcategories={selectedSubcategories}
            selectedSuperCategory={selectedSuperCategory}
            selectedArtistId={selectedArtistId}
            searchQuery={searchQuery}
            sortBy={sortBy}
            wishlistOnly={wishlistOnly}
            wishlistIds={wishlistIds}
            loading={loading}
            error={error}
            bagQuantities={bagQuantities}
            onApplyFilters={handleApplyCatalogFilters}
            onSelectSuperCategory={setSelectedSuperCategory}
            onSelectArtistFilter={setSelectedArtistId}
            onResetFilters={handleResetCatalogFilters}
            onSearchChange={setSearchQuery}
            onSortChange={setSortBy}
            onToggleWishlistOnly={() => setWishlistOnly((prev) => !prev)}
            onToggleWishlist={handleToggleWishlist}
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
            onRatingSaved={() => void loadStorefront(true, true)}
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

        <StorefrontFooter
          categories={categories}
          wishlistCount={wishlistIds.length}
          onNavigateTab={switchTab}
          onSelectCategory={handleSelectCategoryFilter}
          onOpenWishlist={handleOpenWishlist}
        />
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
        ordersCount={orders.length}
        customerUser={customerUser}
      />

      <ProductDetailModal
        product={inspectedProduct}
        inBagQuantity={inspectedProduct ? bagQuantities[inspectedProduct.id] ?? 0 : 0}
        isWishlisted={inspectedProduct ? wishlistIds.includes(inspectedProduct.id) : false}
        onToggleWishlist={handleToggleWishlist}
        onClose={() => setInspectedProduct(null)}
        onAddToBag={handleAddToBag}
      />
    </div>
  );
};
