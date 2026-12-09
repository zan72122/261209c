/* 幾何ユーティリティ：多角形の面積・重心・慣性、点の内外判定、
   はさみの通り道で多角形を2つに切る処理、輪郭の抽出など。 */
(function () {
  'use strict';
  const G = window.G || (window.G = {});
  const Geo = (G.Geo = {});

  Geo.signedArea = function (p) {
    let a = 0;
    for (let i = 0, n = p.length, j = n - 1; i < n; j = i++) a += p[j][0] * p[i][1] - p[i][0] * p[j][1];
    return a * 0.5;
  };
  Geo.area = (p) => Math.abs(Geo.signedArea(p));
  Geo.orient = function (p) {
    if (Geo.signedArea(p) < 0) p.reverse();
    return p;
  };

  // 面積・重心・重心まわりの慣性（密度1）
  Geo.props = function (p) {
    let A = 0, cx = 0, cy = 0, I = 0;
    const n = p.length;
    for (let i = 0, j = n - 1; i < n; j = i++) {
      const x0 = p[j][0], y0 = p[j][1], x1 = p[i][0], y1 = p[i][1];
      const cr = x0 * y1 - x1 * y0;
      A += cr;
      cx += (x0 + x1) * cr;
      cy += (y0 + y1) * cr;
      I += cr * (x0 * x0 + x0 * x1 + x1 * x1 + y0 * y0 + y0 * y1 + y1 * y1);
    }
    A *= 0.5;
    if (Math.abs(A) < 1e-9) return { A: 0, cx: p[0][0], cy: p[0][1], I: 0 };
    cx /= 6 * A;
    cy /= 6 * A;
    I /= 12;
    const Ic = I - A * (cx * cx + cy * cy);
    return { A: Math.abs(A), cx, cy, I: Math.abs(Ic) };
  };

  Geo.inside = function (p, x, y) {
    let c = false;
    for (let i = 0, n = p.length, j = n - 1; i < n; j = i++) {
      const xi = p[i][0], yi = p[i][1], xj = p[j][0], yj = p[j][1];
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
    }
    return c;
  };

  Geo.perimeter = function (p) {
    let L = 0;
    for (let i = 0, n = p.length, j = n - 1; i < n; j = i++) L += Math.hypot(p[i][0] - p[j][0], p[i][1] - p[j][1]);
    return L;
  };
  // まるさ（円なら1）
  Geo.roundness = function (p) {
    const P = Geo.perimeter(p);
    return P > 0 ? (4 * Math.PI * Geo.area(p)) / (P * P) : 0;
  };

  Geo.bbox = function (p) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const q of p) {
      if (q[0] < x0) x0 = q[0];
      if (q[0] > x1) x1 = q[0];
      if (q[1] < y0) y0 = q[1];
      if (q[1] > y1) y1 = q[1];
    }
    return { x0, y0, x1, y1 };
  };

  Geo.segInter = function (ax, ay, bx, by, cx, cy, dx, dy) {
    const rx = bx - ax, ry = by - ay, sx = dx - cx, sy = dy - cy;
    const den = rx * sy - ry * sx;
    if (Math.abs(den) < 1e-12) return null;
    const qx = cx - ax, qy = cy - ay;
    const t = (qx * sy - qy * sx) / den, u = (qx * ry - qy * rx) / den;
    if (t < 0 || t > 1 || u < 0 || u > 1) return null;
    return [t, u];
  };

  Geo.distSeg = function (px, py, ax, ay, bx, by) {
    const dx = bx - ax, dy = by - ay;
    const L = dx * dx + dy * dy;
    let t = L > 0 ? ((px - ax) * dx + (py - ay) * dy) / L : 0;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const qx = ax + dx * t - px, qy = ay + dy * t - py;
    return Math.sqrt(qx * qx + qy * qy);
  };

  Geo.distBoundary = function (p, x, y) {
    let best = Infinity;
    for (let i = 0, n = p.length, j = n - 1; i < n; j = i++) {
      const d = Geo.distSeg(x, y, p[j][0], p[j][1], p[i][0], p[i][1]);
      if (d < best) best = d;
    }
    return best;
  };

  // 線分 p→q と多角形の境界の交点（t順）
  Geo.segPolyHits = function (poly, p, q) {
    const hits = [];
    const n = poly.length;
    for (let i = 0; i < n; i++) {
      const a = poly[i], b = poly[(i + 1) % n];
      const r = Geo.segInter(p[0], p[1], q[0], q[1], a[0], a[1], b[0], b[1]);
      if (r && r[1] < 1) {
        hits.push({ t: r[0], i, pt: [p[0] + (q[0] - p[0]) * r[0], p[1] + (q[1] - p[1]) * r[0]] });
      }
    }
    hits.sort((h1, h2) => h1.t - h2.t);
    // ほぼ同じ位置の重複を取り除く
    const out = [];
    for (const h of hits) {
      const last = out[out.length - 1];
      if (last && Math.abs(last.pt[0] - h.pt[0]) + Math.abs(last.pt[1] - h.pt[1]) < 1e-6) {
        out.pop();
        continue;
      }
      out.push(h);
    }
    return out;
  };

  // 境界上の点の位置（辺番号とパラメータ）
  Geo.locate = function (poly, pt) {
    let best = Infinity, bi = 0, bt = 0;
    const n = poly.length;
    for (let i = 0; i < n; i++) {
      const a = poly[i], b = poly[(i + 1) % n];
      const dx = b[0] - a[0], dy = b[1] - a[1];
      const L = dx * dx + dy * dy;
      let t = L > 0 ? ((pt[0] - a[0]) * dx + (pt[1] - a[1]) * dy) / L : 0;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const qx = a[0] + dx * t - pt[0], qy = a[1] + dy * t - pt[1];
      const d = qx * qx + qy * qy;
      if (d < best) {
        best = d;
        bi = i;
        bt = t;
      }
    }
    return { i: bi, t: bt, d: Math.sqrt(best) };
  };

  function vertsBetween(poly, from, to) {
    const n = poly.length;
    const out = [];
    if (from.i === to.i && from.t <= to.t) return out;
    let k = (from.i + 1) % n;
    for (let guard = 0; guard <= n; guard++) {
      out.push(poly[k]);
      if (k === to.i) break;
      k = (k + 1) % n;
    }
    return out;
  }

  function cleanRing(r) {
    const out = [];
    for (const p of r) {
      const l = out[out.length - 1];
      if (l && Math.abs(l[0] - p[0]) < 0.05 && Math.abs(l[1] - p[1]) < 0.05) continue;
      out.push([p[0], p[1]]);
    }
    while (out.length > 1) {
      const a = out[0], b = out[out.length - 1];
      if (Math.abs(a[0] - b[0]) < 0.05 && Math.abs(a[1] - b[1]) < 0.05) out.pop();
      else break;
    }
    return out;
  }

  // 両端が境界上・途中が内側にある折れ線で多角形を2つに切る
  Geo.splitByChord = function (poly, chord) {
    if (chord.length < 2) return null;
    const A = Geo.locate(poly, chord[0]);
    const B = Geo.locate(poly, chord[chord.length - 1]);
    const p1 = cleanRing(chord.concat(vertsBetween(poly, B, A)));
    const rev = chord.slice().reverse();
    const p2 = cleanRing(rev.concat(vertsBetween(poly, A, B)));
    const out = [];
    for (const p of [p1, p2]) {
      if (p.length >= 3 && Geo.area(p) > 2) out.push(Geo.orient(p));
    }
    return out.length === 2 ? out : null;
  };

  // 折れ線に点を追加（自己交差のループは切り捨てる）
  Geo.chordAppend = function (ch, pt, force) {
    const last = ch[ch.length - 1];
    const dx = pt[0] - last[0], dy = pt[1] - last[1];
    if (!force && dx * dx + dy * dy < 6) return;
    for (let k = 0; k < ch.length - 2; k++) {
      const a = ch[k], b = ch[k + 1];
      const r = Geo.segInter(a[0], a[1], b[0], b[1], last[0], last[1], pt[0], pt[1]);
      if (r) {
        const X = [a[0] + (b[0] - a[0]) * r[0], a[1] + (b[1] - a[1]) * r[0]];
        ch.length = k + 1;
        ch.push(X);
        break;
      }
    }
    ch.push([pt[0], pt[1]]);
  };

  // 多角形の内部の代表点
  Geo.interiorPoint = function (p) {
    const pr = Geo.props(p);
    if (Geo.inside(p, pr.cx, pr.cy) && Geo.distBoundary(p, pr.cx, pr.cy) > 1) return [pr.cx, pr.cy];
    const bb = Geo.bbox(p);
    let best = null, bd = -1;
    for (let k = 1; k < 8; k++) {
      const y = bb.y0 + ((bb.y1 - bb.y0) * k) / 8;
      const xs = [];
      for (let i = 0, n = p.length, j = n - 1; i < n; j = i++) {
        const yi = p[i][1], yj = p[j][1];
        if (yi > y !== yj > y) xs.push(p[i][0] + ((y - yi) * (p[j][0] - p[i][0])) / (yj - yi));
      }
      xs.sort((a, b) => a - b);
      for (let m = 0; m + 1 < xs.length; m += 2) {
        const w = xs[m + 1] - xs[m];
        if (w > bd) {
          bd = w;
          best = [(xs[m] + xs[m + 1]) / 2, y];
        }
      }
    }
    return best || [pr.cx, pr.cy];
  };

  // 内側でいちばん広い場所（顔の置き場所さがし）
  Geo.bestSpot = function (p, pref, prefW) {
    const bb = Geo.bbox(p);
    const step = Math.max(3, Math.min(bb.x1 - bb.x0, bb.y1 - bb.y0) / 14);
    let best = null, bs = -Infinity, bc = 0;
    for (let y = bb.y0 + step / 2; y < bb.y1; y += step) {
      for (let x = bb.x0 + step / 2; x < bb.x1; x += step) {
        if (!Geo.inside(p, x, y)) continue;
        const c = Geo.distBoundary(p, x, y);
        const d = pref ? Math.hypot(x - pref[0], y - pref[1]) : 0;
        const s = c - (prefW || 0) * d;
        if (s > bs) {
          bs = s;
          best = [x, y];
          bc = c;
        }
      }
    }
    if (!best) {
      best = Geo.interiorPoint(p);
      bc = Geo.distBoundary(p, best[0], best[1]);
    }
    // 少しだけ細かく探す
    for (let it = 0; it < 2; it++) {
      const s2 = step / (it + 2);
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          const x = best[0] + dx * s2, y = best[1] + dy * s2;
          if (!Geo.inside(p, x, y)) continue;
          const c = Geo.distBoundary(p, x, y);
          const d = pref ? Math.hypot(x - pref[0], y - pref[1]) : 0;
          const s = c - (prefW || 0) * d;
          if (s > bs) {
            bs = s;
            best = [x, y];
            bc = c;
          }
        }
    }
    return { x: best[0], y: best[1], c: bc };
  };

  // Douglas-Peucker（閉じた多角形）
  function dp(pts, a, b, tol, keep) {
    let md = 0, mi = -1;
    for (let i = a + 1; i < b; i++) {
      const d = Geo.distSeg(pts[i][0], pts[i][1], pts[a][0], pts[a][1], pts[b][0], pts[b][1]);
      if (d > md) {
        md = d;
        mi = i;
      }
    }
    if (md > tol && mi > 0) {
      keep[mi] = 1;
      dp(pts, a, mi, tol, keep);
      dp(pts, mi, b, tol, keep);
    }
  }
  Geo.simplify = function (p, tol) {
    const n = p.length;
    if (n < 8) return p;
    // いちばん遠い2点で分けて処理
    let far = 0, fd = 0;
    for (let i = 1; i < n; i++) {
      const d = (p[i][0] - p[0][0]) ** 2 + (p[i][1] - p[0][1]) ** 2;
      if (d > fd) {
        fd = d;
        far = i;
      }
    }
    const pts = p.concat([p[0]]);
    const keep = new Uint8Array(n + 1);
    keep[0] = keep[far] = keep[n] = 1;
    dp(pts, 0, far, tol, keep);
    dp(pts, far, n, tol, keep);
    const out = [];
    for (let i = 0; i < n; i++) if (keep[i]) out.push(p[i]);
    return out.length >= 3 ? out : p;
  };

  // 長い辺を細かく分ける
  Geo.subdivide = function (p, maxLen) {
    const out = [];
    const n = p.length;
    for (let i = 0; i < n; i++) {
      const a = p[i], b = p[(i + 1) % n];
      out.push([a[0], a[1]]);
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const k = Math.floor(L / maxLen);
      for (let m = 1; m <= k; m++) {
        const t = m / (k + 1);
        out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
      }
    }
    return out;
  };

  // 2つの多角形の重なり面積（格子サンプリングの近似）
  Geo.overlapArea = function (p, q, step) {
    step = step || 4;
    const b1 = Geo.bbox(p), b2 = Geo.bbox(q);
    const x0 = Math.max(b1.x0, b2.x0), x1 = Math.min(b1.x1, b2.x1);
    const y0 = Math.max(b1.y0, b2.y0), y1 = Math.min(b1.y1, b2.y1);
    if (x0 >= x1 || y0 >= y1) return 0;
    let c = 0;
    for (let y = y0 + step / 2; y < y1; y += step)
      for (let x = x0 + step / 2; x < x1; x += step) if (Geo.inside(p, x, y) && Geo.inside(q, x, y)) c++;
    return c * step * step;
  };

  // 2つの多角形の境界の最短距離（めやす）
  Geo.polyDist = function (p, q) {
    let best = Infinity;
    for (const a of p) {
      if (Geo.inside(q, a[0], a[1])) return 0;
      const d = Geo.distBoundary(q, a[0], a[1]);
      if (d < best) best = d;
    }
    for (const a of q) {
      if (Geo.inside(p, a[0], a[1])) return 0;
      const d = Geo.distBoundary(p, a[0], a[1]);
      if (d < best) best = d;
    }
    return best;
  };

  // B から T を引く（T の輪郭のうち B の内側の部分で B を切っていく）
  // 返り値: { keep: [多角形...], removed: [多角形...] } / T が B を横切らないときは null
  Geo.subtract = function (B, T) {
    const n = T.length;
    let start = -1;
    for (let i = 0; i < n; i++)
      if (!Geo.inside(B, T[i][0], T[i][1])) {
        start = i;
        break;
      }
    if (start < 0) return null;
    // T の輪郭をたどって B の内側の折れ線を集める
    const chords = [];
    let cur = null;
    let inside = false;
    for (let k = 0; k < n; k++) {
      const p = T[(start + k) % n], q = T[(start + k + 1) % n];
      const hits = Geo.segPolyHits(B, p, q);
      for (const h of hits) {
        if (!inside) {
          cur = [h.pt];
          inside = true;
        } else {
          cur.push(h.pt);
          chords.push(cur);
          cur = null;
          inside = false;
        }
      }
      if (inside) cur.push([q[0], q[1]]);
    }
    if (!chords.length) return null;
    let pieces = [B.map((p) => [p[0], p[1]])];
    for (const ch of chords) {
      if (ch.length < 2) continue;
      // 折れ線の途中の点がどの片に入っているか
      const mid = ch.length > 2 ? ch[Math.floor(ch.length / 2)] : [(ch[0][0] + ch[1][0]) / 2, (ch[0][1] + ch[1][1]) / 2];
      let idx = -1;
      for (let i = 0; i < pieces.length; i++)
        if (Geo.inside(pieces[i], mid[0], mid[1])) {
          idx = i;
          break;
        }
      if (idx < 0) continue;
      const sp = Geo.splitByChord(pieces[idx], ch);
      if (!sp) continue;
      pieces.splice(idx, 1, sp[0], sp[1]);
    }
    const keep = [], removed = [];
    for (const pc of pieces) {
      const ip = Geo.interiorPoint(pc);
      if (Geo.inside(T, ip[0], ip[1])) removed.push(pc);
      else keep.push(pc);
    }
    return { keep, removed };
  };

  // 陰関数の等高線（マーチングスクエア）で輪郭を作る
  Geo.contour = function (f, x0, y0, x1, y1, step) {
    const nx = Math.ceil((x1 - x0) / step) + 1, ny = Math.ceil((y1 - y0) / step) + 1;
    const v = new Float32Array(nx * ny);
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) v[j * nx + i] = f(x0 + i * step, y0 + j * step);
    const P = (i, j) => [x0 + i * step, y0 + j * step];
    const val = (i, j) => v[j * nx + i];
    const pts = new Map();
    const adj = new Map();
    const edgePt = (key, i0, j0, i1, j1) => {
      if (!pts.has(key)) {
        const a = val(i0, j0), b = val(i1, j1);
        const t = a / (a - b);
        const pa = P(i0, j0), pb = P(i1, j1);
        pts.set(key, [pa[0] + (pb[0] - pa[0]) * t, pa[1] + (pb[1] - pa[1]) * t]);
      }
      return key;
    };
    const link = (a, b) => {
      if (!adj.has(a)) adj.set(a, []);
      if (!adj.has(b)) adj.set(b, []);
      adj.get(a).push(b);
      adj.get(b).push(a);
    };
    for (let j = 0; j < ny - 1; j++)
      for (let i = 0; i < nx - 1; i++) {
        const a = val(i, j) < 0, b = val(i + 1, j) < 0, c = val(i + 1, j + 1) < 0, d = val(i, j + 1) < 0;
        const es = [];
        if (a !== b) es.push(edgePt('h' + i + ',' + j, i, j, i + 1, j));
        if (b !== c) es.push(edgePt('v' + (i + 1) + ',' + j, i + 1, j, i + 1, j + 1));
        if (d !== c) es.push(edgePt('h' + i + ',' + (j + 1), i, j + 1, i + 1, j + 1));
        if (a !== d) es.push(edgePt('v' + i + ',' + j, i, j, i, j + 1));
        if (es.length === 2) link(es[0], es[1]);
        else if (es.length === 4) {
          const center = (val(i, j) + val(i + 1, j) + val(i + 1, j + 1) + val(i, j + 1)) / 4 < 0;
          if (center === a) {
            link(es[0], es[1]);
            link(es[2], es[3]);
          } else {
            link(es[0], es[3]);
            link(es[1], es[2]);
          }
        }
      }
    const seen = new Set();
    let bestLoop = null, bestA = 0;
    for (const k of adj.keys()) {
      if (seen.has(k)) continue;
      const loop = [];
      let prev = null, cur = k;
      for (let guard = 0; guard < 100000; guard++) {
        seen.add(cur);
        loop.push(pts.get(cur));
        const nb = adj.get(cur);
        let nxt = nb[0] === prev ? nb[1] : nb[0];
        if (nxt === undefined || nxt === k) break;
        if (seen.has(nxt)) break;
        prev = cur;
        cur = nxt;
      }
      const A = Geo.area(loop);
      if (A > bestA) {
        bestA = A;
        bestLoop = loop;
      }
    }
    return bestLoop ? Geo.orient(bestLoop) : null;
  };

  // 楕円の符号付き距離（近似）
  Geo.sdEllipse = function (x, y, e) {
    let u = x - e.x, w = y - e.y;
    if (e.r) {
      const c = Math.cos(-e.r), s = Math.sin(-e.r);
      const uu = c * u - s * w;
      w = s * u + c * w;
      u = uu;
    }
    const k = Math.sqrt((u / e.rx) ** 2 + (w / e.ry) ** 2);
    const g = Math.sqrt((u / (e.rx * e.rx)) ** 2 + (w / (e.ry * e.ry)) ** 2);
    if (g < 1e-6) return -Math.min(e.rx, e.ry);
    return ((k - 1) * k) / g;
  };
  Geo.smin = function (a, b, k) {
    const h = Math.max(k - Math.abs(a - b), 0) / k;
    return Math.min(a, b) - (h * h * k) / 4;
  };
})();
