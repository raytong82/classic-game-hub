import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { GameManifest } from '../platform/types';
import { GameHubView } from './GameHubView';

const DummyThumb = () => <div data-testid="thumb" />;
const DummyGame = () => <div>Game</div>;

function makeGame(overrides: Partial<GameManifest> & Pick<GameManifest, 'id' | 'category'>): GameManifest {
  return {
    route: `/games/${overrides.id}`,
    title: { zhTW: overrides.id, en: overrides.id },
    subtitle: { zhTW: 'sub', en: 'sub' },
    description: { zhTW: 'desc', en: 'desc' },
    tags: overrides.twoPlayer ? [{ zhTW: '線上雙人', en: 'Online 2P' }] : [],
    status: 'playable',
    accentColor: '#0284c7',
    Thumbnail: DummyThumb,
    Component: DummyGame,
    ...overrides,
  };
}

const SAMPLE_GAMES: GameManifest[] = [
  makeGame({ id: 'lianliankan', category: 'puzzle', twoPlayer: true }),
  makeGame({ id: 'checkers', category: 'board', msnClassic: true, twoPlayer: true }),
  makeGame({ id: 'minesweeper', category: 'board', windowsClassic: true, msnClassic: true, twoPlayer: true }),
  makeGame({ id: 'solitaire', category: 'card', windowsClassic: true, msnClassic: true }),
  makeGame({ id: 'game2048', category: 'arcade' }),
];

describe('GameHubView filters & 2P toggle', () => {
  it('filters by MSN Classic tab and composes with 2P Only toggle', () => {
    render(
      <GameHubView
        language="en"
        games={SAMPLE_GAMES}
        upcomingGames={[]}
        onLaunchGame={() => {}}
      />,
    );

    expect(screen.getByTestId('lobby-visible-count')).toHaveTextContent('5');

    // Click MSN Classic tab
    fireEvent.click(screen.getByRole('tab', { name: 'MSN Classic' }));
    expect(screen.getByTestId('lobby-visible-count')).toHaveTextContent('3');
    expect(screen.getByTestId('game-card-solitaire')).toBeInTheDocument();

    // Toggle 2P Only ON -> excludes solo solitaire
    const toggle = screen.getByTestId('lobby-2p-toggle');
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByTestId('lobby-visible-count')).toHaveTextContent('2');
    expect(screen.queryByTestId('game-card-solitaire')).not.toBeInTheDocument();

    // Switch to Windows tab while 2P Only stays ON -> only minesweeper
    fireEvent.click(screen.getByRole('tab', { name: 'Windows' }));
    expect(screen.getByTestId('lobby-visible-count')).toHaveTextContent('1');
    expect(screen.getByTestId('game-card-minesweeper')).toBeInTheDocument();
  });

  it('shows empty-state recovery when category has zero 2P games and allows reset', () => {
    render(
      <GameHubView
        language="zhTW"
        games={SAMPLE_GAMES}
        upcomingGames={[]}
        onLaunchGame={() => {}}
      />,
    );

    fireEvent.click(screen.getByTestId('lobby-2p-toggle'));
    fireEvent.click(screen.getByRole('tab', { name: '街機數字' }));

    expect(screen.getByTestId('lobby-empty-state')).toBeInTheDocument();
    expect(screen.getByTestId('lobby-visible-count')).toHaveTextContent('0');

    // Reset to all 2P games
    fireEvent.click(screen.getByRole('button', { name: '查看全部雙人遊戲' }));
    expect(screen.queryByTestId('lobby-empty-state')).not.toBeInTheDocument();
    expect(screen.getByTestId('lobby-visible-count')).toHaveTextContent('3');
  });

  it('supports bilingual search, favorite starring, and recently played strip', () => {
    window.localStorage.setItem(
      'cgh_v1_lobby_prefs',
      JSON.stringify({ favorites: [], recent: ['checkers', 'solitaire'] }),
    );
    render(
      <GameHubView
        language="en"
        games={SAMPLE_GAMES}
        upcomingGames={[]}
        onLaunchGame={() => {}}
      />,
    );

    // Recently played strip shows stored recent games
    expect(screen.getByTestId('lobby-recent-strip')).toBeInTheDocument();

    // Star checkers and filter by Favorites tab
    const favBtn = screen.getByTestId('favorite-btn-checkers');
    fireEvent.click(favBtn);
    expect(favBtn).toHaveAttribute('aria-pressed', 'true');

    fireEvent.click(screen.getByRole('tab', { name: /Favorites/i }));
    expect(screen.getByTestId('lobby-visible-count')).toHaveTextContent('1');
    expect(screen.getByTestId('game-card-checkers')).toBeInTheDocument();

    // Switch back to All and search by name
    fireEvent.click(screen.getByRole('tab', { name: 'All' }));
    const searchInput = screen.getByTestId('lobby-search-input');
    fireEvent.change(searchInput, { target: { value: 'mine' } });
    expect(screen.getByTestId('lobby-visible-count')).toHaveTextContent('1');
    expect(screen.getByTestId('game-card-minesweeper')).toBeInTheDocument();
  });
});

