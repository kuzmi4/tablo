const assert = require("node:assert/strict");
const vm = require("node:vm");
const fs = require("node:fs");

let current, stopped = 0, pending, frame, reads = 0;
function paint() {
  const callback = frame;
  frame = null;
  callback();
}
function node() {
  const handlers = {};
  return {
    addEventListener(type, fn) { handlers[type] = fn; },
    fire(type, event = {}) { handlers[type]?.(event); },
    append(...children) { this.children = children; },
    dataset:{}, style: {setProperty(){}}, classList: {add(){}}, setAttribute(){},
    getBoundingClientRect: () => ({width:80,height:80,left:10,top:10}),
    cloneNode: node, animate: () => ({}),
    showModal() { current = this; }, close() { current = null; }, remove(){}
  };
}
const window = node();
window.stop = () => stopped++;
const document = Object.assign(node(), {
  documentElement:{dataset:{motion:"true"}}, createElement:node, body:node()
});
vm.runInNewContext(fs.readFileSync("extension/launch.js","utf8"), {
  window, document, innerWidth:1200, innerHeight:800,
  requestAnimationFrame(fn){frame=fn; return fn},
  cancelAnimationFrame(id){if (frame===id) frame=null},
  getComputedStyle(){reads++; return {getPropertyValue:()=>""}}, matchMedia:()=>({matches:false}),
  setTimeout(fn,ms){pending={fn,ms};return pending},
  clearTimeout(id){if(id===pending) pending=null}
});
function launch(target="") {
  const link = {target, isConnected:true, hostname:"www.example.org", querySelector:node};
  document.fire("click",{target:{closest:()=>link},button:0});
  return link;
}
launch();
assert.ok(frame && !current && !pending);
assert.equal(reads,0);
window.fire("pagehide");
assert.ok(!frame && !current);
launch().isConnected = false;
paint();
assert.equal(reads,0);
launch("_blank");
paint();
assert.ok(!current);
launch();
paint();
assert.equal(reads,1);
const [host,message,cancel] = current.children[2].children;
assert.match(host.textContent,/example.org/);
const active = current;
window.fire("pointerdown");
window.fire("keydown",{key:"a"});
document.fire("visibilitychange");
assert.equal(pending.ms,4000);
for(let i=0;i<20;i++) {
  const before = message.textContent;
  pending.fn();
  assert.equal(pending.ms,9000);
  assert.notEqual(message.textContent,before);
  assert.equal(current,active);
}
cancel.fire("click",{preventDefault(){}});
assert.ok(!current && !pending);
launch();
paint();
current.fire("cancel",{preventDefault(){}});
assert.ok(!current && !pending);
launch();
paint();
window.fire("pagehide");
assert.ok(!current && !pending);
assert.equal(stopped,2);
console.log("PASS long navigation, waiting messages, cancel, pagehide and new tab");
