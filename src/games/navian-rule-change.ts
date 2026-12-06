import { audio} from '../audio';
import { NAVIANS } from '../data/monsters';
import { NavianDef, NavianTraits} from '../types';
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

// ⑭ ルールチェンジ (v2): rule-change core (rules / switch timing / switch banner sound)
// + navian-bunrui (AND rules, balanced generation, explainMismatch-style feedback)
// + sort-puzzle (item box-sorting skin) + circus-rule-target (balloon skin, max-number rule).
// One rule engine, three presentation skins: 'navian' (real catalog
// individuals sorted by their own traits),
// 'item' (box sorting), 'balloon' (tap the matching balloon).
// The rule presenter / switch announcer is always a named catalog Navian (cheer chip),
// and item boxes / balloons also carry a catalog Navian face.

type Skin = 'navian' | 'item' | 'balloon';
type RuleId = 'color' | 'wings' | 'horns' | 'shape' | 'andBlueWings' | 'andHornsTail' | 'wingsReverse' | 'maxnum';

interface ChoiceDef {
labelText: string;
html: string;
cls: string;
style?: string;
correct: boolean;
wrongHint: string;
sparkLabel: string;
}

interface TrialDef {
rule: RuleId;
skin: Skin;
banner: string;
isReverse?: boolean;
stageHtml: string;
layout: 'navianBins' | 'itemBins' | 'balloons';
choices: ChoiceDef[];
correctFb: string;
cryTraits?: NavianTraits;
}

interface PlanStep {
rule: RuleId;
skin: Skin;
}

const RULE_NAMES: Record<RuleId, string> = {
color: 'いろ',
wings: '羽',
horns: '角',
shape: '形',
andBlueWings: '青くて羽あり',
andHornsTail: '角2本＆しましっぽ',
wingsReverse: 'ぎゃく羽',
maxnum: 'いちばん大きな数',
};

function shuffle<T>(arr: T[]): T[] {
const copy = [...arr];
for (let i = copy.length - 1; i > 0; i--) {
const j = Math.floor(Math.random() * (i + 1));
[copy[i], copy[j]] = [copy[j], copy[i]];
}
return copy;
}

function faceImg(navian: NavianDef, size = 30): string {
return `<img class="mg-navian-img" src="${navian.uiIcon}" alt="${navian.name}" style="width:${size}px;height:${size}px;">`;
}

// ---------------------------------------------------------------------------
// Navian trials — real catalog individuals, sorted by their own traits.
// The subject is always an existing catalog Navian (uiIcon + name), picked
// from pools filtered by the rule: every presented individual fits one of
// the bins, both bins actually occur, and AND rules keep near-miss cases.
// ---------------------------------------------------------------------------

interface NavianBin {
label: string;
sub: string;
color: string;
matches: (t: NavianTraits) => boolean;
}

