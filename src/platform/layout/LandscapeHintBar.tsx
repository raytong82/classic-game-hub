import { RotateCw, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { Language } from '../types';

interface LandscapeHintBarProps {
  language: Language;
  gameId: string;
}

function readDismissed(gameId: string): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.sessionStorage.getItem(`cgh_v1_land_dismiss_${gameId}`) === '1';
  } catch {
    return false;
  }
}

function isNarrowPortrait(): boolean {
  if (typeof window === 'undefined') return false;
  return window.innerWidth < window.innerHeight && window.innerWidth < 640;
}

export function LandscapeHintBar({ language, gameId }: LandscapeHintBarProps) {
  const [narrowPortrait, setNarrowPortrait] = useState<boolean>(() => isNarrowPortrait());
  const [dismissed, setDismissed] = useState<boolean>(() => readDismissed(gameId));

  useEffect(() => {
    setDismissed(readDismissed(gameId));
  }, [gameId]);

  useEffect(() => {
    const update = () => setNarrowPortrait(isNarrowPortrait());
    update();
    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', update);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', update);
    };
  }, []);

  if (!narrowPortrait || dismissed) return null;

  const zh = language === 'zhTW';
  const handleDismiss = () => {
    setDismissed(true);
    try {
      window.sessionStorage.setItem(`cgh_v1_land_dismiss_${gameId}`, '1');
    } catch {
      // Ignore storage failures in private browsing
    }
  };

  return (
    <div
      data-testid="landscape-hint-bar"
      role="note"
      className="flex h-7 shrink-0 items-center justify-between gap-2 rounded-lg border border-amber-300 bg-amber-50/95 px-2.5 text-[11px] font-bold text-amber-950 shadow-sm"
    >
      <div className="flex min-w-0 items-center gap-1.5">
        <RotateCw className="h-3.5 w-3.5 shrink-0 text-amber-700" />
        <span className="truncate">
          {zh
            ? '建議橫向旋轉螢幕體驗更佳（直式亦可免捲動遊玩）'
            : 'Rotate to landscape for wider view — playable here too'}
        </span>
      </div>
      <button
        type="button"
        data-testid="landscape-hint-dismiss"
        onClick={handleDismiss}
        aria-label={zh ? '關閉橫向提示' : 'Dismiss landscape hint'}
        className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-amber-800 hover:bg-amber-200/70"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
