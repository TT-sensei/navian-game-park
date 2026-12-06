import { audio } from '../audio';
import { getNaviansForMiniGame, MiniGameCallbacks, MiniGameInstance, renderNavianCheerChip, spawnRoundBurst, spawnTapSparkle } from './minigame-runner';

type CellCoord = [number, number]; // [row, col]

// Asymmetric polyominoes so orientation is unmistakable
const SHAPES_LV1: CellCoord[][] = [
  [[0, 0], [1, 0], [1, 1]], // L-3
  [[0, 1], [1, 0], [1, 1]], // J-3
];

const SHAPES_LV2: CellCoord[][] = [
  [[0, 0], [1, 0], [2, 0], [2, 1]], // L-4
  [[0, 1], [1, 1], [2, 1], [2, 0]], // J-4
  [[0, 0], [0, 1], [1, 1], [1, 2]], // S-4
  [[0, 0], [1, 0], [1, 1], [2, 0]], // T-4
];

const SHAPES_LV3: CellCoord[][] = [
  [[0, 0], [1, 0], [2, 0], [2, 1], [1, 1]], // P-5
  [[0, 0], [1, 0], [1, 1], [2, 1], [2, 2]], // W-5
  [[0, 1], [1, 0], [1, 1], [1, 2], [2, 0]], // F-5
  [[0, 0], [0, 1], [1, 1], [2, 1], [2, 2]], // Z-5
  [[0, 0], [1, 0], [2, 0], [3, 0], [2, 1]], // Y-5
];

const SHAPES_LV5: CellCoord[][] = [
  [[0, 0], [1, 0], [2, 0], [2, 1], [2, 2], [1, 2]], // U+1
  [[0, 0], [0, 1], [1, 1], [1, 2], [2, 2], [2, 1]], // stepped 6
  [[0, 1], [1, 0], [1, 1], [2, 1], [3, 1], [3, 2]], // tall 6
  [[0, 0], [1, 0], [1, 1], [1, 2], [2, 2], [0, 2]], // hook 6
];

const PIECE_COLORS = ['#4cb5f5', '#f58b42', '#4ec978', '#b07cf5', '#ff7aa8'];

function normalize(cells: CellCoord[]): CellCoord[] {
  const minR = Math.min(...cells.map((c) => c[0]));
  const minC = Math.min(...cells.map((c) => c[1]));
  return cells
    .map(([r, c]): CellCoord => [r - minR, c - minC])
    .sort((a, b) => (a[0] !== b[0] ? a[0] - b[0] : a[1] - b[1]));
}

function rotateCW(cells: CellCoord[]): CellCoord[] {
  const maxR = Math.max(...cells.map((c) => c[0]));
  return normalize(cells.map(([r, c]): CellCoord => [c, maxR - r]));
}

function flipH(cells: CellCoord[]): CellCoord[] {
  const maxC = Math.max(...cells.map((c) => c[1]));
  return normalize(cells.map(([r, c]): CellCoord => [r, maxC - c]));
}

function shapeKey(cells: CellCoord[]): string {
  return normalize(cells)
    .map(([r, c]) => `${r},${c}`)
    .join(';');
}

function renderPolySvg(cells: CellCoord[], fill: string, stroke: string, isSilhouette = false): string {
  const norm = normalize(cells);
  const maxR = Math.max(...norm.map((c) => c[0]));
  const maxC = Math.max(...norm.map((c) => c[1]));
  const rows = maxR + 1;
  const cols = maxC + 1;
  const cell = 30;
  const pad = 12;
  const gridDim = 4;
  const svgW = gridDim * cell + pad * 2;
  const svgH = gridDim * cell + pad * 2;
  const offX = pad + ((gridDim - cols) * cell) / 2;
  const offY = pad + ((gridDim - rows) * cell) / 2;

  const rects = norm
    .map(([r, c]) => {
      const x = offX + c * cell;
      const y = offY + r * cell;
      return `<rect x="${x + 2}" y="${y + 2}" width="${cell - 4}" height="${cell - 4}" rx="6" fill="${fill}" stroke="${stroke}" stroke-width="3"/>${
        isSilhouette
          ? ''
          : `<rect x="${x + 7}" y="${y + 7}" width="8" height="5" rx="2.5" fill="rgba(255,255,255,0.4)"/>`
      }`;
    })
    .join('');

  return `<svg width="${svgW}" height="${svgH}" viewBox="0 0 ${svgW} ${svgH}">${rects}</svg>`;
}

