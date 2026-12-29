(function(){
const T=TRIP,$=s=>document.querySelector(s),KEY='niigata2027',DK=['sat','sun','mon'],CK=Object.keys(T.choices);
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])),yen=n=>n.toLocaleString('ja-JP')+'円';
const gmap=q=>'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(q);
const PK=Object.keys(T.choices.pat.opts),preset=new URLSearchParams(location.search).get('plan'),shared=PK.includes(preset);
let st={version:5,mon:'early',pat:shared?preset:'city',satExtra:'later',sunExtra:'later',afternoon:'kagura',taste:'premium',senbei:'shop',dinner:'juro',soba:'suzakaya',bar:shared&&preset!=='city'?'none':'lion',done:{}};
try{const s=JSON.parse(localStorage.getItem(KEY)||'{}');if(!shared&&[4,st.version].includes(s.version))CK.forEach(d=>{if(d==='mon'&&s.version!==st.version)return;if(Object.prototype.hasOwnProperty.call(T.choices[d].opts,s[d]))st[d]=s[d]});if(s.done&&typeof s.done==='object')st.done=s.done}catch(e){}
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(st))}catch(e){}};
const now=new Date(Date.now()+9*36e5).toISOString().slice(0,10);
let cur=location.hash==='#return'?'mon':['#senbei','#satExtra'].includes(location.hash)?'sat':['#night','#sunday','#taste','#afternoon','#sunExtra'].includes(location.hash)||preset==='city'?'sun':shared?'sat':DK.find(d=>T.days[d].iso===now)||'sat';
const min=t=>{const[h,m]=t.split(':');return h*60+ +m};
const hit=(i,s)=>Object.entries(i.when||{}).every(([k,v])=>Array.isArray(v)?v.includes(s[k]):s[k]===v)&&(!i.pat||i.pat.includes(s.pat))&&(!i.dinner||i.dinner.includes(s.dinner));
const eff=s=>s;
// 長生館に泊まる案は、宿を出るのが月曜11:00なので午後の帰りだけ
const late=(s=st)=>s.mon==='long'||s.pat==='choseikan',SOBA=['suzakaya','kojimaya'],GUIDE=95000;
const items=(d,s=st)=>{
 const list=T.days[d].items.filter(i=>hit(i,eff(s)));
 // A morning train on Monday moves souvenir shopping to Sunday evening.
 if(d==='sun'&&list.some(i=>i.buy&&min(i.t)>=min('19:00'))){
  const idx=list.findIndex(i=>i.k==='bar');
  if(idx>=0)list[idx]={...list[idx],t:'20:45',more:'買い物を20:20頃に終えてから移動。'+list[idx].more};
 }
 return list.sort((a,b)=>min(a.t)-min(b.t));
};
function nightSummary(){
 const rows=items('sun').filter(i=>min(i.t)>=min('18:00')&&i.cost);
 const so=rows.find(i=>SOBA.includes(i.shop)),rice=rows.find(i=>i.shop==='nuku'),bar=rows.find(i=>i.k==='bar'), amount=rows.reduce((v,i)=>v+i.cost[1],0);
 return `<p role="status" aria-live="polite" style="margin:12px 0 0">${so.t} ${esc(T.shops[st.soba].s)}${bar?' → '+bar.t+' '+esc(T.shops[bar.shop].s):''}${rice?' → '+rice.t+' おにぎり':''}<br>夜の合計　2人で約${yen(amount)}${st.bar==='oneshot'?'〜':st.bar==='mars'?'（葉巻別）':''}　<a href="#money">旅の総額</a></p>`;
}
const stay=s=>T.stay[s.pat]||T.stay.apa;
const total=s=>stay(s).reduce((a,x)=>a+x[1],0)+DK.reduce((a,d)=>a+items(d,s).reduce((b,i)=>b+(i.cost?i.cost[1]:0),0),0);
const tripFor=mon=>total({...st,mon});
const returnCosts=()=>`<p role="status" style="margin-top:12px">2人の旅費は約${yen(total(st))}。午後まで残る場合の差額は食事とバスを含めて${yen(tripFor('long')-tripFor('early'))}です。 <a href="#money">予算の内訳</a></p>`;
const opts=(id,big)=>{
 const c={...T.choices[id]};
 if(id==='sunExtra'){
   c.opts={...c.opts};
   if(st.pat==='city')c.opts.sweet=['味噌生どら焼き','峰村醸造で週末限定のおやつ。2人で約800円追加。'];
   else if(['yahiko','iwamuro'].includes(st.pat))c.opts.sweet=['糸屋の玉兎','弥彦の門前でおやつ。2人で約800円追加。'];
   else delete c.opts.sweet;
 }
 if(id==='soba') c.note=st.pat==='city'?'昼はとんかつ太郎。夜はへぎそばを楽しもう。':st.mon==='early'?'タレかつ丼を1つ頼んで2人でシェア。':'タレかつ丼は月曜の古町で。';
 if(id==='mon') c.note+=' 午後の便なら、昼は'+(st.pat==='city'?(st.satExtra==='ramen'?'みかづきでイタリアン。':'三吉屋でラーメン。'):'とんかつ太郎でタレかつ丼。');
 if(id==='afternoon') c.opts={...c.opts,walk:st.senbei==='visit'?['別邸で抹茶','土曜はせんべい王国。日曜は庭と和菓子を楽しむ。2人で2,000円']:['沼垂を散策','別邸は土曜に訪れ、日曜は長屋の商店街へ。神楽より2人で2,300円減']};
 const val=c.opts[st[id]]?st[id]:Object.keys(c.opts)[0],plan=T.plans;
 return `<div ${['afternoon','taste','satExtra','sunExtra'].includes(id)?'id="'+id+'"':id==='soba'?'id="night"':id==='senbei'?'id="senbei"':id==='mon'?'id="return"':''} class="switch${big?' big':''}"><p>${esc(c.label)}を選ぶ</p>${c.note?`<p class="more">${esc(c.note)}</p>`:''}<div>${Object.entries(c.opts).map(([k,v])=>`<button data-key="${id}" data-opt="${k}" aria-pressed="${val===k}"><b>${esc(v[0])}</b><span>${esc(v[1])}</span>${big?`<span class="vac ${plan[k].vac[0]}">${esc(plan[k].vac[1])}</span>`:''}${id==='mon'?`<span class="sum">旅費合計　${yen(tripFor(k))}</span>`:big?`<span class="sum">2人で約${(Math.round(total({...st,pat:k})/1000)/10).toFixed(1)}万円${plan[k].now?'（'+esc(plan[k].now)+'）':''}</span>`:''}</button>`).join('')}</div>${id==='bar'?nightSummary():id==='mon'?returnCosts():['senbei','satExtra','sunExtra'].includes(id)?`<p role="status" style="margin-top:10px">2人の旅費は約${yen(total(st))}　<a href="#money">内訳を見る</a></p>`:''}</div>`};
