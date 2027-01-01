import type { RelicDef } from '@/data/relics';
import { RELIC_ICON } from './iconMaps';

/** 기념품 하나의 둥근 배지. 아직 얻지 못한 것은 흐리게 그린다 */
export function RelicBadge({ relic, className = 'size-11', dim }: { relic: RelicDef; className?: string; dim?: boolean }) {
  const Icon = RELIC_ICON[relic.icon];
  return (
    <span
      className={`grid shrink-0 place-items-center rounded-full ${className}`}
      style={{ background: `radial-gradient(circle at 40% 30%, ${relic.color}66, #0e1321 75%)`, boxShadow: `inset 0 0 0 2px ${dim ? '#293864' : relic.color}`, color: dim ? '#536499' : relic.color }}
    >
      <Icon size={20} aria-hidden="true" />
    </span>
  );
}
