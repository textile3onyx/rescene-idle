import type { ThemeId } from './stages';

/**
 * 장마다 하나씩, 이 게임을 위해 새로 지은 배경음악. 실제 노래의 음원이나 선율은 쓰지 않는다.
 *
 * 선율은 8분음표 하나가 한 칸이다. 숫자는 음계의 몇 번째 음인지, '는 한 옥타브 위, ,는 아래, -는 이어 끌기, .는 쉼.
 * 화음은 한 마디에 하나이고 그 음계의 몇 번째 음 위에 쌓은 3화음인지 적는다.
 */
export interface Section {
  chords: readonly number[];
  melody: string;
}

export interface Track {
  bpm: number;
  /** 으뜸음의 MIDI 번호 */
  root: number;
  scale: 'major' | 'minor';
  /** 뒷박을 미는 정도 0~0.33 */
  swing: number;
  lead: 'square' | 'triangle' | 'sawtooth' | 'pluck';
  /** 16분음표 16칸. x는 세게, o는 여리게 */
  kick: string;
  snare: string;
  hat: string;
  bass: string;
  /** 화음을 뜯는 자리 */
  comp: string;
  /** 나무통·북처럼 음이 있는 타악기 */
  wood?: string;
  verse: Section;
  /** 떼창 타임에 나오는 후렴 */
  chorus: Section;
}

const join = (...bars: string[]): string => bars.join(' ');

