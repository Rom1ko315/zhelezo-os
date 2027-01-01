// Мини-помощник WebGL2 для заставок и demoscene.exe. Его размер входит в честный счётчик демки: лишнего сюда не класть.
// openGL → помощник или null, если WebGL2 нет
export function openGL(canvas, { onLost = () => {}, ...opts } = {}) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance', ...opts });
  if (!gl) return null;
  const hdr = !!gl.getExtension('EXT_color_buffer_float') || !!gl.getExtension('EXT_color_buffer_half_float');
  gl.getExtension('OES_texture_float_linear');
  const par = gl.getExtension('KHR_parallel_shader_compile'), aniso = gl.getExtension('EXT_texture_filter_anisotropic');
  const progs = [], lost = e => { e.preventDefault(); if (!G.dead) { G.dead = true; onLost(); } };
  canvas.addEventListener('webglcontextlost', lost);
  const nothing = gl.createVertexArray();

  // драйвер компилирует в фоне; ошибки читаем при первом use() или в ready()
  function prog(vs, fs) {
    const id = gl.createProgram(), sh = [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].map(([type, src]) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, `#version 300 es\nprecision highp float;precision highp int;precision highp sampler3D;precision highp sampler2DShadow;precision highp sampler2DArray;\n${src}`);
      gl.compileShader(s); gl.attachShader(id, s);
      return s;
    });
    gl.linkProgram(id);
    let uni = null;
    const link = () => {
      if (uni || G.dead) return;
      uni = {};
      if (!gl.getProgramParameter(id, gl.LINK_STATUS)) { const log = sh.map(s => gl.getShaderInfoLog(s)).join('') + gl.getProgramInfoLog(id); if (!gl.isContextLost()) throw new Error('шейдер: ' + log); return; }
      let unit = 0;
      for (let i = 0; i < gl.getProgramParameter(id, gl.ACTIVE_UNIFORMS); i++) {
        const u = gl.getActiveUniform(id, i), at = gl.getUniformLocation(id, u.name), F = gl;
        const tex = { [F.SAMPLER_2D]: F.TEXTURE_2D, [F.SAMPLER_3D]: F.TEXTURE_3D, [F.SAMPLER_2D_SHADOW]: F.TEXTURE_2D, [F.SAMPLER_2D_ARRAY]: F.TEXTURE_2D_ARRAY }[u.type];
        const n = unit;
        if (tex) { unit++; uni[u.name] = v => { gl.activeTexture(gl.TEXTURE0 + n); gl.bindTexture(tex, v.tex || v); gl.uniform1i(at, n); }; }
        else uni[u.name.replace('[0]', '')] = {
          [F.FLOAT]: v => (u.size > 1 ? gl.uniform1fv(at, v) : gl.uniform1f(at, v)), [F.INT]: v => gl.uniform1i(at, v), [F.FLOAT_VEC2]: v => gl.uniform2fv(at, v),
          [F.FLOAT_VEC3]: v => gl.uniform3fv(at, v), [F.FLOAT_VEC4]: v => gl.uniform4fv(at, v), [F.FLOAT_MAT3]: v => gl.uniformMatrix3fv(at, false, v), [F.FLOAT_MAT4]: v => gl.uniformMatrix4fv(at, false, v),
        }[u.type];
      }
    };
    const P = {
      link, done: () => !par || G.dead || gl.getProgramParameter(id, par.COMPLETION_STATUS_KHR),
      use(vals) { link(); gl.useProgram(id); for (const k in vals) uni[k]?.(vals[k]); return P; },
      // весь экран или n букв: вершины придумывает шейдер
      full(vals, n) { P.use(vals); gl.bindVertexArray(nothing); if (n) gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, n); else gl.drawArrays(gl.TRIANGLES, 0, 3); },
    };
    progs.push(P);
    return P;
  }

  const filter = (t, linear, mip, wrap) => {
    gl.texParameteri(t, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : linear ? gl.LINEAR : gl.NEAREST);
    gl.texParameteri(t, gl.TEXTURE_MAG_FILTER, linear ? gl.LINEAR : gl.NEAREST);
    for (const w of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R]) gl.texParameteri(t, w, wrap ? gl.REPEAT : gl.CLAMP_TO_EDGE);
    if (mip && aniso) gl.texParameterf(t, aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8);
  };
  // картинка: canvas 2D или { w, h, data } — RGBA, при float — одно число
  function tex(src, { linear = true, mip = false, wrap = false, float = false } = {}) {
    const t = gl.createTexture(), T = gl.TEXTURE_2D, type = float ? [gl.R32F, gl.RED, gl.FLOAT] : [gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE];
    gl.bindTexture(T, t);
    if (src.data) gl.texImage2D(T, 0, type[0], src.w, src.h, 0, type[1], type[2], src.data); else gl.texImage2D(T, 0, ...type, src);
    if (mip) gl.generateMipmap(T);
    filter(T, linear, mip, wrap);
    return { tex: t };
  }

  // холст в памяти: RGBA16F (или RGBA8, где нельзя). more(T, своё) — чем дополнить: глубина, сглаживание (saver-pipes.js)
  function target(w, h, more) {
    const T = { w: 0, h: 0 };
    let bag = [];
    const own = (kind, x = gl['create' + kind]()) => { bag.push(() => gl['delete' + kind](x)); return x; };
    T.size = (nw, nh) => {
      nw = Math.max(1, Math.round(nw)); nh = Math.max(1, Math.round(nh));
      if (nw === T.w && nh === T.h) return T;
      T.free(); T.w = nw; T.h = nh;
      T.fb = own('Framebuffer'); T.tex = own('Texture');
      gl.bindFramebuffer(gl.FRAMEBUFFER, T.fb);
      gl.bindTexture(gl.TEXTURE_2D, T.tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, hdr ? gl.RGBA16F : gl.RGBA8, nw, nh, 0, gl.RGBA, hdr ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE, null);
      filter(gl.TEXTURE_2D, true);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, T.tex, 0);
      more?.(T, own);
      return T;
    };
    T.bind = () => { gl.bindFramebuffer(gl.FRAMEBUFFER, T.ms || T.fb); gl.viewport(0, 0, T.w, T.h); return T; };
    T.free = () => { bag.forEach(f => f()); bag = []; T.w = T.h = 0; };
    return T.size(w, h);
  }

  const G = {
    gl, hdr, prog, tex, target, filter, dead: false,
    screen() { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height); },
    // ждать драйвер; step(готово, всего)
    async ready(step = () => {}) {
      for (let n = 0; !G.dead; await new Promise(r => setTimeout(r, 16))) {
        n = progs.filter(p => p.done()).length;
        step(n, progs.length);
        if (n === progs.length) break;
      }
      progs.forEach(p => p.link());
    },
    // отдать видеопамять сразу
    free() { G.dead = true; canvas.removeEventListener('webglcontextlost', lost); gl.getExtension('WEBGL_lose_context')?.loseContext(); },
  };
  return G;
}

