import { lazy } from 'react';
import { FreeCellThumbnail } from '../games/freecell/FreeCellThumbnail';
import { getFreeCellSummary } from '../games/freecell/storage/records';
import { Game2048Thumbnail } from '../games/game2048/Game2048Thumbnail';
import { get2048Summary } from '../games/game2048/storage/records';
import { GemSwapThumbnail } from '../games/gemswap/GemSwapThumbnail';
import { getGemSwapSummary } from '../games/gemswap/storage/records';
import { GomokuThumbnail } from '../games/gomoku/GomokuThumbnail';
import { getGomokuSummary } from '../games/gomoku/storage/records';
import { HeartsThumbnail } from '../games/hearts/HeartsThumbnail';
import { getHeartsSummary } from '../games/hearts/storage/records';
import { LianliankanThumbnail } from '../games/lianliankan/LianliankanThumbnail';
import { getLianliankanSummary } from '../games/lianliankan/storage/records';
import { MemoryThumbnail } from '../games/memory/MemoryThumbnail';
import { getMemorySummary } from '../games/memory/storage/records';
import { MinesweeperThumbnail } from '../games/minesweeper/MinesweeperThumbnail';
import { getMinesweeperSummary } from '../games/minesweeper/storage/records';
import { OthelloThumbnail } from '../games/othello/OthelloThumbnail';
import { getOthelloSummary } from '../games/othello/storage/records';
import { SolitaireThumbnail } from '../games/solitaire/SolitaireThumbnail';
import { getSolitaireSummary } from '../games/solitaire/storage/records';
import { SpiderThumbnail } from '../games/spider/SpiderThumbnail';
import { getSpiderSummary } from '../games/spider/storage/records';
import { SudokuThumbnail } from '../games/sudoku/SudokuThumbnail';
import { getSudokuSummary } from '../games/sudoku/storage/records';
import type { GameManifest, UpcomingGamePreview } from './types';

