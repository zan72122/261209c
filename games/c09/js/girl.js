'use strict';
// ---------- 女の子（ブランコの座標系：原点＝吊り点、下向きがくさりの方向） ----------
const SEAT_Y = SW.chainL * 140; // 座面の高さ（ローカル）
const GIRL = {
  lean: -0.1, legExt: 0, float: 0, reach: 0, reachAng: -1.2, look: 0,
  mouth: 0, happy: 0, blink: 0, focus: 0,
  walk: 0, footN: [20, SEAT_Y + 60], footF: [20, SEAT_Y + 60],
  idleT: 0,
  hair: null,
};

function rot(x, y, a) { const c = Math.cos(a), s = Math.sin(a); return [x * c - y * s, x * s + y * c]; }

function girlJoints() {
  const G = GIRL, J = {};
  const lean = G.lean;
  const ux = -Math.sin(lean), uy = -Math.cos(lean); // 上向き
  const fx = Math.cos(lean), fy = -Math.sin(lean);  // 前向き
  J.u = [ux, uy]; J.f = [fx, fy];
  J.hip = [-9 + G.float * 3, SEAT_Y - 7 - G.float * 15];
  J.sh = [J.hip[0] + ux * 40 + fx * 1, J.hip[1] + uy * 40 + fy * 1];
  J.neck = [J.hip[0] + ux * 45 + fx * 2.5, J.hip[1] + uy * 45 + fy * 2.5];
  J.headAng = -lean * 0.55 - G.look;
  J.head = [J.hip[0] + ux * 57 + fx * 7, J.hip[1] + uy * 57 + fy * 7];
  J.torsoAng = -lean;
  // 脚
  const legs = (off, ext, foot) => {
    const hip = [J.hip[0] + off[0], J.hip[1] + off[1]];
    let knee, ankle, footAng;
    if (G.walk > 0.01 && foot) {
      // 足を地面に（IK）
      const t = [lerp(0, foot[0], G.walk), lerp(0, foot[1], G.walk)];
      const auto = legAuto(hip, ext);
      const tx = lerp(auto.ankle[0], foot[0], G.walk), ty = lerp(auto.ankle[1], foot[1], G.walk);
      const a = ik2(hip[0], hip[1], tx, ty, 36, 34, 1), b = ik2(hip[0], hip[1], tx, ty, 36, 34, -1);
      const pick = a[0] > b[0] ? a : b;
      knee = [pick[0], pick[1]]; ankle = [pick[2], pick[3]];
      const sa = Math.atan2(ankle[1] - knee[1], ankle[0] - knee[0]);
      footAng = lerp(auto.footAng, sa - 1.2, G.walk);
      void t;
    } else {
      const au = legAuto(hip, ext);
      knee = au.knee; ankle = au.ankle; footAng = au.footAng;
    }
    return { hip, knee, ankle, footAng };
  };
  J.legN = legs([0, 0], G.legExt, G.footN);
  J.legF = legs([2, -2], G.legExt * 0.92 + 0.04, G.footF);
  // 腕：くさりをにぎる
  J.gripN = [0.5, SEAT_Y - 42 - G.float * 12];
  J.gripF = [1.5, SEAT_Y - 44 - G.float * 12];
  const arm = (sh, grip, reach) => {
    let tx = grip[0], ty = grip[1];
    if (reach > 0) {
      const rx = sh[0] + Math.cos(G.reachAng) * 44, ry = sh[1] + Math.sin(G.reachAng) * 44;
      tx = lerp(tx, rx, reach); ty = lerp(ty, ry, reach);
    }
    const a = ik2(sh[0], sh[1], tx, ty, 21, 21, 1), b = ik2(sh[0], sh[1], tx, ty, 21, 21, -1);
    const sc = (p) => p[1] - p[0] * 0.1;
    const pick = reach > 0.5 ? (a[1] > b[1] ? a : b) : (sc(a) > sc(b) ? a : b);
    return { sh, elbow: [pick[0], pick[1]], wrist: [pick[2], pick[3]], hand: [tx, ty] };
  };
  J.armF = arm([J.sh[0] + 2, J.sh[1] - 1.5], J.gripF, 0);
  J.armN = arm([J.sh[0] - 1, J.sh[1] + 1], J.gripN, G.reach);
  return J;
}
function legAuto(hip, e) {
  let at, kn;
  if (e >= 0) { at = lerp(0.06, -0.32, e); kn = lerp(1.42, 0.12, e); }
  else { at = lerp(0.06, 0.28, -e); kn = lerp(1.42, 2.25, -e); }
  const knee = [hip[0] + Math.cos(at) * 36, hip[1] + Math.sin(at) * 36];
  const sa = at + kn;
  const ankle = [knee[0] + Math.cos(sa) * 34, knee[1] + Math.sin(sa) * 34];
  const footAng = sa - 1.45 + Math.max(0, e) * 0.55;
  return { knee, ankle, footAng };
}

