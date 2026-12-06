import { audio } from '../audio';
import {
  createRandomTraits,
  NAVIAN_COLORS,
  NAVIAN_EARS,
  NAVIAN_HORNS,
  NAVIAN_TAILS,
  NAVIANS,
} from '../data/monsters';
import { NavianDef, NavianExpression, NavianTraits } from '../types';
import {
  getNaviansForMiniGame,
  MiniGameCallbacks,
  MiniGameInstance,
  renderNavianCheerChip,
  setCheerChip,
  spawnRoundBurst,
  spawnTapSparkle,
} from './minigame-runner';
import { renderNavianSvg } from './navian-svg';

/**
 * ④ 変化たんてい (unified change-detection engine)
 *
 * Three presentation styles share one "observe -> occlude -> detect" engine:
 *  - normal mode (base: navian-change)   : memorize a lineup, curtain, tap the changed Navian
 *  - room mode   (from navian-room-memory): memorize a room grid, door closes, tap the changed spot
 *  - dark mode   (from navian-dark-explore): one flash of light, then answer where / how many
 *
 * Track 2 presentation: the changed targets are procedural-SVG Navians (their
 * traits must be controllable), while a named catalog Navian acts as the
 * detective client (cheer chip) in every round.
 */

function pick<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

type Mode = 'normal' | 'room' | 'dark';

interface RoundSpec {
  mode: Mode;
  idx: number;
}

const MODE_TAGS: Record<Mode, { tag: string; line: string }> = {
  normal: { tag: '🔎 すがたモード', line: 'みんなのすがたを よくおぼえてね！どこが変わるかな？' },
  room: { tag: '🏠 お部屋モード', line: 'お部屋の様子をチェック！変わった場所を 見つけるよ！' },
  dark: { tag: '🔦 暗闇モード', line: '一瞬の光で見えたものを しっかり覚えてね！' },
};

/* ---------------- normal mode types (from navian-change) ---------------- */

type ChangeKind = 'color' | 'horns' | 'wings' | 'ears' | 'tail' | 'expression' | 'swap';

interface ChangeDesc {
  changedIdx: number;
  swapIdx?: number;
  hint: string;
  reveal: string;
}

/* ---------------- room mode types (from navian-room-memory) ---------------- */

interface RoomItemDef {
  id: string;
  label: string;
  svg: string;
}

const ROOM_ITEMS: RoomItemDef[] = [
  {
    id: 'lamp',
    label: 'ランプ',
    svg: `<svg width="56" height="56" viewBox="0 0 64 64"><path d="M18 30 L24 12 L40 12 L46 30 Z" fill="#ffd15c" stroke="#473221" stroke-width="3" stroke-linejoin="round"/><rect x="29" y="30" width="6" height="18" fill="#8f5b2b" stroke="#473221" stroke-width="2.5"/><ellipse cx="32" cy="50" rx="13" ry="5" fill="#c98617" stroke="#473221" stroke-width="2.8"/></svg>`,
  },
  {
    id: 'teapot',
    label: 'ティーポット',
    svg: `<svg width="56" height="56" viewBox="0 0 64 64"><circle cx="32" cy="36" r="16" fill="#ff94b2" stroke="#473221" stroke-width="3"/><path d="M46 32 C56 30 56 44 46 42" fill="none" stroke="#473221" stroke-width="4" stroke-linecap="round"/><path d="M17 34 L9 26 L13 22 L19 29" fill="#ff94b2" stroke="#473221" stroke-width="2.8" stroke-linejoin="round"/><ellipse cx="32" cy="20" rx="9" ry="4" fill="#ffe082" stroke="#473221" stroke-width="2.8"/><circle cx="32" cy="14" r="3.5" fill="#ffe082" stroke="#473221" stroke-width="2.5"/></svg>`,
  },
  {
    id: 'plant',
    label: 'はちうえ',
    svg: `<svg width="56" height="56" viewBox="0 0 64 64"><path d="M21 36 L43 36 L39 54 L25 54 Z" fill="#d97538" stroke="#473221" stroke-width="3" stroke-linejoin="round"/><path d="M32 36 C20 32 14 20 22 14 C28 18 31 28 32 36 Z" fill="#4ab874" stroke="#473221" stroke-width="2.8"/><path d="M32 36 C44 32 50 20 42 14 C36 18 33 28 32 36 Z" fill="#59cc87" stroke="#473221" stroke-width="2.8"/><circle cx="32" cy="14" r="5" fill="#ffd447" stroke="#473221" stroke-width="2.5"/></svg>`,
  },
  {
    id: 'books',
    label: 'ほんのやま',
    svg: `<svg width="56" height="56" viewBox="0 0 64 64"><rect x="12" y="38" width="40" height="12" rx="3" fill="#4ba9e8" stroke="#473221" stroke-width="2.8"/><rect x="15" y="26" width="36" height="12" rx="3" fill="#eb5959" stroke="#473221" stroke-width="2.8"/><rect x="18" y="14" width="30" height="12" rx="3" fill="#f5b942" stroke="#473221" stroke-width="2.8"/></svg>`,
  },
  {
    id: 'clock',
    label: 'とけい',
    svg: `<svg width="56" height="56" viewBox="0 0 64 64"><circle cx="32" cy="34" r="18" fill="#fffaf0" stroke="#8f5b2b" stroke-width="4"/><circle cx="32" cy="34" r="14" fill="#fff" stroke="#d9b88c" stroke-width="2"/><path d="M32 34 L32 24 M32 34 L40 37" stroke="#473221" stroke-width="3.2" stroke-linecap="round"/><circle cx="20" cy="17" r="5" fill="#f5b942" stroke="#473221" stroke-width="2.5"/><circle cx="44" cy="17" r="5" fill="#f5b942" stroke="#473221" stroke-width="2.5"/></svg>`,
  },
  {
    id: 'cushion',
    label: 'クッション',
    svg: `<svg width="56" height="56" viewBox="0 0 64 64"><rect x="12" y="16" width="40" height="34" rx="12" fill="#9c6de0" stroke="#473221" stroke-width="3"/><polygon points="32,23 35,30 42,31 37,35 38,42 32,38 26,42 27,35 22,31 29,30" fill="#ffe066" stroke="#473221" stroke-width="1.8"/></svg>`,
  },
  {
    id: 'gembox',
    label: 'ほうせき箱',
    svg: `<svg width="56" height="56" viewBox="0 0 64 64"><rect x="14" y="26" width="36" height="24" rx="5" fill="#c98617" stroke="#473221" stroke-width="3"/><path d="M12 26 C12 16 52 16 52 26 Z" fill="#f5b942" stroke="#473221" stroke-width="3"/><polygon points="32,28 38,34 32,42 26,34" fill="#6cc0f5" stroke="#473221" stroke-width="2.2"/></svg>`,
  },
  {
    id: 'apple',
    label: 'りんごカゴ',
    svg: `<svg width="56" height="56" viewBox="0 0 64 64"><circle cx="26" cy="30" r="9" fill="#eb5959" stroke="#473221" stroke-width="2.5"/><circle cx="39" cy="29" r="9" fill="#f4c23d" stroke="#473221" stroke-width="2.5"/><path d="M14 34 L50 34 L45 52 L19 52 Z" fill="#d9a468" stroke="#473221" stroke-width="3" stroke-linejoin="round"/></svg>`,
  },
];

