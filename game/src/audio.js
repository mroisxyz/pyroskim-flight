// Procedural offline Web Audio API flight sound synthesizer for PYROSKIM:
// Engine harmonic drone, prop blade pulse, rushing wind, water drop cascade, lake skim hiss,
// stall warning horn, thunder crack, and touchdown chirp.

import { clamp } from './math.js';

export class FlightAudioSynth {
  constructor() {
    this.ctx = null;
    this.started = false;
    this.muted = false;
    this.stallTimer = 0;
  }

  ensureStarted() {
    if (this.started) {
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.24;
    this.master.connect(this.ctx.destination);

    // Engine fundamental + second harmonic turboprop oscillators
    this.engOscA = this.ctx.createOscillator();
    this.engOscB = this.ctx.createOscillator();
    this.engOscA.type = 'sawtooth';
    this.engOscB.type = 'triangle';
    this.engFilter = this.ctx.createBiquadFilter();
    this.engFilter.type = 'lowpass';
    this.engFilter.frequency.value = 220;
    this.engGain = this.ctx.createGain();
    this.engGain.gain.value = 0.0;

    this.engOscA.connect(this.engFilter);
    this.engOscB.connect(this.engFilter);
    this.engFilter.connect(this.engGain);
    this.engGain.connect(this.master);
    this.engOscA.start();
    this.engOscB.start();

    // Filtered noise channel for airflow, water drop whoosh & lake skimming hiss
    const bufLen = this.ctx.sampleRate * 2;
    const noiseBuf = this.ctx.createBuffer(1, bufLen, this.ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < bufLen; i++) data[i] = Math.random() * 2 - 1;

    this.noiseSrc = this.ctx.createBufferSource();
    this.noiseSrc.buffer = noiseBuf;
    this.noiseSrc.loop = true;
    this.noiseFilter = this.ctx.createBiquadFilter();
    this.noiseFilter.type = 'bandpass';
    this.noiseFilter.frequency.value = 650;
    this.noiseGain = this.ctx.createGain();
    this.noiseGain.gain.value = 0.0;

    this.noiseSrc.connect(this.noiseFilter);
    this.noiseFilter.connect(this.noiseGain);
    this.noiseGain.connect(this.master);
    this.noiseSrc.start();

    this.started = true;
  }

  update(dt, flight, activeScreen) {
    if (!this.started || !this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const inHangar = activeScreen === 'hangar';

    const baseFreq = flight.spec.engineType === 'twin-jetprop' ? 74 : 52;
    const targetF = baseFreq + flight.rpm * 88;
    this.engOscA.frequency.setTargetAtTime(targetF, t, 0.08);
    this.engOscB.frequency.setTargetAtTime(targetF * 1.52, t, 0.08);
    this.engFilter.frequency.setTargetAtTime(160 + flight.rpm * 480, t, 0.08);
    this.engGain.gain.setTargetAtTime(inHangar ? 0.05 : (0.14 + flight.rpm * 0.22), t, 0.12);

    // Airflow + water drop / lake scoop noise bed
    const airNoise = inHangar ? 0.0 : clamp(flight.airspeedKnots / 200, 0, 0.24);
    const waterNoise = flight.dropping ? 0.42 : flight.scooping ? 0.36 : 0;
    this.noiseFilter.frequency.setTargetAtTime(flight.dropping ? 420 : flight.scooping ? 1250 : 720, t, 0.08);
    this.noiseGain.gain.setTargetAtTime(airNoise + waterNoise, t, 0.08);

    // Stall warning cockpit horn pulse
    if (flight.stalling && !inHangar) {
      this.stallTimer -= dt;
      if (this.stallTimer <= 0) {
        this.stallTimer = 0.32;
        this.playTone(940, 0.16, 'square', 0.12);
      }
    }
  }

  playTone(freq, duration, type = 'sine', volume = 0.14) {
    if (!this.started || !this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(volume, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + duration);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t);
    osc.stop(t + duration + 0.02);
  }

  playTouchdown() {
    this.playTone(190, 0.14, 'triangle', 0.24);
    this.playTone(540, 0.07, 'sine', 0.10);
  }

  playThunder() {
    this.playTone(62, 0.85, 'sawtooth', 0.22);
  }
}
