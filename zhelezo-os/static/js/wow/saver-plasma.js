// Заставка «Плазменный тоннель»: шестигранные плиты поднимаются по спектру ЧипАмпа, вдоль оси летят три плазменных шнура,
// бочка пускает по стенам волну. Музыки нет — тоннель дышит сам, в своём неторопливом ритме.
import { FULL, GLSL, bloom } from './gl.js';
import { bus } from '../util.js';
import { audio } from '../sound.js';
import { amphub } from './amphub.js';

const BANDS = 32, WAVES = 4, SPEED = 5.2, WAVE_SPEED = 22;

// hex → (до края шестигранника, номер клетки). Шнуры не твёрдые: луч идёт мимо них мелким шагом и помнит, как близко прошёл,
// поэтому свечение гладкое при любом числе шагов. Плиты шнурами освещены, в редких горит огонёк.
const FS = `in vec2 uv;out vec4 o;uniform vec2 res;uniform float time,z0,low,level,roll;uniform float band[${BANDS}];uniform float wave[${WAVES}];${GLSL}
vec2 path(float z){return vec2(sin(z*.11)*1.5+sin(z*.047)*1.9,cos(z*.083)*1.1+sin(z*.031)*1.3);}
vec3 pal(float t){return .55+.45*cos(6.28318*(t+vec3(.0,.38,.62)));}
float bandAt(float a){float x=abs(fract(a)*2.-1.)*${BANDS - 1}.;int i=int(x);return mix(band[i],band[min(i+1,${BANDS - 1})],fract(x));}
const vec2 S=vec2(1.,1.7320508);
vec4 hex(vec2 p){vec4 c=floor(vec4(p,p-vec2(.5,1.))/S.xyxy)+.5;vec4 h=vec4(p-c.xy*S,p-(c.zw+.5)*S);
  vec4 r=dot(h.xy,h.xy)<dot(h.zw,h.zw)?vec4(h.xy,c.xy):vec4(h.zw,c.zw+.5);vec2 q=abs(r.xy);return vec4(.5-max(dot(q,S*.5),q.x),r.zw,0);}
const float N=18.;
float wall(vec3 p,out vec4 hx,out float lift){
  vec2 q=p.xy-path(p.z);float a=atan(q.y,q.x)/6.28318+.5+p.z*.006;
  hx=hex(vec2(a*N,p.z*1.15));float id=h2(vec2(mod(hx.y,N),hx.z)+7.);
  lift=(.05+.16*id)*(.75+.25*sin(time*.8+id*40.))+bandAt(hx.y/N)*(.10+.34*id);
  return 2.2-length(q)-lift*smoothstep(.015,.2,hx.x);
}
vec2 cord(float z,int k){float f=float(k),a=z*(.42+.05*f)+f*2.0944-time*.9,w=.6+.3*sin(z*.37+f*1.7+time*.5);
  return vec2(cos(a),sin(a))*w+.045*vec2(sin(z*5.1+time*7.+f),cos(z*4.3-time*6.));}
void main(){
  vec2 p=(uv-.5)*vec2(res.x/res.y,1.)*2.;
  vec3 ro=vec3(path(z0),z0),at=vec3(path(z0+3.2),z0+3.2),f=normalize(at-ro),r=normalize(cross(vec3(sin(roll),cos(roll),0),f)),u=cross(f,r);
  vec3 rd=normalize(f*1.15+r*p.x+u*p.y);
  float t=.3,d=0.,li=0.;vec4 hx;vec3 glow=vec3(0),mn=vec3(9),mt=vec3(0);
  for(int i=0;i<64;i++){
    vec3 q=ro+rd*t;d=wall(q,hx,li);vec2 c=q.xy-path(q.z);float s=9.;
    for(int k=0;k<3;k++){float l=length(c-cord(q.z,k));s=min(s,l);if(l<mn[k]){mn[k]=l;mt[k]=t;}}
    if(d<.003+t*.0008||t>36.)break;t+=min(d*.58,max(s*.75,.05+t*.02));
  }
  for(int k=0;k<3;k++){float l=mn[k]/(1.+mt[k]*.06),zz=z0+mt[k]*rd.z;vec3 pc=pal(float(k)*.31+zz*.012);
    float pulse=.7+.5*sin(zz*1.3-time*9.+float(k)*2.)+.9*low;
    glow+=(pc*(.003/(l*l+.0016)+.05/(l+.09))+vec3(1)*.9*smoothstep(.045,.0,l))*pulse*exp(-mt[k]*.075)*smoothstep(.3,1.5,mt[k]);}
  vec3 q=ro+rd*t,col;
  vec2 e=vec2(1,-1)*(.004+t*.0006);vec4 z;float l2;
  vec3 n=normalize(e.xyy*wall(q+e.xyy,z,l2)+e.yyx*wall(q+e.yyx,z,l2)+e.yxy*wall(q+e.yxy,z,l2)+e.xxx*wall(q+e.xxx,z,l2));
  d=wall(q,hx,li);
  float id=h2(vec2(mod(hx.y,N),hx.z)+7.),b=bandAt(hx.y/N);vec3 hue=pal(hx.y/N*1.+q.z*.011+.08*sin(time*.21));
  float edge=smoothstep(.07,.0,hx.x),line=smoothstep(.03,.0,abs(hx.x-.235));
  col=mix(vec3(.030,.022,.065),vec3(.055,.05,.12),id);
  vec2 c=q.xy-path(q.z);vec3 dif=vec3(0),sp=vec3(0),rf=reflect(rd,n);
  for(int k=0;k<3;k++){vec3 L=vec3(cord(q.z,k)-c,0.);float l=length(L);L/=l;vec3 pc=pal(float(k)*.31+q.z*.012);pc*=pc;
    dif+=pc*max(dot(n,L),0.)/(.3+l*l);vec3 y=normalize(vec3(rf.xy,0)+1e-5);sp+=pc*pow(max(dot(y,L),0.),90.)*length(rf.xy)/(.25+l*.6);}
  float F=.25+.75*pow(1.-max(dot(n,-rd),0.),3.);col=col*(.25+dif*2.6)+sp*F*(.8+.8*low);
  col+=hue*hue*edge*(.7+4.2*b+.9*low);
  col+=hue*line*(.10+.9*b)*step(.35,id);
  col+=pal(id*3.)*step(.9,id)*smoothstep(.36,.42,hx.x)*(1.2+2.*b);
  for(int i=0;i<${WAVES};i++){float zz=q.z-z0-wave[i]*${WAVE_SPEED}.;float g=exp(-abs(zz)*(zz>0.?3.2:.75))*exp(-wave[i]*1.1)*step(0.,wave[i]);col+=mix(hue,vec3(1),.35)*g*(.35+1.5*edge+.5*line);}
  float fog=exp(-t*.082);vec3 far=pal(z0*.011+.25)*(.05+.35*low);
  col=mix(far,col,fog);col+=glow;
  o=vec4(col,1);}`;
