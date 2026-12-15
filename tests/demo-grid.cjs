const fs=require("node:fs"),assert=require("node:assert/strict");
const read=path=>fs.readFileSync(path,"utf8");
const names=["clampCell","folderSize","shape","packCells","positionsOf","moveOnGrid"];
const source=(path,name)=>String(new Function(read(path)+";return "+name)());
for(const name of names){
 const demo=source("docs/grid.js",name),extension=source("extension/organizer.js",name);
 assert.equal(demo,extension,"Функция "+name+" разошлась в docs/grid.js и extension/organizer.js");
}
console.log("PASS demo grid matches organizer: "+names.join(", "));
