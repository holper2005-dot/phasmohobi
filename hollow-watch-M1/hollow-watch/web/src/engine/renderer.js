import { mat4 } from './math.js';
import { buildMeshes } from './geometry.js';
import { paintTexture, MATERIALS } from './textures.js';

const SHADOW = 1024, MAXL = 4, FOV = 65 * Math.PI / 180;

const VS = `#version 300 es
layout(location=0) in vec3 aPos; layout(location=1) in vec3 aNor; layout(location=2) in vec2 aUv;
uniform mat4 uVP; uniform mat4 uLightVP;
out vec3 vPos; out vec3 vNor; out vec2 vUv; out vec4 vLc;
void main(){ vPos=aPos; vNor=aNor; vUv=aUv; vLc=uLightVP*vec4(aPos,1.0); gl_Position=uVP*vec4(aPos,1.0); }`;

const FS = `#version 300 es
precision highp float; precision highp sampler2DShadow;
in vec3 vPos; in vec3 vNor; in vec2 vUv; in vec4 vLc; out vec4 o;
#define MAXL ${MAXL}
uniform sampler2D uTex; uniform sampler2DShadow uShadow;
uniform vec3 uEye, uTint, uAmbient, uFogColor; uniform float uFogDensity;
uniform int uNumLights; uniform vec4 uLightPos[MAXL]; uniform vec3 uLightCol[MAXL];
uniform float uFlashOn; uniform vec3 uFlashPos, uFlashDir, uFlashCol; uniform vec2 uFlashCone;
void main(){
  vec3 N = normalize(vNor);
  vec3 albedo = pow(texture(uTex, vUv).rgb, vec3(2.2)) * uTint;
  vec3 V = uEye - vPos; float dist = length(V); V /= dist;
  vec3 col = albedo * uAmbient;
  for(int i=0;i<MAXL;i++){
    if(i>=uNumLights) break;
    vec3 L = uLightPos[i].xyz - vPos; float d = length(L); L /= d;
    float att = clamp(1.0 - d/uLightPos[i].w, 0.0, 1.0); att *= att;
    float ndl = max(dot(N,L), 0.0);
    float sp = pow(max(dot(N, normalize(L+V)), 0.0), 24.0) * 0.06;
    col += (albedo*ndl + sp) * uLightCol[i] * att;
  }
  if(uFlashOn > 0.5){
    vec3 L = uFlashPos - vPos; float d = length(L); L /= d;
    float cone = smoothstep(uFlashCone.x, uFlashCone.y, dot(-L, uFlashDir));
    float att = clamp(1.0 - d/18.0, 0.0, 1.0); att *= att;
    float ndl = max(dot(N,L), 0.0);
    float sp = pow(max(dot(N, normalize(L+V)), 0.0), 32.0) * 0.1;
    float sh = 1.0;
    if(vLc.w > 0.0){
      vec3 lc = vLc.xyz / vLc.w * 0.5 + 0.5;
      if(lc.x>0.0 && lc.x<1.0 && lc.y>0.0 && lc.y<1.0){
        float t = 0.8/${SHADOW}.0; sh = 0.0;
        for(int x=-1;x<=1;x+=2) for(int y=-1;y<=1;y+=2)
          sh += texture(uShadow, vec3(lc.xy + vec2(float(x),float(y))*t, lc.z - 0.0008));
        sh *= 0.25;
      }
    }
    col += (albedo*ndl + sp) * uFlashCol * att * cone * sh;
  }
  float fog = 1.0 - exp(-uFogDensity*uFogDensity*dist*dist);
  col = mix(col, uFogColor, fog);
  col *= 1.3; col = col/(1.0+col);
  o = vec4(pow(col, vec3(1.0/2.2)), 1.0);
}`;

const DVS = `#version 300 es
layout(location=0) in vec3 aPos; uniform mat4 uLightVP;
void main(){ gl_Position = uLightVP*vec4(aPos,1.0); }`;
const DFS = `#version 300 es
precision mediump float; void main(){}`;

function sh(gl, type, src) {
  const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error('Shader: ' + gl.getShaderInfoLog(s));
  return s;
}
function prog(gl, vs, fs) {
  const p = gl.createProgram(); gl.attachShader(p, sh(gl, gl.VERTEX_SHADER, vs)); gl.attachShader(p, sh(gl, gl.FRAGMENT_SHADER, fs));
  gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('Link: ' + gl.getProgramInfoLog(p));
  return p;
}
const U = (gl, p, names) => Object.fromEntries(names.map(n => [n, gl.getUniformLocation(p, n)]));

