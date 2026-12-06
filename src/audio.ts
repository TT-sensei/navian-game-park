// Audio manager: gentle looping daytime park BGM (assets/audio/park_theme.wav)
// + Web Audio API Starlight Festival fantasy music-box/harp/bell BGM sequencer
// + cute Web Audio API synthesized chimes, pops, success fanfares, fireworks, and Navian cries.

// Starlight Festival 8-bar fantasy theme (64 eighth-note steps, ~108 BPM)
// Warm, magical music-box + celesta melody in C major / A minor
const FESTIVAL_MELODY: Array<number | null> = [
  // Bar 1 (C)
  659.25, null, 783.99, null, 1046.5, null, 987.77, 783.99,
  // Bar 2 (G/B)
  880.0, null, 783.99, null, 587.33, null, null, null,
  // Bar 3 (Am)
  659.25, null, 783.99, null, 880.0, null, 1046.5, 880.0,
  // Bar 4 (Em)
  783.99, null, 659.25, null, 493.88, null, null, null,
  // Bar 5 (F)
  698.46, null, 880.0, null, 1046.5, null, 1174.66, 1046.5,
  // Bar 6 (C/E)
  1046.5, null, 783.99, null, 659.25, null, 783.99, null,
  // Bar 7 (Dm7)
  698.46, null, 659.25, null, 587.33, null, 659.25, 783.99,
  // Bar 8 (G7 -> resolve)
  783.99, null, 987.77, null, 1046.5, null, null, null,
];

// Gentle harp arpeggio chords (8 bars, 8 eighth-notes per bar)
const FESTIVAL_HARP_CHORDS: number[][] = [
  [261.63, 329.63, 392.0, 523.25, 659.25, 523.25, 392.0, 329.63], // C
  [246.94, 293.66, 392.0, 493.88, 587.33, 493.88, 392.0, 293.66], // G/B
  [220.0, 261.63, 329.63, 440.0, 523.25, 440.0, 329.63, 261.63], // Am
  [196.0, 246.94, 329.63, 392.0, 493.88, 392.0, 329.63, 246.94], // Em
  [174.61, 220.0, 261.63, 349.23, 440.0, 349.23, 261.63, 220.0], // F
  [164.81, 261.63, 329.63, 392.0, 523.25, 392.0, 329.63, 261.63], // C/E
  [146.83, 220.0, 261.63, 349.23, 440.0, 349.23, 261.63, 220.0], // Dm7
  [196.0, 246.94, 293.66, 392.0, 493.88, 587.33, 493.88, 392.0], // G7
];

const FESTIVAL_BASS_ROOTS: number[] = [
  130.81, // C3
  123.47, // B2
  110.0,  // A2
  164.81, // E3
  174.61, // F3
  164.81, // E3
  146.83, // D3
  196.0,  // G3
];

class AudioManager {
  private ctx: AudioContext | null = null;
  private bgmEl: HTMLAudioElement | null = null;
  private unlocked = false;
  private muted = false;

  // Starlight Festival Web Audio sequencer state
  private festivalRequested = false;
  private festivalPlaying = false;
  private festivalTimer: number | null = null;
  private festivalStep = 0;
  private festivalNextNoteTime = 0;
  private festivalMaster: GainNode | null = null;

  // Mini-game combo & juice audio state
  private miniGameComboActive = false;
  private comboCount = 0;
  private maxComboCount = 0;
  private comboListeners: Array<(ev: { type: 'correct' | 'miss'; combo: number; maxCombo: number }) => void> = [];

  public setMiniGameComboMode(active: boolean): void {
    this.miniGameComboActive = active;
    if (active) {
      this.comboCount = 0;
      this.maxComboCount = 0;
    }
  }

  public getCombo(): number {
    return this.comboCount;
  }

  public getMaxCombo(): number {
    return this.maxComboCount;
  }

  public onComboEvent(
    fn: (ev: { type: 'correct' | 'miss'; combo: number; maxCombo: number }) => void
  ): () => void {
    this.comboListeners.push(fn);
    return () => {
      this.comboListeners = this.comboListeners.filter((l) => l !== fn);
    };
  }

  private emitComboEvent(type: 'correct' | 'miss'): void {
    const ev = { type, combo: this.comboCount, maxCombo: this.maxComboCount };
    for (const fn of this.comboListeners) {
      fn(ev);
    }
  }

  public init(initialMuted: boolean): void {
    this.muted = initialMuted;
    if (!this.bgmEl) {
      const audio = new Audio('assets/audio/park_theme.wav');
      audio.loop = true;
      audio.volume = 0.26;
      audio.preload = 'auto';
      this.bgmEl = audio;
    }
  }

