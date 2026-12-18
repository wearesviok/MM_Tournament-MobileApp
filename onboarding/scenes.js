/* Four sports, one ball. Every scene is a pure function of its own local time u. */
const PO={
  foot:[
    [.0,{h:[0,.9,-1.75],c:[0,1.33,-1.62],n:[0,1.62,-1.52],L:[-.3,1.2,-1.3],R:[.32,1.0,-2.0],l:[-.1,.45,-2.2],r:[.12,.1,-1.4],hy:.2,sy:-.35}],
    [.28,{h:[0,.95,-1.25],c:[0,1.38,-1.12],n:[0,1.67,-1.02],L:[-.34,1.0,-1.5],R:[.34,1.2,-.8],l:[-.1,.3,-.75],r:[.12,.42,-1.72],hy:-.2,sy:.35},E.lin],
    [.56,{h:[-.02,.9,-.62],c:[-.06,1.35,-.6],n:[-.06,1.64,-.48],L:[-.72,1.42,-.3],R:[.45,1.2,-.95],l:[-.3,.07,-.08],r:[.2,.62,-1.25],hy:-.55,sy:.45},E.lin],
    [.92,{h:[-.02,.87,-.5],c:[-.1,1.31,-.55],n:[-.08,1.6,-.42],L:[-.78,1.5,-.12],R:[.5,1.2,-.95],l:[-.3,.07,-.06],r:[.26,.82,-1.22],hy:-.7,sy:.55}],
    [1.05,{h:[0,.88,-.36],c:[-.08,1.32,-.5],n:[-.06,1.61,-.36],L:[-.75,1.4,-.5],R:[.6,1.3,-.6],l:[-.3,.07,-.06],r:[.04,.15,-.02],hy:.15,sy:-.1},E.in],
    [1.24,{h:[0,.95,-.26],c:[-.06,1.38,-.5],n:[-.06,1.67,-.36],L:[-.62,1.15,-.85],R:[.72,1.5,-.15],l:[-.28,.1,-.1],r:[-.05,1.3,.58],hy:.5,sy:-.45},E.out],
    [2.2,{h:[0,.93,-.2],c:[0,1.38,-.25],n:[0,1.68,-.15],L:[-.5,1.1,-.35],R:[.55,1.2,-.1],l:[-.24,.07,-.2],r:[.05,.12,.35],hy:.2,sy:-.2}]],
  bat:[
    [.0,{h:[0,.84,-.05],c:[.02,1.26,.1],n:[-.06,1.54,.2],L:[.16,.95,.34],R:[.24,1.0,.32],l:[-.27,.07,0],r:[.27,.07,0],d:[.35,-.9,.1],e:[0,0,1],ny:-1.35,hy:0,sy:0}],
    [.5,{h:[.02,.83,-.05],c:[.06,1.26,.08],n:[-.04,1.54,.18],L:[.3,1.25,.28],R:[.38,1.3,.24],l:[-.34,.12,.04],r:[.28,.07,0],d:[.55,.8,.05],e:[0,0,1],ny:-1.4,hy:0,sy:.1}],
    [.82,{h:[-.12,.8,0],c:[-.1,1.22,.14],n:[-.22,1.5,.26],L:[.06,1.12,.42],R:[.14,1.14,.4],l:[-.62,.07,.16],r:[.28,.07,0],d:[.95,.15,.05],e:[0,0,1],ny:-1.4,hy:-.25,sy:-.1},E.in],
    [.95,{h:[-.2,.8,.02],c:[-.2,1.22,.18],n:[-.32,1.5,.28],L:[-.28,.98,.5],R:[-.2,.98,.48],l:[-.64,.07,.16],r:[.26,.09,0],d:[-.12,-.98,.06],e:[0,0,1],ny:-1.3,hy:-.4,sy:-.35},E.lin],
    [1.12,{h:[-.24,.86,.02],c:[-.28,1.3,.1],n:[-.36,1.6,.14],L:[-.72,1.45,.2],R:[-.66,1.4,.26],l:[-.64,.07,.16],r:[.2,.14,.02],d:[-.95,.3,-.1],e:[0,0,1],ny:-1.35,hy:-.8,sy:-.85},E.lin],
    [1.4,{h:[-.24,.9,0],c:[-.28,1.35,.02],n:[-.36,1.64,.06],L:[-.5,1.75,-.1],R:[-.42,1.72,0],l:[-.62,.07,.16],r:[.14,.16,.02],d:[.2,.8,-.6],e:[0,0,1],ny:-1.4,hy:-1,sy:-1.2},E.out],
    [2.4,{h:[-.24,.9,0],c:[-.28,1.35,.02],n:[-.36,1.65,.06],L:[-.5,1.78,-.08],R:[-.42,1.75,.02],l:[-.62,.07,.16],r:[.14,.13,.02],d:[.25,.8,-.5],e:[0,0,1],ny:-1.4,hy:-1,sy:-1.2}]],
  bask:[
    [-.4,{h:[0,.84,0],c:[0,1.28,.08],n:[0,1.57,.17],L:[.1,1.3,.5],R:[.42,1.3,.36],l:[-.18,.07,.14],r:[.2,.07,-.14],d:[0,1,0],hy:.2,sy:.35,ny:.7}],
    [.4,{h:[0,.82,0],c:[0,1.25,.06],n:[0,1.54,.16],L:[-.05,1.18,.46],R:[.27,1.18,.4],l:[-.18,.07,.14],r:[.2,.07,-.14],d:[0,1,0],hy:.05,sy:.1,ny:.2}],
    [.66,{h:[0,.68,-.1],c:[0,1.08,.06],n:[0,1.36,.18],L:[-.04,.95,.44],R:[.28,.95,.38],l:[-.16,.07,.12],r:[.2,.07,-.1],d:[0,1,0],hy:0,sy:-.1,ny:0}],
    [.86,{h:[0,.98,0],c:[0,1.45,.02],n:[0,1.74,.1],L:[-.02,1.85,.3],R:[.22,1.82,.22],l:[-.15,.12,.06],r:[.18,.12,-.06],d:[0,1,0],hy:0,sy:-.2,ny:0},E.in],
    [1.02,{h:[0,1.24,.04],c:[.01,1.72,.06],n:[0,2.0,.14],L:[-.04,2.16,.32],R:[.19,2.3,.26],l:[-.15,.36,-.06],r:[.18,.32,-.16],d:[0,1,0],hy:0,sy:-.3,ny:0},E.lin],
    [1.2,{h:[0,1.3,.08],c:[.01,1.78,.1],n:[0,2.06,.18],L:[-.14,2.1,.4],R:[.17,2.3,.46],l:[-.15,.43,-.08],r:[.18,.4,-.16],d:[0,1,0],hy:0,sy:-.35,ny:0},E.out],
    [1.5,{h:[0,.86,.12],c:[.01,1.32,.18],n:[0,1.61,.26],L:[-.22,1.3,.5],R:[.17,1.83,.5],l:[-.17,.07,.12],r:[.2,.07,.02],d:[0,1,0],hy:0,sy:-.3,ny:0},E.in],
    [2.2,{h:[0,.92,.12],c:[.01,1.39,.14],n:[0,1.68,.2],L:[-.3,1.2,.3],R:[.17,1.9,.42],l:[-.17,.07,.12],r:[.2,.07,.02],d:[0,1,0],hy:0,sy:-.2,ny:0}]],
  ten:[
    [-.4,{h:[0,.84,0],c:[0,1.28,.06],n:[0,1.58,.14],L:[.0,1.2,.5],R:[.45,1.1,.0],l:[-.28,.07,.1],r:[.28,.07,-.1],d:[.3,.7,.3],e:[0,0,1],hy:.1,sy:.2,ny:0}],
    [.34,{h:[.04,.82,0],c:[.05,1.26,.02],n:[.05,1.56,.12],L:[.1,1.35,.5],R:[.62,1.12,-.5],l:[-.26,.07,.32],r:[.3,.07,-.15],d:[.35,.55,-.8],e:[1,0,.3],hy:.5,sy:.9,ny:.2}],
    [.62,{h:[.02,.82,.06],c:[.04,1.26,.08],n:[.04,1.55,.18],L:[-.2,1.3,.42],R:[.62,.95,-.1],l:[-.26,.07,.34],r:[.32,.07,-.15],d:[.8,-.1,-.6],e:[.4,0,.9],hy:.3,sy:.5,ny:.2},E.in],
    [.75,{h:[0,.86,.12],c:[0,1.3,.14],n:[0,1.6,.24],L:[-.42,1.2,.25],R:[.5,1.05,.46],l:[-.26,.07,.34],r:[.3,.1,-.12],d:[.8,.1,.5],e:[0,0,1],hy:0,sy:0,ny:.1},E.lin],
    [.92,{h:[0,.88,.14],c:[0,1.32,.16],n:[0,1.62,.24],L:[-.4,1.15,.1],R:[-.05,1.45,.6],l:[-.26,.07,.34],r:[.26,.13,-.1],d:[-.6,.6,.4],e:[-.6,0,.6],hy:-.4,sy:-.55,ny:.1},E.lin],
    [1.15,{h:[0,.88,.14],c:[0,1.32,.16],n:[0,1.62,.24],L:[-.4,1.15,.1],R:[-.38,1.5,.3],l:[-.26,.07,.34],r:[.2,.13,-.05],d:[-.5,.4,-.7],e:[-1,0,0],hy:-.6,sy:-.8,ny:.1},E.out]]
};
const later=(P,dt)=>P.map(k=>[k[0]+dt,k[1],k[2]]);

