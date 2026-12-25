"use strict";
const $=id=>document.getElementById(id), cvs=$("screen"), ctx=cvs.getContext("2d",{alpha:true}),
 PI=Math.PI, TAU=2*PI, sin=Math.sin,cos=Math.cos,rand=Math.random,hyp=Math.hypot,clamp=(n,a,b)=>Math.max(a,Math.min(n,b)),pick=a=>a[Math.floor(rand()*a.length)];
const arena=19;
let W,H,dpr;
function resize(){
 W=innerWidth;H=innerHeight;dpr=Math.min((devicePixelRatio||1)*(quality==="HD"?1.25:1),quality==="Lite"?1.35:2.5,Math.sqrt(4147200/W/H));
 cvs.width=Math.round(W*dpr);cvs.height=Math.round(H*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);
}
resize();
function circ(c,x,y,r,color){c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,TAU);c.fill()}
function glow(c,x,y,r,color,strength=1){
 const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,color);g.addColorStop(1,color.slice(0,7)+'00');c.globalAlpha=strength;c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);c.globalAlpha=1;
}
// Convex sections of a mesh, built around an arbitrary axis in world units.
function cross(a,b){return [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]}
function unit(a){let d=hyp(...a)||1;return a.map(v=>v/d)}
function diff(a,b){return a.map((v,k)=>v-b[k])}
function model(){return {p:[],f:[]}}
function section(m,a,b,r1,r2,color,n=6,squash=1,phi=0){
 const axis=unit(diff(b,a)),u=unit(cross(axis,Math.abs(axis[2])<.94?[0,0,1]:[0,1,0])),v=cross(axis,u);
 let base=m.p.length;
 for(let h=0;h<2;h++)for(let j=0;j<n;j++){
 let t=TAU*j/n+phi,r=h?r2:r1;
 m.p.push((h?b:a).map((w,k)=>w+r*(cos(t)*u[k]+sin(t)*v[k]*squash)))
 }
 function face(ids){
 let [i,j,k]=ids,normal=unit(cross(diff(m.p[j],m.p[i]),diff(m.p[k],m.p[i])));
 m.f.push({ids,normal,color})
 }
 let top=[],bottom=[];
 for(let j=0;j<n;j++){let i=base+j,k=base+(j+1)%n;face([i,k,k+n,i+n]);bottom.unshift(i);top.push(i+n)}
 if(r1>.015)face(bottom);if(r2>.015)face(top);
}
function pillar(m,x,y,z,h,r,b,col,n=6,sq=1,phi=0){section(m,[x,y,z],[x,y+h,z],r,b,col,n,sq,phi)}
function block(m,x,y,z,w,h,d,c){pillar(m,x,y,z,h,w*.7071,w*.7071,c,4,d/w,PI/4)}
function stone(m,x,y,z,w,h,d,c,n=7){
 pillar(m,x,y-h*.5,z,h*.52,w*.33,w*.52,c,n,d/w);
 pillar(m,x,y+h*.02,z,h*.48,w*.52,w*.28,c,n,d/w)
}
const white='#fff1db',red='#f53120',dark='#151831',gold='#ffb536',cream='#ffdbab';
function enemyModel(type){
 let m=model(),boss=type===3,big=type>=2,skin=['#353055','#583676','#53223e','#8f2032'][type],mask=big?'#ef432c':'#d7cdea';
 pillar(m,0,.1,0,.6,.07,.45,skin,7);pillar(m,0,.7,0,.44,.45,.28,skin,7);
 if(big){
 for(let d of [-1,1]){
 stone(m,d*.49,.67,0,.48,.62,.66,skin);
 pillar(m,d*.5,.34,.07,.16,.225,.245,gold,6);
 section(m,[d*.5,.82,.07],[d*.78,1.16,.06],.14,.005,mask,5);
 }
 }
 stone(m,0,.93,.205,.83,.76,.59,mask,6);
 for(let d of [-1,1]){
 section(m,[d*.24,1.13,.15],[d*.43,boss?1.95:1.55,-.06],.13,.006,big?gold:skin,5);
 section(m,[d*.07,1.02,.52],[d*.29,1.119,.4],.053,.026,dark,5);
 section(m,[d*.09,1.055,.535],[d*.24,1.117,.46],.028,.018,big?'!#fffa8a':'!#ff374f',5);
 if(type===1)section(m,[d*.27,.9,0],[d*.87,1.21,-.19],.22,.004,'#d966da',5,.44);
 }
 if(boss){pillar(m,0,1.25,0,.31,.32,.4,gold,7);pillar(m,0,1.53,0,.33,.2,.004,red,5)}
 stone(m,0,1.265,.28,.105,.13,.14,big?gold:red,4);
 return m
}
const monsters=[0,1,2,3].map(enemyModel);
function lantern(){
 let m=model();pillar(m,0,0,0,.23,.47,.35,'#45495c',6);pillar(m,0,.22,0,.68,.19,.15,'#596374');
 pillar(m,0,.84,0,.18,.41,.38,'#55526a');pillar(m,0,1,0,.53,.27,.25,'!#ffd574',6);
 for(let a=0;a<6;a++)pillar(m,.27*cos(a*PI/3),1,.27*sin(a*PI/3),.54,.035,.035,'#5f2d24',4);
 pillar(m,0,1.52,0,.12,.52,.52,'#222035');pillar(m,0,1.64,0,.27,.5,.1,'#515468');pillar(m,0,1.86,0,.23,.13,.005,gold);return m
}
function gate(){
 let m=model();
 for(let d of [-1,1]){
 let x=2.45*d;
 pillar(m,x,0,0,4.7,.24,.2,'#d83a20',9);pillar(m,x,0,0,.85,.29,.26,dark);pillar(m,x,.84,0,.12,.26,.26,gold);
 block(m,x,4.6,0,.7,.26,.65,'#bf301c')
 }
 block(m,0,3.54,0,6.45,.29,.21,'#c9361d');block(m,0,4.82,0,7.36,.44,.43,'#de3920');
 block(m,0,5.25,0,7.83,.24,.76,dark);block(m,0,3.77,.16,.74,1.14,.2,gold);block(m,0,3.85,.26,.61,1,.15,dark);
 for(let d of [-1,1])section(m,[3.74*d,5.36,0],[4.3*d,5.6,0],.28,.03,dark,4);
 for(let j=-5;j<=5;j++){let h=3.02+j*j*.016;section(m,[j*.4,h,0],[(j+1)*.4,3.02+(j+1)**2*.016,0],.04,.04,gold,4);if(j%2===0)block(m,j*.4,h-.36,0,.12,.37,.09,white)}
 return m
}
function maple(){
 let m=model();section(m,[0,0,0],[.25,2.4,0],.36,.21,'#372137');
 for(let i=0;i<6;i++){
 let a=i*2.39,x=cos(a)*1.48,z=sin(a)*1.48,y=2.4+i*.35;
 section(m,[.2,1.35+i*.33,0],[x,y,z],.16,.048,'#402233');
 for(let k=0;k<3;k++)stone(m,x+cos(k*2)*.62,y+k*.3,z+sin(k*2)*.62,2.4-k*.35,1.15,2.1-k*.22,pick(['#e33818','#b52328','#912137','#f14c1c']),6)
 }return m
}

