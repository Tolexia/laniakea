# Laniakea

An interactive, creative map of **Laniakea**, our home supercluster: about
100,000 galaxies spread over 520 million light-years, all drifting toward the
same point, the Great Attractor.

**[Open the map →](https://tolexia.github.io/laniakea/)**

[![Laniakea and its neighbouring basins](docs/preview.jpg)](https://tolexia.github.io/laniakea/)

## The idea

In 2014, Tully, Courtois, Hoffman and Pomarède proposed a new way to draw the
borders of a supercluster. Subtract the expansion of the universe from the
motion of every galaxy, and what is left is a flow. Follow that flow and space
divides into **basins of attraction**, like watersheds: every galaxy in a basin
ends up at the same attractor. Ours is Laniakea, "immeasurable heaven" in
Hawaiian.

This project draws that definition literally. Thousands of streamlines are
traced through a velocity field, and each one takes the colour of the attractor
it ends on. Nothing marks the border of Laniakea: it is simply where the warm
lines stop and the blue ones begin.

## What is real, what is not

- **Real**: the positions of the landmarks (Virgo, Fornax, Antlia, Hydra,
  Centaurus, Norma, Pavo–Indus, Perseus, Coma, Shapley). They are computed from
  galactic coordinates and approximate distances, converted to supergalactic
  coordinates. One scene unit is one megaparsec and the Milky Way is at the
  origin. The Great Attractor sits where the 2014 paper locates the convergence
  of the flow.
- **Interpreted**: the flow itself. It is procedural, built from filament spines
  that pass through the real clusters and from one attractor per basin. It is
  not the Cosmicflows velocity data, and the far ends of the filaments are an
  artistic guess.

## Using it

- Drag to orbit, scroll to zoom.
- Pick a name to travel there and read about it. More names appear as you move
  in.
- **Names**, **Neighbours** and **Rotation** toggle the labels, the neighbouring
  basins and the slow spin of the camera.
- The eye button in the top right corner, or the **H** key, hides the interface
  to leave the scene alone.

## Running it

```bash
npm install
npm run dev
```

`npm run build` type-checks and writes the production bundle to `dist/`. Every
push to `main` is built and published to GitHub Pages by
`.github/workflows/deploy.yml`.

## How it is made

| Part | File |
| --- | --- |
| Landmarks, basins and filament spines | `src/cosmos/catalog.ts` |
| Velocity field, streamline tracing, galaxy placement | `src/cosmos/flow.ts` |
| Worker that traces the field off the main thread | `src/cosmos/flow.worker.ts` |
| Flow lines: one `LineSegments` draw call, animated in the vertex shader | `src/scene/FlowLines.tsx` |
| Galaxies and distant backdrop | `src/scene/Galaxies.tsx` |
| Camera flights and post-processing | `src/scene/Experience.tsx` |

Built with [three.js](https://threejs.org/),
[React Three Fiber](https://r3f.docs.pmnd.rs/) and
[postprocessing](https://github.com/pmndrs/postprocessing).

The field is deterministic (seeded), so the map is the same on every visit. To
change its character, start with the constants at the top of
`src/cosmos/flow.ts` and the spines at the bottom of `src/cosmos/catalog.ts`.

## Reference

R. Brent Tully, Hélène Courtois, Yehuda Hoffman, Daniel Pomarède, *The Laniakea
supercluster of galaxies*, Nature 513, 71–73 (2014).
[doi:10.1038/nature13674](https://doi.org/10.1038/nature13674)
