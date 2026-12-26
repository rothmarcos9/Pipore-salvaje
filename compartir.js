// Piporé Salvaje · Compartir un registro o un recorrido como imagen o como video.
// Todo se arma en el celular. La ubicación de especies protegidas nunca aparece en lo que se comparte.
(function(){
'use strict';
const PS=window.PS,{$,esc}=PS,W=1080,H=1920,ORO='#f2b705';
const coma=(n,d)=>n.toFixed(d).replace('.',',');
const TIT='"Barlow Condensed",sans-serif',TXT='Barlow,sans-serif',URLAPP='rothmarcos9.github.io/Pipore-salvaje';
const cargarImg=(u,cors)=>new Promise((ok,no)=>{const i=new Image();if(cors)i.crossOrigin='anonymous';const t=setTimeout(()=>no(new Error('demora')),15000);i.onload=()=>{clearTimeout(t);ok(i)};i.onerror=()=>{clearTimeout(t);no(new Error('imagen'))};i.src=u});
const lienzo=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c};
const suave=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)};
const fechaL=f=>new Date(f).toLocaleDateString('es-AR',{day:'numeric',month:'long',year:'numeric'});

// ---------- dibujo
function texto(c,t,x,y,f,col,max,al='left'){c.font=f;c.fillStyle=col;c.textAlign=al;c.textBaseline='alphabetic';
 if(max&&c.measureText(t).width>max){let s=parseFloat(f.match(/(\d+)px/)[1]);const k=max/c.measureText(t).width;s=Math.floor(s*k);c.font=f.replace(/\d+px/,s+'px')}c.fillText(t,x,y)}
function renglones(c,t,f,max,n){c.font=f;const L=[''];for(const p of String(t).split(/\s+/)){const q=(L.at(-1)+' '+p).trim();if(c.measureText(q).width>max&&L.at(-1))L.push(p);else L[L.length-1]=q}
 if(L.length>n){L.length=n;let u=L[n-1];while(c.measureText(u+'…').width>max&&u)u=u.slice(0,-1);L[n-1]=u+'…'}return L}
function velos(c,arriba,abajo){let g=c.createLinearGradient(0,0,0,arriba);g.addColorStop(0,'rgba(24,14,5,.85)');g.addColorStop(1,'rgba(24,14,5,0)');c.fillStyle=g;c.fillRect(0,0,W,arriba);
 g=c.createLinearGradient(0,H-abajo,0,H);g.addColorStop(0,'rgba(24,14,5,0)');g.addColorStop(.42,'rgba(24,14,5,.86)');g.addColorStop(1,'rgba(24,14,5,.97)');c.fillStyle=g;c.fillRect(0,H-abajo,W,abajo)}
function marca(c,logo){c.drawImage(logo,64,130,112,112);texto(c,'Piporé Salvaje',200,192,`700 66px ${TIT}`,'#fff');texto(c,'Huellas de la fauna correntina',202,234,`500 32px ${TXT}`,'#f3e6d0')}
function pie(c,cred){texto(c,URLAPP,W/2,H-118,`600 34px ${TXT}`,ORO,W-128,'center');if(cred)texto(c,cred,W/2,H-74,`400 23px ${TXT}`,'rgba(255,255,255,.75)',W-100,'center')}

