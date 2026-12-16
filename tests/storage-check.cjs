const fs = require("node:fs");
const vm = require("node:vm");
const assert = require("node:assert/strict");
const code = fs.readFileSync("extension/storage.js","utf8");
const store = {};
let failures = false;
let lock = Promise.resolve();
const locked = (name, work) => {
  assert.equal(name,"tablo-write");
  const task = lock.then(work);
  lock = task.catch(()=>{});
  return task;
};
const db = {
  async set(data) {
    if (failures) throw new Error("quota");
    Object.assign(store, structuredClone(data));
  },
  async get() { return structuredClone(store); }
};
let legacy = JSON.stringify({version:1,theme:"light",tiles:[{id:"old"}],groups:[],prefs:{photo:"data:image/jpeg;base64,abc"}});
const mockNode = () => ({append(){},after(){},addEventListener(){},showModal(){},close(){},remove(){},setAttribute(){}});
function tab() {
  const ui=mockNode();
  const context = {
    document:{body:ui,querySelector:()=>null,addEventListener(){}},$:()=>ui,element:mockNode,button:mockNode,
    chrome:{storage:{local:db,onChanged:{addListener(){}}}}, navigator:{locks:{request:locked}},
    localStorage:{getItem:key=>legacy},storageKey:"tablo.v1",
    tileMedia:{externalize:async input=>{if(input.prefs.photo)input.prefs.photo="media:1";return input;},prune:async()=>{},acceptCapture:async()=>{}},
    render(){},applyTheme(){},syncAppearance(){},starterBoard:()=>({version:1,prefs:{},tiles:[]}),
    checkedBackup:data=>{if(data.version!==1)throw Error("bad data");return structuredClone(data);},
    board:null,crypto:require("node:crypto"),noticeTimer:null,setTimeout:()=>{},clearTimeout(){},
  };
  vm.createContext(context);
  vm.runInContext(code,context);
  return context;
}
(async()=>{
  const a=tab(), b=tab();
  await Promise.all([a.startBoardStorage(),b.startBoardStorage()]);
  assert.equal(store["tablo.current"].board.prefs.photo,"media:1");
  assert.equal(store["tablo.current"].board.tiles[0].id,"old");
  await Promise.all([a.update(x=>x.tiles.push({id:"a"})),b.update(x=>x.tiles.push({id:"b"}))]);
  assert.equal(store["tablo.current"].board.tiles.map(t=>t.id).join(","),"old,a,b");
  assert.equal(await a.undoLastChange(),false);
  assert.equal(await b.undoLastChange(),true);
  assert.equal(store["tablo.current"].board.tiles.map(t=>t.id).join(","),"old,a");
  assert.equal(await b.undoLastChange(),true);
  assert.equal(await b.undoLastChange(),false);
  assert.equal(await b.redoLastChange(),true);
  assert.equal(await b.redoLastChange(),true);
  assert.equal(store["tablo.current"].board.tiles.map(t=>t.id).join(","),"old,a,b");
  assert.equal(await b.undoLastChange(),true);
  assert.equal(await b.update(x=>{x.theme="system"}),true);
  assert.equal(await b.redoLastChange(),false);
  for (let i=0;i<24;i++) await b.update(x=>{x.index=i});
  assert.equal(store["tablo.current"].past.length,19);
  assert.ok(store["tablo.current"].past.every(x=>!x.past && !x.future));
  failures=true;
  const before=JSON.stringify(store);
  assert.equal(await b.update(x=>{x.theme="dark"}),false);
  assert.equal(JSON.stringify(store),before);
  failures=false;
  store["tablo.current"].board.version=88;
  const c=tab();
  await c.startBoardStorage();
  assert.equal(await c.update(x=>{x.theme="dark"}),false);
  assert.equal(store["tablo.current"].board.version,88);
  delete store["tablo.current"];
  delete store["tablo.previous"];
  legacy="broken";
  const d=tab();
  await d.startBoardStorage();
  assert.equal(await d.update(x=>{x.theme="dark"}),false);
  assert.equal(Object.keys(store).length,0);
  console.log("OK migration, media references, simultaneous edits, stale undo, valid undo, quota failure, malformed snapshot & legacy data");
})().catch(err=>{console.error(err);process.exitCode=1;});
