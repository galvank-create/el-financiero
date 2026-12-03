{
const KEY='misfinanzas.v1';
const CATS_OUT=['Alimentación','Movilidad','Educación','Servicios','Salud y cuidado','Ropa','Ocio','Compras','Comisiones e ITF','Otros'];
const fresh=()=>({accounts:[
  {id:'sueldo',name:'BCP Sueldo',kind:'debito',initial:0,initialDate:''},
  {id:'yape',name:'BCP Yape',kind:'debito',initial:0,initialDate:''},
  {id:'ahorro',name:'BCP Ahorro',kind:'debito',initial:0,initialDate:''},
  {id:'io',name:'Tarjeta iO',kind:'credito',initial:0,initialDate:'',payDay:12,payFrom:'sueldo'}],
  catsOut:[...CATS_OUT],catsIn:['Sueldo','Otros ingresos'],txs:[],recurring:[],budgets:{},rules:[],imports:[],lastBackup:''});
let mem=null;
const load=()=>{try{const r=localStorage.getItem(KEY);if(r)return JSON.parse(r)}catch(e){}return mem||fresh()};
const save=()=>{mem=S;try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}};
let S=load();
const migrate=()=>{const f=fresh();for(const k of Object.keys(f))if(S[k]===undefined)S[k]=f[k]};migrate();
const now=new Date();
const pad=n=>String(n).padStart(2,'0');
const today=`${now.getFullYear()}-${pad(now.getMonth()+1)}-${pad(now.getDate())}`;
let ui={view:'inicio',ym:today.slice(0,7),filt:'todos',q:'',esc:'base'};
const MES=['enero','febrero','marzo','abril','mayo','junio','julio','agosto','setiembre','octubre','noviembre','diciembre'];
const ymLabel=ym=>{const[y,m]=ym.split('-');return MES[+m-1][0].toUpperCase()+MES[+m-1].slice(1)+' '+y};
const ymAdd=(ym,d)=>{let[y,m]=ym.split('-').map(Number);m+=d;while(m>12){m-=12;y++}while(m<1){m+=12;y--}return y+'-'+pad(m)};
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=n=>(n<0?'− ':'')+'S/ '+Math.abs(n).toLocaleString('es-PE',{minimumFractionDigits:2,maximumFractionDigits:2});
const sg=n=>(n>0?'+ ':'')+fmt(n);
const acc=id=>S.accounts.find(a=>a.id===id);
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const dmy=d=>d.slice(8,10)+'/'+d.slice(5,7);
const $=id=>document.getElementById(id);
let inbox=[];
const norm=x=>String(x||'').toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^A-Z0-9 ]/g,' ').replace(/\s+/g,' ').trim();
const keyOf=d=>norm(d).split(' ').filter(w=>w.length>2&&!/^\d+$/.test(w)).slice(0,2).join(' ');
const BASE=[[/HABERES|REMUNER|SUELDO|PLANILLA/,'in','Sueldo'],[/PROPIAS?\b|ENTRE C(TA|UENTA)S|MIS CUENTAS/,'tr',null],[/PAGO.*(TARJ|\bTC\b|VISA|MASTERCARD|\bIO\b)|PAGO TARJETA|PAGO SERV TARJ/,'tr',null],
 [/\bITF\b|COMISION|MANTENIMIENTO|MEMBRESIA|PORTES|INTERES/,'out','Comisiones e ITF'],[/UBER|CABIFY|DIDI|INDRIVE|TAXI|PEAJE|GRIFO|PRIMAX|REPSOL|PECSA|METROPOLITANO|LINEA 1/,'out','Movilidad'],
 [/PLAZA ?VEA|TOTTUS|WONG|\bMASS\b|TAMBO|OXXO|MERCADO|RAPPI|PEDIDOS ?YA|KFC|BEMBOS|STARBUCKS|RESTAUR|POLLER|CHIFA|PIZZA|MCDONALD|BURGER|CAFE|MAKRO|VIVANDA|METRO /,'out','Alimentación'],
 [/NETFLIX|SPOTIFY|YOUTUBE|GOOGLE|APPLE|CLARO|MOVISTAR|ENTEL|BITEL|LUZ DEL SUR|ENEL|SEDAPAL|CALIDDA|PRIME VIDEO|DISNEY|\bMAX\b|CLAUDE|ANTHROPIC|OPENAI|CHATGPT/,'out','Servicios'],
 [/INKAFARMA|MIFARMA|BOTICA|FARMACIA|CLINICA|SMART ?FIT|GIMNASIO|LABORATORIO/,'out','Salud y cuidado'],[/UNIVERSIDAD|\bUPC\b|PUCP|USIL|\bUPN\b|ULIMA|INSTITUTO|CERTUS|UDEMY|COURSERA|PLATZI/,'out','Educación'],
 [/CINEPLANET|CINEMARK|CINE|STEAM|PLAYSTATION|XBOX|NINTENDO|TELETICKET|JOINNUS/,'out','Ocio'],[/SAGA|RIPLEY|OECHSLE|ZARA|ADIDAS|NIKE|\bHM\b/,'out','Ropa'],[/MERCADO ?LIBRE|ALIEXPRESS|TEMU|FALABELLA|PROMART|SODIMAC|AMAZON/,'out','Compras']];
const counterpart=(accId,d)=>{const n=norm(d);if(accId==='sueldo')return /YAPE/.test(n)?'yape':/TARJ|\bTC\b|VISA|\bIO\b/.test(n)?'io':'ahorro';return 'sueldo'};
function suggest(desc,sign,accId){const isCard=acc(accId)?.kind==='credito';const k=keyOf(desc);const n=norm(desc);
  const L=k&&S.rules.find(r=>r.k===k);
  let type=isCard?(sign>0?'tr':'out'):(sign>0?'in':'out'),cat=null,to=null,sure=false;
  if(L&&(L.type==='tr'||(L.type==='in')===(sign>0)||sign===0)){type=L.type;cat=L.cat;to=L.to;sure=true}
  else for(const[re,ty,c]of BASE){if(re.test(n)){if(ty==='tr'||(ty==='in')===(type==='in')||sign===0){type=ty;cat=c;sure=true}break}}
  if(type==='tr'){to=to||counterpart(accId,desc);if(to===accId)to=accId==='sueldo'?'ahorro':'sueldo'}
  if(type==='in'&&!cat)cat=S.catsIn.includes('Otros ingresos')?'Otros ingresos':S.catsIn[0];
  if(type==='out'&&(!cat||!S.catsOut.includes(cat)))cat=S.catsOut.includes('Otros')?'Otros':S.catsOut[0];
  return{type,cat,to,sure}}
const learn=t=>{const k=keyOf(t.desc);if(!k)return;const r={k,type:t.type,cat:t.cat||null,to:t.type==='tr'?(t.acc==='sueldo'?t.to:t.acc):null};S.rules=S.rules.filter(x=>x.k!==k).concat(r)};
const dayDiff=(a,b)=>Math.abs((new Date(a+'T12:00')-new Date(b+'T12:00'))/864e5);
const findDup=t=>S.txs.find(x=>Math.abs(x.amount-t.amount)<0.005&&dayDiff(x.date,t.date)<=(t.type==='tr'?2:0)&&(t.ref&&x.ref?x.ref===t.ref:true)&&(
  (t.type==='tr'&&x.type==='tr'&&((x.acc===t.acc&&x.to===t.to)))||(t.type!=='tr'&&x.type===t.type&&x.acc===t.acc)));
