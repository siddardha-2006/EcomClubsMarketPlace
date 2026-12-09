import type { Product } from '../../types/models';

export type StorefrontTab = 'home' | 'catalog' | 'clubs' | 'bag' | 'orders' | 'account';

export type SuperCategoryFilter = 'all' | 'customizable' | 'non_customizable';

export interface ProductCustomizationSelection {
  artistId?: string | null;
  artistName?: string;
  customizationNote?: string;
  referenceImageUrl?: string | null;
}

export interface BagItem {
  lineId: string;
  product: Product;
  quantity: number;
  artistId?: string | null;
  artistName?: string;
  customizationNote?: string;
  referenceImageUrl?: string | null;
}

export function formatCurrency(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return `₹${safe.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export interface DiscountMetrics {
  hasDiscount: boolean;
  originalPrice: number;
  sellingPrice: number;
  savingsAmount: number;
  discountPercent: number;
}

export function getDiscountMetrics(
  price: number,
  originalPrice?: number | null
): DiscountMetrics {
  const selling = Number.isFinite(price) ? price : 0;
  const actual =
    originalPrice !== null && originalPrice !== undefined && Number.isFinite(originalPrice)
      ? originalPrice
      : 0;
  const hasDiscount = actual > selling && actual > 0;
  const savingsAmount = hasDiscount ? Math.max(0, actual - selling) : 0;
  const discountPercent = hasDiscount ? Math.max(1, Math.round((savingsAmount / actual) * 100)) : 0;

  return {
    hasDiscount,
    originalPrice: actual,
    sellingPrice: selling,
    savingsAmount,
    discountPercent,
  };
}

export function getProductImages(product: Product): string[] {
  const unique: string[] = [];
  if (Array.isArray(product.image_urls)) {
    for (const url of product.image_urls) {
      const trimmed = url?.trim();
      if (trimmed && !unique.includes(trimmed)) {
        unique.push(trimmed);
      }
    }
  }
  if (unique.length === 0 && product.thumbnail_url?.trim()) {
    unique.push(product.thumbnail_url.trim());
  }
  return unique;
}
