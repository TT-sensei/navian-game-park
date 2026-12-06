import { BADGES } from '../data/badges';
import { BUILDINGS, getBuildingById } from '../data/buildings';
import { getGameById } from '../data/games';
import { getChainForm, getEncounterNaviansByLand, getNavianById, NAVIANS } from '../data/monsters';
import {
  loadLightSettings,
  registerAutoSave,
  saveLightSettings,
  storageGet,
  storageSet,
} from '../platform';
import { GameResult, ParkTime, SaveData } from '../types';

const SAVE_KEY = 'navian_park_save_v1';

/**
 * v1 -> v2 migration (35 -> 18 games, zero-base-18 §0.3 / §7.3):
 * games removed as standalone titles were absorbed into other games.
 * Carry over only the playCount (as the max) into the absorbing game's
 * record. Best scores / cleared levels are intentionally NOT carried over.
 * Source records are left untouched, and the merge is a max(), so applying
 * it more than once never changes the result (idempotent).
 */
const ABSORBED_GAME_MIGRATION: Record<string, string> = {
  'hide-and-seek': 'navian-hunter',
  'treasure-hunter': 'navian-hunter',
  'navian-room-memory': 'navian-change',
  'navian-dark-explore': 'navian-change',
  'order-memory': 'hikari-navian',
  'navian-fork-decision': 'navian-otsukai',
  'rune-pairs': 'navian-otsukai',
  'odd-one-out': 'next-pattern',
  'navian-bunrui': 'navian-rule-change',
  'sort-puzzle': 'navian-rule-change',
  'circus-rule-target': 'navian-rule-change',
  'island-mirror': 'navian-mirror',
  'spin-silhouette': 'navian-mirror',
  'path-rotate': 'navian-rescue',
  'red-blue-stop': 'navian-stop',
  'color-shape-switch': 'navian-stop',
  'treasure-location': 'navian-shuffle-carnival',
};

function migrateAbsorbedGameRecords(data: SaveData): boolean {
  let changed = false;
  for (const [fromId, toId] of Object.entries(ABSORBED_GAME_MIGRATION)) {
    const from = data.records[fromId];
    if (!from || !Number.isFinite(from.playCount) || from.playCount <= 0) continue;
    const to = data.records[toId];
    if (!to) {
      data.records[toId] = {
        gameId: toId,
        playCount: from.playCount,
        bestScore: 0,
        bestLevel: 0,
        lastPlayedDate: typeof from.lastPlayedDate === 'string' ? from.lastPlayedDate : '',
        clearedLevels: [],
      };
      changed = true;
    } else if (from.playCount > (to.playCount ?? 0)) {
      to.playCount = from.playCount;
      changed = true;
    }
  }
  return changed;
}

/**
 * v2 -> v3 migration (evolution fix): in v2 (commit 0513e3a) evolving a
 * Navian registered the evolved / last-evolution catalog entries as separate
 * discovered individuals, so the friend count and the park population grew.
 * Evolution is a transformation of the SAME individual: fold any discovered
 * evolved/lastevo entries back into the base individual's entry as its
 * current form (formStage), merging hearts by max() so nothing inflates,
 * and clear the form entries so they are no longer counted as individuals.
 * Idempotent: after folding, form entries are undiscovered and stay so.
 */
