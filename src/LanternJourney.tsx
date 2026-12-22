import { useEffect, useState } from "react";
import type { SmartSpectraState } from "./useSmartSpectra";
import "./lantern-journey.css";

type Props = {
  signal: SmartSpectraState;
  onExit: (result: { completed: number; duration: number }) => void;
};

const stages = [
  {
    name: "Arrive",
    duration: 60,
    description: "Let the day settle. Find a comfortable position and leave distractions behind.",
    prompt: "There is nowhere else you need to be right now."
  },
  {
    name: "Unclench",
    duration: 60,
    description: "Release the tension you no longer need to carry.",
    prompt: "Soften your shoulders. Relax your hands. Let your posture feel natural."
  },
  {
    name: "Quiet",
    duration: 90,
    description: "Give yourself a little space away from the noise of the day.",
    prompt: "Notice the quiet around you. Let thoughts pass without following them."
  },
  {
    name: "Drift",
    duration: 90,
    description: "The journey slows. There is nothing left to complete.",
    prompt: "Allow yourself to rest. Continue whenever you feel ready."
  }
];

type Phase = "ready" | "active" | "paused" | "complete";

export function LanternJourney({ signal, onExit }: Props) {
  const [phase, setPhase] = useState<Phase>("ready");
  const [index, setIndex] = useState(0);
  const [remaining, setRemaining] = useState(stages[0].duration);
  const [completed, setCompleted] = useState(0);
  const [startedAt, setStartedAt] = useState<number | null>(null);

  const stage = stages[index];
  const totalDuration = stages.reduce((sum, item) => sum + item.duration, 0);
  const elapsed = totalDuration - stages.slice(index).reduce(
    (sum, item, position) => sum + (position === 0 ? remaining : item.duration),
    0
  );
  const progress = Math.min(100, elapsed / totalDuration * 100);
  const lanternOpacity = Math.max(0.18, 1 - progress / 125);

  const pulseLive =
    signal.status === "processing" &&
    signal.pulseStable === true &&
    signal.pulseUpdatedAt !== null &&
    Date.now() >= signal.pulseUpdatedAt &&
    Date.now() - signal.pulseUpdatedAt <= 8000;

  const breathingLive =
    signal.status === "processing" &&
    signal.breathingStable === true &&
    signal.breathingUpdatedAt !== null &&
    Date.now() >= signal.breathingUpdatedAt &&
    Date.now() - signal.breathingUpdatedAt <= 8000;

  useEffect(() => {
    if (phase !== "active") return;

    const timer = setInterval(() => {
      setRemaining(current => {
        if (current > 1) return current - 1;

        if (index >= stages.length - 1) {
          setCompleted(stages.length);
          setPhase("complete");
          return 0;
        }

        setCompleted(index + 1);
        setIndex(index + 1);
        return stages[index + 1].duration;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [phase, index]);

  function start() {
    setStartedAt(Date.now());
    setPhase("active");
  }

  function skip() {
    if (index >= stages.length - 1) {
      setCompleted(stages.length);
      setPhase("complete");
      return;
    }

    setCompleted(index + 1);
    setIndex(index + 1);
    setRemaining(stages[index + 1].duration);
  }

  function finish() {
    const duration = startedAt === null
      ? 0
      : Math.max(0, Math.round((Date.now() - startedAt) / 1000));

    onExit({ completed, duration });
  }

  return (
    <main className="lantern-journey">
      <header className="lantern-header">
        <button onClick={finish}>EXIT JOURNEY</button>
        <span>STATE//PLAY · SLEEP</span>
        <span className="lantern-clock">
          {String(Math.floor(remaining / 60)).padStart(2, "0")}:
          {String(remaining % 60).padStart(2, "0")}
        </span>
      </header>

      <section className="lantern-intro">
        <span>04 / LANTERN JOURNEY</span>
        <h1>Follow the <em>quiet.</em></h1>
        <p>A gentle journey from the noise of the day towards rest.</p>
      </section>

      <section className="lantern-scene">
        <div className="lantern-halo" style={{ opacity: lanternOpacity }}>
          <div className="lantern-flame" />
          <div className="lantern-glass">
            <div className="lantern-light" />
          </div>
          <div className="lantern-base" />
        </div>
        <span className="lantern-scene-caption">LET THE DAY SETTLE</span>
      </section>

      <section className="lantern-progress">
        <div>
          <span>YOUR JOURNEY</span>
          <strong>{completed} / {stages.length}</strong>
        </div>
        <div className="lantern-progress-track">
          <div style={{ width: `${progress}%` }} />
        </div>
      </section>

      {phase !== "complete" ? (
        <section className="lantern-stage">
          <span>STAGE {index + 1} / {stages.length}</span>
          <h2>{stage.name}</h2>
          <p>{stage.description}</p>
          <blockquote>{stage.prompt}</blockquote>

          {phase === "ready" && (
            <button className="lantern-primary" onClick={start}>
              BEGIN JOURNEY
            </button>
          )}

          {phase === "active" && (
            <div className="lantern-controls">
              <button className="lantern-primary" onClick={() => setPhase("paused")}>
                PAUSE
              </button>
              <button onClick={skip}>NEXT STAGE</button>
            </div>
          )}

          {phase === "paused" && (
            <div className="lantern-controls">
              <button className="lantern-primary" onClick={() => setPhase("active")}>
                RESUME
              </button>
              <button onClick={skip}>NEXT STAGE</button>
            </div>
          )}
        </section>
      ) : (
        <section className="lantern-complete">
          <span>JOURNEY COMPLETE</span>
          <h2>The day can rest now.</h2>
          <p>You completed all four stages. Take the rest of the time at your own pace.</p>
          <button className="lantern-primary" onClick={finish}>FINISH JOURNEY</button>
        </section>
      )}

      <section className="lantern-signal">
        <span className={`lantern-dot ${pulseLive || breathingLive ? "is-live" : ""}`} />
        <strong>{pulseLive || breathingLive ? "LIVE PHYSIOLOGICAL INPUT" : "AMBIENT MODE"}</strong>
        <p>
          {pulseLive ? `Pulse ${signal.pulseRate?.toFixed(0)} bpm` : "Pulse unavailable"}
          {" · "}
          {breathingLive ? `Breathing ${signal.breathingRate?.toFixed(1)}/min` : "Breathing unavailable"}
        </p>
        <small>Optional physiological context only. The journey does not assess sleep quality or emotional state.</small>
      </section>
    </main>
  );
}
