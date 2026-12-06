import { audio } from '../audio';
import { NavianDef } from '../types';
import { getNaviansForMiniGame, MiniGameCallbacks, MiniGameInstance, renderNavianCheerChip, setCheerChip, spawnTapSparkle } from './minigame-runner';

interface BeatNote {
  hitTimeMs: number;
  el: HTMLElement;
  resolved: boolean;
  cuePlayed: boolean;
  noteIdx: number;
  navian: NavianDef;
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
  // 太鼓役・応援役・あわに乗る踊り手は ぜんぶ おともの海のカタログ個体（画像＋名前）。
  const dancers = seaNavians.length > 0 ? seaNavians : [melodin];

  const startTime = performance.now() + 900;
  let score = 0;
  let hits = 0;
  let streak = 0;
  let resolvedCount = 0;
  const maxScore = cfg.beats * 25;

  container.innerHTML = `
    <div class="mg-prompt-banner">あわに乗ったナビアンが ${sherina.name}のリングに重なったら「ポン！」しよう！</div>
    ${renderNavianCheerChip(melodin, 'ビートに合わせてノリノリでいこう〜♪', 'rp-navian')}
    <div class="rp-lane-wrap">
      <div class="rp-lane" id="rp-lane">
        <div class="rp-target-ring" id="rp-ring"><img src="${sherina.uiIcon}" alt="${sherina.name}" style="width:44px;height:44px;object-fit:contain;"></div>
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

  // Build musical beat schedule
  const notes: BeatNote[] = [];
  let cursorMs = 1500;
  for (let i = 0; i < cfg.beats; i++) {
    const dancer = dancers[i % dancers.length];
    const el = document.createElement('div');
    el.className = 'rp-bubble';
    el.innerHTML = `<img src="${dancer.uiIcon}" alt="${dancer.name}" style="width:38px;height:38px;object-fit:contain;">`;
    el.style.opacity = '0';
    laneEl.appendChild(el);
    notes.push({
      hitTimeMs: cursorMs,
      el,
      resolved: false,
      cuePlayed: false,
      noteIdx: i % 6,
      navian: dancer,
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
      setCheerChip(cheerEl, sherina, 'さいごまで ノリノリでありがとう！🎶');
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
      if (bestDiff <= 135) {
        // ぴったり！
        score += 25;
        audio.playShellNote(best.noteIdx);
        spawnTapSparkle(ringEl, `ぴったり！✨`, 'note');
        fbEl.textContent = `${best.navian.name}と ぴったり！最高のリズム！✨`;
        fbEl.style.color = '#2a8551';
        setCheerChip(cheerEl, best.navian, streak >= 3 ? `ぴったり！${streak}れんぞくだよ！🎶` : 'ぴったり！ナイスビート♪');
      } else {
        // おしい！（あとほんの少し）
        score += 18;
        audio.playDrumBeat(true);
        spawnTapSparkle(ringEl, `おしい♪`, 'note');
        fbEl.textContent = `${best.navian.name}と おしい！あとほんの少しだったね♪`;
        fbEl.style.color = '#2b7bb3';
        setCheerChip(cheerEl, melodin, 'おしい！つぎは ぴったり合うかな？');
      }
      updateStatus();
      finishIfDone();
    } else {
      // はずれ（早すぎ・遅すぎ）でも ほのぼの次へ誘う
      streak = 0;
      audio.playDrumBeat(false);
      setCheerChip(cheerEl, melodin, 'リングに重なるのは いつかな？見てみよう♪');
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
        // Missed （はずれ）: 責めずに次のあわへ
        n.resolved = true;
        n.el.style.opacity = '0';
        resolvedCount++;
        streak = 0;
        setCheerChip(cheerEl, n.navian, 'あわは行っちゃったけど、つぎで合うかな？');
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
