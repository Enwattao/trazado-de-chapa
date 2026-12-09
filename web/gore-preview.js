"use strict";
(function(root){
 const profileTools=root.GoreProfile??(typeof require==="function"?require("./gore-profile.js"):null);
 const TAU=2*Math.PI;
 const fmt=new Intl.NumberFormat("es-ES",{maximumFractionDigits:2});
 const points=(n,fn)=>Array.from({length:n+1},(_,i)=>fn(i/n,i));
 const path=(a,cls="",close=false)=>'<path class="'+cls+'" d="M'+a.map(p=>p.map(x=>x.toFixed(2)).join(",")).join(" L")+(close?" Z":"")+'"/>';
 const svg=(label,inside)=>'<svg viewBox="0 0 280 148" role="img" aria-label="'+label+'">'+inside+'</svg>';
 const line=(x,y,w,z,cls="")=>path([[x,y],[w,z]],cls);
 const write=(x,y,s,cls="")=>'<text x="'+x+'" y="'+y+'" class="'+cls+'">'+s+'</text>';
 const circle=(x,y,r,cls="")=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" class="'+cls+'"/>';
 function draw(v,format,deg,focus){
  const {dia,h,k,tip=0,bead=0,base,holes=0}=v;
  if(![dia,h,tip,bead].every(Number.isFinite)||dia<=0||dia>100000||bead<0||bead>100000||
     !Number.isInteger(k)||k<4||k>36||!Number.isInteger(holes)||holes<0||holes>50)return null;
  let m;try{m=profileTools.meridian(v)}catch{return null}
  const r=m.a;
  const size=u=>m.along(u)[0];
  const height=u=>m.along(u)[1];
  const shift=deg*Math.PI/180;
  const bend=u=>format==="banana"?Math.sin(Math.PI*u)**1.17:format==="wheel"?Math.sin(Math.PI*u/2):u*u*(3-2*u);
  const hot=id=>focus===id||(focus==="gorePerim"&&id==="dia")?" hot":"";
  const top=(u,i)=>{const a=TAU*i/k-shift*bend(1-u),b=61*size(u)/r;return [140+b*Math.cos(a),74+b*Math.sin(a)]};
  const seams=Array.from({length:k},(_,i)=>path(points(48,u=>top(u,i)),"gp-seam"+(i===0?" primary":"")+hot("k")));
  const hiddenRing=tip?circle(140,74,61*tip/(2*r),"gp-hole"+hot("tip")):circle(140,74,2,"gp-tip"+hot("tip"));
  const above=svg("Zepelín visto desde arriba",circle(140,74,61,"gp-metal"+hot("dia"))+seams.join("")+hiddenRing);
  const scale=Math.min(192/dia,89/h),X=124,Y=112;
  const edge=(u,sgn)=>[X+sgn*size(u)*scale,Y-height(u)*scale],yTip=Y-height(0)*scale,yFull=Y-h*scale;
  const sideOutline=path([...points(36,u=>edge(1-u,-1)),...points(36,u=>edge(u,1))],"gp-metal",true);
  const [baseL,baseR]=[X-r*scale,X+r*scale],dx=tip*scale/2;
  const arcGroups=m.split===null?[]:[["goreMajor",s=>s<=m.split],["goreMinor",s=>s>=m.split]];
  const guideDots=arcGroups.flatMap(([id,includes])=>focus===id?m.points.filter(includes).flatMap((s,i,all)=>[-1,1].map(sign=>{
   const [rx,z]=m.at(s), px=X+sign*rx*scale,py=Y-z*scale;
   const numbered=i===0||i===all.length-1||i%Math.max(1,Math.ceil(all.length/7))===0;
   return circle(px,py,2.1,"gp-tip hot")+(sign===1&&numbered?write(px+4,py-5,String(i),"gore-fine gp-number"):"");
  })):[]).join("");
  const lateral=svg("Alzado con boca de base, altura y hueco",sideOutline
   +line(X,yFull-4,X,Y+8,"gp-axis")
   +line(baseL,Y,baseR,Y,"gp-rim"+hot("dia"))
   +write(X,134,"Ø "+fmt.format(dia),"gp-dim"+hot("dia"))
   +line(X-dx,yTip,X+dx,yTip,"gp-rim"+hot("tip"))
   +(tip?line(X,yFull,X,yTip,"gp-rim gp-theory"+hot("h"))+write(X,Math.max(14,yTip-7),"Ø "+fmt.format(tip),"gp-dim"+hot("tip")):"")
   +line(231,yFull,231,Y,"gp-rim"+hot("h"))+line(224,yFull,238,yFull,"gp-rim"+hot("h"))
   +line(224,Y,238,Y,"gp-rim"+hot("h"))+write(244,(Y+yFull)/2+4,fmt.format(h),"gp-height"+hot("h"))+guideDots);
  const len=m.len;
  // Vista orientativa de taller: boca grande a la izquierda, punta a la derecha.
  // El deslizador deforma el eje en pantalla, no calcula un patrón de corte.
  const intensity=Math.pow(deg/90,.94);
  const center=t=>{
   const wave=format==="banana"
    ? Math.sin(Math.PI*t)*Math.pow(1-t,1.12)
    : format==="wheel"
      ? Math.sin(Math.PI*Math.pow(t,1.58))
      : Math.sin(Math.PI*t);
   const rise=format==="banana"?.51:format==="wheel"?.24:.245;
   const tipY=format==="banana"?.012:format==="wheel"?.065:.025;
   return [t*(1-intensity*.12),(-rise*wave+tipY*t)*intensity];
  };
  const station=(t,sign,add)=>{
   const [x,y]=center(t);
   return [x,y+sign*(profileTools.halfWidth(size(1-t),k,base,v.profile)+add)/len];
  };
  const border=add=>[...points(88,t=>station(t,1,add)),...points(88,t=>station(1-t,-1,add))];
  const out=border(bead),xs=out.map(p=>p[0]),ys=out.map(p=>p[1]);
  const mx=(Math.min(...xs)+Math.max(...xs))/2,my=(Math.min(...ys)+Math.max(...ys))/2;
  const magnify=Math.min(238/(Math.max(...xs)-Math.min(...xs)),115/(Math.max(...ys)-Math.min(...ys)));
  const map=p=>[140+(p[0]-mx)*magnify,74+(p[1]-my)*magnify];
  const holeSteps=[];
  const holeMarks=holes?[-1,1].flatMap(sign=>{
   const {step,marks}=profileTools.edgeHoles(points(116,t=>station(t,sign,0).map(x=>x*len)),holes);
   holeSteps.push(step);
   return marks.map(({p:pos},i)=>{
    const p=map(pos.map(x=>x/len));
    const num=i===0||i===holes-1||i%Math.max(1,Math.ceil(holes/10))===0;
    return circle(p[0],p[1],2.35,"gp-punch"+hot("goreHoles"))
     +(focus==="goreHoles"&&num?write(p[0],p[1]+(sign>0?10:-5),String(i+1),"gore-fine gp-number"):"");
   });
  }).join(""):"";
  const strip=svg("Silueta orientativa de un gajo plano",path(out.map(map),"gp-metal"+hot("bead"),true)
   +(bead?path(border(0).map(map),"gp-net"+hot("bead"),true):"")
   +m.points.slice().reverse().map(s=>{const u=(m.full-s)/len;const id=s<=m.split?"goreMajor":"goreMinor";return path([station(u,1,0),station(u,-1,0)].map(map),"gp-grid"+hot(m.split!==null?id:"n"));}).join("")+holeMarks
   +path(points(88,center).map(map),"gp-axis"));
  const ring=m.ring,ringScale=60/Math.max(ring.a,ring.vertex);
  const vertex=(i,n,rad)=>[140+rad*Math.cos(TAU*i/n-Math.PI/k),74+rad*Math.sin(TAU*i/n-Math.PI/k)];
  const joint=(u,i)=>{
   const a=TAU*i/k-Math.PI/k-shift*bend(1-u);
   const sector=a-TAU/k*Math.round(a*k/TAU), edge=ring.apothem/Math.cos(sector);
   const radius=ringScale*(tip/2+(edge-tip/2)*u);
   return [140+radius*Math.cos(a),74+radius*Math.sin(a)];
  };
  const nJoints=deg?48:1;
  const baseJoints=Array.from({length:k},(_,i)=>points(nJoints,u=>joint(u,i)));
  const wedge=[...baseJoints[0],...baseJoints[1].slice().reverse()];
  const holeLine=tip?circle(140,74,ringScale*tip/2,"gp-hole"):"";
  const basePlan=svg("Reparto en "+k+" gajos: círculo de base y bordes",path(points(k,(_,i)=>vertex(i,k,ring.vertex*ringScale)),"gp-metal",true)+
   path(wedge,"gp-base-gore",true)+
   circle(140,74,ring.a*ringScale,"gp-net")+
   baseJoints.map((line,i)=>path(line,"gp-base-joint"+(i<2?" hot":""))).join("")+
   holeLine+path(points(1,(_,i)=>vertex(i,k,ring.vertex*ringScale)),"gp-rim hot"));
  // En el detalle solo se amplía de más la separación transversal entre círculo y borde.
  const half=ring.side/2, sliceScale=43/half, cx=104, cy=67;
  const circleX=t=>Math.sqrt(Math.max(0,ring.a**2-(t*half)**2));
  const exaggeration=Math.min(8,Math.max(1,ring.a/half));
  const detailX=t=>cx+(circleX(t)-ring.apothem)*sliceScale*exaggeration;
  const curve=path(points(80,u=>{const t=2*u-1;return [detailX(t),cy+43*t]}),"gp-real");
  const ringWidth=(y)=>line(cx-3,y,175,y,"gp-witness");
  const detail=svg("Detalle de la unión entre el círculo y el borde recto del gajo",
   write(136,13,"Círculo real (discontinuo) y borde del gajo","gp-small")
   +curve+line(cx,cy-43,cx,cy+43,"gp-rim hot")
   +circle(cx,cy-43,2.75,"gp-tip hot")+circle(cx,cy+43,2.75,"gp-tip hot")
   +line(Math.min(cx,detailX(0)),cy,Math.max(cx,detailX(0)),cy,"gp-witness")
   +ringWidth(cy-43)+ringWidth(cy+43)+line(172,cy-43,172,cy+43,"gp-rim hot")
   +write(218,cy+4,fmt.format(ring.side)+" mm","gp-small hot")
   +write(142,136,"Separación ampliada para verla mejor","gp-small"));
  return {above,lateral,strip,basePlan,detail,holeSteps,radii:m.radii,sweeps:m.sweeps,full:m.full,ring};
 }
 const api={draw};
 if(typeof module!=="undefined")module.exports=api;else root.GorePreview=api;
})(globalThis);
