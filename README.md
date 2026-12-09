# SwaraLine

**Sing a swara, see your pitch.** SwaraLine is a browser-based swara trainer for Carnatic singing. It plays a note, listens to you sing it back, and draws your voice as a live line against the target, so you can *see* whether you're too high, too low, or in tune.

**Live app:** https://sooraj-ux.github.io/swsg1/

No install, no account and no server. Everything (pitch detection, synthesis, scoring) runs locally in the browser using the Web Audio API. Audio never leaves the device.

---

## Features

- **Guided lessons (call and response).** Hear a swara, sing it back, and hold it inside the target band to move on. Eight lessons in raga Mayamalavagowla run from *Meet your Sa* and the fixed notes (Sa, Pa, upper Sa) through Sa Ri Ga Ma, connected pairs and the arohanam to sarali varisai 1 and 2, ending with a Stage 1 graduation test passed on 3 separate days. A score of 70 ticks a lesson off and highlights the next one; later lessons can still be opened.
- **Phone-first layout.** On phones the four tabs sit in a bottom bar, the Lessons tab is a lesson path, and a lesson opens in a full-screen player (no tab bars, a ⋮ menu for view options and the demo voice, a 4px mic-level bar instead of the Volume panel, and results that replace the canvas). One settings sheet, opened from the pill above the canvas, is shared by lessons and Free Sing, including **Find my Sa** with a 1.5 s hum ring.
- **Beginner aids.** A soft sing-along tone plays the note until you find it (on for Easy lessons), the tanpura drone is on by default, tuning defaults to just intonation, and on Easy a brief dip out of the band pauses the hold instead of draining it.
- **Real-time pitch visualisation.** A canvas plots your voice over the last 6 seconds, colour-coded as in tune, sharp or flat, with a hold-progress bar.
- **Find your Sa.** Hum for 2 seconds and the app picks the tonic (shruti) that suits your vocal range.
- **Tanpura drone.** A synthesised Sa/Pa drone to anchor your ear.
- **Free Sing mode.** Shows which swara you're on, live, with a target that can follow your voice.
- **Hear your attempt.** Each lesson is recorded (in memory only, never uploaded) and played back with your whole pitch line drawn against the target notes.
- **Progress tracking.** Scores, an improvement chart and a per-swara breakdown, stored in `localStorage`.
- **Beginner friendly.** A first-run walkthrough, plain-language coaching ("a little higher ↑"), and explanations for every music term.

## How it works

### 1. Pitch detection: the YIN algorithm

[`src/audio/pitchDetector.ts`](src/audio/pitchDetector.ts)

The fundamental frequency is estimated with **YIN** (de Cheveigné & Kawahara, 2002), a time-domain method that is far more robust for the human voice than a plain FFT peak or simple autocorrelation.

1. **Capture.** `getUserMedia` provides the mic stream, with the browser's echo cancellation, noise suppression and auto-gain turned **off** so the raw waveform is preserved. A biquad **high-pass at 65 Hz** and **low-pass at 1450 Hz** trim rumble and hiss. An `AnalyserNode` with `fftSize = 4096` supplies the time-domain frames.
2. **Noise gate.** Frames with an RMS below ~0.0055 are treated as silence.
3. **Difference function.** `d(τ) = Σ (x[j] − x[j+τ])²` over lags covering **65 Hz–1100 Hz** (C2–C♯6, the full singing range).
4. **Cumulative mean normalised difference (CMND).** `d′(τ) = d(τ) · τ / Σ_{k≤τ} d(k)`. This removes the zero-lag bias that makes autocorrelation pick octave errors.
5. **Absolute threshold.** The first lag where `d′(τ) < 0.18` is found, then followed to its local minimum. If nothing passes, a fallback accepts the global minimum when it is below 0.29, which helps with breathy or soft phone-mic input.
6. **Parabolic interpolation** around the minimum gives a sub-sample lag, for sub-cent frequency resolution: `f₀ = sampleRate / τ̂`.
7. **Clarity** is reported as `1 − d′(τ̂)`.

**Smoothing.** Raw estimates pass through a **3-point median filter**, which removes one-frame octave glitches. They are then smoothed with an **exponential moving average in log-frequency (pitch) space**. The EMA is adaptive: α = 0.28 for small movements and α = 0.65 for jumps larger than 1.8 semitones, so the line stays steady on a held note but snaps quickly when you change notes. Brief dropouts (≤ 5 frames) hold the last value instead of breaking the line.

### 2. Music maths

[`src/data/sargam.ts`](src/data/sargam.ts)

- **Cents:** `1200 · log₂(f / f_target)`. 100 cents is one semitone.
- **Scale construction.** All swaras are derived from the chosen Sa in one of two tunings:
  - **Equal temperament (12-TET):** `Sa · 2^(n/12)`
  - **Just intonation:** Ri₁ 16/15, Ga₃ 5/4, Ma₁ 4/3, Pa 3/2, Da₁ 8/5, Ni₃ 15/8, Ṡa 2/1
