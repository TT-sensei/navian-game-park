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
import {
  getNaviansForMiniGame,
  MiniGameCallbacks,
  MiniGameInstance,
  renderNavianCheerChip,
  setCheerChip,
  spawnRoundBurst,
  spawnTapSparkle,
} from './minigame-runner';
import { renderNavianSvg } from './navian-svg';

// ① ナビアン・ハンター (v2): 土台 navian-hunter (特徴ルール盤面)
//   + hide-and-seek 吸収: しげみ隠れ (bushCover)・左右反転・モード提示を「かくれモード」に
//   + treasure-hunter 吸収: 覆いマスをめくる探索・ターゲット2種類を「おたからモード」に
// トラック2: 盤面は traits の SVG が主役。お題提示・応援にはカタログ個体 (名前付き) を出す。
// スコアは §0.6 通り rounds × 25 統一。時間ボーナス・強い時間圧は入れない (楽しさ優先)。

type HunterMode = 'normal' | 'kakure' | 'otakara';

interface HunterConfig {
  cols: number;
  total: number;
  targets: number;
  ruleCount: number;
  lookalike: boolean;
  tilt: boolean;
  rounds: number;
  /** ラウンドごとに切り替わるモード列 (round % modes.length で選ぶ) */
  modes: HunterMode[];
}

