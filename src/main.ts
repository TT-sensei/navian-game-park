import Phaser from 'phaser';
import { audio } from './audio';
import { getNavianById } from './data/monsters';
import { ParkScene } from './scenes/ParkScene';
import { SaveManager } from './systems/save-manager';
import { UIController } from './ui/ui-controller';

async function boot(): Promise<void> {
  const saveManager = new SaveManager();
  const parkScene = new ParkScene();
  const uiRoot = document.getElementById('ui-overlay') as HTMLElement;

  let uiController!: UIController;

  const updateWindowHandle = () => {
    const save = saveManager.getData();
    const screen = uiController ? uiController.getScreen() : 'title';
    window.game = {
      state: {
        screen: screen === 'title' ? 'title' : 'playing',
        uiScreen: screen,
        festivalActive: screen === 'festival',
        festivalMusicPlaying: audio.isFestivalMusicPlaying(),
        score: save.points,
        points: save.points,
        acorns: save.glowingAcorns,
        naviCoins: save.glowingAcorns,
        parkTime: save.parkTime,
        selectedLand: uiController ? uiController.getSelectedLand() : null,
        discoveredNavians: saveManager.getDiscoveredCount(),
        builtCount: saveManager.getBuiltCount(),
      },
      sim(seconds: number) {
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
      cameraState() {
        return parkScene.getCameraState();
      },
      walkerPositions() {
        return parkScene.getWalkerScreenPositions();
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
        audio.setFestivalMusic(time === 'night');
        updateWindowHandle();
      },
    };
  };

  parkScene.setCallbacks({
    getSave: () => saveManager.getData(),
    onSelectLand: (landId) => {
      if (uiController.getScreen() === 'park' || uiController.getScreen() === 'land') {
        uiController.openLand(landId);
      }
    },
    onPetNavian: (navianId) => {
      const petResult = saveManager.petNavian(navianId);
      const def = getNavianById(navianId);
      if (def) {
        if (petResult.newlyEvolvedNavianIds.length > 0) {
          const evolved = petResult.newlyEvolvedNavianIds
            .map((id) => getNavianById(id)?.name)
            .filter(Boolean);
          uiController.showToast(`🌟 ${evolved.join('・')}に進化したよ！`);
          return;
        }
        const isFest = uiController.getScreen() === 'festival' || saveManager.getData().parkTime === 'night';
        uiController.showToast(
          isFest
            ? `✨ ${def.emoji} ${def.name}がフェスティバルでお祝いしてるよ！（なかよし ♥${petResult.hearts}）`
            : `💖 ${def.name}がよろこんでいるよ！（なかよし ♥${petResult.hearts}）`
        );
      }
    },
    onOpenFestival: () => {
      if (uiController.getScreen() === 'park' || uiController.getScreen() === 'land') {
        uiController.openFestival();
      }
    },
  });

  uiController = new UIController(uiRoot, saveManager, parkScene, updateWindowHandle);

  // Start Phaser 4 right away so the animated park world renders behind the title screen
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'phaser-container',
    width: window.innerWidth,
    height: window.innerHeight,
    backgroundColor: '#234936',
    scale: {
      mode: Phaser.Scale.RESIZE,
      autoCenter: Phaser.Scale.CENTER_BOTH,
    },
    render: {
      mipmapFilter: 'LINEAR_MIPMAP_LINEAR',
      antialias: true,
    },
    scene: [parkScene],
  });

  // Handle WebGL context loss gracefully
  game.canvas?.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
  });

  // Escape key returns to park from modals/land detail/festival
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      const scr = uiController.getScreen();
      if (scr === 'festival') {
        audio.playPop();
        uiController.closeFestival(false);
      } else if (
        scr === 'land' ||
        scr === 'build' ||
        scr === 'encyclopedia' ||
        scr === 'minigame-encyclopedia' ||
        scr === 'game-select'
      ) {
        audio.playPop();
        uiController.openScreen('park');
      }
    }
  });

  // Render title immediately, then hydrate saved progress asynchronously
  audio.init(false);
  uiController.render();
  updateWindowHandle();

  const hydrated = await saveManager.hydrate();
  audio.setMuted(hydrated.muted);
  audio.setFestivalMusic(hydrated.parkTime === 'night');
  parkScene.syncFromSave(hydrated);
  updateWindowHandle();
}

boot();