const LianliankanGame = lazy(() =>
  import('../games/lianliankan/LianliankanGame').then((m) => ({ default: m.LianliankanGame })),
);
const GomokuGame = lazy(() =>
  import('../games/gomoku/GomokuGame').then((m) => ({ default: m.GomokuGame })),
);
const OthelloGame = lazy(() =>
  import('../games/othello/OthelloGame').then((m) => ({ default: m.OthelloGame })),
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
const SolitaireGame = lazy(() =>
  import('../games/solitaire/SolitaireGame').then((m) => ({ default: m.SolitaireGame })),
);
const FreeCellGame = lazy(() =>
  import('../games/freecell/FreeCellGame').then((m) => ({ default: m.FreeCellGame })),
);
const SpiderGame = lazy(() =>
  import('../games/spider/SpiderGame').then((m) => ({ default: m.SpiderGame })),
);
const HeartsGame = lazy(() =>
  import('../games/hearts/HeartsGame').then((m) => ({ default: m.HeartsGame })),
);

export const GAME_REGISTRY: GameManifest[] = [
  {
    id: 'lianliankan',
    route: '/games/lianliankan',
    title: { zhTW: 'QQ 風格連連看', en: 'Classic Lianliankan' },
    subtitle: { zhTW: '兩轉折消除 · 7 種移位 · 線上雙人競速', en: '2-Turn Match · 7 Shifts · Online 2P Race' },
    description: {
      zhTW: '以經典 QQ 連連看為藍本！單機離線可玩三段難度、無計時模式與 3 套圖庫；連線時支援「模式 A 同種子競速＋冰凍／重列干擾道具」。',
      en: 'Inspired by QQ Lianliankan! Play offline with 3 difficulties, Relaxed mode & 60 icons; go online for Mode A mirrored-seed race with Freeze & Shuffle items.',
    },
    category: 'puzzle',
    tags: [
      { zhTW: '線上雙人', en: 'Online 2P' },
      { zhTW: '益智消除', en: 'Puzzle' },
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
    subtitle: { zhTW: '15×15 人機 / 本機雙人 / 線上對戰', en: '15×15 AI / Local 2P / Online 2P' },
    description: {
      zhTW: '三段聰明 AI、本機雙人與全新 Firebase 免費版「6 碼房號線上雙人對弈」，支援自動勝負驗證、提議和棋與認輸。',
      en: '3 AI levels, Local 2P, and new zero-billing Firebase 6-char room Online 2P with outcome verification, draw offers, and resign.',
    },
    category: 'board',
    tags: [
      { zhTW: '線上雙人', en: 'Online 2P' },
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
    id: 'othello',
    route: '/games/othello',
    title: { zhTW: '黑白棋 (Othello)', en: 'Othello / Reversi' },
    subtitle: { zhTW: '8×8 AI / 本機雙人 / 線上對戰', en: '8×8 AI / Local 2P / Online 2P' },
    description: {
      zhTW: '經典黑白棋！支援三段 AI、本機雙人與 Firebase 免費版「6 碼房號線上雙人對弈」，含自動讓手、和棋提議、認輸與勝負驗證。',
      en: 'Classic 8×8 Reversi with 3 AI levels, Local 2P, and Firebase Spark 6-char room Online 2P with auto-pass, draw offers, resign, and replay verification.',
    },
    category: 'board',
    tags: [
      { zhTW: '線上雙人', en: 'Online 2P' },
      { zhTW: 'AI 對戰', en: 'Smart AI' },
      { zhTW: '本機雙人', en: 'Local 2P' },
    ],
    status: 'playable',
    accentColor: '#059669',
    Thumbnail: OthelloThumbnail,
    Component: OthelloGame,
    getSummary: getOthelloSummary,
  },
  {
    id: 'memory',
    route: '/games/memory',
    title: { zhTW: '記憶翻翻樂', en: 'Memory Flip' },
    subtitle: { zhTW: '圖卡配對 · 本機／線上雙人對戰', en: 'Card Pairs · Local & Online 2P' },
    description: {
      zhTW: '沿用 60 款高對比扁平 SVG 圖示！除了單人星級挑戰與開局速記，更支援本機雙人與線上雙人輪流翻牌（配對成功再翻一次！）。',
      en: 'Reuses 60 bold flat SVG icons! Includes Solo Start Peek plus turn-based Local 2P and Online 2P (match = bonus turn!).',
    },
    category: 'card',
    tags: [
      { zhTW: '線上雙人', en: 'Online 2P' },
      { zhTW: '本機雙人', en: 'Local 2P' },
      { zhTW: '3種主題', en: '3 Themes' },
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
    subtitle: { zhTW: '微軟經典 · 雙人搶旗本機／線上對戰', en: 'Windows Classic · Flags Local/Online 2P' },
    description: {
      zhTW: '經典單機（9×9 / 12×12 / 16×16、安全首擊與防爆撤銷），另新增 MSN 經典「雙人掃雷搶旗」（本機與線上 2P，先搶到 10／26 雷獲勝！）。',
      en: 'Classic Solo Minesweeper (9×9, 12×12, 16×16 with 1x Shield) plus MSN-style Minesweeper Flags (Local & Online 2P — first to 10/26 mines wins!).',
    },
    category: 'board',
    windowsClassic: true,
    tags: [
      { zhTW: '線上雙人', en: 'Online 2P' },
      { zhTW: '微軟經典', en: 'Windows' },
      { zhTW: '雙人搶旗', en: 'Flags 2P' },
    ],
    status: 'playable',
    accentColor: '#475569',
    Thumbnail: MinesweeperThumbnail,
    Component: MinesweeperGame,
    getSummary: getMinesweeperSummary,
  },
  {
    id: 'solitaire',
    route: '/games/solitaire',
    title: { zhTW: '新接龍 (Klondike)', en: 'Klondike Solitaire' },
    subtitle: { zhTW: '微軟經典 · 抽 1／抽 3 與自動收牌', en: 'Windows Classic · Draw 1/3 & Auto-Complete' },
    description: {
      zhTW: '經典 Windows 新接龍！支援抽 1 張／抽 3 張、四色花色切換、點一下智慧移牌、提示、悔步與自動收牌慶祝。',
      en: 'Classic Windows Solitaire with Draw 1/Draw 3, 4-color deck, smart single-tap moves, Auto-Complete, Undo, and Hint.',
    },
    category: 'card',
    windowsClassic: true,
    tags: [
      { zhTW: '微軟經典', en: 'Windows' },
      { zhTW: '紙牌接龍', en: 'Card' },
      { zhTW: '自動收牌', en: 'Auto-Finish' },
    ],
    status: 'playable',
    accentColor: '#15803d',
    Thumbnail: SolitaireThumbnail,
    Component: SolitaireGame,
    getSummary: getSolitaireSummary,
  },
  {
    id: 'freecell',
    route: '/games/freecell',
    title: { zhTW: '空當接龍 (FreeCell)', en: 'FreeCell' },
    subtitle: { zhTW: '微軟經典 · 全明牌與牌局編號', en: 'Windows Classic · Open Deck & Deal #' },
    description: {
      zhTW: '4 個暫存格＋4 個收牌疊＋8 列全明牌！支援標準牌局編號、智慧多重移動、安全自動收牌與悔步。',
      en: '4 FreeCells, 4 Foundations, and 8 open cascades with Deal #, supermove formula, safe auto-collect, Undo, and Hint.',
    },
    category: 'card',
    windowsClassic: true,
    tags: [
      { zhTW: '微軟經典', en: 'Windows' },
      { zhTW: '策略紙牌', en: 'Strategy' },
      { zhTW: '全明牌', en: 'Open Deck' },
    ],
    status: 'playable',
    accentColor: '#0f766e',
    Thumbnail: FreeCellThumbnail,
    Component: FreeCellGame,
    getSummary: getFreeCellSummary,
  },
  {
    id: 'spider',
    route: '/games/spider',
    title: { zhTW: '蜘蛛紙牌 (Spider)', en: 'Spider Solitaire' },
    subtitle: { zhTW: '微軟經典 · 單色／雙色／四色挑戰', en: 'Windows Classic · 1 / 2 / 4 Suits' },
    description: {
      zhTW: '104 張牌與 10 列牌疊！支援單花色、雙花色、四花色難度，自動收納 K→A 同花色序列、空列防呆與提示。',
      en: '104 cards across 10 columns in 1/2/4-suit modes with automatic K-to-A removal, empty-column deal guard, Undo, and Hint.',
    },
    category: 'card',
    windowsClassic: true,
    tags: [
      { zhTW: '微軟經典', en: 'Windows' },
      { zhTW: '1/2/4 花色', en: '1/2/4 Suits' },
      { zhTW: '悔步提示', en: 'Undo/Hint' },
    ],
    status: 'playable',
    accentColor: '#0e7490',
    Thumbnail: SpiderThumbnail,
    Component: SpiderGame,
    getSummary: getSpiderSummary,
  },
  {
    id: 'hearts',
    route: '/games/hearts',
    title: { zhTW: '紅心大戰 (Hearts)', en: 'Hearts' },
    subtitle: { zhTW: '微軟經典 · 四人對局與豬羊變色', en: 'Windows Classic · 4-Player & Shoot Moon' },
    description: {
      zhTW: '與三位 AI 對戰經典紅心大戰！含傳牌階段（左／右／對家／不傳）、50/100 分賽制、黑桃 Q 警示與豬羊變色逆轉。',
      en: 'Classic 4-player Hearts against 3 AI opponents with Left/Right/Across/Keep passing, 50/100 pt matches, and Shoot the Moon.',
    },
    category: 'card',
    windowsClassic: true,
    tags: [
      { zhTW: '微軟經典', en: 'Windows' },
      { zhTW: '四人紙牌', en: '4-Player' },
      { zhTW: '豬羊變色', en: 'Shoot Moon' },
    ],
    status: 'playable',
    accentColor: '#be123c',
    Thumbnail: HeartsThumbnail,
    Component: HeartsGame,
    getSummary: getHeartsSummary,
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
    subtitle: { zhTW: '連鎖三消 · 粒子爆破與雷射彩虹閃電', en: 'Match-3 Cascades · FX Overhaul' },
    description: {
      zhTW: '全新特效升級！色系爆破粒子、飄浮分數與微震動、4 連消雷射光束、5 連消彩虹閃電與紙花慶祝，附精簡特效開關。',
      en: 'Upgraded FX! Radial bursts, floating combo popups, micro-shake, 4-match laser sweeps, rainbow lightning, confetti, and Reduced FX toggle.',
    },
    category: 'arcade',
    tags: [
      { zhTW: '連鎖特效', en: 'FX Overhaul' },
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
    id: 'upcoming-wave2-2p',
    title: { zhTW: '第二波線上雙人對戰', en: 'Wave 2 Online 2P' },
    subtitle: {
      zhTW: '規劃中：空當接龍／數獨競速與寶石對對碰雙人對戰',
      en: 'Planned: FreeCell / Sudoku races & Gem Swap 2P',
    },
    category: 'puzzle',
    accentColor: '#7c3aed',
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
