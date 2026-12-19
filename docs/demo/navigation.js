"use strict";

document.querySelector("#keys").onclick = () => document.querySelector("#help").showModal();

function moveGridFocus(event, grid) {
  const keys = ["ArrowDown", "ArrowUp", "ArrowLeft", "ArrowRight", "Home", "End"];
  if (!keys.includes(event.key)) return;
  const cards = [...grid.children].filter(card => card.matches(".tile") && card.getClientRects().length);
  if (!cards.length) return;
  const columns = getComputedStyle(grid).gridTemplateColumns.split(" ").length;
  const current = cards.indexOf(event.target.closest(".tile"));
  const steps = { ArrowDown: columns, ArrowUp: -columns, ArrowLeft: -1, ArrowRight: 1 };
  let target = current + (steps[event.key] || 0);
  if (grid.classList.contains("organized") && current >= 0 && event.key.startsWith("Arrow")) {
    const horizontal = ["ArrowLeft","ArrowRight"].includes(event.key);
    const direction = ["ArrowLeft","ArrowUp"].includes(event.key) ? -1 : 1;
    const bounds = node => {
      const r=node.getBoundingClientRect();
      return horizontal ? [r.left,r.right,r.top,r.bottom] : [r.top,r.bottom,r.left,r.right];
    };
    const [start,end,low,high]=bounds(cards[current]);
    let best=Infinity;
    target=current;
    cards.forEach((card,i)=>{
      const [a,b,c,d]=bounds(card);
      const distance=direction>0?a-end:start-b;
      if(distance<0) return;
      const score=distance+Math.max(0,c-high,low-d)*3+Math.abs(c+d-low-high)*.1;
      if(score<best){best=score;target=i;}
    });
  }
  if (current < 0 || event.key === "Home") target = 0;
  if (event.key === "End") target = cards.length - 1;
  const card = cards[Math.max(0, Math.min(target, cards.length - 1))];
  event.preventDefault();
  const control = card.matches("button") ? card : card.querySelector(".group-label, a");
  control?.focus();
}

document.addEventListener("keydown", event => {
  if (event.defaultPrevented || event.isComposing || event.altKey || event.target.closest("input,textarea,select,[contenteditable]")) return;
  const dialog = document.querySelector("dialog:modal");
  if (dialog && (dialog.id !== "folder-dialog" || !dialog.contains(event.target))) return;
  if (event.metaKey || event.ctrlKey) {
    if (event.code === "KeyZ" && !event.repeat) {
      event.preventDefault();
      if (event.shiftKey) redoLastChange();
      else undoLastChange();
    }
    return;
  }
  if (event.key === "?") {
    event.preventDefault();
    document.querySelector("#help").showModal();
    return;
  }
  const grid = dialog ? ui.folderTiles : ui.tiles;
  if (grid.closest("[hidden]")) return;
  if (event.target === document.body || grid.contains(event.target) || dialog) moveGridFocus(event, grid);
});

for (const tab of document.querySelectorAll(".settings-switch button")) {
  tab.onclick = () => {
    document.querySelector(".settings-grid").dataset.page = tab.dataset.page;
    for (const item of tab.parentElement.children) item.setAttribute("aria-pressed", String(item === tab));
  };
}
