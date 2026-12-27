const MUTE_STORAGE_KEY = 'gtie_audio_muted_v2';

// Upbeat 32-step Tycoon BGM loop (C Major -> A Minor -> F Major -> G7 at 112 BPM)
const BGM_MELODY: Array<number | null> = [
  523.25, null, 659.25, 783.99, null, 659.25, 587.33, 523.25,
  440.0, null, 523.25, 659.25, null, 523.25, 493.88, 440.0,
  349.23, null, 440.0, 523.25, 659.25, null, 523.25, 440.0,
  392.0, null, 493.88, 587.33, 783.99, null, 659.25, 587.33,
];

const BGM_BASS: Array<number | null> = [
  130.81, null, null, null, 196.0, null, 130.81, null,
  110.0, null, null, null, 164.81, null, 110.0, null,
  87.31, null, null, null, 130.81, null, 87.31, null,
  98.0, null, null, null, 146.83, null, 196.0, null,
];

class AudioManager {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private bgmGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private muted = false;
  private unlocked = false;
  private listenersBound = false;

  // BGM scheduler state
  private bgmTimer: number | null = null;
  private bgmStep = 0;

  // Cooldowns & combo state so rapid pickups sound crisp without clipping
  private lastCashMs = 0;
  private cashStreak = 0;
  private lastTickMs = 0;

  private bindGlobalUnlockListeners(): void {
    if (this.listenersBound || typeof window === 'undefined') return;
    this.listenersBound = true;

    const handleGesture = () => {
      this.unlock();
    };

    window.addEventListener('touchstart', handleGesture, { passive: true });
    window.addEventListener('touchend', handleGesture, { passive: true });
    window.addEventListener('pointerdown', handleGesture, { passive: true });
    window.addEventListener('click', handleGesture, { passive: true });
    window.addEventListener('keydown', handleGesture, { passive: true });

    document.addEventListener('visibilitychange', () => {
      if (!this.ctx) return;
      if (document.hidden) {
        this.stopBgmLoop();
        if (this.ctx.state === 'running') {
          this.ctx.suspend().catch(() => {});
        }
      } else if (!this.muted && this.unlocked) {
        this.ctx
          .resume()
          .then(() => this.startBgmLoop())
          .catch(() => {});
      }
    });
  }

