import { restoreSave, SAVE_VERSION, upgradeSave } from './initial';
import type { SaveState } from './types';

/**
 * 저장 코드. 진행은 브라우저마다 따로 남으므로 다른 기기나 새 주소로 옮길 때 이 글을 복사해 간다.
 * { v: 스키마 버전, s: 저장 상태 }를 UTF-8 바이트로 바꿔 Base64로 적는다.
 */
export function encodeSave(save: SaveState): string {
  const bytes = new TextEncoder().encode(JSON.stringify({ v: SAVE_VERSION, s: save }));
  let raw = '';
  for (const b of bytes) raw += String.fromCharCode(b);
  return btoa(raw);
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** 저장 코드를 읽는다. 잘렸거나 다른 글이거나 더 새로운 버전에서 만든 코드면 null */
export function decodeSave(code: string): SaveState | null {
  try {
    // 메신저를 거치며 끼어든 줄바꿈과 빈칸은 버린다.
    const raw = atob(code.replace(/\s+/g, ''));
    const data: unknown = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(raw, (c) => c.charCodeAt(0))));
    if (!isRecord(data) || !isRecord(data.s)) return null;
    const { v, s } = data;
    if (typeof v !== 'number' || !Number.isInteger(v) || v < 1 || v > SAVE_VERSION) return null;
    if (typeof s.stage !== 'number' || !isRecord(s.heroes)) return null;
    // 코드를 만든 뒤 흐른 시간은 방치 보상으로 치지 않는다.
    return { ...restoreSave(upgradeSave(s, v)), lastSeen: Date.now() };
  } catch {
    return null;
  }
}