/* ---------- 1. Football ---------- */
const s1={
  hit:1.05,
  ball:u=>[K(u,[[1.05,0],[1.5,.22,E.io],[3.2,-.1]]),K(u,[[1.05,.17],[1.55,1.75,E.out],[3.3,2.7],[4,2.95]]),K(u,[[1.05,0],[1.6,-3.4,E.out],[3.2,-6.3,E.lin],[4,-8.4]])],
  rad:u=>.17,
  cam(u){const b=s1.ball(u),e=ramp(u,1.04,1.3,E.out);
    setCam(mix3(K(u,[[0,[1.0,.5,-2.3]],[.92,[.5,.24,-1.3]],[1.1,[.42,.2,-1.28]]]),add(b,orb(1.08,-.2,K(u,[[1.1,-.35],[3.7,.8,E.io]]))),e),mix3([.02,.82,.3],add(b,[0,.14,0]),e),K(u,[[1.05,.82],[1.6,.95]]),K(u,[[0,.1],[1.05,-.07],[1.8,.1],[3.6,-.1]]));cam.cx+=W*K(u,[[1.1,0],[1.7,-.14],[3.2,.12]])},
  world(u,t){
    const z0=g.createLinearGradient(0,0,0,H);z0.addColorStop(0,C.night);z0.addColorStop(.7,C.navy8);g.fillStyle=z0;g.fillRect(0,0,W,H);
    const s=proj([0,16,40]);spray(C.blue,s[0],s[1],W*1.15,.95);
    poly([[-90,0,-90],[90,0,-90],[90,0,90],[-90,0,90]],C.navy7);
    for(let i=-8;i<8;i+=2)poly([[-40,.0,i*5.2+14],[40,0,i*5.2+14],[40,0,i*5.2+19.2],[-40,0,i*5.2+19.2]],'#193A82');
    bowl([0,0,0],46,1.5,13,C.night,{lights:[10,14,18,40,44],glow:C.lime,trim:C.blue,wall:C.lime,mast:C.night});
    gline([-34,.004,0],[34,.004,0],.13,C.white);arc([0,.004,0],5,0,TAU,.13,C.white,64);disc([0,.004,0],.2,C.white);
    gline([-16,.004,26],[16,.004,26],.14,C.white);gline([-16,.004,26],[-16,.004,40],.14,C.white);gline([16,.004,26],[16,.004,40],.14,C.white);
    figure(poseAt(u,PO.foot),[0,0,0],Math.PI,{top:C.lime,topD:C.limeD,short:C.white,shortD:'#BAC6E2',sock:C.lime,sockD:C.limeD,shoe:C.red,shoeD:C.redD,sole:C.white,num:'10',numC:C.navy});
    shadow(s1.ball(u),.2,'rgba(7,16,38,.5)');
    if(u>1.2)streaks(s1.ball(u),[0,.1,-1],t,34,C.pale,.5*ramp(u,1.2,1.5));
  },
  cols:[C.lime,C.white,C.lime,C.navy,C.white,C.lime3,C.lime],bcols:[C.lime,C.white,C.red],spin:[-5,1.1]
};
/* ---------- 2. Cricket ---------- */
const s2={
  hit:.95,
  ball:u=>[K(u,[[0,.05],[.95,0],[1.35,-.3,E.out],[3.3,-.9]]),K(u,[[-.4,1.9],[.5,.16,E.in],[.95,.62,E.out],[1.4,3.6,E.out],[3.2,6.2,E.lin],[4,7.6]]),K(u,[[-.4,0],[.5,7.2,E.lin],[.95,11.5,E.lin],[1.4,9.2,E.out],[3.2,6.6,E.lin],[4,5.2]])],
  rad:u=>.15,
  cam(u){const b=s2.ball(u),e=ramp(u,.97,1.5),e2=ramp(u,.96,1.14);
    setCam(mix3(K(u,[[-.2,[.3,1.9,-1.5]],[.5,[-.35,1.15,4.2]],[.95,[-.5,.72,9.15]],[1.1,[-.5,.7,9.0]]]),add(b,orb(.98,-.52,K(u,[[1,.45],[3.5,-.75]]))),e),mix3(K(u,[[0,[.05,.9,9]],[.95,[.2,.98,12]]]),add(b,[0,.14,0]),e2),K(u,[[0,1.05],[.95,.8],[1.6,.95]]),K(u,[[0,-.14],[.95,.09],[1.8,-.12],[3.6,.12]]));cam.cx+=W*K(u,[[1.1,0],[1.7,.14],[3.2,-.12]])},
  world(u,t){
    g.fillStyle=C.lime;g.fillRect(0,0,W,H);
    const s=proj([0,22,46]);spray('#FFFFFF',s[0],s[1],W*.95,.9);const s_=proj([-34,14,40]);spray('#9CC200',s_[0],s_[1],W*.9,.7);
    poly([[-90,0,-90],[90,0,-90],[90,0,90],[-90,0,90]],C.blue2);
    for(let i=0;i<5;i++)arc([0,.0,6],14+i*9,0,TAU,4.4,C.blue,44);
    arc([0,.003,6],36,0,TAU,.35,C.white,80);
    bowl([0,0,6],44,1.4,12,C.navy,{lights:[9,13,16,20,42],trim:C.white,wall:C.navy,mast:C.navy,board:C.navy,bulb:C.lime,crowd:[C.lime,C.white,C.red]});
    poly([[-1.5,.002,-6],[1.5,.002,-6],[1.5,.002,15],[-1.5,.002,15]],'#F2E7C4');for(let i=0;i<60;i++)disc([(rnd(i)-.5)*2.8,.003,rnd(i+.5)*14],.02+rnd(i+.2)*.06,'#D9C892',7);
    gline([-1.5,.004,10.95],[1.5,.004,10.95],.07,C.white);gline([-1.4,.004,12.3],[1.4,.004,12.3],.07,C.white);
    for(const x of[-.13,0,.13])part([[[x,.02,12.55],.026],[[x,.74,12.55],.026]],C.lime,C.limeD);
    for(const x of[-.065,.065])part([[[x-.05,.775,12.55],.016],[[x+.05,.775,12.55],.016]],C.red);
    disc([.5,.004,11.9],.5,'rgba(11,22,51,.22)');
    figure(poseAt(u,PO.bat),[.5,0,11.9],-Math.PI/2,{top:C.white,topD:'#B9C6E6',short:C.white,shortD:'#B9C6E6',leg:C.white,legD:'#B9C6E6',sock:C.white,sockD:C.pale,pad:'#F3F6FB',padD:'#93A5D2',shoe:C.white,shoeD:C.pale,glove:C.red,gloveD:C.redD,helmet:C.navy,helmetD:C.blue,grille:C.lime,num:'7',numC:C.blue},{tool:cricketBat,front:u>.85});
    shadow(s2.ball(u),.19,'rgba(11,22,51,.4)');
    if(u>.5&&u<.8){const k=(u-.5)/.3;for(let i=0;i<14;i++){const a=i/14*TAU,p=proj([.02+Math.cos(a)*k*.6,.05+Math.sin(k*3.1)*.3*rnd(i),7.2+Math.sin(a)*k*.5]);g.globalAlpha=1-k;g.fillStyle='#C9B57A';g.beginPath();g.arc(p[0],p[1],.05*p[2],0,TAU);g.fill();g.globalAlpha=1}}
    if(u>1.1)streaks(s2.ball(u),[-.1,.8,-.6],t,30,C.navy,.4*ramp(u,1.1,1.5));
  },
  cols:[C.red,C.white,C.navy,C.white,C.blue,C.red,C.white],bcols:[C.white,C.red,C.navy],spin:[-7,.5]
};
/* ---------- 3. Basketball ---------- */
const RIM=[0,3.05,6.5],RR=.3,HOOP=2.35,FLOOR=2.9;
const rimP=(a,y=0,r=RR)=>[RIM[0]+Math.cos(a)*r,RIM[1]-y,RIM[2]+Math.sin(a)*r];
function net(u,near){                     // half of rim and net: far half behind the ball, near half in front
  const k=clamp((u-HOOP)/.5),swish=u>HOOP?Math.sin(k*Math.PI)*(1-k*.4):0,n=12,a0=Math.atan2(cam.p[2]-RIM[2],cam.p[0]-RIM[0])+(near?-Math.PI/2:Math.PI/2);
  const R=q=>RR*(1-.42*q)+Math.sin(q*Math.PI)*.07*swish,Y=q=>q*(.48+.1*swish),P=(i,q)=>rimP(a0+(i/n)*Math.PI,Y(q),R(q));
  const ln=(a,b,w,c)=>{const A=view(a),B=view(b);if(A[2]<.2||B[2]<.2)return;const p=scr(A),q=scr(B);g.strokeStyle=c;g.lineWidth=Math.max(.8,w*p[2]);g.beginPath();g.moveTo(p[0],p[1]);g.lineTo(q[0],q[1]);g.stroke()};
  g.lineCap='round';const c=near?C.white:'#B9C6E6',rows=5;
  for(let r=0;r<rows;r++)for(let i=0;i<n;i+=2){const o=r%2,a=i+o,q0=r/rows,q1=(r+1)/rows;ln(P(a,q0),P(a+1,q1),.013,c);if(a>0)ln(P(a,q0),P(a-1,q1),.013,c)}
  for(let i=0;i<24;i++)ln(rimP(a0+i/24*Math.PI),rimP(a0+(i+1)/24*Math.PI),.042,near?C.red:C.redD);
}
/* run-up: three dribbles, then the shot (which keeps its own clock, DR seconds later) */
const DR=1.6,DRIB=.48,BEAT=.47,STRIDE=1.5,FAR=-4.5;
const runZ=u=>{const a=.4,b=2.0,n=.3,m=.28,v=1/(b-a-(n+m)/2),x=clamp(u,a,b)-a,T=b-a;
  const k=x<n?v*x*x/(2*n):x<T-m?v*(x-n/2):1-v*(T-x)**2/(2*m);return FAR*(1-k)};
