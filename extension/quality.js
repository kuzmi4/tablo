"use strict";

const nameOrder = new Intl.Collator("ru", { numeric:true, sensitivity:"base" });
const usageKey = id => "tablo.opens." + id;

function recordOpening(tile, event) {
  if (event.button > 1 || event.altKey || event.defaultPrevented) return;
  try {
    const key = usageKey(tile.id);
    localStorage.setItem(key, String((Number(localStorage.getItem(key)) || 0) + 1));
  } catch { return; }
  // Let the browser finish the native link activation before rebuilding cards.
  if (usesFrequency()) setTimeout(refreshFrequency, 100);
}

function usesFrequency() {
  return board.sort?.by === "usage" || board.groups.some(g => g.sort?.by === "usage");
}

function refreshFrequency() {
  if (storageReady && usesFrequency() && !drag && !ui.query.value && !document.hidden) render(false);
}

function sortedItems(items, rule, state) {
  if (!rule) return items;
  const counts = new Map();
  if (rule.by === "usage") {
    for (const tile of (items.some(row=>row.name) ? state.tiles : items)) {
      let count = 0;
      try { count = Number(localStorage.getItem(usageKey(tile.id))) || 0; } catch {}
      counts.set(tile.id, count);
      if (tile.group) counts.set(tile.group, (counts.get(tile.group) || 0) + count);
    }
  }
  return [...items].sort((a,b) => {
    if (rule.first && Boolean(a.name) !== Boolean(b.name)) return a.name ? -1 : 1;
    const names = nameOrder.compare(a.name || a.title, b.name || b.title);
    let value = names;
    if (rule.by === "usage") value = (counts.get(a.id) || 0) - (counts.get(b.id) || 0);
    if (rule.by === "date") {
      if (!a.added || !b.added) return Number(!!b.added) - Number(!!a.added);
      value = a.added - b.added;
    }
    return (rule.desc ? -value : value) || names;
  });
}

function boardOrder(state, rule = state.sort) {
  if (!rule) return state.order;
  const entries = new Map([...state.groups, ...state.tiles].map(item => [item.id,item]));
  return sortedItems(state.order.map(id => entries.get(id)),rule,state).map(item => item.id);
}

function applySorting(state, id, rule, automatic) {
  const scope = id ? state.groups.find(g => g.id === id) : state;
  if (!scope) return false;
  delete scope.sort;
  if (!rule) return;
  if (automatic) scope.sort = rule;
  else if (id) {
    const sorted = sortedItems(state.tiles.filter(t => t.group === id),rule,state);
    let i = 0;
    state.tiles = state.tiles.map(t => t.group === id ? sorted[i++] : t);
  } else {
    state.order = boardOrder(state,rule);
    state.positions = [];
    state.ordered = true;
  }
}

