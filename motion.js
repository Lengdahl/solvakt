"use strict";
// One cycle spans two strides. A stopped mage settles without teleporting the feet.
function advanceGait(p,dx,dz,dt){
 const distance=hyp(dx,dz),speed=distance/dt,travel=p.dash>0?0:clamp(speed/4.2,0,1);
 p.run+=(travel-p.run)*(1-Math.exp(-dt*(travel>p.run?15:11)));
 if(distance>.00001&&p.dash<=0){
  const u=camYaw-p.lean,k=1-Math.exp(-16*dt);
  p.side+=((dx*cos(u)+dz*sin(u))/distance-p.side)*k;
  p.forward+=((dx*sin(u)-dz*cos(u))/distance-p.forward)*k;
  p.stride=(p.stride+TAU*distance/(2.21+.047*speed))%TAU
 }
}
// Two equal-length leg bones, with the ankle planted for the contact portion.
// Work in the mage's own forward/side axes, including strafing and backpedalling.
function legPose(d,p,bob,air){
 const cycle=(p.stride/TAU+(d<0?.5:0))%1,flight=clamp((cycle-.35)/.65,0,1);
 const lift=sin(PI*flight)**2,run=p.run*(1-air);
 const reach=.425*run*(cycle<.35?1-2*cycle/.35:-cos(PI*flight));
 const dx=p.side*reach,dz=-p.forward*reach+d*.25*air,dy=-.645-bob+.315*lift*run+air*(d<0?.29:.16);
 const length=hyp(dx,dy,dz),slack=.396**2-length*length*.25;
 // Round the transition to full extension to prevent a knee snap.
 const bend=Math.sqrt((slack+hyp(slack,.009))*.5);
 const knee=[dx*.5,dy*.5-bend*dz/length,dz*.5+bend*dy/length];
 const tilt=lift*run*(.42+.32*cos(PI*flight))+air*(d<0?.22:.81);
 return (v,i,leg)=>{
  const [x,y,z]=v;
  if(i>=leg.foot){
   const f=y-.115;
   return [x+dx,.76+dy+f*cos(tilt)-z*sin(tilt),dz+z*cos(tilt)+f*sin(tilt)]
  }
  const shin=i>=leg.shin,t=shin?(.44-y)/.325:(.76-y)/.32;
  const k=shin?1-t:t,s=shin?t:0;
  return [x+dx*s+knee[0]*k,.76+dy*s+knee[1]*k,z+dz*s+knee[2]*k]
 }
}
function castPose(g){
 const {p,t}=g,m=idleMage,phase=p.stride,air=p.y/jumpHeight,run=p.run*(1-air),rot=-camYaw+p.lean;
 const age=t-(p.castTime??-2),cold=t-(p.frostTime??-2);
 const kick=sin(PI*Math.min(1,age/.23))**2,release=Math.max(0,1-age/.185);
 const charge=p.cd>0&&p.cd<.13?1-p.cd/.13:0;
 const frost=Math.max(0,sin(PI*Math.min(1,cold/.61)))**.65;
 const blink=clamp(p.dash/.2,0,1);
 // The free arm follows the opposite foot, reversing on a backpedal.
 const swing=-run*cos(phase+.15*PI)*(p.forward+.36*Math.abs(p.side));
 const bob=.014*sin(t*3)*(1-run)+run*(.012-.047*cos(phase*2-1.64))+.06*frost-.116*sin(PI*p.landing/.17)**2;
 const lift=.16*air+.085*charge+.29*frost-.045*kick+.04*swing;
 const theta=.38*kick-.14*charge-.22*frost-.12*swing;
 const c=cos(theta),s=sin(theta),tilt=.155*run*p.forward+.18*blink+.055*kick+.105*air;
 const legs=m.legs.map(l=>legPose(l.d,p,bob,air));
 function staff([x,y,z]){
  const h=y-1.18,d=z+.39;
  return [x+.095*frost,1.18+h*c+d*s+lift,-.39+d*c-h*s-.09*kick-.15*swing]
 }
 function body(x,y,z){
  const upper=clamp((y-.85)*1.45,0,1);
  const twist=-.13*swing*upper;
  return [x+twist*z+upper*(.04*swing+run*.075*p.side),y+tilt*z*upper,z-twist*x-tilt*Math.max(0,y-.8)]
 }
 function vertex(v,i){
  if(i<m.body){
   const k=i<m.legs[0].end?0:1;
   return legs[k](v,i,m.legs[k])
  }
  let [x,y,z]=v;
  if(i>=m.staff)return body(...staff(v));
  if(i>=m.right[0]&&i<m.right[1]){
   const f=clamp((-z+.025)/.41,0,1);
   return body(x+.095*frost*f,y+lift*f,z-(.09*kick+.15*swing)*f)
  }
  if(i>=m.left[0]&&i<m.left[1]){
   const a=1.28*frost-.78*swing+.22*run+.64*air,dy=y-1.37;
   return body(x-.19*frost-.17*air*clamp(-dy*2,0,1),1.37+dy*cos(a)-z*sin(a),dy*sin(a)+z*cos(a))
  }
  if(i>=m.scarf&&i<m.head){
   const f=clamp((z-.2)/.67,0,1),wave=sin(phase*2-5*f);
   return body(x+f*(.07*sin(4*t-f*4)-p.side*run*.43),y+f*(.06*cos(3*t-f*5)+run*(.38+.12*wave)+air*(.48+.31*cos(PI*p.jumpTime/airTime))),z+f*(.36*air+run*(.19+.23*p.forward)))
  }
  if(i>=m.head){
   const hat=Math.max(0,y-1.87);
   x+=hat*run*.07*sin(phase-.5);z+=hat*run*.09*cos(2*phase)
  }
  if(y<.96){
   const h=(.96-y)/.65;
   z+=h*run*(.13*p.forward+.09*sin(phase+x*5));
   x-=h*run*(.14*p.side+.04*cos(phase));
   y+=h*(.145*air+run*(.062+.038*sin(phase*2+4*x)))
  }
  return body(x,y,z)
 }
 const [x,y,z]=body(...staff([.713,2.087,-.39]));
 return {m,bob:bob+p.y,rot,vertex,blink,charge,release,frost,
  tip:[p.x+x*cos(rot)+z*sin(rot),y+bob+p.y,p.z+z*cos(rot)-x*sin(rot)]}
}
