import type { MessageKey } from '../../platform/i18n';
import type { DifficultyConfig, DifficultyId, IconPackId, ShiftMode } from './types';

export const DIFFICULTY_ORDER: DifficultyId[] = ['easy', 'normal', 'hard'];

export const DIFFICULTY_CONFIGS: Record<DifficultyId, DifficultyConfig> = {
  easy: {
    id: 'easy',
    rows: 6,
    cols: 8,
    iconCount: 10,
    baseTimeSeconds: 150,
    matchTimeBonus: 3,
    comboWindowMs: 4200,
    initialItems: {
      hint: null, // Unlimited hints on Easy
      shuffle: 5,
      bomb: 3,
    },
    comboRechargeStep: 4,
    basePairScore: 100,
  },
  normal: {
    id: 'normal',
    rows: 8,
    cols: 10,
    iconCount: 16,
    baseTimeSeconds: 180,
    matchTimeBonus: 2.5,
    comboWindowMs: 3600,
    initialItems: {
      hint: 5,
      shuffle: 3,
      bomb: 2,
    },
    comboRechargeStep: 5,
    basePairScore: 120,
  },
  hard: {
    id: 'hard',
    rows: 8,
    cols: 12,
    iconCount: 20,
    baseTimeSeconds: 180,
    matchTimeBonus: 2,
    comboWindowMs: 3200,
    initialItems: {
      hint: 3,
      shuffle: 2,
      bomb: 1,
    },
    comboRechargeStep: 6,
    basePairScore: 150,
  },
};

export interface ShiftModeMeta {
  id: ShiftMode;
  labelKey: MessageKey;
  arrow: string;
}

export const SHIFT_MODE_LIST: ShiftModeMeta[] = [
  { id: 'none', labelKey: 'shiftNone', arrow: '•' },
  { id: 'down', labelKey: 'shiftDown', arrow: '↓' },
  { id: 'left', labelKey: 'shiftLeft', arrow: '←' },
  { id: 'up', labelKey: 'shiftUp', arrow: '↑' },
  { id: 'right', labelKey: 'shiftRight', arrow: '→' },
  { id: 'split-vertical', labelKey: 'shiftSplitVertical', arrow: '↕' },
  { id: 'center-horizontal', labelKey: 'shiftCenterHorizontal', arrow: '→←' },
];

export const SHIFT_MODE_MAP: Record<ShiftMode, ShiftModeMeta> = SHIFT_MODE_LIST.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<ShiftMode, ShiftModeMeta>,
);

/**
 * 7 classic QQ-style shift stages that cycle continuously for campaign mode.
 */
export const CAMPAIGN_STAGES: ShiftMode[] = [
  'none',
  'down',
  'left',
  'up',
  'right',
  'split-vertical',
  'center-horizontal',
];

export function getCampaignShiftMode(stage: number): ShiftMode {
  const safeStage = Math.max(1, Math.floor(stage));
  return CAMPAIGN_STAGES[(safeStage - 1) % CAMPAIGN_STAGES.length];
}

export function getCampaignStageBonus(stage: number): number {
  return Math.max(1, Math.floor(stage)) * 250;
}

export interface IconPackMeta {
  id: IconPackId;
  labelKey: MessageKey;
}

export const ICON_PACK_LIST: IconPackMeta[] = [
  { id: 'classic', labelKey: 'llkPackClassic' },
  { id: 'animals', labelKey: 'llkPackAnimals' },
  { id: 'symbols', labelKey: 'llkPackSymbols' },
];

export const DIFFICULTY_LABEL_KEY: Record<DifficultyId, MessageKey> = {
  easy: 'llkEasy',
  normal: 'llkNormal',
  hard: 'llkHard',
};
