import { audio } from '../audio';
import { NAVIANS } from '../data/monsters';
import { NavianDef } from '../types';
import { getNaviansForMiniGame, MiniGameCallbacks, MiniGameInstance, renderNavianCheerChip, renderShapeSvg, spawnRoundBurst, spawnTapSparkle } from './minigame-runner';

type ShapeKind = 'circle' | 'star' | 'triangle' | 'square' | 'heart' | 'diamond';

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
    const fontSize = Math.round(size * 0.72);
    return `<div style="display:flex;flex-direction:column;align-items:center;line-height:1.05;" title="${t.navian.name}"><span style="font-size:${fontSize}px;">${t.navian.emoji}</span></div>`;
  }
  return renderShapeSvg(t.shape, t.color, size);
}

export function startNextPattern(
  container: HTMLElement,
  level: number,
  practice: boolean,
  cb: MiniGameCallbacks
): MiniGameInstance {
  let destroyed = false;
  const timers: number[] = [];

  const configs = [
    { rounds: 5, mode: 'ab', choiceCount: 3, midBlank: false },
    { rounds: 5, mode: 'abc', choiceCount: 3, midBlank: false },
    { rounds: 6, mode: 'aabb', choiceCount: 4, midBlank: false },
    { rounds: 6, mode: 'dual', choiceCount: 4, midBlank: false },
    { rounds: 7, mode: 'mix', choiceCount: 4, midBlank: true },
  ];
  const cfg = practice
    ? { rounds: 3, mode: 'ab', choiceCount: 3, midBlank: false }
    : configs[Math.min(4, Math.max(0, level - 1))];

  const guide = getNaviansForMiniGame('hirameki')[1] ?? getNaviansForMiniGame('hirameki')[0];

  let round = 0;
  let score = 0;
  const maxScore = cfg.rounds * 15;

  const schedule = (fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      if (!destroyed) fn();
    }, ms);
    timers.push(id);
  };

  function generateQuestion() {
    let activeMode = cfg.mode;
    if (activeMode === 'mix') {
      const modes = ['abc', 'aabb', 'dual'];
      activeMode = modes[round % modes.length];
    }

    let seq: Token[] = [];
    let candidatePool: Token[] = [];

    if (activeMode === 'dual') {
      // Lv.4 & mix dual: shape cycles length 2, color cycles length 3
      const s = shuffle(SHAPES);
      const c = shuffle(COLORS);
      const sc = [s[0], s[1]];
      const cc = [c[0], c[1], c[2]];
      for (let i = 0; i < 6; i++) {
        seq.push({ kind: 'shape', shape: sc[i % 2], color: cc[i % 3] });
      }
      const blankIdx = cfg.midBlank && round % 2 === 1 ? 3 : seq.length - 1;
      const answer = seq[blankIdx] as Extract<Token, { kind: 'shape' }>;
      candidatePool = [
        { kind: 'shape', shape: answer.shape, color: c[1] },
        { kind: 'shape', shape: s[1], color: answer.color },
        { kind: 'shape', shape: s[2], color: c[0] },
        { kind: 'shape', shape: s[3], color: c[3] },
        { kind: 'shape', shape: sc[0], color: cc[2] },
        { kind: 'shape', shape: sc[1], color: cc[0] },
      ];
      return buildChoicesResult(seq, blankIdx, answer, candidatePool);
    }

    // Navian lineup patterns for AB, ABC, AABB!
    const navPool = shuffle(NAVIANS);
    const A: Token = { kind: 'navian', navian: navPool[0] };
    const B: Token = { kind: 'navian', navian: navPool[1] };
    const C: Token = { kind: 'navian', navian: navPool[2] };
    const D: Token = { kind: 'navian', navian: navPool[3] };
    const E: Token = { kind: 'navian', navian: navPool[4] };

    if (activeMode === 'ab') {
      seq = [A, B, A, B, A, B];
    } else if (activeMode === 'abc') {
      seq = [A, B, C, A, B, C];
    } else {
      seq = round % 2 === 0 ? [A, A, B, B, A, A] : [A, A, B, A, A, B];
    }

    const blankIdx = cfg.midBlank && round % 2 === 1 ? 3 : seq.length - 1;
    const answer = seq[blankIdx];
    candidatePool = [A, B, C, D, E];
    return buildChoicesResult(seq, blankIdx, answer, candidatePool);
  }

  function buildChoicesResult(seq: Token[], blankIdx: number, answer: Token, candidates: Token[]) {
    const choices: Token[] = [answer];
    const used = new Set<string>([tokenKey(answer)]);
    for (const cand of shuffle(candidates)) {
      if (choices.length >= cfg.choiceCount) break;
      const k = tokenKey(cand);
      if (!used.has(k)) {
        used.add(k);
        choices.push(cand);
      }
    }
    return { seq, blankIdx, answer, choices: shuffle(choices) };
  }

  function startRound() {
    cb.onStatus(`だい ${round + 1} もん / ${cfg.rounds}`);
    const q = generateQuestion();
    let locked = false;
    let wrongOnce = false;

    const seqHtml = q.seq
      .map((tok, i) =>
        i === q.blankIdx
          ? `<div class="pat-slot pat-blank" id="pat-blank">？</div>`
          : `<div class="pat-slot">${renderTokenHtml(tok, 44)}</div>`
      )
      .join('');

    const hasNavians = q.seq.some((t) => t.kind === 'navian');
    container.innerHTML = `
      <div class="mg-prompt-banner">ならびのきまりを見つけて、「？」に入る${hasNavians ? 'ナビアン' : 'マーク'}をえらぼう！</div>
      ${renderNavianCheerChip(guide, hasNavians ? 'どのナビアンが次に並ぶか当ててみて！' : '色とかたちのきまりを見つけてね！', 'pat-navian')}
      <div class="pat-row">${seqHtml}</div>
      <div class="pat-choices" id="pat-choices"></div>
      <div class="mg-feedback" id="pat-fb">どれがぴったりかな？</div>
    `;

    const blankEl = container.querySelector('#pat-blank') as HTMLElement;
    const choicesEl = container.querySelector('#pat-choices') as HTMLElement;
    const fbEl = container.querySelector('#pat-fb') as HTMLElement;

    q.choices.forEach((choice) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'pat-choice-btn';
      btn.innerHTML = renderTokenHtml(choice, 54);

      btn.addEventListener('click', () => {
        if (destroyed || locked) return;
        if (tokenKey(choice) === tokenKey(q.answer)) {
          locked = true;
          score += wrongOnce ? 10 : 15;
          audio.playCorrect();
          blankEl.classList.remove('pat-blank');
          blankEl.classList.add('pat-solved');
          blankEl.innerHTML = renderTokenHtml(q.answer, 44);
          spawnTapSparkle(btn, 'ひらめき！✨', 'ok');
          spawnRoundBurst(container, guide.emoji);
          fbEl.textContent =
            q.answer.kind === 'navian'
              ? `${q.answer.navian.emoji} ${q.answer.navian.name}がぴったり！大せいかい！✨`
              : 'ひらめいたね！大せいかい！✨';
          fbEl.style.color = '#2a8551';
          round++;
          if (round >= cfg.rounds) {
            schedule(() => cb.onComplete(score, maxScore), 760);
          } else {
            schedule(() => startRound(), 920);
          }
        } else {
          wrongOnce = true;
          audio.playWrong();
          spawnTapSparkle(btn, 'おしい♪', 'miss');
          btn.classList.remove('wrong');
          void btn.offsetWidth;
          btn.classList.add('wrong');
          fbEl.textContent = 'おしい！まえの並びをもういちど見てみよう♪';
          fbEl.style.color = '#c24545';
        }
      });

      choicesEl.appendChild(btn);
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
