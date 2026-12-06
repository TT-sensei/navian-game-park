import { audio } from '../audio';
import { NAVIANS } from '../data/monsters';
import { NavianDef } from '../types';
import { MiniGameCallbacks, MiniGameInstance, spawnRoundBurst, spawnTapSparkle } from './minigame-runner';
import { renderNavianSvg } from './navian-svg';

interface CaveLevelConfig {
  cols: number;
  rows: number;
  navianCount: number;
  flashMs: number;
  lightRadiusPct: number;
  sweepZones: number; // 1 = whole flash, 2 = spotlight sweeps 2 zones
  rounds: number;
  allowCountQ: boolean;
  allowColorCountQ: boolean;
}

export function startNavianDarkExplore(
  container: HTMLElement,
  level: number,
  practice: boolean,
  cb: MiniGameCallbacks
): MiniGameInstance {
  let destroyed = false;
  const timers: number[] = [];

  const configs: CaveLevelConfig[] = [
    { cols: 3, rows: 2, navianCount: 2, flashMs: 1850, lightRadiusPct: 75, sweepZones: 1, rounds: 3, allowCountQ: true, allowColorCountQ: false },
    { cols: 3, rows: 2, navianCount: 3, flashMs: 1350, lightRadiusPct: 62, sweepZones: 1, rounds: 4, allowCountQ: true, allowColorCountQ: false },
    { cols: 3, rows: 3, navianCount: 4, flashMs: 1100, lightRadiusPct: 48, sweepZones: 2, rounds: 4, allowCountQ: true, allowColorCountQ: true },
    { cols: 3, rows: 3, navianCount: 5, flashMs: 880, lightRadiusPct: 40, sweepZones: 2, rounds: 4, allowCountQ: true, allowColorCountQ: true },
    { cols: 4, rows: 3, navianCount: 6, flashMs: 700, lightRadiusPct: 34, sweepZones: 2, rounds: 5, allowCountQ: true, allowColorCountQ: true },
  ];

  const cfg: CaveLevelConfig = practice
    ? { cols: 2, rows: 2, navianCount: 2, flashMs: 2100, lightRadiusPct: 85, sweepZones: 1, rounds: 2, allowCountQ: false, allowColorCountQ: false }
    : configs[Math.min(4, Math.max(0, level - 1))];

  let round = 0;
  let score = 0;
  let mistakes = 0;
  const maxScore = cfg.rounds * 25;

  const schedule = (fn: () => void, ms: number) => {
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

    // Choose Navians: allow some duplicates on color-count questions, otherwise distinct
    const askCount = cfg.allowCountQ && round % 2 === 1;
    const pool = [...NAVIANS].sort(() => Math.random() - 0.5);

    const occupants = new Map<number, NavianDef>();
    chosenSpots.forEach((spot, i) => {
      occupants.set(spot, pool[i % pool.length]);
    });

    const targetSpot = chosenSpots[0];
    const targetNav = occupants.get(targetSpot)!;

    // Determine question
    let qType: 'where' | 'count-total' | 'count-color' = 'where';
    let targetColor = targetNav.traits.mainColor;
    if (askCount) {
      if (cfg.allowColorCountQ && Math.random() < 0.55) {
        qType = 'count-color';
      } else {
        qType = 'count-total';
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

    const gridEl = container.querySelector('#dk-grid') as HTMLElement;
    const darkEl = container.querySelector('#dk-darkness') as HTMLElement;
    const bannerEl = container.querySelector('#dk-banner') as HTMLElement;
    const answerRow = container.querySelector('#dk-answer-row') as HTMLElement;
    const fbEl = container.querySelector('#dk-fb') as HTMLElement;

    const spotButtons: HTMLButtonElement[] = [];

    for (let i = 0; i < totalSpots; i++) {
      const nav = occupants.get(i);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'dk-spot-btn';
      btn.innerHTML = nav
        ? `<div class="dk-nav-inner">${renderNavianSvg(nav.traits, { size: svgSize, anim: 'idle' })}</div>`
        : `<div class="dk-rock-inner">🪨</div>`;
      gridEl.appendChild(btn);
      spotButtons.push(btn);
    }

    const setSpotVis = (visible: boolean) => {
      spotButtons.forEach((b) => {
        b.classList.toggle('is-hidden', !visible);
      });
    };

    const flashCave = (onDone: () => void) => {
      setSpotVis(true);
      if (cfg.sweepZones === 1) {
        darkEl.style.background = `radial-gradient(circle at 50% 50%, rgba(255,248,200,0.06) 0%, rgba(18,22,42,0.12) ${cfg.lightRadiusPct}%, rgba(10,12,26,0.94) 100%)`;
        darkEl.classList.add('lit');
        audio.playChirp();
        schedule(() => {
          darkEl.style.background = '';
          darkEl.classList.remove('lit');
          setSpotVis(false);
          onDone();
        }, cfg.flashMs);
      } else {
        // Sweep left half then right half!
        darkEl.style.background = `radial-gradient(circle at 28% 50%, rgba(255,248,200,0.05) 0%, rgba(18,22,42,0.12) ${cfg.lightRadiusPct}%, rgba(10,12,26,0.96) 82%)`;
        darkEl.classList.add('lit');
        audio.playChirp();
        schedule(() => {
          darkEl.style.background = `radial-gradient(circle at 74% 50%, rgba(255,248,200,0.05) 0%, rgba(18,22,42,0.12) ${cfg.lightRadiusPct}%, rgba(10,12,26,0.96) 82%)`;
          audio.playPop();
          schedule(() => {
            darkEl.style.background = '';
            darkEl.classList.remove('lit');
            setSpotVis(false);
            onDone();
          }, cfg.flashMs);
        }, cfg.flashMs);
      }
    };

    // Start dark briefly (550ms), then flash!
    setSpotVis(false);
    schedule(() => {
      flashCave(enterQuestionPhase);
    }, 550);

    function enterQuestionPhase() {
      if (destroyed) return;
      let locked = false;

      if (qType === 'where') {
        bannerEl.innerHTML = `
          <span class="shf-target-chip">
            ${renderNavianSvg(targetNav.traits, { size: 44, anim: 'idle' })}
            <span><strong>${targetNav.name}</strong></span>
          </span>
          <span>🔦 さっき「${targetNav.name}」は どこにいたかな？</span>
          ${practice || level <= 1 ? `<button type="button" class="btn btn-gold btn-sm" id="dk-peek">🔦 チラッと照らす</button>` : ''}
        `;
        fbEl.textContent = '暗やみの洞窟のなかから、いた場所をタップしよう！';
        fbEl.style.color = '#473221';

        container.querySelector('#dk-peek')?.addEventListener('click', () => {
          if (destroyed || locked) return;
          flashCave(() => {});
        });

        spotButtons.forEach((btn, idx) => {
          btn.classList.add('is-clickable');
          btn.addEventListener('click', () => {
            if (destroyed || locked) return;
            if (idx === targetSpot) {
              locked = true;
              setSpotVis(true);
              darkEl.classList.add('lit');
              darkEl.style.background = 'rgba(255,255,255,0.02)';
              btn.classList.add('found');
              score += Math.max(12, 25 - mistakes * 4);
              mistakes = 0;
              audio.playCorrect();
              audio.playNavianCry(targetNav.traits.soundType);
              spawnTapSparkle(btn, '🔦 みつけた！', 'ok');
              spawnRoundBurst(container, '🔦');
              fbEl.textContent = `すごい記憶力！「${targetNav.name}」は そこにいたね！✨`;
              fbEl.style.color = '#2a8551';
              round++;
              schedule(() => (round >= cfg.rounds ? cb.onComplete(score, maxScore) : startRound()), 1150);
            } else {
              mistakes++;
              audio.playWrong();
              btn.classList.remove('wrong');
              void btn.offsetWidth;
              btn.classList.add('wrong');
              const wasHere = occupants.get(idx);
              spawnTapSparkle(btn, wasHere ? `${wasHere.name}だった` : 'いないよ', 'miss');
              const targetRow = Math.floor(targetSpot / cfg.cols) + 1;
              fbEl.textContent = `💡 ヒント：上から ${targetRow}だんめ のあたりを思いだしてみよう！`;
              fbEl.style.color = '#c24545';
            }
          });
        });
      } else {
        const expectedCount = qType === 'count-total' ? cfg.navianCount : colorCount;
        const promptText =
          qType === 'count-total'
            ? '🔦 洞窟の中に ナビアンは「ぜんぶで なんびき」いたかな？'
            : `🔦 「${targetColor}いろ」のナビアンは なんびき いたかな？`;

        bannerEl.innerHTML = `
          <span>${promptText}</span>
          ${practice || level <= 1 ? `<button type="button" class="btn btn-gold btn-sm" id="dk-peek">🔦 チラッと照らす</button>` : ''}
        `;
        fbEl.textContent = '下の数字ボタンから えらんでね！';
        fbEl.style.color = '#473221';

        container.querySelector('#dk-peek')?.addEventListener('click', () => {
          if (destroyed || locked) return;
          flashCave(() => {});
        });

        const opts = new Set<number>([expectedCount]);
        const minOpt = qType === 'count-color' ? 0 : 1;
        const maxOpt = Math.max(expectedCount + 2, cfg.navianCount + 1);
        while (opts.size < 4) {
          opts.add(minOpt + Math.floor(Math.random() * (maxOpt - minOpt + 1)));
        }
        const sortedOpts = [...opts].sort((a, b) => a - b);

        sortedOpts.forEach((num) => {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'btn btn-sky dk-count-btn';
          btn.textContent = `${num} ひき`;
          btn.addEventListener('click', () => {
            if (destroyed || locked) return;
            if (num === expectedCount) {
              locked = true;
              setSpotVis(true);
              darkEl.classList.add('lit');
              darkEl.style.background = 'rgba(255,255,255,0.02)';
              btn.classList.add('btn-emerald');
              score += Math.max(12, 25 - mistakes * 4);
              mistakes = 0;
              audio.playCorrect();
              spawnTapSparkle(btn, '✨ せいかい！', 'ok');
              spawnRoundBurst(container, '🔦');
              fbEl.textContent = `大せいかい！こたえは「${expectedCount}ひき」だったよ！✨`;
              fbEl.style.color = '#2a8551';
              round++;
              schedule(() => (round >= cfg.rounds ? cb.onComplete(score, maxScore) : startRound()), 1150);
            } else {
              mistakes++;
              audio.playWrong();
              spawnTapSparkle(btn, 'おしい！', 'miss');
              fbEl.textContent =
                num < expectedCount
                  ? '💡 もう少し たくさん いたよ！'
                  : '💡 もう少し すくなかったかも！';
              fbEl.style.color = '#c24545';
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
    },
  };
}
