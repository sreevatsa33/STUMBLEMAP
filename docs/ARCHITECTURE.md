# STATE//PLAY Architecture

## Product

STATE//PLAY is a local-first wellness gaming platform built around interactive experiences, voluntary physiological measurements, and persistent personal progression.

Tagline: Play your way into a different state.

## Product Structure

The application consists of four layers.

### 1. Application Shell

Owns application navigation, shared layout, experience routing, and global application state.

### 2. Experiences

- Dream Garden: relaxation and breathing interactions.
- Flow State: focus-oriented puzzles and timed sessions.
- Movement Quest: movement activities and exercise preparation.
- Lantern Journey: sleep preparation and wind-down interactions.

Each experience owns its presentation, interactions, and activity-specific mechanics.

### 3. Shared Experience Engine

- Session lifecycle and timestamps.
- SmartSpectra signal acquisition and decoding.
- Signal quality, smoothing, and personal baseline comparisons.
- Adaptive gameplay inputs.
- Progression and experience completion.

Experiences consume shared engine interfaces instead of independently managing camera access or SDK instances.

### 4. Local Persistence

Stores user preferences, progression, completed sessions, and permitted physiological summaries locally.

Persistence must use a versioned data structure so future schema changes can be handled safely.

## SmartSpectra and Privacy

- Camera access is optional and requires explicit participant consent.
- Starting an experience does not automatically activate camera processing.
- Camera frames are transmitted to Presage when SmartSpectra processing is started.
- The application does not record or save camera video.
- Camera tracks and SDK processing must be stopped and released when the user ends measurement.
- API credentials remain in the Electron main process.
- Telemetry remains disabled.
- Pulse rate and breathing rate are physiological measurements, not diagnoses or direct measurements of emotional state, stress, or concentration.
- Missing or low-quality signals must never be presented as reliable measurements.

## Session Lifecycle

A session follows this lifecycle:

1. User selects an experience.
2. User explicitly starts the activity.
3. The experience runs without camera access unless measurement is separately requested.
4. If requested, the shared signal engine obtains consent and starts SmartSpectra.
5. Measurements are validated before being used by adaptive mechanics.
6. User finishes or exits the activity.
7. Active processing is stopped and resources are released.
8. Permitted session information is saved locally.

## Target Source Structure

src/
  app/
    App.tsx
    navigation.ts
  components/
    layout/
    shared/
  experiences/
    dream-garden/
    flow-state/
    movement-quest/
    lantern-journey/
  engine/
    session/
    signals/
    progression/
    persistence/
  SmartSpectraPanel.tsx
  main.tsx
  styles/

This structure is the migration target, not a requirement to create every module immediately.

## Technology

- Electron
- React
- TypeScript
- Vite
- Presage SmartSpectra SDK
- Canvas, SVG, and CSS for art-directed visuals
- Local persistence

No additional state-management or database dependency is required until a concrete need is established.

## Migration Strategy

1. Preserve the working Electron, camera consent, and SmartSpectra foundation.
2. Establish the STATE//PLAY visual identity.
3. Introduce the new application shell and hub.
4. Extract shared session and signal responsibilities.
5. Build experiences incrementally on shared interfaces.
6. Add persistence and progression after the experience engine is established.

## Development Constraints

- One planned milestone per day.
- Every milestone must produce a working deliverable.
- Test before committing.
- Avoid unnecessary rewrites.
- Do not claim physiological or psychological capabilities that have not been validated.


## Winterlight Festival edition

The seasonal presentation is implemented in the existing renderer and keeps the four playable experiences intact.

- The Discover hub presents a local daily challenge (two minutes of recorded experience time), per-world visit progress, and a festival keepsake tree.
- Snowflakes are derived from completed local sessions and newly recorded discoveries; the three tree ornaments unlock at one, three, and five keepsakes.
- Session completion is shown when a world exits through its in-world exit control. Existing `world.ts` persistence remains local to the device.
- First-run guidance, keyboard help (`?`), reduced-motion preference, and an optional low-volume generated ambient tone are renderer-side features.
- Reduced motion respects the operating-system preference unless the participant has already saved a local choice.
- The SmartSpectra badge reflects SDK processing state and the freshness/stability of actual pulse or breathing measurements. It does not infer emotional state, focus, stress, or wellbeing.
- Camera consent and SmartSpectra data handling are unchanged: camera use remains opt-in, SDK telemetry remains disabled, and physiological measurements are not persisted in the world-history store.
