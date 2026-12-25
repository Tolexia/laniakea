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
  interfaceHidden: boolean;
  onInterfaceHiddenChange: (value: boolean) => void;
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
  interfaceHidden,
  onInterfaceHiddenChange,
  onRotatingChange,
  onShowLabelsChange,
  onShowNeighboursChange,
  onClearFocus,
}: OverlayProps) {
  const distance = focus ? distanceLabel(focus) : null;

  return (
    <div className="overlay">
      <button
        type="button"
        className="interface-toggle"
        aria-pressed={interfaceHidden}
        aria-label={interfaceHidden ? 'Show the interface' : 'Hide the interface'}
        title={interfaceHidden ? 'Show the interface (H)' : 'Hide the interface (H)'}
        onClick={() => onInterfaceHiddenChange(!interfaceHidden)}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12Z" />
          <circle cx="12" cy="12" r="2.8" />
          {!interfaceHidden && <path d="M4.5 4.5l15 15" />}
        </svg>
      </button>

      {!ready && <p className="status">Tracing the flow…</p>}

      <div className={interfaceHidden ? 'chrome is-hidden' : 'chrome'}>
        <header className="masthead">
          <p className="masthead__eyebrow">Our home supercluster</p>
          <h1 className="masthead__title">Laniakea</h1>
          <p className="masthead__lede">
            “Immeasurable heaven” in Hawaiian. Every line is a path galaxies follow through space: where the paths
            meet, a supercluster begins.
          </p>
        </header>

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
    </div>
  );
}
