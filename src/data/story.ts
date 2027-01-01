import type { GuideMood } from './quests';
import { THEMES, type ThemeId } from './stages';

/**
 * 장마다 부탁을 건네는 사람들. 이름 대신 하는 일로만 부르고, 말은 모두 이 게임이 지어낸 것이다.
 * 서예 선생님, 종부님처럼 영상에 나온 분에게서 자리만 빌린 경우에도 실명과 영상 속 대사는 쓰지 않고, 얼굴은 닮지 않은 일반적인 그림으로 둔다.
 */
export interface NpcDef {
  name: string;
  /** 이름과 얼굴 테두리의 색 */
  color: string;
  lines: Record<GuideMood, string>;
}

export const NPCS: Record<ThemeId, readonly [NpcDef, NpcDef]> = {
  debut: [
    {
      name: 'PD님', color: '#e0443c',
      lines: {
        fight: '카메라 앞이 어수선하네. 방해꾼부터 정리하고 다시 가자.',
        train: '첫 영상은 기본기야. 연습 조금만 더 하고 찍자.',
        team: '혼자 가는 길이 아니야. 멤버들 소식부터 챙기자.',
      },
    },
    {
      name: '안무 선생님', color: '#9a6cf0',
      lines: {
        fight: '긴장이 몸에 붙었네. 털어 낼 때까지 움직여.',
        train: '한 번 더. 될 때까지가 아니라 안 틀릴 때까지.',
        team: '혼자 잘하는 건 반이야. 같이 맞을 때까지 챙겨.',
      },
    },
  ],
  bear: [
    {
      name: '산장지기 아저씨', color: '#8a5a34',
      lines: {
        fight: '곰들이 또 내려왔어. 살살 달래서 돌려보내 줘.',
        train: '산은 체력이야. 올라가기 전에 몸부터 풀어.',
        team: '산은 같이 올라야 덜 힘들어. 일행부터 챙기고 가.',
      },
    },
    {
      name: '매점 사장님', color: '#5fa84a',
      lines: {
        fight: '다람쥐가 과자 진열대를 털어 갔어요. 좀 쫓아 줘요.',
        train: '컵라면 익는 동안 연습 한 판 어때요.',
        team: '편지가 와 있던데요. 읽고 힘내서 다녀와요.',
      },
    },
  ],
  gyaru: [
    {
      name: '메이크업 선생님', color: '#ff7ab0',
      lines: {
        fight: '반짝이가 사방으로 튀어요. 촬영 전에 좀 걷어 내 줘요.',
        train: '표정도 연습이에요. 거울 보고 열 번만 더.',
        team: '오늘 주인공이 누군지 알죠. 한 명씩 다 챙겨 봐요.',
      },
    },
    {
      name: '스타일리스트 실장님', color: '#e8a83c',
      lines: {
        fight: '속눈썹이 날아다니네. 옷에 붙기 전에 잡아 줘.',
        train: '옷은 자세가 입는 거야. 어깨 펴고 다시.',
        team: '응원 메시지가 잔뜩 왔어. 읽어 보고 기운 내.',
      },
    },
  ],
  saturi: [
    {
      name: '택시 기사님', color: '#e8c83c',
      lines: {
        fight: '길에 말풍선이 잔뜩 떠 있네요. 좀 치워 주시면 갑니다.',
        train: '말은 입에 붙어야지요. 가는 동안 연습하세요.',
        team: '일행이 더 있다 카던데요. 다 태우고 갑시다.',
      },
    },
    {
      name: '시장 할머니', color: '#d8744a',
      lines: {
        fight: '빨간펜이 간판을 자꾸 고쳐 쌓네. 좀 말려 도.',
        train: '말은 배에서 나오는 기라. 밥 묵고 소리 함 질러 봐라.',
        team: '편지는 꼭 읽어 봐라. 쓴 사람 마음이 다 들었다.',
      },
    },
  ],
  geoje: [
    {
      name: '통닭집 이모', color: '#e8943c',
      lines: {
        fight: '갈매기가 자꾸 닭을 채 간다 아이가. 좀 쫓아 도.',
        train: '튀기는 동안 가만 있지 말고 몸 좀 풀어라.',
        team: '밥은 다 같이 먹어야 맛있다. 다들 불러 온나.',
      },
    },
    {
      name: '해녀 할머니', color: '#3c9ac8',
      lines: {
        fight: '갯벌에 지렁이가 천지다. 발 조심하고 좀 걷어 내라.',
        train: '물에 들기 전에 숨부터 고르는 기다. 연습해라.',
        team: '바다는 혼자 드가는 기 아이다. 짝부터 챙기라.',
      },
    },
  ],
  duo: [
    {
      name: '매니저 언니', color: '#4a8cd8',
      lines: {
        fight: '대기실이 난장판이야. 굴러다니는 것부터 치우자.',
        train: '순서 기다리는 동안 합 한 번 더 맞춰.',
        team: '저 둘은 붙여 놔야 일이 돼. 같이 데리고 다녀.',
      },
    },
    {
      name: '경비 아저씨', color: '#7a8ba8',
      lines: {
        fight: '복도에 나사가 굴러다녀요. 밟기 전에 주워 줘요.',
        train: '늦게까지 연습하네. 불은 켜 둘 테니 더 해요.',
        team: '대기실에 편지가 쌓였어요. 가는 길에 챙겨 가요.',
      },
    },
  ],
  japan: [
    {
      name: '서예 선생님', color: '#7a90d8',
      lines: {
        fight: '먹물이 또 도망갔네요. 종이에 떨어지기 전에 잡아 주세요.',
        train: '한 획을 백 번. 글씨도 노래도 그렇게 늡니다.',
        team: '여럿이 쓰면 글씨가 커져요. 다 같이 붓을 잡아 봐요.',
      },
    },
    {
      name: '문구점 사장님', color: '#d8a03c',
      lines: {
        fight: '공중전화가 가게 문을 막고 동전을 조르네요. 좀 데려가 줘요.',
        train: '공책도 첫 장이 제일 떨려요. 두 장째부터는 술술 넘어가지요.',
        team: '붓은 한 자루보다 한 다발이 싸요. 다 같이 오면 더 얹어 줄게요.',
      },
    },
  ],
  silla: [
    {
      name: '문화해설사 선생님', color: '#c8a03c',
      lines: {
        fight: '도깨비불이 관람로를 막고 있어요. 길 좀 터 주세요.',
        train: '천 년을 버틴 건 기본기예요. 자세부터 다시 볼까요.',
        team: '공주님께 온 서신이 있어요. 잊지 말고 전해 주세요.',
      },
    },
    {
      name: '종갓집 종부님', color: '#6fa87a',
      lines: {
        fight: '흙 인형들이 밥상 앞까지 줄을 섰네요. 좀 돌려보내 줘요.',
        train: '밥 뜸 들이는 동안 한 곡만 맞춰 보고 와요.',
        team: '다섯 그릇 퍼 뒀어요. 식기 전에 다 불러와요.',
      },
    },
  ],
  stage: [
    {
      name: '무대 감독님', color: '#f0d060',
      lines: {
        fight: '객석에 안개가 깔렸어. 큐 들어가기 전에 걷어 내.',
        train: '리허설 한 번 더 간다. 동선 틀리면 처음부터야.',
        team: '다섯이 다 있어야 큐를 준다. 빠진 사람 없나 봐.',
      },
    },
    {
      name: '객석의 팬', color: '#ff8ac8',
      lines: {
        fight: '응원봉이 꺼져서 안 보여요. 불 좀 켜 주세요!',
        train: '연습 영상도 다 챙겨 봐요. 오늘도 기다릴게요.',
        team: '편지 썼어요. 다섯 명 모두한테요!',
      },
    },
  ],
};

/** 그 장의 index번째 부탁을 건네는 사람. 두 사람이 번갈아 나온다 */
export function npcOf(chapter: number, index: number): NpcDef & { face: string } {
  const theme = THEMES[(Math.max(1, chapter) - 1) % THEMES.length]!;
  const who = index % 2 === 0 ? 0 : 1;
  return { ...NPCS[theme.id][who], face: faceOf(theme.id, who) };
}

/** 인물 얼굴 그림의 이름(render/spriteMap.ts의 FACE_ART) */
export const faceOf = (theme: ThemeId, who: 0 | 1): string => `${theme}:${who}`;

/** 9-10을 넘긴 뒤 한 번 나오는 엔딩 글 */
export const ENDING: readonly string[] = [
  '막이 열렸다.',
  '작은 스튜디오에서 꾸벅 인사하던 날부터, 산과 바다와 대기실을 지나고, 미나미의 동네와 천년의 밤까지 건너 여기에 왔다.',
  '객석의 안개는 걷혔고, 다섯 개의 마이크가 나란히 섰다.',
  '이 이야기는 여기까지다. 진짜 무대는 게임 밖에서 이어진다.',
];
