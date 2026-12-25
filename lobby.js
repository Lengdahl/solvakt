"use strict";
// Previewing a locked destination never changes the last playable selection.
let previewMap=profile.map;
const trials=[
 ['Normal','Survive five waves in the maple grove. Dodge the glowing circles before they erupt.'],
 ['Hard','Survive five waves beneath the aurora. Escape the frost circles before they slow you.'],
 ['Expert','Survive five waves under a burning eclipse. Evade the trail of eruptions that follows you.']
];
const symbolFor=id=>'<svg aria-hidden="true"><use href="#'+id+'"/></svg>';
function showMap(i,remember=false){
 if(!regions[i]||mode!=='menu')return;
 const [difficulty,description]=trials[i],r=regions[i],locked=!openRegion(i);
 previewMap=i;
 if(remember&&!locked&&profile.map!==i){profile.map=i;saveProgress()}
 const scenes=$('scenery').children;
 regions.forEach((_,n)=>{
  scenes[n].classList.toggle('current',n===i);
  $('region'+n).setAttribute('aria-pressed',String(n===i))
 });
 const points=profile.scores[i];
 $('mapDetails').innerHTML='<div class="eyebrow">Isle 0'+(i+1)+'<i></i>'+difficulty+'</div>'+
  '<h2>'+r.name+'</h2><p>'+description+'</p><div class="mapStats">'+
  '<div>'+symbolFor('oni')+'<span><small>Boss</small>'+r.boss+'</span></div>'+
  '<div>'+symbolFor('cup')+'<span><small>Map best</small>'+(points?points.toLocaleString('en-US')+' pts':'—')+'</span></div></div>';
 $('start').disabled=locked;
 $('start').innerHTML=symbolFor(locked?'lockIcon':'playIcon')+'<span>'+(locked?'Locked':'Start Run')+'</span>';
 $('requirement').hidden=!locked;
 $('start').setAttribute('aria-label',locked?'Locked. Defeat the Oni King in Moonlit Shrine.':'Start Run in '+r.name)
}
function refreshLobby(){
 const count=regions.filter((_,i)=>openRegion(i)).length;
 $('unlocked').textContent=count+' / '+regions.length+' unlocked';
 $('mapList').innerHTML=regions.map((r,i)=>{
  const locked=!openRegion(i),cleared=profile.clears[i];
  const status=locked?'Locked':cleared?'Cleared':'Unlocked';
  return '<button class="destination'+(locked?' closed':'')+'" id="region'+i+'" aria-label="'+r.name+', '+status+', '+trials[i][0]+'">'+
   '<span class="caption">'+symbolFor(locked?'lockIcon':cleared?'cup':'mapIcon')+r.name+'</span></button>'
 }).join('');
 regions.forEach((r,i)=>{
  const el=$('region'+i);
  el.onclick=()=>showMap(i,true);
  el.onkeydown=e=>{
   if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
   e.preventDefault();
   const n=regions.length,k=e.key==='Home'?0:e.key==='End'?n-1:(i+(e.key==='ArrowRight'?1:-1)+n)%n;
   $('region'+k).focus();showMap(k,true)
  }
 });
 showMap(previewMap)
}
function mageMenu(){
 const s=profile.ranks;
 const spells=[['Foxfire Dart',0],['Winter Bell',22],['Veilstep',26]];
 for(const [j,id] of spellIds.entries()){
  const ult=lanes[j][8];
  for(const k of [id,ult])if(s[k])spells.push([spellName(k),iconOf(k)])
 }
 const details=spells.map(([name,icon])=>'<div>'+iconArt(icon)+name+'</div>').join('');
 const chosen=lanes.map((ids,j)=>{
  const spec=ids.slice(6,8).find(i=>s[i]);
  return '<button id="branch'+j+'" class="school'+j+'">'+iconArt(j*10+9)+'<span>'+paths[j]+' · '+invested(j)+'<small>'+(spec?talents[spec][0]:'View talents')+'</small></span></button>'
 }).join('');
 panel('mage','Star Mage','<div class="mageStats"><div>Max health<b>'+(100+15*s[3])+'</b></div><div>Skill points left<b>'+freePoints()+'</b></div><div>Best score<b>'+best.toLocaleString('en-US')+'</b></div></div>'+
  '<h3>Starting spells</h3><div class="loadout">'+details+'</div><h3>Talent paths</h3><div class="branches">'+chosen+'</div>'+storageNote()+button('Skill Tree','editBuild')+button('Back to Atlas','toMaps',true),'Mage');
 $('panel').classList.add('character');
 paths.forEach((_,j)=>$('branch'+j).onclick=()=>skillMenu(lanes[j][0]));
 $('editBuild').onclick=()=>skillMenu();$('toMaps').onclick=menu
}
$('start').onclick=()=>{if(mode==='menu'&&openRegion(previewMap))start(previewMap)};
$('mage').onclick=mageMenu;

refreshLobby();
