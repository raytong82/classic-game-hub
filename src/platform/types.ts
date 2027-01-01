import type { ComponentType, LazyExoticComponent } from 'react';

export type Language = 'zhTW' | 'en';

export interface LocalizedText {
  zhTW: string;
  en: string;
}

export type GameId =
  | 'lianliankan'
  | 'gomoku'
  | 'othello'
  | 'memory'
  | 'minesweeper'
  | 'checkers'
  | 'connect4'
  | 'tictactoe'
  | 'gobblet'
  | 'backgammon'
  | 'battleship'
  | 'hexic'
  | 'game2048'
  | 'gemswap'
  | 'sudoku'
  | 'solitaire'
  | 'freecell'
  | 'spider'
  | 'hearts'
  | 'tetris'
  | 'dotsboxes'
  | 'banqi'
  | 'mahjong'
  | 'bigtwo'
  | 'bubbleshooter'
  | 'mastermind'
  | 'chess'
  | 'xiangqi'
  | 'yahtzee'
  | 'chinesecheckers'
  | 'sliding15'
  | 'snake'
  | 'nonogram'
  | 'breakout';

export type GameCategory = 'puzzle' | 'board' | 'arcade' | 'card';

export interface GameShellProps {
  language: Language;
  muted: boolean;
  isOnline?: boolean;
  onToggleMute: () => void;
  onBackToLobby: () => void;
}

export interface GameStatsSummary {
  bestScore?: number;
  highestStage?: number;
  totalWins?: number;
  bestTimeSeconds?: number | null;
  maxTile?: number;
}

export interface GameManifest {
  id: GameId;
  route: string;
  title: LocalizedText;
  subtitle: LocalizedText;
  description: LocalizedText;
  category: GameCategory;
  windowsClassic?: boolean;
  msnClassic?: boolean;
  twoPlayer?: boolean;
  tags: LocalizedText[];
  status: 'playable';
  accentColor: string;
  badgeText?: LocalizedText;
  Thumbnail: ComponentType<{ className?: string }>;
  Component: ComponentType<GameShellProps> | LazyExoticComponent<ComponentType<GameShellProps>>;
  getSummary?: () => GameStatsSummary;
}

export interface UpcomingGamePreview {
  id: string;
  title: LocalizedText;
  subtitle: LocalizedText;
  category: GameCategory;
  accentColor: string;
  iconName: 'grid' | 'sparkles' | 'layers' | 'users';
}
