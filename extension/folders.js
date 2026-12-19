"use strict";

function moveTile(next, tile, group, beforeId) {
  const tiles = next.tiles.filter(entry => entry.id !== tile.id);
  const order = next.order.filter(id => id !== tile.id);
  const list = group ? tiles : order;
  const index = group ? list.findIndex(entry => entry.id === beforeId) : list.indexOf(beforeId);
  const updated = { ...tile, group };
  if (group) {
    tiles.splice(index < 0 ? tiles.length : index, 0, updated);
  } else {
    tiles.push(updated);
    order.splice(index < 0 ? order.length : index, 0, tile.id);
  }
  next.tiles = tiles;
  next.order = order;
}

function showBoardGrid() {
  const grid = ui.tiles;
  const {pitch} = layoutState;
  const rows = Math.max(4, Math.ceil((innerHeight-grid.getBoundingClientRect().bottom)/pitch)+1);
  grid.style.setProperty("--extra", rows*pitch+"px");
  grid.classList.add("guides", "extra-row");
}

function positionLink(card, id, container, isFolder = false, source = "") {
  if (!source || container === ui.folderTiles) card.dataset.id = id;
  card.draggable = true;
  card.addEventListener("dragstart", event => {
    event.stopPropagation();
    drag = { ids:desktop.dragIds(id), id, container, isFolder, source, dx:0, dy:0 };
    event.dataTransfer.setData("text/plain", id);
    event.dataTransfer.effectAllowed = "move";
    card.classList.add("drag-source");
    if (drag.ids) card.dataset.dragCount=drag.ids.length;
    if (container === ui.tiles && layoutState) {
      const {pitch,side,placed}=layoutState;
      const slot=placed.get(id);
      if (slot) {
        const box=card.getBoundingClientRect();
        const grab=(offset,n)=>clampCell(Math.floor((offset+(pitch-side)/2)/pitch),0,n-1);
        drag.dx=grab(event.clientX-box.left,slot.w);
        drag.dy=grab(event.clientY-box.top,slot.h);
      }
      showBoardGrid();
    }
    if (container === ui.folderTiles) $("#folder-drop").hidden = false;
  });
  card.addEventListener("dragend", () => {
    if (drag?.spring) ui.folderDialog.close();
    endDrag();
  });
}

let springTimer;
function clearDropPreview() {
  clearTimeout(springTimer);
  if (!dropPreview) return;
  dropPreview.preview?.remove();
  dropPreview.swap?.remove();
  dropPreview.hint?.remove();
  for (const card of dropPreview.shifted || []) card.style.removeProperty("translate");
  dropPreview.marker?.classList.remove("drop-before", "drop-after", "drop-into", "drop-pair","preparing");
  dropPreview.neighbor?.classList.remove("shift-left", "shift-right");
  dropPreview = null;
}

function endDrag() {
  clearDropPreview();
  ui.folderDialog.classList.remove("drag-out");
  drag = null;
  ui.tiles.style.removeProperty("--extra");
  ui.tiles.classList.remove("guides","extra-row");
  ui.tiles.style.removeProperty("--drop-x");
  const source=$(".drag-source");
  if (source?.dataset) delete source.dataset.dragCount;
  source?.classList.remove("drag-source");
  $("#folder-drop").hidden = true;
  $("#folder-drop").classList.remove("drop-into");
}

function containsPoint(node, event) {
  const r = node.getBoundingClientRect();
  return event.clientX >= r.left && event.clientX < r.right &&
    event.clientY >= r.top && event.clientY < r.bottom;
}

