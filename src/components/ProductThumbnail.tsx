import { useState, useEffect } from 'react';
import { Image as ImageIcon } from 'lucide-react';

interface ProductThumbnailProps {
  src?: string;
  alt: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  onClick?: () => void;
}

const SIZE_MAP = {
  sm: 'w-11 h-11 rounded-xl',
  md: 'w-14 h-14 rounded-xl',
  lg: 'w-20 h-20 rounded-2xl',
};

export function ProductThumbnail({
  src,
  alt,
  size = 'sm',
  className = '',
  onClick,
}: ProductThumbnailProps) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src || failed) {
    return (
      <div
        className={`${SIZE_MAP[size]} bg-[#F4F0E9] border border-[#EAE3D7] text-[#B5ABA0] flex items-center justify-center shrink-0 ${className}`}
      >
        <ImageIcon className={size === 'lg' ? 'w-6 h-6' : 'w-4 h-4'} />
      </div>
    );
  }

  const imgEl = (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`${SIZE_MAP[size]} object-cover bg-white border border-[#EAE3D7] shrink-0 ${
        onClick ? 'hover:opacity-90 transition-opacity' : ''
      } ${className}`}
    />
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className="shrink-0 focus:outline-none focus:ring-2 focus:ring-[#B85D3B]/40 rounded-xl"
        title="คลิกเพื่อดูรูปขนาดใหญ่"
      >
        {imgEl}
      </button>
    );
  }

  return imgEl;
}
