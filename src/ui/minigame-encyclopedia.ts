import { audio } from '../audio';
import { BADGES } from '../data/badges';
import { getNavicharById } from '../data/characters';
import { GAMES, getGameById } from '../data/games';
import { getLand, LANDS } from '../data/lands';
import { GameDef, GamePlayRecord, LandId, SaveData } from '../types';

export type MiniGameEncyclopediaTab = 'games' | 'badges';
export type MiniGameLandFilter = 'all' | Exclude<LandId, 'plaza'>;
export type BadgeFilter = 'all' | 'unlocked' | 'locked';

export interface MiniGameEncyclopediaState {
  tab: MiniGameEncyclopediaTab;
  landFilter: MiniGameLandFilter;
  badgeFilter: BadgeFilter;
  detailGameId: string | null;
}

export interface MiniGameEncyclopediaCallbacks {
  onClose: () => void;
  onOpenNavianEncyclopedia: () => void;
  onOpenGameSelect: (gameId: string) => void;
  onQuickStartGame: (gameId: string, level: number) => void;
  onChangeState: () => void;
}

const LAND_ICONS: Record<Exclude<LandId, 'plaza'>, string> = {
  mitsukeru: '🌲',
  oboeru: '🏛️',
  hirameki: '⚙️',
  ugokasu: '🏝️',
  kirikae: '🎪',
  oto: '🐚',
};

function computeGameStars(rec?: GamePlayRecord): number {
  if (!rec) return 0;
  if (typeof rec.bestStars === 'number' && rec.bestStars > 0) {
    return Math.min(3, Math.max(0, rec.bestStars));
  }
  // Fallback for legacy saves that predate bestStars
  if (rec.bestLevel >= 4) return 3;
  if (rec.bestLevel >= 2) return 2;
  if (rec.bestLevel >= 1 || rec.bestScore > 0) return 1;
  return 0;
}

function getClearedLevelsSet(rec?: GamePlayRecord): Set<number> {
  const set = new Set<number>();
  if (!rec) return set;
  if (Array.isArray(rec.clearedLevels)) {
    for (const lv of rec.clearedLevels) {
      if (lv >= 1 && lv <= 5) set.add(lv);
    }
  }
  // Ensure legacy saves at least reflect bestLevel
  if (rec.bestLevel >= 1 && set.size === 0) {
    for (let lv = 1; lv <= Math.min(5, rec.bestLevel); lv++) {
      set.add(lv);
    }
  }
  return set;
}

function renderStarsHtml(stars: number): string {
  return [1, 2, 3]
    .map((idx) =>
      idx <= stars
        ? '<span class="mge-star is-earned" aria-hidden="true">⭐</span>'
        : '<span class="mge-star is-empty" aria-hidden="true">☆</span>'
    )
    .join('');
}

function renderGameBadgesHtml(rec?: GamePlayRecord, stars = 0): string {
  if (!rec || rec.playCount === 0) {
    return '<span class="mge-mini-badge is-muted">🌱 まだ遊んでいないよ</span>';
  }
  const chips: string[] = [];
  if (rec.bestLevel >= 5) {
    chips.push('<span class="mge-mini-badge is-crown">👑 Lv.5 制覇</span>');
  } else if (rec.bestLevel >= 1) {
    chips.push(`<span class="mge-mini-badge is-clear">✅ クリア済み</span>`);
  } else {
    chips.push('<span class="mge-mini-badge is-practice">🌱 れんしゅう済み</span>');
  }
  if (stars >= 3) {
    chips.push('<span class="mge-mini-badge is-star">🌟 スター3</span>');
  }
  if (rec.playCount >= 5) {
    chips.push('<span class="mge-mini-badge is-fan">🔥 やりこみ</span>');
  }
  return chips.join('');
}

