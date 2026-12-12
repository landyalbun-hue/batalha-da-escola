import { useEffect, useRef } from 'react';
import type React from 'react';

export interface GamepadMenuHandlers {
  onUp?: () => void;
  onDown?: () => void;
  onLeft?: () => void;
  onRight?: () => void;
  onConfirm?: () => void;
  onBack?: () => void;
  onRandom?: () => void;
  onPrevTab?: () => void;
  onNextTab?: () => void;
}

/**
 * Detects compact mobile phones / low-memory WebViews where avoiding extra
 * background WebGL contexts on menus prevents Android Chrome Aw, Snap OOM crashes.
 */
export function isMobileMenuViewport(): boolean {
  if (typeof window === 'undefined') return false;
  const minSide = Math.min(window.innerWidth, window.innerHeight);
  const touch = (navigator.maxTouchPoints ?? 0) > 0;
  const mem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
  return minSide < 620 || (touch && window.innerWidth < 1024) || (typeof mem === 'number' && mem <= 4);
}

/**
 * Lightweight Gamepad API navigation hook for fighting-game menus.
 * Only starts polling after a physical gamepad actually connects (`gamepadconnected`),
 * avoiding idle 60fps IPC loops on mobile/desktop without a controller.
 */
export function useGamepadMenu(enabled: boolean, handlers: GamepadMenuHandlers): void {
  const handlersRef = useRef<GamepadMenuHandlers>(handlers);
  handlersRef.current = handlers;

  useEffect(() => {
    if (!enabled || typeof window === 'undefined' || typeof navigator === 'undefined') return;
    if (typeof navigator.getGamepads !== 'function') return;

    let rafId = 0;
    let active = false;
    let lastDirTime = 0;
    let prevA = false;
    let prevB = false;
    let prevX = false;
    let prevLB = false;
    let prevRB = false;

    const hasConnectedPad = (): Gamepad | null => {
      try {
        const pads = navigator.getGamepads();
        for (let i = 0; i < pads.length; i++) {
          if (pads[i] && pads[i]!.connected) return pads[i];
        }
      } catch {
        // Ignore SecurityError inside restricted iframes
      }
      return null;
    };

    const poll = () => {
      if (!active) return;
      if (!document.hidden) {
        const pad = hasConnectedPad();
        if (!pad) {
          active = false;
          return;
        }
        const now = performance.now();
        const axX = pad.axes[0] ?? 0;
        const axY = pad.axes[1] ?? 0;
        const dUp = Boolean(pad.buttons[12]?.pressed) || axY < -0.55;
        const dDown = Boolean(pad.buttons[13]?.pressed) || axY > 0.55;
        const dLeft = Boolean(pad.buttons[14]?.pressed) || axX < -0.55;
        const dRight = Boolean(pad.buttons[15]?.pressed) || axX > 0.55;

        if ((dUp || dDown || dLeft || dRight) && now - lastDirTime >= 180) {
          lastDirTime = now;
          if (dUp) handlersRef.current.onUp?.();
          else if (dDown) handlersRef.current.onDown?.();
          else if (dLeft) handlersRef.current.onLeft?.();
          else if (dRight) handlersRef.current.onRight?.();
        }

        const btnA = Boolean(pad.buttons[0]?.pressed) || Boolean(pad.buttons[9]?.pressed);
        const btnB = Boolean(pad.buttons[1]?.pressed);
        const btnX = Boolean(pad.buttons[2]?.pressed);
        const btnLB = Boolean(pad.buttons[4]?.pressed);
        const btnRB = Boolean(pad.buttons[5]?.pressed);

        if (btnA && !prevA) handlersRef.current.onConfirm?.();
        if (btnB && !prevB) handlersRef.current.onBack?.();
        if (btnX && !prevX) handlersRef.current.onRandom?.();
        if (btnLB && !prevLB) handlersRef.current.onPrevTab?.();
        if (btnRB && !prevRB) handlersRef.current.onNextTab?.();

        prevA = btnA;
        prevB = btnB;
        prevX = btnX;
        prevLB = btnLB;
        prevRB = btnRB;
      }

      rafId = requestAnimationFrame(poll);
    };

    const startPolling = () => {
      if (active) return;
      active = true;
      rafId = requestAnimationFrame(poll);
    };

    const onConnected = () => startPolling();
    const onDisconnected = () => {
      if (!hasConnectedPad()) {
        active = false;
        cancelAnimationFrame(rafId);
      }
    };

    window.addEventListener('gamepadconnected', onConnected);
    window.addEventListener('gamepaddisconnected', onDisconnected);

    if (hasConnectedPad()) {
      startPolling();
    }

    return () => {
      active = false;
      cancelAnimationFrame(rafId);
      window.removeEventListener('gamepadconnected', onConnected);
      window.removeEventListener('gamepaddisconnected', onDisconnected);
    };
  }, [enabled]);
}

/**
 * Horizontal touch-swipe helper for mobile landscape mode switching.
 */
export function useHorizontalSwipe(
  onSwipeLeft: () => void,
  onSwipeRight: () => void,
  minDistance = 42,
): {
  onTouchStart: (e: React.TouchEvent) => void;
  onTouchEnd: (e: React.TouchEvent) => void;
} {
  const startRef = useRef<{ x: number; y: number } | null>(null);

  return {
    onTouchStart: (e: React.TouchEvent) => {
      if (e.touches.length !== 1) return;
      startRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
    },
    onTouchEnd: (e: React.TouchEvent) => {
      const start = startRef.current;
      startRef.current = null;
      if (!start || e.changedTouches.length !== 1) return;
      const dx = e.changedTouches[0].clientX - start.x;
      const dy = e.changedTouches[0].clientY - start.y;
      if (Math.abs(dx) >= minDistance && Math.abs(dx) > Math.abs(dy) * 1.35) {
        if (dx < 0) onSwipeLeft();
        else onSwipeRight();
      }
    },
  };
}