function navianBins(rule: RuleId): { banner: string; bins: NavianBin[]} {
switch (rule) {
case 'color':
return {
banner: '🎨 いまのルール：「いろ」でわけよう！',
bins: [
{ label: '🔴 あか', sub: '赤いからだ', color: '#eb5959', matches: (t) => t.mainColor === 'あか'},
{ label: '🔵 あお', sub: '青いからだ', color: '#4a99eb', matches: (t) => t.mainColor === 'あお'},
],
};
case 'wings':
return {
banner: '🪽 いまのルール：「羽」でわけよう！',
bins: [
{ label: '🪽 羽あり', sub: 'せなかに羽がある', color: '#44b574', matches: (t) => t.wings},
{ label: '🐾 羽なし', sub: '羽はないよ', color: '#d98a36', matches: (t) =>!t.wings},
],
};
case 'horns':
return {
banner: '🦄 いまのルール：「角」でわけよう！',
bins: [
{ label: '✨ 角あり', sub: 'あたまに角がある', color: '#e05872', matches: (t) => t.horns > 0},
{ label: '🥚 角なし', sub: 'つるんと角なし', color: '#4ba9e8', matches: (t) => t.horns === 0},
],
};
case 'shape':
return {
banner: '🔷 いまのルール：「かたち」でわけよう！',
bins: [
{ label: '⚪ 丸型', sub: 'まるいシルエット', color: '#8c6be6', matches: (t) => t.bodyShape === '丸型'},
{ label: '⭐ とがり', sub: 'カクカクとがり形', color: '#e69b2c', matches: (t) => t.bodyShape === 'とがり'},
],
};
case 'andBlueWings':
return {
banner: '💙🪽 いまのルール：「青くて羽あり」の子を集めよう！（2つの条件）',
bins: [
{ label: '💙🪽 青くて羽あり', sub: 'どっちもOK', color: '#3f96cc', matches: (t) => t.mainColor === 'あお' && t.wings},
{ label: '📦 それいがい', sub: 'どれかがちがう', color: '#9c7c5c', matches: (t) =>!(t.mainColor === 'あお' && t.wings)},
],
};
case 'andHornsTail':
return {
banner: '✨ いまのルール：「角2本＆しましっぽ」の子を集めよう！（2つの条件）',
bins: [
{ label: '✨ 角2本＆しましっぽ', sub: '2つともあてはまる', color: '#8c6be6', matches: (t) => t.horns === 2 && t.tail === 'しま模様'},
{ label: '📦 それいがい', sub: 'どれかがちがう', color: '#9c7c5c', matches: (t) =>!(t.horns === 2 && t.tail === 'しま模様')},
],
};
case 'wingsReverse':
return {
banner: '🔄 ぎゃく場所ルール：羽の箱の場所が いつもと反対だよ！',
bins: [
{ label: '🐾 羽なし', sub: 'こっちが「なし」', color: '#d98a36', matches: (t) =>!t.wings},
{ label: '🪽 羽あり', sub: 'こっちが「あり」', color: '#44b574', matches: (t) => t.wings},
],
};
default:
return { banner: '', bins: []};
}
}

// Recently presented individuals, so the same face does not repeat right away.
let recentNavianIds: string[] = [];

function pickFromPool(pool: NavianDef[]): NavianDef {
const fresh = pool.filter((n) => !recentNavianIds.includes(n.id));
const srcPool = fresh.length > 0 ? fresh : pool;
const picked = srcPool[Math.floor(Math.random() * srcPool.length)];
recentNavianIds = [...recentNavianIds, picked.id].slice(-4);
return picked;
}

function pickWeightedPool(categories: { pool: NavianDef[]; weight: number }[]): NavianDef {
const live = categories.filter((c) => c.pool.length > 0 && c.weight > 0);
const totalW = live.reduce((s, c) => s + c.weight, 0);
let r = Math.random() * totalW;
for (const c of live) {
r -= c.weight;
if (r <= 0) return pickFromPool(c.pool);
}
return pickFromPool(live[live.length - 1].pool);
}

function pickNavianForRule(rule: RuleId): NavianDef {
const { bins } = navianBins(rule);
if (rule === 'andBlueWings') {
return pickWeightedPool([
{ pool: NAVIANS.filter((n) => bins[0].matches(n.traits)), weight: 40 },
{ pool: NAVIANS.filter((n) => n.traits.mainColor === 'あお' && !n.traits.wings), weight: 20 },
{ pool: NAVIANS.filter((n) => n.traits.mainColor !== 'あお' && n.traits.wings), weight: 20 },
{ pool: NAVIANS.filter((n) => n.traits.mainColor !== 'あお' && !n.traits.wings), weight: 20 },
]);
}
if (rule === 'andHornsTail') {
return pickWeightedPool([
{ pool: NAVIANS.filter((n) => bins[0].matches(n.traits)), weight: 40 },
{ pool: NAVIANS.filter((n) => n.traits.horns === 2 && n.traits.tail !== 'しま模様'), weight: 20 },
{ pool: NAVIANS.filter((n) => n.traits.horns !== 2 && n.traits.tail === 'しま模様'), weight: 20 },
{ pool: NAVIANS.filter((n) => n.traits.horns !== 2 && n.traits.tail !== 'しま模様'), weight: 20 },
]);
}
// Binary rules: only individuals that fit one of the two bins are eligible
// (color rule: あか/あお only; shape rule: 丸型/とがり only, ふっくら excluded).
return pickWeightedPool(
bins.map((b) => ({ pool: NAVIANS.filter((n) => b.matches(n.traits)), weight: 1 }))
);
}