const ext=u=>u[0]==='#'?'':' target="_blank" rel="noopener"';
const photo=(k,alt)=>k?`<img src="assets/img/${k}.jpg" alt="${esc(alt)}" loading="lazy" width="1200" height="800">`:'';
function days(){
 $('#daynav').innerHTML=DK.map(d=>`<button data-day="${d}" aria-pressed="${d===cur}">${T.days[d].date}(${T.days[d].dow})</button>`).join('');
 const D=T.days[cur],sw=cur==='sat'&&st.pat!=='iwamuro'?['senbei','dinner','satExtra']:cur==='mon'&&st.pat!=='choseikan'?['mon']:[];
 const city=cur==='sun'&&st.pat==='city';
 const switches=i=>city&&['13:15','13:25','13:30'].includes(i.t)?['afternoon']:city&&i.t==='15:30'?['taste']:cur==='sun'&&SOBA.includes(i.shop)?['soba','bar','sunExtra']:[];
 const jump=city?'<div class="btns"><a href="#afternoon">神楽・散策</a><a href="#taste">酒蔵</a><a href="#night">そば・バー</a></div>':'';
 $('#pats').innerHTML=opts('pat',1);
 $('#days').innerHTML=`<article class="day"><h3>${D.date}(${D.dow})<small>${esc(T.choices.pat.opts[st.pat][0])} ｜ 仮プラン</small></h3>${jump}${cur==='mon'&&st.pat==='choseikan'?'<div id="return" class="switch"><p>この案の帰りは午後だけ</p><p class="more">宿を出るのは11:00。予約済みのとき308号（7:56発）には乗れないので、自由席特急券が2人で9,020円かかります。</p></div>':''}${sw.map(x=>opts(x)).join('')}
 <ul class="tl">${items(cur).map(i=>{const s=i.shop&&T.shops[i.shop];let a='';
  if(s)a+=`<a href="#shop-${i.shop}">${esc(s.n)}</a><a href="${gmap(s.n+' '+s.a)}" target="_blank" rel="noopener">地図</a>`;
  if(i.map)a+=`<a href="${gmap(i.map)}" target="_blank" rel="noopener">地図</a>`;
  if(i.link)a+=`<a href="${esc(i.link[1])}"${ext(i.link[1])}>${esc(i.link[0])}</a>`;
  return `${switches(i).map(id=>'</ul>'+opts(id)+'<ul class="tl">').join('')}<li class="${i.k}"><time>${esc(i.t)}</time><div><h4>${esc(i.h)}</h4><p>${esc(i.x)}</p>${i.more?`<p class="more">${esc(i.more)}</p>`:''}${photo(i.img===undefined?(s&&s.img):i.img,i.imgAlt||i.h)}${a?`<div class="acts">${a}</div>`:''}</div></li>`}).join('')}</ul></article>`;
}
function uses(f){const r=[];DK.forEach(d=>items(d).forEach(i=>{if(f(i))r.push([d,i])}));return r}
const lab=([d,i])=>`${T.days[d].date} ${i.t}`;
function eat(){
 $('#dishes').innerHTML=T.dishes.map(([id,n,x,img,sh])=>{const u=uses(i=>(i.eat||[]).includes(id));
  return `<div class="dish">${photo(img,n)}<div><h4>${esc(n)}</h4><p>${esc(x)}</p>${u.length?u.map(q=>`<a class="when" href="#shop-${q[1].shop}">${lab(q)} ${esc(T.shops[q[1].shop].s)}</a>`).join(''):`<a class="when alt" href="#shop-${sh}">食べるなら ${esc(T.shops[sh].s)}</a>`}</div></div>`}).join('');
 const rows=Object.entries(T.shops).map(([id,s])=>({id,s,u:uses(i=>i.shop===id)}));
 rows.sort((a,b)=>(b.u.length>0)-(a.u.length>0));
 $('#shops').innerHTML=rows.map(({id,s,u})=>`<details class="shop" id="shop-${id}"><summary><b>${esc(s.n)}</b><span class="use${u.length?'':' alt'}">${u.length?u.map(lab).join('・'):'入れ替え候補'}</span></summary>
 <dl><dt>${s.inn?"過ごし方":s.bar?"楽しみ":"食べる"}</dt><dd>${esc(s.d)}</dd><dt>値段</dt><dd>${esc(s.p)}</dd><dt>${s.inn?'時間':'営業'}</dt><dd>${esc(s.h)}</dd><dt>${s.inn||s.s==='カーブドッチ'?'空き':'休み'}</dt><dd>${esc(s.c)}</dd><dt>場所</dt><dd>${esc(s.a)}<br>${esc(s.w)}</dd>${s.r?`<dt>予約</dt><dd>${esc(s.r)}</dd>`:''}${s.why?`<dt>評判</dt><dd>${esc(s.why)}</dd>`:''}${s.alt?`<dt>控え</dt><dd>${esc(s.alt)}</dd>`:''}</dl>
 <div class="btns"><a href="${gmap(s.n+' '+s.a)}" target="_blank" rel="noopener">地図</a><a href="${esc(s.u)}" target="_blank" rel="noopener">${s.inn?'宿':'店'}の情報</a></div></details>`).join('');
}
function ticket(){
 const lt=late(),inn={iwamuro:['yumotoya','1/9','1/10'],choseikan:['choseikan','1/10','1/9']}[st.pat],apa='アパホテル＆リゾート〈新潟駅前大通〉',apaMap='<a href="'+gmap('アパホテル＆リゾート 新潟駅前大通')+'" target="_blank" rel="noopener">地図</a>';
 $('#f-sat').innerHTML='<strong>とき311号（自由席）</strong>東京9:12 → 新潟10:41<br><a href="#ticket">早い列車の切符を確認</a>';
 $('#f-meals').innerHTML=uses(i=>i.k==='bar'||i.shop&&['sekai','juro','suminaji','kojimaya','suzakaya','taro','sankichi','mikazuki','keyaki','nuku','yumotoya','choseikan','idutsuya','docci'].includes(i.shop)&&i.k==='eat').map(([d,i])=>`<a href="#shop-${i.shop}">${T.days[d].date} ${i.t}　${i.shop==='sekai'||i.eat?.includes('tare')?esc(i.h):esc(T.shops[i.shop].s)}</a>`).join('<br>');
 $('#f-stay').innerHTML=inn?`<strong>${inn[1]}　${esc(T.shops[inn[0]].n)}</strong>1泊2食・未予約<br><a href="#shop-${inn[0]}">宿の案内</a><strong style="margin-top:8px">${inn[2]}　${apa}</strong>2泊で支払い済み。1泊に変える手続きが必要です<br>${apaMap}`:`<strong>${apa}</strong>2泊・ダブル・食事なし・支払い済み<br>15:00から入室、10:00までに退室<br>${apaMap}`;
 $('#f-mon').innerHTML=(lt?'<strong>とき326号（自由席案）</strong>新潟15:17 → 東京17:00':'<strong>とき308号（予約済み）</strong>新潟7:56 → 東京10:03')+'<br><a href="#return">'+(st.pat==='choseikan'?'帰りが午後になる理由':'帰りの2案を比較')+'</a>';
 $('#ticketbody').innerHTML=`<div class="warn"><p><b>新幹線の予約は往復ともそのままです。</b></p>
 <p>行きは「どこかにビューーン！」で追加負担なしと仮定。予約より早い列車に乗る条件は、乗車前にJRへ確認します。</p>
 <p>${lt?'帰りはとき326号の自由席を利用する案。JRの乗り遅れ時の案内では、当日の乗車券部分は有効で、特急券は別途必要です。':'帰りは予約どおりのとき308号。追加の切符は不要です。'}</p></div>
 <table><thead><tr><th>日付</th><th>予約済み</th><th>乗車予定</th></tr></thead><tbody>
 <tr><th>1/9</th><td>とき339号<br>18:52 → 20:59</td><td>とき311号<br>9:12 → 10:41</td></tr>
 <tr><th>1/11</th><td>とき308号<br>7:56 → 10:03</td><td>${lt?'とき326号<br>15:17 → 17:00':'予約どおり<br>7:56 → 10:03'}</td></tr></tbody></table>
 <div class="btns" style="margin-top:12px"><a href="https://www.eki-net.com/top/product/shinkansen/e-dokokani.html" target="_blank" rel="noopener">JRの商品条件</a><a href="#money">場合別の予算</a><a href="https://traininfo.jreast.co.jp/train_info/shinkansen.aspx" target="_blank" rel="noopener">運行情報</a></div>`;
}
const chk=(id,t,s)=>`<li><label><input type="checkbox" data-done="${id}"${st.done[id]?' checked':''}><span>${esc(t)}${s?`<small>${esc(s)}</small>`:''}</span></label></li>`;
function todo(){
 const S=eff(st),need=x=>hit(x,S)&&(!x.use||uses(i=>i.shop===x.shop).length)&&(!x.if||(!x.if.pat||x.if.pat.includes(S.pat)));
 $('#todos').innerHTML=T.todos.filter(need).filter(x=>!x.senbei||x.senbei===st.senbei).filter(x=>!x.night||st.bar!=='none').map(x=>x.night?chk(x.id+st.bar,T.shops[st.bar].s+'の営業と空席を確認する',T.shops[st.bar].c):chk(x.id,x.t,x.use?lab(uses(i=>i.shop===x.shop)[0])+'・2名。'+x.s:x.s)).join('');
 $('#pack').innerHTML=T.pack.map((t,i)=>chk('p'+i,t)).join('');
}
function money(){
 let sum=stay(st).reduce((a,x)=>a+x[1],0);const row=(n,y,g)=>`<tr><td>${esc(n)}</td><td class="n">${yen(y)}</td><td class="tag">${g}</td></tr>`;let h=stay(st).map(x=>row(...x)).join('');
 DK.forEach(d=>{const L=items(d).filter(i=>i.cost);let s=0,b='';L.forEach(i=>{s+=i.cost[1];b+=row(i.cost[0],i.cost[1],i.cost[2]==='見込み'?'見込み':'店・施設の表示額')});sum+=s;h+=`<tr class="sum"><td>${T.days[d].date}(${T.days[d].dow})</td><td class="n">${yen(s)}</td><td></td></tr>`+b});
 $('#budget').innerHTML=`<p class="total">合計 <b id="total">${yen(sum)}</b>（1人 約${yen(Math.round(sum/2))}）</p>
 <p>支払い済みの宿泊費を除くと、あと${yen(sum-T.stay.apa[0][1])}の見込み。目安の${yen(GUIDE)}${sum<=GUIDE?'まで残り'+yen(GUIDE-sum):'を'+yen(sum-GUIDE)+'超えます'}。</p>
 <div class="warn"><b>新幹線の追加費用（2人分）</b>
 <p>往路は0円で試算。復路は${late()?'自由席特急券を片道分だけ加算（4,510円 × 2人 ＝ 9,020円）。':'予約どおりのため0円。'}</p>
 <p class="more">${st.pat==='choseikan'?'宿を11:00に出るので、午後の帰りだけです。':`朝に帰ると旅費は${yen(tripFor('early'))}、午後まで過ごすと${yen(tripFor('long'))}。食事と移動費を含みます。 <a href="#return">帰りの時刻を選ぶ</a>`}</p></div>
 <p>${esc(T.plans[st.pat].money)} <a href="#compare">ほかの案と比べる</a></p>
 ${st.dinner==='suminaji'&&st.pat!=='iwamuro'?'<p>炭なじの飲み物代は別です。</p>':''}
 <table><thead><tr><th>項目</th><th>2人分</th><th></th></tr></thead><tbody>${h}</tbody></table>`;
}
function gift(){
 $('#giftstops').innerHTML=DK.flatMap(d=>items(d).filter(i=>i.buy).map(i=>`<li><time>${T.days[d].date}(${T.days[d].dow}) ${i.t}</time><div><b>${esc(i.map.split(' ')[0])}</b><span>${esc(i.buy)}</span></div><a href="${gmap(i.map)}" target="_blank" rel="noopener">地図</a></li>`)).join('');
 $('#gifts').innerHTML=T.gifts.map(x=>`<h4>${esc(x.g)}</h4><ul class="gifts">${x.l.filter(y=>!y[4]||[].concat(y[4]).includes(st.pat)).map(y=>`<li><b>${esc(y[0])}</b><span class="by">${esc(y[1])}</span>${esc(y[2])}<small>${esc(y[3])}</small></li>`).join('')}</ul>`).join('')+`<p class="more">ほかの定番：${esc(T.giftsMore)}</p>`;
}
// 候補の比較表。旅費は、いま選んでいる夕食や帰り方で計算する
let cmpPat='';
function compare(){
 const F={sushi:'寿司',aburidon:'炙り丼',nodoguro:'のどぐろ',aburaage:'油揚げ',curry:'カレー',tare:'タレかつ丼',ikamenchi:'イカメンチ',hegi:'へぎそば',noppe:'のっぺ',ramen:'ラーメン',italian:'イタリアン',sake:'地酒'};
 const foods=k=>{const r=[];DK.forEach(d=>items(d,{...st,pat:k}).forEach(i=>(i.eat||[]).forEach(e=>{if(F[e]&&!r.includes(F[e]))r.push(F[e])})));return r.concat(T.plans[k].food||[]).join('、')};
 const base=total({...st,pat:'city'}),mark=v=>`<b class="mk">${esc(v[0])}</b>${esc(v[1])}`;
 const cost=k=>{const y=total({...st,pat:k}),d=y-base,g=y-GUIDE;return `<b class="yen">${yen(y)}</b>${k==='city'?'':Math.abs(d)<500?'今の旅程とほぼ同じ<br>':'今の旅程より'+(d>0?'＋':'−')+yen(Math.abs(d))+'<br>'}${g>0?'<span class="over">目安を'+yen(g)+'超える</span>':'目安まで残り'+yen(-g)}`};
 const R=[['心が動く場面',p=>esc(p.hi)],['空き',p=>`<span class="vac ${p.vac[0]}">${esc(p.vac[1])}</span>${esc(p.vac2)}`],['旅費<br>2人分',(p,k)=>cost(k)],['ゆっくり',p=>mark(p.slow)],['冬らしさ',p=>mark(p.winter)],['泊まる所',p=>esc(p.stay)],['名物',(p,k)=>esc(foods(k))],['外れる物',p=>esc(p.lose)],['荒天なら',p=>esc(p.storm)]];
 const x=$('.cmp')?.scrollLeft||0,on=k=>st.pat===k?' class="on"':'';
 $('#compare').innerHTML=`<h3>${PK.length}案を並べて比べる</h3><p class="lead">表は横に動かせます。旅費は、いま選んでいる夕食や帰り方で計算し、目安の${yen(GUIDE)}と比べています。空きは12/30の時点です。</p>
 <div class="cmp" role="region" aria-label="旅の候補の比較表" tabindex="0"><table><thead><tr><td></td>${PK.map(k=>`<th scope="col"${on(k)}>${esc(T.choices.pat.opts[k][0])}${T.plans[k].now?'<small>'+esc(T.plans[k].now)+'</small>':''}<button data-plan="${k}" aria-pressed="${st.pat===k}">${st.pat===k?'選択中':'この案を見る'}</button></th>`).join('')}</tr></thead><tbody>${R.map(([n,f])=>`<tr><th scope="row">${n}</th>${PK.map(k=>`<td${on(k)}>${f(T.plans[k],k)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
 <p class="more">ゆっくり：◎は同じ場所に半日以上、○は1〜3時間、△は立ち寄りが中心。冬らしさ：◎は冬だけ、○は冬がいちばんよい、－は季節を問わない。</p>`;
 // 選んだ案が隠れていたら、見える所まで動かす
 const box=$('.cmp'),sel=box.querySelector('thead .on'),lab=box.querySelector('tbody th').offsetWidth;box.scrollLeft=x;
 if(cmpPat!==st.pat){cmpPat=st.pat;if(sel.offsetLeft-lab<box.scrollLeft||sel.offsetLeft+sel.offsetWidth>box.scrollLeft+box.clientWidth)box.scrollLeft=sel.offsetLeft-lab}
}
// 選んだ案にない選択肢へのリンクは出さない
function links(){
 const a=(h,t)=>`<a href="${h}">${t}</a>`,sat=st.pat!=='iwamuro',night=st.pat!=='choseikan';
 $('#jump').innerHTML=a('#compare','旅の候補を比べる')+(sat?a('#satExtra','土曜の締め'):'')+(night?a('#sunExtra','日曜のもう一品'):'')+a('app/#t-niigata-2027-plan-0','アプリで見る');
 $('#planlinks').innerHTML=[a('#compare','候補の比較表'),sat&&a('#senbei','1/9の過ごし方'),night&&a('#night','そばとバー'),a('#return','1/11の帰り方')].filter(Boolean).join('　')+'　選ぶと移動や予算も変わります。';
}
function all(){days();const p=T.plans[st.pat];$('#summary').innerHTML=`<a href="#sunday"><b>${esc(p.sum[0])}</b></a><br>`+(st.pat==='city'?`とんかつ太郎 → ${st.afternoon==='kagura'?'砂丘館の神楽':st.senbei==='visit'?'旧齋藤家別邸':'沼垂散策'} → 今代司酒造`:esc(p.sum[1]));links();compare();eat();gift();ticket();todo();money()}
// 店へのリンクを押したら、その店を開いて見せる
const openHash=h=>{const d=/^#shop-/.test(h)&&document.getElementById(h.slice(1));if(d)d.open=true};
document.addEventListener('click',e=>{const l=e.target.closest('a[href^="#shop-"]');if(l)openHash(l.hash)});
addEventListener('hashchange',()=>{
 if(['#night','#senbei','#return','#sunday','#afternoon','#taste','#satExtra','#sunExtra'].includes(location.hash)){cur=location.hash==='#return'?'mon':['#senbei','#satExtra'].includes(location.hash)?'sat':'sun';days();($(location.hash)||$('#sunday')).scrollIntoView()}
 openHash(location.hash);
});
document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
 if(b.dataset.day){if(['#night','#senbei','#return','#sunday','#afternoon','#taste','#satExtra','#sunExtra'].includes(location.hash))history.replaceState(null,'',location.pathname+location.search);cur=b.dataset.day;days();$(`[data-day=${cur}]`).focus({preventScroll:true})}
 if(b.dataset.plan){
  if(shared){const url=new URL(location.href);url.searchParams.delete('plan');history.replaceState(null,'',url)}
  st.pat=b.dataset.plan;cur=st.pat==='iwamuro'?'sat':'sun';save();history.replaceState(null,'',location.pathname+location.search+'#sunday');all();
  $('#daynav').scrollIntoView();$(`[data-day=${cur}]`).focus({preventScroll:true});return}
 if(b.dataset.opt){
  if(shared){const url=new URL(location.href);url.searchParams.delete('plan');history.replaceState(null,'',url)}
  const choice=b.dataset.key;
  if(choice==='pat'){cur=b.dataset.opt==='iwamuro'?'sat':'sun';history.replaceState(null,'',location.pathname+location.search+'#sunday')}
  const y=b.closest('.switch').getBoundingClientRect().top;
  st[choice]=b.dataset.opt;save();all();
  const group=$(`[data-key=${choice}]`).closest('.switch');
  window.scrollBy(0,group.getBoundingClientRect().top-y);$(`[data-key=${b.dataset.key}][data-opt=${b.dataset.opt}]`).focus({preventScroll:true})}});
document.addEventListener('change',e=>{const k=e.target.dataset&&e.target.dataset.done;if(k){st.done[k]=e.target.checked;save()}});
fetch('assets/img/credits.json').then(r=>r.json()).then(c=>{$('#credits').innerHTML=Object.values(c).map(x=>`<li><a href="${esc(x.page)}" target="_blank" rel="noopener">${esc(x.title.replace(/^(File|ファイル):/,''))}</a> ${esc(x.artist||'')} / ${esc(x.license)}（縮小して使用）</li>`).join('')}).catch(()=>{});
all();openHash(location.hash);
if(location.hash==='#sunday')requestAnimationFrame(()=>$('#sunday').scrollIntoView());
})();
