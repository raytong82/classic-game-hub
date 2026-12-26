import { useCallback, useEffect, useState } from 'react';
import { AppHeader } from './components/AppHeader';
import { GameHubView } from './components/GameHubView';
import { readMutedPreference, unlockAudio, writeMutedPreference } from './platform/audio';
import { pickText, useLanguage } from './platform/i18n';
import { GAME_REGISTRY, UPCOMING_GAMES, getGameByPath } from './platform/registry';
import type { GameManifest } from './platform/types';

function readCurrentPath(): string {
  if (typeof window === 'undefined') return '/';
  return window.location.pathname || '/';
}

export default function App() {
  const { language, toggleLanguage } = useLanguage();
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
    if (typeof window !== 'undefined' && window.location.pathname !== nextPath) {
      window.history.pushState({}, '', nextPath);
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
      navigate(game.route);
    },
    [navigate],
  );

  const activeGame = getGameByPath(pathname);
  const ActiveComponent = activeGame?.Component;

  return (
    <div className="bg-hall-grid flex min-h-screen flex-col">
      <AppHeader
        language={language}
        muted={muted}
        activeGameTitle={activeGame ? pickText(activeGame.title, language) : undefined}
        onGoHome={() => navigate('/')}
        onToggleLanguage={toggleLanguage}
        onToggleMute={handleToggleMute}
      />

      <div className="flex-1">
        {ActiveComponent ? (
          <ActiveComponent
            language={language}
            muted={muted}
            onToggleMute={handleToggleMute}
            onBackToLobby={() => navigate('/')}
          />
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
