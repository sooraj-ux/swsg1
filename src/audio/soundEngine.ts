/**
 * Pure Web Audio API acoustic synthesizer for Sargam reference tones,
 * continuous Sa-Pa Tanpura drone, and gentle completion chimes.
 */
export class SoundEngine {
  private audioCtx: AudioContext | null = null;
  private activeNodes: Array<{ osc: OscillatorNode; gain: GainNode }> = [];

  // Tanpura Drone nodes
  private droneMasterGain: GainNode | null = null;
  private droneOscillators: OscillatorNode[] = [];
  private droneLfo: OscillatorNode | null = null;
  private droneActive = false;
  private droneVolume = 0.22;

  // Sing-along (unison) tone: a soft, sustained copy of the target note
  private singAlong: { oscs: OscillatorNode[]; master: GainNode; filter: BiquadFilterNode } | null = null;

  private ensureContext(): AudioContext {
    if (!this.audioCtx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.audioCtx = new AudioCtx();
    }
    if (this.audioCtx.state === 'suspended') {
      void this.audioCtx.resume();
    }
    return this.audioCtx;
  }

  /**
   * Plays a warm harmonium / acoustic reed-inspired reference tone
   * so the singer hears clear harmonic pitch without harsh digital buzzing.
   */
  playReferenceTone(frequency: number, durationSec = 1.45, volume = 0.34): Promise<void> {
    return new Promise((resolve) => {
      const ctx = this.ensureContext();
      this.stopActiveReference();

      const now = ctx.currentTime;
      const masterGain = ctx.createGain();
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(Math.min(2600, frequency * 6), now);
      filter.Q.value = 0.8;

      masterGain.gain.setValueAtTime(0.0001, now);
      masterGain.gain.linearRampToValueAtTime(volume, now + 0.08);
      masterGain.gain.setValueAtTime(volume * 0.92, now + Math.max(0.15, durationSec - 0.22));
      masterGain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

      filter.connect(masterGain);
      masterGain.connect(ctx.destination);

      // Harmonic blend reminiscent of an acoustic harmonium reed
      const partials: Array<{ mult: number; amp: number; type: OscillatorType; detune: number }> = [
        { mult: 1, amp: 0.62, type: 'triangle', detune: 0 },
        { mult: 1, amp: 0.22, type: 'sawtooth', detune: 2.5 },
        { mult: 2, amp: 0.24, type: 'sine', detune: -1.5 },
        { mult: 3, amp: 0.1, type: 'sine', detune: 0 },
        { mult: 4, amp: 0.04, type: 'sine', detune: 0 },
      ];

      const created: Array<{ osc: OscillatorNode; gain: GainNode }> = [];

      for (const p of partials) {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = p.type;
        osc.frequency.setValueAtTime(frequency * p.mult, now);
        osc.detune.setValueAtTime(p.detune, now);
        g.gain.value = p.amp;

        osc.connect(g);
        g.connect(filter);
        osc.start(now);
        osc.stop(now + durationSec + 0.05);
        created.push({ osc, gain: g });
      }

      this.activeNodes = created;

      const timer = window.setTimeout(() => {
        resolve();
      }, durationSec * 1000);

      // Clean up reference array on finish
      created[0].osc.onended = () => {
        window.clearTimeout(timer);
        if (this.activeNodes === created) {
          this.activeNodes = [];
        }
        masterGain.disconnect();
        filter.disconnect();
        resolve();
      };
    });
  }

  stopActiveReference(): void {
    if (!this.audioCtx || this.activeNodes.length === 0) return;
    const now = this.audioCtx.currentTime;
    for (const { osc, gain } of this.activeNodes) {
      try {
        gain.gain.cancelScheduledValues(now);
        gain.gain.setTargetAtTime(0.0001, now, 0.02);
        osc.stop(now + 0.08);
      } catch {
        // Ignore already stopped oscillators
      }
    }
    this.activeNodes = [];
  }

  /**
   * Subtle two-note harmonic chime when a user successfully holds a Swara in tune.
   */
  playSuccessChime(baseFreq: number): void {
    const ctx = this.ensureContext();
    const now = ctx.currentTime;

    const notes = [baseFreq, baseFreq * 1.5];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.07);

