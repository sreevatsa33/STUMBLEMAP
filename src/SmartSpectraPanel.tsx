import { useEffect, useState } from "react";
import { SmartSpectraSDK } from "@smartspectra/node-sdk/renderer";
import { decodeMetrics } from "@smartspectra/node-sdk/messages";

type Measurement = {
  value?: number;
  stable?: boolean;
  confidence?: number;
};

type MetricsPayload = {
  breathing?: {
    rate?: Measurement[];
  };
  cardio?: {
    pulseRate?: Measurement[];
  };
};

type MeasurementState = {
  pulseRate: number | null;
  pulseStable: boolean | null;
  pulseConfidence: number | null;
  breathingRate: number | null;
  breathingStable: boolean | null;
  breathingConfidence: number | null;
};

type PanelStatus = "idle" | "missing-key" | "connecting" | "starting" | "processing" | "error";

const emptyMeasurements: MeasurementState = {
  pulseRate: null,
  pulseStable: null,
  pulseConfidence: null,
  breathingRate: null,
  breathingStable: null,
  breathingConfidence: null
};

function latestMeasurement(items?: Measurement[]) {
  if (!items?.length) return null;
  return items[items.length - 1];
}

export function SmartSpectraPanel({
  stream,
  apiKeyConfigured,
  visible
}: {
  stream: MediaStream | null;
  apiKeyConfigured: boolean;
  visible: boolean;
}) {
  const [panelStatus, setPanelStatus] = useState<PanelStatus>("idle");
  const [measurements, setMeasurements] = useState<MeasurementState>(emptyMeasurements);
  const [validationMessage, setValidationMessage] = useState("Waiting for camera consent.");
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    if (!visible) return;

    if (!stream) {
      setPanelStatus("idle");
      setMeasurements(emptyMeasurements);
      setValidationMessage("Enable the camera with your consent to begin.");
      setErrorMessage("");
      return;
    }

    if (!apiKeyConfigured) {
      setPanelStatus("missing-key");
      setValidationMessage("SmartSpectra API key is not configured.");
      return;
    }

    let disposed = false;

    setPanelStatus("connecting");
    setMeasurements(emptyMeasurements);
    setValidationMessage("Connecting to SmartSpectra...");
    setErrorMessage("");

    const sdk: any = new SmartSpectraSDK({
      apiKey: "MAIN_PROCESS_MANAGED",
      requestedMetrics: [0, 1, 2, 15, 16, 17],
      enableTelemetry: false
    });

    sdk.on("processingStatus", (status: number) => {
      if (disposed) return;
      if (status === 3) setPanelStatus("processing");
      else if (status === 2) setPanelStatus("starting");
      else if (status === 5) setPanelStatus("error");
    });

    sdk.on("validationStatus", (code: number, _timestampUs: number, hint: string) => {
      if (disposed) return;
      setValidationMessage(hint || `Camera validation code: ${code}`);
    });

    sdk.on("metrics", (buffer: Uint8Array) => {
      if (disposed) return;

      try {
        const decoded = decodeMetrics(buffer) as unknown as MetricsPayload;
        const pulse = latestMeasurement(decoded.cardio?.pulseRate);
        const breathing = latestMeasurement(decoded.breathing?.rate);

        if (!pulse && !breathing) return;

        setMeasurements(current => ({
          pulseRate: typeof pulse?.value === "number" ? pulse.value : current.pulseRate,
          pulseStable: typeof pulse?.stable === "boolean" ? pulse.stable : current.pulseStable,
          pulseConfidence: typeof pulse?.confidence === "number" ? pulse.confidence : current.pulseConfidence,
          breathingRate: typeof breathing?.value === "number" ? breathing.value : current.breathingRate,
          breathingStable: typeof breathing?.stable === "boolean" ? breathing.stable : current.breathingStable,
          breathingConfidence: typeof breathing?.confidence === "number" ? breathing.confidence : current.breathingConfidence
        }));
      } catch {
        setValidationMessage("Received a measurement packet that could not be decoded.");
      }
    });

    sdk.on("error", (code: number, message: string, retryable: boolean) => {
      if (disposed) return;
      setPanelStatus("error");
      setErrorMessage(`${message || "SmartSpectra processing error"} (code ${code}${retryable ? ", retryable" : ""})`);
    });

    sdk.useMediaStream(stream);

    void (async () => {
      try {
        await sdk.start();
        if (!disposed) setPanelStatus(current => current === "connecting" ? "starting" : current);
      } catch (error) {
        if (disposed) return;
        setPanelStatus("error");
        setErrorMessage(error instanceof Error ? error.message : "SmartSpectra could not start.");
      }
    })();

    return () => {
      disposed = true;
      void Promise.resolve(sdk.stop())
        .catch(() => undefined)
        .finally(() => sdk.destroy());
    };
  }, [stream, apiKeyConfigured, visible]);

  if (!visible) return null;

  const statusLabel = {
    idle: "Waiting for consent",
    "missing-key": "API key missing",
    connecting: "Connecting",
    starting: "Starting analysis",
    processing: "Processing",
    error: "Processing error"
  }[panelStatus];

  return (
    <section className="spectra-panel">
      <div className="spectra-heading">
        <div>
          <span className="spectra-eyebrow">PRESAGE SMARTSPECTRA</span>
          <h3>Live physiological signals</h3>
        </div>
        <span className={`spectra-status spectra-status-${panelStatus}`}>
          <span />
          {statusLabel}
        </span>
      </div>

      <div className="spectra-measurements">
        <div className="spectra-measurement">
          <span className="spectra-measurement-label">PULSE RATE</span>
          <strong>
            {measurements.pulseRate === null ? "—" : measurements.pulseRate.toFixed(1)}
            <small> bpm</small>
          </strong>
          <span className="spectra-quality">
            {measurements.pulseStable === null
              ? "Awaiting measurement"
              : measurements.pulseStable
                ? "Stable measurement"
                : "Not marked stable"}
          </span>
          {measurements.pulseConfidence !== null && (
            <span className="spectra-quality">Confidence: {measurements.pulseConfidence.toFixed(0)}%</span>
          )}
        </div>

        <div className="spectra-measurement">
          <span className="spectra-measurement-label">BREATHING RATE</span>
          <strong>
            {measurements.breathingRate === null ? "—" : measurements.breathingRate.toFixed(1)}
            <small> /min</small>
          </strong>
          <span className="spectra-quality">
            {measurements.breathingStable === null
              ? "Awaiting measurement"
              : measurements.breathingStable
                ? "Stable measurement"
                : "Not marked stable"}
          </span>
          {measurements.breathingConfidence !== null && (
            <span className="spectra-quality">Confidence: {measurements.breathingConfidence.toFixed(0)}%</span>
          )}
        </div>
      </div>

      <div className="spectra-validation">
        <span className="spectra-validation-indicator" />
        {validationMessage}
      </div>

      {errorMessage && <p className="spectra-error">{errorMessage}</p>}

      <p className="spectra-disclaimer">
        Research measurements only. These signals are not a diagnosis or an assessment of emotional state.
        Measurements remain in the current app session.
      </p>
    </section>
  );
}
