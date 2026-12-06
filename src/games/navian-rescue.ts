import { audio } from '../audio';
import { getNaviansForMiniGame, MiniGameCallbacks, MiniGameInstance, renderNavianCheerChip, setCheerChip, spawnRoundBurst, spawnTapSparkle } from './minigame-runner';
import { renderNavianSvg } from './navian-svg';

// ⑫ みち計画 (v2): 移動モード (旧 navian-rescue: グリッド移動・岩・順序訪問・Lv.5ルート予約)
// ＋ パネルモード (旧 path-rotate 吸収: 道パネルを回してつなぎ、つながったらナビアンが歩いてゴールへ)。
// 迷子の子とゴールの友だちはカタログ個体 (名前＋画像)。操作する子は SVG でも名前表示は必ず付ける (トラック1＋2)。

interface Pos {
  r: number;
  c: number;
}

type Dir = 'up' | 'down' | 'left' | 'right';

const DIR_DELTA: Record<Dir, Pos> = {
  up: { r: -1, c: 0 },
  down: { r: 1, c: 0 },
  left: { r: 0, c: -1 },
  right: { r: 0, c: 1 },
};

const DIR_ARROW: Record<Dir, string> = {
  up: '⬆️',
  down: '⬇️',
  left: '⬅️',
  right: '➡️',
};

function hasPath(rows: number, cols: number, start: Pos, targets: Pos[], walls: Set<string>): boolean {
  const key = (r: number, c: number) => `${r},${c}`;
  const visited = new Set<string>([key(start.r, start.c)]);
  const queue: Pos[] = [start];
  while (queue.length > 0) {
    const cur = queue.shift()!;
    for (const d of Object.values(DIR_DELTA)) {
      const nr = cur.r + d.r;
      const nc = cur.c + d.c;
      const k = key(nr, nc);
      if (nr >= 0 && nr < rows && nc >= 0 && nc < cols && !walls.has(k) && !visited.has(k)) {
        visited.add(k);
        queue.push({ r: nr, c: nc });
      }
    }
  }
  return targets.every((t) => visited.has(key(t.r, t.c)));
}

// ---- パネルモード部品 (path-rotate.ts から移植) ----
// Bitmask directions: 1=N, 2=E, 4=S, 8=W
type PipeKind = 'straight' | 'corner' | 'tee';

interface PanelCell {
  kind: PipeKind;
  rot: number; // 0..3 clockwise 90deg steps
  isStart?: boolean;
  isGoal?: boolean;
}

const BASE_MASK: Record<PipeKind, number> = {
  straight: 1 | 4, // N-S
  corner: 1 | 2, // N-E
  tee: 1 | 2 | 4, // N-E-S
};

function rotateMask(mask: number, rot: number): number {
  let m = mask;
  for (let i = 0; i < rot % 4; i++) {
    let next = 0;
    if (m & 1) next |= 2;
    if (m & 2) next |= 4;
    if (m & 4) next |= 8;
    if (m & 8) next |= 1;
    m = next;
  }
  return m;
}