  public unlock(): void {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (!this.unlocked) {
      this.unlocked = true;
      if (!this.muted) {
        if (this.festivalRequested) {
          this.startFestivalLoop();
        } else {
          this.startBgm();
        }
      }
    }
  }

  public startBgm(): void {
    if (this.muted || !this.bgmEl || this.festivalRequested) return;
    this.bgmEl.play().catch(() => {
      // Autoplay blocked until next gesture
    });
  }

  public setFestivalMusic(active: boolean): void {
    if (this.festivalRequested === active) return;
    this.festivalRequested = active;

    if (active) {
      if (this.bgmEl) {
        this.bgmEl.pause();
      }
      if (!this.muted && this.unlocked) {
        this.startFestivalLoop();
      }
    } else {
      this.stopFestivalLoop();
      if (!this.muted && this.unlocked) {
        this.startBgm();
      }
    }
  }

  public isFestivalMusicPlaying(): boolean {
    return this.festivalPlaying && !this.muted;
  }

  private ensureFestivalMaster(): GainNode | null {
    if (!this.ctx) return null;
    if (!this.festivalMaster) {
      this.festivalMaster = this.ctx.createGain();
      this.festivalMaster.gain.setValueAtTime(0.0001, this.ctx.currentTime);
      this.festivalMaster.connect(this.ctx.destination);
    }
    return this.festivalMaster;
  }

  private startFestivalLoop(): void {
    if (this.muted || !this.unlocked) return;
    if (!this.ctx) {
      this.unlock();
    }
    if (!this.ctx) return;
    if (this.festivalPlaying) return;

    const master = this.ensureFestivalMaster();
    if (!master) return;

    const now = this.ctx.currentTime;
    master.gain.cancelScheduledValues(now);
    master.gain.setValueAtTime(Math.max(0.0001, master.gain.value), now);
    master.gain.linearRampToValueAtTime(0.9, now + 0.45);

    this.festivalPlaying = true;
    this.festivalStep = 0;
    this.festivalNextNoteTime = now + 0.08;

    const stepDur = 60 / 108 / 2; // eighth note at 108 BPM (~0.2778s)
    const scheduleAhead = 0.22;

    const tick = () => {
      if (!this.festivalPlaying || !this.ctx || this.muted) return;
      while (this.festivalNextNoteTime < this.ctx.currentTime + scheduleAhead) {
        this.scheduleFestivalStep(this.festivalStep, this.festivalNextNoteTime);
        this.festivalStep = (this.festivalStep + 1) % FESTIVAL_MELODY.length;
        this.festivalNextNoteTime += stepDur;
      }
    };

    tick();
    this.festivalTimer = window.setInterval(tick, 75);
  }

  private stopFestivalLoop(): void {
    this.festivalPlaying = false;
    if (this.festivalTimer !== null) {
      clearInterval(this.festivalTimer);
      this.festivalTimer = null;
    }
    if (this.ctx && this.festivalMaster) {
      const now = this.ctx.currentTime;
      this.festivalMaster.gain.cancelScheduledValues(now);
      this.festivalMaster.gain.setValueAtTime(Math.max(0.0001, this.festivalMaster.gain.value), now);
      this.festivalMaster.gain.linearRampToValueAtTime(0.0001, now + 0.25);
    }
  }

  private scheduleFestivalStep(step: number, time: number): void {
    if (!this.ctx || !this.festivalMaster) return;
    const bar = Math.floor(step / 8);
    const beatInBar = step % 8;

    // 1. Music-box / Celesta sparkling melody
    const melodyFreq = FESTIVAL_MELODY[step];
    if (melodyFreq) {
      this.scheduleBellNote(melodyFreq, time, 0.72, 0.11);
      // Shimmering upper harmonic sparkle
      this.scheduleBellNote(melodyFreq * 2, time + 0.006, 0.36, 0.028);
    }

    // 2. Flowing Harp Arpeggio
    const chord = FESTIVAL_HARP_CHORDS[bar % FESTIVAL_HARP_CHORDS.length];
    const harpFreq = chord[beatInBar % chord.length];
    this.scheduleHarpNote(harpFreq, time, 0.55, 0.068);

    // 3. Warm soft bass bell on bar downbeat
    if (beatInBar === 0) {
      const rootFreq = FESTIVAL_BASS_ROOTS[bar % FESTIVAL_BASS_ROOTS.length];
      this.schedulePadNote(rootFreq, time, 1.85, 0.075);
    }

    // 4. Tiny starlight twinkle chime on bar 4 & 8 tails
    if ((bar === 3 || bar === 7) && beatInBar === 6) {
      this.scheduleBellNote(1567.98, time, 0.45, 0.032); // G6 sparkle
      this.scheduleBellNote(2093.0, time + 0.11, 0.55, 0.025); // C7 sparkle
    }
  }

