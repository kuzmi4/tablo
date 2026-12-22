// Leave navigation to the anchor. Only animate while the outgoing page is visible.
(() => {
  const effects = ["portal", "curtain", "rise", "prism"];
  const messages = [
    "Пока ждём, как бы ты назвал браузер для улиток?",
    "Если бы у интернета был звук, он бы щёлкал или шуршал?",
    "Сколько вкладок у тебя открыто? Попробуй угадать, не глядя.",
    "Если бы можно было оставить всего три закладки, какие бы ты выбрал?",
    "Помнишь первый сайт, который добавил в избранное?"
  ];
  let scene, previous, timer, frame = null;
  function chooseEffect() {
    // Remember across new tabs without storing any browsing information.
    try { previous = localStorage.getItem("tablo.lastEffect") || previous; } catch {}
    const choices = effects.filter(name => name !== previous);
    previous = choices[Math.floor(Math.random() * choices.length)];
    try { localStorage.setItem("tablo.lastEffect", previous); } catch {}
    return previous;
  }

  function clearScene() {
    if (frame !== null) cancelAnimationFrame(frame);
    frame = null;
    clearTimeout(timer);
    scene?.close();
    scene?.remove();
    scene = null;
  }

  window.addEventListener("pagehide", clearScene);
  window.addEventListener("pageshow", event => {
    if (event.persisted) clearScene();
  });

  document.addEventListener("click", event => {
    if (event.defaultPrevented || event.button !== 0 || event.altKey || event.shiftKey ||
        document.documentElement.dataset.motion !== "true") return;
    const link = event.target.closest?.("#tiles a, #folder-tiles a");
    if (!link) return;
    const newTab = link.target === "_blank" || event.metaKey || event.ctrlKey;

    // Let the browser activate the link before measuring or drawing anything.
    if (frame !== null) cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      frame = null;
      if (!link.isConnected || document.hidden ||
          matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      const icon = link.querySelector(".tile-icon");
      if (!icon) return;
      if (newTab) {
        icon.animate([{scale:"1"}, {scale:".91"}, {scale:"1"}], 210);
        return;
      }
      showScene(link, icon);
    });
  });

  function showScene(link, icon) {
    clearScene();
    const box = icon.getBoundingClientRect();
    if (!box.width || !box.height) return;
    const style = getComputedStyle(icon);
    const x = box.left + box.width / 2;
    const y = box.top + box.height / 2;
    const size = Math.min(112, innerWidth / 4, innerHeight / 4);
    const layer = document.createElement("dialog");
    layer.className = "launch";
    layer.setAttribute("aria-label", "Открывается сайт");
    layer.style.setProperty("--origin", x + "px " + y + "px");
    layer.style.setProperty("--accent", style.getPropertyValue("--pigment") ||
      style.getPropertyValue("--base-ink") || style.getPropertyValue("--custom-color") || style.backgroundColor);

    const mark = icon.cloneNode(true);
    Object.assign(mark.style, {
      width: box.width + "px", height: box.height + "px", fontSize: style.fontSize,
      borderRadius: style.borderRadius, background: style.background, color: style.color
    });
    const info = document.createElement("div");
    info.className = "launch-info";
    info.style.marginTop = size / 2 + 22 + "px";
    const caption = document.createElement("div");
    caption.className = "launch-host";
    caption.textContent = "Открываем " + link.hostname.replace(/^www\./i, "") + "…";
    caption.tabIndex = -1;
    caption.autofocus = true;
    const message = document.createElement("p");
    message.className = "launch-message";
    message.setAttribute("role", "status");
    const cancel = document.createElement("button");
    cancel.type = "button";
    cancel.className = "button subtle";
    cancel.textContent = "Отменить";
    cancel.setAttribute("aria-keyshortcuts", "Escape");
    function stop(event) {
      event.preventDefault();
      window.stop();
      clearScene();
    }
    cancel.addEventListener("click", stop);
    layer.addEventListener("cancel", stop);
    info.append(caption, message, cancel);
    mark.setAttribute("aria-hidden", "true");
    // Enlarge a soft copy behind the original so small favicons stay legible.
    const echo = mark.cloneNode(true);
    echo.classList.add("launch-echo");
    echo.style.borderRadius = "0";
    const effect = chooseEffect();
    layer.dataset.effect = effect;
    layer.append(echo, mark, info);
    document.body.append(layer);
    scene = layer;
    layer.showModal();

    // Navigation has no fixed deadline. Only change the copy while waiting.
    let index = Math.floor(Math.random() * messages.length);
    function nextMessage() {
      if (scene !== layer) return;
      message.textContent = messages[index];
      index = (index + 1) % messages.length;
      timer = setTimeout(nextMessage, 9000);
    }
    timer = setTimeout(nextMessage, 4000);

    echo.animate([
      {transform: "scale(" + size / box.width + ")", opacity: 0},
      {opacity: .3, offset: .36},
      {transform: "scale(" + Math.hypot(innerWidth, innerHeight) / box.width + ")", opacity: .09}
    ], {delay: 220, duration: 900, easing: "cubic-bezier(.22,.65,.3,1)", fill: "both"});
    const scale = size / box.width;
    const dx = x - innerWidth / 2;
    const dy = y - innerHeight / 2;
    const frames = [{transform: `translate(${dx}px,${dy}px)`}];
    if (effect === "curtain") {
      frames.push({transform: `translateX(${dx * .16}px) scale(${scale * .77})`, offset: .36});
    } else if (effect === "rise") {
      frames.push({transform: `translateY(-28px) scale(${scale * 1.08})`, offset: .55});
    } else if (effect === "prism") {
      frames.push({transform: `translate(${dx * .35}px,${dy * .35}px) perspective(600px) rotateY(-65deg) scale(${scale})`, offset: .28});
    }
    frames.push({transform: `scale(${scale})`});
    mark.animate(frames, {
      duration: effect === "portal" ? 420 : 520,
      easing: effect === "portal" ? "cubic-bezier(.19,1,.28,1)" : "cubic-bezier(.25,.65,.3,1)",
      fill: "forwards"
    });
  }
})();
