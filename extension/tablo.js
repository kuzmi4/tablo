"use strict";

const $ = (selector, root = document) => root.querySelector(selector);
const storageKey = "tablo.v1";
const media = matchMedia("(prefers-color-scheme: dark)");
const themes = ["system", "light", "dark"];
const tileFields = ["title", "url", "group", "icon", "color", "preview", "usePreview", "useInitials", "autoIcon"];
const ui = {
  tiles: $("#tiles"), query: $("#query"), empty: $("#empty"),
  tileDialog: $("#tile-dialog"), tileForm: $("#tile-form"), position: $("#position-field"),
  folderDialog: $("#folder-dialog"), folderTiles: $("#folder-tiles"),
  groupDialog: $("#group-dialog"), groupList: $("#group-list"), groupForm: $("#group-form"),
  settings: $("#settings-dialog"), theme: $("#theme"), file: $("#file"), fileStatus: $("#file-status"),
};

/*! @tabler/icons 3.44.0 — outline SVG subset
MIT License

Copyright (c) 2020-2026 Paweł Kuna

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
*/
const icons = {
  "sort": "<path d=\"M3 9l4 -4l4 4m-4 -4v14\" /><path d=\"M21 15l-4 4l-4 -4m4 4v-14\" />",
  "select": "<path d=\"M3 5a2 2 0 0 1 2 -2h14a2 2 0 0 1 2 2v14a2 2 0 0 1 -2 2h-14a2 2 0 0 1 -2 -2v-14\" /><path d=\"M9 12l2 2l4 -4\" />",
  "settings": "<path d=\"M10.325 4.317c.426 -1.756 2.924 -1.756 3.35 0a1.724 1.724 0 0 0 2.573 1.066c1.543 -.94 3.31 .826 2.37 2.37a1.724 1.724 0 0 0 1.065 2.572c1.756 .426 1.756 2.924 0 3.35a1.724 1.724 0 0 0 -1.066 2.573c.94 1.543 -.826 3.31 -2.37 2.37a1.724 1.724 0 0 0 -2.572 1.065c-.426 1.756 -2.924 1.756 -3.35 0a1.724 1.724 0 0 0 -2.573 -1.066c-1.543 .94 -3.31 -.826 -2.37 -2.37a1.724 1.724 0 0 0 -1.065 -2.572c-1.756 -.426 -1.756 -2.924 0 -3.35a1.724 1.724 0 0 0 1.066 -2.573c-.94 -1.543 .826 -3.31 2.37 -2.37c1 .608 2.296 .07 2.572 -1.065\" /><path d=\"M9 12a3 3 0 1 0 6 0a3 3 0 0 0 -6 0\" />",
  "focus": "<path d=\"M11.5 12a.5 .5 0 1 0 1 0a.5 .5 0 1 0 -1 0\" fill=\"currentColor\" /><path d=\"M3 12a9 9 0 1 0 18 0a9 9 0 1 0 -18 0\" />",
  "plus": "<path d=\"M12 5l0 14\" /><path d=\"M5 12l14 0\" />",
  "arrow": "<path d=\"M5 12l14 0\" /><path d=\"M13 18l6 -6\" /><path d=\"M13 6l6 6\" />",
  "folders": "<path d=\"M9 3h3l2 2h5a2 2 0 0 1 2 2v7a2 2 0 0 1 -2 2h-10a2 2 0 0 1 -2 -2v-9a2 2 0 0 1 2 -2\" /><path d=\"M17 16v2a2 2 0 0 1 -2 2h-10a2 2 0 0 1 -2 -2v-9a2 2 0 0 1 2 -2h2\" />",
  "close": "<path d=\"M18 6l-12 12\" /><path d=\"M6 6l12 12\" />",
  "more": "<path d=\"M4 12a1 1 0 1 0 2 0a1 1 0 1 0 -2 0\" /><path d=\"M11 12a1 1 0 1 0 2 0a1 1 0 1 0 -2 0\" /><path d=\"M18 12a1 1 0 1 0 2 0a1 1 0 1 0 -2 0\" />",
  "upload": "<path d=\"M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2 -2v-2\" /><path d=\"M7 9l5 -5l5 5\" /><path d=\"M12 4l0 12\" />",
  "download": "<path d=\"M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2 -2v-2\" /><path d=\"M7 11l5 5l5 -5\" /><path d=\"M12 4l0 12\" />",
  "open": "<path d=\"M5 19l2.757 -7.351a1 1 0 0 1 .936 -.649h12.307a1 1 0 0 1 .986 1.164l-.996 5.211a2 2 0 0 1 -1.964 1.625h-14.026a2 2 0 0 1 -2 -2v-11a2 2 0 0 1 2 -2h4l3 3h7a2 2 0 0 1 2 2v2\" />",
  "adjust": "<path d=\"M4 10a2 2 0 1 0 4 0a2 2 0 0 0 -4 0\" /><path d=\"M6 4v4\" /><path d=\"M6 12v8\" /><path d=\"M10 16a2 2 0 1 0 4 0a2 2 0 0 0 -4 0\" /><path d=\"M12 4v10\" /><path d=\"M12 18v2\" /><path d=\"M16 7a2 2 0 1 0 4 0a2 2 0 0 0 -4 0\" /><path d=\"M18 4v1\" /><path d=\"M18 9v11\" />",
  "dissolve": "<path d=\"M21 17h-8l-3.5 -5h-6.5\" /><path d=\"M21 7h-8l-3.495 5\" /><path d=\"M18 10l3 -3l-3 -3\" /><path d=\"M18 20l3 -3l-3 -3\" />",
  "trash": "<path d=\"M4 7l16 0\" /><path d=\"M10 11l0 6\" /><path d=\"M14 11l0 6\" /><path d=\"M5 7l1 12a2 2 0 0 0 2 2h8a2 2 0 0 0 2 -2l1 -12\" /><path d=\"M9 7v-3a1 1 0 0 1 1 -1h4a1 1 0 0 1 1 1v3\" />",
  "external": "<path d=\"M12 6h-6a2 2 0 0 0 -2 2v10a2 2 0 0 0 2 2h10a2 2 0 0 0 2 -2v-6\" /><path d=\"M11 13l9 -9\" /><path d=\"M15 4h5v5\" />",
  "copy": "<path d=\"M7 9.667a2.667 2.667 0 0 1 2.667 -2.667h8.666a2.667 2.667 0 0 1 2.667 2.667v8.666a2.667 2.667 0 0 1 -2.667 2.667h-8.666a2.667 2.667 0 0 1 -2.667 -2.667l0 -8.666\" /><path d=\"M4.012 16.737a2.005 2.005 0 0 1 -1.012 -1.737v-10c0 -1.1 .9 -2 2 -2h10c.75 0 1.158 .385 1.5 1\" />",
  "edit": "<path d=\"M4 20h4l10.5 -10.5a2.828 2.828 0 1 0 -4 -4l-10.5 10.5v4\" /><path d=\"M13.5 6.5l4 4\" />",
  "move": "<path d=\"M3 21v-4a3 3 0 0 1 3 -3h5\" /><path d=\"M8 17l3 -3l-3 -3\" /><path d=\"M3 11v-5a2 2 0 0 1 2 -2h4l3 3h7a2 2 0 0 1 2 2v8a2 2 0 0 1 -2 2h-8\" />"
};
function drawIcon(node, name) {
  node.classList.add("icon");
  node.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + icons[name] + '</svg>';
}
for (const el of document.querySelectorAll("[data-icon]")) drawIcon(el, el.dataset.icon);