function insertionTarget(grid, event) {
  // A folder owns its entire surface, including its child shortcuts.
  if (grid === ui.tiles && !drag.isFolder) {
    const marker = drag.fromDialog
      ? [...grid.querySelectorAll(".tile.group[data-id]")].find(node => containsPoint(node,event))
      : event.target.closest(".tile.group[data-id]");
    if (marker && marker.parentElement === grid) {
      grid.style.removeProperty("--drop-x");
      if (marker.dataset.id === drag.source) return null;
      return { marker, side: "into", folder: marker.dataset.id };
    }
  }
  if (grid===ui.tiles && layoutState && (drag.source || drag.isFolder || drag.ids || !event.shiftKey)) {
    const {placed,pitch,limit:columns,side,items}=layoutState;
    const rect=grid.getBoundingClientRect();
    const start=(grid.clientWidth-columns*pitch+pitch-side)/2;
    const slot=drag.source ? {w:1,h:1} : placed.get(drag.id);
    if (!slot) return null;
    const x=clampCell(Math.floor((event.clientX-rect.left-start+(pitch-side)/2)/pitch)-drag.dx,0,columns-slot.w);
    const y=clampCell(Math.floor((event.clientY-rect.top+(pitch-side)/2)/pitch)-drag.dy,0,items.length*4+32);
    // Give the gap and the inner edges of adjacent sites a separate drop target.
    if (!drag.isFolder && !drag.source && !drag.ids && slot.w===1 && slot.h===1) {
      const px=event.clientX-rect.left-start;
      const right=Math.round((px+(pitch-side)/2)/pitch);
      const line=right*pitch-(pitch-side)/2;
      const dy=event.clientY-rect.top-y*pitch;
      if (dy>=0 && dy<side && Math.abs(px-line)<=(pitch-side)/2+side*.18) {
        const siteAt=column=>items.find(item=>{
          const p=placed.get(item.id);
          return item.count==null && p.w===1 && p.h===1 && p.x===column && p.y===y;
        });
        const a=siteAt(right-1), b=siteAt(right);
        if (a && b && a.id!==drag.id && b.id!==drag.id) {
          grid.style.setProperty("--drop-x",start+line-1.5+"px");
          grid.style.setProperty("--drop-y",y*pitch+"px");
          grid.style.setProperty("--drop-w","3px");
          grid.style.setProperty("--drop-h",side+"px");
          return {insertBefore:b.id};
        }
      }
    }
    grid.style.setProperty("--drop-x",start+x*pitch+"px");
    grid.style.setProperty("--drop-y",y*pitch+"px");
    grid.style.setProperty("--drop-w",(slot.w-1)*pitch+side+"px");
    grid.style.setProperty("--drop-h",(slot.h-1)*pitch+side+"px");
    const cell = [drag.id,x,y];
    if (!drag.isFolder && !drag.source && !drag.ids && slot.w===1 && slot.h===1) {
      const marker = event.target.closest(".tile[data-id]");
      const id = marker?.dataset.id;
      const pos = placed.get(id);
      const localX = event.clientX-rect.left-start-x*pitch;
      const localY = event.clientY-rect.top-y*pitch;
      if (id && id !== drag.id && marker.parentElement === grid && !marker.classList.contains("group") &&
          pos?.w===1 && pos.h===1 && pos.x === x && pos.y === y && localX > side*.18 && localX < side*.82 && localY >= 0 && localY < side) {
        return {cell, marker, side:"hold", candidate:id};
      }
    }
    return {cell};
  }
  grid.style.removeProperty("--drop-x");
  const cards = [...grid.querySelectorAll(".tile[data-id]")].filter(card => card.dataset.id !== drag.id && !drag.ids?.includes(card.dataset.id));
  if (!cards.length) return null;
  // Measure the grid slots without their temporary horizontal translations.
  const gridBox = grid.getBoundingClientRect();
  const slots = cards.map(card => ({
    card, left: gridBox.left + card.offsetLeft, width: card.offsetWidth,
    top: gridBox.top + card.offsetTop, height: card.offsetHeight,
  }));
  function distance(slot) {
    return Math.max(slot.top - event.clientY, event.clientY - slot.top - slot.height, 0);
  }
  const metric = slot => distance(slot)**2 + Math.max(slot.left-event.clientX,event.clientX-slot.left-slot.width,0)**2;
  const nearest = slots.reduce((best,slot)=>metric(slot)<metric(best)?slot:best);
  const row = slots.filter(slot => slot.top <= nearest.top && slot.top+slot.height > nearest.top).sort((a,b)=>a.left-b.left);
  const x = event.clientX;
  if (grid === ui.tiles && !drag.isFolder && !event.target.closest(".add-card")) {
    const middle = row.find(slot => distance(slot) === 0 &&
      x > slot.left + slot.width * 0.26 && x < slot.left + slot.width * 0.74);
    if (middle) {
      const marker = middle.card;
      return marker.classList.contains("group")
        ? { marker, side: "into", folder: marker.dataset.id }
        : { marker, side: "pair", other: marker.dataset.id };
    }
  }
  if(grid===ui.tiles && layoutState) return null;
  const after = row.findIndex(slot => x < slot.left + slot.width / 2);
  if (after >= 0) {
    return { marker: row[after].card, neighbor: row[after - 1]?.card, side: "before", beforeId: row[after].card.dataset.id };
  }
  const last = row[row.length - 1].card;
  return { marker: last, side: "after", beforeId: cards[cards.indexOf(last) + 1]?.dataset.id };
}

function pairBounds(state, id, compact) {
  const {x,y} = state.placed.get(id);
  const w = compact ? 1 : Math.min(2,state.limit);
  return {x:Math.min(x,state.limit-w), y, w, h:compact ? 1 : 2};
}

