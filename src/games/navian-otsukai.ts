import { audio } from '../audio';
import { NAVIANS } from '../data/monsters';
import { MiniGameCallbacks, MiniGameInstance, spawnRoundBurst, spawnTapSparkle } from './minigame-runner';
import { renderNavianSvg } from './navian-svg';

interface ErrandItem {
  id: string;
  name: string;
  emoji: string;
  bg: string;
}

const ITEMS: ErrandItem[] = [
  { id: 'red-berry', name: '赤い実', emoji: '🍓', bg: '#ffe3e3' },
  { id: 'blue-flower', name: '青い花', emoji: '💠', bg: '#dff0ff' },
  { id: 'star-stone', name: '星の石', emoji: '⭐', bg: '#fff5cc' },
  { id: 'gold-acorn', name: 'どんぐり', emoji: '🌰', bg: '#f5e4d0' },
  { id: 'green-leaf', name: '緑の葉', emoji: '🍃', bg: '#dff7e6' },
  { id: 'pink-shell', name: 'ピンクの貝', emoji: '🐚', bg: '#ffe0f0' },
];

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function startNavianOtsukai(
  container: HTMLElement,
  level: number,
  practice: boolean,
  cb: MiniGameCallbacks
): MiniGameInstance {
  let destroyed = false;
  const timers: number[] = [];

  const configs = [
    { itemKinds: 1, maxQty: 2, hideOrder: false, fieldCount: 8, rounds: 3 },
    { itemKinds: 2, maxQty: 2, hideOrder: false, fieldCount: 10, rounds: 3 },
    { itemKinds: 2, maxQty: 2, hideOrder: true, fieldCount: 12, rounds: 4 },
    { itemKinds: 3, maxQty: 2, hideOrder: true, fieldCount: 12, rounds: 4 },
    { itemKinds: 3, maxQty: 3, hideOrder: true, fieldCount: 15, rounds: 4 },
  ];
  const cfg = practice
    ? { itemKinds: 1, maxQty: 2, hideOrder: false, fieldCount: 8, rounds: 2 }
    : configs[Math.min(4, Math.max(0, level - 1))];

  let round = 0;
  let score = 0;
  let mistakes = 0;
  const maxScore = cfg.rounds * 25;

  const schedule = (fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      if (!destroyed) fn();
    }, ms);
    timers.push(id);
  };

  function startRound() {
    cb.onStatus(`だい ${round + 1} もん / ${cfg.rounds}`);
    const requester = NAVIANS.filter((n) => n.traits.specialty === 'おつかい' || n.landId === 'oboeru')[
      round % 4
    ] ?? NAVIANS[0];

    const chosenItems = shuffle(ITEMS).slice(0, cfg.itemKinds);
    const order = chosenItems.map((item, i) => ({
      item,
      qty: i === 0 ? Math.min(cfg.maxQty, 1 + Math.floor(Math.random() * cfg.maxQty)) : 1 + Math.floor(Math.random() * Math.min(2, cfg.maxQty)),
    }));
    const orderText = order.map((o) => `${o.item.emoji}${o.item.name}を ${o.qty}こ`).join('、');

    // Phase 1: Show the Navian's errand request clearly
    const showRequestPhase = () => {
      audio.playNavianCry(requester.traits.soundType);
      container.innerHTML = `
        <div class="ot-request-card">
          <div class="ot-navian-wrap">
            ${renderNavianSvg(requester.traits, { size: 112, anim: 'bounce' })}
            <div class="ot-navian-name">${requester.name}のおねがい</div>
          </div>
          <div class="ot-speech-bubble">
            <div style="font-size:14px;color:#7a5c44;margin-bottom:8px;">「これを あつめてきてほしいな！」</div>
            <div class="ot-order-chips">
              ${order
                .map(
                  (o) => `
                <div class="ot-order-chip" style="background:${o.item.bg};">
                  <span style="font-size:28px;">${o.item.emoji}</span>
                  <span><strong>${o.item.name}</strong> × ${o.qty}こ</span>
                </div>
              `
                )
                .join('')}
            </div>
            ${
              cfg.hideOrder
                ? `<div style="font-size:12.5px;color:#b8660b;margin-top:8px;">🧠 しっかりおぼえたら出発しよう！（わすれたら「メモを見る」もOK）</div>`
                : `<div style="font-size:12.5px;color:#2a7549;margin-top:8px;">📝 おねがいを見ながらゆっくり集められるよ！</div>`
            }
          </div>
          <button type="button" class="btn btn-emerald btn-lg" id="ot-go">🧺 おつかいへ出発！</button>
        </div>
      `;

      container.querySelector('#ot-go')?.addEventListener('click', () => {
        audio.playPop();
        showCollectPhase();
      });
    };

    // Phase 2: Collect items from the field
    const showCollectPhase = () => {
      const fieldItems: ErrandItem[] = [];
      order.forEach((o) => {
        for (let k = 0; k < o.qty + 1; k++) {
          fieldItems.push(o.item);
        }
      });
      const decoys = ITEMS.filter((it) => !order.some((o) => o.item.id === it.id));
      while (fieldItems.length < cfg.fieldCount) {
        fieldItems.push(decoys[Math.floor(Math.random() * decoys.length)] ?? ITEMS[0]);
      }
      const board = shuffle(fieldItems);

      const collected: Record<string, number> = {};
      let peekVisible = !cfg.hideOrder;
      let locked = false;
      const cols = cfg.fieldCount >= 12 ? 4 : 4;

      const renderMemoHtml = () =>
        peekVisible
          ? order.map((o) => `<span class="ot-mini-chip" style="background:${o.item.bg};">${o.item.emoji}${o.item.name}×${o.qty}</span>`).join('')
          : `<span style="color:#7a5c44;font-size:13px;">🧠 おぼえた内容を思いだして集めよう！</span>`;

      container.innerHTML = `
        <div class="mg-prompt-banner ot-top-bar">
          <div id="ot-memo-area" style="display:flex;flex-wrap:wrap;gap:6px;align-items:center;">${renderMemoHtml()}</div>
          ${
            cfg.hideOrder
              ? `<button type="button" class="btn btn-cream btn-sm" id="ot-peek">📝 メモをちらっと見る</button>`
              : ''
          }
        </div>
        <div class="ot-basket-bar" id="ot-basket">🧺 かごの中：まだからっぽ</div>
        <div class="ot-field-grid" style="grid-template-columns: repeat(${cols}, 1fr);" id="ot-field"></div>
        <div style="margin-top:10px;display:flex;gap:10px;justify-content:center;">
          <button type="button" class="btn btn-emerald" id="ot-deliver">🎁 ${requester.name}にわたす！</button>
        </div>
        <div class="mg-feedback" id="ot-fb">タップして かごに入れよう！（もう1回タップでもどせるよ）</div>
      `;

      const fieldEl = container.querySelector('#ot-field') as HTMLElement;
      const basketEl = container.querySelector('#ot-basket') as HTMLElement;
      const fbEl = container.querySelector('#ot-fb') as HTMLElement;
      const memoEl = container.querySelector('#ot-memo-area') as HTMLElement;

      const updateBasket = () => {
        const entries = Object.entries(collected).filter(([, c]) => c > 0);
        if (entries.length === 0) {
          basketEl.textContent = '🧺 かごの中：まだからっぽ';
        } else {
          const text = entries
            .map(([id, c]) => {
              const it = ITEMS.find((x) => x.id === id)!;
              return `${it.emoji}${it.name}×${c}`;
            })
            .join(' ／ ');
          basketEl.textContent = `🧺 かごの中：${text}`;
        }
      };

      container.querySelector('#ot-peek')?.addEventListener('click', () => {
        audio.playPop();
        peekVisible = !peekVisible;
        memoEl.innerHTML = renderMemoHtml();
        const btn = container.querySelector('#ot-peek') as HTMLButtonElement | null;
        if (btn) btn.textContent = peekVisible ? '🙈 メモをかくす' : '📝 メモをちらっと見る';
      });

      board.forEach((it) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'ot-item-btn';
        btn.style.background = it.bg;
        btn.innerHTML = `
          <span class="ot-item-emoji">${it.emoji}</span>
          <span class="ot-item-label">${it.name}</span>
        `;
        btn.addEventListener('click', () => {
          if (destroyed || locked) return;
          audio.playPop();
          if (btn.classList.contains('picked')) {
            btn.classList.remove('picked');
            collected[it.id] = Math.max(0, (collected[it.id] ?? 0) - 1);
          } else {
            btn.classList.add('picked');
            collected[it.id] = (collected[it.id] ?? 0) + 1;
            spawnTapSparkle(btn, it.emoji, 'ok');
          }
          updateBasket();
        });
        fieldEl.appendChild(btn);
      });

      container.querySelector('#ot-deliver')?.addEventListener('click', () => {
        if (destroyed || locked) return;
        // Check exact match
        let hint = '';
        for (const o of order) {
          const have = collected[o.item.id] ?? 0;
          if (have < o.qty) {
            hint = `${o.item.emoji}${o.item.name}が あと ${o.qty - have}こ たりないみたい！`;
            break;
          }
          if (have > o.qty) {
            hint = `${o.item.emoji}${o.item.name}が ${have - o.qty}こ おおいみたい！タップでもどそう♪`;
            break;
          }
        }
        if (!hint) {
          for (const [id, c] of Object.entries(collected)) {
            if (c > 0 && !order.some((o) => o.item.id === id)) {
              const extra = ITEMS.find((x) => x.id === id)!;
              hint = `あれっ、${extra.emoji}${extra.name}は たのんでいないよ！タップでもどそう♪`;
              break;
            }
          }
        }

        if (!hint) {
          locked = true;
          score += Math.max(12, 25 - mistakes * 4);
          mistakes = 0;
          audio.playCorrect();
          audio.playNavianCry(requester.traits.soundType);
          spawnRoundBurst(container, '🎁');
          fbEl.textContent = `ありがとう！${orderText}、バッチリだよ！✨`;
          fbEl.style.color = '#2a8551';
          round++;
          schedule(() => (round >= cfg.rounds ? cb.onComplete(score, maxScore) : startRound()), 1000);
        } else {
          mistakes++;
          audio.playWrong();
          fbEl.textContent = `💡 ${requester.name}：「${hint}」`;
          fbEl.style.color = '#c24545';
        }
      });
    };

    showRequestPhase();
  }

  startRound();

  return {
    destroy() {
      destroyed = true;
      timers.forEach((id) => clearTimeout(id));
    },
  };
}
