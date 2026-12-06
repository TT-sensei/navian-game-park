import { audio } from '../audio';
import { getNaviansForMiniGame, MiniGameCallbacks, MiniGameInstance, renderNavianCheerChip, setCheerChip, spawnRoundBurst, spawnTapSparkle } from './minigame-runner';
import { renderNavianSvg } from './navian-svg';

// ⑩ かがみと回転 (v2): placement mode (navian-mirror + island-mirror "same" intro + big boards)
// and くるくる mode (spin-silhouette polyomino rotate/flip) in one game.
// Lv.1 starts with "same place" reproduction using catalog images; mirror/rotation use SVG
// (track 2) because the figure itself must flip; the pilot Navian (catalog) always cheers beside.

type PlaceMode = 'same' | 'lr' | 'ud' | 'rot90';
type RoundKind = 'place' | 'spin';

interface RoundSpec {
  kind: RoundKind;
  placeMode?: PlaceMode;
  size?: number;
  count?: number;
  spinPool?: 's3' | 's4' | 's5' | 's6';
  allowFlip?: boolean;
}

const LEVELS: RoundSpec[][] = [
  [
    { kind: 'place', placeMode: 'same', size: 3, count: 3 },
    { kind: 'place', placeMode: 'same', size: 3, count: 3 },
    { kind: 'place', placeMode: 'same', size: 3, count: 4 },
  ],
  [
    { kind: 'place', placeMode: 'lr', size: 3, count: 3 },
    { kind: 'place', placeMode: 'lr', size: 3, count: 3 },
    { kind: 'place', placeMode: 'lr', size: 3, count: 3 },
  ],
  [
    { kind: 'place', placeMode: 'ud', size: 3, count: 3 },
    { kind: 'spin', spinPool: 's3', allowFlip: false },
    { kind: 'place', placeMode: 'ud', size: 3, count: 3 },
  ],
  [
    { kind: 'place', placeMode: 'lr', size: 4, count: 4 },
    { kind: 'spin', spinPool: 's4', allowFlip: true },
    { kind: 'place', placeMode: 'lr', size: 4, count: 4 },
    { kind: 'spin', spinPool: 's5', allowFlip: true },
  ],
  [
    { kind: 'place', placeMode: 'rot90', size: 3, count: 3 },
    { kind: 'spin', spinPool: 's6', allowFlip: true },
    { kind: 'place', placeMode: 'rot90', size: 3, count: 3 },
    { kind: 'spin', spinPool: 's6', allowFlip: true },
  ],
];

// ---- polyomino helpers (ported from spin-silhouette.ts) ----
type CellCoord = [number, number];
const SPIN_POOLS: Record<string, CellCoord[][]> = {
  s3: [
    [[0, 0], [1, 0], [1, 1]],
    [[0, 1], [1, 0], [1, 1]],
  ],
  s4: [
    [[0, 0], [1, 0], [2, 0], [2, 1]],
    [[0, 1], [1, 1], [2, 1], [2, 0]],
    [[0, 0], [0, 1], [1, 1], [1, 2]],
    [[0, 0], [1, 0], [1, 1], [2, 0]],
  ],
  s5: [
    [[0, 0], [1, 0], [2, 0], [2, 1], [1, 1]],
    [[0, 0], [1, 0], [1, 1], [2, 1], [2, 2]],
    [[0, 1], [1, 0], [1, 1], [1, 2], [2, 0]],
    [[0, 0], [0, 1], [1, 1], [2, 1], [2, 2]],
  ],
  s6: [
    [[0, 0], [1, 0], [2, 0], [2, 1], [2, 2], [1, 2]],
    [[0, 0], [0, 1], [1, 1], [1, 2], [2, 2], [2, 1]],
    [[0, 1], [1, 0], [1, 1], [2, 1], [3, 1], [3, 2]],
    [[0, 0], [1, 0], [1, 1], [1, 2], [2, 2], [0, 2]],
  ],
};
const PIECE_COLORS = ['#4cb5f5', '#f58b42', '#4ec978', '#b07cf5', '#ff7aa8'];

