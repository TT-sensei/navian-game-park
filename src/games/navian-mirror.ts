import { audio } from '../audio';
import { NAVIANS } from '../data/monsters';
import { MiniGameCallbacks, MiniGameInstance, spawnRoundBurst, spawnTapSparkle } from './minigame-runner';
import { renderNavianSvg } from './navian-svg';

type MirrorMode = 'lr' | 'ud' | 'rot90';

export function startNavianMirror(
  container: HTMLElement,
  level: number,
  practice: boolean,
  cb: MiniGameCallbacks
): MiniGameInstance {
  let destroyed = false;
  const timers: number[] = [];

  const configs = [
    { size: 3, count: 2, mode: 'lr' as MirrorMode, rounds: 3 },
    { size: 3, count: 3, mode: 'lr' as MirrorMode, rounds: 3 },
    { size: 3, count: 3, mode: 'ud' as MirrorMode, rounds: 3 },
    { size: 4, count: 3, mode: 'lr' as MirrorMode, rounds: 4 },
    { size: 3, count: 3, mode: 'rot90' as MirrorMode, rounds: 4 },
  ];
  const cfg = practice
    ? { size: 3, count: 2, mode: 'lr' as MirrorMode, rounds: 2 }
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

  function transformIndex(idx: number, size: number, mode: MirrorMode): number {
    const r = Math.floor(idx / size);
    const c = idx % size;
    if (mode === 'lr') return r * size + (size - 1 - c);
    if (mode === 'ud') return (size - 1 - r) * size + c;
    // 90° clockwise rotation: (r, c) -> (c, size - 1 - r)
    return c * size + (size - 1 - r);
  }

  function startRound() {
    cb.onStatus(`だい ${round + 1} もん / ${cfg.rounds}`);
    const visitor = NAVIANS[(round + 6) % NAVIANS.length];
    const total = cfg.size * cfg.size;

    const indices = Array.from({ length: total }, (_, i) => i).sort(() => Math.random() - 0.5);
    const leftSet = new Set<number>(indices.slice(0, cfg.count));
    const expectedSet = new Set<number>();
    leftSet.forEach((idx) => expectedSet.add(transformIndex(idx, cfg.size, cfg.mode)));

    const playerSet = new Set<number>();
    let locked = false;

    const modeMeta: Record<MirrorMode, { title: string; divider: string; hint: string }> = {
      lr: {
        title: `🪞 左右かがみ！左の島と「左右はんたい」の場所に ${visitor.name} をおこう！`,
        divider: '🪞<br>左<br>右',
        hint: 'かがみに近い列は近く、遠い列は遠くにおくとピッタリになるよ！',
      },
      ud: {
        title: `🪞 上下かがみ！左の島と「上下はんたい」の場所に ${visitor.name} をおこう！`,
        divider: '🪞<br>上<br>下',
        hint: 'いちばん上の行は いちばん下の行にうつるよ！',
      },
      rot90: {
        title: `🔄 90ど回転！左の島を「みぎに1回くるっと回した」場所に ${visitor.name} をおこう！`,
        divider: '🔄<br>90°',
        hint: '上の行が 右の列にくるように 頭の中でくるっと回してみよう！',
      },
    };
    const meta = modeMeta[cfg.mode];
    const svgSize = cfg.size >= 4 ? 42 : 52;

    container.innerHTML = `
      <div class="mg-prompt-banner">${meta.title}</div>
      <div class="mirror-wrap" style="--cols:${cfg.size};--rows:${cfg.size};">
        <div class="mirror-island">
          <div class="sd-label">🏝️ おてほん</div>
          <div class="mirror-grid" id="nm-left" style="grid-template-columns: repeat(${cfg.size}, 1fr);"></div>
        </div>
        <div class="mirror-divider">${meta.divider}</div>
        <div class="mirror-island mirror-island-right">
          <div class="sd-label">🪞 かがみの島</div>
          <div class="mirror-grid" id="nm-right" style="grid-template-columns: repeat(${cfg.size}, 1fr);"></div>
        </div>
      </div>
      <div style="margin-top:10px;display:flex;gap:10px;justify-content:center;">
        <button type="button" class="btn btn-cream btn-sm" id="nm-clear">↩ クリア</button>
        <button type="button" class="btn btn-emerald" id="nm-check">✨ これでOK！</button>
      </div>
      <div class="mg-feedback" id="nm-fb">右のマスをタップして ${visitor.name} を ${cfg.count}ひき ならべよう！</div>
    `;

    const leftEl = container.querySelector('#nm-left') as HTMLElement;
    const rightEl = container.querySelector('#nm-right') as HTMLElement;
    const fbEl = container.querySelector('#nm-fb') as HTMLElement;

    const leftSvg = renderNavianSvg(visitor.traits, { size: svgSize, anim: 'idle' });
    const rightSvg = renderNavianSvg(visitor.traits, {
      size: svgSize,
      flipX: cfg.mode === 'lr',
      flipY: cfg.mode === 'ud',
      rotateDeg: cfg.mode === 'rot90' ? 90 : 0,
      anim: 'idle',
    });

    for (let i = 0; i < total; i++) {
      const div = document.createElement('div');
      div.className = 'mirror-cell' + (leftSet.has(i) ? ' has-flower' : '');
      div.innerHTML = leftSet.has(i) ? leftSvg : '';
      leftEl.appendChild(div);
    }

    const rightCells: HTMLButtonElement[] = [];
    for (let i = 0; i < total; i++) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'mirror-cell mirror-cell-btn';
      btn.addEventListener('click', () => {
        if (destroyed || locked) return;
        audio.playPop();
        btn.classList.remove('wrong');
        if (playerSet.has(i)) {
          playerSet.delete(i);
          btn.classList.remove('has-flower');
          btn.innerHTML = '';
        } else {
          playerSet.add(i);
          btn.classList.add('has-flower');
          btn.innerHTML = rightSvg;
        }
        fbEl.textContent = `いま ${playerSet.size} / ${cfg.count} ひき おいているよ！`;
        fbEl.style.color = '#7a5c44';
      });
      rightEl.appendChild(btn);
      rightCells.push(btn);
    }

    container.querySelector('#nm-clear')?.addEventListener('click', () => {
      if (destroyed || locked) return;
      audio.playPop();
      playerSet.clear();
      rightCells.forEach((b) => {
        b.classList.remove('has-flower', 'wrong');
        b.innerHTML = '';
      });
      fbEl.textContent = 'やりなおしたよ！もういちどならべてみよう♪';
      fbEl.style.color = '#7a5c44';
    });

    container.querySelector('#nm-check')?.addEventListener('click', () => {
      if (destroyed || locked) return;
      const isMatch =
        playerSet.size === expectedSet.size && [...expectedSet].every((idx) => playerSet.has(idx));

      if (isMatch) {
        locked = true;
        score += Math.max(12, 25 - mistakes * 4);
        mistakes = 0;
        audio.playCorrect();
        audio.playNavianCry(visitor.traits.soundType);
        rightCells.forEach((b, idx) => {
          if (expectedSet.has(idx)) b.classList.add('lit');
        });
        spawnTapSparkle(rightEl, '🪞 ぴったり！✨', 'ok');
        spawnRoundBurst(container, '🪞');
        fbEl.textContent = `パーフェクト！かがみの世界とピッタリそろったよ！✨`;
        fbEl.style.color = '#2a8551';
        round++;
        schedule(() => (round >= cfg.rounds ? cb.onComplete(score, maxScore) : startRound()), 1000);
      } else {
        mistakes++;
        audio.playWrong();
        // Gently highlight any misplaced cells
        rightCells.forEach((b, idx) => {
          if (playerSet.has(idx) && !expectedSet.has(idx)) {
            b.classList.add('wrong');
          }
        });
        spawnTapSparkle(rightEl, 'ヒント！', 'miss');
        fbEl.textContent = `💡 おしい！${meta.hint}`;
        fbEl.style.color = '#c24545';
      }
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
