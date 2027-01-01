import { GROWTH, GROWTH_IDS, growthValue, type GrowthId } from '@/data/growth';
import { play } from '@/core/sound';
import { growthPlan, useGame, type Multiplier } from '@/store/gameStore';
import { useUi } from '@/store/uiStore';
import { RepeatButton } from '../ui/Button';
import { GameIcon } from '../ui/GameIcon';
import { Num, Segmented, useFormat } from '../ui/bits';

const MULTI: { value: Multiplier; label: string }[] = [
  { value: 1, label: 'x1' },
  { value: 10, label: 'x10' },
  { value: 100, label: 'x100' },
  { value: 'max', label: 'MAX' },
];

/** 하트로 올리는 연습 세 가지. 멤버 모두에게 똑같이 더해진다. */
export function GrowthTab() {
  const multi = useUi((s) => s.multi);
  return (
    <div className="flex h-full flex-col">
      <div className="shrink-0 px-3 pt-2.5">
        <Segmented label="한 번에 올릴 레벨" value={multi} onChange={(v) => { play('tap'); useUi.setState({ multi: v }); }} options={MULTI} />
      </div>
      <div className="scroll-y min-h-0 flex-1 px-3 pt-2 pb-4">
        <ul className="space-y-1.5">
          {GROWTH_IDS.map((id) => <Row key={id} id={id} multi={multi} />)}
        </ul>
        <p className="mt-3 text-center text-[13px] break-keep text-bone-mute">연습은 멤버 모두에게 똑같이 더해지고, 레벨이 오를수록 한 번에 더 많이 오릅니다.</p>
      </div>
    </div>
  );
}

function Row({ id, multi }: { id: GrowthId; multi: Multiplier }) {
  const def = GROWTH[id];
  const level = useGame((s) => s.growth[id]);
  const gold = useGame((s) => s.gold);
  const buy = useGame((s) => s.buyGrowth);
  const f = useFormat();
  const plan = growthPlan(gold, id, level, multi);
  const maxed = level >= def.cap;
  const now = growthValue(id, level);
  const gain = growthValue(id, level + plan.count) - now;
  // 작은 수치도 변화가 보이도록 1,000 미만은 소수 첫째 자리까지 쓴다.
  const show = (n: number) => (n < 1000 ? n.toFixed(1) : f(n));
  return (
    <li className="flex items-center gap-3 oriental-card py-2.5 pr-2.5 pl-3.5">
      <div className="min-w-0 flex-1">
        <p className="flex items-baseline gap-2">
          <span className="text-[15px] font-bold">{def.name}</span>
          <span className="text-xs text-bone-mute">Lv.{level.toLocaleString('en-US')}</span>
        </p>
        <p className="mt-0.5 truncate text-[13px]">
          <span className="text-bone-dim">+{show(now)}</span>
          {!maxed && <span className="ml-2 font-bold text-patina">▲ {show(gain)}</span>}
        </p>
      </div>
      <RepeatButton
        variant="primary"
        size="md"
        data-tour={`growth-${id}`}
        className="min-h-12 w-[122px] shrink-0 flex-col !gap-0.5"
        disabled={maxed || plan.cost > gold}
        onPress={() => {
          const ok = buy(id, multi);
          play(ok ? 'level' : 'error');
          return ok;
        }}
      >
        {maxed ? (
          '최대 레벨'
        ) : (
          <>
            <span>+{plan.count.toLocaleString('en-US')} 레벨</span>
            <span className="flex items-center gap-1 text-xs font-semibold"><GameIcon name="gold" size={13} /><Num value={plan.cost} /></span>
          </>
        )}
      </RepeatButton>
    </li>
  );
}
