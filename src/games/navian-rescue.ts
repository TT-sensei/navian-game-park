import { audio } from '../audio';
import { NAVIANS } from '../data/monsters';
import { MiniGameCallbacks, MiniGameInstance, spawnRoundBurst, spawnTapSparkle } from './minigame-runner';
import { renderNavianSvg } from './navian-svg';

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

export function startNavianRescue(
  container: HTMLElement,
  level: number,
  practice: boolean,
  cb: MiniGameCallbacks
): MiniGameInstance {
  let destroyed = false;
  const timers: number[] = [];

  const configs = [
    { rows: 4, cols: 4, rocks: 3, targets: 1, planMode: false, rounds: 3 },
    { rows: 5, cols: 5, rocks: 6, targets: 1, planMode: false, rounds: 3 },
    { rows: 5, cols: 5, rocks: 6, targets: 2, planMode: false, rounds: 3 },
    { rows: 5, cols: 6, rocks: 8, targets: 2, planMode: false, rounds: 3 },
    { rows: 6, cols: 6, rocks: 8, targets: 2, planMode: true, rounds: 3 },
  ];
  const cfg = practice
    ? { rows: 4, cols: 4, rocks: 2, targets: 1, planMode: false, rounds: 2 }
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

  let activeKeyHandler: ((e: KeyboardEvent) => void) | null = null;
  const clearKeyHandler = () => {
    if (activeKeyHandler) {
      window.removeEventListener('keydown', activeKeyHandler);
      activeKeyHandler = null;
    }
  };

  function startRound() {
    clearKeyHandler();
    cb.onStatus(`だい ${round + 1} もん / ${cfg.rounds}`);

    const rescuer = NAVIANS.find((n) => n.landId === 'ugokasu' && n.stage !== 'boss') ?? NAVIANS[0];
    const lostPool = NAVIANS.filter((n) => n.id !== rescuer.id).sort(() => Math.random() - 0.5);
    const lostNavs = lostPool.slice(0, cfg.targets);

    const start: Pos = { r: cfg.rows - 1, c: 0 };
    const key = (r: number, c: number) => `${r},${c}`;

    // Generate solvable grid with rocks and lost Navians
    let walls = new Set<string>();
    let targetsPos: Pos[] = [];
    for (let attempt = 0; attempt < 80; attempt++) {
      walls = new Set<string>();
      targetsPos = [];
      const occupied = new Set<string>([key(start.r, start.c)]);

      // Place targets far enough from start
      for (let t = 0; t < cfg.targets; t++) {
        for (let g = 0; g < 40; g++) {
          const r = Math.floor(Math.random() * cfg.rows);
          const c = Math.floor(Math.random() * cfg.cols);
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
      for (let g = 0; g < 80 && placedRocks < cfg.rocks; g++) {
        const r = Math.floor(Math.random() * cfg.rows);
        const c = Math.floor(Math.random() * cfg.cols);
        if (!occupied.has(key(r, c))) {
          walls.add(key(r, c));
          if (hasPath(cfg.rows, cfg.cols, start, targetsPos, walls)) {
            occupied.add(key(r, c));
            placedRocks++;
          } else {
            walls.delete(key(r, c));
          }
        }
      }

      if (targetsPos.length === cfg.targets && hasPath(cfg.rows, cfg.cols, start, targetsPos, walls)) {
        break;
      }
    }

    let player: Pos = { ...start };
    let nextTargetIdx = 0;
    const rescued = new Set<number>();
    const plannedQueue: Dir[] = [];
    let locked = false;

    const renderView = (fbText?: string, fbColor = '#7a5c44') => {
      const cellSize = cfg.cols >= 6 ? 48 : 54;
      const gridCellsHtml = Array.from({ length: cfg.rows * cfg.cols }, (_, i) => {
        const r = Math.floor(i / cfg.cols);
        const c = i % cfg.cols;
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
          inner = renderNavianSvg(rescuer.traits, { size: cellSize - 6, anim: 'bounce' });
        } else if (tIdx >= 0) {
          cls += ' rs-target';
          inner = `
            ${cfg.targets > 1 ? `<span class="rs-order-badge">${tIdx + 1}</span>` : ''}
            ${renderNavianSvg(lostNavs[tIdx].traits, { size: cellSize - 8, anim: 'idle', expression: 'surprised' })}
          `;
        }
        return `<div class="${cls}" style="width:${cellSize}px;height:${cellSize}px;">${inner}</div>`;
      }).join('');

      container.innerHTML = `
        <div class="mg-prompt-banner">
          ${
            cfg.planMode
              ? `🧭 <strong>ルート予約モード！</strong> 進む順番をボタンで予約してから「🚀 しゅっぱつ！」をおそう！`
              : cfg.targets > 1
                ? `🧭 方向ボタンで <strong>① → ② の順番</strong> にまいごのナビアンをたすけよう！`
                : `🧭 方向ボタンで 岩をよけて まいごの <strong>${lostNavs[0].name}</strong> をたすけよう！`
          }
        </div>
        <div class="rs-layout">
          <div class="rs-grid" style="grid-template-columns: repeat(${cfg.cols}, ${cellSize}px);">
            ${gridCellsHtml}
          </div>
          <div class="rs-controls-panel">
            ${
              cfg.planMode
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
              cfg.planMode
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
      if (nr < 0 || nr >= cfg.rows || nc < 0 || nc >= cfg.cols || walls.has(key(nr, nc))) {
        return 'blocked';
      }
      const previous = player;
      player = { r: nr, c: nc };
      const hitIdx = targetsPos.findIndex((p, idx) => !rescued.has(idx) && p.r === nr && p.c === nc);
      if (hitIdx >= 0) {
        if (cfg.targets > 1 && hitIdx !== nextTargetIdx) {
          player = previous;
          return 'wrong-order';
        }
        rescued.add(hitIdx);
        nextTargetIdx++;
        if (rescued.size >= cfg.targets) return 'all-done';
        return 'rescued-one';
      }
      return 'ok';
    };

    const handleDirInput = (dir: Dir) => {
      if (destroyed || locked) return;
      if (cfg.planMode) {
        if (plannedQueue.length >= cfg.rows * cfg.cols) {
          renderView('ルートが長くなりすぎたよ。道を見なおして、もういちど考えてみよう！', '#b8660b');
          return;
        }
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
        renderView(`💡 まずは「${nextTargetIdx + 1}」ばんのナビアンから たすけにいこう！`, '#c24545');
        return;
      }
      if (res === 'rescued-one') {
        audio.playCorrect();
        audio.playNavianCry(lostNavs[nextTargetIdx - 1].traits.soundType);
        renderView(`✨ ①ばんの ${lostNavs[0].name} をたすけたよ！つぎは ②ばんへ！`, '#2a8551');
        return;
      }
      if (res === 'all-done') {
        locked = true;
        score += Math.max(12, 25 - mistakes * 3);
        mistakes = 0;
        audio.playCorrect();
        audio.playNavianCry(lostNavs[lostNavs.length - 1].traits.soundType);
        renderView('🎉 まいごのナビアンを ぜんいんレスキュー成功！✨', '#2a8551');
        spawnRoundBurst(container, '🧭');
        round++;
        schedule(() => (round >= cfg.rounds ? cb.onComplete(score, maxScore) : startRound()), 1000);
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
      let routeResolved = false;

      steps.forEach((dir, idx) => {
        schedule(() => {
          if (destroyed || routeResolved) return;
          const res = stepMove(dir);
          if (res === 'blocked' || res === 'wrong-order') {
            routeResolved = true;
            mistakes++;
            audio.playWrong();
            locked = false;
            player = { ...start };
            rescued.clear();
            nextTargetIdx = 0;
            plannedQueue.length = 0;
            renderView(
              res === 'blocked'
                ? '💡 とちゅうで岩やはしにぶつかっちゃった！もういちどルートを考えてみよう♪'
                : `💡 まずは「${nextTargetIdx + 1}」ばんから助けよう！順番をたしかめてね。`,
              '#c24545'
            );
            return;
          }
          if (res === 'all-done') {
            routeResolved = true;
            score += Math.max(15, 25 - mistakes * 3);
            mistakes = 0;
            audio.playCorrect();
            audio.playNavianCry(lostNavs[lostNavs.length - 1].traits.soundType);
            renderView('🎉 計画どおりに 2ひきのレスキュー大成功！！✨', '#2a8551');
            spawnRoundBurst(container, '🚀');
            round++;
            schedule(() => (round >= cfg.rounds ? cb.onComplete(score, maxScore) : startRound()), 1000);
            return;
          }
          audio.playPop();
          renderView(`ルートじっこう中…（${idx + 1}/${steps.length}）`);
          if (idx === steps.length - 1) {
            // Finished the reserved route without rescuing every target.
            routeResolved = true;
            mistakes++;
            audio.playWrong();
            locked = false;
            player = { ...start };
            rescued.clear();
            nextTargetIdx = 0;
            plannedQueue.length = 0;
            renderView('💡 まだゴールできていないよ。歩数と方向をたしかめて、もういちど予約しよう！', '#c24545');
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

  startRound();

  return {
    destroy() {
      destroyed = true;
      clearKeyHandler();
      timers.forEach((id) => clearTimeout(id));
    },
  };
}
