"use strict";
let mode="menu",g,keys=new Set(),control=null,stickX=0,stickZ=0,last=0,muted=false,audio,best=0;
const touch=matchMedia('(pointer:coarse)').matches||navigator.maxTouchPoints>0;
try{best=Number(localStorage.solvaktBest)||0;muted=localStorage.solvaktMute==='1'}catch{}

function snd(f,end,duration,vol=.035,type='sine'){
 if(!audio||muted)return;
 const node=audio.createOscillator(),gain=audio.createGain(),now=audio.currentTime;
 node.type=type;node.frequency.setValueAtTime(f,now);node.frequency.exponentialRampToValueAtTime(end,now+duration);
 gain.gain.setValueAtTime(.0001,now);gain.gain.exponentialRampToValueAtTime(vol,now+.009);gain.gain.exponentialRampToValueAtTime(.0001,now+duration);
 node.connect(gain);gain.connect(audio.destination);node.start();node.stop(now+duration+.01)
}
function enableAudio(){
 try{if(!audio)audio=new(window.AudioContext||window.webkitAudioContext)();if(audio.state==='suspended')audio.resume()}catch{}
}
function soundIcon(){
 $('sound').innerHTML='<svg><use href="#'+(muted?'soundOff':'soundOn')+'"/></svg>';
 $('sound').ariaLabel=muted?'Unmute':'Mute'
}
soundIcon();
$('sound').onclick=()=>{muted=!muted;soundIcon();try{localStorage.solvaktMute=muted?'1':'0'}catch{}enableAudio();snd(460,740,.2)};
if(!document.fullscreenEnabled)$('full').hidden=true;
$('full').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{$('full').hidden=true}};
document.onfullscreenchange=()=>{$('full').ariaLabel=document.fullscreenElement?'Exit fullscreen':'Fullscreen'};
function setMode(m){
 mode=m;let home=['menu','help','skills','mage'].includes(m);$('home').hidden=$('art').hidden=!home;$('tools').hidden=m!=='menu';
 $('hud').hidden=home;$('overlay').hidden=m==='menu'||m==='play';
 $('home').inert=m!=='menu';$('hud').inert=m!=='play';
 if(m!=='play'){keys.clear();release()}
}
function panel(m,title,html,top=''){
 setMode(m);$('panel').className=m==='level'?'cards':'';
 $('panel').innerHTML=(top?'<div class="over">'+top+'</div>':'')+'<h2>'+title+'</h2>'+html;$('overlay').scrollTop=0
}
function button(text,id,second=false){return '<button id="'+id+'" class="'+(second?'minor':'primary')+'">'+text+'</button>'}
function menu(){g=null;setMode('menu');refreshLobby()}
$('help').onclick=()=>{
 panel('help','Star Mage','<div class="guide"><p>Survive five 30-second waves and defeat the boss. Beat the Oni King in Moonlit Shrine to unlock Frostspire and Emberfall. Your staff automatically fires <b>Foxfire Dart</b> at the nearest enemy, even behind you.</p><p><b>Move</b> with WASD. Drag the mouse or use the left and right arrow keys to turn. Scroll to zoom. Press <b>C</b> or open the pause menu to switch between shoulder and wide views. On mobile, drag on the left half to move and the right half to look around.</p><p><b>Winter Bell (Q)</b> freezes nearby enemies. <b>Veilstep (Shift)</b> dashes through enemies and damages them. <b>Jump (Space)</b> to clear low shots or a ground eruption. You can steer, cast and dash in midair. On mobile, tap the action buttons.</p><p>Choose <b>Falling Sun</b> at level 2 to automatically rain fire on groups of enemies. At level 3, choose or upgrade <b>Ashwing</b>, <b>Jade Tithe</b> or <b>Rime Needle</b>. All cast automatically.</p><p>In the <b>Skill Tree</b>, select a talent and press Learn. Follow the links to unlock starting spells, choose one specialization per branch and spend 5 points in a branch to reach its ultimate. Mix branches freely.</p><p><b>Collect blue crystals</b> for experience and green ones for health. Red dots on the radar mark enemies. Watch for warning arrows and dodge red circles and shots.</p></div>'+button('Back','back'),'How to Play');
 $('back').onclick=menu
};
function clock(t){return String(Math.floor(t/60)).padStart(2,'0')+':'+String(Math.floor(t)%60).padStart(2,'0')}
function score(win=false){return Math.floor(g.t)*2+g.kills*10+(win?1000:0)}
function summary(){return '<p>'+clock(g.t)+' &nbsp; · &nbsp; '+g.kills+' defeated &nbsp; · &nbsp; Level '+g.p.level+'</p>'}
function spellSummary(){
 const spells=[];
 for(const [j,id] of spellIds.entries()){
  const rank=g.p.upgrade[10+j],ult=lanes[j][8];
  if(rank)spells.push([id,'Rank '+rank+' / 4']);
  if(g.stats[ult])spells.push([ult,'Ultimate'])
 }
 if(!spells.length)return '';
 return '<div class="spellList">'+spells.map(([id,n])=>'<div class="school'+branchOf(id)+'">'+iconArt(iconOf(id))+'<span>'+spellName(id)+'<small>'+n+'</small></span></div>').join('')+'</div>'
}
function pause(){
 if(mode==='pause'){setMode('play');return}
 if(mode!=='play')return;
 panel('pause','Paused','<b>'+regions[g.region].name+'</b>'+summary()+spellSummary()+button('Resume','go')+button(wideView?'Shoulder View':'Wide View','camera',true)+button('Graphics · '+quality,'quality',true)+button(muted?'Unmute':'Mute','audioBtn',true)+button('Main Menu','exit',true));
 $('quality').onclick=changeQuality;
 $('camera').onclick=()=>{switchView();$('camera').textContent=wideView?'Shoulder View':'Wide View'};
 $('go').onclick=pause;$('exit').onclick=menu;$('audioBtn').onclick=()=>{$('sound').click();$('audioBtn').textContent=muted?'Unmute':'Mute'}
}
$('pause').onclick=pause;
function finish(win){
 let n=score(win),record=n>best;if(record){best=n;try{localStorage.solvaktBest=best}catch{}}
 snd(win?330:190,win?1100:45,.85,.1,'triangle');
 const first=recordRun(win,n),region=regions[g.region],id=g.region;
 const reward=g.earned?'<p class="points">✦ +'+g.earned+' skill point'+(g.earned===1?'':'s')+' this run</p>':'';
 const unlock=first&&id===0?'<p><b>Frostspire and Emberfall unlocked!</b></p>':'';
 panel('end',win?'Dawn Breaks':'Night Falls',summary()+'<p><b>'+n+' points</b>'+(record?' &nbsp; · &nbsp; New high score!':'')+'</p>'+reward+unlock+storageNote()+button(win?'Atlas':'Play Again','retry')+button('Skill Tree','treeEnd',true)+(win?'':button('Atlas','exit',true)),win?'The '+region.boss+' has fallen':region.name+' · Wave '+Math.min(5,g.wave)+' of 5');
 $('retry').onclick=win?menu:()=>start(id);$('treeEnd').onclick=()=>skillMenu();if(!win)$('exit').onclick=menu

}
function hint(s,time=3){$('hint').textContent=s;g.hint=time}
function start(region=0){
 if(!openRegion(region))return;
 loadRegion(region);
 $('bossName').textContent=regions[region].boss;
 const stats=profile.ranks.slice(),health=100+15*stats[3];
 camYaw=0;setView(wideView,true);enableAudio();snd(250,780,.39,.066);setMode('play');
 g={region,stats,earned:0,t:0,nextStorm:16,kills:0,wave:1,spawn:1.55,foes:[],shots:[],drops:[],fx:[],spells:[],warnings:[],hurt:0,shake:0,boss:null,
 p:{x:0,z:0,a:PI,lean:0,y:0,jumpTime:0,landing:0,stride:0,run:0,side:0,forward:1,novaCD:0,hp:health,max:health,meteor:0,immune:0,level:1,xp:0,need:4,cd:.5,pulse:2,dash:0,dashCD:0,upgrade:Array(upgrades.length).fill(0)}};
 prepareMagic();
 for(let a of [-1.12,-.64,-.26,.33,.79,1.31,2.88])spawn(0,a-PI/2,4.95+rand()*1.7);
 hint(touch?'Left side to move · Right side to look':'WASD to move · Space to jump · Shift to dash',4);
 hud();world(g)
}

