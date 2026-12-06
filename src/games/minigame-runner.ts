import { audio } from '../audio';
import { NAVIANS } from '../data/monsters';
import { LandId, NavianDef } from '../types';

export interface MiniGameCallbacks {
  onStatus: (text: string) => void;
  onComplete: (score: number, maxScore: number) => void;
}

export interface MiniGameInstance {
  destroy(): void;
}

export type MiniGameFactory = (
  container: HTMLElement,
  level: number,
  practice: boolean,
  cb: MiniGameCallbacks
) => MiniGameInstance;

export function getNaviansForMiniGame(landId: Exclude<LandId, 'plaza'>): NavianDef[] {
  return NAVIANS.filter((n) => n.landId === landId);
}

export function renderNavianCheerChip(navian: NavianDef, line: string, id?: string): string {
  return `
    <div class="mg-navian-cheer"${id ? ` id="${id}"` : ''}>
      <img class="mg-navian-img" src="${navian.uiIcon}" alt="${navian.name}">
      <span class="mg-navian-emoji" aria-hidden="true">${navian.emoji}</span>
      <span class="mg-navian-line"><strong>${navian.name}：</strong>${line}</span>
    </div>
  `;
}

/** Update a cheer chip in place: face (catalog image), emoji and line all follow the speaking Navian. */
export function setCheerChip(chipEl: HTMLElement | null, navian: NavianDef, line: string): void {
  if (!chipEl) return;
  const img = chipEl.querySelector('.mg-navian-img') as HTMLImageElement | null;
  if (img) {
    img.src = navian.uiIcon;
    img.alt = navian.name;
  }
  const emoji = chipEl.querySelector('.mg-navian-emoji') as HTMLElement | null;
  if (emoji) emoji.textContent = navian.emoji;
  const lineEl = chipEl.querySelector('.mg-navian-line') as HTMLElement | null;
  if (lineEl) lineEl.innerHTML = `<strong>${navian.name}：</strong>${line}`;
  chipEl.classList.remove('hop');
  void chipEl.offsetWidth;
  chipEl.classList.add('hop');
}

const SPARK_COLORS = ['#ffd447', '#ff87b2', '#59cc87', '#6cc0f5', '#b07cf5', '#ff9f43'];

export function spawnTapSparkle(
  anchorEl: HTMLElement,
  label = '✨',
  kind: 'ok' | 'miss' | 'note' = 'ok'
): void {
  const rect = anchorEl.getBoundingClientRect();
  const stage = (anchorEl.closest('.play-stage') as HTMLElement | null) ?? document.body;
  const stageRect = stage.getBoundingClientRect();
  const cx = rect.left - stageRect.left + rect.width / 2;
  const cy = rect.top - stageRect.top + rect.height / 2;

  const combo = kind === 'ok' ? audio.getCombo() : 0;

  // Floating text popup (scales up with combo!)
  const pop = document.createElement('div');
  let popCls = `mg-float-pop mg-float-${kind}`;
  if (kind === 'ok' && combo >= 5) {
    popCls += ' mg-float-super';
  } else if (kind === 'ok' && combo >= 2) {
    popCls += ' mg-float-combo';
  }
  pop.className = popCls;
  pop.textContent = kind === 'ok' && combo >= 3 ? `${label} 🔥${combo}コンボ!` : label;
  pop.style.left = `${cx}px`;
  pop.style.top = `${Math.max(20, cy - 12)}px`;
  stage.appendChild(pop);
  window.setTimeout(() => pop.remove(), 820);

  if (kind === 'miss') {
    // Gentle warm amber ripple instead of harsh error feel
    const ripple = document.createElement('span');
    ripple.className = 'mg-miss-ripple';
    ripple.style.left = `${cx}px`;
    ripple.style.top = `${cy}px`;
    stage.appendChild(ripple);
    window.setTimeout(() => ripple.remove(), 520);

    // Pulse any hint/feedback banner inside the stage so the child notices the helpful hint immediately
    const fb = stage.querySelector('.mg-feedback') as HTMLElement | null;
    if (fb) {
      fb.classList.remove('mg-hint-pulse');
      void fb.offsetWidth;
      fb.classList.add('mg-hint-pulse');
    }
    return;
  }

  // Escalating sparkle particles based on combo tier
  const dotCount = kind === 'note' ? 6 : combo >= 5 ? 16 : combo >= 3 ? 12 : 8;
  for (let i = 0; i < dotCount; i++) {
    const dot = document.createElement('span');
    dot.className = 'mg-spark-dot';
    const angle = (Math.PI * 2 * i) / dotCount + (Math.random() - 0.5) * 0.35;
    const dist = (combo >= 3 ? 34 : 26) + Math.random() * (combo >= 5 ? 38 : 26);
    dot.style.left = `${cx}px`;
    dot.style.top = `${cy}px`;
    dot.style.background = SPARK_COLORS[i % SPARK_COLORS.length];
    dot.style.setProperty('--tx', `${Math.round(Math.cos(angle) * dist)}px`);
    dot.style.setProperty('--ty', `${Math.round(Math.sin(angle) * dist)}px`);
    stage.appendChild(dot);
    window.setTimeout(() => dot.remove(), 600);
  }

  // Combo 3+: glowing expanding shockwave ring + twinkling star/heart emojis!
  if (kind === 'ok' && combo >= 3) {
    const ring = document.createElement('span');
    ring.className = combo >= 5 ? 'mg-shockwave mg-shockwave-super' : 'mg-shockwave';
    ring.style.left = `${cx}px`;
    ring.style.top = `${cy}px`;
    stage.appendChild(ring);
    window.setTimeout(() => ring.remove(), 600);

    const starIcons = combo >= 5 ? ['🌟', '💖', '✨', '💫', '⭐', '🎵'] : ['✨', '⭐', '💖', '💫'];
    const starCount = combo >= 5 ? 6 : 4;
    for (let i = 0; i < starCount; i++) {
      const st = document.createElement('span');
      st.className = 'mg-combo-star';
      st.textContent = starIcons[i % starIcons.length];
      const angle = (Math.PI * 2 * i) / starCount - Math.PI / 2;
      const dist = 42 + (i % 2) * 18;
      st.style.left = `${cx}px`;
      st.style.top = `${cy}px`;
      st.style.setProperty('--tx', `${Math.round(Math.cos(angle) * dist)}px`);
      st.style.setProperty('--ty', `${Math.round(Math.sin(angle) * dist - 10)}px`);
      stage.appendChild(st);
      window.setTimeout(() => st.remove(), 760);
    }
  }
}