const POST = `in vec2 uv;out vec4 o;uniform sampler2D s,b;uniform float fade,asp;${GLSL}
void main(){vec2 q=uv-.5;float l=dot(q,q);vec3 c=vec3(texture(s,uv-q*l*.022).r,texture(s,uv).g,texture(s,uv+q*l*.022).b)+texture(b,uv).rgb*.42;
  c*=1.-.65*smoothstep(.35,1.,length(q*vec2(min(asp,1.5)/1.15,1.)));o=vec4(tone(c*1.15)*fade+(h2(gl_FragCoord.xy)-.5)/255.,1);}`;

// play — необязательный источник для проверок: (time) → { bands, kick }
export function createPlasma({ G, rnd = Math.random, calm = false }) {
  const main = G.prog(FULL, FS), post = G.prog(FULL, POST), glow = bloom(G, { from: 0.9, levels: 5 }), fb = G.target(4, 4);
  const band = new Float32Array(BANDS), wave = new Float32Array(WAVES).fill(-1);
  let W = 4, H = 4, time = 0, z = rnd() * 400, low = 0, level = 0, an = null, src = null, bins = null, steps = 0, heard = -9, self = 0, n = 0;

  const unplug = () => { if (src && an) try { src.disconnect(an); } catch { /* ЧипАмп уже закрыли */ } src = null; };
  const plug = node => {
    unplug();
    const { ctx } = audio();
    if (!node || !ctx) return;
    an ||= new AnalyserNode(ctx, { fftSize: 1024, smoothingTimeConstant: 0.72, minDecibels: -82, maxDecibels: -18 });
    bins ||= new Uint8Array(an.frequencyBinCount);
    node.connect(an); src = node;
  };
  const kick = power => { low = Math.max(low, power); wave[n++ % WAVES] = 0; };
  const offs = [bus.on('amp:tap', plug), bus.on('amp:step', s => { steps++; heard = time; if (s.kick) kick(1); else if (s.snare) low = Math.max(low, 0.5); })];
  plug(amphub.tap());

  return {
    size(w, h) { W = w; H = h; fb.size(w, h); },
    frame(dt) {
      time += dt;
      const playing = src && amphub.now()?.playing;
      if (playing) an.getByteFrequencyData(bins);
      let sum = 0;
      for (let i = 0; i < BANDS; i++) {
        let v;
        if (playing) {                       // полосы растут к высоким, как у слуха
          const a = Math.floor(2 * 1.16 ** i), b = Math.min(bins.length, Math.max(a + 1, Math.floor(2 * 1.16 ** (i + 1))));
          v = 0; for (let k = a; k < b; k++) v = Math.max(v, bins[k] || 0);
          v = (v / 255) ** 1.6 * (0.85 + i / BANDS * 0.5);
        } else v = 0.16 + 0.15 * Math.sin(time * 0.9 + i * 0.5) * Math.sin(time * 0.37 + i * 0.23) + low * 0.25 * Math.max(0, 1 - i / 9);
        band[i] += (v - band[i]) * (1 - Math.exp(-dt * (v > band[i] ? 24 : 7))); sum += band[i];
      }
      level += (sum / BANDS - level) * (1 - Math.exp(-dt * 3));
      // радио и записи гостя шагов не присылают: бочку слушаем по низам; в тишине толкаем сами
      if (playing && time - heard > 2) { const b = (bins[1] + bins[2] + bins[3]) / 765; if (b > 0.72 && time - self > 0.3) { self = time; kick(0.9); } }
      else if (!playing && time - self > 2.4) { self = time; kick(0.55); }
      low *= Math.exp(-dt * 4.2);
      for (let i = 0; i < WAVES; i++) if (wave[i] >= 0) { wave[i] += dt; if (wave[i] > 2.5) wave[i] = -1; }
      z += dt * SPEED * (calm ? 0.45 : 0.8 + level * 1.5);
      const k = calm ? 0.35 : 1;
      G.gl.disable(G.gl.DEPTH_TEST); G.gl.disable(G.gl.BLEND);
      fb.bind();
      main.full({ res: [W, H], time: calm ? time * 0.5 : time, z0: z, low: low * k, level, roll: Math.sin(time * 0.13) * (calm ? 0.15 : 0.6), band, wave: calm ? wave.map(() => -1) : wave });
      const b = glow(fb);
      G.screen();
      post.full({ s: fb, b, asp: W / H, fade: Math.min(1, time / 0.8) });
    },
    free() { offs.forEach(f => f()); unplug(); },
    debug: () => ({ steps, plugged: !!src, low, level }),
  };
}