const SPOT_NAMES = [
  'うえの棚①',
  'まど辺',
  'うえの棚②',
  'かべの棚',
  'テーブル',
  'ソファー',
  'ふわふわラグ',
  'おもちゃ台',
  'たからの隅',
  'ほん棚の横',
  'まどの下',
  '入り口の横',
];

type SlotEntry =
  | { kind: 'empty' }
  | { kind: 'item'; item: RoomItemDef }
  | { kind: 'navian'; navianName: string; traits: NavianTraits };

type RoomChangeKind = 'disappear' | 'swap-navian' | 'swap-item' | 'move' | 'subtle-trait';

interface RoomLevelConfig {
  cols: number;
  rows: number;
  fillCount: number;
  navianCount: number;
  viewMs: number;
  kinds: RoomChangeKind[];
}

/* ---------------- dark mode types (from navian-dark-explore) ---------------- */

interface CaveLevelConfig {
  cols: number;
  rows: number;
  navianCount: number;
  flashMs: number;
  lightRadiusPct: number;
  sweepZones: number;
  allowCountQ: boolean;
  allowColorCountQ: boolean;
}

export function startNavianChange(
  container: HTMLElement,
  level: number,
  practice: boolean,
  cb: MiniGameCallbacks
): MiniGameInstance {
  let destroyed = false;
  const timers: number[] = [];

  const schedule = (fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      if (!destroyed) fn();
    }, ms);
    timers.push(id);
  };

  /* ----- level plans: modes unlock as the level rises (design doc ④) ----- */
  const plans: Record<number, RoundSpec[]> = {
    1: [
      { mode: 'normal', idx: 0 },
      { mode: 'normal', idx: 0 },
      { mode: 'normal', idx: 0 },
    ],
    2: [
      { mode: 'normal', idx: 1 },
      { mode: 'room', idx: 0 },
      { mode: 'normal', idx: 1 },
      { mode: 'room', idx: 0 },
    ],
    3: [
      { mode: 'normal', idx: 2 },
      { mode: 'dark', idx: 2 },
      { mode: 'room', idx: 1 },
      { mode: 'dark', idx: 2 },
      { mode: 'normal', idx: 2 },
    ],
    4: [
      { mode: 'room', idx: 3 },
      { mode: 'normal', idx: 3 },
      { mode: 'dark', idx: 3 },
      { mode: 'room', idx: 3 },
      { mode: 'normal', idx: 3 },
    ],
    5: [
      { mode: 'dark', idx: 4 },
      { mode: 'room', idx: 4 },
      { mode: 'normal', idx: 4 },
      { mode: 'dark', idx: 4 },
      { mode: 'room', idx: 4 },
      { mode: 'normal', idx: 4 },
    ],
  };
  const plan: RoundSpec[] = practice
    ? [
        { mode: 'normal', idx: 0 },
        { mode: 'room', idx: 0 },
      ]
    : plans[Math.min(5, Math.max(1, level))];

  const maxScore = plan.length * 25;
  let round = 0;
  let score = 0;
  let mistakes = 0;

  /* ----- detective client (track 2): a named catalog Navian presents each round ----- */
  const detectives = getNaviansForMiniGame('mitsukeru');
  let detective: NavianDef = detectives[0] ?? NAVIANS[0];

  const chipHtml = (line: string) => renderNavianCheerChip(detective, line, 'ht-cheer');
  const cheerEl = () => container.querySelector('#ht-cheer') as HTMLElement | null;
  const modeTagHtml = (mode: Mode) =>
    `<div class="ht-mode-tag" data-mode="${mode}" style="display:inline-block;background:#7a4fd0;color:#fff;font-weight:800;font-size:13px;border-radius:999px;padding:3px 12px;margin-bottom:6px;">${MODE_TAGS[mode].tag}</div>`;

  const awardPoints = () => {
    const gain = Math.max(12, 25 - mistakes * 4);
    score += gain;
    mistakes = 0;
    return gain;
  };

  function finishRound(delayMs: number) {
    schedule(() => {
      round++;
      if (round >= plan.length) cb.onComplete(score, maxScore);
      else runRound();
    }, delayMs);
  }

  function runRound() {
    if (destroyed) return;
    const spec = plan[round];
    detective = detectives.length > 0 ? detectives[round % detectives.length] : detective;
    cb.onStatus(`だい ${round + 1} もん / ${plan.length}（${MODE_TAGS[spec.mode].tag}）`);
    if (spec.mode === 'normal') runNormalRound(spec.idx);
    else if (spec.mode === 'room') runRoomRound(spec.idx);
    else runDarkRound(spec.idx);
  }

  /* ================= normal mode (base: navian-change) ================= */

  const normalConfigs = [
    { count: 3, viewMs: 4600, kinds: ['color', 'wings'] as ChangeKind[] },
    { count: 4, viewMs: 4200, kinds: ['color', 'horns', 'wings'] as ChangeKind[] },
    { count: 5, viewMs: 4000, kinds: ['horns', 'ears', 'tail', 'expression'] as ChangeKind[] },
    { count: 6, viewMs: 3800, kinds: ['horns', 'wings', 'tail', 'expression', 'swap'] as ChangeKind[] },
    { count: 6, viewMs: 3400, kinds: ['horns', 'ears', 'tail', 'expression', 'swap'] as ChangeKind[] },
  ];

  function runNormalRound(idx: number) {
    const cfg = practice
      ? { count: 3, viewMs: 4800, kinds: ['color', 'wings'] as ChangeKind[] }
      : normalConfigs[Math.min(4, Math.max(0, idx))];

    const usedColors = [...NAVIAN_COLORS].sort(() => Math.random() - 0.5);
    const beforeList: NavianTraits[] = Array.from({ length: cfg.count }, (_, i) =>
      createRandomTraits({
        mainColor: usedColors[i % usedColors.length],
        expression: 'happy',
      })
    );

    const afterList: NavianTraits[] = beforeList.map((t) => ({ ...t }));
    const kind = pick(cfg.kinds);
    const ci = Math.floor(Math.random() * cfg.count);
    let change: ChangeDesc;

    if (kind === 'swap' && cfg.count >= 3) {
      const other = (ci + 1) % cfg.count;
      const tmp = afterList[ci];
      afterList[ci] = afterList[other];
      afterList[other] = tmp;
      change = {
        changedIdx: ci,
        swapIdx: other,
        hint: 'ヒント：場所がいれかわったナビアンがいるよ！',
        reveal: '2ひきの場所がいれかわったよ！',
      };
    } else if (kind === 'color') {
      const prev = afterList[ci].mainColor;
      const next = pick(NAVIAN_COLORS.filter((c) => c !== prev));
      afterList[ci].mainColor = next;
      change = {
        changedIdx: ci,
        hint: 'ヒント：「からだの色」がかわった子をさがそう！',
        reveal: `色が「${prev} → ${next}」にかわったよ！`,
      };
    } else if (kind === 'horns') {
      const prev = afterList[ci].horns;
      const next = pick(NAVIAN_HORNS.filter((h) => h !== prev));
      afterList[ci].horns = next;
      afterList[ci].hornColor = 'あか';
      change = {
        changedIdx: ci,
        hint: 'ヒント：「角の数」がかわった子をさがそう！',
        reveal: `角が「${prev}本 → ${next}本」にかわったよ！`,
      };
    } else if (kind === 'wings') {
      const prev = afterList[ci].wings;
      afterList[ci].wings = !prev;
      change = {
        changedIdx: ci,
        hint: 'ヒント：「羽のあり・なし」がかわった子をさがそう！',
        reveal: prev ? '羽がなくなったよ！' : '羽がはえたよ！',
      };
    } else if (kind === 'ears') {
      const prev = afterList[ci].ears;
      const next = pick(NAVIAN_EARS.filter((e) => e !== prev));
      afterList[ci].ears = next;
      change = {
        changedIdx: ci,
        hint: 'ヒント：「耳のかたち」がかわった子をさがそう！',
        reveal: `耳が「${prev} → ${next}」にかわったよ！`,
      };
    } else if (kind === 'tail') {
      const prev = afterList[ci].tail;
      const next = pick(NAVIAN_TAILS.filter((t) => t !== prev));
      afterList[ci].tail = next;
      change = {
        changedIdx: ci,
        hint: 'ヒント：「しっぽ」がかわった子をさがそう！',
        reveal: `しっぽが「${prev} → ${next}」にかわったよ！`,
      };
    } else {
      const nextExpr: NavianExpression = pick(['surprised', 'wink', 'sleepy']);
      afterList[ci].expression = nextExpr;
      change = {
        changedIdx: ci,
        hint: 'ヒント：「顔のひょうじょう」がかわった子をさがそう！',
        reveal: '顔のひょうじょうがかわったよ！',
      };
    }

    const cols = cfg.count <= 3 ? 3 : cfg.count === 4 ? 4 : 3;
    const svgSize = cfg.count >= 5 ? 82 : 96;
    let movedToAfter = false;

    container.innerHTML = `
      ${chipHtml(MODE_TAGS.normal.line)}
      <div class="mg-prompt-banner">
        ${modeTagHtml('normal')}<br>
        👀 ナビアンたちのすがたを よくおぼえてね！
        <button type="button" class="btn btn-gold btn-sm" id="nc-skip" style="margin-left:10px;">おぼえた！ ▶</button>
      </div>
      <div class="nc-progress-track"><div class="nc-progress-fill" id="nc-bar"></div></div>
      <div class="nc-grid" style="grid-template-columns: repeat(${cols}, 1fr);">
        ${beforeList
          .map(
            (t, i) => `
          <div class="nc-card">
            <span class="nc-num">${i + 1}</span>
            ${renderNavianSvg(t, { size: svgSize, anim: 'idle' })}
          </div>
        `
          )
          .join('')}
      </div>
      <div class="mg-feedback">色・角・羽・耳・しっぽ・顔をよく見ておこう♪</div>
    `;

    const barEl = container.querySelector('#nc-bar') as HTMLElement | null;
    if (barEl) {
      barEl.style.transition = `width ${cfg.viewMs}ms linear`;
      requestAnimationFrame(() => {
        barEl.style.width = '0%';
      });
    }

    const goCurtain = () => {
      if (destroyed || movedToAfter) return;
      movedToAfter = true;
      audio.playPop();
      container.innerHTML = `
        ${chipHtml('へんしん中だよ… どこが変わるか、ドキドキ！')}
        <div class="nc-curtain-card">
          <div style="font-size:44px;">✨🪄✨</div>
          <div style="font-size:20px;font-weight:800;margin-top:8px;">ナビアンが へんしん中…</div>
        </div>
      `;
      schedule(showAfterPhase, 750);
    };

    container.querySelector('#nc-skip')?.addEventListener('click', goCurtain);
    schedule(goCurtain, cfg.viewMs);

    function showAfterPhase() {
      let locked = false;
      container.innerHTML = `
        ${chipHtml('さっきとくらべて、どこが変わったかな？')}
        <div class="mg-prompt-banner">
          ${modeTagHtml('normal')}<br>
          🪄 <strong>どこが かわったかな？</strong> かわったナビアンをタップしよう！
        </div>
        <div class="nc-grid" style="grid-template-columns: repeat(${cols}, 1fr);" id="nc-after-grid"></div>
        <div class="mg-feedback" id="nc-fb">さっきとちがうナビアンを1ひきタップしてね！</div>
      `;

      const gridEl = container.querySelector('#nc-after-grid') as HTMLElement;
      const fbEl = container.querySelector('#nc-fb') as HTMLElement;

      afterList.forEach((t, i) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'nv-card-btn nc-card-btn';
        btn.innerHTML = `
          <span class="nc-num">${i + 1}</span>
          ${renderNavianSvg(t, { size: svgSize, anim: 'idle' })}
        `;
        btn.addEventListener('click', () => {
          if (destroyed || locked) return;
          const isCorrect = i === change.changedIdx || (change.swapIdx !== undefined && i === change.swapIdx);
          if (isCorrect) {
            locked = true;
            btn.classList.add('found');
            awardPoints();
            audio.playCorrect();
            audio.playNavianCry(t.soundType);
            spawnTapSparkle(btn, '✨ せいかい！', 'ok');
            spawnRoundBurst(container, '🪄');
            setCheerChip(cheerEl(), detective, `みつけたね！${change.reveal}`);
            fbEl.textContent = `すごい観察力！${change.reveal} ✨`;
            fbEl.style.color = '#2a8551';
            finishRound(1100);
          } else {
            mistakes++;
            audio.playWrong();
            btn.classList.remove('wrong');
            void btn.offsetWidth;
            btn.classList.add('wrong');
            spawnTapSparkle(btn, 'ヒント！', 'miss');
            setCheerChip(cheerEl(), detective, 'その子は同じだよ。もう一度くらべてみよう！');
            fbEl.textContent = `💡 ${change.hint}`;
            fbEl.style.color = '#c24545';
          }
        });
        gridEl.appendChild(btn);
      });
    }
  }

  /* ================= room mode (from navian-room-memory) ================= */

  const roomConfigs: RoomLevelConfig[] = [
    { cols: 3, rows: 2, fillCount: 4, navianCount: 2, viewMs: 5200, kinds: ['disappear', 'swap-navian'] },
    { cols: 3, rows: 2, fillCount: 5, navianCount: 2, viewMs: 4800, kinds: ['disappear', 'swap-navian', 'swap-item'] },
    { cols: 4, rows: 2, fillCount: 6, navianCount: 3, viewMs: 4600, kinds: ['disappear', 'move', 'swap-navian'] },
    { cols: 4, rows: 2, fillCount: 7, navianCount: 3, viewMs: 4300, kinds: ['move', 'subtle-trait', 'swap-item', 'disappear'] },
    { cols: 3, rows: 3, fillCount: 8, navianCount: 3, viewMs: 4000, kinds: ['move', 'subtle-trait', 'swap-item'] },
  ];

  function renderSlotContent(entry: SlotEntry, svgSize: number): string {
    if (entry.kind === 'empty') {
      return `<div class="rm-empty-pad">…</div>`;
    }
    if (entry.kind === 'item') {
      return `
        <div class="rm-item-wrap">${entry.item.svg}</div>
        <div class="rm-entry-lbl">${entry.item.label}</div>
      `;
    }
    return `
      <div class="rm-item-wrap">${renderNavianSvg(entry.traits, { size: svgSize, anim: 'idle' })}</div>
      <div class="rm-entry-lbl">${entry.navianName}</div>
    `;
  }

  function runRoomRound(idx: number) {
    const cfg: RoomLevelConfig = practice
      ? { cols: 3, rows: 2, fillCount: 4, navianCount: 2, viewMs: 5600, kinds: ['disappear', 'swap-navian'] }
      : roomConfigs[Math.min(4, Math.max(0, idx))];

    const totalSlots = cfg.cols * cfg.rows;
    const beforeSlots: SlotEntry[] = Array.from({ length: totalSlots }, () => ({ kind: 'empty' }));

    const shuffledIdx = Array.from({ length: totalSlots }, (_, i) => i).sort(() => Math.random() - 0.5);
    const navPool = [...NAVIANS].sort(() => Math.random() - 0.5);
    const itemPool = [...ROOM_ITEMS].sort(() => Math.random() - 0.5);

    for (let k = 0; k < cfg.fillCount; k++) {
      const slotIdx = shuffledIdx[k];
      if (k < cfg.navianCount) {
        const nav = navPool[k % navPool.length];
        beforeSlots[slotIdx] = {
          kind: 'navian',
          navianName: nav.name,
          traits: { ...nav.traits, expression: 'happy' },
        };
      } else {
        const item = itemPool[(k - cfg.navianCount) % itemPool.length];
        beforeSlots[slotIdx] = { kind: 'item', item };
      }
    }

    const afterSlots: SlotEntry[] = beforeSlots.map((s) =>
      s.kind === 'navian'
        ? { kind: 'navian', navianName: s.navianName, traits: { ...s.traits } }
        : s.kind === 'item'
          ? { kind: 'item', item: s.item }
          : { kind: 'empty' }
    );

    const occupiedIndices = beforeSlots.map((s, i) => (s.kind !== 'empty' ? i : -1)).filter((i) => i >= 0);
    const emptyIndices = beforeSlots.map((s, i) => (s.kind === 'empty' ? i : -1)).filter((i) => i >= 0);
    const navianIndices = beforeSlots.map((s, i) => (s.kind === 'navian' ? i : -1)).filter((i) => i >= 0);
    const itemIndices = beforeSlots.map((s, i) => (s.kind === 'item' ? i : -1)).filter((i) => i >= 0);

    let chosenKind = pick(cfg.kinds);
    if (chosenKind === 'move' && emptyIndices.length === 0) chosenKind = 'disappear';
    if (chosenKind === 'swap-item' && itemIndices.length < 1) chosenKind = 'disappear';
    if ((chosenKind === 'swap-navian' || chosenKind === 'subtle-trait') && navianIndices.length < 1) {
      chosenKind = 'disappear';
    }

    const validTargets = new Set<number>();
    let revealMsg = '';
    let hintMsg = '';

    if (chosenKind === 'disappear') {
      const targetSlot = pick(occupiedIndices);
      const removed = afterSlots[targetSlot];
      const name = removed.kind === 'item' ? removed.item.label : removed.kind === 'navian' ? removed.navianName : '';
      afterSlots[targetSlot] = { kind: 'empty' };
      validTargets.add(targetSlot);
      revealMsg = `「${SPOT_NAMES[targetSlot]}」にいた ${name} が いなくなったよ！`;
      hintMsg = 'どこか1か所が「からっぽ」になっているよ！よく見まわしてみよう！';
    } else if (chosenKind === 'move') {
      const fromSlot = pick(occupiedIndices);
      const toSlot = pick(emptyIndices);
      const moved = afterSlots[fromSlot];
      const name = moved.kind === 'item' ? moved.item.label : moved.kind === 'navian' ? moved.navianName : '';
      afterSlots[toSlot] = moved;
      afterSlots[fromSlot] = { kind: 'empty' };
      validTargets.add(fromSlot);
      validTargets.add(toSlot);
      revealMsg = `${name} が「${SPOT_NAMES[fromSlot]}」から「${SPOT_NAMES[toSlot]}」へ おひっこししたよ！`;
      hintMsg = 'どこかのものが べつの場所にうごいたよ！';
    } else if (chosenKind === 'swap-navian') {
      const nSlot = pick(navianIndices);
      const cur = afterSlots[nSlot];
      if (cur.kind === 'navian') {
        const replacement = pick(NAVIANS.filter((n) => n.name !== cur.navianName));
        afterSlots[nSlot] = {
          kind: 'navian',
          navianName: replacement.name,
          traits: { ...replacement.traits, expression: 'wink' },
        };
        validTargets.add(nSlot);
        revealMsg = `「${SPOT_NAMES[nSlot]}」のナビアンが「${cur.navianName} → ${replacement.name}」にいれかわったよ！`;
        hintMsg = 'ナビアンが べつの子にいれかわっている場所をさがそう！';
      }
    } else if (chosenKind === 'swap-item') {
      const iSlot = pick(itemIndices);
      const cur = afterSlots[iSlot];
      if (cur.kind === 'item') {
        const usedIds = new Set(
          beforeSlots.filter((s): s is Extract<SlotEntry, { kind: 'item' }> => s.kind === 'item').map((s) => s.item.id)
        );
        const unused = ROOM_ITEMS.filter((it) => !usedIds.has(it.id));
        const nextItem = unused.length > 0 ? pick(unused) : pick(ROOM_ITEMS.filter((it) => it.id !== cur.item.id));
        afterSlots[iSlot] = { kind: 'item', item: nextItem };
        validTargets.add(iSlot);
        revealMsg = `「${SPOT_NAMES[iSlot]}」のアイテムが「${cur.item.label} → ${nextItem.label}」にかわったよ！`;
        hintMsg = 'おいてあるアイテムが ちがうものにかわった場所をさがそう！';
      }
    } else {
      const nSlot = pick(navianIndices);
      const cur = afterSlots[nSlot];
      if (cur.kind === 'navian') {
        const t = createRandomTraits(cur.traits);
        const traitRoll = Math.random();
        if (traitRoll < 0.35) {
          t.horns = pick(NAVIAN_HORNS.filter((h) => h !== cur.traits.horns));
          t.hornColor = 'あか';
          revealMsg = `${cur.navianName} の「角の数」がかわったよ！`;
          hintMsg = 'ナビアンの「角」や「羽」や「色」をよく見てみよう！';
        } else if (traitRoll < 0.7) {
          t.wings = !cur.traits.wings;
          revealMsg = t.wings ? `${cur.navianName} に「羽」がはえたよ！` : `${cur.navianName} の「羽」がなくなったよ！`;
          hintMsg = 'ナビアンの「羽」があるかどうか思い出してみよう！';
        } else {
          t.mainColor = pick(NAVIAN_COLORS.filter((c) => c !== cur.traits.mainColor));
          revealMsg = `${cur.navianName} の「からだの色」がかわったよ！`;
          hintMsg = 'ナビアンの「からだの色」がかわった子をさがそう！';
        }
        afterSlots[nSlot] = { kind: 'navian', navianName: cur.navianName, traits: t };
        validTargets.add(nSlot);
      }
    }

    const svgSize = cfg.cols >= 4 || cfg.rows >= 3 ? 52 : 60;
    let movedToDoor = false;

    container.innerHTML = `
      ${chipHtml(MODE_TAGS.room.line)}
      <div class="mg-prompt-banner">
        ${modeTagHtml('room')}<br>
        🏠 お部屋のようすを よくおぼえてね！
        <button type="button" class="btn btn-gold btn-sm" id="rm-skip" style="margin-left:8px;">おぼえた！ ▶</button>
      </div>
      <div class="nc-progress-track"><div class="nc-progress-fill" id="rm-bar"></div></div>
      <div class="rm-room">
        <div class="rm-room-roof">🕯️ ふしぎなお部屋 🪟</div>
        <div class="rm-grid" style="grid-template-columns: repeat(${cfg.cols}, 1fr);">
          ${beforeSlots
            .map(
              (entry, i) => `
            <div class="rm-spot${entry.kind === 'empty' ? ' is-empty' : ''}">
              <span class="rm-spot-name">${SPOT_NAMES[i]}</span>
              ${renderSlotContent(entry, svgSize)}
            </div>
          `
            )
            .join('')}
        </div>
      </div>
      <div class="mg-feedback">だれが・なにが・どこにいるか しっかりチェックしよう♪</div>
    `;

    const barEl = container.querySelector('#rm-bar') as HTMLElement | null;
    if (barEl) {
      barEl.style.transition = `width ${cfg.viewMs}ms linear`;
      requestAnimationFrame(() => {
        barEl.style.width = '0%';
      });
    }

    const closeDoor = () => {
      if (destroyed || movedToDoor) return;
      movedToDoor = true;
      audio.playPop();
      container.innerHTML = `
        ${chipHtml('とびらが閉まったよ… どんなお部屋だったかな？')}
        <div class="mg-prompt-banner">🚪 とびらが しまるよ… どんなお部屋だったか思いだそう！</div>
        <div class="rm-door-stage">
          <div class="rm-door-panel rm-door-left">🚪</div>
          <div class="rm-door-center-badge">
            <div style="font-size:34px;">✨🗝️✨</div>
            <div>すこしだけ まっててね…</div>
          </div>
          <div class="rm-door-panel rm-door-right">🚪</div>
        </div>
      `;
      schedule(reopenRoom, 920);
    };

    container.querySelector('#rm-skip')?.addEventListener('click', closeDoor);
    schedule(closeDoor, cfg.viewMs);

    function reopenRoom() {
      if (destroyed) return;
      audio.playSwitchBanner();
      let locked = false;

      container.innerHTML = `
        ${chipHtml('とびらが開いたよ！さっきとくらべてみよう！')}
        <div class="mg-prompt-banner">
          ${modeTagHtml('room')}<br>
          🔎 <strong>とびらがひらいた！どこが かわったかな？</strong> かわった場所をタップしよう！
        </div>
        <div class="rm-room">
          <div class="rm-room-roof">🕯️ さっきのお部屋とくらべてみよう！ 🪟</div>
          <div class="rm-grid" style="grid-template-columns: repeat(${cfg.cols}, 1fr);" id="rm-after-grid"></div>
        </div>
        <div class="mg-feedback" id="rm-fb">いなくなった・うごいた・すがたが変わった場所を1つタップしてね！</div>
      `;

      const gridEl = container.querySelector('#rm-after-grid') as HTMLElement;
      const fbEl = container.querySelector('#rm-fb') as HTMLElement;

      afterSlots.forEach((entry, i) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `rm-spot rm-spot-btn${entry.kind === 'empty' ? ' is-empty' : ''}`;
        btn.innerHTML = `
          <span class="rm-spot-name">${SPOT_NAMES[i]}</span>
          ${renderSlotContent(entry, svgSize)}
        `;
        btn.addEventListener('click', () => {
          if (destroyed || locked) return;
          if (validTargets.has(i)) {
            locked = true;
            btn.classList.add('found');
            awardPoints();
            audio.playCorrect();
            spawnTapSparkle(btn, '✨ みつけた！', 'ok');
            spawnRoundBurst(container, '🗝️');
            setCheerChip(cheerEl(), detective, `大せいかい！${revealMsg}`);
            fbEl.textContent = `大せいかい！${revealMsg} ✨`;
            fbEl.style.color = '#2a8551';
            finishRound(1200);
          } else {
            mistakes++;
            audio.playWrong();
            btn.classList.remove('wrong');
            void btn.offsetWidth;
            btn.classList.add('wrong');
            spawnTapSparkle(btn, 'ここは同じ！', 'miss');
            setCheerChip(cheerEl(), detective, 'そこは同じだよ。もう一度見まわしてみよう！');
            fbEl.textContent = `💡 ${hintMsg}`;
            fbEl.style.color = '#c24545';
          }
        });
        gridEl.appendChild(btn);
      });
    }
  }

  /* ================= dark mode (from navian-dark-explore) ================= */

  const darkConfigs: CaveLevelConfig[] = [
    { cols: 3, rows: 2, navianCount: 2, flashMs: 1850, lightRadiusPct: 75, sweepZones: 1, allowCountQ: true, allowColorCountQ: false },
    { cols: 3, rows: 2, navianCount: 3, flashMs: 1350, lightRadiusPct: 62, sweepZones: 1, allowCountQ: true, allowColorCountQ: false },
    { cols: 3, rows: 3, navianCount: 4, flashMs: 1100, lightRadiusPct: 48, sweepZones: 2, allowCountQ: true, allowColorCountQ: true },
    { cols: 3, rows: 3, navianCount: 5, flashMs: 880, lightRadiusPct: 40, sweepZones: 2, allowCountQ: true, allowColorCountQ: true },
    { cols: 4, rows: 3, navianCount: 6, flashMs: 700, lightRadiusPct: 34, sweepZones: 2, allowCountQ: true, allowColorCountQ: true },
  ];

  function runDarkRound(idx: number) {
    const cfg: CaveLevelConfig = practice
      ? { cols: 2, rows: 2, navianCount: 2, flashMs: 2100, lightRadiusPct: 85, sweepZones: 1, allowCountQ: false, allowColorCountQ: false }
      : darkConfigs[Math.min(4, Math.max(0, idx))];

    const totalSpots = cfg.cols * cfg.rows;
    const spotIndices = Array.from({ length: totalSpots }, (_, i) => i).sort(() => Math.random() - 0.5);
    const chosenSpots = spotIndices.slice(0, cfg.navianCount);

    const askCount = cfg.allowCountQ && round % 2 === 1;
    const pool = [...NAVIANS].sort(() => Math.random() - 0.5);

    const occupants = new Map<number, NavianDef>();
    chosenSpots.forEach((spot, i) => {
      occupants.set(spot, pool[i % pool.length]);
    });

    const targetSpot = chosenSpots[0];
    const targetNav = occupants.get(targetSpot)!;

    let qType: 'where' | 'count-total' | 'count-color' = 'where';
    const targetColor = targetNav.traits.mainColor;
    if (askCount) {
      qType = cfg.allowColorCountQ && Math.random() < 0.55 ? 'count-color' : 'count-total';
    }

    const colorCount = [...occupants.values()].filter((n) => n.traits.mainColor === targetColor).length;
    const svgSize = cfg.cols >= 4 ? 54 : 64;

    container.innerHTML = `
      ${chipHtml(MODE_TAGS.dark.line)}
      <div class="mg-prompt-banner dk-banner" id="dk-banner">
        ${modeTagHtml('dark')}<br>
        🔦 いまからライトが光るよ！洞窟の中のナビアンを よく見ておぼえよう！
      </div>
      <div class="dk-cave" id="dk-cave">
        <div class="dk-grid" style="grid-template-columns: repeat(${cfg.cols}, 1fr);" id="dk-grid"></div>
        <div class="dk-darkness" id="dk-darkness"></div>
      </div>
      <div id="dk-answer-row" class="dk-answer-row"></div>
      <div class="mg-feedback" id="dk-fb">ライトが 一瞬だけ照らすから 集中して見ててね！✨</div>
    `;

    const gridEl = container.querySelector('#dk-grid') as HTMLElement;
    const darkEl = container.querySelector('#dk-darkness') as HTMLElement;
    const bannerEl = container.querySelector('#dk-banner') as HTMLElement;
    const answerRow = container.querySelector('#dk-answer-row') as HTMLElement;
    const fbEl = container.querySelector('#dk-fb') as HTMLElement;

    const spotButtons: HTMLButtonElement[] = [];

    for (let i = 0; i < totalSpots; i++) {
      const nav = occupants.get(i);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'dk-spot-btn';
      btn.innerHTML = nav
        ? `<div class="dk-nav-inner">${renderNavianSvg(nav.traits, { size: svgSize, anim: 'idle' })}</div>`
        : `<div class="dk-rock-inner">🪨</div>`;
      gridEl.appendChild(btn);
      spotButtons.push(btn);
    }

    const setSpotVis = (visible: boolean) => {
      spotButtons.forEach((b) => {
        b.classList.toggle('is-hidden', !visible);
      });
    };

    const flashCave = (onDone: () => void) => {
      setSpotVis(true);
      if (cfg.sweepZones === 1) {
        darkEl.style.background = `radial-gradient(circle at 50% 50%, rgba(255,248,200,0.06) 0%, rgba(18,22,42,0.12) ${cfg.lightRadiusPct}%, rgba(10,12,26,0.94) 100%)`;
        darkEl.classList.add('lit');
        audio.playChirp();
        schedule(() => {
          darkEl.style.background = '';
          darkEl.classList.remove('lit');
          setSpotVis(false);
          onDone();
        }, cfg.flashMs);
      } else {
        darkEl.style.background = `radial-gradient(circle at 28% 50%, rgba(255,248,200,0.05) 0%, rgba(18,22,42,0.12) ${cfg.lightRadiusPct}%, rgba(10,12,26,0.96) 82%)`;
        darkEl.classList.add('lit');
        audio.playChirp();
        schedule(() => {
          darkEl.style.background = `radial-gradient(circle at 74% 50%, rgba(255,248,200,0.05) 0%, rgba(18,22,42,0.12) ${cfg.lightRadiusPct}%, rgba(10,12,26,0.96) 82%)`;
          audio.playPop();
          schedule(() => {
            darkEl.style.background = '';
            darkEl.classList.remove('lit');
            setSpotVis(false);
            onDone();
          }, cfg.flashMs);
        }, cfg.flashMs);
      }
    };

    setSpotVis(false);
    schedule(() => {
      flashCave(enterQuestionPhase);
    }, 550);

    function enterQuestionPhase() {
      if (destroyed) return;
      let locked = false;

      if (qType === 'where') {
        bannerEl.innerHTML = `
          ${modeTagHtml('dark')}<br>
          <span class="shf-target-chip">
            ${renderNavianSvg(targetNav.traits, { size: 44, anim: 'idle' })}
            <span><strong>${targetNav.name}</strong></span>
          </span>
          <span>🔦 さっき「${targetNav.name}」は どこにいたかな？</span>
          ${practice ? `<button type="button" class="btn btn-gold btn-sm" id="dk-peek">🔦 チラッと照らす</button>` : ''}
        `;
        fbEl.textContent = '暗やみの洞窟のなかから、いた場所をタップしよう！';
        fbEl.style.color = '#473221';

        container.querySelector('#dk-peek')?.addEventListener('click', () => {
          if (destroyed || locked) return;
          flashCave(() => {});
        });

        spotButtons.forEach((btn, i) => {
          btn.classList.add('is-clickable');
          btn.addEventListener('click', () => {
            if (destroyed || locked) return;
            if (i === targetSpot) {
              locked = true;
              setSpotVis(true);
              darkEl.classList.add('lit');
              darkEl.style.background = 'rgba(255,255,255,0.02)';
              btn.classList.add('found');
              awardPoints();
              audio.playCorrect();
              audio.playNavianCry(targetNav.traits.soundType);
              spawnTapSparkle(btn, '🔦 みつけた！', 'ok');
              spawnRoundBurst(container, '🔦');
              setCheerChip(cheerEl(), detective, `すごい記憶力！「${targetNav.name}」は そこにいたね！`);
              fbEl.textContent = `すごい記憶力！「${targetNav.name}」は そこにいたね！✨`;
              fbEl.style.color = '#2a8551';
              finishRound(1150);
            } else {
              mistakes++;
              audio.playWrong();
              btn.classList.remove('wrong');
              void btn.offsetWidth;
              btn.classList.add('wrong');
              const wasHere = occupants.get(i);
              spawnTapSparkle(btn, wasHere ? `${wasHere.name}だった` : 'いないよ', 'miss');
              const targetRow = Math.floor(targetSpot / cfg.cols) + 1;
              setCheerChip(cheerEl(), detective, 'そこじゃないみたい。光った場面を思いだそう！');
              fbEl.textContent = `💡 ヒント：上から ${targetRow}だんめ のあたりを思いだしてみよう！`;
              fbEl.style.color = '#c24545';
            }
          });
        });
      } else {
        const expectedCount = qType === 'count-total' ? cfg.navianCount : colorCount;
        const promptText =
          qType === 'count-total'
            ? '🔦 洞窟の中に ナビアンは「ぜんぶで なんびき」いたかな？'
            : `🔦 「${targetColor}いろ」のナビアンは なんびき いたかな？`;

        bannerEl.innerHTML = `
          ${modeTagHtml('dark')}<br>
          <span>${promptText}</span>
          ${practice ? `<button type="button" class="btn btn-gold btn-sm" id="dk-peek">🔦 チラッと照らす</button>` : ''}
        `;
        fbEl.textContent = '下の数字ボタンから えらんでね！';
        fbEl.style.color = '#473221';

        container.querySelector('#dk-peek')?.addEventListener('click', () => {
          if (destroyed || locked) return;
          flashCave(() => {});
        });

        const opts = new Set<number>([expectedCount]);
        const minOpt = qType === 'count-color' ? 0 : 1;
        const maxOpt = Math.max(expectedCount + 2, cfg.navianCount + 1);
        while (opts.size < 4) {
          opts.add(minOpt + Math.floor(Math.random() * (maxOpt - minOpt + 1)));
        }
        const sortedOpts = [...opts].sort((a, b) => a - b);

        sortedOpts.forEach((num) => {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'btn btn-sky dk-count-btn';
          btn.textContent = `${num} ひき`;
          btn.addEventListener('click', () => {
            if (destroyed || locked) return;
            if (num === expectedCount) {
              locked = true;
              setSpotVis(true);
              darkEl.classList.add('lit');
              darkEl.style.background = 'rgba(255,255,255,0.02)';
              btn.classList.add('btn-emerald');
              awardPoints();
              audio.playCorrect();
              spawnTapSparkle(btn, '✨ せいかい！', 'ok');
              spawnRoundBurst(container, '🔦');
              setCheerChip(cheerEl(), detective, `大せいかい！こたえは「${expectedCount}ひき」だったよ！`);
              fbEl.textContent = `大せいかい！こたえは「${expectedCount}ひき」だったよ！✨`;
              fbEl.style.color = '#2a8551';
              finishRound(1150);
            } else {
              mistakes++;
              audio.playWrong();
              spawnTapSparkle(btn, 'おしい！', 'miss');
              setCheerChip(cheerEl(), detective, 'おしい！もう一度、光った場面を思いだそう！');
              fbEl.textContent =
                num < expectedCount ? '💡 もう少し たくさん いたよ！' : '💡 もう少し すくなかったかも！';
              fbEl.style.color = '#c24545';
            }
          });
          answerRow.appendChild(btn);
        });
      }
    }
  }

  runRound();

  return {
    destroy() {
      destroyed = true;
      timers.forEach((id) => clearTimeout(id));
    },
  };
}