function element(tag, className = "", label = "") {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = label;
  return node;
}

function button(label, className, action, accessibleName = label) {
  const node = element("button", className, label);
  node.type = "button";
  if (label === "⋯" || label === "×") drawIcon(node, label === "⋯" ? "more" : "close");
  node.setAttribute("aria-label", accessibleName);
  node.addEventListener("click", action);
  return node;
}

function starterBoard() {
  const groups = [
    { id: "mail", name: "Почта" }, { id: "video", name: "Видео" },
    { id: "ai", name: "AI" }, { id: "dev", name: "Разработка" },
    { id: "infra", name: "Инфраструктура" }, { id: "community", name: "Сообщества" },
  ].map(group => ({ ...group, sample: true }));
  const tiles = [
    ["books", "Author.Today", "https://author.today"],
    ["ymail", "Яндекс Почта", "https://mail.yandex.ru", "mail"],
    ["mailru", "Mail", "https://mail.ru", "mail"],
    ["yt", "YouTube", "https://www.youtube.com", "video"],
    ["twitch", "Twitch", "https://www.twitch.tv", "video"],
    ["oc", "OpenCode", "https://opencode.ai"],
    ["gpt", "ChatGPT", "https://chatgpt.com", "ai"],
    ["claude", "Claude", "https://claude.ai", "ai"],
    ["grok", "Grok", "https://grok.com", "ai"],
    ["github", "GitHub", "https://github.com", "dev"],
    ["stackoverflow", "Stack Overflow", "https://stackoverflow.com", "dev"],
    ["yandex", "Яндекс", "https://ya.ru"],
    ["vercel", "Vercel", "https://vercel.com", "infra"],
    ["hasura", "Hasura", "https://hasura.io", "infra"],
    ["ozon", "Ozon", "https://www.ozon.ru"],
    ["grafana", "Grafana Play", "https://play.grafana.org"],
    ["reddit", "Reddit", "https://www.reddit.com", "community"],
    ["vk", "ВКонтакте", "https://vk.com", "community"],
    ["discord", "Discord", "https://discord.com", "community"],
  ].map(([id, title, url, group = ""]) => ({ id, title, url, group, sample: true }));
  return {
    version: 1, prefs: preferences(), theme: "system", groups, tiles,
    order: ["books", "mail", "video", "oc", "ai", "dev", "yandex", "infra", "ozon", "grafana", "community"],
  };
}

