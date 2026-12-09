/* 剛体物理：紙の多角形を剛体として扱い、床・壁・天井・一方通行の台（積み木・鍵盤・ピアノの上）と
   頂点ごとの接触で押し返す。紙どうしはぶつからない（紙は重なれる）。 */
(function () {
  'use strict';
  const G = window.G;
  const Geo = G.Geo;
  const P = (G.Phys = {});

  P.GRAV = 1900;
  P.world = {
    floor: 785,
    wallL: 45,
    wallR: 1555,
    ceil: 6,
    plats: [],
  };

  let nextId = 1;

  // part: { paper, poly(デザイン座標), xf:{a,x,y}(デザイン→ボディ), face, alive }
  class Body {
    constructor(kind) {
      this.id = nextId++;
      this.kind = kind; // 'animal' | 'scrap'
      this.parts = [];
      this.x = 0;
      this.y = 0;
      this.a = 0;
      this.vx = 0;
      this.vy = 0;
      this.w = 0;
      this.mass = 1;
      this.I = 1;
      this.invM = 1;
      this.invI = 1;
      this.pts = [];
      this.area = 0;
      this.ground = null;
      this.groundT = 0;
      this.air = 0;
      this.held = null;
      this.frozen = false;
      this.mu = kind === 'scrap' ? 0.9 : 0.75;
      this.e = kind === 'scrap' ? 0.05 : 0.18;
      this.flPh = Math.random() * 10;
      this.flF = 2.5 + Math.random() * 2.5;
      this.contactsUp = 0;
      this.impact = 0;
      this.impactPlat = null;
      this.keyHits = null;
    }

    partLocal(part) {
      const c = Math.cos(part.xf.a), s = Math.sin(part.xf.a);
      return part.poly.map((p) => [c * p[0] - s * p[1] + part.xf.x, s * p[0] + c * p[1] + part.xf.y]);
    }
    partWorld(part) {
      const lp = this.partLocal(part);
      const c = Math.cos(this.a), s = Math.sin(this.a);
      return lp.map((p) => [this.x + c * p[0] - s * p[1], this.y + s * p[0] + c * p[1]]);
    }
    toWorld(lx, ly) {
      const c = Math.cos(this.a), s = Math.sin(this.a);
      return [this.x + c * lx - s * ly, this.y + s * lx + c * ly];
    }
    toLocal(wx, wy) {
      const c = Math.cos(this.a), s = Math.sin(this.a);
      const dx = wx - this.x, dy = wy - this.y;
      return [c * dx + s * dy, -s * dx + c * dy];
    }
    // ワールド → パーツのデザイン座標
    toDesign(part, wx, wy) {
      const l = this.toLocal(wx, wy);
      const c = Math.cos(part.xf.a), s = Math.sin(part.xf.a);
      const dx = l[0] - part.xf.x, dy = l[1] - part.xf.y;
      return [c * dx + s * dy, -s * dx + c * dy];
    }
    designToWorld(part, dx, dy) {
      const c = Math.cos(part.xf.a), s = Math.sin(part.xf.a);
      return this.toWorld(c * dx - s * dy + part.xf.x, s * dx + c * dy + part.xf.y);
    }
    // パーツのワールド角度
    partAngle(part) {
      return this.a + part.xf.a;
    }

    rebuild() {
      let A = 0, cx = 0, cy = 0;
      const info = [];
      for (const part of this.parts) {
        const lp = this.partLocal(part);
        const pr = Geo.props(lp);
        info.push(pr);
        A += pr.A;
        cx += pr.cx * pr.A;
        cy += pr.cy * pr.A;
      }
      if (A <= 0) return;
      cx /= A;
      cy /= A;
      for (const part of this.parts) {
        part.xf.x -= cx;
        part.xf.y -= cy;
      }
      const c = Math.cos(this.a), s = Math.sin(this.a);
      const wcx = c * cx - s * cy, wcy = s * cx + c * cy;
      this.x += wcx;
      this.y += wcy;
      // 重心が動いた分の速度
      this.vx += -this.w * wcy;
      this.vy += this.w * wcx;
      let I = 0;
      for (let i = 0; i < this.parts.length; i++) {
        const pr = info[i];
        const dx = pr.cx - cx, dy = pr.cy - cy;
        I += pr.I + pr.A * (dx * dx + dy * dy);
      }
      const dens = this.kind === 'scrap' ? 0.0006 : 0.001;
      this.area = A;
      this.mass = A * dens;
      this.I = I * dens;
      this.invM = 1 / this.mass;
      this.invI = 1 / this.I;
      const pts = [];
      let r = 0;
      for (const part of this.parts) {
        const lp = Geo.subdivide(this.partLocal(part), this.kind === 'scrap' ? 12 : 8);
        for (const p of lp) {
          pts.push(p[0], p[1]);
          const d = Math.hypot(p[0], p[1]);
          if (d > r) r = d;
        }
      }
      this.pts = pts;
      this.radius = r;
    }

    // ワールドでの外接矩形
    aabb() {
      const c = Math.cos(this.a), s = Math.sin(this.a);
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      const p = this.pts;
      for (let i = 0; i < p.length; i += 2) {
        const wx = this.x + c * p[i] - s * p[i + 1], wy = this.y + s * p[i] + c * p[i + 1];
        if (wx < x0) x0 = wx;
        if (wx > x1) x1 = wx;
        if (wy < y0) y0 = wy;
        if (wy > y1) y1 = wy;
      }
      return { x0, y0, x1, y1 };
    }

    containsWorld(wx, wy, pad) {
      for (const part of this.parts) {
        const d = this.toDesign(part, wx, wy);
        if (Geo.inside(part.poly, d[0], d[1])) return part;
      }
      if (pad) {
        let best = null, bd = pad;
        for (const part of this.parts) {
          const d = this.toDesign(part, wx, wy);
          const dist = Geo.distBoundary(part.poly, d[0], d[1]);
          if (dist < bd) {
            bd = dist;
            best = part;
          }
        }
        return best;
      }
      return null;
    }
  }
  P.Body = Body;

  const contacts = [];
  for (let i = 0; i < 600; i++) contacts.push({ rx: 0, ry: 0, nx: 0, ny: 0, sep: 0, jn: 0, jt: 0, vn0: 0, plat: null });

  P.step = function (bodies, dt, time) {
    const W = P.world, g = P.GRAV;
    for (const b of bodies) {
      if (b.frozen) continue;
      // --- 速度の更新
      if (b.held) {
        const h = b.held;
        const tx = h.tx, ty = h.ty;
        const T = 0.055;
        let dvx = (tx - b.x) / T, dvy = (ty - b.y) / T;
        const sp = Math.hypot(dvx, dvy);
        if (sp > 2600) {
          dvx *= 2600 / sp;
          dvy *= 2600 / sp;
        }
        const k = Math.min(1, dt * 28);
        b.vx += (dvx - b.vx) * k;
        b.vy += (dvy - b.vy) * k;
        let da = h.ta - b.a;
        while (da > Math.PI) da -= Math.PI * 2;
        while (da < -Math.PI) da += Math.PI * 2;
        b.w += (da * 14 - b.w) * Math.min(1, dt * 12);
      } else if (b.kind === 'scrap') {
        const airborne = b.groundT > 0.05 ? 0 : 1;
        b.vy += g * 0.42 * dt;
        const dr = 2.4;
        b.vx -= b.vx * dr * dt;
        b.vy -= b.vy * dr * dt * (b.vy > 0 ? 1 : 0.4);
        if (airborne) {
          b.flPh += dt * b.flF;
          b.vx += Math.sin(b.flPh) * 260 * dt;
          b.w += (Math.cos(b.flPh) * 3.2 - b.w) * dt * 2.2;
        }
      } else {
        b.vy += g * dt;
        const dr = b.noDrag ? 0 : b.air > 0 ? 0.08 : 0.02;
        b.vx -= b.vx * dr * dt;
        b.vy -= b.vy * dr * dt;
      }

      // --- 接触の検出（予測接触）
      let nc = 0;
      const c = Math.cos(b.a), s = Math.sin(b.a);
      const pts = b.pts;
      const plats = W.plats;
      // いちばん下の高さ（台に乗れるのは下のほうの点だけ）
      let lowY = -Infinity;
      for (let i = 0; i < pts.length; i += 2) {
        const wy = b.y + s * pts[i] + c * pts[i + 1];
        if (wy > lowY) lowY = wy;
      }
      for (let i = 0; i < pts.length; i += 2) {
        const lx = pts[i], ly = pts[i + 1];
        const rx = c * lx - s * ly, ry = s * lx + c * ly;
        const wx = b.x + rx, wy = b.y + ry;
        const pvx = b.vx - b.w * ry, pvy = b.vy + b.w * rx;
        const lookY = 2 + Math.abs(pvy) * dt, lookX = 2 + Math.abs(pvx) * dt;
        let sep = W.floor - wy;
        if (sep < lookY && nc < contacts.length) setC(contacts[nc++], rx, ry, 0, -1, sep, null);
        sep = wy - W.ceil;
        if (sep < lookY && nc < contacts.length) setC(contacts[nc++], rx, ry, 0, 1, sep, null);
        sep = wx - W.wallL;
        if (sep < lookX && nc < contacts.length) setC(contacts[nc++], rx, ry, 1, 0, sep, null);
        sep = W.wallR - wx;
        if (sep < lookX && nc < contacts.length) setC(contacts[nc++], rx, ry, -1, 0, sep, null);
        if (!b.dropThrough) {
          for (let k = 0; k < plats.length; k++) {
            const pl = plats[k];
            if (wx < pl.x0 || wx > pl.x1) continue;
            sep = pl.y - wy;
            if (sep < lookY && sep > -2.5 && wy > lowY - 12 && nc < contacts.length) setC(contacts[nc++], rx, ry, 0, -1, sep, pl);
          }
        }
      }
      // 当たり始めの相対速度
      for (let k = 0; k < nc; k++) {
        const ct = contacts[k];
        const vx = b.vx - b.w * ct.ry, vy = b.vy + b.w * ct.rx;
        ct.vn0 = vx * ct.nx + vy * ct.ny;
      }
      // --- 拘束の解決（逐次インパルス）
      const iters = 10;
      for (let it = 0; it < iters; it++) {
        for (let k = 0; k < nc; k++) {
          const ct = contacts[k];
          const rx = ct.rx, ry = ct.ry, nx = ct.nx, ny = ct.ny;
          let vx = b.vx - b.w * ry, vy = b.vy + b.w * rx;
          const vn = vx * nx + vy * ny;
          let target = ct.sep > 0 ? -ct.sep / dt : Math.min(240, (-0.35 * ct.sep) / dt);
          if (ct.sep <= 0.5 && ct.vn0 < -160) target = Math.max(target, -b.e * ct.vn0);
          const rn = rx * ny - ry * nx;
          const kn = b.invM + rn * rn * b.invI;
          let dj = (target - vn) / kn;
          const j0 = ct.jn;
          ct.jn = Math.max(0, j0 + dj);
          dj = ct.jn - j0;
          b.vx += dj * nx * b.invM;
          b.vy += dj * ny * b.invM;
          b.w += dj * rn * b.invI;
          // 摩擦
          if (ct.jn > 0) {
            vx = b.vx - b.w * ry;
            vy = b.vy + b.w * rx;
            const tx = -ny, ty = nx;
            const vt = vx * tx + vy * ty;
            const rt = rx * ty - ry * tx;
            const kt = b.invM + rt * rt * b.invI;
            let djt = -vt / kt;
            const t0 = ct.jt;
            const lim = b.mu * ct.jn;
            ct.jt = Math.max(-lim, Math.min(lim, t0 + djt));
            djt = ct.jt - t0;
            b.vx += djt * tx * b.invM;
            b.vy += djt * ty * b.invM;
            b.w += djt * rt * b.invI;
          }
        }
      }
      // 接地の情報
      let up = 0, bestPlat = undefined, bestY = -Infinity, maxImp = 0, impPlat = null;
      let keyHits = null;
      for (let k = 0; k < nc; k++) {
        const ct = contacts[k];
        if (ct.ny < -0.5 && (ct.jn > 1e-7 || (ct.sep < 0.6 && ct.vn0 < 25))) {
          up++;
          const wy = b.y + ct.ry;
          if (wy > bestY) {
            bestY = wy;
            bestPlat = ct.plat;
          }
          if (-ct.vn0 > maxImp) {
            maxImp = -ct.vn0;
            impPlat = ct.plat;
          }
          if (ct.plat && ct.plat.keys) {
            if (!keyHits) keyHits = [];
            keyHits.push(b.x + ct.rx);
          }
        }
      }
      b.contactsUp = up;
      b.keyHits = keyHits;
      if (up > 0) {
        b.ground = bestPlat || 'floor';
        if (b.air > 0.06 && b.stick) {
          // ねらった着地はぴたっと止まる
          b.vx *= 0.12;
          b.w *= 0.1;
          b.stick = false;
        }
        if (b.air > 0.06) {
          b.impact = maxImp;
          b.impactPlat = impPlat || 'floor';
        }
        b.air = 0;
        b.groundT += dt;
        // 転がり抵抗
        b.w -= b.w * Math.min(1, dt * (b.kind === 'scrap' ? 6 : 0.9));
      } else {
        b.ground = null;
        b.groundT = 0;
        b.air += dt;
      }
      if (!b.held) {
        const maxW = 16;
        if (b.w > maxW) b.w = maxW;
        if (b.w < -maxW) b.w = -maxW;
      }
      // --- 位置の更新
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.a += b.w * dt;
      if (b.a > Math.PI) b.a -= Math.PI * 2;
      if (b.a < -Math.PI) b.a += Math.PI * 2;
    }
  };

  function setC(ct, rx, ry, nx, ny, sep, plat) {
    ct.rx = rx;
    ct.ry = ry;
    ct.nx = nx;
    ct.ny = ny;
    ct.sep = sep;
    ct.jn = 0;
    ct.jt = 0;
    ct.plat = plat;
  }
})();