function navianWrongHint(rule: RuleId, navian: NavianDef): string {
const t = navian.traits;
const nm = `「${navian.name}」`;
switch (rule) {
case 'color':
return `${nm}は「${t.mainColor}」いろだよ！いまは色だけ見よう。羽や角は見なくてOK♪`;
case 'wings':
return t.wings
? `${nm}のせなかを見て！この子は「羽あり」だよ！次はどこを見る？`
: `${nm}のせなかをよく見て。この子は「羽なし」だよ！色は見なくてOK♪`;
case 'horns':
return `${nm}のあたまの上を見て！この子は「${t.horns > 0 ? '角あり' : '角なし'}」だよ！次はどこを見る？`;
case 'shape':
return `${nm}のからだの形は「${t.bodyShape}」だよ！色は見なくてOK♪`;
case 'andBlueWings': {
if (t.mainColor !== 'あお' && t.wings) return `${nm}は羽はあるけど「${t.mainColor}」いろだよ！青じゃないね！`;
if (t.mainColor === 'あお' && !t.wings) return `${nm}は青いけど「羽がない」よ！2つとも合うかな？`;
if (t.mainColor === 'あお' && t.wings) return `${nm}は青くて羽もあるよ！「青くて羽あり」の箱だよ！`;
return `${nm}は色も羽もちがうよ！色と羽、どっちも見てみよう♪`;
}
case 'andHornsTail': {
if (t.horns !== 2 && t.tail === 'しま模様') return `${nm}はしましっぽだけど、角が「${t.horns}本」だよ！`;
if (t.horns === 2 && t.tail !== 'しま模様') return `${nm}は角は2本だけど、しっぽが「${t.tail}」だよ！`;
if (t.horns === 2 && t.tail === 'しま模様') return `${nm}は角が2本で、しましっぽもあるよ！「角2本＆しましっぽ」の箱だよ！`;
return `${nm}は角は${t.horns}本、しっぽは「${t.tail}」だよ！2つとも見てみよう♪`;
}
case 'wingsReverse':
return t.wings
? `${nm}は羽があるよ！でも ぎゃく場所だから「羽あり」は右の箱だよ！`
: `${nm}は羽はないよ！ぎゃく場所だから「羽なし」は左の箱だよ！`;
default:
return 'うえのルールをもういちど見てみよう♪';
}
}

function makeNavianTrial(rule: RuleId): TrialDef {
const navian = pickNavianForRule(rule);
const t = navian.traits;
const { banner, bins } = navianBins(rule);
const correctBin = bins.find((b) => b.matches(t))!;
const hint = navianWrongHint(rule, navian);
return {
rule,
skin: 'navian',
banner,
isReverse: rule === 'wingsReverse',
stageHtml: `<div class="br-stage-card card-pop-in rc-navian-card"><img class="rc-navian-img" src="${navian.uiIcon}" alt="${navian.name}"><span class="rc-navian-name">${navian.emoji} ${navian.name}</span></div>`,
layout: 'navianBins',
choices: bins.map((b) => ({
labelText: b.label,
html: `<div class="br-pod-title" style="color:${b.color};">${b.label}</div><div class="br-pod-sub">${b.sub}</div>`,
cls: 'br-pod-btn',
style: `border-color:${b.color};`,
correct: b === correctBin,
wrongHint: hint,
sparkLabel: '✨ せいかい！',
})),
correctFb: `ナイスきりかえ！「${navian.name}」は${correctBin.label}でばっちり！✨`,
cryTraits: t,
};
}

// Item (sort-puzzle) skin — same color / shape rules, box-sorting presentation
// ---------------------------------------------------------------------------

const ITEM_COLORS = [
{ key: 'red', name: 'あか', hex: '#f06363'},
{ key: 'blue', name: 'あお', hex: '#4ba9e8'},
{ key: 'yellow', name: 'きいろ', hex: '#f5bd42'},
] as const;
const ITEM_SHAPES = [
{ key: 'circle', name: 'まる'},
{ key: 'star', name: 'ほし'},
{ key: 'triangle', name: 'さんかく'},
] as const;