function generateSolvableBoard(size: number, minPathLen = size * 2 - 1): PanelCell[][] {
  // Carve a guaranteed simple path from (0,0) to (size-1, size-1)
  let path: Array<[number, number]> = [];
  for (let attempt = 0; attempt < 60; attempt++) {
    const visited = new Set<string>(['0,0']);
    const cur: Array<[number, number]> = [[0, 0]];
    let r = 0;
    let c = 0;
    while (!(r === size - 1 && c === size - 1)) {
      const dirs: Array<[number, number]> = [
        [0, 1],
        [1, 0],
        [0, -1],
        [-1, 0],
      ];
      const cands = dirs
        .map(([dr, dc]) => [r + dr, c + dc] as [number, number])
        .filter(([nr, nc]) => nr >= 0 && nr < size && nc >= 0 && nc < size && !visited.has(`${nr},${nc}`));
      if (cands.length === 0) break;
      const pick = cands[Math.floor(Math.random() * cands.length)];
      visited.add(`${pick[0]},${pick[1]}`);
      cur.push(pick);
      r = pick[0];
      c = pick[1];
    }
    if (r === size - 1 && c === size - 1 && cur.length >= minPathLen) {
      path = cur;
      break;
    }
  }
  if (path.length === 0) {
    // Fallback L-path
    for (let c = 0; c < size; c++) path.push([0, c]);
    for (let r = 1; r < size; r++) path.push([r, size - 1]);
  }

  const grid: PanelCell[][] = Array.from({ length: size }, () =>
    Array.from({ length: size }, () => ({
      kind: Math.random() < 0.5 ? 'corner' : 'straight',
      rot: Math.floor(Math.random() * 4),
    }))
  );

  // Assign exact solved pipe kinds along the carved path
  for (let i = 0; i < path.length; i++) {
    const [r, c] = path[i];
    let need = 0;
    if (i > 0) {
      const [pr, pc] = path[i - 1];
      if (pr < r) need |= 1;
      if (pc > c) need |= 2;
      if (pr > r) need |= 4;
      if (pc < c) need |= 8;
    } else {
      need |= 8; // Start enters from West
    }
    if (i < path.length - 1) {
      const [nr, nc] = path[i + 1];
      if (nr < r) need |= 1;
      if (nc > c) need |= 2;
      if (nr > r) need |= 4;
      if (nc < c) need |= 8;
    } else {
      need |= 2; // Goal exits to East
    }

    const isStraight = need === (1 | 4) || need === (2 | 8);
    const kind: PipeKind = isStraight ? 'straight' : 'corner';
    let solvedRot = 0;
    for (let rot = 0; rot < 4; rot++) {
      if (rotateMask(BASE_MASK[kind], rot) === need) {
        solvedRot = rot;
        break;
      }
    }
    // Scramble rotation on interior tiles so puzzle isn't already solved
    const scramble = i > 0 && i < path.length - 1 ? (solvedRot + 1 + Math.floor(Math.random() * 3)) % 4 : solvedRot;
    grid[r][c] = {
      kind,
      rot: scramble,
      isStart: i === 0,
      isGoal: i === path.length - 1,
    };
  }

  return grid;
}

const PANEL_DIRS: Array<{ dr: number; dc: number; outBit: number; inBit: number }> = [
  { dr: -1, dc: 0, outBit: 1, inBit: 4 },
  { dr: 0, dc: 1, outBit: 2, inBit: 8 },
  { dr: 1, dc: 0, outBit: 4, inBit: 1 },
  { dr: 0, dc: -1, outBit: 8, inBit: 2 },
];

function getConnectedCells(grid: PanelCell[][]): Set<string> {
  const size = grid.length;
  const connected = new Set<string>();
  const queue: Array<[number, number]> = [[0, 0]];
  connected.add('0,0');

  while (queue.length > 0) {
    const [r, c] = queue.shift()!;
    const mask = rotateMask(BASE_MASK[grid[r][c].kind], grid[r][c].rot);
    for (const d of PANEL_DIRS) {
      if (!(mask & d.outBit)) continue;
      const nr = r + d.dr;
      const nc = c + d.dc;
      if (nr < 0 || nr >= size || nc < 0 || nc >= size) continue;
      const key = `${nr},${nc}`;
      if (connected.has(key)) continue;
      const nMask = rotateMask(BASE_MASK[grid[nr][nc].kind], grid[nr][nc].rot);
      if (nMask & d.inBit) {
        connected.add(key);
        queue.push([nr, nc]);
      }
    }
  }
  return connected;
}

