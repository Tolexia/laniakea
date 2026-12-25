/**
 * Procedural flow field of the local universe.
 *
 * A supercluster, in the sense of Tully et al. (2014), is a basin of
 * attraction: the volume whose galaxies all flow toward the same attractor
 * once the cosmic expansion is subtracted. This module builds a velocity
 * field out of filament spines and attractors, traces streamlines through it
 * and tags each one with the attractor it ends on, so the basins emerge from
 * the flow instead of being drawn by hand.
 *
 * No DOM or three.js dependency: it runs in a worker.
 */

import { ATTRACTORS, BASIN_ORDER, LANDMARKS, SPINES } from './catalog.ts';
import type { Vec3 } from './catalog.ts';

export interface FlowOptions {
  lineCount: number;
  galaxyCount: number;
  seed: number;
}

export interface FlowData {
  /** One vertex per integration step, all streamlines back to back. */
  positions: Float32Array;
  /** Distance travelled from the start of the streamline, in Mpc. */
  arcs: Float32Array;
  /** Total length of the streamline the vertex belongs to, in Mpc. */
  lengths: Float32Array;
  /** How deep the vertex sits in a filament: 1 on a spine, falling to 0 away from any. */
  trunks: Float32Array;
  /** Per-streamline random phase in [0, 1). */
  phases: Float32Array;
  /** Index of the basin in BASIN_ORDER. */
  basins: Float32Array;
  /** Vertex pairs for gl.LINES. */
  indices: Uint32Array;
  lineCount: number;
  maxLength: number;
  galaxies: {
    positions: Float32Array;
    sizes: Float32Array;
    basins: Float32Array;
    phases: Float32Array;
  };
}

export const DEFAULT_FLOW_OPTIONS: FlowOptions = {
  lineCount: 6000,
  galaxyCount: 26000,
  seed: 20140904, // Publication date of the Laniakea paper.
};

const STEP = 1; // Mpc
const MAX_STEPS = 460;
const MIN_STEPS = 14;
const CAPTURE_RADIUS = 3;
/** Radius of a filament: inside it the flow runs along the spine, beyond it the pull fades as 1/d². */
const CORE_RADIUS = 8;
/** How strongly the flow is carried along a spine, relative to being pulled onto it. */
const ALONG_GAIN = 1.4;
/** Tangential share of an attractor's pull: the infall spirals instead of dropping straight in. */
const SWIRL = 0.8;
/** Distance to the attractor under which a spine stops carrying the flow along. */
const CARRY_FADE = 14;
/** Distance to a spine under which a streamline counts as part of the filament. */
const TRUNK_RADIUS = 5;
const ATTRACTOR_SOFTENING = 6;
const NOISE_AMPLITUDE = 0.006;

/** Seeds are drawn in an ellipsoid around the centre of Laniakea. */
const SEED_CENTER: Vec3 = [-40, 12, 0];
const SEED_RADII: Vec3 = [160, 126, 88];

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A spine flattened into typed arrays for the inner loop. */
interface CompiledSpine {
  strength: number;
  count: number;
  /** Vertex positions, xyz. */
  p: Float64Array;
  /** Smoothed unit tangents at the vertices, xyz. */
  t: Float64Array;
  /** Progress along the spine at each vertex, 0 upstream to 1 at the attractor. */
  u: Float64Array;
  /** Total length, in Mpc. */
  length: number;
}

function compileSpine(points: Vec3[], strength: number): CompiledSpine {
  const count = points.length;
  const p = new Float64Array(count * 3);
  const t = new Float64Array(count * 3);
  const u = new Float64Array(count);
  let total = 0;
  for (let i = 0; i < count; i++) {
    p.set(points[i], i * 3);
    if (i > 0) {
      total += Math.hypot(
        points[i][0] - points[i - 1][0],
        points[i][1] - points[i - 1][1],
        points[i][2] - points[i - 1][2],
      );
    }
    u[i] = total;
  }
  for (let i = 0; i < count; i++) {
    u[i] /= total;
    const a = points[Math.max(0, i - 1)];
    const b = points[Math.min(count - 1, i + 1)];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const dz = b[2] - a[2];
    const len = Math.hypot(dx, dy, dz) || 1;
    t[i * 3] = dx / len;
    t[i * 3 + 1] = dy / len;
    t[i * 3 + 2] = dz / len;
  }
  return { strength, count, p, t, u, length: total };
}