interface TraitRule {
  /** 特徴の軸 (色/角/羽/耳/しっぽ/形)。おたからの2種類ターゲットで別の軸同士を組むために使う */
  dim: string;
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
    dim: 'color',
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
    dim: 'horns',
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
    dim: 'wings',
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
    dim: 'ears',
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
    dim: 'tail',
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
    dim: 'shape',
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

/** 軸 (dim) がすべて異なる単一ルールを count 個選ぶ (複合条件・2種類ターゲット共用) */
function pickDistinctRules(count: number): TraitRule[] {
  const pool: TraitRule[] = shuffle([
    makeColorRule(pick(NAVIAN_COLORS)),
    makeRedHornsRule(2),
    makeRedHornsRule(1),
    makeWingsRule(true),
    makeWingsRule(false),
    makeEarsRule('大きい'),
    makeEarsRule(pick(NAVIAN_EARS)),
    makeTailRule('しま模様'),
    makeTailRule('長い'),
    makeShapeRule(pick(NAVIAN_SHAPES)),
  ]);
  const chosen: TraitRule[] = [];
  const usedDims = new Set<string>();
  for (const r of pool) {
    if (chosen.length >= count) break;
    if (usedDims.has(r.dim)) continue;
    usedDims.add(r.dim);
    chosen.push(r);
  }
  return chosen;
}

export function startNavianHunter(
  container: HTMLElement,
  level: number,
  practice: boolean,
  cb: MiniGameCallbacks
): MiniGameInstance {
  let destroyed = false;
  const timers: number[] = [];

  const configs: HunterConfig[] = [
    // Lv.1: 6体・1特徴・1ひき (現行通り)
    { cols: 3, total: 6, targets: 1, ruleCount: 1, lookalike: false, tilt: false, rounds: 3, modes: ['normal'] },
    // Lv.2: 9体・2ひき (現行通り)
    { cols: 3, total: 9, targets: 2, ruleCount: 1, lookalike: false, tilt: false, rounds: 3, modes: ['normal'] },
    // Lv.3: 12体・そっくり登場 ＋ かくれモード (しげみ隠れ・反転) が交互に混ざる
    { cols: 4, total: 12, targets: 2, ruleCount: 1, lookalike: true, tilt: false, rounds: 4, modes: ['normal', 'kakure'] },
    // Lv.4: 2特徴の複合条件 (例: 青くて羽あり)・12体。かくれも時々
    { cols: 4, total: 12, targets: 2, ruleCount: 2, lookalike: true, tilt: false, rounds: 4, modes: ['normal', 'normal', 'kakure'] },
    // Lv.5: 16体・傾き/反転あり ＋ おたからモード (覆いをめくる・ターゲット2種類) が交互
    { cols: 4, total: 16, targets: 3, ruleCount: 2, lookalike: true, tilt: true, rounds: 4, modes: ['normal', 'otakara'] },
  ];
  const cfg: HunterConfig = practice
    ? { cols: 3, total: 6, targets: 1, ruleCount: 1, lookalike: false, tilt: false, rounds: 2, modes: ['normal'] }
    : configs[Math.min(4, Math.max(0, level - 1))];

  // 依頼人・応援役のカタログ個体 (トラック2の「顔」)。そのランドのプールから選ぶ
  const forest = getNaviansForMiniGame('mitsukeru');
  const requester = forest[Math.max(0, level - 1) % forest.length] ?? forest[0];
  const buddy = forest[(Math.max(0, level - 1) + 3) % forest.length] ?? requester;

  let round = 0;
  let score = 0;
  const maxScore = cfg.rounds * 25;

  const schedule = (fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      if (!destroyed) fn();
    }, ms);
    timers.push(id);
  };

  interface Cell {
    traits: NavianTraits;
    /** 担当するルールの番号。-1 はおとり。通常/かくれは複合条件なので常に 0 */
    ruleIdx: number;
    rotate: number;
    flipX: boolean;
    bush: boolean;
    covered: boolean;
  }

  function startRound() {
    const mode: HunterMode = cfg.modes[round % cfg.modes.length];
    cb.onStatus(`だい ${round + 1} もん / ${cfg.rounds}`);

    // ---- ルールとターゲット割当 ----
    // normal / kakure: 複合条件 (ruleCount 個すべてに合う子が targets ひき)
    // otakara: 2種類ターゲット (別々の単一ルールを targetsPerRule ひきずつ)
    const isOtakara = mode === 'otakara';
    const rules: TraitRule[] = isOtakara ? pickDistinctRules(2) : pickDistinctRules(cfg.ruleCount);
    const targetsPerRule = isOtakara ? 2 : cfg.targets;
    const totalTargets = isOtakara ? targetsPerRule * rules.length : cfg.targets;
    const promptText = isOtakara
      ? rules.map((r) => `${r.label} 子`).join(' と ')
      : rules.map((r) => r.label).join(' で ');

    // おとりの土台 (そっくり用): 全ルールを満たす子の特徴
    const baseTemplate = createRandomTraits();
    rules.forEach((r) => r.applyTo(baseTemplate));

    const cells: Cell[] = [];
    const mkTransform = (): { rotate: number; flipX: boolean } => {
      if (cfg.tilt) {
        return { rotate: Math.round((Math.random() - 0.5) * 26), flipX: Math.random() < 0.5 };
      }
      if (mode === 'kakure') {
        // hide-and-seek 吸収: かくれモードでは左右反転の子が混ざる
        return { rotate: 0, flipX: Math.random() < 0.35 };
      }
      return { rotate: 0, flipX: false };
    };

    // ターゲット生成 (おたからはルールごと、通常/かくれは複合条件で1グループ)
    const targetGroups: number[] = isOtakara ? rules.map((_, ri) => ri) : [0];
    for (const ri of targetGroups) {
      const n = isOtakara ? targetsPerRule : cfg.targets;
      for (let i = 0; i < n; i++) {
        const t = createRandomTraits({ expression: pick(['happy', 'wink', 'surprised']) });
        if (isOtakara) {
          rules[ri].applyTo(t);
          // もう一方のルールにも合ってしまうと見分けがつかないので崩す (軸が違うので安全)
          const other = rules[1 - ri];
          if (other.check(t)) other.breakOn(t);
        } else {
          rules.forEach((r) => r.applyTo(t));
        }
        cells.push({
          traits: t,
          ruleIdx: isOtakara ? ri : 0,
          ...mkTransform(),
          bush: false,
          covered: isOtakara,
        });
      }
    }

    // おとり生成 (どのルールにも単独では合わない / 複合では全条件を満たさない)
    let guard = 0;
    while (cells.length < cfg.total && guard < 300) {
      guard++;
      const t = cfg.lookalike && !isOtakara
        ? { ...baseTemplate, expression: pick(['happy', 'wink', 'sleepy'] as const) }
        : createRandomTraits({ expression: pick(['happy', 'wink'] as const) });
      if (isOtakara) {
        // おたからのおとりは、どちらのルールにも合わない子にする
        rules.forEach((r) => {
          if (r.check(t)) r.breakOn(t);
        });
        if (rules.some((r) => r.check(t))) continue;
      } else {
        pick(rules).breakOn(t);
        if (rules.every((r) => r.check(t))) continue;
      }
      cells.push({ traits: t, ruleIdx: -1, ...mkTransform(), bush: false, covered: isOtakara });
    }

    // かくれモード: しげみで一部を隠す (ターゲットにも必ず1ひき以上かける)
    if (mode === 'kakure') {
      cells.forEach((c) => {
        c.bush = Math.random() < 0.55;
      });
      const targetCells = cells.filter((c) => c.ruleIdx >= 0);
      if (targetCells.length > 0 && !targetCells.some((c) => c.bush)) {
        targetCells[0].bush = true;
      }
    }

    const board = shuffle(cells);
    const svgSize = cfg.total >= 16 ? 68 : cfg.total >= 12 ? 76 : 88;
    const foundByRule = rules.map(() => 0);
    let foundTotal = 0;
    let mistakes = 0; // 通常/かくれ: まちがいタップ。おたから: おとりをめくった回数 (ゆるい減点のみ)
    let locked = false;

    const modeTag =
      mode === 'kakure'
        ? '<span class="nv-hunter-tag">🌿 かくれモード</span>'
        : mode === 'otakara'
          ? '<span class="nv-hunter-tag">🎁 おたからモード</span>'
          : '<span class="nv-hunter-tag">🔎 おだい</span>';
    const promptLine = isOtakara
      ? `<strong>${promptText}</strong> を <strong>${targetsPerRule}ひきずつ</strong> めくってさがそう！`
      : `<strong>${promptText}</strong> ナビアンを <strong>${cfg.targets}ひき</strong> さがそう！`;
    const firstLine =
      mode === 'kakure'
        ? 'かくれモードだよ！しげみに隠れた子も よく見てさがしてね🌿'
        : mode === 'otakara'
          ? 'おたからモード！マスをめくって 2種類の子をさがそう🎁'
          : 'おだいの子をさがしてほしいな！角・耳・羽・しっぽ・色をよく見てね♪';

    container.innerHTML = `
      <div class="mg-prompt-banner nv-hunter-banner">
        ${modeTag}
        <span class="nv-hunter-prompt">${promptLine}</span>
      </div>
      ${renderNavianCheerChip(requester, firstLine, 'nh-cheer')}
      <div class="nv-hunter-board" style="grid-template-columns: repeat(${cfg.cols}, 1fr);"></div>
      <div class="mg-feedback" id="nh-fb">${
        mode === 'otakara'
          ? '🎁 マスをタップして めくってみよう！だれが隠れてるかな？'
          : mode === 'kakure'
            ? '🌿 しげみの向こうも よくかんさつしてタップしてね！'
            : '角・耳・羽・しっぽ・色をよくかんさつしてタップしてね！'
      }</div>
    `;

    const boardEl = container.querySelector('.nv-hunter-board') as HTMLElement;
    const fbEl = container.querySelector('#nh-fb') as HTMLElement;
    const cheerEl = container.querySelector('#nh-cheer') as HTMLElement;

    const say = (good: boolean, text: string) => {
      fbEl.textContent = text;
      fbEl.style.color = good ? '#2a8551' : '#c24545';
    };

    const finishRound = () => {
      locked = true;
      score += Math.max(12, 25 - mistakes * (isOtakara ? 2 : 3));
      mistakes = 0;
      spawnRoundBurst(container, mode === 'otakara' ? '🎁' : '🌟');
      say(true, `やったー！${promptText}ナビアンを ぜんぶ見つけたよ！✨`);
      setCheerChip(cheerEl, buddy, 'やったー！ぜんぶ見つけたね！すごい観察力だよ！🎉');
      round++;
      if (round >= cfg.rounds) {
        schedule(() => cb.onComplete(score, maxScore), 780);
      } else {
        schedule(() => startRound(), 1000);
      }
    };

    const onFound = (btn: HTMLButtonElement, cell: Cell) => {
      btn.classList.add('found');
      foundByRule[cell.ruleIdx]++;
      foundTotal++;
      audio.playCorrect();
      audio.playNavianCry(cell.traits.soundType);
      spawnTapSparkle(btn, '✨ みつけた！', 'ok');
      if (foundTotal >= totalTargets) {
        finishRound();
      } else if (isOtakara) {
        const rest = rules
          .map((r, i) => `${r.label} あと ${targetsPerRule - foundByRule[i]}ひき`)
          .filter((_, i) => foundByRule[i] < targetsPerRule)
          .join('、');
        say(true, `ナイス！${rest} をさがそう！`);
        setCheerChip(cheerEl, buddy, `みつけた！${rest}、がんばろう！✨`);
      } else {
        say(true, `ナイス観察！あと ${totalTargets - foundTotal} ひき さがそう！`);
        setCheerChip(cheerEl, buddy, 'ナイス観察！その調子！✨');
      }
    };

    board.forEach((cell) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'nv-card-btn';

      const renderFace = () => {
        btn.innerHTML = `
          ${renderNavianSvg(cell.traits, {
            size: svgSize,
            rotateDeg: cell.rotate,
            flipX: cell.flipX,
            anim: 'idle',
          })}
          ${cell.bush ? '<span class="hs-bush" aria-hidden="true">🌿</span>' : ''}
        `;
      };

      if (cell.covered) {
        // おたから: 覆いマス (treasure-hunter 吸収)。タップでめくる
        btn.innerHTML = '<span style="font-size:40px;line-height:1;" aria-hidden="true">🎁</span>';
        btn.setAttribute('aria-label', 'かくれたマス');
      } else {
        renderFace();
      }

      btn.addEventListener('click', () => {
        if (destroyed || locked || btn.classList.contains('found')) return;

        if (cell.covered) {
          // めくる (1回だけ)。おとりでも罰にはせず、観察の記録として残す
          cell.covered = false;
          renderFace();
          audio.playPop();
          if (cell.ruleIdx >= 0) {
            onFound(btn, cell);
          } else {
            mistakes++;
            spawnTapSparkle(btn, 'だれかな？', 'note');
            const hintRule = rules.find((r) => !r.check(cell.traits)) ?? rules[0];
            say(false, `💡 その子はちがったよ。${hintRule.mismatchHint(cell.traits)}`);
            setCheerChip(cheerEl, requester, 'おぼえておこう！その場所には ちがう子がいたね♪');
          }
          return;
        }

        if (cell.ruleIdx >= 0) {
          onFound(btn, cell);
        } else {
          mistakes++;
          audio.playWrong();
          btn.classList.remove('wrong');
          void btn.offsetWidth;
          btn.classList.add('wrong');
          const failedRule = rules.find((r) => !r.check(cell.traits)) ?? rules[0];
          spawnTapSparkle(btn, 'ヒント！', 'miss');
          say(false, `💡 ${failedRule.mismatchHint(cell.traits)}`);
          setCheerChip(cheerEl, requester, 'だいじょうぶ！特徴をもういちど見てみよう♪');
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
