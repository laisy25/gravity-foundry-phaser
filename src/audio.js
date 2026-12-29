// Small original Web Audio synthesizer. No audio files are loaded.
// Every note is generated from oscillators, so the game remains fully offline.

const DIRECTION_NOTES = Object.freeze({
  up: 392,
  right: 523.25,
  down: 261.63,
  left: 329.63,
});

export class FoundryAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.unlocked = false;
  }

  unlock() {
    if (this.unlocked) return;
    try {
      const Context = window.AudioContext || window.webkitAudioContext;
      if (!Context) return;
      this.ctx = new Context();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.16;
      this.master.connect(this.ctx.destination);
      this.unlocked = true;
    } catch {
      this.ctx = null;
      this.master = null;
    }
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
    if (this.master) {
      this.master.gain.value = this.muted ? 0 : 0.16;
    }
  }

  tone(frequency, duration, options = {}) {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx || !this.master) return;
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    const { type = 'sine', gain = 0.5, delay = 0, glide = 0 } = options;
    const now = this.ctx.currentTime + delay;
    const oscillator = this.ctx.createOscillator();
    const envelope = this.ctx.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, now);
    if (glide) {
      oscillator.frequency.exponentialRampToValueAtTime(Math.max(40, frequency + glide), now + duration);
    }
    envelope.gain.setValueAtTime(0.0001, now);
    envelope.gain.exponentialRampToValueAtTime(gain, now + 0.018);
    envelope.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    oscillator.connect(envelope);
    envelope.connect(this.master);
    oscillator.start(now);
    oscillator.stop(now + duration + 0.04);
  }

  shift(direction) {
    this.tone(DIRECTION_NOTES[direction] || 330, 0.16, {
      type: 'triangle',
      gain: 0.34,
    });
    this.tone((DIRECTION_NOTES[direction] || 330) * 0.5, 0.22, {
      type: 'sine',
      gain: 0.18,
      delay: 0.015,
    });
  }

  shard() {
    [880, 1174.66, 1567.98].forEach((frequency, index) => {
      this.tone(frequency, 0.2, { type: 'sine', gain: 0.22, delay: index * 0.055 });
    });
  }

  win() {
    [523.25, 659.25, 783.99, 1046.5].forEach((frequency, index) => {
      this.tone(frequency, 0.42, { type: 'triangle', gain: 0.28, delay: index * 0.095 });
    });
  }

  fail() {
    this.tone(164, 0.34, { type: 'sawtooth', gain: 0.16, glide: -54 });
    this.tone(92, 0.5, { type: 'sine', gain: 0.22, delay: 0.05, glide: -22 });
  }

  click() {
    this.tone(720, 0.06, { type: 'square', gain: 0.08 });
  }
}