function makeItemTrial(rule: RuleId, faces: NavianDef[]): TrialDef {
const size: 'big' | 'small' = Math.random() < 0.5? 'big': 'small';
const svgSize = size === 'big'? 104: 56;

if (rule === 'color') {
const col = ITEM_COLORS[Math.floor(Math.random() * 2)]; // red / blue only
const shp = ITEM_SHAPES[Math.floor(Math.random() * ITEM_SHAPES.length)];
const bins = ITEM_COLORS.slice(0, 2);
return {
rule,
skin: 'item',
banner: '🎨 いまのルール：「いろ」で箱にわけよう！',
stageHtml: `<div class="sort-stage"><div class="sort-item-card card-pop-in">${renderShapeSvg(shp.key, col.hex, svgSize)}</div></div>`,
layout: 'itemBins',
choices: bins.map((b, i) => ({
labelText: `${b.name}の箱`,
html: `${faceImg(faces[i % faces.length])}<span style="font-size:26px;">📦</span><span>${b.name}の箱</span>`,
cls: 'sort-bin',
correct: b.key === col.key,
wrongHint: `このアイテムは「${col.name}」いろだよ！形は見なくてOK♪`,
sparkLabel: '📦 ぴったり！✨',
})),
correctFb: `ぴったり！「${col.name}」の箱だね！✨`,
};
}
// shape rule
const col = ITEM_COLORS[Math.floor(Math.random() * ITEM_COLORS.length)];
const shp = ITEM_SHAPES[Math.floor(Math.random() * ITEM_SHAPES.length)];
return {
rule,
skin: 'item',
banner: '🔷 いまのルール：「かたち」で箱にわけよう！',
stageHtml: `<div class="sort-stage"><div class="sort-item-card card-pop-in">${renderShapeSvg(shp.key, col.hex, svgSize)}</div></div>`,
layout: 'itemBins',
choices: ITEM_SHAPES.map((b, i) => ({
labelText: `${b.name}の箱`,
html: `${faceImg(faces[i % faces.length])}<span style="font-size:26px;">📦</span><span>${b.name}の箱</span>`,
cls: 'sort-bin',
correct: b.key === shp.key,
wrongHint: `形は「${shp.name}」だよ！色は見なくてOK♪ 次はどこを見る？`,
sparkLabel: '📦 ぴったり！✨',
})),
correctFb: `ぴったり！「${shp.name}」の箱だね！✨`,
};
}

// ---------------------------------------------------------------------------
// Balloon (circus-rule-target) skin — tap the one balloon that fits the rule
// ---------------------------------------------------------------------------

const BALLOON_COLORS = [
{ name: 'あか', hex: '#f06363'},
{ name: 'あお', hex: '#4cb5f5'},
{ name: 'きいろ', hex: '#ffd447'},
{ name: 'みどり', hex: '#4ec978'},
];
const BALLOON_SHAPES = [
{ key: 'star' as const, name: 'ほし'},
{ key: 'heart' as const, name: 'ハート'},
{ key: 'circle' as const, name: 'まる'},
{ key: 'diamond' as const, name: 'ひし形'},
];

interface Balloon {
colorName: string;
colorHex: string;
shapeKey: (typeof BALLOON_SHAPES)[number]['key'];
shapeName: string;
num: number;
}

function makeBalloonTrial(rule: RuleId, faces: NavianDef[], choiceCount: number): TrialDef {
const cPool = shuffle(BALLOON_COLORS);
const sPool = shuffle(BALLOON_SHAPES);
const nums = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9]).slice(0, choiceCount);
const maxNum = Math.max(...nums);
let banner = '';
let isMatch: (b: Balloon) => boolean;
let wrongHint: (b: Balloon) => string;
let correctFb = '';

