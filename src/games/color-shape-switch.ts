import { audio } from '../audio';
import { getNaviansForMiniGame, MiniGameCallbacks, MiniGameInstance, renderNavianCheerChip, renderShapeSvg, spawnTapSparkle } from './minigame-runner';

interface CircusCard {
  colorKey: 'red' | 'blue' | 'yellow' | 'green';
  colorHex: string;
  shape: 'star' | 'circle' | 'heart' | 'triangle';
}

interface SwitchRule {
  label: string;
  matches: (card: CircusCard) => boolean;
}

const COLORS: Array<{ key: 'red' | 'blue' | 'yellow' | 'green'; hex: string }> = [
  { key: 'red', hex: '#f05b6d' },
  { key: 'blue', hex: '#4ba9e8' },
  { key: 'yellow', hex: '#f5bd42' },
  { key: 'green', hex: '#44b574' },
];
const SHAPES: Array<'star' | 'circle' | 'heart' | 'triangle'> = ['star', 'circle', 'heart', 'triangle'];

const RULES: SwitchRule[] = [
  { label: '「あか」のときだけ タップ！', matches: (c) => c.colorKey === 'red' },
  { label: '「ほし」のときだけ タップ！', matches: (c) => c.shape === 'star' },
  { label: '「あお」のときだけ タップ！', matches: (c) => c.colorKey === 'blue' },
  { label: '「ハート」のときだけ タップ！', matches: (c) => c.shape === 'heart' },
];

