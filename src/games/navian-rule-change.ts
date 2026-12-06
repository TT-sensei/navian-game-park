import { audio } from '../audio';
import { createRandomTraits } from '../data/monsters';
import { NavianTraits } from '../types';
import { MiniGameCallbacks, MiniGameInstance, spawnRoundBurst, spawnTapSparkle } from './minigame-runner';
import { renderNavianSvg } from './navian-svg';

interface SwitchBin {
  id: string;
  label: string;
  sub: string;
  color: string;
  matches: (t: NavianTraits) => boolean;
}

interface SwitchRule {
  id: string;
  shortName: string;
  banner: string;
  isReverse?: boolean;
  bins: SwitchBin[];
  hint: (t: NavianTraits) => string;
  makeBalanced: () => NavianTraits;
}

const RULE_COLOR: SwitchRule = {
  id: 'color',
  shortName: 'いろ',
  banner: '🎨 いまのルール：【いろ】でわけよう！',
  bins: [
    { id: 'red', label: '🔴 あか', sub: '赤いからだ', color: '#eb5959', matches: (t) => t.mainColor === 'あか' },
    { id: 'blue', label: '🔵 あお', sub: '青いからだ', color: '#4a99eb', matches: (t) => t.mainColor === 'あお' },
  ],
  hint: (t) => `いまは【いろ】のルールだよ！この子は「${t.mainColor}」いろだね！`,
  makeBalanced: () =>
    createRandomTraits({
      mainColor: Math.random() < 0.5 ? 'あか' : 'あお',
      wings: Math.random() < 0.5,
      horns: Math.random() < 0.5 ? 0 : 2,
      hornColor: 'あか',
      bodyShape: Math.random() < 0.5 ? '丸型' : 'とがり',
    }),
};

const RULE_WINGS: SwitchRule = {
  id: 'wings',
  shortName: '羽',
  banner: '🪽 いまのルール：【羽のあり・なし】でわけよう！',
  bins: [
    { id: 'wing', label: '🪽 羽あり', sub: 'せなかに羽がある', color: '#44b574', matches: (t) => t.wings },
    { id: 'nowing', label: '🐾 羽なし', sub: '羽はないよ', color: '#d98a36', matches: (t) => !t.wings },
  ],
  hint: (t) => `いまは【羽】のルールだよ！この子は「${t.wings ? '羽あり' : '羽なし'}」だよ！`,
  makeBalanced: () =>
    createRandomTraits({
      mainColor: Math.random() < 0.5 ? 'あか' : 'あお',
      wings: Math.random() < 0.5,
      horns: Math.random() < 0.5 ? 0 : 2,
      hornColor: 'きいろ',
      bodyShape: Math.random() < 0.5 ? '丸型' : 'とがり',
    }),
};

const RULE_WINGS_REVERSE: SwitchRule = {
  id: 'wings-rev',
  shortName: 'ぎゃく羽',
  isReverse: true,
  banner: '🔄 ぎゃく場所ルール：【羽あり】は右へ・【羽なし】は左へ！',
  bins: [
    { id: 'nowing', label: '🐾 羽なし', sub: 'こっちが「なし」', color: '#d98a36', matches: (t) => !t.wings },
    { id: 'wing', label: '🪽 羽あり', sub: 'こっちが「あり」', color: '#44b574', matches: (t) => t.wings },
  ],
  hint: (t) => `🔄 ボタンの場所がさっきと反対だよ！この子は「${t.wings ? '羽あり（右）' : '羽なし（左）'}」だよ！`,
  makeBalanced: () =>
    createRandomTraits({
      mainColor: Math.random() < 0.5 ? 'あか' : 'あお',
      wings: Math.random() < 0.5,
      horns: Math.random() < 0.5 ? 0 : 2,
      hornColor: 'きいろ',
      bodyShape: Math.random() < 0.5 ? '丸型' : 'とがり',
    }),
};

