// Slide player (Pavel 12/1): plays a PowerPoint right in the page, as pictures — no download, no app.
// Each slide = Pavel's words redrawn in the Paper look (research/pavel_2026-12-01/paper: gen.py → render.js → 1600 px WebP, ~50 KB each), slides/<deck>/01.webp …
// Markup: <div class="deck" data-deck="ride-rules" data-n="14" data-pptx="Group-Ride-Rules-v1.pptx" data-mb="1.1"></div>
// Controls: tap the slide = full screen (then tap right/left side to turn pages), ◀ ▶ buttons, swipe, arrow keys,
// ⛶ full screen / ✕ Close (iPhone can't do real full screen for a page, so the player fills the window instead).
// Only the slide on screen and its neighbours are fetched, so the page stays light; nothing here touches the offline map.
(() => {
  const css = `
.deck { margin: 0 0 26px; }
.deck .stage { position: relative; aspect-ratio: 16 / 9; background: #fff; border: 1px solid var(--line); border-radius: 10px; overflow: hidden; touch-action: pan-y; user-select: none; -webkit-user-select: none; cursor: pointer; }
.deck .stage img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: contain; display: block; -webkit-user-drag: none; }
.deck .bar { display: flex; align-items: center; gap: 8px; margin-top: 8px; }
.deck button { font: inherit; font-weight: 700; font-size: 18px; min-width: 44px; height: 44px; padding: 0 12px; border-radius: 10px; border: 1px solid var(--line); background: var(--surface); color: var(--text); cursor: pointer; }
.deck button:disabled { opacity: .35; cursor: default; }
.deck .count { min-width: 64px; text-align: center; font-weight: 700; font-variant-numeric: tabular-nums; }
.deck .fsb { margin-left: auto; font-size: 15px; }
.deck .dl { display: inline-block; margin-top: 6px; color: var(--muted); font-size: 14px; }
.deck.fs { position: fixed; inset: 0; z-index: 9999; margin: 0; background: #000; display: flex; flex-direction: column; padding: env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left); }
.deck.fs .stage { flex: 1; aspect-ratio: auto; border: 0; border-radius: 0; background: #000; }
.deck.fs .bar { margin: 0; padding: 8px 12px 12px; }
.deck.fs .count { color: #fff; }
.deck.fs .dl { display: none; }
.deck:fullscreen { background: #000; }
.deck .turn { display: none; }
/* Chu 12/2: phone held sideways = slide fills the screen; buttons move to the black edge so nothing covers the slide */
@media (orientation: landscape) and (max-height: 500px) {
  .deck.fs .bar { position: absolute; top: 0; right: 0; bottom: 0; flex-direction: column; justify-content: space-between; padding: 10px 8px; pointer-events: none; }
  .deck.fs .bar > * { pointer-events: auto; }
  .deck.fs .prev, .deck.fs .next, .deck.fs .fsb .t { display: none; }
  .deck.fs .fsb { order: -1; margin: 0; min-width: 44px; padding: 0; background: rgba(255,255,255,.14); color: #fff; border-color: rgba(255,255,255,.35); }
  .deck.fs .count { min-width: 0; font-size: 13px; color: rgba(255,255,255,.75); }
}
/* full screen with the phone upright: a hint to turn it */
@media (orientation: portrait) and (max-width: 600px) {
  .deck.fs .turn { display: block; position: absolute; top: calc(env(safe-area-inset-top) + 18px); left: 0; right: 0; text-align: center; color: rgba(255,255,255,.8); font-size: 15px; pointer-events: none; }
}`;
  const st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);

  document.querySelectorAll(".deck").forEach(el => {
    const name = el.dataset.deck, n = +el.dataset.n, base = `../slides/${name}/`;
    const src = i => `${base}${String(i + 1).padStart(2, "0")}.webp${el.dataset.v ? "?v=" + el.dataset.v : ""}`;  // data-v: bump when the slides change, so phones fetch the new pictures at once
    el.innerHTML = `<div class="stage" role="img"><img alt=""></div><div class="turn">↻ Turn your phone sideways for a bigger slide</div>
<div class="bar"><button class="prev" aria-label="Previous slide">◀</button><span class="count"></span><button class="next" aria-label="Next slide">▶</button><button class="fsb" aria-label="Full screen">⛶<span class=t> Full screen</span></button></div>` +
      (el.dataset.pptx ? `<a class="dl" href="${base}${el.dataset.pptx}" download>PowerPoint file (${el.dataset.mb} MB)</a>` : "");
    const stage = el.querySelector(".stage"), img = stage.querySelector("img"), count = el.querySelector(".count");
    const prev = el.querySelector(".prev"), next = el.querySelector(".next"), fsb = el.querySelector(".fsb");
    let i = 0, fsAt = 0;
    const warm = k => { if (k >= 0 && k < n) new Image().src = src(k); };
    const show = k => {
      i = Math.max(0, Math.min(n - 1, k));
      img.src = src(i); img.alt = `Slide ${i + 1} of ${n}`; stage.setAttribute("aria-label", img.alt);
      count.textContent = `${i + 1} / ${n}`; prev.disabled = i === 0; next.disabled = i === n - 1;
      warm(i + 1); warm(i - 1);
    };
    prev.onclick = () => show(i - 1);
    next.onclick = () => show(i + 1);
    // tap: right two-thirds = next, left third = back (like flicking through photos)
    let sx = null, sy = 0, moved = false;
    stage.addEventListener("pointerdown", e => { sx = e.clientX; sy = e.clientY; moved = false; });
    stage.addEventListener("pointermove", e => { if (sx !== null && Math.abs(e.clientX - sx) > 10) moved = true; });
    stage.addEventListener("pointerup", e => {
      if (sx === null) return;
      const dx = e.clientX - sx, dy = e.clientY - sy; sx = null;
      if (moved && Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) return show(i + (dx < 0 ? 1 : -1));  // swipe
      if (!moved) {
        // Chu 12/2: tap the slide on the page = it opens full screen by itself; in full screen a tap turns the page
        if (!isFs()) return setFs(true);
        const r = stage.getBoundingClientRect(); show(i + (e.clientX - r.left < r.width / 3 ? -1 : 1));
      }
    });
    stage.addEventListener("pointercancel", () => { sx = null; });
    // full screen: the real thing where the phone allows it; iPhone Safari doesn't for pages, so fill the window instead
    const isFs = () => document.fullscreenElement === el || el.classList.contains("fs");
    const setFs = on => {
      if (on) {
        // the player always fills the window at once (works on every phone); real full screen on top where allowed
        el.classList.add("fs"); fsAt = Date.now();
        if (el.requestFullscreen && document.fullscreenEnabled) el.requestFullscreen().catch(() => {});
        try { screen.orientation.lock("landscape").catch(() => {}); } catch (e) {}
      } else {
        if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
        el.classList.remove("fs");
      }
      document.body.style.overflow = on ? "hidden" : "";
    };
    fsb.onclick = () => setFs(!isFs());
    const label = () => { const on = isFs(); fsb.innerHTML = on ? "✕<span class=t> Close</span>" : "⛶<span class=t> Full screen</span>"; fsb.setAttribute("aria-label", on ? "Close full screen" : "Full screen"); };
    document.addEventListener("fullscreenchange", () => {
      if (document.fullscreenElement === el) el.classList.add("fs");
      // left real full screen (Android Back, Esc): close the player too, unless the browser itself dropped it at once
      else if (!document.fullscreenElement && Date.now() - fsAt > 1000) { el.classList.remove("fs"); document.body.style.overflow = ""; }
    });
    // turn the phone sideways while the slides are on screen = full screen by itself; turn it back = back to the page
    let seen = false, byTurn = false;
    new IntersectionObserver(es => { seen = es[0].intersectionRatio > 0.4; }, { threshold: [0, 0.4, 1] }).observe(stage);
    const land = matchMedia("(orientation: landscape) and (max-height: 500px)");
    const onTurn = () => {
      if (land.matches) { if (!isFs() && seen) { byTurn = true; setFs(true); } }
      else if (byTurn) { byTurn = false; if (isFs()) setFs(false); }
    };
    land.addEventListener ? land.addEventListener("change", onTurn) : land.addListener(onTurn);
    new MutationObserver(label).observe(el, { attributes: true, attributeFilter: ["class"] });
    // arrow keys when the deck is in view (or full screen); Esc closes the iPhone-style full screen
    document.addEventListener("keydown", e => {
      if (e.target.closest && e.target.closest("input, textarea")) return;
      const r = el.getBoundingClientRect(), inView = r.bottom > 0 && r.top < innerHeight;
      if (!inView && !isFs()) return;
      if (e.key === "ArrowRight") { show(i + 1); e.preventDefault(); }
      else if (e.key === "ArrowLeft") { show(i - 1); e.preventDefault(); }
      else if (e.key === "Escape" && el.classList.contains("fs") && !document.fullscreenElement) setFs(false);
    });
    show(0);
  });
})();