export function spawnRoundBurst(container: HTMLElement, emoji = '🌟'): void {
  const stage = (container.closest('.play-stage') as HTMLElement | null) ?? container;
  const icons = [emoji, '✨', '⭐', '💖', '💫', '🎉'];
  const total = 16;
  for (let i = 0; i < total; i++) {
    const sp = document.createElement('span');
    sp.className = 'mg-round-burst';
    sp.textContent = icons[i % icons.length];
    const angle = (Math.PI * 2 * i) / total;
    const dist = 68 + Math.random() * 68;
    sp.style.setProperty('--tx', `${Math.round(Math.cos(angle) * dist)}px`);
    sp.style.setProperty('--ty', `${Math.round(Math.sin(angle) * dist)}px`);
    stage.appendChild(sp);
    window.setTimeout(() => sp.remove(), 860);
  }
}

// Delegated elastic "ぷるん" tap micro-animation for all buttons & cards inside any mini-game stage
export function attachStageJuice(stageEl: HTMLElement): () => void {
  const onPointerDown = (e: PointerEvent) => {
    const target = e.target as HTMLElement | null;
    if (!target) return;
    const btn = target.closest(
      'button, [role="button"], .nv-card-btn, .kk-choice-btn, .shell-btn, .mg-card'
    ) as HTMLElement | null;
    if (!btn || btn.hasAttribute('disabled')) return;
    btn.classList.remove('mg-tap-squish');
    void btn.offsetWidth;
    btn.classList.add('mg-tap-squish');
    window.setTimeout(() => btn.classList.remove('mg-tap-squish'), 320);
  };
  stageEl.addEventListener('pointerdown', onPointerDown, { passive: true });
  return () => {
    stageEl.removeEventListener('pointerdown', onPointerDown);
  };
}

