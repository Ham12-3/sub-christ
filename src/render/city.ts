// One material for every building, bridge and platform. The style and colour of each surface come with the geometry (see tools/geo/build_stage6.py).
// Walls: photographed brick, stone or concrete, windows set back into the wall, and glass that reflects the sky with a room behind it.
import { DoubleSide, MeshPhysicalNodeMaterial, MeshStandardNodeMaterial, type Texture } from 'three/webgpu';
import { abs, attribute, cameraPosition, cross, dot, faceDirection, float, floor, fract, fwidth, max, min, mix, mx_noise_float, normalize, normalWorldGeometry, positionWorld, sin, smoothstep, texture, transformNormalToView, varying, vec2, vec3 } from 'three/tsl';
import { LAMPS } from '../world/square.ts';
import { TREE } from '../world/tree.ts';
import { AREA, HOTEL } from './streetmap.ts';
import type { Surfaces } from './surfaces.ts';

/* eslint-disable @typescript-eslint/no-explicit-any -- TSL node types do not compose through helper functions */
type N = any;
/** Even random number from three whole numbers. */
const h1 = (a: N, b: N, c: N): N => fract(sin(dot(vec3(a, b, c), vec3(12.9898, 78.233, 37.719))).mul(43758.5453));
// Conditions are plain 0 or 1 so nothing branches: texture reads inside branches are not allowed, and this is faster.
const lt = (a: N, b: N): N => float(b).sub(a).sign().max(0), gt = (a: N, b: N): N => float(a).sub(b).sign().max(0);
const or = (...c: N[]): N => c.reduce((x, y) => max(x, y)), and = (...c: N[]): N => c.reduce((x, y) => x.mul(y)), not = (c: N): N => float(1).sub(c);
const sel = (c: N, a: N, b: N): N => mix(b, a, c);
/** Soft-edged step, one pixel wide at any distance, so thin lines fade instead of shimmering. */
const aa = (x: N, edge: N, w: N): N => x.sub(edge).div(w).add(0.5).clamp(0, 1);
const inside = (x: N, a: N, b: N, w: N): N => aa(x, a, w).mul(aa(b, x, w).max(0));
const lum = (c: N): N => dot(c, vec3(0.2126, 0.7152, 0.0722));
/** A photographed surface recoloured: keeps its texture, takes the wanted colour. */
const recolour = (tex: N, mean: number, want: N, keep: number): N => mix(vec3(lum(tex)), tex, keep).div(mean).mul(want);

