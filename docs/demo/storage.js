"use strict";

var api = globalThis.browser ?? globalThis.chrome;

// Keep the portable JSON format separate from the revisioned on-disk envelope.
const currentKey = "tablo.current";
const previousKey = "tablo.previous";
const writeLock = "tablo-write";
let activeRevision;
let undoButton, redoButton;
let recoveryDialog;
let storageReady = false;

function notify(message, undo = false) {
  const notice = $("#notice");
  clearTimeout(noticeTimer);
  const target = document.activeElement?.closest("dialog:modal") ?? document.querySelector("dialog:modal") ?? document.body;
  target.append(notice);
  notice.textContent = message;
  if (undo && undoButton && !undoButton.disabled) {
    const revision = activeRevision;
    notice.append(" ", button("Отменить", "notice-action", () => undoLastChange(revision)));
  }
  notice.hidden = false;
  noticeTimer = setTimeout(() => { notice.hidden = true; }, undo ? 8000 : 3600);
}

function decodeSnapshot(snapshot) {
  if (snapshot?.schema !== 2 || typeof snapshot.revision !== "string" || !snapshot.revision) {
    throw new Error("Не удалось распознать формат табло.");
  }
  return checkedBackup(snapshot.board);
}

function showSnapshot(current, previous) {
  if (current.revision === activeRevision && storageReady) return;
  board = decodeSnapshot(current);
  activeRevision = current.revision;
  undoButton.disabled = !previous;
  redoButton.disabled = !current.future?.length;
  storageReady = true;
  recoveryDialog?.close();
  recoveryDialog?.remove();
  recoveryDialog = null;
  render();
}

// All writers, including migration and recovery, use one same-origin Web Lock.
// Keep both generations in one set() so a failed write preserves the last good copy.
async function commit(candidate, previous, past = [], future = []) {
  const stored = await tileMedia.externalize(checkedBackup(candidate));
  const current = { schema: 2, revision: crypto.randomUUID(), board: stored };
  decodeSnapshot(current);
  // Keep the immediate backup independently recoverable and never nest stacks.
  const snapshot = item => ({ schema: 2, revision: item.revision, board: item.board });
  previous = previous ? snapshot(previous) : null;
  current.past = past.slice(-19).map(snapshot);
  current.future = future.slice(-20).map(snapshot);
  while (true) {
    try {
      await api.storage.local.set({ [currentKey]: current, [previousKey]: previous });
      break;
    } catch (error) {
      if (!/quota/i.test(error.message) || !(current.past.length || current.future.length)) throw error;
      (current.past.length ? current.past : current.future).shift();
    }
  }
  showSnapshot(current, previous);
  try {
    await tileMedia.prune([stored, previous?.board, ...current.past.map(x => x.board), ...current.future.map(x => x.board)].filter(Boolean));
  } catch {
    // Cleanup can be retried on the next commit. The board is already saved.
  }
}

async function changeBoard(transform, expectedRevision, preserveUndo=false, direction="") {
  if (!storageReady) return false;
  try {
    return await navigator.locks.request(writeLock, async () => {
      const state = await api.storage.local.get([currentKey, previousKey]);
      const current = state[currentKey];
      const latest = decodeSnapshot(current);
      if (expectedRevision && current.revision !== expectedRevision) {
        showSnapshot(current, state[previousKey]);
        throw new Error("Табло уже изменилось в другой вкладке. Проверь изменения и повтори действие.");
      }
      const past = [...(current.past || [])];
      const future = [...(current.future || [])];
      const previous = state[previousKey];
      if (direction === "undo") {
        if (!previous) return false;
        await commit(decodeSnapshot(previous), past.pop(), past, [...future, current]);
        return true;
      }
      if (direction === "redo" && !future.length) return false;
      const candidate = direction === "redo" ? decodeSnapshot(future.pop()) : transform(latest, previous);
      if (!candidate) return false;
      if (!expectedRevision && !direction) {
        const ids = new Set([...current.board.tiles, ...(current.board.groups || [])].map(x => x.id));
        const now = Date.now();
        for (const item of [...candidate.tiles, ...(candidate.groups || [])]) {
          if (!ids.has(item.id)) item.added = now;
        }
      }
      if (preserveUndo) await commit(candidate, previous, past, future);
      else await commit(candidate, current, previous ? [...past, previous] : past, direction ? future : []);
      return true;
    });
  } catch (error) {
    applyTheme();
    syncAppearance();
    notify(error.message || "Не удалось сохранить табло.");
    return false;
  }
}

function update(edit, preserveUndo=false, expectedRevision) {
  return changeBoard(latest => {
    // Only prune folders emptied by this edit. Keep intentionally empty folders.
    const emptied = new Set(latest.tiles.map(tile => tile.group).filter(Boolean));
    if (edit(latest) === false) return null;
    if (latest.prefs.autoRemoveEmptyFolders !== false && emptied.size) {
      for (const tile of latest.tiles) emptied.delete(tile.group);
      if (emptied.size) {
        latest.groups = latest.groups.filter(group => !emptied.has(group.id));
        latest.order = latest.order.filter(id => !emptied.has(id));
        latest.positions = latest.positions.filter(([id]) => !emptied.has(id));
      }
    }
    return latest;
  }, expectedRevision, preserveUndo);
}

function save(next) {
  return changeBoard(() => next, activeRevision);
}

