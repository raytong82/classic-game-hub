import { Suspense, useCallback, useEffect, useState } from 'react';
import { AppHeader } from './components/AppHeader';
import { GameHubView } from './components/GameHubView';
import { readMutedPreference, unlockAudio, writeMutedPreference } from './platform/audio';
import { stripBasePath, withBasePath } from './platform/basePath';
import { pickText, t, useLanguage } from './platform/i18n';
import { recordRecentGame } from './platform/lobbyPrefs';
import { useOfflinePwa } from './platform/offline';
import { GAME_REGISTRY, UPCOMING_GAMES, getGameByPath } from './platform/registry';
import type { GameManifest } from './platform/types';

function readCurrentPath(): string {
  if (typeof window === 'undefined') return '/';
  return stripBasePath(window.location.pathname || '/');
}

export default function App() {
  const { language, toggleLanguage } = useLanguage();
  const { isOnline, offlineReady, canInstall, needRefresh, triggerInstall, applyUpdate } =
    useOfflinePwa();
  const [muted, setMuted] = useState<boolean>(() => readMutedPreference());
  const [pathname, setPathname] = useState<string>(() => readCurrentPath());

  useEffect(() => {
    const onPopState = () => {
      setPathname(readCurrentPath());
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    document.documentElement.lang = language === 'zhTW' ? 'zh-Hant' : 'en';
  }, [language]);

  const navigate = useCallback((nextPath: string) => {
    const fullUrl = withBasePath(nextPath);
    if (typeof window !== 'undefined' && window.location.pathname !== fullUrl) {
      window.history.pushState({}, '', fullUrl);
    }
    setPathname(nextPath);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, []);

  const handleToggleMute = useCallback(() => {
    unlockAudio();
    setMuted((prev) => {
      const next = !prev;
      writeMutedPreference(next);
      return next;
    });
  }, []);

  const handleLaunchGame = useCallback(
    (game: GameManifest) => {
      unlockAudio();
      recordRecentGame(game.id);
      navigate(game.route);
    },
    [navigate],
  );

  const activeGame = getGameByPath(pathname);
  const ActiveComponent = activeGame?.Component;

  return (
    <div
      className={
        activeGame
          ? 'bg-hall-grid flex h-[100dvh] max-h-[100dvh] flex-col overflow-hidden'
          : 'bg-hall-grid flex min-h-screen flex-col'
      }
    >
      <AppHeader
        language={language}
        muted={muted}
        isOnline={isOnline}
        offlineReady={offlineReady}
        canInstall={canInstall}
        needRefresh={needRefresh}
        activeGameTitle={activeGame ? pickText(activeGame.title, language) : undefined}
        onGoHome={() => navigate('/')}
        onToggleLanguage={toggleLanguage}
        onToggleMute={handleToggleMute}
        onInstallApp={() => {
          void triggerInstall();
        }}
        onApplyUpdate={() => {
          void applyUpdate();
        }}
      />

      <div className={activeGame ? 'flex min-h-0 flex-1 flex-col overflow-hidden' : 'flex-1'}>
        {ActiveComponent ? (
          <Suspense
            fallback={
              <div className="flex flex-1 items-center justify-center p-8">
                <div className="rounded-2xl border border-sky-200 bg-white/90 px-6 py-4 text-sm font-bold text-sky-700 shadow-sm">
                  {t('loadingGame', language)}
                </div>
              </div>
            }
          >
            <ActiveComponent
              language={language}
              muted={muted}
              isOnline={isOnline}
              onToggleMute={handleToggleMute}
              onBackToLobby={() => navigate('/')}
            />
          </Suspense>
        ) : (
          <GameHubView
            language={language}
            games={GAME_REGISTRY}
            upcomingGames={UPCOMING_GAMES}
            onLaunchGame={handleLaunchGame}
          />
        )}
      </div>
    </div>
  );
}
