// 🆘 SOS sheet (F1, MATCH_LIST #36, Chu 15 Dec): one tap on SOS in Navigate opens it; no hold to open.
// Three equal options, no main one: most riders are foreigners without Thai, and some won't want to call,
// so the rider picks what to do first:
//  - Call for help: 1155 Tourist Police (English) first, then 1669 and 191. Each opens the phone's dialer (tel:).
//    Numbers checked 15 Dec against smartraveller.gov.au, gov.uk (Thailand: getting help) and thethaiger.com.
//  - Send my location: a map link through LINE, WhatsApp or the phone's share window (needs signal).
//  - Show my coordinates, big, to read out or show a Thai speaker (works with no signal).
// In a Ride together group only, a 4th: Alert my group = the group's 🆘, still a 2 s hold (ride.js, window.cnxRide).
// Only shown in the F1 look (f1-sos.css); the other looks keep what they had.
(function () {
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const CALLS = [
    ["1155", "Tourist Police", "speaks English"],
    ["1669", "Medical emergency", "ambulance"],
    ["191", "Police", ""],
  ];
  let box = null, getPos = null, tick = 0;

  function open(pos) {
    getPos = pos || (() => null);
    if (!box) {
      box = document.createElement("div"); box.className = "sossheet"; box.hidden = true;
      box.setAttribute("role", "dialog"); box.setAttribute("aria-label", "SOS");
      box.addEventListener("click", e => { if (e.target === box) close(); });
      document.body.appendChild(box);
      if (window.L) { L.DomEvent.disableClickPropagation(box); L.DomEvent.disableScrollPropagation(box); }
    }
    paint(); box.hidden = false;
    clearInterval(tick); tick = setInterval(paintWhere, 3000);  // the coordinates follow the GPS while open
  }
  function close() { if (box) box.hidden = true; clearInterval(tick); }

  const where = () => { const p = getPos(); return p && isFinite(p.lat) ? p : null; };
  const fmt = p => `${p.lat.toFixed(5)}, ${p.lng.toFixed(5)}`;
  const mapUrl = p => `https://maps.google.com/?q=${p.lat.toFixed(5)},${p.lng.toFixed(5)}`;

  function paint() {
    const R = window.cnxRide, inGroup = !!(R && R.inRide()), mine = !!(R && R.sosMine && R.sosMine());
    box.innerHTML = `<div class="ss-card">
      <div class="ss-head"><h2><b class="ss-ring">SOS</b>Get help</h2><button type="button" class="ss-x" aria-label="Close">✕</button></div>
      <p class="ss-sub">Pick what to do first.</p>
      <section class="ss-opt"><h3><b data-ic="phone"></b>Call for help</h3>
        ${CALLS.map(([n, w, s]) => `<a class="ss-call" href="tel:${n}"><b>${n}</b><span>${w}${s ? `<small>${s}</small>` : ""}</span></a>`).join("")}
      </section>
      <section class="ss-opt"><h3><b data-ic="share"></b>Send my location</h3>
        <div class="ss-send"><button type="button" data-send="line">LINE</button><button type="button" data-send="wa">WhatsApp</button><button type="button" data-send="share">Other app…</button></div>
        <p class="ss-note">Needs signal</p>
      </section>
      <section class="ss-opt"><h3><b data-ic="pin"></b>Show my coordinates</h3>
        <div class="ss-where"></div>
        <p class="ss-note">Read them out, or show this screen</p>
      </section>
      ${inGroup ? `<section class="ss-opt ss-group"><h3><b data-ic="group"></b>Alert my group</h3>
        <button type="button" class="ss-alert${mine ? " mine" : ""}">${mine ? "✓ I'm OK now" : "Hold 2 s for help"}</button></section>` : ""}
    </div>`;
    box.querySelector(".ss-x").onclick = close;
    box.querySelectorAll("[data-send]").forEach(b => b.onclick = () => send(b.dataset.send));
    paintWhere();
    const a = box.querySelector(".ss-alert");
    if (a) {
      if (mine) a.onclick = () => { R.setSos(false); close(); };
      else {  // same 2 s hold as the group's 🆘 (pocket and rain safe)
        let t = null;
        const up = () => { if (t) { clearTimeout(t); t = null; a.classList.remove("holding"); cnxToast("Hold it for 2 seconds.", 2500); } };
        a.addEventListener("pointerdown", e => { e.preventDefault(); a.classList.add("holding");
          t = setTimeout(() => { t = null; a.classList.remove("holding"); R.setSos(true); close(); }, 2000); });
        a.addEventListener("pointerup", up); a.addEventListener("pointerleave", up); a.addEventListener("pointercancel", up);
        a.addEventListener("contextmenu", e => e.preventDefault());
      }
    }
  }
  function paintWhere() {
    const w = box && box.querySelector(".ss-where"); if (!w) return;
    const p = where();
    w.innerHTML = p ? `<b>${fmt(p)}</b>` : `<span class="ss-wait">Waiting for GPS…</span>`;
  }
  async function send(how) {
    const p = where(); if (!p) return cnxToast("Waiting for GPS…", 3000);
    const text = `SOS: I need help. My location: ${fmt(p)}`, url = mapUrl(p), all = `${text} ${url}`;
    // in a new window, so Navigate keeps running behind it
    if (how === "line") window.open(`https://line.me/R/share?text=${encodeURIComponent(all)}`, "_blank");
    else if (how === "wa") window.open(`https://wa.me/?text=${encodeURIComponent(all)}`, "_blank");
    else await cnxShareLink(text, url);
  }

  window.cnxSOS = { open, close, refresh: () => { if (box && !box.hidden) paint(); } };
})();