export function startColorShapeSwitch(
  container: HTMLElement,
  level: number,
  practice: boolean,
  cb: MiniGameCallbacks
): MiniGameInstance {
  let destroyed = false;
  let cardTimer: number | null = null;

  const configs = [
    { cards: 10, ms: 2400, switches: 0 },
    { cards: 10, ms: 2150, switches: 0 },
    { cards: 12, ms: 2000, switches: 1 },
    { cards: 12, ms: 1850, switches: 2 },
    { cards: 14, ms: 1650, switches: 2 },
  ];
  const cfg = practice ? { cards: 6, ms: 2600, switches: 0 } : configs[Math.min(4, Math.max(0, level - 1))];

  const circusNavians = getNaviansForMiniGame('kirikae');
  let idx = 0;
  let score = 0;
  let streak = 0;
  let ruleIdx = level === 2 ? 1 : 0;
  let currentCard: CircusCard | null = null;
  let tappedThisCard = false;

  container.innerHTML = `
    <div class="mg-prompt-banner" id="cs-rule"></div>
    ${renderNavianCheerChip(circusNavians[0], 'ルールに合うときだけカードをタッチ！', 'cs-navian')}
    <div class="circus-stage">
      <button type="button" class="circus-card-btn" id="cs-card" style="position:relative;"></button>
      <div class="mg-feedback" id="cs-fb">ルールに合うときだけタップ！ちがう時は待ってね！</div>
    </div>
  `;

  const ruleEl = container.querySelector('#cs-rule') as HTMLElement;
  const cardBtn = container.querySelector('#cs-card') as HTMLButtonElement;
  const fbEl = container.querySelector('#cs-fb') as HTMLElement;
  const cheerEl = container.querySelector('#cs-navian') as HTMLElement;
  const cheerEmoji = cheerEl.querySelector('.mg-navian-emoji') as HTMLElement;
  const cheerLine = cheerEl.querySelector('.mg-navian-line') as HTMLElement;

  const updateNavian = (navIdx: number, line: string) => {
    const n = circusNavians[navIdx % circusNavians.length];
    cheerEmoji.textContent = n.emoji;
    cheerLine.innerHTML = `<strong>${n.name}：</strong>${line}`;
    cheerEl.classList.remove('hop');
    void cheerEl.offsetWidth;
    cheerEl.classList.add('hop');
  };

  function makeCard(rule: SwitchRule): CircusCard {
    const wantMatch = Math.random() < 0.5;
    const candidates: CircusCard[] = COLORS.flatMap((c) =>
      SHAPES.map((shape) => ({
        colorKey: c.key,
        colorHex: c.hex,
        shape,
      }))
    );
    const validCandidates = candidates.filter((card) => rule.matches(card) === wantMatch);
    // Each rule must have both matching and non-matching combinations.
    // Filtering the complete set avoids a random retry fallback becoming a wrong answer.
    const pool = validCandidates.length > 0 ? validCandidates : candidates;
    return pool[Math.floor(Math.random() * pool.length)];
  }

  function nextCard() {
    if (destroyed) return;
    if (cardTimer !== null) clearTimeout(cardTimer);

    if (idx >= cfg.cards) {
      cb.onComplete(score * 10, cfg.cards * 10);
      return;
    }

    let switched = false;
    if (cfg.switches >= 1 && idx === Math.floor(cfg.cards / 2)) {
      ruleIdx = (ruleIdx + 1) % RULES.length;
      switched = true;
    } else if (cfg.switches >= 2 && idx === Math.floor((cfg.cards * 2) / 3)) {
      ruleIdx = (ruleIdx + 1) % RULES.length;
      switched = true;
    }

    const rule = RULES[ruleIdx];
    const presenter = circusNavians[idx % circusNavians.length];
    ruleEl.innerHTML = switched
      ? `<span style="color:#c24545;">🎪 ルールチェンジ！</span> ${rule.label}`
      : `🎪 ${rule.label}`;
    if (switched) {
      audio.playChirp();
      updateNavian(1, 'ルールチェンジだよ！あたらしい合図をよく見てね！');
    }

    const streakText = streak >= 2 ? ` ｜ 🔥${streak}れんぞく` : '';
    cb.onStatus(`カード：${idx + 1} / ${cfg.cards} ｜ せいかい：${score}${streakText}`);
    currentCard = makeCard(rule);
    tappedThisCard = false;
    cardBtn.innerHTML = `
      ${renderShapeSvg(currentCard.shape, currentCard.colorHex, 128)}
      <span style="position:absolute;top:10px;right:12px;font-size:26px;" aria-hidden="true">${presenter.emoji}</span>
    `;
    cardBtn.style.borderColor = '#fff';
    cardBtn.classList.remove('card-pop-in');
    void cardBtn.offsetWidth;
    cardBtn.classList.add('card-pop-in');

    cardTimer = window.setTimeout(() => {
      if (destroyed) return;
      if (!tappedThisCard && currentCard) {
        if (!rule.matches(currentCard)) {
          score++;
          streak++;
          audio.playPop();
          spawnTapSparkle(cardBtn, streak >= 2 ? `✨ ${streak}れんぞく！` : 'ナイスガマン！', 'ok');
          fbEl.textContent = 'ナイスガマン！よく見わけたね！✨';
          fbEl.style.color = '#2a8551';
          updateNavian(0, 'ぐっとガマンできたね！かっこいー！');
        } else {
          streak = 0;
          fbEl.textContent = 'あっ、いまのはタップだったよ！つぎいこう♪';
          fbEl.style.color = '#b8660b';
        }
      }
      idx++;
      nextCard();
    }, cfg.ms);
  }

  cardBtn.addEventListener('click', () => {
    if (destroyed || !currentCard || tappedThisCard) return;
    tappedThisCard = true;
    const rule = RULES[ruleIdx];
    if (rule.matches(currentCard)) {
      score++;
      streak++;
      audio.playCorrect();
      cardBtn.style.borderColor = '#44b574';
      spawnTapSparkle(cardBtn, streak >= 2 ? `🔥 ${streak}れんぞく！` : '+10 ✨', 'ok');
      fbEl.textContent = 'ばっちり！ナイスキャッチ！✨';
      fbEl.style.color = '#2a8551';
      updateNavian(1, 'ナイスキャッチ！サーカス大成功だね！🎉');
    } else {
      streak = 0;
      audio.playWrong();
      cardBtn.style.borderColor = '#f06363';
      spawnTapSparkle(cardBtn, 'おっと！', 'miss');
      fbEl.textContent = 'おっと！ちがうカードだったよ！';
      fbEl.style.color = '#c24545';
      updateNavian(0, 'まちがえても大丈夫！うえのルールを見てね♪');
    }
    if (cardTimer !== null) clearTimeout(cardTimer);
    cardTimer = window.setTimeout(() => {
      idx++;
      nextCard();
    }, 450);
  });

  nextCard();

  return {
    destroy() {
      destroyed = true;
      if (cardTimer !== null) clearTimeout(cardTimer);
    },
  };
}
