"use strict";
(function(root){
const issue=(message,...fields)=>Object.assign(new Error(message),{fields});
function elbow({inches,p,angle,parts,divs,bead}){
  if(![inches,p,bead].every(Number.isFinite)||inches<=0||p<=0||bead<0)throw issue("Revisa pulgadas, desarrollo y bordón.","inches","p","bead");
 if(!Number.isFinite(angle)||angle<=0||angle>=180)throw issue("El ángulo debe estar entre 0° y 180°, sin incluir los extremos.","angle");
 if(!Number.isInteger(parts)||parts<1||parts>100)throw issue("Usa de 1 a 100 virolas.","parts");
 if(!Number.isInteger(divs)||divs<4||divs>120)throw issue("Usa de 4 a 120 divisiones.","divs");
  const dia=p/Math.PI,r=dia/2,R=inches*38,t=Math.tan(angle*Math.PI/(360*parts)),spacing=p/divs;
  const points=Array.from({length:divs+1},(_,i)=>{const net=(R+r*(i===0||i===divs?0:Math.sin(2*Math.PI*i/divs)))*t;return {i,x:i===divs?p:spacing*i,net,cut:net+bead}});
  const throat=(R-r)*t,minMark=points.reduce((a,b)=>a.net<=b.net?a:b);
  if(![dia,R,spacing,throat,...points.map(q=>q.cut)].every(Number.isFinite))throw Error("Las medidas son demasiado grandes para el cálculo.");
  return {p,dia,R,spacing,bead,points,throat,throatX:p*.75,minMark};
}
const dist=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
function positive(values){if(values.some(x=>!Number.isFinite(x)||x<=0||x>1000000))throw Error("Introduce medidas mayores que cero y menores o iguales a 1.000.000 mm.");}
function cylinder({d,h}){positive([d,h]);return {p:Math.PI*d,h,d};}
function reducer({big,small,h,n=12}){
 positive([big,small,h]);if(small>=big)throw issue("La boca menor debe ser más pequeña que la mayor.","small","big");
 if(!Number.isInteger(n)||n<4||n>48)throw issue("Usa de 4 a 48 divisiones.","n");
 const R=big/2,r=small/2,g=Math.hypot(h,R-r), factor=g/(R-r), radians=2*Math.PI/factor;
 if(!Number.isFinite(factor)||radians<=0)throw Error("Comprueba los diámetros y la altura.");
 const outer=R*factor,inner=r*factor,ar=radians/n,arcBig=Math.PI*big,arcSmall=Math.PI*small;
 const sinc=x=>x===0?1:Math.sin(x)/x;
 const chordBig=arcBig/n*sinc(ar/2),chordSmall=arcSmall/n*sinc(ar/2);
 const diagonal=Math.hypot(g,Math.sqrt(chordBig*chordSmall));
 // Referencia local: primer punto exterior en (0,0), interior en (0,-g).
 // Usamos senos de semiángulo para evitar restas entre radios enormes.
 const local=(u,arc,base)=>{let x=radians*u;return [arc*u*sinc(x),base-arc*u*Math.sin(x/2)*sinc(x/2)];};
 const sample=u=>[local(u,arcBig,0),local(u,arcSmall,-g)];
 const stations=Array.from({length:n+1},(_,i)=>({i,outer:sample(i/n)[0],inner:sample(i/n)[1]}));
 return {big,small,h,n,g,outer,inner,angle:360/factor,arcBig,arcSmall,stations,chordBig,chordSmall,diagonal,sample};
}
function pointFrom(A,B,ra,rb,sign){
 const d=dist(A,B), u=(ra*ra-rb*rb+d*d)/(2*d), v2=ra*ra-u*u;
 if(!Number.isFinite(u)||v2< -1e-5*Math.max(1,ra*ra))throw Error("Las medidas no permiten cerrar la triangulación.");
 const v=Math.sqrt(Math.max(0,v2))*sign,dx=(B[0]-A[0])/d,dy=(B[1]-A[1])/d;
 return [A[0]+u*dx-v*dy,A[1]+u*dy+v*dx];
}
function panelRound(L,W,d,h,n){
 const r=d/2, Q=Array.from({length:n+1},(_,i)=>{const a=-3*Math.PI/4+i/n*Math.PI/2;return [r*Math.cos(a),r*Math.sin(a),h]});
 const A3=[-L/2,-W/2,0],B3=[L/2,-W/2,0],A=[0,0],B=[L,0],k=n/2,flat=[];
 const chord=dist(Q[0],Q[1]);
 const left=Q.map(q=>dist(A3,q)),right=Q.map(q=>dist(B3,q));
 flat[k]=pointFrom(A,B,left[k],right[k],1);
 for(let i=k-1;i>=0;i--)flat[i]=pointFrom(A,flat[i+1],left[i],chord,1);
 for(let i=k+1;i<=n;i++)flat[i]=pointFrom(B,flat[i-1],right[i],chord,-1);
 return {L,W,A,B,k,flat,left,right,chord};
}
function hopperRound({l,w,d,h,n}){
 positive([l,w,d,h]);if(!Number.isInteger(n)||n<2||n>24||n%2)throw issue("Usa entre 2 y 24 divisiones pares por cuarto.","n");
 if(d>Math.min(l,w))throw issue("El diámetro de la boca no puede superar el lado corto de la base.","d",l<=w?"l":"w");
 const panels=[panelRound(l,w,d,h,n)];if(l!==w)panels.push(panelRound(w,l,d,h,n));
 return {l,w,d,h,n,panels};
}
function hopperRect({l,w,a,b,h}){
 positive([l,w,a,b,h]);if(a>l||b>w)throw issue("En esta variante centrada, la boca superior no puede ser mayor que la inferior.",...(a>l?["a","l"]:[]),...(b>w?["b","w"]:[]));
 const make=(base,top,s)=>({base,top,s,edge:Math.hypot(s,(base-top)/2),points:[[0,0],[base,0],[(base+top)/2,s],[(base-top)/2,s]]});
 const panels=[make(l,a,Math.hypot(h,(w-b)/2))];
 if(l!==w||a!==b)panels.push(make(w,b,Math.hypot(h,(l-a)/2)));
 return {l,w,a,b,h,panels};
}
const api={elbow,cylinder,reducer,hopperRound,hopperRect,dist};
if(typeof module!=="undefined")module.exports=api;else root.Tracing=api;
})(globalThis);
