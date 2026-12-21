import { useEffect, useState } from "react";
import type { SmartSpectraState } from "./useSmartSpectra";
import "./movement-quest.css";

type Props = {
  signal: SmartSpectraState;
  onExit: (result: { completed: number; duration: number }) => void;
};

const routine = [
  { name: "Shoulder Circles", duration: 30, cue: "Roll your shoulders gently forward, then backward." },
  { name: "Side Steps", duration: 45, cue: "Step gently from side to side at a comfortable pace." },
  { name: "Overhead Reach", duration: 30, cue: "Reach upward comfortably, then release your arms." },
  { name: "Torso Rotations", duration: 30, cue: "Rotate your upper body gently from side to side." },
  { name: "Recovery", duration: 30, cue: "Slow down, relax your shoulders and breathe naturally." }
];

type Phase = "ready" | "active" | "paused" | "complete";

export function MovementQuest({ signal, onExit }: Props) {
  const [phase, setPhase] = useState<Phase>("ready");
  const [index, setIndex] = useState(0);
  const [remaining, setRemaining] = useState(routine[0].duration);
  const [completed, setCompleted] = useState(0);
  const [startedAt, setStartedAt] = useState<number | null>(null);

  const exercise = routine[index];
  const totalDuration = routine.reduce((sum, item) => sum + item.duration, 0);
  const elapsed = totalDuration - routine.slice(index).reduce((sum, item, i) => sum + (i === 0 ? remaining : item.duration), 0);
  const progress = Math.min(100, (elapsed / totalDuration) * 100);

  const pulseLive = signal.status === "processing" &&
    signal.pulseStable === true &&
    signal.pulseUpdatedAt !== null &&
    Date.now() >= signal.pulseUpdatedAt &&
    Date.now() - signal.pulseUpdatedAt <= 8000;

  const breathingLive = signal.status === "processing" &&
    signal.breathingStable === true &&
    signal.breathingUpdatedAt !== null &&
    Date.now() >= signal.breathingUpdatedAt &&
    Date.now() - signal.breathingUpdatedAt <= 8000;

  useEffect(() => {
    if (phase !== "active") return;

    const timer = setInterval(() => {
      setRemaining(current => {
        if (current > 1) return current - 1;

        if (index >= routine.length - 1) {
          setCompleted(routine.length);
          setPhase("complete");
          return 0;
        }

        setCompleted(index + 1);
        setIndex(index + 1);
        return routine[index + 1].duration;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [phase, index]);

  function start() {
    setStartedAt(Date.now());
    setPhase("active");
  }

  function skip() {
    if (index >= routine.length - 1) {
      setCompleted(routine.length);
      setPhase("complete");
      return;
    }

    setCompleted(index + 1);
    setIndex(index + 1);
    setRemaining(routine[index + 1].duration);
  }

  function finish() {
    const duration = startedAt === null
      ? 0
      : Math.max(0, Math.round((Date.now() - startedAt) / 1000));

    onExit({ completed, duration });
  }

  return (
    <main className="movement-quest">
      <header className="movement-header">
        <button onClick={finish}>EXIT SESSION</button>
        <span>STATE//PLAY · ENERGISE</span>
        <span>{String(Math.floor(remaining / 60)).padStart(2, "0")}:{String(remaining % 60).padStart(2, "0")}</span>
      </header>

      <section className="movement-intro">
        <span>03 / MOVEMENT QUEST</span>
        <h1>Move into <em>motion.</em></h1>
        <p>A gentle guided movement journey. Move at your own pace.</p>
      </section>

      <section className="movement-progress">
        <div>
          <span>JOURNEY PROGRESS</span>
          <strong>{completed} / {routine.length}</strong>
        </div>
        <div className="movement-progress-track">
          <div style={{ width: `${progress}%` }} />
        </div>
      </section>

      {phase !== "complete" ? (
        <section className="movement-exercise">
          <span className="movement-step">ACTIVITY {index + 1} / {routine.length}</span>
          <div className="movement-orbit">
            <div className="movement-orbit-inner">
              <span>{String(remaining).padStart(2, "0")}</span>
              <small>SECONDS</small>
            </div>
          </div>
          <h2>{exercise.name}</h2>
          <p>{exercise.cue}</p>

          {phase === "ready" && (
            <button className="movement-primary" onClick={start}>BEGIN JOURNEY</button>
          )}

          {phase === "active" && (
            <div className="movement-controls">
              <button className="movement-primary" onClick={() => setPhase("paused")}>PAUSE</button>
              <button onClick={skip}>SKIP ACTIVITY</button>
            </div>
          )}

          {phase === "paused" && (
            <div className="movement-controls">
              <button className="movement-primary" onClick={() => setPhase("active")}>RESUME</button>
              <button onClick={skip}>SKIP ACTIVITY</button>
            </div>
          )}
        </section>
      ) : (
        <section className="movement-complete">
          <span>JOURNEY COMPLETE</span>
          <h2>You made time to move.</h2>
          <p>{completed} activities completed. Take a moment to recover.</p>
          <button className="movement-primary" onClick={finish}>FINISH SESSION</button>
        </section>
      )}

      <section className="movement-signal">
        <span className={`movement-dot ${pulseLive || breathingLive ? "is-live" : ""}`} />
        <strong>{pulseLive || breathingLive ? "LIVE PHYSIOLOGICAL INPUT" : "AMBIENT MODE"}</strong>
        <p>
          {pulseLive ? `Pulse ${signal.pulseRate?.toFixed(0)} bpm` : "Pulse unavailable"}
          {" · "}
          {breathingLive ? `Breathing ${signal.breathingRate?.toFixed(1)}/min` : "Breathing unavailable"}
        </p>
        <small>Measurements are optional context. Activities are self-paced and are not controlled by physiological readings.</small>
      </section>
    </main>
  );
}