// ---------- recorrido
const metros=(a,b)=>{const r=Math.PI/180,x=Math.sin((b[1]-a[1])*r/2)**2+Math.cos(a[1]*r)*Math.cos(b[1]*r)*Math.sin((b[0]-a[0])*r/2)**2;return 12742000*Math.asin(Math.sqrt(x))};
const merc=(lo,la)=>[lo*20037508.342789/180,Math.log(Math.tan((90+la)*Math.PI/360))/Math.PI*20037508.342789];
const oculta=a=>!a.especie||a.prot||PS.protegida(a.especie);
function acumulado(pts){let s=0;return pts.map((p,i)=>{if(i&&!p[3])s+=metros(pts[i-1],p);return s})}
function recortar(pts,m){const A=acumulado(pts),t=A.at(-1),r=pts.filter((p,i)=>A[i]>=m&&A[i]<=t-m);return r.length>1?r:pts}
async function fondoMapa(ex){const u=`https://services.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/export?bbox=${ex.map(n=>n.toFixed(1)).join(',')}&bboxSR=3857&imageSR=3857&size=${W},${H}&format=jpg&f=image`;
 if(navigator.onLine)try{const im=await cargarImg(u,true);const p=lienzo(1,1).getContext('2d');p.drawImage(im,0,0,1,1);p.getImageData(0,0,1,1);return{im,cred:'Imagen satelital: Esri, Maxar, Earthstar Geographics y colaboradores'}}catch(e){}
 // sin conexión: el mapa oficial guardado en la app
 const cv=lienzo(W,H),c=cv.getContext('2d'),q=p=>{const m=merc(p[0],p[1]);return[(m[0]-ex[0])/(ex[2]-ex[0])*W,(ex[3]-m[1])/(ex[3]-ex[1])*H]};c.fillStyle='#d9ceb4';c.fillRect(0,0,W,H);
 const lin=l=>l.forEach((p,i)=>{const[x,y]=q(p);i?c.lineTo(x,y):c.moveTo(x,y)});
 const geo=g=>{if(!g)return;if(g.type==='Polygon')g.coordinates.forEach(lin);else if(g.type==='MultiPolygon')g.coordinates.flat().forEach(lin);else if(g.type==='LineString')lin(g.coordinates);else if(g.type==='MultiLineString')g.coordinates.forEach(lin);else if(g.type==='GeometryCollection')g.geometries.forEach(geo)};
 const C=PS.CAP;if(C){const CE={'Esteros del Iberá':'#8fb98f','Chaco Húmedo':'#7f9f68','Campos y Malezales':'#c9bd76','Espinal':'#bd9f6a','Delta e Islas del Paraná':'#86b3a8'};
  for(const[n,g]of C.eco){c.beginPath();geo(g);c.fillStyle=CE[n]||'#cbbf9f';c.fill('evenodd')}
  c.fillStyle='#5b9fc4';for(const[,g]of (C.rioarea||[]).concat(C.agua)){c.beginPath();geo(g);c.fill('evenodd')}c.strokeStyle='#5b9fc4';c.lineWidth=4;for(const[,g]of C.rios){c.beginPath();geo(g);c.stroke()}}
 return{im:cv,cred:'Mapa: IGN y Ministerio de Ambiente (IDE Ambiental)'}}