const idb=()=>new Promise((res,rej)=>{try{const r=indexedDB.open('misfinanzas',1);r.onupgradeneeded=()=>r.result.createObjectStore('inbox',{keyPath:'id'});r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)}catch(e){rej(e)}});
const idbAll=async()=>{const db=await idb();return new Promise((res,rej)=>{const q=db.transaction('inbox').objectStore('inbox').getAll();q.onsuccess=()=>res(q.result);q.onerror=()=>rej(q.error)})};
const idbDo=async(fn)=>{const db=await idb();return new Promise((res,rej)=>{const tx=db.transaction('inbox','readwrite');fn(tx.objectStore('inbox'));tx.oncomplete=res;tx.onerror=()=>rej(tx.error)})};
const loadInbox=async()=>{try{inbox.forEach(i=>i.url&&URL.revokeObjectURL(i.url));const all=await idbAll();inbox=all.sort((a,b)=>a.at-b.at).map(i=>({...i,url:i.blob?URL.createObjectURL(i.blob):''}))}catch(e){inbox=[]}render()};
const addImages=async files=>{const now=Date.now();try{await idbDo(st=>[...files].forEach((f,i)=>st.put({id:now.toString(36)+'m'+i,at:now,blob:f,type:f.type,text:''})))}catch(e){}return loadInbox()};
const dropInbox=async id=>{try{await idbDo(st=>st.delete(id))}catch(e){}return loadInbox()};

const balance=(a,upTo)=>{let b=+a.initial||0;for(const t of S.txs){if(upTo&&t.date>upTo)continue;if(a.initialDate&&t.date<a.initialDate)continue;
  if(t.type==='in'&&t.acc===a.id)b+=t.amount;if(t.type==='out'&&t.acc===a.id)b-=t.amount;
  if(t.type==='tr'){if(t.acc===a.id)b-=t.amount;if(t.to===a.id)b+=t.amount}}return b};
const monthTx=ym=>S.txs.filter(t=>t.date.startsWith(ym));
const totals=ym=>{const m=monthTx(ym);return{inc:m.filter(t=>t.type==='in').reduce((s,t)=>s+t.amount,0),out:m.filter(t=>t.type==='out').reduce((s,t)=>s+t.amount,0)}};
const position=()=>{let disp=0,debt=0;for(const a of S.accounts){const b=balance(a);if(a.kind==='credito')debt+=-b;else disp+=b}return{disp,debt,net:disp-debt}};
const recurOut=()=>S.recurring.filter(r=>r.type==='out').reduce((s,r)=>s+r.amount,0);
const recurIn=()=>S.recurring.filter(r=>r.type==='in').reduce((s,r)=>s+r.amount,0);
const avgVariable=()=>{const ms=[1,2,3].map(i=>ymAdd(today.slice(0,7),-i));const withData=ms.filter(m=>monthTx(m).length);if(!withData.length)return{v:0,n:0};
  const tot=withData.reduce((s,m)=>s+totals(m).out,0)/withData.length;return{v:Math.max(0,tot-recurOut()),n:withData.length}};

const icons={inicio:'M3 11l9-7 9 7v9a1 1 0 01-1 1h-5v-6H9v6H4a1 1 0 01-1-1z',movs:'M4 6h16M4 12h16M4 18h10',cuentas:'M3 7h18v12H3zM3 11h18M7 15h4',proy:'M4 19l5-6 4 3 7-9M15 7h5v5',mas:'M5 12h.01M12 12h.01M19 12h.01'};
const tabs=[['inicio','Inicio'],['movs','Movim.'],['cuentas','Cuentas'],['proy','Proyección'],['mas','Más']];
const titles={inicio:'Inicio',movs:'Movimientos',cuentas:'Cuentas',proy:'Proyección',mas:'Más'};

function txRow(t){const a=acc(t.acc),b=acc(t.to);const sym=t.type==='in'?'+':t.type==='tr'?'⇄':'−';
  const amt=t.type==='tr'?'⇄ '+fmt(t.amount):sg(t.type==='in'?t.amount:-t.amount);
  const where=t.type==='tr'?`${esc(a?.name)} → ${esc(b?.name)}`:esc(a?.name);
  return `<button class="tx" data-edit="${esc(t.id)}"><div style="display:flex;gap:10px;align-items:center;min-width:0"><div class="ico ${t.type}">${sym}</div><div style="min-width:0"><div class="ell" style="font-weight:500">${esc(t.desc||t.cat||'Transferencia propia')}</div><div class="sub">${dmy(t.date)} · ${esc(t.type==='tr'?'Transferencia propia':t.cat)} · ${where}</div></div></div><div class="n" style="font-weight:600">${amt}</div></button>`}

