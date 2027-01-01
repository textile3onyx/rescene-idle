import { CLASSES } from '@/data/classes';
import { getHero } from '@/data/heroes';
import { CLASS_ICON } from '../ui/iconMaps';

/** 멤버의 유형 한 줄. 든든형·맞받아형처럼 싸우는 방식을 가리킨다 */
export function TypeLine({ id }: { id: string }) {
  const cls = CLASSES[getHero(id).cls];
  const Icon = CLASS_ICON[cls.id];
  return (
    <span className="flex items-center gap-1 text-[13px] font-semibold" style={{ color: cls.color }}>
      <Icon size={14} aria-hidden="true" />
      {cls.name}
    </span>
  );
}
