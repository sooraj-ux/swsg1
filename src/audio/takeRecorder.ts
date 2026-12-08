/**
 * Records one lesson attempt ("take") with MediaRecorder. It can be paused
 * and resumed along with the lesson. Only the latest take is kept, in memory.
 */
export class TakeRecorder {
  private recorder: MediaRecorder | null = null;
  private chunks: Blob[] = [];

  static isSupported(): boolean {
    return typeof window !== 'undefined' && typeof window.MediaRecorder !== 'undefined';
  }

  private static pickMimeType(): string | undefined {
    const candidates = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'];
    return candidates.find((t) => MediaRecorder.isTypeSupported?.(t));
  }

  get isActive(): boolean {
    return this.recorder !== null;
  }

  start(stream: MediaStream): boolean {
    if (!TakeRecorder.isSupported()) return false;
    this.discard();
    try {
      const mimeType = TakeRecorder.pickMimeType();
      this.recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
    } catch {
      this.recorder = null;
      return false;
    }
    this.chunks = [];
    this.recorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) this.chunks.push(e.data);
    };
    this.recorder.start(1000);
    return true;
  }

  pause(): void {
    if (this.recorder?.state === 'recording') this.recorder.pause();
  }

  resume(): void {
    if (this.recorder?.state === 'paused') this.recorder.resume();
  }

  /** Stops and returns the recording, or null if nothing was recorded. */
  stop(): Promise<Blob | null> {
    const rec = this.recorder;
    this.recorder = null;
    if (!rec || rec.state === 'inactive') return Promise.resolve(null);
    return new Promise((resolve) => {
      rec.onstop = () => {
        const type = rec.mimeType || 'audio/webm';
        const blob = this.chunks.length > 0 ? new Blob(this.chunks, { type }) : null;
        this.chunks = [];
        resolve(blob);
      };
      rec.stop();
    });
  }

  discard(): void {
    const rec = this.recorder;
    this.recorder = null;
    this.chunks = [];
    if (rec && rec.state !== 'inactive') {
      rec.ondataavailable = null;
      rec.onstop = null;
      try {
        rec.stop();
      } catch {
        // Already stopped
      }
    }
  }
}
