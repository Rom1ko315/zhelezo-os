// demoscene.exe: полторы минуты в 64 КБ исходников. Сцена — одна формула в шейдере, музыка синтезируется перед показом,
// картинка идёт по часам звука. Расписание и ноты — demo-core.js. Сокращения в шейдерах (v3, sm) — ради килобайтов.
import { registerApp } from '../wm.js';
import { h, bus, reducedMotion, clamp } from '../util.js';
import { initAudio, audio } from '../sound.js';
import { needCss } from '../extra.js';
import { addIcon, loop, solo } from './kit.js';
import { openGL, bloom, governor, FULL, GLSL } from './gl.js';
import { SCENES, TOTAL, BAR, BEAT, LIMIT, FILES, SIZE, TITLES, SCROLL, CREDITS, sceneAt, score, pulse, hz } from './demo-core.js';

needCss('css/wow-savers.css');

// ---- шейдеры: общее
// T — секунды сцены, K — её доля, B — удары метронома, kick — отзвук бочки, calm — мягкий режим
const SHORT = `
#define f1 float
#define v2 vec2
#define v3 vec3
#define v4 vec4
#define sm smoothstep
#define nm normalize
#define ln length
${GLSL}`;
const HEAD = SHORT + `in v2 uv;out v4 o;uniform v2 res;uniform f1 T,K,B,kick,calm;uniform sampler2D nz,logo;
const f1 PI=3.14159265;
v3 pal(f1 t){return .55+.45*cos(6.28318*(t+v3(.0,.38,.62)));}
f1 n3(v3 p){v3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);v2 u=i.xy+v2(37,17)*i.z+f.xy;v2 r=textureLod(nz,(u+.5)/256.,0.).xy;return mix(r.x,r.y,f.z);}
f1 fbm(v3 p){return n3(p)*.5+n3(p*2.03+7.)*.25+n3(p*4.1+3.)*.125+.06;}
f1 box(v3 p,v3 b,f1 r){v3 q=abs(p)-b+r;return ln(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-r;}
f1 cyl(v3 p,f1 r,f1 l,f1 e){v2 d=abs(v2(ln(p.xz),p.y))-v2(r,l)+e;return min(max(d.x,d.y),0.)+ln(max(d,0.))-e;}
f1 hexa(v2 p,f1 r){p=abs(p);return max(dot(p,v2(.8660254,.5)),p.y)-r;}
f1 dz(v3 a,v3 b){return max(dot(a,b),0.);}
f1 fr(v3 n,v3 r,f1 k){return pow(1.-dz(n,-r),k);}
f1 smin(f1 a,f1 b,f1 k){f1 g=max(k-abs(a-b),0.)/k;return min(a,b)-g*g*k*.25;}
f1 seg(v3 p,v3 a,v3 b,f1 r){v3 q=p-a,e=b-a;return ln(q-e*clamp(dot(q,e)/dot(e,e),0.,1.))-r;}
v3 ray(v3 ro,v3 at,f1 roll,f1 fov){v2 p=(uv-.5)*v2(res.x/res.y,1.)*2.;v3 f=nm(at-ro),r=nm(cross(v3(sin(roll),cos(roll),0),f)),u=cross(f,r);return nm(f*fov+r*p.x+u*p.y);}
`;
// дальше сцена даёт map(p) → (расстояние, материал)
const MARCH = `v2 map(v3 p);
v2 march(v3 ro,v3 rd,f1 t,f1 far,int n,f1 k){v2 m=v2(0);for(int i=0;i<n;i++){m=map(ro+rd*t);if(m.x<.0006*t+.0004||t>far)break;f1 s=m.x*k;
#ifdef CELL
v2 b=(step(0.,rd.xz)-fract(ro.xz+rd.xz*t))/rd.xz;s=min(s,min(b.x,b.y)+.004);
#endif
t+=s;}return v2(t,t>far?-1.:m.y);}
v3 nrm(v3 p,f1 e){v3 n=v3(0);for(int i=0;i<4;i++){v3 a=v3(((i+3)>>1)&1,(i>>1)&1,i&1)*2.-1.;n+=a*map(p+a*e).x;}return nm(n+1e-7);}
f1 shade(v3 ro,v3 rd,f1 far,f1 k){f1 r=1.,t=.03;for(int i=0;i<18;i++){f1 d=map(ro+rd*t).x;r=min(r,k*d/t);t+=clamp(d,.03,.22);if(r<.005||t>far)break;}return clamp(r,0.,1.);}
f1 occ(v3 p,v3 n,f1 s){f1 a=0.,w=1.;for(int i=1;i<5;i++){f1 l=s*f1(i);a+=w*(l-map(p+n*l).x);w*=.6;}return clamp(1.-a*.9/s*.45,0.,1.);}
`;

