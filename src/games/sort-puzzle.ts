import { audio } from '../audio';
import { getNaviansForMiniGame, MiniGameCallbacks, MiniGameInstance, renderNavianCheerChip, renderShapeSvg, spawnRoundBurst, spawnTapSparkle } from './minigame-runner';

interface SortItem {
  colorKey: 'red' | 'blue' | 'yellow';
  colorHex: string;
  shape: 'circle' | 'star' | 'triangle';
  size: 'big' | 'small';
}

interface RuleSpec {
  title: string;
  bins: Array<{ id: string; label: string; icon: string; navianEmoji: string; match: (item: SortItem) => boolean }>;
}

const COLORS: Array<{ key: 'red' | 'blue' | 'yellow'; hex: string }> = [
  { key: 'red', hex: '#f06363' },
  { key: 'blue', hex: '#4ba9e8' },
  { key: 'yellow', hex: '#f5bd42' },
];
const SHAPES: Array<'circle' | 'star' | 'triangle'> = ['circle', 'star', 'triangle'];

function buildRule(kind: 'color2' | 'shape3' | 'size2' | 'combo'): RuleSpec {
  if (kind === 'color2') {
    return {
      title: '「いろ」で なかま分けしよう！',
      bins: [
        { id: 'red', label: 'あか', icon: '🔴', navianEmoji: '🐱', match: (i) => i.colorKey === 'red' },
        { id: 'blue', label: 'あお', icon: '🔵', navianEmoji: '🌟', match: (i) => i.colorKey === 'blue' },
      ],
    };
  }
  if (kind === 'shape3') {
    return {
      title: '「かたち」で なかま分けしよう！',
      bins: [
        { id: 'circle', label: 'まる', icon: '⚪', navianEmoji: '🐱', match: (i) => i.shape === 'circle' },
        { id: 'star', label: 'ほし', icon: '⭐', navianEmoji: '🌟', match: (i) => i.shape === 'star' },
        { id: 'triangle', label: 'さんかく', icon: '🔺', navianEmoji: '🐸', match: (i) => i.shape === 'triangle' },
      ],
    };
  }
  if (kind === 'size2') {
    return {
      title: '「おおきさ」で なかま分けしよう！',
      bins: [
        { id: 'big', label: 'おおきい', icon: '⬆️', navianEmoji: '🐲', match: (i) => i.size === 'big' },
        { id: 'small', label: 'ちいさい', icon: '⬇️', navianEmoji: '🐰', match: (i) => i.size === 'small' },
      ],
    };
  }
  return {
    title: '「あかい ほし」だけ みぎの箱へ！',
    bins: [
      { id: 'other', label: 'そのほか', icon: '📦', navianEmoji: '🐱', match: (i) => !(i.colorKey === 'red' && i.shape === 'star') },
      { id: 'red-star', label: 'あかい ほし', icon: '🌟', navianEmoji: '🌟', match: (i) => i.colorKey === 'red' && i.shape === 'star' },
    ],
  };
}

