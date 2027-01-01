import { useEffect, useState } from 'react';
import { Armchair, Car, Package, Refrigerator, Smartphone } from 'lucide-react';
import type { Warranty, WarrantyCategory } from '../types/warranty';
import { getReceiptFromDB } from '../utils/receiptDb';
import { resolveWarrantyProductImage, useProductImageLibraryRevision } from '../utils/productImages';

export function getCategoryIcon(category: WarrantyCategory) {
  switch (category) {
    case 'إلكترونيات':
      return Smartphone;
    case 'أجهزة منزلية':
      return Refrigerator;
    case 'أثاث':
      return Armchair;
    case 'سيارات ومركبات':
      return Car;
    default:
      return Package;
  }
}

interface ProductThumbnailProps {
  warranty: Pick<
    Warranty,
    'id' | 'product' | 'category' | 'imageUrl' | 'receipt' | 'receiptMeta' | 'productImageId' | 'productImageUrl'
  >;
  className?: string;
  compact?: boolean;
}

export function ProductThumbnail({
  warranty,
  className = '',
  compact = false,
}: ProductThumbnailProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const [productImgFailed, setProductImgFailed] = useState(false);
  const [idbImageUrl, setIdbImageUrl] = useState<string | null>(null);
  const Icon = getCategoryIcon(warranty.category);
  useProductImageLibraryRevision();
  // v121: an explicitly stored product photo (merchant-confirmed at
  // issuance, or set by the customer) is the face of the card. A
  // keyword suggestion fills the tile only when the warranty carries
  // no photo of its own, so existing invoice-photo cards never change.
  const resolved = resolveWarrantyProductImage(warranty);
  const productImageUrl =
    resolved.url && (resolved.explicit || !warranty.imageUrl) ? resolved.url : null;

  useEffect(() => {
    setImgFailed(false);
    setProductImgFailed(false);
    if (warranty.imageUrl || warranty.receipt?.mimeType.startsWith('image/')) {
      setIdbImageUrl(null);
      return;
    }
    if (!warranty.receiptMeta?.mimeType.startsWith('image/')) {
      setIdbImageUrl(null);
      return;
    }
    let active = true;
    void getReceiptFromDB(warranty.id).then((found) => {
      if (active && found?.mimeType.startsWith('image/')) {
        setIdbImageUrl(found.dataUrl);
      }
    });
    return () => {
      active = false;
    };
  }, [warranty.id, warranty.imageUrl, warranty.receipt, warranty.receiptMeta]);

  const effectiveProductUrl = productImgFailed ? null : productImageUrl;
  const imageSrc = !imgFailed
    ? effectiveProductUrl ||
      warranty.imageUrl ||
      (warranty.receipt?.mimeType.startsWith('image/') ? warranty.receipt.dataUrl : undefined) ||
      idbImageUrl ||
      undefined
    : undefined;

  if (imageSrc) {
    return (
      <div className={`relative overflow-hidden bg-[#eaf4ee] ${className}`}>
        <img
          src={imageSrc}
          alt={warranty.product}
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => {
            // A dead product-photo link falls back to the invoice photo
            // chain instead of blanking the tile.
            if (effectiveProductUrl && imageSrc === effectiveProductUrl) setProductImgFailed(true);
            else setImgFailed(true);
          }}
          className="h-full w-full object-cover object-center transition-transform duration-300 group-hover:scale-[1.03]"
        />
      </div>
    );
  }

  return (
    <div
      className={`flex items-center justify-center bg-[#eaf4ee] text-[#1b6b3e] ${className}`}
      aria-hidden="true"
    >
      <div
        className={`flex flex-col items-center justify-center gap-1.5 text-[#0f4c2c]/85 ${
          compact ? '' : 'px-4 text-center'
        }`}
      >
        <Icon className={compact ? 'h-5 w-5' : 'h-8 w-8 stroke-[1.6]'} />
        {!compact && (
          <span className="text-[11px] font-medium text-[#3f5c4d]">{warranty.category}</span>
        )}
      </div>
    </div>
  );
}
