import {
  LandId,
  NavianBodyShape,
  NavianColor,
  NavianDef,
  NavianEars,
  NavianHornColor,
  NavianHorns,
  NavianPattern,
  NavianSoundType,
  NavianTail,
  NavianTraits,
} from '../types';

export const NAVIAN_COLORS: NavianColor[] = ['あか', 'あお', 'みどり', 'きいろ', 'むらさき', 'ピンク'];
export const NAVIAN_HORN_COLORS: NavianHornColor[] = ['あか', 'きいろ', 'しろ'];
export const NAVIAN_HORNS: NavianHorns[] = [0, 1, 2];
export const NAVIAN_EARS: NavianEars[] = ['大きい', '小さい', 'なし'];
export const NAVIAN_TAILS: NavianTail[] = ['しま模様', 'まるい', '長い', 'なし'];
export const NAVIAN_SHAPES: NavianBodyShape[] = ['丸型', 'とがり', 'ふっくら'];
export const NAVIAN_PATTERNS: NavianPattern[] = ['none', 'spots', 'stripes', 'star'];

export const NAVIAN_COLOR_PALETTE: Record<NavianColor, { fill: string; dark: string; light: string; belly: string }> = {
  あか: { fill: '#eb5959', dark: '#c43b3b', light: '#ff8a8a', belly: '#ffe0e0' },
  あお: { fill: '#4a99eb', dark: '#2c72bd', light: '#82c0ff', belly: '#dcf0ff' },
  みどり: { fill: '#4ab874', dark: '#2d8a51', light: '#84db9e', belly: '#dffae8' },
  きいろ: { fill: '#f4c23d', dark: '#c99318', light: '#ffe082', belly: '#fff5d1' },
  むらさき: { fill: '#9c6de0', dark: '#7246b5', light: '#c3a1f7', belly: '#eee3ff' },
  ピンク: { fill: '#f075ad', dark: '#c44982', light: '#ffa8cf', belly: '#ffe3f0' },
};

export const HORN_COLOR_HEX: Record<NavianHornColor, string> = {
  あか: '#e84848',
  きいろ: '#ffd154',
  しろ: '#fff4dc',
};

export const SOUND_TYPE_LABELS: Record<NavianSoundType, string> = {
  bell: 'チリン♪（すず）',
  boing: 'ビヨーン♪（はずみ）',
  chirp: 'ピピッ♪（ことり）',
  flute: 'ホー♪（ふえ）',
  marimba: 'ポコポコ♪（もっきん）',
  bubble: 'ポワワン♪（あわ）',
  harp: 'ポロロン♪（ハープ）',
  drum: 'トントン♪（たいこ）',
};

