import { audio } from '../audio';
import { createRandomTraits, NAVIANS } from '../data/monsters';
import { NavianTraits } from '../types';
import { MiniGameCallbacks, MiniGameInstance, renderShapeSvg, spawnRoundBurst, spawnTapSparkle } from './minigame-runner';
import { renderNavianSvg } from './navian-svg';

type DoorColor = 'あか' | 'あお' | 'きいろ' | 'みどり';
type SignSymbol = 'star' | 'heart' | 'diamond' | 'leaf';

interface BranchOption {
  doorColor: DoorColor;
  symbol: SignSymbol;
  guardian: NavianTraits;
}

interface PathRule {
  id: string;
  label: string;
  icon: string;
  matches: (b: BranchOption) => boolean;
}

const DOOR_HEX: Record<DoorColor, { main: string; frame: string; label: string }> = {
  あか: { main: '#eb5959', frame: '#9e2828', label: '🔴 赤い扉' },
  あお: { main: '#4a99eb', frame: '#235c9c', label: '🔵 青い扉' },
  きいろ: { main: '#f4c23d', frame: '#b07b0c', label: '🟡 黄色い扉' },
  みどり: { main: '#44b574', frame: '#217043', label: '🟢 緑の扉' },
};

const SYMBOL_META: Record<SignSymbol, { label: string; color: string }> = {
  star: { label: '⭐ 星マーク', color: '#ffd447' },
  heart: { label: '💗 ハートマーク', color: '#ff7fa8' },
  diamond: { label: '💎 ダイヤマーク', color: '#6cc0f5' },
  leaf: { label: '🍃 葉っぱマーク', color: '#59cc87' },
};

const ALL_RULES: PathRule[] = [
  { id: 'no-red-door', label: '🔴 赤い扉は 通らない', icon: '🚫🔴', matches: (b) => b.doorColor !== 'あか' },
  { id: 'no-blue-door', label: '🔵 青い扉は 通らない', icon: '🚫🔵', matches: (b) => b.doorColor !== 'あお' },
  { id: 'pick-yellow-door', label: '🟡 黄色い扉の 道をえらぶ', icon: '🚪🟡', matches: (b) => b.doorColor === 'きいろ' },
  { id: 'pick-blue-door', label: '🔵 青い扉の 道をえらぶ', icon: '🚪🔵', matches: (b) => b.doorColor === 'あお' },
  { id: 'pick-star', label: '⭐ 星マークの 道をえらぶ', icon: '⭐', matches: (b) => b.symbol === 'star' },
  { id: 'no-heart', label: '💗 ハートマークは 通らない', icon: '🚫💗', matches: (b) => b.symbol !== 'heart' },
  { id: 'pick-wings', label: '🪽 羽のあるナビアンの 道をえらぶ', icon: '🪽', matches: (b) => b.guardian.wings },
  { id: 'no-horns', label: '🦄 角のあるナビアンの 道は通らない', icon: '🚫🦄', matches: (b) => b.guardian.horns === 0 },
  { id: 'pick-horns', label: '🦄 角があるナビアンの 道をえらぶ', icon: '🦄', matches: (b) => b.guardian.horns > 0 },
];

const DOOR_COLORS: DoorColor[] = ['あか', 'あお', 'きいろ', 'みどり'];
const SYMBOLS: SignSymbol[] = ['star', 'heart', 'diamond', 'leaf'];

function pick<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function renderDoorSvg(color: DoorColor): string {
  const c = DOOR_HEX[color];
  return `
    <svg width="56" height="62" viewBox="0 0 64 72" aria-hidden="true">
      <path d="M12 68 L12 30 C12 14 22 6 32 6 C42 6 52 14 52 30 L52 68 Z" fill="${c.frame}" stroke="#473221" stroke-width="3"/>
      <path d="M18 68 L18 32 C18 20 24 13 32 13 C40 13 46 20 46 32 L46 68 Z" fill="${c.main}" stroke="#473221" stroke-width="2.5"/>
      <circle cx="40" cy="42" r="3.8" fill="#ffe066" stroke="#473221" stroke-width="2"/>
    </svg>
  `;
}