export function cityMaterial(s: Surfaces, lamps: { value: number }, lawnAt: [number, number], streets: Texture, country = false): MeshStandardNodeMaterial {
  const m = country ? new MeshPhysicalNodeMaterial({ side: DoubleSide }) : new MeshStandardNodeMaterial({ side: DoubleSide }), dusk = lamps as unknown as N;
  const look: N = varying(attribute('look', 'vec4')), wall: N = varying(attribute('wall', 'vec4').mul(65535 / 50));
  // The look is the same at all corners of a face, so rounding recovers it exactly.
  const raw: N = floor(look.x.mul(255).add(0.5)), style: N = raw.mod(16), seed: N = floor(raw.div(16)), paint: N = vec3(look.y, look.z, look.w).pow(2.2);
  const is = (k: number): N => lt(style.sub(k).abs(), 0.5);
  const up = vec3(0, 1, 0), n: N = normalize(normalWorldGeometry).mul(faceDirection), flat: N = gt(abs(n.y), 0.55), p: N = positionWorld;
  const T: N = normalize(cross(n, up).add(vec3(0.00001, 0, 0))), eye: N = cameraPosition.sub(p), dist: N = eye.length(), d: N = eye.negate().div(dist);
  const mapped: N = gt(wall.y, 0.01), u: N = sel(mapped, wall.x, dot(p, T)), v: N = sel(mapped, wall.z.sub(10), p.y), W: N = wall.y, H: N = wall.w;
  const pu: N = fwidth(u).max(0.0005), pv: N = fwidth(v).max(0.0005), st: N = vec2(sel(flat, p.x, u), sel(flat, p.z, v));

  // ---- wall and ground surfaces
  const brick: N = texture(s.brick_wall_09.diff, st.div(2.01)).rgb, red: N = texture(s.brick_wall_006.diff, st.div(3)).rgb, conc: N = texture(s.concrete_floor_worn_02.diff, st.div(3.1)).rgb, tar: N = texture(s.asphalt_04.diff, st.div(4.04)).rgb;
  const bn: N = texture(s.brick_wall_09.nor, st.div(2.01)).rgb.mul(2).sub(1);
  const big: N = mx_noise_float(vec3(st.mul(0.09), seed)), mid: N = mx_noise_float(vec3(st.x.mul(0.9), st.y.mul(0.13), seed.add(9))).mul(mix(float(1), float(0.35), smoothstep(40, 200, dist)));
  const stock: N = or(is(0), is(8)), isRed: N = is(1), isGlass: N = is(4), masonry: N = or(stock, isRed), solid: N = not(isGlass);
  if (country) (m as MeshPhysicalNodeMaterial).specularIntensityNode = mix(float(1), float(0.12), flat); // dry ground does not glare in low sun
  const tarry: N = or(is(5), is(9), is(10), is(12));
  // ballast beyond the running lines: the same stones as under the rails, stained brown and oily
  const stones: N = texture(s.gravel_stones.diff, st.div(1.15)).rgb, grain: N = texture(s.gravel_stones.arm, st.div(1.15)), relief: N = texture(s.gravel_stones.nor, st.div(1.15)).rgb.mul(2).sub(1).mul(is(9)).mul(smoothstep(90, 10, dist)).mul(1.7);
  let base: N = recolour(conc, 0.15, paint, 0.15);
  base = sel(stock, recolour(brick, 0.25, paint.mul(vec3(0.8, 0.82, 0.86)), 0.5), base); base = sel(isRed, recolour(red, 0.2, mix(vec3(lum(paint)), paint, 0.68).mul(vec3(0.95, 0.88, 0.84)), 0.6), base); base = sel(tarry, recolour(tar, 0.22, paint, 0.2), base); base = sel(is(9), recolour(stones, 0.075, mix(vec3(0.235, 0.165, 0.105), vec3(0.135, 0.105, 0.075), smoothstep(-0.3, 0.35, mx_noise_float(vec3(p.xz.mul(0.22), 8)).add(mx_noise_float(vec3(p.xz.mul(1.1), 3)).mul(0.4)))), 0.9).mul(grain.b.mul(1.1).add(0.4)), base); base = sel(isGlass, mix(vec3(lum(paint)), paint, 0.45).mul(mix(float(0.3), float(0.75), fract(seed.mul(0.37)))), base); base = sel(is(14), paint, base);
  // painted metal panels (seed 9) and the cast concrete platform fronts of London Bridge with a dark slot under the edge every 1.25 m (seed 10)
  const panel: N = is(15).mul(lt(seed.sub(9).abs(), 0.5)), slotted: N = is(15).mul(lt(seed.sub(10).abs(), 0.5)).mul(not(flat)), slotU: N = fract(u.div(1.25)).mul(1.25), slot: N = inside(slotU, float(0.3), float(0.92), pu).mul(inside(v, float(0.3), float(1.02), pv)).mul(slotted);
  base = mix(base, paint.mul(mx_noise_float(vec3(p.mul(0.35))).mul(0.05).add(1)), panel); base = base.mul(float(1).sub(slot.mul(mix(float(0.72), float(0.93), smoothstep(0.3, 1.02, v))))).mul(float(1).sub(aa(float(0.02), fract(u.div(2.5)).mul(2.5), pu).mul(0.4).mul(slotted)));
  // two real places on the ground: stone paving in Trafalgar Square, winter grass in Jubilee Gardens
  const square: N = is(12).mul(smoothstep(92, 84, vec2(p.x.add(262), p.z.add(2)).length())), lawn: N = country ? is(12).mul(lt(seed, 0.5)) : is(12).mul(smoothstep(92, 86, vec2(p.x.sub(lawnAt[0]), p.z.sub(lawnAt[1])).length().add(mx_noise_float(vec3(p.xz.mul(0.03), 5)).mul(12))));
  // big worn slabs in courses along the square's own axis, each a little different
  const pg: N = vec2(p.x.mul(0.967).sub(p.z.mul(0.254)), p.x.mul(0.254).add(p.z.mul(0.967))), row: N = floor(pg.y.div(0.75)), sx: N = pg.x.div(1.15).add(row.mul(0.37)), gapW: N = max(fwidth(pg.x), fwidth(pg.y)).max(0.001), seam: N = max(aa(float(0.014), fract(sx).mul(1.15), gapW), aa(float(0.014), fract(pg.y.div(0.75)).mul(0.75), gapW)).mul(float(1).sub(gapW.mul(4).clamp(0, 1)));
  const slabs: N = recolour(conc, 0.15, vec3(0.094, 0.086, 0.077), 0.12).mul(h1(floor(sx), row, float(3)).mul(0.5).add(0.72)).mul(mix(vec3(1.05, 1, 0.92), vec3(0.94, 1, 1.06), h1(floor(sx), row, float(12)))).mul(float(1).sub(seam.mul(0.72)))
    // trodden-in gum, stains that run across the joints, and a darker drain course every 9 m
    .mul(float(1).sub(smoothstep(0.055, 0.03, fract(pg.mul(0.9)).sub(vec2(h1(floor(pg.x.mul(0.9)), floor(pg.y.mul(0.9)), float(21)), h1(floor(pg.x.mul(0.9)), floor(pg.y.mul(0.9)), float(22))).mul(0.8).add(0.1)).length()).mul(0.45).mul(smoothstep(0.02, 0.006, gapW)))).mul(smoothstep(-0.75, 0.35, mx_noise_float(vec3(p.xz.mul(0.27), 31)).add(mx_noise_float(vec3(p.xz.mul(1.4), 32)).mul(0.4))).mul(0.42).add(0.66)).mul(float(1).sub(aa(float(0.11), fract(pg.y.div(9)).mul(9), gapW).mul(0.4)));
  // plazas elsewhere: big flags with darker bands every 6 m, worn paths and stains
  const plaza: N = country ? float(0) : is(12).mul(gt(normalWorldGeometry.y.mul(faceDirection), 0.9)).mul(float(1).sub(square)), band: N = max(aa(float(0.32), fract(pg.x.div(6)).mul(6), gapW), aa(float(0.32), fract(pg.y.div(6)).mul(6), gapW)), flag: N = h1(floor(pg.x.div(6)), floor(pg.y.div(6)), float(9));
  base = mix(base, recolour(conc, 0.15, vec3(0.14, 0.13, 0.118), 0.14).mul(h1(floor(sx), row, float(6)).mul(0.36).add(0.8)).mul(flag.mul(0.3).add(0.84)).mul(float(1).sub(seam.mul(0.55))).mul(float(1).sub(band.mul(0.42))).mul(mx_noise_float(vec3(p.xz.mul(0.11), 5)).mul(0.35).add(1)), plaza);
  base = mix(base, slabs, square);
  // the streets by Charing Cross: tarmac relaid in strips, worn paint, York stone pavements
  const mapUv: N = vec2(p.x.sub(AREA.x).div(AREA.w), p.z.sub(AREA.z).div(AREA.h)), edge: N = min(min(mapUv.x, float(1).sub(mapUv.x)), min(mapUv.y, float(1).sub(mapUv.y))), town: N = country ? float(0) : or(is(12), is(10)).mul(flat).mul(gt(edge, 0)).mul(gt(p.x.sub(HOTEL.x).mul(HOTEL.dx).add(p.z.sub(HOTEL.z).mul(HOTEL.dz)), -0.3)).mul(gt(p.y, 7)), plan: N = texture(streets, mapUv);
  const tarmac: N = country ? is(12).mul(gt(seed, 0.5)) : smoothstep(0.4, 0.6, plan.r).mul(town), laid: N = h1(floor(p.x.mul(0.62).add(p.z.mul(0.78)).div(9)), floor(p.z.mul(0.62).sub(p.x.mul(0.78)).div(3.3)), float(4)), scuff: N = smoothstep(-0.75, 0.25, mx_noise_float(vec3(p.xz.mul(21), 1)).add(mx_noise_float(vec3(p.xz.mul(0.7), 2)).mul(0.6))).mul(0.4).add(0.55), painted: N = country ? float(0) : smoothstep(0.3, 0.7, plan.g).mul(tarmac).mul(scuff);
  const york: N = recolour(conc, 0.15, vec3(0.135, 0.122, 0.105), 0.12).mul(h1(floor(sx), row, float(5)).mul(0.42).add(0.76)).mul(float(1).sub(seam.mul(0.62))), road: N = recolour(tar, 0.22, vec3(0.043, 0.044, 0.047), 0.15).mul(laid.mul(0.12).add(0.94)).mul(mx_noise_float(vec3(p.xz.mul(0.33), 9)).mul(0.22).add(1));
  base = mix(mix(base, york, town.mul(float(1).sub(square))), mix(road, mix(vec3(0.5, 0.49, 0.46), vec3(0.5, 0.33, 0.045), plan.b), painted), tarmac);
  base = mix(base, (country ? mix(vec3(0.05, 0.058, 0.024), vec3(0.105, 0.085, 0.05), smoothstep(-0.25, 0.45, mx_noise_float(vec3(p.xz.mul(0.31), 14)).add(mx_noise_float(vec3(p.xz.mul(4.3), 15)).mul(0.5)))) : vec3(0.05, 0.062, 0.022)).mul(mx_noise_float(vec3(p.xz.mul(1.9), 8)).mul(0.5).add(1)).mul(mx_noise_float(vec3(p.xz.mul(0.12), 2)).mul(0.5).add(1)), lawn);
  // courses: stone joints, slates, paving slabs
  const joint = (sx: number, sy: number, w: number): N => { const a = fract(u.div(sx).add(floor(v.div(sy)).mul(0.5))).mul(sx), b = fract(v.div(sy)).mul(sy); return max(aa(float(w), a, pu), aa(float(w), b, pv)).mul(float(1).sub(max(pu.div(sx), pv.div(sy)).mul(3).clamp(0, 1))); };
  base = base.mul(float(1).sub(joint(1.1, 0.42, 0.014).mul(0.42).mul(or(is(2), is(7))))).mul(float(1).sub(joint(1.5, 0.6, 0.03).mul(0.55).mul(is(13))));
  const blockY: N = floor(v.div(0.42)), block: N = h1(floor(u.div(1.1).add(blockY.mul(0.5))), blockY, seed.add(20)), mended: N = h1(floor(u.div(2.3).add(floor(v.div(1.15)).mul(0.37))), floor(v.div(1.15)), seed.add(33));
  base = base.mul(sel(and(or(is(2), is(7)), not(flat)), block.mul(0.26).add(0.86), float(1))).mul(sel(and(masonry, not(flat), gt(mended, 0.9)), mended.mul(3).sub(1.95), float(1)));
  const slateRow: N = floor(v.div(0.22)), slate: N = h1(floor(u.div(0.3).add(slateRow.mul(0.5))), slateRow, seed).mul(0.44).add(0.78).mul(float(1).sub(joint(0.3, 0.22, 0.012).mul(0.6)));
  base = base.mul(sel(is(6), slate, float(1)));
  const louvre: N = aa(float(0.05), fract(v.div(0.16)).mul(0.16), pv).mul(float(1).sub(pv.mul(9).clamp(0, 1))), sheet: N = aa(float(0.03), fract(u.div(1.2)).mul(1.2), pu).mul(float(1).sub(pu.mul(2).clamp(0, 1)));
  base = base.mul(float(1).sub(max(louvre.mul(0.6), sheet.mul(0.5)).mul(and(is(11), not(flat), mapped)).mul(country ? 0 : 1)));
  const q: N = vec2(p.x.mul(0.8).add(p.z.mul(0.6)), p.z.mul(0.8).sub(p.x.mul(0.6))), slab: N = max(aa(float(0.012), fract(q.x.div(0.75)).mul(0.75), fwidth(q.x).max(0.001)), aa(float(0.012), fract(q.y.div(0.6)).mul(0.6), fwidth(q.y).max(0.001))).mul(float(1).sub(dist.div(60).clamp(0, 1)));
  base = base.mul(float(1).sub(slab.mul(0.45).mul(and(is(10), gt(lum(paint), 0.14), not(town)))));
  // platform tarmac: rectangles relaid at different times, dark damp stains, old chewing gum
  const relaid: N = floor(q.div(vec2(5.3, 2.9)).add(vec2(h1(floor(q.y.div(2.9)), float(2), float(6)), 0))), patch: N = h1(relaid.x, relaid.y, float(12)), gum: N = q.mul(3.1), gumAt: N = fract(gum).sub(vec2(h1(floor(gum.x), floor(gum.y), float(1)), h1(floor(gum.x), floor(gum.y), float(2))).mul(0.7).add(0.15)).length(), gummy: N = smoothstep(0.1, 0.06, gumAt).mul(gt(h1(floor(gum.x), floor(gum.y), float(3)), 0.62)).mul(smoothstep(26, 9, dist));
  base = base.mul(mix(float(1), patch.mul(0.5).add(0.68).mul(float(1).sub(smoothstep(0.1, 0.55, mx_noise_float(vec3(p.xz.mul(0.7), 3))).mul(0.4))).add(gummy.mul(0.5)), is(10).mul(not(tarmac))));
  // sheds beside the line: brick foot, ribbed steel sheets, a coloured band under the roof edge, a strip of clear sheets, and in every 6 m bay a roller door, a small door, a window or nothing
  const barn: N = country ? and(is(11), not(flat), mapped, gt(H, 3.2)) : float(0), bays: N = floor(W.div(6)).max(1), bayW: N = W.div(bays), bay: N = floor(u.div(bayW)), bx: N = u.sub(bay.mul(bayW)).sub(bayW.mul(0.5)), pick: N = h1(bay, floor(W.mul(3)), seed.add(41)), tall: N = min(H.sub(1.9), float(4.4)).max(2.2), nearBy = (px: N, size: number): N => float(1).sub(px.div(size).mul(2.4).clamp(0, 1));
  const box_ = (a: number, b: N | number, c: N | number): N => inside(bx, float(-a), float(a), pu).mul(inside(v, float(b), float(c), pv)), hasDock: N = barn.mul(gt(pick, 0.66)).mul(gt(H, 4.6)), hasDoor: N = barn.mul(gt(pick, 0.5)).mul(lt(pick, 0.66)), hasGlass: N = barn.mul(lt(pick, 0.2)).mul(gt(H, 4.4));
  const dock: N = box_(1.9, 0, tall).mul(hasDock), dockEdge: N = box_(2.06, 0, tall.add(0.16)).mul(hasDock).sub(dock).max(0), wicket: N = box_(0.48, 0, 2.1).mul(hasDoor), pane_: N = box_(1.5, 2.6, 3.7).mul(hasGlass), paneBars: N = max(aa(float(0.05), fract(bx.add(1.5).div(0.75)).mul(0.75), pu), aa(float(0.05), fract(v.sub(2.6).div(0.55)).mul(0.55), pv)).mul(pane_);
  const foot: N = barn.mul(aa(float(0.9).add(seed.mul(0.09)), v, pv)), clear: N = barn.mul(inside(v, H.sub(2.3), H.sub(1.25), pv)).mul(gt(H, 6.4)).mul(gt(h1(floor(u.div(3)), seed, float(7)), 0.35)), cap_: N = barn.mul(aa(v, H.sub(0.95), pv)), pipe: N = barn.mul(inside(abs(bx), bayW.mul(0.5).sub(0.075), bayW.mul(0.5).add(0.1), pu)).mul(gt(fract(bay.mul(0.5)), 0.25));
  const rib: N = fract(u.div(0.25)), ribs: N = max(aa(float(0.3), rib, pu.mul(4)), float(0)).mul(nearBy(pu, 0.25)), slats: N = fract(v.div(0.1)), lap: N = aa(float(0.02), fract(v.add(0.7).div(3.2)).mul(3.2), pv).mul(nearBy(pv, 0.12)), rust: N = smoothstep(0.42, 0.8, mx_noise_float(vec3(u.mul(1.7), v.mul(0.13), seed.add(50))).add(mx_noise_float(vec3(u.mul(6.5), v.mul(0.5), 51)).mul(0.4))).mul(0.5), faded: N = mx_noise_float(vec3(floor(u.div(1)).mul(7.7), floor(v.add(0.7).div(3.2)).mul(3.1), seed)).mul(0.16).add(1);
  const coat_: N = mix(paint, mix(vec3(0.07, 0.12, 0.2), mix(vec3(0.06, 0.13, 0.09), vec3(0.22, 0.05, 0.04), gt(seed, 4.5)), gt(seed, 1.5)), 0.72), skin_: N = paint.mul(faded).mul(ribs.mul(0.26).oneMinus()).mul(lap.mul(0.45).oneMinus());
  let hut: N = mix(skin_, vec3(0.34, 0.37, 0.36).mul(ribs.mul(0.2).oneMinus()), clear); hut = mix(hut, coat_.mul(ribs.mul(0.12).oneMinus()), cap_); hut = mix(hut, vec3(0.13, 0.075, 0.045), rust.mul(foot.oneMinus()).mul(clear.oneMinus())); hut = mix(hut, recolour(brick, 0.25, vec3(0.19, 0.13, 0.095), 0.5), foot);
  hut = mix(hut, vec3(0.05), dockEdge); hut = mix(hut, mix(vec3(0.27, 0.28, 0.28), coat_, gt(pick, 0.84)).mul(slats.mul(0.3).mul(nearBy(pv, 0.1)).add(0.76)), dock); hut = mix(hut, vec3(0.05, 0.085, 0.11), wicket); hut = mix(hut, mix(vec3(0.03, 0.035, 0.04), vec3(0.28), paneBars), pane_); hut = mix(hut, paint.mul(0.55), pipe);
  base = mix(base, hut, barn);
  const lantern: N = barn.mul(max(hasDock, hasDoor)).mul(smoothstep(3.4, 0, vec2(bx.mul(0.8), v.sub(sel(hasDock, tall, float(2.1))).sub(0.5)).length())).mul(smoothstep(0.6, -0.1, v.sub(sel(hasDock, tall, float(2.1))).sub(0.5))).mul(dusk), bright: N = barn.mul(max(hasDock, hasDoor)).mul(inside(bx, float(-0.16), float(0.16), pu)).mul(inside(v, sel(hasDock, tall, float(2.1)).add(0.42), sel(hasDock, tall, float(2.1)).add(0.56), pv)), inside_: N = pane_.mul(paneBars.oneMinus()).mul(gt(h1(bay, seed, float(77)), 0.4)).add(clear.mul(0.35));
  // weather: soot high and low, streaks under ledges, washed and dirty patches
  const run_: N = mx_noise_float(vec3(st.x.mul(2.6), st.y.mul(0.07), seed.add(3))), grime: N = big.mul(0.26).add(mid.mul(0.26)).add(smoothstep(4, 0, v).mul(0.26)).add(smoothstep(3.4, 0, H.sub(v)).mul(0.34).mul(run_.add(0.65)).mul(smoothstep(0.5, 6, H).mul(0.75).add(0.25))).add(smoothstep(0.1, 0.7, run_).mul(0.12));
  base = base.mul(sel(flat, float(1).add(big.mul(0.25)), float(0.96).sub(grime.mul(sel(or(isGlass, is(14), is(15)), float(0.25), float(1))))).clamp(0.35, 1.25));

  // ---- windows
  // every building keeps its own habits: window shape, glazing bars, frame colour, how the stone has aged
  const own: N = seed.mul(7).add(floor(look.y.mul(255).add(0.5))).add(floor(look.w.mul(255).add(0.5)).mul(3)), b1: N = h1(own, float(1), float(2)), b2: N = h1(own, float(5), float(3)), b3: N = h1(own, float(8), float(6));
  const gothic: N = is(7), office: N = or(is(3), isGlass, and(is(2), gt(H, 22)));
  const fhT: N = sel(gothic, float(9.5), sel(isGlass, float(3.75), sel(masonry, float(3.15), float(3.5)))), bwT: N = sel(gothic, float(3.6), sel(isGlass, float(1.5), sel(masonry, float(2.35).add(seed.mul(0.05)), sel(is(3), float(1.8), float(2.6)))));
  const fh: N = H.div(floor(H.div(fhT).add(0.5)).max(1)).max(2.4), bw: N = W.div(floor(W.div(bwT).add(0.35)).max(1)).max(0.6);
  const fi: N = floor(v.div(fh)), bi: N = floor(u.div(bw)), x: N = u.sub(bi.mul(bw)), y: N = v.sub(fi.mul(fh)), shop: N = and(lt(fi, 0.5), solid, gt(H, 7), not(gothic));
  const ww: N = sel(isGlass, bw.sub(0.07), sel(shop, bw.sub(0.5), sel(is(3), bw.mul(0.8), min(bw.mul(b1.mul(0.18).add(0.42)), b2.mul(0.5).add(1.1))))), wh: N = sel(isGlass, fh.sub(0.62), sel(shop, fh.sub(0.9), sel(is(3), fh.mul(0.5), fh.mul(b2.mul(0.14).add(0.52))))), sill: N = sel(isGlass, float(0.1), sel(shop, float(0.35), sel(is(3), fh.mul(0.28), fh.mul(0.24))));
  const has: N = and(or(is(0), isRed, is(2), is(3), isGlass, gothic), not(flat), gt(W, 1.7), gt(H, 4), gt(v, 0), lt(fi, H.div(fh).sub(0.4)));
  const x0: N = bw.sub(ww).mul(0.5), x1: N = x0.add(ww), y0: N = sill, y1: N = sill.add(wh), half: N = ww.mul(0.5), arch: N = (xx: N, yy: N): N => { const q = yy.sub(y1.sub(ww)).max(0), r = ww.mul(ww).sub(q.mul(q)).max(0).sqrt().sub(half); return mix(float(1), aa(r, abs(xx.sub(x0).sub(half)), pu), gothic); }, hole: N = inside(x, x0, x1, pu).mul(inside(y, y0, y1, pv)).mul(has).mul(arch(x, y));
  // look along the ray to the glass, which is set back into the wall
  const dz: N = dot(d, n).abs().max(0.05), dx: N = dot(d, T), dy: N = d.y, deep: N = sel(isGlass, float(0.04), sel(gothic, float(0.45), sel(masonry, float(0.17), float(0.24))));
  const gx: N = x.add(dx.div(dz).mul(deep)), gy: N = y.add(dy.div(dz).mul(deep)), glass: N = inside(gx, x0, x1, pu).mul(inside(gy, y0, y1, pv)).mul(hole).mul(arch(gx, gy));
  const fr = 0.055, midX: N = x0.add(x1).mul(0.5), midY: N = sel(masonry, y0.add(y1).mul(0.5), y1.sub(wh.mul(0.24)));
  const small: N = and(solid, not(shop), not(is(3)), gt(b3, 0.45)), thin = (c: N, at: N, w: N): N => inside(c, at.sub(0.013), at.add(0.013), w), bars: N = max(max(thin(gx, mix(x0, x1, 0.27), pu), thin(gx, mix(x0, x1, 0.73), pu)), max(thin(gy, mix(y0, y1, 0.25), pv), thin(gy, mix(y0, y1, 0.75), pv))).mul(small);
  const pane: N = inside(gx, x0.add(fr), x1.sub(fr), pu).mul(inside(gy, y0.add(fr), y1.sub(fr), pv)).mul(float(1).sub(inside(gx, midX.sub(0.022), midX.add(0.022), pu).mul(solid))).mul(float(1).sub(inside(gy, midY.sub(0.022), midY.add(0.022), pv).mul(solid))).mul(float(1).sub(bars)).mul(glass);
  // the room behind: a box one bay wide (several in offices), lit or not
  const wide: N = sel(isGlass, float(4), sel(office, float(2), float(1))), ri: N = floor(bi.div(wide)), rw: N = bw.mul(wide), rx: N = u.sub(ri.mul(rw)).add(dx.div(dz).mul(deep)), key: N = floor(seed.mul(13).add(floor(look.y.mul(255).add(0.5))).add(floor(W.mul(50).add(0.5))).mod(97).add(0.5));
  const r1: N = h1(ri, fi, key), r2: N = h1(ri.add(17), fi, key), r3: N = h1(fi, key, ri.add(5)), floorOn: N = h1(fi.add(3), key, float(4)), rd: N = float(3.5).add(r3.mul(3));
  const right: N = gt(dx, 0), rising: N = gt(dy, 0), tx: N = sel(right, rw.sub(rx), rx).div(abs(dx).max(0.001)), ty: N = sel(rising, fh.sub(gy), gy).div(abs(dy).max(0.001)), tz: N = rd.div(dz), tt: N = min(tx, min(ty, tz)).max(0);
  const hx: N = rx.add(dx.mul(tt)), hy: N = gy.add(dy.mul(tt)), hz: N = dz.mul(tt), level: N = and(lt(ty, tx), lt(ty, tz)), ceil: N = and(level, rising), ground: N = and(level, not(rising));
  const strip: N = smoothstep(0.42, 0.3, abs(fract(hx.div(1.8)).sub(0.5))).mul(smoothstep(0.35, 0.25, abs(fract(hz.div(2.2)).sub(0.5))));
  const warm: N = mix(vec3(1, 0.55, 0.24), vec3(1, 0.72, 0.42), r2), cool: N = mix(vec3(1, 0.83, 0.62), vec3(0.86, 0.95, 1), r2.mul(r2)), lamp: N = sel(or(office, shop), cool, warm);
  const side: N = lt(tx, min(ty, tz)), across: N = sel(side, hz.add(20), hx).add(0.013), cx: N = floor(across.mul(1.25)), cy: N = floor(hy.mul(1.1).add(0.01)), clutter: N = h1(cx, cy, key).mul(0.4).add(0.55).mul(float(1).sub(aa(float(0.03), fract(across.mul(1.25)), float(0.05)).mul(0.35))), desk: N = smoothstep(1.05, 0.75, hy).mul(0.55);
  const room: N = sel(ceil, sel(office, strip.mul(2.4).add(0.35), float(0.55)), sel(ground, float(0.22), clutter.mul(float(1).sub(desk)).mul(0.62))).mul(smoothstep(0.9, 0.1, hz.div(rd)).mul(0.5).add(0.5));
  const share: N = mix(float(0.35), float(1), dusk).mul(sel(shop, float(0.72), sel(office, mix(float(0.1), float(0.72), floorOn.mul(floorOn)), float(0.34)))), on: N = lt(r1, share).mul(r3.mul(0.7).add(0.45));
  const drawn: N = not(or(office, shop)).mul(lt(r3, 0.45)).mul(aa(abs(gx.sub(midX)), ww.mul(r2.mul(0.35)), pu)), blind: N = and(office, gt(r2, 0.62)).mul(aa(gy, y1.sub(wh.mul(r3.mul(0.75))), pv));
  const figure: N = smoothstep(0.2, 0.12, abs(hx.div(rw).sub(r3.mul(0.6).add(0.2))).mul(rw)).mul(smoothstep(1.75, 1.6, hy)).mul(office).mul(lt(r2, 0.4)).mul(0.8);
  const step2: N = lt(fract(r1.mul(91)), 0.5).mul(0.8);
  const inner: N = mix(mix(vec3(room.mul(float(1).sub(figure))), vec3(0.31, 0.25, 0.19).mul(sin(gx.mul(38).add(r2.mul(20)).add(sin(gx.mul(11)).mul(1.4))).mul(0.32).add(0.85)).mul(smoothstep(0, 1.1, gy.sub(y0)).mul(0.5).add(0.6)).mul(mix(vec3(1), mix(vec3(1, 0.55, 0.42), vec3(0.75, 0.95, 0.8), gt(r2, 0.5)), step2)), drawn), vec3(0.42), blind).mul(lamp).mul(on);
  const far: N = max(smoothstep(0.35, 1.1, max(pu.div(bw), pv.div(fh))), smoothstep(250, 600, dist)); // a distant lit window is just its average
  const emit: N = mix(inner, lamp.mul(on).mul(0.42), far).mul(pane).mul(mix(float(0.05), float(1.45), dusk.mul(dusk).mul(0.6).add(dusk.mul(0.4))));

  // a few homes have a string of coloured lights in the window
  const strung: N = and(masonry, not(shop), lt(h1(bi, key, fi.add(31)), 0.22)), wire: N = y1.sub(0.16).sub(sin(gx.sub(x0).div(ww).mul(3.1416 * 2)).abs().mul(0.13)), beadX: N = gx.div(0.15), bead: N = smoothstep(0.034, 0.012, vec2(fract(beadX).sub(0.5).mul(0.15), gy.sub(wire)).length()), hue: N = floor(beadX).mod(4);
  const bulbs: N = mix(mix(vec3(1, 0.16, 0.08), vec3(0.15, 0.9, 0.25), gt(hue, 0.5)), mix(vec3(1, 0.68, 0.2), vec3(0.25, 0.45, 1), gt(hue, 2.5)), gt(hue, 1.5)).mul(bead).mul(strung).mul(pane).mul(smoothstep(110, 40, dist)).mul(mix(float(0.6), float(2.6), dusk));

  // and some have the tree standing in it, dark green with warm lights
  const fir: N = and(masonry, not(shop), lt(h1(bi.add(41), key, fi), 0.09)), fy: N = gy.sub(y0).div(1.35), side_: N = abs(gx.sub(midX)), jag: N = abs(fract(fy.mul(6)).sub(0.5)).mul(0.07), inFir: N = fir.mul(smoothstep(0.02, -0.02, side_.sub(float(1).sub(fy).mul(0.36).add(jag)))).mul(lt(fy, 1)).mul(pane).mul(smoothstep(140, 60, dist));
  const cell: N = vec2(gx.mul(9), gy.mul(9)), sparkle: N = smoothstep(0.3, 0.12, fract(cell).sub(0.5).length()).mul(lt(h1(floor(cell.x), floor(cell.y), key), 0.55));
  const firGlow: N = vec3(0.012, 0.03, 0.014).add(vec3(1, 0.62, 0.24).mul(sparkle).mul(1.6)).mul(mix(float(0.5), float(1.6), dusk));

  // ---- put the wall together
  const bar: N = sel(isGlass, mix(vec3(0.26, 0.265, 0.27), vec3(0.07, 0.072, 0.075), gt(seed.mod(3), 0.5)), sel(is(3), vec3(0.2), sel(gt(b2, 0.8), vec3(0.03, 0.035, 0.035), sel(gt(b2, 0.68), vec3(0.05, 0.085, 0.065), vec3(0.62, 0.6, 0.55))))), pale = vec3(0.5, 0.47, 0.41), plain: N = and(has, solid, not(shop));
  const ledge: N = inside(y, y0.sub(0.13), y0, pv).mul(inside(x, x0.sub(0.1), x1.add(0.1), pu)).mul(plain), lintel: N = inside(y, y1, y1.add(0.24), pv).mul(inside(x, x0.sub(0.12), x1.add(0.12), pu)).mul(plain).mul(masonry);
  const course: N = inside(y, float(0), float(0.16), pv).mul(and(has, is(2), gt(fi, 0.5))).mul(0.8), damp: N = inside(y, y0.sub(0.7), y0.sub(0.13), pv).mul(inside(x, x0, x1, pu)).mul(plain).mul(0.35).mul(mid.add(0.6).clamp(0, 1));
  let alb: N = base; alb = mix(alb, pale.mul(float(0.9).sub(grime)), ledge.mul(0.85)); alb = mix(alb, sel(lt(seed.mod(2), 0.5), pale, base.mul(1.2)), lintel.mul(0.7)); alb = alb.mul(course.mul(0.18).add(1)).mul(float(1).sub(damp.mul(0.5)));
  alb = mix(alb, base.mul(sel(lt(gy, y0), float(1.15), float(0.45))), hole); alb = mix(alb, bar, glass);
  alb = mix(alb, sel(isGlass, mix(paint, vec3(lum(paint)), 0.6).mul(h1(bi, fi, seed.add(8)).mul(0.34).add(0.42)), vec3(0.018, 0.022, 0.026)), pane);
  const hung: N = max(drawn, not(or(office, shop)).mul(lt(h1(bi.add(3), fi, key), 0.4)).mul(aa(gy, mix(y0, y1, r1.mul(0.7).add(0.2)), pv)).mul(0.85)), cloth: N = mix(vec3(0.3, 0.285, 0.25), vec3(0.17, 0.12, 0.1), gt(fract(r2.mul(13)), 0.75)).mul(sin(gx.mul(46).add(r2.mul(20))).mul(0.18).add(0.82));
  alb = mix(alb, cloth, pane.mul(solid).mul(hung)); alb = mix(alb, vec3(0.3, 0.3, 0.285).mul(fract(gy.mul(12)).mul(0.25).add(0.8)), pane.mul(solid).mul(blind).mul(0.85));
  // stone surrounds on the better fronts, and rain-washed streaks below the sills
  const trim: N = inside(x, x0.sub(0.16), x1.add(0.16), pu).mul(inside(y, y0, y1.add(0.18), pv)).mul(float(1).sub(hole)).mul(plain).mul(gt(b1, 0.4)).mul(or(is(2), and(masonry, gt(b3, 0.6)))); alb = mix(alb, sel(masonry, pale.mul(0.95), base.mul(1.28)), trim.mul(0.75));
  const puddle: N = smoothstep(0.0, 0.5, mx_noise_float(vec3(p.xz.mul(0.4), 4)).add(mx_noise_float(vec3(p.xz.mul(2.1), 6)).mul(0.5))).mul(float(1).sub(seam.mul(0.7).mul(not(tarmac))));
  // frost and a thin dusting of snow: patchy on roofs, caps and sills in the open, less on ballast, none on trodden or heated ground
  const patch_: N = mx_noise_float(vec3(p.xz.mul(0.55), 11)).add(mx_noise_float(vec3(p.xz.mul(3.7), 12)).mul(0.6)).add(mx_noise_float(vec3(p.xz.mul(16), 13)).mul(0.35)), open: N = gt(normalWorldGeometry.y.mul(faceDirection), 0.45).mul(smoothstep(150, 185, p.xz.length())), trodden: N = or(is(10), is(12), is(14), is(15), is(4));
  const frost: N = open.mul(not(trodden)).mul(smoothstep(-0.25, 0.75, patch_)).mul(sel(is(9), float(0.05), float(country ? 0.1 : 0.62))).max(ledge.mul(smoothstep(-0.1, 0.6, patch_)).mul(0.5));
  alb = mix(alb, vec3(0.5, 0.54, 0.6), frost); alb = alb.mul(float(1).sub(square.mul(flat).mul(puddle).mul(0.38)));
  const shaded: N = isGlass.mul(gt(h1(ri.add(3), fi, seed.add(6)), 0.5)).mul(aa(gy, y1.sub(wh.mul(h1(bi.mul(0.5).floor(), fi, seed.add(2)).mul(0.8))), pv)).mul(pane), rail_: N = isGlass.mul(inside(gy, y0.add(0.95), y0.add(1.0), pv)).mul(glass);
  alb = mix(mix(alb, vec3(0.34, 0.33, 0.31).mul(fract(gy.mul(14)).mul(0.12).add(0.9)), shaded.mul(0.62)), bar, rail_);
  const tilt: N = vec2(h1(bi, fi, seed.add(1)).sub(0.5), h1(bi.add(7), fi, seed).sub(0.5)).mul(sel(isGlass, float(0.03), float(0.05))).add(vec2(mx_noise_float(vec3(u.mul(1.1), v.mul(0.7), seed.add(60))), mx_noise_float(vec3(u.mul(0.8), v.mul(1.3), seed.add(63)))).mul(0.0045).mul(isGlass).mul(smoothstep(0.5, 0.1, pu))).mul(pane);
  const wet: N = smoothstep(0.02, 0.4, big), rough: N = sel(is(12), mix(float(0.85), h1(row, floor(sx), float(8)).mul(0.1).add(0.36).sub(puddle.mul(0.2)).add(0.12).add(seam.mul(0.3).mul(not(tarmac))), square), float(1)).mul(sel(or(is(10), is(5)), float(country ? 0.95 : 0.8).sub(wet.mul(country ? 0.2 : 0.5)), sel(or(is(11), panel), sel(panel, float(0.38), float(0.5)), sel(isGlass, float(0.35), sel(is(9), float(1), float(0.9))))));
  const damped: N = mix(rough, mix(float(0.5), float(0.3), mx_noise_float(vec3(p.xz.mul(0.16), 3)).mul(0.5).add(0.5)).sub(smoothstep(0.1, 1.2, puddle).mul(mix(float(0.1), float(0.03), square))).add(painted.mul(0.12)).add(seam.mul(0.2).mul(not(tarmac))), max(max(town, tarmac), square));
  const bumpy: N = sel(masonry, float(0.9), or(is(2), is(3), is(7)).mul(0.12)).mul(float(1).sub(max(hole, ledge))).mul(smoothstep(70, 15, dist));
  const bent: N = normalize(n.add(T.mul(bn.x.mul(bumpy).add(tilt.x).add(barn.mul(foot.oneMinus()).mul(dock.oneMinus()).mul(smoothstep(0.02, 0.1, rib).mul(smoothstep(0.3, 0.2, rib)).sub(smoothstep(0.42, 0.5, rib).mul(smoothstep(0.72, 0.62, rib)))).mul(0.4).mul(nearBy(pu, 0.25))))).add(up.mul(bn.y.mul(bumpy).add(tilt.y).add(ledge.mul(0.5)))));
  // what stands across the street, mirrored in the glass: roofs of uneven height, broken from pane to pane
  const back: N = d.sub(bent.mul(dot(d, bent).mul(2))), turn: N = back.z.atan(back.x).mul(9), over_: N = floor(turn), roofY: N = h1(over_, seed, float(91)).mul(0.17).add(0.035).add(gt(h1(floor(turn.mul(4)), seed, float(92)), 0.7).mul(0.02)), soft_: N = fwidth(back.y).max(0.004).min(0.05), over: N = smoothstep(roofY.add(soft_), roofY.sub(soft_), back.y).mul(isGlass).mul(pane).mul(shaded.mul(0.6).oneMinus());
  const fin: N = isGlass.mul(has).mul(aa(float(0.045), min(x, bw.sub(x)), pu));
  const pool: N = or(is(10), is(15)).mul(gt(seed, 0.5)).mul(not(panel)).mul(dusk); // platforms under their own lamps
  // street lamps: warm pools on the ground on a loose 26 m grid
  const gs: N = p.xz.div(26), gc: N = floor(gs), jit: N = vec2(h1(gc.x, gc.y, float(1)), h1(gc.x, gc.y, float(2))).mul(0.5).add(0.25), lampD: N = fract(gs).sub(jit).length().mul(26), street: N = max(is(12), town).mul(float(1).sub(lawn.mul(0.8))).mul(float(1).sub(square)).mul(float(1).sub(tarmac.mul(0.6))).mul(mx_noise_float(vec3(p.xz.mul(1.7), 4)).mul(0.35).add(0.9)).mul(0.5).mul(flat).mul(gt(normalWorldGeometry.y.mul(faceDirection), 0.3)).mul(float(1).div(lampD.mul(lampD).mul(0.05).add(1))).mul(dusk);
  let near: N = float(0); for (const [a, b] of LAMPS) { const e: N = p.xz.sub(vec2(a, b)); near = near.add(float(1).div(dot(e, e).mul(0.035).add(1))); }
  // rain-wet paving: follow the mirrored ray to the tree, the lamps and the floodlit gallery. Ripples and joints stretch each light into a long streak
  const film: N = square.mul(flat).mul(smoothstep(-0.35, 0.45, mx_noise_float(vec3(p.xz.mul(0.21), 14)).add(mx_noise_float(vec3(p.xz.mul(1.3), 15)).mul(0.45)))).mul(0.8).add(square.mul(flat).mul(0.2)).mul(float(1).sub(seam.mul(0.6)));
  const shake: N = mx_noise_float(vec3(p.xz.mul(3.1), 16)).mul(0.05).add(mx_noise_float(vec3(p.xz.mul(11), 17)).mul(0.03)), rayX: N = d.x.add(shake), rayZ: N = d.z.sub(shake), flatLen: N = vec2(rayX, rayZ).length().max(0.001), slope: N = d.y.negate().div(flatLen);
  /** Upright light at (lx, lz) from height a to b: how much of it the mirrored ray meets. */
  const streak = (lx: number, lz: number, a: number, b: number, w: number, blur: number): N => { const qx: N = float(lx).sub(p.x), qz: N = float(lz).sub(p.z), L: N = vec2(qx, qz).length().max(0.5), off: N = qx.mul(rayZ).sub(qz.mul(rayX)).div(flatLen).abs(), ahead: N = gt(qx.mul(rayX).add(qz.mul(rayZ)), 0), rise: N = slope.mul(L); return smoothstep(float(w).add(L.mul(0.03)), 0, off).mul(smoothstep(float(a - blur).sub(L.mul(0.05)), float(a), rise)).mul(smoothstep(float(b + blur).add(L.mul(0.05)), float(b), rise)).mul(ahead); };
  let shine: N = vec3(1, 0.66, 0.26).mul(streak(TREE.x, TREE.z, 1.5, TREE.height, 2.6, 2)).mul(0.95); for (const [a, b] of LAMPS) shine = shine.add(vec3(1, 0.72, 0.4).mul(streak(a, b, 4.4, 5.6, 0.35, 0.8)).mul(3.2));
  const gn: N = vec2(0.282, 0.959), toWall: N = float(-77.5).sub(p.z).mul(gn.y).add(float(-289).sub(p.x).mul(gn.x)), into: N = rayX.mul(gn.x).add(rayZ.mul(gn.y)), reachW: N = toWall.div(sel(gt(into.abs(), 0.01), into, float(0.01))), along: N = p.x.add(rayX.mul(reachW)).add(289).mul(gn.y).sub(p.z.add(rayZ.mul(reachW)).add(77.5).mul(gn.x)), high: N = slope.mul(reachW).mul(flatLen); // the gallery as one long glowing wall
  shine = shine.add(vec3(0.62, 0.42, 0.22).mul(gt(reachW, 0)).mul(smoothstep(66, 56, along.abs())).mul(smoothstep(1, 4, high)).mul(smoothstep(24, 17, high)).mul(mx_noise_float(vec3(along.mul(0.35), high.mul(0.12), 3)).mul(0.5).add(0.7)).mul(0.42));
  const wetGlow: N = shine.mul(film).mul(float(0.03).add(float(0.97).mul(d.y.abs().oneMinus().clamp(0, 1).pow(5)))).mul(dusk);
  const lit: N = near.mul(square).mul(flat).mul(dusk);
  m.colorNode = mix(alb.mul(over.mul(0.5).oneMinus()), mix(paint, vec3(0.3, 0.31, 0.32), 0.6), fin.mul(0.7)); const under: N = gt(normalWorldGeometry.y.mul(faceDirection), -0.7).oneMinus(); m.roughnessNode = max(mix(damped, sel(isGlass, float(0.07), float(0.1)), pane), under); m.metalnessNode = under.oneMinus().mul(mix(is(11).mul(0.35).add(panel.mul(0.3)), sel(isGlass, mix(float(0.62), float(0.25), shaded), float(0.1)), pane));
  m.normalNode = transformNormalToView(sel(flat, normalize(n.add(vec3(relief.x, 0, relief.y.negate()))), bent)); m.emissiveNode = mix(emit, firGlow, inFir).add(alb.mul(under).mul(vec3(0.15, 0.14, 0.14))).add(bulbs).add(vec3(1, 0.86, 0.66).mul(is(14)).mul(7)).add(alb.mul(vec3(1, 0.8, 0.56)).mul(pool).mul(0.22)).add(alb.mul(vec3(1, 0.62, 0.3)).mul(street).mul(1.1)).add(alb.mul(vec3(1, 0.66, 0.36)).mul(lit).mul(1.3)).add(wetGlow).add(alb.mul(vec3(1, 0.72, 0.42)).mul(lantern).mul(1.5)).add(vec3(1, 0.8, 0.55).mul(bright).mul(dusk).mul(6)).add(vec3(1, 0.86, 0.66).mul(inside_).mul(dusk).mul(0.5));
  return m;
}
