import { audio } from '../audio';
import { NAVIANS } from '../data/monsters';
import { NavianDef } from '../types';
import {
  MiniGameCallbacks,
  MiniGameInstance,
  getNaviansForMiniGame,
  renderNavianCheerChip,
  setCheerChip,
  spawnRoundBurst,
  spawnTapSparkle,
} from './minigame-runner';

interface ShuffleLevelConfig {
  boxes: number;
  swaps: number;
  swapMs: number;
  revealMs: number;
  rounds: number;
  /** How many Navians to track at once (Lv.5 = 2). */
  targets: number;
  /** Lv.4+: interleave treasure-location style position-memory rounds. */
  memoryRounds: boolean;
}

const BOX_THEMES = [
  { roof: '#eb5959', stripe: '#fff4dc', body: '#d94848', trim: '#ffd15c' },
  { roof: '#4a99eb', stripe: '#e8f6ff', body: '#357ec9', trim: '#ffd15c' },
  { roof: '#44b574', stripe: '#eafcf0', body: '#2f965a', trim: '#ffe082' },
  { roof: '#9c6de0', stripe: '#f5eeff', body: '#7c4fc2', trim: '#ffe082' },
  { roof: '#f09137', stripe: '#fff5e6', body: '#cf741f', trim: '#fff4dc' },
];

// Position-memory round (treasure-location absorption): fixed gentle layout.
const MEMORY = { cols: 3, rows: 2, targets: 3, showMs: 2600 };

