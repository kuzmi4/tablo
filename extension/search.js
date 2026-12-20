"use strict";

// The board is replaced on commits, so a single reference invalidates the index.
const boardSearch = (() => {
  let indexedBoard;
  let entries;
  const cards = new Map();

  function matches(board, query) {
    if (board !== indexedBoard) {
      cards.clear();
      const names = new Map(board.groups.map(group => [group.id, group.name.toLowerCase()]));
      entries = board.tiles.map(tile => {
        const title = tile.title.toLowerCase();
        const host = new URL(tile.url).hostname.replace(/^www\./, "");
        return { tile, title, host, fields: [title, host, names.get(tile.group) ?? "", tile.url.toLowerCase()] };
      });
      indexedBoard = board;
    }
    const variants = [...new Set([query, swapKeyboard(query)])]
      .map(term => ({ term, words: term.split(/\s+/) }));
    const ranked = [];
    for (const { tile, title, host, fields } of entries) {
      for (const [index, { term, words }] of variants.entries()) {
        if (!words.every(word => fields.some(field => field.includes(word)))) continue;
        let rank = 3;
        if (title === term || host === term) rank = 0;
        else if (title.startsWith(term) || host.startsWith(term)) rank = 1;
        else if (title.includes(term) || host.includes(term)) rank = 2;
        ranked.push({ tile, rank: rank + index * 4 });
        break;
      }
    }
    return ranked.sort((a, b) => a.rank - b.rank).map(entry => entry.tile);
  }

  function display(board, query) {
    const results = matches(board, query);
    if (!cards.size) ui.tiles.replaceChildren();
    const wanted = new Set(results.map(tile => tile.id));
    for (const child of [...ui.tiles.children]) {
      if (!wanted.has(child.dataset.result)) child.remove();
    }
    let cursor = ui.tiles.firstElementChild;
    for (const tile of results) {
      if (!cards.has(tile.id)) cards.set(tile.id, tileCard(tile));
      const card = cards.get(tile.id);
      card.querySelector("a")?.classList.remove("selected");
      card.dataset.result = tile.id;
      if (cursor !== card) ui.tiles.insertBefore(card, cursor);
      cursor = card.nextElementSibling;
    }
    for (const [id, card] of cards) {
      if (!card.isConnected) cards.delete(id);
    }
  }

  return { matches, display };
})();

