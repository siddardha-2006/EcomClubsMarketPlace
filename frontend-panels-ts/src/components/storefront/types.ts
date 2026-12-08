import type { Product } from '../../types/models';

export type StorefrontTab = 'home' | 'catalog' | 'clubs' | 'bag' | 'orders' | 'account';

export interface BagItem {
  product: Product;
  quantity: number;
}

export function formatCurrency(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return `₹${safe.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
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
