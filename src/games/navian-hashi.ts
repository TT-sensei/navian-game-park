import { audio } from '../audio';
import { NAVIANS } from '../data/monsters';
import { MiniGameCallbacks, MiniGameInstance, spawnRoundBurst, spawnTapSparkle } from './minigame-runner';
import { renderNavianSvg } from './navian-svg';

interface BridgePart {
  id: string;
  kind: 'wood' | 'sturdy' | 'arch';
  len: number;
  label: string;
  icon: string;
}

interface BridgePuzzle {
  gapLen: number;
  rockSlots: number[]; // 0-indexed slots that have a tall rock (only 'arch' can cover!)
  needsSturdy: boolean; // plump Navian requires sturdy or arch parts
  parts: BridgePart[];
  hint: string;
}

const PUZZLES_BY_LEVEL: BridgePuzzle[][] = [
  // Lv.1: length 4, simple wood planks
  [
    {
      gapLen: 4,
      rockSlots: [],
      needsSturdy: false,
      parts: [
        { id: 'p1', kind: 'wood', len: 2, label: '2マス板', icon: '🪵' },
        { id: 'p2', kind: 'wood', len: 2, label: '2マス板', icon: '🪵' },
        { id: 'p3', kind: 'wood', len: 1, label: '1マス板', icon: '🟫' },
      ],
      hint: '4マスぜんぶに板をならべよう！',
    },
    {
      gapLen: 4,
      rockSlots: [],
      needsSturdy: false,
      parts: [
        { id: 'p1', kind: 'wood', len: 3, label: '3マス板', icon: '🪵' },
        { id: 'p2', kind: 'wood', len: 1, label: '1マス板', icon: '🟫' },
        { id: 'p3', kind: 'wood', len: 2, label: '2マス板', icon: '🪵' },
      ],
      hint: '3マスと1マスをあわせると4マスになるよ！',
    },
    {
      gapLen: 4,
      rockSlots: [],
      needsSturdy: false,
      parts: [
        { id: 'p1', kind: 'wood', len: 1, label: '1マス板', icon: '🟫' },
        { id: 'p2', kind: 'wood', len: 1, label: '1マス板', icon: '🟫' },
        { id: 'p3', kind: 'wood', len: 2, label: '2マス板', icon: '🪵' },
      ],
      hint: '1マス板を2つと、2マス板をつないで4マスにしよう！',
    },
  ],
  // Lv.2: length 5, exact combination
  [
    {
      gapLen: 5,
      rockSlots: [],
      needsSturdy: false,
      parts: [
        { id: 'p1', kind: 'wood', len: 3, label: '3マス板', icon: '🪵' },
        { id: 'p2', kind: 'wood', len: 2, label: '2マス板', icon: '🪵' },
        { id: 'p3', kind: 'wood', len: 2, label: '2マス板', icon: '🪵' },
      ],
      hint: '3マスと2マスでぴったり5マス！',
    },
    {
      gapLen: 5,
      rockSlots: [],
      needsSturdy: false,
      parts: [
        { id: 'p1', kind: 'wood', len: 2, label: '2マス板', icon: '🪵' },
        { id: 'p2', kind: 'wood', len: 2, label: '2マス板', icon: '🪵' },
        { id: 'p3', kind: 'wood', len: 1, label: '1マス板', icon: '🟫' },
      ],
      hint: 'すきまがなくなるように ぜんぶの板をつなげよう！',
    },
    {
      gapLen: 5,
      rockSlots: [],
      needsSturdy: false,
      parts: [
        { id: 'p1', kind: 'wood', len: 3, label: '3マス板', icon: '🪵' },
        { id: 'p2', kind: 'wood', len: 1, label: '1マス板', icon: '🟫' },
        { id: 'p3', kind: 'wood', len: 1, label: '1マス板', icon: '🟫' },
      ],
      hint: '3マスと1マスと1マスをつなぐと5マスになるよ！',
    },
  ],
  // Lv.3: length 5-6 + 1 rock obstacle (requires arch!)
  [
    {
      gapLen: 5,
      rockSlots: [2],
      needsSturdy: false,
      parts: [
        { id: 'p1', kind: 'wood', len: 2, label: '2マス板', icon: '🪵' },
        { id: 'p2', kind: 'arch', len: 1, label: 'アーチ橋(岩OK)', icon: '🌉' },
        { id: 'p3', kind: 'wood', len: 2, label: '2マス板', icon: '🪵' },
      ],
      hint: '🪨 岩のある場所には「アーチ橋」をおこう！',
    },
    {
      gapLen: 6,
      rockSlots: [3],
      needsSturdy: false,
      parts: [
        { id: 'p1', kind: 'wood', len: 3, label: '3マス板', icon: '🪵' },
        { id: 'p2', kind: 'arch', len: 2, label: '2マスアーチ', icon: '🌉' },
        { id: 'p3', kind: 'wood', len: 1, label: '1マス板', icon: '🟫' },
      ],
      hint: '岩のうえを「アーチ橋」でまたごう！',
    },
    {
      gapLen: 6,
      rockSlots: [1],
      needsSturdy: false,
      parts: [
        { id: 'p1', kind: 'wood', len: 1, label: '1マス板', icon: '🟫' },
        { id: 'p2', kind: 'arch', len: 2, label: 'アーチ橋(2)', icon: '🌉' },
        { id: 'p3', kind: 'wood', len: 3, label: '3マス板', icon: '🪵' },
      ],
      hint: '岩のある1マスめをアーチ橋でこえて、残りをつなごう！',
    },
  ],
  // Lv.4: plump Navian needs sturdy/arch parts + rock
  [
    {
      gapLen: 5,
      rockSlots: [2],
      needsSturdy: true,
      parts: [
        { id: 'p1', kind: 'sturdy', len: 2, label: 'じょうぶ板(2)', icon: '🧱' },
        { id: 'p2', kind: 'arch', len: 1, label: 'アーチ橋(1)', icon: '🌉' },
        { id: 'p3', kind: 'sturdy', len: 2, label: 'じょうぶ板(2)', icon: '🧱' },
        { id: 'p4', kind: 'wood', len: 2, label: 'ほそい板(2)', icon: '🪵' },
      ],
      hint: 'ふっくらナビアンは「じょうぶ板」か「アーチ橋」じゃないとわたれないよ！',
    },
    {
      gapLen: 6,
      rockSlots: [1],
      needsSturdy: true,
      parts: [
        { id: 'p1', kind: 'arch', len: 2, label: 'アーチ橋(2)', icon: '🌉' },
        { id: 'p2', kind: 'sturdy', len: 3, label: 'じょうぶ板(3)', icon: '🧱' },
        { id: 'p3', kind: 'sturdy', len: 1, label: 'じょうぶ板(1)', icon: '🧱' },
        { id: 'p4', kind: 'wood', len: 3, label: 'ほそい板(3)', icon: '🪵' },
      ],
      hint: 'ほそい板はつかわず、じょうぶ板とアーチ橋でつなごう！',
    },
    {
      gapLen: 7,
      rockSlots: [2],
      needsSturdy: true,
      parts: [
        { id: 'p1', kind: 'sturdy', len: 2, label: 'じょうぶ板(2)', icon: '🧱' },
        { id: 'p2', kind: 'arch', len: 2, label: 'アーチ橋(2)', icon: '🌉' },
        { id: 'p3', kind: 'sturdy', len: 3, label: 'じょうぶ板(3)', icon: '🧱' },
      ],
      hint: 'ふっくらナビアンのために、じょうぶ板とアーチ橋でつなごう！',
    },
  ],
  // Lv.5: length 6-7 + 2 rocks + sturdy constraint
  [
    {
      gapLen: 6,
      rockSlots: [1, 4],
      needsSturdy: true,
      parts: [
        { id: 'p1', kind: 'arch', len: 2, label: 'アーチ橋(2)', icon: '🌉' },
        { id: 'p2', kind: 'sturdy', len: 2, label: 'じょうぶ板(2)', icon: '🧱' },
        { id: 'p3', kind: 'arch', len: 2, label: 'アーチ橋(2)', icon: '🌉' },
        { id: 'p4', kind: 'wood', len: 2, label: 'ほそい板(2)', icon: '🪵' },
      ],
      hint: '2つの岩にそれぞれ「アーチ橋」をかぶせよう！',
    },
    {
      gapLen: 7,
      rockSlots: [2, 5],
      needsSturdy: false,
      parts: [
        { id: 'p1', kind: 'wood', len: 2, label: '2マス板', icon: '🪵' },
        { id: 'p2', kind: 'arch', len: 2, label: 'アーチ橋(2)', icon: '🌉' },
        { id: 'p3', kind: 'wood', len: 1, label: '1マス板', icon: '🟫' },
        { id: 'p4', kind: 'arch', len: 2, label: 'アーチ橋(2)', icon: '🌉' },
      ],
      hint: '長さ7マスと2つの岩をぜんぶクリアする組み合わせを見つけよう！',
    },
    {
      gapLen: 7,
      rockSlots: [1, 5],
      needsSturdy: true,
      parts: [
        { id: 'p1', kind: 'arch', len: 2, label: 'アーチ橋(2)', icon: '🌉' },
        { id: 'p2', kind: 'sturdy', len: 3, label: 'じょうぶ板(3)', icon: '🧱' },
        { id: 'p3', kind: 'arch', len: 2, label: 'アーチ橋(2)', icon: '🌉' },
      ],
      hint: '2つの岩にアーチ橋をかけて、じょうぶ板でつなごう！',
    },
  ],
];

