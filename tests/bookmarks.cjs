const fs = require("node:fs"), vm = require("node:vm"), assert = require("node:assert/strict");

function node(tag) {
  const handlers = {};
  return {
    tag, children: [], style: {}, hidden: false, textContent: "",
    append(...kids) { this.children.push(...kids); },
    replaceChildren(...kids) { this.children = kids; },
    addEventListener(type, fn) { (handlers[type] ||= []).push(fn); },
    setAttribute(name, value) { this[name] = value; },
    remove() { this.removed = true; },
    contains(target) { return this === target || this.children.some(kid => kid.contains?.(target)); },
    closest() { return null; },
    click() { for (const fn of handlers.click || []) fn({ target: this }); },
    getBoundingClientRect() { return { left: 8, bottom: 30 }; },
    showPopover() { this.open = true; },
    hidePopover() { this.open = false; },
    focus() { this.focused = true; },
    get childElementCount() { return this.children.length; },
    get offsetWidth() { return 200; },
  };
}

const bar = node("nav"), toggle = node("input"), body = node("body");
const tree = [{ id: "0", children: [
  { id: "1", title: "Панель закладок", children: [
    { id: "a", title: "Example", url: "https://example.com/" },
    { id: "bad", title: "Script", url: "javascript:alert(1)" },
    { id: "f", title: "Folder", children: [
      { id: "n", title: "Nested", url: "https://nested.test/" },
      { id: "s", title: "Sub", children: [{ id: "d", title: "Deep", url: "https://deep.test/" }] },
    ] },
  ] },
  { id: "2", title: "Другие", children: [] },
] }];
const listeners = () => ({ addListener() {}, removeListener() {} });
const browser = {
  runtime: { getManifest: () => ({ permissions: [] }) },
  permissions: { onAdded: listeners(), onRemoved: listeners() },
  bookmarks: {
    getTree: async () => tree,
    onCreated: listeners(), onRemoved: listeners(), onChanged: listeners(),
    onMoved: listeners(), onChildrenReordered: listeners(), onImportEnded: listeners(),
  },
};
const context = vm.createContext({
  browser, URL, innerWidth: 1024, drawIcon() {}, syncAppearance() {},
  board: { prefs: { newTab: false, bookmarksBar: true } },
  document: {
    getElementById: id => id === "bookmarks-bar" ? bar : toggle,
    createElement: node,
    createTextNode: text => ({ tag: "#text", textContent: text }),
    addEventListener() {},
    body,
  },
});

(async () => {
  vm.runInContext(fs.readFileSync("extension/bookmarks.js", "utf8") + ";this.bookmarksBar=bookmarksBar", context);
  await context.bookmarksBar.sync();
  assert.equal(bar.hidden, false);
  assert.equal(toggle.checked, true);
  assert.equal(bar.children.length, 2);
  const [first, folder] = bar.children;
  assert.equal(first.tag, "a");
  assert.equal(first.href, "https://example.com/");
  assert.equal(first.children[0].textContent, "Example");
  assert.equal(folder.tag, "button");
  folder.click();
  const menu = body.children[0];
  assert.equal(menu.className, "bookmark-menu");
  assert.equal(menu.open, true);
  assert.equal(menu.children[0].href, "https://nested.test/");
  assert.equal(menu.children[1].tag, "details");
  assert.equal(menu.children[1].children[0].textContent, "Sub");
  assert.equal(menu.children[1].children[1].children[0].href, "https://deep.test/");
  folder.click();
  assert.equal(menu.open, false);
  context.board.prefs.bookmarksBar = false;
  await context.bookmarksBar.sync();
  assert.equal(bar.hidden, true);
  assert.equal(toggle.checked, false);
  console.log("PASS bookmarks bar renders folder tree and hides when disabled");
})();
