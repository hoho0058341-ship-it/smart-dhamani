import { useEffect, useState } from 'react';
import { doc, onSnapshot } from 'firebase/firestore';
import { db } from '../firebase';
import type { Warranty } from '../types/warranty';
import {
  PRODUCT_IMAGE_SECTORS,
  type ProductImageEntry,
  type ProductImageSector,
} from './productImagesData';

export type { ProductImageEntry, ProductImageSector };
export { PRODUCT_IMAGE_SECTORS };

/**
 * Product-image library (v121): the merchant picks/confirms a real
 * product photo at issuance; it is stored on the warranty record
 * (productImageId + productImageUrl) so it travels with the warranty
 * through acceptance, transfer and claims. The built-in library below
 * is merged live with the cloud table config/productImages, so a new
 * product is one cloud row — no app update. Until the rules allow the
 * read (or the doc is seeded), the built-in library alone applies.
 */

let cloudEntries: ProductImageEntry[] = [];
let watchStarted = false;
const listeners = new Set<() => void>();

function parseCloudEntries(raw: unknown): ProductImageEntry[] {
  if (!raw || typeof raw !== 'object') return [];
  const data = raw as Record<string, unknown>;
  const list = Array.isArray(data.products)
    ? data.products
    : Array.isArray(data.items)
      ? data.items
      : Array.isArray(data.entries)
        ? data.entries
        : [];
  const out: ProductImageEntry[] = [];
  for (const item of list) {
    if (!item || typeof item !== 'object') continue;
    const e = item as Record<string, unknown>;
    const id = typeof e.id === 'string' ? e.id.trim() : '';
    const imageUrl = typeof e.imageUrl === 'string' ? e.imageUrl.trim() : '';
    if (!id || !imageUrl.startsWith('http')) continue;
    out.push({
      id,
      name: typeof e.name === 'string' && e.name.trim() ? e.name.trim() : id,
      imageUrl,
      keywords: Array.isArray(e.keywords)
        ? e.keywords.filter((k): k is string => typeof k === 'string' && k.trim().length > 0)
        : [],
    });
  }
  return out;
}

/** Test/seed hook: replace the cloud overlay directly. */
export function setCloudProductImages(entries: ProductImageEntry[]): void {
  cloudEntries = entries;
  listeners.forEach((l) => l());
}

function ensureCloudWatch(): void {
  if (watchStarted) return;
  watchStarted = true;
  try {
    onSnapshot(
      doc(db, 'config', 'productImages'),
      (snap) => {
        cloudEntries = snap.exists() ? parseCloudEntries(snap.data()) : [];
        listeners.forEach((l) => l());
      },
      () => {
        /* Rules may not allow the read yet: built-in library applies. */
      }
    );
  } catch {
    /* Firestore unavailable (offline boot): built-in library applies. */
  }
}

/** Re-render the calling component whenever the cloud table changes. */
export function useProductImageLibraryRevision(): number {
  const [rev, setRev] = useState(0);
  useEffect(() => {
    ensureCloudWatch();
    const l = () => setRev((r) => r + 1);
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
  }, []);
  return rev;
}

/** Built-in entries merged with the cloud overlay (cloud wins by id). */
export function getEffectiveProductImages(): ProductImageEntry[] {
  const byId = new Map<string, ProductImageEntry>();
  for (const sector of PRODUCT_IMAGE_SECTORS) {
    for (const p of sector.products) byId.set(p.id, p);
  }
  for (const e of cloudEntries) byId.set(e.id, e);
  return [...byId.values()];
}

export function getProductImageSectors(): ProductImageSector[] {
  if (cloudEntries.length === 0) return PRODUCT_IMAGE_SECTORS;
  const extra = cloudEntries.filter(
    (e) => !PRODUCT_IMAGE_SECTORS.some((s) => s.products.some((p) => p.id === e.id))
  );
  if (extra.length === 0) return PRODUCT_IMAGE_SECTORS;
  return [
    ...PRODUCT_IMAGE_SECTORS,
    { id: 'cloud-extra', name: 'منتجات مضافة حديثاً', products: extra },
  ];
}

export function findProductImage(id: string | undefined | null): ProductImageEntry | null {
  if (!id) return null;
  return getEffectiveProductImages().find((p) => p.id === id) ?? null;
}

function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .replace(/[ً-ٰٟ]/g, '')
    .replace(/[إأآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .trim();
}

/**
 * Suggest a library image for a free-text product name: the longest
 * matching keyword wins so «سماعة قيمنق» beats a bare «سماعة».
 */
export function suggestProductImage(productName: string | undefined | null): ProductImageEntry | null {
  const name = normalizeText(String(productName ?? ''));
  if (!name) return null;
  let best: ProductImageEntry | null = null;
  let bestLen = 0;
  for (const entry of getEffectiveProductImages()) {
    for (const kw of entry.keywords) {
      const k = normalizeText(kw);
      if (k && name.includes(k) && k.length > bestLen) {
        best = entry;
        bestLen = k.length;
      }
    }
  }
  return best;
}

export interface ResolvedProductImage {
  entry: ProductImageEntry | null;
  url: string | null;
  /** True when the image was explicitly stored on the warranty. */
  explicit: boolean;
}

/**
 * Display resolution for a warranty: the explicitly stored image wins;
 * otherwise a keyword suggestion from the product name (display only,
 * never written back); otherwise null and the UI shows the generic
 * category tile.
 */
export function resolveWarrantyProductImage(
  warranty: Pick<Warranty, 'product' | 'productImageId' | 'productImageUrl'>
): ResolvedProductImage {
  const byId = findProductImage(warranty.productImageId);
  if (byId) return { entry: byId, url: byId.imageUrl, explicit: true };
  if (warranty.productImageUrl && warranty.productImageUrl.startsWith('http')) {
    return { entry: null, url: warranty.productImageUrl, explicit: true };
  }
  const suggested = suggestProductImage(warranty.product);
  if (suggested) return { entry: suggested, url: suggested.imageUrl, explicit: false };
  return { entry: null, url: null, explicit: false };
}