export class Renderer {
  constructor(canvas, level, opts = {}) {
    this.canvas = canvas; this.level = level; this.scale = opts.scale || 1; this.frames = 0;
    const gl = this.gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: true, powerPreference: 'high-performance' });
    if (!gl) throw new Error('WebGL2 is not available on this device');

    this.main = prog(gl, VS, FS); this.depth = prog(gl, DVS, DFS);
    this.um = U(gl, this.main, ['uVP', 'uLightVP', 'uTex', 'uShadow', 'uEye', 'uTint', 'uAmbient', 'uFogColor', 'uFogDensity',
      'uNumLights', 'uLightPos', 'uLightCol', 'uFlashOn', 'uFlashPos', 'uFlashDir', 'uFlashCol', 'uFlashCone']);
    this.ud = U(gl, this.depth, ['uLightVP']);

    // meshes + textures
    const aniso = gl.getExtension('EXT_texture_filter_anisotropic');
    const meshes = buildMeshes(level.boxes, m => MATERIALS[m].uv);
    this.batches = [];
    const texCache = {};
    for (const [name, m] of Object.entries(meshes)) {
      const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
      const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, m.v, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 32, 0);
      gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 32, 12);
      gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 2, gl.FLOAT, false, 32, 24);
      const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, m.i, gl.STATIC_DRAW);
      const def = MATERIALS[name];
      if (!texCache[def.tex]) {
        const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, paintTexture(def.tex));
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
        if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(4, gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
        texCache[def.tex] = t;
      }
      this.batches.push({ vao, count: m.i.length, tex: texCache[def.tex], tint: def.tint });
    }
    gl.bindVertexArray(null);

    // flashlight shadow map (depth texture + hardware compare)
    this.shadowTex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.shadowTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, SHADOW, SHADOW, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
    this.fbo = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.shadowTex, 0);
    gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) throw new Error('Shadow framebuffer incomplete');
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);

    this.proj = mat4.create(); this.view = mat4.create(); this.vp = mat4.create();
    this.lproj = mat4.create(); this.lview = mat4.create(); this.lvp = mat4.create();
    this.lightPos = new Float32Array(MAXL * 4); this.lightCol = new Float32Array(MAXL * 3);
    gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE);
    this.resize();
  }

  resize() {
    const c = this.canvas, dpr = Math.min(window.devicePixelRatio || 1, 2) * this.scale;
    const w = Math.max(2, Math.floor(c.clientWidth * dpr)), h = Math.max(2, Math.floor(c.clientHeight * dpr));
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
  }

  drawBatches(withMaterial) {
    const gl = this.gl;
    for (const b of this.batches) {
      if (withMaterial) { gl.bindTexture(gl.TEXTURE_2D, b.tex); gl.uniform3fv(this.um.uTint, b.tint); }
      gl.bindVertexArray(b.vao); gl.drawElements(gl.TRIANGLES, b.count, gl.UNSIGNED_INT, 0);
    }
  }

  // view: { eye:[x,y,z], yaw, pitch, flashlightOn }
  render(view, t) {
    const gl = this.gl, lv = this.level; this.resize();
    const { eye, yaw, pitch } = view;
    const sy = Math.sin(yaw), cy = Math.cos(yaw), sp = Math.sin(pitch), cp = Math.cos(pitch);
    const f = [-sy * cp, sp, -cy * cp], r = [cy, 0, -sy], up = [sy * sp, cp, cy * sp];
    const fp = [eye[0] + r[0] * 0.18 - up[0] * 0.16 + f[0] * 0.12, eye[1] + r[1] * 0.18 - up[1] * 0.16 + f[1] * 0.12, eye[2] + r[2] * 0.18 - up[2] * 0.16 + f[2] * 0.12];

    mat4.perspective(this.proj, FOV, this.canvas.width / this.canvas.height, 0.05, 60);
    mat4.lookAt(this.view, eye[0], eye[1], eye[2], eye[0] + f[0], eye[1] + f[1], eye[2] + f[2], 0, 1, 0);
    mat4.multiply(this.vp, this.proj, this.view);

    if (view.flashlightOn) {
      mat4.perspective(this.lproj, 62 * Math.PI / 180, 1, 0.1, 25);
      mat4.lookAt(this.lview, fp[0], fp[1], fp[2], fp[0] + f[0], fp[1] + f[1], fp[2] + f[2], up[0], up[1], up[2]);
      mat4.multiply(this.lvp, this.lproj, this.lview);
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo); gl.viewport(0, 0, SHADOW, SHADOW);
      gl.clear(gl.DEPTH_BUFFER_BIT); gl.useProgram(this.depth);
      gl.uniformMatrix4fv(this.ud.uLightVP, false, this.lvp);
      gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(2, 4);
      this.drawBatches(false);
      gl.disable(gl.POLYGON_OFFSET_FILL); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }

    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clearColor(lv.fog.color[0], lv.fog.color[1], lv.fog.color[2], 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.useProgram(this.main); const u = this.um;
    gl.uniformMatrix4fv(u.uVP, false, this.vp); gl.uniformMatrix4fv(u.uLightVP, false, this.lvp);
    gl.uniform3fv(u.uEye, eye); gl.uniform3fv(u.uAmbient, lv.ambient);
    gl.uniform3fv(u.uFogColor, lv.fog.color); gl.uniform1f(u.uFogDensity, lv.fog.density);
    const n = Math.min(MAXL, lv.lights.length);
    for (let i = 0; i < n; i++) {
      const l = lv.lights[i];
      const k = l.flicker ? 1 - 0.7 * Math.max(0, Math.sin(t * 23 + Math.sin(t * 7) * 3)) * Math.max(0, Math.sin(t * 1.7)) : 1;
      this.lightPos.set([l.pos[0], l.pos[1], l.pos[2], l.radius], i * 4);
      this.lightCol.set([l.color[0] * k, l.color[1] * k, l.color[2] * k], i * 3);
    }
    gl.uniform1i(u.uNumLights, n); gl.uniform4fv(u.uLightPos, this.lightPos); gl.uniform3fv(u.uLightCol, this.lightCol);
    gl.uniform1f(u.uFlashOn, view.flashlightOn ? 1 : 0);
    gl.uniform3fv(u.uFlashPos, fp); gl.uniform3fv(u.uFlashDir, f); gl.uniform3fv(u.uFlashCol, [2.4, 2.3, 2.0]);
    gl.uniform2f(u.uFlashCone, Math.cos(28 * Math.PI / 180), Math.cos(9 * Math.PI / 180));
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.shadowTex); gl.uniform1i(u.uShadow, 1);
    gl.activeTexture(gl.TEXTURE0); gl.uniform1i(u.uTex, 0);
    this.drawBatches(true);
    this.frames++;
  }
}