function migrateEvolutionForms(data: SaveData): boolean {
  let changed = false;
  for (const base of NAVIANS) {
    if (base.stage !== 'base') continue;
    const baseEntry = data.navians[base.id];
    if (!baseEntry) continue;
    let stage = baseEntry.formStage;
    for (const formStage of ['evolved', 'lastevo'] as const) {
      const form = getChainForm(base.chainId, formStage);
      if (!form) continue;
      const formEntry = data.navians[form.id];
      if (!formEntry || !formEntry.discovered) continue;
      if (formStage === 'lastevo') stage = 'lastevo';
      else if (!stage) stage = 'evolved';
      baseEntry.hearts = Math.max(baseEntry.hearts, formEntry.hearts);
      baseEntry.encounters += formEntry.encounters;
      if (!baseEntry.discovered) {
        baseEntry.discovered = true;
        baseEntry.firstMetDate = formEntry.firstMetDate || baseEntry.firstMetDate;
      }
      formEntry.discovered = false;
      formEntry.hearts = 0;
      formEntry.encounters = 0;
      formEntry.firstMetDate = '';
      changed = true;
    }
    // A base whose hearts already passed a threshold keeps that form.
    if (baseEntry.discovered && !stage) {
      if (baseEntry.hearts >= 12 && getChainForm(base.chainId, 'lastevo')) stage = 'lastevo';
      else if (baseEntry.hearts >= 5 && getChainForm(base.chainId, 'evolved')) stage = 'evolved';
    }
    if (stage && baseEntry.formStage !== stage) {
      baseEntry.formStage = stage;
      changed = true;
    }
  }
  return changed;
}

