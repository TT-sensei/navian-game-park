import { audio } from '../audio';
import { NAVIANS } from '../data/monsters';
import { getNaviansForMiniGame, MiniGameCallbacks, MiniGameInstance, renderNavianCheerChip, renderShapeSvg, spawnRoundBurst, spawnTapSparkle } from './minigame-runner';

type ShapeKind = 'circle' | 'star' | 'triangle' | 'square' | 'heart' | 'diamond' | 'leaf' | 'mushroom';

interface OddItem {
  shape?: ShapeKind;
  color: string;
  navianEmoji?: string;
  scale: number;
  rot: number;
  count: number;
  isOdd: boolean;
}

const SHAPES: ShapeKind[] = ['circle', 'star', 'triangle', 'square', 'heart', 'diamond'];
const COLORS = ['#f06363', '#4cb5f5', '#ffd447', '#4ec978', '#b07cf5', '#f58b42'];

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function startOddOneOut(
  container: HTMLElement,
  level: number,
  practice: boolean,
  cb: MiniGameCallbacks
): MiniGameInstance {
  let destroyed = false;
  const timers: number[] = [];

  const configs = [
    { rounds: 5, count: 4, rules: ['color'] },
    { rounds: 5, count: 4, rules: ['shape'] },
    { rounds: 6, count: 4, rules: ['size', 'count'] },
    { rounds: 6, count: 6, rules: ['rot', 'color', 'shape'] },
    { rounds: 7, count: 6, rules: ['color', 'shape', 'size', 'count', 'rot'] },
  ];
  const cfg = practice
    ? { rounds: 3, count: 4, rules: ['color', 'shape'] }
    : configs[Math.min(4, Math.max(0, level - 1))];

  const guide = getNaviansForMiniGame('hirameki')[0];

  let round = 0;
  let score = 0;
  const maxScore = cfg.rounds * 15;

  const schedule = (fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      if (!destroyed) fn();
    }, ms);
    timers.push(id);
  };

  function makeQuestion() {
    const rule = cfg.rules[round % cfg.rules.length];
    const s = shuffle(SHAPES);
    const c = shuffle(COLORS);
    const navPool = shuffle(NAVIANS);
    const items: OddItem[] = [];
    let explain = '';

    if (rule === 'color') {
      const commonColor = c[0];
      const oddColor = c[1];
      for (let i = 0; i < cfg.count; i++) {
        items.push({
          shape: s[i % s.length],
          color: i === 0 ? oddColor : commonColor,
          scale: 1,
          rot: 0,
          count: 1,
          isOdd: i === 0,
        });
      }
      explain = 'ほかは ぜんぶ おなじ「いろ」だったよ！';
    } else if (rule === 'shape') {
      const commonNav = navPool[0];
      const oddNav = navPool[1];
      for (let i = 0; i < cfg.count; i++) {
        items.push({
          navianEmoji: i === 0 ? oddNav.emoji : commonNav.emoji,
          color: c[i % c.length],
          scale: 1,
          rot: 0,
          count: 1,
          isOdd: i === 0,
        });
      }
      explain = `ひとりだけ「${oddNav.name}」がまざっていたよ！`;
    } else if (rule === 'size') {
      const bigCommon = Math.random() < 0.5;
      for (let i = 0; i < cfg.count; i++) {
        const isOdd = i === 0;
        items.push({
          navianEmoji: navPool[i % 3].emoji,
          color: c[i % 3],
          scale: isOdd ? (bigCommon ? 0.56 : 1.18) : bigCommon ? 1.14 : 0.6,
          rot: 0,
          count: 1,
          isOdd,
        });
      }
      explain = bigCommon ? 'ひとりだけ「ちいさい」サイズだったよ！' : 'ひとりだけ「おおきい」サイズだったよ！';
    } else if (rule === 'count') {
      const commonCount = Math.random() < 0.5 ? 2 : 3;
      const oddCount = commonCount === 2 ? 3 : 1;
      for (let i = 0; i < cfg.count; i++) {
        items.push({
          navianEmoji: navPool[i % 3].emoji,
          color: c[i % 3],
          scale: 1,
          rot: 0,
          count: i === 0 ? oddCount : commonCount,
          isOdd: i === 0,
        });
      }
      explain = `ほかは ぜんぶ ${commonCount} ひき ずつだったよ！`;
    } else {
      // rot: upright vs upside-down Navian
      const commonNav = navPool[0];
      for (let i = 0; i < cfg.count; i++) {
        items.push({
          navianEmoji: commonNav.emoji,
          color: c[i % c.length],
          scale: 1,
          rot: i === 0 ? 180 : 0,
          count: 1,
          isOdd: i === 0,
        });
      }
      explain = `ひとりだけ「さかさま」を向いていたよ！`;
    }

    return { items: shuffle(items), explain };
  }

  function renderItemContent(it: OddItem): string {
    if (it.navianEmoji) {
      if (it.count > 1) {
        const fs = it.count === 3 ? 28 : 34;
        return `<div style="display:flex;flex-wrap:wrap;gap:4px;align-items:center;justify-content:center;line-height:1;">${Array.from(
          { length: it.count },
          () => `<span style="font-size:${fs}px;">${it.navianEmoji}</span>`
        ).join('')}</div>`;
      }
      const fs = Math.round(50 * it.scale);
      return `<div style="transform:rotate(${it.rot}deg);font-size:${fs}px;line-height:1;">${it.navianEmoji}</div>`;
    }
    if (it.count > 1) {
      const sz = it.count === 3 ? 30 : 36;
      return `<div style="display:flex;flex-wrap:wrap;gap:4px;align-items:center;justify-content:center;">${Array.from(
        { length: it.count },
        () => renderShapeSvg(it.shape ?? 'star', it.color, sz)
      ).join('')}</div>`;
    }
    const sz = Math.round(58 * it.scale);
    return `<div style="transform:rotate(${it.rot}deg);display:flex;">${renderShapeSvg(it.shape ?? 'star', it.color, sz)}</div>`;
  }

  function startRound() {
    cb.onStatus(`だい ${round + 1} もん / ${cfg.rounds}`);
    const q = makeQuestion();
    let locked = false;
    let wrongOnce = false;

    const cols = cfg.count === 6 ? 3 : 2;
    container.innerHTML = `
      <div class="mg-prompt-banner">ひとつだけ「なかまはずれ」があるよ！どれかな？</div>
      ${renderNavianCheerChip(guide, '色・なかま・大きさ・かず・向きをよく見てね！', 'odd-navian')}
      <div class="odd-grid" style="grid-template-columns: repeat(${cols}, 1fr);--cols:${cols};--rows:${Math.ceil(cfg.count / cols)};"></div>
      <div class="mg-feedback" id="odd-fb">ちがう特徴のカードをえらぼう！</div>
    `;

    const gridEl = container.querySelector('.odd-grid') as HTMLElement;
    const fbEl = container.querySelector('#odd-fb') as HTMLElement;

    q.items.forEach((it) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'odd-card';
      btn.innerHTML = renderItemContent(it);

      btn.addEventListener('click', () => {
        if (destroyed || locked) return;
        if (it.isOdd) {
          locked = true;
          btn.classList.add('ok');
          score += wrongOnce ? 10 : 15;
          audio.playCorrect();
          spawnTapSparkle(btn, 'はっけん！✨', 'ok');
          spawnRoundBurst(container, guide.emoji);
          fbEl.textContent = `せいかい！${q.explain} ✨`;
          fbEl.style.color = '#2a8551';
          round++;
          if (round >= cfg.rounds) {
            schedule(() => cb.onComplete(score, maxScore), 920);
          } else {
            schedule(() => startRound(), 1100);
          }
        } else {
          wrongOnce = true;
          audio.playWrong();
          spawnTapSparkle(btn, 'なかまだよ♪', 'miss');
          btn.classList.remove('wrong');
          void btn.offsetWidth;
          btn.classList.add('wrong');
          fbEl.textContent = 'これは なかま同士だよ！ほかと見くらべてみよう♪';
          fbEl.style.color = '#c24545';
        }
      });

      gridEl.appendChild(btn);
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
