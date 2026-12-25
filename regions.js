"use strict";
const creatures=[monsters];
for(let id of [1,2]){
 const frost=id===1;
 const variants=[0,1,2,3].map(type=>{
  let m=enemyModel(type);
  for(let f of m.f){
   if(['#353055','#583676','#53223e','#8f2032'].includes(f.color))f.color=frost?'#174580':'#482439';
   if(f.color==='#d7cdea'||f.color==='#ef432c')f.color=frost?'#87e2fe':'#fb8143';
   if(f.color===gold)f.color=frost?'#daffff':'#ffd468';
   if(f.color==='!#ff374f')f.color=frost?'!#36e8ff':'!#fff35b'
  }
  if(type===3){
   for(let j=-2;j<=2;j++){
    let d=j*.19;
    section(m,[d,1.34,-.1],[d*1.52,2.4-Math.abs(d)*1.3,-.24],.13,.002,frost?'#43d2ff':'#fa5422',5)
   }
   for(let d of [-1,1])section(m,[d*.62,.84,0],[d*1.05,1.61,-.3],.24,.006,frost?'#73dbff':'#de4324',5)
  }
  return m
 });
 creatures.push(variants)
}
function spire(frost,short){
 let m=model();
 for(let i=0;i<5;i++){
  const a=i*TAU/5,x=i?.49*sin(a):0,z=i?.49*cos(a):0;
  let h=(i===0?4.6:1.55+1.6*rand())*(short?.53:1),r=i?.34:.53;
  let base=[x,-.15,z],mid=[x*1.47,h*.68,z*1.47],tip=[x*1.9,h,z*1.9];
  section(m,base,mid,r,r*.79,frost?'#397ab1':'#392538',5);
  section(m,mid,tip,r*.79,.008,frost?'#84eafa':'#84313b',5);
  section(m,[x,.14,z+.88*r],[mid[0],mid[1],mid[2]+.61*r],.035,.013,frost?'!#8eeeff':'!#ff6336',4)
 }
 return m
}
function beacon(frost){
 const m=model();
 pillar(m,0,0,0,.24,.53,.42,'#242339',6);
 pillar(m,0,.24,0,.56,.29,.2,frost?'#47759b':'#623044');
 pillar(m,0,.8,0,.13,.28,.45,'#c38b54');
 for(let i=0;i<3;i++){
  const x=.14*(i-1),y=i===1?1.99:1.59,c=frost?'!#b6faff':'!#ffb235';
  section(m,[x,.92,0],[x,1.3,0],.085,.137,c,5);
  section(m,[x,1.3,0],[x*1.9,y,0],.137,.003,frost?'#69e7ff':'#ff6119',5)
 }
 return m
}
function buildWilds(frost){
 const c=floor.getContext('2d');floor.width=floor.height=2400;
 c.translate(1200,1200);c.scale(40,40);
 c.fillStyle=frost?'#4487a2':'#94352c';c.fillRect(-30,-30,60,60);
 function line(points,color,w){
  c.strokeStyle=color;c.lineWidth=w;c.beginPath();for(let [x,z] of points)c.lineTo(x,z);c.stroke()
 }
 // Staggered hexagonal floes or cooled volcanic rock.
 const radius=frost?1.76:1.19;
 const palette=frost?['#255976','#2c6686','#336d89','#35678a','#29516e']:['#33212f','#392433','#432a39','#332235','#472f3b'];
 for(let i=-16;i<=16;i++)for(let j=-16;j<=16;j++){
  const x=1.5*i*radius,z=(j+(i%2)*.5)*Math.sqrt(3)*radius;
  c.beginPath();
  for(let k=0;k<6;k++){
   let a=k*TAU/6;c.lineTo(x+radius*.993*cos(a),z+radius*.993*sin(a))
  }
  c.closePath();c.fillStyle=pick(palette);c.fill();
 }
 for(let i=0;i<240;i++){
  let a=rand()*TAU,r=5+rand()*19,x=r*sin(a),z=r*cos(a),points=[[x,z]];
  for(let j=0;j<5;j++){x+=rand()*.9-.45;z+=rand()*.95-.4;points.push([x,z])}
  line(points,frost?'#75dbff36':'#e339174a',.128);
  line(points,frost?'#cdfaff72':'#ff813083',.031)
 }
 for(let i=0;i<18000;i++){
  c.fillStyle=pick(['#04101e26','#fff8e217']);c.fillRect(rand()*46-23,rand()*46-23,rand()*.13,rand()*.074)
 }
 let accent=frost?'#95faffb8':'#ffad629e';
 for(let r of [2.4,4.35,4.56,18.86,19.17]){
  c.beginPath();c.arc(0,0,r,0,TAU);c.strokeStyle=accent;c.lineWidth=.043;c.stroke()
 }
 for(let i=0;i<8;i++){
  c.rotate(TAU/8);line([[0,1.25],[.64,2.52],[0,4.23],[-.64,2.52],[0,1.25]],accent,.047);
  line([[-.83,3.8],[0,3.08],[.83,3.8]],accent,.038)
 }
 const formations=[spire(frost,false),spire(frost,false),spire(frost,true)],light=beacon(frost);
 function add(m,r,a,s,t){
  const x=sin(a)*r,z=-cos(a)*r;
  props.push({m,x,z,a,s,t});glow(c,x,z,s*1.65,'#031022',.62);
  if(t==='light')glow(c,x,z,2.3,frost?'#62faff':'#ff6728',.5)
 }
 for(let i=0;i<42;i++){
  const a=TAU*i/42;
  if(i>1&&i<41)add(pick(formations),21.55+rand(),a,.55+.75*rand(),'tree');
  let m=model();stone(m,0,.18,0,4,.9+rand(),3.6,frost?'#5394b0':'#382737',5);
  add(m,22,a,1,'rock')
 }
 for(let i=0;i<(frost?6:8);i++){
  const a=(i+.5)*TAU/(frost?6:8);
  add(light,frost?7.2:8.6,a,.88,'light');
  add(formations[i%3],frost?14.4:15.9,a,frost?1.3:.96,'tree');
  add(light,17.4,a+.26,.73,'light')
 }
 if(!frost)for(let i=0;i<5;i++)add(formations[2],11.32,TAU*i/5+.47,.74,'tree')
}
function loadRegion(id){
 if(regionId===id)return;
 regionId=id;props.length=0;
 if(id===0)buildArena();else buildWilds(id===1);
 texture=new Uint32Array(floor.getContext('2d').getImageData(0,0,2400,2400).data.buffer)
}