  private scheduleBellNote(freq: number, time: number, duration: number, volume: number): void {
    if (!this.ctx || !this.festivalMaster) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, time);

    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(volume, time + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);

    osc.connect(gain);
    gain.connect(this.festivalMaster);
    osc.start(time);
    osc.stop(time + duration + 0.03);
  }

  private scheduleHarpNote(freq: number, time: number, duration: number, volume: number): void {
    if (!this.ctx || !this.festivalMaster) return;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, time);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1900, time);
    filter.frequency.exponentialRampToValueAtTime(650, time + duration);

    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(volume, time + 0.016);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.festivalMaster);
    osc.start(time);
    osc.stop(time + duration + 0.03);
  }

  private schedulePadNote(freq: number, time: number, duration: number, volume: number): void {
    if (!this.ctx || !this.festivalMaster) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, time);

    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(volume, time + 0.12);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);

    osc.connect(gain);
    gain.connect(this.festivalMaster);
    osc.start(time);
    osc.stop(time + duration + 0.04);
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (muted) {
      if (this.bgmEl) this.bgmEl.pause();
      this.stopFestivalLoop();
    } else if (this.unlocked) {
      if (this.festivalRequested) {
        this.startFestivalLoop();
      } else if (this.bgmEl) {
        this.bgmEl.play().catch(() => {});
      }
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType = 'sine',
    volume = 0.16,
    delay = 0
  ): void {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx) return;

    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public playPop(): void {
    this.playTone(540, 0.08, 'triangle', 0.14);
    this.playTone(760, 0.09, 'sine', 0.11, 0.03);
  }

  public playCorrect(): void {
    if (this.miniGameComboActive) {
      this.comboCount += 1;
      if (this.comboCount > this.maxComboCount) {
        this.maxComboCount = this.comboCount;
      }
      this.emitComboEvent('correct');

      // Bright ascending major-scale chime as combo rises!
      const ladder = [523.25, 587.33, 659.25, 739.99, 783.99, 880.0, 987.77, 1046.5, 1174.66];
      const idx = Math.min(ladder.length - 1, this.comboCount - 1);
      const base = ladder[idx];
      this.playTone(base, 0.13, 'triangle', 0.16, 0);
      this.playTone(base * 1.25, 0.19, 'triangle', 0.16, 0.065);
      if (this.comboCount >= 3) {
        this.playTone(base * 1.5, 0.22, 'sine', 0.11, 0.12);
      }
      if (this.comboCount >= 5) {
        this.playTone(base * 2, 0.26, 'sine', 0.08, 0.16);
      }
      return;
    }

    this.playTone(587.33, 0.11, 'triangle', 0.16, 0);
    this.playTone(880.0, 0.18, 'triangle', 0.16, 0.07);
  }

  public playWrong(): void {
    if (this.miniGameComboActive) {
      this.comboCount = 0;
      this.emitComboEvent('miss');
      // Soft, friendly marimba downward nudge (kind & encouraging)
      this.playTone(310, 0.12, 'sine', 0.12, 0);
      this.playTone(255, 0.16, 'sine', 0.11, 0.085);
      return;
    }
    this.playTone(260, 0.14, 'sine', 0.14, 0);
    this.playTone(220, 0.18, 'sine', 0.12, 0.09);
  }

  public playReadyGo(step: 'ready' | 'go'): void {
    if (step === 'ready') {
      this.playTone(659.25, 0.11, 'triangle', 0.13, 0);
      this.playTone(783.99, 0.13, 'sine', 0.09, 0.06);
    } else {
      this.playTone(783.99, 0.14, 'triangle', 0.16, 0);
      this.playTone(1046.5, 0.22, 'triangle', 0.17, 0.055);
      this.playTone(1318.51, 0.24, 'sine', 0.09, 0.1);
    }
  }

  public playRewardTick(step = 0): void {
    const scale = [659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51];
    const freq = scale[step % scale.length];
    this.playTone(freq, 0.08, 'sine', 0.08, 0);
  }

  public playChirp(): void {
    this.playTone(720, 0.07, 'sine', 0.14, 0);
    this.playTone(980, 0.09, 'sine', 0.14, 0.06);
    this.playTone(1180, 0.11, 'triangle', 0.12, 0.12);
  }

  public playFanfare(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this.playTone(n, 0.24, 'triangle', 0.16, idx * 0.09);
      this.playTone(n * 2, 0.18, 'sine', 0.06, idx * 0.09 + 0.02);
    });
  }

  public playFestivalStart(): void {
    // Dreamy ascending harp + starlight celesta glissando
    const notes = [523.25, 659.25, 783.99, 987.77, 1046.5, 1318.51, 1567.98];
    notes.forEach((n, idx) => {
      this.playTone(n, 0.42, 'sine', 0.11, idx * 0.065);
      this.playTone(n * 0.5, 0.35, 'triangle', 0.06, idx * 0.065);
    });
  }

  public playFireworkChime(): void {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx) return;
    // Soft shimmering sparkle pop
    const sparkleNotes = [880, 1174.66, 1318.51, 1567.98, 2093.0];
    sparkleNotes.forEach((freq, idx) => {
      this.playTone(freq, 0.28, 'sine', 0.075, idx * 0.032);
    });
  }

  public playBuild(): void {
    const notes = [392.0, 493.88, 587.33, 783.99, 987.77];
    notes.forEach((n, idx) => {
      this.playTone(n, 0.22, 'triangle', 0.16, idx * 0.07);
    });
  }

  public playShellNote(index: number): void {
    // Pentatonic / Major bright marimba-harp scale: C5, D5, E5, F5, G5, A5
    const scale = [523.25, 587.33, 659.25, 698.46, 783.99, 880.0];
    const freq = scale[index % scale.length];
    this.playTone(freq, 0.34, 'triangle', 0.2, 0);
    this.playTone(freq * 2, 0.2, 'sine', 0.07, 0.01);
  }

  public playPitchNote(step: number, duration = 0.36): void {
    // C4 to E5 major scale for pitch discrimination games
    const scale = [261.63, 293.66, 329.63, 349.23, 392.0, 440.0, 493.88, 523.25, 587.33, 659.25];
    const clamped = Math.max(0, Math.min(scale.length - 1, step));
    const freq = scale[clamped];
    this.playTone(freq, duration, 'triangle', 0.2, 0);
    this.playTone(freq * 2, duration * 0.6, 'sine', 0.06, 0.01);
  }

  public playDrumBeat(accent = false): void {
    this.playTone(accent ? 220 : 165, 0.11, 'triangle', accent ? 0.22 : 0.14, 0);
    this.playTone(accent ? 440 : 330, 0.07, 'sine', accent ? 0.12 : 0.07, 0.01);
  }

  public playSwitchBanner(): void {
    this.playTone(523.25, 0.12, 'triangle', 0.15, 0);
    this.playTone(659.25, 0.12, 'triangle', 0.15, 0.08);
    this.playTone(783.99, 0.18, 'sine', 0.14, 0.16);
  }

  public playNavianCry(soundType: 'bell' | 'boing' | 'chirp' | 'flute' | 'marimba' | 'bubble' | 'harp' | 'drum'): void {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx) return;

    switch (soundType) {
      case 'bell':
        this.playTone(880, 0.26, 'sine', 0.15, 0);
        this.playTone(1318.5, 0.22, 'sine', 0.09, 0.04);
        break;
      case 'boing': {
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(240, now);
        osc.frequency.exponentialRampToValueAtTime(560, now + 0.14);
        osc.frequency.exponentialRampToValueAtTime(380, now + 0.26);
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.exponentialRampToValueAtTime(0.18, now + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + 0.3);
        break;
      }
      case 'chirp':
        this.playTone(740, 0.08, 'sine', 0.15, 0);
        this.playTone(1046.5, 0.11, 'sine', 0.15, 0.07);
        this.playTone(1244.5, 0.09, 'triangle', 0.11, 0.15);
        break;
      case 'flute':
        this.playTone(587.33, 0.18, 'sine', 0.14, 0);
        this.playTone(698.46, 0.24, 'sine', 0.14, 0.12);
        break;
      case 'marimba':
        this.playTone(440, 0.1, 'triangle', 0.18, 0);
        this.playTone(554.37, 0.12, 'triangle', 0.18, 0.09);
        this.playTone(659.25, 0.15, 'triangle', 0.15, 0.18);
        break;
      case 'bubble': {
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(320, now);
        osc.frequency.exponentialRampToValueAtTime(860, now + 0.15);
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.exponentialRampToValueAtTime(0.16, now + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + 0.19);
        break;
      }
      case 'harp':
        this.playTone(523.25, 0.16, 'triangle', 0.13, 0);
        this.playTone(659.25, 0.18, 'triangle', 0.13, 0.06);
        this.playTone(783.99, 0.22, 'sine', 0.13, 0.12);
        this.playTone(1046.5, 0.24, 'sine', 0.1, 0.18);
        break;
      case 'drum':
        this.playTone(196, 0.11, 'triangle', 0.2, 0);
        this.playTone(261.63, 0.13, 'triangle', 0.18, 0.1);
        break;
    }
  }
}

export const audio = new AudioManager();