const props=[],floor=document.createElement('canvas'),maps=[maple(),maple()],lamp=lantern(),torii=gate();
function buildArena(){
 let c=floor.getContext('2d');floor.width=floor.height=2400;c.translate(1200,1200);c.scale(40,40);
 c.fillStyle='#0c2437';c.fillRect(-30,-30,60,60);
 function path(a,color,w=0){c.beginPath();for(let pt of a)c.lineTo(...pt);c.closePath();if(w){c.strokeStyle=color;c.lineWidth=w;c.stroke()}else{c.fillStyle=color;c.fill()}}
 function band(r,w,col){c.beginPath();c.arc(0,0,r,0,TAU);c.strokeStyle=col;c.lineWidth=w;c.stroke()}
 for(let i=0;i<800;i++)circ(c,rand()*60-30,rand()*60-30,rand()*2,pick(['#153647','#113b47','#142e45','#11404b']));
 for(let j=-13;j<=13;j++)for(let i=-13;i<=13;i++){
 let x=i*1.6+(j%2)*.8,z=j*1.21,d=hyp(x,z);
 if(d>19.65|| (d>5.5&&Math.abs(z)>1.65&&Math.abs(x)>2.1&&Math.abs(d-13)>1.1&&rand()>.09))continue;
 let a=rand()*.28+.06,b=rand()*.2+.04;
 path([[x-.78+a,z-.586],[x+.75-b,z-.586],[x+.78,z-.58+b],[x+.78,z+.51],[x+.62,z+.58],[x-.78+b,z+.58],[x-.78,z+.58-b],[x-.78,z-.58+a]],pick(['#284457','#253e54','#223d53','#294357','#293e54']));
 }
 for(let i=0;i<9500;i++){
 let x=rand()*50-25,z=rand()*50-25,d=hyp(x,z);
 if(d<5.35|| (Math.abs(z)<1.9||Math.abs(x)<2.1||Math.abs(d-13)<1.4)&&rand()>.025)continue;
 c.save();c.translate(x,z);c.rotate(rand()*TAU);
 for(let j=0;j<4;j++)path([[0,0],[.09*j-.16,.12+rand()*.23],[.066*j-.17,.04]],pick(['#216062','#1c545d','#0d263b','#327676']));c.restore()
 }
 for(let i=0;i<40000;i++){c.fillStyle=pick(['#05132624','#77c1d118']);c.fillRect(rand()*46-23,rand()*46-23,.03+rand()*.08,.03+rand()*.06)}
 let pattern='#adb69269';for(let r of [2.28,4.71,4.96,5.25,18.9,19.35])band(r,.046,pattern);
 for(let j=0;j<12;j++){
 c.rotate(TAU/12);path([[0,1.34],[.5,2.7],[0,4.34],[-.5,2.7]],pattern,.038);
 path([[0,3.98],[-.16,3.19],[0,2.82],[.16,3.19]],pattern);
 path([[-.17,4.83],[0,4.64],[.17,4.83],[0,5.02]],'#ebbc687f');
 }
 for(let i=0;i<2000;i++){
 let a=rand()*TAU,r=rand()*21;if(r<5&&rand()>.05)continue;
 c.save();c.translate(cos(a)*r,sin(a)*r);c.rotate(rand()*TAU);c.scale(.45+rand(),.45+rand());
 path([[-.13,0],[0,-.038],[-.05,-.094],[.06,-.035],[.15,0],[.035,.035],[-.04,.094],[-.02,.04]],pick(['#e25131','#923343','#ae3927','#e79942','#811f32']));c.restore()
 }
 function prop(m,x,z,a,s,t){props.push({m,x,z,a,s,t})}
 for(let i=0;i<60;i++){
 let a=i/60*TAU,r=21.5+rand()*2,x=cos(a)*r,z=sin(a)*r;
 if(Math.abs(x)<3.8)continue;
 let m=model();stone(m,0,.4,0,3,1+rand()*2,2.6,'#28374a',6);prop(m,x,z,a,1,'rock');
 if(i%2===0&&Math.abs(x)>8)prop(pick(maps),x,z,a,.72+rand()*.46,'tree')
 }
 prop(torii,0,-18.7,0,1,'gate');prop(torii,0,20,0,1,'gate');
 for(let s of [-1,1])for(let t of [-1,1]){
 for(let [X,Z] of [[5,4.5],[3.3,14.4],[13,3.5],[9.8,11]]){
 let x=X*s,z=Z*t;
 prop(lamp,x,z,.2,.91,'light');glow(c,x,z,2.65,'#fe8c30',.44);glow(c,x,z,1.24,'#ffb335',.45)
 }
 prop(pick(maps),s*10.4,t*7,s,1,'tree');
 prop(pick(maps),s*8.6,t*16,s,.84,'tree');
 let m=model();stone(m,0,.35,0,1.7,1.23,1.47,'#3f495a');stone(m,.76,.14,.49,1,.69,.8,'#525e68');
 prop(m,s*7.9,t*8.15,t,.96,'rock')
 }
 for(let o of props){glow(c,o.x,o.z,o.t==='light'?.7:2,'#03091c',.68)}
}
buildArena();
const sparks=Array.from({length:95},()=>[rand(),rand(),rand(),rand()]);
function menuFrame(t){
 ctx.clearRect(0,0,W,H);
 for(let [x,y,a,b] of sparks){
 let X=(x+.02*sin(a*7+t*.42)-.01*t+Math.ceil(.01*t)+1)%1*W,Y=(y-(.013+b*.028)*t+Math.ceil(.05*t))%1*H;
 let r=(1+sin(t*1.4+a*88))*(.3+b*.75);
 glow(ctx,X,Y,r*5+.05,previewMap===1?'#73dbff':'#ff8923',.48);circ(ctx,X,Y,r,previewMap===1?'#bcedff':'#ffd57b')
 }
}
const motes=Array.from({length:270},()=>[rand()*42-21,rand()*42-21,rand()*6]);

