import { audio } from '../audio';
import { NAVIANS } from '../data/monsters';
import { NavianDef } from '../types';
import { getNaviansForMiniGame, MiniGameCallbacks, MiniGameInstance, renderNavianCheerChip, spawnRoundBurst, spawnTapSparkle } from './minigame-runner';

interface PairCardDef {
  id: string;
  emoji: string;
  name: string;
  uiIcon: string;
  tint: string;
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

const PASTEL_TINTS = ['#e8f8ed', '#fff3d6', '#e6f4ff', '#fce8f2', '#efeaff', '#fff0e0', '#e3f9f5', '#f5f0ff'];

export function startRunePairs(
  container: HTMLElement,
  level: number,
  practice: boolean,
  cb: MiniGameCallbacks
): MiniGameInstance {
  let destroyed = false;
  const timers: number[] = [];

  const configs = [
    { cols: 3, pairs: 3, similar: false },
    { cols: 4, pairs: 4, similar: false },
    { cols: 4, pairs: 6, similar: false },
    { cols: 4, pairs: 8, similar: false },
    { cols: 4, pairs: 8, similar: true },
  ];
  const cfg = practice
    ? { cols: 3, pairs: 3, similar: false }
    : configs[Math.min(4, Math.max(0, level - 1))];

  const toCard = (n: NavianDef, tint: string): PairCardDef => ({
    id: n.id,
    emoji: n.emoji,
    uiIcon: n.uiIcon,
    name: n.name,
    tint,
  });

  // In Lv.5 similar mode, group woodland/cute animal pairs with matching warm stone tints
  const chosen: PairCardDef[] = cfg.similar
    ? NAVIANS.slice(0, cfg.pairs).map((n) => toCard(n, '#f9eed6'))
    : shuffle(NAVIANS)
        .slice(0, cfg.pairs)
        .map((n, i) => toCard(n, PASTEL_TINTS[i % PASTEL_TINTS.length]));

  const deck = shuffle([...chosen, ...chosen]);

  const guide = getNaviansForMiniGame('oboeru')[0];
  let matchedPairs = 0;
  let tries = 0;
  let firstIdx: number | null = null;
  let busy = false;
  const matched = new Array<boolean>(deck.length).fill(false);

  const schedule = (fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      if (!destroyed) fn();
    }, ms);
    timers.push(id);
  };

  const updateStatus = () => {
    cb.onStatus(`ペア：${matchedPairs} / ${cfg.pairs} ｜ めくった回数：${tries}`);
  };
  updateStatus();

  container.innerHTML = `
    <div class="mg-prompt-banner">石板を2枚めくって おなじナビアンのペアをそろえよう！</div>
    ${renderNavianCheerChip(guide, 'おなじナビアンがどこにいるか おぼえてね！', 'rp-navian')}
    <div class="rune-grid rp-grid" style="grid-template-columns: repeat(${cfg.cols}, 1fr);--cols:${cfg.cols};--rows:${Math.ceil((cfg.pairs * 2) / cfg.cols)};"></div>
    <div class="mg-feedback" id="rp-fb">どの石板からめくる？</div>
  `;

  const gridEl = container.querySelector('.rp-grid') as HTMLElement;
  const fbEl = container.querySelector('#rp-fb') as HTMLElement;
  const tiles: HTMLButtonElement[] = [];

  function showBack(btn: HTMLButtonElement) {
    btn.classList.remove('lit', 'ok');
    btn.style.background = '';
    btn.innerHTML = `<span style="font-size:26px;color:#8c6a32;">✦</span>`;
  }

  function showFront(btn: HTMLButtonElement, card: PairCardDef, isOk = false) {
    btn.classList.toggle('lit', !isOk);
    btn.classList.toggle('ok', isOk);
    btn.style.background = isOk ? '' : card.tint;
    const emojiSize = cfg.pairs >= 8 ? 32 : 38;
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
        fbEl.textContent = `${card.emoji} ${card.name}が出たよ！もう1枚めくってみよう！`;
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
          matchedPairs >= cfg.pairs
            ? `${card.emoji} ぜんぶのペアがそろったよ！✨`
            : `${card.emoji} ${card.name}ペアせいりつ！すごいね♪`;
        fbEl.style.color = '#2a8551';

        if (matchedPairs >= cfg.pairs) {
          spawnRoundBurst(container, card.emoji);
          const maxScore = cfg.pairs * 15;
          const extraTries = Math.max(0, tries - cfg.pairs);
          const score = Math.max(cfg.pairs * 7, maxScore - extraTries * 3);
          schedule(() => cb.onComplete(score, maxScore), 720);
        }
      } else {
        busy = true;
        fbEl.textContent = 'おしい！ナビアンの場所をおぼえておこう♪';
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

  return {
    destroy() {
      destroyed = true;
      timers.forEach((id) => clearTimeout(id));
    },
  };
}
