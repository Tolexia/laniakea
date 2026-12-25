import { useEffect, useRef } from 'react';
import type { ComponentRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { Bloom, EffectComposer, Noise, ToneMapping, Vignette } from '@react-three/postprocessing';
import { ToneMappingMode } from 'postprocessing';
import * as THREE from 'three';
import type { Landmark } from '../cosmos/catalog.ts';
import type { FlowData } from '../cosmos/flow.ts';
import { FlowLines } from './FlowLines.tsx';
import { Galaxies } from './Galaxies.tsx';
import { Landmarks } from './Landmarks.tsx';
import { HOME_TARGET, INTRO_DISTANCE, VIEW_DIRECTION, focusDistance, homeDistance } from './view.ts';

const INITIAL_POSITION = new THREE.Vector3(...HOME_TARGET).addScaledVector(VIEW_DIRECTION, INTRO_DISTANCE);

interface Flight {
  fromTarget: THREE.Vector3;
  toTarget: THREE.Vector3;
  fromDistance: number;
  toDistance: number;
  duration: number;
  progress: number;
}

interface CameraRigProps {
  focus: Landmark | null;
  rotating: boolean;
}

/**
 * Orbit controls plus eased flights: toward the overview on load, toward a
 * landmark when one is selected. Only the orbit centre and the distance are
 * animated, so the visitor keeps control of the viewing angle mid-flight.
 */
function CameraRig({ focus, rotating }: CameraRigProps) {
  const controls = useRef<ComponentRef<typeof OrbitControls>>(null);
  const flight = useRef<Flight | null>(null);
  const firstFlight = useRef(true);
  const direction = useRef(new THREE.Vector3());
  const overviewDistance = useThree((state) => homeDistance(state.size.width / state.size.height));

  useEffect(() => {
    const c = controls.current;
    if (!c) return;
    const toTarget = new THREE.Vector3(...(focus ? focus.position : HOME_TARGET));
    flight.current = {
      fromTarget: c.target.clone(),
      toTarget,
      fromDistance: c.object.position.distanceTo(c.target),
      toDistance: focus ? focusDistance(focus) : overviewDistance,
      duration: firstFlight.current ? 6 : 1.8,
      progress: 0,
    };
    firstFlight.current = false;
  }, [focus, overviewDistance]);

  useFrame((_, delta) => {
    const c = controls.current;
    const f = flight.current;
    if (!c || !f) return;
    f.progress = Math.min(1, f.progress + delta / f.duration);
    const eased = 1 - Math.pow(1 - f.progress, 3);
    direction.current.subVectors(c.object.position, c.target).normalize();
    c.target.lerpVectors(f.fromTarget, f.toTarget, eased);
    const distance = THREE.MathUtils.lerp(f.fromDistance, f.toDistance, eased);
    c.object.position.copy(c.target).addScaledVector(direction.current, distance);
    c.update();
    if (f.progress >= 1) flight.current = null;
  });

  return (
    <OrbitControls
      ref={controls}
      target={HOME_TARGET}
      enablePan={false}
      enableDamping
      dampingFactor={0.06}
      minDistance={30}
      maxDistance={780}
      autoRotate={rotating}
      autoRotateSpeed={0.28}
      onStart={() => {
        // A zoom or drag takes over from a flight in progress.
        flight.current = null;
      }}
    />
  );
}

/**
 * On wide screens the title block owns the left edge: slide the picture a
 * little to the right so the basin is centred in what is left.
 */
function Framing({ centred }: { centred: boolean }) {
  // Share of the width the picture is slid by; eased so hiding the interface recentres smoothly.
  const shift = useRef(0);
  const applied = useRef(-1);

  useFrame(({ camera, size }, delta) => {
    const target = !centred && size.width >= 1100 ? 0.06 : 0;
    shift.current += (target - shift.current) * Math.min(1, delta * 5);
    if (Math.abs(target - shift.current) < 0.0005) shift.current = target;
    // Reapply on resize too: the offset is expressed in pixels.
    const key = shift.current + size.width * 7 + size.height * 13;
    if (key === applied.current) return;
    applied.current = key;
    const perspective = camera as THREE.PerspectiveCamera;
    if (shift.current === 0) perspective.clearViewOffset();
    else perspective.setViewOffset(size.width, size.height, -size.width * shift.current, 0, size.width, size.height);
  });

  return null;
}

interface ExperienceProps {
  flow: FlowData | null;
  focus: Landmark | null;
  rotating: boolean;
  showLabels: boolean;
  showNeighbours: boolean;
  interfaceHidden: boolean;
  onSelect: (id: string) => void;
}

export function Experience({
  flow,
  focus,
  rotating,
  showLabels,
  showNeighbours,
  interfaceHidden,
  onSelect,
}: ExperienceProps) {
  return (
    <Canvas
      flat
      dpr={[1, 1.75]}
      gl={{ antialias: false, alpha: false, powerPreference: 'high-performance' }}
      camera={{ position: INITIAL_POSITION, up: [0, 0, 1], fov: 42, near: 1, far: 5000 }}
    >
      <color attach="background" args={['#03030a']} />
      <Framing centred={interfaceHidden} />
      <CameraRig focus={focus} rotating={rotating} />

      {flow && (
        <>
          <Galaxies flow={flow} showNeighbours={showNeighbours} />
          <FlowLines flow={flow} showNeighbours={showNeighbours} />
          {showLabels && (
            <Landmarks selectedId={focus?.id ?? null} showNeighbours={showNeighbours} onSelect={onSelect} />
          )}
        </>
      )}

      <EffectComposer multisampling={4}>
        <Bloom mipmapBlur intensity={0.55} luminanceThreshold={0.35} luminanceSmoothing={0.4} radius={0.7} />
        <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
        <Noise opacity={0.025} />
        <Vignette eskil={false} offset={0.18} darkness={0.85} />
      </EffectComposer>
    </Canvas>
  );
}
