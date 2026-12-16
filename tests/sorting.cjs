const assert = require("node:assert/strict");
const fs = require("node:fs");
const counts = { "tablo.opens.a":4, "tablo.opens.b":2, "tablo.opens.c":3 };
const {boardOrder,applySorting} = Function("localStorage", fs.readFileSync("extension/quality.js","utf8")+
  ";return {boardOrder,applySorting}")({getItem:key=>counts[key]});
const state = {
  groups:[{id:"f",name:"Я"},{id:"g",name:"Б",added:3}],
  tiles:[{id:"a",title:"Я",group:"",added:1},{id:"b",title:"Я",group:"f"},
         {id:"c",title:"А",group:"f"},{id:"d",title:"А",group:"",added:2}],
  order:["a","f","g","d"], positions:[["a",3,2]]
};
const original = structuredClone(state);
const rule = {by:"name",first:true,desc:false};
applySorting(state,"",rule,true);
assert.deepEqual(boardOrder(state),["g","f","d","a"]);
assert.deepEqual(boardOrder(state,{...rule,by:"usage",first:false,desc:true}),["f","a","d","g"]);
assert.deepEqual(boardOrder(state,{...rule,by:"date",desc:true}),["g","f","d","a"]);
applySorting(state,"",null,false);
assert.deepEqual(state,original);
applySorting(state,"f",rule,false);
assert.deepEqual(state.tiles.map(t=>t.id),["a","c","b","d"]);
assert.deepEqual(state.order,original.order);
applySorting(state,"",rule,false);
assert.deepEqual(state.order,["g","f","d","a"]);
assert.deepEqual(state.positions,[]);
assert.equal(state.sort,undefined);
console.log("PASS manual order, folders, frequency, unknown dates, one-shot sorting");
