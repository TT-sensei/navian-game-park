import { audio } from '../audio';
import { NAVIANS } from '../data/monsters';
import { getNaviansForMiniGame, MiniGameCallbacks, MiniGameInstance, renderNavianCheerChip, spawnTapSparkle } from './minigame-runner';

interface BeatNote {
  hitTimeMs: number;
  el: HTMLElement;
  resolved: boolean;
  cuePlayed: boolean;
  noteIdx: number;
  navianEmoji: string;
}

export function startRhythmPon(
  container: HTMLElement,
  level: number,
  practice: boolean,
  cb: MiniGameCallbacks
): MiniGameInstance {
  let destroyed = false;
  let rafId: number | null = null;
  const timers: number[] = [];

  const configs = [
    { beats: 8, beatMs: 920, travelMs: 1700, doubleChance: 0 },
    { beats: 10, beatMs: 820, travelMs: 1550, doubleChance: 0.25 },
    { beats: 12, beatMs: 740, travelMs: 1450, doubleChance: 0.35 },
    { beats: 14, beatMs: 650, travelMs: 1320, doubleChance: 0.4 },
    { beats: 16, beatMs: 580, travelMs: 1200, doubleChance: 0.45 },
  ];
  const cfg = practice
    ? { beats: 6, beatMs: 980, travelMs: 1800, doubleChance: 0 }
    : configs[Math.min(4, Math.max(0, level - 1))];

  const seaNavians = getNaviansForMiniGame('oto');
  const sherina = seaNavians[0];
  const melodin = seaNavians[1] ?? seaNavians[0];
  const dancers = [melodin, sherina, ...NAVIANS.filter((n) => n.landId !== 'oto')];

  const startTime = performance.now() + 900;
  let score = 0;
  let hits = 0;
  let streak = 0;
  let resolvedCount = 0;
  const maxScore = cfg.beats * 10;

  container.innerHTML = `
    <div class="mg-prompt-banner">あわに乗ったナビアンが ${sherina.emoji}リングに重なったら「ポン！」しよう！</div>
    ${renderNavianCheerChip(melodin, 'ビートに合わせてノリノリでいこう〜♪', 'rp-navian')}
    <div class="rp-lane-wrap">
      <div class="rp-lane" id="rp-lane">
        <div class="rp-target-ring" id="rp-ring">${sherina.emoji}</div>
      </div>
    </div>
    <button type="button" class="rp-pon-btn" id="rp-pon-btn">
      <span style="font-size:30px;">🥁</span>
      <span>ポン！</span>
    </button>
    <div class="mg-feedback" id="rp-fb">リズムに合わせてタップ（またはスペースキー）♪</div>
  `;

  const laneEl = container.querySelector('#rp-lane') as HTMLElement;
  const ringEl = container.querySelector('#rp-ring') as HTMLElement;
  const ponBtn = container.querySelector('#rp-pon-btn') as HTMLButtonElement;
  const fbEl = container.querySelector('#rp-fb') as HTMLElement;
  const cheerEl = container.querySelector('#rp-navian') as HTMLElement;
  const cheerLine = cheerEl.querySelector('.mg-navian-line') as HTMLElement;

  // Build musical beat schedule
  const notes: BeatNote[] = [];
  let cursorMs = 1500;
  for (let i = 0; i < cfg.beats; i++) {
    const dancer = dancers[i % dancers.length];
    const el = document.createElement('div');
    el.className = 'rp-bubble';
    el.textContent = dancer.emoji;
    el.style.opacity = '0';
    laneEl.appendChild(el);
    notes.push({
      hitTimeMs: cursorMs,
      el,
      resolved: false,
      cuePlayed: false,
      noteIdx: i % 6,
      navianEmoji: dancer.emoji,
    });
    const isDouble = cfg.doubleChance > 0 && i < cfg.beats - 1 && Math.random() < cfg.doubleChance;
    cursorMs += isDouble ? Math.round(cfg.beatMs * 0.68) : cfg.beatMs;
  }

  const updateStatus = () => {
    const streakText = streak >= 2 ? ` ｜ 🔥${streak}れんぞく` : '';
    cb.onStatus(`ビート：${resolvedCount} / ${cfg.beats} ｜ ぴったり：${hits}${streakText}`);
  };
  updateStatus();

  function finishIfDone() {
    if (resolvedCount >= cfg.beats) {
      const id = window.setTimeout(() => {
        if (!destroyed) cb.onComplete(score, maxScore);
      }, 600);
      timers.push(id);
    }
  }

  function triggerPon() {
    if (destroyed) return;
    const now = performance.now() - startTime;
    ringEl.classList.remove('pulse');
    void ringEl.offsetWidth;
    ringEl.classList.add('pulse');

    // Find closest unresolved note within generous window
    let best: BeatNote | null = null;
    let bestDiff = Infinity;
    for (const n of notes) {
      if (n.resolved) continue;
      const diff = Math.abs(n.hitTimeMs - now);
      if (diff < bestDiff) {
        bestDiff = diff;
        best = n;
      }
    }

    if (best && bestDiff <= 280) {
      best.resolved = true;
      best.el.classList.add('hit');
      resolvedCount++;
      hits++;
      streak++;
      cheerEl.classList.remove('hop');
      void cheerEl.offsetWidth;
      cheerEl.classList.add('hop');
      if (bestDiff <= 135) {
        score += 10;
        audio.playShellNote(best.noteIdx);
        spawnTapSparkle(ringEl, `${best.navianEmoji} ぴったり！✨`, 'note');
        fbEl.textContent = `${best.navianEmoji} ぴったり！最高のリズム！✨`;
        fbEl.style.color = '#2a8551';
        cheerLine.innerHTML = `<strong>${melodin.name}：</strong>ナイスビート！${streak >= 3 ? `${streak}れんぞくだよ！🎶` : 'そのちょうし♪'}`;
      } else {
        score += 7;
        audio.playDrumBeat(true);
        spawnTapSparkle(ringEl, `${best.navianEmoji} いいね♪`, 'note');
        fbEl.textContent = `${best.navianEmoji} いいね！ナイスタイミング♪`;
        fbEl.style.color = '#2b7bb3';
      }
      updateStatus();
      finishIfDone();
    } else {
      streak = 0;
      audio.playDrumBeat(false);
      fbEl.textContent = 'もうすこしリングに近づいてから「ポン！」だよ♪';
      fbEl.style.color = '#a8621c';
    }
  }

  ponBtn.addEventListener('click', triggerPon);
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.code === 'Space' || e.key === 'Enter') {
      e.preventDefault();
      triggerPon();
    }
  };
  window.addEventListener('keydown', onKeyDown);

  const tick = () => {
    if (destroyed) return;
    const now = performance.now() - startTime;
    const targetPct = 14; // left 14% is center of target ring
    const spawnPct = 95;

    for (const n of notes) {
      if (n.resolved) continue;
      const dt = n.hitTimeMs - now; // ms remaining until hit

      // Gentle anticipation tick one beat before
      if (!n.cuePlayed && dt <= cfg.beatMs && dt > cfg.beatMs - 100) {
        n.cuePlayed = true;
        audio.playDrumBeat(false);
      }

      if (dt < -290) {
        // Missed
        n.resolved = true;
        n.el.style.opacity = '0';
        resolvedCount++;
        fbEl.textContent = 'つぎのあわに合わせよう♪';
        fbEl.style.color = '#a8621c';
        updateStatus();
        finishIfDone();
        continue;
      }

      if (dt <= cfg.travelMs) {
        const progress = 1 - dt / cfg.travelMs; // 0 at spawn, 1 at ring
        const leftPct = spawnPct - progress * (spawnPct - targetPct);
        n.el.style.left = `${leftPct}%`;
        n.el.style.opacity = '1';
      }
    }

    if (resolvedCount < cfg.beats) {
      rafId = requestAnimationFrame(tick);
    }
  };

  rafId = requestAnimationFrame(tick);

  return {
    destroy() {
      destroyed = true;
      if (rafId !== null) cancelAnimationFrame(rafId);
      timers.forEach((id) => clearTimeout(id));
      window.removeEventListener('keydown', onKeyDown);
    },
  };
}
