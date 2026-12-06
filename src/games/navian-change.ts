import { audio } from '../audio';
import {
  createRandomTraits,
  NAVIAN_COLORS,
  NAVIAN_EARS,
  NAVIAN_HORNS,
  NAVIAN_TAILS,
} from '../data/monsters';
import { NavianExpression, NavianTraits } from '../types';
import { MiniGameCallbacks, MiniGameInstance, spawnRoundBurst, spawnTapSparkle } from './minigame-runner';
import { renderNavianSvg } from './navian-svg';

function pick<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

type ChangeKind = 'color' | 'horns' | 'wings' | 'ears' | 'tail' | 'expression' | 'swap';

interface ChangeDesc {
  changedIdx: number;
  swapIdx?: number;
  hint: string;
  reveal: string;
}

export function startNavianChange(
  container: HTMLElement,
  level: number,
  practice: boolean,
  cb: MiniGameCallbacks
): MiniGameInstance {
  let destroyed = false;
  const timers: number[] = [];

  const configs = [
    { count: 3, viewMs: 4600, kinds: ['color', 'wings'] as ChangeKind[], rounds: 3 },
    { count: 4, viewMs: 4200, kinds: ['color', 'horns', 'wings'] as ChangeKind[], rounds: 4 },
    { count: 5, viewMs: 4000, kinds: ['horns', 'ears', 'tail', 'expression'] as ChangeKind[], rounds: 4 },
    { count: 6, viewMs: 3800, kinds: ['horns', 'wings', 'tail', 'expression', 'swap'] as ChangeKind[], rounds: 4 },
    { count: 6, viewMs: 3400, kinds: ['horns', 'ears', 'tail', 'expression', 'swap'] as ChangeKind[], rounds: 5 },
  ];
  const cfg = practice
    ? { count: 3, viewMs: 4800, kinds: ['color', 'wings'] as ChangeKind[], rounds: 2 }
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

  function startRound() {
    cb.onStatus(`だい ${round + 1} もん / ${cfg.rounds}`);

    // Create distinct lineup of Navians
    const usedColors = [...NAVIAN_COLORS].sort(() => Math.random() - 0.5);
    const beforeList: NavianTraits[] = Array.from({ length: cfg.count }, (_, idx) =>
      createRandomTraits({
        mainColor: usedColors[idx % usedColors.length],
        expression: 'happy',
      })
    );

    // Clone & apply 1 clear change
    const afterList: NavianTraits[] = beforeList.map((t) => ({ ...t }));
    const kind = pick(cfg.kinds);
    const idx = Math.floor(Math.random() * cfg.count);
    let change: ChangeDesc;

    if (kind === 'swap' && cfg.count >= 3) {
      const other = (idx + 1) % cfg.count;
      const tmp = afterList[idx];
      afterList[idx] = afterList[other];
      afterList[other] = tmp;
      change = {
        changedIdx: idx,
        swapIdx: other,
        hint: 'ヒント：場所がいれかわったナビアンがいるよ！',
        reveal: '2ひきの場所がいれかわったよ！',
      };
    } else if (kind === 'color') {
      const prev = afterList[idx].mainColor;
      const next = pick(NAVIAN_COLORS.filter((c) => c !== prev));
      afterList[idx].mainColor = next;
      change = {
        changedIdx: idx,
        hint: 'ヒント：「からだの色」がかわった子をさがそう！',
        reveal: `色が「${prev} → ${next}」にかわったよ！`,
      };
    } else if (kind === 'horns') {
      const prev = afterList[idx].horns;
      const next = pick(NAVIAN_HORNS.filter((h) => h !== prev));
      afterList[idx].horns = next;
      afterList[idx].hornColor = 'あか';
      change = {
        changedIdx: idx,
        hint: 'ヒント：「角の数」がかわった子をさがそう！',
        reveal: `角が「${prev}本 → ${next}本」にかわったよ！`,
      };
    } else if (kind === 'wings') {
      const prev = afterList[idx].wings;
      afterList[idx].wings = !prev;
      change = {
        changedIdx: idx,
        hint: 'ヒント：「羽のあり・なし」がかわった子をさがそう！',
        reveal: prev ? '羽がなくなったよ！' : '羽がはえたよ！',
      };
    } else if (kind === 'ears') {
      const prev = afterList[idx].ears;
      const next = pick(NAVIAN_EARS.filter((e) => e !== prev));
      afterList[idx].ears = next;
      change = {
        changedIdx: idx,
        hint: 'ヒント：「耳のかたち」がかわった子をさがそう！',
        reveal: `耳が「${prev} → ${next}」にかわったよ！`,
      };
    } else if (kind === 'tail') {
      const prev = afterList[idx].tail;
      const next = pick(NAVIAN_TAILS.filter((t) => t !== prev));
      afterList[idx].tail = next;
      change = {
        changedIdx: idx,
        hint: 'ヒント：「しっぽ」がかわった子をさがそう！',
        reveal: `しっぽが「${prev} → ${next}」にかわったよ！`,
      };
    } else {
      const nextExpr: NavianExpression = pick(['surprised', 'wink', 'sleepy']);
      afterList[idx].expression = nextExpr;
      change = {
        changedIdx: idx,
        hint: 'ヒント：「顔のひょうじょう」がかわった子をさがそう！',
        reveal: '顔のひょうじょうがかわったよ！',
      };
    }

    const cols = cfg.count <= 3 ? 3 : cfg.count === 4 ? 4 : 3;
    const svgSize = cfg.count >= 5 ? 82 : 96;
    let movedToAfter = false;

    // Phase 1: Memorize
    container.innerHTML = `
      <div class="mg-prompt-banner">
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
        <div class="mg-prompt-banner">
          🪄 <strong>どこが かわったかな？</strong>
          ${change.swapIdx !== undefined ? '入れかわった2ひきを どちらもタップしよう！' : 'かわったナビアンをタップしよう！'}
        </div>
        <div class="nc-grid" style="grid-template-columns: repeat(${cols}, 1fr);" id="nc-after-grid"></div>
        <div class="mg-feedback" id="nc-fb">${change.swapIdx !== undefined ? '入れかわった2ひきをタップしてね！' : 'さっきとちがうナビアンを1ひきタップしてね！'}</div>
      `;

      const gridEl = container.querySelector('#nc-after-grid') as HTMLElement;
      const fbEl = container.querySelector('#nc-fb') as HTMLElement;

      const changedIndices = new Set<number>([
        change.changedIdx,
        ...(change.swapIdx !== undefined ? [change.swapIdx] : []),
      ]);
      const foundIndices = new Set<number>();

      afterList.forEach((t, i) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'nv-card-btn nc-card-btn';
        btn.innerHTML = `
          <span class="nc-num">${i + 1}</span>
          ${renderNavianSvg(t, { size: svgSize, anim: 'idle' })}
        `;
        btn.addEventListener('click', () => {
          if (destroyed || locked || foundIndices.has(i)) return;
          if (changedIndices.has(i)) {
            foundIndices.add(i);
            btn.classList.add('found');
            audio.playCorrect();
            audio.playNavianCry(t.soundType);
            spawnTapSparkle(btn, '✨ せいかい！', 'ok');

            if (foundIndices.size === changedIndices.size) {
              locked = true;
              score += Math.max(12, 25 - mistakes * 4);
              mistakes = 0;
              spawnRoundBurst(container, '🪄');
              fbEl.textContent = `すごい観察力！${change.reveal} ✨`;
              fbEl.style.color = '#2a8551';
              round++;
              schedule(() => (round >= cfg.rounds ? cb.onComplete(score, maxScore) : startRound()), 1100);
            } else {
              fbEl.textContent = 'そこだよ！もう1ひきも見つけよう！';
              fbEl.style.color = '#2a8551';
            }
          } else {
            mistakes++;
            audio.playWrong();
            btn.classList.remove('wrong');
            void btn.offsetWidth;
            btn.classList.add('wrong');
            spawnTapSparkle(btn, 'ヒント！', 'miss');
            fbEl.textContent = `💡 ${change.hint}`;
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
