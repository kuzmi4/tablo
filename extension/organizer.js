"use strict";

const folderViews = new WeakMap();
let resizeSession = null;
let layoutState = null;
const clampCell = (value,min,max) => Math.min(max,Math.max(min,value));

function folderSize(value) {
  return typeof value === "string" && /^[1-4]x[1-4]$/.test(value) ? value : "auto";
}

function cleanPositions(entries,ids) {
  if (!Array.isArray(entries)) return [];
  const allowed = new Set(ids);
  return entries.filter(row => Array.isArray(row) && row.length===3 &&
    Number.isInteger(row[1]) && row[1]>=0 && row[1]<12 &&
    Number.isInteger(row[2]) && row[2]>=0 && row[2]<=ids.length*4+32 && allowed.delete(row[0]));
}

function shape(count,size,columns,compact) {
  if (compact || count==null) return [1,1];
  if (folderSize(size)!=="auto") {
    const [w,h] = size.split("x").map(Number);
    return [Math.min(w,columns),h];
  }
  const w = Math.min(columns, count<=1 ? 1 : count===2 || count===4 ? 2 : count<=9 ? 3 : 4);
  return [w,clampCell(Math.ceil(count/w),1,4)];
}

// Reserve explicit positions first. A cursor per shape fills earlier gaps without
// moving previously placed cards or changing the saved reading order.
function packCells(items,columns,pins=[]) {
  const occupied = [], placed = new Map(), cursors = new Map();
  const byId = new Map(items.map(item=>[item.id,item]));
  function put(item,x,y) {
    const {w,h,id} = item;
    if (x<0 || y<0 || x+w>columns || placed.has(id)) return false;
    const mask = ((1<<w)-1)<<x;
    for (let r=y;r<y+h;r++) if (occupied[r]&mask) return false;
    for (let r=y;r<y+h;r++) occupied[r]=(occupied[r]||0)|mask;
    placed.set(id,{x,y,w,h});
    return true;
  }
  for (const [id,x,y] of pins) {
    const item = byId.get(id);
    if (item) put(item,x,y);
  }
  for (const item of items) {
    if (placed.has(item.id)) continue;
    const key = item.w*10+item.h;
    let index = cursors.get(key)||0;
    while (!put(item,index%columns,Math.floor(index/columns))) index++;
    cursors.set(key,index+1);
  }
  return {placed,height:occupied.length,columns};
}

function positionsOf(state) {
  return [...state.placed].map(([id,p])=>[id,p.x,p.y]);
}

// Keep untouched cards fixed. Offer the vacated area to displaced cards first.
function moveOnGrid(state,id,x,y) {
  const {placed,limit}=state;
  const old=placed.get(id);
  const pins=[[id,x,y]], displaced=[], cells=[];
  for(const [key,p] of placed) {
    cells.push({id:key,w:p.w,h:p.h});
    if(key===id) continue;
    if(p.x<x+old.w && x<p.x+p.w && p.y<y+old.h && y<p.y+p.h) {
      displaced.push([key,old.x+p.x-x,old.y+p.y-y]);
    } else pins.push([key,p.x,p.y]);
  }
  return positionsOf(packCells(cells,limit,[...pins,...displaced]));
}

function layoutBoard(items,limit,budget,mode,pins) {
  if (pins?.length && mode==="adaptive") {
    const auto=layoutBoard(items,limit,budget,mode,[]);
    return packCells(items.map(({id})=>({id,...auto.placed.get(id)})),limit,pins);
  }
  const layout = columns => packCells(items.map(item=>{
    const [w,h] = shape(item.count,item.size,columns,mode==="compact");
    return {id:item.id,w,h};
  }),columns,pins);
  let result = layout(limit);
  if (mode==="fixed" || pins?.length) return result;
  // Keep the origin stable across edits on a full board. Only a sparse
  // collection needs its own narrower, centered set of columns.
  if(items.length<=limit) {
    const minimum=items.reduce((min,item)=>Math.max(min,shape(item.count,item.size,limit,mode==="compact")[0]),1);
    for(let n=limit-1;n>=minimum;n--) {
      const test=layout(n);
      if(test.height<=result.height) result=test;
    }
  }
  if (mode==="adaptive" && result.height>budget) {
    // Shrink the largest automatic folders first. Stop as soon as the
    // board fits. Never compress all folders just to save a single cell.
    const cells=items.map(item=>{
      const [w,h]=shape(item.count,item.size,limit,false);
      return {id:item.id,w,h,auto:item.count && folderSize(item.size)==="auto"};
    });
    let area=cells.reduce((sum,c)=>sum+c.w*c.h,0);
    const floor=Math.max(budget,Math.ceil(items.length/limit));
    let checks=0;
    for(let pass=0;pass<6 && result.height>floor;pass++){
      const candidates=cells.filter(c=>c.auto && c.w*c.h>1).sort((a,b)=>b.w*b.h-a.w*a.h);
      if(!candidates.length) break;
      for(const cell of candidates){
        if(cell.h>=cell.w) {cell.h--;area-=cell.w;}
        else {cell.w--;area-=cell.h;}
        if(area>floor*limit || checks>=36) continue;
        const test=packCells(cells,limit);
        checks++;
        if(test.height<result.height) result=test;
        if(result.height<=floor) break;
      }
    }
    if(result.height>floor) {
      const test=packCells(cells,limit);
      if(test.height<result.height) result=test;
    }
  }
  return result;
}

