/* Small 3D-to-flat-vector engine: camera, polygons, figures, balls, trails. */
const TAU=Math.PI*2, clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)), lerp=(a,b,k)=>a+(b-a)*k;
const add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]], sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]], mul=(a,k)=>[a[0]*k,a[1]*k,a[2]*k];
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2], len=a=>Math.hypot(a[0],a[1],a[2]), norm=a=>mul(a,1/(len(a)||1));
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]], mix3=(a,b,k)=>[lerp(a[0],b[0],k),lerp(a[1],b[1],k),lerp(a[2],b[2],k)];
const E={lin:k=>k,io:k=>k*k*(3-2*k),in:k=>k*k,out:k=>1-(1-k)*(1-k),in3:k=>k*k*k,out3:k=>1-(1-k)**3,out5:k=>1-(1-k)**5,back:k=>1+2.2*(k-1)**3+1.2*(k-1)**2};
const ramp=(t,a,b,e=E.io)=>e(clamp((t-a)/(b-a)));
/* keyframes: [[time,value,ease into this key]] value is a number or a vector */
function K(t,ks){
  if(t<=ks[0][0])return ks[0][1];
  for(let i=1;i<ks.length;i++)if(t<ks[i][0]){
    const a=ks[i-1],b=ks[i],k=(b[2]||E.io)((t-a[0])/(b[0]-a[0]));
    return Array.isArray(a[1])?mix3(a[1],b[1],k):lerp(a[1],b[1],k);
  }
  return ks[ks.length-1][1];
}
const rnd=s=>{const x=Math.sin(s*127.1+11.7)*43758.5453;return x-Math.floor(x)};

const C={navy:'#0B1633',night:'#071026',navy8:'#0C2459',navy7:'#13306D',blue:'#2450D8',blue2:'#1B3DB0',lime:'#D7FF00',lime3:'#E9FF66',limeD:'#AFD200',white:'#FFFFFF',pale:'#DCE4F7',red:'#FF4B33',redD:'#C92C1B',skin:'#A9663F',skinD:'#7B4325',hair:'#17110F',cool:'#F3F6FB'};

let g,W,H;                       // 2D context and logical size
let cam={p:[0,1,-3],R:[1,0,0],U:[0,1,0],F:[0,0,1],f:350,cx:195,cy:422};
function setCam(p,t,foc=.95,roll=0,cy=.5){
  const F=norm(sub(t,p)); let R=norm(cross([0,1,0],F)),U=cross(F,R);
  const c=Math.cos(roll),s=Math.sin(roll);
  cam={p,F,R:add(mul(R,c),mul(U,s)),U:sub(mul(U,c),mul(R,s)),f:foc*W,cx:W/2,cy:H*cy};
}
const orb=(d,h,a)=>[Math.sin(a)*d,h,-Math.cos(a)*d];
const view=p=>{const d=sub(p,cam.p);return[dot(d,cam.R),dot(d,cam.U),dot(d,cam.F)]};
const scr=v=>{const s=cam.f/v[2];return[cam.cx+v[0]*s,cam.cy-v[1]*s,s,v[2]]};
const proj=p=>{const v=view(p);if(v[2]<.05)v[2]=.05;return scr(v)};
const NEAR=.12;
function poly(pts,fill,stroke,lw=1){            // world polygon, clipped at the near plane
  const v=pts.map(view),o=[];
  for(let i=0;i<v.length;i++){const a=v[i],b=v[(i+1)%v.length],ia=a[2]>NEAR,ib=b[2]>NEAR;
    if(ia)o.push(a); if(ia!==ib)o.push(mix3(a,b,(NEAR-a[2])/(b[2]-a[2])));}
  if(o.length<3)return;
  g.beginPath();o.forEach((q,i)=>{const s=scr(q);i?g.lineTo(s[0],s[1]):g.moveTo(s[0],s[1])});g.closePath();
  if(fill){g.fillStyle=fill;g.fill()} if(stroke){g.strokeStyle=stroke;g.lineWidth=lw;g.stroke()}
}
function gline(a,b,w,col){const d=norm(sub(b,a)),n=mul([d[2],0,-d[0]],w/2);poly([add(a,n),add(b,n),sub(b,n),sub(a,n)],col)}
function arc(c,r,a0,a1,w,col,n=40){for(let i=0;i<n;i++){const p=lerp(a0,a1,i/n),q=lerp(a0,a1,(i+1.04)/n),P=(r,a)=>[c[0]+Math.cos(a)*r,c[1],c[2]+Math.sin(a)*r];
  poly([P(r-w/2,p),P(r+w/2,p),P(r+w/2,q),P(r-w/2,q)],col)}}
