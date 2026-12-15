const fs=require('node:fs'),assert=require('node:assert/strict');
const src=f=>fs.readFileSync('extension/'+f+'.js','utf8');
const {shape,packCells,layoutBoard,cleanPositions}=Function(src('organizer')+';return {shape,packCells,layoutBoard,cleanPositions}')();
for(const [n,s] of [[1,'1x1'],[2,'2x1'],[3,'3x1'],[4,'2x2'],[5,'3x2'],[6,'3x2'],[9,'3x3'],[11,'4x3'],[16,'4x4'],[33,'4x4']]){
 assert.equal(shape(n,'auto',12,false).join('x'),s);
}
let seed=100;
const rand=n=>((seed=Math.imul(seed,1664525)+1013904223>>>0)%n);
for(const mode of ['fixed','adaptive','compact'])for(let k=0;k<500;k++){
 const columns=rand(12)+1;
 const items=Array.from({length:rand(80)+1},(_,i)=>({id:String(i),count:rand(2)?rand(30):null,size:rand(4)?'auto':(rand(4)+1)+'x'+(rand(4)+1)}));
 const pins=items.map(o=>[o.id,rand(12),rand(12)]);
 const layout=layoutBoard(items,columns,rand(8)+2,mode,pins);
 assert.equal(layout.placed.size,items.length);
 const filled=new Set();
 for(const [id,p] of layout.placed){
  assert(p.w>0 && p.h>0 && p.x>=0 && p.y>=0 && p.x+p.w<=layout.columns && layout.columns<=columns);
  if(mode==='compact')assert.equal(p.w*p.h,1);
  if(mode!=='compact' && items[id].count!==null && items[id].size!=='auto')assert.deepEqual([p.w,p.h],shape(items[id].count,items[id].size,columns,false));
  for(let x=p.x;x<p.x+p.w;x++)for(let y=p.y;y<p.y+p.h;y++){
   assert(!filled.has(x+','+y));filled.add(x+','+y);
  }
 }
}
const demo=Array.from({length:19},(_,id)=>id===3?{id,count:2,size:'3x2'}:{id});
const result=layoutBoard(demo,8,4,'adaptive',[]);
assert.equal(result.height,3);
assert.equal(result.placed.get(3).x,3);
assert.deepEqual(cleanPositions([['a',1,1],['a',2,2],['x',0,1],['b',0,1e9]],['a','b']),[['a',1,1]]);
const media=src('media');
const {edgeColor}=Function(media.slice(media.indexOf('  function edgeColor'),media.indexOf('  function tintIcon'))+'return {edgeColor}')();
const pixels=new Uint8ClampedArray(24*24*4);
assert.equal(edgeColor(pixels),null);
for(let i=0;i<pixels.length;i+=4)pixels.set([35,30,31,255],i);
assert.deepEqual(edgeColor(pixels),[35,30,31]);
for(let i=0;i<pixels.length/2;i+=4)pixels.set([255,255,255,255],i);
assert.equal(edgeColor(pixels),null);
console.log("PASS 1500 layouts, sample, edge color, positions");
