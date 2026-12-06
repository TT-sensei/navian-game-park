import { audio } from '../audio';
import { getNaviansForMiniGame, MiniGameCallbacks, MiniGameInstance, renderNavianCheerChip, spawnRoundBurst, spawnTapSparkle } from './minigame-runner';

// Bitmask directions: 1=N, 2=E, 4=S, 8=W
type PipeKind = 'straight' | 'corner' | 'tee';

interface Cell {
  kind: PipeKind;
  rot: number; // 0..3 clockwise 90deg steps
  isStart?: boolean;
  isGoal?: boolean;
}

const BASE_MASK: Record<PipeKind, number> = {
  straight: 1 | 4, // N-S
  corner: 1 | 2,   // N-E
  tee: 1 | 2 | 4,  // N-E-S
};

function rotateMask(mask: number, rot: number): number {
  let m = mask;
  for (let i = 0; i < (rot % 4); i++) {
    let next = 0;
    if (m & 1) next |= 2;
    if (m & 2) next |= 4;
    if (m & 4) next |= 8;
    if (m & 8) next |= 1;
    m = next;
  }
  return m;
}

function generateSolvableBoard(size: number): Cell[][] {
  // Carve a guaranteed simple path from (0,0) to (size-1, size-1)
  let path: Array<[number, number]> = [];
  for (let attempt = 0; attempt < 40; attempt++) {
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
      // Bias slightly toward goal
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
    if (r === size - 1 && c === size - 1 && cur.length >= size * 2 - 1) {
      path = cur;
      break;
    }
  }
  if (path.length === 0) {
    // Fallback L-path
    for (let c = 0; c < size; c++) path.push([0, c]);
    for (let r = 1; r < size; r++) path.push([r, size - 1]);
  }

  const grid: Cell[][] = Array.from({ length: size }, () =>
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
    // Choose only rotations whose connector mask differs from the solved orientation.
    // A straight pipe repeats its mask after 180 degrees, so adding 2 can leave it solved.
    const scrambleOptions = [0, 1, 2, 3].filter((rot) => rotateMask(BASE_MASK[kind], rot) !== need);
    const scramble =
      i > 0 && i < path.length - 1
        ? scrambleOptions[Math.floor(Math.random() * scrambleOptions.length)]
        : solvedRot;
    grid[r][c] = {
      kind,
      rot: scramble,
      isStart: i === 0,
      isGoal: i === path.length - 1,
    };
  }

  return grid;
}

