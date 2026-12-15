const assert=require("node:assert/strict"),s=require("fs").readFileSync("extension/media.js","utf8");
const {monogramPalette,luminance}=Function(s.slice(s.indexOf('  function luminance'),s.indexOf('  const palettes'))+'return {monogramPalette,luminance}')();
assert.equal(monogramPalette({bins:new Map(),weight:0}),null);
let min=Infinity,seed=77;
for(let i=0;i<10000;i++){
 const bins=new Map();
 for(let j=0;j<=i%3;j++){
 const mass=4-j;
 const rgb=Array.from({length:3},()=>mass*(i<2?255*i:((seed=Math.imul(seed,1664525)+1013904223>>>0)>>>24)));
 bins.set(j,{mass,rgb});
 }
 const {stops,ink}=monogramPalette({bins,weight:9});
 assert.equal(stops.length,3);
 for(const c of stops){
 const l=luminance(c);
 min=Math.min(min,ink==='#ffffff'?1.05/(l+.05):(l+.05)/(luminance([16,16,16])+.05));
 }
}
assert(min>=4.5);console.log('min contrast',min);
