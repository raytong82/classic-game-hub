import { lazy } from 'react';
import { BackgammonThumbnail } from '../games/backgammon/BackgammonThumbnail';
import { getBgSummary } from '../games/backgammon/storage/records';
import { BanqiThumbnail } from '../games/banqi/BanqiThumbnail';
import { getBanqiSummary } from '../games/banqi/storage/records';
import { BattleshipThumbnail } from '../games/battleship/BattleshipThumbnail';
import { getBsSummary } from '../games/battleship/storage/records';
import { BigTwoThumbnail } from '../games/bigtwo/BigTwoThumbnail';
import { getBigTwoSummary } from '../games/bigtwo/storage/records';
import { BubbleShooterThumbnail } from '../games/bubbleshooter/BubbleShooterThumbnail';
import { getBubbleSummary } from '../games/bubbleshooter/storage/records';
import { CheckersThumbnail } from '../games/checkers/CheckersThumbnail';
import { getCheckersSummary } from '../games/checkers/storage/records';
import { Connect4Thumbnail } from '../games/connect4/Connect4Thumbnail';
import { getConnect4Summary } from '../games/connect4/storage/records';
import { DotsBoxesThumbnail } from '../games/dotsboxes/DotsBoxesThumbnail';
import { getDotsBoxesSummary } from '../games/dotsboxes/storage/records';
import { FreeCellThumbnail } from '../games/freecell/FreeCellThumbnail';
import { getFreeCellSummary } from '../games/freecell/storage/records';
import { Game2048Thumbnail } from '../games/game2048/Game2048Thumbnail';
import { get2048Summary } from '../games/game2048/storage/records';
import { GemSwapThumbnail } from '../games/gemswap/GemSwapThumbnail';
import { getGemSwapSummary } from '../games/gemswap/storage/records';
import { GobbletThumbnail } from '../games/gobblet/GobbletThumbnail';
import { getGobbletSummary } from '../games/gobblet/storage/records';
import { GomokuThumbnail } from '../games/gomoku/GomokuThumbnail';
import { getGomokuSummary } from '../games/gomoku/storage/records';
import { HeartsThumbnail } from '../games/hearts/HeartsThumbnail';
import { getHeartsSummary } from '../games/hearts/storage/records';
import { HexicThumbnail } from '../games/hexic/HexicThumbnail';
import { getHexicSummary } from '../games/hexic/storage/records';
import { LianliankanThumbnail } from '../games/lianliankan/LianliankanThumbnail';
import { getLianliankanSummary } from '../games/lianliankan/storage/records';
import { MahjongThumbnail } from '../games/mahjong/MahjongThumbnail';
import { getMahjongSummary } from '../games/mahjong/storage/records';
import { MastermindThumbnail } from '../games/mastermind/MastermindThumbnail';
import { getMastermindSummary } from '../games/mastermind/storage/records';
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
import { TetrisThumbnail } from '../games/tetris/TetrisThumbnail';
import { getTetrisSummary } from '../games/tetris/storage/records';
import { TicTacToeThumbnail } from '../games/tictactoe/TicTacToeThumbnail';
import { getTttSummary } from '../games/tictactoe/storage/records';
import { ChessThumbnail } from '../games/chess/ChessThumbnail';
import { getChessSummary } from '../games/chess/storage/records';
import { XiangqiThumbnail } from '../games/xiangqi/XiangqiThumbnail';
import { getXiangqiSummary } from '../games/xiangqi/storage/records';
import { YahtzeeThumbnail } from '../games/yahtzee/YahtzeeThumbnail';
import { getYahtzeeSummary } from '../games/yahtzee/storage/records';
import { ChineseCheckersThumbnail } from '../games/chinesecheckers/ChineseCheckersThumbnail';
import { getCcSummary } from '../games/chinesecheckers/storage/records';
import { Sliding15Thumbnail } from '../games/sliding15/Sliding15Thumbnail';
import { getSliding15Summary } from '../games/sliding15/storage/records';
import { SnakeThumbnail } from '../games/snake/SnakeThumbnail';
import { getSnakeSummary } from '../games/snake/storage/records';
import { NonogramThumbnail } from '../games/nonogram/NonogramThumbnail';
import { getNonogramSummary } from '../games/nonogram/storage/records';
import { BreakoutThumbnail } from '../games/breakout/BreakoutThumbnail';
import { getBreakoutSummary } from '../games/breakout/storage/records';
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
const CheckersGame = lazy(() =>
  import('../games/checkers/CheckersGame').then((m) => ({ default: m.CheckersGame })),
);
const Connect4Game = lazy(() =>
  import('../games/connect4/Connect4Game').then((m) => ({ default: m.Connect4Game })),
);
const TicTacToeGame = lazy(() =>
  import('../games/tictactoe/TicTacToeGame').then((m) => ({ default: m.TicTacToeGame })),
);
const GobbletGame = lazy(() =>
  import('../games/gobblet/GobbletGame').then((m) => ({ default: m.GobbletGame })),
);
const BackgammonGame = lazy(() =>
  import('../games/backgammon/BackgammonGame').then((m) => ({ default: m.BackgammonGame })),
);
const BattleshipGame = lazy(() =>
  import('../games/battleship/BattleshipGame').then((m) => ({ default: m.BattleshipGame })),
);
const HexicGame = lazy(() =>
  import('../games/hexic/HexicGame').then((m) => ({ default: m.HexicGame })),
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
const TetrisGame = lazy(() =>
  import('../games/tetris/TetrisGame').then((m) => ({ default: m.TetrisGame })),
);
const DotsBoxesGame = lazy(() =>
  import('../games/dotsboxes/DotsBoxesGame').then((m) => ({ default: m.DotsBoxesGame })),
);
const BanqiGame = lazy(() =>
  import('../games/banqi/BanqiGame').then((m) => ({ default: m.BanqiGame })),
);
const MahjongGame = lazy(() =>
  import('../games/mahjong/MahjongGame').then((m) => ({ default: m.MahjongGame })),
);
const BigTwoGame = lazy(() =>
  import('../games/bigtwo/BigTwoGame').then((m) => ({ default: m.BigTwoGame })),
);
const BubbleShooterGame = lazy(() =>
  import('../games/bubbleshooter/BubbleShooterGame').then((m) => ({ default: m.BubbleShooterGame })),
);
const MastermindGame = lazy(() =>
  import('../games/mastermind/MastermindGame').then((m) => ({ default: m.MastermindGame })),
);
const ChessGame = lazy(() =>
  import('../games/chess/ChessGame').then((m) => ({ default: m.ChessGame })),
);
const XiangqiGame = lazy(() =>
  import('../games/xiangqi/XiangqiGame').then((m) => ({ default: m.XiangqiGame })),
);
const YahtzeeGame = lazy(() =>
  import('../games/yahtzee/YahtzeeGame').then((m) => ({ default: m.YahtzeeGame })),
);
const ChineseCheckersGame = lazy(() =>
  import('../games/chinesecheckers/ChineseCheckersGame').then((m) => ({ default: m.ChineseCheckersGame })),
);
const Sliding15Game = lazy(() =>
  import('../games/sliding15/Sliding15Game').then((m) => ({ default: m.Sliding15Game })),
);
const SnakeGame = lazy(() =>
  import('../games/snake/SnakeGame').then((m) => ({ default: m.SnakeGame })),
);
const NonogramGame = lazy(() =>
  import('../games/nonogram/NonogramGame').then((m) => ({ default: m.NonogramGame })),
);
const BreakoutGame = lazy(() =>
  import('../games/breakout/BreakoutGame').then((m) => ({ default: m.BreakoutGame })),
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
    twoPlayer: true,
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
      zhTW: '三段聰明 AI、本機雙人與 Firebase 免費版「6 碼房號線上雙人對弈」，支援自動勝負驗證、提議和棋與認輸。',
      en: '3 AI levels, Local 2P, and zero-billing Firebase 6-char room Online 2P with outcome verification, draw offers, and resign.',
    },
    category: 'board',
    twoPlayer: true,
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
    subtitle: { zhTW: 'MSN 經典 · 8×8 AI / 本機 / 線上對戰', en: 'MSN Classic · 8×8 AI / Local / Online 2P' },
    description: {
      zhTW: '經典黑白棋！支援三段 AI、本機雙人與 Firebase 免費版「6 碼房號線上雙人對弈」，含自動讓手、和棋提議、認輸與勝負驗證。',
      en: 'Classic 8×8 Reversi with 3 AI levels, Local 2P, and Firebase Spark 6-char room Online 2P with auto-pass, draw offers, resign, and replay verification.',
    },
    category: 'board',
    msnClassic: true,
    twoPlayer: true,
    tags: [
      { zhTW: '線上雙人', en: 'Online 2P' },
      { zhTW: 'MSN 經典', en: 'MSN Classic' },
      { zhTW: '本機雙人', en: 'Local 2P' },
    ],
    status: 'playable',
    accentColor: '#059669',
    Thumbnail: OthelloThumbnail,
    Component: OthelloGame,
    getSummary: getOthelloSummary,
  },
  {
    id: 'checkers',
    route: '/games/checkers',
    title: { zhTW: '西洋跳棋', en: 'Checkers' },
    subtitle: { zhTW: 'MSN 經典 · 強制吃子與連跳封王', en: 'MSN Classic · Forced Jumps & Kings' },
    description: {
      zhTW: '8×8 經典西洋跳棋！支援強制吃子、多重連跳、封王回頭跳與 40 回無吃子和局，含三段 AI、本機雙人與線上雙人對弈。',
      en: 'Classic 8×8 Checkers with mandatory captures, multi-jump chains, king promotion, and 40-quiet-turn draw across AI, Local 2P, and Online 2P.',
    },
    category: 'board',
    msnClassic: true,
    twoPlayer: true,
    tags: [
      { zhTW: '線上雙人', en: 'Online 2P' },
      { zhTW: 'MSN 經典', en: 'MSN Classic' },
      { zhTW: '本機雙人', en: 'Local 2P' },
    ],
    status: 'playable',
    accentColor: '#b45309',
    Thumbnail: CheckersThumbnail,
    Component: CheckersGame,
    getSummary: getCheckersSummary,
  },
  {
    id: 'connect4',
    route: '/games/connect4',
    title: { zhTW: '四子棋', en: 'Four in a Row' },
    subtitle: { zhTW: 'MSN 經典 · 7×6 重力投子對戰', en: 'MSN Classic · 7×6 Gravity Drop' },
    description: {
      zhTW: '懷舊 MSN 四子棋！率先連成橫、直或斜向 4 顆即獲勝，支援三段聰明 AI、建議提示、悔棋、本機雙人與線上雙人。',
      en: 'Nostalgic MSN Four in a Row! Drop discs to connect 4 in a row with 3 AI levels, Hint, Undo, Local 2P, and Online 2P.',
    },
    category: 'board',
    msnClassic: true,
    twoPlayer: true,
    tags: [
      { zhTW: '線上雙人', en: 'Online 2P' },
      { zhTW: 'MSN 經典', en: 'MSN Classic' },
      { zhTW: '本機雙人', en: 'Local 2P' },
    ],
    status: 'playable',
    accentColor: '#2563eb',
    Thumbnail: Connect4Thumbnail,
    Component: Connect4Game,
    getSummary: getConnect4Summary,
  },
  {
    id: 'tictactoe',
    route: '/games/tictactoe',
    title: { zhTW: '井字過三關／無限過三關', en: 'Tic Tac Toe Classic & Infinity' },
    subtitle: { zhTW: 'MSN 經典 · 雙規則切換與先進先出消除', en: 'MSN Classic · Classic & Infinity FIFO' },
    description: {
      zhTW: '經典 3×3 井字棋外加超熱門「無限過三關」：每人最多保留 3 枚棋子，落第 4 枚時最早的舊棋會自動閃爍消失，絕不和局！',
      en: 'Classic 3×3 Tic Tac Toe plus Infinity mode: max 3 marks per player — placing your 4th removes the oldest mark so games never draw!',
    },
    category: 'board',
    msnClassic: true,
    twoPlayer: true,
    tags: [
      { zhTW: '線上雙人', en: 'Online 2P' },
      { zhTW: 'MSN 經典', en: 'MSN Classic' },
      { zhTW: '雙規則', en: '2 Variants' },
    ],
    status: 'playable',
    accentColor: '#0284c7',
    Thumbnail: TicTacToeThumbnail,
    Component: TicTacToeGame,
    getSummary: getTttSummary,
  },
  {
    id: 'gobblet',
    route: '/games/gobblet',
    title: { zhTW: '奇雞連連', en: 'Gobblet Gobblers' },
    subtitle: { zhTW: '3×3 套娃疊棋 · 吃掉小雞或移子逆轉', en: '3×3 Nesting Duel · Cover & Move' },
    description: {
      zhTW: '人氣桌遊「奇雞連連」！大中小三種雞棋子可覆蓋對手或移位（揭露對手連線時判對方獲勝），支援 AI、本機雙人與線上雙人。',
      en: 'Beloved stacking tic-tac-toe duel! Nest larger pieces over smaller ones or move placed pieces (uncover-win priority enforced) in AI, Local 2P & Online 2P.',
    },
    category: 'board',
    twoPlayer: true,
    tags: [
      { zhTW: '線上雙人', en: 'Online 2P' },
      { zhTW: 'AI 對戰', en: 'Smart AI' },
      { zhTW: '本機雙人', en: 'Local 2P' },
    ],
    status: 'playable',
    accentColor: '#ea580c',
    Thumbnail: GobbletThumbnail,
    Component: GobbletGame,
    getSummary: getGobbletSummary,
  },
  {
    id: 'backgammon',
    route: '/games/backgammon',
    title: { zhTW: '西洋雙陸棋', en: 'Backgammon' },
    subtitle: { zhTW: 'MSN 經典 · 24 點木質棋盤與種子擲骰', en: 'MSN Classic · 24-Point Seeded Dice' },
    description: {
      zhTW: '經典西洋雙陸棋！24 點暖木棋盤、吃子進 Bar、豹子四步與終局收子（Bearing Off），線上雙人採用同種子確定性擲骰與全程重播驗證。',
      en: 'Classic 24-point Backgammon with bar hits, doubles, bearing off, AI, Local 2P, and Online 2P using deterministic seeded dice replay.',
    },
    category: 'board',
    msnClassic: true,
    twoPlayer: true,
    tags: [
      { zhTW: '線上雙人', en: 'Online 2P' },
      { zhTW: 'MSN 經典', en: 'MSN Classic' },
      { zhTW: '骰子策略', en: 'Dice Board' },
    ],
    status: 'playable',
    accentColor: '#92400e',
    Thumbnail: BackgammonThumbnail,
    Component: BackgammonGame,
    getSummary: getBgSummary,
  },
  {
    id: 'battleship',
    route: '/games/battleship',
    title: { zhTW: '海戰棋', en: 'Battleship' },
    subtitle: { zhTW: 'MSN 經典 · 10×10 艦隊與雜湊承諾防作弊', en: 'MSN Classic · SHA-256 Commit-Reveal' },
    description: {
      zhTW: '經典 10×10 海戰棋！支援本機雙人輪流隱私部署與 Hunt/Target 智慧 AI；線上雙人採用 SHA-256 雜湊承諾＋終局公開驗證，杜絕改船或謊報命中。',
      en: 'Classic 10×10 Battleship with pass-and-play privacy handoff, Hunt/Target AI, and Online 2P verified by SHA-256 fleet commit-reveal.',
    },
    category: 'board',
    msnClassic: true,
    twoPlayer: true,
    tags: [
      { zhTW: '線上雙人', en: 'Online 2P' },
      { zhTW: 'MSN 經典', en: 'MSN Classic' },
      { zhTW: '本機雙人', en: 'Local 2P' },
    ],
    status: 'playable',
    accentColor: '#0369a1',
    Thumbnail: BattleshipThumbnail,
    Component: BattleshipGame,
    getSummary: getBsSummary,
  },
  {
    id: 'hexic',
    route: '/games/hexic',
    title: { zhTW: '蜂巢寶石', en: 'Hexic' },
    subtitle: { zhTW: 'MSN 經典 · 六角旋轉三消與星寶石花環', en: 'MSN Classic · Hex Rotate & Star Rings' },
    description: {
      zhTW: '經典 MSN 蜂巢寶石！點擊三顆寶石交界白點並順／逆時針旋轉凑出同色三角形，湊滿 6 連花環誕生星寶石！支援單人、本機 15 回合與線上 120 秒競速。',
      en: 'Classic MSN Hexic! Rotate gem triads CW/CCW to form triangles and 6-ring star flowers across Solo, Local 2P duel, and Online 2P 120s Seeded Race.',
    },
    category: 'puzzle',
    msnClassic: true,
    twoPlayer: true,
    tags: [
      { zhTW: '線上雙人', en: 'Online 2P' },
      { zhTW: 'MSN 經典', en: 'MSN Classic' },
      { zhTW: '旋轉三消', en: 'Hex Match' },
    ],
    status: 'playable',
    accentColor: '#4338ca',
    Thumbnail: HexicThumbnail,
    Component: HexicGame,
    getSummary: getHexicSummary,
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
    twoPlayer: true,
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
    subtitle: { zhTW: '微軟 & MSN 經典 · 雙人搶旗本機／線上對戰', en: 'Windows & MSN · Flags Local/Online 2P' },
    description: {
      zhTW: '經典單機（9×9 / 12×12 / 16×16、安全首擊與防爆撤銷），另新增 MSN 經典「雙人掃雷搶旗」（本機與線上 2P，先搶到 10／26 雷獲勝！）。',
      en: 'Classic Solo Minesweeper (9×9, 12×12, 16×16 with 1x Shield) plus MSN-style Minesweeper Flags (Local & Online 2P — first to 10/26 mines wins!).',
    },
    category: 'board',
    windowsClassic: true,
    msnClassic: true,
    twoPlayer: true,
    tags: [
      { zhTW: '線上雙人', en: 'Online 2P' },
      { zhTW: 'MSN 經典', en: 'MSN Classic' },
      { zhTW: '微軟經典', en: 'Windows' },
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
    subtitle: { zhTW: '微軟 & MSN 經典 · 抽 1／抽 3 與自動收牌', en: 'Windows & MSN · Draw 1/3 & Auto-Complete' },
    description: {
      zhTW: '經典 Windows 新接龍！支援抽 1 張／抽 3 張、四色花色切換、點一下智慧移牌、提示、悔步與自動收牌慶祝。',
      en: 'Classic Windows Solitaire with Draw 1/Draw 3, 4-color deck, smart single-tap moves, Auto-Complete, Undo, and Hint.',
    },
    category: 'card',
    windowsClassic: true,
    msnClassic: true,
    tags: [
      { zhTW: '微軟經典', en: 'Windows' },
      { zhTW: 'MSN 經典', en: 'MSN Classic' },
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
    subtitle: { zhTW: '微軟經典 · 全明牌與線上 2P 同局競速', en: 'Windows Classic · Open Deck & Online 2P Race' },
    description: {
      zhTW: '4 個暫存格＋4 個收牌疊＋8 列全明牌！支援標準牌局編號、智慧多重移動、安全自動收牌，以及線上 120 秒同牌局編號雙人競速。',
      en: '4 FreeCells, 4 Foundations, and 8 open cascades with Deal #, supermove formula, safe auto-collect, plus Online 2P 120s seeded Deal # race.',
    },
    category: 'card',
    windowsClassic: true,
    twoPlayer: true,
    tags: [
      { zhTW: '線上雙人', en: 'Online 2P' },
      { zhTW: '微軟經典', en: 'Windows' },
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
    title: { zhTW: '寶石對對碰', en: 'Gem Swap / Bejeweled' },
    subtitle: { zhTW: 'MSN 經典 · 連鎖特效與雙人 120 秒競速', en: 'MSN Classic · FX & 2P 120s Race' },
    description: {
      zhTW: '炫彩特效升級！支援單人無盡、本機 20 步雙人共享棋盤對決，以及線上 120 秒同種子競速（雷射光束、彩虹閃電與精簡特效切換）。',
      en: 'FX overhaul plus 2P! Play Solo/Endless, Local 2P 20-move shared duel, or Online 2P 120s Seeded Race with lasers and rainbow lightning.',
    },
    category: 'arcade',
    msnClassic: true,
    twoPlayer: true,
    tags: [
      { zhTW: '線上雙人', en: 'Online 2P' },
      { zhTW: 'MSN 經典', en: 'MSN Classic' },
      { zhTW: '連鎖特效', en: 'FX Overhaul' },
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
    subtitle: { zhTW: '唯一解題庫 · 筆記提示 · 線上 2P 競速', en: 'Unique Puzzles · Notes · Online 2P Race' },
    description: {
      zhTW: '離線即時產生保證唯一解的 9×9 數獨題目！內建候選筆記、衝突警示與單格提示，並支援線上 120 秒同種子雙人競速。',
      en: 'Generates unique-solution 9×9 puzzles offline with Notes & Hints, plus Online 2P 120s mirrored-seed Sudoku race!',
    },
    category: 'puzzle',
    twoPlayer: true,
    tags: [
      { zhTW: '線上雙人', en: 'Online 2P' },
      { zhTW: '邏輯數理', en: 'Puzzle' },
      { zhTW: '唯一解', en: 'Unique' },
    ],
    status: 'playable',
    accentColor: '#4f46e5',
    Thumbnail: SudokuThumbnail,
    Component: SudokuGame,
    getSummary: getSudokuSummary,
  },
  {
    id: 'tetris',
    route: '/games/tetris',
    title: { zhTW: '經典俄羅斯方塊', en: 'Tetris' },
    subtitle: { zhTW: '7-bag 掉落 · Hold 暫存 · 線上 120 秒競速', en: '7-Bag · Hold & Ghost · Online 120s Race' },
    description: {
      zhTW: '經典掉落方塊益智！支援 7-bag 公平發牌、暫存 (Hold)、落點預覽 (Ghost)、滑動與觸控按鍵，以及線上 120 秒同種子競速（休閒親友賽）。',
      en: 'Classic falling-block puzzle with 7-bag randomization, Hold slot, Ghost piece, touch controls, and Online 2P 120s seeded race (casual friend play).',
    },
    category: 'arcade',
    twoPlayer: true,
    tags: [
      { zhTW: '線上雙人', en: 'Online 2P' },
      { zhTW: '同種子競速', en: 'Seeded Race' },
      { zhTW: '街機經典', en: 'Arcade' },
    ],
    status: 'playable',
    accentColor: '#0891b2',
    Thumbnail: TetrisThumbnail,
    Component: TetrisGame,
    getSummary: getTetrisSummary,
  },
  {
    id: 'dotsboxes',
    route: '/games/dotsboxes',
    title: { zhTW: '點格棋', en: 'Dots and Boxes' },
    subtitle: { zhTW: 'MSN 經典 · 4×4 / 5×5 連環圈地對戰', en: 'MSN Classic · 4×4 / 5×5 Chain Capture' },
    description: {
      zhTW: '懷舊 MSN 點格棋！圍成一格即得分並連續劃線，支援三段 AI、悔棋提示、本機雙人與線上雙人對弈（4×4 支援和棋提議）。',
      en: 'Nostalgic MSN Dots and Boxes! Complete boxes for bonus chains across 3 AI levels, Undo/Hint, Local 2P, and Online 2P (draw offers on 4×4).',
    },
    category: 'board',
    msnClassic: true,
    twoPlayer: true,
    tags: [
      { zhTW: '線上雙人', en: 'Online 2P' },
      { zhTW: 'MSN 經典', en: 'MSN Classic' },
      { zhTW: '本機雙人', en: 'Local 2P' },
    ],
    status: 'playable',
    accentColor: '#2563eb',
    Thumbnail: DotsBoxesThumbnail,
    Component: DotsBoxesGame,
    getSummary: getDotsBoxesSummary,
  },
  {
    id: 'banqi',
    route: '/games/banqi',
    title: { zhTW: '暗棋／象棋翻翻棋', en: 'Banqi / Half-Board' },
    subtitle: { zhTW: '4×8 / 8×4 自適應 · 翻棋隔子跳炮', en: 'Adaptive 4×8 / 8×4 · Cannon Jump' },
    description: {
      zhTW: '經典 32 子台灣暗棋！支援直橫自適應棋盤、首翻定色、兵卒剋將帥、砲隔山打牛、悔棋提示與 50 步和局，含 AI、本機與線上雙人。',
      en: 'Classic 32-piece Banqi with adaptive portrait/landscape grid, first-flip color assignment, cannon jumps, Undo/Hint, and AI / Local / Online 2P.',
    },
    category: 'board',
    twoPlayer: true,
    tags: [
      { zhTW: '線上雙人', en: 'Online 2P' },
      { zhTW: 'AI 對戰', en: 'Smart AI' },
      { zhTW: '本機雙人', en: 'Local 2P' },
    ],
    status: 'playable',
    accentColor: '#b45309',
    Thumbnail: BanqiThumbnail,
    Component: BanqiGame,
    getSummary: getBanqiSummary,
  },
  {
    id: 'mahjong',
    route: '/games/mahjong',
    title: { zhTW: '麻將接龍', en: 'Mahjong Solitaire' },
    subtitle: { zhTW: '微軟經典 · 三種立體牌局與可解保證', en: 'Windows Classic · 3 Solvable Layouts' },
    description: {
      zhTW: '經典 Windows 麻將接龍！42 款高辨識扁平向量牌面，提供龜陣／金字塔／堡壘三種牌局、反向建牌保證可解、提示與洗牌輔助。',
      en: 'Classic Windows Mahjong Solitaire with 42 crisp flat SVG faces, Turtle / Pyramid / Fortress layouts guaranteed solvable by reverse construction, Hint & Shuffle.',
    },
    category: 'puzzle',
    windowsClassic: true,
    tags: [
      { zhTW: '微軟經典', en: 'Windows' },
      { zhTW: '立體配對', en: 'Tile Match' },
      { zhTW: '保證可解', en: 'Solvable' },
    ],
    status: 'playable',
    accentColor: '#0f766e',
    Thumbnail: MahjongThumbnail,
    Component: MahjongGame,
    getSummary: getMahjongSummary,
  },
  {
    id: 'bigtwo',
    route: '/games/bigtwo',
    title: { zhTW: '鋤大 D／大老二', en: 'Big Two' },
    subtitle: { zhTW: '四人紙牌 · 單張對子順子鐵支同花順', en: '4-Player Card · 3♦ Leads & 5-Card Hands' },
    description: {
      zhTW: '超人氣四人撲克！方塊 3 先出，支援單張、對子、三條與五張牌型（順子／同花／葫蘆／鐵支／同花順），免捲動扇形手牌、排序與提示。',
      en: 'Beloved 4-player Big Two against 3 AI opponents! 3♦ leads, singles/pairs/triples/5-card combos, zero-scroll fanned hand, Rank/Suit sort, and Hint.',
    },
    category: 'card',
    tags: [
      { zhTW: '四人紙牌', en: '4-Player' },
      { zhTW: 'AI 對戰', en: 'Smart AI' },
      { zhTW: '扇形手牌', en: 'Zero-Scroll' },
    ],
    status: 'playable',
    accentColor: '#dc2626',
    Thumbnail: BigTwoThumbnail,
    Component: BigTwoGame,
    getSummary: getBigTwoSummary,
  },
  {
    id: 'bubbleshooter',
    route: '/games/bubbleshooter',
    title: { zhTW: '泡泡龍', en: 'Bubble Shooter' },
    subtitle: { zhTW: 'MSN 經典 · 反彈瞄準與三消懸空墜落', en: 'MSN Classic · Wall-Bounce & Drop Pop' },
    description: {
      zhTW: '經典 MSN 泡泡龍！支援牆壁反彈瞄準線、交換泡泡、色盲輔助圖案、懸空墜落加分與鍵盤／觸控零捲動流暢遊玩。',
      en: 'Classic MSN Bubble Shooter with wall-bounce aim line, Next/Swap bubble, color-blind inner icons, floating drops, and keyboard/touch controls.',
    },
    category: 'arcade',
    msnClassic: true,
    tags: [
      { zhTW: 'MSN 經典', en: 'MSN Classic' },
      { zhTW: '反彈射擊', en: 'Aim & Pop' },
      { zhTW: '街機經典', en: 'Arcade' },
    ],
    status: 'playable',
    accentColor: '#7c3aed',
    Thumbnail: BubbleShooterThumbnail,
    Component: BubbleShooterGame,
    getSummary: getBubbleSummary,
  },
  {
    id: 'mastermind',
    route: '/games/mastermind',
    title: { zhTW: '珠璣妙算／猜密碼', en: 'Mastermind' },
    subtitle: { zhTW: '邏輯推理 · 色盲幾何符號與雙人競速', en: 'Codebreaker · Symbols & 2P 120s Race' },
    description: {
      zhTW: '經典密碼推理！每色配有獨立幾何符號，支援三段難度、本機雙人隱私出題對決，以及線上 120 秒同種子競速（休閒親友賽）。',
      en: 'Classic Mastermind codebreaker with distinct geometric peg symbols, 3 difficulties, Local 2P secret-setter mode, and Online 2P 120s seeded race.',
    },
    category: 'puzzle',
    twoPlayer: true,
    tags: [
      { zhTW: '線上雙人', en: 'Online 2P' },
      { zhTW: '邏輯推理', en: 'Logic' },
      { zhTW: '本機雙人', en: 'Local 2P' },
    ],
    status: 'playable',
    accentColor: '#475569',
    Thumbnail: MastermindThumbnail,
    Component: MastermindGame,
    getSummary: getMastermindSummary,
  },
  {
    id: 'chess',
    route: '/games/chess',
    title: { zhTW: '西洋棋', en: 'Chess' },
    subtitle: { zhTW: '完整棋規 · 王車易位／吃過路兵／線上 2P', en: 'Full FIDE Rules · Castling · Online 2P' },
    description: {
      zhTW: '經典 8×8 西洋棋！完整實作王車易位、吃過路兵、兵升變、將死與 50 步和局，支援三段 AI、悔棋提示、本機雙人與線上雙人對弈。',
      en: 'Full-rules 8×8 Chess with castling, en passant, promotion, checkmate & 50-move draw across 3 AI levels, Undo/Hint, Local 2P & Online 2P.',
    },
    category: 'board',
    twoPlayer: true,
    tags: [
      { zhTW: '線上雙人', en: 'Online 2P' },
      { zhTW: 'AI 對戰', en: 'Smart AI' },
      { zhTW: '本機雙人', en: 'Local 2P' },
    ],
    status: 'playable',
    accentColor: '#0284c7',
    badgeText: { zhTW: '新登場', en: 'New' },
    Thumbnail: ChessThumbnail,
    Component: ChessGame,
    getSummary: getChessSummary,
  },
  {
    id: 'xiangqi',
    route: '/games/xiangqi',
    title: { zhTW: '中國象棋', en: 'Xiangqi / Chinese Chess' },
    subtitle: { zhTW: '楚河漢界 · 拐馬腳／隔山打牛／線上 2P', en: '9×10 River Board · Full Rules · Online 2P' },
    description: {
      zhTW: '經典 9×10 中國象棋！完整規則含九宮限制、王不見王、塞象眼、拐馬腳與炮隔子吃，支援三段 AI、悔棋提示、本機雙人與線上雙人。',
      en: 'Classic 9×10 Xiangqi with palace bounds, flying-general guard, horse-leg & elephant-eye blocks, cannon jumps, 3 AI levels, Local 2P & Online 2P.',
    },
    category: 'board',
    twoPlayer: true,
    tags: [
      { zhTW: '線上雙人', en: 'Online 2P' },
      { zhTW: 'AI 對戰', en: 'Smart AI' },
      { zhTW: '本機雙人', en: 'Local 2P' },
    ],
    status: 'playable',
    accentColor: '#be123c',
    badgeText: { zhTW: '新登場', en: 'New' },
    Thumbnail: XiangqiThumbnail,
    Component: XiangqiGame,
    getSummary: getXiangqiSummary,
  },
  {
    id: 'yahtzee',
    route: '/games/yahtzee',
    title: { zhTW: '快艇骰子', en: 'Yahtzee / Yacht Dice' },
    subtitle: { zhTW: '五骰十三格計分 · 單人／本機／線上 2P', en: '5-Dice Scorecard · Solo / Local / Online 2P' },
    description: {
      zhTW: '超耐玩經典五骰遊戲！每回合最多擲骰 3 次並鎖定理想點數，挑戰葫蘆、大小順與快艇 50 分，支援單人、本機與同種子線上雙人對決。',
      en: 'Beloved 5-dice scorecard classic! Roll up to 3 times with Hold locks to chase Full House, Straights & Yahtzee 50 across Solo, Local & Online 2P.',
    },
    category: 'board',
    twoPlayer: true,
    tags: [
      { zhTW: '線上雙人', en: 'Online 2P' },
      { zhTW: '骰子策略', en: 'Dice' },
      { zhTW: '本機雙人', en: 'Local 2P' },
    ],
    status: 'playable',
    accentColor: '#dc2626',
    badgeText: { zhTW: '新登場', en: 'New' },
    Thumbnail: YahtzeeThumbnail,
    Component: YahtzeeGame,
    getSummary: getYahtzeeSummary,
  },
  {
    id: 'chinesecheckers',
    route: '/games/chinesecheckers',
    title: { zhTW: '中國跳棋', en: 'Chinese Checkers' },
    subtitle: { zhTW: '121 孔六角星盤 · 連環飛跳 · 線上 2P', en: '121-Hole Star · Multi-Hop · Online 2P' },
    description: {
      zhTW: '經典六角星形跳棋！支援單步移動與跨子連環跳躍，率先將 10 顆棋子全數送達對角陣營即獲勝，含三段 AI、悔棋提示、本機與線上 2P。',
      en: 'Classic 121-hole star board with multi-hop chain jumps! First to move all 10 marbles into the opposite triangle wins across AI, Local & Online 2P.',
    },
    category: 'board',
    twoPlayer: true,
    tags: [
      { zhTW: '線上雙人', en: 'Online 2P' },
      { zhTW: 'AI 對戰', en: 'Smart AI' },
      { zhTW: '本機雙人', en: 'Local 2P' },
    ],
    status: 'playable',
    accentColor: '#059669',
    badgeText: { zhTW: '新登場', en: 'New' },
    Thumbnail: ChineseCheckersThumbnail,
    Component: ChineseCheckersGame,
    getSummary: getCcSummary,
  },
  {
    id: 'sliding15',
    route: '/games/sliding15',
    title: { zhTW: '數字華容道', en: '15 Puzzle / Sliding Puzzle' },
    subtitle: { zhTW: '3×3 / 4×4 / 5×5 整排滑動 · 線上 2P 競速', en: '3×3–5×5 Multi-Slide · Online 2P Race' },
    description: {
      zhTW: '經典滑塊拼圖！保證可解洗牌，點擊同行同列任一數字即可整排流暢滑動，並支援線上 120 秒同種子雙人競速賽。',
      en: 'Classic sliding number puzzle with solvable-guaranteed shuffles, whole row/col tap-slide, keyboard arrows, and Online 2P 120s seeded race!',
    },
    category: 'puzzle',
    twoPlayer: true,
    tags: [
      { zhTW: '線上雙人', en: 'Online 2P' },
      { zhTW: '滑塊益智', en: 'Sliding' },
      { zhTW: '同種子競速', en: 'Seeded Race' },
    ],
    status: 'playable',
    accentColor: '#d97706',
    badgeText: { zhTW: '新登場', en: 'New' },
    Thumbnail: Sliding15Thumbnail,
    Component: Sliding15Game,
    getSummary: getSliding15Summary,
  },
  {
    id: 'snake',
    route: '/games/snake',
    title: { zhTW: '經典貪食蛇', en: 'Snake' },
    subtitle: { zhTW: '經典撞牆／穿牆循環 · 滑動與方向鍵', en: 'Classic & Wrap Modes · Swipe & D-Pad' },
    description: {
      zhTW: '懷舊貪食蛇！支援經典撞牆與穿牆循環雙模式、三段速度、防誤觸指令緩衝，手機滑動／方向鈕與電腦鍵盤皆流暢操控。',
      en: 'Nostalgic arcade Snake with Classic Walls & Wrap-Around modes, 3 speeds, buffered turns, and smooth swipe, D-pad & keyboard controls.',
    },
    category: 'arcade',
    tags: [
      { zhTW: '街機經典', en: 'Arcade' },
      { zhTW: '穿牆模式', en: 'Wrap Mode' },
      { zhTW: '滑動操作', en: 'Swipe' },
    ],
    status: 'playable',
    accentColor: '#16a34a',
    badgeText: { zhTW: '新登場', en: 'New' },
    Thumbnail: SnakeThumbnail,
    Component: SnakeGame,
    getSummary: getSnakeSummary,
  },
  {
    id: 'nonogram',
    route: '/games/nonogram',
    title: { zhTW: '數織／繪圖方塊', en: 'Nonogram / Picross' },
    subtitle: { zhTW: '5×5 / 10×10 邏輯畫圖 · 填色與打叉標記', en: '5×5 & 10×10 Picture Logic · Fill & Cross' },
    description: {
      zhTW: '超舒壓邏輯填色拼圖！依據行列數字提示推敲隱藏圖案，支援填色／打叉快速切換、完成線自動變淡、悔步、提示與隨機題庫。',
      en: 'Relaxing picture-logic puzzle! Deduce hidden pixel art from row/col clues with Fill/Cross toggle, auto-dimming clues, Undo, Hint & random mode.',
    },
    category: 'puzzle',
    tags: [
      { zhTW: '邏輯數理', en: 'Logic' },
      { zhTW: '繪圖拼圖', en: 'Picross' },
      { zhTW: '5×5 / 10×10', en: '5×5 / 10×10' },
    ],
    status: 'playable',
    accentColor: '#4f46e5',
    badgeText: { zhTW: '新登場', en: 'New' },
    Thumbnail: NonogramThumbnail,
    Component: NonogramGame,
    getSummary: getNonogramSummary,
  },
  {
    id: 'breakout',
    route: '/games/breakout',
    title: { zhTW: '經典打磚塊', en: 'Breakout / Brick Breaker' },
    subtitle: { zhTW: '觸控拖曳擋板 · 多球／寬板／減速道具', en: 'Touch Drag Paddle · Multi-Ball & Power-Ups' },
    description: {
      zhTW: '經典街機打磚塊！流暢觸控拖曳與鍵盤操控擋板，打破強化磚塊掉落寬板 (W)、多球 (M)、減速 (S) 道具，挑戰無限關卡高分！',
      en: 'Classic arcade Brick Breaker! Drag or use arrow keys to bounce the ball, collect Wide/Multi-Ball/Slow power-ups, and clear escalating stages.',
    },
    category: 'arcade',
    tags: [
      { zhTW: '街機經典', en: 'Arcade' },
      { zhTW: '道具掉落', en: 'Power-Ups' },
      { zhTW: '觸控拖曳', en: 'Touch Drag' },
    ],
    status: 'playable',
    accentColor: '#2563eb',
    badgeText: { zhTW: '新登場', en: 'New' },
    Thumbnail: BreakoutThumbnail,
    Component: BreakoutGame,
    getSummary: getBreakoutSummary,
  },
];

export const UPCOMING_GAMES: UpcomingGamePreview[] = [
  {
    id: 'upcoming-go-9x9',
    title: { zhTW: '9×9 圍棋', en: 'Go (9×9)' },
    subtitle: { zhTW: '規劃中：打劫規則、數地計目與線上對弈', en: 'Planned: Ko rule, territory scoring & Online 2P' },
    category: 'board',
    accentColor: '#0f172a',
    iconName: 'grid',
  },
  {
    id: 'upcoming-4p-backend',
    title: { zhTW: '四人連線紙牌房間', en: '4-Player Online Card Rooms' },
    subtitle: {
      zhTW: '規劃中：大老二／紅心大戰權威伺服器連線',
      en: 'Planned: Authoritative backend for Big Two & Hearts',
    },
    category: 'card',
    accentColor: '#be123c',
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