async function escenaRecorrido(r,op){
 const pts=op.puntas?recortar(r.pts,200):r.pts,M=pts.map(p=>merc(p[0],p[1])),an=r.animales||[],vis=an.filter(a=>!oculta(a)),n=an.length;
 let[x0,y0,x1,y1]=[Infinity,Infinity,-Infinity,-Infinity];for(const[x,y]of M){x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y)}
 // el trayecto entra en la franja del medio, entre el título y los datos
 const Z={x:130,y:330,w:W-260,h:860},k=Math.max((x1-x0)/Z.w,(y1-y0)/Z.h,1.1),cx=(x0+x1)/2,cy=(y0+y1)/2,ex0=cx-(Z.x+Z.w/2)*k,ey1=cy+(Z.y+Z.h/2)*k;
 const ex=[ex0,ey1-H*k,ex0+W*k,ey1],F=await fondoMapa(ex),P=M.map(([x,y])=>[(x-ex0)/k,(ey1-y)/k]),A=acumulado(pts),T=A.at(-1)||1;
 // en qué parte del trayecto aparece cada animal
 const V=vis.map(a=>{const m=merc(a.lon,a.lat);let b=0,d=1e12;pts.forEach((p,i)=>{const q=metros(p,[a.lon,a.lat]);if(q<d){d=q;b=i}});return{n:a.comun,x:(m[0]-ex0)/k,y:(ey1-m[1])/k,f:A[b]/T,ok:d<2000}}).filter(a=>a.ok);
 const min=Math.max(0,Math.round(((new Date(r.fin)-new Date(r.inicio))/1000-(r.pausado||0))/60)),nom=r.nombre||r.lugar||'Mi recorrido',logo=op.logo;
 const nombres=[...new Set(vis.map(a=>a.comun))],prot=n-vis.length;
 const resu=[nombres.join(' · '),prot?`${prot} ${prot===1?'registro':'registros'} con ubicación reservada`:''].filter(Boolean).join(' · ');
 return{dur:9000,nombre:'recorrido',texto:`Mi recorrido por ${nom}: ${coma(r.km,1)} km${n?` y ${n} ${n===1?'animal registrado':'animales registrados'}`:''} con Piporé Salvaje. https://${URLAPP}/`,
 dibujar(c,t){const f=suave((t-.08)/.67),dist=f*T;c.drawImage(F.im,0,0,W,H);velos(c,420,980);
  let fin=0;while(fin<P.length-1&&A[fin+1]<=dist)fin++;let punta=P[fin];if(fin<P.length-1&&!pts[fin+1][3]&&A[fin+1]>A[fin]){const q=(dist-A[fin])/(A[fin+1]-A[fin]);punta=[P[fin][0]+(P[fin+1][0]-P[fin][0])*q,P[fin][1]+(P[fin+1][1]-P[fin][1])*q]}
  c.lineJoin=c.lineCap='round';for(const[w,s]of[[20,'rgba(24,14,5,.7)'],[11,ORO]]){c.beginPath();for(let i=0;i<=fin;i++)!i||pts[i][3]?c.moveTo(...P[i]):c.lineTo(...P[i]);if(punta!==P[fin])c.lineTo(...punta);c.lineWidth=w;c.strokeStyle=s;c.stroke()}
  const pt=(x,y,r0,col)=>{c.beginPath();c.arc(x,y,r0,0,7);c.fillStyle=col;c.fill();c.lineWidth=6;c.strokeStyle='#fff';c.stroke()};
  pt(...P[0],15,'#1f8f4e');pt(...punta,f>=1?15:19,f>=1?'#b5361c':ORO);
  const cajas=[];for(const a of V){const s=suave((f-a.f)*14+(f>=1?1:0));if(s<=0)continue;pt(a.x,a.y,17*s,'#c2410c');c.font=`700 38px ${TIT}`;const w=c.measureText(a.n).width+36,x=Math.max(24,Math.min(W-w-24,a.x-w/2)),y=a.y-88;
   if(cajas.some(b=>x<b[0]+b[2]&&x+w>b[0]&&Math.abs(y-b[1])<60))continue;cajas.push([x,y,w]);c.globalAlpha=s;c.beginPath();c.roundRect(x,y,w,56,14);c.fillStyle='rgba(24,14,5,.88)';c.fill();texto(c,a.n,x+18,y+41,`700 38px ${TIT}`,'#fff');c.globalAlpha=1}
  marca(c,logo);
  const L=renglones(c,nom,`700 84px ${TIT}`,W-128,2);let y=1400-(L.length-1)*44;L.forEach((l,i)=>texto(c,l,64,y+i*84,`700 84px ${TIT}`,'#fff'));y+=(L.length-1)*84;texto(c,fechaL(r.inicio),64,y+52,`500 36px ${TXT}`,'#f3e6d0');
  const D=[[coma(r.km*f,r.km<10?2:1)+' km','recorridos'],[min<60?`${Math.round(min*f)} min`:`${Math.floor(min*f/60)} h ${Math.round(min*f)%60} min`,'duración'],[String(Math.round(n*(f>=1?1:Math.min(1,f)))),n===1?'animal':'animales']];
  D.forEach(([a,b],i)=>{const x=64+i*(W-128)/3;texto(c,a,x,y+166,`700 82px ${TIT}`,ORO,(W-128)/3-24);texto(c,b,x,y+208,`500 32px ${TXT}`,'#fff')});
  if(resu&&t>.72){c.globalAlpha=suave((t-.72)*8);renglones(c,resu,`500 32px ${TXT}`,W-128,1).forEach(l=>texto(c,l,64,y+268,`500 32px ${TXT}`,'#fff'));c.globalAlpha=1}
  pie(c,F.cred)}}}

