// Piporé Salvaje · Herramientas para la Dirección de Parques y Reservas
// Modo guardaparque (recorridas con trayecto GPS e incidentes) y tablero con informe en PDF.
// Se carga después del script principal y usa sus funciones globales ($, esc, px, PS.sb, PS.tech, MAPS, PS.CAP, ...).
(function(){
'use strict';
const PS=window.PS;const {$,esc,px,apAt,ecoOf,uid,W0,H0,apply,draw,baseMap,labels,MAPS,ECO,goTab}=PS;
const TIPOS={fuego:'Fuego o quema',caza:'Caza furtiva',pesca:'Pesca ilegal',tala:'Tala o extracción',ganado:'Ganado en el área',basura:'Basura o contaminación',camino:'Camino cortado o anegado',intrusion:'Ingreso no autorizado',fauna_herida:'Fauna herida o muerta',otro:'Otro'};
const GRAV={baja:'Baja',media:'Media',alta:'Alta'};
const GCOL={baja:'#c9a227',media:'#e8701a',alta:'#c0392b'};
const habilitado=()=>PS.tech||!PS.sb;          // técnicos, o cualquiera en modo demostración
const demo=()=>!PS.sb;
const ahora=()=>new Date();
const fmt=d=>new Date(d).toLocaleString('es-AR',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',hour12:false});
const fmtD=d=>new Date(d).toLocaleDateString('es-AR',{day:'numeric',month:'short',year:'numeric'});
const km=(a,b)=>{const R=6371,r=Math.PI/180,dl=(b[1]-a[1])*r,dn=(b[0]-a[0])*r,x=Math.sin(dl/2)**2+Math.cos(a[1]*r)*Math.cos(b[1]*r)*Math.sin(dn/2)**2;return 2*R*Math.asin(Math.sqrt(x))};
const largo=pts=>{let s=0;for(let i=1;i<pts.length;i++)s+=km(pts[i-1],pts[i]);return s};
const lugarDe=(lo,la)=>{const a=typeof apAt==='function'&&PS.CAP?apAt(lo,la):null;return{area:a?`${a[1]} ${a[0]}`:null,eco:PS.CAP?ecoOf(lo,la):null}};

// ---------- almacenamiento local (pendientes de envío, y todo en modo demostración)
const DB=new Promise((res,rej)=>{const r=indexedDB.open('pipore-gp',1);r.onupgradeneeded=()=>r.result.createObjectStore('pend',{keyPath:'k',autoIncrement:true});r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)});
const gtx=async(mode,fn)=>{const d=await DB;return new Promise((res,rej)=>{const t=d.transaction('pend',mode);const o=fn(t.objectStore('pend'));t.oncomplete=()=>res(o&&o.result!==undefined?o.result:o);t.onerror=()=>rej(t.error)})};
const pendAll=()=>gtx('readonly',s=>s.getAll()).catch(()=>[]);
const pendAdd=it=>gtx('readwrite',s=>s.add(it));
const pendPut=it=>gtx('readwrite',s=>s.put(it));
const pendDel=k=>gtx('readwrite',s=>s.delete(k));

let INCS=[],RECS=[],LOCAL=[];
window.INCS=INCS;

async function cargar(){
 LOCAL=await pendAll();
 let inc=[],rec=[];
 if(PS.sb&&PS.tech&&navigator.onLine){
  try{const a=await PS.sb.from('incidentes').select('*').order('fecha',{ascending:false}).limit(2000);if(!a.error)inc=a.data||[]}catch(e){}
  try{const b=await PS.sb.from('recorridas').select('id,inicio,fin,km,puntos,area,nota,autor').order('inicio',{ascending:false}).limit(500);if(!b.error)rec=b.data||[]}catch(e){}
 }
 const li=LOCAL.filter(x=>x.kind==='inc').map(x=>({...x.data,_k:x.k,_local:true,_foto:x.foto}));
 const lr=LOCAL.filter(x=>x.kind==='rec').map(x=>({...x.data,_k:x.k,_local:true}));
 INCS=li.concat(inc);RECS=lr.concat(rec);
 if(demo()&&!INCS.length&&$('#ejemplos')&&$('#ejemplos').checked)INCS=ejemplosInc();
 window.INCS=INCS;
 Object.values(MAPS).forEach(st=>st&&typeof labels==='function'&&labels(st));
 if(!$('#v-gp').hidden)gpLista();
 if(!$('#v-tab').hidden)tablero();
}
function ejemplosInc(){const d=k=>new Date(Date.now()-k*864e5).toISOString();return[
 {id:'ej1',fecha:d(1),tipo:'fuego',gravedad:'alta',lat:-28.33,lon:-57.62,nota:'Humo y pasto quemado junto al camino al portal.',estado:'abierto',_ej:true},
 {id:'ej2',fecha:d(3),tipo:'caza',gravedad:'alta',lat:-28.1,lon:-57.0,nota:'Cartuchos y rastros de vehículo cerca del estero.',estado:'abierto',_ej:true},
 {id:'ej3',fecha:d(6),tipo:'ganado',gravedad:'media',lat:-28.52,lon:-57.3,nota:'Unas 30 vacas dentro del área.',estado:'atendido',_ej:true},
 {id:'ej4',fecha:d(9),tipo:'basura',gravedad:'baja',lat:-28.55,lon:-57.18,nota:'Bolsas en la costa de la laguna.',estado:'atendido',_ej:true}].map(x=>({...x,...lugarDe(x.lon,x.lat)}))}

// ---------- envío al servidor de lo pendiente
async function subirPend(){
 if(!PS.sb||!PS.tech||!navigator.onLine)return;
 for(const it of await pendAll()){
  try{
   if(it.kind==='rec'){const{error}=await PS.sb.from('recorridas').insert(it.data);if(error)throw error}
   else{let foto=null;if(it.foto){const path=`${new Date().toISOString().slice(0,7)}/${uid()}.jpg`;const up=await PS.sb.storage.from('incidentes').upload(path,it.foto,{contentType:'image/jpeg'});if(up.error)throw up.error;foto=path}
    const{error}=await PS.sb.from('incidentes').insert({...it.data,foto});if(error)throw error}
   await pendDel(it.k)
  }catch(e){console.warn('pendiente sin enviar',e);break}
 }
}
addEventListener('online',()=>subirPend().then(cargar));

// ---------- RECORRIDA
let ACT=null,watch=null,wake=null,tick=null;
try{ACT=JSON.parse(localStorage.getItem('ps-recorrida')||'null')}catch(e){ACT=null}
const guardarAct=()=>{try{ACT?localStorage.setItem('ps-recorrida',JSON.stringify(ACT)):localStorage.removeItem('ps-recorrida')}catch(e){}};
function trazar(){const g=MAPS.g&&MAPS.g.svg.querySelector('#ptsg');if(!g||!PS.CAP)return;const pts=ACT?ACT.pts:[];
 if(!pts.length){g.innerHTML='';return}
 const d=pts.map((p,i)=>{const[x,y]=px(p[0],p[1]);return(i?'L':'M')+x.toFixed(2)+' '+y.toFixed(2)}).join('');const[lx,ly]=px(pts.at(-1)[0],pts.at(-1)[1]);
 const kk=MAPS.g.vb?MAPS.g.vb.w/(W0()+16):1;g.innerHTML=`<path d="${d}" fill="none" stroke="#c0392b" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke"/><circle cx="${lx}" cy="${ly}" r="${(6*kk).toFixed(3)}" fill="#c0392b" stroke="#fff" stroke-width="2" vector-effect="non-scaling-stroke"/>`}
function centrar(){const st=MAPS.g;if(!st||!PS.CAP||!ACT||!ACT.pts.length)return;const[x,y]=px(ACT.pts.at(-1)[0],ACT.pts.at(-1)[1]);const w=(W0()+16)*.18,h=(H0()+16)*.18;st.vb={x:x-w/2,y:y-h/2,w,h};apply(st)}
function estadoRec(){const b=$('#recbtn'),i=$('#recinfo');if(!b)return;
 if(!ACT){b.textContent='Iniciar recorrida';b.classList.remove('rec-on');i.innerHTML='<p class="note">Graba tu trayecto con el GPS. Los incidentes que cargues durante la recorrida quedan asociados a ella.</p>';return}
 b.textContent='Finalizar recorrida';b.classList.add('rec-on');
 const min=Math.round((Date.now()-new Date(ACT.inicio))/6e4),k=largo(ACT.pts);
 i.innerHTML=`<div class="kpis kpis-sm"><div><b>${Math.floor(min/60)} h ${min%60} min</b><span>duración</span></div><div><b>${k.toFixed(2).replace('.',',')} km</b><span>recorridos</span></div><div><b>${ACT.pts.length}</b><span>puntos GPS</span></div></div><p class="note">${ACT.ultimo?'Último punto: '+fmt(ACT.ultimo):'Esperando señal de GPS…'} · Mantené la app abierta: con la pantalla apagada el celular puede dejar de grabar.</p>`}
function seguir(){if(!ACT||watch!=null||!navigator.geolocation)return;
 watch=navigator.geolocation.watchPosition(p=>{if(!ACT)return;const q=[+p.coords.longitude.toFixed(6),+p.coords.latitude.toFixed(6),Math.round(p.timestamp/1000)];const l=ACT.pts.at(-1);
  if(p.coords.accuracy>100)return;
  if(!l||km(l,q)>=0.02||q[2]-l[2]>=120){ACT.pts.push(q);ACT.ultimo=p.timestamp;guardarAct();trazar();if(ACT.pts.length===1)centrar()}
  estadoRec()},e=>{$('#recinfo')&&($('#recinfo').querySelector('.note')||{}).textContent!==undefined&&estadoRec()},{enableHighAccuracy:true,maximumAge:5000,timeout:30000});
 tick=setInterval(estadoRec,30000);
 if(navigator.wakeLock)navigator.wakeLock.request('screen').then(w=>{wake=w}).catch(()=>{})}
function parar(){if(watch!=null)navigator.geolocation.clearWatch(watch);watch=null;clearInterval(tick);if(wake){wake.release().catch(()=>{});wake=null}}
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&ACT&&navigator.wakeLock&&!wake)navigator.wakeLock.request('screen').then(w=>{wake=w}).catch(()=>{})});
async function finalizar(){if(!ACT)return;parar();const pts=ACT.pts,k=largo(pts),mid=pts.length?pts[Math.floor(pts.length/2)]:null;
 const data={id:ACT.id,inicio:ACT.inicio,fin:ahora().toISOString(),km:+k.toFixed(2),puntos:pts.length,track:pts,area:mid?(lugarDe(mid[0],mid[1]).area||lugarDe(mid[0],mid[1]).eco):null,nota:($('#recnota').value||'').trim().slice(0,1000)||null};
 await pendAdd({kind:'rec',data});ACT=null;guardarAct();$('#recnota').value='';trazar();estadoRec();
 msg(`Recorrida guardada: ${k.toFixed(2).replace('.',',')} km, ${pts.length} puntos.${PS.sb&&PS.tech?' Se envía al servidor.':''}`);
 await subirPend();await cargar()}
