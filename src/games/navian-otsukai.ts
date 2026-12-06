import { audio } from '../audio';
import { createRandomTraits, NAVIANS } from '../data/monsters';
import { NavianDef, NavianTraits } from '../types';
import {
  getNaviansForMiniGame,
  MiniGameCallbacks,
  MiniGameInstance,
  renderNavianCheerChip,
  renderShapeSvg,
  setCheerChip,
  spawnRoundBurst,
  spawnTapSparkle,
} from './minigame-runner';
import { renderNavianSvg } from './navian-svg';

// ⑥ ナビアンのおつかい (v2)
// 本編: 依頼 →（分かれ道: navian-fork-decision 吸収）→ 収集 → 納品
// 任意モード: いせきの石板あわせ (rune-pairs 吸収。本編Lv.には混ぜない)
// ナビアンの出方: トラック1 — 依頼人はカタログ個体（名前＋uiIcon画像）で固定し、
// 「あの子の頼みを覚える」形にする。石板カードもカタログ画像。
// 分かれ道の門番だけは特徴ルール（羽・角）判定のために手続きSVGを使う（fork-decision 由来）。

interface ErrandItem {
  id: string;
  name: string;
  emoji: string;
  bg: string;
}

const ITEMS: ErrandItem[] = [
  { id: 'red-berry', name: '赤い実', emoji: '🍓', bg: '#ffe3e3' },
  { id: 'blue-flower', name: '青い花', emoji: '💠', bg: '#dff0ff' },
  { id: 'star-stone', name: '星の石', emoji: '⭐', bg: '#fff5cc' },
  { id: 'gold-acorn', name: 'どんぐり', emoji: '🌰', bg: '#f5e4d0' },
  { id: 'green-leaf', name: '緑の葉', emoji: '🍃', bg: '#dff7e6' },
  { id: 'pink-shell', name: 'ピンクの貝', emoji: '🐚', bg: '#ffe0f0' },
];

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function pick<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

// ---------- 分かれ道フェーズ部品（navian-fork-decision.ts から移植） ----------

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

function pickExtraRule(existing: PathRule[]): PathRule | null {
  const existingIds = new Set(existing.map((r) => r.id));
  const candidates = ALL_RULES.filter(
    (r) =>
      !existingIds.has(r.id) &&
      !(r.id.includes('door') && existing.some((ir) => ir.id.includes('door'))) &&
      !(r.id.includes('horns') && existing.some((ir) => ir.id.includes('horns')))
  );
  return candidates.length > 0 ? pick(candidates) : null;
}

// ---------- 石板モード部品（rune-pairs.ts から移植） ----------

interface PairCardDef {
  id: string;
  emoji: string;
  name: string;
  uiIcon: string;
  tint: string;
}

const PASTEL_TINTS = ['#e8f8ed', '#fff3d6', '#e6f4ff', '#fce8f2', '#efeaff', '#fff0e0', '#e3f9f5', '#f5f0ff'];

// ---------- 本体 ----------

interface OtsukaiConfig {
  itemKinds: number;
  maxQty: number;
  hideOrder: boolean;
  fieldCount: number;
  rounds: number;
  forks: number; // 分かれ道の回数（0 = なし）
  forkChoices: number;
  initRules: number;
  hasMidClue: boolean;
  allowTraitRules: boolean;
  allowRulePeek: boolean;
}

interface StoneConfig {
  cols: number;
  pairs: number;
  similar: boolean;
}