// ---------- registro de un animal
async function escenaAnimal(r,foto,op){const im=foto?await cargarImg(URL.createObjectURL(foto)):null,jag=im?null:await cargarImg('jaguar.svg').catch(()=>null),logo=op.logo;
 const prot=r.protegida||!r.especie||PS.protegida(r.especie),lugar=prot?'Provincia de Corrientes':[r.depto?'Departamento '+r.depto:'',r.eco&&!/^(Fuera|Sin)/.test(r.eco)?r.eco:''].filter(Boolean).join(' · ')||'Corrientes';
 const mini=im?lienzo(27,48):null;if(im){const e=Math.max(27/im.width,48/im.height),w=im.width*e,h=im.height*e;mini.getContext('2d').drawImage(im,(27-w)/2,(48-h)/2,w,h)}
 const est={CR:['En peligro crítico','#a1161a'],EN:['En peligro','#d2381e'],VU:['Vulnerable','#d9730d'],NT:['Casi amenazada','#b88a00']}[r.cat],sello=r.origen==='Exótica invasora'?['Especie invasora','#5b2a86']:String(r.flags||'').includes('m')?['Monumento Natural','#1f5f8b']:est;
 const herida=/herido|muerto|atropellado|Caza|Venta/.test(r.tipo||'');
 return{dur:6000,nombre:'registro',texto:`${herida?'Registré':'¡Vi'} ${r.comun}${herida?'':'!'} Lo sumé a Piporé Salvaje, el registro de fauna de Corrientes. https://${URLAPP}/`,
 dibujar(c,t){const s=i=>suave((t-.06-i*.1)*7);
  if(im){c.imageSmoothingQuality='high';const z=1.05+.08*t;c.drawImage(mini,W/2*(1-z),H/2*(1-z),W*z,H*z);c.fillStyle='rgba(24,14,5,.38)';c.fillRect(0,0,W,H);
   // la foto entra entera, sin recortes
   const e=Math.min((W-80)/im.width,1010/im.height),w=im.width*e,h=im.height*e,q=.94+.06*suave(t*5),x=(W-w*q)/2,y=290+(1010-h*q)/2;c.save();c.shadowColor='rgba(0,0,0,.5)';c.shadowBlur=40;c.beginPath();c.roundRect(x,y,w*q,h*q,28);c.fillStyle='#2a1a0c';c.fill();c.restore();c.save();c.beginPath();c.roundRect(x,y,w*q,h*q,28);c.clip();c.drawImage(im,x,y,w*q,h*q);c.restore()}
  else{c.fillStyle='#c98f3e';c.fillRect(0,0,W,H);if(jag)for(let y=-60*t;y<H;y+=540)for(let x=0;x<W;x+=540)c.drawImage(jag,x,y,540,540);c.fillStyle='rgba(30,18,8,.35)';c.fillRect(0,0,W,H);const z=520*(.92+.08*suave(t*5));c.drawImage(logo,(W-z)/2,560+(520-z)/2,z,z)}
  velos(c,420,820);marca(c,logo);
  const L=renglones(c,r.comun||'Animal silvestre',`700 112px ${TIT}`,W-128,2);let y=1440-(L.length-1)*52;
  c.globalAlpha=s(0);if(sello){c.font=`700 36px ${TIT}`;const w=c.measureText(sello[0]).width+40;c.beginPath();c.roundRect(64,y-162,w,56,12);c.fillStyle=sello[1];c.fill();texto(c,sello[0],84,y-121,`700 36px ${TIT}`,'#fff')}
  L.forEach((l,i)=>texto(c,l,64,y+i*104,`700 112px ${TIT}`,'#fff',W-128));y+=(L.length-1)*104;
  c.globalAlpha=s(1);if(r.especie){texto(c,r.especie,64,y+58,`italic 500 42px ${TXT}`,'#f3e6d0',W-128);y+=58}
  c.globalAlpha=s(2);texto(c,(r.tipo||'Avistaje')+(r.cantidad>1?` · ${r.cantidad} ejemplares`:''),64,y+82,`700 48px ${TIT}`,ORO,W-128);
  texto(c,lugar,64,y+134,`500 36px ${TXT}`,'#fff',W-128);texto(c,fechaL(r.fecha),64,y+182,`500 36px ${TXT}`,'#fff');c.globalAlpha=1;pie(c)}}}

