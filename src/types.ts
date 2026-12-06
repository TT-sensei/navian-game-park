export type LandId =
  | 'plaza'
  | 'mitsukeru'
  | 'oboeru'
  | 'hirameki'
  | 'ugokasu'
  | 'kirikae'
  | 'oto';

export type ParkTime = 'day' | 'sunset' | 'night';

export type ScreenId =
  | 'title'
  | 'park'
  | 'land'
  | 'festival'
  | 'game-select'
  | 'game-play'
  | 'result'
  | 'build'
  | 'encyclopedia'
  | 'minigame-encyclopedia';

export type CognitiveDomain =
  | '視覚探索'
  | '視覚記憶'
  | '推理・分類'
  | '空間認知'
  | '注意・切り替え'
  | '聴覚・リズム';

export interface LandDef {
  id: LandId;
  name: string;
  subtitle: string;
  description: string;
  color: string;
  mapX: number;
  mapY: number;
  zoom: number;
  materialId?: string;
  materialName?: string;
  materialIcon?: string;
}

export type NavianColor = 'あか' | 'あお' | 'みどり' | 'きいろ' | 'むらさき' | 'ピンク';
export type NavianHornColor = 'あか' | 'きいろ' | 'しろ';
export type NavianHorns = 0 | 1 | 2;
export type NavianEars = '大きい' | '小さい' | 'なし';
export type NavianTail = 'しま模様' | 'まるい' | '長い' | 'なし';
export type NavianBodyShape = '丸型' | 'とがり' | 'ふっくら';
export type NavianSoundType = 'bell' | 'boing' | 'chirp' | 'flute' | 'marimba' | 'bubble' | 'harp' | 'drum';
export type NavianSpecialty = 'すばしっこい' | 'かくれんぼ' | '変身' | '音' | 'おつかい';
export type NavianExpression = 'happy' | 'surprised' | 'wink' | 'sleepy' | 'singing';
export type NavianPattern = 'none' | 'spots' | 'stripes' | 'star';

export interface NavianTraits {
  mainColor: NavianColor;
  horns: NavianHorns;
  hornColor: NavianHornColor;
  ears: NavianEars;
  tail: NavianTail;
  wings: boolean;
  bodyShape: NavianBodyShape;
  soundType: NavianSoundType;
  specialty: NavianSpecialty;
  pattern: NavianPattern;
  expression?: NavianExpression;
}

export interface GameDef {
  id: string;
  selectionNo?: string;
  landId: Exclude<LandId, 'plaza'>;
  name: string;
  description: string;
  howToPlay: string;
  adultNote: string;
  domain: CognitiveDomain;
  difficultyDescs: [string, string, string, string, string];
  basePoints: number;
  materialId: string;
  hasTimeBonus: boolean;
}

export interface BuildingDef {
  id: string;
  landId: LandId;
  name: string;
  description: string;
  sheetFrame: number;
  uiIcon: string;
  mapX: number;
  mapY: number;
  scale: number;
  starterLevel: number;
  maxLevel: number;
  costPoints: [number, number, number];
  materialId?: string;
  costMaterial: [number, number, number];
}

export interface NavianDef {
  id: string;
  name: string;
  emoji: string;
  landId: Exclude<LandId, 'plaza'>;
  sheetFrame: number;
  uiIcon: string;
  title: string;
  description: string;
  favoriteSpot: string;
  traits: NavianTraits;
}

export interface NavicharDef {
  id: string;
  name: string;
  role: string;
  uiIcon: string;
  color: string;
  greetings: string[];
  encouragements: string[];
}

export interface BadgeDef {
  id: string;
  name: string;
  icon: string;
  description: string;
  hint: string;
  check: (save: SaveData) => boolean;
}

export interface GamePlayRecord {
  gameId: string;
  playCount: number;
  bestScore: number;
  bestLevel: number;
  lastPlayedDate: string;
  bestStars?: number;
  bestAccuracy?: number;
  clearedLevels?: number[];
}

export interface NavianDiscovery {
  discovered: boolean;
  encounters: number;
  hearts: number;
  firstMetDate: string;
}

export interface SaveData {
  schemaVersion: number;
  points: number;
  glowingAcorns: number;
  nightUnlocked: boolean;
  materials: Record<string, number>;
  buildings: Record<string, number>;
  navians: Record<string, NavianDiscovery>;
  records: Record<string, GamePlayRecord>;
  badges: string[];
  badgeDates?: Record<string, string>;
  totalPlays: number;
  selectedNavicharId: string;
  parkTime: ParkTime;
  muted: boolean;
  missionProgress: {
    date: string;
    playsToday: number;
    claimed: boolean;
  };
}

export interface GameResult {
  gameId: string;
  level: number;
  practice: boolean;
  score: number;
  maxScore: number;
  accuracy: number;
  pointsEarned: number;
  materialId: string;
  materialEarned: number;
  acornsEarned: number;
  isNewBest: boolean;
  encounteredNavianId: string | null;
  isNewNavian: boolean;
  newBadges: string[];
}

export interface GameHandle {
  state: {
    screen: string;
    score: number;
    points: number;
    acorns: number;
    parkTime: ParkTime;
    selectedLand: LandId | null;
    discoveredNavians: number;
    builtCount: number;
    [key: string]: unknown;
  };
  sim(seconds: number): void;
  pause(): void;
  resume(): void;
  openLand?: (landId: LandId) => void;
  openScreen?: (screen: ScreenId) => void;
  startGame?: (gameId: string, level?: number) => void;
  openFestival?: () => void;
  closeFestival?: () => void;
  launchFirework?: () => void;
  setParkTime?: (time: ParkTime) => void;
}

declare global {
  interface Window {
    game?: GameHandle;
    pillowfort?: {
      storage?: {
        get<T = unknown>(key: string, defaultValue?: T): Promise<T | null>;
        set<T>(key: string, value: T): Promise<T>;
        delete(key: string): Promise<void>;
        clear(): Promise<void>;
        keys(): Promise<string[]>;
        onAutoSave?: (
          callback: (reason: string) => Record<string, unknown> | unknown | void | Promise<Record<string, unknown> | unknown | void>,
          options?: { intervalMs?: number; key?: string }
        ) => () => void;
      };
      gamepad?: unknown;
      multiplayer?: unknown;
    };
  }
}