async function undoLastChange(revision = activeRevision) {
  if (!storageReady || undoButton.disabled) return false;
  const restored = await changeBoard(null, revision, false, "undo");
  if (restored) notify("Восстановлена предыдущая версия табло.");
  return restored;
}

async function redoLastChange() {
  if (!storageReady || redoButton.disabled) return false;
  const restored = await changeBoard(null, activeRevision, false, "redo");
  if (restored) notify("Изменение повторено.");
  return restored;
}

function downloadDamagedData(raw) {
  const content = typeof raw === "string" ? raw : JSON.stringify(raw);
  const url = URL.createObjectURL(new Blob([content], { type: "application/json" }));
  const link = element("a");
  link.href = url;
  link.download = "tablo-recovery.json";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// A bad record is never replaced with the demo board after a read failure.
function offerRecovery(state, legacy) {
  storageReady = false;
  recoveryDialog?.remove();
  recoveryDialog = element("dialog");
  recoveryDialog.setAttribute("aria-label", "Восстановление табло");
  recoveryDialog.addEventListener("cancel", event => event.preventDefault());
  const actions = element("div", "settings-section");
  const status = element("p", "error");
  status.setAttribute("role", "alert");
  recoveryDialog.append(
    element("h2", "", "Восстановление табло"),
    element("p", "", "Данные не удалось прочитать. Скачай исходные данные перед восстановлением."),
    actions, status,
  );
  const raw = state[currentKey] ?? legacy ?? state[previousKey];
  if (raw != null) actions.append(button("Скачать исходные данные", "button", () => downloadDamagedData(raw)));

  async function restore(candidate) {
    if (!confirm("Заменить повреждённые данные выбранной копией?")) return;
    try {
      await navigator.locks.request(writeLock, async () => {
        const latest = await api.storage.local.get([currentKey, previousKey]);
        if (JSON.stringify(latest) !== JSON.stringify(state)) {
          throw new Error("Данные изменились в другой вкладке. Перезагрузи страницу.");
        }
        await commit(candidate, null);
      });
    } catch (error) {
      status.textContent = error.message;
    }
  }

  if (state[previousKey]) {
    try {
      const previous = decodeSnapshot(state[previousKey]);
      actions.append(button("Восстановить предыдущую версию", "button primary", () => restore(previous)));
    } catch {
      status.textContent = "Предыдущая версия также повреждена.";
    }
  }
  const input = element("input");
  input.type = "file";
  input.accept = ".json,application/json";
  input.hidden = true;
  input.onchange = async () => {
    const file = input.files[0];
    if (!file) return;
    input.value = "";
    try {
      const data = tileMedia.validateImport(checkedBackup(JSON.parse(await file.text())));
      await restore(data);
    } catch (error) {
      status.textContent = error.message;
    }
  };
  actions.append(input, button("Восстановить из JSON", "button", () => input.click()),
    button("Начать заново", "button danger", () => restore(starterBoard())),
    button("Повторить чтение", "button", () => location.reload()));
  document.body.append(recoveryDialog);
  recoveryDialog.showModal();
}

async function loadStorageState() {
  const state = await api.storage.local.get([currentKey, previousKey]);
  if (currentKey in state || previousKey in state) {
    try {
      decodeSnapshot(state[currentKey]);
    } catch {
      offerRecovery(state);
      return;
    }
    showSnapshot(state[currentKey], state[previousKey]);
    return;
  }
  const legacy = localStorage.getItem(storageKey);
  let initial;
  try {
    initial = legacy === null ? starterBoard() : checkedBackup(JSON.parse(legacy));
  } catch {
    offerRecovery(state, legacy);
    return;
  }
  await commit(initial, null);
}

async function startBoardStorage() {
  document.addEventListener("close", event => {
    const notice = $("#notice");
    if (notice.parentNode === event.target) {
      const parent = document.querySelector("dialog:modal") ?? document.body;
      parent.append(notice);
    }
  }, true);
  const settingAction = (label, iconName, action) => {
    const node = button(label, "button setting-action", action);
    node.textContent = "";
    const content = element("span", "setting-action-label");
    const mark = element("span", "icon");
    mark.setAttribute("aria-hidden", "true");
    if (typeof drawIcon === "function") drawIcon(mark, iconName);
    content.append(mark, label);
    node.append(content);
    return node;
  };
  undoButton = settingAction("Вернуть предыдущую версию табло", "arrow-back-up", () => undoLastChange());
  undoButton.disabled = true;
  redoButton = settingAction("Повторить изменение", "arrow-forward-up", () => redoLastChange());
  redoButton.disabled = true;
  $("#backup").after(undoButton, redoButton);
  try {
    api.storage.onChanged.addListener((changes, area) => {
      if (area !== "local" || !(currentKey in changes)) return;
      if (changes[currentKey].newValue?.revision === activeRevision && storageReady) return;
      navigator.locks.request(writeLock, loadStorageState).catch(() => notify("Не удалось обновить табло. Перезагрузи вкладку."));
    });
    await navigator.locks.request(writeLock, loadStorageState);
  } catch {
    notify("Не удалось открыть хранилище расширения. Перезагрузи вкладку.");
    return;
  }
  if (storageReady) {
    try {
      await tileMedia.acceptCapture();
    } catch {
      notify("Не удалось открыть сохранённую страницу.");
    }
  }
}
