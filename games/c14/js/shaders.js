'use strict';
// ---------- GLSL sources ----------
const SH = {};

SH.common = `#version 300 es
precision highp float;
uniform vec3 uCam;
uniform float uTime;
uniform float uLampZ[8];
uniform float uLampI;
uniform vec4 uDoor[6];     // side, zc, open(0..1), room brightness
uniform float uSunI;
uniform vec2 uCurt;        // curtain coverage left/right (m)
uniform float uEndZ;       // inner face of the end wall
uniform float uExpo;
uniform float uEncode;     // 1 => reflection pass (linear * 0.25)
uniform int uMode;         // -1 auto, 0 hall, 1 room, 2 outside
const float HW = 1.25;
const float HH = 2.7;
const vec3 SUN = vec3(-0.24937, 0.54864, -0.79801); // unit length
const vec3 SUNC = vec3(1.0, 0.88, 0.70);

float hash13(vec3 p){ p = fract(p*0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float vnoise(vec3 p){
  vec3 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  float a = hash13(i), b = hash13(i+vec3(1,0,0)), c = hash13(i+vec3(0,1,0)), d = hash13(i+vec3(1,1,0));
  float e = hash13(i+vec3(0,0,1)), g = hash13(i+vec3(1,0,1)), h = hash13(i+vec3(0,1,1)), k = hash13(i+vec3(1,1,1));
  return mix(mix(mix(a,b,f.x),mix(c,d,f.x),f.y), mix(mix(e,g,f.x),mix(h,k,f.x),f.y), f.z);
}

float winRect(vec2 q){
  return smoothstep(-1.0, -0.975, q.x) * (1.0 - smoothstep(0.975, 1.0, q.x)) * smoothstep(0.8, 0.825, q.y) * (1.0 - smoothstep(2.275, 2.3, q.y));
}
float winMask(vec2 q){
  float m = winRect(q);
  float cl = 1.0 - 0.7 * (1.0 - smoothstep(-1.0 + uCurt.x - 0.07, -1.0 + uCurt.x + 0.07, q.x));
  float cr = 1.0 - 0.7 * smoothstep(1.0 - uCurt.y - 0.07, 1.0 - uCurt.y + 0.07, q.x);
  float bar = 1.0 - 0.85 * (1.0 - smoothstep(0.015, 0.035, abs(q.x)));
  return m * cl * cr * bar;
}

float aoHall(vec3 p){
  float dw = max(HW - abs(p.x), 0.0);
  float df = max(p.y, 0.0), dc = max(HH - p.y, 0.0), de = max(p.z - uEndZ, 0.0), db = max(2.0 - p.z, 0.0);
  float o = exp(-8.0*(dw+df))*0.9 + exp(-8.0*(dw+dc))*0.55 + exp(-8.0*(de+df))*0.8
          + exp(-8.0*(de+dw))*0.5 + exp(-8.0*(de+dc))*0.45 + exp(-8.0*(db+df))*0.8 + exp(-8.0*(db+dw))*0.5;
  return 1.0 - 0.5*clamp(o, 0.0, 1.0);
}

vec3 hallLight(vec3 p, vec3 n){
  vec3 c = mix(vec3(0.095,0.075,0.058), vec3(0.13,0.135,0.145), n.y*0.5+0.5) * aoHall(p);
  for (int i = 0; i < 8; i++){
    vec3 lp = vec3(0.0, HH - 0.03, uLampZ[i]);
    vec3 d = lp - p; float d2 = dot(d,d); vec3 l = d * inversesqrt(d2);
    c += vec3(1.0,0.94,0.86) * uLampI * max(dot(n,l),0.0) * max(l.y,0.0) / (d2 + 0.7);
  }
  { // sky light through the end window (area approximated by 3 points)
    for (int k = 0; k < 3; k++){
      vec3 wc = vec3(-0.6 + 0.6*float(k), 1.55, uEndZ - 0.2);
      vec3 d = wc - p; float d2 = dot(d,d); vec3 l = d * inversesqrt(d2);
      c += vec3(0.72,0.83,1.0) * 1.35 * max(dot(n,l),0.0) * max(-l.z,0.0) / (d2*0.33 + 1.2);
    }
  }
  if (p.z > uEndZ) { // direct sun through the window
    float t = (uEndZ - p.z) / SUN.z;
    vec3 q = p + SUN * t;
    c += SUNC * uSunI * winMask(q.xy) * max(dot(n,SUN),0.0);
  }
  for (int i = 0; i < 6; i++){
    vec4 D = uDoor[i];
    if (D.z < 0.002) continue;
    vec3 lp = vec3(D.x*(HW+1.7), 1.75, D.y - 0.35);
    float t = (D.x*HW - p.x) / (lp.x - p.x);
    vec3 q = mix(p, lp, clamp(t, 0.0, 1.0));
    float g0 = D.y - 0.475, g1 = D.y - 0.475 + 0.95*D.z;
    float m = smoothstep(g0-0.04, g0+0.06, q.z) * (1.0 - smoothstep(g1-0.06, g1+0.04, q.z)) * (1.0 - smoothstep(1.86, 1.96, q.y));
    vec3 d = lp - p; float d2 = dot(d,d); vec3 l = d * inversesqrt(d2);
    c += vec3(1.0,0.93,0.82) * D.w * m * max(dot(n,l),0.0) / (d2*0.35 + 0.45);
  }
  return c;
}

vec3 roomLight(vec3 p, vec3 n){
  float side = sign(p.x);
  vec3 l = normalize(vec3(-side*0.2, 0.55, 0.15));
  vec3 lw = normalize(vec3(side, 0.25, 0.0));
  return vec3(0.34,0.33,0.31) + vec3(0.12,0.12,0.12)*(n.y*0.5+0.5)
       + vec3(1.0,0.93,0.82)*0.35*max(dot(n,l),0.0) + vec3(0.8,0.88,1.0)*0.5*max(dot(n,lw),0.0);
}

vec3 outLight(vec3 p, vec3 n){
  vec3 sky = mix(vec3(0.30,0.28,0.24), vec3(0.42,0.56,0.80), n.y*0.5+0.5) * 0.85;
  float sh = 1.0;
  // eave shadow on the facade top
  if (p.y > 2.75 && p.z < uEndZ - 0.1 && p.z > uEndZ - 0.5) sh = 0.35;
  return sky + SUNC * 1.8 * sh * max(dot(n, SUN), 0.0);
}

vec3 sceneLight(vec3 p, vec3 n){
  int m = uMode;
  if (m < 0) m = (p.z < uEndZ - 0.06 || p.y > 3.2) ? 2 : ((abs(p.x) > HW + 0.06) ? 1 : 0);
  if (m == 2) return outLight(p, n);
  if (m == 1) return roomLight(p, n);
  return hallLight(p, n);
}

vec3 skyRad(vec3 d){
  float h = d.y;
  vec3 hor = vec3(1.22, 1.42, 1.68);
  vec3 zen = vec3(0.20, 0.42, 1.0);
  vec3 c = mix(hor, zen, pow(clamp(h, 0.0, 1.0), 0.5));
  float s = max(dot(d, SUN), 0.0);
  float q = clamp(1.0 - s, 0.0, 1.0); // ~ angle^2 / 2 from the sun
  c += SUNC * (exp(-q * 9000.0) * 40.0 + exp(-q * 700.0) * 0.6 + exp(-q * 60.0) * 0.14 + exp(-q * 6.0) * 0.08);
  if (h < 0.0) c = mix(hor, vec3(0.42, 0.45, 0.38), clamp(-h*6.0, 0.0, 1.0));
  return c;
}

// rough environment seen from inside the hallway (for glossy reflections)
vec3 envHall(vec3 p, vec3 R){
  vec3 c = vec3(0.0);
  if (R.y > 0.0) {
    float t = (HH - p.y) / R.y; vec3 q = p + R*t;
    if (abs(q.x) < 0.34 && q.z > uEndZ) {
      for (int i = 0; i < 8; i++){ float dz = abs(q.z - uLampZ[i]); c += vec3(1.0,0.95,0.88)*16.0*uLampI/3.4*(1.0-smoothstep(0.52,0.6,dz)) * (1.0 - smoothstep(0.28,0.34,abs(q.x))); }
    }
    c += vec3(0.26,0.25,0.24) * R.y;
  } else c += vec3(0.30,0.20,0.12) * (-R.y);
  c += vec3(0.30,0.28,0.25) * (1.0 - abs(R.y)) * 0.8;
  if (R.z < 0.0) {
    float t = (uEndZ - p.z) / R.z; vec3 q = p + R*t;
    float m = winRect(q.xy);
    vec3 w = q.y > 1.35 ? skyRad(normalize(vec3(R.x, max(R.y,0.05)+0.1, R.z))) : vec3(0.35,0.5,0.32)*1.6;
    c = mix(c, w*1.3, m);
  }
  if (abs(R.x) > 0.001) {
    float sd = sign(R.x);
    float t = (sd*HW - p.x) / R.x; vec3 q = p + R*t;
    for (int i = 0; i < 6; i++){
      vec4 D = uDoor[i];
      if (D.x != sd || D.z < 0.01) continue;
      float g0 = D.y - 0.475, g1 = D.y - 0.475 + 0.95*D.z;
      float m = step(g0, q.z) * step(q.z, g1) * step(q.y, 1.95) * step(0.0, q.y);
      c = mix(c, vec3(1.3,1.25,1.15)*D.w, m);
    }
  }
  return c;
}
vec3 envOut(vec3 p, vec3 R){
  vec3 sky = skyRad(normalize(vec3(R.x, max(R.y, 0.02), R.z)));
  vec3 gnd = mix(vec3(0.62,0.64,0.52), vec3(0.5,0.46,0.36), clamp(-R.y*2.0,0.0,1.0));
  return mix(gnd, sky, smoothstep(-0.32, 0.22, R.y));
}
vec3 envLight(vec3 p, vec3 R){
  if (p.z < uEndZ - 0.06 || p.y > 3.2 || uMode == 2) return envOut(p, R);
  return envHall(p, R);
}

vec3 finalize(vec3 c){
  if (uEncode > 0.5) return min(c * 0.25, vec3(1.0));
  c *= uExpo;
  c = (c*(2.51*c+0.03))/(c*(2.43*c+0.59)+0.14);
  return pow(clamp(c, 0.0, 1.0), vec3(1.0/2.2));
}
vec3 toLin(vec3 c){ return pow(c, vec3(2.2)); }
`;

