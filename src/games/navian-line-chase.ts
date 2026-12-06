import { audio } from '../audio';
import { NAVIANS } from '../data/monsters';
import { NavianDef } from '../types';
import { getNaviansForMiniGame, MiniGameCallbacks, MiniGameInstance, renderNavianCheerChip, setCheerChip, spawnRoundBurst, spawnTapSparkle } from './minigame-runner';

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const LINE_COLORS = ['#d96b43', '#3f96cc', '#52ab68', '#9b6ad6', '#d68f2c', '#d65c8a'];

export function startNavianLineChase(
  container: HTMLElement,
  level: number,
  practice: boolean,
  cb: MiniGameCallbacks
): MiniGameInstance {
  let destroyed = false;
  const timers: number[] = [];

  const configs = [
    { lanes: 3, swaps: 2, curvy: false, branches: false, similarGoals: false, rounds: 4 },
    { lanes: 4, swaps: 4, curvy: false, branches: false, similarGoals: false, rounds: 4 },
    { lanes: 4, swaps: 6, curvy: true, branches: false, similarGoals: true, rounds: 4 },
    { lanes: 5, swaps: 7, curvy: true, branches: true, similarGoals: true, rounds: 5 },
    { lanes: 5, swaps: 9, curvy: true, branches: true, similarGoals: true, rounds: 5 },
  ];
  const cfg = practice
    ? { lanes: 3, swaps: 2, curvy: false, branches: false, similarGoals: false, rounds: 2 }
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

    const W = 520;
    const H = 260;
    const padX = 56;
    const stepX = (W - padX * 2) / (cfg.lanes - 1);
    const laneX = (lane: number) => Math.round(padX + lane * stepX);

    // Build vertical segments with adjacent lane swaps (braid / amidakuji-style crossing curves)
    const rows = cfg.swaps + 1;
    const stepY = (H - 36) / rows;
    // currentLaneOfStart[startIdx] = lane position at current row
    const perm = Array.from({ length: cfg.lanes }, (_, i) => i);
    const paths: Array<Array<{ x: number; y: number }>> = perm.map((lane) => [{ x: laneX(lane), y: 14 }]);

    for (let r = 0; r < cfg.swaps; r++) {
      const yNext = Math.round(14 + (r + 1) * stepY);
      // Choose 1 or 2 non-overlapping adjacent swaps
      const swapLane = Math.floor(Math.random() * (cfg.lanes - 1));
      // Swap whoever is currently at swapLane and swapLane + 1
      for (let i = 0; i < cfg.lanes; i++) {
        if (perm[i] === swapLane) perm[i] = swapLane + 1;
        else if (perm[i] === swapLane + 1) perm[i] = swapLane;
      }
      for (let i = 0; i < cfg.lanes; i++) {
        const wobble = cfg.curvy ? Math.round((Math.random() - 0.5) * 20) : 0;
        paths[i].push({ x: laneX(perm[i]) + wobble, y: yNext });
      }
    }

    // Final snap to goal positions
    const finalY = H - 14;
    for (let i = 0; i < cfg.lanes; i++) {
      paths[i].push({ x: laneX(perm[i]), y: finalY });
    }

    const targetStartIdx = Math.floor(Math.random() * cfg.lanes);
    const correctGoalLane = perm[targetStartIdx];

    // Pick Navians for start & goal: both sides are real catalog Navians (image + name) from this land.
    const landNavians = getNaviansForMiniGame('mitsukeru');
    const chosenNavs = shuffle(landNavians).slice(0, cfg.lanes);
    const targetNav = chosenNavs[targetStartIdx];

    // Goal Navians: the correct goal IS the target itself. At high levels the decoys are its
    // evolution-chain siblings (same chainId, different stage) so they look like close relatives.
    const chainMates = NAVIANS.filter((n) => n.chainId === targetNav.chainId && n.id !== targetNav.id);
    const otherPool = shuffle(landNavians.filter((n) => n.id !== targetNav.id && !chosenNavs.includes(n)));
    const decoyPool: NavianDef[] = cfg.similarGoals
      ? [...shuffle(chainMates), ...otherPool]
      : [...otherPool, ...shuffle(chainMates)];
    const goalNavs: NavianDef[] = Array.from({ length: cfg.lanes }, (_, laneIdx) =>
      laneIdx === correctGoalLane ? targetNav : decoyPool.shift() ?? targetNav
    );
    const guide =
      landNavians.find((n) => n.id !== targetNav.id && !goalNavs.includes(n) && !chosenNavs.includes(n)) ?? targetNav;

    // Convert point list to smooth cubic SVG path
    const buildSvgPathD = (pts: Array<{ x: number; y: number }>): string => {
      let d = `M ${pts[0].x} ${pts[0].y}`;
      for (let k = 1; k < pts.length; k++) {
        const p0 = pts[k - 1];
        const p1 = pts[k];
        const midY = Math.round((p0.y + p1.y) / 2);
        d += ` C ${p0.x} ${midY}, ${p1.x} ${midY}, ${p1.x} ${p1.y}`;
      }
      return d;
    };

    const pathStrings = paths.map(buildSvgPathD);

    // Optional decoy dead-end branch stubs at Lv.4-5
    let branchSvg = '';
    if (cfg.branches) {
      for (let b = 0; b < 3; b++) {
        const p = paths[b % cfg.lanes][Math.min(2, paths[0].length - 2)];
        const dir = b % 2 === 0 ? 1 : -1;
        branchSvg += `<path d="M ${p.x} ${p.y} Q ${p.x + dir * 24} ${p.y + 12} ${p.x + dir * 32} ${p.y + 26}" fill="none" stroke="#8a725c" stroke-width="5" stroke-linecap="round" stroke-dasharray="6 5" opacity="0.65"/>`;
      }
    }

    let locked = false;

    const faceSize = cfg.lanes >= 5 ? 46 : 54;
    const topRowHtml = chosenNavs
      .map((nav, idx) => {
        const isTarget = idx === targetStartIdx;
        return `
          <div class="lc-node${isTarget ? ' lc-start-target' : ''}">
            ${isTarget ? `<div class="lc-arrow-badge">👇 この子！</div>` : '<div class="lc-arrow-spacer"></div>'}
            <img src="${nav.uiIcon}" alt="${nav.name}" style="width:${faceSize}px;height:${faceSize}px;object-fit:contain;">
            <div style="font-size:11px;font-weight:800;">${nav.name}</div>
          </div>
        `;
      })
      .join('');

    const goalRowHtml = goalNavs
      .map((nav, laneIdx) => `
        <button type="button" class="lc-goal-btn" data-goal="${laneIdx}">
          <img src="${nav.uiIcon}" alt="${nav.name}" style="width:${faceSize}px;height:${faceSize}px;object-fit:contain;">
          <span style="font-size:11px;font-weight:800;">${nav.name}</span>
          <span class="lc-goal-num">${laneIdx + 1}</span>
        </button>
      `)
      .join('');

    container.innerHTML = `
      <div class="mg-prompt-banner">
        🧵 <strong>${targetNav.name}</strong> の線を目でおいかけて、ゴールのナビアンをタップしよう！
      </div>
      ${renderNavianCheerChip(guide, `${targetNav.name}の線は どこへ行くかな？`, 'lc-cheer')}
      <div class="lc-stage">
        <div class="lc-row" style="grid-template-columns: repeat(${cfg.lanes}, 1fr);">${topRowHtml}</div>
        <div class="lc-svg-wrap">
          <svg class="lc-svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">
            ${branchSvg}
            ${pathStrings
              .map(
                (d, idx) => `
                <path d="${d}" fill="none" stroke="#fffaf0" stroke-width="11" stroke-linecap="round" opacity="0.9"/>
                <path class="lc-path" data-start="${idx}" d="${d}" fill="none"
                  stroke="${cfg.similarGoals ? '#7c624c' : LINE_COLORS[idx % LINE_COLORS.length]}"
                  stroke-width="6" stroke-linecap="round"/>
              `
              )
              .join('')}
            <path id="lc-highlight-path" d="${pathStrings[targetStartIdx]}" fill="none"
                  stroke="#ff9e2c" stroke-width="9" stroke-linecap="round" opacity="0"/>
          </svg>
        </div>
        <div class="lc-row" style="grid-template-columns: repeat(${cfg.lanes}, 1fr);">${goalRowHtml}</div>
      </div>
      <div class="mg-feedback" id="lc-fb">線は どこへ行くかな？ゆっくり目でたどってみよう♪</div>
    `;

    const fbEl = container.querySelector('#lc-fb') as HTMLElement;
    const cheerEl = container.querySelector('#lc-cheer') as HTMLElement;
    const highlightPath = container.querySelector('#lc-highlight-path') as SVGPathElement | null;

    container.querySelectorAll('.lc-goal-btn').forEach((btnEl) => {
      const btn = btnEl as HTMLButtonElement;
      const goalLane = Number(btn.getAttribute('data-goal'));
      btn.addEventListener('click', () => {
        if (destroyed || locked) return;
        if (goalLane === correctGoalLane) {
          locked = true;
          btn.classList.add('found');
          score += Math.max(12, 25 - mistakes * 4);
          mistakes = 0;
          audio.playCorrect();
          audio.playNavianCry(targetNav.traits.soundType);
          if (highlightPath) {
            highlightPath.setAttribute('opacity', '0.95');
          }
          spawnTapSparkle(btn, '✨ ゴール！', 'ok');
          spawnRoundBurst(container, '🧵');
          setCheerChip(cheerEl, targetNav, 'つながった！見つけてくれて ありがとう！✨');
          fbEl.textContent = `だいせいかい！${targetNav.name}に つながっていたね！✨`;
          fbEl.style.color = '#2a8551';
          round++;
          schedule(() => (round >= cfg.rounds ? cb.onComplete(score, maxScore) : startRound()), 1050);
        } else {
          mistakes++;
          audio.playWrong();
          btn.classList.remove('wrong');
          void btn.offsetWidth;
          btn.classList.add('wrong');
          spawnTapSparkle(btn, 'もういちど♪', 'miss');
          // Briefly show a gentle soft hint on the target path
          if (highlightPath) {
            highlightPath.setAttribute('opacity', '0.45');
            schedule(() => highlightPath.setAttribute('opacity', '0'), 650);
          }
          setCheerChip(cheerEl, guide, 'まじわるところで 線はどうなるかな？');
          fbEl.textContent = `おしい！まじわるところを ゆっくり見てみよう♪`;
          fbEl.style.color = '#c24545';
        }
      });
    });
  }

  startRound();

  return {
    destroy() {
      destroyed = true;
      timers.forEach((id) => clearTimeout(id));
    },
  };
}