function disc(c,r,col,n=36){poly(Array.from({length:n},(_,i)=>[c[0]+Math.cos(i/n*TAU)*r,c[1],c[2]+Math.sin(i/n*TAU)*r]),col)}

/* ---- stippled spray glow, like screen-print grain ---- */
const sprays={};
function spray(col,x,y,r,a=1){
  let s=sprays[col];
  if(!s){s=sprays[col]=document.createElement('canvas');s.width=s.height=512;const c=s.getContext('2d');c.fillStyle=col;
    for(let i=0;i<15000;i++){const an=rnd(i)*TAU,d=Math.pow(rnd(i+.37),.75)*250,keep=rnd(i+.71)<1-(d/250)**1.6;if(!keep)continue;
      const z=.7+rnd(i+.13)*2;c.fillRect(256+Math.cos(an)*d,256+Math.sin(an)*d,z,z)}}
  g.globalAlpha=a;g.drawImage(s,x-r,y-r,r*2,r*2);g.globalAlpha=1;
}

/* ---- convex hull of circles: every body part is one ---- */
function hull(cs){
  const P=[];for(const[x,y,r]of cs)for(let i=0;i<16;i++)P.push([x+Math.cos(i/16*TAU)*r,y+Math.sin(i/16*TAU)*r]);
  P.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
  const cr=(o,a,b)=>(a[0]-o[0])*(b[1]-o[1])-(a[1]-o[1])*(b[0]-o[0]),half=L=>{const h=[];for(const p of L){while(h.length>1&&cr(h[h.length-2],h[h.length-1],p)<=0)h.pop();h.push(p)}h.pop();return h};
  return half(P).concat(half(P.reverse()));
}
const trace=(pts,dx=0,dy=0)=>{g.beginPath();pts.forEach((p,i)=>i?g.lineTo(p[0]+dx,p[1]+dy):g.moveTo(p[0]+dx,p[1]+dy));g.closePath()};
function part(js,col,dark,shade=.32){            // js: [[worldPoint, radius]...]
  const cs=[];for(const[p,r]of js){const v=view(p);if(v[2]<.15)return;const s=scr(v);cs.push([s[0],s[1],r*s[2]])}
  const h=hull(cs),R=Math.max(...cs.map(c=>c[2]));
  if(!dark){trace(h);g.fillStyle=col;g.fill();return}
  g.save();trace(h);g.fillStyle=dark;g.fill();g.clip();trace(h,-R*shade*1.1,-R*shade);g.fillStyle=col;g.fill();g.restore();
}