      gain.gain.setValueAtTime(0.0001, now + idx * 0.07);
      gain.gain.linearRampToValueAtTime(0.11, now + idx * 0.07 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.07 + 0.32);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.07);
      osc.stop(now + idx * 0.07 + 0.36);
    });
  }

  /**
   * Starts or updates a soft continuous Tanpura-inspired drone on Sa (low & tonic) and Pa (5th).
   */
  startDrone(saFrequency: number, volume = this.droneVolume): void {
    this.droneVolume = volume;
    this.stopDrone();

    const ctx = this.ensureContext();
    const now = ctx.currentTime;

    const master = ctx.createGain();
    master.gain.setValueAtTime(0.0001, now);
    master.gain.linearRampToValueAtTime(volume * 0.28, now + 0.45);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(900, now);
    filter.Q.value = 1.6;

    // Gentle LFO modulating filter cutoff for organic Tanpura shimmer
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.type = 'sine';
    lfo.frequency.value = 0.35;
    lfoGain.gain.value = 240;
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);
    lfo.start(now);

    filter.connect(master);
    master.connect(ctx.destination);

    // Classic 4-string Tanpura intervals: Low Pa (0.75), Sa (1.0), Sa slightly detuned (1.0), Low Sa (0.5)
    const strings: Array<{ freq: number; gain: number; type: OscillatorType; detune: number }> = [
      { freq: saFrequency * 0.5, gain: 0.4, type: 'triangle', detune: 0 },
      { freq: saFrequency * 0.75, gain: 0.25, type: 'sawtooth', detune: -2 },
      { freq: saFrequency, gain: 0.35, type: 'sawtooth', detune: 1.8 },
      { freq: saFrequency, gain: 0.3, type: 'triangle', detune: -1.8 },
    ];

    const oscs: OscillatorNode[] = [];
    for (const s of strings) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = s.type;
      osc.frequency.setValueAtTime(s.freq, now);
      osc.detune.setValueAtTime(s.detune, now);
      g.gain.value = s.gain;

      osc.connect(g);
      g.connect(filter);
      osc.start(now);
      oscs.push(osc);
    }

    this.droneMasterGain = master;
    this.droneOscillators = oscs;
    this.droneLfo = lfo;
    this.droneActive = true;
  }

  setDroneVolume(volume: number): void {
    this.droneVolume = volume;
    if (this.droneMasterGain && this.audioCtx && this.droneActive) {
      this.droneMasterGain.gain.setTargetAtTime(volume * 0.28, this.audioCtx.currentTime, 0.08);
    }
  }

  stopDrone(): void {
    if (!this.audioCtx) return;
    const now = this.audioCtx.currentTime;
    if (this.droneMasterGain) {
      this.droneMasterGain.gain.cancelScheduledValues(now);
      this.droneMasterGain.gain.setTargetAtTime(0.0001, now, 0.06);
    }
    const oldOscs = this.droneOscillators;
    const oldLfo = this.droneLfo;
    this.droneOscillators = [];
    this.droneLfo = null;
    this.droneActive = false;

    window.setTimeout(() => {
      for (const osc of oldOscs) {
        try {
          osc.stop();
          osc.disconnect();
        } catch {
          // Ignore
        }
      }
      if (oldLfo) {
        try {
          oldLfo.stop();
          oldLfo.disconnect();
        } catch {
          // Ignore
        }
      }
    }, 180);
  }

  /**
   * Starts a soft, sustained harmonium-like tone on the target note, so a beginner
   * can sing along while finding the pitch. Replaces any sing-along already playing.
   */
  startSingAlong(frequency: number, volume = 0.085): void {
    this.stopSingAlong(0.05);
    const ctx = this.ensureContext();
    const now = ctx.currentTime;
    const master = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(Math.min(2000, frequency * 5), now);
    filter.Q.value = 0.7;
    master.gain.setValueAtTime(0.0001, now);
    master.gain.linearRampToValueAtTime(volume, now + 0.25);
    filter.connect(master);
    master.connect(ctx.destination);

    const partials: Array<{ mult: number; amp: number; type: OscillatorType; detune: number }> = [
      { mult: 1, amp: 0.7, type: 'triangle', detune: 0 },
      { mult: 1, amp: 0.18, type: 'sawtooth', detune: 2 },
      { mult: 2, amp: 0.2, type: 'sine', detune: -1 },
      { mult: 3, amp: 0.07, type: 'sine', detune: 0 },
    ];
    const oscs = partials.map((p) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = p.type;
      osc.frequency.setValueAtTime(frequency * p.mult, now);
      osc.detune.setValueAtTime(p.detune, now);
      g.gain.value = p.amp;
      osc.connect(g);
      g.connect(filter);
      osc.start(now);
      return osc;
    });
    this.singAlong = { oscs, master, filter };
  }

  isSingAlongPlaying(): boolean {
    return this.singAlong !== null;
  }

  /** Fades the sing-along tone out smoothly over roughly `fadeSec`. */
  stopSingAlong(fadeSec = 0.6): void {
    const current = this.singAlong;
    if (!current || !this.audioCtx) return;
    this.singAlong = null;
    const now = this.audioCtx.currentTime;
    current.master.gain.cancelScheduledValues(now);
    current.master.gain.setTargetAtTime(0.0001, now, Math.max(0.01, fadeSec / 4));
    window.setTimeout(() => {
      for (const osc of current.oscs) {
        try {
          osc.stop();
          osc.disconnect();
        } catch {
          // Ignore already stopped oscillators
        }
      }
      current.master.disconnect();
      current.filter.disconnect();
    }, fadeSec * 1000 + 120);
  }

  isDroneActive(): boolean {
    return this.droneActive;
  }

  dispose(): void {
    this.stopActiveReference();
    this.stopSingAlong(0.01);
    this.stopDrone();
    if (this.audioCtx) {
      void this.audioCtx.close();
      this.audioCtx = null;
    }
  }
}