if (rule === 'color') {
const target = cPool[0];
banner = `🎈 いまのルール：「${target.name}」の風船をわろう！`;
isMatch = (b) => b.colorName === target.name;
wrongHint = (b) => `その風船は「${b.colorName}」だよ。さがすのは「${target.name}」♪ 次はどこを見る？`;
correctFb = `パンッ！「${target.name}」の風船だね！🎉`;
} else if (rule === 'shape') {
const target = sPool[0];
banner = `🎈 いまのルール：「${target.name}」のマークの風船をわろう！`;
isMatch = (b) => b.shapeKey === target.key;
wrongHint = (b) => `その風船は「${b.shapeName}」のマークだよ。さがすのは「${target.name}」♪`;
correctFb = `パンッ！「${target.name}」の風船だね！🎉`;
} else {
// maxnum (from circus-rule-target): tap the balloon with the largest number
banner = '🎈 いまのルール：「いちばん大きな数」の風船をわろう！';
isMatch = (b) => b.num === maxNum;
wrongHint = (b) => `その数字は「${b.num}」だよ。もっと大きな数はあるかな？`;
correctFb = `パンッ！いちばん大きな「${maxNum}」だね！🎉`;
}

const balloons: Balloon[] = [];
if (rule === 'maxnum') {
for (let i = 0; i < choiceCount; i++) {
balloons.push({
colorName: cPool[i % cPool.length].name,
colorHex: cPool[i % cPool.length].hex,
shapeKey: sPool[i % sPool.length].key,
shapeName: sPool[i % sPool.length].name,
num: nums[i],
});
}
} else if (rule === 'color') {
const target = cPool[0];
balloons.push({ colorName: target.name, colorHex: target.hex, shapeKey: sPool[0].key, shapeName: sPool[0].name, num: nums[0]});
for (let i = 1; i < choiceCount; i++) {
const oc = cPool[1 + ((i - 1) % (cPool.length - 1))];
const os = sPool[i % sPool.length];
balloons.push({ colorName: oc.name, colorHex: oc.hex, shapeKey: os.key, shapeName: os.name, num: nums[i]});
}
} else {
const target = sPool[0];
balloons.push({ colorName: cPool[0].name, colorHex: cPool[0].hex, shapeKey: target.key, shapeName: target.name, num: nums[0]});
for (let i = 1; i < choiceCount; i++) {
const oc = cPool[i % cPool.length];
const os = sPool[1 + ((i - 1) % (sPool.length - 1))];
balloons.push({ colorName: oc.name, colorHex: oc.hex, shapeKey: os.key, shapeName: os.name, num: nums[i]});
}
}

const ordered = shuffle(balloons);
return {
rule,
skin: 'balloon',
banner,
stageHtml: '',
layout: 'balloons',
choices: ordered.map((b, i) => ({
labelText: `${b.colorName}・${b.shapeName}・${b.num}`,
html: `
<span style="position:absolute;top:4px;left:6px;" aria-hidden="true">${faceImg(faces[i % faces.length], 26)}</span>
<div class="crt-shape-wrap">${renderShapeSvg(b.shapeKey, b.colorHex, 58)}</div>
<span class="crt-num-badge">${b.num}</span>
`,
cls: 'crt-balloon',
correct: isMatch(b),
wrongHint: wrongHint(b),
sparkLabel: 'パンッ！🎉',
})),
correctFb,
};
}

// ---------------------------------------------------------------------------
// Level plans: rule segments x skins (switches = segment boundaries)
// ---------------------------------------------------------------------------

function buildPlan(level: number, practice: boolean): PlanStep[] {
const seg = (rule: RuleId, skins: Skin[]): PlanStep[] => skins.map((skin) => ({ rule, skin}));
if (practice) {
return [...seg('color', ['navian', 'item', 'navian']),...seg('wings', ['navian', 'navian', 'navian'])];
}
switch (Math.min(5, Math.max(1, level))) {
case 1:
// 切替1回（色 → 羽）・8題
return [...seg('color', ['navian', 'navian', 'navian', 'navian']),...seg('wings', ['navian', 'navian', 'navian', 'navian'])];
case 2:
// 切替1回（色 → 角）＋アイテム箱分けスキン登場（色ルールの間に出る）
return [
...seg('color', ['navian', 'item', 'navian', 'item', 'navian']),
...seg('horns', ['navian', 'navian', 'navian', 'navian', 'navian']),
];
case 3:
// 切替2回（色 → 羽 → 形）＋風船スキン登場（色・形ルールの間に出る）
return [
...seg('color', ['navian', 'item', 'balloon', 'navian']),
...seg('wings', ['navian', 'navian', 'navian', 'navian']),
...seg('shape', ['item', 'balloon', 'navian', 'item']),
];
case 4:
// 切替2回 ＋「いちばん大きな数」ルール ＋ AND条件（青くて羽あり）
return [
...seg('color', ['navian', 'item', 'balloon', 'item']),
...seg('andBlueWings', ['navian', 'navian', 'navian', 'navian']),
...seg('maxnum', ['balloon', 'balloon', 'balloon', 'balloon']),
];
default:
// Lv.5: 切替3回 ＋ 逆配置ルール ＋ AND条件（角2本＆しましっぽ）
return [
...seg('color', ['item', 'navian', 'balloon']),
...seg('andHornsTail', ['navian', 'navian', 'navian', 'navian']),
...seg('wingsReverse', ['navian', 'navian', 'navian', 'navian']),
...seg('maxnum', ['balloon', 'balloon', 'balloon']),
];
}
}