/* ---- figures ---- */
function ik(a,b,l1,l2,pole){
  let d=sub(b,a),D=len(d);const m=(l1+l2)*.999;if(D>m){b=add(a,mul(d,m/D));d=sub(b,a);D=m}
  const n=mul(d,1/D),x=(l1*l1-l2*l2+D*D)/(2*D),h=Math.sqrt(Math.max(0,l1*l1-x*x));
  const q=norm(sub(pole,mul(n,dot(pole,n))));return[add(add(a,mul(n,x)),mul(q,h)),b];
}
const yawV=(v,y)=>[v[0]*Math.cos(y)+v[2]*Math.sin(y),v[1],-v[0]*Math.sin(y)+v[2]*Math.cos(y)];
/* pose: h hip, c chest, n head, L/R hands, l/r feet, hy/sy hip and shoulder turn, tool dir */
function poseAt(t,ks){
  const P={};let i=1;while(i<ks.length-1&&t>=ks[i][0])i++;
  const a=ks[i-1],b=ks[i],k=(b[2]||E.io)(clamp((t-a[0])/(b[0]-a[0])));
  for(const q in a[1])P[q]=Array.isArray(a[1][q])?mix3(a[1][q],b[1][q],k):lerp(a[1][q],b[1][q],k);
  return P;
}
function figure(P,at,yaw,S,o={}){
  const wd=v=>add(at,yawV(v,yaw)),dir=v=>yawV(v,yaw);
  const hy=P.hy||0,sy=P.sy||0,hr=yawV([.1,0,0],hy),sr=yawV([.2,0,0],sy);
  const hip=P.h,ch=P.c,kf=yawV([0,.15,1],hy);
  const hl=sub(hip,hr),hR=add(hip,hr),sl=sub(ch,sr),sR=add(ch,sr);
  const[kl,al]=ik(hl,P.l,.47,.47,add(kf,[-.25,0,0])),[kr,ar]=ik(hR,P.r,.47,.47,add(kf,[.25,0,0]));
  const[el,wl]=ik(sl,P.L,.31,.3,P.pl||[-.6,-.7,-.4]),[er,wr]=ik(sR,P.R,.31,.3,P.pr||[.6,-.7,-.4]);
  const list=[],put=(z,f)=>list.push([z,f]),mid=(a,b)=>view(wd(mix3(a,b,.5)))[2];
  const seg=(a,ra,b,rb,c,d,bias=0)=>put(mid(a,b)+bias,()=>part([[wd(a),ra],[wd(b),rb]],c,d));
  const foot=(a,k,tf)=>{const shin=norm(sub(a,k)),f=tf||norm(sub(yawV([0,0,1],hy),mul(shin,dot(yawV([0,0,1],hy),shin)*.55)));
    const heel=add(a,mul(f,-.06)),toe=add(add(a,mul(f,.2)),mul(shin,.035));
    put(mid(heel,toe)-.02,()=>{part([[wd(heel),.06],[wd(toe),.05]],S.shoe,S.shoeD);
      if(S.sole)part([[wd(add(heel,mul(shin,.05))),.022],[wd(add(toe,mul(shin,.045))),.02]],S.sole)})};
  for(const[hp,k,a,tf]of[[hl,kl,al,P.tl],[hR,kr,ar,P.tr]]){
    const kn=mix3(hp,k,S.shortLen||.62);
    seg(hp,.115,k,.076,S.leg||S.skin||C.skin,S.legD||C.skinD);
    if(!S.leg)seg(hp,.128,kn,.118,S.short,S.shortD,S.shortB||-.01);
    const an=mix3(k,a,.96),sk=mix3(k,a,.3);
    if(S.pad){seg(k,.072,an,.05,S.leg,S.legD);seg(mix3(hp,k,.86),.1,an,.078,S.pad,S.padD,-.02);
      for(const q of[.18,.42,.66])put(mid(k,a)-.03,()=>{const m=mix3(k,a,q),f=yawV([.0,0,.06],hy);part([[wd(add(add(m,f),[-.05,0,0])),.012],[wd(add(add(m,f),[.05,0,0])),.012]],S.padD)})}
    else{seg(k,.07,an,.046,S.leg||C.skin,S.legD||C.skinD);seg(sk,.07,an,.05,S.sock,S.sockD,S.sockB||-.01)}
    foot(a,k,tf);
  }
  const torsoZ=mid(hip,ch);
  put(torsoZ,()=>{
    part([[wd(hl),.1],[wd(hR),.1],[wd(mix3(hip,ch,.3)),.14]],S.leg||S.short,S.legD||S.shortD);
    part([[wd(sl),.085],[wd(sR),.085],[wd(mix3(hl,ch,.2)),.09],[wd(mix3(hR,ch,.2)),.09]],S.top,S.topD,.5);
    if(S.num){const back=yawV([0,0,-.12],sy),fr=yawV([0,0,.12],sy),use=dot(dir(fr),cam.F)<0?fr:back,m=add(mix3(hip,ch,.66),use),q=proj(wd(m)),z=q[2];
      g.save();g.translate(q[0],q[1]);const ang=proj(wd(sR))[0]-proj(wd(sl))[0];g.scale(clamp(Math.abs(ang)/(z*.4),.1,1),1);g.fillStyle=S.numC;g.font=`800 ${z*.24}px "Barlow Condensed"`;g.textAlign='center';g.textBaseline='middle';g.fillText(S.num,0,0);g.restore()}
  });
  for(const[s,e,w]of[[sl,el,wl],[sR,er,wr]]){
    seg(s,.066,e,.052,S.sleeve||C.skin,S.sleeveD||C.skinD,-.03);seg(s,.085,mix3(s,e,.62),.072,S.top,S.topD,-.035);
    seg(e,.052,w,.04,C.skin,C.skinD,-.04);
    put(mid(w,w)-.06,()=>part([[wd(w),S.glove?.062:.05],[wd(add(w,mul(norm(sub(w,e)),.05))),S.glove?.055:.04]],S.glove||C.skin,S.gloveD||C.skinD));
  }
  const hd=P.n,hf=yawV([0,0,1],P.ny??sy),up=norm(sub(hd,ch));
  seg(ch,.06,hd,.055,C.skin,C.skinD,.02);
  put(mid(hd,hd)-.05,()=>{
    const at=(u,f,r=0)=>wd(add(add(hd,mul(up,u)),add(mul(hf,f),yawV([r,0,0],P.ny??sy))));
    const toward=dot(dir(hf),cam.F)<-.15,face=()=>part([[at(.05,0),.1],[at(-.045,.045),.062]],C.skin,C.skinD,.5);
    if(toward&&!S.helmet){if(S.pony)part([[at(.02,-.12),.05],[at(-.12,-.2),.03]],C.hair);part([[at(.09,-.03),.112],[at(.02,-.05),.1]],C.hair)}
    face();
    if(S.helmet){part([[at(.075,-.012),.118],[at(.0,-.05),.095]],S.helmet,S.helmetD,.45);part([[at(.075,.1,-.05),.018],[at(.075,.1,.05),.018],[at(.06,.185,0),.014]],S.helmetD);
      if(S.grille)for(const q of[.02,-.02,-.06])part([[at(q,.12,-.07),.007],[at(q,.135,.07),.007]],S.grille)}
    else if(S.cap&&toward)part([[at(.125,.0,-.04),.07],[at(.125,.0,.04),.07],[at(.1,.1,-.055),.016],[at(.1,.1,.055),.016]],S.cap,S.capD,.4);
    else if(S.cap){part([[at(.085,-.01),.104],[at(.06,-.05),.09]],S.cap,S.capD,.45);part([[at(.085,.1,-.05),.014],[at(.085,.1,.05),.014],[at(.07,.2,0),.012]],S.capD);if(S.pony)part([[at(.02,-.12),.045],[at(-.12,-.24),.016]],C.hair)}
    else if(toward)part([[at(.14,.02,-.05),.045],[at(.14,.02,.05),.05],[at(.115,.07,-.045),.028]],C.hair);
    else part([[at(.1,-.02),.1],[at(.03,-.06),.09],[at(.13,.035),.05]],C.hair);
    if(toward&&!S.grille){for(const s of[-.037,.037])part([[at(.025,.1,s),.0105],[at(.026,.1,s),.0105]],C.hair);part([[at(-.045,.1,-.018),.005],[at(-.048,.102,.02),.005]],S.mouth||'#5B2A17')}
  });
  list.sort((a,b)=>b[0]-a[0]);
  const tool=o.tool&&(()=>o.tool(wd(mix3(wl,wr,o.grip??.5)),dir(norm(P.d)),wd(wr),dir(P.e||[0,0,1])));
  if(tool&&!o.front)tool(); for(const q of list)q[1](); if(tool&&o.front)tool();
}
function cricketBat(h,d,_,e){
  const s=norm(cross(d,e)),a=add(h,mul(d,.16)),b=add(h,mul(d,.86)),w=mul(s,.052),n=mul(norm(cross(s,d)),.028);
  part([[add(h,mul(d,-.16)),.02],[add(h,mul(d,.2)),.022]],C.navy);
  part([[add(a,w),.014],[sub(a,w),.014],[add(b,w),.02],[sub(b,w),.02],[add(b,n),.02]],'#F2D9A0','#C79F58',.6);
  const c=add(h,mul(d,.36)),q=mul(s,.034);part([[add(c,q),.006],[sub(c,q),.006],[add(add(c,q),mul(d,.16)),.006],[sub(add(c,q),add(mul(q,2),mul(d,-.16))),.006]],C.lime);
}
function baseballBat(h,d){
  part([[add(h,mul(d,-.1)),.03],[add(h,mul(d,-.09)),.03]],C.redD);
  part([[add(h,mul(d,-.1)),.018],[add(h,mul(d,.3)),.022],],C.navy);
  part([[add(h,mul(d,.25)),.022],[add(h,mul(d,.62)),.045],[add(h,mul(d,.95)),.05]],C.lime,C.limeD,.5);
}
function racket(_,d,h,e,col=C.white,str='rgba(255,255,255,.85)'){
  const n=norm(e),s=norm(cross(d,n)),c=add(h,mul(d,.66)),a=.24,b=.185,P=(x,y)=>add(c,add(mul(d,x),mul(s,y)));
  part([[add(h,mul(d,-.08)),.022],[add(h,mul(d,.2)),.02]],C.navy);
  part([[add(h,mul(d,.2)),.013],[P(-a*.72,b*.68),.013]],col);part([[add(h,mul(d,.2)),.013],[P(-a*.72,-b*.68),.013]],col);
  const ok=view(c)[2]>.4;if(!ok)return;
  const E2=Array.from({length:44},(_,i)=>P(Math.cos(i/44*TAU)*a,Math.sin(i/44*TAU)*b));
  poly(E2,'rgba(36,80,216,.28)');const ln=(p,q)=>{const A=proj(p),B=proj(q);g.beginPath();g.moveTo(A[0],A[1]);g.lineTo(B[0],B[1]);g.stroke()};
  g.strokeStyle=str;g.lineWidth=Math.max(.5,.006*proj(c)[2]);
  for(let i=-6;i<=6;i++){const x=i/7*a,y=b*Math.sqrt(1-(x/a)**2);ln(P(x,-y),P(x,y))}
  for(let i=-5;i<=5;i++){const y=i/6*b,x=a*Math.sqrt(1-(y/b)**2);ln(P(-x,y),P(x,y))}
  poly(E2,null,col,Math.max(1.2,.028*proj(c)[2]));
}

