import type { Action } from '../core/course.ts';

const KEYS: Record<string, Action> = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'jump', KeyW: 'jump', Space: 'jump', ArrowDown: 'slide', KeyS: 'slide' };
const SWIPE = 24; // CSS pixels: a swipe counts as soon as it is this long, without waiting for the finger to lift

export function listen(target: HTMLElement, on: { action(a: Action): void; pause(): void; confirm(): boolean }): void {
  addEventListener('keydown', (e) => {
    if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.code === 'Escape' || e.code === 'KeyP') { on.pause(); return; }
    if ((e.code === 'Enter' || e.code === 'Space') && on.confirm()) { e.preventDefault(); return; }
    const a = KEYS[e.code]; if (a) { e.preventDefault(); on.action(a); }
  });
  let x = 0, y = 0, id = -1;
  target.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse' && e.button) return; id = e.pointerId; x = e.clientX; y = e.clientY; });
  target.addEventListener('pointermove', (e) => {
    if (e.pointerId !== id) return;
    const dx = e.clientX - x, dy = e.clientY - y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE) return;
    on.action(Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'jump' : 'slide');
    x = e.clientX; y = e.clientY; id = -1; // one swipe, one move
  });
  addEventListener('pointerup', () => { id = -1; }); addEventListener('pointercancel', () => { id = -1; });
}
