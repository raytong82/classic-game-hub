import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { LlkDisruptToolbar } from './LlkDisruptToolbar';
import { PowerUpDock } from './PowerUpDock';

describe('PowerUpDock (2P versusMode)', () => {
  it('marks available tools with ready glow, status dot, and READY badge without keyboard caps', () => {
    render(
      <PowerUpDock
        language="en"
        items={{ hint: 3, shuffle: 2, bomb: 1 }}
        disabled={false}
        versusMode={true}
        onUseHint={() => {}}
        onUseShuffle={() => {}}
        onUseBomb={() => {}}
      />,
    );

    const hintBtn = screen.getByTestId('powerup-hint');
    const shuffleBtn = screen.getByTestId('powerup-shuffle');
    const bombBtn = screen.getByTestId('powerup-bomb');

    expect(hintBtn).toHaveAttribute('data-tool-ready', 'true');
    expect(hintBtn.className).toContain('tool-ready-amber');
    expect(shuffleBtn).toHaveAttribute('data-tool-ready', 'true');
    expect(shuffleBtn.className).toContain('tool-ready-sky');
    expect(bombBtn).toHaveAttribute('data-tool-ready', 'true');
    expect(bombBtn.className).toContain('tool-ready-rose');

    expect(screen.getAllByText('READY').length).toBe(3);
    expect(screen.queryByText('H')).not.toBeInTheDocument();
    expect(screen.getByText(/Every 3 matches charges a Disrupt item/)).toBeInTheDocument();
  });

  it('mutes depleted items and disables all items while frozen', () => {
    const { rerender } = render(
      <PowerUpDock
        language="zhTW"
        items={{ hint: 1, shuffle: 1, bomb: 0 }}
        disabled={false}
        versusMode={true}
        onUseHint={() => {}}
        onUseShuffle={() => {}}
        onUseBomb={() => {}}
      />,
    );

    const bombBtn = screen.getByTestId('powerup-bomb');
    expect(bombBtn).toBeDisabled();
    expect(bombBtn).toHaveAttribute('data-tool-ready', 'false');
    expect(bombBtn.className).not.toContain('tool-ready-rose');
    expect(screen.getAllByText('可用').length).toBe(2);

    rerender(
      <PowerUpDock
        language="zhTW"
        items={{ hint: 1, shuffle: 1, bomb: 1 }}
        disabled={true}
        versusMode={true}
        onUseHint={() => {}}
        onUseShuffle={() => {}}
        onUseBomb={() => {}}
      />,
    );

    for (const id of ['powerup-hint', 'powerup-shuffle', 'powerup-bomb']) {
      const btn = screen.getByTestId(id);
      expect(btn).toBeDisabled();
      expect(btn).toHaveAttribute('data-tool-ready', 'false');
    }
    expect(screen.queryByText('可用')).not.toBeInTheDocument();
  });
});

describe('LlkDisruptToolbar', () => {
  it('shows charge progress and disables attacks when no charges are ready', () => {
    render(
      <LlkDisruptToolbar
        language="en"
        matchStreak={2}
        chargeEvery={3}
        attackCharges={0}
        attacksSent={0}
        maxAttacks={10}
        isExpired={false}
        isCoolingDown={false}
        justCharged={false}
        onSendAttack={() => {}}
      />,
    );

    expect(screen.getByTestId('llk-charge-meter')).toHaveTextContent('Charge 2/3');
    expect(screen.queryByTestId('llk-charge-ready-pill')).not.toBeInTheDocument();

    const freezeBtn = screen.getByTestId('llk-attack-freeze');
    const shuffleBtn = screen.getByTestId('llk-attack-shuffle');
    expect(freezeBtn).toBeDisabled();
    expect(freezeBtn).toHaveAttribute('data-tool-ready', 'false');
    expect(shuffleBtn).toBeDisabled();
    expect(shuffleBtn).toHaveAttribute('data-tool-ready', 'false');
  });

  it('lights up Freeze & Shuffle with glow, unlock animation, count badges, and dispatches attacks', () => {
    const onSendAttack = vi.fn();
    render(
      <LlkDisruptToolbar
        language="zhTW"
        matchStreak={6}
        chargeEvery={3}
        attackCharges={2}
        attacksSent={1}
        maxAttacks={10}
        isExpired={false}
        isCoolingDown={false}
        justCharged={true}
        onSendAttack={onSendAttack}
      />,
    );

    expect(screen.getByTestId('llk-charge-ready-pill')).toHaveTextContent('可發動 ×2');
    expect(screen.getByTestId('llk-charge-ready-pill').className).toContain('animate-tool-unlock');

    const freezeBtn = screen.getByTestId('llk-attack-freeze');
    const shuffleBtn = screen.getByTestId('llk-attack-shuffle');

    expect(freezeBtn).toBeEnabled();
    expect(freezeBtn).toHaveAttribute('data-tool-ready', 'true');
    expect(freezeBtn.className).toContain('tool-ready-cyan');
    expect(freezeBtn.className).toContain('animate-tool-unlock');
    expect(screen.getByTestId('llk-attack-freeze-count')).toHaveTextContent('×2');

    expect(shuffleBtn).toBeEnabled();
    expect(shuffleBtn).toHaveAttribute('data-tool-ready', 'true');
    expect(shuffleBtn.className).toContain('tool-ready-violet');
    expect(screen.getByTestId('llk-attack-shuffle-count')).toHaveTextContent('×2');

    fireEvent.click(freezeBtn);
    fireEvent.click(shuffleBtn);
    expect(onSendAttack).toHaveBeenNthCalledWith(1, 'freeze');
    expect(onSendAttack).toHaveBeenNthCalledWith(2, 'shuffle');
  });

  it('disables attacks during cooldown and when max attacks cap is reached', () => {
    const { rerender } = render(
      <LlkDisruptToolbar
        language="en"
        matchStreak={3}
        chargeEvery={3}
        attackCharges={1}
        attacksSent={2}
        maxAttacks={10}
        isExpired={false}
        isCoolingDown={true}
        justCharged={false}
        onSendAttack={() => {}}
      />,
    );

    const freezeBtn = screen.getByTestId('llk-attack-freeze');
    expect(freezeBtn).toBeDisabled();
    expect(freezeBtn).toHaveAttribute('data-tool-ready', 'false');
    expect(freezeBtn).toHaveTextContent('Cooldown…');

    rerender(
      <LlkDisruptToolbar
        language="zhTW"
        matchStreak={3}
        chargeEvery={3}
        attackCharges={1}
        attacksSent={10}
        maxAttacks={10}
        isExpired={false}
        isCoolingDown={false}
        justCharged={false}
        onSendAttack={() => {}}
      />,
    );

    expect(screen.getByTestId('llk-charge-meter')).toHaveTextContent('上限 10/10');
    expect(screen.getByTestId('llk-attack-freeze')).toBeDisabled();
    expect(screen.getByTestId('llk-attack-shuffle')).toBeDisabled();
    expect(screen.queryByTestId('llk-charge-ready-pill')).not.toBeInTheDocument();
  });
});