/* ---- balls: patterns are real curves on a sphere ---- */
const rot=(p,a,b)=>{let[x,y,z]=p;[y,z]=[y*Math.cos(a)-z*Math.sin(a),y*Math.sin(a)+z*Math.cos(a)];[x,z]=[x*Math.cos(b)+z*Math.sin(b),-x*Math.sin(b)+z*Math.cos(b)];return[x,y,z]};
const SOC=(()=>{const f=(1+Math.sqrt(5))/2,V=[];for(const s of[-1,1])for(const t of[-1,1]){V.push([0,s,t*f],[s,t*f,0],[t*f,0,s])}
  const N=V.map(norm),pent=[],seam=[];N.forEach((v,i)=>{const nb=N.filter((w,j)=>j!==i&&dot(v,w)>.4),x=norm(sub(nb[0],mul(v,dot(nb[0],v)))),y=cross(v,x);
    nb.sort((a,b)=>Math.atan2(dot(a,y),dot(a,x))-Math.atan2(dot(b,y),dot(b,x)));
    pent.push(nb.map(w=>norm(add(mul(v,2),w))));nb.forEach(w=>{if(N.indexOf(w)>i)seam.push([norm(add(mul(v,2),w)),norm(add(mul(w,2),v))])})});return{pent,seam}})();
