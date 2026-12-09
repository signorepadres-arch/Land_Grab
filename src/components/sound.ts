"use client";

// Small synthesized sound effects (no audio files). Quiet by design.

const PENTATONIC = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.51, 1567.98, 1760];

class Sfx {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  enabled = true;

  constructor() {
    if (typeof window !== "undefined") {
      try {
        this.enabled = localStorage.getItem("lg:sound") !== "off";
      } catch {}
    }
  }

  setEnabled(on: boolean) {
    this.enabled = on;
    try {
      localStorage.setItem("lg:sound", on ? "on" : "off");
    } catch {}
    if (on) this.unlock();
  }

  /** Must be called from a user gesture at least once (browsers block autoplay). */
  unlock() {
    if (!this.enabled || typeof window === "undefined") return;
    if (!this.ctx) {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.18;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === "suspended") void this.ctx.resume();
  }

  private tone(freq: number, dur: number, opts: { type?: OscillatorType; gain?: number; when?: number; slide?: number } = {}) {
    if (!this.enabled || !this.ctx || !this.master) return;
    const t = this.ctx.currentTime + (opts.when ?? 0);
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = opts.type ?? "sine";
    osc.frequency.setValueAtTime(freq, t);
    if (opts.slide) osc.frequency.exponentialRampToValueAtTime(freq * opts.slide, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(opts.gain ?? 0.6, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(this.master);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  private thump(when = 0) {
    this.tone(150, 0.16, { type: "triangle", gain: 0.7, when, slide: 0.5 });
  }

  capture() {
    this.thump();
    this.tone(523.25, 0.12, { type: "triangle", gain: 0.45, when: 0.02 });
    this.tone(783.99, 0.22, { type: "triangle", gain: 0.4, when: 0.09 });
  }

  landmark() {
    this.thump();
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this.tone(f, 0.28, { type: "triangle", gain: 0.42, when: 0.04 + i * 0.07 }));
  }

  fortressHit(n: number) {
    this.tone(110 + n * 25, 0.2, { type: "square", gain: 0.18, slide: 0.6 });
    this.tone(330 + n * 60, 0.12, { type: "triangle", gain: 0.3, when: 0.03 });
  }

  supply() {
    this.capture();
    this.tone(660, 0.3, { type: "sine", gain: 0.35, when: 0.12, slide: 1.6 });
  }

  encircle(n: number) {
    this.tone(196, 0.5, { type: "sawtooth", gain: 0.08, slide: 1.5 });
    for (let i = 0; i < Math.min(n, PENTATONIC.length); i++) {
      this.tone(PENTATONIC[i], 0.3, { type: "triangle", gain: 0.38, when: 0.45 + i * 0.12 });
    }
  }

  wrong() {
    this.tone(196, 0.18, { type: "square", gain: 0.16, slide: 0.7 });
    this.tone(147, 0.22, { type: "square", gain: 0.14, when: 0.08, slide: 0.7 });
  }

  soft() {
    this.tone(440, 0.07, { type: "sine", gain: 0.2 });
  }

  tick() {
    this.tone(1200, 0.035, { type: "square", gain: 0.12 });
  }

  complete() {
    [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98].forEach((f, i) => this.tone(f, 0.5, { type: "triangle", gain: 0.4, when: i * 0.1 }));
    this.tone(261.63, 1.2, { type: "sine", gain: 0.3, when: 0.5 });
  }

  end() {
    this.tone(392, 0.25, { type: "triangle", gain: 0.35 });
    this.tone(261.63, 0.5, { type: "triangle", gain: 0.35, when: 0.18 });
  }
}

let instance: Sfx | null = null;
export function sfx(): Sfx {
  if (!instance) instance = new Sfx();
  return instance;
}

export function buzz(pattern: number | number[]) {
  try {
    navigator.vibrate?.(pattern);
  } catch {}
}
