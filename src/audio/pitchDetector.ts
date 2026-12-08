export interface YinDetectionResult {
  frequency: number | null;
  clarity: number;
  rms: number;
}

export interface DspTelemetry {
  sampleRate: number;
  fftSize: number;
  rms: number;
  clarity: number;
  rawFrequency: number | null;
  smoothedFrequency: number | null;
  sourceMode: 'idle' | 'microphone' | 'virtual';
}

/**
 * YIN fundamental frequency estimator with Cumulative Mean Normalized Difference
 * and parabolic interpolation for sub-cent vocal accuracy.
 */
export function detectPitchYIN(
  buffer: Float32Array,
  sampleRate: number,
  rmsThreshold = 0.0055,
  yinThreshold = 0.18
): YinDetectionResult {
  const n = buffer.length;
  let sumSq = 0;
  for (let i = 0; i < n; i++) {
    const v = buffer[i];
    sumSq += v * v;
  }
  const rms = Math.sqrt(sumSq / n);

  if (rms < rmsThreshold) {
    return { frequency: null, clarity: 0, rms };
  }

  // Vocal frequency bounds: 65 Hz (C2) to 1100 Hz (C#6)
  const halfLen = Math.floor(n / 2);
  const minLag = Math.max(2, Math.floor(sampleRate / 1100));
  const maxLag = Math.min(halfLen - 1, Math.ceil(sampleRate / 65));

  const yinBuffer = new Float32Array(maxLag + 1);
  yinBuffer[0] = 1;

  // Step 1 & 2: Difference function + Cumulative Mean Normalized Difference
  let runningSum = 0;
  for (let tau = 1; tau <= maxLag; tau++) {
    let diff = 0;
    for (let j = 0; j < halfLen; j++) {
      const delta = buffer[j] - buffer[j + tau];
      diff += delta * delta;
    }
    runningSum += diff;
    yinBuffer[tau] = runningSum === 0 ? 1 : (diff * tau) / runningSum;
  }

  // Step 3: Absolute threshold search for first local minimum
  let tauEstimate = -1;
  for (let tau = minLag; tau < maxLag; tau++) {
    if (yinBuffer[tau] < yinThreshold) {
      while (tau + 1 < maxLag && yinBuffer[tau + 1] < yinBuffer[tau]) {
        tau++;
      }
      tauEstimate = tau;
      break;
    }
  }

  // Gentle fallback for softer or breathier mobile microphone input
  if (tauEstimate === -1) {
    let minVal = 1;
    let bestTau = -1;
    for (let tau = minLag; tau < maxLag; tau++) {
      if (yinBuffer[tau] < minVal) {
        minVal = yinBuffer[tau];
        bestTau = tau;
      }
    }
    if (bestTau !== -1 && minVal < 0.29) {
      tauEstimate = bestTau;
    } else {
      return { frequency: null, clarity: Math.max(0, 1 - minVal), rms };
    }
  }

  // Step 4: Parabolic interpolation for sub-sample precision
  let betterTau = tauEstimate;
  if (tauEstimate > 1 && tauEstimate < maxLag) {
    const s0 = yinBuffer[tauEstimate - 1];
    const s1 = yinBuffer[tauEstimate];
    const s2 = yinBuffer[tauEstimate + 1];
    const denom = 2 * (2 * s1 - s2 - s0);
    if (Math.abs(denom) > 1e-9) {
      betterTau = tauEstimate + (s2 - s0) / denom;
    }
  }

  const frequency = sampleRate / betterTau;
  const clarity = Math.max(0, Math.min(1, 1 - yinBuffer[tauEstimate]));

  if (!Number.isFinite(frequency) || frequency < 65 || frequency > 1150) {
    return { frequency: null, clarity: 0, rms };
  }

  return { frequency, clarity, rms };
}

/**
 * Manages the Web Audio API graph for real-time frequency analysis.
 * Supports both live microphone capture and an optional virtual test oscillator
 * routed through the exact same AnalyserNode + YIN pipeline.
 */
export class WebAudioPitchTracker {
  private audioCtx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private mediaStream: MediaStream | null = null;
  private micSource: MediaStreamAudioSourceNode | null = null;
  private highPass: BiquadFilterNode | null = null;
  private lowPass: BiquadFilterNode | null = null;
  // Unfiltered copy of the current input (mic or demo voice) for recording takes
  private recordDest: MediaStreamAudioDestinationNode | null = null;

  // Optional virtual voice oscillator routed into the same AnalyserNode
  private virtualOsc: OscillatorNode | null = null;
  private virtualGain: GainNode | null = null;
  private virtualMonitorGain: GainNode | null = null;

  private timeDomainBuffer = new Float32Array(4096);
  private frequencyBinBuffer = new Uint8Array(2048);

  private recentFreqs: number[] = [];
  private smoothedFreq: number | null = null;
  private silentFrameCount = 0;