const dribble=u=>{const p=((u-DRIB)/BEAT%1+1)%1,q=Math.abs(2*p-1);return[.38,.17+.82*(1-(1-q)**2),runZ(u)+.4]};
function hooper(u){
  const R=poseAt(u-DR,PO.bask),w=ramp(u,.38,.56)*(1-ramp(u,1.82,2.02));if(!w)return R;
  const c=(runZ(u)-FAR)/STRIDE,a=STRIDE/4,leg=(p,x)=>{p=(p%1+1)%1;if(p<.5)return[x,.07,a*(1-4*p)];const k=(p-.5)*2;return[x,.07+.3*Math.sin(k*Math.PI),-a+2*a*E.io(k)]};
  const bob=.035*Math.sin(c*2*TAU),by=dribble(u)[1],sw=Math.cos(c*TAU);
  const P={h:[0,.84+bob,-.02],c:[.02,1.26+bob,.17],n:[0,1.53+bob,.33],L:[-.36,1.12+.08*sw,.34-.14*sw],R:[.37,Math.max(.98,by+.15),.36],l:leg(c,-.12),r:leg(c+.5,.13),d:[0,1,0],hy:.16*sw,sy:-.2-.12*sw,ny:.12};
  const o={};for(const k in R)o[k]=Array.isArray(R[k])?mix3(R[k],P[k],w):lerp(R[k],P[k],w);return o;
}
const runCam=u=>add([0,0,runZ(u)],K(u,[[-.2,[2.2,.85,1.5]],[.5,[2.2,.7,1.35]],[1.9,[2.45,.6,-.7]]]));
const shot={
  hit:1.02,hit2:HOOP,grab:.4,b1:.45,
  ball(u){
    if(u<1.02)return[K(u,[[-.4,1.35],[.4,.11,E.lin],[.66,.12],[.86,.1],[1.02,.12]]),K(u,[[-.4,2.0],[.4,1.2,E.in],[.66,.97],[.86,1.97,E.in],[1.02,2.47,E.lin]]),K(u,[[-.4,.5],[.4,.47,E.lin],[.66,.46],[.86,.3],[1.02,.34,E.lin]])];
    if(u<HOOP){const k=(u-1.02)/(HOOP-1.02);return[lerp(.12,0,k),lerp(2.47,3.05,k)+4*1.75*k*(1-k),lerp(.34,6.5,k)]}
    if(u<FLOOR){const k=(u-HOOP)/(FLOOR-HOOP);return[0,lerp(3.05,.17,.75*k+.25*k*k),lerp(6.5,6.4,k)]}
    const k=(u-FLOOR)/1.5;return[-.1*k,lerp(.17,1.35,k)+4*.5*k*(1-k),lerp(6.4,5.2,k)]},
  rad:u=>.17,len:u=>u<HOOP?14:1.5,
  cam(u){const b=shot.ball(u),e=ramp(u,1.04,1.5),h=ramp(u,1.75,2.3),d=ramp(u,2.4,3.1);
    const off=orb(K(u,[[1,1.15],[2.2,1.4]]),-.25,K(u,[[1.1,-.6],[2.2,.75]])),fix=add(shot.ball(2.2),off);
    let p=mix3(K(u,[[-.2,[2.75,1.15,-1.5]],[.66,[2.35,.75,-1.25]],[1.04,[2.3,.7,-1.3]]]),add(b,off),e);p=mix3(runCam(u+DR),p,ramp(u,.15,.8));
    p=mix3(mix3(p,fix,ramp(u,2.0,2.3)),[.4,.95,4.45],d);
    let q=mix3(K(u,[[-.2,[.15,1.35,.9]],[.66,[.15,1.45,1.1]],[1.04,[.1,2.15,1.2]]]),add(b,[0,.14,0]),ramp(u,1.03,1.25));q=mix3(add([.1,1.12,.15],[0,0,runZ(u+DR)]),q,ramp(u,.1,.75));
    q=mix3(mix3(q,[0,3.2,6.5],.6*h*(1-d)),add(b,[0,.16,0]),d);
    setCam(p,q,K(u,[[-1.2,.92],[0,.88],[1,.82],[1.6,.95]]),K(u,[[-1.5,-.07],[-.5,.06],[1,-.08],[1.7,.1],[2.35,-.05],[3.8,.08]]),K(u,[[1.5,.5],[1.95,.66],[3.3,.64],[3.9,.54]]))},
  world(u,t){
    const G=g.createLinearGradient(0,0,0,H);G.addColorStop(0,C.blue2);G.addColorStop(.75,'#3B6BFF');g.fillStyle=G;g.fillRect(0,0,W,H);
    const s=proj([8,20,50]);spray(C.lime,s[0],s[1],W*.8,.6);const q=proj([-20,22,40]);spray(C.navy,q[0],q[1],W*1.1,.8);
    poly([[-60,0,-50],[60,0,-50],[60,0,60],[-60,0,60]],C.navy8);
    const X=7.5,z0=-14,z1=8.1;poly([[-X-1.6,.001,z0],[X+1.6,.001,z0],[X+1.6,.001,z1+1.6],[-X-1.6,.001,z1+1.6]],C.red);
    poly([[-X,.002,z0],[X,.002,z0],[X,.002,z1],[-X,.002,z1]],'#F3CB95');
    for(let i=0;i<25;i+=2)poly([[-X+i*.6,.003,z0],[-X+i*.6+.6,.003,z0],[-X+i*.6+.6,.003,z1],[-X+i*.6,.003,z1]],'#EABB7E');
    poly([[-2.45,.004,2.3],[2.45,.004,2.3],[2.45,.004,z1],[-2.45,.004,z1]],C.blue2);
    for(const x of[-2.45,2.45])gline([x,.006,2.3],[x,.006,z1],.07,C.white);gline([-2.45,.006,2.3],[2.45,.006,2.3],.07,C.white);
    arc([0,.006,2.3],1.8,Math.PI,TAU,.07,C.white,30);arc([0,.006,6.5],6.7,Math.PI,TAU,.07,C.white,56);
    for(const x of[-X,X])gline([x,.006,z0],[x,.006,z1],.08,C.white);gline([-X,.006,z1],[X,.006,z1],.08,C.white);
    bowl([0,0,-2],20,1.1,9,C.navy,{lights:[],trim:C.blue,wall:C.white,crowd:[C.lime,C.white,C.red]});
    /* stand, board, far half of the hoop */
    part([[[0,0,9.6],.16],[[0,2.9,9.2],.13]],C.navy,C.night);part([[[0,2.9,9.2],.12],[[0,3.4,7.0],.08]],C.navy,C.night);part([[[-.4,.1,9.7],.14],[[.4,.1,9.7],.14]],C.lime,C.limeD);
    const bd=(x,y0,y1,z,f,st,w)=>poly([[-x,y0,z],[x,y0,z],[x,y1,z],[-x,y1,z]],f,st,w),px=proj([0,3.5,6.95])[2];
    bd(.95,2.88,4.05,6.96,C.navy7,C.white,.06*px);bd(.32,3.12,3.62,6.95,null,C.red,.05*px);
    part([[[0,3.05,6.93],.05],[[0,3.05,6.8],.04]],C.red,C.redD);net(u,false);if(u>=2.6)net(u,true);
    disc([.02,.008,.02+runZ(u+DR)],.42,'rgba(11,22,51,.28)');
    const fig=()=>figure(hooper(u+DR),[0,0,runZ(u+DR)],0,{top:C.lime,topD:C.limeD,short:C.navy,shortD:C.night,sock:C.white,sockD:C.pale,shoe:C.red,shoeD:C.redD,sole:C.white,num:'11',numC:C.navy,shortB:-.2,sockB:-.1});
    if(u<2.1)fig();
    shadow(s3.ball(u+DR),.2,'rgba(7,16,38,.4)');
    for(let n=0;n<3;n++){const tb=DRIB+(n+.5)*BEAT,k=(u+DR-tb)/.4;if(k>0&&k<1){const p=dribble(tb);arc([p[0],.01,p[2]],.12+k*.55,0,TAU,.1*(1-k),C.red,30);arc([p[0],.012,p[2]],.08+k*.32,0,TAU,.07*(1-k),C.white,30)}}
    if(u>FLOOR&&u<FLOOR+.45){const k=(u-FLOOR)/.45;arc([0,.01,6.4],.2+k*1.1,0,TAU,.16*(1-k),C.lime,36);arc([0,.01,6.4],.1+k*.7,0,TAU,.1*(1-k),C.white,36)}
    if(u>1.2&&u<2.3)streaks(shot.ball(u),[0,.3,1],t,30,C.white,.45*ramp(u,1.2,1.5)*(1-ramp(u,1.9,2.3)));
  },
  over(u){if(u>1.6&&u<2.6&&view(shot.ball(u))[2]>len(sub(cam.p,RIM))-RR*1.1)net(u,true)},
  cols:['#FF8A2B',C.lime,C.white,C.navy,C.red,C.lime3,C.white],bcols:[C.white,C.lime,'#FF8A2B'],spin:[6,.7]
};
const s3={
  hit:shot.hit+DR,hit2:HOOP+DR,floor:FLOOR+DR,b1:shot.b1,rad:shot.rad,cols:shot.cols,bcols:shot.bcols,spin:shot.spin,
  len:u=>u<.42?4*(1-ramp(u,.28,.42)):u<2?.75*ramp(u,.5,.7)*(1-ramp(u,1.8,2)):u<shot.hit+DR?0:shot.len(u-DR),
  ball(u){
    if(u>2.02)return shot.ball(u-DR);
    const z=runZ(u),hold=[.12,1.2,z+.47],fly=[lerp(1.3,.12,clamp((u+.4)/.78)),K(u,[[-.4,1.75],[.38,1.2,E.in]]),z+lerp(.95,.47,clamp((u+.4)/.78))];
    if(u<.38)return fly;const a=mix3(hold,dribble(u),ramp(u,.38,.5));return mix3(a,shot.ball(u-DR),ramp(u,1.8,2.02))},
  cam:u=>shot.cam(u-DR),world:(u,t)=>shot.world(u-DR,t),over:u=>shot.over(u-DR)
};
/* ---------- 4. Tennis ---------- */
const hop=(u,a,b,h0,h1,top)=>{const k=clamp((u-a)/(b-a));return lerp(h0,h1,k)+4*top*k*(1-k)};
const s4={
  hit:.75,hit2:1.7,
  ball(u){const y=u<.75?K(u,[[-.4,3.4],[.75,1.12,E.lin]]):u<1.7?hop(u,.75,1.7,1.12,1.15,.75):u<2.9?hop(u,1.7,2.9,1.15,.16,.55):u<4.1?hop(u,2.9,4.1,.16,1.5,.5):1.5+(u-4.1)*.1;
    return[K(u,[[-.4,.1],[.75,.28,E.lin],[1.7,-.1,E.lin],[2.9,.25,E.lin],[4.6,0]]),y,K(u,[[-.4,5],[.75,.62,E.lin],[1.7,21.3,E.lin],[2.9,8.2,E.lin],[4.3,3.4,E.out],[5,2.7]])]},
  rad:u=>K(u,[[.75,.13],[1.7,.17],[2.9,.2]]),
  cam(u){const e=ramp(u,.8,1.65);
    const p=K(u,[[-.2,[.75,1.3,-2.3]],[.75,[.55,1.15,-1.45]],[.85,[.55,1.2,-1.4]],[1.66,[.75,1.1,18.0],E.io],[1.8,[.7,1.1,18.1]],[2.9,[.55,1.0,6.0],E.lin],[4.3,[-.5,1.2,1.9],E.out]]);
    const g1=K(u,[[.75,[.0,1.2,1]],[1.2,[0,1.3,14]],[1.66,[.1,1.1,22]],[1.95,[.1,1.35,22]],[2.9,[.15,1.45,12]],[4.3,[0,1.62,9]]]);
    const bb=s4.ball(u),tk=.88*ramp(u,.8,1.05)*(1-ramp(u,1.9,2.6));setCam(p,mix3(g1,add(bb,[0,0,.4]),tk),K(u,[[0,.85],[.75,.8],[1.66,.85],[2.9,.92]]),K(u,[[0,-.08],[.75,.1],[1.66,-.1],[2.9,.06],[4.6,-.07]]),K(u,[[1.8,.5],[2.4,.6]]))},
  world(u,t){
    g.fillStyle=C.cool;g.fillRect(0,0,W,H);
    const s=proj([-18,20,60]);spray('#8FB0FF',s[0],s[1],W*.95,.8);const q=proj([24,16,60]);spray(C.lime,q[0],q[1],W*.75,.95);
    poly([[-90,0,-60],[90,0,-60],[90,0,90],[-90,0,90]],C.navy7);
    poly([[-9,.001,-8],[9,.001,-8],[9,.001,31],[-9,.001,31]],C.navy);
    poly([[-5.4,.002,-.5],[5.4,.002,-.5],[5.4,.002,23.5],[-5.4,.002,23.5]],C.blue);
    for(const x of[-5.4,5.4,-4.1,4.1])gline([x,.005,-.5],[x,.005,23.5],.09,C.white);
    for(const z of[-.5,23.5])gline([-5.4,.005,z],[5.4,.005,z],.12,C.white);for(const z of[5.1,17.9])gline([-4.1,.005,z],[4.1,.005,z],.09,C.white);gline([0,.005,5.1],[0,.005,17.9],.09,C.white);
    bowl([0,0,11],34,1.2,8.5,C.navy,{lights:[],trim:C.lime,wall:C.blue,mast:C.navy,board:C.navy,bulb:C.lime,crowd:[C.lime,C.white,C.red]});
    const opp=()=>{disc([.62,.006,22.2],.5,'rgba(7,16,38,.4)');
      figure(poseAt(u,later(PO.ten,.95)),[.55,0,22],Math.PI,{top:C.red,topD:C.redD,short:C.white,shortD:'#B9C6E6',sock:C.white,sockD:C.pale,shoe:C.white,shoeD:C.pale,cap:C.white,capD:C.pale,pony:1,skin:C.skin},{tool:(a,d,h,e)=>racket(a,d,h,e,C.lime),grip:1,front:u>1.3})};
    const net=()=>{g.globalAlpha=.9;const ln=(a,b,w)=>poly([add(a,[0,w,0]),add(b,[0,w,0]),sub(b,[0,w,0]),sub(a,[0,w,0])],C.white);ln([-6,.98,11.5],[6,.98,11.5],.05);
      if(Math.abs(cam.p[2]-11.5)>.5){const v=(x)=>poly([[x-.008,0,11.5],[x+.008,0,11.5],[x+.008,.95,11.5],[x-.008,.95,11.5]],'rgba(255,255,255,.5)');for(let x=-6;x<=6;x+=.16)v(x);for(let y=.1;y<.95;y+=.13)ln([-6,y,11.5],[6,y,11.5],.006)}g.globalAlpha=1;
      for(const x of[-6,6])part([[[x,0,11.5],.05],[[x,1.05,11.5],.05]],C.lime,C.limeD)};
    opp();if(cam.p[2]<11.4)net();
    shadow(s4.ball(u),.22,'rgba(7,16,38,.5)');
    if(u>2.9&&u<3.35){const k=(u-2.9)/.45;arc([.25,.01,8.2],.2+k*1.1,0,TAU,.16*(1-k),C.lime,36);arc([.25,.01,8.2],.1+k*.7,0,TAU,.1*(1-k),C.white,36)}
    if(u<1.3)figure(poseAt(u,PO.ten),[-.62,0,.05],0,{top:C.lime,topD:C.limeD,short:C.navy,shortD:C.night,sock:C.white,sockD:C.pale,shoe:C.white,shoeD:C.pale,cap:C.navy,capD:C.night,num:'9',numC:C.navy},{tool:(a,d,h,e)=>racket(a,d,h,e,C.white),grip:1,front:u>.55});
    if(u>.8)streaks(s4.ball(u),[0,0,u<1.7?1:-1],t,30,u<1.7?C.lime:C.blue2,.5);
  },
  cols:[C.lime,C.white,C.navy,C.lime3,C.white,C.lime,C.red],bcols:[C.lime,C.white,C.red],spin:[-6,.9]
};

