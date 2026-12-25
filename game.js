const dist=(a,b)=>hyp(a.x-b.x,a.z-b.z);
function spawn(type,angle=rand()*TAU,r=8.5+rand()*2){
 let p=g.p,x,z;
 for(let i=0;i<16;i++){
 x=p.x+cos(angle)*r;z=p.z+sin(angle)*r;
 if(hyp(x,z)<18.8)break;angle+=2.4
 }
 let scale=1+Math.min(4,g.wave-1)*.19;
 let hp=type===3?5100:[12,10,44][type]*[0,1,1.33,1.95,2.7,3.8,3][g.wave];
 hp*=1+g.region*.14;
 let f={type,x,z,hp,max:hp,s:[.84,.7,1.08,2.1][type],speed:[1.15,2.45,.95,1.6][type]*(.93+rand()*.16)*scale**.55,seed:rand()*8,a:Math.atan2(p.x-x,p.z-z),flash:0,attack:1.75+rand()};
 g.foes.push(f);return f
}
function burst(x,z,color,count=6){
 for(let i=0;i<count;i++){
 let a=rand()*TAU,r=.8+rand()*3;
 g.fx.push({x,z,y:.68,vx:cos(a)*r,vz:sin(a)*r,vy:1.2+rand()*2,color,life:.2+rand()*.26,size:.025+rand()*.06})
 }
}
function ripple(o,r,color){g.fx.push({x:o.x,z:o.z,r,color,life:.43,full:.43})}
function hit(f,amount){
 if(f.hp<=0)return;
 if(g.stats[10]&&f.hp<.3*f.max)amount*=1.25;
 if(g.stats[13]&&f.type>=2)amount*=1.3;
 if(g.stats[25]&&f.frozen>0)amount*=1.5;
 f.hp-=amount;f.flash=.08;
 if(f.hp<=0){
 g.kills++;burst(f.x,f.z,'#ffc25e',8);
 g.drops.push({x:f.x,z:f.z,value:f.type===2?3:1});
 if(rand()<.055)g.drops.push({x:f.x+.33,z:f.z,heal:true})
 }else burst(f.x,f.z,'#ffe9b7',2)
}
function hurt(n){
 let p=g.p;if(p.immune>0)return;p.immune=.78;g.hurt=.32;g.shake=.34;p.hp=Math.max(0,p.hp-Math.round(n*(1-p.upgrade[8]*.15)*(1-.1*g.stats[5])));
 if(g.stats[18]){
  ripple(p,4,'#70faad');
  for(const f of g.foes)if(dist(p,f)<4)hit(f,45)
 }
 if(p.hp===0&&g.stats[19]&&!p.revived){
  p.revived=true;p.hp=Math.ceil(p.max*.35);p.immune=2;
  ripple(p,5,'#fff093');hint('Last Lantern · A second chance',2)
 }
 snd(140,46,.26,.08,'triangle');burst(p.x,p.z,'#ff4245',9)
}
function nearest(o,skip,r){
 let target=null;for(let f of g.foes){if(f.hp<=0||skip.has(f))continue;let d=dist(o,f);if(d<r){r=d;target=f}}
 return target
}
function fire(f,k){
 let p=g.p,a=Math.atan2(f.x-p.x,f.z-p.z)+k*.22;
 if(k===0)p.castTime=g.t;
 g.shots.push({x:p.x+.68*cos(camYaw)+.39*sin(camYaw),z:p.z-.39*cos(camYaw)+.68*sin(camYaw),vx:sin(a)*15,vz:cos(a)*15,target:f,life:1.1,delay:k*.07,trail:[],times:[],index:k})
}
function enemyTurn(f,dt){
 let p=g.p,d=dist(p,f),angle=Math.atan2(p.x-f.x,p.z-f.z),v=f.speed;
 if(f.root>0){v=0;f.root-=dt}
 f.a=angle;f.flash-=dt;if(f.frozen>0){f.frozen-=dt;return}
 if(f.type===1)angle+=.44*sin(g.t*4+f.seed);
 if(f.type===2&&d<9&&(f.attack-=dt)<=0){
 f.attack=4.2;
 if(g.warnings.length<2&&!g.boss)g.warnings.push({x:p.x,z:p.z,r:1.55,life:1.42,full:1.42})
 }
 if(f.type===3){
 if(f.hp<f.max*.5)v*=1.28;
 if((f.attack-=dt)<=0){
 f.attack=f.hp<f.max/2?2.45:3.2;
 if(f.volley){
 let n=(f.hp<f.max/2?12:9)+g.region;
 for(let i=0;i<n;i++){let a=angle+i*TAU/n;g.shots.push({x:f.x,z:f.z,vx:sin(a)*3.85,vz:cos(a)*3.85,bad:true,life:5})}
 }else{
 g.warnings.push({x:p.x,z:p.z,life:1.35,full:1.35,r:2.55});
 if(f.hp<f.max/2)g.warnings.push({x:p.x+sin(p.a)*4,z:p.z+cos(p.a)*4,life:1.65,full:1.65,r:2.15})
 }
 f.volley=!f.volley
 }
 }
 if(d>.32){f.x+=sin(angle)*v*dt;f.z+=cos(angle)*v*dt}
 if(p.dash>0&&d<1.26+f.s*.46&&!p.touched.has(f)){p.touched.add(f);hit(f,(32+4*p.level)*(1+g.stats[24]))}
 if(f.hp>0&&d<.48+f.s*.45)hurt([12,9,21,26][f.type])
}
const airTime=.66,jumpHeight=1.46;
function jumpDust(p,land){
 const count=land?10:6;
 for(let i=0;i<count;i++){
  const a=TAU*i/count,r=land?1.9:1;
  g.fx.push({x:p.x+.23*cos(a),z:p.z+.23*sin(a),y:.05,vx:r*cos(a),vz:r*sin(a),
   vy:land?1.18:1.75,color:i%2?'#ffcd76':'#fff4c4',life:land?.22:.32,size:.026})
 }
}
function advanceJump(p,dt){
 p.landing=Math.max(0,p.landing-dt);
 if(!p.jumpTime)return;
 // Solve the ballistic arc from game time so pause and frame rate cannot change its height.
 p.jumpTime=Math.max(0,p.jumpTime-dt);
 const t=p.jumpTime/airTime;
 p.y=4*jumpHeight*t*(1-t);
 if(!p.jumpTime){
  p.landing=.17;
  jumpDust(p,true);
  snd(137,58,.09,.024,'triangle')
 }
}
function tick(dt){
 let p=g.p,u=p.upgrade;
 g.t+=dt;g.hint-=dt;g.shake=Math.max(0,g.shake-dt*1.6);g.hurt=Math.max(0,g.hurt-dt);
 p.immune-=dt;p.dashCD-=dt;p.novaCD-=dt;
 follow(dt);
 camYaw+=dt*2.35*(Number(keys.has('ArrowRight'))-Number(keys.has('ArrowLeft')));
 p.lean+=(.38*(Number(keys.has('KeyA'))-Number(keys.has('KeyD'))-stickX)-p.lean)*dt*10;
 let [dx,dz,v]=direction(),speed=v*(4.35+.522*u[6])*(1+.06*g.stats[6])*(p.chillUntil>g.t?.61:1);
 if(p.dash>0){
 dx=p.dx;dz=p.dz;speed=20;
 }
 const startX=p.x,startZ=p.z;
 p.moving=speed>0;
 if(p.moving&&g.t<4)g.hint=0;
 if(p.moving){p.a=Math.atan2(dx,dz);p.x+=dx*speed*dt;p.z+=dz*speed*dt}
 let len=hyp(p.x,p.z);if(len>arena){p.x*=arena/len;p.z*=arena/len}
 advanceJump(p,dt);
 advanceGait(p,p.x-startX,p.z-startZ,dt);
 if(p.dash>0){p.blink.endX=p.x;p.blink.endY=p.y;p.blink.endZ=p.z}
 g.spells=g.spells.filter(e=>g.t-e.start<e.duration);
 if(g.t>g.nextStorm&&g.wave<6){
 g.nextStorm+=Math.max(4.5,10-g.wave);
 if(g.region===1){
  g.warnings.push({x:p.x,z:p.z,r:2.6,life:1.58,full:1.58,ice:true})
 }else if(g.region===2){
  for(let i=0;i<3;i++)g.warnings.push({x:p.x+sin(p.a)*2.65*i,z:p.z+cos(p.a)*2.65*i,r:1.58,life:1.55+i*.28,full:1.55+i*.28})
 }else g.warnings.push({x:p.x,z:p.z,r:1.78,life:1.7,full:1.7});
 if(!g.storm){g.storm=true;hint(['Get out of the red circle!','Escape the frost circle!','Dodge the eruption trail!'][g.region],2)}
 }
 if(g.wave<6&&g.t>=g.wave*30){
 g.wave++;if(g.wave===6){
 g.boss=spawn(3,Math.atan2(-p.z,-p.x),7.4);p.hp=Math.min(p.max,p.hp+30);
 hint('The '+regions[g.region].boss+' awakens',2.2);snd(150,47,1,.1,'triangle')
 }else{hint('Wave '+g.wave+' of 5',1.8);snd(260,380,.38)}
 }
 if((g.spawn-=dt)<=0){
 g.spawn=[0,.65,.5,.4,.32,.26,1.3][g.wave]*(.85+rand()*.3);
 if(g.foes.length<75){
 let n=g.wave===6?1:1+Number(rand()<.065*g.wave);
 for(let i=0;i<n;i++)spawn(g.wave>2&&rand()<.16?2:g.wave>1&&rand()<.27?1:0)
 }
 }
 magicTurn(dt);meteorTurn(g,dt);
 if((p.cd-=dt)<=0){
 let target=nearest(p,new Set(),6.75);
 if(target){
 p.cd=.5/1.25**u[2]/(1+.07*g.stats[1]);snd(850,210,.117,.014,'triangle');
 p.casts++;
 for(let k=0;k<=u[1]+(g.stats[12]&&p.casts%4===0?2:0);k++)fire(target,k)
 }
 }
 if(u[3]&&(p.pulse-=dt)<=0){
 p.pulse=3.35-u[3]*.14;let r=2.8+u[3]*.57;g.spells.push({kind:'moon',x:p.x,z:p.z,radius:r,start:g.t,duration:.52});
 for(let f of g.foes)if(dist(p,f)<=r)hit(f,13+u[3]*9);
 snd(150,660,.35,.042)
 }
 for(let f of g.foes)if(f.hp>0)enemyTurn(f,dt);
 // Short range separation keeps individual enemies visible within a swarm.
 for(let i=0;i<g.foes.length;i++){
 let f=g.foes[i];for(let j=i+1;j<g.foes.length;j++){
 let q=g.foes[j],x=f.x-q.x,z=f.z-q.z,m=(f.s+q.s)*.43;
 if(Math.abs(x)>m||Math.abs(z)>m)continue;
 let d=hyp(x,z)||.01;if(d<m){let r=(m-d)/d*Math.min(.47,dt*6.5);f.x+=x*r;f.z+=z*r;q.x-=x*r;q.z-=z*r}
 }
 }
 p.dash-=dt;
 for(let b of g.shots){
 b.life-=dt;
 if(!b.bad){
 if((b.delay-=dt)>0)continue;
 if(b.target.hp<=0)b.target=nearest(b,new Set(),8);
 if(!b.target){b.life=0;continue}
 if(!b.launched){
  b.launched=g.t;
  b.source=castPose(g).tip;
  b.range=Math.max(.15,dist(b,b.target));
  b.trail.push(b.source);b.times.push(g.t)
 }
 let f=b.target,d=dist(b,f);
 if(d<.38*f.s+dt*15){
 let hitPoint=[f.x,enemyHeight(f),f.z];
 g.spells.push({kind:'impact',start:g.t,duration:.26,hitPoint,trail:b.trail.concat([hitPoint])});
 let damage=(15+7.5*u[0])*(1+.08*g.stats[0]);hit(f,damage);let visited=new Set([f]);
 for(let k=0;k<u[4];k++){
 let alt=nearest(f,visited,4.2);if(!alt)break;
 g.spells.push({kind:'arc',from:[f.x,enemyHeight(f),f.z],to:[alt.x,enemyHeight(alt),alt.z],start:g.t,duration:.23,seed:f.seed});
 hit(alt,damage*.8);visited.add(alt);f=alt
 }
 b.life=0;continue
 }
 b.vx=(f.x-b.x)/d*15;b.vz=(f.z-b.z)/d*15
 }else if(p.y<1.05&&dist(b,p)<.64){hurt(16);b.life=0}
 b.x+=b.vx*dt;b.z+=b.vz*dt;
 if(!b.bad){
  let u=clamp(1-dist(b,b.target)/b.range,0,1),arch=sin(PI*u);
  let y=b.source[1]*(1-u)+enemyHeight(b.target)*u+.36*arch;
  let blend=clamp(1-(g.t-b.launched)*12,0,1);
  let drift=.19*(b.index%2?1:-1)*arch;
  b.trail.push([b.x+(b.source[0]-b.x)*blend+drift*b.vz/15,y,b.z+(b.source[2]-b.z)*blend-drift*b.vx/15]);
  b.times.push(g.t);
  while(b.times.length>2&&g.t-b.times[0]>.135){b.times.shift();b.trail.shift()}
 }
 }
 for(let w of g.warnings){
 if((w.life-=dt)<=0){
  ripple(w,w.r,w.ice?'#55e3ff':'#ff5e30');burst(w.x,w.z,w.ice?'#b9f4ff':'#ff7650',24);
  if(p.y<.48&&dist(w,p)<w.r&&p.immune<=0){
   if(w.ice){p.chillUntil=g.t+2.25;hint('Chilled · Movement slowed',2.25)}
   hurt(w.ice?18:30)
  }
 }
 }
 for(let d of g.drops){
 let r=dist(p,d);
 if(r<.61){
 if(d.heal){p.hp=Math.min(p.max,p.hp+20+15*g.stats[16]);ripple(p,1.5,'#83ff7d')}
 else p.xp+=d.value;
 d.done=true;snd(780,1130,.118,.023);continue
 }
 if(r<3.35*(1+u[7]*.65)*(1+.5*g.stats[22])||d.pull||g.t>147&&g.t<149){
 d.pull=true;d.x+=(p.x-d.x)/r*dt*10;d.z+=(p.z-d.z)/r*dt*10
 }
 }
 for(let f of g.fx){
 f.life-=dt;if(f.vx!=null){f.x+=f.vx*dt;f.z+=f.vz*dt;f.y+=f.vy*dt;f.vy-=11*dt}
 }
 g.foes=g.foes.filter(f=>f.hp>0);g.shots=g.shots.filter(b=>b.life>0);g.fx=g.fx.filter(f=>f.life>0);g.drops=g.drops.filter(d=>!d.done);g.warnings=g.warnings.filter(w=>w.life>0);
 if(p.hp<=0)finish(false);else if(g.boss&&g.boss.hp<=0)finish(true);else if(p.xp>=p.need)levelUp()
}
function ui(id,s){let el=$(id);if(el.textContent!==String(s))el.textContent=s}
function bar(id,n){$(id).style.width=clamp(100*n,0,100)+'%'}
function hud(){
 let p=g.p;ui('level','Level '+p.level);ui('health',p.hp+' / '+p.max);
 bar('hp',p.hp/p.max);bar('xp',p.xp/p.need);ui('timer',clock(g.t));ui('wave',g.boss?'Boss Fight':'Wave '+g.wave+' / 5');ui('kills',g.kills);
 $('boss').hidden=!g.boss;if(g.boss)bar('bossHP',g.boss.hp/g.boss.max);
 $('hint').hidden=g.hint<=0;
 let cd=Math.max(0,p.dashCD);
 let frost=Math.max(0,p.novaCD);$('nova').style.opacity=frost?.65:1;
 $('nova').querySelector('span').textContent=frost?frost.toFixed(1)+' s':touch?'Winter Bell':'Q';
 $('dash').style.opacity=cd?.6:1;$('dash').querySelector('span').textContent=cd?cd.toFixed(1)+' s':touch?'Veilstep':'Shift';
 $('jump').setAttribute('data-air',String(p.jumpTime>0));
 $('jump').querySelector('span').textContent=touch?'Jump':'Space'
}
function frame(now){
 let dt=Math.min(.09,(now-last)/1000);last=now;
 if(mode==='menu'||mode==='help')menuFrame(now/1000);
 else if(mode==='play'){
 while(dt>.000001&&mode==='play'){let step=Math.min(1/45,dt);tick(step);dt-=step}
 hud();world(g)
 }
 requestAnimationFrame(frame)
}
initGraphics();
requestAnimationFrame(frame)
