import { useRef, useState } from 'react';
import { Html } from '@react-three/drei';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { LANDMARKS } from '../cosmos/catalog.ts';

/** Minor landmarks get their name once the camera is this close, in Mpc. */
const MINOR_LABEL_RANGE = 200;

const MINOR = LANDMARKS.filter((landmark) => landmark.minor).map((landmark) => ({
  id: landmark.id,
  position: new THREE.Vector3(...landmark.position),
}));

interface LandmarksProps {
  selectedId: string | null;
  showNeighbours: boolean;
  onSelect: (id: string) => void;
}

/** DOM labels pinned to the landmark positions; clicking one focuses the camera on it. */
export function Landmarks({ selectedId, showNeighbours, onSelect }: LandmarksProps) {
  // Ids of the minor landmarks currently in range, joined: a string only changes when the set does.
  const [inRange, setInRange] = useState('');
  const lastInRange = useRef('');

  useFrame(({ camera }) => {
    const next = MINOR.filter((minor) => camera.position.distanceTo(minor.position) < MINOR_LABEL_RANGE)
      .map((minor) => minor.id)
      .join(' ');
    if (next !== lastInRange.current) {
      lastInRange.current = next;
      setInRange(next);
    }
  });

  const named = inRange.split(' ');
  const visible = LANDMARKS.filter(
    (landmark) =>
      (showNeighbours || landmark.basin === 'laniakea') &&
      (!landmark.minor || landmark.id === selectedId || named.includes(landmark.id)),
  );

  return (
    <>
      {visible.map((landmark) => (
        <Html key={landmark.id} position={landmark.position} zIndexRange={[20, 0]}>
          <button
            type="button"
            className={[
              'landmark',
              `landmark--${landmark.kind}`,
              `landmark--${landmark.anchor}`,
              landmark.basin === 'laniakea' ? '' : 'landmark--neighbour',
              landmark.minor ? 'landmark--minor' : '',
              landmark.id === selectedId ? 'is-selected' : '',
            ].join(' ')}
            onClick={() => onSelect(landmark.id)}
          >
            <span className="landmark__dot" aria-hidden="true" />
            <span className="landmark__name">{landmark.name}</span>
          </button>
        </Html>
      ))}
    </>
  );
}
