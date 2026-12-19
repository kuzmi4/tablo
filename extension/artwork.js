"use strict";

var api = globalThis.browser ?? globalThis.chrome;

// Request only the site root, never the saved path.
function artworkOrigin(url) { return "https://" + new URL(url).hostname + "/*"; }

async function approveHosts(pending) {
  const origins = [...new Set([...pending.values()].flatMap(set=>[...set]))];
  if (!origins.length) return false;
  const dialog = $("#cdn-dialog");
  $("#cdn-list").textContent = origins.map(url=>new URL(url).hostname).join(", ");
  return new Promise(resolve=>{
    dialog.oncancel = e=>{ e.preventDefault(); finish(false); };
    const finish = allowed=>{dialog.close(); resolve(allowed);};
    $("#cdn-skip").onclick = ()=>finish(false);
    $("#cdn-allow").onclick = ()=>api.permissions.request({origins}).then(finish,()=>finish(false));
    dialog.showModal();
  });
}

function iconBounds(data,w,h) {
  let left=w,top=h,right=-1,bottom=-1;
  for(let y=0;y<h;y++) for(let x=0;x<w;x++){
    if(data[(y*w+x)*4+3]<24) continue;
    left=Math.min(left,x); top=Math.min(top,y);
    right=Math.max(right,x); bottom=Math.max(bottom,y);
  }
  if(right<left) throw Error("Пустое изображение");
  const pad=Math.ceil(Math.max(w,h)*.015);
  left=Math.max(0,left-pad); top=Math.max(0,top-pad);
  return [left,top,Math.min(w,right+1+pad)-left,Math.min(h,bottom+1+pad)-top];
}

async function largestFrame(blob) {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  if(bytes.length<22 || bytes[0] || bytes[1] || bytes[2]!==1 || bytes[3]) return blob;
  const view=new DataView(bytes.buffer);
  const count=view.getUint16(4,true);
  let best=0, frame;
  for(let i=6;i+16<=bytes.length && i<6+16*count;i+=16){
    const size=view.getUint32(i+8,true), offset=view.getUint32(i+12,true);
    const score=(bytes[i]||256)*(bytes[i+1]||256)*100+view.getUint16(i+6,true);
    if(!size || offset+size>bytes.length || score<=best) continue;
    best=score;
    const head=bytes.slice(0,22);
    head.set(bytes.subarray(i,i+16),6);
    const header=new DataView(head.buffer);
    header.setUint16(4,1,true); header.setUint32(18,22,true);
    frame=new Blob([head,bytes.subarray(offset,offset+size)],{type:"image/x-icon"});
  }
  return frame || blob;
}

function plausibleBrand(pixels,width,height,social){
  if(Math.min(width,height)/Math.max(width,height)<(social ? .82:.68)) return false;
  const colors=new Map();
  let total=0;
  const stride=4*Math.max(1,Math.floor(pixels.length/16384));
  for(let i=0;i<pixels.length;i+=stride){
    if(pixels[i+3]<96) continue;
    const key=(pixels[i]>>5)*64+(pixels[i+1]>>5)*8+(pixels[i+2]>>5);
    colors.set(key,(colors.get(key)||0)+1);
    total++;
  }
  const top=[...colors.values()].sort((a,b)=>b-a).slice(0,8).reduce((a,b)=>a+b,0);
  return total>0 && top/total>=(social ? .78:.51);
}

// Host access is already granted at this point. Only inspect icon metadata.
async function tabArtwork(root) {
  if(!api.tabs?.query || !api.scripting?.executeScript) return [];
  const roots=variants(root);
  const tabs=await api.tabs.query({url:roots.map(artworkOrigin)}).catch(()=>[]);
  for(const tab of tabs.filter(t=>t.url && roots.includes(new URL(t.url).origin))){
    const links=await liveMarks(tab).catch(()=>[]);
    if(links.length) return links;
  }
  return [];
}

