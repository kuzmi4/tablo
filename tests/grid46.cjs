const assert=require('node:assert/strict'),fs=require('fs')
const read=name=>fs.readFileSync('extension/'+name+'.js','utf8')
const {layoutBoard,moveOnGrid,insertionTarget}=Function(read('organizer')+read('folders').split('function bindFolderDrags')[0]+
'return {layoutBoard,moveOnGrid,insertionTarget(grid,id,event){const ui={tiles:grid},drag={id,dx:1,dy:1,isFolder:true}; layoutState=event.state; return ('+read('folders').split('function insertionTarget')[1].split('function showDropPreview')[0].replace(/^\(grid, event\)/,'function(grid,event)')+')(grid,event)}}')()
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
 assert.deepEqual(insertionTarget(grid,'folder',{state:load(),clientX:440,clientY:540}).cell,['folder',3,4])
 }
}
console.log('PASS grid, swap, folder anchor, reload')