const silk='#274dc6',navy='#151d55',edge='#ffc560',edge2='#ab6133',ice='!#67faff';
function wizard(){
 const m=model(),hem=.31; m.legs=[];
 const trim=(x,y,z,h,r,c)=>pillar(m,x,y,z,h,r,r,c,12);
 const rod=(a,b,r,t,c)=>section(m,a,b,r,t,c,7);
 for(let d of [-1,1]){
  const x=d*.165,leg={d,start:m.p.length};
  rod([x,.76,0],[x,.44,0],.139,.107,'#262047');
  leg.shin=m.p.length;
  rod([x,.44,0],[x,.115,0],.11,.087,'#38243d');
  pillar(m,x,.205,0,.065,.114,.112,edge,10);
  leg.foot=m.p.length;
  stone(m,x,.115,-.047,.24,.21,.4,'#352136',9);
  pillar(m,x,.022,-.055,.052,.122,.125,'#21152d',10,1.6);
  leg.end=m.p.length;m.legs.push(leg)
 }
 m.body=m.p.length;
 // Layered split robe, belt, back panel and star embroidery.
 pillar(m,0,hem,.035,.65,.49,.263,navy,20,.87);
 pillar(m,0,hem+.09,.035,.60,.482,.27,silk,20,.87);
 pillar(m,0,hem+.08,.035,.046,.492,.48,edge,20,.87);
 pillar(m,0,.91,0,.54,.245,.37,silk,10,.79);
 pillar(m,0,.91,0,.16,.297,.29,'#602a21',10);
 trim(0,.92,0,.026,.307,edge);trim(0,1.053,0,.02,.305,edge);
 for(let d of [-1,1]){
  rod([d*.155,1,.23],[d*.228,hem+.105,.425],.016,.025,edge);
  stone(m,d*.27,1,.151,.093,.11,.09,edge);
 }
 for(let i=0;i<8;i++){
  const a=PI*i/4,l=i%2?.105:.174;
  rod([0,.69,.377],[sin(a)*l,.69+l*cos(a),.377-.25*l*cos(a)],.046,.003,'!#ffd16a')
 }
 stone(m,0,.69,.402,.075,.105,.06,ice);
 for(let d of [-1,1]){
  let armStart=m.p.length;
  let arm=d>0?-.18:-.015;
  rod([d*.32,1.37,0],[d*.5,1.05,arm],.167,.137,navy);
  rod([d*.49,1.05,arm],[d*.61,d>0?1.18:.85,arm-.19],.146,.092,silk);
  stone(m,d*.62,d>0?1.18:.83,arm-.21,.17,.19,.2,'#763f35');
  m[d>0?"right":"left"]=[armStart,m.p.length];
  for(let i=0;i<2;i++){
   let x=d*(.42-i*.046),y=1.242+i*.117;
   pillar(m,x,y,0,.134,.21,.163,i?edge:silk,8,1.14);
   pillar(m,x,y,0,.035,.221,.209,edge,8,1.14)
  }
  stone(m,d*.4,1.43,.167,.117,.13,.087,ice)
 }
 // Scarf, collar and wind-blown ends.
 pillar(m,0,1.436,0,.14,.302,.266,red,10);
 m.scarf=m.p.length;
 for(let d of [0,1]){
  const at=t=>[-.14-(.51+d*.19)*t,1.5-(.6-.19*d)*t+.06*sin(5*t),.201+.67*t];
  for(let i=0;i<8;i++){
   let f=i/8;
   section(m,at(f),at(f+.125),.09-.054*f,.093-.055*(f+.125),i===6?edge:d?'#fa4e2d':'#c91b23',7,.33)
  }
 }
 m.head=m.p.length;
 stone(m,0,1.698,-.025,.47,.48,.455,'#231b40');
 for(let d of [-1,1])stone(m,d*.089,1.669,-.236,.079,.049,.033,ice);
 pillar(m,0,1.764,0,.048,.61,.618,edge,28);
 pillar(m,0,1.809,0,.088,.62,.34,silk,28);
 pillar(m,0,1.882,0,.152,.35,.29,navy,12);
 pillar(m,0,1.896,0,.057,.355,.331,edge,12);
 rod([0,2,0],[.055,2.287,.039],.3,.185,silk);
 rod([.055,2.275,.039],[-.107,2.51,.068],.19,.084,silk);
 rod([-.107,2.51,.068],[-.32,2.485,.084],.09,.004,edge);
 stone(m,0,1.956,.321,.122,.153,.095,ice,5);
 // Crescent staff with a hovering crystal.
 m.staff=m.p.length;
 let h=0,x=.713;
 rod([.56,.078+h,-.4],[x,1.88+h,-.389],.039,.046,'#925531');
 rod([.615,.67+h,-.4],[.65,1.03+h,-.389],.052,.049,edge);
 rod([x,1.64+h,-.389],[x,1.87+h,-.389],.084,.062,edge);
 for(let d of [-1,1]){
  let t=[x+d*.16,1.99+h,-.39];
  rod([x,1.8+h,-.39],t,.045,.035,edge);rod(t,[x+d*.154,2.18+h,-.39],.035,.004,edge)
 }
 pillar(m,x,1.907+h,-.39,.18,.004,.105,'!#299eff',5);
 pillar(m,x,2.087+h,-.39,.192,.105,.004,ice,5);
 return m
}
const idleMage=wizard();
const skies=new Image();skies.src='realms.webp';
let regionId=0;
const sky=new Image();sky.src='sky.webp';
let texture=new Uint32Array(floor.getContext('2d').getImageData(0,0,2400,2400).data.buffer);
const screen3d=document.createElement('canvas'),out=screen3d.getContext('2d');
let slowFrames=0,budget=1800000;
let pix,img,depth,RW,RH,scale,fl,X0,Y0,Z0,ca,sa,cp,sp,camYaw=0,elevation=.12,zoom=4.32,look=null;
// Orbit around the character. Shoulder offset is measured in world units
// along the camera's right vector, never in the character's movement axes.
let wideView=false,camOffset=0,desiredZoom=zoom,desiredPitch=elevation;
try{wideView=localStorage.solvaktView==='wide'}catch{}
function setView(wide,instant=false){
 wideView=wide;
 desiredZoom=wide?6.6:4.32;desiredPitch=wide?.33:.12;
 if(instant){zoom=desiredZoom;elevation=desiredPitch}
}
function switchView(){
 setView(!wideView,mode==='pause');
 try{localStorage.solvaktView=wideView?'wide':'shoulder'}catch{}
 if(mode==='play')hint(wideView?'Wide view':'Shoulder view',1.25);
 else if(mode==='pause')world(g)
}
function follow(dt){
 const ease=1-Math.exp(-11*dt);
 zoom+=(desiredZoom-zoom)*ease;
 elevation+=(desiredPitch-elevation)*ease
}
function setupCam(p){
 let k=Math.min(dpr,Math.sqrt(budget/(W*H)));
 if(RW!==Math.round(W*k)||RH!==Math.round(H*k)){
  RW=screen3d.width=Math.round(W*k);RH=screen3d.height=Math.round(H*k);scale=RW/W;
  if(!gpu){img=out.createImageData(RW,RH);pix=new Uint32Array(img.data.buffer);depth=new Float32Array(RW*RH)}
 }
 fl=RH*clamp(.65+.16*W/H,.69,.925);
 ca=cos(camYaw);sa=sin(camYaw);cp=cos(elevation);sp=sin(elevation);
 // Pull back a little on portrait displays to keep the staff on screen.
 const reach=zoom+clamp(.74-W/H,0,.4)*2;
 camOffset=Math.min(.94,clamp(.15*W/H,.065,.115)*RW*reach/fl)*clamp((6.4-zoom)/2.08,0,1);
 X0=p.x-sa*reach+ca*camOffset;Z0=p.z+ca*reach+sa*camOffset;
 Y0=1.16+reach*Math.tan(elevation+.13)+.245*p.y*p.y;
 if(!gpu){pix.fill(0);depth.fill(0)}
}
function project(x,y,z){
 let u=x-X0,v=z-Z0,h=Y0-y,a=u*ca+v*sa,d=u*sa-v*ca,q=d*cp+h*sp;
 return [RW*.5+a*fl/q,RH*.5+(h*cp-d*sp)*fl/q,1/q]
}
function panorama(){
 const horizon=H*(.5-sp/cp*fl/RH);
 ctx.fillStyle='#153653';ctx.fillRect(0,0,W,H);
 if(!sky.naturalWidth)return;
 const sw=Math.max(W*.98,H*1.78),sh=sw/3;
 let offset=W*.5-sw*(.5+camYaw*2/TAU),y=horizon-sh*.742;
 let n=Math.floor(-offset/sw);
 for(let i=n;offset+i*sw<W;i++){
  ctx.save();ctx.translate(offset+i*sw+(i%2?sw:0),y);if(i%2)ctx.scale(-1,1);if(regionId&&skies.naturalWidth)ctx.drawImage(skies,0,regionId===1?0:515,1536,507,0,0,sw+1,sh);
  else ctx.drawImage(sky,0,0,sw+1,sh);
  ctx.restore()
 }
}
function terrain(){
 const dmax=68;
 for(let y=Math.max(0,Math.floor(RH*.5-fl*sp/cp));y<RH;y++){
  let down=(y-RH*.5)/fl,q=Y0/(sp+cp*down);
  if(q<=0||q>dmax)continue;
  const forward=(q-Y0*sp)/cp,step=q/fl*40,du=ca*step,dv=sa*step;
  let u=(30+X0+forward*sa)*40-du*RW*.5,v=(30+Z0-forward*ca)*40-dv*RW*.5;
  let i=y*RW;
  for(let x=0;x<RW;x++,u+=du,v+=dv,i++){
   let r=(u-1200)*(u-1200)+(v-1200)*(v-1200);
   if(r>910000)continue;
   pix[i]=texture[(v|0)*2400+(u|0)];depth[i]=1/q
  }
 }
}
// Software Z-buffer. Inverse camera depth is linear across the projected triangle.
function triangle(a,b,c,col){
 const x0=a[0],y0=a[1],x1=b[0],y1=b[1],x2=c[0],y2=c[1];
 let det=(x1-x0)*(y2-y0)-(y1-y0)*(x2-x0);
 if(det>=-.01||a[2]<0||b[2]<0||c[2]<0)return;
 let yl=Math.max(0,Math.ceil(Math.min(y0,y1,y2))),yh=Math.min(RH-1,Math.floor(Math.max(y0,y1,y2)));
 let dzx=((b[2]-a[2])*(y2-y0)-(c[2]-a[2])*(y1-y0))/det,dzy=((x1-x0)*(c[2]-a[2])-(x2-x0)*(b[2]-a[2]))/det;
 for(let y=yl;y<=yh;y++){
  let l,r;
  if((y0<=y)!=(y1<=y)){l=x0+(x1-x0)*(y-y0)/(y1-y0);r=(y1<=y)!=(y2<=y)?x1+(x2-x1)*(y-y1)/(y2-y1):x2+(x0-x2)*(y-y2)/(y0-y2)}
  else{if((y1<=y)===(y2<=y))continue;l=x1+(x2-x1)*(y-y1)/(y2-y1);r=x2+(x0-x2)*(y-y2)/(y0-y2)}
  if(l>r){let t=l;l=r;r=t}
  let x=Math.max(0,Math.ceil(l)),last=Math.min(RW-1,Math.floor(r)),idx=y*RW+x,z=a[2]+(x-x0)*dzx+(y-y0)*dzy;
  for(;x<=last;x++,idx++,z+=dzx)if(z>depth[idx]){depth[idx]=z;pix[idx]=col}
 }
}
function tint(col,lit,fog){
 let glow=col[0]==='!',n=parseInt(col.slice(glow?2:1),16);
 if(glow)lit=1;
 let k=lit*(1-fog);
 return (255<<24)|(Math.min(255,(n&255)*k+fog*111)<<16)|(Math.min(255,((n>>8)&255)*k+fog*61)<<8)|Math.min(255,(n>>16)*k+fog*26)
}
function mesh(m,x,y,z,a,s=1,flash=false,frozen=false,pose=null){
 if(gpu)return gpu.draw(m,x,y,z,a,s,flash,frozen,pose);
 let u=cos(a),v=sin(a),fog=clamp(((x-X0)*sa-(z-Z0)*ca-9)*.018,0,.68);
 let pts=m.p.map((p,i)=>{
  if(pose)p=pose.vertex(p,i);
  return project(x+(p[0]*u+p[2]*v)*s,y+p[1]*s,z+(p[2]*u-p[0]*v)*s)
 });
 for(let f of m.f){
  let [i,j,k]=f.normal,nx=i*u+k*v,nz=k*u-i*v;
  let l=.59+.59*Math.max(0,-nx*.54+j*.72+nz*.43)+.13*Math.max(0,j);
  let c=flash?0xffbeeeff:tint(frozen?'#65ddff':f.color,l,fog);
  if(pose&&pose.blink>0)c=tint(j>.35?'#d9b3ff':'#8c53ef',l,0);
  let ids=f.ids;
  for(let i=2;i<ids.length;i++)triangle(pts[ids[0]],pts[ids[i-1]],pts[ids[i]],c)
 }
}