function previewPair(target) {
  const tiles = [target.candidate,drag.id].map(id => board.tiles.find(tile => tile.id === id));
  if (tiles.some(tile => !tile)) return;
  const group = {id:crypto.randomUUID(), name:"Новая папка", size:"2x2", showName:true, color:colors[0]};
  const {side,pitch,limit} = layoutState;
  const bounds = pairBounds(layoutState,target.candidate,board.prefs.layout==="compact");
  const card = element("article","tile group pair-preview");
  card.inert = true;
  card.dataset.color = folderColor(group);
  const grid = element("div","mini-grid");
  card.append(element("span","group-label",group.name),grid);
  fillFolder(card,{grid,tiles,group},bounds,side,pitch);
  grid.lastElementChild.classList.add("incoming");
  const start = (ui.tiles.clientWidth-limit*pitch+pitch-side)/2;
  Object.assign(card.style,{
    left:start+bounds.x*pitch+"px", top:bounds.y*pitch+"px",
    width:side+(bounds.w-1)*pitch+"px", height:side+(bounds.h-1)*pitch+"px"
  });
  const hint = element("p","notice pair-hint","Отпусти, чтобы создать папку");
  hint.setAttribute("role","status");
  ui.tiles.append(card);
  document.body.append(hint);
  Object.assign(target,{preview:card,hint,group,bounds});
}

function showDropPreview(target) {
  if (dropPreview && dropPreview.marker === target?.marker && dropPreview.side === target?.side &&
      dropPreview.insertBefore === target?.insertBefore) return;
  clearDropPreview();
  if (target?.candidate) {
    dropPreview = target;
    target.marker.classList.add("preparing");
    const icon=target.marker.querySelector?.(".tile-icon");
    if (icon && !board.sort) {
      const source=layoutState.placed.get(drag.id);
      const dest=layoutState.placed.get(target.candidate);
      const ghost=icon.cloneNode(true);
      ghost.classList.add("swap-ghost");
      ghost.setAttribute("aria-hidden","true");
      ghost.style.translate=(source.x-dest.x)*layoutState.pitch+"px "+(source.y-dest.y)*layoutState.pitch+"px";
      icon.parentElement.append(ghost);
      target.swap=ghost;
    }
    springTimer = setTimeout(() => {
      if (!drag || dropPreview !== target) return;
      target.swap?.remove();
      previewPair(target);
    }, 500);
    return;
  }
  if (!target || target.cell) return;
  dropPreview = target;
  if (target.insertBefore) {
    const {placed,pitch} = layoutState;
    const cards = new Map([...ui.tiles.children].map(card=>[card.dataset.id,card]));
    target.shifted = [];
    for (const [id,x,y] of insertOnGrid(layoutState,drag.id,target.insertBefore)) {
      const old = placed.get(id);
      if (id===drag.id || (x===old.x && y===old.y)) continue;
      const card = cards.get(id);
      card.style.translate = (x-old.x)*pitch+"px "+(y-old.y)*pitch+"px";
      target.shifted.push(card);
    }
    return;
  }
  if (target.folder && !drag.fromDialog && !ui.folderDialog.open) {
    springTimer = setTimeout(()=>{
      if (!drag || dropPreview!==target) return;
      clearDropPreview();
      ui.tiles.style.removeProperty("--drop-x");
      drag.container = ui.folderTiles;
      drag.spring = true;
      showGroup(target.folder);
    },600);
  }
  target.marker.classList.add("drop-" + target.side);
  if (target.neighbor) target.neighbor.classList.add(target.side === "before" ? "shift-left" : "shift-right");
}

function groupPair(next, pair, settings, bounds) {
  const tiles = pair.map(key => next.tiles.find(tile => tile.id === key && !tile.group));
  if (tiles.some(tile => !tile)) throw new Error("Плитки уже перемещены. Повтори действие.");
  const id = settings.id ?? crypto.randomUUID();
  next.groups.push({ id, ...settings, sample: false });
  next.order.splice(next.order.indexOf(pair[0]), 0, id);
  for (const tile of tiles) moveTile(next, tile, id);
  if (!next.sort && bounds) {
    // Reserve the new folder before neighboring pins can occupy its cells.
    next.positions = [[id,bounds.x,bounds.y], ...positionsOf(layoutState).filter(([key]) => !pair.includes(key))];
  } else if (!next.sort && layoutState && settings.size === "1x1") {
    next.positions = positionsOf(layoutState).filter(([key]) => key !== pair[1])
      .map(([key,x,y]) => [key === pair[0] ? id : key,x,y]);
  }
}

