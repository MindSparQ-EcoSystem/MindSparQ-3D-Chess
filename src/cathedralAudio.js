/**
 * Procedural Gothic Cathedral Ambient Audio & Stone Shatter SFX Engine
 * Built 100% with the Web Audio API (no external audio downloads required).
 *
 * Includes:
 *  - Synthetic stereo cathedral stone Convolver reverb (2.4s dark vaulted decay)
 *  - Continuous Gothic cathedral ambient bed (vaulted wind resonance, soft D-minor distant organ drone, crackling brazier hearth)
 *  - Tactile marble piece selection chime & heavy stone slide/thud
 *  - Dramatic melee weapon clash + multi-layered stone shatter impact & cascading rubble shards
 *  - Resonant bronze sanctum bell on Check and monumental monarch topple crash on Checkmate
 */

export class CathedralAudioEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.ambientGain = null;
    this.sfxGain = null;
    this.reverbNode = null;
    this.noiseBuffer = null;
    this.isMuted = false;
    this.isUnlocked = false;
    this.ambientStarted = false;
    this.brazierTimer = null;
    this.ambientNodes = [];
    this.lightingMood = 'midnight'; // subtle tonal shift between midnight & crimson sunset
  }

  ensureContext() {
    if (typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.isMuted ? 0.0 : 0.85;
      this.masterGain.connect(this.ctx.destination);

      // Cathedral stereo convolver reverb bus
      this.reverbNode = this.ctx.createConvolver();
      this.reverbNode.buffer = this._createCathedralImpulse(2.5, 2.8);
      const reverbWet = this.ctx.createGain();
      reverbWet.gain.value = 0.42;
      this.reverbNode.connect(reverbWet);
      reverbWet.connect(this.masterGain);

      this.ambientGain = this.ctx.createGain();
      this.ambientGain.gain.value = 0.0; // fades in smoothly once unlocked
      this.ambientGain.connect(this.masterGain);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = 0.92;
      this.sfxGain.connect(this.masterGain);
      this.sfxGain.connect(this.reverbNode);

      this.noiseBuffer = this._createWhiteNoiseBuffer(3.0);
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }

    if (!this.isUnlocked && this.ctx.state === 'running') {
      this.isUnlocked = true;
      this._startAmbientBed();
    } else if (!this.ambientStarted) {
      this._startAmbientBed();
    }

    return this.ctx;
  }

  unlock() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      ctx.resume().then(() => {
        this.isUnlocked = true;
        this._fadeAmbientToTarget();
      }).catch(() => {});
    } else {
      this.isUnlocked = true;
      this._fadeAmbientToTarget();
    }
  }

  setMuted(muted) {
    this.isMuted = Boolean(muted);
    if (this.ctx && this.masterGain) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(this.isMuted ? 0.0 : 0.85, now, 0.06);
    }
    return this.isMuted;
  }

  toggleMute() {
    if (!this.ctx) {
      this.unlock();
      return this.isMuted;
    }
    return this.setMuted(!this.isMuted);
  }

  setLightingMood(mood) {
    this.lightingMood = mood === 'crimson' ? 'crimson' : 'midnight';
    if (!this.ctx || !this.droneFilter) return;
    const now = this.ctx.currentTime;
    // Crimson sunset warms the organ drone slightly; Midnight moonlight keeps it cooler & airier
    const targetFreq = this.lightingMood === 'crimson' ? 320 : 240;
    this.droneFilter.frequency.setTargetAtTime(targetFreq, now, 0.45);
  }

  _fadeAmbientToTarget() {
    if (!this.ctx || !this.ambientGain) return;
    const now = this.ctx.currentTime;
    this.ambientGain.gain.cancelScheduledValues(now);
    this.ambientGain.gain.setTargetAtTime(0.32, now, 0.8);
  }

  _createCathedralImpulse(durationSec, decay) {
    const rate = this.ctx.sampleRate;
    const length = Math.floor(rate * durationSec);
    const impulse = this.ctx.createBuffer(2, length, rate);
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < length; i++) {
        const t = i / length;
        const env = Math.pow(1 - t, decay);
        const white = Math.random() * 2 - 1;
        // Dark stone absorption lowpass filter
        lp = lp * 0.78 + white * 0.22;
        data[i] = lp * env * 0.85;
      }
    }
    return impulse;
  }

  _createWhiteNoiseBuffer(durationSec) {
    const rate = this.ctx.sampleRate;
    const length = Math.floor(rate * durationSec);
    const buf = this.ctx.createBuffer(1, length, rate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buf;
  }

  _startAmbientBed() {
    if (this.ambientStarted || !this.ctx || !this.ambientGain) return;
    this.ambientStarted = true;
    const ctx = this.ctx;
    const now = ctx.currentTime;

    // 1. Vaulted Gothic Cathedral Wind & Stone Hall Air (slowly sweeping bandpass noise)
    const windSrc = ctx.createBufferSource();
    windSrc.buffer = this.noiseBuffer;
    windSrc.loop = true;

    const windBp = ctx.createBiquadFilter();
    windBp.type = 'bandpass';
    windBp.frequency.value = 175;
    windBp.Q.value = 1.8;

    const windLfo = ctx.createOscillator();
    windLfo.type = 'sine';
    windLfo.frequency.value = 0.085;
    const windLfoGain = ctx.createGain();
    windLfoGain.gain.value = 65;
    windLfo.connect(windLfoGain);
    windLfoGain.connect(windBp.frequency);

    const windGain = ctx.createGain();
    windGain.gain.value = 0.22;
    windSrc.connect(windBp);
    windBp.connect(windGain);
    windGain.connect(this.ambientGain);
    windGain.connect(this.reverbNode);

    windSrc.start(now);
    windLfo.start(now);

    // 2. Distant Sacred Gothic Organ / Choir Fifths Drone (D2 = 73.42Hz, A2 = 110Hz, F3 = 174.61Hz)
    const droneFilter = ctx.createBiquadFilter();
    droneFilter.type = 'lowpass';
    droneFilter.frequency.value = this.lightingMood === 'crimson' ? 320 : 240;
    droneFilter.Q.value = 0.9;
    this.droneFilter = droneFilter;

    const droneGain = ctx.createGain();
    droneGain.gain.value = 0.095;
    droneFilter.connect(droneGain);
    droneGain.connect(this.ambientGain);
    droneGain.connect(this.reverbNode);

    // Slow breathing swell on the organ drone
    const breathLfo = ctx.createOscillator();
    breathLfo.type = 'sine';
    breathLfo.frequency.value = 0.06;
    const breathDepth = ctx.createGain();
    breathDepth.gain.value = 0.032;
    breathLfo.connect(breathDepth);
    breathDepth.connect(droneGain.gain);
    breathLfo.start(now);

    const droneNotes = [
      { freq: 73.42, type: 'triangle', gain: 0.48, detune: -3 },
      { freq: 73.42, type: 'sine', gain: 0.42, detune: 4 },
      { freq: 110.0, type: 'triangle', gain: 0.30, detune: -2 },
      { freq: 146.83, type: 'sine', gain: 0.22, detune: 3 },
      { freq: 174.61, type: 'sine', gain: 0.12, detune: -4 }
    ];
    for (const n of droneNotes) {
      const osc = ctx.createOscillator();
      osc.type = n.type;
      osc.frequency.value = n.freq;
      osc.detune.value = n.detune;
      const g = ctx.createGain();
      g.gain.value = n.gain;
      osc.connect(g);
      g.connect(droneFilter);
      osc.start(now);
      this.ambientNodes.push(osc);
    }

    // 3. Warm Twin Brazier Fire Rumble + Subtle Stochastic Ember Crackles
    const fireSrc = ctx.createBufferSource();
    fireSrc.buffer = this.noiseBuffer;
    fireSrc.loop = true;
    const fireLp = ctx.createBiquadFilter();
    fireLp.type = 'lowpass';
    fireLp.frequency.value = 115;
    const fireGain = ctx.createGain();
    fireGain.gain.value = 0.14;
    fireSrc.connect(fireLp);
    fireLp.connect(fireGain);
    fireGain.connect(this.ambientGain);
    fireSrc.start(now);

    // Periodic tiny fire crackle pops
    const scheduleCrackle = () => {
      if (!this.ctx || this.isMuted || this.ctx.state !== 'running') {
        this.brazierTimer = window.setTimeout(scheduleCrackle, 800);
        return;
      }
      this._playEmberCrackle();
      this.brazierTimer = window.setTimeout(scheduleCrackle, 240 + Math.random() * 920);
    };
    this.brazierTimer = window.setTimeout(scheduleCrackle, 600);

    this._fadeAmbientToTarget();
  }

  _playEmberCrackle() {
    if (!this.ctx || !this.ambientGain || this.isMuted) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const hp = ctx.createBiquadFilter();
    hp.type = 'bandpass';
    hp.frequency.value = 2400 + Math.random() * 2800;
    hp.Q.value = 3.2;
    const g = ctx.createGain();
    const peak = 0.018 + Math.random() * 0.025;
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(peak, now + 0.003);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.022 + Math.random() * 0.02);
    src.connect(hp);
    hp.connect(g);
    g.connect(this.ambientGain);
    src.start(now, Math.random() * 1.5, 0.05);
  }

  /** Crisp carved-marble selection tap when clicking a piece */
  playPieceSelect() {
    const ctx = this.ensureContext();
    if (!ctx || this.isMuted) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(290, now + 0.075);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.14, now + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0008, now + 0.09);

    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  /** Heavy carved stone scraping smoothly over the obsidian altar followed by a placement thud */
  playStoneSlide(durationSec = 0.65) {
    const ctx = this.ensureContext();
    if (!ctx || this.isMuted) return;
    const now = ctx.currentTime;
    const dur = Math.max(0.28, Math.min(1.4, durationSec));

    // Grinding stone scrape texture
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(340, now);
    bp.frequency.linearRampToValueAtTime(240, now + dur);
    bp.Q.value = 1.6;

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.11, now + 0.08);
    g.gain.setValueAtTime(0.095, now + Math.max(0.1, dur - 0.12));
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);

    src.connect(bp);
    bp.connect(g);
    g.connect(this.sfxGain);
    src.start(now, Math.random());
    src.stop(now + dur + 0.04);

    // Firm carved-stone settle thud at the end of the glide
    this._scheduleStoneThud(now + dur * 0.92, 0.22, 92);
  }

  _scheduleStoneThud(when, volume = 0.24, baseFreq = 95) {
    if (!this.ctx || !this.sfxGain) return;
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(baseFreq * 1.45, when);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.48, when + 0.13);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, when);
    g.gain.linearRampToValueAtTime(volume, when + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0008, when + 0.18);

    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(when);
    osc.stop(when + 0.2);
  }

  /** Metallic forged-steel clash & stone crack right when the attacker strikes the defender */
  playWeaponStrike() {
    const ctx = this.ensureContext();
    if (!ctx || this.isMuted) return;
    const now = ctx.currentTime;

    // Metallic ring partials
    const ringFreqs = [880, 1420, 2360, 3190];
    for (let i = 0; i < ringFreqs.length; i++) {
      const osc = ctx.createOscillator();
      osc.type = i % 2 === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(ringFreqs[i] * (0.97 + Math.random() * 0.06), now);
      osc.frequency.exponentialRampToValueAtTime(ringFreqs[i] * 0.86, now + 0.22);

      const g = ctx.createGain();
      const amp = 0.085 / (i + 1);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(amp, now + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0006, now + 0.18 + i * 0.04);

      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.34);
    }

    // Sharp impact crack noise burst
    const crack = ctx.createBufferSource();
    crack.buffer = this.noiseBuffer;
    const hp = ctx.createBiquadFilter();
    hp.type = 'bandpass';
    hp.frequency.value = 1450;
    hp.Q.value = 1.1;
    const cg = ctx.createGain();
    cg.gain.setValueAtTime(0.001, now);
    cg.gain.linearRampToValueAtTime(0.28, now + 0.005);
    cg.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    crack.connect(hp);
    hp.connect(cg);
    cg.connect(this.sfxGain);
    crack.start(now, Math.random(), 0.14);
  }

  /**
   * Multi-layered Stone Shatter Impact SFX:
   *  1. Sub-bass seismic detonation thump
   *  2. Heavy granite fracture crunch
   *  3. 16 cascading stone-shard bounces & marble clinks echoing in the cathedral nave
   */
  playStoneShatter(intensity = 1.0) {
    const ctx = this.ensureContext();
    if (!ctx || this.isMuted) return;
    const now = ctx.currentTime;
    const gainScale = Math.max(0.5, Math.min(1.35, intensity));

    // Layer 1: Deep Sub-Bass Impact Boom
    const subOsc = ctx.createOscillator();
    subOsc.type = 'sine';
    subOsc.frequency.setValueAtTime(118, now);
    subOsc.frequency.exponentialRampToValueAtTime(32, now + 0.34);
    const subGain = ctx.createGain();
    subGain.gain.setValueAtTime(0.001, now);
    subGain.gain.linearRampToValueAtTime(0.52 * gainScale, now + 0.01);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
    subOsc.connect(subGain);
    subGain.connect(this.sfxGain);
    subOsc.start(now);
    subOsc.stop(now + 0.46);

    // Layer 2: Explosive Granite Fracture Crunch
    const crunchSrc = ctx.createBufferSource();
    crunchSrc.buffer = this.noiseBuffer;
    const crunchFilter = ctx.createBiquadFilter();
    crunchFilter.type = 'bandpass';
    crunchFilter.frequency.setValueAtTime(760, now);
    crunchFilter.frequency.exponentialRampToValueAtTime(210, now + 0.36);
    crunchFilter.Q.value = 0.85;

    const crunchGain = ctx.createGain();
    crunchGain.gain.setValueAtTime(0.001, now);
    crunchGain.gain.linearRampToValueAtTime(0.46 * gainScale, now + 0.008);
    crunchGain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);

    crunchSrc.connect(crunchFilter);
    crunchFilter.connect(crunchGain);
    crunchGain.connect(this.sfxGain);
    crunchSrc.start(now, Math.random(), 0.42);

    // Layer 3: Cascading Stone Shards & Marble Rubble Clinks hitting the altar
    const shardCount = 16;
    for (let i = 0; i < shardCount; i++) {
      const delay = 0.03 + Math.pow(i / shardCount, 1.45) * 0.78 + Math.random() * 0.06;
      const t = now + delay;
      const isLargeChunk = i < 5;

      // Resonant ceramic/marble clink oscillator
      const osc = ctx.createOscillator();
      osc.type = isLargeChunk ? 'triangle' : 'sine';
      const baseFreq = isLargeChunk
        ? 420 + Math.random() * 380
        : 1150 + Math.random() * 1950;
      osc.frequency.setValueAtTime(baseFreq, t);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.72, t + 0.055);

      const g = ctx.createGain();
      const vol = (isLargeChunk ? 0.11 : 0.055) * (1 - delay * 0.65) * gainScale;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(Math.max(0.008, vol), t + 0.003);
      g.gain.exponentialRampToValueAtTime(0.0005, t + (isLargeChunk ? 0.085 : 0.05));

      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.11);

      // Tiny gritty debris scrape on the first bounce of larger chunks
      if (isLargeChunk) {
        const grit = ctx.createBufferSource();
        grit.buffer = this.noiseBuffer;
        const gBp = ctx.createBiquadFilter();
        gBp.type = 'highpass';
        gBp.frequency.value = 1800 + Math.random() * 1200;
        const gGain = ctx.createGain();
        gGain.gain.setValueAtTime(0.0001, t);
        gGain.gain.linearRampToValueAtTime(0.08 * gainScale, t + 0.004);
        gGain.gain.exponentialRampToValueAtTime(0.0005, t + 0.055);
        grit.connect(gBp);
        gBp.connect(gGain);
        gGain.connect(this.sfxGain);
        grit.start(t, Math.random(), 0.07);
      }
    }
  }

  /** Ominous Gothic cathedral bronze bell toll when a King is placed in Check */
  playCheckWarning() {
    const ctx = this.ensureContext();
    if (!ctx || this.isMuted) return;
    const now = ctx.currentTime;

    // Inharmonic church bell partials (D3 fundamental)
    const partials = [
      { freq: 146.83, amp: 0.22, dur: 1.6 },
      { freq: 293.66, amp: 0.16, dur: 1.3 },
      { freq: 352.0, amp: 0.12, dur: 1.1 },
      { freq: 587.33, amp: 0.08, dur: 0.85 },
      { freq: 880.0, amp: 0.04, dur: 0.55 }
    ];
    for (const p of partials) {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(p.freq, now);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(p.amp, now + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0005, now + p.dur);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + p.dur + 0.05);
    }
  }

  /** Monumental stone King topple crash + solemn Sanctum Judgment chord */
  playCheckmateFall() {
    this.playStoneShatter(1.25);
    const ctx = this.ensureContext();
    if (!ctx || this.isMuted) return;
    const now = ctx.currentTime + 0.08;

    const chord = [73.42, 110.0, 146.83, 220.0, 261.63]; // Deep D minor cathedral toll
    for (let i = 0; i < chord.length; i++) {
      const osc = ctx.createOscillator();
      osc.type = i < 2 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(chord[i], now);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.14 / (1 + i * 0.25), now + 0.04);
      g.gain.exponentialRampToValueAtTime(0.0005, now + 2.6);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 2.7);
    }
  }
}
