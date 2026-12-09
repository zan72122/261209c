/* c01 — art: every picture is drawn here as SVG markup.
 * Each picture is drawn once and shown in two copies: a coloring-book copy
 * (class "lineart": every colourable fill becomes white through --k) and a
 * colour copy (class "colorart").  Creatures sleep in the line copy (closed
 * eyes, .ec) and wake up in the colour copy (open eyes, .eo).
 */
(function () {
  'use strict';
  const INK = '#3f2d2a';
  const SKIN = '#ffd9bd', HAIR = '#9a6a46', DRESS = '#c3a6ff', SHOE = '#ff6b6b', CHEEK = '#ff9fb5';

  const k = (c) => (c === null ? 'fill:none' : `fill:var(--k,${c})`);
  const st = (cls, col, extra) => `class="${cls || 'o'}" style="${k(col)}${extra ? ';' + extra : ''}"`;
  const E = (cx, cy, rx, ry, col, cls, extra) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" ${st(cls, col, extra)}/>`;
  const C = (cx, cy, r, col, cls, extra) => `<circle cx="${cx}" cy="${cy}" r="${r}" ${st(cls, col, extra)}/>`;
  const P = (d, col, cls, extra) => `<path d="${d}" ${st(cls, col, extra)}/>`;
  const R = (x, y, w, h, rx, col, cls, extra) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" ${st(cls, col, extra)}/>`;
  const L = (d, cls) => `<path d="${d}" class="${cls || 'o'}" style="fill:none"/>`;           // ink line
  const T = (d) => `<path d="${d}" class="th" style="fill:none"/>`;                              // thin ink line
  const DOT = (cx, cy, r) => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${INK}"/>`;
  const WH = (cx, cy, r) => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="#fff"/>`;
  const G = (cls, inner, style) => `<g class="${cls}"${style ? ` style="${style}"` : ''}>${inner}</g>`;
  // thick outlined stroke (limbs, tails, stems): dark outer stroke + coloured inner stroke
  const limb = (d, col, w) => `<path d="${d}" class="lo" style="stroke-width:${w + 9}"/><path d="${d}" class="li" style="stroke:var(--k,${col});stroke-width:${w}"/>`;

  // eyes: open in colour, peacefully closed in the coloring copy
  function eyes(x1, y1, x2, y2, r) {
    const open = [[x1, y1], [x2, y2]].map(([x, y]) => DOT(x, y, r) + WH(x - r * 0.35, y - r * 0.4, r * 0.38)).join('');
    const shut = [[x1, y1], [x2, y2]].map(([x, y]) => L(`M${x - r} ${y} Q${x} ${y + r * 1.1} ${x + r} ${y}`)).join('');
    return `<g class="eo blink">${open}</g><g class="ec">${shut}</g>`;
  }
  const cheeks = (x1, y1, x2, y2, rx, ry) => E(x1, y1, rx || 8, ry || 5, CHEEK, 'n') + E(x2, y2, rx || 8, ry || 5, CHEEK, 'n');
  const smile = (x, y, w, h) => L(`M${x - w} ${y} Q${x} ${y + (h || w * 0.8)} ${x + w} ${y}`);

  // ------------------------------------------------------------------ items (200 x 200 box)
  const items = {};

  // ---- colours page
  items.balloon = () => G('an-float', [
    L('M100 146 C 86 162, 116 172, 98 198'),
    P('M90 146 L110 146 L100 134 Z', '#ff5d5d'),
    E(100, 76, 54, 64, '#ff5d5d'),
    E(78, 52, 9, 16, '#ffffff', 'n', 'opacity:.75'),
    eyes(84, 80, 116, 80, 6), cheeks(74, 94, 126, 94), smile(100, 96, 9, 8),
  ].join(''), 'transform-origin:50% 100%');

  items.chick = () => G('an-hop', [
    P('M96 62 Q 90 38 104 42 Q 98 52 112 54', '#ffd93b'),
    E(100, 124, 68, 64, '#ffd93b'),
    G('pa-flap', P('M150 118 Q 178 126 160 154 Q 144 154 138 138 Z', '#ffc21a'), 'transform-origin:0% 20%'),
    P('M44 132 Q 30 120 38 104 Q 52 112 58 124 Z', '#ffc21a'),
    P('M88 186 l-6 10 M88 186 l0 11 M88 186 l6 10', null),
    P('M112 186 l-6 10 M112 186 l0 11 M112 186 l6 10', null),
    eyes(80, 108, 120, 108, 7), cheeks(68, 126, 132, 126, 9, 6),
    P('M90 120 L110 120 L100 134 Z', '#ff9f40'),
  ].join(''), 'transform-origin:50% 100%');

  items.frog = () => G('an-hop', [
    E(100, 168, 30, 10, '#7bd35a'), E(58, 182, 20, 10, '#7bd35a'), E(142, 182, 20, 10, '#7bd35a'),
    E(100, 132, 72, 52, '#7bd35a'),
    C(66, 84, 26, '#7bd35a'), C(134, 84, 26, '#7bd35a'),
    C(66, 84, 15, '#ffffff'), C(134, 84, 15, '#ffffff'),
    eyes(66, 86, 134, 86, 7),
    E(100, 158, 42, 20, '#c8f08f'),
    L('M66 126 Q 100 152 134 126'), cheeks(52, 124, 148, 124, 10, 6),
  ].join(''), 'transform-origin:50% 100%');

  items.car = () => G('an-drive', [
    P('M50 100 L72 56 Q76 48 86 48 L128 48 Q138 48 142 56 L160 100 Z', '#4aa3ff'),
    P('M66 98 L82 62 Q84 58 90 58 L104 58 L104 98 Z', '#cfeaff'),
    P('M114 98 L114 58 L126 58 Q132 58 134 62 L148 98 Z', '#cfeaff'),
    R(18, 94, 166, 60, 24, '#4aa3ff'),
    C(172, 116, 8, '#ffe066'), R(14, 128, 18, 12, 5, '#ff9f40'),
    L('M108 104 L108 148'), R(80, 112, 16, 5, 2.5, '#2f7fd8', 'n'),
    G('pa-wheel', C(58, 156, 22, '#5b5b6b') + C(58, 156, 9, '#dddddd') + L('M58 147 L58 165'), 'transform-origin:50% 50%'),
    G('pa-wheel', C(146, 156, 22, '#5b5b6b') + C(146, 156, 9, '#dddddd') + L('M146 147 L146 165'), 'transform-origin:50% 50%'),
    eyes(122, 76, 136, 76, 5), smile(160, 126, 8, 7),
  ].join(''), 'transform-origin:50% 100%');

  items.flower = () => G('an-sway', [
    limb('M100 110 L100 196', '#5cc25a', 9),
    P('M100 170 Q 66 150 58 168 Q 76 184 100 176 Z', '#5cc25a'),
    P('M100 150 Q 134 130 144 148 Q 126 164 100 158 Z', '#5cc25a'),
    G('pa-petals', [0, 72, 144, 216, 288].map((a) => {
      const r = a * Math.PI / 180, x = 100 + 40 * Math.sin(r), y = 72 - 40 * Math.cos(r);
      return C(x.toFixed(1), y.toFixed(1), 28, '#ff8cc6');
    }).join(''), 'transform-origin:50% 50%'),
    C(100, 72, 27, '#ffd93b'),
    eyes(90, 68, 110, 68, 5), cheeks(84, 80, 116, 80, 6, 4), smile(100, 80, 7, 6),
  ].join(''), 'transform-origin:50% 100%');

  // ---- animals page
  items.cat = () => G('an-breathe', [
    G('pa-wag', limb('M136 176 Q 186 170 178 126 Q 174 108 162 116', '#ffa24c', 12), 'transform-origin:0% 100%'),
    E(100, 150, 50, 44, '#ffa24c'),
    E(100, 160, 26, 28, '#fff0dc'),
    E(80, 190, 14, 9, '#ffa24c'), E(120, 190, 14, 9, '#ffa24c'),
    G('pa-head', [
      P('M58 70 L62 22 L94 50 Z', '#ffa24c'), P('M142 70 L138 22 L106 50 Z', '#ffa24c'),
      P('M66 56 L67 36 L82 50 Z', '#ffb3c8', 'n'), P('M134 56 L133 36 L118 50 Z', '#ffb3c8', 'n'),
      E(100, 88, 54, 44, '#ffa24c'),
      L('M90 50 L92 62 M100 48 L100 62 M110 50 L108 62'),
      eyes(80, 86, 120, 86, 7), cheeks(70, 102, 130, 102, 9, 6),
      P('M94 98 L106 98 L100 105 Z', '#ff8fab'),
      L('M90 108 Q 95 114 100 106 Q 105 114 110 108'),
      T('M60 100 L38 96 M60 106 L38 110 M140 100 L162 96 M140 106 L162 110'),
    ].join(''), 'transform-origin:50% 100%'),
  ].join(''), 'transform-origin:50% 100%');

  items.dog = () => G('an-breathe', [
    G('pa-wagfast', limb('M138 168 Q 170 160 176 128', '#d9a066', 12), 'transform-origin:0% 100%'),
    E(100, 150, 48, 44, '#d9a066'),
    E(100, 162, 24, 26, '#fff1dc'),
    E(80, 190, 14, 9, '#d9a066'), E(120, 190, 14, 9, '#d9a066'),
    P('M66 118 Q 100 132 134 118 L132 128 Q 100 142 68 128 Z', '#ff5d5d'),
    C(100, 136, 7, '#ffd93b'),
    G('pa-head', [
      E(100, 80, 48, 42, '#d9a066'),
      G('pa-ear', P('M58 58 Q 36 66 40 112 Q 54 118 66 96 Q 70 76 58 58 Z', '#8a5a3c'), 'transform-origin:60% 0%'),
      G('pa-ear', P('M142 58 Q 164 66 160 112 Q 146 118 134 96 Q 130 76 142 58 Z', '#8a5a3c'), 'transform-origin:40% 0%'),
      E(100, 98, 24, 17, '#fff1dc'),
      eyes(82, 76, 118, 76, 7),
      E(100, 89, 9, 6, INK, 'n'),
      L('M100 95 L100 102 M90 102 Q 100 110 110 102'),
      G('eo', P('M96 106 Q 100 118 104 106 Z', '#ff8fab', 'th')),
      cheeks(70, 94, 130, 94, 8, 5),
    ].join(''), 'transform-origin:50% 100%'),
  ].join(''), 'transform-origin:50% 100%');

  items.rabbit = () => G('an-hop', [
    G('pa-ears', [
      '<g transform="rotate(-10 80 76)">', E(80, 40, 14, 36, '#e3b98f'), E(80, 44, 6, 24, '#ffb3c8', 'n'), '</g>',
      '<g transform="rotate(10 120 76)">', E(120, 40, 14, 36, '#e3b98f'), E(120, 44, 6, 24, '#ffb3c8', 'n'), '</g>',
    ].join(''), 'transform-origin:50% 100%'),
    C(148, 168, 14, '#ffffff'),
    E(100, 156, 44, 38, '#e3b98f'),
    E(100, 164, 24, 24, '#fff4e6'),
    E(78, 190, 16, 9, '#e3b98f'), E(122, 190, 16, 9, '#e3b98f'),
    E(100, 100, 44, 38, '#e3b98f'),
    eyes(82, 96, 118, 96, 7), cheeks(72, 112, 128, 112, 8, 5),
    P('M95 106 L105 106 L100 112 Z', '#ff8fab'),
    L('M100 112 L100 118 M92 120 Q 96 124 100 118 Q 104 124 108 120'),
  ].join(''), 'transform-origin:50% 100%');

  items.pig = () => G('an-wiggle', [
    G('pa-curl', L('M160 140 q 18 -6 12 -18 q -8 -8 -14 2 q -4 10 8 12'), 'transform-origin:0% 50%'),
    E(100, 140, 64, 48, '#ffb0c4'),
    R(62, 172, 16, 22, 6, '#ffb0c4'), R(122, 172, 16, 22, 6, '#ffb0c4'),
    P('M56 64 L58 34 L84 52 Z', '#ffb0c4'), P('M144 64 L142 34 L116 52 Z', '#ffb0c4'),
    E(100, 92, 52, 44, '#ffb0c4'),
    eyes(78, 84, 122, 84, 7), cheeks(66, 104, 134, 104, 9, 6),
    G('pa-snout', E(100, 106, 22, 15, '#ff8fab') + E(93, 106, 4, 6, INK, 'n') + E(107, 106, 4, 6, INK, 'n'), 'transform-origin:50% 50%'),
    smile(100, 126, 8, 6),
  ].join(''), 'transform-origin:50% 100%');

  // ---- food page
  const apple = (x, y, s, cls) => G(cls, [
    `<g transform="translate(${x} ${y}) scale(${s})">`,
    L('M0 -46 Q 2 -58 8 -64'),
    P('M4 -54 Q 22 -70 34 -56 Q 20 -44 4 -54 Z', '#6cc644'),
    P('M0 -40 C -30 -56 -58 -30 -54 4 C -50 40 -20 54 0 44 C 20 54 50 40 54 4 C 58 -30 30 -56 0 -40 Z', '#ff5d5d'),
    E(-28, -16, 7, 12, '#ffffff', 'n', 'opacity:.7'),
    eyes(-14, 4, 14, 4, 5.5), cheeks(-24, 16, 24, 16, 7, 4.5), smile(0, 16, 7, 6),
    '</g>'].join(''), 'transform-origin:50% 100%');
  items.apples = () => apple(138, 128, 0.82, 'pa-bounce2') + apple(76, 118, 1.0, 'pa-bounce1');

  const banana = (rot, face) => `<g transform="translate(88 30) scale(0.8) rotate(${rot})">` +
    P('M-6 0 C -40 40, -32 116, 30 146 C 42 152, 50 142, 40 134 C 10 100, 4 50, 10 0 Z', '#ffd93b') +
    L('M0 16 C -14 56, -6 100, 24 130') +
    (face ? eyes(-14, 70, 2, 68, 4.2) + cheeks(-18, 80, 4, 78, 4.5, 3) + smile(-6, 82, 5, 4) : '') + '</g>';
  items.bananas = () => G('an-sway', [
    banana(42, false), banana(-42, false), banana(0, true),
    R(78, 14, 20, 22, 6, '#8a5a3c'),
  ].join(''), 'transform-origin:50% 15%');

  const cookie = (x, y, r, face, cls) => G(cls, [
    `<g transform="translate(${x} ${y})">`,
    C(0, 0, r, '#e8b373'),
    E(-r * 0.45, -r * 0.42, r * 0.11, r * 0.09, '#7a4b2a', 'n'),
    E(r * 0.5, -r * 0.3, r * 0.1, r * 0.08, '#7a4b2a', 'n'),
    E(-r * 0.55, r * 0.35, r * 0.1, r * 0.08, '#7a4b2a', 'n'),
    E(r * 0.42, r * 0.5, r * 0.11, r * 0.09, '#7a4b2a', 'n'),
    E(r * 0.05, r * 0.62, r * 0.09, r * 0.07, '#7a4b2a', 'n'),
    face ? eyes(-r * 0.25, -r * 0.05, r * 0.25, -r * 0.05, r * 0.1) + cheeks(-r * 0.42, r * 0.15, r * 0.42, r * 0.15, r * 0.12, r * 0.08) + smile(0, r * 0.18, r * 0.13, r * 0.12)
      : T(`M${-r * 0.2} ${-r * 0.1} l4 4 M${r * 0.1} ${r * 0.1} l4 -3`),
    '</g>'].join(''), 'transform-origin:50% 50%');
  items.cookies = () => cookie(62, 84, 40, false, 'pa-roll1') + cookie(140, 92, 38, false, 'pa-roll2') + cookie(100, 142, 50, true, 'pa-roll3');

  items.icecream = () => G('an-wobble', [
    P('M62 112 L100 196 L138 112 Z', '#f2c27b'),
    T('M74 124 L116 170 M88 116 L124 154 M102 114 L130 138 M126 124 L84 170 M112 116 L76 152 M98 114 L70 138'),
    P('M56 116 Q 52 92 76 86 Q 100 70 124 86 Q 148 92 144 116 Q 136 126 126 118 Q 116 130 104 120 Q 92 132 82 120 Q 70 128 56 116 Z', '#8fe0c0'),
    P('M66 80 Q 64 50 100 44 Q 136 50 134 80 Q 126 90 116 84 Q 106 94 98 86 Q 86 94 78 86 Q 70 92 66 80 Z', '#ff9ec7'),
    G('pa-cherry', L('M100 40 Q 104 22 116 16') + C(100, 36, 11, '#ff4d5e') + WH(96, 32, 3), 'transform-origin:50% 100%'),
    eyes(88, 64, 112, 64, 5), cheeks(80, 74, 120, 74, 6, 4), smile(100, 72, 6, 5),
  ].join(''), 'transform-origin:50% 100%');

  // ---- sea page
  items.fish = () => G('an-swim', [
    G('pa-tail', P('M150 100 L188 66 Q 196 100 188 134 Z', '#ff9f43'), 'transform-origin:0% 50%'),
    P('M90 64 Q 110 34 132 62 Z', '#ff9f43'),
    E(96, 100, 62, 44, '#ff9f43'),
    P('M106 58 Q 92 100 106 142 L122 136 Q 110 100 122 64 Z', '#ffffff', 'th'),
    P('M92 124 Q 100 150 118 136 Z', '#ffb46b'),
    eyes(62, 92, 62, 92, 8), cheeks(56, 112, 56, 112, 8, 5),
    L('M40 112 Q 46 118 52 112'),
    G('eo', `<circle cx="20" cy="70" r="7" class="th bub" style="fill:#e6f7ff"/><circle cx="12" cy="44" r="5" class="th bub b2" style="fill:#e6f7ff"/>`),
  ].join(''), 'transform-origin:50% 50%');

  items.crab = () => G('an-scuttle', [
    T('M52 140 L24 150 L16 170 M56 150 L32 166 L28 186 M148 140 L176 150 L184 170 M144 150 L168 166 L172 186'),
    G('pa-clawL', limb('M60 118 L40 88', '#ff6b5b', 10) + P('M40 94 C 14 92 12 56 34 52 L44 70 L50 56 C 64 64 60 92 40 94 Z', '#ff6b5b'), 'transform-origin:100% 100%'),
    G('pa-clawR', limb('M140 118 L160 88', '#ff6b5b', 10) + P('M160 94 C 186 92 188 56 166 52 L156 70 L150 56 C 136 64 140 92 160 94 Z', '#ff6b5b'), 'transform-origin:0% 100%'),
    limb('M84 112 L80 84', '#ff6b5b', 6), limb('M116 112 L120 84', '#ff6b5b', 6),
    C(80, 80, 12, '#ffffff'), C(120, 80, 12, '#ffffff'),
    eyes(80, 81, 120, 81, 6),
    E(100, 138, 64, 40, '#ff6b5b'),
    cheeks(70, 140, 130, 140, 9, 6), smile(100, 140, 10, 9),
  ].join(''), 'transform-origin:50% 100%');

  items.whale = () => G('an-float', [
    G('pa-spout', [
      P('M70 30 Q 60 10 46 14 M70 30 Q 70 6 70 0 M70 30 Q 80 10 94 14', null),
      C(46, 16, 6, '#9fdcff', 'th'), C(70, 2, 6, '#9fdcff', 'th'), C(94, 16, 6, '#9fdcff', 'th'),
    ].join(''), 'transform-origin:50% 100%'),
    G('pa-tailUp', P('M150 112 Q 170 96 168 64 Q 150 56 152 76 Q 140 62 124 70 Q 142 86 140 110 Z', '#5aa9e6'), 'transform-origin:0% 100%'),
    P('M18 118 Q 14 46 80 40 Q 150 38 160 112 Q 162 160 96 166 Q 26 168 18 118 Z', '#5aa9e6'),
    P('M28 136 Q 90 128 150 134 Q 140 162 96 164 Q 42 166 28 136 Z', '#d4ecff'),
    T('M60 140 L62 160 M84 136 L86 164 M108 136 L108 164 M130 138 L128 158'),
    P('M86 128 Q 102 140 92 152 Q 78 146 86 128 Z', '#3f8fd0'),
    eyes(52, 100, 52, 100, 7), cheeks(46, 118, 46, 118, 9, 6), L('M30 118 Q 40 126 50 120'),
  ].join(''), 'transform-origin:50% 100%');

  items.turtle = () => G('an-paddle', [
    G('pa-flipF', '<g transform="rotate(30 56 150)">' + E(56, 150, 26, 12, '#b5e36b') + '</g>', 'transform-origin:100% 0%'),
    G('pa-flipB', '<g transform="rotate(-30 140 156)">' + E(140, 156, 22, 11, '#b5e36b') + '</g>', 'transform-origin:0% 0%'),
    P('M156 132 l20 8 l-18 8 Z', '#b5e36b'),
    G('pa-head', C(40, 112, 24, '#b5e36b') + eyes(32, 106, 48, 106, 5) + smile(40, 118, 6, 5) + cheeks(28, 118, 52, 118, 5, 3), 'transform-origin:100% 50%'),
    P('M56 134 Q 60 60 110 58 Q 160 60 162 134 Z', '#4caf50'),
    R(50, 128, 118, 14, 7, '#e0c06a'),
    T('M110 60 L110 92 M88 70 L110 92 L134 72 M72 106 L92 96 L110 92 L128 96 L146 108 M92 96 L88 128 M128 96 L132 128'),
  ].join(''), 'transform-origin:50% 100%');

  // ---- girl (I can / I'm)
  function girlFull(o) {
    // o: arms [[sx,sy,ex,ey,hx,hy],[...]], legs likewise, extra pieces before/after
    const arm = (a) => limb(`M${a[0]} ${a[1]} L${a[2]} ${a[3]} L${a[4]} ${a[5]}`, SKIN, 9) + C(a[4], a[5], 7.5, SKIN);
    const leg = (a) => limb(`M${a[0]} ${a[1]} L${a[2]} ${a[3]} L${a[4]} ${a[5]}`, SKIN, 10) + E(a[4] + (a[6] || 0), a[5] + 4, 11, 7, SHOE);
    return [
      o.before || '',
      G('pa-legL', leg(o.legs[0]), o.legOrigin ? 'transform-origin:' + o.legOrigin : ''),
      G('pa-legR', leg(o.legs[1]), o.legOrigin ? 'transform-origin:' + o.legOrigin : ''),
      G('pa-armL', arm(o.arms[0]), 'transform-origin:90% 10%'),
      P(o.dress || 'M86 80 L114 80 L134 138 Q 100 148 66 138 Z', DRESS),
      L('M88 86 Q 100 94 112 86'),
      G('pa-armR', arm(o.arms[1]), 'transform-origin:10% 10%'),
      G('pa-headG', [
        C(66, 46, 13, HAIR), C(134, 46, 13, HAIR),
        C(78, 40, 4.5, '#ff5d8a', 'n'), C(122, 40, 4.5, '#ff5d8a', 'n'),
        C(100, 50, 28, SKIN),
        P('M72 52 Q 70 20 100 20 Q 130 20 128 52 Q 120 36 104 40 Q 98 34 92 40 Q 80 38 72 52 Z', HAIR),
        o.face || (DOT(90, 54, 3.6) + DOT(110, 54, 3.6) + WH(89, 52.6, 1.3) + WH(109, 52.6, 1.3) + smile(100, 63, 6, 5)),
        cheeks(83, 62, 117, 62, 5.5, 3.5),
      ].join(''), 'transform-origin:50% 100%'),
      o.after || '',
    ].join('');
  }
  const note = (x, y, cls) => G('note ' + (cls || ''), P(`M${x} ${y} l0 -22 l12 4 l0 6 l-10 -3 l0 15`, null) + E(x - 4, y, 6, 4.5, INK, 'n') , 'transform-origin:50% 50%');
  const sparkle = (x, y, s, col, cls) => G('spk ' + (cls || ''), P(`M${x} ${y - s} Q ${x} ${y} ${x + s} ${y} Q ${x} ${y} ${x} ${y + s} Q ${x} ${y} ${x - s} ${y} Q ${x} ${y} ${x} ${y - s} Z`, col, 'th'), 'transform-origin:50% 50%');

  items.jump = () => G('an-jump', girlFull({
    arms: [[89, 88, 70, 72, 52, 52], [111, 88, 130, 72, 148, 52]],
    legs: [[93, 138, 78, 152, 84, 170], [107, 138, 122, 152, 116, 170]],
    face: DOT(90, 54, 3.6) + DOT(110, 54, 3.6) + WH(89, 52.6, 1.3) + WH(109, 52.6, 1.3) + P('M92 62 Q 100 72 108 62 Z', '#ff7a8a', 'th'),
    after: G('eo', T('M70 186 L64 194 M100 190 L100 198 M130 186 L136 194')),
  }), 'transform-origin:50% 100%');

  items.run = () => G('an-run', `<g transform="rotate(8 100 140)">` + girlFull({
    arms: [[89, 88, 74, 104, 60, 94], [111, 88, 126, 100, 140, 86]],
    legs: [[93, 138, 82, 156, 64, 162, 0], [107, 138, 126, 148, 122, 172, 6]],
    legOrigin: '50% 0%',
  }) + '</g>' + G('eo', T('M14 90 L40 90 M8 112 L38 112 M18 134 L42 134')), 'transform-origin:50% 100%');

  items.dance = () => G('an-dance', girlFull({
    arms: [[89, 88, 70, 74, 60, 52], [111, 88, 134, 98, 154, 88]],
    legs: [[94, 138, 94, 160, 92, 180], [106, 138, 126, 150, 144, 142, 4]],
    dress: 'M86 80 L114 80 L138 132 Q 100 150 62 140 Z',
    after: note(160, 50, 'n1') + note(34, 110, 'n2'),
  }), 'transform-origin:50% 100%');

  items.sing = () => G('an-sing', girlFull({
    arms: [[89, 88, 70, 96, 54, 82], [111, 88, 126, 104, 124, 82]],
    legs: [[94, 138, 92, 160, 88, 180], [106, 138, 108, 160, 112, 180]],
    face: DOT(90, 52, 3.6) + DOT(110, 52, 3.6) + WH(89, 50.6, 1.3) + WH(109, 50.6, 1.3) + E(100, 65, 5, 6, '#ff7a8a', 'th'),
    after: limb('M126 84 L120 72', '#888899', 5) + C(118, 66, 8, '#b0b0c0') + note(150, 44, 'n1') + note(170, 80, 'n2') + note(40, 40, 'n3'),
  }), 'transform-origin:50% 100%');

  function girlBust(o) {
    return [
      o.behind || '',
      P('M40 200 Q 44 140 100 132 Q 156 140 160 200 Z', o.top || DRESS),
      L('M84 140 Q 100 152 116 140'),
      G('pa-headG', [
        C(42, 70, 22, HAIR), C(158, 70, 22, HAIR),
        C(60, 60, 6.5, '#ff5d8a', 'n'), C(140, 60, 6.5, '#ff5d8a', 'n'),
        C(100, 80, 50, SKIN),
        o.hat || P('M52 82 Q 48 28 100 28 Q 152 28 148 82 Q 136 56 110 62 Q 100 52 90 62 Q 66 58 52 82 Z', HAIR),
        o.face,
        cheeks(70, 100, 130, 100, 10, 6),
      ].join(''), 'transform-origin:50% 100%'),
      o.front || '',
    ].join('');
  }
  const handC = (x, y) => C(x, y, 11, SKIN);

  items.happy = () => G('an-jump', girlBust({
    face: L('M76 84 Q 84 74 92 84 M108 84 Q 116 74 124 84') + P('M84 100 Q 100 126 116 100 Z', '#ff7a8a'),
    behind: limb('M58 160 L36 120 L28 92', SKIN, 12) + handC(28, 88) + limb('M142 160 L164 120 L172 92', SKIN, 12) + handC(172, 88),
    front: sparkle(22, 40, 14, '#ffd93b', 's1') + sparkle(178, 36, 12, '#ffd93b', 's2') + sparkle(186, 150, 9, '#ff8cc6', 's3') + sparkle(16, 150, 9, '#8fd3ff', 's1'),
  }), 'transform-origin:50% 100%');

  items.hungry = () => G('an-rumble', girlBust({
    face: DOT(86, 80, 5) + DOT(114, 80, 5) + WH(84, 77, 1.8) + WH(112, 77, 1.8) + L('M78 68 Q 86 64 94 70 M106 70 Q 114 64 122 68') + E(100, 106, 9, 11, '#ff7a8a', 'th'),
    front: limb('M60 170 L80 186 L96 180', SKIN, 12) + handC(98, 178) + limb('M140 170 L120 186 L106 182', SKIN, 12) + handC(104, 182) +
      G('pa-rumble', T('M62 186 q -8 -4 -4 -10 q 4 -6 -4 -10 M140 186 q 8 -4 4 -10 q -4 -6 4 -10'), 'transform-origin:50% 50%') +
      G('pa-think', [C(132, 62, 4, '#ffffff', 'th'), C(142, 50, 6, '#ffffff', 'th'),
        P('M140 30 Q 136 6 162 6 Q 184 -2 194 16 Q 202 38 182 46 Q 156 54 140 30 Z', '#ffffff'),
        P('M156 38 Q 152 34 156 28 L164 14 Q 168 10 172 14 L180 28 Q 184 34 180 38 Z', '#ffffff'),
        R(161, 28, 14, 10, 2, '#3a3a3a'),
      ].join(''), 'transform-origin:0% 100%'),
  }), 'transform-origin:50% 100%');

  items.sleepy = () => G('an-nod', girlBust({
    hat: P('M50 76 Q 50 24 100 24 Q 140 24 160 40 Q 176 54 178 78 Q 168 70 156 72 Q 152 56 100 54 Q 64 56 50 76 Z', '#7fb2ff') +
      R(46, 64, 108, 18, 9, '#ffffff') + C(178, 82, 10, '#ffffff'),
    face: L('M76 88 Q 84 94 92 88 M108 88 Q 116 94 124 88') + E(100, 110, 8, 10, '#ff7a8a', 'th'),
    front: G('zz', L('M150 40 l12 0 l-12 12 l12 0') + L('M168 18 l9 0 l-9 9 l9 0') + L('M182 0 l7 0 l-7 7 l7 0'), 'transform-origin:0% 100%'),
  }), 'transform-origin:50% 100%');

  items.cold = () => G('an-shiver', girlBust({
    hat: P('M50 80 Q 50 26 100 26 Q 150 26 150 80 Z', '#ff5d5d') + R(46, 68, 108, 18, 9, '#ffffff') + C(100, 22, 12, '#ffffff') +
      T('M70 40 L70 66 M86 32 L86 66 M100 30 L100 66 M114 32 L114 66 M130 40 L130 66'),
    face: DOT(86, 90, 4.5) + DOT(114, 90, 4.5) + WH(84.5, 88, 1.6) + WH(112.5, 88, 1.6) + L('M86 110 l5 -4 l5 4 l5 -4 l5 4 l5 -4'),
    top: '#7fb2ff',
    front: P('M54 134 Q 100 150 146 134 L150 152 Q 100 170 50 152 Z', '#ffd93b') + R(116, 146, 22, 46, 6, '#ffd93b') +
      T('M66 140 L64 156 M84 144 L82 160 M118 144 L120 160 M136 140 L138 156 M118 166 L138 166 M118 178 L138 178') +
      T('M30 70 q -8 8 0 16 q 8 8 0 16 M170 70 q 8 8 0 16 q -8 8 0 16') +
      G('snow', [[20, 20], [178, 12], [186, 120], [14, 128]].map(([x, y], i) =>
        G('flake f' + i, T(`M${x - 9} ${y} L${x + 9} ${y} M${x} ${y - 9} L${x} ${y + 9} M${x - 6} ${y - 6} L${x + 6} ${y + 6} M${x - 6} ${y + 6} L${x + 6} ${y - 6}`), 'transform-origin:50% 50%')).join('')),
  }), 'transform-origin:50% 100%');

  // ------------------------------------------------------------------ frame badges (sentence starters)
  const hand = (pointing) => [
    P('M44 112 Q 40 86 58 80 L120 80 Q 134 80 134 92 Q 134 104 120 104 L96 104', '#ffd9bd'),
    P('M44 112 Q 40 86 58 80 L150 80 Q 162 80 162 92 Q 162 103 150 103 L100 103 Q 110 108 106 118 Q 116 122 112 132 Q 120 138 112 148 Q 104 156 92 150 L64 150 Q 44 146 44 112 Z', '#ffd9bd'),
    T('M100 103 Q 88 106 86 116 M106 118 Q 94 118 92 128 M112 132 Q 100 132 98 140'),
  ].join('');
  const badges = {
    its: () => hand(true),
    itsa: () => hand(true),
    ilike: () => P('M100 156 C 40 118, 30 70, 66 58 C 86 52, 98 66, 100 76 C 102 66, 114 52, 134 58 C 170 70, 160 118, 100 156 Z', '#ff5d7a') + E(72, 80, 8, 12, '#ffffff', 'n', 'opacity:.7'),
    isee: () => [70, 130].map((x) => E(x, 100, 26, 34, '#ffffff') + DOT(x + 4, 104, 13) + WH(x, 98, 4.5) + L(`M${x - 24} 74 L${x - 32} 64 M${x - 12} 68 L${x - 16} 56 M${x + 2} 66 L${x + 2} 54`)).join(''),
    ican: () => [
      P('M30 120 Q 56 90 86 104 Q 98 110 102 100 L100 84 L138 84 L140 140 Q 140 164 114 164 L30 164 Z', '#ffd9bd'),
      E(119, 70, 25, 21, '#ffd9bd'), T('M98 64 L140 64 M98 76 L140 76'), L('M60 112 Q 76 120 90 116'),
      P('M160 40 l4 10 l10 2 l-8 7 l2 10 l-8 -5 l-9 5 l2 -10 l-7 -7 l10 -2 Z', '#ffd93b', 'th'),
      P('M40 60 l3 7 l7 1 l-5 5 l1 7 l-6 -4 l-6 4 l1 -7 l-5 -5 l7 -1 Z', '#ffd93b', 'th'),
    ].join(''),
    im: () => [
      C(100, 82, 40, '#ffd9bd'),
      P('M62 80 Q 60 40 100 40 Q 140 40 138 80 Q 130 62 112 66 Q 100 58 88 66 Q 72 62 62 80 Z', HAIR),
      DOT(88, 86, 4) + DOT(112, 86, 4) + smile(100, 98, 8, 6) + cheeks(78, 96, 122, 96, 6, 4),
      P('M60 172 Q 64 130 100 124 Q 136 130 140 172 Z', DRESS),
      P('M84 156 Q 82 146 92 146 L118 148 L118 140 Q 118 132 126 134 L128 158 Q 128 168 116 168 L92 166 Q 84 164 84 156 Z', '#ffd9bd'),
    ].join(''),
  };

  // ------------------------------------------------------------------ guide bird (200 x 200 box)
  function bird() {
    return `<g class="bird-root">
      <g class="b-body">
        <ellipse cx="78" cy="194" rx="16" ry="5" fill="#f3a03a"/><ellipse cx="122" cy="194" rx="16" ry="5" fill="#f3a03a"/>
        <path d="M70 180 L70 194 M130 180 L130 194" class="o" style="fill:none"/>
        <g class="b-wingL" style="transform-origin:85% 20%"><path d="M38 110 Q 6 120 12 160 Q 30 166 46 148 Z" class="o" style="fill:#5fb4f0"/></g>
        <ellipse cx="100" cy="124" rx="68" ry="66" class="o" style="fill:#7cc8ff"/>
        <ellipse cx="100" cy="146" rx="42" ry="40" class="n" style="fill:#fff6e0"/>
        <g class="b-head">
          <path d="M60 66 Q 54 40 74 38 Q 100 18 128 36 Q 150 40 142 66 Q 100 52 60 66 Z" class="o" style="fill:#ff5d7a"/>
          <path d="M98 26 Q 100 12 108 10" class="o" style="fill:none"/>
          <g class="b-eyes"><circle cx="78" cy="96" r="10" fill="${INK}"/><circle cx="122" cy="96" r="10" fill="${INK}"/>
          <circle cx="74.5" cy="92" r="3.8" fill="#fff"/><circle cx="118.5" cy="92" r="3.8" fill="#fff"/></g>
          <g class="b-blink"><path d="M68 96 Q 78 104 88 96 M112 96 Q 122 104 132 96" class="o" style="fill:none"/></g>
          <ellipse cx="64" cy="116" rx="10" ry="6" fill="#ff9fb5"/><ellipse cx="136" cy="116" rx="10" ry="6" fill="#ff9fb5"/>
          <g class="b-beakL" style="transform-origin:50% 0%"><path d="M88 116 Q 100 136 112 116 Z" class="o" style="fill:#f3a03a"/></g>
          <path d="M86 116 Q 100 100 114 116 Q 100 122 86 116 Z" class="o" style="fill:#ffb84d"/>
        </g>
        <g class="b-wingR" style="transform-origin:8% 50%">
          <path d="M162 110 Q 194 120 188 160 Q 170 166 154 148 Z" class="o" style="fill:#5fb4f0"/>
          <g class="b-brush"><path d="M176 132 L200 84" class="lo" style="stroke-width:13"/><path d="M176 132 L200 84" class="li" style="stroke:#c98c5a;stroke-width:6"/>
          <path d="M196 86 Q 198 66 212 58 Q 214 76 204 90 Z" class="o b-tip" style="fill:#ff5d7a"/></g>
        </g>
      </g>
    </g>`;
  }

  // ------------------------------------------------------------------ small UI icons (100 x 100 box)
  const icons = {
    home: () => P('M18 52 L50 22 L82 52 L74 52 L74 84 L26 84 L26 52 Z', '#ffb86b') + R(42, 60, 16, 24, 4, '#8a5a3c'),
    mic: () => R(38, 16, 24, 44, 12, '#ff5d7a') + L('M28 46 Q 28 70 50 70 Q 72 70 72 46 M50 70 L50 84 M38 86 L62 86'),
    ear: () => P('M34 40 Q 34 14 58 14 Q 82 14 80 40 Q 78 58 64 66 Q 58 70 58 80 Q 56 92 44 90 Q 34 88 36 78', '#ffd9bd') + L('M48 40 Q 48 28 58 28 Q 68 28 66 40 Q 64 48 58 50'),
    star: () => P('M50 8 L62 36 L92 38 L68 58 L76 88 L50 72 L24 88 L32 58 L8 38 L38 36 Z', '#ffd93b'),
    lock: () => R(26, 44, 48, 40, 8, '#c9c9d6') + L('M36 44 L36 32 Q 36 16 50 16 Q 64 16 64 32 L64 44') + DOT(50, 62, 5),
    gear: () => C(50, 50, 22, '#d0d0dc') + C(50, 50, 8, '#ffffff') + [0, 45, 90, 135, 180, 225, 270, 315].map((a) => `<rect x="44" y="14" width="12" height="14" rx="3" class="o" style="fill:#d0d0dc" transform="rotate(${a} 50 50)"/>`).join(''),
    play: () => C(50, 50, 44, '#5fd38a') + P('M40 28 L74 50 L40 72 Z', '#ffffff'),
    next: () => C(50, 50, 44, '#5fd38a') + P('M34 38 L56 38 L56 26 L80 50 L56 74 L56 62 L34 62 Z', '#ffffff'),
    again: () => C(50, 50, 44, '#ffb86b') + L('M70 38 A 24 24 0 1 0 74 56') + P('M62 24 L80 36 L62 46 Z', '#ffffff'),
  };

  // ------------------------------------------------------------------ scenes (1440 x 1000, drawn wider to fill letterbox)
  const W = 1440, H = 1000, X0 = -420, X1 = 1860, Y0 = -320, Y1 = 1320;
  const sky = (c) => R(X0, Y0, X1 - X0, Y1 - Y0, 0, c, 'n');
  const cloud = (x, y, s) => P(`M${x} ${y} q ${-10 * s} ${-36 * s} ${26 * s} ${-36 * s} q ${12 * s} ${-26 * s} ${44 * s} ${-12 * s} q ${30 * s} ${-14 * s} ${44 * s} ${16 * s} q ${30 * s} ${4 * s} ${22 * s} ${32 * s} Z`, '#ffffff');
  const sun = (x, y, r) => C(x, y, r, '#ffd93b') + [0, 45, 90, 135, 180, 225, 270, 315].map((a) => {
    const t = a * Math.PI / 180, c = Math.cos(t), s = Math.sin(t);
    return L(`M${(x + c * (r + 14)).toFixed(1)} ${(y + s * (r + 14)).toFixed(1)} L${(x + c * (r + 34)).toFixed(1)} ${(y + s * (r + 34)).toFixed(1)}`);
  }).join('');
  const tree = (x, y, s, col) => limb(`M${x} ${y} L${x} ${y - 130 * s}`, '#b07a4f', 26 * s) +
    C(x, y - 170 * s, 70 * s, col || '#6cc644') + C(x - 56 * s, y - 130 * s, 50 * s, col || '#6cc644') + C(x + 56 * s, y - 130 * s, 50 * s, col || '#6cc644');
  const tuft = (x, y) => L(`M${x} ${y} l6 -16 l6 16 l6 -12 l6 12`);
  const flowerSmall = (x, y, c) => limb(`M${x} ${y} L${x} ${y - 26}`, '#5cc25a', 4) + [0, 90, 180, 270].map((a) => {
    const t = a * Math.PI / 180;
    return C((x + Math.sin(t) * 9).toFixed(1), (y - 34 - Math.cos(t) * 9).toFixed(1), 7, c);
  }).join('') + C(x, y - 34, 5, '#ffd93b');

  const scenes = {
    park: () => [
      sky('#bfe6ff'), sun(1300, 120, 52), cloud(500, 150, 1.6), cloud(900, 90, 1.2), cloud(-200, 120, 1.3),
      P(`M${X0} 560 Q 200 420 560 520 Q 900 420 1240 500 Q 1500 440 ${X1} 520 L${X1} ${Y1} L${X0} ${Y1} Z`, '#a8e07a'),
      P(`M${X0} 720 Q 400 640 760 700 Q 1100 640 ${X1} 700 L${X1} ${Y1} L${X0} ${Y1} Z`, '#8fd16a'),
      P(`M${X0} 900 Q 300 820 700 850 Q 1100 880 ${X1} 820 L${X1} 960 Q 1100 1010 700 990 Q 300 970 ${X0} 1040 Z`, '#f0d9a8'),
      E(1180, 760, 230, 70, '#8fd3ff'), E(1130, 750, 70, 18, '#6cc644'),
      tree(140, 560, 1.1), tree(1420, 520, 0.8, '#5cb85c'),
      R(560, 640, 160, 20, 8, '#c98c5a'), R(576, 660, 14, 40, 4, '#c98c5a'), R(690, 660, 14, 40, 4, '#c98c5a'), R(566, 610, 140, 16, 8, '#c98c5a'),
      flowerSmall(820, 610, '#ff8cc6'), flowerSmall(860, 630, '#ffd93b'), flowerSmall(780, 640, '#b79cff'), flowerSmall(900, 600, '#ff8a8a'),
      tuft(400, 760), tuft(980, 640), tuft(260, 700), tuft(1350, 680),
    ].join(''),
    farm: () => [
      sky('#cdeeff'), sun(160, 110, 48), cloud(700, 140, 1.4), cloud(1100, 100, 1.1),
      P(`M${X0} 520 Q 300 440 700 500 Q 1100 430 ${X1} 500 L${X1} ${Y1} L${X0} ${Y1} Z`, '#a8e07a'),
      R(860, 250, 340, 300, 10, '#ff6b6b'), P('M840 260 L1030 140 L1220 260 Z', '#c94c4c'),
      R(980, 390, 100, 160, 6, '#ffffff'), L('M980 390 L1080 550 M1080 390 L980 550'),
      R(900, 300, 60, 60, 6, '#ffe8a8'), R(1120, 300, 60, 60, 6, '#ffe8a8'),
      ...[0, 1, 2, 3, 4, 5, 6].map((i) => R(-60 + i * 110, 520, 20, 110, 6, '#ffe2b8')),
      R(-120, 548, 820, 18, 8, '#ffe2b8'), R(-120, 596, 820, 18, 8, '#ffe2b8'),
      E(1340, 620, 90, 60, '#f7d26b'), T('M1280 600 q 60 -10 120 0 M1270 630 q 70 -10 140 0'),
      E(650, 820, 170, 50, '#c49a6c'),
      tuft(300, 760), tuft(860, 700), tuft(1200, 860), tuft(120, 900),
    ].join(''),
    picnic: () => [
      sky('#d4f0ff'), cloud(300, 130, 1.4), cloud(820, 90, 1.2), cloud(1250, 150, 1.0),
      P(`M${X0} 470 Q 400 400 800 450 Q 1200 400 ${X1} 460 L${X1} ${Y1} L${X0} ${Y1} Z`, '#a8e07a'),
      tree(1300, 520, 1.5, '#5cb85c'),
      P('M180 560 L1260 560 L1400 960 L40 960 Z', '#ff8a8a'),
      ...[0, 1, 2, 3, 4, 5].map((i) => T(`M${180 + i * 216} 560 L${40 + i * 272} 960`)),
      T('M154 640 L1288 640 M126 720 L1316 720 M98 800 L1344 800 M70 880 L1372 880'),
      R(1120, 440, 180, 110, 18, '#d9a066'), L('M1140 440 Q 1210 340 1280 440'), T('M1120 480 L1300 480 M1120 515 L1300 515'),
      tuft(60, 520), tuft(700, 480), tuft(1420, 980),
    ].join(''),
    sea: () => [
      sky('#5ec4f0'),
      R(X0, Y0, X1 - X0, 340 - Y0, 0, '#bfe9ff', 'n'),
      P(`M${X0} 340 Q -200 320 0 340 T 400 340 T 800 340 T 1200 340 T 1600 340 T ${X1} 340 L${X1} 360 L${X0} 360 Z`, '#3fb0e8', 'n'),
      L(`M${X0} 340 Q -200 320 0 340 T 400 340 T 800 340 T 1200 340 T 1600 340 T ${X1} 340`),
      P(`M${X0} 880 Q 300 820 700 860 Q 1100 900 ${X1} 840 L${X1} ${Y1} L${X0} ${Y1} Z`, '#f5dca0'),
      limb('M1260 880 Q 1230 800 1270 730 Q 1300 660 1270 600', '#4caf50', 16), limb('M1320 880 Q 1350 810 1320 750', '#4caf50', 14),
      limb('M120 880 Q 90 800 130 720 Q 160 660 130 600', '#4caf50', 16), limb('M60 880 Q 80 820 50 760', '#4caf50', 14),
      E(1000, 880, 110, 50, '#a9a9b8'), E(1090, 900, 60, 34, '#bdbdcc'),
      ...[[300, 500], [320, 440], [1180, 470], [1200, 410], [700, 420]].map(([x, y]) => C(x, y, 10, '#e6f7ff', 'th')),
      P('M980 220 L1160 220 L1130 270 L1010 270 Z', '#ff8a5c'), limb('M1070 220 L1070 120', '#b07a4f', 6), P('M1076 124 L1140 200 L1076 200 Z', '#ffffff'),
      sun(200, 110, 46),
      P('M520 960 l8 -18 l8 18 l18 2 l-14 12 l4 18 l-16 -10 l-16 10 l4 -18 l-14 -12 Z', '#ffb86b'),
    ].join(''),
    play: () => [
      sky('#ffe7f3'),
      ...['#ff8a8a', '#ffc46b', '#ffe66b', '#8fe08a', '#8fd3ff', '#c3a6ff'].map((c, i) => limb(`M${120 + i * 30} 640 A ${600 - i * 30} ${520 - i * 30} 0 0 1 ${1320 - i * 30} 640`, c, 22)),
      cloud(60, 600, 1.6), cloud(1200, 610, 1.6),
      P(`M${X0} 620 Q 400 560 800 600 Q 1200 560 ${X1} 600 L${X1} ${Y1} L${X0} ${Y1} Z`, '#a8e07a'),
      R(940, 440, 380, 30, 10, '#ff6b9a'), R(960, 470, 340, 180, 0, '#fff2c8'), P('M940 470 Q 980 560 960 650 L940 650 Z', '#ff6b9a'), P('M1320 470 Q 1280 560 1300 650 L1320 650 Z', '#ff6b9a'),
      R(920, 650, 420, 60, 10, '#c98c5a'),
      ...[[980, 420], [1060, 420], [1140, 420], [1220, 420], [1300, 420]].map(([x, y]) => C(x, y, 12, '#ffe066')),
      tuft(200, 760), tuft(560, 700), tuft(820, 860), tuft(1400, 900),
    ].join(''),
    home: () => [
      sky('#ffd9a8'), sun(1350, 140, 46), cloud(200, 110, 1.2),
      P(`M${X0} 900 Q 700 860 ${X1} 900 L${X1} ${Y1} L${X0} ${Y1} Z`, '#a8e07a'),
      P('M200 300 L720 60 L1240 300 Z', '#ff8a5c'),
      R(250, 300, 940, 620, 0, '#ffe9c4'),
      L('M720 300 L720 920 M250 610 L1190 610'),
      R(260, 310, 450, 290, 0, '#d8ccff'), R(730, 310, 450, 290, 0, '#cfeaff'), R(260, 620, 450, 290, 0, '#fff0b0'), R(730, 620, 450, 290, 0, '#ffd1e0'),
      R(286, 470, 220, 110, 16, '#ff9fb5'), R(286, 446, 60, 40, 14, '#ffffff'), L('M286 520 L506 520'),
      R(960, 340, 180, 140, 8, '#9fdcff'), L('M1050 340 L1050 480 M960 410 L1140 410'), C(1000, 370, 5, '#ffffff', 'th'), C(1100, 440, 5, '#ffffff', 'th'), C(1020, 450, 4, '#ffffff', 'th'),
      R(330, 800, 300, 22, 8, '#c98c5a'), R(350, 822, 16, 80, 4, '#c98c5a'), R(594, 822, 16, 80, 4, '#c98c5a'), E(480, 794, 50, 10, '#ffffff'),
      R(960, 760, 200, 90, 26, '#8fe0c0'), R(946, 730, 40, 120, 18, '#8fe0c0'), R(1134, 730, 40, 120, 18, '#8fe0c0'),
      R(600, 360, 80, 100, 6, '#ffe066'), L('M640 360 L640 460 M600 410 L680 410'),
    ].join(''),
  };

  // the picture train (last page: sentences of every kind mixed)
  scenes.train = () => {
    const wag = ['#ff8a8a', '#ffc46b', '#ffe66b', '#8fe08a', '#8fd3ff', '#c3a6ff'].map((c, i) => {
      const x = 230 + i * 160;
      return R(x + 146, 716, 22, 12, 4, '#9a9aaa') + R(x, 650, 150, 100, 16, c) + R(x - 6, 640, 162, 22, 11, c) +
        T(`M${x + 20} 700 L${x + 130} 700`) +
        C(x + 36, 768, 25, '#5b5b6b') + C(x + 36, 768, 9, '#dddddd') + C(x + 114, 768, 25, '#5b5b6b') + C(x + 114, 768, 9, '#dddddd');
    }).join('');
    const loco = [
      R(1360, 540, 34, 74, 8, '#5b5b6b'), R(1352, 528, 50, 20, 8, '#5b5b6b'),
      R(1270, 610, 150, 140, 40, '#ff5d5d'),
      R(1186, 530, 110, 220, 14, '#4aa3ff'), R(1172, 508, 138, 30, 12, '#ff5d5d'),
      R(1206, 560, 70, 64, 12, '#cfeaff'),
      P('M1410 720 L1446 768 L1400 768 Z', '#ffd93b'),
      C(1244, 768, 36, '#5b5b6b'), C(1244, 768, 12, '#dddddd'), C(1332, 772, 30, '#5b5b6b'), C(1332, 772, 10, '#dddddd'), C(1396, 776, 24, '#5b5b6b'),
      L('M1244 768 L1332 772'),
      DOT(1340, 664, 7) + DOT(1384, 664, 7) + WH(1337, 661, 2.4) + WH(1381, 661, 2.4) + smile(1362, 686, 14, 10) +
      E(1326, 690, 10, 6, CHEEK, 'n') + E(1400, 690, 10, 6, CHEEK, 'n'),
    ].join('');
    const sleepers = [];
    for (let x = X0; x < X1; x += 64) sleepers.push(R(x, 796, 30, 40, 5, '#c98c5a'));
    return [
      sky('#d6f0ff'), sun(170, 120, 46), cloud(520, 150, 1.3), cloud(980, 110, 1.1), cloud(1500, 160, 1.2),
      P(`M${X0} 560 Q 400 470 800 530 Q 1200 470 ${X1} 540 L${X1} ${Y1} L${X0} ${Y1} Z`, '#a8e07a'),
      tree(60, 560, 0.65, '#5cb85c'), tree(1530, 560, 0.7),
      flowerSmall(600, 940, '#ff8cc6'), flowerSmall(640, 960, '#ffd93b'), flowerSmall(1000, 950, '#b79cff'), tuft(300, 920), tuft(1250, 930),
      sleepers.join(''), R(X0, 800, X1 - X0, 10, 4, '#a9a9b8'), R(X0, 824, X1 - X0, 10, 4, '#a9a9b8'),
      `<g class="train-move">${wag}${loco}</g>`,
    ].join('');
  };
  badges.mix = () => P('M100 22 L124 74 L180 80 L138 118 L150 174 L100 146 L50 174 L62 118 L20 80 L76 74 Z', '#ffd93b') +
    P('M100 58 L112 84 L140 88 L118 106 L124 134 L100 120 L76 134 L82 106 L60 88 L88 84 Z', '#ff8cc6', 'th');
  const crown = () => `<g class="b-crown"><path d="M66 46 L60 6 L84 26 L100 0 L116 26 L140 6 L134 46 Z" class="o" style="fill:#ffd93b"/>
    <circle cx="100" cy="30" r="6" class="th" style="fill:#ff5d7a"/><circle cx="76" cy="36" r="4" class="th" style="fill:#4aa3ff"/><circle cx="124" cy="36" r="4" class="th" style="fill:#5fd38a"/></g>`;

  window.ART = { items, badges, bird, icons, scenes, crown, INK, W, H };
})();