function makeBranchMatching(rules: PathRule[], shouldMatch: boolean): BranchOption {
  for (let tries = 0; tries < 240; tries++) {
    const candidate: BranchOption = {
      doorColor: pick(DOOR_COLORS),
      symbol: pick(SYMBOLS),
      guardian: createRandomTraits({
        wings: Math.random() < 0.5,
        horns: Math.random() < 0.5 ? 0 : 2,
        hornColor: 'あか',
      }),
    };
    const ok = rules.every((r) => r.matches(candidate));
    if (ok === shouldMatch) return candidate;
  }
  // Fallback constructive branch
  const b: BranchOption = {
    doorColor: 'みどり',
    symbol: 'leaf',
    guardian: createRandomTraits({ wings: false, horns: 0 }),
  };
  if (shouldMatch) {
    for (const r of rules) {
      if (r.id === 'pick-yellow-door') b.doorColor = 'きいろ';
      if (r.id === 'pick-blue-door') b.doorColor = 'あお';
      if (r.id === 'pick-star') b.symbol = 'star';
      if (r.id === 'pick-wings') b.guardian.wings = true;
      if (r.id === 'pick-horns') b.guardian.horns = 2;
    }
  }
  return b;
}

function buildRuleBundle(count: number, allowTraits: boolean): PathRule[] {
  // Choose compatible non-contradictory rules across distinct categories (door / symbol / trait)
  const doorRules = ALL_RULES.filter((r) => r.id.includes('door'));
  const symbolRules = ALL_RULES.filter((r) => r.id === 'pick-star' || r.id === 'no-heart');
  const traitRules = ALL_RULES.filter((r) => r.id === 'pick-wings' || r.id === 'no-horns' || r.id === 'pick-horns');

  const buckets = allowTraits ? [doorRules, symbolRules, traitRules] : [doorRules, symbolRules];
  const shuffledBuckets = [...buckets].sort(() => Math.random() - 0.5);
  const picked: PathRule[] = [];
  for (let i = 0; i < count; i++) {
    const bucket = shuffledBuckets[i % shuffledBuckets.length];
    const unused = bucket.filter((r) => !picked.includes(r));
    if (unused.length > 0) {
      picked.push(pick(unused));
    }
  }
  return picked;
}

