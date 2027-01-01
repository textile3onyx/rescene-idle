export type ElementId = 'fire' | 'water' | 'nature' | 'light' | 'dark';

export interface ElementDef {
  id: ElementId;
  color: string;
  deep: string;
}

/** 멤버와 방해꾼을 물들이는 다섯 빛깔. 색으로만 쓰고 전투 수치에는 관여하지 않는다. */
export const ELEMENTS: Record<ElementId, ElementDef> = {
  fire: { id: 'fire', color: '#ff5722', deep: '#6b1f12' },
  water: { id: 'water', color: '#2ce6d8', deep: '#0a4650' },
  nature: { id: 'nature', color: '#38e54d', deep: '#0f4a1e' },
  light: { id: 'light', color: '#ffd60a', deep: '#5a4206' },
  dark: { id: 'dark', color: '#b537f2', deep: '#3a0f5c' },
};