  public initMuteFromStorage(): boolean {
    this.bindGlobalUnlockListeners();
    if (typeof window === 'undefined') return false;
    try {
      this.muted = window.localStorage.getItem(MUTE_STORAGE_KEY) === '1';
    } catch {
      this.muted = false;
    }
    return this.muted;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(nextMuted: boolean): boolean {
    this.muted = nextMuted;
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(MUTE_STORAGE_KEY, nextMuted ? '1' : '0');
      } catch {
        // Ignore storage errors in private browsing
      }
    }

    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(nextMuted ? 0 : 0.78, this.ctx.currentTime, 0.02);
    }

    if (nextMuted) {
      this.stopBgmLoop();
    } else {
      this.unlock();
      this.startBgmLoop();
    }
    return this.muted;
  }

  public toggleMute(): boolean {
    const next = this.setMuted(!this.muted);
    if (!next) {
      this.unlock();
      this.playTone(660, 990, 0.09, 'sine', 0.35);
    }
    return next;
  }

  // Unlocks mobile Chrome/Safari/iOS Web Audio on first tap/drag and starts BGM
  public unlock(): void {
    if (typeof window === 'undefined') return;
    this.bindGlobalUnlockListeners();

    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;

      const ctx = new AudioCtx();
      this.ctx = ctx;

      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.value = -14;
      compressor.knee.value = 18;
      compressor.ratio.value = 4;
      compressor.connect(ctx.destination);

      this.masterGain = ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.78;
      this.masterGain.connect(compressor);

      this.sfxGain = ctx.createGain();
      this.sfxGain.gain.value = 0.95;
      this.sfxGain.connect(this.masterGain);

      this.bgmGain = ctx.createGain();
      this.bgmGain.gain.value = 0.24;
      this.bgmGain.connect(this.masterGain);

      // Pre-build tiny white-noise buffer for soft hi-hat rhythm
      const bufSize = Math.floor(ctx.sampleRate * 0.06);
      const buf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < bufSize; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufSize * 0.28));
      }
      this.noiseBuffer = buf;
    }

    // Play silent 1-sample buffer to force-unlock iOS / Android WebView audio hardware
    try {
      const silentBuf = this.ctx.createBuffer(1, 1, 22050);
      const src = this.ctx.createBufferSource();
      src.buffer = silentBuf;
      src.connect(this.ctx.destination);
      src.start(0);
    } catch {
      // Ignore if already unlocked
    }

    if (this.ctx.state === 'suspended') {
      this.ctx
        .resume()
        .then(() => {
          this.unlocked = true;
          if (!this.muted) this.startBgmLoop();
        })
        .catch(() => {});
    } else if (this.ctx.state === 'running') {
      this.unlocked = true;
      if (!this.muted) this.startBgmLoop();
    }
  }

  // ==================== PROCEDURAL BACKGROUND MUSIC (BGM) ====================

  private startBgmLoop(): void {
    if (typeof window === 'undefined' || this.muted || this.bgmTimer !== null) return;
    if (!this.ctx || !this.bgmGain || this.ctx.state !== 'running') return;

    this.playBgmStep();
    this.bgmTimer = window.setInterval(() => {
      if (this.muted || !this.ctx || this.ctx.state !== 'running' || document.hidden) return;
      this.playBgmStep();
    }, 268); // 112 BPM eighth-note groove
  }

  private stopBgmLoop(): void {
    if (this.bgmTimer !== null && typeof window !== 'undefined') {
      window.clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }

  private playBgmStep(): void {
    if (!this.ctx || !this.bgmGain) return;
    const ctx = this.ctx;
    const out = this.bgmGain;
    const now = ctx.currentTime + 0.01;
    const step = this.bgmStep % BGM_MELODY.length;
    this.bgmStep = (this.bgmStep + 1) % BGM_MELODY.length;

    // 1. Warm Marimba Lead Note
    const leadFreq = BGM_MELODY[step];
    if (leadFreq) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(leadFreq, now);

      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.28, now + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);

      osc.connect(g);
      g.connect(out);
      osc.start(now);
      osc.stop(now + 0.26);
    }

    // 2. Soft Bouncy Bassline
    const bassFreq = BGM_BASS[step];
    if (bassFreq) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(bassFreq, now);

      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.42, now + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.36);

      osc.connect(g);
      g.connect(out);
      osc.start(now);
      osc.stop(now + 0.38);
    }

    // 3. Light Off-Beat Shaker Pulse
    if (step % 2 === 1 && this.noiseBuffer) {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;

      const filter = ctx.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.value = 5500;

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.09, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.045);

      src.connect(filter);
      filter.connect(g);
      g.connect(out);
      src.start(now);
    }
  }

  // ==================== CRISP SOUND EFFECTS (SFX) ====================

  private getReadySfx(): { ctx: AudioContext; out: GainNode } | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx || !this.sfxGain) {
      this.unlock();
    }
    if (!this.ctx || !this.sfxGain) return null;

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
      if (!this.unlocked) return null;
    }
    if (this.ctx.state === 'closed') return null;
    return { ctx: this.ctx, out: this.sfxGain };
  }

  private playTone(
    startFreq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    delay = 0
  ) {
    const ready = this.getReadySfx();
    if (!ready) return;
    const { ctx, out } = ready;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(40, startFreq), now);
    if (endFreq !== startFreq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + Math.min(0.012, duration * 0.25));
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(out);

    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  // 1. Brew / Pickup Pop — pitch climbs with taller stacks
  public playBrewPop(stackLevel = 1): void {
    const pitchBoost = Math.pow(1.045, Math.min(stackLevel, 16));
    const base = 360 * pitchBoost;
    this.playTone(base, base * 1.65, 0.09, 'sine', 0.48);
    this.playTone(base * 2, base * 2.2, 0.05, 'triangle', 0.18, 0.015);
  }

  // 2. Serve Swoosh — light arc pop when item flies to counter
  public playServeSwoosh(): void {
    this.playTone(540, 300, 0.095, 'triangle', 0.3);
  }

  // 3. Cash Collect Chime — rising combo shimmer when collecting cash
  public playCashChime(): void {
    const nowMs = performance.now();
    if (nowMs - this.lastCashMs < 45) return;

    if (nowMs - this.lastCashMs < 360) {
      this.cashStreak = Math.min(10, this.cashStreak + 1);
    } else {
      this.cashStreak = 0;
    }
    this.lastCashMs = nowMs;

    const mult = Math.pow(1.055, this.cashStreak);
    this.playTone(987.77 * mult, 987.77 * mult, 0.085, 'sine', 0.38, 0);
    this.playTone(1318.51 * mult, 1318.51 * mult, 0.17, 'triangle', 0.42, 0.045);
  }

  // 4. Pad Drain Tick — rhythmic click while paying into a BUY pad
  public playPadTick(): void {
    const nowMs = performance.now();
    if (nowMs - this.lastTickMs < 105) return;
    this.lastTickMs = nowMs;
    this.playTone(640, 780, 0.05, 'triangle', 0.24);
  }

  // 5. Upgrade & Staff Hire Chime — ascending major arpeggio
  public playUpgradeChime(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, i) => {
      this.playTone(freq, freq, 0.17, 'triangle', 0.38, i * 0.055);
    });
  }

  // 6. Building Unlock / War Victory Fanfare
  public playUnlockFanfare(isLandmark = false): void {
    const notes = isLandmark
      ? [392.0, 523.25, 659.25, 783.99, 1046.5, 1318.51]
      : [440.0, 554.37, 659.25, 880.0];

    notes.forEach((freq, i) => {
      const delay = i * (isLandmark ? 0.07 : 0.06);
      const dur = i === notes.length - 1 ? 0.45 : 0.17;
      this.playTone(freq, freq, dur, 'triangle', 0.42, delay);
      this.playTone(freq * 0.5, freq * 0.5, dur, 'sine', 0.28, delay);
    });
  }

  // 7. Table Clean Sparkle
  public playCleanPop(): void {
    this.playTone(740, 1220, 0.12, 'sine', 0.34);
  }

  // 8. VIP Critic Arrival Ding
  public playVipArrival(): void {
    this.playTone(880, 880, 0.12, 'sine', 0.36, 0);
    this.playTone(1174.66, 1174.66, 0.26, 'triangle', 0.38, 0.1);
  }

  // 9. Error / Robbery Alert Thud
  public playError(): void {
    this.playTone(220, 145, 0.14, 'sawtooth', 0.22);
  }
}

export const audio = new AudioManager();
