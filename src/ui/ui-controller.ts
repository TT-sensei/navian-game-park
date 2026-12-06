import { audio } from '../audio';
import { BADGES } from '../data/badges';
import { BUILDINGS } from '../data/buildings';
import { getNavicharById, NAVICHARS } from '../data/characters';
import { GAMES, getGameById, getGamesByLand } from '../data/games';
import { getLand, LANDS } from '../data/lands';
import { getBossesByLand, getEncounterNaviansByLand, getNavianById, getNaviansByLand, NAVIANS, SOUND_TYPE_LABELS } from '../data/monsters';
import { startHikariNavian } from '../games/hikari-navian';
import { startKakureNavian } from '../games/kakure-navian';
import { attachStageJuice, MiniGameFactory, MiniGameInstance, spawnTapSparkle } from '../games/minigame-runner';
import { startNavianBlockBuild } from '../games/navian-block-build';
import { startNavianBunrui } from '../games/navian-bunrui';
import { startNavianChange } from '../games/navian-change';
import { startNavianDarkExplore } from '../games/navian-dark-explore';
import { startNavianForkDecision } from '../games/navian-fork-decision';
import { startNavianHashi } from '../games/navian-hashi';
import { startNavianHunter } from '../games/navian-hunter';
import { startNavianLineChase } from '../games/navian-line-chase';
import { startNavianMirror } from '../games/navian-mirror';
import { startNavianOtsukai } from '../games/navian-otsukai';
import { startNavianRescue } from '../games/navian-rescue';
import { startNavianRoomMemory } from '../games/navian-room-memory';
import { startNavianRuleChange } from '../games/navian-rule-change';
import { startNavianShuffleCarnival } from '../games/navian-shuffle-carnival';
import { startNavianStop } from '../games/navian-stop';
import { renderNavianSvg } from '../games/navian-svg';
import { startCircusRuleTarget } from '../games/circus-rule-target';
import { startColorShapeSwitch } from '../games/color-shape-switch';
import { startHideAndSeek } from '../games/hide-and-seek';
import { startIslandMirror } from '../games/island-mirror';
import { startNextPattern } from '../games/next-pattern';
import { startOddOneOut } from '../games/odd-one-out';
import { startOrderMemory } from '../games/order-memory';
import { startPathRotate } from '../games/path-rotate';
import { startRedBlueStop } from '../games/red-blue-stop';
import { startRhythmPon } from '../games/rhythm-pon';
import { startRhythmShells } from '../games/rhythm-shells';
import { startRunePairs } from '../games/rune-pairs';
import { startSortPuzzle } from '../games/sort-puzzle';
import { startSpinSilhouette } from '../games/spin-silhouette';
import { startSpotDifference } from '../games/spot-difference';
import { startTreasureHunter } from '../games/treasure-hunter';
import { startTreasureLocation } from '../games/treasure-location';
import { startSoundHighLow } from '../games/sound-high-low';
import { ParkScene } from '../scenes/ParkScene';
import { SaveManager } from '../systems/save-manager';
import { GameResult, LandId, NavianDef, NavianStage, ParkTime, ScreenId } from '../types';
import { MiniGameEncyclopediaState, renderMiniGameEncyclopediaModal } from './minigame-encyclopedia';

const GAME_FACTORIES: Record<string, MiniGameFactory> = {
  'navian-hunter': startNavianHunter,
  'kakure-navian': startKakureNavian,
  'navian-line-chase': startNavianLineChase,
  'navian-change': startNavianChange,
  'navian-dark-explore': startNavianDarkExplore,
  'hikari-navian': startHikariNavian,
  'navian-otsukai': startNavianOtsukai,
  'navian-room-memory': startNavianRoomMemory,
  'navian-bunrui': startNavianBunrui,
  'navian-hashi': startNavianHashi,
  'navian-fork-decision': startNavianForkDecision,
  'navian-rescue': startNavianRescue,
  'navian-mirror': startNavianMirror,
  'navian-block-build': startNavianBlockBuild,
  'navian-stop': startNavianStop,
  'navian-rule-change': startNavianRuleChange,
  'navian-shuffle-carnival': startNavianShuffleCarnival,
  'rhythm-shells': startRhythmShells,
  'rhythm-pon': startRhythmPon,
  'sound-high-low': startSoundHighLow,
  'hide-and-seek': startHideAndSeek,
  'spot-difference': startSpotDifference,
  'treasure-hunter': startTreasureHunter,
  'order-memory': startOrderMemory,
  'rune-pairs': startRunePairs,
  'treasure-location': startTreasureLocation,
  'next-pattern': startNextPattern,
  'odd-one-out': startOddOneOut,
  'sort-puzzle': startSortPuzzle,
  'island-mirror': startIslandMirror,
  'path-rotate': startPathRotate,
  'spin-silhouette': startSpinSilhouette,
  'circus-rule-target': startCircusRuleTarget,
  'color-shape-switch': startColorShapeSwitch,
  'red-blue-stop': startRedBlueStop,
};

export class UIController {
  private root: HTMLElement;
  private saveManager: SaveManager;
  private parkScene: ParkScene;
  private screen: ScreenId = 'title';
  private selectedLand: LandId | null = null;
  private selectedGameId: string | null = null;
  private selectedLevel = 1;
  private practiceMode = false;
  private showAdultNote = false;
  private lastResult: GameResult | null = null;
  private lastMaxCombo = 0;
  private activeMiniGame: MiniGameInstance | null = null;
  private cleanupJuiceFns: Array<() => void> = [];
  private encyclopediaTab: 'navians' | 'badges' | 'records' = 'navians';
  private mgEncycState: MiniGameEncyclopediaState = {
    tab: 'games',
    landFilter: 'all',
    badgeFilter: 'all',
    detailGameId: null,
  };
  private guideMsgIdx = 0;
  private bossChallengeId: string | null = null;
  private encycStageFilter: 'all' | NavianStage = 'all';
  private toastTimer: number | null = null;
  private onStateChange: () => void;

  constructor(
    root: HTMLElement,
    saveManager: SaveManager,
    parkScene: ParkScene,
    onStateChange: () => void
  ) {
    this.root = root;
    this.saveManager = saveManager;
    this.parkScene = parkScene;
    this.onStateChange = onStateChange;

    this.saveManager.onChange(() => {
      this.parkScene.syncFromSave(this.saveManager.getData());
      if (this.screen !== 'game-play') {
        this.render();
      }
      this.onStateChange();
    });
  }

  public getScreen(): ScreenId {
    return this.screen;
  }

  public getSelectedLand(): LandId | null {
    return this.selectedLand;
  }

