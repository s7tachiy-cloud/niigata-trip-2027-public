/* 旅のしおり。データは4種類: items=予定 places=場所 money=お金 todos=やること。
   trips/*.json が元データ。画面での変更は edits（1件1文書）に重ねて保存し、元データは書き換えない。 */
{
const SHARE=window.SHARE||''; /* 共有用: 1つの旅行だけを見せ、お金と編集を出さない。印とメモは見る人の端末だけに残る */
const $=s=>document.querySelector(s), app=$('#app'), dlg=$('#dlg');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const url=u=>/^https:\/\//.test(u||'')?esc(u):'';
const yen=n=>'¥'+Math.round(n).toLocaleString('ja-JP');
const DOW='日月火水木金土', dt=s=>{const[a,b,c]=s.split('-').map(Number);return new Date(a,b-1,c)};
const md=s=>{const d=dt(s);return`${d.getMonth()+1}/${d.getDate()}`}, dow=s=>DOW[dt(s).getDay()];
const iso=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const span=t=>Math.round((dt(t.end)-dt(t.start))/864e5)+1;
const clock=tz=>{try{const p=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:tz,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date()).map(x=>[x.type,x.value]));return{d:`${p.year}-${p.month}-${p.day}`,t:`${p.hour}:${p.minute}`}}catch{const n=new Date();return{d:iso(n),t:n.toTimeString().slice(0,5)}}};
const IC={plan:'<path d="M5 4h14v16H5zM5 9h14M9 2v4M15 2v4M9 13h6M9 16h4"/>',place:'<path d="M12 21s7-6.5 7-12a7 7 0 1 0-14 0c0 5.500 7 12 7 12z"/><circle cx="12" cy="9" r="2.500"/>',prep:'<path d="M4 6l2 2 3-4M4 13l2 2 3-4M4 20l2 2 3-4M13 6h7M13 13h7M13 20h7"/>',money:'<path d="M6 4l6 8 6-8M12 12v8M7 13h10M7 17h10"/>',back:'<path d="M15 5l-7 7 7 7"/>'};
const svg=k=>`<svg viewBox="0 0 24 24" aria-hidden="true">${IC[k]}</svg>`;
const KIND={see:'見る',eat:'食べる',buy:'買う',stay:'泊まる',move:'移動',do:'その他'}, ST={go:'行く',maybe:'候補',went:'行った',next:'次回'};

/* ---- 保存 ---- */
let INDEX=[], RAW={}, edits={}, pend={}, db=null, chain={};
const ls={get(k,d){try{return JSON.parse(localStorage.getItem(k))??d}catch{return d}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch{}}};
edits=ls.get('tabi-edits',{}); pend=ls.get('tabi-pend',{});
const key=(t,l,id)=>`${t}__${l}__${id}`.replace(/[^\w-]/g,'_');
const keep=()=>{ls.set('tabi-edits',edits);ls.set('tabi-pend',pend)};
function push(k){ if(!db)return; chain[k]=(chain[k]||Promise.resolve()).then(async()=>{const v=edits[k];if(!v||!pend[k])return;await db.doc('edits/'+k).set(JSON.parse(JSON.stringify(v)));if(edits[k]===v){delete pend[k];keep()}}).catch(()=>toast('この端末に保存しました。次に開いたとき同期します')) }
function save(t,l,id,patch){const k=key(t,l,id);edits[k]={...(edits[k]||{trip:t,list:l,id}),...patch,at:Date.now()};pend[k]=1;keep();push(k);render()}
const ed=(t,l,id)=>edits[key(t,l,id)]||{};
async function sync(){if(SHARE)return;try{db=await window.claude?.use?.('db')}catch{db=null} if(!db)return;let first=true;
 db.collection('edits').onSnapshot(s=>{if(first&&s.metadata?.fromCache)return;const n={};s.docs.forEach(d=>{const v=d.data();n[d.id]=v});for(const k in pend)if(edits[k])n[k]=edits[k];const ch=JSON.stringify(n)!==JSON.stringify(edits);edits=n;keep();if(first){first=false;Object.keys(pend).forEach(push)}if(ch&&!dlg.open)render()},()=>{})}
let tt;const toast=m=>{const e=$('#toast');e.textContent=m;e.hidden=false;clearTimeout(tt);tt=setTimeout(()=>e.hidden=true,2600)};

/* ---- コードで増やす旅行 ----
   p/<番号>.bin に旅行1つを暗号化して置き、コードを知る人だけが開ける。番号も鍵もコードから作るので、コードが無いと旅行名も分からない。
   中身は端末の PC(caches) に残し、圏外でも開ける。V で始まる名前は sw.js が消すので、別の名前にする */
const PC='shiori-packs', IMG={}, pic=i=>esc(IMG[i]||`i/${i}`), enc=new TextEncoder();
let packs=SHARE?[]:ls.get('tabi-packs',[]); /* [{code,n,v,meta}] */
const norm=c=>{let x=String(c||'').normalize('NFKC');const m=x.match(/add=([\w-]+)/);return(m?m[1]:x).toUpperCase().replace(/[^A-Z0-9]/g,'')};
const show=c=>c.match(/.{1,4}/g).join('-'), plink=c=>`${location.origin}${location.pathname}#add=${show(c)}`;
const num=async c=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode('tabi-no:'+c)))].slice(0,10).map(b=>b.toString(16).padStart(2,'0')).join('');
async function unpack(c,buf){const k=await crypto.subtle.importKey('raw',enc.encode(c),'PBKDF2',false,['deriveKey']),key=await crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt:enc.encode('tabi-key'),iterations:200000},k,{name:'AES-GCM',length:256},false,['decrypt']);
 const o=await crypto.subtle.decrypt({name:'AES-GCM',iv:buf.slice(0,12)},key,buf.slice(12)),n=new DataView(o).getUint32(0),h=JSON.parse(new TextDecoder().decode(new Uint8Array(o,4,n)));let at=4+n;for(const[f,z]of h.imgs){if(!IMG[f])IMG[f]=URL.createObjectURL(new Blob([new Uint8Array(o,at,z)],{type:'image/jpeg'}));at+=z}return h}