// 12 Navians (Monsters living in the park) — strictly distinct from the 6 human Navicharacters.
// Each Navian has accurate, visually matched trait master data for cognitive mini-games.
export const NAVIANS: NavianDef[] = [
  {
    id: 'morimofu',
    name: 'モリモフ',
    emoji: '🐸',
    landId: 'mitsukeru',
    sheetFrame: 0,
    uiIcon: 'assets/ui/navian_0.png',
    title: '葉っぱみみの森の子',
    description: 'ふかふかの緑の毛と大きな葉っぱ耳がチャームポイント。森でキラキラのナビコインを集めるのが大好き！',
    favoriteSpot: 'みつける森のひなた',
    traits: {
      mainColor: 'みどり',
      horns: 0,
      hornColor: 'きいろ',
      ears: '大きい',
      tail: 'まるい',
      wings: false,
      bodyShape: 'ふっくら',
      soundType: 'boing',
      specialty: 'おつかい',
      pattern: 'spots',
    },
  },
  {
    id: 'kinopiko',
    name: 'キノピコ',
    emoji: '🍄',
    landId: 'mitsukeru',
    sheetFrame: 1,
    uiIcon: 'assets/ui/navian_1.png',
    title: 'みずたまキノコ妖精',
    description: 'かくれんぼが大得意な小さなキノコのナビアン。見つけてもらうとうれしくてぴょんぴょん跳ねるよ。',
    favoriteSpot: '森のアスレチックの下',
    traits: {
      mainColor: 'あか',
      horns: 2,
      hornColor: 'しろ',
      ears: 'なし',
      tail: 'なし',
      wings: false,
      bodyShape: '丸型',
      soundType: 'marimba',
      specialty: 'かくれんぼ',
      pattern: 'spots',
    },
  },
  {
    id: 'runebee',
    name: 'ルーンビー',
    emoji: '🦉',
    landId: 'oboeru',
    sheetFrame: 2,
    uiIcon: 'assets/ui/navian_2.png',
    title: 'ものしりルーンフクロウ',
    description: 'おなかの宝石に古い記憶をしまっているフクロウのナビアン。夜になると宝石がやさしく光るよ。',
    favoriteSpot: '記憶の塔のてっぺん',
    traits: {
      mainColor: 'むらさき',
      horns: 2,
      hornColor: 'きいろ',
      ears: '小さい',
      tail: 'なし',
      wings: true,
      bodyShape: 'ふっくら',
      soundType: 'flute',
      specialty: '変身',
      pattern: 'star',
    },
  },
  {
    id: 'sunatchi',
    name: 'スナッチ',
    emoji: '🦊',
    landId: 'oboeru',
    sheetFrame: 3,
    uiIcon: 'assets/ui/navian_3.png',
    title: '金色の砂ぎつね',
    description: 'しま模様のしっぽで遺跡の砂にお絵かきをするキツネのナビアン。じつは甘えんぼう。',
    favoriteSpot: 'おぼえる遺跡の石段',
    traits: {
      mainColor: 'きいろ',
      horns: 0,
      hornColor: 'あか',
      ears: '大きい',
      tail: 'しま模様',
      wings: false,
      bodyShape: 'とがり',
      soundType: 'chirp',
      specialty: 'おつかい',
      pattern: 'stripes',
    },
  },
  {
    id: 'hagurun',
    name: 'ハグルン',
    emoji: '🐱',
    landId: 'hirameki',
    sheetFrame: 4,
    uiIcon: 'assets/ui/navian_4.png',
    title: '歯車くびわの子ねこ',
    description: '首の小さな歯車がカチコチ回ると、すごいひらめきが浮かぶらしい！おもちゃ修理のお手伝いが好き。',
    favoriteSpot: '発明工房のまえ',
    traits: {
      mainColor: 'あお',
      horns: 1,
      hornColor: 'きいろ',
      ears: '小さい',
      tail: 'しま模様',
      wings: false,
      bodyShape: '丸型',
      soundType: 'marimba',
      specialty: 'おつかい',
      pattern: 'stripes',
    },
  },
  {
    id: 'pikarin',
    name: 'ピカリン',
    emoji: '🌟',
    landId: 'hirameki',
    sheetFrame: 5,
    uiIcon: 'assets/ui/navian_5.png',
    title: 'ほしぞらクリスタル',
    description: 'ぷるぷる透きとおった体の中に小さな星がうかんでいるよ。うれしいとぽわっと明るく光る！',
    favoriteSpot: 'セントラル広場の噴水',
    traits: {
      mainColor: 'きいろ',
      horns: 1,
      hornColor: 'しろ',
      ears: 'なし',
      tail: 'なし',
      wings: true,
      bodyShape: 'とがり',
      soundType: 'bell',
      specialty: '変身',
      pattern: 'star',
    },
  },
  {
    id: 'fuwarin',
    name: 'フワリン',
    emoji: '🐰',
    landId: 'ugokasu',
    sheetFrame: 6,
    uiIcon: 'assets/ui/navian_6.png',
    title: 'くもばねウサギ',
    description: '背中の小さな雲の羽根でふわっとジャンプ！風の向きを読むのがじょうずだよ。',
    favoriteSpot: '空中庭園の花アーチ',
    traits: {
      mainColor: 'ピンク',
      horns: 0,
      hornColor: 'しろ',
      ears: '大きい',
      tail: 'まるい',
      wings: true,
      bodyShape: '丸型',
      soundType: 'chirp',
      specialty: 'すばしっこい',
      pattern: 'none',
    },
  },
  {
    id: 'kazemaru',
    name: 'カゼマル',
    emoji: '🐲',
    landId: 'ugokasu',
    sheetFrame: 7,
    uiIcon: 'assets/ui/navian_7.png',
    title: 'かざぐるまミニ竜',
    description: '長いしっぽをクルクル回しながら走る元気なちびドラゴン。橋をわたるのが大好き。',
    favoriteSpot: 'うごきの島の木の橋',
    traits: {
      mainColor: 'みどり',
      horns: 2,
      hornColor: 'あか',
      ears: '小さい',
      tail: '長い',
      wings: true,
      bodyShape: 'とがり',
      soundType: 'drum',
      specialty: 'すばしっこい',
      pattern: 'stripes',
    },
  },
  {
    id: 'pieron',
    name: 'ピエロン',
    emoji: '🧸',
    landId: 'kirikae',
    sheetFrame: 8,
    uiIcon: 'assets/ui/navian_8.png',
    title: 'ほしぼうしクマちゃん',
    description: '赤い角がじまんのサーカスぐま。みんなを笑顔にするのが一番のしあわせ！',
    favoriteSpot: '大サーカステントの前',
    traits: {
      mainColor: 'あか',
      horns: 2,
      hornColor: 'あか',
      ears: '小さい',
      tail: 'まるい',
      wings: false,
      bodyShape: 'ふっくら',
      soundType: 'drum',
      specialty: 'すばしっこい',
      pattern: 'star',
    },
  },
  {
    id: 'tamakoro',
    name: 'タマコロ',
    emoji: '👾',
    landId: 'kirikae',
    sheetFrame: 9,
    uiIcon: 'assets/ui/navian_9.png',
    title: 'きらきら玉のりスライム',
    description: '星もようのピンクの体で玉あそびをする陽気なナビアン。テンポよくはずむのが得意だよ。',
    favoriteSpot: 'きりかえサーカスの芝生',
    traits: {
      mainColor: 'ピンク',
      horns: 1,
      hornColor: 'きいろ',
      ears: 'なし',
      tail: '長い',
      wings: false,
      bodyShape: '丸型',
      soundType: 'boing',
      specialty: '変身',
      pattern: 'star',
    },
  },
  {
    id: 'sherina',
    name: 'シェリーナ',
    emoji: '🦦',
    landId: 'oto',
    sheetFrame: 10,
    uiIcon: 'assets/ui/navian_10.png',
    title: '真珠貝のラッコさん',
    description: 'ピンクの貝がらをたいせつに抱えているラッコのナビアン。貝がらを鳴らして合図するよ。',
    favoriteSpot: 'おともの海の砂浜',
    traits: {
      mainColor: 'あお',
      horns: 0,
      hornColor: 'しろ',
      ears: '小さい',
      tail: '長い',
      wings: false,
      bodyShape: 'ふっくら',
      soundType: 'bubble',
      specialty: '音',
      pattern: 'spots',
    },
  },
  {
    id: 'merodin',
    name: 'メロディン',
    emoji: '🪼',
    landId: 'oto',
    sheetFrame: 11,
    uiIcon: 'assets/ui/navian_11.png',
    title: 'おんぷクラゲ',
    description: 'ゆらゆら浮かびながらきれいなハープみたいな音をかなでるよ。星あかりの夜に会えるとラッキー！',
    favoriteSpot: '音楽堂のまわり',
    traits: {
      mainColor: 'むらさき',
      horns: 1,
      hornColor: 'あか',
      ears: 'なし',
      tail: 'しま模様',
      wings: true,
      bodyShape: '丸型',
      soundType: 'harp',
      specialty: '音',
      pattern: 'none',
    },
  },
];

