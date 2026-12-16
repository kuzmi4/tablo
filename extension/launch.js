// Leave navigation to the anchor. Only animate while the outgoing page is visible.
(() => {
  const effects = ["portal", "curtain", "rise", "prism"];
  let scene, previous;
  function chooseEffect() {
    // Remember across new tabs without storing any browsing information.
    try { previous = localStorage.getItem("tablo.lastEffect") || previous; } catch {}
    const choices = effects.filter(name => name !== previous);
    previous = choices[Math.floor(Math.random() * choices.length)];
    try { localStorage.setItem("tablo.lastEffect", previous); } catch {}
    return previous;
  }

  function clearScene() {
    scene?.remove();
    scene = null;
  }

  window.addEventListener("pagehide", clearScene);
  window.addEventListener("keydown", clearScene, true);
  window.addEventListener("pointerdown", clearScene, true);
  document.addEventListener("visibilitychange", clearScene);

  document.addEventListener("click", event => {
    if (event.defaultPrevented || event.button !== 0 || event.altKey || event.shiftKey ||
        document.documentElement.dataset.motion !== "true" ||
        matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const link = event.target.closest?.("#tiles a, #folder-tiles a");
    const icon = link?.querySelector(".tile-icon");
    if (!icon) return;
    if (link.target === "_blank" || event.metaKey || event.ctrlKey) {
      icon.animate([{scale:"1"}, {scale:".91"}, {scale:"1"}], 210);
      return;
    }

    clearScene();
    const box = icon.getBoundingClientRect();
    if (!box.width || !box.height) return;
    const style = getComputedStyle(icon);
    const x = box.left + box.width / 2;
    const y = box.top + box.height / 2;
    const size = Math.min(112, innerWidth / 4, innerHeight / 4);
    const layer = document.createElement("div");
    layer.className = "launch";
    layer.popover = "manual";
    layer.setAttribute("aria-hidden", "true");
    layer.style.setProperty("--origin", x + "px " + y + "px");
    layer.style.setProperty("--accent", style.getPropertyValue("--pigment") ||
      style.getPropertyValue("--base-ink") || style.getPropertyValue("--custom-color") || style.backgroundColor);

    const mark = icon.cloneNode(true);
    Object.assign(mark.style, {
      width: box.width + "px", height: box.height + "px", fontSize: style.fontSize,
      borderRadius: style.borderRadius, background: style.background, color: style.color
    });
    const caption = document.createElement("span");
    caption.className = "launch-host";
    caption.textContent = link.hostname.replace(/^www\./i, "");
    caption.style.marginTop = size / 2 + 24 + "px";
    // Enlarge a soft copy behind the original so small favicons stay legible.
    const echo = mark.cloneNode(true);
    echo.classList.add("launch-echo");
    const effect = chooseEffect();
    layer.dataset.effect = effect;
    layer.append(echo, mark, caption);
    document.body.append(layer);
    scene = layer;
    layer.showPopover();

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
    // A cancelled or stalled navigation must never leave the board covered.
    layer.animate([{opacity:1}, {opacity:0}], {delay:1800, duration:220, fill:"forwards"}).onfinish = () => {
      if (scene === layer) clearScene();
    };
  });
})();
