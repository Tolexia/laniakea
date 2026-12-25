import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { BASINS, BASIN_ORDER, LANDMARKS } from '../cosmos/catalog.ts';
import type { FlowData } from '../cosmos/flow.ts';
import { HOME_TARGET } from './view.ts';

const vertexShader = /* glsl */ `
  attribute float aSize;
  attribute float aPhase;
  attribute float aNeighbour;
  attribute vec3 aColor;

  uniform float uTime;
  uniform float uScale;
  uniform float uAppear;
  uniform float uNeighbours;
  uniform float uOpacity;
  uniform float uMaxSize;

  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mvPosition;

    // aSize is a diameter in megaparsecs; uScale turns it into pixels at unit distance.
    float size = aSize * uScale / -mvPosition.z;
    // Capped, so galaxies stay points of light when the camera moves in.
    gl_PointSize = clamp(size, 1.6, uMaxSize);

    float twinkle = 0.78 + 0.22 * sin(uTime * (0.5 + aPhase * 1.6) + aPhase * 43.0);
    float presence = mix(1.0, uNeighbours, aNeighbour);
    // Each galaxy lights up at its own moment during the intro.
    float appear = smoothstep(aPhase * 0.7, aPhase * 0.7 + 0.3, uAppear);

    vColor = aColor;
    // Sub-pixel points keep their energy instead of popping at the size floor.
    vAlpha = uOpacity * twinkle * presence * appear * min(1.0, size / 1.6);
  }
`;

const fragmentShader = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    float d = length(gl_PointCoord - 0.5) * 2.0;
    float glow = pow(max(0.0, 1.0 - d), 3.0);
    gl_FragColor = vec4(vColor, glow * vAlpha);
    #include <colorspace_fragment>
  }
