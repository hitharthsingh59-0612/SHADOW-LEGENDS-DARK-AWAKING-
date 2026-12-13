class SoundEngine {
  private ctx: AudioContext | null = null;
  private sfxGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private musicTimer: number | null = null;
  private musicStep = 0;
  private soundVolume = 0.75;
  private musicVolume = 0.45;
  private musicActive = false;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.sfxGain = this.ctx.createGain();
      this.musicGain = this.ctx.createGain();
      this.sfxGain.gain.value = this.soundVolume;
      this.musicGain.gain.value = this.musicVolume * 0.32;
      this.sfxGain.connect(this.ctx.destination);
      this.musicGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public setVolumes(soundVolume: number, musicVolume: number): void {
    this.soundVolume = Math.max(0, Math.min(1, soundVolume));
    this.musicVolume = Math.max(0, Math.min(1, musicVolume));
    if (this.sfxGain && this.ctx) {
      this.sfxGain.gain.setTargetAtTime(this.soundVolume, this.ctx.currentTime, 0.04);
    }
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(this.musicVolume * 0.32, this.ctx.currentTime, 0.08);
    }
  }

  public startMusic(battleMode = false): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (this.musicActive && this.musicTimer !== null) return;
    this.musicActive = true;

    const scale = battleMode
      ? [110, 130.81, 146.83, 164.81, 174.61, 220, 174.61, 146.83] // A minor dark pulse
      : [98, 116.54, 130.81, 146.83, 174.61, 146.83, 130.81, 116.54]; // G minor brooding

    const tick = () => {
      if (!this.musicActive || !this.ctx || !this.musicGain) return;
      if (this.musicVolume <= 0.01) return;

      const now = this.ctx.currentTime;
      const freq = scale[this.musicStep % scale.length];
      this.musicStep += 1;

      const osc = this.ctx.createOscillator();
      const noteGain = this.ctx.createGain();
      osc.type = this.musicStep % 4 === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, now);

      noteGain.gain.setValueAtTime(0.001, now);
      noteGain.gain.exponentialRampToValueAtTime(0.22, now + 0.06);
      noteGain.gain.exponentialRampToValueAtTime(0.001, now + 0.72);

      osc.connect(noteGain);
      noteGain.connect(this.musicGain);
      osc.start(now);
      osc.stop(now + 0.75);

      if (this.musicStep % 4 === 1) {
        const sub = this.ctx.createOscillator();
        const subGain = this.ctx.createGain();
        sub.type = 'sawtooth';
        sub.frequency.setValueAtTime(freq * 0.5, now);

        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(190, now);

        subGain.gain.setValueAtTime(0.001, now);
        subGain.gain.exponentialRampToValueAtTime(0.16, now + 0.15);
        subGain.gain.exponentialRampToValueAtTime(0.001, now + 1.4);

        sub.connect(filter);
        filter.connect(subGain);
        subGain.connect(this.musicGain);
        sub.start(now);
        sub.stop(now + 1.45);
      }
    };

    tick();
    this.musicTimer = window.setInterval(tick, battleMode ? 440 : 720);
  }

  public stopMusic(): void {
    this.musicActive = false;
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  public playSwing(heavy = false): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || this.soundVolume <= 0.01) return;
    const now = ctx.currentTime;
    const dur = heavy ? 0.22 : 0.12;

    const bufferSize = Math.floor(ctx.sampleRate * dur);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(heavy ? 520 : 1150, now);
    filter.frequency.exponentialRampToValueAtTime(heavy ? 180 : 380, now + dur);

    const g = ctx.createGain();
    g.gain.setValueAtTime(heavy ? 0.34 : 0.22, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);

    noise.connect(filter);
    filter.connect(g);
    g.connect(this.sfxGain);
    noise.start(now);
  }

  public playHit(crit = false, heavy = false): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || this.soundVolume <= 0.01) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = crit || heavy ? 'sawtooth' : 'triangle';
    osc.frequency.setValueAtTime(crit ? 260 : heavy ? 170 : 210, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + (heavy ? 0.18 : 0.11));

    g.gain.setValueAtTime(crit ? 0.42 : heavy ? 0.38 : 0.28, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + (heavy ? 0.19 : 0.12));

    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  public playParry(perfect = false): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || this.soundVolume <= 0.01) return;
    const now = ctx.currentTime;

    const freqs = perfect ? [780, 1180, 1560] : [420, 610];
    freqs.forEach((f, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now + idx * 0.02);
      g.gain.setValueAtTime(0.24, now + idx * 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now + idx * 0.02);
      osc.stop(now + 0.3);
    });
  }

  public playJump(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || this.soundVolume <= 0.01) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.exponentialRampToValueAtTime(460, now + 0.12);
    g.gain.setValueAtTime(0.16, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.14);
  }

  public playSpecial(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || this.soundVolume <= 0.01) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(480, now);
    osc.frequency.exponentialRampToValueAtTime(110, now + 0.34);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1800, now);
    filter.frequency.exponentialRampToValueAtTime(280, now + 0.34);

    g.gain.setValueAtTime(0.32, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.35);

    osc.connect(filter);
    filter.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.36);
  }

  public playUltimate(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || this.soundVolume <= 0.01) return;
    const now = ctx.currentTime;

    [110, 165, 220, 330].forEach((freq, i) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = i % 2 === 0 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(freq * 1.8, now + i * 0.05);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.5, now + 0.65);

      g.gain.setValueAtTime(0.22, now + i * 0.05);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.72);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now + i * 0.05);
      osc.stop(now + 0.75);
    });
  }

  public playBossRoar(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || this.soundVolume <= 0.01) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(135, now);
    osc.frequency.exponentialRampToValueAtTime(52, now + 0.65);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(420, now);

    g.gain.setValueAtTime(0.38, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.7);
    osc.connect(filter);
    filter.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.72);
  }

  public playVictory(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || this.soundVolume <= 0.01) return;
    const now = ctx.currentTime;
    [293.66, 369.99, 440, 587.33].forEach((freq, i) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + i * 0.11);
      g.gain.setValueAtTime(0.24, now + i * 0.11);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.11 + 0.45);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now + i * 0.11);
      osc.stop(now + i * 0.11 + 0.48);
    });
  }

  public playUiClick(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || this.soundVolume <= 0.01) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(540, now);
    osc.frequency.exponentialRampToValueAtTime(320, now + 0.05);
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.07);
  }
}

export const soundEngine = new SoundEngine();

export function triggerHaptic(enabled: boolean, ms: number): void {
  if (!enabled) return;
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate(ms);
    } catch {
      // Ignore unsupported environments
    }
  }
}
