"use strict";
const $=id=>document.getElementById(id);
const fmt=new Intl.NumberFormat("es-ES",{minimumFractionDigits:2,maximumFractionDigits:2,useGrouping:false});
const mm=x=>fmt.format(x)+" mm", deg=x=>fmt.format(x)+"°";
const defs={
 elbow:{name:"Codo normal",sub:"Calcula el perfil de media virola y lleva las marcas a la chapa.",out:"Media virola",hint:"Desarrollo sin solape. Radio al eje = pulgadas × 38 mm. El bordón se añade una sola vez a la media virola.",fields:[["inches","Tubería nominal","″"],["p","Desarrollo de chapa","mm"],["angle","Ángulo del codo","°"],["parts","Partes / virolas","ud.",1],["divs","Divisiones","par.",1],["bead","Bordón / disco","mm"]],examples:[["12″ · 1540 mm",[12,1540,90,8,24,6]],["3″ · 700 mm",[3,700,90,3,12,10]]]},
 reducer:{name:"Reducción concéntrica",sub:"Dos bocas redondas paralelas con el mismo eje.",out:"Desarrollo de la reducción",hint:"Altura entre bocas medida por el eje. Sin solape añadido.",fields:[["big","Diámetro mayor","mm"],["small","Diámetro menor","mm"],["h","Altura entre bocas","mm"],["n","Divisiones","ud.",1]],examples:[["Ø 400 → Ø 200",[400,200,250,12]],["Centro lejano · Ø 600 → Ø 590",[600,590,500,12]]]},
 hopperRound:{name:"Tolva a redondo",sub:"Transición centrada de base cuadrada o rectangular a boca circular.",out:"Paño triangulado",hint:"Bocas centradas y paralelas. El círculo se aproxima por cuerdas rectas. Sin bordón ni solape.",fields:[["l","Lado largo de base","mm"],["w","Otro lado de base","mm"],["d","Diámetro de la boca","mm"],["h","Altura perpendicular","mm"],["n","Divisiones por cuarto","ud.",1]],examples:[["Cuadrada 500 → Ø 300",[500,500,300,350,6]],["Rectangular 600 × 400",[600,400,280,350,8]]]},
 hopperRect:{name:"Tolva a rectangular",sub:"Dos bocas rectangulares centradas, paralelas y sin giro.",out:"Paño trapezoidal",hint:"Las bocas se alinean por el centro. A y B deben corresponder al mismo lado en ambas bocas. Sin solape.",fields:[["l","Base · lado A","mm"],["w","Base · lado B","mm"],["a","Boca · lado A","mm"],["b","Boca · lado B","mm"],["h","Altura perpendicular","mm"]],examples:[["600 × 400 → 280 × 200",[600,400,280,200,350]]]}
};
for(const d of NewFigures.defs)defs[d.key]=d;
const cache={};let piece="elbow",project,mode=false,idx=0,zoom=100,panel=0,dirty=false,picked=null,reducerMethod="auto",raf=0;
let goreShape="spiral",goreAngle=0,goreFocus="",goreZoom=100;
function setGoreZoom(next){
 const v=$("goreActiveVisual"), ratio=next/goreZoom;
 const base=goreFocus==="goreBase"||goreFocus==="k";
 const centerX= v.scrollWidth>v.clientWidth ? (v.scrollLeft+v.clientWidth/2)/v.scrollWidth : base?.72:.5;
 const centerY= v.scrollHeight>v.clientHeight ? (v.scrollTop+v.clientHeight/2)/v.scrollHeight : .5;
 goreZoom=next;
 v.style.setProperty("--gore-scale",goreZoom/100);
 $("goreZoomReset").textContent=goreZoom+"%";
 $("goreZoomOut").disabled=goreZoom<=100;
 $("goreZoomIn").disabled=goreZoom>=300;
 $("goreActive").classList.toggle("gore-enlarged",goreZoom>=150);
 $("goreCloseUp").hidden=!(base&&goreZoom>=150&&$("goreCloseUpVisual").childElementCount);
 if(ratio!==1){v.scrollLeft=v.scrollWidth*centerX-v.clientWidth/2;v.scrollTop=v.scrollHeight*centerY-v.clientHeight/2;}
}
$("goreZoomIn").addEventListener("click",()=>setGoreZoom(Math.min(300,goreZoom+50)));
$("goreZoomOut").addEventListener("click",()=>setGoreZoom(Math.max(100,goreZoom-50)));
$("goreZoomReset").addEventListener("click",()=>setGoreZoom(100));
const goreModes=[["banana","Curva ancha"],["wheel","Curva hacia la punta"],["spiral","Giro progresivo"]];
$("goreFormats").replaceChildren(...goreModes.map(([key,title])=>btn(title,()=>{goreShape=key;renderGore()},key===goreShape)));
const pFmt=new Intl.NumberFormat("es-ES",{useGrouping:false,maximumFractionDigits:2});
const goreOpts=()=>{
 return {profile:$("goreProfile").value,base:$("goreBase").value,
  minor:parse($("goreMinor").value),major:parse($("goreMajor").value),rebate:Number($("goreRebate").value),holes:parse($("goreHoles").value)};
};
$("goreOptions").addEventListener("input",e=>{
 if(e.target.id==="gorePerim"){
  const p=parse(e.target.value);
  $("dia").value=Number.isFinite(p)?String(+(p/Math.PI).toFixed(6)):"";
 }
 calc();
});
$("goreOptions").addEventListener("focusin",e=>{goreFocus=e.target.id;renderGore();});
$("goreRebate").addEventListener("input",()=>{goreFocus="goreProfile";calc()});
$("goreArc").addEventListener("input",e=>{goreAngle=Number(e.target.value);goreFocus="goreArc";render()});
$("fields").addEventListener("focusin",e=>{if(piece==="gore"){goreFocus=e.target.id;renderGore();}else if(e.target.matches("input")){liveFocus=e.target.id;renderLive();}});