function setupSearch() {
  const sources = [
    { id: "tabs", title: "Открытые вкладки", icon: "browser" },
    { id: "bookmarks", title: "Закладки", icon: "bookmark" },
    { id: "history", title: "История за 30 дней", icon: "history" },
  ];
  const section = element("section", "search-sources");
  const help = element("p", "feedback", "Дополнительные результаты появятся при вводе двух символов. Для каждого источника браузер запросит доступ.");
  const status = element("p", "feedback");
  status.setAttribute("role", "status");
  const heading = element("h3");
  const headingIcon = element("span", "icon");
  headingIcon.setAttribute("aria-hidden", "true");
  drawIcon(headingIcon, "search");
  heading.append(headingIcon, "Поиск в браузере");
  section.append(heading, help);
  const panel = element("section", "browser-results");
  panel.hidden = true;
  panel.setAttribute("aria-label", "Совпадения в браузере");
  ui.empty.after(panel);
  const api = globalThis.browser ?? globalThis.chrome;
  let generation = 0;
  let timer;

  function links() {
    return [...ui.tiles.querySelectorAll("a"), ...panel.querySelectorAll("a")];
  }

  async function find(source, query) {
    if (source.id === "bookmarks") return api.bookmarks.search(query);
    if (source.id === "history") {
      return api.history.search({ text: query, startTime: Date.now() - 30 * 86400000, maxResults: 12 });
    }
    const words = query.split(/\s+/);
    const tabs = await api.tabs.query({});
    return tabs.filter(tab => !tab.incognito &&
      words.every(word => (tab.title + " " + tab.url).toLowerCase().includes(word)));
  }

  function resultLink(source, item, url) {
    const link = element("a", "browser-match");
    const title = item.title || url.hostname;
    link.href = url.href;
    link.title = title + " · " + url.host;
    link.append(element("strong", "", title), element("span", "", url.host));
    if (source.id === "tabs") {
      link.addEventListener("click", async event => {
        if (event.ctrlKey || event.metaKey || event.shiftKey) return;
        event.preventDefault();
        try {
          await api.tabs.update(item.id, { active: true });
          await api.windows.update(item.windowId, { focused: true });
        } catch {
          notify("Вкладка недоступна. Результаты обновлены.");
          render(false);
        }
      });
    } else if (board.prefs.newTab) {
      link.target = "_blank";
      link.rel = "noopener";
    }
    return link;
  }

  async function showBrowserResults(query, enabled, current) {
    const found = await Promise.allSettled(enabled.map(source => find(source, query)));
    if (current !== generation || query !== ui.query.value.trim().toLowerCase()) return;
    const seen = new Set();
    for (const [index, result] of found.entries()) {
      const source = enabled[index];
      if (result.status === "rejected") {
        panel.append(element("p", "feedback", "Не удалось выполнить поиск в разделе «" + source.title + "»."));
        continue;
      }
      const list = element("div", "browser-matches");
      for (const item of result.value) {
        if (!item.url || !/^https?:\/\//i.test(item.url)) continue;
        let url;
        try { url = new URL(item.url); } catch { continue; }
        if (url.password || url.username || seen.has(url.href)) continue;
        seen.add(url.href);
        list.append(resultLink(source, item, url));
        if (list.childElementCount >= 6) break;
      }
      if (list.childElementCount) panel.append(element("h2", "", source.title), list);
    }
    panel.hidden = !panel.childElementCount;
    const total = links().length;
    ui.empty.hidden = total > 0;
    ui.empty.textContent = "Совпадений нет.";
    if (selectedResult < 0) $("#results").textContent = "Найдено сайтов: " + total;
    if (total && !ui.tiles.childElementCount) {
      $("#search-help").textContent = "↑ ↓  Выбрать сайт   ·   " + $("#search-help").textContent;
    }
  }

  function refresh() {
    clearTimeout(timer);
    generation++;
    panel.replaceChildren();
    panel.hidden = true;
    const query = ui.query.value.trim().toLowerCase();
    const enabled = sources.filter(source => source.toggle?.checked && !source.toggle.disabled);
    if (!query || !enabled.length || query.length < 2) return;
    timer = setTimeout(showBrowserResults, 160, query, enabled, generation);
  }

  async function syncPermissions() {
    try {
      const granted = await api.permissions.getAll();
      const { searchHistory = true } = await api.storage.local.get("searchHistory");
      for (const source of sources) {
        source.toggle.checked = granted.permissions.includes(source.id) &&
          (source.id !== "history" || searchHistory);
        source.toggle.disabled = false;
      }
      if (ui.query.value.trim() && board) render(false);
    } catch {
      status.textContent = "Не удалось получить разрешения браузера.";
    }
  }

  if (api?.permissions) {
    for (const source of sources) {
      const label = element("label", "check");
      const toggle = element("input");
      toggle.type = "checkbox";
      toggle.disabled = true;
      source.toggle = toggle;
      const name = element("span", "setting-name");
      const mark = element("span", "icon");
      mark.setAttribute("aria-hidden", "true");
      drawIcon(mark, source.icon);
      name.append(mark, source.title);
      label.append(toggle, name);
      section.append(label);
      toggle.addEventListener("change", async () => {
        toggle.disabled = true;
        status.textContent = "";
        const request = { permissions: [source.id] };
        try {
          if (toggle.checked) {
            if (!await api.permissions.request(request)) status.textContent = "Доступ не предоставлен.";
            else if (source.id === "history") await api.storage.local.set({ searchHistory: true });
          } else {
            await api.permissions.remove(request);
          }
        } catch {
          status.textContent = "Не удалось изменить доступ к источнику.";
        }
        await syncPermissions();
      });
    }
    section.append(status);
    $("#keys").before(section);
    api.storage.onChanged.addListener((changes, area) => {
      if (area === "local" && changes.searchHistory) syncPermissions();
    });
    api.permissions.onAdded.addListener(syncPermissions);
    api.permissions.onRemoved.addListener(syncPermissions);
    syncPermissions();
  }
  return { refresh, links };
}
