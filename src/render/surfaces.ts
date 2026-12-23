// The nine photographed surfaces, shared by everything in the game. `size` is the real width of one repeat in metres.
import { LinearFilter, LinearMipmapLinearFilter, NoColorSpace, RepeatWrapping, SRGBColorSpace, Texture, TextureLoader } from 'three/webgpu';

export const SURFACES = { brick_wall_09: 2.01, brick_wall_006: 3, gravel_stones: 2, gravel_floor_03: 2.5, weathered_planks: 2, concrete_floor_worn_02: 2, rusty_metal_04: 2, asphalt_04: 4.04, precast_stone_paving: 2.24 } as const;
export type SurfaceId = keyof typeof SURFACES;
/** diff = colour, nor = normal (OpenGL), arm = occlusion, roughness, height. */
export interface Surface { diff: Texture; nor: Texture; arm: Texture; size: number }
export type Surfaces = Record<SurfaceId, Surface>;

export async function loadSurfaces(base = 'textures/', anisotropy = 8): Promise<Surfaces> {
  const loader = new TextureLoader(), out = {} as Surfaces;
  const get = async (url: string, srgb: boolean) => {
    const t = await loader.loadAsync(base + url); t.wrapS = t.wrapT = RepeatWrapping; t.colorSpace = srgb ? SRGBColorSpace : NoColorSpace;
    t.anisotropy = anisotropy; t.minFilter = LinearMipmapLinearFilter; t.magFilter = LinearFilter; return t;
  };
  await Promise.all((Object.keys(SURFACES) as SurfaceId[]).map(async (id) => {
    const [diff, nor, arm] = await Promise.all([get(`${id}/diff.webp`, true), get(`${id}/nor.webp`, false), get(`${id}/arm.webp`, false)]); out[id] = { diff, nor, arm, size: SURFACES[id] };
  }));
  return out;
}
