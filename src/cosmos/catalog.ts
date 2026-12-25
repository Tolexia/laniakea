/**
 * Landmarks of the local universe, in supergalactic Cartesian coordinates.
 *
 * Scene units are megaparsecs: the Milky Way sits at the origin, SGX/SGY span
 * the supergalactic plane and SGZ points out of it. Cluster positions are
 * derived from their galactic coordinates and approximate distances, so they
 * are faithful to a few megaparsecs, not survey-grade.
 */

export type Vec3 = [number, number, number];

export type BasinId = 'laniakea' | 'perseus' | 'coma' | 'shapley';

export const BASIN_ORDER: BasinId[] = ['laniakea', 'perseus', 'coma', 'shapley'];

export const MPC_TO_MLY = 3.2616;

const DEG = Math.PI / 180;
// Supergalactic north pole and origin of supergalactic longitude, in galactic coordinates.
const POLE_L = 47.37 * DEG;
const POLE_B = 6.32 * DEG;

/** Galactic longitude/latitude (degrees) and distance (Mpc) to supergalactic XYZ. */
export function supergalactic(lDeg: number, bDeg: number, distance: number): Vec3 {
  const l = lDeg * DEG;
  const b = bDeg * DEG;
  const gx = Math.cos(b) * Math.cos(l);
  const gy = Math.cos(b) * Math.sin(l);
  const gz = Math.sin(b);
  const x = -Math.sin(POLE_L) * gx + Math.cos(POLE_L) * gy;
  const y =
    -Math.sin(POLE_B) * Math.cos(POLE_L) * gx -
    Math.sin(POLE_B) * Math.sin(POLE_L) * gy +
    Math.cos(POLE_B) * gz;
  const z =
    Math.cos(POLE_B) * Math.cos(POLE_L) * gx +
    Math.cos(POLE_B) * Math.sin(POLE_L) * gy +
    Math.sin(POLE_B) * gz;
  return [x * distance, y * distance, z * distance];
}

export interface Basin {
  id: BasinId;
  name: string;
  /** Colour of the faint upstream end of a flow line. */
  outer: string;
  /** Colour of the bright downstream end, near the attractor. */
  inner: string;
}

export const BASINS: Record<BasinId, Basin> = {
  laniakea: { id: 'laniakea', name: 'Laniakea', outer: '#d4380f', inner: '#ffd58a' },
  perseus: { id: 'perseus', name: 'Perseus–Pisces', outer: '#2a45d8', inner: '#9db8ff' },
  coma: { id: 'coma', name: 'Coma', outer: '#1583b8', inner: '#a6ecff' },
  shapley: { id: 'shapley', name: 'Shapley', outer: '#6a35d6', inner: '#d0b0ff' },
};

export type LandmarkKind = 'home' | 'attractor' | 'cluster' | 'supercluster';

export interface Landmark {
  id: string;
  name: string;
  kind: LandmarkKind;
  basin: BasinId;
  position: Vec3;
  /** Relative richness, used for the size of the galaxy swarm and its glow. */
  richness: number;
  /** Side of the marker the label sits on. */
  anchor: 'left' | 'right';
  /** Minor landmarks are only named once the camera has moved in. */
  minor?: boolean;
  blurb: string;
}

const VIRGO = supergalactic(283.8, 74.5, 16.5);
const FORNAX = supergalactic(236.7, -53.6, 20);
const ERIDANUS = supergalactic(213.9, -51.9, 23);
const ANTLIA = supergalactic(272.9, 19.2, 40);
const HYDRA = supergalactic(269.6, 26.5, 54);
const CENTAURUS = supergalactic(302.4, 21.6, 50);
const NORMA = supergalactic(325.3, -7.1, 68);
const PAVO = supergalactic(332.2, -23.6, 57);
const PERSEUS = supergalactic(150.6, -13.3, 72);
const ABELL_262 = supergalactic(136.6, -25.1, 65);
const COMA = supergalactic(58.1, 88.0, 99);
const LEO = supergalactic(235.1, 73.0, 92);
const SHAPLEY = supergalactic(312.0, 30.7, 195);
// Convergence point of the flow as mapped by Tully et al. (2014), in km/s over H0 = 75.
const GREAT_ATTRACTOR: Vec3 = [-62.7, 17.3, -6.7];

