import type { Product } from '../../types/models';

export type StorefrontTab = 'home' | 'catalog' | 'clubs' | 'bag' | 'orders' | 'account';

export interface BagItem {
  product: Product;
  quantity: number;
}

export function formatCurrency(amount: number): string {
  return `$${Number.isFinite(amount) ? amount.toFixed(2) : '0.00'}`;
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
