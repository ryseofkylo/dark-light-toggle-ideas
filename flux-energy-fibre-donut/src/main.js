const NAMES=['Heating','EV charging','Kitchen','Lighting','Other'];
const DAY=[38,24,16,9,13],EVE=[30,34,19,11,6];const KWH=31.6,KWH2=36.2;
const COL=[[1.0,.86,.70],[.62,.82,1.0],[.92,.95,1.0],[1.0,.74,.52],[.45,.60,1.0]];
const CX=540,CY=540,RAD=420,VR=.2;
const A0=100*Math.PI/180;
/* ---------- shaders ---------- */
const COMMON=`uniform float B[6];uniform float HV[5];uniform vec3 CL[5];uniform vec2 C;uniform vec2 R;uniform float RAD,VR,G,T,LS,PS;uniform vec2 LP[5];`;
const VS_STR=`precision highp float;attribute vec4 aS;attribute float aU;${COMMON}
varying vec3 vC;varying float vA;
void main(){
  int s=int(aS.x+.5);float a0=B[0],a1=B[1],hv=HV[0];vec3 cl=CL[0];
  if(s==1){a0=B[1];a1=B[2];hv=HV[1];cl=CL[1];}else if(s==2){a0=B[2];a1=B[3];hv=HV[2];cl=CL[2];}else if(s==3){a0=B[3];a1=B[4];hv=HV[3];cl=CL[3];}else if(s==4){a0=B[4];a1=B[5];hv=HV[4];cl=CL[4];}
  float span=a1-a0;float mrg=min(.008,span*.3);float f=a0+mrg+aS.y*max(span-2.*mrg,0.);
  float len=(.38+.62*aS.z*aS.z)*(.88+.1*hv)*G;
  float vr=VR*G;float r=vr+aU*len*(.93-vr);
  float curl=(.65*sin(f*18.85+float(s)*1.3)+.5*(aS.w-.5))*.34*aU*aU;
  float sway=.028*sin(T*2.+aS.w*6.283)*aU*aU+.012*sin(T*3.+aS.z*9.)*aU;
  float ang=${A0.toFixed(6)}-f*6.2831853+curl+sway;
  vec2 p=C+vec2(cos(ang),-sin(ang))*r*RAD;
  gl_Position=vec4(p.x/R.x*2.-1.,1.-p.y/R.y*2.,0.,1.);
  float a=(.06+.55*pow(aU,1.6))*smoothstep(0.,.08,aU);
  float pu=fract(aS.z*7.31+T/6.2831853*3.);a+=.55*exp(-pow((aU-pu)*10.,2.))*aU;   // light pulses running out
  a*=.55+.45*hv;
  if(aU<.01)a=(.5+.5*sin(T*4.+aS.z*40.))*.9*(.6+.3*hv);
  for(int j=0;j<5;j++){vec2 dl=p-LP[j];a*=1.-.9*LS*exp(-(dl.x*dl.x/(104.*104.*PS*PS)+dl.y*dl.y/(62.*62.*PS*PS))*1.5);}
  a*=smoothstep(0.,.004,span);
  vC=mix(vec3(.5,.66,1.),cl,.6);vA=a*G;
  gl_PointSize=(1.6+4.*aS.z*aS.z)*PS*(1.+.3*hv)*(aU>.99?1.:.6);
}`;
const FS_LINE=`precision highp float;varying vec3 vC;varying float vA;void main(){gl_FragColor=vec4(vC*vA*.62,1.);}`;
const FS_PT=`precision highp float;varying vec3 vC;varying float vA;void main(){vec2 d=gl_PointCoord-.5;float q=dot(d,d)*4.;float c=exp(-q*5.)+exp(-q*28.)*.8;gl_FragColor=vec4(mix(vC,vec3(1.),.5)*c*vA*1.25,1.);}`;
const VS_BG=`attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}`;
const FS_BG=`precision highp float;${COMMON}
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
void main(){
  vec2 px=vec2(gl_FragCoord.x,R.y-gl_FragCoord.y);vec2 d=(px-C)/RAD;float rd=length(d);
  vec3 col=vec3(.003,.006,.016)+vec3(.10,.16,.34)*exp(-max(rd-1.,0.)*12.)*.16*step(1.,rd);
  if(rd<1.03){
    float inside=1.-smoothstep(.994,1.004,rd);
    float a=atan(-d.y,d.x);float f=fract((${A0.toFixed(6)}-a)/6.2831853);
    vec3 body=mix(vec3(.025,.05,.12),vec3(.006,.012,.035),smoothstep(-.7,.9,d.y+d.x*.25));
    // soft volumetric haze per slice (air the fibres sit in)
    vec3 hz=vec3(0.);float vr=VR*G;
    for(int i=0;i<5;i++){float a0=B[i],b0=B[i+1];float m=smoothstep(a0,a0+.02,f)*(1.-smoothstep(b0-.02,b0,f))*smoothstep(0.,.01,b0-a0);
      float n=vn(vec2(f*60.+float(i)*3.,rd*2.-T*.3));
      hz+=CL[i]*m*(.5+.6*HV[i])*(.6+.5*n);}
    float env=smoothstep(vr,vr+.05,rd)*(1.-smoothstep(.55,.95,rd))*G;
    body+=hz*env*.10+vec3(.35,.5,1.)*exp(-max(rd-vr,0.)*9.)*.12*G*step(vr,rd);
    // void
    float inner=smoothstep(vr+.004,vr-.01,rd);
    body=mix(body,vec3(.008,.016,.04)+vec3(.1,.16,.36)*exp(-(vr-rd)*30.)*.25,inner*G);
    float clr=1.;for(int j=0;j<5;j++){vec2 dl=px-LP[j];clr*=1.-.6*LS*exp(-(dl.x*dl.x/(96.*96.*PS*PS)+dl.y*dl.y/(56.*56.*PS*PS))*1.6);}
    col=mix(col,body*clr,inside);
    vec2 nd=d/max(rd,.0001);
    float top=smoothstep(.1,1.,dot(nd,vec2(0.,-1.)));
    float side=smoothstep(.2,1.,dot(nd,normalize(vec2(-.7,.7))));
    col+=vec3(.5,.62,1.)*pow(smoothstep(.86,1.,rd),4.)*inside*(.1+.25*side+.25*top);
    col+=vec3(.82,.9,1.)*exp(-pow((rd-.991)*160.,2.))*(.12+.45*top+.3*side);
    float refl=smoothstep(.7,.92,rd)*(1.-smoothstep(.92,.985,rd))*smoothstep(.55,1.,dot(nd,normalize(vec2(-.3,-.95))));
    col+=vec3(.6,.72,1.)*refl*.14*inside;
  }
  gl_FragColor=vec4(col,1.);
}`;
let gl,PB,PL,PP,QS=1,bufBG,bufL,bufP,nL=0,nP=0,UB={},ULn={},UPn={};
function sh(t,s){const o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))console.log(gl.getShaderInfoLog(o));return o}
function prog(vs,fs){const p=gl.createProgram();gl.attachShader(p,sh(gl.VERTEX_SHADER,vs));gl.attachShader(p,sh(gl.FRAGMENT_SHADER,fs));gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))console.log(gl.getProgramInfoLog(p));return p}
const UN=['B','HV','CL','C','R','RAD','VR','G','T','LS','PS','LP'];
function locs(p){const o={};UN.forEach(n=>o[n]=gl.getUniformLocation(p,n));return o}
function rnd(s){let x=Math.sin(s*127.1+311.7)*43758.5453;return x-Math.floor(x)}
function initGL(){const cv=document.getElementById('gl');gl=cv.getContext('webgl',{preserveDrawingBuffer:true,antialias:true,alpha:false});
  PB=prog(VS_BG,FS_BG);PL=prog(VS_STR,FS_LINE);PP=prog(VS_STR,FS_PT);UB=locs(PB);ULn=locs(PL);UPn=locs(PP);
  bufBG=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,bufBG);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
  // strands: counts by average share
  const avg=DAY.map((x,i)=>(x+EVE[i])/2),sum=avg.reduce((a,b)=>a+b,0),N=3600,SEGS=14;
  const L=[],P=[];let id=0;
  avg.forEach((v,s)=>{const n=Math.round(N*v/sum);for(let k=0;k<n;k++){id++;const th=rnd(id*1.3),r1=rnd(id*2.7),r2=rnd(id*5.1);
    for(let j=0;j<SEGS;j++){const u0=j/SEGS,u1=(j+1)/SEGS;L.push(s,th,r1,r2,u0,s,th,r1,r2,u1)}
    P.push(s,th,r1,r2,1);if(r2<.55)P.push(s,th,r1,r2,0)}});
  bufL=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,bufL);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(L),gl.STATIC_DRAW);nL=L.length/5;
  bufP=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,bufP);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(P),gl.STATIC_DRAW);nP=P.length/5;
  setQ(1)}
