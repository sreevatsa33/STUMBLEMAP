import { useEffect, useMemo, useState } from "react";
import type { SmartSpectraState } from "./useSmartSpectra";
import "./flow-state.css";

type Props = {
  signal: SmartSpectraState;
  onExit: (result: { score: number; rounds: number; duration: number }) => void;
};

type Phase = "ready" | "showing" | "input" | "paused" | "complete";

const SESSION_SECONDS = 60;

function makePattern(length: number): number[] {
  const pattern: number[] = [];
  while (pattern.length < length) {
    const next = Math.floor(Math.random() * 9);
    if (pattern[pattern.length - 1] !== next) pattern.push(next);
  }
  return pattern;
}

export function FlowState({ signal, onExit }: Props) {
  const [phase, setPhase] = useState<Phase>("ready");
  const [pattern, setPattern] = useState<number[]>([]);
  const [input, setInput] = useState<number[]>([]);
  const [round, setRound] = useState(1);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [timeLeft, setTimeLeft] = useState(SESSION_SECONDS);
  const [litTile, setLitTile] = useState<number | null>(null);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [mistakes, setMistakes] = useState(0);

  const patternLength = Math.min(3 + Math.floor((round - 1) / 2), 8);
  const pulseLive = signal.status === "processing" &&
    signal.pulseStable === true &&
    signal.pulseUpdatedAt !== null &&
    Date.now() - signal.pulseUpdatedAt <= 8000;

  const breathingLive = signal.status === "processing" &&
    signal.breathingStable === true &&
    signal.breathingUpdatedAt !== null &&
    Date.now() - signal.breathingUpdatedAt <= 8000;

  const signalContext = useMemo(() => {
    if (pulseLive && breathingLive) return "LIVE PHYSIOLOGICAL INPUT";
    if (signal.status === "processing") return "WAITING FOR STABLE SIGNAL";
    return "AMBIENT MODE";
  }, [pulseLive, breathingLive, signal.status]);

  useEffect(() => {
    if (phase !== "showing" || pattern.length === 0) return;

    let index = 0;
    let cancelled = false;
    const timers: ReturnType<typeof setTimeout>[] = [];

    const showNext = () => {
      if (cancelled) return;
      if (index >= pattern.length) {
        setLitTile(null);
        setPhase("input");
        return;
      }

      setLitTile(pattern[index]);
      timers.push(setTimeout(() => {
        setLitTile(null);
        timers.push(setTimeout(() => {
          index += 1;
          showNext();
        }, 250));
      }, 550));
    };

    timers.push(setTimeout(showNext, 400));

    return () => {
      cancelled = true;
      timers.forEach(clearTimeout);
    };
  }, [phase, pattern]);

  useEffect(() => {
    if (phase !== "showing" && phase !== "input") return;

    const timer = setInterval(() => {
      setTimeLeft(current => {
        if (current <= 1) {
          setPhase("complete");
          return 0;
        }
        return current - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [phase]);

  function startSession() {
    setStartedAt(Date.now());
    const next = makePattern(3);
    setPattern(next);
    setInput([]);
    setPhase("showing");
  }

  function chooseTile(index: number) {
    if (phase !== "input") return;

    const next = [...input, index];
    setInput(next);

    if (pattern[next.length - 1] !== index) {
      setMistakes(value => value + 1);
      setStreak(0);
      setPhase("ready");
      return;
    }

    if (next.length === pattern.length) {
      setScore(value => value + pattern.length * 10 + streak * 5);
      setStreak(value => value + 1);
      setRound(value => value + 1);
      setPhase("ready");
    }
  }

  function nextRound() {
    const next = makePattern(patternLength);
    setPattern(next);
    setInput([]);
    setPhase("showing");
  }

  function finish() {
    const duration = startedAt === null ? 0 : Math.max(0, Math.round((Date.now() - startedAt) / 1000));
    onExit({ score, rounds: round - 1, duration });
  }

  return (
    <main className="flow-state">
      <header className="flow-header">
        <button className="flow-back" onClick={finish}>EXIT SESSION</button>
        <span className="flow-eyebrow">STATE//PLAY · FOCUS</span>
        <span className="flow-timer">{String(Math.floor(timeLeft / 60)).padStart(2, "0")}:{String(timeLeft % 60).padStart(2, "0")}</span>
      </header>

      <section className="flow-intro">
        <span className="flow-kicker">02 / FLOW STATE</span>
        <h1>Find your <em>flow.</em></h1>
        <p>Observe the sequence. Remember the rhythm. Recreate the pattern.</p>
      </section>

      <section className="flow-stats">
        <div><span>SCORE</span><strong>{score}</strong></div>
        <div><span>ROUND</span><strong>{round}</strong></div>
        <div><span>STREAK</span><strong>{streak}</strong></div>
      </section>

      <section className="flow-board">
        {Array.from({ length: 9 }, (_, index) => (
          <button
            key={index}
            className={`flow-tile ${litTile === index ? "is-lit" : ""} ${input.includes(index) && phase === "input" ? "is-selected" : ""}`}
            onClick={() => chooseTile(index)}
            disabled={phase !== "input"}
            aria-label={`Tile ${index + 1}`}
          />
        ))}
      </section>

      <section className="flow-instructions">
        {phase === "ready" && timeLeft === SESSION_SECONDS && (
          <>
            <h2>Enter the flow</h2>
            <p>Start a 60-second pattern session.</p>
            <button className="flow-action" onClick={startSession}>BEGIN SESSION</button>
          </>
        )}
        {phase === "ready" && timeLeft < SESSION_SECONDS && (
          <>
            <h2>Round {round} ready</h2>
            <p>Prepare to remember a sequence of {patternLength} tiles.</p>
            <button className="flow-action" onClick={nextRound}>NEXT ROUND</button>
          </>
        )}
        {phase === "showing" && <h2>Watch the sequence...</h2>}
        {phase === "input" && <h2>Recreate the pattern</h2>}
        {phase === "complete" && (
          <>
            <h2>Session complete</h2>
            <p>{score} points · {round - 1} completed rounds · {mistakes} mistakes</p>
            <button className="flow-action" onClick={finish}>SAVE SESSION</button>
          </>
        )}
        {phase !== "complete" && startedAt !== null && (
          <button className="flow-pause" onClick={() => setPhase(current => current === "paused" ? "input" : "paused")}>
            {phase === "paused" ? "RESUME" : "PAUSE"}
          </button>
        )}
        {phase === "paused" && <h2>Take your time.</h2>}
      </section>

      <section className="flow-signal">
        <span className={`flow-signal-dot ${pulseLive || breathingLive ? "is-live" : ""}`} />
        <span>{signalContext}</span>
        <p>
          {pulseLive ? `Pulse ${signal.pulseRate?.toFixed(0)} bpm` : "Pulse unavailable"}
          {" · "}
          {breathingLive ? `Breathing ${signal.breathingRate?.toFixed(1)}/min` : "Breathing unavailable"}
        </p>
        <small>Signals are optional session context. Puzzle difficulty changes only with game performance.</small>
      </section>
    </main>
  );
}
