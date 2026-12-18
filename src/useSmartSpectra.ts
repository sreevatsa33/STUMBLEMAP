import { useEffect, useState } from "react";
import { ProcessingStatus, SmartSpectraSDK } from "@smartspectra/node-sdk/renderer";
import { decodeMetrics } from "@smartspectra/node-sdk/messages";

type Measurement = {
  value?: number;
  stable?: boolean;
  confidence?: number;
};

type MetricsPayload = {
  breathing?: { rate?: Measurement[] };
  cardio?: { pulseRate?: Measurement[] };
};

export type SmartSpectraStatus = "idle" | "missing-key" | "connecting" | "starting" | "processing" | "error";

export type SmartSpectraState = {
  status: SmartSpectraStatus;
  pulseRate: number | null;
  pulseStable: boolean | null;
  pulseConfidence: number | null;
  pulseUpdatedAt: number | null;
  breathingRate: number | null;
  breathingStable: boolean | null;
  breathingConfidence: number | null;
  breathingUpdatedAt: number | null;
  validationMessage: string;
  errorMessage: string;
};

const initialState: SmartSpectraState = {
  status: "idle",
  pulseRate: null,
  pulseStable: null,
  pulseConfidence: null,
  pulseUpdatedAt: null,
  breathingRate: null,
  breathingStable: null,
  breathingConfidence: null,
  breathingUpdatedAt: null,
  validationMessage: "Waiting for camera consent.",
  errorMessage: ""
};

function latestMeasurement(items?: Measurement[]) {
  return items?.length ? items[items.length - 1] : null;
}

export function useSmartSpectra(stream: MediaStream | null, apiKeyConfigured: boolean) {
  const [state, setState] = useState<SmartSpectraState>(initialState);

  useEffect(() => {
    if (!stream) {
      setState({
        ...initialState,
        validationMessage: "Enable the camera with your consent to begin."
      });
      return;
    }

    if (!apiKeyConfigured) {
      setState({
        ...initialState,
        status: "missing-key",
        validationMessage: "SmartSpectra API key is not configured."
      });
      return;
    }

    let disposed = false;

    setState({
      ...initialState,
      status: "connecting",
      validationMessage: "Connecting to SmartSpectra..."
    });

    const sdk: any = new SmartSpectraSDK({
      apiKey: "MAIN_PROCESS_MANAGED",
      requestedMetrics: [0, 1, 2, 15, 16, 17],
      enableTelemetry: false
    });

    sdk.on("processingStatus", (status: number) => {
      if (disposed) return;

      if (status === ProcessingStatus.kRunning) {
        setState(current => ({ ...current, status: "processing" }));
      } else if (status === ProcessingStatus.kStarting) {
        setState(current => ({ ...current, status: "starting" }));
      } else if (status === ProcessingStatus.kError) {
        setState(current => ({
          ...current,
          status: "error",
          errorMessage: "SmartSpectra reported a processing error."
        }));
      } else if (status === ProcessingStatus.kIdle || status === ProcessingStatus.kStopping) {
        setState(current => current.status === "error" ? current : { ...current, status: "idle" });
      }
    });

    sdk.on("validationStatus", (code: number, _timestampUs: number, hint: string) => {
      if (disposed) return;
      setState(current => ({
        ...current,
        validationMessage: hint || `Camera validation code: ${code}`
      }));
    });

    sdk.on("metrics", (buffer: Uint8Array) => {
      if (disposed) return;

      try {
        const decoded = decodeMetrics(buffer) as unknown as MetricsPayload;
        const pulse = latestMeasurement(decoded.cardio?.pulseRate);
        const breathing = latestMeasurement(decoded.breathing?.rate);
        const now = Date.now();

        if (!pulse && !breathing) return;

        setState(current => ({
          ...current,
          pulseRate: typeof pulse?.value === "number" ? pulse.value : current.pulseRate,
          pulseStable: typeof pulse?.stable === "boolean" ? pulse.stable : pulse ? null : current.pulseStable,
          pulseConfidence: typeof pulse?.confidence === "number" ? pulse.confidence : pulse ? null : current.pulseConfidence,
          pulseUpdatedAt: pulse ? now : current.pulseUpdatedAt,
          breathingRate: typeof breathing?.value === "number" ? breathing.value : current.breathingRate,
          breathingStable: typeof breathing?.stable === "boolean" ? breathing.stable : breathing ? null : current.breathingStable,
          breathingConfidence: typeof breathing?.confidence === "number" ? breathing.confidence : breathing ? null : current.breathingConfidence,
          breathingUpdatedAt: breathing ? now : current.breathingUpdatedAt
        }));
      } catch {
        setState(current => ({
          ...current,
          validationMessage: "Received a measurement packet that could not be decoded."
        }));
      }
    });

    sdk.on("error", (code: number, message: string, retryable: boolean) => {
      if (disposed) return;
      setState(current => ({
        ...current,
        status: "error",
        breathingStable: false,
        errorMessage: `${message || "SmartSpectra processing error"} (code ${code}${retryable ? ", retryable" : ""})`
      }));
    });

    const onTrackEnded = () => {
      if (disposed) return;
      setState(current => ({
        ...current,
        status: "error",
        breathingStable: false,
        pulseStable: false,
        errorMessage: "Camera stream ended. Restart camera access to resume signal processing."
      }));
    };

    const tracks = stream.getTracks();
    tracks.forEach(track => track.addEventListener("ended", onTrackEnded));

    sdk.useMediaStream(stream);

    void (async () => {
      try {
        await sdk.start();
        if (!disposed) {
          setState(current => current.status === "connecting"
            ? { ...current, status: "starting" }
            : current);
        }
      } catch (error) {
        if (disposed) return;
        setState(current => ({
          ...current,
          status: "error",
          breathingStable: false,
          pulseStable: false,
          errorMessage: error instanceof Error ? error.message : "SmartSpectra could not start."
        }));
      }
    })();

    return () => {
      disposed = true;
      tracks.forEach(track => track.removeEventListener("ended", onTrackEnded));
      void Promise.resolve(sdk.stop())
        .catch(() => undefined)
        .finally(() => {
          try {
            sdk.destroy();
          } catch {
            return;
          }
        });
    };
  }, [stream, apiKeyConfigured]);

  return state;
}