export const LANDMARKS: Landmark[] = [
  {
    id: 'milky-way',
    name: 'Milky Way',
    kind: 'home',
    basin: 'laniakea',
    position: [0, 0, 0],
    richness: 0.25,
    anchor: 'right',
    blurb:
      'You are here. Our galaxy and its Local Group sit on the outskirts of Laniakea, drifting past the Virgo Cluster toward the Great Attractor.',
  },
  {
    id: 'virgo',
    name: 'Virgo Cluster',
    kind: 'cluster',
    basin: 'laniakea',
    position: VIRGO,
    richness: 0.8,
    anchor: 'right',
    blurb:
      'The nearest large cluster, with well over a thousand galaxies. It was long seen as the heart of our own "Local Supercluster", now understood to be one lobe of Laniakea.',
  },
  {
    id: 'fornax',
    minor: true,
    name: 'Fornax Cluster',
    kind: 'cluster',
    basin: 'laniakea',
    position: FORNAX,
    richness: 0.45,
    anchor: 'right',
    blurb:
      'A compact, nearby cluster in the southern sky. With its neighbour Eridanus it marks the Southern Supercluster strand of Laniakea.',
  },
  {
    id: 'antlia',
    minor: true,
    name: 'Antlia Cluster',
    kind: 'cluster',
    basin: 'laniakea',
    position: ANTLIA,
    richness: 0.4,
    anchor: 'right',
    blurb:
      'A cluster dominated by two giant elliptical galaxies, lying on the way from the Local Group to Hydra and Centaurus.',
  },
  {
    id: 'hydra',
    minor: true,
    name: 'Hydra Cluster',
    kind: 'cluster',
    basin: 'laniakea',
    position: HYDRA,
    richness: 0.6,
    anchor: 'right',
    blurb:
      'Abell 1060, one half of the Hydra–Centaurus Supercluster that feeds the central valley of Laniakea.',
  },
  {
    id: 'centaurus',
    minor: true,
    name: 'Centaurus Cluster',
    kind: 'cluster',
    basin: 'laniakea',
    position: CENTAURUS,
    richness: 0.7,
    anchor: 'right',
    blurb:
      'Abell 3526, a rich cluster on the near side of the Great Attractor. The flow from the Virgo and Hydra strands merges here.',
  },
  {
    id: 'great-attractor',
    name: 'Great Attractor',
    kind: 'attractor',
    basin: 'laniakea',
    position: GREAT_ATTRACTOR,
    richness: 1,
    anchor: 'left',
    blurb:
      'The gravitational focal point of Laniakea, where its flow lines converge. It hides behind the dust of the Milky Way, in the Zone of Avoidance.',
  },
  {
    id: 'norma',
    name: 'Norma Cluster',
    kind: 'cluster',
    basin: 'laniakea',
    position: NORMA,
    richness: 0.85,
    anchor: 'left',
    blurb:
      'Abell 3627, a massive cluster close to the bottom of the Great Attractor valley, discovered late because it lies behind the plane of our galaxy.',
  },
  {
    id: 'pavo-indus',
    minor: true,
    name: 'Pavo–Indus',
    kind: 'supercluster',
    basin: 'laniakea',
    position: PAVO,
    richness: 0.55,
    anchor: 'left',
    blurb:
      'A wall of galaxies on the southern side of Laniakea that drains toward Norma and the Great Attractor.',
  },
  {
    id: 'perseus',
    name: 'Perseus–Pisces',
    kind: 'supercluster',
    basin: 'perseus',
    position: PERSEUS,
    richness: 0.9,
    anchor: 'right',
    blurb:
      'The neighbouring basin on the far side of the Milky Way. Galaxies beyond the boundary of Laniakea fall this way, toward the Perseus Cluster.',
  },
  {
    id: 'coma',
    name: 'Coma Cluster',
    kind: 'cluster',
    basin: 'coma',
    position: COMA,
    richness: 0.95,
    anchor: 'right',
    blurb:
      'Abell 1656, a dense swarm of more than a thousand galaxies anchoring the Great Wall, above the supergalactic plane of Laniakea.',
  },
  {
    id: 'shapley',
    name: 'Shapley Supercluster',
    kind: 'supercluster',
    basin: 'shapley',
    position: SHAPLEY,
    richness: 1.2,
    anchor: 'right',
    blurb:
      'The most massive concentration of galaxies in the nearby universe. Laniakea as a whole is being pulled in its direction.',
  },
];

