'use strict';
// ---------- thin WebGL2 helpers ----------
const G = {
  gl: null, aniso: null, maxAniso: 1,
  init(canvas) {
    const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, depth: true, stencil: false, premultipliedAlpha: false, powerPreference: 'high-performance' });
    if (!gl) return null;
    G.gl = gl;
    G.aniso = gl.getExtension('EXT_texture_filter_anisotropic');
    if (G.aniso) G.maxAniso = gl.getParameter(G.aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT);
    return gl;
  },
  shader(type, src) {
    const gl = G.gl, s = gl.createShader(type);
    gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      const log = gl.getShaderInfoLog(s);
      const lines = src.split('\n').map((l, i) => (i + 1) + ': ' + l).join('\n');
      console.error(log + '\n' + lines);
      throw new Error('shader: ' + log);
    }
    return s;
  },
  program(vs, fs) {
    const gl = G.gl, p = gl.createProgram();
    gl.attachShader(p, G.shader(gl.VERTEX_SHADER, vs));
    gl.attachShader(p, G.shader(gl.FRAGMENT_SHADER, fs));
    gl.bindAttribLocation(p, 0, 'aPos');
    gl.bindAttribLocation(p, 1, 'aNrm');
    gl.bindAttribLocation(p, 2, 'aUV');
    gl.bindAttribLocation(p, 3, 'aCol');
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('link: ' + gl.getProgramInfoLog(p));
    const u = {};
    const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) {
      const info = gl.getActiveUniform(p, i);
      const name = info.name.replace(/\[0\]$/, '');
      u[name] = gl.getUniformLocation(p, info.name);
    }
    return { p, u };
  },
  // layout: array of [attribIndex, size]
  mesh(data, layout, dynamic) {
    const gl = G.gl;
    const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
    const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, data, dynamic ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW);
    let stride = 0; for (const l of layout) stride += l[1];
    let off = 0;
    for (const [idx, size] of layout) {
      gl.enableVertexAttribArray(idx);
      gl.vertexAttribPointer(idx, size, gl.FLOAT, false, stride * 4, off * 4);
      off += size;
    }
    gl.bindVertexArray(null);
    return { vao, buf, count: data.length / stride, stride, cap: data.length };
  },
  updateMesh(mesh, data, count) {
    const gl = G.gl;
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.buf);
    if (data.length > mesh.cap) { gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW); mesh.cap = data.length; }
    else gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, count * mesh.stride);
    mesh.count = count;
  },
  texture(src, opt = {}) {
    const gl = G.gl, t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, !!opt.premul);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
    const wrap = opt.repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, opt.repeatS === false ? gl.CLAMP_TO_EDGE : wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    if (opt.mip !== false) {
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    } else gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    if (G.aniso && opt.aniso) gl.texParameterf(gl.TEXTURE_2D, G.aniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(opt.aniso, G.maxAniso));
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    return t;
  },
  fbo(w, h) {
    const gl = G.gl;
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const depth = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, depth);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h);
    const fb = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return { fb, tex, depth, w, h };
  },
  freeFbo(f) { const gl = G.gl; gl.deleteFramebuffer(f.fb); gl.deleteTexture(f.tex); gl.deleteRenderbuffer(f.depth); },
};

// ---------- geometry builder: pos3 nrm3 uv2 ----------
class Geo {
  constructor() { this.d = []; }
  vert(p, n, uv) { this.d.push(p[0], p[1], p[2], n[0], n[1], n[2], uv[0], uv[1]); }
  // p0..p3 counter-clockwise seen from the front
  quad(p0, p1, p2, p3, n, uv0, uv1, uv2, uv3) {
    this.vert(p0, n, uv0); this.vert(p1, n, uv1); this.vert(p2, n, uv2);
    this.vert(p0, n, uv0); this.vert(p2, n, uv2); this.vert(p3, n, uv3);
  }
  // wall in plane x = X, spanning z0..z1 (z0 > z1 typical), y0..y1, facing dir (+1 => +x normal)
  // uv: u = distance along wall (meters / su), v = y / sv
  wallX(X, z0, z1, y0, y1, dir, su, sv, uOff = 0, vOff = 0) {
    const n = [dir, 0, 0];
    const za = dir > 0 ? Math.max(z0, z1) : Math.min(z0, z1);
    const zb = dir > 0 ? Math.min(z0, z1) : Math.max(z0, z1);
    const u = z => (uOff + Math.abs(z)) / su * (dir > 0 ? -1 : 1) * -1;
    const v = y => (y + vOff) / sv;
    // seen from +x side (dir>0): counter-clockwise => z decreasing left->right? camera at +x looking -x: right is -z... use explicit order
    if (dir > 0) this.quad([X, y0, za], [X, y0, zb], [X, y1, zb], [X, y1, za], n, [-za / su, v(y0)], [-zb / su, v(y0)], [-zb / su, v(y1)], [-za / su, v(y1)]);
    else this.quad([X, y0, za], [X, y0, zb], [X, y1, zb], [X, y1, za], n, [za / su, v(y0)], [zb / su, v(y0)], [zb / su, v(y1)], [za / su, v(y1)]);
  }
  // wall in plane z = Z spanning x0..x1, y0..y1, facing dir (+1 => +z normal)
  wallZ(Z, x0, x1, y0, y1, dir, su, sv, uo = 0, vo = 0) {
    const n = [0, 0, dir];
    const xa = dir > 0 ? Math.min(x0, x1) : Math.max(x0, x1);
    const xb = dir > 0 ? Math.max(x0, x1) : Math.min(x0, x1);
    const u = x => (dir > 0 ? x : -x) / su + uo;
    const v = y => y / sv + vo;
    this.quad([xa, y0, Z], [xb, y0, Z], [xb, y1, Z], [xa, y1, Z], n, [u(xa), v(y0)], [u(xb), v(y0)], [u(xb), v(y1)], [u(xa), v(y1)]);
  }
  // horizontal plane y = Y, facing dir (+1 up)
  planeY(Y, x0, x1, z0, z1, dir, su, sv, uo = 0, vo = 0) {
    const n = [0, dir, 0];
    const za = Math.max(z0, z1), zb = Math.min(z0, z1);
    const u = x => x / su + uo, v = z => -z / sv + vo;
    if (dir > 0) this.quad([x0, Y, za], [x1, Y, za], [x1, Y, zb], [x0, Y, zb], n, [u(x0), v(za)], [u(x1), v(za)], [u(x1), v(zb)], [u(x0), v(zb)]);
    else this.quad([x0, Y, zb], [x1, Y, zb], [x1, Y, za], [x0, Y, za], n, [u(x0), v(zb)], [u(x1), v(zb)], [u(x1), v(za)], [u(x0), v(za)]);
  }
  box(x0, x1, y0, y1, z0, z1, s = 1) {
    if (x0 > x1) [x0, x1] = [x1, x0]; if (y0 > y1) [y0, y1] = [y1, y0]; if (z0 > z1) [z0, z1] = [z1, z0];
    this.wallX(x1, z0, z1, y0, y1, 1, s, s);
    this.wallX(x0, z0, z1, y0, y1, -1, s, s);
    this.wallZ(z1, x0, x1, y0, y1, 1, s, s);
    this.wallZ(z0, x0, x1, y0, y1, -1, s, s);
    this.planeY(y1, x0, x1, z0, z1, 1, s, s);
    this.planeY(y0, x0, x1, z0, z1, -1, s, s);
  }
  build() { return G.mesh(new Float32Array(this.d), [[0, 3], [1, 3], [2, 2]]); }
}
