import React, { useEffect, useState } from 'react';
import { Package } from 'lucide-react';
import { getImageUrl } from '../lib/imageStore';

interface ProductImageProps {
  path?: string;
  className?: string;
  alt?: string;
}

/** Shows a product photo (from the on-device cache, downloading it once when online) or a placeholder. */
export const ProductImage: React.FC<ProductImageProps> = ({ path, className = 'w-10 h-10', alt = '' }) => {
  const [url, setUrl] = useState<string | null>(null);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const retry = () => setTick((t) => t + 1);
    window.addEventListener('online', retry);
    return () => window.removeEventListener('online', retry);
  }, []);

  useEffect(() => {
    let alive = true;
    setUrl(null);
    if (path) {
      getImageUrl(path).then((u) => {
        if (alive) setUrl(u);
      });
    }
    return () => {
      alive = false;
    };
  }, [path, tick]);

  if (url) {
    return <img src={url} alt={alt} className={`${className} rounded-xl object-cover bg-slate-100 shrink-0`} />;
  }
  return (
    <div className={`${className} rounded-xl bg-slate-100 text-slate-300 flex items-center justify-center shrink-0`}>
      <Package className="w-1/2 h-1/2" />
    </div>
  );
};