export const TRACKS: Readonly<Record<ThemeId, Track>> = {
  // 조심스럽게 첫 영상을 올리는 밤
  debut: {
    bpm: 100, root: 60, scale: 'major', swing: 0.08, lead: 'triangle',
    kick: 'x.......x.o.....', snare: '....x.......x...', hat: 'o.o.o.o.o.o.o.oo', bass: 'x.....x.x.......', comp: '..x...x...x...x.',
    verse: {
      chords: [1, 5, 6, 4, 1, 5, 4, 5],
      melody: join("3 . 5 3 1 - . 2", "2 - . 5, 7, - 1 2", "1 . 3 1 6, - . 7,", "1 - 6, 1 4 - 3 2", "3 . 5 3 5 - . 6", "5 - 2 3 2 - . 1", "1 2 1 6, 4 - 3 1", "2 - - . 5, 6, 7, ."),
    },
    chorus: {
      chords: [4, 5, 3, 6, 4, 5, 1, 1],
      melody: join("1' - 6 1' 6 - 5 4", "5 - 7 5 2 - 3 5", "7 - 5 3 5 - 3 5", "6 - 3 5 6 - 1' 7", "6 1' 6 4 1' - 2' 1'", "7 - 5 7 2' - 1' 7", "1' - 5 3 5 - 3 5", "1' - - - . . 5 6"),
    },
  },
  // 뒤뚱뒤뚱 산길을 오르는 곰
  bear: {
    bpm: 108, root: 55, scale: 'major', swing: 0.28, lead: 'square',
    kick: 'x.......x.......', snare: '....o.......o...', hat: '..o...o...o...o.', bass: 'x.......x.......', comp: '....x.......x...', wood: '..x.....x.x.....',
    verse: {
      chords: [1, 1, 4, 4, 5, 5, 1, 5],
      melody: join("1 . 3 . 5 . 3 .", "1 3 5 3 5 - . .", "4 . 6 . 1' . 6 .", "4 6 1' 6 4 - . .", "5 . 7 . 2' . 7 .", "5 6 7 6 5 - 4 2", "3 . 1 . 5, . 1 .", "2 - 5, - . . . ."),
    },
    chorus: {
      chords: [1, 4, 5, 1, 6, 4, 5, 1],
      melody: join("5 5 - 3 5 5 - 3", "6 6 - 4 6 - 1' -", "7 7 - 5 2' - 7 -", "1' - 5 - 3 - 5 -", "6 6 - 3 1' - 6 -", "4 - 6 - 1' 7 6 4", "5 6 7 5 2' - 7 -", "1' - . 1' . . . ."),
    },
  },
  // 미러볼 아래의 빠른 춤
  gyaru: {
    bpm: 144, root: 57, scale: 'minor', swing: 0, lead: 'sawtooth',
    kick: 'x...x...x...x...', snare: '....x.......x...', hat: '..x...x...x...x.', bass: '..x...x...x...x.', comp: 'x..x..x.x..x..x.',
    verse: {
      chords: [6, 7, 1, 1, 6, 7, 3, 5],
      melody: join("3 3 . 1 3 - 4 3", "2 2 . 7, 2 - 3 2", "1 - 3 5 5 - 4 3", "5 - . . 1 3 5 7", "1' - 6 1' 1' - 7 6", "7 - 4 7 7 - 6 5", "5 - 3 5 7 - 5 3", "5 - 4 2 5 - . ."),
    },
    chorus: {
      chords: [6, 7, 5, 1, 6, 7, 1, 1],
      melody: join("6 - 1' 6 3' - 1' -", "2' - 7 2' 2' - 3' 4'", "2' - 7 5 7 - 2' -", "3' - 1' 5 1' - . 5", "1' 1' - 3' 3' - 1' 6", "2' 2' - 4' 4' - 3' 2'", "3' - 5' - 3' 1' 5 3", "1' - - . . . 5 5"),
    },
  },
  // 말장단이 살아 있는 골목
  saturi: {
    bpm: 114, root: 62, scale: 'minor', swing: 0.14, lead: 'square',
    kick: 'x..x......x.....', snare: '....x.......x..o', hat: 'x.oox.oox.oox.oo', bass: 'x..x..x...x.x...', comp: '..x..x....x..x..', wood: '......x.......x.',
    verse: {
      chords: [1, 4, 1, 7, 1, 4, 5, 1],
      melody: join("1 . 1 3 . 4 5 .", "4 . 6 4 1 - . 3", "5 5 . 4 3 . 1 .", "7, . 2 . 4 - 3 2", "1 . 1 3 5 . 7 5", "4 . 6 1' 6 - 4 .", "5 5 . 4 2 . 7, .", "1 - . . 1 1 . ."),
    },
    chorus: {
      chords: [1, 7, 6, 7, 1, 7, 6, 1],
      melody: join("1' 1' . 7 5 . 5 7", "7 7 . 5 4 . 4 5", "6 . 1' . 3' - 1' 6", "2' - 1' 7 4 - 5 7", "1' 1' . 7 1' . 3' .", "2' 2' . 1' 7 . 5 4", "3 4 6 1' 3' - 1' 7", "1' - 1' - . . . ."),
    },
  },
  // 바닷바람을 맞으며 달리는 길
  geoje: {
    bpm: 124, root: 62, scale: 'major', swing: 0, lead: 'pluck',
    kick: 'x.....x.x.......', snare: '....x.......x...', hat: 'x.o.x.o.x.o.x.o.', bass: 'x.x...x.x.x...x.', comp: 'x.xx..x.x.xx..x.',
    verse: {
      chords: [1, 3, 4, 5, 1, 6, 2, 5],
      melody: join("5 - 3 5 1' - 7 5", "7 - 5 3 5 - . 3", "4 - 6 1' 6 - 5 4", "5 - 2 4 5 - . .", "5 - 3 5 1' - 2' 1'", "1' - 6 3 6 - . 5", "4 - 2 4 6 - 5 4", "5 - - . 5 6 7 ."),
    },
    chorus: {
      chords: [4, 5, 1, 6, 4, 5, 1, 1],
      melody: join("1' - - 6 1' - 6 -", "2' - - 7 2' - 3' -", "3' - 5 3' 3' 2' 1' -", "1' - 6 1' 3' - 2' 1'", "1' - 4 6 1' - 6 4", "2' - 5 7 2' - 3' 2'", "1' - 3' - 5' - 3' -", "1' - - - . . . ."),
    },
  },
  // 고칠수록 어긋나는 대기실
  duo: {
    bpm: 104, root: 58, scale: 'major', swing: 0.3, lead: 'square',
    kick: 'x.....x...x.....', snare: '....x.......x...', hat: 'o..oo..oo..oo..o', bass: 'x...x...x...x...', comp: '......x.......x.', wood: 'x.xx....x.x..x..',
    verse: {
      chords: [1, 6, 2, 5, 1, 6, 4, 5],
      melody: join("1 3 . 5 . 5 3 .", "6 5 . 3 . 1 . .", "2 4 . 6 . 6 4 .", "5 4 . 2 7, . . .", "1 3 . 5 1' . 5 .", "6 1' . 6 3 . . .", "4 . 6 . 1' . 6 4", "5 . 5, . . 5 5 ."),
    },
    chorus: {
      chords: [4, 5, 3, 6, 2, 5, 1, 1],
      melody: join("6 - 4 6 1' - . 6", "7 - 5 7 2' - . 7", "5 - 7 5 3 - 5 7", "1' - 6 - 3 . 6 7", "2' - 6 2' 4' - 2' 6", "7 - 2' 7 5 - 7 2'", "1' - 3' 1' 5 - 3 5", "1' . 1' . . . . ."),
    },
  },
  // 먹을 갈고 바다를 보는 오후
  japan: {
    bpm: 112, root: 64, scale: 'major', swing: 0.12, lead: 'pluck',
    kick: 'x..x....x.x.....', snare: '....x.......x...', hat: '..o...o...o...o.', bass: 'x.....x.x.......', comp: '..x...x...x...x.', wood: 'x...x.x...x.x...',
    verse: {
      chords: [1, 4, 2, 5, 1, 4, 5, 1],
      melody: join("5 . 6 5 1' - . 6", "6 - 5 4 6 - . .", "4 . 5 6 2' - 1' 6", "5 - . 2 5 - . .", "1' . 2' 1' 5 - 6 5", "4 - 6 1' 6 - 5 4", "2 . 4 5 2 - 4 5", "1 - - . 1 2 4 5"),
    },
    chorus: {
      chords: [4, 5, 1, 6, 4, 5, 1, 1],
      melody: join("1' - 2' 1' 6 - 5 6", "2' - 1' 2' 5 - 6 1'", "5' - 4' 2' 1' - 2' -", "6 1' 2' 1' 6 - . 6", "4' - 2' 4' 1' - 6 1'", "2' - 2' 4' 5' - 4' 2'", "1' - 5 6 1' - 2' 4'", "1' - - - . . . ."),
    },
  },
  // 등불이 흔들리는 천년의 밤
  silla: {
    bpm: 84, root: 57, scale: 'minor', swing: 0.1, lead: 'pluck',
    kick: 'x.........x.....', snare: '................', hat: '....o.......o...', bass: 'x.......x.......', comp: '....x..x....x...', wood: 'x.....x...x.x...',
    verse: {
      chords: [1, 1, 7, 1, 4, 1, 7, 1],
      melody: join("1 - - 3 5 - - 4", "3 - 1 - . . 3 4", "4 - - 5 7 - 5 4", "5 - - - . . . .", "1' - - 7 4 - 5 7", "5 - 4 3 1 - . 3", "4 - 3 - 7, - 1 3", "1 - - - . . . ."),
    },
    chorus: {
      chords: [6, 7, 1, 1, 4, 7, 1, 1],
      melody: join("3' - - 1' 3' - 4' -", "4' - - 3' 7 - 1' 7", "1' - 3' - 5' - - 4'", "3' - 1' - 5 - - -", "1' - - 3' 4' - 3' 1'", "7 - - 1' 4' - 3' 7", "1' - 3' 1' 5 - 7 -", "1' - - - . . . ."),
    },
  },
  // 막이 오르기 직전
  stage: {
    bpm: 128, root: 57, scale: 'major', swing: 0, lead: 'sawtooth',
    kick: 'x...x...x...x...', snare: '....x.......x..o', hat: '..x.o.x...x.o.xo', bass: 'x.xx..x.x.xx..x.', comp: 'x...x..x..x...x.',
    verse: {
      chords: [6, 4, 1, 5, 6, 4, 5, 5],
      melody: join("6 - 6 5 3 - . 5", "6 - 4 6 1' - . 1'", "1' - 5 3 5 - . 3", "5 - 2 5 7 - 6 5", "6 - 6 5 3 - 6 1'", "1' - 6 4 6 - 1' 2'", "2' - 7 5 7 - 2' -", "2' - - - . . 5 6"),
    },
    chorus: {
      chords: [4, 5, 6, 1, 4, 5, 1, 1],
      melody: join("1' - 1' 2' 4' - 3' 1'", "2' - 7 - 5 - 7 2'", "3' - 3' 2' 1' - 6 -", "5 - 1' 3' 5' - 3' -", "4' - 1' 4' 6' - 5' 4'", "5' - 2' - 7 - 2' 5'", "3' - 1' 3' 5' - 3' 1'", "1' - 1' - 1' - . ."),
    },
  },
};

