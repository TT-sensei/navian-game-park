import { audio } from '../audio';
import { getNaviansForMiniGame, MiniGameCallbacks, MiniGameInstance, renderNavianCheerChip, spawnRoundBurst, spawnTapSparkle } from './minigame-runner';

export function startIslandMirror(
  container: HTMLElement,
  level: number,
  practice: boolean,
  cb: MiniGameCallbacks
): MiniGameInstance {
  let destroyed = false;
  const timers: number[] = [];

  const configs = [
    { cols: 3, rows: 3, count: 3, mirror: false, rounds: 3 },
    { cols: 3, rows: 3, count: 4, mirror: false, rounds: 3 },
    { cols: 3, rows: 3, count: 3, mirror: true, rounds: 3 },
    { cols: 4, rows: 3, count: 4, mirror: true, rounds: 4 },
    { cols: 4, rows: 4, count: 5, mirror: true, rounds: 4 },
  ];
  const cfg = practice
    ? { cols: 3, rows: 3, count: 3, mirror: false, rounds: 2 }
    : configs[Math.min(4, Math.max(0, level - 1))];

  const islandNavians = getNaviansForMiniGame('ugokasu');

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
    cb.onStatus(`だい ${round + 1} もん / ${cfg.rounds}`);
    const visitor = islandNavians[round % islandNavians.length];
    const total = cfg.cols * cfg.rows;
    const indices = Array.from({ length: total }, (_, i) => i);
    for (let i = indices.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [indices[i], indices[j]] = [indices[j], indices[i]];
    }
    const leftSet = new Set(indices.slice(0, cfg.count));

    // Expected cells on right board
    const expectedSet = new Set<number>();
    leftSet.forEach((idx) => {
      const r = Math.floor(idx / cfg.cols);
      const c = idx % cfg.cols;
      const targetC = cfg.mirror ? cfg.cols - 1 - c : c;
      expectedSet.add(r * cfg.cols + targetC);
    });

    const playerSet = new Set<number>();
    let locked = false;
    let mistakes = 0;

    const emojiSize = cfg.cols >= 4 ? 26 : 32;
    const navianSpotHtml = `<span style="font-size:${emojiSize}px;line-height:1;" title="${visitor.name}">${visitor.emoji}</span>`;
    const modeTitle = cfg.mirror
      ? `🪞 かがみの川！左の島と「左右はんたい」の場所に ${visitor.emoji}${visitor.name} をおこう！`
      : `🏝️ おてほんの島を見て、おなじ場所に ${visitor.emoji}${visitor.name} をおこう！`;

    container.innerHTML = `
      <div class="mg-prompt-banner">${modeTitle}</div>
      ${renderNavianCheerChip(visitor, cfg.mirror ? 'かがみにうつった場所にならべてね！' : 'おてほんと同じ場所にタップでおいてね！')}
      <div class="mirror-wrap" style="--cols:${cfg.cols};--rows:${cfg.rows};">
        <div class="mirror-island">
          <div class="sd-label">🏝️ おてほんの島</div>
          <div class="mirror-grid" id="mir-left" style="grid-template-columns: repeat(${cfg.cols}, 1fr);"></div>
        </div>
        <div class="mirror-divider">${cfg.mirror ? '🪞<br>か<br>が<br>み' : '➡️'}</div>
        <div class="mirror-island mirror-island-right">
          <div class="sd-label">${visitor.emoji} あなたの島</div>
          <div class="mirror-grid" id="mir-right" style="grid-template-columns: repeat(${cfg.cols}, 1fr);"></div>
        </div>
      </div>
      <div style="margin-top:10px;display:flex;gap:10px;align-items:center;justify-content:center;">
        <button type="button" class="btn btn-emerald" id="mir-check">✨ これでOK！</button>
      </div>
      <div class="mg-feedback" id="mir-fb">右のマスをタップして ${visitor.emoji} を ${cfg.count} つ おこう！</div>
    `;

    const leftEl = container.querySelector('#mir-left') as HTMLElement;
    const rightEl = container.querySelector('#mir-right') as HTMLElement;
    const fbEl = container.querySelector('#mir-fb') as HTMLElement;

    for (let i = 0; i < total; i++) {
      const div = document.createElement('div');
      div.className = 'mirror-cell' + (leftSet.has(i) ? ' has-flower' : '');
      div.innerHTML = leftSet.has(i) ? navianSpotHtml : '';
      leftEl.appendChild(div);
    }

    const rightCells: HTMLButtonElement[] = [];
    for (let i = 0; i < total; i++) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'mirror-cell mirror-cell-btn';
      btn.addEventListener('click', () => {
        if (destroyed || locked) return;
        audio.playPop();
        if (playerSet.has(i)) {
          playerSet.delete(i);
          btn.classList.remove('has-flower');
          btn.innerHTML = '';
        } else {
          playerSet.add(i);
          btn.classList.add('has-flower');
          btn.innerHTML = navianSpotHtml;
        }
        fbEl.textContent = `いま ${playerSet.size} / ${cfg.count} ひき おいているよ！`;
        fbEl.style.color = '#7a5c44';
      });
      rightEl.appendChild(btn);
      rightCells.push(btn);
    }

    container.querySelector('#mir-check')?.addEventListener('click', () => {
      if (destroyed || locked) return;
      let match = playerSet.size === expectedSet.size;
      if (match) {
        expectedSet.forEach((idx) => {
          if (!playerSet.has(idx)) match = false;
        });
      }

      if (match) {
        locked = true;
        score += Math.max(10, 20 - mistakes * 3);
        audio.playCorrect();
        rightCells.forEach((btn, idx) => {
          if (expectedSet.has(idx)) btn.classList.add('lit');
        });
        spawnTapSparkle(rightEl, `${visitor.emoji} ぴったり！✨`, 'ok');
        spawnRoundBurst(container, visitor.emoji);
        fbEl.textContent = `${visitor.emoji} ぴったり！楽しいナビアンの島ができたよ！✨`;
        fbEl.style.color = '#2a8551';
        round++;
        if (round >= cfg.rounds) {
          schedule(() => cb.onComplete(score, maxScore), 780);
        } else {
          schedule(() => startRound(), 980);
        }
      } else {
        mistakes++;
        audio.playWrong();
        spawnTapSparkle(rightEl, 'おしい♪', 'miss');
        fbEl.textContent = cfg.mirror
          ? 'おしい！かがみの川に近い列と遠い列をたしかめてみよう♪'
          : 'おしい！左の島と同じたて・よこの場所かな？もういちど確認しよう♪';
        fbEl.style.color = '#c24545';
      }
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