function vInicio(){const p=position(),t=totals(ui.ym);
  const cat={};monthTx(ui.ym).filter(x=>x.type==='out').forEach(x=>cat[x.cat]=(cat[x.cat]||0)+x.amount);
  const cats=[...new Set([...Object.keys(cat),...Object.keys(S.budgets).filter(c=>S.budgets[c]>0)])].map(c=>[c,cat[c]||0,+S.budgets[c]||0]).sort((a,b)=>b[1]-a[1]);
  const mx=Math.max(1,...cats.map(c=>Math.max(c[1],c[2])));
  const io=S.accounts.filter(a=>a.kind==='credito');
  const daysTo=d=>{const n=new Date(now.getFullYear(),now.getMonth(),d);if(n<new Date(now.getFullYear(),now.getMonth(),now.getDate()))n.setMonth(n.getMonth()+1);return Math.round((n-new Date(now.getFullYear(),now.getMonth(),now.getDate()))/864e5)};
  const prox=[...io.map(a=>({d:'Pago '+a.name,det:`Día ${a.payDay} · desde ${acc(a.payFrom)?.name||'—'} · transferencia propia`,a:'⇄ '+fmt(Math.max(0,-balance(a))),day:a.payDay})),
    ...S.recurring.map(r=>({d:r.name,det:`Día ${r.day} · ${acc(r.acc)?.name||''}`,a:sg(r.type==='in'?r.amount:-r.amount),day:r.day}))].map(x=>({...x,dt:daysTo(x.day)})).sort((x,y)=>x.dt-y.dt);
  const alerts=[];
  for(const a of io){const debt=Math.max(0,-balance(a)),dt=daysTo(a.payDay);if(debt>0&&dt<=5)alerts.push(`<b>Pago de ${esc(a.name)}</b> ${dt===0?'vence hoy':`vence en ${dt} día${dt>1?'s':''}`} (día ${a.payDay}) · deuda ${fmt(debt)}`)}
  if(S.txs.length&&(!S.lastBackup||dayDiff(S.lastBackup,today)>=7))alerts.push(`<b>Respaldo pendiente</b> · ${S.lastBackup?'el último fue el '+dmy(S.lastBackup):'aún no descargas ninguno'}. <button class="btn" data-go="mas" style="min-height:36px;margin-top:6px">Ir a respaldo</button>`);
  for(const[c,v,l]of cats)if(l&&v>l&&ui.ym===today.slice(0,7))alerts.push(`<b>${esc(c)}</b>: te pasaste del presupuesto por ${fmt(v-l)}`);
  const months=[...Array(6)].map((_,i)=>ymAdd(ui.ym,i-5)).map(m=>({m,...totals(m)}));const hm=Math.max(1,...months.map(x=>Math.max(x.inc,x.out)));
  const ib=inbox.length?`<button class="card" data-inbox="1" style="text-align:left;cursor:pointer;display:flex;justify-content:space-between;align-items:center;width:100%"><div><div style="font-weight:600">${inbox.length} comprobante${inbox.length>1?'s':''} de Yape por revisar</div><div class="sub">Toca para registrarlo${inbox.length>1?'s':''}</div></div><span aria-hidden="true" style="font-size:20px">›</span></button>`:'';
  return ib+alerts.map(a=>`<div class="card" style="border-width:2px;font-size:14px" role="status">${a}</div>`).join('')+`<div class="card dark"><p class="k">Saldo disponible</p><div class="big n">${fmt(p.disp)}</div><div class="sub">Deuda en tarjeta ${fmt(p.debt)} · neto ${fmt(p.net)}</div></div>
  <div class="grid2"><div class="card"><p class="k">Ingresos · ${MES[+ui.ym.slice(5)-1]}</p><div class="mid n">${fmt(t.inc)}</div></div><div class="card"><p class="k">Egresos · ${MES[+ui.ym.slice(5)-1]}</p><div class="mid n">${fmt(t.out)}</div></div></div>
  <div class="card"><div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap"><h2 style="margin:0">Últimos 6 meses</h2><div class="sub" style="display:flex;gap:12px"><span><i style="display:inline-block;width:10px;height:10px;background:var(--ink)"></i> Ingresos</span><span><i style="display:inline-block;width:10px;height:10px;border:1px solid var(--ink)"></i> Egresos</span></div></div>
   <div style="display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:8px;align-items:end;height:130px;margin-top:12px;border-bottom:1px solid var(--ink)">${months.map(x=>`<div style="display:flex;gap:3px;align-items:flex-end;justify-content:center;height:100%" title="${ymLabel(x.m)}: ingresos ${fmt(x.inc)}, egresos ${fmt(x.out)}"><i style="width:40%;max-width:16px;background:var(--ink);height:${Math.round(x.inc/hm*120)}px"></i><i style="width:40%;max-width:16px;border:1px solid var(--ink);border-bottom:0;height:${Math.round(x.out/hm*120)}px"></i></div>`).join('')}</div>
   <div style="display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:8px;margin-top:6px">${months.map(x=>`<div class="sub" style="text-align:center;margin:0;${x.m===ui.ym?'font-weight:700;color:var(--ink)':''}">${MES[+x.m.slice(5)-1].slice(0,3)}</div>`).join('')}</div>
   <div class="sub" style="margin-top:8px">${(()=>{const v=months.filter(x=>x.inc||x.out);if(!v.length)return 'Aún no hay meses con datos.';const ah=v.reduce((s,x)=>s+x.inc-x.out,0)/v.length;return `En promedio ${ah>=0?'ahorras':'gastas de más'} ${fmt(Math.abs(ah))} al mes (${v.length} mes${v.length>1?'es':''}).`})()}</div></div>
  <div class="card"><h2>Gasto por categoría</h2>${cats.length?cats.map(([c,v,l])=>`<div style="padding:7px 0 2px"><div style="display:flex;justify-content:space-between;gap:8px;font-size:13px"><span>${esc(c)}</span><span class="n" style="font-weight:600">${fmt(v)}${l?` <span style="font-weight:400;color:var(--mut)">de ${fmt(l)}</span>`:''}</span></div><div class="bar" style="position:relative"><i style="width:${Math.min(100,Math.round(v/(l||mx)*100))}%"></i></div>${l&&v>l?`<div class="sub">Te pasaste por ${fmt(v-l)}</div>`:''}</div>`).join(''):'<p class="empty">Sin egresos este mes. Toca + para registrar uno.</p>'}
   <p class="sub" style="margin-top:8px">${Object.keys(S.budgets).some(c=>S.budgets[c]>0)?'Las barras con presupuesto se miden contra su límite.':'Pon límites por categoría en Más → Presupuestos.'}</p></div>
  <div class="card"><h2>Próximos</h2>${prox.map(x=>`<div class="row"><div><div style="font-weight:500">${esc(x.d)}</div><div class="sub">${esc(x.det)} · ${x.dt===0?'hoy':`en ${x.dt} día${x.dt>1?'s':''}`}</div></div><div class="n" style="font-weight:600">${x.a}</div></div>`).join('')||'<p class="empty">Agrega tus pagos fijos en Proyección.</p>'}</div>
  ${S.txs.length?'':`<div class="card dash"><h2>Empieza aquí</h2><p class="sub" style="font-size:14px">1. En Cuentas pon el saldo de cada cuenta. 2. Importa tu estado de cuenta en Más, o registra movimientos con +. 3. En Proyección agrega tus fijos.</p><div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px"><button class="btn pri" data-go="cuentas">Ir a Cuentas</button><button class="btn" data-demo="1">Probar con datos de ejemplo</button></div></div>`}`}

function vMovs(){const F={todos:['Todos',()=>true],in:['Ingresos',t=>t.type==='in'],out:['Egresos',t=>t.type==='out'],tr:['Transferencias',t=>t.type==='tr']};
  const q=ui.q.toLowerCase();const list=monthTx(ui.ym).filter(F[ui.filt][1]).filter(t=>!q||(t.desc+' '+t.cat).toLowerCase().includes(q)).sort((a,b)=>b.date.localeCompare(a.date));
  const t=totals(ui.ym);
  return `<div class="chips">${Object.entries(F).map(([k,[l]])=>`<button class="chip ${ui.filt===k?'on':''}" data-filt="${k}">${l}</button>`).join('')}</div>
  <label class="f"><span class="k">Buscar</span><input id="q" type="search" value="${esc(ui.q)}" placeholder="Descripción o categoría"></label>
  <div class="sub">Ingresos ${fmt(t.inc)} · Egresos ${fmt(t.out)} · las transferencias propias no suman.</div>
  <div>${list.map(txRow).join('')||'<p class="empty">No hay movimientos en este mes con ese filtro.</p>'}</div>`}

function vCuentas(){return S.accounts.map(a=>{const b=balance(a);return `<div class="card ${b===0&&a.kind!=='credito'?'dash':''}"><div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px"><div><p class="k">${a.kind==='credito'?'Tarjeta de crédito':'Cuenta'}</p><div style="font-weight:600;font-size:16px;margin-top:2px">${esc(a.name)}</div></div><div class="mid n">${fmt(b)}</div></div>
  <div class="sub" style="margin-top:8px">${a.kind==='credito'?`Deuda ${fmt(Math.max(0,-b))} · pago el día ${a.payDay}`:'Saldo calculado con tus movimientos'}${a.initialDate?` · saldo inicial ${fmt(+a.initial)} al ${dmy(a.initialDate)}`:' · falta saldo inicial'}</div>
  <button class="btn" style="margin-top:10px;width:100%" data-acc="${a.id}">Editar saldo inicial</button></div>`}).join('')+
  `<p class="sub">Cuando tu saldo aquí no coincida con el del banco, revisa si falta registrar algún movimiento.</p>`}

function vProy(){const p=position(),v=avgVariable();const f={opt:.9,base:1,cons:1.15}[ui.esc];
  const inc=recurIn(),fix=recurOut(),vari=v.v*f;const dd=now.getDate(),dim=new Date(now.getFullYear(),now.getMonth()+1,0).getDate();
  const rem=S.recurring.filter(r=>r.day>dd).reduce((s,r)=>s+(r.type==='in'?r.amount:-r.amount),0),vrem=vari*(dim-dd)/dim;
  const cierre=p.net+rem-vrem;let ini=cierre,ym=ymAdd(today.slice(0,7),1);
  let rows=`<div class="card dash"><div style="display:flex;justify-content:space-between;align-items:baseline;gap:10px"><div style="font-weight:600">Cierre de ${MES[now.getMonth()]}</div><div class="mid n">${fmt(cierre)}</div></div><div class="sub" style="margin-top:6px">Hoy ${fmt(p.net)} · fijos que faltan ${sg(rem)} · variables que faltan ${fmt(-vrem)}</div></div>`;
  for(let i=0;i<6;i++){const fin=ini+inc-fix-vari;rows+=`<div class="card"><div style="display:flex;justify-content:space-between;align-items:baseline;gap:10px"><div style="font-weight:600">${ymLabel(ym)}</div><div class="mid n">${fmt(fin)}</div></div><div class="sub" style="margin-top:6px">Inicia ${fmt(ini)} · ingresos ${fmt(inc)} · fijos ${fmt(-fix)} · variables ${fmt(-vari)}</div></div>`;ini=fin;ym=ymAdd(ym,1)}
  return `<div class="seg">${[['opt','Optimista'],['base','Base'],['cons','Conservador']].map(([k,l])=>`<button class="chip ${ui.esc===k?'on':''}" data-esc="${k}">${l}</button>`).join('')}</div>
  <p class="sub">${v.n?`Variables = promedio de ${v.n} mes(es) anteriores menos tus fijos.`:'Aún no hay meses anteriores registrados: la proyección solo usa tus fijos.'} Parte de tu saldo neto (disponible − deuda).</p>
  ${rows}
  <div class="card"><div style="display:flex;justify-content:space-between;align-items:center"><h2>Ingresos y pagos fijos</h2><button class="btn" data-rec="new">+ Fijo</button></div>
  ${S.recurring.map(r=>`<button class="tx" data-rec="${esc(r.id)}"><div><div style="font-weight:500">${esc(r.name)}</div><div class="sub">Mensual · día ${r.day} · ${esc(acc(r.acc)?.name)}</div></div><div class="n" style="font-weight:600">${sg(r.type==='in'?r.amount:-r.amount)}</div></button>`).join('')||'<p class="empty">Agrega tu sueldo y tus pagos fijos (celular, suscripciones…).</p>'}</div>`}

function vMas(){const hasB=S.catsOut.some(c=>S.budgets[c]>0);
  return `<div class="card"><h2>Importar estado de cuenta</h2><p class="sub" style="font-size:14px">PDF del BCP (con su clave), Excel o CSV. Se lee aquí en tu celular, ves la vista previa y eliges qué guardar. Los repetidos se detectan solos.</p>
  <button class="btn pri" data-imp="1" style="width:100%;margin-top:10px">Importar archivo</button>
  ${S.imports.length?`<div style="margin-top:10px">${S.imports.slice().reverse().slice(0,8).map(i=>`<div class="row"><div style="min-width:0"><div class="ell" style="font-weight:500">${esc(i.file)}</div><div class="sub">${esc(acc(i.acc)?.name)} · ${dmy(i.at)}/${i.at.slice(2,4)} · ${i.n} movimientos</div></div><button class="btn" data-undo="${esc(i.id)}" style="min-height:36px;font-size:13px">Deshacer</button></div>`).join('')}</div>`:''}</div>
  <div class="card"><h2>Comprobantes de Yape</h2><p class="sub" style="font-size:14px">En Yape toca <b>Compartir</b> y elige <b>El financiero</b>. La app lee el monto, la fecha y el nombre; tú solo confirmas.</p>
  <label class="btn" style="display:flex;align-items:center;justify-content:center;margin-top:10px;cursor:pointer;position:relative">Elegir comprobantes<input id="imgs" type="file" accept="image/*" multiple style="position:absolute;opacity:0;width:1px;height:1px"></label>
  ${inbox.length?`<button class="btn pri" data-inbox="1" style="width:100%;margin-top:8px">Revisar ${inbox.length} pendiente${inbox.length>1?'s':''}</button>`:''}</div>
  <div class="card"><h2>Presupuestos mensuales</h2><p class="sub" style="font-size:14px">Límite por categoría. Déjalo vacío si no quieres límite.</p>
  ${S.catsOut.map(c=>`<div class="row"><label for="b-${esc(norm(c).replace(/ /g,'-'))}" style="flex:1">${esc(c)}</label><input id="b-${esc(norm(c).replace(/ /g,'-'))}" data-bud="${esc(c)}" type="number" inputmode="decimal" min="0" step="10" value="${S.budgets[c]>0?S.budgets[c]:''}" placeholder="S/ —" style="width:120px;min-height:44px;border:1px solid var(--ink);border-radius:10px;background:var(--bg);padding:0 10px;font-size:16px;text-align:right"></div>`).join('')}
  <p class="sub">${hasB?'Total presupuestado: '+fmt(S.catsOut.reduce((s,c)=>s+(+S.budgets[c]||0),0)):'Se guarda al salir de cada casilla.'}</p></div>
  <div class="card"><h2>Categorías de egreso</h2><p class="sub">Toca una para quitarla (sus movimientos no se borran).</p><div style="display:flex;flex-wrap:wrap;gap:6px;margin:6px 0 10px">${S.catsOut.map((c,i)=>`<button class="chip" data-delcat="${i}" aria-label="Quitar ${esc(c)}">${esc(c)} ✕</button>`).join('')}</div>
  <div style="display:flex;gap:8px"><label class="f" style="flex:1"><span class="k">Nueva categoría</span><input id="newcat" placeholder="Ej. Mascotas"></label><button class="btn pri" style="align-self:flex-end" data-addcat="1">Agregar</button></div></div>
  <div class="card"><h2>Lo que la app aprendió</h2><p class="sub" style="font-size:14px">${S.rules.length} regla${S.rules.length===1?'':'s'}: cuando corriges la categoría de un movimiento, la próxima vez que aparezca uno parecido se sugiere igual.</p>${S.rules.length?'<button class="btn" data-clrules="1" style="margin-top:8px">Olvidar reglas</button>':''}</div>
  <div class="card"><h2>Respaldo</h2><p class="sub" style="font-size:14px">Tus datos viven solo en este celular. Descarga un respaldo cada semana y guárdalo en tu Drive: si borras la app o cambias de celular, lo restauras aquí.${S.lastBackup?' Último: '+dmy(S.lastBackup)+'.':''}</p>
  <div style="display:flex;gap:8px;flex-wrap:wrap;margin:10px 0"><button class="btn pri" data-dl="1">Descargar respaldo</button><label class="btn" style="display:flex;align-items:center;cursor:pointer;position:relative">Restaurar archivo<input id="rfile" type="file" accept="application/json,.json" style="position:absolute;opacity:0;width:1px;height:1px"></label><button class="btn" data-backup="1">Mostrar respaldo</button><button class="btn" data-restore="1">Pegar respaldo</button><button class="btn" data-wipe="1">Borrar todo</button></div><div id="bk"></div></div>`}

function render(){$('ht').textContent=titles[ui.view];
  $('mon').innerHTML=ui.view==='inicio'||ui.view==='movs'?`<button class="btn" data-ym="-1" aria-label="Mes anterior">‹</button><span class="n" style="font-weight:600;font-size:13px;min-width:92px;text-align:center">${ymLabel(ui.ym)}</span><button class="btn" data-ym="1" aria-label="Mes siguiente">›</button>`:'';
  $('main').innerHTML={inicio:vInicio,movs:vMovs,cuentas:vCuentas,proy:vProy,mas:vMas}[ui.view]();
  $('nav').innerHTML=tabs.map(([k,l])=>`<button class="navb ${ui.view===k?'on':''}" data-go="${k}"><svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="${icons[k]}"/></svg><span>${l}</span></button>`).join('');
  document.querySelectorAll('[data-bud]').forEach(i=>i.onchange=()=>{const v=parseFloat(i.value);if(v>0)S.budgets[i.dataset.bud]=v;else delete S.budgets[i.dataset.bud];save()});
  const im=$('imgs');if(im)im.onchange=e=>{const fs=[...e.target.files];e.target.value='';addImages(fs)};
  const rf=$('rfile');if(rf)rf.onchange=e=>{const f=e.target.files[0];if(!f)return;f.text().then(t=>{try{const o=JSON.parse(t);if(!o.accounts||!o.txs)throw 0;S=o;save();render()}catch(x){$('bk').innerHTML='<p class="sub" role="alert">Ese archivo no es un respaldo válido.</p>'}})};
  const q=$('q');if(q)q.oninput=e=>{ui.q=e.target.value;const pos=e.target.selectionStart;render();const n=$('q');n.focus();n.setSelectionRange(pos,pos)};}

const close=()=>{$('modal').innerHTML=''};
const sheet=html=>{$('modal').innerHTML=`<div class="sheet" id="sh"><div role="dialog" aria-modal="true">${html}</div></div>`;$('sh').onclick=e=>{if(e.target.id==='sh')close()}};
const opts=(arr,sel)=>arr.map(([v,l])=>`<option value="${esc(v)}" ${v===sel?'selected':''}>${esc(l)}</option>`).join('');

function txForm(t){const n=!t;t=t||{type:'out',date:today,amount:'',acc:'yape',to:'sueldo',cat:S.catsOut[0],desc:''};let type=t.type;
  const draw=()=>{const A=S.accounts.map(a=>[a.id,a.name]);
  sheet(`<div style="display:flex;justify-content:space-between;align-items:center"><h2 style="font-size:18px">${n?'Nuevo movimiento':'Editar movimiento'}</h2><button class="btn" data-x="1" aria-label="Cerrar">✕</button></div>
  <div class="seg">${[['out','Egreso'],['in','Ingreso'],['tr','Transferencia']].map(([k,l])=>`<button class="chip ${type===k?'on':''}" data-type="${k}">${l}</button>`).join('')}</div>
  <label class="f">Monto (S/)<input id="fa" type="number" inputmode="decimal" step="0.01" min="0" value="${esc(t.amount)}"></label>
  <label class="f">Fecha<input id="fd" type="date" value="${esc(t.date)}"></label>
  <label class="f">${type==='tr'?'Desde':'Cuenta'}<select id="fc">${opts(A,t.acc)}</select></label>
  ${type==='tr'?`<label class="f">Hacia<select id="ft">${opts(A,t.to)}</select></label><p class="sub">Recargas de Yape y pagos de la tarjeta iO van aquí: no cuentan como gasto.</p>`:
   `<label class="f">Categoría<select id="fk">${opts((type==='in'?S.catsIn:S.catsOut).map(c=>[c,c]),t.cat)}</select></label>`}
  <label class="f">Descripción<input id="fs" value="${esc(t.desc)}" placeholder="Ej. Almuerzo con Juan"></label>
  <div id="err" class="sub" role="alert"></div>
  <button class="btn pri" data-savetx="1">Guardar</button>
  ${n?'':`<button class="btn" data-deltx="1">Eliminar movimiento</button>`}`);
  $('modal').querySelectorAll('[data-type]').forEach(b=>b.onclick=()=>{t={...t,...read()};type=b.dataset.type;draw()});
  $('modal').querySelector('[data-x]').onclick=close;
  $('modal').querySelector('[data-savetx]').onclick=()=>{const r=read();
    if(!(r.amount>0))return $('err').textContent='Pon un monto mayor que cero.';
    if(type==='tr'&&r.acc===r.to)return $('err').textContent='Elige dos cuentas distintas.';
    const rec={id:t.id||uid(),type,date:r.date||today,amount:Math.round(r.amount*100)/100,acc:r.acc,desc:r.desc.trim(),src:t.src||'manual'};
    if(type==='tr')rec.to=r.to;else rec.cat=r.cat;
    learn(rec);S.txs=S.txs.filter(x=>x.id!==rec.id).concat(rec);save();ui.ym=rec.date.slice(0,7);close();render()};
  const d=$('modal').querySelector('[data-deltx]');if(d)d.onclick=()=>{if(d.dataset.sure){S.txs=S.txs.filter(x=>x.id!==t.id);save();close();render()}else{d.dataset.sure=1;d.textContent='Toca otra vez para eliminar';}}};
  const read=()=>({amount:parseFloat($('fa').value),date:$('fd').value,acc:$('fc').value,to:$('ft')?.value||t.to,cat:$('fk')?.value||t.cat,desc:$('fs').value});
  draw()}

function accForm(a){sheet(`<h2 style="font-size:18px">${esc(a.name)}</h2>
  <label class="f">${a.kind==='credito'?'Deuda a esa fecha (S/, en positivo)':'Saldo a esa fecha (S/)'}<input id="ai" type="number" inputmode="decimal" step="0.01" value="${a.kind==='credito'?esc(Math.abs(a.initial)||''):esc(a.initial||'')}"></label>
  <label class="f">Fecha del saldo<input id="adt" type="date" value="${esc(a.initialDate||today)}"></label>
  ${a.kind==='credito'?`<label class="f">Día de pago<input id="ap" type="number" min="1" max="31" value="${a.payDay}"></label>`:''}
  <p class="sub">Los movimientos anteriores a esa fecha no se suman: el saldo ya los incluye.</p>
  <button class="btn pri" id="asv">Guardar</button><button class="btn" id="acx">Cancelar</button>`);
  $('acx').onclick=close;$('asv').onclick=()=>{const v=parseFloat($('ai').value)||0;a.initial=a.kind==='credito'?-Math.abs(v):v;a.initialDate=$('adt').value||today;if($('ap'))a.payDay=Math.min(31,Math.max(1,+$('ap').value||12));save();close();render()}}

function recForm(r){const n=!r;r=r||{id:uid(),name:'',type:'out',amount:'',day:1,acc:'sueldo'};
  sheet(`<h2 style="font-size:18px">${n?'Nuevo fijo mensual':'Editar fijo'}</h2>
  <label class="f">Nombre<input id="rn" value="${esc(r.name)}" placeholder="Ej. Plan de celular"></label>
  <label class="f">Tipo<select id="rt">${opts([['out','Pago (egreso)'],['in','Ingreso']],r.type)}</select></label>
  <label class="f">Monto (S/)<input id="ra" type="number" inputmode="decimal" step="0.01" value="${esc(r.amount)}"></label>
  <label class="f">Día del mes<input id="rd" type="number" min="1" max="31" value="${r.day}"></label>
  <label class="f">Cuenta<select id="rc">${opts(S.accounts.map(a=>[a.id,a.name]),r.acc)}</select></label>
  <div id="rerr" class="sub" role="alert"></div>
  <button class="btn pri" id="rsv">Guardar</button>${n?'':'<button class="btn" id="rdl">Eliminar</button>'}<button class="btn" id="rcx">Cancelar</button>`);
  $('rcx').onclick=close;
  $('rsv').onclick=()=>{const a=parseFloat($('ra').value);if(!$('rn').value.trim()||!(a>0))return $('rerr').textContent='Pon nombre y monto.';
    Object.assign(r,{name:$('rn').value.trim(),type:$('rt').value,amount:a,day:Math.min(31,Math.max(1,+$('rd').value||1)),acc:$('rc').value});
    S.recurring=S.recurring.filter(x=>x.id!==r.id).concat(r);save();close();render()};
  const d=$('rdl');if(d)d.onclick=()=>{S.recurring=S.recurring.filter(x=>x.id!==r.id);save();close();render()}}

function review(){const it=inbox[0];if(!it){close();return}
  const d=new Date(it.at),dd=`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
  const t={type:'out',date:dd,amount:'',acc:'yape',cat:S.catsOut[0],desc:(it.text||'').slice(0,60),ref:''};let type='out',status='';
  const apply=p=>{if(p.amount)t.amount=p.amount;if(p.date)t.date=p.date;if(p.type)type=p.type;if(p.op)t.ref=p.op;
    const who=[p.name,p.msg].filter(Boolean).join(' · ');if(who)t.desc=who;
    const s=suggest(t.desc,type==='in'?1:-1,'yape');if(s.type===type&&s.cat)t.cat=s.cat;else t.cat=type==='in'?(S.catsIn.includes('Otros ingresos')?'Otros ingresos':S.catsIn[0]):t.cat};
  if(it.parsed)apply(it.parsed);
  const draw=()=>{sheet(`<div style="display:flex;justify-content:space-between;align-items:center"><h2 style="font-size:18px">Comprobante ${inbox.indexOf(it)+1} de ${inbox.length}</h2><button class="btn" id="rx" aria-label="Cerrar">✕</button></div>
  ${it.url?`<img src="${it.url}" alt="Comprobante de Yape" style="width:100%;max-height:42vh;object-fit:contain;border:1px solid var(--ink);border-radius:10px;background:#fff">`:`<p class="sub">${esc(it.text)}</p>`}
  ${status?`<p class="sub" role="status" style="font-size:14px">${esc(status)}</p>`:''}
  <div class="seg" style="grid-template-columns:repeat(2,minmax(0,1fr))">${[['out','Yapeé (egreso)'],['in','Me yapearon']].map(([k,l])=>`<button class="chip ${type===k?'on':''}" data-rt="${k}">${l}</button>`).join('')}</div>
  <label class="f">Monto (S/)<input id="fa" type="number" inputmode="decimal" step="0.01" min="0" value="${esc(t.amount)}"></label>
  <label class="f">Fecha<input id="fd" type="date" value="${esc(t.date)}"></label>
  <label class="f">Cuenta<select id="fc">${opts(S.accounts.map(a=>[a.id,a.name]),t.acc)}</select></label>
  <label class="f">Categoría<select id="fk">${opts((type==='in'?S.catsIn:S.catsOut).map(c=>[c,c]),t.cat)}</select></label>
  <label class="f">Para quién / concepto<input id="fs" value="${esc(t.desc)}" placeholder="Ej. Juan P. · almuerzo"></label>
  <div id="err" class="sub" role="alert"></div>
  <button class="btn pri" id="rsave">Registrar</button><button class="btn" id="rdrop">Descartar comprobante</button>`);
  const rd=()=>Object.assign(t,{amount:$('fa').value,date:$('fd').value,acc:$('fc').value,cat:$('fk').value,desc:$('fs').value});
  $('modal').querySelectorAll('[data-rt]').forEach(b=>b.onclick=()=>{rd();type=b.dataset.rt;t.cat=type==='in'?S.catsIn[S.catsIn.length-1]:S.catsOut[0];draw()});
  $('rx').onclick=close;
  $('rdrop').onclick=async()=>{await dropInbox(it.id);review()};
  $('rsave').onclick=async()=>{rd();const a=parseFloat(t.amount);if(!(a>0))return $('err').textContent='Pon el monto que dice el comprobante.';
    const dup=(t.ref&&S.txs.find(x=>x.ref===t.ref))||findDup({type,acc:t.acc,date:t.date,amount:a});
    if(dup&&!$('rsave').dataset.sure){$('rsave').dataset.sure=1;$('rsave').textContent='Ya hay uno igual ese día · tocar para registrar igual';return}
    const rec={id:uid(),type,date:t.date||today,amount:Math.round(a*100)/100,acc:t.acc,cat:t.cat,desc:t.desc.trim(),src:'yape'};if(t.ref)rec.ref=t.ref;learn(rec);S.txs.push(rec);save();await dropInbox(it.id);review()}};
  draw();
  if(it.blob&&!it.parsed&&window.Importar){status='Leyendo el comprobante… (la primera vez tarda un poco)';rd0();draw();
    Importar.ocr(it.blob,p=>{const el=$('modal').querySelector('[role=status]');if(el)el.textContent='Leyendo el comprobante… '+Math.round(p*100)+'%'})
      .then(txt=>{it.parsed=Importar.parseYape(txt,{year:now.getFullYear(),month:now.getMonth()+1});if(inbox[0]!==it||!$('rsave'))return;rd0();apply(it.parsed);
        status=it.parsed.amount?'Revisa que los datos coincidan con la imagen y registra.':'No pude leer el monto: complétalo mirando la imagen.';draw()})
      .catch(()=>{if(inbox[0]!==it||!$('rsave'))return;rd0();status='No pude leerlo automáticamente: complétalo mirando la imagen.';draw()})}
  function rd0(){if($('fa'))Object.assign(t,{amount:$('fa').value,date:$('fd').value,acc:$('fc').value,cat:$('fk').value,desc:$('fs').value})}}

function importFlow(){const st={step:'file',acc:'sueldo',file:null,err:'',busy:'',sheet:null,map:null,items:[],note:''};
  const ref={year:now.getFullYear(),month:now.getMonth()+1};
  const keepScroll=fn=>{const box=$('modal').querySelector('.sheet>div');const y=box?box.scrollTop:0;fn();const nb=$('modal').querySelector('.sheet>div');if(nb)nb.scrollTop=y};
  const A=S.accounts.map(a=>[a.id,a.name]);
  const head=t=>`<div style="display:flex;justify-content:space-between;align-items:center;gap:8px"><h2 style="font-size:18px;margin:0">${t}</h2><button class="btn" data-ix="1" aria-label="Cerrar">✕</button></div>`;
  const toItems=rows=>{st.items=rows.map(r=>{const s=suggest(r.desc,r.sign,st.acc);let t={date:r.date,desc:r.desc,amount:Math.round(r.amount*100)/100,sign:r.sign,type:s.type,cat:s.cat,to:s.to,sure:s.sure};
      const probe=tx(t);t.dup=!!findDup(probe);t.on=!t.dup;return t}).sort((a,b)=>a.date.localeCompare(b.date));
    st.note=rows.some(r=>r.sign===0)?'No pude distinguir cargos de abonos en este archivo: revisa el tipo de cada fila.':'';st.step='preview'};
  // convierte una fila de la vista previa en movimiento (transferencia: el sentido depende del signo)
  const tx=t=>{const o={type:t.type,date:t.date,amount:t.amount,desc:t.desc};
    if(t.type==='tr'){const into=t.sign>0;o.acc=into?t.to:st.acc;o.to=into?st.acc:t.to}else{o.acc=st.acc;o.cat=t.cat}return o};
  async function readFile(pass){const f=st.file;st.err='';st.busy='Leyendo '+f.name+'…';draw();
    try{if(/\.pdf$/i.test(f.name)||f.type==='application/pdf'){const lines=await Importar.pdfLines(f,pass);const r=Importar.parsePdfLines(lines,ref);
        if(!r.rows.length){st.busy='';st.step='file';st.err='No encontré movimientos en este PDF. Mándale a Claude una captura de una página (puedes tapar montos y nombre) para ajustar el lector a este formato.';return draw()}
        toItems(r.rows)}
      else{st.sheet=await Importar.sheetRows(f);st.map={...st.sheet.guess};st.step='map'}}
    catch(e){if(e.password){st.step='pass';st.err=e.message==='clave-incorrecta'?'Clave incorrecta, prueba otra vez.':''}else{st.step='file';st.err='No pude leer el archivo: '+(e.message||e)}}
    st.busy='';draw()}
  function draw(){let h='';
    if(st.busy)h=head('Importar')+`<p class="empty" role="status">${esc(st.busy)}</p>`;
    else if(st.step==='file')h=head('Importar estado de cuenta')+`<label class="f">¿De qué cuenta es?<select id="iacc">${opts(A,st.acc)}</select></label>
      <label class="btn pri" style="display:flex;align-items:center;justify-content:center;cursor:pointer;position:relative">Elegir PDF, Excel o CSV<input id="ifile" type="file" accept=".pdf,.xlsx,.xls,.csv,application/pdf" style="position:absolute;opacity:0;width:1px;height:1px"></label>
      <p class="sub">Puedes importar meses anteriores para tener historial. Si un movimiento ya existe, aparece desmarcado.</p><div class="sub" role="alert" style="font-size:14px">${esc(st.err)}</div>`;
    else if(st.step==='pass')h=head('PDF con clave')+`<p class="sub" style="font-size:14px">${esc(st.file.name)} está protegido. Escribe la clave: se usa solo para abrirlo aquí y no se guarda.</p>
      <label class="f">Clave del PDF<input id="ipass" type="password" autocomplete="off" inputmode="numeric"></label><div class="sub" role="alert">${esc(st.err)}</div><button class="btn pri" id="igo">Abrir</button>`;
    else if(st.step==='map'){const H=st.sheet.headers.map((x,i)=>[String(i),x]);const sel=(k,l,opt)=>`<label class="f">${l}<select data-map="${k}">${opt?'<option value="-1">— ninguna —</option>':''}${opts(H,String(st.map[k]))}</select></label>`;
      h=head('Columnas del archivo')+`<p class="sub" style="font-size:14px">Revisa qué columna es cada cosa. Usa "Monto" si hay una sola columna con signo, o "Cargo" y "Abono" si vienen separadas.</p>
      ${sel('fecha','Fecha')}${sel('desc','Descripción',1)}${sel('monto','Monto (con signo)',1)}${sel('cargo','Cargo / egreso',1)}${sel('abono','Abono / ingreso',1)}
      <div class="sub">Primeras filas: ${st.sheet.body.slice(0,3).map(r=>esc(r.slice(0,5).join(' · '))).join('<br>')}</div><div class="sub" role="alert">${esc(st.err)}</div><button class="btn pri" id="imok">Ver movimientos</button>`}
    else{const on=st.items.filter(i=>i.on),inc=on.filter(i=>i.type==='in').reduce((s,i)=>s+i.amount,0),out=on.filter(i=>i.type==='out').reduce((s,i)=>s+i.amount,0),dups=st.items.filter(i=>i.dup).length;
      h=head(`${st.items.length} movimientos`)+`<p class="sub" style="font-size:14px">${esc(acc(st.acc).name)} · se guardarán ${on.length} · ingresos ${fmt(inc)} · egresos ${fmt(out)}${dups?` · ${dups} ya existían (desmarcados)`:''}</p>${st.note?`<p class="sub" role="status" style="font-size:14px;border:1px dashed var(--ink);border-radius:8px;padding:8px">${esc(st.note)}</p>`:''}
      <p class="sub">Toca el tipo (− + ⇄) para cambiarlo.</p>
      <div>${st.items.map((i,n)=>`<div class="row" style="align-items:flex-start;opacity:${i.on?1:.55}"><input type="checkbox" data-ion="${n}" ${i.on?'checked':''} aria-label="Incluir" style="width:22px;height:22px;margin-top:4px;flex:none">
        <div style="flex:1;min-width:0"><div class="ell" style="font-weight:500">${esc(i.desc||'(sin descripción)')}</div><div class="sub">${dmy(i.date)}/${i.date.slice(2,4)}${i.dup?' · ya existe':''}${!i.sure&&i.type!=='tr'?' · revisa categoría':''}</div>
        ${i.type==='tr'?`<select data-ito="${n}" aria-label="Cuenta propia" style="margin-top:6px;min-height:36px;border:1px solid var(--ink);border-radius:8px;background:var(--bg);font-size:14px;max-width:100%">${opts(A.filter(a=>a[0]!==st.acc).map(([v,l])=>[v,(i.sign>0?'desde ':'hacia ')+l]),i.to)}</select>`:
          `<select data-icat="${n}" aria-label="Categoría" style="margin-top:6px;min-height:36px;border:1px solid var(--ink);border-radius:8px;background:var(--bg);font-size:14px;max-width:100%">${opts((i.type==='in'?S.catsIn:S.catsOut).map(c=>[c,c]),i.cat)}</select>`}</div>
        <div style="display:flex;flex-direction:column;align-items:flex-end;gap:6px"><div class="n" style="font-weight:600">${i.type==='tr'?'⇄ '+fmt(i.amount):sg(i.type==='in'?i.amount:-i.amount)}</div><button data-ity="${n}" class="ico ${i.type}" style="background:${i.type==='in'?'var(--ink)':'var(--bg)'};color:${i.type==='in'?'var(--inv)':'var(--ink)'};cursor:pointer;width:36px;height:36px" aria-label="Cambiar tipo">${i.type==='in'?'+':i.type==='tr'?'⇄':'−'}</button></div></div>`).join('')}</div>
      <button class="btn pri" id="isave" style="position:sticky;bottom:0">Guardar ${on.length} movimientos</button><button class="btn" id="iback">Elegir otro archivo</button>`}
    sheet(h);const M=$('modal');
    M.querySelectorAll('[data-ix]').forEach(b=>b.onclick=close);
    const ia=$('iacc');if(ia)ia.onchange=()=>{st.acc=ia.value};
    const fi=$('ifile');if(fi)fi.onchange=()=>{st.file=fi.files[0];if(st.file)readFile()};
    const ip=$('ipass');if(ip){ip.focus();const go=()=>{const v=ip.value;readFile(v)};$('igo').onclick=go;ip.onkeydown=e=>{if(e.key==='Enter')go()}}
    M.querySelectorAll('[data-map]').forEach(s=>s.onchange=()=>{st.map[s.dataset.map]=+s.value});
    const mk=$('imok');if(mk)mk.onclick=()=>{const m=st.map;if(m.fecha<0||(m.monto<0&&m.cargo<0&&m.abono<0)){st.err='Elige la columna de fecha y la de monto (o cargo/abono).';return draw()}
      const rows=Importar.mapSheet(st.sheet.body,m,ref);if(!rows.length){st.err='Con esas columnas no salen movimientos. Revisa la de fecha y la de monto.';return draw()}toItems(rows);draw()};
    M.querySelectorAll('[data-ion]').forEach(c=>c.onchange=()=>{st.items[+c.dataset.ion].on=c.checked;keepScroll(draw)});
    M.querySelectorAll('[data-icat]').forEach(c=>c.onchange=()=>{const i=st.items[+c.dataset.icat];i.cat=c.value;i.sure=true;keepScroll(draw)});
    M.querySelectorAll('[data-ito]').forEach(c=>c.onchange=()=>{st.items[+c.dataset.ito].to=c.value});
    M.querySelectorAll('[data-ity]').forEach(b=>b.onclick=()=>{const i=st.items[+b.dataset.ity];const isCard=acc(st.acc).kind==='credito';
      const order=['out','in','tr'];i.type=order[(order.indexOf(i.type)+1)%3];if(isCard&&i.type==='in')i.type='tr';
      if(i.type==='tr'){i.to=i.to&&i.to!==st.acc?i.to:counterpart(st.acc,i.desc);if(isCard)i.sign=1;else if(i.sign===0)i.sign=-1}else{i.cat=i.type==='in'?(S.catsIn.includes('Otros ingresos')?'Otros ingresos':S.catsIn[0]):(S.catsOut.includes('Otros')?'Otros':S.catsOut[0]);i.sure=false;i.sign=i.type==='in'?1:-1}
      i.dup=!!findDup(tx(i));keepScroll(draw)});
    const sv=$('isave');if(sv)sv.onclick=()=>{const on=st.items.filter(i=>i.on);if(!on.length)return close();const id=uid();
      for(const i of on){const t={...tx(i),id:uid(),src:'import',imp:id};S.txs.push(t);learn(t)}
      S.imports.push({id,file:st.file.name,acc:st.acc,n:on.length,at:today});save();
      const ms={};on.forEach(i=>ms[i.date.slice(0,7)]=(ms[i.date.slice(0,7)]||0)+1);ui.ym=Object.entries(ms).sort((a,b)=>b[1]-a[1])[0][0];ui.view='movs';ui.filt='todos';close();render()};
    const bk=$('iback');if(bk)bk.onclick=()=>{st.step='file';st.items=[];draw()}}
  draw()}

function demo(){const ym=today.slice(0,7),p1=ymAdd(ym,-1),p2=ymAdd(ym,-2);const D=(m,d)=>m+'-'+pad(d);
  S.accounts.forEach(a=>{a.initialDate=D(p2,1);a.initial={sueldo:1800,yape:150,ahorro:0,io:-300}[a.id]});
  const tx=[];for(const m of [p2,p1,ym]){tx.push({type:'in',date:D(m,1),amount:2400,acc:'sueldo',cat:'Sueldo',desc:'Sueldo'},{type:'tr',date:D(m,1),amount:300,acc:'sueldo',to:'yape',desc:'Recarga Yape'},
    {type:'out',date:D(m,2),amount:186.4,acc:'io',cat:'Alimentación',desc:'Supermercado'},{type:'out',date:D(m,2),amount:54.9,acc:'io',cat:'Servicios',desc:'Suscripciones'},{type:'out',date:D(m,1),amount:18,acc:'yape',cat:'Alimentación',desc:'Yape · almuerzo'});
    if(m!==ym)tx.push({type:'tr',date:D(m,12),amount:560,acc:'sueldo',to:'io',desc:'Pago tarjeta iO'},{type:'out',date:D(m,15),amount:59.9,acc:'io',cat:'Servicios',desc:'Plan de celular'},{type:'out',date:D(m,20),amount:95,acc:'yape',cat:'Movilidad',desc:'Taxis del mes'},{type:'out',date:D(m,24),amount:120,acc:'sueldo',cat:'Ocio',desc:'Salida'})}
  S.txs=tx.map(t=>({...t,id:uid(),src:'ejemplo'}));S.recurring=[{id:uid(),name:'Sueldo',type:'in',amount:2400,day:1,acc:'sueldo'},{id:uid(),name:'Plan de celular',type:'out',amount:59.9,day:15,acc:'io'},{id:uid(),name:'Suscripciones',type:'out',amount:54.9,day:2,acc:'io'}];save();render()}

document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b||b.closest('.sheet'))return;const d=b.dataset;
  if(d.go){ui.view=d.go;render();scrollTo(0,0)}
  else if(d.ym){ui.ym=ymAdd(ui.ym,+d.ym);render()}
  else if(d.filt){ui.filt=d.filt;render()}
  else if(d.esc){ui.esc=d.esc;render()}
  else if(d.edit)txForm(S.txs.find(t=>t.id===d.edit))
  else if(d.acc)accForm(acc(d.acc))
  else if(d.rec)recForm(d.rec==='new'?null:S.recurring.find(r=>r.id===d.rec))
  else if(d.demo)demo()
  else if(d.inbox)review()
  else if(d.imp)importFlow()
  else if(d.undo){if(b.dataset.sure){const i=S.imports.find(x=>x.id===d.undo);S.txs=S.txs.filter(t=>t.imp!==d.undo);S.imports=S.imports.filter(x=>x.id!==d.undo);save();render()}else{b.dataset.sure=1;b.textContent='¿Seguro?'}}
  else if(d.clrules){S.rules=[];save();render()}
  else if(d.dl){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(S,null,1)],{type:'application/json'}));a.download='el-financiero-respaldo-'+today+'.json';S.lastBackup=today;save();setTimeout(render,300);document.body.appendChild(a);a.click();a.remove()}
  else if(d.delcat){S.catsOut.splice(+d.delcat,1);save();render()}
  else if(d.addcat){const v=$('newcat').value.trim();if(v&&!S.catsOut.includes(v)){S.catsOut.push(v);save();render()}}
  else if(d.backup){$('bk').innerHTML=`<textarea id="bkt" readonly aria-label="Respaldo">${esc(JSON.stringify(S))}</textarea><button class="btn" id="cp" style="margin-top:8px">Copiar</button>`;$('cp').onclick=()=>{navigator.clipboard.writeText(JSON.stringify(S)).then(()=>$('cp').textContent='Copiado',()=>{$('bkt').select();$('cp').textContent='Selecciónalo y cópialo'})}}
  else if(d.restore){$('bk').innerHTML=`<textarea id="rst" aria-label="Pega tu respaldo" placeholder="Pega aquí tu respaldo"></textarea><button class="btn pri" id="rok" style="margin-top:8px">Restaurar</button><div id="rer" class="sub" role="alert"></div>`;$('rok').onclick=()=>{try{const o=JSON.parse($('rst').value);if(!o.accounts||!o.txs)throw 0;S=o;save();render()}catch(x){$('rer').textContent='Ese texto no es un respaldo válido.'}}}
  else if(d.wipe){if(b.dataset.sure){S=fresh();save();render()}else{b.dataset.sure=1;b.textContent='Toca otra vez: se borra todo'}}
});
$('fab').onclick=()=>txForm(null);
render();loadInbox().then(()=>{if(location.search.includes('compartido')){try{history.replaceState(null,'',location.pathname)}catch(e){}if(inbox.length)review()}});
try{if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{})}catch(e){}
try{navigator.storage&&navigator.storage.persist&&navigator.storage.persist()}catch(e){}

}
