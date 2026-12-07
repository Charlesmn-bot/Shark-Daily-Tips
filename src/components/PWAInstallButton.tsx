import { useState } from 'react';
import { MonitorDown, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export function PWAInstallButton() {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  async function handleClick() {
    if (isInstallable) {
      const ok = await install();
      if (ok) return;
    }
    setShowGuide(true);
  }

  return (
    <>
      <button
        type="button"
        onClick={() => void handleClick()}
        className="inline-flex items-center gap-1.5 rounded-lg border border-blue-400/50 bg-[#172B66] px-3 py-2 text-xs font-semibold text-white transition-colors hover:border-green-400 hover:bg-[#1E3A8A] whitespace-nowrap shrink-0"
      >
        <MonitorDown className="h-3.5 w-3.5 text-green-300" aria-hidden="true" />
        <span>{isInstallable ? 'Install App' : 'Download App'}</span>
      </button>

      {showGuide && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-install-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-md rounded-xl border border-blue-200 bg-white p-6 text-slate-900 shadow-xl">
            <div className="flex items-start justify-between gap-4">
              <h3
                id="pwa-install-title"
                className="font-display text-lg font-bold text-slate-900"
              >
                Install Shark&apos;s Daily Slips Locally
              </h3>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Close install instructions"
                className="rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {isIOS ? (
              <div className="mt-3 space-y-2 text-sm text-slate-700">
                <p>1. Tap the <strong>Share</strong> icon in the Safari toolbar.</p>
                <p>2. Scroll down and tap <strong>Add to Home Screen</strong>.</p>
                <p>3. Launch <strong>SharkDesk</strong> offline anytime from your home screen.</p>
              </div>
            ) : (
              <div className="mt-3 space-y-2 text-sm text-slate-700">
                <p>
                  1. Open this app directly in its own browser tab (Chrome, Edge, or Brave).
                </p>
                <p>
                  2. Click the <strong>Install SharkDesk</strong> icon in the browser address bar or choose <strong>Browser Menu → Save and Share → Install page as app</strong>.
                </p>
                <p className="text-xs text-slate-600">
                  Once installed, all slips, favorites, blacklist entries, and daily ledgers are stored locally on your machine and work offline-first.
                </p>
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-5 w-full rounded-lg bg-green-700 py-2 text-xs font-semibold text-white transition-colors hover:bg-green-600"
            >
              Got It
            </button>
          </div>
        </div>
      )}
    </>
  );
}
