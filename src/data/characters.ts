import { NavicharDef } from '../types';

// The 6 fantasy Navi characters guide the park (ninja Riku, swordsman Sora,
// mage Kai, cleric Saku, archer Tsuki, guardian knight Nami).
export const NAVICHARS: NavicharDef[] = [
  {
    id: 'riku',
    name: 'リク',
    role: '忍者の案内役',
    uiIcon: 'assets/ui/guide_riku.webp',
    color: '#3a8f5f',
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
    id: 'sora',
    name: 'ソラ',
    role: '剣士の応援役',
    uiIcon: 'assets/ui/guide_sora.webp',
    color: '#4a7fc9',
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
    id: 'kai',
    name: 'カイ',
    role: '魔法使いの案内役',
    uiIcon: 'assets/ui/guide_kai.webp',
    color: '#7a5fc0',
    greetings: [
      'おっ、いい目をしてるね！今日はどんなひらめきに出会えるかな？',
      'どのゲームもレベル1から5まで自由にえらべるよ！',
      '素材が集まったら「建設・発展」をのぞいてみよう！',
    ],
    encouragements: [
      '大魔法レベルのひらめきだ！',
      'じっくり考えぬいたね、かっこいいぞ！',
    ],
  },
  {
    id: 'saku',
    name: 'サク',
    role: '聖職者の案内役',
    uiIcon: 'assets/ui/guide_saku.webp',
    color: '#c9a227',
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
    id: 'tsuki',
    name: 'ツキ',
    role: '弓使いの案内役',
    uiIcon: 'assets/ui/guide_tsuki.webp',
    color: '#5aa469',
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
    id: 'nami',
    name: 'ナミ',
    role: '守護騎士の案内役',
    uiIcon: 'assets/ui/guide_nami.webp',
    color: '#56707f',
    greetings: [
      'すてきな音がきこえるよ。おともの海にも遊びに行ってみてね。',
      '夕方や夜のパークもとってもきれいなんだよ。',
      'ナビアンたちと仲良くなると、パークがもっと好きになるよ。',
    ],
    encouragements: [
      '立派な挑戦だったね！うれしくなっちゃった！',
      '心がぽかぽかするプレイだったよ！',
    ],
  },
];

export function getNavicharById(id: string): NavicharDef {
  return NAVICHARS.find((c) => c.id === id) ?? NAVICHARS[0];
}
