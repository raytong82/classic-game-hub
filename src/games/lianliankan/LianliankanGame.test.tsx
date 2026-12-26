import { act, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import { LianliankanGame } from './LianliankanGame';

describe('LianliankanGame UI', () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('renders easy 6x8 board (48 tiles / 24 pairs) with unlimited hints', () => {
    render(
      <LianliankanGame
        language="zhTW"
        muted={true}
        onToggleMute={() => {}}
        onBackToLobby={() => {}}
      />,
    );

    expect(screen.getByTestId('hud-pairs')).toHaveTextContent('24');
    expect(screen.getByTestId('hud-score')).toHaveTextContent('0');
    expect(screen.getByTestId('item-hint-count')).toHaveTextContent('∞');
    expect(screen.getAllByTestId(/^tile-/).length).toBe(48);
  });

  it('highlights a valid pair on hint and clears it when both tiles are clicked', () => {
    render(
      <LianliankanGame
        language="zhTW"
        muted={true}
        onToggleMute={() => {}}
        onBackToLobby={() => {}}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: /指南針/ }));
    const hintedTiles = screen
      .getAllByTestId(/^tile-/)
      .filter((el) => el.getAttribute('data-hinted') === 'true');
    expect(hintedTiles.length).toBe(2);

    fireEvent.click(hintedTiles[0]);
    fireEvent.click(hintedTiles[1]);

    act(() => {
      vi.advanceTimersByTime(350);
    });

    expect(screen.getByTestId('hud-pairs')).toHaveTextContent('23');
    expect(Number(screen.getByTestId('hud-score').textContent)).toBeGreaterThan(0);
    expect(screen.getAllByTestId(/^tile-/).length).toBe(46);
  });

  it('hides tiles when paused and reveals them on resume', () => {
    render(
      <LianliankanGame
        language="zhTW"
        muted={true}
        onToggleMute={() => {}}
        onBackToLobby={() => {}}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: '暫停' }));
    expect(screen.queryAllByTestId(/^tile-/).length).toBe(0);
    expect(screen.getByRole('dialog', { name: '遊戲已暫停' })).toBeInTheDocument();

    fireEvent.click(screen.getAllByRole('button', { name: '繼續' })[0]);
    expect(screen.getAllByTestId(/^tile-/).length).toBe(48);
  });

  it('switches to hard difficulty and relaxed mode via setup modal', () => {
    render(
      <LianliankanGame
        language="zhTW"
        muted={true}
        onToggleMute={() => {}}
        onBackToLobby={() => {}}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: /設定/ }));
    fireEvent.click(screen.getByRole('button', { name: /困難/ }));
    fireEvent.click(screen.getByRole('switch'));
    fireEvent.click(screen.getByRole('button', { name: '開始遊戲' }));

    expect(screen.getByTestId('hud-pairs')).toHaveTextContent('48');
    expect(screen.getAllByTestId(/^tile-/).length).toBe(96);
    expect(screen.getByText('休閒無計時')).toBeInTheDocument();
  });
});
