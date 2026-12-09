'use strict';
// ---------- the hallway, rooms, window and the outside ----------
const WORLD = {
  HW: 1.25, HH: 2.7, END: -22.5, BACK: 2.0, WALL_T: 0.15,
  DOOR_Z: [-6.0, -11.5, -17.0],
  LAMPS: [0.5, -2.5, -5.5, -8.5, -11.5, -14.5, -17.5, -20.5],
  WIN: { x0: -1.0, x1: 1.0, y0: 0.8, y1: 2.3 },
  GROUND: -4.0,
};

const World = {
  meshes: [],      // {mesh, tex, tint, emit, spec, glass, model, mode, region, refl}
  doors: [],       // runtime doors
  init(gl) {
    const W = WORLD, HW = W.HW, HH = W.HH, END = W.END, BACK = W.BACK, T = W.WALL_T;
    this.tex = {
      floor: G.texture(Paint.floor(), { repeat: true, aniso: 16 }),
      plaster: G.texture(Paint.plaster(), { repeat: true, aniso: 4 }),
      wains: G.texture(Paint.wainscot(), { repeat: true, aniso: 8 }),
      ceil: G.texture(Paint.ceiling(), { repeat: true, aniso: 8 }),
      wood: G.texture(Paint.wood(30, 46), { repeat: true }),
      woodL: G.texture(Paint.wood(34, 60, 52), { repeat: true }),
      white: G.texture(Paint.white(), { repeat: true }),
      fabric: G.texture(Paint.fabric(), { repeat: true }),
      roomWall: G.texture(Paint.plaster([226, 234, 226]), { repeat: true }),
      fx: G.texture(Paint.fx(), { premul: true }),
    };
    const tx = this.tex;
    const add = (geo, o) => { const m = Object.assign({ mesh: geo.build(), tint: [1, 1, 1], emit: [0, 0, 0], spec: 0, glass: null, model: null, mode: -1, refl: true }, o); this.meshes.push(m); return m; };

    // ---- floor (separate: uses reflection shader)
    const fg = new Geo();
    fg.planeY(0, -HW, HW, BACK, END, 1, 2.5, 5, 0.5, 0);
    this.floor = fg.build();

    // ---- side walls with door openings
    const doorHalf = 0.475, doorH = 1.95, transY0 = 2.04, transY1 = 2.42, wainsH = 0.92;
    const plaster = new Geo(), wains = new Geo(), trim = new Geo(), dark = new Geo(), jamb = new Geo();
    const transom = new Geo();
    for (const side of [-1, 1]) {
      const X = side * HW, dir = -side;
      // intervals along z without doors
      const holes = W.DOOR_Z.map(z => [z + doorHalf, z - doorHalf]);
      let zStart = BACK;
      const segs = [];
      for (const [h0, h1] of holes) { segs.push([zStart, h0]); zStart = h1; }
      segs.push([zStart, END]);
      for (const [a, b] of segs) {
        wains.wallX(X, a, b, 0.0, wainsH, dir, 1, 1);
        plaster.wallX(X, a, b, wainsH, HH, dir, 1.2, 1.2);
      }
      for (const z of W.DOOR_Z) {
        const a = z + doorHalf, b = z - doorHalf;
        plaster.wallX(X, a, b, doorH, transY0, dir, 1.2, 1.2);
        plaster.wallX(X, a, b, transY1, HH, dir, 1.2, 1.2);
        // transom glass (frosted, glows with room light)
        transom.wallX(X + side * 0.02, a, b, transY0, transY1, dir, 1, 1);
        // jambs (inner faces of the opening)
        jamb.wallZ(a, X, X + side * T, 0, doorH, -1, 1, 1);
        jamb.wallZ(b, X, X + side * T, 0, doorH, 1, 1, 1);
        jamb.planeY(doorH, Math.min(X, X + side * T), Math.max(X, X + side * T), a, b, -1, 1, 1);
        // casing trims around the door (hallway side)
        const tx0 = X - side * 0.018, tx1 = X;
        trim.box(tx0, tx1, 0, doorH + 0.06, a, a + 0.06, 0.5);
        trim.box(tx0, tx1, 0, doorH + 0.06, b - 0.06, b, 0.5);
        trim.box(tx0, tx1, doorH, doorH + 0.06, b - 0.06, a + 0.06, 0.5);
        trim.box(tx0, tx1, transY1, transY1 + 0.04, b - 0.06, a + 0.06, 0.5);
        trim.box(tx0, tx1, transY0 - 0.03, transY0, b - 0.06, a + 0.06, 0.5);
        // threshold rail on the floor
        dark.box(X - side * 0.02, X + side * T, 0, 0.008, b, a, 0.5);
      }
      // skirting board & wainscot cap rail along the whole wall (with gaps at doors)
      for (const [a, b] of segs) {
        trim.box(X - side * 0.012, X, 0, 0.09, b, a, 0.5);
        trim.box(X - side * 0.03, X, wainsH - 0.01, wainsH + 0.035, b, a, 0.5);
        // picture rail high up
        trim.box(X - side * 0.012, X, 2.2, 2.23, b, a, 0.5);
      }
    }
    // back wall (behind start) and end wall with the window
    plaster.wallZ(BACK, -HW, HW, wainsH, HH, -1, 1.2, 1.2);
    wains.wallZ(BACK, -HW, HW, 0, wainsH, -1, 1, 1);
    const w = W.WIN;
    wains.wallZ(END, -HW, HW, 0, w.y0, 1, 1, 1);
    plaster.wallZ(END, -HW, w.x0, w.y0, HH, 1, 1.2, 1.2);
    plaster.wallZ(END, w.x1, HW, w.y0, HH, 1, 1.2, 1.2);
    plaster.wallZ(END, w.x0, w.x1, w.y1, HH, 1, 1.2, 1.2);
    trim.box(-HW, HW, 0, 0.09, END, END + 0.012, 0.5);
    trim.box(-HW, HW, 0, 0.09, BACK - 0.012, BACK, 0.5);
    trim.box(-HW, HW, wainsH - 0.01, wainsH + 0.035, BACK - 0.03, BACK, 0.5);
    // window reveal (jambs through the wall thickness)
    jamb.wallX(w.x0, END, END - T, w.y0, w.y1, 1, 1, 1);
    jamb.wallX(w.x1, END, END - T, w.y0, w.y1, -1, 1, 1);
    jamb.planeY(w.y1, w.x0, w.x1, END, END - T, -1, 1, 1);
    // ceiling
    const ceil = new Geo();
    ceil.planeY(HH, -HW, HW, BACK, END, -1, 1.2, 1.2);

    add(plaster, { tex: tx.plaster, tint: [1, 0.99, 0.97], spec: 0.0 });
    add(wains, { tex: tx.wains, spec: 0.12 });
    add(trim, { tex: tx.wood, spec: 0.3 });
    add(jamb, { tex: tx.plaster, mode: 0 });
    add(dark, { tex: tx.white, tint: [0.25, 0.24, 0.22], spec: 0.4 });
    add(ceil, { tex: tx.ceil });
    this.transom = add(transom, { tex: tx.white, tint: [0.8, 0.82, 0.84], emit: [0.32, 0.33, 0.33], mode: 0 });

    // ---- ceiling lamps (LED panels with a frame)
    const lamp = new Geo(), lampFrame = new Geo();
    for (const z of W.LAMPS) {
      lamp.planeY(HH - 0.012, -0.3, 0.3, z + 0.6, z - 0.6, -1, 1, 1);
      lampFrame.box(-0.33, 0.33, HH - 0.01, HH, z - 0.63, z + 0.63, 1);
    }
    add(lampFrame, { tex: tx.white, tint: [0.93, 0.93, 0.92], mode: 0 });
    this.lampMesh = add(lamp, { tex: tx.white, tint: [1, 1, 1], emit: [5.5, 5.3, 5.0], mode: 0 });

    // ---- window sill (inside) and the aluminium frame + glass
    const sill = new Geo();
    sill.box(w.x0 - 0.08, w.x1 + 0.08, w.y0 - 0.03, w.y0, END - T, END + 0.06, 0.5);
    add(sill, { tex: tx.woodL, spec: 0.4, mode: 0 });
    const alu = new Geo();
    const fz0 = END - 0.11, fz1 = END - 0.05;
    const bar = 0.035;
    alu.box(w.x0, w.x1, w.y0, w.y0 + bar, fz0, fz1, 1);
    alu.box(w.x0, w.x1, w.y1 - bar, w.y1, fz0, fz1, 1);
    alu.box(w.x0, w.x0 + bar, w.y0, w.y1, fz0, fz1, 1);
    alu.box(w.x1 - bar, w.x1, w.y0, w.y1, fz0, fz1, 1);
    // left sash (closed) and the right sash slid behind it -> right half open
    const sash = (xa, xb, za, zb) => {
      alu.box(xa, xb, w.y0 + bar, w.y0 + bar + 0.04, za, zb, 1);
      alu.box(xa, xb, w.y1 - bar - 0.04, w.y1 - bar, za, zb, 1);
      alu.box(xa, xa + 0.04, w.y0 + bar, w.y1 - bar, za, zb, 1);
      alu.box(xb - 0.04, xb, w.y0 + bar, w.y1 - bar, za, zb, 1);
    };
    sash(w.x0 + bar, 0.02, END - 0.08, END - 0.06);
    sash(w.x0 + bar + 0.04, 0.06, END - 0.10, END - 0.085);
    this.alu = add(alu, { tex: tx.white, tint: [0.78, 0.79, 0.8], spec: 0.9, mode: -1 });
    const glass = new Geo();
    glass.wallZ(END - 0.07, w.x0 + bar + 0.04, 0.02 - 0.04, w.y0 + bar + 0.04, w.y1 - bar - 0.04, 1, 1, 1);
    glass.wallZ(END - 0.093, w.x0 + bar + 0.08, 0.06 - 0.04, w.y0 + bar + 0.04, w.y1 - bar - 0.04, 1, 1, 1);
    this.glass = glass.build();
    // curtain rod
    const rod = new Geo();
    rod.box(w.x0 - 0.35, w.x1 + 0.35, w.y1 + 0.16, w.y1 + 0.19, END + 0.07, END + 0.1, 1);
    rod.box(w.x0 - 0.36, w.x0 - 0.33, w.y1 + 0.12, w.y1 + 0.2, END, END + 0.1, 1);
    rod.box(w.x1 + 0.33, w.x1 + 0.36, w.y1 + 0.12, w.y1 + 0.2, END, END + 0.1, 1);
    add(rod, { tex: tx.white, tint: [0.75, 0.74, 0.72], spec: 0.6, mode: 0 });
    // curtains: two cloth grids
    this.curtains = [];
    for (const side of [-1, 1]) {
      const cg = new Geo();
      const nx = 28, ny = 16;
      const xOuter = side < 0 ? w.x0 - 0.3 : w.x1 + 0.3, xInner = side < 0 ? w.x0 + 0.3 : w.x1 - 0.3;
      const yTop = w.y1 + 0.17, yBot = 0.62, z = END + 0.085;
      const P = (i, j) => [lerp(xOuter, xInner, i / nx), lerp(yBot, yTop, j / ny), z];
      for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
        cg.quad(P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1), [0, 0, 1], [i / nx, j / ny], [(i + 1) / nx, j / ny], [(i + 1) / nx, (j + 1) / ny], [i / nx, (j + 1) / ny]);
      }
      this.curtains.push({ mesh: cg.build(), side });
    }

    // ---- doors (sliding panels) & rooms behind
    let di = 0;
    for (const z of W.DOOR_Z) for (const side of [-1, 1]) {
      const dg = new Geo();
      const th = 0.035;
      const x0 = side * (HW - 0.04) - side * th, x1 = side * (HW - 0.04);
      // face towards hallway: uv 0..1
      const a = z + doorHalf, b = z - doorHalf;
      const xf = side * (HW - 0.04) - side * th; // hallway face
      if (side > 0) dg.quad([xf, 0, a], [xf, 0, b], [xf, doorH - 0.01, b], [xf, doorH - 0.01, a], [-1, 0, 0], [0, 0], [1, 0], [1, 1], [0, 1]);
      else dg.quad([xf, 0, b], [xf, 0, a], [xf, doorH - 0.01, a], [xf, doorH - 0.01, b], [1, 0, 0], [0, 0], [1, 0], [1, 1], [0, 1]);
      // edges (thin)
      const xe0 = Math.min(x0, x1), xe1 = Math.max(x0, x1);
      dg.wallZ(a, xe0, xe1, 0, doorH - 0.01, 1, 40, 40);
      dg.wallZ(b, xe0, xe1, 0, doorH - 0.01, -1, 40, 40);
      dg.planeY(doorH - 0.01, xe0, xe1, a, b, 1, 40, 40);
      const tex = G.texture(Paint.door(100 + di * 7, side), { aniso: 8 });
      const door = {
        side, z, idx: di, open: 0, target: 0, vel: 0,
        m: { mesh: dg.build(), tex, tint: [1, 1, 1], emit: [0, 0, 0], spec: 0.18, glass: [0.075 / 0.95, 0.98 / 1.95, 1 - 0.075 / 0.95, 1.86 / 1.95], model: m4.ident(), mode: 0, refl: true },
      };
      this.meshes.push(door.m);
      this.doors.push(door);
      di++;
      // room behind the door
      const rg = new Geo(), rf = new Geo(), rw = new Geo();
      const rx0 = side * (HW + T), rx1 = side * (HW + T + 3.4);
      const rz0 = z + 2.6, rz1 = z - 2.6;
      rf.planeY(0, Math.min(rx0, rx1), Math.max(rx0, rx1), rz0, rz1, 1, 2.5, 5, 0.5, 0.3);
      rg.wallZ(rz0, rx0, rx1, 0, HH, -1, 1.2, 1.2);
      rg.wallZ(rz1, rx0, rx1, 0, HH, 1, 1.2, 1.2);
      rg.wallX(rx1, rz0, rz1, 0, HH, -side, 1.2, 1.2);
      rg.wallX(rx0, rz0, rz1, 0, HH, side, 1.2, 1.2);
      rg.planeY(HH, Math.min(rx0, rx1), Math.max(rx0, rx1), rz0, rz1, -1, 1.2, 1.2);
      this.meshes.push({ mesh: rf.build(), tex: tx.floor, tint: [1.05, 1.0, 0.95], emit: [0, 0, 0], spec: 0, glass: null, model: null, mode: 1, refl: false, room: true });
      this.meshes.push({ mesh: rg.build(), tex: tx.roomWall, tint: [1, 1, 1], emit: [0, 0, 0], spec: 0, glass: null, model: null, mode: 1, refl: false, room: true });
      // bright window on the far wall of the room
      const wing = new Geo();
      wing.wallX(rx1 - side * 0.01, z + 1.6, z - 1.6, 0.85, 2.3, -side, 1, 1);
      this.meshes.push({ mesh: wing.build(), tex: tx.white, tint: [0.85, 0.92, 1.0], emit: [3.2, 3.2, 3.2], spec: 0, glass: null, model: null, mode: 1, refl: false, room: true });
      // a low shelf with boxes
      const sg = new Geo(), sb = new Geo();
      const sx = side * (HW + T + 3.15);
      sg.box(sx - side * 0.25, sx + side * 0.02, 0, 0.8, z - 1.3, z + 1.3, 0.5);
      this.meshes.push({ mesh: sg.build(), tex: tx.woodL, tint: [1, 1, 1], emit: [0, 0, 0], spec: 0, glass: null, model: null, mode: 1, refl: false, room: true });
    }

    // ---- outside: facade, building, ground, trees, hills, clouds
    this.initOutside(add);

    // sky dome
    const sd = [];
    const NS = 24, NR = 12;
    for (let i = 0; i < NS; i++) for (let j = 0; j < NR; j++) {
      const p = (a, b) => { const th = a / NS * Math.PI * 2, ph = (b / NR) * Math.PI - Math.PI / 2; return [Math.cos(ph) * Math.cos(th), Math.sin(ph), Math.cos(ph) * Math.sin(th)]; };
      const q = [p(i, j), p(i + 1, j), p(i + 1, j + 1), p(i, j + 1)];
      for (const k of [0, 1, 2, 0, 2, 3]) sd.push(q[k][0], q[k][1], q[k][2]);
    }
    this.sky = G.mesh(new Float32Array(sd), [[0, 3]]);
    this.fsq = G.mesh(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), [[0, 3]]);
  },

  initOutside(add) {
    const W = WORLD, END = W.END, T = W.WALL_T, GR = W.GROUND;
    const FZ = END - T; // facade plane
    const tx = this.tex;
    tx.facade = G.texture(Paint.facade(), { aniso: 8 });
    tx.ground = G.texture(Paint.ground(), { repeat: true, aniso: 8 });
    tx.out = G.texture(Paint.outdoorAtlas(), { premul: true });
    const BX = 5.0, TOP = 3.3;
    // facade (with a hole for the window) -> uv from world coords
    const fac = new Geo();
    const U = xw => (xw + BX) / (2 * BX), Vv = yw => (yw - GR) / (TOP + 0.7 - GR);
    const quadF = (x0, x1, y0, y1) => fac.quad([x1, y0, FZ], [x0, y0, FZ], [x0, y1, FZ], [x1, y1, FZ], [0, 0, -1], [1 - U(x1), Vv(y0)], [1 - U(x0), Vv(y0)], [1 - U(x0), Vv(y1)], [1 - U(x1), Vv(y1)]);
    const w = W.WIN;
    quadF(-BX, BX, GR, w.y0);
    quadF(-BX, BX, w.y1, TOP + 0.7);
    quadF(-BX, w.x0, w.y0, w.y1);
    quadF(w.x1, BX, w.y0, w.y1);
    add(fac, { tex: tx.facade, mode: 2, spec: 0.0 });
    // side walls & roof of the building (plain plaster)
    const bw = new Geo();
    bw.wallX(-BX, FZ, 6, GR, TOP + 0.7, -1, 1.2, 1.2);
    bw.wallX(BX, FZ, 6, GR, TOP + 0.7, 1, 1.2, 1.2);
    add(bw, { tex: tx.plaster, tint: [0.97, 0.94, 0.88], mode: 2, refl: false });
    const roof = new Geo();
    roof.box(-BX - 0.05, BX + 0.05, TOP + 0.7, TOP + 0.78, FZ - 0.05, 6, 1); // parapet cap
    roof.box(-BX - 0.5, BX + 0.5, TOP - 0.05, TOP + 0.05, FZ - 0.55, FZ, 1);  // eave slab over the windows
    add(roof, { tex: tx.white, tint: [0.82, 0.82, 0.8], mode: 2, refl: false });
    // outside sill
    const os = new Geo();
    os.box(w.x0 - 0.06, w.x1 + 0.06, w.y0 - 0.06, w.y0 - 0.02, FZ - 0.08, FZ, 1);
    add(os, { tex: tx.white, tint: [0.75, 0.76, 0.77], spec: 0.5, mode: 2, refl: false });
    // ground
    const gg = new Geo();
    gg.planeY(GR, -200, 200, 40, -260, 1, 6, 6);
    add(gg, { tex: tx.ground, mode: 2, refl: false });
    tx.lawn = G.texture(Paint.lawn(), { repeat: true, aniso: 8 });
    const lg = new Geo();
    lg.planeY(GR + 0.02, -260, 260, -37, -320, 1, 4, 4);
    add(lg, { tex: tx.lawn, mode: 2, refl: false });
    // billboards (trees, hills, houses) drawn with sprites from the outdoor atlas
    this.outSprites = [];
    const S = (u, kind, p, wd, ht, extra) => this.outSprites.push(Object.assign({ uv: Paint.outUV[u], kind, p, w: wd, h: ht }, extra || {}));
    // distant hills panorama: a few big quads facing the building
    for (let i = -3; i <= 3; i++) {
      const ang = i * 0.36;
      const R = 210;
      const cx = Math.sin(ang) * R, cz = END - Math.cos(ang) * R;
      S('hills', 'fixed', [cx, GR - 2, cz], 82, 26, { yaw: ang });
    }
    for (let i = -4; i <= 4; i++) {
      const ang = i * 0.24 + 0.05;
      const R = 120 + (i % 2) * 14;
      const cx = Math.sin(ang) * R, cz = END - Math.cos(ang) * R;
      S('town', 'fixed', [cx, GR - 0.5, cz], 34, 11, { yaw: ang });
    }
    // trees: two framing the building, one straight out of the window, more far away
    S('tree', 'tree', [-8.2, GR, -25.5], 8.5, 9.6, { sway: 1 });
    S('tree2', 'tree', [8.6, GR, -26.5], 7.5, 8.4, { sway: 1.3 });
    S('tree2', 'tree', [3.2, GR, -42], 8.5, 9.5, { sway: 0.9 });
    S('tree', 'tree', [-6.5, GR, -48], 8, 9.2, { sway: 0.8 });
    S('tree', 'tree', [14, GR, -52], 7, 8, { sway: 1.1 });
    S('fence', 'fixed', [0, GR, -36.5], 34, 1.6, { yaw: 0 });
    S('fence', 'fixed', [-30, GR, -36.5], 30, 1.6, { yaw: 0 });
    S('fence', 'fixed', [30, GR, -36.5], 30, 1.6, { yaw: 0 });
    // clouds all around
    const r = mulberry32(808);
    this.clouds = [];
    for (let i = 0; i < 26; i++) {
      const ang = r() * Math.PI * 2;
      const dist = 140 + r() * 260;
      this.clouds.push({ ang, dist, y: 40 + r() * 140, s: 40 + r() * 70, u: r() < 0.5 ? 'cloud1' : 'cloud2', speed: 0.002 + r() * 0.002 });
    }
    // a few clouds placed to be seen through the window from inside
    this.clouds.push({ ang: -Math.PI / 2 - 0.08, dist: 260, y: 30, s: 70, u: 'cloud1', speed: 0.0025 });
    this.clouds.push({ ang: -Math.PI / 2 + 0.2, dist: 300, y: 42, s: 80, u: 'cloud2', speed: 0.002 });
    this.clouds.push({ ang: -Math.PI / 2 - 0.35, dist: 220, y: 25, s: 55, u: 'cloud2', speed: 0.0028 });
  },
};
