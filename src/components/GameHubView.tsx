import { Play, Trophy, Award, Sparkles, Clock } from 'lucide-react';
import { pickText, t } from '../platform/i18n';
import type { GameManifest, Language, UpcomingGamePreview } from '../platform/types';
import { UpcomingIcon } from './AppHeader';

interface GameHubViewProps {
  language: Language;
  games: GameManifest[];
  upcomingGames: UpcomingGamePreview[];
  onLaunchGame: (game: GameManifest) => void;
}

export function GameHubView({
  language,
  games,
  upcomingGames,
  onLaunchGame,
}: GameHubViewProps) {
  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 sm:py-9">
      {/* Hero Banner */}
      <section className="relative overflow-hidden rounded-3xl border border-sky-200/80 bg-gradient-to-br from-sky-600 via-sky-500 to-indigo-600 p-6 text-white shadow-xl sm:p-9">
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
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-sky-50/95 sm:text-base">
            {t('heroSubtitle', language)}
          </p>
        </div>
      </section>

      {/* Playable Games Section */}
      <section className="mt-8 sm:mt-10" aria-labelledby="playable-games-heading">
        <div className="mb-4 flex items-center justify-between gap-2">
          <h2 id="playable-games-heading" className="text-lg font-extrabold text-slate-800 sm:text-xl">
            {t('featuredSection', language)}
          </h2>
          <span className="rounded-full bg-emerald-100 px-3 py-0.5 text-xs font-bold text-emerald-800">
            {games.length} {language === 'zhTW' ? '款上線中' : 'Live'}
          </span>
        </div>

        <div className="grid gap-5 md:grid-cols-1">
          {games.map((game) => {
            const summary = game.getSummary?.();
            const Thumbnail = game.Thumbnail;
            return (
              <article
                key={game.id}
                className="group grid overflow-hidden rounded-3xl border-2 border-sky-200 bg-white shadow-md transition hover:-translate-y-0.5 hover:border-sky-400 hover:shadow-xl md:grid-cols-[320px_1fr]"
              >
                <button
                  type="button"
                  onClick={() => onLaunchGame(game)}
                  className="relative flex items-center justify-center bg-gradient-to-br from-sky-100 via-cyan-50 to-amber-50 p-6 text-left transition group-hover:from-sky-100 group-hover:to-amber-100"
                  aria-label={`${t('playNow', language)} ${pickText(game.title, language)}`}
                >
                  <Thumbnail className="h-44 w-full max-w-[260px] drop-shadow-sm transition duration-300 group-hover:scale-105" />
                </button>

                <div className="flex flex-col justify-between p-5 sm:p-7">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      {game.badgeText ? (
                        <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-extrabold text-amber-800 ring-1 ring-amber-300/70">
                          {pickText(game.badgeText, language)}
                        </span>
                      ) : null}
                      {game.tags.map((tag) => (
                        <span
                          key={tag.en}
                          className="rounded-full bg-sky-50 px-2.5 py-0.5 text-xs font-semibold text-sky-700 ring-1 ring-sky-200"
                        >
                          {pickText(tag, language)}
                        </span>
                      ))}
                    </div>

                    <h3 className="mt-3 text-2xl font-black text-slate-900 sm:text-3xl">
                      {pickText(game.title, language)}
                    </h3>
                    <p className="mt-1 text-sm font-semibold text-sky-700">
                      {pickText(game.subtitle, language)}
                    </p>
                    <p className="mt-2.5 text-sm leading-relaxed text-slate-600 sm:text-base">
                      {pickText(game.description, language)}
                    </p>
                  </div>

                  <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-4">
                    <div className="flex flex-wrap items-center gap-3 text-xs font-bold text-slate-600 sm:text-sm">
                      <span className="inline-flex items-center gap-1.5 rounded-xl bg-amber-50 px-3 py-1.5 text-amber-900 ring-1 ring-amber-200">
                        <Trophy className="h-4 w-4 text-amber-500" />
                        {t('statBestScore', language)}: {summary?.bestScore ?? 0}
                      </span>
                      <span className="inline-flex items-center gap-1.5 rounded-xl bg-sky-50 px-3 py-1.5 text-sky-900 ring-1 ring-sky-200">
                        <Award className="h-4 w-4 text-sky-500" />
                        {t('statHighestStage', language)}: {summary?.highestStage ?? 1}
                      </span>
                      <span className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-50 px-3 py-1.5 text-emerald-900 ring-1 ring-emerald-200">
                        <Clock className="h-4 w-4 text-emerald-500" />
                        {t('statWins', language)}: {summary?.totalWins ?? 0}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => onLaunchGame(game)}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-2xl border-b-4 border-sky-700 bg-sky-500 px-6 py-3 text-base font-extrabold text-white shadow-md transition hover:bg-sky-400 active:translate-y-0.5 active:border-b-2 sm:w-auto"
                    >
                      <Play className="h-5 w-5 fill-current" />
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
      <section className="mt-10 sm:mt-12" aria-labelledby="upcoming-games-heading">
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
              className="flex items-start gap-4 rounded-2xl border border-dashed border-slate-300 bg-white/70 p-4 text-slate-500"
            >
              <span
                className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-400"
                style={{ color: item.accentColor }}
              >
                <UpcomingIcon name={item.iconName} className="h-6 w-6 opacity-75" />
              </span>
              <div className="min-w-0">
                <span className="inline-block rounded-full bg-slate-200/80 px-2 py-0.5 text-[11px] font-bold text-slate-600">
                  {t('comingSoon', language)}
                </span>
                <h3 className="mt-1 truncate text-base font-extrabold text-slate-700">
                  {pickText(item.title, language)}
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">{pickText(item.subtitle, language)}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <footer className="mt-12 border-t border-sky-200/70 pt-5 text-center text-xs text-slate-500">
        {t('footerNote', language)}
      </footer>
    </main>
  );
}
