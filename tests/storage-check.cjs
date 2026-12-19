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
  for (let i=0;i<20;i++) assert.equal(await b.undoLastChange(),true);
  assert.equal(await b.undoLastChange(),false);
  assert.equal(store["tablo.current"].board.index,3);
  for (let i=0;i<20;i++) assert.equal(await b.redoLastChange(),true);
  assert.equal(store["tablo.current"].board.index,23);
  assert.ok(store["tablo.current"].past.every(x=>!x.past && !x.future));
  await b.update(x=>{
    x.groups=[{id:"src"},{id:"dst"},{id:"empty"}];
    x.order=["src","dst","empty"];
    x.positions=[["src",2,3],["dst",4,5]];
    x.tiles=[{id:"one",group:"src"},{id:"two",group:"src"}];
  });
  const current=()=>store["tablo.current"].board;
  await b.update(x=>{x.tiles[0].group="dst"});
  assert.equal(current().groups.length,3);
  await b.update(x=>{x.tiles[1].group="dst"});
  assert.deepEqual(current().groups.map(g=>g.id),["dst","empty"]);
  assert.deepEqual(current().order,["dst","empty"]);
  assert.deepEqual(current().positions,[["dst",4,5]]);
  assert.equal(await b.undoLastChange(),true);
  assert.equal(current().tiles[1].group,"src");
  assert.deepEqual(current().positions[0],["src",2,3]);
  assert.equal(await b.redoLastChange(),true);
  assert.equal(current().groups.length,2);
  await b.update(x=>{x.prefs.autoRemoveEmptyFolders=false});
  await b.update(x=>{x.tiles=[]});
  assert.equal(current().groups.length,2);
  await b.undoLastChange();
  await b.update(x=>{x.prefs.autoRemoveEmptyFolders=true});
  await b.update(x=>{x.tiles=[]});
  assert.deepEqual(current().groups.map(g=>g.id),["empty"]);
  console.log("PASS empty folder cleanup, moves, deletion, opt-out, undo and redo");
  const dissolve = Function("siteUrl",fs.readFileSync("extension/folders.js","utf8")+"\nreturn dissolveFolders")(url=>new URL(url).href);
  for (const autoRemoveEmptyFolders of [false,true]) {
    await b.update(x=>{
      x.prefs.autoRemoveEmptyFolders=autoRemoveEmptyFolders;
      x.groups=["a","b","empty"].map(id=>({id,name:id}));
      x.order=["a","home","empty","b"];
      x.positions=[["a",0,1],["home",2,3],["empty",4,5]];
      x.tiles=["home","one","two","three"].map((id,i)=>({
        id,group:["","a","b","a"][i],url:"https://"+id+".example",icon:id
      }));
    });
    const original=structuredClone(current());
    for (const selection of [["a","empty"],["a","b","empty"]]) {
      assert.equal(await b.update(x=>dissolve(x,new Set(selection))),true);
      assert.deepEqual(current().order,["one","three","home",selection.includes("b")?"two":"b"]);
      assert.deepEqual(current().positions,[["home",2,3]]);
      assert.deepEqual(current().groups,original.groups.filter(g=>!selection.includes(g.id)));
      assert.deepEqual(current().tiles,original.tiles.map(t=>selection.includes(t.group)?{...t,group:""}:t));
      assert.equal(await b.undoLastChange(),true);
      assert.deepEqual(current(),original);
    }
    for (const conflict of ["home","one"]) {
      const data=structuredClone(original);
      data.tiles[2].url="https://"+conflict+".example/";
      const before=structuredClone(data);
      assert.throws(()=>dissolve(data,new Set(["a","b"])),/повторяется адрес/);
      assert.deepEqual(data,before);
    }
    assert.throws(()=>dissolve(original,new Set(["a","missing"])),/Список папок/);
  }
  console.log("PASS multi-folder dissolve, empty folders, metadata, conflicts and single undo");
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
