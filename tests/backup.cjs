const fs=require("fs"),vm=require("vm"),assert=require("node:assert/strict");
const read=f=>fs.readFileSync("extension/"+f+".js","utf8");
const {folderSize,cleanPositions}=new Function(read("organizer")+";return {folderSize,cleanPositions}")();
const engine={options:[{value:"chrome"},{value:"local"}]};
const ctx=vm.createContext({
  URL,themes:["system","light","dark"],folderSize,cleanPositions,
  tileMedia:{reference:value=>typeof value==="string"?value:"",fields:()=>({})},
  $:selector=>selector==="#engine"?engine:{options:[]},
  document:{querySelector:()=>engine},
});
const tablo=read("tablo");
vm.runInContext(tablo.slice(tablo.indexOf("function siteUrl"),tablo.indexOf("let board = starterBoard"))+
  ";this.api={siteUrl,preferences,checkedBackup}",ctx);
const api=ctx.api;
const plain=value=>JSON.parse(JSON.stringify(value));
const defaults={photo:"",wall:"mist",layout:"adaptive",folderNames:true,autoRemoveEmptyFolders:true,pattern:"mix",columns:"auto",clock:true,motion:true,newTab:false,bookmarksBar:false,engine:"chrome"};
const valid=()=>({
  version:1,theme:"system",
  prefs:{wall:"sea",layout:"fixed",columns:"8",engine:"local",pattern:"gradient",clock:false,motion:false,newTab:true,folderNames:false},
  groups:[{id:"f1",name:"  Почта  ",size:"2x2",showName:false,color:"Мята"}],
  tiles:[
    {id:"t1",title:"  Example  ",url:"example.com",group:""},
    {id:"t2",title:"Mail",url:"https://mail.ru/path",group:"f1"},
  ],
  order:["foreign","f1"],
});
const board=api.checkedBackup(valid());
assert.equal(board.version,1);
assert.deepEqual(plain(board.groups),[{id:"f1",name:"Почта",size:"2x2",showName:false,color:"Мята",sample:false}]);
assert.deepEqual(plain(board.tiles),[
  {id:"t1",title:"Example",url:"https://example.com/",group:"",sample:false},
  {id:"t2",title:"Mail",url:"https://mail.ru/path",group:"f1",sample:false},
]);
assert.deepEqual(plain(board.order),["f1","t1"]);
assert.deepEqual(plain(board.prefs),{photo:"",wall:"sea",layout:"fixed",folderNames:false,autoRemoveEmptyFolders:true,pattern:"gradient",columns:"8",clock:false,motion:false,newTab:true,bookmarksBar:false,engine:"local"});
const nullPrefs=valid();
nullPrefs.prefs={autoRemoveEmptyFolders:false};
assert.equal(api.checkedBackup(nullPrefs).prefs.autoRemoveEmptyFolders,false);
nullPrefs.prefs=null;
assert.deepEqual(plain(api.checkedBackup(nullPrefs).prefs),defaults);
assert.deepEqual(plain(api.preferences(null)),defaults);
assert.deepEqual(plain(api.preferences("bad")),defaults);
const rejects=(mutate,pattern)=>{const data=valid();mutate(data);assert.throws(()=>api.checkedBackup(data),pattern);};
rejects(data=>{data.version=2;},/Выбери JSON/);
rejects(data=>{data.theme="neon";},/Выбери JSON/);
rejects(data=>{data.tiles.push({id:"t1",title:"Другой",url:"https://other.test",group:""});},/повреждённые записи/);
rejects(data=>{data.groups.push({id:"f1",name:"Дубль"});},/повреждённые записи/);
rejects(data=>{data.tiles[0].group="missing";},/некорректная ссылка/);
rejects(data=>{data.groups[0].name="   ";},/некорректная группа/);
rejects(data=>{data.tiles[0].url="javascript:alert(1)";},/Укажи адрес сайта/);
rejects(data=>{data.tiles[0].url="ftp://x";},/Укажи адрес сайта/);
assert.equal(api.siteUrl("example.com"),"https://example.com/");
assert.equal(api.siteUrl("localhost:3000"),"https://localhost:3000/");
assert.equal(api.siteUrl("  https://example.com/path  "),"https://example.com/path");
assert.throws(()=>api.siteUrl("javascript:alert(1)"),/Укажи адрес сайта/);
assert.throws(()=>api.siteUrl("ftp://x"),/Укажи адрес сайта/);
assert.throws(()=>api.siteUrl("https://user:pass@x"),/Укажи HTTP-адрес/);
console.log("PASS backup normalization, defaults, rejections, siteUrl");
for(const size of ["2x1","2x2","4x4","2x0"]) {
  const board=valid();
  board.tiles[0].size=size;
  assert.equal(api.checkedBackup(board).tiles[0].size,["2x1","2x2"].includes(size)?size:undefined);
}
