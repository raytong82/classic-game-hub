import {
  ALL_SUITS,
  createStandardDeck,
  isRedSuit,
  shuffleCards,
  type PlayingCardData,
  type Suit,
} from '../../../platform/cards/deck';

export type KlondikeDrawMode = 'draw1' | 'draw3';

export interface KlondikeState {
  stock: PlayingCardData[];
  waste: PlayingCardData[];
  foundations: Record<Suit, PlayingCardData[]>;
  tableau: PlayingCardData[][];
  drawMode: KlondikeDrawMode;
  moves: number;
  score: number;
}

export type KlondikeSource =
  | { kind: 'waste' }
  | { kind: 'foundation'; suit: Suit }
  | { kind: 'tableau'; col: number; index: number };

export type KlondikeTarget =
  | { kind: 'foundation'; suit: Suit }
  | { kind: 'tableau'; col: number };

export interface KlondikeHint {
  source: KlondikeSource | { kind: 'stock' };
  target?: KlondikeTarget;
  labelZh: string;
  labelEn: string;
}

export function cloneKlondikeState(state: KlondikeState): KlondikeState {
  return {
    stock: state.stock.map((c) => ({ ...c })),
    waste: state.waste.map((c) => ({ ...c })),
    foundations: {
      spades: state.foundations.spades.map((c) => ({ ...c })),
      hearts: state.foundations.hearts.map((c) => ({ ...c })),
      diamonds: state.foundations.diamonds.map((c) => ({ ...c })),
      clubs: state.foundations.clubs.map((c) => ({ ...c })),
    },
    tableau: state.tableau.map((col) => col.map((c) => ({ ...c }))),
    drawMode: state.drawMode,
    moves: state.moves,
    score: state.score,
  };
}

export function dealKlondike(
  drawMode: KlondikeDrawMode,
  rng: () => number = Math.random,
): KlondikeState {
  const deck = shuffleCards(createStandardDeck(0, false), rng);
  const tableau: PlayingCardData[][] = [];
  let cursor = 0;

  for (let col = 0; col < 7; col++) {
    const pile: PlayingCardData[] = [];
    for (let row = 0; row <= col; row++) {
      const card = { ...deck[cursor++], faceUp: row === col };
      pile.push(card);
    }
    tableau.push(pile);
  }

  const stock = deck.slice(cursor).map((c) => ({ ...c, faceUp: false }));
  return {
    stock,
    waste: [],
    foundations: { spades: [], hearts: [], diamonds: [], clubs: [] },
    tableau,
    drawMode,
    moves: 0,
    score: 0,
  };
}

export function canPlaceOnFoundation(card: PlayingCardData, foundation: PlayingCardData[]): boolean {
  if (foundation.length === 0) return card.rank === 1;
  const top = foundation[foundation.length - 1];
  return top.suit === card.suit && card.rank === top.rank + 1;
}

export function canPlaceOnTableau(card: PlayingCardData, pile: PlayingCardData[]): boolean {
  if (pile.length === 0) return card.rank === 13;
  const top = pile[pile.length - 1];
  return top.faceUp && isRedSuit(top.suit) !== isRedSuit(card.suit) && card.rank === top.rank - 1;
}

export function drawKlondikeStock(state: KlondikeState): KlondikeState {
  const next = cloneKlondikeState(state);
  if (next.stock.length === 0) {
    if (next.waste.length === 0) return next;
    next.stock = next.waste.reverse().map((c) => ({ ...c, faceUp: false }));
    next.waste = [];
    next.moves += 1;
    return next;
  }

  const count = next.drawMode === 'draw3' ? Math.min(3, next.stock.length) : 1;
  for (let i = 0; i < count; i++) {
    const card = next.stock.pop()!;
    next.waste.push({ ...card, faceUp: true });
  }
  next.moves += 1;
  return next;
}

export function getMovableStack(state: KlondikeState, source: KlondikeSource): PlayingCardData[] | null {
  if (source.kind === 'waste') {
    if (state.waste.length === 0) return null;
    return [state.waste[state.waste.length - 1]];
  }
  if (source.kind === 'foundation') {
    const pile = state.foundations[source.suit];
    if (pile.length === 0) return null;
    return [pile[pile.length - 1]];
  }
  const col = state.tableau[source.col];
  if (!col || source.index < 0 || source.index >= col.length) return null;
  const stack = col.slice(source.index);
  if (!stack[0].faceUp) return null;
  for (let i = 0; i < stack.length - 1; i++) {
    if (isRedSuit(stack[i].suit) === isRedSuit(stack[i + 1].suit) || stack[i].rank !== stack[i + 1].rank + 1) {
      return null;
    }
  }
  return stack;
}

export function moveKlondikeCards(
  state: KlondikeState,
  source: KlondikeSource,
  target: KlondikeTarget,
): KlondikeState | null {
  const stack = getMovableStack(state, source);
  if (!stack || stack.length === 0) return null;
  const lead = stack[0];

  if (target.kind === 'foundation') {
    if (stack.length !== 1 || lead.suit !== target.suit) return null;
    if (!canPlaceOnFoundation(lead, state.foundations[target.suit])) return null;
    if (source.kind === 'foundation' && source.suit === target.suit) return null;
  } else {
    if (source.kind === 'tableau' && source.col === target.col) return null;
    if (!canPlaceOnTableau(lead, state.tableau[target.col])) return null;
  }

  const next = cloneKlondikeState(state);
  let removed: PlayingCardData[] = [];
  if (source.kind === 'waste') {
    removed = [next.waste.pop()!];
  } else if (source.kind === 'foundation') {
    removed = [next.foundations[source.suit].pop()!];
  } else {
    const srcCol = next.tableau[source.col];
    removed = srcCol.splice(source.index);
    if (srcCol.length > 0 && !srcCol[srcCol.length - 1].faceUp) {
      srcCol[srcCol.length - 1].faceUp = true;
      next.score += 5;
    }
  }

  if (target.kind === 'foundation') {
    next.foundations[target.suit].push(...removed);
    next.score += 10;
  } else {
    next.tableau[target.col].push(...removed);
    if (source.kind === 'waste') next.score += 5;
  }

  next.moves += 1;
  return next;
}