async function finishDrop(grid, event, target) {
  if (!target) return;
  event.preventDefault();
  const moved = drag;
  if (target.candidate && dropPreview?.group && target.marker === dropPreview.marker) {
    const {group,bounds} = dropPreview;
    endDrag();
    if (await update(next => groupPair(next, [target.candidate, moved.id], group, bounds))) {
      notify("Папка создана.", true);
      desktop.rename(group.id);
    }
    return;
  }
  const sorted = grid===ui.tiles ? board.sort : board.groups.find(g=>g.id===openGroup)?.sort;
  if (sorted && !target.folder && !target.other && (grid===ui.tiles ? !moved.source : moved.source===openGroup)) {
    endDrag();
    notify("Для перестановки верни ручной порядок в меню сортировки.");
    return;
  }
  const folder = grid === ui.folderTiles ? openGroup : target.folder;
  endDrag();
  if (moved.fromDialog) ui.folderDialog.close();
  if (moved.ids) {
    return desktop.transfer([moved.id,...moved.ids.filter(id=>id!==moved.id)],folder||"",target.cell?.slice(1),target.beforeId);
  }
  if (target.insertBefore) {
    const pins=insertOnGrid(layoutState,moved.id,target.insertBefore);
    await update(next=>{
      if (!next.order.includes(moved.id) || !next.order.includes(target.insertBefore)) return false;
      next.positions=pins;
      next.order=next.order.filter(id=>id!==moved.id);
      next.order.splice(next.order.indexOf(target.insertBefore),0,moved.id);
    });
    return;
  }
  if (target.cell) {
    const [id,x,y]=target.cell;
    if (moved.source) {
      const pins = [[id,x,y], ...positionsOf(layoutState)];
      if (await update(next => {
        const tile = next.tiles.find(entry => entry.id === id);
        if (!tile || tile.group !== moved.source) return false;
        if (next.tiles.some(other => !other.group && siteUrl(other.url) === siteUrl(tile.url))) {
          throw new Error("Сайт уже есть на табло.");
        }
        moveTile(next, tile, "");
        if (!next.sort) next.positions = pins;
      })) notify("Сайт вынесен на табло.", true);
      return;
    }
    const old=layoutState.placed.get(id);
    if (old.x===x && old.y===y) return;
    const pins=moveOnGrid(layoutState,id,x,y);
    await update(next=>{
      if (!next.order.includes(id)) return false;
      next.positions=pins;
    });
    return;
  }
  if (target.other) {
    editGroups("", [target.other, moved.id]);
    return;
  }
  if (await update(next => {
    const tile = next.tiles.find(entry => entry.id === moved.id);
    if (moved.source && tile?.group !== moved.source) return false;
    if (tile) {
      if (folder && !next.groups.some(group => group.id === folder)) return false;
      if (tile.group !== folder && next.tiles.some(other => other.group === folder && siteUrl(other.url) === siteUrl(tile.url))) {
        throw new Error("Сайт уже есть в папке.");
      }
      moveTile(next, tile, folder || "", target.beforeId);
    } else {
      if (!next.order.includes(moved.id)) return false;
      const order = next.order.filter(id => id !== moved.id);
      const index = order.indexOf(target.beforeId);
      order.splice(index < 0 ? order.length : index, 0, moved.id);
      next.order = order;
    }
  }) && target.folder) {
    notify("Сайт перемещён в папку.", true);
  }
}

function bindFolderDrags() {
  for (const grid of [ui.tiles, ui.folderTiles]) {
    const preview = event => {
      if (drag?.container !== grid) return;
      const target = grid===ui.folderTiles && drag.spring && !grid.querySelector(".tile[data-id]")
        ? {marker:grid.querySelector(".add-card"),side:"before"} : insertionTarget(grid, event);
      const sorted = grid===ui.tiles ? board.sort : board.groups.find(g=>g.id===openGroup)?.sort;
      if (sorted && target && !target.folder && !target.other &&
          (grid===ui.tiles ? !drag.source : drag.source===openGroup)) {
        grid.style.removeProperty("--drop-x");
        if (!drag.warned) {
          notify("Включена автосортировка. Для перестановки выбери ручной порядок.");
          drag.warned=true;
        }
        showDropPreview(target.candidate ? target : null);
      } else showDropPreview(target);
      if (target) {
        event.preventDefault();
        event.dataTransfer.dropEffect = "move";
      }
    };
    grid.addEventListener("dragenter",preview);
    grid.addEventListener("dragover",preview);
    grid.addEventListener("dragleave", event => {
      if (!grid.contains(event.relatedTarget)) { clearDropPreview(); grid.style.removeProperty("--drop-x"); }
    });
    grid.addEventListener("drop", event => {
      if (drag?.container === grid) {
        const target = insertionTarget(grid,event) || (drag.spring ? {beforeId:undefined} : null);
        return finishDrop(grid,event,target);
      }
    });
  }

  // Keep the modal drag source mounted until dragend. Its backdrop receives
  // events even over the inert board, so hit-test the visible grid by position.
  function routeOutside(event) {
    if (drag?.container !== ui.folderTiles || drag.spring || !layoutState) return;
    if (!drag.fromDialog) {
      if (containsPoint(ui.folderDialog,event)) return;
      drag.fromDialog = true;
      ui.folderDialog.classList.add("drag-out");
      $("#folder-drop").classList.remove("drop-into");
      showBoardGrid();
    }
    event.stopPropagation();
    event.preventDefault();
    const grid = ui.tiles;
    const target = containsPoint(grid,event) ? insertionTarget(grid,event) : null;
    if (!target) grid.style.removeProperty("--drop-x");
    showDropPreview(target);
    if (event.type === "drop") return finishDrop(grid,event,target);
    event.dataTransfer.dropEffect = target ? "move" : "none";
  }
  document.addEventListener("dragover", routeOutside, true);
  document.addEventListener("drop", routeOutside, true);

  const folderDrop = $("#folder-drop");
  folderDrop.addEventListener("dragover", event => {
    if (drag?.container !== ui.folderTiles) return;
    event.preventDefault();
    folderDrop.classList.add("drop-into");
  });
  folderDrop.addEventListener("dragleave", () => folderDrop.classList.remove("drop-into"));
  folderDrop.addEventListener("drop", async event => {
    if (drag?.container !== ui.folderTiles) return;
    event.preventDefault();
    if (drag.ids) { const ids=drag.ids; endDrag(); return desktop.transfer(ids,""); }
    const id = drag.id;
    const folderId = openGroup;
    endDrag();
    if (await update(next => {
      const tile = next.tiles.find(entry => entry.id === id);
      if (!tile || tile.group !== folderId) return false;
      if (next.tiles.some(other => !other.group && siteUrl(other.url) === siteUrl(tile.url))) {
        throw new Error("Сайт уже есть на табло.");
      }
      moveTile(next, tile, "", next.order[next.order.indexOf(folderId) + 1]);
    })) notify("Сайт вынесен на табло.", true);
  });
}