// ---------- lit textured surfaces ----------
SH.litVS = `#version 300 es
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNrm; layout(location=2) in vec2 aUV;
uniform mat4 uVP; uniform mat4 uModel;
uniform float uSway; uniform float uTime; uniform vec3 uSwayPivot;
out vec3 vPos; out vec3 vNrm; out vec2 vUV;
void main(){
  vec4 w = uModel * vec4(aPos, 1.0);
  if (uSway > 0.0) {
    float h = max(uSwayPivot.y - w.y, 0.0);
    w.x += sin(uTime*1.7 + uSwayPivot.z*2.1) * uSway * h;
    w.z += sin(uTime*1.3 + uSwayPivot.x*3.0) * uSway * 0.6 * h;
  }
  vPos = w.xyz; vNrm = mat3(uModel) * aNrm; vUV = aUV;
  gl_Position = uVP * w;
}`;
SH.litFS = SH.common + `
in vec3 vPos; in vec3 vNrm; in vec2 vUV;
uniform sampler2D uTex; uniform vec3 uTint; uniform vec3 uEmit; uniform float uSpec;
uniform vec4 uGlass; uniform vec3 uGlassCol; uniform float uAlphaCut;
out vec4 frag;
void main(){
  vec4 t = texture(uTex, vUV);
  if (t.a < uAlphaCut) discard;
  vec3 alb = toLin(t.rgb) * uTint;
  vec3 n = normalize(vNrm);
  vec3 V = normalize(uCam - vPos);
  if (dot(n, V) < 0.0) n = -n;
  vec3 L = sceneLight(vPos, n);
  vec3 col = alb * L + uEmit * alb;
  if (uGlass.x >= 0.0 && vUV.x > uGlass.x && vUV.x < uGlass.z && vUV.y > uGlass.y && vUV.y < uGlass.w) {
    float fr = vnoise(vec3(vUV*vec2(90.0,160.0), 1.0));
    float gy = (vUV.y - uGlass.y) / (uGlass.w - uGlass.y);
    col = mix(col, uGlassCol * (0.78 + 0.12*fr + 0.15*gy) + L*0.22, 0.9);
  }
  if (uSpec > 0.0) {
    vec3 R = reflect(-V, n);
    float F = 0.04 + 0.96*pow(1.0 - max(dot(n,V),0.0), 5.0);
    col += envLight(vPos, R) * F * uSpec;
  }
  frag = vec4(finalize(col), 1.0);
}`;

