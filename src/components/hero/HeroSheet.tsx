import { ArrowRight, Check, Clapperboard, Star } from 'lucide-react';
import { useState } from 'react';
import { BONDS } from '@/data/bonds';
import { CLASSES } from '@/data/classes';
import { CUTSCENES } from '@/data/cutscenes';
import { costumesOf } from '@/data/draws';
import { ELEMENTS } from '@/data/elements';
import { describeSkill, getHero, type HeroDef, ownedValue, RARITY } from '@/data/heroes';
import { addMods, MOD_LABEL, type ModKey, scaleMods } from '@/data/mods';
import {
  awakenMods, canPromote, MAX_STAR, STAR_COLORS, STAR_POWER, STARS_PER_COLOR, starColor, starCost, starIndex, starMods, starName,
} from '@/data/stars';
import { formatPercent } from '@/lib/format';
import { play } from '@/core/sound';
import { useGame } from '@/store/gameStore';
import { useUi } from '@/store/uiStore';
import { CutsceneReplay } from '../summon/Cutscene';
import { Button } from '../ui/Button';
import { HeroArt } from '../ui/HeroPortrait';
import { Sheet } from '../ui/Sheet';
import { Bar, Stars } from '../ui/bits';
import { modsText, TypeLine } from './heroBits';