function getConnectedCells(grid: Cell[][]): Set<string> {
  const size = grid.length;
  const connected = new Set<string>();
  const queue: Array<[number, number]> = [[0, 0]];
  connected.add('0,0');

  const dirs: Array<{ dr: number; dc: number; outBit: number; inBit: number }> = [
    { dr: -1, dc: 0, outBit: 1, inBit: 4 },
    { dr: 0, dc: 1, outBit: 2, inBit: 8 },
    { dr: 1, dc: 0, outBit: 4, inBit: 1 },
    { dr: 0, dc: -1, outBit: 8, inBit: 2 },
  ];

  while (queue.length > 0) {
    const [r, c] = queue.shift()!;
    const mask = rotateMask(BASE_MASK[grid[r][c].kind], grid[r][c].rot);
    for (const d of dirs) {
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

function renderPipeSvg(cell: Cell, lit: boolean, startEmoji: string, goalEmoji: string): string {
  const mask = rotateMask(BASE_MASK[cell.kind], cell.rot);
  const pathColor = lit ? '#f5b942' : '#d6b485';
  const strokeColor = '#6b4926';
  let arms = '';
  if (mask & 1) arms += `<rect x="24" y="0" width="16" height="32" fill="${pathColor}" stroke="${strokeColor}" stroke-width="2.5"/>`;
  if (mask & 2) arms += `<rect x="32" y="24" width="32" height="16" fill="${pathColor}" stroke="${strokeColor}" stroke-width="2.5"/>`;
  if (mask & 4) arms += `<rect x="24" y="32" width="16" height="32" fill="${pathColor}" stroke="${strokeColor}" stroke-width="2.5"/>`;
  if (mask & 8) arms += `<rect x="0" y="24" width="32" height="16" fill="${pathColor}" stroke="${strokeColor}" stroke-width="2.5"/>`;
  const hub = `<circle cx="32" cy="32" r="10" fill="${pathColor}" stroke="${strokeColor}" stroke-width="2.5"/>`;
  const badge = cell.isStart
    ? `<text x="32" y="39" text-anchor="middle" font-size="22">${startEmoji}</text>`
    : cell.isGoal
      ? `<text x="32" y="39" text-anchor="middle" font-size="22">${goalEmoji}</text>`
      : '';
  return `<svg width="100%" height="100%" viewBox="0 0 64 64">${arms}${hub}${badge}</svg>`;
}

export function startPathRotate(
  container: HTMLElement,
  level: number,
  practice: boolean,
  cb: MiniGameCallbacks
): MiniGameInstance {
  let destroyed = false;
  const size = practice || level <= 2 ? 3 : level <= 4 ? 4 : 5;
  const totalPuzzles = practice ? 1 : 2;
  const islandNavians = getNaviansForMiniGame('ugokasu');
  let puzzleIdx = 0;
  let moves = 0;
  let grid = generateSolvableBoard(size);
  let solvedLock = false;

  const getTraveler = () => islandNavians[puzzleIdx % islandNavians.length];
  const getGoalFriend = () => islandNavians[(puzzleIdx + 1) % islandNavians.length];

  container.innerHTML = `
    <div class="mg-prompt-banner" id="pr-banner"></div>
    <div id="pr-cheer"></div>
    <div class="path-grid" style="grid-template-columns: repeat(${size}, auto);--size:${size};"></div>
    <div class="mg-feedback" id="pr-fb">つながった道は黄色く光るよ！</div>
  `;

  const bannerEl = container.querySelector('#pr-banner') as HTMLElement;
  const cheerWrap = container.querySelector('#pr-cheer') as HTMLElement;
  const gridEl = container.querySelector('.path-grid') as HTMLElement;
  const fbEl = container.querySelector('#pr-fb') as HTMLElement;

  function renderBoard() {
    const traveler = getTraveler();
    const goalFriend = getGoalFriend();
    bannerEl.textContent = `パネルをタップして回し、${traveler.emoji}${traveler.name}から${goalFriend.emoji}のところまで道をつなごう！`;
    cheerWrap.innerHTML = renderNavianCheerChip(
      traveler,
      `${goalFriend.emoji}${goalFriend.name}のところへ行くよ♪`
    );

    cb.onStatus(`コース：${puzzleIdx + 1} / ${totalPuzzles} ｜ 回転：${moves}かい`);
    const connected = getConnectedCells(grid);
    gridEl.innerHTML = '';

    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        const cell = grid[r][c];
        const isLit = connected.has(`${r},${c}`);
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `path-cell${isLit ? ' lit' : ''}`;
        btn.innerHTML = renderPipeSvg(cell, isLit, traveler.emoji, goalFriend.emoji);
        btn.addEventListener('click', () => {
          if (destroyed || solvedLock) return;
          cell.rot = (cell.rot + 1) % 4;
          moves++;
          audio.playPop();
          renderBoard();

          const nowConnected = getConnectedCells(grid);
          if (nowConnected.has(`${size - 1},${size - 1}`)) {
            solvedLock = true;
            audio.playCorrect();
            spawnTapSparkle(gridEl, `${traveler.emoji}${goalFriend.emoji} ゴール！✨`, 'ok');
            spawnRoundBurst(container, goalFriend.emoji);
            fbEl.textContent = `${traveler.emoji}${goalFriend.emoji} 道がつながったよー！やったね！✨`;
            fbEl.style.color = '#2a8551';
            puzzleIdx++;
            window.setTimeout(() => {
              if (destroyed) return;
              if (puzzleIdx >= totalPuzzles) {
                const maxScore = totalPuzzles * 25;
                const score = Math.max(totalPuzzles * 15, maxScore - Math.max(0, moves - size * 4));
                cb.onComplete(score, maxScore);
              } else {
                solvedLock = false;
                grid = generateSolvableBoard(size);
                fbEl.textContent = 'つぎのコースにチャレンジ！';
                fbEl.style.color = '#7a5c44';
                renderBoard();
              }
            }, 850);
          }
        });
        gridEl.appendChild(btn);
      }
    }
  }

  renderBoard();

  return {
    destroy() {
      destroyed = true;
    },
  };
}