function todayStr(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function createDefaultSave(): SaveData {
  const buildings: Record<string, number> = {};
  for (const b of BUILDINGS) {
    buildings[b.id] = b.starterLevel;
  }
  const navians: Record<string, { discovered: boolean; encounters: number; hearts: number; firstMetDate: string }> = {};
  for (const n of NAVIANS) {
    navians[n.id] = {
      discovered: n.id === 'purun-little-magic-slime', // Starter friend living at Monster Playhouse!
      encounters: n.id === 'purun-little-magic-slime' ? 1 : 0,
      hearts: n.id === 'purun-little-magic-slime' ? 1 : 0,
      firstMetDate: n.id === 'purun-little-magic-slime' ? todayStr() : '',
    };
  }
  return {
    schemaVersion: 3,
    points: 35,
    glowingAcorns: 1,
    nightUnlocked: false,
    materials: {
      'forest-leaf': 1,
      'ruin-stone': 0,
      'workshop-gear': 0,
      'sky-feather': 0,
      'circus-star': 0,
      'sea-pearl': 0,
    },
    buildings,
    navians,
    records: {},
    badges: [],
    badgeDates: {},
    totalPlays: 0,
    selectedNavicharId: 'riku',
    parkTime: 'day',
    muted: false,
    missionProgress: {
      date: todayStr(),
      playsToday: 0,
      claimed: false,
    },
  };
}

export class SaveManager {
  private data: SaveData = createDefaultSave();
  private listeners: Array<() => void> = [];
  private unsubAutoSave: (() => void) | null = null;

  public getData(): SaveData {
    return this.data;
  }

  public onChange(fn: () => void): () => void {
    this.listeners.push(fn);
    return () => {
      this.listeners = this.listeners.filter((l) => l !== fn);
    };
  }

  private emit(): void {
    for (const fn of this.listeners) fn();
  }

  public async hydrate(): Promise<SaveData> {
    const def = createDefaultSave();
    const raw = await storageGet<Partial<SaveData> | null>(SAVE_KEY, null);
    const light = loadLightSettings();

    if (raw && typeof raw === 'object') {
      const mergedBuildings = { ...def.buildings, ...(raw.buildings || {}) };
      const mergedNavians = { ...def.navians };
      if (raw.navians && typeof raw.navians === 'object') {
        for (const k of Object.keys(mergedNavians)) {
          if (raw.navians[k]) {
            mergedNavians[k] = { ...mergedNavians[k], ...raw.navians[k] };
          }
        }
      }
      const mergedMaterials = { ...def.materials, ...(raw.materials || {}) };
      const mp = raw.missionProgress && raw.missionProgress.date === todayStr()
        ? raw.missionProgress
        : def.missionProgress;

      this.data = {
        ...def,
        ...raw,
        points: Number.isFinite(raw.points) ? Number(raw.points) : def.points,
        glowingAcorns: Number.isFinite(raw.glowingAcorns) ? Number(raw.glowingAcorns) : def.glowingAcorns,
        totalPlays: Number.isFinite(raw.totalPlays) ? Number(raw.totalPlays) : def.totalPlays,
        buildings: mergedBuildings,
        navians: mergedNavians,
        materials: mergedMaterials,
        records: raw.records && typeof raw.records === 'object' ? raw.records : {},
        badges: Array.isArray(raw.badges) ? raw.badges : [],
        badgeDates: raw.badgeDates && typeof raw.badgeDates === 'object' ? raw.badgeDates : {},
        missionProgress: mp,
      };
    }

    if (light) {
      if (typeof light.muted === 'boolean') this.data.muted = light.muted;
      if (typeof light.selectedNavicharId === 'string') this.data.selectedNavicharId = light.selectedNavicharId;
    }

    // v1 -> v2: carry playCounts of the 17 absorbed games into their
    // absorbing games (see ABSORBED_GAME_MIGRATION). Runs once via the
    // schemaVersion gate; the merge itself is idempotent.
    let migrated = false;
    if (!raw || typeof raw.schemaVersion !== 'number' || raw.schemaVersion < 2) {
      migrated = raw ? migrateAbsorbedGameRecords(this.data) : false;
      this.data.schemaVersion = 2;
    }

    // v2 -> v3: evolution is a transformation of the same individual.
    // Fold separately-discovered evolved/lastevo entries back into the
    // base individual's formStage (see migrateEvolutionForms).
    if (!raw || typeof raw.schemaVersion !== 'number' || raw.schemaVersion < 3) {
      if (raw && migrateEvolutionForms(this.data)) migrated = true;
      this.data.schemaVersion = 3;
    }

    // Retroactively unlock any newly added badges if existing records already qualify
    const newlyUnlocked = this.checkBadges();
    if (migrated || newlyUnlocked.length > 0) {
      this.persist();
    }

    this.unsubAutoSave = registerAutoSave(() => ({ [SAVE_KEY]: this.data }));
    this.emit();
    return this.data;
  }

  public async persist(): Promise<void> {
    saveLightSettings({
      muted: this.data.muted,
      selectedNavicharId: this.data.selectedNavicharId,
    });
    await storageSet(SAVE_KEY, this.data);
  }

  public setMuted(muted: boolean): void {
    this.data.muted = muted;
    this.persist();
    this.emit();
  }

  public setSelectedNavichar(id: string): void {
    this.data.selectedNavicharId = id;
    this.persist();
    this.emit();
  }

  public setParkTime(time: ParkTime): boolean {
    if (time === 'night' && !this.data.nightUnlocked) {
      this.data.nightUnlocked = true;
    }
    this.data.parkTime = time;
    this.checkBadges();
    this.persist();
    this.emit();
    return true;
  }

  /**
   * Evolution = the SAME individual changing form. This only advances the
   * base individual's formStage (hearts >= 5: evolved, >= 12: lastevo) and
   * NEVER marks the evolved/lastevo catalog entries as discovered, so the
   * friend count and park population do not grow. Returns the catalog ids
   * of the new forms purely so the UI can celebrate them.
   */
  private unlockEvolutionStages(chainId: string): string[] {
    const base = NAVIANS.find((n) => n.chainId === chainId && n.stage === 'base');
    if (!base) return [];
    const baseEntry = this.data.navians[base.id];
    if (!baseEntry || !baseEntry.discovered) return [];
    const target: 'evolved' | 'lastevo' | null =
      baseEntry.hearts >= 12 && getChainForm(chainId, 'lastevo')
        ? 'lastevo'
        : baseEntry.hearts >= 5 && getChainForm(chainId, 'evolved')
          ? 'evolved'
          : null;
    if (!target) return [];
    const rank = (s?: string): number => (s === 'lastevo' ? 2 : s === 'evolved' ? 1 : 0);
    if (rank(baseEntry.formStage) >= rank(target)) return [];
    baseEntry.formStage = target;
    const form = getChainForm(chainId, target);
    return form ? [form.id] : [];
  }

  /**
   * Tapping a Navian in the park is a friendly interaction only: the Navian
   * reacts (handled by the caller), and a first tap can still count as
   * meeting the individual — but tapping NEVER adds hearts. Hearts grow
   * only through game encounters and boss challenges.
   * Tapping an evolved form resolves to its base individual, so hearts and
   * discovery stay on the one individual.
   */
  public petNavian(navianId: string): { hearts: number; newlyEvolvedNavianIds: string[] } {
    const def = getNavianById(navianId);
    const individualId =
      def && (def.stage === 'evolved' || def.stage === 'lastevo') ? def.chainId : navianId;
    const entry = this.data.navians[individualId];
    if (!entry) return { hearts: 0, newlyEvolvedNavianIds: [] };
    if (!entry.discovered) {
      entry.discovered = true;
      entry.firstMetDate = todayStr();
      entry.encounters = Math.max(1, entry.encounters);
    }
    const individual = getNavianById(individualId);
    const newlyEvolvedNavianIds =
      individual?.stage === 'base' ? this.unlockEvolutionStages(individual.chainId) : [];
    this.checkBadges();
    this.persist();
    this.emit();
    return { hearts: entry.hearts, newlyEvolvedNavianIds };
  }

  public canBuild(buildingId: string): { ok: boolean; reason?: string; nextLevel: number; ptsCost: number; matCost: number } {
    const def = getBuildingById(buildingId);
    if (!def) return { ok: false, reason: 'みつかりません', nextLevel: 0, ptsCost: 0, matCost: 0 };
    const cur = this.data.buildings[buildingId] ?? 0;
    if (cur >= def.maxLevel) {
      return { ok: false, reason: 'さいだいレベル！', nextLevel: cur, ptsCost: 0, matCost: 0 };
    }
    const ptsCost = def.costPoints[cur] ?? 0;
    const matCost = def.costMaterial[cur] ?? 0;
    if (this.data.points < ptsCost) {
      return { ok: false, reason: `ポイントが足りないよ（あと ${ptsCost - this.data.points}）`, nextLevel: cur + 1, ptsCost, matCost };
    }
    if (def.materialId && matCost > 0) {
      const have = this.data.materials[def.materialId] ?? 0;
      if (have < matCost) {
        return { ok: false, reason: `ランド素材が足りないよ（あと ${matCost - have}）`, nextLevel: cur + 1, ptsCost, matCost };
      }
    }
    return { ok: true, nextLevel: cur + 1, ptsCost, matCost };
  }

  public buildOrUpgrade(buildingId: string): { ok: boolean; newLevel: number; newBadges: string[] } {
    const check = this.canBuild(buildingId);
    if (!check.ok) return { ok: false, newLevel: this.data.buildings[buildingId] ?? 0, newBadges: [] };
    const def = getBuildingById(buildingId)!;
    this.data.points -= check.ptsCost;
    if (def.materialId && check.matCost > 0) {
      this.data.materials[def.materialId] = Math.max(0, (this.data.materials[def.materialId] ?? 0) - check.matCost);
    }
    this.data.buildings[buildingId] = check.nextLevel;
    const newBadges = this.checkBadges();
    this.persist();
    this.emit();
    return { ok: true, newLevel: check.nextLevel, newBadges };
  }

  public claimDailyMission(): { ok: boolean; bonusPoints: number; bonusAcorns: number } {
    const mp = this.data.missionProgress;
    if (mp.date !== todayStr()) {
      mp.date = todayStr();
      mp.playsToday = 0;
      mp.claimed = false;
    }
    if (mp.playsToday >= 2 && !mp.claimed) {
      mp.claimed = true;
      this.data.points += 30;
      this.data.glowingAcorns += 2;
      this.persist();
      this.emit();
      return { ok: true, bonusPoints: 30, bonusAcorns: 2 };
    }
    return { ok: false, bonusPoints: 0, bonusAcorns: 0 };
  }

  public recordGameResult(
    gameId: string,
    level: number,
    practice: boolean,
    score: number,
    maxScore: number
  ): GameResult {
    const game = getGameById(gameId)!;
    const accuracy = maxScore > 0 ? Math.min(1, Math.max(0, score / maxScore)) : 1;

    // Rewards (practice gives smaller friendly participation reward)
    const levelMult = 1 + (level - 1) * 0.25;
    const pointsEarned = practice
      ? Math.max(5, Math.round(game.basePoints * 0.4))
      : Math.max(10, Math.round(game.basePoints * levelMult * (0.55 + 0.45 * accuracy)));

    const materialEarned = practice ? 1 : (accuracy >= 0.7 ? 2 : 1);
    const acornsEarned = practice ? 0 : (accuracy >= 0.8 ? 2 : 1);

    this.data.points += pointsEarned;
    this.data.materials[game.materialId] = (this.data.materials[game.materialId] ?? 0) + materialEarned;
    this.data.glowingAcorns += acornsEarned;
    this.data.totalPlays += 1;

    // Daily mission update
    if (this.data.missionProgress.date !== todayStr()) {
      this.data.missionProgress = { date: todayStr(), playsToday: 1, claimed: false };
    } else {
      this.data.missionProgress.playsToday += 1;
    }

    // Play record update
    const prev = this.data.records[gameId];
    const stars = accuracy >= 0.85 ? 3 : accuracy >= 0.55 ? 2 : 1;
    const isNewBest = !practice && (!prev || score > prev.bestScore || level > prev.bestLevel);
    const prevCleared = Array.isArray(prev?.clearedLevels) ? prev.clearedLevels : [];
    const nextCleared = !practice
      ? Array.from(new Set([...prevCleared, level])).sort((a, b) => a - b)
      : prevCleared;

    this.data.records[gameId] = {
      gameId,
      playCount: (prev?.playCount ?? 0) + 1,
      bestScore: practice ? (prev?.bestScore ?? 0) : Math.max(prev?.bestScore ?? 0, score),
      bestLevel: practice ? (prev?.bestLevel ?? 0) : Math.max(prev?.bestLevel ?? 0, level),
      lastPlayedDate: todayStr(),
      bestStars: practice ? prev?.bestStars : Math.max(prev?.bestStars ?? 0, stars),
      bestAccuracy: practice ? prev?.bestAccuracy : Math.max(prev?.bestAccuracy ?? 0, accuracy),
      clearedLevels: nextCleared,
    };

    // Navian Encounter! Prioritize undiscovered Navians from this land (bosses excluded)
    const landNavians = getEncounterNaviansByLand(game.landId);
    const undiscovered = landNavians.filter((n) => !this.data.navians[n.id]?.discovered);
    const chosen = undiscovered.length > 0
      ? undiscovered[Math.floor(Math.random() * undiscovered.length)]
      : landNavians[Math.floor(Math.random() * landNavians.length)];

    let isNewNavian = false;
    const newlyEvolvedNavianIds: string[] = [];
    if (chosen) {
      const entry = this.data.navians[chosen.id];
      if (!entry.discovered) {
        entry.discovered = true;
        entry.firstMetDate = todayStr();
        isNewNavian = true;
      }
      entry.encounters += 1;
      entry.hearts += 1;
      newlyEvolvedNavianIds.push(...this.unlockEvolutionStages(chosen.chainId));
    }

    const newBadges = this.checkBadges();
    this.persist();
    this.emit();

    return {
      gameId,
      level,
      practice,
      score,
      maxScore,
      accuracy,
      pointsEarned,
      materialId: game.materialId,
      materialEarned,
      acornsEarned,
      isNewBest,
      encounteredNavianId: chosen?.id ?? null,
      isNewNavian,
      newlyEvolvedNavianIds,
      newBadges,
    };
  }

  /**
   * Boss challenge result: play the boss's designated mini-game.
   * Accuracy >= 0.6 befriends the boss. No penalty for falling short —
   * the child can retry any time. Rewards mirror a normal play plus a boss bonus.
   */
  public recordBossResult(
    bossId: string,
    gameId: string,
    level: number,
    score: number,
    maxScore: number
  ): GameResult {
    const game = getGameById(gameId)!;
    const boss = getNavianById(bossId);
    const accuracy = maxScore > 0 ? Math.min(1, Math.max(0, score / maxScore)) : 1;
    const bossCleared = accuracy >= 0.6;

    const levelMult = 1 + (level - 1) * 0.25;
    let pointsEarned = Math.max(10, Math.round(game.basePoints * levelMult * (0.55 + 0.45 * accuracy)));
    const materialEarned = accuracy >= 0.7 ? 2 : 1;
    let acornsEarned = accuracy >= 0.8 ? 2 : 1;
    if (bossCleared) {
      pointsEarned += 40;
      acornsEarned += 1;
    }

    this.data.points += pointsEarned;
    this.data.materials[game.materialId] = (this.data.materials[game.materialId] ?? 0) + materialEarned;
    this.data.glowingAcorns += acornsEarned;
    this.data.totalPlays += 1;

    if (this.data.missionProgress.date !== todayStr()) {
      this.data.missionProgress = { date: todayStr(), playsToday: 1, claimed: false };
    } else {
      this.data.missionProgress.playsToday += 1;
    }

    const prev = this.data.records[gameId];
    const stars = accuracy >= 0.85 ? 3 : accuracy >= 0.55 ? 2 : 1;
    const isNewBest = !prev || score > prev.bestScore || level > prev.bestLevel;
    const prevCleared = Array.isArray(prev?.clearedLevels) ? prev.clearedLevels : [];
    const nextCleared = Array.from(new Set([...prevCleared, level])).sort((a, b) => a - b);
    this.data.records[gameId] = {
      gameId,
      playCount: (prev?.playCount ?? 0) + 1,
      bestScore: Math.max(prev?.bestScore ?? 0, score),
      bestLevel: Math.max(prev?.bestLevel ?? 0, level),
      lastPlayedDate: todayStr(),
      bestStars: Math.max(prev?.bestStars ?? 0, stars),
      bestAccuracy: Math.max(prev?.bestAccuracy ?? 0, accuracy),
      clearedLevels: nextCleared,
    };

    let isNewNavian = false;
    if (boss) {
      const entry = this.data.navians[boss.id];
      if (entry) {
        entry.encounters += 1;
        if (bossCleared) {
          if (!entry.discovered) {
            entry.discovered = true;
            entry.firstMetDate = todayStr();
            isNewNavian = true;
          }
          entry.hearts += 3;
        } else {
          entry.hearts += 1;
        }
      }
    }

    const newBadges = this.checkBadges();
    this.persist();
    this.emit();

    return {
      gameId,
      level,
      practice: false,
      score,
      maxScore,
      accuracy,
      pointsEarned,
      materialId: game.materialId,
      materialEarned,
      acornsEarned,
      isNewBest,
      encounteredNavianId: boss?.id ?? null,
      isNewNavian,
      newBadges,
      bossId: boss?.id ?? null,
      bossCleared,
    };
  }

  private checkBadges(): string[] {
    const earned: string[] = [];
    if (!this.data.badgeDates) {
      this.data.badgeDates = {};
    }
    const today = todayStr();
    for (const b of BADGES) {
      if (!this.data.badges.includes(b.id) && b.check(this.data)) {
        this.data.badges.push(b.id);
        if (!this.data.badgeDates[b.id]) {
          this.data.badgeDates[b.id] = today;
        }
        earned.push(b.id);
      }
    }
    return earned;
  }

  public getDiscoveredCount(): number {
    return NAVIANS.filter((n) => n.stage === 'base' && this.data.navians[n.id]?.discovered).length;
  }

  public getBaseNavianCount(): number {
    return NAVIANS.filter((n) => n.stage === 'base').length;
  }

  /** Individuals (not forms) that have evolved at least once. */
  public getEvolvedNavianCount(): number {
    return NAVIANS.filter(
      (n) => n.stage === 'base' && this.data.navians[n.id]?.formStage
    ).length;
  }

  public getBossDiscoveredCount(): number {
    return NAVIANS.filter((n) => n.stage === 'boss' && this.data.navians[n.id]?.discovered).length;
  }

  public getBuiltCount(): number {
    return Object.values(this.data.buildings).filter((lv) => lv >= 1).length;
  }

  public destroy(): void {
    if (this.unsubAutoSave) this.unsubAutoSave();
  }
}
