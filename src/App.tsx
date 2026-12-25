import { useEffect, useState } from 'react';
import { LANDMARKS } from './cosmos/catalog.ts';
import { useFlow } from './cosmos/useFlow.ts';
import { Experience } from './scene/Experience.tsx';
import { Overlay } from './ui/Overlay.tsx';

export default function App() {
  const flow = useFlow();
  const [focusId, setFocusId] = useState<string | null>(null);
  const [rotating, setRotating] = useState(true);
  const [showLabels, setShowLabels] = useState(true);
  const [showNeighbours, setShowNeighbours] = useState(true);
  const [interfaceHidden, setInterfaceHidden] = useState(false);

  // "H" hides the interface, for a clear view of the scene.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() !== 'h' || event.ctrlKey || event.metaKey || event.altKey) return;
      setInterfaceHidden((hidden) => !hidden);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const focus = LANDMARKS.find((landmark) => landmark.id === focusId) ?? null;
  // A landmark of a hidden basin cannot stay in focus.
  const visibleFocus = focus && (showNeighbours || focus.basin === 'laniakea') ? focus : null;

  return (
    <main className="stage">
      <Experience
        flow={flow}
        focus={visibleFocus}
        rotating={rotating}
        showLabels={showLabels}
        showNeighbours={showNeighbours}
        interfaceHidden={interfaceHidden}
        onSelect={(id) => setFocusId((current) => (current === id ? null : id))}
      />
      <Overlay
        ready={flow !== null}
        focus={visibleFocus}
        rotating={rotating}
        showLabels={showLabels}
        showNeighbours={showNeighbours}
        interfaceHidden={interfaceHidden}
        onInterfaceHiddenChange={setInterfaceHidden}
        onRotatingChange={setRotating}
        onShowLabelsChange={setShowLabels}
        onShowNeighboursChange={setShowNeighbours}
        onClearFocus={() => setFocusId(null)}
      />
    </main>
  );
}
