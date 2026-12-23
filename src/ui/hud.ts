import type { Run } from '../core/run.ts';

const $ = (id: string): HTMLElement => { const e = document.getElementById(id); if (!e) throw new Error(`#${id} is missing`); return e; };

export class Hud {
  private last = '';
  constructor(on: { primary(): void; pause(): void }) { $('go').addEventListener('click', () => on.primary()); $('pause').addEventListener('click', () => on.pause()); }
  hideAll(): void { document.body.classList.add('bare'); }
  progress(text: string): void { $('note').textContent = text; }

  panel(title: string | null, note = '', button = '', safety = false): void {
    $('panel').hidden = title === null; $('pause').hidden = title !== null;
    if (title === null) { (document.activeElement as HTMLElement | null)?.blur(); return; }
    $('title').textContent = title; $('note').textContent = note; $('safety').hidden = !safety; $('keys').hidden = !safety; $('lines').hidden = !button || button === 'Carry on';
    $('go').textContent = button; $('go').hidden = !button; if (button) $('go').focus({ preventScroll: true });
  }
  update(r: Run): void {
    const power = [r.shield && 'Cracker shield', r.magnetLeft > 0 && `Magnet ${Math.ceil(r.magnetLeft)}`, r.bootsLeft > 0 && `Spring boots ${Math.ceil(r.bootsLeft)}`].filter(Boolean).join('  ');
    const text = `${r.score}|${r.bells}|${power}|${r.chased}`;
    if (text === this.last) return;
    this.last = text; $('score').textContent = r.score.toLocaleString('en-GB'); $('bells').textContent = `${r.bells} bells`; $('power').textContent = r.chased && r.status === 'running' ? 'Trolley behind you!' : power;
  }
  stats(text: string): void { const e = $('stats'); e.hidden = false; e.textContent = text; }
}