function artworkScore(pixels,width,height,svg) {
  let visible=0,partial=0;
  const colors=new Set();
  for(let i=3;i<pixels.length;i+=4){
    const alpha=pixels[i];
    if(alpha<24) continue;
    visible++;
    if(alpha<245) partial++;
    if(colors.size<33) colors.add((pixels[i-3]<<16)|(pixels[i-2]<<8)|pixels[i-1]);
  }
  if(!visible) return 0;
  const side=Math.max(width,height);
  const ratio=Math.min(width,height)/side;
  const coarse=side<96 && colors.size<=16 && !partial;
  return Math.min(side,192)*Math.sqrt(ratio)*(coarse ? .72 : 1)+(svg?8:0);
}

// Parse only in inert template content. Never attach remote nodes to the tab.
function artworkLinks(html, origin, base) {
  const template = document.createElement("template");
  // Chromium checks style attributes even in inert templates. Rename before
  // tokenization, including mixed case, multiline and slash-separated attributes.
  // This is not a sanitizer: the fragment must remain detached.
  template.innerHTML = html.replace(/([\t\n\f\r /])style(?=[\t\n\f\r ]*=)/gi, "$1data-tablo-style");
  const fragment = template.content;
  const href = fragment.querySelector("base[href]")?.getAttribute("href");
  if (href) {
    try {
      const url = new URL(href, base);
      if (url.protocol === "https:" && !url.username && !url.password) base = url.href;
    } catch { /* Retain the response URL. */ }
  }
  return brandLinks(origin, fragment, base);
}