function bestColumns(slots,w,h,gap,side) {
  let best=1,largest=-1;
  for(let cols=1;cols<=Math.min(slots,4);cols++){
    const rows=Math.ceil(slots/cols);
    const size=Math.min(side,(w+gap)/cols-gap,(h+gap)/rows-gap);
    if(size>largest || (size===largest && cols<=Math.ceil(Math.sqrt(slots)))) {
      best=cols; largest=size;
    }
  }
  return best;
}

let layoutTokens;
function folderTokens() {
  if (!layoutTokens) {
    const css=getComputedStyle(document.documentElement);
    const px=name=>parseFloat(css.getPropertyValue(name));
    layoutTokens={pad:px("--folder-pad"),gap:px("--folder-gap"),padTiny:px("--folder-pad-tiny"),gapTiny:px("--folder-gap-tiny"),title:px("--folder-title"),titleTiny:px("--folder-title-tiny"),titleSize:px("--folder-title-size"),titleSizeTiny:px("--folder-title-size-tiny"),titlePad:px("--folder-title-pad"),titleLeading:px("--folder-title-leading")};
  }
  return layoutTokens;
}

function fillFolder(card,view,p,side,pitch) {
  const {grid,tiles,group}=view;
  const w=(p.w-1)*pitch+side, h=(p.h-1)*pitch+side;
  const label=board.prefs.folderNames && group.showName!==false;
  const tokens=folderTokens();
  const tiny=w<=side && h<=side;
  const smallTitle=w<=side || h<=side;
  const pad=tiny?tokens.padTiny:tokens.pad;
  const spacing=tiny?tokens.gapTiny:tokens.gap;
  const titleBand=h<=side?tokens.titleTiny:tokens.title;
  const titleSize=smallTitle?tokens.titleSizeTiny:tokens.titleSize;
  const titleH=label?titleSize*tokens.titleLeading:0;
  const capacity=Math.max(9,p.w*p.h);
  const slots=Math.min(capacity,Math.max(1,tiles.length));
  const width=w-2*pad,height=h-2*pad-titleBand;
  const cells=p.w*p.h;
  const cols=slots<=cells?p.w:bestColumns(slots,width,height,spacing,side);
  const rows=slots<=cells?p.h:Math.ceil(slots/cols);
  const budget=Math.min(side,(width-spacing*(cols-1))/cols,(height-spacing*(rows-1))/rows);
  const usedCols=Math.min(slots,cols), usedRows=Math.ceil(slots/cols);
  const empty=!tiles.length;
  const minGap=label?titleH+2*tokens.titlePad:0;
  let gapX=0, gapY=0, size=Math.min(width,height), titleTop=pad, padTop=titleBand+pad;
  let align="center", justify="center";
  if (!empty) {
    let solved=false, band=0;
    if (slots<=cells && cols===rows && Math.abs(w-h)<0.5) {
      const g=label?Math.max(minGap,(w-cols*budget)/(cols+1)):(w-cols*budget)/(cols+1);
      let c=(w-(cols+1)*g)/cols;
      if (c>budget) c=budget;
      const used=(w-cols*c)/(cols+1);
      if (c>0 && used>=minGap-0.01) { gapX=gapY=used; size=c; solved=true; }
    } else if (slots<=cells && cols<rows) {
      const g=tokens.pad, k=(w-g)/cols, c=k-g, T=k*(cols-rows)-w+h;
      if (c>0 && c<=budget+0.01 && T>=minGap-0.01) { gapX=gapY=g; size=c; band=T; solved=true; }
    }
    if (solved) {
      padTop=band+gapX;
      titleTop=Math.max(0,(padTop-titleH)/2);
    } else {
      gapX=(w-cols*budget)/(cols+1);
      gapY=(h-titleBand-rows*budget)/(rows+1);
      size=budget; padTop=titleBand+gapY; titleTop=pad;
    }
    const fullX=usedCols===cols, fullY=usedRows===rows;
    align=fullY?"start":"end";
    justify="start";
    for (const [key,value] of Object.entries({
      "--gap-x":gapX, "--gap-y":gapY,
      "--pad-left":gapX, "--pad-right":fullX?gapX:0,
      "--pad-top":fullY?padTop:0, "--pad-bottom":gapY,
    })) card.style.setProperty(key,value+"px");
  } else {
    for (const [key,value] of Object.entries({
      "--gap-x":0, "--gap-y":0,
      "--pad-left":pad, "--pad-right":pad,
      "--pad-top":titleBand+pad, "--pad-bottom":pad,
    })) card.style.setProperty(key,value+"px");
  }
  card.classList.toggle("nameless",!label);
  card.classList.toggle("small-folder",w<=side || h<=side);
  card.dataset.dimensions=p.w+" × "+p.h;
  card.style.setProperty("--inner",size+"px");
  card.style.setProperty("--title-top",titleTop+"px");
  card.style.setProperty("--across",empty?1:usedCols);
  card.style.setProperty("--down",empty?1:usedRows);
  card.style.setProperty("--folder-align",align);
  card.style.setProperty("--folder-justify",justify);
  const visible=tiles.length>capacity?capacity-1:tiles.length;
  if (view.visible===visible) return;
  view.visible=visible;
  grid.replaceChildren(...tiles.slice(0,visible).map(tile => {
    const link = linkFor(tile,true);
    positionLink(link, tile.id, ui.tiles, false, group.id);
    return link;
  }));
  if(tiles.length>visible) grid.append(button("+"+(tiles.length-visible),"button more",()=>showGroup(group.id),"Все сайты папки "+group.name));
  if(!tiles.length) grid.append(element("span","folder-empty","Пусто"));
}

