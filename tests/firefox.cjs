const fs = require("node:fs"), vm = require("node:vm"), assert = require("node:assert/strict");

// Firefox resolves promises only on the browser namespace. The fallback runs
// once in each script and must be the only reference to chrome.
for (const file of fs.readdirSync("extension").filter(name => name.endsWith(".js"))) {
  const code = fs.readFileSync("extension/" + file, "utf8").replaceAll("globalThis.browser ?? globalThis.chrome", "");
  assert.ok(!/\bchrome\s*(?:\.|\?\.)|globalThis\.chrome/.test(code), file + " calls the chrome namespace directly");
}

(async () => {
  const calls = [];
  const browser = {
    permissions: { contains: async options => { calls.push(["contains", options]); return true; } },
    scripting: {
      executeScript: async options => {
        calls.push(["executeScript", options.target]);
        return [{ result: [["https://example.com/logo.png", "brand", "", ""]] }];
      },
    },
    action: { onClicked: { addListener(fn) { this.listener = fn; } } },
    tabs: { onUpdated: { addListener(fn) { this.listener = fn; } } },
    storage: {
      session: { get: async () => ({}), set: async () => {}, remove: async () => {} },
      local: { get: async () => ({}) },
    },
    runtime: { getURL: path => "moz-extension://tablo/" + path },
  };
  const ctx = vm.createContext({
    URL,
    browser,
    get chrome() { throw new Error("chrome namespace must not be used when browser exists"); },
  });
  vm.runInContext(fs.readFileSync("extension/brand.js", "utf8"), ctx);
  vm.runInContext(fs.readFileSync("extension/capture.js", "utf8"), ctx);
  assert.equal(typeof ctx.liveMarks, "function");
  assert.equal(typeof browser.action.onClicked.listener, "function");
  assert.equal(typeof browser.tabs.onUpdated.listener, "function");
  const marks = await ctx.liveMarks({ id: 7, url: "https://example.com/page", favIconUrl: "https://example.com/favicon.ico" });
  assert.deepEqual(Array.from(marks, mark => mark[0]), ["https://example.com/logo.png", "https://example.com/favicon.ico"]);
  assert.equal(calls[0][0], "contains");
  assert.deepEqual(Array.from(calls[0][1].origins), ["https://example.com/*"]);
  assert.equal(calls[1][0], "executeScript");
  assert.equal(calls[1][1].tabId, 7);
  console.log("PASS Firefox browser namespace and background script loading");
})().catch(error => { console.error(error); process.exitCode = 1; });
