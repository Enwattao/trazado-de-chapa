"use strict";
(function(root){
function baseGeometry(dia,k,base){
 const a=dia/2,u=Math.PI/k;
 const apothem=base==="perimeter"?a*u/Math.tan(u):a;
 const vertex=apothem/Math.cos(u);
 return {a,apothem,vertex,perimeter:2*k*apothem*Math.tan(u),side:2*apothem*Math.tan(u),u};
}
function meridian({dia,h,k=15,tip=0,n=10,profile="sphere",minor=5,major=10,base,rebate=54}){
 const ring=baseGeometry(dia,k,base), a=profile==="sphere"?dia/2:ring.apothem,q=tip/2;
 if(![dia,h,tip].every(Number.isFinite)||a<=0||h<=0||q<0||q>=a||h>a)throw Object.assign(new Error("Revisa la altura y los diámetros. La altura no puede superar el radio de base efectivo y el hueco debe ser menor que la base."),{fields:[...(h>a||h<=0?["h","dia"]:[]),...(q<0||q>=a?["tip","dia"]:[])]});;
 const model={profile,a,h,split:null,radii:[],ring};
 let full,cut,at;
 if(profile==="two"||profile==="ellipse"){
  if(![minor,major].every(x=>Number.isInteger(x)&&x>=1&&x<=28))throw Object.assign(new Error("Pon entre 1 y 28 paralelas en cada arco."),{fields:[...[minor,major].entries()].filter(([,n])=>!Number.isInteger(n)||n<1||n>28).map(([i])=>i?"goreMajor":"goreMinor")});
  if(!Number.isFinite(rebate)||rebate<0||rebate>100)throw Error("El rebaje debe ir de 0 a 100 %.");
  // Curva de dos arcos tangentes con un ajuste provisional a las referencias de taller.
  // Los tres puntos conocidos son de un mismo diámetro y altura, no una validación general.
  const limit=x=>Math.min(.975,Math.max(.22,x));
  const normal=limit(.64225+.46194*(h/a-.4));
  const r=h*(profile==="two"?normal:normal+(.96861-normal)*rebate/100);
  const R=(a*a+h*h-2*a*r)/(2*(h-r)),theta=Math.asin((a-r)/(R-r)),join=R*theta,b=a-r;
  const joinX=R*Math.sin(theta);
  full=join+r*(Math.PI/2-theta);
  cut=q<=joinX?R*Math.asin(q/R):join+r*(Math.asin((q-b)/r)-theta);
  at=s=>{if(s<=join){const t=s/R;return [R*Math.sin(t),h-2*R*Math.sin(t/2)**2]}const t=theta+(s-join)/r;return [b+r*Math.sin(t),r*Math.cos(t)]};
  model.split=join;
  model.radii=[r,R];
  model.sweeps=[90-theta*180/Math.PI,theta*180/Math.PI];
 }else{
  const R=(a*a+h*h)/(2*h), alpha=2*Math.atan2(h,a);
  full=R*alpha;
  cut=R*Math.asin(q/R);
  at=s=>{const t=s/R;return [R*Math.sin(t),h-2*R*Math.sin(t/2)**2]};
 }
 if(!Number.isFinite(full)||full<=cut)throw Error("El hueco no deja un gajo aprovechable.");
 const points=[];const add=(from,to,count)=>{for(let i=1;i<=count;i++)points.push(i===count?to:from+(to-from)*i/count);};
 points.push(cut);
 if(model.split!==null){
  if(cut<model.split) add(cut,model.split,major);
  add(Math.max(model.split,cut),full,minor);
 }else{
  if(!Number.isInteger(n)||n<4||n>28)throw Error("Pon entre 4 y 28 paralelas.");
  add(cut,full,n);
 }
 return {...model,full,cut,len:full-cut,at,points,along:u=>at(cut+(full-cut)*u)};
}
const halfWidth=(r,k,base,profile)=>r*(profile==="sphere"&&base!=="tangent"?Math.PI/k:Math.tan(Math.PI/k));
// Reparto orientativo al recorrer el borde neto desde la base hacia la punta.
function edgeHoles(edge,count){
 if(!count)return {step:0,marks:[]};
 const lengths=[0];
 for(let i=1;i<edge.length;i++)lengths.push(lengths.at(-1)+Math.hypot(edge[i][0]-edge[i-1][0],edge[i][1]-edge[i-1][1]));
 const step=lengths.at(-1)/count;
 const marks=Array.from({length:count},(_,i)=>{
  const at=i*step,j=Math.max(1,lengths.findIndex(v=>v>=at)),gap=lengths[j]-lengths[j-1],w=gap>0?(at-lengths[j-1])/gap:0;
  return {i:i+1,p:edge[j-1].map((x,k)=>x+(edge[j][k]-x)*w)};
 });
 return {step,marks};
}
const api={meridian,halfWidth,baseGeometry,edgeHoles};if(typeof module!=="undefined")module.exports=api;else root.GoreProfile=api;
})(globalThis);
