/**
 * 100% Procedural Web Audio API Brass Music Box Synthesizer.
 * Plays an authentic plucked steel-comb rendition of "Silent Night" (平安夜),
 * custom punched-paper couple duet strips, mechanical winding ticks, and crystal chimes.
 */

import { getStepFrequencies, STRIP_PRESETS, STRIP_STEPS } from '../utils/coupleRituals';

export type MusicBoxMode = 'silent_night' | 'strip';

interface NoteEvent {
  freq: number;
  beats: number;
  harmony?: number;
}

// Gentle, tender "Silent Night" arranged for a 18-note brass music box (Key of G / high octave)
const SILENT_NIGHT_MELODY: NoteEvent[] = [
  { freq: 783.99, beats: 1.5, harmony: 392.0 }, // G5
  { freq: 880.0, beats: 0.5 }, // A5
  { freq: 783.99, beats: 1.0, harmony: 493.88 }, // G5
  { freq: 659.25, beats: 3.0, harmony: 392.0 }, // E5

  { freq: 783.99, beats: 1.5, harmony: 392.0 }, // G5
  { freq: 880.0, beats: 0.5 }, // A5
  { freq: 783.99, beats: 1.0, harmony: 493.88 }, // G5
  { freq: 659.25, beats: 3.0, harmony: 392.0 }, // E5

  { freq: 1174.66, beats: 2.0, harmony: 587.33 }, // D6
  { freq: 1174.66, beats: 1.0, harmony: 698.46 }, // D6
  { freq: 987.77, beats: 3.0, harmony: 493.88 }, // B5

  { freq: 1046.5, beats: 2.0, harmony: 523.25 }, // C6
  { freq: 1046.5, beats: 1.0, harmony: 659.25 }, // C6
  { freq: 783.99, beats: 3.0, harmony: 392.0 }, // G5

  { freq: 880.0, beats: 2.0, harmony: 440.0 }, // A5
  { freq: 880.0, beats: 1.0, harmony: 523.25 }, // A5
  { freq: 1046.5, beats: 1.5, harmony: 659.25 }, // C6
  { freq: 987.77, beats: 0.5 }, // B5
  { freq: 880.0, beats: 1.0, harmony: 523.25 }, // A5

  { freq: 783.99, beats: 1.5, harmony: 392.0 }, // G5
  { freq: 880.0, beats: 0.5 }, // A5
  { freq: 783.99, beats: 1.0, harmony: 493.88 }, // G5
  { freq: 659.25, beats: 3.0, harmony: 392.0 }, // E5

  { freq: 1174.66, beats: 2.0, harmony: 587.33 }, // D6
  { freq: 1174.66, beats: 1.0, harmony: 698.46 }, // D6
  { freq: 1318.51, beats: 1.5, harmony: 783.99 }, // E6
  { freq: 1174.66, beats: 0.5 }, // D6
  { freq: 987.77, beats: 1.0, harmony: 587.33 }, // B5

  { freq: 1046.5, beats: 3.0, harmony: 523.25 }, // C6
  { freq: 1318.51, beats: 3.0, harmony: 659.25 }, // E6

  { freq: 1046.5, beats: 1.0, harmony: 523.25 }, // C6
  { freq: 783.99, beats: 1.0, harmony: 392.0 }, // G5
  { freq: 659.25, beats: 1.0, harmony: 392.0 }, // E5
  { freq: 783.99, beats: 1.5, harmony: 392.0 }, // G5
  { freq: 698.46, beats: 0.5 }, // F5
  { freq: 587.33, beats: 1.0, harmony: 349.23 }, // D5
  { freq: 523.25, beats: 4.0, harmony: 261.63 }, // C5
];

