"use strict";

// Minimal in-memory browser API for running the real extension UI as an online demo.
(() => {
  const local = new Map();
  const session = new Map();
  const storageListeners = new Set();
  const permissionListeners = { added: new Set(), removed: new Set() };
  const grantedPermissions = new Set();
  const grantedOrigins = new Set();
  const clone = value => value === undefined ? undefined : structuredClone(value);

  function area(map) {
    function announce(changes) {
      if (map !== local || !Object.keys(changes).length) return;
      setTimeout(() => {
        for (const listener of storageListeners) {
          try { listener(changes, "local"); } catch {}
        }
      }, 0);
    }
    return {
      async get(keys) {
        if (keys == null) return Object.fromEntries([...map].map(([key, value]) => [key, clone(value)]));
        if (typeof keys === "string") keys = [keys];
        const result = {};
        if (Array.isArray(keys)) {
          for (const key of keys) if (map.has(key)) result[key] = clone(map.get(key));
        } else if (keys && typeof keys === "object") {
          for (const [key, fallback] of Object.entries(keys)) {
            result[key] = map.has(key) ? clone(map.get(key)) : clone(fallback);
          }
        }
        return result;
      },
      async set(values) {
        const changes = {};
        for (const [key, value] of Object.entries(values)) {
          const oldValue = map.has(key) ? clone(map.get(key)) : undefined;
          map.set(key, clone(value));
          changes[key] = { oldValue, newValue: clone(value) };
        }
        announce(changes);
      },
      async remove(keys) {
        keys = Array.isArray(keys) ? keys : [keys];
        const changes = {};
        for (const key of keys) {
          if (!map.has(key)) continue;
          changes[key] = { oldValue: clone(map.get(key)) };
          map.delete(key);
        }
        announce(changes);
      },
    };
  }

  function event(listeners) {
    return {
      addListener(listener) { listeners.add(listener); },
      removeListener(listener) { listeners.delete(listener); },
      hasListener(listener) { return listeners.has(listener); },
    };
  }

  function open(url) {
    if (!url) return;
    try { window.open(url, "_blank", "noopener"); } catch {}
  }

  const tabs = {
    async query() { return []; },
    async update() { return {}; },
    async create({ url }) { open(url); return { id: Math.floor(Math.random() * 1e6) }; },
    async group() { return 1; },
    onUpdated: event(new Set()),
  };
  const windows = {
    async create({ url }) {
      for (const value of Array.isArray(url) ? url : [url]) open(value);
      return {};
    },
    async update() { return {}; },
  };
  const tabGroups = { async update() { return {}; } };
  const bookmarks = {
    async search() { return []; },
    async getTree() { return [{ id: "0", children: [{ id: "1", title: "Панель закладок", children: [] }] }]; },
  };
  const history = { async search() { return []; }, async getVisits() { return []; } };

  const api = {
    storage: {
      local: area(local),
      session: area(session),
      onChanged: event(storageListeners),
    },
    permissions: {
      async request({ permissions = [], origins = [] } = {}) {
        if (origins.length) return false;
        const added = permissions.filter(name => !grantedPermissions.has(name));
        for (const name of permissions) grantedPermissions.add(name);
        if (added.length) setTimeout(() => {
          for (const listener of permissionListeners.added) {
            try { listener({ permissions: added, origins: [] }); } catch {}
          }
        }, 0);
        return true;
      },
      async remove({ permissions = [], origins = [] } = {}) {
        const removed = permissions.filter(name => grantedPermissions.delete(name));
        for (const origin of origins) grantedOrigins.delete(origin);
        if (removed.length) setTimeout(() => {
          for (const listener of permissionListeners.removed) {
            try { listener({ permissions: removed, origins: [] }); } catch {}
          }
        }, 0);
        return true;
      },
      async contains({ permissions = [], origins = [] } = {}) {
        return permissions.every(name => grantedPermissions.has(name)) &&
          origins.every(origin => grantedOrigins.has(origin));
      },
      async getAll() {
        return { permissions: [...grantedPermissions], origins: [...grantedOrigins] };
      },
      onAdded: event(permissionListeners.added),
      onRemoved: event(permissionListeners.removed),
    },
    tabs,
    windows,
    tabGroups,
    search: {
      async query({ text }) {
        open("https://www.google.com/search?q=" + encodeURIComponent(text));
      },
    },
  };
  Object.defineProperty(api, "bookmarks", {
    get() { return grantedPermissions.has("bookmarks") ? bookmarks : undefined; },
  });
  Object.defineProperty(api, "history", {
    get() { return grantedPermissions.has("history") ? history : undefined; },
  });

  try { globalThis.browser = api; }
  catch { globalThis.chrome = api; }
  if (globalThis.browser !== api) globalThis.chrome = api;

  // In the embedded demo a normal link would replace the app inside the iframe.
  if (window.top !== window) {
    document.addEventListener("click", click => {
      const link = click.target.closest?.("#tiles a, #folder-tiles a");
      if (!link || link.target) return;
      link.target = "_blank";
      link.rel = "noopener";
    }, true);
  } else {
    const back = document.createElement("a");
    back.href = "../";
    back.className = "button subtle";
    back.textContent = "← Tablo";
    back.title = "На сайт Tablo";
    back.style.cssText = "position:fixed;top:42px;left:10px;z-index:40;text-decoration:none;color:var(--muted)";
    document.body.append(back);
  }
})();
