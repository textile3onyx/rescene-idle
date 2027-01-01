import type { Line } from './scenes';

/**
 * 응원군. 보스에게 지면 다음 도전에 한 팀이 따라와 시작할 때 한 번 거든다. 네 팀이 차례로 온다.
 * 고르거나 키울 것이 없고, 지난 보스를 다시 부를 때는 오지 않는다.
 * 말은 전부 지어낸 것이고, 실존하는 분은 다정한 농담으로만 부른다.
 */
export type HelperId = 'uncles' | 'mom' | 'fans' | 'byeol';

export interface HelperDef {
  id: HelperId;
  /** 재도전 단추에 얹을 얼굴(data/scenes.ts의 GUESTS) */
  face: string;
  /** 진 직후 퀘스트 막대 자리에 흐르는 말 */
  lines: readonly Line[];
  /** 졌다는 알림 뒤에 붙는 말 */
  promise: string;
  /** 도와줄 때 하늘에 뜨는 글 */
  title: string;
  effect: string;
}

export const HELPERS: readonly HelperDef[] = [
  {
    id: 'uncles', face: 'seonmin',
    lines: [['seonmin', '괜찮아, 괜찮아. 다들 처음엔 시동 꺼 먹어.'], ['yeongwoo', '뒤차는 내가 막을게. 다음엔 같이 타고 가자!']],
    promise: '다음 도전에는 삼촌들이 차를 몰고 옵니다.', title: '삼촌들 출동!', effect: '쿵! 보스 생명력 -20%',
  },
  {
    id: 'mom', face: 'mom',
    lines: [['mom', '밥은 묵었나? 빈속으로 싸우니까 그렇제.'], ['woni', '엄마?! 여기까지 어떻게…'], ['mom', '도시락 싸 갖고 갈 테니까 한 번 더 해 봐라.']],
    promise: '다음 도전에는 원이 어머니가 도시락을 싸 옵니다.', title: '원이 어머니의 도시락', effect: '다 같이 먹고 보호막 +30%',
  },
  {
    id: 'fans', face: 'remine',
    lines: [['remine', '괜찮아! 괜찮아! 한 번 더!'], ['woni', '리마인이 왔어요. 이번엔 같이 불러요!']],
    promise: '다음 도전에는 리마인이 함께합니다.', title: '리마인 총출동!', effect: '떼창 타임 바로 시작',
  },
  {
    id: 'byeol', face: 'byeol',
    lines: [['byeol', '멍! 멍멍!'], ['woni', '별이가 먼저 가겠대요. …별이야, 기다려!']],
    promise: '다음 도전에는 별이가 앞장섭니다.', title: '별이가 앞장선다!', effect: '보스가 놀라서 5초 멈칫',
  },
];

/** 응원군이 거드는 때(전투 시작부터의 초)와 크기 */
export const HELP = { at: 1.1, crash: 0.2, lunch: 0.3, bark: 5 } as const;

/** losses번째로 진 뒤에 오는 팀 */
export const helperOf = (losses: number): HelperDef => HELPERS[(Math.max(1, Math.floor(losses)) - 1) % HELPERS.length] as HelperDef;
export const helperById = (id: HelperId): HelperDef => HELPERS.find((h) => h.id === id) as HelperDef;