export function startSortPuzzle(
  container: HTMLElement,
  level: number,
  practice: boolean,
  cb: MiniGameCallbacks
): MiniGameInstance {
  let destroyed = false;
  const totalQuestions = practice ? 5 : level >= 4 ? 10 : 8;
  let currentIdx = 0;
  let correctCount = 0;
  let locked = false;

  const workshopNavians = getNaviansForMiniGame('hirameki');
  const host = workshopNavians[level % workshopNavians.length];

  const getRuleForIdx = (idx: number): RuleSpec => {
    if (practice || level === 1) return buildRule('color2');
    if (level === 2) return buildRule('shape3');
    if (level === 3) return buildRule('size2');
    if (level === 4) return buildRule('combo');
    // Level 5 switches rule halfway!
    return idx < Math.floor(totalQuestions / 2) ? buildRule('color2') : buildRule('shape3');
  };

  function makeItem(rule: RuleSpec): SortItem {
    const allowedColors = rule.bins.some((b) => b.id === 'red') && rule.bins.length === 2 ? COLORS.slice(0, 2) : COLORS;
    const c = allowedColors[Math.floor(Math.random() * allowedColors.length)];
    const s = SHAPES[Math.floor(Math.random() * SHAPES.length)];
    const size: 'big' | 'small' = Math.random() < 0.5 ? 'big' : 'small';
    // Guarantee enough red stars in combo mode
    if (rule.bins.some((b) => b.id === 'red-star') && Math.random() < 0.4) {
      return { colorKey: 'red', colorHex: '#f06363', shape: 'star', size: 'big' };
    }
    return { colorKey: c.key, colorHex: c.hex, shape: s, size };
  }

  let currentRule = getRuleForIdx(0);
  let currentItem = makeItem(currentRule);

  container.innerHTML = `
    <div class="mg-prompt-banner" id="sp-rule"></div>
    ${renderNavianCheerChip(host, 'どの箱に入るかな？いっしょに分けよう！', 'sp-navian')}
    <div class="sort-stage">
      <div class="sort-item-card" id="sp-item" style="position:relative;"></div>
      <div class="sort-bins" id="sp-bins"></div>
    </div>
    <div class="mg-feedback" id="sp-fb">ぴったりの箱をタップしよう！</div>
  `;

  const ruleEl = container.querySelector('#sp-rule') as HTMLElement;
  const itemEl = container.querySelector('#sp-item') as HTMLElement;
  const binsEl = container.querySelector('#sp-bins') as HTMLElement;
  const fbEl = container.querySelector('#sp-fb') as HTMLElement;
  const cheerEl = container.querySelector('#sp-navian') as HTMLElement;
  const cheerLine = cheerEl.querySelector('.mg-navian-line') as HTMLElement;

  const setCheer = (line: string) => {
    cheerLine.innerHTML = `<strong>${host.name}：</strong>${line}`;
    cheerEl.classList.remove('hop');
    void cheerEl.offsetWidth;
    cheerEl.classList.add('hop');
  };

  function renderQuestion() {
    cb.onStatus(`もんだい：${currentIdx + 1} / ${totalQuestions}`);
    const nextRule = getRuleForIdx(currentIdx);
    const ruleChanged = nextRule.title !== currentRule.title;
    currentRule = nextRule;
    currentItem = makeItem(currentRule);

    ruleEl.innerHTML = ruleChanged
      ? `<span style="color:#c24545;">🔔 ルールチェンジ！</span> ${currentRule.title}`
      : currentRule.title;

    if (ruleChanged) {
      setCheer('ルールが切りかわったよ！よく見てね！');
    }

    const svgSize = currentRule.bins.some((b) => b.id === 'big')
      ? currentItem.size === 'big'
        ? 104
        : 48
      : 84;
    itemEl.innerHTML = `
      ${renderShapeSvg(currentItem.shape, currentItem.colorHex, svgSize)}
      <span style="position:absolute;top:6px;right:8px;font-size:20px;" aria-hidden="true">${host.emoji}</span>
    `;

    binsEl.innerHTML = '';
    currentRule.bins.forEach((bin) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'sort-bin';
      btn.innerHTML = `<span style="font-size:26px;">${bin.navianEmoji}${bin.icon}</span><span>${bin.label}</span>`;
      btn.addEventListener('click', () => {
        if (locked || destroyed) return;
        locked = true;
        if (bin.match(currentItem)) {
          correctCount++;
          audio.playCorrect();
          spawnTapSparkle(btn, `${bin.navianEmoji} ぴったり！✨`, 'ok');
          fbEl.textContent = `${bin.navianEmoji} ぴったり！大せいかい！✨`;
          fbEl.style.color = '#2a8551';
          setCheer('ひらめいたね！ナイスなかま分け！✨');
        } else {
          audio.playWrong();
          spawnTapSparkle(btn, 'おしい！', 'miss');
          fbEl.textContent = 'おしい！つぎのアイテムを見てみよう♪';
          fbEl.style.color = '#c24545';
          setCheer('おしい！きまりをもういちど見てみよう♪');
        }
        currentIdx++;
        if (currentIdx >= totalQuestions) {
          spawnRoundBurst(container, host.emoji);
        }
        window.setTimeout(() => {
          if (destroyed) return;
          locked = false;
          if (currentIdx >= totalQuestions) {
            cb.onComplete(correctCount * 10, totalQuestions * 10);
          } else {
            renderQuestion();
          }
        }, 420);
      });
      binsEl.appendChild(btn);
    });
  }

  renderQuestion();

  return {
    destroy() {
      destroyed = true;
    },
  };
}
