import { useCallback, useEffect, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { App as CapacitorApp } from '@capacitor/app';
import { StatusBar } from '@capacitor/status-bar';

interface WakeLockSentinelLike {
  released?: boolean;
  release: () => Promise<void>;
}

interface NavigatorWithWakeLock {
  wakeLock?: {
    request: (type: 'screen') => Promise<WakeLockSentinelLike>;
  };
}

interface ScreenOrientationWithLock {
  lock?: (orientation: 'landscape' | 'landscape-primary' | 'any') => Promise<void>;
  unlock?: () => void;
}

export const isNativeAndroidApk = (): boolean => {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
};

/**
 * Subtle tactile feedback on Android devices (no-op on unsupported browsers).
 */
export function vibrateAndroid(pattern: number | number[] = 12): void {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(pattern);
    }
  } catch {
    // Ignore vibration errors when blocked by user gesture policy
  }
}

export interface UseAndroidAppOptions {
  /** Current active screen/modal key (null = live 3D battle, 'main_menu' = root menu). */
  modalKey: string | null;
  /** Called when the user presses Android's hardware/gesture Back button while inside a sub-screen. */
  onHardwareBack: () => void;
}

/**
 * Native Android APK integration via Capacitor + browser fallbacks:
 * - Native Android StatusBar hiding & immersive fullscreen
 * - Native Capacitor hardware/gesture Back button handling across menus
 * - Screen Wake Lock so the screen stays awake during fights/tournaments
 */
export function useAndroidApp({ modalKey, onHardwareBack }: UseAndroidAppOptions) {
  const isNative = isNativeAndroidApk();

  const [isFullscreen, setIsFullscreen] = useState<boolean>(() => {
    if (isNative) return true;
    if (typeof document === 'undefined') return false;
    return Boolean(document.fullscreenElement);
  });

  const modalKeyRef = useRef<string | null>(modalKey);
  modalKeyRef.current = modalKey;

  const onHardwareBackRef = useRef(onHardwareBack);
  onHardwareBackRef.current = onHardwareBack;

  const lastPopHandledAtRef = useRef<number>(0);

  // Native Capacitor Android: hide system status bar and wire hardware Back button
  useEffect(() => {
    if (!isNative) return;

    StatusBar.hide().catch(() => {});

    let listenerHandle: { remove: () => Promise<void> } | null = null;
    CapacitorApp.addListener('backButton', () => {
      const active = modalKeyRef.current;
      vibrateAndroid(10);
      if (active && active !== 'main_menu') {
        onHardwareBackRef.current();
      } else {
        CapacitorApp.minimizeApp().catch(() => {});
      }
    })
      .then((handle) => {
        listenerHandle = handle;
      })
      .catch(() => {});

    return () => {
      listenerHandle?.remove().catch(() => {});
    };
  }, [isNative]);

  // Sync fullscreen state in web preview
  useEffect(() => {
    if (isNative) return;
    const syncFullscreen = () => {
      const doc = document as Document & { webkitFullscreenElement?: Element | null };
      setIsFullscreen(Boolean(doc.fullscreenElement || doc.webkitFullscreenElement));
    };
    document.addEventListener('fullscreenchange', syncFullscreen);
    document.addEventListener('webkitfullscreenchange', syncFullscreen);
    return () => {
      document.removeEventListener('fullscreenchange', syncFullscreen);
      document.removeEventListener('webkitfullscreenchange', syncFullscreen);
    };
  }, [isNative]);

  // Keep screen awake while the app is visible (native APK also sets FLAG_KEEP_SCREEN_ON)
  useEffect(() => {
    let sentinel: WakeLockSentinelLike | null = null;
    let cancelled = false;

    const acquireWakeLock = async () => {
      if (cancelled || document.visibilityState !== 'visible') return;
      const nav = navigator as NavigatorWithWakeLock;
      if (!nav.wakeLock?.request) return;
      try {
        sentinel = await nav.wakeLock.request('screen');
      } catch {
        // Fail silently when unavailable
      }
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        void acquireWakeLock();
      }
    };

    void acquireWakeLock();
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', handleVisibility);
      if (sentinel && !sentinel.released) {
        sentinel.release().catch(() => {});
      }
    };
  }, []);

  // Browser fallback for Back gesture when previewing outside the compiled APK
  useEffect(() => {
    if (isNative || typeof window === 'undefined') return;
    if (!modalKey || modalKey === 'main_menu') return;

    if (Date.now() - lastPopHandledAtRef.current < 120) {
      return;
    }

    try {
      const currentState = window.history.state as { nexusModal?: string } | null;
      if (currentState?.nexusModal !== modalKey) {
        window.history.pushState({ nexusModal: modalKey }, '');
      }
    } catch {
      // Ignore history restrictions in sandboxed iframes
    }
  }, [isNative, modalKey]);

  useEffect(() => {
    if (isNative) return;
    const handlePopState = () => {
      const active = modalKeyRef.current;
      if (active && active !== 'main_menu') {
        lastPopHandledAtRef.current = Date.now();
        vibrateAndroid(10);
        onHardwareBackRef.current();
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [isNative]);

  const toggleFullscreenLandscape = useCallback(async () => {
    if (isNative) return;
    vibrateAndroid(14);
    const doc = document as Document & {
      webkitFullscreenElement?: Element | null;
      webkitExitFullscreen?: () => Promise<void>;
    };
    const root = document.documentElement as HTMLElement & {
      webkitRequestFullscreen?: () => Promise<void>;
    };
    const orientation = screen.orientation as ScreenOrientationWithLock | undefined;

    try {
      if (doc.fullscreenElement || doc.webkitFullscreenElement) {
        if (doc.exitFullscreen) {
          await doc.exitFullscreen();
        } else if (doc.webkitExitFullscreen) {
          await doc.webkitExitFullscreen();
        }
        try {
          orientation?.unlock?.();
        } catch {
          // Ignore unlock errors
        }
      } else {
        if (root.requestFullscreen) {
          try {
            await root.requestFullscreen({ navigationUI: 'hide' });
          } catch {
            await root.requestFullscreen();
          }
        } else if (root.webkitRequestFullscreen) {
          await root.webkitRequestFullscreen();
        }
        try {
          await orientation?.lock?.('landscape');
        } catch {
          // Optional
        }
      }
    } catch {
      // Fullscreen may be blocked inside restricted iframes
    }
  }, [isNative]);

  return {
    isNativeAndroid: isNative,
    isFullscreen,
    toggleFullscreenLandscape,
  };
}
