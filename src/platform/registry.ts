import { LianliankanGame } from '../games/lianliankan/LianliankanGame';
import { LianliankanThumbnail } from '../games/lianliankan/LianliankanThumbnail';
import { getLianliankanSummary } from '../games/lianliankan/storage/records';
import type { GameManifest, UpcomingGamePreview } from './types';

export const GAME_REGISTRY: GameManifest[] = [
  {
    id: 'lianliankan',
    route: '/games/lianliankan',
    title: {
      zhTW: 'QQ 風格連連看',
      en: 'Classic Lianliankan',
    },
    subtitle: {
      zhTW: '經典兩轉折消除 · 7 種關卡移位規則',
      en: '2-Turn Tile Matching · 7 Classic Shift Modes',
    },
    description: {
      zhTW: '以經典 QQ 遊戲連連看為藍本打造！支援簡單／普通／困難、無計時休閒模式、指南針提示、重列洗牌與炸彈道具，並提供 3 套高對比扁平 SVG 圖案主題。',
      en: 'Inspired by classic QQ Lianliankan! Features Easy/Normal/Hard presets, Relaxed no-timer mode, Hint compass, Shuffle, Bomb, deadlock auto-shuffle, and 3 bold flat SVG icon packs.',
    },
    category: 'puzzle',
    tags: [
      { zhTW: '益智消除', en: 'Puzzle' },
      { zhTW: '可調難度', en: '3 Difficulties' },
      { zhTW: '道具輔助', en: 'Power-Ups' },
      { zhTW: '電腦／手機', en: 'Desktop & Touch' },
    ],
    status: 'playable',
    accentColor: '#0ea5e9',
    badgeText: { zhTW: '首發經典', en: 'Featured' },
    Thumbnail: LianliankanThumbnail,
    Component: LianliankanGame,
    getSummary: getLianliankanSummary,
  },
];

export const UPCOMING_GAMES: UpcomingGamePreview[] = [
  {
    id: 'upcoming-gomoku',
    title: { zhTW: '經典五子棋', en: 'Gomoku' },
    subtitle: { zhTW: '規劃中：本機雙人與 AI 對弈', en: 'Planned: Local 2P & AI duel' },
    category: 'board',
    accentColor: '#0284c7',
    iconName: 'grid',
  },
  {
    id: 'upcoming-match3',
    title: { zhTW: '寶石對對碰', en: 'Gem Swap' },
    subtitle: { zhTW: '規劃中：連鎖消除高分挑戰', en: 'Planned: Cascade combo matching' },
    category: 'arcade',
    accentColor: '#d97706',
    iconName: 'sparkles',
  },
  {
    id: 'upcoming-memory',
    title: { zhTW: '記憶翻翻樂', en: 'Memory Flip' },
    subtitle: { zhTW: '規劃中：高辨識度圖卡記憶配對', en: 'Planned: High-contrast card pairs' },
    category: 'card',
    accentColor: '#059669',
    iconName: 'layers',
  },
];

export function getGameById(id: string): GameManifest | undefined {
  return GAME_REGISTRY.find((game) => game.id === id);
}

export function getGameByPath(pathname: string): GameManifest | undefined {
  const normalized = pathname.replace(/\/+$/, '') || '/';
  return GAME_REGISTRY.find((game) => game.route === normalized);
}