function siteUrl(raw) {
  const value = raw.trim();
  const explicit = /^[a-z][a-z0-9+.-]*:/i.test(value) && !/^[^:/]+:\d+(?:[/?#]|$)/.test(value);
  if (!value || (explicit && !/^https?:\/\//i.test(value))) {
    throw new Error("Укажи адрес сайта с http:// или https://.");
  }
  const parsed = new URL(/^https?:\/\//i.test(value) ? value : "https://" + value);
  if (!["http:", "https:"].includes(parsed.protocol) || parsed.username || parsed.password) {
    throw new Error("Укажи HTTP-адрес сайта без логина и пароля.");
  }
  return parsed.href;
}

const colors = ["Авто", "Мята", "Лёд", "Лаванда", "Персик", "Песок", "Нейтральный"];
const backgrounds = ["mist", "sage", "sea", "iris", "dune", "orbit", "fold", "aurora", "contour", "grid"];
function preferences(data = {}) {
  if (!data || typeof data !== "object") data = {};
  const photo = tileMedia.reference(data.photo);
  const walls = [...backgrounds, "random", "daily", "plain"];
  if (photo) walls.push("photo");
  return {
    photo, wall: walls.includes(data.wall) ? data.wall : "mist",
    layout: ["fixed","compact"].includes(data.layout) ? data.layout : "adaptive",
    folderNames: data.folderNames!==false,
    autoRemoveEmptyFolders: data.autoRemoveEmptyFolders!==false,
    pattern: ["solid","blocks","circles","cross","stripes","mix","mosaic","slices","arcs","gradient"].includes(data.pattern) ? data.pattern : "mix",
    columns: /^(?:[3-9]|1[0-2])$/.test(String(data.columns)) ? String(data.columns) : "auto",
    clock: data.clock !== false, motion: data.motion !== false, newTab: data.newTab === true,
    engine: [...$("#engine").options].some(opt => opt.value === data.engine) ? data.engine : "chrome"
  };
}

function sortFields(row, allowSort=true) {
  const fields = {};
  if (Number.isSafeInteger(row.added) && row.added>0) fields.added = row.added;
  const rule = row.sort;
  if (allowSort && ["usage","date","name"].includes(rule?.by)) {
    fields.sort = { by:rule.by, desc:rule.desc===true, first:rule.first!==false };
  }
  return fields;
}
function checkedBackup(data) {
  if (data?.version !== 1 || !themes.includes(data.theme) ||
      !Array.isArray(data.groups) || !Array.isArray(data.tiles) || !Array.isArray(data.order)) {
    throw new Error("Выбери JSON, сохранённый из настроек Табло.");
  }
  const ids = new Set();
  const validText = (value, max) => typeof value === "string" && value.trim() && value.length <= max;
  const claimId = id => {
    if (!validText(id, 100) || id === "new-folder:" || ids.has(id)) throw new Error("В резервной копии есть повреждённые записи.");
    ids.add(id);
    return id;
  };
  const groups = data.groups.map(row => {
    if (!validText(row?.name, 512)) throw new Error("В резервной копии есть некорректная группа.");
    return { ...sortFields(row), id: claimId(row.id), name: row.name.trim(), size: folderSize(row.size), showName: row.showName!==false, color: colors.includes(row.color) ? row.color : colors[0], sample: row.sample === true };
  });
  const groupIds = new Set(groups.map(group => group.id));
  const tiles = data.tiles.map(row => {
    if (!validText(row?.title, 80) || !validText(row.url, 4096) ||
        (row.group !== "" && !groupIds.has(row.group))) throw new Error("В резервной копии есть некорректная ссылка.");
    return { ...sortFields(row,false), ...tileMedia.fields(row), id: claimId(row.id), title: row.title.trim(), url: siteUrl(row.url), group: row.group, sample: row.sample === true };
  });
  const boardIds = [...groupIds, ...tiles.filter(tile => !tile.group).map(tile => tile.id)];
  const allowed = new Set(boardIds);
  return { version: 1, ...sortFields(data), ordered:data.ordered===true, positions: cleanPositions(data.positions,boardIds), prefs: preferences(data.prefs), theme: data.theme, groups, tiles, order: [...new Set([...data.order.filter(id => allowed.has(id)), ...boardIds])] };
}

let board = starterBoard();
let openGroup = "";
let editedId = "";
let drag = null;
let dropPreview = null;
let noticeTimer;

function applyTheme() {
  document.documentElement.dataset.theme = board.theme === "system" ? (media.matches ? "dark" : "light") : board.theme;
  ui.theme.value = board.theme;
}

function renderClock() {
  const now = new Date();
  const clock = $("#clock");
  const today = $("#today");
  clock.textContent = new Intl.DateTimeFormat("ru", { hour: "2-digit", minute: "2-digit" }).format(now);
  clock.dateTime = clock.textContent;
  today.textContent = new Intl.DateTimeFormat("ru", { weekday: "long", day: "numeric", month: "long" }).format(now);
  today.dateTime = now.getFullYear() + "-" + String(now.getMonth() + 1).padStart(2, "0") + "-" + String(now.getDate()).padStart(2, "0");
}

function siteInitials(title, hostname) {
  const host = hostname.replace(/^www\./i, "");
  const name = title.trim().replace(/^\(\d+\)\s*/, "").split(/\s+[—–|·-]\s+/u)[0];
  const words = name.match(/[\p{L}\p{N}]+/gu) || [];
  const shortName = words.length && words.length <= 3 && name.length <= 30
    && !/[.:/?]/.test(name) && !/^(home|главная|вход|login|sign in|welcome)$/iu.test(name);
  if (!shortName && /^\d+(\.\d+){3}$/.test(host)) return "IP";
  const parts = shortName ? words : host.split(".")[0].split("-").filter(Boolean);
  const first = parts[0] || host;
  const capitals = first.match(/\p{Lu}/gu);
  const letters = parts.length > 1 ? [...first][0] + [...parts[1]][0]
    : capitals?.length === 2 ? capitals.join("") : first;
  return [...letters.toLocaleUpperCase("ru")].slice(0, 2).join("");
}

function monogram(tile) {
  const host = new URL(tile.url).hostname.replace(/^www\./i, "");
  let hash = 0;
  for (const char of host) hash = (Math.imul(hash, 31) + char.codePointAt(0)) >>> 0;
  return element("span", "tile-icon tone-" + (hash % 5), siteInitials(tile.title, host));
}

function linkFor(tile, compact = false) {
  const link = element("a");
  link.href = tile.url;
  for (const type of ["click","auxclick"]) link.addEventListener(type,event=>recordOpening(tile,event));
  if (board.prefs.newTab) {
    link.target = "_blank";
    link.rel = "noopener";
  }
  const host = new URL(tile.url).host.replace(/^www\./i, "");
  link.title = tile.title === host ? host : host + " · " + tile.title;
  link.setAttribute("aria-label", link.title);
  link.draggable = false;
  const symbol = monogram(tile);
  symbol.setAttribute("aria-hidden", "true");
  link.append(symbol);
  tileMedia.decorate(link, symbol, tile, compact);
  return link;
}

initFolders();
initQuality();
const folderObserver = new ResizeObserver(arrangeFolders);
folderObserver.observe(ui.tiles);
folderObserver.observe($(".hero"));
window.addEventListener("resize", arrangeFolders);
setupPopular();

function render(refreshPreferences = true) {
  resizeSession?.cancel();
  if (refreshPreferences) {
    applyTheme();
    syncAppearance();
  }
  selectedResult = -1;
  const query = ui.query.value.trim().toLocaleLowerCase("ru");
  $("#sort-board").hidden = !!query;
  $("#sort-board").classList.toggle("active",!!board.sort);
  $("#sort-board").title = board.sort ? "Автосортировка включена" : "Сортировка";
  $("#tiles-heading").textContent = query ? "Результаты поиска" : "Мои сайты";
  if (query) {
    boardSearch.display(board, query);
  } else {
    ui.tiles.replaceChildren();
    const tiles = new Map(board.tiles.map(tile => [tile.id, tile]));
    const groups = new Map(board.groups.map(item => [item.id, item]));
    const members = new Map(board.groups.map(item => [item.id, []]));
    for (const tile of board.tiles) members.get(tile.group)?.push(tile);
    for (const id of boardOrder(board)) {
      if (groups.has(id)) ui.tiles.append(groupCard(groups.get(id), sortedItems(members.get(id),groups.get(id).sort,board)));
      else if (tiles.has(id)) ui.tiles.append(tileCard(tiles.get(id), ui.tiles));
    }
    if (!board.order.length) ui.tiles.append(addCard());
  }
  const count = ui.tiles.childElementCount;
  $(".workspace").hidden = focusMode && !query;
  arrangeFolders();
  $("#search-help").hidden = !query;
  const tips = [];
  if (count) tips.push("↑ ↓  Выбрать сайт");
  if (looksLikeAddress(query)) tips.push("⌘ / Ctrl + Enter  Добавить сайт");
  tips.push("Esc  Сбросить");
  $("#search-help").textContent = tips.join("   ·   ");
  ui.empty.hidden = count > 0;
  ui.empty.textContent = "Среди сохранённых сайтов ничего не найдено.";
  $("#results").textContent = query ? "Сайтов найдено: " + count : "";
  $("#remove-samples").hidden = !board.tiles.some(tile => tile.sample) && !board.groups.some(item => item.sample);
  browserSearch.refresh();
  if (openGroup) renderFolder();
  syncFolderTools();
}

const newFolderValue = "new-folder:";

function positions() {
  const fields = ui.tileForm.elements;
  const group = fields.group.value;
  const creatingFolder = group === newFolderValue;
  $("#new-folder-field").hidden = !creatingFolder;
  fields.newFolder.required = creatingFolder;
  ui.position.hidden = creatingFolder || !!(group ? board.groups.find(g=>g.id===group)?.sort : board.sort);
  const selected = board.tiles.find(tile => tile.id === editedId);
  const ids = group ? board.tiles.filter(tile => tile.group === group).map(tile => tile.id) : board.order;
  const index = ids.indexOf(editedId);
  const length = ids.length + (index < 0 ? 1 : 0);
  fields.position.replaceChildren(...Array.from({ length }, (_, i) => new Option(String(i + 1), String(i))));
  fields.position.value = String(selected && index !== -1 ? index : length - 1);
}

let originalTile;
function editTile(tile = null, defaultGroup = openGroup) {
  originalTile = tile;
  editedId = tile?.id ?? "";
  const fields = ui.tileForm.elements;
  $("#tile-title").textContent = tile ? "Редактировать сайт" : "Добавить сайт";
  fields.title.value = tile?.title ?? "";
  fields.url.value = tile?.url ?? (looksLikeAddress(ui.query.value.trim()) ? ui.query.value.trim() : "");
  fields.newFolder.value = "";
  fields.group.replaceChildren(
    new Option("На табло", ""), ...board.groups.map(group => new Option(group.name, group.id)),
    new Option("+ Новая папка", newFolderValue),
  );
  fields.group.value = tile?.group ?? defaultGroup;
  positions();
  $("#delete-tile").hidden = !tile;
  $("#tile-error").textContent = "";
  tileMedia.edit(tile);
  watchDraft(ui.tileDialog);
  ui.tileDialog.showModal();
  (tile ? fields.title : fields.url).focus();
}

ui.tileForm.elements.group.addEventListener("change", positions);
ui.tileForm.addEventListener("submit", async event => {
  event.preventDefault();
  const fields = ui.tileForm.elements;
  let url;
  try {
    url = siteUrl(fields.url.value);
  } catch {
    $("#tile-error").textContent = "Укажи корректный адрес сайта, например https://example.com.";
    fields.url.focus();
    return;
  }
  const title = fields.title.value.trim() || new URL(url).hostname.slice(0, 80);
  if (board.tiles.some(item => item.id !== editedId && item.group === fields.group.value && siteUrl(item.url) === url)) {
    $("#tile-error").textContent = "Этот адрес уже есть в выбранной папке или на табло.";
    return;
  }
  const folderName = fields.newFolder.value.trim();
  const creatingFolder = fields.group.value === newFolderValue;
  if (creatingFolder && !folderName) {
    $("#tile-error").textContent = "Укажи название новой папки.";
    fields.newFolder.focus();
    return;
  }
  const position = Number(fields.position.value);
  const id = editedId || crypto.randomUUID();
  const appearance = tileMedia.values();
  const previous = originalTile;
  const destination = fields.group.value;
  const submit = ui.tileForm.querySelector('[type="submit"]');
  if (submit.disabled) return;
  submit.disabled = true;
  const saved = await update(next => {
    const latest = next.tiles.find(entry => entry.id === id);
    if (previous && (!latest || tileFields.some(key => latest[key] !== previous[key]))) {
      throw new Error("Сайт изменён в другой вкладке. Открой его заново.");
    }
    let group = destination;
    if (!creatingFolder && group && !next.groups.some(entry => entry.id === group)) {
      throw new Error("Папка уже удалена. Выбери другое место.");
    }
    if (next.tiles.some(entry => entry.id !== id && entry.group === group && siteUrl(entry.url) === url)) {
      throw new Error("Этот адрес уже добавлен.");
    }
    if (creatingFolder) {
      group = crypto.randomUUID();
      next.groups.push({ id: group, name: folderName, sample: false });
      next.order.push(group);
    }
    const tile = { ...appearance, added:latest?.added, id, title, url, group, sample: false };
    const peers = group ? next.tiles.filter(entry => entry.group === group).map(entry => entry.id) : next.order;
    const beforeId = peers.filter(peer => peer !== id)[position];
    moveTile(next, tile, group, beforeId);
  });
  submit.disabled = false;
  if (saved) {
    ui.tileDialog.close();
    if (ui.query.value && !editedId) { ui.query.value = ""; render(); }
    if (openGroup && $("#folder-filter").value) {
      $("#folder-filter").value = "";
      renderFolder();
    }
    focusTileAction(id);
    notify("Сайт сохранён.");
  }
});

$("#delete-tile").addEventListener("click", async () => {
  const id = editedId;
  const previous = originalTile;
  if (await update(next => {
    const current = next.tiles.find(tile => tile.id === id);
    if (!current || tileFields.some(key => current[key] !== previous[key])) {
      throw new Error("Сайт изменён в другой вкладке. Открой его заново.");
    }
    next.tiles = next.tiles.filter(tile => tile.id !== id);
    next.order = next.order.filter(entry => entry !== id);
  })) {
    ui.tileDialog.close();
    focusTileAction();
    notify("Сайт удалён.", true);
  }
});

function focusTileAction(id) {
  const grid = ui.folderDialog.open ? ui.folderTiles : ui.tiles;
  const edited = id ? grid.querySelector('[data-id="' + CSS.escape(id) + '"] .edit') : null;
  (edited ?? (ui.folderDialog.open ? $(".add-card", grid) : $("#add-tile"))).focus();
}

async function importBookmarks(markup) {
  const document = new DOMParser().parseFromString(markup, "text/html");
  const records = [];
  function walk(parent, folders = []) {
    let path = folders;
    for (const child of parent.children) {
      switch (child.tagName) {
        case "H3":
          path = [...folders, child.textContent.trim()];
          break;
        case "DL":
          walk(child, path);
          path = folders;
          break;
        case "DT": {
          const heading = [...child.children].find(node => node.tagName === "H3");
          if (heading) path = [...folders, heading.textContent.trim()];
          walk(child, folders);
          if ([...child.children].some(node => node.tagName === "DL")) path = folders;
          break;
        }
        case "A": {
          const raw = child.getAttribute("href") ?? "";
          if (!/^https?:\/\//i.test(raw) || raw.length > 4096) break;
          try {
            const url = siteUrl(raw);
            const title = child.textContent.trim().slice(0, 80) || new URL(url).hostname;
            records.push({ url, title, folder: folders.filter(Boolean).join(" / ") });
          } catch { /* Skip malformed bookmarks. */ }
          break;
        }
        case "P":
          walk(child, path);
          break;
      }
    }
  }
  walk(document.body);
  if (!records.length) throw new Error("В HTML-файле нет закладок с HTTP-адресами.");
  let added = 0;
  if (!await update(next => {
    const byName = new Map(next.groups.map(group => [group.name, group.id]));
    const seen = new Set(next.tiles.map(tile => JSON.stringify([tile.group, siteUrl(tile.url)])));
    for (const { url, title, folder } of records) {
      let group = "";
      if (folder) {
        group = byName.get(folder);
        if (!group) {
          group = crypto.randomUUID();
          let name = folder.slice(0, 512);
          for (let suffix = 2; next.groups.some(entry => entry.name === name); suffix++) {
            name = folder.slice(0, 496) + " (" + suffix + ")";
          }
          byName.set(folder, group);
          next.groups.push({ id: group, name, sample: false });
          next.order.push(group);
        }
      }
      const key = JSON.stringify([group, url]);
      if (seen.has(key)) continue;
      seen.add(key);
      const id = crypto.randomUUID();
      next.tiles.push({ id, title, url, group, sample: false });
      if (!group) next.order.push(id);
      added++;
    }
  })) throw new Error("Не удалось сохранить импортированные сайты.");
  return "Добавлено сайтов: " + added + ".";
}

let fileMode = "";
function pickFile(mode) {
  fileMode = mode;
  ui.file.accept = mode === "html" ? ".html,.htm,text/html" : ".json,application/json";
  ui.file.value = "";
  ui.file.click();
}

ui.file.addEventListener("change", async () => {
  const file = ui.file.files[0];
  const mode = fileMode;
  if (!file) return;
  try {
    const text = await file.text();
    if (mode === "html") {
      ui.fileStatus.textContent = await importBookmarks(text);
    } else {
      const data = tileMedia.validateImport(checkedBackup(JSON.parse(text)));
      if (confirm("Заменить текущее табло данными из резервной копии?") && await save(data)) {
        ui.fileStatus.textContent = "Резервная копия восстановлена.";
      }
    }
  } catch (error) {
    ui.fileStatus.textContent = error instanceof SyntaxError ? "Выбери корректный JSON-файл." : error.message;
  }
});

$("#backup").addEventListener("click", async () => {
  let snapshot;
  try {
    snapshot = await tileMedia.embed(board);
  } catch {
    ui.fileStatus.textContent = "Не удалось собрать изображения для резервной копии.";
    return;
  }
  const blob = new Blob([JSON.stringify(snapshot, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const download = element("a");
  download.href = url;
  download.download = "tablo-backup.json";
  download.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  ui.fileStatus.textContent = "Резервная копия готова.";
});
$("#remove-samples").addEventListener("click", async () => {
  if (!confirm("Убрать примеры с табло? Добавленные и отредактированные сайты сохранятся.")) return;
  await update(next => {
    next.tiles = next.tiles.filter(tile => !tile.sample);
    next.groups = next.groups.filter(group => !group.sample || next.tiles.some(tile => tile.group === group.id));
    const remaining = new Set([...next.tiles, ...next.groups].map(item => item.id));
    next.order = next.order.filter(id => remaining.has(id));
  });
});
$("#import-bookmarks").addEventListener("click", () => pickFile("html"));
$("#restore").addEventListener("click", () => pickFile("json"));
$("#settings-button").addEventListener("click", () => { ui.fileStatus.textContent = ""; ui.settings.showModal(); });
ui.theme.addEventListener("change", async () => {
  const theme = ui.theme.value;
  if (!await update(next => { next.theme = theme; })) applyTheme();
});
media.addEventListener("change", applyTheme);
$("#add-tile").addEventListener("click", () => editTile());
$("#manage-groups").addEventListener("click", () => editGroups());
for (const close of document.querySelectorAll("[data-close]")) close.addEventListener("click", () => close.closest("dialog").close());

let focusMode = false;
let selectedResult = -1;
const engine = $("#engine");
const root = document.documentElement;
const checks = { autoRemoveEmptyFolders: $("#auto-remove-empty-folders"), folderNames: $("#folder-names"), clock: $("#clock-visible"), motion: $("#motion"), newTab: $("#new-tab") };

function folderColor(group) {
  const index = colors.indexOf(group.color);
  if (index > 0) return index;
  return 1 + [...group.id].reduce((sum, char) => sum + char.codePointAt(0), 0) % 5;
}

const randomWall = backgrounds[Math.floor(Math.random() * backgrounds.length)];

function setWallpaper() {
  const { wall, photo } = board.prefs;
  const now = new Date();
  const day = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86400000;
  root.dataset.wall = wall === "random" ? randomWall
    : wall === "daily" ? backgrounds[day % backgrounds.length] : wall;
  tileMedia.wallpaper(wall === "photo" ? photo : "");
}

function syncAppearance() {
  const prefs = board.prefs;
  setWallpaper();
  root.dataset.motion = String(prefs.motion);
  root.dataset.clock = String(prefs.clock);
  root.style.setProperty("--limit", prefs.columns === "auto" ? "1344px" : Math.max(570, Number(prefs.columns) * 112) + "px");
  root.style.setProperty("--preferred", prefs.columns === "auto" ? 12 : prefs.columns);
  $("#wall option[value=photo]").disabled = !prefs.photo;
  $("#forget-photo").hidden = !prefs.photo;
  $("#wall").value = prefs.wall;
  $("#columns").value = prefs.columns;
  $("#layout").value = prefs.layout;
  $("#reset-grid").hidden=!board.positions?.length;
  $("#reset-grid").textContent = prefs.layout === "fixed" ? "Сбросить раскладку" : "Убрать пустые ячейки";
  $("#layout-hint").textContent = {
    adaptive:"Перетаскивай по сетке. Перетаскивай сайты в папки и обратно на сетку. Shift — объединить два сайта.",
    fixed:"Перетащи карточку в нужную ячейку. Перетаскивай сайты в папки и обратно на сетку. Shift — объединить два сайта.",
    compact:"Карточки занимают одну ячейку. Перетаскивай сайты в папки и обратно на сетку. Shift — объединить два сайта."
  }[prefs.layout];
  $("#pattern").value = prefs.pattern;
  tileMedia.previewPatterns(prefs.pattern);
  engine.value = prefs.engine;
  $("#web-search").ariaLabel = prefs.engine === "local" ? "Открыть найденный сайт" : "Искать через " + engine.selectedOptions[0].text;
  ui.query.placeholder = prefs.engine === "local" ? "Сайт, адрес или папка" : "Поиск или адрес";
  for (const [key, input] of Object.entries(checks)) input.checked = prefs[key];
}

$("#reset-grid").addEventListener("click", async ()=>{
  const fixed = board.prefs.layout === "fixed";
  if (fixed && !confirm("Сбросить расстановку карточек?")) return;
  if(await update(next=>{next.positions=[];})) notify(fixed ? "Раскладка сброшена." : "Пустые ячейки убраны.",true);
});

function setPrefs(changes) {
  return update(next => {
    if (!next.sort && changes.layout==="fixed" && !next.positions?.length && layoutState) next.positions=positionsOf(layoutState);
    Object.assign(next.prefs, changes);
  });
}
for (const key of ["columns", "wall", "engine", "pattern","layout"]) {
  const input = $("#" + key);
  input.onchange = async () => {
    if (!await setPrefs({ [key]: input.value })) syncAppearance();
    if (input === engine) ui.query.focus();
  };
}
for (const [key, input] of Object.entries(checks)) {
  input.onchange = async () => {
    if (!await setPrefs({ [key]: input.checked })) syncAppearance();
  };
}
$("#choose-photo").onclick = () => $("#photo").click();
$("#forget-photo").onclick = () => setPrefs({ photo: "", wall: "mist" });
$("#photo").onchange = async event => {
  const file = event.target.files[0];
  if (!file) return;
  event.target.value = "";
  try {
    const photo = await tileMedia.resize(file, 2200);
    ui.fileStatus.textContent = await setPrefs({ photo, wall: "photo" }) ? "Фото сохранено в этом профиле." : "Недостаточно места для фотографии.";
  } catch {
    ui.fileStatus.textContent = "Выбери изображение JPEG, PNG или WebP.";
  }
};

function toggleFocus() {
  focusMode = !focusMode;
  root.classList.toggle("focused", focusMode);
  $("#focus-mode").setAttribute("aria-pressed", String(focusMode));
  $("#focus-mode").title = focusMode ? "Показать плитки (F)" : "Скрыть плитки (F)";
  ui.query.value = "";
  render();
  ui.query.focus();
}
$("#focus-mode").onclick = toggleFocus;

function swapKeyboard(text) {
  const latin = "qwertyuiop[]asdfghjkl;'zxcvbnm,.";
  const russian = "йцукенгшщзхъфывапролджэячсмитьбю";
  const [from, to] = /[а-я]/.test(text) ? [russian, latin] : [latin, russian];
  return [...text].map(char => to[from.indexOf(char)] ?? char).join("");
}

function matches(query) {
  return boardSearch.matches(board, query);
}

const browserSearch = setupSearch();

function looksLikeAddress(value) {
  return /^(https?:\/\/|localhost(?:[:/]|$)|(?:[\w-]+\.)+[\w-]+(?:[:/?#]|$)|[\w-]+:\d+)/i.test(value) && !/\s/.test(value);
}
ui.query.addEventListener("input", () => render(false));

// Only accept user-dropped website links. Let the editor confirm the destination.
function handleLinkDrop(grid) {
  grid.addEventListener("dragover", event => {
    if (drag || !event.dataTransfer.types.includes("text/uri-list")) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = "copy";
    grid.classList.add("accept-link");
  });
  grid.addEventListener("dragleave", event => {
    if (!grid.contains(event.relatedTarget)) grid.classList.remove("accept-link");
  });
  grid.addEventListener("drop", event => {
    grid.classList.remove("accept-link");
    if (event.defaultPrevented || drag) return;
    const raw = event.dataTransfer.getData("text/uri-list");
    if (!raw) return;
    event.preventDefault();
    const url = raw.split(/\r?\n/).find(line => /^https?:\/\//i.test(line));
    if (!url) return;
    const folder = event.target.closest(".group")?.dataset.id ?? openGroup;
    editTile(null, folder);
    ui.tileForm.elements.url.value = url;
    ui.tileForm.elements.title.focus();
  });
}
handleLinkDrop(ui.tiles);
handleLinkDrop(ui.folderTiles);
ui.query.addEventListener("keydown", event => {
  if (event.isComposing || !ui.query.value.trim()) return;
  if (event.key === "Enter" && (event.metaKey || event.ctrlKey) && looksLikeAddress(ui.query.value.trim())) {
    event.preventDefault();
    editTile();
    return;
  }
  const links = browserSearch.links();
  if (event.key === "Enter" && selectedResult >= 0) {
    event.preventDefault();
    links[selectedResult].click();
  }
  if (!["ArrowDown", "ArrowUp"].includes(event.key) || !links.length) return;
  event.preventDefault();
  links[selectedResult]?.classList.remove("selected");
  const delta = event.key === "ArrowDown" ? 1 : -1;
  if (selectedResult < 0 && delta < 0) selectedResult = 0;
  selectedResult = (selectedResult + delta + links.length) % links.length;
  const link = links[selectedResult];
  link.classList.add("selected");
  link.scrollIntoView({ block: "nearest" });
  $("#results").textContent = link.title;
});
$("#search-form").addEventListener("submit", async event => {
  event.preventDefault();
  const value = ui.query.value.trim();
  if (!value) return ui.query.focus();
  if (engine.value === "local") {
    const [first] = browserSearch.links();
    if (first) first.click();
    else notify("На табло нет совпадений.");
    return;
  }
  if (looksLikeAddress(value)) {
    try { location.href = siteUrl(value); } catch { notify("Проверь адрес сайта."); }
    return;
  }
  try {
    await chrome.search.query({ text: value, disposition: "CURRENT_TAB" });
  } catch {
    notify("Поиск недоступен. Введи запрос в адресную строку Chrome.");
  }
});
document.addEventListener("keydown", event => {
  if ($("dialog:modal") || event.metaKey || event.ctrlKey || event.altKey || event.isComposing) return;
  if (event.key === "Escape") {
    if (ui.query.value) {
      event.preventDefault();
      ui.query.value = "";
      render();
      ui.query.focus();
    } else if (focusMode) toggleFocus();
    else ui.query.blur();
    return;
  }
  if (event.target.matches("input, textarea, select, [contenteditable]")) return;
  if (event.code === "KeyF") {
    event.preventDefault();
    toggleFocus();
  }
  if (event.key === "/") {
    event.preventDefault();
    ui.query.focus();
  }
});
startBoardStorage().then(()=>{ if(storageReady) upgradeIconsOnce().catch(()=>{}); });
renderClock();
setInterval(() => {
  renderClock();
  if (board.prefs.wall === "daily") setWallpaper();
}, 15000);
