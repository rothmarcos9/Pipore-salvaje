// Piporé Salvaje · Mi recorrido (trayecto GPS para cualquier persona) e imágenes satelitales.
// El trayecto queda solo en el celular: no se envía a ningún servidor.
// Se carga después de gestion.js y rescate.js.
(function(){
'use strict';
const PS=window.PS;const {$,esc,px,uid,W0,H0,apply,draw,MAPS,goTab}=PS;
const coma=(n,d)=>n.toFixed(d).replace('.',',');
const fmt=d=>new Date(d).toLocaleString('es-AR',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',hour12:false});
const metros=(a,b)=>{const r=Math.PI/180,x=Math.sin((b[1]-a[1])*r/2)**2+Math.cos(a[1]*r)*Math.cos(b[1]*r)*Math.sin((b[0]-a[0])*r/2)**2;return 12742000*Math.asin(Math.sqrt(x))};

// ================= Imágenes satelitales =================
// det: Esri World Imagery (alta resolución, no es del día) · dia: NASA VIIRS (una por día, 250 m) · vivo: NOAA GOES (cada 10 min, 1 km)
const GIBS='https://gibs.earthdata.nasa.gov/',CGOES='GOES-East_ABI_GeoColor',CVIIRS='VIIRS_NOAA20_CorrectedReflectance_TrueColor';
const ESRI='https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer';
const diaUTC=k=>new Date(Date.now()-k*864e5).toISOString().slice(0,10);
// El satélite pasa a primera hora de la tarde; la imagen de hoy está completa desde las 17 h de Argentina (20 UTC).
const diaMax=()=>diaUTC(new Date().getUTCHours()>=20?0:1);
const SAT={dia:diaMax(),goes:null,goesT:0};
async function horaGoes(){if(Date.now()-SAT.goesT<4*60e3)return SAT.goes;
 try{const r=await fetch(`${GIBS}wmts/epsg3857/best/1.0.0/${CGOES}/default/GoogleMapsCompatible_Level7/all/${diaUTC(1)}T00:00:00Z--${diaUTC(-1)}T00:00:00Z.xml`,{signal:AbortSignal.timeout(12000)});
  const t=(await r.text()).match(/\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ/g);if(t&&t.length){SAT.goes=t.sort().at(-1);SAT.goesT=Date.now()}}catch(e){}
 return SAT.goes}
const hace=t=>{const m=Math.round((Date.now()-new Date(t))/6e4);return m<90?`hace ${m} min`:`hace ${coma(m/60,1)} h`};
const diaTxt=d=>new Date(d+'T12:00:00').toLocaleDateString('es-AR',{weekday:'short',day:'numeric',month:'short'});
const INFO={
 det:()=>'Imagen de alta resolución (Esri). Se ven caminos, lagunas y montes, pero no es del día: puede tener varios años.',
 dia:()=>`Imagen de la NASA del <b>${esc(diaTxt(SAT.dia))}</b>. Hay una por día. Muestra nubes, humo y agua a escala de la provincia (250 m por píxel).`,
 vivo:()=>SAT.goes?`Satélite GOES, imagen de las <b>${esc(new Date(SAT.goes).toLocaleTimeString('es-AR',{hour:'2-digit',minute:'2-digit',hour12:false}))}</b> (${hace(SAT.goes)}). Se actualiza sola. Sirve para ver nubes y tormentas, no detalles del terreno (1 km por píxel).`:'Satélite GOES, última imagen disponible. Sirve para ver nubes y tormentas, no detalles del terreno.',
 calles:()=>'Mapa de calles y caminos (OpenStreetMap).'};
const CRED={det:'Imagen: Esri, Maxar, Earthstar Geographics y colaboradores',dia:'Imagen: NASA GIBS / VIIRS',vivo:'Imagen: NASA GIBS / NOAA GOES-East'};
const diaBar=c=>`<span class="satdia"><button type="button" ${c}="-1" aria-label="Día anterior">‹</button><button type="button" ${c}="1" aria-label="Día siguiente"${SAT.dia>=diaMax()?' disabled':''}>›</button></span>`;
function moverDia(k){const d=new Date(SAT.dia+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+k);const s=d.toISOString().slice(0,10);if(s<=diaMax())SAT.dia=s}

// ---------- Fondo satelital en los mapas de la provincia (SVG)
const B=[-59.712,-27.254],K=Math.cos(29*Math.PI/180);
function urlSVG(tipo,v,w,h){const bb=[B[0]+v.x/(K*100),B[1]-(v.y+v.h)/100,B[0]+(v.x+v.w)/(K*100),B[1]-v.y/100].map(n=>n.toFixed(5)).join(',');
 if(tipo==='det')return`${ESRI}/export?bbox=${bb}&bboxSR=4326&imageSR=4326&size=${w},${h}&format=jpg&f=image`;
 const t=tipo==='dia'?SAT.dia:SAT.goes;
 return`${GIBS}wms/epsg4326/best/wms.cgi?SERVICE=WMS&REQUEST=GetMap&VERSION=1.1.1&LAYERS=${tipo==='dia'?CVIIRS:CGOES}&SRS=EPSG:4326&BBOX=${bb}&WIDTH=${w}&HEIGHT=${h}&FORMAT=${tipo==='dia'?'image/jpeg':'image/png'}${t?'&TIME='+t:''}`}
function pintarSat(st){const g=st.svg.querySelector('.sat');if(!g)return;const tipo=st.lay.sat;if(!tipo){g.innerHTML='';st.satU='';return}
 const r=st.svg.getBoundingClientRect();if(!r.width)return;
 const v={...st.vb},e=Math.min(1400/r.width,Math.min(2,devicePixelRatio||1)),w=Math.round(r.width*e),h=Math.round(w*v.h/v.w),u=urlSVG(tipo,v,w,h);
 if(u===st.satU)return;st.satU=u;const im=new Image();
 im.onload=()=>{if(st.satU!==u)return;g.innerHTML=`<image href="${esc(u)}" x="${v.x}" y="${v.y}" width="${v.w}" height="${v.h}" preserveAspectRatio="none"/>`;satInfo(st)};
 im.onerror=()=>{if(st.satU!==u)return;st.satU='';satInfo(st,'No se pudo cargar la imagen satelital. Revisá la conexión.')};
 satInfo(st,'Cargando imagen satelital…');im.src=u}
window.satMover=st=>{if(!st.lay.sat)return;clearTimeout(st.satTm);st.satTm=setTimeout(()=>pintarSat(st),350)};
function satInfo(st,t){const n=st.satN;if(!n)return;n.hidden=!st.lay.sat;if(!st.lay.sat)return;n.innerHTML=(t?esc(t):INFO[st.lay.sat]()+` <span class="satcred">${esc(CRED[st.lay.sat])}</span>`)+(st.lay.sat==='dia'?diaBar('data-satd'):'')}
async function ponerSat(st,tipo){st.lay.sat=tipo;st.svg.classList.toggle('consat',!!tipo);satInfo(st,tipo?'Cargando imagen satelital…':'');if(tipo==='vivo')await horaGoes();if(st.lay.sat!==tipo)return;draw(Object.keys(MAPS).find(k=>MAPS[k]===st));st.satU='';pintarSat(st)}
for(const st of Object.values(MAPS)){const ctl=st.svg.parentNode.querySelector('.mapctl');if(!ctl)continue;
 const lb=document.createElement('label');lb.className='satsel';lb.innerHTML='Fondo <select aria-label="Fondo del mapa"><option value="">Mapa oficial</option><option value="det">Satélite en detalle</option><option value="dia">Satélite del día</option><option value="vivo">Satélite casi en vivo</option></select>';
 ctl.insertBefore(lb,ctl.firstChild);const n=document.createElement('p');n.className='note satn';n.hidden=true;st.svg.after(n);st.satN=n;
 lb.firstElementChild.addEventListener('change',e=>{e.stopPropagation();ponerSat(st,e.target.value)});
 n.addEventListener('click',e=>{const b=e.target.closest('[data-satd]');if(b){moverDia(+b.dataset.satd);pintarSat(st)}})}
// La imagen casi en vivo se renueva sola
setInterval(async()=>{if(document.visibilityState!=='visible'||!navigator.onLine)return;const hay=Object.values(MAPS).filter(s=>s.lay.sat==='vivo'&&s.svg.getBoundingClientRect().width);const mio=base==='vivo'&&mapa&&!$('#v-rec').hidden;if(!hay.length&&!mio)return;await horaGoes();hay.forEach(pintarSat);if(mio)ponerBase('vivo',true)},5*60e3);

// ================= Mi recorrido =================
const DB=new Promise((res,rej)=>{const r=indexedDB.open('pipore-recorridos',1);r.onupgradeneeded=()=>r.result.createObjectStore('rec',{keyPath:'id'});r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)});DB.catch(()=>{});
const tx=async(m,fn)=>{const d=await DB;return new Promise((res,rej)=>{const t=d.transaction('rec',m),o=fn(t.objectStore('rec'));t.oncomplete=()=>res(o.result);t.onerror=t.onabort=()=>rej(t.error)})};
let ACT=null,GUARD=[],viendo=null,watch=null,wake=null,ult=null,gpsErr='';
try{ACT=JSON.parse(localStorage.getItem('ps-mirecorrido')||'null')}catch(e){}
function guardarAct(){try{ACT?localStorage.setItem('ps-mirecorrido',JSON.stringify(ACT)):localStorage.removeItem('ps-mirecorrido')}catch(e){aviso('El celular se quedó sin espacio: finalizá el recorrido para no perderlo.')}}
// Punto: [lon, lat, segundos, corte]. corte=1 empieza un tramo nuevo (hubo pausa o el celular dejó de grabar)
function tramos(pts){const T=[];for(const p of pts){if(!T.length||p[3])T.push([]);T.at(-1).push(p)}return T}
const largo=pts=>{let s=0;for(let i=1;i<pts.length;i++)if(!pts[i][3])s+=metros(pts[i-1],pts[i]);return s/1000};
const seg=r=>Math.max(0,((r.fin?new Date(r.fin):r.pausa?new Date(r.pausa):Date.now())-new Date(r.inicio))/1000-(r.pausado||0));
const dur=s=>{const m=Math.floor(s/60);return m<60?`${m} min`:`${Math.floor(m/60)} h ${m%60} min`};

function punto(p){const c=p.coords,q=[+c.longitude.toFixed(6),+c.latitude.toFixed(6),Math.round(p.timestamp/1000)];gpsErr='';ult={q,acc:Math.round(c.accuracy)};
 if(ACT&&!ACT.pausa&&c.accuracy<=50){const l=ACT.pts.at(-1);
  if(!l||ACT.corte){if(l)q.push(1);ACT.corte=false;ACT.pts.push(q);guardarAct()}
  else{const d=metros(l,q),dt=q[2]-l[2];
   // ignora el temblor del GPS estando quieto y los saltos imposibles (más de 200 km/h)
   if(dt>0&&d>=Math.max(8,Math.min(25,c.accuracy*.7))&&d/dt<56){if(dt>300&&d>250)q.push(1);ACT.pts.push(q);guardarAct()}}}
 pintar();estado()}
async function pantalla(){if(ACT&&!ACT.pausa&&navigator.wakeLock&&!wake&&document.visibilityState==='visible')try{wake=await navigator.wakeLock.request('screen');wake.addEventListener('release',()=>{wake=null})}catch(e){}}
function seguir(){if(!navigator.geolocation){gpsErr='Este celular no tiene GPS disponible.';estado();return}
 if(watch==null)watch=navigator.geolocation.watchPosition(punto,e=>{gpsErr=e.code===1?'La app no tiene permiso de ubicación. Activalo en los ajustes del navegador para este sitio.':'Sin señal de GPS por ahora. Probá a cielo abierto.';if(e.code===1&&watch!=null){navigator.geolocation.clearWatch(watch);watch=null}estado()},{enableHighAccuracy:true,maximumAge:2000,timeout:30000});
 pantalla()}
function soltar(){if(watch!=null)navigator.geolocation.clearWatch(watch);watch=null;if(wake){wake.release().catch(()=>{});wake=null}}
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'){pantalla();estado()}});

function iniciar(){viendo=null;ACT={id:uid(),inicio:new Date().toISOString(),pts:[],animales:[],pausado:0};guardarAct();seguido=true;seguir();pintar();estado();lista();if(navigator.storage&&navigator.storage.persist)navigator.storage.persist().catch(()=>{})}
function pausar(){if(!ACT)return;if(ACT.pausa){ACT.pausado+=(Date.now()-new Date(ACT.pausa))/1000;ACT.pausa=null;ACT.corte=true;guardarAct();seguir()}else{ACT.pausa=new Date().toISOString();guardarAct();soltar()}estado()}
async function finalizar(){if(!ACT)return;
 if(ACT.pts.length<2&&!ACT.animales.length){if(!confirm('Todavía no hay trayecto grabado. ¿Descartar este recorrido?'))return;soltar();ACT=null;guardarAct();pintar();estado();return}
 if(ACT.pausa){ACT.pausado+=(Date.now()-new Date(ACT.pausa))/1000;ACT.pausa=null}
 const m=ACT.pts[Math.floor(ACT.pts.length/2)],a=m&&PS.CAP?PS.apAt(m[0],m[1]):null;
 const r={id:ACT.id,inicio:ACT.inicio,fin:new Date().toISOString(),pausado:Math.round(ACT.pausado),pts:ACT.pts,animales:ACT.animales,km:+largo(ACT.pts).toFixed(3),lugar:a?`${a[1]} ${a[0]}`:m&&PS.CAP?PS.ecoOf(m[0],m[1])||'':''};
 try{await tx('readwrite',s=>s.put(r))}catch(e){aviso('No se pudo guardar el recorrido. No cierres la app y probá de nuevo.');return}
 soltar();ACT=null;guardarAct();await cargar();ver(r.id);aviso(`Recorrido guardado: ${coma(r.km,2)} km en ${dur(seg(r))}.`)}
async function cargar(){try{GUARD=(await tx('readonly',s=>s.getAll())).sort((a,b)=>b.inicio.localeCompare(a.inicio))}catch(e){GUARD=[]}if(!GUARD.length&&/[?&]demo\b/.test(location.search))GUARD=[ejemplo()];lista()}
// Solo en el modo demostración (?demo), cuando no hay recorridos propios
function ejemplo(){const C=[[-57.18945,-28.54096],[-57.19368,-28.53592],[-57.19731,-28.53067],[-57.19973,-28.52542],[-57.2013,-28.52017],[-57.2007,-28.51544],[-57.19707,-28.51198],[-57.19223,-28.51303],[-57.19078,-28.51807],[-57.19247,-28.52332]],t0=Math.round(Date.now()/1000)-93600,pts=[],n=C.length;
 for(let i=0;i<n-1;i++)for(let k=0;k<12;k++){const u=k/12,p=j=>C[Math.max(0,Math.min(n-1,j))],h=q=>.5*(2*p(i)[q]+(p(i+1)[q]-p(i-1)[q])*u+(2*p(i-1)[q]-5*p(i)[q]+4*p(i+1)[q]-p(i+2)[q])*u*u+(3*p(i)[q]-p(i-1)[q]-3*p(i+1)[q]+p(i+2)[q])*u**3);pts.push([+h(0).toFixed(6),+h(1).toFixed(6),t0+pts.length*45])}
 const an=(c,e,i)=>({comun:c,especie:e,lon:pts[i][0],lat:pts[i][1],fecha:new Date(pts[i][2]*1000).toISOString()});
 return{id:'ejemplo',nombre:'Laguna Iberá (ejemplo)',inicio:new Date(t0*1000).toISOString(),fin:new Date(pts.at(-1)[2]*1000).toISOString(),pausado:0,pts,km:+largo(pts).toFixed(3),lugar:'Laguna Iberá',animales:[an('Carpincho','Hydrochoerus hydrochaeris',28),an('Chajá','Chauna torquata',50)]}}
// Los animales registrados mientras se graba quedan marcados en el trayecto
addEventListener('ps-registro',e=>{if(!ACT)return;const r=e.detail;ACT.animales.push({comun:r.comun||r.especie||'Animal',especie:r.especie||'',lat:r.lat,lon:r.lon,fecha:r.fecha,prot:!!r.protegida});guardarAct();pintar();estado()});

// ---------- Mapa
let mapa=null,capa=null,gTray=null,yo=null,base='det',seguido=true;
try{const b=localStorage.getItem('ps-fondo');if(INFO[b])base=b}catch(e){}
function leaflet(){if(window.L)return Promise.resolve();return window.cargarLeaflet()}
async function abrirMapa(){if(mapa){mapa.invalidateSize();pintar();return}
 try{await leaflet()}catch(e){$('#recmap').innerHTML='<p class="note" style="padding:12px">No se pudo cargar el mapa. El trayecto se graba igual.</p>';return}
 if(mapa)return;$('#recmap').innerHTML='';mapa=L.map('recmap',{zoomSnap:.5}).setView([-28.6,-57.8],7);
 mapa.createPane('ctes').style.zIndex=150;mapa.on('dragstart',()=>{seguido=false;$('#reccentro').hidden=false});
 // mapa oficial guardado en la app: se ve donde no hay imagen, por ejemplo sin señal
 const t=setInterval(()=>{if(!PS.CAP)return;clearInterval(t);const re=L.canvas({pane:'ctes'}),o=(g,s)=>L.geoJSON(g,{pane:'ctes',renderer:re,interactive:false,style:s}).addTo(mapa);
  o(PS.CAP.prov,{color:'#5a3815',weight:1.5,fillColor:'#efe7d2',fillOpacity:1});PS.CAP.ap.forEach(a=>o(a[2],{color:'#2e7d4f',weight:1,fillOpacity:.12}));PS.CAP.rioarea.concat(PS.CAP.agua).forEach(a=>o(a[1],{stroke:false,fillColor:'#5b9fc4',fillOpacity:.7}));PS.CAP.rios.forEach(a=>o(a[1],{color:'#5b9fc4',weight:1}))},300);
 gTray=L.layerGroup().addTo(mapa);await ponerBase(base,true);pintar();encuadrar()}
async function ponerBase(b,q){base=b;try{localStorage.setItem('ps-fondo',b)}catch(e){}
 document.querySelectorAll('#recfondo [data-b]').forEach(x=>x.setAttribute('aria-pressed',x.dataset.b===b));
 if(b==='vivo')await horaGoes();if(base!==b)return;
 $('#recfinfo').innerHTML=INFO[b]()+(b==='dia'?diaBar('data-recd'):'');if(!mapa)return;
 const C={det:[`${ESRI}/tile/{z}/{y}/{x}`,{maxNativeZoom:17,maxZoom:19,attribution:'Esri, Maxar, Earthstar Geographics'}],
  calles:['https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© colaboradores de <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'}],
  dia:[`${GIBS}wmts/epsg3857/best/${CVIIRS}/default/${SAT.dia}/GoogleMapsCompatible_Level9/{z}/{y}/{x}.jpg`,{maxNativeZoom:9,maxZoom:11,attribution:'NASA GIBS / VIIRS'}],
  vivo:[`${GIBS}wmts/epsg3857/best/${CGOES}/default/${SAT.goes||'default'}/GoogleMapsCompatible_Level7/{z}/{y}/{x}.png`,{maxNativeZoom:7,maxZoom:9,attribution:'NASA GIBS / NOAA GOES'}]}[b];
 const vieja=capa,cerca=mapa.getZoom();if(vieja)mapa.removeLayer(vieja);mapa.setMaxZoom(C[1].maxZoom);capa=L.tileLayer(C[0],C[1]).addTo(mapa);
 if(!q){if(b==='dia'||b==='vivo'){if(cerca>8)mapa.setView([-28.8,-57.7],7)}else if(cerca<=11)encuadrar()}}
const actual=()=>viendo?GUARD.find(r=>r.id===viendo):ACT;
function pintar(){if(!mapa||!gTray)return;gTray.clearLayers();const r=actual();
 if(r){const T=tramos(r.pts),ll=t=>t.map(p=>[p[1],p[0]]);
  T.forEach((t,i)=>{if(i)L.polyline([ll(T[i-1]).at(-1),ll(t)[0]],{color:'#fff',weight:2,dashArray:'4 7',interactive:false}).addTo(gTray);
   L.polyline(ll(t),{color:'#2a1a0c',weight:8,opacity:.65,interactive:false}).addTo(gTray);L.polyline(ll(t),{color:'#f2b705',weight:4.5,interactive:false}).addTo(gTray)});
  const m=(p,c,n)=>L.circleMarker([p[1],p[0]],{radius:7,color:'#fff',weight:2.5,fillColor:c,fillOpacity:1}).bindTooltip(n).addTo(gTray);
  if(r.pts.length){m(r.pts[0],'#1f8f4e','Inicio');if(viendo)m(r.pts.at(-1),'#b5361c','Fin')}
  (r.animales||[]).forEach(a=>L.circleMarker([a.lat,a.lon],{radius:8,color:'#fff',weight:2.5,fillColor:'#c2410c',fillOpacity:1}).bindTooltip(esc(a.comun),{permanent:r.animales.length<9,direction:'top',offset:[0,-8]}).addTo(gTray))}
 if(!viendo&&ult){const p=[ult.q[1],ult.q[0]];L.circle(p,{radius:ult.acc,color:'#1a73e8',weight:1,fillOpacity:.12,interactive:false}).addTo(gTray);L.circleMarker(p,{radius:7,color:'#fff',weight:3,fillColor:'#1a73e8',fillOpacity:1}).bindTooltip('Estás acá').addTo(gTray);
  if(seguido&&ACT&&base!=='vivo'&&base!=='dia')mapa.setView(p,Math.max(mapa.getZoom(),15),{animate:false})}}
function encuadrar(){if(!mapa)return;const r=actual(),P=r?r.pts.map(p=>[p[1],p[0]]):[];if(viendo&&P.length>1)mapa.fitBounds(P,{padding:[28,28],maxZoom:17});else if(ult)mapa.setView([ult.q[1],ult.q[0]],Math.min(16,mapa.getMaxZoom()));else if(P.length)mapa.setView(P.at(-1),15)}

// ---------- Pantalla
function aviso(t){const m=$('#recmsg');m.textContent=t;m.hidden=false;clearTimeout(aviso.t);aviso.t=setTimeout(()=>{m.hidden=true},9000)}
const cifras=r=>{const k=r.fin?r.km:largo(r.pts),s=seg(r);return`<div class="kpis kpis-sm"><div><b>${coma(k,2)} km</b><span>recorridos</span></div><div><b>${dur(s)}</b><span>duración</span></div><div><b>${(r.animales||[]).length}</b><span>animales</span></div></div>`};
function estado(){const p=$('#recpill');p.hidden=!ACT||!$('#v-rec').hidden;if(ACT){p.classList.toggle('pau',!!ACT.pausa);p.querySelector('span').textContent=`${ACT.pausa?'En pausa':'Grabando'} · ${coma(largo(ACT.pts),2)} km`}
 if($('#v-rec').hidden)return;const i=$('#recest'),r=viendo&&actual();
 $('#recini').hidden=!!ACT||!!r;$('#recacc').hidden=!ACT||!!r;$('#recver').hidden=!r;
 if(r){i.innerHTML=`<h3 class="sub" style="margin-top:0">${esc(r.nombre||r.lugar||'Recorrido')}</h3><p class="note" style="margin:0">${esc(fmt(r.inicio))}</p>${cifras(r)}`;return}
 if(!ACT){i.innerHTML=gpsErr?`<p class="warn">${esc(gpsErr)}</p>`:'';return}
 $('#recpausa').textContent=ACT.pausa?'Seguir grabando':'Pausar';
 i.innerHTML=cifras(ACT)+(gpsErr?`<p class="warn">${esc(gpsErr)}</p>`:`<p class="note">${ACT.pausa?'En pausa: no se graba el trayecto.':ult?ult.acc>50?`Señal de GPS débil (±${ult.acc} m): espero una mejor para grabar.`:`GPS activo, precisión ±${ult.acc} m.`:'Esperando señal de GPS…'}</p>`)+(ACT.pausa?'':'<p class="note"><b>Dejá la app abierta y la pantalla prendida.</b> Si bloqueás el celular o pasás a otra app, se deja de grabar hasta que vuelvas.</p>')}
function lista(){const l=$('#reclista');if(!l)return;l.innerHTML=GUARD.length?GUARD.map(r=>`<button type="button" class="recit" data-ver="${esc(r.id)}" aria-pressed="${r.id===viendo}"><b>${esc(r.nombre||r.lugar||'Recorrido')}</b><span>${esc(fmt(r.inicio))} · ${coma(r.km,2)} km · ${dur(seg(r))}${r.animales.length?` · ${r.animales.length} ${r.animales.length===1?'animal':'animales'}`:''}</span></button>`).join(''):'<p class="note">Todavía no guardaste ningún recorrido.</p>'}
function ver(id){viendo=id;estado();lista();if(base==='dia'||base==='vivo')ponerBase('det',true);pintar();encuadrar();$('#recmap').scrollIntoView({behavior:'smooth',block:'center'})}

// ---------- Descargas
const nomArch=r=>'recorrido-'+new Date(r.inicio).toLocaleString('sv-SE').slice(0,16).replace(/[ :]/g,'-');
function bajar(t,n,m){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([t],{type:m}));a.download=n;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),4000)}
function gpx(r){const f=s=>new Date(s*1000).toISOString();return`<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="Piporé Salvaje" xmlns="http://www.topografix.com/GPX/1/1">\n${r.animales.map(a=>`<wpt lat="${a.lat}" lon="${a.lon}"><name>${esc(a.comun)}</name><desc>${esc(a.especie)}</desc></wpt>`).join('\n')}\n<trk><name>${esc(r.nombre||r.lugar||'Recorrido')}</name>\n${tramos(r.pts).map(t=>`<trkseg>${t.map(p=>`<trkpt lat="${p[1]}" lon="${p[0]}"><time>${f(p[2])}</time></trkpt>`).join('')}</trkseg>`).join('\n')}\n</trk>\n</gpx>`}
function geo(r){const F=tramos(r.pts).filter(t=>t.length>1).map(t=>({type:'Feature',geometry:{type:'LineString',coordinates:t.map(p=>[p[0],p[1]])},properties:{tipo:'trayecto',nombre:r.nombre||r.lugar,inicio:r.inicio,fin:r.fin,km:r.km}}));
 r.animales.forEach(a=>F.push({type:'Feature',geometry:{type:'Point',coordinates:[a.lon,a.lat]},properties:{tipo:'animal',comun:a.comun,especie:a.especie,fecha:a.fecha}}));return JSON.stringify({type:'FeatureCollection',features:F})}

