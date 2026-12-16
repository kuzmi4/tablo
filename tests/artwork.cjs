const fs=require("fs"),vm=require("vm"),assert=require("node:assert/strict");
const ctx=vm.createContext({
 Blob,Uint8Array,Uint8ClampedArray,DataView,ArrayBuffer,atob,URL,
 document:{getElementById:()=>({})},chrome:{},
});
vm.runInContext(fs.readFileSync("extension/artwork.js","utf8")+
 ";this.artwork={iconBounds,largestFrame,plausibleBrand,artworkScore,iconSize}",ctx);
const {iconBounds,largestFrame,plausibleBrand,artworkScore,iconSize}=ctx.artwork;
const filled=(width,height,rects)=>{
 const pixels=new Uint8ClampedArray(width*height*4);
 for(const [x0,y0,x1,y1] of rects) for(let y=y0;y<=y1;y++) for(let x=x0;x<=x1;x++) pixels[(y*width+x)*4+3]=255;
 return pixels;
};
assert.deepEqual([...iconBounds(filled(8,8,[[2,3,5,6]]),8,8)],[1,2,6,6]);
assert.deepEqual([...iconBounds(filled(8,8,[[0,0,0,0]]),8,8)],[0,0,2,2]);
assert.throws(()=>iconBounds(new Uint8ClampedArray(8*8*4),8,8),/Пустое изображение/);
const block=(width,height,fill)=>{
 const pixels=new Uint8ClampedArray(width*height*4);
 for(let index=0;index<width*height;index++){
  const rgb=fill(index,width,height);
  pixels.set([rgb[0],rgb[1],rgb[2],255],index*4);
 }
 return pixels;
};
const solid=size=>block(size,size,()=>[40,80,120]);
assert.equal(plausibleBrand(solid(8),8,8,false),true);
assert.equal(plausibleBrand(block(8,8,(index)=>[(index%8)*32,Math.floor(index/8)*32,(index*7)%256]),8,8,false),false);
assert.equal(plausibleBrand(block(8,4,(index)=>[(index%8)*32,Math.floor(index/8)*64,(index*7)%256]),8,4,false),false);
assert.equal(plausibleBrand(block(8,4,()=>[40,80,120]),8,4,false),false);
assert.equal(plausibleBrand(block(8,4,()=>[40,80,120]),8,4,true),false);
const ico=frames=>{
 const header=6,directory=16*frames.length;
 const bytes=new Uint8Array(header+directory+frames.reduce((sum,frame)=>sum+frame.data.length,0));
 const view=new DataView(bytes.buffer);
 bytes[2]=1; view.setUint16(4,frames.length,true);
 let offset=header+directory;
 frames.forEach((frame,index)=>{
  const entry=header+index*16;
  bytes[entry]=frame.width; bytes[entry+1]=frame.height;
  view.setUint16(entry+4,1,true); view.setUint16(entry+6,frame.bits,true);
  view.setUint32(entry+8,frame.data.length,true); view.setUint32(entry+12,offset,true);
  bytes.set(frame.data,offset); offset+=frame.data.length;
 });
 return new Blob([bytes],{type:"image/x-icon"});
};
(async()=>{
 const small={width:16,height:16,bits:32,data:new Uint8Array([1,1,1,1])};
 const large={width:48,height:48,bits:32,data:new Uint8Array([2,2,2,2,3,3,3,3])};
 for(const frames of [[small,large],[large,small]]){
  const frame=await largestFrame(ico(frames));
  const bytes=new Uint8Array(await frame.arrayBuffer());
  assert.equal(frame.type,"image/x-icon");
  assert.equal(bytes.length,22+large.data.length);
  assert.equal(new DataView(bytes.buffer).getUint16(4,true),1);
  assert.equal(bytes[6],48);
  assert.equal(bytes[22],2);
 }
 const png=new Blob([new Uint8Array([137,80,78,71,13,10,26,10])],{type:"image/png"});
 assert.equal(await largestFrame(png),png);
 assert.equal(artworkScore(new Uint8ClampedArray(4*4*4),4,4,false),0);
 const plain=artworkScore(solid(16),16,16,false);
 assert.ok(artworkScore(solid(8),8,8,false)>0);
 assert.ok(artworkScore(solid(8),8,8,false)<plain);
 assert.ok(artworkScore(solid(16),16,16,true)>plain);
 const header=new Uint8Array(24);
 const view=new DataView(header.buffer);
 view.setUint32(16,128); view.setUint32(20,64);
 assert.equal(iconSize("data:image/png;base64,"+Buffer.from(header).toString("base64")),128);
 assert.equal(iconSize("мусор"),0);
 assert.equal(iconSize("data:image/jpeg;base64,AAAA"),0);
 assert.equal(iconSize(undefined),0);
 console.log("PASS iconBounds, plausibleBrand, largestFrame, artworkScore, iconSize");
})().catch(error=>{console.error(error);process.exit(1);});