const SCENE = {
// --- тоннель из плат
tunnel: MARCH + `
v2 path(f1 z){return v2(sin(z*.14)*1.3+sin(z*.05)*1.2,cos(z*.11)*1.1);}
v3 loc(v3 p,out f1 f){p.xy-=path(p.z);f1 a=atan(p.y,p.x)/PI*4.;f=mod(floor(a+.5),8.);f1 g=f*PI/4.;return v3(rot(-g)*p.xy,p.z).yxz;}
v4 part(f1 f,f1 i){f1 a=h2(v2(f*3.1+1.,i*1.7+4.)),b=h2(v2(f+9.,i*2.3));return v4(step(.42,a),mix(.18,.5,b),mix(.25,1.05,fract(a*7.)),fract(b*13.));}
v2 map(v3 p){f1 f;v3 q=loc(p,f);f1 w=2.-q.y;f1 i=floor(q.z/3.);v4 c=part(f,i);v2 m=v2(w,0.);
if(c.x>.5){v3 l=v3(q.x-(c.w-.5)*.5,w,q.z-(i+.5)*3.);f1 d=c.w>.72?cyl(l,c.y*.55,.34+.22*kick,.03):box(l,v3(c.y,.13+.1*c.w,c.z),.025);if(d<m.x)m=v2(d,c.w>.72?2.:1.);}
return m;}
v2 wires(v2 p,f1 f){f1 s=floor(p.y/5.),a=(h2(v2(s,f))-.5)*1.1,b=(h2(v2(s+1.,f))-.5)*1.1,y=fract(p.y/5.)*5.;f1 x=p.x-a-clamp(y-2.,0.,abs(b-a))*sign(b-a);
f1 n=x*13.,i=floor(n);f1 on=step(.25,h2(v2(i,f+3.)))*step(abs(i+.5),6.);return v2((abs(fract(n)-.5)-.17)/13.+(1.-on),i);}
void main(){
f1 z=T*5.4+T*T*.16;v3 ro=v3(path(z),z),at=v3(path(z+2.6),z+2.6);v3 rd=ray(ro,at,sin(T*.45)*.7*(1.-calm*.7),1.05);
v2 h=march(ro,rd,.1,42.,80,.85);f1 t=h.x;v3 p=ro+rd*t,n=nrm(p,.003),c;f1 f;v3 q=loc(p,f);
v3 mask=mix(v3(.012,.085,.065),v3(.07,.022,.10),sm(-.4,.6,sin(f*.785+p.z*.06)));
f1 glow=0.;v3 em=v3(0),base=mask;f1 gl=.35;
if(h.y<.5){v2 w=wires(q.xz,f);f1 aa=.0015*t;f1 l=sm(aa,-aa,w.x);base=mix(mask*(.85+.3*vn(q.xz*3.)),v3(.34,.13,.035),l);gl=mix(.3,.8,l);
f1 ph=fract(q.z*.045-T*(.35+.3*h1(w.y+f*9.))+h1(w.y*3.+f));em=pal(h1(w.y+f*5.))*l*(pow(ph,22.)*8.+.05);
f1 e=abs(abs(q.x)-.80);em+=v3(1.,.9,.7)*sm(.02,.0,e)*.15;}
else if(h.y<1.5){v4 k=part(f,floor(q.z/3.));v3 l=v3(q.x-(k.w-.5)*.5,0,q.z-(floor(q.z/3.)+.5)*3.);base=v3(.012,.010,.018);gl=.2;
f1 ed=max(abs(l.x)-k.y,abs(l.z)-k.z);if(n.x*n.x+n.z*n.z<9.){f1 tx=step(.5,h2(floor(l.xz*v2(26.,26.))))*step(abs(l.x),k.y*.6)*step(abs(fract(l.z*4.)-.5),.22)*step(abs(l.z),k.z*.55);base+=tx*.16;}
em+=pal(k.w*3.+.2)*sm(.05,.0,abs(ed+.07))*(.25+2.2*kick*step(.5,fract(k.w*5.)));}
else{f1 r=ln(v2(q.x-(part(f,floor(q.z/3.)).w-.5)*.5,q.z-(floor(q.z/3.)+.5)*3.));base=mix(v3(.25,.07,.45),v3(.7,.72,.78),step(q.y,1.5));gl=.7;}
v3 v=-rd,L=nm(ro+v3(0,.2,1.5)-p),r=reflect(rd,n);f1 d=dz(n,L)/(1.+t*t*.05);
v3 cen=v3(path(p.z+2.),p.z+2.)-p;f1 rim=pow(dz(nm(cen),r),14.);
c=base*(d*3.4+.18)+gl*(v3(.6,.85,1.)*pow(dz(r,L),30.)*d*3.+mix(v3(1.,.4,.75),v3(.3,.9,1.),.5+.5*sin(p.z*.3))*rim*.5)+em*(1.+kick*.8);
c*=.45+.55*occ(p,n,.12);
v3 far=mix(v3(.35,.75,1.),v3(1.,.55,.8),.5+.5*sin(T*.5));c=mix(far*far*(.10+.35*kick+K*K*1.5),c,exp(-t*t*.0035));
o=v4(c*sm(0.,1.6,T),1);}`,
// --- болт на закате
bolt: MARCH + `
v3 pose(v3 p){p.y-=.15;p.xz=rot(T*.8)*p.xz;p.xy=rot(.55+.25*sin(T*.5))*p.xy;return p;}
f1 bolt(v3 p){
f1 a=atan(p.z,p.x),th=abs(fract(p.y*6.5+a/6.28318)-.5)*.13;f1 s=max(ln(p.xz)-.34-th*.9,abs(p.y+.55)-.95);s=max(s,ln(p-v3(0,-.6,0))-1.02);
f1 e=max(hexa(p.xz,.66),abs(p.y-.72)-.26);e=max(e,ln(p-v3(0,.28,0))-.93)-.012;f1 w=cyl(p-v3(0,.42,0),.82,.05,.03);
return min(min(s*.75,e),w);}
v2 map(v3 p){v2 m=v2(bolt(pose(p)),1.);
f1 a=atan(p.z,p.x)+T*.55,i=floor(a/6.28318*7.+.5);f1 g=(a-i*6.28318/7.);v3 q=v3(ln(p.xz)*cos(g)-2.05,p.y-.1-.4*p.z-.2*sin(i*1.8+T*1.7)-.25*kick*step(.5,fract(i*.5)),ln(p.xz)*sin(g));
q.xy=rot(T*1.4+i)*q.xy;q.yz=rot(T+i*2.)*q.yz;f1 n=max(hexa(q.xz,.27),abs(q.y)-.11);n=max(n,-(ln(q.xz)-.145-.02*abs(fract(q.y*11.+atan(q.z,q.x)/6.28318)-.5)))-.012;
if(n*.8<m.x)m=v2(n*.8,2.+mod(i,3.));return m;}
v3 sky(v3 d){
f1 y=d.y;v3 c=mix(v3(.80,.12,.24),v3(.07,.015,.20),sm(.0,.42,y));c=mix(c,v3(.006,.004,.035),sm(.3,.95,y));c=mix(c,v3(1.,.40,.14),exp(-abs(y)*13.)*.8);
v3 s=nm(v3(-.25,.17,1.));v2 q=v2(dot(d,nm(cross(s,v3(0,1,0)))),d.y-s.y);if(d.z>0.){f1 r=ln(q);f1 cut=step(0.,sin(q.y*80.+T*2.)+(q.y+.10)*7.5);
c=mix(c,mix(v3(1.,.05,.25),v3(1.,.62,.08),sm(-.26,.20,q.y))*1.25,sm(.284,.28,r)*max(cut,step(.10,q.y)));c+=v3(1.,.15,.20)*.30*exp(-max(r-.28,0.)*6.);}
f1 az=atan(d.x,d.z)*3.;f1 mt=.06*vn(v2(az*2.+9.,1.))+.05*vn(v2(az*6.,4.));if(y<mt&&y>-.02)c=mix(v3(.02,.005,.06),v3(.26,.03,.16),sm(mt-.01,mt,y)*.7);
return c;}
v3 grid(v3 ro,v3 rd,out f1 t){t=(-1.55-ro.y)/rd.y;v3 p=ro+rd*t;v2 g=v2(p.x,p.z+T*2.4);v2 w=fwidth(g)*.8+.012,l=abs(fract(g-.5)-.5);f1 a=max(sm(w.x*2.,0.,l.x),sm(w.y*2.,0.,l.y));
v3 c=v3(.006,.002,.02)+v3(1.,.08,.50)*a*(.6+.8*kick);return c;}
v3 world(v3 ro,v3 rd){if(rd.y>-.004)return sky(rd);f1 t;v3 g=grid(ro,rd,t);v3 r=sky(v3(rd.x,-rd.y,rd.z));f1 F=.12+.7*pow(1.+rd.y,5.);return mix(g+r*F,sky(v3(rd.x,.01,rd.z)),1.-exp(-t*.045));}
void main(){
f1 a=-.55+T*.13,d=3.7-.5*K;v3 ro=v3(sin(a)*d*.9,.25+.5*sin(T*.3),-cos(a)*d);v3 rd=ray(ro,v3(0,.12,0),.1*sin(T*.4),1.75);
v2 g=rd.xy/max(abs(rd.z),.05)*60.;f1 st=h2(floor(g));v3 c=v3(0),k=v3(1),sv=v3(step(.99,st)*sm(.15,.5,rd.y)*(.5+.5*sin(T*3.+st*900.))*sm(.45,.1,ln(fract(g)-.5)));
for(int b=0;b<3;b++){
v2 h=march(ro,rd,b==0?1.2:.02,b==0?9.:5.,b==0?90:36,.9);
if(h.y<0.){
if(rd.y<0.&&b==0){f1 t;grid(ro,rd,t);v3 p=ro+rd*t;f1 s=sm(.0,1.1,map(p).x);c+=k*world(ro,rd)*mix(.25,1.,s);}else c+=k*world(ro,rd);if(b==0)c+=sv;k*=0.;break;}
v3 p=ro+rd*h.x,n=nrm(p,.0015);f1 F=fr(n,rd,5.);
v3 tint=h.y<1.5?v3(.93,.95,1.):h.y<2.5?v3(1.,.72,.30):h.y<3.5?v3(1.,.62,.80):v3(.62,.88,1.);
v3 L=nm(v3(-.5,.9,-.6));c+=k*tint*(pow(dz(reflect(rd,n),L),90.)*2.2+.05*dz(n,L));
k*=mix(tint,v3(1),F)*.92*(.35+.65*occ(p,n,.07));ro=p+n*.012;rd=reflect(rd,n);}
c+=k*sky(v3(rd.x,abs(rd.y),rd.z));o=v4(c,1);}`,
// --- пластилиновая Сервер-тян
tyan: MARCH + `
f1 ell(v3 p,v3 r){f1 a=ln(p/r),b=ln(p/(r*r));return a*(a-1.)/b;}
v3 face(v3 p){f1 s=sin(B*PI)*(1.-calm*.5);p.y-=-.05+.05*abs(s);p.xy=rot(.10*s)*p.xy;p.xz=rot(.32*sin(T*.7))*p.xz;p.yz=rot(-.05)*p.yz;return p;}
v2 mn(v2 a,f1 d,f1 m){return d<a.x?v2(d,m):a;}
v2 map(v3 w){
v2 m=v2(w.y+1.72,0.);
v3 b=w;b.x=abs(b.x);f1 body=ell(w-v3(0,-1.55,0),v3(.62,.72,.46));body=smin(body,seg(w,v3(0,-1.1,0),v3(0,-.7,0),.16),.1);
f1 wv=sin(B*PI*2.)*.22;f1 arm=min(seg(w,v3(-.45,-1.2,0),v3(-.95,-1.35,-.28),.15),smin(seg(w,v3(.45,-1.2,0),v3(1.22,-1.08,-.2),.15),seg(w,v3(1.22,-1.08,-.2),v3(1.52+wv,-.45,-.3),.14),.08));
m=mn(m,smin(body,arm,.12),1.);m=mn(m,min(ln(w-v3(-1.0,-1.36,-.34))-.17,ln(w-v3(1.56+wv,-.34,-.32))-.18),2.);
f1 col=box(v3(abs(w.x)-.17,w.y+.98+abs(w.x)*.5,w.z+.43),v3(.16,.08,.05),.04);m=mn(m,col,5.);
v3 p=face(w);f1 far=ln(p)-1.75;if(far>.25)return mn(m,far,3.);f1 hd=ell(p,v3(.98,.93,.86));
m=mn(m,hd,2.);
f1 cap=ell(p-v3(0,.10,.10),v3(1.07,1.02,.98));f1 cut=p.y-.43+.22*p.x*p.x+.09*abs(sin(p.x*6.5+.6));cap=max(cap,-max(cut,p.z+.12));cap=max(cap,-.55-p.y);
v3 q=p;q.x=abs(q.x);f1 lock=seg(q,v3(.98,.0,.15),v3(1.13+.05*sin(T*2.),-.75,.1),.24);lock=smin(lock,seg(q,v3(1.13+.05*sin(T*2.),-.75,.1),v3(.98,-1.2,.02),.13),.2);
f1 ah=seg(p,v3(.05,1.05,0),v3(.28,1.38,-.05),.05);
m=mn(m,min(smin(cap,lock,.14),smin(ah,cap,.1)),3.);
f1 R=ln(p.xy-v2(0,.08));f1 band=max(ln(v2(R-1.17,p.z-.02))-.075,-.05-p.y);m=mn(m,band,4.);
v3 c=q-v3(1.12,.0,.02);m=mn(m,cyl(c.yxz,.34,.15,.09),5.);m=mn(m,cyl(c.yxz-v3(0,.13,0),.16,.06,.03),6.);
f1 bl=1.-.92*sm(.93,1.,sin(T*1.35+.6));v3 e=q-v3(.37,-.06,-.80);m=mn(m,ell(e,v3(.225,.30*bl+.015,.09)),7.);
m=mn(m,ell(q-v3(.62,-.36,-.70),v3(.15,.075,.05)),8.);
return m;}
void main(){
v3 ro=v3(.55*sin(T*.35),-.05+.15*sin(T*.5),-5.9+1.1*sm(0.,1.,K)),rd=ray(ro,v3(.05,-.28,0),.03*sin(T*.6),2.25);
v2 h=march(ro,rd,3.5,13.,90,.85);v3 p=ro+rd*h.x,c;
v2 s=(uv-.5)*v2(res.x/res.y,1.);f1 an=atan(s.y+.05,s.x);f1 ry=sm(-.05,.05,sin(an*9.+T*.35));
v3 bg=mix(v3(.84,.30,.50),v3(.90,.42,.58),ry);bg=mix(bg,v3(.98,.72,.62),exp(-dot(s,s)*4.));
v2 dt=fract(s*26.)-.5;bg*=1.-.12*sm(.34,.30,ln(dt)/(.25+.9*ln(s)));
for(int i=0;i<16;i++){f1 f=f1(i);v2 g=v2(fract(h1(f)+.03*sin(T+f))*2.2-1.1,.7-fract(h1(f+40.)+T*(.05+.05*h1(f+9.)))*1.5)-s;g=rot(T*(h1(f)-.5)*3.+f)*g;f1 z=.022+.02*h1(f+3.);
f1 d2=i%2==0?max(hexa(g,z),z*.5-ln(g)):ln(g*v2(1.,1.9))-z;bg=mix(bg,i%2==0?v3(1.,.93,.55):v3(1.,.90,.95),sm(.003,-.003,d2));}
bg*=bg;c=bg*.95;
if(h.y>=0.){
v3 n=nrm(p,.003),q=face(p),b;f1 sss=.0,sp=.25;
v3 fp=p*9.;n=nm(n+.10*(v3(n3(fp),n3(fp+9.),n3(fp+19.))-.5)+.03*sin(v3(n3(p*4.)*60.)));
if(h.y<.5)b=v3(.86,.40,.54);else if(h.y<1.5){b=v3(.95,.93,1.);}
else if(h.y<2.5){b=v3(1.,.74,.60);sss=1.;if(ln(p-v3(0,-.2,0))<1.2&&q.z<0.){
f1 op=.02+.10*abs(sin(B*PI))*step(.3,h1(floor(B*.5)));v2 mq=q.xy-v2(0,-.47);f1 y=mq.y-mq.x*mq.x*2.2;f1 mo=max(abs(mq.x)-.17,max(-y-op*1.3,y-.02));
b=mix(b,mix(v3(.55,.05,.12),v3(1.,.35,.45),sm(-.02,-.09,y)),sm(.012,-.004,mo));}}
else if(h.y<3.5){b=v3(.20,.50,1.);b*=.85+.3*n3(v3(q.x*16.,q.y*2.5,q.z*4.));sp=.5;}else if(h.y<4.5)b=v3(.10,.07,.17);else if(h.y<5.5)b=v3(1.,.22,.45);else if(h.y<6.5)b=mix(v3(.25,1.,.5),v3(1.),.2)*(1.3+1.5*kick);
else if(h.y<7.5){v2 e=v2(abs(q.x)-.355,q.y+.08);b=v3(1);f1 ir=ln(e*v2(1.,.78));b=mix(b,mix(v3(.20,.08,.55),v3(.62,.36,1.),sm(.06,-.2,e.y)),sm(.165,.155,ir));b=mix(b,v3(.05,.02,.14),sm(.085,.075,ir));
v2 k=v2(q.x-sign(q.x)*.355,q.y+.08);b=mix(b,v3(1.6),sm(.062,.052,ln(k-v2(-.06,.09))));b=mix(b,v3(1.3),sm(.034,.026,ln(k-v2(.07,-.07))));
b=mix(b,v3(.07,.04,.15),sm(.0,.02,q.y-.135+abs(e.x)*.12));sp=1.;}
else{b=v3(1.,.36,.46);sss=1.;}
v3 L=nm(v3(-.55,.85,-.75));f1 sh=shade(p+n*.01,L,5.,9.),ao=occ(p,n,.09),nl=dot(n,L),F=fr(n,rd,4.);
b*=b;v3 wr=clamp((nl+v3(.45,.18,.12)*(.4+sss))/(1.+v3(.45,.18,.12)),0.,1.);
c=b*(wr*mix(v3(.45,.22,.35),v3(1.),sh)*v3(1.,.95,.87)*1.75+ao*mix(v3(.55,.28,.36),v3(.62,.62,.85),n.y*.5+.5)*.85);
c+=v3(1.,.55,.7)*F*ao*.5+sp*pow(dz(nm(L-rd),n),42.)*sh*.55;
if(h.y<.5)c=mix(c,bg*.95,sm(.5,4.5,ln(p.xz)));}
o=v4(c,1);}`,
// --- поле конденсаторов
caps: '\n#define CELL\n' + MARCH + `
f1 hgt(v2 i){f1 r=h2(i+3.);f1 w=sin(i.x*.55+i.y*.45-B*PI*.5);return .55+.35*r+(.28*w+.42*max(w,0.)*kick)*(1.-calm*.5);}
v2 map(v3 p){v2 i=floor(p.xz);v3 q=p;q.xz=fract(p.xz)-.5;f1 r=.25+.12*h2(i),l=hgt(i);
f1 f=p.y;if(h2(i+17.)<.13){f1 d=box(q-v3(0,.1,0),v3(.33,.1,.33),.03);return d<f?v2(d,3.):v2(f,0.);}
f1 d=cyl(q-v3(0,l,0),r,l,.035);d=max(d,-(abs(q.y-l*2.+.13)-.014)+min(0.,ln(q.xz)-r+.03));
f1 cr=min(abs(q.x),abs(q.z));if(q.y>l*2.-.06&&ln(q.xz)<r*.62)d=max(d,min(.02,.022-cr));
return d<f?v2(d,d>-1.&&q.y>l*2.-.05?2.:1.):v2(f,0.);}
void main(){
f1 z=T*2.6;v3 ro=v3(1.3*sin(T*.32)+.5,3.9-1.1*sin(K*PI),z),at=ro+v3(.75*sin(T*.27),-.52+.12*sin(T*.4),1.25);v3 rd=ray(ro,at,.16*sin(T*.5),1.25);
v3 S=nm(v3(.35,.20,1.));
f1 sd=dz(rd,S);v3 sky=mix(v3(.95,.20,.09),v3(.035,.05,.26),sm(-.05,.5,rd.y))+v3(1.,.42,.12)*(pow(sd,30.)*.5+sm(.9875,.989,sd)*1.3);
v2 h=march(ro,rd,max(.0,(ro.y-2.9)/max(-rd.y,.001)*step(rd.y,0.)),30.,110,.9);v3 c=sky;
if(h.y>=0.){v3 p=ro+rd*h.x,n=nrm(p,.002),b;v2 i=floor(p.xz);v3 q=p;q.xz=fract(p.xz)-.5;f1 l=hgt(i),sp=.4,id=h2(i+5.),me=0.;v3 em=v3(0);
if(h.y<.5){v2 g=p.xz*3.;f1 w=abs(fract(g.x)-.5),on=step(.45,h2(floor(v2(g.x,g.y/7.))));b=v3(.012,.10,.075);f1 tr=sm(.16,.12,w)*on;b=mix(b,v3(.05,.24,.17),tr);
f1 ph=fract(p.z*.07-T*.5+h1(floor(g.x))*3.);em=pal(h1(floor(g.x)))*tr*pow(ph,24.)*5.;sp=.5;}
else if(h.y<1.5){v3 cl=id<.28?v3(.16,.09,.62):id<.55?v3(.85,.08,.30):id<.8?v3(.03,.42,.62):id<.92?v3(.05,.50,.26):v3(.03,.03,.05);f1 a=atan(q.z,q.x);b=cl;
f1 st=sm(.55,.5,abs(a+1.57));b=mix(b,v3(.80,.74,.66),st);f1 mi=step(abs(a+1.57),.22)*step(abs(fract(q.y*3.2)-.5),.12);b=mix(b,cl,mi*st);
f1 ba=sm(.012,.0,abs(q.y-.16));b=mix(b,v3(.95,.75,.35),ba);sp=.8;}
else if(h.y<2.5){b=v3(.40,.41,.46);sp=1.;me=1.;}
else{b=v3(.02,.018,.03);sp=.7;f1 a=max(abs(q.x),abs(q.z));em=pal(id*3.)*sm(.03,.0,abs(a-.24))*(.35+2.5*kick*step(.5,fract(id*7.)));}
b*=mix(1.,.9+.2*id,1.-me);
f1 sh=shade(p+n*.01,S,4.,10.),ao=occ(p,n,.16),nl=dz(n,S);v3 r=reflect(rd,n);
c=b*(nl*sh*v3(1.,.50,.22)*4.+ao*mix(v3(.45,.12,.22),v3(.22,.30,.80),n.y*.5+.5)*1.3);
v3 rs=mix(v3(.85,.18,.10),v3(.05,.08,.38),sm(-.1,.6,r.y))+v3(1.,.55,.25)*pow(dz(r,S),40.)*5.*sh;
c+=rs*sp*mix(.05+.6*fr(n,rd,5.),.75,me)*ao+em;
c+=v3(1.,.45,.25)*fr(n,rd,3.)*dz(rd,S)*.6*ao;
c=mix(c,sky,1.-exp(-h.x*h.x*.0032));}
o=v4(c,1);}`,
// --- бублики с резисторами: шары 1.8 вокруг них не касаются, считаем свой, до чужого хватит шара. На узком экране — друг под другом
donut: MARCH + `
v3 pose(v3 p,f1 s){p.xz=rot(T*.5*s)*p.xz;p.yz=rot(s*(.25*sin(T*.55)-.95))*p.yz;p.xy=rot(T*.28)*p.xy;return p;}
f1 wob(f1 a){return .10*sin(a*5.)+.07*sin(a*9.+1.3)+.045*sin(a*14.+4.);}
v2 ring(v3 p,f1 hue){
v2 q=v2(ln(p.xz)-1.15,p.y);f1 l=ln(q);if(l>.95)return v2(l-.72,1.);f1 a=atan(p.z,p.x),b=atan(q.y,q.x);
v2 m=v2(l-.50+.018*sin(a*3.+b*2.)*.5-.006*n3(p*14.),1.);
f1 edge=q.y-wob(a)*.85+.03;f1 g=max(l-.555-.012*sin(a*7.),-edge);f1 gl=ln(v2(max(l-.52,0.),min(edge,0.)))-.045;gl=min(g,max(gl,l-.57));
if(gl<m.x)m=v2(gl,2.+hue);
if(l<.9&&q.y>-.05){v2 N=v2(22.,11.);v2 c=v2(a/6.28318,b/6.28318)*N,i=floor(c);if(h2(i+hue*31.)>.30){v2 f=(fract(c)-.5+(v2(h2(i+3.),h2(i+8.))-.5)*.25)/N*6.28318*v2(1.15+.5*cos(b),.56);
f=rot(h2(i+5.)*6.28)*f;v3 r=v3(f.x,l-.60,f.y);f1 d=ln(v3(max(abs(r.x)-.055,0.),r.yz))-.030-.009*sm(.035,.055,abs(r.x));d=min(d,ln(v3(max(abs(r.x)-.105,0.),r.yz))-.007);
if(d<m.x)m=v2(d*.8,4.+h2(i+2.)+step(.088,abs(r.x))*2.);}}
return m;}
v3 loc(v3 p){return p.x<0.?pose(p+v3(2.1,0,0),1.):pose((p-v3(2.1,0,0)).yxz*v3(1,-1,1),-1.);}
v2 map(v3 p){v2 m=ring(loc(p),step(0.,p.x));p.x=abs(p.x)+2.1;return v2(min(m.x,ln(p)-1.8),m.y);}
void main(){
f1 a=.3*sin(T*.3),A=res.x/res.y,N=step(A,1.);v3 ro=v3(sin(a)*5.6,.8*sin(T*.4),-cos(a)*5.6+.5*K),rd=ray(ro,v3(.6*N,-.15,0),.12*sin(T*.5)-1.57*N,min(1.75-.95*N,N>0.?2.1*A:A));
v2 s=(uv-.5)*v2(res.x/res.y,1.);
f1 an=atan(s.y,s.x),ry=sm(-.03,.03,sin(an*12.+T*.5*(1.-calm*.5)));v3 bg=mix(v3(.16,.50,.86),v3(.30,.64,.92),ry);bg=mix(bg,v3(.98,.86,.50),exp(-dot(s,s)*6.)*.8);
v2 d=fract(rot(.785)*s*22.)-.5;bg=mix(bg,v3(.80,.90,.96),.5*sm(.02,-.02,ln(d)-.55*sm(.35,1.1,ln(s))));bg=mix(bg,bg*1.15,kick*.5);bg*=bg;
v2 h=march(ro,rd,2.6,9.,90,.75);v3 c=bg;
if(h.y>=0.){v3 p=ro+rd*h.x,n=nrm(p,.0022),b;f1 sp=.1,gloss=20.;v3 q=loc(p);
f1 aa=atan(q.z,q.x);v2 w=v2(ln(q.xz)-1.15,q.y);
if(h.y<1.5){f1 t=n3(q*6.)*.5+n3(q*21.)*.3;b=mix(v3(.93,.56,.20),v3(.62,.27,.07),sm(.1,.7,t));b=mix(b,v3(1.,.80,.46),sm(.16,.02,abs(w.y+.02))*.55);n=nm(n+.25*(v3(n3(q*26.),n3(q*26.+5.),n3(q*26.+9.))-.5));}
else if(h.y<2.5){b=v3(1.,.36,.62);sp=1.;gloss=120.;}else if(h.y<3.5){b=v3(.30,.16,.10);sp=1.;gloss=120.;b=mix(b,v3(.98,.90,.80),sm(.03,.0,abs(sin(aa*6.+w.x*3.))*.16-.01));}
else if(h.y<5.5){f1 id=h.y-4.;v2 N=v2(22.,11.);f1 bb=atan(w.y,w.x);v2 cc=v2(aa/6.28318,bb/6.28318)*N,i=floor(cc);v2 f=(fract(cc)-.5+(v2(h2(i+3.),h2(i+8.))-.5)*.25)/N*6.28318*v2(1.15+.5*cos(bb),.56);f=rot(h2(i+5.)*6.28)*f;
b=id<.5?v3(.92,.80,.55):v3(.42,.74,.92);f1 k=floor((f.x+.055)/.0245);f1 on=step(abs(fract((f.x+.055)/.0245)-.5),.27)*step(0.,k)*step(k,3.5);b=mix(b,k>2.5?v3(.95,.68,.16):pal(h2(i+k*3.7)+.1),on);sp=.7;gloss=70.;}
else{b=v3(.82,.84,.9);sp=1.4;gloss=50.;}
v3 L=nm(v3(-.55,.8,-.7)),r=reflect(rd,n);b*=b;f1 sh=shade(p+n*.01,L,2.4,8.),ao=occ(p,n,.08),nl=dz(n,L),F=fr(n,rd,5.);
c=b*(nl*mix(.18,1.,sh)*v3(1.,.95,.86)*2.7+ao*mix(v3(.85,.55,.45),v3(.55,.75,1.),n.y*.5+.5)*.8);
c+=sp*(pow(dz(nm(L-rd),n),gloss)*sh*1.3+F*.5*ao+sm(.72,.78,r.y)*sm(.96,.9,r.y)*.16*ao);}
o=v4(c,1);}`,
// --- город радиаторов, луна — вентилятор
city: '\n#define CELL\n' + MARCH + `
v4 lot(v2 i){f1 a=h2(i),b=h2(i+21.);f1 l=.5+2.6*a*a+1.3*sm(9.,0.,abs(i.x))*b;return v4(l*(.22+.78*sm(0.,3.,abs(i.x+.5)-.5)),mix(.30,.40,b),b,a);}
v2 map(v3 p){v2 i=floor(p.xz);v3 q=v3(fract(p.xz)-.5,p.y).xzy;v4 c=lot(i);f1 f=p.y;if(c.z<.10)return v2(min(f,.55),0.);
f1 l=c.x;v3 b=v3(c.y,l,c.y);f1 core=box(q,v3(b.x-.10,l-.06,b.z-.10),.02);
f1 u=c.w>.5?q.x:q.z,v=c.w>.5?q.z:q.x;f1 n=c.z>.55?7.:9.,st=b.x*2./n,k=clamp(floor((u+b.x)/st),0.,n-1.),x=u+b.x-(k+.5)*st;
f1 top=l-.10*abs(sin(k*1.9+c.z*9.))*step(.4,c.w);f1 fin=max(max(abs(x)-st*.20,abs(v)-b.x),abs(q.y)-top);fin=max(fin,-.02);
f1 d=min(core,fin);if(c.w>.8)d=min(d,seg(q,v3(0,l,0),v3(0,l+.5,0),.012));
return d<f?v2(d,d==core?2.:1.):v2(f,0.);}
void main(){
f1 z=T*2.3;v3 ro=v3(.0+.9*sin(T*.35),2.9+1.3*cos(K*PI*1.4)-.3*K,z),at=ro+v3(.5*cos(T*.35),-.42+.10*sin(T*.5),1.6);v3 rd=ray(ro,at,.22*sin(T*.45),1.2);
v3 sky=mix(v3(.24,.035,.22),v3(.006,.006,.04),sm(-.08,.42,rd.y));
v3 M=nm(v3(.28,.34,1.));v2 m=v2(dot(rd,nm(cross(v3(0,1,0),M))),dot(rd,nm(cross(M,cross(v3(0,1,0),M)))));f1 mr=ln(m);
if(rd.z>0.){f1 an=atan(m.y,m.x);f1 bl=sm(-.35,.15,sin(an*7.-T*2.4*(1.-calm*.6)+mr*16.));f1 di=sm(.262,.258,mr);v3 mc=mix(v3(.03,.04,.12),v3(.50,.68,.95),bl)*di;mc=mix(mc,v3(1.,.72,.85),sm(.062,.058,mr));
mc+=v3(.5,.9,1.)*2.2*sm(.014,.0,abs(mr-.272));sky=mix(sky,mc,sm(.29,.28,mr));sky+=v3(.35,.55,.95)*.28*exp(-max(mr-.28,0.)*5.);}
v2 g=rd.xy/max(rd.z,.2)*70.;f1 sr=h2(floor(g));sky+=step(.992,sr)*sm(.1,.4,rd.y)*step(.3,mr)*sm(.45,.1,ln(fract(g)-.5))*(.5+.5*sin(T*4.+sr*700.));
v2 h=march(ro,rd,.0,26.,120,.95);v3 c=sky;
if(h.y>=0.){v3 p=ro+rd*h.x,n=nrm(p,.0025);v2 i=floor(p.xz);v4 L=lot(i);v3 q=p;q.xz=fract(p.xz)-.5;v3 b,em=v3(0);f1 me=.0;v3 hc=pal(L.z*2.3+.07);
if(h.y<.5){v2 f=q.xz;b=v3(.010,.03,.04);
for(int k=0;k<2;k++){f1 al=k==0?p.z:p.x,ac=k==0?fract(p.x+.5)-.5:fract(p.z+.5)-.5,ln=k==0?floor(p.x+.5):floor(p.z+.5);f1 w=sm(.012,.004,abs(abs(ac)-.035));f1 s=sign(ac);b=mix(b,v3(.5,.28,.10),w*.6);
f1 ph=fract((al*.35-T*s*1.3)+h1(ln+s*7.)*5.);em+=(s>0.?v3(1.,.35,.45):v3(.55,.85,1.))*w*(pow(ph,9.)*6.+.10);}
if(L.z<.10)em+=hc*sm(.20,.0,abs(ln(f)-.25))*.35*(1.+2.*kick);}
else{me=1.;b=mix(v3(.30,.34,.46),hc*.6,.35)*.5;
f1 fl=floor(p.y*9.),u=abs(n.x)>abs(n.z)?q.z:q.x;if(abs(n.y)<.5&&(h.y>1.5||(L.w>.5?abs(n.x):abs(n.z))>.9&&L.w>.25)){f1 on=step(.42,h2(v2(fl+i.x*7.,i.y*3.+floor(u*14.))));em+=mix(v3(1.,.78,.42),hc,step(.6,L.w))*on*sm(.5,.34,abs(fract(p.y*9.)-.5))*sm(.5,.3,abs(fract(u*14.)-.5))*(h.y>1.5?.9:.35+.5*fract(L.w*31.+fl*.61))*(1.+.8*kick*step(.7,fract(L.w*9.+fl*.37)));}
f1 tp=sm(.05,.0,abs(p.y-L.x+.03));em+=hc*tp*(.5+1.6*kick)*step(.35,fract(L.z*7.));
if(p.y>L.x+.44)em+=v3(1.,.15,.2)*4.*step(.5,fract(T*.5+L.w*5.));}
v3 K1=M,r=reflect(rd,n);f1 ao=occ(p,n,.12),nl=dz(n,K1);
c=b*(nl*v3(.55,.72,1.)*1.3+ao*mix(v3(.22,.03,.16),v3(.08,.10,.30),n.y*.5+.5));
v3 rs=mix(v3(.5,.15,.45),v3(.03,.03,.12),sm(-.1,.5,r.y))+v3(.6,.85,1.)*sm(.93,.97,dot(r,M))*1.4;c+=rs*(me*.24+.08)*ao;
c+=v3(1.,.30,.55)*.35*exp(-p.y*2.2)*ao;c+=em;
c=mix(c,mix(v3(.24,.035,.22),v3(.035,.02,.12),sm(0.,3.5,p.y)),1.-exp(-h.x*h.x*.0045));}
o=v4(c,1);}`,
// --- огонь паяльника
fire: MARCH + `
const v3 tip=v3(.0,-.02,0);const v3 ax=nm(v3(.62,.74,-.25));
v2 map(v3 p){
f1 u=dot(p-tip,ax),r=ln(p-tip-ax*u);
f1 d=max(r-mix(.035,.30,sm(0.,1.05,u)),max(-u,u-1.15))*.85;v2 m=v2(d-.01,1.);
f1 s=max(r-.38,max(1.1-u,u-3.4))-.02;s=max(s,-(abs(fract(u*3.2)-.5)*.3-.02+step(u,2.2)*9.));if(s<m.x)m=v2(s,2.);
f1 g=max(r-.52-.04*sin(u*18.),3.2-u)-.02;if(g<m.x)m=v2(g*.8,3.);
f1 pu=.05*kick;f1 b=ln((p-v3(-.02,-.30,0))*v3(1.,1.25,1.))-.36-pu;b=smin(b,ln(p-v3(0,-.08,0))-.11,.22);b=smin(b,p.y+.62,.20);b=max(b,ln(p.xz)-.78);if(b*.8<m.x)m=v2(b*.8,4.);
f1 f=p.y+.62;if(f<m.x)m=v2(f,5.);return m;}
f1 flame(v3 p){v3 q=(p-v3(0,-.25,0))*v3(.8,.72,.8);f1 y=q.y;f1 w=.42+.30*sm(0.,1.,y)-.13*y*.9;f1 r=ln(q.xz-v2(.10*sin(y*3.-T*4.),.08*cos(y*2.6-T*3.5))*y);
v3 s=v3(q.x*2.1,q.y*1.35-T*2.7*(1.-calm*.4),q.z*2.1);f1 n=fbm(s+v3(0,0,T*.3));f1 d=(1.-r/max(w,.05))+(n-.5)*2.1-.30*y;return clamp(d,0.,1.)*sm(-.35,.05,y)*sm(2.4,1.,y);}
void main(){
f1 a=-.35+.5*sin(T*.22)+.2*K;v3 ro=v3(sin(a)*4.6,.55+.35*sin(T*.3),-cos(a)*4.6+.7*K),rd=ray(ro,v3(.18,.42,0),.05*sin(T*.7),1.75);
v2 h=march(ro,rd,1.5,12.,90,.9);v3 fl=v3(0,.35,0);f1 fk=.85+.25*vn(v2(T*9.,1.))+.35*kick;
v3 c=v3(.012,.008,.022)+v3(.34,.075,.03)*(.7+.6*kick)*exp(-ln((uv-v2(.48,.5))*v2(res.x/res.y,1.))*2.8);
if(h.y>=0.){v3 p=ro+rd*h.x,n=nrm(p,.002),b=v3(.5),em=v3(0);f1 me=0.,gl=.3;f1 u=dot(p-tip,ax);
if(h.y<1.5){b=mix(v3(.75,.42,.22),v3(.85,.80,.78),sm(.55,.2,u));me=1.;gl=.8;em=v3(1.,.22,.04)*sm(.95,.0,u)*.9;}
else if(h.y<2.5){b=v3(.62,.62,.68);me=1.;gl=.7;f1 ht=sm(2.1,1.,u);b=mix(b,v3(.55,.30,.62),ht*.55);b=mix(b,v3(.75,.45,.18),sm(1.5,1.1,u)*.6);}
else if(h.y<3.5){b=v3(.03,.16,.70);gl=.35;}
else if(h.y<4.5){b=v3(.86,.87,.92);me=1.;gl=1.;em=v3(1.,.35,.08)*.25*sm(-.4,.0,p.y);}
else{v2 q=p.xz;f1 rr=ln(q);b=v3(.008,.07,.05);gl=.45;f1 pd=sm(1.02,1.0,rr);b=mix(b,v3(.9,.50,.22),pd);me=pd;
if(rr>1.06){v2 vq=fract(q*1.6+.5)-.5;f1 vr=ln(vq),vh=step(.35,h2(floor(q*1.6+.5)));f1 w=abs(fract(q.y*3.5)-.5);f1 tr=sm(.2,.16,w)*step(.4,h1(floor(q.y*3.5)+2.));b=mix(b,v3(.05,.30,.19),tr);b=mix(b,v3(.95,.55,.25),sm(.19,.18,vr)*vh);b*=1.-.9*sm(.09,.08,vr)*vh;me=sm(.19,.18,vr)*vh*.8;f1 ph=fract(abs(q.x)*.16-T*.6+h1(floor(q.y*3.5)));em=v3(1.,.6,.25)*tr*pow(ph,18.)*2.5;}}
b*=b;v3 L=fl-p;f1 l2=dot(L,L);L=nm(L);v3 r=reflect(rd,n),K2=nm(v3(-.7,.6,-.5));f1 ao=occ(p,n,.1);
c=b*(1.-me*.7)*(v3(1.,.42,.12)*fk*3.2*dz(n,L)/(.35+l2)+v3(.22,.34,.85)*(.35+1.5*dz(n,K2))*ao);
v3 en=v3(.05,.07,.18)*(.4+.6*r.y)+v3(.30,.45,1.)*.8*sm(.80,.93,dot(r,K2));
v3 tp=p-v3(0,.5,0);f1 tt=max(-dot(tp.xz,r.xz)/max(dot(r.xz,r.xz),1e-3),0.);v3 cp=tp+r*tt;en+=v3(1.,.45,.12)*fk*1.5*exp(-dot(cp.xz,cp.xz)*5.)*sm(1.7,.0,abs(cp.y))*step(0.,tt);
f1 F=.06+.94*fr(n,rd,5.);c+=en*mix(v3(F*gl),b*1.1,me)*ao+em;
c*=exp(-max(ln(p.xz)-2.5,0.)*.45);}
v2 oc=ro.xz,dd=rd.xz;f1 A=dot(dd,dd),H=dot(oc,dd),D=H*H-A*(dot(oc,oc)-1.4);
if(D>0.){D=sqrt(D);f1 t0=max((-H-D)/A,0.),t1=min((-H+D)/A,h.y<0.?99.:h.x);f1 st=(D*2./A)/30.,t=t0+st*h2(gl_FragCoord.xy);v3 acc=v3(0);f1 tr=1.;
for(int i=0;i<30;i++){if(t>t1||tr<.03)break;v3 p=ro+rd*t;if(p.y>-.6&&p.y<3.4){f1 d=flame(p);if(d>0.){f1 y=p.y+.25;v3 f=mix(v3(1.9,.30,.03),v3(2.4,1.35,.35),sm(.15,.6,d));f=mix(f,v3(2.4,2.1,1.5),sm(.6,.95,d));f=mix(f,v3(.25,.50,2.4),sm(.35,-.05,y)*.85);
f1 q=d*st*3.4;acc+=f*q*tr*fk;tr*=exp(-q*.9);}}t+=st;}
c=c*tr+acc;}
v2 s=(uv-.5)*v2(res.x/res.y,1.);
for(int i=0;i<34;i++){f1 f=f1(i),per=.9+h1(f)*1.1,t=T/per+h1(f+9.),id=floor(t);t=fract(t)*per;f1 q=h1(id*7.+f);v2 v=v2((q-.5)*1.7,.55+.9*h1(id+f*3.)),p0=v2(-.045,-.20)+v*t-v2(0,.95)*t*t,vv=v-v2(0,1.9)*t;
v2 d=s-p0;v2 e=nm(vv);f1 al=dot(d,e),ac=dot(d,v2(-e.y,e.x));f1 g=sm(.0035,.0,abs(ac))*sm(.0,.006,al+.035*ln(vv))*sm(.004,-.004,al);c+=mix(v3(1.,.35,.08),v3(1.,.85,.5),1.-t/per)*g*4.*(1.-t/per);}
o=v4(c,1);}`,
// --- финал
logo: MARCH + `
f1 word(v2 p){v2 u=v2(p.x/5.2+.5,.5-p.y/1.3);v2 q=clamp(u,.004,.996);return (.5-textureLod(logo,q,0.).r)*.5+ln((u-q)*v2(5.2,1.3));}
v3 pose(v3 p){f1 k=exp(-T*1.15);p.xz=rot(.42*sin(T*.55)+k*5.)*p.xz;p.yz=rot(.14*sin(T*.7))*p.yz;return p/(1.+.035*kick);}
v2 map(v3 p){v3 q=pose(p-v3(0,.38,0));f1 w=word(q.xy);v2 e=v2(w+.035,abs(q.z)-.22);f1 d=min(max(e.x,e.y),0.)+ln(max(e,0.))-.035;v2 m=v2(d*.72,q.z<-.235?1.:2.);
f1 a=atan(p.z,p.x)+T*.35,N=9.,i=floor(a/6.28318*N+.5),g=a-i*6.28318/N;v3 b=v3(ln(p.xz)*cos(g)-3.5,p.y+.28-.1*sin(i*2.1+T),ln(p.xz)*sin(g));b.xy=rot(T*1.7+i)*b.xy;b.yz=rot(T*1.1+i*3.)*b.yz;
f1 n=i==2.*floor(i*.5)?max(hexa(b.xz,.17),max(abs(b.y)-.07,.09-ln(b.xz))):min(max(hexa(b.xz,.14),abs(b.y-.16)-.06),cyl(b+v3(0,.06,0),.07+.01*abs(sin(b.y*70.)),.2,.01));if(n*.8<m.x)m=v2(n*.8,3.);return m;}
v3 sky(v3 d){v3 c=mix(v3(.11,.012,.10),v3(.006,.005,.035),sm(-.25,.6,d.y));
f1 n=fbm(d*3.2+v3(0,0,T*.05));c+=mix(v3(.9,.10,.35),v3(.06,.25,.9),n3(d*2.+5.))*pow(n,4.)*1.6;
return c;}
void main(){
v3 ro=v3(.35*sin(T*.3),.25,-5.9+1.6*exp(-T*.8)),rd=ray(ro,v3(0,.02,0),.04*sin(T*.5),min(2.45,2.*res.x/res.y));v2 h=march(ro,rd,1.3,9.5,80,.92);v3 c=sky(rd);
v2 s=(uv-.5)*v2(res.x/res.y,1.);
f1 an=atan(s.y-.08,s.x),rr=ln(s-v2(0,.08));c+=v3(1.,.30,.50)*.09*(.6+.8*kick)*sm(.1,.9,sin(an*10.+T*.3)*.5+.5)*exp(-rr*1.7);
for(int i=0;i<3;i++){f1 f=f1(i)+1.;v2 g=s*(16.+10.*f)+v2(T*.5*f,f*9.);f1 r=h2(floor(g));c+=step(.95,r)*sm(.16,.0,ln(fract(g)-.5))*(.4+.6*sin(T*2.+r*900.)*sin(T*2.+r*900.));}
f1 K1=1.;if(h.y<0.&&rd.y<0.){f1 t=(-.55-ro.y)/rd.y;v3 p=ro+rd*t;if(t<16.&&t>0.){v3 r=v3(rd.x,-rd.y,rd.z);v2 w=fract(p.xz*1.2)-.5;f1 l=sm(.03,.0,min(abs(w.x),abs(w.y)))*.10;v3 f=sky(r)*.45+v3(1.,.5,.8)*l;
v2 q=march(p,r,.02,8.,48,.95);K1=.5*exp(-t*.06);c=mix(c,f,exp(-t*.10));if(q.y>=0.){h=q;ro=p;rd=r;}}}
if(h.y>=0.){v3 p=ro+rd*h.x,n=nrm(p,.002),r=reflect(rd,n),q=pose(p-v3(0,.38,0)),b;
v3 L=nm(v3(-.5,.8,-.9));f1 F=fr(n,rd,5.);
f1 y=r.y;v3 e=y>0.?mix(v3(1.,.97,.95),v3(.04,.12,.75),pow(y,.45)):mix(v3(.10,.015,.06),v3(1.,.35,.16),pow(-y,.5));e+=sky(r)*.25;
if(h.y<1.5){f1 u=q.y*1.1+.05;b=mix(v3(1.,.08,.34),v3(1.,.55,.06),sm(-.42,.42,u));c=b*(.25+.65*dz(n,L))+e*b*.4;c+=v3(1)*sm(.10,.0,abs(q.x*.8+q.y*.35-mod(T*1.9,7.)+3.))*1.1;}
else if(h.y<2.5)c=e*v3(.52,.50,.78);else c=e*mix(v3(1.,.75,.35),v3(.8,.9,1.),step(0.,sin(atan(p.z,p.x)*9.)))*.9;
c+=v3(1.,.95,.9)*pow(dz(nm(L-rd),n),110.)*2.*(1.-F)+e*F*.4;c*=.45+.55*occ(p,n,.08);c*=K1;if(K1<1.)c+=sky(rd)*.15;}
o=v4(c,1);}`,
};
// склейки (cut — в demo-core.js), расслоение цветов
const POST = SHORT + `in v2 uv;out v4 o;uniform sampler2D s,b;uniform v2 res;uniform f1 mixy,cut,T,hit,calm,fade;
void main(){v2 p=uv,q=uv-.5,A=v2(res.x/res.y,1.);f1 m=mixy*mixy,dark=1.,w=0.;
  if(calm>.5||cut<.5)dark=1.-m;
  else if(cut<1.5){f1 n=mix(160.,9.,sqrt(m));v2 g=uv*A*n,S=v2(1.,1.732),a=(floor(g/S)+.5)*S,c=(floor(g/S-.5)+1.)*S;v2 k=dot(g-a,g-a)<dot(g-c,g-c)?a:c;if(m>.02){p=k/n/A;dark=1.-.5*m*sm(.3,.6,ln(g-k));}w=m*m*.6;}
  else if(cut<2.5){p=.5+q*(1.-.75*m);w=m*m*.8;}
  else if(cut<3.5){f1 y=floor(uv.y*26.);p.x+=(h2(v2(y,floor(T*14.)))-.5)*m*.9;p.y=fract(p.y+m*m*.5);}
  else{v2 a=abs(rot(mixy*1.6)*(q*A));dark=sm(.0,.006,(1.-sqrt(mixy))*1.15-max(dot(a,v2(.866,.5)),a.y));}
  f1 l=dot(q,q)*(.014+.02*hit*(1.-calm)+m*.05);v3 c=v3(texture(s,p-q*l).r,texture(s,p).g,texture(s,p+q*l).b);
  if(cut>1.5&&cut<2.5&&m>.01&&calm<.5)for(int i=1;i<7;i++)c=mix(c,texture(s,p-q*m*.05*f1(i)).rgb,1./f1(i+1));
  c+=texture(b,p).rgb*(.28+.14*hit*(1.-calm));c*=1.-.5*sm(.35,1.,ln(q*v2(1.4,1.)));
  o=v4(mix(tone(c),v3(1.,.95,.9),w)*dark*fade+(h2(gl_FragCoord.xy)-.5)/255.,1);}`;
