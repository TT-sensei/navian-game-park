import { audio } from '../audio';
import { NAVIANS } from '../data/monsters';
import { getNaviansForMiniGame, MiniGameCallbacks, MiniGameInstance, renderNavianCheerChip, renderShapeSvg, setCheerChip, spawnRoundBurst, spawnTapSparkle } from './minigame-runner';

type ShapeKind = 'acorn' | 'star' | 'gem' | 'mushroom' | 'leaf' | 'flower' | 'heart' | 'diamond';

interface CellItem {
  kind: 'shape' | 'navian';
  shape: ShapeKind;
  color: string;
  navianId: string;
  navianEmoji: string;
  navianName: string;
  navianIcon: string;
  rot: number;
}

const SHAPES: ShapeKind[] = ['acorn', 'star', 'gem', 'mushroom', 'leaf', 'flower', 'heart', 'diamond'];
const COLORS = ['#f06363', '#4cb5f5', '#4ec978', '#ffd447', '#ff87b2', '#9c78f2', '#f58b42'];

function pickOther<T>(arr: T[], current: T): T {
  const candidates = arr.filter((x) => x !== current);
  return candidates[Math.floor(Math.random() * candidates.length)];
}

export function startSpotDifference(
  container: HTMLElement,
  level: number,
  practice: boolean,
  cb: MiniGameCallbacks
): MiniGameInstance {
  let destroyed = false;
  const timers: number[] = [];

  const configs = [
    { cols: 3, rows: 2, diffs: 2, rounds: 2, subtleRot: false },
    { cols: 3, rows: 3, diffs: 2, rounds: 2, subtleRot: false },
    { cols: 3, rows: 3, diffs: 3, rounds: 3, subtleRot: false },
    { cols: 4, rows: 3, diffs: 3, rounds: 3, subtleRot: true },
    { cols: 4, rows: 3, diffs: 4, rounds: 3, subtleRot: true },
  ];
  const cfg = practice
    ? { cols: 3, rows: 2, diffs: 2, rounds: 1, subtleRot: false }
    : configs[Math.min(4, Math.max(0, level - 1))];

  // v2: このゲームは ひらめき工房へ移ったので、案内役も工房のカタログ個体にする。
  const workshopNavians = getNaviansForMiniGame('hirameki');
  const guideNavian = workshopNavians[1] ?? workshopNavians[0];
  const buddyNavian = workshopNavians[4] ?? workshopNavians[0];

  let round = 0;
  let score = 0;
  let roundMistakes = 0;
  const maxScore = cfg.rounds * 25;

  const schedule = (fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      if (!destroyed) fn();
    }, ms);
    timers.push(id);
  };

  function renderCellContent(it: CellItem, svgSize: number): string {
    if (it.kind === 'navian') {
      const imgSize = cfg.cols >= 4 ? 40 : 46;
      return `<img src="${it.navianIcon}" alt="${it.navianName}" title="${it.navianName}" style="width:${imgSize}px;height:${imgSize}px;object-fit:contain;transform:rotate(${it.rot}deg);">`;
    }
    return `<div style="transform:rotate(${it.rot}deg);display:flex;">${renderShapeSvg(it.shape, it.color, svgSize)}</div>`;
  }

  function startRound() {
    const total = cfg.cols * cfg.rows;
    const navianSlotCount = Math.max(2, Math.floor(total * 0.35));
    const slotOrder = Array.from({ length: total }, (_, i) => i).sort(() => Math.random() - 0.5);
    const navianSlots = new Set(slotOrder.slice(0, navianSlotCount));

    const leftItems: CellItem[] = [];
    for (let i = 0; i < total; i++) {
      const n = NAVIANS[Math.floor(Math.random() * NAVIANS.length)];
      leftItems.push({
        kind: navianSlots.has(i) ? 'navian' : 'shape',
        shape: SHAPES[Math.floor(Math.random() * SHAPES.length)],
        color: COLORS[Math.floor(Math.random() * COLORS.length)],
        navianId: n.id,
        navianEmoji: n.emoji,
        navianName: n.name,
        navianIcon: n.uiIcon,
        rot: 0,
      });
    }

    const rightItems: CellItem[] = leftItems.map((it) => ({ ...it }));
    const indices = Array.from({ length: total }, (_, i) => i);
    for (let i = indices.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [indices[i], indices[j]] = [indices[j], indices[i]];
    }
    // Ensure at least 1 difference involves a Navian cell!
    const navianIndices = indices.filter((idx) => leftItems[idx].kind === 'navian');
    const chosenDiffs: number[] = [];
    if (navianIndices.length > 0) chosenDiffs.push(navianIndices[0]);
    for (const idx of indices) {
      if (chosenDiffs.length >= cfg.diffs) break;
      if (!chosenDiffs.includes(idx)) chosenDiffs.push(idx);
    }
    const diffSet = new Set(chosenDiffs);

    diffSet.forEach((idx) => {
      const it = rightItems[idx];
      if (it.kind === 'navian') {
        if (cfg.subtleRot && Math.random() < 0.3) {
          it.rot = 180;
        } else {
          // v2: 差分の種類に「同じ進化系統（chainId）の段階の入れ替わり」を追加。
          // base ↔ evolved のような そっくりな親戚への差し替えが中心で、なければ別の子に替える。
          const origDef = NAVIANS.find((n) => n.id === it.navianId);
          const chainMates = origDef
            ? NAVIANS.filter((n) => n.chainId === origDef.chainId && n.id !== origDef.id && n.stage !== origDef.stage)
            : [];
          let foundDef;
          if (chainMates.length > 0 && Math.random() < 0.65) {
            foundDef = chainMates[Math.floor(Math.random() * chainMates.length)];
          } else {
            const others = NAVIANS.filter((n) => n.id !== it.navianId);
            foundDef = others[Math.floor(Math.random() * others.length)];
          }
          it.navianId = foundDef.id;
          it.navianEmoji = foundDef.emoji;
          it.navianName = foundDef.name;
          it.navianIcon = foundDef.uiIcon;
        }
        return;
      }
      const mode = cfg.subtleRot ? Math.floor(Math.random() * 3) : Math.floor(Math.random() * 2);
      if (mode === 0) {
        it.color = pickOther(COLORS, it.color);
      } else if (mode === 1) {
        it.shape = pickOther(SHAPES, it.shape);
      } else {
        if (it.shape === 'leaf' || it.shape === 'mushroom' || it.shape === 'heart' || it.shape === 'acorn') {
          it.rot = 180;
        } else {
          it.color = pickOther(COLORS, it.color);
        }
      }
    });

    let foundCount = 0;
    roundMistakes = 0;
    let locked = false;

    const updateStatus = () => {
      cb.onStatus(`だい ${round + 1} もん / ${cfg.rounds} ｜ ちがい：${foundCount} / ${cfg.diffs}`);
    };
    updateStatus();

    container.innerHTML = `
      <div class="mg-prompt-banner">
        <span>左と右を見くらべて、ちがう場所を ${cfg.diffs} つタップしよう！</span>
      </div>
      ${renderNavianCheerChip(guideNavian, '左と右で どこがちがうかな？', 'sd-navian')}
      <div class="sd-pair-wrap" style="--cols:${cfg.cols};--rows:${cfg.rows};">
        <div class="sd-panel">
          <div class="sd-label">🌲 おてほん</div>
          <div class="sd-grid" id="sd-left" style="grid-template-columns: repeat(${cfg.cols}, 1fr);"></div>
        </div>
        <div class="sd-panel sd-panel-right">
          <div class="sd-label">🔍 ちがうのはどこ？</div>
          <div class="sd-grid" id="sd-right" style="grid-template-columns: repeat(${cfg.cols}, 1fr);"></div>
        </div>
      </div>
      <div class="mg-feedback" id="sd-fb">どこがちがうかな？右の絵で見つけてみよう♪</div>
    `;

    const leftEl = container.querySelector('#sd-left') as HTMLElement;
    const rightEl = container.querySelector('#sd-right') as HTMLElement;
    const fbEl = container.querySelector('#sd-fb') as HTMLElement;
    const cheerEl = container.querySelector('#sd-navian') as HTMLElement;

    const svgSize = cfg.cols >= 4 ? 38 : 44;

    leftItems.forEach((it, idx) => {
      const cell = document.createElement('div');
      cell.className = 'sd-cell sd-cell-ref';
      cell.dataset.idx = String(idx);
      cell.innerHTML = renderCellContent(it, svgSize);
      leftEl.appendChild(cell);
    });

    rightItems.forEach((it, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'sd-cell sd-cell-btn';
      btn.innerHTML = renderCellContent(it, svgSize);

      btn.addEventListener('click', () => {
        if (destroyed || locked || btn.classList.contains('found')) return;
        if (diffSet.has(idx)) {
          btn.classList.add('found');
          const refCell = leftEl.querySelector(`[data-idx="${idx}"]`);
          refCell?.classList.add('found');
          foundCount++;
          audio.playCorrect();
          spawnTapSparkle(btn, 'はっけん！✨', 'ok');
          updateStatus();
          if (foundCount >= cfg.diffs) {
            locked = true;
            score += Math.max(12, 25 - roundMistakes * 2);
            spawnRoundBurst(container, guideNavian.emoji);
            setCheerChip(cheerEl, buddyNavian, 'ぜんぶ見つけた！すごい観察力！✨');
            fbEl.textContent = `ぜんぶ見つけたよ！よく見ていたね！✨`;
            fbEl.style.color = '#2a8551';
            round++;
            if (round >= cfg.rounds) {
              schedule(() => cb.onComplete(score, maxScore), 750);
            } else {
              schedule(() => startRound(), 950);
            }
          } else {
            setCheerChip(cheerEl, guideNavian, `はっけん！あと ${cfg.diffs - foundCount} つは どこかな？`);
            fbEl.textContent = `せいかい！あと ${cfg.diffs - foundCount} つ！`;
            fbEl.style.color = '#2a8551';
          }
        } else {
          roundMistakes++;
          audio.playWrong();
          spawnTapSparkle(btn, 'おなじ♪', 'miss');
          btn.classList.remove('wrong');
          void btn.offsetWidth;
          btn.classList.add('wrong');
          setCheerChip(cheerEl, guideNavian, 'そこは おなじみたい。どこがちがうかな？');
          fbEl.textContent = 'そこは おなじだよ。ほかの場所はどうかな？';
          fbEl.style.color = '#c24545';
        }
      });

      rightEl.appendChild(btn);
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
