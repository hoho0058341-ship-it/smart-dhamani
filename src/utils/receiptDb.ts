import type { ReceiptAttachment } from '../types/warranty';

const DB_NAME = 'dhamani-files-db';
const DB_VERSION = 1;
const STORE_NAME = 'receipts';

export const MAX_RECEIPT_BYTES = 15 * 1024 * 1024;
const IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

/** Validate by declared type AND magic bytes; rejects SVG/HTML disguised as images. */
export async function validateReceiptFile(
  file: File,
  allowPdf = true,
  maxBytes = MAX_RECEIPT_BYTES
): Promise<'image' | 'pdf' | null> {
  if (!file || file.size === 0 || file.size > maxBytes) return null;
  const head = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const isJpeg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
  const isPng = head[0] === 0x89 && head[1] === 0x50 && head[2] === 0x4e && head[3] === 0x47;
  const isWebp =
    String.fromCharCode(...head.slice(0, 4)) === 'RIFF' &&
    String.fromCharCode(...head.slice(8, 12)) === 'WEBP';
  const isPdf = String.fromCharCode(...head.slice(0, 4)) === '%PDF';
  if ((isJpeg || isPng || isWebp) && IMAGE_TYPES.has(file.type)) return 'image';
  if (allowPdf && isPdf && file.type === 'application/pdf') return 'pdf';
  return null;
}

// In-memory fallback when IndexedDB is unavailable (e.g. strict private browsing)
const memoryStore = new Map<string, ReceiptAttachment>();

function openDB(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function saveReceiptToDB(
  warrantyId: string,
  attachment: ReceiptAttachment
): Promise<boolean> {
  memoryStore.set(warrantyId, attachment);
  const db = await openDB();
  if (!db) return true;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(attachment, warrantyId);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

export async function getReceiptFromDB(
  warrantyId: string
): Promise<ReceiptAttachment | null> {
  if (memoryStore.has(warrantyId)) {
    return memoryStore.get(warrantyId) ?? null;
  }
  const db = await openDB();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(warrantyId);
      req.onsuccess = () => {
        const result = (req.result as ReceiptAttachment | undefined) ?? null;
        if (result) memoryStore.set(warrantyId, result);
        resolve(result);
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function deleteReceiptFromDB(warrantyId: string): Promise<void> {
  memoryStore.delete(warrantyId);
  const db = await openDB();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(warrantyId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function clearAllReceiptsFromDB(): Promise<void> {
  memoryStore.clear();
  const db = await openDB();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

/**
 * Compresses an uploaded image file onto an offscreen canvas (max 1280px, JPEG 0.78).
 */
export async function compressImageFile(file: File): Promise<string> {
  if ((await validateReceiptFile(file, false)) !== 'image') throw new Error('invalid_file');
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const rawDataUrl = typeof reader.result === 'string' ? reader.result : '';
      const img = new Image();
      img.onload = () => {
        if (img.width > 8000 || img.height > 8000) { reject(new Error('image_too_large')); return; }
        const maxDim = 2200; // keep invoice text readable for on-device OCR
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width >= height) {
            height = Math.round((height / width) * maxDim);
            width = maxDim;
          } else {
            width = Math.round((width / height) * maxDim);
            height = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) { reject(new Error('canvas_unavailable')); return; }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.85));
      };
      img.onerror = () => reject(new Error('invalid_image'));
      img.src = rawDataUrl;
    };
    reader.onerror = () => reject(new Error('read_failed'));
    reader.readAsDataURL(file);
  });
}

export async function readFileAsDataUrl(file: File): Promise<string> {
  if (!(await validateReceiptFile(file))) throw new Error('invalid_file');
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
    reader.onerror = () => reject(new Error('read_failed'));
    reader.readAsDataURL(file);
  });
}