async function testArtworkAccess() {
  const calls = [], checks = [];
  let allowed = false;
  Object.assign(ctx, {
    AbortSignal,
    chrome: {permissions: {contains: async ({origins}) => {
      checks.push(...origins);
      return allowed;
    }}},
    fetch: async (url, options) => {
      calls.push({url, options});
      return {ok:false, type:"opaqueredirect", status:0};
    }
  });
  const root = "https://mail.example";
  const cdn = "https://images.example";
  const hints = [1,2].map(n => [cdn + "/" + n + ".png","icon","128x128","image/png"]);
  const pending = new Map();
  const lookup = () => ctx.findArtwork(root + "/private", new AbortController().signal, pending, 16, hints);
  await assert.rejects(lookup(), /не найден крупный значок/);
  assert.deepEqual(calls.map(c=>c.url), [root+"/",root+"/apple-touch-icon.png",root+"/favicon.ico"]);
  assert.deepEqual(checks, [cdn+"/*"]);
  assert.deepEqual([...pending.get(root)], [cdn+"/*"]);
  allowed = true;
  pending.clear();
  await assert.rejects(lookup(), /не найден крупный значок/);
  assert.equal(pending.size, 0);
  assert.equal(calls.filter(c=>c.url.startsWith(cdn+"/")).length, 2);
  for(const {options} of calls) {
    assert.equal(options.redirect, "manual");
    assert.equal(options.credentials, "omit");
    assert.equal(options.referrerPolicy, "no-referrer");
  }
  console.log("PASS artwork permissions and redirect handling");
}
testArtworkAccess().catch(error => { console.error(error); process.exitCode = 1; });

async function testStopArtwork() {
  const bar={}, status={}, stop={};
  const dialog={
    querySelector:selector=>selector==="progress"?bar:status,
    showModal(){this.open=true;}, close(){this.open=false;}
  };
  let release;
  const blocked=new Promise(resolve=>{release=resolve;});
  const context=vm.createContext({
    URL,AbortController,document:{getElementById:()=>({})},
    $:id=>id==="#hd-progress"?dialog:stop, variants:url=>[url],
    chrome:{permissions:{request:()=>Promise.resolve(true)}}
  });
  vm.runInContext(fs.readFileSync("extension/artwork.js","utf8"),context);
  context.findArtwork=async root=>root==="https://fast.test"?"saved":blocked;
  context.iconSize=value=>value?128:0;
  const entries=[{url:"https://fast.test"},{url:"https://slow.test"}];
  const tick=()=>new Promise(resolve=>setImmediate(resolve));
  const result=context.collectArtwork(entries,true);
  await tick();
  assert.equal(bar.value,1);
  stop.onclick();
  await tick();
  assert.equal(dialog.open,false);
  const icons=await result;
  assert.equal(icons.get("https://fast.test"),"saved");

  context.chrome.permissions.request=()=>new Promise(()=>{});
  const next=context.collectArtwork(entries,true);
  release("late");
  await tick();
  assert.equal(icons.size,1);
  assert.equal(bar.value,0);
  assert.equal(dialog.open,true);
  dialog.oncancel({preventDefault(){}});
  await tick();
  assert.equal(dialog.open,false);
  assert.equal((await next).size,0);
  console.log("PASS stop artwork during lookup and permission prompt, ignore late results");
}
testStopArtwork().catch(error=>{console.error(error);process.exitCode=1;});
