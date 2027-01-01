import { useMemo, useState } from 'react';
import { BOND_MAX, BOND_SCALE, BONDS, bondState, type BondDef } from '@/data/bonds';
import { ELEMENTS } from '@/data/elements';
import { getHero, HEROES, RARITY } from '@/data/heroes';
import { canPromote, MAX_STAR, STAR_COLORS, starColor, starCost } from '@/data/stars';
import type { ModKey, Mods } from '@/data/mods';
import { bondMods, collectionMods } from '@/engine/stats';
import { play } from '@/core/sound';
import { useGame } from '@/store/gameStore';
import { useUi } from '@/store/uiStore';
import { modsText, modText } from '../hero/heroBits';
import { HeroSheet } from '../hero/HeroSheet';
import { HeroPortrait } from '../ui/HeroPortrait';
import { Sheet } from '../ui/Sheet';
import { Bar, Segmented, Stars } from '../ui/bits';

const totalText = (mods: Mods) => (Object.keys(mods) as ModKey[]).filter((k) => mods[k]).map((k) => modText(k, mods[k] ?? 0)).join(' · ');
const scaled = (mods: Mods, by: number): Mods => Object.fromEntries((Object.keys(mods) as ModKey[]).map((k) => [k, (mods[k] ?? 0) * by]));

function HeroGrid({ onDetail }: { onDetail: (id: string) => void }) {
  const heroes = useGame((s) => s.heroes);
  const totals = useMemo(() => totalText(collectionMods(heroes)), [heroes]);
  return (
    <>
      <p className="mt-3 text-[13px] leading-relaxed text-patina">{totals}</p>
      <p className="text-[13px] text-bone-mute">합류한 멤버의 효과는 무대에 서지 않아도 팀 전체에 더해집니다.</p>
      <div className="mt-2 grid grid-cols-3 gap-2">
        {HEROES.map((h) => {
          const st = heroes[h.id];
          const cost = st ? starCost(h.rarity, st.star) : 0;
          const maxed = (st?.star ?? 0) >= MAX_STAR;
          const ready = st !== undefined && canPromote(h.rarity, st);
          return (
            <button
              key={h.id}
              type="button"
              onClick={() => { play('tap'); onDetail(h.id); }}
              aria-label={`${h.name}${st ? ` ${st.star}성` : ' 아직 합류 전'}${ready ? ', 별 올리기 가능' : ''}`}
              className="relative flex flex-col items-center gap-1 oriental-card px-1.5 pt-1.5 pb-2 hover:brightness-125"
            >
              <span className="relative block w-full">
                <HeroPortrait id={h.id} locked={!st} className="aspect-square w-full" />
                <span className="absolute top-1.5 right-1.5 size-2.5 rounded-full ring-2 ring-soot-950" style={{ background: ELEMENTS[h.element].color }} />
              </span>
              <span className={`max-w-full truncate text-center text-[13px] font-bold ${st ? '' : 'text-bone-mute'}`}>{h.name}</span>
              {st ? (
                <>
                  <Stars star={st.star} size={10} />
                  <Bar value={maxed ? 1 : st.shards / cost} color={ready ? '#2ce6d8' : RARITY[h.rarity].color} className="h-1.5 w-full" label="팬레터" />
                  <span className={`text-xs leading-none ${ready ? 'font-bold text-patina' : 'text-bone-mute'}`}>{maxed ? '최대' : ready ? '별 올리기' : `${st.shards}/${cost}`}</span>
                </>
              ) : (
                <span className="text-xs text-bone-mute">합류 전</span>
              )}
            </button>
          );
        })}
      </div>
    </>
  );
}