// ---------- 髪（ふたつ結び）：世界座標で揺れる ----------
function hairInit(anchors) {
  GIRL.hair = anchors.map((a) => { const pts = []; for (let i = 0; i < 7; i++) pts.push({ x: a[0] - i * 2, y: a[1] + i * 5.5, px: a[0] - i * 2, py: a[1] + i * 5.5 }); return pts; });
}
function hairStep(anchors, dt, wind) {
  if (!GIRL.hair) hairInit(anchors);
  const gY = 1372, segL = 5.8;
  const n = Math.max(1, Math.ceil(dt / (1 / 120)));
  const h = dt / n;
  for (let s = 0; s < n; s++) {
    for (let t = 0; t < GIRL.hair.length; t++) {
      const pts = GIRL.hair[t];
      pts[0].x = anchors[t][0]; pts[0].y = anchors[t][1];
      for (let i = 1; i < pts.length; i++) {
        const p = pts[i];
        const vx = (p.x - p.px) * 0.985, vy = (p.y - p.py) * 0.985;
        p.px = p.x; p.py = p.y;
        const turb = Math.sin(perfT * 9 + i * 1.7 + t * 2) * wind * 160;
        p.x += vx + (wind * 420 + turb) * h * h;
        p.y += vy + (gY + turb * 0.6) * h * h;
      }
      for (let it = 0; it < 3; it++) {
        for (let i = 1; i < pts.length; i++) {
          const a = pts[i - 1], b = pts[i];
          const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1e-3;
          const diff = (d - segL) / d;
          if (i === 1) { b.x -= dx * diff; b.y -= dy * diff; }
          else { a.x += dx * diff * 0.5; a.y += dy * diff * 0.5; b.x -= dx * diff * 0.5; b.y -= dy * diff * 0.5; }
        }
        // 曲げの硬さ：ひとつ飛ばしの点の距離を保ち、房が鋭く折れないようにする
        for (let i = 2; i < pts.length; i++) {
          const a = pts[i - 2], b = pts[i];
          const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1e-3;
          const dmin = segL * 1.55;
          if (d < dmin) {
            const k = (dmin - d) / d;
            if (i === 2) { b.x += dx * k; b.y += dy * k; }
            else { a.x -= dx * k * 0.5; a.y -= dy * k * 0.5; b.x += dx * k * 0.5; b.y += dy * k * 0.5; }
          }
        }
        pts[0].x = anchors[t][0]; pts[0].y = anchors[t][1];
      }
    }
  }
}

