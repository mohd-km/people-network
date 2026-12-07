const interactive = [
  'input', 'textarea', 'select', 'button', 'a', 'label', 'audio', 'video', 'iframe',
  '[contenteditable]:not([contenteditable="false"])', '[role="slider"]', '[data-no-tab-swipe]',
].join(', ');
const modal = 'dialog[open], [role="dialog"][aria-modal="true"]';

function allowsSwipe(target, panel) {
  if (target.closest(interactive)) return false;
  for (let element = target; element; element = element.parentElement) {
    if (element.scrollWidth > element.clientWidth &&
        /^(auto|scroll)$/.test(getComputedStyle(element).overflowX)) return false;
    if (element === panel) break;
  }
  return !Array.from(document.querySelectorAll(modal)).some(dialog => dialog.getClientRects().length);
}

export function enableTabSwipe({ panel, tabs, active }) {
  let gesture;
  const mobile = matchMedia('(max-width: 720px), (pointer: coarse)');

  document.addEventListener('touchstart', event => {
    gesture = undefined;
    if (!mobile.matches || event.touches.length !== 1 || !(event.target instanceof Element)) return;
    const surface = event.target.closest(panel);
    if (!surface || !allowsSwipe(event.target, surface)) return;

    const { identifier, clientX, clientY } = event.touches[0];
    // Leave the screen edges to browser and OS back gestures.
    if (clientX < 24 || clientX > window.innerWidth - 24) return;
    gesture = { identifier, clientX, clientY, time: performance.now(), surface };
  }, { passive: true });

  document.addEventListener('touchcancel', () => { gesture = undefined; }, { passive: true });

  document.addEventListener('touchend', event => {
    const start = gesture;
    gesture = undefined;
    if (!start || !start.surface.isConnected || event.touches.length ||
        event.changedTouches.length !== 1 || window.getSelection()?.type === 'Range') return;

    const touch = event.changedTouches[0];
    const dx = touch.clientX - start.clientX;
    const dy = touch.clientY - start.clientY;
    if (touch.identifier !== start.identifier || performance.now() - start.time > 600 ||
        Math.abs(dx) < 65 || Math.abs(dx) < 1.6 * Math.abs(dy)) return;

    const buttons = Array.from(document.querySelectorAll(tabs));
    const index = buttons.findIndex(button => button.matches(active));
    if (index < 0) return;
    buttons[index + (dx < 0 ? 1 : -1)]?.click();
  }, { passive: true });
}
