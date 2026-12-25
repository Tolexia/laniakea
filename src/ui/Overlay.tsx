import { BASINS, BASIN_ORDER, MPC_TO_MLY } from '../cosmos/catalog.ts';
import type { Landmark } from '../cosmos/catalog.ts';

const KIND_LABELS: Record<Landmark['kind'], string> = {
  home: 'Our galaxy',
  attractor: 'Gravitational focal point',
  cluster: 'Galaxy cluster',
  supercluster: 'Supercluster',
};

/** Distance from the Milky Way, rounded to two significant digits. */
function distanceLabel(landmark: Landmark): string | null {
  const mpc = Math.hypot(...landmark.position);
  if (mpc === 0) return null;
  const mly = mpc * MPC_TO_MLY;
  const magnitude = Math.pow(10, Math.floor(Math.log10(mly)) - 1);
  return `about ${Math.round(mly / magnitude) * magnitude} million light-years away`;
}

interface ToggleProps {
  label: string;
  pressed: boolean;
  onChange: (pressed: boolean) => void;
}

function Toggle({ label, pressed, onChange }: ToggleProps) {
  return (
    <button type="button" className="toggle" aria-pressed={pressed} onClick={() => onChange(!pressed)}>
      <span className="toggle__mark" aria-hidden="true" />
      {label}
    </button>
  );
}

interface OverlayProps {
  ready: boolean;
  focus: Landmark | null;
  rotating: boolean;
  showLabels: boolean;
  showNeighbours: boolean;
  onRotatingChange: (value: boolean) => void;
  onShowLabelsChange: (value: boolean) => void;
  onShowNeighboursChange: (value: boolean) => void;
  onClearFocus: () => void;
}

export function Overlay({
  ready,
  focus,
  rotating,
  showLabels,
  showNeighbours,
  onRotatingChange,
  onShowLabelsChange,
  onShowNeighboursChange,
  onClearFocus,
}: OverlayProps) {
  const distance = focus ? distanceLabel(focus) : null;

  return (
    <div className="overlay">
      <header className="masthead">
        <p className="masthead__eyebrow">Our home supercluster</p>
        <h1 className="masthead__title">Laniakea</h1>
        <p className="masthead__lede">
          “Immeasurable heaven” in Hawaiian. Every line is a path galaxies follow through space: where the paths
          meet, a supercluster begins.
        </p>
      </header>

      {!ready && <p className="status">Tracing the flow…</p>}

      <section className="card" aria-live="polite">
        {focus ? (
          <>
            <p className="card__eyebrow">
              {KIND_LABELS[focus.kind]} · {BASINS[focus.basin].name}
            </p>
            <h2 className="card__title">{focus.name}</h2>
            {distance && <p className="card__meta">{distance}</p>}
            <p className="card__text">{focus.blurb}</p>
            <button type="button" className="card__back" onClick={onClearFocus}>
              ← Back to the whole basin
            </button>
          </>
        ) : (
          <>
            <p className="card__eyebrow">A basin of attraction</p>
            <dl className="facts">
              <div>
                <dt>Across</dt>
                <dd>520 million light-years</dd>
              </div>
              <div>
                <dt>Galaxies</dt>
                <dd>about 100,000</dd>
              </div>
              <div>
                <dt>Mass</dt>
                <dd>
                  10<sup>17</sup> Suns
                </dd>
              </div>
            </dl>
            <p className="card__hint">Drag to orbit, scroll to zoom, pick a name to travel there.</p>
          </>
        )}
      </section>

      <aside className="panel">
        <ul className="legend">
          {BASIN_ORDER.map((id) => (
            <li key={id} className={id !== 'laniakea' && !showNeighbours ? 'is-muted' : ''}>
              <span
                className="legend__swatch"
                style={{ background: `linear-gradient(90deg, ${BASINS[id].outer}, ${BASINS[id].inner})` }}
              />
              {BASINS[id].name}
            </li>
          ))}
        </ul>
        <div className="toggles">
          <Toggle label="Names" pressed={showLabels} onChange={onShowLabelsChange} />
          <Toggle label="Neighbours" pressed={showNeighbours} onChange={onShowNeighboursChange} />
          <Toggle label="Rotation" pressed={rotating} onChange={onRotatingChange} />
        </div>
      </aside>

      <p className="credit">
        Cluster positions are real; the flow is a procedural interpretation of Tully et al., <i>Nature</i> 513
        (2014).
      </p>
    </div>
  );
}