const upgrades=[
 ['Ember Ink','Add 50% of base damage to each bolt.',6,'M12 22C2 21 3 12 8 8c0 3 2 4 2 4S9 6 14 2c-1 6 6 6 6 13 0 4-4 7-8 7Zm0 0q-5-3 1-9 5 7-1 9'],
 ['Split Script','Fire one extra bolt per cast.',3,'M4 19 14 9m-4 0h4v4M10 21l10-10m-4 0h4v4M2 14 12 4M8 4h4v4'],
 ['Quick Brush','Cast bolts 25% faster.',5,'M4 8a9 9 0 1 1-1 7M12 7v5l5 2M1 3h7M1 7h4'],
 ['Lunar Tide','Release a pulse that damages nearby enemies.',5,'M9 10a4 4 0 1 0 6 4M5 6a9 9 0 1 0 13 0M12 1l2 5-2 2-2-2z'],
 ['Storm Thread','Bolts jump to one more enemy.',4,'m14 2-11 12h8l-1 8 11-13h-9z'],
 ['Spring Water','Gain 25 max health and restore 45 health.',5,'M12 21 3 12C-2 4 8 1 12 7c4-6 14-3 9 5zM9 12h6m-3-3v6'],
 ['Crane Stride','Move 12% faster and shorten Veilstep’s cooldown.',4,'M2 8h11c6 0 4-8-1-5M2 12h17c5 0 4-7 0-5M5 16h10c5 0 3 8-1 5'],
 ['Spirit Lure','Increase crystal pickup range by 65%.',3,'M5 3v10a7 7 0 1 0 14 0V3h-5v10a2 2 0 1 1-4 0V3zM5 7h5m4 0h5'],
 ['Paper Armor','Take 15% less damage.',4,'M12 2 3 6v6q0 6 9 10 9-4 9-10V6zM7 12l4 4 6-7']
,['Falling Sun','Drop a burning sun every 5s for 50 area damage.',5,'M20 3 10 5 5 9a6 6 0 1 0 10 10l4-5 2-6m-9 4 9-9M9 10l6-6M6 15a3 3 0 1 0 6 0 3 3 0 0 0-6 0']
];
for(const id of spellIds)upgrades.push([spellName(id),'',4]);
function levelUp(){
 let p=g.p,u=p.upgrade;p.xp-=p.need;p.need+=5;p.level++;p.hp=Math.min(p.max,p.hp+4+5*g.stats[4]);
 let earned=p.level<=12&&p.level%4===0&&grant(1);
 snd(410,1350,.53,.059);
 let pool=upgrades.map((_,i)=>i).filter(i=>u[i]<upgrades[i][2]),choices=[];
 if(!pool.length){p.hp=p.max;return}
 if(p.level===2){
  pool=pool.filter(i=>i<10);choices.push(pool.splice(pool.indexOf(9),1)[0])
 }
 if(p.level===3){
  choices=[10,11,12];pool=[]
 }
 let attack=pool.filter(i=>i<5||i===9);
 if(attack.length){let k=pick(attack);choices.push(k);pool.splice(pool.indexOf(k),1)}
 while(choices.length<3&&pool.length)choices.push(pool.splice(Math.floor(rand()*pool.length),1)[0]);
 let html=choices.map((i,k)=>{let [name,desc,max,icon]=upgrades[i];
 if(i>=10)desc=spellText(i-10,u[i]+1);
 if(i===9&&u[i])desc='Deal '+(50+25*u[i])+' base damage every '+(5-.5*u[i])+'s in a larger area.';
 if(i===3&&u[i])desc='Increase the radius and damage of each pulse.';
 return '<button class="'+(i===9?'meteorCard':i>=10?'school'+(i-10):'')+'" id="choice'+k+'">' + (i>=10?iconArt(iconOf(spellIds[i-10])):'<svg viewBox="0 0 24 24"><path d="'+icon+'"/></svg>')+'<h3>'+name+'</h3><small>Rank '+(u[i]+1)+' of '+max+'</small><span>'+desc+'</span></button>'
 }).join('');
 panel('level',p.level===3?'Choose a Spell':'Choose a Power','<div class="choices">'+html+'</div>','Level '+p.level+(earned?' · +1 skill point':''));
 choices.forEach((i,k)=>$('choice'+k).onclick=()=>{u[i]++;if(i===5){p.max+=25;p.hp=Math.min(p.max,p.hp+45)}if(i===3)p.pulse=.1;if(i===9)p.meteor=.24;if(i>=10)p.timers[i-10]=.18;
 p.immune=Math.max(p.immune,.7);snd(720,460,.19);setMode('play');hud()})
}
function release(){look=null;resetMove()}
function resetMove(){
 control=null;stickX=stickZ=0;$('stick').style.cssText='';$('stick').firstChild.style.transform=''
}
function direction(){
 let x=stickX+Number(keys.has('KeyD'))-Number(keys.has('KeyA')),
 z=stickZ+Number(keys.has('KeyS')||keys.has('ArrowDown'))-Number(keys.has('KeyW')||keys.has('ArrowUp')),n=hyp(x,z);
 return n>.09?[(x*cos(camYaw)-z*sin(camYaw))/n,(x*sin(camYaw)+z*cos(camYaw))/n,Math.min(1,n*1.35)]:[0,0,0]
}
function jump(){
 if(mode!=='play'||g.p.jumpTime>0)return;
 const p=g.p;
 p.jumpTime=airTime;
 if(g.t<4)g.hint=0;
 jumpDust(p,false);
 snd(260,620,.14,.026,'triangle')
}
$('jump').onpointerdown=e=>{e.preventDefault();jump()};
$('jump').onclick=e=>{if(!e.detail)jump()};
function dash(){
 if(mode!=='play'||g.p.dashCD>0)return;
 let p=g.p,[dx,dz,v]=direction();
 p.dx=v?dx:sin(camYaw);p.dz=v?dz:-cos(camYaw);
 if(g.t<4)g.hint=0;
 p.blink={kind:'blink',x:p.x,y:p.y,z:p.z,endX:p.x,endY:p.y,endZ:p.z,start:g.t,duration:.64};
 g.spells.push(p.blink);
 p.dash=.2;p.immune=Math.max(p.immune,.4);p.dashCD=(3.1-.38*p.upgrade[6]-.25*g.stats[7])/(1+g.stats[24]);p.touched=new Set();
 snd(650,65,.27,.078,'triangle')
}
$('dash').onpointerdown=e=>{e.preventDefault();dash()};$('dash').onclick=e=>{if(!e.detail)dash()};