  private sourceMode: 'idle' | 'microphone' | 'virtual' = 'idle';
  private lastTelemetry: DspTelemetry = {
    sampleRate: 44100,
    fftSize: 4096,
    rms: 0,
    clarity: 0,
    rawFrequency: null,
    smoothedFrequency: null,
    sourceMode: 'idle',
  };

  private ensureContext(): AudioContext {
    if (!this.audioCtx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.audioCtx = new AudioCtx();
    }
    if (this.audioCtx.state === 'suspended') {
      void this.audioCtx.resume();
    }
    if (!this.analyser) {
      this.analyser = this.audioCtx.createAnalyser();
      this.analyser.fftSize = 4096;
      this.analyser.smoothingTimeConstant = 0.1;
      this.timeDomainBuffer = new Float32Array(this.analyser.fftSize);
      this.frequencyBinBuffer = new Uint8Array(this.analyser.frequencyBinCount);
    }
    if (!this.recordDest && typeof this.audioCtx.createMediaStreamDestination === 'function') {
      this.recordDest = this.audioCtx.createMediaStreamDestination();
    }
    return this.audioCtx;
  }

  async startMicrophone(): Promise<void> {
    this.stopVirtualSource();
    const ctx = this.ensureContext();
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }

    if (this.mediaStream) {
      this.sourceMode = 'microphone';
      return;
    }

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      throw new Error('Microphone capture is not supported in this browser.');
    }

    const stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: false,
        noiseSuppression: false,
        autoGainControl: false,
      },
    });

    this.mediaStream = stream;
    this.micSource = ctx.createMediaStreamSource(stream);

    // Gentle vocal bandpass (65 Hz – 1450 Hz) to remove rumble and hiss
    this.highPass = ctx.createBiquadFilter();
    this.highPass.type = 'highpass';
    this.highPass.frequency.value = 65;

    this.lowPass = ctx.createBiquadFilter();
    this.lowPass.type = 'lowpass';
    this.lowPass.frequency.value = 1450;

    if (this.recordDest) this.micSource.connect(this.recordDest);
    this.micSource.connect(this.highPass);
    this.highPass.connect(this.lowPass);
    this.lowPass.connect(this.analyser!);

    this.resetSmoothing();
    this.sourceMode = 'microphone';
  }

  stopMicrophone(): void {
    if (this.micSource) {
      this.micSource.disconnect();
      this.micSource = null;
    }
    if (this.highPass) {
      this.highPass.disconnect();
      this.highPass = null;
    }
    if (this.lowPass) {
      this.lowPass.disconnect();
      this.lowPass = null;
    }
    if (this.mediaStream) {
      for (const track of this.mediaStream.getTracks()) {
        track.stop();
      }
      this.mediaStream = null;
    }
    if (this.sourceMode === 'microphone') {
      this.sourceMode = 'idle';
      this.resetSmoothing();
    }
  }

  /**
   * Starts a soft virtual vocal oscillator routed into the exact same AnalyserNode
   * so users without a microphone can test real-time Web Audio pitch tracking.
   */
  startVirtualVoice(initialFreq: number, active = false): void {
    this.stopMicrophone();
    const ctx = this.ensureContext();
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }

    if (!this.virtualOsc) {
      this.virtualOsc = ctx.createOscillator();
      this.virtualOsc.type = 'triangle';
      this.virtualOsc.frequency.value = initialFreq;

      this.virtualGain = ctx.createGain();
      this.virtualGain.gain.value = active ? 0.35 : 0;

      this.virtualMonitorGain = ctx.createGain();
      this.virtualMonitorGain.gain.value = 0.14;

      this.virtualOsc.connect(this.virtualGain);
      this.virtualGain.connect(this.analyser!);
      if (this.recordDest) this.virtualGain.connect(this.recordDest);
      this.virtualGain.connect(this.virtualMonitorGain);
      this.virtualMonitorGain.connect(ctx.destination);

      this.virtualOsc.start();
    }

    this.sourceMode = 'virtual';
    this.resetSmoothing();
  }

  updateVirtualVoice(freq: number, singing: boolean): void {
    if (!this.audioCtx || !this.virtualOsc || !this.virtualGain) return;
    const now = this.audioCtx.currentTime;
    this.virtualOsc.frequency.setTargetAtTime(freq, now, 0.015);
    this.virtualGain.gain.setTargetAtTime(singing ? 0.35 : 0.0, now, 0.02);
  }

  stopVirtualSource(): void {
    if (this.virtualOsc) {
      try {
        this.virtualOsc.stop();
      } catch {
        // Ignore if already stopped
      }
      this.virtualOsc.disconnect();
      this.virtualOsc = null;
    }
    if (this.virtualGain) {
      this.virtualGain.disconnect();
      this.virtualGain = null;
    }
    if (this.virtualMonitorGain) {
      this.virtualMonitorGain.disconnect();
      this.virtualMonitorGain = null;
    }
    if (this.sourceMode === 'virtual') {
      this.sourceMode = 'idle';
      this.resetSmoothing();
    }
  }

  /** A live stream of whatever the tracker is hearing, for MediaRecorder; null if unsupported. */
  getRecordingStream(): MediaStream | null {
    this.ensureContext();
    return this.recordDest?.stream ?? null;
  }

  stopAll(): void {
    this.stopMicrophone();
    this.stopVirtualSource();
  }

  getSourceMode(): 'idle' | 'microphone' | 'virtual' {
    return this.sourceMode;
  }

  private resetSmoothing(): void {
    this.recentFreqs = [];
    this.smoothedFreq = null;
    this.silentFrameCount = 0;
  }

  /**
   * Samples the current Web Audio AnalyserNode buffer and executes YIN pitch detection.
   */
  samplePitch(): YinDetectionResult {
    if (!this.analyser || !this.audioCtx || this.sourceMode === 'idle') {
      this.lastTelemetry = {
        sampleRate: this.audioCtx?.sampleRate ?? 44100,
        fftSize: 4096,
        rms: 0,
        clarity: 0,
        rawFrequency: null,
        smoothedFrequency: null,
        sourceMode: this.sourceMode,
      };
      return { frequency: null, clarity: 0, rms: 0 };
    }

    this.analyser.getFloatTimeDomainData(this.timeDomainBuffer);
    const raw = detectPitchYIN(this.timeDomainBuffer, this.audioCtx.sampleRate);

    if (raw.frequency === null) {
      this.silentFrameCount++;
      // A real pause (not a one-frame dropout): start fresh so the next note
      // is not pulled toward the previous one by the smoothing.
      if (this.silentFrameCount > 2) {
        this.smoothedFreq = null;
        this.recentFreqs = [];
      }
      this.lastTelemetry = {
        sampleRate: this.audioCtx.sampleRate,
        fftSize: this.analyser.fftSize,
        rms: raw.rms,
        clarity: raw.clarity,
        rawFrequency: null,
        smoothedFrequency: null,
        sourceMode: this.sourceMode,
      };
      // No reliable pitch in this frame: report a gap instead of repeating the
      // last smoothed value, so the graph never draws a line through silence.
      return { frequency: null, clarity: raw.clarity, rms: raw.rms };
    }

    this.silentFrameCount = 0;

    // 3-point median filter suppresses single-frame octave glitches
    this.recentFreqs.push(raw.frequency);
    if (this.recentFreqs.length > 3) {
      this.recentFreqs.shift();
    }
    const sorted = [...this.recentFreqs].sort((a, b) => a - b);
    const medianFreq = sorted[Math.floor(sorted.length / 2)];

    // Warm-up after silence: the first frames of a new sound mix silence and
    // attack, and often give wild estimates. Wait for 3 voiced frames (~50 ms)
    // so the median has something to work with, instead of drawing a spike.
    if (this.smoothedFreq === null && this.recentFreqs.length < 3) {
      this.lastTelemetry = {
        sampleRate: this.audioCtx.sampleRate,
        fftSize: this.analyser.fftSize,
        rms: raw.rms,
        clarity: raw.clarity,
        rawFrequency: raw.frequency,
        smoothedFrequency: null,
        sourceMode: this.sourceMode,
      };
      return { frequency: null, clarity: raw.clarity, rms: raw.rms };
    }

    // Smooth frequency in log (musical pitch) space; snap fast on intentional note leaps
    if (this.smoothedFreq === null) {
      this.smoothedFreq = medianFreq;
    } else {
      const semitoneJump = Math.abs(12 * Math.log2(medianFreq / this.smoothedFreq));
      const alpha = semitoneJump > 1.8 ? 0.65 : 0.28;
      this.smoothedFreq = this.smoothedFreq * (1 - alpha) + medianFreq * alpha;
    }

    this.lastTelemetry = {
      sampleRate: this.audioCtx.sampleRate,
      fftSize: this.analyser.fftSize,
      rms: raw.rms,
      clarity: raw.clarity,
      rawFrequency: raw.frequency,
      smoothedFrequency: this.smoothedFreq,
      sourceMode: this.sourceMode,
    };

    return {
      frequency: this.smoothedFreq,
      clarity: raw.clarity,
      rms: raw.rms,
    };
  }

  getTimeDomainSnapshot(): Float32Array {
    if (this.analyser && this.sourceMode !== 'idle') {
      this.analyser.getFloatTimeDomainData(this.timeDomainBuffer);
    } else {
      this.timeDomainBuffer.fill(0);
    }
    return this.timeDomainBuffer;
  }

  getFrequencySpectrumSnapshot(): Uint8Array {
    if (this.analyser && this.sourceMode !== 'idle') {
      this.analyser.getByteFrequencyData(this.frequencyBinBuffer);
    } else {
      this.frequencyBinBuffer.fill(0);
    }
    return this.frequencyBinBuffer;
  }

  getTelemetry(): DspTelemetry {
    return this.lastTelemetry;
  }

  dispose(): void {
    this.stopAll();
    if (this.audioCtx) {
      void this.audioCtx.close();
      this.audioCtx = null;
    }
    this.analyser = null;
  }
}