async function findArtwork(site, batchSignal, pending=new Map(), minimum=16, hints=[]) {
  if(new URL(site).protocol!=="https:") throw Error("Для поиска значка нужен HTTPS.");
  if(!batchSignal){
    let result;
    const root=new URL(site).origin;
    if(!await api.permissions.request({origins:variants(root).map(artworkOrigin)})) throw Error("Доступ к сайту не предоставлен.");
    try { result=await findArtwork(site,new AbortController().signal,pending); } catch {}
    if(await approveHosts(pending)){
      try {
        const retry=await findArtwork(site,new AbortController().signal);
        if(iconSize(retry)>=iconSize(result)) return retry;
      } catch {}
    }
    if(result) return result;
    throw Error("Значок не найден. Можно загрузить свой PNG.");
  }
  const root = new URL("/", site);
  if (root.protocol !== "https:") throw Error("Для поиска значка нужен HTTPS.");
  const timeout = AbortSignal.timeout(12000);
  const signal = batchSignal ? AbortSignal.any([batchSignal, timeout]) : timeout;
  const local = (raw, base = root) => {
    if (!raw) return;
    try {
      const url = new URL(raw, base);
      if (url.protocol === "https:" && !url.username && !url.password) return url.href;
    } catch { /* malformed link */ }
  };
  const checks=new Map();
  async function get(url,max) {
    const external=new URL(url).origin!==root.origin;
    const host=artworkOrigin(url);
    if(external && !checks.has(host)){
      if(checks.size>=6) throw Error();
      checks.set(host,api.permissions.contains({origins:[host]}));
    }
    if(external && !await checks.get(host)){
      if(!pending.has(root.origin)) pending.set(root.origin,new Set());
      pending.get(root.origin).add(host);
      throw Error("Нет доступа к источнику значка.");
    }
    // A redirect can lead to a sign-in page or another unapproved host.
    const response=await fetch(url,{mode:"cors",credentials:"omit",redirect:"manual",
      referrerPolicy:"no-referrer",signal:AbortSignal.any([signal,AbortSignal.timeout(4500)])});
    if(!response.ok) throw Error();
    const reader = response.body.getReader();
    const chunks = [];
    let size = 0;
    while (true) {
      const {done,value} = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > max) { await reader.cancel(); throw Error(); }
      chunks.push(value);
    }
    const blob=new Blob(chunks,{type:response.headers.get("content-type") || ""});
    return {blob,base:url};
  }
  const sources = new Map();
  function add(url, sizes="", type="", touch=false) {
    if (!url) return;
    const px = Math.max(0,...String(sizes).split(/\s+/).slice(0,16).map(s => parseInt(s,10)||0));
    const score = /svg/i.test(type) || /\.svg($|\?)/i.test(url) ? 1000 : touch ? 800 : px>=192 && type==="manifest" ? 850+Math.min(px,512)/4 : Math.min(px,512);
    sources.set(url,Math.max(score,sources.get(url)||0));
  }
  const brands=new Map();
  function brand(url,kind,priority){
    if(!url || sources.has(url) || brands.size>=10) return;
    brands.set(url,kind);
    sources.set(url,priority);
  }
  let manifest;
  function collect(href,rel,sizes,type,base=root){
    if(rel==="geometry") return brand(href,rel,520);
    const url=local(href,base);
    if(!url) return;
    if(rel==="brand" || rel==="social" || rel==="service"){
      const parsed=new URL(url);
      const priority=rel==="service"?650:rel==="brand"?500:145;
      if(/\/1x\//.test(parsed.pathname) && !parsed.search && /\.(png|webp)$/i.test(parsed.pathname)){
        parsed.pathname=parsed.pathname.replace("/1x/","/2x/");
        brand(parsed.href,rel,priority+1);
      }
      return brand(url,rel,priority);
    }
    const tokens=rel.toLowerCase().split(/\s+/);
    if(tokens.includes("manifest")) manifest??=url;
    const touch=tokens.some(r=>r.startsWith("apple-touch-icon"));
    if(touch || tokens.includes("icon")) add(url,sizes,type,touch);
  }
  for(const entry of hints) collect(...entry);
  for(const entry of await tabArtwork(root)) collect(...entry);
  if(!manifest && ![...sources].some(([url,score])=>!brands.has(url) && score>=160)){
    try {
      const {blob,base}=await get(root.href,2097152);
      for (const entry of artworkLinks(await blob.text(), root.origin, base)) collect(...entry);
    } catch { /* Conventional icon paths can still work. */ }
  }
  if(manifest){
    try {
      const {blob,base}=await get(manifest,262144);
      const data=JSON.parse(await blob.text());
      for (const icon of data.icons.slice(0,32)) add(local(icon.src,base),icon.sizes,/svg/i.test(icon.type)?icon.type:"manifest");
    } catch { /* optional manifest */ }
  }
  add(local("/apple-touch-icon.png"),"128x128");
  add(local("/favicon.ico"));
  let best=null, bestScore=0;
  for (const [url] of [...sources].sort((a,b)=>b[1]-a[1]).slice(0,9)) {
    if (signal.aborted) break;
    let src;
    try {
      const kind=brands.get(url);
      const blob=kind==="geometry"?new Blob([url],{type:"image/svg+xml"}):(await get(url,1048576)).blob;
      if (!/^image\//i.test(blob.type)) continue;
      src = URL.createObjectURL(await largestFrame(blob));
      const img = new Image();
      img.src = src;
      await img.decode();
      const svg = blob.type.startsWith("image/svg+xml");
      const w = img.naturalWidth, h = img.naturalHeight;
      if (!w || !h || Math.max(w,h)>4096) continue;
      const canvas=document.createElement("canvas");
      const factor=(svg?512:Math.min(512,Math.max(w,h)))/Math.max(w,h);
      canvas.width=Math.max(1,Math.round(w*factor));
      canvas.height=Math.max(1,Math.round(h*factor));
      const ctx=canvas.getContext("2d",{willReadFrequently:true});
      ctx.imageSmoothingQuality="high";
      ctx.drawImage(img,0,0,canvas.width,canvas.height);
      const pixels=ctx.getImageData(0,0,canvas.width,canvas.height).data;
      if(kind && !plausibleBrand(pixels,w,h,kind==="social")) continue;
      const bounds=iconBounds(pixels,canvas.width,canvas.height);
      const [, ,cw,ch]=bounds;
      const size=Math.max(cw,ch);
      if(kind && Math.min(cw,ch)<.65*size) continue;
      const score=artworkScore(pixels,cw,ch,svg)*(kind==="social" ? .89 : kind ? .95 : 1);
      if(size<minimum || score<=bestScore || Math.min(cw,ch)*4<size) continue;
      const out=document.createElement("canvas");
      const scale=Math.min(1,192/size);
      out.width=Math.max(1,Math.round(cw*scale));
      out.height=Math.max(1,Math.round(ch*scale));
      const target=out.getContext("2d");
      target.imageSmoothingQuality="high";
      target.drawImage(canvas,...bounds,0,0,out.width,out.height);
      if(minimum>=48 && typeof tileMedia!=="undefined" && !tileMedia.legible(out)) continue;
      best=out.toDataURL(); bestScore=score;
      if(score>=175) break;
    } catch { /* try the next advertised icon */ }
    finally { if (src) URL.revokeObjectURL(src); }
  }
  if(bestScore>=120) pending.delete(root.origin);
  if(best) return best;
  throw Error("На сайте не найден крупный значок. Можно загрузить свой PNG.");
}