export const FULL = 'out vec2 uv;void main(){uv=vec2(gl_VertexID==1?2:0,gl_VertexID==2?2:0);gl_Position=vec4(uv*2.-1.,0,1);}';

// Сияние: яркое уменьшаем пять раз и складываем обратно
export function bloom(G, { from = 0.8, levels = 5 } = {}) {
  const { gl } = G;
  const down = G.prog(FULL, `in vec2 uv;out vec4 o;uniform sampler2D s;uniform vec2 px;uniform float from;
    void main(){vec3 c=texture(s,uv).rgb*4.;for(int i=0;i<4;i++)c+=texture(s,uv+px*(vec2(i&1,i>>1)*2.-1.)).rgb;c/=8.;
    if(from>0.){c=min(c,vec3(12));float l=max(c.r,max(c.g,c.b));c*=smoothstep(from,from+.7,l);}o=vec4(c,1);}`);
  const up = G.prog(FULL, `in vec2 uv;out vec4 o;uniform sampler2D s;uniform vec2 px;uniform float k;
    void main(){vec3 c=vec3(0);for(int i=0;i<4;i++){vec2 d=vec2(i&1,i>>1)*2.-1.;c+=texture(s,uv+px*d).rgb*2.;c+=texture(s,uv+px*(i<2?vec2(d.x*2.,0):vec2(0,d.x*2.))).rgb;}o=vec4(c/12.*k,1);}`);
  const t = Array.from({ length: levels }, () => G.target(1, 1));
  return src => {
    let prev = src;
    gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST);
    t.forEach((d, i) => { d.size(src.w >> i + 1, src.h >> i + 1).bind(); down.full({ s: prev, px: [1 / prev.w, 1 / prev.h], from: i ? 0 : from }); prev = d; });
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    for (let i = levels - 1; i > 0; i--) { t[i - 1].bind(); up.full({ s: t[i], px: [1 / t[i].w, 1 / t[i].h], k: 0.9 }); }
    gl.disable(gl.BLEND);
    return t[0];
  };
}

// Слабая видеокарта: кадры затянулись — картинка мельчает, скорость остаётся
export function governor(set, min, k = 1) {
  let sum = 0, n = 0, skip = 10;
  const tick = dt => {
    if (!dt || skip-- > 0) return;
    sum += dt;
    if (++n < 24) return;
    const mid = sum / n;
    sum = n = 0;
    if (mid > 0.0205 && k > min) { k = Math.max(min, k * Math.max(0.7, Math.min(0.9, Math.sqrt(0.0155 / mid)))); skip = 8; set(k); }
  };
  tick.reset = (v = 1) => { k = v; sum = n = 0; skip = 10; };
  return tick;
}

export const GLSL = `
float h1(float n){return fract(sin(n*127.1)*43758.5453);}
float h2(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+1.),f.x),f.y);}
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
vec3 tone(vec3 c){c=max(c,0.);c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);return pow(clamp(c,0.,1.),vec3(1./2.2));}
`;
