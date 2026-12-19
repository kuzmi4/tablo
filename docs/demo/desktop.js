"use strict";

var api = globalThis.browser ?? globalThis.chrome;

// Keep transient selection and clipboard state out of the portable board.
const desktop = (() => {
  let scope, bar, cut, labelTimer;
  const selected = new Set();
  const grid = () => ui.folderDialog.open ? ui.folderTiles : ui.tiles;
  const cards = root => [...root.querySelectorAll(":scope > .tile[data-id]")];
  const findCard = id => cards(grid()).find(c => c.dataset.id === id);
  const writable = e => !e.target.closest("input,textarea,select,[contenteditable]") &&
    !$("dialog[open]:not(#folder-dialog),:popover-open");
  const owner = () => ui.folderDialog.open ? ui.folderDialog : document.body;

  function menu(anchor, rows, searchable=false) {
    const panel = element("div","card-actions quick-menu");
    panel.popover = "manual";
    const field = element("input");
    if (searchable) {
      field.type = "search";
      field.placeholder = "Найти папку";
      field.oninput = () => {
        for (const row of panel.querySelectorAll("button"))
          row.hidden = !row.textContent.toLowerCase().includes(field.value.toLowerCase());
      };
      panel.append(field);
    }
    for (const [label,run] of rows) {
      panel.append(button(label,"button subtle",()=>{
        panel.hidePopover();
        run();
      }));
    }
    panel.onkeydown = e => {
      const shown = [...panel.querySelectorAll("button:not([hidden])")];
      if (e.target===field && e.key==="Enter") shown[0]?.click();
      if (!["ArrowDown","ArrowUp"].includes(e.key) || !shown.length) return;
      e.preventDefault();
      const i = shown.indexOf(e.target);
      shown[(i+shown.length+(e.key==="ArrowDown"?1:-1))%shown.length].focus();
    };
    owner().append(panel);
    panel.ontoggle = () => { if (!panel.matches(":popover-open")) panel.remove(); };
    panel.showPopover();
    const r = anchor.getBoundingClientRect?.() || anchor;
    panel.style.left = Math.max(5,Math.min(r.left,innerWidth-panel.offsetWidth-5))+"px";
    panel.style.top = Math.max(5,Math.min(r.bottom,innerHeight-panel.offsetHeight-5))+"px";
    panel.firstChild.focus({preventScroll:true});
  }

  function rename(id) {
    const card = findCard(id);
    if (!card || $(".inline-name")) return;
    const item = [...board.tiles,...board.groups].find(t=>t.id===id);
    const key = item.name ? "name" : "title";
    const input = element("input","inline-name");
    input.value = item[key];
    input.maxLength = item.name ? 512 : 80;
    input.setAttribute("aria-label","Новое название");
    const wasDraggable=card.draggable;
    card.draggable = false;
    card.append(input);
    input.onclick = e=>e.stopPropagation();
    let save=false;
    input.onkeydown = e=>{
      if (e.isComposing || !["Enter","Escape"].includes(e.key)) return;
      e.preventDefault();
      save=e.key==="Enter";
      input.blur();
      card.querySelector("a,.group-label")?.focus({preventScroll:true});
    };
    input.onblur = async ()=>{
      const value = input.value.trim();
      input.remove();
      card.draggable = wasDraggable;
      if (!save || !value || value===item[key]) return;
      if (await update(next=>{
        const row = (item.name ? next.groups : next.tiles).find(t=>t.id===id);
        if (row?.[key]!==item[key]) throw Error("Название изменилось в другой вкладке.");
        row[key]=value;
        row.sample=false;
      })) notify("Название изменено.",true);
    };
    input.select();
  }

  function reveal(tile) {
    if (ui.query.value) { ui.query.value=""; render(); }
    if (tile.group) {
      if (!ui.folderDialog.open) showGroup(tile.group);
      else {
        openGroup=tile.group;
        $("#folder-filter").value="";
        renderFolder();
      }
    } else if (ui.folderDialog.open) ui.folderDialog.close();
    const card=findCard(tile.id);
    card?.scrollIntoView({block:"nearest"});
    card?.classList.add("found-site");
    setTimeout(()=>card?.classList.remove("found-site"),2400);
  }

  function pin(next,id,cell) {
    if (!cell || next.sort || !layoutState) return;
    next.positions=[[id,...cell],...positionsOf(layoutState).filter(([key])=>key!==id)];
  }

  async function addLinks(text,cell) {
    const lines=text.trim().split(/\s+/);
    if (!lines.every(looksLikeAddress)) return notify("Вставь один или несколько адресов сайтов.");
    let urls;
    try { urls=[...new Set(lines.map(siteUrl))]; }
    catch (error) { return notify(error.message); }
    if (urls.length>1 && !confirm("Добавить сайты ("+urls.length+")?")) return;
    const group=ui.folderDialog.open ? openGroup : "";
    // Use only titles already available locally. Never fetch a pasted URL.
    const titles=new Map();
    if (api?.tabs && await api.permissions?.contains({permissions:["tabs"]})) {
      try {
        for (const tab of await api.tabs.query({currentWindow:true})) {
          if (!tab.incognito && tab.title?.trim() && tab.url) titles.set(tab.url,tab.title.trim());
        }
      } catch { /* The hostname is always available. */ }
    }
    const added=[], duplicates=[];
    const ok=await update(next=>{
      if (group && !next.groups.some(g=>g.id===group)) throw Error("Папка удалена.");
      const known=new Map(next.tiles.map(t=>[t.url,t]));
      for (const url of urls) {
        if (known.has(url)) { duplicates.push(known.get(url)); continue; }
        const tile={id:crypto.randomUUID(),title:(titles.get(url)||new URL(url).hostname).slice(0,80),url,group};
        next.tiles.push(tile);
        if (!group) next.order.push(tile.id);
        added.push(tile);
      }
      if (!added.length) return false;
      if (!group) pin(next,added[0].id,cell);
    });
    if (!ok) {
      if (!added.length && duplicates.length) {
        reveal(duplicates[0]);
        notify("Уже добавлено: "+duplicates[0].title);
      }
      return;
    }
    reveal(added[0]);
    notify((added.length===1 ? "Добавлен "+added[0].title : "Добавлено сайтов: "+added.length)+
      (duplicates.length ? " · Пропущено повторов: "+duplicates.length : ""),true);
    if (added.length===1) $("#notice").append(button("Изменить","notice-action",()=>editTile(added[0])));
  }

  function moveSites(next,ids,destination,before) {
    const moving=new Set(ids);
    if (destination && !next.groups.some(g=>g.id===destination)) throw Error("Папка удалена.");
    const seen=new Set(next.tiles.filter(t=>t.group===destination && !moving.has(t.id)).map(t=>t.url));
    const byId=new Map(next.tiles.map(t=>[t.id,t]));
    const sites=ids.map(id=>byId.get(id));
    for (const t of sites) {
      if (!t) throw Error("Состав сайтов изменился.");
      if (seen.has(t.url)) throw Error("В месте назначения повторяется адрес "+t.url);
      seen.add(t.url);
    }
    if (!sites.length) return;
    next.tiles=next.tiles.filter(t=>!moving.has(t.id));
    next.order=next.order.filter(id=>!moving.has(id));
    for (const t of sites) t.group=destination;
    const i=next.tiles.findIndex(t=>t.id===before);
    next.tiles.splice(i<0?next.tiles.length:i,0,...sites);
    if (!destination) next.order.push(...ids);
  }

  async function transfer(ids,destination,cell,before) {
    const create=destination===newFolderValue;
    if (create) destination=crypto.randomUUID();
    const ok=await update(next=>{
      if (create) {
        next.groups.push({id:destination,name:"Новая папка"});
        const i=next.order.findIndex(id=>ids.includes(id));
        next.order.splice(i<0?next.order.length:i,0,destination);
        pin(next,destination,cell);
      }
      moveSites(next,ids,destination,before);
      if (!destination && cell && !next.sort && layoutState) {
        const pins=positionsOf(layoutState).filter(([id])=>!ids.includes(id));
        const first=layoutState.placed.get(ids[0]);
        const cells=ids.map((id,i)=>{
          const p=layoutState.placed.get(id);
          return [id,cell[0]+(p&&first?p.x-first.x:i),cell[1]+(p&&first?p.y-first.y:0)];
        });
        next.positions=[...cells,...pins];
      }
    });
    if (!ok) return;
    cut=null;
    stop();
    if (create) {
      if (ui.folderDialog.open) ui.folderDialog.close();
      if (ui.query.value) { ui.query.value="";render(); }
      requestAnimationFrame(()=>rename(destination));
    }
    notify(create?"Папка создана.":"Сайты перемещены.",true);
  }

  function destinations(anchor,ids) {
    const source=board.tiles.find(t=>t.id===ids[0])?.group;
    const same=ids.every(id=>board.tiles.find(t=>t.id===id)?.group===source);
    const rows=[{id:"",name:"На табло"},...board.groups].filter(g=>!same || g.id!==source)
      .map(g=>[g.name,()=>transfer(ids,g.id)]);
    rows.push(["＋ Создать папку",()=>transfer(ids,newFolderValue)]);
    menu(anchor,rows,rows.length>9);
  }

  async function openSet(group,mode) {
    const sites=sortedItems(board.tiles.filter(t=>t.group===group.id),group.sort,board);
    if (!sites.length) return notify("В папке нет сайтов.");
    if (sites.length>12 && !confirm("Открыть вкладки ("+sites.length+")?")) return;
    try {
      if (mode==="group" && !await api.permissions.request({permissions:["tabGroups"]}))
        return notify("Для группировки нужен доступ к группам вкладок.");
      if (mode==="window") return await api.windows.create({url:sites.map(t=>t.url)});
      const ids=[];
      for (const site of sites) ids.push((await api.tabs.create({url:site.url,active:false})).id);
      if (mode==="group") {
        const id=await api.tabs.group({tabIds:ids});
        await api.tabGroups.update(id,{title:group.name,color:["grey","green","blue","purple","orange","yellow","grey"][folderColor(group)]});
      }
    } catch (error) { notify("Не удалось завершить открытие: "+error.message); }
  }

  function options(anchor,item,kind) {
    if (kind==="size") return menu(anchor,["1x1","2x1","2x2"].map(v=>[
      v.replace("x"," × "),async()=>{
        if (await saveCardSize(item.id,v) && board.prefs.layout==="compact")
          notify("Размер применится вне компактного вида.",true);
      }
    ]));
    if (kind==="open") return menu(anchor,[
      ["Открыть все сайты",()=>openSet(item,"tabs")],
      ["В новом окне",()=>openSet(item,"window")],
      ["В группе вкладок",()=>openSet(item,"group")]
    ]);
    menu(anchor,colors.map(v=>[v,async()=>{
      if (await update(next=>{
        const row=next.groups.find(t=>t.id===item.id);
        if (!row) return false;
        row.color=v;
        row.sample=false;
      })) notify("Цвет изменён.",true);
    }]));
  }

  function sites(root) {
    return cards(root).filter(c=>!c.classList.contains("group"));
  }
  function paint() {
    for (const root of [ui.tiles,ui.folderTiles]) {
      root.classList.toggle("organizing",root===scope);
      for (const c of sites(root)) {
        c.classList.toggle("picked",root===scope && selected.has(c.dataset.id));
        c.classList.toggle("cut-site",!!cut?.ids.includes(c.dataset.id));
      }
    }
    if (!scope) return;
    const visible=new Set(sites(scope).map(c=>c.dataset.id));
    for (const id of selected) if (!visible.has(id)) selected.delete(id);
    bar.firstChild.textContent=selected.size ? "Выбрано: "+selected.size : "Выбери сайты";
    for (const b of bar.querySelectorAll(".needs-sites")) b.disabled=!selected.size;
  }
  function stop() {
    selected.clear();
    scope=null;
    bar?.remove();
    paint();
  }
  function all() {
    for (const c of sites(scope)) selected.add(c.dataset.id);
    paint();
  }
  function start() {
    if (scope===grid()) return;
    stop();
    scope=grid();
    bar=element("div","selection-bar");
    bar.append(element("strong"),button("Все","button subtle",all),
      button("Создать папку","button subtle needs-sites",()=>transfer([...selected],newFolderValue)),
      button("Переместить…","button subtle needs-sites",e=>destinations(e.currentTarget,[...selected])),
      button("Удалить","button danger needs-sites",erase),
      button("×","button subtle",stop,"Завершить выбор"));
    owner().append(bar);
    paint();
  }
  async function erase() {
    const ids=new Set(selected);
    if (!ids.size) return;
    if (await update(next=>{
      next.tiles=next.tiles.filter(t=>!ids.has(t.id));
      next.order=next.order.filter(id=>!ids.has(id));
    },false,activeRevision)) {
      stop();
      notify("Удалено сайтов: "+ids.size,true);
    }
  }

  function blank(e) {
    return !e.target.closest(".tile,button,a,input,select,textarea,header,dialog,.selection-bar,.card-actions,.notice,.hero") &&
      !ui.folderDialog.open && !ui.query.value && !focusMode && storageReady;
  }
  function cellAt(e) {
    if (!layoutState || board.sort) return;
    const {pitch,side,limit}=layoutState;
    const rect=ui.tiles.getBoundingClientRect();
    const x=Math.floor((e.clientX-rect.left-(rect.width-limit*pitch)/2)/pitch);
    const y=Math.floor((e.clientY-rect.top+(pitch-side)/2)/pitch);
    if (x>=0 && x<limit && y>=0 && y<=board.order.length*4+32) return [x,y];
  }
  function background(e) {
    if (e.shiftKey || !blank(e)) return;
    e.preventDefault();
    const cell=cellAt(e);
    menu({left:e.clientX,bottom:e.clientY},[
      ["Добавить сайт",()=>editTile(null,"",cell)],
      ["Создать папку",()=>transfer([],newFolderValue,cell)],
      ["Вставить",async()=>{
        if (cut) return transfer(cut.ids,"",cell);
        try { await addLinks(await navigator.clipboard.readText(),cell); }
        catch { notify("Для вставки нажми ⌘V или Ctrl+V."); }
      }],
      ["Выделить все сайты",()=>{start();all();}],
      ["Список всех сайтов",()=>selectSites()],
      ["Упорядочить",()=>$("#reset-grid").click()],
      ["Сортировка",()=>openSort("")],
      ["Изменить фон",()=>{
        $("#settings-button").click();
        $('.settings-switch [data-page="look"]').click();
        $("#wall").focus();
      }]
    ]);
  }

  function marquee(e) {
    if (e.button!==0 || e.pointerType==="touch" || !(blank(e) || e.target===ui.folderTiles)) return;
    e.preventDefault();
    const base=e.shiftKey?[...selected]:[];
    const selecting=scope;
    const box=element("div","marquee");
    const controller=new AbortController();
    const opts={signal:controller.signal};
    const done=()=>{box.remove();controller.abort();};
    window.addEventListener("keydown",event=>{if(event.key==="Escape") done();},{...opts,capture:true});
    window.addEventListener("pointerup",up=>{
      if (up.pointerId!==e.pointerId) return;
      if (selecting && !box.isConnected && !e.shiftKey && up.target===e.target) stop();
      done();
    },opts);
    window.addEventListener("pointercancel",done,opts);
    window.addEventListener("blur",done,opts);
    window.addEventListener("pointermove",p=>{
      if (p.pointerId!==e.pointerId) return;
      const w=Math.abs(p.clientX-e.clientX),h=Math.abs(p.clientY-e.clientY);
      if (!box.isConnected && w+h<6) return;
      if (!box.isConnected) {start();owner().append(box);}
      const x=Math.min(p.clientX,e.clientX),y=Math.min(p.clientY,e.clientY);
      Object.assign(box.style,{left:x+"px",top:y+"px",width:w+"px",height:h+"px"});
      selected.clear();
      base.forEach(id=>selected.add(id));
      for (const card of sites(scope)) {
        const r=card.getBoundingClientRect();
        if (r.right>x && r.left<x+w && r.bottom>y && r.top<y+h) selected.add(card.dataset.id);
      }
      paint();
    },opts);
  }

  // Resolve only the layer that was active when the pointer went down.
  function outside(e) {
    const input=$(".inline-name");
    if (input) return input.contains(e.target) ? null : ()=>input.blur();
    if (!scope && !cut) return null;
    if (e.target.closest(".selection-bar,.tile[data-id],.notice")) return null;
    // Leave room for dragging a new selection, and for navigating with cut sites.
    if (scope && (blank(e) || e.target===ui.folderTiles)) return null;
    if (cut && (!blank(e) || ui.folderDialog.open)) return null;
    return ()=>{cut=null;stop();};
  }

  function init() {
    document.addEventListener("contextmenu",background);
    document.addEventListener("pointerdown",marquee);
    document.addEventListener("dblclick",e=>{
      if (blank(e)) editTile(null,"",cellAt(e));
    });
    document.addEventListener("click",e=>{
      const card=e.target.closest(".tile[data-id]");
      if (!card || card.parentElement!==grid() || e.target.closest("input,.edge,.edit")) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const id=card.dataset.id;
      if ((scope || e.shiftKey) && !card.classList.contains("group")) {
        e.preventDefault();
        e.stopImmediatePropagation();
        start();
        if (!selected.delete(id)) selected.add(id);
        paint();
      } else if (e.detail && e.target.closest(".site-caption,.group-label")) {
        e.preventDefault();
        e.stopImmediatePropagation();
        clearTimeout(labelTimer);
        if (e.detail===2) rename(id);
        else labelTimer=setTimeout(()=>{
          if (card.isConnected) card.querySelector(".group-label,a").click();
        },310);
      }
    },true);
    document.addEventListener("keydown",e=>{
      if (!writable(e) || e.isComposing) return;
      const id=e.target.closest(".tile[data-id]")?.dataset.id;
      if (scope && (e.ctrlKey||e.metaKey) && e.code==="KeyA") all();
      else if (e.key==="Escape" && (scope || cut)) {cut=null;stop();}
      else if (e.key==="Delete" && selected.size) erase();
      else if (e.key==="F2" && (id || selected.size===1)) rename(id || [...selected][0]);
      else return;
      e.preventDefault();
      e.stopImmediatePropagation();
    },true);
    document.addEventListener("cut",e=>{
      if (!writable(e) || !e.clipboardData) return;
      const id=e.target.closest(".tile[data-id]:not(.group)")?.dataset.id;
      const ids=selected.size?[...selected]:id?[id]:[];
      if (!ids.length) return;
      cut={ids,text:ids.map(key=>board.tiles.find(t=>t.id===key).url).join("\n")};
      e.preventDefault();
      e.clipboardData.setData("text/plain",cut.text);
      stop();
    });
    document.addEventListener("paste",e=>{
      if (!writable(e) || !e.clipboardData) return;
      const text=e.clipboardData.getData("text/plain").trim();
      e.preventDefault();
      if (cut && text===cut.text)
        return transfer(cut.ids,ui.folderDialog.open?openGroup:"");
      cut=null;
      paint();
      addLinks(text);
    });
    document.addEventListener("copy",()=>{cut=null;paint();});
    ui.folderDialog.addEventListener("close",stop);
    ui.query.addEventListener("input",stop);
    $("#folder-filter").addEventListener("input",stop);
  }

  function dragIds(id) {
    return selected.size>1 && selected.has(id) ? [...selected] : null;
  }
  return {init,outside,rename,options,destinations,start,stop,paint,pin,reveal,dragIds,transfer};
})();
