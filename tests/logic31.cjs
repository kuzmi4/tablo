const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict');
const els={}, element=()=>({append(){},showModal(){},close(){},replaceChildren(){},querySelector:$});
function $(k){return els[k]??=element()}
const board={tiles:[{id:'p',url:'https://existing.test',group:'folder',preview:'preserved'},{id:'u',url:'https://user.test',icon:'custom'}],order:[]};
let granted=true,requests=0;
const ctx=vm.createContext({document:{getElementById:k=>$('#'+k)},board,$,URL,AbortController,AbortSignal,crypto,element,focusMode:false,render(){},notify:console.log,ui:{settings:element(),query:{},fileStatus:{}},update:async fn=>fn(board)!==false,chrome:{permissions:{request:async()=>{requests++;return granted},contains:async()=>false},history:{}}});
for(let file of ['brand','artwork','popular'])vm.runInContext(fs.readFileSync('extension/'+file+'.js','utf8'),ctx);
ctx.findArtwork=async root=>{if(root.includes('bad'))throw Error();return 'HD'};
ctx.popularDomains=async()=>['new.test','bad.test','existing.test','new.test'].map(key=>({key,url:'https://'+key+'/',count:5}));
ctx.setupPopular();
(async()=>{
for(const [hd,allowed,n] of [[true,true,1],[true,false,0],[false,true,0]]){
 granted=allowed;requests=0;board.tiles.length=2;board.order=[];
 $('#popular-hd').checked=hd;
 await $('#import-popular').onclick();await $('#popular-add').onclick();
 assert.equal(board.tiles.length,4);assert.equal(board.tiles.filter(t=>t.autoIcon).length,n);assert.equal(requests,+hd);
 await $('#popular-add').onclick();assert.equal(board.tiles.length,4);
}
await $('#refresh-hd').onclick();assert.equal(board.tiles[0].preview,'preserved');assert.equal(board.tiles[1].icon,'custom');assert.equal(board.tiles[2].icon,'HD');assert.equal(board.tiles[3].icon,undefined);
console.log('PASS');
})()
