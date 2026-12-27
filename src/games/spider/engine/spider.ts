import {
  createStandardDeck,
  createSuitRun,
  shuffleCards,
  type PlayingCardData,
  type Suit,
} from '../../../platform/cards/deck';

export type SpiderDifficulty = '1suit' | '2suit' | '4suit';

export interface SpiderState {
  columns: PlayingCardData[][];
  stock: PlayingCardData[];
  completedRuns: Suit[];
  difficulty: SpiderDifficulty;
  moves: number;
  score: number;
}

export interface SpiderHint {
  fromCol: number;
  startIndex: number;
  toCol: number;
  labelZh: string;
  labelEn: string;
}

export function cloneSpiderState(state: SpiderState): SpiderState {
  return {
    columns: state.columns.map((col) => col.map((c) => ({ ...c }))),
    stock: state.stock.map((c) => ({ ...c })),
    completedRuns: state.completedRuns.slice(),
    difficulty: state.difficulty,
    moves: state.moves,
    score: state.score,
  };
}

export function dealSpider(
  difficulty: SpiderDifficulty,
  rng: () => number = Math.random,
): SpiderState {
  let cards: PlayingCardData[] = [];
  if (difficulty === '1suit') {
    for (let i = 0; i < 8; i++) cards.push(...createSuitRun('spades', i, false));
  } else if (difficulty === '2suit') {
    for (let i = 0; i < 4; i++) {
      cards.push(...createSuitRun('spades', i * 2, false));
      cards.push(...createSuitRun('hearts', i * 2 + 1, false));
    }
  } else {
    cards = [...createStandardDeck(0, false), ...createStandardDeck(1, false)];
  }

  const deck = shuffleCards(cards, rng);
  const columns: PlayingCardData[][] = Array.from({ length: 10 }, () => []);
  let cursor = 0;

  for (let col = 0; col < 10; col++) {
    const count = col < 4 ? 6 : 5;
    for (let r = 0; r < count; r++) {
      columns[col].push({ ...deck[cursor++], faceUp: r === count - 1 });
    }
  }

  return {
    columns,
    stock: deck.slice(cursor).map((c) => ({ ...c, faceUp: false })),
    completedRuns: [],
    difficulty,
    moves: 0,
    score: 500,
  };
}

export function isMovableSpiderRun(cards: PlayingCardData[]): boolean {
  if (cards.length === 0 || !cards[0].faceUp) return false;
  for (let i = 0; i < cards.length - 1; i++) {
    if (!cards[i + 1].faceUp) return false;
    if (cards[i].suit !== cards[i + 1].suit) return false;
    if (cards[i].rank !== cards[i + 1].rank + 1) return false;
  }
  return true;
}

export function canPlaceOnSpiderCol(card: PlayingCardData, targetCol: PlayingCardData[]): boolean {
  if (targetCol.length === 0) return true;
  const top = targetCol[targetCol.length - 1];
  return top.faceUp && top.rank === card.rank + 1;
}

function extractCompletedRuns(state: SpiderState): number {
  let extracted = 0;
  for (let col = 0; col < 10; col++) {
    const pile = state.columns[col];
    if (pile.length < 13) continue;
    const tail = pile.slice(pile.length - 13);
    if (tail[0].rank === 13 && isMovableSpiderRun(tail)) {
      state.completedRuns.push(tail[0].suit);
      pile.splice(pile.length - 13, 13);
      if (pile.length > 0 && !pile[pile.length - 1].faceUp) {
        pile[pile.length - 1].faceUp = true;
      }
      state.score += 100;
      extracted++;
    }
  }
  return extracted;
}

