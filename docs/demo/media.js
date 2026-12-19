"use strict";

var api = globalThis.browser ?? globalThis.chrome;
// Chrome serves cached favicons from _favicon/; Firefox has no equivalent store.
const nativeFavicons = !globalThis.browser && !!api?.runtime?.getURL;

const tileMedia = (() => {
  const keyFormat = /^media:[0-9a-f-]{36}$/;
  const imageFormat = /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/;
  const imageCache = new Map();
  let db;
  let editor;
  let draft;
  let previousWallpaper;

  function reference(value) {
    if (typeof value !== "string") return "";
    return keyFormat.test(value) || imageFormat.test(value) ? value : "";
  }

  function fields(row) {
    const values = {};
    if (/^#[0-9a-f]{6}$/i.test(row.color)) values.color = row.color;
    for (const key of ["icon", "preview"]) {
      if (row[key]) {
        if (!reference(row[key])) throw new Error("Изображение в резервной копии повреждено.");
        values[key] = row[key];
      }
    }
    if (row.useInitials===true) values.useInitials=true;
    else if (values.preview && row.usePreview===true) values.usePreview=true;
    if (values.icon && row.autoIcon === true) values.autoIcon = true;
    return values;
  }

  function database() {
    if (db) return db;
    db = new Promise((resolve, reject) => {
      const request = indexedDB.open("tablo-images", 1);
      request.onupgradeneeded = () => request.result.createObjectStore("images");
      request.onerror = () => { db = null; reject(request.error); };
      request.onsuccess = () => {
        request.result.onversionchange = () => { request.result.close(); db = null; };
        resolve(request.result);
      };
    });
    return db;
  }

  async function transaction(mode, run) {
    const connection = await database();
    return new Promise((resolve, reject) => {
      const tx = connection.transaction("images", mode);
      tx.onabort = () => reject(tx.error || new Error("Хранилище изображений недоступно."));
      const request = run(tx.objectStore("images"));
      tx.oncomplete = () => resolve(request?.result);
    });
  }

  function eachImage(data, callback) {
    if (data.prefs.photo) callback(data.prefs, "photo");
    for (const tile of data.tiles) {
      if (tile.icon) callback(tile, "icon");
      if (tile.preview) callback(tile, "preview");
    }
  }

  function validateImport(data) {
    eachImage(data, (row, key) => {
      if (!imageFormat.test(row[key])) throw new Error("В файле отсутствуют изображения. Выбери полную резервную копию.");
    });
    return data;
  }

  async function externalize(boardData) {
    const data = structuredClone(boardData);
    const pending = new Map();
    eachImage(data, (row, key) => {
      if (keyFormat.test(row[key])) return;
      if (!imageFormat.test(row[key])) throw new Error("Формат изображения не поддерживается.");
      const id = "media:" + crypto.randomUUID();
      pending.set(id, row[key]);
      row[key] = id;
    });
    if (pending.size) {
      await transaction("readwrite", store => {
        for (const [id, value] of pending) store.add(value, id);
      });
    }
    return data;
  }

  async function readImage(id) {
    if (!keyFormat.test(id)) return reference(id);
    if (!imageCache.has(id)) {
      if (imageCache.size >= 64) imageCache.delete(imageCache.keys().next().value);
      imageCache.set(id, transaction("readonly", store => store.get(id)));
    }
    try {
      const value = await imageCache.get(id);
      if (!imageFormat.test(value)) throw new Error("Не удалось прочитать изображение.");
      return value;
    } catch (error) {
      imageCache.delete(id);
      throw error;
    }
  }

  async function embed(boardData) {
    const data = structuredClone(boardData);
    const pending = [];
    eachImage(data, (row, key) => pending.push([row, key]));
    for (const [row, key] of pending) row[key] = await readImage(row[key]);
    return data;
  }

  async function prune(boards) {
    const live = new Set();
    for (const data of boards) {
      if (data) eachImage(data, (row, key) => live.add(row[key]));
    }
    await transaction("readwrite", store => {
      const request = store.openKeyCursor();
      request.onsuccess = () => {
        const cursor = request.result;
        if (!cursor) return;
        if (!live.has(cursor.key)) {
          store.delete(cursor.key);
          imageCache.delete(cursor.key);
        }
        cursor.continue();
      };
    });
  }

  async function wallpaper(photo) {
    if (previousWallpaper === photo) return;
    previousWallpaper = photo;
    document.documentElement.style.removeProperty("--photo");
    if (!photo) return;
    try {
      const image = await readImage(photo);
      if (previousWallpaper === photo) document.documentElement.style.setProperty("--photo", 'url("' + image + '")');
    } catch {
      previousWallpaper = null;
      notify("Не удалось открыть фото для фона.");
    }
  }

  async function resize(file, max, icon = false) {
    const bitmap = await createImageBitmap(file);
    try {
      const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      return canvas.toDataURL(icon ? "image/png" : "image/jpeg", 0.81);
    } finally {
      bitmap.close();
    }
  }

  // Sample only the decoded local icon. Group similar pixels and favour
  // distinct accents over transparent edges and neutral background pixels.
  function sampleIcon(image) {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 24;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(image, 0, 0, 24, 24);
    const pixels = ctx.getImageData(0, 0, 24, 24).data;
    const bins = new Map();
    let light = 0, weight = 0;
    for (let i = 0; i < pixels.length; i += 4) {
      const alpha = pixels[i + 3] / 255;
      if (alpha < .35) continue;
      const r = pixels[i], g = pixels[i+1], b = pixels[i+2];
      const key = (r >> 5) * 64 + (g >> 5) * 8 + (b >> 5);
      const bin = bins.get(key) || { rgb: [0,0,0], mass: 0 };
      bin.mass += alpha;
      bin.rgb[0] += r * alpha;
      bin.rgb[1] += g * alpha;
      bin.rgb[2] += b * alpha;
      bins.set(key, bin);
      weight += alpha;
      light += (.21*r + .72*g + .07*b) * alpha;
    }
    return {pixels, bins, weight, light};
  }

  // Only extend a consistent opaque edge. Transparent and multicolored
  // artwork retains its own silhouette and the normal contrast treatment.
  function edgeColor(pixels) {
    const samples=[];
    for (let y=0;y<24;y++) for(let x=0;x<24;x++) {
      if (x!==0 && x!==23 && y!==0 && y!==23) continue;
      const i=4*(24*y+x);
      if (pixels[i+3]>230) samples.push([pixels[i],pixels[i+1],pixels[i+2]]);
    }
    if(samples.length<58) return null;
    const median=[0,1,2].map(c=>samples.map(rgb=>rgb[c]).sort((a,b)=>a-b)[samples.length>>1]);
    return samples.filter(rgb=>rgb.every((v,i)=>Math.abs(v-median[i])<24)).length>=samples.length*.82 ? median : null;
  }

  function tintIcon(link,symbol,image,compact) {
    if(symbol.classList.contains("user-color")) return;
    const {pixels,weight,light,bins}=sampleIcon(image);
    const edge=edgeColor(pixels);
    if(edge) {
      symbol.style.backgroundColor="rgb("+edge.join(" ")+")";
      return;
    }
    if(!weight) return;
    if(weight>560 && image.naturalWidth===image.naturalHeight) symbol.classList.add("full-art");
    else if(light/weight>185) symbol.classList.add("light-mark");
    else if(light/weight<85) symbol.classList.add("dark-mark");
    const palette=monogramPalette({bins,weight});
    if(!compact && palette) symbol.style.setProperty("--pigment","rgb("+palette.brand[0].join(" ")+")");
  }

  function luminance(rgb) {
    return rgb.reduce((sum, channel, i) => {
      const c = channel / 255;
      return sum + [.2126,.7152,.0722][i] * (c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4);
    }, 0);
  }

  function monogramPalette({bins, weight}) {
    const colors = [];
    for (const {rgb, mass} of [...bins.values()].sort((a,b) => b.mass - a.mass)) {
      if (mass < weight * .01 && colors.length) break;
      const color = rgb.map(v => Math.round(v / mass));
      if (colors.every(c => Math.hypot(...c.map((v,i) => v - color[i])) >= 54)) colors.push(color);
      if (colors.length === 3) break;
    }
    if (!colors.length) return null;
    const main = colors[0];
    const light = luminance(main) > .22;
    const mix = (a,b,t) => a.map((v,i) => Math.round(v * (1-t) + b[i] * t));
    const neutral = light ? [255,255,255] : [0,0,0];
    const secondary = colors[1] || mix(main, light ? [0,0,0] : [255,255,255], .28);
    const accent = colors[2] || mix(main, secondary, .48);
    // Linear-light interpolation keeps every point within the stops' luminance range.
    const stops = [secondary, main, accent].map((c,i) => {
      let result = mix(main, c, [.65,1,.76][i]);
      while (light ? luminance(result) < .23 : luminance(result) > .15) {
        result = mix(result, neutral, .1);
      }
      return result;
    });
    return {brand: [main, secondary, accent], stops, ink: light ? "#101010" : "#ffffff"};
  }

  const palettes = new Map();
  let placeholder;
  async function sampleFavicon(url) {
    const resource = new URL(api.runtime.getURL("_favicon/"));
    resource.searchParams.set("pageUrl", url);
    resource.searchParams.set("size", "32");
    const image = new Image();
    image.src = resource.href;
    await image.decode();
    return {...sampleIcon(image), image};
  }

  // Measure the mark, excluding transparent pixels and uniform margins.
  // Work on the same small sample used for palette extraction.
  function readableMark({pixels},width,height) {
    if(Math.max(width,height)<24) return false;
    const bg=edgeColor(pixels);
    let count=0,x0=24,y0=24,x1=-1,y1=-1,peak=0;
    for(let i=0;i<576;i++){
      const j=i*4,alpha=pixels[j+3];
      if(alpha<96) continue;
      const contrast=bg?Math.max(Math.abs(pixels[j]-bg[0]),Math.abs(pixels[j+1]-bg[1]),Math.abs(pixels[j+2]-bg[2])):255;
      if(contrast<42) continue;
      const x=i%24,y=Math.floor(i/24);
      x0=Math.min(x,x0);x1=Math.max(x,x1);
      y0=Math.min(y,y0);y1=Math.max(y,y1);
      count++;
      for(const k of [x?j-4:-1,y?j-96:-1]){
        if(k<0) continue;
        peak=Math.max(peak,Math.abs(alpha-pixels[k+3]));
        if(pixels[k+3]>95) for(let c=0;c<3;c++) peak=Math.max(peak,Math.abs(pixels[j+c]-pixels[k+c]));
      }
    }
    const w=width*(x1-x0+1)/24,h=height*(y1-y0+1)/24;
    return count>=12 && Math.max(w,h)>=22 && Math.min(w,h)>=10 &&
      Math.max(x1-x0+1,y1-y0+1)>=10 && (peak>=48 || Math.max(width,height)>=96);
  }

  function fitMark(symbol,image) {
    const size=Math.max(image.naturalWidth,image.naturalHeight);
    if(size>=160) return;
    symbol.classList.remove("full-art");
    symbol.classList.add("cached-mark");
    symbol.style.setProperty("--fit",size>=96?"80%":size>=64?"72%":size>=32?"54%":"38%");
    symbol.style.setProperty("--bitmap",size+"px");
  }

  function cachedIcon(url) {
    if (!nativeFavicons) return;
    if (!palettes.has(url)) {
      if (palettes.size >= 512) palettes.delete(palettes.keys().next().value);
      placeholder ??= sampleFavicon("https://tablo-placeholder.invalid/").catch(() => null);
      palettes.set(url, Promise.all([sampleFavicon(url), placeholder]).then(([sample, empty]) => {
        if (empty && sample.pixels.every((v,i) => v === empty.pixels[i])) return null;
        if (sample.weight < 3) return null;
        return {readable:readableMark(sample,sample.image.naturalWidth,sample.image.naturalHeight),image:sample.image, edge:edgeColor(sample.pixels),
          light:sample.light/sample.weight, palette:monogramPalette(sample)};
      }).catch(() => null));
    }
    return palettes.get(url);
  }

  async function paintFavicon(link,symbol,url,fallbackPalette,initials=false) {
    const result=await cachedIcon(url);
    if (!link.isConnected) return;
    if (initials || !result?.readable) {
      if (!symbol.classList.contains("user-color")) {
        const host = new URL(url).hostname;
        const palette=fallbackPalette || result?.palette;
        if(palette) return styleInitials(symbol,palette,board.prefs.pattern,host);
        const hue = Array.from(host).reduce((h,c)=>(h*31+c.charCodeAt(0))%360,0);
        const colors = [0,32,-28].map(offset => [0,120,240].map(phase =>
          Math.round(139+82*Math.cos((hue+offset-phase)*Math.PI/180))));
        const bins = colors.map((rgb,i)=>({mass:3-i,rgb:rgb.map(v=>v*(3-i))}));
        styleInitials(symbol,monogramPalette({bins,weight:6}),board.prefs.pattern,host);
      }
      return;
    }
    const {image, edge, light, palette} = result;
    const icon = image.cloneNode();
    icon.alt = "";
    icon.draggable = false;
    try { await icon.decode(); } catch { return; }
    if (!link.isConnected) return;
    if (!symbol.classList.contains("user-color")) {
      if (edge) symbol.style.backgroundColor = "rgb(" + edge.join(" ") + ")";
      else {
        const color = palette?.brand[0] || [130,130,130];
        const base = light > 158 ? "#20242b" : "#fafbfc";
        symbol.style.backgroundColor = "color-mix(in srgb, rgb(" + color.join(" ") + ") 12%, " + base + ")";
      }
    }
    icon.style.setProperty("--bitmap", Math.max(image.naturalWidth,image.naturalHeight) + "px");
    symbol.classList.add("has-logo","cached-mark");
    fitMark(symbol,image);
    symbol.replaceChildren(icon);
  }

  function styleInitials(symbol, palette, mode, host) {
    const shapes = ["mosaic","slices","arcs","blocks","circles","cross","stripes","solid"];
    let hash = 0;
    for (const c of host.replace(/^www\./i, "")) hash = (Math.imul(hash, 31) + c.codePointAt(0)) >>> 0;
    symbol.dataset.pattern = mode === "mix" ? shapes[hash % shapes.length] : mode;
    const gradient = mode === "gradient";
    const [main, second, third] = gradient ? palette.stops : palette.brand;
    symbol.style.setProperty("--base-ink", "rgb(" + main.join(" ") + ")");
    symbol.style.setProperty("--second-ink", "rgb(" + second.join(" ") + ")");
    symbol.style.setProperty("--third-ink", "rgb(" + third.join(" ") + ")");
    symbol.style.color = gradient ? palette.ink : luminance(main) > .179 ? "#000" : "#fff";
  }

  function previewPatterns(mode) {
    const samples = [
      [[35,67,182],[255,188,47],[254,93,76]],
      [[255,191,56],[20,110,84],[255,90,58]],
      [[29,54,55],[117,215,181],[239,166,209]]
    ];
    document.querySelectorAll(".pattern-preview span").forEach((el,i) => {
      const bins = samples[i].map((rgb,j) => ({mass:3-j, rgb:rgb.map(v => v*(3-j))}));
      styleInitials(el, monogramPalette({bins, weight:6}), mode, String(i));
    });
  }

  const lazyImages = new WeakMap();
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      observer.unobserve(entry.target);
      const load = lazyImages.get(entry.target);
      lazyImages.delete(entry.target);
      if (load) load();
    }
  }, { rootMargin: "150px" });

  function decorate(link, symbol, tile, compact) {
    if (tile.color) {
      link.style.setProperty("--custom-color", tile.color);
      symbol.classList.add("user-color");
    }
    if(tile.useInitials){
      if(tile.color){
        const [r,g,b]=tile.color.slice(1).match(/../g).map(x=>parseInt(x,16)/255);
        const [R,G,B]=[r,g,b].map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
        symbol.style.color=.2126*R+.7152*G+.0722*B>.179?"#000":"#fff";
        return;
      }
      return paintFavicon(symbol,symbol,tile.url,null,true);
    }
    const preview = !compact && tile.usePreview && tile.preview;
    const source = preview || tile.icon;

    lazyImages.set(link, async () => {
      if (!link.isConnected) return;
      try {
        const src = source && await readImage(source);
        if (!link.isConnected) return;
        if (!src) return paintFavicon(link, symbol, tile.url);
        const image = new Image();
        image.alt = "";
        image.draggable = false;
        image.src = src;
        await image.decode();
        if (!link.isConnected) return;
        if (!preview && tile.autoIcon) {
          const sample=sampleIcon(image);
          if(!readableMark(sample,image.naturalWidth,image.naturalHeight))
            return paintFavicon(link,symbol,tile.url,monogramPalette(sample));
          if(Math.max(image.naturalWidth,image.naturalHeight)<=32){
            const cached=await cachedIcon(tile.url);
            if(cached?.readable && cached.image.naturalWidth>image.naturalWidth)
              return paintFavicon(link,symbol,tile.url);
            if(!link.isConnected) return;
          }
        }
        if (!preview && image.naturalHeight > image.naturalWidth) image.classList.add("portrait");
        symbol.classList.add(preview ? "site-preview" : "has-logo");
        symbol.replaceChildren(image);
        if (!preview) {
          tintIcon(link, symbol, image, compact);
          if(tile.autoIcon) fitMark(symbol, image);
        }
      } catch {
        if (!symbol.querySelector("img")) return paintFavicon(link, symbol, tile.url);
      }
    });
    observer.observe(link);
  }

  async function compareIcon(url,candidate,current) {
    const original=(current.usePreview && current.preview) || current.icon;
    const cached=await cachedIcon(url);
    const previous=original ? await readImage(original).catch(()=>null) : cached?.image.src;
    const before=new Image(), after=new Image();
    if(previous) before.src=previous;
    after.src=candidate;
    await Promise.all([before.decode().catch(()=>{}),after.decode()]);
    if(current!==draft || !$("#tile-form").closest("dialog").open) return false;
    const size=img=>Math.max(img.naturalWidth,img.naturalHeight);
    const illegible=!readableMark(sampleIcon(after),after.naturalWidth,after.naturalHeight);
    const blocked=illegible || size(after)<48 || (!current.usePreview && size(after)<size(before)) || previous===candidate;
    const dialog=element("dialog","icon-compare");
    dialog.setAttribute("aria-label","Сравнение значков");
    const row=element("div","compare-pair");
    for(const [img,title,auto] of [[before,"Сейчас",!original || current.autoIcon],[after,"Найдено",true]]){
      const box=element("div","compare-item");
      const mark=element("span","tile-icon has-logo");
      if(size(img)){
        img.alt=title;
        mark.append(img);
        if(img.naturalHeight>img.naturalWidth) img.classList.add("portrait");
        if(auto) fitMark(mark,img);
      } else mark.textContent="—";
      box.append(mark,element("span","",title),element("small","",size(img)?img.naturalWidth+" × "+img.naturalHeight+" px":"Без изображения"));
      row.append(box);
    }
    const actions=element("div","dialog-actions");
    dialog.append(element("h2","","Сравнение значков"),row,element("p","media-hint",
      previous===candidate?"Уже используется этот значок.":blocked?"Значок слишком мелкий или нечёткий. Текущее оформление сохранено.":"Замена вступит в силу после сохранения карточки."),actions);
    document.body.append(dialog);
    return new Promise(resolve=>{
      actions.append(button("Оставить текущий","button subtle",()=>dialog.close("keep")));
      if(!blocked) actions.append(button("Выбрать новый","button",()=>dialog.close("replace")));
      dialog.onclose=()=>{dialog.remove();resolve(dialog.returnValue==="replace");};
      dialog.showModal();
    });
  }

  function buildEditor() {
    const panel = element("div", "media-editor");
    const sample = element("div", "media-sample");
    const controls = element("div", "media-controls");
    const color = element("input");
    color.type = "color";
    color.setAttribute("aria-label", "Цвет значка");
    color.oninput = () => { draft.color = color.value; refresh(); };
    const file = element("input");
    file.type = "file";
    file.hidden = true;
    file.accept = "image/png,image/jpeg,image/webp";
    const icon = button("Свой значок", "button", () => file.click());
    const remove = button("Сбросить", "button subtle", () => { draft = {}; refresh(); });
    const choice=element("label","check","Показывать снимок вместо значка");
    const toggle=element("input");
    toggle.type="checkbox";
    toggle.onchange=()=>{draft.usePreview=toggle.checked;if(toggle.checked) delete draft.useInitials;refresh();};
    choice.prepend(toggle);
    const removePreview = button("Убрать превью", "button subtle", () => { delete draft.preview; refresh(); });
    const hint = element("p", "media-hint", "Для превью открой сайт и нажми значок «Табло» на панели браузера.");
    file.onchange = async () => {
      const image = file.files[0];
      if (!image) return;
      file.value = "";
      const activeDraft = draft;
      const submit = $("#tile-form button[type=submit]");
      submit.disabled = hd.disabled = true;
      try {
        const result = await resize(image, 192, true);
        if (activeDraft !== draft) return;
        draft.icon = result;
        delete draft.autoIcon;
        delete draft.useInitials; draft.usePreview=false;
        refresh();
      } catch {
        $("#tile-error").textContent = "Выбери изображение JPEG, PNG или WebP.";
      } finally {
        submit.disabled = hd.disabled = false;
      }
    };
    const hd = button("Найти значок", "button subtle", async () => {
      const current = draft;
      const input = $("#tile-form input[name=url]");
      const value = input.value;
      const submit = $("#tile-form button[type=submit]");
      const error = $("#tile-error");
      error.textContent = "";
      hd.textContent = "Ищем…";
      hd.disabled = submit.disabled = icon.disabled = true;
      try {
        const image = await findArtwork(siteUrl(value));
        if (current !== draft || input.value !== value) return;
        if(!await compareIcon(siteUrl(value),image,current)) return;
        if(current!==draft || input.value!==value) return;
        draft.icon = image;
        draft.autoIcon = true;
        delete draft.useInitials; draft.usePreview=false;
        await refresh();
      } catch (e) {
        if (current === draft) error.textContent = /[а-я]/i.test(e.message) ? e.message : "Проверь адрес и разрешение сайта.";
      } finally {
        hd.textContent = "Найти значок";
        hd.disabled = submit.disabled = icon.disabled = false;
      }
    });
    hd.title = "Запросить у сайта крупную иконку и заменить превью после сохранения";
    const browserIcon=button("Значок браузера","button subtle",()=>{
      delete draft.icon;
      delete draft.autoIcon;
      delete draft.useInitials; draft.usePreview=false;
      refresh();
    });
    const initials=button("Показать инициалы","button subtle",()=>{
      draft.useInitials=!draft.useInitials;
      draft.usePreview=false;
      refresh();
    });
    for(const input of $("#tile-form").querySelectorAll("input[name=url],input[name=title]")){
      input.addEventListener("input",()=>{if(draft?.useInitials) refresh();});
    }
    controls.append(color, initials, hd, icon, browserIcon, choice, removePreview, remove, file);
    panel.append(sample, controls, hint);
    $("#tile-error").before(panel);
    return { sample, color, initials, browserIcon, remove, removePreview, hint, choice, toggle };
  }

  async function refresh() {
    const item = draft;
    editor.initials.textContent=item.useInitials?"Показать значок":"Показать инициалы";
    editor.initials.setAttribute("aria-label",editor.initials.textContent);
    editor.choice.hidden=!item.preview;
    editor.toggle.checked=!!item.usePreview;
    const source = (item.usePreview && item.preview) || item.icon;
    editor.sample.replaceChildren();
    editor.sample.style.backgroundColor = item.color || "";
    editor.color.value = item.color || "#c6ddce";
    editor.browserIcon.hidden=!nativeFavicons || (!item.icon && !item.usePreview);
    editor.remove.hidden = !item.icon && !item.color;
    editor.removePreview.hidden = !item.preview;
    editor.hint.hidden = !!item.preview;
    if(item.useInitials){
      const fields=$("#tile-form").elements;
      try{
        const tile={...item,url:siteUrl(fields.url.value),title:fields.title.value.trim()};
        const mark=monogram(tile);
        editor.sample.append(mark);
        decorate(editor.sample,mark,tile,false);
      }catch{editor.sample.textContent=fields.title.value.trim().slice(0,2).toUpperCase() || "АБ";}
      return;
    }
    if (!source) {
      try {
        const cached=await cachedIcon(siteUrl($("#tile-form input[name=url]").value));
        if(cached && draft===item && !item.useInitials && !item.icon && !item.usePreview) editor.sample.replaceChildren(cached.image.cloneNode());
      } catch {}
      return;
    }
    try {
      const image = new Image();
      image.alt = "Оформление плитки";
      image.src = await readImage(source);
      if (item === draft && !item.useInitials && source === ((draft.usePreview && draft.preview) || draft.icon)) editor.sample.replaceChildren(image);
    } catch {
      $("#tile-error").textContent = "Не удалось открыть изображение.";
    }
  }

  function edit(tile) {
    editor ??= buildEditor();
    draft = fields(tile || {});
    refresh();
  }

  async function acceptCapture() {
    const key = location.hash.slice(1);
    if (!/^capture-[0-9a-f-]{36}$/.test(key)) return;
    history.replaceState(null, "", location.pathname);
    try {
      const result = (await api.storage.session.get(key))[key];
      await api.storage.session.remove(key);
      if (!result || result.error) return notify(result?.error || "Превью больше недоступно.");
      const raw = atob(result.image.split(",")[1]);
      const bytes = Uint8Array.from(raw, char => char.charCodeAt(0));
      const preview = await resize(new Blob([bytes], { type: "image/jpeg" }), 560);
      const existing = board.tiles.find(tile => siteUrl(tile.url) === result.url);
      editTile(existing);
      if (!existing) {
        ui.tileForm.elements.url.value = result.url;
        ui.tileForm.elements.title.value = result.title;
      }
      draft.preview = preview;
      delete draft.useInitials; draft.usePreview = true;
      refresh();
    } catch {
      notify("Не удалось подготовить превью.");
    }
  }

  return { legible: canvas=>readableMark(sampleIcon(canvas),canvas.width,canvas.height), readImage, previewPatterns, reference, fields, externalize, embed, validateImport, prune, wallpaper, resize, decorate, edit, values: () => fields(draft), acceptCapture };
})();
