import Phaser from 'phaser';
import { audio } from '../audio';
import { BUILDINGS } from '../data/buildings';
import { LANDS } from '../data/lands';
import { getDisplayForm, getNavianById, NAVIANS } from '../data/monsters';
import { LandId, ParkTime, SaveData } from '../types';

export interface ParkSceneCallbacks {
  getSave: () => SaveData;
  onSelectLand: (landId: LandId) => void;
  onPetNavian: (navianId: string) => void;
  onOpenFestival?: () => void;
}

interface WanderingNavian {
  id: string;
  sprite: Phaser.GameObjects.Sprite;
  glow: Phaser.GameObjects.Image;
  homeX: number;
  homeY: number;
  targetX: number;
  targetY: number;
  waitTimer: number;
  bobPhase: number;
  baseScale: number;
  gatherIndex: number;
  celebratingUntil: number;
}

interface BuildingVisual {
  id: string;
  sprite: Phaser.GameObjects.Sprite;
  glow: Phaser.GameObjects.Image;
  starsText: Phaser.GameObjects.Text;
  baseGlowAlpha: number;
  baseGlowScale: number;
  pulsePhase: number;
}

interface SkyLantern {
  img: Phaser.GameObjects.Image;
  baseX: number;
  y: number;
  minY: number;
  maxY: number;
  speedY: number;
  swayAmp: number;
  swaySpeed: number;
  phase: number;
  baseScale: number;
  plazaFocused: boolean;
}

const WORLD_W = 2048;
const WORLD_H = 1024;
const FOUNTAIN_X = 1024;
const FOUNTAIN_Y = 488;

const FESTIVAL_NAVIAN_LINES: Record<string, string[]> = {
  'purun-little-magic-slime': ['ポワワン♪ ランタンあったかいね！', 'みんなといっしょで ぽかぽか〜！'],
  'happa-squirrel-leafy': ['ピピッ♪ ほしのおまつりだー！', 'キラキラで うれしくなっちゃう！'],
  'kinoko-apple-mushroom': ['ポコポコ♪ ほしのおまつりだー！', 'キラキラで かくれんぼわすれちゃう！'],
  'yukimaru-snow-puff': ['ポワワン♪ ゆきみたいにキラキラ〜！', 'わーい！みんなと輪になって踊ろう！'],
  'hinoko-ember-newt': ['ピピッ♪ 花火みたいにキラキラ〜！', 'ほのおも ゆらゆら踊ってるよ！'],
};

const DAY_NAVIAN_LINES: string[] = [
  'わーい！なでてくれてありがとう💖',
  'いっしょに遊ぼうね〜♪',
  'パークって たのしいね✨',
];

export class ParkScene extends Phaser.Scene {
  private cb!: ParkSceneCallbacks;
  private buildingVisuals = new Map<string, BuildingVisual>();
  private navians: WanderingNavian[] = [];
  private navianTextureLoading = new Set<string>();
  private timeOverlay!: Phaser.GameObjects.Rectangle;
  private fireflies: Array<{
    img: Phaser.GameObjects.Image;
    baseX: number;
    baseY: number;
    baseScale: number;
    phase: number;
    speed: number;
  }> = [];
  private starSparkles: Array<{
    img: Phaser.GameObjects.Image;
    baseScale: number;
    phase: number;
    speed: number;
  }> = [];
  private fountainSparkles: Array<{
    img: Phaser.GameObjects.Image;
    phase: number;
    speed: number;
    radiusX: number;
    height: number;
    baseScale: number;
  }> = [];
  private skyLanterns: SkyLantern[] = [];
  private plazaLamps: Array<{ img: Phaser.GameObjects.Image; phase: number; baseScale: number }> = [];
  private fountainHalo!: Phaser.GameObjects.Image;
  private fountainRing!: Phaser.GameObjects.Image;
  private landTags: Phaser.GameObjects.Container[] = [];
  private currentFocusLand: LandId | null = null;
  private festivalMode = false;
  private fireworkTimer = 1.4;
  private isDragging = false;
  private dragStartX = 0;
  private dragStartY = 0;
  private camStartX = 0;
  private camStartY = 0;
  private dragMoved = false;
  private pointerStartedOnCanvas = false;
  private overviewZoom = 0.72;
  private simTime = 0;
  private isCreated = false;
  private lastParkTime: ParkTime = 'day';

  constructor() {
    super('ParkScene');
  }

  public setCallbacks(cb: ParkSceneCallbacks): void {
    this.cb = cb;
  }

  public preload(): void {
    this.load.image('park-map', 'assets/backgrounds/park_map.png');
    this.load.spritesheet('buildings', 'assets/sprites/buildings_sheet_4x4.png', {
      frameWidth: 512,
      frameHeight: 512,
    });
  }