const spines = SPINES.map((spine) => compileSpine(spine.points, spine.strength));
const attractors = ATTRACTORS.map((attractor) => {
  const norm = Math.hypot(...attractor.swirlAxis);
  return {
    position: attractor.position,
    mass: attractor.mass,
    axis: attractor.swirlAxis.map((value) => value / norm) as Vec3,
    basin: BASIN_ORDER.indexOf(attractor.basin),
  };
});

const velocity = new Float64Array(3);
/** Squared distance to the nearest spine at the last sampled point. */
let nearestSpine = Infinity;

/** Unit flow direction at a point, written into `velocity`. */
function sampleFlow(px: number, py: number, pz: number): void {
  let vx = 0;
  let vy = 0;
  let vz = 0;
  nearestSpine = Infinity;

  for (let s = 0; s < spines.length; s++) {
    const spine = spines[s];
    const { p, t, u } = spine;
    let best = Infinity;
    let qx = 0;
    let qy = 0;
    let qz = 0;
    let tx = 0;
    let ty = 0;
    let tz = 0;
    let progress = 0;

    for (let i = 0; i < spine.count - 1; i++) {
      const a = i * 3;
      const b = a + 3;
      const ex = p[b] - p[a];
      const ey = p[b + 1] - p[a + 1];
      const ez = p[b + 2] - p[a + 2];
      let k = ((px - p[a]) * ex + (py - p[a + 1]) * ey + (pz - p[a + 2]) * ez) / (ex * ex + ey * ey + ez * ez);
      k = k < 0 ? 0 : k > 1 ? 1 : k;
      const cx = p[a] + ex * k;
      const cy = p[a + 1] + ey * k;
      const cz = p[a + 2] + ez * k;
      const d2 = (cx - px) * (cx - px) + (cy - py) * (cy - py) + (cz - pz) * (cz - pz);
      if (d2 < best) {
        best = d2;
        qx = cx;
        qy = cy;
        qz = cz;
        tx = t[a] + (t[b] - t[a]) * k;
        ty = t[a + 1] + (t[b + 1] - t[a + 1]) * k;
        tz = t[a + 2] + (t[b + 2] - t[a + 2]) * k;
        progress = u[i] + (u[i + 1] - u[i]) * k;
      }
    }

    // A filament pulls harder as it thickens toward its attractor. The pull is
    // short-ranged, so the nearest filament wins and the flow gathers into
    // distinct strands instead of one radial infall.
    if (best < nearestSpine) nearestSpine = best;
    const reach = best + CORE_RADIUS * CORE_RADIUS;
    const weight =
      (spine.strength * (0.35 + 0.65 * progress) * CORE_RADIUS * CORE_RADIUS) / (reach * Math.sqrt(reach));
    // The carry fades out before the attractor, otherwise the flow overshoots
    // it and settles in a false sink a few megaparsecs downstream.
    const remaining = (1 - progress) * spine.length;
    const carry = remaining < CARRY_FADE ? remaining / CARRY_FADE : 1;
    const along = weight * ALONG_GAIN * CORE_RADIUS * carry;
    vx += (qx - px) * weight + tx * along;
    vy += (qy - py) * weight + ty * along;
    vz += (qz - pz) * weight + tz * along;
  }

  for (let a = 0; a < attractors.length; a++) {
    const attractor = attractors[a];
    const dx = attractor.position[0] - px;
    const dy = attractor.position[1] - py;
    const dz = attractor.position[2] - pz;
    const weight = attractor.mass / (dx * dx + dy * dy + dz * dz + ATTRACTOR_SOFTENING * ATTRACTOR_SOFTENING);
    const swirl = weight * SWIRL;
    const axis = attractor.axis;
    vx += dx * weight + (axis[1] * dz - axis[2] * dy) * swirl;
    vy += dy * weight + (axis[2] * dx - axis[0] * dz) * swirl;
    vz += dz * weight + (axis[0] * dy - axis[1] * dx) * swirl;
  }

  // Large-scale meander so neighbouring streamlines braid instead of running parallel.
  vx += NOISE_AMPLITUDE * (Math.sin(py * 0.071 + pz * 0.043 + 1.3) + 0.6 * Math.sin(py * 0.163 - pz * 0.127));
  vy += NOISE_AMPLITUDE * (Math.sin(pz * 0.067 + px * 0.049 + 4.1) + 0.6 * Math.sin(pz * 0.151 - px * 0.139));
  vz += NOISE_AMPLITUDE * (Math.sin(px * 0.059 + py * 0.053 + 2.6) + 0.6 * Math.sin(px * 0.173 - py * 0.119));

  const len = Math.sqrt(vx * vx + vy * vy + vz * vz) || 1;
  velocity[0] = vx / len;
  velocity[1] = vy / len;
  velocity[2] = vz / len;
}

