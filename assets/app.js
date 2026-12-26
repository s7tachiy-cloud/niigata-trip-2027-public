(function(){
const T=TRIP,$=s=>document.querySelector(s),KEY='niigata2027',DK=['sat','sun','mon'],CK=Object.keys(T.choices);
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])),yen=n=>n.toLocaleString('ja-JP')+'円';
const gmap=q=>'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(q);
const shared=new URLSearchParams(location.search).get('plan')==='yahiko';
let st={pat:'yahiko',sat:'day',lunch:'mix',dinner:'juro',soba:'kojimaya',mon:'early',done:{}};
try{const s=JSON.parse(localStorage.getItem(KEY)||'{}');if(!shared)CK.forEach(d=>{if(Object.prototype.hasOwnProperty.call(T.choices[d].opts,s[d]))st[d]=s[d]});if(s.done&&typeof s.done==='object')st.done=s.done}catch(e){}
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(st))}catch(e){}};
const now=new Date(Date.now()+9*36e5).toISOString().slice(0,10);
let cur=shared?'sat':DK.find(d=>T.days[d].iso===now)||'sat';
const min=t=>{const[h,m]=t.split(':');return h*60+ +m};
const hit=(i,s)=>Object.entries(i.when||{}).every(([k,v])=>s[k]===v)&&(!i.pat||i.pat.includes(s.pat))&&(!i.dinner||i.dinner.includes(s.dinner));
const eff=s=>s.pat==='onsen'?{...s,sat:'day'}:s;
const items=(d,s=st)=>T.days[d].items.filter(i=>hit(i,eff(s))).sort((a,b)=>min(a.t)-min(b.t));
const stay=s=>s.pat==='onsen'?T.stay.onsen:T.stay.apa;
const total=s=>stay(s).reduce((a,x)=>a+x[1],0)+DK.reduce((a,d)=>a+items(d,s).reduce((b,i)=>b+(i.cost?i.cost[1]:0),0),0);
const opts=(id,big)=>{const c=T.choices[id];return `<div class="switch${big?' big':''}"><p>${esc(c.label)}を選ぶ</p>${c.note?`<p class="more">${esc(c.note)}</p>`:''}<div>${Object.entries(c.opts).map(([k,v])=>`<button data-key="${id}" data-opt="${k}" aria-pressed="${st[id]===k}"><b>${esc(v[0])}</b><span>${esc(v[1])}</span>${big?`<span class="sum">2人で約${(Math.round(total({...st,pat:k})/1000)/10).toFixed(1)}万円${k==='onsen'?'〜':''}</span>`:''}</button>`).join('')}</div></div>`};
const ext=u=>u[0]==='#'?'':' target="_blank" rel="noopener"';
const photo=(k,alt)=>k?`<img src="assets/img/${k}.jpg" alt="${esc(alt)}" loading="lazy" width="1200" height="800">`:'';
function days(){
 $('#daynav').innerHTML=DK.map(d=>`<button data-day="${d}" aria-pressed="${d===cur}">${T.days[d].date}(${T.days[d].dow})</button>`).join('');
 const D=T.days[cur],sw=cur==='sat'?(st.pat==='onsen'?[]:st.sat==='late'?['sat']:['sat','lunch','dinner']):cur==='mon'?['mon']:['soba'];
 $('#pats').innerHTML=opts('pat',1);
 $('#days').innerHTML=`<article class="day"><h3>${D.date}(${D.dow})</h3>${sw.map(x=>opts(x)).join('')}
 <ul class="tl">${items(cur).map(i=>{const s=i.shop&&T.shops[i.shop];let a='';
  if(s)a+=`<a href="#shop-${i.shop}">${esc(s.n)}</a><a href="${gmap(s.n+' '+s.a)}" target="_blank" rel="noopener">地図</a>`;
  if(i.map)a+=`<a href="${gmap(i.map)}" target="_blank" rel="noopener">地図</a>`;
  if(i.link)a+=`<a href="${esc(i.link[1])}"${ext(i.link[1])}>${esc(i.link[0])}</a>`;
  return `<li class="${i.k}"><time>${esc(i.t)}</time><div><h4>${esc(i.h)}</h4><p>${esc(i.x)}</p>${i.more?`<p class="more">${esc(i.more)}</p>`:''}${photo(i.img===undefined?(s&&s.img):i.img,i.imgAlt||i.h)}${a?`<div class="acts">${a}</div>`:''}</div></li>`}).join('')}</ul></article>`;
}
function uses(f){const r=[];DK.forEach(d=>items(d).forEach(i=>{if(f(i))r.push([d,i])}));return r}
const lab=([d,i])=>`${T.days[d].date} ${i.t}`;
function eat(){
 $('#dishes').innerHTML=T.dishes.map(([id,n,x,img,sh])=>{const u=uses(i=>(i.eat||[]).includes(id));
  return `<div class="dish">${photo(img,n)}<div><h4>${esc(n)}</h4><p>${esc(x)}</p>${u.length?u.map(q=>`<a class="when" href="#shop-${q[1].shop}">${lab(q)} ${esc(T.shops[q[1].shop].s)}</a>`).join(''):`<a class="when alt" href="#shop-${sh}">食べるなら ${esc(T.shops[sh].s)}</a>`}</div></div>`}).join('');
 const rows=Object.entries(T.shops).map(([id,s])=>({id,s,u:uses(i=>i.shop===id)}));
 rows.sort((a,b)=>(b.u.length>0)-(a.u.length>0));
 $('#shops').innerHTML=rows.map(({id,s,u})=>`<details class="shop" id="shop-${id}"><summary><b>${esc(s.n)}</b><span class="use${u.length?'':' alt'}">${u.length?u.map(lab).join('・'):'入れ替え候補'}</span></summary>
 <dl><dt>食べる</dt><dd>${esc(s.d)}</dd><dt>値段</dt><dd>${esc(s.p)}</dd><dt>営業</dt><dd>${esc(s.h)}</dd><dt>休み</dt><dd>${esc(s.c)}</dd><dt>場所</dt><dd>${esc(s.a)}<br>${esc(s.w)}</dd>${s.r?`<dt>予約</dt><dd>${esc(s.r)}</dd>`:''}${s.why?`<dt>評判</dt><dd>${esc(s.why)}</dd>`:''}${s.alt?`<dt>控え</dt><dd>${esc(s.alt)}</dd>`:''}</dl>
 <div class="btns"><a href="${gmap(s.n+' '+s.a)}" target="_blank" rel="noopener">地図</a>${s.tel?`<a href="tel:${s.tel.replace(/-/g,'')}">${s.tel}</a>`:''}<a href="${esc(s.u)}" target="_blank" rel="noopener">店の情報</a></div></details>`).join('');
}
function ticket(){
 const e=eff(st).sat==='day',l=st.mon==='long';
 $('#f-sat').innerHTML=e?'<strong>とき311号（自由席）</strong>東京9:12 → 新潟10:41<br><a href="#ticket">早い列車に必要な切符を確認</a>':'<strong>とき339号（予約済み）</strong>東京18:52 → 新潟20:59';
 $('#f-meals').innerHTML=uses(i=>i.shop&&['sekai','juro','suminaji','marui','kyodai','kojimaya','suzakaya','yumotoya'].includes(i.shop)&&i.k==='eat').map(([d,i])=>`<a href="#shop-${i.shop}">${T.days[d].date} ${i.t}　${i.shop==='sekai'?esc(i.h):esc(T.shops[i.shop].s)}</a>`).join('<br>');
 $('#f-stay').innerHTML=st.pat==='onsen'?'<strong>土曜 岩室温泉 ゆもとや</strong>これから予約<br><strong>日曜 アパホテル＆リゾート〈新潟駅前大通〉</strong>予約を1泊に変更':'<strong>アパホテル＆リゾート〈新潟駅前大通〉</strong>2泊・ダブル・食事なし・支払い済み<br>15:00から入室、10:00までに退室<br><a href="'+gmap('アパホテル＆リゾート 新潟駅前大通')+'" target="_blank" rel="noopener">地図</a>　<a href="tel:0570011125">0570-011-125</a>';
 $('#f-mon').innerHTML=l?'<strong>とき326号（自由席）</strong>新潟15:17 → 東京17:00<br><a href="#ticket">特急券の買い足しが必要</a>':'<strong>とき308号（予約済み）</strong>新潟7:56 → 東京10:03';
 $('#ticketbody').innerHTML=`<div class="warn"><p><b>予約した切符は、指定された列車だけで有効です。</b></p><p>予約より早い列車に乗る場合は、乗車券部分が使えるか、別に何を買う必要があるかを前日までにJR東日本の駅の窓口で確認してください。予算には自由席特急券分（1人4,510円）を仮計上しています。乗車券も必要な場合は別料金です。</p></div>
 <table><thead><tr><th></th><th>予約した列車</th><th>別の列車に乗るなら</th></tr></thead><tbody>
 <tr><th>1/9(土)</th><td>とき339号<br>東京18:52 → 新潟20:59</td><td>とき311号 9:12 → 10:41<br>とき313号 9:28 → 11:29<br>とき315号 10:15 → 12:17</td></tr>
 <tr><th>1/11(月)</th><td>とき308号<br>新潟7:56 → 東京10:03</td><td>とき324号 14:27 → 16:28<br>とき326号 15:17 → 17:00<br>とき332号 17:04 → 19:00</td></tr></tbody></table>
 <p class="more">自由席は1〜5号車です。とき62・68・69・74・80号は全車指定なので、自由席では乗れません。</p>
 <div class="btns" style="margin-top:12px"><a href="https://www.eki-net.com/top/product/shinkansen/e-dokokani.html" target="_blank" rel="noopener">切符の決まり</a><a href="https://traininfo.jreast.co.jp/train_info/shinkansen.aspx" target="_blank" rel="noopener">新幹線の運行情報</a></div>`;
}
const chk=(id,t,s,tel)=>`<li><label><input type="checkbox" data-done="${id}"${st.done[id]?' checked':''}><span>${esc(t)}${s?`<small>${esc(s)}</small>`:''}${tel?`<a href="tel:${tel.replace(/-/g,'')}">${tel}</a>`:''}</span></label></li>`;
function todo(){
 const S=eff(st),need=x=>(!x.use||uses(i=>i.shop===x.shop).length)&&(!x.if||((!x.if.any||S.sat==='day'||S.mon==='long')&&(!x.if.sat||x.if.sat===S.sat)&&(!x.if.pat||x.if.pat.includes(S.pat))));
 $('#todos').innerHTML=T.todos.filter(need).map(x=>chk(x.id,x.t,x.orderNotes?.[S.lunch]||x.s,x.tel||(x.shop&&T.shops[x.shop].tel))).join('');
 $('#pack').innerHTML=T.pack.map((t,i)=>chk('p'+i,t)).join('');
}
function money(){
 let sum=stay(st).reduce((a,x)=>a+x[1],0);const row=(n,y,g)=>`<tr><td>${esc(n)}</td><td class="n">${yen(y)}</td><td class="tag">${g}</td></tr>`;let h=stay(st).map(x=>row(...x)).join('');
 DK.forEach(d=>{const L=items(d).filter(i=>i.cost);let s=0,b='';L.forEach(i=>{s+=i.cost[1];b+=row(i.cost[0],i.cost[1],i.cost[2]==='見込み'?'見込み':'店・施設の表示額')});sum+=s;h+=`<tr class="sum"><td>${T.days[d].date}(${T.days[d].dow})</td><td class="n">${yen(s)}</td><td></td></tr>`+b});
 $('#budget').innerHTML=`<p class="total">合計 <b id="total">${yen(sum)}</b>（1人 ${yen(Math.round(sum/2))}）</p><table><thead><tr><th>項目</th><th>2人分</th><th></th></tr></thead><tbody>${h}</tbody></table>`;
}
function all(){days();eat();ticket();todo();money()}
// 店へのリンクを押したら、その店を開いて見せる
const openHash=h=>{const d=/^#shop-/.test(h)&&document.getElementById(h.slice(1));if(d)d.open=true};
document.addEventListener('click',e=>{const l=e.target.closest('a[href^="#shop-"]');if(l)openHash(l.hash)});
addEventListener('hashchange',()=>openHash(location.hash));
document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
 if(b.dataset.day){cur=b.dataset.day;days();$(`[data-day=${cur}]`).focus({preventScroll:true})}
 if(b.dataset.opt){
  if(shared){const url=new URL(location.href);url.searchParams.delete('plan');history.replaceState(null,'',url)}
  st[b.dataset.key]=b.dataset.opt;save();all();$(`[data-key=${b.dataset.key}][data-opt=${b.dataset.opt}]`).focus({preventScroll:true})}});
document.addEventListener('change',e=>{const k=e.target.dataset&&e.target.dataset.done;if(k){st.done[k]=e.target.checked;save()}});
$('#gifts').innerHTML=T.gifts.map(g=>`<li><b>${esc(g[0])}</b>${esc(g[1])}</li>`).join('');
fetch('assets/img/credits.json').then(r=>r.json()).then(c=>{$('#credits').innerHTML=Object.values(c).map(x=>`<li><a href="${esc(x.page)}" target="_blank" rel="noopener">${esc(x.title.replace(/^(File|ファイル):/,''))}</a> ${esc(x.artist||'')} / ${esc(x.license)}（縮小して使用）</li>`).join('')}).catch(()=>{});
all();openHash(location.hash);
})();
