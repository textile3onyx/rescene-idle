import {
  Brush, Camera, Clapperboard, Crosshair, Crown, Disc3, Drumstick, Lamp, Languages, MessageCircle, MicVocal, ScrollText, Shell, Shield, Sparkles, Stamp, Sword, Swords, Tent,
  Ticket, Wine, Wrench, type LucideIcon,
} from 'lucide-react';
import type { ClassId } from '@/data/classes';
import type { RelicDef } from '@/data/relics';

export const RELIC_ICON: Record<RelicDef['icon'], LucideIcon> = {
  slate: Clapperboard, camera: Camera, tent: Tent, honey: Wine, sparkle: Sparkles, disc: Disc3, bubble: MessageCircle, letters: Languages, shell: Shell,
  chicken: Drumstick, wrench: Wrench, stamp: Stamp, brush: Brush, scroll: ScrollText, lamp: Lamp, crown: Crown, ticket: Ticket, mic: MicVocal,
};

export const CLASS_ICON: Record<ClassId, LucideIcon> = {
  guardian: Shield, swordsman: Sword, fighter: Swords, strategist: Crosshair,
};