/** スタートからゴールまでの歩行順 (セルキーの配列)。つながっていなければ空配列。 */
function getWalkPath(grid: PanelCell[][]): string[] {
  const size = grid.length;
  const goalKey = `${size - 1},${size - 1}`;
  const parent = new Map<string, string>();
  const visited = new Set<string>(['0,0']);
  const queue: Array<[number, number]> = [[0, 0]];
  while (queue.length > 0) {
    const [r, c] = queue.shift()!;
    const mask = rotateMask(BASE_MASK[grid[r][c].kind], grid[r][c].rot);
    for (const d of PANEL_DIRS) {
      if (!(mask & d.outBit)) continue;
      const nr = r + d.dr;
      const nc = c + d.dc;
      if (nr < 0 || nr >= size || nc < 0 || nc >= size) continue;
      const key = `${nr},${nc}`;
      if (visited.has(key)) continue;
      const nMask = rotateMask(BASE_MASK[grid[nr][nc].kind], grid[nr][nc].rot);
      if (nMask & d.inBit) {
        visited.add(key);
        parent.set(key, `${r},${c}`);
        queue.push([nr, nc]);
      }
    }
  }
  if (!visited.has(goalKey)) return [];
  const path: string[] = [goalKey];
  let cur = goalKey;
  while (cur !== '0,0') {
    cur = parent.get(cur)!;
    path.unshift(cur);
  }
  return path;
}

function renderPipeSvg(cell: PanelCell, lit: boolean, startEmoji: string): string {
  const mask = rotateMask(BASE_MASK[cell.kind], cell.rot);
  const pathColor = lit ? '#f5b942' : '#d6b485';
  const strokeColor = '#6b4926';
  let arms = '';
  if (mask & 1) arms += `<rect x="24" y="0" width="16" height="32" fill="${pathColor}" stroke="${strokeColor}" stroke-width="2.5"/>`;
  if (mask & 2) arms += `<rect x="32" y="24" width="32" height="16" fill="${pathColor}" stroke="${strokeColor}" stroke-width="2.5"/>`;
  if (mask & 4) arms += `<rect x="24" y="32" width="16" height="32" fill="${pathColor}" stroke="${strokeColor}" stroke-width="2.5"/>`;
  if (mask & 8) arms += `<rect x="0" y="24" width="32" height="16" fill="${pathColor}" stroke="${strokeColor}" stroke-width="2.5"/>`;
  const hub = `<circle cx="32" cy="32" r="10" fill="${pathColor}" stroke="${strokeColor}" stroke-width="2.5"/>`;
  const badge = cell.isStart ? `<text x="32" y="39" text-anchor="middle" font-size="22">${startEmoji}</text>` : '';
  return `<svg width="100%" height="100%" viewBox="0 0 64 64">${arms}${hub}${badge}</svg>`;
}

// ---- ラウンド構成 ----
type RoundKind = 'move' | 'panel';

interface RoundSpec {
  kind: RoundKind;
  rows?: number;
  cols?: number;
  rocks?: number;
  targets?: number;
  planMode?: boolean;
  panelSize?: number;
  panelMinPath?: number;
}

const LEVELS: RoundSpec[][] = [
  // Lv.1: 4×4・1体レスキュー (移動モードのみ、現行通り)
  [
    { kind: 'move', rows: 4, cols: 4, rocks: 3, targets: 1 },
    { kind: 'move', rows: 4, cols: 4, rocks: 3, targets: 1 },
    { kind: 'move', rows: 4, cols: 4, rocks: 3, targets: 1 },
  ],
  // Lv.2: 5×5・岩回避 ＋ パネル 3×3 入門
  [
    { kind: 'move', rows: 5, cols: 5, rocks: 6, targets: 1 },
    { kind: 'panel', panelSize: 3 },
    { kind: 'move', rows: 5, cols: 5, rocks: 6, targets: 1 },
    { kind: 'panel', panelSize: 3 },
  ],
  // Lv.3: ①→②の順序レスキュー ＋ パネル 3×3 長め
  [
    { kind: 'move', rows: 5, cols: 5, rocks: 6, targets: 2 },
    { kind: 'panel', panelSize: 3, panelMinPath: 7 },
    { kind: 'move', rows: 5, cols: 5, rocks: 6, targets: 2 },
    { kind: 'panel', panelSize: 3, panelMinPath: 7 },
  ],
  // Lv.4: 6列の広い島・2体 ＋ パネル 4×4
  [
    { kind: 'move', rows: 5, cols: 6, rocks: 8, targets: 2 },
    { kind: 'panel', panelSize: 4 },
    { kind: 'move', rows: 5, cols: 6, rocks: 8, targets: 2 },
    { kind: 'panel', panelSize: 4 },
  ],
  // Lv.5: ルート予約モード ＋ パネル 5×5
  [
    { kind: 'move', rows: 5, cols: 5, rocks: 5, targets: 1, planMode: true },
    { kind: 'panel', panelSize: 5 },
    { kind: 'move', rows: 5, cols: 5, rocks: 5, targets: 1, planMode: true },
    { kind: 'panel', panelSize: 5 },
  ],
];

