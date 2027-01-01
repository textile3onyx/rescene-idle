import { ArrowRight, Check, Clapperboard } from 'lucide-react';
import { useState } from 'react';
import { CLASSES } from '@/data/classes';
import { CUTSCENES } from '@/data/cutscenes';
import { costumesOf } from '@/data/draws';
import { ELEMENTS } from '@/data/elements';
import { describeSkill, getHero } from '@/data/heroes';
import { canPromote, MAX_STAR, STAR_COLORS, starColor, starCost, starName, starPower, starSkill } from '@/data/stars';
import { capped, partyOf } from '@/engine/stats';
import { formatPercent } from '@/lib/format';
import { play } from '@/core/sound';
import { useGame } from '@/store/gameStore';
import { CutsceneReplay } from '../summon/Cutscene';
import { Button } from '../ui/Button';
import { HeroArt } from '../ui/HeroPortrait';
import { Sheet } from '../ui/Sheet';
import { Bar, Stars, useFormat } from '../ui/bits';
import { TypeLine } from './heroBits';

/** 별이 올리는 두 가지를 지금 값과 다음 값으로 나란히 보여 준다. */
function StarEffects({ star }: { star: number }) {
  const maxed = star >= MAX_STAR;
  const rows = [
    { name: '능력치', now: formatPercent(starPower(star)), next: formatPercent(starPower(star + 1)) },
    { name: '기술 피해', now: `+${formatPercent(starSkill(star))}`, next: `+${formatPercent(starSkill(star + 1))}` },
  ];
  return (
    <section className="mt-2 oriental-card p-3">
      <h3 className="flex items-baseline justify-between gap-2 text-sm font-bold">
        별 효과
        <span className="text-xs font-semibold text-bone-mute">{maxed ? `★${star}` : `★${star} → ★${star + 1}`}</span>
      </h3>
      <dl className="mt-1.5 space-y-1 text-[13px]">
        {rows.map((r) => (
          <div key={r.name} className="flex items-center justify-between gap-2">
            <dt className="text-bone-dim">{r.name}</dt>
            <dd className="flex items-center gap-1.5 font-bold tabular-nums">
              <span>{r.now}</span>
              {!maxed && r.next !== r.now && (
                <>
                  <ArrowRight size={13} className="text-bone-mute" aria-label="별을 올리면" />
                  <span className="text-gold">{r.next}</span>
                </>
              )}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

/** 연습·팀 레벨·별·기념품까지 모두 반영한 지금 능력치. 전투가 쓰는 값과 같다. */
function StatCard({ id }: { id: string }) {
  const member = useGame((s) => partyOf(s).members.find((m) => m.hero.id === id));
  const f = useFormat();
  if (!member) return null;
  const { atk, hp, def, critRate, critDmg, mods } = member.stats;
  const rows = [
    { name: '공격력', value: f(atk) },
    { name: '생명력', value: f(hp) },
    { name: '방어력', value: f(def) },
    { name: '치명타 확률', value: formatPercent(critRate) },
    { name: '치명타 피해', value: `+${formatPercent(critDmg)}` },
    { name: '공격 간격', value: `${(CLASSES[member.hero.cls].interval / (1 + capped(mods, 'atkSpeed'))).toFixed(2)}초` },
  ];
  return (
    <section className="mt-2 oriental-card p-3">
      <h3 className="text-sm font-bold">능력치</h3>
      <dl className="mt-1.5 grid grid-cols-3 gap-x-2 gap-y-2">
        {rows.map((r) => (
          <div key={r.name} className="min-w-0">
            <dt className="text-xs text-bone-mute">{r.name}</dt>
            <dd className="truncate text-sm font-bold tabular-nums">{r.value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

/** 합류한 멤버 한 명의 자세한 모습: 별, 의상, 능력치, 기술 */
export function HeroSheet({ id, onClose }: { id: string; onClose: () => void }) {
  const hero = getHero(id);
  const state = useGame((s) => s.heroes[id]);
  const promote = useGame((s) => s.promote);
  const owned = useGame((s) => s.costumes);
  const worn = useGame((s) => s.wear[id]);
  const wearCostume = useGame((s) => s.wearCostume);
  const [replay, setReplay] = useState(false);
  const closet = costumesOf(id);
  const el = ELEMENTS[hero.element];
  const cls = CLASSES[hero.cls];
  const star = state?.star ?? 1;
  const maxed = star >= MAX_STAR;
  const cost = starCost(star);
  const shards = state?.shards ?? 0;
  const ready = state !== undefined && !maxed && canPromote(state);

  return (
    <Sheet
      title={
        <span className="flex items-center gap-2">
          {hero.name}
          <span className="text-[13px] font-semibold text-bone-dim">{hero.title}</span>
        </span>
      }
      onClose={onClose}
      footer={
        <Button size="lg" variant="primary" className="w-full" sfx={null} disabled={!ready} onClick={() => play(promote(id) ? 'levelup' : 'error')}>
          {maxed ? '별을 모두 채웠습니다' : ready ? `★${star + 1}로 올리기 (팬레터 ${cost})` : `팬레터가 ${Math.ceil(cost - shards)}통 더 필요합니다`}
        </Button>
      }
    >
      <div className="flex gap-3 rounded-xl p-3" style={{ background: `radial-gradient(circle at 22% 40%, ${el.color}44, transparent 60%), linear-gradient(110deg, ${el.deep}, #0e1321 80%)` }}>
        <div className="relative size-28 shrink-0">
          <HeroArt key={star} id={id} full className="absolute inset-0 size-full animate-pop" />
        </div>
        <div className="flex min-w-0 flex-1 flex-col justify-center gap-1.5">
          <TypeLine id={id} />
          <span className="flex items-center gap-2">
            <Stars star={star} size={17} />
            <span className="text-[13px] font-bold" style={{ color: STAR_COLORS[starColor(star)]?.color }}>{starName(star)}</span>
          </span>
          {!maxed && (
            <div>
              <Bar value={shards / cost} color={el.color} label="팬레터" />
              <p className="mt-1 text-xs text-bone-dim">팬레터 {Math.floor(shards)} / {cost}</p>
            </div>
          )}
        </div>
      </div>

      {closet.length > 0 && (
        <section className="mt-2 oriental-card p-3">
          <h3 className="flex items-baseline justify-between text-sm font-bold">의상<span className="text-xs font-semibold text-bone-mute">모습만 바뀝니다</span></h3>
          <ul className="mt-2 flex gap-2">
            {[{ id: null, name: '기본' }, ...closet].map((c) => {
              const have = c.id === null || owned.includes(c.id);
              const on = (worn ?? null) === c.id;
              return (
                <li key={c.id ?? 'base'} className="w-[84px]">
                  <button
                    type="button"
                    disabled={!have}
                    aria-pressed={on}
                    aria-label={`${c.name}${have ? '' : ' (아직 없음)'}`}
                    onClick={() => { play('tap'); wearCostume(id, c.id); }}
                    className={`relative flex w-full flex-col items-center rounded-lg px-1 pt-1 pb-1.5 ${on ? 'bg-soot-700 shadow-[inset_0_0_0_2px_var(--color-gold)]' : 'bg-soot-900'} ${have ? '' : 'opacity-45'}`}
                  >
                    <HeroArt id={id} look={c.id ?? ''} className="size-[66px]" />
                    <span className="mt-0.5 max-w-full truncate text-xs font-bold">{c.name}</span>
                    {on && <Check size={14} className="absolute top-1 right-1 text-gold" aria-hidden="true" />}
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <StatCard id={id} />
      <StarEffects star={star} />

      <section className="mt-2 oriental-card p-3">
        <h3 className="flex items-baseline justify-between text-sm font-bold">
          {hero.skill.name}
          <span className="text-xs font-semibold text-bone-mute">쿨타임 {hero.skill.cd}초</span>
        </h3>
        <p className="mt-1 text-sm leading-relaxed text-bone-dim">{describeSkill(hero.skill)}</p>
      </section>
      <section className="mt-2 oriental-card p-3">
        <h3 className="text-sm font-bold">{cls.passiveName}</h3>
        <p className="mt-1 text-sm leading-relaxed text-bone-dim">{cls.passive}</p>
      </section>

      {CUTSCENES[id] && (
        <Button className="mt-2 w-full" onClick={() => setReplay(true)}>
          <Clapperboard size={17} className="text-gold" aria-hidden="true" />등장 장면 다시 보기
        </Button>
      )}
      {replay && <CutsceneReplay id={id} onClose={() => setReplay(false)} />}
      <p className="mt-3 text-[13px] leading-relaxed text-bone-mute">{hero.lore}</p>
    </Sheet>
  );
}