// One permission prompt per batch and one lookup per HTTPS origin.
let gatheringIcons = false;
async function collectArtwork(entries, importing = false) {
  if (gatheringIcons) return new Map();
  const roots = [...new Set(entries.map(entry => new URL(entry.url)).filter(u => u.protocol === "https:").map(u => u.origin))];
  const images = new Map();
  if (!roots.length) return images;
  gatheringIcons = true;
  const dialog = $("#hd-progress");
  const minimize = document.getElementById("hd-hide");
  const refresh = document.getElementById("refresh-hd");
  const popular = document.getElementById("import-popular");
  refresh.disabled = popular.disabled = true;
  let background = false;
  minimize.onclick = () => {
    background = true;
    dialog.close();
    if (importing) $("#popular").close();
    ui.settings.close();
    minimize.hidden = true;
    dialog.classList.add("background-job");
    dialog.show();
  };
  const bar = dialog.querySelector("progress");
  const status = dialog.querySelector("p");
  const controller = new AbortController();
  const {signal} = controller;
  // Chrome APIs and image decoding may still be pending after fetch is aborted.
  const stopped = new Promise(resolve => signal.addEventListener("abort", () => resolve(false), {once:true}));
  const stop = $("#hd-stop");
  stop.textContent = importing ? "Продолжить без ожидания" : "Сохранить найденные";
  stop.onclick = () => controller.abort();
  dialog.oncancel = event => {
    event.preventDefault();
    controller.abort();
  };
  bar.max = roots.length;
  bar.value = 0;
  status.textContent = "Ожидаем разрешения браузера…";
  dialog.showModal();
  try {
    const origins = [...new Set(roots.flatMap(variants).map(artworkOrigin))];
    const granted = await Promise.race([api.permissions.request({origins}).catch(() => false), stopped]);
    if (signal.aborted) return images;
    const pending=new Map();
    let queue=roots;
    let cursor = 0, done = 0;
    async function worker() {
      while (!signal.aborted && cursor < queue.length) {
        const root = queue[cursor++];
        try {
          const access = granted || await api.permissions.contains({origins:["https://" + new URL(root).hostname + "/*"]});
          if (access && !signal.aborted) {
            const icon=await findArtwork(root,signal,pending,48);
            if(!signal.aborted && iconSize(icon)>=iconSize(images.get(root))) images.set(root,icon);
          };
        } catch { /* Keep the current icon for this site. */ }
        if (signal.aborted) return;
        bar.value = ++done;
        status.textContent = "Проверено " + done + " из " + queue.length + " · Найдено: " + images.size;
      }
    }
    const runQueue = () => Promise.race([
      Promise.all(Array.from({length:Math.min(4,queue.length)},worker)), stopped
    ]);
    status.textContent = "Проверяем сайты…";
    await runQueue();
    if(!background && !signal.aborted && pending.size && await approveHosts(pending)){
      queue=[...pending.keys()]; cursor=done=bar.value=0; bar.max=queue.length;
      status.textContent="Проверяем значки на CDN…";
      await runQueue();
    }
    return images;
  } finally {
    gatheringIcons = false;
    refresh.disabled = popular.disabled = minimize.hidden = false;
    if (background) dialog.classList.remove("background-job");
    stop.onclick = dialog.oncancel = minimize.onclick = null;
    dialog.close();
  }
}

