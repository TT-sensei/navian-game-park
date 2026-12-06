import { audio } from '../audio';
import { NAVIANS } from '../data/monsters';
import { MiniGameCallbacks, MiniGameInstance, spawnRoundBurst, spawnTapSparkle } from './minigame-runner';

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function startHikariNavian(
  container: HTMLElement,
  level: number,
  practice: boolean,
  cb: MiniGameCallbacks
): MiniGameInstance {
  let destroyed = false;
  const timers: number[] = [];

  // v2: board grows with level (order-memory absorption) up to 12 catalog-image tiles; Lv.5 is reverse order.
  const configs = [
    { count: 4, seqLen: 3, stepMs: 820, reverse: false, rounds: 3 },
    { count: 4, seqLen: 4, stepMs: 760, reverse: false, rounds: 3 },
    { count: 6, seqLen: 4, stepMs: 720, reverse: false, rounds: 4 },
    { count: 9, seqLen: 5, stepMs: 620, reverse: false, rounds: 4 },
    { count: 12, seqLen: 5, stepMs: 640, reverse: true, rounds: 4 },
  ];
  const cfg = practice
    ? { count: 4, seqLen: 3, stepMs: 860, reverse: false, rounds: 2 }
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

    const stageNavians = shuffle(NAVIANS).slice(0, cfg.count);
    const sequence: number[] = [];
    for (let i = 0; i < cfg.seqLen; i++) {
      let next = Math.floor(Math.random() * cfg.count);
      if (i > 0 && next === sequence[i - 1]) {
        next = (next + 1) % cfg.count;
      }
      sequence.push(next);
    }

    const expected = cfg.reverse ? [...sequence].reverse() : [...sequence];
    let stepIdx = 0;
    let isPlayingSeq = true;
    let locked = false;

    const cols = cfg.count <= 4 ? 2 : cfg.count <= 9 ? 3 : 4;

    container.innerHTML = `
      <div class="mg-prompt-banner">
        ${
          cfg.reverse
            ? '🔄 <strong>ぎゃく順チャレンジ！</strong> 光ったナビアンを「あとから前へ」の順番でタップしよう！'
            : '✨ 光ってうたったナビアンを <strong>おなじ順番</strong> でタップしよう！'
        }
      </div>
      <div class="hn-dots" id="hn-dots">
        ${sequence.map((_, i) => `<span class="hn-dot" data-dot="${i}">${i + 1}</span>`).join('')}
      </div>
      <div class="hn-grid" style="grid-template-columns: repeat(${cols}, 1fr);" id="hn-grid"></div>
      <div style="margin-top:8px;display:flex;gap:10px;justify-content:center;align-items:center;">
        <button type="button" class="btn btn-sky btn-sm" id="hn-replay">🔁 もういちど見る</button>
      </div>
      <div class="mg-feedback" id="hn-fb">よく見て、なきごえも聴いておぼえてね…✨</div>
    `;

    const gridEl = container.querySelector('#hn-grid') as HTMLElement;
    const fbEl = container.querySelector('#hn-fb') as HTMLElement;
    const replayBtn = container.querySelector('#hn-replay') as HTMLButtonElement;
    const dotEls = Array.from(container.querySelectorAll('.hn-dot')) as HTMLElement[];

    const cardEls: HTMLButtonElement[] = stageNavians.map((nav, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'hn-card';
      btn.innerHTML = `
        <div class="hn-glow-ring"></div>
        <img class="hn-tile-img" src="${nav.uiIcon}" alt="${nav.name}">
        <div class="hn-name">${nav.emoji} ${nav.name}</div>
      `;
      btn.addEventListener('click', () => {
        if (destroyed || isPlayingSeq || locked) return;
        const navian = stageNavians[idx];
        lightCard(idx, 360);
        audio.playNavianCry(navian.traits.soundType);

        if (idx === expected[stepIdx]) {
          dotEls[stepIdx]?.classList.add('done');
          stepIdx++;
          spawnTapSparkle(btn, `✨ ${stepIdx}`, 'ok');
          if (stepIdx >= expected.length) {
            locked = true;
            score += Math.max(12, 25 - mistakes * 4);
            mistakes = 0;
            audio.playCorrect();
            cardEls.forEach((c) => c.classList.add('dance'));
            spawnRoundBurst(container, '✨');
            fbEl.textContent = cfg.reverse
              ? 'すごい！ぎゃく順まで完ぺき！みんな大喜びで踊ってるよ！✨'
              : 'パーフェクト！光った順番をばっちり再現できたよ！みんな大喜び！✨';
            fbEl.style.color = '#2a8551';
            round++;
            schedule(() => (round >= cfg.rounds ? cb.onComplete(score, maxScore) : startRound()), 950);
          } else {
            fbEl.textContent = `いいちょうし！つぎは ${stepIdx + 1} ばんめだよ♪`;
            fbEl.style.color = '#2a8551';
          }
        } else {
          mistakes++;
          audio.playWrong();
          btn.classList.remove('wrong');
          void btn.offsetWidth;
          btn.classList.add('wrong');
          const rightNav = stageNavians[expected[stepIdx]];
          spawnTapSparkle(btn, 'おしい♪', 'miss');
          fbEl.textContent = `💡 おしい！${stepIdx + 1}ばんめは「${rightNav.traits.mainColor}」の ${rightNav.name} だよ。「もういちど見る」も使えるよ！`;
          fbEl.style.color = '#c24545';
        }
      });
      gridEl.appendChild(btn);
      return btn;
    });

    function lightCard(idx: number, ms: number) {
      const el = cardEls[idx];
      if (!el) return;
      el.classList.add('lit');
      schedule(() => el.classList.remove('lit'), ms);
    }

    function playSequence() {
      isPlayingSeq = true;
      replayBtn.disabled = true;
      fbEl.textContent = 'ナビアンたちが順番に光るよ… よく見てね！✨';
      fbEl.style.color = '#7a5c44';

      sequence.forEach((navIdx, i) => {
        schedule(() => {
          lightCard(navIdx, Math.round(cfg.stepMs * 0.65));
          audio.playNavianCry(stageNavians[navIdx].traits.soundType);
        }, 420 + i * cfg.stepMs);
      });

      schedule(() => {
        isPlayingSeq = false;
        replayBtn.disabled = false;
        fbEl.textContent = cfg.reverse
          ? 'さあ、さいごに光った子から「ぎゃく順」にタップしよう！'
          : 'さあ、おなじ順番でナビアンをタップしよう！';
        fbEl.style.color = '#2a7549';
      }, 460 + sequence.length * cfg.stepMs);
    }

    replayBtn.addEventListener('click', () => {
      if (destroyed || isPlayingSeq || locked) return;
      stepIdx = 0;
      dotEls.forEach((d) => d.classList.remove('done'));
      playSequence();
    });

    playSequence();
  }

  startRound();

  return {
    destroy() {
      destroyed = true;
      timers.forEach((id) => clearTimeout(id));
    },
  };
}