export function startNavianShuffleCarnival(
  container: HTMLElement,
  level: number,
  practice: boolean,
  cb: MiniGameCallbacks
): MiniGameInstance {
  let destroyed = false;
  const timers: number[] = [];

  const configs: ShuffleLevelConfig[] = [
    { boxes: 3, swaps: 4, swapMs: 700, revealMs: 2200, rounds: 3, targets: 1, memoryRounds: false },
    { boxes: 3, swaps: 6, swapMs: 560, revealMs: 2000, rounds: 4, targets: 1, memoryRounds: false },
    { boxes: 4, swaps: 6, swapMs: 500, revealMs: 1900, rounds: 4, targets: 1, memoryRounds: false },
    { boxes: 4, swaps: 8, swapMs: 410, revealMs: 1700, rounds: 4, targets: 1, memoryRounds: true },
    { boxes: 5, swaps: 10, swapMs: 340, revealMs: 1600, rounds: 5, targets: 2, memoryRounds: false },
  ];

  const cfg: ShuffleLevelConfig = practice
    ? { boxes: 3, swaps: 3, swapMs: 760, revealMs: 2400, rounds: 2, targets: 1, memoryRounds: false }
    : configs[Math.min(4, Math.max(0, level - 1))];

  // Track 1: the stars are real catalog Navians from this land's pool.
  const pool = getNaviansForMiniGame('kirikae');
  const castPool = pool.length >= cfg.boxes ? pool : NAVIANS;
  const guide = pool[3] ?? pool[0] ?? NAVIANS[0];

  let round = 0;
  let score = 0;
  const maxScore = cfg.rounds * 25;

  const schedule = (fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      if (!destroyed) fn();
    }, ms);
    timers.push(id);
  };

  function shuffled<T>(arr: T[]): T[] {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function pickCast(count: number): NavianDef[] {
    return shuffled(castPool).slice(0, count);
  }

  const namesOf = (list: NavianDef[]) => list.map((n) => `「${n.name}」`).join('と');

  function finishRound(delayMs: number) {
    round++;
    schedule(() => (round >= cfg.rounds ? cb.onComplete(score, maxScore) : startRound()), delayMs);
  }

  function startRound() {
    if (destroyed) return;
    cb.onStatus(`だい ${round + 1} もん / ${cfg.rounds}`);
    // Lv.4: shuffle rounds and position-memory rounds alternate (memory on odd rounds).
    if (cfg.memoryRounds && round % 2 === 1) {
      startMemoryRound();
    } else {
      startShuffleRound();
    }
  }

  // ---------- Shuffle round (single target Lv.1-4 / dual target Lv.5) ----------
  function startShuffleRound() {
    const cast = pickCast(cfg.boxes);
    const targetBoxIdxs = shuffled(Array.from({ length: cfg.boxes }, (_, i) => i)).slice(0, cfg.targets);
    const targets = targetBoxIdxs.map((i) => cast[i]);
    const targetSet = new Set(targetBoxIdxs);
    const dual = cfg.targets > 1;

    // slotOfBox[boxIdx] = visual slot 0..(cfg.boxes-1)
    const slotOfBox = Array.from({ length: cfg.boxes }, (_, i) => i);
    const openedBoxes = new Set<number>();
    const foundBoxes = new Set<number>();
    let phase: 'reveal' | 'shuffling' | 'guess' | 'done' = 'reveal';
    let shuffleStarted = false;
    let mistakes = 0;

    const chipsHtml = targets
      .map(
        (t, k) => `
        <span class="shf-target-chip" id="shf-chip-${k}">
          <img class="tile-navian-img" src="${t.uiIcon}" alt="${t.name}">
          <span><strong>${t.name}</strong></span>
        </span>`
      )
      .join('');

    container.innerHTML = `
      <div class="mg-prompt-banner shf-banner" id="shf-banner">
        ${chipsHtml}
        <span id="shf-prompt-text">🌟 ${dual ? 'この2ひき' : 'この子'}が どの箱にはいるか おぼえてね！</span>
        <button type="button" class="btn btn-gold btn-sm" id="shf-skip-reveal">シャッフル開始 ▶</button>
      </div>
      ${dual ? '<div class="ns-mode-tag">👀 2ひき どうじ追跡ラウンド！</div>' : ''}
      ${renderNavianCheerChip(
        guide,
        dual
          ? '2ひきとも 追いかけるよ！ まず どっちの箱から 見るか 決めよう♪'
          : `${namesOf(targets)}の箱を いっしょに 追いかけよう！ 目を はなさないでね♪`,
        'shf-cheer'
      )}
      <div class="shf-stage" id="shf-stage">
        <div class="shf-curtain-rail"></div>
        <div class="shf-boxes-track" id="shf-track" style="--box-count:${cfg.boxes};"></div>
      </div>
      <div class="mg-feedback" id="shf-fb">カーテンがしまる前に ${namesOf(targets)} の場所をよく見ておこう♪</div>
    `;

    const trackEl = container.querySelector('#shf-track') as HTMLElement;
    const promptEl = container.querySelector('#shf-prompt-text') as HTMLElement;
    const skipBtn = container.querySelector('#shf-skip-reveal') as HTMLButtonElement;
    const fbEl = container.querySelector('#shf-fb') as HTMLElement;
    const cheerEl = container.querySelector('#shf-cheer') as HTMLElement | null;

    const boxEls: HTMLButtonElement[] = [];
    const slotLeftPct = (slot: number) => ((slot + 0.5) / cfg.boxes) * 100;

    for (let i = 0; i < cfg.boxes; i++) {
      const theme = BOX_THEMES[i % BOX_THEMES.length];
      const nav = cast[i];
      const isTarget = targetSet.has(i);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `shf-box is-open${isTarget ? ' is-target' : ''}`;
      btn.style.left = `${slotLeftPct(slotOfBox[i])}%`;
      btn.style.setProperty('--arc-y', '0px');
      btn.style.setProperty('--roof', theme.roof);
      btn.style.setProperty('--stripe', theme.stripe);
      btn.style.setProperty('--body', theme.body);
      btn.style.setProperty('--trim', theme.trim);
      btn.innerHTML = `
        <div class="shf-roof">
          <span class="shf-box-tag">${isTarget ? '🎯 この子！' : '🎪'}</span>
        </div>
        <div class="shf-interior">
          <div class="shf-navian-wrap" style="flex-direction:column;gap:1px;">
            <img class="hn-tile-img" src="${nav.uiIcon}" alt="${nav.name}">
            <span class="tile-navian-name">${nav.emoji} ${nav.name}</span>
          </div>
          <div class="shf-curtain">
            <span class="shf-qmark">?</span>
          </div>
        </div>
      `;

      btn.addEventListener('click', () => {
        if (destroyed || phase !== 'guess' || openedBoxes.has(i)) return;
        openedBoxes.add(i);
        btn.classList.remove('is-closed');

        if (targetSet.has(i)) {
          foundBoxes.add(i);
          btn.classList.add('is-open', 'found');
          audio.playCorrect();
          audio.playNavianCry(nav.traits.soundType);
          spawnTapSparkle(btn, `${nav.emoji} はっけん！`, 'ok');

          // Mark this target's chip as found.
          const chipIdx = targetBoxIdxs.indexOf(i);
          const chipEl = container.querySelector(`#shf-chip-${chipIdx}`) as HTMLElement | null;
          if (chipEl) {
            chipEl.style.background = '#d9f6df';
            chipEl.style.borderColor = '#44b574';
            chipEl.insertAdjacentHTML('beforeend', '<span>✅</span>');
          }

          if (!dual) {
            // Single target: classic scoring (gentle floor, mistakes only soften it).
            phase = 'done';
            score += Math.max(12, 25 - mistakes * 5);
            spawnRoundBurst(container, '🎪');
            promptEl.textContent = `🎉 せいかい！「${nav.name}」はここだったよ！`;
            fbEl.textContent = 'すごい動体視力！バッチリ追えたね！✨';
            fbEl.style.color = '#2a8551';
            setCheerChip(cheerEl, guide, 'やったね！ 目で追うのが とっても上手だったよ✨');
            schedule(() => {
              boxEls.forEach((b) => {
                b.classList.remove('is-closed');
                b.classList.add('is-open');
              });
            }, 260);
            finishRound(1250);
          } else {
            // Dual target: partial credit per Navian found.
            score += 10;
            const remaining = targets.filter((_, k) => !foundBoxes.has(targetBoxIdxs[k]));
            if (foundBoxes.size >= cfg.targets) {
              phase = 'done';
              score += Math.max(0, 5 - mistakes * 2);
              spawnRoundBurst(container, '🎪');
              promptEl.textContent = `🎉 2ひきとも はっけん！「${targets[0].name}」と「${targets[1].name}」だよ！`;
              fbEl.textContent = '2ひき同時追跡、かんぺき！どっちも見失わなかったね！✨';
              fbEl.style.color = '#2a8551';
              setCheerChip(cheerEl, guide, 'すごーい！ 2ひきとも 見つけられたね！ 目が大かつやくだったよ✨');
              schedule(() => {
                boxEls.forEach((b) => {
                  b.classList.remove('is-closed');
                  b.classList.add('is-open');
                });
              }, 260);
              finishRound(1400);
            } else {
              fbEl.textContent = `${nav.emoji}「${nav.name}」はっけん！ あと ${remaining.length}ひき、${namesOf(remaining)}は どこにいったかな？`;
              fbEl.style.color = '#2a8551';
              setCheerChip(cheerEl, guide, `いいぞ！ あと${namesOf(remaining)}だけだよ。どの箱を 見ていたっけ？`);
            }
          }
        } else {
          mistakes++;
          audio.playWrong();
          btn.classList.remove('wrong');
          void btn.offsetWidth;
          btn.classList.add('is-open', 'wrong');
          spawnTapSparkle(btn, `${nav.name}だった！`, 'miss');
          const remaining = targets.filter((_, k) => !foundBoxes.has(targetBoxIdxs[k]));
          fbEl.textContent = `あれれ、ここは「${nav.name}」だったよ！ ${namesOf(remaining)}は のこりの箱の どこかな？`;
          fbEl.style.color = '#c24545';
          setCheerChip(cheerEl, guide, 'おしい！ その箱の子は だれだった？ ヒントを つかって もういちど考えよう♪');
        }
      });

      trackEl.appendChild(btn);
      boxEls.push(btn);
    }

    const beginShuffle = () => {
      if (destroyed || shuffleStarted) return;
      shuffleStarted = true;
      skipBtn.style.display = 'none';
      phase = 'shuffling';
      audio.playPop();

      // Close all curtains
      boxEls.forEach((b) => {
        b.classList.remove('is-open', 'is-target');
        b.classList.add('is-closed');
        const tag = b.querySelector('.shf-box-tag');
        if (tag) tag.textContent = '🎪';
      });
      promptEl.textContent = dual
        ? `👀 ${namesOf(targets)} の箱を 目でおいかけよう！`
        : `👀 「${targets[0].name}」の箱を 目でおいかけよう！`;
      fbEl.textContent = 'よーく見ててね… シャッフルはじまるよ！';
      fbEl.style.color = '#7a5c44';
      setCheerChip(
        cheerEl,
        guide,
        dual ? '2つの箱が 入れかわるよ。どっちも 目で 追えるかな？' : '箱が 入れかわるよ。目で 追えるかな？'
      );

      const stepGap = Math.max(70, Math.round(cfg.swapMs * 0.22));
      const arcDuration = Math.max(120, Math.round(cfg.swapMs * 0.48));

      const runSwap = (swapNum: number, prevPairKey: string) => {
        if (destroyed) return;
        if (swapNum >= cfg.swaps) {
          phase = 'guess';
          promptEl.textContent = dual
            ? `🎪 ${namesOf(targets)} は どの箱にいるかな？ 2つとも当てよう！`
            : `🎪 「${targets[0].name}」は どの箱にいるかな？タップしよう！`;
          fbEl.textContent = dual
            ? 'ここだ！と思う箱をタップしてね。1ひきずつで だいじょうぶだよ♪'
            : 'ここだ！と思う箱を1つタップしてね！';
          fbEl.style.color = '#473221';
          setCheerChip(cheerEl, guide, 'さあ、どこかな？ ゆっくり思い出して 選んでね♪');
          boxEls.forEach((b) => b.classList.add('is-clickable'));
          return;
        }

        // Pick 2 distinct boxes to swap (avoid repeating exact same pair back-to-back)
        let boxA = 0;
        let boxB = 1;
        for (let tries = 0; tries < 10; tries++) {
          boxA = Math.floor(Math.random() * cfg.boxes);
          boxB = Math.floor(Math.random() * cfg.boxes);
          if (boxA === boxB) continue;
          const key = boxA < boxB ? `${boxA}-${boxB}` : `${boxB}-${boxA}`;
          if (key !== prevPairKey || cfg.boxes <= 2) break;
        }
        const pairKey = boxA < boxB ? `${boxA}-${boxB}` : `${boxB}-${boxA}`;

        const slotA = slotOfBox[boxA];
        const slotB = slotOfBox[boxB];
        slotOfBox[boxA] = slotB;
        slotOfBox[boxB] = slotA;

        const elA = boxEls[boxA];
        const elB = boxEls[boxB];

        elA.style.transition = `left ${cfg.swapMs}ms cubic-bezier(0.45, 0.05, 0.55, 0.95), transform ${arcDuration}ms ease-out`;
        elB.style.transition = `left ${cfg.swapMs}ms cubic-bezier(0.45, 0.05, 0.55, 0.95), transform ${arcDuration}ms ease-out`;
        elA.style.zIndex = '4';
        elB.style.zIndex = '2';

        elA.style.left = `${slotLeftPct(slotOfBox[boxA])}%`;
        elB.style.left = `${slotLeftPct(slotOfBox[boxB])}%`;
        elA.style.setProperty('--arc-y', '-28px');
        elB.style.setProperty('--arc-y', '24px');

        audio.playPop();

        schedule(() => {
          elA.style.setProperty('--arc-y', '0px');
          elB.style.setProperty('--arc-y', '0px');
        }, arcDuration);

        schedule(() => {
          elA.style.zIndex = '3';
          elB.style.zIndex = '3';
          runSwap(swapNum + 1, pairKey);
        }, cfg.swapMs + stepGap);
      };

      schedule(() => runSwap(0, ''), 520);
    };

    skipBtn.addEventListener('click', beginShuffle);
    schedule(beginShuffle, cfg.revealMs);
  }

  // ---------- Position-memory round (treasure-location absorption, Lv.4) ----------
  function startMemoryRound() {
    const total = MEMORY.cols * MEMORY.rows;
    const indices = shuffled(Array.from({ length: total }, (_, i) => i));
    const hidingIdxs = indices.slice(0, MEMORY.targets);
    const treasureSet = new Set(hidingIdxs);
    const cast = pickCast(MEMORY.targets);
    const hiddenNavians = new Map<number, NavianDef>();
    hidingIdxs.forEach((idx, i) => hiddenNavians.set(idx, cast[i]));

    let phase: 'peek' | 'guess' | 'done' = 'peek';
    let found = 0;
    let mistakes = 0;

    container.innerHTML = `
      <div class="mg-prompt-banner" id="shf-mem-banner">かくれたナビアンのばしょを しっかりおぼえてね！</div>
      <div class="ns-mode-tag">📍 位置きおくラウンド</div>
      ${renderNavianCheerChip(guide, 'かくれる前に 場所を おぼえる 特別ラウンドだよ！ どこに だれが いるか 見ててね♪', 'shf-mem-cheer')}
      <div class="rune-grid tl-grid" style="grid-template-columns: repeat(${MEMORY.cols}, 1fr);--cols:${MEMORY.cols};--rows:${MEMORY.rows};"></div>
      <div class="mg-feedback" id="shf-mem-fb">じーっと見ておぼえよう…✨</div>
    `;

    const bannerEl = container.querySelector('#shf-mem-banner') as HTMLElement;
    const gridEl = container.querySelector('.tl-grid') as HTMLElement;
    const fbEl = container.querySelector('#shf-mem-fb') as HTMLElement;
    const cheerEl = container.querySelector('#shf-mem-cheer') as HTMLElement | null;
    const tiles: HTMLButtonElement[] = [];

    for (let i = 0; i < total; i++) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'rune-tile tl-chest';
      const hiding = hiddenNavians.get(i);
      if (hiding) {
        btn.classList.add('lit');
        btn.innerHTML = `<img class="tile-navian-img" src="${hiding.uiIcon}" alt="${hiding.name}"><span class="tile-navian-name">${hiding.emoji} ${hiding.name}</span>`;
      } else {
        btn.innerHTML = `<span style="font-size:26px;opacity:0.45;">📦</span>`;
      }

      btn.addEventListener('click', () => {
        if (destroyed || phase !== 'guess' || btn.classList.contains('ok') || btn.classList.contains('missed')) return;
        const foundNavian = hiddenNavians.get(i);
        if (treasureSet.has(i) && foundNavian) {
          btn.classList.add('ok');
          btn.innerHTML = `<img class="tile-navian-img" src="${foundNavian.uiIcon}" alt="${foundNavian.name}"><span class="tile-navian-name">${foundNavian.emoji} ${foundNavian.name}</span>`;
          found++;
          score += 7;
          audio.playCorrect();
          audio.playNavianCry(foundNavian.traits.soundType);
          spawnTapSparkle(btn, `${foundNavian.emoji} はっけん！✨`, 'ok');
          if (found >= MEMORY.targets) {
            phase = 'done';
            score += Math.max(0, 4 - mistakes);
            spawnRoundBurst(container, guide.emoji);
            fbEl.textContent = 'ぜんぶのナビアンを見つけ出したよ！場所のきおく、バッチリだね！✨';
            fbEl.style.color = '#2a8551';
            setCheerChip(cheerEl, guide, 'すごい！ 場所を しっかり おぼえていたね✨');
            finishRound(1100);
          } else {
            fbEl.textContent = `${foundNavian.emoji}「${foundNavian.name}」はっけん！ あと ${MEMORY.targets - found} ひきは どこだったかな？`;
            fbEl.style.color = '#2a8551';
            setCheerChip(cheerEl, guide, `あと ${MEMORY.targets - found} ひき！ どの宝箱に いたか 思い出せるかな？`);
          }
        } else {
          mistakes++;
          btn.classList.add('missed');
          audio.playWrong();
          spawnTapSparkle(btn, 'からっぽ💨', 'miss');
          btn.classList.remove('wrong');
          void btn.offsetWidth;
          btn.classList.add('wrong');
          btn.innerHTML = `<span style="font-size:24px;opacity:0.55;">💨</span>`;
          fbEl.textContent = 'ここはからっぽだったよ！ ナビアンがいた場所を もういちど思い出そう♪';
          fbEl.style.color = '#c24545';
          setCheerChip(cheerEl, guide, 'おしい！ かくれていたのは どの宝箱だったっけ？');
        }
      });

      gridEl.appendChild(btn);
      tiles.push(btn);
    }

    audio.playChirp();

    schedule(() => {
      if (destroyed) return;
      phase = 'guess';
      tiles.forEach((btn) => {
        btn.classList.remove('lit');
        btn.innerHTML = `<span style="font-size:28px;">🧰</span>`;
      });
      bannerEl.textContent = `ナビアンがかくれていた ${MEMORY.targets} つの宝箱をタップしよう！`;
      fbEl.textContent = 'どこにかくれていたかな？ ゆっくり思い出してね♪';
      fbEl.style.color = '#7a5c44';
      setCheerChip(cheerEl, guide, 'さあ、どこだったかな？ あせらなくて だいじょうぶだよ♪');
      audio.playPop();
    }, MEMORY.showMs);
  }

  startRound();

  return {
    destroy() {
      destroyed = true;
      timers.forEach((id) => clearTimeout(id));
    },
  };
}
