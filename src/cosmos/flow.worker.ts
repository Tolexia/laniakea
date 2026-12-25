import { generateFlow } from './flow.ts';

// The field takes about a second to trace: keep it off the main thread so the
// page stays responsive while the map is being drawn.
const data = generateFlow();
const scope = self as unknown as { postMessage(message: unknown, transfer: Transferable[]): void };
scope.postMessage(data, [
  data.positions.buffer,
  data.arcs.buffer,
  data.lengths.buffer,
  data.trunks.buffer,
  data.phases.buffer,
  data.basins.buffer,
  data.indices.buffer,
  data.galaxies.positions.buffer,
  data.galaxies.sizes.buffer,
  data.galaxies.basins.buffer,
  data.galaxies.phases.buffer,
]);