`;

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

interface PointCloud {
  positions: Float32Array;
  sizes: Float32Array;
  phases: Float32Array;
  neighbours: Float32Array;
  colors: Float32Array;
}

function buildGeometry(cloud: PointCloud): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(cloud.positions, 3));
  g.setAttribute('aSize', new THREE.BufferAttribute(cloud.sizes, 1));
  g.setAttribute('aPhase', new THREE.BufferAttribute(cloud.phases, 1));
  g.setAttribute('aNeighbour', new THREE.BufferAttribute(cloud.neighbours, 1));
  g.setAttribute('aColor', new THREE.BufferAttribute(cloud.colors, 3));
  return g;
}

const WHITE = new THREE.Color('#ffffff');
/** Galaxy tint per basin: the bright end of the flow colour, washed toward white. */
const GALAXY_TINTS = BASIN_ORDER.map((id) => new THREE.Color(BASINS[id].inner).lerp(WHITE, 0.3));

/** Galaxies riding the flow, tinted by the basin they belong to. */
function flowCloud(flow: FlowData): PointCloud {
  const { positions, sizes, phases, basins } = flow.galaxies;
  const count = sizes.length;
  const colors = new Float32Array(count * 3);
  const neighbours = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const basin = basins[i];
    GALAXY_TINTS[basin].toArray(colors, i * 3);
    neighbours[i] = basin === 0 ? 0 : 1;
  }
  return { positions, sizes, phases, neighbours, colors };
}

/** A wide soft halo on each landmark, and a far backdrop of unrelated galaxies. */
function ambientCloud(): PointCloud {
  const random = mulberry32(7);
  const backdrop = 2600;
  const count = LANDMARKS.length + backdrop;
  const positions = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const phases = new Float32Array(count);
  const neighbours = new Float32Array(count);
  const colors = new Float32Array(count * 3);
  const tint = new THREE.Color();

  LANDMARKS.forEach((landmark, i) => {
    positions.set(landmark.position, i * 3);
    sizes[i] = landmark.kind === 'home' ? 9 : 10 + landmark.richness * 22;
    phases[i] = 0.05;
    neighbours[i] = landmark.basin === 'laniakea' ? 0 : 1;
    tint.set(BASINS[landmark.basin].inner).multiplyScalar(0.5).toArray(colors, i * 3);
  });

  for (let i = LANDMARKS.length; i < count; i++) {
    const cosTheta = random() * 2 - 1;
    const sinTheta = Math.sqrt(1 - cosTheta * cosTheta);
    const phi = random() * Math.PI * 2;
    const radius = 850 + random() * 900;
    positions[i * 3] = HOME_TARGET[0] + radius * sinTheta * Math.cos(phi);
    positions[i * 3 + 1] = HOME_TARGET[1] + radius * sinTheta * Math.sin(phi);
    positions[i * 3 + 2] = HOME_TARGET[2] + radius * cosTheta;
    sizes[i] = 3 + Math.pow(random(), 3) * 9;
    phases[i] = random();
    tint.setHSL(0.58 + random() * 0.1, 0.35, 0.3 + random() * 0.25).toArray(colors, i * 3);
  }
  return { positions, sizes, phases, neighbours, colors };
}

interface GalaxiesProps {
  flow: FlowData;
  showNeighbours: boolean;
}

export function Galaxies({ flow, showNeighbours }: GalaxiesProps) {
  const galaxyMaterial = useRef<THREE.ShaderMaterial>(null);
  const ambientMaterial = useRef<THREE.ShaderMaterial>(null);
  const born = useRef<number | null>(null);

  const galaxyGeometry = useMemo(() => buildGeometry(flowCloud(flow)), [flow]);
  const ambientGeometry = useMemo(() => buildGeometry(ambientCloud()), []);
  useEffect(() => () => galaxyGeometry.dispose(), [galaxyGeometry]);
  useEffect(() => () => ambientGeometry.dispose(), [ambientGeometry]);

  const galaxyUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uScale: { value: 1 },
      uAppear: { value: 0 },
      uNeighbours: { value: 1 },
      uOpacity: { value: 0.6 },
      uMaxSize: { value: 7 },
    }),
    [],
  );
  const ambientUniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uScale: { value: 1 },
      uAppear: { value: 0 },
      uNeighbours: { value: 1 },
      uOpacity: { value: 0.5 },
      uMaxSize: { value: 220 },
    }),
    [],
  );

  useFrame(({ clock, camera, size, viewport }, delta) => {
    const now = clock.getElapsedTime();
    if (born.current === null) born.current = now;
    const age = now - born.current;
    const fov = (camera as THREE.PerspectiveCamera).fov;
    const scale = (size.height * viewport.dpr) / (2 * Math.tan(THREE.MathUtils.degToRad(fov) / 2));
    const target = showNeighbours ? 1 : 0;

    for (const ref of [galaxyMaterial, ambientMaterial]) {
      const m = ref.current;
      if (!m) continue;
      m.uniforms.uTime.value = now;
      m.uniforms.uScale.value = scale;
      const current = m.uniforms.uNeighbours.value as number;
      m.uniforms.uNeighbours.value = current + (target - current) * Math.min(1, delta * 4);
    }
    if (galaxyMaterial.current) galaxyMaterial.current.uniforms.uAppear.value = Math.min(1, age / 7);
    if (ambientMaterial.current) ambientMaterial.current.uniforms.uAppear.value = Math.min(1, age / 3);
    // The size cap is in device pixels.
    if (galaxyMaterial.current) galaxyMaterial.current.uniforms.uMaxSize.value = 6 * viewport.dpr;
  });

  return (
    <>
      <points geometry={ambientGeometry} frustumCulled={false}>
        <shaderMaterial
          ref={ambientMaterial}
          vertexShader={vertexShader}
          fragmentShader={fragmentShader}
          uniforms={ambientUniforms}
          transparent
          depthWrite={false}
          depthTest={false}
          blending={THREE.AdditiveBlending}
        />
      </points>
      <points geometry={galaxyGeometry} frustumCulled={false}>
        <shaderMaterial
          ref={galaxyMaterial}
          vertexShader={vertexShader}
          fragmentShader={fragmentShader}
          uniforms={galaxyUniforms}
          transparent
          depthWrite={false}
          depthTest={false}
          blending={THREE.AdditiveBlending}
        />
      </points>
    </>
  );
}