function renderGameDetail(
  game: GameDef,
  save: SaveData
): string {
  const land = getLand(game.landId);
  const landIcon = LAND_ICONS[game.landId];
  const rec = save.records[game.id];
  const stars = computeGameStars(rec);
  const clearedSet = getClearedLevelsSet(rec);
  const guide = getNavicharById(save.selectedNavicharId);
  const matLand = LANDS.find((l) => l.materialId === game.materialId);
  const matIcon = matLand?.materialIcon ?? '✨';
  const matName = matLand?.materialName ?? '素材';
  const suggestedLv = rec && rec.bestLevel > 0 ? Math.min(5, rec.bestLevel) : 1;

  const levelsHtml = [1, 2, 3, 4, 5]
    .map((lv) => {
      const isCleared = clearedSet.has(lv);
      return `
        <div class="mge-detail-lv-row${isCleared ? ' is-cleared' : ''}">
          <div class="mge-detail-lv-badge">Lv.${lv}</div>
          <div class="mge-detail-lv-desc">${game.difficultyDescs[lv - 1]}</div>
          <div class="mge-detail-lv-state">
            ${isCleared ? '<span class="mge-lv-cleared-pill">✅ クリア</span>' : '<span class="mge-lv-todo-pill">未挑戦</span>'}
          </div>
        </div>
      `;
    })
    .join('');

  return `
    <div class="mge-detail-view">
      <div class="mge-detail-nav">
        <button type="button" class="btn btn-cream btn-sm" id="btn-mge-detail-back">← ミニゲーム一覧へもどる</button>
        <div class="mge-detail-tags">
          <span class="mge-land-pill" style="background:${land.color};">${landIcon} ${land.name}</span>
          <span class="mge-domain-pill">${game.domain}</span>
          ${game.selectionNo ? `<span class="sel-badge">No.${game.selectionNo}</span>` : ''}
          <button type="button" class="btn btn-emerald btn-sm" id="btn-mge-detail-top-play" data-game-id="${game.id}">▶ このゲームであそぶ</button>
        </div>
      </div>

      <div class="mge-detail-hero">
        <div class="mge-detail-title-row">
          <h3>🎮 ${game.name}</h3>
          <div class="mge-stars-wrap" aria-label="獲得スター ${stars} / 3">${renderStarsHtml(stars)}</div>
        </div>
        <p class="mge-detail-sub">${game.description}</p>
        <div class="mge-card-badges-row">${renderGameBadgesHtml(rec, stars)}</div>
      </div>

      <div class="mge-detail-stats-grid">
        <div class="mge-detail-stat">
          <span class="mge-stat-label">プレイ回数</span>
          <span class="mge-stat-value">${rec?.playCount ?? 0} 回</span>
        </div>
        <div class="mge-detail-stat">
          <span class="mge-stat-label">ハイスコア</span>
          <span class="mge-stat-value">${rec && rec.bestScore > 0 ? `${rec.bestScore} 点` : '—'}</span>
        </div>
        <div class="mge-detail-stat">
          <span class="mge-stat-label">最高クリア難易度</span>
          <span class="mge-stat-value">${rec && rec.bestLevel > 0 ? `Lv.${rec.bestLevel} / 5` : '未クリア'}</span>
        </div>
        <div class="mge-detail-stat">
          <span class="mge-stat-label">さいごに遊んだ日</span>
          <span class="mge-stat-value">${rec?.lastPlayedDate || 'まだ'}</span>
        </div>
      </div>

      <div class="mge-detail-guide">
        <img src="${guide.uiIcon}" alt="${guide.name}" class="mge-detail-guide-img">
        <div>
          <div class="mge-detail-guide-title">${guide.name}からのあそび方メモ</div>
          <div class="mge-detail-guide-text">${game.howToPlay}</div>
          <div class="mge-detail-reward-line">もらえる素材：${matIcon} ${matName}・⭐パークP・🪙ナビコイン</div>
        </div>
      </div>

      <div class="mge-detail-levels">
        <div class="mge-detail-sec-title">🌟 難易度ごとのチャレンジ（Lv.1〜5）</div>
        <div class="mge-detail-lv-list">${levelsHtml}</div>
      </div>

      <div class="mge-detail-adult-note">
        <strong>📘 おとなの方向けメモ：</strong>${game.adultNote}
      </div>

      <div class="mge-detail-actions">
        <button type="button" class="btn btn-sky" id="btn-mge-detail-select" data-game-id="${game.id}">
          🎚️ 難易度をえらんで遊ぶ
        </button>
        <button type="button" class="btn btn-emerald" id="btn-mge-detail-quick" data-game-id="${game.id}" data-lv="${suggestedLv}">
          ▶ Lv.${suggestedLv}ですぐ遊ぶ！
        </button>
      </div>
    </div>
  `;
}

