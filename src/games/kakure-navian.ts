import { audio } from '../audio';
import { NAVIANS } from '../data/monsters';
import { NavianDef } from '../types';
import { getNaviansForMiniGame, MiniGameCallbacks, MiniGameInstance, renderNavianCheerChip, setCheerChip, spawnRoundBurst, spawnTapSparkle } from './minigame-runner';
import { renderNavianSvg } from './navian-svg';

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

type PeekMode = 'half' | 'ears' | 'tail' | 'eyes' | 'wings' | 'horns';

function pickPeekModeFor(n: NavianDef, allowed: PeekMode[]): { mode: PeekMode; clueText: string } {
  const candidates: Array<{ mode: PeekMode; clueText: string }> = [];
  if (allowed.includes('tail') && n.traits.tail !== 'なし') {
    candidates.push({ mode: 'tail', clueText: `「${n.traits.tail}のしっぽ」` });
  }
  if (allowed.includes('ears') && n.traits.ears !== 'なし') {
    candidates.push({ mode: 'ears', clueText: `「${n.traits.ears}耳」` });
  }
  if (allowed.includes('horns') && n.traits.horns > 0) {
    candidates.push({ mode: 'horns', clueText: `「角${n.traits.horns}本」` });
  }
  if (allowed.includes('wings') && n.traits.wings) {
    candidates.push({ mode: 'wings', clueText: '「羽」' });
  }
  if (allowed.includes('eyes')) {
    candidates.push({ mode: 'eyes', clueText: `「${n.traits.mainColor}いろの顔」` });
  }
  if (allowed.includes('half') || candidates.length === 0) {
    candidates.push({ mode: 'half', clueText: `「${n.traits.mainColor}いろの頭や耳」` });
  }
  return candidates[Math.floor(Math.random() * candidates.length)];
}