function openSort(id) {
  const current = (id ? board.groups.find(g => g.id === id) : board)?.sort;
  const dialog = createFolderDialog("sort-dialog", id ? "Сортировка в папке" : "Сортировка табло");
  const form = element("form");
  function field(text, control) {
    const label = element("label", "", text);
    label.append(control);
    form.append(label);
  }
  function check(text, value) {
    const label = element("label","check");
    const input = element("input");
    input.type = "checkbox";
    input.checked = value;
    label.append(input,text);
    form.append(label);
    return input;
  }
  const by = element("select");
  by.append(new Option("По алфавиту","name"),new Option("По частоте использования","usage"),new Option("По дате добавления","date"));
  by.value = current?.by || "name";
  field("Сортировать",by);
  const direction = element("select");
  field("Порядок",direction);
  const first = id ? null : check("Папки сверху",current?.first ?? true);
  const auto = check("Сортировать автоматически",!!current);
  const hint = element("p","feedback");
  const actions = element("div","dialog-actions");
  const apply = element("button","button primary");
  const save = async rule => {
    apply.disabled = true;
    if (await update(next => applySorting(next,id,rule,auto.checked))) {
      dialog.close();
      notify(rule ? "Сортировка применена." : "Ручной порядок восстановлен.",true);
    }
    apply.disabled = false;
  };
  if (current) actions.append(button("Вернуть ручной порядок","button subtle",()=>save(null)));
  actions.append(apply);
  form.append(hint,actions);
  const explain = () => {
    apply.textContent = auto.checked ? "Применить" : "Сортировать один раз";
    hint.textContent = (auto.checked ? "Ручной порядок сохранится. Для перестановки отключи автосортировку." :
      "Новый порядок станет ручным. Изменение можно отменить.") +
      (by.value === "usage" ? " Учитываются открытия из Табло на этом устройстве." :
       by.value === "date" ? " Сайты и папки без даты идут последними." : "");
  };
  by.onchange = () => {
    const titles = {name:["А → Я","Я → А"],usage:["Сначала редкие","Сначала частые"],date:["Сначала старые","Сначала новые"]};
    direction.replaceChildren(...titles[by.value].map((t,i)=>new Option(t,String(i))));
    direction.selectedIndex = Number(by.value !== "name");
    explain();
  };
  by.onchange();
  if (current) direction.selectedIndex = Number(current.desc);
  auto.onchange = explain;
  form.onsubmit = event => {
    event.preventDefault();
    save({by:by.value,desc:direction.selectedIndex === 1,first:first?.checked ?? false});
  };
  dialog.append(form);
  dialog.showModal();
}

function cardActions(node, item) {
  const group = !!item.name;
  const title = item.name || item.title;
  const trigger = button("⋯","edit",open,"Действия · " + title);
  trigger.setAttribute("aria-haspopup","menu");
  node.addEventListener("contextmenu", open);
  function open(event) {
    if (event.shiftKey || event.defaultPrevented || event.target.closest(".mini-grid a")) return;
    event.preventDefault();
    event.stopPropagation();
    const menu = element("div","card-actions");
    menu.popover = "manual";
    menu.setAttribute("role","menu");
    menu.setAttribute("aria-label",title);
    function action(icon, text, run, separate=false) {
      const row = button(text,"button subtle",()=>{
        const anchor=menu.getBoundingClientRect?.();
        menu.hidePopover();
        run(anchor);
      });
      const glyph = element("span");
      drawIcon(glyph,icon);
      row.prepend(glyph);
      if (icon === "trash") row.classList.add("danger");
      if (separate) row.classList.add("separated");
      row.setAttribute("role","menuitem");
      menu.append(row);
    }
    if (group) {
      action("open","Открыть папку",()=>showGroup(item.id));
      action("external","Открыть все…",anchor=>desktop.options(anchor,item,"open"));
      action("edit","Переименовать",()=>desktop.rename(item.id));
      action("adjust","Изменить цвет…",anchor=>desktop.options(anchor,item,"color"));
      action("plus","Добавить сайт",()=>editTile(null,item.id));
      action("sort","Сортировка",()=>openSort(item.id));
      action("adjust","Настроить папку",()=>editGroups(item.id));
      action("dissolve","Распустить папку",()=>removeFolder(item.id,false),true);
      action("trash","Удалить папку",()=>removeFolder(item.id,true));
    } else {
      action("external","Открыть в новой вкладке",()=>{
        window.open(item.url,"_blank","noopener");
        recordOpening(item,{button:0});
      });
      action("copy","Копировать адрес",async()=>{
        try { await navigator.clipboard.writeText(item.url); notify("Адрес скопирован."); }
        catch { notify("Не удалось скопировать адрес."); }
      });
      action("edit","Редактировать",()=>editTile(item));
      action("edit","Переименовать",()=>desktop.rename(item.id));
      if (!item.group) action("adjust","Размер…",anchor=>desktop.options(anchor,item,"size"));
      action("move","Переместить…",anchor=>desktop.destinations(anchor,[item.id]));
      action("trash","Удалить",async()=>{
        if (await update(next=>{
          const tile = next.tiles.find(t=>t.id===item.id);
          if (!tile || tileFields.some(key=>tile[key]!==item[key])) throw Error("Сайт уже изменён. Повтори действие.");
          next.tiles = next.tiles.filter(t=>t.id!==item.id);
          next.order = next.order.filter(id=>id!==item.id);
        })) notify("Сайт удалён.",true);
      },true);
    }
    (node.closest("dialog") || document.body).append(menu);
    menu.ontoggle = e=>{ if (e.newState==="closed") menu.remove(); };
    menu.onkeydown = e=>{
      if (!["ArrowDown","ArrowUp","Home","End"].includes(e.key)) return;
      e.preventDefault();
      const rows = [...menu.children];
      const index = rows.indexOf(document.activeElement);
      rows[e.key==="Home"?0:e.key==="End"?rows.length-1:(index+rows.length+(e.key==="ArrowUp"?-1:1))%rows.length].focus();
    };
    menu.showPopover();
    const rect = trigger.getBoundingClientRect();
    const pointer = event.type === "contextmenu" && event.clientX;
    menu.style.left = Math.max(6,Math.min(pointer?event.clientX:rect.left,innerWidth-menu.offsetWidth-6))+"px";
    menu.style.top = Math.max(6,Math.min(pointer?event.clientY:rect.bottom,innerHeight-menu.offsetHeight-6))+"px";
    menu.firstChild.focus({preventScroll:true});
  }
  return trigger;
}