function tileCard(tile, grid) {
  const node = element("article", "tile");
  node.dataset.id=tile.id;
  node.dataset.size=tile.size || "1x1";
  const link=linkFor(tile);
  link.append(element("span","site-caption",tile.title));
  node.append(link,cardActions(node,tile));
  if (grid===ui.tiles) installSiteResize(node,tile.id);
  if (grid) positionLink(node, tile.id, grid, false, tile.group);
  return node;
}

function groupCard(group, tiles) {
  const node = element("article", "tile group");
  node.dataset.color = folderColor(group);
  const opener = button(group.name, "group-label", () => showGroup(group.id), "Открыть папку " + group.name);
  opener.append(element("span", "count", String(tiles.length)));
  opener.setAttribute("aria-haspopup", "dialog");
  node.append(opener, cardActions(node,group));
  const grid = element("div", "mini-grid");
  node.append(grid);
  installOrganizer(node, group, tiles, grid);
  positionLink(node, group.id, ui.tiles, true);
  return node;
}

function addCard(group = "") {
  const label = group ? "Добавить сайт в папку" : "Добавить сайт";
  const card = button(label, "tile add-card", () => editTile(null, group));
  const title = element("span", "add-card-label", label);
  const plus = element("span", "add-symbol", "+");
  drawIcon(plus, "plus");
  plus.setAttribute("aria-hidden", "true");
  card.replaceChildren(plus, title);
  return card;
}

function showGroup(id) {
  desktop.stop();
  openGroup = id;
  $("#folder-filter").value = "";
  renderFolder();
  ui.folderDialog.showModal();
  syncFolderTools();
}

function renderFolder() {
  const group = board.groups.find(item => item.id === openGroup);
  if (!group) {
    if (ui.folderDialog.open) ui.folderDialog.close();
    return;
  }
  $("#sort-folder").classList.toggle("active",!!group.sort);
  const links = sortedItems(board.tiles.filter(tile => tile.group === group.id),group.sort,board);
  const filter = $("#folder-filter");
  filter.hidden = links.length < 7 && !filter.value;
  const term = filter.value.trim().toLowerCase();
  const shown = term ? matches(term).filter(tile => tile.group === group.id) : links;
  ui.folderDialog.dataset.color = folderColor(group);
  $("#folder-title").textContent = group.name;
  const count = links.length;
  const nouns = { one: "сайт", few: "сайта", many: "сайтов" };
  $("#folder-count").textContent = count + " " + (nouns[new Intl.PluralRules("ru").select(count)] ?? "сайтов");
  ui.folderTiles.replaceChildren(...shown.map(tile => tileCard(tile, term ? null : ui.folderTiles)), addCard(group.id));
  $("#folder-empty").hidden = !term || shown.length > 0;
  desktop.paint();
}

function createFolderDialog(id, title) {
  const dialog = element("dialog");
  dialog.id = id;
  const heading = element("div", "dialog-heading");
  const caption = element("h2", "", title);
  caption.id = id + "-title";
  dialog.setAttribute("aria-labelledby", caption.id);
  heading.append(caption, button("×", "button icon-button", () => dialog.close(), "Закрыть"));
  dialog.append(heading);
  document.body.append(dialog);
  dialog.addEventListener("close", () => dialog.remove(), { once: true });
  return dialog;
}

