import { audio } from '../audio';
import { NAVIANS } from '../data/monsters';
import { NavianDef } from '../types';
import { getNaviansForMiniGame, MiniGameCallbacks, MiniGameInstance, renderNavianCheerChip, renderShapeSvg, setCheerChip, spawnRoundBurst, spawnTapSparkle } from './minigame-runner';

// ⑦ きまり発見 (v2): pattern prediction (next-pattern) + odd-one-out +仲間分け intro rounds
// (from navian-bunrui / sort-puzzle Lv.1-2). One round engine, three question types rotate.
// Navian tokens use catalog images (uiIcon) + names; feature tokens keep shape SVGs.

type ShapeKind = 'circle' | 'star' | 'triangle' | 'square' | 'heart' | 'diamond';
type RoundType = 'pattern' | 'odd' | 'sort';

type Token =
  | { kind: 'shape'; shape: ShapeKind; color: string }
  | { kind: 'navian'; navian: NavianDef };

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

function tokenKey(t: Token): string {
  return t.kind === 'navian' ? `n:${t.navian.id}` : `s:${t.shape}|${t.color}`;
}

function renderTokenHtml(t: Token, size: number): string {
  if (t.kind === 'navian') {
    return `<div style="display:flex;flex-direction:column;align-items:center;line-height:1.05;" title="${t.navian.name}"><img class="pat-token-img" src="${t.navian.uiIcon}" alt="${t.navian.name}"><span class="pat-token-name">${t.navian.name}</span></div>`;
  }
  return renderShapeSvg(t.shape, t.color, size);
}

// ---------- odd-one-out generator (ported from odd-one-out.ts, image tokens) ----------
interface OddItem {
  html: string;
  isOdd: boolean;
}

function makeOddQuestion(rules: string[], count: number): { items: OddItem[]; explain: string } {
  const rule = rules[Math.floor(Math.random() * rules.length)];
  const s = shuffle(SHAPES);
  const c = shuffle(COLORS);
  const navPool = shuffle(NAVIANS);
  const items: OddItem[] = [];
  let explain = '';

  const imgHtml = (n: NavianDef, scale = 1, rot = 0) =>
    `<div style="transform:rotate(${rot}deg);display:flex;"><img class="odd-token-img" style="width:${Math.round(52 * scale)}px;height:${Math.round(52 * scale)}px;" src="${n.uiIcon}" alt="${n.name}"></div>`;

  if (rule === 'color') {
    for (let i = 0; i < count; i++) {
      items.push({ html: renderShapeSvg(s[i % s.length], i === 0 ? c[1] : c[0], 56), isOdd: i === 0 });
    }
    explain = 'ほかは ぜんぶ おなじ「いろ」だったよ！いろに注目できたね！';
  } else if (rule === 'shape') {
    const common = navPool[0];
    const odd = navPool[1];
    for (let i = 0; i < count; i++) {
      items.push({ html: imgHtml(i === 0 ? odd : common), isOdd: i === 0 });
    }
    explain = `ひとりだけ「${odd.name}」が まざっていたよ！`;
  } else if (rule === 'size') {
    const bigCommon = Math.random() < 0.5;
    for (let i = 0; i < count; i++) {
      const isOdd = i === 0;
      items.push({ html: imgHtml(navPool[i % 3], isOdd ? (bigCommon ? 0.56 : 1.18) : bigCommon ? 1.14 : 0.6), isOdd });
    }
    explain = bigCommon ? 'ひとりだけ「ちいさい」子だったよ！大きさに気づけたね！' : 'ひとりだけ「おおきい」子だったよ！大きさに気づけたね！';
  } else if (rule === 'count') {
    const commonCount = Math.random() < 0.5 ? 2 : 3;
    const oddCount = commonCount === 2 ? 3 : 1;
    for (let i = 0; i < count; i++) {
      const n = oddCount && i === 0 ? navPool[0] : navPool[i % 3];
      const cnt = i === 0 ? oddCount : commonCount;
      const html =
        cnt > 1
          ? `<div style="display:flex;gap:3px;">${Array.from({ length: cnt }, () => `<img class="odd-token-img" style="width:30px;height:30px;" src="${n.uiIcon}" alt="">`).join('')}</div>`
          : imgHtml(n);
      items.push({ html, isOdd: i === 0 });
    }
    explain = `ほかは ぜんぶ ${commonCount}ひき ずつだったよ！かずを数えられたね！`;
  } else {
    // rot
    const common = navPool[0];
    for (let i = 0; i < count; i++) {
      items.push({ html: imgHtml(common, 1, i === 0 ? 180 : 0), isOdd: i === 0 });
    }
    explain = 'ひとりだけ「さかさま」を向いていたよ！向きまで見られたね！';
  }
  return { items: shuffle(items), explain };
}

