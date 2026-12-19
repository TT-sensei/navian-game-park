import { BadgeDef, SaveData } from '../types';
import { GAMES } from './games';
import { NAVIANS } from './monsters';

const BOSS_IDS = new Set(NAVIANS.filter((n) => n.stage === 'boss').map((n) => n.id));

function countDiscoveredBosses(s: SaveData): number {
  return Object.entries(s.navians).filter(([id, n]) => n.discovered && BOSS_IDS.has(id)).length;
}

// Individuals are counted per species, not per catalog form: a base Navian
// and its evolved / last-evolution forms are ONE individual (evolution is
// tracked as formStage on the base record since schema v3), and each boss is
// one individual. Max = 117 base species + 51 bosses = 168.
const INDIVIDUAL_IDS = NAVIANS.filter((n) => n.stage === 'base' || n.stage === 'boss').map((n) => n.id);
export const MAX_INDIVIDUAL_COUNT = INDIVIDUAL_IDS.length; // 168

function countDiscoveredIndividuals(s: SaveData): number {
  return INDIVIDUAL_IDS.filter((id) => s.navians[id]?.discovered).length;
}

export const BADGES: BadgeDef[] = [
  {
    id: 'first-play',
    name: 'はじめの一歩',
    icon: '🌟',
    description: 'はじめてミニゲームを遊んだ！',
    hint: 'どれか1つのミニゲームをさいごまで遊んでみよう！',
    check: (s) => s.totalPlays >= 1,
  },
  {
    id: 'explorer-3',
    name: 'パーク探検家',
    icon: '🧭',
    description: '3種類以上のミニゲームを遊んだ！',
    hint: 'いろいろなミニゲームを3種類以上えらんで遊んでみよう！',
    check: (s) => Object.keys(s.records).length >= 3,
  },
  {
    id: 'explorer-all',
    name: '6ランド制覇',
    icon: '👑',
    description: '6つすべてのランドのゲームを遊んだ！',
    hint: '6つのランド（森・遺跡・工房・島・サーカス・海）でそれぞれ1回以上遊ぼう！',
    check: (s) => {
      const landsPlayed = new Set(
        Object.keys(s.records)
          .map((gid) => GAMES.find((g) => g.id === gid)?.landId)
          .filter(Boolean)
      );
      return landsPlayed.size >= 6;
    },
  },
  {
    id: 'game-master-10',
    name: 'ミニゲーム名人',
    icon: '🎮',
    description: '10種類以上のミニゲームを遊んだ！',
    hint: 'ぜんぶで10種類以上のミニゲームに挑戦してみよう！',
    check: (s) => Object.keys(s.records).length >= 10,
  },
  {
    id: 'all-games-clear',
    name: 'ミニゲーム全制覇',
    icon: '🏆',
    description: `全${GAMES.length}種類のミニゲームを遊んでコンプリート！`,
    hint: `全${GAMES.length}種類のミニゲームをすべて1回以上遊んでみよう！`,
    check: (s) => GAMES.every((g) => (s.records[g.id]?.playCount ?? 0) > 0),
  },
  {
    id: 'lv5-challenger',
    name: '達人チャレンジャー',
    icon: '🔥',
    description: 'どれか1つのミニゲームで Lv.5 をクリアした！',
    hint: '好きなミニゲームで難易度「Lv.5」をクリアしてみよう！',
    check: (s) => Object.values(s.records).some((r) => r.bestLevel >= 5),
  },
  {
    id: 'play-count-20',
    name: 'あそびの達人',
    icon: '🎪',
    description: 'ミニゲームを合計20回以上あそんだ！',
    hint: 'お気に入りのミニゲームを合計20回あそんでみよう！',
    check: (s) => s.totalPlays >= 20,
  },
  {
    id: 'navian-friend-3',
    name: 'ナビアンと友だち',
    icon: '🐾',
    description: 'ナビアンを3種類以上発見した！',
    hint: 'ミニゲームを遊んだりパークをタップしたりして、ナビアンを3種類見つけよう！',
    check: (s) => countDiscoveredIndividuals(s) >= 3,
  },
  {
    id: 'navian-friend-8',
    name: 'ナビアン博士',
    icon: '📖',
    description: 'ナビアンを8種類以上発見した！',
    hint: 'いろんなランドでミニゲームを遊んで、8種類のナビアンに出会おう！',
    check: (s) => countDiscoveredIndividuals(s) >= 8,
  },
  {
    id: 'builder-first',
    name: 'はじめての建設',
    icon: '🔨',
    description: '新しい施設を建設またはレベルアップした！',
    hint: '「🏗️ 建設・発展」からパークの施設を建てたりレベルアップしてみよう！',
    check: (s) => Object.values(s.buildings).reduce((a, b) => a + b, 0) >= 3,
  },
  {
    id: 'builder-master',
    name: 'パークの名建築家',
    icon: '🏰',
    description: '5つ以上の施設をパークにそろえた！',
    hint: 'ポイントと素材をあつめて、パークに5つ以上の施設を建てよう！',
    check: (s) => Object.values(s.buildings).filter((lv) => lv >= 1).length >= 5,
  },
  {
    id: 'navian-friend-30',
    name: 'ナビアン大好き',
    icon: '💖',
    description: 'ナビアンを30種類以上発見した！',
    hint: 'いろんなランドで遊んで、30種類のナビアンに出会おう！',
    check: (s) => countDiscoveredIndividuals(s) >= 30,
  },
  {
    id: 'navian-friend-100',
    name: 'ナビアンマスター',
    icon: '🌟',
    description: 'ナビアンを50種類以上発見した！',
    hint: 'いろんなランドで遊んで、50種類のなかまをめざそう！',
    check: (s) => countDiscoveredIndividuals(s) >= 50,
  },
  {
    id: 'navian-friend-200',
    name: 'ナビアン大博士',
    icon: '🎓',
    description: 'ナビアンを100種類以上発見した！',
    hint: 'ボスもふくめて、100種類のなかまをめざそう！',
    check: (s) => countDiscoveredIndividuals(s) >= 100,
  },
  {
    id: 'navian-friend-all',
    name: 'ナビアン全員集合',
    icon: '🏆',
    description: '全168種類のナビアンと出会った！',
    hint: 'ボスもふくめて、全168種類（117種のなかま＋51体のボス）と出会おう！',
    check: (s) => countDiscoveredIndividuals(s) >= MAX_INDIVIDUAL_COUNT,
  },
  {
    id: 'boss-friend-1',
    name: 'はじめてのボス',
    icon: '👑',
    description: 'ボスちょうせんで勝って、ボスがなかまになった！',
    hint: 'ランドの「ボスちょうせん」で勝負に勝ってみよう！',
    check: (s) => countDiscoveredBosses(s) >= 1,
  },
  {
    id: 'boss-friend-10',
    name: 'ボスハンター',
    icon: '👑',
    description: 'ボス10体がなかまになった！',
    hint: 'いろんなランドのボスちょうせんに勝ってみよう！',
    check: (s) => countDiscoveredBosses(s) >= 10,
  },
  {
    id: 'boss-friend-all',
    name: 'ボス全員なかま',
    icon: '👑',
    description: '全51体のボスがなかまになった！',
    hint: '全51体のボスちょうせんに勝ってみよう！',
    check: (s) => countDiscoveredBosses(s) >= 51,
  },
  {
    id: 'starlight-keeper',
    name: '星あかりの守り人',
    icon: '✨',
    description: '星あかりフェスティバル（夜）を解放した！',
    hint: '上の時間ボタンで「🌌 夜（フェス）」に切り替えてみよう！',
    check: (s) => s.nightUnlocked,
  },
];
