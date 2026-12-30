// Las tres pasadas de WebGL: fondo y esfera, fibras, puntas y chispas.
import { COLORES } from './datos.js';
import { A0, CX, CY, RAD } from './geometria.js';

// Cada porción tiene una reserva de fibras y muestra las que le tocan por su tamaño.
// Así la densidad es pareja: una porción chica no se quema y una grande no queda rala.
const TOTAL = 3600, RESERVA = 2600, TRAMOS = 14, CAMPOS = 6;

const COMUN = `uniform float B[6];uniform float HV[5];uniform vec3 CL[5];uniform vec2 C;uniform vec2 R;uniform float RAD,VR,G,T,LS,PS;uniform vec2 LP[5];uniform float LV[5];uniform vec3 LC;uniform vec2 LD;uniform float TL;uniform float EN[5];`;
const VS_FIBRA = `precision highp float;attribute vec4 aS;attribute vec2 aU;${COMUN}
uniform vec3 M;uniform vec2 MV;uniform vec3 W;uniform float DN,LG;
varying vec3 vC;varying float vA;
void main(){
  float u=aU.x;
  int s=int(aS.x+.5);float a0=B[0],a1=B[1],hv=HV[0],en=EN[0];vec3 cl=CL[0];
  if(s==1){a0=B[1];a1=B[2];hv=HV[1];en=EN[1];cl=CL[1];}else if(s==2){a0=B[2];a1=B[3];hv=HV[2];en=EN[2];cl=CL[2];}else if(s==3){a0=B[3];a1=B[4];hv=HV[3];en=EN[3];cl=CL[3];}else if(s==4){a0=B[4];a1=B[5];hv=HV[4];en=EN[4];cl=CL[4];}
  float span=a1-a0;float cupo=span*DN;
  if(aU.y>cupo){gl_Position=vec4(2.,2.,0.,1.);gl_PointSize=0.;vC=vec3(0.);vA=0.;return;}
  float mrg=min(.008,span*.3);float f=a0+mrg+aS.y*max(span-2.*mrg,0.);
  float len=(.38+.62*aS.z*aS.z)*(.88+.1*hv)*G*TL*en;
  float vr=VR*G;float r=vr+u*len*(.93-vr);
  float curl=(.65*sin(f*18.85+float(s)*1.3)+.5*(aS.w-.5))*.34*u*u;
  float sway=.028*sin(T*2.+aS.w*6.283)*u*u+.012*sin(T*3.+aS.z*9.)*u;
  float ang=${A0.toFixed(6)}-f*6.2831853+curl+sway;
  vec2 p=C+vec2(cos(ang),-sin(ang))*r*RAD;
  // la mano: las fibras se abren a su paso y acompañan el movimiento; la raíz queda quieta
  vec2 dm=(p-M.xy)/PS;float cerca=exp(-dot(dm,dm)/(2.*78.*78.))*M.z*smoothstep(0.,.35,u);
  float dw=length((p-W.xy)/PS)-W.z*760.;float onda=exp(-dw*dw/(2.*42.*42.))*exp(-W.z*2.6)*step(0.,W.z)*u;
  p+=(dm*.75*cerca+MV*cerca)*PS;
  gl_Position=vec4(p.x/R.x*2.-1.,1.-p.y/R.y*2.,0.,1.);
  float a=(.06+.55*pow(u,1.6))*smoothstep(0.,.08,u);
  float pu=fract(aS.z*7.31+T/6.2831853*3.);a+=.55*exp(-pow((u-pu)*10.,2.))*u;
  a*=.55+.45*hv;
  a+=.42*cerca*u+.7*onda;
  if(u<.01)a=(.5+.5*sin(T*4.+aS.z*40.))*.9*(.6+.3*hv);
  for(int j=0;j<5;j++){vec2 dl=p-LP[j];a*=1.-.9*LS*LV[j]*exp(-(dl.x*dl.x/(104.*104.*PS*PS)+dl.y*dl.y/(62.*62.*PS*PS))*1.5);}
  a*=smoothstep(0.,.004,span)*smoothstep(0.,.02,cupo-aU.y)*max(1.,cupo);
  vC=mix(vec3(.5,.66,1.),cl,.6);vA=a*G*LG;
  gl_PointSize=(1.6+4.*aS.z*aS.z)*PS*(1.+.3*hv+.5*cerca)*(u>.99?1.:.6);
}`;
const FS_LINEA = `precision highp float;varying vec3 vC;varying float vA;void main(){gl_FragColor=vec4(vC*vA*.62,1.);}`;
const FS_PUNTO = `precision highp float;varying vec3 vC;varying float vA;void main(){vec2 d=gl_PointCoord-.5;float q=dot(d,d)*4.;float c=exp(-q*5.)+exp(-q*28.)*.8;gl_FragColor=vec4(mix(vC,vec3(1.),.5)*c*vA*1.25,1.);}`;
const VS_FONDO = `attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}`;
const FS_FONDO = `precision highp float;${COMUN}
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
void main(){
  vec2 px=vec2(gl_FragCoord.x,R.y-gl_FragCoord.y);vec2 d=(px-C)/RAD;float rd=length(d);vec2 nd=d/max(rd,.0001);
  // la luz llega desde la hora elegida en el anillo
  float frente=dot(nd,LD);
  vec3 col=vec3(.003,.006,.016)+LC*(.4+1.2*smoothstep(-.2,1.,frente))*exp(-max(rd-1.,0.)*12.)*.05*step(1.,rd);
  if(rd<1.03){
    float inside=1.-smoothstep(.994,1.004,rd);
    float a=atan(-d.y,d.x);float f=fract((${A0.toFixed(6)}-a)/6.2831853);
    vec3 body=mix(vec3(.025,.05,.12),vec3(.006,.012,.035),smoothstep(-.7,.9,-dot(d,LD)));
    body+=LC*vec3(.035,.032,.05)*smoothstep(-.2,1.,dot(d,LD));
    vec3 hz=vec3(0.);float vr=VR*G;
    for(int i=0;i<5;i++){float a0=B[i],b0=B[i+1];float m=smoothstep(a0,a0+.02,f)*(1.-smoothstep(b0-.02,b0,f))*smoothstep(0.,.01,b0-a0);
      float n=vn(vec2(f*60.+float(i)*3.,rd*2.-T*.3));
      hz+=CL[i]*m*(.5+.6*HV[i])*(.6+.5*n);}
    float env=smoothstep(vr,vr+.05,rd)*(1.-smoothstep(.55*TL,.95*TL,rd))*G;
    body+=hz*env*.10+vec3(.35,.5,1.)*exp(-max(rd-vr,0.)*9.)*.12*G*step(vr,rd);
    float inner=1.-smoothstep(vr-.01,vr+.004,rd);
    body=mix(body,vec3(.008,.016,.04)+vec3(.1,.16,.36)*exp(-(vr-rd)*30.)*.25,inner*G);
    float clr=1.;for(int j=0;j<5;j++){vec2 dl=px-LP[j];clr*=1.-.6*LS*LV[j]*exp(-(dl.x*dl.x/(96.*96.*PS*PS)+dl.y*dl.y/(56.*56.*PS*PS))*1.6);}
    col=mix(col,body*clr,inside);
    float top=smoothstep(.1,1.,frente);float side=smoothstep(.2,1.,-frente);vec3 borde=mix(vec3(.5,.62,1.),LC,.75);
    col+=borde*pow(smoothstep(.86,1.,rd),4.)*inside*(.1+.25*side+.25*top);
    col+=mix(borde,vec3(1.),.35)*exp(-pow((rd-.991)*160.,2.))*(.12+.45*top+.3*side);
    float refl=smoothstep(.7,.92,rd)*(1.-smoothstep(.92,.985,rd))*smoothstep(.55,1.,frente);
    col+=borde*refl*.14*inside;
  }
  gl_FragColor=vec4(col,1.);
}`;

