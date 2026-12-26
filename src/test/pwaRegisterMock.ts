export interface RegisterSWOptions {
  immediate?: boolean;
  onOfflineReady?: () => void;
  onNeedRefresh?: () => void;
}

export function registerSW(_options?: RegisterSWOptions): (reloadPage?: boolean) => Promise<void> {
  return async () => {};
}
