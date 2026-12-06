import { audio } from '../audio';
import { NAVIANS } from '../data/monsters';
import { MiniGameCallbacks, MiniGameInstance, spawnRoundBurst, spawnTapSparkle } from './minigame-runner';

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function startHideAndSeek(
  container: HTMLElement,
  level: number,
  practice: boolean,
  cb: MiniGameCallbacks
): MiniGameInstance {
  let destroyed = false;
  const timers: number[] = [];

  const configs = [
    { cols: 3, total: 6, targets: 1, rounds: 3, bushCover: false, flipRandom: false },
    { cols: 3, total: 9, targets: 1, rounds: 3, bushCover: false, flipRandom: false },
    { cols: 4, total: 12, targets: 1, rounds: 4, bushCover: true, flipRandom: false },
    { cols: 4, total: 12, targets: 2, rounds: 4, bushCover: true, flipRandom: false },
    { cols: 4, total: 16, targets: 2, rounds: 4, bushCover: true, flipRandom: true },
  ];
  const cfg = practice
    ? { cols: 3, total: 6, targets: 1, rounds: 2, bushCover: false, flipRandom: false }
    : configs[Math.min(4, Math.max(0, level - 1))];

  let round = 0;
  let score = 0;
  let mistakes = 0;
  const maxScore = cfg.rounds * 20;

  const schedule = (fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      if (!destroyed) fn();
    }, ms);
    timers.push(id);
  };

  function startRound() {
    cb.onStatus(`だい ${round + 1} もん / ${cfg.rounds}`);

    const pool = shuffle(NAVIANS);
    const targetNavian = pool[0];
    const decoys = pool.slice(1);

    const cells: Array<{ navian: typeof targetNavian; isTarget: boolean }> = [];
    for (let i = 0; i < cfg.targets; i++) {
      cells.push({ navian: targetNavian, isTarget: true });
    }
    while (cells.length < cfg.total) {
      const d = decoys[Math.floor(Math.random() * decoys.length)];
      cells.push({ navian: d, isTarget: false });
    }
    const board = shuffle(cells);
    let found = 0;
    let locked = false;

    container.innerHTML = `
      <div class="mg-prompt-banner">
        <span>このナビアンを ${cfg.targets}ひき さがそう！</span>
        <span class="hs-target-chip">
          <span style="font-size:24px;">${targetNavian.emoji}</span>
          <img src="${targetNavian.uiIcon}" alt="${targetNavian.name}">
          <span>${targetNavian.name}</span>
        </span>
      </div>
      <div class="hs-board" style="grid-template-columns: repeat(${cfg.cols}, 1fr);--cols:${cfg.cols};--rows:${Math.ceil(cfg.total / cfg.cols)};"></div>
      <div class="mg-feedback" id="hs-fb">しげみの中をよく見てタップしてね！</div>
    `;

    const boardEl = container.querySelector('.hs-board') as HTMLElement;
    const fbEl = container.querySelector('#hs-fb') as HTMLElement;

    board.forEach((cell) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'hs-cell';
      const flip = cfg.flipRandom && Math.random() < 0.5 ? -1 : 1;
      const tilt = cfg.flipRandom ? Math.round((Math.random() - 0.5) * 24) : 0;
      const showLeaf = cfg.bushCover && Math.random() < 0.65;

      btn.innerHTML = `
        <span class="hs-emoji-badge" aria-hidden="true">${cell.navian.emoji}</span>
        <img class="hs-sprite" src="${cell.navian.uiIcon}" alt="${cell.navian.name}"
          style="transform: scaleX(${flip}) rotate(${tilt}deg);">
        ${showLeaf ? `<span class="hs-bush" aria-hidden="true">🌿</span>` : ''}
      `;

      btn.addEventListener('click', () => {
        if (destroyed || locked || btn.classList.contains('found')) return;
        if (cell.isTarget) {
          btn.classList.add('found');
          found++;
          audio.playCorrect();
          spawnTapSparkle(btn, `${targetNavian.emoji} みつけた！✨`, 'ok');
          if (found >= cfg.targets) {
            locked = true;
            score += Math.max(10, 20 - mistakes * 2);
            mistakes = 0;
            spawnRoundBurst(container, targetNavian.emoji);
            fbEl.textContent = `${targetNavian.emoji} みーつけた！${targetNavian.name}がよろこんでるよ！✨`;
            fbEl.style.color = '#2a8551';
            round++;
            if (round >= cfg.rounds) {
              schedule(() => cb.onComplete(score, maxScore), 720);
            } else {
              schedule(() => startRound(), 850);
            }
          } else {
            fbEl.textContent = `${targetNavian.emoji} やったね！あと ${cfg.targets - found} ひき！`;
            fbEl.style.color = '#2a8551';
          }
        } else {
          mistakes++;
          audio.playWrong();
          spawnTapSparkle(btn, `${cell.navian.emoji} ちがうよ`, 'miss');
          btn.classList.remove('wrong');
          void btn.offsetWidth;
          btn.classList.add('wrong');
          fbEl.textContent = `あれっ、${cell.navian.name}だったよ！もういちど探そう♪`;
          fbEl.style.color = '#c24545';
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
    },
  };
}