/* ---------- timeline ---------- */
const SC=[s1,s2,s3,s4],BALLS=['foot','cricket','basket','tennis'],T0=[0,3.8,7.4,13,17.9],END=22.4;
const TEXT=[
  {in:1.5,out:3.55,lines:['ORGANISE','A TOURNAMENT'],c:[C.white,C.lime],hold:2.5},
  {in:1.35,out:3.35,lines:['CHALLENGE','ANY TEAM'],c:[C.navy,C.navy],hold:2.4},
  {in:.75,out:5.2,lines:['WATCH','HIGHLIGHTS'],c:[C.white,C.lime],hold:2.4},
  {in:2.0,out:4.6,lines:['BUILD YOUR','SPORTS','PASSPORT'],c:[C.navy,C.navy,C.navy],hold:3.6}];
const FONT='italic 800 100px "Barlow Condensed"';
let safeT=0,safeB=0,chrome=true;
function words(i,u,alpha=1){
  const T=TEXT[i];if(u<T.in||u>T.out+.2)return;const pad=W*.065,w=W-pad*2,cap=W*(T.lines.length>2?.29:.4);let y=safeT+(chrome?74:W*.1)+H*.012;
  T.lines.forEach((s,j)=>{
    g.font=FONT;const m=g.measureText(s).width,sz=Math.min(w/m*100,cap),h=sz*.74,a=ramp(u,T.in+j*.1,T.in+.42+j*.1,E.out5);
    g.save();g.beginPath();g.rect(0,y-sz*.06,W,h+sz*.1);g.clip();
    g.translate(pad+(1-a)*(j%2?W*.5:-W*.5),y+h+(1-a)*h*.9);g.transform(1,0,-.35*(1-a),1,0,0);g.globalAlpha=alpha;
    g.font=FONT.replace('100px',sz+'px');g.textAlign='left';g.textBaseline='alphabetic';g.fillStyle=T.c[j];g.fillText(s,-sz*.01,0);g.restore();
    y+=h+W*.034;
  });
}
function ballOn(i,u){const s=SC[i],p=proj(s.ball(u));return{x:p[0],y:p[1],r:s.rad(u)*p[2]}}
function drawWorld(i,u,t,B){              // B: where the ball is really drawn, so its trail stays attached
  const s=SC[i];s.cam(u);const b=ballOn(i,u);s.world(u,t);if(B?.hide)return words(i,u);
  const since=s.hit2&&u>=(s.floor||2.9)?(s.floor||2.9):s.hit2&&u>=s.hit2?s.hit2:u>=s.hit?s.hit:-.6;
  trail(s.ball,u,since,s.rad(u),s.len?s.len(u):since<0?4:14,s.cols,t,B?{dx:B.x-b.x,dy:B.y-b.y}:{});
  burst(s.ball(s.hit),(u-s.hit)/.34,s.bcols,s.b1||1);if(s.hit2)burst(s.ball(s.hit2),(u-s.hit2)/.34,s.bcols,.7);
  words(i,u);
}
const spin=t=>[-t*4.6-Math.sin(t)*.4,t*.9];
function render(ctx,w,h,t){
  g=ctx;W=w;H=h;t=clamp(t,0,END-.001);g.lineJoin='round';
  let i=3;while(i&&t<T0[i])i--;
  if(t>=T0[4]){finale(t-T0[4],t);return}
  const u=t-T0[i],full=Math.hypot(W,H)*.56,[a,b]=spin(t);
  /* liquid wipe (2→3) and iris (3→4): both worlds live, ball never leaves */
  const half=.34,n=Math.abs(t-T0[2])<half?2:Math.abs(t-T0[3])<half?3:0;
  if(n){
    const m=clamp((t-T0[n]+half)/(half*2)),e=E.io(m),ua=t-T0[n-1],ub=t-T0[n];
    SC[n-1].cam(ua);const A=ballOn(n-1,ua);SC[n].cam(ub);const Bb=ballOn(n,ub);
    const peak=Math.sin(m*Math.PI)*W*.1,B={x:lerp(A.x,Bb.x,e),y:lerp(A.y,Bb.y,e),r:lerp(A.r,Bb.r,e)+peak};
    drawWorld(n-1,ua,t,B);
    const shape=q=>{g.beginPath();
      if(n===2){const x=W*1.35-q*W*2.1;g.moveTo(W*3,-9);for(let y=-10;y<=H+20;y+=14)g.lineTo(x+Math.sin(y*.011+t*6)*W*.13+Math.sin(y*.027-t*9)*W*.05+(y-H/2)*.16,y);g.lineTo(W*3,H+20)}
      else{const R=q*full*2.3;for(let k=0;k<=90;k++){const an=k/90*TAU,rr=R*(1+.07*Math.sin(an*5+t*8)+.04*Math.sin(an*9-t*6));g.lineTo(B.x+Math.cos(an)*rr,B.y+Math.sin(an)*rr)}}
      g.closePath()};
    const Q=k=>E.io(clamp(m*1.28-k)),bands=n===2?[C.red,C.navy,C.white]:[C.white,C.lime,C.navy];
    bands.forEach((c,k)=>{shape(Q(k*.06));g.fillStyle=c;g.fill()});
    g.save();shape(Q(.2));g.clip();drawWorld(n,ub,t,B);g.restore();
    ball(BALLS[n-1],BALLS[n],ramp(m,.28,.72),B.x,B.y,B.r,a,b);return;
  }
  drawWorld(i,u,t);let B=ballOn(i,u),A0=BALLS[i],A1=A0,m=0;
  /* ball fills the screen (1→2 and 4→end) */
  const up=i===0?T0[1]:i===3?T0[4]:99,k=Math.max(ramp(t,up-.48,up-.04,E.in3),i===1?1-ramp(u,.05,.5,E.out3):0);
  if(i===0){A1='cricket';m=ramp(t,up-.3,up-.02,E.lin)}
  if(k>0)B={x:lerp(B.x,W/2,k),y:lerp(B.y,H/2,k),r:lerp(B.r,full*1.12,k)};
  ball(A0,A1,m,B.x,B.y,B.r,a,b);if(!k)SC[i].over?.(u);
}
function finale(v,t){
  const G=g.createLinearGradient(0,0,0,H);G.addColorStop(0,C.navy);G.addColorStop(1,C.navy8);g.fillStyle=G;g.fillRect(0,0,W,H);
  spray(C.blue,W*.9,H*.36,W*.95,.55*ramp(v,.2,1));
  const M=W*.062,card=W*.17,bot=safeB+M*.9,by=H-bot-card-M*.6-W*.075,bx=W-M-W*.075,br=W*.075,fl=by+br;
  /* floor line the ball lands on */
  g.strokeStyle='rgba(255,255,255,.14)';g.lineWidth=1.5;for(const r of[.5,.78]){g.beginPath();g.arc(W*.5,H*1.02,W*r*ramp(v,.1,.9,E.out3)+1,Math.PI,TAU);g.stroke()}
  const L=self.LOGO,lw=W*.5,q=ramp(v,.45,.95,E.out5);
  if(L){g.save();g.globalAlpha=q;g.translate(M,safeT+(chrome?30:0)+H*.085-(1-q)*20);g.scale(lw/1512,lw/1512);g.fillStyle=C.lime;g.fill(L,'evenodd');g.restore()}
  const hl=['EVERY GAME','STARTS HERE.'],ww=W-M*2;let y=safeT+(chrome?30:0)+H*.085+lw*.29+H*.035;
  hl.forEach((s,j)=>{g.font=FONT;const sz=ww/g.measureText(s).width*100,h=sz*.74,a=ramp(v,.75+j*.12,1.25+j*.12,E.out5);g.save();g.beginPath();g.rect(0,y-sz*.06,W,h+sz*.1);g.clip();g.font=FONT.replace('100px',sz+'px');g.textAlign='left';g.textBaseline='alphabetic';g.fillStyle=j?C.lime:C.white;g.fillText(s,M,y+h+(1-a)*h*1.1);g.restore();y+=h+W*.034});
  y+=H*.022;const gap=Math.min(W*.135,(by-W*.12-y)/4);
  ['Organise a tournament','Challenge any team','Watch highlights','Build your sports passport'].forEach((s,j)=>{
    const a=ramp(v,1.1+j*.11,1.5+j*.11,E.back),r=W*.041,yy=y+gap*(j+.5);if(a<=0)return;
    ballFace(BALLS[j],M+r,yy,r*Math.max(.01,a),-.5+j*.4+(1-a)*3,.35+j*.5);
    g.globalAlpha=clamp(a);g.fillStyle=C.white;g.textAlign='left';g.textBaseline='middle';g.font=`800 ${W*.047}px Barlow`;g.fillText(s,M+r*2+W*.04+(1-a)*W*.12,yy);g.globalAlpha=1;
  });
  const c=ramp(v,1.55,2,E.out3);g.globalAlpha=c;g.fillStyle=C.white;g.textAlign='left';g.textBaseline='middle';g.font=`800 ${W*.036}px Barlow`;g.letterSpacing=W*.006+'px';g.fillText('GET STARTED',M,by);g.letterSpacing='0px';
  const cy=H-bot-card+(1-c)*20;g.fillStyle='rgba(255,255,255,.08)';g.strokeStyle='rgba(255,255,255,.18)';g.lineWidth=1.5;g.beginPath();g.roundRect(M,cy,ww,card,W*.05);g.fill();g.stroke();
  g.fillStyle='rgba(215,255,0,.14)';g.beginPath();g.roundRect(M+W*.028,cy+card/2-W*.056,W*.112,W*.112,W*.036);g.fill();
  const ex=M+W*.084,ey=cy+card/2;g.strokeStyle=C.lime;g.lineWidth=W*.005;g.beginPath();g.moveTo(ex-W*.028,ey);g.quadraticCurveTo(ex,ey-W*.036,ex+W*.028,ey);g.quadraticCurveTo(ex,ey+W*.036,ex-W*.028,ey);g.stroke();g.beginPath();g.arc(ex,ey,W*.0085,0,TAU);g.stroke();
  g.fillStyle=C.white;g.font=`800 ${W*.041}px Barlow`;g.fillText('Continue as guest',M+W*.17,ey-W*.023);g.fillStyle='rgba(255,255,255,.66)';g.font=`400 ${W*.033}px Barlow`;g.fillText('Look around first, sign up later',M+W*.17,ey+W*.027);g.globalAlpha=1;
  /* the ball shrinks, drops, bounces and becomes the button */
  const full=Math.hypot(W,H)*.63,R=K(v,[[0,full],[.5,W*.19,E.out3],[1.5,br]]),drop=(a,b,top)=>{const k=(v-a)/(b-a);return 4*top*k*(1-k)};
  let Y=v<.5?lerp(H/2,H*.46,ramp(v,0,.5)):v<.85?lerp(H*.46,fl-R,E.in((v-.5)/.35)):fl-R-(v<1.3?drop(.85,1.3,H*.15):v<1.6?drop(1.3,1.6,H*.05):v<1.78?drop(1.6,1.78,H*.014):0);
  const X=K(v,[[0,W/2],[.5,W*.42],[1.6,bx,E.lin]]),hit=[.85,1.3,1.6].reduce((s,x,i)=>s+Math.max(0,1-Math.abs(v-x)/.06)*[.28,.16,.08][i],0);
  const pulse=v>2.2?Math.max(0,Math.sin((v-2.2)*4.2)):0;if(pulse){g.strokeStyle=C.lime;g.globalAlpha=.45*(1-pulse);g.lineWidth=2;g.beginPath();g.arc(X,Y,R*(1+pulse*.45),0,TAU);g.stroke();g.globalAlpha=1}
  const A=ramp(v,1.55,1.85),sp=spin(T0[4]+Math.min(v,1.6)*1.4);g.save();g.translate(X,Y+R);g.scale(1+hit,1-hit);ballFace('tennis',0,-R,R,sp[0],sp[1]);
  if(A){g.globalAlpha=A;g.fillStyle=C.lime;g.beginPath();g.arc(0,-R,R,0,TAU);g.fill();g.strokeStyle=C.navy;g.lineWidth=R*.12;g.lineCap='round';const z=R*.34;g.beginPath();g.moveTo(-z,-R);g.lineTo(z,-R);g.moveTo(z*.25,-R-z*.75);g.lineTo(z,-R);g.lineTo(z*.25,-R+z*.75);g.stroke()}
  g.restore();g.globalAlpha=1;
  self.CTA={x:bx,y:by,r:br};
}
