const SHELL='tsvocab-shell-v1';
const AUDIO='tsvocab-audio-v1';
const FILES=['./','./index.html','./manifest.webmanifest','./icon-192.png','./icon-512.png','./icon-180.png'];

self.addEventListener('install',e=>{
  e.waitUntil(caches.open(SHELL).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting()));
});
self.addEventListener('activate',e=>{
  e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==SHELL&&k!==AUDIO).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));
});

async function serveAudio(req){
  const cache=await caches.open(AUDIO);
  const hit=await cache.match(req.url);
  if(!hit) return fetch(req);
  const range=req.headers.get('range');
  if(!range) return hit;
  // iOS/Safari 播放音檔需要 Range 回應
  const buf=await hit.arrayBuffer();
  const m=/bytes=(\d*)-(\d*)/.exec(range);
  let start=m[1]?parseInt(m[1],10):0;
  let end=m[2]?parseInt(m[2],10):buf.byteLength-1;
  if(!m[1]&&m[2]){start=buf.byteLength-parseInt(m[2],10);end=buf.byteLength-1;}
  end=Math.min(end,buf.byteLength-1);
  return new Response(buf.slice(start,end+1),{status:206,statusText:'Partial Content',headers:{
    'Content-Type':hit.headers.get('Content-Type')||'audio/mpeg',
    'Content-Range':'bytes '+start+'-'+end+'/'+buf.byteLength,
    'Content-Length':String(end-start+1),
    'Accept-Ranges':'bytes'}});
}

self.addEventListener('fetch',e=>{
  const req=e.request;
  if(req.method!=='GET') return;
  const url=new URL(req.url);
  if(url.origin!==location.origin) return;
  if(url.pathname.toLowerCase().endsWith('.mp3')){e.respondWith(serveAudio(req));return;}
  // 網頁本體：有網路就拿最新版，沒網路用快取
  e.respondWith(fetch(req).then(r=>{
    const copy=r.clone();caches.open(SHELL).then(c=>c.put(req,copy));return r;
  }).catch(()=>caches.match(req,{ignoreSearch:true}).then(r=>r||caches.match('./index.html'))));
});
