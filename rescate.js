// Piporé Salvaje: pedidos de rescate de fauna en la ciudad de Corrientes y teléfonos útiles.
// Cualquiera avisa (sin cuenta); los técnicos reciben el aviso y lo siguen desde el modo guardaparque.
(function(){
const PS=window.PS;const {$,esc,uid,goTab}=PS;
const DEMO=/[?&]demo\b/.test(location.search);
const CIUDAD={lat:-27.4806,lon:-58.8341};
const SIT={herido:'Herido',atrapado:'Atrapado o enredado',en_peligro:'En peligro (calle, perros, gente)',cria:'Cría sola',suelto:'Suelto, sin peligro aparente',muerto:'Muerto',otro:'Otro'};
const ESTADO={pendiente:'Pendiente',en_camino:'En camino',rescatado:'Rescatado',no_encontrado:'No se encontró',descartado:'Descartado'};
let TEL=null,sit=null,pos=null,foto=null,mapa=null,marca=null;
const ICTEL='<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2c.3-.3.7-.4 1-.2 1.1.4 2.3.6 3.6.6.6 0 1 .4 1 1V20c0 .6-.4 1-1 1A17 17 0 0 1 3 4c0-.6.4-1 1-1h3.5c.6 0 1 .4 1 1 0 1.3.2 2.5.6 3.6.1.3 0 .7-.2 1l-2.3 2.2z"/></svg>';
const ICWA='<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm5.3 14.1c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .1-3.3-.8-2.8-1.1-4.6-4-4.7-4.2-.1-.2-1.1-1.5-1.1-2.9s.7-2 1-2.3c.2-.3.5-.3.7-.3h.5c.2 0 .4 0 .6.5l.8 2c.1.1.1.3 0 .5l-.3.5-.4.4c-.1.1-.3.3-.1.6.2.3.7 1.2 1.6 2 1.1 1 2 1.3 2.3 1.4.3.1.5.1.6-.1l.9-1.1c.2-.3.4-.2.7-.1l1.9.9c.3.1.5.2.5.3.1.2.1.7-.1 1.4z"/></svg>';

// ---------- Teléfonos útiles ----------
function telItem(c){const n=String(c.tel).replace(/[^\d+]/g,'');const wa=c.wa?'https://wa.me/'+(n.startsWith('+')?n.slice(1):'549'+n.replace(/^0/,'')):'';
 return `<div class="tel"><div class="tt"><b>${esc(c.n)}</b><span class="d">${esc(c.d||'')}</span><div class="num">${esc(c.ver||c.tel)}</div></div>${wa?`<a class="call wa" href="${esc(wa)}" target="_blank" rel="noopener" aria-label="WhatsApp a ${esc(c.n)}">${ICWA}</a>`:''}<a class="call" href="tel:${esc(n)}" aria-label="Llamar a ${esc(c.n)}">${ICTEL}</a></div>`}
function telBoxes(){if(!TEL)return;document.querySelectorAll('.telbox').forEach(b=>{b.innerHTML=`<h3>¿A quién llamar?</h3><p class="note" style="margin:0">Si ves un animal silvestre herido, en peligro, o un caso de caza o tráfico.</p><h4>Corrientes capital</h4>${TEL.capital.map(telItem).join('')}<h4>Resto de la provincia</h4>${TEL.provincia.map(telItem).join('')}<p class="note">Números de fuentes oficiales y de prensa, revisados en ${esc(TEL.actualizado)}. Si alguno cambió, avisanos.</p>`});
 const ag=TEL.capital[0];$('#resc-llamar').innerHTML=`<a href="tel:${esc(ag.tel)}">${ICTEL.replace('<svg','<svg width="18"')} Centro Aguará · ${esc(ag.ver)}</a><a class="alt" href="tel:911">Emergencias · 911</a>`}
fetch('contactos.json').then(r=>r.json()).then(d=>{TEL=d;telBoxes()}).catch(()=>{});

// ---------- Formulario público ----------
function chips(){$('#rescsit').innerHTML=Object.entries(SIT).map(([k,v])=>`<button type="button" data-s="${k}" aria-pressed="${sit===k}">${esc(v)}</button>`).join('')}
$('#rescsit').addEventListener('click',e=>{const b=e.target.closest('[data-s]');if(b){sit=b.dataset.s;chips()}});
function verPos(src){if(!pos)return;$('#rescpos').textContent=`${src} · ${pos.lat.toFixed(5)}, ${pos.lon.toFixed(5)}`;if(mapa&&window.L){if(!marca)marca=L.marker([pos.lat,pos.lon]).addTo(mapa);else marca.setLatLng([pos.lat,pos.lon])}}
function cargarLeaflet(){if(window.L)return Promise.resolve();return new Promise((res,rej)=>{const c=document.createElement('link');c.rel='stylesheet';c.href='https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';document.head.appendChild(c);const s=document.createElement('script');s.src='https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';s.onload=res;s.onerror=rej;document.head.appendChild(s)})}
function iniciarMapa(){if(mapa)return setTimeout(()=>mapa.invalidateSize(),60);cargarLeaflet().then(()=>{const el=$('#rescmap');el.innerHTML='';
 mapa=L.map(el,{zoomControl:true,attributionControl:true}).setView([CIUDAD.lat,CIUDAD.lon],13);
 L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© colaboradores de <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'}).addTo(mapa);
 mapa.on('click',e=>{pos={lat:e.latlng.lat,lon:e.latlng.lng,src:'Marcado en el mapa'};verPos('Marcado en el mapa')});
 if(pos){verPos(pos.src);mapa.setView([pos.lat,pos.lon],16)}}).catch(()=>{$('#rescmap').innerHTML='<p class="note">No se pudo cargar el mapa de la ciudad (¿sin internet?). Usá tu ubicación y escribí la calle o una referencia.</p>'})}
$('#rescgps').addEventListener('click',()=>{if(!('geolocation' in navigator)){$('#rescpos').textContent='Este celular no tiene GPS disponible.';return}$('#rescpos').textContent='Buscando tu ubicación…';
 navigator.geolocation.getCurrentPosition(p=>{pos={lat:p.coords.latitude,lon:p.coords.longitude,src:`GPS (±${Math.round(p.coords.accuracy)} m)`};verPos(pos.src);if(mapa)mapa.setView([pos.lat,pos.lon],17)},
 e=>{$('#rescpos').textContent=e.code===1?'No diste permiso de ubicación. Tocá el mapa donde está el animal.':'No se encontró la ubicación. Tocá el mapa donde está el animal.'},{enableHighAccuracy:true,timeout:15000,maximumAge:30000})});
async function achicar(f){try{const b=await createImageBitmap(f);const k=Math.min(1,1600/Math.max(b.width,b.height));const c=document.createElement('canvas');c.width=Math.round(b.width*k);c.height=Math.round(b.height*k);c.getContext('2d').drawImage(b,0,0,c.width,c.height);return await new Promise(r=>c.toBlob(r,'image/jpeg',.82))}catch(e){return null}}
$('#rescfoto').addEventListener('change',async e=>{const f=e.target.files[0];foto=f?await achicar(f):null});
const aguaraHTML=()=>{const a=TEL&&TEL.capital[0];return a?`<a class="btn" href="tel:${esc(a.tel)}">Llamar al Centro Aguará · ${esc(a.ver)}</a> <a class="btn ghost" href="tel:911">911</a>`:'<a class="btn" href="tel:911">Llamar al 911</a>'};
$('#rescform').addEventListener('submit',async e=>{e.preventDefault();const m=$('#rescmsg');
 if(!pos){m.innerHTML='<div class="resc-err">Marcá en el mapa dónde está el animal o tocá “Usar mi ubicación”.</div>';return}
 if(!sit){m.innerHTML='<div class="resc-err">Elegí cómo está el animal.</div>';return}
 const rec={lat:+pos.lat.toFixed(6),lon:+pos.lon.toFixed(6),lugar:$('#resclugar').value.trim().slice(0,200)||null,animal:$('#rescanimal').value.trim().slice(0,120)||null,situacion:sit,nota:$('#rescnota').value.trim().slice(0,1000)||null,contacto:$('#resctel').value.trim().slice(0,40)||null};
 if(DEMO||!PS.sb){m.innerHTML=`<div class="resc-ok"><b>Aviso de prueba</b>En la demostración el aviso no se envía. En la app real les llega a los técnicos en pocos minutos.</div>`;return}
 const btn=$('#rescenviar');btn.disabled=true;btn.textContent='Enviando…';
 try{if(foto){const path=`rescates/${new Date().toISOString().slice(0,7)}/${uid()}.jpg`;const up=await PS.sb.storage.from('fotos').upload(path,foto,{contentType:'image/jpeg'});if(!up.error)rec.foto=path}
  const{error}=await PS.sb.from('rescates').insert(rec);if(error)throw error;
  m.innerHTML=`<div class="resc-ok"><b>¡Aviso enviado!</b>Les llega a los técnicos en pocos minutos. Si el animal corre peligro, llamá también:<div class="acts" style="margin-top:10px;display:flex;gap:8px;flex-wrap:wrap">${aguaraHTML()}</div></div>`;
  $('#rescform').querySelectorAll('input:not([type=file]),textarea').forEach(i=>i.value='');$('#rescfoto').value='';foto=null;sit=null;chips()}
 catch(err){m.innerHTML=`<div class="resc-err"><b>No se pudo enviar el aviso.</b> Revisá la conexión y probá de nuevo, o llamá directamente:<div style="margin-top:10px;display:flex;gap:8px;flex-wrap:wrap">${aguaraHTML()}</div></div>`}
 finally{btn.disabled=false;btn.textContent='Enviar aviso a los técnicos'}});
function abrirResc(){goTab('resc');chips();iniciarMapa();telBoxes()}
$('#resccta').addEventListener('click',abrirResc);
window.abrirRescate=abrirResc;

// ---------- Para técnicos: lista de pedidos ----------
let RES=[];
const hace=t=>{const m=Math.round((Date.now()-new Date(t))/60000);return m<1?'recién':m<60?`hace ${m} min`:m<1440?`hace ${Math.round(m/60)} h`:new Date(t).toLocaleDateString('es-AR',{day:'numeric',month:'short'})};
function ejemplos(){const n=Date.now();return[{id:'d1',creado:new Date(n-6*60000).toISOString(),lat:-27.4642,lon:-58.8395,lugar:'Costanera y Bolívar, cerca del puente',animal:'Carpincho',situacion:'en_peligro',nota:'Está cruzando la avenida, hay mucho tránsito',contacto:'3794 000000',estado:'pendiente'},
 {id:'d2',creado:new Date(n-50*60000).toISOString(),lat:-27.4958,lon:-58.8102,lugar:'Barrio Laguna Seca, patio de una casa',animal:'Víbora o serpiente',situacion:'atrapado',nota:'Quedó en una red de pesca',contacto:null,estado:'en_camino'},
 {id:'d3',creado:new Date(n-26*3600000).toISOString(),lat:-27.4705,lon:-58.8251,lugar:'Plaza Cabral',animal:'Lechuza',situacion:'herido',nota:null,contacto:null,estado:'rescatado'}]}
async function rescCargar(){const card=$('#resccard');if(!card)return;const ok=(PS.sb&&PS.tech)||DEMO;card.hidden=!ok;if(!ok)return;
 if(PS.sb&&PS.tech){try{const r=await PS.sb.from('rescates').select('*').order('creado',{ascending:false}).limit(100);if(!r.error)RES=r.data||[]}catch(e){}}else RES=ejemplos();
 rescLista()}
function rescLista(){const L=$('#resclist');if(!L)return;const ab=RES.filter(r=>['pendiente','en_camino'].includes(r.estado)),ce=RES.filter(r=>!['pendiente','en_camino'].includes(r.estado)).slice(0,10);
 if(!RES.length){L.innerHTML='<p class="note">No hay pedidos de rescate.</p>';return}
 const it=r=>{const fu=r.foto&&PS.sb?PS.sb.storage.from('fotos').getPublicUrl(r.foto).data.publicUrl:'';const abierto=['pendiente','en_camino'].includes(r.estado);
  return `<div class="rg${abierto?'':' cerrado'}"><div class="rh"><b>${esc(r.animal||'Animal sin identificar')}</b><span class="sit">${esc(SIT[r.situacion]||r.situacion)}</span><span class="t">${hace(r.creado)}</span><span class="est">${esc(ESTADO[r.estado]||r.estado)}</span></div>
  ${r.lugar?`<div>${esc(r.lugar)}</div>`:''}${r.nota?`<div class="note" style="margin:2px 0 0">${esc(r.nota)}</div>`:''}${/^https:/.test(fu)?`<img src="${esc(fu)}" alt="Foto del aviso" loading="lazy">`:''}
  <div class="acts"><a class="btn" href="https://www.google.com/maps/dir/?api=1&destination=${r.lat},${r.lon}" target="_blank" rel="noopener">Cómo llegar</a>${r.contacto?`<a class="btn ghost" href="tel:${esc(String(r.contacto).replace(/[^\d+]/g,''))}">Llamar a quien avisó</a>`:''}
  ${abierto?`${r.estado==='pendiente'?`<button type="button" class="btn ghost" data-re="${esc(r.id)}" data-st="en_camino">Voy en camino</button>`:''}<button type="button" class="btn ghost" data-re="${esc(r.id)}" data-st="rescatado">Rescatado</button><button type="button" class="btn ghost" data-re="${esc(r.id)}" data-st="no_encontrado">No se encontró</button>`:''}</div></div>`};
 L.innerHTML=(ab.length?ab.map(it).join(''):'<p class="note">No hay pedidos abiertos.</p>')+(ce.length?`<h4 style="margin:14px 0 0">Últimos cerrados</h4>`+ce.map(it).join(''):'')}
document.addEventListener('click',async e=>{const b=e.target.closest('[data-re]');if(!b)return;const r=RES.find(x=>String(x.id)===b.dataset.re);if(!r)return;
 const st=b.dataset.st;if(PS.sb&&PS.tech&&!DEMO){b.disabled=true;const{error}=await PS.sb.from('rescates').update({estado:st,atendido_en:new Date().toISOString(),atendido_por:typeof PS.me==='string'?PS.me:(PS.me&&PS.me.id)||null}).eq('id',r.id);if(error){b.disabled=false;b.textContent='No se pudo, reintentá';return}}
 r.estado=st;rescLista()});
const prev=window.alAbrir;window.alAbrir=function(v){if(prev)prev(v);if(v==='gp')rescCargar();if(v==='resc'){chips();iniciarMapa()}};
setInterval(()=>{if(!$('#v-gp').hidden)rescCargar()},60000);
// Direcciones: #rescate abre el formulario; #rescates (desde una notificación) abre la lista de técnicos
const h=location.hash.slice(1);
if(h==='rescate')setTimeout(abrirResc,300);
if(h==='rescates')setTimeout(()=>{goTab('gp');rescCargar().then(()=>{const c=$('#resccard');if(c&&!c.hidden)c.scrollIntoView({behavior:'smooth',block:'start'})})},700);
})();
