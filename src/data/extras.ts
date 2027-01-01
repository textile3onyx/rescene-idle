import type { Aftermath } from './scenes';

/**
 * 스테이지와 따로 보는 번외 이야기. 이야기 탭에서 그 장 바로 아래에 나온다.
 * 영상에서는 누가 어디서 만났는지만 빌리고, 말과 벌어지는 일은 모두 이 게임이 지어낸 것이다.
 */
export interface Extra {
  id: string;
  name: string;
  place: string;
  story: string;
  /** 이 장의 챕터 보스를 이기면 열린다 */
  chapter: number;
  /** 만나는 사람(data/scenes.ts의 GUESTS) */
  cast: readonly string[];
  parts: readonly (Aftermath & { id: string })[];
}

export const EXTRAS: readonly Extra[] = [
  {
    id: 'dining', name: '첫 파인다이닝', place: '간판이 작은 식당', chapter: 5, cast: ['seonmin', 'yeongwoo', 'boxer'],
    story: '첫 영상을 찍던 날 국밥집에서 한 약속이 있다. 조회수가 정한 숫자를 넘으면 삼촌들이 멋진 데서 밥을 사기로 했다. 숫자는 진작 넘었고, 셋은 처음 와 보는 식당 앞에 섰다.',
    parts: [
      {
        id: 'dining:1', title: '국밥집에서 한 약속',
        lines: [
          ['n', '간판이 손바닥만 한 식당 앞. 셋 다 선뜻 문을 못 연다.'],
          ['woni', '삼촌, 그 숫자 넘었어요. 한참 전에 넘었어요.'],
          ['seonmin', '그러게. 국밥 먹다가 한 약속이 이렇게 무서운 거였네.'],
          ['yeongwoo', '형, 카드 챙겼지? 나는 형이 사는 줄 알고 마음만 들고 왔어.'],
          ['woni', '저 이런 데 처음이에요. 신발 벗고 들어가요?'],
          ['yeongwoo', '나도 처음이야. 일단 아무도 벗지 마.'],
        ],
      },
      {
        id: 'dining:2', title: '포크가 세 개',
        lines: [
          ['boxer', '어, 어서 오세요. 자리로 모시겠습니다.'],
          ['woni', '손에 붕대 감으셨네요. 다치셨어요?'],
          ['boxer', '아뇨. 낮에는 체육관에 있다가 와서요. 제가 복서거든요.'],
          ['seonmin', '어쩐지. 물 따르는데 발이 안 보이더라.'],
          ['yeongwoo', '저기요, 포크가 왜 세 개예요? 저희 셋이라서요?'],
          ['boxer', '한 분에 세 개입니다. 접시마다 바깥쪽부터, 라운드 바꾸듯이 쓰시면 돼요.'],
          ['woni', '미나미가 왔으면 벌써 "우이! 오이시~!" 했을 텐데.'],
          ['boxer', '다음 접시 나갑니다. 가드 올리… 아, 냅킨 올려 주세요.'],
        ],
      },
      {
        id: 'dining:3', title: '디저트가 짠 이유',
        lines: [
          ['n', '마지막 접시에 손톱만 한 케이크가 올라왔다. 아무도 먼저 손대지 않았다.'],
          ['woni', '삼촌들은 저한테 왜 이렇게 잘해 줘요?'],
          ['seonmin', '밥 사는 데 이유가 어딨어. 네가 잘 먹으니까 사는 거지.'],
          ['yeongwoo', '그리고 너 아까 빵 남긴 거 봤어. 싸 가자.'],
          ['woni', '…이거 디저트인데 왜 이렇게 짜요.'],
          ['boxer', '앗, 주방에 말씀드릴까요? 그리고 이거, 링에서 쓰는 수건인데 새 거예요.'],
          ['woni', '다음에는 제가 살게요. 멤버들도 다 데리고 올 거예요.'],
          ['seonmin', '들었지? 방금 거 누가 찍었어야 되는데.'],
          ['n', '계산서를 본 선민 삼촌은 한참 말이 없었다. 그래도 문을 나설 때는 제일 크게 웃었다.'],
        ],
      },
    ],
  },
];

const PARTS: readonly string[] = EXTRAS.flatMap((e) => e.parts.map((p) => p.id));
export const isExtraPart = (id: string): boolean => PARTS.includes(id);
/** 열렸는지: 그 장의 챕터 보스를 이겼다 */
export const extraOpen = (e: Extra, stage: number): boolean => stage > e.chapter * 10;
/** 열렸는데 아직 보지 않은 토막이 있는지 */
export const extraWaiting = (stage: number, seen: readonly string[]): boolean => EXTRAS.some((e) => extraOpen(e, stage) && e.parts.some((p) => !seen.includes(p.id)));
