import React from 'react';
import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/usePWAInstall';
import { isNativeAndroidApk } from '../hooks/useAndroidApp';

interface PWAInstallButtonProps {
  compact?: boolean;
  hero?: boolean;
}

/**
 * Disabled per user request: app is packaged as a native Android APK via Capacitor rather than a PWA.
 */
export const PWAInstallButton: React.FC<PWAInstallButtonProps> = () => {
  return null;
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  // Native Android APK runs completely offline with bundled assets
  if (isOnline || isNativeAndroidApk()) return null;

  return (
    <div className="pointer-events-none fixed bottom-3 left-3 z-40 flex items-center gap-1.5 border border-amber-400/80 bg-[#141923] px-2.5 py-1 text-[11px] font-semibold text-amber-200 shadow-lg">
      <WifiOff className="h-3.5 w-3.5 text-amber-400" />
      <span>Modo Offline Ativo</span>
    </div>
  );
};
