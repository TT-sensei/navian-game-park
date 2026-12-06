import { audio } from '../audio';
import { getNaviansForMiniGame, MiniGameCallbacks, MiniGameInstance, renderNavianCheerChip, renderShapeSvg, setCheerChip, spawnRoundBurst, spawnTapSparkle } from './minigame-runner';
import { renderNavianSvg } from './navian-svg';

// ⑬ ストップ (v2): flag (navian-stop) + duo buttons (red-blue-stop) + flowing cards (color-shape-switch)
// Modes rotate per trial so one game trains Go/No-Go, choice reaction and rule-only tapping.
// あべこべタイム (from red-blue-stop Lv.4-5) flips the answers partway through at higher levels.

type Mode = 'flag' | 'duo' | 'card';
type FlagSignal = 'green' | 'red' | 'blue';

interface StopConfig {
  trials: number;
  windowMs: number;
  modes: Mode[];
  allowBlue: boolean;
  reverseAt: number; // trial index where あべこべ starts (-1 = never)
}

const CARD_COLORS = [
  { key: 'red', hex: '#f05b6d', label: 'あか' },
  { key: 'blue', hex: '#4ba9e8', label: 'あお' },
  { key: 'yellow', hex: '#f5bd42', label: 'きいろ' },
  { key: 'green', hex: '#44b574', label: 'みどり' },
] as const;
const CARD_SHAPES = ['star', 'circle', 'heart', 'triangle'] as const;