export class MusicBoxAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private playing = false;
  private muted = false;
  private mode: MusicBoxMode = 'silent_night';
  private stripSteps: number[] = [...STRIP_PRESETS.first_snow];
  private stripCol = 0;
  private onStepChange: ((step: number | null) => void) | null = null;
  private noteIndex = 0;
  private timerId: number | null = null;
  private readonly beatMs = 460;
  private readonly stripStepMs = 360;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.45;
      this.masterGain.connect(this.ctx.destination);
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private pluckTine(freq: number, velocity = 1.0, delaySec = 0) {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.muted) return;

    const now = ctx.currentTime + delaySec;

    // Fundamental tine sine
    const osc1 = ctx.createOscillator();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(freq, now);

    // Metallic inharmonic overtone (2.756x gives authentic music-box steel tine shimmer)
    const osc2 = ctx.createOscillator();
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(freq * 2.756, now);

    // Warm second harmonic
    const osc3 = ctx.createOscillator();
    osc3.type = 'sine';
    osc3.frequency.setValueAtTime(freq * 2.0, now);

    const env1 = ctx.createGain();
    env1.gain.setValueAtTime(0.0001, now);
    env1.gain.exponentialRampToValueAtTime(0.22 * velocity, now + 0.008);
    env1.gain.exponentialRampToValueAtTime(0.0001, now + 2.1);

    const env2 = ctx.createGain();
    env2.gain.setValueAtTime(0.0001, now);
    env2.gain.exponentialRampToValueAtTime(0.045 * velocity, now + 0.004);
    env2.gain.exponentialRampToValueAtTime(0.0001, now + 0.32);

    const env3 = ctx.createGain();
    env3.gain.setValueAtTime(0.0001, now);
    env3.gain.exponentialRampToValueAtTime(0.05 * velocity, now + 0.008);
    env3.gain.exponentialRampToValueAtTime(0.0001, now + 0.95);

    osc1.connect(env1);
    osc2.connect(env2);
    osc3.connect(env3);

    env1.connect(this.masterGain);
    env2.connect(this.masterGain);
    env3.connect(this.masterGain);

    osc1.start(now);
    osc2.start(now);
    osc3.start(now);

    osc1.stop(now + 2.2);
    osc2.stop(now + 0.4);
    osc3.stop(now + 1.1);
  }

  public playWindUpSound() {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain || this.muted) return;
    // 4 crisp metallic ratchet clicks
    for (let i = 0; i < 4; i++) {
      const t = ctx.currentTime + i * 0.065;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(1400 + i * 90, t);
      osc.frequency.exponentialRampToValueAtTime(420, t + 0.025);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.05, t + 0.003);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.03);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.035);
    }
  }

  public playSnowChime() {
    if (this.muted) return;
    const sparkleNotes = [1567.98, 1975.53, 2349.32, 2637.02];
    sparkleNotes.forEach((f, idx) => {
      this.pluckTine(f, 0.38 - idx * 0.05, idx * 0.055);
    });
  }

  public previewNote(freq: number) {
    if (this.muted) return;
    this.ensureContext();
    this.pluckTine(freq, 0.72, 0);
  }

  public setMode(mode: MusicBoxMode) {
    if (this.mode === mode) return;
    this.mode = mode;
    this.noteIndex = 0;
    this.stripCol = 0;
    if (this.playing) {
      if (this.timerId !== null) {
        window.clearTimeout(this.timerId);
        this.timerId = null;
      }
      if (mode !== 'strip') {
        this.onStepChange?.(null);
      }
      this.scheduleNext(120);
    } else if (mode !== 'strip') {
      this.onStepChange?.(null);
    }
  }

  public setStripSteps(steps: number[]) {
    this.stripSteps = steps.slice(0, STRIP_STEPS);
  }

  public setOnStepChange(cb: ((step: number | null) => void) | null) {
    this.onStepChange = cb;
  }

  public start() {
    if (this.playing) return;
    this.ensureContext();
    this.playing = true;
    this.playWindUpSound();
    this.scheduleNext(260);
  }

  private scheduleNext(initialDelayMs?: number) {
    if (!this.playing) return;
    const run = () => {
      if (!this.playing) return;

      if (this.mode === 'strip') {
        const col = this.stripCol % STRIP_STEPS;
        this.onStepChange?.(col);
        const freqs = getStepFrequencies(this.stripSteps, col);
        freqs.forEach((f, idx) => {
          // Subtle 14ms mechanical comb stagger so chords shimmer naturally
          this.pluckTine(f, idx === 0 ? 0.92 : 0.66, idx * 0.014);
        });
        this.stripCol = (col + 1) % STRIP_STEPS;
        this.timerId = window.setTimeout(run, this.stripStepMs);
        return;
      }

      this.onStepChange?.(null);
      const note = SILENT_NIGHT_MELODY[this.noteIndex];
      this.pluckTine(note.freq, 1.0);
      if (note.harmony) {
        this.pluckTine(note.harmony, 0.48, 0.015);
      }
      this.noteIndex = (this.noteIndex + 1) % SILENT_NIGHT_MELODY.length;
      const durationMs = note.beats * this.beatMs;
      this.timerId = window.setTimeout(run, durationMs);
    };

    if (initialDelayMs !== undefined) {
      this.timerId = window.setTimeout(run, initialDelayMs);
    } else {
      run();
    }
  }

  public stop() {
    this.playing = false;
    this.onStepChange?.(null);
    if (this.timerId !== null) {
      window.clearTimeout(this.timerId);
      this.timerId = null;
    }
  }

  public setMuted(muted: boolean) {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.45, this.ctx.currentTime, 0.04);
    }
  }

  public dispose() {
    this.stop();
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
      this.masterGain = null;
    }
  }
}