function setQ(q){QS=q;const cv=document.getElementById('gl');cv.width=Math.round(1080*q);cv.height=Math.round(1080*q);if(gl)gl.viewport(0,0,cv.width,cv.height)}
function setU(L_,st){gl.uniform1fv(L_.B,st.B);gl.uniform1fv(L_.HV,st.H);gl.uniform3fv(L_.CL,st.CL);gl.uniform2f(L_.C,CX*QS,CY*QS);gl.uniform2f(L_.R,1080*QS,1080*QS);gl.uniform1f(L_.RAD,RAD*QS);
  gl.uniform1f(L_.VR,VR);gl.uniform1f(L_.G,st.G);gl.uniform1f(L_.T,st.T);gl.uniform1f(L_.LS,st.LS);gl.uniform1f(L_.PS,QS);gl.uniform2fv(L_.LP,st.LP)}
function bindStr(p){const a=gl.getAttribLocation(p,'aS'),b=gl.getAttribLocation(p,'aU');gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,4,gl.FLOAT,false,20,0);gl.enableVertexAttribArray(b);gl.vertexAttribPointer(b,1,gl.FLOAT,false,20,16);return[a,b]}
function drawGL(st){gl.disable(gl.BLEND);gl.useProgram(PB);gl.bindBuffer(gl.ARRAY_BUFFER,bufBG);const ab=gl.getAttribLocation(PB,'a');gl.enableVertexAttribArray(ab);gl.vertexAttribPointer(ab,2,gl.FLOAT,false,0,0);setU(UB,st);gl.drawArrays(gl.TRIANGLES,0,3);gl.disableVertexAttribArray(ab);
  gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);
  gl.useProgram(PL);gl.bindBuffer(gl.ARRAY_BUFFER,bufL);let at=bindStr(PL);setU(ULn,st);gl.drawArrays(gl.LINES,0,nL);at.forEach(x=>gl.disableVertexAttribArray(x));
  gl.useProgram(PP);gl.bindBuffer(gl.ARRAY_BUFFER,bufP);at=bindStr(PP);setU(UPn,st);gl.drawArrays(gl.POINTS,0,nP);at.forEach(x=>gl.disableVertexAttribArray(x))}

