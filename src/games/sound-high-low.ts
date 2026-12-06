import { audio } from '../audio';
import { getNaviansForMiniGame, MiniGameCallbacks, MiniGameInstance, spawnTapSparkle } from './minigame-runner';

interface PitchOption {
  id: string;
  label: string;
  icon: string;
  notes?: number[];
}

export function startSoundHighLow(
  container: HTMLElement,
  level: number,
  practice: boolean,
  cb: MiniGameCallbacks
): MiniGameInstance {
  let destroyed = false;
  const timers: number[] = [];

  const configs = [
    { rounds: 6, mode: 'hl2' as const },
    { rounds: 6, mode: 'hls2' as const },
    { rounds: 6, mode: 'contour3' as const },
    { rounds: 7, mode: 'contour4' as const },
    { rounds: 6, mode: 'melodyMatch' as const },
  ];
  const cfg = practice
    ? { rounds: 3, mode: 'hl2' as const }
    : configs[Math.min(4, Math.max(0, level - 1))];

  const seaNavians = getNaviansForMiniGame('oto');
  const sherina = seaNavians[0];
  const melodin = seaNavians[1] ?? seaNavians[0];

  let round = 0;
  let score = 0;
  const maxScore = cfg.rounds * 15;

  const schedule = (fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      if (!destroyed) fn();
    }, ms);
    timers.push(id);
  };

  function generateQuestion(): {
    prompt: string;
    notes: number[];
    answerId: string;
    options: PitchOption[];
  } {
    if (cfg.mode === 'hl2' || cfg.mode === 'hls2') {
      const kinds = cfg.mode === 'hl2' ? ['up', 'down'] : ['up', 'down', 'same'];
      const ans = kinds[Math.floor(Math.random() * kinds.length)];
      let n1 = 3 + Math.floor(Math.random() * 4);
      let n2 = n1;
      if (ans === 'up') {
        n1 = 1 + Math.floor(Math.random() * 4);
        n2 = Math.min(9, n1 + 2 + Math.floor(Math.random() * 3));
      } else if (ans === 'down') {
        n1 = 5 + Math.floor(Math.random() * 4);
        n2 = Math.max(0, n1 - 2 - Math.floor(Math.random() * 3));
      }
      const options: PitchOption[] = [
        { id: 'up', label: 'あとの音が たかい！', icon: '⬆️' },
        { id: 'down', label: 'あとの音が ひくい！', icon: '⬇️' },
      ];
      if (cfg.mode === 'hls2') {
        options.push({ id: 'same', label: 'おなじ高さ！', icon: '➡️' });
      }
      return {
        prompt: '2つの音を聴いて、あとの音はどっちかな？',
        notes: [n1, n2],
        answerId: ans,
        options,
      };
    }

    if (cfg.mode === 'contour3' || cfg.mode === 'contour4') {
      const patterns: Array<{ id: string; label: string; icon: string; notes: number[] }> = [
        { id: 'up', label: 'どんどん あがる', icon: '📈', notes: [1, 4, 7] },
        { id: 'down', label: 'どんどん さがる', icon: '📉', notes: [7, 4, 1] },
        { id: 'mountain', label: 'やま型（あがってさがる）', icon: '⛰️', notes: [2, 7, 2] },
      ];
      if (cfg.mode === 'contour4') {
        patterns.push({ id: 'valley', label: 'たに型（さがってあがる）', icon: '🌊', notes: [7, 2, 7] });
      }
      const pick = patterns[Math.floor(Math.random() * patterns.length)];
      const shift = Math.floor(Math.random() * 2);
      const shiftedNotes = pick.notes.map((n) => Math.min(9, n + shift));
      return {
        prompt: '3つの音のうごきは どれかな？',
        notes: shiftedNotes,
        answerId: pick.id,
        options: patterns.map((p) => ({ id: p.id, label: p.label, icon: p.icon })),
      };
    }

    // melodyMatch (Lv.5): listen to target 3-note melody and pick matching choice (playable)
    const motifs = [
      [1, 3, 5],
      [5, 3, 1],
      [2, 5, 3],
      [4, 2, 6],
      [1, 5, 2],
      [6, 4, 7],
    ];
    const shuffled = [...motifs].sort(() => Math.random() - 0.5).slice(0, 3);
    const ansIdx = Math.floor(Math.random() * 3);
    const labels = ['メロディ A', 'メロディ B', 'メロディ C'];
    return {
      prompt: 'おてほんと おなじメロディは どれ？（タップで聴きくらべできるよ！）',
      notes: shuffled[ansIdx],
      answerId: String(ansIdx),
      options: shuffled.map((m, i) => ({
        id: String(i),
        label: labels[i],
        icon: '🎵',
        notes: m,
      })),
    };
  }

  function startRound() {
    cb.onStatus(`だい ${round + 1} もん / ${cfg.rounds}`);
    const q = generateQuestion();
    let locked = false;
    let wrongOnce = false;
    let playing = false;
    const singer = round % 2 === 0 ? melodin : sherina;

    container.innerHTML = `
      <div class="mg-prompt-banner">${singer.emoji} ${q.prompt}</div>
      <div class="shl-stage">
        <div class="shl-singer" id="shl-singer">
          <div style="display:flex;align-items:center;gap:6px;">
            <img src="${singer.uiIcon}" alt="${singer.name}" style="width:68px;height:68px;object-fit:contain;">
            <span style="font-size:32px;" aria-hidden="true">${singer.emoji}</span>
          </div>
          <div class="shl-dots" id="shl-dots">
            ${q.notes.map((_, i) => `<span class="shl-dot" data-dot="${i}">${singer.emoji}♪</span>`).join('')}
          </div>
          <button type="button" class="btn btn-sky btn-sm" id="shl-replay">🔊 もういちど聴く</button>
        </div>
        <div class="shl-options" id="shl-options"></div>
      </div>
      <div class="mg-feedback" id="shl-fb">${singer.name}のうたに 耳をすませて聴いてね♪</div>
    `;

    const dots = Array.from(container.querySelectorAll('.shl-dot')) as HTMLElement[];
    const optionsEl = container.querySelector('#shl-options') as HTMLElement;
    const fbEl = container.querySelector('#shl-fb') as HTMLElement;

    function playNotes(seq: number[], highlightDots = true) {
      if (playing || destroyed) return;
      playing = true;
      seq.forEach((step, idx) => {
        schedule(() => {
          audio.playPitchNote(step, 0.36);
          if (highlightDots && dots[idx]) {
            dots[idx].classList.add('active');
            schedule(() => dots[idx]?.classList.remove('active'), 360);
          }
        }, 120 + idx * 480);
      });
      schedule(() => {
        playing = false;
      }, 220 + seq.length * 480);
    }

    container.querySelector('#shl-replay')?.addEventListener('click', () => {
      playNotes(q.notes, true);
    });

    q.options.forEach((opt) => {
      const wrap = document.createElement('div');
      wrap.className = 'shl-opt-wrap';

      if (opt.notes) {
        const previewBtn = document.createElement('button');
        previewBtn.type = 'button';
        previewBtn.className = 'btn btn-cream btn-sm';
        previewBtn.textContent = '🔊 聴く';
        previewBtn.addEventListener('click', () => playNotes(opt.notes!, false));
        wrap.appendChild(previewBtn);
      }

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'shl-opt-btn';
      btn.innerHTML = `<span style="font-size:24px;">${opt.icon}</span><span>${opt.label}</span>`;

      btn.addEventListener('click', () => {
        if (destroyed || locked) return;
        if (opt.id === q.answerId) {
          locked = true;
          btn.classList.add('ok');
          score += wrongOnce ? 10 : 15;
          audio.playCorrect();
          spawnTapSparkle(btn, `${singer.emoji} 大せいかい！🎶`, 'note');
          fbEl.textContent = `${singer.emoji} すごい耳だね！大せいかい！🎶`;
          fbEl.style.color = '#2a8551';
          round++;
          if (round >= cfg.rounds) {
            schedule(() => cb.onComplete(score, maxScore), 780);
          } else {
            schedule(() => startRound(), 950);
          }
        } else {
          wrongOnce = true;
          audio.playWrong();
          spawnTapSparkle(btn, 'もういちど♪', 'miss');
          btn.classList.remove('wrong');
          void btn.offsetWidth;
          btn.classList.add('wrong');
          fbEl.textContent = 'おしい！「もういちど聴く」でたしかめてみよう♪';
          fbEl.style.color = '#c24545';
        }
      });

      wrap.appendChild(btn);
      optionsEl.appendChild(wrap);
    });

    schedule(() => playNotes(q.notes, true), 420);
  }

  startRound();

  return {
    destroy() {
      destroyed = true;
      timers.forEach((id) => clearTimeout(id));
    },
  };
}