function outsideAction(e) {
  const menu=$(":popover-open");
  if (menu) return menu.contains(e.target) ? null : ()=>{
    if (menu.matches(":popover-open")) menu.hidePopover();
  };
  const dialog=e.target.closest("dialog:modal");
  if (!dialog || dialog===ui.folderDialog) {
    const cancel=desktop.outside(e);
    if (cancel) return cancel;
  }
  if (dialog) {
    if (dialog!==e.target || containsPoint(dialog,e)) return null;
    return click=>{
      if (!dialog.open || click.target!==dialog || containsPoint(dialog,click)) return;
      if (dialog.requestClose) dialog.requestClose();
      else if (dialog.dispatchEvent(new Event("cancel",{cancelable:true}))) dialog.close();
    };
  }
  if (ui.query.value && !e.target.closest("a,button,input,select,.tile,#search-form,.notice")) {
    return ()=>{ui.query.value="";render(false);};
  }
  return null;
}

function initQuality() {
  const sort = button("","button subtle",()=>openSort(""),"Сортировка");
  sort.id = "sort-board";
  drawIcon(sort,"sort");
  $(".board-actions").prepend(sort);
  const inside = button("Сортировка","button subtle",()=>openSort(openGroup));
  inside.id = "sort-folder";
  $(".folder-actions").append(inside);
  // Capture before blur and native popover dismissal. Never pass the same
  // click on to the underlying link, button or parent dialog.
  // Older Chromium builds dismiss auto popovers before pointerdown reaches
  // the document. Own dismissal so the parent dialog never sees that click.
  document.addEventListener("keydown",e=>{
    if (e.key!=="Escape" || e.isComposing) return;
    const menu=$(".card-actions:popover-open");
    if (!menu) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    menu.hidePopover();
  },true);
  document.addEventListener("close",e=>{
    e.target.querySelector?.(".card-actions:popover-open")?.hidePopover();
  },true);
  let pending;
  document.addEventListener("pointerdown",e=>{
    if (e.button===2) {
      const menu=$(".card-actions:popover-open");
      if (menu && !menu.contains(e.target)) menu.hidePopover();
    }
    pending=e.button===0 && e.isPrimary ? outsideAction(e) : null;
    if (!pending) return;
    e.preventDefault();
    e.stopImmediatePropagation();
  },true);
  document.addEventListener("pointercancel",()=>{pending=null;},true);
  document.addEventListener("click",e=>{
    const cancel=pending;
    pending=null;
    if (!cancel || !e.detail) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    cancel(e);
  },true);
  window.addEventListener("storage",e=>{ if(e.key?.startsWith("tablo.opens.")) refreshFrequency(); });
  document.addEventListener("visibilitychange",refreshFrequency);
}