const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),lerp=(a,b,k)=>a+(b-a)*k,eio=x=>{x=clamp(x,0,1);return x<.5?4*x*x*x:1-Math.pow(-2*x+2,3)/2},ss=(a,b,x)=>{x=clamp((x-a)/(b-a),0,1);return x*x*(3-2*x)};
const LOOP=14;
const polar=(f,r)=>{const a=A0-f*Math.PI*2;return[CX+Math.cos(a)*r*RAD,CY-Math.sin(a)*r*RAD]};
function data(t){const k=eio((t-7.4)/1.3)-eio((t-11.4)/1.2);return{v:DAY.map((x,i)=>lerp(x,EVE[i],k)),kwh:lerp(KWH,KWH2,k)}}
function bounds(v){const s=v.reduce((a,b)=>a+b,0);let acc=0;const B=[0];v.forEach(x=>{acc+=x/s;B.push(acc)});return B}
let K=[];
function buildPath(){const B=bounds(DAY);const P=i=>polar((B[i]+B[i+1])/2,.44);
  K=[[0,900,960],[1.8,900,960]];let t=2.4;for(let i=0;i<5;i++){const p=P(i);K.push([t,p[0],p[1]]);K.push([t+.75,p[0]+8,p[1]+6]);t+=1.0}
  const BE=bounds(EVE);const pe=polar((BE[1]+BE[2])/2,.42);K.push([8.9,pe[0],pe[1]]);K.push([10.4,pe[0]+10,pe[1]+4]);K.push([11.3,900,960]);K.push([14,900,960])}