function nova(){
 if(mode!=='play'||g.p.novaCD>0)return;
 let p=g.p;p.novaCD=8-2*g.stats[8];
 if(g.t<4)g.hint=0;
 p.frostTime=g.t;
 g.spells.push({kind:'frost',x:p.x,z:p.z,start:g.t,duration:1.04});
 for(let f of g.foes)if(dist(p,f)<=5.15){f.frozen=f.type===3?.65:2.6;hit(f,22+p.level*2)}
 snd(1200,120,.5,.083,'triangle')
}
$('nova').onpointerdown=e=>{e.preventDefault();nova()};$('nova').onclick=e=>{if(!e.detail)nova()};
cvs.oncontextmenu=e=>e.preventDefault();
cvs.onwheel=e=>{if(mode==='play'){e.preventDefault();desiredZoom=clamp(desiredZoom+.004*e.deltaY,3.8,8.2)}};
cvs.onpointerdown=e=>{
 if(mode!=='play')return;
 cvs.setPointerCapture(e.pointerId);
 if(e.pointerType==='mouse'||e.clientX>W*.5){
  if(!look)look={id:e.pointerId,x:e.clientX,y:e.clientY};return
 }
 if(control)return;
 control={id:e.pointerId,x:e.clientX,y:e.clientY};
 Object.assign($('stick').style,{left:e.clientX+'px',top:e.clientY+'px',bottom:'auto',display:'block',transform:'translate(-50%,-50%)'})
};
cvs.onpointermove=e=>{
 if(look?.id===e.pointerId){
 let speed=e.pointerType==='mouse'?.006:4.7/W;
 camYaw+=(e.clientX-look.x)*speed;desiredPitch=clamp(desiredPitch+(e.clientY-look.y)*.003,.045,.57);
 look.x=e.clientX;look.y=e.clientY;return
 }
 if(control?.id!==e.pointerId)return;let x=e.clientX-control.x,z=e.clientY-control.y,d=Math.max(36,hyp(x,z));stickX=x/d;stickZ=z/d;$('stick').firstChild.style.transform='translate('+stickX*25+'px,'+stickZ*25+'px)'
};
cvs.onpointerup=cvs.onpointercancel=cvs.onlostpointercapture=e=>{if(control?.id===e.pointerId)resetMove();if(look?.id===e.pointerId)look=null};
window.onkeydown=e=>{
 let code=e.code;if(code==='Escape'||code==='KeyP'){if(!e.repeat){if(['help','skills','mage'].includes(mode))menu();else pause()}return}
 if(mode==='level'&&/^Digit[1-3]$/.test(code)&&!e.repeat){$('choice'+(Number(e.key)-1))?.click();return}
 if(mode!=='play')return;
 if(code==='Space'||code.startsWith('Arrow'))e.preventDefault();keys.add(code);
 if(e.repeat)return;
 if(code==='KeyC')switchView();
 if(code==='Space')jump();
 if(code==='ShiftLeft'||code==='ShiftRight')dash();
 if(code==='KeyQ')nova()
};
window.onkeyup=e=>keys.delete(e.code);
window.onblur=()=>{keys.clear();release();if(mode==='play')pause()};
document.onvisibilitychange=()=>{if(document.hidden&&mode==='play')pause()};
window.onresize=()=>{resize();if(g)world(g)};