// ---------- floor with planar reflection ----------
SH.floorFS = SH.common + `
in vec3 vPos; in vec3 vNrm; in vec2 vUV;
uniform sampler2D uTex; uniform sampler2D uRefl; uniform vec2 uRes; uniform float uReflOn;
out vec4 frag;
void main(){
  vec4 t = texture(uTex, vUV);
  vec3 alb = toLin(t.rgb);
  float gloss = t.a;
  vec3 n = vec3(0.0, 1.0, 0.0);
  vec3 V = normalize(uCam - vPos);
  vec3 col = alb * sceneLight(vPos, n);
  if (uReflOn > 0.5) {
    vec2 suv = gl_FragCoord.xy / uRes;
    float wob = (t.g - 0.45) * 0.006;
    float sp = mix(0.010, 0.0035, gloss);
    vec3 r = vec3(0.0); float ws = 0.0;
    for (int i = -4; i <= 4; i++) {
      float fi = float(i); float w = exp(-fi*fi*0.18);
      r += texture(uRefl, suv + vec2(wob + fi*0.0009, fi*sp)).rgb * w; ws += w;
    }
    r = r / ws * 4.0;
    float ndv = max(V.y, 0.0);
    float F = 0.04 + 0.96*pow(1.0 - ndv, 5.0);
    F *= mix(0.5, 1.0, gloss);
    col = col * (1.0 - F*0.6) + r * F;
  }
  frag = vec4(finalize(col), 1.0);
}`;