// буква: место и размер, клетка шрифта, оттенок (−1 — белая), прозрачность
const TEXT = ['uniform vec4 q[200];uniform vec2 res;out vec2 t;out vec3 k;void main(){vec4 a=q[gl_InstanceID*2],b=q[gl_InstanceID*2+1];int i=gl_VertexID%3+gl_VertexID/3;vec2 c=vec2(i&1,i>>1);t=(b.xy+c)/vec2(16,8);k=vec3(c.y,b.zw);gl_Position=vec4((a.xy+(c-.5)*a.zw)/res*vec2(2,-2)+vec2(-1,1),0,1);}',
  'in vec2 t;in vec3 k;out vec4 o;uniform sampler2D s;void main(){vec2 m=texture(s,t).rg;vec3 c=k.y<0.?mix(vec3(1),vec3(1.,.82,.93),k.x):mix(.72+.28*cos(6.28*(k.y+vec3(0,.33,.67))),vec3(1),smoothstep(.62,.30,k.x));o=vec4(mix(vec3(.17,.13,.25),c,m.r),1)*m.g*k.z;}'];

// ---- синтезатор
// Один OfflineAudioContext тонет в тысячах узлов: считаем кусками по три такта и складываем вместе с хвостами эха
const CHUNK = 3 * BAR, TAIL = 2.5;
async function synth(rate, step) {
  const S = score(), out = new AudioBuffer({ numberOfChannels: 2, length: Math.ceil((TOTAL + TAIL) * rate), sampleRate: rate }), mix = [0, 1].map(c => out.getChannelData(c)), noise = (b, f) => { for (let c = 0; c < b.numberOfChannels; c++) { const d = b.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * f(1 - i / d.length); } return b; };
  const all = Math.ceil(TOTAL / CHUNK); let done = 0;
  await Promise.all(Array.from({ length: all }, async (_, i) => {
    const from = i * CHUNK, mine = x => x.t >= from - 1e-6 && x.t < from + CHUNK - 1e-6, part = await piece(rate, S.notes.filter(mine), S.drums.filter(mine), from, noise), at = Math.round(from * rate);
    mix.forEach((m, c) => part.getChannelData(c).forEach((v, k) => { m[at + k] += v; }));
    step('музыка', ++done / all);
  }));
  for (const m of mix) for (let k = 0; k < m.length; k++) m[k] = Math.tanh(m[k] * 1.15) * 0.9;
  return out;
}
function piece(rate, notes, drums, from, noise) {
  const X = new OfflineAudioContext(2, Math.ceil((CHUNK + TAIL) * rate), rate), N = (k, o) => new window[k + 'Node'](X, o), G = (gain = 0) => N('Gain', { gain });
  const hiss = noise(X.createBuffer(1, rate, rate), () => 1), pump = G(1), send = G(0.3), echo = N('Delay', { delayTime: BEAT * 0.75 }), back = G(0.34);
  pump.connect(X.destination); send.connect(N('Convolver', { buffer: noise(X.createBuffer(2, rate * 1.9, rate), x => x ** 3) })).connect(pump); echo.connect(back).connect(echo); back.connect(pump);
  const thin = X.createPeriodicWave(new Float32Array(24), Float32Array.from({ length: 24 }, (_, n) => (n ? Math.sin(n * Math.PI / 4) / n : 0)));
  const osc = (type, f, t, d, v, a, to, detune = 0) => {
    const o = N('Oscillator', { frequency: f, detune }), g = G(), p = g.gain;
    if (type) o.type = type; else o.setPeriodicWave(thin);
    p.setValueAtTime(0, t); p.linearRampToValueAtTime(v, t + a); p.setTargetAtTime(v * 0.6, t + a, d / 2); p.setTargetAtTime(0, t + d, 0.03);
    o.connect(g).connect(to); o.start(t); o.stop(t + d + 0.25);
    return o;
  };
  const low = (a, b, t, d, Q, to) => { const f = N('BiquadFilter', { frequency: a, Q }); f.frequency.setValueAtTime(a, t); f.frequency.exponentialRampToValueAtTime(b, t + d); f.connect(to); return f; };
  for (const { m, v, s, vol, dur: d, pan, t: at } of notes) {
    const f = hz(m), t = at - from, to = N('StereoPanner', { pan });
    to.connect(pump); if (v !== 'bass') to.connect(send);
    if (v === 'lead') {
      const soft = s === 2, o = osc(soft && 'triangle', f, t, d, vol * (soft ? 0.26 : 0.17), 0.01, to);
      to.connect(echo); osc('square', f, t, d, vol * 0.06, 0.01, to, 9);
      if (d > 0.4) osc('sine', 6, t + 0.2, d, 14, 0.3, o.detune);
    } else if (v === 'arp') osc('square', f, t, d * 0.7, vol * 0.065, 0.003, low(900 + 3600 * vol, 700, t, d, 2, to));
    else if (v === 'bass') { const F = low(s > 3 ? 1900 : 1200, 190, t, 0.2, 7, to); osc('sawtooth', f, t, d, vol * 0.24, 0.004, F); osc('square', f / 2, t, d, vol * 0.12, 0.004, F); }
    else if (v === 'pad') { const F = low(s ? 700 : 300, s ? 1500 : 1100, t, d, 0.8, to); for (const x of [-11, 9]) osc('sawtooth', f, t, d, vol * 0.055, 0.12, F, x); }
    else { osc('sine', f, t, d, vol * 0.07, 0.002, to); osc('sine', f * 3.01, t, 0.12, vol * 0.035, 0.002, to); }
  }
  for (const { t: at, k, vol } of drums) {
    const t = at - from, g = G(), [L, v, a, b] = { k: [0.26, 0.8, 170, 44], s: [0.17, 0.4, 260, 150], h: [0.035, 0.12], o: [0.16, 0.12] }[k];
    g.gain.setValueAtTime(v * vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + L); g.connect(X.destination);
    if (a) { const o = N('Oscillator', { type: k === 'k' ? 'sine' : 'triangle' }); o.frequency.setValueAtTime(a, t); o.frequency.exponentialRampToValueAtTime(b, t + 0.09); o.connect(g); o.start(t); o.stop(t + L); }
    if (k === 'k') { pump.gain.setValueAtTime(0.45, t); pump.gain.linearRampToValueAtTime(1, t + 0.2); continue; }
    const z = N('AudioBufferSource', { buffer: hiss }); z.connect(N('BiquadFilter', { type: 'highpass', frequency: a ? 1300 : 7500 })).connect(g); z.start(t, at % 0.7); z.stop(t + L);
    if (a) g.connect(send);
  }
  return X.startRendering();
}

