import {
  ALL_SUITS,
  createSeededCardRng,
  createStandardDeck,
  isRedSuit,
  shuffleCards,
  type PlayingCardData,
  type Suit,
} from '../../../platform/cards/deck';

export interface FreeCellState {
  freeCells: (PlayingCardData | null)[]; // length 4
  foundations: Record<Suit, PlayingCardData[]>;
  cascades: PlayingCardData[][]; // length 8
  dealNumber: number;
  moves: number;
}

export type FreeCellSource =
  | { kind: 'free'; index: number }
  | { kind: 'cascade'; col: number; index: number };

export type FreeCellTarget =
  | { kind: 'free'; index: number }
  | { kind: 'foundation'; suit: Suit }
  | { kind: 'cascade'; col: number };

export interface FreeCellHint {
  source: FreeCellSource;
  target: FreeCellTarget;
  labelZh: string;
  labelEn: string;
}

export function cloneFreeCellState(state: FreeCellState): FreeCellState {
  return {
    freeCells: state.freeCells.map((c) => (c ? { ...c } : null)),
    foundations: {
      spades: state.foundations.spades.map((c) => ({ ...c })),
      hearts: state.foundations.hearts.map((c) => ({ ...c })),
      diamonds: state.foundations.diamonds.map((c) => ({ ...c })),
      clubs: state.foundations.clubs.map((c) => ({ ...c })),
    },
    cascades: state.cascades.map((col) => col.map((c) => ({ ...c }))),
    dealNumber: state.dealNumber,
    moves: state.moves,
  };
}

export function dealFreeCell(dealNumber: number = Math.floor(Math.random() * 99999) + 1): FreeCellState {
  const rng = createSeededCardRng(dealNumber);
  const deck = shuffleCards(createStandardDeck(0, true), rng);
  const cascades: PlayingCardData[][] = Array.from({ length: 8 }, () => []);
  for (let i = 0; i < deck.length; i++) {
    cascades[i % 8].push(deck[i]);
  }
  return {
    freeCells: [null, null, null, null],
    foundations: { spades: [], hearts: [], diamonds: [], clubs: [] },
    cascades,
    dealNumber,
    moves: 0,
  };
}

export function isValidAlternatingRun(cards: PlayingCardData[]): boolean {
  for (let i = 0; i < cards.length - 1; i++) {
    if (
      isRedSuit(cards[i].suit) === isRedSuit(cards[i + 1].suit) ||
      cards[i].rank !== cards[i + 1].rank + 1
    ) {
      return false;
    }
  }
  return true;
}

export function getMaxSupermove(
  freeCells: (PlayingCardData | null)[],
  cascades: PlayingCardData[][],
  targetColIsEmpty: boolean,
): number {
  const emptyFree = freeCells.filter((c) => c === null).length;
  const emptyCascades = cascades.filter((col) => col.length === 0).length;
  const usableEmpty = Math.max(0, emptyCascades - (targetColIsEmpty ? 1 : 0));
  return (1 + emptyFree) * Math.pow(2, usableEmpty);
}

export function canPlaceOnFreeCellFoundation(card: PlayingCardData, foundation: PlayingCardData[]): boolean {
  if (foundation.length === 0) return card.rank === 1;
  const top = foundation[foundation.length - 1];
  return top.suit === card.suit && card.rank === top.rank + 1;
}

export function canPlaceOnFreeCellCascade(card: PlayingCardData, col: PlayingCardData[]): boolean {
  if (col.length === 0) return true;
  const top = col[col.length - 1];
  return isRedSuit(top.suit) !== isRedSuit(card.suit) && card.rank === top.rank - 1;
}

