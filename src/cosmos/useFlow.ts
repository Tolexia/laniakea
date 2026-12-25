import { useEffect, useState } from 'react';
import type { FlowData } from './flow.ts';

/** Traces the flow field in a worker; null until it is ready. */
export function useFlow(): FlowData | null {
  const [flow, setFlow] = useState<FlowData | null>(null);

  useEffect(() => {
    const worker = new Worker(new URL('./flow.worker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = (event: MessageEvent<FlowData>) => {
      setFlow(event.data);
      worker.terminate();
    };
    return () => worker.terminate();
  }, []);

  return flow;
}