// ---------- ventana
const dlg=document.createElement('dialog');dlg.className='compdlg';dlg.setAttribute('aria-label','Compartir');
dlg.innerHTML=`<h2>Compartir</h2><div class="compvista"><canvas id="compcv" role="img" aria-label="Vista previa"></canvas><video id="compvid" playsinline loop muted controls hidden></video></div>
<label class="comppuntas" id="comppuntasw"><input type="checkbox" id="comppuntas"> No mostrar los primeros y últimos 200 m, por si salís de tu casa</label>
<p class="note" id="compnota"></p>
<div class="chips compseg" id="compseg"><button type="button" data-m="img" aria-pressed="true">Imagen</button><button type="button" data-m="vid" aria-pressed="false">Video</button></div>
<div class="compbar" id="compbar" hidden><i></i></div><p class="status" id="compst" role="status"></p>
<div class="recacc"><button type="button" class="btn" id="compir">Compartir</button><button type="button" class="btn ghost" id="compbajar">Guardar</button><button type="button" class="btn ghost" id="compcerrar" style="grid-column:1/-1">Cerrar</button></div>`;
document.body.append(dlg);
const cv=$('#compcv'),vid=$('#compvid');cv.width=W;cv.height=H;
let esc0=null,fuente=null,modo='img',arch={},turno=0,anim=0,grab=null;
const est=t=>{$('#compst').textContent=t||''};
function botones(){const a=arch[modo],puede=a&&navigator.canShare&&navigator.canShare({files:[a]});$('#compbajar').disabled=!a;$('#compir').disabled=!puede;$('#compir').hidden=!!a&&!puede;if(a&&!puede)est('Este navegador no comparte directo: guardalo y subilo desde tu galería.')}
function modoVista(m){modo=m;dlg.querySelectorAll('#compseg button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.m===m));const v=m==='vid'&&arch.vid;vid.hidden=!v;cv.hidden=!!v;if(!v)vid.pause();else vid.play().catch(()=>{});est('');botones()}
function cortar(){turno++;cancelAnimationFrame(anim);if(grab&&grab.state!=='inactive')try{grab.stop()}catch(e){}grab=null;$('#compbar').hidden=true;dlg.querySelectorAll('#compseg button').forEach(b=>{b.disabled=false})}
async function preparar(){cortar();const yo=turno;arch={};if(vid.src){URL.revokeObjectURL(vid.src);vid.removeAttribute('src')}modoVista('img');est('Preparando la imagen…');
 try{await Promise.all([`700 60px ${TIT}`,`500 30px ${TXT}`,`600 30px ${TXT}`].map(f=>document.fonts.load(f))).catch(()=>{});const logo=await cargarImg('icons/huella-512.png');
  const e=await fuente({logo,puntas:$('#comppuntas').checked&&!$('#comppuntasw').hidden});if(yo!==turno)return;esc0=e;const c=cv.getContext('2d');c.clearRect(0,0,W,H);e.dibujar(c,1);
  const b=await new Promise(r=>cv.toBlob(r,'image/jpeg',.92));if(yo!==turno)return;arch.img=new File([b],nomb('jpg'),{type:'image/jpeg'});est('');botones()}
 catch(err){console.warn(err);if(yo===turno)est('No se pudo armar la imagen. Cerrá y probá de nuevo.')}}
const nomb=x=>`pipore-${esc0?esc0.nombre:'registro'}-${new Date().toLocaleString('sv-SE').slice(0,16).replace(/[ :]/g,'-')}.${x}`;
async function hacerVideo(){if(arch.vid||!esc0)return;const yo=++turno;
 const tipo=window.MediaRecorder&&cv.captureStream&&['video/mp4;codecs=avc1.42E01F','video/mp4;codecs=avc1','video/mp4','video/webm;codecs=vp9','video/webm'].find(x=>MediaRecorder.isTypeSupported(x));
 if(!tipo){est('Este navegador no puede crear videos. Compartí la imagen, o probá con Chrome actualizado.');return}
 // el video se graba a 720x1280 para que lo soporte cualquier celular
 const v=lienzo(720,1280),c=v.getContext('2d'),st=v.captureStream(30),D=[];c.setTransform(720/W,0,0,1280/H,0,0);esc0.dibujar(c,0);
 let mr;try{mr=new MediaRecorder(st,{mimeType:tipo,videoBitsPerSecond:6e6})}catch(e){est('Este celular no pudo crear el video. Compartí la imagen.');return}
 grab=mr;mr.ondataavailable=e=>e.data.size&&D.push(e.data);const fin=new Promise(r=>{mr.onstop=r});let oculto=false;
 dlg.querySelectorAll('#compseg button').forEach(b=>{b.disabled=true});est('Creando el video. No cierres esta pantalla…');$('#compbar').hidden=false;const barra=$('#compbar i'),pv=cv.getContext('2d');
 mr.start(1000);const t0=performance.now();let ant=t0;
 await new Promise(r=>{const paso=n=>{if(yo!==turno)return r();if(n-ant>1500)oculto=true;ant=n;const t=Math.min(1,Math.max(0,(n-t0)/esc0.dur));esc0.dibujar(c,t);pv.drawImage(v,0,0,W,H);barra.style.width=t*100+'%';if(n-t0<esc0.dur+400)anim=requestAnimationFrame(paso);else r()};anim=requestAnimationFrame(paso)});
 if(yo!==turno){st.getTracks().forEach(t=>t.stop());return}
 mr.stop();await fin;st.getTracks().forEach(t=>t.stop());if(yo!==turno)return;grab=null;$('#compbar').hidden=true;dlg.querySelectorAll('#compseg button').forEach(b=>{b.disabled=false});esc0.dibujar(pv,1);
 if(oculto){est('El video se cortó porque saliste de la app. Tocá “Video” para hacerlo de nuevo.');botones();return}
 const base=tipo.split(';')[0],ext=base==='video/mp4'?'mp4':'webm';arch.vid=new File([new Blob(D,{type:base})],nomb(ext),{type:base});vid.src=URL.createObjectURL(arch.vid);modoVista('vid');
 if(ext==='webm')est('El video quedó en formato WebM: Instagram puede no aceptarlo. Con Chrome actualizado sale en MP4.')}
function abrir(f,nota,puntas){fuente=f;$('#compnota').textContent=nota||'';$('#compnota').hidden=!nota;$('#comppuntasw').hidden=!puntas;$('#comppuntas').checked=!!puntas;dlg.showModal();dlg.scrollTop=0;preparar()}
$('#compseg').addEventListener('click',e=>{const b=e.target.closest('[data-m]');if(!b)return;modoVista(b.dataset.m);if(modo==='vid'&&!arch.vid)hacerVideo()});
$('#comppuntas').addEventListener('change',preparar);$('#compcerrar').addEventListener('click',()=>dlg.close());dlg.addEventListener('close',()=>{if(dlg.open)return;cortar();vid.pause()});
$('#compir').addEventListener('click',async()=>{const a=arch[modo];if(!a)return;try{await navigator.share({files:[a],text:esc0.texto})}catch(e){if(e.name!=='AbortError')est('No se pudo compartir. Probá con “Guardar”.')}});
$('#compbajar').addEventListener('click',()=>{const a=arch[modo];if(!a)return;const l=document.createElement('a');l.href=URL.createObjectURL(a);l.download=a.name;document.body.append(l);l.click();l.remove();setTimeout(()=>URL.revokeObjectURL(l.href),10000);est('Guardado en las descargas del celular.')});

window.compartirRecorrido=r=>{const an=r.animales||[];abrir(op=>escenaRecorrido(r,op),an.some(oculta)?'Las especies protegidas o sin identificar se cuentan, pero no se nombran ni se marca dónde estaban, para no facilitar la caza.':'',r.km>1)};
let ULT=null;addEventListener('ps-registro',e=>{ULT={r:e.detail,foto:e.foto||null}});
window.compartirRegistro=()=>{if(!ULT)return;const{r,foto}=ULT,p=r.protegida||PS.protegida(r.especie);abrir(op=>escenaAnimal(r,foto,op),p?'Es una especie protegida: la imagen no dice dónde la viste. Tampoco lo cuentes en la publicación, para no facilitar la caza.':'')};
})();