const setIndex=m=>{INDEX=[...INDEX.filter(t=>t.id!==m.id),m]};
async function addPack(input){const c=norm(input);if(c.length!==16)throw Error('コードは英数字16文字です。最初から最後まで貼ってください');const n=await num(c);let r;
 try{r=await fetch(`p/${n}.bin`,{cache:'no-cache'})}catch{throw Error('通信できませんでした。電波のある所でもう一度試してください')}
 if(r.status===404)throw Error('このコードの旅行は見つかりませんでした。文字を確かめてください');if(!r.ok)throw Error('読み込めませんでした。少し待ってもう一度試してください');
 const buf=await r.arrayBuffer();let h;try{h=await unpack(c,buf)}catch{throw Error('旅行を開けませんでした。もう一度試してください')}
 if(INDEX.some(t=>t.id===h.meta.id)&&!packs.some(p=>p.meta.id===h.meta.id))throw Error('この旅行は最初から入っています');
 try{await(await caches.open(PC)).put(`p/${n}.bin`,new Response(buf))}catch{}
 const old=packs.find(p=>p.meta.id===h.meta.id);if(old&&old.n!==n)caches.open(PC).then(k=>k.delete(`p/${old.n}.bin`)).catch(()=>{});
 packs=[...packs.filter(p=>p.meta.id!==h.meta.id),{code:c,n,v:h.v,meta:h.meta}];ls.set('tabi-packs',packs);setIndex(h.meta);RAW[h.meta.id]=h.data;return h.meta}
async function openPack(p){let buf;try{buf=await(await(await caches.open(PC)).match(`p/${p.n}.bin`))?.arrayBuffer()}catch{}if(!buf)return void await addPack(p.code);RAW[p.meta.id]=(await unpack(p.code,buf)).data;
 fetch(`p/${p.n}.txt`,{cache:'no-store'}).then(r=>r.ok?r.text():'').then(async v=>{if(v&&v.trim()!==p.v){await addPack(p.code);if(!dlg.open)render();toast('旅行の内容が新しくなりました')}}).catch(()=>{})}
function dropPack(id){const p=packs.find(x=>x.meta.id===id);if(!p)return;packs=packs.filter(x=>x!==p);ls.set('tabi-packs',packs);INDEX=INDEX.filter(t=>t.id!==id);delete RAW[id];caches.open(PC).then(k=>k.delete(`p/${p.n}.bin`)).catch(()=>{})}
function packSheet(v='',msg=''){open(`<div class="in"><h2>コードで旅行を追加</h2><p>受け取ったコードかリンクを貼ると、その旅行がこのアプリに入ります。</p><form id="pf"><label>コードかリンク<input id="pc" type="text" autocomplete="off" autocapitalize="characters" spellcheck="false" value="${esc(v)}" placeholder="XXXX-XXXX-XXXX-XXXX"></label><p id="pm" class="lbl" role="status">${esc(msg)}</p><div class="btns"><button class="p" type="submit">追加する</button></div></form>${packs.length?`<h3 class="sec">追加した旅行</h3><p class="lbl">コードを渡した人は、同じ内容を見られます。</p>${packs.map(p=>`<div class="body"><h3>${esc(p.meta.title)}（${esc(p.meta.start.slice(0,4))}年）${p.meta.nomoney?'・お金なし':''}</h3><p>${esc(show(p.code))}</p></div><div class="btns"><button data-psend="${esc(p.code)}">リンクを送る</button><button data-pdrop="${esc(p.meta.id)}">外す</button></div>`).join('')}`:''}</div>`)}
async function byLink(raw){const c=norm(raw);history.replaceState(null,'',location.pathname+location.search);try{const m=await addPack(c);go(`t-${m.id}-plan`);
 if(window.PWA&&!(navigator.standalone||matchMedia('(display-mode: standalone)').matches))setTimeout(()=>open(`<div class="in"><h2>${esc(m.title)}を開きました</h2><p>ホーム画面のアプリにも入れるには、このコードをコピーし、アプリの最初の画面にある「コードで旅行を追加」に貼ってください。</p><div class="body"><p style="font-size:20px;font-weight:700">${esc(show(c))}</p></div><div class="btns"><button class="p" data-pcopy="${esc(show(c))}">コードをコピー</button><button data-close>このまま見る</button></div></div>`),300)}catch(e){await route();packSheet(show(c)||'',e.message)}}

/* ---- 元データ＋変更を重ねる ---- */
function trips(){const m=new Map(INDEX.map(t=>[t.id,t]));for(const e of Object.values(edits))if(e.list==='trip'){if(e.del)m.delete(e.id);else if(e.data)m.set(e.id,{...(m.get(e.id)||{}),...e.data,id:e.id})}return[...m.values()].filter(t=>t.start&&t.end)}
function load(id){const base=RAW[id]||{days:[],items:[],places:[],money:[],todos:[],choices:[],links:[],help:[],credits:{}};const meta=trips().find(t=>t.id===id);if(!meta)return null;const T={...base,...meta};
 for(const l of['items','places','money','todos']){const m=new Map(base[l].map(x=>[x.id,x]));for(const e of Object.values(edits))if(e.trip===id&&e.list===l){if(e.del)m.delete(e.id);else if(e.data)m.set(e.id,{...(m.get(e.id)||{}),...e.data,id:e.id})}T[l]=[...m.values()]}
 const days=new Map(base.days.map(d=>[d.date,d]));T.days=[];for(let d=dt(T.start),i=0;d<=dt(T.end)&&i<90;d.setDate(d.getDate()+1),i++){const k=iso(d);T.days.push({hints:[],title:'',...days.get(k),date:k,...(ed(id,'day',k).data||{})})}
 T.sel={};for(const c of T.choices){const v=ed(id,'sel',c.id).val;T.sel[c.id]=c.opts.some(o=>o.id===v)?v:c.opts[0].id}
 T.on=x=>!x.when||Object.entries(x.when).every(([k,v])=>v.includes(T.sel[k]));
 T.st=x=>{const e=ed(id,'mark',x.id);return e.st??(x.done?1:0)};T.memo=x=>ed(id,'mark',x.id).memo||'';
 T.P=Object.fromEntries(T.places.map(p=>[p.id,p]));T.used=new Set(T.items.filter(T.on).map(x=>x.place));T.places=T.places.filter(T.on);T.todos=T.todos.filter(x=>T.on(x)&&(!x.use||T.used.has(x.use)));return T}