// ---- плёнка: сцены, текст, склейки
async function film(cv, step, calm) {
  const G = openGL(cv);
  if (!G) return null;
  const { gl } = G, P = SCENES.map(s => G.prog(FULL, HEAD + SCENE[s.id])), post = G.prog(FULL, POST), type = G.prog(...TEXT), glow = bloom(G, { from: 1 }), fb = G.target(4, 4);
  await G.ready((n, all) => step('шейдеры', n / all));
  await document.fonts.load('800 90px Rubik', 'Ж').catch(() => {});
  // шум: зелёный канал — красный, сдвинутый на (37, 17), чтобы читать его как объёмный
  const R = Uint8Array.from({ length: 65536 }, () => Math.random() * 256), nb = new Uint8Array(262144);
  R.forEach((v, i) => { nb[i * 4] = v; nb[i * 4 + 1] = R[((i >> 8) + 17) % 256 * 256 + (i + 37) % 256]; });
  const nz = G.tex({ w: 256, h: 256, data: nb }, { wrap: true });
  const pen = (width, height, px) => { const x = h('canvas', { width, height }).getContext('2d', { willReadFrequently: true }); x.fillRect(0, 0, width, height); Object.assign(x, { font: `800 ${px}px Rubik, sans-serif`, textAlign: 'center', textBaseline: 'middle', lineJoin: 'round', lineWidth: 16, strokeStyle: '#0f0', fillStyle: '#ff0' }); return x; };
  // логотип: в каждой точке — расстояние до края букв
  const w = 512, l = 128, lx = pen(w, l, 88), D = new Float32Array(w * l), E = 20;
  lx.fillText('ЖелезоOS', w / 2, l / 2 + 4);
  const px = lx.getImageData(0, 0, w, l).data, on = D.map((_, i) => px[i * 4] > 127);
  D.forEach((_, i) => {
    const x = i % w, y = (i - x) / w; let best = E * E;
    for (let v = Math.max(0, y - E); v < Math.min(l, y + E); v++) for (let u = Math.max(0, x - E); u < Math.min(w, x + E); u++) if (on[v * w + u] !== on[i]) best = Math.min(best, (u - x) ** 2 + (v - y) ** 2);
    D[i] = 0.5 + (on[i] * 4 - 2) * Math.sqrt(best) * 5.2 / w;
  });
  const logo = G.tex({ w, h: l, data: D }, { float: true });
  // шрифт: красный — буква, зелёный — с обводкой
  const ax = pen(2048, 1024, 84), cell = {};
  [...new Set(SCROLL.text + [...TITLES, ...CREDITS].flat().join(''))].forEach((c, i) => { const u = i % 16, v = i >> 4, at = [c, u * 128 + 64, v * 128 + 66]; cell[c] = [u, v, ax.measureText(c).width / 128]; ax.strokeText(...at); ax.fillText(...at); });
  const font = G.tex(ax.canvas, { mip: true }), q = new Float32Array(800);
  const k = SCENES.map(() => 1), care = governor(v => { k[cur] = v; }, 0.3);
  let cur = -1, n = 0;
  const put = (c, x, y, size, hue, a = 1) => { if (n < 100) q.set([x, y, size, size, cell[c][0], cell[c][1], hue, a], n++ * 8); };
  const long = (s, size) => [...s].reduce((a, c) => a + cell[c][2] * size, 0);
  const line = (s, x, y, size, t, left, hue, mid) => {
    size *= Math.min(1, cv.width * 0.9 / long(s, size)); if (mid) x -= long(s, size) / 2;
    [...s].forEach((c, i) => { const p = clamp((t - i * 0.028) * 5, 0, 1) - 1, z = (1 + 2.7 * p ** 3 + 1.7 * p * p) * clamp(left * 5 - i * 0.05, 0, 1), d = cell[c][2] * size; if (z > 0) put(c, x + d / 2, y, size * (calm() ? 1 : z), hue < 0 ? hue : hue + i * 0.035, Math.min(1, z)); x += d; });
  };
  function draw(t, dt = 0, foot = 0) {
    const { s, T, k: K, cut, mix } = sceneAt(t), p = pulse(t), c = +calm(), H = cv.height, L = H * (1 - foot), W = cv.width, bar = t / BAR;
    if (s.i !== cur) { cur = s.i; care.reset(k[cur]); } else care(dt);
    gl.disable(gl.BLEND);
    fb.size(W * k[cur], H * k[cur]).bind();
    P[cur].full({ res: [fb.w, fb.h], T, K, B: p.beat, kick: p.kick * (c ? 0.35 : 1), calm: c, nz, logo });
    const b = glow(fb);
    G.screen();
    post.full({ s: fb, b, res: [W, H], mixy: mix, cut, T: t, hit: p.kick, calm: c, fade: clamp((TOTAL - t) / 1.6, 0, 1) });
    n = 0;
    for (const [at, len, a, z, last] of [...TITLES, ...CREDITS.map(([b, x, y]) => [b, 1.35, x, y, 1])]) {
      const e = (bar - at) * BAR, left = (at + len - bar) * BAR, mid = last || at < 6;
      if (e < 0 || left < 0) continue;
      const y = last ? 0.8 : mid ? 0.46 : 0.16, x = W * (mid ? 0.5 : 0.05), big = last ? 0.075 : mid ? 0.17 : 0.13;
      line(a, x, L * y, H * big * 1.5, e, left, at * 0.37 % 1, mid); line(z, x, L * (y + big * 0.78), H * 0.085, e - 0.25, left, -1, mid);
    }
    const run = (bar - SCROLL.from) / (SCROLL.to - SCROLL.from);
    if (run > 0 && run < 1) {
      const size = Math.min(H, W * 0.75) * 0.115; let x = W - run * (long(SCROLL.text, size) + W);
      for (const ch of SCROLL.text) { const d = cell[ch][2] * size; if (x > -size && x < W + size) put(ch, x + d / 2, L * (0.9 + (1 - c) * (0.032 * Math.sin(x / W * 9 + t * 3.2) - 0.02 * p.kick)), size, x / W * 0.8 + t * 0.12); x += d; }
    }
    if (n) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); type.full({ s: font, res: [W, H], q }, n); }
  }
  // прогон: узнаём, в каком размере эта видеокарта потянет каждую сцену
  const { width, height } = cv, time = s => { const a = performance.now(); draw(s.from + 3); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); return performance.now() - a; };
  for (const s of SCENES) {
    cv.width = 480; cv.height = 270;
    time(s); k[s.i] = clamp(Math.sqrt(11 * 480 * 270 / Math.min(time(s), time(s)) / width / height), 0.35, 1);
    step('сцены', (s.i + 1) / SCENES.length);
    await new Promise(r => setTimeout(r));
  }
  cv.width = width; cv.height = height; cur = -1;
  return { draw, k, free: G.free, dead: () => G.dead };
}