const azar = s => { const x = Math.sin(s * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const UNIFORMES = ['B', 'HV', 'CL', 'C', 'R', 'RAD', 'VR', 'G', 'T', 'LS', 'PS', 'LP', 'LV', 'LC', 'LD', 'TL', 'EN', 'M', 'MV', 'W', 'DN', 'LG'];
const colores = new Float32Array(COLORES.flat());

/** Devuelve { dibujar, escala } o null si el navegador no tiene WebGL. */
export function crearFibras(canvas, guardar) {
  const gl = canvas.getContext('webgl', { preserveDrawingBuffer: guardar, antialias: true, alpha: false });
  if (!gl) return null;
  let Q = 1, densidad = 1, listo = false, fondo, linea, punto;

  function programa(vs, fs, buffer) {
    const p = gl.createProgram();
    for (const [tipo, codigo] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(tipo);
      gl.shaderSource(s, codigo); gl.compileShader(s); gl.attachShader(p, s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) console.error(gl.getShaderInfoLog(s));
    }
    gl.linkProgram(p);
    const u = {};
    for (const n of UNIFORMES) u[n] = gl.getUniformLocation(p, n);
    return { p, u, buffer };
  }
  function cargar(datos) {
    const b = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, datos, gl.STATIC_DRAW);
    return b;
  }
  function iniciar() {
    // Ordenadas por turno: alcanza con dibujar el principio del buffer, hasta la porción más grande.
    const L = new Float32Array(RESERVA * 5 * TRAMOS * 2 * CAMPOS), P = new Float32Array(RESERVA * 5 * 2 * CAMPOS);
    let l = 0, q = 0;
    for (let n = 0; n < RESERVA; n++) for (let s = 0; s < 5; s++) {
      const id = n * 5 + s + 1, semilla = [s, azar(id * 1.3), azar(id * 2.7), azar(id * 5.1)], turno = n / RESERVA;
      for (let j = 0; j < TRAMOS; j++) for (const u of [j / TRAMOS, (j + 1) / TRAMOS]) { L.set(semilla, l); L[l + 4] = u; L[l + 5] = turno; l += CAMPOS; }
      // La chispa de la raíz va en poco más de la mitad; en el resto el punto cae fuera de cupo.
      P.set(semilla, q); P[q + 4] = 1; P[q + 5] = turno; q += CAMPOS;
      P.set(semilla, q); P[q + 5] = semilla[3] < .55 ? turno : 99; q += CAMPOS;
    }
    fondo = programa(VS_FONDO, FS_FONDO, cargar(new Float32Array([-1, -1, 3, -1, -1, 3])));
    linea = programa(VS_FIBRA, FS_LINEA, cargar(L));
    punto = programa(VS_FIBRA, FS_PUNTO, cargar(P));
    listo = true;
  }
  function pasada({ p, u, buffer }, e, atributos, modo, cantidad) {
    gl.useProgram(p); gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    const campos = atributos.reduce((a, [, n]) => a + n, 0);
    let desde = 0;
    const usados = atributos.map(([nombre, n]) => {
      const a = gl.getAttribLocation(p, nombre);
      gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, n, gl.FLOAT, false, campos * 4, desde * 4);
      desde += n; return a;
    });
    gl.uniform1fv(u.B, e.B); gl.uniform1fv(u.HV, e.H); gl.uniform3fv(u.CL, colores);
    gl.uniform2f(u.C, CX * Q, CY * Q); gl.uniform2f(u.R, 1080 * Q, 1080 * Q); gl.uniform1f(u.RAD, RAD * Q);
    gl.uniform1f(u.VR, e.VR); gl.uniform1f(u.G, e.G); gl.uniform1f(u.T, e.T); gl.uniform1f(u.LS, e.LS); gl.uniform1f(u.PS, Q);
    gl.uniform2fv(u.LP, e.LP.map(x => x * Q));
    gl.uniform1fv(u.LV, e.LV); gl.uniform3fv(u.LC, e.luz); gl.uniform2fv(u.LD, e.haciaLuz); gl.uniform1f(u.TL, e.largo); gl.uniform1fv(u.EN, e.enc);
    gl.uniform3f(u.M, e.mano.x * Q, e.mano.y * Q, e.mano.fuerza); gl.uniform2f(u.MV, e.mano.vx, e.mano.vy);
    gl.uniform3f(u.W, e.onda.x * Q, e.onda.y * Q, e.onda.edad);
    gl.uniform1f(u.DN, TOTAL * densidad / RESERVA);
    gl.uniform1f(u.LG, (1 + .45 * (Q - 1)) / Math.sqrt(densidad)); // en 2x las líneas son más finas
    gl.drawArrays(modo, 0, cantidad);
    usados.forEach(a => gl.disableVertexAttribArray(a));
  }
  canvas.addEventListener('webglcontextlost', ev => { ev.preventDefault(); listo = false; });
  canvas.addEventListener('webglcontextrestored', iniciar);
  iniciar();

  return {
    escala(q) {
      Q = q;
      const lado = Math.round(1080 * q);
      if (canvas.width !== lado) canvas.width = canvas.height = lado;
      gl.viewport(0, 0, lado, lado);
    },
    densidad(d) { densidad = d; },
    dibujar(e) {
      if (!listo) return;
      let mayor = 0;
      for (let i = 0; i < 5; i++) mayor = Math.max(mayor, e.B[i + 1] - e.B[i]);
      const turnos = Math.min(RESERVA, Math.ceil(mayor * TOTAL * densidad) + 1), f = [['aS', 4], ['aU', 2]];
      gl.disable(gl.BLEND);
      pasada(fondo, e, [['a', 2]], gl.TRIANGLES, 3);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
      pasada(linea, e, f, gl.LINES, turnos * 5 * TRAMOS * 2);
      pasada(punto, e, f, gl.POINTS, turnos * 5 * 2);
    },
  };
}