const CURVE=Array.from({length:121},(_,i)=>{const t=i/120*TAU;return norm([.76*Math.cos(t)+.24*Math.cos(3*t),.76*Math.sin(t)-.24*Math.sin(3*t),.86*Math.sin(2*t)])});
function ballFace(type,x,y,r,a,b){
  const T={foot:[C.white,'#C9D3EA'],cricket:[C.red,C.redD],basket:['#FF8A2B','#D8611A'],tennis:[C.lime,C.limeD]}[type];
  g.fillStyle=T[1];g.beginPath();g.arc(x,y,r,0,TAU);g.fill();
  g.save();g.clip();g.fillStyle=T[0];g.beginPath();g.arc(x-r*.13,y-r*.15,r*1.0,0,TAU);g.fill();
  const q=p=>{const v=rot(p,a,b);return[x+v[0]*r,y-v[1]*r,-v[2]]};
  g.lineCap=g.lineJoin='round';
  if(type==='foot'){
    g.strokeStyle='#8FA0C6';g.lineWidth=r*.028;
    for(const[m,n]of SOC.seam){const A=q(m),B=q(n),M=q(norm(add(m,n)));if(M[2]<.02)continue;g.beginPath();g.moveTo(A[0],A[1]);g.quadraticCurveTo(2*M[0]-(A[0]+B[0])/2,2*M[1]-(A[1]+B[1])/2,B[0],B[1]);g.stroke()}
    for(const P of SOC.pent){const Q=P.map(q);if(Q.reduce((s,p)=>s+p[2],0)<0)continue;g.fillStyle=C.navy;g.beginPath();Q.forEach((p,i)=>i?g.lineTo(p[0],p[1]):g.moveTo(p[0],p[1]));g.closePath();g.fill();g.strokeStyle=C.navy;g.lineWidth=r*.05;g.stroke()}
  }else if(type==='cricket'){
    const ring=(off,f)=>{for(let i=0;i<72;i++){const A=i/72*TAU,h=Math.sqrt(1-off*off);f([Math.cos(A)*h,off,Math.sin(A)*h],[Math.cos(A+TAU/72)*h,off,Math.sin(A+TAU/72)*h],i)}};
    const ln=(m,n,c,w)=>{const A=q(m),B=q(n);if(A[2]<0||B[2]<0)return;g.strokeStyle=c;g.lineWidth=w*r;g.beginPath();g.moveTo(A[0],A[1]);g.lineTo(B[0],B[1]);g.stroke()};
    ring(0,(m,n)=>ln(m,n,C.redD,.2));
    for(const o of[-.1,-.035,.035,.1])ring(o,(m,n,i)=>{if(i%2)ln(m,n,C.white,.03)});
  }else if(type==='basket'){
    g.strokeStyle=C.navy;g.lineWidth=r*.055;
    const run=f=>{g.beginPath();let on=0;for(let i=0;i<=72;i++){const p=q(f(i/72*TAU));if(p[2]<0){on=0;continue}on?g.lineTo(p[0],p[1]):g.moveTo(p[0],p[1]);on=1}g.stroke()};
    run(a=>[Math.cos(a),Math.sin(a),0]);run(a=>[0,Math.cos(a),Math.sin(a)]);
    for(const s of[-1,1])run(a=>norm([s*(.62+.2*Math.cos(2*a)),Math.cos(a)*.8,Math.sin(a)*.8]));
  }else{
    const col=type==='base'?C.red:C.white;g.strokeStyle=col;g.lineWidth=r*(type==='base'?.03:.075);
    for(let i=0;i<120;i++){const A=q(CURVE[i]),B=q(CURVE[i+1]);if(A[2]<0)continue;g.beginPath();g.moveTo(A[0],A[1]);g.lineTo(B[0],B[1]);g.stroke();
      if(type==='base'&&i%3===0){const c=CURVE[i],d=norm(sub(CURVE[i+1],c)),s=cross(c,d),k=.1;for(const z of[-1,1]){const e=q(norm(add(c,add(mul(s,k*z),mul(d,.07)))));g.lineWidth=r*.034;g.beginPath();g.moveTo(A[0],A[1]);g.lineTo(e[0],e[1]);g.stroke()}}}
  }
  g.restore();
}
/* one ball turning into the next: the new skin sweeps round it */
function ball(A,B,m,x,y,r,a,b){
  if(m<1)ballFace(A,x,y,r,a,b);
  if(m>0){g.save();if(m<1){g.beginPath();g.arc(x+r*3.1*(1-m)*1,y+r*1.4*(1-m),r*(1.02+1.4*(1-m)),0,TAU);g.clip()}ballFace(B,x,y,r,a,b);g.restore()}
}

