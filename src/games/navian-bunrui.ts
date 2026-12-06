import { audio } from '../audio';
import { createRandomTraits } from '../data/monsters';
import { NavianTraits } from '../types';
import { MiniGameCallbacks, MiniGameInstance, spawnRoundBurst, spawnTapSparkle } from './minigame-runner';
import { renderNavianSvg } from './navian-svg';

interface SortPod {
  id: string;
  label: string;
  sub: string;
  color: string;
  matches: (t: NavianTraits) => boolean;
}

interface LabRuleSet {
  title: string;
  pods: SortPod[];
  explainMismatch: (t: NavianTraits, chosenPod: SortPod) => string;
  makeBalanced: () => NavianTraits;
}

function buildRuleSetForLevel(level: number): LabRuleSet {
  if (level <= 1) {
    return {
      title: '「あか」のナビアンと「それいがい」に分けよう！',
      pods: [
        { id: 'red', label: '🔴 あかいナビアン', sub: 'からだが赤', color: '#eb5959', matches: (t) => t.mainColor === 'あか' },
        { id: 'other', label: '🌈 それいがい', sub: '赤じゃない', color: '#4ba9e8', matches: (t) => t.mainColor !== 'あか' },
      ],
      explainMismatch: (t) => `この子は「${t.mainColor}」いろだよ！`,
      makeBalanced: () => createRandomTraits({ mainColor: Math.random() < 0.5 ? 'あか' : Math.random() < 0.5 ? 'あお' : 'みどり' }),
    };
  }
  if (level === 2) {
    return {
      title: '「羽がある」か「羽がない」かで分けよう！',
      pods: [
        { id: 'wing', label: '🪽 羽がある', sub: 'せなかに羽', color: '#44b574', matches: (t) => t.wings },
        { id: 'nowing', label: '🐾 羽がない', sub: '羽はなし', color: '#d98a36', matches: (t) => !t.wings },
      ],
      explainMismatch: (t) => (t.wings ? 'よく見て！この子には「羽がある」よ！' : 'よく見て！この子には「羽がない」よ！'),
      makeBalanced: () => createRandomTraits({ wings: Math.random() < 0.5 }),
    };
  }
  if (level === 3) {
    return {
      title: '「角の本数」で 3つのポッドに分けよう！',
      pods: [
        { id: 'h0', label: '0本（角なし）', sub: 'つるん', color: '#4ba9e8', matches: (t) => t.horns === 0 },
        { id: 'h1', label: '1本（いっぽん角）', sub: 'まんなか1本', color: '#f0a630', matches: (t) => t.horns === 1 },
        { id: 'h2', label: '2本（にほん角）', sub: '左右に2本', color: '#e05872', matches: (t) => t.horns === 2 },
      ],
      explainMismatch: (t) => `あたまの上を数えてみよう！角は「${t.horns}本」だよ！`,
      makeBalanced: () => createRandomTraits({ horns: ([0, 1, 2] as const)[Math.floor(Math.random() * 3)], hornColor: 'あか' }),
    };
  }
  if (level === 4) {
    return {
      title: '【2つの条件】「青くて 羽がある」ナビアンを集めよう！',
      pods: [
        { id: 'both', label: '💙🪽 青くて 羽あり', sub: 'どっちもOK', color: '#3f96cc', matches: (t) => t.mainColor === 'あお' && t.wings },
        { id: 'not', label: '📦 それいがい', sub: 'ちがう子', color: '#9c7c5c', matches: (t) => !(t.mainColor === 'あお' && t.wings) },
      ],
      explainMismatch: (t) => {
        if (t.mainColor !== 'あお' && t.wings) return `羽はあるけど「${t.mainColor}」いろだよ！青じゃないね！`;
        if (t.mainColor === 'あお' && !t.wings) return `青いけど「羽がない」よ！`;
        if (t.mainColor === 'あお' && t.wings) return `青くて羽もあるよ！左のポッドに入れよう！`;
        return `色も羽もちがうよ！`;
      },
      makeBalanced: () => {
        const r = Math.random();
        if (r < 0.45) return createRandomTraits({ mainColor: 'あお', wings: true });
        if (r < 0.7) return createRandomTraits({ mainColor: 'あお', wings: false });
        return createRandomTraits({ mainColor: Math.random() < 0.5 ? 'みどり' : 'あか', wings: true });
      },
    };
  }
  // Lv.5: 2 combined traits with horns + striped tail
  return {
    title: '【博士チャレンジ】「角が2本 で しま模様しっぽ」を見つけよう！',
    pods: [
      { id: 'both', label: '✨ 角2本＆しましっぽ', sub: '2つともあてはまる', color: '#8c6be6', matches: (t) => t.horns === 2 && t.tail === 'しま模様' },
      { id: 'not', label: '📦 それいがい', sub: 'どれかがちがう', color: '#9c7c5c', matches: (t) => !(t.horns === 2 && t.tail === 'しま模様') },
    ],
    explainMismatch: (t) => {
      if (t.horns !== 2 && t.tail === 'しま模様') return `しましっぽだけど、角が「${t.horns}本」だよ！`;
      if (t.horns === 2 && t.tail !== 'しま模様') return `角は2本だけど、しっぽが「${t.tail}」だよ！`;
      if (t.horns === 2 && t.tail === 'しま模様') return `角が2本でしましっぽもあるよ！左のポッドだよ！`;
      return `角は${t.horns}本、しっぽは「${t.tail}」だよ！`;
    },
    makeBalanced: () => {
      const r = Math.random();
      if (r < 0.45) return createRandomTraits({ horns: 2, hornColor: 'あか', tail: 'しま模様' });
      if (r < 0.72) return createRandomTraits({ horns: 2, hornColor: 'あか', tail: 'まるい' });
      return createRandomTraits({ horns: 1, hornColor: 'あか', tail: 'しま模様' });
    },
  };
}

