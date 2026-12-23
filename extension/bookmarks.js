"use strict";

const bookmarksApi = globalThis.browser ?? globalThis.chrome;

// The browser's own "show bookmarks bar on new tab" preference is not exposed
// to extensions, so Tablo has its own switch and reads the Bookmarks bar folder.
const bookmarksBar = (() => {
  const bar = document.getElementById("bookmarks-bar");
  const toggle = document.getElementById("bookmarks-bar-toggle");
  const hasFavicon = bookmarksApi?.runtime?.getManifest?.()?.permissions?.includes("favicon") === true;
  let menu, trigger, request = 0, watching = false;

  const blocked = url => /^(?:javascript|data|vbscript):/i.test(url);

  function label(text) {
    const span = document.createElement("span");
    span.className = "bookmark-label";
    span.textContent = text;
    return span;
  }

  function link(item) {
    const node = document.createElement("a");
    node.className = "bookmark";
    node.href = item.url;
    node.title = item.title || item.url;
    if (board.prefs.newTab) {
      node.target = "_blank";
      node.rel = "noopener";
    }
    if (hasFavicon) {
      const icon = new URL(bookmarksApi.runtime.getURL("_favicon/"));
      icon.searchParams.set("pageUrl", item.url);
      icon.searchParams.set("size", "32");
      const image = document.createElement("img");
      image.src = icon.href;
      image.width = 16;
      image.height = 16;
      image.alt = "";
      image.draggable = false;
      image.addEventListener("error", () => image.remove());
      node.append(image);
    }
    node.append(label(item.title || item.url));
    return node;
  }

  function fill(container, nodes) {
    for (const item of nodes || []) {
      if (item.url) {
        if (!blocked(item.url)) container.append(link(item));
      } else if (item.children?.length) {
        const group = document.createElement("details");
        group.className = "bookmark-subfolder";
        const summary = document.createElement("summary");
        summary.textContent = item.title;
        const list = document.createElement("div");
        fill(list, item.children);
        group.append(summary, list);
        container.append(group);
      }
    }
  }

  function closeMenu() {
    if (!menu) return;
    menu.hidePopover();
    menu.remove();
    menu = null;
    trigger?.setAttribute("aria-expanded", "false");
    trigger = null;
  }

  function openMenu(node, item) {
    const same = trigger === node;
    closeMenu();
    if (same) return;
    trigger = node;
    node.setAttribute("aria-expanded", "true");
    menu = document.createElement("div");
    menu.className = "bookmark-menu";
    menu.popover = "manual";
    fill(menu, item.children);
    if (!menu.childElementCount) {
      const empty = document.createElement("p");
      empty.className = "bookmark-empty";
      empty.textContent = "Папка пуста";
      menu.append(empty);
    }
    menu.addEventListener("click", event => { if (event.target.closest?.("a")) closeMenu(); });
    document.body.append(menu);
    menu.showPopover();
    const rect = node.getBoundingClientRect();
    menu.style.left = Math.max(6, Math.min(rect.left, innerWidth - menu.offsetWidth - 6)) + "px";
    menu.style.top = Math.round(rect.bottom + 4) + "px";
  }

  function draw(folder) {
    closeMenu();
    const items = [];
    for (const item of folder.children || []) {
      if (item.url) {
        if (!blocked(item.url)) items.push(link(item));
      } else if (item.children) {
        const node = document.createElement("button");
        node.type = "button";
        node.className = "bookmark-folder";
        node.setAttribute("aria-haspopup", "true");
        node.setAttribute("aria-expanded", "false");
        const glyph = document.createElement("span");
        glyph.setAttribute("aria-hidden", "true");
        drawIcon(glyph, "folder");
        node.append(glyph, label(item.title || "Папка"));
        node.addEventListener("click", () => openMenu(node, item));
        items.push(node);
      }
    }
    bar.replaceChildren(...items);
    bar.hidden = !items.length;
  }

  function watch() {
    if (watching || !bookmarksApi?.bookmarks) return;
    watching = true;
    for (const name of ["onCreated", "onRemoved", "onChanged", "onMoved", "onChildrenReordered", "onImportEnded"]) {
      bookmarksApi.bookmarks[name]?.addListener(() => { sync(); });
    }
  }

  async function sync() {
    const enabled = !!board.prefs.bookmarksBar && !!bookmarksApi?.bookmarks;
    if (toggle) toggle.checked = enabled;
    if (!enabled) {
      closeMenu();
      bar.replaceChildren();
      bar.hidden = true;
      return;
    }
    watch();
    const id = ++request;
    let tree;
    try {
      tree = await bookmarksApi.bookmarks.getTree();
    } catch {
      bar.replaceChildren();
      bar.hidden = true;
      return;
    }
    if (id !== request) return;
    const roots = tree?.[0]?.children || [];
    const folder = roots.find(node => node.id === "1" || node.id === "toolbar_____") ?? roots[0];
    if (folder) draw(folder);
    else {
      bar.replaceChildren();
      bar.hidden = true;
    }
  }

  document.addEventListener("pointerdown", event => {
    if (menu && !menu.contains(event.target) && !event.target.closest?.(".bookmark-folder")) closeMenu();
  }, true);
  document.addEventListener("keydown", event => {
    if (event.key !== "Escape" || !menu || event.isComposing) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    const current = trigger;
    closeMenu();
    current?.focus();
  }, true);
  const refresh = () => { if (board?.prefs?.bookmarksBar) syncAppearance(); };
  bookmarksApi?.permissions?.onAdded?.addListener(refresh);
  bookmarksApi?.permissions?.onRemoved?.addListener(refresh);

  return { sync };
})();