function arrangeFolders() {
  const grid=ui.tiles;
  const cards=[...grid.children].filter(c=>c.dataset.id);
  const active=!!cards.length && !ui.query.value.trim();
  grid.classList.toggle("organized",active);
  if (!active || !grid.clientWidth) {layoutState=null;return;}
  const prefs=board.prefs;
  const css=getComputedStyle(grid);
  const side=parseFloat(css.gridAutoRows);
  const gap=parseFloat(css.columnGap);
  if (!Number.isFinite(side) || !Number.isFinite(gap)) return;
  const pitch=side+gap;
  const limit=Math.max(1,Math.min(Number(prefs.columns)||12,Math.floor((grid.clientWidth+gap)/pitch)));
  const top=grid.getBoundingClientRect().top+window.scrollY;
  const budget=Math.max(2,Math.floor((innerHeight-top-36+gap)/pitch));
  const items=cards.map(card=>{
    const view=folderViews.get(card);
    return {id:card.dataset.id,count:view?.tiles.length,size:view?.group.size};
  });
  const session=resizeSession;
  const state=session?.preview || layoutBoard(items,limit,budget,prefs.layout,board.positions||[]);
  // Use the entire grid even before the first move on a sparse board.
  if(state.columns<limit) {
    const offset=Math.floor((limit-state.columns)/2);
    for(const p of state.placed.values()) p.x+=offset;
    state.columns=limit;
  }
  const {columns,placed}=state;
  grid.style.setProperty("--tracks",columns);
  grid.dataset.mode=prefs.layout;
  grid.style.setProperty("--origin",((grid.clientWidth-columns*pitch)/2)+"px");
  const animate=session && session.last!==state && prefs.motion && !matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (session) session.last=state;
  const old=animate?cards.map(c=>[c.offsetLeft,c.offsetTop]):[];
  cards.forEach(card=>{
    const p=placed.get(card.dataset.id);
    if (!p) return;
    card.style.gridArea=(p.y+1)+" / "+(p.x+1)+" / span "+p.h+" / span "+p.w;
    const view=folderViews.get(card);
    if (view) fillFolder(card,view,p,side,pitch);
  });
  if (animate) cards.forEach((card,i)=>{
    const dx=old[i][0]-card.offsetLeft,dy=old[i][1]-card.offsetTop;
    if (dx||dy) card.animate([{transform:"translate("+dx+"px,"+dy+"px)"},{transform:"none"}],{duration:180,easing:"ease-out"});
  });
  layoutState={...state,side,pitch,limit,budget,items};
}

