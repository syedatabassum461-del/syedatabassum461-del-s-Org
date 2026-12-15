export class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private musicGain: GainNode | null = null;

  private engineOsc: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;

  private rainSource: AudioBufferSourceNode | null = null;
  private rainGain: GainNode | null = null;

  private musicInterval: number | null = null;
  private unlocked = false;

  private masterVol = 0.7;
  private sfxVol = 0.85;
  private musicVol = 0.45;
  private muted = false;

  unlock() {
    if (this.unlocked) {
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();
      this.musicGain = this.ctx.createGain();

      this.sfxGain.connect(this.masterGain);
      this.musicGain.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);

      // Continuous engine synth (muted until driving)
      this.engineOsc = this.ctx.createOscillator();
      this.engineOsc.type = 'sawtooth';
      this.engineOsc.frequency.value = 55;
      const engineFilter = this.ctx.createBiquadFilter();
      engineFilter.type = 'lowpass';
      engineFilter.frequency.value = 260;
      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0;
      this.engineOsc.connect(engineFilter);
      engineFilter.connect(this.engineGain);
      this.engineGain.connect(this.sfxGain);
      this.engineOsc.start();

      // Rain pink/white noise loop
      const bufSize = this.ctx.sampleRate * 2;
      const noiseBuf = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < bufSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.rainSource = this.ctx.createBufferSource();
      this.rainSource.buffer = noiseBuf;
      this.rainSource.loop = true;
      const rainFilter = this.ctx.createBiquadFilter();
      rainFilter.type = 'bandpass';
      rainFilter.frequency.value = 900;
      this.rainGain = this.ctx.createGain();
      this.rainGain.gain.value = 0;
      this.rainSource.connect(rainFilter);
      rainFilter.connect(this.rainGain);
      this.rainGain.connect(this.sfxGain);
      this.rainSource.start();

      // Gentle ambient city synth chord pulse
      const chords = [
        [261.63, 329.63, 392.0],
        [220.0, 261.63, 329.63],
        [174.61, 220.0, 261.63],
        [196.0, 246.94, 293.66],
      ];
      let step = 0;
      this.musicInterval = window.setInterval(() => {
        if (!this.ctx || !this.musicGain || this.muted || this.ctx.state !== 'running') return;
        const chord = chords[step % chords.length];
        step++;
        const now = this.ctx.currentTime;
        chord.forEach((freq) => {
          if (!this.ctx || !this.musicGain) return;
          const osc = this.ctx.createOscillator();
          const g = this.ctx.createGain();
          osc.type = 'sine';
          osc.frequency.value = freq;
          g.gain.setValueAtTime(0.0001, now);
          g.gain.linearRampToValueAtTime(0.04, now + 0.8);
          g.gain.exponentialRampToValueAtTime(0.0001, now + 3.6);
          osc.connect(g);
          g.connect(this.musicGain);
          osc.start(now);
          osc.stop(now + 3.7);
        });
      }, 3800);

      this.unlocked = true;
      this.applyVolumes();
    } catch {
      // Ignore if audio blocked
    }
  }

  setVolumes(master: number, sfx: number, music: number, muted: boolean) {
    this.masterVol = master;
    this.sfxVol = sfx;
    this.musicVol = music;
    this.muted = muted;
    this.applyVolumes();
  }

  private applyVolumes() {
    if (!this.ctx || !this.masterGain || !this.sfxGain || !this.musicGain) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(this.muted ? 0 : this.masterVol, now, 0.05);
    this.sfxGain.gain.setTargetAtTime(this.sfxVol, now, 0.05);
    this.musicGain.gain.setTargetAtTime(this.musicVol, now, 0.05);
  }

  updateContinuous(inVehicle: boolean, speedAbs: number, maxSpeed: number, rainIntensity: number, paused: boolean) {
    if (!this.ctx || !this.engineOsc || !this.engineGain || !this.rainGain) return;
    const now = this.ctx.currentTime;
    if (paused) {
      this.engineGain.gain.setTargetAtTime(0, now, 0.06);
      this.rainGain.gain.setTargetAtTime(0, now, 0.06);
      return;
    }
    if (inVehicle) {
      const ratio = Math.min(1, speedAbs / Math.max(10, maxSpeed));
      this.engineOsc.frequency.setTargetAtTime(48 + ratio * 125, now, 0.06);
      this.engineGain.gain.setTargetAtTime(0.065 + ratio * 0.06, now, 0.06);
    } else {
      this.engineGain.gain.setTargetAtTime(0, now, 0.08);
    }
    this.rainGain.gain.setTargetAtTime(rainIntensity * 0.075, now, 0.2);
  }

  playFootstep(running: boolean) {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    const base = running ? 115 : 85;
    osc.frequency.setValueAtTime(base * (0.92 + Math.random() * 0.16), now);
    osc.frequency.exponentialRampToValueAtTime(35, now + 0.06);
    g.gain.setValueAtTime(running ? 0.09 : 0.05, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.07);
  }

  playJump() {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.14);
    g.gain.setValueAtTime(0.11, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  playHorn() {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    [349.23, 440].forEach((freq) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.value = freq;
      g.gain.setValueAtTime(0.09, now);
      g.gain.setValueAtTime(0.09, now + 0.22);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.3);
    });
  }

  playImpact(strength = 1) {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(110, now);
    osc.frequency.exponentialRampToValueAtTime(28, now + 0.2);
    g.gain.setValueAtTime(Math.min(0.25, 0.12 * strength), now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.24);
  }

  playChime(success = true) {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const notes = success ? [523.25, 659.25, 783.99] : [349.23, 277.18];
    notes.forEach((freq, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      const t = now + idx * 0.08;
      osc.frequency.value = freq;
      g.gain.setValueAtTime(0.11, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.3);
    });
  }

  dispose() {
    if (this.musicInterval !== null) clearInterval(this.musicInterval);
    try {
      this.engineOsc?.stop();
      this.rainSource?.stop();
      this.ctx?.close();
    } catch {
      // ignore
    }
  }
}