  public showToast(msg: string): void {
    const prev = this.root.querySelector('.toast');
    if (prev) prev.remove();
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = msg;
    this.root.appendChild(el);
    if (this.toastTimer !== null) clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => {
      el.remove();
    }, 2600);
  }

  public openScreen(screen: ScreenId): void {
    this.cleanupMiniGame();
    this.bossChallengeId = null;
    this.screen = screen;
    if (screen === 'minigame-encyclopedia') {
      this.mgEncycState.detailGameId = null;
    }
    if (screen === 'park') {
      this.selectedLand = null;
      this.parkScene.setFestivalMode(false);
      this.parkScene.focusLand(null);
    } else if (screen !== 'festival') {
      this.parkScene.setFestivalMode(false);
    }
    this.syncFestivalAudio();
    this.render();
    this.onStateChange();
  }

  public openFestival(): void {
    this.cleanupMiniGame();
    audio.unlock();
    const save = this.saveManager.getData();
    if (save.parkTime !== 'night') {
      this.saveManager.setParkTime('night');
    }
    this.selectedLand = null;
    this.screen = 'festival';
    this.parkScene.setFestivalMode(true);
    this.syncFestivalAudio();
    audio.playFestivalStart();
    this.render();
    this.showToast('✨ スターライトフェスティバル開催！噴水まわりのナビアンをタップしてね♪');
    this.onStateChange();
  }

  public closeFestival(backToDay = false): void {
    this.parkScene.setFestivalMode(false);
    if (backToDay) {
      this.saveManager.setParkTime('day');
    }
    this.openScreen('park');
  }

  private syncFestivalAudio(): void {
    const save = this.saveManager.getData();
    const shouldPlayFestival =
      (save.parkTime === 'night' || this.screen === 'festival') &&
      this.screen !== 'game-play';
    audio.setFestivalMusic(shouldPlayFestival);
  }

  public openLand(landId: LandId): void {
    this.cleanupMiniGame();
    this.parkScene.setFestivalMode(false);
    if (landId === 'plaza') {
      this.selectedLand = 'plaza';
      this.screen = 'land';
      this.parkScene.focusLand('plaza');
      this.syncFestivalAudio();
      this.render();
      this.onStateChange();
      return;
    }
    this.selectedLand = landId;
    this.screen = 'land';
    this.parkScene.focusLand(landId);
    this.syncFestivalAudio();
    this.render();
    this.onStateChange();
  }

  public openGameSelect(gameId: string): void {
    this.cleanupMiniGame();
    this.bossChallengeId = null;
    this.selectedGameId = gameId;
    this.selectedLevel = 1;
    this.practiceMode = false;
    this.showAdultNote = false;
    this.screen = 'game-select';
    this.syncFestivalAudio();
    this.render();
    this.onStateChange();
  }

  /** The designated challenge for a boss: a game from its land, Lv.3-5 by rotation. */
  private bossChallengeFor(boss: NavianDef): { gameId: string; level: number } {
    const bosses = getBossesByLand(boss.landId);
    const idx = Math.max(0, bosses.findIndex((b) => b.id === boss.id));
    const games = getGamesByLand(boss.landId);
    const game = games[idx % games.length];
    return { gameId: game.id, level: 3 + (idx % 3) };
  }

  public openBossSelect(bossId: string): void {
    const boss = getNavianById(bossId);
    if (!boss) return;
    this.cleanupMiniGame();
    const ch = this.bossChallengeFor(boss);
    this.bossChallengeId = bossId;
    this.selectedGameId = ch.gameId;
    this.selectedLevel = ch.level;
    this.practiceMode = false;
    this.showAdultNote = false;
    this.screen = 'game-select';
    this.syncFestivalAudio();
    this.render();
    this.onStateChange();
  }

  public startMiniGame(gameId: string, level = this.selectedLevel, practice = this.practiceMode): void {
    this.cleanupMiniGame();
    this.selectedGameId = gameId;
    this.selectedLevel = level;
    this.practiceMode = practice;
    this.screen = 'game-play';
    this.syncFestivalAudio();
    this.render();
    this.onStateChange();
  }

  private cleanupMiniGame(): void {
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

  private syncParkVisibility(): void {
    const isGameFullscreen =
      this.screen === 'game-select' ||
      this.screen === 'game-play' ||
      this.screen === 'result';

    const phaserContainer = document.getElementById('phaser-container');
    if (phaserContainer) {
      phaserContainer.style.visibility = isGameFullscreen ? 'hidden' : 'visible';
      phaserContainer.style.pointerEvents = isGameFullscreen ? 'none' : 'auto';
      if (isGameFullscreen) {
        phaserContainer.setAttribute('aria-hidden', 'true');
      } else {
        phaserContainer.removeAttribute('aria-hidden');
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

  private getMaterialLabel(materialId?: string): { name: string; icon: string } {
    const land = LANDS.find((l) => l.materialId === materialId);
    return {
      name: land?.materialName ?? '素材',
      icon: land?.materialIcon ?? '✨',
    };
  }

  public render(): void {
    this.syncParkVisibility();
    const save = this.saveManager.getData();

    if (this.screen === 'title') {
      this.renderTitle();
      return;
    }
    if (this.screen === 'park') {
      this.renderParkHud(save);
      return;
    }
    if (this.screen === 'festival') {
      this.renderFestivalHud(save);
      return;
    }
    if (this.screen === 'land') {
      this.renderLandDetail(save);
      return;
    }
    if (this.screen === 'game-select') {
      this.renderGameSelect(save);
      return;
    }
    if (this.screen === 'game-play') {
      this.renderGamePlay();
      return;
    }
    if (this.screen === 'result') {
      this.renderResult(save);
      return;
    }
    if (this.screen === 'build') {
      this.renderBuildModal(save);
      return;
    }
    if (this.screen === 'encyclopedia') {
      this.renderEncyclopediaModal(save);
      return;
    }
    if (this.screen === 'minigame-encyclopedia') {
      renderMiniGameEncyclopediaModal(this.root, save, this.mgEncycState, {
        onClose: () => this.openScreen('park'),
        onOpenNavianEncyclopedia: () => {
          this.encyclopediaTab = 'navians';
          this.openScreen('encyclopedia');
        },
        onOpenGameSelect: (gid) => this.openGameSelect(gid),
        onQuickStartGame: (gid, lv) => this.startMiniGame(gid, lv, false),
        onChangeState: () => this.render(),
      });
      return;
    }
  }

  private renderTitle(): void {
    this.root.innerHTML = `
      <div class="title-overlay">
        <div class="title-card">
          <div class="title-badge">✨ ふしぎなファンタジー・テーマパーク ✨</div>
          <h1 class="title-logo">ナビアンゲームパーク</h1>
          <p class="title-sub">6つのランドを自由にめぐって、ナビアンと遊ぼう！</p>
          <div class="title-cast">
            <img src="${getNavianById('purun-little-magic-slime')?.uiIcon ?? ''}" alt="ぷるんスライム">
            <img src="assets/ui/guide_riku.webp" alt="リク">
            <img src="assets/ui/guide_nami.webp" alt="ナミ">
            <img src="${getNavianById('happa-squirrel-leafy')?.uiIcon ?? ''}" alt="はっぱリス">
          </div>
          <button type="button" class="btn btn-emerald btn-lg" id="btn-enter-park" data-start="true" aria-label="パークへ入る Start">
            🎡 パークへ入る！
          </button>
        </div>
      </div>
    `;
    this.root.querySelector('#btn-enter-park')?.addEventListener('click', () => {
      audio.unlock();
      audio.playFanfare();
      this.openScreen('park');
    });
  }

  private renderTopBarHtml(save: ReturnType<SaveManager['getData']>): string {
    const timeLabel: Record<ParkTime, string> = {
      day: '☀️ 昼',
      sunset: '🌇 夕方',
      night: '🌌 夜（フェス）',
    };
    const nightBtnCls = save.parkTime === 'night' ? ' night-active-btn' : '';
    const festivalQuickBtn =
      save.parkTime === 'night' && this.screen === 'park'
        ? `<button type="button" class="btn btn-festival btn-sm" id="btn-open-festival">✨ フェスティバルをひらく</button>`
        : '';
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
          <button type="button" class="btn btn-cream btn-sm" id="btn-mute">${save.muted ? '🔇 ミュート' : '🔊 音あり'}</button>
        </div>
      </div>
    `;
  }

  private bindTopBarEvents(): void {
    this.root.querySelector('#btn-open-festival')?.addEventListener('click', () => {
      this.openFestival();
    });

    this.root.querySelector('#btn-time')?.addEventListener('click', () => {
      audio.unlock();
      const save = this.saveManager.getData();
      const order: ParkTime[] = ['day', 'sunset', 'night'];
      const next = order[(order.indexOf(save.parkTime) + 1) % order.length];
      this.saveManager.setParkTime(next);
      this.syncFestivalAudio();
      if (next === 'night') {
        audio.playFestivalStart();
        this.showToast('🌌 星あかりの夜！噴水まわりでスターライトフェスティバル開催中✨');
      } else if (next === 'sunset') {
        audio.playPop();
        this.showToast('🌇 夕ぐれのパークもきれいだよ！もう1回タップで星あかりの夜に♪');
      } else {
        audio.playPop();
      }
    });

    this.root.querySelector('#btn-build')?.addEventListener('click', () => {
      audio.playPop();
      this.openScreen('build');
    });

    this.root.querySelector('#btn-minigame-encyc')?.addEventListener('click', () => {
      audio.playPop();
      this.openScreen('minigame-encyclopedia');
    });

    this.root.querySelector('#btn-encyc')?.addEventListener('click', () => {
      audio.playPop();
      this.openScreen('encyclopedia');
    });

    this.root.querySelector('#btn-mute')?.addEventListener('click', () => {
      audio.unlock();
      const next = !this.saveManager.getData().muted;
      audio.setMuted(next);
      this.saveManager.setMuted(next);
    });
  }

  private renderParkHud(save: ReturnType<SaveManager['getData']>): void {
    const guide = getNavicharById(save.selectedNavicharId);
    const msg =
      save.parkTime === 'night'
        ? '✨ 噴水まわりにナビアンたちが大集合してるよ！噴水をタップしてフェスティバルを楽しもう♪'
        : guide.greetings[this.guideMsgIdx % guide.greetings.length];
    const mp = save.missionProgress;
    const missionDone = mp.playsToday >= 2;
    const missionHtml = mp.claimed
      ? `🎉 今日のミッション達成ずみ！`
      : missionDone
        ? `<button type="button" class="btn btn-gold btn-sm" id="btn-claim-mission">🎁 ミッション報酬をもらう！(P+30 / 🪙+2)</button>`
        : `🎯 今日のミッション：ゲームを2回あそぶ（${mp.playsToday}/2）`;

    const landChips = LANDS.filter((l) => l.id !== 'plaza')
      .map(
        (l) =>
          `<button type="button" class="land-chip" data-land="${l.id}" style="background:${l.color};">${l.name}</button>`
      )
      .join('');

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

    this.root.querySelector('#btn-switch-guide')?.addEventListener('click', () => {
      audio.playPop();
      const idx = NAVICHARS.findIndex((c) => c.id === save.selectedNavicharId);
      const next = NAVICHARS[(idx + 1) % NAVICHARS.length];
      this.guideMsgIdx++;
      this.saveManager.setSelectedNavichar(next.id);
    });

    this.root.querySelector('#btn-claim-mission')?.addEventListener('click', () => {
      const res = this.saveManager.claimDailyMission();
      if (res.ok) {
        audio.playFanfare();
        this.showToast(`🎁 ミッション達成！ +${res.bonusPoints}P / 🪙+${res.bonusAcorns}`);
      }
    });

    this.root.querySelectorAll('.land-chip').forEach((el) => {
      el.addEventListener('click', () => {
        const lid = el.getAttribute('data-land') as LandId;
        audio.playPop();
        this.openLand(lid);
      });
    });
  }

  private renderFestivalHud(save: ReturnType<SaveManager['getData']>): void {
    const gatheredIds = this.parkScene.getGatheredNavianIds();
    const gatheredNavians = gatheredIds
      .map((id) => getNavianById(id))
      .filter((n): n is NonNullable<typeof n> => Boolean(n));

    const rosterHtml = gatheredNavians
      .map((n) => {
        const hearts = save.navians[n.id]?.hearts ?? 0;
        return `
          <button type="button" class="festival-navian-chip" data-fest-navian="${n.id}" title="${n.name}をタップしてお祝いしよう！">
            <img src="${n.uiIcon}" alt="${n.name}">
            <span>${n.name}</span>
            <span class="festival-chip-heart">♥${hearts}</span>
          </button>
        `;
      })
      .join('');

    this.root.innerHTML = `
      <div class="hud-top festival-top">
        <div class="hud-currencies">
          <div class="festival-title-pill">✨ スターライトフェスティバル ✨</div>
          <div class="pill festival-count-pill">🐾 ナビアン大集合 <span class="pill-val">${gatheredNavians.length}ぴき</span></div>
        </div>
        <div class="hud-actions">
          <button type="button" class="btn btn-festival btn-sm" id="btn-fest-firework">🎆 花火をあげる！</button>
          <button type="button" class="btn btn-cream btn-sm" id="btn-fest-mute">${save.muted ? '🔇 ミュート中' : '🎵 フェス音楽 ON'}</button>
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

    this.root.querySelector('#btn-fest-firework')?.addEventListener('click', () => {
      audio.unlock();
      audio.playFireworkChime();
      this.parkScene.launchFirework();
      window.setTimeout(() => {
        if (this.screen === 'festival') {
          this.parkScene.launchFirework();
        }
      }, 220);
    });

    this.root.querySelector('#btn-fest-mute')?.addEventListener('click', () => {
      audio.unlock();
      const next = !this.saveManager.getData().muted;
      audio.setMuted(next);
      this.saveManager.setMuted(next);
    });

    this.root.querySelector('#btn-fest-day')?.addEventListener('click', () => {
      audio.playPop();
      this.closeFestival(true);
    });

    this.root.querySelector('#btn-fest-back')?.addEventListener('click', () => {
      audio.playPop();
      this.closeFestival(false);
    });

    this.root.querySelectorAll('[data-fest-navian]').forEach((btn) => {
      btn.addEventListener('click', () => {
        audio.unlock();
        const nid = btn.getAttribute('data-fest-navian')!;
        this.parkScene.celebrateNavianById(nid);
      });
    });
  }

  private renderLandDetail(save: ReturnType<SaveManager['getData']>): void {
    const land = getLand(this.selectedLand ?? 'plaza');
    const games = getGamesByLand(land.id);
    const localNavians = getNaviansByLand(land.id).filter((n) => n.stage !== 'boss');
    const landBosses = getBossesByLand(land.id);
    const landBuildings = BUILDINGS.filter((b) => b.landId === land.id);
    const matCount = land.materialId ? save.materials[land.materialId] ?? 0 : 0;

    const gamesHtml =
      games.length > 0
        ? games
            .map((g) => {
              const rec = save.records[g.id];
              return `
                <div class="game-tile-card">
                  <div>
                    <div style="font-size:17px;font-weight:800;">🎮 ${g.name}</div>
                    <div style="font-size:13px;color:#7a5c44;margin-top:2px;">${g.description}</div>
                    <div style="font-size:12px;color:#a8621c;margin-top:4px;">
                      ${rec ? `あそんだ回数：${rec.playCount}回 ｜ ベスト：${rec.bestScore}点` : 'はじめてのチャレンジ！'}
                    </div>
                  </div>
                  <button type="button" class="btn btn-emerald" data-open-game="${g.id}">あそぶ！</button>
                </div>
              `;
            })
            .join('')
        : `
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

    const naviansHtml = localNavians
      .map((n) => {
        const disc = save.navians[n.id]?.discovered;
        return `
          <div class="mini-navian-chip">
            <img src="${n.uiIcon}" alt="${disc ? n.name : '？？？'}" class="${disc ? '' : 'silhouette'}">
            <div>
              <div>${disc ? `${n.emoji} ${n.name}` : '？？？'}</div>
              <div style="font-size:11px;color:#7a5c44;">${disc ? `♥ ${save.navians[n.id].hearts}` : 'まだ出会ってないよ'}</div>
            </div>
          </div>
        `;
      })
      .join('');

    const bossesHtml = landBosses
      .map((n) => {
        const disc = save.navians[n.id]?.discovered;
        return `
          <div class="mini-navian-chip boss-chip">
            <img src="${n.uiIcon}" alt="${disc ? n.name : '？？？'}" class="${disc ? '' : 'silhouette'}">
            <div>
              <div>${disc ? `👑 ${n.name}` : '👑 ？？？'}</div>
              <div style="font-size:11px;color:#7a5c44;">${disc ? `♥ ${save.navians[n.id].hearts} ｜ なかまになったよ！` : 'ボスちょうせんで勝つと なかまに！'}</div>
            </div>
            <button type="button" class="btn ${disc ? 'btn-sky' : 'btn-coral'} btn-sm" data-boss-challenge="${n.id}">${disc ? 'いっしょに遊ぶ' : 'ちょうせんする！'}</button>
          </div>
        `;
      })
      .join('');

    const bldStatus = landBuildings
      .map((b) => {
        const lv = save.buildings[b.id] ?? 0;
        return `${b.name}${lv > 0 ? ` (Lv.${lv})` : ' (未建設)'}`;
      })
      .join(' / ');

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
              ${land.materialId ? `<span class="pill">${land.materialIcon} ${land.materialName}：${matCount}</span>` : ''}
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
            ${
              landBosses.length > 0
                ? `
            <div class="land-navians-box land-boss-box">
              <div style="font-size:13px;font-weight:800;color:#8a5a12;">👑 このランドのボス（なかま ${landBosses.filter((b) => save.navians[b.id]?.discovered).length} / ${landBosses.length}）</div>
              <div style="font-size:12px;color:#6b5542;margin:2px 0 6px;">ボスの指定ゲームで勝負！スコア6割以上で勝ち。勝つとボスがなかまになるよ。負けてもペナルティなし♪</div>
              <div class="land-navians-row">${bossesHtml}</div>
            </div>`
                : ''
            }
            </div>
          </div>
        </div>
      </div>
    `;

    this.bindTopBarEvents();
    this.root.querySelector('#btn-back-map')?.addEventListener('click', () => {
      audio.playPop();
      this.openScreen('park');
    });
    this.root.querySelector('#btn-plaza-festival')?.addEventListener('click', () => {
      this.openFestival();
    });
    this.root.querySelector('#btn-plaza-mg-encyc')?.addEventListener('click', () => {
      audio.playPop();
      this.openScreen('minigame-encyclopedia');
    });
    this.root.querySelector('#btn-plaza-build')?.addEventListener('click', () => {
      audio.playPop();
      this.openScreen('build');
    });
    this.root.querySelectorAll('[data-boss-challenge]').forEach((btn) => {
      btn.addEventListener('click', () => {
        audio.playPop();
        const bid = btn.getAttribute('data-boss-challenge')!;
        this.openBossSelect(bid);
      });
    });
    this.root.querySelectorAll('[data-open-game]').forEach((btn) => {
      btn.addEventListener('click', () => {
        audio.playPop();
        const gid = btn.getAttribute('data-open-game')!;
        this.openGameSelect(gid);
      });
    });
  }

  private renderBossSelect(save: ReturnType<SaveManager['getData']>): void {
    const boss = this.bossChallengeId ? getNavianById(this.bossChallengeId) : null;
    const game = getGameById(this.selectedGameId ?? '');
    if (!boss || !game) {
      this.bossChallengeId = null;
      this.openScreen('park');
      return;
    }
    const land = getLand(boss.landId);
    const disc = save.navians[boss.id]?.discovered;
    const guide = getNavicharById(save.selectedNavicharId);

    this.root.innerHTML = `
      <div class="play-screen" data-land="${boss.landId}">
        <div class="play-topbar">
          <div class="play-title-wrap">
            <span class="play-land-tag" style="background:${land.color};">${land.name}</span>
            <span class="play-title">👑 ボスちょうせん</span>
            <span class="pill play-meta-pill">${game.name} Lv.${this.selectedLevel}</span>
          </div>
          <div class="play-status">👑 ${boss.name}との勝負！</div>
          <div class="play-header-actions">
            <button type="button" class="btn btn-cream btn-sm" id="btn-bs-back">← ${land.name}</button>
            <button type="button" class="btn btn-gold btn-sm" id="btn-bs-park">🗺️ パークへもどる</button>
          </div>
        </div>
        <div class="play-stage play-stage-select">
          <div class="panel gs-full-card">
            <div class="boss-intro">
              <img src="${boss.uiIcon}" alt="${boss.name}" class="boss-intro-img">
              <div class="boss-intro-text">
                <div style="font-size:20px;font-weight:800;">👑 ${boss.name}（${boss.title}）</div>
                <div style="font-size:13.5px;color:#5a4636;margin-top:4px;">${boss.description}</div>
                <div style="font-size:13.5px;color:#5a4636;margin-top:6px;">${disc ? 'もう なかまだよ！いっしょに遊ぶともっと仲良くなれるよ♪' : '勝負は「' + game.name + '」Lv.' + this.selectedLevel + '！スコア6割以上で勝ち。勝つと ' + boss.name + ' が なかまになるよ。'}</div>
                <div style="font-size:12.5px;color:#2a8551;font-weight:700;margin-top:4px;">負けてもペナルティなし。何度でも挑戦できるよ♪</div>
              </div>
            </div>
            <div class="gs-guide-box">
              <img src="${guide.uiIcon}" alt="${guide.name}" class="gs-guide-avatar">
              <div class="gs-guide-text">
                <div class="gs-guide-title">${guide.name}からのあそび方ガイド（${game.name}）</div>
                <div>${game.howToPlay}</div>
              </div>
            </div>
            <div class="gs-footer">
              <div class="gs-reward-info">
                <div>勝つと：👑 ボスがなかまに！＋ ボーナス ⭐40P</div>
                <div class="gs-best-line">がんばれば大丈夫。ゆっくり落ち着いてね。</div>
              </div>
              <button type="button" class="btn btn-coral btn-lg gs-start-btn" id="btn-start-boss" data-start="true">👑 勝負スタート！</button>
            </div>
          </div>
        </div>
      </div>
    `;

    this.root.querySelector('#btn-bs-back')?.addEventListener('click', () => {
      audio.playPop();
      this.bossChallengeId = null;
      this.openLand(boss.landId);
    });
    this.root.querySelector('#btn-bs-park')?.addEventListener('click', () => {
      audio.playPop();
      this.openScreen('park');
    });
    this.root.querySelector('#btn-start-boss')?.addEventListener('click', () => {
      audio.unlock();
      audio.playPop();
      this.startMiniGame(game.id, this.selectedLevel, false);
    });
  }

  private renderGameSelect(save: ReturnType<SaveManager['getData']>): void {
    if (this.bossChallengeId) {
      this.renderBossSelect(save);
      return;
    }
    const game = getGameById(this.selectedGameId ?? '');
    if (!game) {
      this.openScreen('park');
      return;
    }
    const land = getLand(game.landId);
    const rec = save.records[game.id];
    const guide = getNavicharById(save.selectedNavicharId);
    const mat = this.getMaterialLabel(game.materialId);

    const diffButtons = [1, 2, 3, 4, 5]
      .map(
        (lv) =>
          `<button type="button" class="diff-btn${this.selectedLevel === lv ? ' active' : ''}" data-lv="${lv}">Lv.${lv}</button>`
      )
      .join('');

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
                <input type="checkbox" id="chk-practice" ${this.practiceMode ? 'checked' : ''} style="width:20px;height:20px;">
                <span>🌱 れんしゅうモード（かんたん・お試し）</span>
              </label>
              <button type="button" class="btn btn-cream btn-sm" id="btn-adult-note">
                ${this.showAdultNote ? '▲ おとな向けメモをとじる' : '▼ おとな向けメモを見る'}
              </button>
            </div>

            ${
              this.showAdultNote
                ? `<div class="gs-adult-note">
                     ${game.adultNote}<br>
                     <span style="font-size:12px;color:#5a6e62;">※このゲームは楽しく取り組むためのもので、能力を判定・評価するものではありません。</span>
                   </div>`
                : ''
            }

            <div class="gs-footer">
              <div class="gs-reward-info">
                <div>もらえるもの：⭐ポイント・${mat.icon}${mat.name}・🪙ナビコイン</div>
                <div class="gs-best-line">${rec ? `ベスト記録：${rec.bestScore}点（さいこう Lv.${rec.bestLevel}）` : 'まだ記録がありません'}</div>
              </div>
              <button type="button" class="btn btn-emerald btn-lg gs-start-btn" id="btn-start-mg" data-start="true">▶ ゲームスタート！</button>
            </div>
          </div>
        </div>
      </div>
    `;

    this.root.querySelector('#btn-gs-back')?.addEventListener('click', () => {
      audio.playPop();
      this.openLand(game.landId);
    });
    this.root.querySelector('#btn-gs-park')?.addEventListener('click', () => {
      audio.playPop();
      this.openScreen('park');
    });
    this.root.querySelectorAll('.diff-btn').forEach((el) => {
      el.addEventListener('click', () => {
        audio.playPop();
        this.selectedLevel = Number(el.getAttribute('data-lv')) || 1;
        this.render();
      });
    });
    this.root.querySelector('#chk-practice')?.addEventListener('change', (e) => {
      this.practiceMode = (e.target as HTMLInputElement).checked;
    });
    this.root.querySelector('#btn-adult-note')?.addEventListener('click', () => {
      this.showAdultNote = !this.showAdultNote;
      this.render();
    });
    this.root.querySelector('#btn-start-mg')?.addEventListener('click', () => {
      audio.unlock();
      audio.playPop();
      this.startMiniGame(game.id, this.selectedLevel, this.practiceMode);
    });
  }

  private renderGamePlay(): void {
    const game = getGameById(this.selectedGameId ?? '');
    if (!game) {
      this.openScreen('park');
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
            <span class="play-title">🎮 ${game.name}</span>
            <span class="pill play-meta-pill">
              ${this.practiceMode ? '🌱 れんしゅう' : `Lv.${this.selectedLevel}`}
            </span>
            ${bossDef ? `<span class="pill play-meta-pill" style="background:#ffe1ec;">👑 ボスちょうせん：${bossDef.name}</span>` : ''}
          </div>
          <div class="play-status" id="mg-status">じゅんび中…</div>
          <div class="play-header-actions">
            <button type="button" class="btn btn-cream btn-sm" id="btn-mg-mute" aria-label="音の切り替え">${save.muted ? '🔇 ミュート' : '🔊 音あり'}</button>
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

    const muteBtn = this.root.querySelector('#btn-mg-mute') as HTMLButtonElement | null;
    muteBtn?.addEventListener('click', () => {
      audio.unlock();
      const next = !this.saveManager.getData().muted;
      audio.setMuted(next);
      this.saveManager.setMuted(next);
      muteBtn.textContent = next ? '🔇 ミュート' : '🔊 音あり';
    });

    this.root.querySelector('#btn-quit-mg')?.addEventListener('click', () => {
      audio.playPop();
      this.openScreen('park');
    });

    const stage = this.root.querySelector('#mg-stage') as HTMLElement;
    const statusEl = this.root.querySelector('#mg-status') as HTMLElement;
    const compWrap = this.root.querySelector('#mg-comp-wrap') as HTMLElement;
    const compFx = this.root.querySelector('#mg-comp-fx') as HTMLElement;
    const compMsg = this.root.querySelector('#mg-comp-msg') as HTMLElement;
    const comboBadge = this.root.querySelector('#mg-combo-badge') as HTMLElement;
    const readyOverlay = this.root.querySelector('#mg-ready-overlay') as HTMLElement;
    const readyPill = this.root.querySelector('#mg-ready-pill') as HTMLElement;

    // Enable mini-game combo SE & live Navian companion reactions across all 20 mini-games
    audio.setMiniGameComboMode(true);
    this.lastMaxCombo = 0;

    const cheerLines = [
      'やったー！だいせいかい！✨',
      'すごいね！きらきらしてるよ🌟',
      'そのちょうし！とってもじょうず💖',
      'バッチリ！いっしょにうれしいな♪',
    ];
    const superLines = [
      'れんぞくせいかい！てんさいみたい🔥',
      'キラッキラのコンボだね！！🌟✨',
      'とまらないね！すごいすごい💖',
    ];
    const encourageLines = [
      'だいじょうぶ！ヒントを見て もういっかい♪',
      'おしい！ゆっくり見ればきっとわかるよ💡',
      'どんまい！つぎはきっとできるよ✨',
    ];

    const spawnCompanionFx = (icons: string[]) => {
      icons.forEach((icon, idx) => {
        const el = document.createElement('span');
        el.className = 'mg-companion-heart';
        el.textContent = icon;
        el.style.setProperty('--cx', `${(idx - (icons.length - 1) / 2) * 18}px`);
        el.style.setProperty('--cy', `${-(idx % 2) * 10}px`);
        compFx.appendChild(el);
        window.setTimeout(() => el.remove(), 760);
      });
    };

    const unsubCombo = audio.onComboEvent((ev) => {
      if (ev.type === 'correct') {
        compWrap.classList.remove('mg-companion-jump', 'mg-companion-encourage');
        void compWrap.offsetWidth;
        compWrap.classList.add('mg-companion-jump');

        const line =
          ev.combo >= 3
            ? superLines[(ev.combo - 3) % superLines.length]
            : cheerLines[ev.combo % cheerLines.length];
        compMsg.className = 'mg-companion-bubble is-cheer';
        compMsg.innerHTML = `${companion.emoji} <strong>${companion.name}：</strong>${line}`;
        spawnCompanionFx(ev.combo >= 3 ? ['💖', '🌟', '✨'] : ['💖', '✨']);

        if (ev.combo >= 2) {
          const tier = ev.combo >= 5 ? 'tier-3' : ev.combo >= 3 ? 'tier-2' : 'tier-1';
          const icon = ev.combo >= 5 ? '🔥' : ev.combo >= 3 ? '🌟' : '✨';
          comboBadge.className = `mg-combo-badge is-visible ${tier} mg-combo-pop`;
          comboBadge.textContent = `${icon} ${ev.combo}コンボ！`;
          void comboBadge.offsetWidth;
          window.setTimeout(() => comboBadge.classList.remove('mg-combo-pop'), 380);
        }
      } else {
        compWrap.classList.remove('mg-companion-jump', 'mg-companion-encourage');
        void compWrap.offsetWidth;
        compWrap.classList.add('mg-companion-encourage');

        const hint = encourageLines[Math.floor(Math.random() * encourageLines.length)];
        compMsg.className = 'mg-companion-bubble is-hint';
        compMsg.innerHTML = `${companion.emoji} <strong>${companion.name}：</strong>${hint}`;
        spawnCompanionFx(['💡']);

        comboBadge.className = 'mg-combo-badge tier-1';
        comboBadge.textContent = '';
      }
    });

    const detachSquish = attachStageJuice(stage);

    // Snappy non-blocking "よーい、スタート！" intro splash
    audio.playReadyGo('ready');
    const readyT1 = window.setTimeout(() => {
      readyPill.textContent = '🚀 スタート！';
      readyPill.classList.add('is-go');
      audio.playReadyGo('go');
    }, 420);
    const readyT2 = window.setTimeout(() => {
      readyOverlay.classList.add('is-done');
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
          this.lastResult = bossId
            ? this.saveManager.recordBossResult(bossId, game.id, this.selectedLevel, score, maxScore)
            : this.saveManager.recordGameResult(
                game.id,
                this.selectedLevel,
                this.practiceMode,
                score,
                maxScore
              );
          this.screen = 'result';
          this.render();
          this.onStateChange();
        },
      });
    }
  }

  private renderCelebrationLayer(): string {
    const confettiColors = ['#ffd447', '#ff7aa8', '#59cc87', '#5ec2ff', '#b07cf5', '#ff9b42'];
    const icons = ['✨', '⭐', '🌟', '🎉', '💫', '🎊'];
    const falling = Array.from({ length: 30 }, (_, i) => {
      const left = Math.round((i / 30) * 98 + (i % 3));
      // Negative delays ensure festive confetti & sparkles are visible across the screen immediately
      const delay = (-((i % 8) * 0.32)).toFixed(2);
      const dur = (2.2 + (i % 5) * 0.35).toFixed(2);
      const drift = ((i % 2 === 0 ? 1 : -1) * (20 + (i % 4) * 14)).toFixed(0);
      const rot = ((i % 2 === 0 ? 1 : -1) * (180 + (i % 5) * 70)).toFixed(0);
      if (i % 2 === 0) {
        const icon = icons[i % icons.length];
        return `<span class="celebrate-emoji" style="left:${left}%;--delay:${delay}s;--dur:${dur}s;--dx:${drift}px;--rot:${rot}deg;">${icon}</span>`;
      }
      const bg = confettiColors[i % confettiColors.length];
      return `<span class="celebrate-ribbon" style="left:${left}%;background:${bg};--delay:${delay}s;--dur:${dur}s;--dx:${drift}px;--rot:${rot}deg;"></span>`;
    }).join('');

    const bursts = Array.from({ length: 16 }, (_, i) => {
      const angle = (Math.PI * 2 * i) / 16;
      const dist = 260 + (i % 3) * 85;
      const tx = Math.round(Math.cos(angle) * dist);
      const ty = Math.round(Math.sin(angle) * dist * 0.72);
      const icon = icons[i % icons.length];
      return `<span class="celebrate-burst-star" style="--tx:${tx}px;--ty:${ty}px;--bdelay:${((i % 4) * 0.06).toFixed(2)}s;">${icon}</span>`;
    }).join('');

    return `
      <div class="celebrate-layer" aria-hidden="true">
        <div class="celebrate-rays"></div>
        ${bursts}
        ${falling}
      </div>
    `;
  }

  private renderResult(save: ReturnType<SaveManager['getData']>): void {
    const res = this.lastResult;
    if (!res) {
      this.openScreen('park');
      return;
    }
    const game = getGameById(res.gameId)!;
    const land = getLand(game.landId);
    const mat = this.getMaterialLabel(res.materialId);
    const guide = getNavicharById(save.selectedNavicharId);
    const encMsg = guide.encouragements[Math.floor(Math.random() * guide.encouragements.length)];
    const navian = res.encounteredNavianId ? getNavianById(res.encounteredNavianId) : null;
    const isBossResult = Boolean(res.bossId);
    const starCount = res.accuracy >= 0.85 ? 3 : res.accuracy >= 0.55 ? 2 : 1;
    const starsHtml = Array.from({ length: starCount }, (_, idx) =>
      `<span class="result-star" style="animation-delay:${(idx * 0.14).toFixed(2)}s;">⭐</span>`
    ).join('');

    this.root.innerHTML = `
      <div class="play-screen play-screen-result" data-land="${game.landId}">
        <div class="play-topbar">
          <div class="play-title-wrap">
            <span class="play-land-tag" style="background:${land.color};">${land.name}</span>
            <span class="play-title">🎮 ${game.name}</span>
            <span class="pill play-meta-pill">${res.practice ? '🌱 れんしゅう' : `Lv.${res.level}`}</span>
          </div>
          <div class="play-status">${isBossResult ? (res.bossCleared ? '👑 ボスちょうせん 勝ち！ 🎉' : '👑 ボスちょうせん あと少し！') : '🎊 クリアおめでとう！ 🎉'}</div>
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
                ${res.isNewBest ? `<span class="title-badge" style="margin:4px 0 0;">👑 自己ベスト更新！</span>` : ''}
                ${this.lastMaxCombo >= 2 ? `<span class="result-combo-badge">🔥 さいこう ${this.lastMaxCombo}コンボ！</span>` : ''}
              </div>
              <div class="result-score-line">
                ${game.name}（${res.practice ? 'れんしゅう' : `Lv.${res.level}`}） — <strong><span id="res-score-val">${res.score}</span> / ${res.maxScore} 点</strong>
              </div>
            </div>

            <div class="result-rewards-row">
              <div class="pill result-reward-pill" id="res-pill-pts">⭐ パークP <span class="pill-val" id="res-pts-val">+${res.pointsEarned}</span></div>
              <div class="pill result-reward-pill" id="res-pill-mat">${mat.icon} ${mat.name} <span class="pill-val" id="res-mat-val">+${res.materialEarned}</span></div>
              ${res.acornsEarned > 0 ? `<div class="pill result-reward-pill" id="res-pill-acorn">🪙 ナビコイン <span class="pill-val" id="res-acorn-val">+${res.acornsEarned}</span></div>` : ''}
            </div>

            ${
              navian
                ? `
                  <div class="result-navian-card is-clickable" id="res-navian-card" title="タップするとナビアンがお祝いしてくれるよ！">
                    <div class="result-navian-avatar">
                      <img src="${navian.uiIcon}" alt="${navian.name}" class="result-navian-bounce">
                      <span class="result-navian-emoji">${navian.emoji}</span>
                      <span class="result-navian-sparkle">✨💖</span>
                    </div>
                    <div>
                      <div style="font-size:12px;font-weight:800;color:#2a8551;">
                        ${isBossResult ? (res.bossCleared ? (res.isNewNavian ? '👑 ボスが なかまになったよ！（図鑑に登録！）' : '👑 ボスと また遊んだよ！もっと仲良くなったね♪') : '👑 あと少し！また挑戦してね（ペナルティなしだよ）') : res.isNewNavian ? '✨ あたらしいナビアンに出会ったよ！（図鑑に登録！）' : '🐾 ナビアンがいっしょにお祝いしてるよ！（タップでよろこぶ♪）'}
                      </div>
                      <div style="font-size:18px;font-weight:800;">${navian.emoji} ${navian.name}（${navian.title}）</div>
                      <div style="font-size:13px;color:#2a7549;font-weight:700;margin-top:2px;">${isBossResult && !res.bossCleared ? '「つぎは勝てる気がする！また勝負しよう！♪」' : '「やったー！いっしょに遊べて とっても楽しかったよ！♪」'}</div>
                      <div style="font-size:12.5px;color:#5a4636;margin-top:2px;">${navian.description}</div>
                    </div>
                  </div>
                `
                : ''
            }

            ${
              res.newBadges.length > 0
                ? `<div style="background:#fff4cc;border:2px solid #f0be59;border-radius:14px;padding:8px 12px;font-size:13.5px;font-weight:800;margin-bottom:12px;">
                     🏅 新しいバッジ獲得：${res.newBadges.map((id) => BADGES.find((b) => b.id === id)?.name ?? id).join('・')}
                   </div>`
                : ''
            }

            <div class="result-guide-line">
              <img src="${guide.uiIcon}" alt="${guide.name}" style="width:42px;height:42px;object-fit:contain;">
              <span><strong>${guide.name}：</strong>「${encMsg}」</span>
            </div>

            <div class="result-actions-row">
              <button type="button" class="btn btn-emerald" id="btn-res-retry">${isBossResult ? '🔁 もういちど勝負' : '🔁 もういちど'}</button>
              <button type="button" class="btn btn-sky" id="btn-res-diff">${isBossResult ? '🏝️ ランドへもどる' : '🎚️ 難易度をかえる'}</button>
              <button type="button" class="btn btn-gold" id="btn-res-park">🗺️ パークへもどる</button>
            </div>
          </div>
        </div>
      </div>
    `;

    // Animated reward & score count-up with crisp ticks!
    const animateCountUp = (
      valEl: HTMLElement | null,
      pillEl: HTMLElement | null,
      target: number,
      prefix: string,
      delayMs: number,
      tickOffset: number
    ) => {
      if (!valEl || target <= 0) return;
      valEl.textContent = `${prefix}0`;
      const steps = Math.min(12, Math.max(4, target));
      const stepMs = 36;
      window.setTimeout(() => {
        for (let s = 1; s <= steps; s++) {
          window.setTimeout(() => {
            if (this.screen !== 'result') return;
            const cur = Math.round((target * s) / steps);
            valEl.textContent = `${prefix}${cur}`;
            if (s === steps) {
              audio.playRewardTick(tickOffset + 3);
              pillEl?.classList.add('reward-pop-done');
            } else if (s % 3 === 0) {
              audio.playRewardTick(tickOffset + s);
            }
          }, s * stepMs);
        }
      }, delayMs);
    };

    animateCountUp(this.root.querySelector('#res-score-val'), null, res.score, '', 80, 0);
    animateCountUp(
      this.root.querySelector('#res-pts-val'),
      this.root.querySelector('#res-pill-pts'),
      res.pointsEarned,
      '+',
      180,
      1
    );
    animateCountUp(
      this.root.querySelector('#res-mat-val'),
      this.root.querySelector('#res-pill-mat'),
      res.materialEarned,
      '+',
      340,
      2
    );
    if (res.acornsEarned > 0) {
      animateCountUp(
        this.root.querySelector('#res-acorn-val'),
        this.root.querySelector('#res-pill-acorn'),
        res.acornsEarned,
        '+',
        480,
        3
      );
    }

    if (navian) {
      const cardEl = this.root.querySelector('#res-navian-card') as HTMLElement | null;
      cardEl?.addEventListener('click', () => {
        audio.playNavianCry(navian.traits.soundType);
        spawnTapSparkle(cardEl, `💖 ${navian.name}！`, 'ok');
      });
    }

    this.root.querySelector('#btn-res-retry')?.addEventListener('click', () => {
      audio.playPop();
      if (res.bossId) {
        this.openBossSelect(res.bossId);
      } else {
        this.startMiniGame(res.gameId, res.level, res.practice);
      }
    });
    this.root.querySelector('#btn-res-diff')?.addEventListener('click', () => {
      audio.playPop();
      if (res.bossId) {
        const b = getNavianById(res.bossId);
        this.bossChallengeId = null;
        if (b) this.openLand(b.landId);
        else this.openScreen('park');
      } else {
        this.openGameSelect(res.gameId);
      }
    });
    this.root.querySelector('#btn-res-park')?.addEventListener('click', () => {
      audio.playPop();
      this.openScreen('park');
    });
    this.root.querySelector('#btn-res-top-park')?.addEventListener('click', () => {
      audio.playPop();
      this.openScreen('park');
    });
  }

  private renderBuildModal(save: ReturnType<SaveManager['getData']>): void {
    const cardsHtml = BUILDINGS.map((b) => {
      const lv = save.buildings[b.id] ?? 0;
      const check = this.saveManager.canBuild(b.id);
      const land = getLand(b.landId);
      const mat = b.materialId ? this.getMaterialLabel(b.materialId) : null;
      const costText =
        lv >= b.maxLevel
          ? '✨ さいだいレベル！'
          : `⭐ ${check.ptsCost}P${mat && check.matCost > 0 ? ` ＋ ${mat.icon}${mat.name}×${check.matCost}` : ''}`;

      return `
        <div class="item-card">
          <div class="item-card-top">
            <img class="item-card-img" src="${b.uiIcon}" alt="${b.name}">
            <div>
              <div style="font-size:11.5px;font-weight:800;color:${land.color};">${land.name}</div>
              <div style="font-size:15.5px;font-weight:800;">${b.name}</div>
              <div style="font-size:12px;color:#b8660b;font-weight:700;">
                ${lv > 0 ? `Lv.${lv} / ${b.maxLevel} ${'★'.repeat(lv)}` : 'まだ建っていません'}
              </div>
            </div>
          </div>
          <div style="font-size:12.5px;color:#6b5542;line-height:1.4;flex:1;">${b.description}</div>
          <div style="font-size:12.5px;font-weight:700;color:#473221;">${costText}</div>
          <button type="button" class="btn ${lv === 0 ? 'btn-emerald' : 'btn-gold'} btn-sm" data-build-id="${b.id}" ${check.ok ? '' : 'disabled'}>
            ${lv >= b.maxLevel ? 'かんせい！' : lv === 0 ? '🏗️ 建設する！' : `⬆️ Lv.${lv + 1} にする`}
          </button>
        </div>
      `;
    }).join('');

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

    this.root.querySelector('#btn-close-build')?.addEventListener('click', () => {
      audio.playPop();
      this.openScreen('park');
    });

    this.root.querySelectorAll('[data-build-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const bid = btn.getAttribute('data-build-id')!;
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

  private renderEncyclopediaModal(save: ReturnType<SaveManager['getData']>): void {
    let bodyHtml = '';

    if (this.encyclopediaTab === 'navians') {
      const stageLabel: Record<NavianStage, string> = {
        base: 'ふつう',
        evolved: 'しんか',
        lastevo: 'さいしゅうしんか',
        boss: '👑ボス',
      };
      const filterChips: Array<{ key: 'all' | NavianStage; label: string }> = [
        { key: 'all', label: 'すべて' },
        { key: 'base', label: 'ふつう' },
        { key: 'evolved', label: 'しんか' },
        { key: 'lastevo', label: 'さいしゅうしんか' },
        { key: 'boss', label: '👑ボス' },
      ];
      const shown = NAVIANS.filter((n) => this.encycStageFilter === 'all' || n.stage === this.encycStageFilter);
      bodyHtml = `
        <div style="font-size:13px;color:#7a5c44;margin-bottom:8px;">
          発見したナビアン：<strong>${this.saveManager.getDiscoveredCount()} / ${NAVIANS.length}</strong>（ゲームで出会ったり、パークでタップしたりすると仲良くなれるよ！ボスはランドの「ボスちょうせん」で なかまになるよ♪）
        </div>
        <div class="tabs-bar" style="margin-bottom:10px;">
          ${filterChips.map((c) => `<button type="button" class="tab-btn${this.encycStageFilter === c.key ? ' active' : ''}" data-stage-filter="${c.key}">${c.label}</button>`).join('')}
        </div>
        <div class="card-grid">
          ${shown.map((n) => {
            const st = save.navians[n.id];
            const disc = st?.discovered;
            const land = getLand(n.landId);
            const baseName = n.chainId !== n.id ? getNavianById(n.chainId)?.name : undefined;
            const chainLine = n.stage === 'evolved' && baseName ? `${baseName}の しんかした すがた` : n.stage === 'lastevo' && baseName ? `${baseName}の さいしゅうしんか` : n.stage === 'boss' ? 'ボスちょうせんで なかまになるよ' : 'パークのなかま';
            return `
              <div class="item-card">
                <div class="item-card-top">
                  <img src="${n.uiIcon}" alt="${disc ? n.name : '？？？'}" loading="lazy" class="encyc-navian-img${disc ? '' : ' silhouette'}">
                  <div>
                    <div style="font-size:11.5px;font-weight:800;color:${land.color};">${land.name} ｜ ${stageLabel[n.stage]}</div>
                    <div style="font-size:16px;font-weight:800;">${disc ? `${n.emoji} ${n.name}` : '？？？'}</div>
                    <div style="font-size:12px;color:#b8660b;">${disc ? `♥ なかよし ${st.hearts} ｜ ${chainLine}` : chainLine}</div>
                  </div>
                </div>
                <div style="font-size:12.5px;color:#5c4736;line-height:1.4;">
                  ${disc ? n.description : 'まだ出会っていないふしぎなナビアンだよ。'}
                </div>
                ${
                  disc
                    ? `
                      <div style="font-size:12px;color:#7a5c44;">📍 お気に入り：${n.favoriteSpot}</div>
                      <button type="button" class="btn btn-cream btn-sm" data-cry="${n.traits.soundType}" style="margin-top:6px;">
                        🔊 なきごえ：${SOUND_TYPE_LABELS[n.traits.soundType]}
                      </button>
                    `
                    : ''
                }
              </div>
            `;
          }).join('')}
        </div>
      `;
    } else if (this.encyclopediaTab === 'badges') {
      bodyHtml = `
        <div class="card-grid">
          ${BADGES.map((b) => {
            const got = save.badges.includes(b.id);
            const dt = save.badgeDates?.[b.id];
            return `
              <div class="item-card" style="opacity:${got ? 1 : 0.72};">
                <div style="font-size:30px;">${got ? b.icon : '🔒'}</div>
                <div style="font-size:15.5px;font-weight:800;">${b.name}</div>
                <div style="font-size:12.5px;color:#6b5542;">${got ? b.description : `💡 ヒント：${b.hint}`}</div>
                ${got ? `<div style="font-size:11.5px;color:#2a8551;font-weight:700;">🗓️ 獲得日：${dt || 'これまでにあつめたよ'}</div>` : ''}
              </div>
            `;
          }).join('')}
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
                <div style="font-size:15.5px;font-weight:800;">${g.selectionNo ? `<span class="sel-badge">No.${g.selectionNo}</span>` : ''}🎮 ${g.name}</div>
                <div style="font-size:13px;color:#5c4736;">
                  挑戦回数：<strong>${rec?.playCount ?? 0}</strong> 回<br>
                  ベスト記録：<strong>${rec?.bestScore ?? 0}</strong> 点（Lv.${rec?.bestLevel ?? '-'}）<br>
                  さいごに遊んだ日：${rec?.lastPlayedDate || 'まだ'}
                </div>
              </div>
            `;
          }).join('')}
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
              <button type="button" class="tab-btn${this.encyclopediaTab === 'navians' ? ' active' : ''}" data-tab="navians">🐾 ナビアン図鑑</button>
              <button type="button" class="tab-btn${this.encyclopediaTab === 'badges' ? ' active' : ''}" data-tab="badges">🏅 バッジ図鑑 (${save.badges.length}/${BADGES.length})</button>
              <button type="button" class="tab-btn${this.encyclopediaTab === 'records' ? ' active' : ''}" data-tab="records">📊 あそびの記録</button>
            </div>
            ${bodyHtml}
          </div>
        </div>
      </div>
    `;

    this.root.querySelector('#btn-close-encyc')?.addEventListener('click', () => {
      audio.playPop();
      this.openScreen('park');
    });

    this.root.querySelector('#btn-encyc-to-mg')?.addEventListener('click', () => {
      audio.playPop();
      this.openScreen('minigame-encyclopedia');
    });

    this.root.querySelectorAll('[data-stage-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        audio.playPop();
        this.encycStageFilter = btn.getAttribute('data-stage-filter') as 'all' | NavianStage;
        this.render();
      });
    });

    this.root.querySelectorAll('[data-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        audio.playPop();
        this.encyclopediaTab = btn.getAttribute('data-tab') as 'navians' | 'badges' | 'records';
        this.render();
      });
    });

    this.root.querySelectorAll('[data-cry]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const cry = btn.getAttribute('data-cry') as Parameters<typeof audio.playNavianCry>[0];
        audio.playNavianCry(cry);
      });
    });
  }
}