// ---------- balloon ----------
SH.balloonVS = `#version 300 es
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNrm; layout(location=2) in vec2 aUV;
uniform mat4 uVP;
out vec3 vPos; out vec3 vNrm; out vec2 vUV;
void main(){ vPos = aPos; vNrm = aNrm; vUV = aUV; gl_Position = uVP * vec4(aPos, 1.0); }`;
SH.balloonFS = SH.common + `
in vec3 vPos; in vec3 vNrm; in vec2 vUV;
uniform vec3 uColor; uniform float uInfl;
out vec4 frag;
void main(){
  vec3 n = normalize(vNrm);
  vec3 V = normalize(uCam - vPos);
  bool back = dot(n, V) < 0.0;
  if (back) n = -n;
  float neck = vUV.x;
  // fine latex surface: tiny wrinkles when slack
  float wr = (1.0 - uInfl);
  vec3 q = vPos * 55.0;
  n = normalize(n + wr * 0.22 * (vec3(vnoise(q), vnoise(q + 7.1), vnoise(q + 13.7)) - 0.5) + neck*0.1*(vec3(vnoise(q*1.7), vnoise(q*1.7+3.0), vnoise(q*1.7+9.0)) - 0.5));
  float ndv = clamp(dot(n, V), 0.0, 1.0);
  float thin = mix(1.0, 0.35, uInfl);
  thin = mix(thin, 1.8, neck);
  float path = thin / max(ndv, 0.18);
  vec3 base = uColor;
  vec3 trans = pow(base, vec3(0.75 + path*0.55));
  vec3 L = sceneLight(vPos, n);
  vec3 Lb = sceneLight(vPos, -n);
  vec3 col = trans * L * 0.62;
  col += base * base * Lb * (0.25 + 0.75*uInfl) * (1.0 - neck*0.8) * 0.75;
  // inner glow: light bouncing inside the balloon tints it
  col += base * base * 0.06 * (L.r + L.g + L.b) * uInfl * (1.0 - neck);
  vec3 R = reflect(-V, n);
  float F = 0.045 + 0.955*pow(1.0 - ndv, 5.0);
  float gloss = mix(0.55, 1.0, uInfl) * (1.0 - neck*0.55);
  col += envLight(vPos, R) * F * gloss;
  if (back) col = base * 0.04 * (L.r+L.g+L.b);
  frag = vec4(finalize(col), 1.0);
}`;

