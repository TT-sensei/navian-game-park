import { audio } from '../audio';
import { NAVIANS } from '../data/monsters';
import { getNaviansForMiniGame, MiniGameCallbacks, MiniGameInstance, renderNavianCheerChip, spawnRoundBurst, spawnTapSparkle } from './minigame-runner';

export function startOrderMemory(
  container: HTMLElement,
  level: number,
  practice: boolean,
  cb: MiniGameCallbacks
): MiniGameInstance {
  let destroyed = false;
  const timers: number[] = [];

  const configs = [
    { cols: 2, count: 4, startLen: 3, rounds: 3, speed: 680 },
    { cols: 3, count: 6, startLen: 3, rounds: 3, speed: 640 },
    { cols: 3, count: 9, startLen: 4, rounds: 3, speed: 580 },
    { cols: 3, count: 9, startLen: 5, rounds: 3, speed: 530 },
    { cols: 4, count: 12, startLen: 5, rounds: 3, speed: 480 },
  ];
  const cfg = practice
    ? { cols: 2, count: 4, startLen: 2, rounds: 2, speed: 750 }
    : configs[Math.min(4, Math.max(0, level - 1))];

  const ruinNavians = getNaviansForMiniGame('oboeru');
  const guide = ruinNavians[0];
  const boardNavians = [...NAVIANS].sort(() => Math.random() - 0.5).slice(0, cfg.count);

  let round = 0;
  let sequence: number[] = [];
  let inputIdx = 0;
  let accepting = false;
  let score = 0;
  const maxScore = cfg.rounds * 20;

  const schedule = (fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      if (!destroyed) fn();
    }, ms);
    timers.push(id);
  };

  container.innerHTML = `
    <div class="mg-prompt-banner" id="om-banner">ナビアンたちが光る順番をおぼえよう！</div>
    ${renderNavianCheerChip(guide, 'どのナビアンが光るか、じーっと見ててね！', 'om-navian')}
    <div class="rune-grid" style="grid-template-columns: repeat(${cfg.cols}, 1fr);--cols:${cfg.cols};--rows:${Math.ceil(cfg.count / cfg.cols)};"></div>
    <div class="mg-feedback" id="om-fb"></div>
  `;

  const bannerEl = container.querySelector('#om-banner') as HTMLElement;
  const gridEl = container.querySelector('.rune-grid') as HTMLElement;
  const fbEl = container.querySelector('#om-fb') as HTMLElement;
  const tiles: HTMLButtonElement[] = [];

  for (let i = 0; i < cfg.count; i++) {
    const n = boardNavians[i];
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'rune-tile';
    btn.innerHTML = `<span style="font-size:34px;line-height:1.1;">${n.emoji}</span><span class="tile-navian-name">${n.name}</span>`;
    btn.addEventListener('click', () => handleTap(i));
    gridEl.appendChild(btn);
    tiles.push(btn);
  }

  function flashTile(idx: number, duration: number, okStyle = false) {
    const el = tiles[idx];
    if (!el) return;
    const cls = okStyle ? 'ok' : 'lit';
    el.classList.add(cls);
    audio.playShellNote(idx % 6);
    schedule(() => el.classList.remove(cls), duration);
  }

  function playSequence() {
    accepting = false;
    inputIdx = 0;
    bannerEl.textContent = `だい ${round + 1} もん：ナビアンが光る順番を見てね…`;
    fbEl.textContent = '';

    sequence.forEach((tileIdx, step) => {
      schedule(() => {
        flashTile(tileIdx, Math.round(cfg.speed * 0.65));
      }, 450 + step * cfg.speed);
    });

    schedule(() => {
      accepting = true;
      bannerEl.textContent = `同じ順番で ${sequence.length} ひき タップしよう！`;
      fbEl.textContent = 'あせらず ゆっくり思い出してね♪';
      fbEl.style.color = '#7a5c44';
    }, 550 + sequence.length * cfg.speed);
  }

  function startRound() {
    cb.onStatus(`ラウンド：${round + 1} / ${cfg.rounds}`);
    const len = cfg.startLen + (round === 2 ? 1 : 0);
    sequence = [];
    for (let i = 0; i < len; i++) {
      let next = Math.floor(Math.random() * cfg.count);
      if (sequence.length > 0 && next === sequence[sequence.length - 1]) {
        next = (next + 1) % cfg.count;
      }
      sequence.push(next);
    }
    playSequence();
  }

  function handleTap(idx: number) {
    if (!accepting || destroyed) return;
    const tapped = boardNavians[idx];
    if (sequence[inputIdx] === idx) {
      flashTile(idx, 260, true);
      spawnTapSparkle(tiles[idx], `${tapped.emoji} ✨`, 'ok');
      inputIdx++;
      if (inputIdx >= sequence.length) {
        accepting = false;
        score += 20;
        audio.playCorrect();
        spawnRoundBurst(container, guide.emoji);
        fbEl.textContent = `${tapped.emoji} すごい！ぴったり正解！✨`;
        fbEl.style.color = '#2a8551';
        round++;
        if (round >= cfg.rounds) {
          schedule(() => cb.onComplete(score, maxScore), 700);
        } else {
          schedule(() => startRound(), 950);
        }
      } else {
        fbEl.textContent = `${tapped.emoji} いいね！（${inputIdx} / ${sequence.length}）`;
        fbEl.style.color = '#2a8551';
      }
    } else {
      accepting = false;
      audio.playWrong();
      spawnTapSparkle(tiles[idx], 'おしい！', 'miss');
      fbEl.textContent = 'おしい！もういちど順番を見てみよう！';
      fbEl.style.color = '#c24545';
      score = Math.max(0, score - 2);
      schedule(() => playSequence(), 950);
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
