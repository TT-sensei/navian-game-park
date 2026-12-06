import { audio } from '../audio';
import { NAVIANS } from '../data/monsters';
import { NavianDef } from '../types';
import { getNaviansForMiniGame, MiniGameCallbacks, MiniGameInstance, renderNavianCheerChip, spawnRoundBurst, spawnTapSparkle } from './minigame-runner';

export function startTreasureLocation(
  container: HTMLElement,
  level: number,
  practice: boolean,
  cb: MiniGameCallbacks
): MiniGameInstance {
  let destroyed = false;
  const timers: number[] = [];

  const configs = [
    { cols: 3, rows: 2, targets: 2, showMs: 2400, rounds: 3 },
    { cols: 3, rows: 3, targets: 3, showMs: 2400, rounds: 3 },
    { cols: 3, rows: 3, targets: 4, showMs: 2300, rounds: 3 },
    { cols: 4, rows: 3, targets: 4, showMs: 2100, rounds: 4 },
    { cols: 4, rows: 4, targets: 5, showMs: 2100, rounds: 4 },
  ];
  const cfg = practice
    ? { cols: 3, rows: 2, targets: 2, showMs: 2800, rounds: 2 }
    : configs[Math.min(4, Math.max(0, level - 1))];

  const ruinNavians = getNaviansForMiniGame('oboeru');
  const guide = ruinNavians[1] ?? ruinNavians[0];

  let round = 0;
  let score = 0;
  const maxScore = cfg.rounds * 20;

  const schedule = (fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      if (!destroyed) fn();
    }, ms);
    timers.push(id);
  };

  function startRound() {
    const total = cfg.cols * cfg.rows;
    const indices = Array.from({ length: total }, (_, i) => i);
    for (let i = indices.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [indices[i], indices[j]] = [indices[j], indices[i]];
    }
    const treasureSet = new Set(indices.slice(0, cfg.targets));
    const shuffledNavians = [...NAVIANS].sort(() => Math.random() - 0.5);
    const hiddenNavians = new Map<number, NavianDef>();
    indices.slice(0, cfg.targets).forEach((idx, i) => {
      hiddenNavians.set(idx, shuffledNavians[i % shuffledNavians.length]);
    });

    let phase: 'peek' | 'guess' | 'done' = 'peek';
    let found = 0;
    let mistakes = 0;

    cb.onStatus(`だい ${round + 1} もん / ${cfg.rounds}`);

    container.innerHTML = `
      <div class="mg-prompt-banner" id="tl-banner">かくれたナビアンのばしょを しっかりおぼえてね！</div>
      ${renderNavianCheerChip(guide, '宝箱にかくれたナビアンたちを 見つけてあげてね！', 'tl-navian')}
      <div class="rune-grid tl-grid" style="grid-template-columns: repeat(${cfg.cols}, 1fr);--cols:${cfg.cols};--rows:${cfg.rows};"></div>
      <div class="mg-feedback" id="tl-fb">じーっと見ておぼえよう…✨</div>
    `;

    const bannerEl = container.querySelector('#tl-banner') as HTMLElement;
    const gridEl = container.querySelector('.tl-grid') as HTMLElement;
    const fbEl = container.querySelector('#tl-fb') as HTMLElement;
    const tiles: HTMLButtonElement[] = [];

    for (let i = 0; i < total; i++) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'rune-tile tl-chest';
      const hiding = hiddenNavians.get(i);
      if (hiding) {
        btn.classList.add('lit');
        btn.innerHTML = `<img class="tile-navian-img" src="${hiding.uiIcon}" alt="${hiding.name}"><span class="tile-navian-name">${hiding.name}</span>`;
      } else {
        btn.innerHTML = `<span style="font-size:26px;opacity:0.45;">📦</span>`;
      }

      btn.addEventListener('click', () => {
        if (destroyed || phase !== 'guess' || btn.classList.contains('ok')) return;
        const foundNavian = hiddenNavians.get(i);
        if (treasureSet.has(i) && foundNavian) {
          btn.classList.add('ok');
          btn.innerHTML = `<img class="tile-navian-img" src="${foundNavian.uiIcon}" alt="${foundNavian.name}"><span class="tile-navian-name">${foundNavian.name}</span>`;
          found++;
          audio.playCorrect();
          spawnTapSparkle(btn, `${foundNavian.emoji} はっけん！✨`, 'ok');
          if (found >= cfg.targets) {
            phase = 'done';
            score += Math.max(10, 20 - mistakes * 3);
            spawnRoundBurst(container, guide.emoji);
            fbEl.textContent = `${foundNavian.emoji} ぜんぶのナビアンを見つけ出したよ！✨`;
            fbEl.style.color = '#2a8551';
            round++;
            if (round >= cfg.rounds) {
              schedule(() => cb.onComplete(score, maxScore), 780);
            } else {
              schedule(() => startRound(), 980);
            }
          } else {
            fbEl.textContent = `${foundNavian.emoji} ${foundNavian.name}はっけん！あと ${cfg.targets - found} ひき！`;
            fbEl.style.color = '#2a8551';
          }
        } else {
          mistakes++;
          audio.playWrong();
          spawnTapSparkle(btn, 'からっぽ💨', 'miss');
          btn.classList.remove('wrong');
          void btn.offsetWidth;
          btn.classList.add('wrong');
          btn.innerHTML = `<span style="font-size:24px;opacity:0.55;">💨</span>`;
          fbEl.textContent = 'ここはからっぽだったよ！ほかの宝箱を思い出そう♪';
          fbEl.style.color = '#c24545';
        }
      });

      gridEl.appendChild(btn);
      tiles.push(btn);
    }

    audio.playChirp();

    schedule(() => {
      phase = 'guess';
      tiles.forEach((btn) => {
        btn.classList.remove('lit');
        btn.innerHTML = `<span style="font-size:28px;">🧰</span>`;
      });
      bannerEl.textContent = `ナビアンがかくれていた ${cfg.targets} つの宝箱をタップしよう！`;
      fbEl.textContent = 'どこにかくれていたかな？';
      fbEl.style.color = '#7a5c44';
      audio.playPop();
    }, cfg.showMs);
  }

  startRound();

  return {
    destroy() {
      destroyed = true;
      timers.forEach((id) => clearTimeout(id));
    },
  };
}