function point(x,y,z){
 let p=project(x,y,z);
 if(p[2]<=0||p[2]>.85||p[0]<0||p[0]>=RW||p[1]<0||p[1]>=RH)return;
 let near=gpu?gpu.near(p[0],p[1]):depth[(p[1]|0)*RW+(p[0]|0)];
 if(near>p[2]*1.14+.005)return;
 return [p[0]/scale,p[1]/scale,fl*p[2]/scale]
}
function ring(x,z,r,col,width=.04,fill=null){
 let n=r<1?18:r>9?128:48;
 ctx.beginPath();let prev=false,skip=false;
 for(let i=0;i<=n;i++){
  const a=i*TAU/n,p=project(x+r*sin(a),.02,z+r*cos(a));
  if(p[2]<0||p[2]>1){skip=true;prev=false;continue}
  if(prev)ctx.lineTo(p[0]/scale,p[1]/scale);else ctx.moveTo(p[0]/scale,p[1]/scale);prev=true
 }
 if(fill&&!skip){ctx.fillStyle=fill;ctx.fill()}
 if(col){ctx.strokeStyle=col;ctx.lineWidth=Math.max(1,width*fl/(scale*zoom));ctx.stroke()}
}
function seg(x,z,y,X,Z,Y,col,w){
 let a=project(x,y,z),b=project(X,Y,Z);
 if(a[2]<=0||b[2]<=0)return;
 ctx.lineWidth=w*fl*a[2]/scale;ctx.strokeStyle=col;ctx.beginPath();ctx.moveTo(a[0]/scale,a[1]/scale);ctx.lineTo(b[0]/scale,b[1]/scale);ctx.stroke()
}
function radar(g){
 let size=clamp(Math.min(W,H)*.078,37,67),x=W-Math.max(.03*W,20)-size,y=(H<540?64:88)+size;
 ctx.save();ctx.translate(x,y);
 circ(ctx,0,0,size,'#061329c2');
 ctx.strokeStyle='#e7b76fa6';ctx.lineWidth=1.6;ctx.stroke();
 circ(ctx,0,0,size*.53,'#28426644');ctx.strokeStyle='#9fcaed42';ctx.lineWidth=1;ctx.stroke();
 ctx.beginPath();ctx.moveTo(0,0);ctx.arc(0,0,size,-PI/2-Math.atan(RW/2/fl),-PI/2+Math.atan(RW/2/fl));ctx.fillStyle='#8de4ff2e';ctx.fill();
 let p=g.p;
 for(let f of [...g.drops,...g.foes]){
  let dx=f.x-p.x,dz=f.z-p.z,d=hyp(dx,dz),k=size*.92/Math.max(14,d);
  if(d>14&&f.type!==3)continue;
  circ(ctx,k*(dx*ca+dz*sa),k*(dz*ca-dx*sa),f.type==null?1.55:f.type===3?5:3,f.type==null?f.heal?'#7eff97':'#65f6ff':f.type===3?'#ffc249':'#ff6557')
 }
 ctx.beginPath();ctx.moveTo(0,-7);ctx.lineTo(5,5);ctx.lineTo(0,3);ctx.lineTo(-5,5);ctx.closePath();ctx.fillStyle='#fff3c0';ctx.fill();ctx.restore()
}
function danger(p,foes){
 let occupied=new Set(),center=project(p.x,1.16,p.z)[0]/scale;
 for(let f of foes){
  const u=f.x-p.x,v=f.z-p.z,side=u*ca+v*sa,front=u*sa-v*ca,d=hyp(u,v);
  if(d>3.7||front>0&&Math.abs(side)<front*RW/(2*fl))continue;
  const a=Math.atan2(side,front),id=Math.round(a*5);
  if(occupied.has(id))continue;
  occupied.add(id);
  const x=center+sin(a)*Math.min(.24*W,.23*H),y=H*.61-cos(a)*H*.155;
  ctx.save();ctx.translate(x,y);ctx.rotate(a);
  ctx.fillStyle=f.frozen>0?'#62dfff':d<1.6?'#ff3e37':'#ffaf5d';ctx.strokeStyle='#411930';ctx.lineWidth=1.5;
  ctx.beginPath();ctx.moveTo(0,-10);ctx.lineTo(9,6);ctx.lineTo(0,2);ctx.lineTo(-9,6);ctx.closePath();ctx.stroke();ctx.fill();ctx.restore()
 }
}
function shadowAt(x,z,r){
 if(gpu)return gpu.shadow(x,z,r);
 let q=project(x,.023,z);
 if(q[2]<=0||q[2]>.55)return;
 let w=Math.max(1,r*fl*q[2]),h=Math.max(1,w*q[2]*Y0);
 const last=Math.min(RH,Math.ceil(q[1]+h));
 for(let y=Math.max(0,Math.floor(q[1]-h));y<last;y++){
  let lim=w*Math.sqrt(Math.max(0,1-((y-q[1])/h)**2)),end=Math.min(RW,q[0]+lim);
  for(let i=Math.max(0,Math.floor(q[0]-lim));i<end;i++){
   let k=y*RW+i;
   pix[k]=0xff000000|((pix[k]&0xfefefe)>>>1)
  }
 }
}
function world(g){
 const startTime=performance.now();
 const {p,foes,warnings,fx,drops,t,shots}=g;
 setupCam(p);panorama();
 const pose=castPose(g);
 if(gpu)gpu.begin(g,pose);else terrain();
 shadowAt(p.x,p.z,.54-.113*p.y);
 for(let f of foes)shadowAt(f.x,f.z,f.s*.43);
 if(gpu)gpu.solids();
 let lights=[];
 for(let o of props){
  let x=o.x-X0,z=o.z-Z0,d=x*sa-z*ca,l=Math.abs(x*ca+z*sa),r=o.t==='tree'?3:o.t==='gate'?4.5:1;
  if(d<1.6||l>r+(d+3)*RW*.56/fl)continue;
  if(d<zoom+2&&l<r+.7+camOffset)continue;
  if(o.t==='tree'&&l<2.8+camOffset&&d<zoom+5.4)continue;
  mesh(o.m,o.x,0,o.z,o.a,o.s);
  if(o.t==='light')lights.push(o)
 }
 const heroX=project(p.x,1.16+p.y,p.z)[0];
 for(let f of foes){
  const q=project(f.x,.9*f.s,f.z);
  if(q[2]<0||q[2]>.5||q[0]<-fl*f.s*q[2]||q[0]>RW+fl*f.s*q[2])continue;
  // Keep the line of sight to the mage clear of enemies behind them.
  const behind=(f.z-p.z)*ca-(f.x-p.x)*sa;
  if(behind>.35&&Math.abs(q[0]-heroX)<fl*(f.s*.55+.25)*q[2])continue;
  if(gpu)gpu.occluder(f.x,.9*f.s,f.z,.34*f.s,.59*f.s);
  mesh(creatures[regionId][f.type],f.x,.19+.1*sin(t*4+f.seed),f.z,f.a,f.s,f.flash>0,f.frozen>0)
 }
 for(let e of g.spells)if(e.kind==='frost')iceCrown(e,t);
 mesh(pose.m,p.x,pose.bob,p.z,pose.rot,1,p.immune>.4&&Math.floor(t*12)%2===0,false,pose);
 if(!gpu)out.putImageData(img,0,0);
 ctx.drawImage(gpu?gpu.canvas:screen3d,0,0,W,H);
 for(let o of lights){
  let q=point(o.x,1.22*o.s,o.z);if(q)glow(ctx,q[0],q[1],q[2]*1.05,regionId===1?'#7cefff':'#ff912a',.65+.08*sin(t*5+o.x))
 }
 for(let f of foes){

  let q=point(f.x,f.s*1.65+.3,f.z);
  if(!q||f.type===3)continue;
  let [x,y,k]=q,w=clamp(k*f.s*.98,19,66);
  ctx.fillStyle='#210f24';ctx.fillRect(x-w/2-1,y-2,w+2,5);
  ctx.fillStyle=f.frozen>0?'#84faff':'#f25445';ctx.fillRect(x-w/2,y-1,w*f.hp/f.max,3)
 }
 if(p.immune>0)ring(p.x,p.z,.76,'#67fcff',.014);
 if(arena-hyp(p.x,p.z)<9)ring(0,0,arena,'#ffbe61d6',.024);
 for(let w of warnings){
  ring(w.x,w.z,w.r,w.ice?'#83ecff':'#ff5233',.038,w.ice?'#269fff76':'#ef191846');ring(w.x,w.z,w.r*(1-w.life/w.full),w.ice?'#c5fbff':'#ffb472',.026,w.ice?'#65daff80':'#ff42384f')
 }
 for(let d of drops){
  let q=point(d.x,.38+.1*sin(t*4+d.x),d.z);if(!q)continue;
  let [x,y,s]=q,r=clamp((d.heal?.155:.108)*s,2.4,22);
  glow(ctx,x,y,r*3.2,d.heal?'#4bff76':'#18edff',.6);
  ctx.fillStyle=d.heal?'#94ffa2':'#58faff';ctx.beginPath();ctx.moveTo(x,y-r*1.57);ctx.lineTo(x+r*.75,y);ctx.lineTo(x,y+r*1.57);ctx.lineTo(x-r*.75,y);ctx.fill();
  circ(ctx,x,y-r*.21,r*.32,'white')
 }
 drawMagic(g,pose);
 for(let b of shots){
  if(!b.bad)continue;
  let q=point(b.x,.87,b.z);if(!q)continue;
  let [x,v,k]=q;
  seg(b.x,b.z,.87,b.x-b.vx*.052,b.z-b.vz*.052,.87,'#ff2056',.048);
  glow(ctx,x,v,k*.53,'#ff2056',.91);circ(ctx,x,v,k*.173,'#ff5272');circ(ctx,x,v,.064*k,'#fff')
 }
 for(let f of fx){
  ctx.globalAlpha=Math.min(1,f.life*4);
  if(f.r){
   const u=1-f.life/f.full;
   ring(f.x,f.z,f.r*(1-(1-u)**2),f.color,.048);
   if(f.color==='#70faad'||f.color==='#fff093'||f.color==='#69ffb5'||f.color==='#83ff7d')
    sweep(f.x,u*1.35,f.z,.62,u*6,4.2,.56,f.color,.036,1-u)
  }
  else{let q=point(f.x,f.y,f.z);if(q)circ(ctx,q[0],q[1],f.size*q[2],f.color)}
  ctx.globalAlpha=1
 }
 for(let [x,z,b] of motes){
  let q=point(x+sin(t*.72+b),regionId===1?6-((b+t*1.5)%6):regionId===2?((b+t*1.7)%6):1.4+sin(t+b),z);
  if(q)circ(ctx,q[0],q[1],Math.min(3,q[2]*.021*(1.1+sin(b*3+t*2))),regionId===1?'#e4faffec':regionId===2?'#ff8b38ec':'#ffe994cd')
 }
 let fade=ctx.createRadialGradient(W/2,H/2,Math.min(W,H)*.26,W/2,H/2,hyp(W,H)*.53);
 fade.addColorStop(0,'#05102c00');fade.addColorStop(1,g.hurt>0?'#d5243094':'#02082485');ctx.fillStyle=fade;ctx.fillRect(0,0,W,H);
 danger(p,foes);radar(g);
 if(mode==="play")adapt(performance.now()-startTime);
}