// ---------- sprites (animals, shadows, dust, glow, clouds) ----------
// aNrm: x = lit amount, y = additive, z = facing mode (unused)
SH.spriteVS = `#version 300 es
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNrm; layout(location=2) in vec2 aUV; layout(location=3) in vec4 aCol; layout(location=4) in vec2 aFlag;
uniform mat4 uVP;
out vec3 vPos; out vec3 vNrm; out vec2 vFlag; out vec2 vUV; out vec4 vCol;
void main(){ vPos = aPos; vNrm = aNrm; vFlag = aFlag; vUV = aUV; vCol = aCol; gl_Position = uVP * vec4(aPos, 1.0); }`;
SH.spriteFS = SH.common + `
in vec3 vPos; in vec3 vNrm; in vec2 vFlag; in vec2 vUV; in vec4 vCol;
uniform sampler2D uTex;
out vec4 frag;
void main(){
  vec4 t = texture(uTex, vUV);
  float a = t.a * vCol.a;
  if (a < 0.003) discard;
  vec3 c = t.a > 0.001 ? t.rgb / t.a : vec3(0.0);
  c = toLin(c) * vCol.rgb;
  if (vFlag.x > 0.0) {
    vec3 V = normalize(uCam - vPos);
    vec3 L;
    if (dot(vNrm, vNrm) > 0.25) {
      vec3 n = normalize(vNrm); if (dot(n, V) < 0.0) n = -n;
      L = sceneLight(vPos, n);
    } else {
      vec3 n = normalize(vec3(V.x, 0.0, V.z) * 0.75 + vec3(0.0, 0.65, 0.0));
      L = sceneLight(vPos, n) * 0.8 + sceneLight(vPos, vec3(0.0,1.0,0.0)) * 0.35;
    }
    c = c * mix(vec3(1.0), L, vFlag.x);
  }
  vec3 o = finalize(c);
  if (vFlag.y > 0.5) frag = vec4(o * a, 0.0);
  else frag = vec4(o * a, a);
}`;

// ---------- sky dome ----------
SH.skyVS = `#version 300 es
layout(location=0) in vec3 aPos;
uniform mat4 uVP; uniform vec3 uCam;
out vec3 vDir;
void main(){ vDir = aPos; vec4 p = uVP * vec4(uCam + aPos * 800.0, 1.0); gl_Position = p.xyww; }`;
SH.skyFS = SH.common + `
in vec3 vDir;
out vec4 frag;
void main(){ vec3 d = normalize(vDir); frag = vec4(finalize(skyRad(d)), 1.0); }`;