// ---------- sort (なかま分け) ----------
interface SortSpec {
  title: string;
  question: string;
  bins: Array<{ label: string; icon: string; match: boolean }>;
  itemHtml: string;
  answerIdx: number;
  explain: string;
}

function makeSortQuestion(kind: 'color2' | 'shape3' | 'size2'): SortSpec {
  const c = shuffle([
    { key: 'red', hex: '#f06363', label: 'あか' },
    { key: 'blue', hex: '#4ba9e8', label: 'あお' },
    { key: 'yellow', hex: '#f5bd42', label: 'きいろ' },
  ]);
  const shp = shuffle(['circle', 'star', 'triangle'] as const);
  if (kind === 'color2') {
    const target = c[0];
    const other = c[1];
    const isTarget = Math.random() < 0.5;
    const shown = isTarget ? target : other;
    const iconFor = (label: string) => (label === 'あか' ? '🔴' : label === 'あお' ? '🔵' : '🟡');
    return {
      title: 'なかま分け：いろで分けよう！',
      question: `この子は どっちの箱？`,
      bins: [
        { label: `${target.label}の箱`, icon: iconFor(target.label), match: isTarget },
        { label: `${other.label}の箱`, icon: iconFor(other.label), match: !isTarget },
      ],
      itemHtml: renderShapeSvg(shp[0], shown.hex, 92),
      answerIdx: isTarget ? 0 : 1,
      explain: `「${shown.label}」の箱が正解！いろを見分けられたね！`,
    };
  }
  if (kind === 'shape3') {
    const names: Record<string, string> = { circle: 'まる', star: 'ほし', triangle: 'さんかく' };
    const shownIdx = Math.floor(Math.random() * 3);
    return {
      title: 'なかま分け：かたちで分けよう！',
      question: 'この子は どっちの箱？',
      bins: shp.map((k, i) => ({ label: `${names[k]}の箱`, icon: '⭐', match: i === shownIdx })),
      itemHtml: renderShapeSvg(shp[shownIdx], c[0].hex, 92),
      answerIdx: shownIdx,
      explain: `「${names[shp[shownIdx]]}」の箱が正解！かたちを見分けられたね！`,
    };
  }
  const big = Math.random() < 0.5;
  return {
    title: 'なかま分け：おおきさで分けよう！',
    question: 'この子は どっちの箱？',
    bins: [
      { label: 'おおきいの箱', icon: '⬆️', match: big },
      { label: 'ちいさいの箱', icon: '⬇️', match: !big },
    ],
    itemHtml: renderShapeSvg(shp[0], c[0].hex, big ? 104 : 46),
    answerIdx: big ? 0 : 1,
    explain: big ? '「おおきい」箱が正解！大きさを比べられたね！' : '「ちいさい」箱が正解！大きさを比べられたね！',
  };
}

interface LevelPlan {
  rounds: number;
  types: RoundType[];
  patternMode: string;
  midBlank: boolean;
  oddRules: string[];
  oddCount: number;
  sortKind: 'color2' | 'shape3' | 'size2';
  choiceCount: number;
}

