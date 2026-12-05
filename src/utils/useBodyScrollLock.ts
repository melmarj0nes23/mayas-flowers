import { useEffect } from 'react';

let activeLockCount = 0;
let savedScrollY = 0;

/**
 * Prevents background page scrolling on mobile/tablet (including iOS Safari)
 * while a drawer or modal is open, supporting stacked overlays safely.
 */
export function useBodyScrollLock(locked: boolean): void {
  useEffect(() => {
    if (!locked || typeof window === 'undefined' || typeof document === 'undefined') {
      return;
    }

    const html = document.documentElement;
    const body = document.body;

    if (activeLockCount === 0) {
      savedScrollY = window.scrollY;
      html.style.overflow = 'hidden';
      html.style.overscrollBehavior = 'none';
      body.style.overflow = 'hidden';
      body.style.position = 'fixed';
      body.style.top = `-${savedScrollY}px`;
      body.style.left = '0';
      body.style.right = '0';
      body.style.width = '100%';
    }
    activeLockCount += 1;

    return () => {
      activeLockCount = Math.max(0, activeLockCount - 1);
      if (activeLockCount === 0) {
        html.style.overflow = '';
        html.style.overscrollBehavior = '';
        body.style.overflow = '';
        body.style.position = '';
        body.style.top = '';
        body.style.left = '';
        body.style.right = '';
        body.style.width = '';
        window.scrollTo(0, savedScrollY);
      }
    };
  }, [locked]);
}