export function startSpinSilhouette(
  container: HTMLElement,
  level: number,
  practice: boolean,
  cb: MiniGameCallbacks
): MiniGameInstance {
  let destroyed = false;
  const timers: number[] = [];

  const configs = [
    { rounds: 4, pool: SHAPES_LV1, allowFlip: false },
    { rounds: 4, pool: SHAPES_LV2, allowFlip: false },
    { rounds: 5, pool: SHAPES_LV3, allowFlip: false },
    { rounds: 5, pool: [...SHAPES_LV2, ...SHAPES_LV3], allowFlip: true },
    { rounds: 6, pool: SHAPES_LV5, allowFlip: true },
  ];
  const cfg = practice
    ? { rounds: 2, pool: SHAPES_LV1, allowFlip: false }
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
    const pilot = islandNavians[round % islandNavians.length];

    const base = normalize(cfg.pool[Math.floor(Math.random() * cfg.pool.length)]);
    let target = base;
    const tRots = Math.floor(Math.random() * 4);
    for (let i = 0; i < tRots; i++) target = rotateCW(target);
    if (cfg.allowFlip && Math.random() < 0.55) {
      target = flipH(target);
    }

    // Start player piece in a guaranteed DIFFERENT orientation
    let current = base;
    for (let attempt = 0; attempt < 8; attempt++) {
      let cand = base;
      const r = 1 + Math.floor(Math.random() * 3);
      for (let i = 0; i < r; i++) cand = rotateCW(cand);
      if (cfg.allowFlip && Math.random() < 0.5) cand = flipH(cand);
      if (shapeKey(cand) !== shapeKey(target)) {
        current = cand;
        break;
      }
    }
    if (shapeKey(current) === shapeKey(target)) {
      current = rotateCW(target);
    }

    const color = PIECE_COLORS[round % PIECE_COLORS.length];
    let locked = false;
    let mistakes = 0;

    container.innerHTML = `
      <div class="mg-prompt-banner">ピースを動かして、おてほんのシルエットと同じ向きにしよう！</div>
      ${renderNavianCheerChip(pilot, 'くるっと回して、ぼくのブロックをはめてみよう！', 'spin-navian')}
      <div class="spin-arena">
        <div class="spin-box">
          <div class="spin-box-label">🎯 おてほんシルエット</div>
          <div class="spin-svg-wrap" id="spin-target">${renderPolySvg(target, '#6b8ba4', '#39556b', true)}</div>
        </div>
        <div class="spin-arrow">⬅️</div>
        <div class="spin-box spin-box-player">
          <div class="spin-box-label">${pilot.emoji} ${pilot.name}のピース</div>
          <div class="spin-svg-wrap" id="spin-player"></div>
        </div>
      </div>
      <div class="spin-controls">
        <button type="button" class="btn btn-sky" id="btn-rot-l">↺ 左へ回す</button>
        <button type="button" class="btn btn-sky" id="btn-rot-r">↻ 右へ回す</button>
        ${cfg.allowFlip ? `<button type="button" class="btn btn-violet" id="btn-flip">⇄ ひっくり返す</button>` : ''}
        <button type="button" class="btn btn-emerald" id="btn-fit">✨ はめる！</button>
      </div>
      <div class="mg-feedback" id="spin-fb">向きを合わせたら「はめる！」を押してね♪</div>
    `;

    const playerEl = container.querySelector('#spin-player') as HTMLElement;
    const targetEl = container.querySelector('#spin-target') as HTMLElement;
    const fbEl = container.querySelector('#spin-fb') as HTMLElement;
    const cheerEl = container.querySelector('#spin-navian') as HTMLElement;
    const cheerLine = cheerEl.querySelector('.mg-navian-line') as HTMLElement;

    const bouncePilot = (line: string) => {
      cheerLine.innerHTML = `<strong>${pilot.name}：</strong>${line}`;
      cheerEl.classList.remove('hop');
      void cheerEl.offsetWidth;
      cheerEl.classList.add('hop');
    };

    const drawPlayer = () => {
      playerEl.innerHTML = renderPolySvg(current, color, '#4a321f', false);
    };
    drawPlayer();

    container.querySelector('#btn-rot-r')?.addEventListener('click', () => {
      if (destroyed || locked) return;
      current = rotateCW(current);
      audio.playPop();
      drawPlayer();
      bouncePilot('みぎに くるっ！いい感じだよ♪');
    });

    container.querySelector('#btn-rot-l')?.addEventListener('click', () => {
      if (destroyed || locked) return;
      current = rotateCW(rotateCW(rotateCW(current)));
      audio.playPop();
      drawPlayer();
      bouncePilot('ひだりに くるっ！もうすぐかな？');
    });

    container.querySelector('#btn-flip')?.addEventListener('click', () => {
      if (destroyed || locked) return;
      current = flipH(current);
      audio.playPop();
      drawPlayer();
      bouncePilot('パタッと ひっくり返ったよ！');
    });

    container.querySelector('#btn-fit')?.addEventListener('click', () => {
      if (destroyed || locked) return;
      if (shapeKey(current) === shapeKey(target)) {
        locked = true;
        score += Math.max(10, 20 - mistakes * 3);
        audio.playCorrect();
        targetEl.innerHTML = renderPolySvg(target, color, '#2a8551', false);
        spawnTapSparkle(targetEl, `${pilot.emoji} ぴったり！✨`, 'ok');
        spawnRoundBurst(container, pilot.emoji);
        fbEl.textContent = `${pilot.emoji} ぴったりはまったよー！すごい！✨`;
        fbEl.style.color = '#2a8551';
        bouncePilot('やったー！ぴったりフィットだ！✨');
        round++;
        if (round >= cfg.rounds) {
          schedule(() => cb.onComplete(score, maxScore), 760);
        } else {
          schedule(() => startRound(), 950);
        }
      } else {
        mistakes++;
        audio.playWrong();
        spawnTapSparkle(playerEl, 'おしい♪', 'miss');
        fbEl.textContent = cfg.allowFlip
          ? 'まだ少し向きがちがうよ！回したりひっくり返してみよう♪'
          : 'まだ少し向きがちがうよ！もうすこし回してみよう♪';
        fbEl.style.color = '#c24545';
        bouncePilot('あとすこし！もういちど回転させてみてね♪');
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