let liveFocus="",liveZoom=100,liveSignature="",branchSeam="short";
$("branchSeam").replaceChildren(...[["short","A lo corto"],["long","A lo largo"]].map(([key,title])=>btn(title,()=>{
 branchSeam=key;liveFocus="";panel=0;calc();
},key===branchSeam)));
function setLiveZoom(z){
 const el=$("liveVisual"),x=el.scrollWidth>el.clientWidth?(el.scrollLeft+el.clientWidth/2)/el.scrollWidth:.5,y=el.scrollHeight>el.clientHeight?(el.scrollTop+el.clientHeight/2)/el.scrollHeight:.5;
 liveZoom=z;el.style.setProperty("--live-scale",z/100);
 $("liveReset").textContent=z+"%";$("liveMinus").disabled=z<=100;$("livePlus").disabled=z>=300;
 el.scrollLeft=el.scrollWidth*x-el.clientWidth/2;el.scrollTop=el.scrollHeight*y-el.clientHeight/2;
}
$("liveMinus").addEventListener("click",()=>setLiveZoom(Math.max(100,liveZoom-50)));
$("livePlus").addEventListener("click",()=>setLiveZoom(Math.min(300,liveZoom+50)));
$("liveReset").addEventListener("click",()=>setLiveZoom(100));
function renderLive(){
 $("livePiece").hidden=piece==="gore";
 if(piece==="gore")return;
 const values=Object.fromEntries(defs[piece].fields.map(([id])=>[id,parse($(id).value)]));
 if(piece==="euTee"&&$("teeUnits").value==="perimeter")for(const id of ["teeLeft","teeRight","teeBase"])values[id]/=Math.PI;
 const signature=JSON.stringify([piece,values,liveFocus,!!project,piece==="branch"?branchSeam:null]);
 if(signature===liveSignature)return;
 liveSignature=signature;
 const preview=LivePreview.draw(piece,values,liveFocus,project), field=defs[piece].fields.find(([id])=>id===liveFocus);
 $("liveVisual").innerHTML=preview?.svg??"";
 $("liveVisual").hidden=!preview;
 $("liveCaption").textContent=preview?(field?field[1]+": "+pFmt.format(parse($(liveFocus).value))+" "+field[2].replace(/\.$/,"")+". ":"")+(preview.caption||"")+(field?"":" Toca una medida para destacarla."):(dirty?"Completa las medidas para ver el dibujo.":"Revisa las medidas para ver el dibujo.");
}

