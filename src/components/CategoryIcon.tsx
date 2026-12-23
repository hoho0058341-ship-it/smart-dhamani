import { useEffect, useState } from 'react';
import { Armchair, Car, Package, Refrigerator, Smartphone } from 'lucide-react';
import type { Warranty, WarrantyCategory } from '../types/warranty';
import { getReceiptFromDB } from '../utils/receiptDb';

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
  warranty: Pick<Warranty, 'id' | 'product' | 'category' | 'imageUrl' | 'receipt' | 'receiptMeta'>;
  className?: string;
  compact?: boolean;
}

export function ProductThumbnail({
  warranty,
  className = '',
  compact = false,
}: ProductThumbnailProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const [idbImageUrl, setIdbImageUrl] = useState<string | null>(null);
  const Icon = getCategoryIcon(warranty.category);

  useEffect(() => {
    setImgFailed(false);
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

  const imageSrc = !imgFailed
    ? warranty.imageUrl ||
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
          onError={() => setImgFailed(true)}
          className="h-full w-full object-cover object-center transition-transform duration-300 group-hover:scale-[1.03]"
        />
      </div>
    );
  }

  return (
    <div
      className={`flex items-center justify-center bg-[#eaf4ee] text-[#198754] ${className}`}
      aria-hidden="true"
    >
      <div
        className={`flex flex-col items-center justify-center gap-1.5 text-[#0f5132]/85 ${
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
