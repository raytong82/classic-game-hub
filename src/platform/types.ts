import type { ComponentType } from 'react';

export type Language = 'zhTW' | 'en';

export interface LocalizedText {
  zhTW: string;
  en: string;
}

export type GameId = 'lianliankan';

export type GameCategory = 'puzzle' | 'board' | 'arcade' | 'card';

export interface GameShellProps {
  language: Language;
  muted: boolean;
  onToggleMute: () => void;
  onBackToLobby: () => void;
}

export interface GameStatsSummary {
  bestScore?: number;
  highestStage?: number;
  totalWins?: number;
}

export interface GameManifest {
  id: GameId;
  route: string;
  title: LocalizedText;
  subtitle: LocalizedText;
  description: LocalizedText;
  category: GameCategory;
  tags: LocalizedText[];
  status: 'playable';
  accentColor: string;
  badgeText?: LocalizedText;
  Thumbnail: ComponentType<{ className?: string }>;
  Component: ComponentType<GameShellProps>;
  getSummary?: () => GameStatsSummary;
}

export interface UpcomingGamePreview {
  id: string;
  title: LocalizedText;
  subtitle: LocalizedText;
  category: GameCategory;
  accentColor: string;
  iconName: 'grid' | 'sparkles' | 'layers';
}
