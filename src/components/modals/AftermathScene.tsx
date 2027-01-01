import { useEffect, useState } from 'react';
import { play } from '@/core/sound';
import { shoutIn } from '@/core/voice';
import { aftermathOf, speakerOf, type Aftermath } from '@/data/scenes';
import { stageLabel } from '@/data/stages';
import { pendingAfter } from '@/engine/progress';
import { useGame } from '@/store/gameStore';
import { useUi } from '@/store/uiStore';
import { Button } from '../ui/Button';
import { Popup } from '../ui/Sheet';
import { SpeakerFace, speakerColor } from '../ui/SpeakerFace';

/** 중보스와 챕터 보스를 처음 이긴 뒤 한 번 뜨는 뒷이야기 */
export function AftermathScene() {
  const stage = useGame(pendingAfter);
  const see = useGame((s) => s.seeAfter);
  const wait = useUi((s) => s.revealing || s.powerSave || s.offline !== null || s.touring);
  const scene = aftermathOf(stage);
  return scene && !wait ? <Dialogue key={stage} stage={stage} scene={scene} onClose={() => see(stage)} /> : null;
}

/** 얼굴을 보며 한 마디씩 눌러 넘기는 창. 이야기 탭에서 다시 볼 때와 번외 이야기에도 쓴다 */
export function Dialogue({ stage, scene, label = `${stageLabel(stage)} 그 뒤`, onClose }: { stage: number; scene: Aftermath; label?: string; onClose: () => void }) {
  const [at, setAt] = useState(0);
  const line = scene.lines[at];
  useEffect(() => {
    if (at === 0) play('unlock');
    else play('pop');
    if (line) shoutIn(line[1]);
  }, [at]);
  if (!line) return null;
  const last = at + 1 >= scene.lines.length;
  const next = () => (last ? onClose() : setAt(at + 1));
  const who = speakerOf(stage, line[0]);
  return (
    <Popup label={scene.title} onClose={onClose} glow="#ffcf7a">
      <p className="text-[13px] font-bold text-ember">{label}</p>
      <p className="mt-1 font-display text-[22px] leading-tight font-extrabold break-keep">{scene.title}</p>
      <button type="button" onClick={next} aria-label="다음" className="mt-4 flex h-[176px] w-full flex-col items-center justify-start outline-none">
        <span className="grid h-[76px] place-items-center"><SpeakerFace who={who} className="size-[68px]" /></span>
        <span key={at} className="mt-2 block w-full animate-fade" role="status">
          <span className="block h-5 text-[13px] font-bold" style={{ color: speakerColor(who) }}>{who.name}</span>
          <span className={`mt-1 block text-[15px] leading-snug break-keep ${who.kind === 'none' ? 'text-bone-dim' : 'font-semibold'}`}>{line[1]}</span>
        </span>
      </button>
      <div className="mt-3 flex justify-center gap-1" aria-hidden="true">
        {scene.lines.map((_, i) => <span key={i} className={`size-1.5 rounded-full ${i <= at ? 'bg-gold' : 'bg-soot-600'}`} />)}
      </div>
      <div className="mt-4 flex gap-2">
        {!last && <Button size="lg" className="flex-1" onClick={onClose}>건너뛰기</Button>}
        <Button size="lg" variant="primary" className="flex-[2]" onClick={next}>{last ? '확인' : '다음'}</Button>
      </div>
    </Popup>
  );
}
