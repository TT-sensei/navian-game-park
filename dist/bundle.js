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
  var NAVIAN_COLORS = ["あか", "あお", "みどり", "きいろ", "むらさき", "ピンク"];
  var NAVIAN_HORN_COLORS = ["あか", "きいろ", "しろ"];
  var NAVIAN_HORNS = [0, 1, 2];
  var NAVIAN_EARS = ["大きい", "小さい", "なし"];
  var NAVIAN_TAILS = ["しま模様", "まるい", "長い", "なし"];
  var NAVIAN_SHAPES = ["丸型", "とがり", "ふっくら"];
  var NAVIAN_PATTERNS = ["none", "spots", "stripes", "star"];
  var NAVIAN_COLOR_PALETTE = {
    あか: { fill: "#eb5959", dark: "#c43b3b", light: "#ff8a8a", belly: "#ffe0e0" },
    あお: { fill: "#4a99eb", dark: "#2c72bd", light: "#82c0ff", belly: "#dcf0ff" },
    みどり: { fill: "#4ab874", dark: "#2d8a51", light: "#84db9e", belly: "#dffae8" },
    きいろ: { fill: "#f4c23d", dark: "#c99318", light: "#ffe082", belly: "#fff5d1" },
    むらさき: { fill: "#9c6de0", dark: "#7246b5", light: "#c3a1f7", belly: "#eee3ff" },
    ピンク: { fill: "#f075ad", dark: "#c44982", light: "#ffa8cf", belly: "#ffe3f0" }
  };
  var HORN_COLOR_HEX = {
    あか: "#e84848",
    きいろ: "#ffd154",
    しろ: "#fff4dc"
  };
  var SOUND_TYPE_LABELS = {
    bell: "チリン♪（すず）",
    boing: "ビヨーン♪（はずみ）",
    chirp: "ピピッ♪（ことり）",
    flute: "ホー♪（ふえ）",
    marimba: "ポコポコ♪（もっきん）",
    bubble: "ポワワン♪（あわ）",
    harp: "ポロロン♪（ハープ）",
    drum: "トントン♪（たいこ）"
  };
  var NAVIANS = [
    {
      id: "morimofu",
      name: "モリモフ",
      emoji: "🐸",
      landId: "mitsukeru",
      sheetFrame: 0,
      uiIcon: "assets/ui/navian_0.png",
      title: "葉っぱみみの森の子",
      description: "ふかふかの緑の毛と大きな葉っぱ耳がチャームポイント。森でキラキラのナビコインを集めるのが大好き！",
      favoriteSpot: "みつける森のひなた",
      traits: {
        mainColor: "みどり",
        horns: 0,
        hornColor: "きいろ",
        ears: "大きい",
        tail: "まるい",
        wings: false,
        bodyShape: "ふっくら",
        soundType: "boing",
        specialty: "おつかい",
        pattern: "spots"
      }
    },
    {
      id: "kinopiko",
      name: "キノピコ",
      emoji: "🍄",
      landId: "mitsukeru",
      sheetFrame: 1,
      uiIcon: "assets/ui/navian_1.png",
      title: "みずたまキノコ妖精",
      description: "かくれんぼが大得意な小さなキノコのナビアン。見つけてもらうとうれしくてぴょんぴょん跳ねるよ。",
      favoriteSpot: "森のアスレチックの下",
      traits: {
        mainColor: "あか",
        horns: 2,
        hornColor: "しろ",
        ears: "なし",
        tail: "なし",
        wings: false,
        bodyShape: "丸型",
        soundType: "marimba",
        specialty: "かくれんぼ",
        pattern: "spots"
      }
    },
    {
      id: "runebee",
      name: "ルーンビー",
      emoji: "🦉",
      landId: "oboeru",
      sheetFrame: 2,
      uiIcon: "assets/ui/navian_2.png",
      title: "ものしりルーンフクロウ",
      description: "おなかの宝石に古い記憶をしまっているフクロウのナビアン。夜になると宝石がやさしく光るよ。",
      favoriteSpot: "記憶の塔のてっぺん",
      traits: {
        mainColor: "むらさき",
        horns: 2,
        hornColor: "きいろ",
        ears: "小さい",
        tail: "なし",
        wings: true,
        bodyShape: "ふっくら",
        soundType: "flute",
        specialty: "変身",
        pattern: "star"
      }
    },
    {
      id: "sunatchi",
      name: "スナッチ",
      emoji: "🦊",
      landId: "oboeru",
      sheetFrame: 3,
      uiIcon: "assets/ui/navian_3.png",
      title: "金色の砂ぎつね",
      description: "しま模様のしっぽで遺跡の砂にお絵かきをするキツネのナビアン。じつは甘えんぼう。",
      favoriteSpot: "おぼえる遺跡の石段",
      traits: {
        mainColor: "きいろ",
        horns: 0,
        hornColor: "あか",
        ears: "大きい",
        tail: "しま模様",
        wings: false,
        bodyShape: "とがり",
        soundType: "chirp",
        specialty: "おつかい",
        pattern: "stripes"
      }
    },
    {
      id: "hagurun",
      name: "ハグルン",
      emoji: "🐱",
      landId: "hirameki",
      sheetFrame: 4,
      uiIcon: "assets/ui/navian_4.png",
      title: "歯車くびわの子ねこ",
      description: "首の小さな歯車がカチコチ回ると、すごいひらめきが浮かぶらしい！おもちゃ修理のお手伝いが好き。",
      favoriteSpot: "発明工房のまえ",
      traits: {
        mainColor: "あお",
        horns: 1,
        hornColor: "きいろ",
        ears: "小さい",
        tail: "しま模様",
        wings: false,
        bodyShape: "丸型",
        soundType: "marimba",
        specialty: "おつかい",
        pattern: "stripes"
      }
    },
    {
      id: "pikarin",
      name: "ピカリン",
      emoji: "🌟",
      landId: "hirameki",
      sheetFrame: 5,
      uiIcon: "assets/ui/navian_5.png",
      title: "ほしぞらクリスタル",
      description: "ぷるぷる透きとおった体の中に小さな星がうかんでいるよ。うれしいとぽわっと明るく光る！",
      favoriteSpot: "セントラル広場の噴水",
      traits: {
        mainColor: "きいろ",
        horns: 1,
        hornColor: "しろ",
        ears: "なし",
        tail: "なし",
        wings: true,
        bodyShape: "とがり",
        soundType: "bell",
        specialty: "変身",
        pattern: "star"
      }
    },
    {
      id: "fuwarin",
      name: "フワリン",
      emoji: "🐰",
      landId: "ugokasu",
      sheetFrame: 6,
      uiIcon: "assets/ui/navian_6.png",
      title: "くもばねウサギ",
      description: "背中の小さな雲の羽根でふわっとジャンプ！風の向きを読むのがじょうずだよ。",
      favoriteSpot: "空中庭園の花アーチ",
      traits: {
        mainColor: "ピンク",
        horns: 0,
        hornColor: "しろ",
        ears: "大きい",
        tail: "まるい",
        wings: true,
        bodyShape: "丸型",
        soundType: "chirp",
        specialty: "すばしっこい",
        pattern: "none"
      }
    },
    {
      id: "kazemaru",
      name: "カゼマル",
      emoji: "🐲",
      landId: "ugokasu",
      sheetFrame: 7,
      uiIcon: "assets/ui/navian_7.png",
      title: "かざぐるまミニ竜",
      description: "長いしっぽをクルクル回しながら走る元気なちびドラゴン。橋をわたるのが大好き。",
      favoriteSpot: "うごきの島の木の橋",
      traits: {
        mainColor: "みどり",
        horns: 2,
        hornColor: "あか",
        ears: "小さい",
        tail: "長い",
        wings: true,
        bodyShape: "とがり",
        soundType: "drum",
        specialty: "すばしっこい",
        pattern: "stripes"
      }
    },
    {
      id: "pieron",
      name: "ピエロン",
      emoji: "🧸",
      landId: "kirikae",
      sheetFrame: 8,
      uiIcon: "assets/ui/navian_8.png",
      title: "ほしぼうしクマちゃん",
      description: "赤い角がじまんのサーカスぐま。みんなを笑顔にするのが一番のしあわせ！",
      favoriteSpot: "大サーカステントの前",
      traits: {
        mainColor: "あか",
        horns: 2,
        hornColor: "あか",
        ears: "小さい",
        tail: "まるい",
        wings: false,
        bodyShape: "ふっくら",
        soundType: "drum",
        specialty: "すばしっこい",
        pattern: "star"
      }
    },
    {
      id: "tamakoro",
      name: "タマコロ",
      emoji: "👾",
      landId: "kirikae",
      sheetFrame: 9,
      uiIcon: "assets/ui/navian_9.png",
      title: "きらきら玉のりスライム",
      description: "星もようのピンクの体で玉あそびをする陽気なナビアン。テンポよくはずむのが得意だよ。",
      favoriteSpot: "きりかえサーカスの芝生",
      traits: {
        mainColor: "ピンク",
        horns: 1,
        hornColor: "きいろ",
        ears: "なし",
        tail: "長い",
        wings: false,
        bodyShape: "丸型",
        soundType: "boing",
        specialty: "変身",
        pattern: "star"
      }
    },
    {
      id: "sherina",
      name: "シェリーナ",
      emoji: "🦦",
      landId: "oto",
      sheetFrame: 10,
      uiIcon: "assets/ui/navian_10.png",
      title: "真珠貝のラッコさん",
      description: "ピンクの貝がらをたいせつに抱えているラッコのナビアン。貝がらを鳴らして合図するよ。",
      favoriteSpot: "おともの海の砂浜",
      traits: {
        mainColor: "あお",
        horns: 0,
        hornColor: "しろ",
        ears: "小さい",
        tail: "長い",
        wings: false,
        bodyShape: "ふっくら",
        soundType: "bubble",
        specialty: "音",
        pattern: "spots"
      }
    },
    {
      id: "merodin",
      name: "メロディン",
      emoji: "🪼",
      landId: "oto",
      sheetFrame: 11,
      uiIcon: "assets/ui/navian_11.png",
      title: "おんぷクラゲ",
      description: "ゆらゆら浮かびながらきれいなハープみたいな音をかなでるよ。星あかりの夜に会えるとラッキー！",
      favoriteSpot: "音楽堂のまわり",
      traits: {
        mainColor: "むらさき",
        horns: 1,
        hornColor: "あか",
        ears: "なし",
        tail: "しま模様",
        wings: true,
        bodyShape: "丸型",
        soundType: "harp",
        specialty: "音",
        pattern: "none"
      }
    }
  ];
  function getNaviansByLand(landId) {
    if (landId === "plaza") return NAVIANS.slice(0, 4);
    return NAVIANS.filter((n) => n.landId === landId);
  }
  function getNavianById(id) {
    return NAVIANS.find((n) => n.id === id);
  }
  function formatTraitBadges(traits) {
    return [
      `いろ：${traits.mainColor}`,
      traits.horns === 0 ? "角：なし" : `角：${traits.horns}本`,
      `耳：${traits.ears}`,
      `しっぽ：${traits.tail}`,
      traits.wings ? "羽：あり" : "羽：なし",
      `形：${traits.bodyShape}`
    ];
  }
  function createRandomTraits(overrides = {}) {
    const pick5 = (arr) => arr[Math.floor(Math.random() * arr.length)];
    const sounds = ["bell", "boing", "chirp", "flute", "marimba", "bubble", "harp", "drum"];
    return {
      mainColor: pick5(NAVIAN_COLORS),
      horns: pick5(NAVIAN_HORNS),
      hornColor: pick5(NAVIAN_HORN_COLORS),
      ears: pick5(NAVIAN_EARS),
      tail: pick5(NAVIAN_TAILS),
      wings: Math.random() < 0.5,
      bodyShape: pick5(NAVIAN_SHAPES),
      soundType: pick5(sounds),
      specialty: "かくれんぼ",
      pattern: pick5(NAVIAN_PATTERNS),
      expression: "happy",
      ...overrides
    };
  }

  // src/data/buildings.ts
  var BUILDINGS = [
    {
      id: "monster-playhouse",
      landId: "plaza",
      name: "モンスターのおうち",
      description: "ナビアンたちがのんびり遊ぶキノコ屋根のおうち。レベルアップすると遊びに来るナビアンが増えるよ！",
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
      name: "きらめき噴水",
      description: "セントラル広場のシンボル。星あかりフェスティバルの夜にはキラキラと幻想的に光り輝きます。",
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
      name: "モンスター図書館",
      description: "発見したナビアンのひみつがたっぷりつまった小さな図書館。広場がいっそうにぎやかに！",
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
      name: "森のアスレチック",
      description: "大きな木の上にできたツリーハウスとつり橋。モリモフやキノピコのお気に入りスポット！",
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
      name: "記憶の塔",
      description: "てっぺんの結晶がやさしく光る古代の塔。夕方や夜になると遺跡を美しく照らします。",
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
      name: "発明工房",
      description: "大きな歯車とガラスのドームが自慢の工房。ハグルンとピカリンが新しいおもちゃを作っているよ。",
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
      name: "空中庭園",
      description: "パステル色の花のアーチと小さな風車が回る、夢みたいなうごきの島の庭園。",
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
      name: "大サーカステント",
      description: "赤とクリーム色のしましまテント！星のかざりがゆれて、楽しいショーがはじまるよ。",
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
      name: "音楽堂",
      description: "真珠みたいにきらめく大きな貝がらの音楽堂。海のナビアンたちがすてきな合奏をしてくれます。",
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
      name: "セントラル広場",
      subtitle: "案内所・建設・みんなの広場",
      description: "パークのまんなかにある花いっぱいの広場。モンスターのおうちや、きらめき噴水にナビアンたちが集まります。",
      color: "#e6a23c",
      mapX: 1024,
      mapY: 512,
      zoom: 1.45
    },
    {
      id: "mitsukeru",
      name: "みつける森",
      subtitle: "視覚探索・形の認識",
      description: "キラキラ光るキノコや木の実がいっぱいのふしぎな森。よく見てお宝を見つけよう！",
      color: "#3aa667",
      mapX: 1024,
      mapY: 185,
      zoom: 1.75,
      materialId: "forest-leaf",
      materialName: "森のリーフ",
      materialIcon: "🍃"
    },
    {
      id: "oboeru",
      name: "おぼえる遺跡",
      subtitle: "記憶・順序・位置",
      description: "金色の石柱がならぶ古代の遺跡。光るルーンの順番をしっかり覚えてみよう！",
      color: "#d49a2a",
      mapX: 1680,
      mapY: 315,
      zoom: 1.75,
      materialId: "ruin-stone",
      materialName: "遺跡の結晶",
      materialIcon: "💎"
    },
    {
      id: "hirameki",
      name: "ひらめき工房",
      subtitle: "推理・規則・分類",
      description: "歯車と星のかけらが集まる発明の広場。きまりを見つけて仲間分けしよう！",
      color: "#d97538",
      mapX: 1660,
      mapY: 745,
      zoom: 1.75,
      materialId: "workshop-gear",
      materialName: "ひらめき歯車",
      materialIcon: "⚙️"
    },
    {
      id: "ugokasu",
      name: "うごきの島",
      subtitle: "空間認知・操作",
      description: "きれいな水のうえにうかぶ緑の島。くるくる回して道をつなげてみよう！",
      color: "#2e9bd6",
      mapX: 1015,
      mapY: 840,
      zoom: 1.75,
      materialId: "sky-feather",
      materialName: "そらの羽根",
      materialIcon: "🪽"
    },
    {
      id: "kirikae",
      name: "きりかえサーカス",
      subtitle: "注意・抑制・切り替え",
      description: "カラフルな旗がゆれるたのしいサーカス広場。ルールに合わせてすばやく判断しよう！",
      color: "#e05872",
      mapX: 365,
      mapY: 680,
      zoom: 1.75,
      materialId: "circus-star",
      materialName: "サーカスの星",
      materialIcon: "🎪"
    },
    {
      id: "oto",
      name: "おともの海",
      subtitle: "聴覚・リズム・記憶",
      description: "パステル色の貝がらが歌うおだやかな入り江。耳をすませてリズムをまねしてみよう！",
      color: "#7f62d9",
      mapX: 415,
      mapY: 245,
      zoom: 1.75,
      materialId: "sea-pearl",
      materialName: "うみの真珠",
      materialIcon: "🐚"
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
    morimofu: ["ビヨーン♪ ランタンあったかいね！", "みんなといっしょで ぽかぽか〜！"],
    kinopiko: ["ポコポコ♪ ほしのおまつりだー！", "キラキラで かくれんぼわすれちゃう！"],
    runebee: ["ホー♪ おなかの宝石も光ってるよ✨", "すてきな星あかりの夜だね！"],
    sunatchi: ["ピピッ♪ 花火みたいにキラキラ〜！", "わーい！みんなと輪になって踊ろう！"],
    hagurun: ["ポコポコ♪ すごい音楽がひらめいた！", "噴水がピカピカで わくわくするね！"],
    pikarin: ["チリン♪ ほしぞらと おそろいだよ✨", "きらきら噴水 だいすき〜！"],
    fuwarin: ["ピピッ♪ ふわっと星までとべそう！", "ランタンといっしょに ぴょんぴょん♪"],
    kazemaru: ["トントン♪ たいこみたいに元気いっぱい！", "おまつりだー！みんなでかけっこしよう！"],
    pieron: ["トントン♪ 今夜はとくべつなショーだよ！", "みんなが笑顔で いちばんうれしい！"],
    tamakoro: ["ビヨーン♪ ぽよんと星までジャンプ！", "キラキラ花火 もういっかい見たいな！"],
    sherina: ["ポワワン♪ すてきなメロディだね〜！", "噴水のお水が 宝石みたいに光ってるよ！"],
    merodin: ["ポロロン♪ 星あかりのハープを奏でよう✨", "今夜の音楽 とってもロマンチックだね♪"]
  };
  var DAY_NAVIAN_LINES = [
    "わーい！なでてくれてありがとう💖",
    "いっしょに遊ぼうね〜♪",
    "パークって たのしいね✨"
  ];
  var ParkScene = class extends phaser_global_shim_default.Scene {
    cb;
    buildingVisuals = /* @__PURE__ */ new Map();
    navians = [];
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
      this.load.spritesheet("navians", "assets/sprites/navians_sheet_4x4.png", {
        frameWidth: 512,
        frameHeight: 512
      });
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
          vis.starsText.setText("★".repeat(lv));
        }
      }
      this.syncNavians(save);
      this.applyParkTime(save.parkTime, save);
    }
    syncNavians(save) {
      const existingIds = new Set(this.navians.map((n) => n.id));
      const activeIds = /* @__PURE__ */ new Set(["morimofu", "pikarin", "fuwarin", "sherina", "pieron"]);
      for (const n of NAVIANS) {
        if (save.navians[n.id]?.discovered) activeIds.add(n.id);
      }
      for (const def of NAVIANS) {
        if (!activeIds.has(def.id) || existingIds.has(def.id)) continue;
        const land = LANDS.find((l) => l.id === def.landId) ?? LANDS[0];
        const nearPlaza = def.id === "morimofu" || def.id === "pikarin";
        const homeX = nearPlaza ? 945 + (Math.random() - 0.5) * 180 : land.mapX + (Math.random() - 0.5) * 140;
        const homeY = nearPlaza ? 520 + (Math.random() - 0.5) * 80 : land.mapY + (Math.random() - 0.5) * 80;
        const glow = this.add.image(homeX, homeY - 12, "soft-glow").setScale(0.75).setTint(16773288).setBlendMode(phaser_global_shim_default.BlendModes.ADD).setDepth(7.5).setAlpha(0);
        const baseScale = 0.185;
        const sprite = this.add.sprite(homeX, homeY, "navians", def.sheetFrame).setOrigin(0.5, 0.85).setScale(baseScale).setDepth(9).setInteractive({ useHandCursor: true });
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
      }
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
      const lines = isNight ? FESTIVAL_NAVIAN_LINES[wn.id] ?? ["キラキラだね〜✨"] : DAY_NAVIAN_LINES;
      const msg = lines[Math.floor(Math.random() * lines.length)];
      this.showNavianSpeechBubble(wn.sprite.x, wn.sprite.y - 66, `${def?.emoji ?? "✨"} ${msg}`, isNight);
      const emojis = isNight ? ["💖", "✨", "⭐", "🎵", "🌟"] : ["💖", "✨", "🎵"];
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
        const star = this.add.text(vis.sprite.x, vis.sprite.y - 25, "✨", { fontSize: "20px" }).setOrigin(0.5).setDepth(22);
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
    // === みつける森（視覚探索・形の認識）: 01〜04 ===
    {
      id: "navian-hunter",
      selectionNo: "01",
      landId: "mitsukeru",
      name: "ナビアン・ハンター",
      description: "たくさんのナビアンから 特徴をたよりに探しだそう！",
      howToPlay: "うえの「おだい」に合うナビアン（角の本数・羽・しっぽ・色・形など）をよく観察してタップしよう！まちがえてもヒントが出るよ。",
      adultNote: "【視覚探索・特徴弁別】似ている妨害刺激の中から、色・角・羽・しっぽ・形などの視覚特徴（単一〜複合条件）を手がかりに目標を探し出す課題です。",
      domain: "視覚探索",
      difficultyDescs: [
        "Lv.1：6ひきの大きなナビアンから 1つの特徴でさがす",
        "Lv.2：9ひきの中から 2ひきさがそう",
        "Lv.3：12ひき・よく似たそっくりナビアンが登場！",
        "Lv.4：2つの特徴を組み合わせてさがそう（例：青くて羽あり）",
        "Lv.5：16ひき・向きや傾きもかわる複合チャレンジ！"
      ],
      basePoints: 20,
      materialId: "forest-leaf",
      hasTimeBonus: false
    },
    {
      id: "kakure-navian",
      selectionNo: "02",
      landId: "mitsukeru",
      name: "かくれナビアン",
      description: "草むらから一部だけ見えるナビアンを見ぬこう！",
      howToPlay: "しげみや木のうしろに かくれたナビアンはだれかな？耳・しっぽ・目・羽などの手がかりをよく見て、下のナビアンからえらんでね！",
      adultNote: "【形態認識・図地弁別】一部が遮蔽された姿や重なり合った図から、全体像を推測・識別するビジョントレーニング課題です。",
      domain: "視覚探索",
      difficultyDescs: [
        "Lv.1：半分くらい見えているナビアンを3択からさがす",
        "Lv.2：4択・耳や角を手がかりに見つけよう",
        "Lv.3：しっぽだけ・目だけ・羽だけから見ぬこう！",
        "Lv.4：2ひきがかさなって隠れているよ！2ひきとも当てよう",
        "Lv.5：6択・かさなった2ひきを見ぬく達人チャレンジ！"
      ],
      basePoints: 20,
      materialId: "forest-leaf",
      hasTimeBonus: false
    },
    {
      id: "navian-line-chase",
      selectionNo: "03",
      landId: "mitsukeru",
      name: "ナビアン・ラインチェイス",
      description: "まじわる線を目でおいかけて ゴールを当てよう！",
      howToPlay: "うえの「この子！」マークのナビアンから伸びている線を目でたどって、つながっている下のゴールをタップしよう！",
      adultNote: "【眼球運動・視覚追跡】交差する曲線を視線で追い続けることで、滑らかな追従性眼球運動と注意の持続を促す課題です。",
      domain: "視覚探索",
      difficultyDescs: [
        "Lv.1：3本のやさしい線（交差すくなめ）",
        "Lv.2：4本の線・交差がふえてくるよ",
        "Lv.3：4本のくねくね線＋そっくりゴール！",
        "Lv.4：5本の線＋まぎらわしい枝わかれ登場！",
        "Lv.5：5本のくねくね大交差チャレンジ！"
      ],
      basePoints: 22,
      materialId: "forest-leaf",
      hasTimeBonus: false
    },
    {
      id: "navian-change",
      selectionNo: "04",
      landId: "mitsukeru",
      name: "ナビアン・チェンジ",
      description: "へんしんして すがたが変わったナビアンを見つけよう！",
      howToPlay: "ならんだナビアンたちを数秒間おぼえよう。カーテンのあと、色・角・羽・耳・しっぽ・表情や場所が変わったナビアンをタップしてね！",
      adultNote: "【視覚記憶・変化検出】複数個体の視覚特徴を一時的に保持し、再提示された場面から細部の変化を検出する課題です。",
      domain: "視覚記憶",
      difficultyDescs: [
        "Lv.1：3ひき・色や羽の大きな変化を見つける",
        "Lv.2：4ひき・角の数や羽の変化を見つける",
        "Lv.3：5ひき・耳やしっぽ・表情の変化を見つける",
        "Lv.4：6ひき・場所の入れかわりも登場！",
        "Lv.5：6ひき・細かい変化をすばやく見ぬく！"
      ],
      basePoints: 22,
      materialId: "forest-leaf",
      hasTimeBonus: false
    },
    {
      id: "navian-dark-explore",
      selectionNo: "13",
      landId: "mitsukeru",
      name: "ナビアン・暗闇探検",
      description: "暗やみの洞窟で 一瞬だけ光るライトのなかのナビアンをおぼえよう！",
      howToPlay: "暗い洞窟をライトが一瞬だけ照らすよ！どのナビアンがどこにいたか・なんびきいたかをしっかりおぼえて答えてね。",
      adultNote: "【瞬間的視覚記憶・注意の集中】短時間の閃光・スポットライト提示で得られた空間位置や数・色の情報を保持し再生する課題です。",
      domain: "視覚記憶",
      difficultyDescs: [
        "Lv.1：6マスの洞窟・ひろいライトでゆったり確認（2〜3ひき）",
        "Lv.2：6マスの洞窟・すこしはやいフラッシュ（3〜4ひき）",
        "Lv.3：9マスの洞窟・うごくスポットライトで観察！（4ひき）",
        "Lv.4：9マスの洞窟・ちいさなライト＆色ごとの数クイズ（5ひき）",
        "Lv.5：12マスの大洞窟・一瞬のスポットライト探検！（6ひき）"
      ],
      basePoints: 24,
      materialId: "forest-leaf",
      hasTimeBonus: false
    },
    // === おぼえる遺跡（記憶・ワーキングメモリ）: 05〜06, 14 ===
    {
      id: "hikari-navian",
      selectionNo: "05",
      landId: "oboeru",
      name: "光のナビアン",
      description: "光ってうたったナビアンの順番を再現しよう！",
      howToPlay: "ナビアンたちが順番に光ってなきごえを出すよ。よく見て聴いて、おなじ順番でタップしよう！Lv.5は「ぎゃく順」に挑戦！",
      adultNote: "【視空間・聴覚系列記憶】位置・姿・固有音の順番を一時的に保持して再生する課題です。Lv.5では逆唱（ワーキングメモリ操作）に取り組みます。",
      domain: "視覚記憶",
      difficultyDescs: [
        "Lv.1：4ひき・3つの順番をおぼえる（ゆったり）",
        "Lv.2：4ひき・4つの順番をおぼえる",
        "Lv.3：6ひき・4つの順番をおぼえる",
        "Lv.4：6ひき・5つの順番をおぼえる",
        "Lv.5：6ひき・さいごから前へ「ぎゃく順」で答える！"
      ],
      basePoints: 22,
      materialId: "ruin-stone",
      hasTimeBonus: false
    },
    {
      id: "navian-otsukai",
      selectionNo: "06",
      landId: "oboeru",
      name: "ナビアンのおつかい",
      description: "ナビアンにたのまれたアイテムをおぼえて集めよう！",
      howToPlay: "ナビアンが「赤い実を2こ」などとおつかいをたのむよ。フィールドからタップしてかごに入れ、ナビアンにわたそう！",
      adultNote: "【言語・視覚ワーキングメモリ】複数の指示（種類と個数）を記憶しながら選択行動を行う課題です。高レベルでも「メモを見る」補助が使えます。",
      domain: "視覚記憶",
      difficultyDescs: [
        "Lv.1：1しゅるいのおつかい（メモを見ながらOK）",
        "Lv.2：2しゅるいのおつかい（メモを見ながらOK）",
        "Lv.3：2しゅるい・メモをかくしておつかい！（ちら見OK）",
        "Lv.4：3しゅるい・メモをかくしておつかい！",
        "Lv.5：3しゅるい・たくさん集める達人おつかい！"
      ],
      basePoints: 22,
      materialId: "ruin-stone",
      hasTimeBonus: false
    },
    {
      id: "navian-room-memory",
      selectionNo: "14",
      landId: "oboeru",
      name: "ナビアン・お部屋の記憶",
      description: "とびらが閉まってひらいたあと、お部屋のどこが変わったか見つけよう！",
      howToPlay: "お部屋の中にある物やナビアンの場所をよく見てね。とびらが閉まってひらいたとき、消えたもの・動いたもの・変わった子をタップしよう！",
      adultNote: "【空間記憶・変化検出】部屋の中の複数アイテムとキャラクターの配置を記憶し、再提示後の変化（消失・移動・置換・特徴変化）を検出する課題です。",
      domain: "視覚記憶",
      difficultyDescs: [
        "Lv.1：6か所のお部屋・わかりやすい変化をさがす",
        "Lv.2：6か所・ナビアンやアイテムのいれかわりも登場！",
        "Lv.3：8か所の広いお部屋・おひっこし（移動）を見ぬこう",
        "Lv.4：8か所・角や羽など 細かな特徴変化にも挑戦！",
        "Lv.5：9か所の大お部屋・細かい変化をみつける名探偵！"
      ],
      basePoints: 24,
      materialId: "ruin-stone",
      hasTimeBonus: false
    },
    // === ひらめき工房（推理・分類・問題解決）: 07〜08, 15 ===
    {
      id: "navian-bunrui",
      selectionNo: "07",
      landId: "hirameki",
      name: "ナビアン分類研究所",
      description: "ナビアンの特徴を見わけて 正しいポッドに分けよう！",
      howToPlay: "出てくるナビアンの色・羽・角・しっぽなどをよく見て、うえの条件に合う研究ポッドをタップして分類しよう！",
      adultNote: "【分類・論理的推論】単一属性の分類から、2つの条件の論理積（AND条件：「青くて羽がある」等）による分類へと発展する課題です。",
      domain: "推理・分類",
      difficultyDescs: [
        "Lv.1：「あかいナビアン」と「それいがい」に分ける",
        "Lv.2：「羽がある」か「羽がない」かで分ける",
        "Lv.3：「角の本数（0本・1本・2本）」で3つに分ける",
        "Lv.4：【2つの条件】「青くて 羽がある」を集めよう！",
        "Lv.5：【博士級】「角が2本で しま模様しっぽ」を見ぬこう！"
      ],
      basePoints: 20,
      materialId: "workshop-gear",
      hasTimeBonus: false
    },
    {
      id: "navian-hashi",
      selectionNo: "08",
      landId: "hirameki",
      name: "ナビアンの橋づくり",
      description: "かぎられたパーツで ナビアンがわたれる橋を作ろう！",
      howToPlay: "下の橋パーツをえらんで、川のマスをタップしておこう！岩のうえは「アーチ橋」、ふっくらナビアンには「じょうぶ板」が必要だよ！",
      adultNote: "【問題解決・条件整理】長さ・障害物・耐荷重といった複数の制約条件を同時に満たす組み合わせを試行錯誤して見つける課題です。",
      domain: "推理・分類",
      difficultyDescs: [
        "Lv.1：4マスの川に 木の板をつなげよう",
        "Lv.2：5マスの川・ぴったり組み合わせてわたろう",
        "Lv.3：岩が出現！岩のうえは「アーチ橋」でまたごう",
        "Lv.4：ふっくらナビアン登場！「じょうぶ板」をえらぼう",
        "Lv.5：6〜7マスの大渓谷＋2つの岩をクリアしよう！"
      ],
      basePoints: 24,
      materialId: "workshop-gear",
      hasTimeBonus: false
    },
    {
      id: "navian-fork-decision",
      selectionNo: "15",
      landId: "hirameki",
      name: "ナビアン・分かれ道の決断",
      description: "おやくそくを覚えて、分かれ道のなかから正しいルートをえらぼう！",
      howToPlay: "さいしょに聞いた「おやくそく」（扉の色・マーク・ナビアンの特徴）を忘れないようにして、分かれ道から正しい道をタップして進もう！",
      adultNote: "【情報保持・条件判断】初期のルールをワーキングメモリに保持したまま、途中で追加される情報と統合して最適な選択肢を選ぶ課題です。",
      domain: "推理・分類",
      difficultyDescs: [
        "Lv.1：2つの分かれ道・1つのおやくそく（メモ確認OK）",
        "Lv.2：2つの分かれ道・2つのおやくそくをおぼえて進もう！",
        "Lv.3：3つの分かれ道・途中で1つあたらしいヒントが追加！",
        "Lv.4：3つの分かれ道×4かい・ナビアンの特徴ルールも登場！",
        "Lv.5：3つの分かれ道×4かい・複数の条件を忘れない達人ルート！"
      ],
      basePoints: 24,
      materialId: "workshop-gear",
      hasTimeBonus: false
    },
    // === うごきの島（空間認知・視空間操作）: 09〜10, 16 ===
    {
      id: "navian-rescue",
      selectionNo: "09",
      landId: "ugokasu",
      name: "ナビアン・レスキュー",
      description: "方向ボタンで まいごのナビアンを助けにいこう！",
      howToPlay: "うえ・した・ひだり・みぎボタン（または矢印キー）で、岩をよけながらまいごのナビアンのところへ進もう！Lv.5はルート予約に挑戦！",
      adultNote: "【視空間認知・経路計画】方向操作と障害物回避から始まり、複数目標の順序訪問や、移動前のルート先行計画（プランニング）へ発展します。",
      domain: "空間認知",
      difficultyDescs: [
        "Lv.1：4×4の島で 1ひきをレスキュー",
        "Lv.2：5×5の島・岩をよけて進もう",
        "Lv.3：5×5の島・①→②の順番で2ひきをレスキュー！",
        "Lv.4：6×5の広い島で2ひきをレスキュー！",
        "Lv.5：ルート予約モード！進む順番をぜんぶ考えてから出発！"
      ],
      basePoints: 22,
      materialId: "sky-feather",
      hasTimeBonus: false
    },
    {
      id: "navian-mirror",
      selectionNo: "10",
      landId: "ugokasu",
      name: "ナビアン・ミラー",
      description: "かがみの世界とピッタリになるように ナビアンをおこう！",
      howToPlay: "左のおてほんを見て、右のかがみの島にタップでナビアンをならべよう！左右はんたい・上下はんたい・90度回転にチャレンジ！",
      adultNote: "【空間認知・対称性と回転】左右反転（線対称）・上下反転・90度回転といった空間変換をイメージしながら配置を構成する課題です。",
      domain: "空間認知",
      difficultyDescs: [
        "Lv.1：3×3の島・左右かがみ（2ひき）",
        "Lv.2：3×3の島・左右かがみ（3ひき）",
        "Lv.3：3×3の島・上下かがみにチャレンジ！",
        "Lv.4：4×4の広い島・左右かがみ！",
        "Lv.5：3×3の島・90ど回転にチャレンジ！"
      ],
      basePoints: 22,
      materialId: "sky-feather",
      hasTimeBonus: false
    },
    {
      id: "navian-block-build",
      selectionNo: "16",
      landId: "ugokasu",
      name: "ナビアン・ブロック建築",
      description: "まえ・みぎ・うえからの設計図を見て ブロックを立体につみ上げよう！",
      howToPlay: "設計図の「まえから」「みぎから」「うえから」を見くらべて、ボードのマスをタップしてブロックをつもう！まちがえたら「へらす」も使えるよ。",
      adultNote: "【立体構成・視点変換】平面の投影図（正面図・側面図・上面図）を頭の中で統合し、3次元的なブロック配置へ変換する空間構成課題です。",
      domain: "空間認知",
      difficultyDescs: [
        "Lv.1：2×2のボード・おてほん立体つきで楽しく建築！",
        "Lv.2：3×3のボード・まえ・みぎ・うえの3つの図から考えよう",
        "Lv.3：3×3のボード・3だん積みの高いブロックが登場！",
        "Lv.4：3×3のボード・まえから見えない「かくれブロック」に注意！",
        "Lv.5：4×4の大きな建築！設計図マスターにチャレンジ！"
      ],
      basePoints: 24,
      materialId: "sky-feather",
      hasTimeBonus: false
    },
    // === きりかえサーカス（注意・抑制・切り替え）: 11〜12, 17 ===
    {
      id: "navian-stop",
      selectionNo: "11",
      landId: "kirikae",
      name: "ナビアン・ストップ",
      description: "サーカスの旗の合図を見て タップ・ストップ・ぎゃく操作！",
      howToPlay: "🟢みどりの旗で「タップ！」、🔴あかの旗は「おさずにストップ！」、🔵あおの旗は「ぎゃくボタン！」をおそう！あわてず判断してね。",
      adultNote: "【反応抑制・選択的注意】Go/No-Go抑制課題に逆転反応（青い旗）を加え、衝動的なタップを抑えて合図を確認する力を養います。",
      domain: "注意・切り替え",
      difficultyDescs: [
        "Lv.1：ゆったりペース・みどり＆あかの旗（8かい）",
        "Lv.2：すこしテンポアップ・あかの旗に注意！（10かい）",
        "Lv.3：🔵あおの旗（ぎゃくボタン）が登場！（10かい）",
        "Lv.4：3色の旗・てきぱきテンポ！（12かい）",
        "Lv.5：サーカス本番テンポ・3色の旗マスター！（14かい）"
      ],
      basePoints: 22,
      materialId: "circus-star",
      hasTimeBonus: true
    },
    {
      id: "navian-rule-change",
      selectionNo: "12",
      landId: "kirikae",
      name: "ナビアン・ルールチェンジ",
      description: "途中でかわるルールに合わせて ナビアンを仕分けよう！",
      howToPlay: "うえの「いまのルール」（いろ・羽・角・形）に合わせてナビアンを分けよう！途中で「ルールチェンジ！」が来たら頭をきりかえてね！",
      adultNote: "【認知的柔軟性・セットシフティング】同じナビアンに対して注目する属性（色→羽→角→形・左右逆配置）を動的に切り替える実行機能課題です。",
      domain: "注意・切り替え",
      difficultyDescs: [
        "Lv.1：途中で1回チェンジ（いろ → 羽）",
        "Lv.2：途中で1回チェンジ（いろ → 角）",
        "Lv.3：途中で2回チェンジ（いろ → 羽 → 形）",
        "Lv.4：途中で2回チェンジ（羽 → 形 → いろ）",
        "Lv.5：途中で3回チェンジ＋ぎゃく場所ルール登場！"
      ],
      basePoints: 22,
      materialId: "circus-star",
      hasTimeBonus: false
    },
    {
      id: "navian-shuffle-carnival",
      selectionNo: "17",
      landId: "kirikae",
      name: "ナビアン・シャッフルカーニバル",
      description: "箱にかくれたナビアンがシャッフル！おめあての子を追いかけて当てよう！",
      howToPlay: "さいしょに「この子！」のナビアンが箱にはいるよ。箱がスイスイ入れかわるのをしっかり目で追って、さいごにどの箱にいるかタップしよう！",
      adultNote: "【動的視覚追跡・位置記憶】遮蔽された状態で移動・交差する複数の対象から、目標の位置を継続して追跡する課題です。",
      domain: "視覚探索",
      difficultyDescs: [
        "Lv.1：3つの箱・ゆっくり4かいシャッフル",
        "Lv.2：3つの箱・すこしはやめ6かいシャッフル",
        "Lv.3：4つの箱・6かいシャッフル！見失わないようにね",
        "Lv.4：4つの箱・てきぱき8かいシャッフル！",
        "Lv.5：5つの箱・スピーディ10かい大シャッフル！"
      ],
      basePoints: 24,
      materialId: "circus-star",
      hasTimeBonus: false
    },
    // === おともの海（聴覚・リズム・記憶）===
    {
      id: "rhythm-shells",
      landId: "oto",
      name: "リズムの貝がら",
      description: "貝がらのメロディをきいて まねして鳴らそう！",
      howToPlay: "カラフルな貝がらが順番にうたうよ。よく聴いて、同じ順番で貝がらをタップしてね！",
      adultNote: "【聴覚記憶・リズム模倣】音の高さと視覚的な手がかりを結びつけ、順番どおりに再生する課題です。",
      domain: "聴覚・リズム",
      difficultyDescs: [
        "Lv.1：4つの貝がら・3音のメロディ（もういちど聴ける）",
        "Lv.2：4つの貝がら・4音のメロディ（もういちど聴ける）",
        "Lv.3：5つの貝がら・4〜5音のメロディ",
        "Lv.4：5つの貝がら・5〜6音のメロディ",
        "Lv.5：6つの貝がら・6〜7音のメロディ"
      ],
      basePoints: 20,
      materialId: "sea-pearl",
      hasTimeBonus: false
    },
    {
      id: "rhythm-pon",
      landId: "oto",
      name: "リズムでポン！",
      description: "流れてくる音ぷに合わせて タイミングよくポンッと鳴らそう！",
      howToPlay: "光のあわ（音ぷ）が左の大きな貝がらリングに重なったら、下の「ポン！」ボタン（またはスペースキー）をタップしてね！",
      adultNote: "【聴覚・視覚リズム同期】一定の拍と視覚的な動きに合わせてタイミングよく反応するリズム課題です。",
      domain: "聴覚・リズム",
      difficultyDescs: [
        "Lv.1：ゆったりテンポ・おなじ間隔のリズム（8ビート）",
        "Lv.2：心地よいテンポ・たまに2れん打（10ビート）",
        "Lv.3：楽しいメロディテンポ・リズムパターン（12ビート）",
        "Lv.4：はやめのテンポ・いろいろなリズム！（14ビート）",
        "Lv.5：お祭りテンポ・もりだくさんリズム！（16ビート）"
      ],
      basePoints: 20,
      materialId: "sea-pearl",
      hasTimeBonus: true
    },
    {
      id: "sound-high-low",
      landId: "oto",
      name: "たかい音・ひくい音クイズ",
      description: "海のなかまが鳴らす音の高さや動きを聴きわけよう！",
      howToPlay: "音が順番に鳴るよ！あとの音が「たかい」か「ひくい」か、音のうごきをよく聴いて当ててね。「もういちど聴く」も使えるよ！",
      adultNote: "【聴覚弁別・音高パターンの把握】音の高さの相対的な変化（上昇・下降・同じ・山型など）を聴き分ける課題です。",
      domain: "聴覚・リズム",
      difficultyDescs: [
        "Lv.1：2つの音を聴いて「たかい／ひくい」を当てる（6もん）",
        "Lv.2：2つの音「たかい／ひくい／おなじ」を当てる（6もん）",
        "Lv.3：3つの音のうごき（あがる／さがる／やま）を当てる（6もん）",
        "Lv.4：3つの音のうごき（4パターン）を聴きわける（7もん）",
        "Lv.5：お手本とおなじ3音メロディを3択から当てる！（6もん）"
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
  var BADGES = [
    {
      id: "first-play",
      name: "はじめの一歩",
      icon: "🌟",
      description: "はじめてミニゲームを遊んだ！",
      hint: "どれか1つのミニゲームをさいごまで遊んでみよう！",
      check: (s) => s.totalPlays >= 1
    },
    {
      id: "explorer-3",
      name: "パーク探検家",
      icon: "🧭",
      description: "3種類以上のミニゲームを遊んだ！",
      hint: "いろいろなミニゲームを3種類以上えらんで遊んでみよう！",
      check: (s) => Object.keys(s.records).length >= 3
    },
    {
      id: "explorer-all",
      name: "6ランド制覇",
      icon: "👑",
      description: "6つすべてのランドのゲームを遊んだ！",
      hint: "6つのランド（森・遺跡・工房・島・サーカス・海）でそれぞれ1回以上遊ぼう！",
      check: (s) => {
        const landsPlayed = new Set(
          Object.keys(s.records).map((gid) => GAMES.find((g) => g.id === gid)?.landId).filter(Boolean)
        );
        return landsPlayed.size >= 6;
      }
    },
    {
      id: "game-master-10",
      name: "ミニゲーム名人",
      icon: "🎮",
      description: "10種類以上のミニゲームを遊んだ！",
      hint: "ぜんぶで10種類以上のミニゲームに挑戦してみよう！",
      check: (s) => Object.keys(s.records).length >= 10
    },
    {
      id: "all-games-clear",
      name: "ミニゲーム全制覇",
      icon: "🏆",
      description: `全${GAMES.length}種類のミニゲームを遊んでコンプリート！`,
      hint: `全${GAMES.length}種類のミニゲームをすべて1回以上遊んでみよう！`,
      check: (s) => GAMES.every((g) => (s.records[g.id]?.playCount ?? 0) > 0)
    },
    {
      id: "lv5-challenger",
      name: "達人チャレンジャー",
      icon: "🔥",
      description: "どれか1つのミニゲームで Lv.5 をクリアした！",
      hint: "好きなミニゲームで難易度「Lv.5」をクリアしてみよう！",
      check: (s) => Object.values(s.records).some((r) => r.bestLevel >= 5)
    },
    {
      id: "play-count-20",
      name: "あそびの達人",
      icon: "🎪",
      description: "ミニゲームを合計20回以上あそんだ！",
      hint: "お気に入りのミニゲームを合計20回あそんでみよう！",
      check: (s) => s.totalPlays >= 20
    },
    {
      id: "navian-friend-3",
      name: "ナビアンと友だち",
      icon: "🐾",
      description: "ナビアンを3種類以上発見した！",
      hint: "ミニゲームを遊んだりパークをタップしたりして、ナビアンを3種類見つけよう！",
      check: (s) => Object.values(s.navians).filter((n) => n.discovered).length >= 3
    },
    {
      id: "navian-friend-8",
      name: "ナビアン博士",
      icon: "📖",
      description: "ナビアンを8種類以上発見した！",
      hint: "いろんなランドでミニゲームを遊んで、8種類のナビアンに出会おう！",
      check: (s) => Object.values(s.navians).filter((n) => n.discovered).length >= 8
    },
    {
      id: "builder-first",
      name: "はじめての建設",
      icon: "🔨",
      description: "新しい施設を建設またはレベルアップした！",
      hint: "「🏗️ 建設・発展」からパークの施設を建てたりレベルアップしてみよう！",
      check: (s) => Object.values(s.buildings).reduce((a, b) => a + b, 0) >= 3
    },
    {
      id: "builder-master",
      name: "パークの名建築家",
      icon: "🏰",
      description: "5つ以上の施設をパークにそろえた！",
      hint: "ポイントと素材をあつめて、パークに5つ以上の施設を建てよう！",
      check: (s) => Object.values(s.buildings).filter((lv) => lv >= 1).length >= 5
    },
    {
      id: "starlight-keeper",
      name: "星あかりの守り人",
      icon: "✨",
      description: "星あかりフェスティバル（夜）を解放した！",
      hint: "上の時間ボタンで「🌌 夜（フェス）」に切り替えてみよう！",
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
        discovered: n.id === "morimofu",
        // Starter friend living at Monster Playhouse!
        encounters: n.id === "morimofu" ? 1 : 0,
        hearts: n.id === "morimofu" ? 1 : 0,
        firstMetDate: n.id === "morimofu" ? todayStr() : ""
      };
    }
    return {
      schemaVersion: 1,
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
      selectedNavicharId: "haru",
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
      const newlyUnlocked = this.checkBadges();
      if (newlyUnlocked.length > 0) {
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
    petNavian(navianId) {
      const entry = this.data.navians[navianId];
      if (!entry) return 0;
      if (!entry.discovered) {
        entry.discovered = true;
        entry.firstMetDate = todayStr();
        entry.encounters = Math.max(1, entry.encounters);
      }
      entry.hearts = Math.min(99, entry.hearts + 1);
      this.checkBadges();
      this.persist();
      this.emit();
      return entry.hearts;
    }
    canBuild(buildingId) {
      const def = getBuildingById(buildingId);
      if (!def) return { ok: false, reason: "みつかりません", nextLevel: 0, ptsCost: 0, matCost: 0 };
      const cur = this.data.buildings[buildingId] ?? 0;
      if (cur >= def.maxLevel) {
        return { ok: false, reason: "さいだいレベル！", nextLevel: cur, ptsCost: 0, matCost: 0 };
      }
      const ptsCost = def.costPoints[cur] ?? 0;
      const matCost = def.costMaterial[cur] ?? 0;
      if (this.data.points < ptsCost) {
        return { ok: false, reason: `ポイントが足りないよ（あと ${ptsCost - this.data.points}）`, nextLevel: cur + 1, ptsCost, matCost };
      }
      if (def.materialId && matCost > 0) {
        const have = this.data.materials[def.materialId] ?? 0;
        if (have < matCost) {
          return { ok: false, reason: `ランド素材が足りないよ（あと ${matCost - have}）`, nextLevel: cur + 1, ptsCost, matCost };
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
      const landNavians = getNaviansByLand(game.landId);
      const undiscovered = landNavians.filter((n) => !this.data.navians[n.id]?.discovered);
      const chosen = undiscovered.length > 0 ? undiscovered[Math.floor(Math.random() * undiscovered.length)] : landNavians[Math.floor(Math.random() * landNavians.length)];
      let isNewNavian = false;
      if (chosen) {
        const entry = this.data.navians[chosen.id];
        if (!entry.discovered) {
          entry.discovered = true;
          entry.firstMetDate = todayStr();
          isNewNavian = true;
        }
        entry.encounters += 1;
        entry.hearts += 1;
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
        newBadges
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
      return Object.values(this.data.navians).filter((n) => n.discovered).length;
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
      id: "haru",
      name: "ハル",
      role: "探検ガイド",
      uiIcon: "assets/ui/navichar_0.png",
      color: "#3aa667",
      greetings: [
        "やあ！今日はどのランドへ探検に行こうか？",
        "マップの好きなランドをタップしてね！",
        "ナビアンを見つけたらタップしてみて！よろこぶよ！"
      ],
      encouragements: [
        "すごい観察力だね！その調子！",
        "ナイスチャレンジ！また遊ぼうね！"
      ]
    },
    {
      id: "mio",
      name: "ミオ",
      role: "お花と建設の案内役",
      uiIcon: "assets/ui/navichar_1.png",
      color: "#e06d6d",
      greetings: [
        "ようこそ！パークにすてきな建物をふやしていこうね。",
        "ナビコインが集まったら「星あかりの夜」も見てみて！",
        "モンスターのおうちでナビアンたちが休んでいるよ。"
      ],
      encouragements: [
        "とっても上手！パークがもっと明るくなったよ！",
        "やさしい気持ちで取り組めたね。えらいよ！"
      ]
    },
    {
      id: "ren",
      name: "レン",
      role: "ひらめき発明ガイド",
      uiIcon: "assets/ui/navichar_2.png",
      color: "#d97538",
      greetings: [
        "おっ、いい目をしてるね！今日はどんなひらめきに出会えるかな？",
        "どのゲームもレベル1から5まで自由にえらべるよ！",
        "素材が集まったら「建設・発展」をのぞいてみよう！"
      ],
      encouragements: [
        "大発明レベルのひらめきだ！",
        "じっくり考えぬいたね、かっこいいぞ！"
      ]
    },
    {
      id: "sora",
      name: "ソラ",
      role: "にぎやか応援ガイド",
      uiIcon: "assets/ui/navichar_3.png",
      color: "#e05872",
      greetings: [
        "わくわくするね！好きなゲームからどんどん遊んじゃおう！",
        "今日のミッションをクリアするとボーナスがもらえるよ！",
        "れんしゅうモードもあるから安心してね！"
      ],
      encouragements: [
        "やったー！キラキラ大成功だね！",
        "すっごく楽しい時間だったね！"
      ]
    },
    {
      id: "kaito",
      name: "カイト",
      role: "図鑑と記録の案内役",
      uiIcon: "assets/ui/navichar_4.png",
      color: "#2e8b8b",
      greetings: [
        "こんにちは。新しいナビアンに出会ったら図鑑に登録されるよ。",
        "あそんだ記録は「図鑑・記録」でいつでもふり返れるよ。",
        "急がなくて大丈夫。自分のペースで楽しもうね。"
      ],
      encouragements: [
        "すばらしい集中力だったね。図鑑も充実してきたよ。",
        "一歩ずつ記録がふえているね。すてきだよ。"
      ]
    },
    {
      id: "yui",
      name: "ユイ",
      role: "おとと星あかりの案内役",
      uiIcon: "assets/ui/navichar_5.png",
      color: "#7f62d9",
      greetings: [
        "すてきな音がきこえるよ。おともの海にも遊びに行ってみてね。",
        "夕方や夜のパークもとってもロマンチックなんだよ。",
        "ナビアンたちと仲良くなると、パークがもっと好きになるよ。"
      ],
      encouragements: [
        "きれいなリズムだったね！うっとりしちゃった！",
        "心がぽかぽかするプレイだったよ！"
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
      <span class="mg-navian-emoji" aria-hidden="true">${navian.emoji}</span>
      <span class="mg-navian-line"><strong>${navian.name}：</strong>${line}</span>
    </div>
  `;
  }
  var SPARK_COLORS = ["#ffd447", "#ff87b2", "#59cc87", "#6cc0f5", "#b07cf5", "#ff9f43"];
  function spawnTapSparkle(anchorEl, label = "✨", kind = "ok") {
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
    pop.textContent = kind === "ok" && combo >= 3 ? `${label} 🔥${combo}コンボ!` : label;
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
      const starIcons = combo >= 5 ? ["🌟", "💖", "✨", "💫", "⭐", "🎵"] : ["✨", "⭐", "💖", "💫"];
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
  function spawnRoundBurst(container, emoji = "🌟") {
    const stage = container.closest(".play-stage") ?? container;
    const icons = [emoji, "✨", "⭐", "💖", "💫", "🎉"];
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
    const hornHex = sil ? "#3c2e24" : HORN_COLOR_HEX[traits.hornColor ?? "きいろ"];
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
    if (traits.tail === "しま模様") {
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
    } else if (traits.tail === "まるい") {
      tailSvg = `
      <g class="nv-tail">
        <circle cx="98" cy="78" r="12" fill="${sil ? "#3c2e24" : "#fff6e3"}" stroke="${stroke}" stroke-width="3.2"/>
        ${sil ? "" : `<circle cx="95" cy="74" r="4" fill="#ffffff" opacity="0.7"/>`}
      </g>
    `;
    } else if (traits.tail === "長い") {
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
    if (traits.ears === "大きい") {
      earsSvg = `
      <g class="nv-ears">
        <path d="M36 42 C22 14 38 6 48 34 Z" fill="${fillMain}" stroke="${stroke}" stroke-width="3.4" stroke-linejoin="round"/>
        ${sil ? "" : `<path d="M37 36 C30 20 38 16 44 33 Z" fill="${fillBelly}"/>`}
        <path d="M84 42 C98 14 82 6 72 34 Z" fill="${fillMain}" stroke="${stroke}" stroke-width="3.4" stroke-linejoin="round"/>
        ${sil ? "" : `<path d="M83 36 C90 20 82 16 76 33 Z" fill="${fillBelly}"/>`}
      </g>
    `;
    } else if (traits.ears === "小さい") {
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
    if (traits.bodyShape === "丸型") {
      bodySvg = `
      <circle cx="60" cy="67" r="31" fill="${fillMain}" stroke="${stroke}" stroke-width="3.6"/>
      ${sil ? "" : `<ellipse cx="60" cy="77" rx="18" ry="13" fill="${fillBelly}" opacity="0.88"/>`}
      ${sil ? "" : `<ellipse cx="46" cy="49" rx="8" ry="4.5" transform="rotate(-24 46 49)" fill="${fillLight}" opacity="0.6"/>`}
    `;
    } else if (traits.bodyShape === "とがり") {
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
        <text x="90" y="34" font-size="18" font-weight="800" fill="#ff9d2e" stroke="#fff" stroke-width="1">♪</text>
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
      { count: 6, seqLen: 5, stepMs: 650, reverse: false, rounds: 4 },
      { count: 6, seqLen: 4, stepMs: 700, reverse: true, rounds: 4 }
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
      cb.onStatus(`だい ${round + 1} もん / ${cfg.rounds}`);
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
      const cols = cfg.count <= 4 ? 2 : 3;
      container.innerHTML = `
      <div class="mg-prompt-banner">
        ${cfg.reverse ? "🔄 <strong>ぎゃく順チャレンジ！</strong> 光ったナビアンを「あとから前へ」の順番でタップしよう！" : "✨ 光ってうたったナビアンを <strong>おなじ順番</strong> でタップしよう！"}
      </div>
      <div class="hn-dots" id="hn-dots">
        ${sequence.map((_, i) => `<span class="hn-dot" data-dot="${i}">${i + 1}</span>`).join("")}
      </div>
      <div class="hn-grid" style="grid-template-columns: repeat(${cols}, 1fr);" id="hn-grid"></div>
      <div style="margin-top:8px;display:flex;gap:10px;justify-content:center;align-items:center;">
        <button type="button" class="btn btn-sky btn-sm" id="hn-replay">🔁 もういちど見る</button>
      </div>
      <div class="mg-feedback" id="hn-fb">よく見て、なきごえも聴いておぼえてね…✨</div>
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
        ${renderNavianSvg(nav.traits, { size: cfg.count >= 6 ? 78 : 92, anim: "idle" })}
        <div class="hn-name">${nav.name}</div>
      `;
        btn.addEventListener("click", () => {
          if (destroyed || isPlayingSeq || locked) return;
          const navian = stageNavians[idx];
          lightCard(idx, 360);
          audio.playNavianCry(navian.traits.soundType);
          if (idx === expected[stepIdx]) {
            dotEls[stepIdx]?.classList.add("done");
            stepIdx++;
            spawnTapSparkle(btn, `✨ ${stepIdx}`, "ok");
            if (stepIdx >= expected.length) {
              locked = true;
              score += Math.max(12, 25 - mistakes * 4);
              mistakes = 0;
              audio.playCorrect();
              spawnRoundBurst(container, "✨");
              fbEl.textContent = "パーフェクト！光った順番をばっちり再現できたよ！✨";
              fbEl.style.color = "#2a8551";
              round++;
              schedule(() => round >= cfg.rounds ? cb.onComplete(score, maxScore) : startRound(), 950);
            } else {
              fbEl.textContent = `いいちょうし！つぎは ${stepIdx + 1} ばんめだよ♪`;
              fbEl.style.color = "#2a8551";
            }
          } else {
            mistakes++;
            audio.playWrong();
            btn.classList.remove("wrong");
            void btn.offsetWidth;
            btn.classList.add("wrong");
            const rightNav = stageNavians[expected[stepIdx]];
            spawnTapSparkle(btn, "おしい♪", "miss");
            fbEl.textContent = `💡 おしい！${stepIdx + 1}ばんめは「${rightNav.traits.mainColor}」の ${rightNav.name} だよ。「もういちど見る」も使えるよ！`;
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
        fbEl.textContent = "ナビアンたちが順番に光るよ… よく見てね！✨";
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
          fbEl.textContent = cfg.reverse ? "さあ、さいごに光った子から「ぎゃく順」にタップしよう！" : "さあ、おなじ順番でナビアンをタップしよう！";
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
    if (allowed.includes("tail") && n.traits.tail !== "なし") {
      candidates.push({ mode: "tail", clueText: `「${n.traits.tail}のしっぽ」` });
    }
    if (allowed.includes("ears") && n.traits.ears !== "なし") {
      candidates.push({ mode: "ears", clueText: `「${n.traits.ears}耳」` });
    }
    if (allowed.includes("horns") && n.traits.horns > 0) {
      candidates.push({ mode: "horns", clueText: `「角${n.traits.horns}本」` });
    }
    if (allowed.includes("wings") && n.traits.wings) {
      candidates.push({ mode: "wings", clueText: "「羽」" });
    }
    if (allowed.includes("eyes")) {
      candidates.push({ mode: "eyes", clueText: `「${n.traits.mainColor}いろの顔」` });
    }
    if (allowed.includes("half") || candidates.length === 0) {
      candidates.push({ mode: "half", clueText: `「${n.traits.mainColor}いろの頭や耳」` });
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
    const schedule = (fn, ms) => {
      const id = window.setTimeout(() => {
        if (!destroyed) fn();
      }, ms);
      timers.push(id);
    };
    function startRound() {
      cb.onStatus(`だい ${round + 1} もん / ${cfg.rounds}`);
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
          🌿 しげみの中に <strong>2ひきのナビアン</strong> がかさなってかくれているよ！だれとだれかな？
        </div>
        <div class="kk-hideout kk-overlap-box">
          <div class="kk-overlap-layer kk-overlap-left">
            ${renderNavianSvg(targetA.traits, { size: 128, peekPart: "half", anim: "hide" })}
          </div>
          <div class="kk-overlap-layer kk-overlap-right">
            ${renderNavianSvg(targetB.traits, { size: 128, peekPart: "half", anim: "hide" })}
          </div>
        </div>
        <div class="kk-choices" style="grid-template-columns: repeat(${cfg.choices <= 4 ? 2 : 3}, 1fr);"></div>
        <div class="mg-feedback" id="kk-fb">かさなって見えている 2ひき をえらんでタップしてね！</div>
      `;
        const choicesEl2 = container.querySelector(".kk-choices");
        const fbEl2 = container.querySelector("#kk-fb");
        options2.forEach((nav) => {
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = "kk-choice-btn";
          btn.innerHTML = `
          ${renderNavianSvg(nav.traits, { size: 68, anim: "idle" })}
          <div class="kk-choice-name">${nav.name}</div>
        `;
          btn.addEventListener("click", () => {
            if (destroyed || locked2 || btn.classList.contains("found")) return;
            if (targetIds.has(nav.id)) {
              btn.classList.add("found");
              foundCount++;
              audio.playCorrect();
              audio.playNavianCry(nav.traits.soundType);
              spawnTapSparkle(btn, `✨ ${nav.name}！`, "ok");
              if (foundCount >= 2) {
                locked2 = true;
                score += Math.max(12, 25 - mistakes * 3);
                mistakes = 0;
                spawnRoundBurst(container, "🌿");
                fbEl2.textContent = `だいせいかい！${targetA.name} と ${targetB.name} を見つけたよ！✨`;
                fbEl2.style.color = "#2a8551";
                round++;
                schedule(() => round >= cfg.rounds ? cb.onComplete(score, maxScore) : startRound(), 950);
              } else {
                fbEl2.textContent = `${nav.name} みつけた！もう1ひきは だれかな？`;
                fbEl2.style.color = "#2a8551";
              }
            } else {
              mistakes++;
              audio.playWrong();
              btn.classList.remove("wrong");
              void btn.offsetWidth;
              btn.classList.add("wrong");
              spawnTapSparkle(btn, "ちがうよ", "miss");
              fbEl2.textContent = `💡 ヒント：かくれているのは「${targetA.traits.mainColor}」と「${targetB.traits.mainColor}」のナビアンだよ！`;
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
        half: "しげみから ちょっと見えているよ！",
        ears: "耳だけが ピョコンと出ているよ！",
        tail: "しっぽだけが チラッと見えているよ！",
        eyes: "葉っぱのすきまから 目が見えているよ！",
        wings: "木のうしろから 羽が出ているよ！",
        horns: "しげみのうえに 角が見えているよ！"
      };
      container.innerHTML = `
      <div class="mg-prompt-banner">
        🌿 かくれんぼしているナビアンは だれかな？<span style="font-size:13px;color:#2a7549;margin-left:6px;">（${peekLabelMap[peek.mode]}）</span>
      </div>
      <div class="kk-hideout" id="kk-stage-box">
        ${renderNavianSvg(target.traits, { size: 150, peekPart: peek.mode, anim: "hide" })}
      </div>
      <div class="kk-choices" style="grid-template-columns: repeat(${cfg.choices <= 4 ? 2 : 3}, 1fr);"></div>
      <div class="mg-feedback" id="kk-fb">見えているパーツをよく見て、下のナビアンからえらんでね！</div>
    `;
      const stageBox = container.querySelector("#kk-stage-box");
      const choicesEl = container.querySelector(".kk-choices");
      const fbEl = container.querySelector("#kk-fb");
      options.forEach((nav) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "kk-choice-btn";
        btn.innerHTML = `
        ${renderNavianSvg(nav.traits, { size: 74, anim: "idle" })}
        <div class="kk-choice-name">${nav.name}</div>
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
            spawnTapSparkle(btn, `✨ ${target.name}！`, "ok");
            spawnRoundBurst(container, "🌿");
            fbEl.textContent = `みーつけた！${target.name} がとびだしてきたよ！✨`;
            fbEl.style.color = "#2a8551";
            round++;
            schedule(() => round >= cfg.rounds ? cb.onComplete(score, maxScore) : startRound(), 1050);
          } else {
            mistakes++;
            audio.playWrong();
            btn.classList.remove("wrong");
            void btn.offsetWidth;
            btn.classList.add("wrong");
            spawnTapSparkle(btn, "ヒント！", "miss");
            fbEl.textContent = `💡 よく見て！しげみから ${peek.clueText} が見えているよ！`;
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
        <text x="${w / 2}" y="${h - 3}" text-anchor="middle" font-size="10" font-weight="800" fill="#7a5c44">▼ まえ</text>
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
      svgBody += `<text x="${fx - 12}" y="${fy + 16}" text-anchor="end" font-size="12" font-weight="800" fill="#2b7bb3">👀 まえ</text>`;
      svgBody += `<text x="${sx + 12}" y="${sy + 16}" text-anchor="start" font-size="12" font-weight="800" fill="#2a8551">みぎ 👀</text>`;
      return `<svg class="bk-iso-svg" viewBox="0 0 ${svgW} ${svgH}" role="img" aria-label="ブロック建築ボード">${svgBody}</svg>`;
    }
    function startRound() {
      if (destroyed) return;
      cb.onStatus(`だい ${round + 1} もん / ${cfg.rounds}`);
      const target = cfg.presets[round % cfg.presets.length].map((row) => [...row]);
      const player = Array.from({ length: cfg.size }, () => Array(cfg.size).fill(0));
      const builder = NAVIANS[(round + 6) % NAVIANS.length];
      let toolMode = "add";
      let locked = false;
      const targetFront = computeFrontProfile(target);
      const targetSide = computeSideProfile(target);
      const targetTop = computeTopOccupied(target);
      const renderView = (feedbackMsg, fbColor = "#473221") => {
        container.innerHTML = `
        <div class="mg-prompt-banner">
          🧱 設計図とおなじ形になるように、ブロックをつみ上げよう！
        </div>
        <div class="bk-layout">
          <div class="bk-blueprint-panel">
            <div class="bk-panel-head">
              ${renderNavianSvg(builder.traits, { size: 42, anim: "idle" })}
              <span><strong>${builder.name}の設計図</strong></span>
            </div>
            <div class="bk-views-grid">
              <div class="bk-view-card">
                <div class="bk-view-lbl">👀 まえから</div>
                ${renderProfileGridSvg(targetFront, cfg.maxH, "ひだり", "みぎ")}
              </div>
              <div class="bk-view-card">
                <div class="bk-view-lbl">👀 みぎから</div>
                ${renderProfileGridSvg(targetSide, cfg.maxH, "まえ", "おく")}
              </div>
              <div class="bk-view-card${cfg.showIsoHint ? "" : " bk-view-card-wide"}">
                <div>
                  <div class="bk-view-lbl">🦅 うえから</div>
                  ${cfg.showIsoHint ? "" : '<div style="font-size:11px;color:#5a7a8f;font-weight:700;margin-top:2px;">色つきマスに<br>ブロックがあるよ</div>'}
                </div>
                ${renderTopViewSvg(target, cfg.showIsoHint)}
              </div>
              ${cfg.showIsoHint ? `<div class="bk-view-card">
                       <div class="bk-view-lbl">✨ おてほん立体</div>
                       <div style="width:110px;">${renderIsoSvg(target, cfg.maxH, false)}</div>
                     </div>` : ""}
            </div>
          </div>

          <div class="bk-build-panel">
            <div class="bk-tools-row">
              <button type="button" class="btn btn-sm ${toolMode === "add" ? "btn-emerald" : "btn-cream"}" id="bk-mode-add">🧱 つむ (+1)</button>
              <button type="button" class="btn btn-sm ${toolMode === "sub" ? "btn-coral" : "btn-cream"}" id="bk-mode-sub">🧹 へらす (-1)</button>
              <button type="button" class="btn btn-sm btn-cream" id="bk-clear">↩ クリア</button>
            </div>
            <div class="bk-iso-wrap" id="bk-iso-wrap">
              ${renderIsoSvg(player, cfg.maxH, true)}
            </div>
            <button type="button" class="btn btn-gold" id="bk-check">✅ これでチェック！</button>
          </div>
        </div>
        <div class="mg-feedback" id="bk-fb" style="color:${fbColor};">
          ${feedbackMsg ?? `マスをタップしてブロックをつもう！（高さは ${cfg.maxH} だんまで）`}
        </div>
      `;
        container.querySelector("#bk-mode-add")?.addEventListener("click", () => {
          if (destroyed || locked) return;
          audio.playPop();
          toolMode = "add";
          renderView("「つむ (+1)」モードだよ！マスをタップしてブロックをつもう！");
        });
        container.querySelector("#bk-mode-sub")?.addEventListener("click", () => {
          if (destroyed || locked) return;
          audio.playPop();
          toolMode = "sub";
          renderView("「へらす (-1)」モードだよ！ブロックをタップすると1だんへるよ！");
        });
        container.querySelector("#bk-clear")?.addEventListener("click", () => {
          if (destroyed || locked) return;
          audio.playPop();
          for (let r = 0; r < cfg.size; r++) {
            for (let c = 0; c < cfg.size; c++) player[r][c] = 0;
          }
          renderView("ぜんぶ片づけたよ！もういちどつみ上げよう♪");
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
            renderView(`いま (${r + 1}, ${c + 1}) の高さは ${player[r][c]} だんだよ！`);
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
            if (wrap) spawnTapSparkle(wrap, "🧱 かんせい！✨", "ok");
            spawnRoundBurst(container, "🧱");
            const fbEl = container.querySelector("#bk-fb");
            fbEl.textContent = `パーフェクト！設計図どおりの建築ができたよ！✨`;
            fbEl.style.color = "#2a8551";
            round++;
            schedule(() => round >= cfg.rounds ? cb.onComplete(score, maxScore) : startRound(), 1100);
          } else {
            mistakes++;
            audio.playWrong();
            const wrap = container.querySelector("#bk-iso-wrap");
            if (wrap) spawnTapSparkle(wrap, "ヒント！", "miss");
            const hints = [];
            if (!okTop) hints.push("「うえから」見た場所");
            if (!okFront) hints.push("「まえから」の高さ");
            if (!okSide) hints.push("「みぎから」の高さ");
            renderView(`💡 おしい！${hints.join(" と ")} をもういちど見くらべてみよう！`, "#c24545");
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

  // src/games/navian-bunrui.ts
  function buildRuleSetForLevel(level) {
    if (level <= 1) {
      return {
        title: "「あか」のナビアンと「それいがい」に分けよう！",
        pods: [
          { id: "red", label: "🔴 あかいナビアン", sub: "からだが赤", color: "#eb5959", matches: (t) => t.mainColor === "あか" },
          { id: "other", label: "🌈 それいがい", sub: "赤じゃない", color: "#4ba9e8", matches: (t) => t.mainColor !== "あか" }
        ],
        explainMismatch: (t) => `この子は「${t.mainColor}」いろだよ！`,
        makeBalanced: () => createRandomTraits({ mainColor: Math.random() < 0.5 ? "あか" : Math.random() < 0.5 ? "あお" : "みどり" })
      };
    }
    if (level === 2) {
      return {
        title: "「羽がある」か「羽がない」かで分けよう！",
        pods: [
          { id: "wing", label: "🪽 羽がある", sub: "せなかに羽", color: "#44b574", matches: (t) => t.wings },
          { id: "nowing", label: "🐾 羽がない", sub: "羽はなし", color: "#d98a36", matches: (t) => !t.wings }
        ],
        explainMismatch: (t) => t.wings ? "よく見て！この子には「羽がある」よ！" : "よく見て！この子には「羽がない」よ！",
        makeBalanced: () => createRandomTraits({ wings: Math.random() < 0.5 })
      };
    }
    if (level === 3) {
      return {
        title: "「角の本数」で 3つのポッドに分けよう！",
        pods: [
          { id: "h0", label: "0本（角なし）", sub: "つるん", color: "#4ba9e8", matches: (t) => t.horns === 0 },
          { id: "h1", label: "1本（いっぽん角）", sub: "まんなか1本", color: "#f0a630", matches: (t) => t.horns === 1 },
          { id: "h2", label: "2本（にほん角）", sub: "左右に2本", color: "#e05872", matches: (t) => t.horns === 2 }
        ],
        explainMismatch: (t) => `あたまの上を数えてみよう！角は「${t.horns}本」だよ！`,
        makeBalanced: () => createRandomTraits({ horns: [0, 1, 2][Math.floor(Math.random() * 3)], hornColor: "あか" })
      };
    }
    if (level === 4) {
      return {
        title: "【2つの条件】「青くて 羽がある」ナビアンを集めよう！",
        pods: [
          { id: "both", label: "💙🪽 青くて 羽あり", sub: "どっちもOK", color: "#3f96cc", matches: (t) => t.mainColor === "あお" && t.wings },
          { id: "not", label: "📦 それいがい", sub: "ちがう子", color: "#9c7c5c", matches: (t) => !(t.mainColor === "あお" && t.wings) }
        ],
        explainMismatch: (t) => {
          if (t.mainColor !== "あお" && t.wings) return `羽はあるけど「${t.mainColor}」いろだよ！青じゃないね！`;
          if (t.mainColor === "あお" && !t.wings) return `青いけど「羽がない」よ！`;
          if (t.mainColor === "あお" && t.wings) return `青くて羽もあるよ！左のポッドに入れよう！`;
          return `色も羽もちがうよ！`;
        },
        makeBalanced: () => {
          const r = Math.random();
          if (r < 0.45) return createRandomTraits({ mainColor: "あお", wings: true });
          if (r < 0.7) return createRandomTraits({ mainColor: "あお", wings: false });
          return createRandomTraits({ mainColor: Math.random() < 0.5 ? "みどり" : "あか", wings: true });
        }
      };
    }
    return {
      title: "【博士チャレンジ】「角が2本 で しま模様しっぽ」を見つけよう！",
      pods: [
        { id: "both", label: "✨ 角2本＆しましっぽ", sub: "2つともあてはまる", color: "#8c6be6", matches: (t) => t.horns === 2 && t.tail === "しま模様" },
        { id: "not", label: "📦 それいがい", sub: "どれかがちがう", color: "#9c7c5c", matches: (t) => !(t.horns === 2 && t.tail === "しま模様") }
      ],
      explainMismatch: (t) => {
        if (t.horns !== 2 && t.tail === "しま模様") return `しましっぽだけど、角が「${t.horns}本」だよ！`;
        if (t.horns === 2 && t.tail !== "しま模様") return `角は2本だけど、しっぽが「${t.tail}」だよ！`;
        if (t.horns === 2 && t.tail === "しま模様") return `角が2本でしましっぽもあるよ！左のポッドだよ！`;
        return `角は${t.horns}本、しっぽは「${t.tail}」だよ！`;
      },
      makeBalanced: () => {
        const r = Math.random();
        if (r < 0.45) return createRandomTraits({ horns: 2, hornColor: "あか", tail: "しま模様" });
        if (r < 0.72) return createRandomTraits({ horns: 2, hornColor: "あか", tail: "まるい" });
        return createRandomTraits({ horns: 1, hornColor: "あか", tail: "しま模様" });
      }
    };
  }
  function startNavianBunrui(container, level, practice, cb) {
    let destroyed = false;
    const timers = [];
    const effLevel = practice ? 1 : Math.min(5, Math.max(1, level));
    const totalCount = practice ? 5 : 7 + effLevel;
    const ruleSet = buildRuleSetForLevel(effLevel);
    let idx = 0;
    let score = 0;
    let locked = false;
    const maxScore = totalCount * 15;
    const schedule = (fn, ms) => {
      const id = window.setTimeout(() => {
        if (!destroyed) fn();
      }, ms);
      timers.push(id);
    };
    function showNext() {
      cb.onStatus(`のこり ${totalCount - idx} ひき（${idx + 1} / ${totalCount}）`);
      const current = ruleSet.makeBalanced();
      locked = false;
      container.innerHTML = `
      <div class="mg-prompt-banner">🔬 ${ruleSet.title}</div>
      <div class="br-stage-card" id="br-nav-card">
        ${renderNavianSvg(current, { size: 126, anim: "idle" })}
      </div>
      <div class="br-pods-row" style="grid-template-columns: repeat(${ruleSet.pods.length}, 1fr);" id="br-pods"></div>
      <div class="mg-feedback" id="br-fb">ナビアンの特徴をよく見て、ぴったりなポッドをタップしよう！</div>
    `;
      const podsEl = container.querySelector("#br-pods");
      const fbEl = container.querySelector("#br-fb");
      ruleSet.pods.forEach((pod) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "br-pod-btn";
        btn.style.borderColor = pod.color;
        btn.innerHTML = `
        <div class="br-pod-title" style="color:${pod.color};">${pod.label}</div>
        <div class="br-pod-sub">${pod.sub}</div>
      `;
        btn.addEventListener("click", () => {
          if (destroyed || locked) return;
          if (pod.matches(current)) {
            locked = true;
            score += 15;
            btn.classList.add("found");
            audio.playCorrect();
            audio.playNavianCry(current.soundType);
            spawnTapSparkle(btn, "✨ せいかい！", "ok");
            fbEl.textContent = `ぴったり！「${pod.label}」に分類できたよ！✨`;
            fbEl.style.color = "#2a8551";
            idx++;
            if (idx >= totalCount) {
              spawnRoundBurst(container, "🔬");
              schedule(() => cb.onComplete(score, maxScore), 760);
            } else {
              schedule(showNext, 620);
            }
          } else {
            score = Math.max(0, score - 2);
            audio.playWrong();
            btn.classList.remove("wrong");
            void btn.offsetWidth;
            btn.classList.add("wrong");
            const reason = ruleSet.explainMismatch(current, pod);
            spawnTapSparkle(btn, "ヒント！", "miss");
            fbEl.textContent = `💡 ${reason}`;
            fbEl.style.color = "#c24545";
          }
        });
        podsEl.appendChild(btn);
      });
    }
    showNext();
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
  function startNavianChange(container, level, practice, cb) {
    let destroyed = false;
    const timers = [];
    const configs = [
      { count: 3, viewMs: 4600, kinds: ["color", "wings"], rounds: 3 },
      { count: 4, viewMs: 4200, kinds: ["color", "horns", "wings"], rounds: 4 },
      { count: 5, viewMs: 4e3, kinds: ["horns", "ears", "tail", "expression"], rounds: 4 },
      { count: 6, viewMs: 3800, kinds: ["horns", "wings", "tail", "expression", "swap"], rounds: 4 },
      { count: 6, viewMs: 3400, kinds: ["horns", "ears", "tail", "expression", "swap"], rounds: 5 }
    ];
    const cfg = practice ? { count: 3, viewMs: 4800, kinds: ["color", "wings"], rounds: 2 } : configs[Math.min(4, Math.max(0, level - 1))];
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
      cb.onStatus(`だい ${round + 1} もん / ${cfg.rounds}`);
      const usedColors = [...NAVIAN_COLORS].sort(() => Math.random() - 0.5);
      const beforeList = Array.from(
        { length: cfg.count },
        (_, idx2) => createRandomTraits({
          mainColor: usedColors[idx2 % usedColors.length],
          expression: "happy"
        })
      );
      const afterList = beforeList.map((t) => ({ ...t }));
      const kind = pick(cfg.kinds);
      const idx = Math.floor(Math.random() * cfg.count);
      let change;
      if (kind === "swap" && cfg.count >= 3) {
        const other = (idx + 1) % cfg.count;
        const tmp = afterList[idx];
        afterList[idx] = afterList[other];
        afterList[other] = tmp;
        change = {
          changedIdx: idx,
          swapIdx: other,
          hint: "ヒント：場所がいれかわったナビアンがいるよ！",
          reveal: "2ひきの場所がいれかわったよ！"
        };
      } else if (kind === "color") {
        const prev = afterList[idx].mainColor;
        const next = pick(NAVIAN_COLORS.filter((c) => c !== prev));
        afterList[idx].mainColor = next;
        change = {
          changedIdx: idx,
          hint: "ヒント：「からだの色」がかわった子をさがそう！",
          reveal: `色が「${prev} → ${next}」にかわったよ！`
        };
      } else if (kind === "horns") {
        const prev = afterList[idx].horns;
        const next = pick(NAVIAN_HORNS.filter((h) => h !== prev));
        afterList[idx].horns = next;
        afterList[idx].hornColor = "あか";
        change = {
          changedIdx: idx,
          hint: "ヒント：「角の数」がかわった子をさがそう！",
          reveal: `角が「${prev}本 → ${next}本」にかわったよ！`
        };
      } else if (kind === "wings") {
        const prev = afterList[idx].wings;
        afterList[idx].wings = !prev;
        change = {
          changedIdx: idx,
          hint: "ヒント：「羽のあり・なし」がかわった子をさがそう！",
          reveal: prev ? "羽がなくなったよ！" : "羽がはえたよ！"
        };
      } else if (kind === "ears") {
        const prev = afterList[idx].ears;
        const next = pick(NAVIAN_EARS.filter((e) => e !== prev));
        afterList[idx].ears = next;
        change = {
          changedIdx: idx,
          hint: "ヒント：「耳のかたち」がかわった子をさがそう！",
          reveal: `耳が「${prev} → ${next}」にかわったよ！`
        };
      } else if (kind === "tail") {
        const prev = afterList[idx].tail;
        const next = pick(NAVIAN_TAILS.filter((t) => t !== prev));
        afterList[idx].tail = next;
        change = {
          changedIdx: idx,
          hint: "ヒント：「しっぽ」がかわった子をさがそう！",
          reveal: `しっぽが「${prev} → ${next}」にかわったよ！`
        };
      } else {
        const nextExpr = pick(["surprised", "wink", "sleepy"]);
        afterList[idx].expression = nextExpr;
        change = {
          changedIdx: idx,
          hint: "ヒント：「顔のひょうじょう」がかわった子をさがそう！",
          reveal: "顔のひょうじょうがかわったよ！"
        };
      }
      const cols = cfg.count <= 3 ? 3 : cfg.count === 4 ? 4 : 3;
      const svgSize = cfg.count >= 5 ? 82 : 96;
      let movedToAfter = false;
      container.innerHTML = `
      <div class="mg-prompt-banner">
        👀 ナビアンたちのすがたを よくおぼえてね！
        <button type="button" class="btn btn-gold btn-sm" id="nc-skip" style="margin-left:10px;">おぼえた！ ▶</button>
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
      <div class="mg-feedback">色・角・羽・耳・しっぽ・顔をよく見ておこう♪</div>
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
        <div class="nc-curtain-card">
          <div style="font-size:44px;">✨🪄✨</div>
          <div style="font-size:20px;font-weight:800;margin-top:8px;">ナビアンが へんしん中…</div>
        </div>
      `;
        schedule(showAfterPhase, 750);
      };
      container.querySelector("#nc-skip")?.addEventListener("click", goCurtain);
      schedule(goCurtain, cfg.viewMs);
      function showAfterPhase() {
        let locked = false;
        container.innerHTML = `
        <div class="mg-prompt-banner">
          🪄 <strong>どこが かわったかな？</strong> かわったナビアンをタップしよう！
        </div>
        <div class="nc-grid" style="grid-template-columns: repeat(${cols}, 1fr);" id="nc-after-grid"></div>
        <div class="mg-feedback" id="nc-fb">さっきとちがうナビアンを1ひきタップしてね！</div>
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
              score += Math.max(12, 25 - mistakes * 4);
              mistakes = 0;
              audio.playCorrect();
              audio.playNavianCry(t.soundType);
              spawnTapSparkle(btn, "✨ せいかい！", "ok");
              spawnRoundBurst(container, "🪄");
              fbEl.textContent = `すごい観察力！${change.reveal} ✨`;
              fbEl.style.color = "#2a8551";
              round++;
              schedule(() => round >= cfg.rounds ? cb.onComplete(score, maxScore) : startRound(), 1100);
            } else {
              mistakes++;
              audio.playWrong();
              btn.classList.remove("wrong");
              void btn.offsetWidth;
              btn.classList.add("wrong");
              spawnTapSparkle(btn, "ヒント！", "miss");
              fbEl.textContent = `💡 ${change.hint}`;
              fbEl.style.color = "#c24545";
            }
          });
          gridEl.appendChild(btn);
        });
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

  // src/games/navian-dark-explore.ts
  function startNavianDarkExplore(container, level, practice, cb) {
    let destroyed = false;
    const timers = [];
    const configs = [
      { cols: 3, rows: 2, navianCount: 2, flashMs: 1850, lightRadiusPct: 75, sweepZones: 1, rounds: 3, allowCountQ: true, allowColorCountQ: false },
      { cols: 3, rows: 2, navianCount: 3, flashMs: 1350, lightRadiusPct: 62, sweepZones: 1, rounds: 4, allowCountQ: true, allowColorCountQ: false },
      { cols: 3, rows: 3, navianCount: 4, flashMs: 1100, lightRadiusPct: 48, sweepZones: 2, rounds: 4, allowCountQ: true, allowColorCountQ: true },
      { cols: 3, rows: 3, navianCount: 5, flashMs: 880, lightRadiusPct: 40, sweepZones: 2, rounds: 4, allowCountQ: true, allowColorCountQ: true },
      { cols: 4, rows: 3, navianCount: 6, flashMs: 700, lightRadiusPct: 34, sweepZones: 2, rounds: 5, allowCountQ: true, allowColorCountQ: true }
    ];
    const cfg = practice ? { cols: 2, rows: 2, navianCount: 2, flashMs: 2100, lightRadiusPct: 85, sweepZones: 1, rounds: 2, allowCountQ: false, allowColorCountQ: false } : configs[Math.min(4, Math.max(0, level - 1))];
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
      if (destroyed) return;
      cb.onStatus(`だい ${round + 1} もん / ${cfg.rounds}`);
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
      let targetColor = targetNav.traits.mainColor;
      if (askCount) {
        if (cfg.allowColorCountQ && Math.random() < 0.55) {
          qType = "count-color";
        } else {
          qType = "count-total";
        }
      }
      const colorCount = [...occupants.values()].filter((n) => n.traits.mainColor === targetColor).length;
      const svgSize = cfg.cols >= 4 ? 54 : 64;
      container.innerHTML = `
      <div class="mg-prompt-banner dk-banner" id="dk-banner">
        🔦 いまからライトが光るよ！洞窟の中のナビアンを よく見ておぼえよう！
      </div>
      <div class="dk-cave" id="dk-cave">
        <div class="dk-grid" style="grid-template-columns: repeat(${cfg.cols}, 1fr);" id="dk-grid"></div>
        <div class="dk-darkness" id="dk-darkness"></div>
      </div>
      <div id="dk-answer-row" class="dk-answer-row"></div>
      <div class="mg-feedback" id="dk-fb">ライトが 一瞬だけ照らすから 集中して見ててね！✨</div>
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
        btn.innerHTML = nav ? `<div class="dk-nav-inner">${renderNavianSvg(nav.traits, { size: svgSize, anim: "idle" })}</div>` : `<div class="dk-rock-inner">🪨</div>`;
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
          <span class="shf-target-chip">
            ${renderNavianSvg(targetNav.traits, { size: 44, anim: "idle" })}
            <span><strong>${targetNav.name}</strong></span>
          </span>
          <span>🔦 さっき「${targetNav.name}」は どこにいたかな？</span>
          ${practice || level <= 1 ? `<button type="button" class="btn btn-gold btn-sm" id="dk-peek">🔦 チラッと照らす</button>` : ""}
        `;
          fbEl.textContent = "暗やみの洞窟のなかから、いた場所をタップしよう！";
          fbEl.style.color = "#473221";
          container.querySelector("#dk-peek")?.addEventListener("click", () => {
            if (destroyed || locked) return;
            flashCave(() => {
            });
          });
          spotButtons.forEach((btn, idx) => {
            btn.classList.add("is-clickable");
            btn.addEventListener("click", () => {
              if (destroyed || locked) return;
              if (idx === targetSpot) {
                locked = true;
                setSpotVis(true);
                darkEl.classList.add("lit");
                darkEl.style.background = "rgba(255,255,255,0.02)";
                btn.classList.add("found");
                score += Math.max(12, 25 - mistakes * 4);
                mistakes = 0;
                audio.playCorrect();
                audio.playNavianCry(targetNav.traits.soundType);
                spawnTapSparkle(btn, "🔦 みつけた！", "ok");
                spawnRoundBurst(container, "🔦");
                fbEl.textContent = `すごい記憶力！「${targetNav.name}」は そこにいたね！✨`;
                fbEl.style.color = "#2a8551";
                round++;
                schedule(() => round >= cfg.rounds ? cb.onComplete(score, maxScore) : startRound(), 1150);
              } else {
                mistakes++;
                audio.playWrong();
                btn.classList.remove("wrong");
                void btn.offsetWidth;
                btn.classList.add("wrong");
                const wasHere = occupants.get(idx);
                spawnTapSparkle(btn, wasHere ? `${wasHere.name}だった` : "いないよ", "miss");
                const targetRow = Math.floor(targetSpot / cfg.cols) + 1;
                fbEl.textContent = `💡 ヒント：上から ${targetRow}だんめ のあたりを思いだしてみよう！`;
                fbEl.style.color = "#c24545";
              }
            });
          });
        } else {
          const expectedCount = qType === "count-total" ? cfg.navianCount : colorCount;
          const promptText = qType === "count-total" ? "🔦 洞窟の中に ナビアンは「ぜんぶで なんびき」いたかな？" : `🔦 「${targetColor}いろ」のナビアンは なんびき いたかな？`;
          bannerEl.innerHTML = `
          <span>${promptText}</span>
          ${practice || level <= 1 ? `<button type="button" class="btn btn-gold btn-sm" id="dk-peek">🔦 チラッと照らす</button>` : ""}
        `;
          fbEl.textContent = "下の数字ボタンから えらんでね！";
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
            btn.textContent = `${num} ひき`;
            btn.addEventListener("click", () => {
              if (destroyed || locked) return;
              if (num === expectedCount) {
                locked = true;
                setSpotVis(true);
                darkEl.classList.add("lit");
                darkEl.style.background = "rgba(255,255,255,0.02)";
                btn.classList.add("btn-emerald");
                score += Math.max(12, 25 - mistakes * 4);
                mistakes = 0;
                audio.playCorrect();
                spawnTapSparkle(btn, "✨ せいかい！", "ok");
                spawnRoundBurst(container, "🔦");
                fbEl.textContent = `大せいかい！こたえは「${expectedCount}ひき」だったよ！✨`;
                fbEl.style.color = "#2a8551";
                round++;
                schedule(() => round >= cfg.rounds ? cb.onComplete(score, maxScore) : startRound(), 1150);
              } else {
                mistakes++;
                audio.playWrong();
                spawnTapSparkle(btn, "おしい！", "miss");
                fbEl.textContent = num < expectedCount ? "💡 もう少し たくさん いたよ！" : "💡 もう少し すくなかったかも！";
                fbEl.style.color = "#c24545";
              }
            });
            answerRow.appendChild(btn);
          });
        }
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

  // src/games/navian-fork-decision.ts
  var DOOR_HEX = {
    あか: { main: "#eb5959", frame: "#9e2828", label: "🔴 赤い扉" },
    あお: { main: "#4a99eb", frame: "#235c9c", label: "🔵 青い扉" },
    きいろ: { main: "#f4c23d", frame: "#b07b0c", label: "🟡 黄色い扉" },
    みどり: { main: "#44b574", frame: "#217043", label: "🟢 緑の扉" }
  };
  var SYMBOL_META = {
    star: { label: "⭐ 星マーク", color: "#ffd447" },
    heart: { label: "💗 ハートマーク", color: "#ff7fa8" },
    diamond: { label: "💎 ダイヤマーク", color: "#6cc0f5" },
    leaf: { label: "🍃 葉っぱマーク", color: "#59cc87" }
  };
  var ALL_RULES = [
    { id: "no-red-door", label: "🔴 赤い扉は 通らない", icon: "🚫🔴", matches: (b) => b.doorColor !== "あか" },
    { id: "no-blue-door", label: "🔵 青い扉は 通らない", icon: "🚫🔵", matches: (b) => b.doorColor !== "あお" },
    { id: "pick-yellow-door", label: "🟡 黄色い扉の 道をえらぶ", icon: "🚪🟡", matches: (b) => b.doorColor === "きいろ" },
    { id: "pick-blue-door", label: "🔵 青い扉の 道をえらぶ", icon: "🚪🔵", matches: (b) => b.doorColor === "あお" },
    { id: "pick-star", label: "⭐ 星マークの 道をえらぶ", icon: "⭐", matches: (b) => b.symbol === "star" },
    { id: "no-heart", label: "💗 ハートマークは 通らない", icon: "🚫💗", matches: (b) => b.symbol !== "heart" },
    { id: "pick-wings", label: "🪽 羽のあるナビアンの 道をえらぶ", icon: "🪽", matches: (b) => b.guardian.wings },
    { id: "no-horns", label: "🦄 角のあるナビアンの 道は通らない", icon: "🚫🦄", matches: (b) => b.guardian.horns === 0 },
    { id: "pick-horns", label: "🦄 角があるナビアンの 道をえらぶ", icon: "🦄", matches: (b) => b.guardian.horns > 0 }
  ];
  var DOOR_COLORS = ["あか", "あお", "きいろ", "みどり"];
  var SYMBOLS = ["star", "heart", "diamond", "leaf"];
  function pick2(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }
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
        doorColor: pick2(DOOR_COLORS),
        symbol: pick2(SYMBOLS),
        guardian: createRandomTraits({
          wings: Math.random() < 0.5,
          horns: Math.random() < 0.5 ? 0 : 2,
          hornColor: "あか"
        })
      };
      const ok = rules.every((r) => r.matches(candidate));
      if (ok === shouldMatch) return candidate;
    }
    const b = {
      doorColor: "みどり",
      symbol: "leaf",
      guardian: createRandomTraits({ wings: false, horns: 0 })
    };
    if (shouldMatch) {
      for (const r of rules) {
        if (r.id === "pick-yellow-door") b.doorColor = "きいろ";
        if (r.id === "pick-blue-door") b.doorColor = "あお";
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
        picked.push(pick2(unused));
      }
    }
    return picked;
  }
  function startNavianForkDecision(container, level, practice, cb) {
    let destroyed = false;
    const timers = [];
    const configs = [
      { stages: 3, forks: 2, choices: 2, initRules: 1, hasMidClue: false, allowTraits: false, allowPeek: true },
      { stages: 3, forks: 3, choices: 2, initRules: 2, hasMidClue: false, allowTraits: false, allowPeek: false },
      { stages: 3, forks: 3, choices: 3, initRules: 2, hasMidClue: true, allowTraits: true, allowPeek: false },
      { stages: 3, forks: 4, choices: 3, initRules: 2, hasMidClue: true, allowTraits: true, allowPeek: false },
      { stages: 3, forks: 4, choices: 3, initRules: 2, hasMidClue: true, allowTraits: true, allowPeek: false }
    ];
    const cfg = practice ? { stages: 2, forks: 2, choices: 2, initRules: 1, hasMidClue: false, allowTraits: false, allowPeek: true } : configs[Math.min(4, Math.max(0, level - 1))];
    let stage = 0;
    let score = 0;
    const totalForks = cfg.stages * cfg.forks;
    const maxScore = totalForks * 15;
    const schedule = (fn, ms) => {
      const id = window.setTimeout(() => {
        if (!destroyed) fn();
      }, ms);
      timers.push(id);
    };
    function startStage() {
      if (destroyed) return;
      const guideNav = NAVIANS[(stage + 4) % NAVIANS.length];
      const initialRules = buildRuleBundle(cfg.initRules, cfg.allowTraits);
      let extraRule = null;
      if (cfg.hasMidClue) {
        const existingIds = new Set(initialRules.map((r) => r.id));
        const candidates = ALL_RULES.filter(
          (r) => !existingIds.has(r.id) && !(r.id.includes("door") && initialRules.some((ir) => ir.id.includes("door"))) && !(r.id.includes("horns") && initialRules.some((ir) => ir.id.includes("horns")))
        );
        if (candidates.length > 0) extraRule = pick2(candidates);
      }
      let currentFork = 0;
      let midClueShown = false;
      const showBriefing = () => {
        cb.onStatus(`ステージ ${stage + 1} / ${cfg.stages}（ルールをおぼえよう）`);
        container.innerHTML = `
        <div class="mg-prompt-banner">
          🧭 <strong>${guideNav.name}</strong>：この「やくそく」をおぼえて 分かれ道を進もう！
        </div>
        <div class="fk-brief-card card-pop-in">
          <div class="fk-brief-guide">
            ${renderNavianSvg(guideNav.traits, { size: 78, anim: "idle" })}
            <div style="font-size:13px;font-weight:800;color:#8f4e0a;">${guideNav.name}のメモ</div>
          </div>
          <div class="fk-rules-list">
            ${initialRules.map(
          (r, idx) => `
              <div class="fk-rule-item">
                <span class="fk-rule-num">おやくそく ${idx + 1}</span>
                <span class="fk-rule-txt">${r.label}</span>
              </div>
            `
        ).join("")}
          </div>
          ${cfg.hasMidClue ? `<div style="font-size:13px;color:#7a5c44;font-weight:700;">※とちゅうで 新しいヒントが 1つふえるよ！このメモも忘れないでね。</div>` : ""}
          <button type="button" class="btn btn-emerald btn-lg" id="fk-go">🚀 おぼえた！出発する！</button>
        </div>
      `;
        container.querySelector("#fk-go")?.addEventListener("click", () => {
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
        cb.onStatus(`ステージ ${stage + 1} / ${cfg.stages}（あたらしい情報！）`);
        container.innerHTML = `
        <div class="mg-prompt-banner">📜 とちゅうの看板を 見つけたよ！</div>
        <div class="fk-brief-card card-pop-in">
          <div style="font-size:32px;">📜✨</div>
          <div style="font-size:16px;font-weight:800;color:#b54524;">あたらしい おやくそくが 追加された！</div>
          <div class="fk-rule-item fk-rule-new">
            <span class="fk-rule-num">ついか！</span>
            <span class="fk-rule-txt">${extraRule.label}</span>
          </div>
          <div style="font-size:13.5px;color:#63472e;font-weight:700;">
            さいしょの おやくそくと あわせて、ぜんぶ守れる道を選ぼう！
          </div>
          <button type="button" class="btn btn-emerald btn-lg" id="fk-mid-go">👍 わかった！先へ進む</button>
        </div>
      `;
        container.querySelector("#fk-mid-go")?.addEventListener("click", () => {
          audio.playPop();
          showFork();
        });
      };
      const showFork = () => {
        if (destroyed) return;
        if (extraRule && !midClueShown && currentFork === Math.floor(cfg.forks / 2)) {
          showMidClue();
          return;
        }
        cb.onStatus(`ステージ ${stage + 1}/${cfg.stages} ・ 分かれ道 ${currentFork + 1}/${cfg.forks}`);
        const activeRules = midClueShown && extraRule ? [...initialRules, extraRule] : [...initialRules];
        const validBranch = makeBranchMatching(activeRules, true);
        const branches = [{ data: validBranch, isValid: true }];
        for (let d = 1; d < cfg.choices; d++) {
          const wrong = makeBranchMatching(activeRules, false);
          branches.push({ data: wrong, isValid: false });
        }
        branches.sort(() => Math.random() - 0.5);
        let mistakesHere = 0;
        let locked = false;
        const pips = Array.from({ length: cfg.forks }, (_, i) => {
          const cls = i < currentFork ? "done" : i === currentFork ? "now" : "";
          return `<span class="fk-pip ${cls}">${i < currentFork ? "✓" : i + 1}</span>`;
        }).join('<span class="fk-pip-line">→</span>');
        container.innerHTML = `
        <div class="mg-prompt-banner">
          <span>🌲 おぼえた「おやくそく」に合う道を えらぼう！</span>
          ${cfg.allowPeek ? `<button type="button" class="btn btn-cream btn-sm" id="fk-peek">👀 メモを見る</button>` : ""}
        </div>
        <div class="fk-progress-row">${pips}<span class="fk-pip-line">→</span><span class="fk-pip goal">🏁</span></div>
        <div class="fk-branches-grid" style="grid-template-columns: repeat(${cfg.choices}, 1fr);" id="fk-branches"></div>
        <div class="mg-feedback" id="fk-fb">どの道なら、おやくそくを ぜんぶ守れるかな？</div>
      `;
        const fbEl = container.querySelector("#fk-fb");
        const gridEl = container.querySelector("#fk-branches");
        container.querySelector("#fk-peek")?.addEventListener("click", () => {
          audio.playPop();
          fbEl.textContent = `📝 メモ：${activeRules.map((r) => r.label).join(" ／ ")}`;
          fbEl.style.color = "#8f4e0a";
        });
        branches.forEach((b, idx) => {
          const sym = SYMBOL_META[b.data.symbol];
          const door = DOOR_HEX[b.data.doorColor];
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = "fk-branch-btn";
          btn.innerHTML = `
          <div class="fk-branch-head">道 ${["A", "B", "C"][idx]}</div>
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
              <span>${b.data.guardian.wings ? "羽あり" : "羽なし"}・角${b.data.guardian.horns}本</span>
            </div>
          </div>
        `;
          btn.addEventListener("click", () => {
            if (destroyed || locked) return;
            if (b.isValid) {
              locked = true;
              btn.classList.add("found");
              score += Math.max(6, 15 - mistakesHere * 4);
              audio.playCorrect();
              spawnTapSparkle(btn, "✨ すすめる！", "ok");
              fbEl.textContent = "ナイス判断！おやくそくどおりの安全な道だね！✨";
              fbEl.style.color = "#2a8551";
              currentFork++;
              if (currentFork >= cfg.forks) {
                spawnRoundBurst(container, "🏁");
                stage++;
                schedule(() => stage >= cfg.stages ? cb.onComplete(score, maxScore) : startStage(), 950);
              } else {
                schedule(showFork, 720);
              }
            } else {
              mistakesHere++;
              audio.playWrong();
              btn.classList.remove("wrong");
              void btn.offsetWidth;
              btn.classList.add("wrong");
              const broken = activeRules.find((r) => !r.matches(b.data));
              spawnTapSparkle(btn, "おやくそく確認！", "miss");
              fbEl.textContent = broken ? `💡 あっ！「${broken.label}」をおもいだそう！` : "💡 ちがう条件を見おとしてないかな？";
              fbEl.style.color = "#c24545";
            }
          });
          gridEl.appendChild(btn);
        });
      };
      showBriefing();
    }
    startStage();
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
          { id: "p1", kind: "wood", len: 2, label: "2マス板", icon: "🪵" },
          { id: "p2", kind: "wood", len: 2, label: "2マス板", icon: "🪵" },
          { id: "p3", kind: "wood", len: 1, label: "1マス板", icon: "🟫" }
        ],
        hint: "4マスぜんぶに板をならべよう！"
      },
      {
        gapLen: 4,
        rockSlots: [],
        needsSturdy: false,
        parts: [
          { id: "p1", kind: "wood", len: 3, label: "3マス板", icon: "🪵" },
          { id: "p2", kind: "wood", len: 1, label: "1マス板", icon: "🟫" },
          { id: "p3", kind: "wood", len: 2, label: "2マス板", icon: "🪵" }
        ],
        hint: "3マスと1マスをあわせると4マスになるよ！"
      }
    ],
    // Lv.2: length 5, exact combination
    [
      {
        gapLen: 5,
        rockSlots: [],
        needsSturdy: false,
        parts: [
          { id: "p1", kind: "wood", len: 3, label: "3マス板", icon: "🪵" },
          { id: "p2", kind: "wood", len: 2, label: "2マス板", icon: "🪵" },
          { id: "p3", kind: "wood", len: 2, label: "2マス板", icon: "🪵" }
        ],
        hint: "3マスと2マスでぴったり5マス！"
      },
      {
        gapLen: 5,
        rockSlots: [],
        needsSturdy: false,
        parts: [
          { id: "p1", kind: "wood", len: 2, label: "2マス板", icon: "🪵" },
          { id: "p2", kind: "wood", len: 2, label: "2マス板", icon: "🪵" },
          { id: "p3", kind: "wood", len: 1, label: "1マス板", icon: "🟫" }
        ],
        hint: "すきまがなくなるように ぜんぶの板をつなげよう！"
      }
    ],
    // Lv.3: length 5-6 + 1 rock obstacle (requires arch!)
    [
      {
        gapLen: 5,
        rockSlots: [2],
        needsSturdy: false,
        parts: [
          { id: "p1", kind: "wood", len: 2, label: "2マス板", icon: "🪵" },
          { id: "p2", kind: "arch", len: 1, label: "アーチ橋(岩OK)", icon: "🌉" },
          { id: "p3", kind: "wood", len: 2, label: "2マス板", icon: "🪵" }
        ],
        hint: "🪨 岩のある場所には「アーチ橋」をおこう！"
      },
      {
        gapLen: 6,
        rockSlots: [3],
        needsSturdy: false,
        parts: [
          { id: "p1", kind: "wood", len: 3, label: "3マス板", icon: "🪵" },
          { id: "p2", kind: "arch", len: 2, label: "2マスアーチ", icon: "🌉" },
          { id: "p3", kind: "wood", len: 1, label: "1マス板", icon: "🟫" }
        ],
        hint: "岩のうえを「アーチ橋」でまたごう！"
      }
    ],
    // Lv.4: plump Navian needs sturdy/arch parts + rock
    [
      {
        gapLen: 5,
        rockSlots: [2],
        needsSturdy: true,
        parts: [
          { id: "p1", kind: "sturdy", len: 2, label: "じょうぶ板(2)", icon: "🧱" },
          { id: "p2", kind: "arch", len: 1, label: "アーチ橋(1)", icon: "🌉" },
          { id: "p3", kind: "sturdy", len: 2, label: "じょうぶ板(2)", icon: "🧱" },
          { id: "p4", kind: "wood", len: 2, label: "ほそい板(2)", icon: "🪵" }
        ],
        hint: "ふっくらナビアンは「じょうぶ板」か「アーチ橋」じゃないとわたれないよ！"
      },
      {
        gapLen: 6,
        rockSlots: [1],
        needsSturdy: true,
        parts: [
          { id: "p1", kind: "arch", len: 2, label: "アーチ橋(2)", icon: "🌉" },
          { id: "p2", kind: "sturdy", len: 3, label: "じょうぶ板(3)", icon: "🧱" },
          { id: "p3", kind: "sturdy", len: 1, label: "じょうぶ板(1)", icon: "🧱" },
          { id: "p4", kind: "wood", len: 3, label: "ほそい板(3)", icon: "🪵" }
        ],
        hint: "ほそい板はつかわず、じょうぶ板とアーチ橋でつなごう！"
      }
    ],
    // Lv.5: length 6-7 + 2 rocks + sturdy constraint
    [
      {
        gapLen: 6,
        rockSlots: [1, 4],
        needsSturdy: true,
        parts: [
          { id: "p1", kind: "arch", len: 2, label: "アーチ橋(2)", icon: "🌉" },
          { id: "p2", kind: "sturdy", len: 2, label: "じょうぶ板(2)", icon: "🧱" },
          { id: "p3", kind: "arch", len: 2, label: "アーチ橋(2)", icon: "🌉" },
          { id: "p4", kind: "wood", len: 2, label: "ほそい板(2)", icon: "🪵" }
        ],
        hint: "2つの岩にそれぞれ「アーチ橋」をかぶせよう！"
      },
      {
        gapLen: 7,
        rockSlots: [2, 5],
        needsSturdy: false,
        parts: [
          { id: "p1", kind: "wood", len: 2, label: "2マス板", icon: "🪵" },
          { id: "p2", kind: "arch", len: 2, label: "アーチ橋(2)", icon: "🌉" },
          { id: "p3", kind: "wood", len: 1, label: "1マス板", icon: "🟫" },
          { id: "p4", kind: "arch", len: 2, label: "アーチ橋(2)", icon: "🌉" }
        ],
        hint: "長さ7マスと2つの岩をぜんぶクリアする組み合わせを見つけよう！"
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
    const maxScore = rounds * 30;
    const schedule = (fn, ms) => {
      const id = window.setTimeout(() => {
        if (!destroyed) fn();
      }, ms);
      timers.push(id);
    };
    function startRound() {
      cb.onStatus(`だい ${round + 1} もん / ${rounds}`);
      const puz = puzzles[round % puzzles.length];
      const walker = puz.needsSturdy ? NAVIANS.find((n) => n.traits.bodyShape === "ふっくら") ?? NAVIANS[0] : NAVIANS.find((n) => n.landId === "hirameki") ?? NAVIANS[4];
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
          🌉 ${walker.name}が むこう岸へわたれるように 橋をかけよう！
          ${puz.needsSturdy ? `<span class="hs-cond-pill">⚠️ ふっくら体型：「じょうぶ板」か「アーチ橋」が必要！</span>` : ""}
          ${puz.rockSlots.length > 0 ? `<span class="hs-cond-pill">🪨 岩のうえは「アーチ橋」だけOK！</span>` : ""}
        </div>
        <div class="brg-scene">
          <div class="brg-cliff brg-cliff-left">
            ${walkerStep === -1 ? renderNavianSvg(walker.traits, { size: 68, anim: "idle" }) : ""}
            <span class="brg-cliff-lbl">スタート</span>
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
                  <div class="brg-slot-top">${owner ? owner.icon : "＋"}</div>
                  <div class="brg-slot-num">${s + 1}</div>
                  ${hasRock ? `<div class="brg-rock" title="岩のしょうがいぶつ">🪨</div>` : `<div class="brg-water">🌊</div>`}
                </button>
              `;
        }).join("")}
          </div>
          <div class="brg-cliff brg-cliff-right">
            ${walkerStep === puz.gapLen ? renderNavianSvg(walker.traits, { size: 68, anim: "bounce", expression: "wink" }) : '<span style="font-size:30px;">🏁</span>'}
            <span class="brg-cliff-lbl">ゴール</span>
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
                  <span class="brg-part-len">${"■".repeat(p.len)}</span>
                </button>
              `;
        }).join("")}
        </div>
        <div style="margin-top:10px;display:flex;gap:10px;justify-content:center;flex-wrap:wrap;">
          <button type="button" class="btn btn-cream btn-sm" id="brg-reset">↩ やりなおす</button>
          <button type="button" class="btn btn-emerald" id="brg-test">🐾 わたってみる！</button>
        </div>
        <div class="mg-feedback" id="brg-fb" style="color:${fbColor};">${feedbackMsg ?? "下のパーツをえらんで、橋のマスをタップしておこう！（置いたパーツをタップではずせるよ）"}</div>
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
            renderBoard("おきたいマス（スタート側）をタップしてね！");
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
              renderBoard(`${existing.label} をはずしたよ！`);
              return;
            }
            if (!selectedPartId) {
              renderBoard("まず下のパーツを1つえらんでね！", "#b8660b");
              return;
            }
            const part = puz.parts.find((p) => p.id === selectedPartId);
            if (!part) return;
            if (slot + part.len > puz.gapLen) {
              audio.playWrong();
              renderBoard(`💡 はみだしちゃうよ！あと ${puz.gapLen - slot} マスしかないから、もう少し左におこう！`, "#c24545");
              return;
            }
            for (let k = 0; k < part.len; k++) {
              if (getSlotOwner(slot + k)) {
                audio.playWrong();
                renderBoard("💡 べつのパーツとかさなっちゃうよ！あいているマスにおこう！", "#c24545");
                return;
              }
            }
            audio.playPop();
            placed.set(part.id, slot);
            const nextUnused = puz.parts.find((p) => !placed.has(p.id));
            selectedPartId = nextUnused?.id ?? null;
            renderBoard(`${part.label} をおいたよ！`);
          });
        });
        container.querySelector("#brg-reset")?.addEventListener("click", () => {
          if (destroyed || locked) return;
          audio.playPop();
          placed.clear();
          selectedPartId = puz.parts[0]?.id ?? null;
          renderBoard("橋をリセットしたよ！もういちどくみたてよう♪");
        });
        container.querySelector("#brg-test")?.addEventListener("click", () => {
          if (destroyed || locked) return;
          for (let s = 0; s < puz.gapLen; s++) {
            const owner = getSlotOwner(s);
            if (!owner) {
              mistakes++;
              audio.playWrong();
              renderBoard(`💡 ${s + 1}ばんめのマスに すきま があるよ！${puz.hint}`, "#c24545");
              return;
            }
            if (rockSet.has(s) && owner.kind !== "arch") {
              mistakes++;
              audio.playWrong();
              renderBoard(`💡 ${s + 1}ばんめの岩にぶつかっちゃう！岩のうえは「アーチ橋」をおこう！`, "#c24545");
              return;
            }
            if (puz.needsSturdy && owner.kind === "wood") {
              mistakes++;
              audio.playWrong();
              renderBoard(`💡 ${s + 1}ばんめの「ほそい板」はふっくらナビアンには弱いかも！「じょうぶ板」か「アーチ橋」を使おう！`, "#c24545");
              return;
            }
          }
          locked = true;
          audio.playNavianCry(walker.traits.soundType);
          for (let step = 0; step <= puz.gapLen; step++) {
            schedule(() => {
              audio.playPop();
              renderBoard(
                step === puz.gapLen ? `🎉 わたれたー！${walker.name}が大よろこびしてるよ！✨` : "トコトコ… わたっているよ！",
                "#2a8551",
                step
              );
              if (step === puz.gapLen) {
                score += Math.max(15, 30 - mistakes * 4);
                mistakes = 0;
                audio.playCorrect();
                spawnRoundBurst(container, "🌉");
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
  function pick3(arr) {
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
      label: `「${c}」いろ`,
      check: (t) => t.mainColor === c,
      mismatchHint: (t) => `この子は「${t.mainColor}」いろだよ。「${c}」いろをさがそう！`,
      applyTo: (t) => {
        t.mainColor = c;
      },
      breakOn: (t) => {
        const others = NAVIAN_COLORS.filter((x) => x !== c);
        t.mainColor = pick3(others);
      }
    };
  }
  function makeRedHornsRule(n) {
    return {
      label: `あかい角が${n}本`,
      check: (t) => t.horns === n && t.hornColor === "あか",
      mismatchHint: (t) => {
        if (t.horns !== n) return `この子は角が${t.horns}本だよ。角が${n}本の子をさがそう！`;
        return `角は${n}本だけど「${t.hornColor}」いろだよ。あかい角の子をさがそう！`;
      },
      applyTo: (t) => {
        t.horns = n;
        t.hornColor = "あか";
      },
      breakOn: (t) => {
        if (Math.random() < 0.65) {
          const others = NAVIAN_HORNS.filter((h) => h !== n);
          t.horns = pick3(others);
        } else {
          t.horns = n;
          t.hornColor = Math.random() < 0.5 ? "きいろ" : "しろ";
        }
      }
    };
  }
  function makeWingsRule(hasWings) {
    return {
      label: hasWings ? "羽がある" : "羽がない",
      check: (t) => t.wings === hasWings,
      mismatchHint: (t) => t.wings ? "この子には羽があるよ！羽がない子をさがそう！" : "この子には羽がないよ！羽がある子をさがそう！",
      applyTo: (t) => {
        t.wings = hasWings;
      },
      breakOn: (t) => {
        t.wings = !hasWings;
      }
    };
  }
  function makeEarsRule(ears) {
    const lbl = ears === "なし" ? "耳がない" : `${ears}耳がある`;
    return {
      label: lbl,
      check: (t) => t.ears === ears,
      mismatchHint: (t) => `この子の耳は「${t.ears}」だよ。${lbl}子をさがそう！`,
      applyTo: (t) => {
        t.ears = ears;
      },
      breakOn: (t) => {
        t.ears = pick3(NAVIAN_EARS.filter((e) => e !== ears));
      }
    };
  }
  function makeTailRule(tail) {
    const lbl = tail === "なし" ? "しっぽがない" : `${tail}のしっぽ`;
    return {
      label: lbl,
      check: (t) => t.tail === tail,
      mismatchHint: (t) => `この子のしっぽは「${t.tail}」だよ。${lbl}の子をさがそう！`,
      applyTo: (t) => {
        t.tail = tail;
      },
      breakOn: (t) => {
        t.tail = pick3(NAVIAN_TAILS.filter((x) => x !== tail));
      }
    };
  }
  function makeShapeRule(shape) {
    return {
      label: `「${shape}」のからだ`,
      check: (t) => t.bodyShape === shape,
      mismatchHint: (t) => `この子は「${t.bodyShape}」の形だよ。「${shape}」をさがそう！`,
      applyTo: (t) => {
        t.bodyShape = shape;
      },
      breakOn: (t) => {
        t.bodyShape = pick3(NAVIAN_SHAPES.filter((s) => s !== shape));
      }
    };
  }
  function startNavianHunter(container, level, practice, cb) {
    let destroyed = false;
    const timers = [];
    const configs = [
      { cols: 3, total: 6, targets: 1, ruleCount: 1, lookalike: false, tilt: false, rounds: 3 },
      { cols: 3, total: 9, targets: 2, ruleCount: 1, lookalike: false, tilt: false, rounds: 3 },
      { cols: 4, total: 12, targets: 2, ruleCount: 1, lookalike: true, tilt: false, rounds: 4 },
      { cols: 4, total: 12, targets: 2, ruleCount: 2, lookalike: true, tilt: false, rounds: 4 },
      { cols: 4, total: 16, targets: 3, ruleCount: 2, lookalike: true, tilt: true, rounds: 4 }
    ];
    const cfg = practice ? { cols: 3, total: 6, targets: 1, ruleCount: 1, lookalike: false, tilt: false, rounds: 2 } : configs[Math.min(4, Math.max(0, level - 1))];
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
    function pickRulesForRound() {
      const colorR = makeColorRule(pick3(NAVIAN_COLORS));
      const singlePool = [
        makeRedHornsRule(2),
        makeRedHornsRule(1),
        makeWingsRule(true),
        makeEarsRule("大きい"),
        makeTailRule("しま模様"),
        makeTailRule("長い"),
        makeShapeRule(pick3(NAVIAN_SHAPES))
      ];
      if (cfg.ruleCount === 1) {
        return [pick3([colorR, ...singlePool])];
      }
      return [colorR, pick3(singlePool)];
    }
    function startRound() {
      cb.onStatus(`だい ${round + 1} もん / ${cfg.rounds}`);
      const rules = pickRulesForRound();
      const promptText = rules.map((r) => r.label).join(" で ");
      const baseTemplate = createRandomTraits();
      rules.forEach((r) => r.applyTo(baseTemplate));
      const cells = [];
      for (let i = 0; i < cfg.targets; i++) {
        const t = createRandomTraits({
          expression: pick3(["happy", "wink", "surprised"])
        });
        rules.forEach((r) => r.applyTo(t));
        cells.push({
          traits: t,
          isTarget: true,
          rotate: cfg.tilt ? Math.round((Math.random() - 0.5) * 26) : 0,
          flipX: cfg.tilt && Math.random() < 0.5
        });
      }
      let guard = 0;
      while (cells.length < cfg.total && guard < 200) {
        guard++;
        const t = cfg.lookalike ? { ...baseTemplate, expression: pick3(["happy", "wink", "sleepy"]) } : createRandomTraits({ expression: pick3(["happy", "wink"]) });
        const ruleToBreak = pick3(rules);
        ruleToBreak.breakOn(t);
        if (rules.every((r) => r.check(t))) continue;
        cells.push({
          traits: t,
          isTarget: false,
          rotate: cfg.tilt ? Math.round((Math.random() - 0.5) * 26) : 0,
          flipX: cfg.tilt && Math.random() < 0.5
        });
      }
      const board = shuffle3(cells);
      const svgSize = cfg.total >= 16 ? 68 : cfg.total >= 12 ? 76 : 88;
      let found = 0;
      let locked = false;
      container.innerHTML = `
      <div class="mg-prompt-banner nv-hunter-banner">
        <span class="nv-hunter-tag">🔎 おだい</span>
        <span class="nv-hunter-prompt"><strong>${promptText}</strong> ナビアンを <strong>${cfg.targets}ひき</strong> さがそう！</span>
      </div>
      <div class="nv-hunter-board" style="grid-template-columns: repeat(${cfg.cols}, 1fr);"></div>
      <div class="mg-feedback" id="nh-fb">角・耳・羽・しっぽ・色をよくかんさつしてタップしてね！</div>
    `;
      const boardEl = container.querySelector(".nv-hunter-board");
      const fbEl = container.querySelector("#nh-fb");
      board.forEach((cell) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "nv-card-btn";
        btn.innerHTML = renderNavianSvg(cell.traits, {
          size: svgSize,
          rotateDeg: cell.rotate,
          flipX: cell.flipX,
          anim: "idle"
        });
        btn.addEventListener("click", () => {
          if (destroyed || locked || btn.classList.contains("found")) return;
          if (cell.isTarget) {
            btn.classList.add("found");
            found++;
            audio.playCorrect();
            audio.playNavianCry(cell.traits.soundType);
            spawnTapSparkle(btn, "✨ みつけた！", "ok");
            if (found >= cfg.targets) {
              locked = true;
              score += Math.max(12, 25 - mistakes * 3);
              mistakes = 0;
              spawnRoundBurst(container, "🌟");
              fbEl.textContent = `やったー！${promptText}ナビアンを ぜんぶ見つけたよ！✨`;
              fbEl.style.color = "#2a8551";
              round++;
              if (round >= cfg.rounds) {
                schedule(() => cb.onComplete(score, maxScore), 780);
              } else {
                schedule(() => startRound(), 920);
              }
            } else {
              fbEl.textContent = `ナイス観察！あと ${cfg.targets - found} ひき さがそう！`;
              fbEl.style.color = "#2a8551";
            }
          } else {
            mistakes++;
            audio.playWrong();
            btn.classList.remove("wrong");
            void btn.offsetWidth;
            btn.classList.add("wrong");
            const failedRule = rules.find((r) => !r.check(cell.traits)) ?? rules[0];
            const hint = failedRule.mismatchHint(cell.traits);
            spawnTapSparkle(btn, "ヒント！", "miss");
            fbEl.textContent = `💡 ${hint}`;
            fbEl.style.color = "#c24545";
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
      cb.onStatus(`だい ${round + 1} もん / ${cfg.rounds}`);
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
      const chosenNavs = shuffle4(NAVIANS).slice(0, cfg.lanes);
      const targetNav = chosenNavs[targetStartIdx];
      const goalTraits = Array.from({ length: cfg.lanes }, (_, idx) => {
        if (cfg.similarGoals) {
          return createRandomTraits({
            mainColor: targetNav.traits.mainColor,
            horns: idx % 3,
            wings: idx % 2 === 0
          });
        }
        return chosenNavs[(idx + 1) % chosenNavs.length].traits;
      });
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
      const topRowHtml = chosenNavs.map((nav, idx) => {
        const isTarget = idx === targetStartIdx;
        return `
          <div class="lc-node${isTarget ? " lc-start-target" : ""}">
            ${isTarget ? `<div class="lc-arrow-badge">👇 この子！</div>` : '<div class="lc-arrow-spacer"></div>'}
            ${renderNavianSvg(nav.traits, { size: cfg.lanes >= 5 ? 54 : 62, anim: isTarget ? "bounce" : "none" })}
          </div>
        `;
      }).join("");
      const goalRowHtml = goalTraits.map((tr, laneIdx) => `
        <button type="button" class="lc-goal-btn" data-goal="${laneIdx}">
          ${renderNavianSvg(tr, { size: cfg.lanes >= 5 ? 54 : 62, anim: "idle" })}
          <span class="lc-goal-num">${laneIdx + 1}</span>
        </button>
      `).join("");
      container.innerHTML = `
      <div class="mg-prompt-banner">
        🧵 <strong>${targetNav.name}</strong> の線を目でおいかけて、ゴールのナビアンをタップしよう！
      </div>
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
      <div class="mg-feedback" id="lc-fb">指や目でゆっくり線をたどって、ゴールをえらんでね！</div>
    `;
      const fbEl = container.querySelector("#lc-fb");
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
            spawnTapSparkle(btn, "✨ ゴール！", "ok");
            spawnRoundBurst(container, "🧵");
            fbEl.textContent = `だいせいかい！${goalLane + 1}ばんのゴールに つながっていたよ！✨`;
            fbEl.style.color = "#2a8551";
            round++;
            schedule(() => round >= cfg.rounds ? cb.onComplete(score, maxScore) : startRound(), 1050);
          } else {
            mistakes++;
            audio.playWrong();
            btn.classList.remove("wrong");
            void btn.offsetWidth;
            btn.classList.add("wrong");
            spawnTapSparkle(btn, "もういちど♪", "miss");
            if (highlightPath) {
              highlightPath.setAttribute("opacity", "0.45");
              schedule(() => highlightPath.setAttribute("opacity", "0"), 650);
            }
            fbEl.textContent = `💡 おしい！線がまじわるところを もういちどゆっくり目で追ってみよう♪`;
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
  function startNavianMirror(container, level, practice, cb) {
    let destroyed = false;
    const timers = [];
    const configs = [
      { size: 3, count: 2, mode: "lr", rounds: 3 },
      { size: 3, count: 3, mode: "lr", rounds: 3 },
      { size: 3, count: 3, mode: "ud", rounds: 3 },
      { size: 4, count: 3, mode: "lr", rounds: 4 },
      { size: 3, count: 3, mode: "rot90", rounds: 4 }
    ];
    const cfg = practice ? { size: 3, count: 2, mode: "lr", rounds: 2 } : configs[Math.min(4, Math.max(0, level - 1))];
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
    function transformIndex(idx, size, mode) {
      const r = Math.floor(idx / size);
      const c = idx % size;
      if (mode === "lr") return r * size + (size - 1 - c);
      if (mode === "ud") return (size - 1 - r) * size + c;
      return c * size + (size - 1 - r);
    }
    function startRound() {
      cb.onStatus(`だい ${round + 1} もん / ${cfg.rounds}`);
      const visitor = NAVIANS[(round + 6) % NAVIANS.length];
      const total = cfg.size * cfg.size;
      const indices = Array.from({ length: total }, (_, i) => i).sort(() => Math.random() - 0.5);
      const leftSet = new Set(indices.slice(0, cfg.count));
      const expectedSet = /* @__PURE__ */ new Set();
      leftSet.forEach((idx) => expectedSet.add(transformIndex(idx, cfg.size, cfg.mode)));
      const playerSet = /* @__PURE__ */ new Set();
      let locked = false;
      const modeMeta = {
        lr: {
          title: `🪞 左右かがみ！左の島と「左右はんたい」の場所に ${visitor.name} をおこう！`,
          divider: "🪞<br>左<br>右",
          hint: "かがみに近い列は近く、遠い列は遠くにおくとピッタリになるよ！"
        },
        ud: {
          title: `🪞 上下かがみ！左の島と「上下はんたい」の場所に ${visitor.name} をおこう！`,
          divider: "🪞<br>上<br>下",
          hint: "いちばん上の行は いちばん下の行にうつるよ！"
        },
        rot90: {
          title: `🔄 90ど回転！左の島を「みぎに1回くるっと回した」場所に ${visitor.name} をおこう！`,
          divider: "🔄<br>90°",
          hint: "上の行が 右の列にくるように 頭の中でくるっと回してみよう！"
        }
      };
      const meta = modeMeta[cfg.mode];
      const svgSize = cfg.size >= 4 ? 42 : 52;
      container.innerHTML = `
      <div class="mg-prompt-banner">${meta.title}</div>
      <div class="mirror-wrap" style="--cols:${cfg.size};--rows:${cfg.size};">
        <div class="mirror-island">
          <div class="sd-label">🏝️ おてほん</div>
          <div class="mirror-grid" id="nm-left" style="grid-template-columns: repeat(${cfg.size}, 1fr);"></div>
        </div>
        <div class="mirror-divider">${meta.divider}</div>
        <div class="mirror-island mirror-island-right">
          <div class="sd-label">🪞 かがみの島</div>
          <div class="mirror-grid" id="nm-right" style="grid-template-columns: repeat(${cfg.size}, 1fr);"></div>
        </div>
      </div>
      <div style="margin-top:10px;display:flex;gap:10px;justify-content:center;">
        <button type="button" class="btn btn-cream btn-sm" id="nm-clear">↩ クリア</button>
        <button type="button" class="btn btn-emerald" id="nm-check">✨ これでOK！</button>
      </div>
      <div class="mg-feedback" id="nm-fb">右のマスをタップして ${visitor.name} を ${cfg.count}ひき ならべよう！</div>
    `;
      const leftEl = container.querySelector("#nm-left");
      const rightEl = container.querySelector("#nm-right");
      const fbEl = container.querySelector("#nm-fb");
      const leftSvg = renderNavianSvg(visitor.traits, { size: svgSize, anim: "idle" });
      const rightSvg = renderNavianSvg(visitor.traits, {
        size: svgSize,
        flipX: cfg.mode === "lr",
        flipY: cfg.mode === "ud",
        rotateDeg: cfg.mode === "rot90" ? 90 : 0,
        anim: "idle"
      });
      for (let i = 0; i < total; i++) {
        const div = document.createElement("div");
        div.className = "mirror-cell" + (leftSet.has(i) ? " has-flower" : "");
        div.innerHTML = leftSet.has(i) ? leftSvg : "";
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
            btn.innerHTML = rightSvg;
          }
          fbEl.textContent = `いま ${playerSet.size} / ${cfg.count} ひき おいているよ！`;
          fbEl.style.color = "#7a5c44";
        });
        rightEl.appendChild(btn);
        rightCells.push(btn);
      }
      container.querySelector("#nm-clear")?.addEventListener("click", () => {
        if (destroyed || locked) return;
        audio.playPop();
        playerSet.clear();
        rightCells.forEach((b) => {
          b.classList.remove("has-flower", "wrong");
          b.innerHTML = "";
        });
        fbEl.textContent = "やりなおしたよ！もういちどならべてみよう♪";
        fbEl.style.color = "#7a5c44";
      });
      container.querySelector("#nm-check")?.addEventListener("click", () => {
        if (destroyed || locked) return;
        const isMatch = playerSet.size === expectedSet.size && [...expectedSet].every((idx) => playerSet.has(idx));
        if (isMatch) {
          locked = true;
          score += Math.max(12, 25 - mistakes * 4);
          mistakes = 0;
          audio.playCorrect();
          audio.playNavianCry(visitor.traits.soundType);
          rightCells.forEach((b, idx) => {
            if (expectedSet.has(idx)) b.classList.add("lit");
          });
          spawnTapSparkle(rightEl, "🪞 ぴったり！✨", "ok");
          spawnRoundBurst(container, "🪞");
          fbEl.textContent = `パーフェクト！かがみの世界とピッタリそろったよ！✨`;
          fbEl.style.color = "#2a8551";
          round++;
          schedule(() => round >= cfg.rounds ? cb.onComplete(score, maxScore) : startRound(), 1e3);
        } else {
          mistakes++;
          audio.playWrong();
          rightCells.forEach((b, idx) => {
            if (playerSet.has(idx) && !expectedSet.has(idx)) {
              b.classList.add("wrong");
            }
          });
          spawnTapSparkle(rightEl, "ヒント！", "miss");
          fbEl.textContent = `💡 おしい！${meta.hint}`;
          fbEl.style.color = "#c24545";
        }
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

  // src/games/navian-otsukai.ts
  var ITEMS = [
    { id: "red-berry", name: "赤い実", emoji: "🍓", bg: "#ffe3e3" },
    { id: "blue-flower", name: "青い花", emoji: "💠", bg: "#dff0ff" },
    { id: "star-stone", name: "星の石", emoji: "⭐", bg: "#fff5cc" },
    { id: "gold-acorn", name: "どんぐり", emoji: "🌰", bg: "#f5e4d0" },
    { id: "green-leaf", name: "緑の葉", emoji: "🍃", bg: "#dff7e6" },
    { id: "pink-shell", name: "ピンクの貝", emoji: "🐚", bg: "#ffe0f0" }
  ];
  function shuffle5(arr) {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }
  function startNavianOtsukai(container, level, practice, cb) {
    let destroyed = false;
    const timers = [];
    const configs = [
      { itemKinds: 1, maxQty: 2, hideOrder: false, fieldCount: 8, rounds: 3 },
      { itemKinds: 2, maxQty: 2, hideOrder: false, fieldCount: 10, rounds: 3 },
      { itemKinds: 2, maxQty: 2, hideOrder: true, fieldCount: 12, rounds: 4 },
      { itemKinds: 3, maxQty: 2, hideOrder: true, fieldCount: 12, rounds: 4 },
      { itemKinds: 3, maxQty: 3, hideOrder: true, fieldCount: 15, rounds: 4 }
    ];
    const cfg = practice ? { itemKinds: 1, maxQty: 2, hideOrder: false, fieldCount: 8, rounds: 2 } : configs[Math.min(4, Math.max(0, level - 1))];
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
      cb.onStatus(`だい ${round + 1} もん / ${cfg.rounds}`);
      const requester = NAVIANS.filter((n) => n.traits.specialty === "おつかい" || n.landId === "oboeru")[round % 4] ?? NAVIANS[0];
      const chosenItems = shuffle5(ITEMS).slice(0, cfg.itemKinds);
      const order = chosenItems.map((item, i) => ({
        item,
        qty: i === 0 ? Math.min(cfg.maxQty, 1 + Math.floor(Math.random() * cfg.maxQty)) : 1 + Math.floor(Math.random() * Math.min(2, cfg.maxQty))
      }));
      const orderText = order.map((o) => `${o.item.emoji}${o.item.name}を ${o.qty}こ`).join("、");
      const showRequestPhase = () => {
        audio.playNavianCry(requester.traits.soundType);
        container.innerHTML = `
        <div class="ot-request-card">
          <div class="ot-navian-wrap">
            ${renderNavianSvg(requester.traits, { size: 112, anim: "bounce" })}
            <div class="ot-navian-name">${requester.name}のおねがい</div>
          </div>
          <div class="ot-speech-bubble">
            <div style="font-size:14px;color:#7a5c44;margin-bottom:8px;">「これを あつめてきてほしいな！」</div>
            <div class="ot-order-chips">
              ${order.map(
          (o) => `
                <div class="ot-order-chip" style="background:${o.item.bg};">
                  <span style="font-size:28px;">${o.item.emoji}</span>
                  <span><strong>${o.item.name}</strong> × ${o.qty}こ</span>
                </div>
              `
        ).join("")}
            </div>
            ${cfg.hideOrder ? `<div style="font-size:12.5px;color:#b8660b;margin-top:8px;">🧠 しっかりおぼえたら出発しよう！（わすれたら「メモを見る」もOK）</div>` : `<div style="font-size:12.5px;color:#2a7549;margin-top:8px;">📝 おねがいを見ながらゆっくり集められるよ！</div>`}
          </div>
          <button type="button" class="btn btn-emerald btn-lg" id="ot-go">🧺 おつかいへ出発！</button>
        </div>
      `;
        container.querySelector("#ot-go")?.addEventListener("click", () => {
          audio.playPop();
          showCollectPhase();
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
        const cols = cfg.fieldCount >= 12 ? 4 : 4;
        const renderMemoHtml = () => peekVisible ? order.map((o) => `<span class="ot-mini-chip" style="background:${o.item.bg};">${o.item.emoji}${o.item.name}×${o.qty}</span>`).join("") : `<span style="color:#7a5c44;font-size:13px;">🧠 おぼえた内容を思いだして集めよう！</span>`;
        container.innerHTML = `
        <div class="mg-prompt-banner ot-top-bar">
          <div id="ot-memo-area" style="display:flex;flex-wrap:wrap;gap:6px;align-items:center;">${renderMemoHtml()}</div>
          ${cfg.hideOrder ? `<button type="button" class="btn btn-cream btn-sm" id="ot-peek">📝 メモをちらっと見る</button>` : ""}
        </div>
        <div class="ot-basket-bar" id="ot-basket">🧺 かごの中：まだからっぽ</div>
        <div class="ot-field-grid" style="grid-template-columns: repeat(${cols}, 1fr);" id="ot-field"></div>
        <div style="margin-top:10px;display:flex;gap:10px;justify-content:center;">
          <button type="button" class="btn btn-emerald" id="ot-deliver">🎁 ${requester.name}にわたす！</button>
        </div>
        <div class="mg-feedback" id="ot-fb">タップして かごに入れよう！（もう1回タップでもどせるよ）</div>
      `;
        const fieldEl = container.querySelector("#ot-field");
        const basketEl = container.querySelector("#ot-basket");
        const fbEl = container.querySelector("#ot-fb");
        const memoEl = container.querySelector("#ot-memo-area");
        const updateBasket = () => {
          const entries = Object.entries(collected).filter(([, c]) => c > 0);
          if (entries.length === 0) {
            basketEl.textContent = "🧺 かごの中：まだからっぽ";
          } else {
            const text = entries.map(([id, c]) => {
              const it = ITEMS.find((x) => x.id === id);
              return `${it.emoji}${it.name}×${c}`;
            }).join(" ／ ");
            basketEl.textContent = `🧺 かごの中：${text}`;
          }
        };
        container.querySelector("#ot-peek")?.addEventListener("click", () => {
          audio.playPop();
          peekVisible = !peekVisible;
          memoEl.innerHTML = renderMemoHtml();
          const btn = container.querySelector("#ot-peek");
          if (btn) btn.textContent = peekVisible ? "🙈 メモをかくす" : "📝 メモをちらっと見る";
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
              hint = `${o.item.emoji}${o.item.name}が あと ${o.qty - have}こ たりないみたい！`;
              break;
            }
            if (have > o.qty) {
              hint = `${o.item.emoji}${o.item.name}が ${have - o.qty}こ おおいみたい！タップでもどそう♪`;
              break;
            }
          }
          if (!hint) {
            for (const [id, c] of Object.entries(collected)) {
              if (c > 0 && !order.some((o) => o.item.id === id)) {
                const extra = ITEMS.find((x) => x.id === id);
                hint = `あれっ、${extra.emoji}${extra.name}は たのんでいないよ！タップでもどそう♪`;
                break;
              }
            }
          }
          if (!hint) {
            locked = true;
            score += Math.max(12, 25 - mistakes * 4);
            mistakes = 0;
            audio.playCorrect();
            audio.playNavianCry(requester.traits.soundType);
            spawnRoundBurst(container, "🎁");
            fbEl.textContent = `ありがとう！${orderText}、バッチリだよ！✨`;
            fbEl.style.color = "#2a8551";
            round++;
            schedule(() => round >= cfg.rounds ? cb.onComplete(score, maxScore) : startRound(), 1e3);
          } else {
            mistakes++;
            audio.playWrong();
            fbEl.textContent = `💡 ${requester.name}：「${hint}」`;
            fbEl.style.color = "#c24545";
          }
        });
      };
      showRequestPhase();
    }
    startRound();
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
    up: "⬆️",
    down: "⬇️",
    left: "⬅️",
    right: "➡️"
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
  function startNavianRescue(container, level, practice, cb) {
    let destroyed = false;
    const timers = [];
    const configs = [
      { rows: 4, cols: 4, rocks: 3, targets: 1, planMode: false, rounds: 3 },
      { rows: 5, cols: 5, rocks: 6, targets: 1, planMode: false, rounds: 3 },
      { rows: 5, cols: 5, rocks: 6, targets: 2, planMode: false, rounds: 3 },
      { rows: 5, cols: 6, rocks: 8, targets: 2, planMode: false, rounds: 3 },
      { rows: 5, cols: 5, rocks: 5, targets: 1, planMode: true, rounds: 3 }
    ];
    const cfg = practice ? { rows: 4, cols: 4, rocks: 2, targets: 1, planMode: false, rounds: 2 } : configs[Math.min(4, Math.max(0, level - 1))];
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
    let activeKeyHandler = null;
    const clearKeyHandler = () => {
      if (activeKeyHandler) {
        window.removeEventListener("keydown", activeKeyHandler);
        activeKeyHandler = null;
      }
    };
    function startRound() {
      clearKeyHandler();
      cb.onStatus(`だい ${round + 1} もん / ${cfg.rounds}`);
      const rescuer = NAVIANS.find((n) => n.id === "kazemaru") ?? NAVIANS[7];
      const lostPool = NAVIANS.filter((n) => n.id !== rescuer.id).sort(() => Math.random() - 0.5);
      const lostNavs = lostPool.slice(0, cfg.targets);
      const start = { r: cfg.rows - 1, c: 0 };
      const key = (r, c) => `${r},${c}`;
      let walls = /* @__PURE__ */ new Set();
      let targetsPos = [];
      for (let attempt = 0; attempt < 80; attempt++) {
        walls = /* @__PURE__ */ new Set();
        targetsPos = [];
        const occupied = /* @__PURE__ */ new Set([key(start.r, start.c)]);
        for (let t = 0; t < cfg.targets; t++) {
          for (let g = 0; g < 40; g++) {
            const r = Math.floor(Math.random() * cfg.rows);
            const c = Math.floor(Math.random() * cfg.cols);
            const dist = Math.abs(r - start.r) + Math.abs(c - start.c);
            if (dist >= 2 && !occupied.has(key(r, c))) {
              occupied.add(key(r, c));
              targetsPos.push({ r, c });
              break;
            }
          }
        }
        let placedRocks = 0;
        for (let g = 0; g < 80 && placedRocks < cfg.rocks; g++) {
          const r = Math.floor(Math.random() * cfg.rows);
          const c = Math.floor(Math.random() * cfg.cols);
          if (!occupied.has(key(r, c))) {
            walls.add(key(r, c));
            if (hasPath(cfg.rows, cfg.cols, start, targetsPos, walls)) {
              occupied.add(key(r, c));
              placedRocks++;
            } else {
              walls.delete(key(r, c));
            }
          }
        }
        if (targetsPos.length === cfg.targets && hasPath(cfg.rows, cfg.cols, start, targetsPos, walls)) {
          break;
        }
      }
      let player = { ...start };
      let nextTargetIdx = 0;
      const rescued = /* @__PURE__ */ new Set();
      const plannedQueue = [];
      let locked = false;
      const renderView = (fbText, fbColor = "#7a5c44") => {
        const cellSize = cfg.cols >= 6 ? 48 : 54;
        const gridCellsHtml = Array.from({ length: cfg.rows * cfg.cols }, (_, i) => {
          const r = Math.floor(i / cfg.cols);
          const c = i % cfg.cols;
          const k = key(r, c);
          const isWall = walls.has(k);
          const isPlayer = player.r === r && player.c === c;
          const tIdx = targetsPos.findIndex((p, idx) => !rescued.has(idx) && p.r === r && p.c === c);
          let inner = "";
          let cls = "rs-cell";
          if (isWall) {
            cls += " rs-wall";
            inner = `<span style="font-size:24px;">🪨</span>`;
          } else if (isPlayer) {
            cls += " rs-player";
            inner = renderNavianSvg(rescuer.traits, { size: cellSize - 6, anim: "bounce" });
          } else if (tIdx >= 0) {
            cls += " rs-target";
            inner = `
            ${cfg.targets > 1 ? `<span class="rs-order-badge">${tIdx + 1}</span>` : ""}
            ${renderNavianSvg(lostNavs[tIdx].traits, { size: cellSize - 8, anim: "idle", expression: "surprised" })}
          `;
          }
          return `<div class="${cls}" style="width:${cellSize}px;height:${cellSize}px;">${inner}</div>`;
        }).join("");
        container.innerHTML = `
        <div class="mg-prompt-banner">
          ${cfg.planMode ? `🧭 <strong>ルート予約モード！</strong> 進む順番をボタンで予約してから「🚀 しゅっぱつ！」をおそう！` : cfg.targets > 1 ? `🧭 方向ボタンで <strong>① → ② の順番</strong> にまいごのナビアンをたすけよう！` : `🧭 方向ボタンで 岩をよけて まいごの <strong>${lostNavs[0].name}</strong> をたすけよう！`}
        </div>
        <div class="rs-layout">
          <div class="rs-grid" style="grid-template-columns: repeat(${cfg.cols}, ${cellSize}px);">
            ${gridCellsHtml}
          </div>
          <div class="rs-controls-panel">
            ${cfg.planMode ? `
                  <div class="rs-plan-box">
                    <div style="font-size:12px;font-weight:800;color:#7a5c44;margin-bottom:4px;">予約したルート（${plannedQueue.length}歩）</div>
                    <div class="rs-plan-chips">${plannedQueue.length ? plannedQueue.map((d) => DIR_ARROW[d]).join(" ") : "（まだなし）"}</div>
                  </div>
                ` : ""}
            <div class="rs-dpad">
              <div></div>
              <button type="button" class="rs-dir-btn" data-dir="up" aria-label="うえ">⬆️</button>
              <div></div>
              <button type="button" class="rs-dir-btn" data-dir="left" aria-label="ひだり">⬅️</button>
              <button type="button" class="rs-dir-btn" data-dir="down" aria-label="した">⬇️</button>
              <button type="button" class="rs-dir-btn" data-dir="right" aria-label="みぎ">➡️</button>
            </div>
            ${cfg.planMode ? `
                  <div style="display:flex;gap:8px;justify-content:center;margin-top:8px;">
                    <button type="button" class="btn btn-cream btn-sm" id="rs-clear">↩ けす</button>
                    <button type="button" class="btn btn-emerald btn-sm" id="rs-run">🚀 しゅっぱつ！</button>
                  </div>
                ` : ""}
          </div>
        </div>
        <div class="mg-feedback" id="rs-fb" style="color:${fbColor};">${fbText ?? "うえ・した・ひだり・みぎボタン（または矢印キー）でうごかそう！"}</div>
      `;
        container.querySelectorAll(".rs-dir-btn").forEach((el) => {
          const dir = el.getAttribute("data-dir");
          el.addEventListener("click", () => handleDirInput(dir));
        });
        container.querySelector("#rs-clear")?.addEventListener("click", () => {
          if (destroyed || locked) return;
          audio.playPop();
          plannedQueue.pop();
          renderView("1歩もどしたよ！");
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
        if (nr < 0 || nr >= cfg.rows || nc < 0 || nc >= cfg.cols || walls.has(key(nr, nc))) {
          return "blocked";
        }
        player = { r: nr, c: nc };
        const hitIdx = targetsPos.findIndex((p, idx) => !rescued.has(idx) && p.r === nr && p.c === nc);
        if (hitIdx >= 0) {
          if (cfg.targets > 1 && hitIdx !== nextTargetIdx) {
            return "wrong-order";
          }
          rescued.add(hitIdx);
          nextTargetIdx++;
          if (rescued.size >= cfg.targets) return "all-done";
          return "rescued-one";
        }
        return "ok";
      };
      const handleDirInput = (dir) => {
        if (destroyed || locked) return;
        if (cfg.planMode) {
          if (plannedQueue.length >= 16) return;
          audio.playPop();
          plannedQueue.push(dir);
          renderView(`${DIR_ARROW[dir]} を予約したよ！`);
          return;
        }
        const res = stepMove(dir);
        if (res === "blocked") {
          mistakes++;
          audio.playWrong();
          renderView("💡 そっちは 岩やはしっこで すすめないよ！べつの方向へいこう♪", "#c24545");
          return;
        }
        if (res === "wrong-order") {
          mistakes++;
          audio.playWrong();
          renderView(`💡 まずは「${nextTargetIdx + 1}」ばんのナビアンから たすけにいこう！`, "#c24545");
          return;
        }
        if (res === "rescued-one") {
          audio.playCorrect();
          audio.playNavianCry(lostNavs[nextTargetIdx - 1].traits.soundType);
          renderView(`✨ ①ばんの ${lostNavs[0].name} をたすけたよ！つぎは ②ばんへ！`, "#2a8551");
          return;
        }
        if (res === "all-done") {
          locked = true;
          score += Math.max(12, 25 - mistakes * 3);
          mistakes = 0;
          audio.playCorrect();
          audio.playNavianCry(lostNavs[lostNavs.length - 1].traits.soundType);
          renderView("🎉 まいごのナビアンを ぜんいんレスキュー成功！✨", "#2a8551");
          spawnRoundBurst(container, "🧭");
          round++;
          schedule(() => round >= cfg.rounds ? cb.onComplete(score, maxScore) : startRound(), 1e3);
          return;
        }
        audio.playPop();
        renderView("トコトコ… いいぞ！");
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
              renderView("💡 とちゅうで岩にぶつかっちゃった！もういちどルートを考えてみよう♪", "#c24545");
              return;
            }
            if (res === "all-done") {
              score += Math.max(15, 25 - mistakes * 3);
              mistakes = 0;
              audio.playCorrect();
              audio.playNavianCry(lostNavs[0].traits.soundType);
              renderView("🎉 計画どおりに レスキュー大成功！！✨", "#2a8551");
              spawnRoundBurst(container, "🚀");
              round++;
              schedule(() => round >= cfg.rounds ? cb.onComplete(score, maxScore) : startRound(), 1e3);
              return;
            }
            audio.playPop();
            renderView(`ルートじっこう中…（${idx + 1}/${steps.length}）`);
            if (idx === steps.length - 1) {
              mistakes++;
              audio.playWrong();
              locked = false;
              player = { ...start };
              plannedQueue.length = 0;
              renderView("💡 あとすこしで届きそう！歩数と方向をたしかめてもういちど予約しよう♪", "#c24545");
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
    startRound();
    return {
      destroy() {
        destroyed = true;
        clearKeyHandler();
        timers.forEach((id) => clearTimeout(id));
      }
    };
  }

  // src/games/navian-room-memory.ts
  var ROOM_ITEMS = [
    {
      id: "lamp",
      label: "ランプ",
      svg: `<svg width="56" height="56" viewBox="0 0 64 64"><path d="M18 30 L24 12 L40 12 L46 30 Z" fill="#ffd15c" stroke="#473221" stroke-width="3" stroke-linejoin="round"/><rect x="29" y="30" width="6" height="18" fill="#8f5b2b" stroke="#473221" stroke-width="2.5"/><ellipse cx="32" cy="50" rx="13" ry="5" fill="#c98617" stroke="#473221" stroke-width="2.8"/></svg>`
    },
    {
      id: "teapot",
      label: "ティーポット",
      svg: `<svg width="56" height="56" viewBox="0 0 64 64"><circle cx="32" cy="36" r="16" fill="#ff94b2" stroke="#473221" stroke-width="3"/><path d="M46 32 C56 30 56 44 46 42" fill="none" stroke="#473221" stroke-width="4" stroke-linecap="round"/><path d="M17 34 L9 26 L13 22 L19 29" fill="#ff94b2" stroke="#473221" stroke-width="2.8" stroke-linejoin="round"/><ellipse cx="32" cy="20" rx="9" ry="4" fill="#ffe082" stroke="#473221" stroke-width="2.8"/><circle cx="32" cy="14" r="3.5" fill="#ffe082" stroke="#473221" stroke-width="2.5"/></svg>`
    },
    {
      id: "plant",
      label: "はちうえ",
      svg: `<svg width="56" height="56" viewBox="0 0 64 64"><path d="M21 36 L43 36 L39 54 L25 54 Z" fill="#d97538" stroke="#473221" stroke-width="3" stroke-linejoin="round"/><path d="M32 36 C20 32 14 20 22 14 C28 18 31 28 32 36 Z" fill="#4ab874" stroke="#473221" stroke-width="2.8"/><path d="M32 36 C44 32 50 20 42 14 C36 18 33 28 32 36 Z" fill="#59cc87" stroke="#473221" stroke-width="2.8"/><circle cx="32" cy="14" r="5" fill="#ffd447" stroke="#473221" stroke-width="2.5"/></svg>`
    },
    {
      id: "books",
      label: "ほんのやま",
      svg: `<svg width="56" height="56" viewBox="0 0 64 64"><rect x="12" y="38" width="40" height="12" rx="3" fill="#4ba9e8" stroke="#473221" stroke-width="2.8"/><rect x="15" y="26" width="36" height="12" rx="3" fill="#eb5959" stroke="#473221" stroke-width="2.8"/><rect x="18" y="14" width="30" height="12" rx="3" fill="#f5b942" stroke="#473221" stroke-width="2.8"/></svg>`
    },
    {
      id: "clock",
      label: "とけい",
      svg: `<svg width="56" height="56" viewBox="0 0 64 64"><circle cx="32" cy="34" r="18" fill="#fffaf0" stroke="#8f5b2b" stroke-width="4"/><circle cx="32" cy="34" r="14" fill="#fff" stroke="#d9b88c" stroke-width="2"/><path d="M32 34 L32 24 M32 34 L40 37" stroke="#473221" stroke-width="3.2" stroke-linecap="round"/><circle cx="20" cy="17" r="5" fill="#f5b942" stroke="#473221" stroke-width="2.5"/><circle cx="44" cy="17" r="5" fill="#f5b942" stroke="#473221" stroke-width="2.5"/></svg>`
    },
    {
      id: "cushion",
      label: "クッション",
      svg: `<svg width="56" height="56" viewBox="0 0 64 64"><rect x="12" y="16" width="40" height="34" rx="12" fill="#9c6de0" stroke="#473221" stroke-width="3"/><polygon points="32,23 35,30 42,31 37,35 38,42 32,38 26,42 27,35 22,31 29,30" fill="#ffe066" stroke="#473221" stroke-width="1.8"/></svg>`
    },
    {
      id: "gembox",
      label: "ほうせき箱",
      svg: `<svg width="56" height="56" viewBox="0 0 64 64"><rect x="14" y="26" width="36" height="24" rx="5" fill="#c98617" stroke="#473221" stroke-width="3"/><path d="M12 26 C12 16 52 16 52 26 Z" fill="#f5b942" stroke="#473221" stroke-width="3"/><polygon points="32,28 38,34 32,42 26,34" fill="#6cc0f5" stroke="#473221" stroke-width="2.2"/></svg>`
    },
    {
      id: "apple",
      label: "りんごカゴ",
      svg: `<svg width="56" height="56" viewBox="0 0 64 64"><circle cx="26" cy="30" r="9" fill="#eb5959" stroke="#473221" stroke-width="2.5"/><circle cx="39" cy="29" r="9" fill="#f4c23d" stroke="#473221" stroke-width="2.5"/><path d="M14 34 L50 34 L45 52 L19 52 Z" fill="#d9a468" stroke="#473221" stroke-width="3" stroke-linejoin="round"/></svg>`
    }
  ];
  var SPOT_NAMES = [
    "うえの棚①",
    "まど辺",
    "うえの棚②",
    "かべの棚",
    "テーブル",
    "ソファー",
    "ふわふわラグ",
    "おもちゃ台",
    "たからの隅"
  ];
  function pick4(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }
  function startNavianRoomMemory(container, level, practice, cb) {
    let destroyed = false;
    const timers = [];
    const configs = [
      { cols: 3, rows: 2, fillCount: 4, navianCount: 2, viewMs: 5200, rounds: 3, kinds: ["disappear", "swap-navian"] },
      { cols: 3, rows: 2, fillCount: 5, navianCount: 2, viewMs: 4800, rounds: 4, kinds: ["disappear", "swap-navian", "swap-item"] },
      { cols: 4, rows: 2, fillCount: 6, navianCount: 3, viewMs: 4600, rounds: 4, kinds: ["disappear", "move", "swap-navian"] },
      { cols: 4, rows: 2, fillCount: 7, navianCount: 3, viewMs: 4300, rounds: 4, kinds: ["move", "subtle-trait", "swap-item", "disappear"] },
      { cols: 3, rows: 3, fillCount: 8, navianCount: 3, viewMs: 4e3, rounds: 5, kinds: ["move", "subtle-trait", "swap-item"] }
    ];
    const cfg = practice ? { cols: 3, rows: 2, fillCount: 4, navianCount: 2, viewMs: 5600, rounds: 2, kinds: ["disappear", "swap-navian"] } : configs[Math.min(4, Math.max(0, level - 1))];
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
    function renderSlotContent(entry, svgSize) {
      if (entry.kind === "empty") {
        return `<div class="rm-empty-pad">…</div>`;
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
    function startRound() {
      if (destroyed) return;
      cb.onStatus(`だい ${round + 1} もん / ${cfg.rounds}`);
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
      const occupiedIndices = beforeSlots.map((s, idx) => s.kind !== "empty" ? idx : -1).filter((idx) => idx >= 0);
      const emptyIndices = beforeSlots.map((s, idx) => s.kind === "empty" ? idx : -1).filter((idx) => idx >= 0);
      const navianIndices = beforeSlots.map((s, idx) => s.kind === "navian" ? idx : -1).filter((idx) => idx >= 0);
      const itemIndices = beforeSlots.map((s, idx) => s.kind === "item" ? idx : -1).filter((idx) => idx >= 0);
      let chosenKind = pick4(cfg.kinds);
      if (chosenKind === "move" && emptyIndices.length === 0) chosenKind = "disappear";
      if (chosenKind === "swap-item" && itemIndices.length < 1) chosenKind = "disappear";
      if ((chosenKind === "swap-navian" || chosenKind === "subtle-trait") && navianIndices.length < 1) {
        chosenKind = "disappear";
      }
      const validTargets = /* @__PURE__ */ new Set();
      let revealMsg = "";
      let hintMsg = "";
      if (chosenKind === "disappear") {
        const targetSlot = pick4(occupiedIndices);
        const removed = afterSlots[targetSlot];
        const name = removed.kind === "item" ? removed.item.label : removed.kind === "navian" ? removed.navianName : "";
        afterSlots[targetSlot] = { kind: "empty" };
        validTargets.add(targetSlot);
        revealMsg = `「${SPOT_NAMES[targetSlot]}」にいた ${name} が いなくなったよ！`;
        hintMsg = "どこか1か所が「からっぽ」になっているよ！よく見まわしてみよう！";
      } else if (chosenKind === "move") {
        const fromSlot = pick4(occupiedIndices);
        const toSlot = pick4(emptyIndices);
        const moved = afterSlots[fromSlot];
        const name = moved.kind === "item" ? moved.item.label : moved.kind === "navian" ? moved.navianName : "";
        afterSlots[toSlot] = moved;
        afterSlots[fromSlot] = { kind: "empty" };
        validTargets.add(fromSlot);
        validTargets.add(toSlot);
        revealMsg = `${name} が「${SPOT_NAMES[fromSlot]}」から「${SPOT_NAMES[toSlot]}」へ おひっこししたよ！`;
        hintMsg = "どこかのお部屋スポットのものが べつの場所にうごいたよ！";
      } else if (chosenKind === "swap-navian") {
        const nSlot = pick4(navianIndices);
        const cur = afterSlots[nSlot];
        if (cur.kind === "navian") {
          const replacement = pick4(NAVIANS.filter((n) => n.name !== cur.navianName));
          afterSlots[nSlot] = {
            kind: "navian",
            navianName: replacement.name,
            traits: { ...replacement.traits, expression: "wink" }
          };
          validTargets.add(nSlot);
          revealMsg = `「${SPOT_NAMES[nSlot]}」のナビアンが「${cur.navianName} → ${replacement.name}」にいれかわったよ！`;
          hintMsg = "ナビアンが べつの子にいれかわっている場所をさがそう！";
        }
      } else if (chosenKind === "swap-item") {
        const iSlot = pick4(itemIndices);
        const cur = afterSlots[iSlot];
        if (cur.kind === "item") {
          const usedIds = new Set(
            beforeSlots.filter((s) => s.kind === "item").map((s) => s.item.id)
          );
          const unused = ROOM_ITEMS.filter((it) => !usedIds.has(it.id));
          const nextItem = unused.length > 0 ? pick4(unused) : pick4(ROOM_ITEMS.filter((it) => it.id !== cur.item.id));
          afterSlots[iSlot] = { kind: "item", item: nextItem };
          validTargets.add(iSlot);
          revealMsg = `「${SPOT_NAMES[iSlot]}」のアイテムが「${cur.item.label} → ${nextItem.label}」にかわったよ！`;
          hintMsg = "おいてあるアイテムが ちがうものにかわった場所をさがそう！";
        }
      } else {
        const nSlot = pick4(navianIndices);
        const cur = afterSlots[nSlot];
        if (cur.kind === "navian") {
          const t = createRandomTraits(cur.traits);
          const traitRoll = Math.random();
          if (traitRoll < 0.35) {
            t.horns = pick4(NAVIAN_HORNS.filter((h) => h !== cur.traits.horns));
            t.hornColor = "あか";
            revealMsg = `${cur.navianName} の「角の数」がかわったよ！`;
            hintMsg = "ナビアンの「角」や「羽」や「色」をよく見てみよう！";
          } else if (traitRoll < 0.7) {
            t.wings = !cur.traits.wings;
            revealMsg = t.wings ? `${cur.navianName} に「羽」がはえたよ！` : `${cur.navianName} の「羽」がなくなったよ！`;
            hintMsg = "ナビアンの「羽」があるかどうか思い出してみよう！";
          } else {
            t.mainColor = pick4(NAVIAN_COLORS.filter((c) => c !== cur.traits.mainColor));
            revealMsg = `${cur.navianName} の「からだの色」がかわったよ！`;
            hintMsg = "ナビアンの「からだの色」がかわった子をさがそう！";
          }
          afterSlots[nSlot] = { kind: "navian", navianName: cur.navianName, traits: t };
          validTargets.add(nSlot);
        }
      }
      const svgSize = cfg.cols >= 4 || cfg.rows >= 3 ? 52 : 60;
      let movedToDoor = false;
      container.innerHTML = `
      <div class="mg-prompt-banner">
        🏠 お部屋のようすを よくおぼえてね！
        <button type="button" class="btn btn-gold btn-sm" id="rm-skip" style="margin-left:8px;">おぼえた！ ▶</button>
      </div>
      <div class="nc-progress-track"><div class="nc-progress-fill" id="rm-bar"></div></div>
      <div class="rm-room">
        <div class="rm-room-roof">🕯️ ふしぎなお部屋（${round + 1}/${cfg.rounds}） 🪟</div>
        <div class="rm-grid" style="grid-template-columns: repeat(${cfg.cols}, 1fr);">
          ${beforeSlots.map(
        (entry, idx) => `
            <div class="rm-spot${entry.kind === "empty" ? " is-empty" : ""}">
              <span class="rm-spot-name">${SPOT_NAMES[idx]}</span>
              ${renderSlotContent(entry, svgSize)}
            </div>
          `
      ).join("")}
        </div>
      </div>
      <div class="mg-feedback">だれが・なにが・どこにいるか しっかりチェックしよう♪</div>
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
        <div class="mg-prompt-banner">🚪 とびらが しまるよ… どんなお部屋だったか思いだそう！</div>
        <div class="rm-door-stage">
          <div class="rm-door-panel rm-door-left">🚪</div>
          <div class="rm-door-center-badge">
            <div style="font-size:34px;">✨🗝️✨</div>
            <div>すこしだけ まっててね…</div>
          </div>
          <div class="rm-door-panel rm-door-right">🚪</div>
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
        <div class="mg-prompt-banner">
          🔎 <strong>とびらがひらいた！どこが かわったかな？</strong> かわった場所をタップしよう！
        </div>
        <div class="rm-room">
          <div class="rm-room-roof">🕯️ さっきのお部屋とくらべてみよう！ 🪟</div>
          <div class="rm-grid" style="grid-template-columns: repeat(${cfg.cols}, 1fr);" id="rm-after-grid"></div>
        </div>
        <div class="mg-feedback" id="rm-fb">いなくなった・うごいた・すがたが変わった場所を1つタップしてね！</div>
      `;
        const gridEl = container.querySelector("#rm-after-grid");
        const fbEl = container.querySelector("#rm-fb");
        afterSlots.forEach((entry, idx) => {
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = `rm-spot rm-spot-btn${entry.kind === "empty" ? " is-empty" : ""}`;
          btn.innerHTML = `
          <span class="rm-spot-name">${SPOT_NAMES[idx]}</span>
          ${renderSlotContent(entry, svgSize)}
        `;
          btn.addEventListener("click", () => {
            if (destroyed || locked) return;
            if (validTargets.has(idx)) {
              locked = true;
              btn.classList.add("found");
              score += Math.max(12, 25 - mistakes * 4);
              mistakes = 0;
              audio.playCorrect();
              spawnTapSparkle(btn, "✨ みつけた！", "ok");
              spawnRoundBurst(container, "🗝️");
              fbEl.textContent = `大せいかい！${revealMsg} ✨`;
              fbEl.style.color = "#2a8551";
              round++;
              schedule(() => round >= cfg.rounds ? cb.onComplete(score, maxScore) : startRound(), 1200);
            } else {
              mistakes++;
              audio.playWrong();
              btn.classList.remove("wrong");
              void btn.offsetWidth;
              btn.classList.add("wrong");
              spawnTapSparkle(btn, "ここは同じ！", "miss");
              fbEl.textContent = `💡 ${hintMsg}`;
              fbEl.style.color = "#c24545";
            }
          });
          gridEl.appendChild(btn);
        });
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

  // src/games/navian-rule-change.ts
  var RULE_COLOR = {
    id: "color",
    shortName: "いろ",
    banner: "🎨 いまのルール：【いろ】でわけよう！",
    bins: [
      { id: "red", label: "🔴 あか", sub: "赤いからだ", color: "#eb5959", matches: (t) => t.mainColor === "あか" },
      { id: "blue", label: "🔵 あお", sub: "青いからだ", color: "#4a99eb", matches: (t) => t.mainColor === "あお" }
    ],
    hint: (t) => `いまは【いろ】のルールだよ！この子は「${t.mainColor}」いろだね！`,
    makeBalanced: () => createRandomTraits({
      mainColor: Math.random() < 0.5 ? "あか" : "あお",
      wings: Math.random() < 0.5,
      horns: Math.random() < 0.5 ? 0 : 2,
      hornColor: "あか",
      bodyShape: Math.random() < 0.5 ? "丸型" : "とがり"
    })
  };
  var RULE_WINGS = {
    id: "wings",
    shortName: "羽",
    banner: "🪽 いまのルール：【羽のあり・なし】でわけよう！",
    bins: [
      { id: "wing", label: "🪽 羽あり", sub: "せなかに羽がある", color: "#44b574", matches: (t) => t.wings },
      { id: "nowing", label: "🐾 羽なし", sub: "羽はないよ", color: "#d98a36", matches: (t) => !t.wings }
    ],
    hint: (t) => `いまは【羽】のルールだよ！この子は「${t.wings ? "羽あり" : "羽なし"}」だよ！`,
    makeBalanced: () => createRandomTraits({
      mainColor: Math.random() < 0.5 ? "あか" : "あお",
      wings: Math.random() < 0.5,
      horns: Math.random() < 0.5 ? 0 : 2,
      hornColor: "きいろ",
      bodyShape: Math.random() < 0.5 ? "丸型" : "とがり"
    })
  };
  var RULE_WINGS_REVERSE = {
    id: "wings-rev",
    shortName: "ぎゃく羽",
    isReverse: true,
    banner: "🔄 ぎゃく場所ルール：【羽あり】は右へ・【羽なし】は左へ！",
    bins: [
      { id: "nowing", label: "🐾 羽なし", sub: "こっちが「なし」", color: "#d98a36", matches: (t) => !t.wings },
      { id: "wing", label: "🪽 羽あり", sub: "こっちが「あり」", color: "#44b574", matches: (t) => t.wings }
    ],
    hint: (t) => `🔄 ボタンの場所がさっきと反対だよ！この子は「${t.wings ? "羽あり（右）" : "羽なし（左）"}」だよ！`,
    makeBalanced: () => createRandomTraits({
      mainColor: Math.random() < 0.5 ? "あか" : "あお",
      wings: Math.random() < 0.5,
      horns: Math.random() < 0.5 ? 0 : 2,
      hornColor: "きいろ",
      bodyShape: Math.random() < 0.5 ? "丸型" : "とがり"
    })
  };
  var RULE_HORNS = {
    id: "horns",
    shortName: "角",
    banner: "🦄 いまのルール：【角のあり・なし】でわけよう！",
    bins: [
      { id: "horn", label: "✨ 角あり", sub: "あたまに角がある", color: "#e05872", matches: (t) => t.horns > 0 },
      { id: "nohorn", label: "🥚 角なし", sub: "つるんと角なし", color: "#4ba9e8", matches: (t) => t.horns === 0 }
    ],
    hint: (t) => `いまは【角】のルールだよ！この子は「${t.horns > 0 ? "角あり" : "角なし"}」だよ！`,
    makeBalanced: () => createRandomTraits({
      mainColor: Math.random() < 0.5 ? "あか" : "あお",
      wings: Math.random() < 0.5,
      horns: Math.random() < 0.5 ? 0 : 2,
      hornColor: "あか",
      bodyShape: Math.random() < 0.5 ? "丸型" : "とがり"
    })
  };
  var RULE_SHAPE = {
    id: "shape",
    shortName: "形",
    banner: "🔷 いまのルール：【からだの形】でわけよう！",
    bins: [
      { id: "round", label: "⚪ 丸型", sub: "まるいシルエット", color: "#8c6be6", matches: (t) => t.bodyShape === "丸型" },
      { id: "spiky", label: "⭐ とがり", sub: "カクカクとがり形", color: "#e69b2c", matches: (t) => t.bodyShape === "とがり" }
    ],
    hint: (t) => `いまは【形】のルールだよ！この子は「${t.bodyShape}」だよ！`,
    makeBalanced: () => createRandomTraits({
      mainColor: Math.random() < 0.5 ? "あか" : "あお",
      wings: Math.random() < 0.5,
      horns: Math.random() < 0.5 ? 0 : 2,
      hornColor: "しろ",
      bodyShape: Math.random() < 0.5 ? "丸型" : "とがり"
    })
  };
  function startNavianRuleChange(container, level, practice, cb) {
    let destroyed = false;
    const timers = [];
    const configs = [
      { total: 8, rules: [RULE_COLOR, RULE_WINGS], switchesAt: [4] },
      { total: 10, rules: [RULE_COLOR, RULE_HORNS], switchesAt: [5] },
      { total: 12, rules: [RULE_COLOR, RULE_WINGS, RULE_SHAPE], switchesAt: [4, 8] },
      { total: 12, rules: [RULE_WINGS, RULE_SHAPE, RULE_COLOR], switchesAt: [4, 8] },
      { total: 14, rules: [RULE_COLOR, RULE_WINGS, RULE_HORNS, RULE_WINGS_REVERSE], switchesAt: [3, 7, 10] }
    ];
    const cfg = practice ? { total: 6, rules: [RULE_COLOR, RULE_WINGS], switchesAt: [3] } : configs[Math.min(4, Math.max(0, level - 1))];
    let idx = 0;
    let ruleIdx = 0;
    let score = 0;
    let streak = 0;
    let locked = false;
    const maxScore = cfg.total * 15;
    const schedule = (fn, ms) => {
      const id = window.setTimeout(() => {
        if (!destroyed) fn();
      }, ms);
      timers.push(id);
    };
    function renderTimeline() {
      const items = Array.from({ length: cfg.total }, (_, i) => {
        const done = i < idx;
        const now = i === idx;
        const isSwitchPoint = cfg.switchesAt.includes(i);
        return `${isSwitchPoint ? '<span class="rc-tl-switch" title="ここでルールチェンジ！">🎪</span>' : ""}<span class="rc-tl-dot${done ? " done" : ""}${now ? " now" : ""}"></span>`;
      }).join("");
      return `<div class="rc-timeline">${items}</div>`;
    }
    function showRuleSwitchBanner(nextRule) {
      audio.playSwitchBanner();
      container.innerHTML = `
      <div class="rc-switch-card card-pop-in">
        <div style="font-size:40px;">${nextRule.isReverse ? "🔄🎪✨" : "🎪✨"}</div>
        <div class="rc-switch-title">${nextRule.isReverse ? "ぎゃく場所チェンジ！" : "ルールチェンジ！"}</div>
        <div class="rc-switch-desc">${nextRule.banner}</div>
        <div class="rc-switch-preview">
          ${nextRule.bins.map((b) => `<span class="rc-preview-chip" style="border-color:${b.color};color:${b.color};">${b.label}</span>`).join("")}
        </div>
      </div>
    `;
      schedule(showNextCard, 1350);
    }
    function showNextCard() {
      if (destroyed) return;
      const rule = cfg.rules[ruleIdx % cfg.rules.length];
      cb.onStatus(`のこり ${cfg.total - idx} ひき（${idx + 1} / ${cfg.total}）`);
      const current = rule.makeBalanced();
      locked = false;
      container.innerHTML = `
      <div class="mg-prompt-banner rc-rule-banner${rule.isReverse ? " is-reverse" : ""}">
        <span>${rule.banner}</span>
        ${streak >= 2 ? `<span class="rc-streak-pill">🔥 ${streak}れんぞく！</span>` : ""}
      </div>
      ${renderTimeline()}
      <div class="br-stage-card card-pop-in">
        ${renderNavianSvg(current, { size: 120, anim: "idle" })}
      </div>
      <div class="br-pods-row" style="grid-template-columns: repeat(${rule.bins.length}, 1fr);" id="rc-bins"></div>
      <div class="mg-feedback" id="rc-fb">うえの「いまのルール」を見て、正しいほうをタップしよう！</div>
    `;
      const binsEl = container.querySelector("#rc-bins");
      const fbEl = container.querySelector("#rc-fb");
      rule.bins.forEach((bin) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "br-pod-btn";
        btn.style.borderColor = bin.color;
        btn.innerHTML = `
        <div class="br-pod-title" style="color:${bin.color};">${bin.label}</div>
        <div class="br-pod-sub">${bin.sub}</div>
      `;
        btn.addEventListener("click", () => {
          if (destroyed || locked) return;
          if (bin.matches(current)) {
            locked = true;
            score += 15;
            streak++;
            btn.classList.add("found");
            audio.playCorrect();
            audio.playNavianCry(current.soundType);
            spawnTapSparkle(btn, streak >= 3 ? `🔥 ${streak}れんぞく！` : "✨ せいかい！", "ok");
            fbEl.textContent = `ナイスきりかえ！「${bin.label}」でばっちり！✨`;
            fbEl.style.color = "#2a8551";
            idx++;
            if (idx >= cfg.total) {
              spawnRoundBurst(container, "🎪");
              schedule(() => cb.onComplete(score, maxScore), 760);
            } else if (cfg.switchesAt.includes(idx)) {
              ruleIdx++;
              schedule(() => showRuleSwitchBanner(cfg.rules[ruleIdx % cfg.rules.length]), 580);
            } else {
              schedule(showNextCard, 540);
            }
          } else {
            streak = 0;
            score = Math.max(0, score - 2);
            audio.playWrong();
            btn.classList.remove("wrong");
            void btn.offsetWidth;
            btn.classList.add("wrong");
            spawnTapSparkle(btn, "ルール確認！", "miss");
            fbEl.textContent = `💡 ${rule.hint(current)}`;
            fbEl.style.color = "#c24545";
          }
        });
        binsEl.appendChild(btn);
      });
    }
    showNextCard();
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
  function startNavianShuffleCarnival(container, level, practice, cb) {
    let destroyed = false;
    const timers = [];
    const configs = [
      { boxes: 3, swaps: 4, swapMs: 700, revealMs: 2200, rounds: 3 },
      { boxes: 3, swaps: 6, swapMs: 560, revealMs: 2e3, rounds: 4 },
      { boxes: 4, swaps: 6, swapMs: 500, revealMs: 1900, rounds: 4 },
      { boxes: 4, swaps: 8, swapMs: 410, revealMs: 1700, rounds: 4 },
      { boxes: 5, swaps: 10, swapMs: 340, revealMs: 1600, rounds: 5 }
    ];
    const cfg = practice ? { boxes: 3, swaps: 3, swapMs: 760, revealMs: 2400, rounds: 2 } : configs[Math.min(4, Math.max(0, level - 1))];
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
    function pickDistinctNavians(count) {
      const pool = [...NAVIANS].sort(() => Math.random() - 0.5);
      const chosen = [];
      const usedColors = /* @__PURE__ */ new Set();
      for (const n of pool) {
        if (!usedColors.has(n.traits.mainColor)) {
          chosen.push(n);
          usedColors.add(n.traits.mainColor);
          if (chosen.length >= count) return chosen;
        }
      }
      for (const n of pool) {
        if (!chosen.includes(n)) {
          chosen.push(n);
          if (chosen.length >= count) break;
        }
      }
      return chosen;
    }
    function startRound() {
      if (destroyed) return;
      cb.onStatus(`だい ${round + 1} もん / ${cfg.rounds}`);
      const cast = pickDistinctNavians(cfg.boxes);
      const targetIdx = Math.floor(Math.random() * cfg.boxes);
      const target = cast[targetIdx];
      const slotOfBox = Array.from({ length: cfg.boxes }, (_, i) => i);
      const openedBoxes = /* @__PURE__ */ new Set();
      let phase = "reveal";
      let shuffleStarted = false;
      const svgSize = cfg.boxes >= 5 ? 60 : cfg.boxes === 4 ? 68 : 76;
      container.innerHTML = `
      <div class="mg-prompt-banner shf-banner" id="shf-banner">
        <span class="shf-target-chip">
          ${renderNavianSvg(target.traits, { size: 46, anim: "idle" })}
          <span><strong>${target.name}</strong></span>
        </span>
        <span id="shf-prompt-text">🌟 この子が どの箱にはいるか おぼえてね！</span>
        <button type="button" class="btn btn-gold btn-sm" id="shf-skip-reveal">シャッフル開始 ▶</button>
      </div>
      <div class="shf-stage" id="shf-stage">
        <div class="shf-curtain-rail"></div>
        <div class="shf-boxes-track" id="shf-track" style="--box-count:${cfg.boxes};"></div>
      </div>
      <div class="mg-feedback" id="shf-fb">カーテンがしまる前に「${target.name}」の場所をよく見ておこう♪</div>
    `;
      const trackEl = container.querySelector("#shf-track");
      const promptEl = container.querySelector("#shf-prompt-text");
      const skipBtn = container.querySelector("#shf-skip-reveal");
      const fbEl = container.querySelector("#shf-fb");
      const boxEls = [];
      const slotLeftPct = (slot) => (slot + 0.5) / cfg.boxes * 100;
      for (let i = 0; i < cfg.boxes; i++) {
        const theme = BOX_THEMES[i % BOX_THEMES.length];
        const nav = cast[i];
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = `shf-box is-open${i === targetIdx ? " is-target" : ""}`;
        btn.style.left = `${slotLeftPct(slotOfBox[i])}%`;
        btn.style.setProperty("--arc-y", "0px");
        btn.style.setProperty("--roof", theme.roof);
        btn.style.setProperty("--stripe", theme.stripe);
        btn.style.setProperty("--body", theme.body);
        btn.style.setProperty("--trim", theme.trim);
        btn.innerHTML = `
        <div class="shf-roof">
          <span class="shf-box-tag">${i === targetIdx ? "🎯 この子！" : "🎪"}</span>
        </div>
        <div class="shf-interior">
          <div class="shf-navian-wrap">
            ${renderNavianSvg(nav.traits, { size: svgSize, anim: "idle" })}
          </div>
          <div class="shf-curtain">
            <span class="shf-qmark">?</span>
          </div>
        </div>
      `;
        btn.addEventListener("click", () => {
          if (destroyed || phase !== "guess" || openedBoxes.has(i)) return;
          openedBoxes.add(i);
          if (i === targetIdx) {
            phase = "done";
            btn.classList.remove("is-closed");
            btn.classList.add("is-open", "found");
            score += Math.max(12, 25 - mistakes * 5);
            mistakes = 0;
            audio.playCorrect();
            audio.playNavianCry(target.traits.soundType);
            spawnTapSparkle(btn, "🎪 せいかい！", "ok");
            spawnRoundBurst(container, "🎪");
            promptEl.textContent = `🎉 せいかい！「${target.name}」はここだったよ！`;
            fbEl.textContent = `すごい動体視力！バッチリ追えたね！✨`;
            fbEl.style.color = "#2a8551";
            schedule(() => {
              boxEls.forEach((b) => {
                b.classList.remove("is-closed");
                b.classList.add("is-open");
              });
            }, 260);
            round++;
            schedule(() => round >= cfg.rounds ? cb.onComplete(score, maxScore) : startRound(), 1250);
          } else {
            mistakes++;
            audio.playWrong();
            btn.classList.remove("is-closed", "wrong");
            void btn.offsetWidth;
            btn.classList.add("is-open", "wrong");
            spawnTapSparkle(btn, `${nav.name}だった！`, "miss");
            fbEl.textContent = `あれれ、ここは「${nav.name}」だったよ！のこりの箱から「${target.name}」をさがそう！`;
            fbEl.style.color = "#c24545";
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
          if (tag) tag.textContent = "🎪";
        });
        promptEl.textContent = `👀 「${target.name}」の箱を 目でおいかけよう！`;
        fbEl.textContent = "よーく見ててね… シャッフルはじまるよ！";
        fbEl.style.color = "#7a5c44";
        const stepGap = Math.max(70, Math.round(cfg.swapMs * 0.22));
        const arcDuration = Math.max(120, Math.round(cfg.swapMs * 0.48));
        const runSwap = (swapNum, prevPairKey) => {
          if (destroyed) return;
          if (swapNum >= cfg.swaps) {
            phase = "guess";
            promptEl.textContent = `🎪 「${target.name}」は どの箱にいるかな？タップしよう！`;
            fbEl.textContent = `ここだ！と思う箱を1つタップしてね！`;
            fbEl.style.color = "#473221";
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
    startRound();
    return {
      destroy() {
        destroyed = true;
        timers.forEach((id) => clearTimeout(id));
      }
    };
  }

  // src/games/navian-stop.ts
  function startNavianStop(container, level, practice, cb) {
    let destroyed = false;
    const timers = [];
    const configs = [
      { trials: 8, windowMs: 2400, allowBlue: false },
      { trials: 10, windowMs: 2100, allowBlue: false },
      { trials: 10, windowMs: 2150, allowBlue: true },
      { trials: 12, windowMs: 1850, allowBlue: true },
      { trials: 14, windowMs: 1650, allowBlue: true }
    ];
    const cfg = practice ? { trials: 6, windowMs: 2500, allowBlue: false } : configs[Math.min(4, Math.max(0, level - 1))];
    let trial = 0;
    let score = 0;
    const maxScore = cfg.trials * 15;
    let activeTimer = null;
    const schedule = (fn, ms) => {
      const id = window.setTimeout(() => {
        if (!destroyed) fn();
      }, ms);
      timers.push(id);
      return id;
    };
    container.innerHTML = `
    <div class="mg-prompt-banner ns-rules-bar">
      <span class="ns-rule-chip ns-chip-green">🟢 みどりの旗：タップ！</span>
      <span class="ns-rule-chip ns-chip-red">🔴 あかの旗：ストップ！（おさない）</span>
      ${cfg.allowBlue ? `<span class="ns-rule-chip ns-chip-blue">🔵 あおの旗：ぎゃくボタン！</span>` : ""}
    </div>
    <div class="ns-arena">
      <div class="ns-flag-box" id="ns-flag">🎪 じゅんび…</div>
      <div class="ns-runner" id="ns-runner"></div>
    </div>
    <div class="ns-action-row">
      <button type="button" class="btn btn-emerald btn-lg ns-tap-btn" id="ns-btn-go">✋ タップ！</button>
      ${cfg.allowBlue ? `<button type="button" class="btn btn-sky btn-lg ns-tap-btn" id="ns-btn-rev">🌀 ぎゃく！</button>` : ""}
    </div>
    <div class="mg-feedback" id="ns-fb">旗の色をよく見て、あわてず反応しよう！</div>
  `;
    const flagEl = container.querySelector("#ns-flag");
    const runnerEl = container.querySelector("#ns-runner");
    const fbEl = container.querySelector("#ns-fb");
    const goBtn = container.querySelector("#ns-btn-go");
    const revBtn = container.querySelector("#ns-btn-rev");
    let currentSignal = null;
    let responded = false;
    const finishTrial = (nextDelay = 760) => {
      currentSignal = null;
      if (activeTimer !== null) {
        clearTimeout(activeTimer);
        activeTimer = null;
      }
      trial++;
      if (trial >= cfg.trials) {
        spawnRoundBurst(container, "🎪");
        schedule(() => cb.onComplete(score, maxScore), 720);
      } else {
        schedule(nextTrial, nextDelay);
      }
    };
    const handleAction = (kind) => {
      if (destroyed || !currentSignal || responded) return;
      responded = true;
      const targetBtn = kind === "go" ? goBtn : revBtn ?? goBtn;
      if (currentSignal === "green" && kind === "go") {
        score += 15;
        audio.playCorrect();
        spawnTapSparkle(targetBtn, "✨ ナイス！", "ok");
        fbEl.textContent = "🟢 みどりの旗で ナイスキャッチ！✨";
        fbEl.style.color = "#2a8551";
      } else if (currentSignal === "blue" && kind === "rev") {
        score += 15;
        audio.playCorrect();
        spawnTapSparkle(targetBtn, "🌀 ばっちり！", "ok");
        fbEl.textContent = "🔵 あおの旗で ぎゃくボタン大成功！✨";
        fbEl.style.color = "#2a8551";
      } else if (currentSignal === "red") {
        audio.playWrong();
        spawnTapSparkle(targetBtn, "ストップ！", "miss");
        fbEl.textContent = "💡 あかの旗は「ストップ」！おさずにガマンしてみよう♪";
        fbEl.style.color = "#c24545";
      } else if (currentSignal === "blue" && kind === "go") {
        audio.playWrong();
        spawnTapSparkle(targetBtn, "ぎゃくだよ！", "miss");
        fbEl.textContent = "💡 あおの旗のときは「🌀 ぎゃく！」ボタンをおそう♪";
        fbEl.style.color = "#c24545";
      } else {
        audio.playWrong();
        spawnTapSparkle(targetBtn, "みどりだよ！", "miss");
        fbEl.textContent = "💡 みどりの旗のときは「✋ タップ！」ボタンだよ♪";
        fbEl.style.color = "#c24545";
      }
      finishTrial();
    };
    goBtn.addEventListener("click", () => handleAction("go"));
    revBtn?.addEventListener("click", () => handleAction("rev"));
    function nextTrial() {
      if (destroyed) return;
      cb.onStatus(`だい ${trial + 1} かい / ${cfg.trials}`);
      responded = false;
      const pool = cfg.allowBlue ? ["green", "green", "red", "red", "blue", "blue"] : ["green", "green", "green", "red", "red"];
      const sig = pool[Math.floor(Math.random() * pool.length)];
      currentSignal = sig;
      const runnerNav = NAVIANS[(trial + 8) % NAVIANS.length];
      runnerEl.innerHTML = renderNavianSvg(runnerNav.traits, { size: 96, anim: "bounce" });
      audio.playPop();
      flagEl.className = `ns-flag-box ns-flag-${sig}`;
      if (sig === "green") {
        flagEl.textContent = "🟢 みどりの旗！";
      } else if (sig === "red") {
        flagEl.textContent = "🔴 あかの旗！（ストップ）";
      } else {
        flagEl.textContent = "🔵 あおの旗！（ぎゃく）";
      }
      activeTimer = schedule(() => {
        if (destroyed || responded) return;
        responded = true;
        if (sig === "red") {
          score += 15;
          audio.playCorrect();
          spawnTapSparkle(flagEl, "✨ ガマン成功！", "ok");
          fbEl.textContent = "🔴 しっかりストップできたね！おちついて判断できたよ！✨";
          fbEl.style.color = "#2a8551";
        } else {
          audio.playWrong();
          fbEl.textContent = sig === "green" ? "💡 みどりの旗のときは「✋ タップ！」をおそう♪" : "💡 あおの旗のときは「🌀 ぎゃく！」をおそう♪";
          fbEl.style.color = "#c24545";
        }
        finishTrial(620);
      }, cfg.windowMs);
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
    const dancers = [melodin, sherina, ...NAVIANS.filter((n) => n.landId !== "oto")];
    const startTime = performance.now() + 900;
    let score = 0;
    let hits = 0;
    let streak = 0;
    let resolvedCount = 0;
    const maxScore = cfg.beats * 10;
    container.innerHTML = `
    <div class="mg-prompt-banner">あわに乗ったナビアンが ${sherina.emoji}リングに重なったら「ポン！」しよう！</div>
    ${renderNavianCheerChip(melodin, "ビートに合わせてノリノリでいこう〜♪", "rp-navian")}
    <div class="rp-lane-wrap">
      <div class="rp-lane" id="rp-lane">
        <div class="rp-target-ring" id="rp-ring">${sherina.emoji}</div>
      </div>
    </div>
    <button type="button" class="rp-pon-btn" id="rp-pon-btn">
      <span style="font-size:30px;">🥁</span>
      <span>ポン！</span>
    </button>
    <div class="mg-feedback" id="rp-fb">リズムに合わせてタップ（またはスペースキー）♪</div>
  `;
    const laneEl = container.querySelector("#rp-lane");
    const ringEl = container.querySelector("#rp-ring");
    const ponBtn = container.querySelector("#rp-pon-btn");
    const fbEl = container.querySelector("#rp-fb");
    const cheerEl = container.querySelector("#rp-navian");
    const cheerLine = cheerEl.querySelector(".mg-navian-line");
    const notes = [];
    let cursorMs = 1500;
    for (let i = 0; i < cfg.beats; i++) {
      const dancer = dancers[i % dancers.length];
      const el = document.createElement("div");
      el.className = "rp-bubble";
      el.textContent = dancer.emoji;
      el.style.opacity = "0";
      laneEl.appendChild(el);
      notes.push({
        hitTimeMs: cursorMs,
        el,
        resolved: false,
        cuePlayed: false,
        noteIdx: i % 6,
        navianEmoji: dancer.emoji
      });
      const isDouble = cfg.doubleChance > 0 && i < cfg.beats - 1 && Math.random() < cfg.doubleChance;
      cursorMs += isDouble ? Math.round(cfg.beatMs * 0.68) : cfg.beatMs;
    }
    const updateStatus = () => {
      const streakText = streak >= 2 ? ` ｜ 🔥${streak}れんぞく` : "";
      cb.onStatus(`ビート：${resolvedCount} / ${cfg.beats} ｜ ぴったり：${hits}${streakText}`);
    };
    updateStatus();
    function finishIfDone() {
      if (resolvedCount >= cfg.beats) {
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
        cheerEl.classList.remove("hop");
        void cheerEl.offsetWidth;
        cheerEl.classList.add("hop");
        if (bestDiff <= 135) {
          score += 10;
          audio.playShellNote(best.noteIdx);
          spawnTapSparkle(ringEl, `${best.navianEmoji} ぴったり！✨`, "note");
          fbEl.textContent = `${best.navianEmoji} ぴったり！最高のリズム！✨`;
          fbEl.style.color = "#2a8551";
          cheerLine.innerHTML = `<strong>${melodin.name}：</strong>ナイスビート！${streak >= 3 ? `${streak}れんぞくだよ！🎶` : "そのちょうし♪"}`;
        } else {
          score += 7;
          audio.playDrumBeat(true);
          spawnTapSparkle(ringEl, `${best.navianEmoji} いいね♪`, "note");
          fbEl.textContent = `${best.navianEmoji} いいね！ナイスタイミング♪`;
          fbEl.style.color = "#2b7bb3";
        }
        updateStatus();
        finishIfDone();
      } else {
        streak = 0;
        audio.playDrumBeat(false);
        fbEl.textContent = "もうすこしリングに近づいてから「ポン！」だよ♪";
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
          fbEl.textContent = "つぎのあわに合わせよう♪";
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
  var SHELLS = [
    { note: "ド", color: "linear-gradient(180deg, #ff99b6, #e65c85)", icon: "🐚", navianEmoji: "🦦" },
    { note: "レ", color: "linear-gradient(180deg, #ffbe78, #e68835)", icon: "🐚", navianEmoji: "🪼" },
    { note: "ミ", color: "linear-gradient(180deg, #ffe066, #d9ad1e)", icon: "🐚", navianEmoji: "🐸" },
    { note: "ファ", color: "linear-gradient(180deg, #72e09d, #36ad66)", icon: "🐚", navianEmoji: "🐰" },
    { note: "ソ", color: "linear-gradient(180deg, #75ccff, #3693d9)", icon: "🐚", navianEmoji: "🐱" },
    { note: "ラ", color: "linear-gradient(180deg, #b899ff, #7e5cd9)", icon: "🐚", navianEmoji: "🧸" }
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
    let round = 0;
    let melody = [];
    let inputIdx = 0;
    let accepting = false;
    let score = 0;
    const maxScore = cfg.rounds * 20;
    const schedule = (fn, ms) => {
      const id = window.setTimeout(() => {
        if (!destroyed) fn();
      }, ms);
      timers.push(id);
    };
    container.innerHTML = `
    <div class="mg-prompt-banner" id="rs-banner">貝がらとナビアンのうたをよく聴いてね♪</div>
    ${renderNavianCheerChip(guide, "貝がらのうえで ナビアンたちが歌うよ！まねしてね♪", "rs-navian")}
    <div class="shells-row" id="rs-shells"></div>
    <div style="margin-top:12px;display:flex;gap:10px;align-items:center;justify-content:center;">
      ${cfg.canReplay ? `<button type="button" class="btn btn-sky btn-sm" id="rs-replay">🔊 もういちど聴く</button>` : ""}
    </div>
    <div class="mg-feedback" id="rs-fb"></div>
  `;
    const bannerEl = container.querySelector("#rs-banner");
    const shellsEl = container.querySelector("#rs-shells");
    const fbEl = container.querySelector("#rs-fb");
    const replayBtn = container.querySelector("#rs-replay");
    const buttons = [];
    for (let i = 0; i < cfg.shellCount; i++) {
      const s = SHELLS[i];
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "shell-btn";
      btn.style.background = s.color;
      btn.innerHTML = `<span style="font-size:28px;line-height:1;">${s.navianEmoji}</span><span style="font-size:20px;line-height:1;">${s.icon}</span><span style="font-size:15px;">${s.note}</span>`;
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
      spawnTapSparkle(btn, `🎵 ${SHELLS[idx].note}`, "note");
      schedule(() => btn.classList.remove("singing"), ms);
    }
    function playMelody() {
      accepting = false;
      inputIdx = 0;
      bannerEl.textContent = `だい ${round + 1} きょく：ナビアンのメロディを聴いてね… 🎵`;
      fbEl.textContent = "";
      melody.forEach((shellIdx, step) => {
        schedule(() => singShell(shellIdx, Math.round(cfg.pace * 0.65)), 450 + step * cfg.pace);
      });
      schedule(() => {
        accepting = true;
        bannerEl.textContent = `まねして ${melody.length} かい 鳴らしてみよう！`;
        fbEl.textContent = "おなじ順番でタップしてね♪";
        fbEl.style.color = "#2b7bb3";
      }, 550 + melody.length * cfg.pace);
    }
    function startRound() {
      cb.onStatus(`メロディ：${round + 1} / ${cfg.rounds}`);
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
          score += 20;
          fbEl.textContent = `${SHELLS[idx].navianEmoji} きれいなハーモニー！大せいかい！🎶`;
          fbEl.style.color = "#2a8551";
          schedule(() => audio.playCorrect(), 220);
          round++;
          if (round >= cfg.rounds) {
            schedule(() => cb.onComplete(score, maxScore), 780);
          } else {
            schedule(() => startRound(), 1e3);
          }
        } else {
          fbEl.textContent = `${SHELLS[idx].navianEmoji} すてき！（${inputIdx} / ${melody.length}）`;
          fbEl.style.color = "#2a8551";
        }
      } else {
        accepting = false;
        score = Math.max(0, score - 2);
        fbEl.textContent = "おっと！もういちどメロディを聴いてみよう♪";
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
    const sherina = seaNavians[0];
    const melodin = seaNavians[1] ?? seaNavians[0];
    let round = 0;
    let score = 0;
    const maxScore = cfg.rounds * 15;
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
          { id: "up", label: "あとの音が たかい！", icon: "⬆️" },
          { id: "down", label: "あとの音が ひくい！", icon: "⬇️" }
        ];
        if (cfg.mode === "hls2") {
          options.push({ id: "same", label: "おなじ高さ！", icon: "➡️" });
        }
        return {
          prompt: "2つの音を聴いて、あとの音はどっちかな？",
          notes: [n1, n2],
          answerId: ans,
          options
        };
      }
      if (cfg.mode === "contour3" || cfg.mode === "contour4") {
        const patterns = [
          { id: "up", label: "どんどん あがる", icon: "📈", notes: [1, 4, 7] },
          { id: "down", label: "どんどん さがる", icon: "📉", notes: [7, 4, 1] },
          { id: "mountain", label: "やま型（あがってさがる）", icon: "⛰️", notes: [2, 7, 2] }
        ];
        if (cfg.mode === "contour4") {
          patterns.push({ id: "valley", label: "たに型（さがってあがる）", icon: "🌊", notes: [7, 2, 7] });
        }
        const pick5 = patterns[Math.floor(Math.random() * patterns.length)];
        const shift = Math.floor(Math.random() * 2);
        const shiftedNotes = pick5.notes.map((n) => Math.min(9, n + shift));
        return {
          prompt: "3つの音のうごきは どれかな？",
          notes: shiftedNotes,
          answerId: pick5.id,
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
      const labels = ["メロディ A", "メロディ B", "メロディ C"];
      return {
        prompt: "おてほんと おなじメロディは どれ？（タップで聴きくらべできるよ！）",
        notes: shuffled[ansIdx],
        answerId: String(ansIdx),
        options: shuffled.map((m, i) => ({
          id: String(i),
          label: labels[i],
          icon: "🎵",
          notes: m
        }))
      };
    }
    function startRound() {
      cb.onStatus(`だい ${round + 1} もん / ${cfg.rounds}`);
      const q = generateQuestion();
      let locked = false;
      let wrongOnce = false;
      let playing = false;
      const singer = round % 2 === 0 ? melodin : sherina;
      container.innerHTML = `
      <div class="mg-prompt-banner">${singer.emoji} ${q.prompt}</div>
      <div class="shl-stage">
        <div class="shl-singer" id="shl-singer">
          <div style="display:flex;align-items:center;gap:6px;">
            <img src="${singer.uiIcon}" alt="${singer.name}" style="width:68px;height:68px;object-fit:contain;">
            <span style="font-size:32px;" aria-hidden="true">${singer.emoji}</span>
          </div>
          <div class="shl-dots" id="shl-dots">
            ${q.notes.map((_, i) => `<span class="shl-dot" data-dot="${i}">${singer.emoji}♪</span>`).join("")}
          </div>
          <button type="button" class="btn btn-sky btn-sm" id="shl-replay">🔊 もういちど聴く</button>
        </div>
        <div class="shl-options" id="shl-options"></div>
      </div>
      <div class="mg-feedback" id="shl-fb">${singer.name}のうたに 耳をすませて聴いてね♪</div>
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
          previewBtn.textContent = "🔊 聴く";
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
            score += wrongOnce ? 10 : 15;
            audio.playCorrect();
            spawnTapSparkle(btn, `${singer.emoji} 大せいかい！🎶`, "note");
            fbEl.textContent = `${singer.emoji} すごい耳だね！大せいかい！🎶`;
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
            spawnTapSparkle(btn, "もういちど♪", "miss");
            btn.classList.remove("wrong");
            void btn.offsetWidth;
            btn.classList.add("wrong");
            fbEl.textContent = "おしい！「もういちど聴く」でたしかめてみよう♪";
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
    mitsukeru: "🌲",
    oboeru: "🏛️",
    hirameki: "⚙️",
    ugokasu: "🏝️",
    kirikae: "🎪",
    oto: "🐚"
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
      (idx) => idx <= stars ? '<span class="mge-star is-earned" aria-hidden="true">⭐</span>' : '<span class="mge-star is-empty" aria-hidden="true">☆</span>'
    ).join("");
  }
  function renderGameBadgesHtml(rec, stars = 0) {
    if (!rec || rec.playCount === 0) {
      return '<span class="mge-mini-badge is-muted">🌱 まだ遊んでいないよ</span>';
    }
    const chips = [];
    if (rec.bestLevel >= 5) {
      chips.push('<span class="mge-mini-badge is-crown">👑 Lv.5 制覇</span>');
    } else if (rec.bestLevel >= 1) {
      chips.push(`<span class="mge-mini-badge is-clear">✅ クリア済み</span>`);
    } else {
      chips.push('<span class="mge-mini-badge is-practice">🌱 れんしゅう済み</span>');
    }
    if (stars >= 3) {
      chips.push('<span class="mge-mini-badge is-star">🌟 スター3</span>');
    }
    if (rec.playCount >= 5) {
      chips.push('<span class="mge-mini-badge is-fan">🔥 やりこみ</span>');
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
    const matIcon = matLand?.materialIcon ?? "✨";
    const matName = matLand?.materialName ?? "素材";
    const suggestedLv = rec && rec.bestLevel > 0 ? Math.min(5, rec.bestLevel) : 1;
    const levelsHtml = [1, 2, 3, 4, 5].map((lv) => {
      const isCleared = clearedSet.has(lv);
      return `
        <div class="mge-detail-lv-row${isCleared ? " is-cleared" : ""}">
          <div class="mge-detail-lv-badge">Lv.${lv}</div>
          <div class="mge-detail-lv-desc">${game.difficultyDescs[lv - 1]}</div>
          <div class="mge-detail-lv-state">
            ${isCleared ? '<span class="mge-lv-cleared-pill">✅ クリア</span>' : '<span class="mge-lv-todo-pill">未挑戦</span>'}
          </div>
        </div>
      `;
    }).join("");
    return `
    <div class="mge-detail-view">
      <div class="mge-detail-nav">
        <button type="button" class="btn btn-cream btn-sm" id="btn-mge-detail-back">← ミニゲーム一覧へもどる</button>
        <div class="mge-detail-tags">
          <span class="mge-land-pill" style="background:${land.color};">${landIcon} ${land.name}</span>
          <span class="mge-domain-pill">${game.domain}</span>
          ${game.selectionNo ? `<span class="sel-badge">No.${game.selectionNo}</span>` : ""}
          <button type="button" class="btn btn-emerald btn-sm" id="btn-mge-detail-top-play" data-game-id="${game.id}">▶ このゲームであそぶ</button>
        </div>
      </div>

      <div class="mge-detail-hero">
        <div class="mge-detail-title-row">
          <h3>🎮 ${game.name}</h3>
          <div class="mge-stars-wrap" aria-label="獲得スター ${stars} / 3">${renderStarsHtml(stars)}</div>
        </div>
        <p class="mge-detail-sub">${game.description}</p>
        <div class="mge-card-badges-row">${renderGameBadgesHtml(rec, stars)}</div>
      </div>

      <div class="mge-detail-stats-grid">
        <div class="mge-detail-stat">
          <span class="mge-stat-label">プレイ回数</span>
          <span class="mge-stat-value">${rec?.playCount ?? 0} 回</span>
        </div>
        <div class="mge-detail-stat">
          <span class="mge-stat-label">ハイスコア</span>
          <span class="mge-stat-value">${rec && rec.bestScore > 0 ? `${rec.bestScore} 点` : "—"}</span>
        </div>
        <div class="mge-detail-stat">
          <span class="mge-stat-label">最高クリア難易度</span>
          <span class="mge-stat-value">${rec && rec.bestLevel > 0 ? `Lv.${rec.bestLevel} / 5` : "未クリア"}</span>
        </div>
        <div class="mge-detail-stat">
          <span class="mge-stat-label">さいごに遊んだ日</span>
          <span class="mge-stat-value">${rec?.lastPlayedDate || "まだ"}</span>
        </div>
      </div>

      <div class="mge-detail-guide">
        <img src="${guide.uiIcon}" alt="${guide.name}" class="mge-detail-guide-img">
        <div>
          <div class="mge-detail-guide-title">${guide.name}からのあそび方メモ</div>
          <div class="mge-detail-guide-text">${game.howToPlay}</div>
          <div class="mge-detail-reward-line">もらえる素材：${matIcon} ${matName}・⭐パークP・🪙ナビコイン</div>
        </div>
      </div>

      <div class="mge-detail-levels">
        <div class="mge-detail-sec-title">🌟 難易度ごとのチャレンジ（Lv.1〜5）</div>
        <div class="mge-detail-lv-list">${levelsHtml}</div>
      </div>

      <div class="mge-detail-adult-note">
        <strong>📘 おとなの方向けメモ：</strong>${game.adultNote}
      </div>

      <div class="mge-detail-actions">
        <button type="button" class="btn btn-sky" id="btn-mge-detail-select" data-game-id="${game.id}">
          🎚️ 難易度をえらんで遊ぶ
        </button>
        <button type="button" class="btn btn-emerald" id="btn-mge-detail-quick" data-game-id="${game.id}" data-lv="${suggestedLv}">
          ▶ Lv.${suggestedLv}ですぐ遊ぶ！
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
        return `<span class="mge-lv-pip${done ? " is-done" : ""}" title="Lv.${lv}${done ? " クリア済み" : ""}">Lv.${lv}</span>`;
      }).join("");
      return `
        <article class="mge-game-card${hasPlayed ? " is-played" : " is-unplayed"}" data-mg-detail="${g.id}" tabindex="0" role="button" aria-label="${g.name}の詳細を見る">
          <div class="mge-card-tags">
            <span class="mge-land-pill" style="background:${land.color};">${landIcon} ${land.name}</span>
            <span class="mge-domain-pill">${g.domain}</span>
            ${g.selectionNo ? `<span class="sel-badge">No.${g.selectionNo}</span>` : ""}
          </div>

          <div class="mge-card-title-row">
            <div class="mge-card-name">🎮 ${g.name}</div>
            <div class="mge-stars-wrap" title="獲得スター ${stars}/3">${renderStarsHtml(stars)}</div>
          </div>

          <div class="mge-card-desc">${g.description}</div>

          <div class="mge-card-metrics">
            <div class="mge-metric">
              <span class="mge-metric-label">プレイ回数</span>
              <span class="mge-metric-val">${rec?.playCount ?? 0} 回</span>
            </div>
            <div class="mge-metric">
              <span class="mge-metric-label">ハイスコア</span>
              <span class="mge-metric-val">${rec && rec.bestScore > 0 ? `${rec.bestScore} 点` : "—"}</span>
            </div>
            <div class="mge-metric">
              <span class="mge-metric-label">クリア難易度</span>
              <span class="mge-metric-val">${isCleared ? `Lv.${rec.bestLevel}` : "未クリア"}</span>
            </div>
          </div>

          <div class="mge-lv-pips-row">${levelPipsHtml}</div>

          <div class="mge-card-footer">
            <div class="mge-card-badges-row">${renderGameBadgesHtml(rec, stars)}</div>
            <button type="button" class="btn btn-emerald btn-sm mge-play-btn" data-mg-play="${g.id}">▶ あそぶ</button>
          </div>
        </article>
      `;
    }).join("");
    return `
    <div class="mge-filter-bar" role="group" aria-label="ランドで絞り込み">
      <button type="button" class="mge-filter-pill${state.landFilter === "all" ? " active is-all" : ""}" data-land-filter="all">
        <span>🌈 すべて</span>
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
            <div class="mge-badge-icon">${got ? b.icon : "🔒"}</div>
            <span class="mge-badge-status ${got ? "is-unlocked" : "is-locked"}">
              ${got ? "✨ 獲得済み" : "未獲得"}
            </span>
          </div>
          <div class="mge-badge-name">${b.name}</div>
          ${got ? `
                <div class="mge-badge-cond">${b.description}</div>
                <div class="mge-badge-date">🗓️ 獲得日：${unlockDate || "これまでにあつめたよ"}</div>
              ` : `
                <div class="mge-badge-hint">💡 ヒント：${b.hint}</div>
              `}
        </div>
      `;
    }).join("");
    return `
    <div class="mge-badges-banner">
      <div class="mge-badges-banner-top">
        <span>🏅 集めたバッジ：<strong>${unlockedCount} / ${BADGES.length} 個</strong>（${pct}%）</span>
        <div class="mge-badge-filters">
          <button type="button" class="mge-filter-pill${state.badgeFilter === "all" ? " active is-all" : ""}" data-badge-filter="all">すべて (${BADGES.length})</button>
          <button type="button" class="mge-filter-pill${state.badgeFilter === "unlocked" ? " active is-all" : ""}" data-badge-filter="unlocked">✨ 獲得済み (${unlockedCount})</button>
          <button type="button" class="mge-filter-pill${state.badgeFilter === "locked" ? " active is-all" : ""}" data-badge-filter="locked">🔒 未獲得 (${lockedCount})</button>
        </div>
      </div>
      <div class="mge-progress-track">
        <div class="mge-progress-fill" style="width:${pct}%;"></div>
      </div>
    </div>
    <div class="mge-badges-grid">
      ${badgeCardsHtml || '<div class="mge-empty-msg">この条件のバッジはまだありません。</div>'}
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
    const clearedSubText = playedGamesCount > clearedGamesCount ? `れんしゅう含む ${playedGamesCount}種類プレイ` : clearedGamesCount >= GAMES.length ? "全ゲームクリアおめでとう！🎉" : `コンプリートまであと ${GAMES.length - clearedGamesCount}種類`;
    root.innerHTML = `
    <div class="modal-backdrop">
      <div class="panel modal-panel mge-modal-panel">
        <div class="modal-header mge-header">
          <div>
            <h2>📚 ミニゲーム図鑑</h2>
            <div class="mge-header-sub">これまでに遊んだミニゲームのハイスコア・プレイ回数・バッジの記録だよ！</div>
          </div>
          <div class="mge-header-actions">
            <button type="button" class="btn btn-gold btn-sm" id="btn-mge-to-navian">🐾 ナビアン図鑑へ</button>
            <button type="button" class="btn btn-cream btn-sm" id="btn-close-mg-encyc">✕ とじる</button>
          </div>
        </div>

        <div class="modal-body mge-body">
          <div class="mge-summary-grid" aria-label="全体のきろく">
            <div class="mge-summary-card is-games">
              <div class="mge-summary-icon">🎮</div>
              <div>
                <div class="mge-summary-label">クリアしたゲーム</div>
                <div class="mge-summary-val">${clearedGamesCount} <span class="mge-summary-unit">/ ${GAMES.length} 種類</span></div>
                <div class="mge-summary-sub">${clearedSubText}</div>
              </div>
            </div>
            <div class="mge-summary-card is-plays">
              <div class="mge-summary-icon">🕹️</div>
              <div>
                <div class="mge-summary-label">そうプレイ回数</div>
                <div class="mge-summary-val">${totalPlays} <span class="mge-summary-unit">回</span></div>
                <div class="mge-summary-sub">⭐ スター合計 ${totalStars} / ${GAMES.length * 3}</div>
              </div>
            </div>
            <div class="mge-summary-card is-badges">
              <div class="mge-summary-icon">🏅</div>
              <div>
                <div class="mge-summary-label">集めたバッジ</div>
                <div class="mge-summary-val">${earnedBadgesCount} <span class="mge-summary-unit">/ ${BADGES.length} 個</span></div>
                <div class="mge-summary-sub">バッジ達成率 ${badgePercent}%</div>
              </div>
            </div>
          </div>

          <div class="tabs-bar mge-tabs-bar">
            <button type="button" class="tab-btn${state.tab === "games" && !detailGame ? " active" : ""}" data-mge-tab="games">
              🎮 ミニゲーム一覧 (${GAMES.length})
            </button>
            <button type="button" class="tab-btn${state.tab === "badges" && !detailGame ? " active" : ""}" data-mge-tab="badges">
              🏅 集めたバッジ (${earnedBadgesCount}/${BADGES.length})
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
    "navian-dark-explore": startNavianDarkExplore,
    "hikari-navian": startHikariNavian,
    "navian-otsukai": startNavianOtsukai,
    "navian-room-memory": startNavianRoomMemory,
    "navian-bunrui": startNavianBunrui,
    "navian-hashi": startNavianHashi,
    "navian-fork-decision": startNavianForkDecision,
    "navian-rescue": startNavianRescue,
    "navian-mirror": startNavianMirror,
    "navian-block-build": startNavianBlockBuild,
    "navian-stop": startNavianStop,
    "navian-rule-change": startNavianRuleChange,
    "navian-shuffle-carnival": startNavianShuffleCarnival,
    "rhythm-shells": startRhythmShells,
    "rhythm-pon": startRhythmPon,
    "sound-high-low": startSoundHighLow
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
      this.showToast("✨ スターライトフェスティバル開催！噴水まわりのナビアンをタップしてね♪");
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
      this.selectedGameId = gameId;
      this.selectedLevel = 1;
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
        name: land?.materialName ?? "素材",
        icon: land?.materialIcon ?? "✨"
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
          <div class="title-badge">✨ ふしぎなファンタジー・テーマパーク ✨</div>
          <h1 class="title-logo">ナビアンゲームパーク</h1>
          <p class="title-sub">6つのランドを自由にめぐって、ナビアンと遊ぼう！</p>
          <div class="title-cast">
            <img src="assets/ui/navian_0.png" alt="モリモフ">
            <img src="assets/ui/navichar_0.png" alt="ハル">
            <img src="assets/ui/navichar_1.png" alt="ミオ">
            <img src="assets/ui/navian_6.png" alt="フワリン">
          </div>
          <button type="button" class="btn btn-emerald btn-lg" id="btn-enter-park" data-start="true" aria-label="パークへ入る Start">
            🎡 パークへ入る！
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
        day: "☀️ 昼",
        sunset: "🌇 夕方",
        night: "🌌 夜（フェス）"
      };
      const nightBtnCls = save.parkTime === "night" ? " night-active-btn" : "";
      const festivalQuickBtn = save.parkTime === "night" && this.screen === "park" ? `<button type="button" class="btn btn-festival btn-sm" id="btn-open-festival">✨ フェスティバルをひらく</button>` : "";
      return `
      <div class="hud-top">
        <div class="hud-currencies">
          <div class="pill">⭐ パークP <span class="pill-val">${save.points}</span></div>
          <div class="pill" title="ミニゲームでもらえるきらめきコインだよ！">🪙 ナビコイン <span class="pill-val">${save.glowingAcorns}</span></div>
          <div class="pill">🐾 ナビアン <span class="pill-val">${this.saveManager.getDiscoveredCount()}/${NAVIANS.length}</span></div>
        </div>
        <div class="hud-actions">
          ${festivalQuickBtn}
          <button type="button" class="btn btn-violet btn-sm${nightBtnCls}" id="btn-time">${timeLabel[save.parkTime]}</button>
          <button type="button" class="btn btn-gold btn-sm" id="btn-build">🏗️ 建設・発展</button>
          <button type="button" class="btn btn-coral btn-sm" id="btn-minigame-encyc">📚 ミニゲーム図鑑</button>
          <button type="button" class="btn btn-sky btn-sm" id="btn-encyc">📖 図鑑・記録</button>
          <button type="button" class="btn btn-cream btn-sm" id="btn-mute">${save.muted ? "🔇 ミュート" : "🔊 音あり"}</button>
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
          this.showToast("🌌 星あかりの夜！噴水まわりでスターライトフェスティバル開催中✨");
        } else if (next === "sunset") {
          audio.playPop();
          this.showToast("🌇 夕ぐれのパークもきれいだよ！もう1回タップで星あかりの夜に♪");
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
      const msg = save.parkTime === "night" ? "✨ 噴水まわりにナビアンたちが大集合してるよ！噴水をタップしてフェスティバルを楽しもう♪" : guide.greetings[this.guideMsgIdx % guide.greetings.length];
      const mp = save.missionProgress;
      const missionDone = mp.playsToday >= 2;
      const missionHtml = mp.claimed ? `🎉 今日のミッション達成ずみ！` : missionDone ? `<button type="button" class="btn btn-gold btn-sm" id="btn-claim-mission">🎁 ミッション報酬をもらう！(P+30 / 🪙+2)</button>` : `🎯 今日のミッション：ゲームを2回あそぶ（${mp.playsToday}/2）`;
      const landChips = LANDS.filter((l) => l.id !== "plaza").map(
        (l) => `<button type="button" class="land-chip" data-land="${l.id}" style="background:${l.color};">${l.name}</button>`
      ).join("");
      this.root.innerHTML = `
      ${this.renderTopBarHtml(save)}
      <div class="hud-bottom">
        <div class="guide-bubble" id="btn-switch-guide" title="タップで案内ナビキャラを交代！">
          <img class="guide-avatar" src="${guide.uiIcon}" alt="${guide.name}">
          <div class="guide-text-wrap">
            <div class="guide-name">
              <span>${guide.name}（${guide.role}）</span>
              <span style="font-size:11px;background:#fae3b4;padding:1px 7px;border-radius:99px;">タップで交代</span>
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
          this.showToast(`🎁 ミッション達成！ +${res.bonusPoints}P / 🪙+${res.bonusAcorns}`);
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
          <button type="button" class="festival-navian-chip" data-fest-navian="${n.id}" title="${n.name}をタップしてお祝いしよう！">
            <img src="${n.uiIcon}" alt="${n.name}">
            <span>${n.name}</span>
            <span class="festival-chip-heart">♥${hearts}</span>
          </button>
        `;
      }).join("");
      this.root.innerHTML = `
      <div class="hud-top festival-top">
        <div class="hud-currencies">
          <div class="festival-title-pill">✨ スターライトフェスティバル ✨</div>
          <div class="pill festival-count-pill">🐾 ナビアン大集合 <span class="pill-val">${gatheredNavians.length}ぴき</span></div>
        </div>
        <div class="hud-actions">
          <button type="button" class="btn btn-festival btn-sm" id="btn-fest-firework">🎆 花火をあげる！</button>
          <button type="button" class="btn btn-cream btn-sm" id="btn-fest-mute">${save.muted ? "🔇 ミュート中" : "🎵 フェス音楽 ON"}</button>
          <button type="button" class="btn btn-gold btn-sm" id="btn-fest-day">☀️ 昼へもどる</button>
          <button type="button" class="btn btn-sky btn-sm" id="btn-fest-back">🗺️ パークへもどる</button>
        </div>
      </div>
      <div class="festival-bottom">
        <div class="festival-dock">
          <div class="festival-hint">
            ✨ 光る噴水のまわりのナビアンや下のアイコンをタップすると、鳴き声とお祝いリアクションが見られるよ！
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
      const localNavians = getNaviansByLand(land.id);
      const landBuildings = BUILDINGS.filter((b) => b.landId === land.id);
      const matCount = land.materialId ? save.materials[land.materialId] ?? 0 : 0;
      const gamesHtml = games.length > 0 ? games.map((g) => {
        const rec = save.records[g.id];
        return `
                <div class="game-tile-card">
                  <div>
                    <div style="font-size:17px;font-weight:800;">🎮 ${g.name}</div>
                    <div style="font-size:13px;color:#7a5c44;margin-top:2px;">${g.description}</div>
                    <div style="font-size:12px;color:#a8621c;margin-top:4px;">
                      ${rec ? `あそんだ回数：${rec.playCount}回 ｜ ベスト：${rec.bestScore}点` : "はじめてのチャレンジ！"}
                    </div>
                  </div>
                  <button type="button" class="btn btn-emerald" data-open-game="${g.id}">あそぶ！</button>
                </div>
              `;
      }).join("") : `
          <div class="game-tile-card festival-plaza-card">
            <div>
              <div style="font-size:16.5px;font-weight:800;color:#4a2b7c;">🌌 スターライトフェスティバル</div>
              <div style="font-size:13px;color:#5a447a;margin-top:2px;">
                夜の光る噴水まわりにナビアンが大集合！オルゴール＆ハープの特別な音楽やランタン、花火を楽しめるよ✨
              </div>
            </div>
            <button type="button" class="btn btn-festival" id="btn-plaza-festival">✨ フェスをひらく</button>
          </div>
          <div class="game-tile-card">
            <div>
              <div style="font-size:16px;font-weight:800;">🏰 パークの案内所・広場</div>
              <div style="font-size:13px;color:#7a5c44;margin-top:2px;">
                集めたポイントで施設を建てたり、ミニゲーム図鑑をのぞいたりできるよ！
              </div>
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end;">
              <button type="button" class="btn btn-coral btn-sm" id="btn-plaza-mg-encyc">📚 ミニゲーム図鑑</button>
              <button type="button" class="btn btn-gold btn-sm" id="btn-plaza-build">🏗️ 建設へ</button>
            </div>
          </div>
        `;
      const naviansHtml = localNavians.map((n) => {
        const disc = save.navians[n.id]?.discovered;
        return `
          <div class="mini-navian-chip">
            <img src="${n.uiIcon}" alt="${disc ? n.name : "？？？"}" class="${disc ? "" : "silhouette"}">
            <div>
              <div>${disc ? `${n.emoji} ${n.name}` : "？？？"}</div>
              <div style="font-size:11px;color:#7a5c44;">${disc ? `♥ ${save.navians[n.id].hearts}` : "まだ出会ってないよ"}</div>
            </div>
          </div>
        `;
      }).join("");
      const bldStatus = landBuildings.map((b) => {
        const lv = save.buildings[b.id] ?? 0;
        return `${b.name}${lv > 0 ? ` (Lv.${lv})` : " (未建設)"}`;
      }).join(" / ");
      this.root.innerHTML = `
      ${this.renderTopBarHtml(save)}
      <div class="land-drawer">
        <div class="panel land-card">
          <div class="land-card-head">
            <div class="land-title-group">
              <h2 style="color:${land.color};">${land.name}</h2>
              <p>${land.subtitle} — ${land.description}</p>
            </div>
            <div style="display:flex;gap:8px;align-items:center;">
              ${land.materialId ? `<span class="pill">${land.materialIcon} ${land.materialName}：${matCount}</span>` : ""}
              <button type="button" class="btn btn-cream btn-sm" id="btn-back-map">🗺️ 全体マップへ戻る</button>
            </div>
          </div>
          <div class="land-card-body">
            <div class="land-games-list">
              ${gamesHtml}
            </div>
            <div class="land-navians-box">
              <div style="font-size:13px;font-weight:800;color:#2a7549;">🐾 このランドのナビアン</div>
              <div class="land-navians-row">${naviansHtml}</div>
              <div style="font-size:12px;color:#6b5542;margin-top:8px;">🏠 施設：${bldStatus}</div>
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
      this.root.querySelectorAll("[data-open-game]").forEach((btn) => {
        btn.addEventListener("click", () => {
          audio.playPop();
          const gid = btn.getAttribute("data-open-game");
          this.openGameSelect(gid);
        });
      });
    }
    renderGameSelect(save) {
      const game = getGameById(this.selectedGameId ?? "");
      if (!game) {
        this.openScreen("park");
        return;
      }
      const land = getLand(game.landId);
      const rec = save.records[game.id];
      const guide = getNavicharById(save.selectedNavicharId);
      const mat = this.getMaterialLabel(game.materialId);
      const diffButtons = [1, 2, 3, 4, 5].map(
        (lv) => `<button type="button" class="diff-btn${this.selectedLevel === lv ? " active" : ""}" data-lv="${lv}">Lv.${lv}</button>`
      ).join("");
      this.root.innerHTML = `
      <div class="play-screen" data-land="${game.landId}">
        <div class="play-topbar">
          <div class="play-title-wrap">
            <span class="play-land-tag" style="background:${land.color};">${land.name}</span>
            <span class="play-title">🎮 ${game.name}</span>
            <span class="pill play-meta-pill">${game.domain}</span>
          </div>
          <div class="play-status">🌟 難易度・あそび方</div>
          <div class="play-header-actions">
            <button type="button" class="btn btn-cream btn-sm" id="btn-gs-back">← ${land.name}</button>
            <button type="button" class="btn btn-gold btn-sm" id="btn-gs-park">🗺️ パークへもどる</button>
          </div>
        </div>
        <div class="play-stage play-stage-select">
          <div class="panel gs-full-card">
            <div class="gs-guide-box">
              <img src="${guide.uiIcon}" alt="${guide.name}" class="gs-guide-avatar">
              <div class="gs-guide-text">
                <div class="gs-guide-title">${guide.name}からのあそび方ガイド</div>
                <div>${game.howToPlay}</div>
              </div>
            </div>

            <div class="gs-section">
              <div class="gs-section-title">🌟 むずかしさを えらぼう（Lv.1〜5）</div>
              <div class="diff-row">${diffButtons}</div>
              <div class="gs-diff-desc">
                ${game.difficultyDescs[this.selectedLevel - 1]}
              </div>
            </div>

            <div class="gs-options-row">
              <label class="gs-practice-label">
                <input type="checkbox" id="chk-practice" ${this.practiceMode ? "checked" : ""} style="width:20px;height:20px;">
                <span>🌱 れんしゅうモード（かんたん・お試し）</span>
              </label>
              <button type="button" class="btn btn-cream btn-sm" id="btn-adult-note">
                ${this.showAdultNote ? "▲ おとな向けメモをとじる" : "▼ おとな向けメモを見る"}
              </button>
            </div>

            ${this.showAdultNote ? `<div class="gs-adult-note">
                     ${game.adultNote}<br>
                     <span style="font-size:12px;color:#5a6e62;">※このゲームは楽しく取り組むためのもので、能力を判定・評価するものではありません。</span>
                   </div>` : ""}

            <div class="gs-footer">
              <div class="gs-reward-info">
                <div>もらえるもの：⭐ポイント・${mat.icon}${mat.name}・🪙ナビコイン</div>
                <div class="gs-best-line">${rec ? `ベスト記録：${rec.bestScore}点（さいこう Lv.${rec.bestLevel}）` : "まだ記録がありません"}</div>
              </div>
              <button type="button" class="btn btn-emerald btn-lg gs-start-btn" id="btn-start-mg" data-start="true">▶ ゲームスタート！</button>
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
      const landNavians = getNaviansByLand(game.landId);
      const companion = landNavians[0] ?? NAVIANS[0];
      this.root.innerHTML = `
      <div class="play-screen" data-land="${game.landId}">
        <div class="play-topbar">
          <div class="play-title-wrap">
            <span class="play-land-tag" style="background:${land.color};">${land.name}</span>
            <span class="play-title">🎮 ${game.name}</span>
            <span class="pill play-meta-pill">
              ${this.practiceMode ? "🌱 れんしゅう" : `Lv.${this.selectedLevel}`}
            </span>
          </div>
          <div class="play-status" id="mg-status">じゅんび中…</div>
          <div class="play-header-actions">
            <button type="button" class="btn btn-cream btn-sm" id="btn-mg-mute" aria-label="音の切り替え">${save.muted ? "🔇 ミュート" : "🔊 音あり"}</button>
            <button type="button" class="btn btn-gold btn-sm" id="btn-quit-mg">🗺️ パークへもどる</button>
          </div>
        </div>
        <div class="mg-juice-bar">
          <div class="mg-companion">
            <div class="mg-companion-avatar-wrap" id="mg-comp-wrap">
              <img class="mg-companion-avatar" src="${companion.uiIcon}" alt="${companion.name}">
              <div class="mg-companion-fx" id="mg-comp-fx"></div>
            </div>
            <div class="mg-companion-bubble" id="mg-comp-msg">
              ${companion.emoji} <strong>${companion.name}：</strong>いっしょに がんばろうね！✨
            </div>
          </div>
          <div class="mg-combo-badge tier-1" id="mg-combo-badge" aria-live="polite"></div>
        </div>
        <div class="play-stage" id="mg-stage"></div>
        <div class="mg-ready-overlay" id="mg-ready-overlay" aria-hidden="true">
          <div class="mg-ready-pill" id="mg-ready-pill">✨ よーい…</div>
        </div>
      </div>
    `;
      const muteBtn = this.root.querySelector("#btn-mg-mute");
      muteBtn?.addEventListener("click", () => {
        audio.unlock();
        const next = !this.saveManager.getData().muted;
        audio.setMuted(next);
        this.saveManager.setMuted(next);
        muteBtn.textContent = next ? "🔇 ミュート" : "🔊 音あり";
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
        "やったー！だいせいかい！✨",
        "すごいね！きらきらしてるよ🌟",
        "そのちょうし！とってもじょうず💖",
        "バッチリ！いっしょにうれしいな♪"
      ];
      const superLines = [
        "れんぞくせいかい！てんさいみたい🔥",
        "キラッキラのコンボだね！！🌟✨",
        "とまらないね！すごいすごい💖"
      ];
      const encourageLines = [
        "だいじょうぶ！ヒントを見て もういっかい♪",
        "おしい！ゆっくり見ればきっとわかるよ💡",
        "どんまい！つぎはきっとできるよ✨"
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
          compMsg.innerHTML = `${companion.emoji} <strong>${companion.name}：</strong>${line}`;
          spawnCompanionFx(ev.combo >= 3 ? ["💖", "🌟", "✨"] : ["💖", "✨"]);
          if (ev.combo >= 2) {
            const tier = ev.combo >= 5 ? "tier-3" : ev.combo >= 3 ? "tier-2" : "tier-1";
            const icon = ev.combo >= 5 ? "🔥" : ev.combo >= 3 ? "🌟" : "✨";
            comboBadge.className = `mg-combo-badge is-visible ${tier} mg-combo-pop`;
            comboBadge.textContent = `${icon} ${ev.combo}コンボ！`;
            void comboBadge.offsetWidth;
            window.setTimeout(() => comboBadge.classList.remove("mg-combo-pop"), 380);
          }
        } else {
          compWrap.classList.remove("mg-companion-jump", "mg-companion-encourage");
          void compWrap.offsetWidth;
          compWrap.classList.add("mg-companion-encourage");
          const hint = encourageLines[Math.floor(Math.random() * encourageLines.length)];
          compMsg.className = "mg-companion-bubble is-hint";
          compMsg.innerHTML = `${companion.emoji} <strong>${companion.name}：</strong>${hint}`;
          spawnCompanionFx(["💡"]);
          comboBadge.className = "mg-combo-badge tier-1";
          comboBadge.textContent = "";
        }
      });
      const detachSquish = attachStageJuice(stage);
      audio.playReadyGo("ready");
      const readyT1 = window.setTimeout(() => {
        readyPill.textContent = "🚀 スタート！";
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
            this.lastResult = this.saveManager.recordGameResult(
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
      const icons = ["✨", "⭐", "🌟", "🎉", "💫", "🎊"];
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
      const guide = getNavicharById(save.selectedNavicharId);
      const encMsg = guide.encouragements[Math.floor(Math.random() * guide.encouragements.length)];
      const navian = res.encounteredNavianId ? getNavianById(res.encounteredNavianId) : null;
      const starCount = res.accuracy >= 0.85 ? 3 : res.accuracy >= 0.55 ? 2 : 1;
      const starsHtml = Array.from(
        { length: starCount },
        (_, idx) => `<span class="result-star" style="animation-delay:${(idx * 0.14).toFixed(2)}s;">⭐</span>`
      ).join("");
      this.root.innerHTML = `
      <div class="play-screen play-screen-result" data-land="${game.landId}">
        <div class="play-topbar">
          <div class="play-title-wrap">
            <span class="play-land-tag" style="background:${land.color};">${land.name}</span>
            <span class="play-title">🎮 ${game.name}</span>
            <span class="pill play-meta-pill">${res.practice ? "🌱 れんしゅう" : `Lv.${res.level}`}</span>
          </div>
          <div class="play-status">🎊 クリアおめでとう！ 🎉</div>
          <div class="play-header-actions">
            <button type="button" class="btn btn-gold btn-sm" id="btn-res-top-park">🗺️ パークへもどる</button>
          </div>
        </div>
        <div class="play-stage result-stage">
          ${this.renderCelebrationLayer()}
          <div class="panel result-hero-card result-panel-pop">
            <div class="result-hero-head">
              <div class="result-stars-wrap">${starsHtml}</div>
              <div style="display:flex;gap:8px;flex-wrap:wrap;justify-content:center;align-items:center;">
                ${res.isNewBest ? `<span class="title-badge" style="margin:4px 0 0;">👑 自己ベスト更新！</span>` : ""}
                ${this.lastMaxCombo >= 2 ? `<span class="result-combo-badge">🔥 さいこう ${this.lastMaxCombo}コンボ！</span>` : ""}
              </div>
              <div class="result-score-line">
                ${game.name}（${res.practice ? "れんしゅう" : `Lv.${res.level}`}） — <strong><span id="res-score-val">${res.score}</span> / ${res.maxScore} 点</strong>
              </div>
            </div>

            <div class="result-rewards-row">
              <div class="pill result-reward-pill" id="res-pill-pts">⭐ パークP <span class="pill-val" id="res-pts-val">+${res.pointsEarned}</span></div>
              <div class="pill result-reward-pill" id="res-pill-mat">${mat.icon} ${mat.name} <span class="pill-val" id="res-mat-val">+${res.materialEarned}</span></div>
              ${res.acornsEarned > 0 ? `<div class="pill result-reward-pill" id="res-pill-acorn">🪙 ナビコイン <span class="pill-val" id="res-acorn-val">+${res.acornsEarned}</span></div>` : ""}
            </div>

            ${navian ? `
                  <div class="result-navian-card is-clickable" id="res-navian-card" title="タップするとナビアンがお祝いしてくれるよ！">
                    <div class="result-navian-avatar">
                      <img src="${navian.uiIcon}" alt="${navian.name}" class="result-navian-bounce">
                      <span class="result-navian-emoji">${navian.emoji}</span>
                      <span class="result-navian-sparkle">✨💖</span>
                    </div>
                    <div>
                      <div style="font-size:12px;font-weight:800;color:#2a8551;">
                        ${res.isNewNavian ? "✨ あたらしいナビアンに出会ったよ！（図鑑に登録！）" : "🐾 ナビアンがいっしょにお祝いしてるよ！（タップでよろこぶ♪）"}
                      </div>
                      <div style="font-size:18px;font-weight:800;">${navian.emoji} ${navian.name}（${navian.title}）</div>
                      <div style="font-size:13px;color:#2a7549;font-weight:700;margin-top:2px;">「やったー！いっしょに遊べて とっても楽しかったよ！♪」</div>
                      <div style="font-size:12.5px;color:#5a4636;margin-top:2px;">${navian.description}</div>
                    </div>
                  </div>
                ` : ""}

            ${res.newBadges.length > 0 ? `<div style="background:#fff4cc;border:2px solid #f0be59;border-radius:14px;padding:8px 12px;font-size:13.5px;font-weight:800;margin-bottom:12px;">
                     🏅 新しいバッジ獲得：${res.newBadges.map((id) => BADGES.find((b) => b.id === id)?.name ?? id).join("・")}
                   </div>` : ""}

            <div class="result-guide-line">
              <img src="${guide.uiIcon}" alt="${guide.name}" style="width:42px;height:42px;object-fit:contain;">
              <span><strong>${guide.name}：</strong>「${encMsg}」</span>
            </div>

            <div class="result-actions-row">
              <button type="button" class="btn btn-emerald" id="btn-res-retry">🔁 もういちど</button>
              <button type="button" class="btn btn-sky" id="btn-res-diff">🎚️ 難易度をかえる</button>
              <button type="button" class="btn btn-gold" id="btn-res-park">🗺️ パークへもどる</button>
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
          spawnTapSparkle(cardEl, `💖 ${navian.name}！`, "ok");
        });
      }
      this.root.querySelector("#btn-res-retry")?.addEventListener("click", () => {
        audio.playPop();
        this.startMiniGame(res.gameId, res.level, res.practice);
      });
      this.root.querySelector("#btn-res-diff")?.addEventListener("click", () => {
        audio.playPop();
        this.openGameSelect(res.gameId);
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
        const costText = lv >= b.maxLevel ? "✨ さいだいレベル！" : `⭐ ${check.ptsCost}P${mat && check.matCost > 0 ? ` ＋ ${mat.icon}${mat.name}×${check.matCost}` : ""}`;
        return `
        <div class="item-card">
          <div class="item-card-top">
            <img class="item-card-img" src="${b.uiIcon}" alt="${b.name}">
            <div>
              <div style="font-size:11.5px;font-weight:800;color:${land.color};">${land.name}</div>
              <div style="font-size:15.5px;font-weight:800;">${b.name}</div>
              <div style="font-size:12px;color:#b8660b;font-weight:700;">
                ${lv > 0 ? `Lv.${lv} / ${b.maxLevel} ${"★".repeat(lv)}` : "まだ建っていません"}
              </div>
            </div>
          </div>
          <div style="font-size:12.5px;color:#6b5542;line-height:1.4;flex:1;">${b.description}</div>
          <div style="font-size:12.5px;font-weight:700;color:#473221;">${costText}</div>
          <button type="button" class="btn ${lv === 0 ? "btn-emerald" : "btn-gold"} btn-sm" data-build-id="${b.id}" ${check.ok ? "" : "disabled"}>
            ${lv >= b.maxLevel ? "かんせい！" : lv === 0 ? "🏗️ 建設する！" : `⬆️ Lv.${lv + 1} にする`}
          </button>
        </div>
      `;
      }).join("");
      this.root.innerHTML = `
      <div class="modal-backdrop">
        <div class="panel modal-panel">
          <div class="modal-header">
            <div>
              <h2>🏗️ パークの建設・発展</h2>
              <div style="font-size:12.5px;color:#7a5c44;">
                所持：⭐ ${save.points}P ｜ 施設をふやすとパークがもっとにぎやかになるよ！（ゲームは最初から全部あそべます）
              </div>
            </div>
            <button type="button" class="btn btn-cream btn-sm" id="btn-close-build">✕ とじる</button>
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
            this.showToast(`🎉 「${def?.name}」が Lv.${res.newLevel} になったよ！`);
          }
        });
      });
    }
    renderEncyclopediaModal(save) {
      let bodyHtml = "";
      if (this.encyclopediaTab === "navians") {
        bodyHtml = `
        <div style="font-size:13px;color:#7a5c44;margin-bottom:10px;">
          発見したナビアン：<strong>${this.saveManager.getDiscoveredCount()} / ${NAVIANS.length}</strong>（パークにいるナビアンをタップすると仲良くなれるよ！特徴データも確認できるよ♪）
        </div>
        <div class="card-grid">
          ${NAVIANS.map((n) => {
          const st = save.navians[n.id];
          const disc = st?.discovered;
          const land = getLand(n.landId);
          const badges = formatTraitBadges(n.traits);
          return `
              <div class="item-card">
                <div class="item-card-top">
                  ${renderNavianSvg(n.traits, { size: 64, silhouette: !disc, anim: disc ? "idle" : "none" })}
                  <div>
                    <div style="font-size:11.5px;font-weight:800;color:${land.color};">${land.name}</div>
                    <div style="font-size:16px;font-weight:800;">${disc ? `${n.emoji} ${n.name}` : "？？？"}</div>
                    <div style="font-size:12px;color:#b8660b;">${disc ? `♥ なかよし ${st.hearts} ｜ とくい：${n.traits.specialty}` : "このランドで遊んで探そう！"}</div>
                  </div>
                </div>
                <div style="font-size:12.5px;color:#5c4736;line-height:1.4;">
                  ${disc ? n.description : "まだ出会っていないふしぎなナビアンだよ。"}
                </div>
                ${disc ? `
                      <div class="encyc-traits-row">
                        ${badges.map((b) => `<span class="encyc-trait-tag">${b}</span>`).join("")}
                      </div>
                      <button type="button" class="btn btn-cream btn-sm" data-cry="${n.traits.soundType}" style="margin-top:6px;">
                        🔊 なきごえ：${SOUND_TYPE_LABELS[n.traits.soundType]}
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
                <div style="font-size:30px;">${got ? b.icon : "🔒"}</div>
                <div style="font-size:15.5px;font-weight:800;">${b.name}</div>
                <div style="font-size:12.5px;color:#6b5542;">${got ? b.description : `💡 ヒント：${b.hint}`}</div>
                ${got ? `<div style="font-size:11.5px;color:#2a8551;font-weight:700;">🗓️ 獲得日：${dt || "これまでにあつめたよ"}</div>` : ""}
              </div>
            `;
        }).join("")}
        </div>
      `;
      } else {
        bodyHtml = `
        <div style="background:#eef7f2;border:2px solid #b5dec6;border-radius:14px;padding:10px 14px;font-size:13px;margin-bottom:14px;line-height:1.5;">
          <strong>📘 あそびのふり返り（おとなの方向け・全${GAMES.length}種類）</strong><br>
          これまでに取り組んだ回数やベスト記録を確認できます。得意・不得意を判定するものではなく、「楽しく挑戦した足あと」としてご覧ください。
        </div>
        <div class="card-grid">
          ${GAMES.map((g) => {
          const rec = save.records[g.id];
          const land = getLand(g.landId);
          return `
              <div class="item-card">
                <div style="font-size:11.5px;font-weight:800;color:${land.color};">${land.name} ｜ ${g.domain}</div>
                <div style="font-size:15.5px;font-weight:800;">${g.selectionNo ? `<span class="sel-badge">No.${g.selectionNo}</span>` : ""}🎮 ${g.name}</div>
                <div style="font-size:13px;color:#5c4736;">
                  挑戦回数：<strong>${rec?.playCount ?? 0}</strong> 回<br>
                  ベスト記録：<strong>${rec?.bestScore ?? 0}</strong> 点（Lv.${rec?.bestLevel ?? "-"}）<br>
                  さいごに遊んだ日：${rec?.lastPlayedDate || "まだ"}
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
            <h2>📖 図鑑・あそびの記録</h2>
            <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
              <button type="button" class="btn btn-coral btn-sm" id="btn-encyc-to-mg">📚 ミニゲーム図鑑</button>
              <button type="button" class="btn btn-cream btn-sm" id="btn-close-encyc">✕ とじる</button>
            </div>
          </div>
          <div class="modal-body">
            <div class="tabs-bar">
              <button type="button" class="tab-btn${this.encyclopediaTab === "navians" ? " active" : ""}" data-tab="navians">🐾 ナビアン図鑑</button>
              <button type="button" class="tab-btn${this.encyclopediaTab === "badges" ? " active" : ""}" data-tab="badges">🏅 バッジ図鑑 (${save.badges.length}/${BADGES.length})</button>
              <button type="button" class="tab-btn${this.encyclopediaTab === "records" ? " active" : ""}" data-tab="records">📊 あそびの記録</button>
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
            isFest ? `✨ ${def.emoji} ${def.name}がフェスティバルでお祝いしてるよ！（なかよし ♥${hearts}）` : `💖 ${def.name}がよろこんでいるよ！（なかよし ♥${hearts}）`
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