export function moveSpiderRun(
  state: SpiderState,
  fromCol: number,
  startIndex: number,
  toCol: number,
): { state: SpiderState; completedCount: number } | null {
  if (fromCol === toCol) return null;
  const src = state.columns[fromCol];
  const dst = state.columns[toCol];
  if (!src || !dst || startIndex < 0 || startIndex >= src.length) return null;

  const stack = src.slice(startIndex);
  if (!isMovableSpiderRun(stack)) return null;
  if (!canPlaceOnSpiderCol(stack[0], dst)) return null;

  const next = cloneSpiderState(state);
  const moved = next.columns[fromCol].splice(startIndex);
  if (next.columns[fromCol].length > 0 && !next.columns[fromCol][next.columns[fromCol].length - 1].faceUp) {
    next.columns[fromCol][next.columns[fromCol].length - 1].faceUp = true;
  }
  next.columns[toCol].push(...moved);
  next.moves += 1;
  next.score = Math.max(0, next.score - 1);

  const completedCount = extractCompletedRuns(next);
  return { state: next, completedCount };
}

export function dealSpiderStockRow(state: SpiderState): {
  state: SpiderState;
  blockedByEmptyColumn: boolean;
  completedCount: number;
} {
  if (state.stock.length === 0) {
    return { state, blockedByEmptyColumn: false, completedCount: 0 };
  }
  const totalBoardCards = state.columns.reduce((sum, col) => sum + col.length, 0);
  const hasEmpty = state.columns.some((col) => col.length === 0);
  if (hasEmpty && totalBoardCards >= 10) {
    return { state, blockedByEmptyColumn: true, completedCount: 0 };
  }

  const next = cloneSpiderState(state);
  for (let col = 0; col < 10; col++) {
    const card = next.stock.pop();
    if (!card) break;
    next.columns[col].push({ ...card, faceUp: true });
  }
  next.moves += 1;
  const completedCount = extractCompletedRuns(next);
  return { state: next, blockedByEmptyColumn: false, completedCount };
}

export function findSpiderHint(state: SpiderState): SpiderHint | null {
  let fallback: SpiderHint | null = null;

  for (let fc = 0; fc < 10; fc++) {
    const col = state.columns[fc];
    if (col.length === 0) continue;

    // Find highest movable same-suit run start
    let startIdx = col.length - 1;
    while (
      startIdx > 0 &&
      col[startIdx - 1].faceUp &&
      col[startIdx - 1].suit === col[startIdx].suit &&
      col[startIdx - 1].rank === col[startIdx].rank + 1
    ) {
      startIdx--;
    }

    const lead = col[startIdx];
    for (let tc = 0; tc < 10; tc++) {
      if (tc === fc) continue;
      const dst = state.columns[tc];
      if (dst.length === 0) {
        if (startIdx > 0 && !fallback) {
          fallback = {
            fromCol: fc,
            startIndex: startIdx,
            toCol: tc,
            labelZh: `可把第 ${fc + 1} 欄移到空欄 ${tc + 1}`,
            labelEn: `Move column ${fc + 1} to empty column ${tc + 1}`,
          };
        }
        continue;
      }

      const dstTop = dst[dst.length - 1];
      if (!canPlaceOnSpiderCol(lead, dst)) continue;

      // Skip pointless lateral move preserving identical parent
      if (startIdx > 0 && col[startIdx - 1].faceUp && col[startIdx - 1].rank === dstTop.rank && col[startIdx - 1].suit === lead.suit) {
        continue;
      }

      if (dstTop.suit === lead.suit) {
        return {
          fromCol: fc,
          startIndex: startIdx,
          toCol: tc,
          labelZh: `把第 ${fc + 1} 欄疊到同花色的第 ${tc + 1} 欄！`,
          labelEn: `Stack column ${fc + 1} onto matching suit in column ${tc + 1}!`,
        };
      }
      if (!fallback) {
        fallback = {
          fromCol: fc,
          startIndex: startIdx,
          toCol: tc,
          labelZh: `把第 ${fc + 1} 欄移到第 ${tc + 1} 欄`,
          labelEn: `Move column ${fc + 1} onto column ${tc + 1}`,
        };
      }
    }
  }

  return fallback;
}

export function isSpiderWon(state: SpiderState): boolean {
  return state.completedRuns.length === 8;
}
