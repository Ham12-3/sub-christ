import type { WebGPURenderer } from 'three/webgpu';

interface Compiler { createRenderPipeline(object: unknown, promises: Promise<unknown>[] | null): void }

/**
 * Between start and finish, every shader a drawing needs is compiled in the background, many at once, and whatever is not ready yet is left out of the picture.
 * Compiled the ordinary way they go one after another and hold up everything else: 32 seconds on a first visit instead of a few.
 */
export function gatherShaders(renderer: WebGPURenderer): { step(): Promise<void>; finish(progress: (done: number, all: number) => void): Promise<void> } {
  const backend = renderer.backend as unknown as Compiler, jobs: Promise<unknown>[] = [], usual = Object.hasOwn(backend, 'createRenderPipeline') ? backend.createRenderPipeline : undefined, make = backend.createRenderPipeline.bind(backend);
  let done = 0; const count = () => { done++; };
  backend.createRenderPipeline = (object, promises) => { if (promises) { make(object, promises); return; } const own: Promise<unknown>[] = []; make(object, own); for (const p of own) jobs.push(p.then(count, count)); };
  const frame = (renderer as unknown as { _nodes: { nodeFrame: { update(): void } } })._nodes.nodeFrame;
  return {
    /** On to the next drawing without waiting for the screen: three.js draws each pass once per frame, so the frame has to be moved on by hand. */
    async step() { frame.update(); await new Promise((r) => { setTimeout(r); }); },
    async finish(progress) {
      if (usual) backend.createRenderPipeline = usual; else delete (backend as Partial<Compiler>).createRenderPipeline;
      const all = Promise.all(jobs), tick = setInterval(() => progress(done, jobs.length), 100); try { await all; } finally { clearInterval(tick); } progress(done, jobs.length);
    },
  };
}