function renderGamesTab(
  save: SaveData,
  state: MiniGameEncyclopediaState
): string {
  const parkLands = LANDS.filter((l): l is typeof l & { id: Exclude<LandId, 'plaza'> } => l.id !== 'plaza');

  const landFilterPills = parkLands
    .map((land) => {
      const landGames = GAMES.filter((g) => g.landId === land.id);
      const clearedInLand = landGames.filter((g) => {
        const r = save.records[g.id];
        return r && (r.bestLevel > 0 || r.playCount > 0);
      }).length;
      const isActive = state.landFilter === land.id;
      const style = isActive
        ? `background:${land.color};border-color:${land.color};color:#fff;`
        : `border-color:${land.color}55;`;
      return `
        <button type="button" class="mge-filter-pill${isActive ? ' active' : ''}" data-land-filter="${land.id}" style="${style}">
          <span>${LAND_ICONS[land.id]} ${land.name}</span>
          <span class="mge-filter-count">${clearedInLand}/${landGames.length}</span>
        </button>
      `;
    })
    .join('');

  const filteredGames =
    state.landFilter === 'all'
      ? GAMES
      : GAMES.filter((g) => g.landId === state.landFilter);

  const cardsHtml = filteredGames
    .map((g) => {
      const land = getLand(g.landId);
      const landIcon = LAND_ICONS[g.landId];
      const rec = save.records[g.id];
      const hasPlayed = Boolean(rec && rec.playCount > 0);
      const isCleared = Boolean(rec && rec.bestLevel > 0);
      const stars = computeGameStars(rec);
      const clearedSet = getClearedLevelsSet(rec);

      const levelPipsHtml = [1, 2, 3, 4, 5]
        .map((lv) => {
          const done = clearedSet.has(lv);
          return `<span class="mge-lv-pip${done ? ' is-done' : ''}" title="Lv.${lv}${done ? ' クリア済み' : ''}">Lv.${lv}</span>`;
        })
        .join('');

      return `
        <article class="mge-game-card${hasPlayed ? ' is-played' : ' is-unplayed'}" data-mg-detail="${g.id}" tabindex="0" role="button" aria-label="${g.name}の詳細を見る">
          <div class="mge-card-tags">
            <span class="mge-land-pill" style="background:${land.color};">${landIcon} ${land.name}</span>
            <span class="mge-domain-pill">${g.domain}</span>
            ${g.selectionNo ? `<span class="sel-badge">No.${g.selectionNo}</span>` : ''}
          </div>

          <div class="mge-card-title-row">
            <div class="mge-card-name">🎮 ${g.name}</div>
            <div class="mge-stars-wrap" title="獲得スター ${stars}/3">${renderStarsHtml(stars)}</div>
          </div>

          <div class="mge-card-desc">${g.description}</div>

          <div class="mge-card-metrics">
            <div class="mge-metric">
              <span class="mge-metric-label">プレイ回数</span>
              <span class="mge-metric-val">${rec?.playCount ?? 0} 回</span>
            </div>
            <div class="mge-metric">
              <span class="mge-metric-label">ハイスコア</span>
              <span class="mge-metric-val">${rec && rec.bestScore > 0 ? `${rec.bestScore} 点` : '—'}</span>
            </div>
            <div class="mge-metric">
              <span class="mge-metric-label">クリア難易度</span>
              <span class="mge-metric-val">${isCleared ? `Lv.${rec!.bestLevel}` : '未クリア'}</span>
            </div>
          </div>

          <div class="mge-lv-pips-row">${levelPipsHtml}</div>

          <div class="mge-card-footer">
            <div class="mge-card-badges-row">${renderGameBadgesHtml(rec, stars)}</div>
            <button type="button" class="btn btn-emerald btn-sm mge-play-btn" data-mg-play="${g.id}">▶ あそぶ</button>
          </div>
        </article>
      `;
    })
    .join('');

  return `
    <div class="mge-filter-bar" role="group" aria-label="ランドで絞り込み">
      <button type="button" class="mge-filter-pill${state.landFilter === 'all' ? ' active is-all' : ''}" data-land-filter="all">
        <span>🌈 すべて</span>
        <span class="mge-filter-count">${GAMES.length}</span>
      </button>
      ${landFilterPills}
    </div>
    <div class="mge-games-grid">
      ${cardsHtml}
    </div>
  `;
}

