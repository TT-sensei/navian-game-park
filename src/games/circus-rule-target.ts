import { audio } from '../audio';
import { getNaviansForMiniGame, MiniGameCallbacks, MiniGameInstance, renderNavianCheerChip, renderShapeSvg, spawnTapSparkle } from './minigame-runner';

type BalloonShape = 'star' | 'heart' | 'circle' | 'diamond';

interface BalloonItem {
  colorName: string;
  colorHex: string;
  shape: BalloonShape;
  shapeName: string;
  num: number;
}

const COLORS = [
  { name: 'あか', hex: '#f06363' },
  { name: 'あお', hex: '#4cb5f5' },
  { name: 'きいろ', hex: '#ffd447' },
  { name: 'みどり', hex: '#4ec978' },
];

const SHAPES: Array<{ shape: BalloonShape; name: string }> = [
  { shape: 'star', name: 'ほし' },
  { shape: 'heart', name: 'ハート' },
  { shape: 'circle', name: 'まる' },
  { shape: 'diamond', name: 'ひし形' },
];

type RuleKind = 'color' | 'shape' | 'maxnum';

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function startCircusRuleTarget(
  container: HTMLElement,
  level: number,
  practice: boolean,
  cb: MiniGameCallbacks
): MiniGameInstance {
  let destroyed = false;
  const timers: number[] = [];

  const configs = [
    { rounds: 8, choices: 3, schedule: ['color'] as RuleKind[], switchEvery: 8 },
    { rounds: 10, choices: 4, schedule: ['color', 'shape'] as RuleKind[], switchEvery: 5 },
    { rounds: 10, choices: 4, schedule: ['color', 'shape', 'color'] as RuleKind[], switchEvery: 4 },
    { rounds: 12, choices: 6, schedule: ['color', 'shape', 'maxnum'] as RuleKind[], switchEvery: 4 },
    { rounds: 14, choices: 6, schedule: ['color', 'maxnum', 'shape', 'color', 'maxnum'] as RuleKind[], switchEvery: 3 },
  ];
  const cfg = practice
    ? { rounds: 5, choices: 3, schedule: ['color', 'shape'] as RuleKind[], switchEvery: 3 }
    : configs[Math.min(4, Math.max(0, level - 1))];

  const circusNavians = getNaviansForMiniGame('kirikae');

  let round = 0;
  let score = 0;
  let streak = 0;
  let lastRule: RuleKind | null = null;
  const maxScore = cfg.rounds * 15;

  const schedule = (fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      if (!destroyed) fn();
    }, ms);
    timers.push(id);
  };

  function generateTrial(rule: RuleKind) {
    const cPool = shuffle(COLORS);
    const sPool = shuffle(SHAPES);
    const nums = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9]).slice(0, cfg.choices);
    const maxNum = Math.max(...nums);

    const balloons: BalloonItem[] = [];
    let promptText = '';
    let isMatch: (b: BalloonItem) => boolean;

    if (rule === 'color') {
      const targetColor = cPool[0];
      const otherColors = cPool.slice(1);
      promptText = `🎨 「${targetColor.name}」の風船をわろう！`;
      isMatch = (b) => b.colorName === targetColor.name;

      balloons.push({
        colorName: targetColor.name,
        colorHex: targetColor.hex,
        shape: sPool[0].shape,
        shapeName: sPool[0].name,
        num: nums[0],
      });
      for (let i = 1; i < cfg.choices; i++) {
        const oc = otherColors[(i - 1) % otherColors.length];
        const os = sPool[i % sPool.length];
        balloons.push({
          colorName: oc.name,
          colorHex: oc.hex,
          shape: os.shape,
          shapeName: os.name,
          num: nums[i],
        });
      }
    } else if (rule === 'shape') {
      const targetShape = sPool[0];
      const otherShapes = sPool.slice(1);
      promptText = `⭐ 「${targetShape.name}」のマークの風船をわろう！`;
      isMatch = (b) => b.shape === targetShape.shape;

      balloons.push({
        colorName: cPool[0].name,
        colorHex: cPool[0].hex,
        shape: targetShape.shape,
        shapeName: targetShape.name,
        num: nums[0],
      });
      for (let i = 1; i < cfg.choices; i++) {
        const oc = cPool[i % cPool.length];
        const os = otherShapes[(i - 1) % otherShapes.length];
        balloons.push({
          colorName: oc.name,
          colorHex: oc.hex,
          shape: os.shape,
          shapeName: os.name,
          num: nums[i],
        });
      }
    } else {
      promptText = `🔢 いちばん「大きい数字」の風船をわろう！`;
      isMatch = (b) => b.num === maxNum;

      for (let i = 0; i < cfg.choices; i++) {
        const oc = cPool[i % cPool.length];
        const os = sPool[i % sPool.length];
        balloons.push({
          colorName: oc.name,
          colorHex: oc.hex,
          shape: os.shape,
          shapeName: os.name,
          num: nums[i],
        });
      }
    }

    return { balloons: shuffle(balloons), promptText, isMatch };
  }

  function startRound() {
    if (round >= cfg.rounds) {
      cb.onComplete(score, maxScore);
      return;
    }

    const phaseIdx = Math.min(cfg.schedule.length - 1, Math.floor(round / cfg.switchEvery));
    const rule = cfg.schedule[phaseIdx];
    const switched = lastRule !== null && lastRule !== rule;
    lastRule = rule;

    const host = circusNavians[round % circusNavians.length];
    const streakText = streak >= 2 ? ` ｜ 🔥${streak}れんぞく` : '';
    cb.onStatus(`だい ${round + 1} もん / ${cfg.rounds}${streakText}`);
    const trial = generateTrial(rule);
    let locked = false;
    let wrongOnce = false;

    const ruleBadge = switched
      ? `<span style="background:#e05872;color:#fff;padding:3px 10px;border-radius:99px;font-size:13px;">🔄 ルールチェンジ！</span>`
      : '';

    const cols = cfg.choices >= 6 ? 3 : cfg.choices === 4 ? 2 : 3;

    container.innerHTML = `
      <div class="mg-prompt-banner" style="${switched ? 'background:#ffe8f0;border-color:#e05872;' : ''}">
        ${ruleBadge}
        <span>${trial.promptText}</span>
      </div>
      ${renderNavianCheerChip(host, switched ? 'ルールがかわったよ！よく見てわろう！' : 'ぴったりの風船をパンッとわってね！', 'crt-navian')}
      <div class="crt-grid" style="grid-template-columns: repeat(${cols}, 1fr);--cols:${cols};--rows:${Math.ceil(cfg.choices / cols)};"></div>
      <div class="mg-feedback" id="crt-fb">${switched ? 'あたらしいルールに切りかわったよ！' : 'ルールに合う風船をタップしよう！'}</div>
    `;

    if (switched) audio.playChirp();

    const gridEl = container.querySelector('.crt-grid') as HTMLElement;
    const fbEl = container.querySelector('#crt-fb') as HTMLElement;

    trial.balloons.forEach((b, bIdx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'crt-balloon';
      const sticker = circusNavians[bIdx % circusNavians.length];
      btn.innerHTML = `
        <span style="position:absolute;top:6px;left:8px;font-size:16px;" aria-hidden="true">${sticker.emoji}</span>
        <div class="crt-shape-wrap">${renderShapeSvg(b.shape, b.colorHex, 58)}</div>
        <span class="crt-num-badge">${b.num}</span>
      `;

      btn.addEventListener('click', () => {
        if (destroyed || locked) return;
        if (trial.isMatch(b)) {
          locked = true;
          btn.classList.add('popped');
          streak++;
          score += wrongOnce ? 10 : 15;
          audio.playCorrect();
          spawnTapSparkle(btn, streak >= 2 ? `💥 ${streak}れんぞく！` : 'パンッ！🎉', 'ok');
          fbEl.textContent = `${host.emoji} パンッ！大せいかい！🎉`;
          fbEl.style.color = '#2a8551';
          round++;
          schedule(() => startRound(), 650);
        } else {
          wrongOnce = true;
          streak = 0;
          audio.playWrong();
          spawnTapSparkle(btn, 'あれっ？', 'miss');
          btn.classList.remove('wrong');
          void btn.offsetWidth;
          btn.classList.add('wrong');
          fbEl.textContent = 'おしい！うえのルールをもういちど見てね♪';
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