export function startNavianStop(
  container: HTMLElement,
  level: number,
  practice: boolean,
  cb: MiniGameCallbacks
): MiniGameInstance {
  let destroyed = false;
  const timers: number[] = [];

  const configs: StopConfig[] = [
    { trials: 8, windowMs: 2400, modes: ['flag'], allowBlue: false, reverseAt: -1 },
    { trials: 10, windowMs: 2100, modes: ['flag', 'duo'], allowBlue: false, reverseAt: -1 },
    { trials: 10, windowMs: 2150, modes: ['flag', 'duo', 'card'], allowBlue: true, reverseAt: -1 },
    { trials: 12, windowMs: 1850, modes: ['flag', 'duo', 'card'], allowBlue: true, reverseAt: 7 },
    { trials: 15, windowMs: 1650, modes: ['flag', 'duo', 'card'], allowBlue: true, reverseAt: 8 },
  ];
  const cfg: StopConfig = practice
    ? { trials: 6, windowMs: 2500, modes: ['flag'], allowBlue: false, reverseAt: -1 }
    : configs[Math.min(4, Math.max(0, level - 1))];

  const circus = getNaviansForMiniGame('kirikae');
  const host = circus[0];
  const buddy = circus[1] ?? circus[0];

  let trial = 0;
  let score = 0;
  let streak = 0;
  const perTrial = 25;
  const maxScore = cfg.trials * perTrial;
  let reversed = false;
  let activeTimer: number | null = null;
  let responded = false;
  let currentMode: Mode = 'flag';
  let flagSignal: FlagSignal | null = null;
  let duoSignal: 'red' | 'blue' | 'stop' | null = null;
  let cardMatches = false;

  const schedule = (fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      if (!destroyed) fn();
    }, ms);
    timers.push(id);
    return id;
  };

  container.innerHTML = `
    <div class="mg-prompt-banner ns-rules-bar" id="ns-rules">
      <span class="ns-rule-chip ns-chip-green">🟢 みどり：タップ！</span>
      <span class="ns-rule-chip ns-chip-red">🔴 あか：ストップ！</span>
      ${cfg.allowBlue ? `<span class="ns-rule-chip ns-chip-blue">🔵 あお：ぎゃく！</span>` : ''}
    </div>
    ${renderNavianCheerChip(host, '合図をよく見てね！ぼくが旗をふるよ！', 'ns-cheer')}
    <div id="ns-mode-tag"></div>
    <div class="ns-panel" id="ns-panel-flag">
      <div class="ns-arena">
        <div class="ns-flag-box" id="ns-flag">🎪 じゅんび…</div>
        <div class="ns-runner" id="ns-runner"></div>
      </div>
      <div class="ns-action-row">
        <button type="button" class="btn btn-emerald btn-lg ns-tap-btn" id="ns-btn-go">✋ タップ！</button>
        <button type="button" class="btn btn-sky btn-lg ns-tap-btn" id="ns-btn-rev" style="display:none;">🌀 ぎゃく！</button>
      </div>
    </div>
    <div class="ns-panel" id="ns-panel-duo" style="display:none;">
      <div class="rbs-stage">
        <div class="rbs-signal-box" id="ns-duo-signal"><span style="font-size:24px;color:#a88a68;">…</span></div>
        <div class="rbs-btn-row">
          <button type="button" class="rbs-drum rbs-drum-red" id="ns-btn-red"><span style="font-size:30px;">🔴</span><span>あか！</span></button>
          <button type="button" class="rbs-drum rbs-drum-blue" id="ns-btn-blue"><span style="font-size:30px;">🔵</span><span>あお！</span></button>
        </div>
      </div>
    </div>
    <div class="ns-panel" id="ns-panel-card" style="display:none;">
      <div class="mg-prompt-banner" id="ns-card-rule"></div>
      <div class="circus-stage">
        <button type="button" class="circus-card-btn" id="ns-card" style="position:relative;"></button>
      </div>
    </div>
    <div class="mg-feedback" id="ns-fb">合図をよく見て、あわてず反応しよう！</div>
  `;

  const rulesEl = container.querySelector('#ns-rules') as HTMLElement;
  const cheerEl = container.querySelector('#ns-cheer') as HTMLElement;
  const tagEl = container.querySelector('#ns-mode-tag') as HTMLElement;
  const fbEl = container.querySelector('#ns-fb') as HTMLElement;
  const panelFlag = container.querySelector('#ns-panel-flag') as HTMLElement;
  const panelDuo = container.querySelector('#ns-panel-duo') as HTMLElement;
  const panelCard = container.querySelector('#ns-panel-card') as HTMLElement;
  const flagEl = container.querySelector('#ns-flag') as HTMLElement;
  const runnerEl = container.querySelector('#ns-runner') as HTMLElement;
  const goBtn = container.querySelector('#ns-btn-go') as HTMLButtonElement;
  const revBtn = container.querySelector('#ns-btn-rev') as HTMLButtonElement;
  const duoSignalEl = container.querySelector('#ns-duo-signal') as HTMLElement;
  const redBtn = container.querySelector('#ns-btn-red') as HTMLButtonElement;
  const blueBtn = container.querySelector('#ns-btn-blue') as HTMLButtonElement;
  const cardRuleEl = container.querySelector('#ns-card-rule') as HTMLElement;
  const cardBtn = container.querySelector('#ns-card') as HTMLButtonElement;

  const say = (good: boolean, text: string) => {
    fbEl.textContent = text;
    fbEl.style.color = good ? '#2a8551' : '#c24545';
  };

  const finishTrial = (delay = 700) => {
    if (activeTimer !== null) {
      clearTimeout(activeTimer);
      activeTimer = null;
    }
    trial++;
    if (trial >= cfg.trials) {
      spawnRoundBurst(container, '🎪');
      setCheerChip(cheerEl, buddy, 'さいごまでよくがんばったね！サーカス大成功！🎉');
      schedule(() => cb.onComplete(score, maxScore), 720);
    } else {
      schedule(nextTrial, delay);
    }
  };

  const win = (anchor: HTMLElement, label: string, fb: string) => {
    score += perTrial;
    streak++;
    audio.playCorrect();
    spawnTapSparkle(anchor, streak >= 3 ? `🔥${streak}れんぞく！` : label, 'ok');
    say(true, fb);
  };
  const miss = (anchor: HTMLElement, label: string, fb: string, cheerLine: string) => {
    streak = 0;
    audio.playWrong();
    spawnTapSparkle(anchor, label, 'miss');
    say(false, fb);
    setCheerChip(cheerEl, host, cheerLine);
  };

  // ---------- flag mode ----------
  const flagAnswer = (): 'go' | 'rev' | 'wait' => {
    if (flagSignal === 'red') return 'wait';
    if (!reversed) return flagSignal === 'blue' ? 'rev' : 'go';
    return flagSignal === 'blue' ? 'go' : 'rev'; // あべこべ: green<->blue swap
  };
  const onFlagPress = (kind: 'go' | 'rev') => {
    if (destroyed || currentMode !== 'flag' || !flagSignal || responded) return;
    responded = true;
    const btn = kind === 'go' ? goBtn : revBtn;
    if (flagSignal === 'red') {
      miss(btn, 'ストップ！', '💡 あかの旗は「ストップ」！おさずにガマンできるかな？', 'あかは おやすみの合図だよ〜♪');
    } else if (flagAnswer() === kind) {
      win(btn, '✨ ナイス！', flagSignal === 'blue' ? '🔵 ぎゃくボタン大成功！よく切りかえたね！✨' : '🟢 みどりの旗でナイスキャッチ！✨');
      setCheerChip(cheerEl, buddy, 'ばっちり！その調子！✨');
    } else {
      miss(btn, 'ぎゃくだよ！', reversed ? '💡 あべこべ中だよ！旗の色と反対のボタンをおそう♪' : '💡 あおの旗は「🌀ぎゃく！」、みどりは「✋タップ！」だよ♪', '旗の色をもういちど見てみよう♪');
    }
    finishTrial();
  };
  goBtn.addEventListener('click', () => onFlagPress('go'));
  revBtn.addEventListener('click', () => onFlagPress('rev'));

  // ---------- duo mode ----------
  const duoAnswer = (): 'red' | 'blue' | 'wait' => {
    if (duoSignal === 'stop' || !duoSignal) return 'wait';
    if (!reversed) return duoSignal;
    return duoSignal === 'red' ? 'blue' : 'red';
  };
  const onDuoPress = (choice: 'red' | 'blue') => {
    if (destroyed || currentMode !== 'duo' || !duoSignal || responded) return;
    responded = true;
    const btn = choice === 'red' ? redBtn : blueBtn;
    if (duoSignal === 'stop') {
      miss(btn, 'ストップ！', '💡 ストップの合図はガマン！手をおやすみできるかな？', 'ストップのときは ぴたっと止まろう♪');
    } else if (duoAnswer() === choice) {
      win(btn, '✨ ぴったり！', 'ナイス反応！合図の色とぴったり！✨');
      setCheerChip(cheerEl, buddy, 'すごいスピード！ばっちりだよ！✨');
    } else {
      miss(btn, 'おしい！', reversed ? '💡 あべこべ中！合図と反対の色をおそう♪' : '💡 合図の色と同じボタンをおそう♪', '色をよく見てからおそうね♪');
    }
    finishTrial();
  };
  redBtn.addEventListener('click', () => onDuoPress('red'));
  blueBtn.addEventListener('click', () => onDuoPress('blue'));

  // ---------- card mode ----------
  cardBtn.addEventListener('click', () => {
    if (destroyed || currentMode !== 'card' || responded) return;
    responded = true;
    if (cardMatches) {
      win(cardBtn, '✨ ナイスキャッチ！', 'ばっちり！ルールに合うカードをキャッチ！✨');
      setCheerChip(cheerEl, buddy, 'ナイスキャッチ！サーカス大成功だね！🎉');
    } else {
      miss(cardBtn, 'おっと！', '💡 そのカードはルールとちがうよ。上のルールをもういちど見てみよう♪', 'ちがうときはガマンが正解だよ♪');
    }
    finishTrial(450);
  });

  function startTimeout() {
    activeTimer = schedule(() => {
      if (destroyed || responded) return;
      responded = true;
      if (currentMode === 'flag') {
        if (flagSignal === 'red') {
          win(flagEl, '✨ ガマン成功！', '🔴 しっかりストップできたね！おちついて判断できたよ！✨');
          setCheerChip(cheerEl, buddy, 'おみごと！ぴたっと止まれたね！✨');
        } else {
          streak = 0;
          say(false, flagSignal === 'blue' ? '💡 あおの旗は「🌀ぎゃく！」をおそう♪' : '💡 みどりの旗は「✋タップ！」をおそう♪');
        }
      } else if (currentMode === 'duo') {
        if (duoSignal === 'stop') {
          win(duoSignalEl, '✨ ナイスガマン！', 'じょうずにガマンできたよ！✨');
          setCheerChip(cheerEl, buddy, 'おみごと！ぴたっと止まれたね！✨');
        } else {
          streak = 0;
          say(false, '💡 合図の色のボタンをおそう♪ つぎは間に合うかな？');
        }
      } else {
        if (!cardMatches) {
          win(cardBtn, '✨ ナイスガマン！', 'ナイスガマン！よく見わけたね！✨');
          setCheerChip(cheerEl, buddy, 'ぐっとガマンできたね！かっこいー！');
        } else {
          streak = 0;
          say(false, '💡 いまのはタップのカードだったよ！つぎはキャッチしよう♪');
        }
      }
      finishTrial(560);
    }, cfg.windowMs);
  }

  function nextTrial() {
    if (destroyed) return;

    // あべこべタイム announcement (once)
    if (cfg.reverseAt > 0 && trial === cfg.reverseAt && !reversed) {
      reversed = true;
      currentMode = 'flag';
      panelFlag.style.display = 'none';
      panelDuo.style.display = 'none';
      panelCard.style.display = 'none';
      tagEl.innerHTML = '<span class="ns-mode-tag">🔄 あべこべタイム！</span>';
      audio.playSwitchBanner();
      flagEl.className = 'ns-flag-box';
      flagEl.textContent = '🔄 あべこべタイム！答えが反対になるよ！';
      panelFlag.style.display = '';
      runnerEl.innerHTML = '';
      rulesEl.innerHTML = '<span class="ns-rule-chip ns-chip-blue">🔄 あべこべ：みどり⇔あお、赤青ボタンも反対！ストップはそのままガマン</span>';
      say(false, 'きもちを切りかえよう！反対を思い出せるかな？');
      setCheerChip(cheerEl, buddy, 'ここからは反対だよ！わくわく切りかえよう！');
      schedule(nextTrial, 1800);
      return;
    }

    cb.onStatus(`だい ${trial + 1} かい / ${cfg.trials}${streak >= 2 ? ` ｜ 🔥${streak}れんぞく` : ''}`);
    responded = false;
    currentMode = cfg.modes[trial % cfg.modes.length];
    panelFlag.style.display = currentMode === 'flag' ? '' : 'none';
    panelDuo.style.display = currentMode === 'duo' ? '' : 'none';
    panelCard.style.display = currentMode === 'card' ? '' : 'none';

    if (currentMode === 'flag') {
      tagEl.innerHTML = '<span class="ns-mode-tag">🚩 旗の合図</span>';
      const pool: FlagSignal[] = cfg.allowBlue
        ? ['green', 'green', 'red', 'red', 'blue', 'blue']
        : ['green', 'green', 'green', 'red', 'red'];
      flagSignal = pool[Math.floor(Math.random() * pool.length)];
      revBtn.style.display = cfg.allowBlue ? '' : 'none';
      const runnerNav = circus[trial % circus.length];
      runnerEl.innerHTML = renderNavianSvg(runnerNav.traits, { size: 96, anim: 'bounce' });
      audio.playPop();
      flagEl.className = `ns-flag-box ns-flag-${flagSignal}`;
      flagEl.textContent =
        flagSignal === 'green' ? '🟢 みどりの旗！' : flagSignal === 'red' ? '🔴 あかの旗！（ストップ）' : '🔵 あおの旗！（ぎゃく）';
    } else if (currentMode === 'duo') {
      tagEl.innerHTML = '<span class="ns-mode-tag">🥁 赤青ボタン</span>';
      const r = Math.random();
      duoSignal = r < 0.3 ? 'stop' : r < 0.65 ? 'red' : 'blue';
      audio.playPop();
      if (duoSignal === 'red') {
        duoSignalEl.className = 'rbs-signal-box rbs-sig-red';
        duoSignalEl.innerHTML = `<span style="font-size:40px;">${host.emoji}🔴</span><span style="font-size:24px;font-weight:800;color:#fff;">あか！</span>`;
      } else if (duoSignal === 'blue') {
        duoSignalEl.className = 'rbs-signal-box rbs-sig-blue';
        duoSignalEl.innerHTML = `<span style="font-size:40px;">${buddy.emoji}🔵</span><span style="font-size:24px;font-weight:800;color:#fff;">あお！</span>`;
      } else {
        duoSignalEl.className = 'rbs-signal-box rbs-sig-stop';
        duoSignalEl.innerHTML = `<span style="font-size:40px;">${host.emoji}✋</span><span style="font-size:22px;font-weight:800;color:#4a2e08;">ストップ！</span>`;
      }
    } else {
      tagEl.innerHTML = '<span class="ns-mode-tag">🎴 カードキャッチ</span>';
      const useColor = trial % 2 === 0;
      const col = CARD_COLORS[Math.floor(Math.random() * CARD_COLORS.length)];
      const shp = CARD_SHAPES[Math.floor(Math.random() * CARD_SHAPES.length)];
      cardMatches = Math.random() < 0.5;
      // Build a card that matches / does not match the announced rule
      let shownCol = col;
      let shownShp: (typeof CARD_SHAPES)[number] = shp;
      if (useColor) {
        cardRuleEl.textContent = `🎪 「${col.label}」のカードのときだけタップ！`;
        if (!cardMatches) shownCol = CARD_COLORS[(CARD_COLORS.indexOf(col) + 1) % CARD_COLORS.length];
      } else {
        const shapeNames: Record<string, string> = { star: 'ほし', circle: 'まる', heart: 'ハート', triangle: 'さんかく' };
        cardRuleEl.textContent = `🎪 「${shapeNames[shp]}」のカードのときだけタップ！`;
        if (!cardMatches) shownShp = CARD_SHAPES[(CARD_SHAPES.indexOf(shp) + 1) % CARD_SHAPES.length];
      }
      cardBtn.innerHTML = `
        ${renderShapeSvg(shownShp, shownCol.hex, 120)}
        <span style="position:absolute;top:10px;right:12px;font-size:24px;" aria-hidden="true">${buddy.emoji}</span>
      `;
      cardBtn.style.borderColor = '#fff';
      cardBtn.classList.remove('card-pop-in');
      void cardBtn.offsetWidth;
      cardBtn.classList.add('card-pop-in');
      audio.playPop();
    }
    startTimeout();
  }

  schedule(nextTrial, 550);

  return {
    destroy() {
      destroyed = true;
      if (activeTimer !== null) clearTimeout(activeTimer);
      timers.forEach((id) => clearTimeout(id));
    },
  };
}