export function trySmartMoveKlondike(
  state: KlondikeState,
  source: KlondikeSource,
): KlondikeState | null {
  const stack = getMovableStack(state, source);
  if (!stack) return null;
  const lead = stack[0];

  // 1. Try foundation first (single card only)
  if (stack.length === 1 && source.kind !== 'foundation') {
    const toFound = moveKlondikeCards(state, source, { kind: 'foundation', suit: lead.suit });
    if (toFound) return toFound;
  }

  // 2. Try non-empty tableau column first, then empty column (for Kings)
  for (let c = 0; c < 7; c++) {
    if (source.kind === 'tableau' && source.col === c) continue;
    if (state.tableau[c].length === 0) continue;
    const moved = moveKlondikeCards(state, source, { kind: 'tableau', col: c });
    if (moved) return moved;
  }
  if (lead.rank === 13 && !(source.kind === 'tableau' && source.index === 0)) {
    for (let c = 0; c < 7; c++) {
      if (state.tableau[c].length === 0) {
        return moveKlondikeCards(state, source, { kind: 'tableau', col: c });
      }
    }
  }
  return null;
}

export function isKlondikeWon(state: KlondikeState): boolean {
  return ALL_SUITS.every((suit) => state.foundations[suit].length === 13);
}

export function canAutoCompleteKlondike(state: KlondikeState): boolean {
  if (state.stock.length > 0 || state.waste.length > 0) return false;
  return state.tableau.every((col) => col.every((c) => c.faceUp));
}

export function stepAutoCompleteKlondike(state: KlondikeState): KlondikeState | null {
  for (let c = 0; c < 7; c++) {
    const col = state.tableau[c];
    if (col.length === 0) continue;
    const top = col[col.length - 1];
    if (canPlaceOnFoundation(top, state.foundations[top.suit])) {
      return moveKlondikeCards(state, { kind: 'tableau', col: c, index: col.length - 1 }, { kind: 'foundation', suit: top.suit });
    }
  }
  return null;
}

export function findKlondikeHint(state: KlondikeState): KlondikeHint | null {
  // 1. Waste or tableau -> foundation
  if (state.waste.length > 0) {
    const wTop = state.waste[state.waste.length - 1];
    if (canPlaceOnFoundation(wTop, state.foundations[wTop.suit])) {
      return {
        source: { kind: 'waste' },
        target: { kind: 'foundation', suit: wTop.suit },
        labelZh: '把廢牌疊頂牌收進收集區！',
        labelEn: 'Send waste card to foundation!',
      };
    }
  }
  for (let c = 0; c < 7; c++) {
    const col = state.tableau[c];
    if (col.length === 0) continue;
    const top = col[col.length - 1];
    if (canPlaceOnFoundation(top, state.foundations[top.suit])) {
      return {
        source: { kind: 'tableau', col: c, index: col.length - 1 },
        target: { kind: 'foundation', suit: top.suit },
        labelZh: `把第 ${c + 1} 欄頂牌收進收集區！`,
        labelEn: `Move column ${c + 1} card to foundation!`,
      };
    }
  }

  // 2. Tableau stack exposing a face-down card
  for (let c = 0; c < 7; c++) {
    const col = state.tableau[c];
    const firstFaceUp = col.findIndex((card) => card.faceUp);
    if (firstFaceUp <= 0) continue;
    const lead = col[firstFaceUp];
    for (let tc = 0; tc < 7; tc++) {
      if (tc === c) continue;
      if (lead.rank === 13 && state.tableau[tc].length === 0 && firstFaceUp === 0) continue;
      if (canPlaceOnTableau(lead, state.tableau[tc])) {
        return {
          source: { kind: 'tableau', col: c, index: firstFaceUp },
          target: { kind: 'tableau', col: tc },
          labelZh: `移動第 ${c + 1} 欄到第 ${tc + 1} 欄以翻開底牌`,
          labelEn: `Move column ${c + 1} to column ${tc + 1} to reveal a card`,
        };
      }
    }
  }

  // 3. Waste -> tableau
  if (state.waste.length > 0) {
    const wTop = state.waste[state.waste.length - 1];
    for (let tc = 0; tc < 7; tc++) {
      if (canPlaceOnTableau(wTop, state.tableau[tc])) {
        return {
          source: { kind: 'waste' },
          target: { kind: 'tableau', col: tc },
          labelZh: `把廢牌放到第 ${tc + 1} 欄`,
          labelEn: `Place waste card onto column ${tc + 1}`,
        };
      }
    }
  }

  // 4. Draw stock / recycle
  if (state.stock.length > 0 || state.waste.length > 0) {
    return {
      source: { kind: 'stock' },
      labelZh: '點擊左上牌堆翻牌',
      labelEn: 'Tap the stock pile to draw',
    };
  }
  return null;
}
