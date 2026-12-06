import { audio } from '../audio';
import { NAVIANS } from '../data/monsters';
import { NavianDef } from '../types';
import { MiniGameCallbacks, MiniGameInstance, spawnRoundBurst, spawnTapSparkle } from './minigame-runner';
import { renderNavianSvg } from './navian-svg';

interface ShuffleLevelConfig {
  boxes: number;
  swaps: number;
  swapMs: number;
  revealMs: number;
  rounds: number;
}

const BOX_THEMES = [
  { roof: '#eb5959', stripe: '#fff4dc', body: '#d94848', trim: '#ffd15c' },
  { roof: '#4a99eb', stripe: '#e8f6ff', body: '#357ec9', trim: '#ffd15c' },
  { roof: '#44b574', stripe: '#eafcf0', body: '#2f965a', trim: '#ffe082' },
  { roof: '#9c6de0', stripe: '#f5eeff', body: '#7c4fc2', trim: '#ffe082' },
  { roof: '#f09137', stripe: '#fff5e6', body: '#cf741f', trim: '#fff4dc' },
];

export function startNavianShuffleCarnival(
  container: HTMLElement,
  level: number,
  practice: boolean,
  cb: MiniGameCallbacks
): MiniGameInstance {
  let destroyed = false;
  const timers: number[] = [];

  const configs: ShuffleLevelConfig[] = [
    { boxes: 3, swaps: 4, swapMs: 700, revealMs: 2200, rounds: 3 },
    { boxes: 3, swaps: 6, swapMs: 560, revealMs: 2000, rounds: 4 },
    { boxes: 4, swaps: 6, swapMs: 500, revealMs: 1900, rounds: 4 },
    { boxes: 4, swaps: 8, swapMs: 480, revealMs: 1750, rounds: 4 },
    { boxes: 5, swaps: 12, swapMs: 440, revealMs: 1800, rounds: 5 },
  ];

  const cfg: ShuffleLevelConfig = practice
    ? { boxes: 3, swaps: 3, swapMs: 760, revealMs: 2400, rounds: 2 }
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

  function pickDistinctNavians(count: number): NavianDef[] {
    const pool = [...NAVIANS].sort(() => Math.random() - 0.5);
    const chosen: NavianDef[] = [];
    const usedColors = new Set<string>();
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

    // slotOfBox[boxIdx] = visual slot 0..(cfg.boxes-1)
    const slotOfBox = Array.from({ length: cfg.boxes }, (_, i) => i);
    const openedBoxes = new Set<number>();
    let phase: 'reveal' | 'shuffling' | 'guess' | 'done' = 'reveal';
    let shuffleStarted = false;

    const svgSize = cfg.boxes >= 5 ? 60 : cfg.boxes === 4 ? 68 : 76;

    container.innerHTML = `
      <div class="mg-prompt-banner shf-banner" id="shf-banner">
        <span class="shf-target-chip">
          ${renderNavianSvg(target.traits, { size: 46, anim: 'idle' })}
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

    const trackEl = container.querySelector('#shf-track') as HTMLElement;
    const promptEl = container.querySelector('#shf-prompt-text') as HTMLElement;
    const skipBtn = container.querySelector('#shf-skip-reveal') as HTMLButtonElement;
    const fbEl = container.querySelector('#shf-fb') as HTMLElement;

    const boxEls: HTMLButtonElement[] = [];

    const slotLeftPct = (slot: number) => ((slot + 0.5) / cfg.boxes) * 100;

    for (let i = 0; i < cfg.boxes; i++) {
      const theme = BOX_THEMES[i % BOX_THEMES.length];
      const nav = cast[i];
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `shf-box is-open${i === targetIdx ? ' is-target' : ''}`;
      btn.style.left = `${slotLeftPct(slotOfBox[i])}%`;
      btn.style.setProperty('--arc-y', '0px');
      btn.style.setProperty('--roof', theme.roof);
      btn.style.setProperty('--stripe', theme.stripe);
      btn.style.setProperty('--body', theme.body);
      btn.style.setProperty('--trim', theme.trim);
      btn.innerHTML = `
        <div class="shf-roof">
          <span class="shf-box-tag">${i === targetIdx ? '🎯 この子！' : '🎪'}</span>
        </div>
        <div class="shf-interior">
          <div class="shf-navian-wrap">
            ${renderNavianSvg(nav.traits, { size: svgSize, anim: 'idle' })}
          </div>
          <div class="shf-curtain">
            <span class="shf-qmark">?</span>
          </div>
        </div>
      `;

      btn.addEventListener('click', () => {
        if (destroyed || phase !== 'guess' || openedBoxes.has(i)) return;
        openedBoxes.add(i);

        if (i === targetIdx) {
          phase = 'done';
          btn.classList.remove('is-closed');
          btn.classList.add('is-open', 'found');
          score += Math.max(12, 25 - mistakes * 5);
          mistakes = 0;
          audio.playCorrect();
          audio.playNavianCry(target.traits.soundType);
          spawnTapSparkle(btn, '🎪 せいかい！', 'ok');
          spawnRoundBurst(container, '🎪');
          promptEl.textContent = `🎉 せいかい！「${target.name}」はここだったよ！`;
          fbEl.textContent = `すごい動体視力！バッチリ追えたね！✨`;
          fbEl.style.color = '#2a8551';
          // Open all remaining boxes after a short beat so kid sees everyone
          schedule(() => {
            boxEls.forEach((b) => {
              b.classList.remove('is-closed');
              b.classList.add('is-open');
            });
          }, 260);
          round++;
          schedule(() => (round >= cfg.rounds ? cb.onComplete(score, maxScore) : startRound()), 1250);
        } else {
          mistakes++;
          audio.playWrong();
          btn.classList.remove('is-closed', 'wrong');
          void btn.offsetWidth;
          btn.classList.add('is-open', 'wrong');
          spawnTapSparkle(btn, `${nav.name}だった！`, 'miss');
          fbEl.textContent = `あれれ、ここは「${nav.name}」だったよ！のこりの箱から「${target.name}」をさがそう！`;
          fbEl.style.color = '#c24545';
        }
      });

      trackEl.appendChild(btn);
      boxEls.push(btn);
    }

    const beginShuffle = () => {
      if (destroyed || shuffleStarted) return;
      shuffleStarted = true;
      skipBtn.style.display = 'none';
      phase = 'shuffling';
      audio.playPop();

      // Close all curtains
      boxEls.forEach((b) => {
        b.classList.remove('is-open', 'is-target');
        b.classList.add('is-closed');
        const tag = b.querySelector('.shf-box-tag');
        if (tag) tag.textContent = '🎪';
      });
      promptEl.textContent = `👀 「${target.name}」の箱を 目でおいかけよう！`;
      fbEl.textContent = 'よーく見ててね… シャッフルはじまるよ！';
      fbEl.style.color = '#7a5c44';

      const stepGap = Math.max(70, Math.round(cfg.swapMs * 0.22));
      const arcDuration = Math.max(120, Math.round(cfg.swapMs * 0.48));

      const runSwap = (swapNum: number, prevPairKey: string) => {
        if (destroyed) return;
        if (swapNum >= cfg.swaps) {
          phase = 'guess';
          promptEl.textContent = `🎪 「${target.name}」は どの箱にいるかな？タップしよう！`;
          fbEl.textContent = `ここだ！と思う箱を1つタップしてね！`;
          fbEl.style.color = '#473221';
          boxEls.forEach((b) => b.classList.add('is-clickable'));
          return;
        }

        // Pick 2 distinct boxes to swap (avoid repeating exact same pair back-to-back)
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
        elA.style.zIndex = '4';
        elB.style.zIndex = '2';

        elA.style.left = `${slotLeftPct(slotOfBox[boxA])}%`;
        elB.style.left = `${slotLeftPct(slotOfBox[boxB])}%`;
        elA.style.setProperty('--arc-y', '-28px');
        elB.style.setProperty('--arc-y', '24px');

        audio.playPop();

        schedule(() => {
          elA.style.setProperty('--arc-y', '0px');
          elB.style.setProperty('--arc-y', '0px');
        }, arcDuration);

        schedule(() => {
          elA.style.zIndex = '3';
          elB.style.zIndex = '3';
          runSwap(swapNum + 1, pairKey);
        }, cfg.swapMs + stepGap);
      };

      schedule(() => runSwap(0, ''), 520);
    };

    skipBtn.addEventListener('click', beginShuffle);
    schedule(beginShuffle, cfg.revealMs);
  }

  startRound();

  return {
    destroy() {
      destroyed = true;
      timers.forEach((id) => clearTimeout(id));
    },
  };
}
