const assert = require("node:assert/strict");
const code = require("node:fs").readFileSync("extension/desktop.js","utf8");
const move = Function(code.slice(code.indexOf("  function moveSites"),code.indexOf("  async function transfer"))+";return moveSites")();
const data = {
  tiles:["a","b","c","d"].map((id,i)=>({id,group:i<2?"":"f",url:id,icon:"saved"})),
  groups:[{id:"f"}],order:["a","b","f"]
};
const duplicate = structuredClone(data);
duplicate.tiles[3].url="b";
const before=structuredClone(duplicate);
assert.throws(()=>move(duplicate,["a","b"],"f"),/повторяется/);
assert.deepEqual(duplicate,before);
assert.throws(()=>move(data,["a"],"deleted"),/удалена/);
assert.throws(()=>move(data,["missing"],""),/изменился/);
move(data,["b","a"],"f","d");
assert.deepEqual(data.order,["f"]);
assert.deepEqual(data.tiles.map(t=>t.id),["c","b","a","d"]);
assert(data.tiles.every(t=>t.group==="f" && t.icon==="saved"));
move(data,["a","c"],"");
assert.deepEqual(data.order,["f","a","c"]);
assert.deepEqual(data.tiles.filter(t=>!t.group).map(t=>t.id),["a","c"]);
console.log("PASS multi-site move, order, metadata and atomic conflict rejection");