  public create(): void {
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

    // Full fantasy park map
    this.add.image(WORLD_W / 2, WORLD_H / 2, 'park-map').setOrigin(0.5, 0.5).setDepth(0);

    // Glowing starlight water-ripple ring beneath the Central Sparkling Fountain
    this.fountainRing = this.add
      .image(FOUNTAIN_X, FOUNTAIN_Y + 8, 'fountain-ring')
      .setScale(1.15, 0.68)
      .setTint(0xa8f4ff)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(3)
      .setAlpha(0);

    // Warm golden lamp halos encircling Central Plaza
    const lampOffsets = [
      { dx: -175, dy: -52 },
      { dx: 175, dy: -52 },
      { dx: -195, dy: 42 },
      { dx: 195, dy: 42 },
      { dx: -95, dy: 96 },
      { dx: 95, dy: 96 },
    ];
    lampOffsets.forEach((off, idx) => {
      const img = this.add
        .image(FOUNTAIN_X + off.dx, FOUNTAIN_Y + off.dy, 'soft-glow')
        .setScale(1.55)
        .setTint(idx % 2 === 0 ? 0xffd57a : 0xffb7d5)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setDepth(3.5)
        .setAlpha(0);
      this.plazaLamps.push({ img, phase: idx * 1.05, baseScale: 1.55 });
    });

    // Build all 9 building plots (hidden until synced with save)
    BUILDINGS.forEach((def, idx) => {
      const glow = this.add
        .image(def.mapX, def.mapY - 14, 'soft-glow')
        .setScale(1.8)
        .setTint(def.id === 'sparkling-fountain' ? 0x9ef4ff : 0xffe082)
        .setAlpha(0)
        .setBlendMode(Phaser.BlendModes.ADD)
        .setDepth(4);

      const sprite = this.add
        .sprite(def.mapX, def.mapY, 'buildings', def.sheetFrame)
        .setOrigin(0.5, 0.72)
        .setScale(def.scale)
        .setDepth(5)
        .setVisible(false)
        .setInteractive({ useHandCursor: true });

      sprite.on('pointerup', (ptr: Phaser.Input.Pointer) => {
        if (this.dragMoved || !this.pointerStartedOnCanvas || ptr.event?.target !== this.game.canvas) return;
        // A tap that lands on a walking Navian belongs to the Navian —
        // never let it fall through to the building underneath (that used
        // to pan the camera to the building's land, e.g. the plaza).
        if (this.pointerHitsNavian(ptr)) return;
        if (def.id === 'sparkling-fountain') {
          if (this.festivalMode) {
            this.launchFirework(FOUNTAIN_X + (Math.random() - 0.5) * 180, FOUNTAIN_Y - 110 - Math.random() * 65);
            audio.playFireworkChime();
            return;
          }
          const isNight = this.cb?.getSave().parkTime === 'night';
          if (isNight && this.cb?.onOpenFestival) {
            audio.playFestivalStart();
            this.cb.onOpenFestival();
            return;
          }
        }
        audio.playPop();
        this.cb?.onSelectLand(def.landId);
      });

      const starsText = this.add
        .text(def.mapX, def.mapY - 68, '', {
          fontFamily: 'VarelaRound, sans-serif',
          fontSize: '15px',
          color: '#ffe26a',
          stroke: '#4a321f',
          strokeThickness: 4,
        })
        .setOrigin(0.5)
        .setDepth(7)
        .setVisible(false);

      this.buildingVisuals.set(def.id, {
        id: def.id,
        sprite,
        glow,
        starsText,
        baseGlowAlpha: 0,
        baseGlowScale: 1.8,
        pulsePhase: idx * 0.85,
      });
    });

    // Central Sparkling Fountain ambient halo (behind fountain sprite so artwork stays crisp)
    this.fountainHalo = this.add
      .image(FOUNTAIN_X, FOUNTAIN_Y - 16, 'soft-glow')
      .setScale(2.2)
      .setTint(0x7ce6ff)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(4.2)
      .setAlpha(0);

    // Fountain rising water-light sparkles
    const fountainColors = [0xffffff, 0xa8f5ff, 0xffe994, 0xffc6ec];
    for (let i = 0; i < 20; i++) {
      const img = this.add
        .image(FOUNTAIN_X, FOUNTAIN_Y - 12, 'star-sparkle')
        .setScale(0.32)
        .setTint(fountainColors[i % fountainColors.length])
        .setBlendMode(Phaser.BlendModes.ADD)
        .setDepth(17)
        .setAlpha(0);
      this.fountainSparkles.push({
        img,
        phase: (i / 20) * Math.PI * 2,
        speed: 1.15 + (i % 4) * 0.25,
        radiusX: 28 + (i % 5) * 16,
        height: 62 + (i % 3) * 32,
        baseScale: 0.24 + (i % 3) * 0.1,
      });
    }

    // Create clickable storybook land signposts
    for (const land of LANDS) {
      const tag = this.createLandSignpost(land.id, land.name, land.color, land.mapX, land.mapY + 62);
      this.landTags.push(tag);
    }

    // Ambient twinkling fireflies / light orbs
    const fireflyTints = [0xfff2a6, 0xb8f2ff, 0xffc4e8, 0xd1bfff];
    for (let i = 0; i < 56; i++) {
      const fx = 100 + Math.random() * (WORLD_W - 200);
      const fy = 70 + Math.random() * (WORLD_H - 140);
      const baseScale = 0.2 + Math.random() * 0.28;
      const img = this.add
        .image(fx, fy, 'soft-glow')
        .setScale(baseScale)
        .setTint(fireflyTints[i % fireflyTints.length])
        .setBlendMode(Phaser.BlendModes.ADD)
        .setDepth(16)
        .setAlpha(0.28);
      this.fireflies.push({
        img,
        baseX: fx,
        baseY: fy,
        baseScale,
        phase: Math.random() * Math.PI * 2,
        speed: 0.85 + Math.random() * 1.45,
      });
    }

    // Crisp 4-point twinkling stars across the park for Sunset & Starlight Festival Night
    const starTints = [0xfff7c2, 0xbbeeff, 0xffd1f0, 0xffffff];
    for (let i = 0; i < 48; i++) {
      const sx = 90 + Math.random() * (WORLD_W - 180);
      const sy = 55 + Math.random() * (WORLD_H - 130);
      const baseScale = 0.24 + Math.random() * 0.36;
      const img = this.add
        .image(sx, sy, 'star-sparkle')
        .setScale(baseScale)
        .setTint(starTints[i % starTints.length])
        .setBlendMode(Phaser.BlendModes.ADD)
        .setDepth(17)
        .setAlpha(0);
      this.starSparkles.push({
        img,
        baseScale,
        phase: Math.random() * Math.PI * 2,
        speed: 1.6 + Math.random() * 2.2,
      });
    }

    // Floating warm sky lanterns rising gracefully in Night / Starlight Festival
    for (let i = 0; i < 24; i++) {
      const plazaFocused = i < 14;
      const baseX = plazaFocused
        ? FOUNTAIN_X + (Math.random() - 0.5) * 620
        : 160 + Math.random() * (WORLD_W - 320);
      const minY = plazaFocused ? 230 : 80;
      const maxY = plazaFocused ? 680 : WORLD_H - 100;
      const startY = minY + Math.random() * (maxY - minY);
      const baseScale = 0.42 + Math.random() * 0.36;
      const img = this.add
        .image(baseX, startY, 'sky-lantern')
        .setScale(baseScale)
        .setDepth(18)
        .setAlpha(0);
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
        plazaFocused,
      });
    }

    // Time-of-day atmospheric tint overlay (world space covering full map)
    this.timeOverlay = this.add
      .rectangle(WORLD_W / 2, WORLD_H / 2, WORLD_W + 400, WORLD_H + 400, 0x161b4f, 0)
      .setDepth(14);

    // Camera setup
    const cam = this.cameras.main;
    cam.setBounds(0, 0, WORLD_W, WORLD_H);
    this.updateOverviewZoom();
    cam.centerOn(WORLD_W / 2, WORLD_H / 2);
    cam.setZoom(this.overviewZoom);

    // Drag-to-pan in overview mode
    this.input.on('pointerdown', (ptr: Phaser.Input.Pointer) => {
      this.pointerStartedOnCanvas = ptr.event?.target === this.game.canvas;
      if (!this.pointerStartedOnCanvas || this.currentFocusLand !== null || this.festivalMode) return;
      this.isDragging = true;
      this.dragMoved = false;
      this.dragStartX = ptr.x;
      this.dragStartY = ptr.y;
      this.camStartX = cam.scrollX;
      this.camStartY = cam.scrollY;
    });

    this.input.on('pointermove', (ptr: Phaser.Input.Pointer) => {
      if (!this.isDragging || !ptr.isDown) return;
      const dx = ptr.x - this.dragStartX;
      const dy = ptr.y - this.dragStartY;
      if (Math.hypot(dx, dy) > 8) this.dragMoved = true;
      cam.scrollX = this.camStartX - dx / cam.zoom;
      cam.scrollY = this.camStartY - dy / cam.zoom;
    });

    this.input.on('pointerup', () => {
      this.isDragging = false;
      this.time.delayedCall(60, () => {
        this.dragMoved = false;
        this.pointerStartedOnCanvas = false;
      });
    });

    this.input.on('wheel', (_ptr: Phaser.Input.Pointer, _go: unknown, _dx: number, dy: number) => {
      if (this.currentFocusLand !== null || this.festivalMode) return;
      const nextZoom = Phaser.Math.Clamp(cam.zoom - dy * 0.0008, this.overviewZoom, 1.85);
      cam.setZoom(nextZoom);
    });

    this.scale.on('resize', this.handleResize, this);
    this.events.once('shutdown', () => {
      this.isCreated = false;
      this.scale.off('resize', this.handleResize, this);
    });

    // Sync initial state from save
    if (this.cb) {
      this.syncFromSave(this.cb.getSave());
    }
  }

  private ensureGlowTexture(): void {
    if (this.textures.exists('soft-glow')) return;
    const canvasTex = this.textures.createCanvas('soft-glow', 128, 128);
    if (!canvasTex) return;
    const ctx = canvasTex.getContext();
    const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.35, 'rgba(255,244,196,0.55)');
    grad.addColorStop(1, 'rgba(255,244,196,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
    canvasTex.refresh();
  }

  private ensureStarSparkleTexture(): void {
    if (this.textures.exists('star-sparkle')) return;
    const canvasTex = this.textures.createCanvas('star-sparkle', 64, 64);
    if (!canvasTex) return;
    const ctx = canvasTex.getContext();
    const grad = ctx.createRadialGradient(32, 32, 1, 32, 32, 28);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.35, 'rgba(255,250,210,0.45)');
    grad.addColorStop(1, 'rgba(255,250,210,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);

    // Crisp 4-point diamond star rays
    ctx.fillStyle = '#ffffff';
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

  private ensureSkyLanternTexture(): void {
    if (this.textures.exists('sky-lantern')) return;
    const canvasTex = this.textures.createCanvas('sky-lantern', 64, 64);
    if (!canvasTex) return;
    const ctx = canvasTex.getContext();

    // Soft warm outer glow
    const outer = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
    outer.addColorStop(0, 'rgba(255, 224, 130, 0.85)');
    outer.addColorStop(0.45, 'rgba(255, 168, 92, 0.35)');
    outer.addColorStop(1, 'rgba(255, 140, 72, 0)');
    ctx.fillStyle = outer;
    ctx.fillRect(0, 0, 64, 64);

    // Paper lantern rounded trapezoid body
    const bodyGrad = ctx.createLinearGradient(32, 14, 32, 48);
    bodyGrad.addColorStop(0, '#ffae66');
    bodyGrad.addColorStop(0.55, '#ffd778');
    bodyGrad.addColorStop(1, '#fff8cc');
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.moveTo(22, 18);
    ctx.quadraticCurveTo(32, 12, 42, 18);
    ctx.lineTo(39, 44);
    ctx.quadraticCurveTo(32, 47, 25, 44);
    ctx.closePath();
    ctx.fill();

    // Subtle warm rib & rim
    ctx.strokeStyle = 'rgba(214, 102, 44, 0.55)';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Inner bright flame core
    const flame = ctx.createRadialGradient(32, 40, 1, 32, 40, 8);
    flame.addColorStop(0, '#ffffff');
    flame.addColorStop(0.6, 'rgba(255, 240, 160, 0.85)');
    flame.addColorStop(1, 'rgba(255, 200, 90, 0)');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.arc(32, 40, 8, 0, Math.PI * 2);
    ctx.fill();

    canvasTex.refresh();
  }

  private ensureFountainRingTexture(): void {
    if (this.textures.exists('fountain-ring')) return;
    const canvasTex = this.textures.createCanvas('fountain-ring', 256, 256);
    if (!canvasTex) return;
    const ctx = canvasTex.getContext();

    // Luminous concentric magic water rings
    const grad = ctx.createRadialGradient(128, 128, 36, 128, 128, 124);
    grad.addColorStop(0, 'rgba(150, 240, 255, 0)');
    grad.addColorStop(0.55, 'rgba(160, 242, 255, 0.25)');
    grad.addColorStop(0.75, 'rgba(255, 240, 175, 0.45)');
    grad.addColorStop(0.88, 'rgba(255, 196, 236, 0.35)');
    grad.addColorStop(1, 'rgba(255, 196, 236, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);

    ctx.strokeStyle = 'rgba(255, 252, 224, 0.72)';
    ctx.lineWidth = 3;
    ctx.setLineDash([12, 10]);
    ctx.beginPath();
    ctx.arc(128, 128, 96, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(166, 242, 255, 0.65)';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 8]);
    ctx.beginPath();
    ctx.arc(128, 128, 72, 0, Math.PI * 2);
    ctx.stroke();

    canvasTex.refresh();
  }

  private createLandSignpost(
    landId: LandId,
    name: string,
    colorHex: string,
    x: number,
    y: number
  ): Phaser.GameObjects.Container {
    const colorNum = parseInt(colorHex.replace('#', ''), 16);
    const label = this.add
      .text(0, 0, name, {
        fontFamily: 'VarelaRound, "Hiragino Maru Gothic ProN", sans-serif',
        fontSize: '18px',
        fontStyle: 'bold',
        color: '#ffffff',
        stroke: '#473221',
        strokeThickness: 4,
      })
      .setOrigin(0.5);

    const padX = 18;
    const w = label.width + padX * 2;
    const h = 36;
    const bg = this.add.graphics();
    bg.fillStyle(0x473221, 0.25);
    bg.fillRoundedRect(-w / 2, -h / 2 + 4, w, h, 18);
    bg.fillStyle(colorNum, 0.96);
    bg.fillRoundedRect(-w / 2, -h / 2, w, h, 18);
    bg.lineStyle(3, 0xfffaf0, 1);
    bg.strokeRoundedRect(-w / 2, -h / 2, w, h, 18);

    const container = this.add.container(x, y, [bg, label]).setDepth(12);
    const hitZone = this.add
      .zone(x, y, w + 16, h + 16)
      .setDepth(13)
      .setInteractive({ useHandCursor: true });

    hitZone.on('pointerover', () => {
      if (this.festivalMode) return;
      this.tweens.add({ targets: container, scale: 1.08, duration: 120 });
    });
    hitZone.on('pointerout', () => {
      this.tweens.add({ targets: container, scale: 1.0, duration: 120 });
    });
    hitZone.on('pointerup', (ptr: Phaser.Input.Pointer) => {
      if (this.festivalMode) return;
      if (this.dragMoved || !this.pointerStartedOnCanvas || ptr.event?.target !== this.game.canvas) return;
      // Same guard as buildings: a tap on a walking Navian must not
      // trigger the land signpost behind/above it (camera would pan).
      if (this.pointerHitsNavian(ptr)) return;
      audio.playPop();
      this.cb?.onSelectLand(landId);
    });

    return container;
  }

  private updateOverviewZoom(): void {
    const w = this.scale.width || 1280;
    const h = this.scale.height || 720;
    const zoomX = w / WORLD_W;
    const zoomY = h / WORLD_H;
    this.overviewZoom = Math.max(zoomX, zoomY);
  }

  private computeFestivalZoom(): number {
    const w = this.scale.width || 1280;
    const h = this.scale.height || 720;
    // Frame roughly 640x430 world area around the glowing fountain so all dancing Navians & fireworks fit cleanly
    const fitW = w / 680;
    const fitH = h / 440;
    return Phaser.Math.Clamp(Math.min(fitW, fitH), Math.max(this.overviewZoom * 1.35, 1.1), 1.85);
  }

  private handleResize(): void {
    this.updateOverviewZoom();
    if (this.festivalMode) {
      this.cameras.main.setZoom(this.computeFestivalZoom());
      this.cameras.main.centerOn(FOUNTAIN_X, FOUNTAIN_Y - 6);
    } else if (this.currentFocusLand) {
      // A land is deliberately focused: keep the camera on it.
      const land = LANDS.find((l) => l.id === this.currentFocusLand);
      if (land) this.cameras.main.centerOn(land.mapX, land.mapY + 35);
    } else {
      // Overview: respect where the player has panned/zoomed. A resize
      // (tablet browser chrome showing/hiding around a tap, rotation,
      // split view…) must not yank the view back to the plaza — that was
      // the "tap a Navian and the camera jumps to the center" bug.
      // Only clamp the current midpoint so the view stays in the world.
      const cam = this.cameras.main;
      const halfW = cam.width / cam.zoom / 2;
      const halfH = cam.height / cam.zoom / 2;
      let mx = cam.midPoint.x;
      let my = cam.midPoint.y;
      mx = halfW * 2 >= WORLD_W ? WORLD_W / 2 : Math.min(Math.max(mx, halfW), WORLD_W - halfW);
      my = halfH * 2 >= WORLD_H ? WORLD_H / 2 : Math.min(Math.max(my, halfH), WORLD_H - halfH);
      if (mx !== cam.midPoint.x || my !== cam.midPoint.y) {
        cam.centerOn(mx, my);
      }
    }
  }

  public setFestivalMode(active: boolean): void {
    this.festivalMode = active;
    if (!this.isCreated) return;
    const cam = this.cameras.main;
    if (!cam) return;

    // Hide land signposts during close-up festival so the fountain gathering looks clean & magical
    this.landTags.forEach((tag) => tag.setVisible(!active));

    if (active) {
      this.currentFocusLand = null;
      const targetZoom = this.computeFestivalZoom();
      cam.pan(FOUNTAIN_X, FOUNTAIN_Y - 6, 560, 'Sine.easeInOut', true);
      cam.zoomTo(targetZoom, 560, 'Sine.easeInOut', true);

      // Snap/hasten Navians closer to the fountain plaza if they were far away so the party starts right away!
      const total = this.navians.length;
      this.navians.forEach((n, idx) => {
        const pos = this.getGatheringPosition(idx, total, this.simTime);
        if (Math.hypot(n.sprite.x - pos.x, n.sprite.y - pos.y) > 220) {
          n.sprite.setPosition(
            Phaser.Math.Linear(n.sprite.x, pos.x, 0.72),
            Phaser.Math.Linear(n.sprite.y, pos.y, 0.72)
          );
        }
      });

      // Celebratory welcome fireworks!
      this.launchFirework(FOUNTAIN_X - 140, FOUNTAIN_Y - 125);
      this.time.delayedCall(260, () => {
        if (this.isCreated && this.festivalMode) {
          this.launchFirework(FOUNTAIN_X + 145, FOUNTAIN_Y - 135);
        }
      });
    } else if (this.currentFocusLand === null) {
      this.updateOverviewZoom();
      cam.pan(WORLD_W / 2, WORLD_H / 2, 520, 'Sine.easeInOut', true);
      cam.zoomTo(this.overviewZoom, 520, 'Sine.easeInOut', true);
    }
  }

  public getGatheredNavianIds(): string[] {
    return this.navians.map((n) => n.id);
  }

  public syncFromSave(save: SaveData): void {
    if (!this.isCreated) return;

    // Update buildings visibility & level stars
    for (const def of BUILDINGS) {
      const vis = this.buildingVisuals.get(def.id);
      if (!vis) continue;
      const lv = save.buildings[def.id] ?? 0;
      vis.sprite.setVisible(lv > 0);
      vis.starsText.setVisible(lv > 0);
      if (lv > 0) {
        vis.starsText.setText('★'.repeat(lv));
      }
    }

    // Spawn/refresh living Navians in the park
    this.syncNavians(save);

    // Apply Park Time lighting
    this.applyParkTime(save.parkTime, save);
  }

  private syncNavians(save: SaveData): void {
    // Show 5 friendly resident Navians + discovered friends (capped so the park stays calm)
    const RESIDENTS = [
      'purun-little-magic-slime',
      'happa-squirrel-leafy',
      'kinoko-apple-mushroom',
      'yukimaru-snow-puff',
      'hinoko-ember-newt',
    ];
    // One walker per INDIVIDUAL (base forms + bosses). An evolved individual
    // walks in its current evolved form — evolution never adds a second
    // walker for the same individual.
    const activeIndividualIds = new Set<string>(RESIDENTS);
    const discovered = NAVIANS.filter(
      (n) =>
        (n.stage === 'base' || n.stage === 'boss') &&
        save.navians[n.id]?.discovered &&
        !activeIndividualIds.has(n.id)
    );
    discovered.sort((a, b) => (save.navians[b.id]?.hearts ?? 0) - (save.navians[a.id]?.hearts ?? 0));
    for (const n of discovered) {
      if (activeIndividualIds.size >= 16) break;
      activeIndividualIds.add(n.id);
    }

    const displayDefs: NavianDef[] = [];
    for (const def of NAVIANS) {
      if (!activeIndividualIds.has(def.id)) continue;
      displayDefs.push(getDisplayForm(def, save.navians[def.id]?.formStage));
    }
    const displayIds = new Set(displayDefs.map((d) => d.id));

    // Remove walkers that are no longer the current form of their individual
    // (e.g. the base-form sprite after that individual evolved).
    for (let i = this.navians.length - 1; i >= 0; i--) {
      const wn = this.navians[i];
      if (displayIds.has(wn.id)) continue;
      wn.sprite.destroy();
      wn.glow?.destroy();
      this.navians.splice(i, 1);
    }

    for (const def of displayDefs) {
      if (this.navians.some((n) => n.id === def.id)) continue;
      this.ensureNavianTexture(def, () => this.spawnNavianSprite(def));
    }

    // Keep gatherIndex contiguous
    this.navians.forEach((n, idx) => {
      n.gatherIndex = idx;
    });
  }

  private ensureNavianTexture(def: NavianDef, onReady: () => void): void {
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
        },
      });
      return;
    }
    this.navianTextureLoading.add(key);
    const img = new Image();
    img.crossOrigin = 'anonymous';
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

  private spawnNavianSprite(def: NavianDef): void {
    if (!this.isCreated) return;
    if (this.navians.some((n) => n.id === def.id)) return;
    const key = `navian-img-${def.id}`;
    if (!this.textures.exists(key)) return;
    const land = LANDS.find((l) => l.id === def.landId) ?? LANDS[0];
    const nearPlaza = def.id === 'purun-little-magic-slime' || def.id === 'happa-squirrel-leafy';
    const homeX = nearPlaza ? 945 + (Math.random() - 0.5) * 180 : land.mapX + (Math.random() - 0.5) * 140;
    const homeY = nearPlaza ? 520 + (Math.random() - 0.5) * 80 : land.mapY + (Math.random() - 0.5) * 80;

    const glow = this.add
      .image(homeX, homeY - 12, 'soft-glow')
      .setScale(0.75)
      .setTint(0xfff0a8)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(7.5)
      .setAlpha(0);

    const srcHeight = this.textures.get(key).getSourceImage().height || 512;
    const baseScale = 100 / srcHeight;
    const sprite = this.add
      .image(homeX, homeY, key)
      .setOrigin(0.5, 0.85)
      .setScale(baseScale)
      .setDepth(9)
      .setInteractive({ useHandCursor: true });
    sprite.setData('navianWalker', true);

    const wn: WanderingNavian = {
      id: def.id,
      sprite: sprite as unknown as Phaser.GameObjects.Sprite,
      glow,
      homeX,
      homeY,
      targetX: homeX,
      targetY: homeY,
      waitTimer: 0.5 + Math.random() * 2.5,
      bobPhase: Math.random() * Math.PI * 2,
      baseScale,
      gatherIndex: this.navians.length,
      celebratingUntil: 0,
    };

    sprite.on('pointerup', (ptr: Phaser.Input.Pointer, _lx: number, _ly: number, event: Phaser.Types.Input.EventData) => {
      if (this.dragMoved || !this.pointerStartedOnCanvas || ptr.event?.target !== this.game.canvas) return;
      // The tap is for this Navian only: stop it reaching buildings or
      // signposts underneath, whose handlers pan the camera.
      event?.stopPropagation();
      this.triggerNavianReaction(wn);
    });

    this.navians.push(wn);
    this.navians.forEach((n, idx) => {
      n.gatherIndex = idx;
    });
  }

  /** Read-only camera state (used by the window.game automation handle). */
  public getCameraState(): { midX: number; midY: number; zoom: number; focusLand: LandId | null; festivalMode: boolean } {
    const cam = this.cameras.main;
    return {
      midX: Math.round(cam.midPoint.x),
      midY: Math.round(cam.midPoint.y),
      zoom: Math.round(cam.zoom * 1000) / 1000,
      focusLand: this.currentFocusLand,
      festivalMode: this.festivalMode,
    };
  }

  /** Screen positions of the walking Navians (automation handle). */
  public getWalkerScreenPositions(): Array<{ id: string; sx: number; sy: number }> {
    const cam = this.cameras.main;
    const rect = this.game.canvas.getBoundingClientRect();
    return this.navians
      .filter((n) => n.sprite.visible)
      .map((n) => ({
        id: n.id,
        sx: Math.round(rect.left + (n.sprite.x - cam.worldView.x) * cam.zoom),
        sy: Math.round(rect.top + (n.sprite.y - cam.worldView.y) * cam.zoom),
      }));
  }

  public celebrateNavianById(navianId: string): void {
    const target = this.navians.find((n) => n.id === navianId);
    if (target) {
      this.triggerNavianReaction(target);
    }
  }

  /**
   * True when the pointer is over a walking Navian sprite. Building and
   * signpost tap handlers use this so a tap meant for a Navian never
   * falls through to them (their handlers select a land and pan the
   * camera — the "tap a Navian and the view jumps back" bug).
   */
  private pointerHitsNavian(ptr: Phaser.Input.Pointer): boolean {
    const hits = this.input.hitTestPointer(ptr) as unknown as Array<{
      getData?: (key: string) => unknown;
    }>;
    return hits.some((h) => h.getData?.('navianWalker') === true);
  }

  private triggerNavianReaction(wn: WanderingNavian): void {
    const def = getNavianById(wn.id);
    const isNight = this.cb?.getSave().parkTime === 'night' || this.festivalMode;

    if (def) {
      audio.playNavianCry(def.traits.soundType);
    } else {
      audio.playChirp();
    }

    this.cb?.onPetNavian(wn.id);
    wn.celebratingUntil = this.simTime + 0.9;

    // Joyful celebratory bounce & wiggle
    this.tweens.killTweensOf(wn.sprite);
    this.tweens.add({
      targets: wn.sprite,
      y: wn.sprite.y - (isNight ? 28 : 22),
      scaleX: wn.baseScale * 1.24,
      scaleY: wn.baseScale * 1.24,
      angle: { from: -8, to: 8 },
      duration: 170,
      yoyo: true,
      ease: 'Quad.easeOut',
      onComplete: () => {
        wn.sprite.setAngle(0);
      },
    });

    // Cute celebration speech bubble!
    const lines = isNight
      ? FESTIVAL_NAVIAN_LINES[wn.id] ?? ['キラキラだね〜✨']
      : DAY_NAVIAN_LINES;
    const msg = lines[Math.floor(Math.random() * lines.length)];
    this.showNavianSpeechBubble(wn.sprite.x, wn.sprite.y - 66, `${def?.emoji ?? '✨'} ${msg}`, isNight);

    // Burst of hearts, stars & musical notes!
    const emojis = isNight ? ['💖', '✨', '⭐', '🎵', '🌟'] : ['💖', '✨', '🎵'];
    const burstCount = isNight ? 6 : 3;
    for (let i = 0; i < burstCount; i++) {
      const angle = -Math.PI * 0.85 + (Math.PI * 0.7 * i) / Math.max(1, burstCount - 1);
      const dist = isNight ? 52 + (i % 2) * 20 : 38;
      const emoji = this.add
        .text(wn.sprite.x, wn.sprite.y - 40, emojis[i % emojis.length], { fontSize: isNight ? '22px' : '20px' })
        .setOrigin(0.5)
        .setDepth(26);
      this.tweens.add({
        targets: emoji,
        x: wn.sprite.x + Math.cos(angle) * dist,
        y: wn.sprite.y - 40 + Math.sin(angle) * dist - 18,
        scale: 1.2,
        alpha: 0,
        duration: 850,
        ease: 'Quad.easeOut',
        onComplete: () => emoji.destroy(),
      });
    }

    // Extra twinkling starlight ring in night/festival mode
    if (isNight) {
      const tints = [0xfff2a6, 0x9cf0ff, 0xffbae8];
      for (let i = 0; i < 6; i++) {
        const a = (Math.PI * 2 * i) / 6;
        const sp = this.add
          .image(wn.sprite.x, wn.sprite.y - 24, 'star-sparkle')
          .setScale(0.32)
          .setTint(tints[i % tints.length])
          .setBlendMode(Phaser.BlendModes.ADD)
          .setDepth(25);
        this.tweens.add({
          targets: sp,
          x: wn.sprite.x + Math.cos(a) * 56,
          y: wn.sprite.y - 24 + Math.sin(a) * 40,
          alpha: 0,
          scale: 0.65,
          angle: 140,
          duration: 720,
          ease: 'Cubic.easeOut',
          onComplete: () => sp.destroy(),
        });
      }
    }
  }

  private showNavianSpeechBubble(x: number, y: number, text: string, isNight: boolean): void {
    const label = this.add
      .text(0, 0, text, {
        fontFamily: 'VarelaRound, "Hiragino Maru Gothic ProN", sans-serif',
        fontSize: '14px',
        fontStyle: 'bold',
        color: isNight ? '#3a2252' : '#473221',
      })
      .setOrigin(0.5);

    const padX = 12;
    const padY = 6;
    const w = label.width + padX * 2;
    const h = label.height + padY * 2;

    const bg = this.add.graphics();
    bg.fillStyle(isNight ? 0xfff8e6 : 0xfffdf5, 0.96);
    bg.fillRoundedRect(-w / 2, -h / 2, w, h, 14);
    bg.lineStyle(2.5, isNight ? 0xf6c453 : 0xd9b88c, 1);
    bg.strokeRoundedRect(-w / 2, -h / 2, w, h, 14);
    // Little pointer triangle
    bg.fillStyle(isNight ? 0xfff8e6 : 0xfffdf5, 0.96);
    bg.fillTriangle(-6, h / 2 - 1, 6, h / 2 - 1, 0, h / 2 + 7);

    const bubble = this.add.container(x, y, [bg, label]).setDepth(28).setScale(0.6).setAlpha(0);
    this.tweens.add({
      targets: bubble,
      scale: 1,
      alpha: 1,
      y: y - 10,
      duration: 200,
      ease: 'Back.easeOut',
      onComplete: () => {
        this.tweens.add({
          targets: bubble,
          y: y - 28,
          alpha: 0,
          delay: 1350,
          duration: 380,
          ease: 'Quad.easeIn',
          onComplete: () => bubble.destroy(),
        });
      },
    });
  }

  public launchFirework(targetX?: number, targetY?: number): void {
    if (!this.isCreated) return;
    const fx = targetX ?? FOUNTAIN_X + (Math.random() - 0.5) * 440;
    const fy = targetY ?? FOUNTAIN_Y - 105 - Math.random() * 115;

    const palettes = [
      [0xfff394, 0xffb3d9, 0xffffff],
      [0x9cf0ff, 0xd8b8ff, 0xffffff],
      [0xffcc70, 0xff8ab8, 0x9cf5d0],
      [0xb5e8ff, 0xffe680, 0xffa8e4],
    ];
    const palette = palettes[Math.floor(Math.random() * palettes.length)];

    // Rising comet tail
    const startY = fy + 95;
    const comet = this.add
      .image(fx, startY, 'soft-glow')
      .setScale(0.32)
      .setTint(palette[0])
      .setBlendMode(Phaser.BlendModes.ADD)
      .setDepth(22);

    this.tweens.add({
      targets: comet,
      y: fy,
      scale: 0.52,
      duration: 340,
      ease: 'Quad.easeOut',
      onComplete: () => {
        comet.destroy();
        if (!this.isCreated) return;

        // Soft flash core
        const flash = this.add
          .image(fx, fy, 'soft-glow')
          .setScale(0.6)
          .setTint(palette[0])
          .setBlendMode(Phaser.BlendModes.ADD)
          .setDepth(23)
          .setAlpha(0.95);
        this.tweens.add({
          targets: flash,
          scale: 2.1,
          alpha: 0,
          duration: 420,
          ease: 'Cubic.easeOut',
          onComplete: () => flash.destroy(),
        });

        // Blooming pastel starlight sparks
        const count = 16;
        for (let i = 0; i < count; i++) {
          const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.14;
          const dist = 56 + Math.random() * 44;
          const spark = this.add
            .image(fx, fy, i % 2 === 0 ? 'star-sparkle' : 'soft-glow')
            .setScale(i % 2 === 0 ? 0.36 : 0.24)
            .setTint(palette[i % palette.length])
            .setBlendMode(Phaser.BlendModes.ADD)
            .setDepth(24)
            .setAlpha(0.98);

          this.tweens.add({
            targets: spark,
            x: fx + Math.cos(angle) * dist,
            y: fy + Math.sin(angle) * dist + 24,
            scale: 0.08,
            angle: 160,
            alpha: 0,
            duration: 820 + Math.random() * 260,
            ease: 'Cubic.easeOut',
            onComplete: () => spark.destroy(),
          });
        }
      },
    });
  }

  public applyParkTime(time: ParkTime, save: SaveData): void {
    if (!this.timeOverlay) return;
    const enteringNight = time === 'night' && this.lastParkTime !== 'night';
    this.lastParkTime = time;

    if (time === 'day') {
      this.timeOverlay.setFillStyle(0x000000, 0);
    } else if (time === 'sunset') {
      this.timeOverlay.setFillStyle(0xff7e36, 0.22);
    } else {
      // Starlight Festival Night!
      this.timeOverlay.setFillStyle(0x13194d, 0.48);
    }

    for (const def of BUILDINGS) {
      const vis = this.buildingVisuals.get(def.id);
      if (!vis) continue;
      const lv = save.buildings[def.id] ?? 0;
      if (lv > 0 && time === 'night') {
        vis.baseGlowAlpha = def.id === 'sparkling-fountain' ? 0.56 : 0.72;
        vis.baseGlowScale = def.id === 'sparkling-fountain' ? 2.25 : 2.15;
      } else if (lv > 0 && time === 'sunset') {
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

  public triggerNightLightUpBurst(save: SaveData): void {
    if (!this.isCreated) return;
    const tints = [0xfff49c, 0x9cf0ff, 0xffbae8, 0xffffff];
    // Radiant fountain starlight wave
    for (let i = 0; i < 18; i++) {
      const angle = (Math.PI * 2 * i) / 18;
      const star = this.add
        .image(FOUNTAIN_X, FOUNTAIN_Y - 12, 'star-sparkle')
        .setScale(0.45)
        .setTint(tints[i % tints.length])
        .setBlendMode(Phaser.BlendModes.ADD)
        .setDepth(24);
      this.tweens.add({
        targets: star,
        x: FOUNTAIN_X + Math.cos(angle) * 175,
        y: FOUNTAIN_Y - 12 + Math.sin(angle) * 120,
        scale: 0.9,
        angle: 180,
        alpha: 0,
        duration: 950,
        ease: 'Cubic.easeOut',
        onComplete: () => star.destroy(),
      });
    }

    // Launch a welcome mini-firework
    this.launchFirework(FOUNTAIN_X, FOUNTAIN_Y - 140);

    // Sparkles bursting from every constructed building
    for (const def of BUILDINGS) {
      if ((save.buildings[def.id] ?? 0) <= 0) continue;
      for (let i = 0; i < 6; i++) {
        const angle = (Math.PI * 2 * i) / 6;
        const sp = this.add
          .image(def.mapX, def.mapY - 24, 'star-sparkle')
          .setScale(0.38)
          .setTint(tints[(i + def.sheetFrame) % tints.length])
          .setBlendMode(Phaser.BlendModes.ADD)
          .setDepth(23);
        this.tweens.add({
          targets: sp,
          x: def.mapX + Math.cos(angle) * 64,
          y: def.mapY - 24 + Math.sin(angle) * 48,
          alpha: 0,
          scale: 0.72,
          duration: 820,
          ease: 'Quad.easeOut',
          onComplete: () => sp.destroy(),
        });
      }
    }
  }

  public focusLand(landId: LandId | null): void {
    this.festivalMode = false;
    this.landTags.forEach((tag) => tag.setVisible(true));
    this.currentFocusLand = landId;
    const cam = this.cameras.main;
    if (!cam) return;

    if (landId === null) {
      this.updateOverviewZoom();
      cam.pan(WORLD_W / 2, WORLD_H / 2, 520, 'Sine.easeInOut', true);
      cam.zoomTo(this.overviewZoom, 520, 'Sine.easeInOut', true);
    } else {
      const land = LANDS.find((l) => l.id === landId);
      if (!land) return;
      const targetZoom = Math.max(this.overviewZoom * 1.45, Math.min(land.zoom, 1.85));
      cam.pan(land.mapX, land.mapY + 35, 520, 'Sine.easeInOut', true);
      cam.zoomTo(targetZoom, 520, 'Sine.easeInOut', true);
    }
  }

  public celebrateBuilding(buildingId: string): void {
    const vis = this.buildingVisuals.get(buildingId);
    if (!vis) return;
    vis.sprite.setVisible(true);
    const targetScale = BUILDINGS.find((b) => b.id === buildingId)?.scale ?? 0.25;
    vis.sprite.setScale(0.05);
    this.tweens.add({
      targets: vis.sprite,
      scale: targetScale,
      duration: 520,
      ease: 'Back.easeOut',
    });

    // Sparkle burst
    for (let i = 0; i < 12; i++) {
      const angle = (Math.PI * 2 * i) / 12;
      const star = this.add
        .text(vis.sprite.x, vis.sprite.y - 25, '✨', { fontSize: '20px' })
        .setOrigin(0.5)
        .setDepth(22);
      this.tweens.add({
        targets: star,
        x: vis.sprite.x + Math.cos(angle) * 78,
        y: vis.sprite.y - 25 + Math.sin(angle) * 60,
        alpha: 0,
        duration: 720,
        ease: 'Quad.easeOut',
        onComplete: () => star.destroy(),
      });
    }
  }

  private getGatheringPosition(index: number, total: number, timeSec: number): { x: number; y: number } {
    const innerMax = 7;
    const isOuter = index >= innerMax;
    const ringCount = isOuter ? Math.max(1, total - innerMax) : Math.min(total, innerMax);
    const ringIdx = isOuter ? index - innerMax : index;
    const dir = isOuter ? -1 : 1;
    const rx = isOuter ? 196 : 132;
    const ry = isOuter ? 106 : 74;
    const angle = (Math.PI * 2 * ringIdx) / ringCount + timeSec * 0.22 * dir;
    return {
      x: FOUNTAIN_X + Math.cos(angle) * rx,
      y: FOUNTAIN_Y + 18 + Math.sin(angle) * ry,
    };
  }

  public stepSimulation(dtSec: number): void {
    this.simTime += dtSec;
    const parkTime = this.cb?.getSave().parkTime ?? 'day';
    const isNight = parkTime === 'night' || this.festivalMode;
    const isSunset = parkTime === 'sunset' && !this.festivalMode;
    const totalNavians = this.navians.length;

    // Navian movement: gather & dance in a ring around the Glowing Fountain at Night, roam freely in Day/Sunset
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
          n.sprite.x += (dx / dist) * speed * dtSec;
          n.sprite.y += (dy / dist) * speed * dtSec;
          n.sprite.setFlipX(dx < -1);
        } else {
          n.sprite.x = spot.x;
          n.sprite.y = spot.y;
          // Face toward the fountain center gently
          n.sprite.setFlipX(n.sprite.x > FOUNTAIN_X);
        }

        // Playful festive hopping (ぴょんぴょん!) unless currently in a tap-celebration tween
        if (!isCelebrating) {
          const hop = Math.abs(Math.sin(n.bobPhase * 1.35));
          n.sprite.setScale(
            n.baseScale * (1 + (1 - hop) * 0.06),
            n.baseScale * (1 + hop * 0.11)
          );
          n.sprite.setOrigin(0.5, 0.85 + hop * 0.13);
        }

        // Warm starlight aura under each gathered Navian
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
          n.sprite.x += (dx / dist) * speed * dtSec;
          n.sprite.y += (dy / dist) * speed * dtSec;
          n.sprite.setFlipX(dx < -1);
          if (!isCelebrating) {
            const hop = Math.abs(Math.sin(n.bobPhase * 1.6)) * 6;
            n.sprite.setScale(n.baseScale, n.baseScale * (1 + hop * 0.01));
          }
        } else {
          n.waitTimer -= dtSec;
          if (!isCelebrating) {
            const idleBreath = Math.sin(n.bobPhase * 0.7) * 0.004;
            n.sprite.setScale(n.baseScale + idleBreath, n.baseScale - idleBreath);
          }
          if (n.waitTimer <= 0) {
            n.targetX = Phaser.Math.Clamp(n.homeX + (Math.random() - 0.5) * 160, 120, WORLD_W - 120);
            n.targetY = Phaser.Math.Clamp(n.homeY + (Math.random() - 0.5) * 95, 110, WORLD_H - 110);
            n.waitTimer = 1.6 + Math.random() * 2.8;
          }
        }
      }

      n.sprite.setDepth(8 + n.sprite.y / WORLD_H);
    }

    // Gentle pulsing lantern light on built structures during Sunset and Night
    this.buildingVisuals.forEach((vis) => {
      if (vis.baseGlowAlpha > 0) {
        const pulse = Math.sin(this.simTime * 2.4 + vis.pulsePhase);
        vis.glow.setAlpha(Phaser.Math.Clamp(vis.baseGlowAlpha + pulse * (isNight ? 0.16 : 0.08), 0, 1));
        vis.glow.setScale(vis.baseGlowScale * (1 + pulse * 0.08));
      }
    });

    // Warm plaza lamp halos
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

    // Rotating luminous starlight ring beneath the Central Fountain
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

    // Central fountain starlight halo & rising shimmer droplets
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

    // Floating warm sky lanterns rising into the starry sky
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
        const maxAlpha = isNight ? (this.festivalMode && l.plazaFocused ? 0.96 : 0.84) : 0.24;
        l.img.setPosition(l.baseX + Math.sin(l.phase) * l.swayAmp, l.y);
        l.img.setAlpha(Phaser.Math.Clamp(edgeFade * flicker * maxAlpha, 0, 1));
        l.img.setScale(l.baseScale * (0.94 + 0.08 * Math.sin(l.phase * 1.9)));
      } else {
        l.img.setAlpha(0);
      }
    }

    // Periodic celebratory mini-fireworks during Night / Starlight Festival
    if (isNight) {
      this.fireworkTimer -= dtSec;
      if (this.fireworkTimer <= 0) {
        this.launchFirework();
        this.fireworkTimer = this.festivalMode ? 2.1 + Math.random() * 1.4 : 4.2 + Math.random() * 2.2;
      }
    }

    // Glowing fireflies / starlight orbs
    for (const f of this.fireflies) {
      f.phase += dtSec * f.speed;
      f.img.x = f.baseX + Math.sin(f.phase) * 22;
      f.img.y = f.baseY + Math.cos(f.phase * 0.85) * 14;
      const baseAlpha = isNight ? 0.74 : isSunset ? 0.34 : 0.14;
      const amp = isNight ? 0.24 : 0.1;
      f.img.setAlpha(Phaser.Math.Clamp(baseAlpha + Math.sin(f.phase * 2.3) * amp, 0, 1));
      f.img.setScale(f.baseScale * (isNight ? 1.25 + Math.sin(f.phase * 1.9) * 0.25 : 0.9));
    }

    // Twinkling 4-point star sparkles
    for (const s of this.starSparkles) {
      s.phase += dtSec * s.speed;
      const twinkle = 0.5 + 0.5 * Math.sin(s.phase);
      const maxAlpha = isNight ? 0.95 : isSunset ? 0.36 : 0;
      s.img.setAlpha(twinkle * maxAlpha);
      s.img.setScale(s.baseScale * (0.55 + twinkle * 0.75));
      s.img.setAngle(Math.sin(s.phase * 0.4) * 25);
    }
  }

  public update(_time: number, delta: number): void {
    const dt = Math.min(delta, 50) / 1000;
    this.stepSimulation(dt);
  }
}
