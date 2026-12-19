"use strict";

var api = globalThis.browser ?? globalThis.chrome;

function domainKey(url) {
  return url.hostname.replace(/\.$/, "").replace(/^www\./, "");
}

function knownDomains(data) {
  return new Set(data.tiles.map(tile => domainKey(new URL(tile.url))));
}

async function popularDomains(historyApi, excluded, signal, progress) {
  const endTime = Date.now();
  const startTime = endTime - 30 * 86400000;
  let maxResults = 10000;
  let pages;
  do {
    signal.throwIfAborted();
    pages = await historyApi.search({ text: "", startTime, endTime, maxResults });
    if (pages.length < maxResults) break;
    maxResults *= 2;
  } while (true);

  const domains = new Map();
  let cursor = 0;
  let done = 0;
  async function collect() {
    while (cursor < pages.length) {
      signal.throwIfAborted();
      const page = pages[cursor++];
      if (++done % 200 === 0) progress(done, pages.length);
      if (!page.url || !/^https?:\/\//i.test(page.url)) continue;
      let url;
      try { url = new URL(page.url); } catch { continue; }
      const key = domainKey(url);
      if (!key || url.username || url.password || excluded.has(key)) continue;
      // visitCount includes older visits. Count only events in this snapshot.
      const visits = await historyApi.getVisits({ url: page.url });
      let count = 0;
      let last = 0;
      for (const visit of visits) {
        if (!(visit.visitTime >= startTime && visit.visitTime <= endTime)) continue;
        if (["auto_subframe", "manual_subframe", "reload"].includes(visit.transition)) continue;
        count++;
        last = Math.max(last, visit.visitTime);
      }
      if (!count) continue;
      const item = domains.get(key) ?? { key, count: 0, last: 0, origins: new Map() };
      item.count += count;
      item.last = Math.max(item.last, last);
      item.origins.set(url.origin, (item.origins.get(url.origin) ?? 0) + count);
      domains.set(key, item);
    }
  }
  await Promise.all(Array.from({ length: 8 }, collect));
  signal.throwIfAborted();
  return [...domains.values()].sort((a, b) => b.count - a.count || b.last - a.last || a.key.localeCompare(b.key))
    .slice(0, 50).map(({ key, count, origins }) => {
      const [origin] = [...origins].sort(([a, x], [b, y]) => y - x || b.localeCompare(a))[0];
      return { key, count, url: origin + "/" };
    });
}

function setupPopular() {
  const dialog = $("#popular");
  const list = $("#popular-list");
  const status = $("#popular-status");
  const toggle = $("#popular-toggle");
  const add = $("#popular-add");
  const options = $("#popular-options");
  let controller;
  let choices = [];
  let saving = false;

  function refresh() {
    const total = choices.filter(row => row.input.checked).length;
    add.textContent = total ? "Добавить (" + total + ")" : "Добавить";
    add.disabled = !total || saving;
    toggle.textContent = total === choices.length ? "Снять выбор" : "Выбрать все";
  }

  toggle.onclick = () => {
    const checked = choices.some(row => !row.input.checked);
    for (const row of choices) row.input.checked = checked;
    refresh();
  };
  list.onchange = refresh;
  dialog.onclose = () => {
    controller?.abort();
    choices = [];
    list.replaceChildren();
  };
  $("#import-popular").onclick = async () => {
    controller?.abort();
    controller = new AbortController();
    const { signal } = controller;
    options.hidden = true;
    status.textContent = "Анализируем историю браузера…";
    dialog.showModal();
    try {
      const hadAccess = Boolean(api.history);
      const allowed = hadAccess || await api.permissions.request({ permissions: ["history"] });
      if (allowed && !hadAccess) await api.storage.local.set({ searchHistory: false });
      if (signal.aborted) return;
      if (!allowed) {
        status.textContent = "Для подбора сайтов нужен доступ к истории браузера.";
        return;
      }
      const items = await popularDomains(api.history, knownDomains(board), signal, (done, total) => {
        if (!signal.aborted) status.textContent = "Проверяем страницы · " + done + " из " + total;
      });
      if (signal.aborted) return;
      if (!items.length) {
        status.textContent = "В истории за этот период нет новых сайтов.";
        return;
      }
      choices = items.map((item, index) => {
        const label = element("label");
        const input = element("input");
        input.type = "checkbox";
        input.checked = index < 12;
        label.title = item.url;
        label.append(input, element("span", "", item.key), element("small", "", item.count.toLocaleString("ru")));
        list.append(label);
        return { input, item };
      });
      status.textContent = "Доменов в подборке — " + choices.length;
      options.hidden = false;
      refresh();
    } catch {
      if (!signal.aborted) {
        controller.abort();
        status.textContent = "Не удалось прочитать историю браузера. Проверь доступ и повтори попытку.";
      }
    }
  };

  add.onclick = async () => {
    if (saving) return;
    saving = true;
    refresh();
    const selected = choices.filter(row => row.input.checked);
    const hd = $("#popular-hd").checked;
    const icons = hd ? await collectArtwork(selected.map(row => row.item), true) : new Map();
    let count = 0, enhanced = 0;
    const saved = await update(next => {
      const existing = knownDomains(next);
      for (const { item } of selected) {
        if (existing.has(item.key)) continue;
        const id = crypto.randomUUID();
        const tile = { id, title: item.key.slice(0, 80), url: item.url, group: "", sample: false };
        const icon = icons.get(new URL(item.url).origin);
        if (icon) {
          tile.icon = icon;
          tile.autoIcon = true;
          enhanced++;
        }
        next.tiles.push(tile);
        next.order.push(id);
        existing.add(item.key);
        count++;
      }
      return count > 0;
    });
    saving = false;
    refresh();
    if (!saved) {
      if (!count) status.textContent = "Все выбранные сайты уже есть на табло.";
      return;
    }
    if (dialog.open) {
      dialog.close();
      ui.settings.close();
      ui.query.value = "";
      if (focusMode) toggleFocus();
      else render(false);
    }
    notify("Добавлено сайтов: " + count + (hd ? " · Значков: " + enhanced : ""), true);
  };
}
