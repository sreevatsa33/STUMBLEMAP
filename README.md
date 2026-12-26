
# STUMBLEMAP

### Interactive experiences that explore accessibility, adaptive interaction, and real-time physiological signals.

STUMBLEMAP is an interactive application built around a simple idea: technology should adapt to people, not expect everyone to interact in exactly the same way.

It combines four playable experiences with a real-time SmartSpectra integration, accessibility-focused interaction design, and a seasonal experience hub.

## The Experience

STUMBLEMAP brings together four interactive worlds:

| Experience | Description |
|---|---|
| MovementQuest | An interactive world focused on movement and exploration. |
| LanternJourney | A journey-based experience built around exploration and interaction. |
| FlowState | An experience exploring focus and interaction. |
| DreamGarden | A visual world featuring exploration and interactive discoveries. |

Each world has its own interface, interaction logic, and visual identity.

The Winterlight experience brings the worlds together in a festive environment.

### Winterlight Features

- A Christmas-themed experience hub.
- A daily two-minute challenge.
- Individual world progress tracking.
- Collectible snowflake rewards.
- A festival tree that grows as experiences are completed.
- Ambient audio.
- Keyboard guidance and an introductory tutorial.
- Reduced-motion support.

## SmartSpectra Integration

STUMBLEMAP integrates the SmartSpectra SDK to work with real physiological signals.

The integration uses:

- SmartSpectra Node SDK renderer integration.
- The SDK's metrics decoding functionality.
- Camera-based signal collection following explicit user consent.
- Pulse and breathing-related measurements.
- A dedicated SmartSpectra interface for displaying signal status and available measurements.

The application is designed to use actual SDK-provided signals rather than fabricated sensor values.

### Privacy and Responsible Use

- Camera access requires user consent.
- SmartSpectra telemetry is disabled in the integration.
- Physiological signals are used for interactive experiences, not medical diagnosis.
- The application does not present itself as a medical or diagnostic tool.
- Camera-derived information is handled with a session-focused approach.

## Technology Stack

| Layer | Technology |
|---|---|
| Desktop application | Electron |
| Frontend | React, TypeScript |
| Build tooling | Vite |
| 3D / interactive graphics | Three.js |
| Physiological signal integration | SmartSpectra SDK |
| Styling | CSS |

## Getting Started

### Prerequisites

- Node.js and npm.
- A supported desktop environment.
- Camera access for the SmartSpectra experience.

### Installation

```bash
git clone https://github.com/sreevatsa33/STUMBLEMAP.git
cd STUMBLEMAP
npm install
```

### Development

```bash
npm run dev
```

### Production Build

```bash
npm run build
```

## Project Structure

The application is organized around independent interactive experiences and shared integration modules.

Important implementation areas include:

- `DreamGarden.tsx` — DreamGarden experience.
- `LanternJourney.tsx` — LanternJourney experience.
- `SmartSpectraPanel.tsx` — SmartSpectra signal interface.
- `world.ts` — shared world-related logic.
- Experience-specific CSS — visual presentation and interaction styling.

File locations may evolve as the project develops.

## Design Principles

1. **Accessibility is part of the experience.** Interaction should not assume every user has identical needs.
2. **Real signals, not fabricated metrics.** Sensor-driven functionality should use actual SDK data.
3. **Consent comes first.** Camera-based functionality must be explicitly permitted.
4. **Privacy matters.** Telemetry and sensitive information should be minimized.
5. **Interactive experiences should be enjoyable.** Accessibility and visual quality should work together.

## Project Status

STUMBLEMAP is an evolving interactive application. Features and experiences are being developed and refined.

## Contributing

Issues, suggestions, and contributions are welcome.

When contributing, explain the change, include relevant screenshots or recordings for visual changes, and verify that the production build succeeds.

## License

See the repository for licensing information.
