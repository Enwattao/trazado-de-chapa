"use strict";
(function(root){
const profileTools=root.GoreProfile??(typeof require==="function"?require("./gore-profile.js"):null);
const T=2*Math.PI,d=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i])), cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
const precision=new Intl.NumberFormat("es-ES",{minimumFractionDigits:2,maximumFractionDigits:2,useGrouping:false});
const issue=(message,...fields)=>Object.assign(new Error(message),{fields});
const validate=(arr)=>{if(arr.some(x=>!Number.isFinite(x)||Math.abs(x)>100000))throw Error("Introduce medidas válidas, de hasta 100.000 mm.");};
const pos=(...a)=>{validate(a);if(a.some(x=>x<=0))throw Error("Las medidas de la pieza deben ser mayores que cero.");};
const integer=(n,min,max,field="n")=>{if(!Number.isInteger(n)||n<min||n>max)throw issue("Usa un número entero entre "+min+" y "+max+".",field);};
const mm=x=>precision.format(x)+" mm";
const S=(title,text,kind,id)=>({title,text,kind,id});
const approx="Prototipo triangulado por cuerdas. Comprueba encaje, tolerancia y juntas con una prueba antes de cortar. Sin bordón ni solape.";
const calcNotice="Plantilla de prueba. Verifica las referencias y el encaje en taller. Sin bordón ni solape.";
const group=(key,label,sub,hint,fields,example,run)=>({key,name:label,sub,hint,fields,examples:[["Cargar medidas de prueba",example]],out:"Desarrollo y cotas",run});
const f=(id,label,unit="mm",int=0)=>[id,label,unit,int];
const div=(id="n",label="Divisiones")=>f(id,label,"ud.",1);
const theta=(i,n)=>T*(i%n)/n;
const circle=(dia,n,ox=0,oy=0,h=0,tilt=0)=>Array.from({length:n+1},(_,i)=>{const a=theta(i,n),x=dia/2*Math.cos(a);return [ox+x*Math.cos(tilt),oy+dia/2*Math.sin(a),h+x*Math.sin(tilt)]});
const rectAt=(w,b,a)=>{const x=Math.cos(a),y=Math.sin(a),k=1/Math.max(Math.abs(x)/(w/2),Math.abs(y)/(b/2));return [x*k,y*k,0]};
const quad=(w,b,n)=>{const a0=Math.atan2(b,w);const a=[a0,Math.PI-a0,Math.PI+a0,T-a0,T+a0];return Array.from({length:n+1},(_,i)=>{const k=Math.min(3,Math.floor(4*i/n));return a[k]+(a[k+1]-a[k])*(4*i/n-k)})};
function hit(A,B,ra,rb,ref){
 const D=d(A,B),x=(ra*ra-rb*rb+D*D)/(2*D), yy=ra*ra-x*x;
 if(D<1e-8||yy<=1e-12||Math.abs(cross(A,B,ref))<1e-10)throw Error("Hay un triángulo demasiado plano. Revisa las bocas, el ángulo y la altura.");
 const y=-Math.sign(cross(A,B,ref))*Math.sqrt(yy),ux=(B[0]-A[0])/D,uy=(B[1]-A[1])/D;
 return [A[0]+x*ux-y*uy,A[1]+x*uy+y*ux];
}
function orient(a,b,c){return Math.sign(cross(a,b,c));}
function separate(poly){
 for(let i=0;i<poly.length-1;i++)for(let j=i+2;j<poly.length-1;j++){
  const [a,b,c,e]=[poly[i],poly[i+1],poly[j],poly[j+1]];
  if(orient(a,b,c)*orient(a,b,e)<0&&orient(c,e,a)*orient(c,e,b)<0)return false;
 }return true;
}
function strip(A,B,title,inspection=false){
 const n=A.length-1, L=[[0,0]], U=[[0,d(A[0],B[0])]], segments=[], dots=[], triangles=[];
 const rows=[["0",mm(U[0][1]),"·","·","·"]], labels=[[L[0],"A0"],[U[0],"B0"]];
 const steps=[S("Marca la primera generatriz","Marca A0 y B0 separados "+mm(U[0][1])+". Traza el primer triángulo hacia la derecha.","pair",0)];
 const selected=[[[L[0],U[0]]]];
 for(let i=1;i<=n;i++){
  const k=i-1, a=d(A[k],A[i]), b=d(B[k],B[i]), diagonal=d(B[k],A[i]), h=d(A[i],B[i]);
  L.push(hit(L[k],U[k],a,diagonal,i===1?[-1,0]:U[k-1]));
  U.push(hit(U[k],L[i],b,h,L[k]));
  triangles.push([L[k],U[k],L[i]],[U[k],L[i],U[i]]);
  segments.push({a:L[i],b:U[i],i},{a:U[k],b:L[i],i});
  selected.push([[L[k],L[i]],[U[k],U[i]],[U[k],L[i]],[L[i],U[i]]]);
  rows.push([String(i),mm(h),mm(a),mm(b),mm(diagonal)]);
  if(i===n||i%Math.max(1,Math.ceil(n/10))===0)labels.push([L[i],"A"+i],[U[i],"B"+i]);
  steps.push(S("Traza A"+i+" y B"+i,"Para A"+i+": arco de "+mm(a)+" desde A"+k+" y de "+mm(diagonal)+" desde B"+k+". Para B"+i+": "+mm(b)+" desde B"+k+" y "+mm(h)+" desde A"+i+". Elige el cruce al lado libre de la última arista.","pair",i));
 }
 const outline=[...L,...U.slice().reverse(),L[0]];

 const clashes=new Set();
 if(inspection) for(let i=0;i<triangles.length;i++)for(let j=i+1;j<triangles.length;j++){
  const a=triangles[i],b=triangles[j];
  if(a.filter(v=>b.includes(v)).length>=2)continue;
  if(overlaps(a,b)){clashes.add(i);clashes.add(j);}
 }
 const crossing=!separate(outline)||clashes.size>0;
 if(crossing&&!inspection)throw issue("Este paño se cruza. Revisa el desplazamiento o, si puedes elegir los paños, prueba con cuatro.","x","y","p");
 for(let i=0;i<=n;i++){dots.push({p:L[i],i},{p:U[i],i});}
 steps.push(S("Cierra el contorno","Une A0…A"+n+" y B0…B"+n+" por orden. Cierra por ambas generatrices de extremo. Las diagonales son de trazado y no se cortan.","full"));
 return {title,crossing,overlapPolys:[...clashes].map(i=>triangles[i]),seamLines:inspection?[[L[0],U[0]],[L[n],U[n]]]:[], metrics:[["Divisiones del desarrollo",String(n)],["Primera generatriz",mm(U[0][1])],["Última generatriz",mm(d(L[n],U[n]))]],
 cols:["Marca","Aᵢ–Bᵢ","A anterior → Aᵢ","B anterior → Bᵢ","Diagonal B anterior → Aᵢ"],rows,steps,outline,segments,dots,labels,selected,warning:approx};
}
function overlaps(a,b){
 const span=Math.max(...a.map((v,i)=>d(v,a[(i+1)%3])),...b.map((v,i)=>d(v,b[(i+1)%3])));
 const eps=Math.max(1e-8,span*1e-9);
 return [a,b].every(t=>t.every((v,i)=>{
  const w=t[(i+1)%3],dx=w[0]-v[0],dy=w[1]-v[1],len=Math.hypot(dx,dy);
  const dot=q=>((q[1]-v[1])*dx-(q[0]-v[0])*dy)/len;
  const u=a.map(dot),z=b.map(dot);
  return Math.min(Math.max(...u),Math.max(...z))-Math.max(Math.min(...u),Math.min(...z))>eps;
 }));
}
function whole(A,B,title,extra){
 const n=A.length-1;
 const spin=(seq,k)=>Array.from({length:n+1},(_,i)=>seq[(i+k)%n]);
 let example=null;
 for(const k of Array.from({length:n},(_,i)=>i)){
  let plot;try{plot=strip(spin(A,k),spin(B,k),title,true);}catch(e){if(k===n-1&&!example)throw e;continue;}
  plot.metrics.push(["Apertura de la junta","Marca "+k+" de "+n]);
  plot.warning=plot.crossing?
   "El desarrollo entero se solapa. Las zonas marcadas en rojo se pisan: es solo una vista, no una plantilla de corte. Compara con «En paños».":
   "Desarrollo en una pieza con una junta de cierre (bordes morados). "+extra+" Sin bordón ni solape. Comprueba el encaje en taller antes de cortar.";
  if(!plot.crossing)return plot;
  if(!example||plot.overlapPolys.length<example.overlapPolys.length)example=plot;
 }
 return example;
}
function loft(A,B,panels,extra=""){
 if(![1,2,4].includes(panels)||(A.length-1)%panels)throw issue("El número de paños debe ser 1, 2 o 4 y dividir el número de tramos.","p","n");
 const n=(A.length-1)/panels;
 return Array.from({length:panels},(_,i)=>{const p=strip(A.slice(i*n,(i+1)*n+1),B.slice(i*n,(i+1)*n+1),"Paño "+(i+1));p.warning+=" "+extra;return p;});
}
function reducerX({big,small,h,x,n,p}){
 pos(big,small,h);validate([x]);integer(n,8,48);
 if(small>=big)throw issue("El diámetro menor debe ser inferior al mayor.","small","big");
 return loft(circle(big,n),circle(small,n,x,0,h),p,"Un canto queda a ras si el desplazamiento es la mitad de la diferencia de diámetros.");
}
function squareRound({a,b,dia,h,x,y,tilt,n}){
 pos(a,b,dia,h);validate([x,y,tilt]);integer(n,2,12);
 if(Math.abs(tilt)>60||h<=dia/2*Math.abs(Math.sin(tilt*T/360)))throw Error("La boca inclinada debe quedar entera por encima de la base (giro máximo ±60°).");
 const angles=quad(a,b,n*4),k=tilt*T/360;
 const A=angles.map(t=>rectAt(a,b,t)),B=angles.map(t=>[x+dia/2*Math.cos(t)*Math.cos(k),y+dia/2*Math.sin(t),h+dia/2*Math.cos(t)*Math.sin(k)]);
 return loft(A,B,4,"Giro de la boca alrededor del eje Y. A corresponde al rectángulo y B al redondo. Se corta un paño por cada lado.");
}
function fillet({a,b,c,e,r,s,h,n}){
 pos(a,b,c,e,r,s,h);integer(n,1,8);
 if(2*r>=Math.min(a,b)||2*s>=Math.min(c,e))throw issue("El radio de cada esquina debe ser menor que la mitad de su lado más corto.",...(2*r>=Math.min(a,b)?["r"]:[]),...(2*s>=Math.min(c,e)?["s"]:[]));
 function loop(w,l,k){const v=[];for(let j=0;j<4;j++)for(let i=0;i<=n;i++){
  const mid=(j+.5)*T/4,t=(j+i/n)*T/4;
  v.push([(w/2-k)*Math.sign(Math.cos(mid))+k*Math.cos(t),(l/2-k)*Math.sign(Math.sin(mid))+k*Math.sin(t),0]);
 }return [...v,v[0]]}
 const A=loop(a,b,r).map(q=>[q[0],q[1],0]),B=loop(c,e,s).map(q=>[q[0],q[1],h]);
 return loft(A,B,4,"Bocas centradas, paralelas y sin giro. Una esquina redondeada y un tramo recto por paño.");
}
function samplePlot(title,points,origin,opts={}){
 const close=!!opts.close, n=points.length-1, ref=opts.reference??[];
 const rows=points.map(([x,y],i)=>[String(i),mm(x-origin[0]),mm(y-origin[1])]);
 const selected=points.map(([x,y])=>[[[x,origin[1]],[x,y]]]);
 const steps=[S("Marca las referencias",opts.seed??"Marca el origen y tira dos ejes a escuadra. Consulta los signos antes de llevar las cotas a chapa.","base"),
 ...points.map(([x,y],i)=>S("Marca el punto "+i,"Desde el origen: X "+mm(x-origin[0])+" e Y "+mm(y-origin[1])+". Mide X por la base y Y a escuadra.","point",i)),
 S("Une y verifica",opts.finish??(close?"Une los puntos en orden y cierra por donde empezaste.":"Une las marcas por orden y cierra con la base y los dos extremos."),"full")];
 return {title,metrics:opts.metrics??[["Marcas",String(points.length)]],cols:["Punto","X desde el cero","Y desde el cero"],rows,steps,outline:opts.outline??points,segments:ref,dots:points.map((p,i)=>({p,i})),labels:points.filter((_,i)=>i===n||i%Math.max(1,Math.ceil(n/14))===0).map(p=>[p,String(points.indexOf(p))]),selected,origin,warning:opts.warning??calcNotice};
}
// Same order as the elbow workshop guide: reference, ticks, parallel lines, then measurements.
function parallelGuide(plot,points,{length,bead=0,hole=false}={}){
 const axis=points.map(([x])=>[x,0]);
 const positive=Math.max(0,...points.map(q=>q[1])),negative=Math.min(0,...points.map(q=>q[1]));
 const reach=Math.max(positive-negative,Math.abs(points.at(-1)[0]-points[0][0])*.13,1);
 const left=Math.min(0,...axis.map(p=>p[0])),right=Math.max(0,...axis.map(p=>p[0]));
 plot.parallelGuide={base:[[left,0],[right,0]],axis,low:hole?Math.min(negative,-reach*.25):0,high:Math.max(positive,reach*.25)};
 const base=hole?"Tira la línea base siguiendo el eje del tubo principal. Marca el cero del hueco.":"Tira una línea base de "+mm(length)+" en la boca recta. El extremo izquierdo es el cero.";
 const divisions=hole?"En la base, marca las X de la tabla a cada lado del cero. Si dos puntos tienen la misma X, usa una sola marca para los dos.":"Haz "+(points.length-1)+" intervalos de "+mm(length/(points.length-1))+". Usa la columna «Desde el cero» para no acumular redondeos.";
 plot.steps=[
  S("Tira la línea base",base,"parallelBase"),
  S(hole?"Marca las X en la base":"Divide la base",divisions,"parallelDivs"),
  S("Levanta las paralelas","Con la escuadra, traza una perpendicular en cada marca"+(hole?", hacia ambos lados de la línea base.":", siempre desde la misma línea base. Todavía no marques las alturas."),"parallelLines"),
  ...points.map(([x,y],i)=>S("Marca "+i+" · "+(hole?"mide la Y":"mide la altura"),hole?
   "Busca la perpendicular que sale en X "+mm(x)+". Sobre ella marca Y "+mm(y)+". Respeta el signo de la tabla.":
   "En "+mm(x)+" desde el cero, mide "+mm(y)+" por la perpendicular."+(bead?" Ya incluye el bordón de "+mm(bead)+".":""),"point",i)),
  plot.steps.at(-1)
 ];
 if(!hole)plot.cols=["Marca","Desde el cero","Altura de corte"];
 return plot;
}
function branch({main,leg,h,n,seam,bead=0},angle,crossPiece=false){
 pos(main,leg,h);integer(n,8,72);
 if(!Number.isFinite(bead)||bead<0)throw issue("El disco / bordón no puede ser negativo.","bead");
 if(!Number.isFinite(angle)||angle<=0||angle>90)throw Error("El ángulo entre ejes debe ser mayor que 0° y como máximo 90°.");
 if(leg>main)throw issue("El ramal no puede ser más ancho que el tubo principal.","leg","main");
 const R=main/2,r=leg/2,t=angle*T/360,s=Math.sin(t),c=Math.cos(t);
 // The short generator maximizes u. The long one minimizes u, possibly
 // away from 0°: solve the derivative in q = cos(a) and clamp to [-1,1].
 const q=Math.min(1,Math.max(0,c*Math.sqrt(Math.max(0,R*R-r*r))/(s*r)));
 const phase=seam==="short"?-Math.PI:seam==="long"?-Math.acos(q):0;
 const samples=Array.from({length:n+1},(_,i)=>{
 const a=phase+theta(i,n), y=r*Math.sin(a), z=Math.sqrt(Math.max(0,R*R-y*y));
 const u=(z-c*r*Math.cos(a))/s;
 return {head:h-u,x:c*u-s*r*Math.cos(a),arc:R*Math.atan2(y,z)};
 });
 // z + c*r*sqrt(1-y²/r²) reaches its maximum at y=0.
 if(h<=(R+c*r)/s)throw issue("La altura desde el cruce de ejes debe superar "+mm((R+c*r)/s)+" para que no se corte la boca del ramal.","h");
 const net=samples.map((v,i)=>[i*Math.PI*leg/n,v.head]);
 const pts=net.map(([x,y])=>[x,y+bead]), last=pts.at(-1), origin=[0,0];
 const title=seam==="short"?"Costura a lo corto":"Costura a lo largo";
 const ramal=samplePlot(seam?title:crossPiece?"Ramal × 2":"Perfil del ramal",pts,origin,{outline:[[0,0],...pts,[last[0],0],[0,0]],reference:[{a:[0,0],b:[last[0],0],i:0}],seed:"Tira una base de "+mm(last[0])+" desde la boca recta y divídela en "+n+" intervalos iguales.",metrics:[["Desarrollo del ramal",mm(last[0])],["Separación",mm(last[0]/n)],["Ángulo entre ejes",angle+"°"]]});
 if(!crossPiece)parallelGuide(ramal,pts,{length:last[0],bead});
 if(seam){
  ramal.cols=["Marca","Desde el cero","Altura neta","Altura de corte"];
  ramal.rows=pts.map(([x,y],i)=>[String(i),mm(x),mm(net[i][1]),mm(y)]);
  ramal.warning="Plantilla de prueba. Verifica el encaje en taller antes de cortar."+(bead?" Disco / bordón de "+mm(bead)+" añadido solo al perfil del injerto, medido por las paralelas.":" Sin margen de bordón añadido.");
  ramal.seamAngle=phase;
  ramal.seamLines=[[origin,pts[0]],[[last[0],0],last]];
  ramal.steps[0].text+=" El cero coincide con la costura, en el punto más "+(seam==="short"?"corto":"largo")+".";
  ramal.warning+=" Los dos extremos del dibujo forman la costura. La línea morada no añade solape.";
  return [ramal];
 }
 const hole=offset=>samplePlot(offset?"Hueco opuesto":"Hueco del tubo principal",samples.map(v=>[v.x,offset-v.arc]),origin,{close:true,reference:[{a:[-r,offset],b:[r,offset],i:0},{a:[0,offset-r],b:[0,offset+r],i:0}],seed:"X va por el eje longitudinal. Y se mide siguiendo la vuelta de la chapa, desde la generatriz del primer ramal."+ (offset?" Este hueco va a media vuelta del primero.":" Usa signos a cada lado del cero."),metrics:[["Ø principal",mm(main)],["Desarrollo completo",mm(Math.PI*main)]],warning:calcNotice+" El origen no fija la junta del tubo: colócala fuera del hueco."});
 const firstHole=hole(0);
 if(!crossPiece)parallelGuide(firstHole,firstHole.dots.map(q=>q.p),{hole:true});
 return crossPiece?[ramal,firstHole,hole(Math.PI*R)]:[ramal,firstHole];
}
function hat({dia,h,n}){
 pos(dia,h);integer(n,6,48);
 const r=dia/2,g=Math.hypot(h,r),alpha=T*r/g,O=[0,0];
 const point=u=>[g*Math.cos(alpha*(u-.5)),g*Math.sin(alpha*(u-.5))];
 const rim=Array.from({length:n+1},(_,i)=>point(i/n));
 const plot=samplePlot("Sector del cono",rim,O,{outline:[O,...Array.from({length:181},(_,i)=>point(i/180)),O],reference:[{a:O,b:rim[0],i:0},{a:O,b:rim[n],i:0}],seed:"Marca el centro O, toma un radio de "+mm(g)+" y abre un ángulo de "+(alpha*360/T).toFixed(2).replace(".",",")+"°. Las coordenadas de la tabla son una comprobación, con el eje X bisecando el sector.",finish:"Traza el arco con el compás desde O y comprueba la longitud de arco: "+mm(Math.PI*dia)+". Cierra por los dos radios.",metrics:[["Radio de trazado",mm(g)],["Abertura",(alpha*360/T).toFixed(2).replace(".",",")+"°"],["Longitud de arco",mm(Math.PI*dia)]]});
 plot.selected=rim.map(p=>[[O,p]]);return [plot];
}
function gore(v){
 const {dia,h,k,tip=0,bead=0,base,profile="sphere",holes=0}=v;
 pos(dia,h);integer(k,4,36,"k");validate([tip,bead]);integer(holes,0,50,"goreHoles");
 if(bead<0)throw Error("El aumento del disco por lado no puede ser negativo.");
 const m=profileTools.meridian(v), removed=m.cut, length=m.len;
 const G=m.points.map(s=>{
  const net=profileTools.halfWidth(m.at(s)[0],k,base,profile);
  return {x:s-removed,net,cut:net+bead};
 });
 const side=(sgn,key)=>G.map(p=>[p.x,sgn*p[key]]);
 const A=side(-1,"cut"), B=side(1,"cut"), netA=side(-1,"net"), netB=side(1,"net");
 const edge=tip?"borde del hueco":"punta";
 const p=samplePlot("Gajo del zepelín · repetir "+k+" veces",B,[0,0],{
  outline:[...B,...A.slice().reverse(),B[0]], reference:[{a:[0,0],b:[length,0],i:0}],
  seed:"Traza un eje de "+mm(length)+" desde el "+edge+" hasta la base."+(tip?" El Ø del hueco indicado es el del zepelín montado, no el ancho de un gajo.":""),
  finish:"Une los dos perfiles de corte y cierra los extremos. Al montar, el contorno neto de la punta debe sumar "+mm(Math.PI*tip)+" alrededor del hueco."+(bead?" El aumento lateral no se incluye en esa medida.":""),
  metrics:[["Ø hueco terminado",mm(tip)],["Largo del gajo",mm(length)],["Quitado desde la punta teórica",mm(removed)],["Aumento por lado",mm(bead)],...(m.radii.length?[["Radio del arco chico",mm(m.radii[0])],["Radio del arco grande",mm(m.radii[1])],["Perímetro de los gajos (neto)",mm(m.ring.perimeter)]]:[])],
  warning:"Cotas de prueba para un fondo "+({sphere:"esférico",two:"de dos arcos",ellipse:"elíptico"}[profile])+". Requiere conformado. El bordón solo se añade a los dos lados largos. Comprueba el perfil y el encaje en taller antes de cortar."
 });
 p.cols=["Marca","Desde "+edge,"Media anchura neta","Media anchura con bordón","Ancho de corte total"];
 p.rows=G.map((v,i)=>[String(i),mm(v.x),mm(v.net),mm(v.cut),mm(2*v.cut)]);
 p.steps=[p.steps[0],...G.map((v,i)=>S("Marca "+i+" · ancho del gajo","Mide "+mm(v.x)+" desde el "+edge+". A escuadra, marca "+mm(v.cut)+" a cada lado del eje. Cota neta de cada lado: "+mm(v.net)+".","point",i)),p.steps.at(-1)];
 if(!tip)p.steps.at(-1).text="Une los dos perfiles de corte. El contorno neto cierra en la punta; comprueba el conformado antes de cortar la chapa.";
 p.dots.push(...A.map((v,i)=>({p:v,i})));
 p.selected=G.map(q=>[[[q.x,-q.cut],[q.x,q.cut]]]);
 p.netLines=bead?[netA,netB]:[];
 if(holes){
  const edgeSample=sign=>Array.from({length:117},(_,i)=>{
   const u=1-i/116;
   return [length*u,sign*profileTools.halfWidth(m.along(u)[0],k,base,profile)];
  });
  const a=profileTools.edgeHoles(edgeSample(-1),holes), b=profileTools.edgeHoles(edgeSample(1),holes);
  p.holes=[...a.marks.map(v=>({...v,side:-1})),...b.marks.map(v=>({...v,side:1}))];
  const count=holes===1?"1 marca orientativa por borde.":holes+" marcas orientativas por borde. Paso por el canto: "+mm(a.step)+".";
  p.steps.push(S("Marca los agujeros de los bordes",count+" Empieza por la base ancha (a la derecha) y sigue la línea neta, sin contar el bordón. Los puntos rojos no son el hueco de la tubería. Comprueba el reparto en taller antes de taladrar.","edgeHoles"));
 }
 return [p];
}
function coneElbow({big,small,R,angle,k,n,wholeMode=true}){
 pos(big,small,R,angle);integer(k,2,8);integer(n,12,32);
 if(R<=Math.max(big,small)/2||angle>135||n%4)throw Error("Usa radio mayor que la boca, ángulo de hasta 135° y divisiones múltiplo de 4.");
 function ring(i){const a=angle*T/360*i/k,r=(big+(small-big)*i/k)/2;
  return Array.from({length:n+1},(_,j)=>{const t=theta(j,n),s=R+r*Math.cos(t); return [s*Math.cos(a),s*Math.sin(a),r*Math.sin(t)]});}
 return Array.from({length:k},(_,i)=>{
  const A=ring(i),B=ring(i+1),title="Tramo "+(i+1),note="Modelo facetado; se mantienen las juntas entre tramos.";
  return wholeMode?[whole(A,B,title+" entero",note)]:loft(A,B,4,note).map((p,j)=>({...p,title:title+" · paño "+(j+1)}));
 }).flat();
}
function elbowRound({a,b,dia,L,M,n,wholeMode=true}){
 pos(a,b,dia,L,M);integer(n,2,10);
 if(L<=dia/2||M<=a/2)throw Error("Las bocas se tocan: X debe superar medio diámetro y Z medio lado A.");
 const angles=quad(a,b,n*4),A=angles.map(t=>rectAt(a,b,t));
 const B=angles.map(t=>[L, dia/2*Math.sin(t),M-dia/2*Math.cos(t)]);
 const note="Transición facetada a 90°; A es el cuadrado o rectángulo y B el redondo.";
 return wholeMode?[whole(A,B,"Transición entera",note)]:loft(A,B,4,note);
}
function box45({a,b,L,M}){
 pos(a,b,L,M);const o=a/2*Math.tan(Math.PI/8);
 if(Math.min(L,M)<=o)throw Error("La longitud de cada tramo debe superar "+mm(o)+".");
 return [L,M].map((len,i)=>{
  const X=[0,a,a+b,2*a+b,2*a+2*b], hi=len+o,lo=len-o;
  const P=X.map((x,j)=>[x,(j===0||j>=3)?hi:lo]);
  const plot=samplePlot("Tramo "+(i+1),P,[0,0],{outline:[[0,0],...P,[X[4],0],[0,0]],reference:[{a:[0,0],b:[X[4],0],i:0},...P.slice(1,-1).map((b,j)=>({a:[b[0],0],b,i:j+1}))],seed:"Tira una base de "+mm(X[4])+". Sobre ella marca las cuatro caras. Las tres líneas de dentro son de pliegue.",finish:"Une las alturas consecutivas. Al montar, enfrenta ambos cortes con los lados largos hacia el exterior del giro. Comprueba el inglete en una prueba. Las cotas son geométricas, sin compensación de plegado.",warning:"Versión de prueba: conducto rectangular abierto, inglete a 45°. No incluye tapas ni compensación por radio o grosor de chapa.",metrics:[["Longitud interior",mm(lo)],["Longitud exterior",mm(hi)],["Ancho desarrollado",mm(X[4])]]});
  return plot;
 });
}
function pants({main,leg,h,gap,rise,angle,n}){
 pos(main,leg,h,gap,rise,angle);integer(n,2,10);
 const R=main/2,r=leg/2,t=angle*T/720;
 if(angle>100||gap/2<=r*Math.cos(t)||h-r*Math.sin(t)<=rise)throw Error("Las salidas deben quedar separadas y por encima de la entrepierna. Ángulo máximo: 100°.");
 // Cada lado tiene media entrada redonda y una costura central compartida.
 // Es una variante de paños facetados, no un desarrollo de dos conos que se intersectan.
 const A=[],B=[];
 for(let i=0;i<=4*n;i++){
  const u=i/(4*n),a=-Math.PI/2+u*T;
  if(u<=.5)A.push([R*Math.cos(a),R*Math.sin(a),0]);
  else{const q=(u-.5)*2;A.push([0,R*(1-2*q),rise*4*q*(1-q)]);}
  B.push([gap/2+r*Math.cos(a)*Math.cos(t),r*Math.sin(a),h-r*Math.cos(a)*Math.sin(t)]);
 }
 return loft(A,B,4,"Modelo facetado: haz estos cuatro paños y sus cuatro reflejos. Entrada en dos semicírculos y costura central elevada. No equivale al cruce de dos conos.").map((p,i)=>({...p,title:"Paño "+(i+1)+" + reflejo"}));
}
function miterElbow({p,L,M,angle,n,bead}){
 pos(p,L,M);validate([angle,bead]);integer(n,4,72);
 if(angle<=0||angle>=180)throw issue("El giro debe estar entre 0° y 180°, sin incluir los extremos.","angle");
 if(bead<0)throw Error("El bordón no puede ser negativo.");
 const r=p/T,swing=r*Math.tan(angle*T/720);
 if(Math.min(L,M)<=swing)throw issue("No queda chapa neta en la garganta. Cada tramo necesita más de "+mm(swing)+" de largo al eje.",...(L<=swing?["L"]:[]),...(M<=swing?["M"]:[]));
 const plot=(h,title)=>{
  // El inglete biseca el cambio de dirección. La junta longitudinal parte del costado.
  const length=u=>h+swing*Math.sin(T*u);
  const x=i=>i===n?p:p*i/n;
  const pts=Array.from({length:n+1},(_,i)=>[x(i),(i===0||i===n?h:length(i/n))+bead]);
  const sampled=Array.from({length:193},(_,i)=>[p*i/192,(i===0||i===192?h:length(i/192))+bead]);
  const base={a:[0,0],b:[p,0],i:0};
  const q=samplePlot(title,pts,[0,0],{outline:[[0,0],...sampled,[p,0],[0,0]],reference:[base,...pts.map((b,i)=>({a:[b[0],0],b,i}))],
   seed:"Tira una base de "+mm(p)+" por la boca recta y divídela en "+n+" separaciones iguales. Mide las paralelas desde el cero.",
   finish:"Une las marcas con una curva suave. Comprueba el encaje de los dos cortes. Los extremos de cada plantilla forman la junta longitudinal, sin solape añadido.",
   metrics:[["Ø chapa",mm(2*r)],["Entre marcas",mm(p/n)],["Garganta neta",mm(h-swing)],["Punto largo neto",mm(h+swing)]],
   warning:(h-swing<2?"Quedan menos de 2 mm de garganta neta. Comprueba en taller antes de cortar. ":"")+(bead?"Bordón de "+mm(bead)+" añadido al borde del inglete de este tramo, medido por las paralelas. ":"")+"Dos bocas del mismo diámetro; sin solape longitudinal."});
  parallelGuide(q,pts,{length:p,bead});
  q.cols=["Marca","Desde el cero","Altura neta","Altura de corte"];
  q.rows=pts.map(([x,y],i)=>[String(i),mm(x),mm(i===0||i===n?h:length(i/n)),mm(y)]);
  return q;
 };
 return L===M?[plot(L,"Tramos iguales · cortar dos")]:[plot(L,"Tramo 1"),plot(M,"Tramo 2")];
}
// Offset the three mouth chains only; the seam lines keep their supporting lines.
function teeCutWithBead(net,mouths,bead){
 const pts=net.slice(0,-1),n=pts.length;
 const next=i=>(i+1)%n;
 const mouthEdges=new Map();
 for(const path of mouths)for(let i=0;i<path.length-1;i++)mouthEdges.set(path[i],path[i+1]);
 const area=pts.reduce((a,p,i)=>a+p[0]*pts[next(i)][1]-p[1]*pts[next(i)][0],0);
 const side=Math.sign(area);
 const fail=()=>{throw issue("El margen del bordón se cruza o no cabe con estas medidas. Reduce el bordón.","bead");};
 if(!side)fail();
 const edges=pts.map((p,i)=>{
  const q=pts[next(i)], len=d(p,q);
  if(len<=1e-8)fail();
  const ux=(q[0]-p[0])/len,uy=(q[1]-p[1])/len;
  return {u:[ux,uy],v:[side*uy,-side*ux],extra:mouthEdges.get(p)===q?bead:0};
 });
 const cut=pts.map((p,i)=>{
  const A=edges[(i-1+n)%n],B=edges[i], det=A.u[0]*B.u[1]-A.u[1]*B.u[0];
  const ax=A.extra*A.v[0],ay=A.extra*A.v[1],bx=B.extra*B.v[0],by=B.extra*B.v[1];
  if(Math.abs(det)<1e-9){
   if(Math.hypot(ax-bx,ay-by)>1e-7||A.u[0]*B.u[0]+A.u[1]*B.u[1]<0)fail();
   return [p[0]+bx,p[1]+by];
  }
  const along=((bx-ax)*B.u[1]-(by-ay)*B.u[0])/det;
  const point=[p[0]+ax+along*A.u[0],p[1]+ay+along*A.u[1]];
  if(!point.every(Number.isFinite))fail();
  return point;
 });
 if(cut.some((p,i)=>{const q=cut[next(i)],u=edges[i].u;return (q[0]-p[0])*u[0]+(q[1]-p[1])*u[1]<=1e-7;}))fail();
 const closed=[...cut,cut[0]];
 if(!separate(closed))fail();
 return closed;
}
// Three straight outlets. The two sides of the finished piece are reflected.
// True lengths come from three pairs of quarter-rings in 3D.
function europeanTee({teeLeft,teeRight,teeBase,L,h,n,bead=0,teeUnits="diameter"}){
 const raw=[teeLeft,teeRight,teeBase], mult=teeUnits==="perimeter"?1/Math.PI:1;
 pos(...raw,L,h);integer(n,2,12);
 if(!Number.isFinite(bead)||bead<0||bead>100000)throw issue("El bordón debe estar entre 0 y 100.000 mm.","bead");
 const [l,r,b]=raw.map(v=>v*mult/2), half=L/2;
 if(h<=Math.max(l,r))throw issue("La boca inferior debe quedar por debajo de las dos bocas laterales.","h","teeLeft","teeRight");
 if(half<=b)throw issue("La boca inferior no cabe entre las bocas laterales. El largo total debe superar su diámetro.","L","teeBase");
 const left=t=>[-half,l*Math.cos(t),l*Math.sin(t)];
 const right=t=>[half,r*Math.cos(t),r*Math.sin(t)];
 const base=t=>[b*Math.sin(t),b*Math.cos(t),-h];
 const EL=left(0),ER=right(0),EB=base(0), width=d(EL,ER);
 const A=[0,0],B=[width,0],centerY=[width/2,1];
 const C=hit(A,B,d(EL,EB),d(ER,EB),centerY);
 if(C[0]<=0||C[0]>=width)throw issue("El centro de la boca inferior queda fuera de las referencias laterales. Revisa las bocas y el largo.","teeLeft","teeRight","teeBase","L");
 const rows=[],steps=[],segments=[],dots=[],labels=[],selected=[],triangles=[];
 function row(sector,name,value,lines,endpoints,title,copy){
  const i=rows.length;
  rows.push([sector,name,value]);selected.push(lines);
  for(const [a,b] of lines)segments.push({a,b,i});
  for(const p of endpoints)dots.push({p,i});
  steps.push(S(title,copy,"pair",i));
 }
 const sector=(name,first,second,P,Q,ref)=>{
  const X=[P],Y=[Q],t=i=>Math.PI/2*i/n, U=i=>first(t(i)),V=i=>second(t(i));
  const chordA=d(U(0),U(1)),chordB=d(V(0),V(1));
  row(name,"M1 · Ecuador a ecuador",mm(d(U(0),V(0))),[[P,Q]],[P,Q],name+" · arranque","Localiza los dos puntos de arranque del sector. Entre ellos hay "+mm(d(U(0),V(0)))+". Cuerda en la primera boca: "+mm(chordA)+". En la segunda: "+mm(chordB)+".");
  for(let i=1;i<=n;i++){
   const j=i-1, ga=d(V(j),U(i)),gb=d(U(i),V(i));
   X.push(hit(X[j],Y[j],chordA,ga,j?Y[j-1]:ref));
   Y.push(hit(Y[j],X[i],chordB,gb,X[j]));
   triangles.push([X[j],Y[j],X[i]],[Y[j],X[i],Y[i]]);
   const pointA="A"+i, pointB="B"+i, prevA="A"+j,prevB="B"+j;
   row(name,"M"+(i*2)+" · Diagonal",mm(ga),[[X[j],X[i]],[Y[j],X[i]]],[X[i]],name+" · "+pointA,"Desde "+prevA+", abre el compás a "+mm(chordA)+". Desde "+prevB+", abre a "+mm(ga)+". Marca el cruce al lado libre para sacar "+pointA+".");
   row(name,"M"+(i*2+1)+" · Generatriz",mm(gb),[[Y[j],Y[i]],[X[i],Y[i]]],[Y[i]],name+" · "+pointB,"Desde "+prevB+", abre a "+mm(chordB)+". Desde "+pointA+", abre a "+mm(gb)+". Marca el cruce para sacar "+pointB+".");
   if(n<=8||i===n||i%2===0)labels.push([X[i],pointA],[Y[i],pointB]);
  }
  row(name,"DIV · Cuerdas",mm(chordA)+" / "+mm(chordB),[[X[0],X[1]],[Y[0],Y[1]]],[],name+" · comprueba las cuerdas","Comprueba el paso entre marcas de cada boca: "+mm(chordA)+" y "+mm(chordB)+". Son cuerdas rectas, no trozos de arco.");
  return {X,Y};
 };
 labels.push([A,"Izq."],[B,"Der."],[C,"Base"]);
 row("Referencias","Ecuador y base",mm(width),[[A,B],[A,C],[B,C]],[A,B,C],"Marca las referencias","Tira la línea del ecuador de "+mm(width)+". Desde la izquierda abre el compás a "+mm(d(EL,EB))+" y desde la derecha a "+mm(d(ER,EB))+". El cruce por debajo de la línea es el inicio de la boca de base.");
 const top=sector("1 · Arriba",right,left,B,A,C);
 const lo=sector("2 · Izquierda",t=>left(-t),t=>base(-t),A,C,B);
 const ro=sector("3 · Derecha",t=>right(-t),base,B,C,A);
 const mouths=[[...top.Y.slice().reverse(),...lo.X.slice(1)],[...lo.Y.slice().reverse(),...ro.Y.slice(1)],[...ro.X.slice().reverse(),...top.X.slice(1)]];
 const netOutline=[...mouths.flat(),mouths[0][0]];
 const outline=bead?teeCutWithBead(netOutline,mouths,bead):netOutline;
 if(!separate(netOutline)||triangles.some((a,i)=>triangles.some((b,j)=>j>i&&a.filter(q=>b.includes(q)).length<2&&overlaps(a,b))))
  throw issue("Los sectores se pisan en el plano. Revisa los diámetros y la altura; no hay una plantilla válida con estas medidas.","teeLeft","teeRight","teeBase","h");
 const sizes=pts=>{
  const xs=pts.map(q=>q[0]),ys=pts.map(q=>q[1]),minX=Math.min(...xs),minY=Math.min(...ys);
  return {minX,minY,bounds:[Math.max(...xs)-minX,Math.max(...ys)-minY]};
 };
 const {minX,minY,bounds}=sizes(netOutline), cutBounds=bead?sizes(outline).bounds:bounds;
 if(bead)steps.push(S("Añade el bordón en las tres bocas","Da "+mm(bead)+" hacia fuera en los cantos de las tres bocas, a escuadra de cada tramo. La línea morada es la medida neta; la línea exterior es la de corte. Alarga las líneas de unión solo hasta encontrar los cantos de corte: no añadas anchura a la unión de las mitades.","mouthBead"));
 steps.push(S("Une el contorno y refleja la mitad","Une las marcas exteriores por orden y cierra las tres bocas. Traza la segunda mitad en espejo. Las diagonales y generatrices interiores son líneas auxiliares: no se cortan.","full"));
 return [{title:"Media Tee europea · repetir en espejo",metrics:[["Chapa mínima (neta)",mm(bounds[0])+" × "+mm(bounds[1])],["X1 / X2 desde el centro",mm(C[0]-minX)+" / "+mm(bounds[0]-C[0]+minX)],["Z · altura del ecuador",mm(-minY)],["½ largo por el eje",mm(half)],...(bead?[["Chapa de corte con bordón",mm(cutBounds[0])+" × "+mm(cutBounds[1])]]:[])],cols:["Sector","Marca","Cota neta"],rows,steps,outline,netOutline,netLines:bead?mouths:[],segments,dots,labels,selected,bounds,cutBounds,
 warning:"Plantilla de prueba para tres bocas sin giro. Comprueba el encaje en taller antes de cortar dos mitades en espejo. "+(bead?"Bordón solo en las tres bocas; unión sin margen añadido.":"Sin margen añadido.")}];
}
const defs=[
 group("euTee","Tee europea","Tres bocas rectas. Traza una mitad y refleja la otra.","Largo entre las bocas laterales. La altura de la salida inferior se mide desde el eje de los laterales hasta la boca de base. El bordón se añade a las tres bocas, nunca a la unión de las mitades. Sin giro ni solape.",[f("teeLeft","Boca izquierda"),f("teeRight","Boca derecha"),f("teeBase","Boca base"),f("L","Largo total"),f("h","Altura salida base"),div("n","Divisiones por cuarto"),f("bead","Bordón / disco")],[200,200,200,400,200,3,0],europeanTee),
 {...group("miterElbow","Escuadras","Codo a inglete de dos tramos redondos del mismo diámetro, como en la foto.","Mide cada largo desde la boca recta hasta donde se cruzan los ejes. El ángulo es el giro completo. Desarrollo sin solape.",[f("p","Desarrollo de chapa"),f("L","Largo al eje · tramo 1"),f("M","Largo al eje · tramo 2"),f("angle","Giro de la escuadra","°"),div("n","Paralelas"),f("bead","Bordón / disco")],[700,240,240,90,12,0],miterElbow),examples:[["Escuadra 90° · tramos iguales",[700,240,240,90,12,0]],["Giro 45° · largos distintos",[700,240,300,45,24,0]]]},

 group("branch","Injerto","Boca de lobo con costura al punto más corto o más largo del ramal.","Ángulo entre los dos ejes: Escribe un número entero de 1° a 90°; 90° es perpendicular. Mide la altura por el eje del ramal, desde el cruce hasta su boca recta.",[f("main","Ø principal"),f("leg","Ø ramal"),f("angle","Ángulo del injerto","°",1),f("h","Altura desde ejes"),div(),f("bead","Disco / bordón")],[400,200,90,480,24,0],v=>{integer(v.angle,1,90,"angle");return branch({...v,seam:v.seam??"short"},v.angle);}),
 group("teeStd","T de tres bocas","T estándar: tubo principal pasante y un ramal a 90°.","No es la tee europea. El largo del tramo pasante depende de la instalación.",[f("main","Ø principal"),f("leg","Ø ramal"),f("h","Altura desde ejes"),div()],[400,300,350,24],v=>branch(v,90)),
 group("reducerX","Reducción excéntrica","Dos bocas redondas paralelas con sus centros desplazados.","Desplazamiento en X con signo. Para un lado a ras: (Ø mayor − Ø menor) / 2.",[f("big","Ø mayor"),f("small","Ø menor"),f("h","Altura"),f("x","Desplazamiento X"),div(),div("p","Paños (1, 2 o 4)")],[500,300,350,100,24,2],reducerX),
 group("squareShift","Tolva a redondo excéntrica","Cuatro paños con la boca redonda trasladada.","X e Y llevan signo. La altura es perpendicular al rectángulo.",[f("a","Base A"),f("b","Base B"),f("dia","Ø redondo"),f("h","Altura"),f("x","Desplazamiento X"),f("y","Desplazamiento Y"),div("n","Tramos por paño")],[550,450,280,350,120,-50,6],v=>squareRound({...v,tilt:0})),
 group("squareTilt","Cuadrado a redondo inclinado","Boca circular inclinada alrededor del eje Y.","Altura al centro de la boca inclinada. Desplazamientos y ángulo con signo.",[f("a","Base A"),f("b","Base B"),f("dia","Ø redondo"),f("h","Altura al centro"),f("x","Desplazamiento X"),f("y","Desplazamiento Y"),f("tilt","Inclinación","°"),div("n","Tramos por paño")],[550,450,280,350,40,0,25,6],squareRound),
 group("roundRect","Cuadrado a cuadrado redondeado","Transición centrada con las cuatro esquinas redondeadas.","Solo bocas paralelas y sin giro. Cada boca tiene su radio de esquina.",[f("a","Base A"),f("b","Base B"),f("c","Boca A"),f("e","Boca B"),f("r","Radio base"),f("s","Radio boca"),f("h","Altura"),div("n","Tramos por esquina")],[550,450,320,220,70,42,350,5],fillet),
 {...group("gore","Zepelín · fondo bombeado por gajos","Gajos iguales de un fondo bombeado, con hueco centrado opcional para la tubería.","Altura en línea recta desde la base hasta la punta, como si no hubiera hueco. En el Ø del hueco pon 0 si va cerrado. El disco se añade a cada lado largo del gajo.",[f("dia","Ø base"),f("h","Altura hasta la punta sin recortar"),f("tip","Ø hueco de tubería"),f("bead","Disco / bordón"),div("k","Número de gajos"),div("n","Divisiones del eje")],[800,180,120,6,12,10],gore),examples:[["Con hueco Ø 120 y bordón de 6",[800,180,120,6,12,10]],["Punta cerrada, sin bordón",[800,180,0,0,12,10]]]}
];
const api={defs};if(typeof module!=="undefined")module.exports=api;else root.NewFigures=api;
})(globalThis);