/**
 * Follow the flow from a point until an attractor captures it.
 * Returns the basin index, or -1 when the streamline never arrives.
 */
function trace(start: Vec3, path: number[], trunk: number[]): number {
  let x = start[0];
  let y = start[1];
  let z = start[2];
  path.length = 0;
  trunk.length = 0;

  for (let step = 0; step < MAX_STEPS; step++) {
    path.push(x, y, z);
    for (let a = 0; a < attractors.length; a++) {
      const target = attractors[a].position;
      const dx = target[0] - x;
      const dy = target[1] - y;
      const dz = target[2] - z;
      if (dx * dx + dy * dy + dz * dz < CAPTURE_RADIUS * CAPTURE_RADIUS) {
        path.push(target[0], target[1], target[2]);
        trunk.push(1, 1);
        return attractors[a].basin;
      }
    }
    sampleFlow(x, y, z);
    trunk.push(TRUNK_RADIUS * TRUNK_RADIUS / (nearestSpine + TRUNK_RADIUS * TRUNK_RADIUS));
    x += velocity[0] * STEP;
    y += velocity[1] * STEP;
    z += velocity[2] * STEP;
  }
  return -1;
}

/** Basin a single point drains into, or -1. */
export function basinAt(point: Vec3): number {
  return trace(point, [], []);
}