const PLANS: LevelPlan[] = [
  { rounds: 5, types: ['sort', 'pattern', 'sort', 'pattern', 'pattern'], patternMode: 'ab', midBlank: false, oddRules: ['color'], oddCount: 4, sortKind: 'color2', choiceCount: 3 },
  { rounds: 5, types: ['sort', 'pattern', 'odd', 'pattern', 'sort'], patternMode: 'abc', midBlank: false, oddRules: ['color'], oddCount: 4, sortKind: 'shape3', choiceCount: 3 },
  { rounds: 6, types: ['pattern', 'odd', 'sort', 'pattern', 'odd', 'pattern'], patternMode: 'aabb', midBlank: false, oddRules: ['size', 'count'], oddCount: 4, sortKind: 'size2', choiceCount: 4 },
  { rounds: 6, types: ['pattern', 'odd', 'pattern', 'odd', 'pattern', 'odd'], patternMode: 'dual', midBlank: false, oddRules: ['rot', 'color', 'shape'], oddCount: 6, sortKind: 'shape3', choiceCount: 4 },
  { rounds: 7, types: ['pattern', 'odd', 'pattern', 'odd', 'pattern', 'odd', 'pattern'], patternMode: 'mix', midBlank: true, oddRules: ['color', 'shape', 'size', 'count', 'rot'], oddCount: 6, sortKind: 'size2', choiceCount: 4 },
];