/* ---- ribbon trail: back along the flight path from the ball ---- */
function trail(pos,u,since,rad,L,cols,tm,o={}){
  const pts=[];let p=pos(u),d=0;pts.push([p,0]);
  for(let s=u-1/120;s>since&&d<L;s-=1/120){const q=pos(s),D=len(sub(q,p));d+=D;p=q;pts.push([q,d])}
  if(d<.05)return;
  const S=[];for(const[q,e]of pts){const v=view(q);if(v[2]<.22)break;const s=scr(v);if(S.length&&Math.hypot(s[0]-S[S.length-1][0],s[1]-S[S.length-1][1])<1.5)continue;S.push([s[0],s[1],s[2],e])}
  const n=S.length;if(n<3)return;const tot=Math.min(S[n-1][3],L)||1,open=n<pts.length*.9&&S[n-1][2]>300;
  const sx=o.dx||0,sy=o.dy||0;
  cols.forEach((c,j)=>{
    const off=(rnd(j*3.1+1)-.5)*1.7,w0=.28+rnd(j*1.7+2)*.42,ln=j<2?1:.55+rnd(j+5)*.45,Lf=[],Rt=[];
    for(let i=0;i<n;i++){const s=S[i],k=s[3]/(tot*ln);if(k>1)break;
      const a=S[Math.max(0,i-1)],b=S[Math.min(n-1,i+1)],dx=b[0]-a[0],dy=b[1]-a[1],D=Math.hypot(dx,dy)||1,nx=-dy/D,ny=dx/D;
      const grow=.55+Math.min(1.5,s[3]*.45),wob=Math.sin(s[3]*2.3-tm*7+j*1.9)*.2*Math.min(1,s[3]),px=rad*s[2];
      const tp=j===0?(1-k**3):Math.min(1,k*7)*(1-k**2.2),hw=px*(j===0?.95:w0*.62)*tp*(j===0?1:grow)*(1+.22*Math.sin(s[3]*4.1-tm*9+j*2.6)),oo=px*(j===0?0:off*grow+wob);
      const f=Math.exp(-s[3]*1.2),X=s[0]+sx*f+nx*oo,Y=s[1]+sy*f+ny*oo;
      Lf.push([X+nx*hw,Y+ny*hw]);Rt.push([X-nx*hw,Y-ny*hw]);}
    if(Lf.length<3)return;trace(Lf.concat(Rt.reverse()));g.fillStyle=c;g.fill();
  });
}
/* shards thrown out where bat, boot or racket meets ball */
function burst(p,k,cols,size=1){
  if(k<=0||k>=1)return;const s=proj(p),R=W*.62*size;
  for(let i=0;i<22;i++){const a=i/22*TAU+rnd(i)*.25,l=.45+rnd(i+.5)*.75,r0=R*l*E.out3(k)*.75,r1=R*l*(E.out3(clamp(k*1.7)))*1.15,w=(5+rnd(i+.2)*13)*(1-k)*size;
    const c=Math.cos(a),q=Math.sin(a);g.fillStyle=cols[i%cols.length];g.beginPath();g.moveTo(s[0]+c*r0,s[1]+q*r0);g.lineTo(s[0]+c*(r0+r1)/2-q*w,s[1]+q*(r0+r1)/2+c*w);g.lineTo(s[0]+c*r1*1.1,s[1]+q*r1*1.1);g.lineTo(s[0]+c*(r0+r1)/2+q*w,s[1]+q*(r0+r1)/2-c*w);g.closePath();g.fill()}
  g.strokeStyle=cols[0];g.lineWidth=14*(1-k)*size;g.beginPath();g.arc(s[0],s[1],R*.5*E.out3(k),0,TAU);g.stroke();
}
/* air rushing past: short strokes fixed in the world, so speed reads while the ball hangs */
function streaks(c,dir,tm,n,col,al=1,spd=14){
  g.globalAlpha=al;const d=norm(dir),s=norm(cross([.13,1,.2],d)),t=cross(d,s);
  for(let i=0;i<n;i++){const a=rnd(i+40)*TAU,r=1+rnd(i+80)*3.2,z=((rnd(i+9)*16-tm*spd)%16+16)%16-8,o=add(c,add(mul(s,Math.cos(a)*r),add(mul(t,Math.sin(a)*r),mul(d,z)))),e=add(o,mul(d,.8+rnd(i)*1.6));
    const A=view(o),B=view(e);if(A[2]<.8||B[2]<.8)continue;const p=scr(A),q=scr(B);g.strokeStyle=col;g.lineWidth=clamp(.02*p[2],.8,4.5);g.lineCap='round';g.beginPath();g.moveTo(p[0],p[1]);g.lineTo(q[0],q[1]);g.stroke()}
  g.globalAlpha=1;
}
/* stands, crowd, floodlights */
function bowl(c,R,h0,h1,col,o={}){
  const n=56,P=(i,r,h)=>[c[0]+Math.cos(i/n*TAU)*r,h,c[2]+Math.sin(i/n*TAU)*r];
  const tiers=[[0,.1,o.wall||C.white],[.1,.48,col],[.48,.54,o.trim||C.navy7],[.54,1,o.top||col]];
  for(const[a,b,k]of tiers)for(let i=0;i<n;i++){const r0=R+a*R*.35,r1=R+b*R*.35,y0=lerp(h0,h1,a),y1=lerp(h0,h1,b);poly([P(i,r0,y0),P(i+1,r0,y0),P(i+1,r1,y1),P(i,r1,y1)],k,k,1)}
  for(let i=0;i<460;i++){const a=rnd(i+.3)*n,b=.14+rnd(i+.9)*.82;if(b>.46&&b<.56)continue;const v=view(P(a,R+b*R*.35,lerp(h0,h1,b)+.35));if(v[2]<1)continue;const s=scr(v);if(s[0]<-5||s[0]>W+5||s[1]<-5||s[1]>H+5)continue;
    const z=clamp(.26*s[2],.8,5);g.fillStyle=(o.crowd||[C.lime,C.white,C.blue])[i%3];g.beginPath();g.arc(s[0],s[1],z,0,TAU);g.fill()}
  for(const a of o.lights||[]){const b=P(a,R*1.4,h1*.7),t=P(a,R*1.4,h1*2),v=view(t);if(v[2]<1)continue;const s=scr(v),q=proj(b),k=s[2];
    g.strokeStyle=o.mast||C.navy;g.lineWidth=.55*k;g.beginPath();g.moveTo(q[0],q[1]);g.lineTo(s[0],s[1]);g.stroke();
    if(o.glow)spray(o.glow,s[0],s[1],k*11,.9);g.fillStyle=o.board||C.white;g.save();g.translate(s[0],s[1]);g.rotate(s[0]<W/2?-.12:.12);g.fillRect(-3.1*k,-1.9*k,6.2*k,3.8*k);g.fillStyle=o.bulb||C.lime;for(let x=-2;x<=2;x++)for(let y=-1;y<=1;y++){g.beginPath();g.arc(x*1.15*k,y*1.1*k,.4*k,0,TAU);g.fill()}g.restore()}
}
const shadow=(p,r,col)=>disc([p[0],.005,p[2]],r*clamp(1.25-p[1]*.12,.3,1.3),col);
