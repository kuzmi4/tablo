const assert = require('node:assert/strict')
const read = name => require('node:fs').readFileSync('extension/'+name+'.js','utf8')
const grid = {clientWidth:180, style:{setProperty(){},removeProperty(){}},
  getBoundingClientRect:()=>({left:0,top:0}),classList:{remove(){}}}
const classes = new Set()
const marker = {parentElement:grid,dataset:{id:'b'},classList:{
  contains:k=>classes.has(k),add:(...keys)=>keys.forEach(k=>classes.add(k)),
  remove:(...keys)=>keys.forEach(k=>classes.delete(k))}}
const board = {prefs:{layout:"fixed"},tiles:[{id:'a'},{id:'b'}],groups:[],order:['a','b']}
const event = {clientX:140,clientY:40,preventDefault(){},
  target:{closest:q=>q==='.tile[data-id]'?marker:null}}
const run = Function('assert','grid','board','event','classes',read('organizer')+read('folders')+`
let drag={container:grid,id:'a',dx:0,dy:0},dropPreview,timer
const ui={tiles:grid,folderDialog:grid}, $=()=>grid, notify=()=>{}
const desktop={rename:id=>assert.equal(id,board.groups[0].id)};
const colors=["Авто"],folderColor=()=>1
const mounted=new Set()
const document={body:{append:node=>mounted.add(node)}}
grid.append=document.body.append
const element=(tag,className,text)=>({className,text,dataset:{},style:{},append(){},setAttribute(){},remove(){mounted.delete(this)}})
fillFolder=(card,view,bounds)=>{
  assert.deepEqual(view.tiles.map(t=>t.id),["b","a"])
  assert.deepEqual(bounds,{x:0,y:0,w:2,h:2})
  view.grid.lastElementChild={classList:{add:key=>assert.equal(key,"incoming")}}
}
const update=edit=>{edit(board);return true}
const setTimeout=(fn,ms)=>{assert.equal(ms,500);timer=fn;return fn}
const clearTimeout=()=>{timer=null}
layoutState={items:board.tiles,limit:2,pitch:100,side:80,
  placed:new Map([['a',{x:0,y:0,w:1,h:1}],['b',{x:1,y:0,w:1,h:1}]])}
const hit=()=>insertionTarget(grid,event)
return async()=>{
  showDropPreview(hit())
  const first=timer
  showDropPreview(hit())
  assert.equal(first,timer)
  assert.equal(mounted.size,0)
  first()
  assert.equal(mounted.size,2)
  assert.equal(dropPreview.preview.style.width,"180px")
  assert.equal(dropPreview.hint.text,"Отпусти, чтобы создать папку")
  assert.deepEqual(pairBounds(layoutState,"b",true),{x:1,y:0,w:1,h:1})
  assert.equal(board.groups.length,0)
  event.clientX=40
  showDropPreview(hit())
  assert.equal(mounted.size,0)
  event.clientX=140
  showDropPreview(hit())
  assert.ok(!dropPreview.group)
  timer()
  await finishDrop(grid,event,hit())
  assert.equal(mounted.size,0)
  assert.equal(board.groups.length,1)
  const id=board.groups[0].id
  assert.equal(board.groups[0].size,"2x2")
  assert.deepEqual(board.order,[id])
  assert.deepEqual(board.positions,[[id,0,0]])
  assert.deepEqual(board.tiles.map(t=>t.group),[id,id])
}`)(assert,grid,board,event,classes)
run().then(()=>console.log('PASS folder hold, cancellation, re-entry and drop'))