export function startNavianBunrui(
  container: HTMLElement,
  level: number,
  practice: boolean,
  cb: MiniGameCallbacks
): MiniGameInstance {
  let destroyed = false;
  const timers: number[] = [];

  const effLevel = practice ? 1 : Math.min(5, Math.max(1, level));
  const totalCount = practice ? 5 : 7 + effLevel;
  const ruleSet = buildRuleSetForLevel(effLevel);

  let idx = 0;
  let score = 0;
  let locked = false;
  const maxScore = totalCount * 15;

  const schedule = (fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      if (!destroyed) fn();
    }, ms);
    timers.push(id);
  };

  function showNext() {
    cb.onStatus(`のこり ${totalCount - idx} ひき（${idx + 1} / ${totalCount}）`);
    const current = ruleSet.makeBalanced();
    locked = false;

    container.innerHTML = `
      <div class="mg-prompt-banner">🔬 ${ruleSet.title}</div>
      <div class="br-stage-card" id="br-nav-card">
        ${renderNavianSvg(current, { size: 126, anim: 'idle' })}
      </div>
      <div class="br-pods-row" style="grid-template-columns: repeat(${ruleSet.pods.length}, 1fr);" id="br-pods"></div>
      <div class="mg-feedback" id="br-fb">ナビアンの特徴をよく見て、ぴったりなポッドをタップしよう！</div>
    `;

    const podsEl = container.querySelector('#br-pods') as HTMLElement;
    const fbEl = container.querySelector('#br-fb') as HTMLElement;

    ruleSet.pods.forEach((pod) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'br-pod-btn';
      btn.style.borderColor = pod.color;
      btn.innerHTML = `
        <div class="br-pod-title" style="color:${pod.color};">${pod.label}</div>
        <div class="br-pod-sub">${pod.sub}</div>
      `;
      btn.addEventListener('click', () => {
        if (destroyed || locked) return;
        if (pod.matches(current)) {
          locked = true;
          score += 15;
          btn.classList.add('found');
          audio.playCorrect();
          audio.playNavianCry(current.soundType);
          spawnTapSparkle(btn, '✨ せいかい！', 'ok');
          fbEl.textContent = `ぴったり！「${pod.label}」に分類できたよ！✨`;
          fbEl.style.color = '#2a8551';
          idx++;
          if (idx >= totalCount) {
            spawnRoundBurst(container, '🔬');
            schedule(() => cb.onComplete(score, maxScore), 760);
          } else {
            schedule(showNext, 620);
          }
        } else {
          score = Math.max(0, score - 2);
          audio.playWrong();
          btn.classList.remove('wrong');
          void btn.offsetWidth;
          btn.classList.add('wrong');
          const reason = ruleSet.explainMismatch(current, pod);
          spawnTapSparkle(btn, 'ヒント！', 'miss');
          fbEl.textContent = `💡 ${reason}`;
          fbEl.style.color = '#c24545';
        }
      });
      podsEl.appendChild(btn);
    });
  }

  showNext();

  return {
    destroy() {
      destroyed = true;
      timers.forEach((id) => clearTimeout(id));
    },
  };
}
