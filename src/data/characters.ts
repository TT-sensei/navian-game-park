import { NavicharDef } from '../types';

// 6 Human Guide Characters (ナビキャラ) — strictly distinct from monster Navians.
export const NAVICHARS: NavicharDef[] = [
  {
    id: 'haru',
    name: 'ハル',
    role: '探検ガイド',
    uiIcon: 'assets/ui/navichar_0.png',
    color: '#3aa667',
    greetings: [
      'やあ！今日はどのランドへ探検に行こうか？',
      'マップの好きなランドをタップしてね！',
      'ナビアンを見つけたらタップしてみて！よろこぶよ！',
    ],
    encouragements: [
      'すごい観察力だね！その調子！',
      'ナイスチャレンジ！また遊ぼうね！',
    ],
  },
  {
    id: 'mio',
    name: 'ミオ',
    role: 'お花と建設の案内役',
    uiIcon: 'assets/ui/navichar_1.png',
    color: '#e06d6d',
    greetings: [
      'ようこそ！パークにすてきな建物をふやしていこうね。',
      'ナビコインが集まったら「星あかりの夜」も見てみて！',
      'モンスターのおうちでナビアンたちが休んでいるよ。',
    ],
    encouragements: [
      'とっても上手！パークがもっと明るくなったよ！',
      'やさしい気持ちで取り組めたね。えらいよ！',
    ],
  },
  {
    id: 'ren',
    name: 'レン',
    role: 'ひらめき発明ガイド',
    uiIcon: 'assets/ui/navichar_2.png',
    color: '#d97538',
    greetings: [
      'おっ、いい目をしてるね！今日はどんなひらめきに出会えるかな？',
      'どのゲームもレベル1から5まで自由にえらべるよ！',
      '素材が集まったら「建設・発展」をのぞいてみよう！',
    ],
    encouragements: [
      '大発明レベルのひらめきだ！',
      'じっくり考えぬいたね、かっこいいぞ！',
    ],
  },
  {
    id: 'sora',
    name: 'ソラ',
    role: 'にぎやか応援ガイド',
    uiIcon: 'assets/ui/navichar_3.png',
    color: '#e05872',
    greetings: [
      'わくわくするね！好きなゲームからどんどん遊んじゃおう！',
      '今日のミッションをクリアするとボーナスがもらえるよ！',
      'れんしゅうモードもあるから安心してね！',
    ],
    encouragements: [
      'やったー！キラキラ大成功だね！',
      'すっごく楽しい時間だったね！',
    ],
  },
  {
    id: 'kaito',
    name: 'カイト',
    role: '図鑑と記録の案内役',
    uiIcon: 'assets/ui/navichar_4.png',
    color: '#2e8b8b',
    greetings: [
      'こんにちは。新しいナビアンに出会ったら図鑑に登録されるよ。',
      'あそんだ記録は「図鑑・記録」でいつでもふり返れるよ。',
      '急がなくて大丈夫。自分のペースで楽しもうね。',
    ],
    encouragements: [
      'すばらしい集中力だったね。図鑑も充実してきたよ。',
      '一歩ずつ記録がふえているね。すてきだよ。',
    ],
  },
  {
    id: 'yui',
    name: 'ユイ',
    role: 'おとと星あかりの案内役',
    uiIcon: 'assets/ui/navichar_5.png',
    color: '#7f62d9',
    greetings: [
      'すてきな音がきこえるよ。おともの海にも遊びに行ってみてね。',
      '夕方や夜のパークもとってもロマンチックなんだよ。',
      'ナビアンたちと仲良くなると、パークがもっと好きになるよ。',
    ],
    encouragements: [
      'きれいなリズムだったね！うっとりしちゃった！',
      '心がぽかぽかするプレイだったよ！',
    ],
  },
];

export function getNavicharById(id: string): NavicharDef {
  return NAVICHARS.find((c) => c.id === id) ?? NAVICHARS[0];
}