function msg(t){const m=$('#gpmsg');if(m){m.textContent=t;m.hidden=false;clearTimeout(msg.t);msg.t=setTimeout(()=>{m.hidden=true},8000)}}

// ---------- INCIDENTE
let incTipo='fuego',incGrav='media',incFoto=null,incPos=null;
function chipsInc(){$('#inctipos').innerHTML=Object.entries(TIPOS).map(([k,v])=>`<button type="button" aria-pressed="${k===incTipo}" data-t="${k}">${esc(v)}</button>`).join('');
 $('#incgrav').innerHTML=Object.entries(GRAV).map(([k,v])=>`<button type="button" aria-pressed="${k===incGrav}" data-g="${k}">${esc(v)}</button>`).join('')}
function ubicar(){const s=$('#incpos');s.textContent='Buscando tu ubicación…';incPos=null;
 if(ACT&&ACT.pts.length&&Date.now()/1000-ACT.pts.at(-1)[2]<120){const p=ACT.pts.at(-1);incPos=[p[0],p[1],null];mostrarPos();return}
 if(!navigator.geolocation){s.textContent='Este celular no tiene GPS disponible.';return}
 navigator.geolocation.getCurrentPosition(p=>{incPos=[+p.coords.longitude.toFixed(6),+p.coords.latitude.toFixed(6),Math.round(p.coords.accuracy)];mostrarPos()},e=>{s.textContent='No se pudo obtener la ubicación. Revisá el permiso de GPS y tocá “Actualizar ubicación”.'},{enableHighAccuracy:true,timeout:20000,maximumAge:30000})}