const RULE_HORNS: SwitchRule = {
  id: 'horns',
  shortName: '角',
  banner: '🦄 いまのルール：【角のあり・なし】でわけよう！',
  bins: [
    { id: 'horn', label: '✨ 角あり', sub: 'あたまに角がある', color: '#e05872', matches: (t) => t.horns > 0 },
    { id: 'nohorn', label: '🥚 角なし', sub: 'つるんと角なし', color: '#4ba9e8', matches: (t) => t.horns === 0 },
  ],
  hint: (t) => `いまは【角】のルールだよ！この子は「${t.horns > 0 ? '角あり' : '角なし'}」だよ！`,
  makeBalanced: () =>
    createRandomTraits({
      mainColor: Math.random() < 0.5 ? 'あか' : 'あお',
      wings: Math.random() < 0.5,
      horns: Math.random() < 0.5 ? 0 : 2,
      hornColor: 'あか',
      bodyShape: Math.random() < 0.5 ? '丸型' : 'とがり',
    }),
};

const RULE_SHAPE: SwitchRule = {
  id: 'shape',
  shortName: '形',
  banner: '🔷 いまのルール：【からだの形】でわけよう！',
  bins: [
    { id: 'round', label: '⚪ 丸型', sub: 'まるいシルエット', color: '#8c6be6', matches: (t) => t.bodyShape === '丸型' },
    { id: 'spiky', label: '⭐ とがり', sub: 'カクカクとがり形', color: '#e69b2c', matches: (t) => t.bodyShape === 'とがり' },
  ],
  hint: (t) => `いまは【形】のルールだよ！この子は「${t.bodyShape}」だよ！`,
  makeBalanced: () =>
    createRandomTraits({
      mainColor: Math.random() < 0.5 ? 'あか' : 'あお',
      wings: Math.random() < 0.5,
      horns: Math.random() < 0.5 ? 0 : 2,
      hornColor: 'しろ',
      bodyShape: Math.random() < 0.5 ? '丸型' : 'とがり',
    }),
};