/**
 * 그 장과 함께 듣기 좋은 리센느의 노래. 게임 안에서 틀지 않고, 누르면 유튜브에서 공식 영상을 찾아 준다.
 * 어느 곡을 어느 장에 놓을지는 이 게임이 골랐다.
 */
export const SONGS: Readonly<Record<ThemeId, string>> = {
  debut: 'UhUh', bear: 'Pinball', gyaru: 'LOVE ATTACK', saturi: 'Glow Up', geoje: 'Deja Vu', duo: 'YoYo', japan: 'Bloom', silla: 'Runaway', stage: 'With',
};

export const songLink = (theme: ThemeId): string => `https://www.youtube.com/results?search_query=${encodeURIComponent(`RESCENE 리센느 ${SONGS[theme]} official`)}`;

const STEPS = { major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10] } as const;

/** 음계의 n번째 음(1부터)의 MIDI 번호. oct는 더할 옥타브 */
export function degree(t: Track, n: number, oct = 0): number {
  const i = n - 1;
  const wrap = Math.floor(i / 7);
  return t.root + (STEPS[t.scale][((i % 7) + 7) % 7] ?? 0) + 12 * (wrap + oct);
}

export interface Note { midi: number; len: number }

/** 선율 글을 8분음표 칸마다의 음으로 푼다. 쉬거나 끄는 칸은 null */
export function parseMelody(t: Track, text: string): (Note | null)[] {
  const out: (Note | null)[] = [];
  let held: Note | null = null;
  for (const tok of text.split(' ')) {
    if (tok === '-') {
      if (held) held.len += 1;
      out.push(null);
      continue;
    }
    if (tok === '.') {
      held = null;
      out.push(null);
      continue;
    }
    held = { midi: degree(t, Number(tok[0]), tok.endsWith("'") ? 1 : tok.endsWith(',') ? -1 : 0), len: 1 };
    out.push(held);
  }
  return out;
}
