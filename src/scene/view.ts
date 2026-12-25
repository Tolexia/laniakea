import * as THREE from 'three';
import { BASINS, BASIN_ORDER } from '../cosmos/catalog.ts';
import type { Landmark, Vec3 } from '../cosmos/catalog.ts';

/** Point the overview orbits around: roughly the middle of the Laniakea basin. */
export const HOME_TARGET: Vec3 = [-36, 8, 0];
/** The camera starts far out and falls into the overview. */
export const INTRO_DISTANCE = 760;

/**
 * Overview distance for a viewport: far enough to hold the basin and its
 * neighbours on a landscape screen, pulled back on a portrait one.
 */
export function homeDistance(aspect: number): number {
  return Math.min(640, Math.max(300, 250 / aspect));
}
/** Looking down on the supergalactic plane, tilted toward -SGY. */
export const VIEW_DIRECTION = new THREE.Vector3(0.12, -0.58, 0.8).normalize();

export function focusDistance(landmark: Landmark): number {
  if (landmark.id === 'shapley') return 190;
  if (landmark.kind === 'supercluster') return 130;
  return 105;
}

/** Basin colours as shader uniforms, in BASIN_ORDER. */
export function basinColors(end: 'outer' | 'inner'): THREE.Color[] {
  return BASIN_ORDER.map((id) => new THREE.Color(BASINS[id][end]));
}
