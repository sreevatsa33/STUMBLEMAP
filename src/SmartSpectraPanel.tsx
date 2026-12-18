import type { SmartSpectraState } from "./useSmartSpectra";

export function SmartSpectraPanel({ state }: { state: SmartSpectraState }) {
  const statusLabel = {
    idle: "Waiting for consent",
    "missing-key": "API key missing",
    connecting: "Connecting",
    starting: "Starting analysis",
    processing: "Processing",
    error: "Processing error"
  }[state.status];

  return (
    <section className="spectra-panel">
      <div className="spectra-heading">
        <div>
          <span className="spectra-eyebrow">PRESAGE SMARTSPECTRA</span>
          <h3>Live physiological signals</h3>
        </div>
        <span className={`spectra-status spectra-status-${state.status}`}>
          <span />
          {statusLabel}
        </span>
      </div>

      <div className="spectra-measurements">
        <div className="spectra-measurement">
          <span className="spectra-measurement-label">PULSE RATE</span>
          <strong>
            {state.pulseRate === null ? "—" : state.pulseRate.toFixed(1)}
            <small> bpm</small>
          </strong>
          <span className="spectra-quality">
            {state.pulseStable === null ? "Awaiting measurement" : state.pulseStable ? "Stable measurement" : "Not marked stable"}
          </span>
          {state.pulseConfidence !== null && (
            <span className="spectra-quality">Confidence: {state.pulseConfidence.toFixed(0)}%</span>
          )}
        </div>

        <div className="spectra-measurement">
          <span className="spectra-measurement-label">BREATHING RATE</span>
          <strong>
            {state.breathingRate === null ? "—" : state.breathingRate.toFixed(1)}
            <small> /min</small>
          </strong>
          <span className="spectra-quality">
            {state.breathingStable === null ? "Awaiting measurement" : state.breathingStable ? "Stable measurement" : "Not marked stable"}
          </span>
          {state.breathingConfidence !== null && (
            <span className="spectra-quality">Confidence: {state.breathingConfidence.toFixed(0)}%</span>
          )}
        </div>
      </div>

      <div className="spectra-validation">
        <span className="spectra-validation-indicator" />
        {state.validationMessage}
      </div>

      {state.errorMessage && <p className="spectra-error">{state.errorMessage}</p>}

      <p className="spectra-disclaimer">
        Research measurements only. These signals are not a diagnosis or an assessment of emotional state.
        Measurements remain in the current app session.
      </p>
    </section>
  );
}
