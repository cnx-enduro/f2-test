// ▶ Navigate, on a track page (Chu 11/19, picture first). One tap: location on, map turns with the route,
// screen stays awake, the track's map saves itself for no signal. On the map:
//  - small box top left: arrival time, progress, sun dot (green / amber < 30 min spare / red after dark);
//    tap = big box (✕ stop, ARRIVE, Dark badge, %, km to go), back to small after 8 s or another tap;
//    the Dark badge opens the sun box (dark at, you arrive, turn back by, battery). It opens by itself once
//    when the sun dot turns red.
//  - route: still to ride = thick blue with white ▶ arrows; already ridden = grey (surface colours off).
//  - stops and laterite ahead: from 2 km, distance in 100 m steps; the stop's pin pulses.
//  - off track (> 15 m for 20 s, only when the phone's own GPS is better than 15 m): red screen edge,
//    ⚠ OFF TRACK, green ← / → with metres to the track, red dots = the way you came since leaving it.
//  - (the thin green phone-direction line comes with location ON, common.js, so it is on here too)
//  - turns (Chu 11/26): from 500 m before a junction where the track turns, a box on top of the ahead list:
//    bent arrow + "200 m" counting down in 50 m steps + "Turn left"; 2 beeps + buzz at 200 m, 1 beep at the turn.
//    Turns come from tools/turns.py (track turns 35°+ where the offline map shows 3+ ways meeting), t.turns.
//  - ■ NAV asks (app.js navChoice): ↩ Ride back the way I came (t.back: the same track turned around) / ■ Stop / ✕ Cancel.
// Track up everywhere: the way ahead points up the screen.
const NAV = { OFF_M: 15, OFF_S: 20, AHEAD_KM: 2, SPEED_WINDOW_MIN: 15, SPEED_MIN_MOVING_MIN: 10, SMALL_AFTER_MS: 8000,
  TURN_SHOW_M: 500, TURN_BEEP_M: 200, TURN_NOW_M: 30, TURN_PAST_M: 25 };

// Sunset / sunrise (sun 0.833° below the horizon) for a day and place, worked out on the phone (no signal needed).
function sunsetAt(day, lat, lon) { return sunTimes(day, lat, lon).set; }
function sunTimes(day, lat, lon) {
  const R = Math.PI / 180, noon = new Date(day.getFullYear(), day.getMonth(), day.getDate(), 12);
  const n = Math.ceil(noon.getTime() / 864e5 + 2440587.5 - 2451545 + 0.0008);
  const J = n - lon / 360, M = (357.5291 + 0.98560028 * J) % 360;
  const C = 1.9148 * Math.sin(M * R) + 0.02 * Math.sin(2 * M * R) + 0.0003 * Math.sin(3 * M * R);
  const lam = (M + C + 180 + 102.9372) % 360;
  const transit = 2451545 + J + 0.0053 * Math.sin(M * R) - 0.0069 * Math.sin(2 * lam * R);
  const dec = Math.asin(Math.sin(lam * R) * Math.sin(23.4397 * R));
  const w = Math.acos((Math.sin(-0.833 * R) - Math.sin(lat * R) * Math.sin(dec)) / (Math.cos(lat * R) * Math.cos(dec)));
  const at = j => new Date((j - 2440587.5) * 864e5);
  return { rise: at(transit - w / (2 * Math.PI)), set: at(transit + w / (2 * Math.PI)) };
}

