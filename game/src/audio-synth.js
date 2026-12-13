// All sound is synthesized with WebAudio: no audio files, no network.
// Footsteps, key chimes, door creaks, patroller warnings and a soft drone.
export class AudioSynth {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  ensureStarted() {
    if (this.ctx || typeof AudioContext === "undefined") return;
    this.ctx = new AudioContext();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
    this.startAmbientDrone();
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }

  tone(freq, seconds, type = "sine", volume = 0.2, slideTo = null, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + seconds);
    gain.gain.setValueAtTime(volume, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + seconds);
    osc.connect(gain).connect(this.master);
    osc.start(t0);
    osc.stop(t0 + seconds + 0.02);
  }

  footstep() { this.tone(140 + Math.random() * 40, 0.07, "triangle", 0.05); }
  bumpWall() { this.tone(90, 0.1, "square", 0.06, 60); }
  pickupGem() { this.tone(1320, 0.16, "sine", 0.16, 1980); }
  pickupKey() { [880, 1174, 1568].forEach((f, i) => this.tone(f, 0.22, "triangle", 0.18, null, i * 0.09)); }
  pickupOil() { this.tone(520, 0.3, "sine", 0.15, 780); }
  doorOpens() { this.tone(180, 0.55, "sawtooth", 0.07, 90); this.tone(660, 0.3, "triangle", 0.12, null, 0.25); }
  doorLocked() { this.tone(220, 0.14, "square", 0.1); this.tone(185, 0.18, "square", 0.1, null, 0.13); }
  patrollerSpotsYou() { this.tone(392, 0.22, "sawtooth", 0.09, 587); }
  echoPing() { this.tone(1568, 0.5, "sine", 0.14, 1174); this.tone(2093, 0.4, "sine", 0.07, 1568, 0.12); }
  hurt() { this.tone(330, 0.35, "sawtooth", 0.16, 110); }
  levelComplete() { [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.4, "triangle", 0.18, null, i * 0.13)); }
  gameOver() { [392, 330, 262, 196].forEach((f, i) => this.tone(f, 0.45, "triangle", 0.16, null, i * 0.18)); }

  startAmbientDrone() {
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = 73.4; // low D, a cave hum
    gain.gain.value = 0.035;
    lfo.frequency.value = 0.07;
    lfoGain.gain.value = 0.02;
    lfo.connect(lfoGain).connect(gain.gain);
    osc.connect(gain).connect(this.master);
    osc.start();
    lfo.start();
  }
}
