import { SmartSpectraPanel } from "./SmartSpectraPanel";
import { DreamGarden } from "./DreamGarden";

import { useEffect, useRef, useState } from "react";
import {
  Activity,
  ArrowDownRight,
  ArrowUpRight,
  Camera,
  ChevronRight,
  CircleHelp,
  Clock3,
  Database,
  Fingerprint,
  FlaskConical,
  LayoutDashboard,
  LockKeyhole,
  Radio,
  Settings,
  ShieldCheck,
  Sparkles,
  Waves,
  Video
} from "lucide-react";

type View = "dashboard" | "sessions" | "settings" | "camera" | "dream-garden";

function App() {
  const [view, setView] = useState<View>("dashboard");
  const [status, setStatus] = useState<StumblemapStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [cameraState, setCameraState] = useState<"idle" | "starting" | "active" | "denied" | "unavailable" | "error">("idle");
  const [cameraMessage, setCameraMessage] = useState("Your camera is off. It will only activate after you provide consent.");
  const [cameraStream, setCameraStream] = useState<MediaStream | null>(null);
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
      setCameraMessage("Camera preview is active locally. No video is being recorded or transmitted.");
    } catch (error) {
      const name = error instanceof DOMException ? error.name : "";

      if (name === "NotAllowedError" || name === "SecurityError") {
        setCameraState("denied");
        setCameraMessage("Camera permission was denied. You can review camera permissions in your system settings and try again.");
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

  useEffect(() => {
    window.stumblemap.getAppStatus()
      .then(setStatus)
      .catch(() => setStatus(null))
      .finally(() => setLoading(false));
  }, []);

  const navigation = [
    { id: "dashboard" as const, label: "Overview", icon: LayoutDashboard },
    { id: "dream-garden" as const, label: "Dream Garden", icon: Sparkles },
    { id: "sessions" as const, label: "Research sessions", icon: FlaskConical },
    { id: "settings" as const, label: "Settings", icon: Settings },
    { id: "camera" as const, label: "Camera readiness", icon: Camera }
  ];

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">
            <Activity size={21} strokeWidth={2.2} />
          </div>
          <div>
            <div className="brand-name">STATE//PLAY</div>
            <div className="brand-subtitle">PLAY / FEEL / RETURN</div>
          </div>
        </div>

        <div className="workspace-label">WORKSPACE</div>

        <nav className="navigation">
          {navigation.map(item => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                className={`nav-item ${view === item.id ? "active" : ""}`}
                onClick={() => setView(item.id)}
              >
                <Icon size={18} />
                <span>{item.label}</span>
                {view === item.id && <div className="nav-indicator" />}
              </button>
            );
          })}
        </nav>

        <div className="sidebar-spacer" />

        <div className="sidebar-card">
          <div className="sidebar-card-icon">
            <ShieldCheck size={17} />
          </div>
          <div className="sidebar-card-title">Privacy first</div>
          <div className="sidebar-card-description">
            Participant-controlled research. Local-first data handling.
          </div>
          <button className="sidebar-card-link" onClick={() => setView("settings")}>
            Privacy settings <ChevronRight size={14} />
          </button>
        </div>

        <div className="sidebar-footer">
          <div className="avatar">S</div>
          <div className="profile-text">
            <div className="profile-name">Research workspace</div>
            <div className="profile-role">LOCAL ENVIRONMENT</div>
          </div>
          <button className="icon-button" onClick={() => setView("settings")}>
            <Settings size={17} />
          </button>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div className="breadcrumb">
            <span>Workspace</span>
            <ChevronRight size={14} />
            <strong>
              {view === "dashboard" ? "Overview" :
                view === "sessions" ? "Research sessions" : view === "camera" ? "Camera readiness" : "Settings"}
            </strong>
          </div>
          <div className="topbar-right">
            <div className="environment-pill">
              <span className="environment-dot" />
              LOCAL ENVIRONMENT
            </div>
            <button className="icon-button help-button" title="About STATE//PLAY">
              <CircleHelp size={18} />
            </button>
          </div>
        </header>

        {view === "dream-garden" && <DreamGarden />}

        {view === "dashboard" && (
          <div className="page">
            <div className="page-heading">
              <div>
                <div className="eyebrow">RESEARCH WORKSPACE / 01</div>
                <h1>Understand the moments<br />users <span>stumble.</span></h1>
                <p className="page-description">
                  Investigate interface friction by bringing human interaction
                  events and voluntary physiological signals into one research timeline.
                </p>
              </div>
              <div className="heading-decoration">
                <div className="decoration-ring ring-one" />
                <div className="decoration-ring ring-two" />
                <Activity size={35} />
              </div>
            </div>

            <div className="status-banner">
              <div className="status-icon">
                <Radio size={19} />
              </div>
              <div className="status-copy">
                <strong>Research system initialized</strong>
                <span>
                  {loading ? "Checking local configuration..." :
                    status?.apiKeyConfigured
                      ? "SmartSpectra credentials detected. Live measurement integration is the next milestone."
                      : "SmartSpectra credentials not detected. Check your local environment configuration."}
                </span>
              </div>
              <div className="status-tag">
                <span className="status-dot" />
                {loading ? "CHECKING" : "FOUNDATION"}
              </div>
            </div>

            <div className="section-heading">
              <div>
                <div className="eyebrow">YOUR WORKSPACE</div>
                <h2>Research at a glance</h2>
              </div>
              <span className="section-meta">LIVE DATA NOT YET CONNECTED</span>
            </div>

            <div className="metric-grid">
              <div className="metric-card">
                <div className="metric-top">
                  <span>Research sessions</span>
                  <div className="metric-icon purple"><FlaskConical size={18} /></div>
                </div>
                <div className="metric-value">00</div>
                <div className="metric-foot">No sessions recorded yet</div>
              </div>
              <div className="metric-card">
                <div className="metric-top">
                  <span>Signal streams</span>
                  <div className="metric-icon cyan"><Waves size={18} /></div>
                </div>
                <div className="metric-value">00</div>
                <div className="metric-foot">Awaiting SDK integration</div>
              </div>
              <div className="metric-card">
                <div className="metric-top">
                  <span>Interaction events</span>
                  <div className="metric-icon orange"><Fingerprint size={18} /></div>
                </div>
                <div className="metric-value">00</div>
                <div className="metric-foot">Recorder not yet configured</div>
              </div>
              <div className="metric-card">
                <div className="metric-top">
                  <span>Research insights</span>
                  <div className="metric-icon green"><Sparkles size={18} /></div>
                </div>
                <div className="metric-value">00</div>
                <div className="metric-foot">No observations generated</div>
              </div>
            </div>

            <div className="content-grid">
              <section className="panel timeline-panel">
                <div className="panel-heading">
                  <div>
                    <div className="eyebrow">SIGNAL EXPLORER</div>
                    <h3>Research timeline</h3>
                  </div>
                  <div className="not-connected"><span /> NOT CONNECTED</div>
                </div>
                <div className="empty-chart">
                  <div className="chart-decoration">
                    <div className="chart-circle"><Activity size={27} /></div>
                    <div className="chart-orbit orbit-a" />
                    <div className="chart-orbit orbit-b" />
                  </div>
                  <strong>Your research timeline starts here</strong>
                  <span>
                    Live physiological measurements and interaction events
                    will appear together once a session is running.
                  </span>
                  <div className="chart-legend">
                    <span><i className="legend-pulse" /> Pulse</span>
                    <span><i className="legend-breath" /> Breathing</span>
                    <span><i className="legend-event" /> Interaction events</span>
                  </div>
                </div>
              </section>

              <section className="panel setup-panel">
                <div className="panel-heading">
                  <div>
                    <div className="eyebrow">GET STARTED</div>
                    <h3>Build your first study</h3>
                  </div>
                  <div className="setup-count">01 / 04</div>
                </div>
                <div className="setup-list">
                  <div className="setup-item completed">
                    <div className="setup-check"><ShieldCheck size={16} /></div>
                    <div>
                      <strong>Workspace initialized</strong>
                      <span>Application foundation created</span>
                    </div>
                    <ArrowUpRight size={15} />
                  </div>
                  <div
                    className="setup-item"
                    role="button"
                    tabIndex={0}
                    onClick={() => setView("camera")}
                    onKeyDown={event => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        setView("camera");
                      }
                    }}
                  >
                    <div className="setup-number">02</div>
                    <div>
                      <strong>Connect SmartSpectra</strong>
                      <span>Open camera consent and live signal setup</span>
                    </div>
                    <ArrowDownRight size={15} />
                  </div>
                  <div className="setup-item">
                    <div className="setup-number">03</div>
                    <div>
                      <strong>Configure a test interface</strong>
                      <span>Define participant tasks and events</span>
                    </div>
                    <ArrowDownRight size={15} />
                  </div>
                  <div className="setup-item">
                    <div className="setup-number">04</div>
                    <div>
                      <strong>Run your first session</strong>
                      <span>Explore synchronized observations</span>
                    </div>
                    <ArrowDownRight size={15} />
                  </div>
                </div>
              </section>
            </div>

            <div className="bottom-note">
              <LockKeyhole size={14} />
              <span>Designed for voluntary, participant-controlled research. No medical or emotional-state claims.</span>
              <span className="bottom-note-version">STATE//PLAY {status?.appVersion ?? "1.0.0"}</span>
            </div>
          </div>
        )}

        {view === "camera" && (
          <div className="page secondary-page camera-page">
            <div className="eyebrow">PARTICIPANT PRIVACY / 02</div>
            <h1>Camera readiness<span>.</span></h1>
            <p className="page-description">
              Camera access is optional and participant-controlled. SmartSpectra processing sends camera frames to Presage for physiological signal processing. STATE//PLAY does not record or save video.
            </p>

            <div className="camera-consent-panel">
              <div className="camera-panel-heading">
                <div className="camera-panel-icon"><Video size={21} /></div>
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
                  <p>STATE//PLAY requests camera access and displays a temporary preview. If you proceed with SmartSpectra processing, camera frames are transmitted to Presage for signal processing.</p>
                </div>
                <ul>
                  <li>Camera remains off until you press the consent button.</li>
                  <li>STATE//PLAY does not record or save video or audio.</li>
                  <li>Camera frames are sent to Presage only when SmartSpectra processing is started.</li>
                  <li>You can stop camera access at any time.</li>
                </ul>
              </div>

              <div className="camera-actions">
                <button
                  className="camera-consent-button"
                  onClick={startCamera}
                  disabled={cameraState === "starting" || cameraState === "active"}
                >
                  <Camera size={17} />
                  {cameraState === "starting" ? "Requesting permission..." : cameraState === "active" ? "Camera is active" : "I consent — enable camera"}
                </button>
                {cameraState === "active" && (
                  <button className="camera-stop-button" onClick={stopCamera}>
                    Stop camera
                  </button>
                )}
                {(cameraState === "denied" || cameraState === "unavailable" || cameraState === "error") && (
                  <button className="camera-stop-button" onClick={() => {
                    setCameraState("idle");
                    setCameraMessage("You can try requesting camera access again.");
                  }}>
                    Try again
                  </button>
                )}
              </div>
            </div>

            <SmartSpectraPanel
              stream={cameraStream}
              apiKeyConfigured={Boolean(status?.apiKeyConfigured)}
              visible={view === "camera"}
            />

            <div className="camera-privacy-note">
              <LockKeyhole size={15} />
              <span>SmartSpectra uses camera frames to produce research measurements. No medical diagnosis or emotional-state assessment is performed.</span>
            </div>
          </div>
        )}

        {view === "sessions" && (
          <div className="page secondary-page">
            <div className="eyebrow">WORKSPACE / 02</div>
            <h1>Research sessions<span>.</span></h1>
            <p className="page-description">
              Each session brings together participant interactions,
              physiological observations, and human annotations.
            </p>
            <div className="empty-state-panel">
              <div className="empty-state-icon"><Clock3 size={27} /></div>
              <h2>No research sessions yet</h2>
              <p>Your completed research sessions will appear here.</p>
              <span>Session recording arrives in Day 4.</span>
            </div>
          </div>
        )}

        {view === "settings" && (
          <div className="page secondary-page">
            <div className="eyebrow">WORKSPACE / 03</div>
            <h1>Settings<span>.</span></h1>
            <p className="page-description">
              Application environment and privacy configuration.
            </p>
            <div className="settings-list">
              <div className="settings-row">
                <div className="settings-icon"><Database size={19} /></div>
                <div>
                  <strong>Environment</strong>
                  <span>{status?.platform ?? "Loading"} · Local desktop application</span>
                </div>
                <span className="settings-value">LOCAL</span>
              </div>
              <div className="settings-row">
                <div className="settings-icon"><LockKeyhole size={19} /></div>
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
                  <span>Camera access will require explicit participant consent.</span>
                </div>
                <span className="settings-value">NOT REQUESTED</span>
              </div>
              <div className="settings-row">
                <div className="settings-icon"><ShieldCheck size={19} /></div>
                <div>
                  <strong>Data storage</strong>
                  <span>Research data storage and deletion controls are planned for Day 11.</span>
                </div>
                <span className="settings-value">NOT CONFIGURED</span>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

export default App;