function startNavigate(o) {
  const { map, t } = o, R = Math.PI / 180, line = t.line, kmOf = o.kmOf;
  const box = map.getContainer(), loc = map.cnxLocate;
  const hhmm = d => `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  const dist = m => m >= 1000 ? (m / 1000).toFixed(1) + " km" : Math.max(10, Math.round(m / 10) * 10) + " m";
  const step50 = km => km >= 1 ? (Math.round(km * 10) / 10).toFixed(1) + " km" : Math.max(50, Math.round(km * 20) * 50) + " m";
  // "Slippery" road sign: red-edged triangle, a wheel skidding on wavy lines
  const SLIP = `<svg viewBox="0 0 32 28" width="32" height="28" aria-hidden="true"><path d="M16 2 30.5 26.5h-29z" fill="#fff" stroke="#d32f2f" stroke-width="3" stroke-linejoin="round"/>` +
    `<circle cx="16" cy="12.5" r="3.6" fill="none" stroke="#111" stroke-width="2"/><path d="M8.5 20.5c1.5-1.6 2.8 1.6 4.3 0s2.8 1.6 4.3 0 2.8 1.6 4.3 0M10 24c1.5-1.6 2.8 1.6 4.3 0s2.8 1.6 4.3 0 2.8 1.6 4.3 0" fill="none" stroke="#111" stroke-width="1.6" stroke-linecap="round"/></svg>`;
  const step100 = km => km >= 1 ? (Math.round(km * 10) / 10).toFixed(1) + " km" : Math.max(100, Math.round(km * 10) * 100) + " m";
  const brg = (a, b) => (Math.atan2(Math.sin((b[1] - a[1]) * R) * Math.cos(b[0] * R),
    Math.cos(a[0] * R) * Math.sin(b[0] * R) - Math.sin(a[0] * R) * Math.cos(b[0] * R) * Math.cos((b[1] - a[1]) * R)) / R + 360) % 360;
  const dest = (ll, h, m) => [ll[0] + m * Math.cos(h * R) / 111320, ll[1] + m * Math.sin(h * R) / (111320 * Math.cos(ll[0] * R))];
  const SUN = w => `<svg viewBox="0 0 24 16" width="${w}" height="${w * 2 / 3}" aria-hidden="true"><path d="M5 12a7 7 0 0 1 14 0z" fill="#ffb02e"/>` +
    (w > 20 ? `<path d="M12 1v2.5M3.8 4.4l1.8 1.8M20.2 4.4l-1.8 1.8M0.5 12h2M21.5 12h2" stroke="#ffb02e" stroke-width="1.8" stroke-linecap="round"/>` : "") +
    `<path d="M0 14.5h24" stroke="#fff" stroke-width="${w > 20 ? 1.6 : 2}"/></svg>`;
  const ARROW = left => `<svg viewBox="0 0 24 24" width="36" height="36" aria-hidden="true" style="transform:rotate(${left ? 180 : 0}deg)"><path d="M3 12h16m-7-8 8 8-8 8" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

  // ---- what's ahead on this track: stops and laterite as km ranges ----
  const kmAt = ll => kmOf(nearestOnLine(line, ll));
  const ahead = [
    ...t.pois.filter(p => p.kind !== "parking").map(p => ({ kind: ["water", "dust"].includes(p.kind) ? p.kind : "stop", name: p.name, from: p.km, to: p.kmTo ?? p.km, at: [p.lat, p.lon] })),
    // 📝 a rider reported it closed (Chu 11/28): warns from 2 km before, like a stop
    ...(t.news || []).filter(x => x.k === "closed" && x.km != null).map(x => ({ kind: "closed", name: x.n, from: x.km, to: x.km, t: x.t })),
    ...((t.surface && t.surface.laterite) || []).map(l => {
      const a = kmAt(l[0]), b = kmAt(l[l.length - 1]);
      return { kind: "laterite", name: "Laterite", from: Math.min(a, b), to: Math.max(a, b) };
    }),
  ];

  // ---- turns ahead (junctions only) ----
  const turns = (t.turns || []).slice().sort((a, b) => a.km - b.km), turnTold = {}, latTold = {};
  // bent arrow: a stem up, then the way you turn (by the real angle), arrow head at the end
  const TURN = (dir, deg) => {
    // F1, a plain turn (60–120°): the arrow drawn as in gpt_F1_navigating2 (Chu 16 Dec: "exactly same"): a thick stem,
    // a round outer corner, a flat arm and a big solid head; a left turn is the same arrow mirrored
    if (document.documentElement.classList.contains("f1lay") && deg >= 60 && deg <= 120)
      return `<svg class="turnic f1turn gpt" viewBox="0 0 215 220" width="78" height="80" aria-hidden="true"><path ${dir === "L" ? 'transform="matrix(-1 0 0 1 215 0)" ' : ""}` +
        `d="M0 212V133Q0 46 87 46H140V4Q140 0 144 3L212 68Q215 72 212 76L144 141Q140 144 140 140V98H73Q52 98 52 119V212Q52 220 44 220H8Q0 220 0 212Z" fill="currentColor"/></svg>`;
    if (document.documentElement.classList.contains("f1lay")) {  // F1 (gpt_F1_navigating2): a thick curved arrow with a solid head, still by the real angle
      const a = Math.min(150, Math.max(35, deg)) * (dir === "L" ? -1 : 1) * R, g = dir === "L" ? -1 : 1, k = Math.max(0, Math.min(1, (deg - 90) / 60)), sx = 16 - g * (4 + 4 * k);  // stem leans away so the turn fits
      const cx = sx, cy = 12, ex = sx + 12 * Math.sin(a) + g * 6 * k, ey = 18 - 12 * Math.cos(a) - 3;
      const ang = Math.atan2(ey - cy, ex - cx), tip = [ex + 6.5 * Math.cos(ang), ey + 6.5 * Math.sin(ang)];
      const side = s => [ex + 5.6 * Math.cos(ang + s * Math.PI / 2), ey + 5.6 * Math.sin(ang + s * Math.PI / 2)].map(v => v.toFixed(1)).join(" ");
      return `<svg class="turnic f1turn" viewBox="0 0 32 32" width="40" height="40" aria-hidden="true"><path d="M${sx.toFixed(1)} 30V19Q${cx.toFixed(1)} ${cy} ${ex.toFixed(1)} ${ey.toFixed(1)}" ` +
        `fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round"/><path d="M${side(1)}L${tip.map(v => v.toFixed(1)).join(" ")}L${side(-1)}Z" fill="currentColor" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>`;
    }
    const a = Math.min(150, Math.max(35, deg)) * (dir === "L" ? -1 : 1) * R, ex = 16 + 11 * Math.sin(a), ey = 15 - 11 * Math.cos(a);
    const hx = h => (ex + 6 * Math.sin(a + h * R)).toFixed(1), hy = h => (ey - 6 * Math.cos(a + h * R)).toFixed(1);
    return `<svg class="turnic" viewBox="0 0 32 32" width="40" height="40" aria-hidden="true"><path d="M16 30V15L${ex.toFixed(1)} ${ey.toFixed(1)}M${hx(150)} ${hy(150)}L${ex.toFixed(1)} ${ey.toFixed(1)}L${hx(-150)} ${hy(-150)}" ` +
      `fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  };
  const turnWord = d => d === "L" ? "Turn left" : "Turn right";

  // ---- the boxes on the map ----
  const ui = document.createElement("div");
  ui.className = "navui";
  ui.innerHTML = `
    <button type="button" class="navmini" aria-label="Arrival time. Tap for more"><b class="nm-eta">🏁 --:--</b>
      <span class="nm-cells"><span class="nmc-arr"><small>Arrive</small><b>–</b></span><span class="nmc-left"><b>${t.km} km</b><small>${document.documentElement.classList.contains("f1lay") ? "left" : "to go"}</small></span><b class="nmc-pct">–</b></span>
      <span class="nm-row"><span class="nm-prof" hidden></span><span class="nm-bar"><i></i></span>${SUN(16)}<i class="nm-dot"></i></span></button>
    <div class="navclock" aria-hidden="true"><svg viewBox="0 0 24 24" width="18" height="18"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2.6"/><path d="M12 7v5.5l3.5 2" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg><b></b><span class="nc-alt" hidden><svg viewBox="0 0 24 18" width="20" height="15" aria-hidden="true"><path d="M1 17 L8.5 5 L12.5 11 L15.5 7 L23 17 Z" fill="currentColor"/><path d="M8.5 5 L6.8 7.8 L10.3 7.8 Z" fill="#fff"/></svg><b class="na-m">–</b></span></div>
    <div class="navbig" hidden>
      <div class="nb-row"><span class="nb-eta"><small>Arrive</small><b>🏁 --:--</b></span>
        <span class="nb-sun">${SUN(26)}<span><small>Dark</small><b class="nb-dark">--:--</b></span><i class="nb-dot">✓</i></span></div>
      <div class="nb-bar"><i></i></div><div class="nb-foot"><b class="nb-pct">0%</b><span><b class="nb-left">${t.km} km</b> to go</span></div>
      <div class="nb-f1"><div class="nbf-time"><b class="nbf-eta">–</b><small>Arrive</small></div>
        <div class="nbf-cells"><span><b class="nbf-left">${t.km}</b><small>km left</small></span><span><b class="nbf-pct">–</b><i class="nbf-bar"><i></i></i></span><span class="nbf-dark">${SUN(22)}<b>--:--</b><small>Dark</small></span><span class="nbf-dur"><b>–</b></span></div>
        <p class="nbf-name"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M5 22V3" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/><path d="M5 4h15l-3 5 3 5H5z" fill="currentColor"/></svg><span></span></p></div>
    </div>
    <button type="button" class="navstop" aria-label="Stop navigating" title="Stop navigating"><i></i><span>${document.documentElement.classList.contains("f1lay") ? "End" : "NAV"}</span></button>
    <button type="button" class="navmenu" aria-label="Menu" title="Menu"><svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="M5 7h14M5 12h14M5 17h14" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg></button>
    <button type="button" class="navsos" aria-label="SOS: get help">SOS</button>
    <div class="navsun" hidden><button type="button" class="ns-x" aria-label="Close">✕</button><div class="ns-body"></div></div>
    <div class="navprof" hidden></div>
    <div class="navahead"></div>
    <div class="navoff" hidden></div>
    <div class="navglow" hidden></div>
    <p class="navtoast" hidden></p>
    <div class="navdark" hidden></div><div class="navwarn" hidden></div><p class="navmapmsg" hidden></p>`;
  box.appendChild(ui);
  L.DomEvent.disableClickPropagation(ui); L.DomEvent.disableScrollPropagation(ui);
  const q = s => ui.querySelector(s);
  const mini = q(".navmini"), big = q(".navbig"), sunBox = q(".navsun"), aheadBox = q(".navahead"), offBox = q(".navoff"), glow = q(".navglow"), toast = q(".navtoast");
  const darkMsg = q(".navdark"), darkGlow = q(".navwarn"), mapMsg = q(".navmapmsg");
  let smallT = null, toastT = null;
  // 🗣 speak a phrase (app.js sayVoice); if it can't play, fall back to the old beep
  const speak = (keys, fallback) => { if (o.say) o.say(...keys).then(ok => { if (!ok && fallback) fallback(); }); else if (fallback) fallback(); };
  const say = (text, ms = 6000) => { toast.textContent = text; toast.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { toast.hidden = true; }, ms); };
  const setBig = on => {
    big.hidden = !on; mini.hidden = on; clearTimeout(smallT);
    if (on) smallT = setTimeout(() => { if (sunBox.hidden) setBig(false); }, NAV.SMALL_AFTER_MS);
    else sunBox.hidden = true;
  };
  // Chu 11/21: the box always starts small; tap = big, tap anywhere on it = small (also by itself after 8 s).
  // Nothing in it stops Navigate any more (its ✕ used to, and riders read ✕ as "close"): only ■ NAV stops.
  let arriveAt = null;
  mini.onclick = () => { setBig(true); if (o.sayArrival) o.sayArrival(arriveAt); };  // 🕐 tap = the voice says the arrival time (Chu 11/28)
  big.onclick = () => setBig(false);
  q(".navstop").onclick = () => (o.onNavBtn ? o.onNavBtn() : stop(true));  // asks: ride back / stop / cancel (app.js)
  q(".navmenu").onclick = () => o.onMenu && o.onMenu();
  // F1 (gpt_F1_navigating2): the clock chip under the top card, and + / − in the right column between 🧭 and the
  // location button (moved back to the top left when Navigate stops)
  q(".nbf-name span").textContent = t.name || "";
  const clock = () => { q(".navclock b").textContent = hhmm(new Date()); };
  clock(); const clockT = setInterval(clock, 10000);
  const zoomEl = map.zoomControl && map.zoomControl.getContainer(), zoomHome = zoomEl && zoomEl.parentNode;
  const locEl = map.getContainer().querySelector(".leaflet-bar.locate");
  if (zoomEl && locEl) { locEl.parentNode.insertBefore(zoomEl, locEl); zoomEl.classList.add("navzoom"); }
  // 🆘 SOS (F1 look, sos.js): one tap opens the help sheet; red ring while my group 🆘 is on
  let lastLL = null;
  const sosPaint = () => q(".navsos").classList.toggle("on", !!(window.cnxRide && window.cnxRide.sosMine()));
  q(".navsos").onclick = () => window.cnxSOS && window.cnxSOS.open(() => lastLL);
  // F2 #4 (Chu): a long sign ("Turn left, then left") wraps to two lines; push the clock and SOS below it so nothing covers them
  const pushBelow = () => {
    const els = [q(".navclock"), q(".navsos")], end = q(".navstop"); els.forEach(e => { e.style.top = ""; }); end && end.style.removeProperty("top");
    if (!document.documentElement.classList.contains("f1lay")) return;
    const top = ui.getBoundingClientRect().top;
    const b = Math.max(...[aheadBox, offBox].map(e => e && !e.hidden && e.offsetHeight ? e.getBoundingClientRect().bottom : 0));
    if (b) els.forEach(e => { if (e.getBoundingClientRect().top < b + 6) e.style.top = (b - top + 9) + "px"; });
    // the End pill sits 8 px under the clock: when the clock moves down (two rows: a turn + 💨 dust or laterite), it follows
    if (b && end && els[0].style.top) end.style.setProperty("top", (els[0].getBoundingClientRect().bottom - top + 8) + "px", "important");
    document.body.style.setProperty("--nav-below", Math.round(b + 9 + 38) + "px");  // the "Tap the map once" toast goes under the clock
  };
  if (window.ResizeObserver) { const ro = new ResizeObserver(() => requestAnimationFrame(pushBelow)); [aheadBox, offBox].forEach(e => e && ro.observe(e)); }
  document.addEventListener("cnxsos", sosPaint); sosPaint();
  q(".ns-x").onclick = () => { sunBox.hidden = true; };
  map.on("click", closeSun);
  function closeSun() { if (!sunBox.hidden) { sunBox.hidden = true; setBig(true); } }

  // ---- route drawing: ridden grey, still to ride blue + white ▶ arrows ----
  // Drawn with rounded bends (Chu 11/28: the straight pieces and sharp corners looked like 90° turns and confused him).
  // Each corner is cut into a small curve, at most 15 m from the corner, so the line never strays from the track; only
  // the drawing changes: km, turns and off-track all still use the exact line. sm = drawn line, at[k] = where point k starts in sm.
  const { pts: sm, at } = roundLine(line);
  const lenM = (a, b) => Math.hypot((b[0] - a[0]) * 111320, (b[1] - a[1]) * 111320 * Math.cos(a[0] * R));
  const g = L.featureGroup().addTo(map);
  // F1 (Chu 16 Dec, gpt_F1_ride2): the route's shadow is darker and falls down-right like paper on paper: the two shadow
  // lines go in their own layer, shifted 2/4 px and softly blurred (f1-nav.css .navshadow)
  const f1 = document.documentElement.classList.contains("f1lay");
  if (f1 && !map.getPane("navshadow")) { const p = map.createPane("navshadow", map.getPane("rotatePane") || undefined); p.style.zIndex = 390; p.classList.add("navshadow"); }
  const shOpt = f1 ? { pane: "navshadow", renderer: map.cnxShadowR || (map.cnxShadowR = L.canvas({ pane: "navshadow" })) } : {};
  const rCase = L.polyline([], { color: "#000", weight: 8, opacity: 0.45, interactive: false, ...shOpt }).addTo(g);
  const ridden = L.polyline([], { color: "#a7adb6", weight: 5, opacity: 1, interactive: false }).addTo(g);
  const aEdge = L.polyline(sm, { color: "#fff", weight: 12, opacity: 0.9, interactive: false, lineJoin: "round", ...shOpt }).addTo(g);
  const aLine = L.polyline(sm, { color: "#1a73ff", weight: 8, opacity: 1, interactive: false, lineJoin: "round" }).addTo(g);
  // F1 look (Chu 15 Dec, gpt_F1_navigating2): the route orange and fatter, a soft shadow under it in place of the white edge,
  // the ridden part grey and as fat. Our white arrows stay. Every Navigate screen (Ride together uses this same line).
  if (document.documentElement.classList.contains("f1lay")) {
    aEdge.setStyle({ color: "#0d2a0a", weight: 13, opacity: 0.55 }); aLine.setStyle({ color: "#f39a1e", weight: 12 });
    rCase.setStyle({ color: "#0d2a0a", weight: 13, opacity: 0.45 }); ridden.setStyle({ color: "#a9aca3", weight: 12 });
  }
  const chev = L.featureGroup().addTo(g);
  const stray = L.polyline([], { color: "#ff2d2d", weight: 4, opacity: 1, dashArray: "1 9", lineCap: "round", interactive: false }).addTo(g);
  // off the track (or riding to it): a dotted line from you straight to the nearest point of the route (gpt_F1_offtrack)
  // cream beads with a dark rim on a thin dark line, as in the mockup
  const bw = [L.polyline([], { color: "#133d24", weight: 2.5, opacity: 0.9, interactive: false, className: "navbackway" }),
    L.polyline([], { color: "#133d24", weight: 13, opacity: 1, dashArray: "0 18", lineCap: "round", interactive: false, className: "navbackway" }),
    L.polyline([], { color: "#fbf3d6", weight: 8, opacity: 1, dashArray: "0 18", lineCap: "round", interactive: false, className: "navbackbead" })].map(l => l.addTo(g));
  // While it shows, the phone's green pointing line hides in the F1 look (.navback, f1.css): one guide at a time (Chu's phone, 12/15)
  const backWay = { setLatLngs: ll => { bw.forEach(l => l.setLatLngs(ll)); map.getContainer().classList.toggle("navback", ll.length > 0); } };
  // ---- side trails at every split (Chu 12/8): the other dirt tracks and paths near the track, as bold dots UNDER the
  // blue line, so a 2- or 3-way split shows the ways that are not ours. From the offline map (tools/sidetrails.py);
  // the file is kept by the background helper and by 💾, so it shows with no signal too. Night: light dots, dark edge.
  const side = L.featureGroup(), sideR = L.canvas({ pane: "navside" });
  const sideOff = () => { side.remove(); sideR.remove(); };   // the drawing surface too, or its last picture stays
  const sideLook = () => {
    const n = document.documentElement.classList.contains("night");
    side.eachLayer(l => l.setStyle(l.options.cnxEdge ? { color: n ? "#000" : "#fff" } : { color: n ? "#e8e2d4" : "#16140f" }));
  };
  if (t.side) {
    const pane = map.getPane("navside") || map.createPane("navside", map.getPane("rotatePane") || undefined);
    pane.style.zIndex = 395; pane.style.pointerEvents = "none";   // under the route (overlay pane = 400)
    fetch(`offline/side/${t.id}.json`).then(r => r.json()).then(d => {
      if (!g._map) return;   // Navigate already stopped
      d.w.forEach(w => {
        L.polyline(w, { renderer: sideR, cnxEdge: true, weight: 10, opacity: 0.9, lineCap: "round", interactive: false }).addTo(side);
        L.polyline(w, { renderer: sideR, weight: 5, opacity: 1, dashArray: "0.1 11", lineCap: "round", interactive: false }).addTo(side);
      });
      sideLook(); sideZoom();
    }).catch(() => {});
    addEventListener("cnxnight", sideLook);
  }
  // zoomed far out the dots would cover the map: only from zoom 15 (about 300 m across the screen and closer)
  function sideZoom() { if (!g._map) return; const on = map.getZoom() >= 15 && side.getLayers().length; if (on && !map.hasLayer(side)) side.addTo(map); else if (!on) sideOff(); }
  map.on("zoomend", sideZoom);
  let pin = null;
  const mpp = () => 156543.03 * Math.cos(map.getCenter().lat * R) / Math.pow(2, map.getZoom());
  let chevAt = -1;
  const drawChevrons = () => {  // white ▶ along the next 8 km, every 70 px, ON the straight bits (never on a bend, where it
    chev.clearLayers();         // looked like a sharp kink, Chu 11/28); drawn as tiny lines so they turn with the map
    const k0 = nav.i ?? 0, every = 70 * mpp(), arm = 7 * mpp();
    let d = every / 2, total = 0;
    for (let k = at[Math.min(k0 + 1, line.length - 1)] + 1; k < sm.length && total < 8000; k++) {
      const a = sm[k - 1], b = sm[k], s = lenM(a, b); total += s;
      for (let x = every - d; x < s; x += every) {  // every 70 px, measured along the drawn line
        const f = x / s, p = [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f], h = brg(a, b);
        if (s < arm * 3) continue;  // a tiny piece of a curve: skip
        L.polyline([dest(p, h + 145, arm), p, dest(p, h - 145, arm)],
          { color: "#fff", weight: 2.6, opacity: 1, lineCap: "round", lineJoin: "round", interactive: false }).addTo(chev);
      }
      d = (d + s) % every;
    }
    chevAt = k0;
  };
  map.on("zoomend", drawChevrons);

  // ---- the ride's state ----
  const nav = { i: null, km: 0, n: null, joined: false, offSince: null, off: false, fixes: [], strayPts: [], redShown: false, last: null, acc: null, warnAt: 0 };
  if (o.restore && o.restore.track === t.id) Object.assign(nav, { i: o.restore.i ?? null, km: o.restore.km || 0, joined: !!o.restore.joined, warnAt: o.restore.warnAt || 0 });
  const saveState = () => { try { localStorage.setItem("cnx-nav", JSON.stringify({ track: t.id, back: !!t.back, i: nav.i, km: nav.km, joined: nav.joined, warnAt: nav.warnAt, at: Date.now(), paused: false })); } catch (e) {} };
  let saveT = 0;
  const notesKmh = () => {  // the track notes' pace: "70km (6 hours)" / "(5-6 hours)" (slower one) / "full day" = 8 h
    const f = o.length || "", m = f.match(/(\d+(?:\.\d+)?)\s*(?:-\s*(\d+(?:\.\d+)?))?\s*hours?/i);
    const h = m ? parseFloat(m[2] || m[1]) : /full day/i.test(f) ? 8 : t.km / 12;
    return t.km / h;
  };
  const climbFrom = (km0, km1) => {  // metres up along the height profile between two km
    let up = 0; const p = t.profile || [];
    for (let i = 1; i < p.length; i++) if (p[i][0] > km0 && p[i][0] <= km1 && p[i][1] > p[i - 1][1]) up += p[i][1] - p[i - 1][1];
    return up;
  };
  // ⛰ Height (Chu 17 Dec): from the track's own height profile at the km you're at (phone GPS height is often 10-30 m off),
  // the climbing still to come, and a small profile of the whole track with what's ridden filled in.
  const prof = t.profile || [];
  const eleAt = km => { if (!prof.length) return null; let i = prof.findIndex(p => p[0] >= km); if (i <= 0) return prof[i < 0 ? prof.length - 1 : 0][1];
    const a = prof[i - 1], b = prof[i], f = (km - a[0]) / ((b[0] - a[0]) || 1); return a[1] + (b[1] - a[1]) * f; };
  const profSvg = (() => {
    if (prof.length < 2) return "";
    const lo = Math.min(...prof.map(p => p[1])), hi = Math.max(...prof.map(p => p[1])), K = prof[prof.length - 1][0] || t.km;
    const pts = prof.map(p => [(p[0] / K * 100).toFixed(2), (96 - (p[1] - lo) / ((hi - lo) || 1) * 90).toFixed(2)]);
    const line = pts.map((p, i) => (i ? "L" : "M") + p[0] + " " + p[1]).join(" "), area = line + " L100 100 L0 100 Z";
    // layered greens (Chu 17 Dec, paper hills): two softer bands under the profile, each a smoothed, lower copy of it
    const band = (f, w) => { const ys = pts.map(p => +p[1]), n = ys.length;
      return pts.map((p, i) => { let s = 0, c = 0; for (let j = Math.max(0, i - w); j <= Math.min(n - 1, i + w); j++) { s += ys[j]; c++; }
        return (i ? "L" : "M") + p[0] + " " + (100 - (100 - s / c) * f).toFixed(2); }).join(" ") + " L100 100 L0 100 Z"; };
    const mid = band(0.66, Math.max(2, Math.round(pts.length / 60))), low = band(0.36, Math.max(4, Math.round(pts.length / 25)));
    return { K, hi, svg: `<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><defs><clipPath id="npdone"><rect class="np-clip" x="0" y="0" width="0" height="100"/></clipPath></defs>
      <rect class="np-bg" x="0" y="0" width="0" height="100"/><path class="np-all" d="${area}"/><path class="np-mid" d="${mid}"/><path class="np-low" d="${low}"/><path class="np-done" d="${area}" clip-path="url(#npdone)"/><path class="np-line" d="${line}" vector-effect="non-scaling-stroke"/>
      <line class="np-you" x1="0" x2="0" y1="0" y2="100" vector-effect="non-scaling-stroke"/></svg>` };
  })();
  if (profSvg) {
    const labels = `<span class="np-lbl"><b class="np-alt"></b><b class="np-up"></b><b class="np-top">top ${Math.round(profSvg.hi)} m</b></span>`;
    [q(".nm-prof"), q(".navprof")].forEach((e, k) => { e.innerHTML = labels + `<span class="np-box">${profSvg.svg.replace(/npdone/g, "npdone" + k)}</span>`; e.hidden = false; });
    ui.classList.add("hasprof");
  }
  const paintHeight = (km, onTrack) => {
    const e = onTrack ? eleAt(km) : null;
    q(".nc-alt").hidden = e == null; if (e != null) q(".na-m").textContent = Math.round(e) + " m";
    ui.querySelectorAll(".np-alt").forEach(b => { b.textContent = e == null ? "" : `⛰ ${Math.round(e)} m`; });
    if (!profSvg) return;
    const x = onTrack ? Math.max(0, Math.min(100, km / profSvg.K * 100)) : 0, up = Math.round(climbFrom(km, t.km) / 10) * 10;
    ui.querySelectorAll(".np-clip, .np-bg").forEach(r => r.setAttribute("width", x));  // .np-bg: the ridden part's whole column a shade darker (Chu 17 Dec)
    ui.querySelectorAll(".np-you").forEach(l => { l.setAttribute("x1", x); l.setAttribute("x2", x); l.style.display = onTrack ? "" : "none"; });
    ui.querySelectorAll(".np-up").forEach(b => { b.textContent = onTrack ? `↑ ${up} m to climb` : `↑ ${Math.round((t.climb || climbFrom(0, t.km)) / 10) * 10} m climb`; });
  };
  const speedKmh = now => {  // moving speed of the last 15 min, stops left out; the notes' pace until 10 min of riding
    nav.fixes = nav.fixes.filter(f => now - f.t <= NAV.SPEED_WINDOW_MIN * 60000);
    let md = 0, mt = 0;
    for (let i = 1; i < nav.fixes.length; i++) {
      const a = nav.fixes[i - 1], b = nav.fixes[i], dt = (b.t - a.t) / 1000;
      if (dt <= 0 || dt > 120) continue;
      const d = a.ll.distanceTo(b.ll), v = d / dt;
      if (v >= 1 && v < 40) { md += d; mt += dt; }
    }
    return mt >= NAV.SPEED_MIN_MOVING_MIN * 60 ? Math.min(60, Math.max(4, md / mt * 3.6)) : notesKmh();
  };
  // Where on the track: the nearest point at or ahead of where we were (a loop crosses itself); the first time,
  // the nearest point anywhere (join the track at the nearest point, Chu's pick), the start on a loop's start/end.
  const locate = ll => {
    const pt = [ll.lat, ll.lng];
    if (nav.i != null) {
      const from = Math.max(0, nav.i - 30), n = nearestOnLine(line.slice(from), pt);
      n.i += from;
      if (n.dist <= 200 || nav.off) return n;
    }
    const n = nearestOnLine(line, pt);
    if (nav.i == null && t.loop && kmOf(n) > t.km * 0.9 && L.latLng(line[0]).distanceTo(ll) < 300) return { ...nearestOnLine(line.slice(0, 20), pt) };
    return n;
  };

  const update = (ll, pos) => {
    lastLL = ll;
    const now = pos ? fixTime(pos) : Date.now();
    nav.last = ll; nav.acc = pos ? pos.coords.accuracy : null;
    nav.fixes.push({ t: now, ll });
    const n = locate(ll), km = kmOf(n);
    const onLine = n.dist <= NAV.OFF_M;
    if (onLine) nav.joined = true;
    if (onLine || nav.i == null || nav.n == null || km >= nav.km - 0.3) { nav.i = n.i; nav.km = km; nav.n = n; }  // nav.n null after a resume (11/27 fix)
    // route split
    const cut = [nav.n.lat, nav.n.lon];
    const sk = at[Math.min(nav.i + 1, line.length - 1)];  // the drawn (rounded) line, split at you
    rCase.setLatLngs([...sm.slice(0, sk), cut]); ridden.setLatLngs([...sm.slice(0, sk), cut]);
    aEdge.setLatLngs([cut, ...sm.slice(sk)]); aLine.setLatLngs([cut, ...sm.slice(sk)]);
    if (Math.abs(nav.i - chevAt) > 3) drawChevrons();
    // off track
    const goodGps = nav.acc == null || nav.acc <= NAV.OFF_M;
    if (onLine) { nav.offSince = null; nav.off = false; nav.strayPts = []; }
    else {
      if (!nav.strayPts.length) nav.strayPts.push([n.lat, n.lon]);
      nav.strayPts.push([ll.lat, ll.lng]);
      if (goodGps && nav.offSince == null) nav.offSince = now;
      if (nav.joined && nav.offSince != null && now - nav.offSince >= NAV.OFF_S * 1000 && !map.cnxWalking) nav.off = true;
    }
    if (map.cnxWalking) { nav.off = false; nav.offSince = null; }  // 🚶 on foot: no OFF TRACK alarm
    if (nav.off !== !!nav.saidOff) { if (nav.off) speak(["off"]); else if (onLine) speak(["back"]); nav.saidOff = nav.off; }  // 🗣 once per change
    stray.setLatLngs(nav.off ? nav.strayPts : []);
    const lead = !nav.joined && n.dist > NAV.OFF_M;  // riding to the track: arrow, no warning
    if ((nav.off || lead) && !map.cnxWalking) {
      const a = map.latLngToContainerPoint(ll), b = map.latLngToContainerPoint([n.lat, n.lon]), left = b.x < a.x;
      offBox.innerHTML = (nav.off ? `<span class="no-lbl">⚠ OFF TRACK</span>` : "") +
        `<span class="no-go">${ARROW(left)}<span><b>${dist(n.dist)}</b><small>${nav.off ? "back to the track" : "to the track"}</small></span></span>`;
      offBox.className = "navoff " + (left ? "left" : "right"); offBox.hidden = false;  // on the track's side (Chu 11/27): left under the time box, right under ☰
      backWay.setLatLngs([ll, [n.lat, n.lon]]);
    } else { offBox.hidden = true; backWay.setLatLngs([]); }
    glow.hidden = !nav.off;
    // progress + arrival time + sun
    const pct = Math.max(0, Math.min(100, Math.round(nav.km / t.km * 100)));
    const kmLeft = Math.max(0, t.km - nav.km) + (onLine ? 0 : n.dist / 1000);
    const v = speedKmh(now);
    const doneRate = nav.km > 3 ? climbFrom(0, nav.km) / nav.km : (t.climb || 0) / t.km;
    const upLeft = climbFrom(nav.km, t.km);
    const hours = kmLeft / v + Math.max(0, upLeft - kmLeft * doneRate) / 400;
    const arrive = new Date(now + hours * 3.6e6);
    const dark = sunsetAt(new Date(now), ll.lat, ll.lng), spare = (dark - arrive) / 60000;
    const state = spare >= 30 ? "ok" : spare >= 0 ? "amber" : "red";
    const onTrack = nav.joined;  // before reaching the track: no arrival, no %, no sun advice (Chu 11/21, 14 km from home said "99%")
    arriveAt = onTrack ? +arrive : null;  // 🕐 for the voice (tap the box)
    q(".nm-eta").textContent = onTrack ? `🏁 ${hhmm(arrive)}` : "🏁 --:--"; q(".nb-eta b").textContent = onTrack ? `🏁 ${hhmm(arrive)}` : "🏁 --:--";
    q(".nm-bar i").style.width = q(".nb-bar i").style.width = pct + "%";
    q(".nb-pct").textContent = pct + "%"; q(".nb-left").textContent = `${kmLeft < 10 ? kmLeft.toFixed(1) : Math.round(kmLeft)} km`;
    // F1 bottom bar (gpt_F1_navigating2): Arrive | km to go | %; before the track a calm dash, not --:--
    q(".nmc-arr b").textContent = onTrack ? hhmm(arrive) : "–"; q(".nmc-left b").textContent = q(".nb-left").textContent;
    q(".nmc-pct").textContent = onTrack ? pct + "%" : "–";
    q(".nbf-eta").textContent = onTrack ? hhmm(arrive) : "–"; q(".nbf-left").textContent = q(".nb-left").textContent.replace(" km", "");
    // F2 #4 (gpt_F1_bigtime): third tile = time left ("1 h 05 min"); the Dark tile takes its place only when dark comes first or soon
    const mins = Math.round(hours * 60);
    q(".nbf-dur b").innerHTML = !onTrack ? "–" : mins >= 60 ? `${Math.floor(mins / 60)} h<br>${String(mins % 60).padStart(2, "0")} min` : `${mins}<br>min`;
    q(".nb-f1").classList.toggle("dark-first", onTrack && state !== "ok");
    q(".nbf-pct").textContent = onTrack ? pct + "%" : "–"; q(".nbf-bar i").style.width = (onTrack ? pct : 0) + "%"; q(".nbf-dark b").textContent = hhmm(dark);
    q(".nb-dark").textContent = hhmm(dark);
    paintHeight(nav.km, onTrack);
    q(".nb-dot").textContent = state === "ok" ? "✓" : "!";
    ui.dataset.sun = onTrack ? state : "ok";
    if (!onTrack) { q(".nm-bar i").style.width = q(".nb-bar i").style.width = "0%"; q(".nb-pct").textContent = "–"; }
    // sun box: dark at / you arrive / turn back by (back to the start = km ridden at the same speed)
    let back = "";
    if (state === "red") {
      if (kmLeft <= nav.km) back = `<div class="ns-l big"><span>↑</span>Keep going: it's shorter than turning back</div>`;
      else {
        const by = new Date((dark.getTime() + now - nav.km / v * 3.6e6) / 2);
        back = by > now ? `<div class="ns-l big"><span>↩</span>Turn back by ${hhmm(by)}</div>` : `<div class="ns-l big"><span>↩</span>Turn back now</div>`;
      }
    }
    const bat = o.battery && o.battery.level != null && !o.battery.charging ? Math.round(o.battery.level * 100) : null;
    q(".ns-body").innerHTML = `<div class="ns-l"><span>${SUN(24)}</span>Dark at <b>${hhmm(dark)}</b></div>
      <div class="ns-l"><span>🏁</span>You arrive ≈ <b>${hhmm(arrive)}</b></div>${back}` +
      (bat != null ? `<div class="ns-tip">🔋 ${bat}%${bat < 40 ? " · plug in your power bank" : ""}</div>` : "");
    // Dark before you arrive: orange edges flash 3× + buzz/beep + a 6 s message, nothing to tap; again every 30 min
    // while still late (Chu 11/21; orange = late, red = off track). The old sun window never opens by itself.
    if (onTrack && state === "red" && now - nav.warnAt >= 30 * 60000) {
      nav.warnAt = now;
      darkMsg.innerHTML = `⚠ Dark ${hhmm(dark)} · you arrive ≈ ${hhmm(arrive)}`; darkMsg.hidden = false;
      darkGlow.hidden = false; darkGlow.classList.remove("go"); void darkGlow.offsetWidth; darkGlow.classList.add("go");
      setTimeout(() => { darkMsg.hidden = true; darkGlow.hidden = true; }, 6000);
      try { navigator.vibrate && navigator.vibrate([300, 700, 300, 700, 300]); } catch (e) {}
      speak(["dark"], () => o.beep && o.beep(3));
    }
    if (o.battery && o.battery.level != null && !o.battery.charging && o.battery.level < 0.3) {
      mini.dataset.bat = Math.round(o.battery.level * 100) + "%"; mini.classList.toggle("batlow", o.battery.level < 0.15);
    } else { delete mini.dataset.bat; mini.classList.remove("batlow"); }
    if (now - saveT > 5000) { saveT = now; saveState(); }
    // stops and laterite ahead (nearest one of each kind), from 2 km, in 100 m steps
    const next = kind => ahead.filter(a => (kind === "stop" ? !["laterite", "closed", "dust"].includes(a.kind) : a.kind === kind) && a.to >= nav.km && a.from - nav.km <= NAV.AHEAD_KM)
      .sort((a, b) => a.from - b.from)[0];
    const s = next("stop"), l = next("laterite"), cl = next("closed"), du = next("dust");
    if (cl && !latTold["c" + cl.from]) { latTold["c" + cl.from] = 1; try { navigator.vibrate && navigator.vibrate([300, 200, 300]); } catch (e) {} }  // 📝 closed ahead: a buzz once
    if (l && l.from > nav.km && (l.from - nav.km) * 1000 <= NAV.TURN_BEEP_M && !latTold[l.from]) { latTold[l.from] = 1; speak(["lat200"]); }  // 🗣 laterite ahead
    if (s && s.kind === "water" && s.from > nav.km && (s.from - nav.km) * 1000 <= NAV.TURN_BEEP_M && !latTold["w" + s.from]) { latTold["w" + s.from] = 1; speak(["water200"]); }  // 🗣 water crossing
    if (nav.joined && !nav.saidEnd && t.km - nav.km < 0.08 && nav.km > t.km * 0.5) { nav.saidEnd = true; speak(["finish"]); }  // 🗣 end of the track
    const row = (a, icon, cls) => {
      const now = a.from <= nav.km;
      return `<div class="na ${cls}"><i>${icon}</i><span><b>${now ? "Here" : step100(a.from - nav.km)}</b><small>${esc(a.name)}</small></span></div>`;
    };
    // laterite: slippery sign + "Laterite 200 m", counting down every 50 m; on it: "Laterite now", how much is left
    const lat = a => `<div class="na laterite">${SLIP}<span><b>Laterite ${a.from <= nav.km ? "now" : step50(a.from - nav.km)}</b>` +
      `<small>${a.from <= nav.km ? step50(a.to - nav.km) + " of it · slippery when wet" : "slippery when wet"}</small></span></div>`;
    // 💨 a long dusty stretch (Chu 12/19, track 06): its own row, so it never hides the stops inside it
    const dust = a => `<div class="na dust"><i>💨</i><span><b>Dust ${a.from <= nav.km ? "now" : step100(a.from - nav.km)}</b>` +
      `<small>${a.from <= nav.km ? step100(a.to - nav.km) + " of it · in dry season" : "dusty in dry season"}</small></span></div>`;
    // the next turn: from 500 m, counting down in 50 m steps; "now" in the last 30 m; gone 25 m after it
    let turnRow = "";
    const tn = nav.joined && !nav.off && !map.cnxWalking ? turns.find(x => (x.km - nav.km) * 1000 > -NAV.TURN_PAST_M) : null;
    if (tn) {
      const m = (tn.km - nav.km) * 1000;
      if (m <= NAV.TURN_SHOW_M) {
        const then = turns.find(x => x.km > tn.km && (x.km - tn.km) * 1000 <= 150);
        const near = m <= NAV.TURN_NOW_M;
        turnRow = `<div class="na turn${near ? " now" : ""}">${TURN(tn.dir, tn.deg)}<span><b>${near ? "Now" : step50(m / 1000)}</b>` +
          `<small>${turnWord(tn.dir)}${then ? ", then " + (then.dir === "L" ? "left" : "right") : ""}</small></span></div>`;
        const told = turnTold[tn.km] || 0;
        if (m <= NAV.TURN_BEEP_M && told < 1) { turnTold[tn.km] = 1; try { navigator.vibrate && navigator.vibrate([150, 100, 150]); } catch (e) {}
          speak([`in200_${tn.dir}`, ...(then ? [`then_${then.dir}`] : [])], () => o.beep && o.beep(2, 1175, 0.15)); }
        if (near && told < 2) { turnTold[tn.km] = 2; try { navigator.vibrate && navigator.vibrate(250); } catch (e) {} speak([`now_${tn.dir}`], () => o.beep && o.beep(1, 1175, 0.3)); }
      }
    }
    // ↩ riding the track backwards: a steady reminder on top of the list
    const backRow = t.back ? `<div class="na goback"><i>↩</i><span><b>Going back</b><small>to the start</small></span></div>` : "";
    // 🚧 a rider's report: "Closed in 1.2 km · reported by Chu · 2 days ago" (red, on top)
    const closedRow = cl ? `<div class="na tnwarn"><i>🚧</i><span><b>Closed ${cl.from <= nav.km + 0.03 ? "here" : "in " + step100(cl.from - nav.km)}</b>` +
      `<small>reported by ${esc(cl.name)} · ${(d => d < 1 ? "today" : d === 1 ? "yesterday" : d + " days ago")(Math.floor((Date.now() - cl.t) / 864e5))}</small></span></div>` : "";
    aheadBox.innerHTML = closedRow + backRow + turnRow + (s ? row(s, s.kind === "water" ? "≈" : "★", s.kind) : "") + (l ? lat(l) : "") + (du ? dust(du) : "");
    if (s && s.at && (!pin || pin._for !== s)) {
      if (pin) pin.remove();
      pin = L.marker(s.at, { interactive: false, zIndexOffset: 900, icon: L.divIcon({ className: "", iconSize: [26, 26], html: `<div class="navpin ${s.kind}">${s.kind === "water" ? "≈" : "★"}</div>` }) }).addTo(map);
      pin._for = s;
    } else if (!s && pin) { pin.remove(); pin = null; }
  };

  const onWhere = e => { if (e.latlng) update(e.latlng, e.pos); else nav.last = null; };
  map.on("whereupdate", onWhere);

  // ---- go ----
  document.body.classList.add("navmode");
  map.cnxLead = document.documentElement.classList.contains("f1lay") && prof.length > 1 ? 0.24 : 0.29;  /* F2: height profile makes the bottom bar taller, dot a bit higher (74%) */  // your dot 79% down the screen: more of the way ahead (Chu 11/21)
  loc.on(); loc.routeUp();
  // Offline map: saved by itself, no question (Chu 11/21). "✓ Offline map saved" for 3 s; a failure stays up
  // as "⚠ Offline map not saved" and keeps retrying every minute while there's signal.
  const mapSay = (text, ms, bad) => { mapMsg.textContent = text; mapMsg.hidden = false; mapMsg.classList.toggle("bad", !!bad); if (ms) setTimeout(() => { mapMsg.hidden = true; }, ms); };
  let mapRetry = null;
  const ensureMap = () => {
    if (!map.cnxOffline) return;
    map.cnxOffline.ensure({ id: t.id, name: t.name, file: t.file }).then(r => {
      if (r === "saved" || r === "done") { clearInterval(mapRetry); mapRetry = null; if (r === "done" || !ensureMap.told) mapSay("✓ Offline map saved", 3000); ensureMap.told = true; }
      else if (r === "nosignal" || r === "failed") { mapSay("⚠ Offline map not saved", 0, true); if (!mapRetry) mapRetry = setInterval(() => { if (navigator.onLine !== false) ensureMap(); }, 60000); }
    }).catch(() => {});
  };
  ensureMap();
  drawChevrons();
  if (o.youAt) update(o.youAt, null);

  function stop(fromButton, keep) {
    map.off("whereupdate", onWhere); map.off("zoomend", drawChevrons); map.off("click", closeSun);
    clearTimeout(smallT); clearTimeout(toastT); clearInterval(mapRetry);
    if (keep) saveState(); else try { localStorage.removeItem("cnx-nav"); } catch (e) {}
    clearInterval(clockT); if (zoomEl && zoomHome) { zoomEl.classList.remove("navzoom"); zoomHome.prepend(zoomEl); }
    document.removeEventListener("cnxsos", sosPaint); if (window.cnxSOS) window.cnxSOS.close();
    g.remove(); map.getContainer().classList.remove("navback"); sideOff(); removeEventListener("cnxnight", sideLook); map.off("zoomend", sideZoom); if (pin) pin.remove(); ui.remove();
    document.body.classList.remove("navmode"); map.cnxLead = 0;
    if (fromButton && o.onExit) o.onExit();
  }
  // pause = leave the map view but keep the ride's state (☰ → Back to track page, another page): ▶ Back to Navigate
  return { info: () => ({ km: nav.km, arrive: arriveAt, onTrack: nav.joined && !nav.off }), stop: () => stop(false), end: () => stop(true), pause: () => { saveState(); stop(false, true); }, _nav: nav, _update: update };
}
