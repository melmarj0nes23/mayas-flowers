import { useLayoutEffect } from 'react';

let activeLockCount = 0;
let savedScrollY = 0;
let usedFixedLock = false;

function isIosTouchDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  return (
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  );
}

/**
 * Prevents background page scrolling while a drawer or modal is open
 * without triggering any visible scroll-to-top jump or smooth-scroll replay on close.
 */
export function useBodyScrollLock(locked: boolean): void {
  useLayoutEffect(() => {
    if (!locked || typeof window === 'undefined' || typeof document === 'undefined') {
      return;
    }

    const html = document.documentElement;
    const body = document.body;

    if (activeLockCount === 0) {
      savedScrollY = window.scrollY;
      usedFixedLock = isIosTouchDevice();

      html.style.overflow = 'hidden';
      html.style.overscrollBehavior = 'none';
      body.style.overflow = 'hidden';
      body.style.overscrollBehavior = 'none';

      if (usedFixedLock) {
        body.style.position = 'fixed';
        body.style.top = `-${savedScrollY}px`;
        body.style.left = '0';
        body.style.right = '0';
        body.style.width = '100%';
      }
    }
    activeLockCount += 1;

    return () => {
      activeLockCount = Math.max(0, activeLockCount - 1);
      if (activeLockCount === 0) {
        const shouldRestoreScroll = usedFixedLock;
        const restoreY = savedScrollY;
        usedFixedLock = false;

        if (shouldRestoreScroll) {
          const prevScrollBehavior = html.style.scrollBehavior;
          html.style.scrollBehavior = 'auto';

          html.style.overflow = '';
          html.style.overscrollBehavior = '';
          body.style.overflow = '';
          body.style.overscrollBehavior = '';
          body.style.position = '';
          body.style.top = '';
          body.style.left = '';
          body.style.right = '';
          body.style.width = '';

          window.scrollTo({
            top: restoreY,
            left: 0,
            behavior: 'instant' as ScrollBehavior,
          });

          requestAnimationFrame(() => {
            html.style.scrollBehavior = prevScrollBehavior;
          });
        } else {
          html.style.overflow = '';
          html.style.overscrollBehavior = '';
          body.style.overflow = '';
          body.style.overscrollBehavior = '';
        }
      }
    };
  }, [locked]);
}
