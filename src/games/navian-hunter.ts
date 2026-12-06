import { audio } from '../audio';
import {
  createRandomTraits,
  NAVIAN_COLORS,
  NAVIAN_EARS,
  NAVIAN_HORNS,
  NAVIAN_SHAPES,
  NAVIAN_TAILS,
} from '../data/monsters';
import { NavianColor, NavianEars, NavianHorns, NavianTail, NavianTraits } from '../types';
import { MiniGameCallbacks, MiniGameInstance, spawnRoundBurst, spawnTapSparkle } from './minigame-runner';
import { renderNavianSvg } from './navian-svg';

interface TraitRule {
  label: string;
  check: (t: NavianTraits) => boolean;
  mismatchHint: (t: NavianTraits) => string;
  applyTo: (t: NavianTraits) => void;
  breakOn: (t: NavianTraits) => void;
}

function pick<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function makeColorRule(c: NavianColor): TraitRule {
  return {
    label: `「${c}」いろ`,
    check: (t) => t.mainColor === c,
    mismatchHint: (t) => `この子は「${t.mainColor}」いろだよ。「${c}」いろをさがそう！`,
    applyTo: (t) => {
      t.mainColor = c;
    },
    breakOn: (t) => {
      const others = NAVIAN_COLORS.filter((x) => x !== c);
      t.mainColor = pick(others);
    },
  };
}

function makeRedHornsRule(n: 1 | 2): TraitRule {
  return {
    label: `あかい角が${n}本`,
    check: (t) => t.horns === n && t.hornColor === 'あか',
    mismatchHint: (t) => {
      if (t.horns !== n) return `この子は角が${t.horns}本だよ。角が${n}本の子をさがそう！`;
      return `角は${n}本だけど「${t.hornColor}」いろだよ。あかい角の子をさがそう！`;
    },
    applyTo: (t) => {
      t.horns = n;
      t.hornColor = 'あか';
    },
    breakOn: (t) => {
      if (Math.random() < 0.65) {
        const others: NavianHorns[] = NAVIAN_HORNS.filter((h) => h !== n);
        t.horns = pick(others);
      } else {
        t.horns = n;
        t.hornColor = Math.random() < 0.5 ? 'きいろ' : 'しろ';
      }
    },
  };
}

function makeWingsRule(hasWings: boolean): TraitRule {
  return {
    label: hasWings ? '羽がある' : '羽がない',
    check: (t) => t.wings === hasWings,
    mismatchHint: (t) => (t.wings ? 'この子には羽があるよ！羽がない子をさがそう！' : 'この子には羽がないよ！羽がある子をさがそう！'),
    applyTo: (t) => {
      t.wings = hasWings;
    },
    breakOn: (t) => {
      t.wings = !hasWings;
    },
  };
}

function makeEarsRule(ears: NavianEars): TraitRule {
  const lbl = ears === 'なし' ? '耳がない' : `${ears}耳がある`;
  return {
    label: lbl,
    check: (t) => t.ears === ears,
    mismatchHint: (t) => `この子の耳は「${t.ears}」だよ。${lbl}子をさがそう！`,
    applyTo: (t) => {
      t.ears = ears;
    },
    breakOn: (t) => {
      t.ears = pick(NAVIAN_EARS.filter((e) => e !== ears));
    },
  };
}

function makeTailRule(tail: NavianTail): TraitRule {
  const lbl = tail === 'なし' ? 'しっぽがない' : `${tail}のしっぽ`;
  return {
    label: lbl,
    check: (t) => t.tail === tail,
    mismatchHint: (t) => `この子のしっぽは「${t.tail}」だよ。${lbl}の子をさがそう！`,
    applyTo: (t) => {
      t.tail = tail;
    },
    breakOn: (t) => {
      t.tail = pick(NAVIAN_TAILS.filter((x) => x !== tail));
    },
  };
}

function makeShapeRule(shape: (typeof NAVIAN_SHAPES)[number]): TraitRule {
  return {
    label: `「${shape}」のからだ`,
    check: (t) => t.bodyShape === shape,
    mismatchHint: (t) => `この子は「${t.bodyShape}」の形だよ。「${shape}」をさがそう！`,
    applyTo: (t) => {
      t.bodyShape = shape;
    },
    breakOn: (t) => {
      t.bodyShape = pick(NAVIAN_SHAPES.filter((s) => s !== shape));
    },
  };
}

