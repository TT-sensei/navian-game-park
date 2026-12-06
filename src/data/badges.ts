import { BadgeDef } from '../types';
import { GAMES } from './games';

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
    check: (s) => Object.values(s.navians).filter((n) => n.discovered).length >= 3,
  },
  {
    id: 'navian-friend-8',
    name: 'ナビアン博士',
    icon: '📖',
    description: 'ナビアンを8種類以上発見した！',
    hint: 'いろんなランドでミニゲームを遊んで、8種類のナビアンに出会おう！',
    check: (s) => Object.values(s.navians).filter((n) => n.discovered).length >= 8,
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
    id: 'starlight-keeper',
    name: '星あかりの守り人',
    icon: '✨',
    description: '星あかりフェスティバル（夜）を解放した！',
    hint: '上の時間ボタンで「🌌 夜（フェス）」に切り替えてみよう！',
    check: (s) => s.nightUnlocked,
  },
];
