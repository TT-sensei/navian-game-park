import { NAVIANS } from '../data/monsters';
import { NavianExpression, NavianTraits } from '../types';

export interface RenderNavianOptions {
  size?: number;
  flipX?: boolean;
  flipY?: boolean;
  rotateDeg?: number;
  silhouette?: boolean;
  anim?: 'idle' | 'bounce' | 'hide' | 'transform' | 'sing' | 'none';
  expression?: NavianExpression;
  peekPart?: 'full' | 'half' | 'ears' | 'tail' | 'eyes' | 'wings' | 'horns';
  className?: string;
}

/**
 * ゲーム内のナビアン表示は、カタログに登録された公式モンスター画像を使用する。
 * 特徴を変更する観察ゲームでは、表示特徴に最も近いナビアン画像を選ぶ。
 */
export function renderNavianSvg(traits: NavianTraits, opts: RenderNavianOptions = {}): string {
  const size = opts.size ?? 88;
  const score = (candidate: NavianTraits): number => {
    let value = 0;
    if (candidate.mainColor === traits.mainColor) value += 5;
    if (candidate.horns === traits.horns) value += 3;
    if (candidate.hornColor === traits.hornColor) value += 1;
    if (candidate.ears === traits.ears) value += 3;
    if (candidate.tail === traits.tail) value += 3;
    if (candidate.wings === traits.wings) value += 3;
    if (candidate.bodyShape === traits.bodyShape) value += 3;
    if (candidate.pattern === traits.pattern) value += 2;
    if (candidate.soundType === traits.soundType) value += 1;
    return value;
  };
  let navian = NAVIANS[0];
  let bestScore = -1;
  for (const candidate of NAVIANS) {
    const candidateScore = score(candidate.traits);
    const preferredStage = candidate.stage === 'base' ? 1 : 0;
    const currentPreferredStage = navian.stage === 'base' ? 1 : 0;
    if (candidateScore > bestScore || (candidateScore === bestScore && preferredStage > currentPreferredStage)) {
      navian = candidate;
      bestScore = candidateScore;
    }
  }

  const transforms: string[] = [];
  if (opts.flipX) transforms.push('scaleX(-1)');
  if (opts.flipY) transforms.push('scaleY(-1)');
  if (opts.rotateDeg) transforms.push(`rotate(${opts.rotateDeg}deg)`);
  const transform = transforms.length ? `transform:${transforms.join(' ')};` : '';
  const clip: Record<string, string> = {
    half: 'inset(34% 0 0 0)',
    ears: 'inset(0 0 56% 0)',
    horns: 'inset(0 12% 58% 12%)',
    tail: 'inset(42% 0 0 48%)',
    eyes: 'inset(27% 8% 35% 8%)',
    wings: 'inset(24% 0 24% 0)',
  };
  const clipStyle = opts.peekPart && opts.peekPart !== 'full' ? `clip-path:${clip[opts.peekPart] ?? 'none'};` : '';
  const filter = opts.silhouette ? 'filter:brightness(0) opacity(.42);' : '';
  const anim = opts.anim && opts.anim !== 'none' ? ` nv-anim-${opts.anim}` : '';
  const extra = opts.className ? ` ${opts.className}` : '';
  return `<span class="nv-svg nv-art${anim}${extra}" style="width:${size}px;height:${size}px;display:inline-flex;align-items:center;justify-content:center;vertical-align:middle;overflow:hidden;"><img src="${navian.uiIcon}" alt="${navian.name}" title="${navian.name}" draggable="false" style="width:100%;height:100%;object-fit:contain;${transform}${clipStyle}${filter}"></span>`;
}
