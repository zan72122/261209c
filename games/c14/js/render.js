'use strict';
// ---------- renderer ----------
class SpriteBatch {
  constructor(tex) {
    this.tex = tex; this.q = [];
    this.mesh = G.mesh(new Float32Array(14 * 6 * 256), [[0, 3], [1, 3], [2, 2], [3, 4], [4, 2]], true);
    this.buf = new Float32Array(14 * 6 * 256);
  }
  clear() { this.q.length = 0; }
  // corners: bl, br, tr, tl ; uv=[u0,v0,u1,v1]
  quad(bl, br, tr, tl, uv, col, nrm, lit, add, key) {
    this.q.push({ c: [bl, br, tr, tl], uv, col: col || [1, 1, 1, 1], n: nrm || [0, 0, 0], lit: lit || 0, add: add ? 1 : 0, key: key || 0 });
  }
  // billboard with right/up vectors; anchor: 0 = centre, 1 = bottom centre
  bb(c, right, up, w, h, uv, col, lit, add, rot, anchor) {
    const ca = Math.cos(rot || 0), sa = Math.sin(rot || 0);
    const rx = v3.add(v3.scale(right, ca), v3.scale(up, sa)), uy = v3.sub(v3.scale(up, ca), v3.scale(right, sa));
    const hw = w / 2, y0 = anchor ? 0 : -h / 2, y1 = anchor ? h : h / 2;
    const P = (sx, sy) => v3.add(c, v3.add(v3.scale(rx, sx), v3.scale(uy, sy)));
    this.quad(P(-hw, y0), P(hw, y0), P(hw, y1), P(-hw, y1), uv, col, null, lit, add, 0);
  }
  draw(prog, eye) {
    const q = this.q; if (!q.length) return;
    if (eye) {
      for (const s of q) { const m = v3.scale(v3.add(v3.add(s.c[0], s.c[1]), v3.add(s.c[2], s.c[3])), 0.25); s.key = v3.len(v3.sub(m, eye)) + (s.bias || 0); }
      q.sort((a, b) => b.key - a.key);
    }
    const need = q.length * 6 * 14;
    if (this.buf.length < need) this.buf = new Float32Array(need * 2);
    const B = this.buf; let o = 0;
    for (const s of q) {
      const [u0, v0, u1, v1] = s.uv;
      const uvs = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
      for (const k of [0, 1, 2, 0, 2, 3]) {
        const p = s.c[k];
        B[o++] = p[0]; B[o++] = p[1]; B[o++] = p[2];
        B[o++] = s.n[0]; B[o++] = s.n[1]; B[o++] = s.n[2];
        B[o++] = uvs[k][0]; B[o++] = uvs[k][1];
        B[o++] = s.col[0]; B[o++] = s.col[1]; B[o++] = s.col[2]; B[o++] = s.col[3];
        B[o++] = s.lit; B[o++] = s.add;
      }
    }
    const gl = G.gl;
    G.updateMesh(this.mesh, B.subarray(0, o), q.length * 6);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tex);
    gl.uniform1i(prog.u.uTex, 0);
    gl.bindVertexArray(this.mesh.vao);
    gl.drawArrays(gl.TRIANGLES, 0, q.length * 6);
  }
}