export function startNavianHunter(
  container: HTMLElement,
  level: number,
  practice: boolean,
  cb: MiniGameCallbacks
): MiniGameInstance {
  let destroyed = false;
  const timers: number[] = [];

  const configs = [
    { cols: 3, total: 6, targets: 1, ruleCount: 1, lookalike: false, tilt: false, rounds: 3 },
    { cols: 3, total: 9, targets: 2, ruleCount: 1, lookalike: false, tilt: false, rounds: 3 },
    { cols: 4, total: 12, targets: 2, ruleCount: 1, lookalike: true, tilt: false, rounds: 4 },
    { cols: 4, total: 12, targets: 2, ruleCount: 2, lookalike: true, tilt: false, rounds: 4 },
    { cols: 4, total: 16, targets: 3, ruleCount: 2, lookalike: true, tilt: true, rounds: 4 },
  ];
  const cfg = practice
    ? { cols: 3, total: 6, targets: 1, ruleCount: 1, lookalike: false, tilt: false, rounds: 2 }
    : configs[Math.min(4, Math.max(0, level - 1))];

  let round = 0;
  let score = 0;
  let mistakes = 0;
  const maxScore = cfg.rounds * 25;

  const schedule = (fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      if (!destroyed) fn();
    }, ms);
    timers.push(id);
  };

  function pickRulesForRound(): TraitRule[] {
    const colorR = makeColorRule(pick(NAVIAN_COLORS));
    const singlePool: TraitRule[] = [
      makeRedHornsRule(2),
      makeRedHornsRule(1),
      makeWingsRule(true),
      makeEarsRule('大きい'),
      makeTailRule('しま模様'),
      makeTailRule('長い'),
      makeShapeRule(pick(NAVIAN_SHAPES)),
    ];
    if (cfg.ruleCount === 1) {
      return [pick([colorR, ...singlePool])];
    }
    // 2 combined rules: color + another structural feature
    return [colorR, pick(singlePool)];
  }

  function startRound() {
    cb.onStatus(`だい ${round + 1} もん / ${cfg.rounds}`);
    const rules = pickRulesForRound();
    const promptText = rules.map((r) => r.label).join(' で ');

    // Build target Navians
    const baseTemplate = createRandomTraits();
    rules.forEach((r) => r.applyTo(baseTemplate));

    const cells: Array<{ traits: NavianTraits; isTarget: boolean; rotate: number; flipX: boolean }> = [];
    for (let i = 0; i < cfg.targets; i++) {
      const t = createRandomTraits({
        expression: pick(['happy', 'wink', 'surprised']),
      });
      rules.forEach((r) => r.applyTo(t));
      cells.push({
        traits: t,
        isTarget: true,
        rotate: cfg.tilt ? Math.round((Math.random() - 0.5) * 26) : 0,
        flipX: cfg.tilt && Math.random() < 0.5,
      });
    }

    // Build decoys (guaranteed NOT to satisfy all rules)
    let guard = 0;
    while (cells.length < cfg.total && guard < 200) {
      guard++;
      const t = cfg.lookalike
        ? { ...baseTemplate, expression: pick(['happy', 'wink', 'sleepy'] as const) }
        : createRandomTraits({ expression: pick(['happy', 'wink'] as const) });
      // Break at least one rule
      const ruleToBreak = pick(rules);
      ruleToBreak.breakOn(t);
      if (rules.every((r) => r.check(t))) continue;
      cells.push({
        traits: t,
        isTarget: false,
        rotate: cfg.tilt ? Math.round((Math.random() - 0.5) * 26) : 0,
        flipX: cfg.tilt && Math.random() < 0.5,
      });
    }

    const board = shuffle(cells);
    const svgSize = cfg.total >= 16 ? 68 : cfg.total >= 12 ? 76 : 88;
    let found = 0;
    let locked = false;

    container.innerHTML = `
      <div class="mg-prompt-banner nv-hunter-banner">
        <span class="nv-hunter-tag">🔎 おだい</span>
        <span class="nv-hunter-prompt"><strong>${promptText}</strong> ナビアンを <strong>${cfg.targets}ひき</strong> さがそう！</span>
      </div>
      <div class="nv-hunter-board" style="grid-template-columns: repeat(${cfg.cols}, 1fr);"></div>
      <div class="mg-feedback" id="nh-fb">角・耳・羽・しっぽ・色をよくかんさつしてタップしてね！</div>
    `;

    const boardEl = container.querySelector('.nv-hunter-board') as HTMLElement;
    const fbEl = container.querySelector('#nh-fb') as HTMLElement;

    board.forEach((cell) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'nv-card-btn';
      btn.innerHTML = renderNavianSvg(cell.traits, {
        size: svgSize,
        rotateDeg: cell.rotate,
        flipX: cell.flipX,
        anim: 'idle',
      });

      btn.addEventListener('click', () => {
        if (destroyed || locked || btn.classList.contains('found')) return;
        if (cell.isTarget) {
          btn.classList.add('found');
          found++;
          audio.playCorrect();
          audio.playNavianCry(cell.traits.soundType);
          spawnTapSparkle(btn, '✨ みつけた！', 'ok');
          if (found >= cfg.targets) {
            locked = true;
            score += Math.max(12, 25 - mistakes * 3);
            mistakes = 0;
            spawnRoundBurst(container, '🌟');
            fbEl.textContent = `やったー！${promptText}ナビアンを ぜんぶ見つけたよ！✨`;
            fbEl.style.color = '#2a8551';
            round++;
            if (round >= cfg.rounds) {
              schedule(() => cb.onComplete(score, maxScore), 780);
            } else {
              schedule(() => startRound(), 920);
            }
          } else {
            fbEl.textContent = `ナイス観察！あと ${cfg.targets - found} ひき さがそう！`;
            fbEl.style.color = '#2a8551';
          }
        } else {
          mistakes++;
          audio.playWrong();
          btn.classList.remove('wrong');
          void btn.offsetWidth;
          btn.classList.add('wrong');
          const failedRule = rules.find((r) => !r.check(cell.traits)) ?? rules[0];
          const hint = failedRule.mismatchHint(cell.traits);
          spawnTapSparkle(btn, 'ヒント！', 'miss');
          fbEl.textContent = `💡 ${hint}`;
          fbEl.style.color = '#c24545';
        }
      });

      boardEl.appendChild(btn);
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
