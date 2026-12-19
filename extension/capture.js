"use strict";

var api = globalThis.browser ?? globalThis.chrome;

// Take one snapshot only on the explicit toolbar action. Never forward a
// screenshot if the active tab or its URL changed while Chrome captured it.
async function capturePage(tab) {
  if (!/^https?:\/\//i.test(tab.url) || tab.incognito || tab.splitViewId >= 0) {
    throw new Error("Для превью открой обычную страницу сайта вне разделённого окна.");
  }
  const url = new URL(tab.url);
  if (url.username || url.password || tab.url.length > 4096) {
    throw new Error("Для превью нужен адрес без учётных данных длиной до 4096 символов.");
  }
  const image = await api.tabs.captureVisibleTab(tab.windowId, { format: "jpeg", quality: 80 });
  const current = await api.tabs.get(tab.id);
  if (!current.active || current.url !== tab.url || current.splitViewId >= 0) {
    throw new Error("Страница изменилась во время съёмки. Повтори попытку.");
  }
  return { image, title: tab.title?.slice(0, 80) || url.hostname, url: tab.url };
}

api.action.onClicked.addListener(async tab => {
  const key = "capture-" + crypto.randomUUID();
  try {
    try {
      const result = await capturePage(tab);
      await api.storage.session.set({ [key]: result });
    } catch (error) {
      const message = error.message && /[а-я]/i.test(error.message) ? error.message : "Не удалось создать превью. Попробуй ещё раз на открытом сайте.";
      await api.storage.session.set({ [key]: { error: message } });
    }
    await api.tabs.create({ url: api.runtime.getURL("index.html#" + key) });
  } catch (error) {
    await api.storage.session.remove(key);
    console.warn("Табло: не удалось открыть редактор", error.message);
  }
});

// Chrome service workers import the shared helpers; Firefox loads them as background scripts.
if (typeof importScripts === "function") importScripts("brand.js");

// Keep only short-lived public logo references for saved sites.
async function rememberMarks(tab){
  if(tab.incognito || tab.discarded || !tab.url?.startsWith("https://")) return;
  const origin=new URL(tab.url).origin;
  if(!await api.permissions.contains({origins:[origin+"/*"]})) return;
  const roots=variants(origin);
  const keys=roots.map(r=>"marks:"+r);
  const cached=await api.storage.session.get([...keys,"marksDone:"+origin]);
  if(cached["marksDone:"+origin]>Date.now()-3600000) return;
  const tiles=(await api.storage.local.get("tablo.current"))["tablo.current"]?.board?.tiles || [];
  const matches=roots.filter(root=>tiles.some(t=>!t.useInitials && t.url.startsWith("https://") &&
    new URL(t.url).origin===root && (!t.icon || t.autoIcon) && !(t.preview && t.usePreview)));
  if(!matches.length) return;
  const links=(await liveMarks(tab)).filter(([url,type])=>{
    if(type==="geometry") return true;
    const u=new URL(url);
    return u.protocol==="https:" && !u.username && !u.password && !u.hash &&
      (!u.search || /^\?(v|ver|version)=[\w.-]{1,32}$/.test(u.search));
  }).slice(0,20);
  if(!links.length) return;
  const at=Date.now();
  const data={["marksDone:"+origin]:at};
  for(const root of matches) data["marks:"+root]={origin,at,links};
  await api.storage.session.set(data);
}

api.tabs.onUpdated.addListener((id,change,tab)=>{
  if(change.status==="complete") rememberMarks(tab).catch(()=>{});
});
