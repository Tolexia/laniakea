import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { FlowData } from '../cosmos/flow.ts';
import { basinColors } from './view.ts';

const vertexShader = /* glsl */ `
  attribute float aArc;
  attribute float aLength;
  attribute float aTrunk;
  attribute float aPhase;
  attribute float aBasin;

  uniform vec3 uOuter[4];
  uniform vec3 uInner[4];
  uniform float uTime;
  uniform float uReveal;
  uniform float uNeighbours;

  varying vec3 vColor;
  varying float vAlpha;

  const float PULSE_PERIOD = 76.0; // Mpc between two pulses on a line
  const float PULSE_SPEED = 7.0;   // Mpc per second

  void main() {
    int basin = int(aBasin + 0.5);
    float progress = aArc / aLength;
    // Only what has joined a filament burns hot: the loose infall stays dim,
    // so the strands read against it.
    float heat = progress * progress * (0.22 + 0.78 * aTrunk);

    // Faint where the line starts, glowing where the flow converges.
    float body = smoothstep(0.0, 0.2, progress) * (0.14 + 0.86 * heat);

    // A pulse of light drifting downstream, its tail trailing upstream.
    float wave = fract((aArc - uTime * PULSE_SPEED) / PULSE_PERIOD + aPhase);
    float pulse = pow(wave, 12.0) * (0.2 + 0.8 * progress) * (0.45 + 0.55 * aTrunk);

    // The lines draw themselves from their source, led by a bright tip.
    float behind = uReveal - aArc;
    float drawn = smoothstep(0.0, 5.0, behind);
    float tip = exp(-max(behind, 0.0) / 7.0) * step(0.0, behind);

    float presence = basin == 0 ? 1.0 : 0.62 * uNeighbours;

    vColor = mix(uOuter[basin], uInner[basin], clamp(heat + pulse * 0.6 + tip * 0.5, 0.0, 1.0));
    vAlpha = (body * 0.15 + pulse * 0.3 + tip * 0.45) * drawn * presence;

    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const fragmentShader = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    gl_FragColor = vec4(vColor, vAlpha);
    #include <colorspace_fragment>
  }
`;

interface FlowLinesProps {
  flow: FlowData;
  showNeighbours: boolean;
}

export function FlowLines({ flow, showNeighbours }: FlowLinesProps) {
  const material = useRef<THREE.ShaderMaterial>(null);
  const born = useRef<number | null>(null);

  const geometry = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(flow.positions, 3));
    g.setAttribute('aArc', new THREE.BufferAttribute(flow.arcs, 1));
    g.setAttribute('aLength', new THREE.BufferAttribute(flow.lengths, 1));
    g.setAttribute('aTrunk', new THREE.BufferAttribute(flow.trunks, 1));
    g.setAttribute('aPhase', new THREE.BufferAttribute(flow.phases, 1));
    g.setAttribute('aBasin', new THREE.BufferAttribute(flow.basins, 1));
    g.setIndex(new THREE.BufferAttribute(flow.indices, 1));
    return g;
  }, [flow]);

  useEffect(() => () => geometry.dispose(), [geometry]);

  const uniforms = useMemo(
    () => ({
      uOuter: { value: basinColors('outer') },
      uInner: { value: basinColors('inner') },
      uTime: { value: 0 },
      uReveal: { value: 0 },
      uNeighbours: { value: 1 },
    }),
    [],
  );

  useFrame(({ clock }, delta) => {
    const m = material.current;
    if (!m) return;
    const now = clock.getElapsedTime();
    if (born.current === null) born.current = now;
    const age = now - born.current;
    m.uniforms.uTime.value = now;
    // Ease-out: the tips rush out then settle onto the attractors.
    const t = Math.min(1, age / 7);
    m.uniforms.uReveal.value = (1 - Math.pow(1 - t, 2.2)) * (flow.maxLength + 30);
    const target = showNeighbours ? 1 : 0;
    const current = m.uniforms.uNeighbours.value as number;
    m.uniforms.uNeighbours.value = current + (target - current) * Math.min(1, delta * 4);
  });

  return (
    <lineSegments geometry={geometry} frustumCulled={false}>
      <shaderMaterial
        ref={material}
        vertexShader={vertexShader}
        fragmentShader={fragmentShader}
        uniforms={uniforms}
        transparent
        depthWrite={false}
        depthTest={false}
        blending={THREE.AdditiveBlending}
      />
    </lineSegments>
  );
}
