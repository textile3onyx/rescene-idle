import { gradeOf } from '@/data/equipment';
import { HeroArt } from '../ui/HeroPortrait';
import { AnvilArt } from './AnvilArt';

/**
 * 선물 상자 옆에 선 그 자리의 멤버.
 * tight(팬덤 레벨업 준비 중)일 때 낮은 화면에서는 대기 정보에 자리를 내준다.
 */
export function ForgeHero({ hero, heat, onForge, tight }: { hero: string | null; heat: number; onForge: () => void; tight: boolean }) {
  return (
    <div className={`relative min-h-0 flex-1 ${tight ? '[@media(max-height:700px)]:hidden' : ''}`}>
      <button type="button" onClick={onForge} tabIndex={-1} aria-hidden="true" className="absolute inset-0 overflow-hidden">
        <span className="absolute inset-[4%] rounded-full" style={{ background: `radial-gradient(circle at 50% 62%, ${gradeOf(heat).color}4d, transparent 64%)` }} />
        {hero && (
          <span className="absolute bottom-[17%] left-[36%] aspect-square h-[82%] -translate-x-1/2">
            <HeroArt id={hero} full className="size-full" />
          </span>
        )}
        <span className="absolute inset-0"><AnvilArt heat={gradeOf(heat).color} /></span>
      </button>
    </div>
  );
}
