const assert=require('node:assert/strict'),fs=require('fs')
const read=name=>fs.readFileSync('extension/'+name+'.js','utf8')
const {layoutBoard,moveOnGrid,insertOnGrid,hit}=Function(read('organizer')+read('folders')+`
let ui,drag;
return {layoutBoard,moveOnGrid,insertOnGrid,hit(grid,state,moved,x,y){
  ui={tiles:grid}; drag=moved; layoutState=state;
  return insertionTarget(grid,{clientX:x,clientY:y,target:{closest:()=>null}});
}}`)()
for(const mode of ['fixed','compact','adaptive']){
 const items=[{id:'a'},{id:'b'},{id:'folder',count:4,size:'2x2'}]
 let pins=[]
 const load=()=>({...layoutBoard(items,8,3,mode,pins),limit:8,items,pitch:100,side:80})
 for(const [id,x,y] of [['a',7,9],['folder',5,4],['b',7,9]]){
   const state=load()
   pins=JSON.parse(JSON.stringify(moveOnGrid(state,id,x,y)))
   const p=load().placed.get(id)
   assert.deepEqual([p.x,p.y],[x,y])
 }
 assert.equal(load().placed.get('a').x,1)
 if(mode!=='compact'){
 const grid={clientWidth:780,getBoundingClientRect:()=>({left:0,top:0}),style:{setProperty(){}}}
 assert.deepEqual(hit(grid,load(),{id:'folder',isFolder:true,dx:1,dy:1},440,540).cell,['folder',3,4])
 }
}
console.log('PASS grid, swap, folder anchor, reload')

for(const mode of ['fixed','compact','adaptive']){
  const items=['c','a','d','b'].map(id=>({id})).concat({id:'group',count:4,size:'2x2'})
  const pins=[['a',0,0],['b',1,0],['group',2,0],['c',0,2],['d',1,2]]
  const load=positions=>({...layoutBoard(items,4,4,mode,positions),items,limit:4,pitch:100,side:80})
  const state=load(pins)
  const grid={clientWidth:380,getBoundingClientRect:()=>({left:0,top:0}),style:{setProperty(){}}}
  const target=(x,y)=>hit(grid,state,{id:'d',dx:0,dy:0},x,y)
  for(const x of [75,90,105]) assert.equal(target(x,40).insertBefore,'b')
  assert.deepEqual(target(140,40).cell,['d',1,0])
  assert.equal(target(190,40).insertBefore,undefined)
  assert.equal(target(90,140).insertBefore,undefined)
  const at=(id,before)=>{
    const saved=load(insertOnGrid(state,id,before))
    assert.deepEqual(saved.placed.get('group'),state.placed.get('group'))
    return pins.filter(([key])=>key!=='group').map(([,x,y])=>
      [...saved.placed].find(([,p])=>p.x===x && p.y===y)[0])
  }
  assert.deepEqual(at('d','b'),['a','d','b','c'])
  assert.deepEqual(at('a','d'),['b','c','a','d'])
}
console.log('PASS insert between sites in both directions, preserve gaps and folders')
for (const size of ["2x1","2x2"]) {
  const items=[{id:"a"},{id:"wide",size},{id:"b"},{id:"c"}];
  const state={...layoutBoard(items,6,4,"fixed",[]),items};
  const pins=insertOnGrid(state,"c","b");
  assert.deepEqual(pins.find(([id])=>id==="wide"),["wide",1,0]);
  assert.equal(state.placed.get("wide").w,2);
  assert.equal(layoutBoard(items,6,4,"compact",[]).placed.get("wide").w,1);
}
