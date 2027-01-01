import type { PartId } from '@/data/equipment';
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
  // 리본을 묶은 선물 상자
  box: (
    <>
      <path d="M4 11h16v10H4Z" fill="#5a6cc0" />
      <path d="M4 11h8v10H4Z" fill="#7a8fe0" stroke="none" />
      <path d="M2.500 7h19v4h-19Z" fill="#8fa4f0" />
      <path d="M10.500 7h3v14h-3Z" fill="#ffc940" />
      <path d="M12 7C10 3 6.500 2.500 5.500 4.500S7 7.500 12 7Zm0 0C14 3 17.500 2.500 18.500 4.500S17 7.500 12 7Z" fill="#ffc940" />
    </>
  ),
  // 큐빅
  stone: (
    <>
      <path d="M7 3.500h10l4.500 5.500L12 21 2.500 9Z" fill="#5a8fb0" />
      <path d="M7 3.500h10l4.500 5.500h-19Z" fill="#a4d6ec" stroke="none" />
      <path d="m9 9 3 12 3-12Z" fill="#dff5ff" stroke="none" />
      <path d="M2.500 9h19" fill="none" strokeWidth="1" />
    </>
  ),
  // 연습 노트
  scroll: (
    <>
      <path d="M5.500 3h13v18h-13Z" fill="#ecdcb6" />
      <path d="M5.500 3h3.500v18H5.500Z" fill="#a34f36" stroke="none" />
      <path d="M11 8h5.500M11 11.500h5.500M11 15h3.500" stroke="#7c5a3a" fill="none" />
      <path d="M3.500 6.500h3M3.500 12h3M3.500 17.500h3" stroke="#d4a24c" strokeWidth="1.600" strokeLinecap="round" fill="none" />
    </>
  ),
  // 추억 필름
  memory: (
    <>
      <path d="M3 4.500h18v15H3Z" fill="#2f8a7e" />
      <path d="M7 7.500h10v9H7Z" fill="#a6f3e0" />
      <path d="M4.500 7h1M4.500 10.300h1M4.500 13.700h1M4.500 17h1M18.500 7h1M18.500 10.300h1M18.500 13.700h1M18.500 17h1" stroke="#0b2a28" strokeWidth="1.600" strokeLinecap="round" fill="none" />
      <path d="m8 15.500 3-4 2 2.500 1.500-1.500 1.500 3Z" fill="#14403c" stroke="none" />
    </>
  ),
  exp: (
    <>
      <path d="m12 2.500 2.900 6.300 6.600.8-4.900 4.600 1.300 6.700L12 17.600l-5.900 3.300 1.300-6.700L2.500 9.600l6.600-.8Z" fill="#6fc0ec" />
      <path d="m12 6 1.600 3.900L12 14Z" fill="#dff5ff" stroke="none" />
    </>
  ),
  // 시계가 찍힌 단축권
  haste: (
    <>
      <path d="M2.500 6h19v4a2 2 0 0 0 0 4v4h-19v-4a2 2 0 0 0 0-4Z" fill="#ffe08a" />
      <circle cx="12" cy="12" r="4.300" fill="#fff8dc" strokeWidth="1.200" />
      <path d="M12 9.500V12l2 1.200" fill="none" stroke="#d93814" strokeWidth="1.500" strokeLinecap="round" />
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

const PART_ART: Record<PartId, string> = {
  // 마이크
  weapon: 'M15.500 2a5 5 0 0 1 4.300 7.600L17 12.400 11.600 7 14.400 4.200A5 5 0 0 1 15.500 2ZM10.500 8.100l5.400 5.400L7 21.500 2.500 17Z',
  // 리본
  helmet: 'M12 9.500C9 5.500 5 4.500 2.500 6v9c2.500 1.500 6.500.500 9.500-3.500 3 4 7 5 9.500 3.500V6C19 4.500 15 5.500 12 9.500ZM10 14l-3 6.500h3.500L12 17l1.500 3.500H17L14 14Z',
  // 무대 의상
  armor: 'M8.500 2.500 2 7l1.500 9 3.500-.500V21.500h10v-6l3.500.500L22 7l-6.500-4.500L12 8Zm3 8h1v9h-1Z',
  gloves: 'M7 3v6.500L5 8 2.800 10.200 7 15.500V21h10v-5.500l2-4V5.500h-2.500V10h-1V3.500H13V10h-1V2.500H9.500V10h-1V3Z',
  boots: 'M7 2.500h8V13l5.500 3.500c1 .700 1 2 1 4.500H5.500V16L7 13Zm-1.500 16h16v1.500h-16Z',
  // 응원봉
  relic: 'M12 2a6 6 0 0 1 2.200 11.600L13.500 21.500h-3L9.800 13.600A6 6 0 0 1 12 2Zm0 2.500a3.500 3.500 0 1 0 0 7 3.500 3.500 0 0 0 0-7Z',
};

/** 장비 부위 아이콘. 등급 색으로 칠한다. */
export function PartIcon({ part, size = 26, color, dim }: { part: PartId; size?: number | string; color: string; dim?: boolean; dye?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" className="shrink-0">
      <path d={PART_ART[part]} fill={color} fillRule="evenodd" opacity={dim ? 0.35 : 1} stroke={INK} strokeWidth="0.900" strokeLinejoin="round" />
    </svg>
  );
}