function dissolveFolders(next, ids) {
  const members = new Map(next.groups.filter(group => ids.has(group.id)).map(group => [group.id, []]));
  if (!ids.size || members.size !== ids.size) throw new Error("Список папок изменился. Проверь выбор.");
  const urls = new Set(next.tiles.filter(tile => !tile.group).map(tile => siteUrl(tile.url)));
  for (const tile of next.tiles) {
    if (!members.has(tile.group)) continue;
    const url = siteUrl(tile.url);
    if (urls.has(url)) {
      const group = next.groups.find(g => g.id === tile.group);
      throw new Error("В папке «" + group.name + "» повторяется адрес " + url + ". Папки не изменены.");
    }
    urls.add(url);
    members.get(tile.group).push(tile.id);
  }
  for (const tile of next.tiles) if (ids.has(tile.group)) tile.group = "";
  next.groups = next.groups.filter(group => !ids.has(group.id));
  next.order = next.order.flatMap(key => members.get(key) ?? [key]);
  next.positions = next.positions.filter(([id]) => !ids.has(id));
}

async function dissolveSelection(ids, editor) {
  const count = board.tiles.filter(tile => ids.has(tile.group)).length;
  if (await update(next => {
    if (!count && next.tiles.some(tile => ids.has(tile.group))) {
      throw new Error("В папке появились сайты. Проверь выбор.");
    }
    dissolveFolders(next, ids);
  })) {
    editor?.close();
    notify(ids.size === 1 ? "Папка распущена." : "Распущено папок: " + ids.size, true);
  }
}

async function removeFolder(id, erase, editor) {
  if (!erase) return dissolveSelection(new Set([id]), editor);
  const children = board.tiles.filter(tile => tile.group === id);
  if (children.length && !confirm("Удалить папку вместе со всеми сайтами (" + children.length + ")?")) return;
  if (await update(next => {
    if (!next.groups.some(group => group.id === id)) throw new Error("Папка уже удалена.");
    const current = next.tiles.filter(tile => tile.group === id);
    if (current.some(tile => !children.some(old => old.id === tile.id))) {
      throw new Error("Состав папки изменился. Проверь его перед удалением.");
    }
    next.groups = next.groups.filter(item => item.id !== id);
    next.tiles = next.tiles.filter(tile => tile.group !== id);
    next.order = next.order.filter(key => key !== id);
  })) {
    editor?.close();
    notify("Папка удалена.", true);
  }
}

function editGroups(id = "", pair = null) {
  if (!id && !pair) {
    ui.groupForm.reset();
    renderGroupList(new Set());
    ui.groupDialog.showModal();
    ui.groupForm.elements.name.focus();
    return;
  }
  const group = board.groups.find(item => item.id === id);
  if (!group && !pair) return;
  const editor = createFolderDialog("folder-editor", group ? "Настроить папку" : "Создать папку");
  const form = element("form");
  const label = element("label", "", "Название папки");
  const name = element("input");
  name.maxLength = 512;
  name.required = true;
  name.value = group?.name ?? "Новая папка";
  label.append(name);
  const palette = element("fieldset", "folder-palette");
  palette.append(element("legend", "", "Фон папки"));
  for (const [index, color] of colors.entries()) {
    const swatch = element("label");
    swatch.title = color;
    swatch.dataset.color = index;
    const radio = element("input");
    radio.type = "radio";
    radio.name = "color";
    radio.value = color;
    radio.checked = (group?.color ?? colors[0]) === color;
    radio.setAttribute("aria-label", color);
    swatch.append(radio);
    palette.append(swatch);
  }
  const actions = element("div", "dialog-actions");
  if (group) {
    actions.append(
      button("Распустить", "button", () => removeFolder(id, false, editor)),
      button("Удалить", "button danger", () => removeFolder(id, true, editor))
    );
  }
  const saveButton = element("button", "button primary", group ? "Сохранить" : "Создать");
  actions.append(saveButton);
  const sizing = element("label", "", "Размер на табло");
  const size = element("select");
  size.append(new Option("Авто · по числу сайтов и свободному месту", "auto"));
  for (let x=1; x<=4; x++) {
    for (let y=1; y<=4; y++) {
      const suffix = x===y ? [""," · компактная"," · средняя"," · большая"," · максимальная"][x] : "";
      size.append(new Option(x+" × "+y+suffix,x+"x"+y));
    }
  }
  size.value = folderSize(group?.size);
  if (board.prefs.layout==="compact") size.disabled=true;
  sizing.append(size,element("small","size-tip",size.disabled?"В компактной сетке все папки занимают одну ячейку.":"Ширина × высота. Потяни за край или угол папки. Двойной щелчок по краю вернёт авторазмер."));
  const caption = element("label","check","Показывать название");
  const showName=element("input");
  showName.type="checkbox";
  showName.checked=group?.showName!==false;
  caption.prepend(showName);
  if (!board.prefs.folderNames) { caption.hidden=true; }
  form.append(label, sizing, caption, palette, actions);
  editor.append(form);
  editor.showModal();
  name.focus();
  name.select();

  form.onsubmit = async event => {
    event.preventDefault();
    const title = name.value.trim();
    if (!title) return name.focus();
    const color = form.elements.color.value;
    saveButton.disabled = true;
    const saved = await update(next => {
      if (pair) {
        groupPair(next, pair, {name:title, color, size:size.value, showName:showName.checked});
      } else {
        const entry = next.groups.find(item => item.id === id);
        if (!entry) throw new Error("Папка уже удалена.");
        Object.assign(entry, { name: title, color, size: size.value, showName: showName.checked, sample: false });
      }
    });
    saveButton.disabled = false;
    if (saved) {
      editor.close();
      notify(pair ? "Папка создана." : "Папка сохранена.", true);
    }
  };
}