function normalizeCells(cells: CellCoord[]): CellCoord[] {
  const minR = Math.min(...cells.map((c) => c[0]));
  const minC = Math.min(...cells.map((c) => c[1]));
  return cells.map(([r, c]): CellCoord => [r - minR, c - minC]).sort((a, b) => (a[0] !== b[0] ? a[0] - b[0] : a[1] - b[1]));
}
function rotateCW(cells: CellCoord[]): CellCoord[] {
  const maxR = Math.max(...cells.map((c) => c[0]));
  return normalizeCells(cells.map(([r, c]): CellCoord => [c, maxR - r]));
}
function flipH(cells: CellCoord[]): CellCoord[] {
  const maxC = Math.max(...cells.map((c) => c[1]));
  return normalizeCells(cells.map(([r, c]): CellCoord => [r, maxC - c]));
}
function shapeKey(cells: CellCoord[]): string {
  return normalizeCells(cells).map(([r, c]) => `${r},${c}`).join(';');
}
function renderPolySvg(cells: CellCoord[], fill: string, stroke: string, isSilhouette = false): string {
  const norm = normalizeCells(cells);
  const rows = Math.max(...norm.map((c) => c[0])) + 1;
  const cols = Math.max(...norm.map((c) => c[1])) + 1;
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
      return `<rect x="${x + 2}" y="${y + 2}" width="${cell - 4}" height="${cell - 4}" rx="6" fill="${fill}" stroke="${stroke}" stroke-width="3"/>${isSilhouette ? '' : `<rect x="${x + 7}" y="${y + 7}" width="8" height="5" rx="2.5" fill="rgba(255,255,255,0.4)"/>`}`;
    })
    .join('');
  return `<svg width="${svgW}" height="${svgH}" viewBox="0 0 ${svgW} ${svgH}">${rects}</svg>`;
}

