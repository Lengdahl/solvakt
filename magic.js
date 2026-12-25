"use strict";
const spellIds=[9,15,21];
const spellColors=['#ff722b','#5bffab','#59caff'];
const spellPower=(school,rank)=>[32,18,25][school]+(rank-1)*[14,10,12][school];
const spellDelay=(school,rank)=>[5,7,4][school]-.5*(rank-1);
function spellText(j,rank){
 let power=spellPower(j,rank);
 return ['Pierce foes for '+power+' fire damage','Drain '+power+' health from nearby foes and heal up to 6 HP','Pierce foes for '+power+' damage and freeze them'][j]+' every '+spellDelay(j,rank)+'s.'
}
function prepareMagic(){
 g.p.timers=[.6,1.3,1,6,7,8];g.p.casts=0;
 spellIds.forEach((id,j)=>g.p.upgrade[10+j]=g.stats[id])
}
function animateSpell(kind,o,duration,extra={}){
 let e={kind,x:o.x,z:o.z,start:g.t,duration,magic:true,...extra};
 g.spells.push(e);return e
}
function freezeFoe(f,duration){
 f.frozen=Math.max(f.frozen||0,f.type===3?duration*.22:duration)
}
function shootLine(j,target,angle,power){
 const p=g.p,a=Math.atan2(target.x-p.x,target.z-p.z)+angle;
 animateSpell('pierce',p,.8,{j,a,dx:sin(a),dz:cos(a),power,seen:new Set()})
}
function castSchool(j,target){
 const p=g.p,s=g.stats,rank=p.upgrade[10+j],power=spellPower(j,rank);
 if(j===0){
  shootLine(j,target,0,power);
  if(s[11])shootLine(j,nearest(p,new Set([target]),10)||target,0,power)
 }else if(j===1){
  let count=0;
  animateSpell('drain',p,.8,{j,r:5});
  for(let f of g.foes)if(f.hp>0&&dist(f,p)<=5){
   if(count<9)animateSpell('thread',f,.57,{j});
   count++;hit(f,power);
   if(s[17])f.root=f.type===3?.5:2
  }
  p.hp=Math.min(p.max,p.hp+Math.min(6,count*2))
 }else for(const angle of s[23]?[-.35,0,.35]:[0])shootLine(j,target,angle,power);
 p.timers[j]=spellDelay(j,rank);
 snd([320,410,1420][j],[76,970,520][j],.35,.034,j===0?'triangle':'sine')
}
function magicTurn(dt){
 const p=g.p,s=g.stats;
 for(let j=0;j<3;j++){
  if(p.upgrade[j+10]&&(p.timers[j]-=dt)<=0){
   const f=nearest(p,new Set(),j===1?5:10);
   if(f)castSchool(j,f)
  }
  if(!s[14+j*6]||(p.timers[3+j]-=dt)>0)continue;
  const target=j===0?nearest(p,new Set(),10):p;
  if(!target)continue;
  p.timers[3+j]=[12,15,13][j];
  animateSpell('field',target,[2.6,5.1,3.1][j],{j,r:[3.6,4.1,5.4][j],pulse:j===1?1:.15});
  snd(200,640,.6,.05)
 }
 for(let e of g.spells){
  let age=g.t-e.start;
  if(e.kind==='pierce'){
   // Sweep the full travel segment so a slow frame can't skip a target.
   e.travel=age*16;
   for(let f of g.foes){
    if(f.hp<=0||e.seen.has(f))continue;
    let x=f.x-e.x,z=f.z-e.z,d=x*e.dx+z*e.dz;
    const r=(e.j===0?.85:.43)+.4*f.s;
    if(d<e.travel-dt*16-r||d>e.travel+r||Math.abs(x*e.dz-z*e.dx)>r)continue;
    e.seen.add(f);
    if(e.j===2)freezeFoe(f,1.4);
    hit(f,e.power);burst(f.x,f.z,spellColors[e.j],5)
   }
  }
  if(e.kind!=='field')continue;
  if(e.j===2){e.x=p.x;e.z=p.z}
  if(age<e.pulse)continue;
  e.pulse+=e.j===1?1:.5;
  if(e.j===1){
   if(dist(e,p)<=e.r){p.hp=Math.min(p.max,p.hp+5);ripple(p,1.3,'#69ffb5')}
  }else for(let f of g.foes)if(f.hp>0&&dist(e,f)<e.r){
   if(e.j===2)freezeFoe(f,.62);
   hit(f,e.j===0?22:15)
  }
 }
}
function drawTalentSpell(e,t,u){
 const {x,z,j,r}=e,p=g.p,c=spellColors[j],opacity=Math.min(1,(1-u)*6);
 function spark(pos,size,spin=0){
  const q=point(...pos);if(q)flare(q[0],q[1],q[2]*size,c,opacity,spin)
 }
 if(e.kind==='pierce'){
  const pos=(d,w=0,h=0)=>[x+e.dx*d+e.dz*w,1.12+h,z+e.dz*d-e.dx*w],d=e.travel;
  if(j===0){
   // A downstroke travels from shoulder to wing tip, with trailing feathers.
   const beat=t*18,body=.11*sin(beat-.55);
   for(const side of [-1,1]){
    const wing=f=>pos(d-.21-.68*f*f,side*1.1*f,body+f*(.17+.54*sin(beat-1.6*f)));
    const lead=[];
    for(let i=0;i<=6;i++){
     let f=i/6,tip=wing(f);
     lead.push(tip);
     if(!i)continue;
     let feather=pos(d-.63-f*f*1.04,side*(f+.07),tip[1]-1.12+.09*sin(beat-2*f));
     strand([feather,tip,wing(f-.16)],i%2?'#ff6020':'#ffb32a',.087,opacity*.69,true)
    }
    strand(lead,'#ffc540',.066,opacity);
    strand([pos(d-2.6,.38*side,.23*sin(beat)),pos(d-1.35,.2*side,-.13),pos(d,0,body)],c,.1,opacity,true)
   }
   spark(pos(d,0,body),.29,beat)
  }else{
   // Spinning facets around the piercing ice core.
   for(let k=0;k<4;k++){
    let a=k*PI/2+t*13;
    strand([pos(d-1.55),pos(d-.92,.21*cos(a),.21*sin(a)),pos(d)],k%2?c:'#c2fcff',.047,opacity*.87)
   }
   spark(pos(d),.21,t*6)
  }
  strand([pos(d-2.45),pos(d)],c,.116,opacity,true)
 }else if(e.kind==='thread'){
  const path=[];
  for(let k=0;k<10;k++){
   let f=Math.max(0,u-k*.028),v=f*f*(3-2*f),h=sin(v*PI),a=f*7+x*3+z;
   path.unshift([x+(p.x-x)*v+.49*h*cos(a),1+p.y*v+h*(.8+.37*sin(a)),z+(p.z-z)*v+.49*h*sin(a)])
  }
  strand(path,c,.048,opacity,true);spark(path[9],.135,u*9)
 }else if(e.kind==='drain'){
  arcRing(x,.15,z,r*(1-u),c,opacity,.038);
  for(let k=0;k<4;k++)sweep(x,.11+u*.88,z,r*(1-u),u*5+k*PI/2,1.12,.34,c,.038,opacity)
 }else if(e.kind==='field'){
  const power=Math.min(1,t*5,opacity);
  arcRing(x,.1,z,r,c,.46*power,.029);
  if(j===1){
   const growth=1-(1-Math.min(1,t/.83))**3;
   strand([[x,.1,z],[x,2.52*growth,z]],'#ceaf66',.13,opacity);
   for(let k=0;k<11;k++){
    const a=k*2.4,w=(1.34-.078*k)*growth,h=(1.1+k*.13)*growth;
    const b=[x+sin(a)*w,h+.19+.086*sin(t*3+k),z+cos(a)*w];
    strand([[x,h-.4,z],[x+.6*w*sin(a),h-.23,z+.6*w*cos(a)],b],c,.046,opacity);
    spark(b,.26+.076*cos(k+t*3),a+t)
   }
   sweep(x,.14,z,r*(t%1),t*4,5.7,.18,c,.031,(1-t%1)*power)
  }else if(j===0){
   // The eruption pulses on the same half-second beat as the damage.
   let f=clamp((t-.15)*2,0,5)%1;
   arcRing(x,.09,z,r*f,'#ffb04c',power*(1-f),.064);
   for(let k=0;k<7;k++){
    const a=k*2.4,h=sin(PI*f)*(1.6+.7*sin(k)),b=.7+k*.27;
    const tip=[x+b*sin(a),.15+h,z+b*cos(a)];
    strand([[x+.41*b*sin(a),.09,z+.41*b*cos(a)],tip],c,.094,opacity*(1-f),true)
   }
  }else{
   for(let i=0;i<4;i++)sweep(x,.18+i*.32,z,r*(.72+.08*i),i*1.91+t*2.65,2.06,.53,c,.036,power*.74)
  }
  for(let k=0;k<(quality==='Lite'?9:18);k++){
   let a=k*2.4+t*(j===2?3:.6),v=(k*.37+t*(j===0?1.9:.8))%1;
   let b=r*(j===2?.55+v*.45:.1+.9*(k%7)/7);
   let pos=[x+b*sin(a),.12+(j===0?1.75*sin(v*PI):j===1?v:2.6*(1-v)),z+b*cos(a)];
   if(j===2)strand([[x+b*sin(a-.29),pos[1]+.3,z+b*cos(a-.29)],pos],c,.038,opacity*.65);
   spark(pos,j===0?.19:.106,a)
  }
 }
}