// Spell poses and effects share the combat clock so they pause with the game.
function enemyHeight(f){return .2+.9*f.s}
const spike=model();
section(spike,[0,0,0],[0,.24,0],.098,.18,'#2ba5f7',5);
section(spike,[0,.24,0],[0,1,.215],.18,.003,'#a1faff',5);
section(spike,[.035,.25,.145],[0,.93,.204],.04,.002,'!#f2ffff',4);
function iceCrown(e,t){
 const age=t-e.start;
 for(let i=0;i<32;i++){
  const a=TAU*i/32,delay=.19+.07*cos(i*2.7),v=(age-delay)/.77;
  if(v<=0||v>=1)continue;
  const r=4.94+.28*sin(i*2.7),x=e.x+sin(a)*r,z=e.z+cos(a)*r;
  const size=(.78+.34*cos(i*4.17))*Math.min(1,v*5,(1-v)*2.8);
  let q=project(x,0,z);
  if(q[2]<=0||q[2]>.5||q[0]<-70||q[0]>RW+70)continue;
  mesh(spike,x,-.03,z,a,size)
 }
}
function flare(x,y,r,color,alpha=1,spin=0){
 if(r<.1||alpha<=0)return;
 ctx.save();ctx.translate(x,y);ctx.rotate(spin);
 glow(ctx,0,0,r*1.35,color,alpha*.67);
 ctx.globalAlpha=alpha;ctx.fillStyle='#edffff';ctx.beginPath();
 for(let i=0;i<8;i++){
  let a=i*PI/4,d=i%2?r*.13:r;
  ctx.lineTo(cos(a)*d,sin(a)*d*.74)
 }
 ctx.closePath();ctx.fill();ctx.restore()
}
function arcRing(x,y,z,r,color,opacity,w=.035){
 const path=[];
 for(let i=0;i<=52;i++){
  let a=i*TAU/52;
  path.push([x+r*sin(a),y,z+r*cos(a)])
 }
 strand(path,color,w,opacity)
}
function frostSpell(e,age,u){
 const a=clamp(age/.36,0,1),r=5.15*(1-(1-a)**2),fade=(1-u)**1.25;
 arcRing(e.x,.12,e.z,r,'#48dcff',fade,.069);
 arcRing(e.x,.04,e.z,.92*r,'#77afff',fade,.031);
 for(let i=0;i<3;i++)sweep(e.x,.12,e.z,r*.64,i*TAU/3+age*4,1.56,1.1*u,'#3fe5ff',.036,fade);
 // Six branches grow from the caster and break into airborne ice fragments.
 for(let i=0;i<6;i++){
  const d=i*TAU/6+.19,v=sin(d),w=cos(d);
  const at=(length,offset=0)=>[e.x+r*(v*length+w*offset),.055,e.z+r*(w*length-v*offset)];
  strand([at(.09),at(.42),at(.66),at(.96)],'#68ebff',.041,fade);
  for(let k of [-1,1])strand([at(.85,k*.14),at(.71),at(.56,k*.14)],'#9fe9ff',.03,fade)
 }
 for(let i=0;i<32;i++){
  const d=i*TAU/32,rad=r*(.89+.12*sin(7*i)),h=.19+(1.2+.67*cos(i*3.8))*sin(u*PI);
  let q=point(e.x+sin(d)*rad,h,e.z+cos(d)*rad);if(!q)continue;
  flare(q[0],q[1],q[2]*(.06+.056*sin(i*2)), '#4ddaff',fade,u*3+d)
 }
}
function blinkSpell(e,age,u){
 let x=e.endX-e.x,z=e.endZ-e.z,len=hyp(x,z)||1;
 const fade=(1-u)**1.3,height=f=>e.y+(e.endY-e.y)*f;
 for(let i=0;i<3;i++){
  let f=clamp(age/.2-i*.23,0,1);
  if(f>0)sweep(e.x+x*f,.12+height(f),e.z+z*f,.52+i*.06,i*2.3+age*7,4.6,1.52,'#9655ff',.04,fade*.56)
 }
 for(let j=0;j<3;j++){
  const path=[];
  for(let i=0;i<=19;i++){
   let f=i/19,angle=TAU*f*1.22+j*TAU/3+age*7;
   let r=(.32+.17*sin(PI*f))*(1+.34*u);
   let X=e.x+x*f+z/len*r*cos(angle),Y=.94+height(f)+r*1.3*sin(angle),Z=e.z+z*f-x/len*r*cos(angle);
   path.push([X,Y,Z]);
   if(i%4===0){
    let q=point(X,Y+u*.88,Z);
    if(q)flare(q[0],q[1],q[2]*.075,'#ad66ff',fade,angle)
   }
  }
  strand(path,j===0?'#64caff':'#b764ff',.059,fade,true)
 }
 arcRing(e.x,.09+u+e.y,e.z,.56+u*.42,'#a45bff',fade);
 if(age>.18){
  const f=(age-.18)/.46;
  arcRing(e.endX,.055+e.endY,e.endZ,.42+f*1.09,'#c28cff',1-f);
  for(let i=0;i<12;i++){
   let a=i*TAU/12+f,q=point(e.endX+.72*sin(a),e.endY+.18+f*(1.9+.68*sin(i*4)),e.endZ+.72*cos(a));
   if(q)flare(q[0],q[1],q[2]*.093,'#b975ff',1-f,a)
  }
 }
}
function lightning(e,u){
 const pts=[e.from];
 for(let i=1;i<10;i++){
  const a=i/10,seed=i*31+e.seed+2.6*sin(u*16+i);
  pts.push(e.from.map((v,k)=>v+(e.to[k]-v)*a+sin(seed*(1+k*.7))*.18))
 }
 pts.push(e.to);
 strand(pts,'#6aabff',.044,1-u*u);
 for(let i of [3,6]){
  let v=pts[i],w=pts[i+1],f=i===3?1:-1;
  strand([v,[w[0],w[1]+.21*f,w[2]],[w[0]+.16*f,w[1]+.31*f,w[2]+.16]],'#8fbbff',.022,(1-u)*.84)
 }
 fragments(e.to,u,'#9ccfff',5,.43);
 let q=point(...e.to);if(q)flare(q[0],q[1],q[2]*.3,'#58deff',1-u)
}
function drawMagic(g,pose){
 const {t,shots,spells}=g;
 ctx.save();ctx.globalCompositeOperation='lighter';ctx.lineCap='round';ctx.lineJoin='round';
 let q=point(...pose.tip);
 if(q){
  let [x,y,k]=q,power=pose.release+.45*pose.charge+pose.frost*.65,col=pose.blink?'#bd61ff':'#21beff';
  glow(ctx,x,y,k*(.31+.25*power+.023*sin(t*6)),col,.55);
  flare(x,y,k*(.087+.19*power),col,.78,t*.83);
  if(power>.08)sweep(pose.tip[0],pose.tip[1]-.12,pose.tip[2],.24-.08*pose.charge,t*9,4.4,.31,col,.021,Math.min(.86,power));
  for(let i=0;i<4;i++){
   let a=i*PI/2+t*4,r=k*(.145+.088*power);
   circ(ctx,x+r*cos(a),y+r*sin(a)*.56,Math.max(1,.011*k),'#abfaff')
  }
 }
 for(let b of shots){
  if(b.bad||!b.trail.length)continue;
  boltTrail(b,t);
  let q=point(...b.trail[b.trail.length-1]);
  if(!q)continue;
  let [x,y,k]=q;
  glow(ctx,x,y,k*.4,'#16bfff',.78);
  flare(x,y,k*.164,'#64f8ff',1,t*8);
  circ(ctx,x,y,k*.056,'#f4ffff')
 }
 for(let e of spells){
  const age=t-e.start,u=clamp(age/e.duration,0,1);
  if(e.magic)drawTalentSpell(e,age,u);
  if(e.kind==='meteor')drawMeteor(e,age);
  if(e.kind==='frost')frostSpell(e,age,u);
  if(e.kind==='moon'){
   ripplingHalo(e,u,'#ffb34e');
   let r=e.radius*(1-(1-u)**2),alpha=1-u;
   arcRing(e.x,.06,e.z,r,'#ffd77b',alpha,.055);
   arcRing(e.x,.19,e.z,r*.94,'#ffeeb8',alpha*.8,.028);
   for(let i=0;i<16;i++){
    let a=i*TAU/16+u*.36,q=point(e.x+r*sin(a),.12+.32*sin(u*PI),e.z+r*cos(a));
    if(q)flare(q[0],q[1],q[2]*.115,'#ffb846',alpha,a)
   }
  }
  if(e.kind==='blink')blinkSpell(e,age,u);
  if(e.kind==='arc')lightning(e,u);
  if(e.kind==='impact'){
   fragments(e.hitPoint,u,'#80eaff',quality==='Lite'?4:9,.58);
   strand(e.trail,'#338fff',.055,Math.max(0,1-3*u),true);
   let q=point(...e.hitPoint);
   if(q)flare(q[0],q[1],q[2]*(.25+.27*u),'#48cbff',1-u,u+.18)
  }
 }
 ctx.restore()
}
