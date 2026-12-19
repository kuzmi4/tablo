"use strict";

var api = globalThis.browser ?? globalThis.chrome;

function variants(raw){
  const u=new URL(raw);
  if(u.protocol!=="https:") return [];
  const roots=[u.origin];
  if(u.hostname.includes(".") && !/^[0-9.]+$/.test(u.hostname)){
    u.hostname=u.hostname.startsWith("www.")?u.hostname.slice(4):"www."+u.hostname;
    roots.push(u.origin);
  }
  return roots;
}

async function liveMarks(tab){
  if(!tab.url || tab.incognito || tab.discarded) return [];
  const origin=new URL(tab.url).origin;
  if(!await api.permissions.contains({origins:[origin+"/*"]})) return [];
  const [{result}]=await api.scripting.executeScript({target:{tabId:tab.id},args:[origin],func:brandLinks});
  if(tab.favIconUrl?.startsWith("https://")) result.push([tab.favIconUrl,"icon","",""]);
  return result;
}

// Self-contained because Chrome serializes this function for the isolated world.
function brandLinks(origin,doc,base) {
  const live=!doc;
  if(live){
    if(location.origin!==origin) return [];
    doc=document;
    base=document.baseURI;
  }
  const home=!live || (location.pathname==="/" && !location.search);
  const links=[];
  function emit(raw,rel,sizes="",type=""){
    if(typeof raw!=="string" || !raw.trim() || raw.length>2048 || links.length>=64) return;
    try {
      const url=new URL(raw,base);
      if(url.protocol!=="https:" || url.username || url.password) return;
      links.push([url.href,rel,sizes,type]);
    } catch {}
  }
  for(const node of (live?doc.head:doc).querySelectorAll("link[rel][href]")){
    if(/(^|\s)(icon|apple-touch-icon(-precomposed)?|manifest)(\s|$)/i.test(node.rel))
      emit(node.getAttribute("href"),node.rel,node.sizes.value,node.type);
  }
  for(const meta of doc.querySelectorAll("meta[content]")){
    const key=(meta.getAttribute("itemprop")||meta.getAttribute("property")||meta.name||"").toLowerCase();
    if(["logo","msapplication-tileimage","msapplication-square150x150logo"].includes(key)) emit(meta.content,"brand");
    if(home && ["image","og:image","og:image:secure_url","twitter:image"].includes(key)) emit(meta.content,"social");
  }
  if(home) for(const node of Array.from(doc.querySelectorAll('script[type="application/ld+json"]')).slice(0,8)){
    if(node.textContent.length>131072) continue;
    try {
      const data=JSON.parse(node.textContent);
      const rows=Array.isArray(data)?data:[data,...(Array.isArray(data?.["@graph"])?data["@graph"]:[])];
      for(const row of rows.slice(0,64)){
        if(![row?.["@type"]].flat().some(t=>["Organization","Corporation","WebSite","OnlineBusiness"].includes(t))) continue;
        const logo=row.logo;
        emit(logo?.url||logo?.contentUrl||logo,"brand");
      }
    } catch {}
  }
  const service=new URL(origin).hostname.replace(/^www\./,"").split(".")[0];
  const selector='img[itemprop="logo"],header img,nav img,[role="banner"] img,header svg,nav svg,[role="banner"] svg';
  for(const node of Array.from(doc.querySelectorAll(selector)).slice(0,80)){
    const parent=node.closest("a");
    const label=[node.id,node.getAttribute("class"),parent?.id,parent?.getAttribute("class"),node.getAttribute("itemprop")].join(" ");
    const name=(node.getAttribute("alt")||node.getAttribute("aria-label")||parent?.getAttribute("aria-label")||"").toLowerCase().trim();
    const matches=service.length>=3 && (name===service || name===service+" logo" || name.endsWith(" "+service));
    if((!matches && !/logo|brand[-_ ]?mark/i.test(label)) || /partner|sponsor|avatar|payment/i.test(label)) continue;
    if(node.localName==="img"){
      const retina=(node.getAttribute("srcset")||"").split(",").find(x=>/\s2x\s*$/.test(x));
      if(retina) emit(retina.trim().split(/\s+/)[0],"brand");
      if(live) emit(node.currentSrc,matches?"service":"brand");
      emit(node.getAttribute("src"),matches?"service":"brand");
    } else {
      // Only carry static, self-contained geometry, never markup from the page.
      const view=node.getAttribute("viewBox");
      if(!view || !/^[0-9., +eE-]+$/.test(view) || node.querySelector("use,image,text,script,style,foreignObject,[transform]")) continue;
      const paths=[...node.querySelectorAll("path[d]")];
      if(!paths.length || paths.length>24) continue;
      const parts=paths.map(path=>{
        const d=path.getAttribute("d"), fill=path.getAttribute("fill")||node.getAttribute("fill")||"black";
        if(!/^[a-zA-Z0-9., +\s-]+$/.test(d) || !/^(#[a-f0-9]{3,8}|[a-z]+)$/i.test(fill)) return "";
        return '<path d="'+d+'" fill="'+fill+'" fill-rule="'+(path.getAttribute("fill-rule")==="evenodd"?"evenodd":"nonzero")+'"/>';
      });
      if(parts.every(Boolean) && parts.join("").length<48000 && links.length<64)
        links.push(['<svg xmlns="http://www.w3.org/2000/svg" viewBox="'+view+'">'+parts.join("")+'</svg>',"geometry"]);
    }
  }
  if(live){
    const marks=doc.querySelectorAll('header [class*="logo" i],nav [class*="logo" i],[role="banner"] [class*="logo" i],header [id*="logo" i],header a[href="/"]');
    for(const node of [...marks].slice(0,12)){
      if(node.closest('[class*="partner" i],[class*="sponsor" i],[class*="avatar" i]')) continue;
      for(const pseudo of [null,"::before","::after"]){
        const bg=getComputedStyle(node,pseudo).backgroundImage;
        const match=/^url\(["']?(https:[^"')]+)["']?\)$/.exec(bg);
        if(match) emit(match[1],"brand");
      }
    }
    for(const item of performance.getEntriesByType("resource").slice(-300)){
      if(!["img","css","link"].includes(item.initiatorType)) continue;
      const file=item.name.split(/[?#]/)[0].split("/").pop();
      if(/^(?:apple-touch-icon|favicon|site-logo|brand-logo|logo)(?:[-_.]([0-9]+x[0-9]+|[a-f0-9]{6,}|dark|light|square|color))*\.(png|webp|svg|ico)$/i.test(file))
        emit(item.name,/^(apple-touch-icon|favicon)/i.test(file)?"icon":"brand");
    }
  }
  return links;
}