function mostrarPos(){const l=lugarDe(incPos[0],incPos[1]);$('#incpos').textContent=`${incPos[1].toFixed(5)}, ${incPos[0].toFixed(5)}${incPos[2]?` (±${incPos[2]} m)`:''}${l.area?' · '+l.area:l.eco?' · '+l.eco:''}`}
async function achicar(f){try{const b=await createImageBitmap(f);const k=Math.min(1,1600/Math.max(b.width,b.height));const c=document.createElement('canvas');c.width=Math.round(b.width*k);c.height=Math.round(b.height*k);c.getContext('2d').drawImage(b,0,0,c.width,c.height);return await new Promise(r=>c.toBlob(r,'image/jpeg',.82))}catch(e){return f}}
async function guardarInc(){if(!incPos){msg('Falta la ubicación del incidente: tocá “Actualizar ubicación”.');return}
 const l=lugarDe(incPos[0],incPos[1]);
 const data={id:uid(),fecha:ahora().toISOString(),tipo:incTipo,gravedad:incGrav,lat:incPos[1],lon:incPos[0],area:l.area,eco:l.eco,nota:($('#incnota').value||'').trim().slice(0,1000)||null,recorrida:ACT?ACT.id:null,estado:'abierto'};
 await pendAdd({kind:'inc',data,foto:incFoto});
 $('#incnota').value='';incFoto=null;$('#incfoto').value='';$('#incfotoinfo').textContent='';
 msg(`Incidente guardado: ${TIPOS[data.tipo]}${l.area?' en '+l.area:''}.${PS.sb&&PS.tech?' Se envía al servidor.':''}`);
 if(!ACT)await subirPend().catch(()=>{});else subirPend().catch(()=>{});await cargar()}