- **Raga.** Swaras follow raga Mayamalavagowla (Sa R₁ G₃ M₁ Pa D₁ N₃), the first raga in the Carnatic curriculum.
- **In-tune test.** `|cents| ≤ tolerance`, where the tolerance is ±40¢ (Easy), ±25¢ (Medium) or ±15¢ (Hard).
- **Octave-mismatch detection.** If the singer is within 85¢ of the target at half or double its frequency, the app recognises "right note, wrong octave" and suggests refitting Sa instead of marking the note as wrong.
- **Auto-Sa.** A hum held steady (within ±60¢) for 1.5 s is reduced to its median frequency and snapped to the nearest shruti option.

### 3. Sound engine: synthesised in real time

[`src/audio/soundEngine.ts`](src/audio/soundEngine.ts)

No audio samples are shipped. Every sound is built from Web Audio oscillators.

- **Reference tone (harmonium-like).** Additive synthesis of five partials: triangle and sawtooth fundamentals detuned by a few cents for chorus, plus sine harmonics at 2×, 3× and 4×. It passes through a low-pass filter (cutoff `min(2600 Hz, 6·f₀)`) and an attack/sustain/release envelope (80 ms linear attack, exponential release).
- **Tanpura drone.** Four "strings" are tuned to low Sa (×0.5), low Pa (×0.75) and two slightly detuned Sa voices (±1.8¢) for natural beating. They run through a resonant low-pass whose cutoff is swept by a **0.35 Hz LFO** (±240 Hz), imitating the tanpura's shimmering *jawari* buzz.
- **Success chime.** A short arpeggio of sine blips when a note is completed.
- All parameter changes use `setTargetAtTime` and ramps, so there are no clicks.

### 4. Scoring

[`src/utils/progressStore.ts`](src/utils/progressStore.ts)

While you hold a note inside the band, every frame's signed cents error is recorded. When the hold time is reached (1.5 s by default), the note is scored:

- **Accuracy** is based on the mean absolute cents error, normalised by the tolerance: `100 − 32 · (avg|¢| / tolerance)`.
- **Stability** is based on the standard deviation of the error (wobble): `100 − 2.1 · max(0, σ − 2¢)`.
- **Overall** = `0.65 · accuracy + 0.35 · stability`. Accuracy and stability are each floored at 45.

The hold timer counts up while in tune and decays at 45% speed when you drift out, so brief wobbles are forgiven.

### 5. Rendering

[`src/components/PitchCanvas.tsx`](src/components/PitchCanvas.tsx)

The live view is a DPI-aware `<canvas>` redrawn every animation frame from a ref-held 6-second history buffer. React state is only updated about every 55 ms for the text UI, which keeps the graph smooth even on low-end phones. The y-axis is in semitones relative to Sa, and the visible range auto-expands when your voice leaves the current octave.

## Tech stack

| | |
|---|---|
| UI | React 19 + TypeScript |
| Build | Vite |
| Styling | Tailwind CSS v4 (custom warm theme) |
| Audio | Web Audio API: `AnalyserNode`, `OscillatorNode`, `BiquadFilterNode`, `GainNode` |
| Icons | lucide-react |
| Hosting | GitHub Pages via GitHub Actions |

## Project structure

```
src/
├── audio/
│   ├── pitchDetector.ts   # YIN pitch tracker + mic / demo-voice graph
│   └── soundEngine.ts     # Reference tones, tanpura drone, chimes
├── components/
│   ├── GuidedPracticeView.tsx  # Lessons screen with live coach
│   ├── PitchCanvas.tsx         # Real-time pitch graph
│   ├── FreePitchLabView.tsx    # Free Sing mode
│   ├── ProgressView.tsx        # Scores, chart, per-swara stats
│   ├── VocalGuideView.tsx      # Learn: music basics + singing technique
│   ├── WelcomeFlow.tsx         # First-run walkthrough + auto-Sa
│   └── AudioEngineView.tsx     # Live waveform/spectrum for the curious
├── data/sargam.ts          # Swaras, tunings, lessons, pitch maths
└── utils/progressStore.ts  # Scoring + localStorage persistence
```

## Run locally

Requires [Node.js](https://nodejs.org/) 20 or newer.

```bash
npm install
npm run dev      # http://localhost:3000
npm run build    # static site in dist/
```

Microphone access needs a secure context: `localhost` or HTTPS.

## Deployment

Every push to `main` triggers [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml), which builds the site and publishes `dist/` to GitHub Pages.

## Android app

The Android app wraps this same web app with [Capacitor](https://capacitorjs.com), so every feature lands on both. The website and its GitHub Pages deploy are unchanged.

- **Download:** https://github.com/sooraj-ux/swsg1/releases/latest/download/SwaraLine.apk always gives the newest version. Every merge to `main` publishes a new one on the [Releases page](https://github.com/sooraj-ux/swsg1/releases).
- Open the `.apk` on your phone and allow installs from your browser when Android asks. New versions install over the old one and keep your progress.
- Pull requests also build an APK, which you can download from the run's *Artifacts* in the Actions tab (in a browser, signed in).
- To build locally (needs Node 24+, JDK 21 and Android Studio): `npm run android:sync`, then `npx cap open android`.
