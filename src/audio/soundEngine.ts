import { CarBodyType } from '../types/game';

// Web Audio API Toy Sound Synthesizer — zero latency, no external audio assets needed

class ToySoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private bgmTimer: number | null = null;
  private bgmStep = 0;
  private bgmMode: 'calm' | 'running' = 'calm';
  private bgmDuckUntil = 0;
  private visibilityBound = false;

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public unlock() {
    const ctx = this.ensureContext();
    if (ctx && !this.muted) {
      this.startBgm();
    }
    if (!this.visibilityBound && typeof document !== 'undefined') {
      this.visibilityBound = true;
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
          this.stopBgm();
        } else if (!this.muted && this.ctx) {
          this.startBgm();
        }
      });
    }
  }

  public setMuted(muted: boolean) {
    this.muted = muted;
    if (muted) {
      this.stopBgm();
    } else {
      this.ensureContext();
      this.startBgm();
    }
  }

  public setBgmMode(mode: 'calm' | 'running') {
    if (this.bgmMode === mode) return;
    this.bgmMode = mode;
    if (this.bgmTimer !== null) {
      this.stopBgm();
      if (!this.muted) this.startBgm();
    }
  }

  public startBgm() {
    if (this.muted || this.bgmTimer !== null || typeof window === 'undefined') return;
    const stepMs = this.bgmMode === 'running' ? 245 : 285;
    this.bgmTimer = window.setInterval(() => {
      this.tickBgm();
    }, stepMs);
  }

  public stopBgm() {
    if (this.bgmTimer !== null && typeof window !== 'undefined') {
      window.clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }

  /** Original cheerful toy-marimba + woodblock clockwork loop (soft volume so SFX shine!) */
  private tickBgm() {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    if (typeof document !== 'undefined' && document.hidden) return;
    const now = this.ctx.currentTime;
    if (now < this.bgmDuckUntil) return;

    // 32 eighth-note steps (4 playful bars in C major!)
    const melody: (number | null)[] = [
      523.25, null, 659.25, 783.99, 880.0, 783.99, 659.25, null,
      587.33, null, 698.46, 880.0, 783.99, null, 659.25, null,
      523.25, 659.25, 783.99, 1046.5, 880.0, null, 783.99, 659.25,
      587.33, 659.25, 698.46, 783.99, 659.25, null, null, null
    ];
    const bass: (number | null)[] = [
      261.63, null, null, null, 392.0, null, null, null,
      293.66, null, null, null, 392.0, null, null, null,
      261.63, null, null, null, 349.23, null, null, null,
      392.0, null, 293.66, null, 261.63, null, null, null
    ];

    const idx = this.bgmStep % 32;
    this.bgmStep++;

    const mFreq = melody[idx];
    if (mFreq) {
      // Soft glossy toy marimba / recorder tone
      const osc = this.ctx.createOscillator();
      const over = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      const og = this.ctx.createGain();
      osc.type = 'sine';
      over.type = 'triangle';
      osc.frequency.setValueAtTime(mFreq, now);
      over.frequency.setValueAtTime(mFreq * 2, now);
      const vol = this.bgmMode === 'running' ? 0.048 : 0.036;
      g.gain.setValueAtTime(0.0005, now);
      g.gain.linearRampToValueAtTime(vol, now + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0005, now + 0.22);
      og.gain.setValueAtTime(0.0005, now);
      og.gain.linearRampToValueAtTime(vol * 0.25, now + 0.008);
      og.gain.exponentialRampToValueAtTime(0.0005, now + 0.09);
      osc.connect(g);
      over.connect(og);
      g.connect(this.ctx.destination);
      og.connect(this.ctx.destination);
      osc.start(now);
      over.start(now);
      osc.stop(now + 0.24);
      over.stop(now + 0.11);
    }

    const bFreq = bass[idx];
    if (bFreq) {
      const bOsc = this.ctx.createOscillator();
      const bg = this.ctx.createGain();
      bOsc.type = 'triangle';
      bOsc.frequency.setValueAtTime(bFreq, now);
      bg.gain.setValueAtTime(0.0005, now);
      bg.gain.linearRampToValueAtTime(0.032, now + 0.012);
      bg.gain.exponentialRampToValueAtTime(0.0005, now + 0.24);
      bOsc.connect(bg);
      bg.connect(this.ctx.destination);
      bOsc.start(now);
      bOsc.stop(now + 0.26);
    }

    // Playful wooden clockwork tick on off-beats while the contraption is running!
    if (this.bgmMode === 'running' && idx % 2 === 1) {
      const tick = this.ctx.createOscillator();
      const tg = this.ctx.createGain();
      tick.type = 'sine';
      const f = idx % 4 === 1 ? 1050 : 880;
      tick.frequency.setValueAtTime(f, now);
      tick.frequency.exponentialRampToValueAtTime(f * 0.65, now + 0.03);
      tg.gain.setValueAtTime(0.0005, now);
      tg.gain.linearRampToValueAtTime(0.022, now + 0.004);
      tg.gain.exponentialRampToValueAtTime(0.0005, now + 0.035);
      tick.connect(tg);
      tg.connect(this.ctx.destination);
      tick.start(now);
      tick.stop(now + 0.04);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  /** Crisp glossy LEGO plastic "Pachi / Kachi!" snap sound */
  public playSnap(step = 0) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const baseFreq = 520 * Math.pow(1.08, step % 6);

    // Click transient
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(baseFreq * 1.45, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq, now + 0.045);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.28, now + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.085);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.09);

    // Secondary plastic pop
    const pop = ctx.createOscillator();
    const popGain = ctx.createGain();
    pop.type = 'sine';
    pop.frequency.setValueAtTime(baseFreq * 2.2, now + 0.015);
    pop.frequency.exponentialRampToValueAtTime(baseFreq * 1.1, now + 0.07);
    popGain.gain.setValueAtTime(0.001, now + 0.015);
    popGain.gain.linearRampToValueAtTime(0.14, now + 0.022);
    popGain.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
    pop.connect(popGain);
    popGain.connect(ctx.destination);
    pop.start(now + 0.015);
    pop.stop(now + 0.095);
  }

  /** Cheerful toy car launch rev + cute double horn "Pup-Puu!" */
  public playLaunch() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Cute engine rev
    const rev = ctx.createOscillator();
    const revGain = ctx.createGain();
    rev.type = 'sawtooth';
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(420, now);
    filter.frequency.exponentialRampToValueAtTime(1200, now + 0.28);

    rev.frequency.setValueAtTime(95, now);
    rev.frequency.exponentialRampToValueAtTime(210, now + 0.25);
    revGain.gain.setValueAtTime(0.001, now);
    revGain.gain.linearRampToValueAtTime(0.14, now + 0.04);
    revGain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);

    rev.connect(filter);
    filter.connect(revGain);
    revGain.connect(ctx.destination);
    rev.start(now);
    rev.stop(now + 0.36);

    // Friendly horn "Pup-Puu!"
    [0.02, 0.14].forEach((offset, idx) => {
      const horn = ctx.createOscillator();
      const hg = ctx.createGain();
      horn.type = 'triangle';
      const freq = idx === 0 ? 523.25 : 659.25;
      horn.frequency.setValueAtTime(freq, now + offset);
      hg.gain.setValueAtTime(0.001, now + offset);
      hg.gain.linearRampToValueAtTime(0.18, now + offset + 0.015);
      hg.gain.exponentialRampToValueAtTime(0.001, now + offset + (idx === 0 ? 0.09 : 0.16));
      horn.connect(hg);
      hg.connect(ctx.destination);
      horn.start(now + offset);
      horn.stop(now + offset + 0.18);
    });
  }

  /** Rocket boost swoosh */
  public playRocket() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const bufferSize = Math.floor(ctx.sampleRate * 0.45);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(320, now);
    filter.frequency.exponentialRampToValueAtTime(1400, now + 0.25);
    filter.Q.value = 1.6;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.22, now + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.44);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now);
  }

  /** Red button switch press "Piko!" */
  public playSwitch() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [587.33, 880].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.055);
      gain.gain.setValueAtTime(0.001, now + i * 0.055);
      gain.gain.linearRampToValueAtTime(0.22, now + i * 0.055 + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.055 + 0.14);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.055);
      osc.stop(now + i * 0.055 + 0.16);
    });
  }

  /** Domino clack rising subtly with each tile */
  public playDomino(index: number) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    const freq = 420 + (index % 10) * 48;
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.55, now + 0.05);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.2, now + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.07);
  }

  /** Bouncy spring "Boyoyooong!" */
  public playSpring() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(210, now);
    osc.frequency.exponentialRampToValueAtTime(640, now + 0.26);

    lfo.frequency.setValueAtTime(24, now);
    lfoGain.gain.setValueAtTime(45, now);
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.26, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    lfo.start(now);
    osc.stop(now + 0.38);
    lfo.stop(now + 0.38);
  }

  /** Bright rainbow xylophone scale (Do-Re-Mi-Fa-So-La-Ti-Do!) */
  public playXylophone(keyIndex: number) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const notes = [523.25, 587.33, 659.25, 698.46, 783.99, 880.0, 987.77, 1046.5];
    const freq = notes[Math.max(0, Math.min(notes.length - 1, keyIndex))];
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const overtone = ctx.createOscillator();
    const gain = ctx.createGain();
    const overGain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    overtone.type = 'triangle';
    overtone.frequency.setValueAtTime(freq * 3.0, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.28, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);

    overGain.gain.setValueAtTime(0.001, now);
    overGain.gain.linearRampToValueAtTime(0.09, now + 0.005);
    overGain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);

    osc.connect(gain);
    overtone.connect(overGain);
    gain.connect(ctx.destination);
    overGain.connect(ctx.destination);

    osc.start(now);
    overtone.start(now);
    osc.stop(now + 0.45);
    overtone.stop(now + 0.12);
  }

  /** Comical LEGO brick tower crash "Gashaaan! Kara-kara!" */
  public playCrash() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Punchy toy thud
    const thud = ctx.createOscillator();
    const thudGain = ctx.createGain();
    thud.type = 'triangle';
    thud.frequency.setValueAtTime(160, now);
    thud.frequency.exponentialRampToValueAtTime(48, now + 0.16);
    thudGain.gain.setValueAtTime(0.32, now);
    thudGain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    thud.connect(thudGain);
    thudGain.connect(ctx.destination);
    thud.start(now);
    thud.stop(now + 0.2);

    // Clattering plastic brick scatter sounds
    const scatterTimes = [0.02, 0.06, 0.11, 0.17, 0.23, 0.31, 0.39];
    scatterTimes.forEach((dt, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      const f = 540 + ((i * 213) % 680);
      osc.frequency.setValueAtTime(f, now + dt);
      osc.frequency.exponentialRampToValueAtTime(f * 0.72, now + dt + 0.04);
      g.gain.setValueAtTime(0.001, now + dt);
      g.gain.linearRampToValueAtTime(0.14 * (1 - i * 0.08), now + dt + 0.004);
      g.gain.exponentialRampToValueAtTime(0.001, now + dt + 0.055);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now + dt);
      osc.stop(now + dt + 0.065);
    });
  }

  /** Funny tape-rewind zip "Shupapapa!" */
  public playRewind() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const steps = [320, 410, 520, 660, 820, 1020];
    steps.forEach((f, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      const t = now + i * 0.055;
      osc.frequency.setValueAtTime(f, t);
      osc.frequency.exponentialRampToValueAtTime(f * 1.25, t + 0.045);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.16, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.055);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.06);
    });
  }

  /** Booster turbo zip "Gyuiiin!" */
  public playBoost() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(600, now);
    filter.frequency.exponentialRampToValueAtTime(2400, now + 0.22);
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(760, now + 0.22);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.16, now + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    osc.connect(filter);
    filter.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.3);
  }

  /** Soft pop when removing a brick */
  public playRemove() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(460, now);
    osc.frequency.exponentialRampToValueAtTime(190, now + 0.08);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.2, now + 0.01);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  /** Distinct vehicle-specific launch horn so every car sounds special! */
  public playVehicleLaunch(body: CarBodyType) {
    if (body === 'fire') {
      this.playLaunch();
      this.playFireBell();
    } else if (body === 'police') {
      this.playLaunch();
      this.playPoliceSiren();
    } else if (body === 'shinkansen') {
      this.playShinkansenHorn();
    } else if (body === 'dump') {
      this.playDumpHorn();
    } else {
      this.playLaunch();
      this.playBoost();
    }
  }

  /** Fire truck shiny bell "Kan-kan!" */
  public playFireBell() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [0, 0.14].forEach((offset) => {
      const osc = ctx.createOscillator();
      const over = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      over.type = 'triangle';
      osc.frequency.setValueAtTime(1180, now + offset);
      over.frequency.setValueAtTime(2360, now + offset);
      g.gain.setValueAtTime(0.001, now + offset);
      g.gain.linearRampToValueAtTime(0.18, now + offset + 0.006);
      g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.18);
      osc.connect(g);
      over.connect(g);
      g.connect(ctx.destination);
      osc.start(now + offset);
      over.start(now + offset);
      osc.stop(now + offset + 0.2);
      over.stop(now + offset + 0.2);
    });
  }

  /** Fire truck water splash + bell! */
  public playFireWater() {
    this.playFireBell();
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const bufferSize = Math.floor(ctx.sampleRate * 0.35);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(900, now);
    filter.frequency.exponentialRampToValueAtTime(2200, now + 0.28);
    filter.Q.value = 1.2;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.16, now + 0.04);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
    noise.connect(filter);
    filter.connect(g);
    g.connect(ctx.destination);
    noise.start(now);
  }

  /** Cute toy police siren "Uuu-uuu!" */
  public playPoliceSiren() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(640, now);
    osc.frequency.linearRampToValueAtTime(980, now + 0.16);
    osc.frequency.linearRampToValueAtTime(640, now + 0.32);
    osc.frequency.linearRampToValueAtTime(980, now + 0.46);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.18, now + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.52);
  }

  /** Iconic bright Shinkansen two-tone bullet-train horn "Paaan!" */
  public playShinkansenHorn() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [523.25, 659.25].forEach((freq) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.14, now + 0.03);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.44);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.46);
    });
  }

  /** Sturdy low dump-truck horn "Pooo-pooo!" */
  public playDumpHorn() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [0, 0.18].forEach((offset) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 650;
      osc.frequency.setValueAtTime(220, now + offset);
      g.gain.setValueAtTime(0.001, now + offset);
      g.gain.linearRampToValueAtTime(0.15, now + offset + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.15);
      osc.connect(filter);
      filter.connect(g);
      g.connect(ctx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + 0.16);
    });
  }

  /** Dump truck tipping cargo blocks "Wiin + kara-kara-kara!" */
  public playDumpTip() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const whirr = ctx.createOscillator();
    const wg = ctx.createGain();
    whirr.type = 'triangle';
    whirr.frequency.setValueAtTime(240, now);
    whirr.frequency.linearRampToValueAtTime(420, now + 0.18);
    wg.gain.setValueAtTime(0.001, now);
    wg.gain.linearRampToValueAtTime(0.12, now + 0.02);
    wg.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    whirr.connect(wg);
    wg.connect(ctx.destination);
    whirr.start(now);
    whirr.stop(now + 0.24);

    [0.08, 0.14, 0.2, 0.26].forEach((dt, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      const f = 560 + i * 110;
      osc.frequency.setValueAtTime(f, now + dt);
      osc.frequency.exponentialRampToValueAtTime(f * 0.7, now + dt + 0.04);
      g.gain.setValueAtTime(0.001, now + dt);
      g.gain.linearRampToValueAtTime(0.14, now + dt + 0.005);
      g.gain.exponentialRampToValueAtTime(0.001, now + dt + 0.055);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now + dt);
      osc.stop(now + dt + 0.06);
    });
  }

  /** Bulldozer blade scoop "Gashan!" */
  public playBladeSmash() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(320, now);
    filter.frequency.exponentialRampToValueAtTime(920, now + 0.14);
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(260, now + 0.14);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.22, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.connect(filter);
    filter.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.24);
  }

  /** Fire ladder rising ratchet "Kachi-kachi-kiin!" */
  public playLadderExtend() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [520, 660, 820, 1040].forEach((f, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      const t = now + i * 0.045;
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.14, t + 0.006);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.065);
    });
  }

  /** Playful helicopter propeller hover "Fuwaaa!" */
  public playPropellerHover() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const lfo = ctx.createOscillator();
    const lfoG = ctx.createGain();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(280, now);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.26);
    lfo.frequency.setValueAtTime(26, now);
    lfoG.gain.setValueAtTime(40, now);
    lfo.connect(lfoG);
    lfoG.connect(osc.frequency);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.16, now + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    lfo.start(now);
    osc.stop(now + 0.32);
    lfo.stop(now + 0.32);
  }

  /** Comical cartoon "Oops!" downward slide-whistle when falling into a gap */
  public playOops() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(760, now);
    osc.frequency.exponentialRampToValueAtTime(210, now + 0.34);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.22, now + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.4);
  }

  /** Cheerful balloon rescue float melody "Fuwa-fuwaa♪" */
  public playRescueFloat() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [392, 493.88, 587.33, 783.99].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      const t = now + i * 0.11;
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.06, t + 0.16);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.17, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.25);
    });
  }

  /** Cute rubber balloon "Pon!" when landing gently back at Start */
  public playBalloonPop() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(840, now + 0.055);
    g.gain.setValueAtTime(0.24, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  /** Friendly rising elevator lift hum "Wiin-wiin!" */
  public playElevatorLift() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.85);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.15, now + 0.06);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.9);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.92);
  }

  /** Classic bright elevator arrival chime "Pin-pon♪" */
  public playElevatorArrive() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [659.25, 1046.5].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      const t = now + i * 0.13;
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.24, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.36);
    });
  }

  /** Seesaw wooden clack + ball catapult "Gatan-poyon!" */
  public playSeesawTip() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Wooden clack
    const clack = ctx.createOscillator();
    const cg = ctx.createGain();
    clack.type = 'triangle';
    clack.frequency.setValueAtTime(280, now);
    clack.frequency.exponentialRampToValueAtTime(110, now + 0.07);
    cg.gain.setValueAtTime(0.26, now);
    cg.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
    clack.connect(cg);
    cg.connect(ctx.destination);
    clack.start(now);
    clack.stop(now + 0.09);

    // Ball launch boing
    const boing = ctx.createOscillator();
    const bg = ctx.createGain();
    boing.type = 'sine';
    boing.frequency.setValueAtTime(340, now + 0.05);
    boing.frequency.exponentialRampToValueAtTime(880, now + 0.24);
    bg.gain.setValueAtTime(0.001, now + 0.05);
    bg.gain.linearRampToValueAtTime(0.22, now + 0.07);
    bg.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    boing.connect(bg);
    bg.connect(ctx.destination);
    boing.start(now + 0.05);
    boing.stop(now + 0.3);
  }

  /** Rainbow windmill gate musical spin "Karankoron-kurukuru♪" */
  public playWindmillSpin() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 987.77, 1046.5, 1318.5];
    notes.forEach((f, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      const t = now + i * 0.055;
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.18, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.16);
    });
  }

  /** Toy gacha capsule rattle "Kara-kara-pon!" */
  public playGachaShake() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    [0, 0.08, 0.17].forEach((dt, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      const f = 520 + i * 140;
      osc.frequency.setValueAtTime(f, now + dt);
      osc.frequency.exponentialRampToValueAtTime(f * 0.72, now + dt + 0.05);
      g.gain.setValueAtTime(0.001, now + dt);
      g.gain.linearRampToValueAtTime(0.2, now + dt + 0.008);
      g.gain.exponentialRampToValueAtTime(0.001, now + dt + 0.065);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now + dt);
      osc.stop(now + dt + 0.07);
    });
  }

  /** Shiny toy gacha capsule crack-open fanfare "Pakaaan! Kirakira-jaaang♪" */
  public playGachaOpen() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.bgmDuckUntil = now + 1.5;

    // Capsule pop
    const pop = ctx.createOscillator();
    const pg = ctx.createGain();
    pop.type = 'sine';
    pop.frequency.setValueAtTime(220, now);
    pop.frequency.exponentialRampToValueAtTime(940, now + 0.08);
    pg.gain.setValueAtTime(0.28, now);
    pg.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    pop.connect(pg);
    pg.connect(ctx.destination);
    pop.start(now);
    pop.stop(now + 0.13);

    // Sparkling rising fanfare!
    const notes: [number, number, number][] = [
      [0.06, 523.25, 0.1],
      [0.14, 659.25, 0.1],
      [0.22, 783.99, 0.1],
      [0.3, 1046.5, 0.14],
      [0.44, 1318.5, 0.42]
    ];
    notes.forEach(([t, freq, dur]) => {
      const osc = ctx.createOscillator();
      const over = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      over.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + t);
      over.frequency.setValueAtTime(freq * 2, now + t);
      g.gain.setValueAtTime(0.001, now + t);
      g.gain.linearRampToValueAtTime(0.22, now + t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, now + t + dur + 0.18);
      osc.connect(g);
      over.connect(g);
      g.connect(ctx.destination);
      osc.start(now + t);
      over.start(now + t);
      osc.stop(now + t + dur + 0.2);
      over.stop(now + t + dur + 0.2);
    });
  }

  /** Playful original Pythagora-style celebration jingle + kusudama pop! */
  public playGoalJingle() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.bgmDuckUntil = now + 1.9;

    // Kusudama "PON!"
    const pop = ctx.createOscillator();
    const popG = ctx.createGain();
    pop.type = 'sine';
    pop.frequency.setValueAtTime(190, now);
    pop.frequency.exponentialRampToValueAtTime(720, now + 0.07);
    popG.gain.setValueAtTime(0.28, now);
    popG.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    pop.connect(popG);
    popG.connect(ctx.destination);
    pop.start(now);
    pop.stop(now + 0.13);

    // Original bouncy marimba/glockenspiel melody (C5-E5-G5-A5-G5-C6!)
    const melody: [number, number, number][] = [
      [0.08, 523.25, 0.12],
      [0.20, 659.25, 0.12],
      [0.32, 783.99, 0.12],
      [0.44, 880.0, 0.12],
      [0.56, 783.99, 0.14],
      [0.74, 1046.5, 0.42]
    ];

    melody.forEach(([t, freq, dur]) => {
      const osc = ctx.createOscillator();
      const bell = ctx.createOscillator();
      const g = ctx.createGain();
      const bg = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + t);
      bell.type = 'triangle';
      bell.frequency.setValueAtTime(freq * 2, now + t);

      g.gain.setValueAtTime(0.001, now + t);
      g.gain.linearRampToValueAtTime(0.25, now + t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, now + t + dur + 0.15);

      bg.gain.setValueAtTime(0.001, now + t);
      bg.gain.linearRampToValueAtTime(0.08, now + t + 0.008);
      bg.gain.exponentialRampToValueAtTime(0.001, now + t + 0.12);

      osc.connect(g);
      bell.connect(bg);
      g.connect(ctx.destination);
      bg.connect(ctx.destination);

      osc.start(now + t);
      bell.start(now + t);
      osc.stop(now + t + dur + 0.18);
      bell.stop(now + t + 0.15);
    });
  }
}

export const soundEngine = new ToySoundEngine();