// ---------- 描く ----------
function drawShoe(g, ankle, ang, s, L, dark) {
  g.save(); g.translate(ankle[0], ankle[1]); g.rotate(ang);
  const sh = dark ? darken(pal('shoe', s), 0.2) : pal('shoe', s);
  const so = dark ? darken(pal('sole', s), 0.15) : pal('sole', s);
  // 靴下（白）
  g.fillStyle = css(dark ? darken(pal('sole', s), 0.12) : pal('sole', s));
  g.beginPath(); g.ellipse(0, -5, 5.5, 4.5, 0, 0, TAU); g.fill();
  // くつ
  const gr = g.createLinearGradient(0, -6, 0, 6);
  gr.addColorStop(0, css(lighten(sh, 0.25))); gr.addColorStop(1, css(darken(sh, 0.12)));
  g.fillStyle = gr;
  g.beginPath();
  g.moveTo(-6.5, 4); g.lineTo(-6.8, -1.5); g.quadraticCurveTo(-5, -5.5, 0, -4.8);
  g.quadraticCurveTo(8, -4.2, 13, -1.5); g.quadraticCurveTo(17.5, 0.5, 17, 4);
  g.closePath(); g.fill();
  // ソール
  g.fillStyle = css(so);
  g.beginPath(); g.moveTo(-7, 3.2); g.lineTo(17.4, 3.2); g.quadraticCurveTo(17.6, 6.2, 15, 6.4); g.lineTo(-5.5, 6.4); g.quadraticCurveTo(-7.5, 6, -7, 3.2); g.fill();
  // マジックテープ
  g.fillStyle = css(darken(sh, 0.15)); g.fillRect(2, -4.6, 3, 6.5);
  g.fillStyle = css(lighten(sh, 0.5), 0.5); g.fillRect(2.4, -4.4, 1, 6);
  g.restore();
}
function drawLeg(g, leg, s, L, dark) {
  const p = dark ? darken(pal('pants', s), 0.18) : pal('pants', s);
  const pl = dark ? pal('pants', s) : pal('pantsLt', s);
  const pd = darken(pal('pants', s), 0.4);
  drawShoe(g, leg.ankle, leg.footAng, s, L, dark);
  capsule(g, leg.knee[0], leg.knee[1], leg.ankle[0], leg.ankle[1], 7.2, 5.6, p, pl, pd, L[0], L[1]);
  capsule(g, leg.hip[0], leg.hip[1], leg.knee[0], leg.knee[1], 9.5, 7.4, p, pl, pd, L[0], L[1]);
}
function drawArm(g, arm, s, L, dark, gripShape) {
  const j = dark ? darken(pal('jacket', s), 0.2) : pal('jacket', s);
  const jl = dark ? pal('jacket', s) : pal('jacketLt', s);
  const jd = pal('jacketDk', s);
  capsule(g, arm.sh[0], arm.sh[1], arm.elbow[0], arm.elbow[1], 7.8, 6.6, j, jl, jd, L[0], L[1]);
  capsule(g, arm.elbow[0], arm.elbow[1], arm.wrist[0], arm.wrist[1], 6.6, 5.6, j, jl, jd, L[0], L[1]);
  // 袖口
  const dx = arm.wrist[0] - arm.elbow[0], dy = arm.wrist[1] - arm.elbow[1], l = Math.hypot(dx, dy) || 1;
  const cx = arm.wrist[0] - dx / l * 2, cy = arm.wrist[1] - dy / l * 2;
  g.fillStyle = css(darken(j, 0.12));
  g.beginPath(); g.ellipse(cx, cy, 2.4, 5.8, Math.atan2(dy, dx), 0, TAU); g.fill();
  // 手
  const sk = dark ? darken(pal('skin', s), 0.12) : pal('skin', s);
  const hx = arm.wrist[0] + dx / l * 3.5, hy = arm.wrist[1] + dy / l * 3.5;
  if (gripShape) {
    // にぎりこぶし
    const gr = g.createRadialGradient(hx + L[0] * 2, hy + L[1] * 2, 0.5, hx, hy, 6);
    gr.addColorStop(0, css(lighten(sk, 0.15))); gr.addColorStop(1, css(pal('skinDk', s)));
    g.fillStyle = gr;
    g.beginPath(); g.ellipse(hx, hy, 5.4, 4.6, Math.atan2(dy, dx), 0, TAU); g.fill();
    g.strokeStyle = css(pal('skinDk', s), 0.8); g.lineWidth = 0.7;
    const a = Math.atan2(dy, dx);
    for (let i = -1; i <= 1; i++) { g.beginPath(); g.moveTo(hx + Math.cos(a) * 1.5 + Math.cos(a + 1.57) * i * 1.6, hy + Math.sin(a) * 1.5 + Math.sin(a + 1.57) * i * 1.6); g.lineTo(hx + Math.cos(a) * 4.5 + Math.cos(a + 1.57) * i * 1.6, hy + Math.sin(a) * 4.5 + Math.sin(a + 1.57) * i * 1.6); g.stroke(); }
  } else {
    // ひらいた手（空へのばす）
    const a = Math.atan2(dy, dx);
    g.save(); g.translate(hx, hy); g.rotate(a);
    g.fillStyle = css(sk);
    g.beginPath(); g.ellipse(2, 0, 5, 4.2, 0, 0, TAU); g.fill();
    for (let i = 0; i < 4; i++) { const fa = (i - 1.5) * 0.28; g.save(); g.rotate(fa); g.beginPath(); g.ellipse(8, 0, 4.2, 1.3, 0, 0, TAU); g.fill(); g.restore(); }
    g.save(); g.rotate(-1.1); g.beginPath(); g.ellipse(5, 0, 3.4, 1.4, 0, 0, TAU); g.fill(); g.restore();
    g.restore();
  }
}
function drawTorso(g, J, s, L) {
  g.save(); g.translate(J.hip[0], J.hip[1]); g.rotate(J.torsoAng);
  const Lt = rot(L[0], L[1], -J.torsoAng);
  const j = pal('jacket', s), jl = pal('jacketLt', s), jd = pal('jacketDk', s);
  // フード
  g.fillStyle = css(darken(j, 0.12));
  g.beginPath(); g.ellipse(-9, -44, 9, 7.5, -0.35, 0, TAU); g.fill();
  g.fillStyle = css(jd, 0.6); g.beginPath(); g.ellipse(-8, -43, 5.5, 4.2, -0.35, 0, TAU); g.fill();
  // 胴（ふくらんだジャンパー）
  const path = () => {
    g.beginPath();
    g.moveTo(-15, 8);
    g.bezierCurveTo(-4, 11, 8, 11, 15, 8);
    g.bezierCurveTo(19, 0, 19, -14, 16, -26);
    g.bezierCurveTo(14, -35, 10, -41, 4, -44);
    g.lineTo(-5, -44);
    g.bezierCurveTo(-13, -42, -17, -34, -17.5, -22);
    g.bezierCurveTo(-18, -10, -17.5, 2, -15, 8);
    g.closePath();
  };
  path();
  const gr = g.createLinearGradient(-18 * Lt[0] - 20 * Lt[1] * 0, -20 * Lt[1], 18 * Lt[0], 20 * Lt[1] * 0 - 20 * Lt[1] * -1);
  const lx = Lt[0], ly = Lt[1];
  const g2 = g.createLinearGradient(-lx * 20, -18 - ly * 22, lx * 20, -18 + ly * 22);
  g2.addColorStop(0, css(jd)); g2.addColorStop(0.5, css(j)); g2.addColorStop(1, css(jl));
  void gr;
  g.fillStyle = g2; g.fill();
  // キルティングのふくらみ
  g.save(); path(); g.clip();
  for (const yy of [-6, -18, -30]) {
    g.strokeStyle = css(jd, 0.55); g.lineWidth = 1.1;
    g.beginPath(); g.moveTo(-19, yy); g.quadraticCurveTo(0, yy + 3.5, 19, yy - 1); g.stroke();
    g.strokeStyle = css(jl, 0.45); g.lineWidth = 2.2;
    g.beginPath(); g.moveTo(-19, yy - 4); g.quadraticCurveTo(0, yy - 1, 19, yy - 5); g.stroke();
  }
  // ファスナー
  g.strokeStyle = css(darken(jd, 0.2), 0.7); g.lineWidth = 0.9;
  g.beginPath(); g.moveTo(15.5, 8); g.bezierCurveTo(18.5, -4, 18, -16, 15, -27); g.stroke();
  g.restore();
  // えり
  g.fillStyle = css(darken(j, 0.06));
  g.beginPath(); g.moveTo(-6, -45); g.quadraticCurveTo(0, -49, 7, -44.5); g.lineTo(5, -41); g.quadraticCurveTo(0, -43, -6, -41); g.closePath(); g.fill();
  g.restore();
}
function drawHead(g, J, s, L) {
  const G = GIRL;
  g.save(); g.translate(J.head[0], J.head[1]); g.rotate(J.headAng);
  const Lh = rot(L[0], L[1], -J.headAng);
  const skin = pal('skin', s), skd = pal('skinDk', s);
  const hair = pal('hair', s), hl = pal('hairLt', s);
  // 首
  g.fillStyle = css(skd);
  g.beginPath(); g.ellipse(-1, 13, 5.5, 6, 0, 0, TAU); g.fill();
  // 後ろの髪（頭の後ろのふくらみ）
  g.fillStyle = css(hair);
  g.beginPath(); g.ellipse(-3, -3, 15.8, 15.4, 0, 0, TAU); g.fill();
  // 顔
  const fg = g.createRadialGradient(4 + Lh[0] * 8, -2 + Lh[1] * 8, 2, 2, 0, 19);
  fg.addColorStop(0, css(lighten(skin, 0.12))); fg.addColorStop(0.65, css(skin)); fg.addColorStop(1, css(skd));
  g.fillStyle = fg;
  g.beginPath();
  g.moveTo(2, -15);
  g.quadraticCurveTo(12, -14, 14.6, -5);
  g.quadraticCurveTo(15.6, -1.5, 16.9, 1.2);
  g.quadraticCurveTo(17.2, 2.6, 15.3, 3.4);
  g.quadraticCurveTo(15.2, 5.2, 15.6, 6.6);
  g.quadraticCurveTo(15.4, 8.2, 14.2, 8.7);
  g.quadraticCurveTo(14.6, 10.4, 13, 11.6);
  g.quadraticCurveTo(9.5, 15, 3, 13.6);
  g.lineTo(-5, 11);
  g.lineTo(-6, -6);
  g.closePath(); g.fill();
  // ほっぺ
  const cg = g.createRadialGradient(8.5, 6, 0, 8.5, 6, 5);
  cg.addColorStop(0, 'rgba(255,120,130,0.42)'); cg.addColorStop(1, 'rgba(255,120,130,0)');
  g.fillStyle = cg; g.beginPath(); g.arc(8.5, 6, 5, 0, TAU); g.fill();
  // 耳
  g.fillStyle = css(skin); g.beginPath(); g.ellipse(-2.5, 2.5, 3.6, 4.8, 0.15, 0, TAU); g.fill();
  g.strokeStyle = css(skd); g.lineWidth = 0.9; g.beginPath(); g.ellipse(-2.3, 2.6, 1.9, 2.9, 0.15, -1.2, 2.2); g.stroke();
  // 髪：上と後ろ、前髪
  g.fillStyle = css(hair);
  g.beginPath();
  g.moveTo(-6.5, 6);
  g.quadraticCurveTo(-4, -1, 1, -5.5);
  g.quadraticCurveTo(4, -6.5, 5.5, -7.2);
  g.lineTo(7.2, -5.6); g.lineTo(8.4, -7.6); g.lineTo(10.4, -5.9); g.lineTo(11.6, -7.8); g.lineTo(13.4, -6.6);
  g.quadraticCurveTo(14, -12, 9, -16);
  g.quadraticCurveTo(1, -21, -9, -16.5);
  g.quadraticCurveTo(-18, -11, -18, -1);
  g.quadraticCurveTo(-17.5, 7, -12, 11);
  g.quadraticCurveTo(-9, 9, -6.5, 6);
  g.closePath(); g.fill();
  // 髪のつや
  g.strokeStyle = css(hl, 0.55 + 0.25 * s); g.lineWidth = 1.6;
  g.beginPath(); g.arc(-2, -2, 14.5, -2.3 + Lh[0] * 0.2, -1.0 + Lh[0] * 0.2); g.stroke();
  g.strokeStyle = css(hl, 0.3); g.lineWidth = 0.8;
  g.beginPath(); g.moveTo(-12, -10); g.quadraticCurveTo(-4, -16, 6, -12); g.stroke();
  // まゆ
  g.strokeStyle = css(mixc(hair, skin, 0.25)); g.lineWidth = 1.1; g.lineCap = 'round';
  const by = G.focus > 0.5 ? -5.2 : -5.9 - G.float * 1.2;
  g.beginPath(); g.moveTo(8.2, by + 0.4); g.quadraticCurveTo(10.3, by - 1, 12.4, by + (G.focus > 0.5 ? 0.6 : 0)); g.stroke();
  // 目
  const closed = Math.max(G.blink, G.happy);
  if (closed > 0.5) {
    g.strokeStyle = css(hex('#2a1c16')); g.lineWidth = 1.3;
    g.beginPath();
    if (G.happy > 0.5) { g.moveTo(8.2, -0.5); g.quadraticCurveTo(10, -3.2, 12, -0.6); }
    else { g.moveTo(8.2, -0.8); g.quadraticCurveTo(10, 0.4, 12, -0.6); }
    g.stroke();
  } else {
    const ey = -1.3, eh = 3 * (1 - G.focus * 0.25);
    g.fillStyle = css(hex('#24170f'));
    g.beginPath(); g.ellipse(10.4, ey, 1.9, eh, 0.05, 0, TAU); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.95)'; g.beginPath(); g.arc(10.9, ey - 1.2, 0.8, 0, TAU); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.5)'; g.beginPath(); g.arc(10.0, ey + 1.3, 0.4, 0, TAU); g.fill();
    g.strokeStyle = css(hex('#24170f')); g.lineWidth = 1.2;
    g.beginPath(); g.moveTo(8.2, ey - eh * 0.8); g.quadraticCurveTo(10.5, ey - eh * 1.25, 12.6, ey - eh * 0.6); g.stroke();
  }
  // 口
  const m = G.mouth;
  if (m > 0.25) {
    g.fillStyle = css(hex('#a8343f'));
    g.beginPath(); g.moveTo(12.6, 7.4); g.quadraticCurveTo(14.6, 6.8, 15.4, 7.2); g.quadraticCurveTo(15.2, 8 + m * 3.5, 13.4, 8.6 + m * 3.2); g.quadraticCurveTo(12.2, 8.4 + m * 2, 12.6, 7.4); g.fill();
    g.fillStyle = css(hex('#f07a86'));
    g.beginPath(); g.ellipse(13.8, 8.4 + m * 2.4, 1.3, 0.9, 0, 0, TAU); g.fill();
  } else if (G.focus > 0.5) {
    g.strokeStyle = css(hex('#b0505a')); g.lineWidth = 1.1;
    g.beginPath(); g.moveTo(12.8, 8.1); g.lineTo(14.9, 7.8); g.stroke();
  } else {
    g.strokeStyle = css(hex('#b0505a')); g.lineWidth = 1.1;
    g.beginPath(); g.moveTo(12.4, 7.6); g.quadraticCurveTo(13.8, 9.2, 15.2, 7.3); g.stroke();
  }
  g.lineCap = 'butt';
  g.restore();
}
function headToLocal(J, x, y) {
  const r = rot(x, y, J.headAng);
  return [J.head[0] + r[0], J.head[1] + r[1]];
}
function drawPigtail(g, pts, s, L, far) {
  if (!pts) return;
  const hair = far ? darken(pal('hair', s), 0.15) : pal('hair', s);
  const hl = pal('hairLt', s);
  // 太さが先へいくほど細くなる房（丸い端の線を重ねて描くので、折れても尖らない）
  const n = pts.length;
  const wid = (i) => lerp(4.4, 0.9, Math.pow(i / (n - 1), 1.3));
  const fill = far ? hair : lighten(hair, 0.06);
  const edge = mixc(fill, darken(hair, 0.5), 0.6);
  g.lineCap = 'round'; g.lineJoin = 'round';
  for (let pass = 0; pass < 2; pass++) {
    g.strokeStyle = css(pass ? fill : edge);
    for (let i = 0; i < n - 1; i++) {
      g.lineWidth = (wid(i) + wid(i + 1)) + (pass ? 0 : 1.6);
      g.beginPath(); g.moveTo(pts[i][0], pts[i][1]); g.lineTo(pts[i + 1][0], pts[i + 1][1]); g.stroke();
    }
  }
  g.strokeStyle = css(hl, far ? 0.25 : 0.5); g.lineWidth = 0.9;
  g.beginPath();
  for (let i = 0; i < n - 1; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[i + 1];
    const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, o = wid(i) * 0.4;
    const x = pts[i][0] + dy / l * o, y = pts[i][1] - dx / l * o;
    if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
  }
  g.stroke();
  g.lineCap = 'butt'; g.lineJoin = 'miter';
  // 髪ゴム（ぽんぽん）
  const tie = far ? darken(hex('#ff8fb8'), 0.2) : hex('#ff8fb8');
  g.fillStyle = css(mixc(mixc(tie, [150, 150, 150], 0.2 * (1 - s)), WHITE, 0));
  g.beginPath(); g.arc(pts[0][0], pts[0][1], 3.6, 0, TAU); g.fill();
  g.fillStyle = css(lighten(tie, 0.4), 0.8); g.beginPath(); g.arc(pts[0][0] + 1, pts[0][1] - 1.2, 1.4, 0, TAU); g.fill();
}

// 体（手前の腕以外）を描く
function drawGirlBody(g, J, s, L, hairLocal) {
  drawPigtail(g, hairLocal[1], s, L, true);
  drawArm(g, J.armF, s, L, true, true);
  drawLeg(g, J.legF, s, L, true);
  drawLeg(g, J.legN, s, L, false);
  drawTorso(g, J, s, L);
  drawHead(g, J, s, L);
  drawPigtail(g, hairLocal[0], s, L, false);
}
function drawGirlNearArm(g, J, s, L) {
  drawArm(g, J.armN, s, L, false, GIRL.reach < 0.5);
}
