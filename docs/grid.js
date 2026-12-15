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