/** 지금 별의 효과와 다음 별의 효과를 나란히 보여 준다. 바뀌는 줄만 금색으로 짚는다. */
function StarEffects({ hero, star, owned }: { hero: HeroDef; star: number; owned: boolean }) {
  const maxed = star >= MAX_STAR;
  const now = starMods(hero.cls, star);
  const next = starMods(hero.cls, star + 1);
  const pct = (n: number) => `+${formatPercent(n)}`;
  const rows = [
    { name: '무대 능력치', now: formatPercent(STAR_POWER[starIndex(star)] ?? 1), next: formatPercent(STAR_POWER[starIndex(star + 1)] ?? 1) },
    { name: `팀 전체 ${MOD_LABEL[hero.owned]}`, now: pct(ownedValue(hero, star)), next: pct(ownedValue(hero, star + 1)) },
    ...(Object.keys(next) as ModKey[]).filter((k) => (owned ? next[k] : now[k])).map((k) => ({ name: MOD_LABEL[k], now: now[k] ? pct(now[k]) : '없음', next: pct(next[k] ?? 0) })),
  ];
  return (
    <section className="mt-3 oriental-card p-3">
      <h3 className="flex items-baseline justify-between gap-2 text-sm font-bold">
        별 효과
        <span className="text-xs font-semibold text-bone-mute">{maxed || !owned ? `★${star}` : `★${star} → ★${star + 1}`}</span>
      </h3>
      <dl className="mt-1.5 space-y-1 text-[13px]">
        {rows.map((r) => (
          <div key={r.name} className="flex items-center justify-between gap-2">
            <dt className="text-bone-dim">{r.name}</dt>
            <dd className="flex items-center gap-1.5 font-bold tabular-nums">
              <span className={owned ? '' : 'text-bone-mute'}>{r.now}</span>
              {owned && !maxed && r.next !== r.now && (
                <>
                  <ArrowRight size={13} className="text-bone-mute" aria-label="별을 올리면" />
                  <span className="text-gold">{r.next}</span>
                </>
              )}
            </dd>
          </div>
        ))}
      </dl>
      <p className="mt-1.5 text-xs text-bone-mute">팀 전체 효과는 무대에 서지 않아도 모든 멤버에게 적용됩니다.</p>
      <ul className="mt-2 space-y-1 border-t border-soot-700 pt-2">
        {STAR_COLORS.map((c, i) => {
          const at = i * STARS_PER_COLOR + (i === 0 ? 3 : 1);
          const mods = i === 0 ? starMods(hero.cls, at) : awakenMods(hero.cls, i);
          const gain = i === 0 && mods ? addMods(mods, scaleMods(starMods(hero.cls, at - 1), -1)) : mods;
          const on = owned && star >= at;
          return (
            <li key={c.name} className={`flex items-center gap-2 text-[13px] ${on ? '' : 'opacity-60'}`}>
              <Star size={14} strokeWidth={1.6} fill={c.color} color={c.edge} className="shrink-0" aria-hidden="true" />
              <span className="w-[92px] shrink-0 font-semibold">{starName(at)} <span className="text-xs text-bone-mute">★{at}</span></span>
              <span className={`min-w-0 flex-1 ${on ? 'text-patina' : 'text-bone-dim'}`}>{gain ? modsText(gain) : ''}</span>
              <span className="shrink-0 text-xs text-bone-mute">{on ? '적용 중' : '잠김'}</span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

export function HeroSheet({ id, onClose }: { id: string; onClose: () => void }) {
  const hero = getHero(id);
  const state = useGame((s) => s.heroes[id]);
  const promote = useGame((s) => s.promote);
  const owned = useGame((s) => s.costumes);
  const worn = useGame((s) => s.wear[id]);
  const wearCostume = useGame((s) => s.wearCostume);
  const [replay, setReplay] = useState(false);
  const bonds = BONDS.filter((b) => b.heroes.includes(id));
  const closet = costumesOf(id);
  const el = ELEMENTS[hero.element];
  const cls = CLASSES[hero.cls];
  const star = state?.star ?? 1;
  const maxed = star >= MAX_STAR;
  const cost = starCost(hero.rarity, star);
  const shards = state?.shards ?? 0;
  const ready = state !== undefined && canPromote(hero.rarity, state);
  const raise = () => {
    if (!promote(id)) return play('error');
    const color = starColor(star + 1);
    if (color === starColor(star)) return play('levelup');
    // 별 색이 바뀌는 순간은 새 패시브가 열리는 때라 따로 알린다.
    play('unlock');
    useUi.getState().toast(`${STAR_COLORS[color]?.name ?? ''} 각성! ${modsText(awakenMods(hero.cls, color) ?? {})}`, 'good');
  };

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
        <Button
          size="lg"
          variant="primary"
          className="w-full"
          sfx={null}
          disabled={!ready}
          onClick={raise}
        >
          {!state ? '아직 합류하지 않은 멤버입니다' : maxed ? '별을 모두 채웠습니다' : ready ? `★${star + 1}로 올리기 (팬레터 ${cost})` : `팬레터가 ${cost - shards}통 더 필요합니다`}
        </Button>
      }
    >
      <div className="flex gap-3 rounded-xl p-3" style={{ background: `radial-gradient(circle at 22% 40%, ${el.color}44, transparent 60%), linear-gradient(110deg, ${el.deep}, #0e1321 80%)` }}>
        <div className="relative size-28 shrink-0" style={{ filter: state ? undefined : 'grayscale(1) brightness(0.5)' }}>
          <HeroArt key={star} id={id} full className="absolute inset-0 size-full animate-pop" />
        </div>
        <div className="flex min-w-0 flex-1 flex-col justify-center gap-1.5">
          <TypeLine id={id} />
          <span className="flex items-center gap-2">
            <Stars star={state ? star : 0} size={17} />
            {state && <span className="text-[13px] font-bold" style={{ color: STAR_COLORS[starColor(star)]?.color }}>{starName(star)}</span>}
          </span>
          {state && !maxed && (
            <div>
              <Bar value={shards / cost} color={RARITY[hero.rarity].color} label="팬레터" />
              <p className="mt-1 text-xs text-bone-dim">팬레터 {shards} / {cost}</p>
            </div>
          )}
        </div>
      </div>

      {state && closet.length > 0 && (
        <section className="mt-2 oriental-card p-3">
          <h3 className="flex items-baseline justify-between text-sm font-bold">의상<span className="text-xs font-semibold text-bone-mute">모습만 바뀝니다</span></h3>
          <ul className="mt-2 flex gap-2">
            {[{ id: null, name: '기본', desc: '' }, ...closet].map((c) => {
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

      {state && CUTSCENES[id] && (
        <Button className="mt-2 w-full" onClick={() => setReplay(true)}>
          <Clapperboard size={17} className="text-gold" aria-hidden="true" />등장 장면 다시 보기
        </Button>
      )}
      {replay && <CutsceneReplay id={id} onClose={() => setReplay(false)} />}

      <StarEffects hero={hero} star={star} owned={state !== undefined} />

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
      {bonds.length > 0 && <p className="mt-3 text-[13px] text-bone-dim">케미 <b className="text-bone">{bonds.map((b) => b.name).join(', ')}</b></p>}
      <p className="mt-1.5 text-[13px] leading-relaxed text-bone-mute">{hero.lore}</p>
    </Sheet>
  );
}
