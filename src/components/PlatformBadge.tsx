import type { Platform } from '../types/product';

interface PlatformBadgeProps {
  platform: Platform;
  size?: 'sm' | 'md';
}

export function PlatformBadge({ platform, size = 'sm' }: PlatformBadgeProps) {
  const isShopee = platform === 'shopee';
  const sizeClass =
    size === 'md' ? 'px-2.5 py-1 text-xs gap-1.5' : 'px-2 py-0.5 text-[11px] gap-1.5';

  if (isShopee) {
    return (
      <span
        className={`inline-flex items-center rounded-full font-medium border bg-[#FFF3EE] text-[#CC4225] border-[#F6D5C8] whitespace-nowrap ${sizeClass}`}
      >
        <span className="w-1.5 h-1.5 rounded-full bg-[#EE4D2D]" />
        Shopee
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center rounded-full font-medium border bg-[#F4F3F1] text-[#1F1D1A] border-[#DDD9D2] whitespace-nowrap ${sizeClass}`}
    >
      <span className="w-1.5 h-1.5 rounded-full bg-[#1F1D1A] ring-2 ring-[#25F4EE]/50" />
      TikTok Shop
    </span>
  );
}
