import { useEffect, useState } from 'react';

let deferredPromptGlobal = null;
const listeners = new Set();

function notifyListeners() {
  for (const fn of listeners) fn();
}

function detectStandalone() {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia?.('(display-mode: standalone)')?.matches ||
    window.matchMedia?.('(display-mode: fullscreen)')?.matches ||
    window.navigator?.standalone === true
  );
}

function detectIOS() {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const isAppleTouch = /iPad|iPhone|iPod/.test(ua);
  const isIPadOS = navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
  return isAppleTouch || isIPadOS;
}

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredPromptGlobal = e;
    notifyListeners();
  });

  window.addEventListener('appinstalled', () => {
    deferredPromptGlobal = null;
    notifyListeners();
  });
}

export function usePWAInstall() {
  const [isInstalled, setIsInstalled] = useState(detectStandalone);
  const [canPromptInstall, setCanPromptInstall] = useState(() => Boolean(deferredPromptGlobal));
  const [isIOS] = useState(detectIOS);

  useEffect(() => {
    const sync = () => {
      setCanPromptInstall(Boolean(deferredPromptGlobal));
      if (detectStandalone()) setIsInstalled(true);
    };
    listeners.add(sync);
    sync();

    const mq = window.matchMedia?.('(display-mode: standalone)');
    const onChange = (ev) => {
      if (ev.matches) setIsInstalled(true);
    };
    mq?.addEventListener?.('change', onChange);

    return () => {
      listeners.delete(sync);
      mq?.removeEventListener?.('change', onChange);
    };
  }, []);

  const triggerInstall = async () => {
    if (!deferredPromptGlobal) return { outcome: 'unavailable' };
    try {
      await deferredPromptGlobal.prompt();
      const choice = await deferredPromptGlobal.userChoice;
      if (choice?.outcome === 'accepted') {
        deferredPromptGlobal = null;
        setCanPromptInstall(false);
        setIsInstalled(true);
      }
      return choice || { outcome: 'dismissed' };
    } catch {
      return { outcome: 'error' };
    }
  };

  return {
    isInstalled,
    canPromptInstall,
    isIOS,
    triggerInstall,
  };
}
