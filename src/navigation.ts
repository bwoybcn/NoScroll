import type { Settings } from './settings';

const LINE_HEIGHT_PX = 20;

/**
 * Perform an instant jump in the scroll-mode viewer.
 */
export function jump(
  viewer: HTMLElement,
  direction: 'up' | 'down',
  size: 'small' | 'medium' | 'large',
  settings: Settings
): void {
  const viewportHeight = viewer.clientHeight;
  let percentage: number;

  switch (size) {
    case 'small':  percentage = settings.jumpSmall; break;
    case 'medium': percentage = settings.jumpMedium; break;
    case 'large':  percentage = settings.jumpLarge; break;
  }

  let distance = viewportHeight * (percentage / 100);

  // For large jumps, subtract overlap so user can re-anchor
  if (size === 'large') {
    distance -= settings.overlapLines * LINE_HEIGHT_PX;
  }

  const delta = direction === 'down' ? distance : -distance;

  viewer.scrollTo({
    top: viewer.scrollTop + delta,
    behavior: 'instant' as ScrollBehavior,
  });
}

/**
 * Jump to the very start or end of the document.
 */
export function jumpToExtreme(viewer: HTMLElement, position: 'start' | 'end'): void {
  viewer.scrollTo({
    top: position === 'start' ? 0 : viewer.scrollHeight,
    behavior: 'instant' as ScrollBehavior,
  });
}

/**
 * Calculate scroll progress as a 0-100 percentage.
 */
export function getScrollProgress(viewer: HTMLElement): number {
  const scrollable = viewer.scrollHeight - viewer.clientHeight;
  if (scrollable <= 0) return 100;
  return (viewer.scrollTop / scrollable) * 100;
}

/**
 * Determine which page is currently most visible in scroll mode.
 */
export function getCurrentPageInView(viewer: HTMLElement): number {
  const canvases = viewer.querySelectorAll('canvas');
  const viewerTop = viewer.scrollTop;
  const viewerMid = viewerTop + viewer.clientHeight / 2;

  let closestPage = 1;
  let closestDist = Infinity;

  canvases.forEach((canvas) => {
    const canvasMid = canvas.offsetTop + canvas.offsetHeight / 2;
    const dist = Math.abs(canvasMid - viewerMid);
    if (dist < closestDist) {
      closestDist = dist;
      closestPage = parseInt(canvas.dataset.pageNum ?? '1', 10);
    }
  });

  return closestPage;
}

/**
 * Scroll so the top of a given page canvas aligns with the top of the viewer.
 */
export function scrollToPage(viewer: HTMLElement, pageNum: number): void {
  const canvas = viewer.querySelector<HTMLCanvasElement>(`canvas[data-page-num="${pageNum}"]`);
  if (!canvas) return;
  viewer.scrollTo({
    top: canvas.offsetTop,
    behavior: 'instant' as ScrollBehavior,
  });
}
