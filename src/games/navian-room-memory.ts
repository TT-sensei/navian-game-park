import { audio } from '../audio';
import { createRandomTraits, NAVIAN_COLORS, NAVIAN_HORNS, NAVIANS } from '../data/monsters';
import { NavianTraits } from '../types';
import { MiniGameCallbacks, MiniGameInstance, spawnRoundBurst, spawnTapSparkle } from './minigame-runner';
import { renderNavianSvg } from './navian-svg';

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
  rounds: number;
  kinds: RoomChangeKind[];
}

function pick<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

export function startNavianRoomMemory(
  container: HTMLElement,
  level: number,
  practice: boolean,
  cb: MiniGameCallbacks
): MiniGameInstance {
  let destroyed = false;
  const timers: number[] = [];

  const configs: RoomLevelConfig[] = [
    { cols: 3, rows: 2, fillCount: 4, navianCount: 2, viewMs: 5200, rounds: 3, kinds: ['disappear', 'swap-navian'] },
    { cols: 3, rows: 2, fillCount: 5, navianCount: 2, viewMs: 4800, rounds: 4, kinds: ['disappear', 'swap-navian', 'swap-item'] },
    { cols: 4, rows: 2, fillCount: 6, navianCount: 3, viewMs: 4600, rounds: 4, kinds: ['disappear', 'move', 'swap-navian'] },
    { cols: 4, rows: 2, fillCount: 7, navianCount: 3, viewMs: 4300, rounds: 4, kinds: ['move', 'subtle-trait', 'swap-item', 'disappear'] },
    { cols: 3, rows: 3, fillCount: 8, navianCount: 3, viewMs: 4000, rounds: 5, kinds: ['move', 'subtle-trait', 'swap-item'] },
  ];

  const cfg: RoomLevelConfig = practice
    ? { cols: 3, rows: 2, fillCount: 4, navianCount: 2, viewMs: 5600, rounds: 2, kinds: ['disappear', 'swap-navian'] }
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

  function startRound() {
    if (destroyed) return;
    cb.onStatus(`だい ${round + 1} もん / ${cfg.rounds}`);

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

    const occupiedIndices = beforeSlots
      .map((s, idx) => (s.kind !== 'empty' ? idx : -1))
      .filter((idx) => idx >= 0);
    const emptyIndices = beforeSlots
      .map((s, idx) => (s.kind === 'empty' ? idx : -1))
      .filter((idx) => idx >= 0);
    const navianIndices = beforeSlots
      .map((s, idx) => (s.kind === 'navian' ? idx : -1))
      .filter((idx) => idx >= 0);
    const itemIndices = beforeSlots
      .map((s, idx) => (s.kind === 'item' ? idx : -1))
      .filter((idx) => idx >= 0);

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
      hintMsg = 'どこかのお部屋スポットのものが べつの場所にうごいたよ！';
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
      // subtle-trait on a Navian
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

    // Phase 1: Observe Room
    container.innerHTML = `
      <div class="mg-prompt-banner">
        🏠 お部屋のようすを よくおぼえてね！
        <button type="button" class="btn btn-gold btn-sm" id="rm-skip" style="margin-left:8px;">おぼえた！ ▶</button>
      </div>
      <div class="nc-progress-track"><div class="nc-progress-fill" id="rm-bar"></div></div>
      <div class="rm-room">
        <div class="rm-room-roof">🕯️ ふしぎなお部屋（${round + 1}/${cfg.rounds}） 🪟</div>
        <div class="rm-grid" style="grid-template-columns: repeat(${cfg.cols}, 1fr);">
          ${beforeSlots
            .map(
              (entry, idx) => `
            <div class="rm-spot${entry.kind === 'empty' ? ' is-empty' : ''}">
              <span class="rm-spot-name">${SPOT_NAMES[idx]}</span>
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
        <div class="mg-prompt-banner">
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

      afterSlots.forEach((entry, idx) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `rm-spot rm-spot-btn${entry.kind === 'empty' ? ' is-empty' : ''}`;
        btn.innerHTML = `
          <span class="rm-spot-name">${SPOT_NAMES[idx]}</span>
          ${renderSlotContent(entry, svgSize)}
        `;
        btn.addEventListener('click', () => {
          if (destroyed || locked) return;
          if (validTargets.has(idx)) {
            locked = true;
            btn.classList.add('found');
            score += Math.max(12, 25 - mistakes * 4);
            mistakes = 0;
            audio.playCorrect();
            spawnTapSparkle(btn, '✨ みつけた！', 'ok');
            spawnRoundBurst(container, '🗝️');
            fbEl.textContent = `大せいかい！${revealMsg} ✨`;
            fbEl.style.color = '#2a8551';
            round++;
            schedule(() => (round >= cfg.rounds ? cb.onComplete(score, maxScore) : startRound()), 1200);
          } else {
            mistakes++;
            audio.playWrong();
            btn.classList.remove('wrong');
            void btn.offsetWidth;
            btn.classList.add('wrong');
            spawnTapSparkle(btn, 'ここは同じ！', 'miss');
            fbEl.textContent = `💡 ${hintMsg}`;
            fbEl.style.color = '#c24545';
          }
        });
        gridEl.appendChild(btn);
      });
    }
  }

  startRound();

  return {
    destroy() {
      destroyed = true;
      timers.forEach((id) => clearTimeout(id));
    },
  };
}
