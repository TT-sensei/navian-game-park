(() => {
  // build/phaser-global-shim.js
  var PhaserGlobal = window.Phaser;
  var phaser_global_shim_default = PhaserGlobal;

  // src/audio.ts
  var FESTIVAL_MELODY = [
    // Bar 1 (C)
    659.25,
    null,
    783.99,
    null,
    1046.5,
    null,
    987.77,
    783.99,
    // Bar 2 (G/B)
    880,
    null,
    783.99,
    null,
    587.33,
    null,
    null,
    null,
    // Bar 3 (Am)
    659.25,
    null,
    783.99,
    null,
    880,
    null,
    1046.5,
    880,
    // Bar 4 (Em)
    783.99,
    null,
    659.25,
    null,
    493.88,
    null,
    null,
    null,
    // Bar 5 (F)
    698.46,
    null,
    880,
    null,
    1046.5,
    null,
    1174.66,
    1046.5,
    // Bar 6 (C/E)
    1046.5,
    null,
    783.99,
    null,
    659.25,
    null,
    783.99,
    null,
    // Bar 7 (Dm7)
    698.46,
    null,
    659.25,
    null,
    587.33,
    null,
    659.25,
    783.99,
    // Bar 8 (G7 -> resolve)
    783.99,
    null,
    987.77,
    null,
    1046.5,
    null,
    null,
    null
  ];
  var FESTIVAL_HARP_CHORDS = [
    [261.63, 329.63, 392, 523.25, 659.25, 523.25, 392, 329.63],
    // C
    [246.94, 293.66, 392, 493.88, 587.33, 493.88, 392, 293.66],
    // G/B
    [220, 261.63, 329.63, 440, 523.25, 440, 329.63, 261.63],
    // Am
    [196, 246.94, 329.63, 392, 493.88, 392, 329.63, 246.94],
    // Em
    [174.61, 220, 261.63, 349.23, 440, 349.23, 261.63, 220],
    // F
    [164.81, 261.63, 329.63, 392, 523.25, 392, 329.63, 261.63],
    // C/E
    [146.83, 220, 261.63, 349.23, 440, 349.23, 261.63, 220],
    // Dm7
    [196, 246.94, 293.66, 392, 493.88, 587.33, 493.88, 392]
    // G7
  ];
  var FESTIVAL_BASS_ROOTS = [
    130.81,
    // C3
    123.47,
    // B2
    110,
    // A2
    164.81,
    // E3
    174.61,
    // F3
    164.81,
    // E3
    146.83,
    // D3
    196
    // G3
  ];
  var AudioManager = class {
    ctx = null;
    bgmEl = null;
    unlocked = false;
    muted = false;
    // Starlight Festival Web Audio sequencer state
    festivalRequested = false;
    festivalPlaying = false;
    festivalTimer = null;
    festivalStep = 0;
    festivalNextNoteTime = 0;
    festivalMaster = null;
    // Mini-game combo & juice audio state
    miniGameComboActive = false;
    comboCount = 0;
    maxComboCount = 0;
    comboListeners = [];
    setMiniGameComboMode(active) {
      this.miniGameComboActive = active;
      if (active) {
        this.comboCount = 0;
        this.maxComboCount = 0;
      }
    }
    getCombo() {
      return this.comboCount;
    }
    getMaxCombo() {
      return this.maxComboCount;
    }
    onComboEvent(fn) {
      this.comboListeners.push(fn);
      return () => {
        this.comboListeners = this.comboListeners.filter((l) => l !== fn);
      };
    }
    emitComboEvent(type) {
      const ev = { type, combo: this.comboCount, maxCombo: this.maxComboCount };
      for (const fn of this.comboListeners) {
        fn(ev);
      }
    }
    init(initialMuted) {
      this.muted = initialMuted;
      if (!this.bgmEl) {
        const audio2 = new Audio("assets/audio/park_theme.wav");
        audio2.loop = true;
        audio2.volume = 0.26;
        audio2.preload = "auto";
        this.bgmEl = audio2;
      }
    }
    unlock() {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) {
          this.ctx = new AudioCtx();
        }
      }
      if (this.ctx && this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {
        });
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
    startBgm() {
      if (this.muted || !this.bgmEl || this.festivalRequested) return;
      this.bgmEl.play().catch(() => {
      });
    }
    setFestivalMusic(active) {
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
    isFestivalMusicPlaying() {
      return this.festivalPlaying && !this.muted;
    }
    ensureFestivalMaster() {
      if (!this.ctx) return null;
      if (!this.festivalMaster) {
        this.festivalMaster = this.ctx.createGain();
        this.festivalMaster.gain.setValueAtTime(1e-4, this.ctx.currentTime);
        this.festivalMaster.connect(this.ctx.destination);
      }
      return this.festivalMaster;
    }
    startFestivalLoop() {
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
      master.gain.setValueAtTime(Math.max(1e-4, master.gain.value), now);
      master.gain.linearRampToValueAtTime(0.9, now + 0.45);
      this.festivalPlaying = true;
      this.festivalStep = 0;
      this.festivalNextNoteTime = now + 0.08;
      const stepDur = 60 / 108 / 2;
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
    stopFestivalLoop() {
      this.festivalPlaying = false;
      if (this.festivalTimer !== null) {
        clearInterval(this.festivalTimer);
        this.festivalTimer = null;
      }
      if (this.ctx && this.festivalMaster) {
        const now = this.ctx.currentTime;
        this.festivalMaster.gain.cancelScheduledValues(now);
        this.festivalMaster.gain.setValueAtTime(Math.max(1e-4, this.festivalMaster.gain.value), now);
        this.festivalMaster.gain.linearRampToValueAtTime(1e-4, now + 0.25);
      }
    }
    scheduleFestivalStep(step, time) {
      if (!this.ctx || !this.festivalMaster) return;
      const bar = Math.floor(step / 8);
      const beatInBar = step % 8;
      const melodyFreq = FESTIVAL_MELODY[step];
      if (melodyFreq) {
        this.scheduleBellNote(melodyFreq, time, 0.72, 0.11);
        this.scheduleBellNote(melodyFreq * 2, time + 6e-3, 0.36, 0.028);
      }
      const chord = FESTIVAL_HARP_CHORDS[bar % FESTIVAL_HARP_CHORDS.length];
      const harpFreq = chord[beatInBar % chord.length];
      this.scheduleHarpNote(harpFreq, time, 0.55, 0.068);
      if (beatInBar === 0) {
        const rootFreq = FESTIVAL_BASS_ROOTS[bar % FESTIVAL_BASS_ROOTS.length];
        this.schedulePadNote(rootFreq, time, 1.85, 0.075);
      }
      if ((bar === 3 || bar === 7) && beatInBar === 6) {
        this.scheduleBellNote(1567.98, time, 0.45, 0.032);
        this.scheduleBellNote(2093, time + 0.11, 0.55, 0.025);
      }
    }
    scheduleBellNote(freq, time, duration, volume) {
      if (!this.ctx || !this.festivalMaster) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, time);
      gain.gain.setValueAtTime(1e-4, time);
      gain.gain.linearRampToValueAtTime(volume, time + 0.012);
      gain.gain.exponentialRampToValueAtTime(1e-4, time + duration);
      osc.connect(gain);
      gain.connect(this.festivalMaster);
      osc.start(time);
      osc.stop(time + duration + 0.03);
    }
    scheduleHarpNote(freq, time, duration, volume) {
      if (!this.ctx || !this.festivalMaster) return;
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, time);
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(1900, time);
      filter.frequency.exponentialRampToValueAtTime(650, time + duration);
      gain.gain.setValueAtTime(1e-4, time);
      gain.gain.linearRampToValueAtTime(volume, time + 0.016);
      gain.gain.exponentialRampToValueAtTime(1e-4, time + duration);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.festivalMaster);
      osc.start(time);
      osc.stop(time + duration + 0.03);
    }
    schedulePadNote(freq, time, duration, volume) {
      if (!this.ctx || !this.festivalMaster) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, time);
      gain.gain.setValueAtTime(1e-4, time);
      gain.gain.linearRampToValueAtTime(volume, time + 0.12);
      gain.gain.exponentialRampToValueAtTime(1e-4, time + duration);
      osc.connect(gain);
      gain.connect(this.festivalMaster);
      osc.start(time);
      osc.stop(time + duration + 0.04);
    }
    setMuted(muted) {
      this.muted = muted;
      if (muted) {
        if (this.bgmEl) this.bgmEl.pause();
        this.stopFestivalLoop();
      } else if (this.unlocked) {
        if (this.festivalRequested) {
          this.startFestivalLoop();
        } else if (this.bgmEl) {
          this.bgmEl.play().catch(() => {
          });
        }
      }
    }
    isMuted() {
      return this.muted;
    }
    playTone(freq, duration, type = "sine", volume = 0.16, delay = 0) {
      if (this.muted) return;
      this.unlock();
      if (!this.ctx) return;
      const now = this.ctx.currentTime + delay;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(1e-4, now);
      gain.gain.exponentialRampToValueAtTime(volume, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(1e-4, now + duration);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    }
    playPop() {
      this.playTone(540, 0.08, "triangle", 0.14);
      this.playTone(760, 0.09, "sine", 0.11, 0.03);
    }
    playCorrect() {
      if (this.miniGameComboActive) {
        this.comboCount += 1;
        if (this.comboCount > this.maxComboCount) {
          this.maxComboCount = this.comboCount;
        }
        this.emitComboEvent("correct");
        const ladder = [523.25, 587.33, 659.25, 739.99, 783.99, 880, 987.77, 1046.5, 1174.66];
        const idx = Math.min(ladder.length - 1, this.comboCount - 1);
        const base = ladder[idx];
        this.playTone(base, 0.13, "triangle", 0.16, 0);
        this.playTone(base * 1.25, 0.19, "triangle", 0.16, 0.065);
        if (this.comboCount >= 3) {
          this.playTone(base * 1.5, 0.22, "sine", 0.11, 0.12);
        }
        if (this.comboCount >= 5) {
          this.playTone(base * 2, 0.26, "sine", 0.08, 0.16);
        }
        return;
      }
      this.playTone(587.33, 0.11, "triangle", 0.16, 0);
      this.playTone(880, 0.18, "triangle", 0.16, 0.07);
    }
    playWrong() {
      if (this.miniGameComboActive) {
        this.comboCount = 0;
        this.emitComboEvent("miss");
        this.playTone(310, 0.12, "sine", 0.12, 0);
        this.playTone(255, 0.16, "sine", 0.11, 0.085);
        return;
      }
      this.playTone(260, 0.14, "sine", 0.14, 0);
      this.playTone(220, 0.18, "sine", 0.12, 0.09);
    }
    playReadyGo(step) {
      if (step === "ready") {
        this.playTone(659.25, 0.11, "triangle", 0.13, 0);
        this.playTone(783.99, 0.13, "sine", 0.09, 0.06);
      } else {
        this.playTone(783.99, 0.14, "triangle", 0.16, 0);
        this.playTone(1046.5, 0.22, "triangle", 0.17, 0.055);
        this.playTone(1318.51, 0.24, "sine", 0.09, 0.1);
      }
    }
    playRewardTick(step = 0) {
      const scale = [659.25, 783.99, 880, 1046.5, 1174.66, 1318.51];
      const freq = scale[step % scale.length];
      this.playTone(freq, 0.08, "sine", 0.08, 0);
    }
    playChirp() {
      this.playTone(720, 0.07, "sine", 0.14, 0);
      this.playTone(980, 0.09, "sine", 0.14, 0.06);
      this.playTone(1180, 0.11, "triangle", 0.12, 0.12);
    }
    playFanfare() {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((n, idx) => {
        this.playTone(n, 0.24, "triangle", 0.16, idx * 0.09);
        this.playTone(n * 2, 0.18, "sine", 0.06, idx * 0.09 + 0.02);
      });
    }
    playFestivalStart() {
      const notes = [523.25, 659.25, 783.99, 987.77, 1046.5, 1318.51, 1567.98];
      notes.forEach((n, idx) => {
        this.playTone(n, 0.42, "sine", 0.11, idx * 0.065);
        this.playTone(n * 0.5, 0.35, "triangle", 0.06, idx * 0.065);
      });
    }
    playFireworkChime() {
      if (this.muted) return;
      this.unlock();
      if (!this.ctx) return;
      const sparkleNotes = [880, 1174.66, 1318.51, 1567.98, 2093];
      sparkleNotes.forEach((freq, idx) => {
        this.playTone(freq, 0.28, "sine", 0.075, idx * 0.032);
      });
    }
    playBuild() {
      const notes = [392, 493.88, 587.33, 783.99, 987.77];
      notes.forEach((n, idx) => {
        this.playTone(n, 0.22, "triangle", 0.16, idx * 0.07);
      });
    }
    playShellNote(index) {
      const scale = [523.25, 587.33, 659.25, 698.46, 783.99, 880];
      const freq = scale[index % scale.length];
      this.playTone(freq, 0.34, "triangle", 0.2, 0);
      this.playTone(freq * 2, 0.2, "sine", 0.07, 0.01);
    }
    playPitchNote(step, duration = 0.36) {
      const scale = [261.63, 293.66, 329.63, 349.23, 392, 440, 493.88, 523.25, 587.33, 659.25];
      const clamped = Math.max(0, Math.min(scale.length - 1, step));
      const freq = scale[clamped];
      this.playTone(freq, duration, "triangle", 0.2, 0);
      this.playTone(freq * 2, duration * 0.6, "sine", 0.06, 0.01);
    }
    playDrumBeat(accent = false) {
      this.playTone(accent ? 220 : 165, 0.11, "triangle", accent ? 0.22 : 0.14, 0);
      this.playTone(accent ? 440 : 330, 0.07, "sine", accent ? 0.12 : 0.07, 0.01);
    }
    playSwitchBanner() {
      this.playTone(523.25, 0.12, "triangle", 0.15, 0);
      this.playTone(659.25, 0.12, "triangle", 0.15, 0.08);
      this.playTone(783.99, 0.18, "sine", 0.14, 0.16);
    }
    playNavianCry(soundType) {
      if (this.muted) return;
      this.unlock();
      if (!this.ctx) return;
      switch (soundType) {
        case "bell":
          this.playTone(880, 0.26, "sine", 0.15, 0);
          this.playTone(1318.5, 0.22, "sine", 0.09, 0.04);
          break;
        case "boing": {
          const now = this.ctx.currentTime;
          const osc = this.ctx.createOscillator();
          const gain = this.ctx.createGain();
          osc.type = "triangle";
          osc.frequency.setValueAtTime(240, now);
          osc.frequency.exponentialRampToValueAtTime(560, now + 0.14);
          osc.frequency.exponentialRampToValueAtTime(380, now + 0.26);
          gain.gain.setValueAtTime(1e-3, now);
          gain.gain.exponentialRampToValueAtTime(0.18, now + 0.02);
          gain.gain.exponentialRampToValueAtTime(1e-3, now + 0.28);
          osc.connect(gain);
          gain.connect(this.ctx.destination);
          osc.start(now);
          osc.stop(now + 0.3);
          break;
        }
        case "chirp":
          this.playTone(740, 0.08, "sine", 0.15, 0);
          this.playTone(1046.5, 0.11, "sine", 0.15, 0.07);
          this.playTone(1244.5, 0.09, "triangle", 0.11, 0.15);
          break;
        case "flute":
          this.playTone(587.33, 0.18, "sine", 0.14, 0);
          this.playTone(698.46, 0.24, "sine", 0.14, 0.12);
          break;
        case "marimba":
          this.playTone(440, 0.1, "triangle", 0.18, 0);
          this.playTone(554.37, 0.12, "triangle", 0.18, 0.09);
          this.playTone(659.25, 0.15, "triangle", 0.15, 0.18);
          break;
        case "bubble": {
          const now = this.ctx.currentTime;
          const osc = this.ctx.createOscillator();
          const gain = this.ctx.createGain();
          osc.type = "sine";
          osc.frequency.setValueAtTime(320, now);
          osc.frequency.exponentialRampToValueAtTime(860, now + 0.15);
          gain.gain.setValueAtTime(1e-3, now);
          gain.gain.exponentialRampToValueAtTime(0.16, now + 0.02);
          gain.gain.exponentialRampToValueAtTime(1e-3, now + 0.17);
          osc.connect(gain);
          gain.connect(this.ctx.destination);
          osc.start(now);
          osc.stop(now + 0.19);
          break;
        }
        case "harp":
          this.playTone(523.25, 0.16, "triangle", 0.13, 0);
          this.playTone(659.25, 0.18, "triangle", 0.13, 0.06);
          this.playTone(783.99, 0.22, "sine", 0.13, 0.12);
          this.playTone(1046.5, 0.24, "sine", 0.1, 0.18);
          break;
        case "drum":
          this.playTone(196, 0.11, "triangle", 0.2, 0);
          this.playTone(261.63, 0.13, "triangle", 0.18, 0.1);
          break;
      }
    }
  };
  var audio = new AudioManager();

  // src/data/monsters.ts
  var NAVIAN_COLORS = ["\u3042\u304B", "\u3042\u304A", "\u307F\u3069\u308A", "\u304D\u3044\u308D", "\u3080\u3089\u3055\u304D", "\u30D4\u30F3\u30AF"];
  var NAVIAN_HORN_COLORS = ["\u3042\u304B", "\u304D\u3044\u308D", "\u3057\u308D"];
  var NAVIAN_HORNS = [0, 1, 2];
  var NAVIAN_EARS = ["\u5927\u304D\u3044", "\u5C0F\u3055\u3044", "\u306A\u3057"];
  var NAVIAN_TAILS = ["\u3057\u307E\u6A21\u69D8", "\u307E\u308B\u3044", "\u9577\u3044", "\u306A\u3057"];
  var NAVIAN_SHAPES = ["\u4E38\u578B", "\u3068\u304C\u308A", "\u3075\u3063\u304F\u3089"];
  var NAVIAN_PATTERNS = ["none", "spots", "stripes", "star"];
  var NAVIAN_COLOR_PALETTE = {
    \u3042\u304B: { fill: "#eb5959", dark: "#c43b3b", light: "#ff8a8a", belly: "#ffe0e0" },
    \u3042\u304A: { fill: "#4a99eb", dark: "#2c72bd", light: "#82c0ff", belly: "#dcf0ff" },
    \u307F\u3069\u308A: { fill: "#4ab874", dark: "#2d8a51", light: "#84db9e", belly: "#dffae8" },
    \u304D\u3044\u308D: { fill: "#f4c23d", dark: "#c99318", light: "#ffe082", belly: "#fff5d1" },
    \u3080\u3089\u3055\u304D: { fill: "#9c6de0", dark: "#7246b5", light: "#c3a1f7", belly: "#eee3ff" },
    \u30D4\u30F3\u30AF: { fill: "#f075ad", dark: "#c44982", light: "#ffa8cf", belly: "#ffe3f0" }
  };
  var HORN_COLOR_HEX = {
    \u3042\u304B: "#e84848",
    \u304D\u3044\u308D: "#ffd154",
    \u3057\u308D: "#fff4dc"
  };
  var SOUND_TYPE_LABELS = {
    bell: "\u30C1\u30EA\u30F3\u266A\uFF08\u3059\u305A\uFF09",
    boing: "\u30D3\u30E8\u30FC\u30F3\u266A\uFF08\u306F\u305A\u307F\uFF09",
    chirp: "\u30D4\u30D4\u30C3\u266A\uFF08\u3053\u3068\u308A\uFF09",
    flute: "\u30DB\u30FC\u266A\uFF08\u3075\u3048\uFF09",
    marimba: "\u30DD\u30B3\u30DD\u30B3\u266A\uFF08\u3082\u3063\u304D\u3093\uFF09",
    bubble: "\u30DD\u30EF\u30EF\u30F3\u266A\uFF08\u3042\u308F\uFF09",
    harp: "\u30DD\u30ED\u30ED\u30F3\u266A\uFF08\u30CF\u30FC\u30D7\uFF09",
    drum: "\u30C8\u30F3\u30C8\u30F3\u266A\uFF08\u305F\u3044\u3053\uFF09"
  };
  var NAVIANS = [
    {
      id: "happa-squirrel-leafy",
      name: "\u306F\u3063\u3071\u30EA\u30B9",
      emoji: "\u{1F43F}\uFE0F",
      landId: "ugokasu",
      sheetFrame: 0,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako/happa-squirrel-leafy.webp",
      title: "\u30D1\u30FC\u30AF\u306E\u65B0\u3057\u3044\u3068\u3082\u3060\u3061",
      description: "\u306F\u3063\u3071\u30EA\u30B9\u306F \u3046\u3054\u304D\u306E\u5CF6\u3067\u51FA\u4F1A\u3048\u308B\u30CA\u30D3\u30A2\u30F3\u3002\u3044\u3063\u3057\u3087\u306B\u904A\u3076\u3068 \u3068\u3063\u3066\u3082\u3088\u308D\u3053\u3076\u3088\u3002",
      favoriteSpot: "\u3046\u3054\u304D\u306E\u5CF6\u306E\u4E18\u306E\u3046\u3048",
      stage: "base",
      chainId: "happa-squirrel-leafy",
      traits: {
        mainColor: "\u30D4\u30F3\u30AF",
        horns: 2,
        hornColor: "\u3057\u308D",
        ears: "\u306A\u3057",
        tail: "\u3057\u307E\u6A21\u69D8",
        wings: true,
        bodyShape: "\u4E38\u578B",
        soundType: "harp",
        specialty: "\u97F3",
        pattern: "star"
      }
    },
    {
      id: "happa-squirrel-leafy-evolved",
      name: "\u306F\u3063\u3071\u30EA\u30B9\u30FB\u30A8\u30DC\u30EB",
      emoji: "\u{1F43F}\uFE0F",
      landId: "ugokasu",
      sheetFrame: 1,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-evolved/happa-squirrel-leafy-evolved.webp",
      title: "\u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F",
      description: "\u3057\u3093\u304B\u3057\u3066 \u305F\u304F\u307E\u3057\u304F\u306A\u3063\u305F \u306F\u3063\u3071\u30EA\u30B9\u30FB\u30A8\u30DC\u30EB\u3002\u3067\u3082 \u3084\u3055\u3057\u3055\u306F \u305D\u306E\u307E\u307E\u3002",
      favoriteSpot: "\u5CF6\u306E\u6728\u306E\u6A4B\u306E\u305D\u3070",
      stage: "evolved",
      chainId: "happa-squirrel-leafy",
      traits: {
        mainColor: "\u3080\u3089\u3055\u304D",
        horns: 2,
        hornColor: "\u304D\u3044\u308D",
        ears: "\u5927\u304D\u3044",
        tail: "\u307E\u308B\u3044",
        wings: false,
        bodyShape: "\u3075\u3063\u304F\u3089",
        soundType: "flute",
        specialty: "\u304A\u3064\u304B\u3044",
        pattern: "stripes"
      }
    },
    {
      id: "happa-squirrel-leafy-lastevo",
      name: "\u306F\u3063\u3071\u30EA\u30B9\u30FB\u30E9\u30B9\u30A8\u30DC",
      emoji: "\u{1F43F}\uFE0F",
      landId: "ugokasu",
      sheetFrame: 2,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-lastevo/happa-squirrel-leafy-lastevo.webp",
      title: "\u304B\u304C\u3084\u304F \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B",
      description: "\u306F\u3063\u3071\u30EA\u30B9\u306E \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B\u306E \u3059\u304C\u305F\u3002\u30D1\u30FC\u30AF\u3067\u3082 \u3081\u3063\u305F\u306B\u4F1A\u3048\u306A\u3044 \u3059\u3054\u3044\u30CA\u30D3\u30A2\u30F3\u3060\u3088\uFF01",
      favoriteSpot: "\u5CF6\u306E\u6728\u306E\u6A4B\u306E\u305D\u3070",
      stage: "lastevo",
      chainId: "happa-squirrel-leafy",
      traits: {
        mainColor: "\u307F\u3069\u308A",
        horns: 0,
        hornColor: "\u3042\u304B",
        ears: "\u5C0F\u3055\u3044",
        tail: "\u307E\u308B\u3044",
        wings: true,
        bodyShape: "\u3075\u3063\u304F\u3089",
        soundType: "bubble",
        specialty: "\u97F3",
        pattern: "none"
      }
    },
    {
      id: "hinoko-ember-newt",
      name: "\u3072\u306E\u3053\u30A4\u30E2\u30EA",
      emoji: "\u{1F98E}",
      landId: "mitsukeru",
      sheetFrame: 3,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako/hinoko-ember-newt.webp",
      title: "\u307F\u3093\u306A\u306E\u4EBA\u6C17\u8005",
      description: "\u307F\u3064\u3051\u308B\u68EE\u3067\u306E\u3093\u3073\u308A\u66AE\u3089\u3057\u3066\u3044\u308B \u3072\u306E\u3053\u30A4\u30E2\u30EA\u3002\u306A\u3067\u3066\u3082\u3089\u3046\u306E\u304C\u5927\u597D\u304D\uFF01",
      favoriteSpot: "\u68EE\u306E\u5927\u304D\u306A\u6728\u306E\u4E0B",
      stage: "base",
      chainId: "hinoko-ember-newt",
      traits: {
        mainColor: "\u304D\u3044\u308D",
        horns: 0,
        hornColor: "\u3042\u304B",
        ears: "\u5927\u304D\u3044",
        tail: "\u307E\u308B\u3044",
        wings: false,
        bodyShape: "\u3075\u3063\u304F\u3089",
        soundType: "marimba",
        specialty: "\u3059\u3070\u3057\u3063\u3053\u3044",
        pattern: "star"
      }
    },
    {
      id: "hinoko-ember-newt-evolved",
      name: "\u3072\u306E\u3053\u30A4\u30E2\u30EA\u30FB\u30A8\u30DC\u30EB",
      emoji: "\u{1F98E}",
      landId: "mitsukeru",
      sheetFrame: 4,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-evolved/hinoko-ember-newt-evolved.webp",
      title: "\u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F",
      description: "\u3057\u3093\u304B\u3057\u3066 \u305F\u304F\u307E\u3057\u304F\u306A\u3063\u305F \u3072\u306E\u3053\u30A4\u30E2\u30EA\u30FB\u30A8\u30DC\u30EB\u3002\u3067\u3082 \u3084\u3055\u3057\u3055\u306F \u305D\u306E\u307E\u307E\u3002",
      favoriteSpot: "\u68EE\u306E\u30A2\u30B9\u30EC\u30C1\u30C3\u30AF\u306E\u305D\u3070",
      stage: "evolved",
      chainId: "hinoko-ember-newt",
      traits: {
        mainColor: "\u30D4\u30F3\u30AF",
        horns: 2,
        hornColor: "\u3057\u308D",
        ears: "\u5927\u304D\u3044",
        tail: "\u9577\u3044",
        wings: true,
        bodyShape: "\u3068\u304C\u308A",
        soundType: "bell",
        specialty: "\u304A\u3064\u304B\u3044",
        pattern: "star"
      }
    },
    {
      id: "hinoko-ember-newt-lastevo",
      name: "\u3072\u306E\u3053\u30A4\u30E2\u30EA\u30FB\u30E9\u30B9\u30A8\u30DC",
      emoji: "\u{1F98E}",
      landId: "mitsukeru",
      sheetFrame: 5,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-lastevo/hinoko-ember-newt-lastevo.webp",
      title: "\u304B\u304C\u3084\u304F \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B",
      description: "\u30AD\u30E9\u30AD\u30E9\u306B \u304B\u304C\u3084\u304F \u3072\u306E\u3053\u30A4\u30E2\u30EA\u30FB\u30E9\u30B9\u30A8\u30DC\u3002\u4F1A\u3048\u305F\u3089 \u3068\u3063\u3066\u3082\u30E9\u30C3\u30AD\u30FC\uFF01",
      favoriteSpot: "\u68EE\u306E\u5927\u304D\u306A\u6728\u306E\u4E0B",
      stage: "lastevo",
      chainId: "hinoko-ember-newt",
      traits: {
        mainColor: "\u30D4\u30F3\u30AF",
        horns: 0,
        hornColor: "\u3057\u308D",
        ears: "\u5C0F\u3055\u3044",
        tail: "\u3057\u307E\u6A21\u69D8",
        wings: false,
        bodyShape: "\u3068\u304C\u308A",
        soundType: "harp",
        specialty: "\u5909\u8EAB",
        pattern: "none"
      }
    },
    {
      id: "kinoko-apple-mushroom",
      name: "\u308A\u3093\u3054\u30AD\u30CE\u30B3",
      emoji: "\u{1F344}",
      landId: "hirameki",
      sheetFrame: 6,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako/kinoko-apple-mushroom.webp",
      title: "\u3084\u3055\u3057\u3044\u68EE\u306E\u5B50",
      description: "\u3072\u3089\u3081\u304D\u5DE5\u623F\u3067\u306E\u3093\u3073\u308A\u66AE\u3089\u3057\u3066\u3044\u308B \u308A\u3093\u3054\u30AD\u30CE\u30B3\u3002\u306A\u3067\u3066\u3082\u3089\u3046\u306E\u304C\u5927\u597D\u304D\uFF01",
      favoriteSpot: "\u5DE5\u623F\u306E\u6B6F\u8ECA\u30BF\u30EF\u30FC\u306E\u4E0B",
      stage: "base",
      chainId: "kinoko-apple-mushroom",
      traits: {
        mainColor: "\u3042\u304B",
        horns: 0,
        hornColor: "\u3042\u304B",
        ears: "\u306A\u3057",
        tail: "\u3057\u307E\u6A21\u69D8",
        wings: true,
        bodyShape: "\u3075\u3063\u304F\u3089",
        soundType: "bubble",
        specialty: "\u3059\u3070\u3057\u3063\u3053\u3044",
        pattern: "stripes"
      }
    },
    {
      id: "kinoko-apple-mushroom-evolved",
      name: "\u308A\u3093\u3054\u30AD\u30CE\u30B3\u30FB\u30A8\u30DC\u30EB",
      emoji: "\u{1F344}",
      landId: "hirameki",
      sheetFrame: 7,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-evolved/kinoko-apple-mushroom-evolved.webp",
      title: "\u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F",
      description: "\u3057\u3093\u304B\u3057\u3066 \u305F\u304F\u307E\u3057\u304F\u306A\u3063\u305F \u308A\u3093\u3054\u30AD\u30CE\u30B3\u30FB\u30A8\u30DC\u30EB\u3002\u3067\u3082 \u3084\u3055\u3057\u3055\u306F \u305D\u306E\u307E\u307E\u3002",
      favoriteSpot: "\u5DE5\u623F\u306E\u6B6F\u8ECA\u30BF\u30EF\u30FC\u306E\u4E0B",
      stage: "evolved",
      chainId: "kinoko-apple-mushroom",
      traits: {
        mainColor: "\u3042\u304B",
        horns: 0,
        hornColor: "\u3042\u304B",
        ears: "\u5C0F\u3055\u3044",
        tail: "\u9577\u3044",
        wings: false,
        bodyShape: "\u3068\u304C\u308A",
        soundType: "chirp",
        specialty: "\u5909\u8EAB",
        pattern: "stripes"
      }
    },
    {
      id: "kinoko-apple-mushroom-lastevo",
      name: "\u308A\u3093\u3054\u30AD\u30CE\u30B3\u30FB\u30E9\u30B9\u30A8\u30DC",
      emoji: "\u{1F344}",
      landId: "hirameki",
      sheetFrame: 8,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-lastevo/kinoko-apple-mushroom-lastevo.webp",
      title: "\u304B\u304C\u3084\u304F \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B",
      description: "\u30AD\u30E9\u30AD\u30E9\u306B \u304B\u304C\u3084\u304F \u308A\u3093\u3054\u30AD\u30CE\u30B3\u30FB\u30E9\u30B9\u30A8\u30DC\u3002\u4F1A\u3048\u305F\u3089 \u3068\u3063\u3066\u3082\u30E9\u30C3\u30AD\u30FC\uFF01",
      favoriteSpot: "\u5DE5\u623F\u306E\u30D9\u30E9\u30F3\u30C0",
      stage: "lastevo",
      chainId: "kinoko-apple-mushroom",
      traits: {
        mainColor: "\u3080\u3089\u3055\u304D",
        horns: 1,
        hornColor: "\u304D\u3044\u308D",
        ears: "\u5C0F\u3055\u3044",
        tail: "\u307E\u308B\u3044",
        wings: false,
        bodyShape: "\u3075\u3063\u304F\u3089",
        soundType: "bell",
        specialty: "\u304A\u3064\u304B\u3044",
        pattern: "stripes"
      }
    },
    {
      id: "komorin-little-night-bat",
      name: "\u3053\u3082\u308A\u3093\u30CA\u30A4\u30C8\u30D0\u30C3\u30C8",
      emoji: "\u{1F332}",
      landId: "ugokasu",
      sheetFrame: 9,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako/komorin-little-night-bat.webp",
      title: "\u3084\u3055\u3057\u3044\u68EE\u306E\u5B50",
      description: "\u3046\u3054\u304D\u306E\u5CF6\u3067\u306E\u3093\u3073\u308A\u66AE\u3089\u3057\u3066\u3044\u308B \u3053\u3082\u308A\u3093\u30CA\u30A4\u30C8\u30D0\u30C3\u30C8\u3002\u306A\u3067\u3066\u3082\u3089\u3046\u306E\u304C\u5927\u597D\u304D\uFF01",
      favoriteSpot: "\u5CF6\u306E\u6728\u306E\u6A4B\u306E\u305D\u3070",
      stage: "base",
      chainId: "komorin-little-night-bat",
      traits: {
        mainColor: "\u3042\u304B",
        horns: 0,
        hornColor: "\u3042\u304B",
        ears: "\u5927\u304D\u3044",
        tail: "\u306A\u3057",
        wings: true,
        bodyShape: "\u3068\u304C\u308A",
        soundType: "marimba",
        specialty: "\u3059\u3070\u3057\u3063\u3053\u3044",
        pattern: "stripes"
      }
    },
    {
      id: "komorin-little-night-bat-evolved",
      name: "\u3053\u3082\u308A\u3093\u30CA\u30A4\u30C8\u30D0\u30C3\u30C8\u30FB\u30A8\u30DC\u30EB",
      emoji: "\u{1F332}",
      landId: "ugokasu",
      sheetFrame: 10,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-evolved/komorin-little-night-bat-evolved.webp",
      title: "\u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F",
      description: "\u3053\u3082\u308A\u3093\u30CA\u30A4\u30C8\u30D0\u30C3\u30C8\u304C \u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F\u3002\u3082\u3063\u3068\u5143\u6C17\u3067\u3001\u3082\u3063\u3068\u30AD\u30E9\u30AD\u30E9\u306B\u306A\u3063\u305F\u3088\uFF01",
      favoriteSpot: "\u5CF6\u306E\u6728\u306E\u6A4B\u306E\u305D\u3070",
      stage: "evolved",
      chainId: "komorin-little-night-bat",
      traits: {
        mainColor: "\u307F\u3069\u308A",
        horns: 0,
        hornColor: "\u3042\u304B",
        ears: "\u5927\u304D\u3044",
        tail: "\u307E\u308B\u3044",
        wings: false,
        bodyShape: "\u3068\u304C\u308A",
        soundType: "drum",
        specialty: "\u97F3",
        pattern: "star"
      }
    },
    {
      id: "komorin-little-night-bat-lastevo",
      name: "\u3053\u3082\u308A\u3093\u30CA\u30A4\u30C8\u30D0\u30C3\u30C8\u30FB\u30E9\u30B9\u30A8\u30DC",
      emoji: "\u{1F332}",
      landId: "ugokasu",
      sheetFrame: 11,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-lastevo/komorin-little-night-bat-lastevo.webp",
      title: "\u304B\u304C\u3084\u304F \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B",
      description: "\u30AD\u30E9\u30AD\u30E9\u306B \u304B\u304C\u3084\u304F \u3053\u3082\u308A\u3093\u30CA\u30A4\u30C8\u30D0\u30C3\u30C8\u30FB\u30E9\u30B9\u30A8\u30DC\u3002\u4F1A\u3048\u305F\u3089 \u3068\u3063\u3066\u3082\u30E9\u30C3\u30AD\u30FC\uFF01",
      favoriteSpot: "\u5CF6\u306E\u6728\u306E\u6A4B\u306E\u305D\u3070",
      stage: "lastevo",
      chainId: "komorin-little-night-bat",
      traits: {
        mainColor: "\u304D\u3044\u308D",
        horns: 2,
        hornColor: "\u3042\u304B",
        ears: "\u5C0F\u3055\u3044",
        tail: "\u306A\u3057",
        wings: true,
        bodyShape: "\u3068\u304C\u308A",
        soundType: "drum",
        specialty: "\u5909\u8EAB",
        pattern: "spots"
      }
    },
    {
      id: "koro-golem-pebble-golem",
      name: "\u3053\u308D\u30B4\u30FC\u30EC\u30E0",
      emoji: "\u{1FAA8}",
      landId: "kirikae",
      sheetFrame: 12,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako/koro-golem-pebble-golem.webp",
      title: "\u3084\u3055\u3057\u3044\u68EE\u306E\u5B50",
      description: "\u304D\u308A\u304B\u3048\u30B5\u30FC\u30AB\u30B9\u3067\u306E\u3093\u3073\u308A\u66AE\u3089\u3057\u3066\u3044\u308B \u3053\u308D\u30B4\u30FC\u30EC\u30E0\u3002\u306A\u3067\u3066\u3082\u3089\u3046\u306E\u304C\u5927\u597D\u304D\uFF01",
      favoriteSpot: "\u5927\u30B5\u30FC\u30AB\u30B9\u30C6\u30F3\u30C8\u306E\u524D",
      stage: "base",
      chainId: "koro-golem-pebble-golem",
      traits: {
        mainColor: "\u30D4\u30F3\u30AF",
        horns: 2,
        hornColor: "\u3057\u308D",
        ears: "\u5927\u304D\u3044",
        tail: "\u307E\u308B\u3044",
        wings: true,
        bodyShape: "\u3068\u304C\u308A",
        soundType: "bubble",
        specialty: "\u5909\u8EAB",
        pattern: "stripes"
      }
    },
    {
      id: "koro-golem-pebble-golem-evolved",
      name: "\u3053\u308D\u30B4\u30FC\u30EC\u30E0\u30FB\u30A8\u30DC\u30EB",
      emoji: "\u{1FAA8}",
      landId: "kirikae",
      sheetFrame: 13,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-evolved/koro-golem-pebble-golem-evolved.webp",
      title: "\u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F",
      description: "\u3057\u3093\u304B\u3057\u3066 \u305F\u304F\u307E\u3057\u304F\u306A\u3063\u305F \u3053\u308D\u30B4\u30FC\u30EC\u30E0\u30FB\u30A8\u30DC\u30EB\u3002\u3067\u3082 \u3084\u3055\u3057\u3055\u306F \u305D\u306E\u307E\u307E\u3002",
      favoriteSpot: "\u30B5\u30FC\u30AB\u30B9\u306E\u661F\u3042\u304B\u308A\u30D9\u30F3\u30C1",
      stage: "evolved",
      chainId: "koro-golem-pebble-golem",
      traits: {
        mainColor: "\u3080\u3089\u3055\u304D",
        horns: 0,
        hornColor: "\u3042\u304B",
        ears: "\u306A\u3057",
        tail: "\u307E\u308B\u3044",
        wings: true,
        bodyShape: "\u3075\u3063\u304F\u3089",
        soundType: "harp",
        specialty: "\u3059\u3070\u3057\u3063\u3053\u3044",
        pattern: "star"
      }
    },
    {
      id: "koro-golem-pebble-golem-lastevo",
      name: "\u3053\u308D\u30B4\u30FC\u30EC\u30E0\u30FB\u30E9\u30B9\u30A8\u30DC",
      emoji: "\u{1FAA8}",
      landId: "kirikae",
      sheetFrame: 14,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-lastevo/koro-golem-pebble-golem-lastevo.webp",
      title: "\u304B\u304C\u3084\u304F \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B",
      description: "\u30AD\u30E9\u30AD\u30E9\u306B \u304B\u304C\u3084\u304F \u3053\u308D\u30B4\u30FC\u30EC\u30E0\u30FB\u30E9\u30B9\u30A8\u30DC\u3002\u4F1A\u3048\u305F\u3089 \u3068\u3063\u3066\u3082\u30E9\u30C3\u30AD\u30FC\uFF01",
      favoriteSpot: "\u30B5\u30FC\u30AB\u30B9\u306E\u661F\u3042\u304B\u308A\u30D9\u30F3\u30C1",
      stage: "lastevo",
      chainId: "koro-golem-pebble-golem",
      traits: {
        mainColor: "\u30D4\u30F3\u30AF",
        horns: 2,
        hornColor: "\u3057\u308D",
        ears: "\u306A\u3057",
        tail: "\u3057\u307E\u6A21\u69D8",
        wings: true,
        bodyShape: "\u4E38\u578B",
        soundType: "marimba",
        specialty: "\u304B\u304F\u308C\u3093\u307C",
        pattern: "none"
      }
    },
    {
      id: "mofu-wolf-frost-pup",
      name: "\u3082\u3075\u30A6\u30EB\u30D5",
      emoji: "\u{1F31F}",
      landId: "oboeru",
      sheetFrame: 15,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako/mofu-wolf-frost-pup.webp",
      title: "\u5143\u6C17\u3044\u3063\u3071\u3044\u306E\u306A\u304B\u307E",
      description: "\u3082\u3075\u30A6\u30EB\u30D5\u306F \u304A\u307C\u3048\u308B\u907A\u8DE1\u3067\u51FA\u4F1A\u3048\u308B\u30CA\u30D3\u30A2\u30F3\u3002\u3044\u3063\u3057\u3087\u306B\u904A\u3076\u3068 \u3068\u3063\u3066\u3082\u3088\u308D\u3053\u3076\u3088\u3002",
      favoriteSpot: "\u304A\u307C\u3048\u308B\u907A\u8DE1\u306E\u77F3\u6BB5",
      stage: "base",
      chainId: "mofu-wolf-frost-pup",
      traits: {
        mainColor: "\u30D4\u30F3\u30AF",
        horns: 2,
        hornColor: "\u3057\u308D",
        ears: "\u306A\u3057",
        tail: "\u307E\u308B\u3044",
        wings: false,
        bodyShape: "\u3068\u304C\u308A",
        soundType: "boing",
        specialty: "\u97F3",
        pattern: "spots"
      }
    },
    {
      id: "mofu-wolf-frost-pup-evolved",
      name: "\u3082\u3075\u30A6\u30EB\u30D5\u30FB\u30A8\u30DC\u30EB",
      emoji: "\u{1F48E}",
      landId: "oboeru",
      sheetFrame: 16,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-evolved/mofu-wolf-frost-pup-evolved.webp",
      title: "\u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F",
      description: "\u3057\u3093\u304B\u3057\u3066 \u305F\u304F\u307E\u3057\u304F\u306A\u3063\u305F \u3082\u3075\u30A6\u30EB\u30D5\u30FB\u30A8\u30DC\u30EB\u3002\u3067\u3082 \u3084\u3055\u3057\u3055\u306F \u305D\u306E\u307E\u307E\u3002",
      favoriteSpot: "\u907A\u8DE1\u306E\u5E83\u5834",
      stage: "evolved",
      chainId: "mofu-wolf-frost-pup",
      traits: {
        mainColor: "\u3042\u304B",
        horns: 0,
        hornColor: "\u3042\u304B",
        ears: "\u306A\u3057",
        tail: "\u307E\u308B\u3044",
        wings: true,
        bodyShape: "\u4E38\u578B",
        soundType: "boing",
        specialty: "\u3059\u3070\u3057\u3063\u3053\u3044",
        pattern: "star"
      }
    },
    {
      id: "mofu-wolf-frost-pup-lastevo",
      name: "\u3082\u3075\u30A6\u30EB\u30D5\u30FB\u30E9\u30B9\u30A8\u30DC",
      emoji: "\u{1F31F}",
      landId: "oboeru",
      sheetFrame: 17,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-lastevo/mofu-wolf-frost-pup-lastevo.webp",
      title: "\u304B\u304C\u3084\u304F \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B",
      description: "\u30AD\u30E9\u30AD\u30E9\u306B \u304B\u304C\u3084\u304F \u3082\u3075\u30A6\u30EB\u30D5\u30FB\u30E9\u30B9\u30A8\u30DC\u3002\u4F1A\u3048\u305F\u3089 \u3068\u3063\u3066\u3082\u30E9\u30C3\u30AD\u30FC\uFF01",
      favoriteSpot: "\u907A\u8DE1\u306E\u5854\u306E\u307E\u308F\u308A",
      stage: "lastevo",
      chainId: "mofu-wolf-frost-pup",
      traits: {
        mainColor: "\u3080\u3089\u3055\u304D",
        horns: 2,
        hornColor: "\u3057\u308D",
        ears: "\u306A\u3057",
        tail: "\u9577\u3044",
        wings: false,
        bodyShape: "\u3075\u3063\u304F\u3089",
        soundType: "chirp",
        specialty: "\u5909\u8EAB",
        pattern: "star"
      }
    },
    {
      id: "purun-little-magic-slime",
      name: "\u3077\u308B\u3093\u30B9\u30E9\u30A4\u30E0",
      emoji: "\u{1FAE7}",
      landId: "kirikae",
      sheetFrame: 18,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako/purun-little-magic-slime.webp",
      title: "\u3084\u3055\u3057\u3044\u68EE\u306E\u5B50",
      description: "\u304D\u308A\u304B\u3048\u30B5\u30FC\u30AB\u30B9\u3067\u306E\u3093\u3073\u308A\u66AE\u3089\u3057\u3066\u3044\u308B \u3077\u308B\u3093\u30B9\u30E9\u30A4\u30E0\u3002\u306A\u3067\u3066\u3082\u3089\u3046\u306E\u304C\u5927\u597D\u304D\uFF01",
      favoriteSpot: "\u5927\u30B5\u30FC\u30AB\u30B9\u30C6\u30F3\u30C8\u306E\u524D",
      stage: "base",
      chainId: "purun-little-magic-slime",
      traits: {
        mainColor: "\u3042\u304A",
        horns: 1,
        hornColor: "\u304D\u3044\u308D",
        ears: "\u5927\u304D\u3044",
        tail: "\u3057\u307E\u6A21\u69D8",
        wings: true,
        bodyShape: "\u4E38\u578B",
        soundType: "bubble",
        specialty: "\u304A\u3064\u304B\u3044",
        pattern: "none"
      }
    },
    {
      id: "purun-little-magic-slime-evolved",
      name: "\u3077\u308B\u3093\u30B9\u30E9\u30A4\u30E0\u30FB\u30A8\u30DC\u30EB",
      emoji: "\u{1FAE7}",
      landId: "kirikae",
      sheetFrame: 19,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-evolved/purun-little-magic-slime-evolved.webp",
      title: "\u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F",
      description: "\u3077\u308B\u3093\u30B9\u30E9\u30A4\u30E0\u304C \u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F\u3002\u3082\u3063\u3068\u5143\u6C17\u3067\u3001\u3082\u3063\u3068\u30AD\u30E9\u30AD\u30E9\u306B\u306A\u3063\u305F\u3088\uFF01",
      favoriteSpot: "\u304D\u308A\u304B\u3048\u30B5\u30FC\u30AB\u30B9\u306E\u829D\u751F",
      stage: "evolved",
      chainId: "purun-little-magic-slime",
      traits: {
        mainColor: "\u30D4\u30F3\u30AF",
        horns: 0,
        hornColor: "\u3042\u304B",
        ears: "\u5927\u304D\u3044",
        tail: "\u9577\u3044",
        wings: true,
        bodyShape: "\u3068\u304C\u308A",
        soundType: "harp",
        specialty: "\u304A\u3064\u304B\u3044",
        pattern: "star"
      }
    },
    {
      id: "purun-little-magic-slime-lastevo",
      name: "\u3077\u308B\u3093\u30B9\u30E9\u30A4\u30E0\u30FB\u30E9\u30B9\u30A8\u30DC",
      emoji: "\u{1FAE7}",
      landId: "kirikae",
      sheetFrame: 20,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-lastevo/purun-little-magic-slime-lastevo.webp",
      title: "\u304B\u304C\u3084\u304F \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B",
      description: "\u3077\u308B\u3093\u30B9\u30E9\u30A4\u30E0\u306E \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B\u306E \u3059\u304C\u305F\u3002\u30D1\u30FC\u30AF\u3067\u3082 \u3081\u3063\u305F\u306B\u4F1A\u3048\u306A\u3044 \u3059\u3054\u3044\u30CA\u30D3\u30A2\u30F3\u3060\u3088\uFF01",
      favoriteSpot: "\u30B5\u30FC\u30AB\u30B9\u306E\u661F\u3042\u304B\u308A\u30D9\u30F3\u30C1",
      stage: "lastevo",
      chainId: "purun-little-magic-slime",
      traits: {
        mainColor: "\u304D\u3044\u308D",
        horns: 0,
        hornColor: "\u3042\u304B",
        ears: "\u306A\u3057",
        tail: "\u307E\u308B\u3044",
        wings: false,
        bodyShape: "\u3068\u304C\u308A",
        soundType: "bubble",
        specialty: "\u3059\u3070\u3057\u3063\u3053\u3044",
        pattern: "spots"
      }
    },
    {
      id: "yukimaru-snow-puff",
      name: "\u3086\u304D\u307E\u308B\u30B9\u30CE\u30FC\u30D1\u30D5",
      emoji: "\u26C4",
      landId: "oboeru",
      sheetFrame: 21,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako/yukimaru-snow-puff.webp",
      title: "\u30D1\u30FC\u30AF\u306E\u65B0\u3057\u3044\u3068\u3082\u3060\u3061",
      description: "\u3086\u304D\u307E\u308B\u30B9\u30CE\u30FC\u30D1\u30D5\u306F \u304A\u307C\u3048\u308B\u907A\u8DE1\u3067\u51FA\u4F1A\u3048\u308B\u30CA\u30D3\u30A2\u30F3\u3002\u3044\u3063\u3057\u3087\u306B\u904A\u3076\u3068 \u3068\u3063\u3066\u3082\u3088\u308D\u3053\u3076\u3088\u3002",
      favoriteSpot: "\u304A\u307C\u3048\u308B\u907A\u8DE1\u306E\u77F3\u6BB5",
      stage: "base",
      chainId: "yukimaru-snow-puff",
      traits: {
        mainColor: "\u3042\u304B",
        horns: 0,
        hornColor: "\u3057\u308D",
        ears: "\u306A\u3057",
        tail: "\u9577\u3044",
        wings: false,
        bodyShape: "\u3075\u3063\u304F\u3089",
        soundType: "drum",
        specialty: "\u304A\u3064\u304B\u3044",
        pattern: "spots"
      }
    },
    {
      id: "yukimaru-snow-puff-evolved",
      name: "\u3086\u304D\u307E\u308B\u30B9\u30CE\u30FC\u30D1\u30D5\u30FB\u30A8\u30DC\u30EB",
      emoji: "\u26C4",
      landId: "oboeru",
      sheetFrame: 22,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-evolved/yukimaru-snow-puff-evolved.webp",
      title: "\u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F",
      description: "\u3086\u304D\u307E\u308B\u30B9\u30CE\u30FC\u30D1\u30D5\u304C \u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F\u3002\u3082\u3063\u3068\u5143\u6C17\u3067\u3001\u3082\u3063\u3068\u30AD\u30E9\u30AD\u30E9\u306B\u306A\u3063\u305F\u3088\uFF01",
      favoriteSpot: "\u304A\u307C\u3048\u308B\u907A\u8DE1\u306E\u77F3\u6BB5",
      stage: "evolved",
      chainId: "yukimaru-snow-puff",
      traits: {
        mainColor: "\u3080\u3089\u3055\u304D",
        horns: 2,
        hornColor: "\u304D\u3044\u308D",
        ears: "\u5927\u304D\u3044",
        tail: "\u3057\u307E\u6A21\u69D8",
        wings: true,
        bodyShape: "\u3068\u304C\u308A",
        soundType: "drum",
        specialty: "\u3059\u3070\u3057\u3063\u3053\u3044",
        pattern: "star"
      }
    },
    {
      id: "yukimaru-snow-puff-lastevo",
      name: "\u3086\u304D\u307E\u308B\u30B9\u30CE\u30FC\u30D1\u30D5\u30FB\u30E9\u30B9\u30A8\u30DC",
      emoji: "\u26C4",
      landId: "oboeru",
      sheetFrame: 23,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-lastevo/yukimaru-snow-puff-lastevo.webp",
      title: "\u304B\u304C\u3084\u304F \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B",
      description: "\u30AD\u30E9\u30AD\u30E9\u306B \u304B\u304C\u3084\u304F \u3086\u304D\u307E\u308B\u30B9\u30CE\u30FC\u30D1\u30D5\u30FB\u30E9\u30B9\u30A8\u30DC\u3002\u4F1A\u3048\u305F\u3089 \u3068\u3063\u3066\u3082\u30E9\u30C3\u30AD\u30FC\uFF01",
      favoriteSpot: "\u907A\u8DE1\u306E\u5854\u306E\u307E\u308F\u308A",
      stage: "lastevo",
      chainId: "yukimaru-snow-puff",
      traits: {
        mainColor: "\u304D\u3044\u308D",
        horns: 0,
        hornColor: "\u3042\u304B",
        ears: "\u5927\u304D\u3044",
        tail: "\u307E\u308B\u3044",
        wings: true,
        bodyShape: "\u3068\u304C\u308A",
        soundType: "chirp",
        specialty: "\u304A\u3064\u304B\u3044",
        pattern: "stripes"
      }
    },
    {
      id: "acorn-leafy",
      name: "\u3069\u3093\u3050\u308A\u30EA\u30FC\u30D5",
      emoji: "\u{1F343}",
      landId: "mitsukeru",
      sheetFrame: 24,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako/acorn-leafy.webp",
      title: "\u30D1\u30FC\u30AF\u306E\u65B0\u3057\u3044\u3068\u3082\u3060\u3061",
      description: "\u3069\u3093\u3050\u308A\u30EA\u30FC\u30D5\u306F \u307F\u3064\u3051\u308B\u68EE\u3067\u51FA\u4F1A\u3048\u308B\u30CA\u30D3\u30A2\u30F3\u3002\u3044\u3063\u3057\u3087\u306B\u904A\u3076\u3068 \u3068\u3063\u3066\u3082\u3088\u308D\u3053\u3076\u3088\u3002",
      favoriteSpot: "\u307F\u3064\u3051\u308B\u68EE\u306E\u3072\u306A\u305F",
      stage: "base",
      chainId: "acorn-leafy",
      traits: {
        mainColor: "\u3080\u3089\u3055\u304D",
        horns: 2,
        hornColor: "\u3042\u304B",
        ears: "\u306A\u3057",
        tail: "\u9577\u3044",
        wings: true,
        bodyShape: "\u4E38\u578B",
        soundType: "bubble",
        specialty: "\u5909\u8EAB",
        pattern: "stripes"
      }
    },
    {
      id: "acorn-leafy-evolved",
      name: "\u3069\u3093\u3050\u308A\u30EA\u30FC\u30D5\u30FB\u30A8\u30DC\u30EB",
      emoji: "\u{1F343}",
      landId: "mitsukeru",
      sheetFrame: 25,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-evolved/acorn-leafy-evolved.webp",
      title: "\u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F",
      description: "\u3069\u3093\u3050\u308A\u30EA\u30FC\u30D5\u304C \u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F\u3002\u3082\u3063\u3068\u5143\u6C17\u3067\u3001\u3082\u3063\u3068\u30AD\u30E9\u30AD\u30E9\u306B\u306A\u3063\u305F\u3088\uFF01",
      favoriteSpot: "\u68EE\u306E\u30A2\u30B9\u30EC\u30C1\u30C3\u30AF\u306E\u305D\u3070",
      stage: "evolved",
      chainId: "acorn-leafy",
      traits: {
        mainColor: "\u307F\u3069\u308A",
        horns: 0,
        hornColor: "\u3042\u304B",
        ears: "\u5C0F\u3055\u3044",
        tail: "\u3057\u307E\u6A21\u69D8",
        wings: true,
        bodyShape: "\u3068\u304C\u308A",
        soundType: "flute",
        specialty: "\u97F3",
        pattern: "none"
      }
    },
    {
      id: "acorn-leafy-lastevo",
      name: "\u3069\u3093\u3050\u308A\u30EA\u30FC\u30D5\u30FB\u30E9\u30B9\u30A8\u30DC",
      emoji: "\u{1F343}",
      landId: "mitsukeru",
      sheetFrame: 26,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-lastevo/acorn-leafy-lastevo.webp",
      title: "\u304B\u304C\u3084\u304F \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B",
      description: "\u3069\u3093\u3050\u308A\u30EA\u30FC\u30D5\u306E \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B\u306E \u3059\u304C\u305F\u3002\u30D1\u30FC\u30AF\u3067\u3082 \u3081\u3063\u305F\u306B\u4F1A\u3048\u306A\u3044 \u3059\u3054\u3044\u30CA\u30D3\u30A2\u30F3\u3060\u3088\uFF01",
      favoriteSpot: "\u307F\u3064\u3051\u308B\u68EE\u306E\u3072\u306A\u305F",
      stage: "lastevo",
      chainId: "acorn-leafy",
      traits: {
        mainColor: "\u3042\u304B",
        horns: 0,
        hornColor: "\u3057\u308D",
        ears: "\u5C0F\u3055\u3044",
        tail: "\u306A\u3057",
        wings: false,
        bodyShape: "\u4E38\u578B",
        soundType: "marimba",
        specialty: "\u3059\u3070\u3057\u3063\u3053\u3044",
        pattern: "none"
      }
    },
    {
      id: "ember-frost-pup",
      name: "\u30A8\u30F3\u30D0\u30FC\u30D5\u30ED\u30B9\u30C8\u30D1\u30C3\u30D7",
      emoji: "\u{1F9CA}",
      landId: "hirameki",
      sheetFrame: 27,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako/ember-frost-pup.webp",
      title: "\u30D1\u30FC\u30AF\u306E\u65B0\u3057\u3044\u3068\u3082\u3060\u3061",
      description: "\u30A8\u30F3\u30D0\u30FC\u30D5\u30ED\u30B9\u30C8\u30D1\u30C3\u30D7\u306F \u3072\u3089\u3081\u304D\u5DE5\u623F\u3067\u51FA\u4F1A\u3048\u308B\u30CA\u30D3\u30A2\u30F3\u3002\u3044\u3063\u3057\u3087\u306B\u904A\u3076\u3068 \u3068\u3063\u3066\u3082\u3088\u308D\u3053\u3076\u3088\u3002",
      favoriteSpot: "\u3072\u3089\u3081\u304D\u5DE5\u623F\u306E\u307E\u3048",
      stage: "base",
      chainId: "ember-frost-pup",
      traits: {
        mainColor: "\u3042\u304B",
        horns: 0,
        hornColor: "\u3042\u304B",
        ears: "\u5927\u304D\u3044",
        tail: "\u9577\u3044",
        wings: false,
        bodyShape: "\u4E38\u578B",
        soundType: "drum",
        specialty: "\u304B\u304F\u308C\u3093\u307C",
        pattern: "stripes"
      }
    },
    {
      id: "ember-frost-pup-evolved",
      name: "\u30A8\u30F3\u30D0\u30FC\u30D5\u30ED\u30B9\u30C8\u30D1\u30C3\u30D7\u30FB\u30A8\u30DC\u30EB",
      emoji: "\u{1F9CA}",
      landId: "hirameki",
      sheetFrame: 28,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-evolved/ember-frost-pup-evolved.webp",
      title: "\u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F",
      description: "\u30A8\u30F3\u30D0\u30FC\u30D5\u30ED\u30B9\u30C8\u30D1\u30C3\u30D7\u304C \u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F\u3002\u3082\u3063\u3068\u5143\u6C17\u3067\u3001\u3082\u3063\u3068\u30AD\u30E9\u30AD\u30E9\u306B\u306A\u3063\u305F\u3088\uFF01",
      favoriteSpot: "\u3072\u3089\u3081\u304D\u5DE5\u623F\u306E\u307E\u3048",
      stage: "evolved",
      chainId: "ember-frost-pup",
      traits: {
        mainColor: "\u3042\u304B",
        horns: 0,
        hornColor: "\u304D\u3044\u308D",
        ears: "\u306A\u3057",
        tail: "\u9577\u3044",
        wings: true,
        bodyShape: "\u3068\u304C\u308A",
        soundType: "harp",
        specialty: "\u5909\u8EAB",
        pattern: "star"
      }
    },
    {
      id: "ember-frost-pup-lastevo",
      name: "\u30A8\u30F3\u30D0\u30FC\u30D5\u30ED\u30B9\u30C8\u30D1\u30C3\u30D7\u30FB\u30E9\u30B9\u30A8\u30DC",
      emoji: "\u{1F9CA}",
      landId: "hirameki",
      sheetFrame: 29,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-lastevo/ember-frost-pup-lastevo.webp",
      title: "\u304B\u304C\u3084\u304F \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B",
      description: "\u30A8\u30F3\u30D0\u30FC\u30D5\u30ED\u30B9\u30C8\u30D1\u30C3\u30D7\u306E \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B\u306E \u3059\u304C\u305F\u3002\u30D1\u30FC\u30AF\u3067\u3082 \u3081\u3063\u305F\u306B\u4F1A\u3048\u306A\u3044 \u3059\u3054\u3044\u30CA\u30D3\u30A2\u30F3\u3060\u3088\uFF01",
      favoriteSpot: "\u5DE5\u623F\u306E\u30D9\u30E9\u30F3\u30C0",
      stage: "lastevo",
      chainId: "ember-frost-pup",
      traits: {
        mainColor: "\u3042\u304B",
        horns: 2,
        hornColor: "\u304D\u3044\u308D",
        ears: "\u5C0F\u3055\u3044",
        tail: "\u307E\u308B\u3044",
        wings: true,
        bodyShape: "\u4E38\u578B",
        soundType: "flute",
        specialty: "\u3059\u3070\u3057\u3063\u3053\u3044",
        pattern: "star"
      }
    },
    {
      id: "forest-puru",
      name: "\u68EE\u3077\u308B",
      emoji: "\u{1F43E}",
      landId: "oto",
      sheetFrame: 30,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako/forest-puru.webp",
      title: "\u30AD\u30E9\u30AD\u30E9\u7B11\u9854\u306E\u306A\u304B\u307E",
      description: "\u68EE\u3077\u308B\u306F \u304A\u3068\u3082\u306E\u6D77\u306E\u4EBA\u6C17\u8005\u3002\u898B\u3064\u3051\u305F\u3089 \u30BF\u30C3\u30D7\u3057\u3066\u3042\u3044\u3055\u3064\u3057\u3066\u306D\u3002",
      favoriteSpot: "\u6D77\u306E\u3055\u3093\u3054\u30D9\u30F3\u30C1",
      stage: "base",
      chainId: "forest-puru",
      traits: {
        mainColor: "\u307F\u3069\u308A",
        horns: 1,
        hornColor: "\u304D\u3044\u308D",
        ears: "\u306A\u3057",
        tail: "\u9577\u3044",
        wings: true,
        bodyShape: "\u4E38\u578B",
        soundType: "bubble",
        specialty: "\u304B\u304F\u308C\u3093\u307C",
        pattern: "star"
      }
    },
    {
      id: "forest-puru-evolved",
      name: "\u68EE\u3077\u308B\u30FB\u30A8\u30DC\u30EB",
      emoji: "\u{1F337}",
      landId: "oto",
      sheetFrame: 31,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-evolved/forest-puru-evolved.webp",
      title: "\u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F",
      description: "\u68EE\u3077\u308B\u304C \u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F\u3002\u3082\u3063\u3068\u5143\u6C17\u3067\u3001\u3082\u3063\u3068\u30AD\u30E9\u30AD\u30E9\u306B\u306A\u3063\u305F\u3088\uFF01",
      favoriteSpot: "\u6D77\u306E\u3055\u3093\u3054\u30D9\u30F3\u30C1",
      stage: "evolved",
      chainId: "forest-puru",
      traits: {
        mainColor: "\u30D4\u30F3\u30AF",
        horns: 1,
        hornColor: "\u3057\u308D",
        ears: "\u306A\u3057",
        tail: "\u9577\u3044",
        wings: true,
        bodyShape: "\u4E38\u578B",
        soundType: "chirp",
        specialty: "\u97F3",
        pattern: "stripes"
      }
    },
    {
      id: "forest-puru-lastevo",
      name: "\u68EE\u3077\u308B\u30FB\u30E9\u30B9\u30A8\u30DC",
      emoji: "\u{1F337}",
      landId: "oto",
      sheetFrame: 32,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-lastevo/forest-puru-lastevo.webp",
      title: "\u304B\u304C\u3084\u304F \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B",
      description: "\u30AD\u30E9\u30AD\u30E9\u306B \u304B\u304C\u3084\u304F \u68EE\u3077\u308B\u30FB\u30E9\u30B9\u30A8\u30DC\u3002\u4F1A\u3048\u305F\u3089 \u3068\u3063\u3066\u3082\u30E9\u30C3\u30AD\u30FC\uFF01",
      favoriteSpot: "\u97F3\u697D\u5802\u306E\u307E\u308F\u308A",
      stage: "lastevo",
      chainId: "forest-puru",
      traits: {
        mainColor: "\u3080\u3089\u3055\u304D",
        horns: 2,
        hornColor: "\u3042\u304B",
        ears: "\u5927\u304D\u3044",
        tail: "\u9577\u3044",
        wings: true,
        bodyShape: "\u3075\u3063\u304F\u3089",
        soundType: "chirp",
        specialty: "\u97F3",
        pattern: "none"
      }
    },
    {
      id: "moss-pebble-golem",
      name: "\u30E2\u30B9\u3053\u3044\u3057\u30B4\u30FC\u30EC\u30E0",
      emoji: "\u{1FAA8}",
      landId: "kirikae",
      sheetFrame: 33,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako/moss-pebble-golem.webp",
      title: "\u307B\u306E\u307C\u306E\u30DE\u30A4\u30DA\u30FC\u30B9",
      description: "\u30E2\u30B9\u3053\u3044\u3057\u30B4\u30FC\u30EC\u30E0\u306F \u304D\u308A\u304B\u3048\u30B5\u30FC\u30AB\u30B9\u306E\u4EBA\u6C17\u8005\u3002\u898B\u3064\u3051\u305F\u3089 \u30BF\u30C3\u30D7\u3057\u3066\u3042\u3044\u3055\u3064\u3057\u3066\u306D\u3002",
      favoriteSpot: "\u30B5\u30FC\u30AB\u30B9\u306E\u661F\u3042\u304B\u308A\u30D9\u30F3\u30C1",
      stage: "base",
      chainId: "moss-pebble-golem",
      traits: {
        mainColor: "\u304D\u3044\u308D",
        horns: 1,
        hornColor: "\u3057\u308D",
        ears: "\u5927\u304D\u3044",
        tail: "\u306A\u3057",
        wings: true,
        bodyShape: "\u4E38\u578B",
        soundType: "flute",
        specialty: "\u304A\u3064\u304B\u3044",
        pattern: "stripes"
      }
    },
    {
      id: "moss-pebble-golem-evolved",
      name: "\u30E2\u30B9\u3053\u3044\u3057\u30B4\u30FC\u30EC\u30E0\u30FB\u30A8\u30DC\u30EB",
      emoji: "\u{1FAA8}",
      landId: "kirikae",
      sheetFrame: 34,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-evolved/moss-pebble-golem-evolved.webp",
      title: "\u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F",
      description: "\u30E2\u30B9\u3053\u3044\u3057\u30B4\u30FC\u30EC\u30E0\u304C \u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F\u3002\u3082\u3063\u3068\u5143\u6C17\u3067\u3001\u3082\u3063\u3068\u30AD\u30E9\u30AD\u30E9\u306B\u306A\u3063\u305F\u3088\uFF01",
      favoriteSpot: "\u30B5\u30FC\u30AB\u30B9\u306E\u661F\u3042\u304B\u308A\u30D9\u30F3\u30C1",
      stage: "evolved",
      chainId: "moss-pebble-golem",
      traits: {
        mainColor: "\u304D\u3044\u308D",
        horns: 1,
        hornColor: "\u3057\u308D",
        ears: "\u5C0F\u3055\u3044",
        tail: "\u3057\u307E\u6A21\u69D8",
        wings: true,
        bodyShape: "\u3075\u3063\u304F\u3089",
        soundType: "bell",
        specialty: "\u304A\u3064\u304B\u3044",
        pattern: "none"
      }
    },
    {
      id: "moss-pebble-golem-lastevo",
      name: "\u30E2\u30B9\u3053\u3044\u3057\u30B4\u30FC\u30EC\u30E0\u30FB\u30E9\u30B9\u30A8\u30DC",
      emoji: "\u{1FAA8}",
      landId: "kirikae",
      sheetFrame: 35,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-lastevo/moss-pebble-golem-lastevo.webp",
      title: "\u304B\u304C\u3084\u304F \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B",
      description: "\u30E2\u30B9\u3053\u3044\u3057\u30B4\u30FC\u30EC\u30E0\u306E \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B\u306E \u3059\u304C\u305F\u3002\u30D1\u30FC\u30AF\u3067\u3082 \u3081\u3063\u305F\u306B\u4F1A\u3048\u306A\u3044 \u3059\u3054\u3044\u30CA\u30D3\u30A2\u30F3\u3060\u3088\uFF01",
      favoriteSpot: "\u5927\u30B5\u30FC\u30AB\u30B9\u30C6\u30F3\u30C8\u306E\u524D",
      stage: "lastevo",
      chainId: "moss-pebble-golem",
      traits: {
        mainColor: "\u3042\u304A",
        horns: 2,
        hornColor: "\u3057\u308D",
        ears: "\u306A\u3057",
        tail: "\u3057\u307E\u6A21\u69D8",
        wings: true,
        bodyShape: "\u3075\u3063\u304F\u3089",
        soundType: "chirp",
        specialty: "\u5909\u8EAB",
        pattern: "spots"
      }
    },
    {
      id: "sakura-snow-puff",
      name: "\u3055\u304F\u3089\u30B9\u30CE\u30FC\u30D1\u30D5",
      emoji: "\u26C4",
      landId: "kirikae",
      sheetFrame: 36,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako/sakura-snow-puff.webp",
      title: "\u307B\u306E\u307C\u306E\u30DE\u30A4\u30DA\u30FC\u30B9",
      description: "\u3055\u304F\u3089\u30B9\u30CE\u30FC\u30D1\u30D5\u306F \u304D\u308A\u304B\u3048\u30B5\u30FC\u30AB\u30B9\u306E\u4EBA\u6C17\u8005\u3002\u898B\u3064\u3051\u305F\u3089 \u30BF\u30C3\u30D7\u3057\u3066\u3042\u3044\u3055\u3064\u3057\u3066\u306D\u3002",
      favoriteSpot: "\u30B5\u30FC\u30AB\u30B9\u306E\u661F\u3042\u304B\u308A\u30D9\u30F3\u30C1",
      stage: "base",
      chainId: "sakura-snow-puff",
      traits: {
        mainColor: "\u30D4\u30F3\u30AF",
        horns: 1,
        hornColor: "\u3057\u308D",
        ears: "\u306A\u3057",
        tail: "\u306A\u3057",
        wings: true,
        bodyShape: "\u4E38\u578B",
        soundType: "flute",
        specialty: "\u3059\u3070\u3057\u3063\u3053\u3044",
        pattern: "spots"
      }
    },
    {
      id: "sakura-snow-puff-evolved",
      name: "\u3055\u304F\u3089\u30B9\u30CE\u30FC\u30D1\u30D5\u30FB\u30A8\u30DC\u30EB",
      emoji: "\u26C4",
      landId: "kirikae",
      sheetFrame: 37,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-evolved/sakura-snow-puff-evolved.webp",
      title: "\u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F",
      description: "\u3055\u304F\u3089\u30B9\u30CE\u30FC\u30D1\u30D5\u304C \u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F\u3002\u3082\u3063\u3068\u5143\u6C17\u3067\u3001\u3082\u3063\u3068\u30AD\u30E9\u30AD\u30E9\u306B\u306A\u3063\u305F\u3088\uFF01",
      favoriteSpot: "\u5927\u30B5\u30FC\u30AB\u30B9\u30C6\u30F3\u30C8\u306E\u524D",
      stage: "evolved",
      chainId: "sakura-snow-puff",
      traits: {
        mainColor: "\u3042\u304A",
        horns: 2,
        hornColor: "\u3057\u308D",
        ears: "\u5927\u304D\u3044",
        tail: "\u9577\u3044",
        wings: true,
        bodyShape: "\u3068\u304C\u308A",
        soundType: "flute",
        specialty: "\u304B\u304F\u308C\u3093\u307C",
        pattern: "none"
      }
    },
    {
      id: "sakura-snow-puff-lastevo",
      name: "\u3055\u304F\u3089\u30B9\u30CE\u30FC\u30D1\u30D5\u30FB\u30E9\u30B9\u30A8\u30DC",
      emoji: "\u26C4",
      landId: "kirikae",
      sheetFrame: 38,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-lastevo/sakura-snow-puff-lastevo.webp",
      title: "\u304B\u304C\u3084\u304F \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B",
      description: "\u30AD\u30E9\u30AD\u30E9\u306B \u304B\u304C\u3084\u304F \u3055\u304F\u3089\u30B9\u30CE\u30FC\u30D1\u30D5\u30FB\u30E9\u30B9\u30A8\u30DC\u3002\u4F1A\u3048\u305F\u3089 \u3068\u3063\u3066\u3082\u30E9\u30C3\u30AD\u30FC\uFF01",
      favoriteSpot: "\u5927\u30B5\u30FC\u30AB\u30B9\u30C6\u30F3\u30C8\u306E\u524D",
      stage: "lastevo",
      chainId: "sakura-snow-puff",
      traits: {
        mainColor: "\u3042\u304A",
        horns: 1,
        hornColor: "\u3057\u308D",
        ears: "\u306A\u3057",
        tail: "\u3057\u307E\u6A21\u69D8",
        wings: true,
        bodyShape: "\u3075\u3063\u304F\u3089",
        soundType: "drum",
        specialty: "\u3059\u3070\u3057\u3063\u3053\u3044",
        pattern: "spots"
      }
    },
    {
      id: "sand-ember-newt",
      name: "\u30B5\u30F3\u30C9\u30A8\u30F3\u30D0\u30FC\u30A4\u30E2\u30EA",
      emoji: "\u{1F98E}",
      landId: "oto",
      sheetFrame: 39,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako/sand-ember-newt.webp",
      title: "\u5143\u6C17\u3044\u3063\u3071\u3044\u306E\u306A\u304B\u307E",
      description: "\u30B5\u30F3\u30C9\u30A8\u30F3\u30D0\u30FC\u30A4\u30E2\u30EA\u306F \u304A\u3068\u3082\u306E\u6D77\u3067\u51FA\u4F1A\u3048\u308B\u30CA\u30D3\u30A2\u30F3\u3002\u3044\u3063\u3057\u3087\u306B\u904A\u3076\u3068 \u3068\u3063\u3066\u3082\u3088\u308D\u3053\u3076\u3088\u3002",
      favoriteSpot: "\u304A\u3068\u3082\u306E\u6D77\u306E\u7802\u6D5C",
      stage: "base",
      chainId: "sand-ember-newt",
      traits: {
        mainColor: "\u304D\u3044\u308D",
        horns: 1,
        hornColor: "\u3057\u308D",
        ears: "\u306A\u3057",
        tail: "\u306A\u3057",
        wings: true,
        bodyShape: "\u3068\u304C\u308A",
        soundType: "bell",
        specialty: "\u97F3",
        pattern: "none"
      }
    },
    {
      id: "sand-ember-newt-evolved",
      name: "\u30B5\u30F3\u30C9\u30A8\u30F3\u30D0\u30FC\u30A4\u30E2\u30EA\u30FB\u30A8\u30DC\u30EB",
      emoji: "\u{1F98E}",
      landId: "oto",
      sheetFrame: 40,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-evolved/sand-ember-newt-evolved.webp",
      title: "\u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F",
      description: "\u30B5\u30F3\u30C9\u30A8\u30F3\u30D0\u30FC\u30A4\u30E2\u30EA\u304C \u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F\u3002\u3082\u3063\u3068\u5143\u6C17\u3067\u3001\u3082\u3063\u3068\u30AD\u30E9\u30AD\u30E9\u306B\u306A\u3063\u305F\u3088\uFF01",
      favoriteSpot: "\u97F3\u697D\u5802\u306E\u307E\u308F\u308A",
      stage: "evolved",
      chainId: "sand-ember-newt",
      traits: {
        mainColor: "\u3080\u3089\u3055\u304D",
        horns: 2,
        hornColor: "\u3057\u308D",
        ears: "\u306A\u3057",
        tail: "\u306A\u3057",
        wings: false,
        bodyShape: "\u3075\u3063\u304F\u3089",
        soundType: "boing",
        specialty: "\u97F3",
        pattern: "stripes"
      }
    },
    {
      id: "sand-ember-newt-lastevo",
      name: "\u30B5\u30F3\u30C9\u30A8\u30F3\u30D0\u30FC\u30A4\u30E2\u30EA\u30FB\u30E9\u30B9\u30A8\u30DC",
      emoji: "\u{1F98E}",
      landId: "oto",
      sheetFrame: 41,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-lastevo/sand-ember-newt-lastevo.webp",
      title: "\u304B\u304C\u3084\u304F \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B",
      description: "\u30AD\u30E9\u30AD\u30E9\u306B \u304B\u304C\u3084\u304F \u30B5\u30F3\u30C9\u30A8\u30F3\u30D0\u30FC\u30A4\u30E2\u30EA\u30FB\u30E9\u30B9\u30A8\u30DC\u3002\u4F1A\u3048\u305F\u3089 \u3068\u3063\u3066\u3082\u30E9\u30C3\u30AD\u30FC\uFF01",
      favoriteSpot: "\u97F3\u697D\u5802\u306E\u307E\u308F\u308A",
      stage: "lastevo",
      chainId: "sand-ember-newt",
      traits: {
        mainColor: "\u3042\u304B",
        horns: 0,
        hornColor: "\u3042\u304B",
        ears: "\u5927\u304D\u3044",
        tail: "\u306A\u3057",
        wings: true,
        bodyShape: "\u4E38\u578B",
        soundType: "bubble",
        specialty: "\u5909\u8EAB",
        pattern: "none"
      }
    },
    {
      id: "snow-mushroom",
      name: "\u30B9\u30CE\u30FC\u30AD\u30CE\u30B3",
      emoji: "\u{1F344}",
      landId: "oto",
      sheetFrame: 42,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako/snow-mushroom.webp",
      title: "\u307F\u3093\u306A\u306E\u4EBA\u6C17\u8005",
      description: "\u304A\u3068\u3082\u306E\u6D77\u3067\u306E\u3093\u3073\u308A\u66AE\u3089\u3057\u3066\u3044\u308B \u30B9\u30CE\u30FC\u30AD\u30CE\u30B3\u3002\u306A\u3067\u3066\u3082\u3089\u3046\u306E\u304C\u5927\u597D\u304D\uFF01",
      favoriteSpot: "\u97F3\u697D\u5802\u306E\u307E\u308F\u308A",
      stage: "base",
      chainId: "snow-mushroom",
      traits: {
        mainColor: "\u3042\u304A",
        horns: 0,
        hornColor: "\u3042\u304B",
        ears: "\u5C0F\u3055\u3044",
        tail: "\u307E\u308B\u3044",
        wings: true,
        bodyShape: "\u3068\u304C\u308A",
        soundType: "marimba",
        specialty: "\u3059\u3070\u3057\u3063\u3053\u3044",
        pattern: "none"
      }
    },
    {
      id: "snow-mushroom-evolved",
      name: "\u30B9\u30CE\u30FC\u30AD\u30CE\u30B3\u30FB\u30A8\u30DC\u30EB",
      emoji: "\u{1F344}",
      landId: "oto",
      sheetFrame: 43,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-evolved/snow-mushroom-evolved.webp",
      title: "\u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F",
      description: "\u3057\u3093\u304B\u3057\u3066 \u305F\u304F\u307E\u3057\u304F\u306A\u3063\u305F \u30B9\u30CE\u30FC\u30AD\u30CE\u30B3\u30FB\u30A8\u30DC\u30EB\u3002\u3067\u3082 \u3084\u3055\u3057\u3055\u306F \u305D\u306E\u307E\u307E\u3002",
      favoriteSpot: "\u304A\u3068\u3082\u306E\u6D77\u306E\u7802\u6D5C",
      stage: "evolved",
      chainId: "snow-mushroom",
      traits: {
        mainColor: "\u307F\u3069\u308A",
        horns: 0,
        hornColor: "\u3042\u304B",
        ears: "\u306A\u3057",
        tail: "\u3057\u307E\u6A21\u69D8",
        wings: false,
        bodyShape: "\u4E38\u578B",
        soundType: "bubble",
        specialty: "\u97F3",
        pattern: "spots"
      }
    },
    {
      id: "snow-mushroom-lastevo",
      name: "\u30B9\u30CE\u30FC\u30AD\u30CE\u30B3\u30FB\u30E9\u30B9\u30A8\u30DC",
      emoji: "\u{1F344}",
      landId: "oto",
      sheetFrame: 44,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-lastevo/snow-mushroom-lastevo.webp",
      title: "\u304B\u304C\u3084\u304F \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B",
      description: "\u30B9\u30CE\u30FC\u30AD\u30CE\u30B3\u306E \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B\u306E \u3059\u304C\u305F\u3002\u30D1\u30FC\u30AF\u3067\u3082 \u3081\u3063\u305F\u306B\u4F1A\u3048\u306A\u3044 \u3059\u3054\u3044\u30CA\u30D3\u30A2\u30F3\u3060\u3088\uFF01",
      favoriteSpot: "\u304A\u3068\u3082\u306E\u6D77\u306E\u7802\u6D5C",
      stage: "lastevo",
      chainId: "snow-mushroom",
      traits: {
        mainColor: "\u3080\u3089\u3055\u304D",
        horns: 2,
        hornColor: "\u3042\u304B",
        ears: "\u5927\u304D\u3044",
        tail: "\u9577\u3044",
        wings: true,
        bodyShape: "\u4E38\u578B",
        soundType: "chirp",
        specialty: "\u304A\u3064\u304B\u3044",
        pattern: "stripes"
      }
    },
    {
      id: "star-bat",
      name: "\u30B9\u30BF\u30FC\u30D0\u30C3\u30C8",
      emoji: "\u2B50",
      landId: "hirameki",
      sheetFrame: 45,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako/star-bat.webp",
      title: "\u3084\u3055\u3057\u3044\u68EE\u306E\u5B50",
      description: "\u3072\u3089\u3081\u304D\u5DE5\u623F\u3067\u306E\u3093\u3073\u308A\u66AE\u3089\u3057\u3066\u3044\u308B \u30B9\u30BF\u30FC\u30D0\u30C3\u30C8\u3002\u306A\u3067\u3066\u3082\u3089\u3046\u306E\u304C\u5927\u597D\u304D\uFF01",
      favoriteSpot: "\u5DE5\u623F\u306E\u6B6F\u8ECA\u30BF\u30EF\u30FC\u306E\u4E0B",
      stage: "base",
      chainId: "star-bat",
      traits: {
        mainColor: "\u3080\u3089\u3055\u304D",
        horns: 2,
        hornColor: "\u3057\u308D",
        ears: "\u5927\u304D\u3044",
        tail: "\u9577\u3044",
        wings: true,
        bodyShape: "\u4E38\u578B",
        soundType: "marimba",
        specialty: "\u5909\u8EAB",
        pattern: "none"
      }
    },
    {
      id: "star-bat-evolved",
      name: "\u30B9\u30BF\u30FC\u30D0\u30C3\u30C8\u30FB\u30A8\u30DC\u30EB",
      emoji: "\u2B50",
      landId: "hirameki",
      sheetFrame: 46,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-evolved/star-bat-evolved.webp",
      title: "\u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F",
      description: "\u3057\u3093\u304B\u3057\u3066 \u305F\u304F\u307E\u3057\u304F\u306A\u3063\u305F \u30B9\u30BF\u30FC\u30D0\u30C3\u30C8\u30FB\u30A8\u30DC\u30EB\u3002\u3067\u3082 \u3084\u3055\u3057\u3055\u306F \u305D\u306E\u307E\u307E\u3002",
      favoriteSpot: "\u5DE5\u623F\u306E\u30D9\u30E9\u30F3\u30C0",
      stage: "evolved",
      chainId: "star-bat",
      traits: {
        mainColor: "\u30D4\u30F3\u30AF",
        horns: 2,
        hornColor: "\u3057\u308D",
        ears: "\u5927\u304D\u3044",
        tail: "\u9577\u3044",
        wings: false,
        bodyShape: "\u4E38\u578B",
        soundType: "boing",
        specialty: "\u3059\u3070\u3057\u3063\u3053\u3044",
        pattern: "spots"
      }
    },
    {
      id: "star-bat-lastevo",
      name: "\u30B9\u30BF\u30FC\u30D0\u30C3\u30C8\u30FB\u30E9\u30B9\u30A8\u30DC",
      emoji: "\u2B50",
      landId: "hirameki",
      sheetFrame: 47,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-lastevo/star-bat-lastevo.webp",
      title: "\u304B\u304C\u3084\u304F \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B",
      description: "\u30B9\u30BF\u30FC\u30D0\u30C3\u30C8\u306E \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B\u306E \u3059\u304C\u305F\u3002\u30D1\u30FC\u30AF\u3067\u3082 \u3081\u3063\u305F\u306B\u4F1A\u3048\u306A\u3044 \u3059\u3054\u3044\u30CA\u30D3\u30A2\u30F3\u3060\u3088\uFF01",
      favoriteSpot: "\u3072\u3089\u3081\u304D\u5DE5\u623F\u306E\u307E\u3048",
      stage: "lastevo",
      chainId: "star-bat",
      traits: {
        mainColor: "\u3042\u304B",
        horns: 1,
        hornColor: "\u304D\u3044\u308D",
        ears: "\u5C0F\u3055\u3044",
        tail: "\u9577\u3044",
        wings: false,
        bodyShape: "\u3075\u3063\u304F\u3089",
        soundType: "bubble",
        specialty: "\u97F3",
        pattern: "none"
      }
    },
    {
      id: "autumn-mushroom",
      name: "\u30AA\u30FC\u30BF\u30E0\u30AD\u30CE\u30B3",
      emoji: "\u{1F344}",
      landId: "hirameki",
      sheetFrame: 48,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako/autumn-mushroom.webp",
      title: "\u30D1\u30FC\u30AF\u306E\u65B0\u3057\u3044\u3068\u3082\u3060\u3061",
      description: "\u30AA\u30FC\u30BF\u30E0\u30AD\u30CE\u30B3\u306F \u3072\u3089\u3081\u304D\u5DE5\u623F\u3067\u51FA\u4F1A\u3048\u308B\u30CA\u30D3\u30A2\u30F3\u3002\u3044\u3063\u3057\u3087\u306B\u904A\u3076\u3068 \u3068\u3063\u3066\u3082\u3088\u308D\u3053\u3076\u3088\u3002",
      favoriteSpot: "\u3072\u3089\u3081\u304D\u5DE5\u623F\u306E\u307E\u3048",
      stage: "base",
      chainId: "autumn-mushroom",
      traits: {
        mainColor: "\u3042\u304A",
        horns: 0,
        hornColor: "\u3042\u304B",
        ears: "\u306A\u3057",
        tail: "\u306A\u3057",
        wings: false,
        bodyShape: "\u3075\u3063\u304F\u3089",
        soundType: "bubble",
        specialty: "\u3059\u3070\u3057\u3063\u3053\u3044",
        pattern: "stripes"
      }
    },
    {
      id: "autumn-mushroom-evolved",
      name: "\u30AA\u30FC\u30BF\u30E0\u30AD\u30CE\u30B3\u30FB\u30A8\u30DC\u30EB",
      emoji: "\u{1F344}",
      landId: "hirameki",
      sheetFrame: 49,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-evolved/autumn-mushroom-evolved.webp",
      title: "\u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F",
      description: "\u3057\u3093\u304B\u3057\u3066 \u305F\u304F\u307E\u3057\u304F\u306A\u3063\u305F \u30AA\u30FC\u30BF\u30E0\u30AD\u30CE\u30B3\u30FB\u30A8\u30DC\u30EB\u3002\u3067\u3082 \u3084\u3055\u3057\u3055\u306F \u305D\u306E\u307E\u307E\u3002",
      favoriteSpot: "\u5DE5\u623F\u306E\u6B6F\u8ECA\u30BF\u30EF\u30FC\u306E\u4E0B",
      stage: "evolved",
      chainId: "autumn-mushroom",
      traits: {
        mainColor: "\u3042\u304A",
        horns: 0,
        hornColor: "\u3042\u304B",
        ears: "\u306A\u3057",
        tail: "\u3057\u307E\u6A21\u69D8",
        wings: true,
        bodyShape: "\u3068\u304C\u308A",
        soundType: "boing",
        specialty: "\u304B\u304F\u308C\u3093\u307C",
        pattern: "star"
      }
    },
    {
      id: "autumn-mushroom-lastevo",
      name: "\u30AA\u30FC\u30BF\u30E0\u30AD\u30CE\u30B3\u30FB\u30E9\u30B9\u30A8\u30DC",
      emoji: "\u{1F344}",
      landId: "hirameki",
      sheetFrame: 50,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-lastevo/autumn-mushroom-lastevo.webp",
      title: "\u304B\u304C\u3084\u304F \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B",
      description: "\u30AA\u30FC\u30BF\u30E0\u30AD\u30CE\u30B3\u306E \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B\u306E \u3059\u304C\u305F\u3002\u30D1\u30FC\u30AF\u3067\u3082 \u3081\u3063\u305F\u306B\u4F1A\u3048\u306A\u3044 \u3059\u3054\u3044\u30CA\u30D3\u30A2\u30F3\u3060\u3088\uFF01",
      favoriteSpot: "\u3072\u3089\u3081\u304D\u5DE5\u623F\u306E\u307E\u3048",
      stage: "lastevo",
      chainId: "autumn-mushroom",
      traits: {
        mainColor: "\u3042\u304B",
        horns: 0,
        hornColor: "\u3042\u304B",
        ears: "\u306A\u3057",
        tail: "\u3057\u307E\u6A21\u69D8",
        wings: true,
        bodyShape: "\u4E38\u578B",
        soundType: "bubble",
        specialty: "\u304B\u304F\u308C\u3093\u307C",
        pattern: "stripes"
      }
    },
    {
      id: "berry-leafy",
      name: "\u30D9\u30EA\u30FC\u30EA\u30FC\u30D5",
      emoji: "\u{1F343}",
      landId: "ugokasu",
      sheetFrame: 51,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako/berry-leafy.webp",
      title: "\u5143\u6C17\u3044\u3063\u3071\u3044\u306E\u306A\u304B\u307E",
      description: "\u30D9\u30EA\u30FC\u30EA\u30FC\u30D5\u306F \u3046\u3054\u304D\u306E\u5CF6\u3067\u51FA\u4F1A\u3048\u308B\u30CA\u30D3\u30A2\u30F3\u3002\u3044\u3063\u3057\u3087\u306B\u904A\u3076\u3068 \u3068\u3063\u3066\u3082\u3088\u308D\u3053\u3076\u3088\u3002",
      favoriteSpot: "\u3046\u3054\u304D\u306E\u5CF6\u306E\u4E18\u306E\u3046\u3048",
      stage: "base",
      chainId: "berry-leafy",
      traits: {
        mainColor: "\u3042\u304A",
        horns: 0,
        hornColor: "\u3057\u308D",
        ears: "\u306A\u3057",
        tail: "\u307E\u308B\u3044",
        wings: true,
        bodyShape: "\u3075\u3063\u304F\u3089",
        soundType: "flute",
        specialty: "\u304A\u3064\u304B\u3044",
        pattern: "star"
      }
    },
    {
      id: "berry-leafy-evolved",
      name: "\u30D9\u30EA\u30FC\u30EA\u30FC\u30D5\u30FB\u30A8\u30DC\u30EB",
      emoji: "\u{1F343}",
      landId: "ugokasu",
      sheetFrame: 52,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-evolved/berry-leafy-evolved.webp",
      title: "\u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F",
      description: "\u3057\u3093\u304B\u3057\u3066 \u305F\u304F\u307E\u3057\u304F\u306A\u3063\u305F \u30D9\u30EA\u30FC\u30EA\u30FC\u30D5\u30FB\u30A8\u30DC\u30EB\u3002\u3067\u3082 \u3084\u3055\u3057\u3055\u306F \u305D\u306E\u307E\u307E\u3002",
      favoriteSpot: "\u3046\u3054\u304D\u306E\u5CF6\u306E\u4E18\u306E\u3046\u3048",
      stage: "evolved",
      chainId: "berry-leafy",
      traits: {
        mainColor: "\u30D4\u30F3\u30AF",
        horns: 0,
        hornColor: "\u304D\u3044\u308D",
        ears: "\u5C0F\u3055\u3044",
        tail: "\u3057\u307E\u6A21\u69D8",
        wings: true,
        bodyShape: "\u3068\u304C\u308A",
        soundType: "boing",
        specialty: "\u304A\u3064\u304B\u3044",
        pattern: "star"
      }
    },
    {
      id: "berry-leafy-lastevo",
      name: "\u30D9\u30EA\u30FC\u30EA\u30FC\u30D5\u30FB\u30E9\u30B9\u30A8\u30DC",
      emoji: "\u{1F343}",
      landId: "ugokasu",
      sheetFrame: 53,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-lastevo/berry-leafy-lastevo.webp",
      title: "\u304B\u304C\u3084\u304F \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B",
      description: "\u30D9\u30EA\u30FC\u30EA\u30FC\u30D5\u306E \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B\u306E \u3059\u304C\u305F\u3002\u30D1\u30FC\u30AF\u3067\u3082 \u3081\u3063\u305F\u306B\u4F1A\u3048\u306A\u3044 \u3059\u3054\u3044\u30CA\u30D3\u30A2\u30F3\u3060\u3088\uFF01",
      favoriteSpot: "\u5CF6\u306E\u6728\u306E\u6A4B\u306E\u305D\u3070",
      stage: "lastevo",
      chainId: "berry-leafy",
      traits: {
        mainColor: "\u3042\u304A",
        horns: 0,
        hornColor: "\u3042\u304B",
        ears: "\u306A\u3057",
        tail: "\u9577\u3044",
        wings: true,
        bodyShape: "\u4E38\u578B",
        soundType: "bell",
        specialty: "\u97F3",
        pattern: "stripes"
      }
    },
    {
      id: "night-snow-puff",
      name: "\u30CA\u30A4\u30C8\u30B9\u30CE\u30FC\u30D1\u30D5",
      emoji: "\u26C4",
      landId: "hirameki",
      sheetFrame: 54,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako/night-snow-puff.webp",
      title: "\u307F\u3093\u306A\u306E\u4EBA\u6C17\u8005",
      description: "\u3072\u3089\u3081\u304D\u5DE5\u623F\u3067\u306E\u3093\u3073\u308A\u66AE\u3089\u3057\u3066\u3044\u308B \u30CA\u30A4\u30C8\u30B9\u30CE\u30FC\u30D1\u30D5\u3002\u306A\u3067\u3066\u3082\u3089\u3046\u306E\u304C\u5927\u597D\u304D\uFF01",
      favoriteSpot: "\u5DE5\u623F\u306E\u6B6F\u8ECA\u30BF\u30EF\u30FC\u306E\u4E0B",
      stage: "base",
      chainId: "night-snow-puff",
      traits: {
        mainColor: "\u3042\u304B",
        horns: 0,
        hornColor: "\u3057\u308D",
        ears: "\u5C0F\u3055\u3044",
        tail: "\u307E\u308B\u3044",
        wings: true,
        bodyShape: "\u3068\u304C\u308A",
        soundType: "marimba",
        specialty: "\u5909\u8EAB",
        pattern: "none"
      }
    },
    {
      id: "night-snow-puff-evolved",
      name: "\u30CA\u30A4\u30C8\u30B9\u30CE\u30FC\u30D1\u30D5\u30FB\u30A8\u30DC\u30EB",
      emoji: "\u26C4",
      landId: "hirameki",
      sheetFrame: 55,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-evolved/night-snow-puff-evolved.webp",
      title: "\u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F",
      description: "\u3057\u3093\u304B\u3057\u3066 \u305F\u304F\u307E\u3057\u304F\u306A\u3063\u305F \u30CA\u30A4\u30C8\u30B9\u30CE\u30FC\u30D1\u30D5\u30FB\u30A8\u30DC\u30EB\u3002\u3067\u3082 \u3084\u3055\u3057\u3055\u306F \u305D\u306E\u307E\u307E\u3002",
      favoriteSpot: "\u3072\u3089\u3081\u304D\u5DE5\u623F\u306E\u307E\u3048",
      stage: "evolved",
      chainId: "night-snow-puff",
      traits: {
        mainColor: "\u3042\u304B",
        horns: 2,
        hornColor: "\u3042\u304B",
        ears: "\u5927\u304D\u3044",
        tail: "\u306A\u3057",
        wings: false,
        bodyShape: "\u3075\u3063\u304F\u3089",
        soundType: "chirp",
        specialty: "\u97F3",
        pattern: "stripes"
      }
    },
    {
      id: "night-snow-puff-lastevo",
      name: "\u30CA\u30A4\u30C8\u30B9\u30CE\u30FC\u30D1\u30D5\u30FB\u30E9\u30B9\u30A8\u30DC",
      emoji: "\u26C4",
      landId: "hirameki",
      sheetFrame: 56,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-lastevo/night-snow-puff-lastevo.webp",
      title: "\u304B\u304C\u3084\u304F \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B",
      description: "\u30CA\u30A4\u30C8\u30B9\u30CE\u30FC\u30D1\u30D5\u306E \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B\u306E \u3059\u304C\u305F\u3002\u30D1\u30FC\u30AF\u3067\u3082 \u3081\u3063\u305F\u306B\u4F1A\u3048\u306A\u3044 \u3059\u3054\u3044\u30CA\u30D3\u30A2\u30F3\u3060\u3088\uFF01",
      favoriteSpot: "\u3072\u3089\u3081\u304D\u5DE5\u623F\u306E\u307E\u3048",
      stage: "lastevo",
      chainId: "night-snow-puff",
      traits: {
        mainColor: "\u30D4\u30F3\u30AF",
        horns: 1,
        hornColor: "\u304D\u3044\u308D",
        ears: "\u5C0F\u3055\u3044",
        tail: "\u3057\u307E\u6A21\u69D8",
        wings: false,
        bodyShape: "\u3068\u304C\u308A",
        soundType: "marimba",
        specialty: "\u5909\u8EAB",
        pattern: "star"
      }
    },
    {
      id: "rainy-bat",
      name: "\u96E8\u3075\u308A\u30D0\u30C3\u30C8",
      emoji: "\u{1F337}",
      landId: "mitsukeru",
      sheetFrame: 57,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako/rainy-bat.webp",
      title: "\u5143\u6C17\u3044\u3063\u3071\u3044\u306E\u306A\u304B\u307E",
      description: "\u96E8\u3075\u308A\u30D0\u30C3\u30C8\u306F \u307F\u3064\u3051\u308B\u68EE\u3067\u51FA\u4F1A\u3048\u308B\u30CA\u30D3\u30A2\u30F3\u3002\u3044\u3063\u3057\u3087\u306B\u904A\u3076\u3068 \u3068\u3063\u3066\u3082\u3088\u308D\u3053\u3076\u3088\u3002",
      favoriteSpot: "\u307F\u3064\u3051\u308B\u68EE\u306E\u3072\u306A\u305F",
      stage: "base",
      chainId: "rainy-bat",
      traits: {
        mainColor: "\u307F\u3069\u308A",
        horns: 1,
        hornColor: "\u304D\u3044\u308D",
        ears: "\u5927\u304D\u3044",
        tail: "\u3057\u307E\u6A21\u69D8",
        wings: true,
        bodyShape: "\u3068\u304C\u308A",
        soundType: "chirp",
        specialty: "\u3059\u3070\u3057\u3063\u3053\u3044",
        pattern: "spots"
      }
    },
    {
      id: "rainy-bat-evolved",
      name: "\u96E8\u3075\u308A\u30D0\u30C3\u30C8\u30FB\u30A8\u30DC\u30EB",
      emoji: "\u{1F340}",
      landId: "mitsukeru",
      sheetFrame: 58,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-evolved/rainy-bat-evolved.webp",
      title: "\u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F",
      description: "\u96E8\u3075\u308A\u30D0\u30C3\u30C8\u304C \u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F\u3002\u3082\u3063\u3068\u5143\u6C17\u3067\u3001\u3082\u3063\u3068\u30AD\u30E9\u30AD\u30E9\u306B\u306A\u3063\u305F\u3088\uFF01",
      favoriteSpot: "\u68EE\u306E\u5927\u304D\u306A\u6728\u306E\u4E0B",
      stage: "evolved",
      chainId: "rainy-bat",
      traits: {
        mainColor: "\u3080\u3089\u3055\u304D",
        horns: 2,
        hornColor: "\u3042\u304B",
        ears: "\u5927\u304D\u3044",
        tail: "\u307E\u308B\u3044",
        wings: false,
        bodyShape: "\u3068\u304C\u308A",
        soundType: "marimba",
        specialty: "\u3059\u3070\u3057\u3063\u3053\u3044",
        pattern: "none"
      }
    },
    {
      id: "rainy-bat-lastevo",
      name: "\u96E8\u3075\u308A\u30D0\u30C3\u30C8\u30FB\u30E9\u30B9\u30A8\u30DC",
      emoji: "\u{1F337}",
      landId: "mitsukeru",
      sheetFrame: 59,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-lastevo/rainy-bat-lastevo.webp",
      title: "\u304B\u304C\u3084\u304F \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B",
      description: "\u30AD\u30E9\u30AD\u30E9\u306B \u304B\u304C\u3084\u304F \u96E8\u3075\u308A\u30D0\u30C3\u30C8\u30FB\u30E9\u30B9\u30A8\u30DC\u3002\u4F1A\u3048\u305F\u3089 \u3068\u3063\u3066\u3082\u30E9\u30C3\u30AD\u30FC\uFF01",
      favoriteSpot: "\u68EE\u306E\u5927\u304D\u306A\u6728\u306E\u4E0B",
      stage: "lastevo",
      chainId: "rainy-bat",
      traits: {
        mainColor: "\u30D4\u30F3\u30AF",
        horns: 2,
        hornColor: "\u304D\u3044\u308D",
        ears: "\u5C0F\u3055\u3044",
        tail: "\u9577\u3044",
        wings: true,
        bodyShape: "\u3075\u3063\u304F\u3089",
        soundType: "drum",
        specialty: "\u5909\u8EAB",
        pattern: "star"
      }
    },
    {
      id: "spring-moss-pup",
      name: "\u30B9\u30D7\u30EA\u30F3\u30B0\u30E2\u30B9\u30D1\u30C3\u30D7",
      emoji: "\u{1F36E}",
      landId: "mitsukeru",
      sheetFrame: 60,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako/spring-moss-pup.webp",
      title: "\u307F\u3093\u306A\u306E\u4EBA\u6C17\u8005",
      description: "\u307F\u3064\u3051\u308B\u68EE\u3067\u306E\u3093\u3073\u308A\u66AE\u3089\u3057\u3066\u3044\u308B \u30B9\u30D7\u30EA\u30F3\u30B0\u30E2\u30B9\u30D1\u30C3\u30D7\u3002\u306A\u3067\u3066\u3082\u3089\u3046\u306E\u304C\u5927\u597D\u304D\uFF01",
      favoriteSpot: "\u68EE\u306E\u5927\u304D\u306A\u6728\u306E\u4E0B",
      stage: "base",
      chainId: "spring-moss-pup",
      traits: {
        mainColor: "\u30D4\u30F3\u30AF",
        horns: 1,
        hornColor: "\u304D\u3044\u308D",
        ears: "\u5C0F\u3055\u3044",
        tail: "\u307E\u308B\u3044",
        wings: true,
        bodyShape: "\u4E38\u578B",
        soundType: "chirp",
        specialty: "\u5909\u8EAB",
        pattern: "spots"
      }
    },
    {
      id: "spring-moss-pup-evolved",
      name: "\u30B9\u30D7\u30EA\u30F3\u30B0\u30E2\u30B9\u30D1\u30C3\u30D7\u30FB\u30A8\u30DC\u30EB",
      emoji: "\u{1F36E}",
      landId: "mitsukeru",
      sheetFrame: 61,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-evolved/spring-moss-pup-evolved.webp",
      title: "\u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F",
      description: "\u30B9\u30D7\u30EA\u30F3\u30B0\u30E2\u30B9\u30D1\u30C3\u30D7\u304C \u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F\u3002\u3082\u3063\u3068\u5143\u6C17\u3067\u3001\u3082\u3063\u3068\u30AD\u30E9\u30AD\u30E9\u306B\u306A\u3063\u305F\u3088\uFF01",
      favoriteSpot: "\u68EE\u306E\u5927\u304D\u306A\u6728\u306E\u4E0B",
      stage: "evolved",
      chainId: "spring-moss-pup",
      traits: {
        mainColor: "\u3080\u3089\u3055\u304D",
        horns: 1,
        hornColor: "\u3057\u308D",
        ears: "\u306A\u3057",
        tail: "\u306A\u3057",
        wings: false,
        bodyShape: "\u3068\u304C\u308A",
        soundType: "flute",
        specialty: "\u97F3",
        pattern: "none"
      }
    },
    {
      id: "spring-moss-pup-lastevo",
      name: "\u30B9\u30D7\u30EA\u30F3\u30B0\u30E2\u30B9\u30D1\u30C3\u30D7\u30FB\u30E9\u30B9\u30A8\u30DC",
      emoji: "\u{1F36E}",
      landId: "mitsukeru",
      sheetFrame: 62,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-lastevo/spring-moss-pup-lastevo.webp",
      title: "\u304B\u304C\u3084\u304F \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B",
      description: "\u30B9\u30D7\u30EA\u30F3\u30B0\u30E2\u30B9\u30D1\u30C3\u30D7\u306E \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B\u306E \u3059\u304C\u305F\u3002\u30D1\u30FC\u30AF\u3067\u3082 \u3081\u3063\u305F\u306B\u4F1A\u3048\u306A\u3044 \u3059\u3054\u3044\u30CA\u30D3\u30A2\u30F3\u3060\u3088\uFF01",
      favoriteSpot: "\u68EE\u306E\u5927\u304D\u306A\u6728\u306E\u4E0B",
      stage: "lastevo",
      chainId: "spring-moss-pup",
      traits: {
        mainColor: "\u3042\u304A",
        horns: 2,
        hornColor: "\u3057\u308D",
        ears: "\u5C0F\u3055\u3044",
        tail: "\u306A\u3057",
        wings: true,
        bodyShape: "\u3068\u304C\u308A",
        soundType: "chirp",
        specialty: "\u304B\u304F\u308C\u3093\u307C",
        pattern: "spots"
      }
    },
    {
      id: "sunset-puru",
      name: "\u30B5\u30F3\u30BB\u30C3\u30C8\u3077\u308B",
      emoji: "\u2600\uFE0F",
      landId: "mitsukeru",
      sheetFrame: 63,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako/sunset-puru.webp",
      title: "\u307F\u3093\u306A\u306E\u4EBA\u6C17\u8005",
      description: "\u307F\u3064\u3051\u308B\u68EE\u3067\u306E\u3093\u3073\u308A\u66AE\u3089\u3057\u3066\u3044\u308B \u30B5\u30F3\u30BB\u30C3\u30C8\u3077\u308B\u3002\u306A\u3067\u3066\u3082\u3089\u3046\u306E\u304C\u5927\u597D\u304D\uFF01",
      favoriteSpot: "\u68EE\u306E\u5927\u304D\u306A\u6728\u306E\u4E0B",
      stage: "base",
      chainId: "sunset-puru",
      traits: {
        mainColor: "\u3080\u3089\u3055\u304D",
        horns: 1,
        hornColor: "\u3042\u304B",
        ears: "\u306A\u3057",
        tail: "\u9577\u3044",
        wings: true,
        bodyShape: "\u3068\u304C\u308A",
        soundType: "harp",
        specialty: "\u97F3",
        pattern: "none"
      }
    },
    {
      id: "sunset-puru-evolved",
      name: "\u30B5\u30F3\u30BB\u30C3\u30C8\u3077\u308B\u30FB\u30A8\u30DC\u30EB",
      emoji: "\u2600\uFE0F",
      landId: "mitsukeru",
      sheetFrame: 64,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-evolved/sunset-puru-evolved.webp",
      title: "\u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F",
      description: "\u30B5\u30F3\u30BB\u30C3\u30C8\u3077\u308B\u304C \u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F\u3002\u3082\u3063\u3068\u5143\u6C17\u3067\u3001\u3082\u3063\u3068\u30AD\u30E9\u30AD\u30E9\u306B\u306A\u3063\u305F\u3088\uFF01",
      favoriteSpot: "\u307F\u3064\u3051\u308B\u68EE\u306E\u3072\u306A\u305F",
      stage: "evolved",
      chainId: "sunset-puru",
      traits: {
        mainColor: "\u304D\u3044\u308D",
        horns: 1,
        hornColor: "\u3042\u304B",
        ears: "\u306A\u3057",
        tail: "\u3057\u307E\u6A21\u69D8",
        wings: true,
        bodyShape: "\u3075\u3063\u304F\u3089",
        soundType: "drum",
        specialty: "\u304A\u3064\u304B\u3044",
        pattern: "none"
      }
    },
    {
      id: "sunset-puru-lastevo",
      name: "\u30B5\u30F3\u30BB\u30C3\u30C8\u3077\u308B\u30FB\u30E9\u30B9\u30A8\u30DC",
      emoji: "\u2600\uFE0F",
      landId: "mitsukeru",
      sheetFrame: 65,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-lastevo/sunset-puru-lastevo.webp",
      title: "\u304B\u304C\u3084\u304F \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B",
      description: "\u30AD\u30E9\u30AD\u30E9\u306B \u304B\u304C\u3084\u304F \u30B5\u30F3\u30BB\u30C3\u30C8\u3077\u308B\u30FB\u30E9\u30B9\u30A8\u30DC\u3002\u4F1A\u3048\u305F\u3089 \u3068\u3063\u3066\u3082\u30E9\u30C3\u30AD\u30FC\uFF01",
      favoriteSpot: "\u307F\u3064\u3051\u308B\u68EE\u306E\u3072\u306A\u305F",
      stage: "lastevo",
      chainId: "sunset-puru",
      traits: {
        mainColor: "\u3042\u304A",
        horns: 0,
        hornColor: "\u3057\u308D",
        ears: "\u5927\u304D\u3044",
        tail: "\u307E\u308B\u3044",
        wings: true,
        bodyShape: "\u3075\u3063\u304F\u3089",
        soundType: "bell",
        specialty: "\u3059\u3070\u3057\u3063\u3053\u3044",
        pattern: "spots"
      }
    },
    {
      id: "sunstone-golem",
      name: "\u30B5\u30F3\u30B9\u30C8\u30FC\u30F3\u30B4\u30FC\u30EC\u30E0",
      emoji: "\u{1FAA8}",
      landId: "oboeru",
      sheetFrame: 66,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako/sunstone-golem.webp",
      title: "\u30D1\u30FC\u30AF\u306E\u65B0\u3057\u3044\u3068\u3082\u3060\u3061",
      description: "\u30B5\u30F3\u30B9\u30C8\u30FC\u30F3\u30B4\u30FC\u30EC\u30E0\u306F \u304A\u307C\u3048\u308B\u907A\u8DE1\u3067\u51FA\u4F1A\u3048\u308B\u30CA\u30D3\u30A2\u30F3\u3002\u3044\u3063\u3057\u3087\u306B\u904A\u3076\u3068 \u3068\u3063\u3066\u3082\u3088\u308D\u3053\u3076\u3088\u3002",
      favoriteSpot: "\u304A\u307C\u3048\u308B\u907A\u8DE1\u306E\u77F3\u6BB5",
      stage: "base",
      chainId: "sunstone-golem",
      traits: {
        mainColor: "\u307F\u3069\u308A",
        horns: 1,
        hornColor: "\u304D\u3044\u308D",
        ears: "\u5927\u304D\u3044",
        tail: "\u9577\u3044",
        wings: false,
        bodyShape: "\u4E38\u578B",
        soundType: "chirp",
        specialty: "\u3059\u3070\u3057\u3063\u3053\u3044",
        pattern: "none"
      }
    },
    {
      id: "sunstone-golem-evolved",
      name: "\u30B5\u30F3\u30B9\u30C8\u30FC\u30F3\u30B4\u30FC\u30EC\u30E0\u30FB\u30A8\u30DC\u30EB",
      emoji: "\u{1FAA8}",
      landId: "oboeru",
      sheetFrame: 67,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-evolved/sunstone-golem-evolved.webp",
      title: "\u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F",
      description: "\u3057\u3093\u304B\u3057\u3066 \u305F\u304F\u307E\u3057\u304F\u306A\u3063\u305F \u30B5\u30F3\u30B9\u30C8\u30FC\u30F3\u30B4\u30FC\u30EC\u30E0\u30FB\u30A8\u30DC\u30EB\u3002\u3067\u3082 \u3084\u3055\u3057\u3055\u306F \u305D\u306E\u307E\u307E\u3002",
      favoriteSpot: "\u304A\u307C\u3048\u308B\u907A\u8DE1\u306E\u77F3\u6BB5",
      stage: "evolved",
      chainId: "sunstone-golem",
      traits: {
        mainColor: "\u3042\u304B",
        horns: 0,
        hornColor: "\u3042\u304B",
        ears: "\u5C0F\u3055\u3044",
        tail: "\u3057\u307E\u6A21\u69D8",
        wings: true,
        bodyShape: "\u3075\u3063\u304F\u3089",
        soundType: "harp",
        specialty: "\u3059\u3070\u3057\u3063\u3053\u3044",
        pattern: "none"
      }
    },
    {
      id: "sunstone-golem-lastevo",
      name: "\u30B5\u30F3\u30B9\u30C8\u30FC\u30F3\u30B4\u30FC\u30EC\u30E0\u30FB\u30E9\u30B9\u30A8\u30DC",
      emoji: "\u{1FAA8}",
      landId: "oboeru",
      sheetFrame: 68,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-lastevo/sunstone-golem-lastevo.webp",
      title: "\u304B\u304C\u3084\u304F \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B",
      description: "\u30B5\u30F3\u30B9\u30C8\u30FC\u30F3\u30B4\u30FC\u30EC\u30E0\u306E \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B\u306E \u3059\u304C\u305F\u3002\u30D1\u30FC\u30AF\u3067\u3082 \u3081\u3063\u305F\u306B\u4F1A\u3048\u306A\u3044 \u3059\u3054\u3044\u30CA\u30D3\u30A2\u30F3\u3060\u3088\uFF01",
      favoriteSpot: "\u907A\u8DE1\u306E\u5E83\u5834",
      stage: "lastevo",
      chainId: "sunstone-golem",
      traits: {
        mainColor: "\u3080\u3089\u3055\u304D",
        horns: 2,
        hornColor: "\u3042\u304B",
        ears: "\u5927\u304D\u3044",
        tail: "\u3057\u307E\u6A21\u69D8",
        wings: true,
        bodyShape: "\u4E38\u578B",
        soundType: "bubble",
        specialty: "\u5909\u8EAB",
        pattern: "star"
      }
    },
    {
      id: "tidal-newt",
      name: "\u30BF\u30A4\u30C0\u30EB\u30A4\u30E2\u30EA",
      emoji: "\u{1F98E}",
      landId: "oboeru",
      sheetFrame: 69,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako/tidal-newt.webp",
      title: "\u307B\u306E\u307C\u306E\u30DE\u30A4\u30DA\u30FC\u30B9",
      description: "\u30BF\u30A4\u30C0\u30EB\u30A4\u30E2\u30EA\u306F \u304A\u307C\u3048\u308B\u907A\u8DE1\u306E\u4EBA\u6C17\u8005\u3002\u898B\u3064\u3051\u305F\u3089 \u30BF\u30C3\u30D7\u3057\u3066\u3042\u3044\u3055\u3064\u3057\u3066\u306D\u3002",
      favoriteSpot: "\u907A\u8DE1\u306E\u5E83\u5834",
      stage: "base",
      chainId: "tidal-newt",
      traits: {
        mainColor: "\u304D\u3044\u308D",
        horns: 0,
        hornColor: "\u3042\u304B",
        ears: "\u5927\u304D\u3044",
        tail: "\u9577\u3044",
        wings: false,
        bodyShape: "\u3068\u304C\u308A",
        soundType: "harp",
        specialty: "\u97F3",
        pattern: "none"
      }
    },
    {
      id: "tidal-newt-evolved",
      name: "\u30BF\u30A4\u30C0\u30EB\u30A4\u30E2\u30EA\u30FB\u30A8\u30DC\u30EB",
      emoji: "\u{1F98E}",
      landId: "oboeru",
      sheetFrame: 70,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-evolved/tidal-newt-evolved.webp",
      title: "\u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F",
      description: "\u30BF\u30A4\u30C0\u30EB\u30A4\u30E2\u30EA\u304C \u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F\u3002\u3082\u3063\u3068\u5143\u6C17\u3067\u3001\u3082\u3063\u3068\u30AD\u30E9\u30AD\u30E9\u306B\u306A\u3063\u305F\u3088\uFF01",
      favoriteSpot: "\u907A\u8DE1\u306E\u5854\u306E\u307E\u308F\u308A",
      stage: "evolved",
      chainId: "tidal-newt",
      traits: {
        mainColor: "\u3042\u304B",
        horns: 0,
        hornColor: "\u3042\u304B",
        ears: "\u5C0F\u3055\u3044",
        tail: "\u306A\u3057",
        wings: true,
        bodyShape: "\u3068\u304C\u308A",
        soundType: "boing",
        specialty: "\u97F3",
        pattern: "none"
      }
    },
    {
      id: "tidal-newt-lastevo",
      name: "\u30BF\u30A4\u30C0\u30EB\u30A4\u30E2\u30EA\u30FB\u30E9\u30B9\u30A8\u30DC",
      emoji: "\u{1F98E}",
      landId: "oboeru",
      sheetFrame: 71,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-lastevo/tidal-newt-lastevo.webp",
      title: "\u304B\u304C\u3084\u304F \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B",
      description: "\u30BF\u30A4\u30C0\u30EB\u30A4\u30E2\u30EA\u306E \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B\u306E \u3059\u304C\u305F\u3002\u30D1\u30FC\u30AF\u3067\u3082 \u3081\u3063\u305F\u306B\u4F1A\u3048\u306A\u3044 \u3059\u3054\u3044\u30CA\u30D3\u30A2\u30F3\u3060\u3088\uFF01",
      favoriteSpot: "\u907A\u8DE1\u306E\u5854\u306E\u307E\u308F\u308A",
      stage: "lastevo",
      chainId: "tidal-newt",
      traits: {
        mainColor: "\u30D4\u30F3\u30AF",
        horns: 2,
        hornColor: "\u3042\u304B",
        ears: "\u306A\u3057",
        tail: "\u3057\u307E\u6A21\u69D8",
        wings: false,
        bodyShape: "\u3068\u304C\u308A",
        soundType: "bubble",
        specialty: "\u3059\u3070\u3057\u3063\u3053\u3044",
        pattern: "spots"
      }
    },
    {
      id: "mizutama-kappa",
      name: "\u307F\u305A\u305F\u307E\u30AB\u30C3\u30D1",
      emoji: "\u{1F4A7}",
      landId: "mitsukeru",
      sheetFrame: 72,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako/mizutama-kappa.webp",
      title: "\u30D1\u30FC\u30AF\u306E\u65B0\u3057\u3044\u3068\u3082\u3060\u3061",
      description: "\u307F\u305A\u305F\u307E\u30AB\u30C3\u30D1\u306F \u307F\u3064\u3051\u308B\u68EE\u3067\u51FA\u4F1A\u3048\u308B\u30CA\u30D3\u30A2\u30F3\u3002\u3044\u3063\u3057\u3087\u306B\u904A\u3076\u3068 \u3068\u3063\u3066\u3082\u3088\u308D\u3053\u3076\u3088\u3002",
      favoriteSpot: "\u307F\u3064\u3051\u308B\u68EE\u306E\u3072\u306A\u305F",
      stage: "base",
      chainId: "mizutama-kappa",
      traits: {
        mainColor: "\u307F\u3069\u308A",
        horns: 2,
        hornColor: "\u3057\u308D",
        ears: "\u5C0F\u3055\u3044",
        tail: "\u306A\u3057",
        wings: true,
        bodyShape: "\u3068\u304C\u308A",
        soundType: "boing",
        specialty: "\u97F3",
        pattern: "stripes"
      }
    },
    {
      id: "mizutama-kappa-evolved",
      name: "\u307F\u305A\u305F\u307E\u30AB\u30C3\u30D1\u30FB\u30A8\u30DC\u30EB",
      emoji: "\u{1F4A7}",
      landId: "mitsukeru",
      sheetFrame: 73,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-evolved/mizutama-kappa-evolved.webp",
      title: "\u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F",
      description: "\u3057\u3093\u304B\u3057\u3066 \u305F\u304F\u307E\u3057\u304F\u306A\u3063\u305F \u307F\u305A\u305F\u307E\u30AB\u30C3\u30D1\u30FB\u30A8\u30DC\u30EB\u3002\u3067\u3082 \u3084\u3055\u3057\u3055\u306F \u305D\u306E\u307E\u307E\u3002",
      favoriteSpot: "\u68EE\u306E\u5927\u304D\u306A\u6728\u306E\u4E0B",
      stage: "evolved",
      chainId: "mizutama-kappa",
      traits: {
        mainColor: "\u30D4\u30F3\u30AF",
        horns: 2,
        hornColor: "\u3042\u304B",
        ears: "\u306A\u3057",
        tail: "\u9577\u3044",
        wings: false,
        bodyShape: "\u4E38\u578B",
        soundType: "harp",
        specialty: "\u304A\u3064\u304B\u3044",
        pattern: "star"
      }
    },
    {
      id: "mizutama-kappa-lastevo",
      name: "\u307F\u305A\u305F\u307E\u30AB\u30C3\u30D1\u30FB\u30E9\u30B9\u30A8\u30DC",
      emoji: "\u{1F4A7}",
      landId: "mitsukeru",
      sheetFrame: 74,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-lastevo/mizutama-kappa-lastevo.webp",
      title: "\u304B\u304C\u3084\u304F \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B",
      description: "\u307F\u305A\u305F\u307E\u30AB\u30C3\u30D1\u306E \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B\u306E \u3059\u304C\u305F\u3002\u30D1\u30FC\u30AF\u3067\u3082 \u3081\u3063\u305F\u306B\u4F1A\u3048\u306A\u3044 \u3059\u3054\u3044\u30CA\u30D3\u30A2\u30F3\u3060\u3088\uFF01",
      favoriteSpot: "\u68EE\u306E\u5927\u304D\u306A\u6728\u306E\u4E0B",
      stage: "lastevo",
      chainId: "mizutama-kappa",
      traits: {
        mainColor: "\u3042\u304B",
        horns: 0,
        hornColor: "\u3057\u308D",
        ears: "\u306A\u3057",
        tail: "\u306A\u3057",
        wings: false,
        bodyShape: "\u3068\u304C\u308A",
        soundType: "chirp",
        specialty: "\u97F3",
        pattern: "spots"
      }
    },
    {
      id: "clover-mandragora",
      name: "\u30AF\u30ED\u30FC\u30D0\u30FC\u30DE\u30F3\u30C9\u30E9\u30B4\u30E9",
      emoji: "\u{1F340}",
      landId: "hirameki",
      sheetFrame: 75,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako/clover-mandragora.webp",
      title: "\u30AD\u30E9\u30AD\u30E9\u7B11\u9854\u306E\u306A\u304B\u307E",
      description: "\u30AF\u30ED\u30FC\u30D0\u30FC\u30DE\u30F3\u30C9\u30E9\u30B4\u30E9\u306F \u3072\u3089\u3081\u304D\u5DE5\u623F\u306E\u4EBA\u6C17\u8005\u3002\u898B\u3064\u3051\u305F\u3089 \u30BF\u30C3\u30D7\u3057\u3066\u3042\u3044\u3055\u3064\u3057\u3066\u306D\u3002",
      favoriteSpot: "\u5DE5\u623F\u306E\u30D9\u30E9\u30F3\u30C0",
      stage: "base",
      chainId: "clover-mandragora",
      traits: {
        mainColor: "\u30D4\u30F3\u30AF",
        horns: 2,
        hornColor: "\u304D\u3044\u308D",
        ears: "\u5C0F\u3055\u3044",
        tail: "\u306A\u3057",
        wings: true,
        bodyShape: "\u4E38\u578B",
        soundType: "marimba",
        specialty: "\u97F3",
        pattern: "none"
      }
    },
    {
      id: "clover-mandragora-evolved",
      name: "\u30AF\u30ED\u30FC\u30D0\u30FC\u30DE\u30F3\u30C9\u30E9\u30B4\u30E9\u30FB\u30A8\u30DC\u30EB",
      emoji: "\u{1F340}",
      landId: "hirameki",
      sheetFrame: 76,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-evolved/clover-mandragora-evolved.webp",
      title: "\u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F",
      description: "\u3057\u3093\u304B\u3057\u3066 \u305F\u304F\u307E\u3057\u304F\u306A\u3063\u305F \u30AF\u30ED\u30FC\u30D0\u30FC\u30DE\u30F3\u30C9\u30E9\u30B4\u30E9\u30FB\u30A8\u30DC\u30EB\u3002\u3067\u3082 \u3084\u3055\u3057\u3055\u306F \u305D\u306E\u307E\u307E\u3002",
      favoriteSpot: "\u5DE5\u623F\u306E\u6B6F\u8ECA\u30BF\u30EF\u30FC\u306E\u4E0B",
      stage: "evolved",
      chainId: "clover-mandragora",
      traits: {
        mainColor: "\u30D4\u30F3\u30AF",
        horns: 2,
        hornColor: "\u3042\u304B",
        ears: "\u306A\u3057",
        tail: "\u307E\u308B\u3044",
        wings: true,
        bodyShape: "\u3068\u304C\u308A",
        soundType: "chirp",
        specialty: "\u5909\u8EAB",
        pattern: "none"
      }
    },
    {
      id: "clover-mandragora-lastevo",
      name: "\u30AF\u30ED\u30FC\u30D0\u30FC\u30DE\u30F3\u30C9\u30E9\u30B4\u30E9\u30FB\u30E9\u30B9\u30A8\u30DC",
      emoji: "\u{1F340}",
      landId: "hirameki",
      sheetFrame: 77,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-lastevo/clover-mandragora-lastevo.webp",
      title: "\u304B\u304C\u3084\u304F \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B",
      description: "\u30AF\u30ED\u30FC\u30D0\u30FC\u30DE\u30F3\u30C9\u30E9\u30B4\u30E9\u306E \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B\u306E \u3059\u304C\u305F\u3002\u30D1\u30FC\u30AF\u3067\u3082 \u3081\u3063\u305F\u306B\u4F1A\u3048\u306A\u3044 \u3059\u3054\u3044\u30CA\u30D3\u30A2\u30F3\u3060\u3088\uFF01",
      favoriteSpot: "\u5DE5\u623F\u306E\u6B6F\u8ECA\u30BF\u30EF\u30FC\u306E\u4E0B",
      stage: "lastevo",
      chainId: "clover-mandragora",
      traits: {
        mainColor: "\u30D4\u30F3\u30AF",
        horns: 2,
        hornColor: "\u3057\u308D",
        ears: "\u5C0F\u3055\u3044",
        tail: "\u3057\u307E\u6A21\u69D8",
        wings: true,
        bodyShape: "\u3075\u3063\u304F\u3089",
        soundType: "bubble",
        specialty: "\u97F3",
        pattern: "stripes"
      }
    },
    {
      id: "coral-bubble-crab",
      name: "\u30B3\u30FC\u30E9\u30EB\u30D0\u30D6\u30EB\u30AF\u30E9\u30D6",
      emoji: "\u2728",
      landId: "oto",
      sheetFrame: 78,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako/coral-bubble-crab.webp",
      title: "\u307B\u306E\u307C\u306E\u30DE\u30A4\u30DA\u30FC\u30B9",
      description: "\u30B3\u30FC\u30E9\u30EB\u30D0\u30D6\u30EB\u30AF\u30E9\u30D6\u306F \u304A\u3068\u3082\u306E\u6D77\u306E\u4EBA\u6C17\u8005\u3002\u898B\u3064\u3051\u305F\u3089 \u30BF\u30C3\u30D7\u3057\u3066\u3042\u3044\u3055\u3064\u3057\u3066\u306D\u3002",
      favoriteSpot: "\u6D77\u306E\u3055\u3093\u3054\u30D9\u30F3\u30C1",
      stage: "base",
      chainId: "coral-bubble-crab",
      traits: {
        mainColor: "\u3080\u3089\u3055\u304D",
        horns: 0,
        hornColor: "\u3042\u304B",
        ears: "\u306A\u3057",
        tail: "\u307E\u308B\u3044",
        wings: false,
        bodyShape: "\u3068\u304C\u308A",
        soundType: "boing",
        specialty: "\u3059\u3070\u3057\u3063\u3053\u3044",
        pattern: "star"
      }
    },
    {
      id: "coral-bubble-crab-evolved",
      name: "\u30B3\u30FC\u30E9\u30EB\u30D0\u30D6\u30EB\u30AF\u30E9\u30D6\u30FB\u30A8\u30DC\u30EB",
      emoji: "\u{1F48E}",
      landId: "oto",
      sheetFrame: 79,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-evolved/coral-bubble-crab-evolved.webp",
      title: "\u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F",
      description: "\u3057\u3093\u304B\u3057\u3066 \u305F\u304F\u307E\u3057\u304F\u306A\u3063\u305F \u30B3\u30FC\u30E9\u30EB\u30D0\u30D6\u30EB\u30AF\u30E9\u30D6\u30FB\u30A8\u30DC\u30EB\u3002\u3067\u3082 \u3084\u3055\u3057\u3055\u306F \u305D\u306E\u307E\u307E\u3002",
      favoriteSpot: "\u304A\u3068\u3082\u306E\u6D77\u306E\u7802\u6D5C",
      stage: "evolved",
      chainId: "coral-bubble-crab",
      traits: {
        mainColor: "\u3042\u304A",
        horns: 0,
        hornColor: "\u3057\u308D",
        ears: "\u306A\u3057",
        tail: "\u306A\u3057",
        wings: false,
        bodyShape: "\u4E38\u578B",
        soundType: "harp",
        specialty: "\u304B\u304F\u308C\u3093\u307C",
        pattern: "spots"
      }
    },
    {
      id: "coral-bubble-crab-lastevo",
      name: "\u30B3\u30FC\u30E9\u30EB\u30D0\u30D6\u30EB\u30AF\u30E9\u30D6\u30FB\u30E9\u30B9\u30A8\u30DC",
      emoji: "\u{1F31F}",
      landId: "oto",
      sheetFrame: 80,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-lastevo/coral-bubble-crab-lastevo.webp",
      title: "\u304B\u304C\u3084\u304F \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B",
      description: "\u30B3\u30FC\u30E9\u30EB\u30D0\u30D6\u30EB\u30AF\u30E9\u30D6\u306E \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B\u306E \u3059\u304C\u305F\u3002\u30D1\u30FC\u30AF\u3067\u3082 \u3081\u3063\u305F\u306B\u4F1A\u3048\u306A\u3044 \u3059\u3054\u3044\u30CA\u30D3\u30A2\u30F3\u3060\u3088\uFF01",
      favoriteSpot: "\u97F3\u697D\u5802\u306E\u307E\u308F\u308A",
      stage: "lastevo",
      chainId: "coral-bubble-crab",
      traits: {
        mainColor: "\u307F\u3069\u308A",
        horns: 0,
        hornColor: "\u3042\u304B",
        ears: "\u5C0F\u3055\u3044",
        tail: "\u9577\u3044",
        wings: true,
        bodyShape: "\u3075\u3063\u304F\u3089",
        soundType: "marimba",
        specialty: "\u3059\u3070\u3057\u3063\u3053\u3044",
        pattern: "star"
      }
    },
    {
      id: "lantern-firefly",
      name: "\u30E9\u30F3\u30BF\u30F3\u30DB\u30BF\u30EB",
      emoji: "\u{1F48E}",
      landId: "ugokasu",
      sheetFrame: 81,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako/lantern-firefly.webp",
      title: "\u307B\u306E\u307C\u306E\u30DE\u30A4\u30DA\u30FC\u30B9",
      description: "\u30E9\u30F3\u30BF\u30F3\u30DB\u30BF\u30EB\u306F \u3046\u3054\u304D\u306E\u5CF6\u306E\u4EBA\u6C17\u8005\u3002\u898B\u3064\u3051\u305F\u3089 \u30BF\u30C3\u30D7\u3057\u3066\u3042\u3044\u3055\u3064\u3057\u3066\u306D\u3002",
      favoriteSpot: "\u7A7A\u4E2D\u5EAD\u5712\u306E\u82B1\u30A2\u30FC\u30C1",
      stage: "base",
      chainId: "lantern-firefly",
      traits: {
        mainColor: "\u3042\u304A",
        horns: 1,
        hornColor: "\u3057\u308D",
        ears: "\u306A\u3057",
        tail: "\u306A\u3057",
        wings: true,
        bodyShape: "\u3068\u304C\u308A",
        soundType: "boing",
        specialty: "\u97F3",
        pattern: "spots"
      }
    },
    {
      id: "lantern-firefly-evolved",
      name: "\u30E9\u30F3\u30BF\u30F3\u30DB\u30BF\u30EB\u30FB\u30A8\u30DC\u30EB",
      emoji: "\u{1F388}",
      landId: "ugokasu",
      sheetFrame: 82,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-evolved/lantern-firefly-evolved.webp",
      title: "\u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F",
      description: "\u30E9\u30F3\u30BF\u30F3\u30DB\u30BF\u30EB\u304C \u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F\u3002\u3082\u3063\u3068\u5143\u6C17\u3067\u3001\u3082\u3063\u3068\u30AD\u30E9\u30AD\u30E9\u306B\u306A\u3063\u305F\u3088\uFF01",
      favoriteSpot: "\u5CF6\u306E\u6728\u306E\u6A4B\u306E\u305D\u3070",
      stage: "evolved",
      chainId: "lantern-firefly",
      traits: {
        mainColor: "\u3080\u3089\u3055\u304D",
        horns: 1,
        hornColor: "\u3042\u304B",
        ears: "\u5927\u304D\u3044",
        tail: "\u3057\u307E\u6A21\u69D8",
        wings: true,
        bodyShape: "\u3068\u304C\u308A",
        soundType: "marimba",
        specialty: "\u304A\u3064\u304B\u3044",
        pattern: "none"
      }
    },
    {
      id: "lantern-firefly-lastevo",
      name: "\u30E9\u30F3\u30BF\u30F3\u30DB\u30BF\u30EB\u30FB\u30E9\u30B9\u30A8\u30DC",
      emoji: "\u{1F48E}",
      landId: "ugokasu",
      sheetFrame: 83,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-lastevo/lantern-firefly-lastevo.webp",
      title: "\u304B\u304C\u3084\u304F \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B",
      description: "\u30AD\u30E9\u30AD\u30E9\u306B \u304B\u304C\u3084\u304F \u30E9\u30F3\u30BF\u30F3\u30DB\u30BF\u30EB\u30FB\u30E9\u30B9\u30A8\u30DC\u3002\u4F1A\u3048\u305F\u3089 \u3068\u3063\u3066\u3082\u30E9\u30C3\u30AD\u30FC\uFF01",
      favoriteSpot: "\u5CF6\u306E\u6728\u306E\u6A4B\u306E\u305D\u3070",
      stage: "lastevo",
      chainId: "lantern-firefly",
      traits: {
        mainColor: "\u304D\u3044\u308D",
        horns: 1,
        hornColor: "\u304D\u3044\u308D",
        ears: "\u306A\u3057",
        tail: "\u9577\u3044",
        wings: false,
        bodyShape: "\u3075\u3063\u304F\u3089",
        soundType: "bubble",
        specialty: "\u3059\u3070\u3057\u3063\u3053\u3044",
        pattern: "spots"
      }
    },
    {
      id: "thunder-spark-fox",
      name: "\u30B5\u30F3\u30C0\u30FC\u30B9\u30D1\u30FC\u30AF\u30D5\u30A9\u30C3\u30AF\u30B9",
      emoji: "\u2600\uFE0F",
      landId: "oto",
      sheetFrame: 84,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako/thunder-spark-fox.webp",
      title: "\u30AD\u30E9\u30AD\u30E9\u7B11\u9854\u306E\u306A\u304B\u307E",
      description: "\u30B5\u30F3\u30C0\u30FC\u30B9\u30D1\u30FC\u30AF\u30D5\u30A9\u30C3\u30AF\u30B9\u306F \u304A\u3068\u3082\u306E\u6D77\u306E\u4EBA\u6C17\u8005\u3002\u898B\u3064\u3051\u305F\u3089 \u30BF\u30C3\u30D7\u3057\u3066\u3042\u3044\u3055\u3064\u3057\u3066\u306D\u3002",
      favoriteSpot: "\u6D77\u306E\u3055\u3093\u3054\u30D9\u30F3\u30C1",
      stage: "base",
      chainId: "thunder-spark-fox",
      traits: {
        mainColor: "\u3042\u304A",
        horns: 2,
        hornColor: "\u3042\u304B",
        ears: "\u5927\u304D\u3044",
        tail: "\u306A\u3057",
        wings: true,
        bodyShape: "\u4E38\u578B",
        soundType: "chirp",
        specialty: "\u5909\u8EAB",
        pattern: "spots"
      }
    },
    {
      id: "thunder-spark-fox-evolved",
      name: "\u30B5\u30F3\u30C0\u30FC\u30B9\u30D1\u30FC\u30AF\u30D5\u30A9\u30C3\u30AF\u30B9\u30FB\u30A8\u30DC\u30EB",
      emoji: "\u2600\uFE0F",
      landId: "oto",
      sheetFrame: 85,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-evolved/thunder-spark-fox-evolved.webp",
      title: "\u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F",
      description: "\u3057\u3093\u304B\u3057\u3066 \u305F\u304F\u307E\u3057\u304F\u306A\u3063\u305F \u30B5\u30F3\u30C0\u30FC\u30B9\u30D1\u30FC\u30AF\u30D5\u30A9\u30C3\u30AF\u30B9\u30FB\u30A8\u30DC\u30EB\u3002\u3067\u3082 \u3084\u3055\u3057\u3055\u306F \u305D\u306E\u307E\u307E\u3002",
      favoriteSpot: "\u97F3\u697D\u5802\u306E\u307E\u308F\u308A",
      stage: "evolved",
      chainId: "thunder-spark-fox",
      traits: {
        mainColor: "\u3080\u3089\u3055\u304D",
        horns: 0,
        hornColor: "\u3042\u304B",
        ears: "\u5927\u304D\u3044",
        tail: "\u3057\u307E\u6A21\u69D8",
        wings: false,
        bodyShape: "\u3075\u3063\u304F\u3089",
        soundType: "harp",
        specialty: "\u5909\u8EAB",
        pattern: "star"
      }
    },
    {
      id: "thunder-spark-fox-lastevo",
      name: "\u30B5\u30F3\u30C0\u30FC\u30B9\u30D1\u30FC\u30AF\u30D5\u30A9\u30C3\u30AF\u30B9\u30FB\u30E9\u30B9\u30A8\u30DC",
      emoji: "\u2600\uFE0F",
      landId: "oto",
      sheetFrame: 86,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-lastevo/thunder-spark-fox-lastevo.webp",
      title: "\u304B\u304C\u3084\u304F \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B",
      description: "\u30B5\u30F3\u30C0\u30FC\u30B9\u30D1\u30FC\u30AF\u30D5\u30A9\u30C3\u30AF\u30B9\u306E \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B\u306E \u3059\u304C\u305F\u3002\u30D1\u30FC\u30AF\u3067\u3082 \u3081\u3063\u305F\u306B\u4F1A\u3048\u306A\u3044 \u3059\u3054\u3044\u30CA\u30D3\u30A2\u30F3\u3060\u3088\uFF01",
      favoriteSpot: "\u97F3\u697D\u5802\u306E\u307E\u308F\u308A",
      stage: "lastevo",
      chainId: "thunder-spark-fox",
      traits: {
        mainColor: "\u30D4\u30F3\u30AF",
        horns: 1,
        hornColor: "\u304D\u3044\u308D",
        ears: "\u5C0F\u3055\u3044",
        tail: "\u3057\u307E\u6A21\u69D8",
        wings: true,
        bodyShape: "\u3075\u3063\u304F\u3089",
        soundType: "chirp",
        specialty: "\u5909\u8EAB",
        pattern: "none"
      }
    },
    {
      id: "moon-moth",
      name: "\u6708\u591C\u306E\u30E2\u30B9",
      emoji: "\u{1F337}",
      landId: "hirameki",
      sheetFrame: 87,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako/moon-moth.webp",
      title: "\u30D1\u30FC\u30AF\u306E\u65B0\u3057\u3044\u3068\u3082\u3060\u3061",
      description: "\u6708\u591C\u306E\u30E2\u30B9\u306F \u3072\u3089\u3081\u304D\u5DE5\u623F\u3067\u51FA\u4F1A\u3048\u308B\u30CA\u30D3\u30A2\u30F3\u3002\u3044\u3063\u3057\u3087\u306B\u904A\u3076\u3068 \u3068\u3063\u3066\u3082\u3088\u308D\u3053\u3076\u3088\u3002",
      favoriteSpot: "\u3072\u3089\u3081\u304D\u5DE5\u623F\u306E\u307E\u3048",
      stage: "base",
      chainId: "moon-moth",
      traits: {
        mainColor: "\u3080\u3089\u3055\u304D",
        horns: 2,
        hornColor: "\u3042\u304B",
        ears: "\u306A\u3057",
        tail: "\u307E\u308B\u3044",
        wings: false,
        bodyShape: "\u3068\u304C\u308A",
        soundType: "drum",
        specialty: "\u97F3",
        pattern: "star"
      }
    },
    {
      id: "moon-moth-evolved",
      name: "\u6708\u591C\u306E\u30E2\u30B9\u30FB\u30A8\u30DC\u30EB",
      emoji: "\u{1F340}",
      landId: "hirameki",
      sheetFrame: 88,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-evolved/moon-moth-evolved.webp",
      title: "\u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F",
      description: "\u3057\u3093\u304B\u3057\u3066 \u305F\u304F\u307E\u3057\u304F\u306A\u3063\u305F \u6708\u591C\u306E\u30E2\u30B9\u30FB\u30A8\u30DC\u30EB\u3002\u3067\u3082 \u3084\u3055\u3057\u3055\u306F \u305D\u306E\u307E\u307E\u3002",
      favoriteSpot: "\u5DE5\u623F\u306E\u6B6F\u8ECA\u30BF\u30EF\u30FC\u306E\u4E0B",
      stage: "evolved",
      chainId: "moon-moth",
      traits: {
        mainColor: "\u3042\u304B",
        horns: 0,
        hornColor: "\u304D\u3044\u308D",
        ears: "\u5C0F\u3055\u3044",
        tail: "\u3057\u307E\u6A21\u69D8",
        wings: true,
        bodyShape: "\u3075\u3063\u304F\u3089",
        soundType: "harp",
        specialty: "\u5909\u8EAB",
        pattern: "star"
      }
    },
    {
      id: "moon-moth-lastevo",
      name: "\u6708\u591C\u306E\u30E2\u30B9\u30FB\u30E9\u30B9\u30A8\u30DC",
      emoji: "\u2728",
      landId: "hirameki",
      sheetFrame: 89,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-lastevo/moon-moth-lastevo.webp",
      title: "\u304B\u304C\u3084\u304F \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B",
      description: "\u6708\u591C\u306E\u30E2\u30B9\u306E \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B\u306E \u3059\u304C\u305F\u3002\u30D1\u30FC\u30AF\u3067\u3082 \u3081\u3063\u305F\u306B\u4F1A\u3048\u306A\u3044 \u3059\u3054\u3044\u30CA\u30D3\u30A2\u30F3\u3060\u3088\uFF01",
      favoriteSpot: "\u3072\u3089\u3081\u304D\u5DE5\u623F\u306E\u307E\u3048",
      stage: "lastevo",
      chainId: "moon-moth",
      traits: {
        mainColor: "\u30D4\u30F3\u30AF",
        horns: 2,
        hornColor: "\u304D\u3044\u308D",
        ears: "\u5C0F\u3055\u3044",
        tail: "\u3057\u307E\u6A21\u69D8",
        wings: true,
        bodyShape: "\u3075\u3063\u304F\u3089",
        soundType: "boing",
        specialty: "\u97F3",
        pattern: "spots"
      }
    },
    {
      id: "cloud-rain-rabbit",
      name: "\u304F\u3082\u3042\u3081\u30A6\u30B5\u30AE",
      emoji: "\u{1F430}",
      landId: "oboeru",
      sheetFrame: 90,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako/cloud-rain-rabbit.webp",
      title: "\u307B\u306E\u307C\u306E\u30DE\u30A4\u30DA\u30FC\u30B9",
      description: "\u304F\u3082\u3042\u3081\u30A6\u30B5\u30AE\u306F \u304A\u307C\u3048\u308B\u907A\u8DE1\u306E\u4EBA\u6C17\u8005\u3002\u898B\u3064\u3051\u305F\u3089 \u30BF\u30C3\u30D7\u3057\u3066\u3042\u3044\u3055\u3064\u3057\u3066\u306D\u3002",
      favoriteSpot: "\u907A\u8DE1\u306E\u5E83\u5834",
      stage: "base",
      chainId: "cloud-rain-rabbit",
      traits: {
        mainColor: "\u3042\u304A",
        horns: 2,
        hornColor: "\u3057\u308D",
        ears: "\u5C0F\u3055\u3044",
        tail: "\u3057\u307E\u6A21\u69D8",
        wings: false,
        bodyShape: "\u3075\u3063\u304F\u3089",
        soundType: "harp",
        specialty: "\u304B\u304F\u308C\u3093\u307C",
        pattern: "star"
      }
    },
    {
      id: "cloud-rain-rabbit-evolved",
      name: "\u304F\u3082\u3042\u3081\u30A6\u30B5\u30AE\u30FB\u30A8\u30DC\u30EB",
      emoji: "\u{1F430}",
      landId: "oboeru",
      sheetFrame: 91,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-evolved/cloud-rain-rabbit-evolved.webp",
      title: "\u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F",
      description: "\u304F\u3082\u3042\u3081\u30A6\u30B5\u30AE\u304C \u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F\u3002\u3082\u3063\u3068\u5143\u6C17\u3067\u3001\u3082\u3063\u3068\u30AD\u30E9\u30AD\u30E9\u306B\u306A\u3063\u305F\u3088\uFF01",
      favoriteSpot: "\u907A\u8DE1\u306E\u5854\u306E\u307E\u308F\u308A",
      stage: "evolved",
      chainId: "cloud-rain-rabbit",
      traits: {
        mainColor: "\u3080\u3089\u3055\u304D",
        horns: 2,
        hornColor: "\u3057\u308D",
        ears: "\u5927\u304D\u3044",
        tail: "\u3057\u307E\u6A21\u69D8",
        wings: true,
        bodyShape: "\u3068\u304C\u308A",
        soundType: "marimba",
        specialty: "\u97F3",
        pattern: "stripes"
      }
    },
    {
      id: "cloud-rain-rabbit-lastevo",
      name: "\u304F\u3082\u3042\u3081\u30A6\u30B5\u30AE\u30FB\u30E9\u30B9\u30A8\u30DC",
      emoji: "\u{1F430}",
      landId: "oboeru",
      sheetFrame: 92,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-lastevo/cloud-rain-rabbit-lastevo.webp",
      title: "\u304B\u304C\u3084\u304F \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B",
      description: "\u304F\u3082\u3042\u3081\u30A6\u30B5\u30AE\u306E \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B\u306E \u3059\u304C\u305F\u3002\u30D1\u30FC\u30AF\u3067\u3082 \u3081\u3063\u305F\u306B\u4F1A\u3048\u306A\u3044 \u3059\u3054\u3044\u30CA\u30D3\u30A2\u30F3\u3060\u3088\uFF01",
      favoriteSpot: "\u907A\u8DE1\u306E\u5854\u306E\u307E\u308F\u308A",
      stage: "lastevo",
      chainId: "cloud-rain-rabbit",
      traits: {
        mainColor: "\u3080\u3089\u3055\u304D",
        horns: 2,
        hornColor: "\u3057\u308D",
        ears: "\u306A\u3057",
        tail: "\u307E\u308B\u3044",
        wings: true,
        bodyShape: "\u3068\u304C\u308A",
        soundType: "boing",
        specialty: "\u97F3",
        pattern: "spots"
      }
    },
    {
      id: "honeycomb-bee",
      name: "\u30CF\u30CB\u30AB\u30E0\u30D3\u30FC",
      emoji: "\u{1F388}",
      landId: "hirameki",
      sheetFrame: 93,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako/honeycomb-bee.webp",
      title: "\u307F\u3093\u306A\u306E\u4EBA\u6C17\u8005",
      description: "\u3072\u3089\u3081\u304D\u5DE5\u623F\u3067\u306E\u3093\u3073\u308A\u66AE\u3089\u3057\u3066\u3044\u308B \u30CF\u30CB\u30AB\u30E0\u30D3\u30FC\u3002\u306A\u3067\u3066\u3082\u3089\u3046\u306E\u304C\u5927\u597D\u304D\uFF01",
      favoriteSpot: "\u5DE5\u623F\u306E\u6B6F\u8ECA\u30BF\u30EF\u30FC\u306E\u4E0B",
      stage: "base",
      chainId: "honeycomb-bee",
      traits: {
        mainColor: "\u3042\u304B",
        horns: 0,
        hornColor: "\u3042\u304B",
        ears: "\u5C0F\u3055\u3044",
        tail: "\u306A\u3057",
        wings: false,
        bodyShape: "\u4E38\u578B",
        soundType: "harp",
        specialty: "\u304A\u3064\u304B\u3044",
        pattern: "stripes"
      }
    },
    {
      id: "honeycomb-bee-evolved",
      name: "\u30CF\u30CB\u30AB\u30E0\u30D3\u30FC\u30FB\u30A8\u30DC\u30EB",
      emoji: "\u{1F340}",
      landId: "hirameki",
      sheetFrame: 94,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-evolved/honeycomb-bee-evolved.webp",
      title: "\u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F",
      description: "\u3057\u3093\u304B\u3057\u3066 \u305F\u304F\u307E\u3057\u304F\u306A\u3063\u305F \u30CF\u30CB\u30AB\u30E0\u30D3\u30FC\u30FB\u30A8\u30DC\u30EB\u3002\u3067\u3082 \u3084\u3055\u3057\u3055\u306F \u305D\u306E\u307E\u307E\u3002",
      favoriteSpot: "\u5DE5\u623F\u306E\u30D9\u30E9\u30F3\u30C0",
      stage: "evolved",
      chainId: "honeycomb-bee",
      traits: {
        mainColor: "\u3042\u304B",
        horns: 0,
        hornColor: "\u304D\u3044\u308D",
        ears: "\u5927\u304D\u3044",
        tail: "\u3057\u307E\u6A21\u69D8",
        wings: false,
        bodyShape: "\u3068\u304C\u308A",
        soundType: "harp",
        specialty: "\u304B\u304F\u308C\u3093\u307C",
        pattern: "star"
      }
    },
    {
      id: "honeycomb-bee-lastevo",
      name: "\u30CF\u30CB\u30AB\u30E0\u30D3\u30FC\u30FB\u30E9\u30B9\u30A8\u30DC",
      emoji: "\u{1F31F}",
      landId: "hirameki",
      sheetFrame: 95,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-lastevo/honeycomb-bee-lastevo.webp",
      title: "\u304B\u304C\u3084\u304F \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B",
      description: "\u30CF\u30CB\u30AB\u30E0\u30D3\u30FC\u306E \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B\u306E \u3059\u304C\u305F\u3002\u30D1\u30FC\u30AF\u3067\u3082 \u3081\u3063\u305F\u306B\u4F1A\u3048\u306A\u3044 \u3059\u3054\u3044\u30CA\u30D3\u30A2\u30F3\u3060\u3088\uFF01",
      favoriteSpot: "\u5DE5\u623F\u306E\u30D9\u30E9\u30F3\u30C0",
      stage: "lastevo",
      chainId: "honeycomb-bee",
      traits: {
        mainColor: "\u307F\u3069\u308A",
        horns: 1,
        hornColor: "\u304D\u3044\u308D",
        ears: "\u5927\u304D\u3044",
        tail: "\u307E\u308B\u3044",
        wings: false,
        bodyShape: "\u3075\u3063\u304F\u3089",
        soundType: "flute",
        specialty: "\u304A\u3064\u304B\u3044",
        pattern: "spots"
      }
    },
    {
      id: "vine-chameleon",
      name: "\u30F4\u30A1\u30A4\u30F3\u30AB\u30E1\u30EC\u30AA\u30F3",
      emoji: "\u{1F422}",
      landId: "hirameki",
      sheetFrame: 96,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako/vine-chameleon.webp",
      title: "\u3084\u3055\u3057\u3044\u68EE\u306E\u5B50",
      description: "\u3072\u3089\u3081\u304D\u5DE5\u623F\u3067\u306E\u3093\u3073\u308A\u66AE\u3089\u3057\u3066\u3044\u308B \u30F4\u30A1\u30A4\u30F3\u30AB\u30E1\u30EC\u30AA\u30F3\u3002\u306A\u3067\u3066\u3082\u3089\u3046\u306E\u304C\u5927\u597D\u304D\uFF01",
      favoriteSpot: "\u5DE5\u623F\u306E\u6B6F\u8ECA\u30BF\u30EF\u30FC\u306E\u4E0B",
      stage: "base",
      chainId: "vine-chameleon",
      traits: {
        mainColor: "\u3042\u304A",
        horns: 0,
        hornColor: "\u3057\u308D",
        ears: "\u306A\u3057",
        tail: "\u306A\u3057",
        wings: true,
        bodyShape: "\u4E38\u578B",
        soundType: "drum",
        specialty: "\u5909\u8EAB",
        pattern: "star"
      }
    },
    {
      id: "vine-chameleon-evolved",
      name: "\u30F4\u30A1\u30A4\u30F3\u30AB\u30E1\u30EC\u30AA\u30F3\u30FB\u30A8\u30DC\u30EB",
      emoji: "\u{1F422}",
      landId: "hirameki",
      sheetFrame: 97,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-evolved/vine-chameleon-evolved.webp",
      title: "\u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F",
      description: "\u30F4\u30A1\u30A4\u30F3\u30AB\u30E1\u30EC\u30AA\u30F3\u304C \u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F\u3002\u3082\u3063\u3068\u5143\u6C17\u3067\u3001\u3082\u3063\u3068\u30AD\u30E9\u30AD\u30E9\u306B\u306A\u3063\u305F\u3088\uFF01",
      favoriteSpot: "\u5DE5\u623F\u306E\u6B6F\u8ECA\u30BF\u30EF\u30FC\u306E\u4E0B",
      stage: "evolved",
      chainId: "vine-chameleon",
      traits: {
        mainColor: "\u307F\u3069\u308A",
        horns: 2,
        hornColor: "\u3042\u304B",
        ears: "\u5927\u304D\u3044",
        tail: "\u306A\u3057",
        wings: false,
        bodyShape: "\u4E38\u578B",
        soundType: "flute",
        specialty: "\u304B\u304F\u308C\u3093\u307C",
        pattern: "star"
      }
    },
    {
      id: "vine-chameleon-lastevo",
      name: "\u30F4\u30A1\u30A4\u30F3\u30AB\u30E1\u30EC\u30AA\u30F3\u30FB\u30E9\u30B9\u30A8\u30DC",
      emoji: "\u{1F422}",
      landId: "hirameki",
      sheetFrame: 98,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-lastevo/vine-chameleon-lastevo.webp",
      title: "\u304B\u304C\u3084\u304F \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B",
      description: "\u30AD\u30E9\u30AD\u30E9\u306B \u304B\u304C\u3084\u304F \u30F4\u30A1\u30A4\u30F3\u30AB\u30E1\u30EC\u30AA\u30F3\u30FB\u30E9\u30B9\u30A8\u30DC\u3002\u4F1A\u3048\u305F\u3089 \u3068\u3063\u3066\u3082\u30E9\u30C3\u30AD\u30FC\uFF01",
      favoriteSpot: "\u5DE5\u623F\u306E\u6B6F\u8ECA\u30BF\u30EF\u30FC\u306E\u4E0B",
      stage: "lastevo",
      chainId: "vine-chameleon",
      traits: {
        mainColor: "\u3080\u3089\u3055\u304D",
        horns: 0,
        hornColor: "\u3042\u304B",
        ears: "\u5C0F\u3055\u3044",
        tail: "\u3057\u307E\u6A21\u69D8",
        wings: false,
        bodyShape: "\u3068\u304C\u308A",
        soundType: "bell",
        specialty: "\u97F3",
        pattern: "none"
      }
    },
    {
      id: "pebble-ram",
      name: "\u3053\u3044\u3057\u30E9\u30E0",
      emoji: "\u{1F31F}",
      landId: "mitsukeru",
      sheetFrame: 99,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako/pebble-ram.webp",
      title: "\u5143\u6C17\u3044\u3063\u3071\u3044\u306E\u306A\u304B\u307E",
      description: "\u3053\u3044\u3057\u30E9\u30E0\u306F \u307F\u3064\u3051\u308B\u68EE\u3067\u51FA\u4F1A\u3048\u308B\u30CA\u30D3\u30A2\u30F3\u3002\u3044\u3063\u3057\u3087\u306B\u904A\u3076\u3068 \u3068\u3063\u3066\u3082\u3088\u308D\u3053\u3076\u3088\u3002",
      favoriteSpot: "\u307F\u3064\u3051\u308B\u68EE\u306E\u3072\u306A\u305F",
      stage: "base",
      chainId: "pebble-ram",
      traits: {
        mainColor: "\u3042\u304A",
        horns: 0,
        hornColor: "\u304D\u3044\u308D",
        ears: "\u5C0F\u3055\u3044",
        tail: "\u3057\u307E\u6A21\u69D8",
        wings: true,
        bodyShape: "\u4E38\u578B",
        soundType: "marimba",
        specialty: "\u3059\u3070\u3057\u3063\u3053\u3044",
        pattern: "stripes"
      }
    },
    {
      id: "pebble-ram-evolved",
      name: "\u3053\u3044\u3057\u30E9\u30E0\u30FB\u30A8\u30DC\u30EB",
      emoji: "\u{1F340}",
      landId: "mitsukeru",
      sheetFrame: 100,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-evolved/pebble-ram-evolved.webp",
      title: "\u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F",
      description: "\u3053\u3044\u3057\u30E9\u30E0\u304C \u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F\u3002\u3082\u3063\u3068\u5143\u6C17\u3067\u3001\u3082\u3063\u3068\u30AD\u30E9\u30AD\u30E9\u306B\u306A\u3063\u305F\u3088\uFF01",
      favoriteSpot: "\u307F\u3064\u3051\u308B\u68EE\u306E\u3072\u306A\u305F",
      stage: "evolved",
      chainId: "pebble-ram",
      traits: {
        mainColor: "\u3042\u304A",
        horns: 0,
        hornColor: "\u304D\u3044\u308D",
        ears: "\u5C0F\u3055\u3044",
        tail: "\u306A\u3057",
        wings: true,
        bodyShape: "\u3068\u304C\u308A",
        soundType: "marimba",
        specialty: "\u304A\u3064\u304B\u3044",
        pattern: "star"
      }
    },
    {
      id: "pebble-ram-lastevo",
      name: "\u3053\u3044\u3057\u30E9\u30E0\u30FB\u30E9\u30B9\u30A8\u30DC",
      emoji: "\u{1F388}",
      landId: "mitsukeru",
      sheetFrame: 101,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-lastevo/pebble-ram-lastevo.webp",
      title: "\u304B\u304C\u3084\u304F \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B",
      description: "\u3053\u3044\u3057\u30E9\u30E0\u306E \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B\u306E \u3059\u304C\u305F\u3002\u30D1\u30FC\u30AF\u3067\u3082 \u3081\u3063\u305F\u306B\u4F1A\u3048\u306A\u3044 \u3059\u3054\u3044\u30CA\u30D3\u30A2\u30F3\u3060\u3088\uFF01",
      favoriteSpot: "\u68EE\u306E\u5927\u304D\u306A\u6728\u306E\u4E0B",
      stage: "lastevo",
      chainId: "pebble-ram",
      traits: {
        mainColor: "\u3042\u304B",
        horns: 1,
        hornColor: "\u304D\u3044\u308D",
        ears: "\u5C0F\u3055\u3044",
        tail: "\u3057\u307E\u6A21\u69D8",
        wings: false,
        bodyShape: "\u4E38\u578B",
        soundType: "drum",
        specialty: "\u304B\u304F\u308C\u3093\u307C",
        pattern: "none"
      }
    },
    {
      id: "ember-lantern-salamander",
      name: "\u30A8\u30F3\u30D0\u30FC\u30E9\u30F3\u30BF\u30F3\u30FB\u30B5\u30E9\u30DE\u30F3\u30C0\u30FC",
      emoji: "\u{1F31F}",
      landId: "ugokasu",
      sheetFrame: 102,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako/ember-lantern-salamander.webp",
      title: "\u30D1\u30FC\u30AF\u306E\u65B0\u3057\u3044\u3068\u3082\u3060\u3061",
      description: "\u30A8\u30F3\u30D0\u30FC\u30E9\u30F3\u30BF\u30F3\u30FB\u30B5\u30E9\u30DE\u30F3\u30C0\u30FC\u306F \u3046\u3054\u304D\u306E\u5CF6\u3067\u51FA\u4F1A\u3048\u308B\u30CA\u30D3\u30A2\u30F3\u3002\u3044\u3063\u3057\u3087\u306B\u904A\u3076\u3068 \u3068\u3063\u3066\u3082\u3088\u308D\u3053\u3076\u3088\u3002",
      favoriteSpot: "\u3046\u3054\u304D\u306E\u5CF6\u306E\u4E18\u306E\u3046\u3048",
      stage: "base",
      chainId: "ember-lantern-salamander",
      traits: {
        mainColor: "\u3042\u304B",
        horns: 0,
        hornColor: "\u3042\u304B",
        ears: "\u5C0F\u3055\u3044",
        tail: "\u307E\u308B\u3044",
        wings: true,
        bodyShape: "\u3068\u304C\u308A",
        soundType: "drum",
        specialty: "\u304B\u304F\u308C\u3093\u307C",
        pattern: "none"
      }
    },
    {
      id: "ember-lantern-salamander-evolved",
      name: "\u30A8\u30F3\u30D0\u30FC\u30E9\u30F3\u30BF\u30F3\u30FB\u30B5\u30E9\u30DE\u30F3\u30C0\u30FC\u30FB\u30A8\u30DC\u30EB",
      emoji: "\u{1F340}",
      landId: "ugokasu",
      sheetFrame: 103,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-evolved/ember-lantern-salamander-evolved.webp",
      title: "\u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F",
      description: "\u3057\u3093\u304B\u3057\u3066 \u305F\u304F\u307E\u3057\u304F\u306A\u3063\u305F \u30A8\u30F3\u30D0\u30FC\u30E9\u30F3\u30BF\u30F3\u30FB\u30B5\u30E9\u30DE\u30F3\u30C0\u30FC\u30FB\u30A8\u30DC\u30EB\u3002\u3067\u3082 \u3084\u3055\u3057\u3055\u306F \u305D\u306E\u307E\u307E\u3002",
      favoriteSpot: "\u7A7A\u4E2D\u5EAD\u5712\u306E\u82B1\u30A2\u30FC\u30C1",
      stage: "evolved",
      chainId: "ember-lantern-salamander",
      traits: {
        mainColor: "\u3042\u304B",
        horns: 2,
        hornColor: "\u3057\u308D",
        ears: "\u5927\u304D\u3044",
        tail: "\u307E\u308B\u3044",
        wings: false,
        bodyShape: "\u4E38\u578B",
        soundType: "boing",
        specialty: "\u97F3",
        pattern: "stripes"
      }
    },
    {
      id: "ember-lantern-salamander-lastevo",
      name: "\u30A8\u30F3\u30D0\u30FC\u30E9\u30F3\u30BF\u30F3\u30FB\u30B5\u30E9\u30DE\u30F3\u30C0\u30FC\u30FB\u30E9\u30B9\u30A8\u30DC",
      emoji: "\u{1F52E}",
      landId: "ugokasu",
      sheetFrame: 104,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-lastevo/ember-lantern-salamander-lastevo.webp",
      title: "\u304B\u304C\u3084\u304F \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B",
      description: "\u30AD\u30E9\u30AD\u30E9\u306B \u304B\u304C\u3084\u304F \u30A8\u30F3\u30D0\u30FC\u30E9\u30F3\u30BF\u30F3\u30FB\u30B5\u30E9\u30DE\u30F3\u30C0\u30FC\u30FB\u30E9\u30B9\u30A8\u30DC\u3002\u4F1A\u3048\u305F\u3089 \u3068\u3063\u3066\u3082\u30E9\u30C3\u30AD\u30FC\uFF01",
      favoriteSpot: "\u5CF6\u306E\u6728\u306E\u6A4B\u306E\u305D\u3070",
      stage: "lastevo",
      chainId: "ember-lantern-salamander",
      traits: {
        mainColor: "\u307F\u3069\u308A",
        horns: 1,
        hornColor: "\u304D\u3044\u308D",
        ears: "\u5C0F\u3055\u3044",
        tail: "\u307E\u308B\u3044",
        wings: true,
        bodyShape: "\u3068\u304C\u308A",
        soundType: "boing",
        specialty: "\u5909\u8EAB",
        pattern: "spots"
      }
    },
    {
      id: "dusk-feather-owl",
      name: "\u305F\u305D\u304C\u308C\u30D5\u30AF\u30ED\u30A6",
      emoji: "\u{1F989}",
      landId: "mitsukeru",
      sheetFrame: 105,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako/dusk-feather-owl.webp",
      title: "\u5143\u6C17\u3044\u3063\u3071\u3044\u306E\u306A\u304B\u307E",
      description: "\u305F\u305D\u304C\u308C\u30D5\u30AF\u30ED\u30A6\u306F \u307F\u3064\u3051\u308B\u68EE\u3067\u51FA\u4F1A\u3048\u308B\u30CA\u30D3\u30A2\u30F3\u3002\u3044\u3063\u3057\u3087\u306B\u904A\u3076\u3068 \u3068\u3063\u3066\u3082\u3088\u308D\u3053\u3076\u3088\u3002",
      favoriteSpot: "\u307F\u3064\u3051\u308B\u68EE\u306E\u3072\u306A\u305F",
      stage: "base",
      chainId: "dusk-feather-owl",
      traits: {
        mainColor: "\u304D\u3044\u308D",
        horns: 1,
        hornColor: "\u304D\u3044\u308D",
        ears: "\u5C0F\u3055\u3044",
        tail: "\u9577\u3044",
        wings: false,
        bodyShape: "\u3068\u304C\u308A",
        soundType: "harp",
        specialty: "\u304A\u3064\u304B\u3044",
        pattern: "none"
      }
    },
    {
      id: "dusk-feather-owl-evolved",
      name: "\u305F\u305D\u304C\u308C\u30D5\u30AF\u30ED\u30A6\u30FB\u30A8\u30DC\u30EB",
      emoji: "\u{1F989}",
      landId: "mitsukeru",
      sheetFrame: 106,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-evolved/dusk-feather-owl-evolved.webp",
      title: "\u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F",
      description: "\u3057\u3093\u304B\u3057\u3066 \u305F\u304F\u307E\u3057\u304F\u306A\u3063\u305F \u305F\u305D\u304C\u308C\u30D5\u30AF\u30ED\u30A6\u30FB\u30A8\u30DC\u30EB\u3002\u3067\u3082 \u3084\u3055\u3057\u3055\u306F \u305D\u306E\u307E\u307E\u3002",
      favoriteSpot: "\u307F\u3064\u3051\u308B\u68EE\u306E\u3072\u306A\u305F",
      stage: "evolved",
      chainId: "dusk-feather-owl",
      traits: {
        mainColor: "\u3042\u304B",
        horns: 0,
        hornColor: "\u3042\u304B",
        ears: "\u306A\u3057",
        tail: "\u3057\u307E\u6A21\u69D8",
        wings: false,
        bodyShape: "\u4E38\u578B",
        soundType: "marimba",
        specialty: "\u3059\u3070\u3057\u3063\u3053\u3044",
        pattern: "none"
      }
    },
    {
      id: "dusk-feather-owl-lastevo",
      name: "\u305F\u305D\u304C\u308C\u30D5\u30AF\u30ED\u30A6\u30FB\u30E9\u30B9\u30A8\u30DC",
      emoji: "\u{1F989}",
      landId: "mitsukeru",
      sheetFrame: 107,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-lastevo/dusk-feather-owl-lastevo.webp",
      title: "\u304B\u304C\u3084\u304F \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B",
      description: "\u305F\u305D\u304C\u308C\u30D5\u30AF\u30ED\u30A6\u306E \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B\u306E \u3059\u304C\u305F\u3002\u30D1\u30FC\u30AF\u3067\u3082 \u3081\u3063\u305F\u306B\u4F1A\u3048\u306A\u3044 \u3059\u3054\u3044\u30CA\u30D3\u30A2\u30F3\u3060\u3088\uFF01",
      favoriteSpot: "\u68EE\u306E\u30A2\u30B9\u30EC\u30C1\u30C3\u30AF\u306E\u305D\u3070",
      stage: "lastevo",
      chainId: "dusk-feather-owl",
      traits: {
        mainColor: "\u304D\u3044\u308D",
        horns: 0,
        hornColor: "\u3057\u308D",
        ears: "\u5C0F\u3055\u3044",
        tail: "\u306A\u3057",
        wings: false,
        bodyShape: "\u3068\u304C\u308A",
        soundType: "chirp",
        specialty: "\u304A\u3064\u304B\u3044",
        pattern: "none"
      }
    },
    {
      id: "rainbow-shell-snail",
      name: "\u30EC\u30A4\u30F3\u30DC\u30FC\u30B7\u30A7\u30EB\u30FB\u30B9\u30CD\u30A4\u30EB",
      emoji: "\u{1F388}",
      landId: "oto",
      sheetFrame: 108,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako/rainbow-shell-snail.webp",
      title: "\u30D1\u30FC\u30AF\u306E\u65B0\u3057\u3044\u3068\u3082\u3060\u3061",
      description: "\u30EC\u30A4\u30F3\u30DC\u30FC\u30B7\u30A7\u30EB\u30FB\u30B9\u30CD\u30A4\u30EB\u306F \u304A\u3068\u3082\u306E\u6D77\u3067\u51FA\u4F1A\u3048\u308B\u30CA\u30D3\u30A2\u30F3\u3002\u3044\u3063\u3057\u3087\u306B\u904A\u3076\u3068 \u3068\u3063\u3066\u3082\u3088\u308D\u3053\u3076\u3088\u3002",
      favoriteSpot: "\u304A\u3068\u3082\u306E\u6D77\u306E\u7802\u6D5C",
      stage: "base",
      chainId: "rainbow-shell-snail",
      traits: {
        mainColor: "\u3042\u304B",
        horns: 0,
        hornColor: "\u3042\u304B",
        ears: "\u5C0F\u3055\u3044",
        tail: "\u3057\u307E\u6A21\u69D8",
        wings: false,
        bodyShape: "\u4E38\u578B",
        soundType: "boing",
        specialty: "\u5909\u8EAB",
        pattern: "star"
      }
    },
    {
      id: "rainbow-shell-snail-evolved",
      name: "\u30EC\u30A4\u30F3\u30DC\u30FC\u30B7\u30A7\u30EB\u30FB\u30B9\u30CD\u30A4\u30EB\u30FB\u30A8\u30DC\u30EB",
      emoji: "\u{1F340}",
      landId: "oto",
      sheetFrame: 109,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-evolved/rainbow-shell-snail-evolved.webp",
      title: "\u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F",
      description: "\u3057\u3093\u304B\u3057\u3066 \u305F\u304F\u307E\u3057\u304F\u306A\u3063\u305F \u30EC\u30A4\u30F3\u30DC\u30FC\u30B7\u30A7\u30EB\u30FB\u30B9\u30CD\u30A4\u30EB\u30FB\u30A8\u30DC\u30EB\u3002\u3067\u3082 \u3084\u3055\u3057\u3055\u306F \u305D\u306E\u307E\u307E\u3002",
      favoriteSpot: "\u304A\u3068\u3082\u306E\u6D77\u306E\u7802\u6D5C",
      stage: "evolved",
      chainId: "rainbow-shell-snail",
      traits: {
        mainColor: "\u307F\u3069\u308A",
        horns: 0,
        hornColor: "\u3057\u308D",
        ears: "\u306A\u3057",
        tail: "\u9577\u3044",
        wings: false,
        bodyShape: "\u3075\u3063\u304F\u3089",
        soundType: "bell",
        specialty: "\u3059\u3070\u3057\u3063\u3053\u3044",
        pattern: "stripes"
      }
    },
    {
      id: "rainbow-shell-snail-lastevo",
      name: "\u30EC\u30A4\u30F3\u30DC\u30FC\u30B7\u30A7\u30EB\u30FB\u30B9\u30CD\u30A4\u30EB\u30FB\u30E9\u30B9\u30A8\u30DC",
      emoji: "\u{1F340}",
      landId: "oto",
      sheetFrame: 110,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-lastevo/rainbow-shell-snail-lastevo.webp",
      title: "\u304B\u304C\u3084\u304F \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B",
      description: "\u30AD\u30E9\u30AD\u30E9\u306B \u304B\u304C\u3084\u304F \u30EC\u30A4\u30F3\u30DC\u30FC\u30B7\u30A7\u30EB\u30FB\u30B9\u30CD\u30A4\u30EB\u30FB\u30E9\u30B9\u30A8\u30DC\u3002\u4F1A\u3048\u305F\u3089 \u3068\u3063\u3066\u3082\u30E9\u30C3\u30AD\u30FC\uFF01",
      favoriteSpot: "\u97F3\u697D\u5802\u306E\u307E\u308F\u308A",
      stage: "lastevo",
      chainId: "rainbow-shell-snail",
      traits: {
        mainColor: "\u30D4\u30F3\u30AF",
        horns: 2,
        hornColor: "\u3042\u304B",
        ears: "\u5C0F\u3055\u3044",
        tail: "\u306A\u3057",
        wings: false,
        bodyShape: "\u4E38\u578B",
        soundType: "bubble",
        specialty: "\u304B\u304F\u308C\u3093\u307C",
        pattern: "star"
      }
    },
    {
      id: "puddle-mudling",
      name: "\u307F\u305A\u305F\u307E\u308A\u30DE\u30C9\u30EA\u30F3",
      emoji: "\u{1F4A7}",
      landId: "ugokasu",
      sheetFrame: 111,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako/puddle-mudling.webp",
      title: "\u307B\u306E\u307C\u306E\u30DE\u30A4\u30DA\u30FC\u30B9",
      description: "\u307F\u305A\u305F\u307E\u308A\u30DE\u30C9\u30EA\u30F3\u306F \u3046\u3054\u304D\u306E\u5CF6\u306E\u4EBA\u6C17\u8005\u3002\u898B\u3064\u3051\u305F\u3089 \u30BF\u30C3\u30D7\u3057\u3066\u3042\u3044\u3055\u3064\u3057\u3066\u306D\u3002",
      favoriteSpot: "\u7A7A\u4E2D\u5EAD\u5712\u306E\u82B1\u30A2\u30FC\u30C1",
      stage: "base",
      chainId: "puddle-mudling",
      traits: {
        mainColor: "\u30D4\u30F3\u30AF",
        horns: 2,
        hornColor: "\u3057\u308D",
        ears: "\u5927\u304D\u3044",
        tail: "\u9577\u3044",
        wings: false,
        bodyShape: "\u4E38\u578B",
        soundType: "chirp",
        specialty: "\u304B\u304F\u308C\u3093\u307C",
        pattern: "stripes"
      }
    },
    {
      id: "puddle-mudling-evolved",
      name: "\u307F\u305A\u305F\u307E\u308A\u30DE\u30C9\u30EA\u30F3\u30FB\u30A8\u30DC\u30EB",
      emoji: "\u{1F4A7}",
      landId: "ugokasu",
      sheetFrame: 112,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-evolved/puddle-mudling-evolved.webp",
      title: "\u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F",
      description: "\u3057\u3093\u304B\u3057\u3066 \u305F\u304F\u307E\u3057\u304F\u306A\u3063\u305F \u307F\u305A\u305F\u307E\u308A\u30DE\u30C9\u30EA\u30F3\u30FB\u30A8\u30DC\u30EB\u3002\u3067\u3082 \u3084\u3055\u3057\u3055\u306F \u305D\u306E\u307E\u307E\u3002",
      favoriteSpot: "\u3046\u3054\u304D\u306E\u5CF6\u306E\u4E18\u306E\u3046\u3048",
      stage: "evolved",
      chainId: "puddle-mudling",
      traits: {
        mainColor: "\u304D\u3044\u308D",
        horns: 1,
        hornColor: "\u3042\u304B",
        ears: "\u5927\u304D\u3044",
        tail: "\u306A\u3057",
        wings: true,
        bodyShape: "\u4E38\u578B",
        soundType: "bell",
        specialty: "\u304A\u3064\u304B\u3044",
        pattern: "stripes"
      }
    },
    {
      id: "puddle-mudling-lastevo",
      name: "\u307F\u305A\u305F\u307E\u308A\u30DE\u30C9\u30EA\u30F3\u30FB\u30E9\u30B9\u30A8\u30DC",
      emoji: "\u{1F4A7}",
      landId: "ugokasu",
      sheetFrame: 113,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-lastevo/puddle-mudling-lastevo.webp",
      title: "\u304B\u304C\u3084\u304F \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B",
      description: "\u307F\u305A\u305F\u307E\u308A\u30DE\u30C9\u30EA\u30F3\u306E \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B\u306E \u3059\u304C\u305F\u3002\u30D1\u30FC\u30AF\u3067\u3082 \u3081\u3063\u305F\u306B\u4F1A\u3048\u306A\u3044 \u3059\u3054\u3044\u30CA\u30D3\u30A2\u30F3\u3060\u3088\uFF01",
      favoriteSpot: "\u3046\u3054\u304D\u306E\u5CF6\u306E\u4E18\u306E\u3046\u3048",
      stage: "lastevo",
      chainId: "puddle-mudling",
      traits: {
        mainColor: "\u3042\u304B",
        horns: 0,
        hornColor: "\u3042\u304B",
        ears: "\u306A\u3057",
        tail: "\u306A\u3057",
        wings: true,
        bodyShape: "\u3068\u304C\u308A",
        soundType: "drum",
        specialty: "\u304A\u3064\u304B\u3044",
        pattern: "none"
      }
    },
    {
      id: "shadow-crest-ferret",
      name: "\u30B7\u30E3\u30C9\u30A6\u30AF\u30EC\u30B9\u30C8\u30D5\u30A7\u30EC\u30C3\u30C8",
      emoji: "\u{1F43E}",
      landId: "oboeru",
      sheetFrame: 114,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako/shadow-crest-ferret.webp",
      title: "\u30AD\u30E9\u30AD\u30E9\u7B11\u9854\u306E\u306A\u304B\u307E",
      description: "\u30B7\u30E3\u30C9\u30A6\u30AF\u30EC\u30B9\u30C8\u30D5\u30A7\u30EC\u30C3\u30C8\u306F \u304A\u307C\u3048\u308B\u907A\u8DE1\u306E\u4EBA\u6C17\u8005\u3002\u898B\u3064\u3051\u305F\u3089 \u30BF\u30C3\u30D7\u3057\u3066\u3042\u3044\u3055\u3064\u3057\u3066\u306D\u3002",
      favoriteSpot: "\u907A\u8DE1\u306E\u5E83\u5834",
      stage: "base",
      chainId: "shadow-crest-ferret",
      traits: {
        mainColor: "\u304D\u3044\u308D",
        horns: 1,
        hornColor: "\u3042\u304B",
        ears: "\u5C0F\u3055\u3044",
        tail: "\u307E\u308B\u3044",
        wings: false,
        bodyShape: "\u3075\u3063\u304F\u3089",
        soundType: "bell",
        specialty: "\u97F3",
        pattern: "stripes"
      }
    },
    {
      id: "shadow-crest-ferret-evolved",
      name: "\u30B7\u30E3\u30C9\u30A6\u30AF\u30EC\u30B9\u30C8\u30D5\u30A7\u30EC\u30C3\u30C8\u30FB\u30A8\u30DC\u30EB",
      emoji: "\u{1F340}",
      landId: "oboeru",
      sheetFrame: 115,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-evolved/shadow-crest-ferret-evolved.webp",
      title: "\u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F",
      description: "\u30B7\u30E3\u30C9\u30A6\u30AF\u30EC\u30B9\u30C8\u30D5\u30A7\u30EC\u30C3\u30C8\u304C \u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F\u3002\u3082\u3063\u3068\u5143\u6C17\u3067\u3001\u3082\u3063\u3068\u30AD\u30E9\u30AD\u30E9\u306B\u306A\u3063\u305F\u3088\uFF01",
      favoriteSpot: "\u304A\u307C\u3048\u308B\u907A\u8DE1\u306E\u77F3\u6BB5",
      stage: "evolved",
      chainId: "shadow-crest-ferret",
      traits: {
        mainColor: "\u3042\u304A",
        horns: 1,
        hornColor: "\u3042\u304B",
        ears: "\u5927\u304D\u3044",
        tail: "\u3057\u307E\u6A21\u69D8",
        wings: false,
        bodyShape: "\u3068\u304C\u308A",
        soundType: "bubble",
        specialty: "\u304A\u3064\u304B\u3044",
        pattern: "spots"
      }
    },
    {
      id: "shadow-crest-ferret-lastevo",
      name: "\u30B7\u30E3\u30C9\u30A6\u30AF\u30EC\u30B9\u30C8\u30D5\u30A7\u30EC\u30C3\u30C8\u30FB\u30E9\u30B9\u30A8\u30DC",
      emoji: "\u{1F43E}",
      landId: "oboeru",
      sheetFrame: 116,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-lastevo/shadow-crest-ferret-lastevo.webp",
      title: "\u304B\u304C\u3084\u304F \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B",
      description: "\u30B7\u30E3\u30C9\u30A6\u30AF\u30EC\u30B9\u30C8\u30D5\u30A7\u30EC\u30C3\u30C8\u306E \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B\u306E \u3059\u304C\u305F\u3002\u30D1\u30FC\u30AF\u3067\u3082 \u3081\u3063\u305F\u306B\u4F1A\u3048\u306A\u3044 \u3059\u3054\u3044\u30CA\u30D3\u30A2\u30F3\u3060\u3088\uFF01",
      favoriteSpot: "\u907A\u8DE1\u306E\u5854\u306E\u307E\u308F\u308A",
      stage: "lastevo",
      chainId: "shadow-crest-ferret",
      traits: {
        mainColor: "\u304D\u3044\u308D",
        horns: 2,
        hornColor: "\u304D\u3044\u308D",
        ears: "\u5C0F\u3055\u3044",
        tail: "\u3057\u307E\u6A21\u69D8",
        wings: true,
        bodyShape: "\u3068\u304C\u308A",
        soundType: "marimba",
        specialty: "\u3059\u3070\u3057\u3063\u3053\u3044",
        pattern: "star"
      }
    },
    {
      id: "bubblefin-frog",
      name: "\u30D0\u30D6\u30EB\u30D5\u30A3\u30F3\u30AB\u30A8\u30EB",
      emoji: "\u{1F438}",
      landId: "oto",
      sheetFrame: 117,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako/bubblefin-frog.webp",
      title: "\u30D1\u30FC\u30AF\u306E\u65B0\u3057\u3044\u3068\u3082\u3060\u3061",
      description: "\u30D0\u30D6\u30EB\u30D5\u30A3\u30F3\u30AB\u30A8\u30EB\u306F \u304A\u3068\u3082\u306E\u6D77\u3067\u51FA\u4F1A\u3048\u308B\u30CA\u30D3\u30A2\u30F3\u3002\u3044\u3063\u3057\u3087\u306B\u904A\u3076\u3068 \u3068\u3063\u3066\u3082\u3088\u308D\u3053\u3076\u3088\u3002",
      favoriteSpot: "\u304A\u3068\u3082\u306E\u6D77\u306E\u7802\u6D5C",
      stage: "base",
      chainId: "bubblefin-frog",
      traits: {
        mainColor: "\u307F\u3069\u308A",
        horns: 2,
        hornColor: "\u3057\u308D",
        ears: "\u306A\u3057",
        tail: "\u307E\u308B\u3044",
        wings: false,
        bodyShape: "\u4E38\u578B",
        soundType: "bubble",
        specialty: "\u304A\u3064\u304B\u3044",
        pattern: "star"
      }
    },
    {
      id: "bubblefin-frog-evolved",
      name: "\u30D0\u30D6\u30EB\u30D5\u30A3\u30F3\u30AB\u30A8\u30EB\u30FB\u30A8\u30DC\u30EB",
      emoji: "\u{1F438}",
      landId: "oto",
      sheetFrame: 118,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-evolved/bubblefin-frog-evolved.webp",
      title: "\u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F",
      description: "\u3057\u3093\u304B\u3057\u3066 \u305F\u304F\u307E\u3057\u304F\u306A\u3063\u305F \u30D0\u30D6\u30EB\u30D5\u30A3\u30F3\u30AB\u30A8\u30EB\u30FB\u30A8\u30DC\u30EB\u3002\u3067\u3082 \u3084\u3055\u3057\u3055\u306F \u305D\u306E\u307E\u307E\u3002",
      favoriteSpot: "\u304A\u3068\u3082\u306E\u6D77\u306E\u7802\u6D5C",
      stage: "evolved",
      chainId: "bubblefin-frog",
      traits: {
        mainColor: "\u3080\u3089\u3055\u304D",
        horns: 1,
        hornColor: "\u304D\u3044\u308D",
        ears: "\u5927\u304D\u3044",
        tail: "\u9577\u3044",
        wings: false,
        bodyShape: "\u3068\u304C\u308A",
        soundType: "bubble",
        specialty: "\u304A\u3064\u304B\u3044",
        pattern: "star"
      }
    },
    {
      id: "bubblefin-frog-lastevo",
      name: "\u30D0\u30D6\u30EB\u30D5\u30A3\u30F3\u30AB\u30A8\u30EB\u30FB\u30E9\u30B9\u30A8\u30DC",
      emoji: "\u{1F438}",
      landId: "oto",
      sheetFrame: 119,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-lastevo/bubblefin-frog-lastevo.webp",
      title: "\u304B\u304C\u3084\u304F \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B",
      description: "\u30D0\u30D6\u30EB\u30D5\u30A3\u30F3\u30AB\u30A8\u30EB\u306E \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B\u306E \u3059\u304C\u305F\u3002\u30D1\u30FC\u30AF\u3067\u3082 \u3081\u3063\u305F\u306B\u4F1A\u3048\u306A\u3044 \u3059\u3054\u3044\u30CA\u30D3\u30A2\u30F3\u3060\u3088\uFF01",
      favoriteSpot: "\u304A\u3068\u3082\u306E\u6D77\u306E\u7802\u6D5C",
      stage: "lastevo",
      chainId: "bubblefin-frog",
      traits: {
        mainColor: "\u3042\u304B",
        horns: 1,
        hornColor: "\u3042\u304B",
        ears: "\u306A\u3057",
        tail: "\u9577\u3044",
        wings: true,
        bodyShape: "\u3068\u304C\u308A",
        soundType: "marimba",
        specialty: "\u304B\u304F\u308C\u3093\u307C",
        pattern: "stripes"
      }
    },
    {
      id: "peach-puff-panda",
      name: "\u30D4\u30FC\u30C1\u30D1\u30D5\u30D1\u30F3\u30C0",
      emoji: "\u{1F43C}",
      landId: "oto",
      sheetFrame: 120,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako/peach-puff-panda.webp",
      title: "\u5143\u6C17\u3044\u3063\u3071\u3044\u306E\u306A\u304B\u307E",
      description: "\u30D4\u30FC\u30C1\u30D1\u30D5\u30D1\u30F3\u30C0\u306F \u304A\u3068\u3082\u306E\u6D77\u3067\u51FA\u4F1A\u3048\u308B\u30CA\u30D3\u30A2\u30F3\u3002\u3044\u3063\u3057\u3087\u306B\u904A\u3076\u3068 \u3068\u3063\u3066\u3082\u3088\u308D\u3053\u3076\u3088\u3002",
      favoriteSpot: "\u304A\u3068\u3082\u306E\u6D77\u306E\u7802\u6D5C",
      stage: "base",
      chainId: "peach-puff-panda",
      traits: {
        mainColor: "\u3042\u304A",
        horns: 1,
        hornColor: "\u304D\u3044\u308D",
        ears: "\u306A\u3057",
        tail: "\u307E\u308B\u3044",
        wings: false,
        bodyShape: "\u4E38\u578B",
        soundType: "bell",
        specialty: "\u97F3",
        pattern: "spots"
      }
    },
    {
      id: "peach-puff-panda-evolved",
      name: "\u30D4\u30FC\u30C1\u30D1\u30D5\u30D1\u30F3\u30C0\u30FB\u30A8\u30DC\u30EB",
      emoji: "\u{1F43C}",
      landId: "oto",
      sheetFrame: 121,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-evolved/peach-puff-panda-evolved.webp",
      title: "\u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F",
      description: "\u3057\u3093\u304B\u3057\u3066 \u305F\u304F\u307E\u3057\u304F\u306A\u3063\u305F \u30D4\u30FC\u30C1\u30D1\u30D5\u30D1\u30F3\u30C0\u30FB\u30A8\u30DC\u30EB\u3002\u3067\u3082 \u3084\u3055\u3057\u3055\u306F \u305D\u306E\u307E\u307E\u3002",
      favoriteSpot: "\u304A\u3068\u3082\u306E\u6D77\u306E\u7802\u6D5C",
      stage: "evolved",
      chainId: "peach-puff-panda",
      traits: {
        mainColor: "\u30D4\u30F3\u30AF",
        horns: 2,
        hornColor: "\u304D\u3044\u308D",
        ears: "\u306A\u3057",
        tail: "\u307E\u308B\u3044",
        wings: false,
        bodyShape: "\u3075\u3063\u304F\u3089",
        soundType: "bubble",
        specialty: "\u97F3",
        pattern: "star"
      }
    },
    {
      id: "peach-puff-panda-lastevo",
      name: "\u30D4\u30FC\u30C1\u30D1\u30D5\u30D1\u30F3\u30C0\u30FB\u30E9\u30B9\u30A8\u30DC",
      emoji: "\u{1F43C}",
      landId: "oto",
      sheetFrame: 122,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-lastevo/peach-puff-panda-lastevo.webp",
      title: "\u304B\u304C\u3084\u304F \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B",
      description: "\u30AD\u30E9\u30AD\u30E9\u306B \u304B\u304C\u3084\u304F \u30D4\u30FC\u30C1\u30D1\u30D5\u30D1\u30F3\u30C0\u30FB\u30E9\u30B9\u30A8\u30DC\u3002\u4F1A\u3048\u305F\u3089 \u3068\u3063\u3066\u3082\u30E9\u30C3\u30AD\u30FC\uFF01",
      favoriteSpot: "\u304A\u3068\u3082\u306E\u6D77\u306E\u7802\u6D5C",
      stage: "lastevo",
      chainId: "peach-puff-panda",
      traits: {
        mainColor: "\u3042\u304A",
        horns: 0,
        hornColor: "\u3057\u308D",
        ears: "\u306A\u3057",
        tail: "\u306A\u3057",
        wings: false,
        bodyShape: "\u4E38\u578B",
        soundType: "bubble",
        specialty: "\u304B\u304F\u308C\u3093\u307C",
        pattern: "spots"
      }
    },
    {
      id: "sprout-shell-turtle",
      name: "\u30B9\u30D7\u30E9\u30A6\u30C8\u30B7\u30A7\u30EB\u30AB\u30E1",
      emoji: "\u{1F422}",
      landId: "oboeru",
      sheetFrame: 123,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako/sprout-shell-turtle.webp",
      title: "\u307B\u306E\u307C\u306E\u30DE\u30A4\u30DA\u30FC\u30B9",
      description: "\u30B9\u30D7\u30E9\u30A6\u30C8\u30B7\u30A7\u30EB\u30AB\u30E1\u306F \u304A\u307C\u3048\u308B\u907A\u8DE1\u306E\u4EBA\u6C17\u8005\u3002\u898B\u3064\u3051\u305F\u3089 \u30BF\u30C3\u30D7\u3057\u3066\u3042\u3044\u3055\u3064\u3057\u3066\u306D\u3002",
      favoriteSpot: "\u907A\u8DE1\u306E\u5E83\u5834",
      stage: "base",
      chainId: "sprout-shell-turtle",
      traits: {
        mainColor: "\u3042\u304B",
        horns: 1,
        hornColor: "\u3042\u304B",
        ears: "\u5927\u304D\u3044",
        tail: "\u307E\u308B\u3044",
        wings: false,
        bodyShape: "\u3075\u3063\u304F\u3089",
        soundType: "marimba",
        specialty: "\u3059\u3070\u3057\u3063\u3053\u3044",
        pattern: "stripes"
      }
    },
    {
      id: "sprout-shell-turtle-evolved",
      name: "\u30B9\u30D7\u30E9\u30A6\u30C8\u30B7\u30A7\u30EB\u30AB\u30E1\u30FB\u30A8\u30DC\u30EB",
      emoji: "\u{1F422}",
      landId: "oboeru",
      sheetFrame: 124,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-evolved/sprout-shell-turtle-evolved.webp",
      title: "\u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F",
      description: "\u30B9\u30D7\u30E9\u30A6\u30C8\u30B7\u30A7\u30EB\u30AB\u30E1\u304C \u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F\u3002\u3082\u3063\u3068\u5143\u6C17\u3067\u3001\u3082\u3063\u3068\u30AD\u30E9\u30AD\u30E9\u306B\u306A\u3063\u305F\u3088\uFF01",
      favoriteSpot: "\u907A\u8DE1\u306E\u5854\u306E\u307E\u308F\u308A",
      stage: "evolved",
      chainId: "sprout-shell-turtle",
      traits: {
        mainColor: "\u304D\u3044\u308D",
        horns: 1,
        hornColor: "\u304D\u3044\u308D",
        ears: "\u5C0F\u3055\u3044",
        tail: "\u306A\u3057",
        wings: true,
        bodyShape: "\u3075\u3063\u304F\u3089",
        soundType: "bubble",
        specialty: "\u304A\u3064\u304B\u3044",
        pattern: "stripes"
      }
    },
    {
      id: "sprout-shell-turtle-lastevo",
      name: "\u30B9\u30D7\u30E9\u30A6\u30C8\u30B7\u30A7\u30EB\u30AB\u30E1\u30FB\u30E9\u30B9\u30A8\u30DC",
      emoji: "\u{1F422}",
      landId: "oboeru",
      sheetFrame: 125,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-lastevo/sprout-shell-turtle-lastevo.webp",
      title: "\u304B\u304C\u3084\u304F \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B",
      description: "\u30B9\u30D7\u30E9\u30A6\u30C8\u30B7\u30A7\u30EB\u30AB\u30E1\u306E \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B\u306E \u3059\u304C\u305F\u3002\u30D1\u30FC\u30AF\u3067\u3082 \u3081\u3063\u305F\u306B\u4F1A\u3048\u306A\u3044 \u3059\u3054\u3044\u30CA\u30D3\u30A2\u30F3\u3060\u3088\uFF01",
      favoriteSpot: "\u304A\u307C\u3048\u308B\u907A\u8DE1\u306E\u77F3\u6BB5",
      stage: "lastevo",
      chainId: "sprout-shell-turtle",
      traits: {
        mainColor: "\u3042\u304B",
        horns: 0,
        hornColor: "\u3057\u308D",
        ears: "\u5C0F\u3055\u3044",
        tail: "\u306A\u3057",
        wings: true,
        bodyShape: "\u4E38\u578B",
        soundType: "boing",
        specialty: "\u304B\u304F\u308C\u3093\u307C",
        pattern: "spots"
      }
    },
    {
      id: "ribbon-tailed-mouse",
      name: "\u30EA\u30DC\u30F3\u30C6\u30A4\u30EB\u306D\u305A\u307F",
      emoji: "\u{1F340}",
      landId: "oboeru",
      sheetFrame: 126,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako/ribbon-tailed-mouse.webp",
      title: "\u30D1\u30FC\u30AF\u306E\u65B0\u3057\u3044\u3068\u3082\u3060\u3061",
      description: "\u30EA\u30DC\u30F3\u30C6\u30A4\u30EB\u306D\u305A\u307F\u306F \u304A\u307C\u3048\u308B\u907A\u8DE1\u3067\u51FA\u4F1A\u3048\u308B\u30CA\u30D3\u30A2\u30F3\u3002\u3044\u3063\u3057\u3087\u306B\u904A\u3076\u3068 \u3068\u3063\u3066\u3082\u3088\u308D\u3053\u3076\u3088\u3002",
      favoriteSpot: "\u304A\u307C\u3048\u308B\u907A\u8DE1\u306E\u77F3\u6BB5",
      stage: "base",
      chainId: "ribbon-tailed-mouse",
      traits: {
        mainColor: "\u3042\u304A",
        horns: 2,
        hornColor: "\u3057\u308D",
        ears: "\u306A\u3057",
        tail: "\u306A\u3057",
        wings: false,
        bodyShape: "\u3075\u3063\u304F\u3089",
        soundType: "flute",
        specialty: "\u304B\u304F\u308C\u3093\u307C",
        pattern: "spots"
      }
    },
    {
      id: "ribbon-tailed-mouse-evolved",
      name: "\u30EA\u30DC\u30F3\u30C6\u30A4\u30EB\u306D\u305A\u307F\u30FB\u30A8\u30DC\u30EB",
      emoji: "\u{1F48E}",
      landId: "oboeru",
      sheetFrame: 127,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-evolved/ribbon-tailed-mouse-evolved.webp",
      title: "\u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F",
      description: "\u30EA\u30DC\u30F3\u30C6\u30A4\u30EB\u306D\u305A\u307F\u304C \u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F\u3002\u3082\u3063\u3068\u5143\u6C17\u3067\u3001\u3082\u3063\u3068\u30AD\u30E9\u30AD\u30E9\u306B\u306A\u3063\u305F\u3088\uFF01",
      favoriteSpot: "\u304A\u307C\u3048\u308B\u907A\u8DE1\u306E\u77F3\u6BB5",
      stage: "evolved",
      chainId: "ribbon-tailed-mouse",
      traits: {
        mainColor: "\u304D\u3044\u308D",
        horns: 2,
        hornColor: "\u3057\u308D",
        ears: "\u5C0F\u3055\u3044",
        tail: "\u9577\u3044",
        wings: true,
        bodyShape: "\u3068\u304C\u308A",
        soundType: "flute",
        specialty: "\u304A\u3064\u304B\u3044",
        pattern: "none"
      }
    },
    {
      id: "ribbon-tailed-mouse-lastevo",
      name: "\u30EA\u30DC\u30F3\u30C6\u30A4\u30EB\u306D\u305A\u307F\u30FB\u30E9\u30B9\u30A8\u30DC",
      emoji: "\u{1F43E}",
      landId: "oboeru",
      sheetFrame: 128,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-lastevo/ribbon-tailed-mouse-lastevo.webp",
      title: "\u304B\u304C\u3084\u304F \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B",
      description: "\u30EA\u30DC\u30F3\u30C6\u30A4\u30EB\u306D\u305A\u307F\u306E \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B\u306E \u3059\u304C\u305F\u3002\u30D1\u30FC\u30AF\u3067\u3082 \u3081\u3063\u305F\u306B\u4F1A\u3048\u306A\u3044 \u3059\u3054\u3044\u30CA\u30D3\u30A2\u30F3\u3060\u3088\uFF01",
      favoriteSpot: "\u907A\u8DE1\u306E\u5E83\u5834",
      stage: "lastevo",
      chainId: "ribbon-tailed-mouse",
      traits: {
        mainColor: "\u3042\u304B",
        horns: 2,
        hornColor: "\u3057\u308D",
        ears: "\u5C0F\u3055\u3044",
        tail: "\u3057\u307E\u6A21\u69D8",
        wings: false,
        bodyShape: "\u3075\u3063\u304F\u3089",
        soundType: "boing",
        specialty: "\u97F3",
        pattern: "stripes"
      }
    },
    {
      id: "honeydrop-bear",
      name: "\u30CF\u30CB\u30FC\u30C9\u30ED\u30C3\u30D7\u30D9\u30A2",
      emoji: "\u{1F36F}",
      landId: "ugokasu",
      sheetFrame: 129,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako/honeydrop-bear.webp",
      title: "\u307F\u3093\u306A\u306E\u4EBA\u6C17\u8005",
      description: "\u3046\u3054\u304D\u306E\u5CF6\u3067\u306E\u3093\u3073\u308A\u66AE\u3089\u3057\u3066\u3044\u308B \u30CF\u30CB\u30FC\u30C9\u30ED\u30C3\u30D7\u30D9\u30A2\u3002\u306A\u3067\u3066\u3082\u3089\u3046\u306E\u304C\u5927\u597D\u304D\uFF01",
      favoriteSpot: "\u5CF6\u306E\u6728\u306E\u6A4B\u306E\u305D\u3070",
      stage: "base",
      chainId: "honeydrop-bear",
      traits: {
        mainColor: "\u3042\u304B",
        horns: 1,
        hornColor: "\u3042\u304B",
        ears: "\u5927\u304D\u3044",
        tail: "\u9577\u3044",
        wings: false,
        bodyShape: "\u3068\u304C\u308A",
        soundType: "boing",
        specialty: "\u3059\u3070\u3057\u3063\u3053\u3044",
        pattern: "star"
      }
    },
    {
      id: "honeydrop-bear-evolved",
      name: "\u30CF\u30CB\u30FC\u30C9\u30ED\u30C3\u30D7\u30D9\u30A2\u30FB\u30A8\u30DC\u30EB",
      emoji: "\u{1F36F}",
      landId: "ugokasu",
      sheetFrame: 130,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-evolved/honeydrop-bear-evolved.webp",
      title: "\u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F",
      description: "\u30CF\u30CB\u30FC\u30C9\u30ED\u30C3\u30D7\u30D9\u30A2\u304C \u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F\u3002\u3082\u3063\u3068\u5143\u6C17\u3067\u3001\u3082\u3063\u3068\u30AD\u30E9\u30AD\u30E9\u306B\u306A\u3063\u305F\u3088\uFF01",
      favoriteSpot: "\u7A7A\u4E2D\u5EAD\u5712\u306E\u82B1\u30A2\u30FC\u30C1",
      stage: "evolved",
      chainId: "honeydrop-bear",
      traits: {
        mainColor: "\u30D4\u30F3\u30AF",
        horns: 0,
        hornColor: "\u3042\u304B",
        ears: "\u306A\u3057",
        tail: "\u3057\u307E\u6A21\u69D8",
        wings: true,
        bodyShape: "\u3075\u3063\u304F\u3089",
        soundType: "bubble",
        specialty: "\u304B\u304F\u308C\u3093\u307C",
        pattern: "none"
      }
    },
    {
      id: "honeydrop-bear-lastevo",
      name: "\u30CF\u30CB\u30FC\u30C9\u30ED\u30C3\u30D7\u30D9\u30A2\u30FB\u30E9\u30B9\u30A8\u30DC",
      emoji: "\u{1F36F}",
      landId: "ugokasu",
      sheetFrame: 131,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-lastevo/honeydrop-bear-lastevo.webp",
      title: "\u304B\u304C\u3084\u304F \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B",
      description: "\u30AD\u30E9\u30AD\u30E9\u306B \u304B\u304C\u3084\u304F \u30CF\u30CB\u30FC\u30C9\u30ED\u30C3\u30D7\u30D9\u30A2\u30FB\u30E9\u30B9\u30A8\u30DC\u3002\u4F1A\u3048\u305F\u3089 \u3068\u3063\u3066\u3082\u30E9\u30C3\u30AD\u30FC\uFF01",
      favoriteSpot: "\u5CF6\u306E\u6728\u306E\u6A4B\u306E\u305D\u3070",
      stage: "lastevo",
      chainId: "honeydrop-bear",
      traits: {
        mainColor: "\u307F\u3069\u308A",
        horns: 2,
        hornColor: "\u3057\u308D",
        ears: "\u306A\u3057",
        tail: "\u306A\u3057",
        wings: true,
        bodyShape: "\u3075\u3063\u304F\u3089",
        soundType: "bubble",
        specialty: "\u3059\u3070\u3057\u3063\u3053\u3044",
        pattern: "spots"
      }
    },
    {
      id: "shadow-crest-lynx",
      name: "\u30B7\u30E3\u30C9\u30A6\u30AF\u30EC\u30B9\u30C8\u30EA\u30F3\u30AF\u30B9",
      emoji: "\u{1F54A}\uFE0F",
      landId: "hirameki",
      sheetFrame: 132,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako/shadow-crest-lynx.webp",
      title: "\u5143\u6C17\u3044\u3063\u3071\u3044\u306E\u306A\u304B\u307E",
      description: "\u30B7\u30E3\u30C9\u30A6\u30AF\u30EC\u30B9\u30C8\u30EA\u30F3\u30AF\u30B9\u306F \u3072\u3089\u3081\u304D\u5DE5\u623F\u3067\u51FA\u4F1A\u3048\u308B\u30CA\u30D3\u30A2\u30F3\u3002\u3044\u3063\u3057\u3087\u306B\u904A\u3076\u3068 \u3068\u3063\u3066\u3082\u3088\u308D\u3053\u3076\u3088\u3002",
      favoriteSpot: "\u3072\u3089\u3081\u304D\u5DE5\u623F\u306E\u307E\u3048",
      stage: "base",
      chainId: "shadow-crest-lynx",
      traits: {
        mainColor: "\u3042\u304B",
        horns: 2,
        hornColor: "\u3057\u308D",
        ears: "\u5927\u304D\u3044",
        tail: "\u307E\u308B\u3044",
        wings: false,
        bodyShape: "\u4E38\u578B",
        soundType: "drum",
        specialty: "\u97F3",
        pattern: "spots"
      }
    },
    {
      id: "shadow-crest-lynx-evolved",
      name: "\u30B7\u30E3\u30C9\u30A6\u30AF\u30EC\u30B9\u30C8\u30EA\u30F3\u30AF\u30B9\u30FB\u30A8\u30DC\u30EB",
      emoji: "\u{1F54A}\uFE0F",
      landId: "hirameki",
      sheetFrame: 133,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-evolved/shadow-crest-lynx-evolved.webp",
      title: "\u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F",
      description: "\u3057\u3093\u304B\u3057\u3066 \u305F\u304F\u307E\u3057\u304F\u306A\u3063\u305F \u30B7\u30E3\u30C9\u30A6\u30AF\u30EC\u30B9\u30C8\u30EA\u30F3\u30AF\u30B9\u30FB\u30A8\u30DC\u30EB\u3002\u3067\u3082 \u3084\u3055\u3057\u3055\u306F \u305D\u306E\u307E\u307E\u3002",
      favoriteSpot: "\u3072\u3089\u3081\u304D\u5DE5\u623F\u306E\u307E\u3048",
      stage: "evolved",
      chainId: "shadow-crest-lynx",
      traits: {
        mainColor: "\u3080\u3089\u3055\u304D",
        horns: 1,
        hornColor: "\u304D\u3044\u308D",
        ears: "\u306A\u3057",
        tail: "\u307E\u308B\u3044",
        wings: true,
        bodyShape: "\u4E38\u578B",
        soundType: "flute",
        specialty: "\u304A\u3064\u304B\u3044",
        pattern: "spots"
      }
    },
    {
      id: "shadow-crest-lynx-lastevo",
      name: "\u30B7\u30E3\u30C9\u30A6\u30AF\u30EC\u30B9\u30C8\u30EA\u30F3\u30AF\u30B9\u30FB\u30E9\u30B9\u30A8\u30DC",
      emoji: "\u{1F54A}\uFE0F",
      landId: "hirameki",
      sheetFrame: 134,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-lastevo/shadow-crest-lynx-lastevo.webp",
      title: "\u304B\u304C\u3084\u304F \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B",
      description: "\u30AD\u30E9\u30AD\u30E9\u306B \u304B\u304C\u3084\u304F \u30B7\u30E3\u30C9\u30A6\u30AF\u30EC\u30B9\u30C8\u30EA\u30F3\u30AF\u30B9\u30FB\u30E9\u30B9\u30A8\u30DC\u3002\u4F1A\u3048\u305F\u3089 \u3068\u3063\u3066\u3082\u30E9\u30C3\u30AD\u30FC\uFF01",
      favoriteSpot: "\u5DE5\u623F\u306E\u30D9\u30E9\u30F3\u30C0",
      stage: "lastevo",
      chainId: "shadow-crest-lynx",
      traits: {
        mainColor: "\u307F\u3069\u308A",
        horns: 1,
        hornColor: "\u304D\u3044\u308D",
        ears: "\u5C0F\u3055\u3044",
        tail: "\u3057\u307E\u6A21\u69D8",
        wings: true,
        bodyShape: "\u3068\u304C\u308A",
        soundType: "marimba",
        specialty: "\u304B\u304F\u308C\u3093\u307C",
        pattern: "spots"
      }
    },
    {
      id: "cobalt-blade-mantis",
      name: "\u30B3\u30D0\u30EB\u30C8\u30D6\u30EC\u30FC\u30C9\u30AB\u30DE\u30AD\u30EA",
      emoji: "\u{1F340}",
      landId: "ugokasu",
      sheetFrame: 135,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako/cobalt-blade-mantis.webp",
      title: "\u307B\u306E\u307C\u306E\u30DE\u30A4\u30DA\u30FC\u30B9",
      description: "\u30B3\u30D0\u30EB\u30C8\u30D6\u30EC\u30FC\u30C9\u30AB\u30DE\u30AD\u30EA\u306F \u3046\u3054\u304D\u306E\u5CF6\u306E\u4EBA\u6C17\u8005\u3002\u898B\u3064\u3051\u305F\u3089 \u30BF\u30C3\u30D7\u3057\u3066\u3042\u3044\u3055\u3064\u3057\u3066\u306D\u3002",
      favoriteSpot: "\u7A7A\u4E2D\u5EAD\u5712\u306E\u82B1\u30A2\u30FC\u30C1",
      stage: "base",
      chainId: "cobalt-blade-mantis",
      traits: {
        mainColor: "\u307F\u3069\u308A",
        horns: 1,
        hornColor: "\u304D\u3044\u308D",
        ears: "\u5C0F\u3055\u3044",
        tail: "\u307E\u308B\u3044",
        wings: false,
        bodyShape: "\u4E38\u578B",
        soundType: "harp",
        specialty: "\u5909\u8EAB",
        pattern: "spots"
      }
    },
    {
      id: "cobalt-blade-mantis-evolved",
      name: "\u30B3\u30D0\u30EB\u30C8\u30D6\u30EC\u30FC\u30C9\u30AB\u30DE\u30AD\u30EA\u30FB\u30A8\u30DC\u30EB",
      emoji: "\u{1F48E}",
      landId: "ugokasu",
      sheetFrame: 136,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-evolved/cobalt-blade-mantis-evolved.webp",
      title: "\u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F",
      description: "\u3057\u3093\u304B\u3057\u3066 \u305F\u304F\u307E\u3057\u304F\u306A\u3063\u305F \u30B3\u30D0\u30EB\u30C8\u30D6\u30EC\u30FC\u30C9\u30AB\u30DE\u30AD\u30EA\u30FB\u30A8\u30DC\u30EB\u3002\u3067\u3082 \u3084\u3055\u3057\u3055\u306F \u305D\u306E\u307E\u307E\u3002",
      favoriteSpot: "\u5CF6\u306E\u6728\u306E\u6A4B\u306E\u305D\u3070",
      stage: "evolved",
      chainId: "cobalt-blade-mantis",
      traits: {
        mainColor: "\u3042\u304A",
        horns: 0,
        hornColor: "\u3042\u304B",
        ears: "\u5C0F\u3055\u3044",
        tail: "\u307E\u308B\u3044",
        wings: false,
        bodyShape: "\u3068\u304C\u308A",
        soundType: "marimba",
        specialty: "\u304A\u3064\u304B\u3044",
        pattern: "stripes"
      }
    },
    {
      id: "cobalt-blade-mantis-lastevo",
      name: "\u30B3\u30D0\u30EB\u30C8\u30D6\u30EC\u30FC\u30C9\u30AB\u30DE\u30AD\u30EA\u30FB\u30E9\u30B9\u30A8\u30DC",
      emoji: "\u{1F388}",
      landId: "ugokasu",
      sheetFrame: 137,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-lastevo/cobalt-blade-mantis-lastevo.webp",
      title: "\u304B\u304C\u3084\u304F \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B",
      description: "\u30B3\u30D0\u30EB\u30C8\u30D6\u30EC\u30FC\u30C9\u30AB\u30DE\u30AD\u30EA\u306E \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B\u306E \u3059\u304C\u305F\u3002\u30D1\u30FC\u30AF\u3067\u3082 \u3081\u3063\u305F\u306B\u4F1A\u3048\u306A\u3044 \u3059\u3054\u3044\u30CA\u30D3\u30A2\u30F3\u3060\u3088\uFF01",
      favoriteSpot: "\u3046\u3054\u304D\u306E\u5CF6\u306E\u4E18\u306E\u3046\u3048",
      stage: "lastevo",
      chainId: "cobalt-blade-mantis",
      traits: {
        mainColor: "\u3042\u304A",
        horns: 2,
        hornColor: "\u304D\u3044\u308D",
        ears: "\u5C0F\u3055\u3044",
        tail: "\u3057\u307E\u6A21\u69D8",
        wings: true,
        bodyShape: "\u3075\u3063\u304F\u3089",
        soundType: "bell",
        specialty: "\u5909\u8EAB",
        pattern: "none"
      }
    },
    {
      id: "stormhorn-kid",
      name: "\u30B9\u30C8\u30FC\u30E0\u30DB\u30FC\u30F3\u30AD\u30C3\u30C9",
      emoji: "\u2728",
      landId: "kirikae",
      sheetFrame: 138,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako/stormhorn-kid.webp",
      title: "\u5143\u6C17\u3044\u3063\u3071\u3044\u306E\u306A\u304B\u307E",
      description: "\u30B9\u30C8\u30FC\u30E0\u30DB\u30FC\u30F3\u30AD\u30C3\u30C9\u306F \u304D\u308A\u304B\u3048\u30B5\u30FC\u30AB\u30B9\u3067\u51FA\u4F1A\u3048\u308B\u30CA\u30D3\u30A2\u30F3\u3002\u3044\u3063\u3057\u3087\u306B\u904A\u3076\u3068 \u3068\u3063\u3066\u3082\u3088\u308D\u3053\u3076\u3088\u3002",
      favoriteSpot: "\u304D\u308A\u304B\u3048\u30B5\u30FC\u30AB\u30B9\u306E\u829D\u751F",
      stage: "base",
      chainId: "stormhorn-kid",
      traits: {
        mainColor: "\u30D4\u30F3\u30AF",
        horns: 0,
        hornColor: "\u3042\u304B",
        ears: "\u5927\u304D\u3044",
        tail: "\u9577\u3044",
        wings: true,
        bodyShape: "\u3068\u304C\u308A",
        soundType: "flute",
        specialty: "\u5909\u8EAB",
        pattern: "spots"
      }
    },
    {
      id: "stormhorn-kid-evolved",
      name: "\u30B9\u30C8\u30FC\u30E0\u30DB\u30FC\u30F3\u30AD\u30C3\u30C9\u30FB\u30A8\u30DC\u30EB",
      emoji: "\u{1F52E}",
      landId: "kirikae",
      sheetFrame: 139,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-evolved/stormhorn-kid-evolved.webp",
      title: "\u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F",
      description: "\u30B9\u30C8\u30FC\u30E0\u30DB\u30FC\u30F3\u30AD\u30C3\u30C9\u304C \u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F\u3002\u3082\u3063\u3068\u5143\u6C17\u3067\u3001\u3082\u3063\u3068\u30AD\u30E9\u30AD\u30E9\u306B\u306A\u3063\u305F\u3088\uFF01",
      favoriteSpot: "\u5927\u30B5\u30FC\u30AB\u30B9\u30C6\u30F3\u30C8\u306E\u524D",
      stage: "evolved",
      chainId: "stormhorn-kid",
      traits: {
        mainColor: "\u3080\u3089\u3055\u304D",
        horns: 0,
        hornColor: "\u3042\u304B",
        ears: "\u5927\u304D\u3044",
        tail: "\u306A\u3057",
        wings: false,
        bodyShape: "\u3075\u3063\u304F\u3089",
        soundType: "flute",
        specialty: "\u5909\u8EAB",
        pattern: "stripes"
      }
    },
    {
      id: "stormhorn-kid-lastevo",
      name: "\u30B9\u30C8\u30FC\u30E0\u30DB\u30FC\u30F3\u30AD\u30C3\u30C9\u30FB\u30E9\u30B9\u30A8\u30DC",
      emoji: "\u{1F48E}",
      landId: "kirikae",
      sheetFrame: 140,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-lastevo/stormhorn-kid-lastevo.webp",
      title: "\u304B\u304C\u3084\u304F \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B",
      description: "\u30B9\u30C8\u30FC\u30E0\u30DB\u30FC\u30F3\u30AD\u30C3\u30C9\u306E \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B\u306E \u3059\u304C\u305F\u3002\u30D1\u30FC\u30AF\u3067\u3082 \u3081\u3063\u305F\u306B\u4F1A\u3048\u306A\u3044 \u3059\u3054\u3044\u30CA\u30D3\u30A2\u30F3\u3060\u3088\uFF01",
      favoriteSpot: "\u30B5\u30FC\u30AB\u30B9\u306E\u661F\u3042\u304B\u308A\u30D9\u30F3\u30C1",
      stage: "lastevo",
      chainId: "stormhorn-kid",
      traits: {
        mainColor: "\u3080\u3089\u3055\u304D",
        horns: 2,
        hornColor: "\u3042\u304B",
        ears: "\u306A\u3057",
        tail: "\u306A\u3057",
        wings: false,
        bodyShape: "\u3075\u3063\u304F\u3089",
        soundType: "flute",
        specialty: "\u3059\u3070\u3057\u3063\u3053\u3044",
        pattern: "star"
      }
    },
    {
      id: "emberwing-raven",
      name: "\u30A8\u30F3\u30D0\u30FC\u30A6\u30A3\u30F3\u30B0\u30EC\u30A4\u30F4\u30F3",
      emoji: "\u2728",
      landId: "kirikae",
      sheetFrame: 141,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako/emberwing-raven.webp",
      title: "\u3084\u3055\u3057\u3044\u68EE\u306E\u5B50",
      description: "\u304D\u308A\u304B\u3048\u30B5\u30FC\u30AB\u30B9\u3067\u306E\u3093\u3073\u308A\u66AE\u3089\u3057\u3066\u3044\u308B \u30A8\u30F3\u30D0\u30FC\u30A6\u30A3\u30F3\u30B0\u30EC\u30A4\u30F4\u30F3\u3002\u306A\u3067\u3066\u3082\u3089\u3046\u306E\u304C\u5927\u597D\u304D\uFF01",
      favoriteSpot: "\u5927\u30B5\u30FC\u30AB\u30B9\u30C6\u30F3\u30C8\u306E\u524D",
      stage: "base",
      chainId: "emberwing-raven",
      traits: {
        mainColor: "\u30D4\u30F3\u30AF",
        horns: 2,
        hornColor: "\u3057\u308D",
        ears: "\u306A\u3057",
        tail: "\u306A\u3057",
        wings: true,
        bodyShape: "\u3075\u3063\u304F\u3089",
        soundType: "drum",
        specialty: "\u3059\u3070\u3057\u3063\u3053\u3044",
        pattern: "none"
      }
    },
    {
      id: "emberwing-raven-evolved",
      name: "\u30A8\u30F3\u30D0\u30FC\u30A6\u30A3\u30F3\u30B0\u30EC\u30A4\u30F4\u30F3\u30FB\u30A8\u30DC\u30EB",
      emoji: "\u{1F48E}",
      landId: "kirikae",
      sheetFrame: 142,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-evolved/emberwing-raven-evolved.webp",
      title: "\u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F",
      description: "\u3057\u3093\u304B\u3057\u3066 \u305F\u304F\u307E\u3057\u304F\u306A\u3063\u305F \u30A8\u30F3\u30D0\u30FC\u30A6\u30A3\u30F3\u30B0\u30EC\u30A4\u30F4\u30F3\u30FB\u30A8\u30DC\u30EB\u3002\u3067\u3082 \u3084\u3055\u3057\u3055\u306F \u305D\u306E\u307E\u307E\u3002",
      favoriteSpot: "\u5927\u30B5\u30FC\u30AB\u30B9\u30C6\u30F3\u30C8\u306E\u524D",
      stage: "evolved",
      chainId: "emberwing-raven",
      traits: {
        mainColor: "\u3042\u304A",
        horns: 2,
        hornColor: "\u3042\u304B",
        ears: "\u306A\u3057",
        tail: "\u9577\u3044",
        wings: false,
        bodyShape: "\u3075\u3063\u304F\u3089",
        soundType: "bubble",
        specialty: "\u97F3",
        pattern: "star"
      }
    },
    {
      id: "emberwing-raven-lastevo",
      name: "\u30A8\u30F3\u30D0\u30FC\u30A6\u30A3\u30F3\u30B0\u30EC\u30A4\u30F4\u30F3\u30FB\u30E9\u30B9\u30A8\u30DC",
      emoji: "\u{1F340}",
      landId: "kirikae",
      sheetFrame: 143,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-lastevo/emberwing-raven-lastevo.webp",
      title: "\u304B\u304C\u3084\u304F \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B",
      description: "\u30AD\u30E9\u30AD\u30E9\u306B \u304B\u304C\u3084\u304F \u30A8\u30F3\u30D0\u30FC\u30A6\u30A3\u30F3\u30B0\u30EC\u30A4\u30F4\u30F3\u30FB\u30E9\u30B9\u30A8\u30DC\u3002\u4F1A\u3048\u305F\u3089 \u3068\u3063\u3066\u3082\u30E9\u30C3\u30AD\u30FC\uFF01",
      favoriteSpot: "\u30B5\u30FC\u30AB\u30B9\u306E\u661F\u3042\u304B\u308A\u30D9\u30F3\u30C1",
      stage: "lastevo",
      chainId: "emberwing-raven",
      traits: {
        mainColor: "\u304D\u3044\u308D",
        horns: 1,
        hornColor: "\u304D\u3044\u308D",
        ears: "\u5C0F\u3055\u3044",
        tail: "\u307E\u308B\u3044",
        wings: true,
        bodyShape: "\u3075\u3063\u304F\u3089",
        soundType: "marimba",
        specialty: "\u304A\u3064\u304B\u3044",
        pattern: "none"
      }
    },
    {
      id: "frostfang-weasel",
      name: "\u30D5\u30ED\u30B9\u30C8\u30D5\u30A1\u30F3\u30B0\u30A4\u30BF\u30C1",
      emoji: "\u{1F9CA}",
      landId: "mitsukeru",
      sheetFrame: 144,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako/frostfang-weasel.webp",
      title: "\u3084\u3055\u3057\u3044\u68EE\u306E\u5B50",
      description: "\u307F\u3064\u3051\u308B\u68EE\u3067\u306E\u3093\u3073\u308A\u66AE\u3089\u3057\u3066\u3044\u308B \u30D5\u30ED\u30B9\u30C8\u30D5\u30A1\u30F3\u30B0\u30A4\u30BF\u30C1\u3002\u306A\u3067\u3066\u3082\u3089\u3046\u306E\u304C\u5927\u597D\u304D\uFF01",
      favoriteSpot: "\u68EE\u306E\u5927\u304D\u306A\u6728\u306E\u4E0B",
      stage: "base",
      chainId: "frostfang-weasel",
      traits: {
        mainColor: "\u3042\u304B",
        horns: 0,
        hornColor: "\u3057\u308D",
        ears: "\u306A\u3057",
        tail: "\u3057\u307E\u6A21\u69D8",
        wings: false,
        bodyShape: "\u3075\u3063\u304F\u3089",
        soundType: "marimba",
        specialty: "\u97F3",
        pattern: "star"
      }
    },
    {
      id: "frostfang-weasel-evolved",
      name: "\u30D5\u30ED\u30B9\u30C8\u30D5\u30A1\u30F3\u30B0\u30A4\u30BF\u30C1\u30FB\u30A8\u30DC\u30EB",
      emoji: "\u{1F9CA}",
      landId: "mitsukeru",
      sheetFrame: 145,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-evolved/frostfang-weasel-evolved.webp",
      title: "\u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F",
      description: "\u30D5\u30ED\u30B9\u30C8\u30D5\u30A1\u30F3\u30B0\u30A4\u30BF\u30C1\u304C \u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F\u3002\u3082\u3063\u3068\u5143\u6C17\u3067\u3001\u3082\u3063\u3068\u30AD\u30E9\u30AD\u30E9\u306B\u306A\u3063\u305F\u3088\uFF01",
      favoriteSpot: "\u68EE\u306E\u5927\u304D\u306A\u6728\u306E\u4E0B",
      stage: "evolved",
      chainId: "frostfang-weasel",
      traits: {
        mainColor: "\u30D4\u30F3\u30AF",
        horns: 2,
        hornColor: "\u304D\u3044\u308D",
        ears: "\u5C0F\u3055\u3044",
        tail: "\u9577\u3044",
        wings: true,
        bodyShape: "\u3075\u3063\u304F\u3089",
        soundType: "bell",
        specialty: "\u97F3",
        pattern: "stripes"
      }
    },
    {
      id: "frostfang-weasel-lastevo",
      name: "\u30D5\u30ED\u30B9\u30C8\u30D5\u30A1\u30F3\u30B0\u30A4\u30BF\u30C1\u30FB\u30E9\u30B9\u30A8\u30DC",
      emoji: "\u{1F9CA}",
      landId: "mitsukeru",
      sheetFrame: 146,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-lastevo/frostfang-weasel-lastevo.webp",
      title: "\u304B\u304C\u3084\u304F \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B",
      description: "\u30AD\u30E9\u30AD\u30E9\u306B \u304B\u304C\u3084\u304F \u30D5\u30ED\u30B9\u30C8\u30D5\u30A1\u30F3\u30B0\u30A4\u30BF\u30C1\u30FB\u30E9\u30B9\u30A8\u30DC\u3002\u4F1A\u3048\u305F\u3089 \u3068\u3063\u3066\u3082\u30E9\u30C3\u30AD\u30FC\uFF01",
      favoriteSpot: "\u68EE\u306E\u30A2\u30B9\u30EC\u30C1\u30C3\u30AF\u306E\u305D\u3070",
      stage: "lastevo",
      chainId: "frostfang-weasel",
      traits: {
        mainColor: "\u3080\u3089\u3055\u304D",
        horns: 2,
        hornColor: "\u3057\u308D",
        ears: "\u306A\u3057",
        tail: "\u306A\u3057",
        wings: true,
        bodyShape: "\u4E38\u578B",
        soundType: "bubble",
        specialty: "\u97F3",
        pattern: "stripes"
      }
    },
    {
      id: "ironleaf-panther",
      name: "\u30A2\u30A4\u30A2\u30F3\u30EA\u30FC\u30D5\u30D1\u30F3\u30B5\u30FC",
      emoji: "\u{1F343}",
      landId: "oto",
      sheetFrame: 147,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako/ironleaf-panther.webp",
      title: "\u30AD\u30E9\u30AD\u30E9\u7B11\u9854\u306E\u306A\u304B\u307E",
      description: "\u30A2\u30A4\u30A2\u30F3\u30EA\u30FC\u30D5\u30D1\u30F3\u30B5\u30FC\u306F \u304A\u3068\u3082\u306E\u6D77\u306E\u4EBA\u6C17\u8005\u3002\u898B\u3064\u3051\u305F\u3089 \u30BF\u30C3\u30D7\u3057\u3066\u3042\u3044\u3055\u3064\u3057\u3066\u306D\u3002",
      favoriteSpot: "\u6D77\u306E\u3055\u3093\u3054\u30D9\u30F3\u30C1",
      stage: "base",
      chainId: "ironleaf-panther",
      traits: {
        mainColor: "\u3042\u304B",
        horns: 2,
        hornColor: "\u3057\u308D",
        ears: "\u5927\u304D\u3044",
        tail: "\u306A\u3057",
        wings: true,
        bodyShape: "\u3068\u304C\u308A",
        soundType: "drum",
        specialty: "\u97F3",
        pattern: "stripes"
      }
    },
    {
      id: "ironleaf-panther-evolved",
      name: "\u30A2\u30A4\u30A2\u30F3\u30EA\u30FC\u30D5\u30D1\u30F3\u30B5\u30FC\u30FB\u30A8\u30DC\u30EB",
      emoji: "\u{1F343}",
      landId: "oto",
      sheetFrame: 148,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-evolved/ironleaf-panther-evolved.webp",
      title: "\u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F",
      description: "\u30A2\u30A4\u30A2\u30F3\u30EA\u30FC\u30D5\u30D1\u30F3\u30B5\u30FC\u304C \u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F\u3002\u3082\u3063\u3068\u5143\u6C17\u3067\u3001\u3082\u3063\u3068\u30AD\u30E9\u30AD\u30E9\u306B\u306A\u3063\u305F\u3088\uFF01",
      favoriteSpot: "\u97F3\u697D\u5802\u306E\u307E\u308F\u308A",
      stage: "evolved",
      chainId: "ironleaf-panther",
      traits: {
        mainColor: "\u307F\u3069\u308A",
        horns: 2,
        hornColor: "\u3042\u304B",
        ears: "\u5927\u304D\u3044",
        tail: "\u307E\u308B\u3044",
        wings: true,
        bodyShape: "\u3068\u304C\u308A",
        soundType: "bubble",
        specialty: "\u3059\u3070\u3057\u3063\u3053\u3044",
        pattern: "star"
      }
    },
    {
      id: "ironleaf-panther-lastevo",
      name: "\u30A2\u30A4\u30A2\u30F3\u30EA\u30FC\u30D5\u30D1\u30F3\u30B5\u30FC\u30FB\u30E9\u30B9\u30A8\u30DC",
      emoji: "\u{1F343}",
      landId: "oto",
      sheetFrame: 149,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-lastevo/ironleaf-panther-lastevo.webp",
      title: "\u304B\u304C\u3084\u304F \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B",
      description: "\u30A2\u30A4\u30A2\u30F3\u30EA\u30FC\u30D5\u30D1\u30F3\u30B5\u30FC\u306E \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B\u306E \u3059\u304C\u305F\u3002\u30D1\u30FC\u30AF\u3067\u3082 \u3081\u3063\u305F\u306B\u4F1A\u3048\u306A\u3044 \u3059\u3054\u3044\u30CA\u30D3\u30A2\u30F3\u3060\u3088\uFF01",
      favoriteSpot: "\u97F3\u697D\u5802\u306E\u307E\u308F\u308A",
      stage: "lastevo",
      chainId: "ironleaf-panther",
      traits: {
        mainColor: "\u304D\u3044\u308D",
        horns: 2,
        hornColor: "\u3057\u308D",
        ears: "\u5C0F\u3055\u3044",
        tail: "\u307E\u308B\u3044",
        wings: true,
        bodyShape: "\u4E38\u578B",
        soundType: "flute",
        specialty: "\u304B\u304F\u308C\u3093\u307C",
        pattern: "star"
      }
    },
    {
      id: "prism-tail-drake",
      name: "\u30D7\u30EA\u30BA\u30E0\u30C6\u30A4\u30EB\u30C9\u30EC\u30A4\u30AF",
      emoji: "\u{1F337}",
      landId: "hirameki",
      sheetFrame: 150,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako/prism-tail-drake.webp",
      title: "\u307B\u306E\u307C\u306E\u30DE\u30A4\u30DA\u30FC\u30B9",
      description: "\u30D7\u30EA\u30BA\u30E0\u30C6\u30A4\u30EB\u30C9\u30EC\u30A4\u30AF\u306F \u3072\u3089\u3081\u304D\u5DE5\u623F\u306E\u4EBA\u6C17\u8005\u3002\u898B\u3064\u3051\u305F\u3089 \u30BF\u30C3\u30D7\u3057\u3066\u3042\u3044\u3055\u3064\u3057\u3066\u306D\u3002",
      favoriteSpot: "\u5DE5\u623F\u306E\u30D9\u30E9\u30F3\u30C0",
      stage: "base",
      chainId: "prism-tail-drake",
      traits: {
        mainColor: "\u3042\u304B",
        horns: 0,
        hornColor: "\u3042\u304B",
        ears: "\u5927\u304D\u3044",
        tail: "\u306A\u3057",
        wings: true,
        bodyShape: "\u4E38\u578B",
        soundType: "drum",
        specialty: "\u304A\u3064\u304B\u3044",
        pattern: "star"
      }
    },
    {
      id: "prism-tail-drake-evolved",
      name: "\u30D7\u30EA\u30BA\u30E0\u30C6\u30A4\u30EB\u30C9\u30EC\u30A4\u30AF\u30FB\u30A8\u30DC\u30EB",
      emoji: "\u{1F31F}",
      landId: "hirameki",
      sheetFrame: 151,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-evolved/prism-tail-drake-evolved.webp",
      title: "\u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F",
      description: "\u30D7\u30EA\u30BA\u30E0\u30C6\u30A4\u30EB\u30C9\u30EC\u30A4\u30AF\u304C \u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F\u3002\u3082\u3063\u3068\u5143\u6C17\u3067\u3001\u3082\u3063\u3068\u30AD\u30E9\u30AD\u30E9\u306B\u306A\u3063\u305F\u3088\uFF01",
      favoriteSpot: "\u5DE5\u623F\u306E\u6B6F\u8ECA\u30BF\u30EF\u30FC\u306E\u4E0B",
      stage: "evolved",
      chainId: "prism-tail-drake",
      traits: {
        mainColor: "\u3042\u304B",
        horns: 0,
        hornColor: "\u304D\u3044\u308D",
        ears: "\u306A\u3057",
        tail: "\u307E\u308B\u3044",
        wings: true,
        bodyShape: "\u3075\u3063\u304F\u3089",
        soundType: "marimba",
        specialty: "\u97F3",
        pattern: "spots"
      }
    },
    {
      id: "prism-tail-drake-lastevo",
      name: "\u30D7\u30EA\u30BA\u30E0\u30C6\u30A4\u30EB\u30C9\u30EC\u30A4\u30AF\u30FB\u30E9\u30B9\u30A8\u30DC",
      emoji: "\u{1F52E}",
      landId: "hirameki",
      sheetFrame: 152,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-lastevo/prism-tail-drake-lastevo.webp",
      title: "\u304B\u304C\u3084\u304F \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B",
      description: "\u30D7\u30EA\u30BA\u30E0\u30C6\u30A4\u30EB\u30C9\u30EC\u30A4\u30AF\u306E \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B\u306E \u3059\u304C\u305F\u3002\u30D1\u30FC\u30AF\u3067\u3082 \u3081\u3063\u305F\u306B\u4F1A\u3048\u306A\u3044 \u3059\u3054\u3044\u30CA\u30D3\u30A2\u30F3\u3060\u3088\uFF01",
      favoriteSpot: "\u5DE5\u623F\u306E\u30D9\u30E9\u30F3\u30C0",
      stage: "lastevo",
      chainId: "prism-tail-drake",
      traits: {
        mainColor: "\u3080\u3089\u3055\u304D",
        horns: 2,
        hornColor: "\u3042\u304B",
        ears: "\u5927\u304D\u3044",
        tail: "\u3057\u307E\u6A21\u69D8",
        wings: true,
        bodyShape: "\u4E38\u578B",
        soundType: "flute",
        specialty: "\u97F3",
        pattern: "stripes"
      }
    },
    {
      id: "thunderclaw-ram",
      name: "\u30B5\u30F3\u30C0\u30FC\u30AF\u30ED\u30FC\u30E9\u30E0",
      emoji: "\u2600\uFE0F",
      landId: "mitsukeru",
      sheetFrame: 153,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako/thunderclaw-ram.webp",
      title: "\u5143\u6C17\u3044\u3063\u3071\u3044\u306E\u306A\u304B\u307E",
      description: "\u30B5\u30F3\u30C0\u30FC\u30AF\u30ED\u30FC\u30E9\u30E0\u306F \u307F\u3064\u3051\u308B\u68EE\u3067\u51FA\u4F1A\u3048\u308B\u30CA\u30D3\u30A2\u30F3\u3002\u3044\u3063\u3057\u3087\u306B\u904A\u3076\u3068 \u3068\u3063\u3066\u3082\u3088\u308D\u3053\u3076\u3088\u3002",
      favoriteSpot: "\u307F\u3064\u3051\u308B\u68EE\u306E\u3072\u306A\u305F",
      stage: "base",
      chainId: "thunderclaw-ram",
      traits: {
        mainColor: "\u307F\u3069\u308A",
        horns: 1,
        hornColor: "\u304D\u3044\u308D",
        ears: "\u5C0F\u3055\u3044",
        tail: "\u9577\u3044",
        wings: false,
        bodyShape: "\u4E38\u578B",
        soundType: "bell",
        specialty: "\u5909\u8EAB",
        pattern: "spots"
      }
    },
    {
      id: "thunderclaw-ram-evolved",
      name: "\u30B5\u30F3\u30C0\u30FC\u30AF\u30ED\u30FC\u30E9\u30E0\u30FB\u30A8\u30DC\u30EB",
      emoji: "\u2600\uFE0F",
      landId: "mitsukeru",
      sheetFrame: 154,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-evolved/thunderclaw-ram-evolved.webp",
      title: "\u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F",
      description: "\u30B5\u30F3\u30C0\u30FC\u30AF\u30ED\u30FC\u30E9\u30E0\u304C \u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F\u3002\u3082\u3063\u3068\u5143\u6C17\u3067\u3001\u3082\u3063\u3068\u30AD\u30E9\u30AD\u30E9\u306B\u306A\u3063\u305F\u3088\uFF01",
      favoriteSpot: "\u307F\u3064\u3051\u308B\u68EE\u306E\u3072\u306A\u305F",
      stage: "evolved",
      chainId: "thunderclaw-ram",
      traits: {
        mainColor: "\u30D4\u30F3\u30AF",
        horns: 2,
        hornColor: "\u3057\u308D",
        ears: "\u306A\u3057",
        tail: "\u307E\u308B\u3044",
        wings: true,
        bodyShape: "\u3068\u304C\u308A",
        soundType: "marimba",
        specialty: "\u304A\u3064\u304B\u3044",
        pattern: "stripes"
      }
    },
    {
      id: "thunderclaw-ram-lastevo",
      name: "\u30B5\u30F3\u30C0\u30FC\u30AF\u30ED\u30FC\u30E9\u30E0\u30FB\u30E9\u30B9\u30A8\u30DC",
      emoji: "\u2600\uFE0F",
      landId: "mitsukeru",
      sheetFrame: 155,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-lastevo/thunderclaw-ram-lastevo.webp",
      title: "\u304B\u304C\u3084\u304F \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B",
      description: "\u30B5\u30F3\u30C0\u30FC\u30AF\u30ED\u30FC\u30E9\u30E0\u306E \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B\u306E \u3059\u304C\u305F\u3002\u30D1\u30FC\u30AF\u3067\u3082 \u3081\u3063\u305F\u306B\u4F1A\u3048\u306A\u3044 \u3059\u3054\u3044\u30CA\u30D3\u30A2\u30F3\u3060\u3088\uFF01",
      favoriteSpot: "\u68EE\u306E\u30A2\u30B9\u30EC\u30C1\u30C3\u30AF\u306E\u305D\u3070",
      stage: "lastevo",
      chainId: "thunderclaw-ram",
      traits: {
        mainColor: "\u307F\u3069\u308A",
        horns: 2,
        hornColor: "\u304D\u3044\u308D",
        ears: "\u306A\u3057",
        tail: "\u307E\u308B\u3044",
        wings: false,
        bodyShape: "\u3075\u3063\u304F\u3089",
        soundType: "flute",
        specialty: "\u97F3",
        pattern: "star"
      }
    },
    {
      id: "duskblade-fox",
      name: "\u30C0\u30B9\u30AF\u30D6\u30EC\u30FC\u30C9\u30D5\u30A9\u30C3\u30AF\u30B9",
      emoji: "\u{1F340}",
      landId: "oboeru",
      sheetFrame: 156,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako/duskblade-fox.webp",
      title: "\u30D1\u30FC\u30AF\u306E\u65B0\u3057\u3044\u3068\u3082\u3060\u3061",
      description: "\u30C0\u30B9\u30AF\u30D6\u30EC\u30FC\u30C9\u30D5\u30A9\u30C3\u30AF\u30B9\u306F \u304A\u307C\u3048\u308B\u907A\u8DE1\u3067\u51FA\u4F1A\u3048\u308B\u30CA\u30D3\u30A2\u30F3\u3002\u3044\u3063\u3057\u3087\u306B\u904A\u3076\u3068 \u3068\u3063\u3066\u3082\u3088\u308D\u3053\u3076\u3088\u3002",
      favoriteSpot: "\u304A\u307C\u3048\u308B\u907A\u8DE1\u306E\u77F3\u6BB5",
      stage: "base",
      chainId: "duskblade-fox",
      traits: {
        mainColor: "\u30D4\u30F3\u30AF",
        horns: 0,
        hornColor: "\u304D\u3044\u308D",
        ears: "\u5C0F\u3055\u3044",
        tail: "\u307E\u308B\u3044",
        wings: true,
        bodyShape: "\u3068\u304C\u308A",
        soundType: "flute",
        specialty: "\u3059\u3070\u3057\u3063\u3053\u3044",
        pattern: "spots"
      }
    },
    {
      id: "duskblade-fox-evolved",
      name: "\u30C0\u30B9\u30AF\u30D6\u30EC\u30FC\u30C9\u30D5\u30A9\u30C3\u30AF\u30B9\u30FB\u30A8\u30DC\u30EB",
      emoji: "\u{1F43E}",
      landId: "oboeru",
      sheetFrame: 157,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-evolved/duskblade-fox-evolved.webp",
      title: "\u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F",
      description: "\u30C0\u30B9\u30AF\u30D6\u30EC\u30FC\u30C9\u30D5\u30A9\u30C3\u30AF\u30B9\u304C \u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F\u3002\u3082\u3063\u3068\u5143\u6C17\u3067\u3001\u3082\u3063\u3068\u30AD\u30E9\u30AD\u30E9\u306B\u306A\u3063\u305F\u3088\uFF01",
      favoriteSpot: "\u907A\u8DE1\u306E\u5854\u306E\u307E\u308F\u308A",
      stage: "evolved",
      chainId: "duskblade-fox",
      traits: {
        mainColor: "\u3042\u304A",
        horns: 1,
        hornColor: "\u3057\u308D",
        ears: "\u306A\u3057",
        tail: "\u3057\u307E\u6A21\u69D8",
        wings: true,
        bodyShape: "\u4E38\u578B",
        soundType: "bubble",
        specialty: "\u5909\u8EAB",
        pattern: "stripes"
      }
    },
    {
      id: "duskblade-fox-lastevo",
      name: "\u30C0\u30B9\u30AF\u30D6\u30EC\u30FC\u30C9\u30D5\u30A9\u30C3\u30AF\u30B9\u30FB\u30E9\u30B9\u30A8\u30DC",
      emoji: "\u{1F337}",
      landId: "oboeru",
      sheetFrame: 158,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-lastevo/duskblade-fox-lastevo.webp",
      title: "\u304B\u304C\u3084\u304F \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B",
      description: "\u30AD\u30E9\u30AD\u30E9\u306B \u304B\u304C\u3084\u304F \u30C0\u30B9\u30AF\u30D6\u30EC\u30FC\u30C9\u30D5\u30A9\u30C3\u30AF\u30B9\u30FB\u30E9\u30B9\u30A8\u30DC\u3002\u4F1A\u3048\u305F\u3089 \u3068\u3063\u3066\u3082\u30E9\u30C3\u30AD\u30FC\uFF01",
      favoriteSpot: "\u907A\u8DE1\u306E\u5E83\u5834",
      stage: "lastevo",
      chainId: "duskblade-fox",
      traits: {
        mainColor: "\u30D4\u30F3\u30AF",
        horns: 0,
        hornColor: "\u3057\u308D",
        ears: "\u5927\u304D\u3044",
        tail: "\u307E\u308B\u3044",
        wings: true,
        bodyShape: "\u4E38\u578B",
        soundType: "drum",
        specialty: "\u3059\u3070\u3057\u3063\u3053\u3044",
        pattern: "spots"
      }
    },
    {
      id: "glacier-crest-hawk",
      name: "\u30B0\u30EC\u30A4\u30B7\u30E3\u30FC\u30AF\u30EC\u30B9\u30C8\u30DB\u30FC\u30AF",
      emoji: "\u{1F337}",
      landId: "hirameki",
      sheetFrame: 159,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako/glacier-crest-hawk.webp",
      title: "\u3084\u3055\u3057\u3044\u68EE\u306E\u5B50",
      description: "\u3072\u3089\u3081\u304D\u5DE5\u623F\u3067\u306E\u3093\u3073\u308A\u66AE\u3089\u3057\u3066\u3044\u308B \u30B0\u30EC\u30A4\u30B7\u30E3\u30FC\u30AF\u30EC\u30B9\u30C8\u30DB\u30FC\u30AF\u3002\u306A\u3067\u3066\u3082\u3089\u3046\u306E\u304C\u5927\u597D\u304D\uFF01",
      favoriteSpot: "\u5DE5\u623F\u306E\u6B6F\u8ECA\u30BF\u30EF\u30FC\u306E\u4E0B",
      stage: "base",
      chainId: "glacier-crest-hawk",
      traits: {
        mainColor: "\u3080\u3089\u3055\u304D",
        horns: 1,
        hornColor: "\u304D\u3044\u308D",
        ears: "\u5927\u304D\u3044",
        tail: "\u3057\u307E\u6A21\u69D8",
        wings: false,
        bodyShape: "\u4E38\u578B",
        soundType: "bell",
        specialty: "\u304A\u3064\u304B\u3044",
        pattern: "spots"
      }
    },
    {
      id: "glacier-crest-hawk-evolved",
      name: "\u30B0\u30EC\u30A4\u30B7\u30E3\u30FC\u30AF\u30EC\u30B9\u30C8\u30DB\u30FC\u30AF\u30FB\u30A8\u30DC\u30EB",
      emoji: "\u{1F43E}",
      landId: "hirameki",
      sheetFrame: 160,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-evolved/glacier-crest-hawk-evolved.webp",
      title: "\u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F",
      description: "\u3057\u3093\u304B\u3057\u3066 \u305F\u304F\u307E\u3057\u304F\u306A\u3063\u305F \u30B0\u30EC\u30A4\u30B7\u30E3\u30FC\u30AF\u30EC\u30B9\u30C8\u30DB\u30FC\u30AF\u30FB\u30A8\u30DC\u30EB\u3002\u3067\u3082 \u3084\u3055\u3057\u3055\u306F \u305D\u306E\u307E\u307E\u3002",
      favoriteSpot: "\u3072\u3089\u3081\u304D\u5DE5\u623F\u306E\u307E\u3048",
      stage: "evolved",
      chainId: "glacier-crest-hawk",
      traits: {
        mainColor: "\u30D4\u30F3\u30AF",
        horns: 0,
        hornColor: "\u304D\u3044\u308D",
        ears: "\u5927\u304D\u3044",
        tail: "\u9577\u3044",
        wings: true,
        bodyShape: "\u3075\u3063\u304F\u3089",
        soundType: "bubble",
        specialty: "\u304A\u3064\u304B\u3044",
        pattern: "none"
      }
    },
    {
      id: "glacier-crest-hawk-lastevo",
      name: "\u30B0\u30EC\u30A4\u30B7\u30E3\u30FC\u30AF\u30EC\u30B9\u30C8\u30DB\u30FC\u30AF\u30FB\u30E9\u30B9\u30A8\u30DC",
      emoji: "\u2728",
      landId: "hirameki",
      sheetFrame: 161,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-lastevo/glacier-crest-hawk-lastevo.webp",
      title: "\u304B\u304C\u3084\u304F \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B",
      description: "\u30B0\u30EC\u30A4\u30B7\u30E3\u30FC\u30AF\u30EC\u30B9\u30C8\u30DB\u30FC\u30AF\u306E \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B\u306E \u3059\u304C\u305F\u3002\u30D1\u30FC\u30AF\u3067\u3082 \u3081\u3063\u305F\u306B\u4F1A\u3048\u306A\u3044 \u3059\u3054\u3044\u30CA\u30D3\u30A2\u30F3\u3060\u3088\uFF01",
      favoriteSpot: "\u5DE5\u623F\u306E\u30D9\u30E9\u30F3\u30C0",
      stage: "lastevo",
      chainId: "glacier-crest-hawk",
      traits: {
        mainColor: "\u30D4\u30F3\u30AF",
        horns: 0,
        hornColor: "\u3057\u308D",
        ears: "\u5C0F\u3055\u3044",
        tail: "\u306A\u3057",
        wings: true,
        bodyShape: "\u3068\u304C\u308A",
        soundType: "chirp",
        specialty: "\u5909\u8EAB",
        pattern: "none"
      }
    },
    {
      id: "skyfin-shark",
      name: "\u30B9\u30AB\u30A4\u30D5\u30A3\u30F3\u30B7\u30E3\u30FC\u30AF",
      emoji: "\u{1F388}",
      landId: "kirikae",
      sheetFrame: 162,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako/skyfin-shark.webp",
      title: "\u3084\u3055\u3057\u3044\u68EE\u306E\u5B50",
      description: "\u304D\u308A\u304B\u3048\u30B5\u30FC\u30AB\u30B9\u3067\u306E\u3093\u3073\u308A\u66AE\u3089\u3057\u3066\u3044\u308B \u30B9\u30AB\u30A4\u30D5\u30A3\u30F3\u30B7\u30E3\u30FC\u30AF\u3002\u306A\u3067\u3066\u3082\u3089\u3046\u306E\u304C\u5927\u597D\u304D\uFF01",
      favoriteSpot: "\u5927\u30B5\u30FC\u30AB\u30B9\u30C6\u30F3\u30C8\u306E\u524D",
      stage: "base",
      chainId: "skyfin-shark",
      traits: {
        mainColor: "\u304D\u3044\u308D",
        horns: 2,
        hornColor: "\u3042\u304B",
        ears: "\u5927\u304D\u3044",
        tail: "\u3057\u307E\u6A21\u69D8",
        wings: false,
        bodyShape: "\u4E38\u578B",
        soundType: "marimba",
        specialty: "\u304A\u3064\u304B\u3044",
        pattern: "spots"
      }
    },
    {
      id: "skyfin-shark-evolved",
      name: "\u30B9\u30AB\u30A4\u30D5\u30A3\u30F3\u30B7\u30E3\u30FC\u30AF\u30FB\u30A8\u30DC\u30EB",
      emoji: "\u{1F52E}",
      landId: "kirikae",
      sheetFrame: 163,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-evolved/skyfin-shark-evolved.webp",
      title: "\u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F",
      description: "\u3057\u3093\u304B\u3057\u3066 \u305F\u304F\u307E\u3057\u304F\u306A\u3063\u305F \u30B9\u30AB\u30A4\u30D5\u30A3\u30F3\u30B7\u30E3\u30FC\u30AF\u30FB\u30A8\u30DC\u30EB\u3002\u3067\u3082 \u3084\u3055\u3057\u3055\u306F \u305D\u306E\u307E\u307E\u3002",
      favoriteSpot: "\u5927\u30B5\u30FC\u30AB\u30B9\u30C6\u30F3\u30C8\u306E\u524D",
      stage: "evolved",
      chainId: "skyfin-shark",
      traits: {
        mainColor: "\u3080\u3089\u3055\u304D",
        horns: 2,
        hornColor: "\u304D\u3044\u308D",
        ears: "\u5927\u304D\u3044",
        tail: "\u9577\u3044",
        wings: true,
        bodyShape: "\u4E38\u578B",
        soundType: "flute",
        specialty: "\u5909\u8EAB",
        pattern: "none"
      }
    },
    {
      id: "skyfin-shark-lastevo",
      name: "\u30B9\u30AB\u30A4\u30D5\u30A3\u30F3\u30B7\u30E3\u30FC\u30AF\u30FB\u30E9\u30B9\u30A8\u30DC",
      emoji: "\u{1F43E}",
      landId: "kirikae",
      sheetFrame: 164,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-lastevo/skyfin-shark-lastevo.webp",
      title: "\u304B\u304C\u3084\u304F \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B",
      description: "\u30AD\u30E9\u30AD\u30E9\u306B \u304B\u304C\u3084\u304F \u30B9\u30AB\u30A4\u30D5\u30A3\u30F3\u30B7\u30E3\u30FC\u30AF\u30FB\u30E9\u30B9\u30A8\u30DC\u3002\u4F1A\u3048\u305F\u3089 \u3068\u3063\u3066\u3082\u30E9\u30C3\u30AD\u30FC\uFF01",
      favoriteSpot: "\u304D\u308A\u304B\u3048\u30B5\u30FC\u30AB\u30B9\u306E\u829D\u751F",
      stage: "lastevo",
      chainId: "skyfin-shark",
      traits: {
        mainColor: "\u3042\u304A",
        horns: 0,
        hornColor: "\u3042\u304B",
        ears: "\u5927\u304D\u3044",
        tail: "\u3057\u307E\u6A21\u69D8",
        wings: false,
        bodyShape: "\u3075\u3063\u304F\u3089",
        soundType: "flute",
        specialty: "\u3059\u3070\u3057\u3063\u3053\u3044",
        pattern: "spots"
      }
    },
    {
      id: "aurora-shell-lizard",
      name: "\u30AA\u30FC\u30ED\u30E9\u30B7\u30A7\u30EB\u30EA\u30B6\u30FC\u30C9",
      emoji: "\u{1F308}",
      landId: "oboeru",
      sheetFrame: 165,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako/aurora-shell-lizard.webp",
      title: "\u307F\u3093\u306A\u306E\u4EBA\u6C17\u8005",
      description: "\u304A\u307C\u3048\u308B\u907A\u8DE1\u3067\u306E\u3093\u3073\u308A\u66AE\u3089\u3057\u3066\u3044\u308B \u30AA\u30FC\u30ED\u30E9\u30B7\u30A7\u30EB\u30EA\u30B6\u30FC\u30C9\u3002\u306A\u3067\u3066\u3082\u3089\u3046\u306E\u304C\u5927\u597D\u304D\uFF01",
      favoriteSpot: "\u907A\u8DE1\u306E\u5854\u306E\u307E\u308F\u308A",
      stage: "base",
      chainId: "aurora-shell-lizard",
      traits: {
        mainColor: "\u304D\u3044\u308D",
        horns: 1,
        hornColor: "\u3042\u304B",
        ears: "\u5927\u304D\u3044",
        tail: "\u3057\u307E\u6A21\u69D8",
        wings: true,
        bodyShape: "\u3075\u3063\u304F\u3089",
        soundType: "chirp",
        specialty: "\u304A\u3064\u304B\u3044",
        pattern: "stripes"
      }
    },
    {
      id: "aurora-shell-lizard-evolved",
      name: "\u30AA\u30FC\u30ED\u30E9\u30B7\u30A7\u30EB\u30EA\u30B6\u30FC\u30C9\u30FB\u30A8\u30DC\u30EB",
      emoji: "\u{1F308}",
      landId: "oboeru",
      sheetFrame: 166,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-evolved/aurora-shell-lizard-evolved.webp",
      title: "\u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F",
      description: "\u30AA\u30FC\u30ED\u30E9\u30B7\u30A7\u30EB\u30EA\u30B6\u30FC\u30C9\u304C \u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F\u3002\u3082\u3063\u3068\u5143\u6C17\u3067\u3001\u3082\u3063\u3068\u30AD\u30E9\u30AD\u30E9\u306B\u306A\u3063\u305F\u3088\uFF01",
      favoriteSpot: "\u907A\u8DE1\u306E\u5854\u306E\u307E\u308F\u308A",
      stage: "evolved",
      chainId: "aurora-shell-lizard",
      traits: {
        mainColor: "\u3042\u304B",
        horns: 2,
        hornColor: "\u3057\u308D",
        ears: "\u306A\u3057",
        tail: "\u306A\u3057",
        wings: true,
        bodyShape: "\u3075\u3063\u304F\u3089",
        soundType: "harp",
        specialty: "\u97F3",
        pattern: "stripes"
      }
    },
    {
      id: "aurora-shell-lizard-lastevo",
      name: "\u30AA\u30FC\u30ED\u30E9\u30B7\u30A7\u30EB\u30EA\u30B6\u30FC\u30C9\u30FB\u30E9\u30B9\u30A8\u30DC",
      emoji: "\u{1F308}",
      landId: "oboeru",
      sheetFrame: 167,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-lastevo/aurora-shell-lizard-lastevo.webp",
      title: "\u304B\u304C\u3084\u304F \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B",
      description: "\u30AD\u30E9\u30AD\u30E9\u306B \u304B\u304C\u3084\u304F \u30AA\u30FC\u30ED\u30E9\u30B7\u30A7\u30EB\u30EA\u30B6\u30FC\u30C9\u30FB\u30E9\u30B9\u30A8\u30DC\u3002\u4F1A\u3048\u305F\u3089 \u3068\u3063\u3066\u3082\u30E9\u30C3\u30AD\u30FC\uFF01",
      favoriteSpot: "\u304A\u307C\u3048\u308B\u907A\u8DE1\u306E\u77F3\u6BB5",
      stage: "lastevo",
      chainId: "aurora-shell-lizard",
      traits: {
        mainColor: "\u307F\u3069\u308A",
        horns: 1,
        hornColor: "\u304D\u3044\u308D",
        ears: "\u5C0F\u3055\u3044",
        tail: "\u3057\u307E\u6A21\u69D8",
        wings: false,
        bodyShape: "\u4E38\u578B",
        soundType: "marimba",
        specialty: "\u304A\u3064\u304B\u3044",
        pattern: "star"
      }
    },
    {
      id: "whispering-mask-imp",
      name: "\u3055\u3055\u3084\u304D\u30DE\u30B9\u30AF\u30A4\u30F3\u30D7",
      emoji: "\u{1F31F}",
      landId: "kirikae",
      sheetFrame: 168,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako/whispering-mask-imp.webp",
      title: "\u3084\u3055\u3057\u3044\u68EE\u306E\u5B50",
      description: "\u304D\u308A\u304B\u3048\u30B5\u30FC\u30AB\u30B9\u3067\u306E\u3093\u3073\u308A\u66AE\u3089\u3057\u3066\u3044\u308B \u3055\u3055\u3084\u304D\u30DE\u30B9\u30AF\u30A4\u30F3\u30D7\u3002\u306A\u3067\u3066\u3082\u3089\u3046\u306E\u304C\u5927\u597D\u304D\uFF01",
      favoriteSpot: "\u5927\u30B5\u30FC\u30AB\u30B9\u30C6\u30F3\u30C8\u306E\u524D",
      stage: "base",
      chainId: "whispering-mask-imp",
      traits: {
        mainColor: "\u3080\u3089\u3055\u304D",
        horns: 0,
        hornColor: "\u3057\u308D",
        ears: "\u5C0F\u3055\u3044",
        tail: "\u9577\u3044",
        wings: false,
        bodyShape: "\u3075\u3063\u304F\u3089",
        soundType: "bubble",
        specialty: "\u97F3",
        pattern: "stripes"
      }
    },
    {
      id: "whispering-mask-imp-evolved",
      name: "\u3055\u3055\u3084\u304D\u30DE\u30B9\u30AF\u30A4\u30F3\u30D7\u30FB\u30A8\u30DC\u30EB",
      emoji: "\u{1F48E}",
      landId: "kirikae",
      sheetFrame: 169,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-evolved/whispering-mask-imp-evolved.webp",
      title: "\u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F",
      description: "\u3055\u3055\u3084\u304D\u30DE\u30B9\u30AF\u30A4\u30F3\u30D7\u304C \u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F\u3002\u3082\u3063\u3068\u5143\u6C17\u3067\u3001\u3082\u3063\u3068\u30AD\u30E9\u30AD\u30E9\u306B\u306A\u3063\u305F\u3088\uFF01",
      favoriteSpot: "\u5927\u30B5\u30FC\u30AB\u30B9\u30C6\u30F3\u30C8\u306E\u524D",
      stage: "evolved",
      chainId: "whispering-mask-imp",
      traits: {
        mainColor: "\u307F\u3069\u308A",
        horns: 0,
        hornColor: "\u3057\u308D",
        ears: "\u5927\u304D\u3044",
        tail: "\u307E\u308B\u3044",
        wings: true,
        bodyShape: "\u3075\u3063\u304F\u3089",
        soundType: "marimba",
        specialty: "\u304A\u3064\u304B\u3044",
        pattern: "none"
      }
    },
    {
      id: "whispering-mask-imp-lastevo",
      name: "\u3055\u3055\u3084\u304D\u30DE\u30B9\u30AF\u30A4\u30F3\u30D7\u30FB\u30E9\u30B9\u30A8\u30DC",
      emoji: "\u{1F43E}",
      landId: "kirikae",
      sheetFrame: 170,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-lastevo/whispering-mask-imp-lastevo.webp",
      title: "\u304B\u304C\u3084\u304F \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B",
      description: "\u3055\u3055\u3084\u304D\u30DE\u30B9\u30AF\u30A4\u30F3\u30D7\u306E \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B\u306E \u3059\u304C\u305F\u3002\u30D1\u30FC\u30AF\u3067\u3082 \u3081\u3063\u305F\u306B\u4F1A\u3048\u306A\u3044 \u3059\u3054\u3044\u30CA\u30D3\u30A2\u30F3\u3060\u3088\uFF01",
      favoriteSpot: "\u30B5\u30FC\u30AB\u30B9\u306E\u661F\u3042\u304B\u308A\u30D9\u30F3\u30C1",
      stage: "lastevo",
      chainId: "whispering-mask-imp",
      traits: {
        mainColor: "\u3042\u304B",
        horns: 0,
        hornColor: "\u3042\u304B",
        ears: "\u5927\u304D\u3044",
        tail: "\u9577\u3044",
        wings: true,
        bodyShape: "\u3068\u304C\u308A",
        soundType: "bell",
        specialty: "\u97F3",
        pattern: "spots"
      }
    },
    {
      id: "lantern-eye-moth",
      name: "\u30E9\u30F3\u30BF\u30F3\u30A2\u30A4\u30E2\u30B9",
      emoji: "\u{1F52E}",
      landId: "hirameki",
      sheetFrame: 171,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako/lantern-eye-moth.webp",
      title: "\u307B\u306E\u307C\u306E\u30DE\u30A4\u30DA\u30FC\u30B9",
      description: "\u30E9\u30F3\u30BF\u30F3\u30A2\u30A4\u30E2\u30B9\u306F \u3072\u3089\u3081\u304D\u5DE5\u623F\u306E\u4EBA\u6C17\u8005\u3002\u898B\u3064\u3051\u305F\u3089 \u30BF\u30C3\u30D7\u3057\u3066\u3042\u3044\u3055\u3064\u3057\u3066\u306D\u3002",
      favoriteSpot: "\u5DE5\u623F\u306E\u30D9\u30E9\u30F3\u30C0",
      stage: "base",
      chainId: "lantern-eye-moth",
      traits: {
        mainColor: "\u3042\u304B",
        horns: 2,
        hornColor: "\u304D\u3044\u308D",
        ears: "\u5C0F\u3055\u3044",
        tail: "\u9577\u3044",
        wings: true,
        bodyShape: "\u3075\u3063\u304F\u3089",
        soundType: "bubble",
        specialty: "\u3059\u3070\u3057\u3063\u3053\u3044",
        pattern: "spots"
      }
    },
    {
      id: "lantern-eye-moth-evolved",
      name: "\u30E9\u30F3\u30BF\u30F3\u30A2\u30A4\u30E2\u30B9\u30FB\u30A8\u30DC\u30EB",
      emoji: "\u{1F388}",
      landId: "hirameki",
      sheetFrame: 172,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-evolved/lantern-eye-moth-evolved.webp",
      title: "\u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F",
      description: "\u3057\u3093\u304B\u3057\u3066 \u305F\u304F\u307E\u3057\u304F\u306A\u3063\u305F \u30E9\u30F3\u30BF\u30F3\u30A2\u30A4\u30E2\u30B9\u30FB\u30A8\u30DC\u30EB\u3002\u3067\u3082 \u3084\u3055\u3057\u3055\u306F \u305D\u306E\u307E\u307E\u3002",
      favoriteSpot: "\u3072\u3089\u3081\u304D\u5DE5\u623F\u306E\u307E\u3048",
      stage: "evolved",
      chainId: "lantern-eye-moth",
      traits: {
        mainColor: "\u307F\u3069\u308A",
        horns: 1,
        hornColor: "\u304D\u3044\u308D",
        ears: "\u5927\u304D\u3044",
        tail: "\u306A\u3057",
        wings: true,
        bodyShape: "\u3068\u304C\u308A",
        soundType: "drum",
        specialty: "\u3059\u3070\u3057\u3063\u3053\u3044",
        pattern: "star"
      }
    },
    {
      id: "lantern-eye-moth-lastevo",
      name: "\u30E9\u30F3\u30BF\u30F3\u30A2\u30A4\u30E2\u30B9\u30FB\u30E9\u30B9\u30A8\u30DC",
      emoji: "\u2728",
      landId: "hirameki",
      sheetFrame: 173,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-lastevo/lantern-eye-moth-lastevo.webp",
      title: "\u304B\u304C\u3084\u304F \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B",
      description: "\u30E9\u30F3\u30BF\u30F3\u30A2\u30A4\u30E2\u30B9\u306E \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B\u306E \u3059\u304C\u305F\u3002\u30D1\u30FC\u30AF\u3067\u3082 \u3081\u3063\u305F\u306B\u4F1A\u3048\u306A\u3044 \u3059\u3054\u3044\u30CA\u30D3\u30A2\u30F3\u3060\u3088\uFF01",
      favoriteSpot: "\u5DE5\u623F\u306E\u30D9\u30E9\u30F3\u30C0",
      stage: "lastevo",
      chainId: "lantern-eye-moth",
      traits: {
        mainColor: "\u304D\u3044\u308D",
        horns: 1,
        hornColor: "\u3057\u308D",
        ears: "\u306A\u3057",
        tail: "\u306A\u3057",
        wings: true,
        bodyShape: "\u3068\u304C\u308A",
        soundType: "bell",
        specialty: "\u97F3",
        pattern: "none"
      }
    },
    {
      id: "hollow-hat-scarecrow",
      name: "\u30DB\u30ED\u30A6\u30CF\u30C3\u30C8\u304B\u304B\u3057",
      emoji: "\u2728",
      landId: "oboeru",
      sheetFrame: 174,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako/hollow-hat-scarecrow.webp",
      title: "\u307B\u306E\u307C\u306E\u30DE\u30A4\u30DA\u30FC\u30B9",
      description: "\u30DB\u30ED\u30A6\u30CF\u30C3\u30C8\u304B\u304B\u3057\u306F \u304A\u307C\u3048\u308B\u907A\u8DE1\u306E\u4EBA\u6C17\u8005\u3002\u898B\u3064\u3051\u305F\u3089 \u30BF\u30C3\u30D7\u3057\u3066\u3042\u3044\u3055\u3064\u3057\u3066\u306D\u3002",
      favoriteSpot: "\u907A\u8DE1\u306E\u5E83\u5834",
      stage: "base",
      chainId: "hollow-hat-scarecrow",
      traits: {
        mainColor: "\u3042\u304A",
        horns: 1,
        hornColor: "\u304D\u3044\u308D",
        ears: "\u5C0F\u3055\u3044",
        tail: "\u3057\u307E\u6A21\u69D8",
        wings: true,
        bodyShape: "\u3068\u304C\u308A",
        soundType: "marimba",
        specialty: "\u3059\u3070\u3057\u3063\u3053\u3044",
        pattern: "star"
      }
    },
    {
      id: "hollow-hat-scarecrow-evolved",
      name: "\u30DB\u30ED\u30A6\u30CF\u30C3\u30C8\u304B\u304B\u3057\u30FB\u30A8\u30DC\u30EB",
      emoji: "\u{1F340}",
      landId: "oboeru",
      sheetFrame: 175,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-evolved/hollow-hat-scarecrow-evolved.webp",
      title: "\u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F",
      description: "\u3057\u3093\u304B\u3057\u3066 \u305F\u304F\u307E\u3057\u304F\u306A\u3063\u305F \u30DB\u30ED\u30A6\u30CF\u30C3\u30C8\u304B\u304B\u3057\u30FB\u30A8\u30DC\u30EB\u3002\u3067\u3082 \u3084\u3055\u3057\u3055\u306F \u305D\u306E\u307E\u307E\u3002",
      favoriteSpot: "\u304A\u307C\u3048\u308B\u907A\u8DE1\u306E\u77F3\u6BB5",
      stage: "evolved",
      chainId: "hollow-hat-scarecrow",
      traits: {
        mainColor: "\u307F\u3069\u308A",
        horns: 1,
        hornColor: "\u304D\u3044\u308D",
        ears: "\u306A\u3057",
        tail: "\u306A\u3057",
        wings: false,
        bodyShape: "\u3068\u304C\u308A",
        soundType: "drum",
        specialty: "\u3059\u3070\u3057\u3063\u3053\u3044",
        pattern: "spots"
      }
    },
    {
      id: "hollow-hat-scarecrow-lastevo",
      name: "\u30DB\u30ED\u30A6\u30CF\u30C3\u30C8\u304B\u304B\u3057\u30FB\u30E9\u30B9\u30A8\u30DC",
      emoji: "\u{1F340}",
      landId: "oboeru",
      sheetFrame: 176,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-lastevo/hollow-hat-scarecrow-lastevo.webp",
      title: "\u304B\u304C\u3084\u304F \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B",
      description: "\u30DB\u30ED\u30A6\u30CF\u30C3\u30C8\u304B\u304B\u3057\u306E \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B\u306E \u3059\u304C\u305F\u3002\u30D1\u30FC\u30AF\u3067\u3082 \u3081\u3063\u305F\u306B\u4F1A\u3048\u306A\u3044 \u3059\u3054\u3044\u30CA\u30D3\u30A2\u30F3\u3060\u3088\uFF01",
      favoriteSpot: "\u304A\u307C\u3048\u308B\u907A\u8DE1\u306E\u77F3\u6BB5",
      stage: "lastevo",
      chainId: "hollow-hat-scarecrow",
      traits: {
        mainColor: "\u3080\u3089\u3055\u304D",
        horns: 2,
        hornColor: "\u3057\u308D",
        ears: "\u5C0F\u3055\u3044",
        tail: "\u307E\u308B\u3044",
        wings: false,
        bodyShape: "\u4E38\u578B",
        soundType: "flute",
        specialty: "\u3059\u3070\u3057\u3063\u3053\u3044",
        pattern: "star"
      }
    },
    {
      id: "root-tangle-goblin",
      name: "\u30EB\u30FC\u30C8\u30BF\u30F3\u30B0\u30EB\u30B4\u30D6\u30EA\u30F3",
      emoji: "\u{1F340}",
      landId: "ugokasu",
      sheetFrame: 177,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako/root-tangle-goblin.webp",
      title: "\u307B\u306E\u307C\u306E\u30DE\u30A4\u30DA\u30FC\u30B9",
      description: "\u30EB\u30FC\u30C8\u30BF\u30F3\u30B0\u30EB\u30B4\u30D6\u30EA\u30F3\u306F \u3046\u3054\u304D\u306E\u5CF6\u306E\u4EBA\u6C17\u8005\u3002\u898B\u3064\u3051\u305F\u3089 \u30BF\u30C3\u30D7\u3057\u3066\u3042\u3044\u3055\u3064\u3057\u3066\u306D\u3002",
      favoriteSpot: "\u7A7A\u4E2D\u5EAD\u5712\u306E\u82B1\u30A2\u30FC\u30C1",
      stage: "base",
      chainId: "root-tangle-goblin",
      traits: {
        mainColor: "\u307F\u3069\u308A",
        horns: 0,
        hornColor: "\u3042\u304B",
        ears: "\u5C0F\u3055\u3044",
        tail: "\u307E\u308B\u3044",
        wings: false,
        bodyShape: "\u3075\u3063\u304F\u3089",
        soundType: "boing",
        specialty: "\u304A\u3064\u304B\u3044",
        pattern: "star"
      }
    },
    {
      id: "root-tangle-goblin-evolved",
      name: "\u30EB\u30FC\u30C8\u30BF\u30F3\u30B0\u30EB\u30B4\u30D6\u30EA\u30F3\u30FB\u30A8\u30DC\u30EB",
      emoji: "\u{1F340}",
      landId: "ugokasu",
      sheetFrame: 178,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-evolved/root-tangle-goblin-evolved.webp",
      title: "\u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F",
      description: "\u3057\u3093\u304B\u3057\u3066 \u305F\u304F\u307E\u3057\u304F\u306A\u3063\u305F \u30EB\u30FC\u30C8\u30BF\u30F3\u30B0\u30EB\u30B4\u30D6\u30EA\u30F3\u30FB\u30A8\u30DC\u30EB\u3002\u3067\u3082 \u3084\u3055\u3057\u3055\u306F \u305D\u306E\u307E\u307E\u3002",
      favoriteSpot: "\u7A7A\u4E2D\u5EAD\u5712\u306E\u82B1\u30A2\u30FC\u30C1",
      stage: "evolved",
      chainId: "root-tangle-goblin",
      traits: {
        mainColor: "\u3080\u3089\u3055\u304D",
        horns: 2,
        hornColor: "\u3057\u308D",
        ears: "\u5927\u304D\u3044",
        tail: "\u306A\u3057",
        wings: false,
        bodyShape: "\u4E38\u578B",
        soundType: "bubble",
        specialty: "\u304A\u3064\u304B\u3044",
        pattern: "stripes"
      }
    },
    {
      id: "root-tangle-goblin-lastevo",
      name: "\u30EB\u30FC\u30C8\u30BF\u30F3\u30B0\u30EB\u30B4\u30D6\u30EA\u30F3\u30FB\u30E9\u30B9\u30A8\u30DC",
      emoji: "\u{1F337}",
      landId: "ugokasu",
      sheetFrame: 179,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-lastevo/root-tangle-goblin-lastevo.webp",
      title: "\u304B\u304C\u3084\u304F \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B",
      description: "\u30EB\u30FC\u30C8\u30BF\u30F3\u30B0\u30EB\u30B4\u30D6\u30EA\u30F3\u306E \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B\u306E \u3059\u304C\u305F\u3002\u30D1\u30FC\u30AF\u3067\u3082 \u3081\u3063\u305F\u306B\u4F1A\u3048\u306A\u3044 \u3059\u3054\u3044\u30CA\u30D3\u30A2\u30F3\u3060\u3088\uFF01",
      favoriteSpot: "\u7A7A\u4E2D\u5EAD\u5712\u306E\u82B1\u30A2\u30FC\u30C1",
      stage: "lastevo",
      chainId: "root-tangle-goblin",
      traits: {
        mainColor: "\u3042\u304B",
        horns: 0,
        hornColor: "\u304D\u3044\u308D",
        ears: "\u5C0F\u3055\u3044",
        tail: "\u9577\u3044",
        wings: true,
        bodyShape: "\u3068\u304C\u308A",
        soundType: "marimba",
        specialty: "\u5909\u8EAB",
        pattern: "stripes"
      }
    },
    {
      id: "pond-mirror-spirit",
      name: "\u307F\u305A\u3046\u307F\u30DF\u30E9\u30FC\u7CBE\u970A",
      emoji: "\u{1F4A7}",
      landId: "oboeru",
      sheetFrame: 180,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako/pond-mirror-spirit.webp",
      title: "\u3084\u3055\u3057\u3044\u68EE\u306E\u5B50",
      description: "\u304A\u307C\u3048\u308B\u907A\u8DE1\u3067\u306E\u3093\u3073\u308A\u66AE\u3089\u3057\u3066\u3044\u308B \u307F\u305A\u3046\u307F\u30DF\u30E9\u30FC\u7CBE\u970A\u3002\u306A\u3067\u3066\u3082\u3089\u3046\u306E\u304C\u5927\u597D\u304D\uFF01",
      favoriteSpot: "\u907A\u8DE1\u306E\u5854\u306E\u307E\u308F\u308A",
      stage: "base",
      chainId: "pond-mirror-spirit",
      traits: {
        mainColor: "\u3080\u3089\u3055\u304D",
        horns: 2,
        hornColor: "\u3057\u308D",
        ears: "\u5927\u304D\u3044",
        tail: "\u307E\u308B\u3044",
        wings: true,
        bodyShape: "\u3075\u3063\u304F\u3089",
        soundType: "boing",
        specialty: "\u304B\u304F\u308C\u3093\u307C",
        pattern: "stripes"
      }
    },
    {
      id: "pond-mirror-spirit-evolved",
      name: "\u307F\u305A\u3046\u307F\u30DF\u30E9\u30FC\u7CBE\u970A\u30FB\u30A8\u30DC\u30EB",
      emoji: "\u{1F4A7}",
      landId: "oboeru",
      sheetFrame: 181,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-evolved/pond-mirror-spirit-evolved.webp",
      title: "\u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F",
      description: "\u3057\u3093\u304B\u3057\u3066 \u305F\u304F\u307E\u3057\u304F\u306A\u3063\u305F \u307F\u305A\u3046\u307F\u30DF\u30E9\u30FC\u7CBE\u970A\u30FB\u30A8\u30DC\u30EB\u3002\u3067\u3082 \u3084\u3055\u3057\u3055\u306F \u305D\u306E\u307E\u307E\u3002",
      favoriteSpot: "\u907A\u8DE1\u306E\u5E83\u5834",
      stage: "evolved",
      chainId: "pond-mirror-spirit",
      traits: {
        mainColor: "\u30D4\u30F3\u30AF",
        horns: 1,
        hornColor: "\u3057\u308D",
        ears: "\u306A\u3057",
        tail: "\u3057\u307E\u6A21\u69D8",
        wings: true,
        bodyShape: "\u4E38\u578B",
        soundType: "bell",
        specialty: "\u3059\u3070\u3057\u3063\u3053\u3044",
        pattern: "stripes"
      }
    },
    {
      id: "pond-mirror-spirit-lastevo",
      name: "\u307F\u305A\u3046\u307F\u30DF\u30E9\u30FC\u7CBE\u970A\u30FB\u30E9\u30B9\u30A8\u30DC",
      emoji: "\u{1F4A7}",
      landId: "oboeru",
      sheetFrame: 182,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-lastevo/pond-mirror-spirit-lastevo.webp",
      title: "\u304B\u304C\u3084\u304F \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B",
      description: "\u307F\u305A\u3046\u307F\u30DF\u30E9\u30FC\u7CBE\u970A\u306E \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B\u306E \u3059\u304C\u305F\u3002\u30D1\u30FC\u30AF\u3067\u3082 \u3081\u3063\u305F\u306B\u4F1A\u3048\u306A\u3044 \u3059\u3054\u3044\u30CA\u30D3\u30A2\u30F3\u3060\u3088\uFF01",
      favoriteSpot: "\u304A\u307C\u3048\u308B\u907A\u8DE1\u306E\u77F3\u6BB5",
      stage: "lastevo",
      chainId: "pond-mirror-spirit",
      traits: {
        mainColor: "\u304D\u3044\u308D",
        horns: 0,
        hornColor: "\u304D\u3044\u308D",
        ears: "\u5927\u304D\u3044",
        tail: "\u9577\u3044",
        wings: true,
        bodyShape: "\u3075\u3063\u304F\u3089",
        soundType: "bell",
        specialty: "\u304B\u304F\u308C\u3093\u307C",
        pattern: "star"
      }
    },
    {
      id: "shadow-puppet-cat",
      name: "\u30B7\u30E3\u30C9\u30A6\u3042\u3084\u3064\u308A\u30CD\u30B3",
      emoji: "\u{1F431}",
      landId: "ugokasu",
      sheetFrame: 183,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako/shadow-puppet-cat.webp",
      title: "\u307B\u306E\u307C\u306E\u30DE\u30A4\u30DA\u30FC\u30B9",
      description: "\u30B7\u30E3\u30C9\u30A6\u3042\u3084\u3064\u308A\u30CD\u30B3\u306F \u3046\u3054\u304D\u306E\u5CF6\u306E\u4EBA\u6C17\u8005\u3002\u898B\u3064\u3051\u305F\u3089 \u30BF\u30C3\u30D7\u3057\u3066\u3042\u3044\u3055\u3064\u3057\u3066\u306D\u3002",
      favoriteSpot: "\u7A7A\u4E2D\u5EAD\u5712\u306E\u82B1\u30A2\u30FC\u30C1",
      stage: "base",
      chainId: "shadow-puppet-cat",
      traits: {
        mainColor: "\u304D\u3044\u308D",
        horns: 1,
        hornColor: "\u3057\u308D",
        ears: "\u5927\u304D\u3044",
        tail: "\u306A\u3057",
        wings: false,
        bodyShape: "\u4E38\u578B",
        soundType: "marimba",
        specialty: "\u97F3",
        pattern: "spots"
      }
    },
    {
      id: "shadow-puppet-cat-evolved",
      name: "\u30B7\u30E3\u30C9\u30A6\u3042\u3084\u3064\u308A\u30CD\u30B3\u30FB\u30A8\u30DC\u30EB",
      emoji: "\u{1F431}",
      landId: "ugokasu",
      sheetFrame: 184,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-evolved/shadow-puppet-cat-evolved.webp",
      title: "\u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F",
      description: "\u30B7\u30E3\u30C9\u30A6\u3042\u3084\u3064\u308A\u30CD\u30B3\u304C \u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F\u3002\u3082\u3063\u3068\u5143\u6C17\u3067\u3001\u3082\u3063\u3068\u30AD\u30E9\u30AD\u30E9\u306B\u306A\u3063\u305F\u3088\uFF01",
      favoriteSpot: "\u7A7A\u4E2D\u5EAD\u5712\u306E\u82B1\u30A2\u30FC\u30C1",
      stage: "evolved",
      chainId: "shadow-puppet-cat",
      traits: {
        mainColor: "\u3042\u304B",
        horns: 1,
        hornColor: "\u304D\u3044\u308D",
        ears: "\u5927\u304D\u3044",
        tail: "\u3057\u307E\u6A21\u69D8",
        wings: true,
        bodyShape: "\u4E38\u578B",
        soundType: "boing",
        specialty: "\u3059\u3070\u3057\u3063\u3053\u3044",
        pattern: "spots"
      }
    },
    {
      id: "shadow-puppet-cat-lastevo",
      name: "\u30B7\u30E3\u30C9\u30A6\u3042\u3084\u3064\u308A\u30CD\u30B3\u30FB\u30E9\u30B9\u30A8\u30DC",
      emoji: "\u{1F431}",
      landId: "ugokasu",
      sheetFrame: 185,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-lastevo/shadow-puppet-cat-lastevo.webp",
      title: "\u304B\u304C\u3084\u304F \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B",
      description: "\u30B7\u30E3\u30C9\u30A6\u3042\u3084\u3064\u308A\u30CD\u30B3\u306E \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B\u306E \u3059\u304C\u305F\u3002\u30D1\u30FC\u30AF\u3067\u3082 \u3081\u3063\u305F\u306B\u4F1A\u3048\u306A\u3044 \u3059\u3054\u3044\u30CA\u30D3\u30A2\u30F3\u3060\u3088\uFF01",
      favoriteSpot: "\u7A7A\u4E2D\u5EAD\u5712\u306E\u82B1\u30A2\u30FC\u30C1",
      stage: "lastevo",
      chainId: "shadow-puppet-cat",
      traits: {
        mainColor: "\u304D\u3044\u308D",
        horns: 0,
        hornColor: "\u3042\u304B",
        ears: "\u5C0F\u3055\u3044",
        tail: "\u307E\u308B\u3044",
        wings: true,
        bodyShape: "\u3068\u304C\u308A",
        soundType: "bubble",
        specialty: "\u3059\u3070\u3057\u3063\u3053\u3044",
        pattern: "stripes"
      }
    },
    {
      id: "moonlit-wisp",
      name: "\u6708\u3042\u304B\u308A\u30A6\u30A3\u30B9\u30D7",
      emoji: "\u{1F388}",
      landId: "ugokasu",
      sheetFrame: 186,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako/moonlit-wisp.webp",
      title: "\u307B\u306E\u307C\u306E\u30DE\u30A4\u30DA\u30FC\u30B9",
      description: "\u6708\u3042\u304B\u308A\u30A6\u30A3\u30B9\u30D7\u306F \u3046\u3054\u304D\u306E\u5CF6\u306E\u4EBA\u6C17\u8005\u3002\u898B\u3064\u3051\u305F\u3089 \u30BF\u30C3\u30D7\u3057\u3066\u3042\u3044\u3055\u3064\u3057\u3066\u306D\u3002",
      favoriteSpot: "\u7A7A\u4E2D\u5EAD\u5712\u306E\u82B1\u30A2\u30FC\u30C1",
      stage: "base",
      chainId: "moonlit-wisp",
      traits: {
        mainColor: "\u3042\u304A",
        horns: 1,
        hornColor: "\u3042\u304B",
        ears: "\u5927\u304D\u3044",
        tail: "\u9577\u3044",
        wings: false,
        bodyShape: "\u3075\u3063\u304F\u3089",
        soundType: "boing",
        specialty: "\u3059\u3070\u3057\u3063\u3053\u3044",
        pattern: "spots"
      }
    },
    {
      id: "moonlit-wisp-evolved",
      name: "\u6708\u3042\u304B\u308A\u30A6\u30A3\u30B9\u30D7\u30FB\u30A8\u30DC\u30EB",
      emoji: "\u2728",
      landId: "ugokasu",
      sheetFrame: 187,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-evolved/moonlit-wisp-evolved.webp",
      title: "\u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F",
      description: "\u6708\u3042\u304B\u308A\u30A6\u30A3\u30B9\u30D7\u304C \u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F\u3002\u3082\u3063\u3068\u5143\u6C17\u3067\u3001\u3082\u3063\u3068\u30AD\u30E9\u30AD\u30E9\u306B\u306A\u3063\u305F\u3088\uFF01",
      favoriteSpot: "\u7A7A\u4E2D\u5EAD\u5712\u306E\u82B1\u30A2\u30FC\u30C1",
      stage: "evolved",
      chainId: "moonlit-wisp",
      traits: {
        mainColor: "\u304D\u3044\u308D",
        horns: 1,
        hornColor: "\u304D\u3044\u308D",
        ears: "\u306A\u3057",
        tail: "\u3057\u307E\u6A21\u69D8",
        wings: false,
        bodyShape: "\u3068\u304C\u308A",
        soundType: "boing",
        specialty: "\u304A\u3064\u304B\u3044",
        pattern: "stripes"
      }
    },
    {
      id: "moonlit-wisp-lastevo",
      name: "\u6708\u3042\u304B\u308A\u30A6\u30A3\u30B9\u30D7\u30FB\u30E9\u30B9\u30A8\u30DC",
      emoji: "\u{1F43E}",
      landId: "ugokasu",
      sheetFrame: 188,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-lastevo/moonlit-wisp-lastevo.webp",
      title: "\u304B\u304C\u3084\u304F \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B",
      description: "\u30AD\u30E9\u30AD\u30E9\u306B \u304B\u304C\u3084\u304F \u6708\u3042\u304B\u308A\u30A6\u30A3\u30B9\u30D7\u30FB\u30E9\u30B9\u30A8\u30DC\u3002\u4F1A\u3048\u305F\u3089 \u3068\u3063\u3066\u3082\u30E9\u30C3\u30AD\u30FC\uFF01",
      favoriteSpot: "\u3046\u3054\u304D\u306E\u5CF6\u306E\u4E18\u306E\u3046\u3048",
      stage: "lastevo",
      chainId: "moonlit-wisp",
      traits: {
        mainColor: "\u307F\u3069\u308A",
        horns: 1,
        hornColor: "\u304D\u3044\u308D",
        ears: "\u5927\u304D\u3044",
        tail: "\u306A\u3057",
        wings: false,
        bodyShape: "\u4E38\u578B",
        soundType: "bubble",
        specialty: "\u3059\u3070\u3057\u3063\u3053\u3044",
        pattern: "none"
      }
    },
    {
      id: "candy-coral-slug",
      name: "\u30AD\u30E3\u30F3\u30C7\u30A3\u30B3\u30FC\u30E9\u30EB\u30CA\u30E1\u30AF\u30B8",
      emoji: "\u{1F36C}",
      landId: "mitsukeru",
      sheetFrame: 189,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako/candy-coral-slug.webp",
      title: "\u3084\u3055\u3057\u3044\u68EE\u306E\u5B50",
      description: "\u307F\u3064\u3051\u308B\u68EE\u3067\u306E\u3093\u3073\u308A\u66AE\u3089\u3057\u3066\u3044\u308B \u30AD\u30E3\u30F3\u30C7\u30A3\u30B3\u30FC\u30E9\u30EB\u30CA\u30E1\u30AF\u30B8\u3002\u306A\u3067\u3066\u3082\u3089\u3046\u306E\u304C\u5927\u597D\u304D\uFF01",
      favoriteSpot: "\u68EE\u306E\u5927\u304D\u306A\u6728\u306E\u4E0B",
      stage: "base",
      chainId: "candy-coral-slug",
      traits: {
        mainColor: "\u3042\u304A",
        horns: 0,
        hornColor: "\u304D\u3044\u308D",
        ears: "\u5C0F\u3055\u3044",
        tail: "\u307E\u308B\u3044",
        wings: false,
        bodyShape: "\u4E38\u578B",
        soundType: "harp",
        specialty: "\u304A\u3064\u304B\u3044",
        pattern: "spots"
      }
    },
    {
      id: "candy-coral-slug-evolved",
      name: "\u30AD\u30E3\u30F3\u30C7\u30A3\u30B3\u30FC\u30E9\u30EB\u30CA\u30E1\u30AF\u30B8\u30FB\u30A8\u30DC\u30EB",
      emoji: "\u{1F36C}",
      landId: "mitsukeru",
      sheetFrame: 190,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-evolved/candy-coral-slug-evolved.webp",
      title: "\u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F",
      description: "\u3057\u3093\u304B\u3057\u3066 \u305F\u304F\u307E\u3057\u304F\u306A\u3063\u305F \u30AD\u30E3\u30F3\u30C7\u30A3\u30B3\u30FC\u30E9\u30EB\u30CA\u30E1\u30AF\u30B8\u30FB\u30A8\u30DC\u30EB\u3002\u3067\u3082 \u3084\u3055\u3057\u3055\u306F \u305D\u306E\u307E\u307E\u3002",
      favoriteSpot: "\u307F\u3064\u3051\u308B\u68EE\u306E\u3072\u306A\u305F",
      stage: "evolved",
      chainId: "candy-coral-slug",
      traits: {
        mainColor: "\u3042\u304B",
        horns: 2,
        hornColor: "\u3057\u308D",
        ears: "\u5927\u304D\u3044",
        tail: "\u3057\u307E\u6A21\u69D8",
        wings: false,
        bodyShape: "\u4E38\u578B",
        soundType: "bell",
        specialty: "\u5909\u8EAB",
        pattern: "spots"
      }
    },
    {
      id: "candy-coral-slug-lastevo",
      name: "\u30AD\u30E3\u30F3\u30C7\u30A3\u30B3\u30FC\u30E9\u30EB\u30CA\u30E1\u30AF\u30B8\u30FB\u30E9\u30B9\u30A8\u30DC",
      emoji: "\u{1F36C}",
      landId: "mitsukeru",
      sheetFrame: 191,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-lastevo/candy-coral-slug-lastevo.webp",
      title: "\u304B\u304C\u3084\u304F \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B",
      description: "\u30AD\u30E9\u30AD\u30E9\u306B \u304B\u304C\u3084\u304F \u30AD\u30E3\u30F3\u30C7\u30A3\u30B3\u30FC\u30E9\u30EB\u30CA\u30E1\u30AF\u30B8\u30FB\u30E9\u30B9\u30A8\u30DC\u3002\u4F1A\u3048\u305F\u3089 \u3068\u3063\u3066\u3082\u30E9\u30C3\u30AD\u30FC\uFF01",
      favoriteSpot: "\u68EE\u306E\u30A2\u30B9\u30EC\u30C1\u30C3\u30AF\u306E\u305D\u3070",
      stage: "lastevo",
      chainId: "candy-coral-slug",
      traits: {
        mainColor: "\u3042\u304B",
        horns: 0,
        hornColor: "\u304D\u3044\u308D",
        ears: "\u5C0F\u3055\u3044",
        tail: "\u307E\u308B\u3044",
        wings: true,
        bodyShape: "\u4E38\u578B",
        soundType: "drum",
        specialty: "\u304A\u3064\u304B\u3044",
        pattern: "stripes"
      }
    },
    {
      id: "cogwheel-beetle",
      name: "\u30B3\u30B0\u30DB\u30A4\u30FC\u30EB\u7532\u866B",
      emoji: "\u{1F388}",
      landId: "kirikae",
      sheetFrame: 192,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako/cogwheel-beetle.webp",
      title: "\u5143\u6C17\u3044\u3063\u3071\u3044\u306E\u306A\u304B\u307E",
      description: "\u30B3\u30B0\u30DB\u30A4\u30FC\u30EB\u7532\u866B\u306F \u304D\u308A\u304B\u3048\u30B5\u30FC\u30AB\u30B9\u3067\u51FA\u4F1A\u3048\u308B\u30CA\u30D3\u30A2\u30F3\u3002\u3044\u3063\u3057\u3087\u306B\u904A\u3076\u3068 \u3068\u3063\u3066\u3082\u3088\u308D\u3053\u3076\u3088\u3002",
      favoriteSpot: "\u304D\u308A\u304B\u3048\u30B5\u30FC\u30AB\u30B9\u306E\u829D\u751F",
      stage: "base",
      chainId: "cogwheel-beetle",
      traits: {
        mainColor: "\u3080\u3089\u3055\u304D",
        horns: 2,
        hornColor: "\u3042\u304B",
        ears: "\u5C0F\u3055\u3044",
        tail: "\u307E\u308B\u3044",
        wings: false,
        bodyShape: "\u3075\u3063\u304F\u3089",
        soundType: "boing",
        specialty: "\u5909\u8EAB",
        pattern: "spots"
      }
    },
    {
      id: "cogwheel-beetle-evolved",
      name: "\u30B3\u30B0\u30DB\u30A4\u30FC\u30EB\u7532\u866B\u30FB\u30A8\u30DC\u30EB",
      emoji: "\u2728",
      landId: "kirikae",
      sheetFrame: 193,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-evolved/cogwheel-beetle-evolved.webp",
      title: "\u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F",
      description: "\u30B3\u30B0\u30DB\u30A4\u30FC\u30EB\u7532\u866B\u304C \u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F\u3002\u3082\u3063\u3068\u5143\u6C17\u3067\u3001\u3082\u3063\u3068\u30AD\u30E9\u30AD\u30E9\u306B\u306A\u3063\u305F\u3088\uFF01",
      favoriteSpot: "\u304D\u308A\u304B\u3048\u30B5\u30FC\u30AB\u30B9\u306E\u829D\u751F",
      stage: "evolved",
      chainId: "cogwheel-beetle",
      traits: {
        mainColor: "\u3042\u304B",
        horns: 0,
        hornColor: "\u3057\u308D",
        ears: "\u306A\u3057",
        tail: "\u307E\u308B\u3044",
        wings: false,
        bodyShape: "\u4E38\u578B",
        soundType: "flute",
        specialty: "\u5909\u8EAB",
        pattern: "none"
      }
    },
    {
      id: "cogwheel-beetle-lastevo",
      name: "\u30B3\u30B0\u30DB\u30A4\u30FC\u30EB\u7532\u866B\u30FB\u30E9\u30B9\u30A8\u30DC",
      emoji: "\u{1F43E}",
      landId: "kirikae",
      sheetFrame: 194,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-lastevo/cogwheel-beetle-lastevo.webp",
      title: "\u304B\u304C\u3084\u304F \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B",
      description: "\u30AD\u30E9\u30AD\u30E9\u306B \u304B\u304C\u3084\u304F \u30B3\u30B0\u30DB\u30A4\u30FC\u30EB\u7532\u866B\u30FB\u30E9\u30B9\u30A8\u30DC\u3002\u4F1A\u3048\u305F\u3089 \u3068\u3063\u3066\u3082\u30E9\u30C3\u30AD\u30FC\uFF01",
      favoriteSpot: "\u5927\u30B5\u30FC\u30AB\u30B9\u30C6\u30F3\u30C8\u306E\u524D",
      stage: "lastevo",
      chainId: "cogwheel-beetle",
      traits: {
        mainColor: "\u3042\u304A",
        horns: 0,
        hornColor: "\u304D\u3044\u308D",
        ears: "\u5927\u304D\u3044",
        tail: "\u3057\u307E\u6A21\u69D8",
        wings: false,
        bodyShape: "\u3068\u304C\u308A",
        soundType: "bell",
        specialty: "\u5909\u8EAB",
        pattern: "stripes"
      }
    },
    {
      id: "paper-crane-spirit",
      name: "\u30DA\u30FC\u30D1\u30FC\u3064\u308B\u7CBE\u970A",
      emoji: "\u{1F337}",
      landId: "kirikae",
      sheetFrame: 195,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako/paper-crane-spirit.webp",
      title: "\u30AD\u30E9\u30AD\u30E9\u7B11\u9854\u306E\u306A\u304B\u307E",
      description: "\u30DA\u30FC\u30D1\u30FC\u3064\u308B\u7CBE\u970A\u306F \u304D\u308A\u304B\u3048\u30B5\u30FC\u30AB\u30B9\u306E\u4EBA\u6C17\u8005\u3002\u898B\u3064\u3051\u305F\u3089 \u30BF\u30C3\u30D7\u3057\u3066\u3042\u3044\u3055\u3064\u3057\u3066\u306D\u3002",
      favoriteSpot: "\u30B5\u30FC\u30AB\u30B9\u306E\u661F\u3042\u304B\u308A\u30D9\u30F3\u30C1",
      stage: "base",
      chainId: "paper-crane-spirit",
      traits: {
        mainColor: "\u3042\u304A",
        horns: 0,
        hornColor: "\u3057\u308D",
        ears: "\u5927\u304D\u3044",
        tail: "\u9577\u3044",
        wings: true,
        bodyShape: "\u3068\u304C\u308A",
        soundType: "flute",
        specialty: "\u304B\u304F\u308C\u3093\u307C",
        pattern: "spots"
      }
    },
    {
      id: "paper-crane-spirit-evolved",
      name: "\u30DA\u30FC\u30D1\u30FC\u3064\u308B\u7CBE\u970A\u30FB\u30A8\u30DC\u30EB",
      emoji: "\u{1F31F}",
      landId: "kirikae",
      sheetFrame: 196,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-evolved/paper-crane-spirit-evolved.webp",
      title: "\u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F",
      description: "\u3057\u3093\u304B\u3057\u3066 \u305F\u304F\u307E\u3057\u304F\u306A\u3063\u305F \u30DA\u30FC\u30D1\u30FC\u3064\u308B\u7CBE\u970A\u30FB\u30A8\u30DC\u30EB\u3002\u3067\u3082 \u3084\u3055\u3057\u3055\u306F \u305D\u306E\u307E\u307E\u3002",
      favoriteSpot: "\u30B5\u30FC\u30AB\u30B9\u306E\u661F\u3042\u304B\u308A\u30D9\u30F3\u30C1",
      stage: "evolved",
      chainId: "paper-crane-spirit",
      traits: {
        mainColor: "\u307F\u3069\u308A",
        horns: 2,
        hornColor: "\u304D\u3044\u308D",
        ears: "\u5927\u304D\u3044",
        tail: "\u9577\u3044",
        wings: false,
        bodyShape: "\u4E38\u578B",
        soundType: "bubble",
        specialty: "\u97F3",
        pattern: "stripes"
      }
    },
    {
      id: "paper-crane-spirit-lastevo",
      name: "\u30DA\u30FC\u30D1\u30FC\u3064\u308B\u7CBE\u970A\u30FB\u30E9\u30B9\u30A8\u30DC",
      emoji: "\u{1F388}",
      landId: "kirikae",
      sheetFrame: 197,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-lastevo/paper-crane-spirit-lastevo.webp",
      title: "\u304B\u304C\u3084\u304F \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B",
      description: "\u30AD\u30E9\u30AD\u30E9\u306B \u304B\u304C\u3084\u304F \u30DA\u30FC\u30D1\u30FC\u3064\u308B\u7CBE\u970A\u30FB\u30E9\u30B9\u30A8\u30DC\u3002\u4F1A\u3048\u305F\u3089 \u3068\u3063\u3066\u3082\u30E9\u30C3\u30AD\u30FC\uFF01",
      favoriteSpot: "\u304D\u308A\u304B\u3048\u30B5\u30FC\u30AB\u30B9\u306E\u829D\u751F",
      stage: "lastevo",
      chainId: "paper-crane-spirit",
      traits: {
        mainColor: "\u304D\u3044\u308D",
        horns: 0,
        hornColor: "\u3042\u304B",
        ears: "\u5927\u304D\u3044",
        tail: "\u306A\u3057",
        wings: false,
        bodyShape: "\u3075\u3063\u304F\u3089",
        soundType: "bubble",
        specialty: "\u304A\u3064\u304B\u3044",
        pattern: "spots"
      }
    },
    {
      id: "mossy-porcupine",
      name: "\u30E2\u30C3\u30B7\u30FC\u30E4\u30DE\u30A2\u30E9\u30B7",
      emoji: "\u{1F30A}",
      landId: "oto",
      sheetFrame: 198,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako/mossy-porcupine.webp",
      title: "\u307F\u3093\u306A\u306E\u4EBA\u6C17\u8005",
      description: "\u304A\u3068\u3082\u306E\u6D77\u3067\u306E\u3093\u3073\u308A\u66AE\u3089\u3057\u3066\u3044\u308B \u30E2\u30C3\u30B7\u30FC\u30E4\u30DE\u30A2\u30E9\u30B7\u3002\u306A\u3067\u3066\u3082\u3089\u3046\u306E\u304C\u5927\u597D\u304D\uFF01",
      favoriteSpot: "\u97F3\u697D\u5802\u306E\u307E\u308F\u308A",
      stage: "base",
      chainId: "mossy-porcupine",
      traits: {
        mainColor: "\u30D4\u30F3\u30AF",
        horns: 0,
        hornColor: "\u3057\u308D",
        ears: "\u5927\u304D\u3044",
        tail: "\u307E\u308B\u3044",
        wings: false,
        bodyShape: "\u3075\u3063\u304F\u3089",
        soundType: "flute",
        specialty: "\u3059\u3070\u3057\u3063\u3053\u3044",
        pattern: "stripes"
      }
    },
    {
      id: "mossy-porcupine-evolved",
      name: "\u30E2\u30C3\u30B7\u30FC\u30E4\u30DE\u30A2\u30E9\u30B7\u30FB\u30A8\u30DC\u30EB",
      emoji: "\u{1F30A}",
      landId: "oto",
      sheetFrame: 199,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-evolved/mossy-porcupine-evolved.webp",
      title: "\u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F",
      description: "\u30E2\u30C3\u30B7\u30FC\u30E4\u30DE\u30A2\u30E9\u30B7\u304C \u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F\u3002\u3082\u3063\u3068\u5143\u6C17\u3067\u3001\u3082\u3063\u3068\u30AD\u30E9\u30AD\u30E9\u306B\u306A\u3063\u305F\u3088\uFF01",
      favoriteSpot: "\u6D77\u306E\u3055\u3093\u3054\u30D9\u30F3\u30C1",
      stage: "evolved",
      chainId: "mossy-porcupine",
      traits: {
        mainColor: "\u3080\u3089\u3055\u304D",
        horns: 0,
        hornColor: "\u304D\u3044\u308D",
        ears: "\u5C0F\u3055\u3044",
        tail: "\u3057\u307E\u6A21\u69D8",
        wings: false,
        bodyShape: "\u3068\u304C\u308A",
        soundType: "bell",
        specialty: "\u97F3",
        pattern: "spots"
      }
    },
    {
      id: "mossy-porcupine-lastevo",
      name: "\u30E2\u30C3\u30B7\u30FC\u30E4\u30DE\u30A2\u30E9\u30B7\u30FB\u30E9\u30B9\u30A8\u30DC",
      emoji: "\u{1F30A}",
      landId: "oto",
      sheetFrame: 200,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-lastevo/mossy-porcupine-lastevo.webp",
      title: "\u304B\u304C\u3084\u304F \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B",
      description: "\u30AD\u30E9\u30AD\u30E9\u306B \u304B\u304C\u3084\u304F \u30E2\u30C3\u30B7\u30FC\u30E4\u30DE\u30A2\u30E9\u30B7\u30FB\u30E9\u30B9\u30A8\u30DC\u3002\u4F1A\u3048\u305F\u3089 \u3068\u3063\u3066\u3082\u30E9\u30C3\u30AD\u30FC\uFF01",
      favoriteSpot: "\u304A\u3068\u3082\u306E\u6D77\u306E\u7802\u6D5C",
      stage: "lastevo",
      chainId: "mossy-porcupine",
      traits: {
        mainColor: "\u304D\u3044\u308D",
        horns: 2,
        hornColor: "\u3057\u308D",
        ears: "\u306A\u3057",
        tail: "\u306A\u3057",
        wings: true,
        bodyShape: "\u4E38\u578B",
        soundType: "flute",
        specialty: "\u5909\u8EAB",
        pattern: "spots"
      }
    },
    {
      id: "violet-reef-seahorse",
      name: "\u30F4\u30A1\u30A4\u30AA\u30EC\u30C3\u30C8\u30EA\u30FC\u30D5\u30BF\u30C4\u30CE\u30AA\u30C8\u30B7\u30B4",
      emoji: "\u{1F54A}\uFE0F",
      landId: "ugokasu",
      sheetFrame: 201,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako/violet-reef-seahorse.webp",
      title: "\u5143\u6C17\u3044\u3063\u3071\u3044\u306E\u306A\u304B\u307E",
      description: "\u30F4\u30A1\u30A4\u30AA\u30EC\u30C3\u30C8\u30EA\u30FC\u30D5\u30BF\u30C4\u30CE\u30AA\u30C8\u30B7\u30B4\u306F \u3046\u3054\u304D\u306E\u5CF6\u3067\u51FA\u4F1A\u3048\u308B\u30CA\u30D3\u30A2\u30F3\u3002\u3044\u3063\u3057\u3087\u306B\u904A\u3076\u3068 \u3068\u3063\u3066\u3082\u3088\u308D\u3053\u3076\u3088\u3002",
      favoriteSpot: "\u3046\u3054\u304D\u306E\u5CF6\u306E\u4E18\u306E\u3046\u3048",
      stage: "base",
      chainId: "violet-reef-seahorse",
      traits: {
        mainColor: "\u3080\u3089\u3055\u304D",
        horns: 0,
        hornColor: "\u3042\u304B",
        ears: "\u5C0F\u3055\u3044",
        tail: "\u3057\u307E\u6A21\u69D8",
        wings: false,
        bodyShape: "\u3075\u3063\u304F\u3089",
        soundType: "harp",
        specialty: "\u304A\u3064\u304B\u3044",
        pattern: "spots"
      }
    },
    {
      id: "violet-reef-seahorse-evolved",
      name: "\u30F4\u30A1\u30A4\u30AA\u30EC\u30C3\u30C8\u30EA\u30FC\u30D5\u30BF\u30C4\u30CE\u30AA\u30C8\u30B7\u30B4\u30FB\u30A8\u30DC\u30EB",
      emoji: "\u{1F54A}\uFE0F",
      landId: "ugokasu",
      sheetFrame: 202,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-evolved/violet-reef-seahorse-evolved.webp",
      title: "\u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F",
      description: "\u3057\u3093\u304B\u3057\u3066 \u305F\u304F\u307E\u3057\u304F\u306A\u3063\u305F \u30F4\u30A1\u30A4\u30AA\u30EC\u30C3\u30C8\u30EA\u30FC\u30D5\u30BF\u30C4\u30CE\u30AA\u30C8\u30B7\u30B4\u30FB\u30A8\u30DC\u30EB\u3002\u3067\u3082 \u3084\u3055\u3057\u3055\u306F \u305D\u306E\u307E\u307E\u3002",
      favoriteSpot: "\u7A7A\u4E2D\u5EAD\u5712\u306E\u82B1\u30A2\u30FC\u30C1",
      stage: "evolved",
      chainId: "violet-reef-seahorse",
      traits: {
        mainColor: "\u307F\u3069\u308A",
        horns: 1,
        hornColor: "\u304D\u3044\u308D",
        ears: "\u5C0F\u3055\u3044",
        tail: "\u306A\u3057",
        wings: true,
        bodyShape: "\u3068\u304C\u308A",
        soundType: "flute",
        specialty: "\u97F3",
        pattern: "stripes"
      }
    },
    {
      id: "violet-reef-seahorse-lastevo",
      name: "\u30F4\u30A1\u30A4\u30AA\u30EC\u30C3\u30C8\u30EA\u30FC\u30D5\u30BF\u30C4\u30CE\u30AA\u30C8\u30B7\u30B4\u30FB\u30E9\u30B9\u30A8\u30DC",
      emoji: "\u{1F54A}\uFE0F",
      landId: "ugokasu",
      sheetFrame: 203,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-lastevo/violet-reef-seahorse-lastevo.webp",
      title: "\u304B\u304C\u3084\u304F \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B",
      description: "\u30AD\u30E9\u30AD\u30E9\u306B \u304B\u304C\u3084\u304F \u30F4\u30A1\u30A4\u30AA\u30EC\u30C3\u30C8\u30EA\u30FC\u30D5\u30BF\u30C4\u30CE\u30AA\u30C8\u30B7\u30B4\u30FB\u30E9\u30B9\u30A8\u30DC\u3002\u4F1A\u3048\u305F\u3089 \u3068\u3063\u3066\u3082\u30E9\u30C3\u30AD\u30FC\uFF01",
      favoriteSpot: "\u7A7A\u4E2D\u5EAD\u5712\u306E\u82B1\u30A2\u30FC\u30C1",
      stage: "lastevo",
      chainId: "violet-reef-seahorse",
      traits: {
        mainColor: "\u30D4\u30F3\u30AF",
        horns: 2,
        hornColor: "\u3057\u308D",
        ears: "\u306A\u3057",
        tail: "\u3057\u307E\u6A21\u69D8",
        wings: false,
        bodyShape: "\u3068\u304C\u308A",
        soundType: "chirp",
        specialty: "\u304B\u304F\u308C\u3093\u307C",
        pattern: "stripes"
      }
    },
    {
      id: "gearbit-mouse",
      name: "\u30AE\u30A2\u30D3\u30C3\u30C8\u306D\u305A\u307F",
      emoji: "\u{1F340}",
      landId: "oboeru",
      sheetFrame: 204,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako/gearbit-mouse.webp",
      title: "\u5143\u6C17\u3044\u3063\u3071\u3044\u306E\u306A\u304B\u307E",
      description: "\u30AE\u30A2\u30D3\u30C3\u30C8\u306D\u305A\u307F\u306F \u304A\u307C\u3048\u308B\u907A\u8DE1\u3067\u51FA\u4F1A\u3048\u308B\u30CA\u30D3\u30A2\u30F3\u3002\u3044\u3063\u3057\u3087\u306B\u904A\u3076\u3068 \u3068\u3063\u3066\u3082\u3088\u308D\u3053\u3076\u3088\u3002",
      favoriteSpot: "\u304A\u307C\u3048\u308B\u907A\u8DE1\u306E\u77F3\u6BB5",
      stage: "base",
      chainId: "gearbit-mouse",
      traits: {
        mainColor: "\u307F\u3069\u308A",
        horns: 2,
        hornColor: "\u3057\u308D",
        ears: "\u5927\u304D\u3044",
        tail: "\u3057\u307E\u6A21\u69D8",
        wings: true,
        bodyShape: "\u3068\u304C\u308A",
        soundType: "boing",
        specialty: "\u304A\u3064\u304B\u3044",
        pattern: "stripes"
      }
    },
    {
      id: "gearbit-mouse-evolved",
      name: "\u30AE\u30A2\u30D3\u30C3\u30C8\u306D\u305A\u307F\u30FB\u30A8\u30DC\u30EB",
      emoji: "\u2728",
      landId: "oboeru",
      sheetFrame: 205,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-evolved/gearbit-mouse-evolved.webp",
      title: "\u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F",
      description: "\u30AE\u30A2\u30D3\u30C3\u30C8\u306D\u305A\u307F\u304C \u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F\u3002\u3082\u3063\u3068\u5143\u6C17\u3067\u3001\u3082\u3063\u3068\u30AD\u30E9\u30AD\u30E9\u306B\u306A\u3063\u305F\u3088\uFF01",
      favoriteSpot: "\u304A\u307C\u3048\u308B\u907A\u8DE1\u306E\u77F3\u6BB5",
      stage: "evolved",
      chainId: "gearbit-mouse",
      traits: {
        mainColor: "\u30D4\u30F3\u30AF",
        horns: 2,
        hornColor: "\u304D\u3044\u308D",
        ears: "\u306A\u3057",
        tail: "\u307E\u308B\u3044",
        wings: true,
        bodyShape: "\u3068\u304C\u308A",
        soundType: "chirp",
        specialty: "\u5909\u8EAB",
        pattern: "stripes"
      }
    },
    {
      id: "gearbit-mouse-lastevo",
      name: "\u30AE\u30A2\u30D3\u30C3\u30C8\u306D\u305A\u307F\u30FB\u30E9\u30B9\u30A8\u30DC",
      emoji: "\u{1F48E}",
      landId: "oboeru",
      sheetFrame: 206,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-lastevo/gearbit-mouse-lastevo.webp",
      title: "\u304B\u304C\u3084\u304F \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B",
      description: "\u30AE\u30A2\u30D3\u30C3\u30C8\u306D\u305A\u307F\u306E \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B\u306E \u3059\u304C\u305F\u3002\u30D1\u30FC\u30AF\u3067\u3082 \u3081\u3063\u305F\u306B\u4F1A\u3048\u306A\u3044 \u3059\u3054\u3044\u30CA\u30D3\u30A2\u30F3\u3060\u3088\uFF01",
      favoriteSpot: "\u907A\u8DE1\u306E\u5E83\u5834",
      stage: "lastevo",
      chainId: "gearbit-mouse",
      traits: {
        mainColor: "\u3042\u304A",
        horns: 0,
        hornColor: "\u304D\u3044\u308D",
        ears: "\u5C0F\u3055\u3044",
        tail: "\u3057\u307E\u6A21\u69D8",
        wings: false,
        bodyShape: "\u4E38\u578B",
        soundType: "bubble",
        specialty: "\u304B\u304F\u308C\u3093\u307C",
        pattern: "star"
      }
    },
    {
      id: "steam-sprocket-mole",
      name: "\u30B9\u30C1\u30FC\u30E0\u30B9\u30D7\u30ED\u30B1\u30C3\u30C8\u30FB\u30E2\u30B0\u30E9",
      emoji: "\u{1F31F}",
      landId: "ugokasu",
      sheetFrame: 207,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako/steam-sprocket-mole.webp",
      title: "\u5143\u6C17\u3044\u3063\u3071\u3044\u306E\u306A\u304B\u307E",
      description: "\u30B9\u30C1\u30FC\u30E0\u30B9\u30D7\u30ED\u30B1\u30C3\u30C8\u30FB\u30E2\u30B0\u30E9\u306F \u3046\u3054\u304D\u306E\u5CF6\u3067\u51FA\u4F1A\u3048\u308B\u30CA\u30D3\u30A2\u30F3\u3002\u3044\u3063\u3057\u3087\u306B\u904A\u3076\u3068 \u3068\u3063\u3066\u3082\u3088\u308D\u3053\u3076\u3088\u3002",
      favoriteSpot: "\u3046\u3054\u304D\u306E\u5CF6\u306E\u4E18\u306E\u3046\u3048",
      stage: "base",
      chainId: "steam-sprocket-mole",
      traits: {
        mainColor: "\u3080\u3089\u3055\u304D",
        horns: 1,
        hornColor: "\u3057\u308D",
        ears: "\u306A\u3057",
        tail: "\u307E\u308B\u3044",
        wings: false,
        bodyShape: "\u4E38\u578B",
        soundType: "bubble",
        specialty: "\u304B\u304F\u308C\u3093\u307C",
        pattern: "stripes"
      }
    },
    {
      id: "steam-sprocket-mole-evolved",
      name: "\u30B9\u30C1\u30FC\u30E0\u30B9\u30D7\u30ED\u30B1\u30C3\u30C8\u30FB\u30E2\u30B0\u30E9\u30FB\u30A8\u30DC\u30EB",
      emoji: "\u{1F340}",
      landId: "ugokasu",
      sheetFrame: 208,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-evolved/steam-sprocket-mole-evolved.webp",
      title: "\u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F",
      description: "\u30B9\u30C1\u30FC\u30E0\u30B9\u30D7\u30ED\u30B1\u30C3\u30C8\u30FB\u30E2\u30B0\u30E9\u304C \u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F\u3002\u3082\u3063\u3068\u5143\u6C17\u3067\u3001\u3082\u3063\u3068\u30AD\u30E9\u30AD\u30E9\u306B\u306A\u3063\u305F\u3088\uFF01",
      favoriteSpot: "\u7A7A\u4E2D\u5EAD\u5712\u306E\u82B1\u30A2\u30FC\u30C1",
      stage: "evolved",
      chainId: "steam-sprocket-mole",
      traits: {
        mainColor: "\u3080\u3089\u3055\u304D",
        horns: 1,
        hornColor: "\u304D\u3044\u308D",
        ears: "\u5C0F\u3055\u3044",
        tail: "\u3057\u307E\u6A21\u69D8",
        wings: true,
        bodyShape: "\u3075\u3063\u304F\u3089",
        soundType: "boing",
        specialty: "\u5909\u8EAB",
        pattern: "none"
      }
    },
    {
      id: "steam-sprocket-mole-lastevo",
      name: "\u30B9\u30C1\u30FC\u30E0\u30B9\u30D7\u30ED\u30B1\u30C3\u30C8\u30FB\u30E2\u30B0\u30E9\u30FB\u30E9\u30B9\u30A8\u30DC",
      emoji: "\u{1F52E}",
      landId: "ugokasu",
      sheetFrame: 209,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-lastevo/steam-sprocket-mole-lastevo.webp",
      title: "\u304B\u304C\u3084\u304F \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B",
      description: "\u30B9\u30C1\u30FC\u30E0\u30B9\u30D7\u30ED\u30B1\u30C3\u30C8\u30FB\u30E2\u30B0\u30E9\u306E \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B\u306E \u3059\u304C\u305F\u3002\u30D1\u30FC\u30AF\u3067\u3082 \u3081\u3063\u305F\u306B\u4F1A\u3048\u306A\u3044 \u3059\u3054\u3044\u30CA\u30D3\u30A2\u30F3\u3060\u3088\uFF01",
      favoriteSpot: "\u7A7A\u4E2D\u5EAD\u5712\u306E\u82B1\u30A2\u30FC\u30C1",
      stage: "lastevo",
      chainId: "steam-sprocket-mole",
      traits: {
        mainColor: "\u30D4\u30F3\u30AF",
        horns: 2,
        hornColor: "\u3057\u308D",
        ears: "\u306A\u3057",
        tail: "\u9577\u3044",
        wings: false,
        bodyShape: "\u3075\u3063\u304F\u3089",
        soundType: "boing",
        specialty: "\u97F3",
        pattern: "stripes"
      }
    },
    {
      id: "rivet-bloom-beetle",
      name: "\u30EA\u30D9\u30C3\u30C8\u30D6\u30EB\u30FC\u30E0\u7532\u866B",
      emoji: "\u{1F340}",
      landId: "hirameki",
      sheetFrame: 210,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako/rivet-bloom-beetle.webp",
      title: "\u5143\u6C17\u3044\u3063\u3071\u3044\u306E\u306A\u304B\u307E",
      description: "\u30EA\u30D9\u30C3\u30C8\u30D6\u30EB\u30FC\u30E0\u7532\u866B\u306F \u3072\u3089\u3081\u304D\u5DE5\u623F\u3067\u51FA\u4F1A\u3048\u308B\u30CA\u30D3\u30A2\u30F3\u3002\u3044\u3063\u3057\u3087\u306B\u904A\u3076\u3068 \u3068\u3063\u3066\u3082\u3088\u308D\u3053\u3076\u3088\u3002",
      favoriteSpot: "\u3072\u3089\u3081\u304D\u5DE5\u623F\u306E\u307E\u3048",
      stage: "base",
      chainId: "rivet-bloom-beetle",
      traits: {
        mainColor: "\u304D\u3044\u308D",
        horns: 1,
        hornColor: "\u3042\u304B",
        ears: "\u5927\u304D\u3044",
        tail: "\u3057\u307E\u6A21\u69D8",
        wings: false,
        bodyShape: "\u3068\u304C\u308A",
        soundType: "bubble",
        specialty: "\u5909\u8EAB",
        pattern: "stripes"
      }
    },
    {
      id: "rivet-bloom-beetle-evolved",
      name: "\u30EA\u30D9\u30C3\u30C8\u30D6\u30EB\u30FC\u30E0\u7532\u866B\u30FB\u30A8\u30DC\u30EB",
      emoji: "\u{1F52E}",
      landId: "hirameki",
      sheetFrame: 211,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-evolved/rivet-bloom-beetle-evolved.webp",
      title: "\u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F",
      description: "\u30EA\u30D9\u30C3\u30C8\u30D6\u30EB\u30FC\u30E0\u7532\u866B\u304C \u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F\u3002\u3082\u3063\u3068\u5143\u6C17\u3067\u3001\u3082\u3063\u3068\u30AD\u30E9\u30AD\u30E9\u306B\u306A\u3063\u305F\u3088\uFF01",
      favoriteSpot: "\u5DE5\u623F\u306E\u6B6F\u8ECA\u30BF\u30EF\u30FC\u306E\u4E0B",
      stage: "evolved",
      chainId: "rivet-bloom-beetle",
      traits: {
        mainColor: "\u3042\u304B",
        horns: 0,
        hornColor: "\u3057\u308D",
        ears: "\u5927\u304D\u3044",
        tail: "\u306A\u3057",
        wings: false,
        bodyShape: "\u4E38\u578B",
        soundType: "boing",
        specialty: "\u3059\u3070\u3057\u3063\u3053\u3044",
        pattern: "stripes"
      }
    },
    {
      id: "rivet-bloom-beetle-lastevo",
      name: "\u30EA\u30D9\u30C3\u30C8\u30D6\u30EB\u30FC\u30E0\u7532\u866B\u30FB\u30E9\u30B9\u30A8\u30DC",
      emoji: "\u2728",
      landId: "hirameki",
      sheetFrame: 212,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-lastevo/rivet-bloom-beetle-lastevo.webp",
      title: "\u304B\u304C\u3084\u304F \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B",
      description: "\u30EA\u30D9\u30C3\u30C8\u30D6\u30EB\u30FC\u30E0\u7532\u866B\u306E \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B\u306E \u3059\u304C\u305F\u3002\u30D1\u30FC\u30AF\u3067\u3082 \u3081\u3063\u305F\u306B\u4F1A\u3048\u306A\u3044 \u3059\u3054\u3044\u30CA\u30D3\u30A2\u30F3\u3060\u3088\uFF01",
      favoriteSpot: "\u5DE5\u623F\u306E\u30D9\u30E9\u30F3\u30C0",
      stage: "lastevo",
      chainId: "rivet-bloom-beetle",
      traits: {
        mainColor: "\u304D\u3044\u308D",
        horns: 2,
        hornColor: "\u3042\u304B",
        ears: "\u5927\u304D\u3044",
        tail: "\u307E\u308B\u3044",
        wings: false,
        bodyShape: "\u3075\u3063\u304F\u3089",
        soundType: "flute",
        specialty: "\u304B\u304F\u308C\u3093\u307C",
        pattern: "spots"
      }
    },
    {
      id: "hoshizora-penguin",
      name: "\u307B\u3057\u305E\u3089\u30DA\u30F3\u30AE\u30F3",
      emoji: "\u{1F427}",
      landId: "kirikae",
      sheetFrame: 213,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako/hoshizora-penguin.webp",
      title: "\u30D1\u30FC\u30AF\u306E\u65B0\u3057\u3044\u3068\u3082\u3060\u3061",
      description: "\u307B\u3057\u305E\u3089\u30DA\u30F3\u30AE\u30F3\u306F \u304D\u308A\u304B\u3048\u30B5\u30FC\u30AB\u30B9\u3067\u51FA\u4F1A\u3048\u308B\u30CA\u30D3\u30A2\u30F3\u3002\u3044\u3063\u3057\u3087\u306B\u904A\u3076\u3068 \u3068\u3063\u3066\u3082\u3088\u308D\u3053\u3076\u3088\u3002",
      favoriteSpot: "\u304D\u308A\u304B\u3048\u30B5\u30FC\u30AB\u30B9\u306E\u829D\u751F",
      stage: "base",
      chainId: "hoshizora-penguin",
      traits: {
        mainColor: "\u307F\u3069\u308A",
        horns: 0,
        hornColor: "\u3057\u308D",
        ears: "\u306A\u3057",
        tail: "\u306A\u3057",
        wings: false,
        bodyShape: "\u3068\u304C\u308A",
        soundType: "flute",
        specialty: "\u3059\u3070\u3057\u3063\u3053\u3044",
        pattern: "stripes"
      }
    },
    {
      id: "hoshizora-penguin-evolved",
      name: "\u307B\u3057\u305E\u3089\u30DA\u30F3\u30AE\u30F3\u30FB\u30A8\u30DC\u30EB",
      emoji: "\u{1F427}",
      landId: "kirikae",
      sheetFrame: 214,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-evolved/hoshizora-penguin-evolved.webp",
      title: "\u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F",
      description: "\u307B\u3057\u305E\u3089\u30DA\u30F3\u30AE\u30F3\u304C \u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F\u3002\u3082\u3063\u3068\u5143\u6C17\u3067\u3001\u3082\u3063\u3068\u30AD\u30E9\u30AD\u30E9\u306B\u306A\u3063\u305F\u3088\uFF01",
      favoriteSpot: "\u304D\u308A\u304B\u3048\u30B5\u30FC\u30AB\u30B9\u306E\u829D\u751F",
      stage: "evolved",
      chainId: "hoshizora-penguin",
      traits: {
        mainColor: "\u3042\u304B",
        horns: 0,
        hornColor: "\u3057\u308D",
        ears: "\u306A\u3057",
        tail: "\u9577\u3044",
        wings: true,
        bodyShape: "\u3075\u3063\u304F\u3089",
        soundType: "harp",
        specialty: "\u3059\u3070\u3057\u3063\u3053\u3044",
        pattern: "none"
      }
    },
    {
      id: "hoshizora-penguin-lastevo",
      name: "\u307B\u3057\u305E\u3089\u30DA\u30F3\u30AE\u30F3\u30FB\u30E9\u30B9\u30A8\u30DC",
      emoji: "\u{1F427}",
      landId: "kirikae",
      sheetFrame: 215,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-lastevo/hoshizora-penguin-lastevo.webp",
      title: "\u304B\u304C\u3084\u304F \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B",
      description: "\u30AD\u30E9\u30AD\u30E9\u306B \u304B\u304C\u3084\u304F \u307B\u3057\u305E\u3089\u30DA\u30F3\u30AE\u30F3\u30FB\u30E9\u30B9\u30A8\u30DC\u3002\u4F1A\u3048\u305F\u3089 \u3068\u3063\u3066\u3082\u30E9\u30C3\u30AD\u30FC\uFF01",
      favoriteSpot: "\u304D\u308A\u304B\u3048\u30B5\u30FC\u30AB\u30B9\u306E\u829D\u751F",
      stage: "lastevo",
      chainId: "hoshizora-penguin",
      traits: {
        mainColor: "\u3080\u3089\u3055\u304D",
        horns: 2,
        hornColor: "\u3057\u308D",
        ears: "\u306A\u3057",
        tail: "\u9577\u3044",
        wings: true,
        bodyShape: "\u4E38\u578B",
        soundType: "marimba",
        specialty: "\u304A\u3064\u304B\u3044",
        pattern: "stripes"
      }
    },
    {
      id: "sango-octopus",
      name: "\u30B5\u30F3\u30B4\u30BF\u30B3",
      emoji: "\u{1F419}",
      landId: "mitsukeru",
      sheetFrame: 216,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako/sango-octopus.webp",
      title: "\u5143\u6C17\u3044\u3063\u3071\u3044\u306E\u306A\u304B\u307E",
      description: "\u30B5\u30F3\u30B4\u30BF\u30B3\u306F \u307F\u3064\u3051\u308B\u68EE\u3067\u51FA\u4F1A\u3048\u308B\u30CA\u30D3\u30A2\u30F3\u3002\u3044\u3063\u3057\u3087\u306B\u904A\u3076\u3068 \u3068\u3063\u3066\u3082\u3088\u308D\u3053\u3076\u3088\u3002",
      favoriteSpot: "\u307F\u3064\u3051\u308B\u68EE\u306E\u3072\u306A\u305F",
      stage: "base",
      chainId: "sango-octopus",
      traits: {
        mainColor: "\u3042\u304A",
        horns: 2,
        hornColor: "\u304D\u3044\u308D",
        ears: "\u5927\u304D\u3044",
        tail: "\u9577\u3044",
        wings: true,
        bodyShape: "\u3068\u304C\u308A",
        soundType: "marimba",
        specialty: "\u304A\u3064\u304B\u3044",
        pattern: "spots"
      }
    },
    {
      id: "sango-octopus-evolved",
      name: "\u30B5\u30F3\u30B4\u30BF\u30B3\u30FB\u30A8\u30DC\u30EB",
      emoji: "\u{1F419}",
      landId: "mitsukeru",
      sheetFrame: 217,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-evolved/sango-octopus-evolved.webp",
      title: "\u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F",
      description: "\u30B5\u30F3\u30B4\u30BF\u30B3\u304C \u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F\u3002\u3082\u3063\u3068\u5143\u6C17\u3067\u3001\u3082\u3063\u3068\u30AD\u30E9\u30AD\u30E9\u306B\u306A\u3063\u305F\u3088\uFF01",
      favoriteSpot: "\u68EE\u306E\u30A2\u30B9\u30EC\u30C1\u30C3\u30AF\u306E\u305D\u3070",
      stage: "evolved",
      chainId: "sango-octopus",
      traits: {
        mainColor: "\u304D\u3044\u308D",
        horns: 2,
        hornColor: "\u3057\u308D",
        ears: "\u306A\u3057",
        tail: "\u306A\u3057",
        wings: false,
        bodyShape: "\u4E38\u578B",
        soundType: "harp",
        specialty: "\u3059\u3070\u3057\u3063\u3053\u3044",
        pattern: "star"
      }
    },
    {
      id: "sango-octopus-lastevo",
      name: "\u30B5\u30F3\u30B4\u30BF\u30B3\u30FB\u30E9\u30B9\u30A8\u30DC",
      emoji: "\u{1F419}",
      landId: "mitsukeru",
      sheetFrame: 218,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-lastevo/sango-octopus-lastevo.webp",
      title: "\u304B\u304C\u3084\u304F \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B",
      description: "\u30AD\u30E9\u30AD\u30E9\u306B \u304B\u304C\u3084\u304F \u30B5\u30F3\u30B4\u30BF\u30B3\u30FB\u30E9\u30B9\u30A8\u30DC\u3002\u4F1A\u3048\u305F\u3089 \u3068\u3063\u3066\u3082\u30E9\u30C3\u30AD\u30FC\uFF01",
      favoriteSpot: "\u307F\u3064\u3051\u308B\u68EE\u306E\u3072\u306A\u305F",
      stage: "lastevo",
      chainId: "sango-octopus",
      traits: {
        mainColor: "\u3080\u3089\u3055\u304D",
        horns: 1,
        hornColor: "\u304D\u3044\u308D",
        ears: "\u5C0F\u3055\u3044",
        tail: "\u306A\u3057",
        wings: false,
        bodyShape: "\u3068\u304C\u308A",
        soundType: "drum",
        specialty: "\u304B\u304F\u308C\u3093\u307C",
        pattern: "spots"
      }
    },
    {
      id: "yume-kurage",
      name: "\u3086\u3081\u30AF\u30E9\u30B2",
      emoji: "\u{1F4AD}",
      landId: "ugokasu",
      sheetFrame: 219,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako/yume-kurage.webp",
      title: "\u307F\u3093\u306A\u306E\u4EBA\u6C17\u8005",
      description: "\u3046\u3054\u304D\u306E\u5CF6\u3067\u306E\u3093\u3073\u308A\u66AE\u3089\u3057\u3066\u3044\u308B \u3086\u3081\u30AF\u30E9\u30B2\u3002\u306A\u3067\u3066\u3082\u3089\u3046\u306E\u304C\u5927\u597D\u304D\uFF01",
      favoriteSpot: "\u5CF6\u306E\u6728\u306E\u6A4B\u306E\u305D\u3070",
      stage: "base",
      chainId: "yume-kurage",
      traits: {
        mainColor: "\u3042\u304A",
        horns: 2,
        hornColor: "\u304D\u3044\u308D",
        ears: "\u5C0F\u3055\u3044",
        tail: "\u3057\u307E\u6A21\u69D8",
        wings: true,
        bodyShape: "\u3075\u3063\u304F\u3089",
        soundType: "harp",
        specialty: "\u304B\u304F\u308C\u3093\u307C",
        pattern: "spots"
      }
    },
    {
      id: "yume-kurage-evolved",
      name: "\u3086\u3081\u30AF\u30E9\u30B2\u30FB\u30A8\u30DC\u30EB",
      emoji: "\u{1F4AD}",
      landId: "ugokasu",
      sheetFrame: 220,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-evolved/yume-kurage-evolved.webp",
      title: "\u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F",
      description: "\u3086\u3081\u30AF\u30E9\u30B2\u304C \u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F\u3002\u3082\u3063\u3068\u5143\u6C17\u3067\u3001\u3082\u3063\u3068\u30AD\u30E9\u30AD\u30E9\u306B\u306A\u3063\u305F\u3088\uFF01",
      favoriteSpot: "\u7A7A\u4E2D\u5EAD\u5712\u306E\u82B1\u30A2\u30FC\u30C1",
      stage: "evolved",
      chainId: "yume-kurage",
      traits: {
        mainColor: "\u3042\u304A",
        horns: 2,
        hornColor: "\u3057\u308D",
        ears: "\u5C0F\u3055\u3044",
        tail: "\u306A\u3057",
        wings: false,
        bodyShape: "\u3075\u3063\u304F\u3089",
        soundType: "drum",
        specialty: "\u3059\u3070\u3057\u3063\u3053\u3044",
        pattern: "star"
      }
    },
    {
      id: "yume-kurage-lastevo",
      name: "\u3086\u3081\u30AF\u30E9\u30B2\u30FB\u30E9\u30B9\u30A8\u30DC",
      emoji: "\u{1F4AD}",
      landId: "ugokasu",
      sheetFrame: 221,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-lastevo/yume-kurage-lastevo.webp",
      title: "\u304B\u304C\u3084\u304F \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B",
      description: "\u30AD\u30E9\u30AD\u30E9\u306B \u304B\u304C\u3084\u304F \u3086\u3081\u30AF\u30E9\u30B2\u30FB\u30E9\u30B9\u30A8\u30DC\u3002\u4F1A\u3048\u305F\u3089 \u3068\u3063\u3066\u3082\u30E9\u30C3\u30AD\u30FC\uFF01",
      favoriteSpot: "\u7A7A\u4E2D\u5EAD\u5712\u306E\u82B1\u30A2\u30FC\u30C1",
      stage: "lastevo",
      chainId: "yume-kurage",
      traits: {
        mainColor: "\u30D4\u30F3\u30AF",
        horns: 2,
        hornColor: "\u3057\u308D",
        ears: "\u5927\u304D\u3044",
        tail: "\u306A\u3057",
        wings: false,
        bodyShape: "\u3068\u304C\u308A",
        soundType: "boing",
        specialty: "\u5909\u8EAB",
        pattern: "stripes"
      }
    },
    {
      id: "kumo-whale",
      name: "\u304F\u3082\u30AF\u30B8\u30E9",
      emoji: "\u2601\uFE0F",
      landId: "mitsukeru",
      sheetFrame: 222,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako/kumo-whale.webp",
      title: "\u3084\u3055\u3057\u3044\u68EE\u306E\u5B50",
      description: "\u307F\u3064\u3051\u308B\u68EE\u3067\u306E\u3093\u3073\u308A\u66AE\u3089\u3057\u3066\u3044\u308B \u304F\u3082\u30AF\u30B8\u30E9\u3002\u306A\u3067\u3066\u3082\u3089\u3046\u306E\u304C\u5927\u597D\u304D\uFF01",
      favoriteSpot: "\u68EE\u306E\u5927\u304D\u306A\u6728\u306E\u4E0B",
      stage: "base",
      chainId: "kumo-whale",
      traits: {
        mainColor: "\u3042\u304A",
        horns: 2,
        hornColor: "\u3057\u308D",
        ears: "\u306A\u3057",
        tail: "\u3057\u307E\u6A21\u69D8",
        wings: true,
        bodyShape: "\u3068\u304C\u308A",
        soundType: "bubble",
        specialty: "\u5909\u8EAB",
        pattern: "star"
      }
    },
    {
      id: "kumo-whale-evolved",
      name: "\u304F\u3082\u30AF\u30B8\u30E9\u30FB\u30A8\u30DC\u30EB",
      emoji: "\u2601\uFE0F",
      landId: "mitsukeru",
      sheetFrame: 223,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-evolved/kumo-whale-evolved.webp",
      title: "\u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F",
      description: "\u304F\u3082\u30AF\u30B8\u30E9\u304C \u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F\u3002\u3082\u3063\u3068\u5143\u6C17\u3067\u3001\u3082\u3063\u3068\u30AD\u30E9\u30AD\u30E9\u306B\u306A\u3063\u305F\u3088\uFF01",
      favoriteSpot: "\u68EE\u306E\u30A2\u30B9\u30EC\u30C1\u30C3\u30AF\u306E\u305D\u3070",
      stage: "evolved",
      chainId: "kumo-whale",
      traits: {
        mainColor: "\u3042\u304B",
        horns: 1,
        hornColor: "\u3057\u308D",
        ears: "\u5C0F\u3055\u3044",
        tail: "\u307E\u308B\u3044",
        wings: true,
        bodyShape: "\u3075\u3063\u304F\u3089",
        soundType: "bubble",
        specialty: "\u97F3",
        pattern: "star"
      }
    },
    {
      id: "kumo-whale-lastevo",
      name: "\u304F\u3082\u30AF\u30B8\u30E9\u30FB\u30E9\u30B9\u30A8\u30DC",
      emoji: "\u2601\uFE0F",
      landId: "mitsukeru",
      sheetFrame: 224,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-lastevo/kumo-whale-lastevo.webp",
      title: "\u304B\u304C\u3084\u304F \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B",
      description: "\u304F\u3082\u30AF\u30B8\u30E9\u306E \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B\u306E \u3059\u304C\u305F\u3002\u30D1\u30FC\u30AF\u3067\u3082 \u3081\u3063\u305F\u306B\u4F1A\u3048\u306A\u3044 \u3059\u3054\u3044\u30CA\u30D3\u30A2\u30F3\u3060\u3088\uFF01",
      favoriteSpot: "\u307F\u3064\u3051\u308B\u68EE\u306E\u3072\u306A\u305F",
      stage: "lastevo",
      chainId: "kumo-whale",
      traits: {
        mainColor: "\u3042\u304B",
        horns: 1,
        hornColor: "\u304D\u3044\u308D",
        ears: "\u5927\u304D\u3044",
        tail: "\u307E\u308B\u3044",
        wings: false,
        bodyShape: "\u3068\u304C\u308A",
        soundType: "bubble",
        specialty: "\u304B\u304F\u308C\u3093\u307C",
        pattern: "star"
      }
    },
    {
      id: "matcha-tanuki",
      name: "\u307E\u3063\u3061\u3083\u30BF\u30CC\u30AD",
      emoji: "\u{1F52E}",
      landId: "oto",
      sheetFrame: 225,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako/matcha-tanuki.webp",
      title: "\u5143\u6C17\u3044\u3063\u3071\u3044\u306E\u306A\u304B\u307E",
      description: "\u307E\u3063\u3061\u3083\u30BF\u30CC\u30AD\u306F \u304A\u3068\u3082\u306E\u6D77\u3067\u51FA\u4F1A\u3048\u308B\u30CA\u30D3\u30A2\u30F3\u3002\u3044\u3063\u3057\u3087\u306B\u904A\u3076\u3068 \u3068\u3063\u3066\u3082\u3088\u308D\u3053\u3076\u3088\u3002",
      favoriteSpot: "\u304A\u3068\u3082\u306E\u6D77\u306E\u7802\u6D5C",
      stage: "base",
      chainId: "matcha-tanuki",
      traits: {
        mainColor: "\u3042\u304B",
        horns: 1,
        hornColor: "\u3042\u304B",
        ears: "\u306A\u3057",
        tail: "\u3057\u307E\u6A21\u69D8",
        wings: true,
        bodyShape: "\u3075\u3063\u304F\u3089",
        soundType: "harp",
        specialty: "\u3059\u3070\u3057\u3063\u3053\u3044",
        pattern: "none"
      }
    },
    {
      id: "matcha-tanuki-evolved",
      name: "\u307E\u3063\u3061\u3083\u30BF\u30CC\u30AD\u30FB\u30A8\u30DC\u30EB",
      emoji: "\u{1F340}",
      landId: "oto",
      sheetFrame: 226,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-evolved/matcha-tanuki-evolved.webp",
      title: "\u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F",
      description: "\u3057\u3093\u304B\u3057\u3066 \u305F\u304F\u307E\u3057\u304F\u306A\u3063\u305F \u307E\u3063\u3061\u3083\u30BF\u30CC\u30AD\u30FB\u30A8\u30DC\u30EB\u3002\u3067\u3082 \u3084\u3055\u3057\u3055\u306F \u305D\u306E\u307E\u307E\u3002",
      favoriteSpot: "\u6D77\u306E\u3055\u3093\u3054\u30D9\u30F3\u30C1",
      stage: "evolved",
      chainId: "matcha-tanuki",
      traits: {
        mainColor: "\u3080\u3089\u3055\u304D",
        horns: 1,
        hornColor: "\u3042\u304B",
        ears: "\u5927\u304D\u3044",
        tail: "\u3057\u307E\u6A21\u69D8",
        wings: false,
        bodyShape: "\u4E38\u578B",
        soundType: "boing",
        specialty: "\u5909\u8EAB",
        pattern: "stripes"
      }
    },
    {
      id: "matcha-tanuki-lastevo",
      name: "\u307E\u3063\u3061\u3083\u30BF\u30CC\u30AD\u30FB\u30E9\u30B9\u30A8\u30DC",
      emoji: "\u{1F388}",
      landId: "oto",
      sheetFrame: 227,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-lastevo/matcha-tanuki-lastevo.webp",
      title: "\u304B\u304C\u3084\u304F \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B",
      description: "\u30AD\u30E9\u30AD\u30E9\u306B \u304B\u304C\u3084\u304F \u307E\u3063\u3061\u3083\u30BF\u30CC\u30AD\u30FB\u30E9\u30B9\u30A8\u30DC\u3002\u4F1A\u3048\u305F\u3089 \u3068\u3063\u3066\u3082\u30E9\u30C3\u30AD\u30FC\uFF01",
      favoriteSpot: "\u6D77\u306E\u3055\u3093\u3054\u30D9\u30F3\u30C1",
      stage: "lastevo",
      chainId: "matcha-tanuki",
      traits: {
        mainColor: "\u3042\u304A",
        horns: 0,
        hornColor: "\u3057\u308D",
        ears: "\u306A\u3057",
        tail: "\u306A\u3057",
        wings: true,
        bodyShape: "\u4E38\u578B",
        soundType: "bell",
        specialty: "\u304A\u3064\u304B\u3044",
        pattern: "spots"
      }
    },
    {
      id: "haru-swallow",
      name: "\u306F\u308B\u30C4\u30D0\u30E1",
      emoji: "\u{1F337}",
      landId: "kirikae",
      sheetFrame: 228,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako/haru-swallow.webp",
      title: "\u30AD\u30E9\u30AD\u30E9\u7B11\u9854\u306E\u306A\u304B\u307E",
      description: "\u306F\u308B\u30C4\u30D0\u30E1\u306F \u304D\u308A\u304B\u3048\u30B5\u30FC\u30AB\u30B9\u306E\u4EBA\u6C17\u8005\u3002\u898B\u3064\u3051\u305F\u3089 \u30BF\u30C3\u30D7\u3057\u3066\u3042\u3044\u3055\u3064\u3057\u3066\u306D\u3002",
      favoriteSpot: "\u30B5\u30FC\u30AB\u30B9\u306E\u661F\u3042\u304B\u308A\u30D9\u30F3\u30C1",
      stage: "base",
      chainId: "haru-swallow",
      traits: {
        mainColor: "\u3042\u304B",
        horns: 0,
        hornColor: "\u304D\u3044\u308D",
        ears: "\u5C0F\u3055\u3044",
        tail: "\u307E\u308B\u3044",
        wings: true,
        bodyShape: "\u3068\u304C\u308A",
        soundType: "bubble",
        specialty: "\u304A\u3064\u304B\u3044",
        pattern: "none"
      }
    },
    {
      id: "haru-swallow-evolved",
      name: "\u306F\u308B\u30C4\u30D0\u30E1\u30FB\u30A8\u30DC\u30EB",
      emoji: "\u{1F31F}",
      landId: "kirikae",
      sheetFrame: 229,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-evolved/haru-swallow-evolved.webp",
      title: "\u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F",
      description: "\u306F\u308B\u30C4\u30D0\u30E1\u304C \u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F\u3002\u3082\u3063\u3068\u5143\u6C17\u3067\u3001\u3082\u3063\u3068\u30AD\u30E9\u30AD\u30E9\u306B\u306A\u3063\u305F\u3088\uFF01",
      favoriteSpot: "\u30B5\u30FC\u30AB\u30B9\u306E\u661F\u3042\u304B\u308A\u30D9\u30F3\u30C1",
      stage: "evolved",
      chainId: "haru-swallow",
      traits: {
        mainColor: "\u30D4\u30F3\u30AF",
        horns: 0,
        hornColor: "\u3057\u308D",
        ears: "\u306A\u3057",
        tail: "\u307E\u308B\u3044",
        wings: true,
        bodyShape: "\u3068\u304C\u308A",
        soundType: "bell",
        specialty: "\u304A\u3064\u304B\u3044",
        pattern: "stripes"
      }
    },
    {
      id: "haru-swallow-lastevo",
      name: "\u306F\u308B\u30C4\u30D0\u30E1\u30FB\u30E9\u30B9\u30A8\u30DC",
      emoji: "\u{1F340}",
      landId: "kirikae",
      sheetFrame: 230,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-lastevo/haru-swallow-lastevo.webp",
      title: "\u304B\u304C\u3084\u304F \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B",
      description: "\u306F\u308B\u30C4\u30D0\u30E1\u306E \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B\u306E \u3059\u304C\u305F\u3002\u30D1\u30FC\u30AF\u3067\u3082 \u3081\u3063\u305F\u306B\u4F1A\u3048\u306A\u3044 \u3059\u3054\u3044\u30CA\u30D3\u30A2\u30F3\u3060\u3088\uFF01",
      favoriteSpot: "\u304D\u308A\u304B\u3048\u30B5\u30FC\u30AB\u30B9\u306E\u829D\u751F",
      stage: "lastevo",
      chainId: "haru-swallow",
      traits: {
        mainColor: "\u304D\u3044\u308D",
        horns: 2,
        hornColor: "\u3057\u308D",
        ears: "\u306A\u3057",
        tail: "\u307E\u308B\u3044",
        wings: true,
        bodyShape: "\u4E38\u578B",
        soundType: "boing",
        specialty: "\u3059\u3070\u3057\u3063\u3053\u3044",
        pattern: "star"
      }
    },
    {
      id: "biribiri-eel",
      name: "\u30D3\u30EA\u30D3\u30EA\u30A6\u30CA\u30AE",
      emoji: "\u{1F52E}",
      landId: "kirikae",
      sheetFrame: 231,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako/biribiri-eel.webp",
      title: "\u30D1\u30FC\u30AF\u306E\u65B0\u3057\u3044\u3068\u3082\u3060\u3061",
      description: "\u30D3\u30EA\u30D3\u30EA\u30A6\u30CA\u30AE\u306F \u304D\u308A\u304B\u3048\u30B5\u30FC\u30AB\u30B9\u3067\u51FA\u4F1A\u3048\u308B\u30CA\u30D3\u30A2\u30F3\u3002\u3044\u3063\u3057\u3087\u306B\u904A\u3076\u3068 \u3068\u3063\u3066\u3082\u3088\u308D\u3053\u3076\u3088\u3002",
      favoriteSpot: "\u304D\u308A\u304B\u3048\u30B5\u30FC\u30AB\u30B9\u306E\u829D\u751F",
      stage: "base",
      chainId: "biribiri-eel",
      traits: {
        mainColor: "\u307F\u3069\u308A",
        horns: 1,
        hornColor: "\u3042\u304B",
        ears: "\u306A\u3057",
        tail: "\u306A\u3057",
        wings: false,
        bodyShape: "\u3075\u3063\u304F\u3089",
        soundType: "marimba",
        specialty: "\u97F3",
        pattern: "spots"
      }
    },
    {
      id: "biribiri-eel-evolved",
      name: "\u30D3\u30EA\u30D3\u30EA\u30A6\u30CA\u30AE\u30FB\u30A8\u30DC\u30EB",
      emoji: "\u{1F337}",
      landId: "kirikae",
      sheetFrame: 232,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-evolved/biribiri-eel-evolved.webp",
      title: "\u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F",
      description: "\u30D3\u30EA\u30D3\u30EA\u30A6\u30CA\u30AE\u304C \u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F\u3002\u3082\u3063\u3068\u5143\u6C17\u3067\u3001\u3082\u3063\u3068\u30AD\u30E9\u30AD\u30E9\u306B\u306A\u3063\u305F\u3088\uFF01",
      favoriteSpot: "\u30B5\u30FC\u30AB\u30B9\u306E\u661F\u3042\u304B\u308A\u30D9\u30F3\u30C1",
      stage: "evolved",
      chainId: "biribiri-eel",
      traits: {
        mainColor: "\u307F\u3069\u308A",
        horns: 1,
        hornColor: "\u3057\u308D",
        ears: "\u306A\u3057",
        tail: "\u3057\u307E\u6A21\u69D8",
        wings: false,
        bodyShape: "\u3068\u304C\u308A",
        soundType: "chirp",
        specialty: "\u5909\u8EAB",
        pattern: "stripes"
      }
    },
    {
      id: "biribiri-eel-lastevo",
      name: "\u30D3\u30EA\u30D3\u30EA\u30A6\u30CA\u30AE\u30FB\u30E9\u30B9\u30A8\u30DC",
      emoji: "\u{1F337}",
      landId: "kirikae",
      sheetFrame: 233,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-lastevo/biribiri-eel-lastevo.webp",
      title: "\u304B\u304C\u3084\u304F \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B",
      description: "\u30D3\u30EA\u30D3\u30EA\u30A6\u30CA\u30AE\u306E \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B\u306E \u3059\u304C\u305F\u3002\u30D1\u30FC\u30AF\u3067\u3082 \u3081\u3063\u305F\u306B\u4F1A\u3048\u306A\u3044 \u3059\u3054\u3044\u30CA\u30D3\u30A2\u30F3\u3060\u3088\uFF01",
      favoriteSpot: "\u30B5\u30FC\u30AB\u30B9\u306E\u661F\u3042\u304B\u308A\u30D9\u30F3\u30C1",
      stage: "lastevo",
      chainId: "biribiri-eel",
      traits: {
        mainColor: "\u30D4\u30F3\u30AF",
        horns: 2,
        hornColor: "\u304D\u3044\u308D",
        ears: "\u5C0F\u3055\u3044",
        tail: "\u307E\u308B\u3044",
        wings: true,
        bodyShape: "\u4E38\u578B",
        soundType: "boing",
        specialty: "\u304B\u304F\u308C\u3093\u307C",
        pattern: "stripes"
      }
    },
    {
      id: "yoru-glider",
      name: "\u3088\u308B\u30E2\u30E2\u30F3\u30AC",
      emoji: "\u{1F340}",
      landId: "oto",
      sheetFrame: 234,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako/yoru-glider.webp",
      title: "\u5143\u6C17\u3044\u3063\u3071\u3044\u306E\u306A\u304B\u307E",
      description: "\u3088\u308B\u30E2\u30E2\u30F3\u30AC\u306F \u304A\u3068\u3082\u306E\u6D77\u3067\u51FA\u4F1A\u3048\u308B\u30CA\u30D3\u30A2\u30F3\u3002\u3044\u3063\u3057\u3087\u306B\u904A\u3076\u3068 \u3068\u3063\u3066\u3082\u3088\u308D\u3053\u3076\u3088\u3002",
      favoriteSpot: "\u304A\u3068\u3082\u306E\u6D77\u306E\u7802\u6D5C",
      stage: "base",
      chainId: "yoru-glider",
      traits: {
        mainColor: "\u3042\u304A",
        horns: 0,
        hornColor: "\u3042\u304B",
        ears: "\u306A\u3057",
        tail: "\u3057\u307E\u6A21\u69D8",
        wings: true,
        bodyShape: "\u3068\u304C\u308A",
        soundType: "bubble",
        specialty: "\u3059\u3070\u3057\u3063\u3053\u3044",
        pattern: "spots"
      }
    },
    {
      id: "yoru-glider-evolved",
      name: "\u3088\u308B\u30E2\u30E2\u30F3\u30AC\u30FB\u30A8\u30DC\u30EB",
      emoji: "\u{1F337}",
      landId: "oto",
      sheetFrame: 235,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-evolved/yoru-glider-evolved.webp",
      title: "\u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F",
      description: "\u3057\u3093\u304B\u3057\u3066 \u305F\u304F\u307E\u3057\u304F\u306A\u3063\u305F \u3088\u308B\u30E2\u30E2\u30F3\u30AC\u30FB\u30A8\u30DC\u30EB\u3002\u3067\u3082 \u3084\u3055\u3057\u3055\u306F \u305D\u306E\u307E\u307E\u3002",
      favoriteSpot: "\u6D77\u306E\u3055\u3093\u3054\u30D9\u30F3\u30C1",
      stage: "evolved",
      chainId: "yoru-glider",
      traits: {
        mainColor: "\u3080\u3089\u3055\u304D",
        horns: 1,
        hornColor: "\u3057\u308D",
        ears: "\u5927\u304D\u3044",
        tail: "\u306A\u3057",
        wings: false,
        bodyShape: "\u4E38\u578B",
        soundType: "marimba",
        specialty: "\u304A\u3064\u304B\u3044",
        pattern: "none"
      }
    },
    {
      id: "yoru-glider-lastevo",
      name: "\u3088\u308B\u30E2\u30E2\u30F3\u30AC\u30FB\u30E9\u30B9\u30A8\u30DC",
      emoji: "\u{1F31F}",
      landId: "oto",
      sheetFrame: 236,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-lastevo/yoru-glider-lastevo.webp",
      title: "\u304B\u304C\u3084\u304F \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B",
      description: "\u3088\u308B\u30E2\u30E2\u30F3\u30AC\u306E \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B\u306E \u3059\u304C\u305F\u3002\u30D1\u30FC\u30AF\u3067\u3082 \u3081\u3063\u305F\u306B\u4F1A\u3048\u306A\u3044 \u3059\u3054\u3044\u30CA\u30D3\u30A2\u30F3\u3060\u3088\uFF01",
      favoriteSpot: "\u304A\u3068\u3082\u306E\u6D77\u306E\u7802\u6D5C",
      stage: "lastevo",
      chainId: "yoru-glider",
      traits: {
        mainColor: "\u3042\u304A",
        horns: 1,
        hornColor: "\u304D\u3044\u308D",
        ears: "\u5C0F\u3055\u3044",
        tail: "\u307E\u308B\u3044",
        wings: false,
        bodyShape: "\u3075\u3063\u304F\u3089",
        soundType: "flute",
        specialty: "\u304A\u3064\u304B\u3044",
        pattern: "star"
      }
    },
    {
      id: "nanahoshi-ladybug",
      name: "\u307B\u3057\u307C\u3057\u30C6\u30F3\u30C8\u30A6",
      emoji: "\u2B50",
      landId: "oboeru",
      sheetFrame: 237,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako/nanahoshi-ladybug.webp",
      title: "\u5143\u6C17\u3044\u3063\u3071\u3044\u306E\u306A\u304B\u307E",
      description: "\u307B\u3057\u307C\u3057\u30C6\u30F3\u30C8\u30A6\u306F \u304A\u307C\u3048\u308B\u907A\u8DE1\u3067\u51FA\u4F1A\u3048\u308B\u30CA\u30D3\u30A2\u30F3\u3002\u3044\u3063\u3057\u3087\u306B\u904A\u3076\u3068 \u3068\u3063\u3066\u3082\u3088\u308D\u3053\u3076\u3088\u3002",
      favoriteSpot: "\u304A\u307C\u3048\u308B\u907A\u8DE1\u306E\u77F3\u6BB5",
      stage: "base",
      chainId: "nanahoshi-ladybug",
      traits: {
        mainColor: "\u304D\u3044\u308D",
        horns: 2,
        hornColor: "\u3042\u304B",
        ears: "\u5927\u304D\u3044",
        tail: "\u3057\u307E\u6A21\u69D8",
        wings: false,
        bodyShape: "\u3075\u3063\u304F\u3089",
        soundType: "bell",
        specialty: "\u3059\u3070\u3057\u3063\u3053\u3044",
        pattern: "spots"
      }
    },
    {
      id: "nanahoshi-ladybug-evolved",
      name: "\u307B\u3057\u307C\u3057\u30C6\u30F3\u30C8\u30A6\u30FB\u30A8\u30DC\u30EB",
      emoji: "\u2B50",
      landId: "oboeru",
      sheetFrame: 238,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-evolved/nanahoshi-ladybug-evolved.webp",
      title: "\u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F",
      description: "\u3057\u3093\u304B\u3057\u3066 \u305F\u304F\u307E\u3057\u304F\u306A\u3063\u305F \u307B\u3057\u307C\u3057\u30C6\u30F3\u30C8\u30A6\u30FB\u30A8\u30DC\u30EB\u3002\u3067\u3082 \u3084\u3055\u3057\u3055\u306F \u305D\u306E\u307E\u307E\u3002",
      favoriteSpot: "\u304A\u307C\u3048\u308B\u907A\u8DE1\u306E\u77F3\u6BB5",
      stage: "evolved",
      chainId: "nanahoshi-ladybug",
      traits: {
        mainColor: "\u307F\u3069\u308A",
        horns: 2,
        hornColor: "\u3042\u304B",
        ears: "\u5C0F\u3055\u3044",
        tail: "\u307E\u308B\u3044",
        wings: true,
        bodyShape: "\u4E38\u578B",
        soundType: "flute",
        specialty: "\u304A\u3064\u304B\u3044",
        pattern: "star"
      }
    },
    {
      id: "nanahoshi-ladybug-lastevo",
      name: "\u307B\u3057\u307C\u3057\u30C6\u30F3\u30C8\u30A6\u30FB\u30E9\u30B9\u30A8\u30DC",
      emoji: "\u2B50",
      landId: "oboeru",
      sheetFrame: 239,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-lastevo/nanahoshi-ladybug-lastevo.webp",
      title: "\u304B\u304C\u3084\u304F \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B",
      description: "\u307B\u3057\u307C\u3057\u30C6\u30F3\u30C8\u30A6\u306E \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B\u306E \u3059\u304C\u305F\u3002\u30D1\u30FC\u30AF\u3067\u3082 \u3081\u3063\u305F\u306B\u4F1A\u3048\u306A\u3044 \u3059\u3054\u3044\u30CA\u30D3\u30A2\u30F3\u3060\u3088\uFF01",
      favoriteSpot: "\u907A\u8DE1\u306E\u5E83\u5834",
      stage: "lastevo",
      chainId: "nanahoshi-ladybug",
      traits: {
        mainColor: "\u304D\u3044\u308D",
        horns: 1,
        hornColor: "\u3057\u308D",
        ears: "\u306A\u3057",
        tail: "\u9577\u3044",
        wings: false,
        bodyShape: "\u4E38\u578B",
        soundType: "bubble",
        specialty: "\u5909\u8EAB",
        pattern: "stripes"
      }
    },
    {
      id: "kuwagata-stag-beetle",
      name: "\u30AF\u30EF\u30AC\u30BF\u30DE\u30F3",
      emoji: "\u{1F388}",
      landId: "oboeru",
      sheetFrame: 240,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako/kuwagata-stag-beetle.webp",
      title: "\u307F\u3093\u306A\u306E\u4EBA\u6C17\u8005",
      description: "\u304A\u307C\u3048\u308B\u907A\u8DE1\u3067\u306E\u3093\u3073\u308A\u66AE\u3089\u3057\u3066\u3044\u308B \u30AF\u30EF\u30AC\u30BF\u30DE\u30F3\u3002\u306A\u3067\u3066\u3082\u3089\u3046\u306E\u304C\u5927\u597D\u304D\uFF01",
      favoriteSpot: "\u907A\u8DE1\u306E\u5854\u306E\u307E\u308F\u308A",
      stage: "base",
      chainId: "kuwagata-stag-beetle",
      traits: {
        mainColor: "\u3042\u304B",
        horns: 0,
        hornColor: "\u3042\u304B",
        ears: "\u306A\u3057",
        tail: "\u306A\u3057",
        wings: false,
        bodyShape: "\u4E38\u578B",
        soundType: "harp",
        specialty: "\u3059\u3070\u3057\u3063\u3053\u3044",
        pattern: "star"
      }
    },
    {
      id: "kuwagata-stag-beetle-evolved",
      name: "\u30AF\u30EF\u30AC\u30BF\u30DE\u30F3\u30FB\u30A8\u30DC\u30EB",
      emoji: "\u{1F43E}",
      landId: "oboeru",
      sheetFrame: 241,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-evolved/kuwagata-stag-beetle-evolved.webp",
      title: "\u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F",
      description: "\u3057\u3093\u304B\u3057\u3066 \u305F\u304F\u307E\u3057\u304F\u306A\u3063\u305F \u30AF\u30EF\u30AC\u30BF\u30DE\u30F3\u30FB\u30A8\u30DC\u30EB\u3002\u3067\u3082 \u3084\u3055\u3057\u3055\u306F \u305D\u306E\u307E\u307E\u3002",
      favoriteSpot: "\u907A\u8DE1\u306E\u5E83\u5834",
      stage: "evolved",
      chainId: "kuwagata-stag-beetle",
      traits: {
        mainColor: "\u3080\u3089\u3055\u304D",
        horns: 2,
        hornColor: "\u304D\u3044\u308D",
        ears: "\u5C0F\u3055\u3044",
        tail: "\u9577\u3044",
        wings: false,
        bodyShape: "\u3068\u304C\u308A",
        soundType: "bell",
        specialty: "\u5909\u8EAB",
        pattern: "star"
      }
    },
    {
      id: "kuwagata-stag-beetle-lastevo",
      name: "\u30AF\u30EF\u30AC\u30BF\u30DE\u30F3\u30FB\u30E9\u30B9\u30A8\u30DC",
      emoji: "\u{1F388}",
      landId: "oboeru",
      sheetFrame: 242,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-lastevo/kuwagata-stag-beetle-lastevo.webp",
      title: "\u304B\u304C\u3084\u304F \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B",
      description: "\u30AD\u30E9\u30AD\u30E9\u306B \u304B\u304C\u3084\u304F \u30AF\u30EF\u30AC\u30BF\u30DE\u30F3\u30FB\u30E9\u30B9\u30A8\u30DC\u3002\u4F1A\u3048\u305F\u3089 \u3068\u3063\u3066\u3082\u30E9\u30C3\u30AD\u30FC\uFF01",
      favoriteSpot: "\u907A\u8DE1\u306E\u5E83\u5834",
      stage: "lastevo",
      chainId: "kuwagata-stag-beetle",
      traits: {
        mainColor: "\u304D\u3044\u308D",
        horns: 2,
        hornColor: "\u3057\u308D",
        ears: "\u5927\u304D\u3044",
        tail: "\u9577\u3044",
        wings: true,
        bodyShape: "\u3075\u3063\u304F\u3089",
        soundType: "chirp",
        specialty: "\u97F3",
        pattern: "none"
      }
    },
    {
      id: "marshmallow-alpaca",
      name: "\u30DE\u30B7\u30E5\u30DE\u30ED\u30A2\u30EB\u30D1\u30AB",
      emoji: "\u{1F337}",
      landId: "kirikae",
      sheetFrame: 243,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako/marshmallow-alpaca.webp",
      title: "\u30AD\u30E9\u30AD\u30E9\u7B11\u9854\u306E\u306A\u304B\u307E",
      description: "\u30DE\u30B7\u30E5\u30DE\u30ED\u30A2\u30EB\u30D1\u30AB\u306F \u304D\u308A\u304B\u3048\u30B5\u30FC\u30AB\u30B9\u306E\u4EBA\u6C17\u8005\u3002\u898B\u3064\u3051\u305F\u3089 \u30BF\u30C3\u30D7\u3057\u3066\u3042\u3044\u3055\u3064\u3057\u3066\u306D\u3002",
      favoriteSpot: "\u30B5\u30FC\u30AB\u30B9\u306E\u661F\u3042\u304B\u308A\u30D9\u30F3\u30C1",
      stage: "base",
      chainId: "marshmallow-alpaca",
      traits: {
        mainColor: "\u304D\u3044\u308D",
        horns: 2,
        hornColor: "\u3057\u308D",
        ears: "\u5C0F\u3055\u3044",
        tail: "\u306A\u3057",
        wings: false,
        bodyShape: "\u4E38\u578B",
        soundType: "chirp",
        specialty: "\u5909\u8EAB",
        pattern: "star"
      }
    },
    {
      id: "marshmallow-alpaca-evolved",
      name: "\u30DE\u30B7\u30E5\u30DE\u30ED\u30A2\u30EB\u30D1\u30AB\u30FB\u30A8\u30DC\u30EB",
      emoji: "\u{1F31F}",
      landId: "kirikae",
      sheetFrame: 244,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-evolved/marshmallow-alpaca-evolved.webp",
      title: "\u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F",
      description: "\u30DE\u30B7\u30E5\u30DE\u30ED\u30A2\u30EB\u30D1\u30AB\u304C \u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F\u3002\u3082\u3063\u3068\u5143\u6C17\u3067\u3001\u3082\u3063\u3068\u30AD\u30E9\u30AD\u30E9\u306B\u306A\u3063\u305F\u3088\uFF01",
      favoriteSpot: "\u304D\u308A\u304B\u3048\u30B5\u30FC\u30AB\u30B9\u306E\u829D\u751F",
      stage: "evolved",
      chainId: "marshmallow-alpaca",
      traits: {
        mainColor: "\u3042\u304B",
        horns: 1,
        hornColor: "\u304D\u3044\u308D",
        ears: "\u5C0F\u3055\u3044",
        tail: "\u9577\u3044",
        wings: true,
        bodyShape: "\u4E38\u578B",
        soundType: "drum",
        specialty: "\u304A\u3064\u304B\u3044",
        pattern: "none"
      }
    },
    {
      id: "marshmallow-alpaca-lastevo",
      name: "\u30DE\u30B7\u30E5\u30DE\u30ED\u30A2\u30EB\u30D1\u30AB\u30FB\u30E9\u30B9\u30A8\u30DC",
      emoji: "\u{1F43E}",
      landId: "kirikae",
      sheetFrame: 245,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-lastevo/marshmallow-alpaca-lastevo.webp",
      title: "\u304B\u304C\u3084\u304F \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B",
      description: "\u30DE\u30B7\u30E5\u30DE\u30ED\u30A2\u30EB\u30D1\u30AB\u306E \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B\u306E \u3059\u304C\u305F\u3002\u30D1\u30FC\u30AF\u3067\u3082 \u3081\u3063\u305F\u306B\u4F1A\u3048\u306A\u3044 \u3059\u3054\u3044\u30CA\u30D3\u30A2\u30F3\u3060\u3088\uFF01",
      favoriteSpot: "\u30B5\u30FC\u30AB\u30B9\u306E\u661F\u3042\u304B\u308A\u30D9\u30F3\u30C1",
      stage: "lastevo",
      chainId: "marshmallow-alpaca",
      traits: {
        mainColor: "\u3042\u304A",
        horns: 0,
        hornColor: "\u304D\u3044\u308D",
        ears: "\u5C0F\u3055\u3044",
        tail: "\u306A\u3057",
        wings: true,
        bodyShape: "\u3068\u304C\u308A",
        soundType: "chirp",
        specialty: "\u304A\u3064\u304B\u3044",
        pattern: "none"
      }
    },
    {
      id: "nami-seagull",
      name: "\u306A\u307F\u30A6\u30DF\u30CD\u30B3",
      emoji: "\u{1F431}",
      landId: "mitsukeru",
      sheetFrame: 246,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako/nami-seagull.webp",
      title: "\u30AD\u30E9\u30AD\u30E9\u7B11\u9854\u306E\u306A\u304B\u307E",
      description: "\u306A\u307F\u30A6\u30DF\u30CD\u30B3\u306F \u307F\u3064\u3051\u308B\u68EE\u306E\u4EBA\u6C17\u8005\u3002\u898B\u3064\u3051\u305F\u3089 \u30BF\u30C3\u30D7\u3057\u3066\u3042\u3044\u3055\u3064\u3057\u3066\u306D\u3002",
      favoriteSpot: "\u68EE\u306E\u30A2\u30B9\u30EC\u30C1\u30C3\u30AF\u306E\u305D\u3070",
      stage: "base",
      chainId: "nami-seagull",
      traits: {
        mainColor: "\u30D4\u30F3\u30AF",
        horns: 2,
        hornColor: "\u3042\u304B",
        ears: "\u5C0F\u3055\u3044",
        tail: "\u9577\u3044",
        wings: false,
        bodyShape: "\u3068\u304C\u308A",
        soundType: "chirp",
        specialty: "\u304A\u3064\u304B\u3044",
        pattern: "stripes"
      }
    },
    {
      id: "nami-seagull-evolved",
      name: "\u306A\u307F\u30A6\u30DF\u30CD\u30B3\u30FB\u30A8\u30DC\u30EB",
      emoji: "\u{1F431}",
      landId: "mitsukeru",
      sheetFrame: 247,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-evolved/nami-seagull-evolved.webp",
      title: "\u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F",
      description: "\u306A\u307F\u30A6\u30DF\u30CD\u30B3\u304C \u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F\u3002\u3082\u3063\u3068\u5143\u6C17\u3067\u3001\u3082\u3063\u3068\u30AD\u30E9\u30AD\u30E9\u306B\u306A\u3063\u305F\u3088\uFF01",
      favoriteSpot: "\u68EE\u306E\u5927\u304D\u306A\u6728\u306E\u4E0B",
      stage: "evolved",
      chainId: "nami-seagull",
      traits: {
        mainColor: "\u307F\u3069\u308A",
        horns: 2,
        hornColor: "\u3042\u304B",
        ears: "\u5927\u304D\u3044",
        tail: "\u9577\u3044",
        wings: true,
        bodyShape: "\u3075\u3063\u304F\u3089",
        soundType: "chirp",
        specialty: "\u5909\u8EAB",
        pattern: "star"
      }
    },
    {
      id: "nami-seagull-lastevo",
      name: "\u306A\u307F\u30A6\u30DF\u30CD\u30B3\u30FB\u30E9\u30B9\u30A8\u30DC",
      emoji: "\u{1F431}",
      landId: "mitsukeru",
      sheetFrame: 248,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-lastevo/nami-seagull-lastevo.webp",
      title: "\u304B\u304C\u3084\u304F \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B",
      description: "\u30AD\u30E9\u30AD\u30E9\u306B \u304B\u304C\u3084\u304F \u306A\u307F\u30A6\u30DF\u30CD\u30B3\u30FB\u30E9\u30B9\u30A8\u30DC\u3002\u4F1A\u3048\u305F\u3089 \u3068\u3063\u3066\u3082\u30E9\u30C3\u30AD\u30FC\uFF01",
      favoriteSpot: "\u68EE\u306E\u30A2\u30B9\u30EC\u30C1\u30C3\u30AF\u306E\u305D\u3070",
      stage: "lastevo",
      chainId: "nami-seagull",
      traits: {
        mainColor: "\u304D\u3044\u308D",
        horns: 0,
        hornColor: "\u3057\u308D",
        ears: "\u5927\u304D\u3044",
        tail: "\u307E\u308B\u3044",
        wings: false,
        bodyShape: "\u3068\u304C\u308A",
        soundType: "marimba",
        specialty: "\u97F3",
        pattern: "spots"
      }
    },
    {
      id: "tanpopo-fluff-fairy",
      name: "\u305F\u3093\u307D\u307D\u30EF\u30BF\u30B2",
      emoji: "\u2728",
      landId: "kirikae",
      sheetFrame: 249,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako/tanpopo-fluff-fairy.webp",
      title: "\u30D1\u30FC\u30AF\u306E\u65B0\u3057\u3044\u3068\u3082\u3060\u3061",
      description: "\u305F\u3093\u307D\u307D\u30EF\u30BF\u30B2\u306F \u304D\u308A\u304B\u3048\u30B5\u30FC\u30AB\u30B9\u3067\u51FA\u4F1A\u3048\u308B\u30CA\u30D3\u30A2\u30F3\u3002\u3044\u3063\u3057\u3087\u306B\u904A\u3076\u3068 \u3068\u3063\u3066\u3082\u3088\u308D\u3053\u3076\u3088\u3002",
      favoriteSpot: "\u304D\u308A\u304B\u3048\u30B5\u30FC\u30AB\u30B9\u306E\u829D\u751F",
      stage: "base",
      chainId: "tanpopo-fluff-fairy",
      traits: {
        mainColor: "\u30D4\u30F3\u30AF",
        horns: 0,
        hornColor: "\u3042\u304B",
        ears: "\u306A\u3057",
        tail: "\u9577\u3044",
        wings: false,
        bodyShape: "\u3075\u3063\u304F\u3089",
        soundType: "boing",
        specialty: "\u304A\u3064\u304B\u3044",
        pattern: "stripes"
      }
    },
    {
      id: "tanpopo-fluff-fairy-evolved",
      name: "\u305F\u3093\u307D\u307D\u30EF\u30BF\u30B2\u30FB\u30A8\u30DC\u30EB",
      emoji: "\u{1F43E}",
      landId: "kirikae",
      sheetFrame: 250,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-evolved/tanpopo-fluff-fairy-evolved.webp",
      title: "\u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F",
      description: "\u3057\u3093\u304B\u3057\u3066 \u305F\u304F\u307E\u3057\u304F\u306A\u3063\u305F \u305F\u3093\u307D\u307D\u30EF\u30BF\u30B2\u30FB\u30A8\u30DC\u30EB\u3002\u3067\u3082 \u3084\u3055\u3057\u3055\u306F \u305D\u306E\u307E\u307E\u3002",
      favoriteSpot: "\u5927\u30B5\u30FC\u30AB\u30B9\u30C6\u30F3\u30C8\u306E\u524D",
      stage: "evolved",
      chainId: "tanpopo-fluff-fairy",
      traits: {
        mainColor: "\u304D\u3044\u308D",
        horns: 1,
        hornColor: "\u3057\u308D",
        ears: "\u5927\u304D\u3044",
        tail: "\u307E\u308B\u3044",
        wings: false,
        bodyShape: "\u3068\u304C\u308A",
        soundType: "harp",
        specialty: "\u304B\u304F\u308C\u3093\u307C",
        pattern: "none"
      }
    },
    {
      id: "tanpopo-fluff-fairy-lastevo",
      name: "\u305F\u3093\u307D\u307D\u30EF\u30BF\u30B2\u30FB\u30E9\u30B9\u30A8\u30DC",
      emoji: "\u{1F43E}",
      landId: "kirikae",
      sheetFrame: 251,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-lastevo/tanpopo-fluff-fairy-lastevo.webp",
      title: "\u304B\u304C\u3084\u304F \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B",
      description: "\u305F\u3093\u307D\u307D\u30EF\u30BF\u30B2\u306E \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B\u306E \u3059\u304C\u305F\u3002\u30D1\u30FC\u30AF\u3067\u3082 \u3081\u3063\u305F\u306B\u4F1A\u3048\u306A\u3044 \u3059\u3054\u3044\u30CA\u30D3\u30A2\u30F3\u3060\u3088\uFF01",
      favoriteSpot: "\u30B5\u30FC\u30AB\u30B9\u306E\u661F\u3042\u304B\u308A\u30D9\u30F3\u30C1",
      stage: "lastevo",
      chainId: "tanpopo-fluff-fairy",
      traits: {
        mainColor: "\u307F\u3069\u308A",
        horns: 1,
        hornColor: "\u3042\u304B",
        ears: "\u5927\u304D\u3044",
        tail: "\u306A\u3057",
        wings: true,
        bodyShape: "\u4E38\u578B",
        soundType: "flute",
        specialty: "\u5909\u8EAB",
        pattern: "star"
      }
    },
    {
      id: "hikari-butterfly",
      name: "\u3072\u304B\u308A\u30C1\u30E7\u30A6",
      emoji: "\u{1F98B}",
      landId: "oto",
      sheetFrame: 252,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako/hikari-butterfly.webp",
      title: "\u5143\u6C17\u3044\u3063\u3071\u3044\u306E\u306A\u304B\u307E",
      description: "\u3072\u304B\u308A\u30C1\u30E7\u30A6\u306F \u304A\u3068\u3082\u306E\u6D77\u3067\u51FA\u4F1A\u3048\u308B\u30CA\u30D3\u30A2\u30F3\u3002\u3044\u3063\u3057\u3087\u306B\u904A\u3076\u3068 \u3068\u3063\u3066\u3082\u3088\u308D\u3053\u3076\u3088\u3002",
      favoriteSpot: "\u304A\u3068\u3082\u306E\u6D77\u306E\u7802\u6D5C",
      stage: "base",
      chainId: "hikari-butterfly",
      traits: {
        mainColor: "\u307F\u3069\u308A",
        horns: 1,
        hornColor: "\u304D\u3044\u308D",
        ears: "\u5C0F\u3055\u3044",
        tail: "\u9577\u3044",
        wings: false,
        bodyShape: "\u3068\u304C\u308A",
        soundType: "marimba",
        specialty: "\u5909\u8EAB",
        pattern: "star"
      }
    },
    {
      id: "hikari-butterfly-evolved",
      name: "\u3072\u304B\u308A\u30C1\u30E7\u30A6\u30FB\u30A8\u30DC\u30EB",
      emoji: "\u{1F98B}",
      landId: "oto",
      sheetFrame: 253,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-evolved/hikari-butterfly-evolved.webp",
      title: "\u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F",
      description: "\u3072\u304B\u308A\u30C1\u30E7\u30A6\u304C \u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F\u3002\u3082\u3063\u3068\u5143\u6C17\u3067\u3001\u3082\u3063\u3068\u30AD\u30E9\u30AD\u30E9\u306B\u306A\u3063\u305F\u3088\uFF01",
      favoriteSpot: "\u97F3\u697D\u5802\u306E\u307E\u308F\u308A",
      stage: "evolved",
      chainId: "hikari-butterfly",
      traits: {
        mainColor: "\u307F\u3069\u308A",
        horns: 2,
        hornColor: "\u304D\u3044\u308D",
        ears: "\u5927\u304D\u3044",
        tail: "\u306A\u3057",
        wings: true,
        bodyShape: "\u3068\u304C\u308A",
        soundType: "marimba",
        specialty: "\u304A\u3064\u304B\u3044",
        pattern: "spots"
      }
    },
    {
      id: "hikari-butterfly-lastevo",
      name: "\u3072\u304B\u308A\u30C1\u30E7\u30A6\u30FB\u30E9\u30B9\u30A8\u30DC",
      emoji: "\u{1F98B}",
      landId: "oto",
      sheetFrame: 254,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-lastevo/hikari-butterfly-lastevo.webp",
      title: "\u304B\u304C\u3084\u304F \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B",
      description: "\u30AD\u30E9\u30AD\u30E9\u306B \u304B\u304C\u3084\u304F \u3072\u304B\u308A\u30C1\u30E7\u30A6\u30FB\u30E9\u30B9\u30A8\u30DC\u3002\u4F1A\u3048\u305F\u3089 \u3068\u3063\u3066\u3082\u30E9\u30C3\u30AD\u30FC\uFF01",
      favoriteSpot: "\u6D77\u306E\u3055\u3093\u3054\u30D9\u30F3\u30C1",
      stage: "lastevo",
      chainId: "hikari-butterfly",
      traits: {
        mainColor: "\u30D4\u30F3\u30AF",
        horns: 2,
        hornColor: "\u3057\u308D",
        ears: "\u5C0F\u3055\u3044",
        tail: "\u3057\u307E\u6A21\u69D8",
        wings: false,
        bodyShape: "\u4E38\u578B",
        soundType: "marimba",
        specialty: "\u304A\u3064\u304B\u3044",
        pattern: "star"
      }
    },
    {
      id: "yousei-shrimp",
      name: "\u3088\u3046\u305B\u3044\u30A8\u30D3",
      emoji: "\u{1F9DA}",
      landId: "mitsukeru",
      sheetFrame: 255,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako/yousei-shrimp.webp",
      title: "\u30AD\u30E9\u30AD\u30E9\u7B11\u9854\u306E\u306A\u304B\u307E",
      description: "\u3088\u3046\u305B\u3044\u30A8\u30D3\u306F \u307F\u3064\u3051\u308B\u68EE\u306E\u4EBA\u6C17\u8005\u3002\u898B\u3064\u3051\u305F\u3089 \u30BF\u30C3\u30D7\u3057\u3066\u3042\u3044\u3055\u3064\u3057\u3066\u306D\u3002",
      favoriteSpot: "\u68EE\u306E\u30A2\u30B9\u30EC\u30C1\u30C3\u30AF\u306E\u305D\u3070",
      stage: "base",
      chainId: "yousei-shrimp",
      traits: {
        mainColor: "\u3042\u304A",
        horns: 0,
        hornColor: "\u3042\u304B",
        ears: "\u5C0F\u3055\u3044",
        tail: "\u3057\u307E\u6A21\u69D8",
        wings: true,
        bodyShape: "\u3068\u304C\u308A",
        soundType: "drum",
        specialty: "\u5909\u8EAB",
        pattern: "spots"
      }
    },
    {
      id: "yousei-shrimp-evolved",
      name: "\u3088\u3046\u305B\u3044\u30A8\u30D3\u30FB\u30A8\u30DC\u30EB",
      emoji: "\u{1F9DA}",
      landId: "mitsukeru",
      sheetFrame: 256,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-evolved/yousei-shrimp-evolved.webp",
      title: "\u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F",
      description: "\u3057\u3093\u304B\u3057\u3066 \u305F\u304F\u307E\u3057\u304F\u306A\u3063\u305F \u3088\u3046\u305B\u3044\u30A8\u30D3\u30FB\u30A8\u30DC\u30EB\u3002\u3067\u3082 \u3084\u3055\u3057\u3055\u306F \u305D\u306E\u307E\u307E\u3002",
      favoriteSpot: "\u68EE\u306E\u30A2\u30B9\u30EC\u30C1\u30C3\u30AF\u306E\u305D\u3070",
      stage: "evolved",
      chainId: "yousei-shrimp",
      traits: {
        mainColor: "\u3042\u304B",
        horns: 0,
        hornColor: "\u3042\u304B",
        ears: "\u306A\u3057",
        tail: "\u306A\u3057",
        wings: true,
        bodyShape: "\u3075\u3063\u304F\u3089",
        soundType: "flute",
        specialty: "\u97F3",
        pattern: "stripes"
      }
    },
    {
      id: "yousei-shrimp-lastevo",
      name: "\u3088\u3046\u305B\u3044\u30A8\u30D3\u30FB\u30E9\u30B9\u30A8\u30DC",
      emoji: "\u{1F9DA}",
      landId: "mitsukeru",
      sheetFrame: 257,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-lastevo/yousei-shrimp-lastevo.webp",
      title: "\u304B\u304C\u3084\u304F \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B",
      description: "\u30AD\u30E9\u30AD\u30E9\u306B \u304B\u304C\u3084\u304F \u3088\u3046\u305B\u3044\u30A8\u30D3\u30FB\u30E9\u30B9\u30A8\u30DC\u3002\u4F1A\u3048\u305F\u3089 \u3068\u3063\u3066\u3082\u30E9\u30C3\u30AD\u30FC\uFF01",
      favoriteSpot: "\u307F\u3064\u3051\u308B\u68EE\u306E\u3072\u306A\u305F",
      stage: "lastevo",
      chainId: "yousei-shrimp",
      traits: {
        mainColor: "\u304D\u3044\u308D",
        horns: 1,
        hornColor: "\u304D\u3044\u308D",
        ears: "\u5C0F\u3055\u3044",
        tail: "\u9577\u3044",
        wings: true,
        bodyShape: "\u4E38\u578B",
        soundType: "harp",
        specialty: "\u97F3",
        pattern: "star"
      }
    },
    {
      id: "kaze-cheetah",
      name: "\u304B\u305C\u30C1\u30FC\u30BF\u30FC",
      emoji: "\u{1F343}",
      landId: "oboeru",
      sheetFrame: 258,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako/kaze-cheetah.webp",
      title: "\u307F\u3093\u306A\u306E\u4EBA\u6C17\u8005",
      description: "\u304A\u307C\u3048\u308B\u907A\u8DE1\u3067\u306E\u3093\u3073\u308A\u66AE\u3089\u3057\u3066\u3044\u308B \u304B\u305C\u30C1\u30FC\u30BF\u30FC\u3002\u306A\u3067\u3066\u3082\u3089\u3046\u306E\u304C\u5927\u597D\u304D\uFF01",
      favoriteSpot: "\u907A\u8DE1\u306E\u5854\u306E\u307E\u308F\u308A",
      stage: "base",
      chainId: "kaze-cheetah",
      traits: {
        mainColor: "\u3080\u3089\u3055\u304D",
        horns: 0,
        hornColor: "\u3042\u304B",
        ears: "\u5C0F\u3055\u3044",
        tail: "\u307E\u308B\u3044",
        wings: false,
        bodyShape: "\u3075\u3063\u304F\u3089",
        soundType: "bubble",
        specialty: "\u3059\u3070\u3057\u3063\u3053\u3044",
        pattern: "none"
      }
    },
    {
      id: "kaze-cheetah-evolved",
      name: "\u304B\u305C\u30C1\u30FC\u30BF\u30FC\u30FB\u30A8\u30DC\u30EB",
      emoji: "\u{1F343}",
      landId: "oboeru",
      sheetFrame: 259,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-evolved/kaze-cheetah-evolved.webp",
      title: "\u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F",
      description: "\u3057\u3093\u304B\u3057\u3066 \u305F\u304F\u307E\u3057\u304F\u306A\u3063\u305F \u304B\u305C\u30C1\u30FC\u30BF\u30FC\u30FB\u30A8\u30DC\u30EB\u3002\u3067\u3082 \u3084\u3055\u3057\u3055\u306F \u305D\u306E\u307E\u307E\u3002",
      favoriteSpot: "\u304A\u307C\u3048\u308B\u907A\u8DE1\u306E\u77F3\u6BB5",
      stage: "evolved",
      chainId: "kaze-cheetah",
      traits: {
        mainColor: "\u3042\u304A",
        horns: 0,
        hornColor: "\u3042\u304B",
        ears: "\u306A\u3057",
        tail: "\u3057\u307E\u6A21\u69D8",
        wings: true,
        bodyShape: "\u4E38\u578B",
        soundType: "drum",
        specialty: "\u304A\u3064\u304B\u3044",
        pattern: "star"
      }
    },
    {
      id: "kaze-cheetah-lastevo",
      name: "\u304B\u305C\u30C1\u30FC\u30BF\u30FC\u30FB\u30E9\u30B9\u30A8\u30DC",
      emoji: "\u{1F343}",
      landId: "oboeru",
      sheetFrame: 260,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-lastevo/kaze-cheetah-lastevo.webp",
      title: "\u304B\u304C\u3084\u304F \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B",
      description: "\u304B\u305C\u30C1\u30FC\u30BF\u30FC\u306E \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B\u306E \u3059\u304C\u305F\u3002\u30D1\u30FC\u30AF\u3067\u3082 \u3081\u3063\u305F\u306B\u4F1A\u3048\u306A\u3044 \u3059\u3054\u3044\u30CA\u30D3\u30A2\u30F3\u3060\u3088\uFF01",
      favoriteSpot: "\u907A\u8DE1\u306E\u5854\u306E\u307E\u308F\u308A",
      stage: "lastevo",
      chainId: "kaze-cheetah",
      traits: {
        mainColor: "\u3042\u304A",
        horns: 0,
        hornColor: "\u304D\u3044\u308D",
        ears: "\u5927\u304D\u3044",
        tail: "\u307E\u308B\u3044",
        wings: false,
        bodyShape: "\u3075\u3063\u304F\u3089",
        soundType: "drum",
        specialty: "\u97F3",
        pattern: "none"
      }
    },
    {
      id: "sumi-squid",
      name: "\u3059\u307F\u30A4\u30AB",
      emoji: "\u{1F43E}",
      landId: "oto",
      sheetFrame: 261,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako/sumi-squid.webp",
      title: "\u5143\u6C17\u3044\u3063\u3071\u3044\u306E\u306A\u304B\u307E",
      description: "\u3059\u307F\u30A4\u30AB\u306F \u304A\u3068\u3082\u306E\u6D77\u3067\u51FA\u4F1A\u3048\u308B\u30CA\u30D3\u30A2\u30F3\u3002\u3044\u3063\u3057\u3087\u306B\u904A\u3076\u3068 \u3068\u3063\u3066\u3082\u3088\u308D\u3053\u3076\u3088\u3002",
      favoriteSpot: "\u304A\u3068\u3082\u306E\u6D77\u306E\u7802\u6D5C",
      stage: "base",
      chainId: "sumi-squid",
      traits: {
        mainColor: "\u3080\u3089\u3055\u304D",
        horns: 2,
        hornColor: "\u3042\u304B",
        ears: "\u306A\u3057",
        tail: "\u307E\u308B\u3044",
        wings: true,
        bodyShape: "\u3075\u3063\u304F\u3089",
        soundType: "drum",
        specialty: "\u304A\u3064\u304B\u3044",
        pattern: "spots"
      }
    },
    {
      id: "sumi-squid-evolved",
      name: "\u3059\u307F\u30A4\u30AB\u30FB\u30A8\u30DC\u30EB",
      emoji: "\u{1F31F}",
      landId: "oto",
      sheetFrame: 262,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-evolved/sumi-squid-evolved.webp",
      title: "\u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F",
      description: "\u3057\u3093\u304B\u3057\u3066 \u305F\u304F\u307E\u3057\u304F\u306A\u3063\u305F \u3059\u307F\u30A4\u30AB\u30FB\u30A8\u30DC\u30EB\u3002\u3067\u3082 \u3084\u3055\u3057\u3055\u306F \u305D\u306E\u307E\u307E\u3002",
      favoriteSpot: "\u304A\u3068\u3082\u306E\u6D77\u306E\u7802\u6D5C",
      stage: "evolved",
      chainId: "sumi-squid",
      traits: {
        mainColor: "\u30D4\u30F3\u30AF",
        horns: 2,
        hornColor: "\u3042\u304B",
        ears: "\u5C0F\u3055\u3044",
        tail: "\u3057\u307E\u6A21\u69D8",
        wings: false,
        bodyShape: "\u4E38\u578B",
        soundType: "chirp",
        specialty: "\u304A\u3064\u304B\u3044",
        pattern: "stripes"
      }
    },
    {
      id: "sumi-squid-lastevo",
      name: "\u3059\u307F\u30A4\u30AB\u30FB\u30E9\u30B9\u30A8\u30DC",
      emoji: "\u{1F52E}",
      landId: "oto",
      sheetFrame: 263,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-lastevo/sumi-squid-lastevo.webp",
      title: "\u304B\u304C\u3084\u304F \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B",
      description: "\u3059\u307F\u30A4\u30AB\u306E \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B\u306E \u3059\u304C\u305F\u3002\u30D1\u30FC\u30AF\u3067\u3082 \u3081\u3063\u305F\u306B\u4F1A\u3048\u306A\u3044 \u3059\u3054\u3044\u30CA\u30D3\u30A2\u30F3\u3060\u3088\uFF01",
      favoriteSpot: "\u6D77\u306E\u3055\u3093\u3054\u30D9\u30F3\u30C1",
      stage: "lastevo",
      chainId: "sumi-squid",
      traits: {
        mainColor: "\u3080\u3089\u3055\u304D",
        horns: 0,
        hornColor: "\u304D\u3044\u308D",
        ears: "\u5C0F\u3055\u3044",
        tail: "\u307E\u308B\u3044",
        wings: false,
        bodyShape: "\u3075\u3063\u304F\u3089",
        soundType: "bubble",
        specialty: "\u3059\u3070\u3057\u3063\u3053\u3044",
        pattern: "stripes"
      }
    },
    {
      id: "yume-koala",
      name: "\u3086\u3081\u30B3\u30A2\u30E9",
      emoji: "\u{1F428}",
      landId: "hirameki",
      sheetFrame: 264,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako/yume-koala.webp",
      title: "\u307B\u306E\u307C\u306E\u30DE\u30A4\u30DA\u30FC\u30B9",
      description: "\u3086\u3081\u30B3\u30A2\u30E9\u306F \u3072\u3089\u3081\u304D\u5DE5\u623F\u306E\u4EBA\u6C17\u8005\u3002\u898B\u3064\u3051\u305F\u3089 \u30BF\u30C3\u30D7\u3057\u3066\u3042\u3044\u3055\u3064\u3057\u3066\u306D\u3002",
      favoriteSpot: "\u5DE5\u623F\u306E\u30D9\u30E9\u30F3\u30C0",
      stage: "base",
      chainId: "yume-koala",
      traits: {
        mainColor: "\u30D4\u30F3\u30AF",
        horns: 1,
        hornColor: "\u304D\u3044\u308D",
        ears: "\u5C0F\u3055\u3044",
        tail: "\u9577\u3044",
        wings: false,
        bodyShape: "\u3068\u304C\u308A",
        soundType: "bubble",
        specialty: "\u5909\u8EAB",
        pattern: "star"
      }
    },
    {
      id: "yume-koala-evolved",
      name: "\u3086\u3081\u30B3\u30A2\u30E9\u30FB\u30A8\u30DC\u30EB",
      emoji: "\u{1F428}",
      landId: "hirameki",
      sheetFrame: 265,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-evolved/yume-koala-evolved.webp",
      title: "\u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F",
      description: "\u3086\u3081\u30B3\u30A2\u30E9\u304C \u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F\u3002\u3082\u3063\u3068\u5143\u6C17\u3067\u3001\u3082\u3063\u3068\u30AD\u30E9\u30AD\u30E9\u306B\u306A\u3063\u305F\u3088\uFF01",
      favoriteSpot: "\u3072\u3089\u3081\u304D\u5DE5\u623F\u306E\u307E\u3048",
      stage: "evolved",
      chainId: "yume-koala",
      traits: {
        mainColor: "\u30D4\u30F3\u30AF",
        horns: 1,
        hornColor: "\u3042\u304B",
        ears: "\u5927\u304D\u3044",
        tail: "\u3057\u307E\u6A21\u69D8",
        wings: false,
        bodyShape: "\u4E38\u578B",
        soundType: "drum",
        specialty: "\u304A\u3064\u304B\u3044",
        pattern: "stripes"
      }
    },
    {
      id: "yume-koala-lastevo",
      name: "\u3086\u3081\u30B3\u30A2\u30E9\u30FB\u30E9\u30B9\u30A8\u30DC",
      emoji: "\u{1F428}",
      landId: "hirameki",
      sheetFrame: 266,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-lastevo/yume-koala-lastevo.webp",
      title: "\u304B\u304C\u3084\u304F \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B",
      description: "\u30AD\u30E9\u30AD\u30E9\u306B \u304B\u304C\u3084\u304F \u3086\u3081\u30B3\u30A2\u30E9\u30FB\u30E9\u30B9\u30A8\u30DC\u3002\u4F1A\u3048\u305F\u3089 \u3068\u3063\u3066\u3082\u30E9\u30C3\u30AD\u30FC\uFF01",
      favoriteSpot: "\u5DE5\u623F\u306E\u30D9\u30E9\u30F3\u30C0",
      stage: "lastevo",
      chainId: "yume-koala",
      traits: {
        mainColor: "\u3042\u304B",
        horns: 2,
        hornColor: "\u3057\u308D",
        ears: "\u306A\u3057",
        tail: "\u9577\u3044",
        wings: true,
        bodyShape: "\u3068\u304C\u308A",
        soundType: "marimba",
        specialty: "\u97F3",
        pattern: "spots"
      }
    },
    {
      id: "kamonohashi-platypus",
      name: "\u30DF\u30BA\u30CE\u30CF\u30B7",
      emoji: "\u{1F337}",
      landId: "mitsukeru",
      sheetFrame: 267,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako/kamonohashi-platypus.webp",
      title: "\u30AD\u30E9\u30AD\u30E9\u7B11\u9854\u306E\u306A\u304B\u307E",
      description: "\u30DF\u30BA\u30CE\u30CF\u30B7\u306F \u307F\u3064\u3051\u308B\u68EE\u306E\u4EBA\u6C17\u8005\u3002\u898B\u3064\u3051\u305F\u3089 \u30BF\u30C3\u30D7\u3057\u3066\u3042\u3044\u3055\u3064\u3057\u3066\u306D\u3002",
      favoriteSpot: "\u68EE\u306E\u30A2\u30B9\u30EC\u30C1\u30C3\u30AF\u306E\u305D\u3070",
      stage: "base",
      chainId: "kamonohashi-platypus",
      traits: {
        mainColor: "\u3042\u304B",
        horns: 0,
        hornColor: "\u304D\u3044\u308D",
        ears: "\u5927\u304D\u3044",
        tail: "\u307E\u308B\u3044",
        wings: true,
        bodyShape: "\u4E38\u578B",
        soundType: "flute",
        specialty: "\u97F3",
        pattern: "none"
      }
    },
    {
      id: "kamonohashi-platypus-evolved",
      name: "\u30DF\u30BA\u30CE\u30CF\u30B7\u30FB\u30A8\u30DC\u30EB",
      emoji: "\u{1F48E}",
      landId: "mitsukeru",
      sheetFrame: 268,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-evolved/kamonohashi-platypus-evolved.webp",
      title: "\u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F",
      description: "\u30DF\u30BA\u30CE\u30CF\u30B7\u304C \u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F\u3002\u3082\u3063\u3068\u5143\u6C17\u3067\u3001\u3082\u3063\u3068\u30AD\u30E9\u30AD\u30E9\u306B\u306A\u3063\u305F\u3088\uFF01",
      favoriteSpot: "\u68EE\u306E\u5927\u304D\u306A\u6728\u306E\u4E0B",
      stage: "evolved",
      chainId: "kamonohashi-platypus",
      traits: {
        mainColor: "\u3042\u304B",
        horns: 0,
        hornColor: "\u304D\u3044\u308D",
        ears: "\u5927\u304D\u3044",
        tail: "\u3057\u307E\u6A21\u69D8",
        wings: true,
        bodyShape: "\u4E38\u578B",
        soundType: "bubble",
        specialty: "\u5909\u8EAB",
        pattern: "spots"
      }
    },
    {
      id: "kamonohashi-platypus-lastevo",
      name: "\u30DF\u30BA\u30CE\u30CF\u30B7\u30FB\u30E9\u30B9\u30A8\u30DC",
      emoji: "\u{1F340}",
      landId: "mitsukeru",
      sheetFrame: 269,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-lastevo/kamonohashi-platypus-lastevo.webp",
      title: "\u304B\u304C\u3084\u304F \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B",
      description: "\u30AD\u30E9\u30AD\u30E9\u306B \u304B\u304C\u3084\u304F \u30DF\u30BA\u30CE\u30CF\u30B7\u30FB\u30E9\u30B9\u30A8\u30DC\u3002\u4F1A\u3048\u305F\u3089 \u3068\u3063\u3066\u3082\u30E9\u30C3\u30AD\u30FC\uFF01",
      favoriteSpot: "\u68EE\u306E\u5927\u304D\u306A\u6728\u306E\u4E0B",
      stage: "lastevo",
      chainId: "kamonohashi-platypus",
      traits: {
        mainColor: "\u30D4\u30F3\u30AF",
        horns: 2,
        hornColor: "\u3042\u304B",
        ears: "\u306A\u3057",
        tail: "\u306A\u3057",
        wings: false,
        bodyShape: "\u3075\u3063\u304F\u3089",
        soundType: "boing",
        specialty: "\u97F3",
        pattern: "spots"
      }
    },
    {
      id: "tane-hamster",
      name: "\u305F\u306D\u30CF\u30E0\u30B9\u30BF\u30FC",
      emoji: "\u2B50",
      landId: "ugokasu",
      sheetFrame: 270,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako/tane-hamster.webp",
      title: "\u30D1\u30FC\u30AF\u306E\u65B0\u3057\u3044\u3068\u3082\u3060\u3061",
      description: "\u305F\u306D\u30CF\u30E0\u30B9\u30BF\u30FC\u306F \u3046\u3054\u304D\u306E\u5CF6\u3067\u51FA\u4F1A\u3048\u308B\u30CA\u30D3\u30A2\u30F3\u3002\u3044\u3063\u3057\u3087\u306B\u904A\u3076\u3068 \u3068\u3063\u3066\u3082\u3088\u308D\u3053\u3076\u3088\u3002",
      favoriteSpot: "\u3046\u3054\u304D\u306E\u5CF6\u306E\u4E18\u306E\u3046\u3048",
      stage: "base",
      chainId: "tane-hamster",
      traits: {
        mainColor: "\u3042\u304A",
        horns: 1,
        hornColor: "\u3057\u308D",
        ears: "\u5927\u304D\u3044",
        tail: "\u3057\u307E\u6A21\u69D8",
        wings: false,
        bodyShape: "\u3075\u3063\u304F\u3089",
        soundType: "flute",
        specialty: "\u304B\u304F\u308C\u3093\u307C",
        pattern: "none"
      }
    },
    {
      id: "tane-hamster-evolved",
      name: "\u305F\u306D\u30CF\u30E0\u30B9\u30BF\u30FC\u30FB\u30A8\u30DC\u30EB",
      emoji: "\u2B50",
      landId: "ugokasu",
      sheetFrame: 271,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-evolved/tane-hamster-evolved.webp",
      title: "\u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F",
      description: "\u3057\u3093\u304B\u3057\u3066 \u305F\u304F\u307E\u3057\u304F\u306A\u3063\u305F \u305F\u306D\u30CF\u30E0\u30B9\u30BF\u30FC\u30FB\u30A8\u30DC\u30EB\u3002\u3067\u3082 \u3084\u3055\u3057\u3055\u306F \u305D\u306E\u307E\u307E\u3002",
      favoriteSpot: "\u7A7A\u4E2D\u5EAD\u5712\u306E\u82B1\u30A2\u30FC\u30C1",
      stage: "evolved",
      chainId: "tane-hamster",
      traits: {
        mainColor: "\u30D4\u30F3\u30AF",
        horns: 2,
        hornColor: "\u3057\u308D",
        ears: "\u5C0F\u3055\u3044",
        tail: "\u3057\u307E\u6A21\u69D8",
        wings: true,
        bodyShape: "\u3068\u304C\u308A",
        soundType: "chirp",
        specialty: "\u304B\u304F\u308C\u3093\u307C",
        pattern: "star"
      }
    },
    {
      id: "tane-hamster-lastevo",
      name: "\u305F\u306D\u30CF\u30E0\u30B9\u30BF\u30FC\u30FB\u30E9\u30B9\u30A8\u30DC",
      emoji: "\u2B50",
      landId: "ugokasu",
      sheetFrame: 272,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-lastevo/tane-hamster-lastevo.webp",
      title: "\u304B\u304C\u3084\u304F \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B",
      description: "\u305F\u306D\u30CF\u30E0\u30B9\u30BF\u30FC\u306E \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B\u306E \u3059\u304C\u305F\u3002\u30D1\u30FC\u30AF\u3067\u3082 \u3081\u3063\u305F\u306B\u4F1A\u3048\u306A\u3044 \u3059\u3054\u3044\u30CA\u30D3\u30A2\u30F3\u3060\u3088\uFF01",
      favoriteSpot: "\u3046\u3054\u304D\u306E\u5CF6\u306E\u4E18\u306E\u3046\u3048",
      stage: "lastevo",
      chainId: "tane-hamster",
      traits: {
        mainColor: "\u3080\u3089\u3055\u304D",
        horns: 2,
        hornColor: "\u3042\u304B",
        ears: "\u5C0F\u3055\u3044",
        tail: "\u307E\u308B\u3044",
        wings: false,
        bodyShape: "\u3075\u3063\u304F\u3089",
        soundType: "harp",
        specialty: "\u304B\u304F\u308C\u3093\u307C",
        pattern: "spots"
      }
    },
    {
      id: "yuyake-flamingo",
      name: "\u3086\u3046\u3084\u3051\u30D5\u30E9\u30DF\u30F3\u30B4",
      emoji: "\u{1F43E}",
      landId: "kirikae",
      sheetFrame: 273,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako/yuyake-flamingo.webp",
      title: "\u307B\u306E\u307C\u306E\u30DE\u30A4\u30DA\u30FC\u30B9",
      description: "\u3086\u3046\u3084\u3051\u30D5\u30E9\u30DF\u30F3\u30B4\u306F \u304D\u308A\u304B\u3048\u30B5\u30FC\u30AB\u30B9\u306E\u4EBA\u6C17\u8005\u3002\u898B\u3064\u3051\u305F\u3089 \u30BF\u30C3\u30D7\u3057\u3066\u3042\u3044\u3055\u3064\u3057\u3066\u306D\u3002",
      favoriteSpot: "\u30B5\u30FC\u30AB\u30B9\u306E\u661F\u3042\u304B\u308A\u30D9\u30F3\u30C1",
      stage: "base",
      chainId: "yuyake-flamingo",
      traits: {
        mainColor: "\u304D\u3044\u308D",
        horns: 1,
        hornColor: "\u3042\u304B",
        ears: "\u5C0F\u3055\u3044",
        tail: "\u3057\u307E\u6A21\u69D8",
        wings: false,
        bodyShape: "\u3075\u3063\u304F\u3089",
        soundType: "bell",
        specialty: "\u304B\u304F\u308C\u3093\u307C",
        pattern: "spots"
      }
    },
    {
      id: "yuyake-flamingo-evolved",
      name: "\u3086\u3046\u3084\u3051\u30D5\u30E9\u30DF\u30F3\u30B4\u30FB\u30A8\u30DC\u30EB",
      emoji: "\u{1F337}",
      landId: "kirikae",
      sheetFrame: 274,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-evolved/yuyake-flamingo-evolved.webp",
      title: "\u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F",
      description: "\u3086\u3046\u3084\u3051\u30D5\u30E9\u30DF\u30F3\u30B4\u304C \u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F\u3002\u3082\u3063\u3068\u5143\u6C17\u3067\u3001\u3082\u3063\u3068\u30AD\u30E9\u30AD\u30E9\u306B\u306A\u3063\u305F\u3088\uFF01",
      favoriteSpot: "\u30B5\u30FC\u30AB\u30B9\u306E\u661F\u3042\u304B\u308A\u30D9\u30F3\u30C1",
      stage: "evolved",
      chainId: "yuyake-flamingo",
      traits: {
        mainColor: "\u304D\u3044\u308D",
        horns: 1,
        hornColor: "\u304D\u3044\u308D",
        ears: "\u5C0F\u3055\u3044",
        tail: "\u307E\u308B\u3044",
        wings: true,
        bodyShape: "\u3075\u3063\u304F\u3089",
        soundType: "bubble",
        specialty: "\u304B\u304F\u308C\u3093\u307C",
        pattern: "star"
      }
    },
    {
      id: "yuyake-flamingo-lastevo",
      name: "\u3086\u3046\u3084\u3051\u30D5\u30E9\u30DF\u30F3\u30B4\u30FB\u30E9\u30B9\u30A8\u30DC",
      emoji: "\u{1F48E}",
      landId: "kirikae",
      sheetFrame: 275,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-lastevo/yuyake-flamingo-lastevo.webp",
      title: "\u304B\u304C\u3084\u304F \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B",
      description: "\u30AD\u30E9\u30AD\u30E9\u306B \u304B\u304C\u3084\u304F \u3086\u3046\u3084\u3051\u30D5\u30E9\u30DF\u30F3\u30B4\u30FB\u30E9\u30B9\u30A8\u30DC\u3002\u4F1A\u3048\u305F\u3089 \u3068\u3063\u3066\u3082\u30E9\u30C3\u30AD\u30FC\uFF01",
      favoriteSpot: "\u30B5\u30FC\u30AB\u30B9\u306E\u661F\u3042\u304B\u308A\u30D9\u30F3\u30C1",
      stage: "lastevo",
      chainId: "yuyake-flamingo",
      traits: {
        mainColor: "\u3042\u304A",
        horns: 0,
        hornColor: "\u3042\u304B",
        ears: "\u306A\u3057",
        tail: "\u9577\u3044",
        wings: true,
        bodyShape: "\u3075\u3063\u304F\u3089",
        soundType: "bell",
        specialty: "\u97F3",
        pattern: "spots"
      }
    },
    {
      id: "taiyo-meerkat",
      name: "\u305F\u3044\u3088\u3046\u30DF\u30FC\u30A2\u30AD\u30E3\u30C3\u30C8",
      emoji: "\u{1F431}",
      landId: "hirameki",
      sheetFrame: 276,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako/taiyo-meerkat.webp",
      title: "\u307B\u306E\u307C\u306E\u30DE\u30A4\u30DA\u30FC\u30B9",
      description: "\u305F\u3044\u3088\u3046\u30DF\u30FC\u30A2\u30AD\u30E3\u30C3\u30C8\u306F \u3072\u3089\u3081\u304D\u5DE5\u623F\u306E\u4EBA\u6C17\u8005\u3002\u898B\u3064\u3051\u305F\u3089 \u30BF\u30C3\u30D7\u3057\u3066\u3042\u3044\u3055\u3064\u3057\u3066\u306D\u3002",
      favoriteSpot: "\u5DE5\u623F\u306E\u30D9\u30E9\u30F3\u30C0",
      stage: "base",
      chainId: "taiyo-meerkat",
      traits: {
        mainColor: "\u30D4\u30F3\u30AF",
        horns: 1,
        hornColor: "\u304D\u3044\u308D",
        ears: "\u5C0F\u3055\u3044",
        tail: "\u9577\u3044",
        wings: true,
        bodyShape: "\u3075\u3063\u304F\u3089",
        soundType: "drum",
        specialty: "\u304A\u3064\u304B\u3044",
        pattern: "stripes"
      }
    },
    {
      id: "taiyo-meerkat-evolved",
      name: "\u305F\u3044\u3088\u3046\u30DF\u30FC\u30A2\u30AD\u30E3\u30C3\u30C8\u30FB\u30A8\u30DC\u30EB",
      emoji: "\u{1F431}",
      landId: "hirameki",
      sheetFrame: 277,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-evolved/taiyo-meerkat-evolved.webp",
      title: "\u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F",
      description: "\u3057\u3093\u304B\u3057\u3066 \u305F\u304F\u307E\u3057\u304F\u306A\u3063\u305F \u305F\u3044\u3088\u3046\u30DF\u30FC\u30A2\u30AD\u30E3\u30C3\u30C8\u30FB\u30A8\u30DC\u30EB\u3002\u3067\u3082 \u3084\u3055\u3057\u3055\u306F \u305D\u306E\u307E\u307E\u3002",
      favoriteSpot: "\u3072\u3089\u3081\u304D\u5DE5\u623F\u306E\u307E\u3048",
      stage: "evolved",
      chainId: "taiyo-meerkat",
      traits: {
        mainColor: "\u3080\u3089\u3055\u304D",
        horns: 1,
        hornColor: "\u3042\u304B",
        ears: "\u5927\u304D\u3044",
        tail: "\u9577\u3044",
        wings: false,
        bodyShape: "\u3068\u304C\u308A",
        soundType: "marimba",
        specialty: "\u304B\u304F\u308C\u3093\u307C",
        pattern: "star"
      }
    },
    {
      id: "taiyo-meerkat-lastevo",
      name: "\u305F\u3044\u3088\u3046\u30DF\u30FC\u30A2\u30AD\u30E3\u30C3\u30C8\u30FB\u30E9\u30B9\u30A8\u30DC",
      emoji: "\u{1F431}",
      landId: "hirameki",
      sheetFrame: 278,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-lastevo/taiyo-meerkat-lastevo.webp",
      title: "\u304B\u304C\u3084\u304F \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B",
      description: "\u305F\u3044\u3088\u3046\u30DF\u30FC\u30A2\u30AD\u30E3\u30C3\u30C8\u306E \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B\u306E \u3059\u304C\u305F\u3002\u30D1\u30FC\u30AF\u3067\u3082 \u3081\u3063\u305F\u306B\u4F1A\u3048\u306A\u3044 \u3059\u3054\u3044\u30CA\u30D3\u30A2\u30F3\u3060\u3088\uFF01",
      favoriteSpot: "\u5DE5\u623F\u306E\u30D9\u30E9\u30F3\u30C0",
      stage: "lastevo",
      chainId: "taiyo-meerkat",
      traits: {
        mainColor: "\u30D4\u30F3\u30AF",
        horns: 0,
        hornColor: "\u3042\u304B",
        ears: "\u5927\u304D\u3044",
        tail: "\u306A\u3057",
        wings: false,
        bodyShape: "\u3068\u304C\u308A",
        soundType: "harp",
        specialty: "\u5909\u8EAB",
        pattern: "stripes"
      }
    },
    {
      id: "onsen-capybara",
      name: "\u304A\u3093\u305B\u3093\u30AB\u30D4\u30D0\u30E9",
      emoji: "\u{1F43E}",
      landId: "ugokasu",
      sheetFrame: 279,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako/onsen-capybara.webp",
      title: "\u5143\u6C17\u3044\u3063\u3071\u3044\u306E\u306A\u304B\u307E",
      description: "\u304A\u3093\u305B\u3093\u30AB\u30D4\u30D0\u30E9\u306F \u3046\u3054\u304D\u306E\u5CF6\u3067\u51FA\u4F1A\u3048\u308B\u30CA\u30D3\u30A2\u30F3\u3002\u3044\u3063\u3057\u3087\u306B\u904A\u3076\u3068 \u3068\u3063\u3066\u3082\u3088\u308D\u3053\u3076\u3088\u3002",
      favoriteSpot: "\u3046\u3054\u304D\u306E\u5CF6\u306E\u4E18\u306E\u3046\u3048",
      stage: "base",
      chainId: "onsen-capybara",
      traits: {
        mainColor: "\u30D4\u30F3\u30AF",
        horns: 2,
        hornColor: "\u3057\u308D",
        ears: "\u5C0F\u3055\u3044",
        tail: "\u307E\u308B\u3044",
        wings: true,
        bodyShape: "\u4E38\u578B",
        soundType: "harp",
        specialty: "\u304A\u3064\u304B\u3044",
        pattern: "spots"
      }
    },
    {
      id: "onsen-capybara-evolved",
      name: "\u304A\u3093\u305B\u3093\u30AB\u30D4\u30D0\u30E9\u30FB\u30A8\u30DC\u30EB",
      emoji: "\u{1F340}",
      landId: "ugokasu",
      sheetFrame: 280,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-evolved/onsen-capybara-evolved.webp",
      title: "\u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F",
      description: "\u304A\u3093\u305B\u3093\u30AB\u30D4\u30D0\u30E9\u304C \u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F\u3002\u3082\u3063\u3068\u5143\u6C17\u3067\u3001\u3082\u3063\u3068\u30AD\u30E9\u30AD\u30E9\u306B\u306A\u3063\u305F\u3088\uFF01",
      favoriteSpot: "\u7A7A\u4E2D\u5EAD\u5712\u306E\u82B1\u30A2\u30FC\u30C1",
      stage: "evolved",
      chainId: "onsen-capybara",
      traits: {
        mainColor: "\u3080\u3089\u3055\u304D",
        horns: 1,
        hornColor: "\u3057\u308D",
        ears: "\u306A\u3057",
        tail: "\u9577\u3044",
        wings: true,
        bodyShape: "\u3075\u3063\u304F\u3089",
        soundType: "harp",
        specialty: "\u304A\u3064\u304B\u3044",
        pattern: "spots"
      }
    },
    {
      id: "onsen-capybara-lastevo",
      name: "\u304A\u3093\u305B\u3093\u30AB\u30D4\u30D0\u30E9\u30FB\u30E9\u30B9\u30A8\u30DC",
      emoji: "\u{1F31F}",
      landId: "ugokasu",
      sheetFrame: 281,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-lastevo/onsen-capybara-lastevo.webp",
      title: "\u304B\u304C\u3084\u304F \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B",
      description: "\u30AD\u30E9\u30AD\u30E9\u306B \u304B\u304C\u3084\u304F \u304A\u3093\u305B\u3093\u30AB\u30D4\u30D0\u30E9\u30FB\u30E9\u30B9\u30A8\u30DC\u3002\u4F1A\u3048\u305F\u3089 \u3068\u3063\u3066\u3082\u30E9\u30C3\u30AD\u30FC\uFF01",
      favoriteSpot: "\u7A7A\u4E2D\u5EAD\u5712\u306E\u82B1\u30A2\u30FC\u30C1",
      stage: "lastevo",
      chainId: "onsen-capybara",
      traits: {
        mainColor: "\u30D4\u30F3\u30AF",
        horns: 2,
        hornColor: "\u3057\u308D",
        ears: "\u306A\u3057",
        tail: "\u9577\u3044",
        wings: false,
        bodyShape: "\u3068\u304C\u308A",
        soundType: "drum",
        specialty: "\u304B\u304F\u308C\u3093\u307C",
        pattern: "none"
      }
    },
    {
      id: "korogari-armadillo",
      name: "\u3053\u308D\u304C\u308A\u30A2\u30EB\u30DE\u30B8\u30ED",
      emoji: "\u{1F388}",
      landId: "oto",
      sheetFrame: 282,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako/korogari-armadillo.webp",
      title: "\u5143\u6C17\u3044\u3063\u3071\u3044\u306E\u306A\u304B\u307E",
      description: "\u3053\u308D\u304C\u308A\u30A2\u30EB\u30DE\u30B8\u30ED\u306F \u304A\u3068\u3082\u306E\u6D77\u3067\u51FA\u4F1A\u3048\u308B\u30CA\u30D3\u30A2\u30F3\u3002\u3044\u3063\u3057\u3087\u306B\u904A\u3076\u3068 \u3068\u3063\u3066\u3082\u3088\u308D\u3053\u3076\u3088\u3002",
      favoriteSpot: "\u304A\u3068\u3082\u306E\u6D77\u306E\u7802\u6D5C",
      stage: "base",
      chainId: "korogari-armadillo",
      traits: {
        mainColor: "\u3080\u3089\u3055\u304D",
        horns: 2,
        hornColor: "\u3057\u308D",
        ears: "\u5C0F\u3055\u3044",
        tail: "\u307E\u308B\u3044",
        wings: false,
        bodyShape: "\u4E38\u578B",
        soundType: "boing",
        specialty: "\u304B\u304F\u308C\u3093\u307C",
        pattern: "star"
      }
    },
    {
      id: "korogari-armadillo-evolved",
      name: "\u3053\u308D\u304C\u308A\u30A2\u30EB\u30DE\u30B8\u30ED\u30FB\u30A8\u30DC\u30EB",
      emoji: "\u{1F388}",
      landId: "oto",
      sheetFrame: 283,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-evolved/korogari-armadillo-evolved.webp",
      title: "\u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F",
      description: "\u3057\u3093\u304B\u3057\u3066 \u305F\u304F\u307E\u3057\u304F\u306A\u3063\u305F \u3053\u308D\u304C\u308A\u30A2\u30EB\u30DE\u30B8\u30ED\u30FB\u30A8\u30DC\u30EB\u3002\u3067\u3082 \u3084\u3055\u3057\u3055\u306F \u305D\u306E\u307E\u307E\u3002",
      favoriteSpot: "\u6D77\u306E\u3055\u3093\u3054\u30D9\u30F3\u30C1",
      stage: "evolved",
      chainId: "korogari-armadillo",
      traits: {
        mainColor: "\u307F\u3069\u308A",
        horns: 0,
        hornColor: "\u3057\u308D",
        ears: "\u5C0F\u3055\u3044",
        tail: "\u307E\u308B\u3044",
        wings: true,
        bodyShape: "\u3068\u304C\u308A",
        soundType: "drum",
        specialty: "\u97F3",
        pattern: "stripes"
      }
    },
    {
      id: "korogari-armadillo-lastevo",
      name: "\u3053\u308D\u304C\u308A\u30A2\u30EB\u30DE\u30B8\u30ED\u30FB\u30E9\u30B9\u30A8\u30DC",
      emoji: "\u{1F340}",
      landId: "oto",
      sheetFrame: 284,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/zako-lastevo/korogari-armadillo-lastevo.webp",
      title: "\u304B\u304C\u3084\u304F \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B",
      description: "\u3053\u308D\u304C\u308A\u30A2\u30EB\u30DE\u30B8\u30ED\u306E \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B\u306E \u3059\u304C\u305F\u3002\u30D1\u30FC\u30AF\u3067\u3082 \u3081\u3063\u305F\u306B\u4F1A\u3048\u306A\u3044 \u3059\u3054\u3044\u30CA\u30D3\u30A2\u30F3\u3060\u3088\uFF01",
      favoriteSpot: "\u304A\u3068\u3082\u306E\u6D77\u306E\u7802\u6D5C",
      stage: "lastevo",
      chainId: "korogari-armadillo",
      traits: {
        mainColor: "\u3042\u304A",
        horns: 2,
        hornColor: "\u304D\u3044\u308D",
        ears: "\u5927\u304D\u3044",
        tail: "\u307E\u308B\u3044",
        wings: false,
        bodyShape: "\u3068\u304C\u308A",
        soundType: "boing",
        specialty: "\u3059\u3070\u3057\u3063\u3053\u3044",
        pattern: "spots"
      }
    },
    {
      id: "aqua-slime-king",
      name: "\u30A2\u30AF\u30A2\u30B9\u30E9\u30A4\u30E0\u738B",
      emoji: "\u{1FAE7}",
      landId: "kirikae",
      sheetFrame: 285,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/boss/aqua-slime-king.webp",
      title: "\u304D\u308A\u304B\u3048\u30B5\u30FC\u30AB\u30B9\u306E\u30DC\u30B9",
      description: "\u304D\u308A\u304B\u3048\u30B5\u30FC\u30AB\u30B9\u306E\u30DC\u30B9\u3001\u30A2\u30AF\u30A2\u30B9\u30E9\u30A4\u30E0\u738B\u3002\u30DC\u30B9\u3061\u3087\u3046\u305B\u3093\u3067 \u3059\u3054\u3055\u3092\u898B\u305B\u308B\u3068\u3001\u306A\u304B\u307E\u306B\u306A\u3063\u3066\u304F\u308C\u308B\u3088\u3002\u3084\u3055\u3057\u304F\u3066 \u307F\u3093\u306A\u306E\u4EBA\u6C17\u8005\u3002",
      favoriteSpot: "\u5927\u30B5\u30FC\u30AB\u30B9\u30C6\u30F3\u30C8\u306E\u524D",
      stage: "boss",
      chainId: "aqua-slime-king",
      traits: {
        mainColor: "\u304D\u3044\u308D",
        horns: 0,
        hornColor: "\u3042\u304B",
        ears: "\u5927\u304D\u3044",
        tail: "\u3057\u307E\u6A21\u69D8",
        wings: false,
        bodyShape: "\u4E38\u578B",
        soundType: "drum",
        specialty: "\u97F3",
        pattern: "star"
      }
    },
    {
      id: "bakuretsu-boar",
      name: "\u3070\u304F\u308C\u3064\u30A4\u30CE\u30B7\u30B7",
      emoji: "\u{1F417}",
      landId: "kirikae",
      sheetFrame: 286,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/boss/bakuretsu-boar.webp",
      title: "\u304D\u308A\u304B\u3048\u30B5\u30FC\u30AB\u30B9\u306E\u30DC\u30B9",
      description: "\u304D\u308A\u304B\u3048\u30B5\u30FC\u30AB\u30B9\u306E\u30DC\u30B9\u3001\u3070\u304F\u308C\u3064\u30A4\u30CE\u30B7\u30B7\u3002\u30DC\u30B9\u3061\u3087\u3046\u305B\u3093\u3067 \u3059\u3054\u3055\u3092\u898B\u305B\u308B\u3068\u3001\u306A\u304B\u307E\u306B\u306A\u3063\u3066\u304F\u308C\u308B\u3088\u3002\u3084\u3055\u3057\u304F\u3066 \u307F\u3093\u306A\u306E\u4EBA\u6C17\u8005\u3002",
      favoriteSpot: "\u5927\u30B5\u30FC\u30AB\u30B9\u30C6\u30F3\u30C8\u306E\u524D",
      stage: "boss",
      chainId: "bakuretsu-boar",
      traits: {
        mainColor: "\u3042\u304B",
        horns: 0,
        hornColor: "\u3042\u304B",
        ears: "\u5C0F\u3055\u3044",
        tail: "\u306A\u3057",
        wings: true,
        bodyShape: "\u3075\u3063\u304F\u3089",
        soundType: "boing",
        specialty: "\u304A\u3064\u304B\u3044",
        pattern: "spots"
      }
    },
    {
      id: "crystal-golem",
      name: "\u30AF\u30EA\u30B9\u30BF\u30EB\u30B4\u30FC\u30EC\u30E0",
      emoji: "\u{1F43F}\uFE0F",
      landId: "ugokasu",
      sheetFrame: 287,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/boss/crystal-golem.webp",
      title: "\u3046\u3054\u304D\u306E\u5CF6\u306E\u30DC\u30B9",
      description: "\u3046\u3054\u304D\u306E\u5CF6\u306E\u30DC\u30B9\u3001\u30AF\u30EA\u30B9\u30BF\u30EB\u30B4\u30FC\u30EC\u30E0\u3002\u30DC\u30B9\u3061\u3087\u3046\u305B\u3093\u3067 \u3059\u3054\u3055\u3092\u898B\u305B\u308B\u3068\u3001\u306A\u304B\u307E\u306B\u306A\u3063\u3066\u304F\u308C\u308B\u3088\u3002\u3084\u3055\u3057\u304F\u3066 \u307F\u3093\u306A\u306E\u4EBA\u6C17\u8005\u3002",
      favoriteSpot: "\u7A7A\u4E2D\u5EAD\u5712\u306E\u82B1\u30A2\u30FC\u30C1",
      stage: "boss",
      chainId: "crystal-golem",
      traits: {
        mainColor: "\u3042\u304B",
        horns: 0,
        hornColor: "\u3057\u308D",
        ears: "\u5C0F\u3055\u3044",
        tail: "\u306A\u3057",
        wings: true,
        bodyShape: "\u4E38\u578B",
        soundType: "marimba",
        specialty: "\u3059\u3070\u3057\u3063\u3053\u3044",
        pattern: "none"
      }
    },
    {
      id: "forest-horn-king",
      name: "\u68EE\u306E\u30DB\u30FC\u30F3\u30AD\u30F3\u30B0",
      emoji: "\u{1F43E}",
      landId: "ugokasu",
      sheetFrame: 288,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/boss/forest-horn-king.webp",
      title: "\u3046\u3054\u304D\u306E\u5CF6\u306E\u30DC\u30B9",
      description: "\u68EE\u306E\u30DB\u30FC\u30F3\u30AD\u30F3\u30B0\u306F \u3046\u3054\u304D\u306E\u5CF6\u3092\u307E\u3082\u308B \u30DC\u30B9\u3002\u52DD\u8CA0\u306B\u52DD\u3064\u3068 \u30D1\u30FC\u30AF\u306E\u306A\u304B\u307E\u306B \u306A\u3063\u3066\u304F\u308C\u308B\u3088\uFF01",
      favoriteSpot: "\u3046\u3054\u304D\u306E\u5CF6\u306E\u4E18\u306E\u3046\u3048",
      stage: "boss",
      chainId: "forest-horn-king",
      traits: {
        mainColor: "\u3080\u3089\u3055\u304D",
        horns: 1,
        hornColor: "\u304D\u3044\u308D",
        ears: "\u306A\u3057",
        tail: "\u9577\u3044",
        wings: true,
        bodyShape: "\u4E38\u578B",
        soundType: "drum",
        specialty: "\u5909\u8EAB",
        pattern: "spots"
      }
    },
    {
      id: "thunder-griffon",
      name: "\u30B5\u30F3\u30C0\u30FC\u30B0\u30EA\u30D5\u30A9\u30F3",
      emoji: "\u{1F985}",
      landId: "hirameki",
      sheetFrame: 289,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/boss/thunder-griffon.webp",
      title: "\u3072\u3089\u3081\u304D\u5DE5\u623F\u306E\u30DC\u30B9",
      description: "\u30B5\u30F3\u30C0\u30FC\u30B0\u30EA\u30D5\u30A9\u30F3\u306F \u3072\u3089\u3081\u304D\u5DE5\u623F\u3092\u307E\u3082\u308B \u30DC\u30B9\u3002\u52DD\u8CA0\u306B\u52DD\u3064\u3068 \u30D1\u30FC\u30AF\u306E\u306A\u304B\u307E\u306B \u306A\u3063\u3066\u304F\u308C\u308B\u3088\uFF01",
      favoriteSpot: "\u5DE5\u623F\u306E\u30D9\u30E9\u30F3\u30C0",
      stage: "boss",
      chainId: "thunder-griffon",
      traits: {
        mainColor: "\u304D\u3044\u308D",
        horns: 1,
        hornColor: "\u3057\u308D",
        ears: "\u306A\u3057",
        tail: "\u307E\u308B\u3044",
        wings: true,
        bodyShape: "\u3075\u3063\u304F\u3089",
        soundType: "bubble",
        specialty: "\u97F3",
        pattern: "none"
      }
    },
    {
      id: "twilight-cat-mage",
      name: "\u9EC4\u660F\u30CD\u30B3\u9B54\u5C0E\u58EB",
      emoji: "\u{1F431}",
      landId: "kirikae",
      sheetFrame: 290,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/boss/twilight-cat-mage.webp",
      title: "\u304D\u308A\u304B\u3048\u30B5\u30FC\u30AB\u30B9\u306E\u30DC\u30B9",
      description: "\u304D\u308A\u304B\u3048\u30B5\u30FC\u30AB\u30B9\u306E\u30DC\u30B9\u3001\u9EC4\u660F\u30CD\u30B3\u9B54\u5C0E\u58EB\u3002\u30DC\u30B9\u3061\u3087\u3046\u305B\u3093\u3067 \u3059\u3054\u3055\u3092\u898B\u305B\u308B\u3068\u3001\u306A\u304B\u307E\u306B\u306A\u3063\u3066\u304F\u308C\u308B\u3088\u3002\u3084\u3055\u3057\u304F\u3066 \u307F\u3093\u306A\u306E\u4EBA\u6C17\u8005\u3002",
      favoriteSpot: "\u30B5\u30FC\u30AB\u30B9\u306E\u661F\u3042\u304B\u308A\u30D9\u30F3\u30C1",
      stage: "boss",
      chainId: "twilight-cat-mage",
      traits: {
        mainColor: "\u3080\u3089\u3055\u304D",
        horns: 2,
        hornColor: "\u3042\u304B",
        ears: "\u5C0F\u3055\u3044",
        tail: "\u3057\u307E\u6A21\u69D8",
        wings: false,
        bodyShape: "\u3068\u304C\u308A",
        soundType: "marimba",
        specialty: "\u304A\u3064\u304B\u3044",
        pattern: "spots"
      }
    },
    {
      id: "autumn-horn-king",
      name: "\u30AA\u30FC\u30BF\u30E0\u30DB\u30FC\u30F3\u30AD\u30F3\u30B0",
      emoji: "\u{1F342}",
      landId: "hirameki",
      sheetFrame: 291,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/boss/autumn-horn-king.webp",
      title: "\u3072\u3089\u3081\u304D\u5DE5\u623F\u306E\u30DC\u30B9",
      description: "\u30AA\u30FC\u30BF\u30E0\u30DB\u30FC\u30F3\u30AD\u30F3\u30B0\u306F \u3072\u3089\u3081\u304D\u5DE5\u623F\u3092\u307E\u3082\u308B \u30DC\u30B9\u3002\u52DD\u8CA0\u306B\u52DD\u3064\u3068 \u30D1\u30FC\u30AF\u306E\u306A\u304B\u307E\u306B \u306A\u3063\u3066\u304F\u308C\u308B\u3088\uFF01",
      favoriteSpot: "\u5DE5\u623F\u306E\u30D9\u30E9\u30F3\u30C0",
      stage: "boss",
      chainId: "autumn-horn-king",
      traits: {
        mainColor: "\u307F\u3069\u308A",
        horns: 1,
        hornColor: "\u304D\u3044\u308D",
        ears: "\u5C0F\u3055\u3044",
        tail: "\u307E\u308B\u3044",
        wings: false,
        bodyShape: "\u4E38\u578B",
        soundType: "flute",
        specialty: "\u5909\u8EAB",
        pattern: "star"
      }
    },
    {
      id: "berry-boar-king",
      name: "\u30D9\u30EA\u30FC\u30A4\u30CE\u30B7\u30B7\u30AD\u30F3\u30B0",
      emoji: "\u{1F417}",
      landId: "oto",
      sheetFrame: 292,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/boss/berry-boar-king.webp",
      title: "\u304A\u3068\u3082\u306E\u6D77\u306E\u30DC\u30B9",
      description: "\u30D9\u30EA\u30FC\u30A4\u30CE\u30B7\u30B7\u30AD\u30F3\u30B0\u306F \u304A\u3068\u3082\u306E\u6D77\u3092\u307E\u3082\u308B \u30DC\u30B9\u3002\u52DD\u8CA0\u306B\u52DD\u3064\u3068 \u30D1\u30FC\u30AF\u306E\u306A\u304B\u307E\u306B \u306A\u3063\u3066\u304F\u308C\u308B\u3088\uFF01",
      favoriteSpot: "\u304A\u3068\u3082\u306E\u6D77\u306E\u7802\u6D5C",
      stage: "boss",
      chainId: "berry-boar-king",
      traits: {
        mainColor: "\u307F\u3069\u308A",
        horns: 1,
        hornColor: "\u3057\u308D",
        ears: "\u306A\u3057",
        tail: "\u307E\u308B\u3044",
        wings: false,
        bodyShape: "\u3075\u3063\u304F\u3089",
        soundType: "boing",
        specialty: "\u97F3",
        pattern: "none"
      }
    },
    {
      id: "dawn-cat-mage",
      name: "\u3042\u304B\u3064\u304D\u30CD\u30B3\u30E1\u30A4\u30B8",
      emoji: "\u{1F431}",
      landId: "kirikae",
      sheetFrame: 293,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/boss/dawn-cat-mage.webp",
      title: "\u304D\u308A\u304B\u3048\u30B5\u30FC\u30AB\u30B9\u306E\u30DC\u30B9",
      description: "\u304D\u308A\u304B\u3048\u30B5\u30FC\u30AB\u30B9\u306E\u30DC\u30B9\u3001\u3042\u304B\u3064\u304D\u30CD\u30B3\u30E1\u30A4\u30B8\u3002\u30DC\u30B9\u3061\u3087\u3046\u305B\u3093\u3067 \u3059\u3054\u3055\u3092\u898B\u305B\u308B\u3068\u3001\u306A\u304B\u307E\u306B\u306A\u3063\u3066\u304F\u308C\u308B\u3088\u3002\u3084\u3055\u3057\u304F\u3066 \u307F\u3093\u306A\u306E\u4EBA\u6C17\u8005\u3002",
      favoriteSpot: "\u304D\u308A\u304B\u3048\u30B5\u30FC\u30AB\u30B9\u306E\u829D\u751F",
      stage: "boss",
      chainId: "dawn-cat-mage",
      traits: {
        mainColor: "\u3042\u304B",
        horns: 1,
        hornColor: "\u304D\u3044\u308D",
        ears: "\u5C0F\u3055\u3044",
        tail: "\u307E\u308B\u3044",
        wings: true,
        bodyShape: "\u4E38\u578B",
        soundType: "harp",
        specialty: "\u304B\u304F\u308C\u3093\u307C",
        pattern: "spots"
      }
    },
    {
      id: "moon-crystal-golem",
      name: "\u30E0\u30FC\u30F3\u30AF\u30EA\u30B9\u30BF\u30EB\u30B4\u30FC\u30EC\u30E0",
      emoji: "\u{1F43F}\uFE0F",
      landId: "oboeru",
      sheetFrame: 294,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/boss/moon-crystal-golem.webp",
      title: "\u304A\u307C\u3048\u308B\u907A\u8DE1\u306E\u30DC\u30B9",
      description: "\u30E0\u30FC\u30F3\u30AF\u30EA\u30B9\u30BF\u30EB\u30B4\u30FC\u30EC\u30E0\u306F \u304A\u307C\u3048\u308B\u907A\u8DE1\u3092\u307E\u3082\u308B \u30DC\u30B9\u3002\u52DD\u8CA0\u306B\u52DD\u3064\u3068 \u30D1\u30FC\u30AF\u306E\u306A\u304B\u307E\u306B \u306A\u3063\u3066\u304F\u308C\u308B\u3088\uFF01",
      favoriteSpot: "\u907A\u8DE1\u306E\u5E83\u5834",
      stage: "boss",
      chainId: "moon-crystal-golem",
      traits: {
        mainColor: "\u3080\u3089\u3055\u304D",
        horns: 2,
        hornColor: "\u304D\u3044\u308D",
        ears: "\u5927\u304D\u3044",
        tail: "\u9577\u3044",
        wings: true,
        bodyShape: "\u3075\u3063\u304F\u3089",
        soundType: "marimba",
        specialty: "\u3059\u3070\u3057\u3063\u3053\u3044",
        pattern: "spots"
      }
    },
    {
      id: "solar-griffon-king",
      name: "\u592A\u967D\u30B0\u30EA\u30D5\u30A9\u30F3\u30AD\u30F3\u30B0",
      emoji: "\u{1F985}",
      landId: "kirikae",
      sheetFrame: 295,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/boss/solar-griffon-king.webp",
      title: "\u304D\u308A\u304B\u3048\u30B5\u30FC\u30AB\u30B9\u306E\u30DC\u30B9",
      description: "\u304D\u308A\u304B\u3048\u30B5\u30FC\u30AB\u30B9\u306E\u30DC\u30B9\u3001\u592A\u967D\u30B0\u30EA\u30D5\u30A9\u30F3\u30AD\u30F3\u30B0\u3002\u30DC\u30B9\u3061\u3087\u3046\u305B\u3093\u3067 \u3059\u3054\u3055\u3092\u898B\u305B\u308B\u3068\u3001\u306A\u304B\u307E\u306B\u306A\u3063\u3066\u304F\u308C\u308B\u3088\u3002\u3084\u3055\u3057\u304F\u3066 \u307F\u3093\u306A\u306E\u4EBA\u6C17\u8005\u3002",
      favoriteSpot: "\u5927\u30B5\u30FC\u30AB\u30B9\u30C6\u30F3\u30C8\u306E\u524D",
      stage: "boss",
      chainId: "solar-griffon-king",
      traits: {
        mainColor: "\u3042\u304A",
        horns: 2,
        hornColor: "\u3057\u308D",
        ears: "\u306A\u3057",
        tail: "\u306A\u3057",
        wings: true,
        bodyShape: "\u3068\u304C\u308A",
        soundType: "flute",
        specialty: "\u304B\u304F\u308C\u3093\u307C",
        pattern: "stripes"
      }
    },
    {
      id: "tide-slime-king",
      name: "\u30BF\u30A4\u30C9\u30B9\u30E9\u30A4\u30E0\u30AD\u30F3\u30B0",
      emoji: "\u{1FAE7}",
      landId: "ugokasu",
      sheetFrame: 296,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/boss/tide-slime-king.webp",
      title: "\u3046\u3054\u304D\u306E\u5CF6\u306E\u30DC\u30B9",
      description: "\u30BF\u30A4\u30C9\u30B9\u30E9\u30A4\u30E0\u30AD\u30F3\u30B0\u306F \u3046\u3054\u304D\u306E\u5CF6\u3092\u307E\u3082\u308B \u30DC\u30B9\u3002\u52DD\u8CA0\u306B\u52DD\u3064\u3068 \u30D1\u30FC\u30AF\u306E\u306A\u304B\u307E\u306B \u306A\u3063\u3066\u304F\u308C\u308B\u3088\uFF01",
      favoriteSpot: "\u7A7A\u4E2D\u5EAD\u5712\u306E\u82B1\u30A2\u30FC\u30C1",
      stage: "boss",
      chainId: "tide-slime-king",
      traits: {
        mainColor: "\u3042\u304B",
        horns: 2,
        hornColor: "\u3057\u308D",
        ears: "\u5C0F\u3055\u3044",
        tail: "\u9577\u3044",
        wings: false,
        bodyShape: "\u3075\u3063\u304F\u3089",
        soundType: "drum",
        specialty: "\u304A\u3064\u304B\u3044",
        pattern: "star"
      }
    },
    {
      id: "aurora-slime-king",
      name: "\u30AA\u30FC\u30ED\u30E9\u30B9\u30E9\u30A4\u30E0\u30AD\u30F3\u30B0",
      emoji: "\u{1FAE7}",
      landId: "oboeru",
      sheetFrame: 297,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/boss/aurora-slime-king.webp",
      title: "\u304A\u307C\u3048\u308B\u907A\u8DE1\u306E\u30DC\u30B9",
      description: "\u30AA\u30FC\u30ED\u30E9\u30B9\u30E9\u30A4\u30E0\u30AD\u30F3\u30B0\u306F \u304A\u307C\u3048\u308B\u907A\u8DE1\u3092\u307E\u3082\u308B \u30DC\u30B9\u3002\u52DD\u8CA0\u306B\u52DD\u3064\u3068 \u30D1\u30FC\u30AF\u306E\u306A\u304B\u307E\u306B \u306A\u3063\u3066\u304F\u308C\u308B\u3088\uFF01",
      favoriteSpot: "\u907A\u8DE1\u306E\u5E83\u5834",
      stage: "boss",
      chainId: "aurora-slime-king",
      traits: {
        mainColor: "\u3042\u304A",
        horns: 2,
        hornColor: "\u3057\u308D",
        ears: "\u306A\u3057",
        tail: "\u306A\u3057",
        wings: false,
        bodyShape: "\u3075\u3063\u304F\u3089",
        soundType: "boing",
        specialty: "\u304A\u3064\u304B\u3044",
        pattern: "spots"
      }
    },
    {
      id: "dream-cat-mage",
      name: "\u5922\u898B\u30CD\u30B3\u30E1\u30A4\u30B8",
      emoji: "\u{1F431}",
      landId: "mitsukeru",
      sheetFrame: 298,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/boss/dream-cat-mage.webp",
      title: "\u307F\u3064\u3051\u308B\u68EE\u306E\u30DC\u30B9",
      description: "\u5922\u898B\u30CD\u30B3\u30E1\u30A4\u30B8\u306F \u307F\u3064\u3051\u308B\u68EE\u3092\u307E\u3082\u308B \u30DC\u30B9\u3002\u52DD\u8CA0\u306B\u52DD\u3064\u3068 \u30D1\u30FC\u30AF\u306E\u306A\u304B\u307E\u306B \u306A\u3063\u3066\u304F\u308C\u308B\u3088\uFF01",
      favoriteSpot: "\u68EE\u306E\u5927\u304D\u306A\u6728\u306E\u4E0B",
      stage: "boss",
      chainId: "dream-cat-mage",
      traits: {
        mainColor: "\u304D\u3044\u308D",
        horns: 1,
        hornColor: "\u304D\u3044\u308D",
        ears: "\u5C0F\u3055\u3044",
        tail: "\u9577\u3044",
        wings: true,
        bodyShape: "\u3075\u3063\u304F\u3089",
        soundType: "boing",
        specialty: "\u5909\u8EAB",
        pattern: "stripes"
      }
    },
    {
      id: "moss-ruin-horn-king",
      name: "\u30E2\u30B9\u907A\u8DE1\u30DB\u30FC\u30F3\u30AD\u30F3\u30B0",
      emoji: "\u{1F337}",
      landId: "ugokasu",
      sheetFrame: 299,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/boss/moss-ruin-horn-king.webp",
      title: "\u3046\u3054\u304D\u306E\u5CF6\u306E\u30DC\u30B9",
      description: "\u30E2\u30B9\u907A\u8DE1\u30DB\u30FC\u30F3\u30AD\u30F3\u30B0\u306F \u3046\u3054\u304D\u306E\u5CF6\u3092\u307E\u3082\u308B \u30DC\u30B9\u3002\u52DD\u8CA0\u306B\u52DD\u3064\u3068 \u30D1\u30FC\u30AF\u306E\u306A\u304B\u307E\u306B \u306A\u3063\u3066\u304F\u308C\u308B\u3088\uFF01",
      favoriteSpot: "\u5CF6\u306E\u6728\u306E\u6A4B\u306E\u305D\u3070",
      stage: "boss",
      chainId: "moss-ruin-horn-king",
      traits: {
        mainColor: "\u304D\u3044\u308D",
        horns: 1,
        hornColor: "\u3042\u304B",
        ears: "\u5927\u304D\u3044",
        tail: "\u306A\u3057",
        wings: false,
        bodyShape: "\u3075\u3063\u304F\u3089",
        soundType: "drum",
        specialty: "\u97F3",
        pattern: "spots"
      }
    },
    {
      id: "prism-crystal-golem",
      name: "\u30D7\u30EA\u30BA\u30E0\u30AF\u30EA\u30B9\u30BF\u30EB\u30B4\u30FC\u30EC\u30E0",
      emoji: "\u{1F43F}\uFE0F",
      landId: "hirameki",
      sheetFrame: 300,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/boss/prism-crystal-golem.webp",
      title: "\u3072\u3089\u3081\u304D\u5DE5\u623F\u306E\u30DC\u30B9",
      description: "\u30D7\u30EA\u30BA\u30E0\u30AF\u30EA\u30B9\u30BF\u30EB\u30B4\u30FC\u30EC\u30E0\u306F \u3072\u3089\u3081\u304D\u5DE5\u623F\u3092\u307E\u3082\u308B \u30DC\u30B9\u3002\u52DD\u8CA0\u306B\u52DD\u3064\u3068 \u30D1\u30FC\u30AF\u306E\u306A\u304B\u307E\u306B \u306A\u3063\u3066\u304F\u308C\u308B\u3088\uFF01",
      favoriteSpot: "\u5DE5\u623F\u306E\u30D9\u30E9\u30F3\u30C0",
      stage: "boss",
      chainId: "prism-crystal-golem",
      traits: {
        mainColor: "\u3042\u304B",
        horns: 2,
        hornColor: "\u3057\u308D",
        ears: "\u5927\u304D\u3044",
        tail: "\u306A\u3057",
        wings: true,
        bodyShape: "\u3068\u304C\u308A",
        soundType: "bubble",
        specialty: "\u5909\u8EAB",
        pattern: "spots"
      }
    },
    {
      id: "sky-ruin-griffon",
      name: "\u30B9\u30AB\u30A4\u907A\u8DE1\u30B0\u30EA\u30D5\u30A9\u30F3",
      emoji: "\u{1F985}",
      landId: "ugokasu",
      sheetFrame: 301,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/boss/sky-ruin-griffon.webp",
      title: "\u3046\u3054\u304D\u306E\u5CF6\u306E\u30DC\u30B9",
      description: "\u30B9\u30AB\u30A4\u907A\u8DE1\u30B0\u30EA\u30D5\u30A9\u30F3\u306F \u3046\u3054\u304D\u306E\u5CF6\u3092\u307E\u3082\u308B \u30DC\u30B9\u3002\u52DD\u8CA0\u306B\u52DD\u3064\u3068 \u30D1\u30FC\u30AF\u306E\u306A\u304B\u307E\u306B \u306A\u3063\u3066\u304F\u308C\u308B\u3088\uFF01",
      favoriteSpot: "\u3046\u3054\u304D\u306E\u5CF6\u306E\u4E18\u306E\u3046\u3048",
      stage: "boss",
      chainId: "sky-ruin-griffon",
      traits: {
        mainColor: "\u3042\u304A",
        horns: 0,
        hornColor: "\u3057\u308D",
        ears: "\u306A\u3057",
        tail: "\u3057\u307E\u6A21\u69D8",
        wings: true,
        bodyShape: "\u3075\u3063\u304F\u3089",
        soundType: "boing",
        specialty: "\u304B\u304F\u308C\u3093\u307C",
        pattern: "none"
      }
    },
    {
      id: "volcano-boar-king",
      name: "\u30DC\u30EB\u30B1\u30FC\u30CE\u30A4\u30CE\u30B7\u30B7\u30AD\u30F3\u30B0",
      emoji: "\u{1F417}",
      landId: "oboeru",
      sheetFrame: 302,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/boss/volcano-boar-king.webp",
      title: "\u304A\u307C\u3048\u308B\u907A\u8DE1\u306E\u30DC\u30B9",
      description: "\u304A\u307C\u3048\u308B\u907A\u8DE1\u306E\u30DC\u30B9\u3001\u30DC\u30EB\u30B1\u30FC\u30CE\u30A4\u30CE\u30B7\u30B7\u30AD\u30F3\u30B0\u3002\u30DC\u30B9\u3061\u3087\u3046\u305B\u3093\u3067 \u3059\u3054\u3055\u3092\u898B\u305B\u308B\u3068\u3001\u306A\u304B\u307E\u306B\u306A\u3063\u3066\u304F\u308C\u308B\u3088\u3002\u3084\u3055\u3057\u304F\u3066 \u307F\u3093\u306A\u306E\u4EBA\u6C17\u8005\u3002",
      favoriteSpot: "\u304A\u307C\u3048\u308B\u907A\u8DE1\u306E\u77F3\u6BB5",
      stage: "boss",
      chainId: "volcano-boar-king",
      traits: {
        mainColor: "\u30D4\u30F3\u30AF",
        horns: 2,
        hornColor: "\u3057\u308D",
        ears: "\u5927\u304D\u3044",
        tail: "\u306A\u3057",
        wings: false,
        bodyShape: "\u4E38\u578B",
        soundType: "marimba",
        specialty: "\u304B\u304F\u308C\u3093\u307C",
        pattern: "none"
      }
    },
    {
      id: "azure-sky-dragon",
      name: "\u84BC\u5929\u30C9\u30E9\u30B4\u30F3",
      emoji: "\u{1F409}",
      landId: "ugokasu",
      sheetFrame: 303,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/boss/azure-sky-dragon.webp",
      title: "\u3046\u3054\u304D\u306E\u5CF6\u306E\u30DC\u30B9",
      description: "\u84BC\u5929\u30C9\u30E9\u30B4\u30F3\u306F \u3046\u3054\u304D\u306E\u5CF6\u3092\u307E\u3082\u308B \u30DC\u30B9\u3002\u52DD\u8CA0\u306B\u52DD\u3064\u3068 \u30D1\u30FC\u30AF\u306E\u306A\u304B\u307E\u306B \u306A\u3063\u3066\u304F\u308C\u308B\u3088\uFF01",
      favoriteSpot: "\u3046\u3054\u304D\u306E\u5CF6\u306E\u4E18\u306E\u3046\u3048",
      stage: "boss",
      chainId: "azure-sky-dragon",
      traits: {
        mainColor: "\u30D4\u30F3\u30AF",
        horns: 2,
        hornColor: "\u3057\u308D",
        ears: "\u306A\u3057",
        tail: "\u9577\u3044",
        wings: false,
        bodyShape: "\u4E38\u578B",
        soundType: "chirp",
        specialty: "\u97F3",
        pattern: "none"
      }
    },
    {
      id: "flare-leo",
      name: "\u30D5\u30EC\u30A2\u30EC\u30AA",
      emoji: "\u2728",
      landId: "hirameki",
      sheetFrame: 304,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/boss/flare-leo.webp",
      title: "\u3072\u3089\u3081\u304D\u5DE5\u623F\u306E\u30DC\u30B9",
      description: "\u30D5\u30EC\u30A2\u30EC\u30AA\u306F \u3072\u3089\u3081\u304D\u5DE5\u623F\u3092\u307E\u3082\u308B \u30DC\u30B9\u3002\u52DD\u8CA0\u306B\u52DD\u3064\u3068 \u30D1\u30FC\u30AF\u306E\u306A\u304B\u307E\u306B \u306A\u3063\u3066\u304F\u308C\u308B\u3088\uFF01",
      favoriteSpot: "\u5DE5\u623F\u306E\u30D9\u30E9\u30F3\u30C0",
      stage: "boss",
      chainId: "flare-leo",
      traits: {
        mainColor: "\u3080\u3089\u3055\u304D",
        horns: 2,
        hornColor: "\u3042\u304B",
        ears: "\u5927\u304D\u3044",
        tail: "\u306A\u3057",
        wings: true,
        bodyShape: "\u3075\u3063\u304F\u3089",
        soundType: "boing",
        specialty: "\u304B\u304F\u308C\u3093\u307C",
        pattern: "none"
      }
    },
    {
      id: "lumina-moon-phoenix",
      name: "\u6708\u591C\u306E\u30D5\u30A7\u30CB\u30C3\u30AF\u30B9",
      emoji: "\u{1F337}",
      landId: "kirikae",
      sheetFrame: 305,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/boss/lumina-moon-phoenix.webp",
      title: "\u304D\u308A\u304B\u3048\u30B5\u30FC\u30AB\u30B9\u306E\u30DC\u30B9",
      description: "\u6708\u591C\u306E\u30D5\u30A7\u30CB\u30C3\u30AF\u30B9\u306F \u304D\u308A\u304B\u3048\u30B5\u30FC\u30AB\u30B9\u3092\u307E\u3082\u308B \u30DC\u30B9\u3002\u52DD\u8CA0\u306B\u52DD\u3064\u3068 \u30D1\u30FC\u30AF\u306E\u306A\u304B\u307E\u306B \u306A\u3063\u3066\u304F\u308C\u308B\u3088\uFF01",
      favoriteSpot: "\u30B5\u30FC\u30AB\u30B9\u306E\u661F\u3042\u304B\u308A\u30D9\u30F3\u30C1",
      stage: "boss",
      chainId: "lumina-moon-phoenix",
      traits: {
        mainColor: "\u307F\u3069\u308A",
        horns: 0,
        hornColor: "\u304D\u3044\u308D",
        ears: "\u5C0F\u3055\u3044",
        tail: "\u9577\u3044",
        wings: true,
        bodyShape: "\u3075\u3063\u304F\u3089",
        soundType: "marimba",
        specialty: "\u304A\u3064\u304B\u3044",
        pattern: "none"
      }
    },
    {
      id: "crimson-inferno-dragon",
      name: "\u6DF1\u7D05\u306E\u9B54\u7363\u738B",
      emoji: "\u{1F388}",
      landId: "hirameki",
      sheetFrame: 306,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/boss/crimson-inferno-dragon.webp",
      title: "\u3072\u3089\u3081\u304D\u5DE5\u623F\u306E\u30DC\u30B9",
      description: "\u6DF1\u7D05\u306E\u9B54\u7363\u738B\u306F \u3072\u3089\u3081\u304D\u5DE5\u623F\u3092\u307E\u3082\u308B \u30DC\u30B9\u3002\u52DD\u8CA0\u306B\u52DD\u3064\u3068 \u30D1\u30FC\u30AF\u306E\u306A\u304B\u307E\u306B \u306A\u3063\u3066\u304F\u308C\u308B\u3088\uFF01",
      favoriteSpot: "\u3072\u3089\u3081\u304D\u5DE5\u623F\u306E\u307E\u3048",
      stage: "boss",
      chainId: "crimson-inferno-dragon",
      traits: {
        mainColor: "\u304D\u3044\u308D",
        horns: 1,
        hornColor: "\u3057\u308D",
        ears: "\u5C0F\u3055\u3044",
        tail: "\u307E\u308B\u3044",
        wings: false,
        bodyShape: "\u4E38\u578B",
        soundType: "harp",
        specialty: "\u97F3",
        pattern: "spots"
      }
    },
    {
      id: "frost-crystal-lion",
      name: "\u30D5\u30ED\u30B9\u30C8\u30AF\u30EA\u30B9\u30BF\u30EB\u30E9\u30A4\u30AA\u30F3",
      emoji: "\u{1F43F}\uFE0F",
      landId: "kirikae",
      sheetFrame: 307,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/boss/frost-crystal-lion.webp",
      title: "\u304D\u308A\u304B\u3048\u30B5\u30FC\u30AB\u30B9\u306E\u30DC\u30B9",
      description: "\u304D\u308A\u304B\u3048\u30B5\u30FC\u30AB\u30B9\u306E\u30DC\u30B9\u3001\u30D5\u30ED\u30B9\u30C8\u30AF\u30EA\u30B9\u30BF\u30EB\u30E9\u30A4\u30AA\u30F3\u3002\u30DC\u30B9\u3061\u3087\u3046\u305B\u3093\u3067 \u3059\u3054\u3055\u3092\u898B\u305B\u308B\u3068\u3001\u306A\u304B\u307E\u306B\u306A\u3063\u3066\u304F\u308C\u308B\u3088\u3002\u3084\u3055\u3057\u304F\u3066 \u307F\u3093\u306A\u306E\u4EBA\u6C17\u8005\u3002",
      favoriteSpot: "\u5927\u30B5\u30FC\u30AB\u30B9\u30C6\u30F3\u30C8\u306E\u524D",
      stage: "boss",
      chainId: "frost-crystal-lion",
      traits: {
        mainColor: "\u304D\u3044\u308D",
        horns: 2,
        hornColor: "\u304D\u3044\u308D",
        ears: "\u5C0F\u3055\u3044",
        tail: "\u306A\u3057",
        wings: true,
        bodyShape: "\u3075\u3063\u304F\u3089",
        soundType: "drum",
        specialty: "\u3059\u3070\u3057\u3063\u3053\u3044",
        pattern: "spots"
      }
    },
    {
      id: "eclipse-shadow-phoenix",
      name: "\u30A8\u30AF\u30EA\u30D7\u30B9\u30B7\u30E3\u30C9\u30A6\u30D5\u30A7\u30CB\u30C3\u30AF\u30B9",
      emoji: "\u{1F43E}",
      landId: "oboeru",
      sheetFrame: 308,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/boss/eclipse-shadow-phoenix.webp",
      title: "\u304A\u307C\u3048\u308B\u907A\u8DE1\u306E\u30DC\u30B9",
      description: "\u304A\u307C\u3048\u308B\u907A\u8DE1\u306E\u30DC\u30B9\u3001\u30A8\u30AF\u30EA\u30D7\u30B9\u30B7\u30E3\u30C9\u30A6\u30D5\u30A7\u30CB\u30C3\u30AF\u30B9\u3002\u30DC\u30B9\u3061\u3087\u3046\u305B\u3093\u3067 \u3059\u3054\u3055\u3092\u898B\u305B\u308B\u3068\u3001\u306A\u304B\u307E\u306B\u306A\u3063\u3066\u304F\u308C\u308B\u3088\u3002\u3084\u3055\u3057\u304F\u3066 \u307F\u3093\u306A\u306E\u4EBA\u6C17\u8005\u3002",
      favoriteSpot: "\u304A\u307C\u3048\u308B\u907A\u8DE1\u306E\u77F3\u6BB5",
      stage: "boss",
      chainId: "eclipse-shadow-phoenix",
      traits: {
        mainColor: "\u3042\u304B",
        horns: 2,
        hornColor: "\u3057\u308D",
        ears: "\u5927\u304D\u3044",
        tail: "\u9577\u3044",
        wings: false,
        bodyShape: "\u4E38\u578B",
        soundType: "marimba",
        specialty: "\u97F3",
        pattern: "star"
      }
    },
    {
      id: "noxstella-star-eater",
      name: "\u661F\u55B0\u3044\u306E\u30CE\u30AF\u30B9\u30C6\u30E9",
      emoji: "\u{1F388}",
      landId: "oto",
      sheetFrame: 309,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/boss/noxstella-star-eater.webp",
      title: "\u304A\u3068\u3082\u306E\u6D77\u306E\u30DC\u30B9",
      description: "\u661F\u55B0\u3044\u306E\u30CE\u30AF\u30B9\u30C6\u30E9\u306F \u304A\u3068\u3082\u306E\u6D77\u3092\u307E\u3082\u308B \u30DC\u30B9\u3002\u52DD\u8CA0\u306B\u52DD\u3064\u3068 \u30D1\u30FC\u30AF\u306E\u306A\u304B\u307E\u306B \u306A\u3063\u3066\u304F\u308C\u308B\u3088\uFF01",
      favoriteSpot: "\u97F3\u697D\u5802\u306E\u307E\u308F\u308A",
      stage: "boss",
      chainId: "noxstella-star-eater",
      traits: {
        mainColor: "\u3042\u304B",
        horns: 2,
        hornColor: "\u3057\u308D",
        ears: "\u306A\u3057",
        tail: "\u306A\u3057",
        wings: false,
        bodyShape: "\u3068\u304C\u308A",
        soundType: "harp",
        specialty: "\u304B\u304F\u308C\u3093\u307C",
        pattern: "none"
      }
    },
    {
      id: "coral-tide-serpent",
      name: "\u30B3\u30FC\u30E9\u30EB\u30BF\u30A4\u30C9\u30B5\u30FC\u30DA\u30F3\u30C8",
      emoji: "\u2728",
      landId: "oboeru",
      sheetFrame: 310,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/boss/coral-tide-serpent.webp",
      title: "\u304A\u307C\u3048\u308B\u907A\u8DE1\u306E\u30DC\u30B9",
      description: "\u304A\u307C\u3048\u308B\u907A\u8DE1\u306E\u30DC\u30B9\u3001\u30B3\u30FC\u30E9\u30EB\u30BF\u30A4\u30C9\u30B5\u30FC\u30DA\u30F3\u30C8\u3002\u30DC\u30B9\u3061\u3087\u3046\u305B\u3093\u3067 \u3059\u3054\u3055\u3092\u898B\u305B\u308B\u3068\u3001\u306A\u304B\u307E\u306B\u306A\u3063\u3066\u304F\u308C\u308B\u3088\u3002\u3084\u3055\u3057\u304F\u3066 \u307F\u3093\u306A\u306E\u4EBA\u6C17\u8005\u3002",
      favoriteSpot: "\u907A\u8DE1\u306E\u5E83\u5834",
      stage: "boss",
      chainId: "coral-tide-serpent",
      traits: {
        mainColor: "\u304D\u3044\u308D",
        horns: 1,
        hornColor: "\u3057\u308D",
        ears: "\u306A\u3057",
        tail: "\u307E\u308B\u3044",
        wings: true,
        bodyShape: "\u3075\u3063\u304F\u3089",
        soundType: "harp",
        specialty: "\u3059\u3070\u3057\u3063\u3053\u3044",
        pattern: "spots"
      }
    },
    {
      id: "stormcloud-owl-king",
      name: "\u30B9\u30C8\u30FC\u30E0\u30AF\u30E9\u30A6\u30C9\u30D5\u30AF\u30ED\u30A6\u30AD\u30F3\u30B0",
      emoji: "\u{1F989}",
      landId: "mitsukeru",
      sheetFrame: 311,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/boss/stormcloud-owl-king.webp",
      title: "\u307F\u3064\u3051\u308B\u68EE\u306E\u30DC\u30B9",
      description: "\u307F\u3064\u3051\u308B\u68EE\u306E\u30DC\u30B9\u3001\u30B9\u30C8\u30FC\u30E0\u30AF\u30E9\u30A6\u30C9\u30D5\u30AF\u30ED\u30A6\u30AD\u30F3\u30B0\u3002\u30DC\u30B9\u3061\u3087\u3046\u305B\u3093\u3067 \u3059\u3054\u3055\u3092\u898B\u305B\u308B\u3068\u3001\u306A\u304B\u307E\u306B\u306A\u3063\u3066\u304F\u308C\u308B\u3088\u3002\u3084\u3055\u3057\u304F\u3066 \u307F\u3093\u306A\u306E\u4EBA\u6C17\u8005\u3002",
      favoriteSpot: "\u307F\u3064\u3051\u308B\u68EE\u306E\u3072\u306A\u305F",
      stage: "boss",
      chainId: "stormcloud-owl-king",
      traits: {
        mainColor: "\u3042\u304B",
        horns: 2,
        hornColor: "\u3057\u308D",
        ears: "\u5C0F\u3055\u3044",
        tail: "\u9577\u3044",
        wings: false,
        bodyShape: "\u3068\u304C\u308A",
        soundType: "boing",
        specialty: "\u304B\u304F\u308C\u3093\u307C",
        pattern: "star"
      }
    },
    {
      id: "verdant-shell-titan",
      name: "\u7FE0\u7DD1\u30B7\u30A7\u30EB\u30BF\u30A4\u30BF\u30F3",
      emoji: "\u{1F388}",
      landId: "oto",
      sheetFrame: 312,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/boss/verdant-shell-titan.webp",
      title: "\u304A\u3068\u3082\u306E\u6D77\u306E\u30DC\u30B9",
      description: "\u7FE0\u7DD1\u30B7\u30A7\u30EB\u30BF\u30A4\u30BF\u30F3\u306F \u304A\u3068\u3082\u306E\u6D77\u3092\u307E\u3082\u308B \u30DC\u30B9\u3002\u52DD\u8CA0\u306B\u52DD\u3064\u3068 \u30D1\u30FC\u30AF\u306E\u306A\u304B\u307E\u306B \u306A\u3063\u3066\u304F\u308C\u308B\u3088\uFF01",
      favoriteSpot: "\u6D77\u306E\u3055\u3093\u3054\u30D9\u30F3\u30C1",
      stage: "boss",
      chainId: "verdant-shell-titan",
      traits: {
        mainColor: "\u3080\u3089\u3055\u304D",
        horns: 0,
        hornColor: "\u3042\u304B",
        ears: "\u5927\u304D\u3044",
        tail: "\u307E\u308B\u3044",
        wings: true,
        bodyShape: "\u4E38\u578B",
        soundType: "chirp",
        specialty: "\u3059\u3070\u3057\u3063\u3053\u3044",
        pattern: "none"
      }
    },
    {
      id: "amber-dune-scarab",
      name: "\u30A2\u30F3\u30D0\u30FC\u7802\u4E18\u30B9\u30AB\u30E9\u30D9",
      emoji: "\u{1F43E}",
      landId: "hirameki",
      sheetFrame: 313,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/boss/amber-dune-scarab.webp",
      title: "\u3072\u3089\u3081\u304D\u5DE5\u623F\u306E\u30DC\u30B9",
      description: "\u3072\u3089\u3081\u304D\u5DE5\u623F\u306E\u30DC\u30B9\u3001\u30A2\u30F3\u30D0\u30FC\u7802\u4E18\u30B9\u30AB\u30E9\u30D9\u3002\u30DC\u30B9\u3061\u3087\u3046\u305B\u3093\u3067 \u3059\u3054\u3055\u3092\u898B\u305B\u308B\u3068\u3001\u306A\u304B\u307E\u306B\u306A\u3063\u3066\u304F\u308C\u308B\u3088\u3002\u3084\u3055\u3057\u304F\u3066 \u307F\u3093\u306A\u306E\u4EBA\u6C17\u8005\u3002",
      favoriteSpot: "\u3072\u3089\u3081\u304D\u5DE5\u623F\u306E\u307E\u3048",
      stage: "boss",
      chainId: "amber-dune-scarab",
      traits: {
        mainColor: "\u30D4\u30F3\u30AF",
        horns: 0,
        hornColor: "\u304D\u3044\u308D",
        ears: "\u5927\u304D\u3044",
        tail: "\u306A\u3057",
        wings: true,
        bodyShape: "\u3068\u304C\u308A",
        soundType: "harp",
        specialty: "\u5909\u8EAB",
        pattern: "star"
      }
    },
    {
      id: "aurora-ice-moth",
      name: "\u30AA\u30FC\u30ED\u30E9\u30A2\u30A4\u30B9\u30E2\u30B9",
      emoji: "\u{1F308}",
      landId: "oto",
      sheetFrame: 314,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/boss/aurora-ice-moth.webp",
      title: "\u304A\u3068\u3082\u306E\u6D77\u306E\u30DC\u30B9",
      description: "\u30AA\u30FC\u30ED\u30E9\u30A2\u30A4\u30B9\u30E2\u30B9\u306F \u304A\u3068\u3082\u306E\u6D77\u3092\u307E\u3082\u308B \u30DC\u30B9\u3002\u52DD\u8CA0\u306B\u52DD\u3064\u3068 \u30D1\u30FC\u30AF\u306E\u306A\u304B\u307E\u306B \u306A\u3063\u3066\u304F\u308C\u308B\u3088\uFF01",
      favoriteSpot: "\u97F3\u697D\u5802\u306E\u307E\u308F\u308A",
      stage: "boss",
      chainId: "aurora-ice-moth",
      traits: {
        mainColor: "\u30D4\u30F3\u30AF",
        horns: 2,
        hornColor: "\u3057\u308D",
        ears: "\u306A\u3057",
        tail: "\u307E\u308B\u3044",
        wings: false,
        bodyShape: "\u3068\u304C\u308A",
        soundType: "harp",
        specialty: "\u304A\u3064\u304B\u3044",
        pattern: "star"
      }
    },
    {
      id: "void-moon-wyvern",
      name: "\u30F4\u30A9\u30A4\u30C9\u30E0\u30FC\u30F3\u30EF\u30A4\u30D0\u30FC\u30F3",
      emoji: "\u{1F319}",
      landId: "mitsukeru",
      sheetFrame: 315,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/boss/void-moon-wyvern.webp",
      title: "\u307F\u3064\u3051\u308B\u68EE\u306E\u30DC\u30B9",
      description: "\u30F4\u30A9\u30A4\u30C9\u30E0\u30FC\u30F3\u30EF\u30A4\u30D0\u30FC\u30F3\u306F \u307F\u3064\u3051\u308B\u68EE\u3092\u307E\u3082\u308B \u30DC\u30B9\u3002\u52DD\u8CA0\u306B\u52DD\u3064\u3068 \u30D1\u30FC\u30AF\u306E\u306A\u304B\u307E\u306B \u306A\u3063\u3066\u304F\u308C\u308B\u3088\uFF01",
      favoriteSpot: "\u68EE\u306E\u5927\u304D\u306A\u6728\u306E\u4E0B",
      stage: "boss",
      chainId: "void-moon-wyvern",
      traits: {
        mainColor: "\u30D4\u30F3\u30AF",
        horns: 2,
        hornColor: "\u3057\u308D",
        ears: "\u306A\u3057",
        tail: "\u9577\u3044",
        wings: false,
        bodyShape: "\u4E38\u578B",
        soundType: "bell",
        specialty: "\u3059\u3070\u3057\u3063\u3053\u3044",
        pattern: "stripes"
      }
    },
    {
      id: "abyssal-mirror-leviathan",
      name: "\u6DF1\u6D77\u30DF\u30E9\u30FC\u30EA\u30F4\u30A1\u30A4\u30A2\u30B5\u30F3",
      emoji: "\u2600\uFE0F",
      landId: "oboeru",
      sheetFrame: 316,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/boss/abyssal-mirror-leviathan.webp",
      title: "\u304A\u307C\u3048\u308B\u907A\u8DE1\u306E\u30DC\u30B9",
      description: "\u304A\u307C\u3048\u308B\u907A\u8DE1\u306E\u30DC\u30B9\u3001\u6DF1\u6D77\u30DF\u30E9\u30FC\u30EA\u30F4\u30A1\u30A4\u30A2\u30B5\u30F3\u3002\u30DC\u30B9\u3061\u3087\u3046\u305B\u3093\u3067 \u3059\u3054\u3055\u3092\u898B\u305B\u308B\u3068\u3001\u306A\u304B\u307E\u306B\u306A\u3063\u3066\u304F\u308C\u308B\u3088\u3002\u3084\u3055\u3057\u304F\u3066 \u307F\u3093\u306A\u306E\u4EBA\u6C17\u8005\u3002",
      favoriteSpot: "\u907A\u8DE1\u306E\u5854\u306E\u307E\u308F\u308A",
      stage: "boss",
      chainId: "abyssal-mirror-leviathan",
      traits: {
        mainColor: "\u3080\u3089\u3055\u304D",
        horns: 2,
        hornColor: "\u3057\u308D",
        ears: "\u5C0F\u3055\u3044",
        tail: "\u3057\u307E\u6A21\u69D8",
        wings: false,
        bodyShape: "\u3075\u3063\u304F\u3089",
        soundType: "bubble",
        specialty: "\u97F3",
        pattern: "none"
      }
    },
    {
      id: "gloomthorn-forest-titan",
      name: "\u30B0\u30EB\u30FC\u30E0\u30BD\u30FC\u30F3\u30D5\u30A9\u30EC\u30B9\u30C8\u30BF\u30A4\u30BF\u30F3",
      emoji: "\u{1F332}",
      landId: "oboeru",
      sheetFrame: 317,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/boss/gloomthorn-forest-titan.webp",
      title: "\u304A\u307C\u3048\u308B\u907A\u8DE1\u306E\u30DC\u30B9",
      description: "\u30B0\u30EB\u30FC\u30E0\u30BD\u30FC\u30F3\u30D5\u30A9\u30EC\u30B9\u30C8\u30BF\u30A4\u30BF\u30F3\u306F \u304A\u307C\u3048\u308B\u907A\u8DE1\u3092\u307E\u3082\u308B \u30DC\u30B9\u3002\u52DD\u8CA0\u306B\u52DD\u3064\u3068 \u30D1\u30FC\u30AF\u306E\u306A\u304B\u307E\u306B \u306A\u3063\u3066\u304F\u308C\u308B\u3088\uFF01",
      favoriteSpot: "\u907A\u8DE1\u306E\u5E83\u5834",
      stage: "boss",
      chainId: "gloomthorn-forest-titan",
      traits: {
        mainColor: "\u3080\u3089\u3055\u304D",
        horns: 0,
        hornColor: "\u3042\u304B",
        ears: "\u5927\u304D\u3044",
        tail: "\u307E\u308B\u3044",
        wings: true,
        bodyShape: "\u3075\u3063\u304F\u3089",
        soundType: "drum",
        specialty: "\u5909\u8EAB",
        pattern: "star"
      }
    },
    {
      id: "nightveil-raven-king",
      name: "\u30CA\u30A4\u30C8\u30F4\u30A7\u30FC\u30EB\u30EC\u30A4\u30F4\u30F3\u30AD\u30F3\u30B0",
      emoji: "\u{1F31F}",
      landId: "kirikae",
      sheetFrame: 318,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/boss/nightveil-raven-king.webp",
      title: "\u304D\u308A\u304B\u3048\u30B5\u30FC\u30AB\u30B9\u306E\u30DC\u30B9",
      description: "\u304D\u308A\u304B\u3048\u30B5\u30FC\u30AB\u30B9\u306E\u30DC\u30B9\u3001\u30CA\u30A4\u30C8\u30F4\u30A7\u30FC\u30EB\u30EC\u30A4\u30F4\u30F3\u30AD\u30F3\u30B0\u3002\u30DC\u30B9\u3061\u3087\u3046\u305B\u3093\u3067 \u3059\u3054\u3055\u3092\u898B\u305B\u308B\u3068\u3001\u306A\u304B\u307E\u306B\u306A\u3063\u3066\u304F\u308C\u308B\u3088\u3002\u3084\u3055\u3057\u304F\u3066 \u307F\u3093\u306A\u306E\u4EBA\u6C17\u8005\u3002",
      favoriteSpot: "\u304D\u308A\u304B\u3048\u30B5\u30FC\u30AB\u30B9\u306E\u829D\u751F",
      stage: "boss",
      chainId: "nightveil-raven-king",
      traits: {
        mainColor: "\u307F\u3069\u308A",
        horns: 2,
        hornColor: "\u3042\u304B",
        ears: "\u306A\u3057",
        tail: "\u3057\u307E\u6A21\u69D8",
        wings: true,
        bodyShape: "\u4E38\u578B",
        soundType: "bell",
        specialty: "\u3059\u3070\u3057\u3063\u3053\u3044",
        pattern: "stripes"
      }
    },
    {
      id: "obsidian-comet-wyvern",
      name: "\u9ED2\u66DC\u30B3\u30E1\u30C3\u30C8\u30EF\u30A4\u30D0\u30FC\u30F3",
      emoji: "\u{1F31F}",
      landId: "mitsukeru",
      sheetFrame: 319,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/boss/obsidian-comet-wyvern.webp",
      title: "\u307F\u3064\u3051\u308B\u68EE\u306E\u30DC\u30B9",
      description: "\u307F\u3064\u3051\u308B\u68EE\u306E\u30DC\u30B9\u3001\u9ED2\u66DC\u30B3\u30E1\u30C3\u30C8\u30EF\u30A4\u30D0\u30FC\u30F3\u3002\u30DC\u30B9\u3061\u3087\u3046\u305B\u3093\u3067 \u3059\u3054\u3055\u3092\u898B\u305B\u308B\u3068\u3001\u306A\u304B\u307E\u306B\u306A\u3063\u3066\u304F\u308C\u308B\u3088\u3002\u3084\u3055\u3057\u304F\u3066 \u307F\u3093\u306A\u306E\u4EBA\u6C17\u8005\u3002",
      favoriteSpot: "\u68EE\u306E\u5927\u304D\u306A\u6728\u306E\u4E0B",
      stage: "boss",
      chainId: "obsidian-comet-wyvern",
      traits: {
        mainColor: "\u3080\u3089\u3055\u304D",
        horns: 2,
        hornColor: "\u3057\u308D",
        ears: "\u5C0F\u3055\u3044",
        tail: "\u3057\u307E\u6A21\u69D8",
        wings: true,
        bodyShape: "\u3075\u3063\u304F\u3089",
        soundType: "harp",
        specialty: "\u304B\u304F\u308C\u3093\u307C",
        pattern: "stripes"
      }
    },
    {
      id: "phantom-lantern-dragon",
      name: "\u30D5\u30A1\u30F3\u30C8\u30E0\u30E9\u30F3\u30BF\u30F3\u30C9\u30E9\u30B4\u30F3",
      emoji: "\u{1F409}",
      landId: "oboeru",
      sheetFrame: 320,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/boss/phantom-lantern-dragon.webp",
      title: "\u304A\u307C\u3048\u308B\u907A\u8DE1\u306E\u30DC\u30B9",
      description: "\u30D5\u30A1\u30F3\u30C8\u30E0\u30E9\u30F3\u30BF\u30F3\u30C9\u30E9\u30B4\u30F3\u306F \u304A\u307C\u3048\u308B\u907A\u8DE1\u3092\u307E\u3082\u308B \u30DC\u30B9\u3002\u52DD\u8CA0\u306B\u52DD\u3064\u3068 \u30D1\u30FC\u30AF\u306E\u306A\u304B\u307E\u306B \u306A\u3063\u3066\u304F\u308C\u308B\u3088\uFF01",
      favoriteSpot: "\u304A\u307C\u3048\u308B\u907A\u8DE1\u306E\u77F3\u6BB5",
      stage: "boss",
      chainId: "phantom-lantern-dragon",
      traits: {
        mainColor: "\u3042\u304A",
        horns: 2,
        hornColor: "\u304D\u3044\u308D",
        ears: "\u5C0F\u3055\u3044",
        tail: "\u306A\u3057",
        wings: true,
        bodyShape: "\u4E38\u578B",
        soundType: "flute",
        specialty: "\u304B\u304F\u308C\u3093\u307C",
        pattern: "stripes"
      }
    },
    {
      id: "ironclock-colossus",
      name: "\u30A2\u30A4\u30A2\u30F3\u30AF\u30ED\u30C3\u30AF\u30FB\u30B3\u30ED\u30C3\u30B5\u30B9",
      emoji: "\u{1F337}",
      landId: "ugokasu",
      sheetFrame: 321,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/boss/ironclock-colossus.webp",
      title: "\u3046\u3054\u304D\u306E\u5CF6\u306E\u30DC\u30B9",
      description: "\u3046\u3054\u304D\u306E\u5CF6\u306E\u30DC\u30B9\u3001\u30A2\u30A4\u30A2\u30F3\u30AF\u30ED\u30C3\u30AF\u30FB\u30B3\u30ED\u30C3\u30B5\u30B9\u3002\u30DC\u30B9\u3061\u3087\u3046\u305B\u3093\u3067 \u3059\u3054\u3055\u3092\u898B\u305B\u308B\u3068\u3001\u306A\u304B\u307E\u306B\u306A\u3063\u3066\u304F\u308C\u308B\u3088\u3002\u3084\u3055\u3057\u304F\u3066 \u307F\u3093\u306A\u306E\u4EBA\u6C17\u8005\u3002",
      favoriteSpot: "\u7A7A\u4E2D\u5EAD\u5712\u306E\u82B1\u30A2\u30FC\u30C1",
      stage: "boss",
      chainId: "ironclock-colossus",
      traits: {
        mainColor: "\u3042\u304B",
        horns: 2,
        hornColor: "\u3042\u304B",
        ears: "\u5927\u304D\u3044",
        tail: "\u306A\u3057",
        wings: false,
        bodyShape: "\u3075\u3063\u304F\u3089",
        soundType: "bell",
        specialty: "\u5909\u8EAB",
        pattern: "stripes"
      }
    },
    {
      id: "magitech-gear-dragon",
      name: "\u30DE\u30AE\u30C6\u30C3\u30AF\u30FB\u30AE\u30A2\u30C9\u30E9\u30B4\u30F3",
      emoji: "\u{1F409}",
      landId: "oto",
      sheetFrame: 322,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/boss/magitech-gear-dragon.webp",
      title: "\u304A\u3068\u3082\u306E\u6D77\u306E\u30DC\u30B9",
      description: "\u30DE\u30AE\u30C6\u30C3\u30AF\u30FB\u30AE\u30A2\u30C9\u30E9\u30B4\u30F3\u306F \u304A\u3068\u3082\u306E\u6D77\u3092\u307E\u3082\u308B \u30DC\u30B9\u3002\u52DD\u8CA0\u306B\u52DD\u3064\u3068 \u30D1\u30FC\u30AF\u306E\u306A\u304B\u307E\u306B \u306A\u3063\u3066\u304F\u308C\u308B\u3088\uFF01",
      favoriteSpot: "\u6D77\u306E\u3055\u3093\u3054\u30D9\u30F3\u30C1",
      stage: "boss",
      chainId: "magitech-gear-dragon",
      traits: {
        mainColor: "\u3042\u304A",
        horns: 1,
        hornColor: "\u3042\u304B",
        ears: "\u306A\u3057",
        tail: "\u3057\u307E\u6A21\u69D8",
        wings: false,
        bodyShape: "\u3075\u3063\u304F\u3089",
        soundType: "marimba",
        specialty: "\u304A\u3064\u304B\u3044",
        pattern: "star"
      }
    },
    {
      id: "moon-rabbit-queen",
      name: "\u3064\u304D\u3046\u3055\u304E\u5973\u738B",
      emoji: "\u{1F430}",
      landId: "hirameki",
      sheetFrame: 323,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/boss/moon-rabbit-queen.webp",
      title: "\u3072\u3089\u3081\u304D\u5DE5\u623F\u306E\u30DC\u30B9",
      description: "\u3072\u3089\u3081\u304D\u5DE5\u623F\u306E\u30DC\u30B9\u3001\u3064\u304D\u3046\u3055\u304E\u5973\u738B\u3002\u30DC\u30B9\u3061\u3087\u3046\u305B\u3093\u3067 \u3059\u3054\u3055\u3092\u898B\u305B\u308B\u3068\u3001\u306A\u304B\u307E\u306B\u306A\u3063\u3066\u304F\u308C\u308B\u3088\u3002\u3084\u3055\u3057\u304F\u3066 \u307F\u3093\u306A\u306E\u4EBA\u6C17\u8005\u3002",
      favoriteSpot: "\u5DE5\u623F\u306E\u6B6F\u8ECA\u30BF\u30EF\u30FC\u306E\u4E0B",
      stage: "boss",
      chainId: "moon-rabbit-queen",
      traits: {
        mainColor: "\u3042\u304A",
        horns: 0,
        hornColor: "\u3057\u308D",
        ears: "\u5927\u304D\u3044",
        tail: "\u306A\u3057",
        wings: true,
        bodyShape: "\u4E38\u578B",
        soundType: "boing",
        specialty: "\u3059\u3070\u3057\u3063\u3053\u3044",
        pattern: "stripes"
      }
    },
    {
      id: "volcano-turtle-king",
      name: "\u3088\u3046\u304C\u3093\u30AC\u30E1\u738B",
      emoji: "\u{1F388}",
      landId: "hirameki",
      sheetFrame: 324,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/boss/volcano-turtle-king.webp",
      title: "\u3072\u3089\u3081\u304D\u5DE5\u623F\u306E\u30DC\u30B9",
      description: "\u3072\u3089\u3081\u304D\u5DE5\u623F\u306E\u30DC\u30B9\u3001\u3088\u3046\u304C\u3093\u30AC\u30E1\u738B\u3002\u30DC\u30B9\u3061\u3087\u3046\u305B\u3093\u3067 \u3059\u3054\u3055\u3092\u898B\u305B\u308B\u3068\u3001\u306A\u304B\u307E\u306B\u306A\u3063\u3066\u304F\u308C\u308B\u3088\u3002\u3084\u3055\u3057\u304F\u3066 \u307F\u3093\u306A\u306E\u4EBA\u6C17\u8005\u3002",
      favoriteSpot: "\u5DE5\u623F\u306E\u30D9\u30E9\u30F3\u30C0",
      stage: "boss",
      chainId: "volcano-turtle-king",
      traits: {
        mainColor: "\u3080\u3089\u3055\u304D",
        horns: 2,
        hornColor: "\u3057\u308D",
        ears: "\u5C0F\u3055\u3044",
        tail: "\u9577\u3044",
        wings: false,
        bodyShape: "\u3075\u3063\u304F\u3089",
        soundType: "harp",
        specialty: "\u5909\u8EAB",
        pattern: "none"
      }
    },
    {
      id: "aurora-sky-whale",
      name: "\u30AA\u30FC\u30ED\u30E9\u30AF\u30B8\u30E9",
      emoji: "\u{1F308}",
      landId: "mitsukeru",
      sheetFrame: 325,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/boss/aurora-sky-whale.webp",
      title: "\u307F\u3064\u3051\u308B\u68EE\u306E\u30DC\u30B9",
      description: "\u30AA\u30FC\u30ED\u30E9\u30AF\u30B8\u30E9\u306F \u307F\u3064\u3051\u308B\u68EE\u3092\u307E\u3082\u308B \u30DC\u30B9\u3002\u52DD\u8CA0\u306B\u52DD\u3064\u3068 \u30D1\u30FC\u30AF\u306E\u306A\u304B\u307E\u306B \u306A\u3063\u3066\u304F\u308C\u308B\u3088\uFF01",
      favoriteSpot: "\u68EE\u306E\u30A2\u30B9\u30EC\u30C1\u30C3\u30AF\u306E\u305D\u3070",
      stage: "boss",
      chainId: "aurora-sky-whale",
      traits: {
        mainColor: "\u3042\u304A",
        horns: 2,
        hornColor: "\u3057\u308D",
        ears: "\u306A\u3057",
        tail: "\u9577\u3044",
        wings: false,
        bodyShape: "\u3068\u304C\u308A",
        soundType: "boing",
        specialty: "\u97F3",
        pattern: "stripes"
      }
    },
    {
      id: "desert-sphinx",
      name: "\u3055\u3070\u304F\u30B9\u30D5\u30A3\u30F3\u30AF\u30B9",
      emoji: "\u{1F52E}",
      landId: "oto",
      sheetFrame: 326,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/boss/desert-sphinx.webp",
      title: "\u304A\u3068\u3082\u306E\u6D77\u306E\u30DC\u30B9",
      description: "\u3055\u3070\u304F\u30B9\u30D5\u30A3\u30F3\u30AF\u30B9\u306F \u304A\u3068\u3082\u306E\u6D77\u3092\u307E\u3082\u308B \u30DC\u30B9\u3002\u52DD\u8CA0\u306B\u52DD\u3064\u3068 \u30D1\u30FC\u30AF\u306E\u306A\u304B\u307E\u306B \u306A\u3063\u3066\u304F\u308C\u308B\u3088\uFF01",
      favoriteSpot: "\u6D77\u306E\u3055\u3093\u3054\u30D9\u30F3\u30C1",
      stage: "boss",
      chainId: "desert-sphinx",
      traits: {
        mainColor: "\u307F\u3069\u308A",
        horns: 0,
        hornColor: "\u3042\u304B",
        ears: "\u5927\u304D\u3044",
        tail: "\u306A\u3057",
        wings: true,
        bodyShape: "\u4E38\u578B",
        soundType: "marimba",
        specialty: "\u304B\u304F\u308C\u3093\u307C",
        pattern: "star"
      }
    },
    {
      id: "ancient-treant",
      name: "\u3053\u3060\u3044\u30C8\u30EC\u30F3\u30C8",
      emoji: "\u{1F48E}",
      landId: "ugokasu",
      sheetFrame: 327,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/boss/ancient-treant.webp",
      title: "\u3046\u3054\u304D\u306E\u5CF6\u306E\u30DC\u30B9",
      description: "\u3053\u3060\u3044\u30C8\u30EC\u30F3\u30C8\u306F \u3046\u3054\u304D\u306E\u5CF6\u3092\u307E\u3082\u308B \u30DC\u30B9\u3002\u52DD\u8CA0\u306B\u52DD\u3064\u3068 \u30D1\u30FC\u30AF\u306E\u306A\u304B\u307E\u306B \u306A\u3063\u3066\u304F\u308C\u308B\u3088\uFF01",
      favoriteSpot: "\u7A7A\u4E2D\u5EAD\u5712\u306E\u82B1\u30A2\u30FC\u30C1",
      stage: "boss",
      chainId: "ancient-treant",
      traits: {
        mainColor: "\u3042\u304A",
        horns: 2,
        hornColor: "\u3042\u304B",
        ears: "\u5927\u304D\u3044",
        tail: "\u307E\u308B\u3044",
        wings: false,
        bodyShape: "\u3075\u3063\u304F\u3089",
        soundType: "bubble",
        specialty: "\u97F3",
        pattern: "none"
      }
    },
    {
      id: "storm-unicorn",
      name: "\u3042\u3089\u3057\u30E6\u30CB\u30B3\u30FC\u30F3",
      emoji: "\u{1F388}",
      landId: "oto",
      sheetFrame: 328,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/boss/storm-unicorn.webp",
      title: "\u304A\u3068\u3082\u306E\u6D77\u306E\u30DC\u30B9",
      description: "\u304A\u3068\u3082\u306E\u6D77\u306E\u30DC\u30B9\u3001\u3042\u3089\u3057\u30E6\u30CB\u30B3\u30FC\u30F3\u3002\u30DC\u30B9\u3061\u3087\u3046\u305B\u3093\u3067 \u3059\u3054\u3055\u3092\u898B\u305B\u308B\u3068\u3001\u306A\u304B\u307E\u306B\u306A\u3063\u3066\u304F\u308C\u308B\u3088\u3002\u3084\u3055\u3057\u304F\u3066 \u307F\u3093\u306A\u306E\u4EBA\u6C17\u8005\u3002",
      favoriteSpot: "\u6D77\u306E\u3055\u3093\u3054\u30D9\u30F3\u30C1",
      stage: "boss",
      chainId: "storm-unicorn",
      traits: {
        mainColor: "\u3042\u304A",
        horns: 0,
        hornColor: "\u304D\u3044\u308D",
        ears: "\u5C0F\u3055\u3044",
        tail: "\u3057\u307E\u6A21\u69D8",
        wings: false,
        bodyShape: "\u3068\u304C\u308A",
        soundType: "flute",
        specialty: "\u3059\u3070\u3057\u3063\u3053\u3044",
        pattern: "stripes"
      }
    },
    {
      id: "frost-swan-queen",
      name: "\u3053\u304A\u308A\u30CF\u30AF\u30C1\u30E7\u30A6\u5973\u738B",
      emoji: "\u{1F98B}",
      landId: "oto",
      sheetFrame: 329,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/boss/frost-swan-queen.webp",
      title: "\u304A\u3068\u3082\u306E\u6D77\u306E\u30DC\u30B9",
      description: "\u304A\u3068\u3082\u306E\u6D77\u306E\u30DC\u30B9\u3001\u3053\u304A\u308A\u30CF\u30AF\u30C1\u30E7\u30A6\u5973\u738B\u3002\u30DC\u30B9\u3061\u3087\u3046\u305B\u3093\u3067 \u3059\u3054\u3055\u3092\u898B\u305B\u308B\u3068\u3001\u306A\u304B\u307E\u306B\u306A\u3063\u3066\u304F\u308C\u308B\u3088\u3002\u3084\u3055\u3057\u304F\u3066 \u307F\u3093\u306A\u306E\u4EBA\u6C17\u8005\u3002",
      favoriteSpot: "\u304A\u3068\u3082\u306E\u6D77\u306E\u7802\u6D5C",
      stage: "boss",
      chainId: "frost-swan-queen",
      traits: {
        mainColor: "\u30D4\u30F3\u30AF",
        horns: 2,
        hornColor: "\u3057\u308D",
        ears: "\u5927\u304D\u3044",
        tail: "\u9577\u3044",
        wings: true,
        bodyShape: "\u3075\u3063\u304F\u3089",
        soundType: "harp",
        specialty: "\u304B\u304F\u308C\u3093\u307C",
        pattern: "spots"
      }
    },
    {
      id: "golden-kabuto-emperor",
      name: "\u304A\u3046\u3054\u3093\u30AB\u30D6\u30C8\u7687\u5E1D",
      emoji: "\u{1F52E}",
      landId: "hirameki",
      sheetFrame: 330,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/boss/golden-kabuto-emperor.webp",
      title: "\u3072\u3089\u3081\u304D\u5DE5\u623F\u306E\u30DC\u30B9",
      description: "\u3072\u3089\u3081\u304D\u5DE5\u623F\u306E\u30DC\u30B9\u3001\u304A\u3046\u3054\u3093\u30AB\u30D6\u30C8\u7687\u5E1D\u3002\u30DC\u30B9\u3061\u3087\u3046\u305B\u3093\u3067 \u3059\u3054\u3055\u3092\u898B\u305B\u308B\u3068\u3001\u306A\u304B\u307E\u306B\u306A\u3063\u3066\u304F\u308C\u308B\u3088\u3002\u3084\u3055\u3057\u304F\u3066 \u307F\u3093\u306A\u306E\u4EBA\u6C17\u8005\u3002",
      favoriteSpot: "\u3072\u3089\u3081\u304D\u5DE5\u623F\u306E\u307E\u3048",
      stage: "boss",
      chainId: "golden-kabuto-emperor",
      traits: {
        mainColor: "\u304D\u3044\u308D",
        horns: 1,
        hornColor: "\u304D\u3044\u308D",
        ears: "\u5C0F\u3055\u3044",
        tail: "\u9577\u3044",
        wings: false,
        bodyShape: "\u4E38\u578B",
        soundType: "drum",
        specialty: "\u304A\u3064\u304B\u3044",
        pattern: "star"
      }
    },
    {
      id: "abyss-kraken",
      name: "\u3057\u3093\u304B\u3044\u30AF\u30E9\u30FC\u30B1\u30F3",
      emoji: "\u{1F48E}",
      landId: "mitsukeru",
      sheetFrame: 331,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/boss/abyss-kraken.webp",
      title: "\u307F\u3064\u3051\u308B\u68EE\u306E\u30DC\u30B9",
      description: "\u307F\u3064\u3051\u308B\u68EE\u306E\u30DC\u30B9\u3001\u3057\u3093\u304B\u3044\u30AF\u30E9\u30FC\u30B1\u30F3\u3002\u30DC\u30B9\u3061\u3087\u3046\u305B\u3093\u3067 \u3059\u3054\u3055\u3092\u898B\u305B\u308B\u3068\u3001\u306A\u304B\u307E\u306B\u306A\u3063\u3066\u304F\u308C\u308B\u3088\u3002\u3084\u3055\u3057\u304F\u3066 \u307F\u3093\u306A\u306E\u4EBA\u6C17\u8005\u3002",
      favoriteSpot: "\u68EE\u306E\u30A2\u30B9\u30EC\u30C1\u30C3\u30AF\u306E\u305D\u3070",
      stage: "boss",
      chainId: "abyss-kraken",
      traits: {
        mainColor: "\u30D4\u30F3\u30AF",
        horns: 0,
        hornColor: "\u3042\u304B",
        ears: "\u5927\u304D\u3044",
        tail: "\u9577\u3044",
        wings: true,
        bodyShape: "\u3068\u304C\u308A",
        soundType: "bubble",
        specialty: "\u304B\u304F\u308C\u3093\u307C",
        pattern: "star"
      }
    },
    {
      id: "clockwork-peacock",
      name: "\u305C\u3093\u307E\u3044\u30AF\u30B8\u30E3\u30AF",
      emoji: "\u{1F48E}",
      landId: "mitsukeru",
      sheetFrame: 332,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/boss/clockwork-peacock.webp",
      title: "\u307F\u3064\u3051\u308B\u68EE\u306E\u30DC\u30B9",
      description: "\u305C\u3093\u307E\u3044\u30AF\u30B8\u30E3\u30AF\u306F \u307F\u3064\u3051\u308B\u68EE\u3092\u307E\u3082\u308B \u30DC\u30B9\u3002\u52DD\u8CA0\u306B\u52DD\u3064\u3068 \u30D1\u30FC\u30AF\u306E\u306A\u304B\u307E\u306B \u306A\u3063\u3066\u304F\u308C\u308B\u3088\uFF01",
      favoriteSpot: "\u68EE\u306E\u30A2\u30B9\u30EC\u30C1\u30C3\u30AF\u306E\u305D\u3070",
      stage: "boss",
      chainId: "clockwork-peacock",
      traits: {
        mainColor: "\u304D\u3044\u308D",
        horns: 1,
        hornColor: "\u3057\u308D",
        ears: "\u306A\u3057",
        tail: "\u9577\u3044",
        wings: false,
        bodyShape: "\u3075\u3063\u304F\u3089",
        soundType: "bubble",
        specialty: "\u304A\u3064\u304B\u3044",
        pattern: "spots"
      }
    },
    {
      id: "glacier-fox-queen",
      name: "\u3072\u3087\u3046\u304C\u30AD\u30C4\u30CD\u5973\u738B",
      emoji: "\u{1F98A}",
      landId: "mitsukeru",
      sheetFrame: 333,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/boss/glacier-fox-queen.webp",
      title: "\u307F\u3064\u3051\u308B\u68EE\u306E\u30DC\u30B9",
      description: "\u3072\u3087\u3046\u304C\u30AD\u30C4\u30CD\u5973\u738B\u306F \u307F\u3064\u3051\u308B\u68EE\u3092\u307E\u3082\u308B \u30DC\u30B9\u3002\u52DD\u8CA0\u306B\u52DD\u3064\u3068 \u30D1\u30FC\u30AF\u306E\u306A\u304B\u307E\u306B \u306A\u3063\u3066\u304F\u308C\u308B\u3088\uFF01",
      favoriteSpot: "\u68EE\u306E\u30A2\u30B9\u30EC\u30C1\u30C3\u30AF\u306E\u305D\u3070",
      stage: "boss",
      chainId: "glacier-fox-queen",
      traits: {
        mainColor: "\u3080\u3089\u3055\u304D",
        horns: 1,
        hornColor: "\u304D\u3044\u308D",
        ears: "\u5C0F\u3055\u3044",
        tail: "\u3057\u307E\u6A21\u69D8",
        wings: true,
        bodyShape: "\u3068\u304C\u308A",
        soundType: "marimba",
        specialty: "\u3059\u3070\u3057\u3063\u3053\u3044",
        pattern: "star"
      }
    },
    {
      id: "tempest-albatross-king",
      name: "\u3042\u3089\u3057\u30A2\u30DB\u30A6\u30C9\u30EA\u738B",
      emoji: "\u{1F388}",
      landId: "oboeru",
      sheetFrame: 334,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/boss/tempest-albatross-king.webp",
      title: "\u304A\u307C\u3048\u308B\u907A\u8DE1\u306E\u30DC\u30B9",
      description: "\u304A\u307C\u3048\u308B\u907A\u8DE1\u306E\u30DC\u30B9\u3001\u3042\u3089\u3057\u30A2\u30DB\u30A6\u30C9\u30EA\u738B\u3002\u30DC\u30B9\u3061\u3087\u3046\u305B\u3093\u3067 \u3059\u3054\u3055\u3092\u898B\u305B\u308B\u3068\u3001\u306A\u304B\u307E\u306B\u306A\u3063\u3066\u304F\u308C\u308B\u3088\u3002\u3084\u3055\u3057\u304F\u3066 \u307F\u3093\u306A\u306E\u4EBA\u6C17\u8005\u3002",
      favoriteSpot: "\u304A\u307C\u3048\u308B\u907A\u8DE1\u306E\u77F3\u6BB5",
      stage: "boss",
      chainId: "tempest-albatross-king",
      traits: {
        mainColor: "\u3042\u304B",
        horns: 0,
        hornColor: "\u3042\u304B",
        ears: "\u5927\u304D\u3044",
        tail: "\u9577\u3044",
        wings: false,
        bodyShape: "\u4E38\u578B",
        soundType: "marimba",
        specialty: "\u304A\u3064\u304B\u3044",
        pattern: "none"
      }
    },
    {
      id: "magma-cerberus",
      name: "\u3088\u3046\u304C\u3093\u30B1\u30EB\u30D9\u30ED\u30B9",
      emoji: "\u{1F337}",
      landId: "mitsukeru",
      sheetFrame: 335,
      uiIcon: "https://tt-sensei.github.io/navi-character-/assets/web/fantasy/monsters/boss/magma-cerberus.webp",
      title: "\u307F\u3064\u3051\u308B\u68EE\u306E\u30DC\u30B9",
      description: "\u3088\u3046\u304C\u3093\u30B1\u30EB\u30D9\u30ED\u30B9\u306F \u307F\u3064\u3051\u308B\u68EE\u3092\u307E\u3082\u308B \u30DC\u30B9\u3002\u52DD\u8CA0\u306B\u52DD\u3064\u3068 \u30D1\u30FC\u30AF\u306E\u306A\u304B\u307E\u306B \u306A\u3063\u3066\u304F\u308C\u308B\u3088\uFF01",
      favoriteSpot: "\u68EE\u306E\u30A2\u30B9\u30EC\u30C1\u30C3\u30AF\u306E\u305D\u3070",
      stage: "boss",
      chainId: "magma-cerberus",
      traits: {
        mainColor: "\u30D4\u30F3\u30AF",
        horns: 0,
        hornColor: "\u304D\u3044\u308D",
        ears: "\u306A\u3057",
        tail: "\u307E\u308B\u3044",
        wings: true,
        bodyShape: "\u4E38\u578B",
        soundType: "harp",
        specialty: "\u304B\u304F\u308C\u3093\u307C",
        pattern: "none"
      }
    }
  ];
  function getNaviansByLand(landId) {
    if (landId === "plaza") return NAVIANS.filter((n) => n.stage !== "boss").slice(0, 4);
    return NAVIANS.filter((n) => n.landId === landId);
  }
  function getNavianById(id) {
    return NAVIANS.find((n) => n.id === id);
  }
  function getEncounterNaviansByLand(landId) {
    if (landId === "plaza") return [];
    return NAVIANS.filter((n) => n.landId === landId && n.stage === "base");
  }
  function getBossesByLand(landId) {
    if (landId === "plaza") return [];
    return NAVIANS.filter((n) => n.landId === landId && n.stage === "boss");
  }
  function createRandomTraits(overrides = {}) {
    const pick4 = (arr) => arr[Math.floor(Math.random() * arr.length)];
    const sounds = ["bell", "boing", "chirp", "flute", "marimba", "bubble", "harp", "drum"];
    return {
      mainColor: pick4(NAVIAN_COLORS),
      horns: pick4(NAVIAN_HORNS),
      hornColor: pick4(NAVIAN_HORN_COLORS),
      ears: pick4(NAVIAN_EARS),
      tail: pick4(NAVIAN_TAILS),
      wings: Math.random() < 0.5,
      bodyShape: pick4(NAVIAN_SHAPES),
      soundType: pick4(sounds),
      specialty: "\u304B\u304F\u308C\u3093\u307C",
      pattern: pick4(NAVIAN_PATTERNS),
      expression: "happy",
      ...overrides
    };
  }

  // src/data/buildings.ts
  var BUILDINGS = [
    {
      id: "monster-playhouse",
      landId: "plaza",
      name: "\u30E2\u30F3\u30B9\u30BF\u30FC\u306E\u304A\u3046\u3061",
      description: "\u30CA\u30D3\u30A2\u30F3\u305F\u3061\u304C\u306E\u3093\u3073\u308A\u904A\u3076\u30AD\u30CE\u30B3\u5C4B\u6839\u306E\u304A\u3046\u3061\u3002\u30EC\u30D9\u30EB\u30A2\u30C3\u30D7\u3059\u308B\u3068\u904A\u3073\u306B\u6765\u308B\u30CA\u30D3\u30A2\u30F3\u304C\u5897\u3048\u308B\u3088\uFF01",
      sheetFrame: 0,
      uiIcon: "assets/ui/building_0.png",
      mapX: 865,
      mapY: 495,
      scale: 0.25,
      starterLevel: 1,
      maxLevel: 3,
      costPoints: [0, 35, 65],
      costMaterial: [0, 0, 0]
    },
    {
      id: "sparkling-fountain",
      landId: "plaza",
      name: "\u304D\u3089\u3081\u304D\u5674\u6C34",
      description: "\u30BB\u30F3\u30C8\u30E9\u30EB\u5E83\u5834\u306E\u30B7\u30F3\u30DC\u30EB\u3002\u661F\u3042\u304B\u308A\u30D5\u30A7\u30B9\u30C6\u30A3\u30D0\u30EB\u306E\u591C\u306B\u306F\u30AD\u30E9\u30AD\u30E9\u3068\u5E7B\u60F3\u7684\u306B\u5149\u308A\u8F1D\u304D\u307E\u3059\u3002",
      sheetFrame: 1,
      uiIcon: "assets/ui/building_1.png",
      mapX: 1024,
      mapY: 488,
      scale: 0.24,
      starterLevel: 1,
      maxLevel: 3,
      costPoints: [0, 40, 75],
      costMaterial: [0, 0, 0]
    },
    {
      id: "monster-library",
      landId: "plaza",
      name: "\u30E2\u30F3\u30B9\u30BF\u30FC\u56F3\u66F8\u9928",
      description: "\u767A\u898B\u3057\u305F\u30CA\u30D3\u30A2\u30F3\u306E\u3072\u307F\u3064\u304C\u305F\u3063\u3077\u308A\u3064\u307E\u3063\u305F\u5C0F\u3055\u306A\u56F3\u66F8\u9928\u3002\u5E83\u5834\u304C\u3044\u3063\u305D\u3046\u306B\u304E\u3084\u304B\u306B\uFF01",
      sheetFrame: 2,
      uiIcon: "assets/ui/building_2.png",
      mapX: 1180,
      mapY: 495,
      scale: 0.25,
      starterLevel: 0,
      maxLevel: 3,
      costPoints: [30, 55, 85],
      costMaterial: [0, 0, 0]
    },
    {
      id: "forest-playground",
      landId: "mitsukeru",
      name: "\u68EE\u306E\u30A2\u30B9\u30EC\u30C1\u30C3\u30AF",
      description: "\u5927\u304D\u306A\u6728\u306E\u4E0A\u306B\u3067\u304D\u305F\u30C4\u30EA\u30FC\u30CF\u30A6\u30B9\u3068\u3064\u308A\u6A4B\u3002\u30E2\u30EA\u30E2\u30D5\u3084\u30AD\u30CE\u30D4\u30B3\u306E\u304A\u6C17\u306B\u5165\u308A\u30B9\u30DD\u30C3\u30C8\uFF01",
      sheetFrame: 4,
      uiIcon: "assets/ui/building_3.png",
      mapX: 1024,
      mapY: 162,
      scale: 0.27,
      starterLevel: 0,
      maxLevel: 3,
      costPoints: [25, 50, 80],
      materialId: "forest-leaf",
      costMaterial: [1, 2, 4]
    },
    {
      id: "memory-tower",
      landId: "oboeru",
      name: "\u8A18\u61B6\u306E\u5854",
      description: "\u3066\u3063\u307A\u3093\u306E\u7D50\u6676\u304C\u3084\u3055\u3057\u304F\u5149\u308B\u53E4\u4EE3\u306E\u5854\u3002\u5915\u65B9\u3084\u591C\u306B\u306A\u308B\u3068\u907A\u8DE1\u3092\u7F8E\u3057\u304F\u7167\u3089\u3057\u307E\u3059\u3002",
      sheetFrame: 5,
      uiIcon: "assets/ui/building_4.png",
      mapX: 1690,
      mapY: 286,
      scale: 0.26,
      starterLevel: 0,
      maxLevel: 3,
      costPoints: [25, 50, 80],
      materialId: "ruin-stone",
      costMaterial: [1, 2, 4]
    },
    {
      id: "invention-workshop",
      landId: "hirameki",
      name: "\u767A\u660E\u5DE5\u623F",
      description: "\u5927\u304D\u306A\u6B6F\u8ECA\u3068\u30AC\u30E9\u30B9\u306E\u30C9\u30FC\u30E0\u304C\u81EA\u6162\u306E\u5DE5\u623F\u3002\u30CF\u30B0\u30EB\u30F3\u3068\u30D4\u30AB\u30EA\u30F3\u304C\u65B0\u3057\u3044\u304A\u3082\u3061\u3083\u3092\u4F5C\u3063\u3066\u3044\u308B\u3088\u3002",
      sheetFrame: 6,
      uiIcon: "assets/ui/building_5.png",
      mapX: 1665,
      mapY: 710,
      scale: 0.27,
      starterLevel: 0,
      maxLevel: 3,
      costPoints: [25, 50, 80],
      materialId: "workshop-gear",
      costMaterial: [1, 2, 4]
    },
    {
      id: "sky-garden",
      landId: "ugokasu",
      name: "\u7A7A\u4E2D\u5EAD\u5712",
      description: "\u30D1\u30B9\u30C6\u30EB\u8272\u306E\u82B1\u306E\u30A2\u30FC\u30C1\u3068\u5C0F\u3055\u306A\u98A8\u8ECA\u304C\u56DE\u308B\u3001\u5922\u307F\u305F\u3044\u306A\u3046\u3054\u304D\u306E\u5CF6\u306E\u5EAD\u5712\u3002",
      sheetFrame: 8,
      uiIcon: "assets/ui/building_6.png",
      mapX: 1015,
      mapY: 812,
      scale: 0.27,
      starterLevel: 0,
      maxLevel: 3,
      costPoints: [25, 50, 80],
      materialId: "sky-feather",
      costMaterial: [1, 2, 4]
    },
    {
      id: "grand-circus",
      landId: "kirikae",
      name: "\u5927\u30B5\u30FC\u30AB\u30B9\u30C6\u30F3\u30C8",
      description: "\u8D64\u3068\u30AF\u30EA\u30FC\u30E0\u8272\u306E\u3057\u307E\u3057\u307E\u30C6\u30F3\u30C8\uFF01\u661F\u306E\u304B\u3056\u308A\u304C\u3086\u308C\u3066\u3001\u697D\u3057\u3044\u30B7\u30E7\u30FC\u304C\u306F\u3058\u307E\u308B\u3088\u3002",
      sheetFrame: 9,
      uiIcon: "assets/ui/building_7.png",
      mapX: 365,
      mapY: 642,
      scale: 0.28,
      starterLevel: 0,
      maxLevel: 3,
      costPoints: [25, 50, 80],
      materialId: "circus-star",
      costMaterial: [1, 2, 4]
    },
    {
      id: "music-hall",
      landId: "oto",
      name: "\u97F3\u697D\u5802",
      description: "\u771F\u73E0\u307F\u305F\u3044\u306B\u304D\u3089\u3081\u304F\u5927\u304D\u306A\u8C9D\u304C\u3089\u306E\u97F3\u697D\u5802\u3002\u6D77\u306E\u30CA\u30D3\u30A2\u30F3\u305F\u3061\u304C\u3059\u3066\u304D\u306A\u5408\u594F\u3092\u3057\u3066\u304F\u308C\u307E\u3059\u3002",
      sheetFrame: 10,
      uiIcon: "assets/ui/building_8.png",
      mapX: 425,
      mapY: 222,
      scale: 0.27,
      starterLevel: 0,
      maxLevel: 3,
      costPoints: [25, 50, 80],
      materialId: "sea-pearl",
      costMaterial: [1, 2, 4]
    }
  ];
  function getBuildingById(id) {
    return BUILDINGS.find((b) => b.id === id);
  }

  // src/data/lands.ts
  var LANDS = [
    {
      id: "plaza",
      name: "\u30BB\u30F3\u30C8\u30E9\u30EB\u5E83\u5834",
      subtitle: "\u6848\u5185\u6240\u30FB\u5EFA\u8A2D\u30FB\u307F\u3093\u306A\u306E\u5E83\u5834",
      description: "\u30D1\u30FC\u30AF\u306E\u307E\u3093\u306A\u304B\u306B\u3042\u308B\u82B1\u3044\u3063\u3071\u3044\u306E\u5E83\u5834\u3002\u30E2\u30F3\u30B9\u30BF\u30FC\u306E\u304A\u3046\u3061\u3084\u3001\u304D\u3089\u3081\u304D\u5674\u6C34\u306B\u30CA\u30D3\u30A2\u30F3\u305F\u3061\u304C\u96C6\u307E\u308A\u307E\u3059\u3002",
      color: "#e6a23c",
      mapX: 1024,
      mapY: 512,
      zoom: 1.45
    },
    {
      id: "mitsukeru",
      name: "\u307F\u3064\u3051\u308B\u68EE",
      subtitle: "\u8996\u899A\u63A2\u7D22\u30FB\u5F62\u306E\u8A8D\u8B58",
      description: "\u30AD\u30E9\u30AD\u30E9\u5149\u308B\u30AD\u30CE\u30B3\u3084\u6728\u306E\u5B9F\u304C\u3044\u3063\u3071\u3044\u306E\u3075\u3057\u304E\u306A\u68EE\u3002\u3088\u304F\u898B\u3066\u304A\u5B9D\u3092\u898B\u3064\u3051\u3088\u3046\uFF01",
      color: "#3aa667",
      mapX: 1024,
      mapY: 185,
      zoom: 1.75,
      materialId: "forest-leaf",
      materialName: "\u68EE\u306E\u30EA\u30FC\u30D5",
      materialIcon: "\u{1F343}"
    },
    {
      id: "oboeru",
      name: "\u304A\u307C\u3048\u308B\u907A\u8DE1",
      subtitle: "\u8A18\u61B6\u30FB\u9806\u5E8F\u30FB\u4F4D\u7F6E",
      description: "\u91D1\u8272\u306E\u77F3\u67F1\u304C\u306A\u3089\u3076\u53E4\u4EE3\u306E\u907A\u8DE1\u3002\u5149\u308B\u30EB\u30FC\u30F3\u306E\u9806\u756A\u3092\u3057\u3063\u304B\u308A\u899A\u3048\u3066\u307F\u3088\u3046\uFF01",
      color: "#d49a2a",
      mapX: 1680,
      mapY: 315,
      zoom: 1.75,
      materialId: "ruin-stone",
      materialName: "\u907A\u8DE1\u306E\u7D50\u6676",
      materialIcon: "\u{1F48E}"
    },
    {
      id: "hirameki",
      name: "\u3072\u3089\u3081\u304D\u5DE5\u623F",
      subtitle: "\u63A8\u7406\u30FB\u898F\u5247\u30FB\u5206\u985E",
      description: "\u6B6F\u8ECA\u3068\u661F\u306E\u304B\u3051\u3089\u304C\u96C6\u307E\u308B\u767A\u660E\u306E\u5E83\u5834\u3002\u304D\u307E\u308A\u3092\u898B\u3064\u3051\u3066\u4EF2\u9593\u5206\u3051\u3057\u3088\u3046\uFF01",
      color: "#d97538",
      mapX: 1660,
      mapY: 745,
      zoom: 1.75,
      materialId: "workshop-gear",
      materialName: "\u3072\u3089\u3081\u304D\u6B6F\u8ECA",
      materialIcon: "\u2699\uFE0F"
    },
    {
      id: "ugokasu",
      name: "\u3046\u3054\u304D\u306E\u5CF6",
      subtitle: "\u7A7A\u9593\u8A8D\u77E5\u30FB\u64CD\u4F5C",
      description: "\u304D\u308C\u3044\u306A\u6C34\u306E\u3046\u3048\u306B\u3046\u304B\u3076\u7DD1\u306E\u5CF6\u3002\u304F\u308B\u304F\u308B\u56DE\u3057\u3066\u9053\u3092\u3064\u306A\u3052\u3066\u307F\u3088\u3046\uFF01",
      color: "#2e9bd6",
      mapX: 1015,
      mapY: 840,
      zoom: 1.75,
      materialId: "sky-feather",
      materialName: "\u305D\u3089\u306E\u7FBD\u6839",
      materialIcon: "\u{1FABD}"
    },
    {
      id: "kirikae",
      name: "\u304D\u308A\u304B\u3048\u30B5\u30FC\u30AB\u30B9",
      subtitle: "\u6CE8\u610F\u30FB\u6291\u5236\u30FB\u5207\u308A\u66FF\u3048",
      description: "\u30AB\u30E9\u30D5\u30EB\u306A\u65D7\u304C\u3086\u308C\u308B\u305F\u306E\u3057\u3044\u30B5\u30FC\u30AB\u30B9\u5E83\u5834\u3002\u30EB\u30FC\u30EB\u306B\u5408\u308F\u305B\u3066\u3059\u3070\u3084\u304F\u5224\u65AD\u3057\u3088\u3046\uFF01",
      color: "#e05872",
      mapX: 365,
      mapY: 680,
      zoom: 1.75,
      materialId: "circus-star",
      materialName: "\u30B5\u30FC\u30AB\u30B9\u306E\u661F",
      materialIcon: "\u{1F3AA}"
    },
    {
      id: "oto",
      name: "\u304A\u3068\u3082\u306E\u6D77",
      subtitle: "\u8074\u899A\u30FB\u30EA\u30BA\u30E0\u30FB\u8A18\u61B6",
      description: "\u30D1\u30B9\u30C6\u30EB\u8272\u306E\u8C9D\u304C\u3089\u304C\u6B4C\u3046\u304A\u3060\u3084\u304B\u306A\u5165\u308A\u6C5F\u3002\u8033\u3092\u3059\u307E\u305B\u3066\u30EA\u30BA\u30E0\u3092\u307E\u306D\u3057\u3066\u307F\u3088\u3046\uFF01",
      color: "#7f62d9",
      mapX: 415,
      mapY: 245,
      zoom: 1.75,
      materialId: "sea-pearl",
      materialName: "\u3046\u307F\u306E\u771F\u73E0",
      materialIcon: "\u{1F41A}"
    }
  ];
  function getLand(id) {
    return LANDS.find((l) => l.id === id) ?? LANDS[0];
  }

  // src/scenes/ParkScene.ts
  var WORLD_W = 2048;
  var WORLD_H = 1024;
  var FOUNTAIN_X = 1024;
  var FOUNTAIN_Y = 488;
  var FESTIVAL_NAVIAN_LINES = {
    "purun-little-magic-slime": ["\u30DD\u30EF\u30EF\u30F3\u266A \u30E9\u30F3\u30BF\u30F3\u3042\u3063\u305F\u304B\u3044\u306D\uFF01", "\u307F\u3093\u306A\u3068\u3044\u3063\u3057\u3087\u3067 \u307D\u304B\u307D\u304B\u301C\uFF01"],
    "happa-squirrel-leafy": ["\u30D4\u30D4\u30C3\u266A \u307B\u3057\u306E\u304A\u307E\u3064\u308A\u3060\u30FC\uFF01", "\u30AD\u30E9\u30AD\u30E9\u3067 \u3046\u308C\u3057\u304F\u306A\u3063\u3061\u3083\u3046\uFF01"],
    "kinoko-apple-mushroom": ["\u30DD\u30B3\u30DD\u30B3\u266A \u307B\u3057\u306E\u304A\u307E\u3064\u308A\u3060\u30FC\uFF01", "\u30AD\u30E9\u30AD\u30E9\u3067 \u304B\u304F\u308C\u3093\u307C\u308F\u3059\u308C\u3061\u3083\u3046\uFF01"],
    "yukimaru-snow-puff": ["\u30DD\u30EF\u30EF\u30F3\u266A \u3086\u304D\u307F\u305F\u3044\u306B\u30AD\u30E9\u30AD\u30E9\u301C\uFF01", "\u308F\u30FC\u3044\uFF01\u307F\u3093\u306A\u3068\u8F2A\u306B\u306A\u3063\u3066\u8E0A\u308D\u3046\uFF01"],
    "hinoko-ember-newt": ["\u30D4\u30D4\u30C3\u266A \u82B1\u706B\u307F\u305F\u3044\u306B\u30AD\u30E9\u30AD\u30E9\u301C\uFF01", "\u307B\u306E\u304A\u3082 \u3086\u3089\u3086\u3089\u8E0A\u3063\u3066\u308B\u3088\uFF01"]
  };
  var DAY_NAVIAN_LINES = [
    "\u308F\u30FC\u3044\uFF01\u306A\u3067\u3066\u304F\u308C\u3066\u3042\u308A\u304C\u3068\u3046\u{1F496}",
    "\u3044\u3063\u3057\u3087\u306B\u904A\u307C\u3046\u306D\u301C\u266A",
    "\u30D1\u30FC\u30AF\u3063\u3066 \u305F\u306E\u3057\u3044\u306D\u2728"
  ];
  var ParkScene = class extends phaser_global_shim_default.Scene {
    cb;
    buildingVisuals = /* @__PURE__ */ new Map();
    navians = [];
    navianTextureLoading = /* @__PURE__ */ new Set();
    timeOverlay;
    fireflies = [];
    starSparkles = [];
    fountainSparkles = [];
    skyLanterns = [];
    plazaLamps = [];
    fountainHalo;
    fountainRing;
    landTags = [];
    currentFocusLand = null;
    festivalMode = false;
    fireworkTimer = 1.4;
    isDragging = false;
    dragStartX = 0;
    dragStartY = 0;
    camStartX = 0;
    camStartY = 0;
    dragMoved = false;
    pointerStartedOnCanvas = false;
    overviewZoom = 0.72;
    simTime = 0;
    isCreated = false;
    lastParkTime = "day";
    constructor() {
      super("ParkScene");
    }
    setCallbacks(cb) {
      this.cb = cb;
    }
    preload() {
      this.load.image("park-map", "assets/backgrounds/park_map.png");
      this.load.spritesheet("buildings", "assets/sprites/buildings_sheet_4x4.png", {
        frameWidth: 512,
        frameHeight: 512
      });
    }
    create() {
      this.isCreated = true;
      this.buildingVisuals.clear();
      this.navians = [];
      this.fireflies = [];
      this.starSparkles = [];
      this.fountainSparkles = [];
      this.skyLanterns = [];
      this.plazaLamps = [];
      this.landTags = [];
      this.currentFocusLand = null;
      this.festivalMode = false;
      this.fireworkTimer = 1.4;
      this.ensureGlowTexture();
      this.ensureStarSparkleTexture();
      this.ensureSkyLanternTexture();
      this.ensureFountainRingTexture();
      this.add.image(WORLD_W / 2, WORLD_H / 2, "park-map").setOrigin(0.5, 0.5).setDepth(0);
      this.fountainRing = this.add.image(FOUNTAIN_X, FOUNTAIN_Y + 8, "fountain-ring").setScale(1.15, 0.68).setTint(11072767).setBlendMode(phaser_global_shim_default.BlendModes.ADD).setDepth(3).setAlpha(0);
      const lampOffsets = [
        { dx: -175, dy: -52 },
        { dx: 175, dy: -52 },
        { dx: -195, dy: 42 },
        { dx: 195, dy: 42 },
        { dx: -95, dy: 96 },
        { dx: 95, dy: 96 }
      ];
      lampOffsets.forEach((off, idx) => {
        const img = this.add.image(FOUNTAIN_X + off.dx, FOUNTAIN_Y + off.dy, "soft-glow").setScale(1.55).setTint(idx % 2 === 0 ? 16766330 : 16758741).setBlendMode(phaser_global_shim_default.BlendModes.ADD).setDepth(3.5).setAlpha(0);
        this.plazaLamps.push({ img, phase: idx * 1.05, baseScale: 1.55 });
      });
      BUILDINGS.forEach((def, idx) => {
        const glow = this.add.image(def.mapX, def.mapY - 14, "soft-glow").setScale(1.8).setTint(def.id === "sparkling-fountain" ? 10417407 : 16769154).setAlpha(0).setBlendMode(phaser_global_shim_default.BlendModes.ADD).setDepth(4);
        const sprite = this.add.sprite(def.mapX, def.mapY, "buildings", def.sheetFrame).setOrigin(0.5, 0.72).setScale(def.scale).setDepth(5).setVisible(false).setInteractive({ useHandCursor: true });
        sprite.on("pointerup", (ptr) => {
          if (this.dragMoved || !this.pointerStartedOnCanvas || ptr.event?.target !== this.game.canvas) return;
          if (def.id === "sparkling-fountain") {
            if (this.festivalMode) {
              this.launchFirework(FOUNTAIN_X + (Math.random() - 0.5) * 180, FOUNTAIN_Y - 110 - Math.random() * 65);
              audio.playFireworkChime();
              return;
            }
            const isNight = this.cb?.getSave().parkTime === "night";
            if (isNight && this.cb?.onOpenFestival) {
              audio.playFestivalStart();
              this.cb.onOpenFestival();
              return;
            }
          }
          audio.playPop();
          this.cb?.onSelectLand(def.landId);
        });
        const starsText = this.add.text(def.mapX, def.mapY - 68, "", {
          fontFamily: "VarelaRound, sans-serif",
          fontSize: "15px",
          color: "#ffe26a",
          stroke: "#4a321f",
          strokeThickness: 4
        }).setOrigin(0.5).setDepth(7).setVisible(false);
        this.buildingVisuals.set(def.id, {
          id: def.id,
          sprite,
          glow,
          starsText,
          baseGlowAlpha: 0,
          baseGlowScale: 1.8,
          pulsePhase: idx * 0.85
        });
      });
      this.fountainHalo = this.add.image(FOUNTAIN_X, FOUNTAIN_Y - 16, "soft-glow").setScale(2.2).setTint(8185599).setBlendMode(phaser_global_shim_default.BlendModes.ADD).setDepth(4.2).setAlpha(0);
      const fountainColors = [16777215, 11073023, 16771476, 16762604];
      for (let i = 0; i < 20; i++) {
        const img = this.add.image(FOUNTAIN_X, FOUNTAIN_Y - 12, "star-sparkle").setScale(0.32).setTint(fountainColors[i % fountainColors.length]).setBlendMode(phaser_global_shim_default.BlendModes.ADD).setDepth(17).setAlpha(0);
        this.fountainSparkles.push({
          img,
          phase: i / 20 * Math.PI * 2,
          speed: 1.15 + i % 4 * 0.25,
          radiusX: 28 + i % 5 * 16,
          height: 62 + i % 3 * 32,
          baseScale: 0.24 + i % 3 * 0.1
        });
      }
      for (const land of LANDS) {
        const tag = this.createLandSignpost(land.id, land.name, land.color, land.mapX, land.mapY + 62);
        this.landTags.push(tag);
      }
      const fireflyTints = [16773798, 12120831, 16762088, 13746175];
      for (let i = 0; i < 56; i++) {
        const fx = 100 + Math.random() * (WORLD_W - 200);
        const fy = 70 + Math.random() * (WORLD_H - 140);
        const baseScale = 0.2 + Math.random() * 0.28;
        const img = this.add.image(fx, fy, "soft-glow").setScale(baseScale).setTint(fireflyTints[i % fireflyTints.length]).setBlendMode(phaser_global_shim_default.BlendModes.ADD).setDepth(16).setAlpha(0.28);
        this.fireflies.push({
          img,
          baseX: fx,
          baseY: fy,
          baseScale,
          phase: Math.random() * Math.PI * 2,
          speed: 0.85 + Math.random() * 1.45
        });
      }
      const starTints = [16775106, 12316415, 16765424, 16777215];
      for (let i = 0; i < 48; i++) {
        const sx = 90 + Math.random() * (WORLD_W - 180);
        const sy = 55 + Math.random() * (WORLD_H - 130);
        const baseScale = 0.24 + Math.random() * 0.36;
        const img = this.add.image(sx, sy, "star-sparkle").setScale(baseScale).setTint(starTints[i % starTints.length]).setBlendMode(phaser_global_shim_default.BlendModes.ADD).setDepth(17).setAlpha(0);
        this.starSparkles.push({
          img,
          baseScale,
          phase: Math.random() * Math.PI * 2,
          speed: 1.6 + Math.random() * 2.2
        });
      }
      for (let i = 0; i < 24; i++) {
        const plazaFocused = i < 14;
        const baseX = plazaFocused ? FOUNTAIN_X + (Math.random() - 0.5) * 620 : 160 + Math.random() * (WORLD_W - 320);
        const minY = plazaFocused ? 230 : 80;
        const maxY = plazaFocused ? 680 : WORLD_H - 100;
        const startY = minY + Math.random() * (maxY - minY);
        const baseScale = 0.42 + Math.random() * 0.36;
        const img = this.add.image(baseX, startY, "sky-lantern").setScale(baseScale).setDepth(18).setAlpha(0);
        this.skyLanterns.push({
          img,
          baseX,
          y: startY,
          minY,
          maxY,
          speedY: 16 + Math.random() * 18,
          swayAmp: 12 + Math.random() * 18,
          swaySpeed: 0.7 + Math.random() * 0.85,
          phase: Math.random() * Math.PI * 2,
          baseScale,
          plazaFocused
        });
      }
      this.timeOverlay = this.add.rectangle(WORLD_W / 2, WORLD_H / 2, WORLD_W + 400, WORLD_H + 400, 1448783, 0).setDepth(14);
      const cam = this.cameras.main;
      cam.setBounds(0, 0, WORLD_W, WORLD_H);
      this.updateOverviewZoom();
      cam.centerOn(WORLD_W / 2, WORLD_H / 2);
      cam.setZoom(this.overviewZoom);
      this.input.on("pointerdown", (ptr) => {
        this.pointerStartedOnCanvas = ptr.event?.target === this.game.canvas;
        if (!this.pointerStartedOnCanvas || this.currentFocusLand !== null || this.festivalMode) return;
        this.isDragging = true;
        this.dragMoved = false;
        this.dragStartX = ptr.x;
        this.dragStartY = ptr.y;
        this.camStartX = cam.scrollX;
        this.camStartY = cam.scrollY;
      });
      this.input.on("pointermove", (ptr) => {
        if (!this.isDragging || !ptr.isDown) return;
        const dx = ptr.x - this.dragStartX;
        const dy = ptr.y - this.dragStartY;
        if (Math.hypot(dx, dy) > 8) this.dragMoved = true;
        cam.scrollX = this.camStartX - dx / cam.zoom;
        cam.scrollY = this.camStartY - dy / cam.zoom;
      });
      this.input.on("pointerup", () => {
        this.isDragging = false;
        this.time.delayedCall(60, () => {
          this.dragMoved = false;
          this.pointerStartedOnCanvas = false;
        });
      });
      this.input.on("wheel", (_ptr, _go, _dx, dy) => {
        if (this.currentFocusLand !== null || this.festivalMode) return;
        const nextZoom = phaser_global_shim_default.Math.Clamp(cam.zoom - dy * 8e-4, this.overviewZoom, 1.85);
        cam.setZoom(nextZoom);
      });
      this.scale.on("resize", this.handleResize, this);
      this.events.once("shutdown", () => {
        this.isCreated = false;
        this.scale.off("resize", this.handleResize, this);
      });
      if (this.cb) {
        this.syncFromSave(this.cb.getSave());
      }
    }
    ensureGlowTexture() {
      if (this.textures.exists("soft-glow")) return;
      const canvasTex = this.textures.createCanvas("soft-glow", 128, 128);
      if (!canvasTex) return;
      const ctx = canvasTex.getContext();
      const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
      grad.addColorStop(0, "rgba(255,255,255,1)");
      grad.addColorStop(0.35, "rgba(255,244,196,0.55)");
      grad.addColorStop(1, "rgba(255,244,196,0)");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 128, 128);
      canvasTex.refresh();
    }
    ensureStarSparkleTexture() {
      if (this.textures.exists("star-sparkle")) return;
      const canvasTex = this.textures.createCanvas("star-sparkle", 64, 64);
      if (!canvasTex) return;
      const ctx = canvasTex.getContext();
      const grad = ctx.createRadialGradient(32, 32, 1, 32, 32, 28);
      grad.addColorStop(0, "rgba(255,255,255,1)");
      grad.addColorStop(0.35, "rgba(255,250,210,0.45)");
      grad.addColorStop(1, "rgba(255,250,210,0)");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 64, 64);
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.moveTo(32, 4);
      ctx.quadraticCurveTo(34, 30, 60, 32);
      ctx.quadraticCurveTo(34, 34, 32, 60);
      ctx.quadraticCurveTo(30, 34, 4, 32);
      ctx.quadraticCurveTo(30, 30, 32, 4);
      ctx.closePath();
      ctx.fill();
      canvasTex.refresh();
    }
    ensureSkyLanternTexture() {
      if (this.textures.exists("sky-lantern")) return;
      const canvasTex = this.textures.createCanvas("sky-lantern", 64, 64);
      if (!canvasTex) return;
      const ctx = canvasTex.getContext();
      const outer = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
      outer.addColorStop(0, "rgba(255, 224, 130, 0.85)");
      outer.addColorStop(0.45, "rgba(255, 168, 92, 0.35)");
      outer.addColorStop(1, "rgba(255, 140, 72, 0)");
      ctx.fillStyle = outer;
      ctx.fillRect(0, 0, 64, 64);
      const bodyGrad = ctx.createLinearGradient(32, 14, 32, 48);
      bodyGrad.addColorStop(0, "#ffae66");
      bodyGrad.addColorStop(0.55, "#ffd778");
      bodyGrad.addColorStop(1, "#fff8cc");
      ctx.fillStyle = bodyGrad;
      ctx.beginPath();
      ctx.moveTo(22, 18);
      ctx.quadraticCurveTo(32, 12, 42, 18);
      ctx.lineTo(39, 44);
      ctx.quadraticCurveTo(32, 47, 25, 44);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "rgba(214, 102, 44, 0.55)";
      ctx.lineWidth = 1.6;
      ctx.stroke();
      const flame = ctx.createRadialGradient(32, 40, 1, 32, 40, 8);
      flame.addColorStop(0, "#ffffff");
      flame.addColorStop(0.6, "rgba(255, 240, 160, 0.85)");
      flame.addColorStop(1, "rgba(255, 200, 90, 0)");
      ctx.fillStyle = flame;
      ctx.beginPath();
      ctx.arc(32, 40, 8, 0, Math.PI * 2);
      ctx.fill();
      canvasTex.refresh();
    }
    ensureFountainRingTexture() {
      if (this.textures.exists("fountain-ring")) return;
      const canvasTex = this.textures.createCanvas("fountain-ring", 256, 256);
      if (!canvasTex) return;
      const ctx = canvasTex.getContext();
      const grad = ctx.createRadialGradient(128, 128, 36, 128, 128, 124);
      grad.addColorStop(0, "rgba(150, 240, 255, 0)");
      grad.addColorStop(0.55, "rgba(160, 242, 255, 0.25)");
      grad.addColorStop(0.75, "rgba(255, 240, 175, 0.45)");
      grad.addColorStop(0.88, "rgba(255, 196, 236, 0.35)");
      grad.addColorStop(1, "rgba(255, 196, 236, 0)");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 256, 256);
      ctx.strokeStyle = "rgba(255, 252, 224, 0.72)";
      ctx.lineWidth = 3;
      ctx.setLineDash([12, 10]);
      ctx.beginPath();
      ctx.arc(128, 128, 96, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = "rgba(166, 242, 255, 0.65)";
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 8]);
      ctx.beginPath();
      ctx.arc(128, 128, 72, 0, Math.PI * 2);
      ctx.stroke();
      canvasTex.refresh();
    }
    createLandSignpost(landId, name, colorHex, x, y) {
      const colorNum = parseInt(colorHex.replace("#", ""), 16);
      const label = this.add.text(0, 0, name, {
        fontFamily: 'VarelaRound, "Hiragino Maru Gothic ProN", sans-serif',
        fontSize: "18px",
        fontStyle: "bold",
        color: "#ffffff",
        stroke: "#473221",
        strokeThickness: 4
      }).setOrigin(0.5);
      const padX = 18;
      const w = label.width + padX * 2;
      const h = 36;
      const bg = this.add.graphics();
      bg.fillStyle(4665889, 0.25);
      bg.fillRoundedRect(-w / 2, -h / 2 + 4, w, h, 18);
      bg.fillStyle(colorNum, 0.96);
      bg.fillRoundedRect(-w / 2, -h / 2, w, h, 18);
      bg.lineStyle(3, 16775920, 1);
      bg.strokeRoundedRect(-w / 2, -h / 2, w, h, 18);
      const container = this.add.container(x, y, [bg, label]).setDepth(12);
      const hitZone = this.add.zone(x, y, w + 16, h + 16).setDepth(13).setInteractive({ useHandCursor: true });
      hitZone.on("pointerover", () => {
        if (this.festivalMode) return;
        this.tweens.add({ targets: container, scale: 1.08, duration: 120 });
      });
      hitZone.on("pointerout", () => {
        this.tweens.add({ targets: container, scale: 1, duration: 120 });
      });
      hitZone.on("pointerup", (ptr) => {
        if (this.festivalMode) return;
        if (this.dragMoved || !this.pointerStartedOnCanvas || ptr.event?.target !== this.game.canvas) return;
        audio.playPop();
        this.cb?.onSelectLand(landId);
      });
      return container;
    }
    updateOverviewZoom() {
      const w = this.scale.width || 1280;
      const h = this.scale.height || 720;
      const zoomX = w / WORLD_W;
      const zoomY = h / WORLD_H;
      this.overviewZoom = Math.max(zoomX, zoomY);
    }
    computeFestivalZoom() {
      const w = this.scale.width || 1280;
      const h = this.scale.height || 720;
      const fitW = w / 680;
      const fitH = h / 440;
      return phaser_global_shim_default.Math.Clamp(Math.min(fitW, fitH), Math.max(this.overviewZoom * 1.35, 1.1), 1.85);
    }
    handleResize() {
      this.updateOverviewZoom();
      if (this.festivalMode) {
        this.cameras.main.setZoom(this.computeFestivalZoom());
        this.cameras.main.centerOn(FOUNTAIN_X, FOUNTAIN_Y - 6);
      } else if (this.currentFocusLand === null) {
        this.cameras.main.setZoom(this.overviewZoom);
        this.cameras.main.centerOn(WORLD_W / 2, WORLD_H / 2);
      }
    }
    setFestivalMode(active) {
      this.festivalMode = active;
      if (!this.isCreated) return;
      const cam = this.cameras.main;
      if (!cam) return;
      this.landTags.forEach((tag) => tag.setVisible(!active));
      if (active) {
        this.currentFocusLand = null;
        const targetZoom = this.computeFestivalZoom();
        cam.pan(FOUNTAIN_X, FOUNTAIN_Y - 6, 560, "Sine.easeInOut", true);
        cam.zoomTo(targetZoom, 560, "Sine.easeInOut", true);
        const total = this.navians.length;
        this.navians.forEach((n, idx) => {
          const pos = this.getGatheringPosition(idx, total, this.simTime);
          if (Math.hypot(n.sprite.x - pos.x, n.sprite.y - pos.y) > 220) {
            n.sprite.setPosition(
              phaser_global_shim_default.Math.Linear(n.sprite.x, pos.x, 0.72),
              phaser_global_shim_default.Math.Linear(n.sprite.y, pos.y, 0.72)
            );
          }
        });
        this.launchFirework(FOUNTAIN_X - 140, FOUNTAIN_Y - 125);
        this.time.delayedCall(260, () => {
          if (this.isCreated && this.festivalMode) {
            this.launchFirework(FOUNTAIN_X + 145, FOUNTAIN_Y - 135);
          }
        });
      } else if (this.currentFocusLand === null) {
        this.updateOverviewZoom();
        cam.pan(WORLD_W / 2, WORLD_H / 2, 520, "Sine.easeInOut", true);
        cam.zoomTo(this.overviewZoom, 520, "Sine.easeInOut", true);
      }
    }
    getGatheredNavianIds() {
      return this.navians.map((n) => n.id);
    }
    syncFromSave(save) {
      if (!this.isCreated) return;
      for (const def of BUILDINGS) {
        const vis = this.buildingVisuals.get(def.id);
        if (!vis) continue;
        const lv = save.buildings[def.id] ?? 0;
        vis.sprite.setVisible(lv > 0);
        vis.starsText.setVisible(lv > 0);
        if (lv > 0) {
          vis.starsText.setText("\u2605".repeat(lv));
        }
      }
      this.syncNavians(save);
      this.applyParkTime(save.parkTime, save);
    }
    syncNavians(save) {
      const RESIDENTS = [
        "purun-little-magic-slime",
        "happa-squirrel-leafy",
        "kinoko-apple-mushroom",
        "yukimaru-snow-puff",
        "hinoko-ember-newt"
      ];
      const activeIds = new Set(RESIDENTS);
      const discovered = NAVIANS.filter((n) => save.navians[n.id]?.discovered && !activeIds.has(n.id));
      discovered.sort((a, b) => (save.navians[b.id]?.hearts ?? 0) - (save.navians[a.id]?.hearts ?? 0));
      for (const n of discovered) {
        if (activeIds.size >= 16) break;
        activeIds.add(n.id);
      }
      for (const def of NAVIANS) {
        if (!activeIds.has(def.id)) continue;
        if (this.navians.some((n) => n.id === def.id)) continue;
        this.ensureNavianTexture(def, () => this.spawnNavianSprite(def));
      }
      this.navians.forEach((n, idx) => {
        n.gatherIndex = idx;
      });
    }
    ensureNavianTexture(def, onReady) {
      const key = `navian-img-${def.id}`;
      if (this.textures.exists(key)) {
        onReady();
        return;
      }
      if (this.navianTextureLoading.has(key)) {
        const timer = this.time.addEvent({
          delay: 150,
          loop: true,
          callback: () => {
            if (!this.isCreated || this.textures.exists(key)) {
              timer.remove();
              if (this.isCreated && this.textures.exists(key)) onReady();
            }
          }
        });
        return;
      }
      this.navianTextureLoading.add(key);
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => {
        if (!this.isCreated) return;
        if (!this.textures.exists(key)) {
          this.textures.addImage(key, img);
        }
        onReady();
      };
      img.onerror = () => {
        this.navianTextureLoading.delete(key);
      };
      img.src = def.uiIcon;
    }
    spawnNavianSprite(def) {
      if (!this.isCreated) return;
      if (this.navians.some((n) => n.id === def.id)) return;
      const key = `navian-img-${def.id}`;
      if (!this.textures.exists(key)) return;
      const land = LANDS.find((l) => l.id === def.landId) ?? LANDS[0];
      const nearPlaza = def.id === "purun-little-magic-slime" || def.id === "happa-squirrel-leafy";
      const homeX = nearPlaza ? 945 + (Math.random() - 0.5) * 180 : land.mapX + (Math.random() - 0.5) * 140;
      const homeY = nearPlaza ? 520 + (Math.random() - 0.5) * 80 : land.mapY + (Math.random() - 0.5) * 80;
      const glow = this.add.image(homeX, homeY - 12, "soft-glow").setScale(0.75).setTint(16773288).setBlendMode(phaser_global_shim_default.BlendModes.ADD).setDepth(7.5).setAlpha(0);
      const srcHeight = this.textures.get(key).getSourceImage().height || 512;
      const baseScale = 100 / srcHeight;
      const sprite = this.add.image(homeX, homeY, key).setOrigin(0.5, 0.85).setScale(baseScale).setDepth(9).setInteractive({ useHandCursor: true });
      const wn = {
        id: def.id,
        sprite,
        glow,
        homeX,
        homeY,
        targetX: homeX,
        targetY: homeY,
        waitTimer: 0.5 + Math.random() * 2.5,
        bobPhase: Math.random() * Math.PI * 2,
        baseScale,
        gatherIndex: this.navians.length,
        celebratingUntil: 0
      };
      sprite.on("pointerup", (ptr) => {
        if (this.dragMoved || !this.pointerStartedOnCanvas || ptr.event?.target !== this.game.canvas) return;
        this.triggerNavianReaction(wn);
      });
      this.navians.push(wn);
      this.navians.forEach((n, idx) => {
        n.gatherIndex = idx;
      });
    }
    celebrateNavianById(navianId) {
      const target = this.navians.find((n) => n.id === navianId);
      if (target) {
        this.triggerNavianReaction(target);
      }
    }
    triggerNavianReaction(wn) {
      const def = getNavianById(wn.id);
      const isNight = this.cb?.getSave().parkTime === "night" || this.festivalMode;
      if (def) {
        audio.playNavianCry(def.traits.soundType);
      } else {
        audio.playChirp();
      }
      this.cb?.onPetNavian(wn.id);
      wn.celebratingUntil = this.simTime + 0.9;
      this.tweens.killTweensOf(wn.sprite);
      this.tweens.add({
        targets: wn.sprite,
        y: wn.sprite.y - (isNight ? 28 : 22),
        scaleX: wn.baseScale * 1.24,
        scaleY: wn.baseScale * 1.24,
        angle: { from: -8, to: 8 },
        duration: 170,
        yoyo: true,
        ease: "Quad.easeOut",
        onComplete: () => {
          wn.sprite.setAngle(0);
        }
      });
      const lines = isNight ? FESTIVAL_NAVIAN_LINES[wn.id] ?? ["\u30AD\u30E9\u30AD\u30E9\u3060\u306D\u301C\u2728"] : DAY_NAVIAN_LINES;
      const msg = lines[Math.floor(Math.random() * lines.length)];
      this.showNavianSpeechBubble(wn.sprite.x, wn.sprite.y - 66, `${def?.emoji ?? "\u2728"} ${msg}`, isNight);
      const emojis = isNight ? ["\u{1F496}", "\u2728", "\u2B50", "\u{1F3B5}", "\u{1F31F}"] : ["\u{1F496}", "\u2728", "\u{1F3B5}"];
      const burstCount = isNight ? 6 : 3;
      for (let i = 0; i < burstCount; i++) {
        const angle = -Math.PI * 0.85 + Math.PI * 0.7 * i / Math.max(1, burstCount - 1);
        const dist = isNight ? 52 + i % 2 * 20 : 38;
        const emoji = this.add.text(wn.sprite.x, wn.sprite.y - 40, emojis[i % emojis.length], { fontSize: isNight ? "22px" : "20px" }).setOrigin(0.5).setDepth(26);
        this.tweens.add({
          targets: emoji,
          x: wn.sprite.x + Math.cos(angle) * dist,
          y: wn.sprite.y - 40 + Math.sin(angle) * dist - 18,
          scale: 1.2,
          alpha: 0,
          duration: 850,
          ease: "Quad.easeOut",
          onComplete: () => emoji.destroy()
        });
      }
      if (isNight) {
        const tints = [16773798, 10285311, 16759528];
        for (let i = 0; i < 6; i++) {
          const a = Math.PI * 2 * i / 6;
          const sp = this.add.image(wn.sprite.x, wn.sprite.y - 24, "star-sparkle").setScale(0.32).setTint(tints[i % tints.length]).setBlendMode(phaser_global_shim_default.BlendModes.ADD).setDepth(25);
          this.tweens.add({
            targets: sp,
            x: wn.sprite.x + Math.cos(a) * 56,
            y: wn.sprite.y - 24 + Math.sin(a) * 40,
            alpha: 0,
            scale: 0.65,
            angle: 140,
            duration: 720,
            ease: "Cubic.easeOut",
            onComplete: () => sp.destroy()
          });
        }
      }
    }
    showNavianSpeechBubble(x, y, text, isNight) {
      const label = this.add.text(0, 0, text, {
        fontFamily: 'VarelaRound, "Hiragino Maru Gothic ProN", sans-serif',
        fontSize: "14px",
        fontStyle: "bold",
        color: isNight ? "#3a2252" : "#473221"
      }).setOrigin(0.5);
      const padX = 12;
      const padY = 6;
      const w = label.width + padX * 2;
      const h = label.height + padY * 2;
      const bg = this.add.graphics();
      bg.fillStyle(isNight ? 16775398 : 16776693, 0.96);
      bg.fillRoundedRect(-w / 2, -h / 2, w, h, 14);
      bg.lineStyle(2.5, isNight ? 16172115 : 14268556, 1);
      bg.strokeRoundedRect(-w / 2, -h / 2, w, h, 14);
      bg.fillStyle(isNight ? 16775398 : 16776693, 0.96);
      bg.fillTriangle(-6, h / 2 - 1, 6, h / 2 - 1, 0, h / 2 + 7);
      const bubble = this.add.container(x, y, [bg, label]).setDepth(28).setScale(0.6).setAlpha(0);
      this.tweens.add({
        targets: bubble,
        scale: 1,
        alpha: 1,
        y: y - 10,
        duration: 200,
        ease: "Back.easeOut",
        onComplete: () => {
          this.tweens.add({
            targets: bubble,
            y: y - 28,
            alpha: 0,
            delay: 1350,
            duration: 380,
            ease: "Quad.easeIn",
            onComplete: () => bubble.destroy()
          });
        }
      });
    }
    launchFirework(targetX, targetY) {
      if (!this.isCreated) return;
      const fx = targetX ?? FOUNTAIN_X + (Math.random() - 0.5) * 440;
      const fy = targetY ?? FOUNTAIN_Y - 105 - Math.random() * 115;
      const palettes = [
        [16774036, 16757721, 16777215],
        [10285311, 14203135, 16777215],
        [16764016, 16747192, 10286544],
        [11921663, 16770688, 16754916]
      ];
      const palette = palettes[Math.floor(Math.random() * palettes.length)];
      const startY = fy + 95;
      const comet = this.add.image(fx, startY, "soft-glow").setScale(0.32).setTint(palette[0]).setBlendMode(phaser_global_shim_default.BlendModes.ADD).setDepth(22);
      this.tweens.add({
        targets: comet,
        y: fy,
        scale: 0.52,
        duration: 340,
        ease: "Quad.easeOut",
        onComplete: () => {
          comet.destroy();
          if (!this.isCreated) return;
          const flash = this.add.image(fx, fy, "soft-glow").setScale(0.6).setTint(palette[0]).setBlendMode(phaser_global_shim_default.BlendModes.ADD).setDepth(23).setAlpha(0.95);
          this.tweens.add({
            targets: flash,
            scale: 2.1,
            alpha: 0,
            duration: 420,
            ease: "Cubic.easeOut",
            onComplete: () => flash.destroy()
          });
          const count = 16;
          for (let i = 0; i < count; i++) {
            const angle = Math.PI * 2 * i / count + (Math.random() - 0.5) * 0.14;
            const dist = 56 + Math.random() * 44;
            const spark = this.add.image(fx, fy, i % 2 === 0 ? "star-sparkle" : "soft-glow").setScale(i % 2 === 0 ? 0.36 : 0.24).setTint(palette[i % palette.length]).setBlendMode(phaser_global_shim_default.BlendModes.ADD).setDepth(24).setAlpha(0.98);
            this.tweens.add({
              targets: spark,
              x: fx + Math.cos(angle) * dist,
              y: fy + Math.sin(angle) * dist + 24,
              scale: 0.08,
              angle: 160,
              alpha: 0,
              duration: 820 + Math.random() * 260,
              ease: "Cubic.easeOut",
              onComplete: () => spark.destroy()
            });
          }
        }
      });
    }
    applyParkTime(time, save) {
      if (!this.timeOverlay) return;
      const enteringNight = time === "night" && this.lastParkTime !== "night";
      this.lastParkTime = time;
      if (time === "day") {
        this.timeOverlay.setFillStyle(0, 0);
      } else if (time === "sunset") {
        this.timeOverlay.setFillStyle(16743990, 0.22);
      } else {
        this.timeOverlay.setFillStyle(1251661, 0.48);
      }
      for (const def of BUILDINGS) {
        const vis = this.buildingVisuals.get(def.id);
        if (!vis) continue;
        const lv = save.buildings[def.id] ?? 0;
        if (lv > 0 && time === "night") {
          vis.baseGlowAlpha = def.id === "sparkling-fountain" ? 0.56 : 0.72;
          vis.baseGlowScale = def.id === "sparkling-fountain" ? 2.25 : 2.15;
        } else if (lv > 0 && time === "sunset") {
          vis.baseGlowAlpha = 0.34;
          vis.baseGlowScale = 1.65;
        } else {
          vis.baseGlowAlpha = 0;
          vis.baseGlowScale = 1.6;
        }
        vis.glow.setAlpha(vis.baseGlowAlpha);
        vis.glow.setScale(vis.baseGlowScale);
      }
      if (enteringNight) {
        this.triggerNightLightUpBurst(save);
      }
    }
    triggerNightLightUpBurst(save) {
      if (!this.isCreated) return;
      const tints = [16774300, 10285311, 16759528, 16777215];
      for (let i = 0; i < 18; i++) {
        const angle = Math.PI * 2 * i / 18;
        const star = this.add.image(FOUNTAIN_X, FOUNTAIN_Y - 12, "star-sparkle").setScale(0.45).setTint(tints[i % tints.length]).setBlendMode(phaser_global_shim_default.BlendModes.ADD).setDepth(24);
        this.tweens.add({
          targets: star,
          x: FOUNTAIN_X + Math.cos(angle) * 175,
          y: FOUNTAIN_Y - 12 + Math.sin(angle) * 120,
          scale: 0.9,
          angle: 180,
          alpha: 0,
          duration: 950,
          ease: "Cubic.easeOut",
          onComplete: () => star.destroy()
        });
      }
      this.launchFirework(FOUNTAIN_X, FOUNTAIN_Y - 140);
      for (const def of BUILDINGS) {
        if ((save.buildings[def.id] ?? 0) <= 0) continue;
        for (let i = 0; i < 6; i++) {
          const angle = Math.PI * 2 * i / 6;
          const sp = this.add.image(def.mapX, def.mapY - 24, "star-sparkle").setScale(0.38).setTint(tints[(i + def.sheetFrame) % tints.length]).setBlendMode(phaser_global_shim_default.BlendModes.ADD).setDepth(23);
          this.tweens.add({
            targets: sp,
            x: def.mapX + Math.cos(angle) * 64,
            y: def.mapY - 24 + Math.sin(angle) * 48,
            alpha: 0,
            scale: 0.72,
            duration: 820,
            ease: "Quad.easeOut",
            onComplete: () => sp.destroy()
          });
        }
      }
    }
    focusLand(landId) {
      this.festivalMode = false;
      this.landTags.forEach((tag) => tag.setVisible(true));
      this.currentFocusLand = landId;
      const cam = this.cameras.main;
      if (!cam) return;
      if (landId === null) {
        this.updateOverviewZoom();
        cam.pan(WORLD_W / 2, WORLD_H / 2, 520, "Sine.easeInOut", true);
        cam.zoomTo(this.overviewZoom, 520, "Sine.easeInOut", true);
      } else {
        const land = LANDS.find((l) => l.id === landId);
        if (!land) return;
        const targetZoom = Math.max(this.overviewZoom * 1.45, Math.min(land.zoom, 1.85));
        cam.pan(land.mapX, land.mapY + 35, 520, "Sine.easeInOut", true);
        cam.zoomTo(targetZoom, 520, "Sine.easeInOut", true);
      }
    }
    celebrateBuilding(buildingId) {
      const vis = this.buildingVisuals.get(buildingId);
      if (!vis) return;
      vis.sprite.setVisible(true);
      const targetScale = BUILDINGS.find((b) => b.id === buildingId)?.scale ?? 0.25;
      vis.sprite.setScale(0.05);
      this.tweens.add({
        targets: vis.sprite,
        scale: targetScale,
        duration: 520,
        ease: "Back.easeOut"
      });
      for (let i = 0; i < 12; i++) {
        const angle = Math.PI * 2 * i / 12;
        const star = this.add.text(vis.sprite.x, vis.sprite.y - 25, "\u2728", { fontSize: "20px" }).setOrigin(0.5).setDepth(22);
        this.tweens.add({
          targets: star,
          x: vis.sprite.x + Math.cos(angle) * 78,
          y: vis.sprite.y - 25 + Math.sin(angle) * 60,
          alpha: 0,
          duration: 720,
          ease: "Quad.easeOut",
          onComplete: () => star.destroy()
        });
      }
    }
    getGatheringPosition(index, total, timeSec) {
      const innerMax = 7;
      const isOuter = index >= innerMax;
      const ringCount = isOuter ? Math.max(1, total - innerMax) : Math.min(total, innerMax);
      const ringIdx = isOuter ? index - innerMax : index;
      const dir = isOuter ? -1 : 1;
      const rx = isOuter ? 196 : 132;
      const ry = isOuter ? 106 : 74;
      const angle = Math.PI * 2 * ringIdx / ringCount + timeSec * 0.22 * dir;
      return {
        x: FOUNTAIN_X + Math.cos(angle) * rx,
        y: FOUNTAIN_Y + 18 + Math.sin(angle) * ry
      };
    }
    stepSimulation(dtSec) {
      this.simTime += dtSec;
      const parkTime = this.cb?.getSave().parkTime ?? "day";
      const isNight = parkTime === "night" || this.festivalMode;
      const isSunset = parkTime === "sunset" && !this.festivalMode;
      const totalNavians = this.navians.length;
      for (const n of this.navians) {
        n.bobPhase += dtSec * (isNight ? 5.2 : 3.8);
        const isCelebrating = this.simTime < n.celebratingUntil;
        if (isNight) {
          const spot = this.getGatheringPosition(n.gatherIndex, totalNavians, this.simTime);
          const dx = spot.x - n.sprite.x;
          const dy = spot.y - n.sprite.y;
          const dist = Math.hypot(dx, dy);
          if (dist > 8) {
            const speed = Math.min(210, 88 + dist * 0.65);
            n.sprite.x += dx / dist * speed * dtSec;
            n.sprite.y += dy / dist * speed * dtSec;
            n.sprite.setFlipX(dx < -1);
          } else {
            n.sprite.x = spot.x;
            n.sprite.y = spot.y;
            n.sprite.setFlipX(n.sprite.x > FOUNTAIN_X);
          }
          if (!isCelebrating) {
            const hop = Math.abs(Math.sin(n.bobPhase * 1.35));
            n.sprite.setScale(
              n.baseScale * (1 + (1 - hop) * 0.06),
              n.baseScale * (1 + hop * 0.11)
            );
            n.sprite.setOrigin(0.5, 0.85 + hop * 0.13);
          }
          n.glow.setPosition(n.sprite.x, n.sprite.y - 10);
          n.glow.setAlpha(0.42 + Math.sin(n.bobPhase) * 0.14);
          n.glow.setScale(0.74 + Math.sin(n.bobPhase * 0.9) * 0.08);
        } else {
          n.sprite.setOrigin(0.5, 0.85);
          n.glow.setAlpha(0);
          const dx = n.targetX - n.sprite.x;
          const dy = n.targetY - n.sprite.y;
          const dist = Math.hypot(dx, dy);
          if (dist > 6) {
            const speed = 42;
            n.sprite.x += dx / dist * speed * dtSec;
            n.sprite.y += dy / dist * speed * dtSec;
            n.sprite.setFlipX(dx < -1);
            if (!isCelebrating) {
              const hop = Math.abs(Math.sin(n.bobPhase * 1.6)) * 6;
              n.sprite.setScale(n.baseScale, n.baseScale * (1 + hop * 0.01));
            }
          } else {
            n.waitTimer -= dtSec;
            if (!isCelebrating) {
              const idleBreath = Math.sin(n.bobPhase * 0.7) * 4e-3;
              n.sprite.setScale(n.baseScale + idleBreath, n.baseScale - idleBreath);
            }
            if (n.waitTimer <= 0) {
              n.targetX = phaser_global_shim_default.Math.Clamp(n.homeX + (Math.random() - 0.5) * 160, 120, WORLD_W - 120);
              n.targetY = phaser_global_shim_default.Math.Clamp(n.homeY + (Math.random() - 0.5) * 95, 110, WORLD_H - 110);
              n.waitTimer = 1.6 + Math.random() * 2.8;
            }
          }
        }
        n.sprite.setDepth(8 + n.sprite.y / WORLD_H);
      }
      this.buildingVisuals.forEach((vis) => {
        if (vis.baseGlowAlpha > 0) {
          const pulse = Math.sin(this.simTime * 2.4 + vis.pulsePhase);
          vis.glow.setAlpha(phaser_global_shim_default.Math.Clamp(vis.baseGlowAlpha + pulse * (isNight ? 0.16 : 0.08), 0, 1));
          vis.glow.setScale(vis.baseGlowScale * (1 + pulse * 0.08));
        }
      });
      for (const lamp of this.plazaLamps) {
        if (isNight) {
          const p = Math.sin(this.simTime * 2.1 + lamp.phase);
          lamp.img.setAlpha(0.52 + p * 0.16);
          lamp.img.setScale(lamp.baseScale * (1 + p * 0.09));
        } else if (isSunset) {
          lamp.img.setAlpha(0.2);
          lamp.img.setScale(lamp.baseScale * 0.9);
        } else {
          lamp.img.setAlpha(0);
        }
      }
      if (this.fountainRing) {
        if (isNight) {
          const p = Math.sin(this.simTime * 2.4);
          this.fountainRing.setAlpha(0.52 + p * 0.14);
          this.fountainRing.setScale(1.2 + p * 0.07, 0.7 + p * 0.04);
          this.fountainRing.setAngle(this.simTime * 14);
        } else if (isSunset) {
          this.fountainRing.setAlpha(0.2);
          this.fountainRing.setAngle(this.simTime * 8);
        } else {
          this.fountainRing.setAlpha(0);
        }
      }
      if (this.fountainHalo) {
        if (isNight) {
          const p = Math.sin(this.simTime * 2.8);
          this.fountainHalo.setAlpha(0.38 + p * 0.14);
          this.fountainHalo.setScale(2.15 + p * 0.22);
        } else if (isSunset) {
          this.fountainHalo.setAlpha(0.18);
          this.fountainHalo.setScale(1.9);
        } else {
          this.fountainHalo.setAlpha(0.06);
          this.fountainHalo.setScale(1.65);
        }
      }
      for (const fs of this.fountainSparkles) {
        fs.phase = (fs.phase + dtSec * fs.speed * (isNight ? 0.85 : 0.7)) % (Math.PI * 2);
        const t = fs.phase / (Math.PI * 2);
        const angle = fs.phase * 1.5;
        fs.img.x = FOUNTAIN_X + Math.cos(angle) * fs.radiusX * (0.4 + t * 0.75);
        fs.img.y = FOUNTAIN_Y - Math.sin(t * Math.PI) * fs.height;
        const peak = Math.sin(t * Math.PI);
        const mult = isNight ? 0.98 : isSunset ? 0.45 : 0.16;
        fs.img.setAlpha(peak * mult);
        fs.img.setScale(fs.baseScale * (0.7 + peak * 0.65));
        fs.img.setAngle(this.simTime * 35);
      }
      for (const l of this.skyLanterns) {
        l.phase += dtSec * l.swaySpeed;
        if (isNight || isSunset) {
          l.y -= l.speedY * dtSec;
          if (l.y < l.minY) {
            l.y = l.maxY;
          }
          const edgeFade = Math.min(
            1,
            (l.y - l.minY) / 70,
            (l.maxY - l.y) / 70
          );
          const flicker = 0.88 + 0.12 * Math.sin(l.phase * 2.7);
          const maxAlpha = isNight ? this.festivalMode && l.plazaFocused ? 0.96 : 0.84 : 0.24;
          l.img.setPosition(l.baseX + Math.sin(l.phase) * l.swayAmp, l.y);
          l.img.setAlpha(phaser_global_shim_default.Math.Clamp(edgeFade * flicker * maxAlpha, 0, 1));
          l.img.setScale(l.baseScale * (0.94 + 0.08 * Math.sin(l.phase * 1.9)));
        } else {
          l.img.setAlpha(0);
        }
      }
      if (isNight) {
        this.fireworkTimer -= dtSec;
        if (this.fireworkTimer <= 0) {
          this.launchFirework();
          this.fireworkTimer = this.festivalMode ? 2.1 + Math.random() * 1.4 : 4.2 + Math.random() * 2.2;
        }
      }
      for (const f of this.fireflies) {
        f.phase += dtSec * f.speed;
        f.img.x = f.baseX + Math.sin(f.phase) * 22;
        f.img.y = f.baseY + Math.cos(f.phase * 0.85) * 14;
        const baseAlpha = isNight ? 0.74 : isSunset ? 0.34 : 0.14;
        const amp = isNight ? 0.24 : 0.1;
        f.img.setAlpha(phaser_global_shim_default.Math.Clamp(baseAlpha + Math.sin(f.phase * 2.3) * amp, 0, 1));
        f.img.setScale(f.baseScale * (isNight ? 1.25 + Math.sin(f.phase * 1.9) * 0.25 : 0.9));
      }
      for (const s of this.starSparkles) {
        s.phase += dtSec * s.speed;
        const twinkle = 0.5 + 0.5 * Math.sin(s.phase);
        const maxAlpha = isNight ? 0.95 : isSunset ? 0.36 : 0;
        s.img.setAlpha(twinkle * maxAlpha);
        s.img.setScale(s.baseScale * (0.55 + twinkle * 0.75));
        s.img.setAngle(Math.sin(s.phase * 0.4) * 25);
      }
    }
    update(_time, delta) {
      const dt = Math.min(delta, 50) / 1e3;
      this.stepSimulation(dt);
    }
  };

  // src/data/games.ts
  var GAMES = [
    // === みつける森（視覚探索・形の認識） ===
    {
      id: "navian-hunter",
      selectionNo: "01",
      landId: "mitsukeru",
      name: "\u30CA\u30D3\u30A2\u30F3\u30FB\u30CF\u30F3\u30BF\u30FC",
      description: "\u305F\u304F\u3055\u3093\u306E\u30CA\u30D3\u30A2\u30F3\u304B\u3089 \u7279\u5FB4\u3092\u305F\u3088\u308A\u306B\u63A2\u3057\u3060\u305D\u3046\uFF01\u3057\u3052\u307F\u96A0\u308C\u3084 \u304A\u5B9D\u3055\u304C\u3057\u3082\u3042\u308B\u3088\uFF01",
      howToPlay: "\u3046\u3048\u306E\u300C\u304A\u3060\u3044\u300D\u306B\u5408\u3046\u30CA\u30D3\u30A2\u30F3\uFF08\u89D2\u306E\u672C\u6570\u30FB\u7FBD\u30FB\u3057\u3063\u307D\u30FB\u8272\u30FB\u5F62\u306A\u3069\uFF09\u3092\u3088\u304F\u89B3\u5BDF\u3057\u3066\u30BF\u30C3\u30D7\u3057\u3088\u3046\uFF01\u30EC\u30D9\u30EB\u304C\u4E0A\u304C\u308B\u3068\u3001\u3057\u3052\u307F\u306B\u96A0\u308C\u305F\u5B50\u3084\u3001\u3081\u304F\u3063\u3066\u63A2\u3059\u300C\u304A\u305F\u304B\u3089\u30E2\u30FC\u30C9\u300D\u3082\u51FA\u3066\u304F\u308B\u3088\u3002\u307E\u3061\u304C\u3048\u3066\u3082\u30D2\u30F3\u30C8\u304C\u51FA\u308B\u3088\u3002",
      adultNote: "\u3010\u8996\u899A\u63A2\u7D22\u30FB\u7279\u5FB4\u5F01\u5225\u3011\u4F3C\u3066\u3044\u308B\u59A8\u5BB3\u523A\u6FC0\u306E\u4E2D\u304B\u3089\u3001\u8272\u30FB\u89D2\u30FB\u7FBD\u30FB\u3057\u3063\u307D\u30FB\u5F62\u306A\u3069\u306E\u8996\u899A\u7279\u5FB4\uFF08\u5358\u4E00\u301C\u8907\u5408\u6761\u4EF6\uFF09\u3092\u624B\u304C\u304B\u308A\u306B\u76EE\u6A19\u3092\u63A2\u3057\u51FA\u3059\u8AB2\u984C\u3067\u3059\u3002\u9AD8\u30EC\u30D9\u30EB\u3067\u306F\u4E00\u90E8\u304C\u906E\u853D\u3055\u308C\u305F\u5BFE\u8C61\u306E\u63A2\u7D22\u3084\u3001\u8986\u3044\u3092\u3081\u304F\u308B\u80FD\u52D5\u7684\u306A\u63A2\u7D22\u3082\u52A0\u308F\u308A\u3001\u898B\u843D\u3068\u3055\u305A\u901F\u304F\u6B63\u78BA\u306B\u63A2\u3059\u529B\u3092\u4FC3\u3057\u307E\u3059\u3002",
      domain: "\u8996\u899A\u63A2\u7D22",
      difficultyDescs: [
        "Lv.1\uFF1A6\u3072\u304D\u306E\u5927\u304D\u306A\u30CA\u30D3\u30A2\u30F3\u304B\u3089 1\u3064\u306E\u7279\u5FB4\u3067\u3055\u304C\u3059",
        "Lv.2\uFF1A9\u3072\u304D\u306E\u4E2D\u304B\u3089 2\u3072\u304D\u3055\u304C\u305D\u3046",
        "Lv.3\uFF1A12\u3072\u304D\u30FB\u305D\u3063\u304F\u308A\u767B\u5834\uFF01\u3057\u3052\u307F\u306B\u96A0\u308C\u305F\u5B50\u3082\u3055\u304C\u305D\u3046",
        "Lv.4\uFF1A2\u3064\u306E\u7279\u5FB4\u3092\u7D44\u307F\u5408\u308F\u305B\u3066\u3055\u304C\u305D\u3046\uFF08\u4F8B\uFF1A\u9752\u304F\u3066\u7FBD\u3042\u308A\uFF09",
        "Lv.5\uFF1A16\u3072\u304D\u30FB\u50BE\u304D\u3084\u53CD\u8EE2\u3042\u308A\uFF01\u3081\u304F\u3063\u3066\u63A2\u3059\u300C\u304A\u305F\u304B\u3089\u30E2\u30FC\u30C9\u300D\u30672\u7A2E\u985E\u306E\u5B50\u3092\u3055\u304C\u305D\u3046"
      ],
      basePoints: 20,
      materialId: "forest-leaf",
      hasTimeBonus: false
    },
    {
      id: "kakure-navian",
      selectionNo: "02",
      landId: "mitsukeru",
      name: "\u304B\u304F\u308C\u30CA\u30D3\u30A2\u30F3",
      description: "\u8349\u3080\u3089\u304B\u3089\u4E00\u90E8\u3060\u3051\u898B\u3048\u308B\u30CA\u30D3\u30A2\u30F3\u3092\u898B\u306C\u3053\u3046\uFF01",
      howToPlay: "\u3057\u3052\u307F\u3084\u6728\u306E\u3046\u3057\u308D\u306B \u304B\u304F\u308C\u305F\u30CA\u30D3\u30A2\u30F3\u306F\u3060\u308C\u304B\u306A\uFF1F\u8033\u30FB\u3057\u3063\u307D\u30FB\u76EE\u30FB\u7FBD\u306A\u3069\u306E\u624B\u304C\u304B\u308A\u3092\u3088\u304F\u898B\u3066\u3001\u4E0B\u306E\u30CA\u30D3\u30A2\u30F3\u304B\u3089\u3048\u3089\u3093\u3067\u306D\uFF01",
      adultNote: "\u3010\u5F62\u614B\u8A8D\u8B58\u30FB\u56F3\u5730\u5F01\u5225\u3011\u4E00\u90E8\u304C\u906E\u853D\u3055\u308C\u305F\u59FF\u3084\u91CD\u306A\u308A\u5408\u3063\u305F\u56F3\u304B\u3089\u3001\u5168\u4F53\u50CF\u3092\u63A8\u6E2C\u30FB\u8B58\u5225\u3059\u308B\u30D3\u30B8\u30E7\u30F3\u30C8\u30EC\u30FC\u30CB\u30F3\u30B0\u8AB2\u984C\u3067\u3059\u3002",
      domain: "\u8996\u899A\u63A2\u7D22",
      difficultyDescs: [
        "Lv.1\uFF1A\u534A\u5206\u304F\u3089\u3044\u898B\u3048\u3066\u3044\u308B\u30CA\u30D3\u30A2\u30F3\u30923\u629E\u304B\u3089\u3055\u304C\u3059",
        "Lv.2\uFF1A4\u629E\u30FB\u8033\u3084\u89D2\u3092\u624B\u304C\u304B\u308A\u306B\u898B\u3064\u3051\u3088\u3046",
        "Lv.3\uFF1A\u3057\u3063\u307D\u3060\u3051\u30FB\u76EE\u3060\u3051\u30FB\u7FBD\u3060\u3051\u304B\u3089\u898B\u306C\u3053\u3046\uFF01",
        "Lv.4\uFF1A2\u3072\u304D\u304C\u304B\u3055\u306A\u3063\u3066\u96A0\u308C\u3066\u3044\u308B\u3088\uFF012\u3072\u304D\u3068\u3082\u5F53\u3066\u3088\u3046",
        "Lv.5\uFF1A6\u629E\u30FB\u304B\u3055\u306A\u3063\u305F2\u3072\u304D\u3092\u898B\u306C\u304F\u9054\u4EBA\u30C1\u30E3\u30EC\u30F3\u30B8\uFF01"
      ],
      basePoints: 20,
      materialId: "forest-leaf",
      hasTimeBonus: false
    },
    {
      id: "navian-line-chase",
      selectionNo: "03",
      landId: "mitsukeru",
      name: "\u30CA\u30D3\u30A2\u30F3\u30FB\u30E9\u30A4\u30F3\u30C1\u30A7\u30A4\u30B9",
      description: "\u307E\u3058\u308F\u308B\u7DDA\u3092\u76EE\u3067\u304A\u3044\u304B\u3051\u3066 \u30B4\u30FC\u30EB\u3092\u5F53\u3066\u3088\u3046\uFF01",
      howToPlay: "\u3046\u3048\u306E\u300C\u3053\u306E\u5B50\uFF01\u300D\u30DE\u30FC\u30AF\u306E\u30CA\u30D3\u30A2\u30F3\u304B\u3089\u4F38\u3073\u3066\u3044\u308B\u7DDA\u3092\u76EE\u3067\u305F\u3069\u3063\u3066\u3001\u3064\u306A\u304C\u3063\u3066\u3044\u308B\u4E0B\u306E\u30B4\u30FC\u30EB\u3092\u30BF\u30C3\u30D7\u3057\u3088\u3046\uFF01",
      adultNote: "\u3010\u773C\u7403\u904B\u52D5\u30FB\u8996\u899A\u8FFD\u8DE1\u3011\u4EA4\u5DEE\u3059\u308B\u66F2\u7DDA\u3092\u8996\u7DDA\u3067\u8FFD\u3044\u7D9A\u3051\u308B\u3053\u3068\u3067\u3001\u6ED1\u3089\u304B\u306A\u8FFD\u5F93\u6027\u773C\u7403\u904B\u52D5\u3068\u6CE8\u610F\u306E\u6301\u7D9A\u3092\u4FC3\u3059\u8AB2\u984C\u3067\u3059\u3002",
      domain: "\u8996\u899A\u63A2\u7D22",
      difficultyDescs: [
        "Lv.1\uFF1A3\u672C\u306E\u3084\u3055\u3057\u3044\u7DDA\uFF08\u4EA4\u5DEE\u3059\u304F\u306A\u3081\uFF09",
        "Lv.2\uFF1A4\u672C\u306E\u7DDA\u30FB\u4EA4\u5DEE\u304C\u3075\u3048\u3066\u304F\u308B\u3088",
        "Lv.3\uFF1A4\u672C\u306E\u304F\u306D\u304F\u306D\u7DDA\uFF0B\u305D\u3063\u304F\u308A\u30B4\u30FC\u30EB\uFF01",
        "Lv.4\uFF1A5\u672C\u306E\u7DDA\uFF0B\u307E\u304E\u3089\u308F\u3057\u3044\u679D\u308F\u304B\u308C\u767B\u5834\uFF01",
        "Lv.5\uFF1A5\u672C\u306E\u304F\u306D\u304F\u306D\u5927\u4EA4\u5DEE\u30C1\u30E3\u30EC\u30F3\u30B8\uFF01"
      ],
      basePoints: 22,
      materialId: "forest-leaf",
      hasTimeBonus: false
    },
    // === おぼえる遺跡（記憶・順序・位置） ===
    {
      id: "navian-change",
      selectionNo: "04",
      landId: "oboeru",
      name: "\u5909\u5316\u305F\u3093\u3066\u3044",
      description: "\u305F\u3093\u3066\u3044\u30CA\u30D3\u30A2\u30F3\u3068\u3044\u3063\u3057\u3087\u306B\u3001\u5909\u308F\u3063\u305F\u5834\u6240\u3092\u898B\u306C\u3053\u3046\uFF01",
      howToPlay: "\u5834\u9762\u3092\u3088\u304F\u304A\u307C\u3048\u3088\u3046\u3002\u30AB\u30FC\u30C6\u30F3\u30FB\u3068\u3073\u3089\u30FB\u6697\u95C7\u306E\u3042\u3068\u3001\u5909\u308F\u3063\u305F\u5B50\u3084\u5834\u6240\u3092\u30BF\u30C3\u30D7\u3057\u3066\u306D\uFF01\u30EC\u30D9\u30EB\u304C\u4E0A\u304C\u308B\u3068\u300C\u304A\u90E8\u5C4B\u30E2\u30FC\u30C9\u300D\u3068\u300C\u6697\u95C7\u30E2\u30FC\u30C9\u300D\u304C\u767B\u5834\u3059\u308B\u3088\u3002\u6697\u95C7\u30E2\u30FC\u30C9\u3067\u306F\u4E00\u77AC\u306E\u5149\u3092\u899A\u3048\u3066\u3001\u3044\u305F\u5834\u6240\u3084\u6570\u3092\u5F53\u3066\u3088\u3046\uFF01",
      adultNote: "\u3010\u8996\u899A\u8A18\u61B6\u30FB\u5909\u5316\u691C\u51FA\u3011\u8907\u6570\u5BFE\u8C61\u306E\u7279\u5FB4\u30FB\u914D\u7F6E\u3092\u4E00\u6642\u7684\u306B\u4FDD\u6301\u3057\u3001\u518D\u63D0\u793A\u3068\u306E\u5DEE\u7570\u3092\u691C\u51FA\u3059\u308B\u8AB2\u984C\u3067\u3059\u3002\u901A\u5E38\uFF08\u3059\u304C\u305F\uFF09\u30FB\u90E8\u5C4B\uFF08\u7A7A\u9593\u914D\u7F6E\uFF09\u30FB\u6697\u95C7\uFF08\u77AC\u9593\u63D0\u793A\uFF09\u306E3\u3064\u306E\u63D0\u793A\u69D8\u5F0F\u30921\u3064\u306E\u30A8\u30F3\u30B8\u30F3\u3067\u6BB5\u968E\u7684\u306B\u6271\u3044\u3001\u77AC\u9593\u7684\u8996\u899A\u8A18\u61B6\u307E\u3067\u5E83\u3052\u307E\u3059\u3002",
      domain: "\u8996\u899A\u8A18\u61B6",
      difficultyDescs: [
        "Lv.1\uFF1A\u3059\u304C\u305F\u30E2\u30FC\u30C9\u30FB3\u3072\u304D\u30FB\u8272\u3084\u7FBD\u306E\u5927\u304D\u306A\u5909\u5316\u3092\u898B\u3064\u3051\u308B",
        "Lv.2\uFF1A4\u3072\u304D\u30FB\u89D2\u3084\u7FBD\u306E\u5909\u5316 \uFF0B \u304A\u90E8\u5C4B\u30E2\u30FC\u30C9\u89E3\u7981\uFF08\u6D88\u3048\u305F\u30FB\u3044\u308C\u304B\u308F\u308A\uFF09",
        "Lv.3\uFF1A5\u3072\u304D\u30FB\u8033\u3084\u3057\u3063\u307D\u30FB\u8868\u60C5 \uFF0B \u6697\u95C7\u30E2\u30FC\u30C9\u89E3\u7981\uFF08\u4E00\u77AC\u306E\u5149\u3067\u4F4D\u7F6E\u3068\u6570\uFF09",
        "Lv.4\uFF1A6\u3072\u304D\u30FB\u5834\u6240\u306E\u5165\u308C\u304B\u308F\u308A \uFF0B \u304A\u90E8\u5C4B\u306E\u304A\u3072\u3063\u3053\u3057\u30FB\u7D30\u304B\u3044\u5909\u5316",
        "Lv.5\uFF1A3\u30E2\u30FC\u30C9\u6DF7\u5408\u30FB\u89B3\u5BDF\u6642\u9593\u6700\u77ED\u30FB\u7D30\u304B\u3044\u5909\u5316\u3092\u898B\u306C\u304F\u540D\u63A2\u5075\uFF01"
      ],
      basePoints: 22,
      materialId: "ruin-stone",
      hasTimeBonus: false
    },
    {
      id: "hikari-navian",
      selectionNo: "05",
      landId: "oboeru",
      name: "\u5149\u306E\u30CA\u30D3\u30A2\u30F3",
      description: "\u5149\u3063\u3066\u3046\u305F\u3063\u305F\u30CA\u30D3\u30A2\u30F3\u306E\u9806\u756A\u3092\u518D\u73FE\u3057\u3088\u3046\uFF01",
      howToPlay: "\u30CA\u30D3\u30A2\u30F3\u305F\u3061\u304C\u9806\u756A\u306B\u5149\u3063\u3066\u306A\u304D\u3054\u3048\u3092\u51FA\u3059\u3088\u3002\u3088\u304F\u898B\u3066\u8074\u3044\u3066\u3001\u304A\u306A\u3058\u9806\u756A\u3067\u30BF\u30C3\u30D7\u3057\u3088\u3046\uFF01\u30EC\u30D9\u30EB\u304C\u4E0A\u304C\u308B\u3068\u76E4\u9762\u304C\u5E83\u304C\u308B\u3088\u3002Lv.5\u306F\u300C\u304E\u3083\u304F\u9806\u300D\u306B\u6311\u6226\uFF01",
      adultNote: "\u3010\u8996\u7A7A\u9593\u30FB\u8074\u899A\u7CFB\u5217\u8A18\u61B6\u3011\u4F4D\u7F6E\u30FB\u59FF\u30FB\u56FA\u6709\u97F3\u306E\u9806\u756A\u3092\u4E00\u6642\u7684\u306B\u4FDD\u6301\u3057\u3066\u518D\u751F\u3059\u308B\u8AB2\u984C\u3067\u3059\u3002\u76E4\u9762\u306F\u6700\u592712\u30BF\u30A4\u30EB\u307E\u3067\u62E1\u5927\u3057\u3001Lv.5\u3067\u306F\u9006\u5531\uFF08\u30EF\u30FC\u30AD\u30F3\u30B0\u30E1\u30E2\u30EA\u64CD\u4F5C\uFF09\u306B\u53D6\u308A\u7D44\u307F\u307E\u3059\u3002\uFF08v2\u3067 \u3058\u3085\u3093\u3070\u3093\u30E1\u30E2\u30EA\u30FC\u306E\u5927\u76E4\u9762\u30FB\u753B\u50CF\u30BF\u30A4\u30EB\u3092\u7D71\u5408\uFF09",
      domain: "\u8996\u899A\u8A18\u61B6",
      difficultyDescs: [
        "Lv.1\uFF1A4\u3072\u304D\u30FB3\u3064\u306E\u9806\u756A\u3092\u304A\u307C\u3048\u308B\uFF08\u3086\u3063\u305F\u308A\uFF09",
        "Lv.2\uFF1A4\u3072\u304D\u30FB4\u3064\u306E\u9806\u756A\u3092\u304A\u307C\u3048\u308B",
        "Lv.3\uFF1A6\u3072\u304D\u30FB4\u3064\u306E\u9806\u756A\u3092\u304A\u307C\u3048\u308B",
        "Lv.4\uFF1A9\u3072\u304D\u30FB5\u3064\u306E\u9806\u756A\u3092\u304A\u307C\u3048\u308B\uFF08\u76E4\u9762\u304C\u5E83\u304C\u308B\uFF01\uFF09",
        "Lv.5\uFF1A12\u3072\u304D\u30FB\u3055\u3044\u3054\u304B\u3089\u524D\u3078\u300C\u304E\u3083\u304F\u9806\u300D\u3067\u7B54\u3048\u308B\uFF01"
      ],
      basePoints: 22,
      materialId: "ruin-stone",
      hasTimeBonus: false
    },
    {
      id: "navian-otsukai",
      selectionNo: "06",
      landId: "oboeru",
      name: "\u30CA\u30D3\u30A2\u30F3\u306E\u304A\u3064\u304B\u3044",
      description: "\u30CA\u30D3\u30A2\u30F3\u306E\u304A\u306D\u304C\u3044\u3092\u304A\u307C\u3048\u3066\u3001\u9053\u306E\u304A\u3084\u304F\u305D\u304F\u3092\u5B88\u308A\u306A\u304C\u3089\u7269\u3092\u96C6\u3081\u3088\u3046\uFF01\u907A\u8DE1\u306E\u77F3\u677F\u3042\u308F\u305B\u3082\u904A\u3079\u308B\u3088\uFF01",
      howToPlay: "\u30CA\u30D3\u30A2\u30F3\u304C\u300C\u8D64\u3044\u5B9F\u30922\u3053\u300D\u306A\u3069\u3068\u304A\u3064\u304B\u3044\u3092\u305F\u306E\u3080\u3088\u3002\u3068\u3061\u3085\u3046\u306E\u5206\u304B\u308C\u9053\u3067\u306F\u3001\u304A\u307C\u3048\u305F\u300C\u9053\u306E\u304A\u3084\u304F\u305D\u304F\u300D\u306B\u5408\u3046\u9053\u3092\u3048\u3089\u3093\u3067\u9032\u3082\u3046\u3002\u30D5\u30A3\u30FC\u30EB\u30C9\u304B\u3089\u30BF\u30C3\u30D7\u3057\u3066\u304B\u3054\u306B\u5165\u308C\u3001\u30CA\u30D3\u30A2\u30F3\u306B\u308F\u305F\u305D\u3046\uFF01\u958B\u59CB\u753B\u9762\u3067\u306F\u300C\u3044\u305B\u304D\u306E\u77F3\u677F\u3042\u308F\u305B\u300D\uFF08\u540C\u3058\u30CA\u30D3\u30A2\u30F3\u306E\u30DA\u30A2\u3055\u304C\u3057\uFF09\u3082\u3048\u3089\u3079\u308B\u3088\u3002",
      adultNote: "\u3010\u8A00\u8A9E\u30FB\u8996\u899A\u30EF\u30FC\u30AD\u30F3\u30B0\u30E1\u30E2\u30EA\u3011\u8907\u6570\u306E\u6307\u793A\uFF08\u7A2E\u985E\u30FB\u500B\u6570\uFF09\u306B\u52A0\u3048\u3001\u9AD8\u30EC\u30D9\u30EB\u3067\u306F\u9053\u306E\u30EB\u30FC\u30EB\uFF08\u7D04\u675F\uFF09\u3092\u4FDD\u6301\u3057\u306A\u304C\u3089\u9014\u4E2D\u306E\u5224\u65AD\u3068\u9078\u629E\u884C\u52D5\u3092\u7D9A\u3051\u308B\u4E8C\u91CD\u4FDD\u6301\u8AB2\u984C\u3067\u3059\u3002\u9014\u4E2D\u8FFD\u52A0\u3055\u308C\u308B\u7D04\u675F\u306E\u7D71\u5408\u3082\u6271\u3044\u307E\u3059\u3002\u958B\u59CB\u753B\u9762\u304B\u3089\u9078\u3079\u308B\u4EFB\u610F\u30E2\u30FC\u30C9\u300C\u3044\u305B\u304D\u306E\u77F3\u677F\u3042\u308F\u305B\u300D\u306F\u3001\u3081\u304F\u3063\u305F\u30AB\u30FC\u30C9\u306E\u5185\u5BB9\u3068\u4F4D\u7F6E\u306E\u8A18\u61B6\u8AB2\u984C\u3067\u3059\u3002",
      domain: "\u8996\u899A\u8A18\u61B6",
      difficultyDescs: [
        "Lv.1\uFF1A1\u3057\u3085\u308B\u3044\u306E\u304A\u3064\u304B\u3044\uFF08\u30E1\u30E2\u3092\u898B\u306A\u304C\u3089OK\uFF09",
        "Lv.2\uFF1A2\u3057\u3085\u308B\u3044\u306E\u304A\u3064\u304B\u3044\uFF08\u30E1\u30E2\u3092\u898B\u306A\u304C\u3089OK\uFF09",
        "Lv.3\uFF1A2\u3057\u3085\u308B\u3044\u30FB\u30E1\u30E2\u96A0\u3057\uFF08\u3061\u3089\u898BOK\uFF09\uFF0B\u5206\u304B\u308C\u9053\u3067\u7D04\u675F1\u3064",
        "Lv.4\uFF1A3\u3057\u3085\u308B\u3044\u30FB\u30E1\u30E2\u96A0\u3057\uFF0B\u5206\u304B\u308C\u9053\u3067\u7D04\u675F2\u3064\uFF08\u9014\u4E2D\u3067\u8FFD\u52A0\u60C5\u5831\uFF01\uFF09",
        "Lv.5\uFF1A3\u3057\u3085\u308B\u3044\u30FB\u305F\u304F\u3055\u3093\u96C6\u3081\u308B\uFF0B\u5206\u304B\u308C\u90533\u56DE\uFF08\u7279\u5FB4\u30EB\u30FC\u30EB\u3064\u304D\uFF09"
      ],
      basePoints: 22,
      materialId: "ruin-stone",
      hasTimeBonus: false
    },
    // === ひらめき工房（推理・規則・分類） ===
    {
      id: "next-pattern",
      selectionNo: "07",
      landId: "hirameki",
      name: "\u304D\u307E\u308A\u767A\u898B",
      description: "\u4E26\u3073\u30FB\u306A\u304B\u307E\u306F\u305A\u308C\u30FB\u306A\u304B\u307E\u5206\u3051\u3067 \u304D\u307E\u308A\u3092\u898B\u3064\u3051\u3088\u3046\uFF01",
      howToPlay: "3\u3064\u306E\u30BF\u30A4\u30D7\u306E\u554F\u984C\u304C\u51FA\u308B\u3088\u3002\u2460\u4E26\u3073\u306E\u304D\u307E\u308A\u3092\u898B\u3064\u3051\u3066\u300C\uFF1F\u300D\u306B\u5165\u308B\u3082\u306E\u3092\u9078\u3076 \u2461\u3072\u3068\u3064\u3060\u3051\u9055\u3046\u300C\u306A\u304B\u307E\u306F\u305A\u308C\u300D\u3092\u5F53\u3066\u308B \u2462\u8272\u30FB\u5F62\u30FB\u5927\u304D\u3055\u3067\u6B63\u3057\u3044\u7BB1\u306B\u5206\u3051\u308B\u3002\u3088\u304F\u898B\u3066\u8003\u3048\u3088\u3046\uFF01",
      adultNote: "\u7E70\u308A\u8FD4\u3057\u30D1\u30BF\u30FC\u30F3\uFF08AB\u30FBABC\u30FBAABB\u30FB\u4E8C\u91CD\u898F\u5247\uFF09\u306E\u4E88\u6E2C\u3001\u5171\u901A\u7279\u5FB4\u304B\u3089\u306E\u9038\u8131\u691C\u51FA\u3001\u5358\u4E00\u5C5E\u6027\u306E\u5206\u985E\u30921\u3064\u306E\u300C\u898F\u5247\u767A\u898B\u300D\u8AB2\u984C\u306B\u7D71\u5408\u3057\u307E\u3057\u305F\u3002\uFF08v2\u3067 \u306A\u304B\u307E\u306F\u305A\u308C\uFF0F\u5206\u985E\u30FB\u7BB1\u5206\u3051\u306E\u5E8F\u76E4\u3092\u7D71\u5408\uFF09",
      domain: "\u63A8\u7406\u30FB\u5206\u985E",
      difficultyDescs: [
        "Lv.1\uFF1A\u306A\u304B\u307E\u5206\u3051\uFF08\u8272\uFF09\uFF0BAB\u30D1\u30BF\u30FC\u30F3\uFF085\u3082\u3093\uFF09",
        "Lv.2\uFF1A\u306A\u304B\u307E\u5206\u3051\uFF08\u5F62\uFF09\uFF0BABC\u30D1\u30BF\u30FC\u30F3\uFF0B\u306A\u304B\u307E\u306F\u305A\u308C\uFF08\u8272\uFF09",
        "Lv.3\uFF1AAABB\u30D1\u30BF\u30FC\u30F3\uFF0B\u306A\u304B\u307E\u306F\u305A\u308C\uFF08\u5927\u304D\u3055\u30FB\u304B\u305A\uFF09\uFF0B\u306A\u304B\u307E\u5206\u3051\uFF08\u5927\u304D\u3055\uFF09",
        "Lv.4\uFF1A2\u3064\u306E\u304D\u307E\u308A\u304C\u91CD\u306A\u308B\u30D1\u30BF\u30FC\u30F3\uFF0B\u306A\u304B\u307E\u306F\u305A\u308C\uFF08\u5411\u304D\uFF09",
        "Lv.5\uFF1A\u307E\u3093\u306A\u304B\u304C\u7A7A\u3044\u305F\u30D1\u30BF\u30FC\u30F3\uFF0B\u6DF7\u5408\u306A\u304B\u307E\u306F\u305A\u308C\uFF01\uFF087\u3082\u3093\uFF09"
      ],
      basePoints: 20,
      materialId: "workshop-gear",
      hasTimeBonus: false
    },
    {
      id: "spot-difference",
      selectionNo: "08",
      landId: "hirameki",
      name: "\u307E\u3061\u304C\u3044\u3055\u304C\u3057",
      description: "\u5DE5\u623F\u306B\u4E26\u3093\u3060\u5DE6\u3068\u53F3\u306E\u7D75\u3092\u898B\u304F\u3089\u3079\u3066 \u3061\u304C\u3046\u5834\u6240\u3092\u898B\u3064\u3051\u3088\u3046\uFF01",
      howToPlay: "\u5DE6\u306E\u300C\u304A\u3066\u307B\u3093\u300D\u3068\u53F3\u306E\u7D75\u3092\u898B\u304F\u3089\u3079\u3066\u3001\u8272\u30FB\u5F62\u30FB\u30CA\u30D3\u30A2\u30F3\u30FB\u5411\u304D\u304C\u3061\u304C\u3046\u5834\u6240\u3092\u30BF\u30C3\u30D7\u3057\u3088\u3046\uFF01",
      adultNote: "2\u3064\u306E\u5834\u9762\u3092\u5F80\u5FA9\u3057\u3066\u6BD4\u8F03\u3057\u3001\u7D30\u90E8\u306E\u5DEE\u7570\u3092\u691C\u51FA\u3059\u308B\u8AB2\u984C\u3067\u3059\u3002\u89B3\u5BDF\u306E\u6301\u7D9A\u3068\u6B63\u78BA\u3055\u3092\u4FC3\u3057\u307E\u3059\u3002",
      domain: "\u8996\u899A\u63A2\u7D22",
      difficultyDescs: [
        "Lv.1\uFF1A3\xD72\u306E\u7D75\u30FB\u3061\u304C\u30442\u3064\uFF082\u30E9\u30A6\u30F3\u30C9\uFF09",
        "Lv.2\uFF1A3\xD73\u306E\u7D75\u30FB\u3061\u304C\u30442\u3064",
        "Lv.3\uFF1A3\xD73\u306E\u7D75\u30FB\u3061\u304C\u30443\u3064\uFF083\u30E9\u30A6\u30F3\u30C9\uFF09",
        "Lv.4\uFF1A4\xD73\u306E\u7D75\u30FB\u3061\u304C\u30443\u3064\u30FB\u5411\u304D\u306E\u5909\u5316\u3082\u767B\u5834",
        "Lv.5\uFF1A4\xD73\u306E\u7D75\u30FB\u3061\u304C\u30444\u3064\u306E\u9054\u4EBA\u30C1\u30E3\u30EC\u30F3\u30B8\uFF01"
      ],
      basePoints: 22,
      materialId: "workshop-gear",
      hasTimeBonus: false
    },
    {
      id: "navian-hashi",
      selectionNo: "09",
      landId: "hirameki",
      name: "\u30CA\u30D3\u30A2\u30F3\u306E\u6A4B\u3065\u304F\u308A",
      description: "\u304B\u304E\u3089\u308C\u305F\u30D1\u30FC\u30C4\u3067 \u30CA\u30D3\u30A2\u30F3\u304C\u308F\u305F\u308C\u308B\u6A4B\u3092\u4F5C\u308D\u3046\uFF01",
      howToPlay: "\u4E0B\u306E\u6A4B\u30D1\u30FC\u30C4\u3092\u3048\u3089\u3093\u3067\u3001\u5DDD\u306E\u30DE\u30B9\u3092\u30BF\u30C3\u30D7\u3057\u3066\u304A\u3053\u3046\uFF01\u5CA9\u306E\u3046\u3048\u306F\u300C\u30A2\u30FC\u30C1\u6A4B\u300D\u3001\u3075\u3063\u304F\u3089\u30CA\u30D3\u30A2\u30F3\u306B\u306F\u300C\u3058\u3087\u3046\u3076\u677F\u300D\u304C\u5FC5\u8981\u3060\u3088\uFF01",
      adultNote: "\u3010\u554F\u984C\u89E3\u6C7A\u30FB\u6761\u4EF6\u6574\u7406\u3011\u9577\u3055\u30FB\u969C\u5BB3\u7269\u30FB\u8010\u8377\u91CD\u3068\u3044\u3063\u305F\u8907\u6570\u306E\u5236\u7D04\u6761\u4EF6\u3092\u540C\u6642\u306B\u6E80\u305F\u3059\u7D44\u307F\u5408\u308F\u305B\u3092\u8A66\u884C\u932F\u8AA4\u3057\u3066\u898B\u3064\u3051\u308B\u8AB2\u984C\u3067\u3059\u3002",
      domain: "\u63A8\u7406\u30FB\u5206\u985E",
      difficultyDescs: [
        "Lv.1\uFF1A4\u30DE\u30B9\u306E\u5DDD\u306B \u6728\u306E\u677F\u3092\u3064\u306A\u3052\u3088\u3046",
        "Lv.2\uFF1A5\u30DE\u30B9\u306E\u5DDD\u30FB\u3074\u3063\u305F\u308A\u7D44\u307F\u5408\u308F\u305B\u3066\u308F\u305F\u308D\u3046",
        "Lv.3\uFF1A\u5CA9\u304C\u51FA\u73FE\uFF01\u5CA9\u306E\u3046\u3048\u306F\u300C\u30A2\u30FC\u30C1\u6A4B\u300D\u3067\u307E\u305F\u3054\u3046",
        "Lv.4\uFF1A\u3075\u3063\u304F\u3089\u30CA\u30D3\u30A2\u30F3\u767B\u5834\uFF01\u300C\u3058\u3087\u3046\u3076\u677F\u300D\u3092\u3048\u3089\u307C\u3046",
        "Lv.5\uFF1A6\u301C7\u30DE\u30B9\u306E\u5927\u6E13\u8C37\uFF0B2\u3064\u306E\u5CA9\u3092\u30AF\u30EA\u30A2\u3057\u3088\u3046\uFF01"
      ],
      basePoints: 24,
      materialId: "workshop-gear",
      hasTimeBonus: false
    },
    // === うごきの島（空間認知・操作） ===
    {
      id: "navian-mirror",
      selectionNo: "10",
      landId: "ugokasu",
      name: "\u304B\u304C\u307F\u3068\u56DE\u8EE2",
      description: "\u304B\u304C\u307F\u306E\u5CF6\u306B\u30CA\u30D3\u30A2\u30F3\u3092\u304A\u3044\u3066\u3001\u30D4\u30FC\u30B9\u3092\u304F\u308B\u304F\u308B\u56DE\u305D\u3046\uFF01",
      howToPlay: "\u5DE6\u306E\u304A\u3066\u307B\u3093\u3092\u898B\u3066\u3001\u53F3\u306E\u5CF6\u306B\u30BF\u30C3\u30D7\u3067\u30CA\u30D3\u30A2\u30F3\u3092\u306A\u3089\u3079\u3088\u3046\uFF01\u300C\u304F\u308B\u304F\u308B\u30E2\u30FC\u30C9\u300D\u3067\u306F\u30D4\u30FC\u30B9\u3092\u56DE\u3057\u305F\u308A\u3072\u3063\u304F\u308A\u8FD4\u3057\u3066\u3001\u304A\u3066\u307B\u3093\u306E\u5F71\u3068\u540C\u3058\u5411\u304D\u306B\u3057\u3088\u3046\uFF01",
      adultNote: "\u3010\u7A7A\u9593\u8A8D\u77E5\u30FB\u5BFE\u79F0\u6027\u3068\u56DE\u8EE2\u3011\u540C\u3058\u914D\u7F6E\u306E\u518D\u73FE\u304B\u3089\u3001\u5DE6\u53F3\u53CD\u8EE2\uFF08\u7DDA\u5BFE\u79F0\uFF09\u30FB\u4E0A\u4E0B\u53CD\u8EE2\u30FB90\u5EA6\u56DE\u8EE2\u3001\u30DD\u30EA\u30AA\u30DF\u30CE\u306E\u56DE\u8EE2\u30FB\u93E1\u6620\u3068\u3044\u3063\u305F\u7A7A\u9593\u5909\u63DB\u3092\u30A4\u30E1\u30FC\u30B8\u3057\u306A\u304C\u3089\u64CD\u4F5C\u3059\u308B\u8AB2\u984C\u3067\u3059\u3002\uFF08v2\u3067 \u3057\u307E\u306E\u304B\u304C\u307F\u3042\u305D\u3073\u30FB\u304F\u308B\u304F\u308B\u30B7\u30EB\u30A8\u30C3\u30C8\u3092\u7D71\u5408\uFF09",
      domain: "\u7A7A\u9593\u8A8D\u77E5",
      difficultyDescs: [
        "Lv.1\uFF1A3\xD73\u306E\u5CF6\u30FB\u304A\u306A\u3058\u5834\u6240\u306B\u304A\u304F\uFF083\u3072\u304D\uFF09",
        "Lv.2\uFF1A3\xD73\u306E\u5CF6\u30FB\u5DE6\u53F3\u304B\u304C\u307F\uFF083\u3072\u304D\uFF09",
        "Lv.3\uFF1A\u4E0A\u4E0B\u304B\u304C\u307F\uFF0B\u304F\u308B\u304F\u308B\u30E2\u30FC\u30C9\u5165\u9580\uFF083\u30DE\u30B9\u306E\u30D4\u30FC\u30B9\uFF09",
        "Lv.4\uFF1A4\xD74\u306E\u5E83\u3044\u5CF6\u30FB\u5DE6\u53F3\u304B\u304C\u307F\uFF0B\u304F\u308B\u304F\u308B\uFF08\u53CD\u8EE2\u3042\u308A\uFF09",
        "Lv.5\uFF1A90\u3069\u56DE\u8EE2\uFF0B\u304F\u308B\u304F\u308B\u9054\u4EBA\uFF086\u30DE\u30B9\u306E\u30D4\u30FC\u30B9\uFF09"
      ],
      basePoints: 22,
      materialId: "sky-feather",
      hasTimeBonus: false
    },
    {
      id: "navian-block-build",
      selectionNo: "11",
      landId: "ugokasu",
      name: "\u30CA\u30D3\u30A2\u30F3\u30FB\u30D6\u30ED\u30C3\u30AF\u5EFA\u7BC9",
      description: "\u307E\u3048\u30FB\u307F\u304E\u30FB\u3046\u3048\u304B\u3089\u306E\u8A2D\u8A08\u56F3\u3092\u898B\u3066 \u30D6\u30ED\u30C3\u30AF\u3092\u7ACB\u4F53\u306B\u3064\u307F\u4E0A\u3052\u3088\u3046\uFF01",
      howToPlay: "\u8A2D\u8A08\u56F3\u306E\u300C\u307E\u3048\u304B\u3089\u300D\u300C\u307F\u304E\u304B\u3089\u300D\u300C\u3046\u3048\u304B\u3089\u300D\u3092\u898B\u304F\u3089\u3079\u3066\u3001\u30DC\u30FC\u30C9\u306E\u30DE\u30B9\u3092\u30BF\u30C3\u30D7\u3057\u3066\u30D6\u30ED\u30C3\u30AF\u3092\u3064\u3082\u3046\uFF01\u307E\u3061\u304C\u3048\u305F\u3089\u300C\u3078\u3089\u3059\u300D\u3082\u4F7F\u3048\u308B\u3088\u3002",
      adultNote: "\u3010\u7ACB\u4F53\u69CB\u6210\u30FB\u8996\u70B9\u5909\u63DB\u3011\u5E73\u9762\u306E\u6295\u5F71\u56F3\uFF08\u6B63\u9762\u56F3\u30FB\u5074\u9762\u56F3\u30FB\u4E0A\u9762\u56F3\uFF09\u3092\u982D\u306E\u4E2D\u3067\u7D71\u5408\u3057\u30013\u6B21\u5143\u7684\u306A\u30D6\u30ED\u30C3\u30AF\u914D\u7F6E\u3078\u5909\u63DB\u3059\u308B\u7A7A\u9593\u69CB\u6210\u8AB2\u984C\u3067\u3059\u3002",
      domain: "\u7A7A\u9593\u8A8D\u77E5",
      difficultyDescs: [
        "Lv.1\uFF1A2\xD72\u306E\u30DC\u30FC\u30C9\u30FB\u304A\u3066\u307B\u3093\u7ACB\u4F53\u3064\u304D\u3067\u697D\u3057\u304F\u5EFA\u7BC9\uFF01",
        "Lv.2\uFF1A3\xD73\u306E\u30DC\u30FC\u30C9\u30FB\u307E\u3048\u30FB\u307F\u304E\u30FB\u3046\u3048\u306E3\u3064\u306E\u56F3\u304B\u3089\u8003\u3048\u3088\u3046",
        "Lv.3\uFF1A3\xD73\u306E\u30DC\u30FC\u30C9\u30FB3\u3060\u3093\u7A4D\u307F\u306E\u9AD8\u3044\u30D6\u30ED\u30C3\u30AF\u304C\u767B\u5834\uFF01",
        "Lv.4\uFF1A3\xD73\u306E\u30DC\u30FC\u30C9\u30FB\u307E\u3048\u304B\u3089\u898B\u3048\u306A\u3044\u300C\u304B\u304F\u308C\u30D6\u30ED\u30C3\u30AF\u300D\u306B\u6CE8\u610F\uFF01",
        "Lv.5\uFF1A4\xD74\u306E\u5927\u304D\u306A\u5EFA\u7BC9\uFF01\u8A2D\u8A08\u56F3\u30DE\u30B9\u30BF\u30FC\u306B\u30C1\u30E3\u30EC\u30F3\u30B8\uFF01"
      ],
      basePoints: 24,
      materialId: "sky-feather",
      hasTimeBonus: false
    },
    {
      id: "navian-rescue",
      selectionNo: "12",
      landId: "ugokasu",
      name: "\u307F\u3061\u8A08\u753B",
      description: "\u9053\u3092\u8A08\u753B\u3057\u3066\u3001\u307E\u3044\u3054\u306E\u30CA\u30D3\u30A2\u30F3\u3092\u52A9\u3051\u306B\u3044\u3053\u3046\uFF01",
      howToPlay: "\u79FB\u52D5\u30E2\u30FC\u30C9\u306F \u3046\u3048\u30FB\u3057\u305F\u30FB\u3072\u3060\u308A\u30FB\u307F\u304E\u30DC\u30BF\u30F3\uFF08\u307E\u305F\u306F\u77E2\u5370\u30AD\u30FC\uFF09\u3067\u5CA9\u3092\u3088\u3051\u306A\u304C\u3089\u9032\u3082\u3046\uFF01\u30D1\u30CD\u30EB\u30E2\u30FC\u30C9\u306F \u9053\u30D1\u30CD\u30EB\u3092\u30BF\u30C3\u30D7\u3057\u3066\u56DE\u3057\u3001\u3064\u306A\u304C\u3063\u305F\u3089\u30CA\u30D3\u30A2\u30F3\u304C\u6B69\u3044\u3066\u3044\u304F\u3088\u3002Lv.5\u306F\u30EB\u30FC\u30C8\u4E88\u7D04\u306B\u6311\u6226\uFF01",
      adultNote: "\u3010\u8996\u7A7A\u9593\u8A8D\u77E5\u30FB\u7D4C\u8DEF\u8A08\u753B\uFF08\u30D7\u30E9\u30F3\u30CB\u30F3\u30B0\uFF09\u3011\u65B9\u5411\u64CD\u4F5C\u3068\u969C\u5BB3\u7269\u56DE\u907F\u304B\u3089\u59CB\u307E\u308A\u3001\u8907\u6570\u76EE\u6A19\u306E\u9806\u5E8F\u8A2A\u554F\u3001\u79FB\u52D5\u524D\u306E\u30EB\u30FC\u30C8\u5148\u884C\u8A08\u753B\u3078\u767A\u5C55\u3057\u307E\u3059\u3002\u30D1\u30CD\u30EB\u30E2\u30FC\u30C9\u3067\u306F\u9053\u30D1\u30CD\u30EB\u3092\u56DE\u8EE2\u3055\u305B\u3066\u7D4C\u8DEF\u3092\u69CB\u6210\u3057\u3001\u5FC3\u7684\u56DE\u8EE2\u3068\u898B\u901A\u3057\u306E\u529B\u3092\u80B2\u3066\u307E\u3059\u3002",
      domain: "\u7A7A\u9593\u8A8D\u77E5",
      difficultyDescs: [
        "Lv.1\uFF1A4\xD74\u306E\u5CF6\u3067 1\u3072\u304D\u3092\u30EC\u30B9\u30AD\u30E5\u30FC",
        "Lv.2\uFF1A5\xD75\u30FB\u5CA9\u3092\u3088\u3051\u3066\u9032\u3082\u3046 \uFF0B \u30D1\u30CD\u30EB\u30E2\u30FC\u30C9\uFF083\xD73\uFF09\u5165\u9580",
        "Lv.3\uFF1A\u2460\u2192\u2461\u306E\u9806\u756A\u30672\u3072\u304D\u3092\u30EC\u30B9\u30AD\u30E5\u30FC \uFF0B \u30D1\u30CD\u30EB3\xD73\u9577\u3081",
        "Lv.4\uFF1A6\u5217\u306E\u5E83\u3044\u5CF6\u30672\u3072\u304D \uFF0B \u30D1\u30CD\u30EB4\xD74",
        "Lv.5\uFF1A\u30EB\u30FC\u30C8\u4E88\u7D04\u30E2\u30FC\u30C9\uFF01\u9032\u3080\u9806\u756A\u3092\u8003\u3048\u3066\u304B\u3089\u51FA\u767A \uFF0B \u30D1\u30CD\u30EB5\xD75"
      ],
      basePoints: 22,
      materialId: "sky-feather",
      hasTimeBonus: false
    },
    // === きりかえサーカス（注意・抑制・切り替え） ===
    {
      id: "navian-stop",
      selectionNo: "13",
      landId: "kirikae",
      name: "\u30CA\u30D3\u30A2\u30F3\u30FB\u30B9\u30C8\u30C3\u30D7",
      description: "\u5408\u56F3\u304C\u6B21\u3005\u304B\u308F\u308B\u30B5\u30FC\u30AB\u30B9\uFF01\u30BF\u30C3\u30D7\u30FB\u30B9\u30C8\u30C3\u30D7\u30FB\u304E\u3083\u304F\u64CD\u4F5C\uFF01",
      howToPlay: "\u{1F6A9}\u65D7\u306E\u5408\u56F3\u3001\u{1F941}\u8D64\u9752\u30DC\u30BF\u30F3\u3001\u{1F3B4}\u6D41\u308C\u308B\u30AB\u30FC\u30C9\u306E3\u3064\u306E\u5408\u56F3\u304C\u4EA4\u4EE3\u3067\u51FA\u308B\u3088\u3002\u{1F7E2}\u307F\u3069\u308A\u306F\u300C\u30BF\u30C3\u30D7\uFF01\u300D\u3001\u{1F534}\u3042\u304B\u306F\u300C\u30B9\u30C8\u30C3\u30D7\uFF01\u300D\u3001\u{1F535}\u3042\u304A\u306F\u300C\u304E\u3083\u304F\uFF01\u300D\u3002\u30AB\u30FC\u30C9\u306F\u30EB\u30FC\u30EB\u306B\u5408\u3046\u3068\u304D\u3060\u3051\u30BF\u30C3\u30D7\u3057\u3088\u3046\uFF01",
      adultNote: "\u3010\u53CD\u5FDC\u6291\u5236\u30FB\u9078\u629E\u7684\u6CE8\u610F\u3011Go/No-Go\u6291\u5236\u306B\u3001\u9006\u8EE2\u53CD\u5FDC\uFF08\u9752\u65D7\uFF09\u30012\u30DC\u30BF\u30F3\u9078\u629E\u3001\u30EB\u30FC\u30EB\u4E00\u81F4\u30AB\u30FC\u30C9\u3078\u306E\u9078\u629E\u53CD\u5FDC\u3092\u7D71\u5408\u3057\u305F\u8AB2\u984C\u3067\u3059\u3002Lv.4\u4EE5\u964D\u306F\u9014\u4E2D\u3067\u7B54\u3048\u304C\u53CD\u5BFE\u306B\u306A\u308B\u300C\u3042\u3079\u3053\u3079\u30BF\u30A4\u30E0\u300D\u3067\u5207\u308A\u66FF\u3048\u3082\u6271\u3044\u307E\u3059\u3002\uFF08v2\u3067 \u3042\u304B\u30FB\u3042\u304A\u30B9\u30C8\u30C3\u30D7\uFF0F\u3044\u308D\u30FB\u304B\u305F\u3061\u30B9\u30A4\u30C3\u30C1\u3092\u7D71\u5408\uFF09",
      domain: "\u6CE8\u610F\u30FB\u5207\u308A\u66FF\u3048",
      difficultyDescs: [
        "Lv.1\uFF1A\u3086\u3063\u305F\u308A\u30DA\u30FC\u30B9\u30FB\u307F\u3069\u308A\uFF06\u3042\u304B\u306E\u65D7\uFF088\u304B\u3044\uFF09",
        "Lv.2\uFF1A\u{1F941}\u8D64\u9752\u30DC\u30BF\u30F3\u304C\u767B\u5834\uFF01\u5408\u56F3\u306E\u8272\u306E\u30DC\u30BF\u30F3\u3092\u304A\u305D\u3046\uFF0810\u304B\u3044\uFF09",
        "Lv.3\uFF1A\u{1F535}\u3042\u304A\u306E\u65D7\uFF08\u304E\u3083\u304F\uFF09\uFF0B\u{1F3B4}\u30AB\u30FC\u30C9\u30E2\u30FC\u30C9\u767B\u5834\uFF01\uFF0810\u304B\u3044\uFF09",
        "Lv.4\uFF1A\u{1F504}\u3042\u3079\u3053\u3079\u30BF\u30A4\u30E0\uFF01\u9014\u4E2D\u304B\u3089\u7B54\u3048\u304C\u53CD\u5BFE\u306B\uFF0812\u304B\u3044\uFF09",
        "Lv.5\uFF1A\u30B5\u30FC\u30AB\u30B9\u672C\u756A\u30C6\u30F3\u30DD\u30FB\u5168\u5408\u56F3\u30DF\u30C3\u30AF\u30B9\uFF0B\u3042\u3079\u3053\u3079\uFF01\uFF0815\u304B\u3044\uFF09"
      ],
      basePoints: 22,
      materialId: "circus-star",
      hasTimeBonus: true
    },
    {
      id: "navian-rule-change",
      selectionNo: "14",
      landId: "kirikae",
      name: "\u30CA\u30D3\u30A2\u30F3\u30FB\u30EB\u30FC\u30EB\u30C1\u30A7\u30F3\u30B8",
      description: "\u9014\u4E2D\u3067\u304B\u308F\u308B\u30EB\u30FC\u30EB\u306B\u5408\u308F\u305B\u3066\u3001\u30CA\u30D3\u30A2\u30F3\u3084\u30A2\u30A4\u30C6\u30E0\u3001\u98A8\u8239\u3092\u4ED5\u5206\u3051\u3088\u3046\uFF01",
      howToPlay: "\u3046\u3048\u306E\u300C\u3044\u307E\u306E\u30EB\u30FC\u30EB\u300D\u306B\u5408\u308F\u305B\u3066\u3001\u30CA\u30D3\u30A2\u30F3\u3092\u5206\u3051\u305F\u308A\u3001\u30A2\u30A4\u30C6\u30E0\u3092\u7BB1\u306B\u5165\u308C\u305F\u308A\u3001\u98A8\u8239\u3092\u308F\u3063\u305F\u308A\u3057\u3088\u3046\uFF01\u9014\u4E2D\u3067\u300C\u30EB\u30FC\u30EB\u30C1\u30A7\u30F3\u30B8\uFF01\u300D\u304C\u6765\u305F\u3089\u982D\u3092\u304D\u308A\u304B\u3048\u3066\u306D\uFF01\u307E\u3061\u304C\u3048\u3066\u3082\u3001\u3069\u3053\u304C\u3061\u304C\u3046\u304B\u30D2\u30F3\u30C8\u304C\u51FA\u308B\u3088\u3002",
      adultNote: "\u3010\u8A8D\u77E5\u7684\u67D4\u8EDF\u6027\u30FB\u30BB\u30C3\u30C8\u30B7\u30D5\u30C6\u30A3\u30F3\u30B0\u3011\u6CE8\u76EE\u3059\u308B\u5C5E\u6027\uFF08\u8272\u2192\u7FBD\u2192\u89D2\u2192\u5F62\uFF09\u3092\u9014\u4E2D\u306E\u5408\u56F3\u3067\u5207\u308A\u66FF\u3048\u3001\u524D\u306E\u30EB\u30FC\u30EB\u306E\u5F15\u304D\u305A\u308A\u3092\u65AD\u3064\u5B9F\u884C\u6A5F\u80FD\u8AB2\u984C\u3067\u3059\u3002\u63D0\u793A\u306F\u30CA\u30D3\u30A2\u30F3\u4ED5\u5206\u3051\uFF0F\u30A2\u30A4\u30C6\u30E0\u7BB1\u5206\u3051\uFF0F\u98A8\u8239\u30BF\u30C3\u30D7\u306E3\u30B9\u30AD\u30F3\u3092\u540C\u4E00\u30EB\u30FC\u30EB\u3067\u5207\u308A\u66FF\u3048\u3001Lv.4\u4EE5\u964D\u306FAND\u6761\u4EF6\uFF082\u6761\u4EF6\u306E\u540C\u6642\u7167\u5408\uFF09\u3068\u6570\u306E\u5927\u5C0F\u5224\u65AD\u3001Lv.5\u3067\u306F\u5DE6\u53F3\u9006\u914D\u7F6E\u3078\u306E\u9069\u5FDC\u3082\u6271\u3044\u307E\u3059\u3002\u8AA4\u7B54\u6642\u306F\u300C\u3069\u306E\u7279\u5FB4\u304C\u3069\u3046\u9055\u3046\u304B\u300D\u3092\u77ED\u304F\u8A00\u8A9E\u5316\u3059\u308B\u30D5\u30A3\u30FC\u30C9\u30D0\u30C3\u30AF\u3067\u3001\u30EB\u30FC\u30EB\u306E\u518D\u78BA\u8A8D\u3092\u4FC3\u3057\u307E\u3059\u3002",
      domain: "\u6CE8\u610F\u30FB\u5207\u308A\u66FF\u3048",
      difficultyDescs: [
        "Lv.1\uFF1A\u9014\u4E2D\u30671\u56DE\u30C1\u30A7\u30F3\u30B8\uFF08\u3044\u308D \u2192 \u7FBD\uFF09\u30FB8\u984C",
        "Lv.2\uFF1A\u9014\u4E2D\u30671\u56DE\u30C1\u30A7\u30F3\u30B8\uFF08\u3044\u308D \u2192 \u89D2\uFF09\uFF0B\u30A2\u30A4\u30C6\u30E0\u7BB1\u5206\u3051\u767B\u5834\uFF01\u30FB10\u984C",
        "Lv.3\uFF1A\u9014\u4E2D\u30672\u56DE\u30C1\u30A7\u30F3\u30B8\uFF08\u3044\u308D \u2192 \u7FBD \u2192 \u5F62\uFF09\uFF0B\u98A8\u8239\u30BF\u30C3\u30D7\u767B\u5834\uFF01\u30FB12\u984C",
        "Lv.4\uFF1A2\u3064\u306E\u6761\u4EF6\uFF08\u9752\u304F\u3066\u7FBD\u3042\u308A\uFF09\uFF0B\u3044\u3061\u3070\u3093\u5927\u304D\u306A\u6570\u306E\u98A8\u8239\u30FB12\u984C",
        "Lv.5\uFF1A\u9014\u4E2D\u30673\u56DE\u30C1\u30A7\u30F3\u30B8\uFF0B\u304E\u3083\u304F\u5834\u6240\u30EB\u30FC\u30EB\uFF0B\u89D22\u672C\uFF06\u3057\u307E\u3057\u3063\u307D\u30FB14\u984C"
      ],
      basePoints: 22,
      materialId: "circus-star",
      hasTimeBonus: false
    },
    {
      id: "navian-shuffle-carnival",
      selectionNo: "15",
      landId: "kirikae",
      name: "\u30CA\u30D3\u30A2\u30F3\u30FB\u30B7\u30E3\u30C3\u30D5\u30EB\u30AB\u30FC\u30CB\u30D0\u30EB",
      description: "\u7BB1\u306B\u304B\u304F\u308C\u305F\u30CA\u30D3\u30A2\u30F3\u3092\u76EE\u3067\u8FFD\u3044\u304B\u3051\u3088\u3046\uFF01\u9AD8\u30EC\u30D9\u30EB\u3067\u306F2\u3072\u304D\u540C\u6642\u8FFD\u8DE1\u3084\u5834\u6240\u304A\u307C\u3048\u306B\u3082\u6311\u6226\uFF01",
      howToPlay: "\u3055\u3044\u3057\u3087\u306B\u300C\u3053\u306E\u5B50\uFF01\u300D\u306E\u30CA\u30D3\u30A2\u30F3\u304C\u7BB1\u306B\u306F\u3044\u308B\u3088\u3002\u7BB1\u304C\u30B9\u30A4\u30B9\u30A4\u5165\u308C\u304B\u308F\u308B\u306E\u3092\u76EE\u3067\u8FFD\u3063\u3066\u3001\u3055\u3044\u3054\u306B\u3069\u306E\u7BB1\u306B\u3044\u308B\u304B\u30BF\u30C3\u30D7\u3057\u3088\u3046\uFF01Lv.4\u304B\u3089\u306F\u3001\u304B\u304F\u308C\u308B\u524D\u306E\u5834\u6240\u3092\u304A\u307C\u3048\u308B\u30E9\u30A6\u30F3\u30C9\u3001Lv.5\u3067\u306F2\u3072\u304D\u3092\u540C\u6642\u306B\u8FFD\u3044\u304B\u3051\u308B\u3088\uFF01",
      adultNote: "\u3010\u52D5\u7684\u8996\u899A\u8FFD\u8DE1\u30FB\u4F4D\u7F6E\u8A18\u61B6\u3011\u906E\u853D\u3055\u308C\u305F\u72B6\u614B\u3067\u79FB\u52D5\u30FB\u4EA4\u5DEE\u3059\u308B\u5BFE\u8C61\u306E\u4F4D\u7F6E\u3092\u7D99\u7D9A\u3057\u3066\u8FFD\u8DE1\u3059\u308B\u8AB2\u984C\u3067\u3059\u3002Lv.4\u3067\u306F\u8907\u6570\u500B\u4F53\u306E\u96A0\u308C\u5834\u6240\u3092\u4FDD\u6301\u3059\u308B\u4F4D\u7F6E\u8A18\u61B6\u3001Lv.5\u3067\u306F2\u5BFE\u8C61\u306E\u540C\u6642\u8FFD\u8DE1\uFF08\u5206\u5272\u7684\u6CE8\u610F\uFF09\u307E\u3067\u6271\u3044\u3001\u90E8\u5206\u6B63\u89E3\u3092\u8A8D\u3081\u308B\u63A1\u70B9\u3067\u6311\u6226\u3092\u652F\u3048\u307E\u3059\u3002",
      domain: "\u8996\u899A\u63A2\u7D22",
      difficultyDescs: [
        "Lv.1\uFF1A3\u3064\u306E\u7BB1\u30FB\u3086\u3063\u304F\u308A4\u304B\u3044\u30B7\u30E3\u30C3\u30D5\u30EB",
        "Lv.2\uFF1A3\u3064\u306E\u7BB1\u30FB\u3059\u3053\u3057\u306F\u3084\u30816\u304B\u3044\u30B7\u30E3\u30C3\u30D5\u30EB",
        "Lv.3\uFF1A4\u3064\u306E\u7BB1\u30FB6\u304B\u3044\u30B7\u30E3\u30C3\u30D5\u30EB\uFF01\u898B\u5931\u308F\u306A\u3044\u3088\u3046\u306B\u306D",
        "Lv.4\uFF1A4\u3064\u306E\u7BB1\u30FB8\u304B\u3044\u30B7\u30E3\u30C3\u30D5\u30EB\uFF0B\u5834\u6240\u304A\u307C\u3048\u30E9\u30A6\u30F3\u30C9",
        "Lv.5\uFF1A5\u3064\u306E\u7BB1\u30FB10\u304B\u3044\u30B7\u30E3\u30C3\u30D5\u30EB\uFF0B2\u3072\u304D\u540C\u6642\u8FFD\u8DE1\uFF01"
      ],
      basePoints: 24,
      materialId: "circus-star",
      hasTimeBonus: false
    },
    // === おともの海（聴覚・リズム・記憶） ===
    {
      id: "rhythm-shells",
      selectionNo: "16",
      landId: "oto",
      name: "\u30EA\u30BA\u30E0\u306E\u8C9D\u304C\u3089",
      description: "\u8C9D\u304C\u3089\u306E\u30E1\u30ED\u30C7\u30A3\u3092\u304D\u3044\u3066 \u307E\u306D\u3057\u3066\u9CF4\u3089\u305D\u3046\uFF01",
      howToPlay: "\u30AB\u30E9\u30D5\u30EB\u306A\u8C9D\u304C\u3089\u304C\u9806\u756A\u306B\u3046\u305F\u3046\u3088\u3002\u3088\u304F\u8074\u3044\u3066\u3001\u540C\u3058\u9806\u756A\u3067\u8C9D\u304C\u3089\u3092\u30BF\u30C3\u30D7\u3057\u3066\u306D\uFF01",
      adultNote: "\u3010\u8074\u899A\u8A18\u61B6\u30FB\u30EA\u30BA\u30E0\u6A21\u5023\u3011\u97F3\u306E\u9AD8\u3055\u3068\u8996\u899A\u7684\u306A\u624B\u304C\u304B\u308A\u3092\u7D50\u3073\u3064\u3051\u3001\u9806\u756A\u3069\u304A\u308A\u306B\u518D\u751F\u3059\u308B\u8AB2\u984C\u3067\u3059\u3002",
      domain: "\u8074\u899A\u30FB\u30EA\u30BA\u30E0",
      difficultyDescs: [
        "Lv.1\uFF1A4\u3064\u306E\u8C9D\u304C\u3089\u30FB3\u97F3\u306E\u30E1\u30ED\u30C7\u30A3\uFF08\u3082\u3046\u3044\u3061\u3069\u8074\u3051\u308B\uFF09",
        "Lv.2\uFF1A4\u3064\u306E\u8C9D\u304C\u3089\u30FB4\u97F3\u306E\u30E1\u30ED\u30C7\u30A3\uFF08\u3082\u3046\u3044\u3061\u3069\u8074\u3051\u308B\uFF09",
        "Lv.3\uFF1A5\u3064\u306E\u8C9D\u304C\u3089\u30FB4\u301C5\u97F3\u306E\u30E1\u30ED\u30C7\u30A3",
        "Lv.4\uFF1A5\u3064\u306E\u8C9D\u304C\u3089\u30FB5\u301C6\u97F3\u306E\u30E1\u30ED\u30C7\u30A3",
        "Lv.5\uFF1A6\u3064\u306E\u8C9D\u304C\u3089\u30FB6\u301C7\u97F3\u306E\u30E1\u30ED\u30C7\u30A3"
      ],
      basePoints: 20,
      materialId: "sea-pearl",
      hasTimeBonus: false
    },
    {
      id: "rhythm-pon",
      selectionNo: "17",
      landId: "oto",
      name: "\u30EA\u30BA\u30E0\u3067\u30DD\u30F3\uFF01",
      description: "\u6D41\u308C\u3066\u304F\u308B\u97F3\u3077\u306B\u5408\u308F\u305B\u3066 \u30BF\u30A4\u30DF\u30F3\u30B0\u3088\u304F\u30DD\u30F3\u30C3\u3068\u9CF4\u3089\u305D\u3046\uFF01",
      howToPlay: "\u5149\u306E\u3042\u308F\uFF08\u97F3\u3077\uFF09\u304C\u5DE6\u306E\u5927\u304D\u306A\u8C9D\u304C\u3089\u30EA\u30F3\u30B0\u306B\u91CD\u306A\u3063\u305F\u3089\u3001\u4E0B\u306E\u300C\u30DD\u30F3\uFF01\u300D\u30DC\u30BF\u30F3\uFF08\u307E\u305F\u306F\u30B9\u30DA\u30FC\u30B9\u30AD\u30FC\uFF09\u3092\u30BF\u30C3\u30D7\u3057\u3066\u306D\uFF01",
      adultNote: "\u3010\u8074\u899A\u30FB\u8996\u899A\u30EA\u30BA\u30E0\u540C\u671F\u3011\u4E00\u5B9A\u306E\u62CD\u3068\u8996\u899A\u7684\u306A\u52D5\u304D\u306B\u5408\u308F\u305B\u3066\u30BF\u30A4\u30DF\u30F3\u30B0\u3088\u304F\u53CD\u5FDC\u3059\u308B\u30EA\u30BA\u30E0\u8AB2\u984C\u3067\u3059\u3002",
      domain: "\u8074\u899A\u30FB\u30EA\u30BA\u30E0",
      difficultyDescs: [
        "Lv.1\uFF1A\u3086\u3063\u305F\u308A\u30C6\u30F3\u30DD\u30FB\u304A\u306A\u3058\u9593\u9694\u306E\u30EA\u30BA\u30E0\uFF088\u30D3\u30FC\u30C8\uFF09",
        "Lv.2\uFF1A\u5FC3\u5730\u3088\u3044\u30C6\u30F3\u30DD\u30FB\u305F\u307E\u306B2\u308C\u3093\u6253\uFF0810\u30D3\u30FC\u30C8\uFF09",
        "Lv.3\uFF1A\u697D\u3057\u3044\u30E1\u30ED\u30C7\u30A3\u30C6\u30F3\u30DD\u30FB\u30EA\u30BA\u30E0\u30D1\u30BF\u30FC\u30F3\uFF0812\u30D3\u30FC\u30C8\uFF09",
        "Lv.4\uFF1A\u306F\u3084\u3081\u306E\u30C6\u30F3\u30DD\u30FB\u3044\u308D\u3044\u308D\u306A\u30EA\u30BA\u30E0\uFF01\uFF0814\u30D3\u30FC\u30C8\uFF09",
        "Lv.5\uFF1A\u304A\u796D\u308A\u30C6\u30F3\u30DD\u30FB\u3082\u308A\u3060\u304F\u3055\u3093\u30EA\u30BA\u30E0\uFF01\uFF0816\u30D3\u30FC\u30C8\uFF09"
      ],
      basePoints: 20,
      materialId: "sea-pearl",
      hasTimeBonus: true
    },
    {
      id: "sound-high-low",
      selectionNo: "18",
      landId: "oto",
      name: "\u305F\u304B\u3044\u97F3\u30FB\u3072\u304F\u3044\u97F3\u30AF\u30A4\u30BA",
      description: "\u6D77\u306E\u306A\u304B\u307E\u304C\u9CF4\u3089\u3059\u97F3\u306E\u9AD8\u3055\u3084\u52D5\u304D\u3092\u8074\u304D\u308F\u3051\u3088\u3046\uFF01",
      howToPlay: "\u97F3\u304C\u9806\u756A\u306B\u9CF4\u308B\u3088\uFF01\u3042\u3068\u306E\u97F3\u304C\u300C\u305F\u304B\u3044\u300D\u304B\u300C\u3072\u304F\u3044\u300D\u304B\u3001\u97F3\u306E\u3046\u3054\u304D\u3092\u3088\u304F\u8074\u3044\u3066\u5F53\u3066\u3066\u306D\u3002\u300C\u3082\u3046\u3044\u3061\u3069\u8074\u304F\u300D\u3082\u4F7F\u3048\u308B\u3088\uFF01",
      adultNote: "\u3010\u8074\u899A\u5F01\u5225\u30FB\u97F3\u9AD8\u30D1\u30BF\u30FC\u30F3\u306E\u628A\u63E1\u3011\u97F3\u306E\u9AD8\u3055\u306E\u76F8\u5BFE\u7684\u306A\u5909\u5316\uFF08\u4E0A\u6607\u30FB\u4E0B\u964D\u30FB\u540C\u3058\u30FB\u5C71\u578B\u306A\u3069\uFF09\u3092\u8074\u304D\u5206\u3051\u308B\u8AB2\u984C\u3067\u3059\u3002",
      domain: "\u8074\u899A\u30FB\u30EA\u30BA\u30E0",
      difficultyDescs: [
        "Lv.1\uFF1A2\u3064\u306E\u97F3\u3092\u8074\u3044\u3066\u300C\u305F\u304B\u3044\uFF0F\u3072\u304F\u3044\u300D\u3092\u5F53\u3066\u308B\uFF086\u3082\u3093\uFF09",
        "Lv.2\uFF1A2\u3064\u306E\u97F3\u300C\u305F\u304B\u3044\uFF0F\u3072\u304F\u3044\uFF0F\u304A\u306A\u3058\u300D\u3092\u5F53\u3066\u308B\uFF086\u3082\u3093\uFF09",
        "Lv.3\uFF1A3\u3064\u306E\u97F3\u306E\u3046\u3054\u304D\uFF08\u3042\u304C\u308B\uFF0F\u3055\u304C\u308B\uFF0F\u3084\u307E\uFF09\u3092\u5F53\u3066\u308B\uFF086\u3082\u3093\uFF09",
        "Lv.4\uFF1A3\u3064\u306E\u97F3\u306E\u3046\u3054\u304D\uFF084\u30D1\u30BF\u30FC\u30F3\uFF09\u3092\u8074\u304D\u308F\u3051\u308B\uFF087\u3082\u3093\uFF09",
        "Lv.5\uFF1A\u304A\u624B\u672C\u3068\u304A\u306A\u30583\u97F3\u30E1\u30ED\u30C7\u30A3\u30923\u629E\u304B\u3089\u5F53\u3066\u308B\uFF01\uFF086\u3082\u3093\uFF09"
      ],
      basePoints: 20,
      materialId: "sea-pearl",
      hasTimeBonus: false
    }
  ];
  function getGamesByLand(landId) {
    return GAMES.filter((g) => g.landId === landId);
  }
  function getGameById(id) {
    return GAMES.find((g) => g.id === id);
  }

  // src/data/badges.ts
  var BOSS_IDS = new Set(NAVIANS.filter((n) => n.stage === "boss").map((n) => n.id));
  function countDiscoveredBosses(s) {
    return Object.entries(s.navians).filter(([id, n]) => n.discovered && BOSS_IDS.has(id)).length;
  }
  var BADGES = [
    {
      id: "first-play",
      name: "\u306F\u3058\u3081\u306E\u4E00\u6B69",
      icon: "\u{1F31F}",
      description: "\u306F\u3058\u3081\u3066\u30DF\u30CB\u30B2\u30FC\u30E0\u3092\u904A\u3093\u3060\uFF01",
      hint: "\u3069\u308C\u304B1\u3064\u306E\u30DF\u30CB\u30B2\u30FC\u30E0\u3092\u3055\u3044\u3054\u307E\u3067\u904A\u3093\u3067\u307F\u3088\u3046\uFF01",
      check: (s) => s.totalPlays >= 1
    },
    {
      id: "explorer-3",
      name: "\u30D1\u30FC\u30AF\u63A2\u691C\u5BB6",
      icon: "\u{1F9ED}",
      description: "3\u7A2E\u985E\u4EE5\u4E0A\u306E\u30DF\u30CB\u30B2\u30FC\u30E0\u3092\u904A\u3093\u3060\uFF01",
      hint: "\u3044\u308D\u3044\u308D\u306A\u30DF\u30CB\u30B2\u30FC\u30E0\u30923\u7A2E\u985E\u4EE5\u4E0A\u3048\u3089\u3093\u3067\u904A\u3093\u3067\u307F\u3088\u3046\uFF01",
      check: (s) => Object.keys(s.records).length >= 3
    },
    {
      id: "explorer-all",
      name: "6\u30E9\u30F3\u30C9\u5236\u8987",
      icon: "\u{1F451}",
      description: "6\u3064\u3059\u3079\u3066\u306E\u30E9\u30F3\u30C9\u306E\u30B2\u30FC\u30E0\u3092\u904A\u3093\u3060\uFF01",
      hint: "6\u3064\u306E\u30E9\u30F3\u30C9\uFF08\u68EE\u30FB\u907A\u8DE1\u30FB\u5DE5\u623F\u30FB\u5CF6\u30FB\u30B5\u30FC\u30AB\u30B9\u30FB\u6D77\uFF09\u3067\u305D\u308C\u305E\u308C1\u56DE\u4EE5\u4E0A\u904A\u307C\u3046\uFF01",
      check: (s) => {
        const landsPlayed = new Set(
          Object.keys(s.records).map((gid) => GAMES.find((g) => g.id === gid)?.landId).filter(Boolean)
        );
        return landsPlayed.size >= 6;
      }
    },
    {
      id: "game-master-10",
      name: "\u30DF\u30CB\u30B2\u30FC\u30E0\u540D\u4EBA",
      icon: "\u{1F3AE}",
      description: "10\u7A2E\u985E\u4EE5\u4E0A\u306E\u30DF\u30CB\u30B2\u30FC\u30E0\u3092\u904A\u3093\u3060\uFF01",
      hint: "\u305C\u3093\u3076\u306710\u7A2E\u985E\u4EE5\u4E0A\u306E\u30DF\u30CB\u30B2\u30FC\u30E0\u306B\u6311\u6226\u3057\u3066\u307F\u3088\u3046\uFF01",
      check: (s) => Object.keys(s.records).length >= 10
    },
    {
      id: "all-games-clear",
      name: "\u30DF\u30CB\u30B2\u30FC\u30E0\u5168\u5236\u8987",
      icon: "\u{1F3C6}",
      description: `\u5168${GAMES.length}\u7A2E\u985E\u306E\u30DF\u30CB\u30B2\u30FC\u30E0\u3092\u904A\u3093\u3067\u30B3\u30F3\u30D7\u30EA\u30FC\u30C8\uFF01`,
      hint: `\u5168${GAMES.length}\u7A2E\u985E\u306E\u30DF\u30CB\u30B2\u30FC\u30E0\u3092\u3059\u3079\u30661\u56DE\u4EE5\u4E0A\u904A\u3093\u3067\u307F\u3088\u3046\uFF01`,
      check: (s) => GAMES.every((g) => (s.records[g.id]?.playCount ?? 0) > 0)
    },
    {
      id: "lv5-challenger",
      name: "\u9054\u4EBA\u30C1\u30E3\u30EC\u30F3\u30B8\u30E3\u30FC",
      icon: "\u{1F525}",
      description: "\u3069\u308C\u304B1\u3064\u306E\u30DF\u30CB\u30B2\u30FC\u30E0\u3067 Lv.5 \u3092\u30AF\u30EA\u30A2\u3057\u305F\uFF01",
      hint: "\u597D\u304D\u306A\u30DF\u30CB\u30B2\u30FC\u30E0\u3067\u96E3\u6613\u5EA6\u300CLv.5\u300D\u3092\u30AF\u30EA\u30A2\u3057\u3066\u307F\u3088\u3046\uFF01",
      check: (s) => Object.values(s.records).some((r) => r.bestLevel >= 5)
    },
    {
      id: "play-count-20",
      name: "\u3042\u305D\u3073\u306E\u9054\u4EBA",
      icon: "\u{1F3AA}",
      description: "\u30DF\u30CB\u30B2\u30FC\u30E0\u3092\u5408\u8A0820\u56DE\u4EE5\u4E0A\u3042\u305D\u3093\u3060\uFF01",
      hint: "\u304A\u6C17\u306B\u5165\u308A\u306E\u30DF\u30CB\u30B2\u30FC\u30E0\u3092\u5408\u8A0820\u56DE\u3042\u305D\u3093\u3067\u307F\u3088\u3046\uFF01",
      check: (s) => s.totalPlays >= 20
    },
    {
      id: "navian-friend-3",
      name: "\u30CA\u30D3\u30A2\u30F3\u3068\u53CB\u3060\u3061",
      icon: "\u{1F43E}",
      description: "\u30CA\u30D3\u30A2\u30F3\u30923\u7A2E\u985E\u4EE5\u4E0A\u767A\u898B\u3057\u305F\uFF01",
      hint: "\u30DF\u30CB\u30B2\u30FC\u30E0\u3092\u904A\u3093\u3060\u308A\u30D1\u30FC\u30AF\u3092\u30BF\u30C3\u30D7\u3057\u305F\u308A\u3057\u3066\u3001\u30CA\u30D3\u30A2\u30F3\u30923\u7A2E\u985E\u898B\u3064\u3051\u3088\u3046\uFF01",
      check: (s) => Object.values(s.navians).filter((n) => n.discovered).length >= 3
    },
    {
      id: "navian-friend-8",
      name: "\u30CA\u30D3\u30A2\u30F3\u535A\u58EB",
      icon: "\u{1F4D6}",
      description: "\u30CA\u30D3\u30A2\u30F3\u30928\u7A2E\u985E\u4EE5\u4E0A\u767A\u898B\u3057\u305F\uFF01",
      hint: "\u3044\u308D\u3093\u306A\u30E9\u30F3\u30C9\u3067\u30DF\u30CB\u30B2\u30FC\u30E0\u3092\u904A\u3093\u3067\u30018\u7A2E\u985E\u306E\u30CA\u30D3\u30A2\u30F3\u306B\u51FA\u4F1A\u304A\u3046\uFF01",
      check: (s) => Object.values(s.navians).filter((n) => n.discovered).length >= 8
    },
    {
      id: "builder-first",
      name: "\u306F\u3058\u3081\u3066\u306E\u5EFA\u8A2D",
      icon: "\u{1F528}",
      description: "\u65B0\u3057\u3044\u65BD\u8A2D\u3092\u5EFA\u8A2D\u307E\u305F\u306F\u30EC\u30D9\u30EB\u30A2\u30C3\u30D7\u3057\u305F\uFF01",
      hint: "\u300C\u{1F3D7}\uFE0F \u5EFA\u8A2D\u30FB\u767A\u5C55\u300D\u304B\u3089\u30D1\u30FC\u30AF\u306E\u65BD\u8A2D\u3092\u5EFA\u3066\u305F\u308A\u30EC\u30D9\u30EB\u30A2\u30C3\u30D7\u3057\u3066\u307F\u3088\u3046\uFF01",
      check: (s) => Object.values(s.buildings).reduce((a, b) => a + b, 0) >= 3
    },
    {
      id: "builder-master",
      name: "\u30D1\u30FC\u30AF\u306E\u540D\u5EFA\u7BC9\u5BB6",
      icon: "\u{1F3F0}",
      description: "5\u3064\u4EE5\u4E0A\u306E\u65BD\u8A2D\u3092\u30D1\u30FC\u30AF\u306B\u305D\u308D\u3048\u305F\uFF01",
      hint: "\u30DD\u30A4\u30F3\u30C8\u3068\u7D20\u6750\u3092\u3042\u3064\u3081\u3066\u3001\u30D1\u30FC\u30AF\u306B5\u3064\u4EE5\u4E0A\u306E\u65BD\u8A2D\u3092\u5EFA\u3066\u3088\u3046\uFF01",
      check: (s) => Object.values(s.buildings).filter((lv) => lv >= 1).length >= 5
    },
    {
      id: "navian-friend-30",
      name: "\u30CA\u30D3\u30A2\u30F3\u5927\u597D\u304D",
      icon: "\u{1F496}",
      description: "\u30CA\u30D3\u30A2\u30F3\u309230\u7A2E\u985E\u4EE5\u4E0A\u767A\u898B\u3057\u305F\uFF01",
      hint: "\u3044\u308D\u3093\u306A\u30E9\u30F3\u30C9\u3067\u904A\u3093\u3067\u300130\u7A2E\u985E\u306E\u30CA\u30D3\u30A2\u30F3\u306B\u51FA\u4F1A\u304A\u3046\uFF01",
      check: (s) => Object.values(s.navians).filter((n) => n.discovered).length >= 30
    },
    {
      id: "navian-friend-100",
      name: "\u30CA\u30D3\u30A2\u30F3\u30DE\u30B9\u30BF\u30FC",
      icon: "\u{1F31F}",
      description: "\u30CA\u30D3\u30A2\u30F3\u3092100\u7A2E\u985E\u4EE5\u4E0A\u767A\u898B\u3057\u305F\uFF01",
      hint: "\u3057\u3093\u304B\u3057\u305F\u59FF\u306E\u30CA\u30D3\u30A2\u30F3\u306B\u3082\u51FA\u4F1A\u3063\u3066\u3001100\u7A2E\u985E\u3092\u3081\u3056\u305D\u3046\uFF01",
      check: (s) => Object.values(s.navians).filter((n) => n.discovered).length >= 100
    },
    {
      id: "navian-friend-200",
      name: "\u30CA\u30D3\u30A2\u30F3\u5927\u535A\u58EB",
      icon: "\u{1F393}",
      description: "\u30CA\u30D3\u30A2\u30F3\u3092200\u7A2E\u985E\u4EE5\u4E0A\u767A\u898B\u3057\u305F\uFF01",
      hint: "\u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B\u306E\u30CA\u30D3\u30A2\u30F3\u306B\u3082\u51FA\u4F1A\u3063\u3066\u3001200\u7A2E\u985E\u3092\u3081\u3056\u305D\u3046\uFF01",
      check: (s) => Object.values(s.navians).filter((n) => n.discovered).length >= 200
    },
    {
      id: "navian-friend-all",
      name: "\u30CA\u30D3\u30A2\u30F3\u5168\u54E1\u96C6\u5408",
      icon: "\u{1F3C6}",
      description: "\u5168336\u7A2E\u985E\u306E\u30CA\u30D3\u30A2\u30F3\u3068\u51FA\u4F1A\u3063\u305F\uFF01",
      hint: "\u30DC\u30B9\u3082\u3075\u304F\u3081\u3066\u3001\u5168336\u7A2E\u985E\u306E\u30CA\u30D3\u30A2\u30F3\u3068\u51FA\u4F1A\u304A\u3046\uFF01",
      check: (s) => Object.values(s.navians).filter((n) => n.discovered).length >= 336
    },
    {
      id: "boss-friend-1",
      name: "\u306F\u3058\u3081\u3066\u306E\u30DC\u30B9",
      icon: "\u{1F451}",
      description: "\u30DC\u30B9\u3061\u3087\u3046\u305B\u3093\u3067\u52DD\u3063\u3066\u3001\u30DC\u30B9\u304C\u306A\u304B\u307E\u306B\u306A\u3063\u305F\uFF01",
      hint: "\u30E9\u30F3\u30C9\u306E\u300C\u30DC\u30B9\u3061\u3087\u3046\u305B\u3093\u300D\u3067\u52DD\u8CA0\u306B\u52DD\u3063\u3066\u307F\u3088\u3046\uFF01",
      check: (s) => countDiscoveredBosses(s) >= 1
    },
    {
      id: "boss-friend-10",
      name: "\u30DC\u30B9\u30CF\u30F3\u30BF\u30FC",
      icon: "\u{1F451}",
      description: "\u30DC\u30B910\u4F53\u304C\u306A\u304B\u307E\u306B\u306A\u3063\u305F\uFF01",
      hint: "\u3044\u308D\u3093\u306A\u30E9\u30F3\u30C9\u306E\u30DC\u30B9\u3061\u3087\u3046\u305B\u3093\u306B\u52DD\u3063\u3066\u307F\u3088\u3046\uFF01",
      check: (s) => countDiscoveredBosses(s) >= 10
    },
    {
      id: "boss-friend-all",
      name: "\u30DC\u30B9\u5168\u54E1\u306A\u304B\u307E",
      icon: "\u{1F451}",
      description: "\u516851\u4F53\u306E\u30DC\u30B9\u304C\u306A\u304B\u307E\u306B\u306A\u3063\u305F\uFF01",
      hint: "\u516851\u4F53\u306E\u30DC\u30B9\u3061\u3087\u3046\u305B\u3093\u306B\u52DD\u3063\u3066\u307F\u3088\u3046\uFF01",
      check: (s) => countDiscoveredBosses(s) >= 51
    },
    {
      id: "starlight-keeper",
      name: "\u661F\u3042\u304B\u308A\u306E\u5B88\u308A\u4EBA",
      icon: "\u2728",
      description: "\u661F\u3042\u304B\u308A\u30D5\u30A7\u30B9\u30C6\u30A3\u30D0\u30EB\uFF08\u591C\uFF09\u3092\u89E3\u653E\u3057\u305F\uFF01",
      hint: "\u4E0A\u306E\u6642\u9593\u30DC\u30BF\u30F3\u3067\u300C\u{1F30C} \u591C\uFF08\u30D5\u30A7\u30B9\uFF09\u300D\u306B\u5207\u308A\u66FF\u3048\u3066\u307F\u3088\u3046\uFF01",
      check: (s) => s.nightUnlocked
    }
  ];

  // src/platform.ts
  var DB_NAME = "navian_game_park_db";
  var STORE_NAME = "park_state";
  var SETTINGS_KEY = "navian_park_settings_v1";
  var memoryStore = /* @__PURE__ */ new Map();
  function openIDB() {
    return new Promise((resolve) => {
      try {
        if (typeof indexedDB === "undefined") {
          resolve(null);
          return;
        }
        const req = indexedDB.open(DB_NAME, 1);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(STORE_NAME)) {
            db.createObjectStore(STORE_NAME);
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
  }
  async function idbGet(key) {
    const db = await openIDB();
    if (!db) return null;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, "readonly");
        const store = tx.objectStore(STORE_NAME);
        const req = store.get(key);
        req.onsuccess = () => {
          db.close();
          resolve(req.result ?? null);
        };
        req.onerror = () => {
          db.close();
          resolve(null);
        };
      } catch {
        db.close();
        resolve(null);
      }
    });
  }
  async function idbSet(key, value) {
    const db = await openIDB();
    if (!db) return false;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, "readwrite");
        const store = tx.objectStore(STORE_NAME);
        store.put(value, key);
        tx.oncomplete = () => {
          db.close();
          resolve(true);
        };
        tx.onerror = () => {
          db.close();
          resolve(false);
        };
      } catch {
        db.close();
        resolve(false);
      }
    });
  }
  async function storageGet(key, defaultValue) {
    const fromIdb = await idbGet(key);
    if (fromIdb !== null && fromIdb !== void 0) {
      return fromIdb;
    }
    if (memoryStore.has(key)) {
      return memoryStore.get(key);
    }
    return defaultValue;
  }
  async function storageSet(key, value) {
    memoryStore.set(key, value);
    await idbSet(key, value);
  }
  function saveLightSettings(settings) {
    try {
      window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    } catch {
    }
  }
  function loadLightSettings() {
    try {
      const raw = window.localStorage.getItem(SETTINGS_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }
  function registerAutoSave(getter) {
    void getter;
    return () => {
    };
  }

  // src/systems/save-manager.ts
  var SAVE_KEY = "navian_park_save_v1";
  var ABSORBED_GAME_MIGRATION = {
    "hide-and-seek": "navian-hunter",
    "treasure-hunter": "navian-hunter",
    "navian-room-memory": "navian-change",
    "navian-dark-explore": "navian-change",
    "order-memory": "hikari-navian",
    "navian-fork-decision": "navian-otsukai",
    "rune-pairs": "navian-otsukai",
    "odd-one-out": "next-pattern",
    "navian-bunrui": "navian-rule-change",
    "sort-puzzle": "navian-rule-change",
    "circus-rule-target": "navian-rule-change",
    "island-mirror": "navian-mirror",
    "spin-silhouette": "navian-mirror",
    "path-rotate": "navian-rescue",
    "red-blue-stop": "navian-stop",
    "color-shape-switch": "navian-stop",
    "treasure-location": "navian-shuffle-carnival"
  };
  function migrateAbsorbedGameRecords(data) {
    let changed = false;
    for (const [fromId, toId] of Object.entries(ABSORBED_GAME_MIGRATION)) {
      const from = data.records[fromId];
      if (!from || !Number.isFinite(from.playCount) || from.playCount <= 0) continue;
      const to = data.records[toId];
      if (!to) {
        data.records[toId] = {
          gameId: toId,
          playCount: from.playCount,
          bestScore: 0,
          bestLevel: 0,
          lastPlayedDate: typeof from.lastPlayedDate === "string" ? from.lastPlayedDate : "",
          clearedLevels: []
        };
        changed = true;
      } else if (from.playCount > (to.playCount ?? 0)) {
        to.playCount = from.playCount;
        changed = true;
      }
    }
    return changed;
  }
  function todayStr() {
    const d = /* @__PURE__ */ new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }
  function createDefaultSave() {
    const buildings = {};
    for (const b of BUILDINGS) {
      buildings[b.id] = b.starterLevel;
    }
    const navians = {};
    for (const n of NAVIANS) {
      navians[n.id] = {
        discovered: n.id === "purun-little-magic-slime",
        // Starter friend living at Monster Playhouse!
        encounters: n.id === "purun-little-magic-slime" ? 1 : 0,
        hearts: n.id === "purun-little-magic-slime" ? 1 : 0,
        firstMetDate: n.id === "purun-little-magic-slime" ? todayStr() : ""
      };
    }
    return {
      schemaVersion: 2,
      points: 35,
      glowingAcorns: 1,
      nightUnlocked: false,
      materials: {
        "forest-leaf": 1,
        "ruin-stone": 0,
        "workshop-gear": 0,
        "sky-feather": 0,
        "circus-star": 0,
        "sea-pearl": 0
      },
      buildings,
      navians,
      records: {},
      badges: [],
      badgeDates: {},
      totalPlays: 0,
      selectedNavicharId: "riku",
      parkTime: "day",
      muted: false,
      missionProgress: {
        date: todayStr(),
        playsToday: 0,
        claimed: false
      }
    };
  }
  var SaveManager = class {
    data = createDefaultSave();
    listeners = [];
    unsubAutoSave = null;
    getData() {
      return this.data;
    }
    onChange(fn) {
      this.listeners.push(fn);
      return () => {
        this.listeners = this.listeners.filter((l) => l !== fn);
      };
    }
    emit() {
      for (const fn of this.listeners) fn();
    }
    async hydrate() {
      const def = createDefaultSave();
      const raw = await storageGet(SAVE_KEY, null);
      const light = loadLightSettings();
      if (raw && typeof raw === "object") {
        const mergedBuildings = { ...def.buildings, ...raw.buildings || {} };
        const mergedNavians = { ...def.navians };
        if (raw.navians && typeof raw.navians === "object") {
          for (const k of Object.keys(mergedNavians)) {
            if (raw.navians[k]) {
              mergedNavians[k] = { ...mergedNavians[k], ...raw.navians[k] };
            }
          }
        }
        const mergedMaterials = { ...def.materials, ...raw.materials || {} };
        const mp = raw.missionProgress && raw.missionProgress.date === todayStr() ? raw.missionProgress : def.missionProgress;
        this.data = {
          ...def,
          ...raw,
          points: Number.isFinite(raw.points) ? Number(raw.points) : def.points,
          glowingAcorns: Number.isFinite(raw.glowingAcorns) ? Number(raw.glowingAcorns) : def.glowingAcorns,
          totalPlays: Number.isFinite(raw.totalPlays) ? Number(raw.totalPlays) : def.totalPlays,
          buildings: mergedBuildings,
          navians: mergedNavians,
          materials: mergedMaterials,
          records: raw.records && typeof raw.records === "object" ? raw.records : {},
          badges: Array.isArray(raw.badges) ? raw.badges : [],
          badgeDates: raw.badgeDates && typeof raw.badgeDates === "object" ? raw.badgeDates : {},
          missionProgress: mp
        };
      }
      if (light) {
        if (typeof light.muted === "boolean") this.data.muted = light.muted;
        if (typeof light.selectedNavicharId === "string") this.data.selectedNavicharId = light.selectedNavicharId;
      }
      let migrated = false;
      if (!raw || typeof raw.schemaVersion !== "number" || raw.schemaVersion < 2) {
        migrated = raw ? migrateAbsorbedGameRecords(this.data) : false;
        this.data.schemaVersion = 2;
      }
      const newlyUnlocked = this.checkBadges();
      if (migrated || newlyUnlocked.length > 0) {
        this.persist();
      }
      this.unsubAutoSave = registerAutoSave(() => ({ [SAVE_KEY]: this.data }));
      this.emit();
      return this.data;
    }
    async persist() {
      saveLightSettings({
        muted: this.data.muted,
        selectedNavicharId: this.data.selectedNavicharId
      });
      await storageSet(SAVE_KEY, this.data);
    }
    setMuted(muted) {
      this.data.muted = muted;
      this.persist();
      this.emit();
    }
    setSelectedNavichar(id) {
      this.data.selectedNavicharId = id;
      this.persist();
      this.emit();
    }
    setParkTime(time) {
      if (time === "night" && !this.data.nightUnlocked) {
        this.data.nightUnlocked = true;
      }
      this.data.parkTime = time;
      this.checkBadges();
      this.persist();
      this.emit();
      return true;
    }
    unlockEvolutionStages(chainId) {
      const base = NAVIANS.find((n) => n.chainId === chainId && n.stage === "base");
      if (!base) return [];
      const baseEntry = this.data.navians[base.id];
      if (!baseEntry) return [];
      const evolved = NAVIANS.find((n) => n.chainId === chainId && n.stage === "evolved");
      const final = NAVIANS.find((n) => n.chainId === chainId && n.stage === "lastevo");
      const unlocked = [];
      if (baseEntry.hearts >= 5 && evolved) {
        const entry = this.data.navians[evolved.id];
        if (entry && !entry.discovered) {
          entry.discovered = true;
          entry.firstMetDate = todayStr();
          entry.encounters = Math.max(1, entry.encounters);
          unlocked.push(evolved.id);
        }
      }
      if (baseEntry.hearts >= 12 && evolved && final) {
        const evolvedEntry = this.data.navians[evolved.id];
        const finalEntry = this.data.navians[final.id];
        if (evolvedEntry?.discovered && finalEntry && !finalEntry.discovered) {
          finalEntry.discovered = true;
          finalEntry.firstMetDate = todayStr();
          finalEntry.encounters = Math.max(1, finalEntry.encounters);
          unlocked.push(final.id);
        }
      }
      return unlocked;
    }
    petNavian(navianId) {
      const entry = this.data.navians[navianId];
      if (!entry) return { hearts: 0, newlyEvolvedNavianIds: [] };
      if (!entry.discovered) {
        entry.discovered = true;
        entry.firstMetDate = todayStr();
        entry.encounters = Math.max(1, entry.encounters);
      }
      entry.hearts = Math.min(99, entry.hearts + 1);
      const navian = getNavianById(navianId);
      const newlyEvolvedNavianIds = navian?.stage === "base" ? this.unlockEvolutionStages(navian.chainId) : [];
      this.checkBadges();
      this.persist();
      this.emit();
      return { hearts: entry.hearts, newlyEvolvedNavianIds };
    }
    canBuild(buildingId) {
      const def = getBuildingById(buildingId);
      if (!def) return { ok: false, reason: "\u307F\u3064\u304B\u308A\u307E\u305B\u3093", nextLevel: 0, ptsCost: 0, matCost: 0 };
      const cur = this.data.buildings[buildingId] ?? 0;
      if (cur >= def.maxLevel) {
        return { ok: false, reason: "\u3055\u3044\u3060\u3044\u30EC\u30D9\u30EB\uFF01", nextLevel: cur, ptsCost: 0, matCost: 0 };
      }
      const ptsCost = def.costPoints[cur] ?? 0;
      const matCost = def.costMaterial[cur] ?? 0;
      if (this.data.points < ptsCost) {
        return { ok: false, reason: `\u30DD\u30A4\u30F3\u30C8\u304C\u8DB3\u308A\u306A\u3044\u3088\uFF08\u3042\u3068 ${ptsCost - this.data.points}\uFF09`, nextLevel: cur + 1, ptsCost, matCost };
      }
      if (def.materialId && matCost > 0) {
        const have = this.data.materials[def.materialId] ?? 0;
        if (have < matCost) {
          return { ok: false, reason: `\u30E9\u30F3\u30C9\u7D20\u6750\u304C\u8DB3\u308A\u306A\u3044\u3088\uFF08\u3042\u3068 ${matCost - have}\uFF09`, nextLevel: cur + 1, ptsCost, matCost };
        }
      }
      return { ok: true, nextLevel: cur + 1, ptsCost, matCost };
    }
    buildOrUpgrade(buildingId) {
      const check = this.canBuild(buildingId);
      if (!check.ok) return { ok: false, newLevel: this.data.buildings[buildingId] ?? 0, newBadges: [] };
      const def = getBuildingById(buildingId);
      this.data.points -= check.ptsCost;
      if (def.materialId && check.matCost > 0) {
        this.data.materials[def.materialId] = Math.max(0, (this.data.materials[def.materialId] ?? 0) - check.matCost);
      }
      this.data.buildings[buildingId] = check.nextLevel;
      const newBadges = this.checkBadges();
      this.persist();
      this.emit();
      return { ok: true, newLevel: check.nextLevel, newBadges };
    }
    claimDailyMission() {
      const mp = this.data.missionProgress;
      if (mp.date !== todayStr()) {
        mp.date = todayStr();
        mp.playsToday = 0;
        mp.claimed = false;
      }
      if (mp.playsToday >= 2 && !mp.claimed) {
        mp.claimed = true;
        this.data.points += 30;
        this.data.glowingAcorns += 2;
        this.persist();
        this.emit();
        return { ok: true, bonusPoints: 30, bonusAcorns: 2 };
      }
      return { ok: false, bonusPoints: 0, bonusAcorns: 0 };
    }
    recordGameResult(gameId, level, practice, score, maxScore) {
      const game = getGameById(gameId);
      const accuracy = maxScore > 0 ? Math.min(1, Math.max(0, score / maxScore)) : 1;
      const levelMult = 1 + (level - 1) * 0.25;
      const pointsEarned = practice ? Math.max(5, Math.round(game.basePoints * 0.4)) : Math.max(10, Math.round(game.basePoints * levelMult * (0.55 + 0.45 * accuracy)));
      const materialEarned = practice ? 1 : accuracy >= 0.7 ? 2 : 1;
      const acornsEarned = practice ? 0 : accuracy >= 0.8 ? 2 : 1;
      this.data.points += pointsEarned;
      this.data.materials[game.materialId] = (this.data.materials[game.materialId] ?? 0) + materialEarned;
      this.data.glowingAcorns += acornsEarned;
      this.data.totalPlays += 1;
      if (this.data.missionProgress.date !== todayStr()) {
        this.data.missionProgress = { date: todayStr(), playsToday: 1, claimed: false };
      } else {
        this.data.missionProgress.playsToday += 1;
      }
      const prev = this.data.records[gameId];
      const stars = accuracy >= 0.85 ? 3 : accuracy >= 0.55 ? 2 : 1;
      const isNewBest = !practice && (!prev || score > prev.bestScore || level > prev.bestLevel);
      const prevCleared = Array.isArray(prev?.clearedLevels) ? prev.clearedLevels : [];
      const nextCleared = !practice ? Array.from(/* @__PURE__ */ new Set([...prevCleared, level])).sort((a, b) => a - b) : prevCleared;
      this.data.records[gameId] = {
        gameId,
        playCount: (prev?.playCount ?? 0) + 1,
        bestScore: practice ? prev?.bestScore ?? 0 : Math.max(prev?.bestScore ?? 0, score),
        bestLevel: practice ? prev?.bestLevel ?? 0 : Math.max(prev?.bestLevel ?? 0, level),
        lastPlayedDate: todayStr(),
        bestStars: practice ? prev?.bestStars : Math.max(prev?.bestStars ?? 0, stars),
        bestAccuracy: practice ? prev?.bestAccuracy : Math.max(prev?.bestAccuracy ?? 0, accuracy),
        clearedLevels: nextCleared
      };
      const landNavians = getEncounterNaviansByLand(game.landId);
      const undiscovered = landNavians.filter((n) => !this.data.navians[n.id]?.discovered);
      const chosen = undiscovered.length > 0 ? undiscovered[Math.floor(Math.random() * undiscovered.length)] : landNavians[Math.floor(Math.random() * landNavians.length)];
      let isNewNavian = false;
      const newlyEvolvedNavianIds = [];
      if (chosen) {
        const entry = this.data.navians[chosen.id];
        if (!entry.discovered) {
          entry.discovered = true;
          entry.firstMetDate = todayStr();
          isNewNavian = true;
        }
        entry.encounters += 1;
        entry.hearts += 1;
        newlyEvolvedNavianIds.push(...this.unlockEvolutionStages(chosen.chainId));
      }
      const newBadges = this.checkBadges();
      this.persist();
      this.emit();
      return {
        gameId,
        level,
        practice,
        score,
        maxScore,
        accuracy,
        pointsEarned,
        materialId: game.materialId,
        materialEarned,
        acornsEarned,
        isNewBest,
        encounteredNavianId: chosen?.id ?? null,
        isNewNavian,
        newlyEvolvedNavianIds,
        newBadges
      };
    }
    /**
     * Boss challenge result: play the boss's designated mini-game.
     * Accuracy >= 0.6 befriends the boss. No penalty for falling short —
     * the child can retry any time. Rewards mirror a normal play plus a boss bonus.
     */
    recordBossResult(bossId, gameId, level, score, maxScore) {
      const game = getGameById(gameId);
      const boss = getNavianById(bossId);
      const accuracy = maxScore > 0 ? Math.min(1, Math.max(0, score / maxScore)) : 1;
      const bossCleared = accuracy >= 0.6;
      const levelMult = 1 + (level - 1) * 0.25;
      let pointsEarned = Math.max(10, Math.round(game.basePoints * levelMult * (0.55 + 0.45 * accuracy)));
      const materialEarned = accuracy >= 0.7 ? 2 : 1;
      let acornsEarned = accuracy >= 0.8 ? 2 : 1;
      if (bossCleared) {
        pointsEarned += 40;
        acornsEarned += 1;
      }
      this.data.points += pointsEarned;
      this.data.materials[game.materialId] = (this.data.materials[game.materialId] ?? 0) + materialEarned;
      this.data.glowingAcorns += acornsEarned;
      this.data.totalPlays += 1;
      if (this.data.missionProgress.date !== todayStr()) {
        this.data.missionProgress = { date: todayStr(), playsToday: 1, claimed: false };
      } else {
        this.data.missionProgress.playsToday += 1;
      }
      const prev = this.data.records[gameId];
      const stars = accuracy >= 0.85 ? 3 : accuracy >= 0.55 ? 2 : 1;
      const isNewBest = !prev || score > prev.bestScore || level > prev.bestLevel;
      const prevCleared = Array.isArray(prev?.clearedLevels) ? prev.clearedLevels : [];
      const nextCleared = Array.from(/* @__PURE__ */ new Set([...prevCleared, level])).sort((a, b) => a - b);
      this.data.records[gameId] = {
        gameId,
        playCount: (prev?.playCount ?? 0) + 1,
        bestScore: Math.max(prev?.bestScore ?? 0, score),
        bestLevel: Math.max(prev?.bestLevel ?? 0, level),
        lastPlayedDate: todayStr(),
        bestStars: Math.max(prev?.bestStars ?? 0, stars),
        bestAccuracy: Math.max(prev?.bestAccuracy ?? 0, accuracy),
        clearedLevels: nextCleared
      };
      let isNewNavian = false;
      if (boss) {
        const entry = this.data.navians[boss.id];
        if (entry) {
          entry.encounters += 1;
          if (bossCleared) {
            if (!entry.discovered) {
              entry.discovered = true;
              entry.firstMetDate = todayStr();
              isNewNavian = true;
            }
            entry.hearts += 3;
          } else {
            entry.hearts += 1;
          }
        }
      }
      const newBadges = this.checkBadges();
      this.persist();
      this.emit();
      return {
        gameId,
        level,
        practice: false,
        score,
        maxScore,
        accuracy,
        pointsEarned,
        materialId: game.materialId,
        materialEarned,
        acornsEarned,
        isNewBest,
        encounteredNavianId: boss?.id ?? null,
        isNewNavian,
        newBadges,
        bossId: boss?.id ?? null,
        bossCleared
      };
    }
    checkBadges() {
      const earned = [];
      if (!this.data.badgeDates) {
        this.data.badgeDates = {};
      }
      const today = todayStr();
      for (const b of BADGES) {
        if (!this.data.badges.includes(b.id) && b.check(this.data)) {
          this.data.badges.push(b.id);
          if (!this.data.badgeDates[b.id]) {
            this.data.badgeDates[b.id] = today;
          }
          earned.push(b.id);
        }
      }
      return earned;
    }
    getDiscoveredCount() {
      return NAVIANS.filter((n) => n.stage === "base" && this.data.navians[n.id]?.discovered).length;
    }
    getBaseNavianCount() {
      return NAVIANS.filter((n) => n.stage === "base").length;
    }
    getEvolvedNavianCount() {
      return NAVIANS.filter((n) => (n.stage === "evolved" || n.stage === "lastevo") && this.data.navians[n.id]?.discovered).length;
    }
    getBossDiscoveredCount() {
      return NAVIANS.filter((n) => n.stage === "boss" && this.data.navians[n.id]?.discovered).length;
    }
    getBuiltCount() {
      return Object.values(this.data.buildings).filter((lv) => lv >= 1).length;
    }
    destroy() {
      if (this.unsubAutoSave) this.unsubAutoSave();
    }
  };

  // src/data/characters.ts
  var NAVICHARS = [
    {
      id: "riku",
      name: "\u30EA\u30AF",
      role: "\u5FCD\u8005\u306E\u6848\u5185\u5F79",
      uiIcon: "assets/ui/guide_riku.webp",
      color: "#3a8f5f",
      greetings: [
        "\u3084\u3042\uFF01\u4ECA\u65E5\u306F\u3069\u306E\u30E9\u30F3\u30C9\u3078\u63A2\u691C\u306B\u884C\u3053\u3046\u304B\uFF1F",
        "\u30DE\u30C3\u30D7\u306E\u597D\u304D\u306A\u30E9\u30F3\u30C9\u3092\u30BF\u30C3\u30D7\u3057\u3066\u306D\uFF01",
        "\u30CA\u30D3\u30A2\u30F3\u3092\u898B\u3064\u3051\u305F\u3089\u30BF\u30C3\u30D7\u3057\u3066\u307F\u3066\uFF01\u3088\u308D\u3053\u3076\u3088\uFF01"
      ],
      encouragements: [
        "\u3059\u3054\u3044\u89B3\u5BDF\u529B\u3060\u306D\uFF01\u305D\u306E\u8ABF\u5B50\uFF01",
        "\u30CA\u30A4\u30B9\u30C1\u30E3\u30EC\u30F3\u30B8\uFF01\u307E\u305F\u904A\u307C\u3046\u306D\uFF01"
      ]
    },
    {
      id: "sora",
      name: "\u30BD\u30E9",
      role: "\u5263\u58EB\u306E\u5FDC\u63F4\u5F79",
      uiIcon: "assets/ui/guide_sora.webp",
      color: "#4a7fc9",
      greetings: [
        "\u308F\u304F\u308F\u304F\u3059\u308B\u306D\uFF01\u597D\u304D\u306A\u30B2\u30FC\u30E0\u304B\u3089\u3069\u3093\u3069\u3093\u904A\u3093\u3058\u3083\u304A\u3046\uFF01",
        "\u4ECA\u65E5\u306E\u30DF\u30C3\u30B7\u30E7\u30F3\u3092\u30AF\u30EA\u30A2\u3059\u308B\u3068\u30DC\u30FC\u30CA\u30B9\u304C\u3082\u3089\u3048\u308B\u3088\uFF01",
        "\u308C\u3093\u3057\u3085\u3046\u30E2\u30FC\u30C9\u3082\u3042\u308B\u304B\u3089\u5B89\u5FC3\u3057\u3066\u306D\uFF01"
      ],
      encouragements: [
        "\u3084\u3063\u305F\u30FC\uFF01\u30AD\u30E9\u30AD\u30E9\u5927\u6210\u529F\u3060\u306D\uFF01",
        "\u3059\u3063\u3054\u304F\u697D\u3057\u3044\u6642\u9593\u3060\u3063\u305F\u306D\uFF01"
      ]
    },
    {
      id: "kai",
      name: "\u30AB\u30A4",
      role: "\u9B54\u6CD5\u4F7F\u3044\u306E\u6848\u5185\u5F79",
      uiIcon: "assets/ui/guide_kai.webp",
      color: "#7a5fc0",
      greetings: [
        "\u304A\u3063\u3001\u3044\u3044\u76EE\u3092\u3057\u3066\u308B\u306D\uFF01\u4ECA\u65E5\u306F\u3069\u3093\u306A\u3072\u3089\u3081\u304D\u306B\u51FA\u4F1A\u3048\u308B\u304B\u306A\uFF1F",
        "\u3069\u306E\u30B2\u30FC\u30E0\u3082\u30EC\u30D9\u30EB1\u304B\u30895\u307E\u3067\u81EA\u7531\u306B\u3048\u3089\u3079\u308B\u3088\uFF01",
        "\u7D20\u6750\u304C\u96C6\u307E\u3063\u305F\u3089\u300C\u5EFA\u8A2D\u30FB\u767A\u5C55\u300D\u3092\u306E\u305E\u3044\u3066\u307F\u3088\u3046\uFF01"
      ],
      encouragements: [
        "\u5927\u9B54\u6CD5\u30EC\u30D9\u30EB\u306E\u3072\u3089\u3081\u304D\u3060\uFF01",
        "\u3058\u3063\u304F\u308A\u8003\u3048\u306C\u3044\u305F\u306D\u3001\u304B\u3063\u3053\u3044\u3044\u305E\uFF01"
      ]
    },
    {
      id: "saku",
      name: "\u30B5\u30AF",
      role: "\u8056\u8077\u8005\u306E\u6848\u5185\u5F79",
      uiIcon: "assets/ui/guide_saku.webp",
      color: "#c9a227",
      greetings: [
        "\u3088\u3046\u3053\u305D\uFF01\u30D1\u30FC\u30AF\u306B\u3059\u3066\u304D\u306A\u5EFA\u7269\u3092\u3075\u3084\u3057\u3066\u3044\u3053\u3046\u306D\u3002",
        "\u30CA\u30D3\u30B3\u30A4\u30F3\u304C\u96C6\u307E\u3063\u305F\u3089\u300C\u661F\u3042\u304B\u308A\u306E\u591C\u300D\u3082\u898B\u3066\u307F\u3066\uFF01",
        "\u30E2\u30F3\u30B9\u30BF\u30FC\u306E\u304A\u3046\u3061\u3067\u30CA\u30D3\u30A2\u30F3\u305F\u3061\u304C\u4F11\u3093\u3067\u3044\u308B\u3088\u3002"
      ],
      encouragements: [
        "\u3068\u3063\u3066\u3082\u4E0A\u624B\uFF01\u30D1\u30FC\u30AF\u304C\u3082\u3063\u3068\u660E\u308B\u304F\u306A\u3063\u305F\u3088\uFF01",
        "\u3084\u3055\u3057\u3044\u6C17\u6301\u3061\u3067\u53D6\u308A\u7D44\u3081\u305F\u306D\u3002\u3048\u3089\u3044\u3088\uFF01"
      ]
    },
    {
      id: "tsuki",
      name: "\u30C4\u30AD",
      role: "\u5F13\u4F7F\u3044\u306E\u6848\u5185\u5F79",
      uiIcon: "assets/ui/guide_tsuki.webp",
      color: "#5aa469",
      greetings: [
        "\u3053\u3093\u306B\u3061\u306F\u3002\u65B0\u3057\u3044\u30CA\u30D3\u30A2\u30F3\u306B\u51FA\u4F1A\u3063\u305F\u3089\u56F3\u9451\u306B\u767B\u9332\u3055\u308C\u308B\u3088\u3002",
        "\u3042\u305D\u3093\u3060\u8A18\u9332\u306F\u300C\u56F3\u9451\u30FB\u8A18\u9332\u300D\u3067\u3044\u3064\u3067\u3082\u3075\u308A\u8FD4\u308C\u308B\u3088\u3002",
        "\u6025\u304C\u306A\u304F\u3066\u5927\u4E08\u592B\u3002\u81EA\u5206\u306E\u30DA\u30FC\u30B9\u3067\u697D\u3057\u3082\u3046\u306D\u3002"
      ],
      encouragements: [
        "\u3059\u3070\u3089\u3057\u3044\u96C6\u4E2D\u529B\u3060\u3063\u305F\u306D\u3002\u56F3\u9451\u3082\u5145\u5B9F\u3057\u3066\u304D\u305F\u3088\u3002",
        "\u4E00\u6B69\u305A\u3064\u8A18\u9332\u304C\u3075\u3048\u3066\u3044\u308B\u306D\u3002\u3059\u3066\u304D\u3060\u3088\u3002"
      ]
    },
    {
      id: "nami",
      name: "\u30CA\u30DF",
      role: "\u5B88\u8B77\u9A0E\u58EB\u306E\u6848\u5185\u5F79",
      uiIcon: "assets/ui/guide_nami.webp",
      color: "#56707f",
      greetings: [
        "\u3059\u3066\u304D\u306A\u97F3\u304C\u304D\u3053\u3048\u308B\u3088\u3002\u304A\u3068\u3082\u306E\u6D77\u306B\u3082\u904A\u3073\u306B\u884C\u3063\u3066\u307F\u3066\u306D\u3002",
        "\u5915\u65B9\u3084\u591C\u306E\u30D1\u30FC\u30AF\u3082\u3068\u3063\u3066\u3082\u304D\u308C\u3044\u306A\u3093\u3060\u3088\u3002",
        "\u30CA\u30D3\u30A2\u30F3\u305F\u3061\u3068\u4EF2\u826F\u304F\u306A\u308B\u3068\u3001\u30D1\u30FC\u30AF\u304C\u3082\u3063\u3068\u597D\u304D\u306B\u306A\u308B\u3088\u3002"
      ],
      encouragements: [
        "\u7ACB\u6D3E\u306A\u6311\u6226\u3060\u3063\u305F\u306D\uFF01\u3046\u308C\u3057\u304F\u306A\u3063\u3061\u3083\u3063\u305F\uFF01",
        "\u5FC3\u304C\u307D\u304B\u307D\u304B\u3059\u308B\u30D7\u30EC\u30A4\u3060\u3063\u305F\u3088\uFF01"
      ]
    }
  ];
  function getNavicharById(id) {
    return NAVICHARS.find((c) => c.id === id) ?? NAVICHARS[0];
  }

  // src/games/minigame-runner.ts
  function getNaviansForMiniGame(landId) {
    return NAVIANS.filter((n) => n.landId === landId);
  }
  function renderNavianCheerChip(navian, line, id) {
    return `
    <div class="mg-navian-cheer"${id ? ` id="${id}"` : ""}>
      <img class="mg-navian-img" src="${navian.uiIcon}" alt="${navian.name}">
      <span class="mg-navian-emoji" aria-hidden="true">${navian.emoji}</span>
      <span class="mg-navian-line"><strong>${navian.name}\uFF1A</strong>${line}</span>
    </div>
  `;
  }
  function setCheerChip(chipEl, navian, line) {
    if (!chipEl) return;
    const img = chipEl.querySelector(".mg-navian-img");
    if (img) {
      img.src = navian.uiIcon;
      img.alt = navian.name;
    }
    const emoji = chipEl.querySelector(".mg-navian-emoji");
    if (emoji) emoji.textContent = navian.emoji;
    const lineEl = chipEl.querySelector(".mg-navian-line");
    if (lineEl) lineEl.innerHTML = `<strong>${navian.name}\uFF1A</strong>${line}`;
    chipEl.classList.remove("hop");
    void chipEl.offsetWidth;
    chipEl.classList.add("hop");
  }
  var SPARK_COLORS = ["#ffd447", "#ff87b2", "#59cc87", "#6cc0f5", "#b07cf5", "#ff9f43"];
  function spawnTapSparkle(anchorEl, label = "\u2728", kind = "ok") {
    const rect = anchorEl.getBoundingClientRect();
    const stage = anchorEl.closest(".play-stage") ?? document.body;
    const stageRect = stage.getBoundingClientRect();
    const cx = rect.left - stageRect.left + rect.width / 2;
    const cy = rect.top - stageRect.top + rect.height / 2;
    const combo = kind === "ok" ? audio.getCombo() : 0;
    const pop = document.createElement("div");
    let popCls = `mg-float-pop mg-float-${kind}`;
    if (kind === "ok" && combo >= 5) {
      popCls += " mg-float-super";
    } else if (kind === "ok" && combo >= 2) {
      popCls += " mg-float-combo";
    }
    pop.className = popCls;
    pop.textContent = kind === "ok" && combo >= 3 ? `${label} \u{1F525}${combo}\u30B3\u30F3\u30DC!` : label;
    pop.style.left = `${cx}px`;
    pop.style.top = `${Math.max(20, cy - 12)}px`;
    stage.appendChild(pop);
    window.setTimeout(() => pop.remove(), 820);
    if (kind === "miss") {
      const ripple = document.createElement("span");
      ripple.className = "mg-miss-ripple";
      ripple.style.left = `${cx}px`;
      ripple.style.top = `${cy}px`;
      stage.appendChild(ripple);
      window.setTimeout(() => ripple.remove(), 520);
      const fb = stage.querySelector(".mg-feedback");
      if (fb) {
        fb.classList.remove("mg-hint-pulse");
        void fb.offsetWidth;
        fb.classList.add("mg-hint-pulse");
      }
      return;
    }
    const dotCount = kind === "note" ? 6 : combo >= 5 ? 16 : combo >= 3 ? 12 : 8;
    for (let i = 0; i < dotCount; i++) {
      const dot = document.createElement("span");
      dot.className = "mg-spark-dot";
      const angle = Math.PI * 2 * i / dotCount + (Math.random() - 0.5) * 0.35;
      const dist = (combo >= 3 ? 34 : 26) + Math.random() * (combo >= 5 ? 38 : 26);
      dot.style.left = `${cx}px`;
      dot.style.top = `${cy}px`;
      dot.style.background = SPARK_COLORS[i % SPARK_COLORS.length];
      dot.style.setProperty("--tx", `${Math.round(Math.cos(angle) * dist)}px`);
      dot.style.setProperty("--ty", `${Math.round(Math.sin(angle) * dist)}px`);
      stage.appendChild(dot);
      window.setTimeout(() => dot.remove(), 600);
    }
    if (kind === "ok" && combo >= 3) {
      const ring = document.createElement("span");
      ring.className = combo >= 5 ? "mg-shockwave mg-shockwave-super" : "mg-shockwave";
      ring.style.left = `${cx}px`;
      ring.style.top = `${cy}px`;
      stage.appendChild(ring);
      window.setTimeout(() => ring.remove(), 600);
      const starIcons = combo >= 5 ? ["\u{1F31F}", "\u{1F496}", "\u2728", "\u{1F4AB}", "\u2B50", "\u{1F3B5}"] : ["\u2728", "\u2B50", "\u{1F496}", "\u{1F4AB}"];
      const starCount = combo >= 5 ? 6 : 4;
      for (let i = 0; i < starCount; i++) {
        const st = document.createElement("span");
        st.className = "mg-combo-star";
        st.textContent = starIcons[i % starIcons.length];
        const angle = Math.PI * 2 * i / starCount - Math.PI / 2;
        const dist = 42 + i % 2 * 18;
        st.style.left = `${cx}px`;
        st.style.top = `${cy}px`;
        st.style.setProperty("--tx", `${Math.round(Math.cos(angle) * dist)}px`);
        st.style.setProperty("--ty", `${Math.round(Math.sin(angle) * dist - 10)}px`);
        stage.appendChild(st);
        window.setTimeout(() => st.remove(), 760);
      }
    }
  }
  function spawnRoundBurst(container, emoji = "\u{1F31F}") {
    const stage = container.closest(".play-stage") ?? container;
    const icons = [emoji, "\u2728", "\u2B50", "\u{1F496}", "\u{1F4AB}", "\u{1F389}"];
    const total = 16;
    for (let i = 0; i < total; i++) {
      const sp = document.createElement("span");
      sp.className = "mg-round-burst";
      sp.textContent = icons[i % icons.length];
      const angle = Math.PI * 2 * i / total;
      const dist = 68 + Math.random() * 68;
      sp.style.setProperty("--tx", `${Math.round(Math.cos(angle) * dist)}px`);
      sp.style.setProperty("--ty", `${Math.round(Math.sin(angle) * dist)}px`);
      stage.appendChild(sp);
      window.setTimeout(() => sp.remove(), 860);
    }
  }
  function attachStageJuice(stageEl) {
    const onPointerDown = (e) => {
      const target = e.target;
      if (!target) return;
      const btn = target.closest(
        'button, [role="button"], .nv-card-btn, .kk-choice-btn, .shell-btn, .mg-card'
      );
      if (!btn || btn.hasAttribute("disabled")) return;
      btn.classList.remove("mg-tap-squish");
      void btn.offsetWidth;
      btn.classList.add("mg-tap-squish");
      window.setTimeout(() => btn.classList.remove("mg-tap-squish"), 320);
    };
    stageEl.addEventListener("pointerdown", onPointerDown, { passive: true });
    return () => {
      stageEl.removeEventListener("pointerdown", onPointerDown);
    };
  }
  function renderShapeSvg(shape, color, size = 56) {
    const stroke = "#4a321f";
    switch (shape) {
      case "circle":
        return `<svg width="${size}" height="${size}" viewBox="0 0 64 64"><circle cx="32" cy="32" r="23" fill="${color}" stroke="${stroke}" stroke-width="4"/><circle cx="24" cy="24" r="6" fill="rgba(255,255,255,0.45)"/></svg>`;
      case "star":
        return `<svg width="${size}" height="${size}" viewBox="0 0 64 64"><polygon points="32,6 39,23 58,24 43,36 48,55 32,44 16,55 21,36 6,24 25,23" fill="${color}" stroke="${stroke}" stroke-width="3.5" stroke-linejoin="round"/></svg>`;
      case "triangle":
        return `<svg width="${size}" height="${size}" viewBox="0 0 64 64"><polygon points="32,9 57,53 7,53" fill="${color}" stroke="${stroke}" stroke-width="4" stroke-linejoin="round"/></svg>`;
      case "square":
        return `<svg width="${size}" height="${size}" viewBox="0 0 64 64"><rect x="11" y="11" width="42" height="42" rx="8" fill="${color}" stroke="${stroke}" stroke-width="4"/><rect x="17" y="17" width="12" height="8" rx="4" fill="rgba(255,255,255,0.4)"/></svg>`;
      case "heart":
        return `<svg width="${size}" height="${size}" viewBox="0 0 64 64"><path d="M32 54 C14 42 8 31 8 21 C8 13 14 8 21 8 C26 8 30 11 32 15 C34 11 38 8 43 8 C50 8 56 13 56 21 C56 31 50 42 32 54 Z" fill="${color}" stroke="${stroke}" stroke-width="3.5" stroke-linejoin="round"/></svg>`;
      case "diamond":
        return `<svg width="${size}" height="${size}" viewBox="0 0 64 64"><polygon points="32,6 56,32 32,58 8,32" fill="${color}" stroke="${stroke}" stroke-width="3.5" stroke-linejoin="round"/><polygon points="32,14 44,32 32,46 20,32" fill="rgba(255,255,255,0.28)"/></svg>`;
      case "acorn":
        return `<svg width="${size}" height="${size}" viewBox="0 0 64 64"><path d="M16 28 C16 46 24 56 32 58 C40 56 48 46 48 28 Z" fill="${color}" stroke="${stroke}" stroke-width="3.5"/><path d="M12 28 C12 16 21 12 32 12 C43 12 52 16 52 28 Z" fill="#8f5b2b" stroke="${stroke}" stroke-width="3.5"/><path d="M32 12 L35 5" stroke="${stroke}" stroke-width="4" stroke-linecap="round"/></svg>`;
      case "mushroom":
        return `<svg width="${size}" height="${size}" viewBox="0 0 64 64"><rect x="23" y="32" width="18" height="22" rx="6" fill="#fff2d6" stroke="${stroke}" stroke-width="3.5"/><path d="M9 35 C9 16 19 9 32 9 C45 9 55 16 55 35 Z" fill="${color}" stroke="${stroke}" stroke-width="3.5"/><circle cx="23" cy="22" r="4.5" fill="#fff"/><circle cx="40" cy="19" r="3.5" fill="#fff"/><circle cx="44" cy="29" r="3" fill="#fff"/></svg>`;
      case "leaf":
        return `<svg width="${size}" height="${size}" viewBox="0 0 64 64"><path d="M12 50 C12 22 30 10 54 10 C54 34 42 52 14 52 Z" fill="${color}" stroke="${stroke}" stroke-width="3.5" stroke-linejoin="round"/><path d="M10 54 L42 22" stroke="${stroke}" stroke-width="3.5" stroke-linecap="round"/></svg>`;
      case "gem":
        return `<svg width="${size}" height="${size}" viewBox="0 0 64 64"><polygon points="20,11 44,11 56,26 32,55 8,26" fill="${color}" stroke="${stroke}" stroke-width="3.5" stroke-linejoin="round"/><polyline points="8,26 56,26" stroke="${stroke}" stroke-width="2.5"/><polyline points="20,11 24,26 32,55 40,26 44,11" fill="none" stroke="rgba(255,255,255,0.55)" stroke-width="2.5"/></svg>`;
      case "flower":
        return `<svg width="${size}" height="${size}" viewBox="0 0 64 64"><circle cx="32" cy="16" r="10" fill="${color}" stroke="${stroke}" stroke-width="3"/><circle cx="47" cy="27" r="10" fill="${color}" stroke="${stroke}" stroke-width="3"/><circle cx="41" cy="45" r="10" fill="${color}" stroke="${stroke}" stroke-width="3"/><circle cx="23" cy="45" r="10" fill="${color}" stroke="${stroke}" stroke-width="3"/><circle cx="17" cy="27" r="10" fill="${color}" stroke="${stroke}" stroke-width="3"/><circle cx="32" cy="32" r="9" fill="#ffe066" stroke="${stroke}" stroke-width="3"/></svg>`;
      case "key":
        return `<svg width="${size}" height="${size}" viewBox="0 0 64 64"><circle cx="22" cy="26" r="12" fill="${color}" stroke="${stroke}" stroke-width="3.5"/><circle cx="22" cy="26" r="4.5" fill="#fffaf0" stroke="${stroke}" stroke-width="2.5"/><path d="M32 32 L54 52 M44 42 L50 36 M49 47 L55 41" stroke="${stroke}" stroke-width="5" stroke-linecap="round"/><path d="M32 32 L54 52" stroke="${color}" stroke-width="2.5" stroke-linecap="round"/></svg>`;
    }
  }

  // src/games/hikari-navian.ts
  function shuffle(arr) {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }
  function startHikariNavian(container, level, practice, cb) {
    let destroyed = false;
    const timers = [];
    const configs = [
      { count: 4, seqLen: 3, stepMs: 820, reverse: false, rounds: 3 },
      { count: 4, seqLen: 4, stepMs: 760, reverse: false, rounds: 3 },
      { count: 6, seqLen: 4, stepMs: 720, reverse: false, rounds: 4 },
      { count: 9, seqLen: 5, stepMs: 620, reverse: false, rounds: 4 },
      { count: 12, seqLen: 5, stepMs: 640, reverse: true, rounds: 4 }
    ];
    const cfg = practice ? { count: 4, seqLen: 3, stepMs: 860, reverse: false, rounds: 2 } : configs[Math.min(4, Math.max(0, level - 1))];
    let round = 0;
    let score = 0;
    let mistakes = 0;
    const maxScore = cfg.rounds * 25;
    const schedule = (fn, ms) => {
      const id = window.setTimeout(() => {
        if (!destroyed) fn();
      }, ms);
      timers.push(id);
    };
    function startRound() {
      cb.onStatus(`\u3060\u3044 ${round + 1} \u3082\u3093 / ${cfg.rounds}`);
      const stageNavians = shuffle(NAVIANS).slice(0, cfg.count);
      const sequence = [];
      for (let i = 0; i < cfg.seqLen; i++) {
        let next = Math.floor(Math.random() * cfg.count);
        if (i > 0 && next === sequence[i - 1]) {
          next = (next + 1) % cfg.count;
        }
        sequence.push(next);
      }
      const expected = cfg.reverse ? [...sequence].reverse() : [...sequence];
      let stepIdx = 0;
      let isPlayingSeq = true;
      let locked = false;
      const cols = cfg.count <= 4 ? 2 : cfg.count <= 9 ? 3 : 4;
      container.innerHTML = `
      <div class="mg-prompt-banner">
        ${cfg.reverse ? "\u{1F504} <strong>\u304E\u3083\u304F\u9806\u30C1\u30E3\u30EC\u30F3\u30B8\uFF01</strong> \u5149\u3063\u305F\u30CA\u30D3\u30A2\u30F3\u3092\u300C\u3042\u3068\u304B\u3089\u524D\u3078\u300D\u306E\u9806\u756A\u3067\u30BF\u30C3\u30D7\u3057\u3088\u3046\uFF01" : "\u2728 \u5149\u3063\u3066\u3046\u305F\u3063\u305F\u30CA\u30D3\u30A2\u30F3\u3092 <strong>\u304A\u306A\u3058\u9806\u756A</strong> \u3067\u30BF\u30C3\u30D7\u3057\u3088\u3046\uFF01"}
      </div>
      <div class="hn-dots" id="hn-dots">
        ${sequence.map((_, i) => `<span class="hn-dot" data-dot="${i}">${i + 1}</span>`).join("")}
      </div>
      <div class="hn-grid" style="grid-template-columns: repeat(${cols}, 1fr);" id="hn-grid"></div>
      <div style="margin-top:8px;display:flex;gap:10px;justify-content:center;align-items:center;">
        <button type="button" class="btn btn-sky btn-sm" id="hn-replay">\u{1F501} \u3082\u3046\u3044\u3061\u3069\u898B\u308B</button>
      </div>
      <div class="mg-feedback" id="hn-fb">\u3088\u304F\u898B\u3066\u3001\u306A\u304D\u3054\u3048\u3082\u8074\u3044\u3066\u304A\u307C\u3048\u3066\u306D\u2026\u2728</div>
    `;
      const gridEl = container.querySelector("#hn-grid");
      const fbEl = container.querySelector("#hn-fb");
      const replayBtn = container.querySelector("#hn-replay");
      const dotEls = Array.from(container.querySelectorAll(".hn-dot"));
      const cardEls = stageNavians.map((nav, idx) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "hn-card";
        btn.innerHTML = `
        <div class="hn-glow-ring"></div>
        <img class="hn-tile-img" src="${nav.uiIcon}" alt="${nav.name}">
        <div class="hn-name">${nav.emoji} ${nav.name}</div>
      `;
        btn.addEventListener("click", () => {
          if (destroyed || isPlayingSeq || locked) return;
          const navian = stageNavians[idx];
          lightCard(idx, 360);
          audio.playNavianCry(navian.traits.soundType);
          if (idx === expected[stepIdx]) {
            dotEls[stepIdx]?.classList.add("done");
            stepIdx++;
            spawnTapSparkle(btn, `\u2728 ${stepIdx}`, "ok");
            if (stepIdx >= expected.length) {
              locked = true;
              score += Math.max(12, 25 - mistakes * 4);
              mistakes = 0;
              audio.playCorrect();
              cardEls.forEach((c) => c.classList.add("dance"));
              spawnRoundBurst(container, "\u2728");
              fbEl.textContent = cfg.reverse ? "\u3059\u3054\u3044\uFF01\u304E\u3083\u304F\u9806\u307E\u3067\u5B8C\u307A\u304D\uFF01\u307F\u3093\u306A\u5927\u559C\u3073\u3067\u8E0A\u3063\u3066\u308B\u3088\uFF01\u2728" : "\u30D1\u30FC\u30D5\u30A7\u30AF\u30C8\uFF01\u5149\u3063\u305F\u9806\u756A\u3092\u3070\u3063\u3061\u308A\u518D\u73FE\u3067\u304D\u305F\u3088\uFF01\u307F\u3093\u306A\u5927\u559C\u3073\uFF01\u2728";
              fbEl.style.color = "#2a8551";
              round++;
              schedule(() => round >= cfg.rounds ? cb.onComplete(score, maxScore) : startRound(), 950);
            } else {
              fbEl.textContent = `\u3044\u3044\u3061\u3087\u3046\u3057\uFF01\u3064\u304E\u306F ${stepIdx + 1} \u3070\u3093\u3081\u3060\u3088\u266A`;
              fbEl.style.color = "#2a8551";
            }
          } else {
            mistakes++;
            audio.playWrong();
            btn.classList.remove("wrong");
            void btn.offsetWidth;
            btn.classList.add("wrong");
            const rightNav = stageNavians[expected[stepIdx]];
            spawnTapSparkle(btn, "\u304A\u3057\u3044\u266A", "miss");
            fbEl.textContent = `\u{1F4A1} \u304A\u3057\u3044\uFF01${stepIdx + 1}\u3070\u3093\u3081\u306F\u300C${rightNav.traits.mainColor}\u300D\u306E ${rightNav.name} \u3060\u3088\u3002\u300C\u3082\u3046\u3044\u3061\u3069\u898B\u308B\u300D\u3082\u4F7F\u3048\u308B\u3088\uFF01`;
            fbEl.style.color = "#c24545";
          }
        });
        gridEl.appendChild(btn);
        return btn;
      });
      function lightCard(idx, ms) {
        const el = cardEls[idx];
        if (!el) return;
        el.classList.add("lit");
        schedule(() => el.classList.remove("lit"), ms);
      }
      function playSequence() {
        isPlayingSeq = true;
        replayBtn.disabled = true;
        fbEl.textContent = "\u30CA\u30D3\u30A2\u30F3\u305F\u3061\u304C\u9806\u756A\u306B\u5149\u308B\u3088\u2026 \u3088\u304F\u898B\u3066\u306D\uFF01\u2728";
        fbEl.style.color = "#7a5c44";
        sequence.forEach((navIdx, i) => {
          schedule(() => {
            lightCard(navIdx, Math.round(cfg.stepMs * 0.65));
            audio.playNavianCry(stageNavians[navIdx].traits.soundType);
          }, 420 + i * cfg.stepMs);
        });
        schedule(() => {
          isPlayingSeq = false;
          replayBtn.disabled = false;
          fbEl.textContent = cfg.reverse ? "\u3055\u3042\u3001\u3055\u3044\u3054\u306B\u5149\u3063\u305F\u5B50\u304B\u3089\u300C\u304E\u3083\u304F\u9806\u300D\u306B\u30BF\u30C3\u30D7\u3057\u3088\u3046\uFF01" : "\u3055\u3042\u3001\u304A\u306A\u3058\u9806\u756A\u3067\u30CA\u30D3\u30A2\u30F3\u3092\u30BF\u30C3\u30D7\u3057\u3088\u3046\uFF01";
          fbEl.style.color = "#2a7549";
        }, 460 + sequence.length * cfg.stepMs);
      }
      replayBtn.addEventListener("click", () => {
        if (destroyed || isPlayingSeq || locked) return;
        stepIdx = 0;
        dotEls.forEach((d) => d.classList.remove("done"));
        playSequence();
      });
      playSequence();
    }
    startRound();
    return {
      destroy() {
        destroyed = true;
        timers.forEach((id) => clearTimeout(id));
      }
    };
  }

  // src/games/navian-svg.ts
  function renderNavianSvg(traits, opts = {}) {
    const size = opts.size ?? 88;
    const pal = NAVIAN_COLOR_PALETTE[traits.mainColor];
    const stroke = "#473221";
    const sil = opts.silhouette ?? false;
    const fillMain = sil ? "#3c2e24" : pal.fill;
    const fillDark = sil ? "#2c2119" : pal.dark;
    const fillLight = sil ? "#4a3a2e" : pal.light;
    const fillBelly = sil ? "#3c2e24" : pal.belly;
    const hornHex = sil ? "#3c2e24" : HORN_COLOR_HEX[traits.hornColor ?? "\u304D\u3044\u308D"];
    const expr = opts.expression ?? traits.expression ?? "happy";
    let wingsSvg = "";
    if (traits.wings) {
      const wingFill = sil ? "#3c2e24" : "#fff7e8";
      const wingInner = sil ? "#3c2e24" : "#ffe3b3";
      wingsSvg = `
      <g class="nv-wings">
        <path d="M28 60 C8 46 6 62 14 70 C8 74 14 84 28 76 Z" fill="${wingFill}" stroke="${stroke}" stroke-width="3.2" stroke-linejoin="round"/>
        <path d="M26 64 C15 56 14 64 20 69" fill="none" stroke="${wingInner}" stroke-width="2.5" stroke-linecap="round"/>
        <path d="M92 60 C112 46 114 62 106 70 C112 74 106 84 92 76 Z" fill="${wingFill}" stroke="${stroke}" stroke-width="3.2" stroke-linejoin="round"/>
        <path d="M94 64 C105 56 106 64 100 69" fill="none" stroke="${wingInner}" stroke-width="2.5" stroke-linecap="round"/>
      </g>
    `;
    }
    let tailSvg = "";
    if (traits.tail === "\u3057\u307E\u6A21\u69D8") {
      tailSvg = `
      <g class="nv-tail">
        <path d="M84 84 C104 84 114 66 108 54 C103 45 94 52 97 61 C100 69 94 74 84 74 Z"
              fill="${fillMain}" stroke="${stroke}" stroke-width="3.2" stroke-linejoin="round"/>
        ${sil ? "" : `
          <path d="M91 74 L95 83" stroke="${stroke}" stroke-width="3.6" stroke-linecap="round"/>
          <path d="M99 69 L106 76" stroke="${stroke}" stroke-width="3.6" stroke-linecap="round"/>
          <path d="M100 59 L109 62" stroke="${stroke}" stroke-width="3.6" stroke-linecap="round"/>
        `}
      </g>
    `;
    } else if (traits.tail === "\u307E\u308B\u3044") {
      tailSvg = `
      <g class="nv-tail">
        <circle cx="98" cy="78" r="12" fill="${sil ? "#3c2e24" : "#fff6e3"}" stroke="${stroke}" stroke-width="3.2"/>
        ${sil ? "" : `<circle cx="95" cy="74" r="4" fill="#ffffff" opacity="0.7"/>`}
      </g>
    `;
    } else if (traits.tail === "\u9577\u3044") {
      tailSvg = `
      <g class="nv-tail">
        <path d="M84 82 C102 88 115 76 112 58 C110 46 102 40 97 44"
              fill="none" stroke="${stroke}" stroke-width="8.5" stroke-linecap="round"/>
        <path d="M84 82 C102 88 115 76 112 58 C110 46 102 40 97 44"
              fill="none" stroke="${fillMain}" stroke-width="4.2" stroke-linecap="round"/>
        <polygon points="97,44 106,36 108,46" fill="${fillLight}" stroke="${stroke}" stroke-width="2.5" stroke-linejoin="round"/>
      </g>
    `;
    }
    let earsSvg = "";
    if (traits.ears === "\u5927\u304D\u3044") {
      earsSvg = `
      <g class="nv-ears">
        <path d="M36 42 C22 14 38 6 48 34 Z" fill="${fillMain}" stroke="${stroke}" stroke-width="3.4" stroke-linejoin="round"/>
        ${sil ? "" : `<path d="M37 36 C30 20 38 16 44 33 Z" fill="${fillBelly}"/>`}
        <path d="M84 42 C98 14 82 6 72 34 Z" fill="${fillMain}" stroke="${stroke}" stroke-width="3.4" stroke-linejoin="round"/>
        ${sil ? "" : `<path d="M83 36 C90 20 82 16 76 33 Z" fill="${fillBelly}"/>`}
      </g>
    `;
    } else if (traits.ears === "\u5C0F\u3055\u3044") {
      earsSvg = `
      <g class="nv-ears">
        <circle cx="34" cy="40" r="9.5" fill="${fillMain}" stroke="${stroke}" stroke-width="3.2"/>
        ${sil ? "" : `<circle cx="34" cy="40" r="4.5" fill="${fillBelly}"/>`}
        <circle cx="86" cy="40" r="9.5" fill="${fillMain}" stroke="${stroke}" stroke-width="3.2"/>
        ${sil ? "" : `<circle cx="86" cy="40" r="4.5" fill="${fillBelly}"/>`}
      </g>
    `;
    }
    let bodySvg = "";
    if (traits.bodyShape === "\u4E38\u578B") {
      bodySvg = `
      <circle cx="60" cy="67" r="31" fill="${fillMain}" stroke="${stroke}" stroke-width="3.6"/>
      ${sil ? "" : `<ellipse cx="60" cy="77" rx="18" ry="13" fill="${fillBelly}" opacity="0.88"/>`}
      ${sil ? "" : `<ellipse cx="46" cy="49" rx="8" ry="4.5" transform="rotate(-24 46 49)" fill="${fillLight}" opacity="0.6"/>`}
    `;
    } else if (traits.bodyShape === "\u3068\u304C\u308A") {
      bodySvg = `
      <path d="M60 32 L78 46 L94 64 L85 92 L60 98 L35 92 L26 64 L42 46 Z"
            fill="${fillMain}" stroke="${stroke}" stroke-width="3.6" stroke-linejoin="round"/>
      ${sil ? "" : `<polygon points="60,59 75,77 60,91 45,77" fill="${fillBelly}" opacity="0.88"/>`}
      ${sil ? "" : `<path d="M46 46 L58 38 L52 50 Z" fill="${fillLight}" opacity="0.55"/>`}
    `;
    } else {
      bodySvg = `
      <path d="M60 37 C79 37 94 53 95 73 C96 91 81 99 60 99 C39 99 24 91 25 73 C26 53 41 37 60 37 Z"
            fill="${fillMain}" stroke="${stroke}" stroke-width="3.6"/>
      ${sil ? "" : `<ellipse cx="60" cy="79" rx="23" ry="14" fill="${fillBelly}" opacity="0.9"/>`}
      ${sil ? "" : `<ellipse cx="44" cy="52" rx="7.5" ry="4" transform="rotate(-28 44 52)" fill="${fillLight}" opacity="0.55"/>`}
    `;
    }
    const feetSvg = `
    <ellipse cx="46" cy="99" rx="9" ry="5.5" fill="${fillDark}" stroke="${stroke}" stroke-width="3"/>
    <ellipse cx="74" cy="99" rx="9" ry="5.5" fill="${fillDark}" stroke="${stroke}" stroke-width="3"/>
  `;
    let patternSvg = "";
    if (!sil) {
      if (traits.pattern === "spots") {
        patternSvg = `
        <circle cx="51" cy="78" r="3.5" fill="${fillDark}" opacity="0.45"/>
        <circle cx="67" cy="82" r="4" fill="${fillDark}" opacity="0.45"/>
        <circle cx="60" cy="72" r="2.8" fill="${fillDark}" opacity="0.38"/>
      `;
      } else if (traits.pattern === "stripes") {
        patternSvg = `
        <path d="M47 76 Q60 80 73 76" fill="none" stroke="${fillDark}" stroke-width="3" stroke-linecap="round" opacity="0.5"/>
        <path d="M49 83 Q60 87 71 83" fill="none" stroke="${fillDark}" stroke-width="3" stroke-linecap="round" opacity="0.5"/>
      `;
      } else if (traits.pattern === "star") {
        patternSvg = `
        <polygon points="60,71 62.4,76.4 68.4,76.8 63.8,80.6 65.2,86.4 60,83.2 54.8,86.4 56.2,80.6 51.6,76.8 57.6,76.4"
                 fill="#ffd447" stroke="${stroke}" stroke-width="1.6" stroke-linejoin="round"/>
      `;
      }
    }
    let hornsSvg = "";
    if (traits.horns === 1) {
      hornsSvg = `
      <g class="nv-horns">
        <path d="M52 38 L60 12 L68 38 Z" fill="${hornHex}" stroke="${stroke}" stroke-width="3.2" stroke-linejoin="round"/>
        ${sil ? "" : `<path d="M56 30 L64 30" stroke="${stroke}" stroke-width="1.8" opacity="0.45"/>`}
      </g>
    `;
    } else if (traits.horns === 2) {
      hornsSvg = `
      <g class="nv-horns">
        <path d="M41 42 C34 26 40 16 49 20 C47 26 48 34 51 39 Z" fill="${hornHex}" stroke="${stroke}" stroke-width="3.2" stroke-linejoin="round"/>
        <path d="M79 42 C86 26 80 16 71 20 C73 26 72 34 69 39 Z" fill="${hornHex}" stroke="${stroke}" stroke-width="3.2" stroke-linejoin="round"/>
      </g>
    `;
    }
    let faceSvg = "";
    if (!sil) {
      const cheeks = `
      <ellipse cx="40" cy="66" rx="5" ry="3" fill="#ff7fa8" opacity="0.55"/>
      <ellipse cx="80" cy="66" rx="5" ry="3" fill="#ff7fa8" opacity="0.55"/>
    `;
      if (expr === "surprised") {
        faceSvg = `
        ${cheeks}
        <circle cx="48" cy="59" r="5.5" fill="#fff" stroke="${stroke}" stroke-width="2.4"/>
        <circle cx="48" cy="59" r="2.6" fill="${stroke}"/>
        <circle cx="72" cy="59" r="5.5" fill="#fff" stroke="${stroke}" stroke-width="2.4"/>
        <circle cx="72" cy="59" r="2.6" fill="${stroke}"/>
        <ellipse cx="60" cy="69" rx="4.5" ry="5.5" fill="#d95353" stroke="${stroke}" stroke-width="2.4"/>
      `;
      } else if (expr === "wink") {
        faceSvg = `
        ${cheeks}
        <circle cx="48" cy="59" r="4.6" fill="${stroke}"/>
        <circle cx="46.5" cy="57.2" r="1.7" fill="#fff"/>
        <path d="M67 59 Q72 54 77 59" fill="none" stroke="${stroke}" stroke-width="3.2" stroke-linecap="round"/>
        <path d="M53 67 Q60 73 67 67" fill="none" stroke="${stroke}" stroke-width="3" stroke-linecap="round"/>
      `;
      } else if (expr === "sleepy") {
        faceSvg = `
        ${cheeks}
        <path d="M43 60 Q48 64 53 60" fill="none" stroke="${stroke}" stroke-width="3" stroke-linecap="round"/>
        <path d="M67 60 Q72 64 77 60" fill="none" stroke="${stroke}" stroke-width="3" stroke-linecap="round"/>
        <path d="M56 68 Q60 70 64 68" fill="none" stroke="${stroke}" stroke-width="2.6" stroke-linecap="round"/>
      `;
      } else if (expr === "singing") {
        faceSvg = `
        ${cheeks}
        <path d="M43 59 Q48 54 53 59" fill="none" stroke="${stroke}" stroke-width="3" stroke-linecap="round"/>
        <path d="M67 59 Q72 54 77 59" fill="none" stroke="${stroke}" stroke-width="3" stroke-linecap="round"/>
        <ellipse cx="60" cy="68" rx="5.5" ry="4.5" fill="#e8627a" stroke="${stroke}" stroke-width="2.4"/>
        <text x="90" y="34" font-size="18" font-weight="800" fill="#ff9d2e" stroke="#fff" stroke-width="1">\u266A</text>
      `;
      } else {
        faceSvg = `
        ${cheeks}
        <circle cx="48" cy="59" r="4.8" fill="${stroke}"/>
        <circle cx="46.4" cy="57" r="1.8" fill="#fff"/>
        <circle cx="72" cy="59" r="4.8" fill="${stroke}"/>
        <circle cx="70.4" cy="57" r="1.8" fill="#fff"/>
        <path d="M53 66 Q60 72 67 66" fill="none" stroke="${stroke}" stroke-width="3" stroke-linecap="round"/>
      `;
      }
    }
    let bushCoverSvg = "";
    const peek = opts.peekPart ?? "full";
    if (peek === "half") {
      bushCoverSvg = `
      <path d="M4 118 L4 78 Q22 62 42 74 Q60 60 78 74 Q98 62 116 78 L116 118 Z"
            fill="#3ea664" stroke="#236b3d" stroke-width="3"/>
      <circle cx="24" cy="96" r="5" fill="#7be09b" opacity="0.5"/>
      <circle cx="88" cy="94" r="6" fill="#7be09b" opacity="0.45"/>
    `;
    } else if (peek === "ears" || peek === "horns") {
      bushCoverSvg = `
      <path d="M2 118 L2 46 Q20 34 38 44 Q60 34 82 44 Q100 34 118 46 L118 118 Z"
            fill="#3ea664" stroke="#236b3d" stroke-width="3"/>
      <path d="M12 118 L12 66 Q40 52 60 64 Q80 52 108 66 L108 118 Z"
            fill="#2f8d52" opacity="0.6"/>
      <circle cx="32" cy="86" r="5" fill="#ff94b2"/>
      <circle cx="86" cy="78" r="5" fill="#ffe066"/>
    `;
    } else if (peek === "tail") {
      bushCoverSvg = `
      <path d="M2 118 L2 24 Q28 14 54 26 Q80 18 86 44 Q92 66 86 90 Q90 106 84 118 Z"
            fill="#3ea664" stroke="#236b3d" stroke-width="3"/>
      <circle cx="34" cy="54" r="6" fill="#7be09b" opacity="0.45"/>
      <circle cx="52" cy="86" r="5" fill="#ffe066"/>
    `;
    } else if (peek === "eyes") {
      bushCoverSvg = `
      <path d="M2 118 L2 68 Q26 62 44 68 Q60 64 76 68 Q94 62 118 68 L118 118 Z"
            fill="#3ea664" stroke="#236b3d" stroke-width="3"/>
      <path d="M2 2 L118 2 L118 50 Q94 56 76 48 Q60 54 44 48 Q26 56 2 50 Z"
            fill="#2f8d52" stroke="#236b3d" stroke-width="3"/>
      <path d="M2 40 L36 40 L36 80 L2 80 Z" fill="#3ea664"/>
      <path d="M84 40 L118 40 L118 80 L84 80 Z" fill="#3ea664"/>
    `;
    } else if (peek === "wings") {
      bushCoverSvg = `
      <rect x="33" y="14" width="54" height="104" rx="14" fill="#9c6b3e" stroke="#5e3c1d" stroke-width="3.2"/>
      <path d="M44 30 Q48 64 44 104 M72 26 Q68 62 74 104" fill="none" stroke="#7d522b" stroke-width="2.8" stroke-linecap="round"/>
      <path d="M22 26 Q60 6 98 26 Q86 42 60 36 Q34 42 22 26 Z" fill="#3ea664" stroke="#236b3d" stroke-width="2.8"/>
    `;
    }
    const transforms = [];
    if (opts.flipX) transforms.push("scaleX(-1)");
    if (opts.flipY) transforms.push("scaleY(-1)");
    if (opts.rotateDeg) transforms.push(`rotate(${opts.rotateDeg}deg)`);
    const transformStyle = transforms.length > 0 ? `style="transform:${transforms.join(" ")};"` : "";
    const animClass = opts.anim && opts.anim !== "none" ? ` nv-anim-${opts.anim}` : "";
    const extraClass = opts.className ? ` ${opts.className}` : "";
    return `
    <svg class="nv-svg${animClass}${extraClass}" width="${size}" height="${size}" viewBox="0 0 120 120" aria-hidden="true" ${transformStyle}>
      <g class="nv-character">
        ${wingsSvg}
        ${tailSvg}
        ${feetSvg}
        ${earsSvg}
        ${bodySvg}
        ${patternSvg}
        ${hornsSvg}
        ${faceSvg}
      </g>
      ${bushCoverSvg}
    </svg>
  `;
  }

  // src/games/kakure-navian.ts
  function shuffle2(arr) {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }
  function pickPeekModeFor(n, allowed) {
    const candidates = [];
    if (allowed.includes("tail") && n.traits.tail !== "\u306A\u3057") {
      candidates.push({ mode: "tail", clueText: `\u300C${n.traits.tail}\u306E\u3057\u3063\u307D\u300D` });
    }
    if (allowed.includes("ears") && n.traits.ears !== "\u306A\u3057") {
      candidates.push({ mode: "ears", clueText: `\u300C${n.traits.ears}\u8033\u300D` });
    }
    if (allowed.includes("horns") && n.traits.horns > 0) {
      candidates.push({ mode: "horns", clueText: `\u300C\u89D2${n.traits.horns}\u672C\u300D` });
    }
    if (allowed.includes("wings") && n.traits.wings) {
      candidates.push({ mode: "wings", clueText: "\u300C\u7FBD\u300D" });
    }
    if (allowed.includes("eyes")) {
      candidates.push({ mode: "eyes", clueText: `\u300C${n.traits.mainColor}\u3044\u308D\u306E\u9854\u300D` });
    }
    if (allowed.includes("half") || candidates.length === 0) {
      candidates.push({ mode: "half", clueText: `\u300C${n.traits.mainColor}\u3044\u308D\u306E\u982D\u3084\u8033\u300D` });
    }
    return candidates[Math.floor(Math.random() * candidates.length)];
  }
  function startKakureNavian(container, level, practice, cb) {
    let destroyed = false;
    const timers = [];
    const configs = [
      { choices: 3, modes: ["half"], overlap: false, rounds: 4 },
      { choices: 4, modes: ["half", "ears", "horns"], overlap: false, rounds: 4 },
      { choices: 4, modes: ["tail", "ears", "wings", "eyes"], overlap: false, rounds: 5 },
      { choices: 4, modes: ["tail", "ears", "wings", "horns"], overlap: true, rounds: 4 },
      { choices: 6, modes: ["tail", "ears", "wings", "eyes", "horns"], overlap: true, rounds: 5 }
    ];
    const cfg = practice ? { choices: 3, modes: ["half"], overlap: false, rounds: 3 } : configs[Math.min(4, Math.max(0, level - 1))];
    let round = 0;
    let score = 0;
    let mistakes = 0;
    const maxScore = cfg.rounds * 25;
    const forestNavians = getNaviansForMiniGame("mitsukeru");
    const guide = forestNavians[2] ?? forestNavians[0];
    const buddy = forestNavians[5] ?? forestNavians[1] ?? guide;
    const schedule = (fn, ms) => {
      const id = window.setTimeout(() => {
        if (!destroyed) fn();
      }, ms);
      timers.push(id);
    };
    function startRound() {
      cb.onStatus(`\u3060\u3044 ${round + 1} \u3082\u3093 / ${cfg.rounds}`);
      const pool = shuffle2(NAVIANS);
      if (cfg.overlap) {
        const targetA = pool[0];
        const targetB = pool.find((n) => n.traits.mainColor !== targetA.traits.mainColor) ?? pool[1];
        const targetIds = /* @__PURE__ */ new Set([targetA.id, targetB.id]);
        const others = pool.filter((n) => !targetIds.has(n.id)).slice(0, cfg.choices - 2);
        const options2 = shuffle2([targetA, targetB, ...others]);
        let foundCount = 0;
        let locked2 = false;
        container.innerHTML = `
        <div class="mg-prompt-banner">
          \u{1F33F} \u3057\u3052\u307F\u306E\u4E2D\u306B <strong>2\u3072\u304D\u306E\u30CA\u30D3\u30A2\u30F3</strong> \u304C\u304B\u3055\u306A\u3063\u3066\u304B\u304F\u308C\u3066\u3044\u308B\u3088\uFF01\u3060\u308C\u3068\u3060\u308C\u304B\u306A\uFF1F
        </div>
        ${renderNavianCheerChip(guide, "\u304B\u3055\u306A\u3063\u3066\u898B\u3048\u308B\u306E\u306F \u3060\u308C\u3068\u3060\u308C\u304B\u306A\uFF1F", "kk-cheer")}
        <div class="kk-hideout kk-overlap-box">
          <div class="kk-overlap-layer kk-overlap-left">
            ${renderNavianSvg(targetA.traits, { size: 128, peekPart: "half", anim: "hide" })}
          </div>
          <div class="kk-overlap-layer kk-overlap-right">
            ${renderNavianSvg(targetB.traits, { size: 128, peekPart: "half", anim: "hide" })}
          </div>
        </div>
        <div class="kk-choices" style="grid-template-columns: repeat(${cfg.choices <= 4 ? 2 : 3}, 1fr);"></div>
        <div class="mg-feedback" id="kk-fb">\u304B\u3055\u306A\u3063\u3066\u898B\u3048\u3066\u3044\u308B 2\u3072\u304D \u3092\u3048\u3089\u3093\u3067\u30BF\u30C3\u30D7\u3057\u3066\u306D\uFF01</div>
      `;
        const choicesEl2 = container.querySelector(".kk-choices");
        const fbEl2 = container.querySelector("#kk-fb");
        const cheerEl2 = container.querySelector("#kk-cheer");
        options2.forEach((nav) => {
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = "kk-choice-btn";
          btn.innerHTML = `
          ${renderNavianSvg(nav.traits, { size: 68, anim: "idle" })}
          <div class="kk-choice-name">${nav.emoji} ${nav.name}\u300C\u307C\u304F\u304B\u306A\uFF1F\u300D</div>
        `;
          btn.addEventListener("click", () => {
            if (destroyed || locked2 || btn.classList.contains("found")) return;
            if (targetIds.has(nav.id)) {
              btn.classList.add("found");
              foundCount++;
              audio.playCorrect();
              audio.playNavianCry(nav.traits.soundType);
              spawnTapSparkle(btn, `\u2728 ${nav.name}\uFF01`, "ok");
              if (foundCount >= 2) {
                locked2 = true;
                score += Math.max(12, 25 - mistakes * 3);
                mistakes = 0;
                spawnRoundBurst(container, "\u{1F33F}");
                setCheerChip(cheerEl2, buddy, "2\u3072\u304D\u3068\u3082 \u307F\u30FC\u3064\u3051\u305F\uFF01\u3059\u3054\u3044\uFF01\u2728");
                fbEl2.textContent = `\u3060\u3044\u305B\u3044\u304B\u3044\uFF01${targetA.name} \u3068 ${targetB.name} \u3060\u3063\u305F\u306D\uFF01\u2728`;
                fbEl2.style.color = "#2a8551";
                round++;
                schedule(() => round >= cfg.rounds ? cb.onComplete(score, maxScore) : startRound(), 950);
              } else {
                setCheerChip(cheerEl2, nav, "\u307F\u3064\u3051\u3066\u304F\u308C\u3066 \u3042\u308A\u304C\u3068\u3046\uFF01\u3082\u30461\u3072\u304D\u306F \u3060\u308C\u304B\u306A\uFF1F");
                fbEl2.textContent = `${nav.name} \u307F\u3064\u3051\u305F\uFF01\u3082\u30461\u3072\u304D\u306F \u3060\u308C\u304B\u306A\uFF1F`;
                fbEl2.style.color = "#2a8551";
              }
            } else {
              mistakes++;
              audio.playWrong();
              btn.classList.remove("wrong");
              void btn.offsetWidth;
              btn.classList.add("wrong");
              spawnTapSparkle(btn, "\u304A\u3057\u3044\u266A", "miss");
              setCheerChip(cheerEl2, guide, `\u300C${targetA.traits.mainColor}\u300D\u3068\u300C${targetB.traits.mainColor}\u300D\u306E\u5B50\u306F \u3069\u308C\u304B\u306A\uFF1F`);
              fbEl2.textContent = `\u304A\u3057\u3044\uFF01\u8272\u3092\u624B\u304C\u304B\u308A\u306B \u3082\u3046\u3044\u3061\u3069\u898B\u3066\u307F\u3088\u3046\u266A`;
              fbEl2.style.color = "#c24545";
            }
          });
          choicesEl2.appendChild(btn);
        });
        return;
      }
      const target = pool[0];
      const peek = pickPeekModeFor(target, cfg.modes);
      const decoys = pool.slice(1).filter((d) => {
        if (peek.mode === "tail") return d.traits.tail !== target.traits.tail || d.traits.mainColor !== target.traits.mainColor;
        if (peek.mode === "ears") return d.traits.ears !== target.traits.ears || d.traits.mainColor !== target.traits.mainColor;
        if (peek.mode === "horns") return d.traits.horns !== target.traits.horns || d.traits.mainColor !== target.traits.mainColor;
        if (peek.mode === "wings") return d.traits.wings !== target.traits.wings || d.traits.mainColor !== target.traits.mainColor;
        return d.traits.mainColor !== target.traits.mainColor;
      }).slice(0, cfg.choices - 1);
      const options = shuffle2([target, ...decoys]);
      let locked = false;
      const peekLabelMap = {
        half: "\u3057\u3052\u307F\u304B\u3089 \u3061\u3087\u3063\u3068\u898B\u3048\u3066\u3044\u308B\u3088\uFF01",
        ears: "\u8033\u3060\u3051\u304C \u30D4\u30E7\u30B3\u30F3\u3068\u51FA\u3066\u3044\u308B\u3088\uFF01",
        tail: "\u3057\u3063\u307D\u3060\u3051\u304C \u30C1\u30E9\u30C3\u3068\u898B\u3048\u3066\u3044\u308B\u3088\uFF01",
        eyes: "\u8449\u3063\u3071\u306E\u3059\u304D\u307E\u304B\u3089 \u76EE\u304C\u898B\u3048\u3066\u3044\u308B\u3088\uFF01",
        wings: "\u6728\u306E\u3046\u3057\u308D\u304B\u3089 \u7FBD\u304C\u51FA\u3066\u3044\u308B\u3088\uFF01",
        horns: "\u3057\u3052\u307F\u306E\u3046\u3048\u306B \u89D2\u304C\u898B\u3048\u3066\u3044\u308B\u3088\uFF01"
      };
      container.innerHTML = `
      <div class="mg-prompt-banner">
        \u{1F33F} \u304B\u304F\u308C\u3093\u307C\u3057\u3066\u3044\u308B\u30CA\u30D3\u30A2\u30F3\u306F \u3060\u308C\u304B\u306A\uFF1F<span style="font-size:13px;color:#2a7549;margin-left:6px;">\uFF08${peekLabelMap[peek.mode]}\uFF09</span>
      </div>
      ${renderNavianCheerChip(guide, "\u898B\u3048\u3066\u3044\u308B\u306E\u306F \u3069\u306E\u30D1\u30FC\u30C4\u304B\u306A\uFF1F", "kk-cheer")}
      <div class="kk-hideout" id="kk-stage-box">
        ${renderNavianSvg(target.traits, { size: 150, peekPart: peek.mode, anim: "hide" })}
      </div>
      <div class="kk-choices" style="grid-template-columns: repeat(${cfg.choices <= 4 ? 2 : 3}, 1fr);"></div>
      <div class="mg-feedback" id="kk-fb">\u898B\u3048\u3066\u3044\u308B\u3068\u3053\u308D\u3092\u624B\u304C\u304B\u308A\u306B \u3048\u3089\u3093\u3067\u307F\u3088\u3046\u266A</div>
    `;
      const stageBox = container.querySelector("#kk-stage-box");
      const choicesEl = container.querySelector(".kk-choices");
      const fbEl = container.querySelector("#kk-fb");
      const cheerEl = container.querySelector("#kk-cheer");
      options.forEach((nav) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "kk-choice-btn";
        btn.innerHTML = `
        ${renderNavianSvg(nav.traits, { size: 74, anim: "idle" })}
        <div class="kk-choice-name">${nav.emoji} ${nav.name}\u300C\u307C\u304F\u304B\u306A\uFF1F\u300D</div>
      `;
        btn.addEventListener("click", () => {
          if (destroyed || locked) return;
          if (nav.id === target.id) {
            locked = true;
            btn.classList.add("found");
            score += Math.max(12, 25 - mistakes * 4);
            mistakes = 0;
            audio.playCorrect();
            audio.playNavianCry(target.traits.soundType);
            stageBox.innerHTML = renderNavianSvg(target.traits, { size: 150, peekPart: "full", anim: "bounce", expression: "wink" });
            spawnTapSparkle(btn, `\u2728 ${target.name}\uFF01`, "ok");
            spawnRoundBurst(container, "\u{1F33F}");
            setCheerChip(cheerEl, target, "\u307F\u30FC\u3064\u3051\u305F\uFF01\u3088\u304F\u898B\u3066\u3044\u305F\u306D\uFF01\u2728");
            fbEl.textContent = `\u307F\u30FC\u3064\u3051\u305F\uFF01${target.name} \u304C\u3068\u3073\u3060\u3057\u3066\u304D\u305F\u3088\uFF01\u2728`;
            fbEl.style.color = "#2a8551";
            round++;
            schedule(() => round >= cfg.rounds ? cb.onComplete(score, maxScore) : startRound(), 1050);
          } else {
            mistakes++;
            audio.playWrong();
            btn.classList.remove("wrong");
            void btn.offsetWidth;
            btn.classList.add("wrong");
            spawnTapSparkle(btn, "\u304A\u3057\u3044\u266A", "miss");
            setCheerChip(cheerEl, guide, `\u3057\u3052\u307F\u304B\u3089 ${peek.clueText} \u304C\u898B\u3048\u3066\u3044\u308B\u3088\u3002\u3069\u308C\u304B\u306A\uFF1F`);
            fbEl.textContent = `\u304A\u3057\u3044\uFF01${peek.clueText}\u306E\u5B50\u3092 \u3055\u304C\u3057\u3066\u307F\u3088\u3046\u266A`;
            fbEl.style.color = "#c24545";
          }
        });
        choicesEl.appendChild(btn);
      });
    }
    startRound();
    return {
      destroy() {
        destroyed = true;
        timers.forEach((id) => clearTimeout(id));
      }
    };
  }

  // src/games/navian-block-build.ts
  var PRESETS_LV1 = [
    [
      [1, 0],
      [1, 1]
    ],
    [
      [2, 1],
      [1, 0]
    ],
    [
      [1, 2],
      [0, 1]
    ],
    [
      [2, 0],
      [1, 2]
    ]
  ];
  var PRESETS_LV2 = [
    [
      [0, 1, 0],
      [1, 2, 1],
      [0, 1, 0]
    ],
    [
      [2, 1, 0],
      [1, 1, 0],
      [0, 1, 2]
    ],
    [
      [1, 0, 2],
      [1, 2, 1],
      [0, 1, 0]
    ],
    [
      [0, 2, 1],
      [1, 1, 0],
      [2, 0, 0]
    ]
  ];
  var PRESETS_LV3 = [
    [
      [3, 1, 0],
      [2, 1, 0],
      [1, 2, 1]
    ],
    [
      [0, 3, 1],
      [1, 2, 0],
      [2, 1, 2]
    ],
    [
      [1, 0, 3],
      [2, 2, 1],
      [0, 1, 1]
    ],
    [
      [2, 3, 0],
      [1, 1, 2],
      [0, 1, 1]
    ]
  ];
  var PRESETS_LV4 = [
    // Hidden taller block behind front stack
    [
      [3, 2, 1],
      [1, 3, 0],
      [2, 1, 1]
    ],
    [
      [2, 3, 2],
      [0, 2, 1],
      [3, 1, 0]
    ],
    [
      [1, 3, 3],
      [2, 0, 2],
      [2, 1, 0]
    ],
    [
      [3, 1, 2],
      [2, 3, 1],
      [1, 2, 0]
    ]
  ];
  var PRESETS_LV5 = [
    [
      [3, 1, 0, 2],
      [2, 3, 1, 0],
      [1, 0, 2, 1],
      [0, 2, 1, 3]
    ],
    [
      [2, 3, 1, 0],
      [1, 2, 3, 1],
      [3, 0, 1, 2],
      [1, 1, 2, 0]
    ],
    [
      [0, 2, 3, 1],
      [2, 3, 1, 0],
      [1, 0, 2, 2],
      [3, 1, 0, 1]
    ],
    [
      [3, 2, 0, 1],
      [1, 3, 2, 0],
      [0, 1, 3, 2],
      [2, 0, 1, 1]
    ]
  ];
  var LAYER_COLORS = [
    { top: "#ff9e7d", left: "#eb7452", right: "#cc5839" },
    // z=0
    { top: "#ffe07d", left: "#f5b942", right: "#c98617" },
    // z=1
    { top: "#85d0ff", left: "#4ba9e8", right: "#2b7bb3" },
    // z=2
    { top: "#7ee6a6", left: "#44b574", right: "#2a8551" }
    // z=3
  ];
  function computeFrontProfile(grid) {
    const n = grid.length;
    const cols = Array(n).fill(0);
    for (let c = 0; c < n; c++) {
      let m = 0;
      for (let r = 0; r < n; r++) m = Math.max(m, grid[r][c]);
      cols[c] = m;
    }
    return cols;
  }
  function computeSideProfile(grid) {
    const n = grid.length;
    const prof = [];
    for (let r = n - 1; r >= 0; r--) {
      let m = 0;
      for (let c = 0; c < n; c++) m = Math.max(m, grid[r][c]);
      prof.push(m);
    }
    return prof;
  }
  function computeTopOccupied(grid) {
    return grid.map((row) => row.map((h) => h > 0));
  }
  function arraysEqual(a, b) {
    return a.length === b.length && a.every((v, i) => v === b[i]);
  }
  function topEqual(a, b) {
    return a.every((row, r) => row.every((v, c) => v === b[r][c]));
  }
  function startNavianBlockBuild(container, level, practice, cb) {
    let destroyed = false;
    const timers = [];
    const configs = [
      { size: 2, maxH: 2, showIsoHint: true, rounds: 3, presets: PRESETS_LV1 },
      { size: 3, maxH: 2, showIsoHint: false, rounds: 3, presets: PRESETS_LV2 },
      { size: 3, maxH: 3, showIsoHint: false, rounds: 3, presets: PRESETS_LV3 },
      { size: 3, maxH: 3, showIsoHint: false, rounds: 4, presets: PRESETS_LV4 },
      { size: 4, maxH: 3, showIsoHint: false, rounds: 4, presets: PRESETS_LV5 }
    ];
    const cfg = practice ? { size: 2, maxH: 2, showIsoHint: true, rounds: 2, presets: PRESETS_LV1 } : configs[Math.min(4, Math.max(0, level - 1))];
    let round = 0;
    let score = 0;
    let mistakes = 0;
    const maxScore = cfg.rounds * 25;
    const schedule = (fn, ms) => {
      const id = window.setTimeout(() => {
        if (!destroyed) fn();
      }, ms);
      timers.push(id);
    };
    function renderProfileGridSvg(profile, maxH, leftLbl, rightLbl) {
      const n = profile.length;
      const cell = n >= 4 ? 18 : 22;
      const w = n * cell + 24;
      const h = maxH * cell + 28;
      let rects = "";
      for (let col = 0; col < n; col++) {
        const colH = profile[col];
        for (let lv = 0; lv < maxH; lv++) {
          const y = 6 + (maxH - 1 - lv) * cell;
          const x = 12 + col * cell;
          const filled = lv < colH;
          const fill = filled ? LAYER_COLORS[lv % LAYER_COLORS.length].left : "#f7efe0";
          rects += `<rect x="${x}" y="${y}" width="${cell - 2}" height="${cell - 2}" rx="3" fill="${fill}" stroke="#6b4e35" stroke-width="1.6"/>`;
        }
      }
      return `
      <svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" aria-hidden="true">
        ${rects}
        <text x="12" y="${h - 4}" font-size="10" font-weight="800" fill="#7a5c44">${leftLbl}</text>
        <text x="${w - 12}" y="${h - 4}" text-anchor="end" font-size="10" font-weight="800" fill="#7a5c44">${rightLbl}</text>
      </svg>
    `;
    }
    function renderTopViewSvg(grid, showNumbers) {
      const n = grid.length;
      const cell = n >= 4 ? 18 : 22;
      const w = n * cell + 16;
      const h = n * cell + 26;
      let cells = "";
      for (let r = 0; r < n; r++) {
        for (let c = 0; c < n; c++) {
          const x = 8 + c * cell;
          const y = 6 + r * cell;
          const val = grid[r][c];
          const fill = val > 0 ? "#ffd15c" : "#f7efe0";
          cells += `<rect x="${x}" y="${y}" width="${cell - 2}" height="${cell - 2}" rx="3" fill="${fill}" stroke="#6b4e35" stroke-width="1.6"/>`;
          if (showNumbers && val > 0) {
            cells += `<text x="${x + (cell - 2) / 2}" y="${y + cell * 0.68}" text-anchor="middle" font-size="11" font-weight="800" fill="#473221">${val}</text>`;
          }
        }
      }
      return `
      <svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" aria-hidden="true">
        ${cells}
        <text x="${w / 2}" y="${h - 3}" text-anchor="middle" font-size="10" font-weight="800" fill="#7a5c44">\u25BC \u307E\u3048</text>
      </svg>
    `;
    }
    function renderIsoSvg(grid, maxH, interactive) {
      const n = grid.length;
      const tw = n >= 4 ? 38 : 48;
      const th = Math.round(tw * 0.52);
      const bh = n >= 4 ? 22 : 28;
      const padTop = maxH * bh + 22;
      const cx = n * tw + 24;
      const svgW = n * tw * 2 + 48;
      const svgH = padTop + n * th * 2 + 24;
      const toPt = (r, c, z) => {
        const x = cx + (c - r) * tw;
        const y = padTop + (r + c) * th - z * bh;
        return [x, y];
      };
      let svgBody = "";
      for (let r = 0; r < n; r++) {
        for (let c = 0; c < n; c++) {
          const [tx, ty] = toPt(r, c, 0);
          const [rx, ry] = toPt(r, c + 1, 0);
          const [bx, by] = toPt(r + 1, c + 1, 0);
          const [lx, ly] = toPt(r + 1, c, 0);
          const cls = interactive ? ' class="bk-hit-cell"' : "";
          const attr = interactive ? ` data-r="${r}" data-c="${c}"` : "";
          svgBody += `<polygon${cls}${attr} points="${tx},${ty} ${rx},${ry} ${bx},${by} ${lx},${ly}" fill="${(r + c) % 2 === 0 ? "#fff6e0" : "#f5e4c2"}" stroke="#b59264" stroke-width="2" />`;
        }
      }
      for (let r = 0; r < n; r++) {
        for (let c = 0; c < n; c++) {
          const h = grid[r][c];
          for (let z = 0; z < h; z++) {
            const pal = LAYER_COLORS[z % LAYER_COLORS.length];
            const [t0x, t0y] = toPt(r, c, z + 1);
            const [t1x, t1y] = toPt(r, c + 1, z + 1);
            const [t2x, t2y] = toPt(r + 1, c + 1, z + 1);
            const [t3x, t3y] = toPt(r + 1, c, z + 1);
            const [, b1y] = toPt(r, c + 1, z);
            const [, b2y] = toPt(r + 1, c + 1, z);
            const [, b3y] = toPt(r + 1, c, z);
            const attr = interactive ? ` class="bk-hit-cell" data-r="${r}" data-c="${c}"` : "";
            svgBody += `<polygon${attr} points="${t3x},${t3y} ${t2x},${t2y} ${t2x},${b2y} ${t3x},${b3y}" fill="${pal.left}" stroke="#473221" stroke-width="2" stroke-linejoin="round"/>`;
            svgBody += `<polygon${attr} points="${t2x},${t2y} ${t1x},${t1y} ${t1x},${b1y} ${t2x},${b2y}" fill="${pal.right}" stroke="#473221" stroke-width="2" stroke-linejoin="round"/>`;
            svgBody += `<polygon${attr} points="${t0x},${t0y} ${t1x},${t1y} ${t2x},${t2y} ${t3x},${t3y}" fill="${pal.top}" stroke="#473221" stroke-width="2" stroke-linejoin="round"/>`;
          }
        }
      }
      const [fx, fy] = toPt(n, n * 0.5, 0);
      const [sx, sy] = toPt(n * 0.5, n, 0);
      svgBody += `<text x="${fx - 12}" y="${fy + 16}" text-anchor="end" font-size="12" font-weight="800" fill="#2b7bb3">\u{1F440} \u307E\u3048</text>`;
      svgBody += `<text x="${sx + 12}" y="${sy + 16}" text-anchor="start" font-size="12" font-weight="800" fill="#2a8551">\u307F\u304E \u{1F440}</text>`;
      return `<svg class="bk-iso-svg" viewBox="0 0 ${svgW} ${svgH}" role="img" aria-label="\u30D6\u30ED\u30C3\u30AF\u5EFA\u7BC9\u30DC\u30FC\u30C9">${svgBody}</svg>`;
    }
    function startRound() {
      if (destroyed) return;
      cb.onStatus(`\u3060\u3044 ${round + 1} \u3082\u3093 / ${cfg.rounds}`);
      const target = cfg.presets[round % cfg.presets.length].map((row) => [...row]);
      const player = Array.from({ length: cfg.size }, () => Array(cfg.size).fill(0));
      const islandNavians = getNaviansForMiniGame("ugokasu");
      const builder = islandNavians[round % islandNavians.length] ?? NAVIANS[0];
      let toolMode = "add";
      let locked = false;
      const targetFront = computeFrontProfile(target);
      const targetSide = computeSideProfile(target);
      const targetTop = computeTopOccupied(target);
      const renderView = (feedbackMsg, fbColor = "#473221") => {
        container.innerHTML = `
        <div class="mg-prompt-banner">
          \u{1F9F1} \u8A2D\u8A08\u56F3\u3068\u304A\u306A\u3058\u5F62\u306B\u306A\u308B\u3088\u3046\u306B\u3001\u30D6\u30ED\u30C3\u30AF\u3092\u3064\u307F\u4E0A\u3052\u3088\u3046\uFF01
        </div>
        ${renderNavianCheerChip(builder, "\u304B\u3093\u3068\u304F\u3060\u3088\uFF01\u8A2D\u8A08\u56F3\u3092 \u3088\u304F\u898B\u3066\u307F\u3088\u3046\u266A", "bk-cheer")}
        <div class="bk-layout">
          <div class="bk-blueprint-panel">
            <div class="bk-panel-head">
              <img src="${builder.uiIcon}" alt="${builder.name}" style="width:42px;height:42px;object-fit:contain;">
              <span><strong>\u304B\u3093\u3068\u304F ${builder.name}\u306E\u8A2D\u8A08\u56F3</strong></span>
            </div>
            <div class="bk-views-grid">
              <div class="bk-view-card">
                <div class="bk-view-lbl">\u{1F440} \u307E\u3048\u304B\u3089</div>
                ${renderProfileGridSvg(targetFront, cfg.maxH, "\u3072\u3060\u308A", "\u307F\u304E")}
              </div>
              <div class="bk-view-card">
                <div class="bk-view-lbl">\u{1F440} \u307F\u304E\u304B\u3089</div>
                ${renderProfileGridSvg(targetSide, cfg.maxH, "\u307E\u3048", "\u304A\u304F")}
              </div>
              <div class="bk-view-card${cfg.showIsoHint ? "" : " bk-view-card-wide"}">
                <div>
                  <div class="bk-view-lbl">\u{1F985} \u3046\u3048\u304B\u3089</div>
                  ${cfg.showIsoHint ? "" : '<div style="font-size:11px;color:#5a7a8f;font-weight:700;margin-top:2px;">\u8272\u3064\u304D\u30DE\u30B9\u306B<br>\u30D6\u30ED\u30C3\u30AF\u304C\u3042\u308B\u3088</div>'}
                </div>
                ${renderTopViewSvg(target, cfg.showIsoHint)}
              </div>
              ${cfg.showIsoHint ? `<div class="bk-view-card">
                       <div class="bk-view-lbl">\u2728 \u304A\u3066\u307B\u3093\u7ACB\u4F53</div>
                       <div style="width:110px;">${renderIsoSvg(target, cfg.maxH, false)}</div>
                     </div>` : ""}
            </div>
          </div>

          <div class="bk-build-panel">
            <div class="bk-tools-row">
              <button type="button" class="btn btn-sm ${toolMode === "add" ? "btn-emerald" : "btn-cream"}" id="bk-mode-add">\u{1F9F1} \u3064\u3080 (+1)</button>
              <button type="button" class="btn btn-sm ${toolMode === "sub" ? "btn-coral" : "btn-cream"}" id="bk-mode-sub">\u{1F9F9} \u3078\u3089\u3059 (-1)</button>
              <button type="button" class="btn btn-sm btn-cream" id="bk-clear">\u21A9 \u30AF\u30EA\u30A2</button>
            </div>
            <div class="bk-iso-wrap" id="bk-iso-wrap">
              ${renderIsoSvg(player, cfg.maxH, true)}
            </div>
            <button type="button" class="btn btn-gold" id="bk-check">\u2705 \u3053\u308C\u3067\u30C1\u30A7\u30C3\u30AF\uFF01</button>
          </div>
        </div>
        <div class="mg-feedback" id="bk-fb" style="color:${fbColor};">
          ${feedbackMsg ?? `\u30DE\u30B9\u3092\u30BF\u30C3\u30D7\u3057\u3066\u30D6\u30ED\u30C3\u30AF\u3092\u3064\u3082\u3046\uFF01\uFF08\u9AD8\u3055\u306F ${cfg.maxH} \u3060\u3093\u307E\u3067\uFF09`}
        </div>
      `;
        container.querySelector("#bk-mode-add")?.addEventListener("click", () => {
          if (destroyed || locked) return;
          audio.playPop();
          toolMode = "add";
          renderView("\u300C\u3064\u3080 (+1)\u300D\u30E2\u30FC\u30C9\u3060\u3088\uFF01\u30DE\u30B9\u3092\u30BF\u30C3\u30D7\u3057\u3066\u30D6\u30ED\u30C3\u30AF\u3092\u3064\u3082\u3046\uFF01");
        });
        container.querySelector("#bk-mode-sub")?.addEventListener("click", () => {
          if (destroyed || locked) return;
          audio.playPop();
          toolMode = "sub";
          renderView("\u300C\u3078\u3089\u3059 (-1)\u300D\u30E2\u30FC\u30C9\u3060\u3088\uFF01\u30D6\u30ED\u30C3\u30AF\u3092\u30BF\u30C3\u30D7\u3059\u308B\u30681\u3060\u3093\u3078\u308B\u3088\uFF01");
        });
        container.querySelector("#bk-clear")?.addEventListener("click", () => {
          if (destroyed || locked) return;
          audio.playPop();
          for (let r = 0; r < cfg.size; r++) {
            for (let c = 0; c < cfg.size; c++) player[r][c] = 0;
          }
          renderView("\u305C\u3093\u3076\u7247\u3065\u3051\u305F\u3088\uFF01\u3082\u3046\u3044\u3061\u3069\u3064\u307F\u4E0A\u3052\u3088\u3046\u266A");
        });
        container.querySelectorAll(".bk-hit-cell").forEach((el) => {
          el.addEventListener("click", () => {
            if (destroyed || locked) return;
            const r = Number(el.getAttribute("data-r"));
            const c = Number(el.getAttribute("data-c"));
            audio.playPop();
            if (toolMode === "add") {
              player[r][c] = player[r][c] >= cfg.maxH ? 0 : player[r][c] + 1;
            } else {
              player[r][c] = Math.max(0, player[r][c] - 1);
            }
            renderView(`\u3044\u307E (${r + 1}, ${c + 1}) \u306E\u9AD8\u3055\u306F ${player[r][c]} \u3060\u3093\u3060\u3088\uFF01`);
          });
        });
        container.querySelector("#bk-check")?.addEventListener("click", () => {
          if (destroyed || locked) return;
          const pFront = computeFrontProfile(player);
          const pSide = computeSideProfile(player);
          const pTop = computeTopOccupied(player);
          const okTop = topEqual(pTop, targetTop);
          const okFront = arraysEqual(pFront, targetFront);
          const okSide = arraysEqual(pSide, targetSide);
          if (okTop && okFront && okSide) {
            locked = true;
            score += Math.max(12, 25 - mistakes * 4);
            mistakes = 0;
            audio.playCorrect();
            audio.playNavianCry(builder.traits.soundType);
            const wrap = container.querySelector("#bk-iso-wrap");
            if (wrap) spawnTapSparkle(wrap, "\u{1F9F1} \u304B\u3093\u305B\u3044\uFF01\u2728", "ok");
            spawnRoundBurst(container, "\u{1F9F1}");
            setCheerChip(container.querySelector("#bk-cheer"), builder, "\u304B\u3093\u305B\u3044\uFF01\u8A2D\u8A08\u56F3\u3069\u304A\u308A\u3060\u306D\uFF01\u2728");
            const fbEl = container.querySelector("#bk-fb");
            fbEl.textContent = `\u30D1\u30FC\u30D5\u30A7\u30AF\u30C8\uFF01${builder.name}\u3082\u5927\u3088\u308D\u3053\u3073\uFF01\u2728`;
            fbEl.style.color = "#2a8551";
            round++;
            schedule(() => round >= cfg.rounds ? cb.onComplete(score, maxScore) : startRound(), 1100);
          } else {
            mistakes++;
            audio.playWrong();
            const wrap = container.querySelector("#bk-iso-wrap");
            if (wrap) spawnTapSparkle(wrap, "\u30D2\u30F3\u30C8\uFF01", "miss");
            const hints = [];
            if (!okTop) hints.push("\u300C\u3046\u3048\u304B\u3089\u300D\u898B\u305F\u5834\u6240");
            if (!okFront) hints.push("\u300C\u307E\u3048\u304B\u3089\u300D\u306E\u9AD8\u3055");
            if (!okSide) hints.push("\u300C\u307F\u304E\u304B\u3089\u300D\u306E\u9AD8\u3055");
            renderView(`\u304A\u3057\u3044\uFF01${hints.join(" \u3068 ")}\u306F \u3069\u3046\u306A\u3063\u3066\u3044\u308B\u304B\u306A\uFF1F`, "#c24545");
          }
        });
      };
      renderView();
    }
    startRound();
    return {
      destroy() {
        destroyed = true;
        timers.forEach((id) => clearTimeout(id));
      }
    };
  }

  // src/games/navian-change.ts
  function pick(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }
  var MODE_TAGS = {
    normal: { tag: "\u{1F50E} \u3059\u304C\u305F\u30E2\u30FC\u30C9", line: "\u307F\u3093\u306A\u306E\u3059\u304C\u305F\u3092 \u3088\u304F\u304A\u307C\u3048\u3066\u306D\uFF01\u3069\u3053\u304C\u5909\u308F\u308B\u304B\u306A\uFF1F" },
    room: { tag: "\u{1F3E0} \u304A\u90E8\u5C4B\u30E2\u30FC\u30C9", line: "\u304A\u90E8\u5C4B\u306E\u69D8\u5B50\u3092\u30C1\u30A7\u30C3\u30AF\uFF01\u5909\u308F\u3063\u305F\u5834\u6240\u3092 \u898B\u3064\u3051\u308B\u3088\uFF01" },
    dark: { tag: "\u{1F526} \u6697\u95C7\u30E2\u30FC\u30C9", line: "\u4E00\u77AC\u306E\u5149\u3067\u898B\u3048\u305F\u3082\u306E\u3092 \u3057\u3063\u304B\u308A\u899A\u3048\u3066\u306D\uFF01" }
  };
  var ROOM_ITEMS = [
    {
      id: "lamp",
      label: "\u30E9\u30F3\u30D7",
      svg: `<svg width="56" height="56" viewBox="0 0 64 64"><path d="M18 30 L24 12 L40 12 L46 30 Z" fill="#ffd15c" stroke="#473221" stroke-width="3" stroke-linejoin="round"/><rect x="29" y="30" width="6" height="18" fill="#8f5b2b" stroke="#473221" stroke-width="2.5"/><ellipse cx="32" cy="50" rx="13" ry="5" fill="#c98617" stroke="#473221" stroke-width="2.8"/></svg>`
    },
    {
      id: "teapot",
      label: "\u30C6\u30A3\u30FC\u30DD\u30C3\u30C8",
      svg: `<svg width="56" height="56" viewBox="0 0 64 64"><circle cx="32" cy="36" r="16" fill="#ff94b2" stroke="#473221" stroke-width="3"/><path d="M46 32 C56 30 56 44 46 42" fill="none" stroke="#473221" stroke-width="4" stroke-linecap="round"/><path d="M17 34 L9 26 L13 22 L19 29" fill="#ff94b2" stroke="#473221" stroke-width="2.8" stroke-linejoin="round"/><ellipse cx="32" cy="20" rx="9" ry="4" fill="#ffe082" stroke="#473221" stroke-width="2.8"/><circle cx="32" cy="14" r="3.5" fill="#ffe082" stroke="#473221" stroke-width="2.5"/></svg>`
    },
    {
      id: "plant",
      label: "\u306F\u3061\u3046\u3048",
      svg: `<svg width="56" height="56" viewBox="0 0 64 64"><path d="M21 36 L43 36 L39 54 L25 54 Z" fill="#d97538" stroke="#473221" stroke-width="3" stroke-linejoin="round"/><path d="M32 36 C20 32 14 20 22 14 C28 18 31 28 32 36 Z" fill="#4ab874" stroke="#473221" stroke-width="2.8"/><path d="M32 36 C44 32 50 20 42 14 C36 18 33 28 32 36 Z" fill="#59cc87" stroke="#473221" stroke-width="2.8"/><circle cx="32" cy="14" r="5" fill="#ffd447" stroke="#473221" stroke-width="2.5"/></svg>`
    },
    {
      id: "books",
      label: "\u307B\u3093\u306E\u3084\u307E",
      svg: `<svg width="56" height="56" viewBox="0 0 64 64"><rect x="12" y="38" width="40" height="12" rx="3" fill="#4ba9e8" stroke="#473221" stroke-width="2.8"/><rect x="15" y="26" width="36" height="12" rx="3" fill="#eb5959" stroke="#473221" stroke-width="2.8"/><rect x="18" y="14" width="30" height="12" rx="3" fill="#f5b942" stroke="#473221" stroke-width="2.8"/></svg>`
    },
    {
      id: "clock",
      label: "\u3068\u3051\u3044",
      svg: `<svg width="56" height="56" viewBox="0 0 64 64"><circle cx="32" cy="34" r="18" fill="#fffaf0" stroke="#8f5b2b" stroke-width="4"/><circle cx="32" cy="34" r="14" fill="#fff" stroke="#d9b88c" stroke-width="2"/><path d="M32 34 L32 24 M32 34 L40 37" stroke="#473221" stroke-width="3.2" stroke-linecap="round"/><circle cx="20" cy="17" r="5" fill="#f5b942" stroke="#473221" stroke-width="2.5"/><circle cx="44" cy="17" r="5" fill="#f5b942" stroke="#473221" stroke-width="2.5"/></svg>`
    },
    {
      id: "cushion",
      label: "\u30AF\u30C3\u30B7\u30E7\u30F3",
      svg: `<svg width="56" height="56" viewBox="0 0 64 64"><rect x="12" y="16" width="40" height="34" rx="12" fill="#9c6de0" stroke="#473221" stroke-width="3"/><polygon points="32,23 35,30 42,31 37,35 38,42 32,38 26,42 27,35 22,31 29,30" fill="#ffe066" stroke="#473221" stroke-width="1.8"/></svg>`
    },
    {
      id: "gembox",
      label: "\u307B\u3046\u305B\u304D\u7BB1",
      svg: `<svg width="56" height="56" viewBox="0 0 64 64"><rect x="14" y="26" width="36" height="24" rx="5" fill="#c98617" stroke="#473221" stroke-width="3"/><path d="M12 26 C12 16 52 16 52 26 Z" fill="#f5b942" stroke="#473221" stroke-width="3"/><polygon points="32,28 38,34 32,42 26,34" fill="#6cc0f5" stroke="#473221" stroke-width="2.2"/></svg>`
    },
    {
      id: "apple",
      label: "\u308A\u3093\u3054\u30AB\u30B4",
      svg: `<svg width="56" height="56" viewBox="0 0 64 64"><circle cx="26" cy="30" r="9" fill="#eb5959" stroke="#473221" stroke-width="2.5"/><circle cx="39" cy="29" r="9" fill="#f4c23d" stroke="#473221" stroke-width="2.5"/><path d="M14 34 L50 34 L45 52 L19 52 Z" fill="#d9a468" stroke="#473221" stroke-width="3" stroke-linejoin="round"/></svg>`
    }
  ];
  var SPOT_NAMES = [
    "\u3046\u3048\u306E\u68DA\u2460",
    "\u307E\u3069\u8FBA",
    "\u3046\u3048\u306E\u68DA\u2461",
    "\u304B\u3079\u306E\u68DA",
    "\u30C6\u30FC\u30D6\u30EB",
    "\u30BD\u30D5\u30A1\u30FC",
    "\u3075\u308F\u3075\u308F\u30E9\u30B0",
    "\u304A\u3082\u3061\u3083\u53F0",
    "\u305F\u304B\u3089\u306E\u9685",
    "\u307B\u3093\u68DA\u306E\u6A2A",
    "\u307E\u3069\u306E\u4E0B",
    "\u5165\u308A\u53E3\u306E\u6A2A"
  ];
  function startNavianChange(container, level, practice, cb) {
    let destroyed = false;
    const timers = [];
    const schedule = (fn, ms) => {
      const id = window.setTimeout(() => {
        if (!destroyed) fn();
      }, ms);
      timers.push(id);
    };
    const plans = {
      1: [
        { mode: "normal", idx: 0 },
        { mode: "normal", idx: 0 },
        { mode: "normal", idx: 0 }
      ],
      2: [
        { mode: "normal", idx: 1 },
        { mode: "room", idx: 0 },
        { mode: "normal", idx: 1 },
        { mode: "room", idx: 0 }
      ],
      3: [
        { mode: "normal", idx: 2 },
        { mode: "dark", idx: 2 },
        { mode: "room", idx: 1 },
        { mode: "dark", idx: 2 },
        { mode: "normal", idx: 2 }
      ],
      4: [
        { mode: "room", idx: 3 },
        { mode: "normal", idx: 3 },
        { mode: "dark", idx: 3 },
        { mode: "room", idx: 3 },
        { mode: "normal", idx: 3 }
      ],
      5: [
        { mode: "dark", idx: 4 },
        { mode: "room", idx: 4 },
        { mode: "normal", idx: 4 },
        { mode: "dark", idx: 4 },
        { mode: "room", idx: 4 },
        { mode: "normal", idx: 4 }
      ]
    };
    const plan = practice ? [
      { mode: "normal", idx: 0 },
      { mode: "room", idx: 0 }
    ] : plans[Math.min(5, Math.max(1, level))];
    const maxScore = plan.length * 25;
    let round = 0;
    let score = 0;
    let mistakes = 0;
    const detectives = getNaviansForMiniGame("mitsukeru");
    let detective = detectives[0] ?? NAVIANS[0];
    const chipHtml = (line) => renderNavianCheerChip(detective, line, "ht-cheer");
    const cheerEl = () => container.querySelector("#ht-cheer");
    const modeTagHtml = (mode) => `<div class="ht-mode-tag" data-mode="${mode}" style="display:inline-block;background:#7a4fd0;color:#fff;font-weight:800;font-size:13px;border-radius:999px;padding:3px 12px;margin-bottom:6px;">${MODE_TAGS[mode].tag}</div>`;
    const awardPoints = () => {
      const gain = Math.max(12, 25 - mistakes * 4);
      score += gain;
      mistakes = 0;
      return gain;
    };
    function finishRound(delayMs) {
      schedule(() => {
        round++;
        if (round >= plan.length) cb.onComplete(score, maxScore);
        else runRound();
      }, delayMs);
    }
    function runRound() {
      if (destroyed) return;
      const spec = plan[round];
      detective = detectives.length > 0 ? detectives[round % detectives.length] : detective;
      cb.onStatus(`\u3060\u3044 ${round + 1} \u3082\u3093 / ${plan.length}\uFF08${MODE_TAGS[spec.mode].tag}\uFF09`);
      if (spec.mode === "normal") runNormalRound(spec.idx);
      else if (spec.mode === "room") runRoomRound(spec.idx);
      else runDarkRound(spec.idx);
    }
    const normalConfigs = [
      { count: 3, viewMs: 4600, kinds: ["color", "wings"] },
      { count: 4, viewMs: 4200, kinds: ["color", "horns", "wings"] },
      { count: 5, viewMs: 4e3, kinds: ["horns", "ears", "tail", "expression"] },
      { count: 6, viewMs: 3800, kinds: ["horns", "wings", "tail", "expression", "swap"] },
      { count: 6, viewMs: 3400, kinds: ["horns", "ears", "tail", "expression", "swap"] }
    ];
    function runNormalRound(idx) {
      const cfg = practice ? { count: 3, viewMs: 4800, kinds: ["color", "wings"] } : normalConfigs[Math.min(4, Math.max(0, idx))];
      const usedColors = [...NAVIAN_COLORS].sort(() => Math.random() - 0.5);
      const beforeList = Array.from(
        { length: cfg.count },
        (_, i) => createRandomTraits({
          mainColor: usedColors[i % usedColors.length],
          expression: "happy"
        })
      );
      const afterList = beforeList.map((t) => ({ ...t }));
      const kind = pick(cfg.kinds);
      const ci = Math.floor(Math.random() * cfg.count);
      let change;
      if (kind === "swap" && cfg.count >= 3) {
        const other = (ci + 1) % cfg.count;
        const tmp = afterList[ci];
        afterList[ci] = afterList[other];
        afterList[other] = tmp;
        change = {
          changedIdx: ci,
          swapIdx: other,
          hint: "\u30D2\u30F3\u30C8\uFF1A\u5834\u6240\u304C\u3044\u308C\u304B\u308F\u3063\u305F\u30CA\u30D3\u30A2\u30F3\u304C\u3044\u308B\u3088\uFF01",
          reveal: "2\u3072\u304D\u306E\u5834\u6240\u304C\u3044\u308C\u304B\u308F\u3063\u305F\u3088\uFF01"
        };
      } else if (kind === "color") {
        const prev = afterList[ci].mainColor;
        const next = pick(NAVIAN_COLORS.filter((c) => c !== prev));
        afterList[ci].mainColor = next;
        change = {
          changedIdx: ci,
          hint: "\u30D2\u30F3\u30C8\uFF1A\u300C\u304B\u3089\u3060\u306E\u8272\u300D\u304C\u304B\u308F\u3063\u305F\u5B50\u3092\u3055\u304C\u305D\u3046\uFF01",
          reveal: `\u8272\u304C\u300C${prev} \u2192 ${next}\u300D\u306B\u304B\u308F\u3063\u305F\u3088\uFF01`
        };
      } else if (kind === "horns") {
        const prev = afterList[ci].horns;
        const next = pick(NAVIAN_HORNS.filter((h) => h !== prev));
        afterList[ci].horns = next;
        afterList[ci].hornColor = "\u3042\u304B";
        change = {
          changedIdx: ci,
          hint: "\u30D2\u30F3\u30C8\uFF1A\u300C\u89D2\u306E\u6570\u300D\u304C\u304B\u308F\u3063\u305F\u5B50\u3092\u3055\u304C\u305D\u3046\uFF01",
          reveal: `\u89D2\u304C\u300C${prev}\u672C \u2192 ${next}\u672C\u300D\u306B\u304B\u308F\u3063\u305F\u3088\uFF01`
        };
      } else if (kind === "wings") {
        const prev = afterList[ci].wings;
        afterList[ci].wings = !prev;
        change = {
          changedIdx: ci,
          hint: "\u30D2\u30F3\u30C8\uFF1A\u300C\u7FBD\u306E\u3042\u308A\u30FB\u306A\u3057\u300D\u304C\u304B\u308F\u3063\u305F\u5B50\u3092\u3055\u304C\u305D\u3046\uFF01",
          reveal: prev ? "\u7FBD\u304C\u306A\u304F\u306A\u3063\u305F\u3088\uFF01" : "\u7FBD\u304C\u306F\u3048\u305F\u3088\uFF01"
        };
      } else if (kind === "ears") {
        const prev = afterList[ci].ears;
        const next = pick(NAVIAN_EARS.filter((e) => e !== prev));
        afterList[ci].ears = next;
        change = {
          changedIdx: ci,
          hint: "\u30D2\u30F3\u30C8\uFF1A\u300C\u8033\u306E\u304B\u305F\u3061\u300D\u304C\u304B\u308F\u3063\u305F\u5B50\u3092\u3055\u304C\u305D\u3046\uFF01",
          reveal: `\u8033\u304C\u300C${prev} \u2192 ${next}\u300D\u306B\u304B\u308F\u3063\u305F\u3088\uFF01`
        };
      } else if (kind === "tail") {
        const prev = afterList[ci].tail;
        const next = pick(NAVIAN_TAILS.filter((t) => t !== prev));
        afterList[ci].tail = next;
        change = {
          changedIdx: ci,
          hint: "\u30D2\u30F3\u30C8\uFF1A\u300C\u3057\u3063\u307D\u300D\u304C\u304B\u308F\u3063\u305F\u5B50\u3092\u3055\u304C\u305D\u3046\uFF01",
          reveal: `\u3057\u3063\u307D\u304C\u300C${prev} \u2192 ${next}\u300D\u306B\u304B\u308F\u3063\u305F\u3088\uFF01`
        };
      } else {
        const nextExpr = pick(["surprised", "wink", "sleepy"]);
        afterList[ci].expression = nextExpr;
        change = {
          changedIdx: ci,
          hint: "\u30D2\u30F3\u30C8\uFF1A\u300C\u9854\u306E\u3072\u3087\u3046\u3058\u3087\u3046\u300D\u304C\u304B\u308F\u3063\u305F\u5B50\u3092\u3055\u304C\u305D\u3046\uFF01",
          reveal: "\u9854\u306E\u3072\u3087\u3046\u3058\u3087\u3046\u304C\u304B\u308F\u3063\u305F\u3088\uFF01"
        };
      }
      const cols = cfg.count <= 3 ? 3 : cfg.count === 4 ? 4 : 3;
      const svgSize = cfg.count >= 5 ? 82 : 96;
      let movedToAfter = false;
      container.innerHTML = `
      ${chipHtml(MODE_TAGS.normal.line)}
      <div class="mg-prompt-banner">
        ${modeTagHtml("normal")}<br>
        \u{1F440} \u30CA\u30D3\u30A2\u30F3\u305F\u3061\u306E\u3059\u304C\u305F\u3092 \u3088\u304F\u304A\u307C\u3048\u3066\u306D\uFF01
        <button type="button" class="btn btn-gold btn-sm" id="nc-skip" style="margin-left:10px;">\u304A\u307C\u3048\u305F\uFF01 \u25B6</button>
      </div>
      <div class="nc-progress-track"><div class="nc-progress-fill" id="nc-bar"></div></div>
      <div class="nc-grid" style="grid-template-columns: repeat(${cols}, 1fr);">
        ${beforeList.map(
        (t, i) => `
          <div class="nc-card">
            <span class="nc-num">${i + 1}</span>
            ${renderNavianSvg(t, { size: svgSize, anim: "idle" })}
          </div>
        `
      ).join("")}
      </div>
      <div class="mg-feedback">\u8272\u30FB\u89D2\u30FB\u7FBD\u30FB\u8033\u30FB\u3057\u3063\u307D\u30FB\u9854\u3092\u3088\u304F\u898B\u3066\u304A\u3053\u3046\u266A</div>
    `;
      const barEl = container.querySelector("#nc-bar");
      if (barEl) {
        barEl.style.transition = `width ${cfg.viewMs}ms linear`;
        requestAnimationFrame(() => {
          barEl.style.width = "0%";
        });
      }
      const goCurtain = () => {
        if (destroyed || movedToAfter) return;
        movedToAfter = true;
        audio.playPop();
        container.innerHTML = `
        ${chipHtml("\u3078\u3093\u3057\u3093\u4E2D\u3060\u3088\u2026 \u3069\u3053\u304C\u5909\u308F\u308B\u304B\u3001\u30C9\u30AD\u30C9\u30AD\uFF01")}
        <div class="nc-curtain-card">
          <div style="font-size:44px;">\u2728\u{1FA84}\u2728</div>
          <div style="font-size:20px;font-weight:800;margin-top:8px;">\u30CA\u30D3\u30A2\u30F3\u304C \u3078\u3093\u3057\u3093\u4E2D\u2026</div>
        </div>
      `;
        schedule(showAfterPhase, 750);
      };
      container.querySelector("#nc-skip")?.addEventListener("click", goCurtain);
      schedule(goCurtain, cfg.viewMs);
      function showAfterPhase() {
        let locked = false;
        container.innerHTML = `
        ${chipHtml("\u3055\u3063\u304D\u3068\u304F\u3089\u3079\u3066\u3001\u3069\u3053\u304C\u5909\u308F\u3063\u305F\u304B\u306A\uFF1F")}
        <div class="mg-prompt-banner">
          ${modeTagHtml("normal")}<br>
          \u{1FA84} <strong>\u3069\u3053\u304C \u304B\u308F\u3063\u305F\u304B\u306A\uFF1F</strong> \u304B\u308F\u3063\u305F\u30CA\u30D3\u30A2\u30F3\u3092\u30BF\u30C3\u30D7\u3057\u3088\u3046\uFF01
        </div>
        <div class="nc-grid" style="grid-template-columns: repeat(${cols}, 1fr);" id="nc-after-grid"></div>
        <div class="mg-feedback" id="nc-fb">\u3055\u3063\u304D\u3068\u3061\u304C\u3046\u30CA\u30D3\u30A2\u30F3\u30921\u3072\u304D\u30BF\u30C3\u30D7\u3057\u3066\u306D\uFF01</div>
      `;
        const gridEl = container.querySelector("#nc-after-grid");
        const fbEl = container.querySelector("#nc-fb");
        afterList.forEach((t, i) => {
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = "nv-card-btn nc-card-btn";
          btn.innerHTML = `
          <span class="nc-num">${i + 1}</span>
          ${renderNavianSvg(t, { size: svgSize, anim: "idle" })}
        `;
          btn.addEventListener("click", () => {
            if (destroyed || locked) return;
            const isCorrect = i === change.changedIdx || change.swapIdx !== void 0 && i === change.swapIdx;
            if (isCorrect) {
              locked = true;
              btn.classList.add("found");
              awardPoints();
              audio.playCorrect();
              audio.playNavianCry(t.soundType);
              spawnTapSparkle(btn, "\u2728 \u305B\u3044\u304B\u3044\uFF01", "ok");
              spawnRoundBurst(container, "\u{1FA84}");
              setCheerChip(cheerEl(), detective, `\u307F\u3064\u3051\u305F\u306D\uFF01${change.reveal}`);
              fbEl.textContent = `\u3059\u3054\u3044\u89B3\u5BDF\u529B\uFF01${change.reveal} \u2728`;
              fbEl.style.color = "#2a8551";
              finishRound(1100);
            } else {
              mistakes++;
              audio.playWrong();
              btn.classList.remove("wrong");
              void btn.offsetWidth;
              btn.classList.add("wrong");
              spawnTapSparkle(btn, "\u30D2\u30F3\u30C8\uFF01", "miss");
              setCheerChip(cheerEl(), detective, "\u305D\u306E\u5B50\u306F\u540C\u3058\u3060\u3088\u3002\u3082\u3046\u4E00\u5EA6\u304F\u3089\u3079\u3066\u307F\u3088\u3046\uFF01");
              fbEl.textContent = `\u{1F4A1} ${change.hint}`;
              fbEl.style.color = "#c24545";
            }
          });
          gridEl.appendChild(btn);
        });
      }
    }
    const roomConfigs = [
      { cols: 3, rows: 2, fillCount: 4, navianCount: 2, viewMs: 5200, kinds: ["disappear", "swap-navian"] },
      { cols: 3, rows: 2, fillCount: 5, navianCount: 2, viewMs: 4800, kinds: ["disappear", "swap-navian", "swap-item"] },
      { cols: 4, rows: 2, fillCount: 6, navianCount: 3, viewMs: 4600, kinds: ["disappear", "move", "swap-navian"] },
      { cols: 4, rows: 2, fillCount: 7, navianCount: 3, viewMs: 4300, kinds: ["move", "subtle-trait", "swap-item", "disappear"] },
      { cols: 3, rows: 3, fillCount: 8, navianCount: 3, viewMs: 4e3, kinds: ["move", "subtle-trait", "swap-item"] }
    ];
    function renderSlotContent(entry, svgSize) {
      if (entry.kind === "empty") {
        return `<div class="rm-empty-pad">\u2026</div>`;
      }
      if (entry.kind === "item") {
        return `
        <div class="rm-item-wrap">${entry.item.svg}</div>
        <div class="rm-entry-lbl">${entry.item.label}</div>
      `;
      }
      return `
      <div class="rm-item-wrap">${renderNavianSvg(entry.traits, { size: svgSize, anim: "idle" })}</div>
      <div class="rm-entry-lbl">${entry.navianName}</div>
    `;
    }
    function runRoomRound(idx) {
      const cfg = practice ? { cols: 3, rows: 2, fillCount: 4, navianCount: 2, viewMs: 5600, kinds: ["disappear", "swap-navian"] } : roomConfigs[Math.min(4, Math.max(0, idx))];
      const totalSlots = cfg.cols * cfg.rows;
      const beforeSlots = Array.from({ length: totalSlots }, () => ({ kind: "empty" }));
      const shuffledIdx = Array.from({ length: totalSlots }, (_, i) => i).sort(() => Math.random() - 0.5);
      const navPool = [...NAVIANS].sort(() => Math.random() - 0.5);
      const itemPool = [...ROOM_ITEMS].sort(() => Math.random() - 0.5);
      for (let k = 0; k < cfg.fillCount; k++) {
        const slotIdx = shuffledIdx[k];
        if (k < cfg.navianCount) {
          const nav = navPool[k % navPool.length];
          beforeSlots[slotIdx] = {
            kind: "navian",
            navianName: nav.name,
            traits: { ...nav.traits, expression: "happy" }
          };
        } else {
          const item = itemPool[(k - cfg.navianCount) % itemPool.length];
          beforeSlots[slotIdx] = { kind: "item", item };
        }
      }
      const afterSlots = beforeSlots.map(
        (s) => s.kind === "navian" ? { kind: "navian", navianName: s.navianName, traits: { ...s.traits } } : s.kind === "item" ? { kind: "item", item: s.item } : { kind: "empty" }
      );
      const occupiedIndices = beforeSlots.map((s, i) => s.kind !== "empty" ? i : -1).filter((i) => i >= 0);
      const emptyIndices = beforeSlots.map((s, i) => s.kind === "empty" ? i : -1).filter((i) => i >= 0);
      const navianIndices = beforeSlots.map((s, i) => s.kind === "navian" ? i : -1).filter((i) => i >= 0);
      const itemIndices = beforeSlots.map((s, i) => s.kind === "item" ? i : -1).filter((i) => i >= 0);
      let chosenKind = pick(cfg.kinds);
      if (chosenKind === "move" && emptyIndices.length === 0) chosenKind = "disappear";
      if (chosenKind === "swap-item" && itemIndices.length < 1) chosenKind = "disappear";
      if ((chosenKind === "swap-navian" || chosenKind === "subtle-trait") && navianIndices.length < 1) {
        chosenKind = "disappear";
      }
      const validTargets = /* @__PURE__ */ new Set();
      let revealMsg = "";
      let hintMsg = "";
      if (chosenKind === "disappear") {
        const targetSlot = pick(occupiedIndices);
        const removed = afterSlots[targetSlot];
        const name = removed.kind === "item" ? removed.item.label : removed.kind === "navian" ? removed.navianName : "";
        afterSlots[targetSlot] = { kind: "empty" };
        validTargets.add(targetSlot);
        revealMsg = `\u300C${SPOT_NAMES[targetSlot]}\u300D\u306B\u3044\u305F ${name} \u304C \u3044\u306A\u304F\u306A\u3063\u305F\u3088\uFF01`;
        hintMsg = "\u3069\u3053\u304B1\u304B\u6240\u304C\u300C\u304B\u3089\u3063\u307D\u300D\u306B\u306A\u3063\u3066\u3044\u308B\u3088\uFF01\u3088\u304F\u898B\u307E\u308F\u3057\u3066\u307F\u3088\u3046\uFF01";
      } else if (chosenKind === "move") {
        const fromSlot = pick(occupiedIndices);
        const toSlot = pick(emptyIndices);
        const moved = afterSlots[fromSlot];
        const name = moved.kind === "item" ? moved.item.label : moved.kind === "navian" ? moved.navianName : "";
        afterSlots[toSlot] = moved;
        afterSlots[fromSlot] = { kind: "empty" };
        validTargets.add(fromSlot);
        validTargets.add(toSlot);
        revealMsg = `${name} \u304C\u300C${SPOT_NAMES[fromSlot]}\u300D\u304B\u3089\u300C${SPOT_NAMES[toSlot]}\u300D\u3078 \u304A\u3072\u3063\u3053\u3057\u3057\u305F\u3088\uFF01`;
        hintMsg = "\u3069\u3053\u304B\u306E\u3082\u306E\u304C \u3079\u3064\u306E\u5834\u6240\u306B\u3046\u3054\u3044\u305F\u3088\uFF01";
      } else if (chosenKind === "swap-navian") {
        const nSlot = pick(navianIndices);
        const cur = afterSlots[nSlot];
        if (cur.kind === "navian") {
          const replacement = pick(NAVIANS.filter((n) => n.name !== cur.navianName));
          afterSlots[nSlot] = {
            kind: "navian",
            navianName: replacement.name,
            traits: { ...replacement.traits, expression: "wink" }
          };
          validTargets.add(nSlot);
          revealMsg = `\u300C${SPOT_NAMES[nSlot]}\u300D\u306E\u30CA\u30D3\u30A2\u30F3\u304C\u300C${cur.navianName} \u2192 ${replacement.name}\u300D\u306B\u3044\u308C\u304B\u308F\u3063\u305F\u3088\uFF01`;
          hintMsg = "\u30CA\u30D3\u30A2\u30F3\u304C \u3079\u3064\u306E\u5B50\u306B\u3044\u308C\u304B\u308F\u3063\u3066\u3044\u308B\u5834\u6240\u3092\u3055\u304C\u305D\u3046\uFF01";
        }
      } else if (chosenKind === "swap-item") {
        const iSlot = pick(itemIndices);
        const cur = afterSlots[iSlot];
        if (cur.kind === "item") {
          const usedIds = new Set(
            beforeSlots.filter((s) => s.kind === "item").map((s) => s.item.id)
          );
          const unused = ROOM_ITEMS.filter((it) => !usedIds.has(it.id));
          const nextItem = unused.length > 0 ? pick(unused) : pick(ROOM_ITEMS.filter((it) => it.id !== cur.item.id));
          afterSlots[iSlot] = { kind: "item", item: nextItem };
          validTargets.add(iSlot);
          revealMsg = `\u300C${SPOT_NAMES[iSlot]}\u300D\u306E\u30A2\u30A4\u30C6\u30E0\u304C\u300C${cur.item.label} \u2192 ${nextItem.label}\u300D\u306B\u304B\u308F\u3063\u305F\u3088\uFF01`;
          hintMsg = "\u304A\u3044\u3066\u3042\u308B\u30A2\u30A4\u30C6\u30E0\u304C \u3061\u304C\u3046\u3082\u306E\u306B\u304B\u308F\u3063\u305F\u5834\u6240\u3092\u3055\u304C\u305D\u3046\uFF01";
        }
      } else {
        const nSlot = pick(navianIndices);
        const cur = afterSlots[nSlot];
        if (cur.kind === "navian") {
          const t = createRandomTraits(cur.traits);
          const traitRoll = Math.random();
          if (traitRoll < 0.35) {
            t.horns = pick(NAVIAN_HORNS.filter((h) => h !== cur.traits.horns));
            t.hornColor = "\u3042\u304B";
            revealMsg = `${cur.navianName} \u306E\u300C\u89D2\u306E\u6570\u300D\u304C\u304B\u308F\u3063\u305F\u3088\uFF01`;
            hintMsg = "\u30CA\u30D3\u30A2\u30F3\u306E\u300C\u89D2\u300D\u3084\u300C\u7FBD\u300D\u3084\u300C\u8272\u300D\u3092\u3088\u304F\u898B\u3066\u307F\u3088\u3046\uFF01";
          } else if (traitRoll < 0.7) {
            t.wings = !cur.traits.wings;
            revealMsg = t.wings ? `${cur.navianName} \u306B\u300C\u7FBD\u300D\u304C\u306F\u3048\u305F\u3088\uFF01` : `${cur.navianName} \u306E\u300C\u7FBD\u300D\u304C\u306A\u304F\u306A\u3063\u305F\u3088\uFF01`;
            hintMsg = "\u30CA\u30D3\u30A2\u30F3\u306E\u300C\u7FBD\u300D\u304C\u3042\u308B\u304B\u3069\u3046\u304B\u601D\u3044\u51FA\u3057\u3066\u307F\u3088\u3046\uFF01";
          } else {
            t.mainColor = pick(NAVIAN_COLORS.filter((c) => c !== cur.traits.mainColor));
            revealMsg = `${cur.navianName} \u306E\u300C\u304B\u3089\u3060\u306E\u8272\u300D\u304C\u304B\u308F\u3063\u305F\u3088\uFF01`;
            hintMsg = "\u30CA\u30D3\u30A2\u30F3\u306E\u300C\u304B\u3089\u3060\u306E\u8272\u300D\u304C\u304B\u308F\u3063\u305F\u5B50\u3092\u3055\u304C\u305D\u3046\uFF01";
          }
          afterSlots[nSlot] = { kind: "navian", navianName: cur.navianName, traits: t };
          validTargets.add(nSlot);
        }
      }
      const svgSize = cfg.cols >= 4 || cfg.rows >= 3 ? 52 : 60;
      let movedToDoor = false;
      container.innerHTML = `
      ${chipHtml(MODE_TAGS.room.line)}
      <div class="mg-prompt-banner">
        ${modeTagHtml("room")}<br>
        \u{1F3E0} \u304A\u90E8\u5C4B\u306E\u3088\u3046\u3059\u3092 \u3088\u304F\u304A\u307C\u3048\u3066\u306D\uFF01
        <button type="button" class="btn btn-gold btn-sm" id="rm-skip" style="margin-left:8px;">\u304A\u307C\u3048\u305F\uFF01 \u25B6</button>
      </div>
      <div class="nc-progress-track"><div class="nc-progress-fill" id="rm-bar"></div></div>
      <div class="rm-room">
        <div class="rm-room-roof">\u{1F56F}\uFE0F \u3075\u3057\u304E\u306A\u304A\u90E8\u5C4B \u{1FA9F}</div>
        <div class="rm-grid" style="grid-template-columns: repeat(${cfg.cols}, 1fr);">
          ${beforeSlots.map(
        (entry, i) => `
            <div class="rm-spot${entry.kind === "empty" ? " is-empty" : ""}">
              <span class="rm-spot-name">${SPOT_NAMES[i]}</span>
              ${renderSlotContent(entry, svgSize)}
            </div>
          `
      ).join("")}
        </div>
      </div>
      <div class="mg-feedback">\u3060\u308C\u304C\u30FB\u306A\u306B\u304C\u30FB\u3069\u3053\u306B\u3044\u308B\u304B \u3057\u3063\u304B\u308A\u30C1\u30A7\u30C3\u30AF\u3057\u3088\u3046\u266A</div>
    `;
      const barEl = container.querySelector("#rm-bar");
      if (barEl) {
        barEl.style.transition = `width ${cfg.viewMs}ms linear`;
        requestAnimationFrame(() => {
          barEl.style.width = "0%";
        });
      }
      const closeDoor = () => {
        if (destroyed || movedToDoor) return;
        movedToDoor = true;
        audio.playPop();
        container.innerHTML = `
        ${chipHtml("\u3068\u3073\u3089\u304C\u9589\u307E\u3063\u305F\u3088\u2026 \u3069\u3093\u306A\u304A\u90E8\u5C4B\u3060\u3063\u305F\u304B\u306A\uFF1F")}
        <div class="mg-prompt-banner">\u{1F6AA} \u3068\u3073\u3089\u304C \u3057\u307E\u308B\u3088\u2026 \u3069\u3093\u306A\u304A\u90E8\u5C4B\u3060\u3063\u305F\u304B\u601D\u3044\u3060\u305D\u3046\uFF01</div>
        <div class="rm-door-stage">
          <div class="rm-door-panel rm-door-left">\u{1F6AA}</div>
          <div class="rm-door-center-badge">
            <div style="font-size:34px;">\u2728\u{1F5DD}\uFE0F\u2728</div>
            <div>\u3059\u3053\u3057\u3060\u3051 \u307E\u3063\u3066\u3066\u306D\u2026</div>
          </div>
          <div class="rm-door-panel rm-door-right">\u{1F6AA}</div>
        </div>
      `;
        schedule(reopenRoom, 920);
      };
      container.querySelector("#rm-skip")?.addEventListener("click", closeDoor);
      schedule(closeDoor, cfg.viewMs);
      function reopenRoom() {
        if (destroyed) return;
        audio.playSwitchBanner();
        let locked = false;
        container.innerHTML = `
        ${chipHtml("\u3068\u3073\u3089\u304C\u958B\u3044\u305F\u3088\uFF01\u3055\u3063\u304D\u3068\u304F\u3089\u3079\u3066\u307F\u3088\u3046\uFF01")}
        <div class="mg-prompt-banner">
          ${modeTagHtml("room")}<br>
          \u{1F50E} <strong>\u3068\u3073\u3089\u304C\u3072\u3089\u3044\u305F\uFF01\u3069\u3053\u304C \u304B\u308F\u3063\u305F\u304B\u306A\uFF1F</strong> \u304B\u308F\u3063\u305F\u5834\u6240\u3092\u30BF\u30C3\u30D7\u3057\u3088\u3046\uFF01
        </div>
        <div class="rm-room">
          <div class="rm-room-roof">\u{1F56F}\uFE0F \u3055\u3063\u304D\u306E\u304A\u90E8\u5C4B\u3068\u304F\u3089\u3079\u3066\u307F\u3088\u3046\uFF01 \u{1FA9F}</div>
          <div class="rm-grid" style="grid-template-columns: repeat(${cfg.cols}, 1fr);" id="rm-after-grid"></div>
        </div>
        <div class="mg-feedback" id="rm-fb">\u3044\u306A\u304F\u306A\u3063\u305F\u30FB\u3046\u3054\u3044\u305F\u30FB\u3059\u304C\u305F\u304C\u5909\u308F\u3063\u305F\u5834\u6240\u30921\u3064\u30BF\u30C3\u30D7\u3057\u3066\u306D\uFF01</div>
      `;
        const gridEl = container.querySelector("#rm-after-grid");
        const fbEl = container.querySelector("#rm-fb");
        afterSlots.forEach((entry, i) => {
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = `rm-spot rm-spot-btn${entry.kind === "empty" ? " is-empty" : ""}`;
          btn.innerHTML = `
          <span class="rm-spot-name">${SPOT_NAMES[i]}</span>
          ${renderSlotContent(entry, svgSize)}
        `;
          btn.addEventListener("click", () => {
            if (destroyed || locked) return;
            if (validTargets.has(i)) {
              locked = true;
              btn.classList.add("found");
              awardPoints();
              audio.playCorrect();
              spawnTapSparkle(btn, "\u2728 \u307F\u3064\u3051\u305F\uFF01", "ok");
              spawnRoundBurst(container, "\u{1F5DD}\uFE0F");
              setCheerChip(cheerEl(), detective, `\u5927\u305B\u3044\u304B\u3044\uFF01${revealMsg}`);
              fbEl.textContent = `\u5927\u305B\u3044\u304B\u3044\uFF01${revealMsg} \u2728`;
              fbEl.style.color = "#2a8551";
              finishRound(1200);
            } else {
              mistakes++;
              audio.playWrong();
              btn.classList.remove("wrong");
              void btn.offsetWidth;
              btn.classList.add("wrong");
              spawnTapSparkle(btn, "\u3053\u3053\u306F\u540C\u3058\uFF01", "miss");
              setCheerChip(cheerEl(), detective, "\u305D\u3053\u306F\u540C\u3058\u3060\u3088\u3002\u3082\u3046\u4E00\u5EA6\u898B\u307E\u308F\u3057\u3066\u307F\u3088\u3046\uFF01");
              fbEl.textContent = `\u{1F4A1} ${hintMsg}`;
              fbEl.style.color = "#c24545";
            }
          });
          gridEl.appendChild(btn);
        });
      }
    }
    const darkConfigs = [
      { cols: 3, rows: 2, navianCount: 2, flashMs: 1850, lightRadiusPct: 75, sweepZones: 1, allowCountQ: true, allowColorCountQ: false },
      { cols: 3, rows: 2, navianCount: 3, flashMs: 1350, lightRadiusPct: 62, sweepZones: 1, allowCountQ: true, allowColorCountQ: false },
      { cols: 3, rows: 3, navianCount: 4, flashMs: 1100, lightRadiusPct: 48, sweepZones: 2, allowCountQ: true, allowColorCountQ: true },
      { cols: 3, rows: 3, navianCount: 5, flashMs: 880, lightRadiusPct: 40, sweepZones: 2, allowCountQ: true, allowColorCountQ: true },
      { cols: 4, rows: 3, navianCount: 6, flashMs: 700, lightRadiusPct: 34, sweepZones: 2, allowCountQ: true, allowColorCountQ: true }
    ];
    function runDarkRound(idx) {
      const cfg = practice ? { cols: 2, rows: 2, navianCount: 2, flashMs: 2100, lightRadiusPct: 85, sweepZones: 1, allowCountQ: false, allowColorCountQ: false } : darkConfigs[Math.min(4, Math.max(0, idx))];
      const totalSpots = cfg.cols * cfg.rows;
      const spotIndices = Array.from({ length: totalSpots }, (_, i) => i).sort(() => Math.random() - 0.5);
      const chosenSpots = spotIndices.slice(0, cfg.navianCount);
      const askCount = cfg.allowCountQ && round % 2 === 1;
      const pool = [...NAVIANS].sort(() => Math.random() - 0.5);
      const occupants = /* @__PURE__ */ new Map();
      chosenSpots.forEach((spot, i) => {
        occupants.set(spot, pool[i % pool.length]);
      });
      const targetSpot = chosenSpots[0];
      const targetNav = occupants.get(targetSpot);
      let qType = "where";
      const targetColor = targetNav.traits.mainColor;
      if (askCount) {
        qType = cfg.allowColorCountQ && Math.random() < 0.55 ? "count-color" : "count-total";
      }
      const colorCount = [...occupants.values()].filter((n) => n.traits.mainColor === targetColor).length;
      const svgSize = cfg.cols >= 4 ? 54 : 64;
      container.innerHTML = `
      ${chipHtml(MODE_TAGS.dark.line)}
      <div class="mg-prompt-banner dk-banner" id="dk-banner">
        ${modeTagHtml("dark")}<br>
        \u{1F526} \u3044\u307E\u304B\u3089\u30E9\u30A4\u30C8\u304C\u5149\u308B\u3088\uFF01\u6D1E\u7A9F\u306E\u4E2D\u306E\u30CA\u30D3\u30A2\u30F3\u3092 \u3088\u304F\u898B\u3066\u304A\u307C\u3048\u3088\u3046\uFF01
      </div>
      <div class="dk-cave" id="dk-cave">
        <div class="dk-grid" style="grid-template-columns: repeat(${cfg.cols}, 1fr);" id="dk-grid"></div>
        <div class="dk-darkness" id="dk-darkness"></div>
      </div>
      <div id="dk-answer-row" class="dk-answer-row"></div>
      <div class="mg-feedback" id="dk-fb">\u30E9\u30A4\u30C8\u304C \u4E00\u77AC\u3060\u3051\u7167\u3089\u3059\u304B\u3089 \u96C6\u4E2D\u3057\u3066\u898B\u3066\u3066\u306D\uFF01\u2728</div>
    `;
      const gridEl = container.querySelector("#dk-grid");
      const darkEl = container.querySelector("#dk-darkness");
      const bannerEl = container.querySelector("#dk-banner");
      const answerRow = container.querySelector("#dk-answer-row");
      const fbEl = container.querySelector("#dk-fb");
      const spotButtons = [];
      for (let i = 0; i < totalSpots; i++) {
        const nav = occupants.get(i);
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "dk-spot-btn";
        btn.innerHTML = nav ? `<div class="dk-nav-inner">${renderNavianSvg(nav.traits, { size: svgSize, anim: "idle" })}</div>` : `<div class="dk-rock-inner">\u{1FAA8}</div>`;
        gridEl.appendChild(btn);
        spotButtons.push(btn);
      }
      const setSpotVis = (visible) => {
        spotButtons.forEach((b) => {
          b.classList.toggle("is-hidden", !visible);
        });
      };
      const flashCave = (onDone) => {
        setSpotVis(true);
        if (cfg.sweepZones === 1) {
          darkEl.style.background = `radial-gradient(circle at 50% 50%, rgba(255,248,200,0.06) 0%, rgba(18,22,42,0.12) ${cfg.lightRadiusPct}%, rgba(10,12,26,0.94) 100%)`;
          darkEl.classList.add("lit");
          audio.playChirp();
          schedule(() => {
            darkEl.style.background = "";
            darkEl.classList.remove("lit");
            setSpotVis(false);
            onDone();
          }, cfg.flashMs);
        } else {
          darkEl.style.background = `radial-gradient(circle at 28% 50%, rgba(255,248,200,0.05) 0%, rgba(18,22,42,0.12) ${cfg.lightRadiusPct}%, rgba(10,12,26,0.96) 82%)`;
          darkEl.classList.add("lit");
          audio.playChirp();
          schedule(() => {
            darkEl.style.background = `radial-gradient(circle at 74% 50%, rgba(255,248,200,0.05) 0%, rgba(18,22,42,0.12) ${cfg.lightRadiusPct}%, rgba(10,12,26,0.96) 82%)`;
            audio.playPop();
            schedule(() => {
              darkEl.style.background = "";
              darkEl.classList.remove("lit");
              setSpotVis(false);
              onDone();
            }, cfg.flashMs);
          }, cfg.flashMs);
        }
      };
      setSpotVis(false);
      schedule(() => {
        flashCave(enterQuestionPhase);
      }, 550);
      function enterQuestionPhase() {
        if (destroyed) return;
        let locked = false;
        if (qType === "where") {
          bannerEl.innerHTML = `
          ${modeTagHtml("dark")}<br>
          <span class="shf-target-chip">
            ${renderNavianSvg(targetNav.traits, { size: 44, anim: "idle" })}
            <span><strong>${targetNav.name}</strong></span>
          </span>
          <span>\u{1F526} \u3055\u3063\u304D\u300C${targetNav.name}\u300D\u306F \u3069\u3053\u306B\u3044\u305F\u304B\u306A\uFF1F</span>
          ${practice ? `<button type="button" class="btn btn-gold btn-sm" id="dk-peek">\u{1F526} \u30C1\u30E9\u30C3\u3068\u7167\u3089\u3059</button>` : ""}
        `;
          fbEl.textContent = "\u6697\u3084\u307F\u306E\u6D1E\u7A9F\u306E\u306A\u304B\u304B\u3089\u3001\u3044\u305F\u5834\u6240\u3092\u30BF\u30C3\u30D7\u3057\u3088\u3046\uFF01";
          fbEl.style.color = "#473221";
          container.querySelector("#dk-peek")?.addEventListener("click", () => {
            if (destroyed || locked) return;
            flashCave(() => {
            });
          });
          spotButtons.forEach((btn, i) => {
            btn.classList.add("is-clickable");
            btn.addEventListener("click", () => {
              if (destroyed || locked) return;
              if (i === targetSpot) {
                locked = true;
                setSpotVis(true);
                darkEl.classList.add("lit");
                darkEl.style.background = "rgba(255,255,255,0.02)";
                btn.classList.add("found");
                awardPoints();
                audio.playCorrect();
                audio.playNavianCry(targetNav.traits.soundType);
                spawnTapSparkle(btn, "\u{1F526} \u307F\u3064\u3051\u305F\uFF01", "ok");
                spawnRoundBurst(container, "\u{1F526}");
                setCheerChip(cheerEl(), detective, `\u3059\u3054\u3044\u8A18\u61B6\u529B\uFF01\u300C${targetNav.name}\u300D\u306F \u305D\u3053\u306B\u3044\u305F\u306D\uFF01`);
                fbEl.textContent = `\u3059\u3054\u3044\u8A18\u61B6\u529B\uFF01\u300C${targetNav.name}\u300D\u306F \u305D\u3053\u306B\u3044\u305F\u306D\uFF01\u2728`;
                fbEl.style.color = "#2a8551";
                finishRound(1150);
              } else {
                mistakes++;
                audio.playWrong();
                btn.classList.remove("wrong");
                void btn.offsetWidth;
                btn.classList.add("wrong");
                const wasHere = occupants.get(i);
                spawnTapSparkle(btn, wasHere ? `${wasHere.name}\u3060\u3063\u305F` : "\u3044\u306A\u3044\u3088", "miss");
                const targetRow = Math.floor(targetSpot / cfg.cols) + 1;
                setCheerChip(cheerEl(), detective, "\u305D\u3053\u3058\u3083\u306A\u3044\u307F\u305F\u3044\u3002\u5149\u3063\u305F\u5834\u9762\u3092\u601D\u3044\u3060\u305D\u3046\uFF01");
                fbEl.textContent = `\u{1F4A1} \u30D2\u30F3\u30C8\uFF1A\u4E0A\u304B\u3089 ${targetRow}\u3060\u3093\u3081 \u306E\u3042\u305F\u308A\u3092\u601D\u3044\u3060\u3057\u3066\u307F\u3088\u3046\uFF01`;
                fbEl.style.color = "#c24545";
              }
            });
          });
        } else {
          const expectedCount = qType === "count-total" ? cfg.navianCount : colorCount;
          const promptText = qType === "count-total" ? "\u{1F526} \u6D1E\u7A9F\u306E\u4E2D\u306B \u30CA\u30D3\u30A2\u30F3\u306F\u300C\u305C\u3093\u3076\u3067 \u306A\u3093\u3073\u304D\u300D\u3044\u305F\u304B\u306A\uFF1F" : `\u{1F526} \u300C${targetColor}\u3044\u308D\u300D\u306E\u30CA\u30D3\u30A2\u30F3\u306F \u306A\u3093\u3073\u304D \u3044\u305F\u304B\u306A\uFF1F`;
          bannerEl.innerHTML = `
          ${modeTagHtml("dark")}<br>
          <span>${promptText}</span>
          ${practice ? `<button type="button" class="btn btn-gold btn-sm" id="dk-peek">\u{1F526} \u30C1\u30E9\u30C3\u3068\u7167\u3089\u3059</button>` : ""}
        `;
          fbEl.textContent = "\u4E0B\u306E\u6570\u5B57\u30DC\u30BF\u30F3\u304B\u3089 \u3048\u3089\u3093\u3067\u306D\uFF01";
          fbEl.style.color = "#473221";
          container.querySelector("#dk-peek")?.addEventListener("click", () => {
            if (destroyed || locked) return;
            flashCave(() => {
            });
          });
          const opts = /* @__PURE__ */ new Set([expectedCount]);
          const minOpt = qType === "count-color" ? 0 : 1;
          const maxOpt = Math.max(expectedCount + 2, cfg.navianCount + 1);
          while (opts.size < 4) {
            opts.add(minOpt + Math.floor(Math.random() * (maxOpt - minOpt + 1)));
          }
          const sortedOpts = [...opts].sort((a, b) => a - b);
          sortedOpts.forEach((num) => {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "btn btn-sky dk-count-btn";
            btn.textContent = `${num} \u3072\u304D`;
            btn.addEventListener("click", () => {
              if (destroyed || locked) return;
              if (num === expectedCount) {
                locked = true;
                setSpotVis(true);
                darkEl.classList.add("lit");
                darkEl.style.background = "rgba(255,255,255,0.02)";
                btn.classList.add("btn-emerald");
                awardPoints();
                audio.playCorrect();
                spawnTapSparkle(btn, "\u2728 \u305B\u3044\u304B\u3044\uFF01", "ok");
                spawnRoundBurst(container, "\u{1F526}");
                setCheerChip(cheerEl(), detective, `\u5927\u305B\u3044\u304B\u3044\uFF01\u3053\u305F\u3048\u306F\u300C${expectedCount}\u3072\u304D\u300D\u3060\u3063\u305F\u3088\uFF01`);
                fbEl.textContent = `\u5927\u305B\u3044\u304B\u3044\uFF01\u3053\u305F\u3048\u306F\u300C${expectedCount}\u3072\u304D\u300D\u3060\u3063\u305F\u3088\uFF01\u2728`;
                fbEl.style.color = "#2a8551";
                finishRound(1150);
              } else {
                mistakes++;
                audio.playWrong();
                spawnTapSparkle(btn, "\u304A\u3057\u3044\uFF01", "miss");
                setCheerChip(cheerEl(), detective, "\u304A\u3057\u3044\uFF01\u3082\u3046\u4E00\u5EA6\u3001\u5149\u3063\u305F\u5834\u9762\u3092\u601D\u3044\u3060\u305D\u3046\uFF01");
                fbEl.textContent = num < expectedCount ? "\u{1F4A1} \u3082\u3046\u5C11\u3057 \u305F\u304F\u3055\u3093 \u3044\u305F\u3088\uFF01" : "\u{1F4A1} \u3082\u3046\u5C11\u3057 \u3059\u304F\u306A\u304B\u3063\u305F\u304B\u3082\uFF01";
                fbEl.style.color = "#c24545";
              }
            });
            answerRow.appendChild(btn);
          });
        }
      }
    }
    runRound();
    return {
      destroy() {
        destroyed = true;
        timers.forEach((id) => clearTimeout(id));
      }
    };
  }

  // src/games/navian-hashi.ts
  var PUZZLES_BY_LEVEL = [
    // Lv.1: length 4, simple wood planks
    [
      {
        gapLen: 4,
        rockSlots: [],
        needsSturdy: false,
        parts: [
          { id: "p1", kind: "wood", len: 2, label: "2\u30DE\u30B9\u677F", icon: "\u{1FAB5}" },
          { id: "p2", kind: "wood", len: 2, label: "2\u30DE\u30B9\u677F", icon: "\u{1FAB5}" },
          { id: "p3", kind: "wood", len: 1, label: "1\u30DE\u30B9\u677F", icon: "\u{1F7EB}" }
        ],
        hint: "4\u30DE\u30B9\u305C\u3093\u3076\u306B\u677F\u3092\u306A\u3089\u3079\u3088\u3046\uFF01"
      },
      {
        gapLen: 4,
        rockSlots: [],
        needsSturdy: false,
        parts: [
          { id: "p1", kind: "wood", len: 3, label: "3\u30DE\u30B9\u677F", icon: "\u{1FAB5}" },
          { id: "p2", kind: "wood", len: 1, label: "1\u30DE\u30B9\u677F", icon: "\u{1F7EB}" },
          { id: "p3", kind: "wood", len: 2, label: "2\u30DE\u30B9\u677F", icon: "\u{1FAB5}" }
        ],
        hint: "3\u30DE\u30B9\u30681\u30DE\u30B9\u3092\u3042\u308F\u305B\u308B\u30684\u30DE\u30B9\u306B\u306A\u308B\u3088\uFF01"
      }
    ],
    // Lv.2: length 5, exact combination
    [
      {
        gapLen: 5,
        rockSlots: [],
        needsSturdy: false,
        parts: [
          { id: "p1", kind: "wood", len: 3, label: "3\u30DE\u30B9\u677F", icon: "\u{1FAB5}" },
          { id: "p2", kind: "wood", len: 2, label: "2\u30DE\u30B9\u677F", icon: "\u{1FAB5}" },
          { id: "p3", kind: "wood", len: 2, label: "2\u30DE\u30B9\u677F", icon: "\u{1FAB5}" }
        ],
        hint: "3\u30DE\u30B9\u30682\u30DE\u30B9\u3067\u3074\u3063\u305F\u308A5\u30DE\u30B9\uFF01"
      },
      {
        gapLen: 5,
        rockSlots: [],
        needsSturdy: false,
        parts: [
          { id: "p1", kind: "wood", len: 2, label: "2\u30DE\u30B9\u677F", icon: "\u{1FAB5}" },
          { id: "p2", kind: "wood", len: 2, label: "2\u30DE\u30B9\u677F", icon: "\u{1FAB5}" },
          { id: "p3", kind: "wood", len: 1, label: "1\u30DE\u30B9\u677F", icon: "\u{1F7EB}" }
        ],
        hint: "\u3059\u304D\u307E\u304C\u306A\u304F\u306A\u308B\u3088\u3046\u306B \u305C\u3093\u3076\u306E\u677F\u3092\u3064\u306A\u3052\u3088\u3046\uFF01"
      }
    ],
    // Lv.3: length 5-6 + 1 rock obstacle (requires arch!)
    [
      {
        gapLen: 5,
        rockSlots: [2],
        needsSturdy: false,
        parts: [
          { id: "p1", kind: "wood", len: 2, label: "2\u30DE\u30B9\u677F", icon: "\u{1FAB5}" },
          { id: "p2", kind: "arch", len: 1, label: "\u30A2\u30FC\u30C1\u6A4B(\u5CA9OK)", icon: "\u{1F309}" },
          { id: "p3", kind: "wood", len: 2, label: "2\u30DE\u30B9\u677F", icon: "\u{1FAB5}" }
        ],
        hint: "\u{1FAA8} \u5CA9\u306E\u3042\u308B\u5834\u6240\u306B\u306F\u300C\u30A2\u30FC\u30C1\u6A4B\u300D\u3092\u304A\u3053\u3046\uFF01"
      },
      {
        gapLen: 6,
        rockSlots: [3],
        needsSturdy: false,
        parts: [
          { id: "p1", kind: "wood", len: 3, label: "3\u30DE\u30B9\u677F", icon: "\u{1FAB5}" },
          { id: "p2", kind: "arch", len: 2, label: "2\u30DE\u30B9\u30A2\u30FC\u30C1", icon: "\u{1F309}" },
          { id: "p3", kind: "wood", len: 1, label: "1\u30DE\u30B9\u677F", icon: "\u{1F7EB}" }
        ],
        hint: "\u5CA9\u306E\u3046\u3048\u3092\u300C\u30A2\u30FC\u30C1\u6A4B\u300D\u3067\u307E\u305F\u3054\u3046\uFF01"
      }
    ],
    // Lv.4: plump Navian needs sturdy/arch parts + rock
    [
      {
        gapLen: 5,
        rockSlots: [2],
        needsSturdy: true,
        parts: [
          { id: "p1", kind: "sturdy", len: 2, label: "\u3058\u3087\u3046\u3076\u677F(2)", icon: "\u{1F9F1}" },
          { id: "p2", kind: "arch", len: 1, label: "\u30A2\u30FC\u30C1\u6A4B(1)", icon: "\u{1F309}" },
          { id: "p3", kind: "sturdy", len: 2, label: "\u3058\u3087\u3046\u3076\u677F(2)", icon: "\u{1F9F1}" },
          { id: "p4", kind: "wood", len: 2, label: "\u307B\u305D\u3044\u677F(2)", icon: "\u{1FAB5}" }
        ],
        hint: "\u3075\u3063\u304F\u3089\u30CA\u30D3\u30A2\u30F3\u306F\u300C\u3058\u3087\u3046\u3076\u677F\u300D\u304B\u300C\u30A2\u30FC\u30C1\u6A4B\u300D\u3058\u3083\u306A\u3044\u3068\u308F\u305F\u308C\u306A\u3044\u3088\uFF01"
      },
      {
        gapLen: 6,
        rockSlots: [1],
        needsSturdy: true,
        parts: [
          { id: "p1", kind: "arch", len: 2, label: "\u30A2\u30FC\u30C1\u6A4B(2)", icon: "\u{1F309}" },
          { id: "p2", kind: "sturdy", len: 3, label: "\u3058\u3087\u3046\u3076\u677F(3)", icon: "\u{1F9F1}" },
          { id: "p3", kind: "sturdy", len: 1, label: "\u3058\u3087\u3046\u3076\u677F(1)", icon: "\u{1F9F1}" },
          { id: "p4", kind: "wood", len: 3, label: "\u307B\u305D\u3044\u677F(3)", icon: "\u{1FAB5}" }
        ],
        hint: "\u307B\u305D\u3044\u677F\u306F\u3064\u304B\u308F\u305A\u3001\u3058\u3087\u3046\u3076\u677F\u3068\u30A2\u30FC\u30C1\u6A4B\u3067\u3064\u306A\u3054\u3046\uFF01"
      }
    ],
    // Lv.5: length 6-7 + 2 rocks + sturdy constraint
    [
      {
        gapLen: 6,
        rockSlots: [1, 4],
        needsSturdy: true,
        parts: [
          { id: "p1", kind: "arch", len: 2, label: "\u30A2\u30FC\u30C1\u6A4B(2)", icon: "\u{1F309}" },
          { id: "p2", kind: "sturdy", len: 2, label: "\u3058\u3087\u3046\u3076\u677F(2)", icon: "\u{1F9F1}" },
          { id: "p3", kind: "arch", len: 2, label: "\u30A2\u30FC\u30C1\u6A4B(2)", icon: "\u{1F309}" },
          { id: "p4", kind: "wood", len: 2, label: "\u307B\u305D\u3044\u677F(2)", icon: "\u{1FAB5}" }
        ],
        hint: "2\u3064\u306E\u5CA9\u306B\u305D\u308C\u305E\u308C\u300C\u30A2\u30FC\u30C1\u6A4B\u300D\u3092\u304B\u3076\u305B\u3088\u3046\uFF01"
      },
      {
        gapLen: 7,
        rockSlots: [2, 5],
        needsSturdy: false,
        parts: [
          { id: "p1", kind: "wood", len: 2, label: "2\u30DE\u30B9\u677F", icon: "\u{1FAB5}" },
          { id: "p2", kind: "arch", len: 2, label: "\u30A2\u30FC\u30C1\u6A4B(2)", icon: "\u{1F309}" },
          { id: "p3", kind: "wood", len: 1, label: "1\u30DE\u30B9\u677F", icon: "\u{1F7EB}" },
          { id: "p4", kind: "arch", len: 2, label: "\u30A2\u30FC\u30C1\u6A4B(2)", icon: "\u{1F309}" }
        ],
        hint: "\u9577\u30557\u30DE\u30B9\u30682\u3064\u306E\u5CA9\u3092\u305C\u3093\u3076\u30AF\u30EA\u30A2\u3059\u308B\u7D44\u307F\u5408\u308F\u305B\u3092\u898B\u3064\u3051\u3088\u3046\uFF01"
      }
    ]
  ];
  function startNavianHashi(container, level, practice, cb) {
    let destroyed = false;
    const timers = [];
    const effLv = practice ? 1 : Math.min(5, Math.max(1, level));
    const puzzles = PUZZLES_BY_LEVEL[effLv - 1];
    const rounds = practice ? 1 : puzzles.length;
    let round = 0;
    let score = 0;
    let mistakes = 0;
    const maxScore = rounds * 25;
    const schedule = (fn, ms) => {
      const id = window.setTimeout(() => {
        if (!destroyed) fn();
      }, ms);
      timers.push(id);
    };
    function startRound() {
      cb.onStatus(`\u3060\u3044 ${round + 1} \u3082\u3093 / ${rounds}`);
      const puz = puzzles[round % puzzles.length];
      const walker = puz.needsSturdy ? NAVIANS.find((n) => n.traits.bodyShape === "\u3075\u3063\u304F\u3089") ?? NAVIANS[0] : NAVIANS.find((n) => n.landId === "hirameki") ?? NAVIANS[4];
      const requester = getNaviansForMiniGame("hirameki").find((n) => n.id !== walker.id) ?? walker;
      const placed = /* @__PURE__ */ new Map();
      let selectedPartId = puz.parts[0]?.id ?? null;
      let locked = false;
      const getSlotOwner = (slot) => {
        for (const [pid, start] of placed.entries()) {
          const part = puz.parts.find((p) => p.id === pid);
          if (part && slot >= start && slot < start + part.len) return part;
        }
        return null;
      };
      const renderBoard = (feedbackMsg, fbColor = "#7a5c44", walkerStep = -1) => {
        const rockSet = new Set(puz.rockSlots);
        container.innerHTML = `
        <div class="mg-prompt-banner">
          \u{1F309} ${walker.name}\u304C \u3080\u3053\u3046\u5CB8\u3078\u308F\u305F\u308C\u308B\u3088\u3046\u306B \u6A4B\u3092\u304B\u3051\u3088\u3046\uFF01
          ${puz.needsSturdy ? `<span class="hs-cond-pill">\u26A0\uFE0F \u3075\u3063\u304F\u3089\u4F53\u578B\uFF1A\u300C\u3058\u3087\u3046\u3076\u677F\u300D\u304B\u300C\u30A2\u30FC\u30C1\u6A4B\u300D\u304C\u5FC5\u8981\uFF01</span>` : ""}
          ${puz.rockSlots.length > 0 ? `<span class="hs-cond-pill">\u{1FAA8} \u5CA9\u306E\u3046\u3048\u306F\u300C\u30A2\u30FC\u30C1\u6A4B\u300D\u3060\u3051OK\uFF01</span>` : ""}
        </div>
        ${renderNavianCheerChip(requester, `${walker.name}\u3092 \u3080\u3053\u3046\u5CB8\u3078 \u304A\u306D\u304C\u3044\uFF01\u3069\u3093\u306A\u6A4B\u304C\u3044\u3044\u304B\u306A\uFF1F`, "hs-cheer")}
        <div style="display:flex;align-items:center;gap:6px;justify-content:flex-start;margin:2px 0;">
          <img src="${requester.uiIcon}" alt="${requester.name}" style="width:34px;height:34px;object-fit:contain;">
          <span style="font-size:12px;font-weight:800;">\u3044\u3089\u3044\u4EBA\uFF1A${requester.name}\uFF08\u30B9\u30BF\u30FC\u30C8\u3067\u898B\u307E\u3082\u308A\u4E2D\uFF09</span>
        </div>
        <div class="brg-scene">
          <div class="brg-cliff brg-cliff-left">
            ${walkerStep === -1 ? renderNavianSvg(walker.traits, { size: 68, anim: "idle" }) : ""}
            <span class="brg-cliff-lbl">\u30B9\u30BF\u30FC\u30C8</span>
          </div>
          <div class="brg-slots" style="grid-template-columns: repeat(${puz.gapLen}, 1fr);">
            ${Array.from({ length: puz.gapLen }, (_, s) => {
          const owner = getSlotOwner(s);
          const hasRock = rockSet.has(s);
          const isWalkerHere = walkerStep === s;
          const cls = owner ? `brg-slot filled brg-kind-${owner.kind}` : "brg-slot empty";
          return `
                <button type="button" class="${cls}" data-slot="${s}">
                  ${isWalkerHere ? `<div class="brg-walker-on">${renderNavianSvg(walker.traits, { size: 52, anim: "bounce" })}</div>` : ""}
                  <div class="brg-slot-top">${owner ? owner.icon : "\uFF0B"}</div>
                  <div class="brg-slot-num">${s + 1}</div>
                  ${hasRock ? `<div class="brg-rock" title="\u5CA9\u306E\u3057\u3087\u3046\u304C\u3044\u3076\u3064">\u{1FAA8}</div>` : `<div class="brg-water">\u{1F30A}</div>`}
                </button>
              `;
        }).join("")}
          </div>
          <div class="brg-cliff brg-cliff-right">
            ${walkerStep === puz.gapLen ? renderNavianSvg(walker.traits, { size: 68, anim: "bounce", expression: "wink" }) : '<span style="font-size:30px;">\u{1F3C1}</span>'}
            <span class="brg-cliff-lbl">\u30B4\u30FC\u30EB</span>
          </div>
        </div>
        <div class="brg-palette">
          ${puz.parts.map((p) => {
          const isUsed = placed.has(p.id);
          const isSel = selectedPartId === p.id && !isUsed;
          return `
                <button type="button" class="brg-part-btn${isSel ? " selected" : ""}${isUsed ? " used" : ""}" data-part="${p.id}">
                  <span style="font-size:22px;">${p.icon}</span>
                  <span><strong>${p.label}</strong></span>
                  <span class="brg-part-len">${"\u25A0".repeat(p.len)}</span>
                </button>
              `;
        }).join("")}
        </div>
        <div style="margin-top:10px;display:flex;gap:10px;justify-content:center;flex-wrap:wrap;">
          <button type="button" class="btn btn-cream btn-sm" id="brg-reset">\u21A9 \u3084\u308A\u306A\u304A\u3059</button>
          <button type="button" class="btn btn-emerald" id="brg-test">\u{1F43E} \u308F\u305F\u3063\u3066\u307F\u308B\uFF01</button>
        </div>
        <div class="mg-feedback" id="brg-fb" style="color:${fbColor};">${feedbackMsg ?? "\u4E0B\u306E\u30D1\u30FC\u30C4\u3092\u3048\u3089\u3093\u3067\u3001\u6A4B\u306E\u30DE\u30B9\u3092\u30BF\u30C3\u30D7\u3057\u3066\u304A\u3053\u3046\uFF01\uFF08\u7F6E\u3044\u305F\u30D1\u30FC\u30C4\u3092\u30BF\u30C3\u30D7\u3067\u306F\u305A\u305B\u308B\u3088\uFF09"}</div>
      `;
        container.querySelectorAll(".brg-part-btn").forEach((el) => {
          const pid = el.getAttribute("data-part");
          el.addEventListener("click", () => {
            if (destroyed || locked) return;
            audio.playPop();
            if (placed.has(pid)) {
              placed.delete(pid);
            }
            selectedPartId = pid;
            renderBoard("\u304A\u304D\u305F\u3044\u30DE\u30B9\uFF08\u30B9\u30BF\u30FC\u30C8\u5074\uFF09\u3092\u30BF\u30C3\u30D7\u3057\u3066\u306D\uFF01");
          });
        });
        container.querySelectorAll(".brg-slot").forEach((el) => {
          const slot = Number(el.getAttribute("data-slot"));
          el.addEventListener("click", () => {
            if (destroyed || locked) return;
            const existing = getSlotOwner(slot);
            if (existing) {
              audio.playPop();
              placed.delete(existing.id);
              selectedPartId = existing.id;
              renderBoard(`${existing.label} \u3092\u306F\u305A\u3057\u305F\u3088\uFF01`);
              return;
            }
            if (!selectedPartId) {
              renderBoard("\u307E\u305A\u4E0B\u306E\u30D1\u30FC\u30C4\u30921\u3064\u3048\u3089\u3093\u3067\u306D\uFF01", "#b8660b");
              return;
            }
            const part = puz.parts.find((p) => p.id === selectedPartId);
            if (!part) return;
            if (slot + part.len > puz.gapLen) {
              audio.playWrong();
              renderBoard(`\u306F\u307F\u3060\u3057\u3061\u3083\u3046\u3088\u3002\u3042\u3068 ${puz.gapLen - slot} \u30DE\u30B9\u306B\u306F \u3069\u306E\u30D1\u30FC\u30C4\u304C\u5165\u308B\u304B\u306A\uFF1F`, "#c24545");
              return;
            }
            for (let k = 0; k < part.len; k++) {
              if (getSlotOwner(slot + k)) {
                audio.playWrong();
                renderBoard("\u305D\u3053\u306F \u3082\u3046\u30D1\u30FC\u30C4\u304C\u3042\u308B\u3088\u3002\u3042\u3044\u3066\u3044\u308B\u30DE\u30B9\u306F \u3069\u3053\u304B\u306A\uFF1F", "#c24545");
                return;
              }
            }
            audio.playPop();
            placed.set(part.id, slot);
            const nextUnused = puz.parts.find((p) => !placed.has(p.id));
            selectedPartId = nextUnused?.id ?? null;
            renderBoard(`${part.label} \u3092\u304A\u3044\u305F\u3088\uFF01`);
          });
        });
        container.querySelector("#brg-reset")?.addEventListener("click", () => {
          if (destroyed || locked) return;
          audio.playPop();
          placed.clear();
          selectedPartId = puz.parts[0]?.id ?? null;
          renderBoard("\u6A4B\u3092\u30EA\u30BB\u30C3\u30C8\u3057\u305F\u3088\uFF01\u3082\u3046\u3044\u3061\u3069\u304F\u307F\u305F\u3066\u3088\u3046\u266A");
        });
        container.querySelector("#brg-test")?.addEventListener("click", () => {
          if (destroyed || locked) return;
          for (let s = 0; s < puz.gapLen; s++) {
            const owner = getSlotOwner(s);
            if (!owner) {
              mistakes++;
              audio.playWrong();
              renderBoard(`${s + 1}\u3070\u3093\u3081\u306B \u3059\u304D\u307E\u304C\u3042\u308B\u3088\u3002\u3069\u306E\u30D1\u30FC\u30C4\u304C\u5165\u308B\u304B\u306A\uFF1F`, "#c24545");
              return;
            }
            if (rockSet.has(s) && owner.kind !== "arch") {
              mistakes++;
              audio.playWrong();
              renderBoard(`${s + 1}\u3070\u3093\u3081\u306F\u5CA9\u3060\u306D\u3002\u5CA9\u306E\u3046\u3048\u306F \u3069\u306E\u30D1\u30FC\u30C4\u304B\u306A\uFF1F`, "#c24545");
              return;
            }
            if (puz.needsSturdy && owner.kind === "wood") {
              mistakes++;
              audio.playWrong();
              renderBoard(`${s + 1}\u3070\u3093\u3081\u306E\u677F\u306F \u307B\u305D\u3044\u306D\u3002\u3075\u3063\u304F\u3089\u3055\u3093\u306B\u306F \u3069\u306E\u677F\u304C\u5B89\u5FC3\u304B\u306A\uFF1F`, "#c24545");
              return;
            }
          }
          locked = true;
          audio.playNavianCry(walker.traits.soundType);
          for (let step = 0; step <= puz.gapLen; step++) {
            schedule(() => {
              audio.playPop();
              renderBoard(
                step === puz.gapLen ? `\u{1F389} \u308F\u305F\u308C\u305F\u30FC\uFF01${walker.name}\u304C\u5927\u3088\u308D\u3053\u3073\u3057\u3066\u308B\u3088\uFF01\u2728` : "\u30C8\u30B3\u30C8\u30B3\u2026 \u308F\u305F\u3063\u3066\u3044\u308B\u3088\uFF01",
                "#2a8551",
                step
              );
              if (step === puz.gapLen) {
                score += Math.max(12, 25 - mistakes * 4);
                mistakes = 0;
                audio.playCorrect();
                spawnRoundBurst(container, "\u{1F309}");
                round++;
                schedule(() => round >= rounds ? cb.onComplete(score, maxScore) : startRound(), 1e3);
              }
            }, step * 210);
          }
        });
      };
      renderBoard();
    }
    startRound();
    return {
      destroy() {
        destroyed = true;
        timers.forEach((id) => clearTimeout(id));
      }
    };
  }

  // src/games/navian-hunter.ts
  function pick2(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }
  function shuffle3(arr) {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }
  function makeColorRule(c) {
    return {
      dim: "color",
      label: `\u300C${c}\u300D\u3044\u308D`,
      check: (t) => t.mainColor === c,
      mismatchHint: (t) => `\u3053\u306E\u5B50\u306F\u300C${t.mainColor}\u300D\u3044\u308D\u3060\u3088\u3002\u300C${c}\u300D\u3044\u308D\u3092\u3055\u304C\u305D\u3046\uFF01`,
      applyTo: (t) => {
        t.mainColor = c;
      },
      breakOn: (t) => {
        const others = NAVIAN_COLORS.filter((x) => x !== c);
        t.mainColor = pick2(others);
      }
    };
  }
  function makeRedHornsRule(n) {
    return {
      dim: "horns",
      label: `\u3042\u304B\u3044\u89D2\u304C${n}\u672C`,
      check: (t) => t.horns === n && t.hornColor === "\u3042\u304B",
      mismatchHint: (t) => {
        if (t.horns !== n) return `\u3053\u306E\u5B50\u306F\u89D2\u304C${t.horns}\u672C\u3060\u3088\u3002\u89D2\u304C${n}\u672C\u306E\u5B50\u3092\u3055\u304C\u305D\u3046\uFF01`;
        return `\u89D2\u306F${n}\u672C\u3060\u3051\u3069\u300C${t.hornColor}\u300D\u3044\u308D\u3060\u3088\u3002\u3042\u304B\u3044\u89D2\u306E\u5B50\u3092\u3055\u304C\u305D\u3046\uFF01`;
      },
      applyTo: (t) => {
        t.horns = n;
        t.hornColor = "\u3042\u304B";
      },
      breakOn: (t) => {
        if (Math.random() < 0.65) {
          const others = NAVIAN_HORNS.filter((h) => h !== n);
          t.horns = pick2(others);
        } else {
          t.horns = n;
          t.hornColor = Math.random() < 0.5 ? "\u304D\u3044\u308D" : "\u3057\u308D";
        }
      }
    };
  }
  function makeWingsRule(hasWings) {
    return {
      dim: "wings",
      label: hasWings ? "\u7FBD\u304C\u3042\u308B" : "\u7FBD\u304C\u306A\u3044",
      check: (t) => t.wings === hasWings,
      mismatchHint: (t) => t.wings ? "\u3053\u306E\u5B50\u306B\u306F\u7FBD\u304C\u3042\u308B\u3088\uFF01\u7FBD\u304C\u306A\u3044\u5B50\u3092\u3055\u304C\u305D\u3046\uFF01" : "\u3053\u306E\u5B50\u306B\u306F\u7FBD\u304C\u306A\u3044\u3088\uFF01\u7FBD\u304C\u3042\u308B\u5B50\u3092\u3055\u304C\u305D\u3046\uFF01",
      applyTo: (t) => {
        t.wings = hasWings;
      },
      breakOn: (t) => {
        t.wings = !hasWings;
      }
    };
  }
  function makeEarsRule(ears) {
    const lbl = ears === "\u306A\u3057" ? "\u8033\u304C\u306A\u3044" : `${ears}\u8033\u304C\u3042\u308B`;
    return {
      dim: "ears",
      label: lbl,
      check: (t) => t.ears === ears,
      mismatchHint: (t) => `\u3053\u306E\u5B50\u306E\u8033\u306F\u300C${t.ears}\u300D\u3060\u3088\u3002${lbl}\u5B50\u3092\u3055\u304C\u305D\u3046\uFF01`,
      applyTo: (t) => {
        t.ears = ears;
      },
      breakOn: (t) => {
        t.ears = pick2(NAVIAN_EARS.filter((e) => e !== ears));
      }
    };
  }
  function makeTailRule(tail) {
    const lbl = tail === "\u306A\u3057" ? "\u3057\u3063\u307D\u304C\u306A\u3044" : `${tail}\u306E\u3057\u3063\u307D`;
    return {
      dim: "tail",
      label: lbl,
      check: (t) => t.tail === tail,
      mismatchHint: (t) => `\u3053\u306E\u5B50\u306E\u3057\u3063\u307D\u306F\u300C${t.tail}\u300D\u3060\u3088\u3002${lbl}\u306E\u5B50\u3092\u3055\u304C\u305D\u3046\uFF01`,
      applyTo: (t) => {
        t.tail = tail;
      },
      breakOn: (t) => {
        t.tail = pick2(NAVIAN_TAILS.filter((x) => x !== tail));
      }
    };
  }
  function makeShapeRule(shape) {
    return {
      dim: "shape",
      label: `\u300C${shape}\u300D\u306E\u304B\u3089\u3060`,
      check: (t) => t.bodyShape === shape,
      mismatchHint: (t) => `\u3053\u306E\u5B50\u306F\u300C${t.bodyShape}\u300D\u306E\u5F62\u3060\u3088\u3002\u300C${shape}\u300D\u3092\u3055\u304C\u305D\u3046\uFF01`,
      applyTo: (t) => {
        t.bodyShape = shape;
      },
      breakOn: (t) => {
        t.bodyShape = pick2(NAVIAN_SHAPES.filter((s) => s !== shape));
      }
    };
  }
  function pickDistinctRules(count) {
    const pool = shuffle3([
      makeColorRule(pick2(NAVIAN_COLORS)),
      makeRedHornsRule(2),
      makeRedHornsRule(1),
      makeWingsRule(true),
      makeWingsRule(false),
      makeEarsRule("\u5927\u304D\u3044"),
      makeEarsRule(pick2(NAVIAN_EARS)),
      makeTailRule("\u3057\u307E\u6A21\u69D8"),
      makeTailRule("\u9577\u3044"),
      makeShapeRule(pick2(NAVIAN_SHAPES))
    ]);
    const chosen = [];
    const usedDims = /* @__PURE__ */ new Set();
    for (const r of pool) {
      if (chosen.length >= count) break;
      if (usedDims.has(r.dim)) continue;
      usedDims.add(r.dim);
      chosen.push(r);
    }
    return chosen;
  }
  function startNavianHunter(container, level, practice, cb) {
    let destroyed = false;
    const timers = [];
    const configs = [
      // Lv.1: 6体・1特徴・1ひき (現行通り)
      { cols: 3, total: 6, targets: 1, ruleCount: 1, lookalike: false, tilt: false, rounds: 3, modes: ["normal"] },
      // Lv.2: 9体・2ひき (現行通り)
      { cols: 3, total: 9, targets: 2, ruleCount: 1, lookalike: false, tilt: false, rounds: 3, modes: ["normal"] },
      // Lv.3: 12体・そっくり登場 ＋ かくれモード (しげみ隠れ・反転) が交互に混ざる
      { cols: 4, total: 12, targets: 2, ruleCount: 1, lookalike: true, tilt: false, rounds: 4, modes: ["normal", "kakure"] },
      // Lv.4: 2特徴の複合条件 (例: 青くて羽あり)・12体。かくれも時々
      { cols: 4, total: 12, targets: 2, ruleCount: 2, lookalike: true, tilt: false, rounds: 4, modes: ["normal", "normal", "kakure"] },
      // Lv.5: 16体・傾き/反転あり ＋ おたからモード (覆いをめくる・ターゲット2種類) が交互
      { cols: 4, total: 16, targets: 3, ruleCount: 2, lookalike: true, tilt: true, rounds: 4, modes: ["normal", "otakara"] }
    ];
    const cfg = practice ? { cols: 3, total: 6, targets: 1, ruleCount: 1, lookalike: false, tilt: false, rounds: 2, modes: ["normal"] } : configs[Math.min(4, Math.max(0, level - 1))];
    const forest = getNaviansForMiniGame("mitsukeru");
    const requester = forest[Math.max(0, level - 1) % forest.length] ?? forest[0];
    const buddy = forest[(Math.max(0, level - 1) + 3) % forest.length] ?? requester;
    let round = 0;
    let score = 0;
    const maxScore = cfg.rounds * 25;
    const schedule = (fn, ms) => {
      const id = window.setTimeout(() => {
        if (!destroyed) fn();
      }, ms);
      timers.push(id);
    };
    function startRound() {
      const mode = cfg.modes[round % cfg.modes.length];
      cb.onStatus(`\u3060\u3044 ${round + 1} \u3082\u3093 / ${cfg.rounds}`);
      const isOtakara = mode === "otakara";
      const rules = isOtakara ? pickDistinctRules(2) : pickDistinctRules(cfg.ruleCount);
      const targetsPerRule = isOtakara ? 2 : cfg.targets;
      const totalTargets = isOtakara ? targetsPerRule * rules.length : cfg.targets;
      const promptText = isOtakara ? rules.map((r) => `${r.label} \u5B50`).join(" \u3068 ") : rules.map((r) => r.label).join(" \u3067 ");
      const baseTemplate = createRandomTraits();
      rules.forEach((r) => r.applyTo(baseTemplate));
      const cells = [];
      const mkTransform = () => {
        if (cfg.tilt) {
          return { rotate: Math.round((Math.random() - 0.5) * 26), flipX: Math.random() < 0.5 };
        }
        if (mode === "kakure") {
          return { rotate: 0, flipX: Math.random() < 0.35 };
        }
        return { rotate: 0, flipX: false };
      };
      const targetGroups = isOtakara ? rules.map((_, ri) => ri) : [0];
      for (const ri of targetGroups) {
        const n = isOtakara ? targetsPerRule : cfg.targets;
        for (let i = 0; i < n; i++) {
          const t = createRandomTraits({ expression: pick2(["happy", "wink", "surprised"]) });
          if (isOtakara) {
            rules[ri].applyTo(t);
            const other = rules[1 - ri];
            if (other.check(t)) other.breakOn(t);
          } else {
            rules.forEach((r) => r.applyTo(t));
          }
          cells.push({
            traits: t,
            ruleIdx: isOtakara ? ri : 0,
            ...mkTransform(),
            bush: false,
            covered: isOtakara
          });
        }
      }
      let guard = 0;
      while (cells.length < cfg.total && guard < 300) {
        guard++;
        const t = cfg.lookalike && !isOtakara ? { ...baseTemplate, expression: pick2(["happy", "wink", "sleepy"]) } : createRandomTraits({ expression: pick2(["happy", "wink"]) });
        if (isOtakara) {
          rules.forEach((r) => {
            if (r.check(t)) r.breakOn(t);
          });
          if (rules.some((r) => r.check(t))) continue;
        } else {
          pick2(rules).breakOn(t);
          if (rules.every((r) => r.check(t))) continue;
        }
        cells.push({ traits: t, ruleIdx: -1, ...mkTransform(), bush: false, covered: isOtakara });
      }
      if (mode === "kakure") {
        cells.forEach((c) => {
          c.bush = Math.random() < 0.55;
        });
        const targetCells = cells.filter((c) => c.ruleIdx >= 0);
        if (targetCells.length > 0 && !targetCells.some((c) => c.bush)) {
          targetCells[0].bush = true;
        }
      }
      const board = shuffle3(cells);
      const svgSize = cfg.total >= 16 ? 68 : cfg.total >= 12 ? 76 : 88;
      const foundByRule = rules.map(() => 0);
      let foundTotal = 0;
      let mistakes = 0;
      let locked = false;
      const modeTag = mode === "kakure" ? '<span class="nv-hunter-tag">\u{1F33F} \u304B\u304F\u308C\u30E2\u30FC\u30C9</span>' : mode === "otakara" ? '<span class="nv-hunter-tag">\u{1F381} \u304A\u305F\u304B\u3089\u30E2\u30FC\u30C9</span>' : '<span class="nv-hunter-tag">\u{1F50E} \u304A\u3060\u3044</span>';
      const promptLine = isOtakara ? `<strong>${promptText}</strong> \u3092 <strong>${targetsPerRule}\u3072\u304D\u305A\u3064</strong> \u3081\u304F\u3063\u3066\u3055\u304C\u305D\u3046\uFF01` : `<strong>${promptText}</strong> \u30CA\u30D3\u30A2\u30F3\u3092 <strong>${cfg.targets}\u3072\u304D</strong> \u3055\u304C\u305D\u3046\uFF01`;
      const firstLine = mode === "kakure" ? "\u304B\u304F\u308C\u30E2\u30FC\u30C9\u3060\u3088\uFF01\u3057\u3052\u307F\u306B\u96A0\u308C\u305F\u5B50\u3082 \u3088\u304F\u898B\u3066\u3055\u304C\u3057\u3066\u306D\u{1F33F}" : mode === "otakara" ? "\u304A\u305F\u304B\u3089\u30E2\u30FC\u30C9\uFF01\u30DE\u30B9\u3092\u3081\u304F\u3063\u3066 2\u7A2E\u985E\u306E\u5B50\u3092\u3055\u304C\u305D\u3046\u{1F381}" : "\u304A\u3060\u3044\u306E\u5B50\u3092\u3055\u304C\u3057\u3066\u307B\u3057\u3044\u306A\uFF01\u89D2\u30FB\u8033\u30FB\u7FBD\u30FB\u3057\u3063\u307D\u30FB\u8272\u3092\u3088\u304F\u898B\u3066\u306D\u266A";
      container.innerHTML = `
      <div class="mg-prompt-banner nv-hunter-banner">
        ${modeTag}
        <span class="nv-hunter-prompt">${promptLine}</span>
      </div>
      ${renderNavianCheerChip(requester, firstLine, "nh-cheer")}
      <div class="nv-hunter-board" style="grid-template-columns: repeat(${cfg.cols}, 1fr);"></div>
      <div class="mg-feedback" id="nh-fb">${mode === "otakara" ? "\u{1F381} \u30DE\u30B9\u3092\u30BF\u30C3\u30D7\u3057\u3066 \u3081\u304F\u3063\u3066\u307F\u3088\u3046\uFF01\u3060\u308C\u304C\u96A0\u308C\u3066\u308B\u304B\u306A\uFF1F" : mode === "kakure" ? "\u{1F33F} \u3057\u3052\u307F\u306E\u5411\u3053\u3046\u3082 \u3088\u304F\u304B\u3093\u3055\u3064\u3057\u3066\u30BF\u30C3\u30D7\u3057\u3066\u306D\uFF01" : "\u89D2\u30FB\u8033\u30FB\u7FBD\u30FB\u3057\u3063\u307D\u30FB\u8272\u3092\u3088\u304F\u304B\u3093\u3055\u3064\u3057\u3066\u30BF\u30C3\u30D7\u3057\u3066\u306D\uFF01"}</div>
    `;
      const boardEl = container.querySelector(".nv-hunter-board");
      const fbEl = container.querySelector("#nh-fb");
      const cheerEl = container.querySelector("#nh-cheer");
      const say = (good, text) => {
        fbEl.textContent = text;
        fbEl.style.color = good ? "#2a8551" : "#c24545";
      };
      const finishRound = () => {
        locked = true;
        score += Math.max(12, 25 - mistakes * (isOtakara ? 2 : 3));
        mistakes = 0;
        spawnRoundBurst(container, mode === "otakara" ? "\u{1F381}" : "\u{1F31F}");
        say(true, `\u3084\u3063\u305F\u30FC\uFF01${promptText}\u30CA\u30D3\u30A2\u30F3\u3092 \u305C\u3093\u3076\u898B\u3064\u3051\u305F\u3088\uFF01\u2728`);
        setCheerChip(cheerEl, buddy, "\u3084\u3063\u305F\u30FC\uFF01\u305C\u3093\u3076\u898B\u3064\u3051\u305F\u306D\uFF01\u3059\u3054\u3044\u89B3\u5BDF\u529B\u3060\u3088\uFF01\u{1F389}");
        round++;
        if (round >= cfg.rounds) {
          schedule(() => cb.onComplete(score, maxScore), 780);
        } else {
          schedule(() => startRound(), 1e3);
        }
      };
      const onFound = (btn, cell) => {
        btn.classList.add("found");
        foundByRule[cell.ruleIdx]++;
        foundTotal++;
        audio.playCorrect();
        audio.playNavianCry(cell.traits.soundType);
        spawnTapSparkle(btn, "\u2728 \u307F\u3064\u3051\u305F\uFF01", "ok");
        if (foundTotal >= totalTargets) {
          finishRound();
        } else if (isOtakara) {
          const rest = rules.map((r, i) => `${r.label} \u3042\u3068 ${targetsPerRule - foundByRule[i]}\u3072\u304D`).filter((_, i) => foundByRule[i] < targetsPerRule).join("\u3001");
          say(true, `\u30CA\u30A4\u30B9\uFF01${rest} \u3092\u3055\u304C\u305D\u3046\uFF01`);
          setCheerChip(cheerEl, buddy, `\u307F\u3064\u3051\u305F\uFF01${rest}\u3001\u304C\u3093\u3070\u308D\u3046\uFF01\u2728`);
        } else {
          say(true, `\u30CA\u30A4\u30B9\u89B3\u5BDF\uFF01\u3042\u3068 ${totalTargets - foundTotal} \u3072\u304D \u3055\u304C\u305D\u3046\uFF01`);
          setCheerChip(cheerEl, buddy, "\u30CA\u30A4\u30B9\u89B3\u5BDF\uFF01\u305D\u306E\u8ABF\u5B50\uFF01\u2728");
        }
      };
      board.forEach((cell) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "nv-card-btn";
        const renderFace = () => {
          btn.innerHTML = `
          ${renderNavianSvg(cell.traits, {
            size: svgSize,
            rotateDeg: cell.rotate,
            flipX: cell.flipX,
            anim: "idle"
          })}
          ${cell.bush ? '<span class="hs-bush" aria-hidden="true">\u{1F33F}</span>' : ""}
        `;
        };
        if (cell.covered) {
          btn.innerHTML = '<span style="font-size:40px;line-height:1;" aria-hidden="true">\u{1F381}</span>';
          btn.setAttribute("aria-label", "\u304B\u304F\u308C\u305F\u30DE\u30B9");
        } else {
          renderFace();
        }
        btn.addEventListener("click", () => {
          if (destroyed || locked || btn.classList.contains("found")) return;
          if (cell.covered) {
            cell.covered = false;
            renderFace();
            audio.playPop();
            if (cell.ruleIdx >= 0) {
              onFound(btn, cell);
            } else {
              mistakes++;
              spawnTapSparkle(btn, "\u3060\u308C\u304B\u306A\uFF1F", "note");
              const hintRule = rules.find((r) => !r.check(cell.traits)) ?? rules[0];
              say(false, `\u{1F4A1} \u305D\u306E\u5B50\u306F\u3061\u304C\u3063\u305F\u3088\u3002${hintRule.mismatchHint(cell.traits)}`);
              setCheerChip(cheerEl, requester, "\u304A\u307C\u3048\u3066\u304A\u3053\u3046\uFF01\u305D\u306E\u5834\u6240\u306B\u306F \u3061\u304C\u3046\u5B50\u304C\u3044\u305F\u306D\u266A");
            }
            return;
          }
          if (cell.ruleIdx >= 0) {
            onFound(btn, cell);
          } else {
            mistakes++;
            audio.playWrong();
            btn.classList.remove("wrong");
            void btn.offsetWidth;
            btn.classList.add("wrong");
            const failedRule = rules.find((r) => !r.check(cell.traits)) ?? rules[0];
            spawnTapSparkle(btn, "\u30D2\u30F3\u30C8\uFF01", "miss");
            say(false, `\u{1F4A1} ${failedRule.mismatchHint(cell.traits)}`);
            setCheerChip(cheerEl, requester, "\u3060\u3044\u3058\u3087\u3046\u3076\uFF01\u7279\u5FB4\u3092\u3082\u3046\u3044\u3061\u3069\u898B\u3066\u307F\u3088\u3046\u266A");
          }
        });
        boardEl.appendChild(btn);
      });
    }
    startRound();
    return {
      destroy() {
        destroyed = true;
        timers.forEach((id) => clearTimeout(id));
      }
    };
  }

  // src/games/navian-line-chase.ts
  function shuffle4(arr) {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }
  var LINE_COLORS = ["#d96b43", "#3f96cc", "#52ab68", "#9b6ad6", "#d68f2c", "#d65c8a"];
  function startNavianLineChase(container, level, practice, cb) {
    let destroyed = false;
    const timers = [];
    const configs = [
      { lanes: 3, swaps: 2, curvy: false, branches: false, similarGoals: false, rounds: 4 },
      { lanes: 4, swaps: 4, curvy: false, branches: false, similarGoals: false, rounds: 4 },
      { lanes: 4, swaps: 6, curvy: true, branches: false, similarGoals: true, rounds: 4 },
      { lanes: 5, swaps: 7, curvy: true, branches: true, similarGoals: true, rounds: 5 },
      { lanes: 5, swaps: 9, curvy: true, branches: true, similarGoals: true, rounds: 5 }
    ];
    const cfg = practice ? { lanes: 3, swaps: 2, curvy: false, branches: false, similarGoals: false, rounds: 2 } : configs[Math.min(4, Math.max(0, level - 1))];
    let round = 0;
    let score = 0;
    let mistakes = 0;
    const maxScore = cfg.rounds * 25;
    const schedule = (fn, ms) => {
      const id = window.setTimeout(() => {
        if (!destroyed) fn();
      }, ms);
      timers.push(id);
    };
    function startRound() {
      cb.onStatus(`\u3060\u3044 ${round + 1} \u3082\u3093 / ${cfg.rounds}`);
      const W = 520;
      const H = 260;
      const padX = 56;
      const stepX = (W - padX * 2) / (cfg.lanes - 1);
      const laneX = (lane) => Math.round(padX + lane * stepX);
      const rows = cfg.swaps + 1;
      const stepY = (H - 36) / rows;
      const perm = Array.from({ length: cfg.lanes }, (_, i) => i);
      const paths = perm.map((lane) => [{ x: laneX(lane), y: 14 }]);
      for (let r = 0; r < cfg.swaps; r++) {
        const yNext = Math.round(14 + (r + 1) * stepY);
        const swapLane = Math.floor(Math.random() * (cfg.lanes - 1));
        for (let i = 0; i < cfg.lanes; i++) {
          if (perm[i] === swapLane) perm[i] = swapLane + 1;
          else if (perm[i] === swapLane + 1) perm[i] = swapLane;
        }
        for (let i = 0; i < cfg.lanes; i++) {
          const wobble = cfg.curvy ? Math.round((Math.random() - 0.5) * 20) : 0;
          paths[i].push({ x: laneX(perm[i]) + wobble, y: yNext });
        }
      }
      const finalY = H - 14;
      for (let i = 0; i < cfg.lanes; i++) {
        paths[i].push({ x: laneX(perm[i]), y: finalY });
      }
      const targetStartIdx = Math.floor(Math.random() * cfg.lanes);
      const correctGoalLane = perm[targetStartIdx];
      const landNavians = getNaviansForMiniGame("mitsukeru");
      const chosenNavs = shuffle4(landNavians).slice(0, cfg.lanes);
      const targetNav = chosenNavs[targetStartIdx];
      const chainMates = NAVIANS.filter((n) => n.chainId === targetNav.chainId && n.id !== targetNav.id);
      const otherPool = shuffle4(landNavians.filter((n) => n.id !== targetNav.id && !chosenNavs.includes(n)));
      const decoyPool = cfg.similarGoals ? [...shuffle4(chainMates), ...otherPool] : [...otherPool, ...shuffle4(chainMates)];
      const goalNavs = Array.from(
        { length: cfg.lanes },
        (_, laneIdx) => laneIdx === correctGoalLane ? targetNav : decoyPool.shift() ?? targetNav
      );
      const guide = landNavians.find((n) => n.id !== targetNav.id && !goalNavs.includes(n) && !chosenNavs.includes(n)) ?? targetNav;
      const buildSvgPathD = (pts) => {
        let d = `M ${pts[0].x} ${pts[0].y}`;
        for (let k = 1; k < pts.length; k++) {
          const p0 = pts[k - 1];
          const p1 = pts[k];
          const midY = Math.round((p0.y + p1.y) / 2);
          d += ` C ${p0.x} ${midY}, ${p1.x} ${midY}, ${p1.x} ${p1.y}`;
        }
        return d;
      };
      const pathStrings = paths.map(buildSvgPathD);
      let branchSvg = "";
      if (cfg.branches) {
        for (let b = 0; b < 3; b++) {
          const p = paths[b % cfg.lanes][Math.min(2, paths[0].length - 2)];
          const dir = b % 2 === 0 ? 1 : -1;
          branchSvg += `<path d="M ${p.x} ${p.y} Q ${p.x + dir * 24} ${p.y + 12} ${p.x + dir * 32} ${p.y + 26}" fill="none" stroke="#8a725c" stroke-width="5" stroke-linecap="round" stroke-dasharray="6 5" opacity="0.65"/>`;
        }
      }
      let locked = false;
      const faceSize = cfg.lanes >= 5 ? 46 : 54;
      const topRowHtml = chosenNavs.map((nav, idx) => {
        const isTarget = idx === targetStartIdx;
        return `
          <div class="lc-node${isTarget ? " lc-start-target" : ""}">
            ${isTarget ? `<div class="lc-arrow-badge">\u{1F447} \u3053\u306E\u5B50\uFF01</div>` : '<div class="lc-arrow-spacer"></div>'}
            <img src="${nav.uiIcon}" alt="${nav.name}" style="width:${faceSize}px;height:${faceSize}px;object-fit:contain;">
            <div style="font-size:11px;font-weight:800;">${nav.name}</div>
          </div>
        `;
      }).join("");
      const goalRowHtml = goalNavs.map((nav, laneIdx) => `
        <button type="button" class="lc-goal-btn" data-goal="${laneIdx}">
          <img src="${nav.uiIcon}" alt="${nav.name}" style="width:${faceSize}px;height:${faceSize}px;object-fit:contain;">
          <span style="font-size:11px;font-weight:800;">${nav.name}</span>
          <span class="lc-goal-num">${laneIdx + 1}</span>
        </button>
      `).join("");
      container.innerHTML = `
      <div class="mg-prompt-banner">
        \u{1F9F5} <strong>${targetNav.name}</strong> \u306E\u7DDA\u3092\u76EE\u3067\u304A\u3044\u304B\u3051\u3066\u3001\u30B4\u30FC\u30EB\u306E\u30CA\u30D3\u30A2\u30F3\u3092\u30BF\u30C3\u30D7\u3057\u3088\u3046\uFF01
      </div>
      ${renderNavianCheerChip(guide, `${targetNav.name}\u306E\u7DDA\u306F \u3069\u3053\u3078\u884C\u304F\u304B\u306A\uFF1F`, "lc-cheer")}
      <div class="lc-stage">
        <div class="lc-row" style="grid-template-columns: repeat(${cfg.lanes}, 1fr);">${topRowHtml}</div>
        <div class="lc-svg-wrap">
          <svg class="lc-svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">
            ${branchSvg}
            ${pathStrings.map(
        (d, idx) => `
                <path d="${d}" fill="none" stroke="#fffaf0" stroke-width="11" stroke-linecap="round" opacity="0.9"/>
                <path class="lc-path" data-start="${idx}" d="${d}" fill="none"
                  stroke="${cfg.similarGoals ? "#7c624c" : LINE_COLORS[idx % LINE_COLORS.length]}"
                  stroke-width="6" stroke-linecap="round"/>
              `
      ).join("")}
            <path id="lc-highlight-path" d="${pathStrings[targetStartIdx]}" fill="none"
                  stroke="#ff9e2c" stroke-width="9" stroke-linecap="round" opacity="0"/>
          </svg>
        </div>
        <div class="lc-row" style="grid-template-columns: repeat(${cfg.lanes}, 1fr);">${goalRowHtml}</div>
      </div>
      <div class="mg-feedback" id="lc-fb">\u7DDA\u306F \u3069\u3053\u3078\u884C\u304F\u304B\u306A\uFF1F\u3086\u3063\u304F\u308A\u76EE\u3067\u305F\u3069\u3063\u3066\u307F\u3088\u3046\u266A</div>
    `;
      const fbEl = container.querySelector("#lc-fb");
      const cheerEl = container.querySelector("#lc-cheer");
      const highlightPath = container.querySelector("#lc-highlight-path");
      container.querySelectorAll(".lc-goal-btn").forEach((btnEl) => {
        const btn = btnEl;
        const goalLane = Number(btn.getAttribute("data-goal"));
        btn.addEventListener("click", () => {
          if (destroyed || locked) return;
          if (goalLane === correctGoalLane) {
            locked = true;
            btn.classList.add("found");
            score += Math.max(12, 25 - mistakes * 4);
            mistakes = 0;
            audio.playCorrect();
            audio.playNavianCry(targetNav.traits.soundType);
            if (highlightPath) {
              highlightPath.setAttribute("opacity", "0.95");
            }
            spawnTapSparkle(btn, "\u2728 \u30B4\u30FC\u30EB\uFF01", "ok");
            spawnRoundBurst(container, "\u{1F9F5}");
            setCheerChip(cheerEl, targetNav, "\u3064\u306A\u304C\u3063\u305F\uFF01\u898B\u3064\u3051\u3066\u304F\u308C\u3066 \u3042\u308A\u304C\u3068\u3046\uFF01\u2728");
            fbEl.textContent = `\u3060\u3044\u305B\u3044\u304B\u3044\uFF01${targetNav.name}\u306B \u3064\u306A\u304C\u3063\u3066\u3044\u305F\u306D\uFF01\u2728`;
            fbEl.style.color = "#2a8551";
            round++;
            schedule(() => round >= cfg.rounds ? cb.onComplete(score, maxScore) : startRound(), 1050);
          } else {
            mistakes++;
            audio.playWrong();
            btn.classList.remove("wrong");
            void btn.offsetWidth;
            btn.classList.add("wrong");
            spawnTapSparkle(btn, "\u3082\u3046\u3044\u3061\u3069\u266A", "miss");
            if (highlightPath) {
              highlightPath.setAttribute("opacity", "0.45");
              schedule(() => highlightPath.setAttribute("opacity", "0"), 650);
            }
            setCheerChip(cheerEl, guide, "\u307E\u3058\u308F\u308B\u3068\u3053\u308D\u3067 \u7DDA\u306F\u3069\u3046\u306A\u308B\u304B\u306A\uFF1F");
            fbEl.textContent = `\u304A\u3057\u3044\uFF01\u307E\u3058\u308F\u308B\u3068\u3053\u308D\u3092 \u3086\u3063\u304F\u308A\u898B\u3066\u307F\u3088\u3046\u266A`;
            fbEl.style.color = "#c24545";
          }
        });
      });
    }
    startRound();
    return {
      destroy() {
        destroyed = true;
        timers.forEach((id) => clearTimeout(id));
      }
    };
  }

  // src/games/navian-mirror.ts
  var LEVELS = [
    [
      { kind: "place", placeMode: "same", size: 3, count: 3 },
      { kind: "place", placeMode: "same", size: 3, count: 3 },
      { kind: "place", placeMode: "same", size: 3, count: 4 }
    ],
    [
      { kind: "place", placeMode: "lr", size: 3, count: 3 },
      { kind: "place", placeMode: "lr", size: 3, count: 3 },
      { kind: "place", placeMode: "lr", size: 3, count: 3 }
    ],
    [
      { kind: "place", placeMode: "ud", size: 3, count: 3 },
      { kind: "spin", spinPool: "s3", allowFlip: false },
      { kind: "place", placeMode: "ud", size: 3, count: 3 }
    ],
    [
      { kind: "place", placeMode: "lr", size: 4, count: 4 },
      { kind: "spin", spinPool: "s4", allowFlip: true },
      { kind: "place", placeMode: "lr", size: 4, count: 4 },
      { kind: "spin", spinPool: "s5", allowFlip: true }
    ],
    [
      { kind: "place", placeMode: "rot90", size: 3, count: 3 },
      { kind: "spin", spinPool: "s6", allowFlip: true },
      { kind: "place", placeMode: "rot90", size: 3, count: 3 },
      { kind: "spin", spinPool: "s6", allowFlip: true }
    ]
  ];
  var SPIN_POOLS = {
    s3: [
      [[0, 0], [1, 0], [1, 1]],
      [[0, 1], [1, 0], [1, 1]]
    ],
    s4: [
      [[0, 0], [1, 0], [2, 0], [2, 1]],
      [[0, 1], [1, 1], [2, 1], [2, 0]],
      [[0, 0], [0, 1], [1, 1], [1, 2]],
      [[0, 0], [1, 0], [1, 1], [2, 0]]
    ],
    s5: [
      [[0, 0], [1, 0], [2, 0], [2, 1], [1, 1]],
      [[0, 0], [1, 0], [1, 1], [2, 1], [2, 2]],
      [[0, 1], [1, 0], [1, 1], [1, 2], [2, 0]],
      [[0, 0], [0, 1], [1, 1], [2, 1], [2, 2]]
    ],
    s6: [
      [[0, 0], [1, 0], [2, 0], [2, 1], [2, 2], [1, 2]],
      [[0, 0], [0, 1], [1, 1], [1, 2], [2, 2], [2, 1]],
      [[0, 1], [1, 0], [1, 1], [2, 1], [3, 1], [3, 2]],
      [[0, 0], [1, 0], [1, 1], [1, 2], [2, 2], [0, 2]]
    ]
  };
  var PIECE_COLORS = ["#4cb5f5", "#f58b42", "#4ec978", "#b07cf5", "#ff7aa8"];
  function normalizeCells(cells) {
    const minR = Math.min(...cells.map((c) => c[0]));
    const minC = Math.min(...cells.map((c) => c[1]));
    return cells.map(([r, c]) => [r - minR, c - minC]).sort((a, b) => a[0] !== b[0] ? a[0] - b[0] : a[1] - b[1]);
  }
  function rotateCW(cells) {
    const maxR = Math.max(...cells.map((c) => c[0]));
    return normalizeCells(cells.map(([r, c]) => [c, maxR - r]));
  }
  function flipH(cells) {
    const maxC = Math.max(...cells.map((c) => c[1]));
    return normalizeCells(cells.map(([r, c]) => [r, maxC - c]));
  }
  function shapeKey(cells) {
    return normalizeCells(cells).map(([r, c]) => `${r},${c}`).join(";");
  }
  function renderPolySvg(cells, fill, stroke, isSilhouette = false) {
    const norm = normalizeCells(cells);
    const rows = Math.max(...norm.map((c) => c[0])) + 1;
    const cols = Math.max(...norm.map((c) => c[1])) + 1;
    const cell = 30;
    const pad = 12;
    const gridDim = 4;
    const svgW = gridDim * cell + pad * 2;
    const svgH = gridDim * cell + pad * 2;
    const offX = pad + (gridDim - cols) * cell / 2;
    const offY = pad + (gridDim - rows) * cell / 2;
    const rects = norm.map(([r, c]) => {
      const x = offX + c * cell;
      const y = offY + r * cell;
      return `<rect x="${x + 2}" y="${y + 2}" width="${cell - 4}" height="${cell - 4}" rx="6" fill="${fill}" stroke="${stroke}" stroke-width="3"/>${isSilhouette ? "" : `<rect x="${x + 7}" y="${y + 7}" width="8" height="5" rx="2.5" fill="rgba(255,255,255,0.4)"/>`}`;
    }).join("");
    return `<svg width="${svgW}" height="${svgH}" viewBox="0 0 ${svgW} ${svgH}">${rects}</svg>`;
  }
  function startNavianMirror(container, level, practice, cb) {
    let destroyed = false;
    const timers = [];
    const rounds = practice ? [
      { kind: "place", placeMode: "same", size: 3, count: 3 },
      { kind: "place", placeMode: "lr", size: 3, count: 2 }
    ] : LEVELS[Math.min(4, Math.max(0, level - 1))];
    const island = getNaviansForMiniGame("ugokasu");
    let round = 0;
    let score = 0;
    let mistakes = 0;
    const maxScore = rounds.length * 25;
    const schedule = (fn, ms) => {
      const id = window.setTimeout(() => {
        if (!destroyed) fn();
      }, ms);
      timers.push(id);
    };
    const finishRound = (delay = 1e3) => {
      mistakes = 0;
      round++;
      schedule(() => round >= rounds.length ? cb.onComplete(score, maxScore) : startRound(), delay);
    };
    function transformIndex(idx, size, mode) {
      const r = Math.floor(idx / size);
      const c = idx % size;
      if (mode === "same") return idx;
      if (mode === "lr") return r * size + (size - 1 - c);
      if (mode === "ud") return (size - 1 - r) * size + c;
      return c * size + (size - 1 - r);
    }
    function startPlaceRound(spec) {
      const size = spec.size ?? 3;
      const count = spec.count ?? 3;
      const mode = spec.placeMode ?? "lr";
      const visitor = island[round % island.length];
      const total = size * size;
      const indices = Array.from({ length: total }, (_, i) => i).sort(() => Math.random() - 0.5);
      const leftSet = new Set(indices.slice(0, count));
      const expectedSet = /* @__PURE__ */ new Set();
      leftSet.forEach((idx) => expectedSet.add(transformIndex(idx, size, mode)));
      const playerSet = /* @__PURE__ */ new Set();
      let locked = false;
      const meta = {
        same: {
          title: `\u{1F3DD}\uFE0F \u304A\u3066\u307B\u3093\u306E\u5CF6\u3068\u300C\u304A\u306A\u3058\u5834\u6240\u300D\u306B ${visitor.name} \u3092\u304A\u3053\u3046\uFF01`,
          divider: "\u27A1\uFE0F<br>\u304A<br>\u306A<br>\u3058",
          hint: "\u305F\u3066\u3068 \u3088\u3053\u306E\u5834\u6240\u3092\u3001\u304A\u3066\u307B\u3093\u3068\u898B\u304F\u3089\u3079\u3066\u307F\u3088\u3046\u266A",
          cheer: "\u304A\u306A\u3058\u5834\u6240\u306B \u304A\u3044\u3066\u306D\uFF01\u307C\u304F\u3082\u5FDC\u63F4\u3057\u3066\u308B\u3088\uFF01"
        },
        lr: {
          title: `\u{1FA9E} \u5DE6\u53F3\u304B\u304C\u307F\uFF01\u300C\u5DE6\u53F3\u306F\u3093\u305F\u3044\u300D\u306E\u5834\u6240\u306B ${visitor.name} \u3092\u304A\u3053\u3046\uFF01`,
          divider: "\u{1FA9E}<br>\u5DE6<br>\u53F3",
          hint: "\u304B\u304C\u307F\u306B\u8FD1\u3044\u5217\u306F\u8FD1\u304F\u3001\u9060\u3044\u5217\u306F\u9060\u304F\u306B\u304A\u304F\u3068\u30D4\u30C3\u30BF\u30EA\u306B\u306A\u308B\u3088\uFF01",
          cheer: "\u304B\u304C\u307F\u306B\u6620\u3063\u305F\u5834\u6240\u306F\u3069\u3053\u304B\u306A\uFF1F\u3044\u3063\u3057\u3087\u306B\u8003\u3048\u3088\u3046\uFF01"
        },
        ud: {
          title: `\u{1FA9E} \u4E0A\u4E0B\u304B\u304C\u307F\uFF01\u300C\u4E0A\u4E0B\u306F\u3093\u305F\u3044\u300D\u306E\u5834\u6240\u306B ${visitor.name} \u3092\u304A\u3053\u3046\uFF01`,
          divider: "\u{1FA9E}<br>\u4E0A<br>\u4E0B",
          hint: "\u3044\u3061\u3070\u3093\u4E0A\u306E\u884C\u306F \u3044\u3061\u3070\u3093\u4E0B\u306E\u884C\u306B\u3046\u3064\u308B\u3088\uFF01",
          cheer: "\u4E0A\u4E0B\u304C\u53CD\u5BFE\u306B\u306A\u308B\u3088\uFF01\u982D\u306E\u4E2D\u3067\u30D1\u30BF\u30C3\u3068\u8FD4\u3057\u3066\u307F\u3066\u266A"
        },
        rot90: {
          title: `\u{1F504} 90\u3069\u56DE\u8EE2\uFF01\u5CF6\u3092\u300C\u307F\u304E\u306B\u304F\u308B\u3063\u3068\u56DE\u3057\u305F\u300D\u5834\u6240\u306B ${visitor.name} \u3092\u304A\u3053\u3046\uFF01`,
          divider: "\u{1F504}<br>90\xB0",
          hint: "\u4E0A\u306E\u884C\u304C\u53F3\u306E\u5217\u306B\u304F\u308B\u3088\u3046\u306B\u3001\u982D\u306E\u4E2D\u3067\u304F\u308B\u3063\u3068\u56DE\u3057\u3066\u307F\u3088\u3046\uFF01",
          cheer: "\u304F\u308B\u3063\u3068\u56DE\u3059\u3068 \u3069\u3053\u3078\u884C\u304F\u304B\u306A\uFF1F\u308F\u304F\u308F\u304F\uFF01"
        }
      };
      const m = meta[mode];
      const svgSize = size >= 4 ? 42 : 52;
      const useImage = mode === "same";
      const tileHtml = useImage ? `<img class="placed-img" src="${visitor.uiIcon}" alt="${visitor.name}">` : renderNavianSvg(visitor.traits, {
        size: svgSize,
        flipX: mode === "lr",
        flipY: mode === "ud",
        rotateDeg: mode === "rot90" ? 90 : 0,
        anim: "idle"
      });
      const leftTileHtml = useImage ? `<img class="placed-img" src="${visitor.uiIcon}" alt="${visitor.name}">` : renderNavianSvg(visitor.traits, { size: svgSize, anim: "idle" });
      container.innerHTML = `
      <div class="mg-prompt-banner">${m.title}</div>
      ${renderNavianCheerChip(visitor, m.cheer, "km-cheer")}
      <div class="mirror-wrap" style="--cols:${size};--rows:${size};">
        <div class="mirror-island">
          <div class="sd-label">\u{1F3DD}\uFE0F \u304A\u3066\u307B\u3093</div>
          <div class="mirror-grid" id="km-left" style="grid-template-columns: repeat(${size}, 1fr);"></div>
        </div>
        <div class="mirror-divider">${m.divider}</div>
        <div class="mirror-island mirror-island-right">
          <div class="sd-label">\u2728 \u3042\u306A\u305F\u306E\u5CF6</div>
          <div class="mirror-grid" id="km-right" style="grid-template-columns: repeat(${size}, 1fr);"></div>
        </div>
      </div>
      <div style="margin-top:10px;display:flex;gap:10px;justify-content:center;">
        <button type="button" class="btn btn-cream btn-sm" id="km-clear">\u21A9 \u30AF\u30EA\u30A2</button>
        <button type="button" class="btn btn-emerald" id="km-check">\u2728 \u3053\u308C\u3067OK\uFF01</button>
      </div>
      <div class="mg-feedback" id="km-fb">\u53F3\u306E\u30DE\u30B9\u3092\u30BF\u30C3\u30D7\u3057\u3066 ${visitor.name} \u3092 ${count}\u3072\u304D \u306A\u3089\u3079\u3088\u3046\uFF01</div>
    `;
      const leftEl = container.querySelector("#km-left");
      const rightEl = container.querySelector("#km-right");
      const fbEl = container.querySelector("#km-fb");
      const cheerEl = container.querySelector("#km-cheer");
      for (let i = 0; i < total; i++) {
        const div = document.createElement("div");
        div.className = "mirror-cell" + (leftSet.has(i) ? " has-flower" : "");
        div.innerHTML = leftSet.has(i) ? leftTileHtml : "";
        leftEl.appendChild(div);
      }
      const rightCells = [];
      for (let i = 0; i < total; i++) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "mirror-cell mirror-cell-btn";
        btn.addEventListener("click", () => {
          if (destroyed || locked) return;
          audio.playPop();
          btn.classList.remove("wrong");
          if (playerSet.has(i)) {
            playerSet.delete(i);
            btn.classList.remove("has-flower");
            btn.innerHTML = "";
          } else {
            playerSet.add(i);
            btn.classList.add("has-flower");
            btn.innerHTML = tileHtml;
          }
          fbEl.textContent = `\u3044\u307E ${playerSet.size} / ${count} \u3072\u304D \u304A\u3044\u3066\u3044\u308B\u3088\uFF01\u305D\u308D\u3063\u305F\u3089\u300C\u3053\u308C\u3067OK\uFF01\u300D\u3092\u62BC\u3057\u3066\u306D\u266A`;
          fbEl.style.color = "#7a5c44";
        });
        rightEl.appendChild(btn);
        rightCells.push(btn);
      }
      container.querySelector("#km-clear")?.addEventListener("click", () => {
        if (destroyed || locked) return;
        audio.playPop();
        playerSet.clear();
        rightCells.forEach((b) => {
          b.classList.remove("has-flower", "wrong");
          b.innerHTML = "";
        });
        fbEl.textContent = "\u3084\u308A\u306A\u304A\u3057\u305F\u3088\uFF01\u3082\u3046\u3044\u3061\u3069\u306A\u3089\u3079\u3066\u307F\u3088\u3046\u266A";
        fbEl.style.color = "#7a5c44";
      });
      container.querySelector("#km-check")?.addEventListener("click", () => {
        if (destroyed || locked) return;
        const isMatch = playerSet.size === expectedSet.size && [...expectedSet].every((idx) => playerSet.has(idx));
        if (isMatch) {
          locked = true;
          score += Math.max(12, 25 - mistakes * 4);
          audio.playCorrect();
          audio.playNavianCry(visitor.traits.soundType);
          rightCells.forEach((b, idx) => {
            if (expectedSet.has(idx)) b.classList.add("lit");
          });
          spawnTapSparkle(rightEl, "\u{1FA9E} \u3074\u3063\u305F\u308A\uFF01\u2728", "ok");
          spawnRoundBurst(container, visitor.emoji);
          fbEl.textContent = "\u30D1\u30FC\u30D5\u30A7\u30AF\u30C8\uFF01\u304A\u3066\u307B\u3093\u3068\u30D4\u30C3\u30BF\u30EA\u305D\u308D\u3063\u305F\u3088\uFF01\u2728";
          fbEl.style.color = "#2a8551";
          setCheerChip(cheerEl, visitor, "\u3084\u3063\u305F\u30FC\uFF01\u30D4\u30C3\u30BF\u30EA\u305D\u308D\u3063\u305F\u306D\uFF01\u3059\u3054\u3044\uFF01\u2728");
          finishRound(1050);
        } else {
          mistakes++;
          audio.playWrong();
          rightCells.forEach((b, idx) => {
            if (playerSet.has(idx) && !expectedSet.has(idx)) b.classList.add("wrong");
          });
          spawnTapSparkle(rightEl, "\u30D2\u30F3\u30C8\uFF01", "miss");
          fbEl.textContent = `\u{1F4A1} \u304A\u3057\u3044\uFF01${m.hint}`;
          fbEl.style.color = "#c24545";
          setCheerChip(cheerEl, visitor, "\u3042\u3068\u3059\u3053\u3057\uFF01\u304A\u3066\u307B\u3093\u3068\u898B\u304F\u3089\u3079\u3066\u307F\u3088\u3046\u266A");
        }
      });
    }
    function startSpinRound(spec) {
      const pilot = island[round % island.length];
      const pool = SPIN_POOLS[spec.spinPool ?? "s3"];
      const allowFlip = spec.allowFlip ?? false;
      const base = normalizeCells(pool[Math.floor(Math.random() * pool.length)]);
      let target = base;
      const tRots = Math.floor(Math.random() * 4);
      for (let i = 0; i < tRots; i++) target = rotateCW(target);
      if (allowFlip && Math.random() < 0.55) target = flipH(target);
      let current = base;
      for (let attempt = 0; attempt < 8; attempt++) {
        let cand = base;
        const r = 1 + Math.floor(Math.random() * 3);
        for (let i = 0; i < r; i++) cand = rotateCW(cand);
        if (allowFlip && Math.random() < 0.5) cand = flipH(cand);
        if (shapeKey(cand) !== shapeKey(target)) {
          current = cand;
          break;
        }
      }
      if (shapeKey(current) === shapeKey(target)) current = rotateCW(target);
      const color = PIECE_COLORS[round % PIECE_COLORS.length];
      let locked = false;
      container.innerHTML = `
      <div class="mg-prompt-banner">\u{1F300} \u304F\u308B\u304F\u308B\u30E2\u30FC\u30C9\uFF01\u30D4\u30FC\u30B9\u3092\u56DE\u3057\u3066\u3001\u304A\u3066\u307B\u3093\u306E\u5F71\u3068\u540C\u3058\u5411\u304D\u306B\u3057\u3088\u3046\uFF01</div>
      ${renderNavianCheerChip(pilot, "\u304F\u308B\u3063\u3068\u56DE\u3057\u3066\u3001\u307C\u304F\u306E\u30D4\u30FC\u30B9\u3092\u306F\u3081\u3066\u307F\u3088\u3046\uFF01", "km-cheer")}
      <div class="spin-arena">
        <div class="spin-box">
          <div class="spin-box-label">\u{1F3AF} \u304A\u3066\u307B\u3093\u306E\u5F71</div>
          <div class="spin-svg-wrap" id="km-target">${renderPolySvg(target, "#6b8ba4", "#39556b", true)}</div>
        </div>
        <div class="spin-arrow">\u2B05\uFE0F</div>
        <div class="spin-box spin-box-player">
          <div class="spin-box-label">${pilot.emoji} ${pilot.name}\u306E\u30D4\u30FC\u30B9</div>
          <div class="spin-svg-wrap" id="km-player" style="position:relative;"></div>
        </div>
      </div>
      <div class="spin-controls">
        <button type="button" class="btn btn-sky" id="km-rot-l">\u21BA \u5DE6\u3078\u56DE\u3059</button>
        <button type="button" class="btn btn-sky" id="km-rot-r">\u21BB \u53F3\u3078\u56DE\u3059</button>
        ${allowFlip ? `<button type="button" class="btn btn-violet" id="km-flip">\u21C4 \u3072\u3063\u304F\u308A\u8FD4\u3059</button>` : ""}
        <button type="button" class="btn btn-emerald" id="km-fit">\u2728 \u306F\u3081\u308B\uFF01</button>
      </div>
      <div class="mg-feedback" id="km-fb">\u5411\u304D\u3092\u5408\u308F\u305B\u305F\u3089\u300C\u306F\u3081\u308B\uFF01\u300D\u3092\u62BC\u3057\u3066\u306D\u266A</div>
    `;
      const playerEl = container.querySelector("#km-player");
      const targetEl = container.querySelector("#km-target");
      const fbEl = container.querySelector("#km-fb");
      const cheerEl = container.querySelector("#km-cheer");
      const drawPlayer = () => {
        playerEl.innerHTML = `${renderPolySvg(current, color, "#4a321f", false)}<img class="km-face-overlay" src="${pilot.uiIcon}" alt="${pilot.name}">`;
      };
      drawPlayer();
      container.querySelector("#km-rot-r")?.addEventListener("click", () => {
        if (destroyed || locked) return;
        current = rotateCW(current);
        audio.playPop();
        drawPlayer();
        setCheerChip(cheerEl, pilot, "\u307F\u304E\u306B \u304F\u308B\u3063\uFF01\u3044\u3044\u611F\u3058\u3060\u3088\u266A");
      });
      container.querySelector("#km-rot-l")?.addEventListener("click", () => {
        if (destroyed || locked) return;
        current = rotateCW(rotateCW(rotateCW(current)));
        audio.playPop();
        drawPlayer();
        setCheerChip(cheerEl, pilot, "\u3072\u3060\u308A\u306B \u304F\u308B\u3063\uFF01\u3082\u3046\u3059\u3050\u304B\u306A\uFF1F");
      });
      container.querySelector("#km-flip")?.addEventListener("click", () => {
        if (destroyed || locked) return;
        current = flipH(current);
        audio.playPop();
        drawPlayer();
        setCheerChip(cheerEl, pilot, "\u30D1\u30BF\u30C3\u3068 \u3072\u3063\u304F\u308A\u8FD4\u3063\u305F\u3088\uFF01");
      });
      container.querySelector("#km-fit")?.addEventListener("click", () => {
        if (destroyed || locked) return;
        if (shapeKey(current) === shapeKey(target)) {
          locked = true;
          score += Math.max(12, 25 - mistakes * 4);
          audio.playCorrect();
          targetEl.innerHTML = renderPolySvg(target, color, "#2a8551", false);
          spawnTapSparkle(targetEl, `${pilot.emoji} \u3074\u3063\u305F\u308A\uFF01\u2728`, "ok");
          spawnRoundBurst(container, pilot.emoji);
          fbEl.textContent = `${pilot.emoji} \u3074\u3063\u305F\u308A\u306F\u307E\u3063\u305F\u3088\u30FC\uFF01\u3059\u3054\u3044\uFF01\u2728`;
          fbEl.style.color = "#2a8551";
          setCheerChip(cheerEl, pilot, "\u3084\u3063\u305F\u30FC\uFF01\u3074\u3063\u305F\u308A\u30D5\u30A3\u30C3\u30C8\u3060\uFF01\u2728");
          finishRound(1e3);
        } else {
          mistakes++;
          audio.playWrong();
          spawnTapSparkle(playerEl, "\u304A\u3057\u3044\u266A", "miss");
          fbEl.textContent = allowFlip ? "\u307E\u3060\u5C11\u3057\u5411\u304D\u304C\u3061\u304C\u3046\u3088\uFF01\u56DE\u3057\u305F\u308A\u3001\u3072\u3063\u304F\u308A\u8FD4\u3057\u305F\u308A\u3057\u3066\u307F\u3088\u3046\u266A" : "\u307E\u3060\u5C11\u3057\u5411\u304D\u304C\u3061\u304C\u3046\u3088\uFF01\u3082\u3046\u3059\u3053\u3057\u56DE\u3057\u3066\u307F\u3088\u3046\u266A";
          fbEl.style.color = "#c24545";
          setCheerChip(cheerEl, pilot, "\u3042\u3068\u3059\u3053\u3057\uFF01\u5F71\u3068\u898B\u304F\u3089\u3079\u3066\u307F\u3066\u306D\u266A");
        }
      });
    }
    function startRound() {
      if (destroyed) return;
      cb.onStatus(`\u3060\u3044 ${round + 1} \u3082\u3093 / ${rounds.length}`);
      const spec = rounds[round];
      if (spec.kind === "spin") startSpinRound(spec);
      else startPlaceRound(spec);
    }
    startRound();
    return {
      destroy() {
        destroyed = true;
        timers.forEach((id) => clearTimeout(id));
      }
    };
  }

  // src/games/navian-otsukai.ts
  var ITEMS = [
    { id: "red-berry", name: "\u8D64\u3044\u5B9F", emoji: "\u{1F353}", bg: "#ffe3e3" },
    { id: "blue-flower", name: "\u9752\u3044\u82B1", emoji: "\u{1F4A0}", bg: "#dff0ff" },
    { id: "star-stone", name: "\u661F\u306E\u77F3", emoji: "\u2B50", bg: "#fff5cc" },
    { id: "gold-acorn", name: "\u3069\u3093\u3050\u308A", emoji: "\u{1F330}", bg: "#f5e4d0" },
    { id: "green-leaf", name: "\u7DD1\u306E\u8449", emoji: "\u{1F343}", bg: "#dff7e6" },
    { id: "pink-shell", name: "\u30D4\u30F3\u30AF\u306E\u8C9D", emoji: "\u{1F41A}", bg: "#ffe0f0" }
  ];
  function shuffle5(arr) {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }
  function pick3(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }
  var DOOR_HEX = {
    \u3042\u304B: { main: "#eb5959", frame: "#9e2828", label: "\u{1F534} \u8D64\u3044\u6249" },
    \u3042\u304A: { main: "#4a99eb", frame: "#235c9c", label: "\u{1F535} \u9752\u3044\u6249" },
    \u304D\u3044\u308D: { main: "#f4c23d", frame: "#b07b0c", label: "\u{1F7E1} \u9EC4\u8272\u3044\u6249" },
    \u307F\u3069\u308A: { main: "#44b574", frame: "#217043", label: "\u{1F7E2} \u7DD1\u306E\u6249" }
  };
  var SYMBOL_META = {
    star: { label: "\u2B50 \u661F\u30DE\u30FC\u30AF", color: "#ffd447" },
    heart: { label: "\u{1F497} \u30CF\u30FC\u30C8\u30DE\u30FC\u30AF", color: "#ff7fa8" },
    diamond: { label: "\u{1F48E} \u30C0\u30A4\u30E4\u30DE\u30FC\u30AF", color: "#6cc0f5" },
    leaf: { label: "\u{1F343} \u8449\u3063\u3071\u30DE\u30FC\u30AF", color: "#59cc87" }
  };
  var ALL_RULES = [
    { id: "no-red-door", label: "\u{1F534} \u8D64\u3044\u6249\u306F \u901A\u3089\u306A\u3044", icon: "\u{1F6AB}\u{1F534}", matches: (b) => b.doorColor !== "\u3042\u304B" },
    { id: "no-blue-door", label: "\u{1F535} \u9752\u3044\u6249\u306F \u901A\u3089\u306A\u3044", icon: "\u{1F6AB}\u{1F535}", matches: (b) => b.doorColor !== "\u3042\u304A" },
    { id: "pick-yellow-door", label: "\u{1F7E1} \u9EC4\u8272\u3044\u6249\u306E \u9053\u3092\u3048\u3089\u3076", icon: "\u{1F6AA}\u{1F7E1}", matches: (b) => b.doorColor === "\u304D\u3044\u308D" },
    { id: "pick-blue-door", label: "\u{1F535} \u9752\u3044\u6249\u306E \u9053\u3092\u3048\u3089\u3076", icon: "\u{1F6AA}\u{1F535}", matches: (b) => b.doorColor === "\u3042\u304A" },
    { id: "pick-star", label: "\u2B50 \u661F\u30DE\u30FC\u30AF\u306E \u9053\u3092\u3048\u3089\u3076", icon: "\u2B50", matches: (b) => b.symbol === "star" },
    { id: "no-heart", label: "\u{1F497} \u30CF\u30FC\u30C8\u30DE\u30FC\u30AF\u306F \u901A\u3089\u306A\u3044", icon: "\u{1F6AB}\u{1F497}", matches: (b) => b.symbol !== "heart" },
    { id: "pick-wings", label: "\u{1FABD} \u7FBD\u306E\u3042\u308B\u30CA\u30D3\u30A2\u30F3\u306E \u9053\u3092\u3048\u3089\u3076", icon: "\u{1FABD}", matches: (b) => b.guardian.wings },
    { id: "no-horns", label: "\u{1F984} \u89D2\u306E\u3042\u308B\u30CA\u30D3\u30A2\u30F3\u306E \u9053\u306F\u901A\u3089\u306A\u3044", icon: "\u{1F6AB}\u{1F984}", matches: (b) => b.guardian.horns === 0 },
    { id: "pick-horns", label: "\u{1F984} \u89D2\u304C\u3042\u308B\u30CA\u30D3\u30A2\u30F3\u306E \u9053\u3092\u3048\u3089\u3076", icon: "\u{1F984}", matches: (b) => b.guardian.horns > 0 }
  ];
  var DOOR_COLORS = ["\u3042\u304B", "\u3042\u304A", "\u304D\u3044\u308D", "\u307F\u3069\u308A"];
  var SYMBOLS = ["star", "heart", "diamond", "leaf"];
  function renderDoorSvg(color) {
    const c = DOOR_HEX[color];
    return `
    <svg width="56" height="62" viewBox="0 0 64 72" aria-hidden="true">
      <path d="M12 68 L12 30 C12 14 22 6 32 6 C42 6 52 14 52 30 L52 68 Z" fill="${c.frame}" stroke="#473221" stroke-width="3"/>
      <path d="M18 68 L18 32 C18 20 24 13 32 13 C40 13 46 20 46 32 L46 68 Z" fill="${c.main}" stroke="#473221" stroke-width="2.5"/>
      <circle cx="40" cy="42" r="3.8" fill="#ffe066" stroke="#473221" stroke-width="2"/>
    </svg>
  `;
  }
  function makeBranchMatching(rules, shouldMatch) {
    for (let tries = 0; tries < 240; tries++) {
      const candidate = {
        doorColor: pick3(DOOR_COLORS),
        symbol: pick3(SYMBOLS),
        guardian: createRandomTraits({
          wings: Math.random() < 0.5,
          horns: Math.random() < 0.5 ? 0 : 2,
          hornColor: "\u3042\u304B"
        })
      };
      const ok = rules.every((r) => r.matches(candidate));
      if (ok === shouldMatch) return candidate;
    }
    const b = {
      doorColor: "\u307F\u3069\u308A",
      symbol: "leaf",
      guardian: createRandomTraits({ wings: false, horns: 0 })
    };
    if (shouldMatch) {
      for (const r of rules) {
        if (r.id === "pick-yellow-door") b.doorColor = "\u304D\u3044\u308D";
        if (r.id === "pick-blue-door") b.doorColor = "\u3042\u304A";
        if (r.id === "pick-star") b.symbol = "star";
        if (r.id === "pick-wings") b.guardian.wings = true;
        if (r.id === "pick-horns") b.guardian.horns = 2;
      }
    }
    return b;
  }
  function buildRuleBundle(count, allowTraits) {
    const doorRules = ALL_RULES.filter((r) => r.id.includes("door"));
    const symbolRules = ALL_RULES.filter((r) => r.id === "pick-star" || r.id === "no-heart");
    const traitRules = ALL_RULES.filter((r) => r.id === "pick-wings" || r.id === "no-horns" || r.id === "pick-horns");
    const buckets = allowTraits ? [doorRules, symbolRules, traitRules] : [doorRules, symbolRules];
    const shuffledBuckets = [...buckets].sort(() => Math.random() - 0.5);
    const picked = [];
    for (let i = 0; i < count; i++) {
      const bucket = shuffledBuckets[i % shuffledBuckets.length];
      const unused = bucket.filter((r) => !picked.includes(r));
      if (unused.length > 0) {
        picked.push(pick3(unused));
      }
    }
    return picked;
  }
  function pickExtraRule(existing) {
    const existingIds = new Set(existing.map((r) => r.id));
    const candidates = ALL_RULES.filter(
      (r) => !existingIds.has(r.id) && !(r.id.includes("door") && existing.some((ir) => ir.id.includes("door"))) && !(r.id.includes("horns") && existing.some((ir) => ir.id.includes("horns")))
    );
    return candidates.length > 0 ? pick3(candidates) : null;
  }
  var PASTEL_TINTS = ["#e8f8ed", "#fff3d6", "#e6f4ff", "#fce8f2", "#efeaff", "#fff0e0", "#e3f9f5", "#f5f0ff"];
  function startNavianOtsukai(container, level, practice, cb) {
    let destroyed = false;
    const timers = [];
    const configs = [
      { itemKinds: 1, maxQty: 2, hideOrder: false, fieldCount: 8, rounds: 3, forks: 0, forkChoices: 2, initRules: 0, hasMidClue: false, allowTraitRules: false, allowRulePeek: false },
      { itemKinds: 2, maxQty: 2, hideOrder: false, fieldCount: 10, rounds: 3, forks: 0, forkChoices: 2, initRules: 0, hasMidClue: false, allowTraitRules: false, allowRulePeek: false },
      { itemKinds: 2, maxQty: 2, hideOrder: true, fieldCount: 12, rounds: 4, forks: 1, forkChoices: 2, initRules: 1, hasMidClue: false, allowTraitRules: false, allowRulePeek: true },
      { itemKinds: 3, maxQty: 2, hideOrder: true, fieldCount: 12, rounds: 4, forks: 2, forkChoices: 3, initRules: 1, hasMidClue: true, allowTraitRules: false, allowRulePeek: false },
      { itemKinds: 3, maxQty: 3, hideOrder: true, fieldCount: 15, rounds: 4, forks: 3, forkChoices: 3, initRules: 2, hasMidClue: true, allowTraitRules: true, allowRulePeek: false }
    ];
    const cfg = practice ? { itemKinds: 1, maxQty: 2, hideOrder: false, fieldCount: 8, rounds: 2, forks: 1, forkChoices: 2, initRules: 1, hasMidClue: false, allowTraitRules: false, allowRulePeek: true } : configs[Math.min(4, Math.max(0, level - 1))];
    const stoneConfigs = [
      { cols: 3, pairs: 3, similar: false },
      { cols: 4, pairs: 4, similar: false },
      { cols: 5, pairs: 5, similar: false },
      { cols: 4, pairs: 6, similar: false },
      { cols: 4, pairs: 8, similar: true }
    ];
    const stoneCfg = practice ? { cols: 3, pairs: 3, similar: false } : stoneConfigs[Math.min(4, Math.max(0, level - 1))];
    const schedule = (fn, ms) => {
      const id = window.setTimeout(() => {
        if (!destroyed) fn();
      }, ms);
      timers.push(id);
      return id;
    };
    const specialists = NAVIANS.filter((n) => n.traits.specialty === "\u304A\u3064\u304B\u3044");
    const requesterPool = specialists.length > 0 ? specialists : getNaviansForMiniGame("oboeru");
    const guide = getNaviansForMiniGame("oboeru")[0] ?? NAVIANS[0];
    const requesterImg = (n, size) => `<img src="${n.uiIcon}" alt="${n.name}" style="width:${size}px;height:${size}px;object-fit:contain;">`;
    function showModeSelect() {
      cb.onStatus(practice ? "\u308C\u3093\u3057\u3085\u3046\uFF1A\u3059\u304D\u306A\u904A\u3073\u65B9\u3092\u3048\u3089\u307C\u3046" : `\u30EC\u30D9\u30EB ${level}\uFF1A\u3059\u304D\u306A\u904A\u3073\u65B9\u3092\u3048\u3089\u307C\u3046`);
      container.innerHTML = `
      <div class="mg-prompt-banner">\u{1F9FA} \u3069\u3061\u3089\u306E\u904A\u3073\u65B9\u306B\u3059\u308B\uFF1F</div>
      ${renderNavianCheerChip(guide, "\u304A\u3064\u304B\u3044\u306B\u884C\u304F\uFF1F\u305D\u308C\u3068\u3082\u907A\u8DE1\u306E\u77F3\u677F\u3042\u308F\u305B\uFF1F\u3059\u304D\u306A\u65B9\u3092\u3048\u3089\u3093\u3067\u306D\uFF01", "ot-mode-cheer")}
      <div class="ot-request-card card-pop-in">
        <button type="button" class="btn btn-emerald btn-lg" id="ot-mode-main" style="width:100%;">\u{1F9FA} \u304A\u3064\u304B\u3044\u30E2\u30FC\u30C9</button>
        <div style="font-size:13.5px;color:#7a5c44;font-weight:700;">
          ${guide.name}\u305F\u3061\u306E \u304A\u306D\u304C\u3044\u3092\u304A\u307C\u3048\u3066\u3001\u7269\u3092\u96C6\u3081\u3066\u308F\u305F\u305D\u3046\uFF01${cfg.forks > 0 ? "\u3068\u3061\u3085\u3046\u306E\u5206\u304B\u308C\u9053\u3067\u306F\u300C\u9053\u306E\u304A\u3084\u304F\u305D\u304F\u300D\u3082\u304A\u307C\u3048\u308B\u3088\u3002" : ""}
        </div>
        <button type="button" class="btn btn-sky btn-lg" id="ot-mode-stone" style="width:100%;">\u{1FAA8} \u3044\u305B\u304D\u306E\u77F3\u677F\u3042\u308F\u305B</button>
        <div style="font-size:13.5px;color:#7a5c44;font-weight:700;">
          \u77F3\u677F\u30922\u679A\u3081\u304F\u3063\u3066\u3001\u304A\u306A\u3058\u30CA\u30D3\u30A2\u30F3\u306E\u30DA\u30A2\u3092\u305D\u308D\u3048\u308B \u4EFB\u610F\u30E2\u30FC\u30C9\u3060\u3088\uFF08${stoneCfg.pairs}\u30DA\u30A2${stoneCfg.similar ? "\u30FB\u3088\u304F\u4F3C\u305F\u5B50\u304C\u307E\u304E\u308C\u308B\u3088" : ""}\uFF09\u3002
        </div>
      </div>
    `;
      container.querySelector("#ot-mode-main")?.addEventListener("click", () => {
        audio.playPop();
        startErrand();
      });
      container.querySelector("#ot-mode-stone")?.addEventListener("click", () => {
        audio.playPop();
        startStoneMode();
      });
    }
    function startErrand() {
      let round = 0;
      let score = 0;
      let roundMistakes = 0;
      const maxScore = cfg.rounds * 25;
      function startRound() {
        if (destroyed) return;
        roundMistakes = 0;
        cb.onStatus(`\u3060\u3044 ${round + 1} \u3082\u3093 / ${cfg.rounds}`);
        const requester = requesterPool[round % requesterPool.length] ?? NAVIANS[0];
        const chosenItems = shuffle5(ITEMS).slice(0, cfg.itemKinds);
        const order = chosenItems.map((item, i) => ({
          item,
          qty: i === 0 ? Math.min(cfg.maxQty, 1 + Math.floor(Math.random() * cfg.maxQty)) : 1 + Math.floor(Math.random() * Math.min(2, cfg.maxQty))
        }));
        const orderText = order.map((o) => `${o.item.emoji}${o.item.name}\u3092 ${o.qty}\u3053`).join("\u3001");
        const forkRules = cfg.forks > 0 ? buildRuleBundle(cfg.initRules, cfg.allowTraitRules) : [];
        const extraRule = cfg.hasMidClue && cfg.forks > 0 ? pickExtraRule(forkRules) : null;
        const showRequestPhase = () => {
          audio.playNavianCry(requester.traits.soundType);
          container.innerHTML = `
        <div class="ot-request-card">
          <div>
            ${requesterImg(requester, 112)}
            <div class="ot-navian-name">${requester.emoji} ${requester.name}\u306E\u304A\u306D\u304C\u3044</div>
          </div>
          <div class="ot-speech-bubble">
            <div style="font-size:14px;color:#7a5c44;margin-bottom:8px;">\u300C\u3053\u308C\u3092 \u3042\u3064\u3081\u3066\u304D\u3066\u307B\u3057\u3044\u306A\uFF01\u300D</div>
            <div class="ot-order-chips">
              ${order.map(
            (o) => `
                <div class="ot-order-chip" style="background:${o.item.bg};">
                  <span style="font-size:28px;">${o.item.emoji}</span>
                  <span><strong>${o.item.name}</strong> \xD7 ${o.qty}\u3053</span>
                </div>
              `
          ).join("")}
            </div>
            ${cfg.hideOrder ? `<div style="font-size:12.5px;color:#b8660b;margin-top:8px;">\u{1F9E0} \u3057\u3063\u304B\u308A\u304A\u307C\u3048\u305F\u3089\u51FA\u767A\u3057\u3088\u3046\uFF01\uFF08\u308F\u3059\u308C\u305F\u3089\u300C\u30E1\u30E2\u3092\u898B\u308B\u300D\u3082OK\uFF09</div>` : `<div style="font-size:12.5px;color:#2a7549;margin-top:8px;">\u{1F4DD} \u304A\u306D\u304C\u3044\u3092\u898B\u306A\u304C\u3089\u3086\u3063\u304F\u308A\u96C6\u3081\u3089\u308C\u308B\u3088\uFF01</div>`}
            ${cfg.forks > 0 ? `<div style="font-size:12.5px;color:#8f4e0a;margin-top:6px;">\u{1F332} \u3068\u3061\u3085\u3046\u306B\u5206\u304B\u308C\u9053\u304C\u3042\u308B\u3088\u3002\u300C\u9053\u306E\u304A\u3084\u304F\u305D\u304F\u300D\u3082 \u3053\u306E\u3042\u3068 \u3044\u3063\u3057\u3087\u306B\u304A\u307C\u3048\u3088\u3046\uFF01</div>` : ""}
          </div>
          <button type="button" class="btn btn-emerald btn-lg" id="ot-go">\u{1F9FA} \u304A\u3064\u304B\u3044\u3078\u51FA\u767A\uFF01</button>
        </div>
      `;
          container.querySelector("#ot-go")?.addEventListener("click", () => {
            audio.playPop();
            if (cfg.forks > 0) {
              showForkBriefing();
            } else {
              showCollectPhase();
            }
          });
        };
        let currentFork = 0;
        let midClueShown = false;
        const showForkBriefing = () => {
          cb.onStatus(`\u3060\u3044 ${round + 1} \u3082\u3093 / ${cfg.rounds}\uFF08\u9053\u306E\u304A\u3084\u304F\u305D\u304F\u3092\u304A\u307C\u3048\u3088\u3046\uFF09`);
          container.innerHTML = `
        <div class="mg-prompt-banner">
          \u{1F9ED} <strong>${requester.name}</strong>\u306E\u304A\u3064\u304B\u3044\u306E \u3068\u3061\u3085\u3046\u3060\u3088\u3002\u3053\u306E\u300C\u9053\u306E\u304A\u3084\u304F\u305D\u304F\u300D\u3092\u304A\u307C\u3048\u3066\u9032\u3082\u3046\uFF01
        </div>
        <div class="fk-brief-card card-pop-in">
          <div class="fk-brief-guide">
            ${requesterImg(requester, 78)}
            <div style="font-size:13px;font-weight:800;color:#8f4e0a;">${requester.name}\u304B\u3089\u306E \u304A\u3084\u304F\u305D\u304F\u30E1\u30E2</div>
          </div>
          <div class="fk-rules-list">
            ${forkRules.map(
            (r, idx) => `
              <div class="fk-rule-item">
                <span class="fk-rule-num">\u304A\u3084\u304F\u305D\u304F ${idx + 1}</span>
                <span class="fk-rule-txt">${r.label}</span>
              </div>
            `
          ).join("")}
          </div>
          <div style="font-size:13px;color:#7a5c44;font-weight:700;">
            ${requester.emoji} ${requester.name}\u306E\u304A\u306D\u304C\u3044\uFF08${orderText}\uFF09\u3082 \u308F\u3059\u308C\u306A\u3044\u3067\u306D\uFF01
            ${extraRule ? "<br>\u203B\u3068\u3061\u3085\u3046\u3067 \u65B0\u3057\u3044\u304A\u3084\u304F\u305D\u304F\u304C 1\u3064\u3075\u3048\u308B\u3088\uFF01" : ""}
          </div>
          <button type="button" class="btn btn-emerald btn-lg" id="ot-fork-go">\u{1F680} \u304A\u307C\u3048\u305F\uFF01\u5206\u304B\u308C\u9053\u3078\u51FA\u767A\uFF01</button>
        </div>
      `;
          container.querySelector("#ot-fork-go")?.addEventListener("click", () => {
            audio.playPop();
            showFork();
          });
        };
        const showMidClue = () => {
          if (!extraRule) {
            showFork();
            return;
          }
          midClueShown = true;
          audio.playSwitchBanner();
          cb.onStatus(`\u3060\u3044 ${round + 1} \u3082\u3093 / ${cfg.rounds}\uFF08\u3042\u305F\u3089\u3057\u3044\u60C5\u5831\uFF01\uFF09`);
          container.innerHTML = `
        <div class="mg-prompt-banner">\u{1F4DC} \u3068\u3061\u3085\u3046\u306E\u770B\u677F\u3092 \u898B\u3064\u3051\u305F\u3088\uFF01</div>
        <div class="fk-brief-card card-pop-in">
          <div style="font-size:32px;">\u{1F4DC}\u2728</div>
          <div style="font-size:16px;font-weight:800;color:#b54524;">\u3042\u305F\u3089\u3057\u3044 \u304A\u3084\u304F\u305D\u304F\u304C \u8FFD\u52A0\u3055\u308C\u305F\uFF01</div>
          <div class="fk-rule-item fk-rule-new">
            <span class="fk-rule-num">\u3064\u3044\u304B\uFF01</span>
            <span class="fk-rule-txt">${extraRule.label}</span>
          </div>
          <div style="font-size:13.5px;color:#63472e;font-weight:700;">
            \u3055\u3044\u3057\u3087\u306E\u304A\u3084\u304F\u305D\u304F\u3068 \u3042\u308F\u305B\u3066\u5B88\u308D\u3046\uFF01${requester.name}\u306E\u304A\u306D\u304C\u3044\u3082 \u304A\u307C\u3048\u3066\u3044\u308B\u304B\u306A\uFF1F
          </div>
          <button type="button" class="btn btn-emerald btn-lg" id="ot-mid-go">\u{1F44D} \u308F\u304B\u3063\u305F\uFF01\u5148\u3078\u9032\u3080</button>
        </div>
      `;
          container.querySelector("#ot-mid-go")?.addEventListener("click", () => {
            audio.playPop();
            showFork();
          });
        };
        const showFork = () => {
          if (destroyed) return;
          if (extraRule && !midClueShown && currentFork >= 1) {
            showMidClue();
            return;
          }
          cb.onStatus(`\u3060\u3044 ${round + 1} \u3082\u3093 / ${cfg.rounds} \u30FB \u5206\u304B\u308C\u9053 ${currentFork + 1}/${cfg.forks}`);
          const activeRules = midClueShown && extraRule ? [...forkRules, extraRule] : [...forkRules];
          const validBranch = makeBranchMatching(activeRules, true);
          const branches = [{ data: validBranch, isValid: true }];
          for (let d = 1; d < cfg.forkChoices; d++) {
            branches.push({ data: makeBranchMatching(activeRules, false), isValid: false });
          }
          branches.sort(() => Math.random() - 0.5);
          let locked = false;
          const pips = Array.from({ length: cfg.forks }, (_, i) => {
            const cls = i < currentFork ? "done" : i === currentFork ? "now" : "";
            return `<span class="fk-pip ${cls}">${i < currentFork ? "\u2713" : i + 1}</span>`;
          }).join('<span class="fk-pip-line">\u2192</span>');
          container.innerHTML = `
        <div class="mg-prompt-banner">
          <span>\u{1F332} \u304A\u307C\u3048\u305F\u300C\u9053\u306E\u304A\u3084\u304F\u305D\u304F\u300D\u306B\u5408\u3046\u9053\u3092 \u3048\u3089\u307C\u3046\uFF01</span>
          ${cfg.allowRulePeek ? `<button type="button" class="btn btn-cream btn-sm" id="ot-rule-peek">\u{1F440} \u304A\u3084\u304F\u305D\u304F\u3092\u898B\u308B</button>` : ""}
        </div>
        ${renderNavianCheerChip(requester, "\u307C\u304F\u306E\u304A\u306D\u304C\u3044\u3082\u3001\u304A\u3084\u304F\u305D\u304F\u3082\u3001\u4E21\u65B9\u304A\u307C\u3048\u3066\u3044\u3066\u306D\uFF01", "ot-fork-cheer")}
        <div class="fk-progress-row">${pips}<span class="fk-pip-line">\u2192</span><span class="fk-pip goal">\u{1F9FA}</span></div>
        <div class="fk-branches-grid" style="grid-template-columns: repeat(${cfg.forkChoices}, 1fr);" id="ot-branches"></div>
        <div class="mg-feedback" id="ot-fork-fb">\u3069\u306E\u9053\u306A\u3089\u3001\u304A\u3084\u304F\u305D\u304F\u3092 \u305C\u3093\u3076\u5B88\u308C\u308B\u304B\u306A\uFF1F</div>
      `;
          const fbEl = container.querySelector("#ot-fork-fb");
          const gridEl = container.querySelector("#ot-branches");
          const cheerEl = container.querySelector("#ot-fork-cheer");
          container.querySelector("#ot-rule-peek")?.addEventListener("click", () => {
            audio.playPop();
            fbEl.textContent = `\u{1F4DD} \u304A\u3084\u304F\u305D\u304F\uFF1A${activeRules.map((r) => r.label).join(" \uFF0F ")}`;
            fbEl.style.color = "#8f4e0a";
          });
          branches.forEach((b, idx) => {
            const sym = SYMBOL_META[b.data.symbol];
            const door = DOOR_HEX[b.data.doorColor];
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "fk-branch-btn";
            btn.innerHTML = `
          <div class="fk-branch-head">\u9053 ${["A", "B", "C"][idx]}</div>
          <div class="fk-branch-visuals">
            <div class="fk-visual-item">
              ${renderDoorSvg(b.data.doorColor)}
              <span>${door.label}</span>
            </div>
            <div class="fk-visual-item">
              ${renderShapeSvg(b.data.symbol, sym.color, 44)}
              <span>${sym.label}</span>
            </div>
            <div class="fk-visual-item">
              ${renderNavianSvg(b.data.guardian, { size: 54, anim: "idle" })}
              <span>${b.data.guardian.wings ? "\u7FBD\u3042\u308A" : "\u7FBD\u306A\u3057"}\u30FB\u89D2${b.data.guardian.horns}\u672C</span>
            </div>
          </div>
        `;
            btn.addEventListener("click", () => {
              if (destroyed || locked) return;
              if (b.isValid) {
                locked = true;
                btn.classList.add("found");
                audio.playCorrect();
                spawnTapSparkle(btn, "\u2728 \u3059\u3059\u3081\u308B\uFF01", "ok");
                fbEl.textContent = "\u30CA\u30A4\u30B9\u5224\u65AD\uFF01\u304A\u3084\u304F\u305D\u304F\u3069\u304A\u308A\u306E\u9053\u3060\u306D\uFF01\u3053\u306E\u307E\u307E\u96C6\u3081\u306B\u3044\u3053\u3046\u2728";
                fbEl.style.color = "#2a8551";
                if (cheerEl) setCheerChip(cheerEl, requester, "\u3084\u3063\u305F\uFF01\u305D\u306E\u8ABF\u5B50\u3067\u9032\u3082\u3046\uFF01");
                currentFork++;
                if (currentFork >= cfg.forks) {
                  spawnRoundBurst(container, "\u{1F332}");
                  schedule(showCollectPhase, 950);
                } else {
                  schedule(showFork, 720);
                }
              } else {
                roundMistakes++;
                audio.playWrong();
                btn.classList.remove("wrong");
                void btn.offsetWidth;
                btn.classList.add("wrong");
                const broken = activeRules.find((r) => !r.matches(b.data));
                spawnTapSparkle(btn, "\u304A\u3084\u304F\u305D\u304F\u78BA\u8A8D\uFF01", "miss");
                fbEl.textContent = broken ? `\u{1F4A1} ${requester.name}\uFF1A\u300C\u3042\u3063\uFF01\u300E${broken.label}\u300F\u3060\u3063\u305F\u3088\u3002\u6B21\u306F\u3069\u306E\u9053\u304B\u306A\uFF1F\u300D` : "\u{1F4A1} \u304A\u3084\u304F\u305D\u304F\u3092 1\u3064\u305A\u3064 \u305F\u3057\u304B\u3081\u3066\u307F\u3088\u3046\u266A";
                fbEl.style.color = "#c24545";
              }
            });
            gridEl.appendChild(btn);
          });
        };
        const showCollectPhase = () => {
          const fieldItems = [];
          order.forEach((o) => {
            for (let k = 0; k < o.qty + 1; k++) {
              fieldItems.push(o.item);
            }
          });
          const decoys = ITEMS.filter((it) => !order.some((o) => o.item.id === it.id));
          while (fieldItems.length < cfg.fieldCount) {
            fieldItems.push(decoys[Math.floor(Math.random() * decoys.length)] ?? ITEMS[0]);
          }
          const board = shuffle5(fieldItems);
          const collected = {};
          let peekVisible = !cfg.hideOrder;
          let locked = false;
          const cols = 4;
          const renderMemoHtml = () => peekVisible ? order.map((o) => `<span class="ot-mini-chip" style="background:${o.item.bg};">${o.item.emoji}${o.item.name}\xD7${o.qty}</span>`).join("") : `<span style="color:#7a5c44;font-size:13px;">\u{1F9E0} \u304A\u307C\u3048\u305F\u5185\u5BB9\u3092\u601D\u3044\u3060\u3057\u3066\u96C6\u3081\u3088\u3046\uFF01</span>`;
          container.innerHTML = `
        <div class="mg-prompt-banner ot-top-bar">
          <div id="ot-memo-area" style="display:flex;flex-wrap:wrap;gap:6px;align-items:center;">${renderMemoHtml()}</div>
          ${cfg.hideOrder ? `<button type="button" class="btn btn-cream btn-sm" id="ot-peek">\u{1F4DD} \u30E1\u30E2\u3092\u3061\u3089\u3063\u3068\u898B\u308B</button>` : ""}
        </div>
        ${renderNavianCheerChip(requester, cfg.forks > 0 ? "\u5206\u304B\u308C\u9053\u3092\u306C\u3051\u305F\u306D\uFF01\u3042\u3068\u306F\u983C\u3093\u3060\u7269\u3092\u96C6\u3081\u308B\u3060\u3051\u3060\u3088\u266A" : "\u983C\u3093\u3060\u7269\u3092\u96C6\u3081\u3066\u304D\u3066\u306D\uFF01\u307E\u3063\u3066\u308B\u3088\u266A", "ot-collect-cheer")}
        <div class="ot-basket-bar" id="ot-basket">\u{1F9FA} \u304B\u3054\u306E\u4E2D\uFF1A\u307E\u3060\u304B\u3089\u3063\u307D</div>
        <div class="ot-field-grid" style="grid-template-columns: repeat(${cols}, 1fr);" id="ot-field"></div>
        <div style="margin-top:10px;display:flex;gap:10px;justify-content:center;">
          <button type="button" class="btn btn-emerald" id="ot-deliver">\u{1F381} ${requester.name}\u306B\u308F\u305F\u3059\uFF01</button>
        </div>
        <div class="mg-feedback" id="ot-fb">\u30BF\u30C3\u30D7\u3057\u3066 \u304B\u3054\u306B\u5165\u308C\u3088\u3046\uFF01\uFF08\u3082\u30461\u56DE\u30BF\u30C3\u30D7\u3067\u3082\u3069\u305B\u308B\u3088\uFF09</div>
      `;
          const fieldEl = container.querySelector("#ot-field");
          const basketEl = container.querySelector("#ot-basket");
          const fbEl = container.querySelector("#ot-fb");
          const memoEl = container.querySelector("#ot-memo-area");
          const cheerEl = container.querySelector("#ot-collect-cheer");
          const updateBasket = () => {
            const entries = Object.entries(collected).filter(([, c]) => c > 0);
            if (entries.length === 0) {
              basketEl.textContent = "\u{1F9FA} \u304B\u3054\u306E\u4E2D\uFF1A\u307E\u3060\u304B\u3089\u3063\u307D";
            } else {
              const text = entries.map(([id, c]) => {
                const it = ITEMS.find((x) => x.id === id);
                return `${it.emoji}${it.name}\xD7${c}`;
              }).join(" \uFF0F ");
              basketEl.textContent = `\u{1F9FA} \u304B\u3054\u306E\u4E2D\uFF1A${text}`;
            }
          };
          container.querySelector("#ot-peek")?.addEventListener("click", () => {
            audio.playPop();
            peekVisible = !peekVisible;
            memoEl.innerHTML = renderMemoHtml();
            const btn = container.querySelector("#ot-peek");
            if (btn) btn.textContent = peekVisible ? "\u{1F648} \u30E1\u30E2\u3092\u304B\u304F\u3059" : "\u{1F4DD} \u30E1\u30E2\u3092\u3061\u3089\u3063\u3068\u898B\u308B";
          });
          board.forEach((it) => {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "ot-item-btn";
            btn.style.background = it.bg;
            btn.innerHTML = `
          <span class="ot-item-emoji">${it.emoji}</span>
          <span class="ot-item-label">${it.name}</span>
        `;
            btn.addEventListener("click", () => {
              if (destroyed || locked) return;
              audio.playPop();
              if (btn.classList.contains("picked")) {
                btn.classList.remove("picked");
                collected[it.id] = Math.max(0, (collected[it.id] ?? 0) - 1);
              } else {
                btn.classList.add("picked");
                collected[it.id] = (collected[it.id] ?? 0) + 1;
                spawnTapSparkle(btn, it.emoji, "ok");
              }
              updateBasket();
            });
            fieldEl.appendChild(btn);
          });
          container.querySelector("#ot-deliver")?.addEventListener("click", () => {
            if (destroyed || locked) return;
            let hint = "";
            for (const o of order) {
              const have = collected[o.item.id] ?? 0;
              if (have < o.qty) {
                hint = `${o.item.emoji}${o.item.name}\u304C \u3042\u3068 ${o.qty - have}\u3053 \u305F\u308A\u306A\u3044\u307F\u305F\u3044\u3002\u3042\u3068\u4F55\u3053\u96C6\u3081\u308C\u3070\u3044\u3044\u304B\u306A\uFF1F`;
                break;
              }
              if (have > o.qty) {
                hint = `${o.item.emoji}${o.item.name}\u304C ${have - o.qty}\u3053 \u304A\u304A\u3044\u307F\u305F\u3044\u3002\u3044\u304F\u3064 \u3082\u3069\u305B\u3070\u3044\u3044\u304B\u306A\uFF1F`;
                break;
              }
            }
            if (!hint) {
              for (const [id, c] of Object.entries(collected)) {
                if (c > 0 && !order.some((o) => o.item.id === id)) {
                  const extra = ITEMS.find((x) => x.id === id);
                  hint = `\u3042\u308C\u3063\u3001${extra.emoji}${extra.name}\u306F \u305F\u306E\u3093\u3067\u3044\u306A\u3044\u3088\uFF01\u304B\u3054\u306E\u4E2D\u3092\u305F\u3057\u304B\u3081\u3066\u307F\u3088\u3046\u266A`;
                  break;
                }
              }
            }
            if (!hint) {
              locked = true;
              score += Math.max(10, 25 - roundMistakes * 4);
              audio.playCorrect();
              audio.playNavianCry(requester.traits.soundType);
              spawnRoundBurst(container, "\u{1F381}");
              fbEl.textContent = `\u{1F381} ${requester.name}\uFF1A\u300C\u3042\u308A\u304C\u3068\u3046\uFF01${orderText}\u3001\u30D0\u30C3\u30C1\u30EA\u3060\u3088\uFF01\u300D\u2728`;
              fbEl.style.color = "#2a8551";
              if (cheerEl) setCheerChip(cheerEl, requester, "\u308F\u30FC\u3044\uFF01\u5168\u90E8\u305D\u308D\u3063\u3066\u308B\uFF01\u3068\u3063\u3066\u3082\u3046\u308C\u3057\u3044\u306A\uFF01\u{1F389}");
              round++;
              schedule(() => round >= cfg.rounds ? cb.onComplete(score, maxScore) : startRound(), 1250);
            } else {
              roundMistakes++;
              audio.playWrong();
              fbEl.textContent = `\u{1F4A1} ${requester.name}\uFF1A\u300C${hint}\u300D`;
              fbEl.style.color = "#c24545";
              if (cheerEl) setCheerChip(cheerEl, requester, "\u3060\u3044\u3058\u3087\u3046\u3076\uFF01\u304B\u3054\u306E\u4E2D\u3068 \u304A\u306D\u304C\u3044\u3092\u304F\u3089\u3079\u3066\u307F\u3088\u3046\u266A");
            }
          });
        };
        showRequestPhase();
      }
      startRound();
    }
    function startStoneMode() {
      const scfg = stoneCfg;
      const pool = getNaviansForMiniGame("oboeru");
      const source = pool.length >= scfg.pairs ? pool : NAVIANS;
      const toCard = (n, tint) => ({
        id: n.id,
        emoji: n.emoji,
        uiIcon: n.uiIcon,
        name: n.name,
        tint
      });
      const chosen = scfg.similar ? shuffle5(source).slice(0, scfg.pairs).map((n) => toCard(n, "#f9eed6")) : shuffle5(source).slice(0, scfg.pairs).map((n, i) => toCard(n, PASTEL_TINTS[i % PASTEL_TINTS.length]));
      const deck = shuffle5([...chosen, ...chosen]);
      let matchedPairs = 0;
      let tries = 0;
      let firstIdx = null;
      let busy = false;
      const matched = new Array(deck.length).fill(false);
      const maxScore = scfg.pairs * 25;
      const updateStatus = () => {
        cb.onStatus(`\u77F3\u677F\u3042\u308F\u305B\uFF1A\u30DA\u30A2 ${matchedPairs} / ${scfg.pairs} \uFF5C \u3081\u304F\u3063\u305F\u56DE\u6570\uFF1A${tries}`);
      };
      updateStatus();
      container.innerHTML = `
    <div class="mg-prompt-banner">\u{1FAA8} \u77F3\u677F\u30922\u679A\u3081\u304F\u3063\u3066 \u304A\u306A\u3058\u30CA\u30D3\u30A2\u30F3\u306E\u30DA\u30A2\u3092\u305D\u308D\u3048\u3088\u3046\uFF01</div>
    ${renderNavianCheerChip(guide, "\u304A\u306A\u3058\u30CA\u30D3\u30A2\u30F3\u304C\u3069\u3053\u306B\u3044\u308B\u304B \u304A\u307C\u3048\u3066\u306D\uFF01", "ot-stone-cheer")}
    <div class="rune-grid" style="grid-template-columns: repeat(${scfg.cols}, 1fr);--cols:${scfg.cols};--rows:${Math.ceil(scfg.pairs * 2 / scfg.cols)};margin:0 auto;"></div>
    <div class="mg-feedback" id="ot-stone-fb">\u3069\u306E\u77F3\u677F\u304B\u3089\u3081\u304F\u308B\uFF1F\u304A\u307C\u3048\u3066\u3044\u308B\u5834\u6240\u306F\u3042\u308B\u304B\u306A\uFF1F</div>
    <div style="margin-top:8px;display:flex;justify-content:center;">
      <button type="button" class="btn btn-cream btn-sm" id="ot-stone-back">\u21A9\uFE0F \u904A\u3073\u65B9\u3092\u3048\u3089\u3073\u306A\u304A\u3059</button>
    </div>
  `;
      const gridEl = container.querySelector(".rune-grid");
      const fbEl = container.querySelector("#ot-stone-fb");
      const cheerEl = container.querySelector("#ot-stone-cheer");
      const tiles = [];
      container.querySelector("#ot-stone-back")?.addEventListener("click", () => {
        audio.playPop();
        showModeSelect();
      });
      function showBack(btn) {
        btn.classList.remove("lit", "ok");
        btn.style.background = "";
        btn.innerHTML = `<span style="font-size:26px;color:#8c6a32;">\u2726</span>`;
      }
      function showFront(btn, card, isOk = false) {
        btn.classList.toggle("lit", !isOk);
        btn.classList.toggle("ok", isOk);
        btn.style.background = isOk ? "" : card.tint;
        btn.innerHTML = `<img class="tile-navian-img" src="${card.uiIcon}" alt="${card.name}"><span class="tile-navian-name">${card.name}</span>`;
      }
      deck.forEach((card, idx) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "rune-tile";
        showBack(btn);
        btn.addEventListener("click", () => {
          if (destroyed || busy || matched[idx] || idx === firstIdx) return;
          showFront(btn, card, false);
          audio.playPop();
          if (firstIdx === null) {
            firstIdx = idx;
            fbEl.textContent = `${card.emoji} ${card.name}\u304C\u51FA\u305F\u3088\uFF01\u3082\u30461\u679A\u306F\u3069\u3053\u3060\u3063\u305F\u304B\u306A\uFF1F`;
            fbEl.style.color = "#7a5c44";
            return;
          }
          tries++;
          const prevIdx = firstIdx;
          firstIdx = null;
          updateStatus();
          if (deck[prevIdx].id === card.id) {
            matched[prevIdx] = true;
            matched[idx] = true;
            showFront(tiles[prevIdx], deck[prevIdx], true);
            showFront(btn, card, true);
            matchedPairs++;
            audio.playCorrect();
            spawnTapSparkle(btn, `${card.emoji} \u30DA\u30A2\uFF01\u2728`, "ok");
            updateStatus();
            fbEl.textContent = matchedPairs >= scfg.pairs ? `${card.emoji} \u305C\u3093\u3076\u306E\u30DA\u30A2\u304C\u305D\u308D\u3063\u305F\u3088\uFF01\u2728` : `${card.emoji} ${card.name}\u30DA\u30A2\u305B\u3044\u308A\u3064\uFF01\u3059\u3054\u3044\u306D\u266A \u3042\u3068 ${scfg.pairs - matchedPairs} \u30DA\u30A2\u3060\u3088\uFF01`;
            fbEl.style.color = "#2a8551";
            if (cheerEl && matchedPairs < scfg.pairs) setCheerChip(cheerEl, guide, "\u30DA\u30A2\u305B\u3044\u308A\u3064\uFF01\u3064\u304E\u306F\u3069\u306E\u77F3\u677F\u3060\u3063\u305F\u304B\u306A\uFF1F");
            if (matchedPairs >= scfg.pairs) {
              spawnRoundBurst(container, card.emoji);
              if (cheerEl) setCheerChip(cheerEl, guide, "\u305C\u3093\u3076\u305D\u308D\u3063\u305F\u306D\uFF01\u907A\u8DE1\u306E\u305F\u304B\u3089\u3082\u306E\u3092\u898B\u3064\u3051\u305F\u307F\u305F\u3044\uFF01\u{1F389}");
              const extraTries = Math.max(0, tries - scfg.pairs);
              const score = Math.max(Math.round(maxScore * 0.4), maxScore - extraTries * 5);
              schedule(() => cb.onComplete(score, maxScore), 900);
            }
          } else {
            busy = true;
            audio.playWrong();
            fbEl.textContent = "\u304A\u3057\u3044\uFF012\u4EBA\u306E\u5834\u6240\u3092\u304A\u307C\u3048\u3066\u304A\u3053\u3046\u266A \u6B21\u306F\u5F53\u3066\u3089\u308C\u308B\u304B\u306A\uFF1F";
            fbEl.style.color = "#a8621c";
            schedule(() => {
              showBack(tiles[prevIdx]);
              showBack(btn);
              busy = false;
            }, 780);
          }
        });
        gridEl.appendChild(btn);
        tiles.push(btn);
      });
    }
    showModeSelect();
    return {
      destroy() {
        destroyed = true;
        timers.forEach((id) => clearTimeout(id));
      }
    };
  }

  // src/games/navian-rescue.ts
  var DIR_DELTA = {
    up: { r: -1, c: 0 },
    down: { r: 1, c: 0 },
    left: { r: 0, c: -1 },
    right: { r: 0, c: 1 }
  };
  var DIR_ARROW = {
    up: "\u2B06\uFE0F",
    down: "\u2B07\uFE0F",
    left: "\u2B05\uFE0F",
    right: "\u27A1\uFE0F"
  };
  function hasPath(rows, cols, start, targets, walls) {
    const key = (r, c) => `${r},${c}`;
    const visited = /* @__PURE__ */ new Set([key(start.r, start.c)]);
    const queue = [start];
    while (queue.length > 0) {
      const cur = queue.shift();
      for (const d of Object.values(DIR_DELTA)) {
        const nr = cur.r + d.r;
        const nc = cur.c + d.c;
        const k = key(nr, nc);
        if (nr >= 0 && nr < rows && nc >= 0 && nc < cols && !walls.has(k) && !visited.has(k)) {
          visited.add(k);
          queue.push({ r: nr, c: nc });
        }
      }
    }
    return targets.every((t) => visited.has(key(t.r, t.c)));
  }
  var BASE_MASK = {
    straight: 1 | 4,
    // N-S
    corner: 1 | 2,
    // N-E
    tee: 1 | 2 | 4
    // N-E-S
  };
  function rotateMask(mask, rot) {
    let m = mask;
    for (let i = 0; i < rot % 4; i++) {
      let next = 0;
      if (m & 1) next |= 2;
      if (m & 2) next |= 4;
      if (m & 4) next |= 8;
      if (m & 8) next |= 1;
      m = next;
    }
    return m;
  }
  function generateSolvableBoard(size, minPathLen = size * 2 - 1) {
    let path = [];
    for (let attempt = 0; attempt < 60; attempt++) {
      const visited = /* @__PURE__ */ new Set(["0,0"]);
      const cur = [[0, 0]];
      let r = 0;
      let c = 0;
      while (!(r === size - 1 && c === size - 1)) {
        const dirs = [
          [0, 1],
          [1, 0],
          [0, -1],
          [-1, 0]
        ];
        const cands = dirs.map(([dr, dc]) => [r + dr, c + dc]).filter(([nr, nc]) => nr >= 0 && nr < size && nc >= 0 && nc < size && !visited.has(`${nr},${nc}`));
        if (cands.length === 0) break;
        const pick4 = cands[Math.floor(Math.random() * cands.length)];
        visited.add(`${pick4[0]},${pick4[1]}`);
        cur.push(pick4);
        r = pick4[0];
        c = pick4[1];
      }
      if (r === size - 1 && c === size - 1 && cur.length >= minPathLen) {
        path = cur;
        break;
      }
    }
    if (path.length === 0) {
      for (let c = 0; c < size; c++) path.push([0, c]);
      for (let r = 1; r < size; r++) path.push([r, size - 1]);
    }
    const grid = Array.from(
      { length: size },
      () => Array.from({ length: size }, () => ({
        kind: Math.random() < 0.5 ? "corner" : "straight",
        rot: Math.floor(Math.random() * 4)
      }))
    );
    for (let i = 0; i < path.length; i++) {
      const [r, c] = path[i];
      let need = 0;
      if (i > 0) {
        const [pr, pc] = path[i - 1];
        if (pr < r) need |= 1;
        if (pc > c) need |= 2;
        if (pr > r) need |= 4;
        if (pc < c) need |= 8;
      } else {
        need |= 8;
      }
      if (i < path.length - 1) {
        const [nr, nc] = path[i + 1];
        if (nr < r) need |= 1;
        if (nc > c) need |= 2;
        if (nr > r) need |= 4;
        if (nc < c) need |= 8;
      } else {
        need |= 2;
      }
      const isStraight = need === (1 | 4) || need === (2 | 8);
      const kind = isStraight ? "straight" : "corner";
      let solvedRot = 0;
      for (let rot = 0; rot < 4; rot++) {
        if (rotateMask(BASE_MASK[kind], rot) === need) {
          solvedRot = rot;
          break;
        }
      }
      const scramble = i > 0 && i < path.length - 1 ? (solvedRot + 1 + Math.floor(Math.random() * 3)) % 4 : solvedRot;
      grid[r][c] = {
        kind,
        rot: scramble,
        isStart: i === 0,
        isGoal: i === path.length - 1
      };
    }
    return grid;
  }
  var PANEL_DIRS = [
    { dr: -1, dc: 0, outBit: 1, inBit: 4 },
    { dr: 0, dc: 1, outBit: 2, inBit: 8 },
    { dr: 1, dc: 0, outBit: 4, inBit: 1 },
    { dr: 0, dc: -1, outBit: 8, inBit: 2 }
  ];
  function getConnectedCells(grid) {
    const size = grid.length;
    const connected = /* @__PURE__ */ new Set();
    const queue = [[0, 0]];
    connected.add("0,0");
    while (queue.length > 0) {
      const [r, c] = queue.shift();
      const mask = rotateMask(BASE_MASK[grid[r][c].kind], grid[r][c].rot);
      for (const d of PANEL_DIRS) {
        if (!(mask & d.outBit)) continue;
        const nr = r + d.dr;
        const nc = c + d.dc;
        if (nr < 0 || nr >= size || nc < 0 || nc >= size) continue;
        const key = `${nr},${nc}`;
        if (connected.has(key)) continue;
        const nMask = rotateMask(BASE_MASK[grid[nr][nc].kind], grid[nr][nc].rot);
        if (nMask & d.inBit) {
          connected.add(key);
          queue.push([nr, nc]);
        }
      }
    }
    return connected;
  }
  function getWalkPath(grid) {
    const size = grid.length;
    const goalKey = `${size - 1},${size - 1}`;
    const parent = /* @__PURE__ */ new Map();
    const visited = /* @__PURE__ */ new Set(["0,0"]);
    const queue = [[0, 0]];
    while (queue.length > 0) {
      const [r, c] = queue.shift();
      const mask = rotateMask(BASE_MASK[grid[r][c].kind], grid[r][c].rot);
      for (const d of PANEL_DIRS) {
        if (!(mask & d.outBit)) continue;
        const nr = r + d.dr;
        const nc = c + d.dc;
        if (nr < 0 || nr >= size || nc < 0 || nc >= size) continue;
        const key = `${nr},${nc}`;
        if (visited.has(key)) continue;
        const nMask = rotateMask(BASE_MASK[grid[nr][nc].kind], grid[nr][nc].rot);
        if (nMask & d.inBit) {
          visited.add(key);
          parent.set(key, `${r},${c}`);
          queue.push([nr, nc]);
        }
      }
    }
    if (!visited.has(goalKey)) return [];
    const path = [goalKey];
    let cur = goalKey;
    while (cur !== "0,0") {
      cur = parent.get(cur);
      path.unshift(cur);
    }
    return path;
  }
  function renderPipeSvg(cell, lit, startEmoji) {
    const mask = rotateMask(BASE_MASK[cell.kind], cell.rot);
    const pathColor = lit ? "#f5b942" : "#d6b485";
    const strokeColor = "#6b4926";
    let arms = "";
    if (mask & 1) arms += `<rect x="24" y="0" width="16" height="32" fill="${pathColor}" stroke="${strokeColor}" stroke-width="2.5"/>`;
    if (mask & 2) arms += `<rect x="32" y="24" width="32" height="16" fill="${pathColor}" stroke="${strokeColor}" stroke-width="2.5"/>`;
    if (mask & 4) arms += `<rect x="24" y="32" width="16" height="32" fill="${pathColor}" stroke="${strokeColor}" stroke-width="2.5"/>`;
    if (mask & 8) arms += `<rect x="0" y="24" width="32" height="16" fill="${pathColor}" stroke="${strokeColor}" stroke-width="2.5"/>`;
    const hub = `<circle cx="32" cy="32" r="10" fill="${pathColor}" stroke="${strokeColor}" stroke-width="2.5"/>`;
    const badge = cell.isStart ? `<text x="32" y="39" text-anchor="middle" font-size="22">${startEmoji}</text>` : "";
    return `<svg width="100%" height="100%" viewBox="0 0 64 64">${arms}${hub}${badge}</svg>`;
  }
  var LEVELS2 = [
    // Lv.1: 4×4・1体レスキュー (移動モードのみ、現行通り)
    [
      { kind: "move", rows: 4, cols: 4, rocks: 3, targets: 1 },
      { kind: "move", rows: 4, cols: 4, rocks: 3, targets: 1 },
      { kind: "move", rows: 4, cols: 4, rocks: 3, targets: 1 }
    ],
    // Lv.2: 5×5・岩回避 ＋ パネル 3×3 入門
    [
      { kind: "move", rows: 5, cols: 5, rocks: 6, targets: 1 },
      { kind: "panel", panelSize: 3 },
      { kind: "move", rows: 5, cols: 5, rocks: 6, targets: 1 },
      { kind: "panel", panelSize: 3 }
    ],
    // Lv.3: ①→②の順序レスキュー ＋ パネル 3×3 長め
    [
      { kind: "move", rows: 5, cols: 5, rocks: 6, targets: 2 },
      { kind: "panel", panelSize: 3, panelMinPath: 7 },
      { kind: "move", rows: 5, cols: 5, rocks: 6, targets: 2 },
      { kind: "panel", panelSize: 3, panelMinPath: 7 }
    ],
    // Lv.4: 6列の広い島・2体 ＋ パネル 4×4
    [
      { kind: "move", rows: 5, cols: 6, rocks: 8, targets: 2 },
      { kind: "panel", panelSize: 4 },
      { kind: "move", rows: 5, cols: 6, rocks: 8, targets: 2 },
      { kind: "panel", panelSize: 4 }
    ],
    // Lv.5: ルート予約モード ＋ パネル 5×5
    [
      { kind: "move", rows: 5, cols: 5, rocks: 5, targets: 1, planMode: true },
      { kind: "panel", panelSize: 5 },
      { kind: "move", rows: 5, cols: 5, rocks: 5, targets: 1, planMode: true },
      { kind: "panel", panelSize: 5 }
    ]
  ];
  function startNavianRescue(container, level, practice, cb) {
    let destroyed = false;
    const timers = [];
    const rounds = practice ? [
      { kind: "move", rows: 4, cols: 4, rocks: 2, targets: 1 },
      { kind: "move", rows: 4, cols: 4, rocks: 2, targets: 1 }
    ] : LEVELS2[Math.min(4, Math.max(0, level - 1))];
    const island = getNaviansForMiniGame("ugokasu");
    const rescuers = island.filter((n) => n.stage !== "boss");
    const rescuerFor = (i) => rescuers[i % rescuers.length] ?? island[0];
    const othersFor = (rescuerId, count, seed) => island.filter((n) => n.id !== rescuerId).sort((a, b) => (a.id.charCodeAt(0) + seed * 7) % 13 - (b.id.charCodeAt(0) + seed * 7) % 13).slice(0, count);
    let round = 0;
    let score = 0;
    let mistakes = 0;
    const maxScore = rounds.length * 25;
    const schedule = (fn, ms) => {
      const id = window.setTimeout(() => {
        if (!destroyed) fn();
      }, ms);
      timers.push(id);
    };
    let activeKeyHandler = null;
    const clearKeyHandler = () => {
      if (activeKeyHandler) {
        window.removeEventListener("keydown", activeKeyHandler);
        activeKeyHandler = null;
      }
    };
    const finishRound = (delay = 1e3) => {
      mistakes = 0;
      round++;
      schedule(() => round >= rounds.length ? cb.onComplete(score, maxScore) : startRound(), delay);
    };
    function startMoveRound(spec) {
      const rows = spec.rows ?? 4;
      const cols = spec.cols ?? 4;
      const rocks = spec.rocks ?? 3;
      const targetCount = spec.targets ?? 1;
      const planMode = spec.planMode ?? false;
      const rescuer = rescuerFor(round);
      const lostNavs = island.filter((n) => n.id !== rescuer.id).sort(() => Math.random() - 0.5).slice(0, targetCount);
      const guide = othersFor(rescuer.id, 1, round)[0] ?? rescuer;
      const start = { r: rows - 1, c: 0 };
      const key = (r, c) => `${r},${c}`;
      let walls = /* @__PURE__ */ new Set();
      let targetsPos = [];
      for (let attempt = 0; attempt < 80; attempt++) {
        walls = /* @__PURE__ */ new Set();
        targetsPos = [];
        const occupied = /* @__PURE__ */ new Set([key(start.r, start.c)]);
        for (let t = 0; t < targetCount; t++) {
          for (let g = 0; g < 40; g++) {
            const r = Math.floor(Math.random() * rows);
            const c = Math.floor(Math.random() * cols);
            const dist = Math.abs(r - start.r) + Math.abs(c - start.c);
            if (dist >= 2 && !occupied.has(key(r, c))) {
              occupied.add(key(r, c));
              targetsPos.push({ r, c });
              break;
            }
          }
        }
        let placedRocks = 0;
        for (let g = 0; g < 80 && placedRocks < rocks; g++) {
          const r = Math.floor(Math.random() * rows);
          const c = Math.floor(Math.random() * cols);
          if (!occupied.has(key(r, c))) {
            walls.add(key(r, c));
            if (hasPath(rows, cols, start, targetsPos, walls)) {
              occupied.add(key(r, c));
              placedRocks++;
            } else {
              walls.delete(key(r, c));
            }
          }
        }
        if (targetsPos.length === targetCount && hasPath(rows, cols, start, targetsPos, walls)) {
          break;
        }
      }
      let player = { ...start };
      let nextTargetIdx = 0;
      const rescued = /* @__PURE__ */ new Set();
      const plannedQueue = [];
      let locked = false;
      const renderView = (fbText, fbColor = "#7a5c44") => {
        const cellSize = cols >= 6 ? 48 : 54;
        const gridCellsHtml = Array.from({ length: rows * cols }, (_, i) => {
          const r = Math.floor(i / cols);
          const c = i % cols;
          const k = key(r, c);
          const isWall = walls.has(k);
          const isPlayer = player.r === r && player.c === c;
          const tIdx = targetsPos.findIndex((p, idx) => !rescued.has(idx) && p.r === r && p.c === c);
          let inner = "";
          let cls = "rs-cell";
          if (isWall) {
            cls += " rs-wall";
            inner = `<span style="font-size:24px;">\u{1FAA8}</span>`;
          } else if (isPlayer) {
            cls += " rs-player";
            inner = `
            <span style="display:flex;flex-direction:column;align-items:center;line-height:1;">
              ${renderNavianSvg(rescuer.traits, { size: cellSize - 18, anim: "bounce" })}
              <span style="font-size:9px;font-weight:800;color:#8a6414;max-width:${cellSize - 4}px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${rescuer.name}</span>
            </span>
          `;
          } else if (tIdx >= 0) {
            cls += " rs-target";
            inner = `
            ${targetCount > 1 ? `<span class="rs-order-badge">${tIdx + 1}</span>` : ""}
            <span style="display:flex;flex-direction:column;align-items:center;line-height:1;">
              <img class="tile-navian-img" style="width:32px;height:32px;" src="${lostNavs[tIdx].uiIcon}" alt="${lostNavs[tIdx].name}">
              <span style="font-size:9px;font-weight:800;color:#a03d63;max-width:${cellSize - 4}px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${lostNavs[tIdx].name}</span>
            </span>
          `;
          }
          return `<div class="${cls}" style="width:${cellSize}px;height:${cellSize}px;">${inner}</div>`;
        }).join("");
        container.innerHTML = `
        <div class="mg-prompt-banner">
          ${planMode ? `\u{1F9ED} <strong>\u30EB\u30FC\u30C8\u4E88\u7D04\u30E2\u30FC\u30C9\uFF01</strong> \u9032\u3080\u9806\u756A\u3092\u30DC\u30BF\u30F3\u3067\u4E88\u7D04\u3057\u3066\u304B\u3089\u300C\u{1F680} \u3057\u3085\u3063\u3071\u3064\uFF01\u300D\u3092\u304A\u305D\u3046\uFF01` : targetCount > 1 ? `\u{1F9ED} \u65B9\u5411\u30DC\u30BF\u30F3\u3067 <strong>\u2460 \u2192 \u2461 \u306E\u9806\u756A</strong> \u306B\u307E\u3044\u3054\u306E\u30CA\u30D3\u30A2\u30F3\u3092\u305F\u3059\u3051\u3088\u3046\uFF01` : `\u{1F9ED} \u65B9\u5411\u30DC\u30BF\u30F3\u3067 \u5CA9\u3092\u3088\u3051\u3066 \u307E\u3044\u3054\u306E <strong>${lostNavs[0].name}</strong> \u3092\u305F\u3059\u3051\u3088\u3046\uFF01`}
        </div>
        <span class="ns-mode-tag">\u{1F6B6} \u79FB\u52D5\u30E2\u30FC\u30C9</span>
        ${renderNavianCheerChip(guide, `${rescuer.emoji}${rescuer.name}\u3001${lostNavs.map((n) => n.name).join("\u3068")} \u3092\u305F\u3059\u3051\u3066\u306D\uFF01\u5CA9\u306B\u3076\u3064\u304B\u3089\u306A\u3044\u9053\u306F\u3069\u308C\u304B\u306A\uFF1F`, "mr-cheer")}
        <div class="rs-layout">
          <div class="rs-grid" style="grid-template-columns: repeat(${cols}, ${cellSize}px);">
            ${gridCellsHtml}
          </div>
          <div class="rs-controls-panel">
            ${planMode ? `
                  <div class="rs-plan-box">
                    <div style="font-size:12px;font-weight:800;color:#7a5c44;margin-bottom:4px;">\u4E88\u7D04\u3057\u305F\u30EB\u30FC\u30C8\uFF08${plannedQueue.length}\u6B69\uFF09</div>
                    <div class="rs-plan-chips">${plannedQueue.length ? plannedQueue.map((d) => DIR_ARROW[d]).join(" ") : "\uFF08\u307E\u3060\u306A\u3057\uFF09"}</div>
                  </div>
                ` : ""}
            <div class="rs-dpad">
              <div></div>
              <button type="button" class="rs-dir-btn" data-dir="up" aria-label="\u3046\u3048">\u2B06\uFE0F</button>
              <div></div>
              <button type="button" class="rs-dir-btn" data-dir="left" aria-label="\u3072\u3060\u308A">\u2B05\uFE0F</button>
              <button type="button" class="rs-dir-btn" data-dir="down" aria-label="\u3057\u305F">\u2B07\uFE0F</button>
              <button type="button" class="rs-dir-btn" data-dir="right" aria-label="\u307F\u304E">\u27A1\uFE0F</button>
            </div>
            ${planMode ? `
                  <div style="display:flex;gap:8px;justify-content:center;margin-top:8px;">
                    <button type="button" class="btn btn-cream btn-sm" id="rs-clear">\u21A9 \u3051\u3059</button>
                    <button type="button" class="btn btn-emerald btn-sm" id="rs-run">\u{1F680} \u3057\u3085\u3063\u3071\u3064\uFF01</button>
                  </div>
                ` : ""}
          </div>
        </div>
        <div class="mg-feedback" id="rs-fb" style="color:${fbColor};">${fbText ?? "\u3046\u3048\u30FB\u3057\u305F\u30FB\u3072\u3060\u308A\u30FB\u307F\u304E\u30DC\u30BF\u30F3\uFF08\u307E\u305F\u306F\u77E2\u5370\u30AD\u30FC\uFF09\u3067\u3046\u3054\u304B\u305D\u3046\uFF01"}</div>
      `;
        container.querySelectorAll(".rs-dir-btn").forEach((el) => {
          const dir = el.getAttribute("data-dir");
          el.addEventListener("click", () => handleDirInput(dir));
        });
        container.querySelector("#rs-clear")?.addEventListener("click", () => {
          if (destroyed || locked) return;
          audio.playPop();
          plannedQueue.pop();
          renderView("1\u6B69\u3082\u3069\u3057\u305F\u3088\uFF01");
        });
        container.querySelector("#rs-run")?.addEventListener("click", () => {
          if (destroyed || locked || plannedQueue.length === 0) return;
          runPlannedRoute();
        });
      };
      const stepMove = (dir) => {
        const d = DIR_DELTA[dir];
        const nr = player.r + d.r;
        const nc = player.c + d.c;
        if (nr < 0 || nr >= rows || nc < 0 || nc >= cols || walls.has(key(nr, nc))) {
          return "blocked";
        }
        player = { r: nr, c: nc };
        const hitIdx = targetsPos.findIndex((p, idx) => !rescued.has(idx) && p.r === nr && p.c === nc);
        if (hitIdx >= 0) {
          if (targetCount > 1 && hitIdx !== nextTargetIdx) {
            return "wrong-order";
          }
          rescued.add(hitIdx);
          nextTargetIdx++;
          if (rescued.size >= targetCount) return "all-done";
          return "rescued-one";
        }
        return "ok";
      };
      const handleDirInput = (dir) => {
        if (destroyed || locked) return;
        if (planMode) {
          if (plannedQueue.length >= 24) return;
          audio.playPop();
          plannedQueue.push(dir);
          renderView(`${DIR_ARROW[dir]} \u3092\u4E88\u7D04\u3057\u305F\u3088\uFF01`);
          return;
        }
        const res = stepMove(dir);
        if (res === "blocked") {
          mistakes++;
          audio.playWrong();
          renderView("\u{1F4A1} \u305D\u3063\u3061\u306F \u5CA9\u3084\u306F\u3057\u3063\u3053\u3067 \u3059\u3059\u3081\u306A\u3044\u3088\uFF01\u3079\u3064\u306E\u65B9\u5411\u3078\u3044\u3053\u3046\u266A", "#c24545");
          return;
        }
        if (res === "wrong-order") {
          mistakes++;
          audio.playWrong();
          renderView(`\u{1F4A1} \u307E\u305A\u306F\u300C${nextTargetIdx + 1}\u300D\u3070\u3093\u306E ${lostNavs[nextTargetIdx].name} \u304B\u3089 \u305F\u3059\u3051\u306B\u3044\u3053\u3046\uFF01`, "#c24545");
          return;
        }
        if (res === "rescued-one") {
          const doneIdx = nextTargetIdx - 1;
          audio.playCorrect();
          audio.playNavianCry(lostNavs[doneIdx].traits.soundType);
          renderView(`\u2728 ${doneIdx + 1}\u3070\u3093\u306E ${lostNavs[doneIdx].name} \u3092\u305F\u3059\u3051\u305F\u3088\uFF01\u3064\u304E\u306F ${nextTargetIdx + 1}\u3070\u3093\u306E ${lostNavs[nextTargetIdx].name} \u3078\uFF01`, "#2a8551");
          return;
        }
        if (res === "all-done") {
          locked = true;
          score += Math.max(12, 25 - mistakes * 3);
          audio.playCorrect();
          audio.playNavianCry(lostNavs[lostNavs.length - 1].traits.soundType);
          renderView("\u{1F389} \u307E\u3044\u3054\u306E\u30CA\u30D3\u30A2\u30F3\u3092 \u305C\u3093\u3044\u3093\u30EC\u30B9\u30AD\u30E5\u30FC\u6210\u529F\uFF01\u2728", "#2a8551");
          spawnRoundBurst(container, "\u{1F9ED}");
          finishRound(1e3);
          return;
        }
        audio.playPop();
        renderView("\u30C8\u30B3\u30C8\u30B3\u2026 \u3044\u3044\u305E\uFF01");
      };
      const runPlannedRoute = () => {
        locked = true;
        player = { ...start };
        rescued.clear();
        nextTargetIdx = 0;
        const steps = [...plannedQueue];
        steps.forEach((dir, idx) => {
          schedule(() => {
            if (destroyed) return;
            const res = stepMove(dir);
            if (res === "blocked") {
              mistakes++;
              audio.playWrong();
              locked = false;
              player = { ...start };
              plannedQueue.length = 0;
              renderView("\u{1F4A1} \u3068\u3061\u3085\u3046\u3067\u5CA9\u306B\u3076\u3064\u304B\u3063\u3061\u3083\u3063\u305F\uFF01\u3082\u3046\u3044\u3061\u3069\u30EB\u30FC\u30C8\u3092\u8003\u3048\u3066\u307F\u3088\u3046\u266A", "#c24545");
              return;
            }
            if (res === "all-done") {
              score += Math.max(15, 25 - mistakes * 3);
              mistakes = 0;
              audio.playCorrect();
              audio.playNavianCry(lostNavs[0].traits.soundType);
              renderView("\u{1F389} \u8A08\u753B\u3069\u304A\u308A\u306B \u30EC\u30B9\u30AD\u30E5\u30FC\u5927\u6210\u529F\uFF01\uFF01\u2728", "#2a8551");
              spawnRoundBurst(container, "\u{1F680}");
              finishRound(1e3);
              return;
            }
            audio.playPop();
            renderView(`\u30EB\u30FC\u30C8\u3058\u3063\u3053\u3046\u4E2D\u2026\uFF08${idx + 1}/${steps.length}\uFF09`);
            if (idx === steps.length - 1) {
              mistakes++;
              audio.playWrong();
              locked = false;
              player = { ...start };
              plannedQueue.length = 0;
              renderView("\u{1F4A1} \u3042\u3068\u3059\u3053\u3057\u3067\u5C4A\u304D\u305D\u3046\uFF01\u6B69\u6570\u3068\u65B9\u5411\u3092\u305F\u3057\u304B\u3081\u3066\u3082\u3046\u3044\u3061\u3069\u4E88\u7D04\u3057\u3088\u3046\u266A", "#c24545");
            }
          }, (idx + 1) * 260);
        });
      };
      activeKeyHandler = (e) => {
        if (e.key === "ArrowUp" || e.key === "w") {
          e.preventDefault();
          handleDirInput("up");
        } else if (e.key === "ArrowDown" || e.key === "s") {
          e.preventDefault();
          handleDirInput("down");
        } else if (e.key === "ArrowLeft" || e.key === "a") {
          e.preventDefault();
          handleDirInput("left");
        } else if (e.key === "ArrowRight" || e.key === "d") {
          e.preventDefault();
          handleDirInput("right");
        }
      };
      window.addEventListener("keydown", activeKeyHandler);
      renderView();
    }
    function startPanelRound(spec) {
      const size = spec.panelSize ?? 3;
      const traveler = rescuerFor(round);
      const goalFriend = othersFor(traveler.id, 1, round + 3)[0] ?? traveler;
      const grid = generateSolvableBoard(size, spec.panelMinPath ?? size * 2 - 1);
      let rotations = 0;
      let locked = false;
      let walkerKey = null;
      container.innerHTML = `
      <div class="mg-prompt-banner">\u{1F9E9} \u30D1\u30CD\u30EB\u3092\u30BF\u30C3\u30D7\u3057\u3066\u56DE\u3057\u3001${traveler.emoji}${traveler.name} \u304B\u3089 ${goalFriend.emoji}${goalFriend.name} \u306E\u3068\u3053\u308D\u307E\u3067\u9053\u3092\u3064\u306A\u3054\u3046\uFF01</div>
      <span class="ns-mode-tag">\u{1F9E9} \u30D1\u30CD\u30EB\u30E2\u30FC\u30C9</span>
      <div id="mr-cheer"></div>
      <div style="display:flex;justify-content:center;">
        <div class="path-grid" id="mr-grid" style="grid-template-columns: repeat(${size}, auto);--size:${size};"></div>
      </div>
      <div class="mg-feedback" id="mr-fb">\u3064\u306A\u304C\u3063\u305F\u9053\u306F\u9EC4\u8272\u304F\u5149\u308B\u3088\uFF01\u30B9\u30BF\u30FC\u30C8\u304B\u3089\u5149\u3092\u306E\u3070\u3057\u3066\u307F\u3088\u3046\u266A</div>
    `;
      const cheerWrap = container.querySelector("#mr-cheer");
      const gridEl = container.querySelector("#mr-grid");
      const fbEl = container.querySelector("#mr-fb");
      cheerWrap.innerHTML = renderNavianCheerChip(
        traveler,
        `${goalFriend.name}\u304C \u30B4\u30FC\u30EB\u3067\u5F85\u3063\u3066\u308B\u3088\uFF01\u9053\u304C\u3064\u306A\u304C\u3063\u305F\u3089 \u307C\u304F\u304C\u6B69\u3044\u3066\u3044\u304F\u306D\u266A`,
        "mr-cheer-chip"
      );
      const cheerEl = container.querySelector("#mr-cheer-chip");
      const renderBoard = () => {
        const connected = getConnectedCells(grid);
        gridEl.innerHTML = "";
        for (let r = 0; r < size; r++) {
          for (let c = 0; c < size; c++) {
            const cell = grid[r][c];
            const cellKey = `${r},${c}`;
            const isLit = connected.has(cellKey);
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = `path-cell${isLit ? " lit" : ""}`;
            btn.innerHTML = renderPipeSvg(cell, isLit, traveler.emoji);
            if (cell.isGoal) {
              const img = document.createElement("img");
              img.className = "km-face-overlay";
              img.src = goalFriend.uiIcon;
              img.alt = goalFriend.name;
              btn.appendChild(img);
              const nameTag = document.createElement("span");
              nameTag.textContent = goalFriend.name;
              nameTag.style.cssText = "position:absolute;left:4px;bottom:2px;font-size:9px;font-weight:800;color:#7a4d12;max-width:90%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;";
              btn.appendChild(nameTag);
            }
            if (walkerKey === cellKey) {
              const walker = document.createElement("span");
              walker.style.cssText = "position:absolute;inset:0;display:flex;align-items:center;justify-content:center;pointer-events:none;";
              walker.innerHTML = renderNavianSvg(traveler.traits, { size: 34, anim: "bounce" });
              btn.appendChild(walker);
            }
            btn.addEventListener("click", () => {
              if (destroyed || locked) return;
              cell.rot = (cell.rot + 1) % 4;
              rotations++;
              audio.playPop();
              renderBoard();
              const nowConnected = getConnectedCells(grid);
              if (nowConnected.has(`${size - 1},${size - 1}`)) {
                onPanelSolved();
              } else if (rotations > 0 && rotations % 6 === 0) {
                fbEl.textContent = "\u{1F4A1} \u30B9\u30BF\u30FC\u30C8\u304B\u3089\u5149\u3063\u3066\u3044\u308B\u9053\u306E\u5148\u306F\u3069\u3053\u304B\u306A\uFF1F\u305D\u306E\u5148\u306E\u30D1\u30CD\u30EB\u3092\u56DE\u3057\u3066\u307F\u3088\u3046\u266A";
                fbEl.style.color = "#7a5c44";
                setCheerChip(cheerEl, traveler, "\u5149\u306E\u5148\u3092\u305F\u3069\u308B\u3068 \u30D2\u30F3\u30C8\u306B\u306A\u308B\u3088\u266A");
              }
            });
            gridEl.appendChild(btn);
          }
        }
      };
      const onPanelSolved = () => {
        locked = true;
        audio.playCorrect();
        spawnTapSparkle(gridEl, "\u9053\u304C\u3064\u306A\u304C\u3063\u305F\uFF01\u2728", "ok");
        fbEl.textContent = `\u2728 \u9053\u304C\u3064\u306A\u304C\u3063\u305F\u3088\uFF01${traveler.name} \u304C ${goalFriend.name} \u306E\u3068\u3053\u308D\u3078\u6B69\u3044\u3066\u3044\u304F\u3088\u266A`;
        fbEl.style.color = "#2a8551";
        setCheerChip(cheerEl, traveler, "\u3084\u3063\u305F\u30FC\uFF01\u3064\u306A\u304C\u3063\u305F\uFF01\u3044\u304F\u3088\u30FC\u266A");
        const walk = getWalkPath(grid);
        walk.forEach((cellKey, i) => {
          schedule(() => {
            walkerKey = cellKey;
            audio.playPop();
            renderBoard();
            if (i === walk.length - 1) {
              audio.playCorrect();
              audio.playNavianCry(goalFriend.traits.soundType);
              spawnRoundBurst(container, goalFriend.emoji);
              fbEl.textContent = `\u{1F389} ${traveler.emoji}${traveler.name} \u304C ${goalFriend.emoji}${goalFriend.name} \u306E\u3068\u3053\u308D\u306B\u7740\u3044\u305F\u3088\uFF01\u3060\u3044\u305B\u3044\u3053\u3046\uFF01\u2728`;
              setCheerChip(cheerEl, goalFriend, "\u6765\u3066\u304F\u308C\u3066\u3042\u308A\u304C\u3068\u3046\uFF01\u9053\u3092\u3064\u306A\u3044\u3067\u304F\u308C\u3066 \u3046\u308C\u3057\u3044\u306A\u2728");
              score += Math.max(12, 25 - Math.max(0, rotations - size * 2));
              finishRound(1250);
            }
          }, 420 + i * 260);
        });
      };
      renderBoard();
    }
    function startRound() {
      if (destroyed) return;
      clearKeyHandler();
      cb.onStatus(`\u3060\u3044 ${round + 1} \u3082\u3093 / ${rounds.length}`);
      const spec = rounds[round];
      if (spec.kind === "panel") startPanelRound(spec);
      else startMoveRound(spec);
    }
    startRound();
    return {
      destroy() {
        destroyed = true;
        clearKeyHandler();
        timers.forEach((id) => clearTimeout(id));
      }
    };
  }

  // src/games/navian-rule-change.ts
  function shuffle6(arr) {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }
  function faceImg(navian, size = 30) {
    return `<img class="mg-navian-img" src="${navian.uiIcon}" alt="${navian.name}" style="width:${size}px;height:${size}px;">`;
  }
  function navianWrongHint(rule, t) {
    switch (rule) {
      case "color":
        return `\u3053\u306E\u5B50\u306F\u300C${t.mainColor}\u300D\u3044\u308D\u3060\u3088\uFF01\u3044\u307E\u306F\u8272\u3060\u3051\u898B\u3088\u3046\u3002\u7FBD\u3084\u89D2\u306F\u898B\u306A\u304F\u3066OK\u266A`;
      case "wings":
        return t.wings ? "\u305B\u306A\u304B\u3092\u898B\u3066\uFF01\u3053\u306E\u5B50\u306F\u300C\u7FBD\u3042\u308A\u300D\u3060\u3088\uFF01\u6B21\u306F\u3069\u3053\u3092\u898B\u308B\uFF1F" : "\u305B\u306A\u304B\u3092\u3088\u304F\u898B\u3066\u3002\u3053\u306E\u5B50\u306F\u300C\u7FBD\u306A\u3057\u300D\u3060\u3088\uFF01\u8272\u306F\u898B\u306A\u304F\u3066OK\u266A";
      case "horns":
        return `\u3042\u305F\u307E\u306E\u4E0A\u3092\u898B\u3066\uFF01\u3053\u306E\u5B50\u306F\u300C${t.horns > 0 ? "\u89D2\u3042\u308A" : "\u89D2\u306A\u3057"}\u300D\u3060\u3088\uFF01\u6B21\u306F\u3069\u3053\u3092\u898B\u308B\uFF1F`;
      case "shape":
        return `\u304B\u3089\u3060\u306E\u5F62\u306F\u300C${t.bodyShape}\u300D\u3060\u3088\uFF01\u8272\u306F\u898B\u306A\u304F\u3066OK\u266A`;
      case "andBlueWings": {
        if (t.mainColor !== "\u3042\u304A" && t.wings) return `\u7FBD\u306F\u3042\u308B\u3051\u3069\u300C${t.mainColor}\u300D\u3044\u308D\u3060\u3088\uFF01\u9752\u3058\u3083\u306A\u3044\u306D\uFF01`;
        if (t.mainColor === "\u3042\u304A" && !t.wings) return "\u9752\u3044\u3051\u3069\u300C\u7FBD\u304C\u306A\u3044\u300D\u3088\uFF012\u3064\u3068\u3082\u5408\u3046\u304B\u306A\uFF1F";
        if (t.mainColor === "\u3042\u304A" && t.wings) return "\u9752\u304F\u3066\u7FBD\u3082\u3042\u308B\u3088\uFF01\u300C\u9752\u304F\u3066\u7FBD\u3042\u308A\u300D\u306E\u7BB1\u3060\u3088\uFF01";
        return "\u8272\u3082\u7FBD\u3082\u3061\u304C\u3046\u3088\uFF01\u8272\u3068\u7FBD\u3001\u3069\u3063\u3061\u3082\u898B\u3066\u307F\u3088\u3046\u266A";
      }
      case "andHornsTail": {
        if (t.horns !== 2 && t.tail === "\u3057\u307E\u6A21\u69D8") return `\u3057\u307E\u3057\u3063\u307D\u3060\u3051\u3069\u3001\u89D2\u304C\u300C${t.horns}\u672C\u300D\u3060\u3088\uFF01`;
        if (t.horns === 2 && t.tail !== "\u3057\u307E\u6A21\u69D8") return `\u89D2\u306F2\u672C\u3060\u3051\u3069\u3001\u3057\u3063\u307D\u304C\u300C${t.tail}\u300D\u3060\u3088\uFF01`;
        if (t.horns === 2 && t.tail === "\u3057\u307E\u6A21\u69D8") return "\u89D2\u304C2\u672C\u3067\u3001\u3057\u307E\u3057\u3063\u307D\u3082\u3042\u308B\u3088\uFF01\u300C\u89D22\u672C\uFF06\u3057\u307E\u3057\u3063\u307D\u300D\u306E\u7BB1\u3060\u3088\uFF01";
        return `\u89D2\u306F${t.horns}\u672C\u3001\u3057\u3063\u307D\u306F\u300C${t.tail}\u300D\u3060\u3088\uFF012\u3064\u3068\u3082\u898B\u3066\u307F\u3088\u3046\u266A`;
      }
      case "wingsReverse":
        return t.wings ? "\u7FBD\u306F\u3042\u308B\u3088\uFF01\u3067\u3082 \u304E\u3083\u304F\u5834\u6240\u3060\u304B\u3089\u300C\u7FBD\u3042\u308A\u300D\u306F\u53F3\u306E\u7BB1\u3060\u3088\uFF01" : "\u7FBD\u306F\u306A\u3044\u3088\uFF01\u304E\u3083\u304F\u5834\u6240\u3060\u304B\u3089\u300C\u7FBD\u306A\u3057\u300D\u306F\u5DE6\u306E\u7BB1\u3060\u3088\uFF01";
      default:
        return "\u3046\u3048\u306E\u30EB\u30FC\u30EB\u3092\u3082\u3046\u3044\u3061\u3069\u898B\u3066\u307F\u3088\u3046\u266A";
    }
  }
  function makeNavianTraits(rule) {
    const coin = () => Math.random() < 0.5;
    switch (rule) {
      case "color":
        return createRandomTraits({
          mainColor: coin() ? "\u3042\u304B" : "\u3042\u304A",
          wings: coin(),
          horns: coin() ? 0 : 2,
          hornColor: "\u3042\u304B",
          bodyShape: coin() ? "\u4E38\u578B" : "\u3068\u304C\u308A"
        });
      case "wings":
      case "wingsReverse":
        return createRandomTraits({
          mainColor: coin() ? "\u3042\u304B" : "\u3042\u304A",
          wings: coin(),
          horns: coin() ? 0 : 2,
          hornColor: "\u304D\u3044\u308D",
          bodyShape: coin() ? "\u4E38\u578B" : "\u3068\u304C\u308A"
        });
      case "horns":
        return createRandomTraits({
          mainColor: coin() ? "\u3042\u304B" : "\u3042\u304A",
          wings: coin(),
          horns: coin() ? 0 : 2,
          hornColor: "\u3042\u304B",
          bodyShape: coin() ? "\u4E38\u578B" : "\u3068\u304C\u308A"
        });
      case "shape":
        return createRandomTraits({
          mainColor: coin() ? "\u3042\u304B" : "\u3042\u304A",
          wings: coin(),
          horns: coin() ? 0 : 2,
          hornColor: "\u3057\u308D",
          bodyShape: coin() ? "\u4E38\u578B" : "\u3068\u304C\u308A"
        });
      case "andBlueWings": {
        const r = Math.random();
        if (r < 0.45) return createRandomTraits({ mainColor: "\u3042\u304A", wings: true });
        if (r < 0.7) return createRandomTraits({ mainColor: "\u3042\u304A", wings: false });
        return createRandomTraits({ mainColor: coin() ? "\u307F\u3069\u308A" : "\u3042\u304B", wings: true });
      }
      case "andHornsTail": {
        const r = Math.random();
        if (r < 0.45) return createRandomTraits({ horns: 2, hornColor: "\u3042\u304B", tail: "\u3057\u307E\u6A21\u69D8" });
        if (r < 0.72) return createRandomTraits({ horns: 2, hornColor: "\u3042\u304B", tail: "\u307E\u308B\u3044" });
        return createRandomTraits({ horns: 1, hornColor: "\u3042\u304B", tail: "\u3057\u307E\u6A21\u69D8" });
      }
      default:
        return createRandomTraits({});
    }
  }
  function navianBins(rule) {
    switch (rule) {
      case "color":
        return {
          banner: "\u{1F3A8} \u3044\u307E\u306E\u30EB\u30FC\u30EB\uFF1A\u300C\u3044\u308D\u300D\u3067\u308F\u3051\u3088\u3046\uFF01",
          bins: [
            { label: "\u{1F534} \u3042\u304B", sub: "\u8D64\u3044\u304B\u3089\u3060", color: "#eb5959", matches: (t) => t.mainColor === "\u3042\u304B" },
            { label: "\u{1F535} \u3042\u304A", sub: "\u9752\u3044\u304B\u3089\u3060", color: "#4a99eb", matches: (t) => t.mainColor === "\u3042\u304A" }
          ]
        };
      case "wings":
        return {
          banner: "\u{1FABD} \u3044\u307E\u306E\u30EB\u30FC\u30EB\uFF1A\u300C\u7FBD\u300D\u3067\u308F\u3051\u3088\u3046\uFF01",
          bins: [
            { label: "\u{1FABD} \u7FBD\u3042\u308A", sub: "\u305B\u306A\u304B\u306B\u7FBD\u304C\u3042\u308B", color: "#44b574", matches: (t) => t.wings },
            { label: "\u{1F43E} \u7FBD\u306A\u3057", sub: "\u7FBD\u306F\u306A\u3044\u3088", color: "#d98a36", matches: (t) => !t.wings }
          ]
        };
      case "horns":
        return {
          banner: "\u{1F984} \u3044\u307E\u306E\u30EB\u30FC\u30EB\uFF1A\u300C\u89D2\u300D\u3067\u308F\u3051\u3088\u3046\uFF01",
          bins: [
            { label: "\u2728 \u89D2\u3042\u308A", sub: "\u3042\u305F\u307E\u306B\u89D2\u304C\u3042\u308B", color: "#e05872", matches: (t) => t.horns > 0 },
            { label: "\u{1F95A} \u89D2\u306A\u3057", sub: "\u3064\u308B\u3093\u3068\u89D2\u306A\u3057", color: "#4ba9e8", matches: (t) => t.horns === 0 }
          ]
        };
      case "shape":
        return {
          banner: "\u{1F537} \u3044\u307E\u306E\u30EB\u30FC\u30EB\uFF1A\u300C\u304B\u305F\u3061\u300D\u3067\u308F\u3051\u3088\u3046\uFF01",
          bins: [
            { label: "\u26AA \u4E38\u578B", sub: "\u307E\u308B\u3044\u30B7\u30EB\u30A8\u30C3\u30C8", color: "#8c6be6", matches: (t) => t.bodyShape === "\u4E38\u578B" },
            { label: "\u2B50 \u3068\u304C\u308A", sub: "\u30AB\u30AF\u30AB\u30AF\u3068\u304C\u308A\u5F62", color: "#e69b2c", matches: (t) => t.bodyShape === "\u3068\u304C\u308A" }
          ]
        };
      case "andBlueWings":
        return {
          banner: "\u{1F499}\u{1FABD} \u3044\u307E\u306E\u30EB\u30FC\u30EB\uFF1A\u300C\u9752\u304F\u3066\u7FBD\u3042\u308A\u300D\u306E\u5B50\u3092\u96C6\u3081\u3088\u3046\uFF01\uFF082\u3064\u306E\u6761\u4EF6\uFF09",
          bins: [
            { label: "\u{1F499}\u{1FABD} \u9752\u304F\u3066\u7FBD\u3042\u308A", sub: "\u3069\u3063\u3061\u3082OK", color: "#3f96cc", matches: (t) => t.mainColor === "\u3042\u304A" && t.wings },
            { label: "\u{1F4E6} \u305D\u308C\u3044\u304C\u3044", sub: "\u3069\u308C\u304B\u304C\u3061\u304C\u3046", color: "#9c7c5c", matches: (t) => !(t.mainColor === "\u3042\u304A" && t.wings) }
          ]
        };
      case "andHornsTail":
        return {
          banner: "\u2728 \u3044\u307E\u306E\u30EB\u30FC\u30EB\uFF1A\u300C\u89D22\u672C\uFF06\u3057\u307E\u3057\u3063\u307D\u300D\u306E\u5B50\u3092\u96C6\u3081\u3088\u3046\uFF01\uFF082\u3064\u306E\u6761\u4EF6\uFF09",
          bins: [
            { label: "\u2728 \u89D22\u672C\uFF06\u3057\u307E\u3057\u3063\u307D", sub: "2\u3064\u3068\u3082\u3042\u3066\u306F\u307E\u308B", color: "#8c6be6", matches: (t) => t.horns === 2 && t.tail === "\u3057\u307E\u6A21\u69D8" },
            { label: "\u{1F4E6} \u305D\u308C\u3044\u304C\u3044", sub: "\u3069\u308C\u304B\u304C\u3061\u304C\u3046", color: "#9c7c5c", matches: (t) => !(t.horns === 2 && t.tail === "\u3057\u307E\u6A21\u69D8") }
          ]
        };
      case "wingsReverse":
        return {
          banner: "\u{1F504} \u304E\u3083\u304F\u5834\u6240\u30EB\u30FC\u30EB\uFF1A\u7FBD\u306E\u7BB1\u306E\u5834\u6240\u304C \u3044\u3064\u3082\u3068\u53CD\u5BFE\u3060\u3088\uFF01",
          bins: [
            { label: "\u{1F43E} \u7FBD\u306A\u3057", sub: "\u3053\u3063\u3061\u304C\u300C\u306A\u3057\u300D", color: "#d98a36", matches: (t) => !t.wings },
            { label: "\u{1FABD} \u7FBD\u3042\u308A", sub: "\u3053\u3063\u3061\u304C\u300C\u3042\u308A\u300D", color: "#44b574", matches: (t) => t.wings }
          ]
        };
      default:
        return { banner: "", bins: [] };
    }
  }
  function makeNavianTrial(rule) {
    const t = makeNavianTraits(rule);
    const { banner, bins } = navianBins(rule);
    const correctBin = bins.find((b) => b.matches(t));
    return {
      rule,
      skin: "navian",
      banner,
      isReverse: rule === "wingsReverse",
      stageHtml: `<div class="br-stage-card card-pop-in">${renderNavianSvg(t, { size: 120, anim: "idle" })}</div>`,
      layout: "navianBins",
      choices: bins.map((b) => ({
        labelText: b.label,
        html: `<div class="br-pod-title" style="color:${b.color};">${b.label}</div><div class="br-pod-sub">${b.sub}</div>`,
        cls: "br-pod-btn",
        style: `border-color:${b.color};`,
        correct: b === correctBin,
        wrongHint: navianWrongHint(rule, t),
        sparkLabel: "\u2728 \u305B\u3044\u304B\u3044\uFF01"
      })),
      correctFb: `\u30CA\u30A4\u30B9\u304D\u308A\u304B\u3048\uFF01\u300C${correctBin.label}\u300D\u3067\u3070\u3063\u3061\u308A\uFF01\u2728`,
      cryTraits: t
    };
  }
  var ITEM_COLORS = [
    { key: "red", name: "\u3042\u304B", hex: "#f06363" },
    { key: "blue", name: "\u3042\u304A", hex: "#4ba9e8" },
    { key: "yellow", name: "\u304D\u3044\u308D", hex: "#f5bd42" }
  ];
  var ITEM_SHAPES = [
    { key: "circle", name: "\u307E\u308B" },
    { key: "star", name: "\u307B\u3057" },
    { key: "triangle", name: "\u3055\u3093\u304B\u304F" }
  ];
  function makeItemTrial(rule, faces) {
    const size = Math.random() < 0.5 ? "big" : "small";
    const svgSize = size === "big" ? 104 : 56;
    if (rule === "color") {
      const col2 = ITEM_COLORS[Math.floor(Math.random() * 2)];
      const shp2 = ITEM_SHAPES[Math.floor(Math.random() * ITEM_SHAPES.length)];
      const bins = ITEM_COLORS.slice(0, 2);
      return {
        rule,
        skin: "item",
        banner: "\u{1F3A8} \u3044\u307E\u306E\u30EB\u30FC\u30EB\uFF1A\u300C\u3044\u308D\u300D\u3067\u7BB1\u306B\u308F\u3051\u3088\u3046\uFF01",
        stageHtml: `<div class="sort-stage"><div class="sort-item-card card-pop-in">${renderShapeSvg(shp2.key, col2.hex, svgSize)}</div></div>`,
        layout: "itemBins",
        choices: bins.map((b, i) => ({
          labelText: `${b.name}\u306E\u7BB1`,
          html: `${faceImg(faces[i % faces.length])}<span style="font-size:26px;">\u{1F4E6}</span><span>${b.name}\u306E\u7BB1</span>`,
          cls: "sort-bin",
          correct: b.key === col2.key,
          wrongHint: `\u3053\u306E\u30A2\u30A4\u30C6\u30E0\u306F\u300C${col2.name}\u300D\u3044\u308D\u3060\u3088\uFF01\u5F62\u306F\u898B\u306A\u304F\u3066OK\u266A`,
          sparkLabel: "\u{1F4E6} \u3074\u3063\u305F\u308A\uFF01\u2728"
        })),
        correctFb: `\u3074\u3063\u305F\u308A\uFF01\u300C${col2.name}\u300D\u306E\u7BB1\u3060\u306D\uFF01\u2728`
      };
    }
    const col = ITEM_COLORS[Math.floor(Math.random() * ITEM_COLORS.length)];
    const shp = ITEM_SHAPES[Math.floor(Math.random() * ITEM_SHAPES.length)];
    return {
      rule,
      skin: "item",
      banner: "\u{1F537} \u3044\u307E\u306E\u30EB\u30FC\u30EB\uFF1A\u300C\u304B\u305F\u3061\u300D\u3067\u7BB1\u306B\u308F\u3051\u3088\u3046\uFF01",
      stageHtml: `<div class="sort-stage"><div class="sort-item-card card-pop-in">${renderShapeSvg(shp.key, col.hex, svgSize)}</div></div>`,
      layout: "itemBins",
      choices: ITEM_SHAPES.map((b, i) => ({
        labelText: `${b.name}\u306E\u7BB1`,
        html: `${faceImg(faces[i % faces.length])}<span style="font-size:26px;">\u{1F4E6}</span><span>${b.name}\u306E\u7BB1</span>`,
        cls: "sort-bin",
        correct: b.key === shp.key,
        wrongHint: `\u5F62\u306F\u300C${shp.name}\u300D\u3060\u3088\uFF01\u8272\u306F\u898B\u306A\u304F\u3066OK\u266A \u6B21\u306F\u3069\u3053\u3092\u898B\u308B\uFF1F`,
        sparkLabel: "\u{1F4E6} \u3074\u3063\u305F\u308A\uFF01\u2728"
      })),
      correctFb: `\u3074\u3063\u305F\u308A\uFF01\u300C${shp.name}\u300D\u306E\u7BB1\u3060\u306D\uFF01\u2728`
    };
  }
  var BALLOON_COLORS = [
    { name: "\u3042\u304B", hex: "#f06363" },
    { name: "\u3042\u304A", hex: "#4cb5f5" },
    { name: "\u304D\u3044\u308D", hex: "#ffd447" },
    { name: "\u307F\u3069\u308A", hex: "#4ec978" }
  ];
  var BALLOON_SHAPES = [
    { key: "star", name: "\u307B\u3057" },
    { key: "heart", name: "\u30CF\u30FC\u30C8" },
    { key: "circle", name: "\u307E\u308B" },
    { key: "diamond", name: "\u3072\u3057\u5F62" }
  ];
  function makeBalloonTrial(rule, faces, choiceCount) {
    const cPool = shuffle6(BALLOON_COLORS);
    const sPool = shuffle6(BALLOON_SHAPES);
    const nums = shuffle6([1, 2, 3, 4, 5, 6, 7, 8, 9]).slice(0, choiceCount);
    const maxNum = Math.max(...nums);
    let banner = "";
    let isMatch;
    let wrongHint;
    let correctFb = "";
    if (rule === "color") {
      const target = cPool[0];
      banner = `\u{1F388} \u3044\u307E\u306E\u30EB\u30FC\u30EB\uFF1A\u300C${target.name}\u300D\u306E\u98A8\u8239\u3092\u308F\u308D\u3046\uFF01`;
      isMatch = (b) => b.colorName === target.name;
      wrongHint = (b) => `\u305D\u306E\u98A8\u8239\u306F\u300C${b.colorName}\u300D\u3060\u3088\u3002\u3055\u304C\u3059\u306E\u306F\u300C${target.name}\u300D\u266A \u6B21\u306F\u3069\u3053\u3092\u898B\u308B\uFF1F`;
      correctFb = `\u30D1\u30F3\u30C3\uFF01\u300C${target.name}\u300D\u306E\u98A8\u8239\u3060\u306D\uFF01\u{1F389}`;
    } else if (rule === "shape") {
      const target = sPool[0];
      banner = `\u{1F388} \u3044\u307E\u306E\u30EB\u30FC\u30EB\uFF1A\u300C${target.name}\u300D\u306E\u30DE\u30FC\u30AF\u306E\u98A8\u8239\u3092\u308F\u308D\u3046\uFF01`;
      isMatch = (b) => b.shapeKey === target.key;
      wrongHint = (b) => `\u305D\u306E\u98A8\u8239\u306F\u300C${b.shapeName}\u300D\u306E\u30DE\u30FC\u30AF\u3060\u3088\u3002\u3055\u304C\u3059\u306E\u306F\u300C${target.name}\u300D\u266A`;
      correctFb = `\u30D1\u30F3\u30C3\uFF01\u300C${target.name}\u300D\u306E\u98A8\u8239\u3060\u306D\uFF01\u{1F389}`;
    } else {
      banner = "\u{1F388} \u3044\u307E\u306E\u30EB\u30FC\u30EB\uFF1A\u300C\u3044\u3061\u3070\u3093\u5927\u304D\u306A\u6570\u300D\u306E\u98A8\u8239\u3092\u308F\u308D\u3046\uFF01";
      isMatch = (b) => b.num === maxNum;
      wrongHint = (b) => `\u305D\u306E\u6570\u5B57\u306F\u300C${b.num}\u300D\u3060\u3088\u3002\u3082\u3063\u3068\u5927\u304D\u306A\u6570\u306F\u3042\u308B\u304B\u306A\uFF1F`;
      correctFb = `\u30D1\u30F3\u30C3\uFF01\u3044\u3061\u3070\u3093\u5927\u304D\u306A\u300C${maxNum}\u300D\u3060\u306D\uFF01\u{1F389}`;
    }
    const balloons = [];
    if (rule === "maxnum") {
      for (let i = 0; i < choiceCount; i++) {
        balloons.push({
          colorName: cPool[i % cPool.length].name,
          colorHex: cPool[i % cPool.length].hex,
          shapeKey: sPool[i % sPool.length].key,
          shapeName: sPool[i % sPool.length].name,
          num: nums[i]
        });
      }
    } else if (rule === "color") {
      const target = cPool[0];
      balloons.push({ colorName: target.name, colorHex: target.hex, shapeKey: sPool[0].key, shapeName: sPool[0].name, num: nums[0] });
      for (let i = 1; i < choiceCount; i++) {
        const oc = cPool[1 + (i - 1) % (cPool.length - 1)];
        const os = sPool[i % sPool.length];
        balloons.push({ colorName: oc.name, colorHex: oc.hex, shapeKey: os.key, shapeName: os.name, num: nums[i] });
      }
    } else {
      const target = sPool[0];
      balloons.push({ colorName: cPool[0].name, colorHex: cPool[0].hex, shapeKey: target.key, shapeName: target.name, num: nums[0] });
      for (let i = 1; i < choiceCount; i++) {
        const oc = cPool[i % cPool.length];
        const os = sPool[1 + (i - 1) % (sPool.length - 1)];
        balloons.push({ colorName: oc.name, colorHex: oc.hex, shapeKey: os.key, shapeName: os.name, num: nums[i] });
      }
    }
    const ordered = shuffle6(balloons);
    return {
      rule,
      skin: "balloon",
      banner,
      stageHtml: "",
      layout: "balloons",
      choices: ordered.map((b, i) => ({
        labelText: `${b.colorName}\u30FB${b.shapeName}\u30FB${b.num}`,
        html: `
<span style="position:absolute;top:4px;left:6px;" aria-hidden="true">${faceImg(faces[i % faces.length], 26)}</span>
<div class="crt-shape-wrap">${renderShapeSvg(b.shapeKey, b.colorHex, 58)}</div>
<span class="crt-num-badge">${b.num}</span>
`,
        cls: "crt-balloon",
        correct: isMatch(b),
        wrongHint: wrongHint(b),
        sparkLabel: "\u30D1\u30F3\u30C3\uFF01\u{1F389}"
      })),
      correctFb
    };
  }
  function buildPlan(level, practice) {
    const seg = (rule, skins) => skins.map((skin) => ({ rule, skin }));
    if (practice) {
      return [...seg("color", ["navian", "item", "navian"]), ...seg("wings", ["navian", "navian", "navian"])];
    }
    switch (Math.min(5, Math.max(1, level))) {
      case 1:
        return [...seg("color", ["navian", "navian", "navian", "navian"]), ...seg("wings", ["navian", "navian", "navian", "navian"])];
      case 2:
        return [
          ...seg("color", ["navian", "item", "navian", "item", "navian"]),
          ...seg("horns", ["navian", "navian", "navian", "navian", "navian"])
        ];
      case 3:
        return [
          ...seg("color", ["navian", "item", "balloon", "navian"]),
          ...seg("wings", ["navian", "navian", "navian", "navian"]),
          ...seg("shape", ["item", "balloon", "navian", "item"])
        ];
      case 4:
        return [
          ...seg("color", ["navian", "item", "balloon", "item"]),
          ...seg("andBlueWings", ["navian", "navian", "navian", "navian"]),
          ...seg("maxnum", ["balloon", "balloon", "balloon", "balloon"])
        ];
      default:
        return [
          ...seg("color", ["item", "navian", "balloon"]),
          ...seg("andHornsTail", ["navian", "navian", "navian", "navian"]),
          ...seg("wingsReverse", ["navian", "navian", "navian", "navian"]),
          ...seg("maxnum", ["balloon", "balloon", "balloon"])
        ];
    }
  }
  function startNavianRuleChange(container, level, practice, cb) {
    let destroyed = false;
    const timers = [];
    const plan = buildPlan(level, practice);
    const total = plan.length;
    const switchesAt = [];
    plan.forEach((step, i) => {
      if (i > 0 && step.rule !== plan[i - 1].rule) switchesAt.push(i);
    });
    const circus = getNaviansForMiniGame("kirikae");
    const host = circus[0];
    const buddy = circus[1] ?? circus[0];
    const faces = circus.slice(0, 4);
    let idx = 0;
    let score = 0;
    let streak = 0;
    let locked = false;
    let currentRule = null;
    const perTrial = 25;
    const maxScore = total * perTrial;
    const schedule = (fn, ms) => {
      const id = window.setTimeout(() => {
        if (!destroyed) fn();
      }, ms);
      timers.push(id);
    };
    container.innerHTML = `
<div class="mg-prompt-banner rc-rule-banner" id="rc-banner"></div>
${renderNavianCheerChip(host, "\u30EB\u30FC\u30EB\u304C\u304B\u308F\u3063\u305F\u3089\u3001\u982D\u3082\u5207\u308A\u304B\u3048\u3088\u3046\uFF01\u307C\u304F\u304C\u5408\u56F3\u3059\u308B\u3088\uFF01", "rc-cheer")}
<div id="rc-timeline-wrap"></div>
<div id="rc-stage"></div>
<div class="mg-feedback" id="rc-fb">\u3046\u3048\u306E\u300C\u3044\u307E\u306E\u30EB\u30FC\u30EB\u300D\u3092\u898B\u3066\u3001\u6B63\u3057\u3044\u307B\u3046\u3092\u30BF\u30C3\u30D7\u3057\u3088\u3046\uFF01</div>
`;
    const bannerEl = container.querySelector("#rc-banner");
    const cheerEl = container.querySelector("#rc-cheer");
    const timelineEl = container.querySelector("#rc-timeline-wrap");
    const stageEl = container.querySelector("#rc-stage");
    const fbEl = container.querySelector("#rc-fb");
    const say = (good, text) => {
      fbEl.textContent = text;
      fbEl.style.color = good ? "#2a8551" : "#c24545";
    };
    function renderTimeline() {
      const items = Array.from({ length: total }, (_, i) => {
        const done = i < idx;
        const now = i === idx;
        const isSwitchPoint = switchesAt.includes(i);
        return `${isSwitchPoint ? '<span class="rc-tl-switch" title="\u3053\u3053\u3067\u30EB\u30FC\u30EB\u30C1\u30A7\u30F3\u30B8\uFF01">\u{1F3AA}</span>' : ""}<span class="rc-tl-dot${done ? " done" : ""}${now ? " now" : ""}"></span>`;
      }).join("");
      return `<div class="rc-timeline">${items}</div>`;
    }
    function makeTrial(step) {
      if (step.skin === "item") return makeItemTrial(step.rule, faces);
      if (step.skin === "balloon") return makeBalloonTrial(step.rule, faces, 4);
      return makeNavianTrial(step.rule);
    }
    function showRuleSwitchBanner(trial, announcer) {
      audio.playSwitchBanner();
      setCheerChip(cheerEl, announcer, `\u30EB\u30FC\u30EB\u30C1\u30A7\u30F3\u30B8\uFF01\u3064\u304E\u306F\u3060\u3088\uFF01`);
      bannerEl.className = `mg-prompt-banner rc-rule-banner${trial.isReverse ? " is-reverse" : ""}`;
      bannerEl.innerHTML = `<span>${trial.banner}</span>`;
      stageEl.innerHTML = `
<div class="rc-switch-card card-pop-in">
<div style="font-size:40px;">${trial.isReverse ? "\u{1F504}\u{1F3AA}\u2728" : "\u{1F3AA}\u2728"}</div>
<div class="rc-switch-title">${trial.isReverse ? "\u304E\u3083\u304F\u5834\u6240\u30C1\u30A7\u30F3\u30B8\uFF01" : "\u30EB\u30FC\u30EB\u30C1\u30A7\u30F3\u30B8\uFF01"}</div>
<div class="rc-switch-desc">${trial.banner}</div>
<div class="rc-switch-preview">
${trial.choices.map((c) => `<span class="rc-preview-chip" style="border-color:#e6a23c;color:#8a5a12;">${c.labelText}</span>`).join("")}
</div>
</div>
`;
      say(false, "\u304D\u3082\u3061\u3092\u5207\u308A\u304B\u3048\u3088\u3046\uFF01\u3042\u305F\u3089\u3057\u3044\u30EB\u30FC\u30EB\u306F\u306A\u306B\u304B\u306A\uFF1F");
      schedule(() => renderTrial(trial), 1350);
    }
    function renderTrial(trial) {
      if (destroyed) return;
      locked = false;
      currentRule = trial.rule;
      cb.onStatus(`\u306E\u3053\u308A ${total - idx} \u984C\uFF08${idx + 1} / ${total}\uFF09`);
      bannerEl.className = `mg-prompt-banner rc-rule-banner${trial.isReverse ? " is-reverse" : ""}`;
      bannerEl.innerHTML = `
<span>${trial.banner}</span>
${streak >= 2 ? `<span class="rc-streak-pill">\u{1F525} ${streak}\u308C\u3093\u305E\u304F\uFF01</span>` : ""}
`;
      timelineEl.innerHTML = renderTimeline();
      let choicesHtml = "";
      if (trial.layout === "navianBins") {
        choicesHtml = `<div class="br-pods-row" style="grid-template-columns: repeat(${trial.choices.length}, 1fr);" id="rc-choices"></div>`;
      } else if (trial.layout === "itemBins") {
        choicesHtml = `<div class="sort-bins" id="rc-choices"></div>`;
      } else {
        const cols = 2;
        choicesHtml = `<div class="crt-grid" style="grid-template-columns: repeat(${cols}, 1fr);--cols:${cols};--rows:${Math.ceil(trial.choices.length / cols)};" id="rc-choices"></div>`;
      }
      stageEl.innerHTML = `${trial.stageHtml}${choicesHtml}`;
      say(true, "\u3046\u3048\u306E\u300C\u3044\u307E\u306E\u30EB\u30FC\u30EB\u300D\u3092\u898B\u3066\u3001\u6B63\u3057\u3044\u307B\u3046\u3092\u30BF\u30C3\u30D7\u3057\u3088\u3046\uFF01");
      fbEl.style.color = "";
      const choicesEl = stageEl.querySelector("#rc-choices");
      trial.choices.forEach((choice) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = choice.cls;
        if (choice.style) btn.setAttribute("style", choice.style);
        btn.innerHTML = choice.html;
        btn.addEventListener("click", () => {
          if (destroyed || locked) return;
          if (choice.correct) {
            locked = true;
            score += perTrial;
            streak++;
            btn.classList.add(trial.layout === "balloons" ? "popped" : "found");
            audio.playCorrect();
            if (trial.cryTraits) audio.playNavianCry(trial.cryTraits.soundType);
            spawnTapSparkle(btn, streak >= 3 ? `\u{1F525} ${streak}\u308C\u3093\u305E\u304F\uFF01` : choice.sparkLabel, "ok");
            say(true, trial.correctFb);
            if (streak >= 2) setCheerChip(cheerEl, buddy, "\u3070\u3063\u3061\u308A\u5207\u308A\u304B\u3048\uFF01\u305D\u306E\u8ABF\u5B50\uFF01\u2728");
            idx++;
            if (idx >= total) {
              spawnRoundBurst(container, "\u{1F3AA}");
              setCheerChip(cheerEl, buddy, "\u3055\u3044\u3054\u307E\u3067\u5207\u308A\u304B\u3048\u540D\u4EBA\uFF01\u30B5\u30FC\u30AB\u30B9\u5927\u6210\u529F\uFF01\u{1F389}");
              schedule(() => cb.onComplete(score, maxScore), 760);
            } else {
              schedule(showNext, 560);
            }
          } else {
            streak = 0;
            audio.playWrong();
            btn.classList.remove("wrong");
            void btn.offsetWidth;
            btn.classList.add("wrong");
            spawnTapSparkle(btn, "\u30EB\u30FC\u30EB\u78BA\u8A8D\uFF01", "miss");
            say(false, `\u{1F4A1} ${choice.wrongHint}`);
            setCheerChip(cheerEl, host, "\u304A\u3057\u3044\uFF01\u3061\u304C\u3046\u3068\u3053\u308D\u306F\u3069\u3053\u304B\u306A\uFF1F");
          }
        });
        choicesEl.appendChild(btn);
      });
    }
    function showNext() {
      if (destroyed || idx >= total) return;
      const step = plan[idx];
      const trial = makeTrial(step);
      const isSwitch = currentRule !== null && step.rule !== currentRule;
      if (isSwitch) {
        const segIndex = switchesAt.indexOf(idx);
        const announcer = circus[(segIndex + 1) % circus.length] ?? host;
        showRuleSwitchBanner(trial, announcer);
      } else {
        renderTrial(trial);
      }
    }
    showNext();
    return {
      destroy() {
        destroyed = true;
        timers.forEach((id) => clearTimeout(id));
      }
    };
  }

  // src/games/navian-shuffle-carnival.ts
  var BOX_THEMES = [
    { roof: "#eb5959", stripe: "#fff4dc", body: "#d94848", trim: "#ffd15c" },
    { roof: "#4a99eb", stripe: "#e8f6ff", body: "#357ec9", trim: "#ffd15c" },
    { roof: "#44b574", stripe: "#eafcf0", body: "#2f965a", trim: "#ffe082" },
    { roof: "#9c6de0", stripe: "#f5eeff", body: "#7c4fc2", trim: "#ffe082" },
    { roof: "#f09137", stripe: "#fff5e6", body: "#cf741f", trim: "#fff4dc" }
  ];
  var MEMORY = { cols: 3, rows: 2, targets: 3, showMs: 2600 };
  function startNavianShuffleCarnival(container, level, practice, cb) {
    let destroyed = false;
    const timers = [];
    const configs = [
      { boxes: 3, swaps: 4, swapMs: 700, revealMs: 2200, rounds: 3, targets: 1, memoryRounds: false },
      { boxes: 3, swaps: 6, swapMs: 560, revealMs: 2e3, rounds: 4, targets: 1, memoryRounds: false },
      { boxes: 4, swaps: 6, swapMs: 500, revealMs: 1900, rounds: 4, targets: 1, memoryRounds: false },
      { boxes: 4, swaps: 8, swapMs: 410, revealMs: 1700, rounds: 4, targets: 1, memoryRounds: true },
      { boxes: 5, swaps: 10, swapMs: 340, revealMs: 1600, rounds: 5, targets: 2, memoryRounds: false }
    ];
    const cfg = practice ? { boxes: 3, swaps: 3, swapMs: 760, revealMs: 2400, rounds: 2, targets: 1, memoryRounds: false } : configs[Math.min(4, Math.max(0, level - 1))];
    const pool = getNaviansForMiniGame("kirikae");
    const castPool = pool.length >= cfg.boxes ? pool : NAVIANS;
    const guide = pool[3] ?? pool[0] ?? NAVIANS[0];
    let round = 0;
    let score = 0;
    const maxScore = cfg.rounds * 25;
    const schedule = (fn, ms) => {
      const id = window.setTimeout(() => {
        if (!destroyed) fn();
      }, ms);
      timers.push(id);
    };
    function shuffled(arr) {
      const a = [...arr];
      for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
      }
      return a;
    }
    function pickCast(count) {
      return shuffled(castPool).slice(0, count);
    }
    const namesOf = (list) => list.map((n) => `\u300C${n.name}\u300D`).join("\u3068");
    function finishRound(delayMs) {
      round++;
      schedule(() => round >= cfg.rounds ? cb.onComplete(score, maxScore) : startRound(), delayMs);
    }
    function startRound() {
      if (destroyed) return;
      cb.onStatus(`\u3060\u3044 ${round + 1} \u3082\u3093 / ${cfg.rounds}`);
      if (cfg.memoryRounds && round % 2 === 1) {
        startMemoryRound();
      } else {
        startShuffleRound();
      }
    }
    function startShuffleRound() {
      const cast = pickCast(cfg.boxes);
      const targetBoxIdxs = shuffled(Array.from({ length: cfg.boxes }, (_, i) => i)).slice(0, cfg.targets);
      const targets = targetBoxIdxs.map((i) => cast[i]);
      const targetSet = new Set(targetBoxIdxs);
      const dual = cfg.targets > 1;
      const slotOfBox = Array.from({ length: cfg.boxes }, (_, i) => i);
      const openedBoxes = /* @__PURE__ */ new Set();
      const foundBoxes = /* @__PURE__ */ new Set();
      let phase = "reveal";
      let shuffleStarted = false;
      let mistakes = 0;
      const chipsHtml = targets.map(
        (t, k) => `
        <span class="shf-target-chip" id="shf-chip-${k}">
          <img class="tile-navian-img" src="${t.uiIcon}" alt="${t.name}">
          <span><strong>${t.name}</strong></span>
        </span>`
      ).join("");
      container.innerHTML = `
      <div class="mg-prompt-banner shf-banner" id="shf-banner">
        ${chipsHtml}
        <span id="shf-prompt-text">\u{1F31F} ${dual ? "\u3053\u306E2\u3072\u304D" : "\u3053\u306E\u5B50"}\u304C \u3069\u306E\u7BB1\u306B\u306F\u3044\u308B\u304B \u304A\u307C\u3048\u3066\u306D\uFF01</span>
        <button type="button" class="btn btn-gold btn-sm" id="shf-skip-reveal">\u30B7\u30E3\u30C3\u30D5\u30EB\u958B\u59CB \u25B6</button>
      </div>
      ${dual ? '<div class="ns-mode-tag">\u{1F440} 2\u3072\u304D \u3069\u3046\u3058\u8FFD\u8DE1\u30E9\u30A6\u30F3\u30C9\uFF01</div>' : ""}
      ${renderNavianCheerChip(
        guide,
        dual ? "2\u3072\u304D\u3068\u3082 \u8FFD\u3044\u304B\u3051\u308B\u3088\uFF01 \u307E\u305A \u3069\u3063\u3061\u306E\u7BB1\u304B\u3089 \u898B\u308B\u304B \u6C7A\u3081\u3088\u3046\u266A" : `${namesOf(targets)}\u306E\u7BB1\u3092 \u3044\u3063\u3057\u3087\u306B \u8FFD\u3044\u304B\u3051\u3088\u3046\uFF01 \u76EE\u3092 \u306F\u306A\u3055\u306A\u3044\u3067\u306D\u266A`,
        "shf-cheer"
      )}
      <div class="shf-stage" id="shf-stage">
        <div class="shf-curtain-rail"></div>
        <div class="shf-boxes-track" id="shf-track" style="--box-count:${cfg.boxes};"></div>
      </div>
      <div class="mg-feedback" id="shf-fb">\u30AB\u30FC\u30C6\u30F3\u304C\u3057\u307E\u308B\u524D\u306B ${namesOf(targets)} \u306E\u5834\u6240\u3092\u3088\u304F\u898B\u3066\u304A\u3053\u3046\u266A</div>
    `;
      const trackEl = container.querySelector("#shf-track");
      const promptEl = container.querySelector("#shf-prompt-text");
      const skipBtn = container.querySelector("#shf-skip-reveal");
      const fbEl = container.querySelector("#shf-fb");
      const cheerEl = container.querySelector("#shf-cheer");
      const boxEls = [];
      const slotLeftPct = (slot) => (slot + 0.5) / cfg.boxes * 100;
      for (let i = 0; i < cfg.boxes; i++) {
        const theme = BOX_THEMES[i % BOX_THEMES.length];
        const nav = cast[i];
        const isTarget = targetSet.has(i);
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = `shf-box is-open${isTarget ? " is-target" : ""}`;
        btn.style.left = `${slotLeftPct(slotOfBox[i])}%`;
        btn.style.setProperty("--arc-y", "0px");
        btn.style.setProperty("--roof", theme.roof);
        btn.style.setProperty("--stripe", theme.stripe);
        btn.style.setProperty("--body", theme.body);
        btn.style.setProperty("--trim", theme.trim);
        btn.innerHTML = `
        <div class="shf-roof">
          <span class="shf-box-tag">${isTarget ? "\u{1F3AF} \u3053\u306E\u5B50\uFF01" : "\u{1F3AA}"}</span>
        </div>
        <div class="shf-interior">
          <div class="shf-navian-wrap" style="flex-direction:column;gap:1px;">
            <img class="hn-tile-img" src="${nav.uiIcon}" alt="${nav.name}">
            <span class="tile-navian-name">${nav.emoji} ${nav.name}</span>
          </div>
          <div class="shf-curtain">
            <span class="shf-qmark">?</span>
          </div>
        </div>
      `;
        btn.addEventListener("click", () => {
          if (destroyed || phase !== "guess" || openedBoxes.has(i)) return;
          openedBoxes.add(i);
          btn.classList.remove("is-closed");
          if (targetSet.has(i)) {
            foundBoxes.add(i);
            btn.classList.add("is-open", "found");
            audio.playCorrect();
            audio.playNavianCry(nav.traits.soundType);
            spawnTapSparkle(btn, `${nav.emoji} \u306F\u3063\u3051\u3093\uFF01`, "ok");
            const chipIdx = targetBoxIdxs.indexOf(i);
            const chipEl = container.querySelector(`#shf-chip-${chipIdx}`);
            if (chipEl) {
              chipEl.style.background = "#d9f6df";
              chipEl.style.borderColor = "#44b574";
              chipEl.insertAdjacentHTML("beforeend", "<span>\u2705</span>");
            }
            if (!dual) {
              phase = "done";
              score += Math.max(12, 25 - mistakes * 5);
              spawnRoundBurst(container, "\u{1F3AA}");
              promptEl.textContent = `\u{1F389} \u305B\u3044\u304B\u3044\uFF01\u300C${nav.name}\u300D\u306F\u3053\u3053\u3060\u3063\u305F\u3088\uFF01`;
              fbEl.textContent = "\u3059\u3054\u3044\u52D5\u4F53\u8996\u529B\uFF01\u30D0\u30C3\u30C1\u30EA\u8FFD\u3048\u305F\u306D\uFF01\u2728";
              fbEl.style.color = "#2a8551";
              setCheerChip(cheerEl, guide, "\u3084\u3063\u305F\u306D\uFF01 \u76EE\u3067\u8FFD\u3046\u306E\u304C \u3068\u3063\u3066\u3082\u4E0A\u624B\u3060\u3063\u305F\u3088\u2728");
              schedule(() => {
                boxEls.forEach((b) => {
                  b.classList.remove("is-closed");
                  b.classList.add("is-open");
                });
              }, 260);
              finishRound(1250);
            } else {
              score += 10;
              const remaining = targets.filter((_, k) => !foundBoxes.has(targetBoxIdxs[k]));
              if (foundBoxes.size >= cfg.targets) {
                phase = "done";
                score += Math.max(0, 5 - mistakes * 2);
                spawnRoundBurst(container, "\u{1F3AA}");
                promptEl.textContent = `\u{1F389} 2\u3072\u304D\u3068\u3082 \u306F\u3063\u3051\u3093\uFF01\u300C${targets[0].name}\u300D\u3068\u300C${targets[1].name}\u300D\u3060\u3088\uFF01`;
                fbEl.textContent = "2\u3072\u304D\u540C\u6642\u8FFD\u8DE1\u3001\u304B\u3093\u307A\u304D\uFF01\u3069\u3063\u3061\u3082\u898B\u5931\u308F\u306A\u304B\u3063\u305F\u306D\uFF01\u2728";
                fbEl.style.color = "#2a8551";
                setCheerChip(cheerEl, guide, "\u3059\u3054\u30FC\u3044\uFF01 2\u3072\u304D\u3068\u3082 \u898B\u3064\u3051\u3089\u308C\u305F\u306D\uFF01 \u76EE\u304C\u5927\u304B\u3064\u3084\u304F\u3060\u3063\u305F\u3088\u2728");
                schedule(() => {
                  boxEls.forEach((b) => {
                    b.classList.remove("is-closed");
                    b.classList.add("is-open");
                  });
                }, 260);
                finishRound(1400);
              } else {
                fbEl.textContent = `${nav.emoji}\u300C${nav.name}\u300D\u306F\u3063\u3051\u3093\uFF01 \u3042\u3068 ${remaining.length}\u3072\u304D\u3001${namesOf(remaining)}\u306F \u3069\u3053\u306B\u3044\u3063\u305F\u304B\u306A\uFF1F`;
                fbEl.style.color = "#2a8551";
                setCheerChip(cheerEl, guide, `\u3044\u3044\u305E\uFF01 \u3042\u3068${namesOf(remaining)}\u3060\u3051\u3060\u3088\u3002\u3069\u306E\u7BB1\u3092 \u898B\u3066\u3044\u305F\u3063\u3051\uFF1F`);
              }
            }
          } else {
            mistakes++;
            audio.playWrong();
            btn.classList.remove("wrong");
            void btn.offsetWidth;
            btn.classList.add("is-open", "wrong");
            spawnTapSparkle(btn, `${nav.name}\u3060\u3063\u305F\uFF01`, "miss");
            const remaining = targets.filter((_, k) => !foundBoxes.has(targetBoxIdxs[k]));
            fbEl.textContent = `\u3042\u308C\u308C\u3001\u3053\u3053\u306F\u300C${nav.name}\u300D\u3060\u3063\u305F\u3088\uFF01 ${namesOf(remaining)}\u306F \u306E\u3053\u308A\u306E\u7BB1\u306E \u3069\u3053\u304B\u306A\uFF1F`;
            fbEl.style.color = "#c24545";
            setCheerChip(cheerEl, guide, "\u304A\u3057\u3044\uFF01 \u305D\u306E\u7BB1\u306E\u5B50\u306F \u3060\u308C\u3060\u3063\u305F\uFF1F \u30D2\u30F3\u30C8\u3092 \u3064\u304B\u3063\u3066 \u3082\u3046\u3044\u3061\u3069\u8003\u3048\u3088\u3046\u266A");
          }
        });
        trackEl.appendChild(btn);
        boxEls.push(btn);
      }
      const beginShuffle = () => {
        if (destroyed || shuffleStarted) return;
        shuffleStarted = true;
        skipBtn.style.display = "none";
        phase = "shuffling";
        audio.playPop();
        boxEls.forEach((b) => {
          b.classList.remove("is-open", "is-target");
          b.classList.add("is-closed");
          const tag = b.querySelector(".shf-box-tag");
          if (tag) tag.textContent = "\u{1F3AA}";
        });
        promptEl.textContent = dual ? `\u{1F440} ${namesOf(targets)} \u306E\u7BB1\u3092 \u76EE\u3067\u304A\u3044\u304B\u3051\u3088\u3046\uFF01` : `\u{1F440} \u300C${targets[0].name}\u300D\u306E\u7BB1\u3092 \u76EE\u3067\u304A\u3044\u304B\u3051\u3088\u3046\uFF01`;
        fbEl.textContent = "\u3088\u30FC\u304F\u898B\u3066\u3066\u306D\u2026 \u30B7\u30E3\u30C3\u30D5\u30EB\u306F\u3058\u307E\u308B\u3088\uFF01";
        fbEl.style.color = "#7a5c44";
        setCheerChip(
          cheerEl,
          guide,
          dual ? "2\u3064\u306E\u7BB1\u304C \u5165\u308C\u304B\u308F\u308B\u3088\u3002\u3069\u3063\u3061\u3082 \u76EE\u3067 \u8FFD\u3048\u308B\u304B\u306A\uFF1F" : "\u7BB1\u304C \u5165\u308C\u304B\u308F\u308B\u3088\u3002\u76EE\u3067 \u8FFD\u3048\u308B\u304B\u306A\uFF1F"
        );
        const stepGap = Math.max(70, Math.round(cfg.swapMs * 0.22));
        const arcDuration = Math.max(120, Math.round(cfg.swapMs * 0.48));
        const runSwap = (swapNum, prevPairKey) => {
          if (destroyed) return;
          if (swapNum >= cfg.swaps) {
            phase = "guess";
            promptEl.textContent = dual ? `\u{1F3AA} ${namesOf(targets)} \u306F \u3069\u306E\u7BB1\u306B\u3044\u308B\u304B\u306A\uFF1F 2\u3064\u3068\u3082\u5F53\u3066\u3088\u3046\uFF01` : `\u{1F3AA} \u300C${targets[0].name}\u300D\u306F \u3069\u306E\u7BB1\u306B\u3044\u308B\u304B\u306A\uFF1F\u30BF\u30C3\u30D7\u3057\u3088\u3046\uFF01`;
            fbEl.textContent = dual ? "\u3053\u3053\u3060\uFF01\u3068\u601D\u3046\u7BB1\u3092\u30BF\u30C3\u30D7\u3057\u3066\u306D\u30021\u3072\u304D\u305A\u3064\u3067 \u3060\u3044\u3058\u3087\u3046\u3076\u3060\u3088\u266A" : "\u3053\u3053\u3060\uFF01\u3068\u601D\u3046\u7BB1\u30921\u3064\u30BF\u30C3\u30D7\u3057\u3066\u306D\uFF01";
            fbEl.style.color = "#473221";
            setCheerChip(cheerEl, guide, "\u3055\u3042\u3001\u3069\u3053\u304B\u306A\uFF1F \u3086\u3063\u304F\u308A\u601D\u3044\u51FA\u3057\u3066 \u9078\u3093\u3067\u306D\u266A");
            boxEls.forEach((b) => b.classList.add("is-clickable"));
            return;
          }
          let boxA = 0;
          let boxB = 1;
          for (let tries = 0; tries < 10; tries++) {
            boxA = Math.floor(Math.random() * cfg.boxes);
            boxB = Math.floor(Math.random() * cfg.boxes);
            if (boxA === boxB) continue;
            const key = boxA < boxB ? `${boxA}-${boxB}` : `${boxB}-${boxA}`;
            if (key !== prevPairKey || cfg.boxes <= 2) break;
          }
          const pairKey = boxA < boxB ? `${boxA}-${boxB}` : `${boxB}-${boxA}`;
          const slotA = slotOfBox[boxA];
          const slotB = slotOfBox[boxB];
          slotOfBox[boxA] = slotB;
          slotOfBox[boxB] = slotA;
          const elA = boxEls[boxA];
          const elB = boxEls[boxB];
          elA.style.transition = `left ${cfg.swapMs}ms cubic-bezier(0.45, 0.05, 0.55, 0.95), transform ${arcDuration}ms ease-out`;
          elB.style.transition = `left ${cfg.swapMs}ms cubic-bezier(0.45, 0.05, 0.55, 0.95), transform ${arcDuration}ms ease-out`;
          elA.style.zIndex = "4";
          elB.style.zIndex = "2";
          elA.style.left = `${slotLeftPct(slotOfBox[boxA])}%`;
          elB.style.left = `${slotLeftPct(slotOfBox[boxB])}%`;
          elA.style.setProperty("--arc-y", "-28px");
          elB.style.setProperty("--arc-y", "24px");
          audio.playPop();
          schedule(() => {
            elA.style.setProperty("--arc-y", "0px");
            elB.style.setProperty("--arc-y", "0px");
          }, arcDuration);
          schedule(() => {
            elA.style.zIndex = "3";
            elB.style.zIndex = "3";
            runSwap(swapNum + 1, pairKey);
          }, cfg.swapMs + stepGap);
        };
        schedule(() => runSwap(0, ""), 520);
      };
      skipBtn.addEventListener("click", beginShuffle);
      schedule(beginShuffle, cfg.revealMs);
    }
    function startMemoryRound() {
      const total = MEMORY.cols * MEMORY.rows;
      const indices = shuffled(Array.from({ length: total }, (_, i) => i));
      const hidingIdxs = indices.slice(0, MEMORY.targets);
      const treasureSet = new Set(hidingIdxs);
      const cast = pickCast(MEMORY.targets);
      const hiddenNavians = /* @__PURE__ */ new Map();
      hidingIdxs.forEach((idx, i) => hiddenNavians.set(idx, cast[i]));
      let phase = "peek";
      let found = 0;
      let mistakes = 0;
      container.innerHTML = `
      <div class="mg-prompt-banner" id="shf-mem-banner">\u304B\u304F\u308C\u305F\u30CA\u30D3\u30A2\u30F3\u306E\u3070\u3057\u3087\u3092 \u3057\u3063\u304B\u308A\u304A\u307C\u3048\u3066\u306D\uFF01</div>
      <div class="ns-mode-tag">\u{1F4CD} \u4F4D\u7F6E\u304D\u304A\u304F\u30E9\u30A6\u30F3\u30C9</div>
      ${renderNavianCheerChip(guide, "\u304B\u304F\u308C\u308B\u524D\u306B \u5834\u6240\u3092 \u304A\u307C\u3048\u308B \u7279\u5225\u30E9\u30A6\u30F3\u30C9\u3060\u3088\uFF01 \u3069\u3053\u306B \u3060\u308C\u304C \u3044\u308B\u304B \u898B\u3066\u3066\u306D\u266A", "shf-mem-cheer")}
      <div class="rune-grid tl-grid" style="grid-template-columns: repeat(${MEMORY.cols}, 1fr);--cols:${MEMORY.cols};--rows:${MEMORY.rows};"></div>
      <div class="mg-feedback" id="shf-mem-fb">\u3058\u30FC\u3063\u3068\u898B\u3066\u304A\u307C\u3048\u3088\u3046\u2026\u2728</div>
    `;
      const bannerEl = container.querySelector("#shf-mem-banner");
      const gridEl = container.querySelector(".tl-grid");
      const fbEl = container.querySelector("#shf-mem-fb");
      const cheerEl = container.querySelector("#shf-mem-cheer");
      const tiles = [];
      for (let i = 0; i < total; i++) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "rune-tile tl-chest";
        const hiding = hiddenNavians.get(i);
        if (hiding) {
          btn.classList.add("lit");
          btn.innerHTML = `<img class="tile-navian-img" src="${hiding.uiIcon}" alt="${hiding.name}"><span class="tile-navian-name">${hiding.emoji} ${hiding.name}</span>`;
        } else {
          btn.innerHTML = `<span style="font-size:26px;opacity:0.45;">\u{1F4E6}</span>`;
        }
        btn.addEventListener("click", () => {
          if (destroyed || phase !== "guess" || btn.classList.contains("ok") || btn.classList.contains("missed")) return;
          const foundNavian = hiddenNavians.get(i);
          if (treasureSet.has(i) && foundNavian) {
            btn.classList.add("ok");
            btn.innerHTML = `<img class="tile-navian-img" src="${foundNavian.uiIcon}" alt="${foundNavian.name}"><span class="tile-navian-name">${foundNavian.emoji} ${foundNavian.name}</span>`;
            found++;
            score += 7;
            audio.playCorrect();
            audio.playNavianCry(foundNavian.traits.soundType);
            spawnTapSparkle(btn, `${foundNavian.emoji} \u306F\u3063\u3051\u3093\uFF01\u2728`, "ok");
            if (found >= MEMORY.targets) {
              phase = "done";
              score += Math.max(0, 4 - mistakes);
              spawnRoundBurst(container, guide.emoji);
              fbEl.textContent = "\u305C\u3093\u3076\u306E\u30CA\u30D3\u30A2\u30F3\u3092\u898B\u3064\u3051\u51FA\u3057\u305F\u3088\uFF01\u5834\u6240\u306E\u304D\u304A\u304F\u3001\u30D0\u30C3\u30C1\u30EA\u3060\u306D\uFF01\u2728";
              fbEl.style.color = "#2a8551";
              setCheerChip(cheerEl, guide, "\u3059\u3054\u3044\uFF01 \u5834\u6240\u3092 \u3057\u3063\u304B\u308A \u304A\u307C\u3048\u3066\u3044\u305F\u306D\u2728");
              finishRound(1100);
            } else {
              fbEl.textContent = `${foundNavian.emoji}\u300C${foundNavian.name}\u300D\u306F\u3063\u3051\u3093\uFF01 \u3042\u3068 ${MEMORY.targets - found} \u3072\u304D\u306F \u3069\u3053\u3060\u3063\u305F\u304B\u306A\uFF1F`;
              fbEl.style.color = "#2a8551";
              setCheerChip(cheerEl, guide, `\u3042\u3068 ${MEMORY.targets - found} \u3072\u304D\uFF01 \u3069\u306E\u5B9D\u7BB1\u306B \u3044\u305F\u304B \u601D\u3044\u51FA\u305B\u308B\u304B\u306A\uFF1F`);
            }
          } else {
            mistakes++;
            btn.classList.add("missed");
            audio.playWrong();
            spawnTapSparkle(btn, "\u304B\u3089\u3063\u307D\u{1F4A8}", "miss");
            btn.classList.remove("wrong");
            void btn.offsetWidth;
            btn.classList.add("wrong");
            btn.innerHTML = `<span style="font-size:24px;opacity:0.55;">\u{1F4A8}</span>`;
            fbEl.textContent = "\u3053\u3053\u306F\u304B\u3089\u3063\u307D\u3060\u3063\u305F\u3088\uFF01 \u30CA\u30D3\u30A2\u30F3\u304C\u3044\u305F\u5834\u6240\u3092 \u3082\u3046\u3044\u3061\u3069\u601D\u3044\u51FA\u305D\u3046\u266A";
            fbEl.style.color = "#c24545";
            setCheerChip(cheerEl, guide, "\u304A\u3057\u3044\uFF01 \u304B\u304F\u308C\u3066\u3044\u305F\u306E\u306F \u3069\u306E\u5B9D\u7BB1\u3060\u3063\u305F\u3063\u3051\uFF1F");
          }
        });
        gridEl.appendChild(btn);
        tiles.push(btn);
      }
      audio.playChirp();
      schedule(() => {
        if (destroyed) return;
        phase = "guess";
        tiles.forEach((btn) => {
          btn.classList.remove("lit");
          btn.innerHTML = `<span style="font-size:28px;">\u{1F9F0}</span>`;
        });
        bannerEl.textContent = `\u30CA\u30D3\u30A2\u30F3\u304C\u304B\u304F\u308C\u3066\u3044\u305F ${MEMORY.targets} \u3064\u306E\u5B9D\u7BB1\u3092\u30BF\u30C3\u30D7\u3057\u3088\u3046\uFF01`;
        fbEl.textContent = "\u3069\u3053\u306B\u304B\u304F\u308C\u3066\u3044\u305F\u304B\u306A\uFF1F \u3086\u3063\u304F\u308A\u601D\u3044\u51FA\u3057\u3066\u306D\u266A";
        fbEl.style.color = "#7a5c44";
        setCheerChip(cheerEl, guide, "\u3055\u3042\u3001\u3069\u3053\u3060\u3063\u305F\u304B\u306A\uFF1F \u3042\u305B\u3089\u306A\u304F\u3066 \u3060\u3044\u3058\u3087\u3046\u3076\u3060\u3088\u266A");
        audio.playPop();
      }, MEMORY.showMs);
    }
    startRound();
    return {
      destroy() {
        destroyed = true;
        timers.forEach((id) => clearTimeout(id));
      }
    };
  }

  // src/games/navian-stop.ts
  var CARD_COLORS = [
    { key: "red", hex: "#f05b6d", label: "\u3042\u304B" },
    { key: "blue", hex: "#4ba9e8", label: "\u3042\u304A" },
    { key: "yellow", hex: "#f5bd42", label: "\u304D\u3044\u308D" },
    { key: "green", hex: "#44b574", label: "\u307F\u3069\u308A" }
  ];
  var CARD_SHAPES = ["star", "circle", "heart", "triangle"];
  function startNavianStop(container, level, practice, cb) {
    let destroyed = false;
    const timers = [];
    const configs = [
      { trials: 8, windowMs: 2400, modes: ["flag"], allowBlue: false, reverseAt: -1 },
      { trials: 10, windowMs: 2100, modes: ["flag", "duo"], allowBlue: false, reverseAt: -1 },
      { trials: 10, windowMs: 2150, modes: ["flag", "duo", "card"], allowBlue: true, reverseAt: -1 },
      { trials: 12, windowMs: 1850, modes: ["flag", "duo", "card"], allowBlue: true, reverseAt: 7 },
      { trials: 15, windowMs: 1650, modes: ["flag", "duo", "card"], allowBlue: true, reverseAt: 8 }
    ];
    const cfg = practice ? { trials: 6, windowMs: 2500, modes: ["flag"], allowBlue: false, reverseAt: -1 } : configs[Math.min(4, Math.max(0, level - 1))];
    const circus = getNaviansForMiniGame("kirikae");
    const host = circus[0];
    const buddy = circus[1] ?? circus[0];
    let trial = 0;
    let score = 0;
    let streak = 0;
    const perTrial = 25;
    const maxScore = cfg.trials * perTrial;
    let reversed = false;
    let activeTimer = null;
    let responded = false;
    let currentMode = "flag";
    let flagSignal = null;
    let duoSignal = null;
    let cardMatches = false;
    const schedule = (fn, ms) => {
      const id = window.setTimeout(() => {
        if (!destroyed) fn();
      }, ms);
      timers.push(id);
      return id;
    };
    container.innerHTML = `
    <div class="mg-prompt-banner ns-rules-bar" id="ns-rules">
      <span class="ns-rule-chip ns-chip-green">\u{1F7E2} \u307F\u3069\u308A\uFF1A\u30BF\u30C3\u30D7\uFF01</span>
      <span class="ns-rule-chip ns-chip-red">\u{1F534} \u3042\u304B\uFF1A\u30B9\u30C8\u30C3\u30D7\uFF01</span>
      ${cfg.allowBlue ? `<span class="ns-rule-chip ns-chip-blue">\u{1F535} \u3042\u304A\uFF1A\u304E\u3083\u304F\uFF01</span>` : ""}
    </div>
    ${renderNavianCheerChip(host, "\u5408\u56F3\u3092\u3088\u304F\u898B\u3066\u306D\uFF01\u307C\u304F\u304C\u65D7\u3092\u3075\u308B\u3088\uFF01", "ns-cheer")}
    <div id="ns-mode-tag"></div>
    <div class="ns-panel" id="ns-panel-flag">
      <div class="ns-arena">
        <div class="ns-flag-box" id="ns-flag">\u{1F3AA} \u3058\u3085\u3093\u3073\u2026</div>
        <div class="ns-runner" id="ns-runner"></div>
      </div>
      <div class="ns-action-row">
        <button type="button" class="btn btn-emerald btn-lg ns-tap-btn" id="ns-btn-go">\u270B \u30BF\u30C3\u30D7\uFF01</button>
        <button type="button" class="btn btn-sky btn-lg ns-tap-btn" id="ns-btn-rev" style="display:none;">\u{1F300} \u304E\u3083\u304F\uFF01</button>
      </div>
    </div>
    <div class="ns-panel" id="ns-panel-duo" style="display:none;">
      <div class="rbs-stage">
        <div class="rbs-signal-box" id="ns-duo-signal"><span style="font-size:24px;color:#a88a68;">\u2026</span></div>
        <div class="rbs-btn-row">
          <button type="button" class="rbs-drum rbs-drum-red" id="ns-btn-red"><span style="font-size:30px;">\u{1F534}</span><span>\u3042\u304B\uFF01</span></button>
          <button type="button" class="rbs-drum rbs-drum-blue" id="ns-btn-blue"><span style="font-size:30px;">\u{1F535}</span><span>\u3042\u304A\uFF01</span></button>
        </div>
      </div>
    </div>
    <div class="ns-panel" id="ns-panel-card" style="display:none;">
      <div class="mg-prompt-banner" id="ns-card-rule"></div>
      <div class="circus-stage">
        <button type="button" class="circus-card-btn" id="ns-card" style="position:relative;"></button>
      </div>
    </div>
    <div class="mg-feedback" id="ns-fb">\u5408\u56F3\u3092\u3088\u304F\u898B\u3066\u3001\u3042\u308F\u3066\u305A\u53CD\u5FDC\u3057\u3088\u3046\uFF01</div>
  `;
    const rulesEl = container.querySelector("#ns-rules");
    const cheerEl = container.querySelector("#ns-cheer");
    const tagEl = container.querySelector("#ns-mode-tag");
    const fbEl = container.querySelector("#ns-fb");
    const panelFlag = container.querySelector("#ns-panel-flag");
    const panelDuo = container.querySelector("#ns-panel-duo");
    const panelCard = container.querySelector("#ns-panel-card");
    const flagEl = container.querySelector("#ns-flag");
    const runnerEl = container.querySelector("#ns-runner");
    const goBtn = container.querySelector("#ns-btn-go");
    const revBtn = container.querySelector("#ns-btn-rev");
    const duoSignalEl = container.querySelector("#ns-duo-signal");
    const redBtn = container.querySelector("#ns-btn-red");
    const blueBtn = container.querySelector("#ns-btn-blue");
    const cardRuleEl = container.querySelector("#ns-card-rule");
    const cardBtn = container.querySelector("#ns-card");
    const say = (good, text) => {
      fbEl.textContent = text;
      fbEl.style.color = good ? "#2a8551" : "#c24545";
    };
    const finishTrial = (delay = 700) => {
      if (activeTimer !== null) {
        clearTimeout(activeTimer);
        activeTimer = null;
      }
      trial++;
      if (trial >= cfg.trials) {
        spawnRoundBurst(container, "\u{1F3AA}");
        setCheerChip(cheerEl, buddy, "\u3055\u3044\u3054\u307E\u3067\u3088\u304F\u304C\u3093\u3070\u3063\u305F\u306D\uFF01\u30B5\u30FC\u30AB\u30B9\u5927\u6210\u529F\uFF01\u{1F389}");
        schedule(() => cb.onComplete(score, maxScore), 720);
      } else {
        schedule(nextTrial, delay);
      }
    };
    const win = (anchor, label, fb) => {
      score += perTrial;
      streak++;
      audio.playCorrect();
      spawnTapSparkle(anchor, streak >= 3 ? `\u{1F525}${streak}\u308C\u3093\u305E\u304F\uFF01` : label, "ok");
      say(true, fb);
    };
    const miss = (anchor, label, fb, cheerLine) => {
      streak = 0;
      audio.playWrong();
      spawnTapSparkle(anchor, label, "miss");
      say(false, fb);
      setCheerChip(cheerEl, host, cheerLine);
    };
    const flagAnswer = () => {
      if (flagSignal === "red") return "wait";
      if (!reversed) return flagSignal === "blue" ? "rev" : "go";
      return flagSignal === "blue" ? "go" : "rev";
    };
    const onFlagPress = (kind) => {
      if (destroyed || currentMode !== "flag" || !flagSignal || responded) return;
      responded = true;
      const btn = kind === "go" ? goBtn : revBtn;
      if (flagSignal === "red") {
        miss(btn, "\u30B9\u30C8\u30C3\u30D7\uFF01", "\u{1F4A1} \u3042\u304B\u306E\u65D7\u306F\u300C\u30B9\u30C8\u30C3\u30D7\u300D\uFF01\u304A\u3055\u305A\u306B\u30AC\u30DE\u30F3\u3067\u304D\u308B\u304B\u306A\uFF1F", "\u3042\u304B\u306F \u304A\u3084\u3059\u307F\u306E\u5408\u56F3\u3060\u3088\u301C\u266A");
      } else if (flagAnswer() === kind) {
        win(btn, "\u2728 \u30CA\u30A4\u30B9\uFF01", flagSignal === "blue" ? "\u{1F535} \u304E\u3083\u304F\u30DC\u30BF\u30F3\u5927\u6210\u529F\uFF01\u3088\u304F\u5207\u308A\u304B\u3048\u305F\u306D\uFF01\u2728" : "\u{1F7E2} \u307F\u3069\u308A\u306E\u65D7\u3067\u30CA\u30A4\u30B9\u30AD\u30E3\u30C3\u30C1\uFF01\u2728");
        setCheerChip(cheerEl, buddy, "\u3070\u3063\u3061\u308A\uFF01\u305D\u306E\u8ABF\u5B50\uFF01\u2728");
      } else {
        miss(btn, "\u304E\u3083\u304F\u3060\u3088\uFF01", reversed ? "\u{1F4A1} \u3042\u3079\u3053\u3079\u4E2D\u3060\u3088\uFF01\u65D7\u306E\u8272\u3068\u53CD\u5BFE\u306E\u30DC\u30BF\u30F3\u3092\u304A\u305D\u3046\u266A" : "\u{1F4A1} \u3042\u304A\u306E\u65D7\u306F\u300C\u{1F300}\u304E\u3083\u304F\uFF01\u300D\u3001\u307F\u3069\u308A\u306F\u300C\u270B\u30BF\u30C3\u30D7\uFF01\u300D\u3060\u3088\u266A", "\u65D7\u306E\u8272\u3092\u3082\u3046\u3044\u3061\u3069\u898B\u3066\u307F\u3088\u3046\u266A");
      }
      finishTrial();
    };
    goBtn.addEventListener("click", () => onFlagPress("go"));
    revBtn.addEventListener("click", () => onFlagPress("rev"));
    const duoAnswer = () => {
      if (duoSignal === "stop" || !duoSignal) return "wait";
      if (!reversed) return duoSignal;
      return duoSignal === "red" ? "blue" : "red";
    };
    const onDuoPress = (choice) => {
      if (destroyed || currentMode !== "duo" || !duoSignal || responded) return;
      responded = true;
      const btn = choice === "red" ? redBtn : blueBtn;
      if (duoSignal === "stop") {
        miss(btn, "\u30B9\u30C8\u30C3\u30D7\uFF01", "\u{1F4A1} \u30B9\u30C8\u30C3\u30D7\u306E\u5408\u56F3\u306F\u30AC\u30DE\u30F3\uFF01\u624B\u3092\u304A\u3084\u3059\u307F\u3067\u304D\u308B\u304B\u306A\uFF1F", "\u30B9\u30C8\u30C3\u30D7\u306E\u3068\u304D\u306F \u3074\u305F\u3063\u3068\u6B62\u307E\u308D\u3046\u266A");
      } else if (duoAnswer() === choice) {
        win(btn, "\u2728 \u3074\u3063\u305F\u308A\uFF01", "\u30CA\u30A4\u30B9\u53CD\u5FDC\uFF01\u5408\u56F3\u306E\u8272\u3068\u3074\u3063\u305F\u308A\uFF01\u2728");
        setCheerChip(cheerEl, buddy, "\u3059\u3054\u3044\u30B9\u30D4\u30FC\u30C9\uFF01\u3070\u3063\u3061\u308A\u3060\u3088\uFF01\u2728");
      } else {
        miss(btn, "\u304A\u3057\u3044\uFF01", reversed ? "\u{1F4A1} \u3042\u3079\u3053\u3079\u4E2D\uFF01\u5408\u56F3\u3068\u53CD\u5BFE\u306E\u8272\u3092\u304A\u305D\u3046\u266A" : "\u{1F4A1} \u5408\u56F3\u306E\u8272\u3068\u540C\u3058\u30DC\u30BF\u30F3\u3092\u304A\u305D\u3046\u266A", "\u8272\u3092\u3088\u304F\u898B\u3066\u304B\u3089\u304A\u305D\u3046\u306D\u266A");
      }
      finishTrial();
    };
    redBtn.addEventListener("click", () => onDuoPress("red"));
    blueBtn.addEventListener("click", () => onDuoPress("blue"));
    cardBtn.addEventListener("click", () => {
      if (destroyed || currentMode !== "card" || responded) return;
      responded = true;
      if (cardMatches) {
        win(cardBtn, "\u2728 \u30CA\u30A4\u30B9\u30AD\u30E3\u30C3\u30C1\uFF01", "\u3070\u3063\u3061\u308A\uFF01\u30EB\u30FC\u30EB\u306B\u5408\u3046\u30AB\u30FC\u30C9\u3092\u30AD\u30E3\u30C3\u30C1\uFF01\u2728");
        setCheerChip(cheerEl, buddy, "\u30CA\u30A4\u30B9\u30AD\u30E3\u30C3\u30C1\uFF01\u30B5\u30FC\u30AB\u30B9\u5927\u6210\u529F\u3060\u306D\uFF01\u{1F389}");
      } else {
        miss(cardBtn, "\u304A\u3063\u3068\uFF01", "\u{1F4A1} \u305D\u306E\u30AB\u30FC\u30C9\u306F\u30EB\u30FC\u30EB\u3068\u3061\u304C\u3046\u3088\u3002\u4E0A\u306E\u30EB\u30FC\u30EB\u3092\u3082\u3046\u3044\u3061\u3069\u898B\u3066\u307F\u3088\u3046\u266A", "\u3061\u304C\u3046\u3068\u304D\u306F\u30AC\u30DE\u30F3\u304C\u6B63\u89E3\u3060\u3088\u266A");
      }
      finishTrial(450);
    });
    function startTimeout() {
      activeTimer = schedule(() => {
        if (destroyed || responded) return;
        responded = true;
        if (currentMode === "flag") {
          if (flagSignal === "red") {
            win(flagEl, "\u2728 \u30AC\u30DE\u30F3\u6210\u529F\uFF01", "\u{1F534} \u3057\u3063\u304B\u308A\u30B9\u30C8\u30C3\u30D7\u3067\u304D\u305F\u306D\uFF01\u304A\u3061\u3064\u3044\u3066\u5224\u65AD\u3067\u304D\u305F\u3088\uFF01\u2728");
            setCheerChip(cheerEl, buddy, "\u304A\u307F\u3054\u3068\uFF01\u3074\u305F\u3063\u3068\u6B62\u307E\u308C\u305F\u306D\uFF01\u2728");
          } else {
            streak = 0;
            say(false, flagSignal === "blue" ? "\u{1F4A1} \u3042\u304A\u306E\u65D7\u306F\u300C\u{1F300}\u304E\u3083\u304F\uFF01\u300D\u3092\u304A\u305D\u3046\u266A" : "\u{1F4A1} \u307F\u3069\u308A\u306E\u65D7\u306F\u300C\u270B\u30BF\u30C3\u30D7\uFF01\u300D\u3092\u304A\u305D\u3046\u266A");
          }
        } else if (currentMode === "duo") {
          if (duoSignal === "stop") {
            win(duoSignalEl, "\u2728 \u30CA\u30A4\u30B9\u30AC\u30DE\u30F3\uFF01", "\u3058\u3087\u3046\u305A\u306B\u30AC\u30DE\u30F3\u3067\u304D\u305F\u3088\uFF01\u2728");
            setCheerChip(cheerEl, buddy, "\u304A\u307F\u3054\u3068\uFF01\u3074\u305F\u3063\u3068\u6B62\u307E\u308C\u305F\u306D\uFF01\u2728");
          } else {
            streak = 0;
            say(false, "\u{1F4A1} \u5408\u56F3\u306E\u8272\u306E\u30DC\u30BF\u30F3\u3092\u304A\u305D\u3046\u266A \u3064\u304E\u306F\u9593\u306B\u5408\u3046\u304B\u306A\uFF1F");
          }
        } else {
          if (!cardMatches) {
            win(cardBtn, "\u2728 \u30CA\u30A4\u30B9\u30AC\u30DE\u30F3\uFF01", "\u30CA\u30A4\u30B9\u30AC\u30DE\u30F3\uFF01\u3088\u304F\u898B\u308F\u3051\u305F\u306D\uFF01\u2728");
            setCheerChip(cheerEl, buddy, "\u3050\u3063\u3068\u30AC\u30DE\u30F3\u3067\u304D\u305F\u306D\uFF01\u304B\u3063\u3053\u3044\u30FC\uFF01");
          } else {
            streak = 0;
            say(false, "\u{1F4A1} \u3044\u307E\u306E\u306F\u30BF\u30C3\u30D7\u306E\u30AB\u30FC\u30C9\u3060\u3063\u305F\u3088\uFF01\u3064\u304E\u306F\u30AD\u30E3\u30C3\u30C1\u3057\u3088\u3046\u266A");
          }
        }
        finishTrial(560);
      }, cfg.windowMs);
    }
    function nextTrial() {
      if (destroyed) return;
      if (cfg.reverseAt > 0 && trial === cfg.reverseAt && !reversed) {
        reversed = true;
        currentMode = "flag";
        panelFlag.style.display = "none";
        panelDuo.style.display = "none";
        panelCard.style.display = "none";
        tagEl.innerHTML = '<span class="ns-mode-tag">\u{1F504} \u3042\u3079\u3053\u3079\u30BF\u30A4\u30E0\uFF01</span>';
        audio.playSwitchBanner();
        flagEl.className = "ns-flag-box";
        flagEl.textContent = "\u{1F504} \u3042\u3079\u3053\u3079\u30BF\u30A4\u30E0\uFF01\u7B54\u3048\u304C\u53CD\u5BFE\u306B\u306A\u308B\u3088\uFF01";
        panelFlag.style.display = "";
        runnerEl.innerHTML = "";
        rulesEl.innerHTML = '<span class="ns-rule-chip ns-chip-blue">\u{1F504} \u3042\u3079\u3053\u3079\uFF1A\u307F\u3069\u308A\u21D4\u3042\u304A\u3001\u8D64\u9752\u30DC\u30BF\u30F3\u3082\u53CD\u5BFE\uFF01\u30B9\u30C8\u30C3\u30D7\u306F\u305D\u306E\u307E\u307E\u30AC\u30DE\u30F3</span>';
        say(false, "\u304D\u3082\u3061\u3092\u5207\u308A\u304B\u3048\u3088\u3046\uFF01\u53CD\u5BFE\u3092\u601D\u3044\u51FA\u305B\u308B\u304B\u306A\uFF1F");
        setCheerChip(cheerEl, buddy, "\u3053\u3053\u304B\u3089\u306F\u53CD\u5BFE\u3060\u3088\uFF01\u308F\u304F\u308F\u304F\u5207\u308A\u304B\u3048\u3088\u3046\uFF01");
        schedule(nextTrial, 1800);
        return;
      }
      cb.onStatus(`\u3060\u3044 ${trial + 1} \u304B\u3044 / ${cfg.trials}${streak >= 2 ? ` \uFF5C \u{1F525}${streak}\u308C\u3093\u305E\u304F` : ""}`);
      responded = false;
      currentMode = cfg.modes[trial % cfg.modes.length];
      panelFlag.style.display = currentMode === "flag" ? "" : "none";
      panelDuo.style.display = currentMode === "duo" ? "" : "none";
      panelCard.style.display = currentMode === "card" ? "" : "none";
      if (currentMode === "flag") {
        tagEl.innerHTML = '<span class="ns-mode-tag">\u{1F6A9} \u65D7\u306E\u5408\u56F3</span>';
        const pool = cfg.allowBlue ? ["green", "green", "red", "red", "blue", "blue"] : ["green", "green", "green", "red", "red"];
        flagSignal = pool[Math.floor(Math.random() * pool.length)];
        revBtn.style.display = cfg.allowBlue ? "" : "none";
        const runnerNav = circus[trial % circus.length];
        runnerEl.innerHTML = renderNavianSvg(runnerNav.traits, { size: 96, anim: "bounce" });
        audio.playPop();
        flagEl.className = `ns-flag-box ns-flag-${flagSignal}`;
        flagEl.textContent = flagSignal === "green" ? "\u{1F7E2} \u307F\u3069\u308A\u306E\u65D7\uFF01" : flagSignal === "red" ? "\u{1F534} \u3042\u304B\u306E\u65D7\uFF01\uFF08\u30B9\u30C8\u30C3\u30D7\uFF09" : "\u{1F535} \u3042\u304A\u306E\u65D7\uFF01\uFF08\u304E\u3083\u304F\uFF09";
      } else if (currentMode === "duo") {
        tagEl.innerHTML = '<span class="ns-mode-tag">\u{1F941} \u8D64\u9752\u30DC\u30BF\u30F3</span>';
        const r = Math.random();
        duoSignal = r < 0.3 ? "stop" : r < 0.65 ? "red" : "blue";
        audio.playPop();
        if (duoSignal === "red") {
          duoSignalEl.className = "rbs-signal-box rbs-sig-red";
          duoSignalEl.innerHTML = `<span style="font-size:40px;">${host.emoji}\u{1F534}</span><span style="font-size:24px;font-weight:800;color:#fff;">\u3042\u304B\uFF01</span>`;
        } else if (duoSignal === "blue") {
          duoSignalEl.className = "rbs-signal-box rbs-sig-blue";
          duoSignalEl.innerHTML = `<span style="font-size:40px;">${buddy.emoji}\u{1F535}</span><span style="font-size:24px;font-weight:800;color:#fff;">\u3042\u304A\uFF01</span>`;
        } else {
          duoSignalEl.className = "rbs-signal-box rbs-sig-stop";
          duoSignalEl.innerHTML = `<span style="font-size:40px;">${host.emoji}\u270B</span><span style="font-size:22px;font-weight:800;color:#4a2e08;">\u30B9\u30C8\u30C3\u30D7\uFF01</span>`;
        }
      } else {
        tagEl.innerHTML = '<span class="ns-mode-tag">\u{1F3B4} \u30AB\u30FC\u30C9\u30AD\u30E3\u30C3\u30C1</span>';
        const useColor = trial % 2 === 0;
        const col = CARD_COLORS[Math.floor(Math.random() * CARD_COLORS.length)];
        const shp = CARD_SHAPES[Math.floor(Math.random() * CARD_SHAPES.length)];
        cardMatches = Math.random() < 0.5;
        let shownCol = col;
        let shownShp = shp;
        if (useColor) {
          cardRuleEl.textContent = `\u{1F3AA} \u300C${col.label}\u300D\u306E\u30AB\u30FC\u30C9\u306E\u3068\u304D\u3060\u3051\u30BF\u30C3\u30D7\uFF01`;
          if (!cardMatches) shownCol = CARD_COLORS[(CARD_COLORS.indexOf(col) + 1) % CARD_COLORS.length];
        } else {
          const shapeNames = { star: "\u307B\u3057", circle: "\u307E\u308B", heart: "\u30CF\u30FC\u30C8", triangle: "\u3055\u3093\u304B\u304F" };
          cardRuleEl.textContent = `\u{1F3AA} \u300C${shapeNames[shp]}\u300D\u306E\u30AB\u30FC\u30C9\u306E\u3068\u304D\u3060\u3051\u30BF\u30C3\u30D7\uFF01`;
          if (!cardMatches) shownShp = CARD_SHAPES[(CARD_SHAPES.indexOf(shp) + 1) % CARD_SHAPES.length];
        }
        cardBtn.innerHTML = `
        ${renderShapeSvg(shownShp, shownCol.hex, 120)}
        <span style="position:absolute;top:10px;right:12px;font-size:24px;" aria-hidden="true">${buddy.emoji}</span>
      `;
        cardBtn.style.borderColor = "#fff";
        cardBtn.classList.remove("card-pop-in");
        void cardBtn.offsetWidth;
        cardBtn.classList.add("card-pop-in");
        audio.playPop();
      }
      startTimeout();
    }
    schedule(nextTrial, 550);
    return {
      destroy() {
        destroyed = true;
        if (activeTimer !== null) clearTimeout(activeTimer);
        timers.forEach((id) => clearTimeout(id));
      }
    };
  }

  // src/games/next-pattern.ts
  var SHAPES = ["circle", "star", "triangle", "square", "heart", "diamond"];
  var COLORS = ["#f06363", "#4cb5f5", "#ffd447", "#4ec978", "#b07cf5", "#f58b42"];
  function shuffle7(arr) {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }
  function tokenKey(t) {
    return t.kind === "navian" ? `n:${t.navian.id}` : `s:${t.shape}|${t.color}`;
  }
  function renderTokenHtml(t, size) {
    if (t.kind === "navian") {
      return `<div style="display:flex;flex-direction:column;align-items:center;line-height:1.05;" title="${t.navian.name}"><img class="pat-token-img" src="${t.navian.uiIcon}" alt="${t.navian.name}"><span class="pat-token-name">${t.navian.name}</span></div>`;
    }
    return renderShapeSvg(t.shape, t.color, size);
  }
  function makeOddQuestion(rules, count) {
    const rule = rules[Math.floor(Math.random() * rules.length)];
    const s = shuffle7(SHAPES);
    const c = shuffle7(COLORS);
    const navPool = shuffle7(NAVIANS);
    const items = [];
    let explain = "";
    const imgHtml = (n, scale = 1, rot = 0) => `<div style="transform:rotate(${rot}deg);display:flex;"><img class="odd-token-img" style="width:${Math.round(52 * scale)}px;height:${Math.round(52 * scale)}px;" src="${n.uiIcon}" alt="${n.name}"></div>`;
    if (rule === "color") {
      for (let i = 0; i < count; i++) {
        items.push({ html: renderShapeSvg(s[i % s.length], i === 0 ? c[1] : c[0], 56), isOdd: i === 0 });
      }
      explain = "\u307B\u304B\u306F \u305C\u3093\u3076 \u304A\u306A\u3058\u300C\u3044\u308D\u300D\u3060\u3063\u305F\u3088\uFF01\u3044\u308D\u306B\u6CE8\u76EE\u3067\u304D\u305F\u306D\uFF01";
    } else if (rule === "shape") {
      const common = navPool[0];
      const odd = navPool[1];
      for (let i = 0; i < count; i++) {
        items.push({ html: imgHtml(i === 0 ? odd : common), isOdd: i === 0 });
      }
      explain = `\u3072\u3068\u308A\u3060\u3051\u300C${odd.name}\u300D\u304C \u307E\u3056\u3063\u3066\u3044\u305F\u3088\uFF01`;
    } else if (rule === "size") {
      const bigCommon = Math.random() < 0.5;
      for (let i = 0; i < count; i++) {
        const isOdd = i === 0;
        items.push({ html: imgHtml(navPool[i % 3], isOdd ? bigCommon ? 0.56 : 1.18 : bigCommon ? 1.14 : 0.6), isOdd });
      }
      explain = bigCommon ? "\u3072\u3068\u308A\u3060\u3051\u300C\u3061\u3044\u3055\u3044\u300D\u5B50\u3060\u3063\u305F\u3088\uFF01\u5927\u304D\u3055\u306B\u6C17\u3065\u3051\u305F\u306D\uFF01" : "\u3072\u3068\u308A\u3060\u3051\u300C\u304A\u304A\u304D\u3044\u300D\u5B50\u3060\u3063\u305F\u3088\uFF01\u5927\u304D\u3055\u306B\u6C17\u3065\u3051\u305F\u306D\uFF01";
    } else if (rule === "count") {
      const commonCount = Math.random() < 0.5 ? 2 : 3;
      const oddCount = commonCount === 2 ? 3 : 1;
      for (let i = 0; i < count; i++) {
        const n = oddCount && i === 0 ? navPool[0] : navPool[i % 3];
        const cnt = i === 0 ? oddCount : commonCount;
        const html = cnt > 1 ? `<div style="display:flex;gap:3px;">${Array.from({ length: cnt }, () => `<img class="odd-token-img" style="width:30px;height:30px;" src="${n.uiIcon}" alt="">`).join("")}</div>` : imgHtml(n);
        items.push({ html, isOdd: i === 0 });
      }
      explain = `\u307B\u304B\u306F \u305C\u3093\u3076 ${commonCount}\u3072\u304D \u305A\u3064\u3060\u3063\u305F\u3088\uFF01\u304B\u305A\u3092\u6570\u3048\u3089\u308C\u305F\u306D\uFF01`;
    } else {
      const common = navPool[0];
      for (let i = 0; i < count; i++) {
        items.push({ html: imgHtml(common, 1, i === 0 ? 180 : 0), isOdd: i === 0 });
      }
      explain = "\u3072\u3068\u308A\u3060\u3051\u300C\u3055\u304B\u3055\u307E\u300D\u3092\u5411\u3044\u3066\u3044\u305F\u3088\uFF01\u5411\u304D\u307E\u3067\u898B\u3089\u308C\u305F\u306D\uFF01";
    }
    return { items: shuffle7(items), explain };
  }
  function makeSortQuestion(kind) {
    const c = shuffle7([
      { key: "red", hex: "#f06363", label: "\u3042\u304B" },
      { key: "blue", hex: "#4ba9e8", label: "\u3042\u304A" },
      { key: "yellow", hex: "#f5bd42", label: "\u304D\u3044\u308D" }
    ]);
    const shp = shuffle7(["circle", "star", "triangle"]);
    if (kind === "color2") {
      const target = c[0];
      const other = c[1];
      const isTarget = Math.random() < 0.5;
      const shown = isTarget ? target : other;
      const iconFor = (label) => label === "\u3042\u304B" ? "\u{1F534}" : label === "\u3042\u304A" ? "\u{1F535}" : "\u{1F7E1}";
      return {
        title: "\u306A\u304B\u307E\u5206\u3051\uFF1A\u3044\u308D\u3067\u5206\u3051\u3088\u3046\uFF01",
        question: `\u3053\u306E\u5B50\u306F \u3069\u3063\u3061\u306E\u7BB1\uFF1F`,
        bins: [
          { label: `${target.label}\u306E\u7BB1`, icon: iconFor(target.label), match: isTarget },
          { label: `${other.label}\u306E\u7BB1`, icon: iconFor(other.label), match: !isTarget }
        ],
        itemHtml: renderShapeSvg(shp[0], shown.hex, 92),
        answerIdx: isTarget ? 0 : 1,
        explain: `\u300C${shown.label}\u300D\u306E\u7BB1\u304C\u6B63\u89E3\uFF01\u3044\u308D\u3092\u898B\u5206\u3051\u3089\u308C\u305F\u306D\uFF01`
      };
    }
    if (kind === "shape3") {
      const names = { circle: "\u307E\u308B", star: "\u307B\u3057", triangle: "\u3055\u3093\u304B\u304F" };
      const shownIdx = Math.floor(Math.random() * 3);
      return {
        title: "\u306A\u304B\u307E\u5206\u3051\uFF1A\u304B\u305F\u3061\u3067\u5206\u3051\u3088\u3046\uFF01",
        question: "\u3053\u306E\u5B50\u306F \u3069\u3063\u3061\u306E\u7BB1\uFF1F",
        bins: shp.map((k, i) => ({ label: `${names[k]}\u306E\u7BB1`, icon: "\u2B50", match: i === shownIdx })),
        itemHtml: renderShapeSvg(shp[shownIdx], c[0].hex, 92),
        answerIdx: shownIdx,
        explain: `\u300C${names[shp[shownIdx]]}\u300D\u306E\u7BB1\u304C\u6B63\u89E3\uFF01\u304B\u305F\u3061\u3092\u898B\u5206\u3051\u3089\u308C\u305F\u306D\uFF01`
      };
    }
    const big = Math.random() < 0.5;
    return {
      title: "\u306A\u304B\u307E\u5206\u3051\uFF1A\u304A\u304A\u304D\u3055\u3067\u5206\u3051\u3088\u3046\uFF01",
      question: "\u3053\u306E\u5B50\u306F \u3069\u3063\u3061\u306E\u7BB1\uFF1F",
      bins: [
        { label: "\u304A\u304A\u304D\u3044\u306E\u7BB1", icon: "\u2B06\uFE0F", match: big },
        { label: "\u3061\u3044\u3055\u3044\u306E\u7BB1", icon: "\u2B07\uFE0F", match: !big }
      ],
      itemHtml: renderShapeSvg(shp[0], c[0].hex, big ? 104 : 46),
      answerIdx: big ? 0 : 1,
      explain: big ? "\u300C\u304A\u304A\u304D\u3044\u300D\u7BB1\u304C\u6B63\u89E3\uFF01\u5927\u304D\u3055\u3092\u6BD4\u3079\u3089\u308C\u305F\u306D\uFF01" : "\u300C\u3061\u3044\u3055\u3044\u300D\u7BB1\u304C\u6B63\u89E3\uFF01\u5927\u304D\u3055\u3092\u6BD4\u3079\u3089\u308C\u305F\u306D\uFF01"
    };
  }
  var PLANS = [
    { rounds: 5, types: ["sort", "pattern", "sort", "pattern", "pattern"], patternMode: "ab", midBlank: false, oddRules: ["color"], oddCount: 4, sortKind: "color2", choiceCount: 3 },
    { rounds: 5, types: ["sort", "pattern", "odd", "pattern", "sort"], patternMode: "abc", midBlank: false, oddRules: ["color"], oddCount: 4, sortKind: "shape3", choiceCount: 3 },
    { rounds: 6, types: ["pattern", "odd", "sort", "pattern", "odd", "pattern"], patternMode: "aabb", midBlank: false, oddRules: ["size", "count"], oddCount: 4, sortKind: "size2", choiceCount: 4 },
    { rounds: 6, types: ["pattern", "odd", "pattern", "odd", "pattern", "odd"], patternMode: "dual", midBlank: false, oddRules: ["rot", "color", "shape"], oddCount: 6, sortKind: "shape3", choiceCount: 4 },
    { rounds: 7, types: ["pattern", "odd", "pattern", "odd", "pattern", "odd", "pattern"], patternMode: "mix", midBlank: true, oddRules: ["color", "shape", "size", "count", "rot"], oddCount: 6, sortKind: "size2", choiceCount: 4 }
  ];
  function startNextPattern(container, level, practice, cb) {
    let destroyed = false;
    const timers = [];
    const plan = practice ? { rounds: 3, types: ["sort", "pattern", "pattern"], patternMode: "ab", midBlank: false, oddRules: ["color"], oddCount: 4, sortKind: "color2", choiceCount: 3 } : PLANS[Math.min(4, Math.max(0, level - 1))];
    const hirameki = getNaviansForMiniGame("hirameki");
    const guide = hirameki[1] ?? hirameki[0];
    const buddy = hirameki[0];
    let round = 0;
    let score = 0;
    const maxScore = plan.rounds * 25;
    const schedule = (fn, ms) => {
      const id = window.setTimeout(() => {
        if (!destroyed) fn();
      }, ms);
      timers.push(id);
    };
    const next = (delay = 1e3) => {
      round++;
      if (round >= plan.rounds) {
        schedule(() => cb.onComplete(score, maxScore), 500);
      } else {
        schedule(startRound, delay);
      }
    };
    function generatePattern() {
      let activeMode = plan.patternMode;
      if (activeMode === "mix") {
        const modes = ["abc", "aabb", "dual"];
        activeMode = modes[round % modes.length];
      }
      let seq = [];
      let candidatePool = [];
      if (activeMode === "dual") {
        const s = shuffle7(SHAPES);
        const c = shuffle7(COLORS);
        const sc = [s[0], s[1]];
        const cc = [c[0], c[1], c[2]];
        for (let i = 0; i < 6; i++) seq.push({ kind: "shape", shape: sc[i % 2], color: cc[i % 3] });
        const blankIdx2 = plan.midBlank && round % 2 === 1 ? 3 : seq.length - 1;
        const answer2 = seq[blankIdx2];
        candidatePool = [
          { kind: "shape", shape: answer2.shape, color: c[1] },
          { kind: "shape", shape: s[1], color: answer2.color },
          { kind: "shape", shape: s[2], color: c[0] },
          { kind: "shape", shape: s[3], color: c[3] }
        ];
        return buildPatternResult(seq, blankIdx2, answer2, candidatePool);
      }
      const navPool = shuffle7(NAVIANS);
      const A = { kind: "navian", navian: navPool[0] };
      const B = { kind: "navian", navian: navPool[1] };
      const C = { kind: "navian", navian: navPool[2] };
      const D = { kind: "navian", navian: navPool[3] };
      const E = { kind: "navian", navian: navPool[4] };
      if (activeMode === "ab") seq = [A, B, A, B, A, B];
      else if (activeMode === "abc") seq = [A, B, C, A, B, C];
      else seq = round % 2 === 0 ? [A, A, B, B, A, A] : [A, A, B, A, A, B];
      const blankIdx = plan.midBlank && round % 2 === 1 ? 3 : seq.length - 1;
      const answer = seq[blankIdx];
      candidatePool = [A, B, C, D, E];
      return buildPatternResult(seq, blankIdx, answer, candidatePool);
    }
    function buildPatternResult(seq, blankIdx, answer, candidates) {
      const choices = [answer];
      const used = /* @__PURE__ */ new Set([tokenKey(answer)]);
      for (const cand of shuffle7(candidates)) {
        if (choices.length >= plan.choiceCount) break;
        const k = tokenKey(cand);
        if (!used.has(k)) {
          used.add(k);
          choices.push(cand);
        }
      }
      return { seq, blankIdx, answer, choices: shuffle7(choices) };
    }
    function startRound() {
      if (destroyed) return;
      cb.onStatus(`\u3060\u3044 ${round + 1} \u3082\u3093 / ${plan.rounds}`);
      const type = plan.types[round % plan.types.length];
      let locked = false;
      let wrongOnce = false;
      const award = () => {
        score += wrongOnce ? 15 : 25;
      };
      const wrong = (btn, fbEl2, msg) => {
        wrongOnce = true;
        audio.playWrong();
        spawnTapSparkle(btn, "\u304A\u3057\u3044\u266A", "miss");
        btn.classList.remove("wrong");
        void btn.offsetWidth;
        btn.classList.add("wrong");
        fbEl2.textContent = msg;
        fbEl2.style.color = "#c24545";
      };
      if (type === "pattern") {
        const q2 = generatePattern();
        const hasNavians = q2.seq.some((t) => t.kind === "navian");
        container.innerHTML = `
        <div class="mg-prompt-banner">\u{1F50D} \u304D\u307E\u308A\u767A\u898B\uFF01\u306A\u3089\u3073\u306E\u304D\u307E\u308A\u3092\u898B\u3064\u3051\u3066\u3001\u300C\uFF1F\u300D\u306B\u5165\u308B${hasNavians ? "\u30CA\u30D3\u30A2\u30F3" : "\u30DE\u30FC\u30AF"}\u3092\u3048\u3089\u307C\u3046\uFF01</div>
        ${renderNavianCheerChip(guide, "\u304F\u308A\u8FD4\u3057\u3092\u3088\u30FC\u304F\u898B\u3066\uFF01\u3069\u3053\u3067\u4E00\u533A\u5207\u308A\u304B\u306A\uFF1F", "kp-cheer")}
        <div class="pat-row">${q2.seq.map((tok, i) => i === q2.blankIdx ? `<div class="pat-slot pat-blank" id="kp-blank">\uFF1F</div>` : `<div class="pat-slot">${renderTokenHtml(tok, 44)}</div>`).join("")}</div>
        <div class="pat-choices" id="kp-choices"></div>
        <div class="mg-feedback" id="kp-fb">\u3069\u3093\u306A\u9806\u756A\u3067 \u304F\u308A\u8FD4\u3057\u3066\u3044\u308B\u304B\u306A\uFF1F</div>
      `;
        const blankEl = container.querySelector("#kp-blank");
        const choicesEl = container.querySelector("#kp-choices");
        const fbEl2 = container.querySelector("#kp-fb");
        q2.choices.forEach((choice) => {
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = "pat-choice-btn";
          btn.innerHTML = renderTokenHtml(choice, 54);
          btn.addEventListener("click", () => {
            if (destroyed || locked) return;
            if (tokenKey(choice) === tokenKey(q2.answer)) {
              locked = true;
              award();
              audio.playCorrect();
              blankEl.classList.remove("pat-blank");
              blankEl.classList.add("pat-solved");
              blankEl.innerHTML = renderTokenHtml(q2.answer, 44);
              spawnTapSparkle(btn, "\u3072\u3089\u3081\u304D\uFF01\u2728", "ok");
              spawnRoundBurst(container, guide.emoji);
              fbEl2.textContent = q2.answer.kind === "navian" ? `${q2.answer.navian.name}\u304C\u3074\u3063\u305F\u308A\uFF01\u304D\u307E\u308A\u3092\u898B\u3064\u3051\u305F\u306D\uFF01\u2728` : "\u3072\u3089\u3081\u3044\u305F\u306D\uFF01\u304D\u307E\u308A\u767A\u898B\u3001\u5927\u305B\u3044\u304B\u3044\uFF01\u2728";
              fbEl2.style.color = "#2a8551";
              setCheerChip(container.querySelector("#kp-cheer"), buddy, "\u3084\u3063\u305F\u30FC\uFF01\u304D\u307E\u308A\u3092\u898B\u3064\u3051\u305F\u306D\uFF01\u2728");
              next(1050);
            } else {
              wrong(btn, fbEl2, "\u304A\u3057\u3044\uFF01\u4E26\u3073\u306E\u6700\u521D\u304B\u3089\u3001\u3082\u3046\u3044\u3061\u3069\u8FFD\u3063\u3066\u307F\u3088\u3046\u266A");
            }
          });
          choicesEl.appendChild(btn);
        });
        return;
      }
      if (type === "odd") {
        const q2 = makeOddQuestion(plan.oddRules, plan.oddCount);
        const cols = plan.oddCount === 6 ? 3 : 2;
        container.innerHTML = `
        <div class="mg-prompt-banner">\u{1F50D} \u304D\u307E\u308A\u767A\u898B\uFF01\u3072\u3068\u3064\u3060\u3051\u300C\u306A\u304B\u307E\u306F\u305A\u308C\u300D\u304C\u3042\u308B\u3088\uFF01\u3069\u308C\u304B\u306A\uFF1F</div>
        ${renderNavianCheerChip(guide, "\u307F\u3093\u306A\u3068\u3061\u304C\u3046\u5B50\u306F\u3069\u3053\uFF1F\u3058\u3063\u304F\u308A\u898B\u304F\u3089\u3079\u3088\u3046\uFF01", "kp-cheer")}
        <div class="odd-grid" style="grid-template-columns: repeat(${cols}, 1fr);--cols:${cols};--rows:${Math.ceil(plan.oddCount / cols)};"></div>
        <div class="mg-feedback" id="kp-fb">\u8272\u30FB\u5927\u304D\u3055\u30FB\u304B\u305A\u30FB\u5411\u304D\u2026\u3069\u3053\u304C\u3061\u304C\u3046\u304B\u306A\uFF1F</div>
      `;
        const gridEl = container.querySelector(".odd-grid");
        const fbEl2 = container.querySelector("#kp-fb");
        q2.items.forEach((it) => {
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = "odd-card";
          btn.innerHTML = it.html;
          btn.addEventListener("click", () => {
            if (destroyed || locked) return;
            if (it.isOdd) {
              locked = true;
              btn.classList.add("ok");
              award();
              audio.playCorrect();
              spawnTapSparkle(btn, "\u306F\u3063\u3051\u3093\uFF01\u2728", "ok");
              spawnRoundBurst(container, guide.emoji);
              fbEl2.textContent = `\u305B\u3044\u304B\u3044\uFF01${q2.explain}\u2728`;
              fbEl2.style.color = "#2a8551";
              setCheerChip(container.querySelector("#kp-cheer"), buddy, "\u3059\u3054\u3044\u89B3\u5BDF\u529B\uFF01\u306F\u3063\u3051\u3093\u540D\u4EBA\u3060\u306D\uFF01\u2728");
              next(1150);
            } else {
              wrong(btn, fbEl2, "\u305D\u306E\u5B50\u306F \u307F\u3093\u306A\u3068 \u306A\u304B\u307E\u3060\u3088\u266A \u307B\u304B\u3068\u898B\u304F\u3089\u3079\u3066\u307F\u3088\u3046\uFF01");
            }
          });
          gridEl.appendChild(btn);
        });
        return;
      }
      const q = makeSortQuestion(plan.sortKind);
      container.innerHTML = `
      <div class="mg-prompt-banner">\u{1F50D} \u304D\u307E\u308A\u767A\u898B\uFF01${q.title}</div>
      ${renderNavianCheerChip(guide, q.question, "kp-cheer")}
      <div class="sort-stage">
        <div class="sort-item-card" id="kp-item">${q.itemHtml}</div>
        <div class="sort-bins" id="kp-bins"></div>
      </div>
      <div class="mg-feedback" id="kp-fb">\u3074\u3063\u305F\u308A\u306E\u7BB1\u306F\u3069\u3063\u3061\u304B\u306A\uFF1F</div>
    `;
      const binsEl = container.querySelector("#kp-bins");
      const fbEl = container.querySelector("#kp-fb");
      q.bins.forEach((bin, i) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "sort-bin";
        btn.innerHTML = `<span style="font-size:26px;">${bin.icon}</span><span>${bin.label}</span>`;
        btn.addEventListener("click", () => {
          if (destroyed || locked) return;
          if (i === q.answerIdx) {
            locked = true;
            award();
            audio.playCorrect();
            spawnTapSparkle(btn, "\u3074\u3063\u305F\u308A\uFF01\u2728", "ok");
            spawnRoundBurst(container, guide.emoji);
            fbEl.textContent = q.explain;
            fbEl.style.color = "#2a8551";
            setCheerChip(container.querySelector("#kp-cheer"), buddy, "\u30B9\u30C3\u30AD\u30EA\u5206\u3051\u3089\u308C\u305F\u306D\uFF01\u2728");
            next(1e3);
          } else {
            wrong(btn, fbEl, "\u304A\u3057\u3044\uFF01\u30A2\u30A4\u30C6\u30E0\u306E\u8272\u30FB\u304B\u305F\u3061\u30FB\u5927\u304D\u3055\u3092\u3082\u3046\u3044\u3061\u3069\u898B\u3066\u307F\u3088\u3046\u266A");
          }
        });
        binsEl.appendChild(btn);
      });
    }
    startRound();
    return {
      destroy() {
        destroyed = true;
        timers.forEach((id) => clearTimeout(id));
      }
    };
  }

  // src/games/rhythm-pon.ts
  function startRhythmPon(container, level, practice, cb) {
    let destroyed = false;
    let rafId = null;
    const timers = [];
    const configs = [
      { beats: 8, beatMs: 920, travelMs: 1700, doubleChance: 0 },
      { beats: 10, beatMs: 820, travelMs: 1550, doubleChance: 0.25 },
      { beats: 12, beatMs: 740, travelMs: 1450, doubleChance: 0.35 },
      { beats: 14, beatMs: 650, travelMs: 1320, doubleChance: 0.4 },
      { beats: 16, beatMs: 580, travelMs: 1200, doubleChance: 0.45 }
    ];
    const cfg = practice ? { beats: 6, beatMs: 980, travelMs: 1800, doubleChance: 0 } : configs[Math.min(4, Math.max(0, level - 1))];
    const seaNavians = getNaviansForMiniGame("oto");
    const sherina = seaNavians[0];
    const melodin = seaNavians[1] ?? seaNavians[0];
    const dancers = seaNavians.length > 0 ? seaNavians : [melodin];
    const startTime = performance.now() + 900;
    let score = 0;
    let hits = 0;
    let streak = 0;
    let resolvedCount = 0;
    const maxScore = cfg.beats * 25;
    container.innerHTML = `
    <div class="mg-prompt-banner">\u3042\u308F\u306B\u4E57\u3063\u305F\u30CA\u30D3\u30A2\u30F3\u304C ${sherina.name}\u306E\u30EA\u30F3\u30B0\u306B\u91CD\u306A\u3063\u305F\u3089\u300C\u30DD\u30F3\uFF01\u300D\u3057\u3088\u3046\uFF01</div>
    ${renderNavianCheerChip(melodin, "\u30D3\u30FC\u30C8\u306B\u5408\u308F\u305B\u3066\u30CE\u30EA\u30CE\u30EA\u3067\u3044\u3053\u3046\u301C\u266A", "rp-navian")}
    <div class="rp-lane-wrap">
      <div class="rp-lane" id="rp-lane">
        <div class="rp-target-ring" id="rp-ring"><img src="${sherina.uiIcon}" alt="${sherina.name}" style="width:44px;height:44px;object-fit:contain;"></div>
      </div>
    </div>
    <button type="button" class="rp-pon-btn" id="rp-pon-btn">
      <span style="font-size:30px;">\u{1F941}</span>
      <span>\u30DD\u30F3\uFF01</span>
    </button>
    <div class="mg-feedback" id="rp-fb">\u30EA\u30BA\u30E0\u306B\u5408\u308F\u305B\u3066\u30BF\u30C3\u30D7\uFF08\u307E\u305F\u306F\u30B9\u30DA\u30FC\u30B9\u30AD\u30FC\uFF09\u266A</div>
  `;
    const laneEl = container.querySelector("#rp-lane");
    const ringEl = container.querySelector("#rp-ring");
    const ponBtn = container.querySelector("#rp-pon-btn");
    const fbEl = container.querySelector("#rp-fb");
    const cheerEl = container.querySelector("#rp-navian");
    const notes = [];
    let cursorMs = 1500;
    for (let i = 0; i < cfg.beats; i++) {
      const dancer = dancers[i % dancers.length];
      const el = document.createElement("div");
      el.className = "rp-bubble";
      el.innerHTML = `<img src="${dancer.uiIcon}" alt="${dancer.name}" style="width:38px;height:38px;object-fit:contain;">`;
      el.style.opacity = "0";
      laneEl.appendChild(el);
      notes.push({
        hitTimeMs: cursorMs,
        el,
        resolved: false,
        cuePlayed: false,
        noteIdx: i % 6,
        navian: dancer
      });
      const isDouble = cfg.doubleChance > 0 && i < cfg.beats - 1 && Math.random() < cfg.doubleChance;
      cursorMs += isDouble ? Math.round(cfg.beatMs * 0.68) : cfg.beatMs;
    }
    const updateStatus = () => {
      const streakText = streak >= 2 ? ` \uFF5C \u{1F525}${streak}\u308C\u3093\u305E\u304F` : "";
      cb.onStatus(`\u30D3\u30FC\u30C8\uFF1A${resolvedCount} / ${cfg.beats} \uFF5C \u3074\u3063\u305F\u308A\uFF1A${hits}${streakText}`);
    };
    updateStatus();
    function finishIfDone() {
      if (resolvedCount >= cfg.beats) {
        setCheerChip(cheerEl, sherina, "\u3055\u3044\u3054\u307E\u3067 \u30CE\u30EA\u30CE\u30EA\u3067\u3042\u308A\u304C\u3068\u3046\uFF01\u{1F3B6}");
        const id = window.setTimeout(() => {
          if (!destroyed) cb.onComplete(score, maxScore);
        }, 600);
        timers.push(id);
      }
    }
    function triggerPon() {
      if (destroyed) return;
      const now = performance.now() - startTime;
      ringEl.classList.remove("pulse");
      void ringEl.offsetWidth;
      ringEl.classList.add("pulse");
      let best = null;
      let bestDiff = Infinity;
      for (const n of notes) {
        if (n.resolved) continue;
        const diff = Math.abs(n.hitTimeMs - now);
        if (diff < bestDiff) {
          bestDiff = diff;
          best = n;
        }
      }
      if (best && bestDiff <= 280) {
        best.resolved = true;
        best.el.classList.add("hit");
        resolvedCount++;
        hits++;
        streak++;
        if (bestDiff <= 135) {
          score += 25;
          audio.playShellNote(best.noteIdx);
          spawnTapSparkle(ringEl, `\u3074\u3063\u305F\u308A\uFF01\u2728`, "note");
          fbEl.textContent = `${best.navian.name}\u3068 \u3074\u3063\u305F\u308A\uFF01\u6700\u9AD8\u306E\u30EA\u30BA\u30E0\uFF01\u2728`;
          fbEl.style.color = "#2a8551";
          setCheerChip(cheerEl, best.navian, streak >= 3 ? `\u3074\u3063\u305F\u308A\uFF01${streak}\u308C\u3093\u305E\u304F\u3060\u3088\uFF01\u{1F3B6}` : "\u3074\u3063\u305F\u308A\uFF01\u30CA\u30A4\u30B9\u30D3\u30FC\u30C8\u266A");
        } else {
          score += 18;
          audio.playDrumBeat(true);
          spawnTapSparkle(ringEl, `\u304A\u3057\u3044\u266A`, "note");
          fbEl.textContent = `${best.navian.name}\u3068 \u304A\u3057\u3044\uFF01\u3042\u3068\u307B\u3093\u306E\u5C11\u3057\u3060\u3063\u305F\u306D\u266A`;
          fbEl.style.color = "#2b7bb3";
          setCheerChip(cheerEl, melodin, "\u304A\u3057\u3044\uFF01\u3064\u304E\u306F \u3074\u3063\u305F\u308A\u5408\u3046\u304B\u306A\uFF1F");
        }
        updateStatus();
        finishIfDone();
      } else {
        streak = 0;
        audio.playDrumBeat(false);
        setCheerChip(cheerEl, melodin, "\u30EA\u30F3\u30B0\u306B\u91CD\u306A\u308B\u306E\u306F \u3044\u3064\u304B\u306A\uFF1F\u898B\u3066\u307F\u3088\u3046\u266A");
        fbEl.textContent = "\u3082\u3046\u3059\u3053\u3057\u30EA\u30F3\u30B0\u306B\u8FD1\u3065\u3044\u3066\u304B\u3089\u300C\u30DD\u30F3\uFF01\u300D\u3060\u3088\u266A";
        fbEl.style.color = "#a8621c";
      }
    }
    ponBtn.addEventListener("click", triggerPon);
    const onKeyDown = (e) => {
      if (e.code === "Space" || e.key === "Enter") {
        e.preventDefault();
        triggerPon();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    const tick = () => {
      if (destroyed) return;
      const now = performance.now() - startTime;
      const targetPct = 14;
      const spawnPct = 95;
      for (const n of notes) {
        if (n.resolved) continue;
        const dt = n.hitTimeMs - now;
        if (!n.cuePlayed && dt <= cfg.beatMs && dt > cfg.beatMs - 100) {
          n.cuePlayed = true;
          audio.playDrumBeat(false);
        }
        if (dt < -290) {
          n.resolved = true;
          n.el.style.opacity = "0";
          resolvedCount++;
          streak = 0;
          setCheerChip(cheerEl, n.navian, "\u3042\u308F\u306F\u884C\u3063\u3061\u3083\u3063\u305F\u3051\u3069\u3001\u3064\u304E\u3067\u5408\u3046\u304B\u306A\uFF1F");
          fbEl.textContent = "\u3064\u304E\u306E\u3042\u308F\u306B\u5408\u308F\u305B\u3088\u3046\u266A";
          fbEl.style.color = "#a8621c";
          updateStatus();
          finishIfDone();
          continue;
        }
        if (dt <= cfg.travelMs) {
          const progress = 1 - dt / cfg.travelMs;
          const leftPct = spawnPct - progress * (spawnPct - targetPct);
          n.el.style.left = `${leftPct}%`;
          n.el.style.opacity = "1";
        }
      }
      if (resolvedCount < cfg.beats) {
        rafId = requestAnimationFrame(tick);
      }
    };
    rafId = requestAnimationFrame(tick);
    return {
      destroy() {
        destroyed = true;
        if (rafId !== null) cancelAnimationFrame(rafId);
        timers.forEach((id) => clearTimeout(id));
        window.removeEventListener("keydown", onKeyDown);
      }
    };
  }

  // src/games/rhythm-shells.ts
  function shuffle8(arr) {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }
  var SHELLS = [
    { note: "\u30C9", color: "linear-gradient(180deg, #ff99b6, #e65c85)", icon: "\u{1F41A}", navianEmoji: "\u{1F9A6}" },
    { note: "\u30EC", color: "linear-gradient(180deg, #ffbe78, #e68835)", icon: "\u{1F41A}", navianEmoji: "\u{1FABC}" },
    { note: "\u30DF", color: "linear-gradient(180deg, #ffe066, #d9ad1e)", icon: "\u{1F41A}", navianEmoji: "\u{1F438}" },
    { note: "\u30D5\u30A1", color: "linear-gradient(180deg, #72e09d, #36ad66)", icon: "\u{1F41A}", navianEmoji: "\u{1F430}" },
    { note: "\u30BD", color: "linear-gradient(180deg, #75ccff, #3693d9)", icon: "\u{1F41A}", navianEmoji: "\u{1F431}" },
    { note: "\u30E9", color: "linear-gradient(180deg, #b899ff, #7e5cd9)", icon: "\u{1F41A}", navianEmoji: "\u{1F9F8}" }
  ];
  function startRhythmShells(container, level, practice, cb) {
    let destroyed = false;
    const timers = [];
    const configs = [
      { shellCount: 4, startLen: 3, rounds: 3, canReplay: true, pace: 620 },
      { shellCount: 4, startLen: 4, rounds: 3, canReplay: true, pace: 580 },
      { shellCount: 5, startLen: 4, rounds: 3, canReplay: false, pace: 540 },
      { shellCount: 5, startLen: 5, rounds: 3, canReplay: false, pace: 500 },
      { shellCount: 6, startLen: 6, rounds: 3, canReplay: false, pace: 460 }
    ];
    const cfg = practice ? { shellCount: 4, startLen: 2, rounds: 2, canReplay: true, pace: 680 } : configs[Math.min(4, Math.max(0, level - 1))];
    const seaNavians = getNaviansForMiniGame("oto");
    const guide = seaNavians[0];
    const shellSingers = shuffle8(seaNavians).slice(0, cfg.shellCount);
    let round = 0;
    let melody = [];
    let inputIdx = 0;
    let accepting = false;
    let score = 0;
    const maxScore = cfg.rounds * 25;
    const schedule = (fn, ms) => {
      const id = window.setTimeout(() => {
        if (!destroyed) fn();
      }, ms);
      timers.push(id);
    };
    container.innerHTML = `
    <div class="mg-prompt-banner" id="rs-banner">\u8C9D\u304C\u3089\u3068\u30CA\u30D3\u30A2\u30F3\u306E\u3046\u305F\u3092\u3088\u304F\u8074\u3044\u3066\u306D\u266A</div>
    ${renderNavianCheerChip(guide, "\u8C9D\u304C\u3089\u306E\u3046\u3048\u3067 \u30CA\u30D3\u30A2\u30F3\u305F\u3061\u304C\u6B4C\u3046\u3088\uFF01\u307E\u306D\u3057\u3066\u306D\u266A", "rs-navian")}
    <div class="shells-row" id="rs-shells"></div>
    <div style="margin-top:12px;display:flex;gap:10px;align-items:center;justify-content:center;">
      ${cfg.canReplay ? `<button type="button" class="btn btn-sky btn-sm" id="rs-replay">\u{1F50A} \u3082\u3046\u3044\u3061\u3069\u8074\u304F</button>` : ""}
    </div>
    <div class="mg-feedback" id="rs-fb"></div>
  `;
    const bannerEl = container.querySelector("#rs-banner");
    const shellsEl = container.querySelector("#rs-shells");
    const fbEl = container.querySelector("#rs-fb");
    const replayBtn = container.querySelector("#rs-replay");
    const cheerEl = container.querySelector("#rs-navian");
    const buttons = [];
    for (let i = 0; i < cfg.shellCount; i++) {
      const s = SHELLS[i];
      const singer = shellSingers[i];
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "shell-btn";
      btn.style.background = s.color;
      btn.innerHTML = `
      <img src="${singer.uiIcon}" alt="${singer.name}" style="width:36px;height:36px;object-fit:contain;">
      <span style="font-size:20px;line-height:1;">${s.icon}</span>
      <span style="font-size:15px;">${s.note}</span>
      <span style="font-size:11px;font-weight:800;">${singer.name}</span>
    `;
      btn.addEventListener("click", () => handleTap(i));
      shellsEl.appendChild(btn);
      buttons.push(btn);
    }
    if (replayBtn) {
      replayBtn.addEventListener("click", () => {
        if (accepting) playMelody();
      });
    }
    function singShell(idx, ms = 360) {
      const btn = buttons[idx];
      if (!btn) return;
      btn.classList.add("singing");
      audio.playShellNote(idx);
      const singer = shellSingers[idx];
      if (singer) setCheerChip(cheerEl, singer, `\u300C${SHELLS[idx].note}\u300D\u266A \u307C\u304F\u306E\u756A\u3060\u3088\uFF01`);
      spawnTapSparkle(btn, `\u{1F3B5} ${SHELLS[idx].note}`, "note");
      schedule(() => btn.classList.remove("singing"), ms);
    }
    function playMelody() {
      accepting = false;
      inputIdx = 0;
      bannerEl.textContent = `\u3060\u3044 ${round + 1} \u304D\u3087\u304F\uFF1A\u30CA\u30D3\u30A2\u30F3\u306E\u30E1\u30ED\u30C7\u30A3\u3092\u8074\u3044\u3066\u306D\u2026 \u{1F3B5}`;
      fbEl.textContent = "";
      melody.forEach((shellIdx, step) => {
        schedule(() => singShell(shellIdx, Math.round(cfg.pace * 0.65)), 450 + step * cfg.pace);
      });
      schedule(() => {
        accepting = true;
        bannerEl.textContent = `\u307E\u306D\u3057\u3066 ${melody.length} \u304B\u3044 \u9CF4\u3089\u3057\u3066\u307F\u3088\u3046\uFF01`;
        fbEl.textContent = "\u304A\u306A\u3058\u9806\u756A\u3067\u30BF\u30C3\u30D7\u3057\u3066\u306D\u266A";
        fbEl.style.color = "#2b7bb3";
      }, 550 + melody.length * cfg.pace);
    }
    function startRound() {
      cb.onStatus(`\u30E1\u30ED\u30C7\u30A3\uFF1A${round + 1} / ${cfg.rounds}`);
      const len = cfg.startLen + (round === 2 ? 1 : 0);
      melody = [];
      for (let i = 0; i < len; i++) {
        melody.push(Math.floor(Math.random() * cfg.shellCount));
      }
      playMelody();
    }
    function handleTap(idx) {
      if (!accepting || destroyed) return;
      singShell(idx, 260);
      if (melody[inputIdx] === idx) {
        inputIdx++;
        if (inputIdx >= melody.length) {
          accepting = false;
          score += 25;
          setCheerChip(cheerEl, guide, "\u304D\u308C\u3044\u306A\u30CF\u30FC\u30E2\u30CB\u30FC\uFF01\u5927\u305B\u3044\u304B\u3044\uFF01\u{1F3B6}");
          fbEl.textContent = `\u304D\u308C\u3044\u306A\u30CF\u30FC\u30E2\u30CB\u30FC\uFF01\u5927\u305B\u3044\u304B\u3044\uFF01\u{1F3B6}`;
          fbEl.style.color = "#2a8551";
          schedule(() => audio.playCorrect(), 220);
          round++;
          if (round >= cfg.rounds) {
            schedule(() => cb.onComplete(score, maxScore), 780);
          } else {
            schedule(() => startRound(), 1e3);
          }
        } else {
          fbEl.textContent = `\u3044\u3044\u306D\uFF01\u3064\u304E\u306F \u3069\u306E\u97F3\u304B\u306A\uFF1F\uFF08${inputIdx} / ${melody.length}\uFF09`;
          fbEl.style.color = "#2a8551";
        }
      } else {
        accepting = false;
        setCheerChip(cheerEl, guide, "\u304A\u3057\u3044\uFF01\u3055\u3044\u3057\u3087\u306E\u97F3\u306F \u3069\u308C\u3060\u3063\u305F\u304B\u306A\uFF1F");
        fbEl.textContent = "\u304A\u3057\u3044\uFF01\u3082\u3046\u3044\u3061\u3069\u8074\u3044\u3066\u307F\u3088\u3046\u266A";
        fbEl.style.color = "#c24545";
        schedule(() => audio.playWrong(), 150);
        schedule(() => playMelody(), 1e3);
      }
    }
    startRound();
    return {
      destroy() {
        destroyed = true;
        timers.forEach((id) => clearTimeout(id));
      }
    };
  }

  // src/games/spot-difference.ts
  var SHAPES2 = ["acorn", "star", "gem", "mushroom", "leaf", "flower", "heart", "diamond"];
  var COLORS2 = ["#f06363", "#4cb5f5", "#4ec978", "#ffd447", "#ff87b2", "#9c78f2", "#f58b42"];
  function pickOther(arr, current) {
    const candidates = arr.filter((x) => x !== current);
    return candidates[Math.floor(Math.random() * candidates.length)];
  }
  function startSpotDifference(container, level, practice, cb) {
    let destroyed = false;
    const timers = [];
    const configs = [
      { cols: 3, rows: 2, diffs: 2, rounds: 2, subtleRot: false },
      { cols: 3, rows: 3, diffs: 2, rounds: 2, subtleRot: false },
      { cols: 3, rows: 3, diffs: 3, rounds: 3, subtleRot: false },
      { cols: 4, rows: 3, diffs: 3, rounds: 3, subtleRot: true },
      { cols: 4, rows: 3, diffs: 4, rounds: 3, subtleRot: true }
    ];
    const cfg = practice ? { cols: 3, rows: 2, diffs: 2, rounds: 1, subtleRot: false } : configs[Math.min(4, Math.max(0, level - 1))];
    const workshopNavians = getNaviansForMiniGame("hirameki");
    const guideNavian = workshopNavians[1] ?? workshopNavians[0];
    const buddyNavian = workshopNavians[4] ?? workshopNavians[0];
    let round = 0;
    let score = 0;
    let roundMistakes = 0;
    const maxScore = cfg.rounds * 25;
    const schedule = (fn, ms) => {
      const id = window.setTimeout(() => {
        if (!destroyed) fn();
      }, ms);
      timers.push(id);
    };
    function renderCellContent(it, svgSize) {
      if (it.kind === "navian") {
        const imgSize = cfg.cols >= 4 ? 40 : 46;
        return `<img src="${it.navianIcon}" alt="${it.navianName}" title="${it.navianName}" style="width:${imgSize}px;height:${imgSize}px;object-fit:contain;transform:rotate(${it.rot}deg);">`;
      }
      return `<div style="transform:rotate(${it.rot}deg);display:flex;">${renderShapeSvg(it.shape, it.color, svgSize)}</div>`;
    }
    function startRound() {
      const total = cfg.cols * cfg.rows;
      const navianSlotCount = Math.max(2, Math.floor(total * 0.35));
      const slotOrder = Array.from({ length: total }, (_, i) => i).sort(() => Math.random() - 0.5);
      const navianSlots = new Set(slotOrder.slice(0, navianSlotCount));
      const leftItems = [];
      for (let i = 0; i < total; i++) {
        const n = NAVIANS[Math.floor(Math.random() * NAVIANS.length)];
        leftItems.push({
          kind: navianSlots.has(i) ? "navian" : "shape",
          shape: SHAPES2[Math.floor(Math.random() * SHAPES2.length)],
          color: COLORS2[Math.floor(Math.random() * COLORS2.length)],
          navianId: n.id,
          navianEmoji: n.emoji,
          navianName: n.name,
          navianIcon: n.uiIcon,
          rot: 0
        });
      }
      const rightItems = leftItems.map((it) => ({ ...it }));
      const indices = Array.from({ length: total }, (_, i) => i);
      for (let i = indices.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [indices[i], indices[j]] = [indices[j], indices[i]];
      }
      const navianIndices = indices.filter((idx) => leftItems[idx].kind === "navian");
      const chosenDiffs = [];
      if (navianIndices.length > 0) chosenDiffs.push(navianIndices[0]);
      for (const idx of indices) {
        if (chosenDiffs.length >= cfg.diffs) break;
        if (!chosenDiffs.includes(idx)) chosenDiffs.push(idx);
      }
      const diffSet = new Set(chosenDiffs);
      diffSet.forEach((idx) => {
        const it = rightItems[idx];
        if (it.kind === "navian") {
          if (cfg.subtleRot && Math.random() < 0.3) {
            it.rot = 180;
          } else {
            const origDef = NAVIANS.find((n) => n.id === it.navianId);
            const chainMates = origDef ? NAVIANS.filter((n) => n.chainId === origDef.chainId && n.id !== origDef.id && n.stage !== origDef.stage) : [];
            let foundDef;
            if (chainMates.length > 0 && Math.random() < 0.65) {
              foundDef = chainMates[Math.floor(Math.random() * chainMates.length)];
            } else {
              const others = NAVIANS.filter((n) => n.id !== it.navianId);
              foundDef = others[Math.floor(Math.random() * others.length)];
            }
            it.navianId = foundDef.id;
            it.navianEmoji = foundDef.emoji;
            it.navianName = foundDef.name;
            it.navianIcon = foundDef.uiIcon;
          }
          return;
        }
        const mode = cfg.subtleRot ? Math.floor(Math.random() * 3) : Math.floor(Math.random() * 2);
        if (mode === 0) {
          it.color = pickOther(COLORS2, it.color);
        } else if (mode === 1) {
          it.shape = pickOther(SHAPES2, it.shape);
        } else {
          if (it.shape === "leaf" || it.shape === "mushroom" || it.shape === "heart" || it.shape === "acorn") {
            it.rot = 180;
          } else {
            it.color = pickOther(COLORS2, it.color);
          }
        }
      });
      let foundCount = 0;
      roundMistakes = 0;
      let locked = false;
      const updateStatus = () => {
        cb.onStatus(`\u3060\u3044 ${round + 1} \u3082\u3093 / ${cfg.rounds} \uFF5C \u3061\u304C\u3044\uFF1A${foundCount} / ${cfg.diffs}`);
      };
      updateStatus();
      container.innerHTML = `
      <div class="mg-prompt-banner">
        <span>\u5DE6\u3068\u53F3\u3092\u898B\u304F\u3089\u3079\u3066\u3001\u3061\u304C\u3046\u5834\u6240\u3092 ${cfg.diffs} \u3064\u30BF\u30C3\u30D7\u3057\u3088\u3046\uFF01</span>
      </div>
      ${renderNavianCheerChip(guideNavian, "\u5DE6\u3068\u53F3\u3067 \u3069\u3053\u304C\u3061\u304C\u3046\u304B\u306A\uFF1F", "sd-navian")}
      <div class="sd-pair-wrap" style="--cols:${cfg.cols};--rows:${cfg.rows};">
        <div class="sd-panel">
          <div class="sd-label">\u{1F332} \u304A\u3066\u307B\u3093</div>
          <div class="sd-grid" id="sd-left" style="grid-template-columns: repeat(${cfg.cols}, 1fr);"></div>
        </div>
        <div class="sd-panel sd-panel-right">
          <div class="sd-label">\u{1F50D} \u3061\u304C\u3046\u306E\u306F\u3069\u3053\uFF1F</div>
          <div class="sd-grid" id="sd-right" style="grid-template-columns: repeat(${cfg.cols}, 1fr);"></div>
        </div>
      </div>
      <div class="mg-feedback" id="sd-fb">\u3069\u3053\u304C\u3061\u304C\u3046\u304B\u306A\uFF1F\u53F3\u306E\u7D75\u3067\u898B\u3064\u3051\u3066\u307F\u3088\u3046\u266A</div>
    `;
      const leftEl = container.querySelector("#sd-left");
      const rightEl = container.querySelector("#sd-right");
      const fbEl = container.querySelector("#sd-fb");
      const cheerEl = container.querySelector("#sd-navian");
      const svgSize = cfg.cols >= 4 ? 38 : 44;
      leftItems.forEach((it, idx) => {
        const cell = document.createElement("div");
        cell.className = "sd-cell sd-cell-ref";
        cell.dataset.idx = String(idx);
        cell.innerHTML = renderCellContent(it, svgSize);
        leftEl.appendChild(cell);
      });
      rightItems.forEach((it, idx) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "sd-cell sd-cell-btn";
        btn.innerHTML = renderCellContent(it, svgSize);
        btn.addEventListener("click", () => {
          if (destroyed || locked || btn.classList.contains("found")) return;
          if (diffSet.has(idx)) {
            btn.classList.add("found");
            const refCell = leftEl.querySelector(`[data-idx="${idx}"]`);
            refCell?.classList.add("found");
            foundCount++;
            audio.playCorrect();
            spawnTapSparkle(btn, "\u306F\u3063\u3051\u3093\uFF01\u2728", "ok");
            updateStatus();
            if (foundCount >= cfg.diffs) {
              locked = true;
              score += Math.max(12, 25 - roundMistakes * 2);
              spawnRoundBurst(container, guideNavian.emoji);
              setCheerChip(cheerEl, buddyNavian, "\u305C\u3093\u3076\u898B\u3064\u3051\u305F\uFF01\u3059\u3054\u3044\u89B3\u5BDF\u529B\uFF01\u2728");
              fbEl.textContent = `\u305C\u3093\u3076\u898B\u3064\u3051\u305F\u3088\uFF01\u3088\u304F\u898B\u3066\u3044\u305F\u306D\uFF01\u2728`;
              fbEl.style.color = "#2a8551";
              round++;
              if (round >= cfg.rounds) {
                schedule(() => cb.onComplete(score, maxScore), 750);
              } else {
                schedule(() => startRound(), 950);
              }
            } else {
              setCheerChip(cheerEl, guideNavian, `\u306F\u3063\u3051\u3093\uFF01\u3042\u3068 ${cfg.diffs - foundCount} \u3064\u306F \u3069\u3053\u304B\u306A\uFF1F`);
              fbEl.textContent = `\u305B\u3044\u304B\u3044\uFF01\u3042\u3068 ${cfg.diffs - foundCount} \u3064\uFF01`;
              fbEl.style.color = "#2a8551";
            }
          } else {
            roundMistakes++;
            audio.playWrong();
            spawnTapSparkle(btn, "\u304A\u306A\u3058\u266A", "miss");
            btn.classList.remove("wrong");
            void btn.offsetWidth;
            btn.classList.add("wrong");
            setCheerChip(cheerEl, guideNavian, "\u305D\u3053\u306F \u304A\u306A\u3058\u307F\u305F\u3044\u3002\u3069\u3053\u304C\u3061\u304C\u3046\u304B\u306A\uFF1F");
            fbEl.textContent = "\u305D\u3053\u306F \u304A\u306A\u3058\u3060\u3088\u3002\u307B\u304B\u306E\u5834\u6240\u306F\u3069\u3046\u304B\u306A\uFF1F";
            fbEl.style.color = "#c24545";
          }
        });
        rightEl.appendChild(btn);
      });
    }
    startRound();
    return {
      destroy() {
        destroyed = true;
        timers.forEach((id) => clearTimeout(id));
      }
    };
  }

  // src/games/sound-high-low.ts
  function startSoundHighLow(container, level, practice, cb) {
    let destroyed = false;
    const timers = [];
    const configs = [
      { rounds: 6, mode: "hl2" },
      { rounds: 6, mode: "hls2" },
      { rounds: 6, mode: "contour3" },
      { rounds: 7, mode: "contour4" },
      { rounds: 6, mode: "melodyMatch" }
    ];
    const cfg = practice ? { rounds: 3, mode: "hl2" } : configs[Math.min(4, Math.max(0, level - 1))];
    const seaNavians = getNaviansForMiniGame("oto");
    let round = 0;
    let score = 0;
    const maxScore = cfg.rounds * 25;
    const schedule = (fn, ms) => {
      const id = window.setTimeout(() => {
        if (!destroyed) fn();
      }, ms);
      timers.push(id);
    };
    function generateQuestion() {
      if (cfg.mode === "hl2" || cfg.mode === "hls2") {
        const kinds = cfg.mode === "hl2" ? ["up", "down"] : ["up", "down", "same"];
        const ans = kinds[Math.floor(Math.random() * kinds.length)];
        let n1 = 3 + Math.floor(Math.random() * 4);
        let n2 = n1;
        if (ans === "up") {
          n1 = 1 + Math.floor(Math.random() * 4);
          n2 = Math.min(9, n1 + 2 + Math.floor(Math.random() * 3));
        } else if (ans === "down") {
          n1 = 5 + Math.floor(Math.random() * 4);
          n2 = Math.max(0, n1 - 2 - Math.floor(Math.random() * 3));
        }
        const options = [
          { id: "up", label: "\u3042\u3068\u306E\u97F3\u304C \u305F\u304B\u3044\uFF01", icon: "\u2B06\uFE0F" },
          { id: "down", label: "\u3042\u3068\u306E\u97F3\u304C \u3072\u304F\u3044\uFF01", icon: "\u2B07\uFE0F" }
        ];
        if (cfg.mode === "hls2") {
          options.push({ id: "same", label: "\u304A\u306A\u3058\u9AD8\u3055\uFF01", icon: "\u27A1\uFE0F" });
        }
        return {
          prompt: "2\u3064\u306E\u97F3\u3092\u8074\u3044\u3066\u3001\u3042\u3068\u306E\u97F3\u306F\u3069\u3063\u3061\u304B\u306A\uFF1F",
          notes: [n1, n2],
          answerId: ans,
          options
        };
      }
      if (cfg.mode === "contour3" || cfg.mode === "contour4") {
        const patterns = [
          { id: "up", label: "\u3069\u3093\u3069\u3093 \u3042\u304C\u308B", icon: "\u{1F4C8}", notes: [1, 4, 7] },
          { id: "down", label: "\u3069\u3093\u3069\u3093 \u3055\u304C\u308B", icon: "\u{1F4C9}", notes: [7, 4, 1] },
          { id: "mountain", label: "\u3084\u307E\u578B\uFF08\u3042\u304C\u3063\u3066\u3055\u304C\u308B\uFF09", icon: "\u26F0\uFE0F", notes: [2, 7, 2] }
        ];
        if (cfg.mode === "contour4") {
          patterns.push({ id: "valley", label: "\u305F\u306B\u578B\uFF08\u3055\u304C\u3063\u3066\u3042\u304C\u308B\uFF09", icon: "\u{1F30A}", notes: [7, 2, 7] });
        }
        const pick4 = patterns[Math.floor(Math.random() * patterns.length)];
        const shift = Math.floor(Math.random() * 2);
        const shiftedNotes = pick4.notes.map((n) => Math.min(9, n + shift));
        return {
          prompt: "3\u3064\u306E\u97F3\u306E\u3046\u3054\u304D\u306F \u3069\u308C\u304B\u306A\uFF1F",
          notes: shiftedNotes,
          answerId: pick4.id,
          options: patterns.map((p) => ({ id: p.id, label: p.label, icon: p.icon }))
        };
      }
      const motifs = [
        [1, 3, 5],
        [5, 3, 1],
        [2, 5, 3],
        [4, 2, 6],
        [1, 5, 2],
        [6, 4, 7]
      ];
      const shuffled = [...motifs].sort(() => Math.random() - 0.5).slice(0, 3);
      const ansIdx = Math.floor(Math.random() * 3);
      const labels = ["\u30E1\u30ED\u30C7\u30A3 A", "\u30E1\u30ED\u30C7\u30A3 B", "\u30E1\u30ED\u30C7\u30A3 C"];
      return {
        prompt: "\u304A\u3066\u307B\u3093\u3068 \u304A\u306A\u3058\u30E1\u30ED\u30C7\u30A3\u306F \u3069\u308C\uFF1F\uFF08\u30BF\u30C3\u30D7\u3067\u8074\u304D\u304F\u3089\u3079\u3067\u304D\u308B\u3088\uFF01\uFF09",
        notes: shuffled[ansIdx],
        answerId: String(ansIdx),
        options: shuffled.map((m, i) => ({
          id: String(i),
          label: labels[i],
          icon: "\u{1F3B5}",
          notes: m
        }))
      };
    }
    function startRound() {
      cb.onStatus(`\u3060\u3044 ${round + 1} \u3082\u3093 / ${cfg.rounds}`);
      const q = generateQuestion();
      let locked = false;
      let wrongOnce = false;
      let playing = false;
      const singer = seaNavians[round % seaNavians.length] ?? seaNavians[0];
      container.innerHTML = `
      <div class="mg-prompt-banner">${singer.emoji} ${q.prompt}</div>
      <div class="shl-stage">
        <div class="shl-singer" id="shl-singer">
          <div style="display:flex;align-items:center;gap:6px;">
            <img src="${singer.uiIcon}" alt="${singer.name}" style="width:68px;height:68px;object-fit:contain;">
            <span style="font-size:32px;" aria-hidden="true">${singer.emoji}</span>
          </div>
          <div class="shl-dots" id="shl-dots">
            ${q.notes.map((_, i) => `<span class="shl-dot" data-dot="${i}">${singer.emoji}\u266A</span>`).join("")}
          </div>
          <button type="button" class="btn btn-sky btn-sm" id="shl-replay">\u{1F50A} \u3082\u3046\u3044\u3061\u3069\u8074\u304F</button>
        </div>
        <div class="shl-options" id="shl-options"></div>
      </div>
      <div class="mg-feedback" id="shl-fb">${singer.name}\u306E\u3046\u305F\u306B \u8033\u3092\u3059\u307E\u305B\u3066\u8074\u3044\u3066\u306D\u266A</div>
    `;
      const dots = Array.from(container.querySelectorAll(".shl-dot"));
      const optionsEl = container.querySelector("#shl-options");
      const fbEl = container.querySelector("#shl-fb");
      function playNotes(seq, highlightDots = true) {
        if (playing || destroyed) return;
        playing = true;
        seq.forEach((step, idx) => {
          schedule(() => {
            audio.playPitchNote(step, 0.36);
            if (highlightDots && dots[idx]) {
              dots[idx].classList.add("active");
              schedule(() => dots[idx]?.classList.remove("active"), 360);
            }
          }, 120 + idx * 480);
        });
        schedule(() => {
          playing = false;
        }, 220 + seq.length * 480);
      }
      container.querySelector("#shl-replay")?.addEventListener("click", () => {
        playNotes(q.notes, true);
      });
      q.options.forEach((opt) => {
        const wrap = document.createElement("div");
        wrap.className = "shl-opt-wrap";
        if (opt.notes) {
          const previewBtn = document.createElement("button");
          previewBtn.type = "button";
          previewBtn.className = "btn btn-cream btn-sm";
          previewBtn.textContent = "\u{1F50A} \u8074\u304F";
          previewBtn.addEventListener("click", () => playNotes(opt.notes, false));
          wrap.appendChild(previewBtn);
        }
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "shl-opt-btn";
        btn.innerHTML = `<span style="font-size:24px;">${opt.icon}</span><span>${opt.label}</span>`;
        btn.addEventListener("click", () => {
          if (destroyed || locked) return;
          if (opt.id === q.answerId) {
            locked = true;
            btn.classList.add("ok");
            score += wrongOnce ? 15 : 25;
            audio.playCorrect();
            spawnTapSparkle(btn, `\u5927\u305B\u3044\u304B\u3044\uFF01\u{1F3B6}`, "note");
            fbEl.textContent = `${singer.name}\u3082\u5927\u3088\u308D\u3053\u3073\uFF01\u3059\u3054\u3044\u8033\u3060\u306D\uFF01\u{1F3B6}`;
            fbEl.style.color = "#2a8551";
            round++;
            if (round >= cfg.rounds) {
              schedule(() => cb.onComplete(score, maxScore), 780);
            } else {
              schedule(() => startRound(), 950);
            }
          } else {
            wrongOnce = true;
            audio.playWrong();
            spawnTapSparkle(btn, "\u3082\u3046\u3044\u3061\u3069\u266A", "miss");
            btn.classList.remove("wrong");
            void btn.offsetWidth;
            btn.classList.add("wrong");
            fbEl.textContent = "\u304A\u3057\u3044\uFF01\u3082\u3046\u3044\u3061\u3069\u8074\u304F\u3068 \u3069\u3046\u3061\u304C\u3046\u304B\u306A\uFF1F";
            fbEl.style.color = "#c24545";
          }
        });
        wrap.appendChild(btn);
        optionsEl.appendChild(wrap);
      });
      schedule(() => playNotes(q.notes, true), 420);
    }
    startRound();
    return {
      destroy() {
        destroyed = true;
        timers.forEach((id) => clearTimeout(id));
      }
    };
  }

  // src/ui/minigame-encyclopedia.ts
  var LAND_ICONS = {
    mitsukeru: "\u{1F332}",
    oboeru: "\u{1F3DB}\uFE0F",
    hirameki: "\u2699\uFE0F",
    ugokasu: "\u{1F3DD}\uFE0F",
    kirikae: "\u{1F3AA}",
    oto: "\u{1F41A}"
  };
  function computeGameStars(rec) {
    if (!rec) return 0;
    if (typeof rec.bestStars === "number" && rec.bestStars > 0) {
      return Math.min(3, Math.max(0, rec.bestStars));
    }
    if (rec.bestLevel >= 4) return 3;
    if (rec.bestLevel >= 2) return 2;
    if (rec.bestLevel >= 1 || rec.bestScore > 0) return 1;
    return 0;
  }
  function getClearedLevelsSet(rec) {
    const set = /* @__PURE__ */ new Set();
    if (!rec) return set;
    if (Array.isArray(rec.clearedLevels)) {
      for (const lv of rec.clearedLevels) {
        if (lv >= 1 && lv <= 5) set.add(lv);
      }
    }
    if (rec.bestLevel >= 1 && set.size === 0) {
      for (let lv = 1; lv <= Math.min(5, rec.bestLevel); lv++) {
        set.add(lv);
      }
    }
    return set;
  }
  function renderStarsHtml(stars) {
    return [1, 2, 3].map(
      (idx) => idx <= stars ? '<span class="mge-star is-earned" aria-hidden="true">\u2B50</span>' : '<span class="mge-star is-empty" aria-hidden="true">\u2606</span>'
    ).join("");
  }
  function renderGameBadgesHtml(rec, stars = 0) {
    if (!rec || rec.playCount === 0) {
      return '<span class="mge-mini-badge is-muted">\u{1F331} \u307E\u3060\u904A\u3093\u3067\u3044\u306A\u3044\u3088</span>';
    }
    const chips = [];
    if (rec.bestLevel >= 5) {
      chips.push('<span class="mge-mini-badge is-crown">\u{1F451} Lv.5 \u5236\u8987</span>');
    } else if (rec.bestLevel >= 1) {
      chips.push(`<span class="mge-mini-badge is-clear">\u2705 \u30AF\u30EA\u30A2\u6E08\u307F</span>`);
    } else {
      chips.push('<span class="mge-mini-badge is-practice">\u{1F331} \u308C\u3093\u3057\u3085\u3046\u6E08\u307F</span>');
    }
    if (stars >= 3) {
      chips.push('<span class="mge-mini-badge is-star">\u{1F31F} \u30B9\u30BF\u30FC3</span>');
    }
    if (rec.playCount >= 5) {
      chips.push('<span class="mge-mini-badge is-fan">\u{1F525} \u3084\u308A\u3053\u307F</span>');
    }
    return chips.join("");
  }
  function renderGameDetail(game, save) {
    const land = getLand(game.landId);
    const landIcon = LAND_ICONS[game.landId];
    const rec = save.records[game.id];
    const stars = computeGameStars(rec);
    const clearedSet = getClearedLevelsSet(rec);
    const guide = getNavicharById(save.selectedNavicharId);
    const matLand = LANDS.find((l) => l.materialId === game.materialId);
    const matIcon = matLand?.materialIcon ?? "\u2728";
    const matName = matLand?.materialName ?? "\u7D20\u6750";
    const suggestedLv = rec && rec.bestLevel > 0 ? Math.min(5, rec.bestLevel) : 1;
    const levelsHtml = [1, 2, 3, 4, 5].map((lv) => {
      const isCleared = clearedSet.has(lv);
      return `
        <div class="mge-detail-lv-row${isCleared ? " is-cleared" : ""}">
          <div class="mge-detail-lv-badge">Lv.${lv}</div>
          <div class="mge-detail-lv-desc">${game.difficultyDescs[lv - 1]}</div>
          <div class="mge-detail-lv-state">
            ${isCleared ? '<span class="mge-lv-cleared-pill">\u2705 \u30AF\u30EA\u30A2</span>' : '<span class="mge-lv-todo-pill">\u672A\u6311\u6226</span>'}
          </div>
        </div>
      `;
    }).join("");
    return `
    <div class="mge-detail-view">
      <div class="mge-detail-nav">
        <button type="button" class="btn btn-cream btn-sm" id="btn-mge-detail-back">\u2190 \u30DF\u30CB\u30B2\u30FC\u30E0\u4E00\u89A7\u3078\u3082\u3069\u308B</button>
        <div class="mge-detail-tags">
          <span class="mge-land-pill" style="background:${land.color};">${landIcon} ${land.name}</span>
          <span class="mge-domain-pill">${game.domain}</span>
          ${game.selectionNo ? `<span class="sel-badge">No.${game.selectionNo}</span>` : ""}
          <button type="button" class="btn btn-emerald btn-sm" id="btn-mge-detail-top-play" data-game-id="${game.id}">\u25B6 \u3053\u306E\u30B2\u30FC\u30E0\u3067\u3042\u305D\u3076</button>
        </div>
      </div>

      <div class="mge-detail-hero">
        <div class="mge-detail-title-row">
          <h3>\u{1F3AE} ${game.name}</h3>
          <div class="mge-stars-wrap" aria-label="\u7372\u5F97\u30B9\u30BF\u30FC ${stars} / 3">${renderStarsHtml(stars)}</div>
        </div>
        <p class="mge-detail-sub">${game.description}</p>
        <div class="mge-card-badges-row">${renderGameBadgesHtml(rec, stars)}</div>
      </div>

      <div class="mge-detail-stats-grid">
        <div class="mge-detail-stat">
          <span class="mge-stat-label">\u30D7\u30EC\u30A4\u56DE\u6570</span>
          <span class="mge-stat-value">${rec?.playCount ?? 0} \u56DE</span>
        </div>
        <div class="mge-detail-stat">
          <span class="mge-stat-label">\u30CF\u30A4\u30B9\u30B3\u30A2</span>
          <span class="mge-stat-value">${rec && rec.bestScore > 0 ? `${rec.bestScore} \u70B9` : "\u2014"}</span>
        </div>
        <div class="mge-detail-stat">
          <span class="mge-stat-label">\u6700\u9AD8\u30AF\u30EA\u30A2\u96E3\u6613\u5EA6</span>
          <span class="mge-stat-value">${rec && rec.bestLevel > 0 ? `Lv.${rec.bestLevel} / 5` : "\u672A\u30AF\u30EA\u30A2"}</span>
        </div>
        <div class="mge-detail-stat">
          <span class="mge-stat-label">\u3055\u3044\u3054\u306B\u904A\u3093\u3060\u65E5</span>
          <span class="mge-stat-value">${rec?.lastPlayedDate || "\u307E\u3060"}</span>
        </div>
      </div>

      <div class="mge-detail-guide">
        <img src="${guide.uiIcon}" alt="${guide.name}" class="mge-detail-guide-img">
        <div>
          <div class="mge-detail-guide-title">${guide.name}\u304B\u3089\u306E\u3042\u305D\u3073\u65B9\u30E1\u30E2</div>
          <div class="mge-detail-guide-text">${game.howToPlay}</div>
          <div class="mge-detail-reward-line">\u3082\u3089\u3048\u308B\u7D20\u6750\uFF1A${matIcon} ${matName}\u30FB\u2B50\u30D1\u30FC\u30AFP\u30FB\u{1FA99}\u30CA\u30D3\u30B3\u30A4\u30F3</div>
        </div>
      </div>

      <div class="mge-detail-levels">
        <div class="mge-detail-sec-title">\u{1F31F} \u96E3\u6613\u5EA6\u3054\u3068\u306E\u30C1\u30E3\u30EC\u30F3\u30B8\uFF08Lv.1\u301C5\uFF09</div>
        <div class="mge-detail-lv-list">${levelsHtml}</div>
      </div>

      <div class="mge-detail-adult-note">
        <strong>\u{1F4D8} \u304A\u3068\u306A\u306E\u65B9\u5411\u3051\u30E1\u30E2\uFF1A</strong>${game.adultNote}
      </div>

      <div class="mge-detail-actions">
        <button type="button" class="btn btn-sky" id="btn-mge-detail-select" data-game-id="${game.id}">
          \u{1F39A}\uFE0F \u96E3\u6613\u5EA6\u3092\u3048\u3089\u3093\u3067\u904A\u3076
        </button>
        <button type="button" class="btn btn-emerald" id="btn-mge-detail-quick" data-game-id="${game.id}" data-lv="${suggestedLv}">
          \u25B6 Lv.${suggestedLv}\u3067\u3059\u3050\u904A\u3076\uFF01
        </button>
      </div>
    </div>
  `;
  }
  function renderGamesTab(save, state) {
    const parkLands = LANDS.filter((l) => l.id !== "plaza");
    const landFilterPills = parkLands.map((land) => {
      const landGames = GAMES.filter((g) => g.landId === land.id);
      const clearedInLand = landGames.filter((g) => {
        const r = save.records[g.id];
        return r && (r.bestLevel > 0 || r.playCount > 0);
      }).length;
      const isActive = state.landFilter === land.id;
      const style = isActive ? `background:${land.color};border-color:${land.color};color:#fff;` : `border-color:${land.color}55;`;
      return `
        <button type="button" class="mge-filter-pill${isActive ? " active" : ""}" data-land-filter="${land.id}" style="${style}">
          <span>${LAND_ICONS[land.id]} ${land.name}</span>
          <span class="mge-filter-count">${clearedInLand}/${landGames.length}</span>
        </button>
      `;
    }).join("");
    const filteredGames = state.landFilter === "all" ? GAMES : GAMES.filter((g) => g.landId === state.landFilter);
    const cardsHtml = filteredGames.map((g) => {
      const land = getLand(g.landId);
      const landIcon = LAND_ICONS[g.landId];
      const rec = save.records[g.id];
      const hasPlayed = Boolean(rec && rec.playCount > 0);
      const isCleared = Boolean(rec && rec.bestLevel > 0);
      const stars = computeGameStars(rec);
      const clearedSet = getClearedLevelsSet(rec);
      const levelPipsHtml = [1, 2, 3, 4, 5].map((lv) => {
        const done = clearedSet.has(lv);
        return `<span class="mge-lv-pip${done ? " is-done" : ""}" title="Lv.${lv}${done ? " \u30AF\u30EA\u30A2\u6E08\u307F" : ""}">Lv.${lv}</span>`;
      }).join("");
      return `
        <article class="mge-game-card${hasPlayed ? " is-played" : " is-unplayed"}" data-mg-detail="${g.id}" tabindex="0" role="button" aria-label="${g.name}\u306E\u8A73\u7D30\u3092\u898B\u308B">
          <div class="mge-card-tags">
            <span class="mge-land-pill" style="background:${land.color};">${landIcon} ${land.name}</span>
            <span class="mge-domain-pill">${g.domain}</span>
            ${g.selectionNo ? `<span class="sel-badge">No.${g.selectionNo}</span>` : ""}
          </div>

          <div class="mge-card-title-row">
            <div class="mge-card-name">\u{1F3AE} ${g.name}</div>
            <div class="mge-stars-wrap" title="\u7372\u5F97\u30B9\u30BF\u30FC ${stars}/3">${renderStarsHtml(stars)}</div>
          </div>

          <div class="mge-card-desc">${g.description}</div>

          <div class="mge-card-metrics">
            <div class="mge-metric">
              <span class="mge-metric-label">\u30D7\u30EC\u30A4\u56DE\u6570</span>
              <span class="mge-metric-val">${rec?.playCount ?? 0} \u56DE</span>
            </div>
            <div class="mge-metric">
              <span class="mge-metric-label">\u30CF\u30A4\u30B9\u30B3\u30A2</span>
              <span class="mge-metric-val">${rec && rec.bestScore > 0 ? `${rec.bestScore} \u70B9` : "\u2014"}</span>
            </div>
            <div class="mge-metric">
              <span class="mge-metric-label">\u30AF\u30EA\u30A2\u96E3\u6613\u5EA6</span>
              <span class="mge-metric-val">${isCleared ? `Lv.${rec.bestLevel}` : "\u672A\u30AF\u30EA\u30A2"}</span>
            </div>
          </div>

          <div class="mge-lv-pips-row">${levelPipsHtml}</div>

          <div class="mge-card-footer">
            <div class="mge-card-badges-row">${renderGameBadgesHtml(rec, stars)}</div>
            <button type="button" class="btn btn-emerald btn-sm mge-play-btn" data-mg-play="${g.id}">\u25B6 \u3042\u305D\u3076</button>
          </div>
        </article>
      `;
    }).join("");
    return `
    <div class="mge-filter-bar" role="group" aria-label="\u30E9\u30F3\u30C9\u3067\u7D5E\u308A\u8FBC\u307F">
      <button type="button" class="mge-filter-pill${state.landFilter === "all" ? " active is-all" : ""}" data-land-filter="all">
        <span>\u{1F308} \u3059\u3079\u3066</span>
        <span class="mge-filter-count">${GAMES.length}</span>
      </button>
      ${landFilterPills}
    </div>
    <div class="mge-games-grid">
      ${cardsHtml}
    </div>
  `;
  }
  function renderBadgesTab(save, state) {
    const unlockedCount = BADGES.filter((b) => save.badges.includes(b.id)).length;
    const lockedCount = BADGES.length - unlockedCount;
    const pct = Math.round(unlockedCount / BADGES.length * 100);
    const visibleBadges = BADGES.filter((b) => {
      const got = save.badges.includes(b.id);
      if (state.badgeFilter === "unlocked") return got;
      if (state.badgeFilter === "locked") return !got;
      return true;
    });
    const badgeCardsHtml = visibleBadges.map((b) => {
      const got = save.badges.includes(b.id);
      const unlockDate = save.badgeDates?.[b.id];
      return `
        <div class="mge-badge-card${got ? " is-unlocked" : " is-locked"}">
          <div class="mge-badge-top">
            <div class="mge-badge-icon">${got ? b.icon : "\u{1F512}"}</div>
            <span class="mge-badge-status ${got ? "is-unlocked" : "is-locked"}">
              ${got ? "\u2728 \u7372\u5F97\u6E08\u307F" : "\u672A\u7372\u5F97"}
            </span>
          </div>
          <div class="mge-badge-name">${b.name}</div>
          ${got ? `
                <div class="mge-badge-cond">${b.description}</div>
                <div class="mge-badge-date">\u{1F5D3}\uFE0F \u7372\u5F97\u65E5\uFF1A${unlockDate || "\u3053\u308C\u307E\u3067\u306B\u3042\u3064\u3081\u305F\u3088"}</div>
              ` : `
                <div class="mge-badge-hint">\u{1F4A1} \u30D2\u30F3\u30C8\uFF1A${b.hint}</div>
              `}
        </div>
      `;
    }).join("");
    return `
    <div class="mge-badges-banner">
      <div class="mge-badges-banner-top">
        <span>\u{1F3C5} \u96C6\u3081\u305F\u30D0\u30C3\u30B8\uFF1A<strong>${unlockedCount} / ${BADGES.length} \u500B</strong>\uFF08${pct}%\uFF09</span>
        <div class="mge-badge-filters">
          <button type="button" class="mge-filter-pill${state.badgeFilter === "all" ? " active is-all" : ""}" data-badge-filter="all">\u3059\u3079\u3066 (${BADGES.length})</button>
          <button type="button" class="mge-filter-pill${state.badgeFilter === "unlocked" ? " active is-all" : ""}" data-badge-filter="unlocked">\u2728 \u7372\u5F97\u6E08\u307F (${unlockedCount})</button>
          <button type="button" class="mge-filter-pill${state.badgeFilter === "locked" ? " active is-all" : ""}" data-badge-filter="locked">\u{1F512} \u672A\u7372\u5F97 (${lockedCount})</button>
        </div>
      </div>
      <div class="mge-progress-track">
        <div class="mge-progress-fill" style="width:${pct}%;"></div>
      </div>
    </div>
    <div class="mge-badges-grid">
      ${badgeCardsHtml || '<div class="mge-empty-msg">\u3053\u306E\u6761\u4EF6\u306E\u30D0\u30C3\u30B8\u306F\u307E\u3060\u3042\u308A\u307E\u305B\u3093\u3002</div>'}
    </div>
  `;
  }
  function renderMiniGameEncyclopediaModal(root, save, state, callbacks) {
    const clearedGamesCount = GAMES.filter((g) => {
      const r = save.records[g.id];
      return r && r.bestLevel > 0;
    }).length;
    const playedGamesCount = GAMES.filter((g) => {
      const r = save.records[g.id];
      return r && r.playCount > 0;
    }).length;
    const recordPlaysSum = Object.values(save.records).reduce((sum, r) => sum + (r.playCount || 0), 0);
    const totalPlays = Math.max(save.totalPlays || 0, recordPlaysSum);
    const totalStars = GAMES.reduce((sum, g) => sum + computeGameStars(save.records[g.id]), 0);
    const earnedBadgesCount = save.badges.length;
    const badgePercent = Math.round(earnedBadgesCount / BADGES.length * 100);
    const detailGame = state.detailGameId ? getGameById(state.detailGameId) : void 0;
    let bodyContent = "";
    if (detailGame) {
      bodyContent = renderGameDetail(detailGame, save);
    } else if (state.tab === "badges") {
      bodyContent = renderBadgesTab(save, state);
    } else {
      bodyContent = renderGamesTab(save, state);
    }
    const clearedSubText = playedGamesCount > clearedGamesCount ? `\u308C\u3093\u3057\u3085\u3046\u542B\u3080 ${playedGamesCount}\u7A2E\u985E\u30D7\u30EC\u30A4` : clearedGamesCount >= GAMES.length ? "\u5168\u30B2\u30FC\u30E0\u30AF\u30EA\u30A2\u304A\u3081\u3067\u3068\u3046\uFF01\u{1F389}" : `\u30B3\u30F3\u30D7\u30EA\u30FC\u30C8\u307E\u3067\u3042\u3068 ${GAMES.length - clearedGamesCount}\u7A2E\u985E`;
    root.innerHTML = `
    <div class="modal-backdrop">
      <div class="panel modal-panel mge-modal-panel">
        <div class="modal-header mge-header">
          <div>
            <h2>\u{1F4DA} \u30DF\u30CB\u30B2\u30FC\u30E0\u56F3\u9451</h2>
            <div class="mge-header-sub">\u3053\u308C\u307E\u3067\u306B\u904A\u3093\u3060\u30DF\u30CB\u30B2\u30FC\u30E0\u306E\u30CF\u30A4\u30B9\u30B3\u30A2\u30FB\u30D7\u30EC\u30A4\u56DE\u6570\u30FB\u30D0\u30C3\u30B8\u306E\u8A18\u9332\u3060\u3088\uFF01</div>
          </div>
          <div class="mge-header-actions">
            <button type="button" class="btn btn-gold btn-sm" id="btn-mge-to-navian">\u{1F43E} \u30CA\u30D3\u30A2\u30F3\u56F3\u9451\u3078</button>
            <button type="button" class="btn btn-cream btn-sm" id="btn-close-mg-encyc">\u2715 \u3068\u3058\u308B</button>
          </div>
        </div>

        <div class="modal-body mge-body">
          <div class="mge-summary-grid" aria-label="\u5168\u4F53\u306E\u304D\u308D\u304F">
            <div class="mge-summary-card is-games">
              <div class="mge-summary-icon">\u{1F3AE}</div>
              <div>
                <div class="mge-summary-label">\u30AF\u30EA\u30A2\u3057\u305F\u30B2\u30FC\u30E0</div>
                <div class="mge-summary-val">${clearedGamesCount} <span class="mge-summary-unit">/ ${GAMES.length} \u7A2E\u985E</span></div>
                <div class="mge-summary-sub">${clearedSubText}</div>
              </div>
            </div>
            <div class="mge-summary-card is-plays">
              <div class="mge-summary-icon">\u{1F579}\uFE0F</div>
              <div>
                <div class="mge-summary-label">\u305D\u3046\u30D7\u30EC\u30A4\u56DE\u6570</div>
                <div class="mge-summary-val">${totalPlays} <span class="mge-summary-unit">\u56DE</span></div>
                <div class="mge-summary-sub">\u2B50 \u30B9\u30BF\u30FC\u5408\u8A08 ${totalStars} / ${GAMES.length * 3}</div>
              </div>
            </div>
            <div class="mge-summary-card is-badges">
              <div class="mge-summary-icon">\u{1F3C5}</div>
              <div>
                <div class="mge-summary-label">\u96C6\u3081\u305F\u30D0\u30C3\u30B8</div>
                <div class="mge-summary-val">${earnedBadgesCount} <span class="mge-summary-unit">/ ${BADGES.length} \u500B</span></div>
                <div class="mge-summary-sub">\u30D0\u30C3\u30B8\u9054\u6210\u7387 ${badgePercent}%</div>
              </div>
            </div>
          </div>

          <div class="tabs-bar mge-tabs-bar">
            <button type="button" class="tab-btn${state.tab === "games" && !detailGame ? " active" : ""}" data-mge-tab="games">
              \u{1F3AE} \u30DF\u30CB\u30B2\u30FC\u30E0\u4E00\u89A7 (${GAMES.length})
            </button>
            <button type="button" class="tab-btn${state.tab === "badges" && !detailGame ? " active" : ""}" data-mge-tab="badges">
              \u{1F3C5} \u96C6\u3081\u305F\u30D0\u30C3\u30B8 (${earnedBadgesCount}/${BADGES.length})
            </button>
          </div>

          ${bodyContent}
        </div>
      </div>
    </div>
  `;
    root.querySelector("#btn-close-mg-encyc")?.addEventListener("click", () => {
      audio.playPop();
      state.detailGameId = null;
      callbacks.onClose();
    });
    root.querySelector("#btn-mge-to-navian")?.addEventListener("click", () => {
      audio.playPop();
      state.detailGameId = null;
      callbacks.onOpenNavianEncyclopedia();
    });
    root.querySelectorAll("[data-mge-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        audio.playPop();
        state.tab = btn.getAttribute("data-mge-tab");
        state.detailGameId = null;
        callbacks.onChangeState();
      });
    });
    root.querySelectorAll("[data-land-filter]").forEach((btn) => {
      btn.addEventListener("click", () => {
        audio.playPop();
        state.landFilter = btn.getAttribute("data-land-filter");
        callbacks.onChangeState();
      });
    });
    root.querySelectorAll("[data-badge-filter]").forEach((btn) => {
      btn.addEventListener("click", () => {
        audio.playPop();
        state.badgeFilter = btn.getAttribute("data-badge-filter");
        callbacks.onChangeState();
      });
    });
    root.querySelectorAll("[data-mg-play]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        audio.playPop();
        const gid = btn.getAttribute("data-mg-play");
        state.detailGameId = null;
        callbacks.onOpenGameSelect(gid);
      });
    });
    root.querySelectorAll("[data-mg-detail]").forEach((card) => {
      const openDetail = () => {
        audio.playPop();
        state.detailGameId = card.getAttribute("data-mg-detail");
        callbacks.onChangeState();
      };
      card.addEventListener("click", openDetail);
      card.addEventListener("keydown", (e) => {
        const ke = e;
        if (ke.key === "Enter" || ke.key === " ") {
          ke.preventDefault();
          openDetail();
        }
      });
    });
    root.querySelector("#btn-mge-detail-back")?.addEventListener("click", () => {
      audio.playPop();
      state.detailGameId = null;
      callbacks.onChangeState();
    });
    root.querySelector("#btn-mge-detail-select")?.addEventListener("click", (e) => {
      audio.playPop();
      const gid = e.currentTarget.getAttribute("data-game-id");
      state.detailGameId = null;
      callbacks.onOpenGameSelect(gid);
    });
    root.querySelector("#btn-mge-detail-top-play")?.addEventListener("click", (e) => {
      audio.playPop();
      const gid = e.currentTarget.getAttribute("data-game-id");
      state.detailGameId = null;
      callbacks.onOpenGameSelect(gid);
    });
    root.querySelector("#btn-mge-detail-quick")?.addEventListener("click", (e) => {
      audio.unlock();
      audio.playPop();
      const el = e.currentTarget;
      const gid = el.getAttribute("data-game-id");
      const lv = Number(el.getAttribute("data-lv")) || 1;
      state.detailGameId = null;
      callbacks.onQuickStartGame(gid, lv);
    });
  }

  // src/ui/ui-controller.ts
  var GAME_FACTORIES = {
    "navian-hunter": startNavianHunter,
    "kakure-navian": startKakureNavian,
    "navian-line-chase": startNavianLineChase,
    "navian-change": startNavianChange,
    "hikari-navian": startHikariNavian,
    "navian-otsukai": startNavianOtsukai,
    "navian-hashi": startNavianHashi,
    "navian-rescue": startNavianRescue,
    "navian-mirror": startNavianMirror,
    "navian-block-build": startNavianBlockBuild,
    "navian-stop": startNavianStop,
    "navian-rule-change": startNavianRuleChange,
    "navian-shuffle-carnival": startNavianShuffleCarnival,
    "rhythm-shells": startRhythmShells,
    "rhythm-pon": startRhythmPon,
    "sound-high-low": startSoundHighLow,
    "spot-difference": startSpotDifference,
    "next-pattern": startNextPattern
  };
  var UIController = class {
    root;
    saveManager;
    parkScene;
    screen = "title";
    selectedLand = null;
    selectedGameId = null;
    selectedLevel = 1;
    practiceMode = false;
    showAdultNote = false;
    lastResult = null;
    lastMaxCombo = 0;
    activeMiniGame = null;
    cleanupJuiceFns = [];
    encyclopediaTab = "navians";
    mgEncycState = {
      tab: "games",
      landFilter: "all",
      badgeFilter: "all",
      detailGameId: null
    };
    guideMsgIdx = 0;
    bossChallengeId = null;
    encycStageFilter = "all";
    toastTimer = null;
    onStateChange;
    constructor(root, saveManager, parkScene, onStateChange) {
      this.root = root;
      this.saveManager = saveManager;
      this.parkScene = parkScene;
      this.onStateChange = onStateChange;
      this.saveManager.onChange(() => {
        this.parkScene.syncFromSave(this.saveManager.getData());
        if (this.screen !== "game-play") {
          this.render();
        }
        this.onStateChange();
      });
    }
    getScreen() {
      return this.screen;
    }
    getSelectedLand() {
      return this.selectedLand;
    }
    showToast(msg) {
      const prev = this.root.querySelector(".toast");
      if (prev) prev.remove();
      const el = document.createElement("div");
      el.className = "toast";
      el.textContent = msg;
      this.root.appendChild(el);
      if (this.toastTimer !== null) clearTimeout(this.toastTimer);
      this.toastTimer = window.setTimeout(() => {
        el.remove();
      }, 2600);
    }
    openScreen(screen) {
      this.cleanupMiniGame();
      this.bossChallengeId = null;
      this.screen = screen;
      if (screen === "minigame-encyclopedia") {
        this.mgEncycState.detailGameId = null;
      }
      if (screen === "park") {
        this.selectedLand = null;
        this.parkScene.setFestivalMode(false);
        this.parkScene.focusLand(null);
      } else if (screen !== "festival") {
        this.parkScene.setFestivalMode(false);
      }
      this.syncFestivalAudio();
      this.render();
      this.onStateChange();
    }
    openFestival() {
      this.cleanupMiniGame();
      audio.unlock();
      const save = this.saveManager.getData();
      if (save.parkTime !== "night") {
        this.saveManager.setParkTime("night");
      }
      this.selectedLand = null;
      this.screen = "festival";
      this.parkScene.setFestivalMode(true);
      this.syncFestivalAudio();
      audio.playFestivalStart();
      this.render();
      this.showToast("\u2728 \u30B9\u30BF\u30FC\u30E9\u30A4\u30C8\u30D5\u30A7\u30B9\u30C6\u30A3\u30D0\u30EB\u958B\u50AC\uFF01\u5674\u6C34\u307E\u308F\u308A\u306E\u30CA\u30D3\u30A2\u30F3\u3092\u30BF\u30C3\u30D7\u3057\u3066\u306D\u266A");
      this.onStateChange();
    }
    closeFestival(backToDay = false) {
      this.parkScene.setFestivalMode(false);
      if (backToDay) {
        this.saveManager.setParkTime("day");
      }
      this.openScreen("park");
    }
    syncFestivalAudio() {
      const save = this.saveManager.getData();
      const shouldPlayFestival = (save.parkTime === "night" || this.screen === "festival") && this.screen !== "game-play";
      audio.setFestivalMusic(shouldPlayFestival);
    }
    openLand(landId) {
      this.cleanupMiniGame();
      this.parkScene.setFestivalMode(false);
      if (landId === "plaza") {
        this.selectedLand = "plaza";
        this.screen = "land";
        this.parkScene.focusLand("plaza");
        this.syncFestivalAudio();
        this.render();
        this.onStateChange();
        return;
      }
      this.selectedLand = landId;
      this.screen = "land";
      this.parkScene.focusLand(landId);
      this.syncFestivalAudio();
      this.render();
      this.onStateChange();
    }
    openGameSelect(gameId) {
      this.cleanupMiniGame();
      this.bossChallengeId = null;
      this.selectedGameId = gameId;
      this.selectedLevel = 1;
      this.practiceMode = false;
      this.showAdultNote = false;
      this.screen = "game-select";
      this.syncFestivalAudio();
      this.render();
      this.onStateChange();
    }
    /** The designated challenge for a boss: a game from its land, Lv.3-5 by rotation. */
    bossChallengeFor(boss) {
      const bosses = getBossesByLand(boss.landId);
      const idx = Math.max(0, bosses.findIndex((b) => b.id === boss.id));
      const games = getGamesByLand(boss.landId);
      const game = games[idx % games.length];
      return { gameId: game.id, level: 3 + idx % 3 };
    }
    openBossSelect(bossId) {
      const boss = getNavianById(bossId);
      if (!boss) return;
      this.cleanupMiniGame();
      const ch = this.bossChallengeFor(boss);
      this.bossChallengeId = bossId;
      this.selectedGameId = ch.gameId;
      this.selectedLevel = ch.level;
      this.practiceMode = false;
      this.showAdultNote = false;
      this.screen = "game-select";
      this.syncFestivalAudio();
      this.render();
      this.onStateChange();
    }
    startMiniGame(gameId, level = this.selectedLevel, practice = this.practiceMode) {
      this.cleanupMiniGame();
      this.selectedGameId = gameId;
      this.selectedLevel = level;
      this.practiceMode = practice;
      this.screen = "game-play";
      this.syncFestivalAudio();
      this.render();
      this.onStateChange();
    }
    cleanupMiniGame() {
      audio.setMiniGameComboMode(false);
      while (this.cleanupJuiceFns.length > 0) {
        const fn = this.cleanupJuiceFns.pop();
        if (fn) fn();
      }
      if (this.activeMiniGame) {
        this.activeMiniGame.destroy();
        this.activeMiniGame = null;
      }
    }
    syncParkVisibility() {
      const isGameFullscreen = this.screen === "game-select" || this.screen === "game-play" || this.screen === "result";
      const phaserContainer = document.getElementById("phaser-container");
      if (phaserContainer) {
        phaserContainer.style.visibility = isGameFullscreen ? "hidden" : "visible";
        phaserContainer.style.pointerEvents = isGameFullscreen ? "none" : "auto";
        if (isGameFullscreen) {
          phaserContainer.setAttribute("aria-hidden", "true");
        } else {
          phaserContainer.removeAttribute("aria-hidden");
        }
      }
      const scenePlugin = this.parkScene.scene;
      if (scenePlugin) {
        if (isGameFullscreen) {
          if (scenePlugin.isActive()) {
            scenePlugin.pause();
          }
        } else {
          if (scenePlugin.isPaused()) {
            scenePlugin.resume();
          }
          this.parkScene.scale?.refresh();
        }
      }
    }
    getMaterialLabel(materialId) {
      const land = LANDS.find((l) => l.materialId === materialId);
      return {
        name: land?.materialName ?? "\u7D20\u6750",
        icon: land?.materialIcon ?? "\u2728"
      };
    }
    render() {
      this.syncParkVisibility();
      const save = this.saveManager.getData();
      if (this.screen === "title") {
        this.renderTitle();
        return;
      }
      if (this.screen === "park") {
        this.renderParkHud(save);
        return;
      }
      if (this.screen === "festival") {
        this.renderFestivalHud(save);
        return;
      }
      if (this.screen === "land") {
        this.renderLandDetail(save);
        return;
      }
      if (this.screen === "game-select") {
        this.renderGameSelect(save);
        return;
      }
      if (this.screen === "game-play") {
        this.renderGamePlay();
        return;
      }
      if (this.screen === "result") {
        this.renderResult(save);
        return;
      }
      if (this.screen === "build") {
        this.renderBuildModal(save);
        return;
      }
      if (this.screen === "encyclopedia") {
        this.renderEncyclopediaModal(save);
        return;
      }
      if (this.screen === "minigame-encyclopedia") {
        renderMiniGameEncyclopediaModal(this.root, save, this.mgEncycState, {
          onClose: () => this.openScreen("park"),
          onOpenNavianEncyclopedia: () => {
            this.encyclopediaTab = "navians";
            this.openScreen("encyclopedia");
          },
          onOpenGameSelect: (gid) => this.openGameSelect(gid),
          onQuickStartGame: (gid, lv) => this.startMiniGame(gid, lv, false),
          onChangeState: () => this.render()
        });
        return;
      }
    }
    renderTitle() {
      this.root.innerHTML = `
      <div class="title-overlay">
        <div class="title-card">
          <div class="title-badge">\u2728 \u3075\u3057\u304E\u306A\u30D5\u30A1\u30F3\u30BF\u30B8\u30FC\u30FB\u30C6\u30FC\u30DE\u30D1\u30FC\u30AF \u2728</div>
          <h1 class="title-logo">\u30CA\u30D3\u30A2\u30F3\u30B2\u30FC\u30E0\u30D1\u30FC\u30AF</h1>
          <p class="title-sub">6\u3064\u306E\u30E9\u30F3\u30C9\u3092\u81EA\u7531\u306B\u3081\u3050\u3063\u3066\u3001\u30CA\u30D3\u30A2\u30F3\u3068\u904A\u307C\u3046\uFF01</p>
          <div class="title-cast">
            <img src="${getNavianById("purun-little-magic-slime")?.uiIcon ?? ""}" alt="\u3077\u308B\u3093\u30B9\u30E9\u30A4\u30E0">
            <img src="assets/ui/guide_riku.webp" alt="\u30EA\u30AF">
            <img src="assets/ui/guide_nami.webp" alt="\u30CA\u30DF">
            <img src="${getNavianById("happa-squirrel-leafy")?.uiIcon ?? ""}" alt="\u306F\u3063\u3071\u30EA\u30B9">
          </div>
          <button type="button" class="btn btn-emerald btn-lg" id="btn-enter-park" data-start="true" aria-label="\u30D1\u30FC\u30AF\u3078\u5165\u308B Start">
            \u{1F3A1} \u30D1\u30FC\u30AF\u3078\u5165\u308B\uFF01
          </button>
        </div>
      </div>
    `;
      this.root.querySelector("#btn-enter-park")?.addEventListener("click", () => {
        audio.unlock();
        audio.playFanfare();
        this.openScreen("park");
      });
    }
    renderTopBarHtml(save) {
      const timeLabel = {
        day: "\u2600\uFE0F \u663C",
        sunset: "\u{1F307} \u5915\u65B9",
        night: "\u{1F30C} \u591C\uFF08\u30D5\u30A7\u30B9\uFF09"
      };
      const nightBtnCls = save.parkTime === "night" ? " night-active-btn" : "";
      const festivalQuickBtn = save.parkTime === "night" && this.screen === "park" ? `<button type="button" class="btn btn-festival btn-sm" id="btn-open-festival">\u2728 \u30D5\u30A7\u30B9\u30C6\u30A3\u30D0\u30EB\u3092\u3072\u3089\u304F</button>` : "";
      return `
      <div class="hud-top">
        <div class="hud-currencies">
          <div class="pill">\u2B50 \u30D1\u30FC\u30AFP <span class="pill-val">${save.points}</span></div>
          <div class="pill" title="\u30DF\u30CB\u30B2\u30FC\u30E0\u3067\u3082\u3089\u3048\u308B\u304D\u3089\u3081\u304D\u30B3\u30A4\u30F3\u3060\u3088\uFF01">\u{1FA99} \u30CA\u30D3\u30B3\u30A4\u30F3 <span class="pill-val">${save.glowingAcorns}</span></div>
          <div class="pill">\u{1F43E} \u306A\u304B\u307E <span class="pill-val">${this.saveManager.getDiscoveredCount()}/${this.saveManager.getBaseNavianCount()}</span></div>
        </div>
        <div class="hud-actions">
          ${festivalQuickBtn}
          <button type="button" class="btn btn-violet btn-sm${nightBtnCls}" id="btn-time">${timeLabel[save.parkTime]}</button>
          <button type="button" class="btn btn-gold btn-sm" id="btn-build">\u{1F3D7}\uFE0F \u5EFA\u8A2D\u30FB\u767A\u5C55</button>
          <button type="button" class="btn btn-coral btn-sm" id="btn-minigame-encyc">\u{1F4DA} \u30DF\u30CB\u30B2\u30FC\u30E0\u56F3\u9451</button>
          <button type="button" class="btn btn-sky btn-sm" id="btn-encyc">\u{1F4D6} \u56F3\u9451\u30FB\u8A18\u9332</button>
          <button type="button" class="btn btn-cream btn-sm" id="btn-mute">${save.muted ? "\u{1F507} \u30DF\u30E5\u30FC\u30C8" : "\u{1F50A} \u97F3\u3042\u308A"}</button>
        </div>
      </div>
    `;
    }
    bindTopBarEvents() {
      this.root.querySelector("#btn-open-festival")?.addEventListener("click", () => {
        this.openFestival();
      });
      this.root.querySelector("#btn-time")?.addEventListener("click", () => {
        audio.unlock();
        const save = this.saveManager.getData();
        const order = ["day", "sunset", "night"];
        const next = order[(order.indexOf(save.parkTime) + 1) % order.length];
        this.saveManager.setParkTime(next);
        this.syncFestivalAudio();
        if (next === "night") {
          audio.playFestivalStart();
          this.showToast("\u{1F30C} \u661F\u3042\u304B\u308A\u306E\u591C\uFF01\u5674\u6C34\u307E\u308F\u308A\u3067\u30B9\u30BF\u30FC\u30E9\u30A4\u30C8\u30D5\u30A7\u30B9\u30C6\u30A3\u30D0\u30EB\u958B\u50AC\u4E2D\u2728");
        } else if (next === "sunset") {
          audio.playPop();
          this.showToast("\u{1F307} \u5915\u3050\u308C\u306E\u30D1\u30FC\u30AF\u3082\u304D\u308C\u3044\u3060\u3088\uFF01\u3082\u30461\u56DE\u30BF\u30C3\u30D7\u3067\u661F\u3042\u304B\u308A\u306E\u591C\u306B\u266A");
        } else {
          audio.playPop();
        }
      });
      this.root.querySelector("#btn-build")?.addEventListener("click", () => {
        audio.playPop();
        this.openScreen("build");
      });
      this.root.querySelector("#btn-minigame-encyc")?.addEventListener("click", () => {
        audio.playPop();
        this.openScreen("minigame-encyclopedia");
      });
      this.root.querySelector("#btn-encyc")?.addEventListener("click", () => {
        audio.playPop();
        this.openScreen("encyclopedia");
      });
      this.root.querySelector("#btn-mute")?.addEventListener("click", () => {
        audio.unlock();
        const next = !this.saveManager.getData().muted;
        audio.setMuted(next);
        this.saveManager.setMuted(next);
      });
    }
    renderParkHud(save) {
      const guide = getNavicharById(save.selectedNavicharId);
      const msg = save.parkTime === "night" ? "\u2728 \u5674\u6C34\u307E\u308F\u308A\u306B\u30CA\u30D3\u30A2\u30F3\u305F\u3061\u304C\u5927\u96C6\u5408\u3057\u3066\u308B\u3088\uFF01\u5674\u6C34\u3092\u30BF\u30C3\u30D7\u3057\u3066\u30D5\u30A7\u30B9\u30C6\u30A3\u30D0\u30EB\u3092\u697D\u3057\u3082\u3046\u266A" : guide.greetings[this.guideMsgIdx % guide.greetings.length];
      const mp = save.missionProgress;
      const missionDone = mp.playsToday >= 2;
      const missionHtml = mp.claimed ? `\u{1F389} \u4ECA\u65E5\u306E\u30DF\u30C3\u30B7\u30E7\u30F3\u9054\u6210\u305A\u307F\uFF01` : missionDone ? `<button type="button" class="btn btn-gold btn-sm" id="btn-claim-mission">\u{1F381} \u30DF\u30C3\u30B7\u30E7\u30F3\u5831\u916C\u3092\u3082\u3089\u3046\uFF01(P+30 / \u{1FA99}+2)</button>` : `\u{1F3AF} \u4ECA\u65E5\u306E\u30DF\u30C3\u30B7\u30E7\u30F3\uFF1A\u30B2\u30FC\u30E0\u30922\u56DE\u3042\u305D\u3076\uFF08${mp.playsToday}/2\uFF09`;
      const landChips = LANDS.filter((l) => l.id !== "plaza").map(
        (l) => `<button type="button" class="land-chip" data-land="${l.id}" style="background:${l.color};">${l.name}</button>`
      ).join("");
      this.root.innerHTML = `
      ${this.renderTopBarHtml(save)}
      <div class="hud-bottom">
        <div class="guide-bubble" id="btn-switch-guide" title="\u30BF\u30C3\u30D7\u3067\u6848\u5185\u30CA\u30D3\u30AD\u30E3\u30E9\u3092\u4EA4\u4EE3\uFF01">
          <img class="guide-avatar" src="${guide.uiIcon}" alt="${guide.name}">
          <div class="guide-text-wrap">
            <div class="guide-name">
              <span>${guide.name}\uFF08${guide.role}\uFF09</span>
              <span style="font-size:11px;background:#fae3b4;padding:1px 7px;border-radius:99px;">\u30BF\u30C3\u30D7\u3067\u4EA4\u4EE3</span>
            </div>
            <div class="guide-msg">${msg}</div>
          </div>
        </div>
        <div class="mission-strip">
          <div class="mission-pill">${missionHtml}</div>
          <div class="land-shortcuts">${landChips}</div>
        </div>
      </div>
    `;
      this.bindTopBarEvents();
      this.root.querySelector("#btn-switch-guide")?.addEventListener("click", () => {
        audio.playPop();
        const idx = NAVICHARS.findIndex((c) => c.id === save.selectedNavicharId);
        const next = NAVICHARS[(idx + 1) % NAVICHARS.length];
        this.guideMsgIdx++;
        this.saveManager.setSelectedNavichar(next.id);
      });
      this.root.querySelector("#btn-claim-mission")?.addEventListener("click", () => {
        const res = this.saveManager.claimDailyMission();
        if (res.ok) {
          audio.playFanfare();
          this.showToast(`\u{1F381} \u30DF\u30C3\u30B7\u30E7\u30F3\u9054\u6210\uFF01 +${res.bonusPoints}P / \u{1FA99}+${res.bonusAcorns}`);
        }
      });
      this.root.querySelectorAll(".land-chip").forEach((el) => {
        el.addEventListener("click", () => {
          const lid = el.getAttribute("data-land");
          audio.playPop();
          this.openLand(lid);
        });
      });
    }
    renderFestivalHud(save) {
      const gatheredIds = this.parkScene.getGatheredNavianIds();
      const gatheredNavians = gatheredIds.map((id) => getNavianById(id)).filter((n) => Boolean(n));
      const rosterHtml = gatheredNavians.map((n) => {
        const hearts = save.navians[n.id]?.hearts ?? 0;
        return `
          <button type="button" class="festival-navian-chip" data-fest-navian="${n.id}" title="${n.name}\u3092\u30BF\u30C3\u30D7\u3057\u3066\u304A\u795D\u3044\u3057\u3088\u3046\uFF01">
            <img src="${n.uiIcon}" alt="${n.name}">
            <span>${n.name}</span>
            <span class="festival-chip-heart">\u2665${hearts}</span>
          </button>
        `;
      }).join("");
      this.root.innerHTML = `
      <div class="hud-top festival-top">
        <div class="hud-currencies">
          <div class="festival-title-pill">\u2728 \u30B9\u30BF\u30FC\u30E9\u30A4\u30C8\u30D5\u30A7\u30B9\u30C6\u30A3\u30D0\u30EB \u2728</div>
          <div class="pill festival-count-pill">\u{1F43E} \u30CA\u30D3\u30A2\u30F3\u5927\u96C6\u5408 <span class="pill-val">${gatheredNavians.length}\u3074\u304D</span></div>
        </div>
        <div class="hud-actions">
          <button type="button" class="btn btn-festival btn-sm" id="btn-fest-firework">\u{1F386} \u82B1\u706B\u3092\u3042\u3052\u308B\uFF01</button>
          <button type="button" class="btn btn-cream btn-sm" id="btn-fest-mute">${save.muted ? "\u{1F507} \u30DF\u30E5\u30FC\u30C8\u4E2D" : "\u{1F3B5} \u30D5\u30A7\u30B9\u97F3\u697D ON"}</button>
          <button type="button" class="btn btn-gold btn-sm" id="btn-fest-day">\u2600\uFE0F \u663C\u3078\u3082\u3069\u308B</button>
          <button type="button" class="btn btn-sky btn-sm" id="btn-fest-back">\u{1F5FA}\uFE0F \u30D1\u30FC\u30AF\u3078\u3082\u3069\u308B</button>
        </div>
      </div>
      <div class="festival-bottom">
        <div class="festival-dock">
          <div class="festival-hint">
            \u2728 \u5149\u308B\u5674\u6C34\u306E\u307E\u308F\u308A\u306E\u30CA\u30D3\u30A2\u30F3\u3084\u4E0B\u306E\u30A2\u30A4\u30B3\u30F3\u3092\u30BF\u30C3\u30D7\u3059\u308B\u3068\u3001\u9CF4\u304D\u58F0\u3068\u304A\u795D\u3044\u30EA\u30A2\u30AF\u30B7\u30E7\u30F3\u304C\u898B\u3089\u308C\u308B\u3088\uFF01
          </div>
          <div class="festival-roster">
            ${rosterHtml}
          </div>
        </div>
      </div>
    `;
      this.root.querySelector("#btn-fest-firework")?.addEventListener("click", () => {
        audio.unlock();
        audio.playFireworkChime();
        this.parkScene.launchFirework();
        window.setTimeout(() => {
          if (this.screen === "festival") {
            this.parkScene.launchFirework();
          }
        }, 220);
      });
      this.root.querySelector("#btn-fest-mute")?.addEventListener("click", () => {
        audio.unlock();
        const next = !this.saveManager.getData().muted;
        audio.setMuted(next);
        this.saveManager.setMuted(next);
      });
      this.root.querySelector("#btn-fest-day")?.addEventListener("click", () => {
        audio.playPop();
        this.closeFestival(true);
      });
      this.root.querySelector("#btn-fest-back")?.addEventListener("click", () => {
        audio.playPop();
        this.closeFestival(false);
      });
      this.root.querySelectorAll("[data-fest-navian]").forEach((btn) => {
        btn.addEventListener("click", () => {
          audio.unlock();
          const nid = btn.getAttribute("data-fest-navian");
          this.parkScene.celebrateNavianById(nid);
        });
      });
    }
    renderLandDetail(save) {
      const land = getLand(this.selectedLand ?? "plaza");
      const games = getGamesByLand(land.id);
      const localNavians = getNaviansByLand(land.id).filter((n) => n.stage !== "boss");
      const landBosses = getBossesByLand(land.id);
      const landBuildings = BUILDINGS.filter((b) => b.landId === land.id);
      const matCount = land.materialId ? save.materials[land.materialId] ?? 0 : 0;
      const gamesHtml = games.length > 0 ? games.map((g) => {
        const rec = save.records[g.id];
        return `
                <div class="game-tile-card">
                  <div>
                    <div style="font-size:17px;font-weight:800;">\u{1F3AE} ${g.name}</div>
                    <div style="font-size:13px;color:#7a5c44;margin-top:2px;">${g.description}</div>
                    <div style="font-size:12px;color:#a8621c;margin-top:4px;">
                      ${rec ? `\u3042\u305D\u3093\u3060\u56DE\u6570\uFF1A${rec.playCount}\u56DE \uFF5C \u30D9\u30B9\u30C8\uFF1A${rec.bestScore}\u70B9` : "\u306F\u3058\u3081\u3066\u306E\u30C1\u30E3\u30EC\u30F3\u30B8\uFF01"}
                    </div>
                  </div>
                  <button type="button" class="btn btn-emerald" data-open-game="${g.id}">\u3042\u305D\u3076\uFF01</button>
                </div>
              `;
      }).join("") : `
          <div class="game-tile-card festival-plaza-card">
            <div>
              <div style="font-size:16.5px;font-weight:800;color:#4a2b7c;">\u{1F30C} \u30B9\u30BF\u30FC\u30E9\u30A4\u30C8\u30D5\u30A7\u30B9\u30C6\u30A3\u30D0\u30EB</div>
              <div style="font-size:13px;color:#5a447a;margin-top:2px;">
                \u591C\u306E\u5149\u308B\u5674\u6C34\u307E\u308F\u308A\u306B\u30CA\u30D3\u30A2\u30F3\u304C\u5927\u96C6\u5408\uFF01\u30AA\u30EB\u30B4\u30FC\u30EB\uFF06\u30CF\u30FC\u30D7\u306E\u7279\u5225\u306A\u97F3\u697D\u3084\u30E9\u30F3\u30BF\u30F3\u3001\u82B1\u706B\u3092\u697D\u3057\u3081\u308B\u3088\u2728
              </div>
            </div>
            <button type="button" class="btn btn-festival" id="btn-plaza-festival">\u2728 \u30D5\u30A7\u30B9\u3092\u3072\u3089\u304F</button>
          </div>
          <div class="game-tile-card">
            <div>
              <div style="font-size:16px;font-weight:800;">\u{1F3F0} \u30D1\u30FC\u30AF\u306E\u6848\u5185\u6240\u30FB\u5E83\u5834</div>
              <div style="font-size:13px;color:#7a5c44;margin-top:2px;">
                \u96C6\u3081\u305F\u30DD\u30A4\u30F3\u30C8\u3067\u65BD\u8A2D\u3092\u5EFA\u3066\u305F\u308A\u3001\u30DF\u30CB\u30B2\u30FC\u30E0\u56F3\u9451\u3092\u306E\u305E\u3044\u305F\u308A\u3067\u304D\u308B\u3088\uFF01
              </div>
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end;">
              <button type="button" class="btn btn-coral btn-sm" id="btn-plaza-mg-encyc">\u{1F4DA} \u30DF\u30CB\u30B2\u30FC\u30E0\u56F3\u9451</button>
              <button type="button" class="btn btn-gold btn-sm" id="btn-plaza-build">\u{1F3D7}\uFE0F \u5EFA\u8A2D\u3078</button>
            </div>
          </div>
        `;
      const naviansHtml = localNavians.map((n) => {
        const disc = save.navians[n.id]?.discovered;
        return `
          <div class="mini-navian-chip">
            <img src="${n.uiIcon}" alt="${disc ? n.name : "\uFF1F\uFF1F\uFF1F"}" class="${disc ? "" : "silhouette"}">
            <div>
              <div>${disc ? `${n.emoji} ${n.name}` : "\uFF1F\uFF1F\uFF1F"}</div>
              <div style="font-size:11px;color:#7a5c44;">${disc ? `\u2665 ${save.navians[n.id].hearts}` : "\u307E\u3060\u51FA\u4F1A\u3063\u3066\u306A\u3044\u3088"}</div>
            </div>
          </div>
        `;
      }).join("");
      const bossesHtml = landBosses.map((n) => {
        const disc = save.navians[n.id]?.discovered;
        return `
          <div class="mini-navian-chip boss-chip">
            <img src="${n.uiIcon}" alt="${disc ? n.name : "\uFF1F\uFF1F\uFF1F"}" class="${disc ? "" : "silhouette"}">
            <div>
              <div>${disc ? `\u{1F451} ${n.name}` : "\u{1F451} \uFF1F\uFF1F\uFF1F"}</div>
              <div style="font-size:11px;color:#7a5c44;">${disc ? `\u2665 ${save.navians[n.id].hearts} \uFF5C \u306A\u304B\u307E\u306B\u306A\u3063\u305F\u3088\uFF01` : "\u30DC\u30B9\u3061\u3087\u3046\u305B\u3093\u3067\u52DD\u3064\u3068 \u306A\u304B\u307E\u306B\uFF01"}</div>
            </div>
            <button type="button" class="btn ${disc ? "btn-sky" : "btn-coral"} btn-sm" data-boss-challenge="${n.id}">${disc ? "\u3044\u3063\u3057\u3087\u306B\u904A\u3076" : "\u3061\u3087\u3046\u305B\u3093\u3059\u308B\uFF01"}</button>
          </div>
        `;
      }).join("");
      const bldStatus = landBuildings.map((b) => {
        const lv = save.buildings[b.id] ?? 0;
        return `${b.name}${lv > 0 ? ` (Lv.${lv})` : " (\u672A\u5EFA\u8A2D)"}`;
      }).join(" / ");
      this.root.innerHTML = `
      ${this.renderTopBarHtml(save)}
      <div class="land-drawer">
        <div class="panel land-card">
          <div class="land-card-head">
            <div class="land-title-group">
              <h2 style="color:${land.color};">${land.name}</h2>
              <p>${land.subtitle} \u2014 ${land.description}</p>
            </div>
            <div style="display:flex;gap:8px;align-items:center;">
              ${land.materialId ? `<span class="pill">${land.materialIcon} ${land.materialName}\uFF1A${matCount}</span>` : ""}
              <button type="button" class="btn btn-cream btn-sm" id="btn-back-map">\u{1F5FA}\uFE0F \u5168\u4F53\u30DE\u30C3\u30D7\u3078\u623B\u308B</button>
            </div>
          </div>
          <div class="land-card-body">
            <div class="land-games-list">
              ${gamesHtml}
            </div>
            <div class="land-navians-box">
              <div style="font-size:13px;font-weight:800;color:#2a7549;">\u{1F43E} \u3053\u306E\u30E9\u30F3\u30C9\u306E\u30CA\u30D3\u30A2\u30F3</div>
              <div class="land-navians-row">${naviansHtml}</div>
              <div style="font-size:12px;color:#6b5542;margin-top:8px;">\u{1F3E0} \u65BD\u8A2D\uFF1A${bldStatus}</div>
            </div>
            ${landBosses.length > 0 ? `
            <div class="land-navians-box land-boss-box">
              <div style="font-size:13px;font-weight:800;color:#8a5a12;">\u{1F451} \u3053\u306E\u30E9\u30F3\u30C9\u306E\u30DC\u30B9\uFF08\u306A\u304B\u307E ${landBosses.filter((b) => save.navians[b.id]?.discovered).length} / ${landBosses.length}\uFF09</div>
              <div style="font-size:12px;color:#6b5542;margin:2px 0 6px;">\u30DC\u30B9\u306E\u6307\u5B9A\u30B2\u30FC\u30E0\u3067\u52DD\u8CA0\uFF01\u30B9\u30B3\u30A26\u5272\u4EE5\u4E0A\u3067\u52DD\u3061\u3002\u52DD\u3064\u3068\u30DC\u30B9\u304C\u306A\u304B\u307E\u306B\u306A\u308B\u3088\u3002\u8CA0\u3051\u3066\u3082\u30DA\u30CA\u30EB\u30C6\u30A3\u306A\u3057\u266A</div>
              <div class="land-navians-row">${bossesHtml}</div>
            </div>` : ""}
            </div>
          </div>
        </div>
      </div>
    `;
      this.bindTopBarEvents();
      this.root.querySelector("#btn-back-map")?.addEventListener("click", () => {
        audio.playPop();
        this.openScreen("park");
      });
      this.root.querySelector("#btn-plaza-festival")?.addEventListener("click", () => {
        this.openFestival();
      });
      this.root.querySelector("#btn-plaza-mg-encyc")?.addEventListener("click", () => {
        audio.playPop();
        this.openScreen("minigame-encyclopedia");
      });
      this.root.querySelector("#btn-plaza-build")?.addEventListener("click", () => {
        audio.playPop();
        this.openScreen("build");
      });
      this.root.querySelectorAll("[data-boss-challenge]").forEach((btn) => {
        btn.addEventListener("click", () => {
          audio.playPop();
          const bid = btn.getAttribute("data-boss-challenge");
          this.openBossSelect(bid);
        });
      });
      this.root.querySelectorAll("[data-open-game]").forEach((btn) => {
        btn.addEventListener("click", () => {
          audio.playPop();
          const gid = btn.getAttribute("data-open-game");
          this.openGameSelect(gid);
        });
      });
    }
    renderBossSelect(save) {
      const boss = this.bossChallengeId ? getNavianById(this.bossChallengeId) : null;
      const game = getGameById(this.selectedGameId ?? "");
      if (!boss || !game) {
        this.bossChallengeId = null;
        this.openScreen("park");
        return;
      }
      const land = getLand(boss.landId);
      const disc = save.navians[boss.id]?.discovered;
      const guide = getEncounterNaviansByLand(boss.landId)[0] ?? boss;
      this.root.innerHTML = `
      <div class="play-screen" data-land="${boss.landId}">
        <div class="play-topbar">
          <div class="play-title-wrap">
            <span class="play-land-tag" style="background:${land.color};">${land.name}</span>
            <span class="play-title">\u{1F451} \u30DC\u30B9\u3061\u3087\u3046\u305B\u3093</span>
            <span class="pill play-meta-pill">${game.name} Lv.${this.selectedLevel}</span>
          </div>
          <div class="play-status">\u{1F451} ${boss.name}\u3068\u306E\u52DD\u8CA0\uFF01</div>
          <div class="play-header-actions">
            <button type="button" class="btn btn-cream btn-sm" id="btn-bs-back">\u2190 ${land.name}</button>
            <button type="button" class="btn btn-gold btn-sm" id="btn-bs-park">\u{1F5FA}\uFE0F \u30D1\u30FC\u30AF\u3078\u3082\u3069\u308B</button>
          </div>
        </div>
        <div class="play-stage play-stage-select">
          <div class="panel gs-full-card">
            <div class="boss-intro">
              <img src="${boss.uiIcon}" alt="${boss.name}" class="boss-intro-img">
              <div class="boss-intro-text">
                <div style="font-size:20px;font-weight:800;">\u{1F451} ${boss.name}\uFF08${boss.title}\uFF09</div>
                <div style="font-size:13.5px;color:#5a4636;margin-top:4px;">${boss.description}</div>
                <div style="font-size:13.5px;color:#5a4636;margin-top:6px;">${disc ? "\u3082\u3046 \u306A\u304B\u307E\u3060\u3088\uFF01\u3044\u3063\u3057\u3087\u306B\u904A\u3076\u3068\u3082\u3063\u3068\u4EF2\u826F\u304F\u306A\u308C\u308B\u3088\u266A" : "\u52DD\u8CA0\u306F\u300C" + game.name + "\u300DLv." + this.selectedLevel + "\uFF01\u30B9\u30B3\u30A26\u5272\u4EE5\u4E0A\u3067\u52DD\u3061\u3002\u52DD\u3064\u3068 " + boss.name + " \u304C \u306A\u304B\u307E\u306B\u306A\u308B\u3088\u3002"}</div>
                <div style="font-size:12.5px;color:#2a8551;font-weight:700;margin-top:4px;">\u8CA0\u3051\u3066\u3082\u30DA\u30CA\u30EB\u30C6\u30A3\u306A\u3057\u3002\u4F55\u5EA6\u3067\u3082\u6311\u6226\u3067\u304D\u308B\u3088\u266A</div>
              </div>
            </div>
            <div class="gs-guide-box">
              <div class="gs-guide-avatar">${renderNavianSvg(guide.traits, { size: 96, anim: "idle" })}</div>
              <div class="gs-guide-text">
                <div class="gs-guide-title">${guide.name}\u304B\u3089\u306E\u3042\u305D\u3073\u65B9\u30AC\u30A4\u30C9\uFF08${game.name}\uFF09</div>
                <div>${game.howToPlay}</div>
              </div>
            </div>
            <div class="gs-footer">
              <div class="gs-reward-info">
                <div>\u52DD\u3064\u3068\uFF1A\u{1F451} \u30DC\u30B9\u304C\u306A\u304B\u307E\u306B\uFF01\uFF0B \u30DC\u30FC\u30CA\u30B9 \u2B5040P</div>
                <div class="gs-best-line">\u304C\u3093\u3070\u308C\u3070\u5927\u4E08\u592B\u3002\u3086\u3063\u304F\u308A\u843D\u3061\u7740\u3044\u3066\u306D\u3002</div>
              </div>
              <button type="button" class="btn btn-coral btn-lg gs-start-btn" id="btn-start-boss" data-start="true">\u{1F451} \u52DD\u8CA0\u30B9\u30BF\u30FC\u30C8\uFF01</button>
            </div>
          </div>
        </div>
      </div>
    `;
      this.root.querySelector("#btn-bs-back")?.addEventListener("click", () => {
        audio.playPop();
        this.bossChallengeId = null;
        this.openLand(boss.landId);
      });
      this.root.querySelector("#btn-bs-park")?.addEventListener("click", () => {
        audio.playPop();
        this.openScreen("park");
      });
      this.root.querySelector("#btn-start-boss")?.addEventListener("click", () => {
        audio.unlock();
        audio.playPop();
        this.startMiniGame(game.id, this.selectedLevel, false);
      });
    }
    renderGameSelect(save) {
      if (this.bossChallengeId) {
        this.renderBossSelect(save);
        return;
      }
      const game = getGameById(this.selectedGameId ?? "");
      if (!game) {
        this.openScreen("park");
        return;
      }
      const land = getLand(game.landId);
      const rec = save.records[game.id];
      const guide = getEncounterNaviansByLand(game.landId)[0] ?? NAVIANS[0];
      const mat = this.getMaterialLabel(game.materialId);
      const diffButtons = [1, 2, 3, 4, 5].map(
        (lv) => `<button type="button" class="diff-btn${this.selectedLevel === lv ? " active" : ""}" data-lv="${lv}">Lv.${lv}</button>`
      ).join("");
      this.root.innerHTML = `
      <div class="play-screen" data-land="${game.landId}">
        <div class="play-topbar">
          <div class="play-title-wrap">
            <span class="play-land-tag" style="background:${land.color};">${land.name}</span>
            <span class="play-title">\u{1F3AE} ${game.name}</span>
            <span class="pill play-meta-pill">${game.domain}</span>
          </div>
          <div class="play-status">\u{1F31F} \u96E3\u6613\u5EA6\u30FB\u3042\u305D\u3073\u65B9</div>
          <div class="play-header-actions">
            <button type="button" class="btn btn-cream btn-sm" id="btn-gs-back">\u2190 ${land.name}</button>
            <button type="button" class="btn btn-gold btn-sm" id="btn-gs-park">\u{1F5FA}\uFE0F \u30D1\u30FC\u30AF\u3078\u3082\u3069\u308B</button>
          </div>
        </div>
        <div class="play-stage play-stage-select">
          <div class="panel gs-full-card">
            <div class="gs-guide-box">
              <div class="gs-guide-avatar">${renderNavianSvg(guide.traits, { size: 96, anim: "idle" })}</div>
              <div class="gs-guide-text">
                <div class="gs-guide-title">${guide.name}\u304B\u3089\u306E\u3042\u305D\u3073\u65B9\u30AC\u30A4\u30C9</div>
                <div>${game.howToPlay}</div>
              </div>
            </div>

            <div class="gs-section">
              <div class="gs-section-title">\u{1F31F} \u3080\u305A\u304B\u3057\u3055\u3092 \u3048\u3089\u307C\u3046\uFF08Lv.1\u301C5\uFF09</div>
              <div class="diff-row">${diffButtons}</div>
              <div class="gs-diff-desc">
                ${game.difficultyDescs[this.selectedLevel - 1]}
              </div>
            </div>

            <div class="gs-options-row">
              <label class="gs-practice-label">
                <input type="checkbox" id="chk-practice" ${this.practiceMode ? "checked" : ""} style="width:20px;height:20px;">
                <span>\u{1F331} \u308C\u3093\u3057\u3085\u3046\u30E2\u30FC\u30C9\uFF08\u304B\u3093\u305F\u3093\u30FB\u304A\u8A66\u3057\uFF09</span>
              </label>
              <button type="button" class="btn btn-cream btn-sm" id="btn-adult-note">
                ${this.showAdultNote ? "\u25B2 \u304A\u3068\u306A\u5411\u3051\u30E1\u30E2\u3092\u3068\u3058\u308B" : "\u25BC \u304A\u3068\u306A\u5411\u3051\u30E1\u30E2\u3092\u898B\u308B"}
              </button>
            </div>

            ${this.showAdultNote ? `<div class="gs-adult-note">
                     ${game.adultNote}<br>
                     <span style="font-size:12px;color:#5a6e62;">\u203B\u3053\u306E\u30B2\u30FC\u30E0\u306F\u697D\u3057\u304F\u53D6\u308A\u7D44\u3080\u305F\u3081\u306E\u3082\u306E\u3067\u3001\u80FD\u529B\u3092\u5224\u5B9A\u30FB\u8A55\u4FA1\u3059\u308B\u3082\u306E\u3067\u306F\u3042\u308A\u307E\u305B\u3093\u3002</span>
                   </div>` : ""}

            <div class="gs-footer">
              <div class="gs-reward-info">
                <div>\u3082\u3089\u3048\u308B\u3082\u306E\uFF1A\u2B50\u30DD\u30A4\u30F3\u30C8\u30FB${mat.icon}${mat.name}\u30FB\u{1FA99}\u30CA\u30D3\u30B3\u30A4\u30F3</div>
                <div class="gs-best-line">${rec ? `\u30D9\u30B9\u30C8\u8A18\u9332\uFF1A${rec.bestScore}\u70B9\uFF08\u3055\u3044\u3053\u3046 Lv.${rec.bestLevel}\uFF09` : "\u307E\u3060\u8A18\u9332\u304C\u3042\u308A\u307E\u305B\u3093"}</div>
              </div>
              <button type="button" class="btn btn-emerald btn-lg gs-start-btn" id="btn-start-mg" data-start="true">\u25B6 \u30B2\u30FC\u30E0\u30B9\u30BF\u30FC\u30C8\uFF01</button>
            </div>
          </div>
        </div>
      </div>
    `;
      this.root.querySelector("#btn-gs-back")?.addEventListener("click", () => {
        audio.playPop();
        this.openLand(game.landId);
      });
      this.root.querySelector("#btn-gs-park")?.addEventListener("click", () => {
        audio.playPop();
        this.openScreen("park");
      });
      this.root.querySelectorAll(".diff-btn").forEach((el) => {
        el.addEventListener("click", () => {
          audio.playPop();
          this.selectedLevel = Number(el.getAttribute("data-lv")) || 1;
          this.render();
        });
      });
      this.root.querySelector("#chk-practice")?.addEventListener("change", (e) => {
        this.practiceMode = e.target.checked;
      });
      this.root.querySelector("#btn-adult-note")?.addEventListener("click", () => {
        this.showAdultNote = !this.showAdultNote;
        this.render();
      });
      this.root.querySelector("#btn-start-mg")?.addEventListener("click", () => {
        audio.unlock();
        audio.playPop();
        this.startMiniGame(game.id, this.selectedLevel, this.practiceMode);
      });
    }
    renderGamePlay() {
      const game = getGameById(this.selectedGameId ?? "");
      if (!game) {
        this.openScreen("park");
        return;
      }
      const land = getLand(game.landId);
      const save = this.saveManager.getData();
      const landNavians = getEncounterNaviansByLand(game.landId);
      const companion = landNavians[0] ?? NAVIANS[0];
      const bossId = this.bossChallengeId;
      const bossDef = bossId ? getNavianById(bossId) : null;
      this.root.innerHTML = `
      <div class="play-screen" data-land="${game.landId}">
        <div class="play-topbar">
          <div class="play-title-wrap">
            <span class="play-land-tag" style="background:${land.color};">${land.name}</span>
            <span class="play-title">\u{1F3AE} ${game.name}</span>
            <span class="pill play-meta-pill">
              ${this.practiceMode ? "\u{1F331} \u308C\u3093\u3057\u3085\u3046" : `Lv.${this.selectedLevel}`}
            </span>
            ${bossDef ? `<span class="pill play-meta-pill" style="background:#ffe1ec;">\u{1F451} \u30DC\u30B9\u3061\u3087\u3046\u305B\u3093\uFF1A${bossDef.name}</span>` : ""}
          </div>
          <div class="play-status" id="mg-status">\u3058\u3085\u3093\u3073\u4E2D\u2026</div>
          <div class="play-header-actions">
            <button type="button" class="btn btn-cream btn-sm" id="btn-mg-mute" aria-label="\u97F3\u306E\u5207\u308A\u66FF\u3048">${save.muted ? "\u{1F507} \u30DF\u30E5\u30FC\u30C8" : "\u{1F50A} \u97F3\u3042\u308A"}</button>
            <button type="button" class="btn btn-gold btn-sm" id="btn-quit-mg">\u{1F5FA}\uFE0F \u30D1\u30FC\u30AF\u3078\u3082\u3069\u308B</button>
          </div>
        </div>
        <div class="mg-juice-bar">
          <div class="mg-companion">
            <div class="mg-companion-avatar-wrap" id="mg-comp-wrap">
              ${renderNavianSvg(companion.traits, { size: 96, anim: "idle", className: "mg-companion-avatar-svg" })}
              <div class="mg-companion-fx" id="mg-comp-fx"></div>
            </div>
            <div class="mg-companion-bubble" id="mg-comp-msg">
              ${companion.emoji} <strong>${companion.name}\uFF1A</strong>\u3044\u3063\u3057\u3087\u306B \u304C\u3093\u3070\u308D\u3046\u306D\uFF01\u2728
            </div>
          </div>
          <div class="mg-combo-badge tier-1" id="mg-combo-badge" aria-live="polite"></div>
        </div>
        <div class="play-stage" id="mg-stage"></div>
        <div class="mg-ready-overlay" id="mg-ready-overlay" aria-hidden="true">
          <div class="mg-ready-pill" id="mg-ready-pill">\u2728 \u3088\u30FC\u3044\u2026</div>
        </div>
      </div>
    `;
      const muteBtn = this.root.querySelector("#btn-mg-mute");
      muteBtn?.addEventListener("click", () => {
        audio.unlock();
        const next = !this.saveManager.getData().muted;
        audio.setMuted(next);
        this.saveManager.setMuted(next);
        muteBtn.textContent = next ? "\u{1F507} \u30DF\u30E5\u30FC\u30C8" : "\u{1F50A} \u97F3\u3042\u308A";
      });
      this.root.querySelector("#btn-quit-mg")?.addEventListener("click", () => {
        audio.playPop();
        this.openScreen("park");
      });
      const stage = this.root.querySelector("#mg-stage");
      const statusEl = this.root.querySelector("#mg-status");
      const compWrap = this.root.querySelector("#mg-comp-wrap");
      const compFx = this.root.querySelector("#mg-comp-fx");
      const compMsg = this.root.querySelector("#mg-comp-msg");
      const comboBadge = this.root.querySelector("#mg-combo-badge");
      const readyOverlay = this.root.querySelector("#mg-ready-overlay");
      const readyPill = this.root.querySelector("#mg-ready-pill");
      audio.setMiniGameComboMode(true);
      this.lastMaxCombo = 0;
      const cheerLines = [
        "\u3084\u3063\u305F\u30FC\uFF01\u3060\u3044\u305B\u3044\u304B\u3044\uFF01\u2728",
        "\u3059\u3054\u3044\u306D\uFF01\u304D\u3089\u304D\u3089\u3057\u3066\u308B\u3088\u{1F31F}",
        "\u305D\u306E\u3061\u3087\u3046\u3057\uFF01\u3068\u3063\u3066\u3082\u3058\u3087\u3046\u305A\u{1F496}",
        "\u30D0\u30C3\u30C1\u30EA\uFF01\u3044\u3063\u3057\u3087\u306B\u3046\u308C\u3057\u3044\u306A\u266A"
      ];
      const superLines = [
        "\u308C\u3093\u305E\u304F\u305B\u3044\u304B\u3044\uFF01\u3066\u3093\u3055\u3044\u307F\u305F\u3044\u{1F525}",
        "\u30AD\u30E9\u30C3\u30AD\u30E9\u306E\u30B3\u30F3\u30DC\u3060\u306D\uFF01\uFF01\u{1F31F}\u2728",
        "\u3068\u307E\u3089\u306A\u3044\u306D\uFF01\u3059\u3054\u3044\u3059\u3054\u3044\u{1F496}"
      ];
      const encourageLines = [
        "\u3060\u3044\u3058\u3087\u3046\u3076\uFF01\u30D2\u30F3\u30C8\u3092\u898B\u3066 \u3082\u3046\u3044\u3063\u304B\u3044\u266A",
        "\u304A\u3057\u3044\uFF01\u3086\u3063\u304F\u308A\u898B\u308C\u3070\u304D\u3063\u3068\u308F\u304B\u308B\u3088\u{1F4A1}",
        "\u3069\u3093\u307E\u3044\uFF01\u3064\u304E\u306F\u304D\u3063\u3068\u3067\u304D\u308B\u3088\u2728"
      ];
      const spawnCompanionFx = (icons) => {
        icons.forEach((icon, idx) => {
          const el = document.createElement("span");
          el.className = "mg-companion-heart";
          el.textContent = icon;
          el.style.setProperty("--cx", `${(idx - (icons.length - 1) / 2) * 18}px`);
          el.style.setProperty("--cy", `${-(idx % 2) * 10}px`);
          compFx.appendChild(el);
          window.setTimeout(() => el.remove(), 760);
        });
      };
      const unsubCombo = audio.onComboEvent((ev) => {
        if (ev.type === "correct") {
          compWrap.classList.remove("mg-companion-jump", "mg-companion-encourage");
          void compWrap.offsetWidth;
          compWrap.classList.add("mg-companion-jump");
          const line = ev.combo >= 3 ? superLines[(ev.combo - 3) % superLines.length] : cheerLines[ev.combo % cheerLines.length];
          compMsg.className = "mg-companion-bubble is-cheer";
          compMsg.innerHTML = `${companion.emoji} <strong>${companion.name}\uFF1A</strong>${line}`;
          spawnCompanionFx(ev.combo >= 3 ? ["\u{1F496}", "\u{1F31F}", "\u2728"] : ["\u{1F496}", "\u2728"]);
          if (ev.combo >= 2) {
            const tier = ev.combo >= 5 ? "tier-3" : ev.combo >= 3 ? "tier-2" : "tier-1";
            const icon = ev.combo >= 5 ? "\u{1F525}" : ev.combo >= 3 ? "\u{1F31F}" : "\u2728";
            comboBadge.className = `mg-combo-badge is-visible ${tier} mg-combo-pop`;
            comboBadge.textContent = `${icon} ${ev.combo}\u30B3\u30F3\u30DC\uFF01`;
            void comboBadge.offsetWidth;
            window.setTimeout(() => comboBadge.classList.remove("mg-combo-pop"), 380);
          }
        } else {
          compWrap.classList.remove("mg-companion-jump", "mg-companion-encourage");
          void compWrap.offsetWidth;
          compWrap.classList.add("mg-companion-encourage");
          const hint = encourageLines[Math.floor(Math.random() * encourageLines.length)];
          compMsg.className = "mg-companion-bubble is-hint";
          compMsg.innerHTML = `${companion.emoji} <strong>${companion.name}\uFF1A</strong>${hint}`;
          spawnCompanionFx(["\u{1F4A1}"]);
          comboBadge.className = "mg-combo-badge tier-1";
          comboBadge.textContent = "";
        }
      });
      const detachSquish = attachStageJuice(stage);
      audio.playReadyGo("ready");
      const readyT1 = window.setTimeout(() => {
        readyPill.textContent = "\u{1F680} \u30B9\u30BF\u30FC\u30C8\uFF01";
        readyPill.classList.add("is-go");
        audio.playReadyGo("go");
      }, 420);
      const readyT2 = window.setTimeout(() => {
        readyOverlay.classList.add("is-done");
      }, 840);
      const readyT3 = window.setTimeout(() => {
        readyOverlay.remove();
      }, 1120);
      this.cleanupJuiceFns.push(unsubCombo, detachSquish, () => {
        clearTimeout(readyT1);
        clearTimeout(readyT2);
        clearTimeout(readyT3);
      });
      const factory = GAME_FACTORIES[game.id];
      if (factory) {
        this.activeMiniGame = factory(stage, this.selectedLevel, this.practiceMode, {
          onStatus: (text) => {
            statusEl.textContent = text;
          },
          onComplete: (score, maxScore) => {
            this.lastMaxCombo = audio.getMaxCombo();
            this.cleanupMiniGame();
            audio.playFanfare();
            this.lastResult = bossId ? this.saveManager.recordBossResult(bossId, game.id, this.selectedLevel, score, maxScore) : this.saveManager.recordGameResult(
              game.id,
              this.selectedLevel,
              this.practiceMode,
              score,
              maxScore
            );
            this.screen = "result";
            this.render();
            this.onStateChange();
          }
        });
      }
    }
    renderCelebrationLayer() {
      const confettiColors = ["#ffd447", "#ff7aa8", "#59cc87", "#5ec2ff", "#b07cf5", "#ff9b42"];
      const icons = ["\u2728", "\u2B50", "\u{1F31F}", "\u{1F389}", "\u{1F4AB}", "\u{1F38A}"];
      const falling = Array.from({ length: 30 }, (_, i) => {
        const left = Math.round(i / 30 * 98 + i % 3);
        const delay = (-(i % 8 * 0.32)).toFixed(2);
        const dur = (2.2 + i % 5 * 0.35).toFixed(2);
        const drift = ((i % 2 === 0 ? 1 : -1) * (20 + i % 4 * 14)).toFixed(0);
        const rot = ((i % 2 === 0 ? 1 : -1) * (180 + i % 5 * 70)).toFixed(0);
        if (i % 2 === 0) {
          const icon = icons[i % icons.length];
          return `<span class="celebrate-emoji" style="left:${left}%;--delay:${delay}s;--dur:${dur}s;--dx:${drift}px;--rot:${rot}deg;">${icon}</span>`;
        }
        const bg = confettiColors[i % confettiColors.length];
        return `<span class="celebrate-ribbon" style="left:${left}%;background:${bg};--delay:${delay}s;--dur:${dur}s;--dx:${drift}px;--rot:${rot}deg;"></span>`;
      }).join("");
      const bursts = Array.from({ length: 16 }, (_, i) => {
        const angle = Math.PI * 2 * i / 16;
        const dist = 260 + i % 3 * 85;
        const tx = Math.round(Math.cos(angle) * dist);
        const ty = Math.round(Math.sin(angle) * dist * 0.72);
        const icon = icons[i % icons.length];
        return `<span class="celebrate-burst-star" style="--tx:${tx}px;--ty:${ty}px;--bdelay:${(i % 4 * 0.06).toFixed(2)}s;">${icon}</span>`;
      }).join("");
      return `
      <div class="celebrate-layer" aria-hidden="true">
        <div class="celebrate-rays"></div>
        ${bursts}
        ${falling}
      </div>
    `;
    }
    renderResult(save) {
      const res = this.lastResult;
      if (!res) {
        this.openScreen("park");
        return;
      }
      const game = getGameById(res.gameId);
      const land = getLand(game.landId);
      const mat = this.getMaterialLabel(res.materialId);
      const navian = res.encounteredNavianId ? getNavianById(res.encounteredNavianId) : null;
      const guide = navian ?? getEncounterNaviansByLand(game.landId)[0] ?? NAVIANS[0];
      const encMsg = ["いっしょに遊べてうれしいな！次も挑戦しよう！", "その調子！きみの力を見せてね！", "よく見て考えたね！すごいよ！"][Math.floor(Math.random() * 3)];
      const isBossResult = Boolean(res.bossId);
      const evolvedNavians = (res.newlyEvolvedNavianIds ?? []).map((id) => getNavianById(id)).filter(Boolean);
      const starCount = res.accuracy >= 0.85 ? 3 : res.accuracy >= 0.55 ? 2 : 1;
      const starsHtml = Array.from(
        { length: starCount },
        (_, idx) => `<span class="result-star" style="animation-delay:${(idx * 0.14).toFixed(2)}s;">\u2B50</span>`
      ).join("");
      this.root.innerHTML = `
      <div class="play-screen play-screen-result" data-land="${game.landId}">
        <div class="play-topbar">
          <div class="play-title-wrap">
            <span class="play-land-tag" style="background:${land.color};">${land.name}</span>
            <span class="play-title">\u{1F3AE} ${game.name}</span>
            <span class="pill play-meta-pill">${res.practice ? "\u{1F331} \u308C\u3093\u3057\u3085\u3046" : `Lv.${res.level}`}</span>
          </div>
          <div class="play-status">${isBossResult ? res.bossCleared ? "\u{1F451} \u30DC\u30B9\u3061\u3087\u3046\u305B\u3093 \u52DD\u3061\uFF01 \u{1F389}" : "\u{1F451} \u30DC\u30B9\u3061\u3087\u3046\u305B\u3093 \u3042\u3068\u5C11\u3057\uFF01" : "\u{1F38A} \u30AF\u30EA\u30A2\u304A\u3081\u3067\u3068\u3046\uFF01 \u{1F389}"}</div>
          <div class="play-header-actions">
            <button type="button" class="btn btn-gold btn-sm" id="btn-res-top-park">\u{1F5FA}\uFE0F \u30D1\u30FC\u30AF\u3078\u3082\u3069\u308B</button>
          </div>
        </div>
        <div class="play-stage result-stage">
          ${this.renderCelebrationLayer()}
          <div class="panel result-hero-card result-panel-pop">
            <div class="result-hero-head">
              <div class="result-stars-wrap">${starsHtml}</div>
              <div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:center;align-items:center;">
                ${res.isNewBest ? `<span class="title-badge" style="margin:4px 0 0;">\u{1F451} \u81EA\u5DF1\u30D9\u30B9\u30C8\u66F4\u65B0\uFF01</span>` : ""}
                ${this.lastMaxCombo >= 2 ? `<span class="result-combo-badge">\u{1F525} \u3055\u3044\u3053\u3046 ${this.lastMaxCombo}\u30B3\u30F3\u30DC\uFF01</span>` : ""}
              </div>
              <div class="result-score-line">
                ${game.name}\uFF08${res.practice ? "\u308C\u3093\u3057\u3085\u3046" : `Lv.${res.level}`}\uFF09 \u2014 <strong><span id="res-score-val">${res.score}</span> / ${res.maxScore} \u70B9</strong>
              </div>
            </div>

            <div class="result-rewards-row">
              <div class="pill result-reward-pill" id="res-pill-pts">\u2B50 \u30D1\u30FC\u30AFP <span class="pill-val" id="res-pts-val">+${res.pointsEarned}</span></div>
              <div class="pill result-reward-pill" id="res-pill-mat">${mat.icon} ${mat.name} <span class="pill-val" id="res-mat-val">+${res.materialEarned}</span></div>
              ${res.acornsEarned > 0 ? `<div class="pill result-reward-pill" id="res-pill-acorn">\u{1FA99} \u30CA\u30D3\u30B3\u30A4\u30F3 <span class="pill-val" id="res-acorn-val">+${res.acornsEarned}</span></div>` : ""}
            </div>

            ${navian ? `
                  <div class="result-navian-card is-clickable" id="res-navian-card" title="\u30BF\u30C3\u30D7\u3059\u308B\u3068\u30CA\u30D3\u30A2\u30F3\u304C\u304A\u795D\u3044\u3057\u3066\u304F\u308C\u308B\u3088\uFF01">
                    <div class="result-navian-avatar">
                      <img src="${navian.uiIcon}" alt="${navian.name}" class="result-navian-bounce">
                      <span class="result-navian-emoji">${navian.emoji}</span>
                      <span class="result-navian-sparkle">\u2728\u{1F496}</span>
                    </div>
                    <div>
                      <div style="font-size:12px;font-weight:800;color:#2a8551;">
                        ${isBossResult ? res.bossCleared ? res.isNewNavian ? "\u{1F451} \u30DC\u30B9\u304C \u306A\u304B\u307E\u306B\u306A\u3063\u305F\u3088\uFF01\uFF08\u56F3\u9451\u306B\u767B\u9332\uFF01\uFF09" : "\u{1F451} \u30DC\u30B9\u3068 \u307E\u305F\u904A\u3093\u3060\u3088\uFF01\u3082\u3063\u3068\u4EF2\u826F\u304F\u306A\u3063\u305F\u306D\u266A" : "\u{1F451} \u3042\u3068\u5C11\u3057\uFF01\u307E\u305F\u6311\u6226\u3057\u3066\u306D\uFF08\u30DA\u30CA\u30EB\u30C6\u30A3\u306A\u3057\u3060\u3088\uFF09" : res.isNewNavian ? "\u2728 \u3042\u305F\u3089\u3057\u3044\u30CA\u30D3\u30A2\u30F3\u306B\u51FA\u4F1A\u3063\u305F\u3088\uFF01\uFF08\u56F3\u9451\u306B\u767B\u9332\uFF01\uFF09" : "\u{1F43E} \u30CA\u30D3\u30A2\u30F3\u304C\u3044\u3063\u3057\u3087\u306B\u304A\u795D\u3044\u3057\u3066\u308B\u3088\uFF01\uFF08\u30BF\u30C3\u30D7\u3067\u3088\u308D\u3053\u3076\u266A\uFF09"}
                      </div>
                      <div style="font-size:18px;font-weight:800;">${navian.emoji} ${navian.name}\uFF08${navian.title}\uFF09</div>
                      <div style="font-size:13px;color:#2a7549;font-weight:700;margin-top:2px;">${isBossResult && !res.bossCleared ? "\u300C\u3064\u304E\u306F\u52DD\u3066\u308B\u6C17\u304C\u3059\u308B\uFF01\u307E\u305F\u52DD\u8CA0\u3057\u3088\u3046\uFF01\u266A\u300D" : "\u300C\u3084\u3063\u305F\u30FC\uFF01\u3044\u3063\u3057\u3087\u306B\u904A\u3079\u3066 \u3068\u3063\u3066\u3082\u697D\u3057\u304B\u3063\u305F\u3088\uFF01\u266A\u300D"}</div>
                      <div style="font-size:12.5px;color:#5a4636;margin-top:2px;">${navian.description}</div>
                    </div>
                  </div>
                ` : ""}

            ${evolvedNavians.length > 0 ? '<div style="background:#f3eaff;border:2px solid #c9a8ef;border-radius:14px;padding:8px 12px;font-size:14px;font-weight:800;margin-bottom:12px;">🌟 進化したよ！ ' + evolvedNavians.map((n) => n.emoji + " " + n.name).join("・") + '</div>' : ""}
            ${res.newBadges.length > 0 ? `<div style="background:#fff4cc;border:2px solid #f0be59;border-radius:14px;padding:8px 12px;font-size:13.5px;font-weight:800;margin-bottom:12px;">
                     \u{1F3C5} \u65B0\u3057\u3044\u30D0\u30C3\u30B8\u7372\u5F97\uFF1A${res.newBadges.map((id) => BADGES.find((b) => b.id === id)?.name ?? id).join("\u30FB")}
                   </div>` : ""}

            <div class="result-guide-line">
              ${renderNavianSvg(guide.traits, { size: 56, anim: "idle" })}
              <span><strong>${guide.name}\uFF1A</strong>\u300C${encMsg}\u300D</span>
            </div>

            <div class="result-actions-row">
              <button type="button" class="btn btn-emerald" id="btn-res-retry">${isBossResult ? "\u{1F501} \u3082\u3046\u3044\u3061\u3069\u52DD\u8CA0" : "\u{1F501} \u3082\u3046\u3044\u3061\u3069"}</button>
              <button type="button" class="btn btn-sky" id="btn-res-diff">${isBossResult ? "\u{1F3DD}\uFE0F \u30E9\u30F3\u30C9\u3078\u3082\u3069\u308B" : "\u{1F39A}\uFE0F \u96E3\u6613\u5EA6\u3092\u304B\u3048\u308B"}</button>
              <button type="button" class="btn btn-gold" id="btn-res-park">\u{1F5FA}\uFE0F \u30D1\u30FC\u30AF\u3078\u3082\u3069\u308B</button>
            </div>
          </div>
        </div>
      </div>
    `;
      const animateCountUp = (valEl, pillEl, target, prefix, delayMs, tickOffset) => {
        if (!valEl || target <= 0) return;
        valEl.textContent = `${prefix}0`;
        const steps = Math.min(12, Math.max(4, target));
        const stepMs = 36;
        window.setTimeout(() => {
          for (let s = 1; s <= steps; s++) {
            window.setTimeout(() => {
              if (this.screen !== "result") return;
              const cur = Math.round(target * s / steps);
              valEl.textContent = `${prefix}${cur}`;
              if (s === steps) {
                audio.playRewardTick(tickOffset + 3);
                pillEl?.classList.add("reward-pop-done");
              } else if (s % 3 === 0) {
                audio.playRewardTick(tickOffset + s);
              }
            }, s * stepMs);
          }
        }, delayMs);
      };
      animateCountUp(this.root.querySelector("#res-score-val"), null, res.score, "", 80, 0);
      animateCountUp(
        this.root.querySelector("#res-pts-val"),
        this.root.querySelector("#res-pill-pts"),
        res.pointsEarned,
        "+",
        180,
        1
      );
      animateCountUp(
        this.root.querySelector("#res-mat-val"),
        this.root.querySelector("#res-pill-mat"),
        res.materialEarned,
        "+",
        340,
        2
      );
      if (res.acornsEarned > 0) {
        animateCountUp(
          this.root.querySelector("#res-acorn-val"),
          this.root.querySelector("#res-pill-acorn"),
          res.acornsEarned,
          "+",
          480,
          3
        );
      }
      if (navian) {
        const cardEl = this.root.querySelector("#res-navian-card");
        cardEl?.addEventListener("click", () => {
          audio.playNavianCry(navian.traits.soundType);
          spawnTapSparkle(cardEl, `\u{1F496} ${navian.name}\uFF01`, "ok");
        });
      }
      this.root.querySelector("#btn-res-retry")?.addEventListener("click", () => {
        audio.playPop();
        if (res.bossId) {
          this.openBossSelect(res.bossId);
        } else {
          this.startMiniGame(res.gameId, res.level, res.practice);
        }
      });
      this.root.querySelector("#btn-res-diff")?.addEventListener("click", () => {
        audio.playPop();
        if (res.bossId) {
          const b = getNavianById(res.bossId);
          this.bossChallengeId = null;
          if (b) this.openLand(b.landId);
          else this.openScreen("park");
        } else {
          this.openGameSelect(res.gameId);
        }
      });
      this.root.querySelector("#btn-res-park")?.addEventListener("click", () => {
        audio.playPop();
        this.openScreen("park");
      });
      this.root.querySelector("#btn-res-top-park")?.addEventListener("click", () => {
        audio.playPop();
        this.openScreen("park");
      });
    }
    renderBuildModal(save) {
      const cardsHtml = BUILDINGS.map((b) => {
        const lv = save.buildings[b.id] ?? 0;
        const check = this.saveManager.canBuild(b.id);
        const land = getLand(b.landId);
        const mat = b.materialId ? this.getMaterialLabel(b.materialId) : null;
        const costText = lv >= b.maxLevel ? "\u2728 \u3055\u3044\u3060\u3044\u30EC\u30D9\u30EB\uFF01" : `\u2B50 ${check.ptsCost}P${mat && check.matCost > 0 ? ` \uFF0B ${mat.icon}${mat.name}\xD7${check.matCost}` : ""}`;
        return `
        <div class="item-card">
          <div class="item-card-top">
            <img class="item-card-img" src="${b.uiIcon}" alt="${b.name}">
            <div>
              <div style="font-size:11.5px;font-weight:800;color:${land.color};">${land.name}</div>
              <div style="font-size:15.5px;font-weight:800;">${b.name}</div>
              <div style="font-size:12px;color:#b8660b;font-weight:700;">
                ${lv > 0 ? `Lv.${lv} / ${b.maxLevel} ${"\u2605".repeat(lv)}` : "\u307E\u3060\u5EFA\u3063\u3066\u3044\u307E\u305B\u3093"}
              </div>
            </div>
          </div>
          <div style="font-size:12.5px;color:#6b5542;line-height:1.4;flex:1;">${b.description}</div>
          <div style="font-size:12.5px;font-weight:700;color:#473221;">${costText}</div>
          <button type="button" class="btn ${lv === 0 ? "btn-emerald" : "btn-gold"} btn-sm" data-build-id="${b.id}" ${check.ok ? "" : "disabled"}>
            ${lv >= b.maxLevel ? "\u304B\u3093\u305B\u3044\uFF01" : lv === 0 ? "\u{1F3D7}\uFE0F \u5EFA\u8A2D\u3059\u308B\uFF01" : `\u2B06\uFE0F Lv.${lv + 1} \u306B\u3059\u308B`}
          </button>
        </div>
      `;
      }).join("");
      this.root.innerHTML = `
      <div class="modal-backdrop">
        <div class="panel modal-panel">
          <div class="modal-header">
            <div>
              <h2>\u{1F3D7}\uFE0F \u30D1\u30FC\u30AF\u306E\u5EFA\u8A2D\u30FB\u767A\u5C55</h2>
              <div style="font-size:12.5px;color:#7a5c44;">
                \u6240\u6301\uFF1A\u2B50 ${save.points}P \uFF5C \u65BD\u8A2D\u3092\u3075\u3084\u3059\u3068\u30D1\u30FC\u30AF\u304C\u3082\u3063\u3068\u306B\u304E\u3084\u304B\u306B\u306A\u308B\u3088\uFF01\uFF08\u30B2\u30FC\u30E0\u306F\u6700\u521D\u304B\u3089\u5168\u90E8\u3042\u305D\u3079\u307E\u3059\uFF09
              </div>
            </div>
            <button type="button" class="btn btn-cream btn-sm" id="btn-close-build">\u2715 \u3068\u3058\u308B</button>
          </div>
          <div class="modal-body">
            <div class="card-grid">${cardsHtml}</div>
          </div>
        </div>
      </div>
    `;
      this.root.querySelector("#btn-close-build")?.addEventListener("click", () => {
        audio.playPop();
        this.openScreen("park");
      });
      this.root.querySelectorAll("[data-build-id]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const bid = btn.getAttribute("data-build-id");
          const res = this.saveManager.buildOrUpgrade(bid);
          if (res.ok) {
            audio.playBuild();
            this.parkScene.celebrateBuilding(bid);
            const def = BUILDINGS.find((b) => b.id === bid);
            this.showToast(`\u{1F389} \u300C${def?.name}\u300D\u304C Lv.${res.newLevel} \u306B\u306A\u3063\u305F\u3088\uFF01`);
          }
        });
      });
    }
    renderEncyclopediaModal(save) {
      let bodyHtml = "";
      if (this.encyclopediaTab === "navians") {
        const stageLabel = {
          base: "\u3075\u3064\u3046",
          evolved: "\u3057\u3093\u304B",
          lastevo: "\u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B",
          boss: "\u{1F451}\u30DC\u30B9"
        };
        const filterChips = [
          { key: "all", label: "\u3059\u3079\u3066" },
          { key: "base", label: "\u3075\u3064\u3046" },
          { key: "evolved", label: "\u3057\u3093\u304B" },
          { key: "lastevo", label: "\u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B" },
          { key: "boss", label: "\u{1F451}\u30DC\u30B9" }
        ];
        const shown = NAVIANS.filter((n) => this.encycStageFilter === "all" || n.stage === this.encycStageFilter);
        bodyHtml = `
        <div style="font-size:13px;color:#7a5c44;margin-bottom:8px;">
          \u306A\u304B\u307E\u306B\u306A\u3063\u305F\u7A2E\uFF1A<strong>${this.saveManager.getDiscoveredCount()} / ${this.saveManager.getBaseNavianCount()}</strong> \uFF5C \u9032\u5316\u3057\u305F\u3059\u304C\u305F\uFF1A<strong>${this.saveManager.getEvolvedNavianCount()} / 190</strong> \uFF5C \u30DC\u30B9\uFF1A<strong>${this.saveManager.getBossDiscoveredCount()} / 51</strong><br>\n          \u3044\u3064\u3082\u306E\u30CA\u30D3\u30A2\u30F3\u3068\u4EF2\u826F\u304F\u306A\u308B\u3068\u9032\u5316\u3059\u308B\u3088\u3002\u30DC\u30B9\u306F\u30E9\u30F3\u30C9\u306E\u300C\u30DC\u30B9\u3061\u3087\u3046\u305B\u3093\u300D\u3067\u4EF2\u9593\u306B\u306A\u308B\u3088\u266A
        </div>
        <div class="tabs-bar" style="margin-bottom:10px;">
          ${filterChips.map((c) => `<button type="button" class="tab-btn${this.encycStageFilter === c.key ? " active" : ""}" data-stage-filter="${c.key}">${c.label}</button>`).join("")}
        </div>
        <div class="card-grid">
          ${shown.map((n) => {
          const st = save.navians[n.id];
          const disc = st?.discovered;
          const land = getLand(n.landId);
          const baseName = n.chainId !== n.id ? getNavianById(n.chainId)?.name : void 0;
          const chainLine = n.stage === "evolved" && baseName ? `${baseName}\u306E \u3057\u3093\u304B\u3057\u305F \u3059\u304C\u305F` : n.stage === "lastevo" && baseName ? `${baseName}\u306E \u3055\u3044\u3057\u3085\u3046\u3057\u3093\u304B` : n.stage === "boss" ? "\u30DC\u30B9\u3061\u3087\u3046\u305B\u3093\u3067 \u306A\u304B\u307E\u306B\u306A\u308B\u3088" : "\u30D1\u30FC\u30AF\u306E\u306A\u304B\u307E";
          return `
              <div class="item-card">
                <div class="item-card-top">
                  <img src="${n.uiIcon}" alt="${disc ? n.name : "\uFF1F\uFF1F\uFF1F"}" loading="lazy" class="encyc-navian-img${disc ? "" : " silhouette"}">
                  <div>
                    <div style="font-size:11.5px;font-weight:800;color:${land.color};">${land.name} \uFF5C ${stageLabel[n.stage]}</div>
                    <div style="font-size:16px;font-weight:800;">${disc ? `${n.emoji} ${n.name}` : "\uFF1F\uFF1F\uFF1F"}</div>
                    <div style="font-size:12px;color:#b8660b;">${disc ? `\u2665 \u306A\u304B\u3088\u3057 ${st.hearts} \uFF5C ${chainLine}` : chainLine}</div>
                  </div>
                </div>
                <div style="font-size:12.5px;color:#5c4736;line-height:1.4;">
                  ${disc ? n.description : "\u307E\u3060\u51FA\u4F1A\u3063\u3066\u3044\u306A\u3044\u3075\u3057\u304E\u306A\u30CA\u30D3\u30A2\u30F3\u3060\u3088\u3002"}
                </div>
                ${disc ? `
                      <div style="font-size:12px;color:#7a5c44;">\u{1F4CD} \u304A\u6C17\u306B\u5165\u308A\uFF1A${n.favoriteSpot}</div>
                      <button type="button" class="btn btn-cream btn-sm" data-cry="${n.traits.soundType}" style="margin-top:6px;">
                        \u{1F50A} \u306A\u304D\u3054\u3048\uFF1A${SOUND_TYPE_LABELS[n.traits.soundType]}
                      </button>
                    ` : ""}
              </div>
            `;
        }).join("")}
        </div>
      `;
      } else if (this.encyclopediaTab === "badges") {
        bodyHtml = `
        <div class="card-grid">
          ${BADGES.map((b) => {
          const got = save.badges.includes(b.id);
          const dt = save.badgeDates?.[b.id];
          return `
              <div class="item-card" style="opacity:${got ? 1 : 0.72};">
                <div style="font-size:30px;">${got ? b.icon : "\u{1F512}"}</div>
                <div style="font-size:15.5px;font-weight:800;">${b.name}</div>
                <div style="font-size:12.5px;color:#6b5542;">${got ? b.description : `\u{1F4A1} \u30D2\u30F3\u30C8\uFF1A${b.hint}`}</div>
                ${got ? `<div style="font-size:11.5px;color:#2a8551;font-weight:700;">\u{1F5D3}\uFE0F \u7372\u5F97\u65E5\uFF1A${dt || "\u3053\u308C\u307E\u3067\u306B\u3042\u3064\u3081\u305F\u3088"}</div>` : ""}
              </div>
            `;
        }).join("")}
        </div>
      `;
      } else {
        bodyHtml = `
        <div style="background:#eef7f2;border:2px solid #b5dec6;border-radius:14px;padding:10px 14px;font-size:13px;margin-bottom:14px;line-height:1.5;">
          <strong>\u{1F4D8} \u3042\u305D\u3073\u306E\u3075\u308A\u8FD4\u308A\uFF08\u304A\u3068\u306A\u306E\u65B9\u5411\u3051\u30FB\u5168${GAMES.length}\u7A2E\u985E\uFF09</strong><br>
          \u3053\u308C\u307E\u3067\u306B\u53D6\u308A\u7D44\u3093\u3060\u56DE\u6570\u3084\u30D9\u30B9\u30C8\u8A18\u9332\u3092\u78BA\u8A8D\u3067\u304D\u307E\u3059\u3002\u5F97\u610F\u30FB\u4E0D\u5F97\u610F\u3092\u5224\u5B9A\u3059\u308B\u3082\u306E\u3067\u306F\u306A\u304F\u3001\u300C\u697D\u3057\u304F\u6311\u6226\u3057\u305F\u8DB3\u3042\u3068\u300D\u3068\u3057\u3066\u3054\u89A7\u304F\u3060\u3055\u3044\u3002
        </div>
        <div class="card-grid">
          ${GAMES.map((g) => {
          const rec = save.records[g.id];
          const land = getLand(g.landId);
          return `
              <div class="item-card">
                <div style="font-size:11.5px;font-weight:800;color:${land.color};">${land.name} \uFF5C ${g.domain}</div>
                <div style="font-size:15.5px;font-weight:800;">${g.selectionNo ? `<span class="sel-badge">No.${g.selectionNo}</span>` : ""}\u{1F3AE} ${g.name}</div>
                <div style="font-size:13px;color:#5c4736;">
                  \u6311\u6226\u56DE\u6570\uFF1A<strong>${rec?.playCount ?? 0}</strong> \u56DE<br>
                  \u30D9\u30B9\u30C8\u8A18\u9332\uFF1A<strong>${rec?.bestScore ?? 0}</strong> \u70B9\uFF08Lv.${rec?.bestLevel ?? "-"}\uFF09<br>
                  \u3055\u3044\u3054\u306B\u904A\u3093\u3060\u65E5\uFF1A${rec?.lastPlayedDate || "\u307E\u3060"}
                </div>
              </div>
            `;
        }).join("")}
        </div>
      `;
      }
      this.root.innerHTML = `
      <div class="modal-backdrop">
        <div class="panel modal-panel">
          <div class="modal-header">
            <h2>\u{1F4D6} \u56F3\u9451\u30FB\u3042\u305D\u3073\u306E\u8A18\u9332</h2>
            <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
              <button type="button" class="btn btn-coral btn-sm" id="btn-encyc-to-mg">\u{1F4DA} \u30DF\u30CB\u30B2\u30FC\u30E0\u56F3\u9451</button>
              <button type="button" class="btn btn-cream btn-sm" id="btn-close-encyc">\u2715 \u3068\u3058\u308B</button>
            </div>
          </div>
          <div class="modal-body">
            <div class="tabs-bar">
              <button type="button" class="tab-btn${this.encyclopediaTab === "navians" ? " active" : ""}" data-tab="navians">\u{1F43E} \u30CA\u30D3\u30A2\u30F3\u56F3\u9451</button>
              <button type="button" class="tab-btn${this.encyclopediaTab === "badges" ? " active" : ""}" data-tab="badges">\u{1F3C5} \u30D0\u30C3\u30B8\u56F3\u9451 (${save.badges.length}/${BADGES.length})</button>
              <button type="button" class="tab-btn${this.encyclopediaTab === "records" ? " active" : ""}" data-tab="records">\u{1F4CA} \u3042\u305D\u3073\u306E\u8A18\u9332</button>
            </div>
            ${bodyHtml}
          </div>
        </div>
      </div>
    `;
      this.root.querySelector("#btn-close-encyc")?.addEventListener("click", () => {
        audio.playPop();
        this.openScreen("park");
      });
      this.root.querySelector("#btn-encyc-to-mg")?.addEventListener("click", () => {
        audio.playPop();
        this.openScreen("minigame-encyclopedia");
      });
      this.root.querySelectorAll("[data-stage-filter]").forEach((btn) => {
        btn.addEventListener("click", () => {
          audio.playPop();
          this.encycStageFilter = btn.getAttribute("data-stage-filter");
          this.render();
        });
      });
      this.root.querySelectorAll("[data-tab]").forEach((btn) => {
        btn.addEventListener("click", () => {
          audio.playPop();
          this.encyclopediaTab = btn.getAttribute("data-tab");
          this.render();
        });
      });
      this.root.querySelectorAll("[data-cry]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const cry = btn.getAttribute("data-cry");
          audio.playNavianCry(cry);
        });
      });
    }
  };

  // src/main.ts
  async function boot() {
    const saveManager = new SaveManager();
    const parkScene = new ParkScene();
    const uiRoot = document.getElementById("ui-overlay");
    let uiController;
    const updateWindowHandle = () => {
      const save = saveManager.getData();
      const screen = uiController ? uiController.getScreen() : "title";
      window.game = {
        state: {
          screen: screen === "title" ? "title" : "playing",
          uiScreen: screen,
          festivalActive: screen === "festival",
          festivalMusicPlaying: audio.isFestivalMusicPlaying(),
          score: save.points,
          points: save.points,
          acorns: save.glowingAcorns,
          naviCoins: save.glowingAcorns,
          parkTime: save.parkTime,
          selectedLand: uiController ? uiController.getSelectedLand() : null,
          discoveredNavians: saveManager.getDiscoveredCount(),
          builtCount: saveManager.getBuiltCount()
        },
        sim(seconds) {
          const steps = Math.max(1, Math.round(seconds * 60));
          const dt = seconds / steps;
          for (let i = 0; i < steps; i++) {
            parkScene.stepSimulation(dt);
          }
        },
        pause() {
          parkScene.scene.pause();
        },
        resume() {
          parkScene.scene.resume();
        },
        openLand(landId) {
          uiController.openLand(landId);
        },
        openScreen(scr) {
          uiController.openScreen(scr);
        },
        startGame(gameId, level = 1) {
          uiController.startMiniGame(gameId, level, false);
        },
        openFestival() {
          uiController.openFestival();
        },
        closeFestival() {
          uiController.closeFestival(false);
        },
        launchFirework() {
          parkScene.launchFirework();
          audio.playFireworkChime();
        },
        setParkTime(time) {
          saveManager.setParkTime(time);
          audio.setFestivalMusic(time === "night");
          updateWindowHandle();
        }
      };
    };
    parkScene.setCallbacks({
      getSave: () => saveManager.getData(),
      onSelectLand: (landId) => {
        if (uiController.getScreen() === "park" || uiController.getScreen() === "land") {
          uiController.openLand(landId);
        }
      },
      onPetNavian: (navianId) => {
        const hearts = saveManager.petNavian(navianId);
        const def = getNavianById(navianId);
        if (def) {
          const isFest = uiController.getScreen() === "festival" || saveManager.getData().parkTime === "night";
          uiController.showToast(
            isFest ? `\u2728 ${def.emoji} ${def.name}\u304C\u30D5\u30A7\u30B9\u30C6\u30A3\u30D0\u30EB\u3067\u304A\u795D\u3044\u3057\u3066\u308B\u3088\uFF01\uFF08\u306A\u304B\u3088\u3057 \u2665${hearts}\uFF09` : `\u{1F496} ${def.name}\u304C\u3088\u308D\u3053\u3093\u3067\u3044\u308B\u3088\uFF01\uFF08\u306A\u304B\u3088\u3057 \u2665${hearts}\uFF09`
          );
        }
      },
      onOpenFestival: () => {
        if (uiController.getScreen() === "park" || uiController.getScreen() === "land") {
          uiController.openFestival();
        }
      }
    });
    uiController = new UIController(uiRoot, saveManager, parkScene, updateWindowHandle);
    const game = new phaser_global_shim_default.Game({
      type: phaser_global_shim_default.AUTO,
      parent: "phaser-container",
      width: window.innerWidth,
      height: window.innerHeight,
      backgroundColor: "#234936",
      scale: {
        mode: phaser_global_shim_default.Scale.RESIZE,
        autoCenter: phaser_global_shim_default.Scale.CENTER_BOTH
      },
      render: {
        mipmapFilter: "LINEAR_MIPMAP_LINEAR",
        antialias: true
      },
      scene: [parkScene]
    });
    game.canvas?.addEventListener("webglcontextlost", (e) => {
      e.preventDefault();
    });
    window.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        const scr = uiController.getScreen();
        if (scr === "festival") {
          audio.playPop();
          uiController.closeFestival(false);
        } else if (scr === "land" || scr === "build" || scr === "encyclopedia" || scr === "minigame-encyclopedia" || scr === "game-select") {
          audio.playPop();
          uiController.openScreen("park");
        }
      }
    });
    audio.init(false);
    uiController.render();
    updateWindowHandle();
    const hydrated = await saveManager.hydrate();
    audio.setMuted(hydrated.muted);
    audio.setFestivalMusic(hydrated.parkTime === "night");
    parkScene.syncFromSave(hydrated);
    updateWindowHandle();
  }
  boot();
})();