function hasValidBridgeLayout(puzzle: BridgePuzzle): boolean {
  if (
    !Number.isInteger(puzzle.gapLen) ||
    puzzle.gapLen < 1 ||
    puzzle.parts.length === 0 ||
    puzzle.parts.some((part) => !Number.isInteger(part.len) || part.len < 1 || part.len > puzzle.gapLen) ||
    puzzle.rockSlots.some((slot) => !Number.isInteger(slot) || slot < 0 || slot >= puzzle.gapLen)
  ) {
    return false;
  }

  const occupied: Array<BridgePart | null> = Array(puzzle.gapLen).fill(null);

  const search = (partIndex: number): boolean => {
    if (occupied.every(Boolean)) return true;
    if (partIndex >= puzzle.parts.length) return false;

    const part = puzzle.parts[partIndex];
    for (let start = 0; start <= puzzle.gapLen - part.len; start++) {
      let canPlace = true;
      for (let slot = start; slot < start + part.len; slot++) {
        if (occupied[slot]) {
          canPlace = false;
          break;
        }
        if (puzzle.rockSlots.includes(slot) && part.kind !== 'arch') {
          canPlace = false;
          break;
        }
        if (puzzle.needsSturdy && part.kind === 'wood') {
          canPlace = false;
          break;
        }
      }
      if (!canPlace) continue;

      for (let slot = start; slot < start + part.len; slot++) occupied[slot] = part;
      if (search(partIndex + 1)) return true;
      for (let slot = start; slot < start + part.len; slot++) occupied[slot] = null;
    }

    // Some boards intentionally include unused decoy parts.
    return search(partIndex + 1);
  };

  return search(0);
}

