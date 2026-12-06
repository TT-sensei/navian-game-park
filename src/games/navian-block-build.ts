import { audio } from '../audio';
import { NAVIANS } from '../data/monsters';
import { getNaviansForMiniGame, MiniGameCallbacks, MiniGameInstance, renderNavianCheerChip, setCheerChip, spawnRoundBurst, spawnTapSparkle } from './minigame-runner';

interface BlockLevelConfig {
  size: number;
  maxH: number;
  showIsoHint: boolean;
  rounds: number;
  presets: number[][][];
}

// Target height grids [r][c] where r=0 is back, r=size-1 is front; c=0 is left, c=size-1 is right.
const PRESETS_LV1: number[][][] = [
  [
    [1, 0],
    [1, 1],
  ],
  [
    [2, 1],
    [1, 0],
  ],
  [
    [1, 2],
    [0, 1],
  ],
  [
    [2, 0],
    [1, 2],
  ],
];

const PRESETS_LV2: number[][][] = [
  [
    [0, 1, 0],
    [1, 2, 1],
    [0, 1, 0],
  ],
  [
    [2, 1, 0],
    [1, 1, 0],
    [0, 1, 2],
  ],
  [
    [1, 0, 2],
    [1, 2, 1],
    [0, 1, 0],
  ],
  [
    [0, 2, 1],
    [1, 1, 0],
    [2, 0, 0],
  ],
];

const PRESETS_LV3: number[][][] = [
  [
    [3, 1, 0],
    [2, 1, 0],
    [1, 2, 1],
  ],
  [
    [0, 3, 1],
    [1, 2, 0],
    [2, 1, 2],
  ],
  [
    [1, 0, 3],
    [2, 2, 1],
    [0, 1, 1],
  ],
  [
    [2, 3, 0],
    [1, 1, 2],
    [0, 1, 1],
  ],
];

const PRESETS_LV4: number[][][] = [
  // Hidden taller block behind front stack
  [
    [3, 2, 1],
    [1, 3, 0],
    [2, 1, 1],
  ],
  [
    [2, 3, 2],
    [0, 2, 1],
    [3, 1, 0],
  ],
  [
    [1, 3, 3],
    [2, 0, 2],
    [2, 1, 0],
  ],
  [
    [3, 1, 2],
    [2, 3, 1],
    [1, 2, 0],
  ],
];

const PRESETS_LV5: number[][][] = [
  [
    [3, 1, 0, 2],
    [2, 3, 1, 0],
    [1, 0, 2, 1],
    [0, 2, 1, 3],
  ],
  [
    [2, 3, 1, 0],
    [1, 2, 3, 1],
    [3, 0, 1, 2],
    [1, 1, 2, 0],
  ],
  [
    [0, 2, 3, 1],
    [2, 3, 1, 0],
    [1, 0, 2, 2],
    [3, 1, 0, 1],
  ],
  [
    [3, 2, 0, 1],
    [1, 3, 2, 0],
    [0, 1, 3, 2],
    [2, 0, 1, 1],
  ],
];

const LAYER_COLORS = [
  { top: '#ff9e7d', left: '#eb7452', right: '#cc5839' }, // z=0
  { top: '#ffe07d', left: '#f5b942', right: '#c98617' }, // z=1
  { top: '#85d0ff', left: '#4ba9e8', right: '#2b7bb3' }, // z=2
  { top: '#7ee6a6', left: '#44b574', right: '#2a8551' }, // z=3
];

function computeFrontProfile(grid: number[][]): number[] {
  const n = grid.length;
  const cols: number[] = Array(n).fill(0);
  for (let c = 0; c < n; c++) {
    let m = 0;
    for (let r = 0; r < n; r++) m = Math.max(m, grid[r][c]);
    cols[c] = m;
  }
  return cols;
}

