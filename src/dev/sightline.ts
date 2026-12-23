// Measures what a shot really shows: casts rays at points up each landmark and reports how many arrive unblocked.
import { Raycaster, Vector2, Vector3, type Mesh, type PerspectiveCamera, type Scene } from 'three/webgpu';
import type { Rig } from '../camera/rig.ts';
import { SHOTS } from '../camera/shots.ts';
import type { StageData } from '../world/data.ts';
import { TREE } from '../world/tree.ts';
import { angleTo, type Track } from '../world/track.ts';

/** Cannon Street's river towers are parts of a bigger building in OSM, so their position is given here (Phase 0, tools/geo/cannon_street.py). */
const EXTRA: Record<string, { x: number; z: number; base: number; height: number; r: number }> = { 'cannon-street-towers': { x: 2280, z: -221, base: 6, height: 44, r: 4 }, tree: { ...TREE, base: 9.3, r: 2 } };
const RADIUS: Record<string, number> = { shard: 12, 'london-eye': 45, 'elizabeth-tower': 5, 'shell-centre': 16, 'charing-cross': 38, 'southwark-cathedral': 8, 'st-pauls': 14, 'nelsons-column': 1 };

export function sightline(name: string, see = SHOTS[name]?.see ?? []): { ok: boolean; text: string; clear: number }[] {
  const g = (window as unknown as { __GAME__: { rig: Rig; track: Track; data: StageData; scene: Scene; run: { s: number } } }).__GAME__, cam: PerspectiveCamera = g.rig.camera;
  cam.updateMatrixWorld();
  const meshes: Mesh[] = []; g.scene.traverse((o) => { const m = o as Mesh; if (m.isMesh && m.visible && !/^(thames)$/.test(m.name)) meshes.push(m); });
  const ray = new Raycaster(), eye = cam.position, here = g.track.at(g.run.s);
  return see.map(([id, side]) => {
    const l = EXTRA[id] ?? { ...g.data.landmarks[id]!, r: RADIUS[id] ?? 6 }, a = angleTo(here, l.x, l.z), right = new Vector3(Math.cos(Math.atan2(l.x - eye.x, -(l.z - eye.z))), 0, Math.sin(Math.atan2(l.x - eye.x, -(l.z - eye.z))));
    let clear = 0, onScreen = 0, total = 0;
    for (let i = 0; i < 24; i++) for (const k of [-1, -0.5, 0, 0.5, 1]) {
      const p = new Vector3(l.x, l.base + ((i + 0.5) / 24) * l.height, l.z).addScaledVector(right, k * l.r), v = p.clone().project(cam); total++;
      if (Math.abs(v.x) > 1 || Math.abs(v.y) > 1 || v.z > 1) continue;
      onScreen++;
      ray.setFromCamera(new Vector2(v.x, v.y), cam); ray.far = p.distanceTo(eye) - l.r * 1.6 - 6;
      if (!ray.intersectObjects(meshes, false).length) clear++;
    }
    const where = side === 'ahead' ? Math.abs(a) < 45 : side === 'left' ? a < -5 : a > 5;
    return { ok: where && clear / total > 0.08, clear: clear / total, text: `${id}: ${a.toFixed(0)} degrees (${side}), ${Math.round((onScreen / total) * 100)}% on screen, ${Math.round((clear / total) * 100)}% unblocked` };
  });
}
