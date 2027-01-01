import {
  Gamepad2,
  Grid3X3,
  Layers,
  Sparkles,
  Users,
  Volume2,
  VolumeX,
  ArrowLeft,
  Globe,
  WifiOff,
  CheckCircle2,
  Download,
  RefreshCw,
} from 'lucide-react';
import { t } from '../platform/i18n';
import type { Language } from '../platform/types';

interface AppHeaderProps {
  language: Language;
  muted: boolean;
  isOnline: boolean;
  offlineReady: boolean;
  canInstall: boolean;
  needRefresh?: boolean;
  activeGameTitle?: string;
  onGoHome: () => void;
  onToggleLanguage: () => void;
  onToggleMute: () => void;
  onInstallApp: () => void;
  onApplyUpdate?: () => void;
}

export function AppHeader({
  language,
  muted,
  isOnline,
  offlineReady,
  canInstall,
  needRefresh = false,
  activeGameTitle,
  onGoHome,
  onToggleLanguage,
  onToggleMute,
  onInstallApp,
  onApplyUpdate,
}: AppHeaderProps) {
  return (
    <header className="sticky top-0 z-30 shrink-0 border-b border-sky-700/25 bg-gradient-to-r from-sky-600 via-sky-500 to-cyan-600 text-white shadow-md">
      <div
        className={`mx-auto flex max-w-6xl items-center justify-between gap-2 px-2.5 sm:px-5 ${
          activeGameTitle ? 'h-11 sm:h-12' : 'h-14'
        }`}
      >
        <div className="flex min-w-0 items-center gap-2 sm:gap-3">
          {activeGameTitle ? (
            <button
              type="button"
              onClick={onGoHome}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-white/15 px-2 py-1 text-xs font-semibold text-white ring-1 ring-white/25 transition hover:bg-white/25 active:brightness-95 sm:px-2.5 sm:py-1.5 sm:text-sm"
              aria-label={t('backToLobby', language)}
            >
              <ArrowLeft className="h-4 w-4" />
              <span className="hidden sm:inline">{t('backToLobby', language)}</span>
            </button>
          ) : null}

          <button
            type="button"
            onClick={onGoHome}
            className="flex min-w-0 items-center gap-2 text-left transition hover:opacity-95 sm:gap-2.5"
          >
            <span
              className={`flex shrink-0 items-center justify-center rounded-xl bg-white/20 shadow-inner ring-1 ring-white/30 ${
                activeGameTitle ? 'h-7 w-7 sm:h-8 sm:w-8' : 'h-8 w-8 sm:h-9 sm:w-9'
              }`}
            >
              <Gamepad2 className="h-4 w-4 text-amber-200 sm:h-5 sm:w-5" />
            </span>
            <span className="min-w-0">
              <span className="block truncate text-sm font-extrabold tracking-wide sm:text-base">
                {activeGameTitle ?? t('appName', language)}
              </span>
              {!activeGameTitle ? (
                <span className="hidden truncate text-[11px] font-medium text-sky-100 sm:block">
                  {t('appTagline', language)}
                </span>
              ) : null}
            </span>
          </button>
        </div>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          {!isOnline ? (
            <span
              data-testid="offline-status-badge"
              className="inline-flex items-center gap-1 rounded-lg bg-amber-100 px-2 py-1 text-[11px] font-extrabold text-amber-950 shadow-sm sm:text-xs"
            >
              <WifiOff className="h-3.5 w-3.5 text-amber-700" />
              <span>{t('offlineMode', language)}</span>
            </span>
          ) : offlineReady ? (
            <span
              data-testid="offline-status-badge"
              className="hidden items-center gap-1 rounded-lg bg-emerald-500/30 px-2 py-1 text-[11px] font-bold text-emerald-50 ring-1 ring-emerald-200/50 sm:inline-flex sm:text-xs"
            >
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-200" />
              <span>{t('offlineReady', language)}</span>
            </span>
          ) : null}

          {needRefresh && onApplyUpdate ? (
            <button
              type="button"
              data-testid="pwa-update-btn"
              onClick={onApplyUpdate}
              className="inline-flex items-center gap-1 rounded-lg bg-amber-300 px-2 py-1 text-xs font-extrabold text-amber-950 shadow-sm ring-1 ring-amber-200 transition hover:bg-amber-200 active:brightness-95"
              aria-label={t('updateAvailable', language)}
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>{t('updateAvailable', language)}</span>
            </button>
          ) : null}

          {canInstall ? (
            <button
              type="button"
              onClick={onInstallApp}
              className="inline-flex items-center gap-1 rounded-lg bg-emerald-400 px-2 py-1 text-xs font-extrabold text-emerald-950 shadow-sm transition hover:bg-emerald-300 active:brightness-95"
              aria-label={t('installApp', language)}
            >
              <Download className="h-3.5 w-3.5" />
              <span className="hidden md:inline">{t('installApp', language)}</span>
            </button>
          ) : null}

          <button
            type="button"
            onClick={onToggleMute}
            className="inline-flex items-center gap-1.5 rounded-lg bg-white/15 px-2 py-1 text-xs font-bold text-white ring-1 ring-white/25 transition hover:bg-white/25 active:brightness-95 sm:px-2.5 sm:py-1.5 sm:text-sm"
            aria-label={muted ? t('soundOff', language) : t('soundOn', language)}
            title={muted ? t('soundOff', language) : t('soundOn', language)}
          >
            {muted ? <VolumeX className="h-4 w-4 text-rose-200" /> : <Volume2 className="h-4 w-4 text-emerald-100" />}
            <span className="hidden lg:inline">
              {muted ? t('soundOff', language) : t('soundOn', language)}
            </span>
          </button>

          <button
            type="button"
            onClick={onToggleLanguage}
            className="inline-flex items-center gap-1 rounded-lg bg-amber-400 px-2 py-1 text-xs font-extrabold text-sky-950 shadow-sm transition hover:bg-amber-300 active:brightness-95 sm:px-2.5 sm:py-1.5 sm:text-sm"
            aria-label={t('languageLabel', language)}
          >
            <Globe className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            <span>{t('languageSwitch', language)}</span>
          </button>
        </div>
      </div>
    </header>
  );
}

export function UpcomingIcon({
  name,
  className,
}: {
  name: 'grid' | 'sparkles' | 'layers' | 'users';
  className?: string;
}) {
  if (name === 'grid') return <Grid3X3 className={className} />;
  if (name === 'sparkles') return <Sparkles className={className} />;
  if (name === 'users') return <Users className={className} />;
  return <Layers className={className} />;
}
