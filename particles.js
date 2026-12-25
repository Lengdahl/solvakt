"use strict";
// World-space paths are projected anew when the player turns the camera.
// Stroke each continuous visible section in a single pass so joints never flare.
function strand(path,color,w,opacity=1,taper=false){
 if(opacity<.008||path.length<2)return;
 const pts=path.map(v=>point(...v));
 let count=0,width=0;
 ctx.beginPath();
 for(let i=0;i<pts.length;i++){
  const q=pts[i];if(!q)continue;
  const prev=pts[i-1],next=pts[i+1];
  if(!prev){ctx.moveTo(q[0],q[1]);continue}
  if(next)ctx.quadraticCurveTo(q[0],q[1],(q[0]+next[0])*.5,(q[1]+next[1])*.5);
  else ctx.lineTo(q[0],q[1]);
  width+=q[2];count++
 }
 if(!count)return;
 width=clamp(w*width/count,.75,26);
 ctx.globalAlpha=opacity*.18;ctx.strokeStyle=color;ctx.lineWidth=width*2.7;ctx.stroke();
 ctx.globalAlpha=opacity*.8;ctx.lineWidth=width;ctx.stroke();
 ctx.globalAlpha=opacity*.88;ctx.strokeStyle='#edffff';
 if(taper){
  // Draw only contiguous strips. Gaps can be caused by terrain or the mage.
  if(count===pts.length-1){
   ctx.beginPath();ctx.moveTo(pts[0][0],pts[0][1]);
   for(let side of [-1,1])for(let n=0;n<pts.length;n++){
    const i=side<0?n:pts.length-1-n;
    const a=pts[Math.max(0,i-1)],b=pts[Math.min(pts.length-1,i+1)];
    const dx=b[0]-a[0],dy=b[1]-a[1],k=side*width*.34*i/(pts.length-1)/(hyp(dx,dy)||1);
    ctx.lineTo(pts[i][0]+dy*k,pts[i][1]-dx*k)
   }
   ctx.fillStyle='#edffff';ctx.fill()
  }
 }else{ctx.lineWidth=Math.max(.65,width*.32);ctx.stroke()}
 ctx.globalAlpha=1
}
function sweep(x,y,z,r,angle,span,rise,c,width,opacity){
 const pts=[];
 for(let i=0;i<=12;i++){
  const f=i/12,a=angle+f*span;
  pts.push([x+r*sin(a),y+rise*f,z+r*cos(a)])
 }
 strand(pts,c,width,opacity,true);
 const q=point(...pts[12]);
 if(q)flare(q[0],q[1],.072*q[2],c,opacity,angle)
}
function fragments(pos,u,color,count,extent){
 if(u<0||u>=1)return;
 const ease=1-(1-u)**2;
 for(let i=0;i<count;i++){
  const a=i*2.4,r=extent*ease*(.8+.2*cos(i*8));
  let q=point(pos[0]+sin(a)*r,pos[1]+extent*(.5+sin(i*4.2)*.44)*4*u*(1-u),pos[2]+cos(a)*r);
  if(!q)continue;
  const len=clamp(q[2]*extent*.115*(1-u),1,16);
  ctx.strokeStyle=color;ctx.globalAlpha=(1-u)*.92;ctx.lineWidth=clamp(len*.24,.8,3);
  ctx.beginPath();ctx.moveTo(q[0],q[1]);ctx.lineTo(q[0]-len*cos(a),q[1]+len*(1-u*2));ctx.stroke()
 }
 ctx.globalAlpha=1
}
function boltTrail(b,t){
 const tail=b.trail;
 strand(tail,'#147fee',.085,.84,true);
 if(tail.length<3||quality==='Lite')return;
 const edge=[];
 for(let i=0;i<tail.length;i++){
  let a=t*24-i*.52+b.index,pt=tail[i],r=.105*sin(i/(tail.length-1)*PI);
  edge.push([pt[0]+r*cos(a)*ca,pt[1]+r*sin(a),pt[2]+r*cos(a)*sa])
 }
 strand(edge,'#68eaff',.018,.72,true)
}
function ripplingHalo(e,u,color){
 const r=e.radius*(1-(1-u)**2);
 for(let i=0;i<3;i++)sweep(e.x,.05,e.z,r*.82,i*TAU/3+u*3,1.66,.47*sin(PI*u),color,.04,(1-u)*.8)
}