export function applyFreeCellMove(
  state: FreeCellState,
  source: FreeCellSource,
  target: FreeCellTarget,
): FreeCellState | null {
  let stack: PlayingCardData[] = [];
  if (source.kind === 'free') {
    const c = state.freeCells[source.index];
    if (!c) return null;
    stack = [c];
  } else {
    const col = state.cascades[source.col];
    if (!col || source.index < 0 || source.index >= col.length) return null;
    stack = col.slice(source.index);
    if (!isValidAlternatingRun(stack)) return null;
  }

  const lead = stack[0];

  if (target.kind === 'free') {
    if (stack.length !== 1) return null;
    if (state.freeCells[target.index] !== null) return null;
  } else if (target.kind === 'foundation') {
    if (stack.length !== 1 || lead.suit !== target.suit) return null;
    if (!canPlaceOnFreeCellFoundation(lead, state.foundations[target.suit])) return null;
  } else {
    if (source.kind === 'cascade' && source.col === target.col) return null;
    const dstCol = state.cascades[target.col];
    if (!canPlaceOnFreeCellCascade(lead, dstCol)) return null;
    const maxMove = getMaxSupermove(state.freeCells, state.cascades, dstCol.length === 0);
    if (stack.length > maxMove) return null;
  }

  const next = cloneFreeCellState(state);
  if (source.kind === 'free') {
    next.freeCells[source.index] = null;
  } else {
    next.cascades[source.col].splice(source.index);
  }

  if (target.kind === 'free') {
    next.freeCells[target.index] = lead;
  } else if (target.kind === 'foundation') {
    next.foundations[target.suit].push(lead);
  } else {
    next.cascades[target.col].push(...stack);
  }

  next.moves += 1;
  return next;
}

export function trySmartMoveFreeCell(
  state: FreeCellState,
  source: FreeCellSource,
): FreeCellState | null {
  let lead: PlayingCardData | null = null;
  let isSingle = false;
  if (source.kind === 'free') {
    lead = state.freeCells[source.index];
    isSingle = true;
  } else {
    const col = state.cascades[source.col];
    lead = col[source.index] ?? null;
    isSingle = source.index === col.length - 1;
  }
  if (!lead) return null;

  // 1. Foundation
  if (isSingle) {
    const toFound = applyFreeCellMove(state, source, { kind: 'foundation', suit: lead.suit });
    if (toFound) return toFound;
  }

  // 2. Non-empty cascade
  for (let c = 0; c < 8; c++) {
    if (state.cascades[c].length === 0) continue;
    const moved = applyFreeCellMove(state, source, { kind: 'cascade', col: c });
    if (moved) return moved;
  }

  // 3. Empty cascade
  for (let c = 0; c < 8; c++) {
    if (state.cascades[c].length === 0) {
      const moved = applyFreeCellMove(state, source, { kind: 'cascade', col: c });
      if (moved) return moved;
    }
  }

  // 4. Empty free cell
  if (isSingle && source.kind !== 'free') {
    for (let i = 0; i < 4; i++) {
      if (state.freeCells[i] === null) {
        return applyFreeCellMove(state, source, { kind: 'free', index: i });
      }
    }
  }
  return null;
}

function isSafeToAutoCollect(card: PlayingCardData, foundations: Record<Suit, PlayingCardData[]>): boolean {
  if (card.rank <= 2) return true;
  const oppSuits: Suit[] = isRedSuit(card.suit) ? ['spades', 'clubs'] : ['hearts', 'diamonds'];
  return oppSuits.every((s) => foundations[s].length >= card.rank - 1);
}

/**
 * Automatically moves safe exposed cards to foundations until no safe auto-moves remain.
 */
