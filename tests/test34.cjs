const assert=require("node:assert/strict"),s=require("fs").readFileSync("extension/media.js","utf8");
const icons=Array.from({length:3},()=>({dataset:{},style:{setProperty(k,v){this[k]=v}}}));
const {monogramPalette,luminance,styleInitials,previewPatterns}=Function('document',s.slice(s.indexOf('  function luminance'),s.indexOf('  const palettes'))+s.slice(s.indexOf('  function styleInitials'),s.indexOf('  const lazyImages'))+'return {monogramPalette,luminance,styleInitials,previewPatterns}')({querySelectorAll:()=>icons});
for(const mode of ['mix','mosaic','arcs','slices','gradient']){
 previewPatterns(mode);
 assert.deepEqual(icons.map(x=>x.dataset.pattern),mode==='mix'?['mosaic','slices','arcs']:Array(3).fill(mode));
 if(mode!=='gradient')assert.deepEqual(['base','second','third'].map(k=>icons[0].style['--'+k+'-ink']),['rgb(35 67 182)','rgb(255 188 47)','rgb(254 93 76)']);
}
let min=Infinity;
for(let i=0;i<10000;i++){
 const rgb=[i%256,i*37%256,Math.floor(i/40)];
 const p=monogramPalette({bins:[{mass:1,rgb}],weight:1});
 styleInitials(icons[0],p,'mix','www.site'+i+'.com');
 styleInitials(icons[1],p,'mix','site'+i+'.com');
 assert.equal(icons[0].dataset.pattern,icons[1].dataset.pattern);
 const l=luminance(rgb);
 min=Math.min(min,icons[0].style.color==='#fff'?1.05/(l+.05):(l+.05)/.05);
}
assert(min>=4.5);console.log('PASS',min);