function saveFolderSize(id,size,positions) {
  return update(next=>{
    const group=next.groups.find(g=>g.id===id);
    if(!group) return false;
    group.size=size;
    if(positions && (next.prefs.layout==="fixed" || next.positions?.length)) next.positions=positions;
  }).then(ok=>{if(ok)notify(size==="auto"?"Включён автоматический размер.":"Размер папки сохранён.",true);});
}

function startResize(e,card,edge) {
  if (!e.isPrimary || e.button!==0 || resizeSession || board.prefs.layout==="compact" || !layoutState) return;
  e.preventDefault();
  const original=layoutState;
  const handle=e.currentTarget, id=card.dataset.id;
  const p=original.placed.get(id), pitch=original.pitch;
  const controller=new AbortController(), options={signal:controller.signal};
  const session=resizeSession={preview:original};
  card.draggable=false;
  handle.setPointerCapture(e.pointerId);
  function finish(save) {
    controller.abort();
    resizeSession=null;
    card.draggable=true;
    card.classList.remove("sizing");
    ui.tiles.classList.remove("guides");
    if (handle.hasPointerCapture(e.pointerId)) handle.releasePointerCapture(e.pointerId);
    if (!session.changed || !save) { arrangeFolders(); return; }
    const next=session.preview.placed.get(id);
    saveFolderSize(id,next.w+"x"+next.h,positionsOf(session.preview)).finally(arrangeFolders);
  }
  session.cancel=()=>finish(false);
  handle.addEventListener("pointermove",event=>{
    if(event.pointerId!==e.pointerId) return;
    const dx=Math.round((event.clientX-e.clientX)/pitch);
    const dy=Math.round((event.clientY-e.clientY)/pitch);
    const w=clampCell(p.w+(edge.includes("w")?-dx:edge.includes("e")?dx:0),1,Math.min(original.limit,4));
    const h=clampCell(p.h+(edge.includes("n")?-dy:edge.includes("s")?dy:0),1,4);
    const last=session.preview.placed.get(id);
    if(last.w===w && last.h===h) return;
    const x=clampCell(p.x+(edge.includes("w")?p.w-w:0),0,original.limit-w);
    const y=Math.max(0,p.y+(edge.includes("n")?p.h-h:0));
    const fixed=board.prefs.layout==="fixed" || board.positions?.length;
    session.changed=w!==p.w || h!==p.h;
    const items=original.items.map(item=>item.id===id?{...item,size:w+"x"+h}:item);
    const pins=fixed?[[id,x,y],...positionsOf(original)]:[];
    session.preview=session.changed
      ? layoutBoard(items,original.limit,original.budget,board.prefs.layout,pins)
      : original;
    card.classList.add("sizing");
    ui.tiles.classList.add("guides");
    arrangeFolders();
  },options);
  handle.addEventListener("pointerup",event=>{if(event.pointerId===e.pointerId)finish(true);},options);
  handle.addEventListener("lostpointercapture",session.cancel,options);
  handle.addEventListener("pointercancel",session.cancel,options);
  window.addEventListener("blur",session.cancel,options);
  window.addEventListener("resize",session.cancel,options);
  window.addEventListener("keydown",event=>{
    if(event.key==="Escape"){event.preventDefault();event.stopImmediatePropagation();finish(false);}
  },{...options,capture:true});
}

function installOrganizer(card,group,tiles,grid) {
  folderViews.set(card,{group,tiles,grid});
  card.querySelector(".group-label").title=group.name;
  card.addEventListener("click",event=>{
    if(!event.target.closest("a,button,.edge")) showGroup(group.id);
  });
  for (const edge of ["n","s","w","e","nw","ne","sw","se"]) {
    const handle=element("span","edge edge-"+edge);
    handle.title="Потяни для изменения размера · Двойной щелчок — авто";
    handle.addEventListener("pointerdown",event=>startResize(event,card,edge));
    handle.addEventListener("dblclick",()=>saveFolderSize(group.id,"auto"));
    card.append(handle);
  }
}
