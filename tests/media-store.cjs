const fs=require("fs"),vm=require("vm"),assert=require("node:assert/strict");
const data=new Map();
function createTransaction(){
 const tx={error:null,oncomplete:null,onabort:null};
 let pending=0,closed=false;
 const done=()=>{if(closed||pending)return;closed=true;setTimeout(()=>tx.oncomplete?.(),0);};
 const schedule=task=>{
  pending++;
  setTimeout(()=>{
   if(closed)return;
   try{task();}catch(error){tx.error=error;tx.onabort?.();return;}
   pending--;
   done();
  },0);
 };
 const store={
  get(key){const req={};schedule(()=>{req.result=data.get(key);req.onsuccess?.();});return req;},
  add(value,key){const req={};schedule(()=>{data.set(key,value);req.onsuccess?.();});return req;},
  delete(key){const req={};schedule(()=>{data.delete(key);req.onsuccess?.();});return req;},
  openKeyCursor(){
   const req={},keys=[...data.keys()];
   let index=0;
   const step=()=>schedule(()=>{
    if(index>=keys.length){req.result=null;req.onsuccess?.();return;}
    const key=keys[index++];
    req.result={key,continue:step};
    req.onsuccess?.();
   });
   step();
   return req;
  },
 };
 tx.objectStore=()=>store;
 setTimeout(done,0);
 return tx;
}
const indexedDB={
 open(){
  const request={};
  setTimeout(()=>{
   request.result={createObjectStore(){},close(){},transaction(){return createTransaction();}};
   request.onupgradeneeded?.();
   request.onsuccess?.();
  },0);
  return request;
 },
};
const ctx=vm.createContext({
 IntersectionObserver:class{observe(){}unobserve(){}},
 indexedDB,crypto,structuredClone,document:{querySelectorAll:()=>[]},setTimeout,clearTimeout,
});
vm.runInContext(fs.readFileSync("extension/media.js","utf8")+";this.tileMedia=tileMedia;",ctx);
const tileMedia=ctx.tileMedia,icon="data:image/png;base64,AAAA";
(async()=>{
 const input={prefs:{photo:""},tiles:[{id:"a",title:"A",icon}]};
 const stored=await tileMedia.externalize(input);
 const key=stored.tiles[0].icon;
 assert.match(key,/^media:[0-9a-f-]{36}$/);
 assert.equal(input.tiles[0].icon,icon);
 assert.equal(data.get(key),icon);
 const restored=await tileMedia.embed(stored);
 assert.equal(restored.tiles[0].icon,icon);
 assert.equal(stored.tiles[0].icon,key);
 const stale="media:"+crypto.randomUUID();
 data.set(stale,"data:image/png;base64,BBBB");
 await tileMedia.prune([stored]);
 assert.equal(data.has(stale),false);
 assert.equal(data.has(key),true);
 assert.equal(data.get(key),icon);
 assert.throws(()=>tileMedia.validateImport({prefs:{photo:""},tiles:[{id:"a",icon:key}]}),/отсутствуют изображения/);
 const full={prefs:{photo:""},tiles:[{id:"a",icon}]};
 assert.equal(tileMedia.validateImport(full),full);
 await assert.rejects(tileMedia.embed({prefs:{photo:""},tiles:[{id:"a",icon:"media:"+crypto.randomUUID()}]}),/Не удалось прочитать изображение/);
 console.log("PASS media externalize, embed, prune, validateImport, missing image");
})().catch(error=>{console.error(error);process.exit(1);});
