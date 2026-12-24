import { SmartSpectraPanel } from "./SmartSpectraPanel";
import { FlowState } from "./FlowState";
import { LanternJourney } from "./LanternJourney";
import { MovementQuest } from "./MovementQuest";
import { useSmartSpectra } from "./useSmartSpectra";
import { DreamGarden } from "./DreamGarden";
import { endWorldSession, formatWorldDuration, getWorldStats, loadWorldState, recordWorldDiscovery, startWorldSession, type ExperienceId, type WorldState } from "./world";
import { useEffect, useRef, useState } from "react";
import {
  Activity,
  ArrowUpRight,
  Camera,
  ChevronRight,
  Clock3,
  Compass,
  LockKeyhole,
  MoonStar,
  Settings,
  ShieldCheck,
  Sparkles,
  Target,
  Waves,
  Zap
} from "lucide-react";

type View = "home" | "sessions" | "settings" | "camera" | "experience" | "garden" | "lantern" | "flow" | "movement";

function App() {
  const [view, setView] = useState<View>("home");
  const [selectedExperienceId, setSelectedExperienceId] = useState<ExperienceId>("unwind");
  const [worldState, setWorldState] = useState<WorldState>(() => loadWorldState());
  const [reducedMotion, setReducedMotion] = useState(() => {
    try { return localStorage.getItem("winterlight-reduced-motion") === "true" || (!localStorage.getItem("winterlight-reduced-motion") && window.matchMedia("(prefers-reduced-motion: reduce)").matches); } catch { return false; }
  });
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [showTutorial, setShowTutorial] = useState(() => {
    try { return localStorage.getItem("winterlight-tutorial-complete") !== "true"; } catch { return true; }
  });
  const [showShortcuts, setShowShortcuts] = useState(false);
  const [completion, setCompletion] = useState<{ experienceId: ExperienceId; durationSeconds: number; startedAt: string } | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const [status, setStatus] = useState<StumblemapStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [cameraState, setCameraState] = useState<"idle" | "starting" | "active" | "denied" | "unavailable" | "error">("idle");
  const [cameraMessage, setCameraMessage] = useState("Your camera is off. It will only activate after you provide consent.");
  const [cameraStream, setCameraStream] = useState<MediaStream | null>(null);
  const smartSpectra = useSmartSpectra(cameraStream, Boolean(status?.apiKeyConfigured));
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    if (videoRef.current && cameraStream) {
      videoRef.current.srcObject = cameraStream;
      void videoRef.current.play().catch(() => {
        setCameraMessage("The camera is active, but the preview could not start. Check your device permissions.");
      });
    }
  }, [cameraStream]);

  useEffect(() => {
    return () => {
      streamRef.current?.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    };
  }, []);

  useEffect(() => {
    window.stumblemap.getAppStatus()
      .then(setStatus)
      .catch(() => setStatus(null))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle("winterlight-reduced-motion", reducedMotion);
    try { localStorage.setItem("winterlight-reduced-motion", String(reducedMotion)); } catch { /* local preference is optional */ }
  }, [reducedMotion]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "?" && !event.repeat) setShowShortcuts(value => !value);
      if (event.key === "Escape") {
        if (showTutorial) setShowTutorial(false);
        else if (showShortcuts) setShowShortcuts(false);
        else if (completion) setCompletion(null);
        else if (["garden", "lantern", "flow", "movement"].includes(view)) {
          const active = worldState.activeSession;
          if (active) {
            setWorldState(current => endWorldSession(current, "interrupted"));
            setView("experience");
          }
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [view, worldState.activeSession, showTutorial, showShortcuts, completion]);

  useEffect(() => () => {
    void audioContextRef.current?.close();
    audioContextRef.current = null;
  }, []);

  function toggleAmbientSound() {
    if (audioContextRef.current) {
      void audioContextRef.current.close();
      audioContextRef.current = null;
      setSoundEnabled(false);
      return;
    }
    try {
      const AudioContextConstructor = window.AudioContext;
      const context = new AudioContextConstructor();
      const master = context.createGain();
      master.gain.value = 0.018;
      master.connect(context.destination);
      const low = context.createOscillator();
      const high = context.createOscillator();
      const lowGain = context.createGain();
      const highGain = context.createGain();
      low.type = "sine";
      low.frequency.value = 110;
      high.type = "sine";
      high.frequency.value = 164.81;
      lowGain.gain.value = 0.55;
      highGain.gain.value = 0.18;
      low.connect(lowGain).connect(master);
      high.connect(highGain).connect(master);
      low.start();
      high.start();
      audioContextRef.current = context;
      setSoundEnabled(true);
    } catch {
      setSoundEnabled(false);
    }
  }

  function finishExperience(nextView: View) {
    const active = worldState.activeSession;
    if (active) {
      const durationSeconds = Math.max(0, Math.floor((Date.now() - new Date(active.startedAt).getTime()) / 1000));
      setCompletion({ experienceId: active.experienceId, durationSeconds, startedAt: active.startedAt });
      setWorldState(current => endWorldSession(current, "completed"));
    }
    setView(nextView);
  }

  function dismissTutorial() {
    try { localStorage.setItem("winterlight-tutorial-complete", "true"); } catch { /* tutorial preference is optional */ }
    setShowTutorial(false);
  }

  async function startCamera() {
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraState("unavailable");
      setCameraMessage("Camera access is unavailable in this environment. Open STATE//PLAY in its Electron desktop window.");
      return;
    }

    setCameraState("starting");
    setCameraMessage("Requesting camera permission...");

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: "user" }
      });

      streamRef.current = stream;
      setCameraStream(stream);
      setCameraState("active");
      setCameraMessage("Camera preview is local. Frames are transmitted to Presage only while SmartSpectra processing is active. The app does not record or save video.");
    } catch (error) {
      const name = error instanceof DOMException ? error.name : "";

      if (name === "NotAllowedError" || name === "SecurityError") {
        setCameraState("denied");
        setCameraMessage("Camera permission was denied. Review camera permissions in your system settings and try again.");
      } else if (name === "NotFoundError" || name === "DevicesNotFoundError") {
        setCameraState("unavailable");
        setCameraMessage("No available camera was found. Connect a camera and try again.");
      } else {
        setCameraState("error");
        setCameraMessage("The camera could not be started. Check that it is connected and not being used by another application.");
      }
    }
  }

  function stopCamera() {
    streamRef.current?.getTracks().forEach(track => track.stop());
    streamRef.current = null;
    setCameraStream(null);
    setCameraState("idle");
    setCameraMessage("Camera stopped. All active camera tracks have been released.");
  }

  const navigation = [
    { id: "home" as const, label: "Discover", icon: Compass },
    { id: "sessions" as const, label: "Your journey", icon: Clock3 },
    { id: "camera" as const, label: "SmartSpectra", icon: Waves },
    { id: "settings" as const, label: "Settings", icon: Settings }
  ];

  const experiences = [
    {
      id: "unwind" as const,
      number: "01",
      name: "UNWIND",
      subtitle: "Find your quiet place.",
      description: "Wander through a living dreamscape of luminous gardens, gentle discoveries and breathing interactions.",
      mood: "A world to get lost in",
      icon: Sparkles,
      className: "unwind",
      status: "PLAYABLE"
    },
    {
      id: "focus" as const,
      number: "02",
      name: "FOCUS",
      subtitle: "Find your flow.",
      description: "Enter a space of thoughtful challenges, quiet momentum and uninterrupted exploration.",
      mood: "A space for clarity",
      icon: Target,
      className: "focus",
      status: "PLAYABLE"
    },
    {
      id: "energise" as const,
      number: "03",
      name: "ENERGISE",
      subtitle: "Move with purpose.",
      description: "Explore movement-led activities and small physical challenges that get you moving.",
      mood: "A spark of momentum",
      icon: Zap,
      className: "energise",
      status: "PLAYABLE"
    },
    {
      id: "sleep" as const,
      number: "04",
      name: "SLEEP",
      subtitle: "Let the day drift away.",
      description: "Follow soft light, quiet interactions and atmospheric journeys designed for winding down.",
      mood: "A gentler ending",
      icon: MoonStar,
      className: "sleep",
      status: "PLAYABLE"
    }
  ];

  const selectedExperience = experiences.find(item => item.id === selectedExperienceId)!;
  const worldStats = getWorldStats(worldState);
  const today = new Date().toDateString();
  const todaySeconds = worldState.sessions
    .filter(session => new Date(session.startedAt).toDateString() === today)
    .reduce((sum, session) => sum + session.durationSeconds, 0)
    + (worldState.activeSession && new Date(worldState.activeSession.startedAt).toDateString() === today
      ? Math.max(0, Math.floor((Date.now() - new Date(worldState.activeSession.startedAt).getTime()) / 1000))
      : 0);
  const winterTokens = worldState.sessions.filter(session => session.status === "completed").length + worldState.discoveries.length;
  const freshPulse = smartSpectra.pulseUpdatedAt !== null && Date.now() >= smartSpectra.pulseUpdatedAt && Date.now() - smartSpectra.pulseUpdatedAt <= 8000;
  const freshBreathing = smartSpectra.breathingUpdatedAt !== null && Date.now() >= smartSpectra.breathingUpdatedAt && Date.now() - smartSpectra.breathingUpdatedAt <= 8000;
  const hasStableSignal = (freshPulse && smartSpectra.pulseStable === true) || (freshBreathing && smartSpectra.breathingStable === true);
  const signalQualityLabel = smartSpectra.status === "error" ? "ERROR" : smartSpectra.status === "missing-key" ? "UNAVAILABLE" : smartSpectra.status !== "processing" ? "OFF" : hasStableSignal ? "GOOD" : (freshPulse || freshBreathing) ? "ACQUIRING" : "WAITING";

  const experienceDetails: Record<ExperienceId, { title: string; introduction: string; purpose: string; activities: string[]; signal: string; availability: string }> = {
    unwind: {
      title: "Enter the Dream Garden.",
      introduction: "A living landscape of luminous plants, hidden paths and quiet discoveries. Take your time. There is no destination you need to reach.",
      purpose: "Create space to slow down and explore at your own pace.",
      activities: ["Explore an evolving garden", "Discover hidden natural details", "Experience gentle breathing interactions"],
      signal: "Optional pulse and breathing measurements can support adaptive interactions.",
      availability: "PLAYABLE 3D WORLD PROTOTYPE"
    },
    focus: {
      title: "Find your flow.",
      introduction: "A quieter space for thoughtful challenges. Follow patterns, solve puzzles and give one thing your attention.",
      purpose: "Offer structured, engaging activities that encourage sustained attention.",
      activities: ["Pattern-based puzzles", "Progressive challenges", "Focused session structure"],
      signal: "Optional physiological measurements may inform session adaptation. They do not measure concentration.",
      availability: "PLAYABLE EXPERIENCE"
    },
    energise: {
      title: "Move with purpose.",
      introduction: "A world built around movement, momentum and small physical challenges. Get ready to move, one activity at a time.",
      purpose: "Make movement preparation approachable and engaging.",
      activities: ["Guided warm-up prompts", "Interactive movement activities", "Short physical challenges"],
      signal: "Movement activities are the focus. Camera measurements are optional.",
      availability: "PLAYABLE EXPERIENCE"
    },
    sleep: {
      title: "Let the day drift away.",
      introduction: "Follow soft light through a quieter world. Gentle interactions and atmospheric journeys create room to wind down.",
      purpose: "Provide a calm, low-stimulation end-of-day experience.",
      activities: ["Quiet exploration", "Soft visual journeys", "Ambient wind-down interactions"],
      signal: "Optional measurements may support session context, not determine sleep or emotional state.",
      availability: "PLAYABLE EXPERIENCE"
    }
  };

  function navigate(nextView: View) {
    if (["garden", "lantern", "flow", "movement"].includes(view) && nextView !== view) {
      setWorldState(current => endWorldSession(current, "interrupted"));
    }
    setView(nextView);
  }

  function openExperience(id: ExperienceId) {
    setSelectedExperienceId(id);
    setView("experience");
  }

  function startDreamGarden() {
    setWorldState(current => startWorldSession(current, "unwind"));
    setView("garden");
  }

  function exitDreamGarden() {
    finishExperience("experience");
  }

  function startLanternJourney() {
    setWorldState(current => startWorldSession(current, "sleep"));
    setView("lantern");
  }

  function exitLanternJourney() {
    finishExperience("experience");
  }

  function startFlowState() {
    setWorldState(current => startWorldSession(current, "focus"));
    setView("flow");
  }

  function exitFlowState() {
    finishExperience("experience");
  }

  function startMovementQuest() {
    setWorldState(current => startWorldSession(current, "energise"));
    setView("movement");
  }

  function exitMovementQuest() {
    finishExperience("experience");
  }

  return (
    <div className="state-shell">
      <aside className="state-sidebar">
        <button className="state-brand" onClick={() => navigate("home")}>
          <span className="state-brand-symbol"><Activity size={21} /></span>
          <span className="state-brand-copy">
            <strong>STATE<span>//</span>PLAY</strong>
            <small>WINTERLIGHT FESTIVAL</small>
          </span>
        </button>

        <div className="state-nav-label">YOUR SPACE</div>
        <nav className="state-navigation">
          {navigation.map(item => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                className={`state-nav-item ${view === item.id ? "active" : ""}`}
                onClick={() => navigate(item.id)}
              >
                <Icon size={18} />
                <span>{item.label}</span>
                {view === item.id && <span className="state-nav-active" />}
              </button>
            );
          })}
        </nav>

        <div className="state-sidebar-bottom">
          <div className="state-privacy-card">
            <ShieldCheck size={19} />
            <strong>Your space. Your choice.</strong>
            <p>Measurements are voluntary. Your camera stays off until you choose otherwise.</p>
            <button onClick={() => navigate("settings")}>Privacy and settings <ArrowUpRight size={14} /></button>
          </div>
          <div className="state-version">
            <span className="state-live-dot" />
            <span>LOCAL EXPERIENCE</span>
            <span>v{status?.appVersion ?? "1.0.0"}</span>
          </div>
        </div>
      </aside>

      <main className="state-main">
        <header className="state-topbar">
          <div className="state-breadcrumb">
            <span>STATE//PLAY</span>
            <ChevronRight size={14} />
            <strong>{view === "experience" ? selectedExperience.name : view === "garden" ? "Dream Garden" : view === "lantern" ? "Lantern Journey" : view === "flow" ? "Flow State" : view === "movement" ? "Movement Quest" : navigation.find(item => item.id === view)?.label}</strong>
          </div>
          <div className="state-topbar-right">
            <span className={`winterlight-signal-status signal-${smartSpectra.status}`} title="SmartSpectra status: based on SDK processing state"><i /> SIGNAL {signalQualityLabel}</span>
            <span className="state-presence"><i /> WINTERLIGHT FESTIVAL</span>
            <button className={`winter-tool-button ${soundEnabled ? "is-active" : ""}`} onClick={toggleAmbientSound} aria-pressed={soundEnabled} title="Toggle gentle ambient tone">{soundEnabled ? "SOUND ON" : "SOUND OFF"}</button>
            <button className={`winter-tool-button ${reducedMotion ? "is-active" : ""}`} onClick={() => setReducedMotion(value => !value)} aria-pressed={reducedMotion} title="Toggle reduced motion">REDUCED MOTION {reducedMotion ? "ON" : "OFF"}</button>
            <button className="state-icon-button" onClick={() => setShowShortcuts(value => !value)} aria-label="Keyboard shortcuts">?</button>
            <button className="state-icon-button" onClick={() => navigate("settings")} aria-label="Settings">
              <Settings size={18} />
            </button>
          </div>
        </header>

        {view === "home" && (
          <div className="state-home">
            <section className="state-welcome">
              <div className="state-welcome-copy">
                <div className="state-eyebrow"><span /> WELCOME TO WINTERLIGHT</div>
                <h1>Find your <em>winterlight.</em><br />Play your way.</h1>
                <p>Four winter worlds. One growing festival. Find the space that feels right for this moment.</p>
                <button className="state-primary-button" onClick={() => navigate("camera")}>
                  Connect your signals <ArrowUpRight size={17} />
                </button>
              </div>
              <div className="state-orbit-art" aria-hidden="true">
                <div className="state-orbit state-orbit-one" />
                <div className="state-orbit state-orbit-two" />
                <div className="state-orbit state-orbit-three" />
                <div className="state-orbit-core"><Sparkles size={34} /></div>
                <span className="state-orbit-star star-one">✦</span>
                <span className="state-orbit-star star-two">✧</span>
                <span className="state-orbit-star star-three">·</span>
              </div>
              <div className="state-welcome-index">A WINTER FESTIVAL OF PLAY <span>— 001</span></div>
            </section>

            <section className="winterlight-daily">
              <div className="winterlight-daily-mark">✦</div>
              <div className="winterlight-daily-copy">
                <span className="state-eyebrow">TODAY AT THE WINTERLIGHT FESTIVAL</span>
                <h2>The daily glow</h2>
                <p>Spend two minutes in any world to kindle today's lantern. Your progress is saved on this device.</p>
                <div className="winterlight-progress"><span style={{ width: `${Math.min(100, Math.round((todaySeconds / 120) * 100))}%` }} /></div>
                <small>{Math.min(120, todaySeconds)} / 120 seconds · {todaySeconds >= 120 ? "DAILY LANTERN LIT" : "KEEP EXPLORING"}</small>
              </div>
              <div className="winterlight-daily-flame">{todaySeconds >= 120 ? "✧" : "❄"}</div>
            </section>

            <section className="winterlight-unlocks">
              <div>
                <span className="state-eyebrow">FESTIVAL COLLECTION</span>
                <h2>Your winter keepsakes</h2>
                <p>Earn a snowflake for each completed session and each new discovery.</p>
              </div>
              <div className={`winterlight-tree ${winterTokens >= 5 ? "tree-full" : winterTokens >= 3 ? "tree-mid" : winterTokens >= 1 ? "tree-small" : ""}`} aria-label={`Festival tree decoration, ${winterTokens} keepsakes earned`}>
                <i className="tree-star">✦</i><i className="tree-topper" />
                <i className="tree-layer tree-layer-one" /><i className="tree-layer tree-layer-two" /><i className="tree-layer tree-layer-three" />
                <i className="tree-ornament ornament-one" /><i className="tree-ornament ornament-two" /><i className="tree-ornament ornament-three" />
                <i className="tree-trunk" />
              </div>
              <div className="winterlight-keepsakes">
                <span className={winterTokens >= 1 ? "unlocked" : ""}>❄ <small>Snowglobe · 1</small></span>
                <span className={winterTokens >= 3 ? "unlocked" : ""}>🏮 <small>Lantern · 3</small></span>
                <span className={winterTokens >= 5 ? "unlocked" : ""}>🎄 <small>Festival tree · 5</small></span>
              </div>
            </section>

            <section className="state-experiences">
              <div className="state-section-heading">
                <div>
                  <div className="state-eyebrow">EXPLORE THE WINTER WORLDS</div>
                  <h2>Where will the snow take you?</h2>
                </div>
                <span>FOUR PATHS · ONE WORLD</span>
              </div>

              <article className="state-featured-experience state-selectable" role="button" tabIndex={0} onClick={() => openExperience("unwind")} onKeyDown={event => { if (event.key === "Enter" || event.key === " ") openExperience("unwind"); }}>
                <div className="state-featured-art">
                  <div className="state-featured-glow" />
                  <div className="state-featured-moon" />
                  <div className="state-featured-horizon" />
                  <div className="state-featured-plant plant-one" />
                  <div className="state-featured-plant plant-two" />
                  <div className="state-featured-plant plant-three" />
                  <span className="state-featured-art-label">THE FIRST WORLD</span>
                </div>
                <div className="state-featured-copy">
                  <div className="state-experience-overline"><span>01</span> FEATURED EXPERIENCE</div>
                  <h3>UNWIND</h3>
                  <h4>Enter the Dream Garden.</h4>
                  <p>A living, endless garden filled with glowing discoveries, gentle movement and room to breathe.</p>
                  <div className="state-featured-bottom">
                    <span><Sparkles size={14} /> A LITTLE WINTER WONDER</span>
                    <span className="state-development-tag">PLAYABLE NOW</span>
                  </div>
                </div>
              </article>

              <div className="state-experience-grid">
                {experiences.slice(1).map(experience => {
                  const Icon = experience.icon;
                  return (
                    <article className={`state-experience-card state-selectable ${experience.className}`} key={experience.name} role="button" tabIndex={0} onClick={() => openExperience(experience.id)} onKeyDown={event => { if (event.key === "Enter" || event.key === " ") openExperience(experience.id); }}>
                      <div className="state-card-top">
                        <span>{experience.number} / EXPERIENCE</span>
                        <Icon size={20} />
                      </div>
                      <div className="state-card-art">
                        <div className="state-card-art-shape" />
                        <div className="state-card-art-orbit" />
                      </div>
                      <div className="state-card-copy">
                        <h3>{experience.name}</h3>
                        <h4>{experience.subtitle}</h4>
                        <p>{experience.description}</p>
                      </div>
                      <div className="winterlight-card-progress">
                        <span>{worldState.experiences[experience.id].visits > 0 ? `${worldState.experiences[experience.id].visits} visits` : "A fresh path"}</span>
                        <i><b style={{ width: `${worldState.experiences[experience.id].visits > 0 ? Math.min(100, worldState.experiences[experience.id].visits * 18) : 0}%` }} /></i>
                      </div>
                      <div className="state-card-bottom">
                        <span>{experience.mood}</span>
                        <span className="state-coming-tag">{experience.status}</span>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>

            <section className="state-world-note">
              <div className="state-world-note-icon"><Compass size={19} /></div>
              <div>
                <strong>One world. Many ways to experience it.</strong>
                <p>Your journey connects every experience through shared progress and a world that grows with you.</p>
              </div>
              <span>STATE//PLAY</span>
            </section>
          </div>
        )}

        {view === "experience" && (
          <div className={`state-secondary state-experience-detail ${selectedExperience.className}`}>
            <button className="state-experience-back" onClick={() => navigate("home")}>
              <ChevronRight size={15} /> BACK TO DISCOVER
            </button>

            <div className="state-detail-hero">
              <div className="state-detail-art">
                <div className="state-detail-art-glow" />
                <div className="state-detail-art-orbit" />
                <div className="state-detail-art-core">
                  <selectedExperience.icon size={39} />
                </div>
                <span>{selectedExperience.number} / STATE//PLAY WORLD</span>
              </div>
              <div className="state-detail-copy">
                <div className="state-eyebrow">YOUR NEXT EXPERIENCE</div>
                <div className="state-detail-name">{selectedExperience.name}</div>
                <h1>{experienceDetails[selectedExperience.id].title}</h1>
                <p className="state-secondary-description">{experienceDetails[selectedExperience.id].introduction}</p>
                <div className="state-detail-status">{experienceDetails[selectedExperience.id].availability}</div>
                {selectedExperience.id === "unwind" ? (
                  <button className="state-primary-button state-detail-launch" onClick={startDreamGarden}>
                    <Sparkles size={16} /> ENTER DREAM GARDEN
                  </button>
                ) : selectedExperience.id === "focus" ? (
                  <button className="state-primary-button state-detail-launch" onClick={startFlowState}>
                    <Target size={16} /> ENTER FLOW STATE
                  </button>
                ) : selectedExperience.id === "energise" ? (
                  <button className="state-primary-button state-detail-launch" onClick={startMovementQuest}>
                    <Zap size={16} /> ENTER MOVEMENT QUEST
                  </button>
                ) : (
                  <button className="state-primary-button state-detail-launch" onClick={startLanternJourney}>
                    <MoonStar size={16} /> ENTER LANTERN JOURNEY
                  </button>
                )}
              </div>
            </div>

            <div className="state-detail-sections">
              <section className="state-detail-panel">
                <div className="state-eyebrow">THE INTENTION</div>
                <h2>What this space is for</h2>
                <p>{experienceDetails[selectedExperience.id].purpose}</p>
              </section>
              <section className="state-detail-panel">
                <div className="state-eyebrow">WHAT TO EXPECT</div>
                <h2>Inside this experience</h2>
                <ul>
                  {experienceDetails[selectedExperience.id].activities.map(activity => (
                    <li key={activity}><Sparkles size={15} />{activity}</li>
                  ))}
                </ul>
              </section>
              <section className="state-detail-panel state-detail-signal">
                <div className="state-eyebrow">OPTIONAL SMARTSPECTRA INTEGRATION</div>
                <h2>Your signals, your choice.</h2>
                <p>{experienceDetails[selectedExperience.id].signal}</p>
                <button onClick={() => navigate("camera")}>Explore SmartSpectra <ArrowUpRight size={15} /></button>
              </section>
            </div>
          </div>
        )}

        {view === "garden" && (
          <DreamGarden
            initialDiscoveries={worldState.discoveries}
            onDiscovery={id => setWorldState(current => recordWorldDiscovery(current, id))}
            onExit={exitDreamGarden}
            signal={smartSpectra}
            onStopSignals={stopCamera}
            onConnectSignals={() => navigate("camera")}
          />
        )}

        {view === "lantern" && (
          <LanternJourney
            signal={smartSpectra}
            onExit={exitLanternJourney}
          />
        )}

        {view === "flow" && (
          <FlowState signal={smartSpectra} onExit={exitFlowState} />
        )}

        {view === "movement" && (
          <MovementQuest signal={smartSpectra} onExit={exitMovementQuest} />
        )}

        {view === "camera" && (
          <div className="state-secondary">
            <div className="state-eyebrow">YOUR SIGNALS / OPTIONAL CONNECTION</div>
            <h1>Connect at<br /><em>your own pace.</em></h1>
            <p className="state-secondary-description">
              SmartSpectra can provide pulse and breathing measurements to support adaptive experiences. Camera access is optional and always participant-controlled.
            </p>

            <div className="camera-consent-panel">
              <div className="camera-panel-heading">
                <div className="camera-panel-icon"><Camera size={21} /></div>
                <div>
                  <div className="eyebrow">VOLUNTARY CAMERA ACCESS</div>
                  <h2>You're in control.</h2>
                </div>
                <span className={`camera-state-pill camera-state-${cameraState}`}>
                  <span />
                  {cameraState === "active" ? "CAMERA ACTIVE" : cameraState === "starting" ? "STARTING" : cameraState === "denied" ? "PERMISSION DENIED" : cameraState === "unavailable" ? "UNAVAILABLE" : cameraState === "error" ? "ERROR" : "CAMERA OFF"}
                </span>
              </div>

              <div className="camera-preview">
                {cameraStream ? (
                  <video ref={videoRef} autoPlay playsInline muted />
                ) : (
                  <div className="camera-preview-placeholder">
                    <div className="camera-preview-icon"><Camera size={32} /></div>
                    <strong>Camera preview is inactive</strong>
                    <span>No camera is accessed until you explicitly consent.</span>
                  </div>
                )}
              </div>

              <div className="camera-message">
                <ShieldCheck size={17} />
                <span>{cameraMessage}</span>
              </div>

              <div className="camera-consent-details">
                <div>
                  <strong>What happens when you consent?</strong>
                  <p>The app requests camera access and displays a temporary preview. If you start SmartSpectra processing, camera frames are transmitted to Presage for physiological signal processing.</p>
                </div>
                <ul>
                  <li>Camera remains off until you press the consent button.</li>
                  <li>The app does not record or save video or audio.</li>
                  <li>Camera frames are sent to Presage only when SmartSpectra processing starts.</li>
                  <li>You can stop camera access at any time.</li>
                </ul>
              </div>

              <div className="camera-actions">
                <button className="camera-consent-button" onClick={startCamera} disabled={cameraState === "starting" || cameraState === "active"}>
                  <Camera size={17} />
                  {cameraState === "starting" ? "Requesting permission..." : cameraState === "active" ? "Camera is active" : "I consent — enable camera"}
                </button>
                {cameraState === "active" && <button className="camera-stop-button" onClick={stopCamera}>Stop camera</button>}
                {(cameraState === "denied" || cameraState === "unavailable" || cameraState === "error") && (
                  <button className="camera-stop-button" onClick={() => {
                    setCameraState("idle");
                    setCameraMessage("You can try requesting camera access again.");
                  }}>Try again</button>
                )}
              </div>
            </div>

            <SmartSpectraPanel state={smartSpectra} />

            <div className="camera-privacy-note">
              <LockKeyhole size={15} />
              <span>SmartSpectra uses camera frames to produce research measurements. No medical diagnosis or emotional-state assessment is performed.</span>
            </div>
          </div>
        )}

        {view === "sessions" && (
          <div className="state-secondary state-journey-page">
            <div className="state-eyebrow">YOUR WORLD / HISTORY</div>
            <h1>Your journey<br /><em>takes shape.</em></h1>
            <p className="state-secondary-description">Every visit becomes part of your personal world. Your progress is saved locally on this device.</p>

            <div className="state-journey-stats">
              <article className="state-journey-stat">
                <span>TOTAL VISITS</span>
                <strong>{worldStats.totalVisits}</strong>
                <small>Experience sessions started</small>
              </article>
              <article className="state-journey-stat">
                <span>TIME EXPLORED</span>
                <strong>{formatWorldDuration(worldStats.totalSeconds)}</strong>
                <small>Across all experiences</small>
              </article>
              <article className="state-journey-stat">
                <span>WORLDS DISCOVERED</span>
                <strong>{worldStats.discoveredWorlds}<i> / {worldStats.totalWorlds}</i></strong>
                <small>At least one visit recorded</small>
              </article>
            </div>

            <section className="state-journey-section">
              <div className="state-journey-heading">
                <div>
                  <div className="state-eyebrow">YOUR EXPERIENCES</div>
                  <h2>Places you've visited</h2>
                </div>
                <span>SHARED WORLD PROGRESS</span>
              </div>
              <div className="state-journey-worlds">
                {experiences.map(experience => {
                  const progress = worldState.experiences[experience.id];
                  const Icon = experience.icon;
                  return (
                    <article className={`state-journey-world ${experience.className}`} key={experience.id}>
                      <div className="state-journey-world-icon"><Icon size={19} /></div>
                      <div className="state-journey-world-copy">
                        <strong>{experience.name}</strong>
                        <span>{progress.visits > 0 ? `${progress.visits} ${progress.visits === 1 ? "visit" : "visits"}` : "Not visited yet"}</span>
                      </div>
                      <div className="state-journey-world-time">{formatWorldDuration(progress.totalSeconds)}</div>
                      <span className={`state-journey-discovery ${progress.visits > 0 ? "is-discovered" : ""}`}>
                        {progress.visits > 0 ? "DISCOVERED" : "UNDISCOVERED"}
                      </span>
                    </article>
                  );
                })}
              </div>
            </section>

            <section className="state-journey-section">
              <div className="state-journey-heading">
                <div>
                  <div className="state-eyebrow">RECENT ACTIVITY</div>
                  <h2>Your session history</h2>
                </div>
                <span>LAST 8 SESSIONS</span>
              </div>
              {worldStats.recentSessions.length > 0 ? (
                <div className="state-journey-history">
                  {worldStats.recentSessions.map(session => {
                    const experience = experiences.find(item => item.id === session.experienceId);
                    return (
                      <article className="state-journey-session" key={session.id}>
                        <div className="state-journey-session-mark"><Clock3 size={17} /></div>
                        <div className="state-journey-session-copy">
                          <strong>{experience?.name ?? session.experienceId}</strong>
                          <span>{new Date(session.startedAt).toLocaleString()}</span>
                        </div>
                        <span className="state-journey-session-duration">{formatWorldDuration(session.durationSeconds)}</span>
                        <span className="state-journey-session-status">{session.status === "interrupted" ? "INTERRUPTED" : "SESSION ENDED"}</span>
                      </article>
                    );
                  })}
                </div>
              ) : (
                <div className="state-journey-empty">
                  <div className="state-empty-symbol"><Clock3 size={25} /></div>
                  <h3>Your story starts with a first visit.</h3>
                  <p>Choose an experience from Discover. Your visits and session history will appear here.</p>
                  <button className="state-primary-button" onClick={() => navigate("home")}>Explore your world <ArrowUpRight size={16} /></button>
                </div>
              )}
            </section>
            <p className="state-journey-storage"><ShieldCheck size={15} /> Your journey is stored locally in this app. It is not uploaded to an account or server.</p>
          </div>
        )}

        {view === "settings" && (
          <div className="state-secondary">
            <div className="state-eyebrow">YOUR SPACE / CONTROL</div>
            <h1>Your festival,<br /><em>your rules.</em></h1>
            <p className="state-secondary-description">Manage local environment details, optional connections and privacy.</p>
            <div className="settings-list">
              <div className="settings-row">
                <div className="settings-icon"><Activity size={19} /></div>
                <div>
                  <strong>Application environment</strong>
                  <span>{status?.platform ?? "Loading"} · Local desktop application</span>
                </div>
                <span className="settings-value">LOCAL</span>
              </div>
              <div className="settings-row">
                <div className="settings-icon"><Waves size={19} /></div>
                <div>
                  <strong>SmartSpectra credentials</strong>
                  <span>Credential presence only; the secret is never exposed to the frontend.</span>
                </div>
                <span className={`settings-value ${status?.apiKeyConfigured ? "value-good" : ""}`}>
                  {loading ? "CHECKING" : status?.apiKeyConfigured ? "CONFIGURED" : "NOT FOUND"}
                </span>
              </div>
              <div className="settings-row">
                <div className="settings-icon"><Camera size={19} /></div>
                <div>
                  <strong>Camera access</strong>
                  <span>Camera access requires explicit participant consent.</span>
                </div>
                <span className="settings-value">{cameraState === "active" ? "ACTIVE" : "OFF"}</span>
              </div>
              <div className="settings-row">
                <div className="settings-icon"><Sparkles size={19} /></div>
                <div><strong>Reduced motion</strong><span>Reduce decorative movement and transitions.</span></div>
                <button className="winter-settings-toggle" onClick={() => setReducedMotion(value => !value)}>{reducedMotion ? "ON" : "OFF"}</button>
              </div>
              <div className="settings-row">
                <div className="settings-icon"><Waves size={19} /></div>
                <div><strong>Ambient tone</strong><span>Optional, locally generated low-volume background tone.</span></div>
                <button className="winter-settings-toggle" onClick={toggleAmbientSound}>{soundEnabled ? "ON" : "OFF"}</button>
              </div>
              <div className="settings-row">
                <div className="settings-icon"><ShieldCheck size={19} /></div>
                <div>
                  <strong>Data and privacy</strong>
                  <span>Your experience visits and session history are saved locally on this device.</span>
                </div>
                <span className="settings-value">LOCAL FIRST</span>
              </div>
            </div>
          </div>
        )}
        {showTutorial && (
          <div className="winterlight-overlay" role="dialog" aria-modal="true" aria-labelledby="winterlight-tutorial-title">
            <section className="winterlight-modal">
              <div className="winterlight-modal-symbol">❄</div>
              <span className="state-eyebrow">A LITTLE GUIDE TO THE FESTIVAL</span>
              <h2 id="winterlight-tutorial-title">Welcome to Winterlight.</h2>
              <p>Four playable worlds, a shared journey and small keepsakes to collect along the way.</p>
              <ul>
                <li><strong>Explore:</strong> choose UNWIND, FOCUS, ENERGISE or SLEEP.</li>
                <li><strong>Collect:</strong> discover hidden details and complete sessions to earn snowflakes.</li>
                <li><strong>Make it yours:</strong> adjust sound and reduced motion whenever you like.</li>
                <li><strong>Optional signals:</strong> camera access stays off until you explicitly consent on the SmartSpectra page.</li>
              </ul>
              <button className="state-primary-button" onClick={dismissTutorial}>ENTER THE FESTIVAL <Sparkles size={16} /></button>
              <button className="winterlight-text-button" onClick={dismissTutorial}>Skip guide</button>
            </section>
          </div>
        )}

        {showShortcuts && (
          <div className="winterlight-overlay" role="dialog" aria-modal="true" aria-labelledby="winterlight-shortcuts-title">
            <section className="winterlight-modal winterlight-shortcuts">
              <button className="winterlight-modal-close" onClick={() => setShowShortcuts(false)} aria-label="Close shortcuts">×</button>
              <span className="state-eyebrow">QUICK CONTROLS</span>
              <h2 id="winterlight-shortcuts-title">Keyboard shortcuts</h2>
              <p><kbd>?</kbd> Toggle this guide</p>
              <p><kbd>Esc</kbd> Close this guide or leave the active world</p>
              <p>Each world also shows its own movement and interaction controls before play.</p>
            </section>
          </div>
        )}

        {completion && (
          <div className="winterlight-overlay" role="dialog" aria-modal="true" aria-labelledby="winterlight-complete-title">
            <section className="winterlight-modal winterlight-completion">
              <div className="winterlight-modal-symbol">✧</div>
              <span className="state-eyebrow">A SESSION COMPLETE</span>
              <h2 id="winterlight-complete-title">A little more light.</h2>
              <p>You spent {formatWorldDuration(completion.durationSeconds)} in {experiences.find(item => item.id === completion.experienceId)?.name ?? "your world"}.</p>
              <div className="winterlight-completion-reward">❄ <strong>+1 snowflake</strong><span>Added to your festival collection</span></div>
              <button className="state-primary-button" onClick={() => setCompletion(null)}>BACK TO THE FESTIVAL <Sparkles size={16} /></button>
            </section>
          </div>
        )}
      </main>
    </div>
  );
}

export default App;