function selectedFolders() {
  return new Set([...ui.groupList.querySelectorAll("input:checked")].map(input => input.value));
}

function syncGroupSelection() {
  const count = selectedFolders().size;
  const all = $("#all-groups");
  all.checked = count > 0 && count === board.groups.length;
  all.indeterminate = count > 0 && !all.checked;
  const action = $("#dissolve-groups");
  action.disabled = !count;
  action.textContent = count ? "Распустить (" + count + ")" : "Распустить";
}

function renderGroupList(selected = selectedFolders()) {
  $("#group-tools").hidden = !board.groups.length;
  ui.groupList.replaceChildren();
  for (const group of board.groups) {
    const row = button("", "button folder-list-item", () => editGroups(group.id), "Настроить папку " + group.name);
    const symbol = element("span", "folder-symbol");
    drawIcon(symbol, "folders");
    symbol.dataset.color = folderColor(group);
    row.append(symbol, element("span", "folder-list-name", group.name), element("span", "", "›"));
    const wrapper = element("div", "folder-choice");
    const check = element("input");
    check.type = "checkbox";
    check.value = group.id;
    check.checked = selected.has(group.id);
    check.setAttribute("aria-label", "Выбрать папку " + group.name);
    wrapper.append(check, row);
    ui.groupList.append(wrapper);
  }
  syncGroupSelection();
}

function syncFolderTools() {
  $("#select-sites").hidden = !board.tiles.length || Boolean(ui.query.value.trim());
  $("#select-folder-sites").hidden = !board.tiles.some(tile => tile.group === openGroup);
  if (ui.groupDialog.open) renderGroupList();
}