const Render = {
  init(gl) {
    this.gl = gl;
    this.P = {
      lit: G.program(SH.litVS, SH.litFS),
      floor: G.program(SH.litVS, SH.floorFS),
      balloon: G.program(SH.balloonVS, SH.balloonFS),
      sprite: G.program(SH.spriteVS, SH.spriteFS),
      sky: G.program(SH.skyVS, SH.skyFS),
      glass: G.program(SH.litVS, SH.glassFS),
      curt: G.program(SH.curtVS, SH.curtFS),
      fx: G.program(SH.fxVS, SH.fxFS),
    };
    this.refl = null;
    this.env = {
      time: 0, lampI: 2.9, sunI: 4.0, curt: [0.28, 0.28], expo: 1.0, wind: 0,
      doors: new Float32Array(24),
    };
  },
  resize(w, h) {
    this.w = w; this.h = h;
    const rw = Math.max(64, Math.floor(w / 2)), rh = Math.max(64, Math.floor(h / 2));
    if (this.refl) G.freeFbo(this.refl);
    this.refl = G.fbo(rw, rh);
  },
  setCommon(prog, cam, encode, mode) {
    const gl = this.gl, u = prog.u, e = this.env;
    gl.useProgram(prog.p);
    if (u.uCam) gl.uniform3fv(u.uCam, cam.eye);
    if (u.uVP) gl.uniformMatrix4fv(u.uVP, false, cam.vp);
    if (u.uTime) gl.uniform1f(u.uTime, e.time);
    if (u.uLampZ) gl.uniform1fv(u.uLampZ, WORLD.LAMPS);
    if (u.uLampI) gl.uniform1f(u.uLampI, e.lampI);
    if (u.uDoor) gl.uniform4fv(u.uDoor, e.doors);
    if (u.uSunI) gl.uniform1f(u.uSunI, e.sunI);
    if (u.uCurt) gl.uniform2fv(u.uCurt, e.curt);
    if (u.uEndZ) gl.uniform1f(u.uEndZ, WORLD.END);
    if (u.uExpo) gl.uniform1f(u.uExpo, e.expo);
    if (u.uEncode) gl.uniform1f(u.uEncode, encode ? 1 : 0);
    if (u.uMode) gl.uniform1i(u.uMode, mode === undefined ? -1 : mode);
  },
  makeCam(eye, at, fov, aspect, mirror) {
    const view = m4.lookAt(eye, at, [0, 1, 0]);
    const proj = m4.persp(fov, aspect, 0.03, 1500);
    let v = view, e = eye;
    if (mirror) { v = m4.mul(view, m4.scale(1, -1, 1)); e = [eye[0], -eye[1], eye[2]]; }
    return { eye: e, realEye: eye, view: v, proj, vp: m4.mul(proj, v), fov, aspect, mirror: !!mirror };
  },
  drawMesh(m, cam, encode) {
    const gl = this.gl, P = this.P.lit, u = P.u;
    this.setCommon(P, cam, encode, m.mode);
    gl.uniformMatrix4fv(u.uModel, false, m.model || IDENT);
    gl.uniform3fv(u.uTint, m.tint); gl.uniform3fv(u.uEmit, m.emit); gl.uniform1f(u.uSpec, m.spec);
    gl.uniform4fv(u.uGlass, m.glass || [-1, 0, 0, 0]);
    gl.uniform3fv(u.uGlassCol, m.glassCol || [0.5, 0.53, 0.55]);
    gl.uniform1f(u.uAlphaCut, 0.0);
    gl.uniform1f(u.uSway, 0.0);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, m.tex); gl.uniform1i(u.uTex, 0);
    gl.bindVertexArray(m.mesh.vao);
    gl.drawArrays(gl.TRIANGLES, 0, m.mesh.count);
  },
  drawScene(cam, S, encode) {
    const gl = this.gl;
    // sky
    gl.disable(gl.DEPTH_TEST); gl.depthMask(false);
    this.setCommon(this.P.sky, cam, encode, 2);
    gl.uniform3fv(this.P.sky.u.uCam, cam.mirror ? cam.eye : cam.eye);
    gl.bindVertexArray(World.sky.vao); gl.drawArrays(gl.TRIANGLES, 0, World.sky.count);
    gl.enable(gl.DEPTH_TEST); gl.depthMask(true);
    // far outdoor sprites (hills, town, clouds) behind everything
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
    this.setCommon(this.P.sprite, cam, encode, 2);
    S.farBatch.draw(this.P.sprite, cam.realEye);
    gl.depthMask(true); gl.disable(gl.BLEND);
    // opaque world
    const inside = S.inside;
    for (const m of World.meshes) {
      if (encode && !m.refl) continue;
      if (m.room && !S.roomsVisible) continue;
      this.drawMesh(m, cam, encode);
    }
    // floor
    if (!encode) {
      const P = this.P.floor, u = P.u;
      this.setCommon(P, cam, false, 0);
      gl.uniformMatrix4fv(u.uModel, false, IDENT);
      gl.uniform1f(u.uSway, 0.0);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, World.tex.floor); gl.uniform1i(u.uTex, 0);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.refl.tex); gl.uniform1i(u.uRefl, 1);
      gl.uniform2f(u.uRes, this.w, this.h);
      gl.uniform1f(u.uReflOn, S.inside ? 1 : 0);
      gl.bindVertexArray(World.floor.vao); gl.drawArrays(gl.TRIANGLES, 0, World.floor.count);
      gl.activeTexture(gl.TEXTURE0);
    }
    // curtains
    {
      const P = this.P.curt, u = P.u;
      this.setCommon(P, cam, encode, 0);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, World.tex.fabric); gl.uniform1i(u.uTex, 0);
      gl.uniform3fv(u.uTint, [0.96, 0.93, 0.80]);
      gl.uniform1f(u.uWind, this.env.wind);
      for (const c of World.curtains) {
        gl.uniform1f(u.uSide, c.side);
        gl.uniform1f(u.uGather, 0);
        gl.bindVertexArray(c.mesh.vao); gl.drawArrays(gl.TRIANGLES, 0, c.mesh.count);
      }
    }
    // balloon
    if (S.balloon && S.balloonVisible) {
      const P = this.P.balloon, u = P.u;
      this.setCommon(P, cam, encode, -1);
      gl.uniform3fv(u.uColor, S.balloon.color);
      gl.uniform1f(u.uInfl, S.balloon.infl);
      S.balloon.draw();
    }
    // transparent: shadows, deco, glass, near outdoor sprites, animals, fx
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
    this.setCommon(this.P.sprite, cam, encode, -1);
    if (!encode) {
      gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-2, -2);
      S.shadowBatch.draw(this.P.sprite, null);
      gl.disable(gl.POLYGON_OFFSET_FILL);
    }
    S.decoBatch.draw(this.P.sprite, cam.realEye);
    this.setCommon(this.P.sprite, cam, encode, 2);
    S.nearOutBatch.draw(this.P.sprite, cam.realEye);
    // glass
    {
      const P = this.P.glass, u = P.u;
      this.setCommon(P, cam, encode, -1);
      gl.uniformMatrix4fv(u.uModel, false, IDENT);
      gl.uniform1f(u.uTintA, 0.03);
      gl.uniform1f(u.uSway, 0.0);
      gl.bindVertexArray(World.glass.vao); gl.drawArrays(gl.TRIANGLES, 0, World.glass.count);
    }
    this.setCommon(this.P.sprite, cam, encode, -1);
    for (const b of S.animalBatches) b.draw(this.P.sprite, cam.realEye);
    if (!encode) S.fxBatch.draw(this.P.sprite, null);
    gl.depthMask(true); gl.disable(gl.BLEND);
  },
  frame(S) {
    const gl = this.gl;
    // reflection pass
    if (S.inside) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.refl.fb);
      gl.viewport(0, 0, this.refl.w, this.refl.h);
      gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.frontFace(gl.CW);
      this.drawScene(S.mcam, S, true);
      gl.frontFace(gl.CCW);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }
    gl.viewport(0, 0, this.w, this.h);
    gl.clearColor(0.5, 0.5, 0.5, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    this.drawScene(S.cam, S, false);
    // full screen fx
    gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const P = this.P.fx, u = P.u;
    gl.useProgram(P.p);
    gl.uniform1f(u.uFlash, S.flash || 0); gl.uniform3fv(u.uFlashCol, [1, 0.98, 0.92]);
    gl.uniform1f(u.uVig, 0.55); gl.uniform1f(u.uFade, S.fade || 0); gl.uniform2f(u.uRes, this.w, this.h);
    gl.bindVertexArray(World.fsq.vao); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST);
  },
};
const IDENT = m4.ident();
