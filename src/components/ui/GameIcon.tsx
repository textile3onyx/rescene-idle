import type { ItemId } from '@/data/items';

export type CurrencyIcon = ItemId;

const INK = '#07090f';

/** 재화 아이콘. 같은 굵기의 어두운 윤곽과 두 톤 채색으로 통일한다. `data-item`은 `ItemTip`이 설명을 띄울 자리를 찾는 표식이다. */
export function GameIcon({ name, size = 16, className }: { name: CurrencyIcon; size?: number; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} data-item={name} className={`shrink-0 ${className ?? ''}`} aria-hidden="true" strokeLinejoin="round" stroke={INK} strokeWidth="1.4">
      {ART[name]}
    </svg>
  );
}

const ART: Record<CurrencyIcon, React.ReactNode> = {
  // 하트
  gold: (
    <>
      <path d="M12 21C5 16 2.500 12.500 2.500 8.500A5 5 0 0 1 12 6.500 5 5 0 0 1 21.500 8.500C21.500 12.500 19 16 12 21Z" fill="#e8436e" />
      <path d="M12 21C5 16 2.500 12.500 2.500 8.500A5 5 0 0 1 12 6.500C9 10 9.500 16 12 21Z" fill="#ff7a9a" stroke="none" />
      <circle cx="7.300" cy="8" r="1.700" fill="#ffe0e8" stroke="none" />
    </>
  ),
  // 경험치
  exp: (
    <>
      <path d="m12 2.500 2.900 6.300 6.600.8-4.900 4.600 1.300 6.700L12 17.600l-5.900 3.300 1.300-6.700L2.500 9.600l6.600-.8Z" fill="#6fc0ec" />
      <path d="m12 6 1.600 3.900L12 14Z" fill="#dff5ff" stroke="none" />
    </>
  ),
  // 하트 스티커를 붙인 팬레터
  letter: (
    <>
      <path d="M2.500 5.500h19v13h-19Z" fill="#ffd8e4" />
      <path d="m2.500 5.500 9.500 7.500 9.500-7.500" fill="#fff4f8" />
      <path d="M12 17.500c-2.600-1.800-3.500-3-3.500-4.300a1.900 1.900 0 0 1 3.500-.9 1.900 1.900 0 0 1 3.500.9c0 1.300-.9 2.500-3.500 4.300Z" fill="#e8436e" strokeWidth="1" />
    </>
  ),
};