// ---- окно
const weight = () => { const a = FILES.map(f => performance.getEntriesByType('resource').find(r => r.name.split('?')[0].endsWith('/wow/' + f))?.decodedBodySize); return a.every(Boolean) ? a.reduce((x, y) => x + y) : SIZE; };
const clock = s => `${s / 60 | 0}:${String(s % 60 | 0).padStart(2, '0')}`, full = el => document.fullscreenElement === el || el.classList.contains('full');
registerApp({
  id: 'demo', title: 'demoscene.exe', icon: '🎬', w: 800, h: 580, color: 'grape', noExplore: true,
  render(body) {
    let F = null, song = null, src = null, pos = 0, t0 = 0, on = false, dead = false, soft = reducedMotion(), stop = () => {}, hide = 0, was = -1;
    const btn = (text, run, more) => h('button', { class: 'btn sm', type: 'button', onclick: run, ...more }, text);
    const cv = h('canvas'), bar = h('i'), what = h('span'), load = h('div', { class: 'dm-load', hidden: true }, h('b', {}, 'Распаковка…'), h('div', {}, bar), what);
    const gate = h('div', { class: 'dm-gate' }, h('h3', {}, 'demoscene', h('span', {}, '.exe')), h('p', {}, '90 секунд, 8 сцен, 0 картинок. Всё, что увидишь и услышишь, посчитано прямо сейчас.'),
      h('p', { class: 'dm-warn' }, '⚠️ Внутри мелькание и вспышки в такт музыке. Если от такого бывает плохо, включи мягкий режим или пройди мимо.'),
      h('label', {}, h('input', { type: 'checkbox', checked: soft, onchange: e => { soft = e.target.checked; } }), 'Мягкий режим: без вспышек и рывков'), h('button', { class: 'btn', type: 'button', onclick: start }, '▶ Запустить'));
    const play = btn('▶', toggle, { disabled: true }), time = h('span', { class: 'mono' }), seek = h('input', { type: 'range', max: TOTAL, step: 0.1, value: 0, disabled: true, 'aria-label': 'Перемотка', oninput: () => jump(+seek.value) });
    const root = h('div', { class: 'dm', tabindex: 0 }, h('div', { class: 'dm-view' }, cv, gate, load), h('div', { class: 'dm-bar' }, play,
      h('div', { class: 'dm-seek' }, seek, SCENES.slice(1).map(s => h('i', { style: { left: s.from / TOTAL * 100 + '%' } }))), time,
      h('span', { class: 'dm-kb', title: `${FILES.join(' + ')}: исходники с комментариями, без сжатия. Предел — ${LIMIT / 1024} КБ` }, `размер: ${(weight() / 1024).toFixed(1).replace('.', ',')} КБ`),
      btn('⛶', wide, { title: 'Во весь экран (F)', 'aria-label': 'Во весь экран' })));
    body.append(root);

    const tick = () => (song ? audio().ctx.currentTime - (audio().ctx.outputLatency || 0) : performance.now() / 1000), now = () => (on ? clamp(pos + tick() - t0, 0, TOTAL) : pos);
    const label = () => { const t = seek.value = now(); time.textContent = `${clock(t)} / ${clock(TOTAL)}`; play.textContent = on ? '⏸' : t < TOTAL ? '▶' : '↻'; play.setAttribute('aria-label', on ? 'Пауза' : 'Играть'); root.classList.toggle('on', on); };
    const shape = () => { const r = cv.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 1920 / r.width), x = Math.max(2, Math.round(r.width * d)), y = Math.max(2, Math.round(r.height * d)); if (x === cv.width && y === cv.height) return false; cv.width = x; cv.height = y; return true; };
    function go(yes, to = now()) {
      if (src) { src.stop(); src.disconnect(); src = null; }
      pos = to; on = yes;
      if (on) { one.play(); if (pos >= TOTAL) pos = 0; t0 = tick(); if (song) { const { ctx, master } = audio(); src = new AudioBufferSourceNode(ctx, { buffer: song }); src.connect(master); src.start(0, pos); } }
      label();
    }
    function toggle() { if (F) go(!on); }
    function jump(t) { go(on, clamp(t, 0, TOTAL)); }
    async function start() {
      const c = initAudio(), step = (s, k) => { what.textContent = s; bar.style.width = k * 100 + '%'; };
      one.play(); gate.hidden = true; load.hidden = false; shape();
      try { F = await film(cv, step, () => soft); if (c && F && !dead) song = await synth(c.sampleRate, step).catch(e => console.warn('demo: без музыки', e)); } catch (e) { console.warn('demo:', e); }
      if (dead) return F?.free();
      load.hidden = true;
      if (!F) { gate.hidden = false; gate.replaceChildren(h('h3', {}, 'Не завелось'), h('p', {}, 'Демке нужен WebGL2, а видеокарта отказалась. Попробуй другой браузер или поругай драйвер.')); return; }
      play.disabled = seek.disabled = false; root.focus({ preventScroll: true }); go(true);
      stop = loop(dt => {
        if (F.dead()) { go(false); return false; }
        const t = now();
        if (shape() || t !== was) { F.draw(Math.min(t, TOTAL - 0.01), on ? dt : 0, full(root) && play.parentNode.offsetHeight / root.offsetHeight); was = t; if (on) { if (t >= TOTAL) go(false, TOTAL); label(); } }
      }, { whenVisible: cv, onError: () => go(false) });
    }
    function wide() {
      if (!full(root)) { const fake = () => { document.body.append(root); root.classList.add('full'); }; if (root.requestFullscreen) root.requestFullscreen().catch(fake); else fake(); }
      else if (document.fullscreenElement) document.exitFullscreen(); else { root.classList.remove('full'); body.append(root); }
      root.focus({ preventScroll: true });
    }
    root.addEventListener('keydown', e => {
      const run = { Space: !e.target.matches('button') && toggle, ArrowLeft: () => jump(now() - 5), ArrowRight: () => jump(now() + 5), KeyF: wide, Escape: () => (full(root) ? wide() : go(false)) }[e.code];
      if (run && F) { e.preventDefault(); e.stopPropagation(); run(); }
    });
    cv.addEventListener('click', toggle);
    root.addEventListener('pointermove', () => { root.classList.add('see'); clearTimeout(hide); hide = setTimeout(() => root.classList.remove('see'), 1800); });
    // спрятали вкладку, свернули окно или заиграл кто-то другой — пауза
    const watch = setInterval(() => { if (on && (document.hidden || !cv.getClientRects().length)) go(false); }, 300), one = solo('demo', () => on && go(false));
    // открылось окно или вопрос, а за картинкой во весь экран его не видно: уступаем
    const offOpen = bus.on('wm:open', () => full(root) && wide());
    label();
    root.demo = { jump, state: () => ({ on, t: now(), ready: !!F && load.hidden, song: song?.duration, k: F?.k }) };
    return () => { dead = true; stop(); if (on) go(false); clearInterval(watch); clearTimeout(hide); offOpen(); one.off(); F?.free(); root.remove(); };
  },
});
addIcon({ app: 'demo', label: 'demo­scene.exe', icon: '🎬', c: 'grape', after: 'fur' });
