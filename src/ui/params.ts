import type { Quality } from '../render/scene.ts';

export interface Params { stage: number; t: number; seed: number | null; shot: string | null; clock: number | null; quality: Quality; webgl: boolean; god: boolean; stats: boolean; auto: boolean; motion: boolean; tone: string }
export function readParams(search: string): Params {
  const q = new URLSearchParams(search), flag = (k: string) => q.has(k) && q.get(k) !== '0', n = (k: string) => (q.has(k) && Number.isFinite(Number(q.get(k))) ? Number(q.get(k)) : null);
  const c = /^(\d{1,2}):(\d\d)$/.exec(q.get('clock') ?? ''), ql = q.get('quality');
  return {
    stage: n('stage') ?? 6, t: Math.max(0, n('t') ?? 0), seed: n('seed'), shot: q.get('shot'), clock: c ? Number(c[1]) * 60 + Number(c[2]) : null,
    quality: ql === 'low' || ql === 'medium' || ql === 'high' ? ql : 'high', webgl: q.get('backend') === 'webgl', god: flag('god'), stats: flag('stats'), auto: flag('auto'), tone: q.get('tone') ?? 'agx',
    motion: !flag('reduced') && !(typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches),
  };
}