export function autoCollectSafeFoundations(state: FreeCellState): { state: FreeCellState; movedCount: number } {
  let cur = state;
  let movedCount = 0;
  let changed = true;

  while (changed) {
    changed = false;
    for (let i = 0; i < 4; i++) {
      const c = cur.freeCells[i];
      if (!c) continue;
      if (canPlaceOnFreeCellFoundation(c, cur.foundations[c.suit]) && isSafeToAutoCollect(c, cur.foundations)) {
        const next = applyFreeCellMove(cur, { kind: 'free', index: i }, { kind: 'foundation', suit: c.suit });
        if (next) {
          cur = next;
          movedCount++;
          changed = true;
          break;
        }
      }
    }
    if (changed) continue;
    for (let col = 0; col < 8; col++) {
      const pile = cur.cascades[col];
      if (pile.length === 0) continue;
      const top = pile[pile.length - 1];
      if (canPlaceOnFreeCellFoundation(top, cur.foundations[top.suit]) && isSafeToAutoCollect(top, cur.foundations)) {
        const next = applyFreeCellMove(
          cur,
          { kind: 'cascade', col, index: pile.length - 1 },
          { kind: 'foundation', suit: top.suit },
        );
        if (next) {
          cur = next;
          movedCount++;
          changed = true;
          break;
        }
      }
    }
  }

  return { state: cur, movedCount };
}

export function findFreeCellHint(state: FreeCellState): FreeCellHint | null {
  // 1. Foundation moves
  for (let i = 0; i < 4; i++) {
    const c = state.freeCells[i];
    if (c && canPlaceOnFreeCellFoundation(c, state.foundations[c.suit])) {
      return {
        source: { kind: 'free', index: i },
        target: { kind: 'foundation', suit: c.suit },
        labelZh: '將中轉格的牌收進收集區！',
        labelEn: 'Send FreeCell card to foundation!',
      };
    }
  }
  for (let col = 0; col < 8; col++) {
    const pile = state.cascades[col];
    if (pile.length === 0) continue;
    const top = pile[pile.length - 1];
    if (canPlaceOnFreeCellFoundation(top, state.foundations[top.suit])) {
      return {
        source: { kind: 'cascade', col, index: pile.length - 1 },
        target: { kind: 'foundation', suit: top.suit },
        labelZh: `把第 ${col + 1} 欄頂牌收進收集區！`,
        labelEn: `Move column ${col + 1} top card to foundation!`,
      };
    }
  }

  // 2. Cascade build moves
  for (let i = 0; i < 4; i++) {
    const c = state.freeCells[i];
    if (!c) continue;
    for (let tc = 0; tc < 8; tc++) {
      if (state.cascades[tc].length > 0 && canPlaceOnFreeCellCascade(c, state.cascades[tc])) {
        return {
          source: { kind: 'free', index: i },
          target: { kind: 'cascade', col: tc },
          labelZh: `將中轉格的牌放到第 ${tc + 1} 欄`,
          labelEn: `Place FreeCell card onto column ${tc + 1}`,
        };
      }
    }
  }
  for (let col = 0; col < 8; col++) {
    const pile = state.cascades[col];
    if (pile.length === 0) continue;
    const top = pile[pile.length - 1];
    for (let tc = 0; tc < 8; tc++) {
      if (tc === col || state.cascades[tc].length === 0) continue;
      if (canPlaceOnFreeCellCascade(top, state.cascades[tc])) {
        return {
          source: { kind: 'cascade', col, index: pile.length - 1 },
          target: { kind: 'cascade', col: tc },
          labelZh: `將第 ${col + 1} 欄移到第 ${tc + 1} 欄`,
          labelEn: `Move column ${col + 1} onto column ${tc + 1}`,
        };
      }
    }
  }

  // 3. Free cell space fallback
  const emptyFree = state.freeCells.findIndex((c) => c === null);
  if (emptyFree !== -1) {
    const nonEmpty = state.cascades.findIndex((p) => p.length > 1);
    if (nonEmpty !== -1) {
      return {
        source: { kind: 'cascade', col: nonEmpty, index: state.cascades[nonEmpty].length - 1 },
        target: { kind: 'free', index: emptyFree },
        labelZh: `暫存第 ${nonEmpty + 1} 欄頂牌到中轉格`,
        labelEn: `Park column ${nonEmpty + 1} top card in a FreeCell`,
      };
    }
  }
  return null;
}

export function isFreeCellWon(state: FreeCellState): boolean {
  return ALL_SUITS.every((s) => state.foundations[s].length === 13);
}