function renderGore(){
 const visible=piece==="gore";
 $("gorePreview").hidden=!visible; $("goreActive").hidden=!visible;
 if(!visible)return;
 $("goreDegrees").value=goreAngle+"°";
 $("goreArc").setAttribute("aria-valuetext",goreAngle+" grados");
 [...$("goreFormats").children].forEach((b,i)=>b.setAttribute("aria-pressed",String(goreModes[i][0]===goreShape)));
 const values={...Object.fromEntries(defs.gore.fields.map(([id])=>[id,parse($(id).value)])),...goreOpts()};
 const two=values.profile!=="sphere";
 $("goreRebateWrap").hidden=values.profile!=="ellipse";
 $("goreRebateOut").value=values.rebate+" %";
 $("n").closest("label").hidden=two;
 for(const field of $("goreOptions").querySelectorAll("[data-two]"))field.hidden=!two;
 $("goreTwoHint").hidden=!two;
 $("goreHolesHint").hidden=!(values.holes>0);
 if(document.activeElement!==$("gorePerim"))$("gorePerim").value=Number.isFinite(values.dia)?pFmt.format(Math.PI*values.dia):"";
 const drawings=GorePreview.draw(values,goreShape,goreAngle,goreFocus);
 $("goreViews").hidden=!drawings;
 for(const [id,key] of [["goreSide","lateral"],["goreAbove","above"],["goreFlat","strip"]])$(id).innerHTML=drawings?.[key]??"";
 const labels={dia:"Ø base: de borde a borde de la boca grande.",h:"Altura: en vertical hasta la punta que tendría sin recorte.",tip:"Ø hueco: de borde a borde del agujero una vez montado.",bead:"Disco / bordón: extra a cada lado largo del gajo.",k:"Número de gajos repartidos alrededor de la pieza.",n:"Divisiones: marcas de referencia a lo largo del gajo.",goreMinor:"Arco chico: las paralelas junto a la base.",goreMajor:"Arco grande: las paralelas hacia la punta.",goreHoles:"Agujeros: puntos orientativos en ambos cantos largos.",gorePerim:"Perímetro: la vuelta completa de la boca grande."};
 const baseFocus=goreFocus==="goreBase"||goreFocus==="k";
 const stripFocus=["goreHoles","bead","goreArc"].includes(goreFocus);
 const kind=baseFocus?"basePlan":stripFocus?"strip":goreFocus==="gorePerim"?"above":"lateral";
 $("goreActiveVisual").innerHTML=drawings?.[kind]??"";
 $("goreCloseUpVisual").innerHTML=baseFocus?(drawings?.detail??""):"";
 $("goreCloseUp").hidden=!(baseFocus&&drawings&&goreZoom>=150);
 const u=x=>pFmt.format(x)+" mm";
 if(baseFocus&&drawings){
  const gap=drawings.ring.a-drawings.ring.apothem;
  $("goreCloseUpCaption").textContent=values.base==="tangent"?
   "Tangente: el borde toca el círculo justo en el centro.":
   "Punto a punto: el centro del borde queda "+u(gap)+" por dentro del círculo real.";
 }
 let caption=labels[goreFocus]??"Toca un campo para ver qué mide.";
 if(drawings){
  if(baseFocus)caption=values.k+" gajos · Ancho de base de cada gajo: "+u(drawings.ring.side)+" · Perímetro de los gajos: "+u(drawings.ring.perimeter)+". La línea discontinua es el círculo real.";
  else if(goreFocus==="goreHoles"&&drawings.holeSteps.length){
   const [l,r]=drawings.holeSteps;
   caption=values.holes+" por borde · Paso orientativo: "+(Math.abs(l-r)<.01?u(l):u(l)+" / "+u(r))+".";
  }else if(!goreFocus||goreFocus==="goreProfile")caption="Radio chico: "+u(drawings.radii[0])+" · Radio grande: "+u(drawings.radii[1])+" · Largo sin recorte: "+u(drawings.full)+". Cotas de prueba.";
 }
 $("goreActiveCaption").textContent=drawings?caption:"Completa las medidas para ver el dibujo.";
 $("goreMeasureNote").textContent=drawings?(labels[goreFocus]??"El perfil es de prueba; el rebaje no está validado para cortar."):"Completa las medidas para ver las siluetas.";
}
const elbowLayout={coneElbow:true,elbowRound:true};
function el(tag,txt){let e=document.createElement(tag);if(txt!==undefined)e.textContent=txt;return e;}
function btn(txt,run,pressed){let e=el("button",txt);e.type="button";e.addEventListener("click",run);if(pressed!==undefined)e.setAttribute("aria-pressed",String(pressed));return e;}
function method(){return reducerMethod==="auto"?(project?.outer>2000?"local":"arc"):reducerMethod;}
function home(){
 if(raf)cancelAnimationFrame(raf);raf=0;
 $("sketch").hidden=true;$("editor").hidden=true;$("home").hidden=false;window.scrollTo(0,0);
}
function choose(k){
 piece=k;goreFocus="";liveFocus="";liveSignature="";setLiveZoom(100);idx=0;panel=0;zoom=100;mode=$("guide").checked;picked=null;
 const d=defs[k];$("teeUnitsField").hidden=k!=="euTee";$("pieceTitle").textContent=d.name;$("pieceSub").textContent=d.sub;$("outtitle").textContent=d.out;$("inputHint").textContent=d.hint;
 const vals=cache[k]??d.examples[0][1].map(String);
 $("fields").replaceChildren(...d.fields.map(([id,text,unit,int],i)=>{
  let l=el("label",text),s=el("span"),n=el("input"),b=el("b",unit);s.className="field";n.id=id;n.inputMode=int?"numeric":"decimal";n.value=vals[i];n.required=true;s.append(n,b);l.append(s);return l;
 }));
 $("branchSeamField").hidden=k!=="branch";
 $("examples").replaceChildren(...d.examples.map(([name,v])=>btn(name,()=>{d.fields.forEach(([id],i)=>$(id).value=k==="euTee"&&id.startsWith("tee")&&$("teeUnits").value==="perimeter"?Math.PI*v[i]:v[i]);panel=0;calc();})));
 if(k==="gore")$("examples").append(btn("Referencia Ø 2000 · dos arcos",()=>{
  Object.entries({dia:2000,h:400,tip:0,bead:6,k:15,goreMinor:5,goreMajor:10,goreHoles:5,goreBase:"tangent",goreProfile:"two",goreArc:0}).forEach(([id,v])=>$(id).value=v);
  goreAngle=0;panel=0;calc();
 }));
 $("home").hidden=true;$("editor").hidden=false;window.scrollTo(0,0);calc();
}
function catalogImage(key,alt=""){
 const img=el("img");img.src="parts/"+key+(key==="euTee"?".svg":".webp");img.width=352;img.height=240;img.alt=alt;img.decoding="async";return img;
}
function openSketch(k){
 const [title,sub,measures]=sketches[k];
 $("sketchTitle").textContent=title;$("sketchSub").textContent=sub;$("sketchMeasures").textContent=measures;
 $("sketchIcon").replaceChildren(catalogImage(k,"Boceto orientativo: "+title));
 $("editor").hidden=true;$("home").hidden=true;$("sketch").hidden=false;window.scrollTo(0,0);
}
$("sketchBack").addEventListener("click",home);
$("pieces").replaceChildren(...families.map(([label,keys])=>{
 const section=el("section"),heading=el("h2",label),grid=el("div");grid.className="tile-grid";
 grid.append(...keys.map(k=>{
  const pending=!defs[k],b=btn("",()=>pending?openSketch(k):choose(k));b.className="part-tile"+(pending?" pending":"");
  b.append(catalogImage(k));
  b.append(el("strong",pending?sketches[k][0]:defs[k].name));
  if(pending||(defs[k].run&&!["miterElbow","branch","reducerX","squareShift","roundRect","euTee"].includes(k)))b.append(el("small",pending?"Pendiente de plantilla":"Prueba"));
  return b;
 }));
 section.append(heading,grid);return section;
}));
$("backHome").addEventListener("click",home);
function parse(s){let t=s.trim();if(!/^[+−-]?\d+(?:[.,]\d+)?$/.test(t))return NaN;return Number(t.replace(",",".").replace("−","-"));}
function inputError(text,ids){return Object.assign(new Error(text),{fields:ids});}
function validateFields(rows){
 for(const [id,value,label,integer] of rows){
  if(!Number.isFinite(value))throw inputError("Introduce un número válido en «"+label+"».",[id]);
  if(integer&&!Number.isInteger(value))throw inputError("Introduce un número entero en «"+label+"».",[id]);
  if(["x","y","tilt"].includes(id))continue;
  const zero=["bead","tip","goreHoles"].includes(id);
  if(value<0||(!zero&&value===0))throw inputError("«"+label+"» "+(zero?"no puede ser negativo.":"debe ser mayor que cero."),[id]);
 }
}
function calc(){
 const vals=defs[piece].fields.map(([id])=>$(id).value);cache[piece]=vals;
 if(piece==="branch")[...$("branchSeam").children].forEach((b,i)=>b.setAttribute("aria-pressed",String(branchSeam===["short","long"][i])));
 document.querySelectorAll('#inputs [aria-invalid="true"]').forEach(node=>{node.removeAttribute("aria-invalid");node.removeAttribute("aria-errormessage");});
 const go=piece==="gore", two=go&&$("goreProfile").value!=="sphere";
 const entries=defs[piece].fields.filter(([id])=>!(two&&id==="n"));
 if(go){
  if(two)entries.push(["goreMinor","Paralelas del arco chico","ud.",1],["goreMajor","Paralelas del arco grande","ud.",1]);
  entries.push(["goreHoles","Agujeros por borde","ud.",1]);
 }
 const incomplete=entries.some(([id])=>{const v=$(id).value.trim();return !v||/[.,]$/.test(v);});
 project=null;
 try{
  if(!incomplete){
   validateFields(entries.map(([id,label,unit,int])=>[id,parse($(id).value),label,int]));
   const values=Object.fromEntries(defs[piece].fields.map(([k],i)=>[k,parse(vals[i])]));
   project=(defs[piece].run??Tracing[piece])({...values,...(Object.hasOwn(elbowLayout,piece)?{wholeMode:elbowLayout[piece]}:{}),...(go?goreOpts():piece==="branch"?{seam:branchSeam}:piece==="euTee"?{teeUnits:$("teeUnits").value}:{})});
   if(piece==="elbow"&&project.throat<=0){
    throw inputError("La garganta neta es "+mm(project.throat)+". El radio al eje debe superar la mitad del Ø de chapa. Revisa las pulgadas o reduce el desarrollo: añadir bordón no lo arregla.",["inches","p"]);
   }
  }
  $("error").hidden=true;
 }catch(e){
  project=null;
  $("error").textContent="Trazado no válido. "+e.message;$("error").hidden=false;
  for(const id of e.fields??[]){const node=$(id);if(!node)continue;node.setAttribute("aria-invalid","true");node.setAttribute("aria-errormessage","error");}
 }
 if((project?.panels&&panel>=project.panels.length)||(Array.isArray(project)&&panel>=project.length))panel=0;
 idx=0;dirty=incomplete;picked=null;render();
}
function step(title,text,kind,id){return {title,text,kind,id}}
function configs(){
 const g=project;
 if(Array.isArray(g))return {...g[panel],patterns:g.map(q=>q.title)};
 if(piece==="elbow"){
  const p=g.points,marks=p.length-1, i=g.minMark.i;
  return {metrics:[["Ø chapa",mm(g.dia)],["Radio al eje",mm(g.R)],["Entre marcas",mm(g.spacing)],["Bordón / disco",mm(g.bead)]],
   cols:["Marca","Desde el cero","Altura de corte"],rows:p.map(v=>[String(v.i),mm(v.x),mm(v.cut)]),low:i,
   warning:g.throat<=0?"La garganta neta es "+mm(g.throat)+". Revisa las medidas: no uses este trazado para cortar.":g.throat<2?"En la garganta quedan solo "+mm(g.throat)+" netos, antes del bordón. Compruébalo con tu plantilla antes de cortar.":"",
   steps:[step("Tira la línea base","Con la regla, tira una línea de "+mm(g.p)+". El extremo izquierdo es el cero.","base"),
    step("Divide la base","Marca cada "+mm(g.spacing)+" desde el cero, sin acumular redondeos. Usa la columna «Desde el cero» para marcar directamente las "+(marks+1)+" posiciones.","divs"),
    step("Levanta las paralelas","Con la escuadra, levanta una perpendicular en cada marca, siempre desde la misma línea base.","guides"),
    ...p.map(v=>step("Marca "+v.i+" · mide la altura","Desde el cero, sitúate en "+mm(v.x)+". Sobre esa perpendicular marca "+mm(v.cut)+" desde la base."+ (g.bead?" Ya incluye el bordón de "+mm(g.bead)+".":""),"height",v.i)),
    step("Une las marcas y revisa","Une las marcas en orden con una curva suave. Comprueba que las dos puntas tienen la misma altura y revisa la garganta antes de cortar. Es media virola; si necesitas la pieza entera, refleja el perfil en la base sin volver a sumar el bordón.","full")]};
 }
 if(piece==="reducer"){
 const common=[["Generatriz",mm(g.g)]];
 if(method()==="arc")return {metrics:[...common,["Radio mayor",mm(g.outer)],["Radio menor",mm(g.inner)],["Abertura",deg(g.angle)]],cols:["Medida","Cota"],rows:[["Longitud de arco mayor",mm(g.arcBig)],["Longitud de arco menor",mm(g.arcSmall)],["Distancia entre arcos",mm(g.g)]],steps:[
  step("Marca el centro y un radio","Marca el centro común O con el granete y traza un primer radio de "+mm(g.outer)+".","base"),
  step("Marca la abertura","Desde O mide "+deg(g.angle)+" respecto al primer radio y tira el segundo radio.","guides"),
  step("Traza el arco exterior","Abre el compás a "+mm(g.outer)+" y traza entre los dos radios, con centro en O.","outer"),
  step("Traza el arco interior","Sin cambiar el centro, abre a "+mm(g.inner)+". Entre los dos arcos deben quedar "+mm(g.g)+".","inner"),
  step("Comprueba las bocas","Verifica los arcos: "+mm(g.arcBig)+" en la boca mayor y "+mm(g.arcSmall)+" en la menor. Sin solape añadido.","full")]};
 const lines=g.stations.map(({i,outer,inner})=>[String(i),mm(outer[0])+" / "+mm(outer[1]),mm(inner[0])+" / "+mm(inner[1])]);
 return {metrics:[...common,["Cuerda exterior",mm(g.chordBig)],["Cuerda interior",mm(g.chordSmall)],["Diagonal",mm(g.diagonal)]],
 cols:["Marca","Exterior · X / Y","Interior · X / Y"],rows:lines,warning:"Sin usar el centro de los arcos. X se mide sobre la referencia y Y a escuadra (− hacia abajo, + hacia arriba). Las líneas entre bocas no son paralelas: giran de una marca a otra.",
 steps:[step("Marca la referencia y los primeros puntos","Tira la referencia por E0. En esa perpendicular, mide "+mm(g.g)+" hacia abajo para marcar I0. E es exterior e I interior.","base"),
 ...g.stations.slice(1).map(({i})=>step("Marca E"+i+" e I"+i,"Con regla y escuadra puedes usar sus coordenadas X/Y de la tabla. Para comprobar por diagonales: E"+i+" queda a "+mm(g.chordBig)+" de E"+(i-1)+" y a "+mm(g.diagonal)+" de I"+(i-1)+". I"+i+" queda a "+mm(g.chordSmall)+" de I"+(i-1)+" y a "+mm(g.g)+" de E"+i+". Usa el cruce que avanza en el sentido del trazado.","station",i)),
 step("Une y revisa","Une las E en orden con una curva suave y haz lo mismo con las I. Cierra por los extremos. Entre cada E y su I deben quedar "+mm(g.g)+". Las cuerdas son rectas; no las sumes para comprobar la longitud de los arcos.","full")]};
 }
 if(piece==="hopperRect"){
  const q=g.panels[panel],count=g.panels.length===1?"cuatro paños iguales":"dos paños de este tipo";
  return {patterns:g.panels.map((_,i)=>i===0?"Paño A":"Paño B"),metrics:[["Base del paño",mm(q.base)],["Boca del paño",mm(q.top)],["Altura del paño",mm(q.s)],["Lateral inclinado",mm(q.edge)]],cols:["Medida","Cota"],rows:[["Línea base",mm(q.base)],["Línea de la boca",mm(q.top)],["Distancia entre líneas",mm(q.s)],["Entrante de cada lado",mm((q.base-q.top)/2)]],
   steps:[step("Tira la base","Con la regla marca "+mm(q.base)+" y localiza el centro.","base"),
    step("Levanta la altura verdadera","Traza una perpendicular desde el centro y marca "+mm(q.s)+" sobre ella. No uses aquí la altura vertical de la tolva.","guides"),
    step("Centra la boca","Por esa marca, tira una paralela a la base. Mide "+mm(q.top/2)+" a cada lado del eje.","outer"),
    step("Une los extremos","Une cada esquina de la base con el extremo de la boca de su lado. Los dos laterales deben medir "+mm(q.edge)+". Necesitas "+count+". Sin solape añadido.","full")]};
 }
 const q=g.panels[panel],n=q.flat.length-1;
 const order=[q.k,...Array.from({length:q.k},(_,i)=>q.k-i-1),...Array.from({length:q.k},(_,i)=>q.k+i+1)];
 const items=order.map(i=>i===q.k?
  step("Marca el punto medio de la boca","Abre el compás a "+mm(q.left[i])+" desde A y a "+mm(q.right[i])+" desde B. La intersección por encima de la base es el punto "+i+".","fan",i):
  step("Marca el punto "+i+" de la boca","Desde "+(i<q.k?"A":"B")+", tira un arco de "+mm(i<q.k?q.left[i]:q.right[i])+". Desde el punto "+(i<q.k?i+1:i-1)+", tira otro de "+mm(q.chord)+". Marca el cruce hacia el lado "+(i<q.k?"izquierdo":"derecho")+" del paño.","fan",i));
 return {patterns:g.panels.map((_,i)=>i===0?"Paño A":"Paño B"),metrics:[["Base del paño",mm(q.L)],["Ø boca",mm(g.d)],["Cuerda del círculo",mm(q.chord)],["Divisiones / cuarto",String(n)]],cols:["Punto","Desde la esquina","Longitud real"],rows:q.flat.map((_,i)=>[String(i),i===q.k?"A y B":i<q.k?"A":"B",mm(i<=q.k?q.left[i]:q.right[i])]),fanOrder:order,
  steps:[step("Tira la base del paño","Con la regla, traza "+mm(q.L)+". Llama A al extremo izquierdo y B al derecho.","base"),...items,step("Une los bordes y comprueba","Une las marcas de la boca en orden, del 0 al "+n+". Cierra los bordes exteriores hasta las esquinas de la base. "+(g.panels.length===1?"Este paño se repite cuatro veces.":"Este paño se repite dos veces; cambia al otro paño para el par restante.")+" El dibujo no añade pestañas ni solape.","full")]};
}
function drawing(c,s){
 const g=project,shape=[],labels=[];let pts=[];
 function L(a,b,type="aux"){shape.push({a,b,type});pts.push(a,b);}
 function P(a,type="dot"){shape.push({a,type});pts.push(a);}
 function path(a,type="cut",close=false){shape.push({points:a,type,close});pts.push(...a);}
 function label(a,t,offset){labels.push([a,t,offset]);pts.push(a);}
 const kind=s?.kind??"full", full=kind==="full", draw=(x)=>full||kind===x;
 if(Array.isArray(g)){
  pts.push(...c.outline);
  if(full||kind==="edgeHoles"||kind==="mouthBead"){
   for(const t of c.overlapPolys??[])shape.push({points:[...t,t[0]],type:"overlap"});
   path(c.outline,c.crossing?"danger":"cut");
   for(const [a,b] of c.seamLines??[])L(a,b,"seam");
   for(const line of c.netLines??[])path(line,"net");
  }
  if(!full&&c.parallelGuide){
   const {base,axis,low,high}=c.parallelGuide;
   pts.push(...base,...axis.map(([x])=>[x,low]),...axis.map(([x])=>[x,high]));
   L(...base,kind==="parallelBase"?"selected":"guide");
   if(kind==="parallelDivs"||kind==="parallelLines"||kind==="point"){
    const seen=new Set(), stride=Math.max(1,Math.ceil(axis.length/25));
    axis.forEach(([x],i)=>{
     const active=i===s.id, key=x.toFixed(5);
     if(!seen.has(key)){seen.add(key);if(kind==="parallelDivs")P([x,0],"selecteddot");else L([x,low],[x,high],"aux");
      if(kind!=="point"&&(i%stride===0||i===axis.length-1))label([x,0],String(i));
     }
     if(active)label([x,0],String(i));
    });
   }
  }else for(const seg of c.segments)if(full||seg.i===0||s.id!==undefined&&seg.i<=s.id)L(seg.a,seg.b,!full&&seg.i===s.id?"hot":"aux");
  if(!full&&!c.origin&&c.selected[0]){const [a,b]=c.selected[0][0];L(a,b,s.id===0?"hot":"guide");}
  if(!full&&c.origin&&!c.parallelGuide){
   const o=c.origin;
   P(o,"hotdot");label(o,"O");
   if(s.id!==undefined){
    const p=c.dots.find(v=>v.i===s.id).p;L(o,[p[0],o[1]],"guide");
   }
  }
  for(const {p,i} of c.dots)if(full||s.id!==undefined&&i<=s.id)P(p,!full&&i===s.id?(c.parallelGuide?"selecteddot":"hotdot"):"dot");
  for(const [p,t] of c.labels)if(full||s.id!==undefined&&c.dots.some(v=>v.p===p&&v.i<=s.id))label(p,t);
  if(s?.id!==undefined&&(s.kind==="point"||s.kind==="pair"))for(const [a,b] of c.selected[s.id])L(a,b,c.parallelGuide?"selected":"hot");
  if(kind==="edgeHoles")for(const q of c.holes??[]){
   P(q.p,"punch");
   const n=c.holes.length/2, step=Math.max(1,Math.ceil(n/12));
   if(q.i===1||q.i===n||(q.i-1)%step===0&&q.i+step/2<n)label(q.p,""+q.i,q.side>0?-12:18);
  }
  if(picked!==null){for(const [a,b] of c.selected[picked])L(a,b,"selected");for(const v of c.dots.filter(q=>q.i===picked)){P(v.p,"selecteddot");if(!c.labels.some(([p])=>p===v.p))label(v.p,String(picked));}}
 }else if(piece==="elbow"){
  const p=g.points;const line=p.map(v=>[v.x,v.cut]);
  const all=Array.from({length:Math.max(100,p.length*2)},(_,i)=>i);
  const mx=g.R-g.dia/2, t=Math.abs(mx)>1e-10?g.throat/mx:p[0].net/g.R;
  const smooth=all.map((_,i)=>{const u=i/(all.length-1);return [u*g.p,(g.R+g.dia/2*Math.sin(2*Math.PI*u))*t+g.bead]});
  pts.push([0,0],[g.p,0],...smooth);
  L([0,0],[g.p,0],kind==="base"?"hot":"guide");
  for(const v of p){
   const on=kind==="height"&&v.i===s.id,show=full||on||p.length<=25;
   if(kind==="divs")P([v.x,0]);
   if(draw("guides")||kind==="height")L([v.x,0],[v.x,v.cut],on?"hot":"aux");
   if(full&&show)P([v.x,v.cut]);
   if(on){P([v.x,v.cut],"hotdot");label([v.x,v.cut],mm(v.cut));}
   if(show&&(kind!=="base"||v.i===0||v.i===p.length-1))label([v.x,0],String(v.i));
  }
  if(full){path(smooth,"cut");P([g.throatX,g.throat+g.bead],"throat");label([g.throatX,g.throat+g.bead],"garganta");}
  if(picked!==null){const v=p[picked];L([v.x,0],[v.x,v.cut],"selected");P([v.x,v.cut],"selecteddot");if(v.i!==g.minMark.i||!full)label([v.x,v.cut],mm(v.cut));}
 }else if(piece==="hopperRect"){
  const q=g.panels[panel],[A,B,C,D]=q.points,x=B[0]/2;
  pts.push(A,B,C,D);
  L(A,B,full?"cut":kind==="base"?"hot":"guide");
  if(full){L(B,C,"cut");L(C,D,"cut");L(D,A,"cut");}
  if(["guides","outer"].includes(kind)){L([x,0],[x,C[1]],kind==="guides"?"hot":"aux");if(kind==="outer")L(C,D,"hot");}
  if(picked!==null){
   const lines=[[A,B],[C,D],[[x,0],[x,C[1]]],[[A[0],C[1]],D]];
   const [u,v]=lines[picked];L(u,v,"selected");P(v,"selecteddot");
  }
  label([(A[0]+B[0])/2,0],mm(B[0]));if(full||kind==="outer")label([(C[0]+D[0])/2,C[1]],mm(C[0]-D[0]));
 }else if(piece==="reducer"){
  const a=Array.from({length:193},(_,i)=>g.sample(i/192)),o=a.map(v=>v[0]),inn=a.map(v=>v[1]),O=[0,-g.outer];
  if(method()==="arc"){
   const comp=!full&&["base","guides","outer","inner"].includes(kind);
   pts.push(...o,...inn);if(comp)pts.push(O);
   if(comp){P(O);label(O,"O");L(O,o[0],kind==="base"?"hot":"aux");if(kind!=="base")L(O,o.at(-1),kind==="guides"?"hot":"aux");}
   if(full||kind==="outer"||kind==="inner")path(o,kind==="outer"?"hot":"cut");
   if(full||kind==="inner")path(inn,kind==="inner"?"hot":"cut");
   if(full){L(o[0],inn[0],"cut");L(o.at(-1),inn.at(-1),"cut");}
   if(picked===0)path(o,"selected");if(picked===1)path(inn,"selected");if(picked===2)L(o.at(-1),inn.at(-1),"selected");
  }else{
   const st=g.stations;pts.push(...o,...inn);
   const maxX=Math.max(...o.map(p=>p[0]),...inn.map(p=>p[0])),minX=Math.min(0,...o.map(p=>p[0]),...inn.map(p=>p[0]));
   L([minX,0],[maxX,0],kind==="base"?"hot":"guide");
   if(full){path(o,"cut");path(inn,"cut");L(o[0],inn[0],"cut");L(o.at(-1),inn.at(-1),"cut");}
   for(const {i,outer,inner} of st){
    if(full||kind==="station"&&i<=s.id||i===0){
     const is=kind==="station"&&i===s.id;
     L(outer,inner,is?"hot":"aux");P(outer,is?"hotdot":"dot");P(inner,is?"hotdot":"dot");
     if(is){L([outer[0],0],outer,"aux");L([inner[0],0],inner,"aux");L(st[i-1].inner,outer,"hot");}
     if(i===0||i===g.n||is||i%Math.max(1,Math.ceil(st.length/12))===0)label(outer,"E"+i);
    }
   }
   if(picked!==null){const v=st[picked];L(v.outer,v.inner,"selected");P(v.outer,"selecteddot");P(v.inner,"selecteddot");label(v.inner,"I"+v.i);}
  }
 }else{
  const q=g.panels[panel],F=q.flat,n=F.length-1;
  pts.push(q.A,q.B,...F);
  L(q.A,q.B,full?"cut":kind==="base"?"hot":"guide");label(q.A,"A");label(q.B,"B");
  const shown=full?new Set(c.fanOrder):kind==="fan"?new Set(c.fanOrder.slice(0,c.fanOrder.indexOf(s.id)+1)):new Set();
  for(let i=0;i<=n;i++)if(shown.has(i)){
   const active=!full&&i===s.id;const corner=i<=q.k?q.A:q.B;
   L(corner,F[i],active?"hot":full&&(i===0||i===n)?"cut":"aux");
   if(i===q.k)L(q.B,F[i],active?"hot":"aux");
   if(active&&i!==q.k)L(F[i],F[i<q.k?i+1:i-1],"hot");
   P(F[i],active?"hotdot":"dot");label(F[i],String(i));
  }
  if(full)path(F,"cut");
  if(picked!==null){const i=picked;L(i<=q.k?q.A:q.B,F[i],"selected");if(i===q.k)L(q.B,F[i],"selected");P(F[i],"selecteddot");if(!shown.has(i))label(F[i],String(i));}
 }
 let minX=Math.min(...pts.map(a=>a[0])),maxX=Math.max(...pts.map(a=>a[0])),minY=Math.min(...pts.map(a=>a[1])),maxY=Math.max(...pts.map(a=>a[1]));
 const w=900,pad=54,scale=(w-2*pad)/Math.max(maxX-minX,(maxY-minY)*1.24,1e-9);
 const h=Math.max(210,(maxY-minY)*scale+2*pad),sx=x=>(x-minX)*scale+(w-(maxX-minX)*scale)/2,sy=y=>(maxY-y)*scale+(h-(maxY-minY)*scale)/2;
 const xy=a=>sx(a[0]).toFixed(3)+","+sy(a[1]).toFixed(3),colors={aux:"#708a87",guide:"#3f6762",cut:"#186f60",hot:"#c4551f",dot:"#186f60",hotdot:"#c4551f",throat:"#a25116",selected:"#b51c2b",selecteddot:"#b51c2b",punch:"#b51c2b",overlap:"#bc3c37",danger:"#a12923",seam:"#7639a2"};
 function style(t){if(t==="net")return 'stroke="#7639a2" stroke-width="2" stroke-dasharray="6 3" fill="none"';if(t==="overlap")return 'fill="#bc3c37" fill-opacity=".29" stroke="none"';if(t==="seam")return 'stroke="#7639a2" stroke-width="3.5" stroke-dasharray="8 4" fill="none"';return 'stroke="'+colors[t]+'" stroke-width="'+(t==="selected"?4.8:t==="hot"?3.6:t==="cut"?2.8:t==="guide"?1.8:1)+'" '+(t==="aux"?'stroke-dasharray="4 4" ':'')+'fill="none" stroke-linecap="round"';}
 const items=shape.sort((a,b)=>Number(a.type.startsWith("selected"))-Number(b.type.startsWith("selected"))).map(o=>o.points?'<polyline points="'+o.points.map(xy).join(" ")+'" '+style(o.type)+'/>':o.b?'<line x1="'+sx(o.a[0])+'" y1="'+sy(o.a[1])+'" x2="'+sx(o.b[0])+'" y2="'+sy(o.b[1])+'" '+style(o.type)+'/>':'<circle cx="'+sx(o.a[0])+'" cy="'+sy(o.a[1])+'" r="'+(o.type==="dot"?2.9:4.7)+'" fill="'+colors[o.type]+'"'+(o.type==='punch'?' class="gore-edge-hole" stroke="#f6faf8" stroke-width="1.5"':'')+'/>');
 labels.forEach(([a,t,offset])=>{if(piece==="elbow"&&g.points.length>30&&a[1]===0&&Number(t)%Math.ceil(g.points.length/25)!==0&&t!==String(g.points.length-1)&&t!==String(s?.id))return;items.push('<text x="'+sx(a[0])+'" y="'+(sy(a[1])+(offset??(a[1]===0?18:-11)))+'" fill="#284742" font-size="15" font-weight="650" text-anchor="middle" paint-order="stroke" stroke="#f6faf8" stroke-width="3">'+t+'</text>')});
 return '<svg role="img" aria-label="Desarrollo acotado de '+defs[piece].name+'" viewBox="0 0 '+w+' '+h+'" style="width:'+zoom+'%'+(piece==='euTee'&&zoom<=100?';max-height:430px':'')+'">'+items.join("")+'</svg>';
}
function signals(){
 $("dirty").hidden=!dirty;
 $("resetZoom").textContent=zoom+"%";$("minus").disabled=zoom===75;$("plus").disabled=zoom===250;
}
$("goreTryPattern").addEventListener("click",()=>{
 if(piece!=="gore")return;
 goreAngle=0;$("goreArc").value="0";goreFocus="";panel=0;idx=0;picked=null;
 render();
 const target=project?$("outtitle"):$("error");
 target.focus({preventScroll:true});target.scrollIntoView({block:"start"});
});
function render(){
 signals();
 renderGore();
 renderLive();
 const curved=piece==="gore"&&goreAngle>0&&!!project;
 $("goreCurvedNotice").hidden=!curved;
 $("goreTryPattern").textContent=curved?"Volver a 0° y ver trazado recto":"Ver trazado recto de prueba";
 $("goreTryPattern").disabled=!project;
 $("resultUnits").hidden=curved;
 $("outtitle").closest(".results").classList.toggle("gore-curved",curved);
 if(curved){
  $("outtitle").textContent="Gajo curvo en revisión";
  $("guide").disabled=true;
  return;
 }
 const overlap=Array.isArray(project)&&project[panel]?.crossing;
 $("stepPanel").hidden=!project||!mode||!!overlap;
 $("tableDetails").hidden=!project||!!overlap;
 $("guide").disabled=!project||!!overlap;
 const layout=$("layoutMode"),hasLayout=Object.hasOwn(elbowLayout,piece);
 layout.hidden=!hasLayout;
 if(hasLayout){
  const entire=elbowLayout[piece], label=el("small",piece==="coneElbow"?"Desarrollo por tramo":"Desarrollo de la transición");label.className="pattern-label";
  layout.replaceChildren(label,...[[true,"Entero"],[false,"En paños"]].map(([value,title])=>btn(title,()=>{if(entire===value)return;elbowLayout[piece]=value;panel=0;calc()},value===entire)));
 }
 $("patterns").hidden=true;
 $("panelNote").hidden=!(piece==="reducerX"&&Array.isArray(project)&&project.length===2);
 const m=$("method");m.hidden=piece!=="reducer"||!project;
 if(!m.hidden){
  const label=el("small",reducerMethod==="auto"?(method()==="local"?"Automático: el centro de los arcos queda a más de 2 m.":"Automático: trazado con centro de arcos."):"Método elegido manualmente.");
  label.className="pattern-label";
  m.replaceChildren(label,...[["auto","Auto"],["arc","Arcos"],["local","Paralelas y diagonales"]].map(([key,title])=>btn(title,()=>{reducerMethod=key;idx=0;picked=null;render()},key===reducerMethod)));
 }
 if(!project){
  $("outtitle").textContent=defs[piece].out;$("drawLabel").textContent="DESARROLLO";
  $("goreLegend").hidden=true;$("selectionStatus").textContent="";$("metrics").replaceChildren();$("columns").replaceChildren();$("rows").replaceChildren();
  $("canvas").textContent=$("error").hidden?"Completa las medidas para ver el trazado.":"No se muestra un trazado de corte con estas medidas.";
  $("warning").hidden=true;return;
 }
 const c=configs(),s=mode&&!overlap?c.steps[idx]:null;
 if(c.patterns&&piece!=="branch"&&piece!=="euTee"){$("patterns").hidden=false;$("patterns").replaceChildren(...c.patterns.map((t,i)=>btn(t,()=>{panel=i;idx=0;picked=null;render()},panel===i)))}
 $("metrics").replaceChildren(...c.metrics.map(([k,v])=>{const d=el("div");d.append(el("span",k),el("strong",v));return d;}));
 $("warning").hidden=!c.warning;$("warning").textContent=c.warning??"";
 $("drawLabel").textContent=s?"TRAZO DEL PASO":"DESARROLLO";
 if(s){$("stepNum").textContent="PASO "+(idx+1)+" DE "+c.steps.length;$("stepTitle").textContent=s.title;$("stepText").textContent=s.text;$("prev").disabled=idx===0;$("next").disabled=idx===c.steps.length-1;}
 $("outtitle").textContent=Array.isArray(project)?c.title:defs[piece].out;
 $("goreLegend").hidden=!(c.netLines?.length&&(!s||s.kind==="edgeHoles"||s.kind==="mouthBead"));
 $("jumpHoles").hidden=!s||!c.holes?.length||s.kind==="edgeHoles";
 $("canvas").innerHTML=drawing(c,s);
 $("columns").replaceChildren(...c.cols.map(x=>el("th",x)));
 $("nmarks").textContent="· "+c.rows.length+" filas";
 $("rows").replaceChildren(...c.rows.map((v,i)=>{const tr=el("tr");tr.tabIndex=0;
  if(c.low===i)tr.classList.add("min");if(s&&s.id===i)tr.classList.add("current");if(i===picked)tr.classList.add("picked");
  tr.append(...v.map(t=>el("td",t)));
  const select=()=>{
   picked=picked===i?null:i;
   $("canvas").innerHTML=drawing(c,s);
   Array.from($("rows").rows).forEach((r,j)=>r.classList.toggle("picked",j===picked));
   $("selectionStatus").textContent=picked===null?"":("En rojo: "+v[0]);
   const mark=$("canvas").querySelector('[fill="#b51c2b"],[stroke="#b51c2b"]'), canvas=$("canvas");
   if(mark){const b=mark.getBoundingClientRect(), a=canvas.getBoundingClientRect();if(b.left<a.left||b.right>a.right)canvas.scrollLeft+=(b.left+b.right-a.left-a.right)/2;if(window.innerWidth<=850&&(a.bottom<0||a.top>innerHeight))canvas.scrollIntoView({block:"start"});}
  };
  tr.addEventListener("click",select);
  tr.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();select();}});
  return tr;}));
 $("selectionStatus").textContent=picked===null?"":("En rojo: "+c.rows[picked][0]);
}
$("teeUnits").addEventListener("change",()=>{
 if(piece!=="euTee")return;
 const factor=$("teeUnits").value==="perimeter"?Math.PI:1/Math.PI;
 for(const id of ["teeLeft","teeRight","teeBase"]){
  const v=parse($(id).value);
  if(Number.isFinite(v))$(id).value=String(+(v*factor).toFixed(9));
 }
 calc();
});
$("inputs").addEventListener("submit",e=>{e.preventDefault();calc()});
$("fields").addEventListener("input",e=>{if(piece!=="gore")liveFocus=e.target.id;if(raf)cancelAnimationFrame(raf);raf=requestAnimationFrame(()=>{raf=0;calc();});});
$("guide").addEventListener("change",()=>{mode=$("guide").checked;idx=0;render()});
$("full").addEventListener("click",()=>{$("guide").checked=mode=false;idx=0;render()});
$("jumpHoles").addEventListener("click",()=>{
 const i=configs().steps.findIndex(s=>s.kind==="edgeHoles");
 if(i>=0){idx=i;picked=null;render();$("stepTitle").focus();}
});
$("prev").addEventListener("click",()=>{idx=Math.max(0,idx-1);render()});
$("next").addEventListener("click",()=>{idx=Math.min(configs().steps.length-1,idx+1);render()});
$("minus").addEventListener("click",()=>{zoom=Math.max(75,zoom-25);render()});
$("plus").addEventListener("click",()=>{zoom=Math.min(250,zoom+25);render()});
$("resetZoom").addEventListener("click",()=>{zoom=100;render()});
function orient(v){$("workspace").classList.toggle("vertical",v);$("tall").setAttribute("aria-pressed",String(v));$("wide").setAttribute("aria-pressed",String(!v));}
$("wide").addEventListener("click",()=>orient(false));$("tall").addEventListener("click",()=>orient(true));
home();