export function startKakureNavian(
  container: HTMLElement,
  level: number,
  practice: boolean,
  cb: MiniGameCallbacks
): MiniGameInstance {
  let destroyed = false;
  const timers: number[] = [];

  const configs = [
    { choices: 3, modes: ['half'] as PeekMode[], overlap: false, rounds: 4 },
    { choices: 4, modes: ['half', 'ears', 'horns'] as PeekMode[], overlap: false, rounds: 4 },
    { choices: 4, modes: ['tail', 'ears', 'wings', 'eyes'] as PeekMode[], overlap: false, rounds: 5 },
    { choices: 4, modes: ['tail', 'ears', 'wings', 'horns'] as PeekMode[], overlap: true, rounds: 4 },
    { choices: 6, modes: ['tail', 'ears', 'wings', 'eyes', 'horns'] as PeekMode[], overlap: true, rounds: 5 },
  ];
  const cfg = practice
    ? { choices: 3, modes: ['half'] as PeekMode[], overlap: false, rounds: 3 }
    : configs[Math.min(4, Math.max(0, level - 1))];

  let round = 0;
  let score = 0;
  let mistakes = 0;
  const maxScore = cfg.rounds * 25;

  // 案内役は みつける森のカタログ個体（名前付きチップ）。隠れる子は peekPart が要るので SVG のまま。
  const forestNavians = getNaviansForMiniGame('mitsukeru');
  const guide = forestNavians[2] ?? forestNavians[0];
  const buddy = forestNavians[5] ?? forestNavians[1] ?? guide;

  const schedule = (fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      if (!destroyed) fn();
    }, ms);
    timers.push(id);
  };

  function startRound() {
    cb.onStatus(`だい ${round + 1} もん / ${cfg.rounds}`);
    const pool = shuffle(NAVIANS);

    // Overlap mode (Lv.4-5): 2 Navians are hiding together behind a bush/tree — tap BOTH!
    if (cfg.overlap) {
      const targetA = pool[0];
      const targetB = pool.find((n) => n.traits.mainColor !== targetA.traits.mainColor) ?? pool[1];
      const targetIds = new Set([targetA.id, targetB.id]);
      const others = pool.filter((n) => !targetIds.has(n.id)).slice(0, cfg.choices - 2);
      const options = shuffle([targetA, targetB, ...others]);

      let foundCount = 0;
      let locked = false;

      container.innerHTML = `
        <div class="mg-prompt-banner">
          🌿 しげみの中に <strong>2ひきのナビアン</strong> がかさなってかくれているよ！だれとだれかな？
        </div>
        ${renderNavianCheerChip(guide, 'かさなって見えるのは だれとだれかな？', 'kk-cheer')}
        <div class="kk-hideout kk-overlap-box">
          <div class="kk-overlap-layer kk-overlap-left">
            ${renderNavianSvg(targetA.traits, { size: 128, peekPart: 'half', anim: 'hide' })}
          </div>
          <div class="kk-overlap-layer kk-overlap-right">
            ${renderNavianSvg(targetB.traits, { size: 128, peekPart: 'half', anim: 'hide' })}
          </div>
        </div>
        <div class="kk-choices" style="grid-template-columns: repeat(${cfg.choices <= 4 ? 2 : 3}, 1fr);"></div>
        <div class="mg-feedback" id="kk-fb">かさなって見えている 2ひき をえらんでタップしてね！</div>
      `;

      const choicesEl = container.querySelector('.kk-choices') as HTMLElement;
      const fbEl = container.querySelector('#kk-fb') as HTMLElement;
      const cheerEl = container.querySelector('#kk-cheer') as HTMLElement;

      options.forEach((nav) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'kk-choice-btn';
        btn.innerHTML = `
          ${renderNavianSvg(nav.traits, { size: 68, anim: 'idle' })}
          <div class="kk-choice-name">${nav.emoji} ${nav.name}「ぼくかな？」</div>
        `;
        btn.addEventListener('click', () => {
          if (destroyed || locked || btn.classList.contains('found')) return;
          if (targetIds.has(nav.id)) {
            btn.classList.add('found');
            foundCount++;
            audio.playCorrect();
            audio.playNavianCry(nav.traits.soundType);
            spawnTapSparkle(btn, `✨ ${nav.name}！`, 'ok');
            if (foundCount >= 2) {
              locked = true;
              score += Math.max(12, 25 - mistakes * 3);
              mistakes = 0;
              spawnRoundBurst(container, '🌿');
              setCheerChip(cheerEl, buddy, '2ひきとも みーつけた！すごい！✨');
              fbEl.textContent = `だいせいかい！${targetA.name} と ${targetB.name} だったね！✨`;
              fbEl.style.color = '#2a8551';
              round++;
              schedule(() => (round >= cfg.rounds ? cb.onComplete(score, maxScore) : startRound()), 950);
            } else {
              setCheerChip(cheerEl, nav, 'みつけてくれて ありがとう！もう1ひきは だれかな？');
              fbEl.textContent = `${nav.name} みつけた！もう1ひきは だれかな？`;
              fbEl.style.color = '#2a8551';
            }
          } else {
            mistakes++;
            audio.playWrong();
            btn.classList.remove('wrong');
            void btn.offsetWidth;
            btn.classList.add('wrong');
            spawnTapSparkle(btn, 'おしい♪', 'miss');
            setCheerChip(cheerEl, guide, `「${targetA.traits.mainColor}」と「${targetB.traits.mainColor}」の子は どれかな？`);
            fbEl.textContent = `おしい！色を手がかりに もういちど見てみよう♪`;
            fbEl.style.color = '#c24545';
          }
        });
        choicesEl.appendChild(btn);
      });
      return;
    }

    // Partial-cue hiding mode (Lv.1-3)
    const target = pool[0];
    const peek = pickPeekModeFor(target, cfg.modes);
    // Ensure decoys are distinguishable on the shown cue
    const decoys = pool
      .slice(1)
      .filter((d) => {
        if (peek.mode === 'tail') return d.traits.tail !== target.traits.tail || d.traits.mainColor !== target.traits.mainColor;
        if (peek.mode === 'ears') return d.traits.ears !== target.traits.ears || d.traits.mainColor !== target.traits.mainColor;
        if (peek.mode === 'horns') return d.traits.horns !== target.traits.horns || d.traits.mainColor !== target.traits.mainColor;
        if (peek.mode === 'wings') return d.traits.wings !== target.traits.wings || d.traits.mainColor !== target.traits.mainColor;
        return d.traits.mainColor !== target.traits.mainColor;
      })
      .slice(0, cfg.choices - 1);

    const options = shuffle([target, ...decoys]);
    let locked = false;

    const peekLabelMap: Record<PeekMode, string> = {
      half: 'しげみから ちょっと見えているよ！',
      ears: '耳だけが ピョコンと出ているよ！',
      tail: 'しっぽだけが チラッと見えているよ！',
      eyes: '葉っぱのすきまから 目が見えているよ！',
      wings: '木のうしろから 羽が出ているよ！',
      horns: 'しげみのうえに 角が見えているよ！',
    };

    container.innerHTML = `
      <div class="mg-prompt-banner">
        🌿 かくれんぼしているナビアンは だれかな？<span style="font-size:13px;color:#2a7549;margin-left:6px;">（${peekLabelMap[peek.mode]}）</span>
      </div>
      ${renderNavianCheerChip(guide, '見えているのは どのパーツかな？', 'kk-cheer')}
      <div class="kk-hideout" id="kk-stage-box">
        ${renderNavianSvg(target.traits, { size: 150, peekPart: peek.mode, anim: 'hide' })}
      </div>
      <div class="kk-choices" style="grid-template-columns: repeat(${cfg.choices <= 4 ? 2 : 3}, 1fr);"></div>
      <div class="mg-feedback" id="kk-fb">見えているところを手がかりに えらんでみよう♪</div>
    `;

    const stageBox = container.querySelector('#kk-stage-box') as HTMLElement;
    const choicesEl = container.querySelector('.kk-choices') as HTMLElement;
    const fbEl = container.querySelector('#kk-fb') as HTMLElement;
    const cheerEl = container.querySelector('#kk-cheer') as HTMLElement;

    options.forEach((nav) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'kk-choice-btn';
      btn.innerHTML = `
        ${renderNavianSvg(nav.traits, { size: 74, anim: 'idle' })}
        <div class="kk-choice-name">${nav.emoji} ${nav.name}「ぼくかな？」</div>
      `;
      btn.addEventListener('click', () => {
        if (destroyed || locked) return;
        if (nav.id === target.id) {
          locked = true;
          btn.classList.add('found');
          score += Math.max(12, 25 - mistakes * 4);
          mistakes = 0;
          audio.playCorrect();
          audio.playNavianCry(target.traits.soundType);
          // Reveal the full hiding Navian popping out!
          stageBox.innerHTML = renderNavianSvg(target.traits, { size: 150, peekPart: 'full', anim: 'bounce', expression: 'wink' });
          spawnTapSparkle(btn, `✨ ${target.name}！`, 'ok');
          spawnRoundBurst(container, '🌿');
          setCheerChip(cheerEl, target, 'みーつけた！よく見ていたね！✨');
          fbEl.textContent = `みーつけた！${target.name} がとびだしてきたよ！✨`;
          fbEl.style.color = '#2a8551';
          round++;
          schedule(() => (round >= cfg.rounds ? cb.onComplete(score, maxScore) : startRound()), 1050);
        } else {
          mistakes++;
          audio.playWrong();
          btn.classList.remove('wrong');
          void btn.offsetWidth;
          btn.classList.add('wrong');
          spawnTapSparkle(btn, 'おしい♪', 'miss');
          setCheerChip(cheerEl, guide, `しげみから ${peek.clueText} が見えているよ。どれかな？`);
          fbEl.textContent = `おしい！${peek.clueText}の子を さがしてみよう♪`;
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
