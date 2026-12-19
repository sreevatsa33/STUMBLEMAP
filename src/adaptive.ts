export type SignalSample = {
  value: number;
  stable: boolean;
  timestamp: number;
};

export type AdaptiveSignal = {
  value: number | null;
  baseline: number | null;
  deviation: number | null;
  ready: boolean;
  fresh: boolean;
};

export type AdaptiveState = {
  value: number | null;
  baseline: number | null;
  samples: number[];
  updatedAt: number | null;
};

export function createAdaptiveState(): AdaptiveState {
  return { value: null, baseline: null, samples: [], updatedAt: null };
}

export function smoothSignal(
  state: AdaptiveState,
  sample: SignalSample,
  alpha = 0.2
): AdaptiveState {
  if (!Number.isFinite(sample.value) || sample.value <= 0 || !sample.stable) return state;
  if (!Number.isFinite(sample.timestamp) || alpha <= 0 || alpha > 1) return state;

  const value = state.value === null
    ? sample.value
    : state.value + alpha * (sample.value - state.value);

  const samples = [...state.samples, sample.value].slice(-30);
  const baseline = samples.length >= 5
    ? samples.reduce((sum, item) => sum + item, 0) / samples.length
    : null;

  return { value, baseline, samples, updatedAt: sample.timestamp };
}

export function getAdaptiveSignal(
  state: AdaptiveState,
  now = Date.now(),
  maxAgeMs = 8000
): AdaptiveSignal {
  const fresh = state.updatedAt !== null &&
    now >= state.updatedAt &&
    now - state.updatedAt <= maxAgeMs;

  const ready = fresh && state.value !== null && state.baseline !== null;

  return {
    value: fresh ? state.value : null,
    baseline: ready ? state.baseline : null,
    deviation: ready ? state.value! - state.baseline! : null,
    ready,
    fresh
  };
}

export function getAdaptiveFrequency(signal: AdaptiveSignal): number | null {
  if (!signal.ready || signal.value === null) return null;
  return Math.max(0.2, Math.min(0.8, signal.value / 60));
}