export function startNavianOtsukai(
  container: HTMLElement,
  level: number,
  practice: boolean,
  cb: MiniGameCallbacks
): MiniGameInstance {
  let destroyed = false;
  const timers: number[] = [];

  const configs: OtsukaiConfig[] = [
    { itemKinds: 1, maxQty: 2, hideOrder: false, fieldCount: 8, rounds: 3, forks: 0, forkChoices: 2, initRules: 0, hasMidClue: false, allowTraitRules: false, allowRulePeek: false },
    { itemKinds: 2, maxQty: 2, hideOrder: false, fieldCount: 10, rounds: 3, forks: 0, forkChoices: 2, initRules: 0, hasMidClue: false, allowTraitRules: false, allowRulePeek: false },
    { itemKinds: 2, maxQty: 2, hideOrder: true, fieldCount: 12, rounds: 4, forks: 1, forkChoices: 2, initRules: 1, hasMidClue: false, allowTraitRules: false, allowRulePeek: true },
    { itemKinds: 3, maxQty: 2, hideOrder: true, fieldCount: 12, rounds: 4, forks: 2, forkChoices: 3, initRules: 1, hasMidClue: true, allowTraitRules: false, allowRulePeek: false },
    { itemKinds: 3, maxQty: 3, hideOrder: true, fieldCount: 15, rounds: 4, forks: 3, forkChoices: 3, initRules: 2, hasMidClue: true, allowTraitRules: true, allowRulePeek: false },
  ];
  const cfg: OtsukaiConfig = practice
    ? { itemKinds: 1, maxQty: 2, hideOrder: false, fieldCount: 8, rounds: 2, forks: 1, forkChoices: 2, initRules: 1, hasMidClue: false, allowTraitRules: false, allowRulePeek: true }
    : configs[Math.min(4, Math.max(0, level - 1))];

  // 石板モード: レベルに応じて 3〜8ペア（Lv.5 はそっくりペア）
  const stoneConfigs: StoneConfig[] = [
    { cols: 3, pairs: 3, similar: false },
    { cols: 4, pairs: 4, similar: false },
    { cols: 5, pairs: 5, similar: false },
    { cols: 4, pairs: 6, similar: false },
    { cols: 4, pairs: 8, similar: true },
  ];
  const stoneCfg: StoneConfig = practice
    ? { cols: 3, pairs: 3, similar: false }
    : stoneConfigs[Math.min(4, Math.max(0, level - 1))];

  const schedule = (fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      if (!destroyed) fn();
    }, ms);
    timers.push(id);
    return id;
  };

  // 依頼人プール（トラック1）: 「おつかい」得意な子を優先し、いなければ遺跡ランドの子
  const specialists = NAVIANS.filter((n) => n.traits.specialty === 'おつかい');
  const requesterPool: NavianDef[] = specialists.length > 0 ? specialists : getNaviansForMiniGame('oboeru');
  const guide: NavianDef = getNaviansForMiniGame('oboeru')[0] ?? NAVIANS[0];

  const requesterImg = (n: NavianDef, size: number) =>
    `<img src="${n.uiIcon}" alt="${n.name}" style="width:${size}px;height:${size}px;object-fit:contain;">`;

  // ================= モード選択（開始画面） =================
  function showModeSelect() {
    cb.onStatus(practice ? 'れんしゅう：すきな遊び方をえらぼう' : `レベル ${level}：すきな遊び方をえらぼう`);
    container.innerHTML = `
      <div class="mg-prompt-banner">🧺 どちらの遊び方にする？</div>
      ${renderNavianCheerChip(guide, 'おつかいに行く？それとも遺跡の石板あわせ？すきな方をえらんでね！', 'ot-mode-cheer')}
      <div class="ot-request-card card-pop-in">
        <button type="button" class="btn btn-emerald btn-lg" id="ot-mode-main" style="width:100%;">🧺 おつかいモード</button>
        <div style="font-size:13.5px;color:#7a5c44;font-weight:700;">
          ${guide.name}たちの おねがいをおぼえて、物を集めてわたそう！${
            cfg.forks > 0 ? 'とちゅうの分かれ道では「道のおやくそく」もおぼえるよ。' : ''
          }
        </div>
        <button type="button" class="btn btn-sky btn-lg" id="ot-mode-stone" style="width:100%;">🪨 いせきの石板あわせ</button>
        <div style="font-size:13.5px;color:#7a5c44;font-weight:700;">
          石板を2枚めくって、おなじナビアンのペアをそろえる 任意モードだよ（${stoneCfg.pairs}ペア${
            stoneCfg.similar ? '・よく似た子がまぎれるよ' : ''
          }）。
        </div>
      </div>
    `;
    container.querySelector('#ot-mode-main')?.addEventListener('click', () => {
      audio.playPop();
      startErrand();
    });
    container.querySelector('#ot-mode-stone')?.addEventListener('click', () => {
      audio.playPop();
      startStoneMode();
    });
  }

  // ================= 本編：おつかい =================
  function startErrand() {
    let round = 0;
    let score = 0;
    let roundMistakes = 0;
    const maxScore = cfg.rounds * 25;

    function startRound() {
      if (destroyed) return;
      roundMistakes = 0;
      cb.onStatus(`だい ${round + 1} もん / ${cfg.rounds}`);
      const requester = requesterPool[round % requesterPool.length] ?? NAVIANS[0];

      const chosenItems = shuffle(ITEMS).slice(0, cfg.itemKinds);
      const order = chosenItems.map((item, i) => ({
        item,
        qty: i === 0 ? Math.min(cfg.maxQty, 1 + Math.floor(Math.random() * cfg.maxQty)) : 1 + Math.floor(Math.random() * Math.min(2, cfg.maxQty)),
      }));
      const orderText = order.map((o) => `${o.item.emoji}${o.item.name}を ${o.qty}こ`).join('、');

      // 分かれ道のルール束はラウンドごとに作る（依頼と一緒に保持する対象）
      const forkRules = cfg.forks > 0 ? buildRuleBundle(cfg.initRules, cfg.allowTraitRules) : [];
      const extraRule = cfg.hasMidClue && cfg.forks > 0 ? pickExtraRule(forkRules) : null;

      // Phase 1: Show the Navian's errand request clearly
      const showRequestPhase = () => {
        audio.playNavianCry(requester.traits.soundType);
        container.innerHTML = `
        <div class="ot-request-card">
          <div>
            ${requesterImg(requester, 112)}
            <div class="ot-navian-name">${requester.emoji} ${requester.name}のおねがい</div>
          </div>
          <div class="ot-speech-bubble">
            <div style="font-size:14px;color:#7a5c44;margin-bottom:8px;">「これを あつめてきてほしいな！」</div>
            <div class="ot-order-chips">
              ${order
                .map(
                  (o) => `
                <div class="ot-order-chip" style="background:${o.item.bg};">
                  <span style="font-size:28px;">${o.item.emoji}</span>
                  <span><strong>${o.item.name}</strong> × ${o.qty}こ</span>
                </div>
              `
                )
                .join('')}
            </div>
            ${
              cfg.hideOrder
                ? `<div style="font-size:12.5px;color:#b8660b;margin-top:8px;">🧠 しっかりおぼえたら出発しよう！（わすれたら「メモを見る」もOK）</div>`
                : `<div style="font-size:12.5px;color:#2a7549;margin-top:8px;">📝 おねがいを見ながらゆっくり集められるよ！</div>`
            }
            ${
              cfg.forks > 0
                ? `<div style="font-size:12.5px;color:#8f4e0a;margin-top:6px;">🌲 とちゅうに分かれ道があるよ。「道のおやくそく」も このあと いっしょにおぼえよう！</div>`
                : ''
            }
          </div>
          <button type="button" class="btn btn-emerald btn-lg" id="ot-go">🧺 おつかいへ出発！</button>
        </div>
      `;

        container.querySelector('#ot-go')?.addEventListener('click', () => {
          audio.playPop();
          if (cfg.forks > 0) {
            showForkBriefing();
          } else {
            showCollectPhase();
          }
        });
      };

      // Phase 1.5: 分かれ道フェーズ（依頼→分かれ道→収集 の接続）
      let currentFork = 0;
      let midClueShown = false;

      const showForkBriefing = () => {
        cb.onStatus(`だい ${round + 1} もん / ${cfg.rounds}（道のおやくそくをおぼえよう）`);
        container.innerHTML = `
        <div class="mg-prompt-banner">
          🧭 <strong>${requester.name}</strong>のおつかいの とちゅうだよ。この「道のおやくそく」をおぼえて進もう！
        </div>
        <div class="fk-brief-card card-pop-in">
          <div class="fk-brief-guide">
            ${requesterImg(requester, 78)}
            <div style="font-size:13px;font-weight:800;color:#8f4e0a;">${requester.name}からの おやくそくメモ</div>
          </div>
          <div class="fk-rules-list">
            ${forkRules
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
          <div style="font-size:13px;color:#7a5c44;font-weight:700;">
            ${requester.emoji} ${requester.name}のおねがい（${orderText}）も わすれないでね！
            ${extraRule ? '<br>※とちゅうで 新しいおやくそくが 1つふえるよ！' : ''}
          </div>
          <button type="button" class="btn btn-emerald btn-lg" id="ot-fork-go">🚀 おぼえた！分かれ道へ出発！</button>
        </div>
      `;
        container.querySelector('#ot-fork-go')?.addEventListener('click', () => {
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
        cb.onStatus(`だい ${round + 1} もん / ${cfg.rounds}（あたらしい情報！）`);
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
            さいしょのおやくそくと あわせて守ろう！${requester.name}のおねがいも おぼえているかな？
          </div>
          <button type="button" class="btn btn-emerald btn-lg" id="ot-mid-go">👍 わかった！先へ進む</button>
        </div>
      `;
        container.querySelector('#ot-mid-go')?.addEventListener('click', () => {
          audio.playPop();
          showFork();
        });
      };

      const showFork = () => {
        if (destroyed) return;
        if (extraRule && !midClueShown && currentFork >= 1) {
          showMidClue();
          return;
        }
        cb.onStatus(`だい ${round + 1} もん / ${cfg.rounds} ・ 分かれ道 ${currentFork + 1}/${cfg.forks}`);
        const activeRules = midClueShown && extraRule ? [...forkRules, extraRule] : [...forkRules];

        const validBranch = makeBranchMatching(activeRules, true);
        const branches: Array<{ data: BranchOption; isValid: boolean }> = [{ data: validBranch, isValid: true }];
        for (let d = 1; d < cfg.forkChoices; d++) {
          branches.push({ data: makeBranchMatching(activeRules, false), isValid: false });
        }
        branches.sort(() => Math.random() - 0.5);

        let locked = false;

        const pips = Array.from({ length: cfg.forks }, (_, i) => {
          const cls = i < currentFork ? 'done' : i === currentFork ? 'now' : '';
          return `<span class="fk-pip ${cls}">${i < currentFork ? '✓' : i + 1}</span>`;
        }).join('<span class="fk-pip-line">→</span>');

        container.innerHTML = `
        <div class="mg-prompt-banner">
          <span>🌲 おぼえた「道のおやくそく」に合う道を えらぼう！</span>
          ${cfg.allowRulePeek ? `<button type="button" class="btn btn-cream btn-sm" id="ot-rule-peek">👀 おやくそくを見る</button>` : ''}
        </div>
        ${renderNavianCheerChip(requester, 'ぼくのおねがいも、おやくそくも、両方おぼえていてね！', 'ot-fork-cheer')}
        <div class="fk-progress-row">${pips}<span class="fk-pip-line">→</span><span class="fk-pip goal">🧺</span></div>
        <div class="fk-branches-grid" style="grid-template-columns: repeat(${cfg.forkChoices}, 1fr);" id="ot-branches"></div>
        <div class="mg-feedback" id="ot-fork-fb">どの道なら、おやくそくを ぜんぶ守れるかな？</div>
      `;

        const fbEl = container.querySelector('#ot-fork-fb') as HTMLElement;
        const gridEl = container.querySelector('#ot-branches') as HTMLElement;
        const cheerEl = container.querySelector('#ot-fork-cheer') as HTMLElement | null;

        container.querySelector('#ot-rule-peek')?.addEventListener('click', () => {
          audio.playPop();
          fbEl.textContent = `📝 おやくそく：${activeRules.map((r) => r.label).join(' ／ ')}`;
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
              audio.playCorrect();
              spawnTapSparkle(btn, '✨ すすめる！', 'ok');
              fbEl.textContent = 'ナイス判断！おやくそくどおりの道だね！このまま集めにいこう✨';
              fbEl.style.color = '#2a8551';
              if (cheerEl) setCheerChip(cheerEl, requester, 'やった！その調子で進もう！');
              currentFork++;
              if (currentFork >= cfg.forks) {
                spawnRoundBurst(container, '🌲');
                schedule(showCollectPhase, 950);
              } else {
                schedule(showFork, 720);
              }
            } else {
              roundMistakes++;
              audio.playWrong();
              btn.classList.remove('wrong');
              void btn.offsetWidth;
              btn.classList.add('wrong');
              const broken = activeRules.find((r) => !r.matches(b.data));
              spawnTapSparkle(btn, 'おやくそく確認！', 'miss');
              fbEl.textContent = broken
                ? `💡 ${requester.name}：「あっ！『${broken.label}』だったよ。次はどの道かな？」`
                : '💡 おやくそくを 1つずつ たしかめてみよう♪';
              fbEl.style.color = '#c24545';
            }
          });

          gridEl.appendChild(btn);
        });
      };

      // Phase 2: Collect items from the field
      const showCollectPhase = () => {
        const fieldItems: ErrandItem[] = [];
        order.forEach((o) => {
          for (let k = 0; k < o.qty + 1; k++) {
            fieldItems.push(o.item);
          }
        });
        const decoys = ITEMS.filter((it) => !order.some((o) => o.item.id === it.id));
        while (fieldItems.length < cfg.fieldCount) {
          fieldItems.push(decoys[Math.floor(Math.random() * decoys.length)] ?? ITEMS[0]);
        }
        const board = shuffle(fieldItems);

        const collected: Record<string, number> = {};
        let peekVisible = !cfg.hideOrder;
        let locked = false;
        const cols = 4;

        const renderMemoHtml = () =>
          peekVisible
            ? order.map((o) => `<span class="ot-mini-chip" style="background:${o.item.bg};">${o.item.emoji}${o.item.name}×${o.qty}</span>`).join('')
            : `<span style="color:#7a5c44;font-size:13px;">🧠 おぼえた内容を思いだして集めよう！</span>`;

        container.innerHTML = `
        <div class="mg-prompt-banner ot-top-bar">
          <div id="ot-memo-area" style="display:flex;flex-wrap:wrap;gap:6px;align-items:center;">${renderMemoHtml()}</div>
          ${
            cfg.hideOrder
              ? `<button type="button" class="btn btn-cream btn-sm" id="ot-peek">📝 メモをちらっと見る</button>`
              : ''
          }
        </div>
        ${renderNavianCheerChip(requester, cfg.forks > 0 ? '分かれ道をぬけたね！あとは頼んだ物を集めるだけだよ♪' : '頼んだ物を集めてきてね！まってるよ♪', 'ot-collect-cheer')}
        <div class="ot-basket-bar" id="ot-basket">🧺 かごの中：まだからっぽ</div>
        <div class="ot-field-grid" style="grid-template-columns: repeat(${cols}, 1fr);" id="ot-field"></div>
        <div style="margin-top:10px;display:flex;gap:10px;justify-content:center;">
          <button type="button" class="btn btn-emerald" id="ot-deliver">🎁 ${requester.name}にわたす！</button>
        </div>
        <div class="mg-feedback" id="ot-fb">タップして かごに入れよう！（もう1回タップでもどせるよ）</div>
      `;

        const fieldEl = container.querySelector('#ot-field') as HTMLElement;
        const basketEl = container.querySelector('#ot-basket') as HTMLElement;
        const fbEl = container.querySelector('#ot-fb') as HTMLElement;
        const memoEl = container.querySelector('#ot-memo-area') as HTMLElement;
        const cheerEl = container.querySelector('#ot-collect-cheer') as HTMLElement | null;

        const updateBasket = () => {
          const entries = Object.entries(collected).filter(([, c]) => c > 0);
          if (entries.length === 0) {
            basketEl.textContent = '🧺 かごの中：まだからっぽ';
          } else {
            const text = entries
              .map(([id, c]) => {
                const it = ITEMS.find((x) => x.id === id)!;
                return `${it.emoji}${it.name}×${c}`;
              })
              .join(' ／ ');
            basketEl.textContent = `🧺 かごの中：${text}`;
          }
        };

        container.querySelector('#ot-peek')?.addEventListener('click', () => {
          audio.playPop();
          peekVisible = !peekVisible;
          memoEl.innerHTML = renderMemoHtml();
          const btn = container.querySelector('#ot-peek') as HTMLButtonElement | null;
          if (btn) btn.textContent = peekVisible ? '🙈 メモをかくす' : '📝 メモをちらっと見る';
        });

        board.forEach((it) => {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'ot-item-btn';
          btn.style.background = it.bg;
          btn.innerHTML = `
          <span class="ot-item-emoji">${it.emoji}</span>
          <span class="ot-item-label">${it.name}</span>
        `;
          btn.addEventListener('click', () => {
            if (destroyed || locked) return;
            audio.playPop();
            if (btn.classList.contains('picked')) {
              btn.classList.remove('picked');
              collected[it.id] = Math.max(0, (collected[it.id] ?? 0) - 1);
            } else {
              btn.classList.add('picked');
              collected[it.id] = (collected[it.id] ?? 0) + 1;
              spawnTapSparkle(btn, it.emoji, 'ok');
            }
            updateBasket();
          });
          fieldEl.appendChild(btn);
        });

        container.querySelector('#ot-deliver')?.addEventListener('click', () => {
          if (destroyed || locked) return;
          let hint = '';
          for (const o of order) {
            const have = collected[o.item.id] ?? 0;
            if (have < o.qty) {
              hint = `${o.item.emoji}${o.item.name}が あと ${o.qty - have}こ たりないみたい。あと何こ集めればいいかな？`;
              break;
            }
            if (have > o.qty) {
              hint = `${o.item.emoji}${o.item.name}が ${have - o.qty}こ おおいみたい。いくつ もどせばいいかな？`;
              break;
            }
          }
          if (!hint) {
            for (const [id, c] of Object.entries(collected)) {
              if (c > 0 && !order.some((o) => o.item.id === id)) {
                const extra = ITEMS.find((x) => x.id === id)!;
                hint = `あれっ、${extra.emoji}${extra.name}は たのんでいないよ！かごの中をたしかめてみよう♪`;
                break;
              }
            }
          }

          if (!hint) {
            locked = true;
            score += Math.max(10, 25 - roundMistakes * 4);
            audio.playCorrect();
            audio.playNavianCry(requester.traits.soundType);
            spawnRoundBurst(container, '🎁');
            fbEl.textContent = `🎁 ${requester.name}：「ありがとう！${orderText}、バッチリだよ！」✨`;
            fbEl.style.color = '#2a8551';
            if (cheerEl) setCheerChip(cheerEl, requester, 'わーい！全部そろってる！とってもうれしいな！🎉');
            round++;
            schedule(() => (round >= cfg.rounds ? cb.onComplete(score, maxScore) : startRound()), 1250);
          } else {
            roundMistakes++;
            audio.playWrong();
            fbEl.textContent = `💡 ${requester.name}：「${hint}」`;
            fbEl.style.color = '#c24545';
            if (cheerEl) setCheerChip(cheerEl, requester, 'だいじょうぶ！かごの中と おねがいをくらべてみよう♪');
          }
        });
      };

      showRequestPhase();
    }

    startRound();
  }

  // ================= 任意モード：いせきの石板あわせ（rune-pairs 移植） =================
  function startStoneMode() {
    const scfg = stoneCfg;
    const pool = getNaviansForMiniGame('oboeru');
    const source: NavianDef[] = pool.length >= scfg.pairs ? pool : NAVIANS;

    const toCard = (n: NavianDef, tint: string): PairCardDef => ({
      id: n.id,
      emoji: n.emoji,
      uiIcon: n.uiIcon,
      name: n.name,
      tint,
    });

    // Lv.5 similar: 同じ石の色でそろえ、よく似た子がまぎれる見分けにくさにする（rune-pairs 由来）
    const chosen: PairCardDef[] = scfg.similar
      ? shuffle(source)
          .slice(0, scfg.pairs)
          .map((n) => toCard(n, '#f9eed6'))
      : shuffle(source)
          .slice(0, scfg.pairs)
          .map((n, i) => toCard(n, PASTEL_TINTS[i % PASTEL_TINTS.length]));

    const deck = shuffle([...chosen, ...chosen]);

    let matchedPairs = 0;
    let tries = 0;
    let firstIdx: number | null = null;
    let busy = false;
    const matched = new Array<boolean>(deck.length).fill(false);

    const maxScore = scfg.pairs * 25;

    const updateStatus = () => {
      cb.onStatus(`石板あわせ：ペア ${matchedPairs} / ${scfg.pairs} ｜ めくった回数：${tries}`);
    };
    updateStatus();

    container.innerHTML = `
    <div class="mg-prompt-banner">🪨 石板を2枚めくって おなじナビアンのペアをそろえよう！</div>
    ${renderNavianCheerChip(guide, 'おなじナビアンがどこにいるか おぼえてね！', 'ot-stone-cheer')}
    <div class="rune-grid" style="grid-template-columns: repeat(${scfg.cols}, 1fr);--cols:${scfg.cols};--rows:${Math.ceil((scfg.pairs * 2) / scfg.cols)};margin:0 auto;"></div>
    <div class="mg-feedback" id="ot-stone-fb">どの石板からめくる？おぼえている場所はあるかな？</div>
    <div style="margin-top:8px;display:flex;justify-content:center;">
      <button type="button" class="btn btn-cream btn-sm" id="ot-stone-back">↩️ 遊び方をえらびなおす</button>
    </div>
  `;

    const gridEl = container.querySelector('.rune-grid') as HTMLElement;
    const fbEl = container.querySelector('#ot-stone-fb') as HTMLElement;
    const cheerEl = container.querySelector('#ot-stone-cheer') as HTMLElement | null;
    const tiles: HTMLButtonElement[] = [];

    container.querySelector('#ot-stone-back')?.addEventListener('click', () => {
      audio.playPop();
      showModeSelect();
    });

    function showBack(btn: HTMLButtonElement) {
      btn.classList.remove('lit', 'ok');
      btn.style.background = '';
      btn.innerHTML = `<span style="font-size:26px;color:#8c6a32;">✦</span>`;
    }

    function showFront(btn: HTMLButtonElement, card: PairCardDef, isOk = false) {
      btn.classList.toggle('lit', !isOk);
      btn.classList.toggle('ok', isOk);
      btn.style.background = isOk ? '' : card.tint;
      btn.innerHTML = `<img class="tile-navian-img" src="${card.uiIcon}" alt="${card.name}"><span class="tile-navian-name">${card.name}</span>`;
    }

    deck.forEach((card, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'rune-tile';
      showBack(btn);

      btn.addEventListener('click', () => {
        if (destroyed || busy || matched[idx] || idx === firstIdx) return;

        showFront(btn, card, false);
        audio.playPop();

        if (firstIdx === null) {
          firstIdx = idx;
          fbEl.textContent = `${card.emoji} ${card.name}が出たよ！もう1枚はどこだったかな？`;
          fbEl.style.color = '#7a5c44';
          return;
        }

        tries++;
        const prevIdx = firstIdx;
        firstIdx = null;
        updateStatus();

        if (deck[prevIdx].id === card.id) {
          matched[prevIdx] = true;
          matched[idx] = true;
          showFront(tiles[prevIdx], deck[prevIdx], true);
          showFront(btn, card, true);
          matchedPairs++;
          audio.playCorrect();
          spawnTapSparkle(btn, `${card.emoji} ペア！✨`, 'ok');
          updateStatus();
          fbEl.textContent =
            matchedPairs >= scfg.pairs
              ? `${card.emoji} ぜんぶのペアがそろったよ！✨`
              : `${card.emoji} ${card.name}ペアせいりつ！すごいね♪ あと ${scfg.pairs - matchedPairs} ペアだよ！`;
          fbEl.style.color = '#2a8551';
          if (cheerEl && matchedPairs < scfg.pairs) setCheerChip(cheerEl, guide, 'ペアせいりつ！つぎはどの石板だったかな？');

          if (matchedPairs >= scfg.pairs) {
            spawnRoundBurst(container, card.emoji);
            if (cheerEl) setCheerChip(cheerEl, guide, 'ぜんぶそろったね！遺跡のたからものを見つけたみたい！🎉');
            const extraTries = Math.max(0, tries - scfg.pairs);
            const score = Math.max(Math.round(maxScore * 0.4), maxScore - extraTries * 5);
            schedule(() => cb.onComplete(score, maxScore), 900);
          }
        } else {
          busy = true;
          audio.playWrong();
          fbEl.textContent = 'おしい！2人の場所をおぼえておこう♪ 次は当てられるかな？';
          fbEl.style.color = '#a8621c';
          schedule(() => {
            showBack(tiles[prevIdx]);
            showBack(btn);
            busy = false;
          }, 780);
        }
      });

      gridEl.appendChild(btn);
      tiles.push(btn);
    });
  }

  showModeSelect();

  return {
    destroy() {
      destroyed = true;
      timers.forEach((id) => clearTimeout(id));
    },
  };
}