export function startNavianRuleChange(
  container: HTMLElement,
  level: number,
  practice: boolean,
  cb: MiniGameCallbacks
): MiniGameInstance {
  let destroyed = false;
  const timers: number[] = [];

  const configs = [
    { total: 8, rules: [RULE_COLOR, RULE_WINGS], switchesAt: [4] },
    { total: 10, rules: [RULE_COLOR, RULE_HORNS], switchesAt: [5] },
    { total: 12, rules: [RULE_COLOR, RULE_WINGS, RULE_SHAPE], switchesAt: [4, 8] },
    { total: 12, rules: [RULE_WINGS, RULE_SHAPE, RULE_COLOR], switchesAt: [4, 8] },
    { total: 14, rules: [RULE_COLOR, RULE_WINGS, RULE_HORNS, RULE_WINGS_REVERSE], switchesAt: [3, 7, 10] },
  ];
  const cfg = practice
    ? { total: 6, rules: [RULE_COLOR, RULE_WINGS], switchesAt: [3] }
    : configs[Math.min(4, Math.max(0, level - 1))];

  let idx = 0;
  let ruleIdx = 0;
  let score = 0;
  let streak = 0;
  let locked = false;
  const maxScore = cfg.total * 15;

  const schedule = (fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      if (!destroyed) fn();
    }, ms);
    timers.push(id);
  };

  function renderTimeline(): string {
    const items = Array.from({ length: cfg.total }, (_, i) => {
      const done = i < idx;
      const now = i === idx;
      const isSwitchPoint = cfg.switchesAt.includes(i);
      return `${isSwitchPoint ? '<span class="rc-tl-switch" title="ここでルールチェンジ！">🎪</span>' : ''}<span class="rc-tl-dot${done ? ' done' : ''}${now ? ' now' : ''}"></span>`;
    }).join('');
    return `<div class="rc-timeline">${items}</div>`;
  }

  function showRuleSwitchBanner(nextRule: SwitchRule) {
    audio.playSwitchBanner();
    container.innerHTML = `
      <div class="rc-switch-card card-pop-in">
        <div style="font-size:40px;">${nextRule.isReverse ? '🔄🎪✨' : '🎪✨'}</div>
        <div class="rc-switch-title">${nextRule.isReverse ? 'ぎゃく場所チェンジ！' : 'ルールチェンジ！'}</div>
        <div class="rc-switch-desc">${nextRule.banner}</div>
        <div class="rc-switch-preview">
          ${nextRule.bins
            .map((b) => `<span class="rc-preview-chip" style="border-color:${b.color};color:${b.color};">${b.label}</span>`)
            .join('')}
        </div>
      </div>
    `;
    schedule(showNextCard, 1350);
  }

  function showNextCard() {
    if (destroyed) return;
    const rule = cfg.rules[ruleIdx % cfg.rules.length];
    cb.onStatus(`のこり ${cfg.total - idx} ひき（${idx + 1} / ${cfg.total}）`);
    const current = rule.makeBalanced();
    locked = false;

    container.innerHTML = `
      <div class="mg-prompt-banner rc-rule-banner${rule.isReverse ? ' is-reverse' : ''}">
        <span>${rule.banner}</span>
        ${streak >= 2 ? `<span class="rc-streak-pill">🔥 ${streak}れんぞく！</span>` : ''}
      </div>
      ${renderTimeline()}
      <div class="br-stage-card card-pop-in">
        ${renderNavianSvg(current, { size: 120, anim: 'idle' })}
      </div>
      <div class="br-pods-row" style="grid-template-columns: repeat(${rule.bins.length}, 1fr);" id="rc-bins"></div>
      <div class="mg-feedback" id="rc-fb">うえの「いまのルール」を見て、正しいほうをタップしよう！</div>
    `;

    const binsEl = container.querySelector('#rc-bins') as HTMLElement;
    const fbEl = container.querySelector('#rc-fb') as HTMLElement;

    rule.bins.forEach((bin) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'br-pod-btn';
      btn.style.borderColor = bin.color;
      btn.innerHTML = `
        <div class="br-pod-title" style="color:${bin.color};">${bin.label}</div>
        <div class="br-pod-sub">${bin.sub}</div>
      `;
      btn.addEventListener('click', () => {
        if (destroyed || locked) return;
        if (bin.matches(current)) {
          locked = true;
          score += 15;
          streak++;
          btn.classList.add('found');
          audio.playCorrect();
          audio.playNavianCry(current.soundType);
          spawnTapSparkle(btn, streak >= 3 ? `🔥 ${streak}れんぞく！` : '✨ せいかい！', 'ok');
          fbEl.textContent = `ナイスきりかえ！「${bin.label}」でばっちり！✨`;
          fbEl.style.color = '#2a8551';
          idx++;
          if (idx >= cfg.total) {
            spawnRoundBurst(container, '🎪');
            schedule(() => cb.onComplete(score, maxScore), 760);
          } else if (cfg.switchesAt.includes(idx)) {
            ruleIdx++;
            schedule(() => showRuleSwitchBanner(cfg.rules[ruleIdx % cfg.rules.length]), 580);
          } else {
            schedule(showNextCard, 540);
          }
        } else {
          streak = 0;
          score = Math.max(0, score - 2);
          audio.playWrong();
          btn.classList.remove('wrong');
          void btn.offsetWidth;
          btn.classList.add('wrong');
          spawnTapSparkle(btn, 'ルール確認！', 'miss');
          fbEl.textContent = `💡 ${rule.hint(current)}`;
          fbEl.style.color = '#c24545';
        }
      });
      binsEl.appendChild(btn);
    });
  }

  showNextCard();

  return {
    destroy() {
      destroyed = true;
      timers.forEach((id) => clearTimeout(id));
    },
  };
}