function meteorTurn(g,dt){
 const p=g.p,rank=p.upgrade[9];
 if(!rank)return;
 if((p.meteor-=dt)<=0){
  const targets=g.foes.filter(f=>f.hp>0&&dist(f,p)<10.5);
  if(targets.length){
   // Favor clusters and the boss, even if they are behind the mage.
   const radius=2.65+.25*(rank-1);
   let target=null,highest=-Infinity;
   for(let f of targets){
    let score=(f.type===3?15:0)-dist(p,f)*.04;
    for(let o of targets)if(dist(f,o)<radius)score++;
    if(score>highest){target=f;highest=score}
   }
   p.meteor=5-(rank-1)*.5;
   g.spells.push({kind:'meteor',start:g.t,duration:1.15,x:target.x,z:target.z,radius,target,damage:(50+25*(rank-1))*(1+.3*g.stats[2])});
   snd(470,90,.46,.046,'triangle')
  }
 }
 for(let e of g.spells){
  if(e.kind!=='meteor'||e.landed)continue;
  const age=g.t-e.start;
  if(age<.4&&e.target.hp>0){e.x=e.target.x;e.z=e.target.z}
  if(age<.58)continue;
  e.landed=true;
  for(let f of g.foes)if(dist(f,e)<=e.radius+.3*f.s)hit(f,e.damage);
  burst(e.x,e.z,'#ffb84c',16);snd(135,36,.43,.105,'triangle')
 }
}
function drawMeteor(e,age){
 if(age<.58){
  const u=age/.58,trail=[];
  arcRing(e.x,.055,e.z,e.radius,'#ffab38',.7,.035);
  for(let i=0;i<=12;i++){
   let h=8.5*(1-Math.pow(Math.max(0,u-(12-i)*.024),1.48));
   trail.push([e.x+.31*h,.22+h,e.z-.13*h])
  }
  strand(trail,'#ff5e16',.33,.95,true);
  for(let side of [-1,1]){
   const ribbon=trail.map(([x,y,z],i)=>{
    let a=age*14-i*.49,r=side*(.35-.015*i);
    return [x+r*sin(a),y,z+r*cos(a)]
   });
   strand(ribbon,'#ffae43',.069,.78,true)
  }
  const q=point(...trail[12]);if(q){
   const [x,y,k]=q;glow(ctx,x,y,.81*k,'#ff6b10',.94);circ(ctx,x,y,k*.235,'#ffa02e');flare(x,y,.37*k,'#ffd168',.95,age*6)
  }
 }else{
  let u=(age-.58)/.57,r=e.radius*(1-(1-u)**3);
  arcRing(e.x,.08,e.z,r,'#ff7925',1-u,.114);
  fragments([e.x,.13,e.z],u,'#ff9b39',24,e.radius*.8);
  ripplingHalo(e,u,'#ff752e');
  for(let i=0;i<16;i++){
   let a=TAU*i/16,q=point(e.x+r*sin(a),.12+sin(PI*u)*(.58+.42*cos(i*4)),e.z+r*cos(a));
   if(q)flare(q[0],q[1],q[2]*.16,'#ff9434',1-u,a+u)
  }
 }
}

