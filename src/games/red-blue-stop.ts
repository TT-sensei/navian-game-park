import { audio } from '../audio';
import { getNaviansForMiniGame, MiniGameCallbacks, MiniGameInstance, renderNavianCheerChip, spawnTapSparkle } from './minigame-runner';

type SignalKind = 'red' | 'blue' | 'stop';

export function startRedBlueStop(
  container: HTMLElement,
  level: number,
  practice: boolean,
  cb: MiniGameCallbacks
): MiniGameInstance {
  let destroyed = false;
  const timers: number[] = [];

  const configs = [
    { trials: 10, showMs: 2100, stopRate: 0.28, reverseAt: -1 },
    { trials: 12, showMs: 1850, stopRate: 0.34, reverseAt: -1 },
    { trials: 12, showMs: 1600, stopRate: 0.34, reverseAt: -1 },
    { trials: 14, showMs: 1650, stopRate: 0.3, reverseAt: 7 },
    { trials: 16, showMs: 1450, stopRate: 0.32, reverseAt: 8 },
  ];
  const cfg = practice
    ? { trials: 6, showMs: 2400, stopRate: 0.3, reverseAt: -1 }
    : configs[Math.min(4, Math.max(0, level - 1))];

  const circusNavians = getNaviansForMiniGame('kirikae');
  const pieron = circusNavians[0];
  const tamakoro = circusNavians[1] ?? circusNavians[0];

  let idx = 0;
  let score = 0;
  let streak = 0;
  const maxScore = cfg.trials * 10;
  let currentSignal: SignalKind | null = null;
  let responded = false;
  let reversed = false;

  const schedule = (fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      if (!destroyed) fn();
    }, ms);
    timers.push(id);
  };

  container.innerHTML = `
    <div class="mg-prompt-banner" id="rbs-rule">🎪 あか→赤いボタン ／ あお→青いボタン ／ ストップ→ガマン！</div>
    ${renderNavianCheerChip(pieron, 'ぼくたちの合図をよく見てタップしてね！', 'rbs-navian')}
    <div class="rbs-stage">
      <div class="rbs-signal-box" id="rbs-signal">
        <span style="font-size:28px;font-weight:800;color:#7a5c44;">はじまるよ…</span>
      </div>
      <div class="rbs-btn-row">
        <button type="button" class="rbs-drum rbs-drum-red" id="rbs-btn-red">
          <span style="font-size:32px;">🔴</span>
          <span>あか！</span>
        </button>
        <button type="button" class="rbs-drum rbs-drum-blue" id="rbs-btn-blue">
          <span style="font-size:32px;">🔵</span>
          <span>あお！</span>
        </button>
      </div>
    </div>
    <div class="mg-feedback" id="rbs-fb">合図をよく見てね！</div>
  `;

  const ruleEl = container.querySelector('#rbs-rule') as HTMLElement;
  const signalEl = container.querySelector('#rbs-signal') as HTMLElement;
  const fbEl = container.querySelector('#rbs-fb') as HTMLElement;
  const redBtn = container.querySelector('#rbs-btn-red') as HTMLButtonElement;
  const blueBtn = container.querySelector('#rbs-btn-blue') as HTMLButtonElement;
  const cheerEl = container.querySelector('#rbs-navian') as HTMLElement;
  const cheerEmoji = cheerEl.querySelector('.mg-navian-emoji') as HTMLElement;
  const cheerLine = cheerEl.querySelector('.mg-navian-line') as HTMLElement;

  const setCheer = (n: typeof pieron, line: string) => {
    cheerEmoji.textContent = n.emoji;
    cheerLine.innerHTML = `<strong>${n.name}：</strong>${line}`;
    cheerEl.classList.remove('hop');
    void cheerEl.offsetWidth;
    cheerEl.classList.add('hop');
  };

  function expectedBtn(sig: SignalKind): 'red' | 'blue' | null {
    if (sig === 'stop') return null;
    if (!reversed) return sig;
    return sig === 'red' ? 'blue' : 'red';
  }

  function handlePress(choice: 'red' | 'blue') {
    if (destroyed || !currentSignal || responded) return;
    responded = true;
    const btnEl = choice === 'red' ? redBtn : blueBtn;
    const exp = expectedBtn(currentSignal);
    if (exp === choice) {
      score += 10;
      streak++;
      audio.playCorrect();
      spawnTapSparkle(btnEl, streak >= 3 ? `🔥 ${streak}れんぞく！` : '+10 ✨', 'ok');
      fbEl.textContent = 'ナイス反応！ぴったり！✨';
      fbEl.style.color = '#2a8551';
      setCheer(tamakoro, 'すごいスピード！ばっちりだよ！✨');
    } else if (exp === null) {
      streak = 0;
      audio.playWrong();
      spawnTapSparkle(btnEl, 'ストップ！', 'miss');
      fbEl.textContent = `おっと！${pieron.emoji}ストップの合図だったよ！つぎはガマン♪`;
      fbEl.style.color = '#c24545';
      setCheer(pieron, 'ストップのときは おやすみだよ〜♪');
    } else {
      streak = 0;
      audio.playWrong();
      spawnTapSparkle(btnEl, 'おしい！', 'miss');
      fbEl.textContent = reversed ? 'あべこべタイムだよ！反対の色をおそう♪' : 'ちがう色のボタンだったよ！';
      fbEl.style.color = '#c24545';
    }
  }

  redBtn.addEventListener('click', () => handlePress('red'));
  blueBtn.addEventListener('click', () => handlePress('blue'));

  function nextTrial() {
    if (idx >= cfg.trials) {
      cb.onComplete(score, maxScore);
      return;
    }

    if (cfg.reverseAt > 0 && idx === cfg.reverseAt && !reversed) {
      reversed = true;
      currentSignal = null;
      audio.playChirp();
      ruleEl.innerHTML = '🔄 <strong>あべこべタイム！</strong> あか→青いボタン ／ あお→赤いボタン ／ ストップ→ガマン！';
      ruleEl.style.background = '#ffe8f0';
      ruleEl.style.borderColor = '#e05872';
      signalEl.className = 'rbs-signal-box rbs-sig-announce';
      signalEl.innerHTML = `<div style="font-size:24px;font-weight:800;color:#c93556;">${tamakoro.emoji}🔄 あべこべタイム！</div><div style="font-size:14px;color:#5a4636;">あかと あおが 反対になるよ！</div>`;
      fbEl.textContent = 'きもちを切りかえよう！';
      fbEl.style.color = '#c93556';
      setCheer(tamakoro, 'ここからは反対のボタンをおしてね！わくわく！');
      schedule(() => nextTrial(), 1700);
      return;
    }

    const streakText = streak >= 2 ? ` ｜ 🔥${streak}れんぞく` : '';
    cb.onStatus(`だい ${idx + 1} かい / ${cfg.trials} ｜ スコア：${score}${streakText}`);
    const r = Math.random();
    const sig: SignalKind = r < cfg.stopRate ? 'stop' : r < cfg.stopRate + (1 - cfg.stopRate) / 2 ? 'red' : 'blue';
    currentSignal = sig;
    responded = false;

    if (sig === 'red') {
      signalEl.className = 'rbs-signal-box rbs-sig-red';
      signalEl.innerHTML = `<span style="font-size:44px;">${pieron.emoji}🔴</span><span style="font-size:26px;font-weight:800;color:#fff;">あか！</span>`;
    } else if (sig === 'blue') {
      signalEl.className = 'rbs-signal-box rbs-sig-blue';
      signalEl.innerHTML = `<span style="font-size:44px;">${tamakoro.emoji}🔵</span><span style="font-size:26px;font-weight:800;color:#fff;">あお！</span>`;
    } else {
      signalEl.className = 'rbs-signal-box rbs-sig-stop';
      signalEl.innerHTML = `<span style="font-size:44px;">${pieron.emoji}✋</span><span style="font-size:24px;font-weight:800;color:#4a2e08;">ストップ！</span>`;
    }
    audio.playPop();

    schedule(() => {
      if (!responded) {
        if (sig === 'stop') {
          score += 10;
          streak++;
          audio.playCorrect();
          spawnTapSparkle(signalEl, 'ナイスガマン！✨', 'ok');
          fbEl.textContent = `${pieron.emoji} じょうずに ガマンできたよ！✨`;
          fbEl.style.color = '#2a8551';
          setCheer(pieron, 'おみごと！ぴたっと止まれたね！✨');
        } else {
          streak = 0;
          fbEl.textContent = 'つぎの合図にチャレンジしよう♪';
          fbEl.style.color = '#a8621c';
        }
      }
      currentSignal = null;
      signalEl.className = 'rbs-signal-box';
      signalEl.innerHTML = `<span style="font-size:24px;color:#a88a68;">…</span>`;
      idx++;
      schedule(() => nextTrial(), 360);
    }, cfg.showMs);
  }

  schedule(() => nextTrial(), 650);

  return {
    destroy() {
      destroyed = true;
      timers.forEach((id) => clearTimeout(id));
    },
  };
}