export function startNavianForkDecision(
  container: HTMLElement,
  level: number,
  practice: boolean,
  cb: MiniGameCallbacks
): MiniGameInstance {
  let destroyed = false;
  const timers: number[] = [];

  const configs = [
    { stages: 3, forks: 2, choices: 2, initRules: 1, hasMidClue: false, allowTraits: false, allowPeek: true },
    { stages: 3, forks: 3, choices: 2, initRules: 2, hasMidClue: false, allowTraits: false, allowPeek: false },
    { stages: 3, forks: 3, choices: 3, initRules: 2, hasMidClue: true, allowTraits: true, allowPeek: false },
    { stages: 3, forks: 4, choices: 3, initRules: 2, hasMidClue: true, allowTraits: true, allowPeek: false },
    { stages: 3, forks: 4, choices: 3, initRules: 2, hasMidClue: true, allowTraits: true, allowPeek: false },
  ];

  const cfg = practice
    ? { stages: 2, forks: 2, choices: 2, initRules: 1, hasMidClue: false, allowTraits: false, allowPeek: true }
    : configs[Math.min(4, Math.max(0, level - 1))];

  let stage = 0;
  let score = 0;
  const totalForks = cfg.stages * cfg.forks;
  const maxScore = totalForks * 15;

  const schedule = (fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      if (!destroyed) fn();
    }, ms);
    timers.push(id);
  };

  function startStage() {
    if (destroyed) return;
    const guideNav = NAVIANS[(stage + 4) % NAVIANS.length];
    const initialRules = buildRuleBundle(cfg.initRules, cfg.allowTraits);

    let extraRule: PathRule | null = null;
    if (cfg.hasMidClue) {
      const existingIds = new Set(initialRules.map((r) => r.id));
      const candidates = ALL_RULES.filter(
        (r) =>
          !existingIds.has(r.id) &&
          !(r.id.includes('door') && initialRules.some((ir) => ir.id.includes('door'))) &&
          !(r.id.includes('horns') && initialRules.some((ir) => ir.id.includes('horns')))
      );
      if (candidates.length > 0) extraRule = pick(candidates);
    }

    let currentFork = 0;
    let midClueShown = false;

    const showBriefing = () => {
      cb.onStatus(`ステージ ${stage + 1} / ${cfg.stages}（ルールをおぼえよう）`);
      container.innerHTML = `
        <div class="mg-prompt-banner">
          🧭 <strong>${guideNav.name}</strong>：この「やくそく」をおぼえて 分かれ道を進もう！
        </div>
        <div class="fk-brief-card card-pop-in">
          <div class="fk-brief-guide">
            ${renderNavianSvg(guideNav.traits, { size: 78, anim: 'idle' })}
            <div style="font-size:13px;font-weight:800;color:#8f4e0a;">${guideNav.name}のメモ</div>
          </div>
          <div class="fk-rules-list">
            ${initialRules
              .map(
                (r, idx) => `
              <div class="fk-rule-item">
                <span class="fk-rule-num">おやくそく ${idx + 1}</span>
                <span class="fk-rule-txt">${r.label}</span>
              </div>
            `
              )
              .join('')}
          </div>
          ${
            cfg.hasMidClue
              ? `<div style="font-size:13px;color:#7a5c44;font-weight:700;">※とちゅうで 新しいヒントが 1つふえるよ！このメモも忘れないでね。</div>`
              : ''
          }
          <button type="button" class="btn btn-emerald btn-lg" id="fk-go">🚀 おぼえた！出発する！</button>
        </div>
      `;

      container.querySelector('#fk-go')?.addEventListener('click', () => {
        audio.playPop();
        showFork();
      });
    };

    const showMidClue = () => {
      if (!extraRule) {
        showFork();
        return;
      }
      midClueShown = true;
      audio.playSwitchBanner();
      cb.onStatus(`ステージ ${stage + 1} / ${cfg.stages}（あたらしい情報！）`);
      container.innerHTML = `
        <div class="mg-prompt-banner">📜 とちゅうの看板を 見つけたよ！</div>
        <div class="fk-brief-card card-pop-in">
          <div style="font-size:32px;">📜✨</div>
          <div style="font-size:16px;font-weight:800;color:#b54524;">あたらしい おやくそくが 追加された！</div>
          <div class="fk-rule-item fk-rule-new">
            <span class="fk-rule-num">ついか！</span>
            <span class="fk-rule-txt">${extraRule.label}</span>
          </div>
          <div style="font-size:13.5px;color:#63472e;font-weight:700;">
            さいしょの おやくそくと あわせて、ぜんぶ守れる道を選ぼう！
          </div>
          <button type="button" class="btn btn-emerald btn-lg" id="fk-mid-go">👍 わかった！先へ進む</button>
        </div>
      `;
      container.querySelector('#fk-mid-go')?.addEventListener('click', () => {
        audio.playPop();
        showFork();
      });
    };

    const showFork = () => {
      if (destroyed) return;
      if (extraRule && !midClueShown && currentFork === Math.floor(cfg.forks / 2)) {
        showMidClue();
        return;
      }

      cb.onStatus(`ステージ ${stage + 1}/${cfg.stages} ・ 分かれ道 ${currentFork + 1}/${cfg.forks}`);
      const activeRules = midClueShown && extraRule ? [...initialRules, extraRule] : [...initialRules];

      // Build exactly 1 valid branch and (choices-1) invalid distractors
      const validBranch = makeBranchMatching(activeRules, true);
      const branches: Array<{ data: BranchOption; isValid: boolean }> = [{ data: validBranch, isValid: true }];

      for (let d = 1; d < cfg.choices; d++) {
        // Ensure each distractor fails at least one active rule
        const wrong = makeBranchMatching(activeRules, false);
        branches.push({ data: wrong, isValid: false });
      }
      branches.sort(() => Math.random() - 0.5);

      let mistakesHere = 0;
      let locked = false;

      const pips = Array.from({ length: cfg.forks }, (_, i) => {
        const cls = i < currentFork ? 'done' : i === currentFork ? 'now' : '';
        return `<span class="fk-pip ${cls}">${i < currentFork ? '✓' : i + 1}</span>`;
      }).join('<span class="fk-pip-line">→</span>');

      container.innerHTML = `
        <div class="mg-prompt-banner">
          <span>🌲 おぼえた「おやくそく」に合う道を えらぼう！</span>
          ${cfg.allowPeek ? `<button type="button" class="btn btn-cream btn-sm" id="fk-peek">👀 メモを見る</button>` : ''}
        </div>
        <div class="fk-progress-row">${pips}<span class="fk-pip-line">→</span><span class="fk-pip goal">🏁</span></div>
        <div class="fk-branches-grid" style="grid-template-columns: repeat(${cfg.choices}, 1fr);" id="fk-branches"></div>
        <div class="mg-feedback" id="fk-fb">どの道なら、おやくそくを ぜんぶ守れるかな？</div>
      `;

      const fbEl = container.querySelector('#fk-fb') as HTMLElement;
      const gridEl = container.querySelector('#fk-branches') as HTMLElement;

      container.querySelector('#fk-peek')?.addEventListener('click', () => {
        audio.playPop();
        fbEl.textContent = `📝 メモ：${activeRules.map((r) => r.label).join(' ／ ')}`;
        fbEl.style.color = '#8f4e0a';
      });

      branches.forEach((b, idx) => {
        const sym = SYMBOL_META[b.data.symbol];
        const door = DOOR_HEX[b.data.doorColor];
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'fk-branch-btn';
        btn.innerHTML = `
          <div class="fk-branch-head">道 ${['A', 'B', 'C'][idx]}</div>
          <div class="fk-branch-visuals">
            <div class="fk-visual-item">
              ${renderDoorSvg(b.data.doorColor)}
              <span>${door.label}</span>
            </div>
            <div class="fk-visual-item">
              ${renderShapeSvg(b.data.symbol, sym.color, 44)}
              <span>${sym.label}</span>
            </div>
            <div class="fk-visual-item">
              ${renderNavianSvg(b.data.guardian, { size: 54, anim: 'idle' })}
              <span>${b.data.guardian.wings ? '羽あり' : '羽なし'}・角${b.data.guardian.horns}本</span>
            </div>
          </div>
        `;

        btn.addEventListener('click', () => {
          if (destroyed || locked) return;
          if (b.isValid) {
            locked = true;
            btn.classList.add('found');
            score += Math.max(6, 15 - mistakesHere * 4);
            audio.playCorrect();
            spawnTapSparkle(btn, '✨ すすめる！', 'ok');
            fbEl.textContent = 'ナイス判断！おやくそくどおりの安全な道だね！✨';
            fbEl.style.color = '#2a8551';
            currentFork++;
            if (currentFork >= cfg.forks) {
              spawnRoundBurst(container, '🏁');
              stage++;
              schedule(() => (stage >= cfg.stages ? cb.onComplete(score, maxScore) : startStage()), 950);
            } else {
              schedule(showFork, 720);
            }
          } else {
            mistakesHere++;
            audio.playWrong();
            btn.classList.remove('wrong');
            void btn.offsetWidth;
            btn.classList.add('wrong');
            const broken = activeRules.find((r) => !r.matches(b.data));
            spawnTapSparkle(btn, 'おやくそく確認！', 'miss');
            fbEl.textContent = broken
              ? `💡 あっ！「${broken.label}」をおもいだそう！`
              : '💡 ちがう条件を見おとしてないかな？';
            fbEl.style.color = '#c24545';
          }
        });

        gridEl.appendChild(btn);
      });
    };

    showBriefing();
  }

  startStage();

  return {
    destroy() {
      destroyed = true;
      timers.forEach((id) => clearTimeout(id));
    },
  };
}
