import { useEffect, useRef, useState } from 'react';
import { fansOf } from '@/data/tiers';
import { partyOf } from '@/engine/stats';
import { formatPeople } from '@/lib/format';
import { useGame } from '@/store/gameStore';
import { useUi, type Toast } from '@/store/uiStore';

const TONE: Record<Toast['tone'], string> = {
  info: 'bg-soot-700 text-bone',
  good: 'bg-[#0e4a52] text-[#d6fffb]',
  bad: 'bg-[#6d1a22] text-[#ffe3df]',
};

function ToastItem({ toast }: { toast: Toast }) {
  const drop = useUi((s) => s.dropToast);
  useEffect(() => {
    const timer = setTimeout(() => drop(toast.id), 2600);
    return () => clearTimeout(timer);
  }, [drop, toast.id]);
  return (
    <div className={`animate-toast rounded-full px-4 py-2 text-center text-[13px] font-semibold shadow-[0_6px_16px_rgba(0,0,0,0.5)] ${TONE[toast.tone]}`}>{toast.text}</div>
  );
}

export function Toasts() {
  const toasts = useUi((s) => s.toasts);
  return (
    <div className="pointer-events-none absolute inset-x-4 bottom-[calc(104px+env(safe-area-inset-bottom,0px))] z-50 flex flex-col items-center gap-1.5" role="status">
      {toasts.map((t) => (
        <ToastItem key={t.id} toast={t} />
      ))}
    </div>
  );
}

/** 리마인이 늘거나 줄 때마다 상단의 인원 옆에 증감을 띄운다. 짧은 시간의 연속 변화는 하나로 합친다. */
export function CpToast() {
  const fans = useGame((s) => fansOf(partyOf(s).cp));
  const hold = useUi((s) => s.revealing); // 소환 결과를 미리 흘리지 않는다
  const shown = useRef(fans);
  const [pop, setPop] = useState<{ id: number; diff: number } | null>(null);

  useEffect(() => {
    if (hold || Math.abs(fans - shown.current) < 1) return;
    const timer = setTimeout(() => {
      const diff = fans - shown.current;
      shown.current = fans;
      if (Math.abs(diff) >= 1) setPop({ id: Date.now(), diff });
    }, 140);
    return () => clearTimeout(timer);
  }, [fans, hold]);

  useEffect(() => {
    if (!pop) return;
    const timer = setTimeout(() => setPop(null), 1700);
    return () => clearTimeout(timer);
  }, [pop]);

  if (!pop) return null;
  const up = pop.diff > 0;
  return (
    <div className="pointer-events-none absolute top-[calc(23px+env(safe-area-inset-top,0px))] right-[52px] z-40" role="status">
      <div
        key={pop.id}
        className={`animate-cp rounded-full bg-soot-950 px-3.5 py-1 font-display text-[19px] leading-7 font-extrabold whitespace-nowrap max-[389px]:px-2.5 max-[389px]:text-base max-[389px]:leading-6 shadow-[0_0_0_1px_rgba(255,236,214,0.16),0_6px_18px_rgba(0,0,0,0.55)] ${up ? 'text-patina' : 'text-blood'}`}
      >
        {up ? '+' : '-'}
        {formatPeople(Math.abs(pop.diff))}명 {up ? '▲' : '▼'}
      </div>
    </div>
  );
}
