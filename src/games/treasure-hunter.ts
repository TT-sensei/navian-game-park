import { audio } from '../audio';
import { getNaviansForMiniGame, MiniGameCallbacks, MiniGameInstance, renderNavianCheerChip, renderShapeSvg, spawnRoundBurst, spawnTapSparkle } from './minigame-runner';

interface TreasureSpec {
  id: string;
  label: string;
  shape: 'acorn' | 'star' | 'gem' | 'mushroom' | 'leaf' | 'flower' | 'key' | 'heart';
  color: string;
}

const POOL: TreasureSpec[] = [
  { id: 'gold-acorn', label: 'きんのどんぐり', shape: 'acorn', color: '#f5bd42' },
  { id: 'red-mushroom', label: 'あかいキノコ', shape: 'mushroom', color: '#f06363' },
  { id: 'blue-gem', label: 'あおい宝石', shape: 'gem', color: '#4cb5f5' },
  { id: 'green-leaf', label: 'みどりの葉っぱ', shape: 'leaf', color: '#4ec978' },
  { id: 'pink-flower', label: 'ピンクの花', shape: 'flower', color: '#ff87b2' },
  { id: 'yellow-star', label: 'きいろい星', shape: 'star', color: '#ffd447' },
  { id: 'gold-key', label: 'たからのカギ', shape: 'key', color: '#f0a63a' },
  { id: 'purple-gem', label: 'むらさき宝石', shape: 'gem', color: '#9c78f2' },
  { id: 'orange-mushroom', label: 'オレンジキノコ', shape: 'mushroom', color: '#f58b42' },
  { id: 'red-heart', label: 'あかいハート', shape: 'heart', color: '#f05b76' },
];

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function startTreasureHunter(
  container: HTMLElement,
  level: number,
  practice: boolean,
  cb: MiniGameCallbacks
): MiniGameInstance {
  let destroyed = false;
  let timerId: number | null = null;

  const configs = [
    { cols: 4, total: 12, targetTypes: 1, perTarget: 3, bonusSec: 0 },
    { cols: 4, total: 16, targetTypes: 1, perTarget: 4, bonusSec: 0 },
    { cols: 5, total: 20, targetTypes: 1, perTarget: 4, bonusSec: 0 },
    { cols: 5, total: 20, targetTypes: 2, perTarget: 3, bonusSec: 0 },
    { cols: 5, total: 25, targetTypes: 2, perTarget: 4, bonusSec: 30 },
  ];
  const cfg = practice ? { cols: 4, total: 8, targetTypes: 1, perTarget: 3, bonusSec: 0 } : configs[Math.min(4, Math.max(0, level - 1))];

  const forestNavians = getNaviansForMiniGame('mitsukeru');
  const helper = forestNavians[level % forestNavians.length];

  const shuffledPool = shuffle(POOL);
  const targets = shuffledPool.slice(0, cfg.targetTypes);
  const targetIds = new Set(targets.map((t) => t.id));
  const distractors = shuffledPool.slice(cfg.targetTypes);

  const items: TreasureSpec[] = [];
  for (const t of targets) {
    for (let i = 0; i < cfg.perTarget; i++) items.push(t);
  }
  while (items.length < cfg.total) {
    items.push(distractors[Math.floor(Math.random() * distractors.length)]);
  }
  const boardItems = shuffle(items);

  const totalToFind = cfg.targetTypes * cfg.perTarget;
  let foundCount = 0;
  let mistakes = 0;
  let bonusLeft = cfg.bonusSec;

  const updateStatus = () => {
    const bonusStr = cfg.bonusSec > 0 ? ` ｜ ⭐ボーナス ${bonusLeft}びょう` : '';
    cb.onStatus(`みつけた：${foundCount} / ${totalToFind}${bonusStr}`);
  };
  updateStatus();

  if (cfg.bonusSec > 0) {
    timerId = window.setInterval(() => {
      if (destroyed) return;
      if (bonusLeft > 0) {
        bonusLeft--;
        updateStatus();
      }
    }, 1000);
  }

  const targetHtml = targets
    .map(
      (t) =>
        `<span style="display:inline-flex;align-items:center;gap:6px;background:#fff4cc;padding:4px 10px;border-radius:12px;border:2px solid #e6b84c;">${renderShapeSvg(t.shape, t.color, 34)}<span>${t.label}</span></span>`
    )
    .join('');

  container.innerHTML = `
    <div class="mg-prompt-banner">
      <span>さがそう！</span>
      ${targetHtml}
    </div>
    ${renderNavianCheerChip(helper, 'いっしょに 森のお宝をさがそうね！', 'th-navian')}
    <div class="th-board" style="grid-template-columns: repeat(${cfg.cols}, 1fr);--cols:${cfg.cols};--rows:${Math.ceil(cfg.total / cfg.cols)};"></div>
    <div class="mg-feedback" id="th-feedback">タップして見つけてね！</div>
  `;

  const boardEl = container.querySelector('.th-board') as HTMLElement;
  const fbEl = container.querySelector('#th-feedback') as HTMLElement;
  const cheerEl = container.querySelector('#th-navian') as HTMLElement;
  const cheerLine = cheerEl.querySelector('.mg-navian-line') as HTMLElement;

  const bounceHelper = (line: string) => {
    cheerLine.innerHTML = `<strong>${helper.name}：</strong>${line}`;
    cheerEl.classList.remove('hop');
    void cheerEl.offsetWidth;
    cheerEl.classList.add('hop');
  };

  boardItems.forEach((spec) => {
    const btn = document.createElement('button');
    btn.className = 'th-item';
    btn.type = 'button';
    btn.setAttribute('aria-label', spec.label);
    btn.innerHTML = renderShapeSvg(spec.shape, spec.color, 52);

    btn.addEventListener('click', () => {
      if (destroyed || btn.classList.contains('found')) return;
      if (targetIds.has(spec.id)) {
        btn.classList.add('found');
        foundCount++;
        audio.playCorrect();
        spawnTapSparkle(btn, `${helper.emoji} みつけた！✨`, 'ok');
        fbEl.textContent = foundCount < totalToFind ? `みつけた！あと ${totalToFind - foundCount} こ！` : 'ぜんぶ みつけたよー！✨';
        fbEl.style.color = '#2a8551';
        bounceHelper(
          foundCount < totalToFind
            ? `すごいすごい！あと ${totalToFind - foundCount} こ見つけよう！✨`
            : 'やったー！お宝コンプリートだね！🎉'
        );
        updateStatus();

        if (foundCount >= totalToFind) {
          if (timerId !== null) clearInterval(timerId);
          spawnRoundBurst(container, helper.emoji);
          const maxScore = totalToFind * 10 + (cfg.bonusSec > 0 ? 20 : 0);
          const bonusPts = cfg.bonusSec > 0 && bonusLeft > 0 ? 20 : 0;
          const score = Math.max(totalToFind * 5, totalToFind * 10 - mistakes * 2 + bonusPts);
          window.setTimeout(() => {
            if (!destroyed) cb.onComplete(score, maxScore);
          }, 600);
        }
      } else {
        mistakes++;
        audio.playWrong();
        spawnTapSparkle(btn, 'ちがうよ♪', 'miss');
        btn.classList.remove('wrong');
        void btn.offsetWidth;
        btn.classList.add('wrong');
        fbEl.textContent = 'ちがうお宝だったよ！よく見てさがそう♪';
        fbEl.style.color = '#c24545';
        bounceHelper('おっ、それはちがうみたい！うえの形と見くらべてみて♪');
      }
    });

    boardEl.appendChild(btn);
  });

  return {
    destroy() {
      destroyed = true;
      if (timerId !== null) clearInterval(timerId);
    },
  };
}