/** Where the flow lines of each basin end. */
export const ATTRACTORS: { basin: BasinId; position: Vec3; mass: number; swirlAxis: Vec3 }[] = [
  { basin: 'laniakea', position: GREAT_ATTRACTOR, mass: 0.5, swirlAxis: [0.2, -0.3, 1] },
  { basin: 'perseus', position: PERSEUS, mass: 0.6, swirlAxis: [-0.4, 0.2, -1] },
  { basin: 'coma', position: COMA, mass: 0.75, swirlAxis: [0.5, 0.3, -1] },
  { basin: 'shapley', position: SHAPLEY, mass: 1.5, swirlAxis: [-0.2, 0.4, 1] },
];

export interface Spine {
  basin: BasinId;
  /** Pull of the filament on its surroundings, relative to the others. */
  strength: number;
  /** Polyline from the upstream end to the attractor of the basin. */
  points: Vec3[];
}

/**
 * Filament spines: the valleys the flow collects in before reaching an
 * attractor. They pass through the real clusters but their far ends are an
 * artistic guess.
 */
export const SPINES: Spine[] = [
  // Laniakea
  {
    basin: 'laniakea',
    strength: 1,
    points: [[22, 44, 6], [8, 22, 1], VIRGO, [-22, 21, -6], CENTAURUS, GREAT_ATTRACTOR],
  },
  {
    basin: 'laniakea',
    strength: 0.8,
    points: [[-18, 46, -56], HYDRA, [-40, 23, -20], CENTAURUS, GREAT_ATTRACTOR],
  },
  {
    basin: 'laniakea',
    strength: 0.9,
    points: [[26, -32, -26], ERIDANUS, FORNAX, [-25, -24, -8], [-48, -19, 2], NORMA, GREAT_ATTRACTOR],
  },
  {
    basin: 'laniakea',
    strength: 0.85,
    points: [[-28, -78, 26], [-42, -50, 18], PAVO, NORMA, GREAT_ATTRACTOR],
  },
  {
    basin: 'laniakea',
    strength: 0.8,
    points: [[-138, -28, 10], [-106, -6, 4], [-82, 8, -2], GREAT_ATTRACTOR],
  },
  {
    basin: 'laniakea',
    strength: 0.6,
    points: [[-98, 14, 72], [-82, 14, 38], [-69, 16, 12], GREAT_ATTRACTOR],
  },
  // Perseus–Pisces
  { basin: 'perseus', strength: 0.9, points: [[28, -74, 34], [46, -48, 12], ABELL_262, PERSEUS] },
  { basin: 'perseus', strength: 0.7, points: [[124, 34, -40], [96, 6, -28], PERSEUS] },
  { basin: 'perseus', strength: 0.6, points: [[58, 52, -8], [66, 16, -16], PERSEUS] },
  // Coma and the Great Wall
  { basin: 'coma', strength: 0.9, points: [[-16, 84, -62], LEO, COMA] },
  { basin: 'coma', strength: 0.7, points: [[64, 132, 42], [30, 114, 26], COMA] },
  { basin: 'coma', strength: 0.6, points: [[-44, 138, 52], [-20, 116, 30], COMA] },
  // Shapley
  { basin: 'shapley', strength: 0.9, points: [[-112, 52, -6], [-142, 80, -6], SHAPLEY] },
  { basin: 'shapley', strength: 0.7, points: [[-204, 18, 30], [-188, 66, 10], SHAPLEY] },
  { basin: 'shapley', strength: 0.7, points: [[-118, 144, -32], [-148, 120, -16], SHAPLEY] },
];