$('#recini').addEventListener('click',iniciar);$('#recpausa').addEventListener('click',pausar);$('#recfin').addEventListener('click',finalizar);
$('#recanimal').addEventListener('click',()=>{goTab('reg');window.abrirWz(0)});
$('#reccentro').addEventListener('click',()=>{seguido=true;$('#reccentro').hidden=true;encuadrar()});
$('#recfondo').addEventListener('click',e=>{const b=e.target.closest('[data-b]');if(b)ponerBase(b.dataset.b)});
$('#recfinfo').addEventListener('click',e=>{const b=e.target.closest('[data-recd]');if(b){moverDia(+b.dataset.recd);ponerBase('dia',true)}});
$('#reclista').addEventListener('click',e=>{const b=e.target.closest('[data-ver]');if(b)ver(b.dataset.ver)});
$('#recver').addEventListener('click',async e=>{const b=e.target.closest('[data-r]'),r=actual();if(!b||!r)return;const a=b.dataset.r;
 if(a==='comp')window.compartirRecorrido(r);else if(a==='gpx')bajar(gpx(r),nomArch(r)+'.gpx','application/gpx+xml');else if(a==='geo')bajar(geo(r),nomArch(r)+'.geojson','application/geo+json');
 else if(a==='nom'){const n=prompt('Nombre del recorrido',r.nombre||r.lugar||'');if(n!=null){r.nombre=n.trim().slice(0,80);await tx('readwrite',s=>s.put(r));lista();estado()}}
 else if(a==='del'){if(confirm('¿Borrar este recorrido del celular? No se puede recuperar.')){await tx('readwrite',s=>s.delete(r.id));viendo=null;await cargar();pintar();estado()}}
 else{viendo=null;seguido=true;lista();estado();pintar();encuadrar()}});
$('#recpill').addEventListener('click',()=>{viendo=null;goTab('rec')});
document.querySelectorAll('[data-irrec]').forEach(b=>b.addEventListener('click',()=>goTab('rec')));
const prev=window.alAbrir;window.alAbrir=v=>{if(prev)prev(v);if(v==='rec'){lista();abrirMapa()}estado();const st={mapa:'b',gp:'g'}[v];if(st&&MAPS[st])setTimeout(()=>window.satMover(MAPS[st]),60)};
setInterval(()=>{if(ACT)estado()},15000);
if(ACT){if(!ACT.pausa){ACT.corte=ACT.pts.length>0;seguir()}estado()}
cargar();
if(location.hash==='#rec')setTimeout(()=>goTab('rec'),400);
})();