function renderBadgesTab(save: SaveData, state: MiniGameEncyclopediaState): string {
  const unlockedCount = BADGES.filter((b) => save.badges.includes(b.id)).length;
  const lockedCount = BADGES.length - unlockedCount;
  const pct = Math.round((unlockedCount / BADGES.length) * 100);

  const visibleBadges = BADGES.filter((b) => {
    const got = save.badges.includes(b.id);
    if (state.badgeFilter === 'unlocked') return got;
    if (state.badgeFilter === 'locked') return !got;
    return true;
  });

  const badgeCardsHtml = visibleBadges
    .map((b) => {
      const got = save.badges.includes(b.id);
      const unlockDate = save.badgeDates?.[b.id];
      return `
        <div class="mge-badge-card${got ? ' is-unlocked' : ' is-locked'}">
          <div class="mge-badge-top">
            <div class="mge-badge-icon">${got ? b.icon : '🔒'}</div>
            <span class="mge-badge-status ${got ? 'is-unlocked' : 'is-locked'}">
              ${got ? '✨ 獲得済み' : '未獲得'}
            </span>
          </div>
          <div class="mge-badge-name">${b.name}</div>
          ${
            got
              ? `
                <div class="mge-badge-cond">${b.description}</div>
                <div class="mge-badge-date">🗓️ 獲得日：${unlockDate || 'これまでにあつめたよ'}</div>
              `
              : `
                <div class="mge-badge-hint">💡 ヒント：${b.hint}</div>
              `
          }
        </div>
      `;
    })
    .join('');

  return `
    <div class="mge-badges-banner">
      <div class="mge-badges-banner-top">
        <span>🏅 集めたバッジ：<strong>${unlockedCount} / ${BADGES.length} 個</strong>（${pct}%）</span>
        <div class="mge-badge-filters">
          <button type="button" class="mge-filter-pill${state.badgeFilter === 'all' ? ' active is-all' : ''}" data-badge-filter="all">すべて (${BADGES.length})</button>
          <button type="button" class="mge-filter-pill${state.badgeFilter === 'unlocked' ? ' active is-all' : ''}" data-badge-filter="unlocked">✨ 獲得済み (${unlockedCount})</button>
          <button type="button" class="mge-filter-pill${state.badgeFilter === 'locked' ? ' active is-all' : ''}" data-badge-filter="locked">🔒 未獲得 (${lockedCount})</button>
        </div>
      </div>
      <div class="mge-progress-track">
        <div class="mge-progress-fill" style="width:${pct}%;"></div>
      </div>
    </div>
    <div class="mge-badges-grid">
      ${badgeCardsHtml || '<div class="mge-empty-msg">この条件のバッジはまだありません。</div>'}
    </div>
  `;
}