function curAt(t){t=clamp(t,0,LOOP);let i=0;while(i<K.length-2&&K[i+1][0]<=t)i++;const a=K[i],b=K[i+1],k=eio((t-a[0])/(b[0]-a[0]||1));return[lerp(a[1],b[1],k),lerp(a[2],b[2],k)]}
function sliceAt(x,y,B){const dx=(x-CX)/RAD,dy=(y-CY)/RAD;const r=Math.hypot(dx,dy);if(r>.92||r<VR)return -1;let a=Math.atan2(-dy,dx);let f=((A0-a)/(Math.PI*2))%1;if(f<0)f+=1;for(let i=0;i<5;i++)if(f>=B[i]&&f<B[i+1])return i;return -1}
let R;
function bind(){const st=document.getElementById('st');const r={cur:st.querySelector('[data-p="cur"]'),mid:st.querySelector('[data-p="mid"]'),mv:st.querySelector('[data-p="mv"]'),labs:[]};
  NAMES.forEach(n=>{const e=document.createElement('div');e.className='lab';e.innerHTML=`<div class="v"><span>0</span><small>%</small></div><div class="n">${n}</div><div class="k">0.0 kWh</div>`;st.insertBefore(e,r.mid);r.labs.push(e)});return r}
const CLf=new Float32Array(COL.flat());
function render(t){t=((t%LOOP)+LOOP)%LOOP;const r=R;const[cx,cy]=curAt(t);
  const G=eio((t-.2)/1.8)*(1-eio((t-12.5)/1.4));
  const D=data(t),B=bounds(D.v);
  const hv=[0,0,0,0,0];for(let j=0;j<6;j++){const p=curAt(t-j*.03);const i=sliceAt(p[0],p[1],B);if(i>=0)hv[i]+=1/6}
  const anyH=hv.reduce((a,b)=>a+b,0);const H=hv.map(v=>v-.3*anyH*(1-v));
  const tot=D.v.reduce((a,b)=>a+b,0);const show=ss(1.0,1.9,t)*(1-ss(12.3,13.0,t));const LPv=[];
  r.labs.forEach((e,i)=>{const mid=(B[i]+B[i+1])/2;const span=B[i+1]-B[i];const rr=span<.12?.64:.6;const[x,y]=polar(mid,rr);LPv.push(x*QS,y*QS);
    const pct=D.v[i]/tot*100;const on=clamp(hv[i],0,1);
    e.querySelector('span').textContent=Math.round(pct*ss(.6,1.9,t));e.querySelector('.k').textContent=`${(D.kwh*pct/100).toFixed(1)} kWh`;
    e.style.opacity=(show*(1-.35*anyH*(1-on))).toFixed(3);e.style.transform=`translate(${x}px,${y-46}px) scale(${(.92+.08*show)*(1+.1*on)})`});
  drawGL({B:new Float32Array(B),H:new Float32Array(H),CL:CLf,G,T:t/LOOP*Math.PI*2,LS:show,LP:new Float32Array(LPv)});
  r.mv.textContent=(D.kwh*ss(.6,1.9,t)).toFixed(1);r.mid.style.opacity=show;r.mid.style.transform=`scale(${.9+.1*show})`;
  r.cur.style.opacity=ss(1.8,2.0,t)*(1-ss(11.1,11.3,t));r.cur.style.transform=`translate(${cx-5}px,${cy-5}px)`;
}
const REC0=/[?&](rec|render)/.test(location.search);
function fit(){const st=document.getElementById('st'),s=Math.min(innerWidth/1080,innerHeight/1080);if(!REC0&&gl)setQ(Math.min(2,Math.max(1,(devicePixelRatio||1)*s)));st.style.transform=`translate(${(innerWidth-1080*s)/2}px,${(innerHeight-1080*s)/2}px) scale(${s})`}
initGL();if(REC0)setQ(parseFloat(new URLSearchParams(location.search).get('q')||'1'));buildPath();addEventListener('resize',fit);fit();
Promise.race([Promise.all([document.fonts.load('300 16px Geist'),document.fonts.load('400 16px Geist'),document.fonts.load('500 16px Geist')]),new Promise(d=>setTimeout(d,3000))]).then(()=>{
  R=bind();render(0);document.getElementById('st').style.visibility='visible';window.__render=render;window.__LOOP=LOOP;window.__ready=true;window.ready=true;if(REC0)return;
  let t0=performance.now();const tick=()=>{render((performance.now()-t0)/1000);requestAnimationFrame(tick)};tick()});
