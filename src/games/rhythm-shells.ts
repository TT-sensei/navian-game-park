import { audio } from '../audio';
import { getNaviansForMiniGame, MiniGameCallbacks, MiniGameInstance, renderNavianCheerChip, setCheerChip, spawnTapSparkle } from './minigame-runner';

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const SHELLS = [
  { note: 'ド', color: 'linear-gradient(180deg, #ff99b6, #e65c85)', icon: '🐚', navianEmoji: '🦦' },
  { note: 'レ', color: 'linear-gradient(180deg, #ffbe78, #e68835)', icon: '🐚', navianEmoji: '🪼' },
  { note: 'ミ', color: 'linear-gradient(180deg, #ffe066, #d9ad1e)', icon: '🐚', navianEmoji: '🐸' },
  { note: 'ファ', color: 'linear-gradient(180deg, #72e09d, #36ad66)', icon: '🐚', navianEmoji: '🐰' },
  { note: 'ソ', color: 'linear-gradient(180deg, #75ccff, #3693d9)', icon: '🐚', navianEmoji: '🐱' },
  { note: 'ラ', color: 'linear-gradient(180deg, #b899ff, #7e5cd9)', icon: '🐚', navianEmoji: '🧸' },
];

export function startRhythmShells(
  container: HTMLElement,
  level: number,
  practice: boolean,
  cb: MiniGameCallbacks
): MiniGameInstance {
  let destroyed = false;
  const timers: number[] = [];

  const configs = [
    { shellCount: 4, startLen: 3, rounds: 3, canReplay: true, pace: 620 },
    { shellCount: 4, startLen: 4, rounds: 3, canReplay: true, pace: 580 },
    { shellCount: 5, startLen: 4, rounds: 3, canReplay: false, pace: 540 },
    { shellCount: 5, startLen: 5, rounds: 3, canReplay: false, pace: 500 },
    { shellCount: 6, startLen: 6, rounds: 3, canReplay: false, pace: 460 },
  ];
  const cfg = practice
    ? { shellCount: 4, startLen: 2, rounds: 2, canReplay: true, pace: 680 }
    : configs[Math.min(4, Math.max(0, level - 1))];

  const seaNavians = getNaviansForMiniGame('oto');
  const guide = seaNavians[0];
  // 各貝に担当ナビアン（カタログ個体）を割り当てる。鳴るときは その子がチップで顔を見せる。
  const shellSingers = shuffle(seaNavians).slice(0, cfg.shellCount);

  let round = 0;
  let melody: number[] = [];
  let inputIdx = 0;
  let accepting = false;
  let score = 0;
  const maxScore = cfg.rounds * 25;

  const schedule = (fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      if (!destroyed) fn();
    }, ms);
    timers.push(id);
  };

  container.innerHTML = `
    <div class="mg-prompt-banner" id="rs-banner">貝がらとナビアンのうたをよく聴いてね♪</div>
    ${renderNavianCheerChip(guide, '貝がらのうえで ナビアンたちが歌うよ！まねしてね♪', 'rs-navian')}
    <div class="shells-row" id="rs-shells"></div>
    <div style="margin-top:12px;display:flex;gap:10px;align-items:center;justify-content:center;">
      ${cfg.canReplay ? `<button type="button" class="btn btn-sky btn-sm" id="rs-replay">🔊 もういちど聴く</button>` : ''}
    </div>
    <div class="mg-feedback" id="rs-fb"></div>
  `;

  const bannerEl = container.querySelector('#rs-banner') as HTMLElement;
  const shellsEl = container.querySelector('#rs-shells') as HTMLElement;
  const fbEl = container.querySelector('#rs-fb') as HTMLElement;
  const replayBtn = container.querySelector('#rs-replay') as HTMLButtonElement | null;
  const cheerEl = container.querySelector('#rs-navian') as HTMLElement;
  const buttons: HTMLButtonElement[] = [];

  for (let i = 0; i < cfg.shellCount; i++) {
    const s = SHELLS[i];
    const singer = shellSingers[i];
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'shell-btn';
    btn.style.background = s.color;
    btn.innerHTML = `
      <img src="${singer.uiIcon}" alt="${singer.name}" style="width:36px;height:36px;object-fit:contain;">
      <span style="font-size:20px;line-height:1;">${s.icon}</span>
      <span style="font-size:15px;">${s.note}</span>
      <span style="font-size:11px;font-weight:800;">${singer.name}</span>
    `;
    btn.addEventListener('click', () => handleTap(i));
    shellsEl.appendChild(btn);
    buttons.push(btn);
  }

  if (replayBtn) {
    replayBtn.addEventListener('click', () => {
      if (accepting) playMelody();
    });
  }

  function singShell(idx: number, ms = 360) {
    const btn = buttons[idx];
    if (!btn) return;
    btn.classList.add('singing');
    audio.playShellNote(idx);
    // 鳴っている貝の担当ナビアンが応援チップで顔を見せる（⑱の歌い手表示と同じ考え方）
    const singer = shellSingers[idx];
    if (singer) setCheerChip(cheerEl, singer, `「${SHELLS[idx].note}」♪ ぼくの番だよ！`);
    spawnTapSparkle(btn, `🎵 ${SHELLS[idx].note}`, 'note');
    schedule(() => btn.classList.remove('singing'), ms);
  }

  function playMelody() {
    accepting = false;
    inputIdx = 0;
    bannerEl.textContent = `だい ${round + 1} きょく：ナビアンのメロディを聴いてね… 🎵`;
    fbEl.textContent = '';

    melody.forEach((shellIdx, step) => {
      schedule(() => singShell(shellIdx, Math.round(cfg.pace * 0.65)), 450 + step * cfg.pace);
    });

    schedule(() => {
      accepting = true;
      bannerEl.textContent = `まねして ${melody.length} かい 鳴らしてみよう！`;
      fbEl.textContent = 'おなじ順番でタップしてね♪';
      fbEl.style.color = '#2b7bb3';
    }, 550 + melody.length * cfg.pace);
  }

  function startRound() {
    cb.onStatus(`メロディ：${round + 1} / ${cfg.rounds}`);
    const len = cfg.startLen + (round === 2 ? 1 : 0);
    melody = [];
    for (let i = 0; i < len; i++) {
      melody.push(Math.floor(Math.random() * cfg.shellCount));
    }
    playMelody();
  }

  function handleTap(idx: number) {
    if (!accepting || destroyed) return;
    singShell(idx, 260);
    if (melody[inputIdx] === idx) {
      inputIdx++;
      if (inputIdx >= melody.length) {
        accepting = false;
        score += 25;
        setCheerChip(cheerEl, guide, 'きれいなハーモニー！大せいかい！🎶');
        fbEl.textContent = `きれいなハーモニー！大せいかい！🎶`;
        fbEl.style.color = '#2a8551';
        schedule(() => audio.playCorrect(), 220);
        round++;
        if (round >= cfg.rounds) {
          schedule(() => cb.onComplete(score, maxScore), 780);
        } else {
          schedule(() => startRound(), 1000);
        }
      } else {
        fbEl.textContent = `いいね！つぎは どの音かな？（${inputIdx} / ${melody.length}）`;
        fbEl.style.color = '#2a8551';
      }
    } else {
      accepting = false;
      setCheerChip(cheerEl, guide, 'おしい！さいしょの音は どれだったかな？');
      fbEl.textContent = 'おしい！もういちど聴いてみよう♪';
      fbEl.style.color = '#c24545';
      schedule(() => audio.playWrong(), 150);
      schedule(() => playMelody(), 1000);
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