function dayItems(T,date){const a=T.items.filter(x=>x.date===date&&T.on(x)).map((x,i)=>({x,i}));const mine=a.filter(o=>o.x.user&&o.x.time),rest=a.filter(o=>!(o.x.user&&o.x.time)).map(o=>o.x);for(const{x}of mine){let k=rest.findIndex(r=>r.time&&r.time>x.time);k<0?rest.push(x):rest.splice(k,0,x)}return T.choices.length?rest.map((x,i)=>[x,i]).sort((a,b)=>(a[0].time||'').localeCompare(b[0].time||'')||a[1]-b[1]).map(a=>a[0]):rest}

/* ---- 画面 ---- */
let R={},ui={kind:'eat',st:'',q:''};
const go=h=>{if(location.hash==='#'+h)render();else location.hash=h};
function parse(){const h=decodeURIComponent(location.hash.slice(1));const m=h.match(/^t-(.+?)-(plan|place|prep|money)(?:-(\d+))?$/);return m?{id:m[1],tab:m[2],day:m[3]}:{}}
async function route(){const ad=location.hash.match(/^#add=(.+)/);if(ad&&!SHARE)return byLink(ad[1]);const p=SHARE?{tab:'plan',...parse(),id:SHARE}:parse();if(SHARE&&p.tab==='money')p.tab='plan';if(p.id&&!RAW[p.id]&&INDEX.some(t=>t.id===p.id)){const pk=packs.find(x=>x.meta.id===p.id);try{if(pk)await openPack(pk);else RAW[p.id]=await(await fetch(`data-${p.id}.json`)).json()}catch{toast('読み込めませんでした。もう一度開いてください')}}R=p;ui.q='';ui.st='';render();const cur=R.tab==='plan'&&$('.cur');cur?cur.scrollIntoView({block:'center'}):scrollTo(0,0)}
function render(){const y=scrollY;const t0=R.id&&trips().find(t=>t.id===R.id);if(t0){if(t0.nomoney&&R.tab==='money')R.tab='plan';trip()}else home();scrollTo(0,y)}

function nowNext(T){const c=clock(T.tz);if(c.d<T.start||c.d>T.end)return null;const a=dayItems(T,c.d).filter(x=>x.time);let i=-1;a.forEach((x,k)=>{if(x.time<=c.t)i=k});return{c,cur:a[i],next:a[i+1]}}
const nn=(T,n)=>`<div class="now"><div class="w">${[['いま',n.cur],['次',n.next]].filter(x=>x[1]).map(([l,x])=>`<div><i>${l} </i><b>${esc(x.time)} ${esc(x.title)}</b></div>`).join('')||'<div><b>今日の予定は終わりました</b></div>'}</div></div>`;
function home(){document.documentElement.style.setProperty('--c','#1b1917');const a=trips(),t0=iso(new Date());const live=a.find(t=>{const d=clock(t.tz).d;return d>=t.start&&d<=t.end});
 const soon=a.filter(t=>t!==live&&t.start>t0).sort((x,y)=>x.start<y.start?-1:1),past=a.filter(t=>t!==live&&t.start<=t0).sort((x,y)=>x.start<y.start?1:-1);
 const band=t=>`<button class="band" style="--c:${esc(t.color)}" data-go="t-${esc(t.id)}-plan"><div class="w"><div><h3>${esc(t.title)}</h3><p>${esc(t.sub)}</p></div><div class="d"><b>${md(t.start)}</b>${t.start.slice(0,4)}年 ${span(t)}日間</div></div></button>`;
 const ALONE=navigator.standalone||matchMedia('(display-mode: standalone)').matches;let h='',top=soon[0]&&soon[0].cover&&!live?soon[0]:null;if(window.PWA&&!ALONE)h+=`<div class="inst"><div class="w"><b>先にホーム画面へ追加してください</b><p>共有ボタン → 「ホーム画面に追加」 → 「追加」。できたアイコンから開くと、全画面・圏外でも使えます。ここで入れた記録は、アイコンの方には引き継がれません。</p></div></div>`;if(live){const T=RAW[live.id]&&load(live.id),n=T&&nowNext(T);h+=`<button class="hero" style="--c:${esc(live.color)}" data-go="t-${esc(live.id)}-plan">${live.cover?`<img src="${pic(live.cover)}" alt="">`:'<div style="height:220px"></div>'}<div class="cap"><div class="w"><p>旅行中・${Math.round((dt(clock(live.tz).d)-dt(live.start))/864e5)+1}日目</p><h1>${esc(live.title)}</h1></div></div></button>${n?`<div style="--c:${esc(live.color)}">${nn(T,n)}</div>`:''}`}
 else if(top){soon.shift();const n=Math.round((dt(top.start)-dt(clock(top.tz).d))/864e5);h+=`<button class="hero" style="--c:${esc(top.color)}" data-go="t-${esc(top.id)}-plan"><img src="${pic(top.cover)}" alt=""><div class="cap"><div class="w"><p>${n===0?'今日から':`あと${n}日`}・${md(top.start)}〜${md(top.end)}</p><h1>${esc(top.title)}</h1></div></div></button>`}
 else h+='<div class="w sa" style="padding-block:34px 4px"><h1 style="font-size:40px">旅のしおり</h1></div>';
 h+=`<div class="shelf">${soon.length?`<div class="w"><h2>これから</h2></div>${soon.map(band).join('')}`:''}${past.length?`<div class="w"><h2>これまで</h2></div>${past.map(band).join('')}`:''}</div><button class="add" data-act="newtrip">新しい旅行を作る</button><button class="add" style="margin:0" data-act="pack">コードで旅行を追加</button>${window.PWA?'<button class="add" style="margin:0" data-act="backup">記録の控えをとる・戻す</button>':''}`;
 app.innerHTML=h;document.title='旅のしおり'}

function trip(){const T=load(R.id);document.documentElement.style.setProperty('--c',T.color||'#444');document.title=T.title+(SHARE?'旅行のしおり':' | 旅のしおり');
 const c=clock(T.tz);if(R.day==null){const i=T.days.findIndex(d=>d.date===c.d);R.day=i<0?0:i}R.day=Math.min(+R.day,T.days.length-1);
 const top=`<header class="top"><div class="w">${SHARE?'':`<button data-go="home" aria-label="一覧へ戻る">${svg('back')}</button>`}<h1>${esc(T.title)}</h1><span>${md(T.start)}〜${md(T.end)}・${T.people}人</span></div>${R.tab==='plan'?`<nav class="days" aria-label="日付">${T.days.map((d,i)=>`<button data-day="${i}" aria-pressed="${i===R.day}">${md(d.date)}<small>${d.date===c.d?'今日':dow(d.date)}</small></button>`).join('')}</nav>`:''}</header>`;
 const old=$('.days')?.scrollLeft;
 app.innerHTML=top+`<main>${{plan,place,prep,money}[R.tab](T)}</main><nav class="tabs" aria-label="画面"><div class="w"${SHARE||T.nomoney?' style="grid-template-columns:repeat(3,1fr)"':''}>${[['plan','日程'],['place','場所'],['prep','準備'],['money','お金']].filter(x=>!(SHARE||T.nomoney)||x[0]!=='money').map(([k,l])=>`<button data-go="t-${esc(T.id)}-${k}" aria-pressed="${R.tab===k}">${svg(k)}${l}</button>`).join('')}</div></nav>`;
 const d=$('.days');if(d){if(old!=null)d.scrollLeft=old;const b=d.querySelector('[aria-pressed=true]');if(b&&(b.offsetLeft<d.scrollLeft||b.offsetLeft+b.offsetWidth>d.scrollLeft+d.clientWidth))d.scrollLeft=b.offsetLeft-60}}

function plan(T){const D=T.days[R.day],its=dayItems(T,D.date),n=nowNext(T),today=n&&n.c.d===D.date;const all=T.items.filter(x=>x.date===D.date);
 const ch=T.choices.filter(c=>(!c.day||c.day===D.date)&&T.items.some(x=>(c.day||x.date===D.date)&&x.when?.[c.id]&&Object.entries(x.when).every(([k,v])=>k===c.id||v.includes(T.sel[k]))));
 const li=x=>{const p=T.P[x.place],s=T.st(x),strip=x.imgs?.length>(x.kind==='move'?0:1)?x.imgs:null,im=!strip&&(x.img||(x.kind!=='move'&&p?.img)),cur=today&&n.cur===x;const m=x.kind==='move';
  return`<li><button class="it ${m?'mv':''} ${im&&!m?'im':''} ${s===1?'done':s===-1?'skip':''} ${cur?'cur':''}" data-item="${esc(x.id)}"><time>${esc(x.time||x.label||'')}${x.end&&!m?`<small>${esc(x.end)}</small>`:''}</time><span class="b"><strong>${m&&x.mode&&!x.title.includes(x.mode)?esc(x.mode)+(x.dur?' '+esc(x.dur):'')+'　':''}${esc(x.title)}${x.book?`<span class="tag">${esc(x.book)}</span>`:''}</strong>${im&&!m?`<img src="${pic(im)}" alt="" loading="lazy">`:''}${(T.memo(x)||x.note||x.log||(!m&&p?.line&&p.line.replace(/。$/,'')!==x.title))?`<p>${esc(T.memo(x)||x.note||x.log||p.line)}</p>`:''}</span></button>${strip?`<div class="ph">${strip.map((g,k)=>`<button data-item="${esc(x.id)}" data-n="${k}" aria-label="${esc(x.title)}の写真 ${k+1}"><img src="${pic(g)}" alt="" loading="lazy"></button>`).join('')}</div>`:''}</li>`};
 const st=T.P[(D.stays||[]).find(s=>T.on(s))?.id||D.stay];
 return`${today?nn(T,n):''}${D.img?`<img class="cover" src="${pic(D.img)}" alt="">`:''}<div class="w"><div class="dh"><h2>${esc(D.title||`${R.day+1}日目`)}</h2>${D.line?`<p>${esc(D.line)}</p>`:''}${st?`<p>泊まる所：<a href="#" data-place="${esc(st.id)}">${esc(st.name)}</a></p>`:''}</div>
 ${T.record==='plan'&&T.source?`<p class="lbl">出発前の予定表です（${esc(T.source)}）</p>`:''}
 ${ch.length>2?'<div class="chs">':''}${ch.map(c=>`<button class="ch" data-choice="${esc(c.id)}"><small>${esc(c.label)}</small><b>${esc(c.opts.find(o=>o.id===T.sel[c.id])?.label)}</b></button>`).join('')}${ch.length>2?'</div>':''}
 <ul class="tl">${its.map(li).join('')||'<li class="empty">まだ予定がありません</li>'}</ul>
 ${D.hints?.length?`<details><summary>困ったとき・補足（${D.hints.length}）</summary>${D.hints.map(h=>`<h3>${esc(h[0])}</h3><p>${esc(h[1])}</p>`).join('')}</details>`:''}
 ${SHARE?'':'<button class="plus" data-form="items">予定を追加</button>'}</div>`}

function placeList(T){let a=T.places.filter(p=>p.kind===ui.kind);if(ui.st)a=a.filter(p=>pst(T,p)===ui.st);if(ui.q){const q=ui.q.normalize('NFKC').toLowerCase();a=T.places.filter(p=>p.kind!=='dish'&&[p.name,p.local,p.line,p.area,p.went].join(' ').normalize('NFKC').toLowerCase().includes(q))}
 const g=new Map();a.forEach(p=>{const k=p.area||'';g.has(k)?g.get(k).push(p):g.set(k,[p])});
 return[...g].map(([k,v])=>`${k?`<h3 class="ar">${esc(k)}</h3>`:''}${v.map(p=>{const s=pst(T,p);return`<button class="pl" data-place="${esc(p.id)}"><strong>${esc(p.name)}${s?`<span class="tag ${s==='went'?'f':''}">${ST[s]}</span>`:''}${p.tag?`<span class="tag">${esc(p.tag)}</span>`:''}</strong>${p.img?`<img src="${pic(p.img)}" alt="" loading="lazy">`:''}<p>${esc(p.went||p.line||p.addr||'')}</p></button>`}).join('')}`).join('')||'<p class="empty">まだありません</p>'}
const pst=(T,p)=>ed(T.id,'mark',p.id).ps||(p.auto?(T.used.has(p.id)?'go':'maybe'):p.state);
function place(T){const n=k=>T.places.filter(p=>p.kind===k).length;const dish=T.places.filter(p=>p.kind==='dish'),sts=[...new Set(T.places.filter(p=>p.kind===ui.kind).map(p=>pst(T,p)))].filter(Boolean);
 return`<div class="w"><div class="seg">${['eat','see','buy','stay'].filter(k=>n(k)||k===ui.kind).map(k=>`<button data-kind="${k}" aria-pressed="${ui.kind===k}">${KIND[k]} ${n(k)}</button>`).join('')}</div><input id="q" type="search" placeholder="店・場所をさがす" aria-label="店・場所をさがす" value="${esc(ui.q)}">
 ${ui.kind==='eat'&&dish.length&&!ui.q?`<h3 class="ar">食べたい名物</h3><div class="dishes">${dish.map(p=>`<button data-place="${esc(p.id)}">${p.img?`<img src="${pic(p.img)}" alt="" loading="lazy">`:''}<b>${pst(T,p)==='went'?'✓ ':''}${esc(p.name)}</b></button>`).join('')}</div>`:''}
 ${sts.length>1?`<div class="seg s" style="padding-top:12px">${['',...sts].map(s=>`<button data-st="${s}" aria-pressed="${ui.st===s}">${s?ST[s]:'すべて'}</button>`).join('')}</div>`:''}<div id="pl">${placeList(T)}</div>${SHARE?'':'<button class="plus" data-form="places">場所を追加</button>'}</div>`}

function prep(T){const bk=T.items.filter(x=>x.book&&T.on(x)),td=T.todos.filter(x=>!x.pack),pk=T.todos.filter(x=>x.pack);const ck=x=>`<button class="ck" data-todo="${esc(x.id)}" aria-pressed="${T.st(x)===1}"><i>✓</i><span><b>${esc(x.title)}</b>${x.due||x.note?`<small>${x.due?esc(x.due)+'まで　':''}${esc(x.note||'')}</small>`:''}</span></button>`;
 const left=td.filter(x=>T.st(x)!==1).length;
 return`<div class="w">${SHARE?'':`<h2 class="sec">やること${td.length?`　残り${left}`:''}</h2>${[...td].sort((a,b)=>(T.st(a)===1)-(T.st(b)===1)).map(ck).join('')||'<p class="empty">ありません</p>'}<button class="plus" data-form="todos">やることを追加</button>`}
 ${bk.length?`<h2 class="sec">予約・購入済み</h2>${bk.map(x=>`<button class="row" data-item="${esc(x.id)}"><span>${esc(x.title)}<small>${esc(x.book)}</small></span><b>${md(x.date)} ${esc(x.time||'')}</b></button>`).join('')}`:''}
 ${pk.length?`<h2 class="sec">持ち物</h2>${pk.map(ck).join('')}`:''}
 ${T.help?.length?`<h2 class="sec">困ったとき</h2>${T.help.map(h=>`<div class="row"><span>${esc(h[0])}</span><a href="tel:${esc(h[1].replace(/[^+\d]/g,''))}"><b>${esc(h[1])}</b></a></div>`).join('')}`:''}
 ${T.links?.length?`<h2 class="sec">くわしく見る</h2>${T.links.map(l=>`<div class="row"><a href="${url(l.u)}" target="_blank" rel="noopener">${esc(l.t)}</a></div>`).join('')}`:''}
 ${SHARE?'':'<button class="plus" data-act="edittrip">旅行の名前・日付を直す</button>'}</div>`}

function settle(T,m){const n=T.names||['自分','同行者'];if(T.people!==2||!m.some(x=>x.by))return null;const s=m.filter(x=>x.to==='みんな'&&x.yen),sum=a=>a.reduce((p,x)=>p+(x.yen||0),0),sh=sum(s);const bal=sum(m.filter(x=>x.by===n[0]&&x.to!=='対象外'))-sh/2-sum(m.filter(x=>x.to===n[0]));return{sh,bal,n,none:sum(s.filter(x=>!x.by))}}
function money(T){const m=T.money.filter(T.on),ok=m.filter(x=>x.yen!=null),sum=a=>a.reduce((p,x)=>p+x.yen,0),tot=sum(ok),paid=sum(ok.filter(x=>x.state==='paid')),un=m.length-ok.length;const S=settle(T,m);const cats={};ok.forEach(x=>cats[x.cat||'その他']=(cats[x.cat||'その他']||0)+x.yen);const C=Object.entries(cats).sort((a,b)=>b[1]-a[1]),mx=C[0]?.[1]||1;
 return`<div class="w"><div class="sum"><p>${T.people}人の合計</p><strong>${yen(tot)}</strong><p>${S?`1人の割り勘分 ${yen(S.sh/2)}`:`1人あたり ${yen(tot/T.people)}`}${paid&&paid<tot?`・支払済み ${yen(paid)}`:''}${un?`・金額が未定のもの ${un}件`:''}</p>${T.moneynote?`<p>${esc(T.moneynote)}</p>`:''}</div>
 ${S?`<div class="set"><p>割り勘の精算</p><b>${Math.abs(S.bal)<1?'精算なし':S.bal>0?`${esc(S.n[1])} → ${esc(S.n[0])} ${yen(S.bal)}`:`${esc(S.n[0])} → ${esc(S.n[1])} ${yen(-S.bal)}`}</b><p>2人で割る分 ${yen(S.sh)}${S.none?`（うち払った人が未入力 ${yen(S.none)}）`:''}</p></div>`:''}
 ${C.map(([k,v])=>`<div class="bar"><span>${esc(k)}</span><i style="width:${v/mx*100}%"></i><b>${yen(v)}</b></div>`).join('')}<button class="plus" data-form="money">支出を追加</button>
 <h2 class="sec">明細</h2>${m.map(x=>`<button class="row" data-money="${esc(x.id)}"><span>${esc(x.title)}<small>${[x.date&&md(x.date),x.by&&x.by+'が支払い',x.to&&x.to!=='みんな'&&(x.to==='対象外'?'精算しない':x.to+'の分'),x.state==='plan'&&'見込み',x.note].filter(Boolean).map(esc).join('・')}</small></span><b>${x.yen==null?'未定':yen(x.yen)}</b></button>`).join('')||'<p class="empty">まだありません</p>'}</div>`}

/* ---- 詳細 ---- */
function open(h){dlg.innerHTML='<button class="x" data-close aria-label="閉じる">✕</button>'+h;if(!dlg.open)dlg.showModal();dlg.scrollTop=0;galGo()}
const kv=a=>{const b=a.filter(x=>x[1]);return b.length?`<dl class="kv">${b.map(([k,v])=>`<dt>${k}</dt><dd>${esc(v)}</dd>`).join('')}</dl>`:''};
const links=p=>{const a=[p.map&&['地図を開く',p.map],p.url&&['公式・店のページ',p.url]].filter(x=>x&&url(x[1]));return a.length?`<div class="btns">${a.map(([t,u],i)=>`<a class="${i?'':'p'}" href="${url(u)}" target="_blank" rel="noopener">${t}</a>`).join('')}</div>`:''};
const pbody=(T,p)=>kv([['営業',p.hours],['料金',p.price],['予約',p.book],['行き方',p.access],['住所',p.addr],['電話',p.tel],['記録',p.went]])+`<div class="body">${(p.body||[]).map(([h,t])=>`<h3>${esc(h)}</h3><p>${esc(t)}</p>`).join('')}</div>${p.img&&T.credits?.[p.img]?`<p class="cr">写真：${esc(T.credits[p.img])}</p>`:''}`;
/* 写真が2枚以上なら横に送って見る。n は最初に出す番号 */
const im=(i,a,n=0)=>a?.length>1?`<div class="gal" data-n="${n}" tabindex="0" aria-label="写真 ${a.length}枚">${a.map((g,k)=>`<img src="${pic(g)}" alt="写真 ${k+1}/${a.length}">`).join('')}</div><p class="gc">${n+1} / ${a.length}　横に送ると次の写真</p>`:(a?.[0]||i)?`<img src="${pic(a?.[0]||i)}" alt="">`:'';
const galGo=()=>{const g=dlg.querySelector('.gal');if(!g)return;g.scrollLeft=g.clientWidth*g.dataset.n;g.onscroll=()=>{const k=Math.round(g.scrollLeft/g.clientWidth);g.nextElementSibling.textContent=`${k+1} / ${g.children.length}　横に送ると次の写真`}};
function itemSheet(id,n){const T=load(R.id),x=T.items.find(i=>i.id===id);if(!x)return;const p=T.P[x.place],s=T.st(x);
 open(`${im(x.img||p?.img,x.imgs,+n||0)}<div class="in"><h2>${esc(x.title)}</h2><p>${md(x.date)}（${dow(x.date)}）${esc(x.time||x.label||'')}${x.end?'〜'+esc(x.end):''}${x.mode?'　'+esc(x.mode):''}${x.dur?' '+esc(x.dur):''}</p>${x.note?`<div class="body"><p>${esc(x.note)}</p></div>`:''}${x.log?`<div class="body"><h3>実際は</h3><p>${esc(x.log)}</p></div>`:''}${links({map:x.map||p?.map,url:x.url||p?.url})}
 ${x.kind!=='move'?`<div class="btns"><button data-mark="1" data-id="${esc(id)}" aria-pressed="${s===1}">行った</button><button data-mark="-1" data-id="${esc(id)}" aria-pressed="${s===-1}">やめた</button></div>`:''}
 <label class="lbl">メモ<textarea id="memo" data-id="${esc(id)}" rows="2">${esc(T.memo(x))}</textarea></label>${p?(p.line&&p.line!==x.note?`<div class="body"><h3>${esc(p.name)}</h3><p>${esc(p.line)}</p></div>`:'')+pbody(T,p):''}${SHARE?'':`<div class="btns"><button data-form="items" data-id="${esc(id)}">直す</button><button data-del="items" data-id="${esc(id)}">消す</button></div>`}</div>`)}
function placeSheet(id){const T=load(R.id),p=T.P[id];if(!p)return;const s=pst(T,p);open(`${im(p.img,p.imgs)}<div class="in"><h2>${esc(p.name)}</h2>${p.local?`<p class="lbl" style="padding:2px 0 0">${esc(p.local)}</p>`:''}${p.line?`<div class="body" style="padding-top:8px"><p>${esc(p.line)}</p></div>`:''}${links(p)}<div class="btns">${Object.entries(ST).map(([k,l])=>`<button style="flex-basis:70px" data-ps="${k}" data-id="${esc(id)}" aria-pressed="${s===k}">${p.kind==='dish'&&k==='went'?'食べた':l}</button>`).join('')}</div>${pbody(T,p)}${SHARE?'':`<div class="btns"><button data-form="places" data-id="${esc(id)}">直す</button><button data-del="places" data-id="${esc(id)}">消す</button></div>`}</div>`)}
function choiceSheet(id){const T=load(R.id),c=T.choices.find(x=>x.id===id);open(`<div class="in"><h2>${esc(c.label)}</h2>${c.note?`<p>${esc(c.note)}</p>`:''}${c.opts.map(o=>`<button class="opt" data-sel="${esc(c.id)}" data-val="${esc(o.id)}" aria-pressed="${T.sel[c.id]===o.id}"><b>${esc(o.label)}</b>${o.tag?`<span class="tag">${esc(o.tag)}</span>`:''}<p>${esc(o.note)}</p></button>`).join('')}</div>`)}

/* ---- 入力 ---- */
let form=null;
function fields(l,T,v){const n=T?.names||['自分','同行者'],r=T?.rate;const days=T?T.days.map(d=>[d.date,`${md(d.date)}（${dow(d.date)}）`]):[];return{
 items:[['date','日付','sel',days],['time','時刻','time'],['end','終わり','time'],['kind','種類','sel',Object.entries(KIND)],['title','予定','text'],['note','メモ','area'],['book','予約','sel',[['','なし'],['予約済み','予約済み'],['購入済み','購入済み'],['未予約','未予約']]]],
 places:[['kind','種類','sel',[...['eat','see','buy','stay'].map(k=>[k,KIND[k]]),['dish','名物']]],['state','状態','sel',Object.entries(ST)],['name','名前','text'],['area','エリア','text'],['line','ひとこと','area'],['url','リンク（https://）','url']],
 money:[['title','内容','text'],['amt','金額','number'],...(r?[['cur','通貨','sel',[['円','円'],[r[0],`${r[0]}（1${r[0]}＝${r[1]}円）`]]]]:[]),['date','日付','sel',days],['cat','分類','sel',['食事','移動','宿','観光','お土産','その他'].map(x=>[x,x])],['by','払った人','sel',[['','未入力'],...n.map(x=>[x,x])]],['to','誰の分','sel',[['みんな','みんな'],...n.map(x=>[x,x]),['対象外','精算しない']]],['state','状態','sel',[['paid','支払済み'],['plan','見込み']]]],
 todos:[['title','内容','text'],['due','期限','text'],['note','メモ','text'],['pack','種類','sel',[['','やること'],['1','持ち物']]]],
 trip:[['title','行き先','text'],['sub','ひとこと','text'],['start','出発日','date'],['end','帰る日','date'],['people','人数','number']]}[l]}
const NAME={items:'予定',places:'場所',money:'支出',todos:'やること',trip:'旅行'};
function openForm(l,id,draft){const T=R.id?load(R.id):null;let v=draft;if(!v){const x=l==='trip'?(id&&trips().find(t=>t.id===id)):T[l].find(i=>i.id===id);v=x?{...x}:{date:T?.days[R.day||0]?.date,kind:l==='places'?ui.kind:'see',state:l==='money'?'paid':'go',to:'みんな',cat:'食事',people:2,by:l==='money'&&T?.people===2?T.names[0]:''};if(l==='money'){v.amt=v.yen??'';v.cur='円'}if(l==='todos')v.pack=v.pack?'1':''}
 form={l,id,v};const F=fields(l,T,v);open(`<div class="in"><h2>${NAME[l]}を${id?'直す':'追加'}</h2><form id="f">${F.map(([k,t,ty,o])=>`<label>${esc(t)}${ty==='sel'?`<select id="f-${k}" name="${k}">${(o.some(z=>z[0]===(v[k]??''))||v[k]==null?o:[...o,[v[k],v[k]]]).map(([a,b])=>`<option value="${esc(a)}" ${String(v[k]??'')===a?'selected':''}>${esc(b)}</option>`).join('')}</select>`:ty==='area'?`<textarea id="f-${k}" name="${k}" rows="3">${esc(v[k])}</textarea>`:`<input id="f-${k}" name="${k}" type="${ty}" ${ty==='number'?'inputmode="decimal" step="any" min="0"':''} value="${esc(v[k])}" ${(['title','name','start'].includes(k)||(k==='end'&&l==='trip'))?'required':''}>`}</label>`).join('')}<div class="btns"><button class="p" type="submit">保存する</button></div></form></div>`)}
function submit(){const{l,id}=form,T=R.id?load(R.id):null,o=Object.fromEntries(new FormData($('#f')));
 if(l==='trip'){if(o.end<o.start)return toast('帰る日が出発日より前です');if((dt(o.end)-dt(o.start))/864e5>89)return toast('90日までの旅行に対応しています');o.people=Math.max(1,+o.people||1);const n=id||'my'+Date.now().toString(36);if(!id){o.color=['#0a5c7a','#8a2f57','#4b3a8c','#a3451c','#1f5f4a'][Math.floor(Math.random()*5)];o.names=['自分','同行者'];o.record='plan';o.tz=Intl.DateTimeFormat().resolvedOptions().timeZone}const old=ed(n,'trip',n).data||{};form=null;dlg.close();save(n,'trip',n,{data:{...old,...o}});return go(`t-${n}-plan`)}
 if(l==='money'){const r=T.rate;o.yen=o.amt===''?null:Math.round(+o.amt*(o.cur&&o.cur!=='円'&&r?r[1]:1));if(o.cur&&o.cur!=='円')o.note=`${o.cur}${o.amt}`;delete o.amt;delete o.cur}
 if(l==='todos')o.pack=!!o.pack;if(l==='places'&&o.url&&!/^https:\/\//.test(o.url))return toast('リンクは https:// から始めてください');
 if(l==='places'&&id&&ed(R.id,'mark',id).ps)save(R.id,'mark',id,{ps:o.state});
 const n=id||'u'+Date.now().toString(36)+Math.random().toString(36).slice(2,5);if(!id)o.user=true;const old=ed(R.id,l,n).data||{};form=null;dlg.close();save(R.id,l,n,{data:{...old,...o},del:false});toast('保存しました')}

/* ---- 操作 ---- */
const has=(e,a)=>e.target.closest(`[data-${a}]`);
document.addEventListener('click',e=>{let b;
 if(e.target===dlg||has(e,'close'))return dlg.close();
 if(b=has(e,'go')){e.preventDefault();return b.dataset.go==='home'?go('home'):go(b.dataset.go)}
 if(b=has(e,'day')){R.day=+b.dataset.day;render();return scrollTo(0,0)}
 if(b=has(e,'form'))return openForm(b.dataset.form,b.dataset.id);
 if(b=has(e,'del')){if(!b.dataset.sure){b.dataset.sure=1;b.textContent='本当に消す';return}dlg.close();const l=b.dataset.del,id=b.dataset.id,t=R.id;return save(t,l,id,{del:true})}
 if(b=has(e,'item'))return itemSheet(b.dataset.item,b.dataset.n);
 if(b=has(e,'place')){e.preventDefault();return placeSheet(b.dataset.place)}
 if(b=has(e,'money'))return moneySheet(b.dataset.money);
 if(b=has(e,'choice'))return choiceSheet(b.dataset.choice);
 if(b=has(e,'sel')){dlg.close();return save(R.id,'sel',b.dataset.sel,{val:b.dataset.val})}
 if(b=has(e,'mark')){const T=load(R.id),x=T.items.find(i=>i.id===b.dataset.id),v=+b.dataset.mark,n=T.st(x)===v?0:v;save(R.id,'mark',x.id,{st:n});dlg.querySelectorAll('[data-mark]').forEach(q=>q.setAttribute('aria-pressed',+q.dataset.mark===n));return}
 if(b=has(e,'ps')){save(R.id,'mark',b.dataset.id,{ps:b.dataset.ps});dlg.querySelectorAll('[data-ps]').forEach(q=>q.setAttribute('aria-pressed',q===b));return}
 if(b=has(e,'todo')){const T=load(R.id),x=T.todos.find(i=>i.id===b.dataset.todo);return save(R.id,'mark',x.id,{st:T.st(x)===1?0:1})}
 if(b=has(e,'kind')){ui.kind=b.dataset.kind;ui.st='';ui.q='';return render()}
 if(b=has(e,'st')){ui.st=b.dataset.st;return render()}
 if(has(e,'copybk'))return void navigator.clipboard.writeText($('#bk').value).then(()=>toast('コピーしました。メモなどに貼って保存してください'),()=>{$('#bk').select();toast('選択しました。コピーしてください')});
 if(has(e,'loadbk')){try{const v=JSON.parse($('#bk2').value);if(v?.app!=='tabi'||typeof v.edits!=='object')throw 0;for(const[k,x]of Object.entries(v.edits))if(x&&x.trip&&x.list&&(!edits[k]||(x.at||0)>(edits[k].at||0))){edits[k]=x;pend[k]=1}keep();dlg.close();render();toast('控えから戻しました');const need=(Array.isArray(v.packs)?v.packs:[]).filter(c=>typeof c==='string'&&!packs.some(p=>p.code===c));return void(async()=>{let ng=0;for(const c of need)try{await addPack(c)}catch{ng++}if(need.length){render();toast(ng?`コードの旅行が${ng}件戻せませんでした。電波のある所でもう一度試してください`:'コードの旅行も戻しました')}})()}catch{return toast('控えの文字を、最初から最後まで貼ってください')}}
 if((b=has(e,'act'))&&b.dataset.act==='backup')return backup();
 if((b=has(e,'act'))&&b.dataset.act==='pack')return packSheet();
 if(b=has(e,'pcopy')){const c=b.dataset.pcopy;return void navigator.clipboard.writeText(c).then(()=>toast('コピーしました'),()=>toast('コードを長押ししてコピーしてください'))}
 if(b=has(e,'psend')){const u=plink(b.dataset.psend);return void(navigator.share?navigator.share({url:u}).catch(()=>{}):navigator.clipboard.writeText(u).then(()=>toast('リンクをコピーしました'),()=>toast('上のコードを長押ししてコピーしてください')))}
 if(b=has(e,'pdrop')){if(!b.dataset.sure){b.dataset.sure=1;b.textContent='本当に外す';return}dropPack(b.dataset.pdrop);render();packSheet();return toast('外しました。同じコードでまた入れられます')}
 if(b=has(e,'act'))return openForm('trip',b.dataset.act==='edittrip'?R.id:undefined)});
function backup(){open(`<div class="in"><h2>記録の控え</h2><p>このアプリの記録は、このiPhoneの中だけにあります。機種変更の前や、2人の選択をそろえたいときに使います。</p><h3 class="sec">控えをとる</h3><textarea id="bk" rows="3" readonly>${esc(JSON.stringify({app:'tabi',edits,packs:packs.map(p=>p.code)}))}</textarea><div class="btns"><button class="p" data-copybk>コピーする</button></div><h3 class="sec">控えから戻す</h3><textarea id="bk2" rows="3" placeholder="コピーした控えを貼る"></textarea><div class="btns"><button data-loadbk>戻す</button></div></div>`)}
function moneySheet(id){const T=load(R.id),x=T.money.find(i=>i.id===id);open(`<div class="in"><h2>${esc(x.title)}</h2><div class="sum" style="padding:10px 0"><strong>${x.yen==null?'未定':yen(x.yen)}</strong></div>${kv([['日付',x.date&&md(x.date)],['分類',x.cat],['払った人',x.by],['誰の分',x.to==='対象外'?'精算しない':x.to],['状態',x.state==='plan'?'見込み':'支払済み'],['メモ',x.note]])}<div class="btns"><button data-form="money" data-id="${esc(id)}">直す</button><button data-del="money" data-id="${esc(id)}">消す</button></div></div>`)}
document.addEventListener('submit',async e=>{e.preventDefault();if(e.target.id!=='pf')return submit();const m=$('#pm'),b=e.target.querySelector('[type=submit]');if(b.disabled)return;b.disabled=true;m.textContent='読み込んでいます…（写真の多い旅行は少し時間がかかります）';try{const t=await addPack($('#pc').value);if(dlg.open)dlg.close();toast(`${t.title}を追加しました`);go(`t-${t.id}-plan`)}catch(x){m.textContent=x.message;b.disabled=false}});
document.addEventListener('input',e=>{if(e.target.id==='q'){ui.q=e.target.value;$('#pl').innerHTML=placeList(load(R.id))}if(e.target.closest('#f')&&form){form.v={...form.v,[e.target.name]:e.target.value};snap()}});
document.addEventListener('change',e=>{if(e.target.id==='memo'){save(R.id,'mark',e.target.dataset.id,{memo:e.target.value.trim()});toast('メモを保存しました')}});
dlg.addEventListener('close',()=>{form=null;snap()});
addEventListener('hashchange',()=>{if(dlg.open)dlg.close();route()});
const hot=window.claude?.hot,snap=()=>hot?.snapshot?.(()=>({form}));
if(window.PWA&&'serviceWorker'in navigator){const had=!!navigator.serviceWorker.controller;navigator.serviceWorker.register('sw.js').then(g=>{document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')g.update().catch(()=>{})})}).catch(()=>{});navigator.serviceWorker.ready.then(()=>{if(!had)toast('圏外でも開けるようになりました')});navigator.serviceWorker.addEventListener('controllerchange',()=>{if(!had)return;dlg.open?toast('新しい内容があります。開き直してください'):location.reload()});navigator.storage?.persist?.().catch(()=>{})}
(async()=>{try{INDEX=await(await fetch('data-index.json')).json()}catch{app.innerHTML='<div class="w" style="padding-block:40px"><h1>読み込めませんでした</h1><p>通信を確かめて、開き直してください。</p></div>';return}
 packs=packs.filter(p=>p?.meta&&!INDEX.some(t=>t.id===p.meta.id));packs.forEach(p=>setIndex(p.meta));for(const p of packs)if(p.meta.end>=iso(new Date()))try{await openPack(p)}catch{}
 const live=trips().find(t=>{const d=clock(t.tz).d;return d>=t.start&&d<=t.end});if(live&&!RAW[live.id]&&INDEX.some(t=>t.id===live.id))try{RAW[live.id]=await(await fetch(`data-${live.id}.json`)).json()}catch{}
 await route();sync();setInterval(()=>{if(!dlg.open&&document.visibilityState==='visible'&&!document.activeElement?.matches('input'))render()},60000);
 hot?.ready?.(d=>{if(d?.form){openForm(d.form.l,d.form.id,d.form.v)}})})();
}