function BondCard({ bond, onDetail }: { bond: BondDef; onDetail: (id: string) => void }) {
  const heroes = useGame((s) => s.heroes);
  const st = bondState(bond, heroes);
  const n = bond.heroes.length;
  const on = st.level > 0;
  const now = scaled(bond.mods, BOND_SCALE[st.level - 1] ?? 0);
  const next = scaled(bond.mods, BOND_SCALE[st.level] ?? 0);
  return (
    <li className={`rounded-xl p-3 ${on ? 'bg-[linear-gradient(110deg,#3d2618,#151d34_70%)]' : 'bg-soot-800'}`}>
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="font-display text-base font-bold">{bond.name}</h3>
        <span className={`shrink-0 text-[13px] font-extrabold ${on ? 'text-gold' : 'text-bone-mute'}`}>{on ? `Lv.${st.level}${st.level >= BOND_MAX ? ' 최대' : ''}` : `${st.owned}/${n}인`}</span>
      </div>
      <p className="text-[13px] text-bone-mute">{bond.desc}</p>
      <ul className="mt-2 flex gap-1.5">
        {bond.heroes.map((id) => {
          const h = heroes[id];
          return (
            <li key={id} className="w-[58px] min-w-0">
              <button type="button" onClick={() => { play('tap'); onDetail(id); }} className="flex w-full flex-col items-center gap-0.5" aria-label={`${getHero(id).name} ${h ? `${h.star}성` : '합류 전'}`}>
                <HeroPortrait id={id} locked={!h} className="size-[46px]" />
                <span className={`max-w-full truncate text-xs font-semibold ${h ? '' : 'text-bone-mute'}`}>{getHero(id).name}</span>
                <span className={`text-xs leading-none font-bold ${h ? '' : 'text-bone-mute'}`} style={h ? { color: STAR_COLORS[starColor(h.star)]?.color } : undefined}>{h ? `★${h.star}` : '없음'}</span>
              </button>
            </li>
          );
        })}
      </ul>
      {st.next > 0 && (
        <div className="mt-2">
          <Bar value={on ? st.stars / st.next : st.owned / n} color={on ? '#ffc940' : '#8fa2b8'} className="h-1.5" label="다음 케미 레벨까지" />
          <p className="mt-1 text-xs text-bone-dim">{on ? `별 합계 ★${st.stars} / ★${st.next}이면 Lv.${st.level + 1}` : `${n}명이 모두 합류하면 Lv.1`}</p>
        </div>
      )}
      <p className="mt-1.5 text-[13px] leading-snug">
        {on && <b className="text-patina">{modsText(now)}</b>}
        {st.next > 0 && <span className="text-bone-mute">{on && ' → '}{modsText(next)}</span>}
      </p>
    </li>
  );
}

function BondList({ onDetail }: { onDetail: (id: string) => void }) {
  const heroes = useGame((s) => s.heroes);
  const totals = useMemo(() => totalText(bondMods(heroes)), [heroes]);
  const list = useMemo(() => {
    const rows = BONDS.map((b) => ({ b, st: bondState(b, heroes) }));
    // 이미 이어진 케미를 먼저, 그다음은 다 모으기에 가까운 순서로 보여 준다.
    return rows.sort((x, y) => Number(y.st.level > 0) - Number(x.st.level > 0) || x.b.heroes.length - x.st.owned - (y.b.heroes.length - y.st.owned)).map((r) => r.b);
  }, [heroes]);
  return (
    <>
      <p className="mt-3 text-[13px] leading-relaxed text-patina">{totals || '아직 이어진 케미가 없습니다'}</p>
      <p className="text-[13px] text-bone-mute">함께하는 멤버가 모이고 별이 오르면 팀 전체가 강해집니다.</p>
      <ul className="mt-2 space-y-2">{list.map((b) => <BondCard key={b.id} bond={b} onDetail={onDetail} />)}</ul>
    </>
  );
}

/** 멤버 도감과 케미 */
export function CodexSheet() {
  const heroes = useGame((s) => s.heroes);
  const [view, setView] = useState<'heroes' | 'bonds'>('heroes');
  const [detail, setDetail] = useState<string | null>(null);
  const owned = HEROES.filter((h) => heroes[h.id]).length;
  const bonds = BONDS.filter((b) => bondState(b, heroes).level > 0).length;
  return (
    <>
      <Sheet title="멤버" onClose={() => useUi.setState({ sheet: null })}>
        <div className="sticky top-0 z-10 bg-soot-850 pb-1">
          <Segmented
            label="도감 보기"
            value={view}
            onChange={(v) => { play('tap'); setView(v); }}
            options={[{ value: 'heroes', label: `멤버 ${owned}/${HEROES.length}` }, { value: 'bonds', label: `케미 ${bonds}/${BONDS.length}` }]}
          />
        </div>
        {view === 'heroes' ? <HeroGrid onDetail={setDetail} /> : <BondList onDetail={setDetail} />}
      </Sheet>
      {detail && <HeroSheet id={detail} onClose={() => setDetail(null)} />}
    </>
  );
}