function iconSize(data) {
  if(!data?.startsWith("data:image/png;base64,")) return 0;
  const bytes=Uint8Array.from(atob(data.slice(22,54)),c=>c.charCodeAt(0));
  const view=new DataView(bytes.buffer);
  return Math.max(view.getUint32(16),view.getUint32(20));
}

function canRefreshIcon(tile) {
  return !tile.useInitials && !(tile.preview && tile.usePreview) && (!tile.icon || tile.autoIcon) && tile.url.startsWith("https://");
}

document.getElementById("refresh-hd").onclick = async () => {
  await refreshIcons(false);
  if (!ui.settings.open && ui.fileStatus.textContent) notify(ui.fileStatus.textContent);
};
async function refreshIcons(automatic, visits) {
  const entries = board.tiles.filter(t=>canRefreshIcon(t) && (!visits || visits.has(new URL(t.url).origin)));
  {
    for(let i=entries.length-1;i>=0;i--){
      if(!entries[i].icon) continue;
      try {
        if(iconSize(await tileMedia.readImage(entries[i].icon))>=160) entries.splice(i,1);
      } catch { entries.splice(i,1); }
    }
  }
  const output = automatic ? {} : ui.fileStatus;
  if (!entries.length) {
    output.textContent = "Нет значков для улучшения. HD-значки, свои изображения и превью сохранены.";
    return;
  }
  output.textContent = "";
  const previous = new Map(entries.map(t => [t.id,t]));
  const images = new Map();
  if(automatic){
    const roots=[...new Set(entries.map(t=>new URL(t.url).origin))];
    async function worker(){
      while(roots.length){
        const root=roots.shift();
        try {
          const visit=visits?.get(root);
          if(await api.permissions.contains({origins:[artworkOrigin(visit?.origin || root)]}))
            images.set(root,await findArtwork(visit?.origin || root,new AbortController().signal,new Map(),96,visit?.links));
        } catch {}
      }
    }
    await Promise.all([worker(),worker(),worker()]);
  } else {
    for(const [key,value] of await collectArtwork(entries)) images.set(key,value);
  }
  if (!images.size) {
    output.textContent = "Значки не найдены или доступ не предоставлен. Прежние значки сохранены.";
    return;
  }
  for(const entry of entries){
    if(!entry.icon) continue;
    const candidate=images.get(new URL(entry.url).origin);
    if(!candidate) continue;
    try {
      const current=await tileMedia.readImage(entry.icon);
      if(candidate===current || iconSize(candidate)<=iconSize(current)) previous.delete(entry.id);
    } catch { previous.delete(entry.id); }
  }
  let count = 0;
  const saved = await update(next => {
    for (const tile of next.tiles) {
      const old = previous.get(tile.id);
      if (!old || old.url !== tile.url || old.icon !== tile.icon || old.autoIcon !== tile.autoIcon || !canRefreshIcon(tile)) continue;
      const icon = images.get(new URL(tile.url).origin);
      if (!icon) continue;
      tile.icon = icon;
      tile.autoIcon = true;
      count++;
    }
    return count > 0;
  }, automatic);
  output.textContent = saved ? "Обновлено значков: " + count + " из " + entries.length + ". Остальные сохранены." : count ? "Обновление не сохранено." : "Более чётких значков не найдено.";
};

async function upgradeIconsOnce(){
  await navigator.locks.request("tablo-icons-45",{ifAvailable:true},async lock=>{
    if(!lock) return;
    const session=api.storage.session;
    const keys=board.tiles.filter(canRefreshIcon).map(t=>"marks:"+new URL(t.url).origin);
    const pending=session && keys.length ? await session.get(keys) : {};
    const visits=new Map();
    for(const [key,visit] of Object.entries(pending)){
      if(visit.at>Date.now()-86400000 && variants(key.slice(6)).includes(visit.origin))
        visits.set(key.slice(6),visit);
    }
    if(visits.size) await refreshIcons(true,visits);
    if(Object.keys(pending).length) await session.remove(Object.keys(pending));
    if(localStorage.getItem("tablo-icons-44")) return;
    await refreshIcons(true);
    localStorage.setItem("tablo-icons-44","done");
  });
}