function selectSites(groupId = "") {
  const dialog = createFolderDialog("bulk-sites", "Выбрать сайты");
  const filter = element("input");
  filter.type = "search";
  filter.placeholder = "Название, папка или адрес";
  filter.setAttribute("aria-label", "Поиск по списку сайтов");
  const list = element("div", "bulk-list");
  const folders = new Map(board.groups.map(group => [group.id, group.name]));
  const sites = board.tiles.filter(tile => !groupId || tile.group === groupId);
  const order = new Map(board.order.map((id, index) => [id, index]));
  const position = tile => order.get(tile.group || tile.id);
  sites.sort((a, b) => position(a) - position(b));
  const selected = new Set();
  const bar = element("div", "bulk-header");
  const count = element("span");
  count.setAttribute("role", "status");
  const toggle = button("Выбрать все", "button subtle", () => {
    const all = shown.every(tile => selected.has(tile.id));
    for (const tile of shown) {
      if (all) selected.delete(tile.id);
      else selected.add(tile.id);
    }
    for (const input of list.querySelectorAll("input")) input.checked = selected.has(input.value);
    refresh();
  });
  bar.append(count, toggle);
  const destination = element("select");
  destination.setAttribute("aria-label", "Куда переместить");
  destination.append(new Option("На табло", ""));
  for (const [id, name] of folders) {
    if (id !== groupId) destination.append(new Option(name, id));
  }
  destination.append(new Option("+ Новая папка", newFolderValue));
  const name = element("input");
  name.hidden = true;
  name.maxLength = 512;
  name.placeholder = "Название новой папки";
  name.setAttribute("aria-label", name.placeholder);
  destination.onchange = () => {
    name.hidden = destination.value !== newFolderValue;
    if (!name.hidden) name.focus();
    refresh();
  };
  name.oninput = refresh;
  const actions = element("div", "dialog-actions");
  const remove = button("Удалить", "button danger", () => apply(true));
  const move = button("Переместить", "button primary", () => apply(false));
  const status = element("p", "error");
  status.setAttribute("role", "alert");
  actions.append(remove, move);
  dialog.append(filter, bar, list, destination, name, status, actions);
  let shown;
  function refresh() {
    count.textContent = "Выбрано " + selected.size + " из " + sites.length;
    toggle.disabled = !shown.length;
    toggle.textContent = shown.length && shown.every(tile => selected.has(tile.id)) ? "Снять выбор" : "Выбрать все";
    remove.disabled = !selected.size;
    move.disabled = !selected.size || (!name.hidden && !name.value.trim()) ||
      !sites.some(tile => selected.has(tile.id) && tile.group !== destination.value);
    status.textContent = "";
  }
  function showList() {
    const term = filter.value.trim().toLowerCase();
    shown = sites.filter(tile => [tile.title, tile.url, folders.get(tile.group) ?? ""].some(value => value.toLowerCase().includes(term)));
    const fragment = document.createDocumentFragment();
    for (const tile of shown) {
      const row = element("label", "bulk-item");
      const check = element("input");
      check.type = "checkbox";
      check.value = tile.id;
      check.checked = selected.has(tile.id);
      check.onchange = () => {
        if (check.checked) selected.add(tile.id);
        else selected.delete(tile.id);
        refresh();
      };
      const caption = element("span");
      caption.append(element("span", "", tile.title), element("small", "", (folders.get(tile.group) ?? "Табло") + " · " + tile.url));
      row.append(check, caption);
      row.title = tile.url;
      fragment.append(row);
    }
    if (!shown.length) fragment.append(element("p", "feedback", "Совпадений нет"));
    list.replaceChildren(fragment);
    refresh();
  }
  filter.oninput = showList;
  showList();
  dialog.showModal();
  filter.focus();

  async function apply(erase) {
    if (erase && !confirm("Удалить выбранные сайты (" + selected.size + ")?")) return;
    const chosen = sites.filter(tile => selected.has(tile.id));
    const create = destination.value === newFolderValue;
    const to = create ? crypto.randomUUID() : destination.value;
    const folderName = name.value.trim();
    move.disabled = remove.disabled = true;
    const saved = await update(next => {
      const current = new Map(next.tiles.map(tile => [tile.id, tile]));
      if (chosen.some(tile => current.get(tile.id)?.group !== tile.group || current.get(tile.id)?.url !== tile.url)) {
        throw new Error("Список сайтов изменился. Открой выбор заново.");
      }
      const moved = chosen.filter(tile => erase || tile.group !== to).map(tile => current.get(tile.id));
      const ids = new Set(moved.map(tile => tile.id));
      next.order = next.order.filter(id => !ids.has(id));
      next.tiles = next.tiles.filter(tile => !ids.has(tile.id));
      if (erase) return;
      if (create) {
        next.groups.push({ id: to, name: folderName, sample: false });
        next.order.push(to);
      } else if (to && !next.groups.some(group => group.id === to)) {
        throw new Error("Папка уже удалена.");
      }
      const urls = new Set(next.tiles.filter(tile => tile.group === to).map(tile => siteUrl(tile.url)));
      for (const tile of moved) {
        const url = siteUrl(tile.url);
        if (urls.has(url)) {
          status.textContent = "Адрес повторяется в месте назначения: " + tile.title;
          return false;
        }
        urls.add(url);
        next.tiles.push({ ...tile, group: to });
        if (!to) next.order.push(tile.id);
      }
    });
    if (saved) {
      dialog.close();
      notify(erase ? "Выбранные сайты удалены." : "Сайты перемещены.", true);
    } else {
      const message = status.textContent;
      refresh();
      status.textContent = message || "Не удалось применить изменения. Проверь список заново.";
    }
  }
}

function initFolders() {
  const select = button("Выбрать", "button subtle", () => desktop.start(), "Выбрать сайты");
  select.id = "select-sites";
  select.title = "Выбрать сайты";
  drawIcon(select, "select");
  $(".board-actions").prepend(select);
  const selectFolder = button("Выбрать", "button subtle", () => desktop.start(), "Выбрать сайты в папке");
  selectFolder.id = "select-folder-sites";
  $(".folder-actions").append(selectFolder);
  ui.groupList.addEventListener("change", syncGroupSelection);
  $("#all-groups").onchange = event => {
    for (const input of ui.groupList.querySelectorAll("input")) input.checked = event.target.checked;
    syncGroupSelection();
  };
  $("#dissolve-groups").onclick = async event => {
    const action = event.currentTarget;
    action.disabled = true;
    try { await dissolveSelection(selectedFolders()); }
    finally { syncGroupSelection(); }
  };
  ui.groupForm.onsubmit = async event => {
    event.preventDefault();
    const name = ui.groupForm.elements.name.value.trim();
    if (!name) return;
    if (await update(next => {
      const id = crypto.randomUUID();
      next.groups.push({ id, name, sample: false });
      next.order.push(id);
    })) {
      ui.groupForm.reset();
      ui.groupForm.elements.name.focus();
    }
  };
  bindFolderDrags();
  $("#folder-filter").oninput = renderFolder;
  ui.folderDialog.addEventListener("close", () => {
    const id = openGroup;
    openGroup = "";
    endDrag();
    const opener = ui.tiles.querySelector('[data-id="' + CSS.escape(id) + '"] .group-label');
    (opener ?? $("#manage-groups")).focus();
  });
  $("#folder-settings").addEventListener("click", () => editGroups(openGroup));
}