export function generateFlow(options: FlowOptions = DEFAULT_FLOW_OPTIONS): FlowData {
  const random = mulberry32(options.seed);
  const gaussian = () => {
    const a = Math.max(random(), 1e-9);
    return Math.sqrt(-2 * Math.log(a)) * Math.cos(2 * Math.PI * random());
  };

  const positions: number[] = [];
  const arcs: number[] = [];
  const lengths: number[] = [];
  const trunks: number[] = [];
  const phases: number[] = [];
  const basins: number[] = [];
  const indices: number[] = [];
  const path: number[] = [];
  const trunk: number[] = [];
  const start: Vec3 = [0, 0, 0];
  let lineCount = 0;
  let maxLength = 0;
  let attempts = 0;

  while (lineCount < options.lineCount && attempts < options.lineCount * 4) {
    attempts++;
    // Uniform in the unit ball, then stretched to the seed ellipsoid.
    const radius = Math.cbrt(random());
    const cosTheta = random() * 2 - 1;
    const sinTheta = Math.sqrt(1 - cosTheta * cosTheta);
    const phi = random() * Math.PI * 2;
    start[0] = SEED_CENTER[0] + SEED_RADII[0] * radius * sinTheta * Math.cos(phi);
    start[1] = SEED_CENTER[1] + SEED_RADII[1] * radius * sinTheta * Math.sin(phi);
    start[2] = SEED_CENTER[2] + SEED_RADII[2] * radius * cosTheta;

    const basin = trace(start, path, trunk);
    const vertexCount = path.length / 3;
    if (basin < 0 || vertexCount < MIN_STEPS) continue;

    const first = positions.length / 3;
    const phase = random();
    let arc = 0;
    for (let i = 0; i < vertexCount; i++) {
      if (i > 0) {
        arc += Math.hypot(
          path[i * 3] - path[i * 3 - 3],
          path[i * 3 + 1] - path[i * 3 - 2],
          path[i * 3 + 2] - path[i * 3 - 1],
        );
        indices.push(first + i - 1, first + i);
      }
      positions.push(path[i * 3], path[i * 3 + 1], path[i * 3 + 2]);
      arcs.push(arc);
      trunks.push(trunk[i]);
      phases.push(phase);
      basins.push(basin);
    }
    for (let i = 0; i < vertexCount; i++) lengths.push(arc);
    if (arc > maxLength) maxLength = arc;
    lineCount++;
  }

  // Galaxies: most trace the flow lines (and so crowd the filaments), the rest
  // swarm around the landmark clusters.
  const galaxyPositions: number[] = [];
  const galaxySizes: number[] = [];
  const galaxyBasins: number[] = [];
  const galaxyPhases: number[] = [];
  const vertexTotal = positions.length / 3;
  const alongFlow = Math.floor(options.galaxyCount * 0.86);

  for (let i = 0; i < alongFlow; i++) {
    const v = Math.floor(random() * vertexTotal);
    // Downstream vertices are favoured: galaxies pile up where the flow converges.
    const progress = arcs[v] / lengths[v];
    if (random() > 0.25 + 0.75 * progress) continue;
    const spread = 1.2 + 3.6 * (1 - progress);
    galaxyPositions.push(
      positions[v * 3] + gaussian() * spread,
      positions[v * 3 + 1] + gaussian() * spread,
      positions[v * 3 + 2] + gaussian() * spread,
    );
    galaxySizes.push(0.4 + Math.pow(random(), 4) * 1.5);
    galaxyBasins.push(basins[v]);
    galaxyPhases.push(random());
  }

  const richnessTotal = LANDMARKS.reduce((sum, landmark) => sum + landmark.richness, 0);
  const clustered = options.galaxyCount - alongFlow;
  for (const landmark of LANDMARKS) {
    const count = Math.round((clustered * landmark.richness) / richnessTotal);
    const basin = BASIN_ORDER.indexOf(landmark.basin);
    const spread = 2.4 + landmark.richness * 3.2;
    for (let i = 0; i < count; i++) {
      // Heavier tails than a Gaussian: a dense core with a loose halo.
      const scale = spread * (random() < 0.7 ? 1 : 2.6);
      galaxyPositions.push(
        landmark.position[0] + gaussian() * scale,
        landmark.position[1] + gaussian() * scale,
        landmark.position[2] + gaussian() * scale,
      );
      galaxySizes.push(0.45 + Math.pow(random(), 3) * 1.7);
      galaxyBasins.push(basin);
      galaxyPhases.push(random());
    }
  }

  return {
    positions: new Float32Array(positions),
    arcs: new Float32Array(arcs),
    lengths: new Float32Array(lengths),
    trunks: new Float32Array(trunks),
    phases: new Float32Array(phases),
    basins: new Float32Array(basins),
    indices: new Uint32Array(indices),
    lineCount,
    maxLength,
    galaxies: {
      positions: new Float32Array(galaxyPositions),
      sizes: new Float32Array(galaxySizes),
      basins: new Float32Array(galaxyBasins),
      phases: new Float32Array(galaxyPhases),
    },
  };
}
