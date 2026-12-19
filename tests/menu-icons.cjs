const assert = require("node:assert/strict");
const read = file => require("node:fs").readFileSync("extension/"+file, "utf8");
const app = read("tablo.js");
const menuCode = read("quality.js");
let menu;
function element() {
  return {
    children:[], style:{}, classList:new Set(), setAttribute(){}, focus(){},
    append(node){this.children.push(node)}, prepend(node){this.children.unshift(node)},
    get firstChild(){return this.children[0]}, showPopover(){}, hidePopover(){},
    getBoundingClientRect(){return {left:0,bottom:0}}
  };
}
const button = (text,cls,click) => ({...element(),text,click});
const {icons,cardActions} = Function("element","button","innerWidth","innerHeight",
  app.slice(app.indexOf("const icons ="),app.indexOf("for (const el of document.querySelectorAll")) +
  menuCode.slice(menuCode.indexOf("function cardActions"),menuCode.indexOf("function outsideAction")) +
  "return {icons,cardActions}")(element,button,1024,768);
for (const [,name] of read("index.html").matchAll(/data-icon="([^"]+)"/g)) assert.ok(icons[name],name);
for (const svg of Object.values(icons)) assert.match(svg,/^(<path d="[0-9a-zA-Z., -]+"( fill="currentColor")? \/>)+$/);
const card = {addEventListener(){},closest:()=>({append:node=>menu=node})};
for (const item of [{name:"Папка"},{title:"Сайт"}]) {
  cardActions(card,item).click({target:{closest:()=>null},preventDefault(){},stopPropagation(){}});
  assert.equal(menu.children.length,item.name?9:7);
  for (const row of menu.children) {
    assert.match(row.children[0].innerHTML,/<path d=/);
    assert.equal(row.classList.has("danger"),row.text.startsWith("Удалить"));
  }
  assert.equal(menu.children.filter(row=>row.classList.has("separated")).length,1);
}
console.log("PASS local SVG glyphs, site and folder menus");