export function startNavianMirror(
  container: HTMLElement,
  level: number,
  practice: boolean,
  cb: MiniGameCallbacks
): MiniGameInstance {
  let destroyed = false;
  const timers: number[] = [];
  const rounds: RoundSpec[] = practice
    ? [
        { kind: 'place', placeMode: 'same', size: 3, count: 3 },
        { kind: 'place', placeMode: 'lr', size: 3, count: 2 },
      ]
    : LEVELS[Math.min(4, Math.max(0, level - 1))];

  const island = getNaviansForMiniGame('ugokasu');
  let round = 0;
  let score = 0;
  let mistakes = 0;
  const maxScore = rounds.length * 25;

  const schedule = (fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      if (!destroyed) fn();
    }, ms);
    timers.push(id);
  };

  const finishRound = (delay = 1000) => {
    mistakes = 0;
    round++;
    schedule(() => (round >= rounds.length ? cb.onComplete(score, maxScore) : startRound()), delay);
  };

  function transformIndex(idx: number, size: number, mode: PlaceMode): number {
    const r = Math.floor(idx / size);
    const c = idx % size;
    if (mode === 'same') return idx;
    if (mode === 'lr') return r * size + (size - 1 - c);
    if (mode === 'ud') return (size - 1 - r) * size + c;
    return c * size + (size - 1 - r); // rot90 clockwise
  }

  function startPlaceRound(spec: RoundSpec) {
    const size = spec.size ?? 3;
    const count = spec.count ?? 3;
    const mode = spec.placeMode ?? 'lr';
    const visitor = island[round % island.length];
    const total = size * size;
    const indices = Array.from({ length: total }, (_, i) => i).sort(() => Math.random() - 0.5);
    const leftSet = new Set<number>(indices.slice(0, count));
    const expectedSet = new Set<number>();
    leftSet.forEach((idx) => expectedSet.add(transformIndex(idx, size, mode)));
    const playerSet = new Set<number>();
    let locked = false;

    const meta: Record<PlaceMode, { title: string; divider: string; hint: string; cheer: string }> = {
      same: {
        title: `🏝️ おてほんの島と「おなじ場所」に ${visitor.name} をおこう！`,
        divider: '➡️<br>お<br>な<br>じ',
        hint: 'たてと よこの場所を、おてほんと見くらべてみよう♪',
        cheer: 'おなじ場所に おいてね！ぼくも応援してるよ！',
      },
      lr: {
        title: `🪞 左右かがみ！「左右はんたい」の場所に ${visitor.name} をおこう！`,
        divider: '🪞<br>左<br>右',
        hint: 'かがみに近い列は近く、遠い列は遠くにおくとピッタリになるよ！',
        cheer: 'かがみに映った場所はどこかな？いっしょに考えよう！',
      },
      ud: {
        title: `🪞 上下かがみ！「上下はんたい」の場所に ${visitor.name} をおこう！`,
        divider: '🪞<br>上<br>下',
        hint: 'いちばん上の行は いちばん下の行にうつるよ！',
        cheer: '上下が反対になるよ！頭の中でパタッと返してみて♪',
      },
      rot90: {
        title: `🔄 90ど回転！島を「みぎにくるっと回した」場所に ${visitor.name} をおこう！`,
        divider: '🔄<br>90°',
        hint: '上の行が右の列にくるように、頭の中でくるっと回してみよう！',
        cheer: 'くるっと回すと どこへ行くかな？わくわく！',
      },
    };
    const m = meta[mode];
    const svgSize = size >= 4 ? 42 : 52;
    const useImage = mode === 'same';
    const tileHtml = useImage
      ? `<img class="placed-img" src="${visitor.uiIcon}" alt="${visitor.name}">`
      : renderNavianSvg(visitor.traits, {
          size: svgSize,
          flipX: mode === 'lr',
          flipY: mode === 'ud',
          rotateDeg: mode === 'rot90' ? 90 : 0,
          anim: 'idle',
        });
    const leftTileHtml = useImage
      ? `<img class="placed-img" src="${visitor.uiIcon}" alt="${visitor.name}">`
      : renderNavianSvg(visitor.traits, { size: svgSize, anim: 'idle' });

    container.innerHTML = `
      <div class="mg-prompt-banner">${m.title}</div>
      ${renderNavianCheerChip(visitor, m.cheer, 'km-cheer')}
      <div class="mirror-wrap" style="--cols:${size};--rows:${size};">
        <div class="mirror-island">
          <div class="sd-label">🏝️ おてほん</div>
          <div class="mirror-grid" id="km-left" style="grid-template-columns: repeat(${size}, 1fr);"></div>
        </div>
        <div class="mirror-divider">${m.divider}</div>
        <div class="mirror-island mirror-island-right">
          <div class="sd-label">✨ あなたの島</div>
          <div class="mirror-grid" id="km-right" style="grid-template-columns: repeat(${size}, 1fr);"></div>
        </div>
      </div>
      <div style="margin-top:10px;display:flex;gap:10px;justify-content:center;">
        <button type="button" class="btn btn-cream btn-sm" id="km-clear">↩ クリア</button>
        <button type="button" class="btn btn-emerald" id="km-check">✨ これでOK！</button>
      </div>
      <div class="mg-feedback" id="km-fb">右のマスをタップして ${visitor.name} を ${count}ひき ならべよう！</div>
    `;

    const leftEl = container.querySelector('#km-left') as HTMLElement;
    const rightEl = container.querySelector('#km-right') as HTMLElement;
    const fbEl = container.querySelector('#km-fb') as HTMLElement;
    const cheerEl = container.querySelector('#km-cheer') as HTMLElement;

    for (let i = 0; i < total; i++) {
      const div = document.createElement('div');
      div.className = 'mirror-cell' + (leftSet.has(i) ? ' has-flower' : '');
      div.innerHTML = leftSet.has(i) ? leftTileHtml : '';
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
        btn.classList.remove('wrong');
        if (playerSet.has(i)) {
          playerSet.delete(i);
          btn.classList.remove('has-flower');
          btn.innerHTML = '';
        } else {
          playerSet.add(i);
          btn.classList.add('has-flower');
          btn.innerHTML = tileHtml;
        }
        fbEl.textContent = `いま ${playerSet.size} / ${count} ひき おいているよ！そろったら「これでOK！」を押してね♪`;
        fbEl.style.color = '#7a5c44';
      });
      rightEl.appendChild(btn);
      rightCells.push(btn);
    }

    container.querySelector('#km-clear')?.addEventListener('click', () => {
      if (destroyed || locked) return;
      audio.playPop();
      playerSet.clear();
      rightCells.forEach((b) => {
        b.classList.remove('has-flower', 'wrong');
        b.innerHTML = '';
      });
      fbEl.textContent = 'やりなおしたよ！もういちどならべてみよう♪';
      fbEl.style.color = '#7a5c44';
    });

    container.querySelector('#km-check')?.addEventListener('click', () => {
      if (destroyed || locked) return;
      const isMatch = playerSet.size === expectedSet.size && [...expectedSet].every((idx) => playerSet.has(idx));
      if (isMatch) {
        locked = true;
        score += Math.max(12, 25 - mistakes * 4);
        audio.playCorrect();
        audio.playNavianCry(visitor.traits.soundType);
        rightCells.forEach((b, idx) => {
          if (expectedSet.has(idx)) b.classList.add('lit');
        });
        spawnTapSparkle(rightEl, '🪞 ぴったり！✨', 'ok');
        spawnRoundBurst(container, visitor.emoji);
        fbEl.textContent = 'パーフェクト！おてほんとピッタリそろったよ！✨';
        fbEl.style.color = '#2a8551';
        setCheerChip(cheerEl, visitor, 'やったー！ピッタリそろったね！すごい！✨');
        finishRound(1050);
      } else {
        mistakes++;
        audio.playWrong();
        rightCells.forEach((b, idx) => {
          if (playerSet.has(idx) && !expectedSet.has(idx)) b.classList.add('wrong');
        });
        spawnTapSparkle(rightEl, 'ヒント！', 'miss');
        fbEl.textContent = `💡 おしい！${m.hint}`;
        fbEl.style.color = '#c24545';
        setCheerChip(cheerEl, visitor, 'あとすこし！おてほんと見くらべてみよう♪');
      }
    });
  }

  function startSpinRound(spec: RoundSpec) {
    const pilot = island[round % island.length];
    const pool = SPIN_POOLS[spec.spinPool ?? 's3'];
    const allowFlip = spec.allowFlip ?? false;
    const base = normalizeCells(pool[Math.floor(Math.random() * pool.length)]);
    let target = base;
    const tRots = Math.floor(Math.random() * 4);
    for (let i = 0; i < tRots; i++) target = rotateCW(target);
    if (allowFlip && Math.random() < 0.55) target = flipH(target);
    let current = base;
    for (let attempt = 0; attempt < 8; attempt++) {
      let cand = base;
      const r = 1 + Math.floor(Math.random() * 3);
      for (let i = 0; i < r; i++) cand = rotateCW(cand);
      if (allowFlip && Math.random() < 0.5) cand = flipH(cand);
      if (shapeKey(cand) !== shapeKey(target)) {
        current = cand;
        break;
      }
    }
    if (shapeKey(current) === shapeKey(target)) current = rotateCW(target);
    const color = PIECE_COLORS[round % PIECE_COLORS.length];
    let locked = false;

    container.innerHTML = `
      <div class="mg-prompt-banner">🌀 くるくるモード！ピースを回して、おてほんの影と同じ向きにしよう！</div>
      ${renderNavianCheerChip(pilot, 'くるっと回して、ぼくのピースをはめてみよう！', 'km-cheer')}
      <div class="spin-arena">
        <div class="spin-box">
          <div class="spin-box-label">🎯 おてほんの影</div>
          <div class="spin-svg-wrap" id="km-target">${renderPolySvg(target, '#6b8ba4', '#39556b', true)}</div>
        </div>
        <div class="spin-arrow">⬅️</div>
        <div class="spin-box spin-box-player">
          <div class="spin-box-label">${pilot.emoji} ${pilot.name}のピース</div>
          <div class="spin-svg-wrap" id="km-player" style="position:relative;"></div>
        </div>
      </div>
      <div class="spin-controls">
        <button type="button" class="btn btn-sky" id="km-rot-l">↺ 左へ回す</button>
        <button type="button" class="btn btn-sky" id="km-rot-r">↻ 右へ回す</button>
        ${allowFlip ? `<button type="button" class="btn btn-violet" id="km-flip">⇄ ひっくり返す</button>` : ''}
        <button type="button" class="btn btn-emerald" id="km-fit">✨ はめる！</button>
      </div>
      <div class="mg-feedback" id="km-fb">向きを合わせたら「はめる！」を押してね♪</div>
    `;

    const playerEl = container.querySelector('#km-player') as HTMLElement;
    const targetEl = container.querySelector('#km-target') as HTMLElement;
    const fbEl = container.querySelector('#km-fb') as HTMLElement;
    const cheerEl = container.querySelector('#km-cheer') as HTMLElement;

    const drawPlayer = () => {
      playerEl.innerHTML = `${renderPolySvg(current, color, '#4a321f', false)}<img class="km-face-overlay" src="${pilot.uiIcon}" alt="${pilot.name}">`;
    };
    drawPlayer();

    container.querySelector('#km-rot-r')?.addEventListener('click', () => {
      if (destroyed || locked) return;
      current = rotateCW(current);
      audio.playPop();
      drawPlayer();
      setCheerChip(cheerEl, pilot, 'みぎに くるっ！いい感じだよ♪');
    });
    container.querySelector('#km-rot-l')?.addEventListener('click', () => {
      if (destroyed || locked) return;
      current = rotateCW(rotateCW(rotateCW(current)));
      audio.playPop();
      drawPlayer();
      setCheerChip(cheerEl, pilot, 'ひだりに くるっ！もうすぐかな？');
    });
    container.querySelector('#km-flip')?.addEventListener('click', () => {
      if (destroyed || locked) return;
      current = flipH(current);
      audio.playPop();
      drawPlayer();
      setCheerChip(cheerEl, pilot, 'パタッと ひっくり返ったよ！');
    });
    container.querySelector('#km-fit')?.addEventListener('click', () => {
      if (destroyed || locked) return;
      if (shapeKey(current) === shapeKey(target)) {
        locked = true;
        score += Math.max(12, 25 - mistakes * 4);
        audio.playCorrect();
        targetEl.innerHTML = renderPolySvg(target, color, '#2a8551', false);
        spawnTapSparkle(targetEl, `${pilot.emoji} ぴったり！✨`, 'ok');
        spawnRoundBurst(container, pilot.emoji);
        fbEl.textContent = `${pilot.emoji} ぴったりはまったよー！すごい！✨`;
        fbEl.style.color = '#2a8551';
        setCheerChip(cheerEl, pilot, 'やったー！ぴったりフィットだ！✨');
        finishRound(1000);
      } else {
        mistakes++;
        audio.playWrong();
        spawnTapSparkle(playerEl, 'おしい♪', 'miss');
        fbEl.textContent = allowFlip
          ? 'まだ少し向きがちがうよ！回したり、ひっくり返したりしてみよう♪'
          : 'まだ少し向きがちがうよ！もうすこし回してみよう♪';
        fbEl.style.color = '#c24545';
        setCheerChip(cheerEl, pilot, 'あとすこし！影と見くらべてみてね♪');
      }
    });
  }

  function startRound() {
    if (destroyed) return;
    cb.onStatus(`だい ${round + 1} もん / ${rounds.length}`);
    const spec = rounds[round];
    if (spec.kind === 'spin') startSpinRound(spec);
    else startPlaceRound(spec);
  }

  startRound();

  return {
    destroy() {
      destroyed = true;
      timers.forEach((id) => clearTimeout(id));
    },
  };
}