function computeSideProfile(grid: number[][]): number[] {
  // Looking from the right side: left on diagram = front (r = n-1), right = back (r = 0)
  const n = grid.length;
  const prof: number[] = [];
  for (let r = n - 1; r >= 0; r--) {
    let m = 0;
    for (let c = 0; c < n; c++) m = Math.max(m, grid[r][c]);
    prof.push(m);
  }
  return prof;
}

function computeTopOccupied(grid: number[][]): boolean[][] {
  return grid.map((row) => row.map((h) => h > 0));
}

function arraysEqual(a: number[], b: number[]): boolean {
  return a.length === b.length && a.every((v, i) => v === b[i]);
}

function topEqual(a: boolean[][], b: boolean[][]): boolean {
  return a.every((row, r) => row.every((v, c) => v === b[r][c]));
}

export function startNavianBlockBuild(
  container: HTMLElement,
  level: number,
  practice: boolean,
  cb: MiniGameCallbacks
): MiniGameInstance {
  let destroyed = false;
  const timers: number[] = [];

  const configs: BlockLevelConfig[] = [
    { size: 2, maxH: 2, showIsoHint: true, rounds: 3, presets: PRESETS_LV1 },
    { size: 3, maxH: 2, showIsoHint: false, rounds: 3, presets: PRESETS_LV2 },
    { size: 3, maxH: 3, showIsoHint: false, rounds: 3, presets: PRESETS_LV3 },
    { size: 3, maxH: 3, showIsoHint: false, rounds: 4, presets: PRESETS_LV4 },
    { size: 4, maxH: 3, showIsoHint: false, rounds: 4, presets: PRESETS_LV5 },
  ];

  const cfg = practice
    ? { size: 2, maxH: 2, showIsoHint: true, rounds: 2, presets: PRESETS_LV1 }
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

  function renderProfileGridSvg(profile: number[], maxH: number, leftLbl: string, rightLbl: string): string {
    const n = profile.length;
    const cell = n >= 4 ? 18 : 22;
    const w = n * cell + 24;
    const h = maxH * cell + 28;
    let rects = '';
    for (let col = 0; col < n; col++) {
      const colH = profile[col];
      for (let lv = 0; lv < maxH; lv++) {
        const y = 6 + (maxH - 1 - lv) * cell;
        const x = 12 + col * cell;
        const filled = lv < colH;
        const fill = filled ? LAYER_COLORS[lv % LAYER_COLORS.length].left : '#f7efe0';
        rects += `<rect x="${x}" y="${y}" width="${cell - 2}" height="${cell - 2}" rx="3" fill="${fill}" stroke="#6b4e35" stroke-width="1.6"/>`;
      }
    }
    return `
      <svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" aria-hidden="true">
        ${rects}
        <text x="12" y="${h - 4}" font-size="10" font-weight="800" fill="#7a5c44">${leftLbl}</text>
        <text x="${w - 12}" y="${h - 4}" text-anchor="end" font-size="10" font-weight="800" fill="#7a5c44">${rightLbl}</text>
      </svg>
    `;
  }

  function renderTopViewSvg(grid: number[][], showNumbers: boolean): string {
    const n = grid.length;
    const cell = n >= 4 ? 18 : 22;
    const w = n * cell + 16;
    const h = n * cell + 26;
    let cells = '';
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        const x = 8 + c * cell;
        const y = 6 + r * cell;
        const val = grid[r][c];
        const fill = val > 0 ? '#ffd15c' : '#f7efe0';
        cells += `<rect x="${x}" y="${y}" width="${cell - 2}" height="${cell - 2}" rx="3" fill="${fill}" stroke="#6b4e35" stroke-width="1.6"/>`;
        if (showNumbers && val > 0) {
          cells += `<text x="${x + (cell - 2) / 2}" y="${y + cell * 0.68}" text-anchor="middle" font-size="11" font-weight="800" fill="#473221">${val}</text>`;
        }
      }
    }
    return `
      <svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" aria-hidden="true">
        ${cells}
        <text x="${w / 2}" y="${h - 3}" text-anchor="middle" font-size="10" font-weight="800" fill="#7a5c44">▼ まえ</text>
      </svg>
    `;
  }

  function renderIsoSvg(grid: number[][], maxH: number, interactive: boolean): string {
    const n = grid.length;
    const tw = n >= 4 ? 38 : 48; // half-width of diamond
    const th = Math.round(tw * 0.52); // half-height of diamond
    const bh = n >= 4 ? 22 : 28; // block vertical height
    const padTop = maxH * bh + 22;
    const cx = n * tw + 24;
    const svgW = n * tw * 2 + 48;
    const svgH = padTop + n * th * 2 + 24;

    const toPt = (r: number, c: number, z: number): [number, number] => {
      const x = cx + (c - r) * tw;
      const y = padTop + (r + c) * th - z * bh;
      return [x, y];
    };

    let svgBody = '';

    // Base grid pads
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        const [tx, ty] = toPt(r, c, 0);
        const [rx, ry] = toPt(r, c + 1, 0);
        const [bx, by] = toPt(r + 1, c + 1, 0);
        const [lx, ly] = toPt(r + 1, c, 0);
        const cls = interactive ? ' class="bk-hit-cell"' : '';
        const attr = interactive ? ` data-r="${r}" data-c="${c}"` : '';
        svgBody += `<polygon${cls}${attr} points="${tx},${ty} ${rx},${ry} ${bx},${by} ${lx},${ly}" fill="${(r + c) % 2 === 0 ? '#fff6e0' : '#f5e4c2'}" stroke="#b59264" stroke-width="2" />`;
      }
    }

    // Draw stacked cubes back-to-front (painter's order)
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        const h = grid[r][c];
        for (let z = 0; z < h; z++) {
          const pal = LAYER_COLORS[z % LAYER_COLORS.length];
          // Top face at z+1
          const [t0x, t0y] = toPt(r, c, z + 1);
          const [t1x, t1y] = toPt(r, c + 1, z + 1);
          const [t2x, t2y] = toPt(r + 1, c + 1, z + 1);
          const [t3x, t3y] = toPt(r + 1, c, z + 1);
          // Bottom vertices at z
          const [, b1y] = toPt(r, c + 1, z);
          const [, b2y] = toPt(r + 1, c + 1, z);
          const [, b3y] = toPt(r + 1, c, z);

          const attr = interactive ? ` class="bk-hit-cell" data-r="${r}" data-c="${c}"` : '';
          // Left-front face (r+1 edge: t3 -> t2 -> b2 -> b3)
          svgBody += `<polygon${attr} points="${t3x},${t3y} ${t2x},${t2y} ${t2x},${b2y} ${t3x},${b3y}" fill="${pal.left}" stroke="#473221" stroke-width="2" stroke-linejoin="round"/>`;
          // Right-front face (c+1 edge: t2 -> t1 -> b1 -> b2)
          svgBody += `<polygon${attr} points="${t2x},${t2y} ${t1x},${t1y} ${t1x},${b1y} ${t2x},${b2y}" fill="${pal.right}" stroke="#473221" stroke-width="2" stroke-linejoin="round"/>`;
          // Top face
          svgBody += `<polygon${attr} points="${t0x},${t0y} ${t1x},${t1y} ${t2x},${t2y} ${t3x},${t3y}" fill="${pal.top}" stroke="#473221" stroke-width="2" stroke-linejoin="round"/>`;
        }
      }
    }

    // Front directional label at bottom-left edge of board
    const [fx, fy] = toPt(n, n * 0.5, 0);
    const [sx, sy] = toPt(n * 0.5, n, 0);
    svgBody += `<text x="${fx - 12}" y="${fy + 16}" text-anchor="end" font-size="12" font-weight="800" fill="#2b7bb3">👀 まえ</text>`;
    svgBody += `<text x="${sx + 12}" y="${sy + 16}" text-anchor="start" font-size="12" font-weight="800" fill="#2a8551">みぎ 👀</text>`;

    return `<svg class="bk-iso-svg" viewBox="0 0 ${svgW} ${svgH}" role="img" aria-label="ブロック建築ボード">${svgBody}</svg>`;
  }

  function startRound() {
    if (destroyed) return;
    cb.onStatus(`だい ${round + 1} もん / ${cfg.rounds}`);

    const target = cfg.presets[round % cfg.presets.length].map((row) => [...row]);
    const player: number[][] = Array.from({ length: cfg.size }, () => Array(cfg.size).fill(0));
    // 監督役は うごきの島のカタログ個体（名前付き）。ラウンドごとに交代する。
    const islandNavians = getNaviansForMiniGame('ugokasu');
    const builder = islandNavians[round % islandNavians.length] ?? NAVIANS[0];

    let toolMode: 'add' | 'sub' = 'add';
    let locked = false;

    const targetFront = computeFrontProfile(target);
    const targetSide = computeSideProfile(target);
    const targetTop = computeTopOccupied(target);

    const renderView = (feedbackMsg?: string, fbColor = '#473221') => {
      container.innerHTML = `
        <div class="mg-prompt-banner">
          🧱 設計図とおなじ形になるように、ブロックをつみ上げよう！
        </div>
        ${renderNavianCheerChip(builder, 'かんとくだよ！設計図を よく見てみよう♪', 'bk-cheer')}
        <div class="bk-layout">
          <div class="bk-blueprint-panel">
            <div class="bk-panel-head">
              <img src="${builder.uiIcon}" alt="${builder.name}" style="width:42px;height:42px;object-fit:contain;">
              <span><strong>かんとく ${builder.name}の設計図</strong></span>
            </div>
            <div class="bk-views-grid">
              <div class="bk-view-card">
                <div class="bk-view-lbl">👀 まえから</div>
                ${renderProfileGridSvg(targetFront, cfg.maxH, 'ひだり', 'みぎ')}
              </div>
              <div class="bk-view-card">
                <div class="bk-view-lbl">👀 みぎから</div>
                ${renderProfileGridSvg(targetSide, cfg.maxH, 'まえ', 'おく')}
              </div>
              <div class="bk-view-card${cfg.showIsoHint ? '' : ' bk-view-card-wide'}">
                <div>
                  <div class="bk-view-lbl">🦅 うえから</div>
                  ${cfg.showIsoHint ? '' : '<div style="font-size:11px;color:#5a7a8f;font-weight:700;margin-top:2px;">色つきマスに<br>ブロックがあるよ</div>'}
                </div>
                ${renderTopViewSvg(target, cfg.showIsoHint)}
              </div>
              ${
                cfg.showIsoHint
                  ? `<div class="bk-view-card">
                       <div class="bk-view-lbl">✨ おてほん立体</div>
                       <div style="width:110px;">${renderIsoSvg(target, cfg.maxH, false)}</div>
                     </div>`
                  : ''
              }
            </div>
          </div>

          <div class="bk-build-panel">
            <div class="bk-tools-row">
              <button type="button" class="btn btn-sm ${toolMode === 'add' ? 'btn-emerald' : 'btn-cream'}" id="bk-mode-add">🧱 つむ (+1)</button>
              <button type="button" class="btn btn-sm ${toolMode === 'sub' ? 'btn-coral' : 'btn-cream'}" id="bk-mode-sub">🧹 へらす (-1)</button>
              <button type="button" class="btn btn-sm btn-cream" id="bk-clear">↩ クリア</button>
            </div>
            <div class="bk-iso-wrap" id="bk-iso-wrap">
              ${renderIsoSvg(player, cfg.maxH, true)}
            </div>
            <button type="button" class="btn btn-gold" id="bk-check">✅ これでチェック！</button>
          </div>
        </div>
        <div class="mg-feedback" id="bk-fb" style="color:${fbColor};">
          ${feedbackMsg ?? `マスをタップしてブロックをつもう！（高さは ${cfg.maxH} だんまで）`}
        </div>
      `;

      container.querySelector('#bk-mode-add')?.addEventListener('click', () => {
        if (destroyed || locked) return;
        audio.playPop();
        toolMode = 'add';
        renderView('「つむ (+1)」モードだよ！マスをタップしてブロックをつもう！');
      });

      container.querySelector('#bk-mode-sub')?.addEventListener('click', () => {
        if (destroyed || locked) return;
        audio.playPop();
        toolMode = 'sub';
        renderView('「へらす (-1)」モードだよ！ブロックをタップすると1だんへるよ！');
      });

      container.querySelector('#bk-clear')?.addEventListener('click', () => {
        if (destroyed || locked) return;
        audio.playPop();
        for (let r = 0; r < cfg.size; r++) {
          for (let c = 0; c < cfg.size; c++) player[r][c] = 0;
        }
        renderView('ぜんぶ片づけたよ！もういちどつみ上げよう♪');
      });

      container.querySelectorAll('.bk-hit-cell').forEach((el) => {
        el.addEventListener('click', () => {
          if (destroyed || locked) return;
          const r = Number(el.getAttribute('data-r'));
          const c = Number(el.getAttribute('data-c'));
          audio.playPop();
          if (toolMode === 'add') {
            player[r][c] = player[r][c] >= cfg.maxH ? 0 : player[r][c] + 1;
          } else {
            player[r][c] = Math.max(0, player[r][c] - 1);
          }
          renderView(`いま (${r + 1}, ${c + 1}) の高さは ${player[r][c]} だんだよ！`);
        });
      });

      container.querySelector('#bk-check')?.addEventListener('click', () => {
        if (destroyed || locked) return;
        const pFront = computeFrontProfile(player);
        const pSide = computeSideProfile(player);
        const pTop = computeTopOccupied(player);

        const okTop = topEqual(pTop, targetTop);
        const okFront = arraysEqual(pFront, targetFront);
        const okSide = arraysEqual(pSide, targetSide);

        if (okTop && okFront && okSide) {
          locked = true;
          score += Math.max(12, 25 - mistakes * 4);
          mistakes = 0;
          audio.playCorrect();
          audio.playNavianCry(builder.traits.soundType);
          const wrap = container.querySelector('#bk-iso-wrap') as HTMLElement;
          if (wrap) spawnTapSparkle(wrap, '🧱 かんせい！✨', 'ok');
          spawnRoundBurst(container, '🧱');
          setCheerChip(container.querySelector('#bk-cheer') as HTMLElement, builder, 'かんせい！設計図どおりだね！✨');
          const fbEl = container.querySelector('#bk-fb') as HTMLElement;
          fbEl.textContent = `パーフェクト！${builder.name}も大よろこび！✨`;
          fbEl.style.color = '#2a8551';
          round++;
          schedule(() => (round >= cfg.rounds ? cb.onComplete(score, maxScore) : startRound()), 1100);
        } else {
          mistakes++;
          audio.playWrong();
          const wrap = container.querySelector('#bk-iso-wrap') as HTMLElement;
          if (wrap) spawnTapSparkle(wrap, 'ヒント！', 'miss');
          const hints: string[] = [];
          if (!okTop) hints.push('「うえから」見た場所');
          if (!okFront) hints.push('「まえから」の高さ');
          if (!okSide) hints.push('「みぎから」の高さ');
          renderView(`おしい！${hints.join(' と ')}は どうなっているかな？`, '#c24545');
        }
      });
    };

    renderView();
  }

  startRound();

  return {
    destroy() {
      destroyed = true;
      timers.forEach((id) => clearTimeout(id));
    },
  };
}