export function startNavianRescue(
  container: HTMLElement,
  level: number,
  practice: boolean,
  cb: MiniGameCallbacks
): MiniGameInstance {
  let destroyed = false;
  const timers: number[] = [];

  const rounds: RoundSpec[] = practice
    ? [
        { kind: 'move', rows: 4, cols: 4, rocks: 2, targets: 1 },
        { kind: 'move', rows: 4, cols: 4, rocks: 2, targets: 1 },
      ]
    : LEVELS[Math.min(4, Math.max(0, level - 1))];

  const island = getNaviansForMiniGame('ugokasu');
  const rescuers = island.filter((n) => n.stage !== 'boss');
  const rescuerFor = (i: number) => rescuers[i % rescuers.length] ?? island[0];
  const othersFor = (rescuerId: string, count: number, seed: number) =>
    island
      .filter((n) => n.id !== rescuerId)
      .sort((a, b) => ((a.id.charCodeAt(0) + seed * 7) % 13) - ((b.id.charCodeAt(0) + seed * 7) % 13))
      .slice(0, count);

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

  let activeKeyHandler: ((e: KeyboardEvent) => void) | null = null;
  const clearKeyHandler = () => {
    if (activeKeyHandler) {
      window.removeEventListener('keydown', activeKeyHandler);
      activeKeyHandler = null;
    }
  };

  const finishRound = (delay = 1000) => {
    mistakes = 0;
    round++;
    schedule(() => (round >= rounds.length ? cb.onComplete(score, maxScore) : startRound()), delay);
  };

  // ================= 移動モード =================
  function startMoveRound(spec: RoundSpec) {
    const rows = spec.rows ?? 4;
    const cols = spec.cols ?? 4;
    const rocks = spec.rocks ?? 3;
    const targetCount = spec.targets ?? 1;
    const planMode = spec.planMode ?? false;

    const rescuer = rescuerFor(round);
    // 迷子の子はカタログ個体をランダムに選ぶ (名前＋画像で出す)
    const lostNavs = island
      .filter((n) => n.id !== rescuer.id)
      .sort(() => Math.random() - 0.5)
      .slice(0, targetCount);
    const guide = othersFor(rescuer.id, 1, round)[0] ?? rescuer;

    const start: Pos = { r: rows - 1, c: 0 };
    const key = (r: number, c: number) => `${r},${c}`;

    // Generate solvable grid with rocks and lost Navians
    let walls = new Set<string>();
    let targetsPos: Pos[] = [];
    for (let attempt = 0; attempt < 80; attempt++) {
      walls = new Set<string>();
      targetsPos = [];
      const occupied = new Set<string>([key(start.r, start.c)]);

      // Place targets far enough from start
      for (let t = 0; t < targetCount; t++) {
        for (let g = 0; g < 40; g++) {
          const r = Math.floor(Math.random() * rows);
          const c = Math.floor(Math.random() * cols);
          const dist = Math.abs(r - start.r) + Math.abs(c - start.c);
          if (dist >= 2 && !occupied.has(key(r, c))) {
            occupied.add(key(r, c));
            targetsPos.push({ r, c });
            break;
          }
        }
      }

      // Place rocks
      let placedRocks = 0;
      for (let g = 0; g < 80 && placedRocks < rocks; g++) {
        const r = Math.floor(Math.random() * rows);
        const c = Math.floor(Math.random() * cols);
        if (!occupied.has(key(r, c))) {
          walls.add(key(r, c));
          if (hasPath(rows, cols, start, targetsPos, walls)) {
            occupied.add(key(r, c));
            placedRocks++;
          } else {
            walls.delete(key(r, c));
          }
        }
      }

      if (targetsPos.length === targetCount && hasPath(rows, cols, start, targetsPos, walls)) {
        break;
      }
    }

    let player: Pos = { ...start };
    let nextTargetIdx = 0;
    const rescued = new Set<number>();
    const plannedQueue: Dir[] = [];
    let locked = false;

    const renderView = (fbText?: string, fbColor = '#7a5c44') => {
      const cellSize = cols >= 6 ? 48 : 54;
      const gridCellsHtml = Array.from({ length: rows * cols }, (_, i) => {
        const r = Math.floor(i / cols);
        const c = i % cols;
        const k = key(r, c);
        const isWall = walls.has(k);
        const isPlayer = player.r === r && player.c === c;
        const tIdx = targetsPos.findIndex((p, idx) => !rescued.has(idx) && p.r === r && p.c === c);

        let inner = '';
        let cls = 'rs-cell';
        if (isWall) {
          cls += ' rs-wall';
          inner = `<span style="font-size:24px;">🪨</span>`;
        } else if (isPlayer) {
          cls += ' rs-player';
          inner = `
            <span style="display:flex;flex-direction:column;align-items:center;line-height:1;">
              ${renderNavianSvg(rescuer.traits, { size: cellSize - 18, anim: 'bounce' })}
              <span style="font-size:9px;font-weight:800;color:#8a6414;max-width:${cellSize - 4}px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${rescuer.name}</span>
            </span>
          `;
        } else if (tIdx >= 0) {
          cls += ' rs-target';
          inner = `
            ${targetCount > 1 ? `<span class="rs-order-badge">${tIdx + 1}</span>` : ''}
            <span style="display:flex;flex-direction:column;align-items:center;line-height:1;">
              <img class="tile-navian-img" style="width:32px;height:32px;" src="${lostNavs[tIdx].uiIcon}" alt="${lostNavs[tIdx].name}">
              <span style="font-size:9px;font-weight:800;color:#a03d63;max-width:${cellSize - 4}px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${lostNavs[tIdx].name}</span>
            </span>
          `;
        }
        return `<div class="${cls}" style="width:${cellSize}px;height:${cellSize}px;">${inner}</div>`;
      }).join('');

      container.innerHTML = `
        <div class="mg-prompt-banner">
          ${
            planMode
              ? `🧭 <strong>ルート予約モード！</strong> 進む順番をボタンで予約してから「🚀 しゅっぱつ！」をおそう！`
              : targetCount > 1
                ? `🧭 方向ボタンで <strong>① → ② の順番</strong> にまいごのナビアンをたすけよう！`
                : `🧭 方向ボタンで 岩をよけて まいごの <strong>${lostNavs[0].name}</strong> をたすけよう！`
          }
        </div>
        <span class="ns-mode-tag">🚶 移動モード</span>
        ${renderNavianCheerChip(guide, `${rescuer.emoji}${rescuer.name}、${lostNavs.map((n) => n.name).join('と')} をたすけてね！岩にぶつからない道はどれかな？`, 'mr-cheer')}
        <div class="rs-layout">
          <div class="rs-grid" style="grid-template-columns: repeat(${cols}, ${cellSize}px);">
            ${gridCellsHtml}
          </div>
          <div class="rs-controls-panel">
            ${
              planMode
                ? `
                  <div class="rs-plan-box">
                    <div style="font-size:12px;font-weight:800;color:#7a5c44;margin-bottom:4px;">予約したルート（${plannedQueue.length}歩）</div>
                    <div class="rs-plan-chips">${plannedQueue.length ? plannedQueue.map((d) => DIR_ARROW[d]).join(' ') : '（まだなし）'}</div>
                  </div>
                `
                : ''
            }
            <div class="rs-dpad">
              <div></div>
              <button type="button" class="rs-dir-btn" data-dir="up" aria-label="うえ">⬆️</button>
              <div></div>
              <button type="button" class="rs-dir-btn" data-dir="left" aria-label="ひだり">⬅️</button>
              <button type="button" class="rs-dir-btn" data-dir="down" aria-label="した">⬇️</button>
              <button type="button" class="rs-dir-btn" data-dir="right" aria-label="みぎ">➡️</button>
            </div>
            ${
              planMode
                ? `
                  <div style="display:flex;gap:8px;justify-content:center;margin-top:8px;">
                    <button type="button" class="btn btn-cream btn-sm" id="rs-clear">↩ けす</button>
                    <button type="button" class="btn btn-emerald btn-sm" id="rs-run">🚀 しゅっぱつ！</button>
                  </div>
                `
                : ''
            }
          </div>
        </div>
        <div class="mg-feedback" id="rs-fb" style="color:${fbColor};">${fbText ?? 'うえ・した・ひだり・みぎボタン（または矢印キー）でうごかそう！'}</div>
      `;

      container.querySelectorAll('.rs-dir-btn').forEach((el) => {
        const dir = el.getAttribute('data-dir') as Dir;
        el.addEventListener('click', () => handleDirInput(dir));
      });

      container.querySelector('#rs-clear')?.addEventListener('click', () => {
        if (destroyed || locked) return;
        audio.playPop();
        plannedQueue.pop();
        renderView('1歩もどしたよ！');
      });

      container.querySelector('#rs-run')?.addEventListener('click', () => {
        if (destroyed || locked || plannedQueue.length === 0) return;
        runPlannedRoute();
      });
    };

    const stepMove = (dir: Dir): 'ok' | 'blocked' | 'wrong-order' | 'rescued-one' | 'all-done' => {
      const d = DIR_DELTA[dir];
      const nr = player.r + d.r;
      const nc = player.c + d.c;
      if (nr < 0 || nr >= rows || nc < 0 || nc >= cols || walls.has(key(nr, nc))) {
        return 'blocked';
      }
      player = { r: nr, c: nc };
      const hitIdx = targetsPos.findIndex((p, idx) => !rescued.has(idx) && p.r === nr && p.c === nc);
      if (hitIdx >= 0) {
        if (targetCount > 1 && hitIdx !== nextTargetIdx) {
          return 'wrong-order';
        }
        rescued.add(hitIdx);
        nextTargetIdx++;
        if (rescued.size >= targetCount) return 'all-done';
        return 'rescued-one';
      }
      return 'ok';
    };

    const handleDirInput = (dir: Dir) => {
      if (destroyed || locked) return;
      if (planMode) {
        if (plannedQueue.length >= 24) return;
        audio.playPop();
        plannedQueue.push(dir);
        renderView(`${DIR_ARROW[dir]} を予約したよ！`);
        return;
      }

      const res = stepMove(dir);
      if (res === 'blocked') {
        mistakes++;
        audio.playWrong();
        renderView('💡 そっちは 岩やはしっこで すすめないよ！べつの方向へいこう♪', '#c24545');
        return;
      }
      if (res === 'wrong-order') {
        mistakes++;
        audio.playWrong();
        renderView(`💡 まずは「${nextTargetIdx + 1}」ばんの ${lostNavs[nextTargetIdx].name} から たすけにいこう！`, '#c24545');
        return;
      }
      if (res === 'rescued-one') {
        const doneIdx = nextTargetIdx - 1;
        audio.playCorrect();
        audio.playNavianCry(lostNavs[doneIdx].traits.soundType);
        renderView(`✨ ${doneIdx + 1}ばんの ${lostNavs[doneIdx].name} をたすけたよ！つぎは ${nextTargetIdx + 1}ばんの ${lostNavs[nextTargetIdx].name} へ！`, '#2a8551');
        return;
      }
      if (res === 'all-done') {
        locked = true;
        score += Math.max(12, 25 - mistakes * 3);
        audio.playCorrect();
        audio.playNavianCry(lostNavs[lostNavs.length - 1].traits.soundType);
        renderView('🎉 まいごのナビアンを ぜんいんレスキュー成功！✨', '#2a8551');
        spawnRoundBurst(container, '🧭');
        finishRound(1000);
        return;
      }
      audio.playPop();
      renderView('トコトコ… いいぞ！');
    };

    const runPlannedRoute = () => {
      locked = true;
      player = { ...start };
      rescued.clear();
      nextTargetIdx = 0;
      const steps = [...plannedQueue];
      steps.forEach((dir, idx) => {
        schedule(() => {
          if (destroyed) return;
          const res = stepMove(dir);
          if (res === 'blocked') {
            mistakes++;
            audio.playWrong();
            locked = false;
            player = { ...start };
            plannedQueue.length = 0;
            renderView('💡 とちゅうで岩にぶつかっちゃった！もういちどルートを考えてみよう♪', '#c24545');
            return;
          }
          if (res === 'all-done') {
            score += Math.max(15, 25 - mistakes * 3);
            mistakes = 0;
            audio.playCorrect();
            audio.playNavianCry(lostNavs[0].traits.soundType);
            renderView('🎉 計画どおりに レスキュー大成功！！✨', '#2a8551');
            spawnRoundBurst(container, '🚀');
            finishRound(1000);
            return;
          }
          audio.playPop();
          renderView(`ルートじっこう中…（${idx + 1}/${steps.length}）`);
          if (idx === steps.length - 1) {
            // Finished steps without reaching target
            mistakes++;
            audio.playWrong();
            locked = false;
            player = { ...start };
            plannedQueue.length = 0;
            renderView('💡 あとすこしで届きそう！歩数と方向をたしかめてもういちど予約しよう♪', '#c24545');
          }
        }, (idx + 1) * 260);
      });
    };

    activeKeyHandler = (e: KeyboardEvent) => {
      if (e.key === 'ArrowUp' || e.key === 'w') {
        e.preventDefault();
        handleDirInput('up');
      } else if (e.key === 'ArrowDown' || e.key === 's') {
        e.preventDefault();
        handleDirInput('down');
      } else if (e.key === 'ArrowLeft' || e.key === 'a') {
        e.preventDefault();
        handleDirInput('left');
      } else if (e.key === 'ArrowRight' || e.key === 'd') {
        e.preventDefault();
        handleDirInput('right');
      }
    };
    window.addEventListener('keydown', activeKeyHandler);

    renderView();
  }

  // ================= パネルモード =================
  function startPanelRound(spec: RoundSpec) {
    const size = spec.panelSize ?? 3;
    const traveler = rescuerFor(round);
    const goalFriend = othersFor(traveler.id, 1, round + 3)[0] ?? traveler;
    const grid = generateSolvableBoard(size, spec.panelMinPath ?? size * 2 - 1);
    let rotations = 0;
    let locked = false;
    let walkerKey: string | null = null;

    container.innerHTML = `
      <div class="mg-prompt-banner">🧩 パネルをタップして回し、${traveler.emoji}${traveler.name} から ${goalFriend.emoji}${goalFriend.name} のところまで道をつなごう！</div>
      <span class="ns-mode-tag">🧩 パネルモード</span>
      <div id="mr-cheer"></div>
      <div style="display:flex;justify-content:center;">
        <div class="path-grid" id="mr-grid" style="grid-template-columns: repeat(${size}, auto);--size:${size};"></div>
      </div>
      <div class="mg-feedback" id="mr-fb">つながった道は黄色く光るよ！スタートから光をのばしてみよう♪</div>
    `;

    const cheerWrap = container.querySelector('#mr-cheer') as HTMLElement;
    const gridEl = container.querySelector('#mr-grid') as HTMLElement;
    const fbEl = container.querySelector('#mr-fb') as HTMLElement;
    cheerWrap.innerHTML = renderNavianCheerChip(
      traveler,
      `${goalFriend.name}が ゴールで待ってるよ！道がつながったら ぼくが歩いていくね♪`,
      'mr-cheer-chip'
    );
    const cheerEl = container.querySelector('#mr-cheer-chip') as HTMLElement;

    const renderBoard = () => {
      const connected = getConnectedCells(grid);
      gridEl.innerHTML = '';
      for (let r = 0; r < size; r++) {
        for (let c = 0; c < size; c++) {
          const cell = grid[r][c];
          const cellKey = `${r},${c}`;
          const isLit = connected.has(cellKey);
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = `path-cell${isLit ? ' lit' : ''}`;
          btn.innerHTML = renderPipeSvg(cell, isLit, traveler.emoji);
          if (cell.isGoal) {
            const img = document.createElement('img');
            img.className = 'km-face-overlay';
            img.src = goalFriend.uiIcon;
            img.alt = goalFriend.name;
            btn.appendChild(img);
            const nameTag = document.createElement('span');
            nameTag.textContent = goalFriend.name;
            nameTag.style.cssText =
              'position:absolute;left:4px;bottom:2px;font-size:9px;font-weight:800;color:#7a4d12;max-width:90%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;';
            btn.appendChild(nameTag);
          }
          if (walkerKey === cellKey) {
            const walker = document.createElement('span');
            walker.style.cssText = 'position:absolute;inset:0;display:flex;align-items:center;justify-content:center;pointer-events:none;';
            walker.innerHTML = renderNavianSvg(traveler.traits, { size: 34, anim: 'bounce' });
            btn.appendChild(walker);
          }
          btn.addEventListener('click', () => {
            if (destroyed || locked) return;
            cell.rot = (cell.rot + 1) % 4;
            rotations++;
            audio.playPop();
            renderBoard();
            const nowConnected = getConnectedCells(grid);
            if (nowConnected.has(`${size - 1},${size - 1}`)) {
              onPanelSolved();
            } else if (rotations > 0 && rotations % 6 === 0) {
              fbEl.textContent = '💡 スタートから光っている道の先はどこかな？その先のパネルを回してみよう♪';
              fbEl.style.color = '#7a5c44';
              setCheerChip(cheerEl, traveler, '光の先をたどると ヒントになるよ♪');
            }
          });
          gridEl.appendChild(btn);
        }
      }
    };

    const onPanelSolved = () => {
      locked = true;
      audio.playCorrect();
      spawnTapSparkle(gridEl, '道がつながった！✨', 'ok');
      fbEl.textContent = `✨ 道がつながったよ！${traveler.name} が ${goalFriend.name} のところへ歩いていくよ♪`;
      fbEl.style.color = '#2a8551';
      setCheerChip(cheerEl, traveler, 'やったー！つながった！いくよー♪');
      const walk = getWalkPath(grid);
      walk.forEach((cellKey, i) => {
        schedule(() => {
          walkerKey = cellKey;
          audio.playPop();
          renderBoard();
          if (i === walk.length - 1) {
            // ゴール到着: 友だちと喜ぶ演出
            audio.playCorrect();
            audio.playNavianCry(goalFriend.traits.soundType);
            spawnRoundBurst(container, goalFriend.emoji);
            fbEl.textContent = `🎉 ${traveler.emoji}${traveler.name} が ${goalFriend.emoji}${goalFriend.name} のところに着いたよ！だいせいこう！✨`;
            setCheerChip(cheerEl, goalFriend, '来てくれてありがとう！道をつないでくれて うれしいな✨');
            score += Math.max(12, 25 - Math.max(0, rotations - size * 2));
            finishRound(1250);
          }
        }, 420 + i * 260);
      });
    };

    renderBoard();
  }

  function startRound() {
    if (destroyed) return;
    clearKeyHandler();
    cb.onStatus(`だい ${round + 1} もん / ${rounds.length}`);
    const spec = rounds[round];
    if (spec.kind === 'panel') startPanelRound(spec);
    else startMoveRound(spec);
  }

  startRound();

  return {
    destroy() {
      destroyed = true;
      clearKeyHandler();
      timers.forEach((id) => clearTimeout(id));
    },
  };
}
