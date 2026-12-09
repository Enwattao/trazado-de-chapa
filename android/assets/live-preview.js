"use strict";
(function(root){
const T=2*Math.PI, rad=a=>a*T/360;
const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]), mul=(a,s)=>a.map(v=>v*s);
const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0), cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const unit=a=>mul(a,1/(Math.hypot(...a)||1)), mix=(a,b,t)=>add(a,mul(sub(b,a),t));
const avg=a=>mul(a.reduce(add),1/a.length);
const p=(x,y,z)=>[x,y,z], Z=p(0,0,1), Y=p(0,1,0), X=p(1,0,0);
const samples=(n,fn)=>Array.from({length:n},(_,i)=>fn(i*T/n,i));
const ring=(o,r,n=48,u=X,v=Y)=>samples(n,t=>add(o,add(mul(u,r*Math.cos(t)),mul(v,r*Math.sin(t)))));
const corners=(w,b)=>{const a=Math.atan2(b,w);return [a,Math.PI-a,Math.PI+a,T-a,T+a];};
const rounded=(w,b,r,n=12)=>Array.from({length:4},(_,q)=>Array.from({length:n},(_,i)=>{
 const a=T*(q+i/(n-1))/4, m=T*(q+.5)/4;
 return p(Math.sign(Math.cos(m))*(w/2-r)+r*Math.cos(a),Math.sign(Math.sin(m))*(b/2-r)+r*Math.sin(a),0);
})).flat();
const f=new Intl.NumberFormat("es-ES",{maximumFractionDigits:2,useGrouping:false});
const num=(v,u=" mm")=>f.format(v)+u;
const svg=(body,view="0 0 300 164")=>'<svg viewBox="'+view+'" role="img" aria-label="Dibujo orientativo de la pieza">'+body+'</svg>';
const style=(active,dash=false)=>' class="lv-mark'+(active?' lv-hot':'')+(dash?' lv-dash':'')+'"';
function flat(key,v,result,focus){
 const rows=key==="elbow"?result.points.map(q=>[q.x,q.net,q.cut]):result[0].rows.map(q=>q.slice(1).map(s=>parseFloat(s.replace(",","."))));
 const mx=rows.at(-1)[0], ys=rows.flatMap(q=>q.slice(1)), lo=Math.min(...ys,0), hi=Math.max(...ys);
 const trans=([x,y])=>[26+248*x/mx,130-102*(y-lo)/(hi-lo||1)].map(n=>n.toFixed(2)).join(",");
 const path=ps=>ps.map(trans).join(" ");
 const cut=rows.map(([x,net,y])=>[x,y]), net=rows.map(([x,y])=>[x,y]);
 let body='<polygon class="lv-flat" points="'+path([[0,0],...cut,[mx,0]])+'"/>';
 if(focus==="bead"&&v.bead>0){
  body+='<polygon class="lv-allowance" points="'+path([...cut,...net.slice().reverse()])+'"/>';
  body+='<polyline'+style(false,true)+' points="'+path(net)+'"/>';
 }
 if(focus!=="bead")for(const [x,y,z] of rows)body+='<polyline'+style(true)+' points="'+path([[x,0],[x,z]])+'" opacity=".60"/>';
 body+='<polyline'+style(focus==="bead")+' points="'+path(cut)+'"/>';
 body+='<text x="150" y="153">'+(focus==="bead"?"Perfil de corte y línea neta":"Reparto de paralelas")+'</text>';
 return svg(body);
}
function draw(key,v,focus="",result=null){
 if(!Object.values(v).every(Number.isFinite))return null;
 if(key==="euTee"){
  if(!result)return null;
  const {teeLeft:l,teeRight:r,teeBase:b,L,h}=v;
  const lo=Math.max(l,r)/2, scale=Math.min(254/L,130/(lo+h)), x=150-L*scale/2, z=20+(130-(lo+h)*scale)/2+lo*scale;
  const y=u=>z-u*scale, X=u=>x+u*scale;
  const a=[x,y(l/2)],c=[X(L),y(r/2)],d=[X(L),y(-r/2)],e=[X((L+b)/2),y(-h)],f=[X((L-b)/2),y(-h)],g=[x,y(-l/2)];
  const coords=p=>p.map(q=>q.toFixed(2)).join(",");
  const mark=(pts,...keys)=>'<polyline'+style(keys.includes(focus),!keys.includes(focus))+' points="'+pts.map(coords).join(" ")+'"/>';
  const silhouette='<polygon class="lv-flat" points="'+[a,c,d,e,f,g].map(coords).join(" ")+'"/>';
  return {svg:svg(silhouette+mark([a,g],"teeLeft","bead")+mark([c,d],"teeRight","bead")+mark([f,e],"teeBase","bead")+mark([[x,z],[X(L),z]],"L")+mark([[150,z],[150,y(-h)]],"h")),caption:focus==="bead"?"Margen solo en las tres bocas. La unión no gana anchura.":"Alzado · izquierda "+num(l)+" · derecha "+num(r)+" · base "+num(b)+"."};
 }
 const shells=[], marks=[];let eye=p(.85,-2,1.05),caption="";
 const mark=(pts,...keys)=>marks.push({pts,keys});
 const line=(a,b,...keys)=>mark([a,b],...keys);
 const shell=(rings,keys=[],opts={})=>shells.push({rings,keys,...opts});
 const baseKeys={reducer:["big","small"],reducerX:["big","small"],hopperRound:["l","d"],hopperRect:["l","a"],squareShift:["a","dia"],squareTilt:["a","dia"],roundRect:["a","c"]};
 if(key==="elbow"||key==="miterElbow"){
  if(!result)return null;
  if(["n","divs","bead"].includes(focus)){
   const count=v.divs??v.n;
   const extra=focus==="bead"?num(v.bead)+(key==="elbow"?" añadidos una vez en la media virola.":" añadidos al borde del inglete.") : count+" paralelas · "+num(v.p/count)+" entre marcas.";
   return {svg:flat(key,v,result,focus),caption:extra};
  }
  const r=v.p/T, t=rad(v.angle);
  if(key==="elbow"){
   const R=result.R,k=v.parts;
   // N equivalentes enteras: media de entrada, N−1 enteras, media de salida.
   // Las dos hemitramas tienen la mitad del giro de cada virola intermedia.
   const stops=[0,...Array.from({length:k},(_,i)=>(i+.5)*t/k),t];
   const rings=stops.map(a=>{
    const u=p(Math.sin(a),0,Math.cos(a));return ring(mul(u,R),r,48,u,Y);
   });
   const reparto=(k===1?"Sin enteras":(k-1)+(k===2?" entera":" enteras"))+" y una media en cada extremo";
   shell(rings,["p","p"],{joins:"parts"});
   line(p(0,0,0),p(0,0,R),"inches");
   mark(Array.from({length:35},(_,i)=>p(R*Math.sin(t*i/34),0,R*Math.cos(t*i/34))),"angle","inches");
   caption=focus==="inches"?"Radio al eje: "+num(R)+" (pulgadas × 38).":focus==="parts"?reparto+". Las juntas están en rojo.":focus==="angle"?"Giro del codo: "+num(v.angle,"°")+".": "Ø chapa: "+num(2*r)+" · Radio al eje: "+num(R)+". "+reparto+".";
  }else{
   const a=p(-v.L,0,0),b=p(0,0,0),c=p(v.M*Math.cos(t),0,-v.M*Math.sin(t));
   const u=p(Math.sin(t/2),0,Math.cos(t/2)),end=p(Math.sin(t),0,Math.cos(t));
   const j=ring(b,r/Math.cos(t/2),48,u,Y).map(q=>p(q[0],q[1]*Math.cos(t/2),q[2]));
   shell([ring(a,r,48,Z,Y),j,ring(c,r,48,end,Y)],["p","p"],{joins:"angle"});
   line(a,b,"L","angle");line(b,c,"M","angle");
   caption=focus==="L"||focus==="M"?"Largo al cruce de ejes: "+num(v[focus])+".":focus==="angle"?"Giro de la escuadra: "+num(v.angle,"°")+".":"Ø chapa: "+num(2*r)+" · Un solo inglete.";
  }
  eye=p(-1.35,-3,1.3);
 }else if(key==="branch"||key==="teeStd"){
  if(!result)return null;
  const R=v.main/2,r=v.leg/2,t=rad(v.angle??90),axis=p(Math.cos(t),0,Math.sin(t)), u=p(-Math.sin(t),0,Math.cos(t));
  const len=Math.max(R*1.65,v.h*Math.cos(t)+r*1.55);
  const a=p(-R*1.65,0,0),b=p(len,0,0), tip=mul(axis,v.h);
  shell([ring(a,R,48,Y,Z),ring(b,R,48,Y,Z)],["main","main"]);
  const n=48,end=ring(tip,r,n,u,Y),saddle=end.map((q,i)=>{
   const y=q[1],z=Math.sqrt(Math.max(0,R*R-y*y));
   return add(q,mul(axis,(z-q[2])/axis[2]));
  });
  shell([saddle,end],["joint","leg"],{noFirst:true});
  mark([...saddle,saddle[0]],"n","seam");
  if(focus==="n")for(let i=0;i<v.n;i++){const j=Math.round(i*n/v.n)%n;marks.push({pts:[saddle[j]],keys:["n"]});}
  line(p(0,0,0),tip,"h","angle");line(p(0,0,0),b,"angle");
  const phase=result[0]?.seamAngle;
  if(Number.isFinite(phase)){
   const top=add(tip,add(mul(u,r*Math.cos(phase)),mul(Y,r*Math.sin(phase))));
   const z=Math.sqrt(Math.max(0,R*R-top[1]*top[1]));
   const bottom=add(top,mul(axis,(z-top[2])/axis[2]));
   line(top,bottom,"branchSeam");
  }
  caption=focus==="n"?v.n+" divisiones en la unión.":focus==="angle"?"Ángulo entre ejes: "+num(v.angle,"°")+".":focus==="h"?"Altura desde el cruce de ejes: "+num(v.h)+".":"Ø principal: "+num(v.main)+" · Ø ramal: "+num(v.leg)+".";
 }else if(baseKeys[key]){
  if(!result)return null;
  const round=key==="reducer"||key==="reducerX";
  const x=v.x??0,y=v.y??0, tilt=rad(v.tilt??0),o=p(x,y,v.h),o0=p(0,0,0);
  let lower, upper;
  if(round){
   const n=Math.max(24,Math.ceil(v.n/24)*24);
   lower=ring(o0,v.big/2,n);upper=ring(o,v.small/2,n);
  }else if(key==="hopperRect"){
   lower=rounded(v.l,v.w,0,2);upper=rounded(v.a,v.b,0,2).map(q=>add(q,o));
  }else if(key==="roundRect"){
   lower=rounded(v.a,v.b,v.r);upper=rounded(v.c,v.e,v.s).map(q=>add(q,o));
  }else{
   const w=v.l??v.a,b=v.w??v.b,r=(v.d??v.dia)/2,a=corners(w,b),n=12;
   const ang=Array.from({length:4*n},(_,i)=>{const j=Math.floor(i/n);return a[j]+(a[j+1]-a[j])*(i/n-j)});
   lower=ang.map(t=>{const c=Math.cos(t),s=Math.sin(t),q=Math.min(w/2/Math.abs(c),b/2/Math.abs(s));return p(q*c,q*s,0);});
   upper=ang.map(t=>add(o,p(r*Math.cos(t)*Math.cos(tilt),r*Math.sin(t),r*Math.cos(t)*Math.sin(tilt))));
  }
  const keys=baseKeys[key], groups=round?(v.p??1):4;
  shell([lower,upper],[],{});
  if(groups>1)for(let i=0;i<groups;i++){const j=Math.round(i*lower.length/groups)%lower.length;mark([lower[j],upper[j]],"p");}
  if(focus==="n"){
   const n=round?v.n:4*v.n, ncap=Math.min(120,n);
   for(let i=0;i<ncap;i++){const j=Math.round(i*lower.length/ncap)%lower.length;mark([lower[j],upper[j]],"n");}
  }
  if(key==="roundRect"){
   for(let i=0;i<4;i++){mark(lower.slice(i*12,i*12+12),"r");mark(upper.slice(i*12,i*12+12),"s");}
  }
  const ordered=key==="hopperRect"?[[v.l,v.w],[v.a,v.b]]:key==="roundRect"?[[v.a,v.b],[v.c,v.e]]:!round?[[v.l??v.a,v.w??v.b],null]:[null,null];
  const widthKey=key==="hopperRect"?["w","b"]:key==="roundRect"?["b","e"]:[v.w===undefined?"b":"w",null];
  [lower,upper].forEach((q,i)=>{
   const o=i? p(x,y,v.h):o0;
   if(ordered[i]){
    const [a,b]=ordered[i];line(add(o,p(-a/2,-b/2,0)),add(o,p(a/2,-b/2,0)),keys[i]);line(add(o,p(a/2,-b/2,0)),add(o,p(a/2,b/2,0)),widthKey[i]);
   }else{
    const r=(round?(i?v.small:v.big):(v.d??v.dia))/2, t=i?tilt:0;
    line(add(o,p(-r*Math.cos(t),0,-r*Math.sin(t))),add(o,p(r*Math.cos(t),0,r*Math.sin(t))),keys[i]);
   }
  });
  line(p(x,y,0),o,"h");line(o0,p(x,0,0),"x");line(p(x,0,0),p(x,y,0),"y");
  if(focus==="tilt"){
   const d=(v.dia??0)/2;line(add(o,p(-d,0,0)),add(o,p(d,0,0)),"tilt");
   line(add(o,p(-d*Math.cos(tilt),0,-d*Math.sin(tilt))),add(o,p(d*Math.cos(tilt),0,d*Math.sin(tilt))),"tilt");
  }
  caption="Altura: "+num(v.h)+".";
 }else return null;

 const points=shells.flatMap(s=>s.rings.flat());
 const view=unit(eye), right=unit(cross(Z,view)), up=cross(view,right);
 const project=q=>[dot(q,right),-dot(q,up),dot(q,view)];
 const raw=points.map(project), x=raw.map(q=>q[0]),y=raw.map(q=>q[1]);
 const x0=Math.min(...x),x1=Math.max(...x),y0=Math.min(...y),y1=Math.max(...y);
 const scale=Math.min(248/(x1-x0||1),132/(y1-y0||1)), xy=q=>[150+(q[0]-(x0+x1)/2)*scale,82+(q[1]-(y0+y1)/2)*scale].map(t=>t.toFixed(2)).join(",");
 const path=q=>q.map(o=>xy(project(o))).join(" ");
 const faces=[];
 const face=(qs,type,tone=0)=>{
  const raw=qs.map(project);faces.push({depth:avg(raw)[2],xy:raw.map(xy).join(" "),type,tone});
 };
 for(const {rings,joins,keys,noFirst} of shells){
  const n=rings[0].length, center=rings.map(avg), inner=rings.map((row,i)=>row.map(q=>mix(center[i],q,.935)));
  for(let i=0;i<rings.length-1;i++){
   for(let j=0;j<n;j++){
    const k=(j+1)%n, A=rings[i],B=rings[i+1],quad=[A[j],A[k],B[k],B[j]],c=avg(quad),d=sub(c,mix(center[i],center[i+1],.5));
    let normal=unit(cross(sub(quad[1],quad[0]),sub(quad[3],quad[0])));
    if(dot(normal,d)<0)normal=mul(normal,-1);
    const li=dot(normal,unit(p(-.36,-.7,1)));
    if(dot(normal,view)>=0)face(quad,"metal",Math.round(72+12*li));
    else face([inner[i][j],inner[i][k],inner[i+1][k],inner[i+1][j]],"inner",Math.round(38+7*li));
   }
  }
  for(const k of [0,rings.length-1]){
   if(k===0&&noFirst)continue;
   for(let j=0;j<n;j++){
    const m=(j+1)%n;face([rings[k][j],rings[k][m],inner[k][m],inner[k][j]],"rim",48);
   }
  }
  if(keys[0]===focus)for(const k of [0,rings.length-1])mark([...rings[k],rings[k][0]],focus);
  if(focus==="leg"&&keys[1]==="leg"){const a=rings.at(-1);line(a[0],a[a.length/2],"leg");}
  if(focus==="main"&&keys[0]==="main"){const a=rings[0];line(a[0],a[a.length/2],"main");}
  if(joins)for(let i=1;i<rings.length-1;i++){
   const loop=rings[i],c=center[i],visible=q=>dot(sub(q,c),view)>=0;
   for(let j=0;j<n;j++){const a=loop[j],b=loop[(j+1)%n];if(visible(mix(a,b,.5)))marks.push({pts:[a,b],keys:[joins,"seam"],joint:joins==="parts"?i:null});}
  }
 }
 const polygons=faces.sort((a,b)=>a.depth-b.depth).map(q=>{
  const color="hsl(165 16% "+q.tone+"%)";
  return '<polygon points="'+q.xy+'" fill="'+color+'" stroke="'+color+'" stroke-width=".58"/>';
 }).join("");
 const guides=marks.filter(q=>q.keys.includes(focus)||q.keys.some(k=>k==="seam"||k==="p"||k==="branchSeam")).map(q=>{
  const isHot=q.keys.includes(focus)||q.keys.includes("branchSeam");
  if(q.pts.length===1){const [x,y]=xy(project(q.pts[0])).split(",");return '<circle class="lv-dot" cx="'+x+'" cy="'+y+'" r="2"/>';}
  return '<polyline'+style(isHot,!isHot)+(q.joint?' data-joint="'+q.joint+'"':'')+' points="'+path(q.pts)+'"/>';
 }).join("");
 return {svg:svg(polygons+guides),caption};
}
const api={draw};if(typeof module!=="undefined")module.exports=api;else root.LivePreview=api;
})(globalThis);
