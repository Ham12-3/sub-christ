import type { Look } from './rig.ts';

/** Named camera points from docs/LOCATIONS.md. `see` lists landmarks that must be on screen, with the side of the track they are on. */
export interface Shot { s: number; look?: Partial<Look>; lane?: number; phone?: Partial<Look>; wideOnly?: boolean; see: [id: string, side: 'left' | 'right' | 'ahead'][] }
export const SHOTS: Record<string, Shot> = {
  'london-bridge-depart': { s: -496, see: [['shard', 'ahead']] },
  'borough-viaduct': { s: 165, see: [['southwark-cathedral', 'right']] },
  'cannon-street-glimpse': { s: 120, look: { lift: 4, back: 6, pitch: -4, yaw: 22 }, see: [['cannon-street-towers', 'right'], ['st-pauls', 'right']] },
  'waterloo-east': { s: 1600, see: [['london-eye', 'ahead']] },
  'hungerford-shell': { s: 2230, look: { yaw: -65, pitch: -2, lift: 1.7, back: 6.4 }, wideOnly: true, see: [['shell-centre', 'left'], ['london-eye', 'left'], ['elizabeth-tower', 'left']] },
  'hungerford-west': { s: 2300, see: [['london-eye', 'left'], ['elizabeth-tower', 'left']] },
  'hungerford-east': { s: 2440, look: { yaw: 96, pitch: -3, lift: 1.7, back: 6.4 }, phone: { yaw: 118 }, see: [['st-pauls', 'right']] },
  'charing-cross-arrive': { s: 2650, see: [['charing-cross', 'ahead']] },
  'trafalgar-finish': { s: 3090, phone: { pitch: 2 }, see: [['tree', 'ahead'], ['nelsons-column', 'ahead']] },
};
