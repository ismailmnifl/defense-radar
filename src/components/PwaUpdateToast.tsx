import React from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { RefreshCw, X } from 'lucide-react';

const UPDATE_CHECK_MS = 15 * 60 * 1000;
let updateChecksInstalled = false;

/**
 * The service worker updates in the background but never swaps the running
 * app silently: the user gets a toast and decides when to reload.
 *
 * We also poll for updates (on load, every 15 minutes and when the tab becomes
 * visible) because a long-lived tab would otherwise keep an old cached build
 * forever.
 */
export const PwaUpdateToast: React.FC = () => {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    immediate: true,
    onRegisteredSW(_swUrl, registration) {
      if (!registration || updateChecksInstalled) return;
      updateChecksInstalled = true;
      const check = () => {
        if (navigator.onLine) void registration.update();
      };
      check();
      window.setInterval(check, UPDATE_CHECK_MS);
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') check();
      });
    },
  });

  if (!needRefresh) return null;

  return (
    <output
      aria-live="polite"
      className="fixed bottom-24 md:bottom-6 left-1/2 -translate-x-1/2 z-[60] flex items-center gap-3 rounded-2xl glass-shell px-4 py-3 shadow-2xl text-xs"
    >
      <span className="font-semibold text-slate-900 dark:text-white">
        A new AEGIS build is available.
      </span>
      <button
        onClick={() => updateServiceWorker(true)}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-semibold cursor-pointer"
      >
        <RefreshCw className="w-3.5 h-3.5" />
        Reload
      </button>
      <button
        onClick={() => setNeedRefresh(false)}
        aria-label="Dismiss update"
        className="text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </output>
  );
};
