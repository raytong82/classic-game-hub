import { useCallback, useState } from 'react';
import { readStorage, writeStorage } from './storage';
import type { Language, LocalizedText } from './types';

const LANG_KEY = 'cgh_v1_lang';

const MESSAGES = {
  appName: { zhTW: '經典小遊戲大廳', en: 'Classic Game Hub' },
  appTagline: { zhTW: '懷舊手感 × 現代清新體驗', en: 'Nostalgic Feel × Modern Clarity' },
  backToLobby: { zhTW: '返回大廳', en: 'Lobby' },
  soundOn: { zhTW: '音效開啟', en: 'Sound On' },
  soundOff: { zhTW: '靜音中', en: 'Muted' },
  languageSwitch: { zhTW: 'EN', en: '繁中' },
  languageLabel: { zhTW: '切換語言', en: 'Switch language' },

  // Offline / PWA
  offlineReady: { zhTW: '可離線', en: 'Offline Ready' },
  offlineMode: { zhTW: '離線模式', en: 'Offline' },
  installApp: { zhTW: '安裝 App', en: 'Install' },
  updateAvailable: { zhTW: '更新版本', en: 'Update' },
  loadingGame: { zhTW: '載入遊戲中…', en: 'Loading game…' },
  exitModalTitle: { zhTW: '離開目前遊戲？', en: 'Leave Current Game?' },
  exitModalBody: {
    zhTW: '是否要儲存目前進度以便下次繼續，或是重設本局紀錄？',
    en: 'Save your current progress to resume next time, or reset this game?',
  },
  exitSaveAndLeave: { zhTW: '儲存進度並離開', en: 'Save & Exit' },
  exitResetAndLeave: { zhTW: '重設遊戲並離開', en: 'Reset & Exit' },
  exitKeepPlaying: { zhTW: '繼續遊玩', en: 'Keep Playing' },
  resumeBadge: { zhTW: '可繼續', en: 'Resume' },

  // Hub Lobby
  heroBadge: {
    zhTW: '100% 離線可玩 PWA · 34 款經典遊戲 · 24 款支援雙人',
    en: '100% Offline-Ready PWA · 34 Classic Games · 24 with 2P',
  },
  heroTitle: { zhTW: '隨時開啟一局，重溫經典樂趣', en: 'Jump In Anytime, Relive Classic Fun' },
  heroSubtitle: {
    zhTW: '收錄 QQ 連連看、12 款 MSN 經典、6 款微軟經典、西洋棋、中國象棋、快艇骰子、中國跳棋、俄羅斯方塊、數字華容道、貪食蛇、數織與打磚塊！單機 100% 離線，24 款支援本機或免綁卡線上雙人對戰。',
    en: 'Featuring QQ Lianliankan, 12 MSN classics, 6 Windows classics, Chess, Xiangqi, Yahtzee, Chinese Checkers, Tetris, 15 Puzzle, Snake, Nonogram & Breakout — 100% offline solo & 24 games with 2P!',
  },
  featuredSection: { zhTW: '全部經典遊戲', en: 'Playable Games' },
  recentSection: { zhTW: '最近遊玩', en: 'Recently Played' },
  searchPlaceholder: { zhTW: '搜尋遊戲名稱或標籤…', en: 'Search games or tags…' },
  searchClear: { zhTW: '清除搜尋', en: 'Clear search' },
  filterAll: { zhTW: '全部', en: 'All' },
  filterFavorites: { zhTW: '收藏', en: 'Favorites' },
  filterMsn: { zhTW: 'MSN 經典', en: 'MSN Classic' },
  filterWindows: { zhTW: '微軟經典', en: 'Windows' },
  filterPuzzle: { zhTW: '益智消除', en: 'Puzzle' },
  filterBoard: { zhTW: '棋牌策略', en: 'Board' },
  filterArcade: { zhTW: '街機數字', en: 'Arcade' },
  filterCard: { zhTW: '記憶紙牌', en: 'Card' },
  filterTwoPlayerOnly: { zhTW: '只看雙人對戰', en: '2P Only' },
  favoriteAdd: { zhTW: '加入收藏', en: 'Add to Favorites' },
  favoriteRemove: { zhTW: '取消收藏', en: 'Remove from Favorites' },
  filterEmptyTwoPlayer: {
    zhTW: '此分類目前沒有支援雙人對戰的遊戲，請切換其他分類或關閉雙人篩選。',
    en: 'No 2P games in this category. Try another tab or turn off 2P Only.',
  },
  filterEmptySearch: {
    zhTW: '找不到符合條件的遊戲，請調整搜尋關鍵字或分類篩選。',
    en: 'No games match your search or filter. Try clearing the search or switching tabs.',
  },
  filterEmptyFavorites: {
    zhTW: '尚未收藏任何遊戲，點擊遊戲卡片右上角的星號即可收藏！',
    en: 'No favorite games yet. Tap the star icon on any game card to pin it here!',
  },
  filterResetToAll2P: { zhTW: '查看全部雙人遊戲', en: 'Show All 2P Games' },
  filterTurnOff2P: { zhTW: '顯示全部遊戲', en: 'Show All Games' },
  upcomingSection: { zhTW: '未來擴充與研究', en: 'Roadmap & Research' },
  upcomingHint: {
    zhTW: '所有 34 款遊戲單機皆已預快取離線遊玩，24 款雙人遊戲支援 Firebase Spark 免綁卡線上對戰房間（僅限親友休閒）。',
    en: 'All 34 games are precached for offline solo play; 24 two-player titles include zero-billing Firebase Spark online rooms (casual friend play).',
  },
  playNow: { zhTW: '立即開始', en: 'Play Now' },
  comingSoon: { zhTW: '規劃中', en: 'Planned' },
  statBestScore: { zhTW: '最高分', en: 'Best' },
  statHighestStage: { zhTW: '最高關卡', en: 'Stage' },
  statWins: { zhTW: '勝場', en: 'Wins' },
  statBestTime: { zhTW: '最快', en: 'Best Time' },
  statMaxTile: { zhTW: '最高方塊', en: 'Max Tile' },
  footerNote: {
    zhTW: '支援完整離線 PWA，所有遊戲紀錄僅儲存於瀏覽器本機（LocalStorage），免登入即可遊玩。',
    en: 'Full offline PWA support. All scores stay in local browser storage (LocalStorage). No sign-in required.',
  },

  // Lianliankan General
  llkTitle: { zhTW: 'QQ 風格連連看', en: 'Classic Lianliankan' },
  llkModeQuick: { zhTW: '自由對局', en: 'Quick Play' },
  llkModeCampaign: { zhTW: 'QQ 闖關', en: 'Stage Campaign' },
  llkDifficulty: { zhTW: '難度', en: 'Difficulty' },
  llkEasy: { zhTW: '簡單', en: 'Easy' },
  llkNormal: { zhTW: '普通', en: 'Normal' },
  llkHard: { zhTW: '困難', en: 'Hard' },
  llkRelaxed: { zhTW: '無計時休閒模式', en: 'Relaxed (No Timer)' },
  llkRelaxedShort: { zhTW: '休閒無計時', en: 'Relaxed' },
  llkRelaxedDesc: {
    zhTW: '關閉倒數計時，改以正計時記錄破關時間，適合輕鬆遊玩。',
    en: 'Disables countdown and tracks elapsed clear time for stress-free play.',
  },
  llkShiftRule: { zhTW: '消除移位規則', en: 'Tile Shift Rule' },
  llkIconPack: { zhTW: '方塊圖案主題', en: 'Icon Theme Pack' },
  llkPackClassic: { zhTW: '鮮果自然', en: 'Fresh Classic' },
  llkPackAnimals: { zhTW: '可愛動物', en: 'Cute Animals' },
  llkPackSymbols: { zhTW: '高對比符號', en: 'Bold Symbols' },
  llkStageBadge: { zhTW: '第 {stage} 關', en: 'Stage {stage}' },

  // Shift modes
  shiftNone: { zhTW: '經典靜止', en: 'Static' },
  shiftDown: { zhTW: '向下沉降', en: 'Shift Down' },
  shiftLeft: { zhTW: '向左靠攏', en: 'Shift Left' },
  shiftUp: { zhTW: '向上浮動', en: 'Shift Up' },
  shiftRight: { zhTW: '向右靠攏', en: 'Shift Right' },
  shiftSplitVertical: { zhTW: '上下分離', en: 'Split Vertical' },
  shiftCenterHorizontal: { zhTW: '向中靠攏', en: 'Center In' },

  // HUD
  hudScore: { zhTW: '分數', en: 'Score' },
  hudCombo: { zhTW: '連擊', en: 'Combo' },
  hudPairsLeft: { zhTW: '剩餘配對', en: 'Pairs Left' },
  hudTimeLeft: { zhTW: '剩餘時間', en: 'Time' },
  hudElapsed: { zhTW: '經過時間', en: 'Elapsed' },
  hudPause: { zhTW: '暫停', en: 'Pause' },
  hudResume: { zhTW: '繼續', en: 'Resume' },
  hudSettings: { zhTW: '設定 / 開局', en: 'Setup' },
  hudRecords: { zhTW: '紀錄', en: 'Records' },
  hudRestart: { zhTW: '重開本局', en: 'Restart' },
  hudUnlimited: { zhTW: '∞', en: '∞' },

  // Power-ups
  itemHint: { zhTW: '指南針', en: 'Hint' },
  itemHintSub: { zhTW: '提示連線', en: 'Show Pair' },
  itemShuffle: { zhTW: '重列', en: 'Shuffle' },
  itemShuffleSub: { zhTW: '重新洗牌', en: 'Rearrange' },
  itemBomb: { zhTW: '炸彈', en: 'Bomb' },
  itemBombSub: { zhTW: '直接消除', en: 'Clear Pair' },

  // Toasts
  toastAutoShuffle: { zhTW: '偵測到無解，已自動免費重列！', en: 'No moves left — auto-shuffled for free!' },
  toastItemRecharge: { zhTW: '連擊獎勵！道具 +{count}', en: 'Combo bonus! {item} +1' },
  toastNoItemLeft: { zhTW: '此道具已用完，連擊可補充！', en: 'Out of uses! Build combos to refill.' },
  toastHintShown: { zhTW: '已標示一對可連線方塊', en: 'Highlighted a connectable pair' },
  toastShuffled: { zhTW: '已重新排列剩餘方塊', en: 'Remaining tiles shuffled' },
  toastBombUsed: { zhTW: '炸彈消除了一對方塊！', en: 'Bomb cleared a matching pair!' },
  toastInvalidPath: { zhTW: '無法在 2 次轉折內連線', en: 'Cannot connect within 2 turns' },

  // Modals
  setupTitle: { zhTW: '對局設定', en: 'Game Setup' },
  setupSubtitle: {
    zhTW: '選擇模式、難度與高辨識度圖案主題',
    en: 'Choose mode, difficulty, shift rule, and icon theme',
  },
  setupStart: { zhTW: '開始遊戲', en: 'Start Game' },
  setupCancel: { zhTW: '返回目前對局', en: 'Back to Game' },
  setupBoardInfo: {
    zhTW: '{rows}×{cols}（{pairs} 對）· {icons} 種圖案',
    en: '{rows}×{cols} ({pairs} pairs) · {icons} icons',
  },
  setupItemSummary: {
    zhTW: '道具：提示 {hint} / 重列 {shuffle} / 炸彈 {bomb}',
    en: 'Items: Hint {hint} / Shuffle {shuffle} / Bomb {bomb}',
  },
  setupTimeSummary: { zhTW: '{sec} 秒 · 每對 +{bonus}s', en: '{sec}s · +{bonus}s/pair' },

  pauseTitle: { zhTW: '遊戲已暫停', en: 'Game Paused' },
  pauseHint: {
    zhTW: '為防止偷看，棋盤已暫時遮蔽。按空白鍵或點擊繼續即可回到遊戲。',
    en: 'Board is hidden while paused. Press Space or click Resume to continue.',
  },

  victoryTitle: { zhTW: '恭喜過關！', en: 'Stage Clear!' },
  victoryCampaignNext: { zhTW: '挑戰下一關', en: 'Next Stage' },
  playAgain: { zhTW: '再玩一局', en: 'Play Again' },
  timeUpTitle: { zhTW: '時間到了', en: "Time's Up" },
  timeUpSubtitle: {
    zhTW: '再接再厲！試試簡單難度或無計時休閒模式吧。',
    en: 'Good try! Give Easy or Relaxed mode a shot.',
  },
  resultScore: { zhTW: '總分', en: 'Total Score' },
  resultTimeBonus: { zhTW: '時間獎勵', en: 'Time Bonus' },
  resultStageBonus: { zhTW: '關卡獎勵', en: 'Stage Bonus' },
  resultBestCombo: { zhTW: '最高連擊', en: 'Max Combo' },
  resultElapsed: { zhTW: '完成時間', en: 'Clear Time' },
  resultRemaining: { zhTW: '剩餘對數', en: 'Pairs Left' },
  resultNewRecord: { zhTW: '新紀錄！', en: 'New Record!' },

  recordsTitle: { zhTW: '最佳紀錄與統計', en: 'Best Records & Stats' },
  recordsTimed: { zhTW: '計時模式', en: 'Timed' },
  recordsRelaxed: { zhTW: '無計時休閒', en: 'Relaxed' },
  recordsBestScore: { zhTW: '最高分', en: 'Best Score' },
  recordsBestTime: { zhTW: '最快時間', en: 'Best Time' },
  recordsBestCombo: { zhTW: '最高連擊', en: 'Max Combo' },
  recordsWinsPlayed: { zhTW: '勝 / 場', en: 'W / P' },
  recordsClear: { zhTW: '清除紀錄', en: 'Reset Records' },
  recordsClearConfirm: { zhTW: '確定要清除？', en: 'Confirm Reset?' },
  recordsCancel: { zhTW: '取消', en: 'Cancel' },
  recordsClose: { zhTW: '關閉', en: 'Close' },
  recordsEmpty: { zhTW: '—', en: '—' },
  recordsCampaignTop: { zhTW: '闖關最高紀錄：第 {stage} 關', en: 'Highest Campaign Stage: {stage}' },

  // Keyboard help
  shortcutLegend: {
    zhTW: '快捷鍵：[H] 提示 · [S] 重列 · [B] 炸彈 · [P / Space] 暫停',
    en: 'Shortcuts: [H] Hint · [S] Shuffle · [B] Bomb · [P / Space] Pause',
  },
  quickRules: {
    zhTW: '點選兩個相同圖案，若連線轉折不超過 2 次（可繞行棋盤外框）即可消除！',
    en: 'Select two matching tiles connected by up to 2 turns (outer border wrap allowed)!',
  },
} as const satisfies Record<string, LocalizedText>;

export type MessageKey = keyof typeof MESSAGES;

export function pickText(text: LocalizedText, lang: Language): string {
  return text[lang];
}

export function t(
  key: MessageKey,
  lang: Language,
  params?: Record<string, string | number>,
): string {
  let template: string = MESSAGES[key][lang];
  if (!params) return template;
  for (const [k, v] of Object.entries(params)) {
    template = template.replaceAll(`{${k}}`, String(v));
  }
  return template;
}

export function useLanguage(): {
  language: Language;
  setLanguage: (lang: Language) => void;
  toggleLanguage: () => void;
} {
  const [language, setLanguageState] = useState<Language>(() => {
    const saved = readStorage<Language>(LANG_KEY, 'zhTW');
    return saved === 'en' ? 'en' : 'zhTW';
  });

  const setLanguage = useCallback((lang: Language) => {
    setLanguageState(lang);
    writeStorage(LANG_KEY, lang);
  }, []);

  const toggleLanguage = useCallback(() => {
    setLanguageState((prev) => {
      const next: Language = prev === 'zhTW' ? 'en' : 'zhTW';
      writeStorage(LANG_KEY, next);
      return next;
    });
  }, []);

  return { language, setLanguage, toggleLanguage };
}