async function atender(id){const it=INCS.find(x=>String(x.id)===String(id));if(!it)return;
 if(it._local){const all=await pendAll();const p=all.find(x=>x.k===it._k);if(p){p.data.estado='atendido';p.data.atendido_en=ahora().toISOString();await pendPut(p)}}
 else if(it._ej){it.estado='atendido'}
 else if(PS.sb&&PS.tech){const{error}=await PS.sb.from('incidentes').update({estado:'atendido',atendido_en:ahora().toISOString(),atendido_por:PS.me}).eq('id',it.id);if(error){msg('No se pudo actualizar: '+error.message);return}}
 await cargar();if(it._ej){it.estado='atendido';gpLista();tablero()}}

function incHTML(x,compacto){return`<article class="inc"><div class="inc-top"><span class="tag" style="background:${GCOL[x.gravedad]||'#888'};color:#fff">${esc(GRAV[x.gravedad]||x.gravedad)}</span><b>${esc(TIPOS[x.tipo]||x.tipo)}</b><span class="note">${esc(fmt(x.fecha))}</span></div>
 <p class="note" style="margin:4px 0">${esc(x.area||x.eco||'')} · ${(+x.lat).toFixed(4)}, ${(+x.lon).toFixed(4)}${x._local?' · <b>sin enviar</b>':''}${x._ej?' · ejemplo':''}</p>${x.nota?`<p style="margin:0">${esc(x.nota)}</p>`:''}
 <div class="inc-acc">${x.estado==='abierto'?`<span class="tag" style="background:#c0392b;color:#fff">Abierto</span><button type="button" class="linkbtn" data-atender="${esc(String(x.id))}">Marcar atendido</button>`:`<span class="tag">Atendido${x.atendido_en?' el '+esc(fmtD(x.atendido_en)):''}</span>`}</div></article>`}
function gpLista(){const ab=INCS.filter(x=>x.estado==='abierto'),at=INCS.filter(x=>x.estado!=='abierto').slice(0,10);
 $('#inclist').innerHTML=(ab.length?`<h3 class="sub">Abiertos (${ab.length})</h3>${ab.map(x=>incHTML(x)).join('')}`:'<p class="note">No hay incidentes abiertos.</p>')+(at.length?`<h3 class="sub">Atendidos recientes</h3>${at.map(x=>incHTML(x)).join('')}`:'');
 const r=RECS.slice(0,8);$('#reclist').innerHTML=r.length?`<table class="tbl"><thead><tr><th>Inicio</th><th>Duración</th><th>km</th><th>Zona</th></tr></thead><tbody>${r.map(x=>{const m=x.fin?Math.round((new Date(x.fin)-new Date(x.inicio))/6e4):0;return`<tr><td>${esc(fmt(x.inicio))}${x._local?' · <b>sin enviar</b>':''}</td><td>${Math.floor(m/60)} h ${m%60} min</td><td>${(+x.km||0).toFixed(1).replace('.',',')}</td><td>${esc(x.area||'')}</td></tr>`}).join('')}</tbody></table>`:'<p class="note">Todavía no hay recorridas guardadas.</p>'}

