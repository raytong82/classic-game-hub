import { useMemo, useState } from 'react';
import { Play, Trophy, Award, Sparkles, Clock, WifiOff, Users, Search, Star, X, History } from 'lucide-react';
import { pickText, t } from '../platform/i18n';
import { readLobbyPrefs, toggleFavoriteGame, type LobbyPrefs } from '../platform/lobbyPrefs';
import { listSavedGameIds } from '../platform/sessionSave';
import type { GameCategory, GameId, GameManifest, Language, UpcomingGamePreview } from '../platform/types';
import { UpcomingIcon } from './AppHeader';

interface GameHubViewProps {
  language: Language;
  games: GameManifest[];
  upcomingGames: UpcomingGamePreview[];
  onLaunchGame: (game: GameManifest) => void;
}

type FilterId = 'all' | 'favorites' | 'msn' | 'windows' | GameCategory;

export function GameHubView({
  language,
  games,
  upcomingGames,
  onLaunchGame,
}: GameHubViewProps) {
  const [filter, setFilter] = useState<FilterId>('all');
  const [twoPlayerOnly, setTwoPlayerOnly] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [prefs, setPrefs] = useState<LobbyPrefs>(() => readLobbyPrefs());
  const savedGameIds = listSavedGameIds();

  const favoriteSet = useMemo(() => new Set<GameId>(prefs.favorites), [prefs.favorites]);
  const recentGames = useMemo(
    () =>
      prefs.recent
        .map((id) => games.find((g) => g.id === id))
        .filter((g): g is GameManifest => Boolean(g)),
    [prefs.recent, games],
  );

  const handleToggleFavorite = (gameId: GameId) => {
    setPrefs(toggleFavoriteGame(gameId));
  };

  const filters: Array<{ id: FilterId; label: string }> = [
    { id: 'all', label: t('filterAll', language) },
    { id: 'favorites', label: `★ ${t('filterFavorites', language)}` },
    { id: 'msn', label: t('filterMsn', language) },
    { id: 'windows', label: t('filterWindows', language) },
    { id: 'puzzle', label: t('filterPuzzle', language) },
    { id: 'board', label: t('filterBoard', language) },
    { id: 'arcade', label: t('filterArcade', language) },
    { id: 'card', label: t('filterCard', language) },
  ];

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const categoryGames =
    filter === 'all'
      ? games
      : filter === 'favorites'
        ? games.filter((g) => favoriteSet.has(g.id))
        : filter === 'msn'
          ? games.filter((g) => g.msnClassic === true)
          : filter === 'windows'
            ? games.filter((g) => g.windowsClassic === true)
            : games.filter((g) => g.category === filter);

  const searchedGames = normalizedQuery
    ? categoryGames.filter((g) => {
        const hay = [
          g.id,
          g.title.zhTW,
          g.title.en,
          g.subtitle.zhTW,
          g.subtitle.en,
          ...g.tags.flatMap((tg) => [tg.zhTW, tg.en]),
        ]
          .join(' ')
          .toLowerCase();
        return hay.includes(normalizedQuery);
      })
    : categoryGames;

  const categoryTwoPlayerCount = searchedGames.filter((g) => g.twoPlayer === true).length;
  const visibleGames = twoPlayerOnly
    ? searchedGames.filter((g) => g.twoPlayer === true)
    : searchedGames;

  const featuredGame =
    !normalizedQuery && (filter === 'all' || filter === 'puzzle')
      ? visibleGames.find((g) => g.id === 'lianliankan')
      : undefined;
  const gridGames = featuredGame ? visibleGames.filter((g) => g.id !== featuredGame.id) : visibleGames;

  const renderStatPill = (game: GameManifest) => {
    const s = game.getSummary?.();
    if (!s) return null;
    if (s.maxTile && s.maxTile > 0) {
      return (
        <span className="inline-flex items-center gap-1 rounded-lg bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-900 ring-1 ring-amber-200">
          <Trophy className="h-3 w-3 text-amber-500" />
          {s.bestScore ?? 0} · {s.maxTile}
        </span>
      );
    }
    if (s.bestScore && s.bestScore > 0) {
      return (
        <span className="inline-flex items-center gap-1 rounded-lg bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-900 ring-1 ring-amber-200">
          <Trophy className="h-3 w-3 text-amber-500" />
          {t('statBestScore', language)}: {s.bestScore}
        </span>
      );
    }
    if (s.bestTimeSeconds !== undefined && s.bestTimeSeconds !== null) {
      return (
        <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-900 ring-1 ring-emerald-200">
          <Clock className="h-3 w-3 text-emerald-500" />
          {t('statBestTime', language)}: {s.bestTimeSeconds}s
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 rounded-lg bg-sky-50 px-2 py-0.5 text-[11px] font-bold text-sky-900 ring-1 ring-sky-200">
        <Award className="h-3 w-3 text-sky-500" />
        {t('statWins', language)}: {s.totalWins ?? 0}
      </span>
    );
  };

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
      {/* Hero Banner */}
      <section className="relative overflow-hidden rounded-3xl border border-sky-200/80 bg-gradient-to-br from-sky-600 via-sky-500 to-indigo-600 p-6 text-white shadow-xl sm:p-8">
        <div className="pointer-events-none absolute -right-12 -top-12 h-56 w-56 rounded-full bg-amber-300/20 blur-2xl" />
        <div className="pointer-events-none absolute -bottom-16 left-12 h-48 w-48 rounded-full bg-cyan-200/25 blur-2xl" />
        <div className="relative max-w-3xl">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-bold tracking-wide text-amber-100 ring-1 ring-white/25">
            <Sparkles className="h-3.5 w-3.5 text-amber-300" />
            {t('heroBadge', language)}
          </span>
          <h1 className="mt-3 text-2xl font-black tracking-tight [text-wrap:balance] sm:text-4xl">
            {t('heroTitle', language)}
          </h1>
          <p className="mt-2.5 max-w-2xl text-sm leading-relaxed text-sky-50/95 sm:text-base">
            {t('heroSubtitle', language)}
          </p>
        </div>
      </section>

      {/* Recently Played Strip */}
      {recentGames.length > 0 && !normalizedQuery ? (
        <section className="mt-5" aria-label={t('recentSection', language)} data-testid="lobby-recent-strip">
          <div className="mb-2 flex items-center gap-1.5 text-xs font-extrabold text-slate-600 sm:text-sm">
            <History className="h-4 w-4 text-sky-600" />
            <span>{t('recentSection', language)}</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {recentGames.map((game) => (
              <button
                key={game.id}
                type="button"
                onClick={() => onLaunchGame(game)}
                className="inline-flex items-center gap-1.5 rounded-full border border-sky-200 bg-white px-3 py-1.5 text-xs font-extrabold text-slate-700 shadow-sm transition hover:border-sky-400 hover:bg-sky-50 hover:text-sky-800"
              >
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: game.accentColor }}
                />
                <span>{pickText(game.title, language)}</span>
              </button>
            ))}
          </div>
        </section>
      ) : null}

      {/* Playable Games Section */}
      <section className="mt-6 sm:mt-8" aria-labelledby="playable-games-heading">
        <div className="mb-4 flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <h2 id="playable-games-heading" className="text-lg font-extrabold text-slate-800 sm:text-xl">
                {t('featuredSection', language)}
              </h2>
              <span
                data-testid="lobby-visible-count"
                className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-800"
              >
                {visibleGames.length} {language === 'zhTW' ? '款' : 'Live'}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {/* Search Box */}
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="search"
                  data-testid="lobby-search-input"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t('searchPlaceholder', language)}
                  aria-label={t('searchPlaceholder', language)}
                  className="w-48 rounded-full border-2 border-slate-200 bg-white/95 py-1.5 pl-9 pr-8 text-xs font-bold text-slate-800 placeholder:text-slate-400 focus:border-sky-400 focus:outline-none sm:w-56 sm:text-sm"
                />
                {searchQuery ? (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label={t('searchClear', language)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                ) : null}
              </div>

              {/* Independent 2P Only Quick-Filter Toggle Switch */}
              <button
                type="button"
                role="switch"
                aria-checked={twoPlayerOnly}
                data-testid="lobby-2p-toggle"
                onClick={() => setTwoPlayerOnly((prev) => !prev)}
                className={[
                  'inline-flex items-center gap-2 rounded-full border-2 px-3 py-1.5 text-xs font-extrabold transition sm:text-sm',
                  twoPlayerOnly
                    ? 'border-emerald-500 bg-emerald-600 text-white shadow-md ring-2 ring-emerald-200'
                    : 'border-slate-200 bg-white/95 text-slate-700 hover:border-emerald-300 hover:bg-emerald-50/60',
                ].join(' ')}
              >
                <Users className="h-4 w-4 shrink-0" />
                <span>{t('filterTwoPlayerOnly', language)}</span>
                <span
                  className={[
                    'rounded-full px-1.5 py-0.5 text-[11px] font-black leading-none tabular-nums',
                    twoPlayerOnly ? 'bg-white/25 text-white' : 'bg-emerald-100 text-emerald-800',
                  ].join(' ')}
                >
                  {categoryTwoPlayerCount}
                </span>
                <span
                  aria-hidden="true"
                  className={[
                    'relative inline-flex h-5 w-9 shrink-0 items-center rounded-full p-0.5 transition-colors',
                    twoPlayerOnly ? 'bg-emerald-300' : 'bg-slate-200',
                  ].join(' ')}
                >
                  <span
                    className={[
                      'h-4 w-4 rounded-full bg-white shadow transition-transform',
                      twoPlayerOnly ? 'translate-x-4' : 'translate-x-0',
                    ].join(' ')}
                  />
                </span>
              </button>
            </div>
          </div>

          {/* Category Filter Tabs */}
          <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Game categories">
            {filters.map((item) => {
              const active = filter === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setFilter(item.id)}
                  className={`rounded-full px-3 py-1 text-xs font-extrabold transition sm:text-sm ${
                    active
                      ? item.id === 'msn'
                        ? 'bg-indigo-600 text-white shadow-sm'
                        : item.id === 'favorites'
                          ? 'bg-amber-500 text-white shadow-sm'
                          : 'bg-sky-600 text-white shadow-sm'
                      : 'bg-white/90 text-slate-600 ring-1 ring-slate-200 hover:bg-sky-50 hover:text-sky-700'
                  }`}
                >
                  {item.label}
                  {item.id === 'favorites' && prefs.favorites.length > 0 ? ` (${prefs.favorites.length})` : ''}
                </button>
              );
            })}
          </div>
        </div>

        {/* Empty State Recovery */}
        {visibleGames.length === 0 ? (
          <div
            data-testid="lobby-empty-state"
            className="flex flex-col items-center gap-3 rounded-3xl border-2 border-dashed border-slate-300 bg-white/90 p-8 text-center shadow-sm"
          >
            {filter === 'favorites' ? (
              <Star className="h-9 w-9 text-amber-400" />
            ) : normalizedQuery ? (
              <Search className="h-9 w-9 text-slate-400" />
            ) : (
              <Users className="h-9 w-9 text-slate-400" />
            )}
            <p className="max-w-md text-sm font-bold text-slate-600">
              {filter === 'favorites'
                ? t('filterEmptyFavorites', language)
                : normalizedQuery
                  ? t('filterEmptySearch', language)
                  : t('filterEmptyTwoPlayer', language)}
            </p>
            <div className="flex flex-wrap justify-center gap-2">
              {twoPlayerOnly ? (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setFilter('all');
                  }}
                  className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-extrabold text-white shadow hover:bg-emerald-500"
                >
                  {t('filterResetToAll2P', language)}
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setTwoPlayerOnly(false);
                  setFilter('all');
                }}
                className="rounded-xl bg-slate-100 px-4 py-2 text-xs font-extrabold text-slate-700 hover:bg-slate-200"
              >
                {t('filterTurnOff2P', language)}
              </button>
            </div>
          </div>
        ) : null}

        {/* Featured Lianliankan Banner Card */}
        {featuredGame ? (
          <article
            data-testid={`game-card-${featuredGame.id}`}
            className="group relative mb-5 grid overflow-hidden rounded-3xl border-2 border-sky-200 bg-white shadow-md transition-[border-color,box-shadow] hover:border-sky-400 hover:shadow-xl md:grid-cols-[300px_1fr]"
          >
            <button
              type="button"
              data-testid={`favorite-btn-${featuredGame.id}`}
              aria-pressed={favoriteSet.has(featuredGame.id)}
              aria-label={
                favoriteSet.has(featuredGame.id)
                  ? t('favoriteRemove', language)
                  : t('favoriteAdd', language)
              }
              onClick={() => handleToggleFavorite(featuredGame.id)}
              className={`absolute right-3 top-3 z-10 rounded-full p-1.5 ring-1 transition ${
                favoriteSet.has(featuredGame.id)
                  ? 'bg-amber-100 text-amber-500 ring-amber-300'
                  : 'bg-white/90 text-slate-400 ring-slate-200 hover:text-amber-500'
              }`}
            >
              <Star className={`h-4 w-4 ${favoriteSet.has(featuredGame.id) ? 'fill-current' : ''}`} />
            </button>
            <button
              type="button"
              onClick={() => onLaunchGame(featuredGame)}
              className="relative flex items-center justify-center bg-gradient-to-br from-sky-100 via-cyan-50 to-amber-50 p-5 transition-colors group-hover:from-sky-100 group-hover:to-amber-100"
              aria-label={`${t('playNow', language)} ${pickText(featuredGame.title, language)}`}
            >
              <featuredGame.Thumbnail className="h-40 w-full max-w-[240px] drop-shadow-sm transition-[filter] duration-200 group-hover:brightness-105" />
            </button>

            <div className="flex flex-col justify-between p-5 sm:p-6">
              <div>
                <div className="flex flex-wrap items-center gap-2 pr-8">
                  {featuredGame.badgeText ? (
                    <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-extrabold text-amber-800 ring-1 ring-amber-300/70">
                      {pickText(featuredGame.badgeText, language)}
                    </span>
                  ) : null}
                  {featuredGame.tags.map((tag) => (
                    <span
                      key={tag.en}
                      className="rounded-full bg-sky-50 px-2.5 py-0.5 text-xs font-semibold text-sky-700 ring-1 ring-sky-200"
                    >
                      {pickText(tag, language)}
                    </span>
                  ))}
                </div>

                <h3 className="mt-2.5 text-2xl font-black text-slate-900 sm:text-3xl">
                  {pickText(featuredGame.title, language)}
                </h3>
                <p className="mt-0.5 text-sm font-semibold text-sky-700">
                  {pickText(featuredGame.subtitle, language)}
                </p>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  {pickText(featuredGame.description, language)}
                </p>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3.5">
                <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-slate-600">
                  {(() => {
                    const summary = featuredGame.getSummary?.();
                    return (
                      <>
                        <span className="inline-flex items-center gap-1 rounded-xl bg-amber-50 px-2.5 py-1 text-amber-900 ring-1 ring-amber-200">
                          <Trophy className="h-3.5 w-3.5 text-amber-500" />
                          {t('statBestScore', language)}: {summary?.bestScore ?? 0}
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-xl bg-sky-50 px-2.5 py-1 text-sky-900 ring-1 ring-sky-200">
                          <Award className="h-3.5 w-3.5 text-sky-500" />
                          {t('statHighestStage', language)}: {summary?.highestStage ?? 1}
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-xl bg-emerald-50 px-2.5 py-1 text-emerald-900 ring-1 ring-emerald-200">
                          <Clock className="h-3.5 w-3.5 text-emerald-500" />
                          {t('statWins', language)}: {summary?.totalWins ?? 0}
                        </span>
                      </>
                    );
                  })()}
                </div>

                <button
                  type="button"
                  onClick={() => onLaunchGame(featuredGame)}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-sky-700 bg-sky-500 px-6 py-2.5 text-base font-extrabold text-white shadow-md transition-[background-color,filter] hover:bg-sky-400 active:brightness-95 sm:w-auto"
                >
                  <Play className="h-5 w-5 fill-current" />
                  {t('playNow', language)}
                </button>
              </div>
            </div>
          </article>
        ) : null}

        {/* Responsive Card Grid for All Other Games */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {gridGames.map((game) => {
            const Thumbnail = game.Thumbnail;
            const isFav = favoriteSet.has(game.id);
            return (
              <article
                key={game.id}
                data-testid={`game-card-${game.id}`}
                className="group relative flex flex-col overflow-hidden rounded-3xl border-2 border-slate-200/90 bg-white shadow-sm transition-[border-color,box-shadow] hover:border-sky-400 hover:shadow-lg"
              >
                <button
                  type="button"
                  data-testid={`favorite-btn-${game.id}`}
                  aria-pressed={isFav}
                  aria-label={isFav ? t('favoriteRemove', language) : t('favoriteAdd', language)}
                  onClick={() => handleToggleFavorite(game.id)}
                  className={`absolute right-3 top-3 z-10 rounded-full p-1.5 ring-1 transition ${
                    isFav
                      ? 'bg-amber-100 text-amber-500 ring-amber-300'
                      : 'bg-white/90 text-slate-400 ring-slate-200 hover:text-amber-500'
                  }`}
                >
                  <Star className={`h-3.5 w-3.5 ${isFav ? 'fill-current' : ''}`} />
                </button>
                <button
                  type="button"
                  onClick={() => onLaunchGame(game)}
                  aria-label={`${t('playNow', language)} ${pickText(game.title, language)}`}
                  className="relative flex items-center justify-center bg-gradient-to-br from-slate-50 via-white to-sky-50/70 p-4 transition-[filter] group-hover:brightness-[1.03]"
                >
                  <Thumbnail className="h-32 w-full max-w-[200px] drop-shadow-sm transition-[filter] duration-200 group-hover:brightness-105" />
                  {savedGameIds.has(game.id) ? (
                    <span
                      data-testid={`resume-badge-${game.id}`}
                      className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-black text-white shadow"
                    >
                      <Play className="h-2.5 w-2.5 fill-current" />
                      {t('resumeBadge', language)}
                    </span>
                  ) : game.badgeText ? (
                    <span className="absolute left-3 top-3 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-extrabold text-amber-800 ring-1 ring-amber-300/70">
                      {pickText(game.badgeText, language)}
                    </span>
                  ) : game.twoPlayer && twoPlayerOnly ? (
                    <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-black text-white shadow">
                      <Users className="h-3 w-3" />
                      2P
                    </span>
                  ) : null}
                </button>

                <div className="flex flex-1 flex-col justify-between p-4 pt-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {game.tags.slice(0, 2).map((tag) => (
                        <span
                          key={tag.en}
                          className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                            tag.en === 'Online 2P'
                              ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                              : tag.en === 'MSN Classic'
                                ? 'bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200'
                                : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {pickText(tag, language)}
                        </span>
                      ))}
                    </div>
                    <h3 className="mt-2 text-lg font-black text-slate-900">
                      {pickText(game.title, language)}
                    </h3>
                    <p className="text-xs font-semibold text-sky-700">
                      {pickText(game.subtitle, language)}
                    </p>
                    <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-slate-600">
                      {pickText(game.description, language)}
                    </p>
                  </div>

                  <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
                    {renderStatPill(game)}
                    <button
                      type="button"
                      onClick={() => onLaunchGame(game)}
                      className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border-2 border-sky-700 bg-sky-500 px-3.5 py-1.5 text-xs font-extrabold text-white shadow-sm transition-[background-color,filter] hover:bg-sky-400 active:brightness-95"
                    >
                      <Play className="h-3.5 w-3.5 fill-current" />
                      {t('playNow', language)}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Upcoming Games Roadmap Section */}
      <section className="mt-10 sm:mt-11" aria-labelledby="upcoming-games-heading">
        <div className="mb-2 flex items-center gap-2">
          <h2 id="upcoming-games-heading" className="text-lg font-extrabold text-slate-700 sm:text-xl">
            {t('upcomingSection', language)}
          </h2>
        </div>
        <p className="mb-4 text-xs text-slate-500 sm:text-sm">{t('upcomingHint', language)}</p>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {upcomingGames.map((item) => (
            <div
              key={item.id}
              className="flex items-start gap-3.5 rounded-2xl border border-dashed border-slate-300 bg-white/75 p-4 text-slate-500"
            >
              <span
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-100"
                style={{ color: item.accentColor }}
              >
                <UpcomingIcon name={item.iconName} className="h-5 w-5 opacity-80" />
              </span>
              <div className="min-w-0">
                <span className="inline-block rounded-full bg-slate-200/80 px-2 py-0.5 text-[11px] font-bold text-slate-600">
                  {t('comingSoon', language)}
                </span>
                <h3 className="mt-1 truncate text-sm font-extrabold text-slate-700 sm:text-base">
                  {pickText(item.title, language)}
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">{pickText(item.subtitle, language)}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <footer className="mt-10 flex items-center justify-center gap-1.5 border-t border-sky-200/70 pt-5 text-center text-xs text-slate-500">
        <WifiOff className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
        <span>{t('footerNote', language)}</span>
      </footer>
    </main>
  );
}
