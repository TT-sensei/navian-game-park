import { HORN_COLOR_HEX, NAVIAN_COLOR_PALETTE } from '../data/monsters';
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
 * Renders an expressive, storybook-style 2D SVG Navian whose every visual trait
 * (mainColor, horns, hornColor, ears, tail, wings, bodyShape, pattern, expression)
 * matches its NavianTraits master data 100% unmistakably.
 */
export function renderNavianSvg(traits: NavianTraits, opts: RenderNavianOptions = {}): string {
  const size = opts.size ?? 88;
  const pal = NAVIAN_COLOR_PALETTE[traits.mainColor];
  const stroke = '#473221';
  const sil = opts.silhouette ?? false;
  const fillMain = sil ? '#3c2e24' : pal.fill;
  const fillDark = sil ? '#2c2119' : pal.dark;
  const fillLight = sil ? '#4a3a2e' : pal.light;
  const fillBelly = sil ? '#3c2e24' : pal.belly;
  const hornHex = sil ? '#3c2e24' : HORN_COLOR_HEX[traits.hornColor ?? 'きいろ'];
  const expr: NavianExpression = opts.expression ?? traits.expression ?? 'happy';

  // 1. Wings (drawn behind body on left & right)
  let wingsSvg = '';
  if (traits.wings) {
    const wingFill = sil ? '#3c2e24' : '#fff7e8';
    const wingInner = sil ? '#3c2e24' : '#ffe3b3';
    wingsSvg = `
      <g class="nv-wings">
        <path d="M28 60 C8 46 6 62 14 70 C8 74 14 84 28 76 Z" fill="${wingFill}" stroke="${stroke}" stroke-width="3.2" stroke-linejoin="round"/>
        <path d="M26 64 C15 56 14 64 20 69" fill="none" stroke="${wingInner}" stroke-width="2.5" stroke-linecap="round"/>
        <path d="M92 60 C112 46 114 62 106 70 C112 74 106 84 92 76 Z" fill="${wingFill}" stroke="${stroke}" stroke-width="3.2" stroke-linejoin="round"/>
        <path d="M94 64 C105 56 106 64 100 69" fill="none" stroke="${wingInner}" stroke-width="2.5" stroke-linecap="round"/>
      </g>
    `;
  }

  // 2. Tail (protruding clearly on the right side)
  let tailSvg = '';
  if (traits.tail === 'しま模様') {
    tailSvg = `
      <g class="nv-tail">
        <path d="M84 84 C104 84 114 66 108 54 C103 45 94 52 97 61 C100 69 94 74 84 74 Z"
              fill="${fillMain}" stroke="${stroke}" stroke-width="3.2" stroke-linejoin="round"/>
        ${
          sil
            ? ''
            : `
          <path d="M91 74 L95 83" stroke="${stroke}" stroke-width="3.6" stroke-linecap="round"/>
          <path d="M99 69 L106 76" stroke="${stroke}" stroke-width="3.6" stroke-linecap="round"/>
          <path d="M100 59 L109 62" stroke="${stroke}" stroke-width="3.6" stroke-linecap="round"/>
        `
        }
      </g>
    `;
  } else if (traits.tail === 'まるい') {
    tailSvg = `
      <g class="nv-tail">
        <circle cx="98" cy="78" r="12" fill="${sil ? '#3c2e24' : '#fff6e3'}" stroke="${stroke}" stroke-width="3.2"/>
        ${sil ? '' : `<circle cx="95" cy="74" r="4" fill="#ffffff" opacity="0.7"/>`}
      </g>
    `;
  } else if (traits.tail === '長い') {
    tailSvg = `
      <g class="nv-tail">
        <path d="M84 82 C102 88 115 76 112 58 C110 46 102 40 97 44"
              fill="none" stroke="${stroke}" stroke-width="8.5" stroke-linecap="round"/>
        <path d="M84 82 C102 88 115 76 112 58 C110 46 102 40 97 44"
              fill="none" stroke="${fillMain}" stroke-width="4.2" stroke-linecap="round"/>
        <polygon points="97,44 106,36 108,46" fill="${fillLight}" stroke="${stroke}" stroke-width="2.5" stroke-linejoin="round"/>
      </g>
    `;
  }

  // 3. Ears (clearly visible on top-left & top-right)
  let earsSvg = '';
  if (traits.ears === '大きい') {
    earsSvg = `
      <g class="nv-ears">
        <path d="M36 42 C22 14 38 6 48 34 Z" fill="${fillMain}" stroke="${stroke}" stroke-width="3.4" stroke-linejoin="round"/>
        ${sil ? '' : `<path d="M37 36 C30 20 38 16 44 33 Z" fill="${fillBelly}"/>`}
        <path d="M84 42 C98 14 82 6 72 34 Z" fill="${fillMain}" stroke="${stroke}" stroke-width="3.4" stroke-linejoin="round"/>
        ${sil ? '' : `<path d="M83 36 C90 20 82 16 76 33 Z" fill="${fillBelly}"/>`}
      </g>
    `;
  } else if (traits.ears === '小さい') {
    earsSvg = `
      <g class="nv-ears">
        <circle cx="34" cy="40" r="9.5" fill="${fillMain}" stroke="${stroke}" stroke-width="3.2"/>
        ${sil ? '' : `<circle cx="34" cy="40" r="4.5" fill="${fillBelly}"/>`}
        <circle cx="86" cy="40" r="9.5" fill="${fillMain}" stroke="${stroke}" stroke-width="3.2"/>
        ${sil ? '' : `<circle cx="86" cy="40" r="4.5" fill="${fillBelly}"/>`}
      </g>
    `;
  }

  // 4. Body shape (丸型 / とがり / ふっくら)
  let bodySvg = '';
  if (traits.bodyShape === '丸型') {
    bodySvg = `
      <circle cx="60" cy="67" r="31" fill="${fillMain}" stroke="${stroke}" stroke-width="3.6"/>
      ${sil ? '' : `<ellipse cx="60" cy="77" rx="18" ry="13" fill="${fillBelly}" opacity="0.88"/>`}
      ${sil ? '' : `<ellipse cx="46" cy="49" rx="8" ry="4.5" transform="rotate(-24 46 49)" fill="${fillLight}" opacity="0.6"/>`}
    `;
  } else if (traits.bodyShape === 'とがり') {
    bodySvg = `
      <path d="M60 32 L78 46 L94 64 L85 92 L60 98 L35 92 L26 64 L42 46 Z"
            fill="${fillMain}" stroke="${stroke}" stroke-width="3.6" stroke-linejoin="round"/>
      ${sil ? '' : `<polygon points="60,59 75,77 60,91 45,77" fill="${fillBelly}" opacity="0.88"/>`}
      ${sil ? '' : `<path d="M46 46 L58 38 L52 50 Z" fill="${fillLight}" opacity="0.55"/>`}
    `;
  } else {
    // ふっくら (plump wide pear)
    bodySvg = `
      <path d="M60 37 C79 37 94 53 95 73 C96 91 81 99 60 99 C39 99 24 91 25 73 C26 53 41 37 60 37 Z"
            fill="${fillMain}" stroke="${stroke}" stroke-width="3.6"/>
      ${sil ? '' : `<ellipse cx="60" cy="79" rx="23" ry="14" fill="${fillBelly}" opacity="0.9"/>`}
      ${sil ? '' : `<ellipse cx="44" cy="52" rx="7.5" ry="4" transform="rotate(-28 44 52)" fill="${fillLight}" opacity="0.55"/>`}
    `;
  }

  // Cute feet
  const feetSvg = `
    <ellipse cx="46" cy="99" rx="9" ry="5.5" fill="${fillDark}" stroke="${stroke}" stroke-width="3"/>
    <ellipse cx="74" cy="99" rx="9" ry="5.5" fill="${fillDark}" stroke="${stroke}" stroke-width="3"/>
  `;

  // 5. Belly pattern (when not silhouette)
  let patternSvg = '';
  if (!sil) {
    if (traits.pattern === 'spots') {
      patternSvg = `
        <circle cx="51" cy="78" r="3.5" fill="${fillDark}" opacity="0.45"/>
        <circle cx="67" cy="82" r="4" fill="${fillDark}" opacity="0.45"/>
        <circle cx="60" cy="72" r="2.8" fill="${fillDark}" opacity="0.38"/>
      `;
    } else if (traits.pattern === 'stripes') {
      patternSvg = `
        <path d="M47 76 Q60 80 73 76" fill="none" stroke="${fillDark}" stroke-width="3" stroke-linecap="round" opacity="0.5"/>
        <path d="M49 83 Q60 87 71 83" fill="none" stroke="${fillDark}" stroke-width="3" stroke-linecap="round" opacity="0.5"/>
      `;
    } else if (traits.pattern === 'star') {
      patternSvg = `
        <polygon points="60,71 62.4,76.4 68.4,76.8 63.8,80.6 65.2,86.4 60,83.2 54.8,86.4 56.2,80.6 51.6,76.8 57.6,76.4"
                 fill="#ffd447" stroke="${stroke}" stroke-width="1.6" stroke-linejoin="round"/>
      `;
    }
  }

  // 6. Horns (drawn in front of top head edge so always unmistakable)
  let hornsSvg = '';
  if (traits.horns === 1) {
    hornsSvg = `
      <g class="nv-horns">
        <path d="M52 38 L60 12 L68 38 Z" fill="${hornHex}" stroke="${stroke}" stroke-width="3.2" stroke-linejoin="round"/>
        ${sil ? '' : `<path d="M56 30 L64 30" stroke="${stroke}" stroke-width="1.8" opacity="0.45"/>`}
      </g>
    `;
  } else if (traits.horns === 2) {
    hornsSvg = `
      <g class="nv-horns">
        <path d="M41 42 C34 26 40 16 49 20 C47 26 48 34 51 39 Z" fill="${hornHex}" stroke="${stroke}" stroke-width="3.2" stroke-linejoin="round"/>
        <path d="M79 42 C86 26 80 16 71 20 C73 26 72 34 69 39 Z" fill="${hornHex}" stroke="${stroke}" stroke-width="3.2" stroke-linejoin="round"/>
      </g>
    `;
  }

  // 7. Face / Expression
  let faceSvg = '';
  if (!sil) {
    const cheeks = `
      <ellipse cx="40" cy="66" rx="5" ry="3" fill="#ff7fa8" opacity="0.55"/>
      <ellipse cx="80" cy="66" rx="5" ry="3" fill="#ff7fa8" opacity="0.55"/>
    `;
    if (expr === 'surprised') {
      faceSvg = `
        ${cheeks}
        <circle cx="48" cy="59" r="5.5" fill="#fff" stroke="${stroke}" stroke-width="2.4"/>
        <circle cx="48" cy="59" r="2.6" fill="${stroke}"/>
        <circle cx="72" cy="59" r="5.5" fill="#fff" stroke="${stroke}" stroke-width="2.4"/>
        <circle cx="72" cy="59" r="2.6" fill="${stroke}"/>
        <ellipse cx="60" cy="69" rx="4.5" ry="5.5" fill="#d95353" stroke="${stroke}" stroke-width="2.4"/>
      `;
    } else if (expr === 'wink') {
      faceSvg = `
        ${cheeks}
        <circle cx="48" cy="59" r="4.6" fill="${stroke}"/>
        <circle cx="46.5" cy="57.2" r="1.7" fill="#fff"/>
        <path d="M67 59 Q72 54 77 59" fill="none" stroke="${stroke}" stroke-width="3.2" stroke-linecap="round"/>
        <path d="M53 67 Q60 73 67 67" fill="none" stroke="${stroke}" stroke-width="3" stroke-linecap="round"/>
      `;
    } else if (expr === 'sleepy') {
      faceSvg = `
        ${cheeks}
        <path d="M43 60 Q48 64 53 60" fill="none" stroke="${stroke}" stroke-width="3" stroke-linecap="round"/>
        <path d="M67 60 Q72 64 77 60" fill="none" stroke="${stroke}" stroke-width="3" stroke-linecap="round"/>
        <path d="M56 68 Q60 70 64 68" fill="none" stroke="${stroke}" stroke-width="2.6" stroke-linecap="round"/>
      `;
    } else if (expr === 'singing') {
      faceSvg = `
        ${cheeks}
        <path d="M43 59 Q48 54 53 59" fill="none" stroke="${stroke}" stroke-width="3" stroke-linecap="round"/>
        <path d="M67 59 Q72 54 77 59" fill="none" stroke="${stroke}" stroke-width="3" stroke-linecap="round"/>
        <ellipse cx="60" cy="68" rx="5.5" ry="4.5" fill="#e8627a" stroke="${stroke}" stroke-width="2.4"/>
        <text x="90" y="34" font-size="18" font-weight="800" fill="#ff9d2e" stroke="#fff" stroke-width="1">♪</text>
      `;
    } else {
      // happy default
      faceSvg = `
        ${cheeks}
        <circle cx="48" cy="59" r="4.8" fill="${stroke}"/>
        <circle cx="46.4" cy="57" r="1.8" fill="#fff"/>
        <circle cx="72" cy="59" r="4.8" fill="${stroke}"/>
        <circle cx="70.4" cy="57" r="1.8" fill="#fff"/>
        <path d="M53 66 Q60 72 67 66" fill="none" stroke="${stroke}" stroke-width="3" stroke-linecap="round"/>
      `;
    }
  }

  // 8. Optional bush/tree cover for かくれナビアン (partial cues!)
  let bushCoverSvg = '';
  const peek = opts.peekPart ?? 'full';
  if (peek === 'half') {
    bushCoverSvg = `
      <path d="M4 118 L4 78 Q22 62 42 74 Q60 60 78 74 Q98 62 116 78 L116 118 Z"
            fill="#3ea664" stroke="#236b3d" stroke-width="3"/>
      <circle cx="24" cy="96" r="5" fill="#7be09b" opacity="0.5"/>
      <circle cx="88" cy="94" r="6" fill="#7be09b" opacity="0.45"/>
    `;
  } else if (peek === 'ears' || peek === 'horns') {
    // Only top ears/horns peek above a tall lush bush!
    bushCoverSvg = `
      <path d="M2 118 L2 46 Q20 34 38 44 Q60 34 82 44 Q100 34 118 46 L118 118 Z"
            fill="#3ea664" stroke="#236b3d" stroke-width="3"/>
      <path d="M12 118 L12 66 Q40 52 60 64 Q80 52 108 66 L108 118 Z"
            fill="#2f8d52" opacity="0.6"/>
      <circle cx="32" cy="86" r="5" fill="#ff94b2"/>
      <circle cx="86" cy="78" r="5" fill="#ffe066"/>
    `;
  } else if (peek === 'tail') {
    // Bush covers left 75% so only the right-side tail peeks out!
    bushCoverSvg = `
      <path d="M2 118 L2 24 Q28 14 54 26 Q80 18 86 44 Q92 66 86 90 Q90 106 84 118 Z"
            fill="#3ea664" stroke="#236b3d" stroke-width="3"/>
      <circle cx="34" cy="54" r="6" fill="#7be09b" opacity="0.45"/>
      <circle cx="52" cy="86" r="5" fill="#ffe066"/>
    `;
  } else if (peek === 'eyes') {
    // Bush with a cozy peek-hole showing only the eyes & forehead color!
    bushCoverSvg = `
      <path d="M2 118 L2 68 Q26 62 44 68 Q60 64 76 68 Q94 62 118 68 L118 118 Z"
            fill="#3ea664" stroke="#236b3d" stroke-width="3"/>
      <path d="M2 2 L118 2 L118 50 Q94 56 76 48 Q60 54 44 48 Q26 56 2 50 Z"
            fill="#2f8d52" stroke="#236b3d" stroke-width="3"/>
      <path d="M2 40 L36 40 L36 80 L2 80 Z" fill="#3ea664"/>
      <path d="M84 40 L118 40 L118 80 L84 80 Z" fill="#3ea664"/>
    `;
  } else if (peek === 'wings') {
    // Tree trunk in center hides body, leaving wings sticking out on both sides!
    bushCoverSvg = `
      <rect x="33" y="14" width="54" height="104" rx="14" fill="#9c6b3e" stroke="#5e3c1d" stroke-width="3.2"/>
      <path d="M44 30 Q48 64 44 104 M72 26 Q68 62 74 104" fill="none" stroke="#7d522b" stroke-width="2.8" stroke-linecap="round"/>
      <path d="M22 26 Q60 6 98 26 Q86 42 60 36 Q34 42 22 26 Z" fill="#3ea664" stroke="#236b3d" stroke-width="2.8"/>
    `;
  }

  const transforms: string[] = [];
  if (opts.flipX) transforms.push('scaleX(-1)');
  if (opts.flipY) transforms.push('scaleY(-1)');
  if (opts.rotateDeg) transforms.push(`rotate(${opts.rotateDeg}deg)`);
  const transformStyle = transforms.length > 0 ? `style="transform:${transforms.join(' ')};"` : '';

  const animClass = opts.anim && opts.anim !== 'none' ? ` nv-anim-${opts.anim}` : '';
  const extraClass = opts.className ? ` ${opts.className}` : '';

  return `
    <svg class="nv-svg${animClass}${extraClass}" width="${size}" height="${size}" viewBox="0 0 120 120" aria-hidden="true" ${transformStyle}>
      <g class="nv-character">
        ${wingsSvg}
        ${tailSvg}
        ${feetSvg}
        ${earsSvg}
        ${bodySvg}
        ${patternSvg}
        ${hornsSvg}
        ${faceSvg}
      </g>
      ${bushCoverSvg}
    </svg>
  `;
}
