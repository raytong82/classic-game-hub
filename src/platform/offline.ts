import { useCallback, useEffect, useRef, useState } from 'react';
import { registerSW } from 'virtual:pwa-register';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export interface OfflinePwaState {
  isOnline: boolean;
  offlineReady: boolean;
  canInstall: boolean;
  needRefresh: boolean;
  triggerInstall: () => Promise<void>;
  applyUpdate: () => Promise<void>;
}

export function useOfflinePwa(): OfflinePwaState {
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );
  const [offlineReady, setOfflineReady] = useState<boolean>(() =>
    typeof navigator !== 'undefined' && Boolean(navigator.serviceWorker?.controller),
  );
  const [needRefresh, setNeedRefresh] = useState<boolean>(false);
  const [installEvent, setInstallEvent] = useState<BeforeInstallPromptEvent | null>(null);
  const updateSwRef = useRef<((reloadPage?: boolean) => Promise<void>) | null>(null);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setInstallEvent(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setInstallEvent(null);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleAppInstalled);

    try {
      updateSwRef.current = registerSW({
        immediate: true,
        onOfflineReady() {
          setOfflineReady(true);
        },
        onNeedRefresh() {
          setNeedRefresh(true);
        },
      });
    } catch {
      // Ignore registration failure in unsupported test/browser contexts
    }

    if (navigator.serviceWorker) {
      navigator.serviceWorker.ready
        .then(() => {
          setOfflineReady(true);
        })
        .catch(() => {});
    }

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const triggerInstall = useCallback(async () => {
    if (!installEvent) return;
    try {
      await installEvent.prompt();
      const choice = await installEvent.userChoice;
      if (choice.outcome === 'accepted') {
        setInstallEvent(null);
      }
    } catch {
      setInstallEvent(null);
    }
  }, [installEvent]);

  const applyUpdate = useCallback(async () => {
    setNeedRefresh(false);
    try {
      if (updateSwRef.current) {
        await updateSwRef.current(true);
        return;
      }
    } catch {
      // Fallback to hard reload
    }
    if (typeof window !== 'undefined') {
      window.location.reload();
    }
  }, []);

  return {
    isOnline,
    offlineReady,
    canInstall: installEvent !== null,
    needRefresh,
    triggerInstall,
    applyUpdate,
  };
}