// ---------- TABLERO
let tPer='12m',tLug='';
const PER={'30d':['Últimos 30 días',30],'12m':['Últimos 12 meses',365],'todo':['Todo',1e5]};
function datosTablero(){
 const desde=Date.now()-PER[tPer][1]*864e5;
 const regs=((PS.MAPREC||[])).filter(r=>{const f=new Date(r.fecha||r.creado||Date.now());return f>=desde&&(!tLug||r.eco===tLug||(r.lat!=null&&lugarDe(+r.lon,+r.lat).area===tLug))});
 const incs=INCS.filter(x=>new Date(x.fecha)>=desde&&(!tLug||x.area===tLug||x.eco===tLug));
 const recs=RECS.filter(x=>new Date(x.inicio)>=desde&&(!tLug||x.area===tLug));
 return{regs,incs,recs}}
function barras(serie,alto){const W=serie.length>15?560:420,H=alto||220,pl=30,pb=26,max=Math.max(1,...serie.map(s=>s[1])),bw=(W-pl-8)/serie.length,step=max<=5?1:Math.ceil(max/4);
 let g='';for(let v=0;v<=max;v+=step){const y=H-pb-(v/max)*(H-pb-14);g+=`<line x1="${pl}" x2="${W-4}" y1="${y}" y2="${y}" stroke="var(--line)"/><text x="${pl-6}" y="${y+4}" text-anchor="end" font-size="13" fill="var(--mut)">${v}</text>`}
 const b=serie.map((s,i)=>{const h=(s[1]/max)*(H-pb-14),x=pl+i*bw+bw*.15,y=H-pb-h;return`<rect x="${x}" y="${y}" width="${bw*.7}" height="${h}" rx="3" fill="var(--g)"><title>${esc(s[0])}: ${s[1]}</title></rect>${s[1]?`<text x="${x+bw*.35}" y="${y-4}" text-anchor="middle" font-size="13" fill="var(--ink)">${s[1]}</text>`:''}<text x="${x+bw*.35}" y="${H-8}" text-anchor="middle" font-size="13" fill="var(--mut)">${esc(s[2]||s[0])}</text>`}).join('');
 return`<svg viewBox="0 0 ${W} ${H}" class="chart" role="img" aria-label="Gráfico de barras">${g}${b}</svg>`}