export function getNaviansByLand(landId: LandId): NavianDef[] {
  if (landId === 'plaza') return NAVIANS.slice(0, 4);
  return NAVIANS.filter((n) => n.landId === landId);
}

export function getNavianById(id: string): NavianDef | undefined {
  return NAVIANS.find((n) => n.id === id);
}

export function formatHornLabel(horns: NavianHorns, hornColor?: NavianHornColor): string {
  if (horns === 0) return '角なし';
  if (hornColor) return `${hornColor}い角${horns}本`;
  return `角${horns}本`;
}

export function formatTraitBadges(traits: NavianTraits): string[] {
  return [
    `いろ：${traits.mainColor}`,
    traits.horns === 0 ? '角：なし' : `角：${traits.horns}本`,
    `耳：${traits.ears}`,
    `しっぽ：${traits.tail}`,
    traits.wings ? '羽：あり' : '羽：なし',
    `形：${traits.bodyShape}`,
  ];
}

export function createRandomTraits(overrides: Partial<NavianTraits> = {}): NavianTraits {
  const pick = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];
  const sounds: NavianSoundType[] = ['bell', 'boing', 'chirp', 'flute', 'marimba', 'bubble', 'harp', 'drum'];
  return {
    mainColor: pick(NAVIAN_COLORS),
    horns: pick(NAVIAN_HORNS),
    hornColor: pick(NAVIAN_HORN_COLORS),
    ears: pick(NAVIAN_EARS),
    tail: pick(NAVIAN_TAILS),
    wings: Math.random() < 0.5,
    bodyShape: pick(NAVIAN_SHAPES),
    soundType: pick(sounds),
    specialty: 'かくれんぼ',
    pattern: pick(NAVIAN_PATTERNS),
    expression: 'happy',
    ...overrides,
  };
}
