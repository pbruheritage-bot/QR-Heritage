import { useState } from 'react';

export const HOTEL_LOGO_URL =
  '/assets/aistudio/The_PBRU_Heritage_Gold_Emblem_under_1MB_b797167b.webp';

interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<BrandLogoProps['size']>, string> = {
  sm: 'w-9 h-9',
  md: 'w-12 h-12',
  lg: 'w-16 h-16',
  xl: 'w-24 h-24',
};

export function BrandLogo({ size = 'md', className = '' }: BrandLogoProps) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        className={`${SIZE_CLASSES[size]} ${className} rounded-full bg-white border border-[#B8924A]/50 flex items-center justify-center shrink-0`}
        aria-label="THE PBRU HERITAGE logo"
      >
        <span
          className="text-xs font-semibold text-[#0F2544] tracking-wider"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          PBRU
        </span>
      </div>
    );
  }

  return (
    <div
      className={`${SIZE_CLASSES[size]} ${className} rounded-full overflow-hidden bg-white flex items-center justify-center shrink-0`}
    >
      <img
        src={HOTEL_LOGO_URL}
        alt="ตราสัญลักษณ์โรงแรม THE PBRU HERITAGE"
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="w-full h-full object-contain"
      />
    </div>
  );
}