// Shared crisp SVG shape helper for visual clarity across mini-games
export function renderShapeSvg(
  shape: 'circle' | 'star' | 'triangle' | 'square' | 'heart' | 'diamond' | 'acorn' | 'mushroom' | 'leaf' | 'gem' | 'flower' | 'key',
  color: string,
  size = 56
): string {
  const stroke = '#4a321f';
  switch (shape) {
    case 'circle':
      return `<svg width="${size}" height="${size}" viewBox="0 0 64 64"><circle cx="32" cy="32" r="23" fill="${color}" stroke="${stroke}" stroke-width="4"/><circle cx="24" cy="24" r="6" fill="rgba(255,255,255,0.45)"/></svg>`;
    case 'star':
      return `<svg width="${size}" height="${size}" viewBox="0 0 64 64"><polygon points="32,6 39,23 58,24 43,36 48,55 32,44 16,55 21,36 6,24 25,23" fill="${color}" stroke="${stroke}" stroke-width="3.5" stroke-linejoin="round"/></svg>`;
    case 'triangle':
      return `<svg width="${size}" height="${size}" viewBox="0 0 64 64"><polygon points="32,9 57,53 7,53" fill="${color}" stroke="${stroke}" stroke-width="4" stroke-linejoin="round"/></svg>`;
    case 'square':
      return `<svg width="${size}" height="${size}" viewBox="0 0 64 64"><rect x="11" y="11" width="42" height="42" rx="8" fill="${color}" stroke="${stroke}" stroke-width="4"/><rect x="17" y="17" width="12" height="8" rx="4" fill="rgba(255,255,255,0.4)"/></svg>`;
    case 'heart':
      return `<svg width="${size}" height="${size}" viewBox="0 0 64 64"><path d="M32 54 C14 42 8 31 8 21 C8 13 14 8 21 8 C26 8 30 11 32 15 C34 11 38 8 43 8 C50 8 56 13 56 21 C56 31 50 42 32 54 Z" fill="${color}" stroke="${stroke}" stroke-width="3.5" stroke-linejoin="round"/></svg>`;
    case 'diamond':
      return `<svg width="${size}" height="${size}" viewBox="0 0 64 64"><polygon points="32,6 56,32 32,58 8,32" fill="${color}" stroke="${stroke}" stroke-width="3.5" stroke-linejoin="round"/><polygon points="32,14 44,32 32,46 20,32" fill="rgba(255,255,255,0.28)"/></svg>`;
    case 'acorn':
      return `<svg width="${size}" height="${size}" viewBox="0 0 64 64"><path d="M16 28 C16 46 24 56 32 58 C40 56 48 46 48 28 Z" fill="${color}" stroke="${stroke}" stroke-width="3.5"/><path d="M12 28 C12 16 21 12 32 12 C43 12 52 16 52 28 Z" fill="#8f5b2b" stroke="${stroke}" stroke-width="3.5"/><path d="M32 12 L35 5" stroke="${stroke}" stroke-width="4" stroke-linecap="round"/></svg>`;
    case 'mushroom':
      return `<svg width="${size}" height="${size}" viewBox="0 0 64 64"><rect x="23" y="32" width="18" height="22" rx="6" fill="#fff2d6" stroke="${stroke}" stroke-width="3.5"/><path d="M9 35 C9 16 19 9 32 9 C45 9 55 16 55 35 Z" fill="${color}" stroke="${stroke}" stroke-width="3.5"/><circle cx="23" cy="22" r="4.5" fill="#fff"/><circle cx="40" cy="19" r="3.5" fill="#fff"/><circle cx="44" cy="29" r="3" fill="#fff"/></svg>`;
    case 'leaf':
      return `<svg width="${size}" height="${size}" viewBox="0 0 64 64"><path d="M12 50 C12 22 30 10 54 10 C54 34 42 52 14 52 Z" fill="${color}" stroke="${stroke}" stroke-width="3.5" stroke-linejoin="round"/><path d="M10 54 L42 22" stroke="${stroke}" stroke-width="3.5" stroke-linecap="round"/></svg>`;
    case 'gem':
      return `<svg width="${size}" height="${size}" viewBox="0 0 64 64"><polygon points="20,11 44,11 56,26 32,55 8,26" fill="${color}" stroke="${stroke}" stroke-width="3.5" stroke-linejoin="round"/><polyline points="8,26 56,26" stroke="${stroke}" stroke-width="2.5"/><polyline points="20,11 24,26 32,55 40,26 44,11" fill="none" stroke="rgba(255,255,255,0.55)" stroke-width="2.5"/></svg>`;
    case 'flower':
      return `<svg width="${size}" height="${size}" viewBox="0 0 64 64"><circle cx="32" cy="16" r="10" fill="${color}" stroke="${stroke}" stroke-width="3"/><circle cx="47" cy="27" r="10" fill="${color}" stroke="${stroke}" stroke-width="3"/><circle cx="41" cy="45" r="10" fill="${color}" stroke="${stroke}" stroke-width="3"/><circle cx="23" cy="45" r="10" fill="${color}" stroke="${stroke}" stroke-width="3"/><circle cx="17" cy="27" r="10" fill="${color}" stroke="${stroke}" stroke-width="3"/><circle cx="32" cy="32" r="9" fill="#ffe066" stroke="${stroke}" stroke-width="3"/></svg>`;
    case 'key':
      return `<svg width="${size}" height="${size}" viewBox="0 0 64 64"><circle cx="22" cy="26" r="12" fill="${color}" stroke="${stroke}" stroke-width="3.5"/><circle cx="22" cy="26" r="4.5" fill="#fffaf0" stroke="${stroke}" stroke-width="2.5"/><path d="M32 32 L54 52 M44 42 L50 36 M49 47 L55 41" stroke="${stroke}" stroke-width="5" stroke-linecap="round"/><path d="M32 32 L54 52" stroke="${color}" stroke-width="2.5" stroke-linecap="round"/></svg>`;
  }
}