export function startNavianRuleChange(
container: HTMLElement,
level: number,
practice: boolean,
cb: MiniGameCallbacks
): MiniGameInstance {
let destroyed = false;
const timers: number[] = [];

const plan = buildPlan(level, practice);
const total = plan.length;
const switchesAt: number[] = [];
plan.forEach((step, i) => {
if (i > 0 && step.rule!== plan[i - 1].rule) switchesAt.push(i);
});

const circus = getNaviansForMiniGame('kirikae');
const host = circus[0];
const buddy = circus[1]?? circus[0];
const faces = circus.slice(0, 4);

recentNavianIds = [];
let idx = 0;
let score = 0;
let streak = 0;
let locked = false;
let currentRule: RuleId | null = null;
const perTrial = 25; // §0.6: rounds x 25 unified scoring
const maxScore = total * perTrial;

const schedule = (fn: () => void, ms: number) => {
const id = window.setTimeout(() => {
if (!destroyed) fn();
}, ms);
timers.push(id);
};

container.innerHTML = `
<div class="mg-prompt-banner rc-rule-banner" id="rc-banner"></div>
${renderNavianCheerChip(host, 'ルールがかわったら、頭も切りかえよう！ぼくが合図するよ！', 'rc-cheer')}
<div id="rc-timeline-wrap"></div>
<div id="rc-stage"></div>
<div class="mg-feedback" id="rc-fb">うえの「いまのルール」を見て、正しいほうをタップしよう！</div>
`;
const bannerEl = container.querySelector('#rc-banner') as HTMLElement;
const cheerEl = container.querySelector('#rc-cheer') as HTMLElement;
const timelineEl = container.querySelector('#rc-timeline-wrap') as HTMLElement;
const stageEl = container.querySelector('#rc-stage') as HTMLElement;
const fbEl = container.querySelector('#rc-fb') as HTMLElement;

const say = (good: boolean, text: string) => {
fbEl.textContent = text;
fbEl.style.color = good? '#2a8551': '#c24545';
};

function renderTimeline(): string {
const items = Array.from({ length: total}, (_, i) => {
const done = i < idx;
const now = i === idx;
const isSwitchPoint = switchesAt.includes(i);
return `${isSwitchPoint? '<span class="rc-tl-switch" title="ここでルールチェンジ！">🎪</span>': ''}<span class="rc-tl-dot${done? ' done': ''}${now? ' now': ''}"></span>`;
}).join('');
return `<div class="rc-timeline">${items}</div>`;
}

function makeTrial(step: PlanStep): TrialDef {
if (step.skin === 'item') return makeItemTrial(step.rule, faces);
if (step.skin === 'balloon') return makeBalloonTrial(step.rule, faces, 4);
return makeNavianTrial(step.rule);
}

function showRuleSwitchBanner(trial: TrialDef, announcer: NavianDef) {
audio.playSwitchBanner();
setCheerChip(cheerEl, announcer, `ルールチェンジ！つぎはだよ！`);
bannerEl.className = `mg-prompt-banner rc-rule-banner${trial.isReverse? ' is-reverse': ''}`;
bannerEl.innerHTML = `<span>${trial.banner}</span>`;
stageEl.innerHTML = `
<div class="rc-switch-card card-pop-in">
<div style="font-size:40px;">${trial.isReverse? '🔄🎪✨': '🎪✨'}</div>
<div class="rc-switch-title">${trial.isReverse? 'ぎゃく場所チェンジ！': 'ルールチェンジ！'}</div>
<div class="rc-switch-desc">${trial.banner}</div>
<div class="rc-switch-preview">
${trial.choices
.map((c) => `<span class="rc-preview-chip" style="border-color:#e6a23c;color:#8a5a12;">${c.labelText}</span>`)
.join('')}
</div>
</div>
`;
say(false, 'きもちを切りかえよう！あたらしいルールはなにかな？');
schedule(() => renderTrial(trial), 1350);
}

function renderTrial(trial: TrialDef) {
if (destroyed) return;
locked = false;
currentRule = trial.rule;
cb.onStatus(`のこり ${total - idx} 題（${idx + 1} / ${total}）`);
bannerEl.className = `mg-prompt-banner rc-rule-banner${trial.isReverse? ' is-reverse': ''}`;
bannerEl.innerHTML = `
<span>${trial.banner}</span>
${streak >= 2? `<span class="rc-streak-pill">🔥 ${streak}れんぞく！</span>`: ''}
`;
timelineEl.innerHTML = renderTimeline();

let choicesHtml = '';
if (trial.layout === 'navianBins') {
choicesHtml = `<div class="br-pods-row" style="grid-template-columns: repeat(${trial.choices.length}, 1fr);" id="rc-choices"></div>`;
} else if (trial.layout === 'itemBins') {
choicesHtml = `<div class="sort-bins" id="rc-choices"></div>`;
} else {
const cols = 2;
choicesHtml = `<div class="crt-grid" style="grid-template-columns: repeat(${cols}, 1fr);--cols:${cols};--rows:${Math.ceil(trial.choices.length / cols)};" id="rc-choices"></div>`;
}
stageEl.innerHTML = `${trial.stageHtml}${choicesHtml}`;
say(true, 'うえの「いまのルール」を見て、正しいほうをタップしよう！');
fbEl.style.color = '';

const choicesEl = stageEl.querySelector('#rc-choices') as HTMLElement;
trial.choices.forEach((choice) => {
const btn = document.createElement('button');
btn.type = 'button';
btn.className = choice.cls;
if (choice.style) btn.setAttribute('style', choice.style);
btn.innerHTML = choice.html;
btn.addEventListener('click', () => {
if (destroyed || locked) return;
if (choice.correct) {
locked = true;
score += perTrial;
streak++;
btn.classList.add(trial.layout === 'balloons'? 'popped': 'found');
audio.playCorrect();
if (trial.cryTraits) audio.playNavianCry(trial.cryTraits.soundType);
spawnTapSparkle(btn, streak >= 3? `🔥 ${streak}れんぞく！`: choice.sparkLabel, 'ok');
say(true, trial.correctFb);
if (streak >= 2) setCheerChip(cheerEl, buddy, 'ばっちり切りかえ！その調子！✨');
idx++;
if (idx >= total) {
spawnRoundBurst(container, '🎪');
setCheerChip(cheerEl, buddy, 'さいごまで切りかえ名人！サーカス大成功！🎉');
schedule(() => cb.onComplete(score, maxScore), 760);
} else {
schedule(showNext, 560);
}
} else {
streak = 0;
audio.playWrong();
btn.classList.remove('wrong');
void btn.offsetWidth;
btn.classList.add('wrong');
spawnTapSparkle(btn, 'ルール確認！', 'miss');
say(false, `💡 ${choice.wrongHint}`);
setCheerChip(cheerEl, host, 'おしい！ちがうところはどこかな？');
}
});
choicesEl.appendChild(btn);
});
}

function showNext() {
if (destroyed || idx >= total) return;
const step = plan[idx];
const trial = makeTrial(step);
const isSwitch = currentRule!== null && step.rule!== currentRule;
if (isSwitch) {
const segIndex = switchesAt.indexOf(idx);
const announcer = circus[(segIndex + 1) % circus.length]?? host;
showRuleSwitchBanner(trial, announcer);
} else {
renderTrial(trial);
}
}

showNext();

return {
destroy() {
destroyed = true;
timers.forEach((id) => clearTimeout(id));
},
};
}