// ---------- glass ----------
SH.glassFS = SH.common + `
in vec3 vPos; in vec3 vNrm; in vec2 vUV;
uniform float uTintA;
out vec4 frag;
void main(){
  vec3 n = normalize(vNrm);
  vec3 V = normalize(uCam - vPos);
  if (dot(n,V) < 0.0) n = -n;
  vec3 R = reflect(-V, n);
  float F = 0.05 + 0.95*pow(1.0 - max(dot(n,V),0.0), 5.0);
  vec3 e = (uCam.z < uEndZ - 0.1) ? envOut(vPos, R) : envHall(vPos, R);
  vec3 c = finalize(e) * F;
  frag = vec4(c, F*0.6 + uTintA);
}`;

// ---------- curtains (cloth with sway, glows when backlit) ----------
SH.curtVS = `#version 300 es
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNrm; layout(location=2) in vec2 aUV;
uniform mat4 uVP; uniform float uTime; uniform float uSide; uniform float uWind; uniform float uGather;
out vec3 vPos; out vec3 vNrm; out vec2 vUV;
void main(){
  vec3 p = aPos;
  float hang = aUV.y; // 1 at the rod, 0 at the hem
  float drop = 1.0 - hang;
  float u = aUV.x;    // 0 outer edge (wall) .. 1 inner edge
  float folds = sin(u * 34.0) * 0.035 + sin(u * 13.0 + 1.0) * 0.02;
  float wave = sin(uTime * 1.6 + u * 4.0 + uSide) * 0.5 + sin(uTime * 0.73 + u * 2.3) * 0.5;
  float billow = (0.06 + 0.10 * uWind) * drop * drop * (0.6 + 0.4 * wave);
  p.z += folds * (0.6 + 0.4*drop) + billow + uWind * 0.25 * drop * drop * u;
  p.x += uSide * (sin(uTime*1.1 + u*3.0) * 0.03 * drop * (0.5 + uWind)) ;
  p.x -= uSide * uGather * u * 0.1;
  float dfx = cos(u * 34.0) * 34.0 * 0.035 + cos(u*13.0+1.0)*13.0*0.02;
  vec3 nn = normalize(vec3(-dfx * uSide * 0.18, 0.0, 1.0));
  vPos = p; vNrm = nn; vUV = aUV;
  gl_Position = uVP * vec4(p, 1.0);
}`;
SH.curtFS = SH.common + `
in vec3 vPos; in vec3 vNrm; in vec2 vUV;
uniform sampler2D uTex; uniform vec3 uTint;
out vec4 frag;
void main(){
  vec4 t = texture(uTex, vUV * vec2(3.0, 4.0));
  vec3 alb = toLin(t.rgb) * uTint;
  vec3 n = normalize(vNrm);
  vec3 V = normalize(uCam - vPos);
  if (dot(n, V) < 0.0) n = -n;
  vec3 L = (uCam.z < uEndZ - 0.1) ? outLight(vPos, n) : hallLight(vPos + vec3(0.0,0.0,0.05), n);
  vec3 back = vec3(1.25, 1.25, 1.2) * (0.75 + 0.25*sin(vUV.x*34.0));
  vec3 col = alb * (L + back * alb * 1.1);
  frag = vec4(finalize(col), 1.0);
}`;

// ---------- full screen fx (vignette + flash) ----------
SH.fxVS = `#version 300 es
layout(location=0) in vec3 aPos;
out vec2 vUV;
void main(){ vUV = aPos.xy*0.5+0.5; gl_Position = vec4(aPos.xy, 0.0, 1.0); }`;
SH.fxFS = `#version 300 es
precision highp float;
in vec2 vUV;
uniform float uFlash; uniform vec3 uFlashCol; uniform float uVig; uniform float uFade; uniform vec2 uRes;
out vec4 frag;
void main(){
  vec2 d = (vUV - 0.5) * vec2(uRes.x/uRes.y, 1.0);
  float v = smoothstep(0.35, 1.25, length(d)) * uVig;
  float a = clamp(v + uFade, 0.0, 1.0);
  frag = vec4(uFlashCol * uFlash + vec3(1.0,0.99,0.96)*uFade, a);
}`;
