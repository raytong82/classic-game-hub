import { lazy } from 'react';
import { Game2048Thumbnail } from '../games/game2048/Game2048Thumbnail';
import { get2048Summary } from '../games/game2048/storage/records';
import { GemSwapThumbnail } from '../games/gemswap/GemSwapThumbnail';
import { getGemSwapSummary } from '../games/gemswap/storage/records';
import { GomokuThumbnail } from '../games/gomoku/GomokuThumbnail';
import { getGomokuSummary } from '../games/gomoku/storage/records';
import { LianliankanThumbnail } from '../games/lianliankan/LianliankanThumbnail';
import { getLianliankanSummary } from '../games/lianliankan/storage/records';
import { MemoryThumbnail } from '../games/memory/MemoryThumbnail';
import { getMemorySummary } from '../games/memory/storage/records';
import { MinesweeperThumbnail } from '../games/minesweeper/MinesweeperThumbnail';
import { getMinesweeperSummary } from '../games/minesweeper/storage/records';
import { SudokuThumbnail } from '../games/sudoku/SudokuThumbnail';
import { getSudokuSummary } from '../games/sudoku/storage/records';
import type { GameManifest, UpcomingGamePreview } from './types';

const LianliankanGame = lazy(() =>
  import('../games/lianliankan/LianliankanGame').then((m) => ({ default: m.LianliankanGame })),
);
const GomokuGame = lazy(() =>
  import('../games/gomoku/GomokuGame').then((m) => ({ default: m.GomokuGame })),
);
const MemoryGame = lazy(() =>
  import('../games/memory/MemoryGame').then((m) => ({ default: m.MemoryGame })),
);
const MinesweeperGame = lazy(() =>
  import('../games/minesweeper/MinesweeperGame').then((m) => ({ default: m.MinesweeperGame })),
);
const Game2048Game = lazy(() =>
  import('../games/game2048/Game2048Game').then((m) => ({ default: m.Game2048Game })),
);
const GemSwapGame = lazy(() =>
  import('../games/gemswap/GemSwapGame').then((m) => ({ default: m.GemSwapGame })),
);
const SudokuGame = lazy(() =>
  import('../games/sudoku/SudokuGame').then((m) => ({ default: m.SudokuGame })),
);