export function renderMiniGameEncyclopediaModal(
  root: HTMLElement,
  save: SaveData,
  state: MiniGameEncyclopediaState,
  callbacks: MiniGameEncyclopediaCallbacks
): void {
  const clearedGamesCount = GAMES.filter((g) => {
    const r = save.records[g.id];
    return r && r.bestLevel > 0;
  }).length;
  const playedGamesCount = GAMES.filter((g) => {
    const r = save.records[g.id];
    return r && r.playCount > 0;
  }).length;
  const recordPlaysSum = Object.values(save.records).reduce((sum, r) => sum + (r.playCount || 0), 0);
  const totalPlays = Math.max(save.totalPlays || 0, recordPlaysSum);
  const totalStars = GAMES.reduce((sum, g) => sum + computeGameStars(save.records[g.id]), 0);
  const earnedBadgesCount = save.badges.length;
  const badgePercent = Math.round((earnedBadgesCount / BADGES.length) * 100);

  const detailGame = state.detailGameId ? getGameById(state.detailGameId) : undefined;
  let bodyContent = '';
  if (detailGame) {
    bodyContent = renderGameDetail(detailGame, save);
  } else if (state.tab === 'badges') {
    bodyContent = renderBadgesTab(save, state);
  } else {
    bodyContent = renderGamesTab(save, state);
  }

  const clearedSubText =
    playedGamesCount > clearedGamesCount
      ? `れんしゅう含む ${playedGamesCount}種類プレイ`
      : clearedGamesCount >= GAMES.length
        ? '全ゲームクリアおめでとう！🎉'
        : `コンプリートまであと ${GAMES.length - clearedGamesCount}種類`;

  root.innerHTML = `
    <div class="modal-backdrop">
      <div class="panel modal-panel mge-modal-panel">
        <div class="modal-header mge-header">
          <div>
            <h2>📚 ミニゲーム図鑑</h2>
            <div class="mge-header-sub">これまでに遊んだミニゲームのハイスコア・プレイ回数・バッジの記録だよ！</div>
          </div>
          <div class="mge-header-actions">
            <button type="button" class="btn btn-gold btn-sm" id="btn-mge-to-navian">🐾 ナビアン図鑑へ</button>
            <button type="button" class="btn btn-cream btn-sm" id="btn-close-mg-encyc">✕ とじる</button>
          </div>
        </div>

        <div class="modal-body mge-body">
          <div class="mge-summary-grid" aria-label="全体のきろく">
            <div class="mge-summary-card is-games">
              <div class="mge-summary-icon">🎮</div>
              <div>
                <div class="mge-summary-label">クリアしたゲーム</div>
                <div class="mge-summary-val">${clearedGamesCount} <span class="mge-summary-unit">/ ${GAMES.length} 種類</span></div>
                <div class="mge-summary-sub">${clearedSubText}</div>
              </div>
            </div>
            <div class="mge-summary-card is-plays">
              <div class="mge-summary-icon">🕹️</div>
              <div>
                <div class="mge-summary-label">そうプレイ回数</div>
                <div class="mge-summary-val">${totalPlays} <span class="mge-summary-unit">回</span></div>
                <div class="mge-summary-sub">⭐ スター合計 ${totalStars} / ${GAMES.length * 3}</div>
              </div>
            </div>
            <div class="mge-summary-card is-badges">
              <div class="mge-summary-icon">🏅</div>
              <div>
                <div class="mge-summary-label">集めたバッジ</div>
                <div class="mge-summary-val">${earnedBadgesCount} <span class="mge-summary-unit">/ ${BADGES.length} 個</span></div>
                <div class="mge-summary-sub">バッジ達成率 ${badgePercent}%</div>
              </div>
            </div>
          </div>

          <div class="tabs-bar mge-tabs-bar">
            <button type="button" class="tab-btn${state.tab === 'games' && !detailGame ? ' active' : ''}" data-mge-tab="games">
              🎮 ミニゲーム一覧 (${GAMES.length})
            </button>
            <button type="button" class="tab-btn${state.tab === 'badges' && !detailGame ? ' active' : ''}" data-mge-tab="badges">
              🏅 集めたバッジ (${earnedBadgesCount}/${BADGES.length})
            </button>
          </div>

          ${bodyContent}
        </div>
      </div>
    </div>
  `;

  // Bind header & modal close events
  root.querySelector('#btn-close-mg-encyc')?.addEventListener('click', () => {
    audio.playPop();
    state.detailGameId = null;
    callbacks.onClose();
  });

  root.querySelector('#btn-mge-to-navian')?.addEventListener('click', () => {
    audio.playPop();
    state.detailGameId = null;
    callbacks.onOpenNavianEncyclopedia();
  });

  // Tab switching
  root.querySelectorAll('[data-mge-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      audio.playPop();
      state.tab = btn.getAttribute('data-mge-tab') as MiniGameEncyclopediaTab;
      state.detailGameId = null;
      callbacks.onChangeState();
    });
  });

  // Land filters
  root.querySelectorAll('[data-land-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      audio.playPop();
      state.landFilter = btn.getAttribute('data-land-filter') as MiniGameLandFilter;
      callbacks.onChangeState();
    });
  });

  // Badge filters
  root.querySelectorAll('[data-badge-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      audio.playPop();
      state.badgeFilter = btn.getAttribute('data-badge-filter') as BadgeFilter;
      callbacks.onChangeState();
    });
  });

  // Direct play button on cards
  root.querySelectorAll('[data-mg-play]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      audio.playPop();
      const gid = btn.getAttribute('data-mg-play')!;
      state.detailGameId = null;
      callbacks.onOpenGameSelect(gid);
    });
  });

  // Card click -> detail view
  root.querySelectorAll('[data-mg-detail]').forEach((card) => {
    const openDetail = () => {
      audio.playPop();
      state.detailGameId = card.getAttribute('data-mg-detail');
      callbacks.onChangeState();
    };
    card.addEventListener('click', openDetail);
    card.addEventListener('keydown', (e) => {
      const ke = e as KeyboardEvent;
      if (ke.key === 'Enter' || ke.key === ' ') {
        ke.preventDefault();
        openDetail();
      }
    });
  });

  // Detail view events
  root.querySelector('#btn-mge-detail-back')?.addEventListener('click', () => {
    audio.playPop();
    state.detailGameId = null;
    callbacks.onChangeState();
  });

  root.querySelector('#btn-mge-detail-select')?.addEventListener('click', (e) => {
    audio.playPop();
    const gid = (e.currentTarget as HTMLElement).getAttribute('data-game-id')!;
    state.detailGameId = null;
    callbacks.onOpenGameSelect(gid);
  });

  root.querySelector('#btn-mge-detail-top-play')?.addEventListener('click', (e) => {
    audio.playPop();
    const gid = (e.currentTarget as HTMLElement).getAttribute('data-game-id')!;
    state.detailGameId = null;
    callbacks.onOpenGameSelect(gid);
  });

  root.querySelector('#btn-mge-detail-quick')?.addEventListener('click', (e) => {
    audio.unlock();
    audio.playPop();
    const el = e.currentTarget as HTMLElement;
    const gid = el.getAttribute('data-game-id')!;
    const lv = Number(el.getAttribute('data-lv')) || 1;
    state.detailGameId = null;
    callbacks.onQuickStartGame(gid, lv);
  });
}