export function startNextPattern(
  container: HTMLElement,
  level: number,
  practice: boolean,
  cb: MiniGameCallbacks
): MiniGameInstance {
  let destroyed = false;
  const timers: number[] = [];
  const plan: LevelPlan = practice
    ? { rounds: 3, types: ['sort', 'pattern', 'pattern'], patternMode: 'ab', midBlank: false, oddRules: ['color'], oddCount: 4, sortKind: 'color2', choiceCount: 3 }
    : PLANS[Math.min(4, Math.max(0, level - 1))];

  const hirameki = getNaviansForMiniGame('hirameki');
  const guide = hirameki[1] ?? hirameki[0];
  const buddy = hirameki[0];

  let round = 0;
  let score = 0;
  const maxScore = plan.rounds * 25;

  const schedule = (fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      if (!destroyed) fn();
    }, ms);
    timers.push(id);
  };

  const next = (delay = 1000) => {
    round++;
    if (round >= plan.rounds) {
      schedule(() => cb.onComplete(score, maxScore), 500);
    } else {
      schedule(startRound, delay);
    }
  };

  // ----- pattern question (ported from original next-pattern) -----
  function generatePattern() {
    let activeMode = plan.patternMode;
    if (activeMode === 'mix') {
      const modes = ['abc', 'aabb', 'dual'];
      activeMode = modes[round % modes.length];
    }
    let seq: Token[] = [];
    let candidatePool: Token[] = [];
    if (activeMode === 'dual') {
      const s = shuffle(SHAPES);
      const c = shuffle(COLORS);
      const sc = [s[0], s[1]];
      const cc = [c[0], c[1], c[2]];
      for (let i = 0; i < 6; i++) seq.push({ kind: 'shape', shape: sc[i % 2], color: cc[i % 3] });
      const blankIdx = plan.midBlank && round % 2 === 1 ? 3 : seq.length - 1;
      const answer = seq[blankIdx] as Extract<Token, { kind: 'shape' }>;
      candidatePool = [
        { kind: 'shape', shape: answer.shape, color: c[1] },
        { kind: 'shape', shape: s[1], color: answer.color },
        { kind: 'shape', shape: s[2], color: c[0] },
        { kind: 'shape', shape: s[3], color: c[3] },
      ];
      return buildPatternResult(seq, blankIdx, answer, candidatePool);
    }
    const navPool = shuffle(NAVIANS);
    const A: Token = { kind: 'navian', navian: navPool[0] };
    const B: Token = { kind: 'navian', navian: navPool[1] };
    const C: Token = { kind: 'navian', navian: navPool[2] };
    const D: Token = { kind: 'navian', navian: navPool[3] };
    const E: Token = { kind: 'navian', navian: navPool[4] };
    if (activeMode === 'ab') seq = [A, B, A, B, A, B];
    else if (activeMode === 'abc') seq = [A, B, C, A, B, C];
    else seq = round % 2 === 0 ? [A, A, B, B, A, A] : [A, A, B, A, A, B];
    const blankIdx = plan.midBlank && round % 2 === 1 ? 3 : seq.length - 1;
    const answer = seq[blankIdx];
    candidatePool = [A, B, C, D, E];
    return buildPatternResult(seq, blankIdx, answer, candidatePool);
  }

  function buildPatternResult(seq: Token[], blankIdx: number, answer: Token, candidates: Token[]) {
    const choices: Token[] = [answer];
    const used = new Set<string>([tokenKey(answer)]);
    for (const cand of shuffle(candidates)) {
      if (choices.length >= plan.choiceCount) break;
      const k = tokenKey(cand);
      if (!used.has(k)) {
        used.add(k);
        choices.push(cand);
      }
    }
    return { seq, blankIdx, answer, choices: shuffle(choices) };
  }

  function startRound() {
    if (destroyed) return;
    cb.onStatus(`だい ${round + 1} もん / ${plan.rounds}`);
    const type = plan.types[round % plan.types.length];
    let locked = false;
    let wrongOnce = false;
    const award = () => {
      score += wrongOnce ? 15 : 25;
    };
    const wrong = (btn: HTMLElement, fbEl: HTMLElement, msg: string) => {
      wrongOnce = true;
      audio.playWrong();
      spawnTapSparkle(btn, 'おしい♪', 'miss');
      btn.classList.remove('wrong');
      void btn.offsetWidth;
      btn.classList.add('wrong');
      fbEl.textContent = msg;
      fbEl.style.color = '#c24545';
    };

    if (type === 'pattern') {
      const q = generatePattern();
      const hasNavians = q.seq.some((t) => t.kind === 'navian');
      container.innerHTML = `
        <div class="mg-prompt-banner">🔍 きまり発見！ならびのきまりを見つけて、「？」に入る${hasNavians ? 'ナビアン' : 'マーク'}をえらぼう！</div>
        ${renderNavianCheerChip(guide, 'くり返しをよーく見て！どこで一区切りかな？', 'kp-cheer')}
        <div class="pat-row">${q.seq.map((tok, i) => (i === q.blankIdx ? `<div class="pat-slot pat-blank" id="kp-blank">？</div>` : `<div class="pat-slot">${renderTokenHtml(tok, 44)}</div>`)).join('')}</div>
        <div class="pat-choices" id="kp-choices"></div>
        <div class="mg-feedback" id="kp-fb">どんな順番で くり返しているかな？</div>
      `;
      const blankEl = container.querySelector('#kp-blank') as HTMLElement;
      const choicesEl = container.querySelector('#kp-choices') as HTMLElement;
      const fbEl = container.querySelector('#kp-fb') as HTMLElement;
      q.choices.forEach((choice) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'pat-choice-btn';
        btn.innerHTML = renderTokenHtml(choice, 54);
        btn.addEventListener('click', () => {
          if (destroyed || locked) return;
          if (tokenKey(choice) === tokenKey(q.answer)) {
            locked = true;
            award();
            audio.playCorrect();
            blankEl.classList.remove('pat-blank');
            blankEl.classList.add('pat-solved');
            blankEl.innerHTML = renderTokenHtml(q.answer, 44);
            spawnTapSparkle(btn, 'ひらめき！✨', 'ok');
            spawnRoundBurst(container, guide.emoji);
            fbEl.textContent = q.answer.kind === 'navian' ? `${q.answer.navian.name}がぴったり！きまりを見つけたね！✨` : 'ひらめいたね！きまり発見、大せいかい！✨';
            fbEl.style.color = '#2a8551';
            setCheerChip(container.querySelector('#kp-cheer'), buddy, 'やったー！きまりを見つけたね！✨');
            next(1050);
          } else {
            wrong(btn, fbEl, 'おしい！並びの最初から、もういちど追ってみよう♪');
          }
        });
        choicesEl.appendChild(btn);
      });
      return;
    }

    if (type === 'odd') {
      const q = makeOddQuestion(plan.oddRules, plan.oddCount);
      const cols = plan.oddCount === 6 ? 3 : 2;
      container.innerHTML = `
        <div class="mg-prompt-banner">🔍 きまり発見！ひとつだけ「なかまはずれ」があるよ！どれかな？</div>
        ${renderNavianCheerChip(guide, 'みんなとちがう子はどこ？じっくり見くらべよう！', 'kp-cheer')}
        <div class="odd-grid" style="grid-template-columns: repeat(${cols}, 1fr);--cols:${cols};--rows:${Math.ceil(plan.oddCount / cols)};"></div>
        <div class="mg-feedback" id="kp-fb">色・大きさ・かず・向き…どこがちがうかな？</div>
      `;
      const gridEl = container.querySelector('.odd-grid') as HTMLElement;
      const fbEl = container.querySelector('#kp-fb') as HTMLElement;
      q.items.forEach((it) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'odd-card';
        btn.innerHTML = it.html;
        btn.addEventListener('click', () => {
          if (destroyed || locked) return;
          if (it.isOdd) {
            locked = true;
            btn.classList.add('ok');
            award();
            audio.playCorrect();
            spawnTapSparkle(btn, 'はっけん！✨', 'ok');
            spawnRoundBurst(container, guide.emoji);
            fbEl.textContent = `せいかい！${q.explain}✨`;
            fbEl.style.color = '#2a8551';
            setCheerChip(container.querySelector('#kp-cheer'), buddy, 'すごい観察力！はっけん名人だね！✨');
            next(1150);
          } else {
            wrong(btn, fbEl, 'その子は みんなと なかまだよ♪ ほかと見くらべてみよう！');
          }
        });
        gridEl.appendChild(btn);
      });
      return;
    }

    // sort round
    const q = makeSortQuestion(plan.sortKind);
    container.innerHTML = `
      <div class="mg-prompt-banner">🔍 きまり発見！${q.title}</div>
      ${renderNavianCheerChip(guide, q.question, 'kp-cheer')}
      <div class="sort-stage">
        <div class="sort-item-card" id="kp-item">${q.itemHtml}</div>
        <div class="sort-bins" id="kp-bins"></div>
      </div>
      <div class="mg-feedback" id="kp-fb">ぴったりの箱はどっちかな？</div>
    `;
    const binsEl = container.querySelector('#kp-bins') as HTMLElement;
    const fbEl = container.querySelector('#kp-fb') as HTMLElement;
    q.bins.forEach((bin, i) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'sort-bin';
      btn.innerHTML = `<span style="font-size:26px;">${bin.icon}</span><span>${bin.label}</span>`;
      btn.addEventListener('click', () => {
        if (destroyed || locked) return;
        if (i === q.answerIdx) {
          locked = true;
          award();
          audio.playCorrect();
          spawnTapSparkle(btn, 'ぴったり！✨', 'ok');
          spawnRoundBurst(container, guide.emoji);
          fbEl.textContent = q.explain;
          fbEl.style.color = '#2a8551';
          setCheerChip(container.querySelector('#kp-cheer'), buddy, 'スッキリ分けられたね！✨');
          next(1000);
        } else {
          wrong(btn, fbEl, 'おしい！アイテムの色・かたち・大きさをもういちど見てみよう♪');
        }
      });
      binsEl.appendChild(btn);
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
