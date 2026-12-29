// 圏外でも開けるように、全ファイルを端末に保存する。中身が変わると V が変わり、次に開いたとき入れ替わる
const V='tabi-39ac5156f9',F=["./", "index.html", "app.js", "manifest.webmanifest", "icon-180.png", "icon-192.png", "icon-512.png", "data-index.json", "data-niigata-2027.json", "i/n1.jpg", "i/n10.jpg", "i/n11.jpg", "i/n12.jpg", "i/n13.jpg", "i/n14.jpg", "i/n15.jpg", "i/n16.jpg", "i/n17.jpg", "i/n18.jpg", "i/n19.jpg", "i/n2.jpg", "i/n20.jpg", "i/n3.jpg", "i/n4.jpg", "i/n5.jpg", "i/n7.jpg", "i/n8.jpg", "i/n9.jpg"];
self.addEventListener('install',e=>e.waitUntil(caches.open(V).then(c=>c.addAll(F.map(u=>new Request(u,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('tabi-')&&x!==V).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||!u.href.startsWith(self.registration.scope))return;
 e.respondWith(caches.open(V).then(c=>c.match(e.request.mode==='navigate'?'index.html':e.request,{ignoreSearch:true})).then(r=>r||fetch(e.request)))});