export const GAME_REGISTRY: GameManifest[] = [
  {
    id: 'lianliankan',
    route: '/games/lianliankan',
    title: { zhTW: 'QQ 風格連連看', en: 'Classic Lianliankan' },
    subtitle: { zhTW: '經典兩轉折消除 · 7 種關卡移位規則', en: '2-Turn Tile Matching · 7 Classic Shift Modes' },
    description: {
      zhTW: '以經典 QQ 遊戲連連看為藍本打造！支援三段難度、無計時休閒模式、指南針提示、重列洗牌、炸彈與 3 套高對比 SVG 圖庫。',
      en: 'Inspired by QQ Lianliankan! 3 difficulties, Relaxed mode, Hint compass, Shuffle, Bomb, deadlock auto-shuffle, and 3 bold SVG packs.',
    },
    category: 'puzzle',
    tags: [
      { zhTW: '益智消除', en: 'Puzzle' },
      { zhTW: '道具輔助', en: 'Power-Ups' },
      { zhTW: '7種移位', en: '7 Shifts' },
    ],
    status: 'playable',
    accentColor: '#0ea5e9',
    badgeText: { zhTW: '旗艦主打', en: 'Featured' },
    Thumbnail: LianliankanThumbnail,
    Component: LianliankanGame,
    getSummary: getLianliankanSummary,
  },
  {
    id: 'gomoku',
    route: '/games/gomoku',
    title: { zhTW: '經典五子棋', en: 'Gomoku' },
    subtitle: { zhTW: '15×15 人機對弈 / 本機雙人', en: '15×15 vs AI / Local 2P' },
    description: {
      zhTW: '三段聰明 AI 難度、執黑／執白自由選擇，附帶悔棋與落子建議，手機觸控也能精準下棋。',
      en: '3 smart AI levels, pick Black or White, Undo, Hint suggestions, and local pass-and-play on one device.',
    },
    category: 'board',
    tags: [
      { zhTW: '棋牌策略', en: 'Board' },
      { zhTW: 'AI 對戰', en: 'Smart AI' },
      { zhTW: '本機雙人', en: 'Local 2P' },
    ],
    status: 'playable',
    accentColor: '#d97706',
    Thumbnail: GomokuThumbnail,
    Component: GomokuGame,
    getSummary: getGomokuSummary,
  },
  {
    id: 'memory',
    route: '/games/memory',
    title: { zhTW: '記憶翻翻樂', en: 'Memory Flip' },
    subtitle: { zhTW: '高辨識度圖卡配對 · 開局速記', en: 'Bold SVG Card Pairs · Start Peek' },
    description: {
      zhTW: '沿用 60 款高對比扁平 SVG 圖示（可切換動物／鮮果／符號），含開局速記、配對提示與星級評分。',
      en: 'Reuses 60 bold flat SVG icons with Start Peek, pair hints, 3 board sizes, and 1–3 star ratings.',
    },
    category: 'card',
    tags: [
      { zhTW: '記憶卡牌', en: 'Card' },
      { zhTW: '3種主題', en: '3 Themes' },
      { zhTW: '提示輔助', en: 'Hints' },
    ],
    status: 'playable',
    accentColor: '#10b981',
    Thumbnail: MemoryThumbnail,
    Component: MemoryGame,
    getSummary: getMemorySummary,
  },
  {
    id: 'minesweeper',
    route: '/games/minesweeper',
    title: { zhTW: '經典掃雷', en: 'Minesweeper' },
    subtitle: { zhTW: '安全首擊 · 挖開／插旗切換', en: 'Safe First Click · Dig/Flag Toggle' },
    description: {
      zhTW: '簡單 9×9、普通 12×12、困難 16×16，保證首擊安全，內建安全格提示與一次防爆撤銷。',
      en: '9×9, 12×12, and 16×16 boards with safe 3×3 first click, chording, safe-cell hint, and 1x Undo Mine shield.',
    },
    category: 'board',
    tags: [
      { zhTW: '推理邏輯', en: 'Logic' },
      { zhTW: '觸控友善', en: 'Touch Flag' },
      { zhTW: '防爆撤銷', en: '1x Shield' },
    ],
    status: 'playable',
    accentColor: '#475569',
    Thumbnail: MinesweeperThumbnail,
    Component: MinesweeperGame,
    getSummary: getMinesweeperSummary,
  },
  {
    id: 'game2048',
    route: '/games/game2048',
    title: { zhTW: '2048 數字方塊', en: '2048' },
    subtitle: { zhTW: '3×3 / 4×4 / 5×5 · 觸控滑動與悔步', en: '3×3 / 4×4 / 5×5 · Swipe & Undo' },
    description: {
      zhTW: '支援方向鍵、WASD、滑動手勢與下方方向鈕，提供 5 步悔棋、方向建議與達成後繼續挑戰。',
      en: 'Keyboard, swipe gestures, and D-pad controls with 5-step Undo, best-move Hint, and Keep Playing.',
    },
    category: 'arcade',
    tags: [
      { zhTW: '數字合併', en: 'Numbers' },
      { zhTW: '悔步輔助', en: 'Undo' },
      { zhTW: '滑動操作', en: 'Swipe' },
    ],
    status: 'playable',
    accentColor: '#eab308',
    Thumbnail: Game2048Thumbnail,
    Component: Game2048Game,
    getSummary: get2048Summary,
  },
  {
    id: 'gemswap',
    route: '/games/gemswap',
    title: { zhTW: '寶石對對碰', en: 'Gem Swap' },
    subtitle: { zhTW: '連鎖三消 · 雷射與彩虹炸彈', en: 'Match-3 Cascades · Blasters' },
    description: {
      zhTW: '高辨識度 8 色幾何寶石，4 連消產生直線雷射、5 連消或 T/L 型產生彩虹炸彈，附無盡休閒模式。',
      en: '8 bold geometric gems with line blasters (4-match), rainbow bombs (5/T/L), auto-shuffle, and Endless mode.',
    },
    category: 'arcade',
    tags: [
      { zhTW: '連鎖消除', en: 'Match-3' },
      { zhTW: '無盡模式', en: 'Endless' },
      { zhTW: '提示洗牌', en: 'Hint/Shuffle' },
    ],
    status: 'playable',
    accentColor: '#7c3aed',
    Thumbnail: GemSwapThumbnail,
    Component: GemSwapGame,
    getSummary: getGemSwapSummary,
  },
  {
    id: 'sudoku',
    route: '/games/sudoku',
    title: { zhTW: '經典數獨', en: 'Sudoku' },
    subtitle: { zhTW: '唯一解題庫 · 筆記與衝突提示', en: 'Unique Puzzles · Notes & Hints' },
    description: {
      zhTW: '離線即時產生保證唯一解的 9×9 數獨題目！內建候選筆記模式、自動消筆記、衝突紅底與單格提示。',
      en: 'Generates unique-solution 9×9 puzzles offline! Includes Notes mode with auto-clear, conflict alerts, Undo, and Hints.',
    },
    category: 'puzzle',
    tags: [
      { zhTW: '邏輯數理', en: 'Puzzle' },
      { zhTW: '筆記草稿', en: 'Notes' },
      { zhTW: '唯一解', en: 'Unique' },
    ],
    status: 'playable',
    accentColor: '#4f46e5',
    Thumbnail: SudokuThumbnail,
    Component: SudokuGame,
    getSummary: getSudokuSummary,
  },
];

export const UPCOMING_GAMES: UpcomingGamePreview[] = [
  {
    id: 'upcoming-tetris',
    title: { zhTW: '經典俄羅斯方塊', en: 'Falling Blocks' },
    subtitle: { zhTW: '規劃中：觸控按鈕與離線排行榜', en: 'Planned: Touch controls & local highs' },
    category: 'arcade',
    accentColor: '#0284c7',
    iconName: 'grid',
  },
  {
    id: 'upcoming-othello',
    title: { zhTW: '黑白棋 (Othello)', en: 'Reversi / Othello' },
    subtitle: { zhTW: '規劃中：AI 對弈與翻轉提示', en: 'Planned: AI duel & legal move guides' },
    category: 'board',
    accentColor: '#059669',
    iconName: 'layers',
  },
  {
    id: 'upcoming-llk-2p',
    title: { zhTW: '連連看雙人連線', en: 'Lianliankan 2P Online' },
    subtitle: {
      zhTW: '研究報告已完成：見 docs/MULTIPLAYER_FEASIBILITY.md',
      en: 'Study ready: docs/MULTIPLAYER_FEASIBILITY.md',
    },
    category: 'puzzle',
    accentColor: '#d97706',
    iconName: 'users',
  },
];

export function getGameById(id: string): GameManifest | undefined {
  return GAME_REGISTRY.find((game) => game.id === id);
}

export function getGameByPath(pathname: string): GameManifest | undefined {
  const normalized = pathname.replace(/\/+$/, '') || '/';
  return GAME_REGISTRY.find((game) => game.route === normalized);
}