function porMes(regs){const n=tPer==='30d'?0:12,M=['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'],out=[];const hoy=new Date();
 if(tPer==='30d'){for(let i=29;i>=0;i-=1){const d=new Date(hoy-i*864e5);const k=d.toISOString().slice(0,10);out.push([k,0,i%5===0?String(d.getDate()):''])}regs.forEach(r=>{const k=new Date(r.fecha||r.creado).toISOString().slice(0,10);const o=out.find(x=>x[0]===k);if(o)o[1]++});return out}
 for(let i=n-1;i>=0;i--){const d=new Date(hoy.getFullYear(),hoy.getMonth()-i,1);out.push([`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`,0,M[d.getMonth()]])}
 regs.forEach(r=>{const d=new Date(r.fecha||r.creado);const k=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`;const o=out.find(x=>x[0]===k);if(o)o[1]++});return out}
const amen=r=>['CR','EN','VU','NT'].includes(r.cat);
const inva=r=>/inv/i.test(r.origen||'')||/i/.test(r.flags||'');
function contar(arr,key){const m=new Map();arr.forEach(x=>{const k=key(x);if(k)m.set(k,(m.get(k)||0)+1)});return[...m.entries()].sort((a,b)=>b[1]-a[1])}
function tablero(){if(!$('#tabbody'))return;const{regs,incs,recs}=datosTablero();
 const val=regs.filter(r=>r.estado==='validado').length,pen=regs.filter(r=>r.estado==='pendiente'||r.estado==='local').length;
 const esp=new Set(regs.map(r=>r.especie).filter(Boolean));const am=new Set(regs.filter(amen).map(r=>r.especie)),iv=new Set(regs.filter(inva).map(r=>r.especie));
 const ab=incs.filter(x=>x.estado==='abierto').length;
 const fo=(typeof FOC!=='undefined'&&FOC&&FOC.focos||[]).filter(f=>PS.CAP&&ecoOf(f.lon,f.lat));const foAp=fo.filter(f=>apAt(f.lon,f.lat)).length;
 const kmT=recs.reduce((s,x)=>s+(+x.km||0),0);
 const top=contar(regs,r=>r.especie?`${r.comun||r.especie}|${r.especie}`:null).slice(0,10);
 const porArea=contar(regs.filter(r=>r.lat!=null),r=>lugarDe(+r.lon,+r.lat).area||'Fuera de áreas protegidas');
 const porTipo=contar(incs,x=>TIPOS[x.tipo]||x.tipo);
 $('#tabbody').innerHTML=`${demo()?'<div class="banner">Modo demostración: el tablero usa los registros de ejemplo y lo cargado en este celular.</div>':''}
 <div class="kpis">
  <div><b>${regs.length}</b><span>registros</span><em>${val} validados · ${pen} pendientes</em></div>
  <div><b>${esp.size}</b><span>especies</span><em>${am.size} amenazadas</em></div>
  <div class="${iv.size?'warn-k':''}"><b>${iv.size}</b><span>especies invasoras</span><em>detectadas</em></div>
  <div class="${ab?'warn-k':''}"><b>${ab}</b><span>incidentes abiertos</span><em>${incs.length} en el período</em></div>
  <div><b>${recs.length}</b><span>recorridas</span><em>${kmT.toFixed(0)} km</em></div>
  <div class="${foAp?'warn-k':''}"><b>${fo.length}</b><span>focos de calor 48 h</span><em>${foAp} en áreas protegidas</em></div>
 </div>
 <h3 class="sub">Registros por ${tPer==='30d'?'día':'mes'}</h3>${barras(porMes(regs))}
 <div class="tgrid">
  <div><h3 class="sub">Especies más registradas</h3>${top.length?`<table class="tbl"><thead><tr><th>Especie</th><th class="n">Registros</th></tr></thead><tbody>${top.map(([k,v])=>{const[c,s]=k.split('|');return`<tr><td>${esc(c)} <i class="note">${esc(s)}</i></td><td class="n">${v}</td></tr>`}).join('')}</tbody></table>`:'<p class="note">Sin registros en el período.</p>'}</div>
  <div><h3 class="sub">Registros por área protegida</h3>${porArea.length?`<table class="tbl"><tbody>${porArea.map(([k,v])=>`<tr><td>${esc(k)}</td><td class="n">${v}</td></tr>`).join('')}</tbody></table>`:'<p class="note">Sin registros.</p>'}
   <h3 class="sub">Incidentes por tipo</h3>${porTipo.length?`<table class="tbl"><tbody>${porTipo.map(([k,v])=>`<tr><td>${esc(k)}</td><td class="n">${v}</td></tr>`).join('')}</tbody></table>`:'<p class="note">Sin incidentes en el período.</p>'}</div>
 </div>`}
function lugSelTab(){const s=$('#tablug');if(!s||!PS.CAP)return;const ap=PS.CAP.ap.map(a=>`${a[1]} ${a[0]}`);s.innerHTML=`<option value="">Toda la provincia</option><optgroup label="Ecorregiones">${(ECO||[]).map(e=>`<option>${esc(e.n)}</option>`).join('')}</optgroup><optgroup label="Áreas protegidas">${ap.map(a=>`<option>${esc(a)}</option>`).join('')}</optgroup>`;s.value=tLug}

// Informe en PDF: abre una página lista para imprimir o guardar como PDF
function informe(){const{regs,incs,recs}=datosTablero();const w=window.open('','_blank');if(!w){msg('El navegador bloqueó la ventana del informe: permití ventanas emergentes para este sitio.');return}
 const top=contar(regs,r=>r.especie?`${r.comun||r.especie}|${r.especie}`:null).slice(0,15);const porArea=contar(regs.filter(r=>r.lat!=null),r=>lugarDe(+r.lon,+r.lat).area||'Fuera de áreas protegidas');const porTipo=contar(incs,x=>TIPOS[x.tipo]||x.tipo);
 const esp=new Set(regs.map(r=>r.especie).filter(Boolean)),am=regs.filter(amen),iv=regs.filter(inva);
 const fo=(typeof FOC!=='undefined'&&FOC&&FOC.focos||[]).filter(f=>PS.CAP&&ecoOf(f.lon,f.lat));
 const row=(a,b)=>`<tr><td>${esc(a)}</td><td style="text-align:right">${esc(String(b))}</td></tr>`;
 const html=`<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Informe Piporé Salvaje</title><style>@page{size:A4;margin:18mm}body{font:11.5pt/1.45 system-ui,Segoe UI,Roboto,sans-serif;color:#222}h1{font-size:20pt;margin:0 0 2pt;color:#5a3815}h2{font-size:13pt;margin:16pt 0 6pt;color:#5a3815;border-bottom:1px solid #d8c9b4;padding-bottom:3pt}.s{color:#6e5f50;margin:0}table{border-collapse:collapse;width:100%}td,th{padding:3pt 4pt;border-bottom:1px solid #eee;text-align:left;vertical-align:top}.k{display:grid;grid-template-columns:repeat(3,1fr);gap:8pt;margin-top:10pt}.k div{border:1px solid #d8c9b4;border-radius:6pt;padding:6pt 8pt}.k b{display:block;font-size:16pt}.n{font-size:9pt;color:#6e5f50;margin-top:18pt}@media screen{body{max-width:780px;margin:24px auto;padding:0 16px}}</style></head><body>
 <h1>Piporé Salvaje · Informe de fauna y gestión</h1><p class="s">${esc(tLug||'Toda la provincia de Corrientes')} · ${esc(PER[tPer][0])} · generado el ${esc(fmt(new Date()))}</p>
 <div class="k"><div><b>${regs.length}</b>registros (${regs.filter(r=>r.estado==='validado').length} validados)</div><div><b>${esp.size}</b>especies</div><div><b>${new Set(am.map(r=>r.especie)).size}</b>especies amenazadas</div><div><b>${new Set(iv.map(r=>r.especie)).size}</b>especies invasoras</div><div><b>${incs.length}</b>incidentes (${incs.filter(x=>x.estado==='abierto').length} abiertos)</div><div><b>${recs.length}</b>recorridas · ${recs.reduce((s,x)=>s+(+x.km||0),0).toFixed(0)} km</div></div>
 <h2>Especies más registradas</h2><table>${top.map(([k,v])=>{const[c,s]=k.split('|');return row(`${c} (${s})`,v)}).join('')||'<tr><td>Sin registros</td></tr>'}</table>
 <h2>Especies amenazadas registradas</h2><table>${contar(am,r=>`${r.comun||r.especie} (${r.especie}) · ${r.cat}`).map(([k,v])=>row(k,v)).join('')||'<tr><td>Ninguna en el período</td></tr>'}</table>
 <h2>Especies invasoras registradas</h2><table>${contar(iv,r=>`${r.comun||r.especie} (${r.especie})`).map(([k,v])=>row(k,v)).join('')||'<tr><td>Ninguna en el período</td></tr>'}</table>
 <h2>Registros por área protegida</h2><table>${porArea.map(([k,v])=>row(k,v)).join('')||'<tr><td>Sin registros</td></tr>'}</table>
 <h2>Incidentes</h2><table>${porTipo.map(([k,v])=>row(k,v)).join('')||'<tr><td>Sin incidentes en el período</td></tr>'}</table>
 ${incs.filter(x=>x.estado==='abierto').length?`<h2>Incidentes abiertos</h2><table><tr><th>Fecha</th><th>Tipo</th><th>Gravedad</th><th>Lugar</th><th>Nota</th></tr>${incs.filter(x=>x.estado==='abierto').map(x=>`<tr><td>${esc(fmt(x.fecha))}</td><td>${esc(TIPOS[x.tipo]||x.tipo)}</td><td>${esc(GRAV[x.gravedad]||'')}</td><td>${esc(x.area||x.eco||'')}<br>${(+x.lat).toFixed(4)}, ${(+x.lon).toFixed(4)}</td><td>${esc(x.nota||'')}</td></tr>`).join('')}</table>`:''}
 <h2>Focos de calor (últimas 48 h)</h2><p>${fo.length} focos detectados por satélite en Corrientes; ${fo.filter(f=>apAt(f.lon,f.lat)).length} dentro de áreas protegidas. Fuente: NASA FIRMS${typeof FOC!=='undefined'&&FOC&&FOC.actualizado?', actualizado '+esc(fmt(FOC.actualizado)):''}.</p>
 <p class="n">Registros de Piporé Salvaje${demo()?' (modo demostración: datos de ejemplo)':''}. Las ubicaciones exactas de especies sensibles son de uso interno de la Dirección. Áreas protegidas: IGN. Ecorregiones: Ministerio de Ambiente de la Nación.</p>
 <script>setTimeout(function(){print()},400)<\/script></body></html>`;
 w.document.open();w.document.write(html);w.document.close()}

// ---------- capa de incidentes en el mapa principal (solo técnicos o demostración)
window.incMarks=function(L,k){if(!L.inc||!habilitado())return'';return INCS.filter(x=>x.estado==='abierto').map((x,i)=>{const[X,Y]=px(+x.lon,+x.lat);return`<g class="incm" data-inc="${esc(String(x.id))}" transform="translate(${X} ${Y})"><g style="scale:${(k*1).toFixed(4)}"><title>${esc(TIPOS[x.tipo]||x.tipo)}</title><circle r="8" fill="transparent"/><path d="M0 -7L7 6H-7Z" fill="${GCOL[x.gravedad]||'#c0392b'}" stroke="#fff" stroke-width="1.2" vector-effect="non-scaling-stroke"/><path d="M0 -2V2M0 3.6V4" stroke="#fff" stroke-width="1.6" stroke-linecap="round" vector-effect="non-scaling-stroke"/></g></g>`}).join('')};
window.incCard=function(id){const x=INCS.find(y=>String(y.id)===String(id));if(!x)return;$('#ecoinfo').innerHTML=`<div class="eco-card" style="border-left-color:${GCOL[x.gravedad]||'#c0392b'}"><h3>Incidente: ${esc(TIPOS[x.tipo]||x.tipo)}</h3>${incHTML(x)}</div>`;$('#ecoinfo').scrollIntoView({behavior:'smooth',block:'start'})};

// ---------- interfaz
function mostrarAccesos(){document.querySelectorAll('.gestion-bar').forEach(b=>{b.hidden=!habilitado()});
 document.querySelectorAll('[data-l="inc"]').forEach(c=>{c.closest('label').hidden=!habilitado()})}
setInterval(mostrarAccesos,3000);mostrarAccesos();
document.addEventListener('click',e=>{
 const g=e.target.closest('[data-gestion]');if(g){e.preventDefault();goTab(g.dataset.gestion);return}
 const a=e.target.closest('[data-atender]');if(a){e.preventDefault();atender(a.dataset.atender);return}
});
window.alAbrir=function(v){if(v==='gp'){chipsInc();estadoRec();gpLista();if(!incPos)ubicar();setTimeout(()=>{if(PS.CAP&&MAPS.g){if(!MAPS.g.vb||ACT&&ACT.pts.length)centrar();trazar()}},50)}if(v==='tab'){lugSelTab();tablero()}};
$('#recbtn').addEventListener('click',()=>{if(ACT){finalizar();return}ACT={id:uid(),inicio:ahora().toISOString(),pts:[]};guardarAct();seguir();estadoRec();msg('Recorrida iniciada: el GPS marca tu trayecto.')});
$('#inctipos').addEventListener('click',e=>{const b=e.target.closest('[data-t]');if(b){incTipo=b.dataset.t;chipsInc()}});
$('#incgrav').addEventListener('click',e=>{const b=e.target.closest('[data-g]');if(b){incGrav=b.dataset.g;chipsInc()}});
$('#incubicar').addEventListener('click',ubicar);
$('#incfoto').addEventListener('change',async e=>{const f=e.target.files[0];if(!f)return;incFoto=await achicar(f);$('#incfotoinfo').textContent='Foto lista ('+Math.round(incFoto.size/1024)+' KB)'});
$('#incguardar').addEventListener('click',guardarInc);
$('#tabper').addEventListener('change',e=>{tPer=e.target.value;tablero()});
$('#tablug').addEventListener('change',e=>{tLug=e.target.value;tablero()});
$('#tabpdf').addEventListener('click',informe);
const gpm=$('#gpmap');if(gpm){baseMap(gpm,'g');MAPS.g.lay.por=true;if(PS.CAP){MAPS.g.vb={x:-8,y:-8,w:W0()+16,h:H0()+16};apply(MAPS.g);draw('g')}}
if(ACT)seguir();
cargar().then(()=>subirPend()).then(cargar).catch(()=>{});
setInterval(()=>{if(PS.tech)cargar()},5*60*1000);
window.gestionRecargar=cargar;
})();
