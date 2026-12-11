import { useCallback, useEffect, useState } from 'react';

type FsDoc = Document & {
  webkitFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => Promise<void> | void;
  webkitFullscreenEnabled?: boolean;
};
type FsEl = HTMLElement & { webkitRequestFullscreen?: (opts?: unknown) => Promise<void> | void };

const doc = () => document as FsDoc;

export const fullscreenElement = () => doc().fullscreenElement ?? doc().webkitFullscreenElement ?? null;

/** Installed as an app (Add to Home Screen) already runs without browser bars. */
const isStandalone = () =>
  window.matchMedia?.('(display-mode: fullscreen)').matches ||
  window.matchMedia?.('(display-mode: standalone)').matches ||
  (navigator as any).standalone === true;

/**
 * Toggle fullscreen on every browser that supports it (standard + Safari/older WebView
 * prefixes). Browsers without the API (iPhone, older iPad Safari) get an explanation instead
 * of a button that silently does nothing.
 */
export async function toggleFullscreen() {
  try {
    if (fullscreenElement()) {
      if (document.exitFullscreen) await document.exitFullscreen();
      else await doc().webkitExitFullscreen?.();
      return;
    }
    const el = document.documentElement as FsEl;
    if (el.requestFullscreen) {
      await el.requestFullscreen({ navigationUI: 'hide' } as FullscreenOptions);
      return;
    }
    if (el.webkitRequestFullscreen) {
      await el.webkitRequestFullscreen();
      return;
    }
  } catch (err) {
    console.warn('Fullscreen request failed:', err);
  }
  if (!fullscreenElement() && !isStandalone()) {
    window.alert(
      'Browser di perangkat ini tidak mengizinkan mode layar penuh.\n\n' +
        'Solusi: buka menu browser lalu pilih "Add to Home Screen" / "Tambahkan ke Layar Utama", ' +
        'kemudian buka Golfinity dari ikon tersebut. Aplikasi akan tampil layar penuh.',
    );
  }
}

export function useFullscreen() {
  const [isFullscreen, setIsFullscreen] = useState(() => !!fullscreenElement());
  useEffect(() => {
    const onChange = () => setIsFullscreen(!!fullscreenElement());
    document.addEventListener('fullscreenchange', onChange);
    document.addEventListener('webkitfullscreenchange', onChange);
    return () => {
      document.removeEventListener('fullscreenchange', onChange);
      document.removeEventListener('webkitfullscreenchange', onChange);
    };
  }, []);
  const toggle = useCallback(() => {
    void toggleFullscreen();
  }, []);
  return { isFullscreen, toggleFullscreen: toggle };
}