PUZZLES_BY_LEVEL.forEach((levelPuzzles, levelIndex) => {
  levelPuzzles.forEach((puzzle, puzzleIndex) => {
    if (!hasValidBridgeLayout(puzzle)) {
      throw new Error(`Invalid bridge puzzle at Lv.${levelIndex + 1}, puzzle ${puzzleIndex + 1}`);
    }
  });
});

function shufflePuzzles(puzzles: BridgePuzzle[]): BridgePuzzle[] {
  const shuffled = [...puzzles];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}

export function startNavianHashi(
  container: HTMLElement,
  level: number,
  practice: boolean,
  cb: MiniGameCallbacks
): MiniGameInstance {
  let destroyed = false;
  const timers: number[] = [];

  const effLv = practice ? 1 : Math.min(5, Math.max(1, level));
  const puzzlePool = PUZZLES_BY_LEVEL[effLv - 1];
  const rounds = practice ? 1 : 2;
  // Each level has three validated puzzles; choose two in a fresh order per visit.
  const puzzles = shufflePuzzles(puzzlePool).slice(0, rounds);

  let round = 0;
  let score = 0;
  let mistakes = 0;
  const maxScore = rounds * 30;

  const schedule = (fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      if (!destroyed) fn();
    }, ms);
    timers.push(id);
  };

  function startRound() {
    cb.onStatus(`だい ${round + 1} もん / ${rounds}`);
    const puz = puzzles[round % puzzles.length];
    const walker = puz.needsSturdy
      ? NAVIANS.find((n) => n.traits.bodyShape === 'ふっくら') ?? NAVIANS[0]
      : NAVIANS.find((n) => n.landId === 'hirameki') ?? NAVIANS[4];

    // Placed parts: map from partId -> startSlot
    const placed = new Map<string, number>();
    let selectedPartId: string | null = puz.parts[0]?.id ?? null;
    let locked = false;

    const getSlotOwner = (slot: number): BridgePart | null => {
      for (const [pid, start] of placed.entries()) {
        const part = puz.parts.find((p) => p.id === pid);
        if (part && slot >= start && slot < start + part.len) return part;
      }
      return null;
    };

    const renderBoard = (feedbackMsg?: string, fbColor = '#7a5c44', walkerStep = -1) => {
      const rockSet = new Set(puz.rockSlots);

      container.innerHTML = `
        <div class="mg-prompt-banner">
          🌉 ${walker.name}が むこう岸へわたれるように 橋をかけよう！
          ${puz.needsSturdy ? `<span class="hs-cond-pill">⚠️ ふっくら体型：「じょうぶ板」か「アーチ橋」が必要！</span>` : ''}
          ${puz.rockSlots.length > 0 ? `<span class="hs-cond-pill">🪨 岩のうえは「アーチ橋」だけOK！</span>` : ''}
        </div>
        <div class="brg-scene">
          <div class="brg-cliff brg-cliff-left">
            ${walkerStep === -1 ? renderNavianSvg(walker.traits, { size: 68, anim: 'idle' }) : ''}
            <span class="brg-cliff-lbl">スタート</span>
          </div>
          <div class="brg-slots" style="grid-template-columns: repeat(${puz.gapLen}, 1fr);">
            ${Array.from({ length: puz.gapLen }, (_, s) => {
              const owner = getSlotOwner(s);
              const hasRock = rockSet.has(s);
              const isWalkerHere = walkerStep === s;
              const cls = owner
                ? `brg-slot filled brg-kind-${owner.kind}`
                : 'brg-slot empty';
              return `
                <button type="button" class="${cls}" data-slot="${s}">
                  ${isWalkerHere ? `<div class="brg-walker-on">${renderNavianSvg(walker.traits, { size: 52, anim: 'bounce' })}</div>` : ''}
                  <div class="brg-slot-top">${owner ? owner.icon : '＋'}</div>
                  <div class="brg-slot-num">${s + 1}</div>
                  ${hasRock ? `<div class="brg-rock" title="岩のしょうがいぶつ">🪨</div>` : `<div class="brg-water">🌊</div>`}
                </button>
              `;
            }).join('')}
          </div>
          <div class="brg-cliff brg-cliff-right">
            ${walkerStep === puz.gapLen ? renderNavianSvg(walker.traits, { size: 68, anim: 'bounce', expression: 'wink' }) : '<span style="font-size:30px;">🏁</span>'}
            <span class="brg-cliff-lbl">ゴール</span>
          </div>
        </div>
        <div class="brg-palette">
          ${puz.parts
            .map((p) => {
              const isUsed = placed.has(p.id);
              const isSel = selectedPartId === p.id && !isUsed;
              return `
                <button type="button" class="brg-part-btn${isSel ? ' selected' : ''}${isUsed ? ' used' : ''}" data-part="${p.id}">
                  <span style="font-size:22px;">${p.icon}</span>
                  <span><strong>${p.label}</strong></span>
                  <span class="brg-part-len">${'■'.repeat(p.len)}</span>
                </button>
              `;
            })
            .join('')}
        </div>
        <div style="margin-top:10px;display:flex;gap:10px;justify-content:center;flex-wrap:wrap;">
          <button type="button" class="btn btn-cream btn-sm" id="brg-reset">↩ やりなおす</button>
          <button type="button" class="btn btn-emerald" id="brg-test">🐾 わたってみる！</button>
        </div>
        <div class="mg-feedback" id="brg-fb" style="color:${fbColor};">${feedbackMsg ?? '下のパーツをえらんで、橋のマスをタップしておこう！（置いたパーツをタップではずせるよ）'}</div>
      `;

      // Bind part selection
      container.querySelectorAll('.brg-part-btn').forEach((el) => {
        const pid = el.getAttribute('data-part')!;
        el.addEventListener('click', () => {
          if (destroyed || locked) return;
          audio.playPop();
          if (placed.has(pid)) {
            placed.delete(pid);
          }
          selectedPartId = pid;
          renderBoard('おきたいマス（スタート側）をタップしてね！');
        });
      });

      // Bind slot click
      container.querySelectorAll('.brg-slot').forEach((el) => {
        const slot = Number(el.getAttribute('data-slot'));
        el.addEventListener('click', () => {
          if (destroyed || locked) return;
          const existing = getSlotOwner(slot);
          if (existing) {
            // Remove placed part
            audio.playPop();
            placed.delete(existing.id);
            selectedPartId = existing.id;
            renderBoard(`${existing.label} をはずしたよ！`);
            return;
          }
          if (!selectedPartId) {
            renderBoard('まず下のパーツを1つえらんでね！', '#b8660b');
            return;
          }
          const part = puz.parts.find((p) => p.id === selectedPartId);
          if (!part) return;
          if (slot + part.len > puz.gapLen) {
            audio.playWrong();
            renderBoard(`💡 はみだしちゃうよ！あと ${puz.gapLen - slot} マスしかないから、もう少し左におこう！`, '#c24545');
            return;
          }
          for (let k = 0; k < part.len; k++) {
            if (getSlotOwner(slot + k)) {
              audio.playWrong();
              renderBoard('💡 べつのパーツとかさなっちゃうよ！あいているマスにおこう！', '#c24545');
              return;
            }
          }
          audio.playPop();
          placed.set(part.id, slot);
          // Auto-select next unused part
          const nextUnused = puz.parts.find((p) => !placed.has(p.id));
          selectedPartId = nextUnused?.id ?? null;
          renderBoard(`${part.label} をおいたよ！`);
        });
      });

      container.querySelector('#brg-reset')?.addEventListener('click', () => {
        if (destroyed || locked) return;
        audio.playPop();
        placed.clear();
        selectedPartId = puz.parts[0]?.id ?? null;
        renderBoard('橋をリセットしたよ！もういちどくみたてよう♪');
      });

      container.querySelector('#brg-test')?.addEventListener('click', () => {
        if (destroyed || locked) return;
        // Validate slot by slot!
        for (let s = 0; s < puz.gapLen; s++) {
          const owner = getSlotOwner(s);
          if (!owner) {
            mistakes++;
            audio.playWrong();
            renderBoard(`💡 ${s + 1}ばんめのマスに すきま があるよ！${puz.hint}`, '#c24545');
            return;
          }
          if (rockSet.has(s) && owner.kind !== 'arch') {
            mistakes++;
            audio.playWrong();
            renderBoard(`💡 ${s + 1}ばんめの岩にぶつかっちゃう！岩のうえは「アーチ橋」をおこう！`, '#c24545');
            return;
          }
          if (puz.needsSturdy && owner.kind === 'wood') {
            mistakes++;
            audio.playWrong();
            renderBoard(`💡 ${s + 1}ばんめの「ほそい板」はふっくらナビアンには弱いかも！「じょうぶ板」か「アーチ橋」を使おう！`, '#c24545');
            return;
          }
        }

        // Success! Animate walker crossing step by step!
        locked = true;
        audio.playNavianCry(walker.traits.soundType);
        for (let step = 0; step <= puz.gapLen; step++) {
          schedule(() => {
            audio.playPop();
            renderBoard(
              step === puz.gapLen ? `🎉 わたれたー！${walker.name}が大よろこびしてるよ！✨` : 'トコトコ… わたっているよ！',
              '#2a8551',
              step
            );
            if (step === puz.gapLen) {
              score += Math.max(15, 30 - mistakes * 4);
              mistakes = 0;
              audio.playCorrect();
              spawnRoundBurst(container, '🌉');
              round++;
              schedule(() => (round >= rounds ? cb.onComplete(score, maxScore) : startRound()), 1000);
            }
          }, step * 210);
        }
      });
    };

    renderBoard();
  }

  startRound();

  return {
    destroy() {
      destroyed = true;
      timers.forEach((id) => clearTimeout(id));
    },
  };
}
