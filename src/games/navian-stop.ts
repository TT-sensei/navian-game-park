import { audio } from '../audio';
import { NAVIANS } from '../data/monsters';
import { MiniGameCallbacks, MiniGameInstance, spawnRoundBurst, spawnTapSparkle } from './minigame-runner';
import { renderNavianSvg } from './navian-svg';

type FlagSignal = 'green' | 'red' | 'blue';

export function startNavianStop(
  container: HTMLElement,
  level: number,
  practice: boolean,
  cb: MiniGameCallbacks
): MiniGameInstance {
  let destroyed = false;
  const timers: number[] = [];

  const configs = [
    { trials: 8, windowMs: 2400, allowBlue: false },
    { trials: 10, windowMs: 2100, allowBlue: false },
    { trials: 10, windowMs: 2150, allowBlue: true },
    { trials: 12, windowMs: 1850, allowBlue: true },
    { trials: 14, windowMs: 1650, allowBlue: true },
  ];
  const cfg = practice
    ? { trials: 6, windowMs: 2500, allowBlue: false }
    : configs[Math.min(4, Math.max(0, level - 1))];

  let trial = 0;
  let score = 0;
  const maxScore = cfg.trials * 15;
  let activeTimer: number | null = null;

  const schedule = (fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      if (!destroyed) fn();
    }, ms);
    timers.push(id);
    return id;
  };

  container.innerHTML = `
    <div class="mg-prompt-banner ns-rules-bar">
      <span class="ns-rule-chip ns-chip-green">🟢 みどりの旗：タップ！</span>
      <span class="ns-rule-chip ns-chip-red">🔴 あかの旗：ストップ！（おさない）</span>
      ${cfg.allowBlue ? `<span class="ns-rule-chip ns-chip-blue">🔵 あおの旗：🌀 ボタン！</span>` : ''}
    </div>
    <div class="ns-arena">
      <div class="ns-flag-box" id="ns-flag">🎪 じゅんび…</div>
      <div class="ns-runner" id="ns-runner"></div>
    </div>
    <div class="ns-action-row">
      <button type="button" class="btn btn-emerald btn-lg ns-tap-btn" id="ns-btn-go">✋ タップ！</button>
      ${cfg.allowBlue ? `<button type="button" class="btn btn-sky btn-lg ns-tap-btn" id="ns-btn-rev">🌀 あおボタン</button>` : ''}
    </div>
    <div class="mg-feedback" id="ns-fb">旗の色をよく見て、あわてず反応しよう！</div>
  `;

  const flagEl = container.querySelector('#ns-flag') as HTMLElement;
  const runnerEl = container.querySelector('#ns-runner') as HTMLElement;
  const fbEl = container.querySelector('#ns-fb') as HTMLElement;
  const goBtn = container.querySelector('#ns-btn-go') as HTMLButtonElement;
  const revBtn = container.querySelector('#ns-btn-rev') as HTMLButtonElement | null;

  let currentSignal: FlagSignal | null = null;
  let responded = false;

  const finishTrial = (nextDelay = 760) => {
    currentSignal = null;
    if (activeTimer !== null) {
      clearTimeout(activeTimer);
      activeTimer = null;
    }
    trial++;
    if (trial >= cfg.trials) {
      spawnRoundBurst(container, '🎪');
      schedule(() => cb.onComplete(score, maxScore), 720);
    } else {
      schedule(nextTrial, nextDelay);
    }
  };

  const handleAction = (kind: 'go' | 'rev') => {
    if (destroyed || !currentSignal || responded) return;
    responded = true;
    const targetBtn = kind === 'go' ? goBtn : (revBtn ?? goBtn);

    if (currentSignal === 'green' && kind === 'go') {
      score += 15;
      audio.playCorrect();
      spawnTapSparkle(targetBtn, '✨ ナイス！', 'ok');
      fbEl.textContent = '🟢 みどりの旗で ナイスキャッチ！✨';
      fbEl.style.color = '#2a8551';
    } else if (currentSignal === 'blue' && kind === 'rev') {
      score += 15;
      audio.playCorrect();
      spawnTapSparkle(targetBtn, '🌀 ばっちり！', 'ok');
      fbEl.textContent = '🔵 あおの旗で あおボタン大成功！✨';
      fbEl.style.color = '#2a8551';
    } else if (currentSignal === 'red') {
      audio.playWrong();
      spawnTapSparkle(targetBtn, 'ストップ！', 'miss');
      fbEl.textContent = '💡 あかの旗は「ストップ」！おさずにガマンしてみよう♪';
      fbEl.style.color = '#c24545';
    } else if (currentSignal === 'blue' && kind === 'go') {
      audio.playWrong();
      spawnTapSparkle(targetBtn, 'あおボタンだよ！', 'miss');
      fbEl.textContent = '💡 あおの旗のときは「🌀 あおボタン」ボタンをおそう♪';
      fbEl.style.color = '#c24545';
    } else {
      audio.playWrong();
      spawnTapSparkle(targetBtn, 'みどりだよ！', 'miss');
      fbEl.textContent = '💡 みどりの旗のときは「✋ タップ！」ボタンだよ♪';
      fbEl.style.color = '#c24545';
    }
    finishTrial();
  };

  goBtn.addEventListener('click', () => handleAction('go'));
  revBtn?.addEventListener('click', () => handleAction('rev'));

  function nextTrial() {
    if (destroyed) return;
    cb.onStatus(`だい ${trial + 1} かい / ${cfg.trials}`);
    responded = false;

    const pool: FlagSignal[] = cfg.allowBlue
      ? ['green', 'green', 'red', 'red', 'blue', 'blue']
      : ['green', 'green', 'green', 'red', 'red'];
    const sig = pool[Math.floor(Math.random() * pool.length)];
    currentSignal = sig;

    const runnerNav = NAVIANS[(trial + 8) % NAVIANS.length];
    runnerEl.innerHTML = renderNavianSvg(runnerNav.traits, { size: 96, anim: 'bounce' });
    audio.playPop();

    flagEl.className = `ns-flag-box ns-flag-${sig}`;
    if (sig === 'green') {
      flagEl.textContent = '🟢 みどりの旗！';
    } else if (sig === 'red') {
      flagEl.textContent = '🔴 あかの旗！（ストップ）';
    } else {
      flagEl.textContent = '🔵 あおの旗！（あおボタン）';
    }

    activeTimer = schedule(() => {
      if (destroyed || responded) return;
      responded = true;
      if (sig === 'red') {
        score += 15;
        audio.playCorrect();
        spawnTapSparkle(flagEl, '✨ ガマン成功！', 'ok');
        fbEl.textContent = '🔴 しっかりストップできたね！おちついて判断できたよ！✨';
        fbEl.style.color = '#2a8551';
      } else {
        audio.playWrong();
        fbEl.textContent =
          sig === 'green'
            ? '💡 みどりの旗のときは「✋ タップ！」をおそう♪'
            : '💡 あおの旗のときは「🌀 あおボタン」をおそう♪';
        fbEl.style.color = '#c24545';
      }
      finishTrial(620);
    }, cfg.windowMs);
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
