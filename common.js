// Shared by index.html and editors.html.
const COLORS = ["#4fc3f7", "#ffb74d", "#81c784", "#f06292", "#ba68c8", "#fff176", "#4db6ac", "#ff8a65", "#90caf9", "#e6ee9c"];

// ▶ Navigate, ⏺ Record, 👥 Ride together and the green phone line: public since 21 Nov (Chu: "Don't need to be
// beta"). Old ?beta links still work; the word is simply ignored.
const CNX_BETA = true;

// The time of a GPS fix. Some phones/browsers report it oddly (seen in an iPhone test engine: sunset came out 19:04);
// anything more than an hour off the phone's clock → use the clock.
function fixTime(pos) { const t = pos && pos.timestamp; return t && Math.abs(t - Date.now()) < 3600e3 ? t : Date.now(); }
// A short message near the top of the screen that goes away by itself (no tap needed).
function cnxToast(html, ms = 3000) {
  let t = document.querySelector(".cnxtoast");
  if (!t) { t = document.createElement("div"); t.className = "cnxtoast"; t.setAttribute("role", "status"); document.body.appendChild(t); }
  t.innerHTML = html; t.hidden = false; clearTimeout(t._t); t._t = setTimeout(() => { t.hidden = true; }, ms);
}
// F1 drawn icons instead of emoji (f1.css draws them; other looks keep the emoji): the emoji → a key put on the icon's box
const F1_ICONS = { "🏍️": "bike", "🏍": "bike", "🛞": "tyre", "🦺": "vest", "⛽": "fuel", "👥": "group", "🔒": "lock", "⚠️": "warn", "⚠": "warn",
  "🥪": "cup", "⏸": "wait", "🪚": "leaf", "🧹": "sweep", "🙈": "hide", "👖": "pocket", "😕": "lost", "🆘": "sos", "💾": "save", "🚩": "flag",
  "📤": "share", "🏠": "home", "📍": "pin", "📷": "camera", "⏺": "rec", "🗂": "files", "📁": "folder", "📂": "folder2", "🚧": "works", "✏️": "pencil", "📝": "note", "🔥": "fire", "🔆": "sun", "👍": "thumb", "📵": "nosig", "💬": "chat", "📞": "phone", "🚫": "no", "⛔": "stop", "🚶": "walk", "🔋": "battery", "🧭": "compass", "⛰": "mountain", "👣": "steps", "🏁": "finish", "⏳": "sand", "🔢": "code", "👋": "wave", "📋": "list", "📜": "scroll", "📶": "signal" };
function f1Key(emoji) { return F1_ICONS[String(emoji || "").trim()] || F1_ICONS[String(emoji || "").trim().replace(/\ufe0f/g, "")] || ""; }
// The F1 sweep (Chu 12/15: no old emoji icons left): known emoji in the site's own screens (sheets, toasts, banners, buttons,
// the Navigate screen) are wrapped as <b data-ic>; f1.css draws them, other looks still show the emoji. Text stays the same.
(() => {
  const keys = Object.keys(F1_ICONS).sort((a, b) => b.length - a.length).map(k => k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  const re = new RegExp("(" + keys.join("|") + ")\ufe0f?", "g");
  const SKIP = /^(SCRIPT|STYLE|TEXTAREA|INPUT|SELECT|OPTION|svg|TITLE)$/;
  const wrapText = n => {
    const t = n.nodeValue; re.lastIndex = 0; if (!re.test(t)) return;
    const p = n.parentNode; if (!p || p.closest && p.closest("[data-ic],[contenteditable],.noic")) return;
    const f = document.createDocumentFragment(); let at = 0; re.lastIndex = 0;
    for (let m; (m = re.exec(t));) {
      if (m.index > at) f.appendChild(document.createTextNode(t.slice(at, m.index)));
      const b = document.createElement("b"); b.className = "f1ic"; b.dataset.ic = f1Key(m[1]); b.setAttribute("aria-hidden", "true"); b.textContent = m[0]; f.appendChild(b);
      at = m.index + m[0].length;
    }
    if (at < t.length) f.appendChild(document.createTextNode(t.slice(at)));
    p.replaceChild(f, n);
  };
  const walk = root => {
    if (!root || root.nodeType === 3) { if (root && root.parentNode && !SKIP.test(root.parentNode.nodeName)) wrapText(root); return; }
    if (root.nodeType !== 1 || SKIP.test(root.nodeName)) return;
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, { acceptNode: x => SKIP.test(x.parentNode.nodeName) || x.parentNode.closest("svg") ? 2 : 1 });
    const list = []; for (let n; (n = w.nextNode());) list.push(n);
    list.forEach(wrapText);
  };
  const start = () => {
    walk(document.body);
    new MutationObserver(ms => ms.forEach(m => m.type === "characterData" ? walk(m.target) : m.addedNodes.forEach(walk)))
      .observe(document.body, { childList: true, subtree: true, characterData: true });
  };
  if (typeof document !== "undefined") document.readyState === "loading" ? document.addEventListener("DOMContentLoaded", start) : start();
})();
// An in-page "are you sure?" card instead of the phone's grey confirm() (which some browsers and in-app views never
// show, so nothing happened). Same words; nothing is done until the person taps yes. → Promise<boolean>
function cnxAsk(title, text, yes, no = "Cancel") {
  return new Promise(done => {
    const w = document.createElement("div"); w.className = "cnxask"; w.setAttribute("role", "alertdialog"); w.setAttribute("aria-modal", "true");
    w.innerHTML = `<div class="ca-card"><h3>${esc(title)}</h3>${text ? `<p>${esc(text)}</p>` : ""}` +
      `<div class="ca-btns"><button type="button" class="ca-no">${esc(no)}</button><button type="button" class="ca-yes">${esc(yes)}</button></div></div>`;
    const bye = v => { w.remove(); document.removeEventListener("keydown", key); done(v); };
    const key = e => { if (e.key === "Escape") bye(false); };
    w.onclick = e => { if (e.target === w) bye(false); };
    w.querySelector(".ca-no").onclick = () => bye(false);
    w.querySelector(".ca-yes").onclick = () => bye(true);
    document.addEventListener("keydown", key);
    document.body.appendChild(w); w.querySelector(".ca-no").focus();
  });
}
function colorFor(i) { return COLORS[i % COLORS.length]; }

function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function fmtDate(iso) {
  if (!iso) return "";
  const d = new Date(iso + "T00:00:00");
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

function dots(n) {
  if (!n) return "";
  let h = `<span class="dots" title="Difficulty ${n} of 5" aria-label="Difficulty ${n} of 5">`;
  for (let i = 1; i <= 5; i++) h += `<i class="${i <= n ? "on" : ""}"></i>`;
  return h + "</span>";
}

function baseMap(el, opts = {}) {
  // F1 look (Chu 12/14): the German OpenStreetMap style writes place names in Latin letters under the Thai ones
  // ("Chiang Mai", "Mae Rim"), closer to the mockup. Free, no key; donation-run, so light use only (this site's size).
  const osm = L.tileLayer("https://tile.openstreetmap.de/{z}/{x}/{y}.png", {
    maxZoom: 19, maxNativeZoom: 18, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
  });
  const topo = L.tileLayer("https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png", {
    maxZoom: 17, subdomains: "abc",
    attribution: 'Map data &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors, SRTM | Style &copy; <a href="https://opentopomap.org">OpenTopoMap</a> (CC-BY-SA)',
  });
  // opts.routeBearing → this map can turn (compass button); the turning add-on is only loaded on the main page.
  const turns = !!opts.routeBearing && typeof L.Map.prototype.setBearing === "function";
  // 🗺 Paper hills is the map everywhere (F1 look, Chu 12/14: "update the map everywhere"); Streets etc. stay in the
  // menu as the fallback. The Night look keeps its dark street map: Paper hills swaps out while Night is on.
  // F2 (Chu 20 Dec): the map opens on Streets. A map type the rider picked before (☰ Map type or the corner picker) is
  // kept on the phone (cnx-basemap) and opens next time instead.
  const paper = cnxPaperMap(), root = document.documentElement;
  const paperFirst = () => root.classList.contains("paper") && !root.classList.contains("night");
  const BASE_KEY = "cnx-basemap", saved = (() => { try { return localStorage.getItem(BASE_KEY) || ""; } catch (e) { return ""; } })();
  const map = L.map(el, { layers: [saved === "Paper hills" && paperFirst() ? paper : osm], zoomControl: true, preferCanvas: true,
    ...(turns ? { rotate: true, bearing: 0, rotateControl: false, touchRotate: false, shiftKeyRotate: false, compassBearing: false } : {}) }).setView([18.85, 98.98], 9);
  map.attributionControl.setPrefix(false);  // drop the "Leaflet" + flag credit; the map data credits stay
  // F1 (Chu 16 Dec): the credits fold up as GPT draws them (home: "© OpenStreetMap contributors" under the park line;
  // other maps: a small © chip). First tap opens the full list (OSM's guideline allows it on small screens), then the links work.
  if (root.classList.contains("f1lay")) map.attributionControl.getContainer().addEventListener("click", e => {
    const c = e.currentTarget; if (c.classList.contains("open")) return;
    e.preventDefault(); e.stopPropagation(); c.classList.add("open"); clearTimeout(c.cnxT); c.cnxT = setTimeout(() => c.classList.remove("open"), 10000);
  });
  // Satellite (Esri World Imagery, key locked to the site's address in Chu's Esri account, expires 2027-11-13).
  // Tiles download only after someone picks Satellite, so it costs nothing for everyone else.
  const bases = { "Streets": osm, "Topo": topo };
  if (opts.satelliteKey) bases["Satellite"] = L.tileLayer(
    "https://ibasemaps-api.arcgis.com/arcgis/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}?token=" + encodeURIComponent(opts.satelliteKey), {
      maxZoom: 19, attribution: 'Powered by <a href="https://www.esri.com">Esri</a> | Esri, Maxar, Earthstar Geographics, and the GIS User Community',
    });
  if (saved && saved !== "Streets" && saved !== "Paper hills" && bases[saved]) { map.removeLayer(osm); map.addLayer(bases[saved]); }
  const layersCtl = opts.layersControl !== false ? L.control.layers({ "Paper hills": paper, ...bases }, null, { position: "topright" }).addTo(map) : null;
  // remember only the rider's own pick, not the Night or no-signal switches (they add layers too)
  let picking = false;
  map.cnxPicked = fn => { picking = true; try { fn(); } finally { picking = false; } };
  if (layersCtl) { const click = layersCtl._onInputClick; layersCtl._onInputClick = function () { picking = true; try { return click.apply(this, arguments); } finally { picking = false; } }; }
  map.on("baselayerchange", e => { if (picking && e.name && !/^Saved map/.test(e.name)) try { localStorage.setItem(BASE_KEY, e.name); } catch (x) {} });
  if (layersCtl && document.documentElement.classList.contains("f1lay")) {  // F1: each map type a picture tile (f1.css, gpt_F1_layers)
    const up = layersCtl._update;
    layersCtl._update = function () { const r = up.apply(this, arguments);
      this._container.querySelectorAll(".leaflet-control-layers-base label").forEach(l => { l.dataset.map = (l.textContent || "").trim().split(" ")[0].toLowerCase(); });
      return r; };
    layersCtl._update();
    const more = L.DomUtil.create("button", "lay-more", layersCtl._section || layersCtl._container.querySelector("section"));
    more.type = "button"; more.textContent = "More";
    more.onclick = e => { e.preventDefault(); e.stopPropagation(); more.textContent = layersCtl._container.classList.toggle("lay-all") ? "Less" : "More"; };
  }
  map.cnxLayersCtl = layersCtl;  // Navigate shows the map types inside ☰ instead (app.js, Chu 11/27)
  map.cnxPaper = paper;
  let nightSwap = saved === "Paper hills" && !paperFirst();  // picked Paper hills, opened at Night: back to it when Night ends
  addEventListener("cnxnight", () => {
    if (!paperFirst() && map.hasLayer(paper)) { map.removeLayer(paper); map.addLayer(osm); nightSwap = true; }
    else if (paperFirst() && nightSwap && map.hasLayer(osm)) { map.removeLayer(osm); map.addLayer(paper); nightSwap = false; }
  });
  map.on("baselayerchange", () => { nightSwap = false; });  // the rider picked a map: leave it
  L.control.scale({ imperial: false }).addTo(map);
  if (opts.locate !== false) addLocate(map, opts.whereText, turns ? opts.routeBearing : null);
  if (opts.locate !== false) addRainLock(map);
  if (opts.offlineTrack) addOffline(map, { bases, layersCtl, track: opts.offlineTrack, lookup: opts.offlineLookup });  // sits above the lock
  if (opts.record && opts.locate !== false && CNX_BETA) addRecord(map);  // above the saved-map button
  if (opts.record && opts.locate !== false && typeof addWalk === "function") addWalk(map);  // 🚶 above ⏺
  return map;
}

// 🗣 Navigate's voice clips (app.js plays them; the offline save keeps them so the voice works with no signal).
const CNX_VOICE_KEYS = ["in200_L", "in200_R", "then_L", "then_R", "now_L", "now_R", "off", "back", "dark", "lat200", "water200", "finish",
  "sos", "lost", "st_lunch", "st_wait", "st_forest", "behind", "navon", "rideback",
  ...Array.from({ length: 24 }, (_, h) => "arr_" + String(h).padStart(2, "0")), ...Array.from({ length: 24 }, (_, h) => "clk_" + String(h).padStart(2, "0")),
  ...Array.from({ length: 60 }, (_, m) => "m" + String(m).padStart(2, "0"))];

// 🔥 Firebase for "How was the track?" and "Send home a link" (Chu 11/28): the same free project as Ride together
// (cnx-enduro-ride), its own named app so the two never clash. Downloaded only when a rider posts or shares.
// cnxFire() → { D, db, uid, r(path) } or throws (no signal at first use). Reading never needs it (plain web address).
const CNX_FB_VER = "13.2.0";
let cnxFireP = null;
function cnxFire() {
  return cnxFireP || (cnxFireP = (async () => {
    const base = `https://www.gstatic.com/firebasejs/${CNX_FB_VER}/`;
    const [A, U, D] = await Promise.all(["firebase-app.js", "firebase-auth.js", "firebase-database.js"].map(f => import(base + f)));
    const app = A.getApps().find(a => a.name === "cnx-x") || A.initializeApp(window.CNX_FIREBASE, "cnx-x");
    const auth = U.getAuth(app);
    try { await Promise.race([auth.authStateReady(), new Promise(r => setTimeout(r, 4000))]); } catch (e) {}
    const cred = auth.currentUser ? { user: auth.currentUser } : await U.signInAnonymously(auth);
    const db = D.getDatabase(app);
    return { D, db, uid: cred.user.uid, r: p => D.ref(db, p) };
  })().catch(e => { cnxFireP = null; throw e; }));
}
const cnxDbUrl = path => `${window.CNX_FIREBASE ? window.CNX_FIREBASE.databaseURL : ""}/${path}.json`;
// The rider's first name, remembered on the phone (the same one Report a change and Ride together use).
const cnxName = {
  get: () => { try { return localStorage.getItem("cnx-repname") || localStorage.getItem("cnx-ride-name") || ""; } catch (e) { return ""; } },
  set: v => { try { localStorage.setItem("cnx-repname", v); } catch (e) {} },
};
// A link out to the phone's own share window (LINE, WhatsApp, Messages…); no share window → copied + a note.
async function cnxShareLink(text, url) {
  try { await navigator.clipboard.writeText(`${text} ${url}`); } catch (e) {}
  if (window.CNXApp) { const r = await cnxShareOpened(navigator.share({ title: text, text, url })).catch(() => "fail");
    if (r === "saved" || r === "cancel") return r === "saved" ? "shared" : "cancel"; }
  else if (navigator.share) { try { await navigator.share({ title: text, text, url }); return "shared"; } catch (e) { if (e.name === "AbortError") return "cancel"; } }
  cnxToast("✓ Link copied<small>Paste it in a chat</small>", 4500); return "copied";
}
// 📱 Android app: did the phone's share list really open? It takes the screen, so the page loses focus (no blur event
// comes while the app's GPS runs: checked on the emulator, so document.hasFocus() is asked every 250 ms; a real tap
// on the button gives the page focus first).
// Not within 6 s → "noshow", so the page can say so instead of doing nothing (Chu 12/19 ride). The list's own
// answer comes later: "saved" (shared or closed) or "cancel".
function cnxShareOpened(sharing) {
  const done = Promise.resolve(sharing).then(() => "saved", e => e && e.name === "AbortError" ? "cancel" : "fail");
  if (!document.hasFocus()) return done;  // focus already gone (it comes back with the next touch): can't tell, just wait
  const shown = new Promise(res => {
    const t0 = Date.now(), iv = setInterval(() => {
      if (!document.hasFocus() || document.visibilityState === "hidden") { clearInterval(iv); res(true); }
      else if (Date.now() - t0 > 6000) { clearInterval(iv); res(false); }
    }, 250);
    done.then(() => clearInterval(iv));
  });
  return Promise.race([done, shown.then(ok => ok ? done : "noshow")]);
}

// 🔆 Keep the screen on (Chu 11/28 ride: after ~3 h the iPhone locked every few minutes, GPS stopped with it, turns missed).
// Two ways at once, because phones differ: the browser's own screen lock (wakeLock), asked again by itself
// whenever the phone lets it go (it does that quietly: low battery, heat, a pop-up), and a tiny silent video
// on a loop, the old trick that also keeps an iPhone awake when the screen lock isn't there or is refused.
// Chu 11/28 ride 4: locked again from km 34.8 on Red Sands. So (1) the video now plays from the phone's memory
// (a copy made once), never from the site, so weak signal can't stall it; (2) it's started again by any touch on
// the screen (iPhone Low Power Mode blocks videos that start by themselves); (3) every step goes in a diary on
// the phone (cnxLog, open the site with ?awakelog to read it) so the next ride shows which way stopped and when.
// Anyone can ask (location ON, rain lock); it's on while at least one asks. cnxAwake.state(): "lock" | "video" | "none" | "off".
const cnxLog = (() => {
  const KEY = "cnx-awake-log";
  return ev => { try { const l = JSON.parse(localStorage.getItem(KEY) || "[]"); l.push([Date.now(), ev]); localStorage.setItem(KEY, JSON.stringify(l.slice(-300))); } catch (e) {} };
})();
const cnxAwake = (() => {
  const want = new Set();
  let lock = null, asking = false, vid = null, blobUrl = null, timer = 0, refused = false, lastState = "", askedT = 0;
  const log = cnxLog;
  const visible = () => document.visibilityState === "visible";
  const getLock = async () => {
    if (!want.size || lock || asking || !visible() || !("wakeLock" in navigator)) return;
    asking = true;
    try {
      lock = await navigator.wakeLock.request("screen"); refused = false; log("lock on");
      lock.addEventListener("release", () => { lock = null; log("lock released"); if (want.size && visible()) setTimeout(getLock, 1000); });
    } catch (e) { lock = null; if (!refused) log("lock refused " + e.name); refused = true; }
    asking = false;
  };
  // the video's file, copied into the phone's memory once: plays with no signal and no background helper in between
  const loadBlob = () => blobUrl ? Promise.resolve(blobUrl) :
    fetch("audio/awake.mp4").then(r => r.ok ? r.blob() : null).then(b => (blobUrl = b ? URL.createObjectURL(b) : null)).catch(() => null);
  const getVideo = () => {
    if (!want.size) return;
    if (!vid) {
      vid = document.createElement("video");
      vid.setAttribute("playsinline", ""); vid.setAttribute("muted", ""); vid.muted = true; vid.loop = true; vid.preload = "auto";
      vid.setAttribute("aria-hidden", "true"); vid.src = "audio/awake.mp4";
      vid.style.cssText = "position:fixed;left:0;top:0;width:1px;height:1px;opacity:0.01;pointer-events:none;z-index:-1";
      vid.addEventListener("timeupdate", () => { if (vid.currentTime > 1.5) vid.currentTime = 0.2; });
      ["playing", "pause", "stalled", "error", "ended"].forEach(ev => vid.addEventListener(ev, () => {
        log("video " + ev + (ev === "error" && vid.error ? " " + vid.error.code : ""));
        if (ev !== "playing" && want.size && visible()) setTimeout(getVideo, 1500);
      }));
      document.body.appendChild(vid);
      loadBlob().then(u => { if (u && vid && vid.src !== u) { const was = !vid.paused; vid.src = u; if (was || want.size) vid.play().catch(() => {}); } });
    }
    if (vid.paused) vid.play().catch(e => {
      log("video refused " + (e && e.name));
      // neither way is on (Low Power Mode blocks the video until a touch): ask for one tap, at most once a minute
      // never in the installed app (Play Store / home-screen app): it keeps the screen on by itself (Chu 16 Dec)
      const app = matchMedia("(display-mode: standalone), (display-mode: fullscreen)").matches || navigator.standalone || document.referrer.startsWith("android-app://");
      if (!app && !lock && typeof cnxToast === "function" && Date.now() - askedT > 60000) { askedT = Date.now(); cnxToast("🔆 Tap the map once<small>so the screen stays on</small>", 6000); }
    });
  };
  const note = () => { const s = !want.size ? "off" : lock ? "lock" : vid && !vid.paused ? "video" : "none"; if (s !== lastState) { lastState = s; log("state " + s); } };
  const check = () => { if (want.size && visible()) { getLock(); getVideo(); } setTimeout(note, 1500); };
  document.addEventListener("visibilitychange", () => { log(visible() ? "page shown" : "page hidden"); check(); });
  // any touch is a "tap": the phone lets the video start from it even in Low Power Mode
  document.addEventListener("pointerdown", () => { if (want.size && (!lock || (vid && vid.paused))) check(); }, { capture: true, passive: true });
  window.addEventListener("offline", () => log("no signal")); window.addEventListener("online", () => log("signal back"));
  if (navigator.getBattery) navigator.getBattery().then(b => {
    const bl = () => log("battery " + Math.round(b.level * 100) + "%" + (b.charging ? " charging" : ""));
    b.addEventListener("levelchange", () => { if (Math.round(b.level * 100) % 5 === 0) bl(); }); b.addEventListener("chargingchange", bl);
  }).catch(() => {});
  return {
    // call from a tap where possible: the video may only start from a tap
    on: who => { if (!want.has(who)) log("on " + who); want.add(who); check(); clearInterval(timer); timer = setInterval(check, 20000); },
    off: who => {
      if (want.has(who)) log("off " + who);
      want.delete(who); if (want.size) return;
      clearInterval(timer); if (lock) { lock.release().catch(() => {}); lock = null; } if (vid) vid.pause();
    },
    state: () => !want.size ? "off" : lock ? "lock" : vid && !vid.paused ? "video" : "none",
    log: () => { try { return JSON.parse(localStorage.getItem("cnx-awake-log") || "[]"); } catch (e) { return []; } },
  };
})();
// ?awakelog → the phone's keep-awake + sound diary on screen (newest first), for a screenshot after a ride.
if (/[?&]awakelog\b/.test(location.search)) document.addEventListener("DOMContentLoaded", () => {
  const l = cnxAwake.log().reverse(), d = document.createElement("pre");
  const hm = t => new Date(t).toLocaleString("en-GB", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", second: "2-digit" });
  d.textContent = "Keep-awake diary (newest first)\n\n" + (l.length ? l.map(([t, e]) => hm(t) + "  " + e).join("\n") : "empty");
  d.style.cssText = "position:fixed;inset:0;z-index:99999;margin:0;padding:16px;overflow:auto;background:#000;color:#eee;font:13px/1.5 ui-monospace,monospace;white-space:pre-wrap";
  document.body.appendChild(d);
});

// "Where am I" button, bottom right: one tap = location ON, next tap = OFF (a small ON/OFF sign shows which).
// While ON the phone's position shows as a blue dot and the map keeps it in the middle as the rider moves.
// Dragging the map (or opening another track) pauses that so the rider can look around; after 5 s without
// touching the map it centres on the rider again by itself.
// The screen stays awake while it's ON. The phone asks permission the first time (its own pop-up). Nothing is sent anywhere.
// whereText(latlng) → extra line for the dot's label (the track page uses it for "km X of this track").
const LOCATE_RESUME_MS = 5000;
function addLocate(map, whereText, routeBearing) {
  if (!("geolocation" in navigator)) return;
  let watch = null, dot = null, ring = null, last = null, follow = false, resume = null, btn = null, msg = null, sign = null;
  // Keep the screen on while location is ON, so the phone doesn't lock mid-ride and freeze the dot.
  // The phone drops this hold whenever the page is hidden, so take it again when the rider comes back.
  const holdScreen = () => { if (watch !== null) cnxAwake.on("locate"); };
  const freeScreen = () => cnxAwake.off("locate");
  // A small tag beside the dot with the km on the open track (e.g. "19.8 km"), small so it doesn't hide the map.
  // On the track list there's nothing to say, so the dot stands alone.
  // 🧭 Compass (main map only): grey while location is OFF; tap = North up, tap again = Route up (the map turns
  // so the way ahead points up), tap again = North up. The needle always points to real north.
  // Route up follows the open track's direction at your km; away from the track it follows the way you move.
  let cmpMode = "north", cmpBtn = null, prev = null, heading = null, cmp = null;
  const cmpShow = () => {
    if (!cmpBtn) return;
    const on = watch !== null && !!last;  // awake only once the phone has found you
    cmpBtn.classList.toggle("off", !on); cmpBtn.classList.toggle("route", on && cmpMode === "route");
    const t = !on ? "Compass: turn location on first" : cmpMode === "route" ? "Route up. Tap for north up" : "North up. Tap to turn the map with the route";
    cmpBtn.title = t; cmpBtn.setAttribute("aria-label", t);
    cmpBtn.querySelector("svg").style.transform = `rotate(${map.getBearing ? map.getBearing() : 0}deg)`;
  };
  const bearingTo = (a, b) => {  // degrees clockwise from north, a → b
    const y = Math.sin((b.lng - a.lng) * Math.PI / 180) * Math.cos(b.lat * Math.PI / 180);
    const x = Math.cos(a.lat * Math.PI / 180) * Math.sin(b.lat * Math.PI / 180) - Math.sin(a.lat * Math.PI / 180) * Math.cos(b.lat * Math.PI / 180) * Math.cos((b.lng - a.lng) * Math.PI / 180);
    return (Math.atan2(y, x) * 180 / Math.PI + 360) % 360;
  };
  const turnTo = h => {
    if (h == null || !map.setBearing) return;
    const now = (360 - map.getBearing()) % 360, diff = Math.abs(((h - now) + 540) % 360 - 180);
    if (diff < 4) return;  // ignore tiny wobbles
    map.setBearing(-h); cmpShow();
    if (follow && last && map.cnxLead) map.panTo(aim(last), { animate: false });  // turning moves the dot: put it back low
  };
  const cmpFix = () => {  // called on every GPS fix
    if (!routeBearing) return;
    const moved = prev && last.distanceTo(prev) >= 15;
    if (!prev || moved) {
      const h = routeBearing(last, prev);
      heading = h != null ? h : moved ? bearingTo(prev, last) : heading;
      prev = L.latLng(last.lat, last.lng);
    }
    if (cmpMode === "route") turnTo(heading);
    cmpShow();
  };
  const cmpReset = () => { cmpMode = "north"; prev = null; heading = null; if (map.setBearing) map.setBearing(0); cmpShow(); };
  if (routeBearing) {
    map.on("rotate", () => { if (cmpBtn) cmpBtn.querySelector("svg").style.transform = `rotate(${map.getBearing()}deg)`; });
    cmp = L.control({ position: "bottomright" });
    cmp.onAdd = () => {
      const box = L.DomUtil.create("div", "leaflet-bar compass");
      box.innerHTML = `<a href="#" role="button"><svg viewBox="0 0 24 24" width="30" height="30" aria-hidden="true"><path d="M12 2 15.5 12h-7z" class="n"/><path d="M12 22 8.5 12h7z" class="s"/><circle cx="12" cy="12" r="1.6" class="c"/></svg></a>`;
      L.DomEvent.disableClickPropagation(box);
      cmpBtn = box.querySelector("a");
      cmpBtn.addEventListener("click", e => {
        e.preventDefault();
        if (stuck) {  // the tap wakes the compass (iPhone allows the restart only from a tap); the mode stays
          if (typeof DeviceOrientationEvent !== "undefined" && typeof DeviceOrientationEvent.requestPermission === "function")
            DeviceOrientationEvent.requestPermission().catch(() => {});
          listen(); restartAt = Date.now(); turnAt = Date.now(); setStuck(false); return;
        }
        if (watch === null || !last) return;  // grey: location is off or not found yet
        if (cmpMode === "north") { cmpMode = "route"; turnTo(heading); }
        else { cmpMode = "north"; map.setBearing(0); }
        cmpShow();
      });
      setTimeout(cmpShow, 0);
      return box;
    };
  }
  // ▶ Navigate sets map.cnxLead (e.g. 0.22): the dot sits that share of the screen below the middle, more road ahead
  const aim = ll => {
    if (!map.cnxLead) return ll;
    const p = map.latLngToContainerPoint(ll), sz = map.getSize();
    return map.containerPointToLatLng([p.x, p.y - sz.y * map.cnxLead]);
  };
  // Thin bright green line from the dot = where the phone points (its compass), whenever location is ON (Chu 11/21).
  // iPhone asks once ("Allow motion & orientation") when location is turned on; it must be asked straight from the tap.
  // Riding (faster than walking): the line follows the way GPS says you're going, so the bike's metal can't freeze it.
  // Stopped / on foot: the compass. iPhone's compass can stop sending (Chu 11/21, ~10× a ride): after 3 s of silence
  // the site reconnects it by itself; still silent or unsure → the line fades (never a wrong line; Chu 11/26 kept it) and 🧭 pulses: one tap wakes it.
  let phoneDir = null, beam = null, beamRaf = 0, gpsDir = null, gpsAt = 0, turnAt = 0, gotTurn = false, stuck = false, restartAt = 0, unsure = false, wakeTag = null, prevFix = null;
  const dirNow = () => (gpsDir != null && Date.now() - gpsAt < 6000 && !map.cnxWalking) ? { d: gpsDir, gps: true } : { d: phoneDir, gps: false };
  const beamDraw = () => {
    cancelAnimationFrame(beamRaf);
    beamRaf = requestAnimationFrame(() => {
      if (!beam) return;
      const { d, gps } = dirNow();
      if (d == null || !last || watch === null) { beam.hidden = true; return; }
      const p = map.latLngToContainerPoint(last), b = map.getBearing ? map.getBearing() : 0;
      beam.style.left = p.x + "px"; beam.style.top = (p.y - 2000) + "px";
      beam.style.transform = `rotate(${d + b}deg)`; beam.hidden = false;
      beam.classList.toggle("dim", !gps && (stuck || unsure));
    });
  };
  const onTurn = e => {
    let h = null;
    if (e.webkitCompassHeading != null) h = e.webkitCompassHeading;  // iPhone
    else if (e.absolute && e.alpha != null) h = (360 - e.alpha + ((screen.orientation && screen.orientation.angle) || 0)) % 360;  // Android
    if (h == null) return;
    turnAt = Date.now(); gotTurn = true;
    unsure = e.webkitCompassAccuracy != null && (e.webkitCompassAccuracy < 0 || e.webkitCompassAccuracy > 35);
    if (stuck) setStuck(false);
    phoneDir = h; beamDraw();
  };
  const setStuck = on => {
    stuck = on;
    if (cmpBtn) cmpBtn.classList.toggle("wake", on);
    if (!wakeTag) { wakeTag = document.createElement("div"); wakeTag.className = "cmpwake"; wakeTag.textContent = "Tap 🧭 to wake the compass"; map.getContainer().appendChild(wakeTag); }
    wakeTag.hidden = !on; beamDraw();
  };
  const listen = () => { window.removeEventListener(turnEvent, onTurn); window.addEventListener(turnEvent, onTurn); };
  setInterval(() => {  // the compass watchdog
    if (watch === null || !gotTurn) return;
    const quiet = Date.now() - turnAt;
    if (quiet > 3000 && Date.now() - restartAt > 8000) { restartAt = Date.now(); listen(); }
    else if (quiet > 6500 && !stuck) setStuck(true);
  }, 1000);
  const gpsFix = pos => {  // direction of travel from GPS, only while really moving
    const c = pos.coords, now = fixTime(pos), here = L.latLng(c.latitude, c.longitude);
    if (c.speed != null && c.speed >= 2.2 && c.heading != null && !isNaN(c.heading)) { gpsDir = c.heading; gpsAt = now; }
    else if (prevFix && now - prevFix.t <= 6000 && here.distanceTo(prevFix.ll) >= 12 && here.distanceTo(prevFix.ll) / ((now - prevFix.t) / 1000) >= 2.2) {
      gpsDir = bearingTo(prevFix.ll, here); gpsAt = now; }
    if (!prevFix || here.distanceTo(prevFix.ll) >= 5 || now - prevFix.t > 6000) prevFix = { ll: here, t: now };
  };
  const turnEvent = "ondeviceorientationabsolute" in window ? "deviceorientationabsolute" : "deviceorientation";
  const beamStart = () => {
    if (!beam) { beam = document.createElement("div"); beam.className = "phonebeam"; beam.hidden = true; map.getContainer().appendChild(beam); }
    // (newer Chrome asks too; listen either way: a phone that says no simply sends nothing)
    if (typeof DeviceOrientationEvent !== "undefined" && typeof DeviceOrientationEvent.requestPermission === "function")
      DeviceOrientationEvent.requestPermission().catch(() => {});
    listen();
  };
  const beamStop = () => { window.removeEventListener(turnEvent, onTurn); phoneDir = null; gotTurn = false; if (stuck) setStuck(false); beamDraw(); };
  map.on("move zoom rotate viewreset resize", beamDraw);
  const label = () => (whereText && last ? whereText(last) : "");
  const setLabel = () => {
    if (!dot) return;
    const text = label();
    if (!text) { if (dot.getTooltip()) dot.unbindTooltip(); return; }
    if (dot.getTooltip()) dot.setTooltipContent(text);
    else dot.bindTooltip(text, { permanent: true, direction: "right", offset: [10, 0], className: "youkm" });
  };
  const say = text => { if (msg) { msg.textContent = text; msg.hidden = !text; } };
  const pause = () => {
    if (watch === null) return;
    follow = false;
    clearTimeout(resume);
    resume = setTimeout(() => { if (watch !== null && last) { follow = true; map.panTo(aim(last), { animate: true }); } }, LOCATE_RESUME_MS);
  };
  // Another track opened / back to the list: new label text, and let the map show that track for a moment.
  map.on("whererefresh", () => { if (dot) { setLabel(); pause(); } });
  map.on("dragstart zoomstart", e => { if (e.type === "dragstart" || !follow) pause(); });
  map.on("dragend", pause);  // restart the 5 s from when the finger lifts
  const ctl = L.control({ position: "bottomright" });
  ctl.onAdd = () => {
    const box = L.DomUtil.create("div", "leaflet-bar locate");
    box.innerHTML = `<span class="locsign">OFF</span><a href="#" role="button" title="Location off. Tap to show where I am" aria-label="Location off. Tap to show where I am" aria-pressed="false"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M21 3 3 10.5l7.5 3 3 7.5L21 3z" fill="currentColor"/></svg></a><span class="locmsg" hidden></span>`;
    L.DomEvent.disableClickPropagation(box);
    btn = box.querySelector("a"); msg = box.querySelector(".locmsg"); sign = box.querySelector(".locsign");
    const show = on => {
      btn.classList.toggle("on", on); sign.classList.toggle("on", on); sign.textContent = on ? "ON" : "OFF";
      const t = on ? "Location on. Tap to turn it off" : "Location off. Tap to show where I am";
      btn.title = t; btn.setAttribute("aria-label", t); btn.setAttribute("aria-pressed", String(on));
    };
    const stop = () => {
      if (watch !== null) navigator.geolocation.clearWatch(watch);
      watch = null; last = null; follow = false; clearTimeout(resume);
      if (dot) { map.removeLayer(dot); map.removeLayer(ring); dot = ring = null; }
      freeScreen(); show(false); say(""); cmpReset(); beamStop();
      map.fire("whereupdate", { latlng: null });  // location off: the page clears its own "you are here" marks
    };
    btn.addEventListener("click", e => {
      e.preventDefault();
      if (watch !== null) return stop();
      show(true); follow = true; say("Finding you…");
      if (routeBearing) cmpMode = "route";  // track up by default (Chu 11/21: 95% of the time); 🧭 switches
      if (CNX_BETA) beamStart();  // straight from the tap (iPhone's compass question needs that)
      let first = true;
      // No timeout: in the hills the GPS can drop for a while; the watch keeps going and the dot
      // comes back by itself. Only a "blocked" answer stops it.
      watch = navigator.geolocation.watchPosition(pos => {
        last = L.latLng(pos.coords.latitude, pos.coords.longitude);
        const acc = pos.coords.accuracy;
        if (!dot) {
          ring = L.circle(last, { radius: acc, color: "#2f7cf6", weight: 1, fillOpacity: 0.12, interactive: false }).addTo(map);
          dot = L.circleMarker(last, { radius: 8, color: "#fff", weight: 3, fillColor: "#2f7cf6", fillOpacity: 1 })
            .addTo(map);
        } else {
          dot.setLatLng(last); ring.setLatLng(last).setRadius(acc);
        }
        say("");
        gpsFix(pos);
        map.fire("whereupdate", { latlng: last, pos });  // pos: time, accuracy and height, for Navigate and Record
        cmpFix();  // the page can mark the rider elsewhere too (the height chart)
        beamDraw();
        setLabel();
        if (first) { map.setView(last, Math.max(map.getZoom(), 14)); first = false; if (map.cnxLead) map.panTo(aim(last), { animate: false }); }
        else if (follow) map.panTo(aim(last), { animate: true });
      }, err => {
        if (err.code === 1) { stop(); say("Location is blocked. Allow it for this site in your phone's settings."); }
        else if (!dot) say("Looking for GPS signal…");
      }, { enableHighAccuracy: true, maximumAge: 5000 });
      holdScreen();
      cmpShow();  // location is on now: the compass wakes up
    });
    return box;
  };
  ctl.addTo(map);
  if (cmp) cmp.addTo(map);  // added after, so it sits above the location button
  // For ▶ Navigate and ⏺ Record: turn location on (same as tapping the button) and turn the map with the route.
  map.cnxLocate = {
    on: () => { if (watch === null && btn) btn.click(); },
    isOn: () => watch !== null,
    where: () => last,
    routeUp: () => { if (!routeBearing) return; cmpMode = "route"; if (last) turnTo(heading); cmpShow(); },
  };
}

// 🔒 Rain lock, bottom left: one tap and the screen ignores every touch (rain drops make phones tap and scroll
// by themselves). The map keeps following the rider and the screen stays awake. To unlock: drag the "Drag to unlock" tab
// from the left edge into the middle circle and HOLD it there 1 s (the circle fills green) — Chu 11/26: a drag that
// just brushes the middle shouldn't unlock. Leave the circle or let go early = still locked. 👖 Pocket screen (ride.js) is the same lock on black.
// The phone's Back button while locked stays on the page and points at the slide (Android "Back" used to leave the
// site with no signal and lose the ride).
function addRainLock(map) {
  let locked = false, cover = null, btn = null, knob = null, hint = null, hintT = null, ourState = false;
  const holdScreen = () => { if (locked) cnxAwake.on("rainlock"); };
  const flash = () => { hint.classList.add("flash"); clearTimeout(hintT); hintT = setTimeout(() => hint.classList.remove("flash"), 1400); };
  const setLocked = on => {
    if (locked === on) return;
    locked = on;
    document.body.classList.toggle("rainlocked", on);
    if (!on) document.body.classList.remove("pocket");
    cover.hidden = !on;
    btn.classList.toggle("on", on);
    const t = on ? "Locked. Drag the left tab to the middle." : "Lock the screen (rain)";
    btn.title = t; btn.setAttribute("aria-label", t); btn.setAttribute("aria-pressed", String(on));
    if (on) {
      holdScreen();
      try { history.pushState({ cnxLock: 1 }, ""); ourState = true; } catch (e) {}
    } else {
      cnxAwake.off("rainlock");
      if (ourState && history.state && history.state.cnxLock) { ourState = false; try { history.back(); } catch (e) {} }
      ourState = false;
    }
  };
  window.addEventListener("popstate", () => {  // Back while locked: stay, show how to unlock
    if (!locked) return;
    try { history.pushState({ cnxLock: 1 }, ""); ourState = true; } catch (e) {}
    flash();
  });
  const swallow = e => { if (e.target.closest && e.target.closest(".rl-knob")) return; if (e.cancelable) e.preventDefault(); e.stopPropagation(); };
  cover = document.createElement("div");
  cover.className = "raincover"; cover.hidden = true;
  cover.innerHTML = `<div class="rl-slide"><div class="rl-ring"></div><div class="rl-arr">› › ›</div>
    <div class="rl-knob" role="slider" aria-label="Drag to unlock">Drag to unlock</div></div>
    <div class="rl-rings" hidden><i></i><i></i><i></i><b></b><u></u><em>Hold here 1 second</em></div>
    <p class="rl-pocketmsg">Don't turn off your phone</p>`;  // 👖 Pocket screen only (Chu 11/26), red on black
  ["touchstart", "touchmove", "touchend", "pointerdown", "pointerup", "mousedown", "mouseup", "click", "dblclick", "wheel", "contextmenu", "gesturestart"]
    .forEach(ev => cover.addEventListener(ev, swallow, { passive: false }));
  document.body.appendChild(cover);
  knob = cover.querySelector(".rl-knob"); hint = knob;  // Chu 11/26 (his video): a slim "Drag to unlock" tab on the left edge; drag right, rings open around the finger
  const ring = cover.querySelector(".rl-ring");
  // the drag (Chu 11/26): finger down on the tab → circles appear in the middle of the screen, shrinking big → small
  // on a loop; drag the finger into the middle and keep it there 1 s while the circle fills green = unlocked
  // (Chu 11/26). The tab moves with the finger; let go, or slide out of the circle before the 1 s, and it bounces back
  // to the edge. "Hold here 1 second" shows above the circle while dragging. Same lock on the Ride together 👖 Pocket screen.
  const rings = cover.querySelector(".rl-rings");
  let x0 = null, y0 = null, pid = null, fx = 0, fy = 0;
  const HIT = 50;  // px from the middle that counts as "in"
  const mid = () => [innerWidth / 2, innerHeight / 2];
  const inRing = () => { const [cx, cy] = mid(); return Math.hypot(fx - cx, fy - cy) <= HIT; };
  const HOLD = 1000;  // ms inside the circle to unlock
  let holdT = null;
  const stopHold = () => { clearTimeout(holdT); holdT = null; rings.classList.remove("in"); };
  const done = () => { x0 = null; pid = null; stopHold(); rings.hidden = true; knob.classList.remove("in", "held"); };
  const home = bounce => {  // the tab back to the left edge: a little bounce when the unlock didn't happen
    knob.style.transition = bounce ? "transform .5s cubic-bezier(.34,1.56,.64,1)" : "none"; knob.style.transform = "";
  };
  const bounceBack = () => { done(); home(true); flash(); };
  const track = e => {
    fx = e.clientX; fy = e.clientY;
    knob.style.transform = `translate(${fx - x0}px, ${fy - y0}px)`;
    if (inRing()) {
      if (!holdT) { rings.classList.add("in"); holdT = setTimeout(() => { done(); home(false); try { navigator.vibrate && navigator.vibrate(40); } catch (er) {} setLocked(false); }, HOLD); }
    } else if (holdT) bounceBack();  // slid out of the circle before the 1 s
  };
  knob.addEventListener("pointerdown", e => {
    e.preventDefault(); e.stopPropagation(); x0 = e.clientX; y0 = e.clientY; pid = e.pointerId; knob.style.transition = "none";
    try { knob.setPointerCapture(pid); } catch (er) {}
    const [cx, cy] = mid(); rings.style.left = cx + "px"; rings.style.top = cy + "px";
    rings.hidden = false; knob.classList.add("held"); track(e);
  });
  knob.addEventListener("pointermove", e => { if (x0 == null || e.pointerId !== pid) return; e.preventDefault(); track(e); });
  const drop = e => {
    if (x0 == null || (e && e.pointerId !== pid)) return;
    if (e && e.clientX != null) { fx = e.clientX; fy = e.clientY; }
    bounceBack();  // let go before the 1 s hold = still locked, the tab bounces back
  };
  knob.addEventListener("pointerup", drop); knob.addEventListener("pointercancel", drop);
  const ctl = L.control({ position: "bottomleft" });
  ctl.onAdd = () => {
    const box = L.DomUtil.create("div", "leaflet-bar rainlock");
    box.innerHTML = `<a href="#" role="button" aria-pressed="false"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M7 10V8a5 5 0 0 1 10 0v2h1.5c.8 0 1.5.7 1.5 1.5v8c0 .8-.7 1.5-1.5 1.5h-13C4.7 21 4 20.3 4 19.5v-8C4 10.7 4.7 10 5.5 10H7zm2 0h6V8a3 3 0 0 0-6 0v2z" fill="currentColor"/></svg></a>`;
    L.DomEvent.disableClickPropagation(box); L.DomEvent.disableScrollPropagation(box);
    btn = box.querySelector("a");
    btn.addEventListener("click", e => { e.preventDefault(); if (locked) flash(); else setLocked(true); });
    btn.addEventListener("contextmenu", e => e.preventDefault());
    setTimeout(() => { locked = true; setLocked(false); }, 0);
    return box;
  };
  ctl.addTo(map);
  map.cnxLock = { lock: () => setLocked(true), unlock: () => setLocked(false), isOn: () => locked };
}

// 💾 Offline map, bottom left above the lock. On a track page one tap saves that track's map to the phone
// (our own map pieces in site/offline/, cut by tools/offline-tiles: the OSM map server doesn't allow saving
// its map), plus the page itself, so the track, the map and the blue dot all work with no signal.
// Saved = green with a tick; tap again to remove it. With no signal the map switches to the saved map by itself
// (also when the OSM map stops loading), and back when the signal returns. The saved map is also in the layer
// menu as "Saved map (offline)". It's a simpler map: roads, villages, rivers, green forest, and dirt tracks and
// paths as brown dashed lines like on the OSM map.
const OFFLINE_TILES = "cnx-offline-v1", OFFLINE_SHELL = "cnx-shell-v1";
// Which map pieces exist (site/offline/tracks.json): "tiles" = the saved map's pieces, "elev" = hill heights for the
// paper-hills map. A piece outside these isn't asked for at all (it doesn't exist: no "not found" errors).
let cnxOffIdx = null;
function cnxOfflineIndex() {
  const saved = () => caches.open(OFFLINE_SHELL).then(c => c.match("offline/tracks.json")).then(r => { if (!r) throw 0; return r.json(); });
  return cnxOffIdx || (cnxOffIdx = fetch("offline/tracks.json", { cache: "no-cache" }).then(r => r.json()).catch(saved).then(idx => {
    const tiles = new Set(), elev = new Set();
    Object.values(idx.tracks).forEach(t => { t.tiles.forEach(k => tiles.add(k)); (t.elev || []).forEach(k => elev.add(k)); });
    return { idx, tiles, elev };
  }).catch(() => { cnxOffIdx = null; return null; }));
}
// The map drawing library (loaded only when a saved or paper map is first shown), set up to read saved pieces.
let cnxPM = null;
function cnxLoadPM() {
  return cnxPM || (cnxPM = new Promise((ok, bad) => {
    if (window.protomapsL) return ok();
    const sc = document.createElement("script"); sc.src = "vendor/protomaps-leaflet.js"; sc.onload = ok;
    sc.onerror = () => { cnxPM = null; bad(); }; document.head.appendChild(sc);
  }).then(() => {
    const P = window.protomapsL;
    if (P.ZxySource.prototype.__cnxSafe) return;
    // A piece that can't be read (no signal, not saved) is drawn as an empty piece.
    const get = P.ZxySource.prototype.get;
    P.ZxySource.prototype.get = async function (c, size) {
      try { return await get.call(this, c, size); } catch (e) { if (e && e.name === "AbortError") throw e; return new Map(); }
    };
    P.ZxySource.prototype.__cnxSafe = true;
    // Saved pieces are read straight from the phone's store, so the map works with no signal even when the
    // background helper (sw.js) isn't running yet (first visit, or a phone that stopped it).
    const f0 = window.fetch.bind(window);
    window.fetch = async (u, opt) => {
      const url = typeof u === "string" ? u : (u && u.url) || "";
      const m = url.match(/offline\/(tiles|elev)\/(\d+\/\d+\/\d+)\./);
      if (m) {
        const ix = await cnxOfflineIndex();
        if (ix && !ix[m[1]].has(m[2])) return new Response(new ArrayBuffer(0));  // outside the saved strip: an empty piece
        try { const hit = await (await caches.open(OFFLINE_TILES)).match(new URL(url, location.href).href); if (hit) return hit; } catch (e) {}
      }
      return f0(u, opt);
    };
  }));
}
// 🗺 Paper hills (F1 look, Chu 12/14): real hill heights as stacked green paper, cream roads and name chips (f1map.js).
// The map while navigating (nav.js); in the map menu for everyone else. Works with no signal for a saved track.
function cnxPaperMap() {
  const g = L.layerGroup();
  let on = null;  // the map it's on: .cnx-paper drops the colour tint the street maps get (f1.css)
  g.on("remove", () => { if (on) on.getContainer().classList.remove("cnx-paper"); on = null; });
  g.on("add", async () => {
    on = g._map; on.getContainer().classList.add("cnx-paper");
    try {
      await cnxLoadPM();
      if (!window.F1Map) await new Promise((ok, bad) => {
        const sc = document.createElement("script"); sc.src = "f1map.js"; sc.onload = ok; sc.onerror = bad; document.head.appendChild(sc);
      });
      if (!g.cnxParts) g.cnxParts = [new F1Map.PaperHills(), F1Map.bigWater(), F1Map.paperRoads(window.protomapsL)];
      if (g._map) g.cnxParts.forEach(l => { if (!g.hasLayer(l)) g.addLayer(l); });
    } catch (e) {}
  });
  return g;
}
function addOffline(map, o) {
  if (!("caches" in window)) return;
  let index = null, pm = null, auto = false, before = null, busy = false, btn = null, sign = null, signT = null;
  const getIndex = async () => index || (index = await (await fetch("offline/tracks.json", { cache: "no-cache" })).json());
  const loadLib = cnxLoadPM;
  // The map layer itself, made the first time it's needed (the drawing library loads only then).
  const group = L.layerGroup();
  group.on("remove", () => map.getContainer().classList.remove("cnx-paper"));
  group.on("add", async () => {
    map.getContainer().classList.add("cnx-paper");  // drawn as Paper hills: no street-map tint (f1.css)
    try {
      await loadLib();
      // The saved map is drawn as Paper hills too (Chu 12/14): heights and roads both come from the saved pieces.
      if (!pm) {
        if (!window.F1Map) await new Promise((ok, bad) => {
          const sc = document.createElement("script"); sc.src = "f1map.js"; sc.onload = ok; sc.onerror = bad; document.head.appendChild(sc);
        });
        pm = L.layerGroup([new F1Map.PaperHills(), F1Map.bigWater(), F1Map.paperRoads(window.protomapsL)]);
      }
      if (map.hasLayer(group) && !group.hasLayer(pm)) group.addLayer(pm);
    } catch (e) { say("The saved map couldn't load", 4000); }
  });
  if (o.layersCtl) o.layersCtl.addBaseLayer(group, "Saved map (offline)");
  const baseOn = () => Object.values(o.bases).find(b => map.hasLayer(b));
  const toSaved = why => {
    if (map.hasLayer(group) || (map.cnxPaper && map.hasLayer(map.cnxPaper))) return;  // the paper map works with no signal itself
    before = baseOn() || before; auto = true;
    Object.values(o.bases).forEach(b => map.removeLayer(b));
    map.addLayer(group);
    if (why) say(why, 5000);
  };
  const toOnline = () => {
    if (!auto || !map.hasLayer(group)) return;
    auto = false; map.removeLayer(group); map.addLayer(before || Object.values(o.bases)[0]);
  };
  map.on("baselayerchange", e => { if (e.layer !== group) auto = false; });  // the rider picked a map: leave it
  window.addEventListener("offline", () => toSaved("No signal: showing your saved map"));
  window.addEventListener("online", toOnline);
  // Weak signal: the phone says "online" but the map pieces stop arriving.
  let fails = 0, failT = null;
  Object.values(o.bases).forEach(b => b.on("tileerror", () => {
    fails++; clearTimeout(failT); failT = setTimeout(() => { fails = 0; }, 15000);
    if (fails >= 6) toSaved("Map not loading: showing your saved map");
  }));
  Object.values(o.bases).forEach(b => b.on("tileload", () => { fails = 0; }));
  // Very weak signal (1 bar, Chu 11/26 ride): map pieces don't fail, they just never arrive, so nothing above fires.
  // A piece still loading after 8 s with nothing arriving for 8 s → the saved map. Back on the online map when a test
  // piece loads again (checked every 60 s).
  const STALL = 8000, pending = new Map(); let lastLoad = Date.now(), probeT = null;
  Object.values(o.bases).forEach(b => {
    b.on("tileloadstart", e => pending.set(e.tile, Date.now()));
    b.on("tileload", e => { pending.delete(e.tile); lastLoad = Date.now(); });
    b.on("tileerror tileunload", e => pending.delete(e.tile));
  });
  setInterval(() => {
    if (map.hasLayer(group) || document.visibilityState !== "visible") return;
    const now = Date.now();
    let old = false; pending.forEach((t0, el) => { if (!el.isConnected) pending.delete(el); else if (now - t0 > STALL) old = true; });
    if (old && now - lastLoad > STALL) { pending.clear(); toSaved("Weak signal: showing your saved map"); }
  }, 2000);
  const probe = () => {  // on the saved map because of weak signal: is the online map back?
    clearTimeout(probeT);
    probeT = setTimeout(async () => {
      if (!auto || !map.hasLayer(group)) return;
      const b = before || Object.values(o.bases)[0], c = map.getCenter(), z = Math.min(map.getZoom() | 0, 17);
      const x = Math.floor((c.lng + 180) / 360 * 2 ** z), y = Math.floor((1 - Math.log(Math.tan(c.lat * Math.PI / 180) + 1 / Math.cos(c.lat * Math.PI / 180)) / Math.PI) / 2 * 2 ** z);
      const url = b._url ? L.Util.template(b._url, L.extend({}, b.options, { s: (b.options.subdomains || "a")[0], x, y, z, r: "" })) : null;
      const ok = url && await new Promise(r => { const im = new Image(), t = setTimeout(() => r(false), 5000); im.onload = () => { clearTimeout(t); r(true); }; im.onerror = () => { clearTimeout(t); r(false); }; im.src = url + (url.includes("?") ? "&" : "?") + "cnxprobe=" + Date.now(); });
      if (ok && navigator.onLine !== false) { toOnline(); lastLoad = Date.now(); } else probe();
    }, 60000);
  };
  map.on("layeradd", e => { if (e.layer === group && auto) probe(); });
  if (navigator.onLine === false) setTimeout(() => toSaved("No signal: showing your saved map"), 0);

  // ---- the button ----
  const marker = id => new URL(`offline/saved/${id}`, location.href).href;  // a small record in the phone: "this track is saved"
  const say = (text, ms) => {
    if (!sign) return;
    clearTimeout(signT); sign.textContent = text; sign.hidden = !text;
    if (ms) signT = setTimeout(() => { sign.hidden = true; }, ms);
  };
  // Folded paper map with a down arrow (save the map) / with a tick (saved): reads as "map", not just "download".
  const MAP = `<path d="M3 6.5 8.5 4.5 15.5 7 21 5v12.5L15.5 19.5 8.5 17 3 19z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M8.5 4.5V17M15.5 7v5" fill="none" stroke="currentColor" stroke-width="1.6"/>`;
  const ICON_SAVE = `<svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true">${MAP}<circle cx="17.5" cy="17.5" r="5.2" fill="#2f7cf6"/><path d="M17.5 14.6v5.2m0 0-2.2-2.2m2.2 2.2 2.2-2.2" fill="none" stroke="#fff" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  const ICON_DONE = `<svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true">${MAP}<circle cx="17.5" cy="17.5" r="5.2" fill="#fff"/><path d="M15.2 17.6l1.6 1.6 3.1-3.3" fill="none" stroke="#2f9e6e" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  const show = (state, label) => {
    if (!btn) return;
    btn.className = state; btn.innerHTML = state === "saved" || state === "update" ? ICON_DONE : ICON_SAVE;
    btn.title = label; btn.setAttribute("aria-label", label);
  };
  const savedRec = async id => { const r = await (await caches.open(OFFLINE_TILES)).match(marker(id)); return r ? r.json() : null; };
  const refresh = async () => {
    if (busy) return;
    const t = o.track();
    if (!t) return show("", "Save a track's map for no signal: open a track first");
    const rec = await savedRec(t.id).catch(() => null);
    if (!rec) return show("", `Save the map of ${t.name} for no signal`);
    loadLib().catch(() => {});  // get the map drawing code now, while there's signal
    let fresh = true;
    if (navigator.onLine !== false) try { fresh = (await getIndex()).made === rec.made; } catch (e) {}
    show(fresh ? "saved" : "update", fresh ? `Map of ${t.name} saved. Tap to remove it` : `A newer map of ${t.name} is out. Tap to update`);
  };
  map.on("whererefresh", refresh);  // a track opened, or back to the list
  const shellUrls = t => {
    const u = ["./", "data/tracks.json", "offline/tracks.json", "areas/doi-suthep-pui.geojson", "areas/water.geojson", "vendor/protomaps-leaflet.js",
      "vendor/images/layers.png", "vendor/images/layers-2x.png", ...(t.mine ? [] : [`gpx/${t.file}`]), ...(t.side ? [`offline/side/${t.id}.json`] : []),
      ...CNX_VOICE_KEYS.map(k => `audio/voice/${k}.mp3`), "audio/awake.mp4",  // 🗣 voice works with no signal
      "f1map.js", ...[1, 2, 3, 4, 5].map(i => `img/f1/map/tex${i}.webp`)];  // 🗺 the paper-hills map
    document.querySelectorAll("script[src], link[rel=stylesheet][href]").forEach(e => u.push(e.getAttribute("src") || e.getAttribute("href")));
    return [...new Set(u)].filter(x => !/^https?:/.test(x));
  };
  let saving = null;
  const save = t => saving || (saving = save1(t).finally(() => { saving = null; }));
  const save1 = async t => {
    if (navigator.onLine === false) { say("No signal. Save it where there's signal or Wi-Fi", 5000); return "nosignal"; }
    busy = true; show("busy", "Saving…");
    try {
      if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
      const idx = await getIndex();
      // 🔒 a private track (My tracks): the pieces it needs that this site has (they're cut around the public tracks)
      const have = t.mine ? new Set(Object.values(idx.tracks).flatMap(x => x.tiles)) : null;
      const list = t.mine ? t.tiles.filter(k => have.has(k)) : (idx.tracks[t.id] || {}).tiles || [];
      const near = t.mine ? t.tiles.filter(k => k.startsWith("15/")) : [];
      const cover = t.mine && near.length ? Math.round(near.filter(k => have.has(k)).length / near.length * 100) : 100;
      if (!list.length) { if (t.mine) { busy = false; await refresh(); say("No saved map here yet: this site's offline map only covers the area of its own tracks", 7000); return "failed"; } throw new Error("no map for this track"); }
      const shell = await caches.open(OFFLINE_SHELL), tiles = await caches.open(OFFLINE_TILES);
      const jobs = [...shellUrls(t).map(u => [shell, u]), ...list.map(k => [tiles, `offline/tiles/${k}.mvt`]),
        ...((idx.tracks[t.id] || {}).elev || []).map(k => [tiles, `offline/elev/${k}.webp`])];  // hill heights for the paper-hills map
      let done = 0, next = 0;
      const worker = async () => {
        while (next < jobs.length) {
          const [c, u] = jobs[next++];
          if (!(await c.match(u))) {
            let ok = false;
            for (let a = 0; a < 3 && !ok; a++) { try { await c.add(new Request(u, { cache: "no-cache" })); ok = true; } catch (e) { if (a === 2) throw e; } }
          }
          done++; if (done % 10 === 0 || done === jobs.length) say(`Saving ${Math.round(done / jobs.length * 100)}%`);
        }
      };
      await Promise.all(Array.from({ length: 6 }, worker));
      await tiles.put(marker(t.id), new Response(JSON.stringify({ made: idx.made, tiles: list.length, ...(t.mine ? { list } : { bytes: idx.tracks[t.id].bytes }) })));
      busy = false; await refresh();
      say(cover < 95 ? `Saved ✓ The offline map covers about ${cover}% of ${t.name}` : `Saved ✓ ${t.name} works with no signal`, cover < 95 ? 7000 : 5000);
      return "done";
    } catch (e) {
      busy = false; await refresh();
      say("Couldn't save. Check the signal and try again", 6000);
      return "failed";
    }
  };
  const remove = async t => {
    const tiles = await caches.open(OFFLINE_TILES), idx = await getIndex().catch(() => null);
    const mineRec = t.mine ? await savedRec(t.id).catch(() => null) : null;
    await tiles.delete(marker(t.id));
    if (idx) {
      // keep pieces another saved track still uses (public ones from the index, private ones from their own record)
      const keep = new Set();
      for (const id of Object.keys(idx.tracks)) if (id !== t.id && (await tiles.match(marker(id)))) idx.tracks[id].tiles.forEach(k => keep.add(k));
      for (const req of await tiles.keys()) if (/\/offline\/saved\/my-/.test(req.url)) { const r = await (await tiles.match(req)).json().catch(() => ({})); (r.list || []).forEach(k => keep.add(k)); }
      const mineList = (mineRec && mineRec.list) || [];
      await Promise.all((t.mine ? mineList : (idx.tracks[t.id] || { tiles: [] }).tiles).filter(k => !keep.has(k)).map(k => tiles.delete(`offline/tiles/${k}.mvt`)));
      const keepE = new Set();
      for (const id of Object.keys(idx.tracks)) if (id !== t.id && (await tiles.match(marker(id)))) (idx.tracks[id].elev || []).forEach(k => keepE.add(k));
      await Promise.all(((idx.tracks[t.id] || {}).elev || []).filter(k => !keepE.has(k)).map(k => tiles.delete(`offline/elev/${k}.webp`)));
    }
    await refresh(); say("Removed from the phone", 3000);
  };
  // ▶ Navigate and 👥 Start / Join save the track's map by themselves (no question). Resolves when it's done:
  // "saved" (it already was), "done" (just saved), "nosignal" or "failed".
  map.cnxOffline = {
    ensure: async t => {
      if (o.lookup) t = o.lookup(t.id) || t;  // 🔒 a private track: its own list of map pieces
      if (await savedRec(t.id).catch(() => null)) return "saved";
      if (navigator.onLine === false) return "nosignal";
      return save(t);
    },
  };
  const ctl = L.control({ position: "bottomleft" });
  ctl.onAdd = () => {
    const box = L.DomUtil.create("div", "leaflet-bar offsave");
    box.innerHTML = `<a href="#" role="button"></a><span class="offsign" hidden></span>`;
    L.DomEvent.disableClickPropagation(box); L.DomEvent.disableScrollPropagation(box);
    btn = box.querySelector("a"); sign = box.querySelector(".offsign");
    btn.addEventListener("click", async e => {
      e.preventDefault();
      if (busy) return;
      const t = o.track();
      if (!t) return say("Open a track, then tap here to save its map", 4000);
      const rec = await savedRec(t.id).catch(() => null);
      if (rec && btn.className !== "update") { if (await cnxAsk(`Remove the saved map of ${t.name} from this phone?`, "", "Remove")) remove(t); return; }
      save(t);
    });
    show("", "Save a track's map for no signal: open a track first");
    setTimeout(refresh, 0);
    return box;
  };
  ctl.addTo(map);
}

// 🔍 No page zoom while riding (Chu 11/26: on iPhone and Android the whole page zoomed in mid-ride, boxes huge, and only
// a reload fixed it). While Navigate or Walk is on: the page can't be pinch-zoomed (Android: viewport; iPhone ignores
// that, so its pinch gesture is stopped), double taps don't zoom, and if the page still ends up zoomed it springs
// back by itself. The map's own pinch zoom is untouched. Track pages and the guides stay zoomable.
(() => {
  const vp = document.querySelector('meta[name="viewport"]');
  if (!vp) return;
  const normal = vp.getAttribute("content"), locked = "width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no";
  const riding = () => document.body.classList.contains("navmode") || document.body.classList.contains("walking");
  const block = e => { if (riding()) e.preventDefault(); };
  ["gesturestart", "gesturechange"].forEach(ev => document.addEventListener(ev, block, { passive: false }));
  let unzoomT = null;
  const unzoom = () => {  // iPhone: putting maximum-scale=1 back in the page resets the zoom
    vp.setAttribute("content", locked + ", viewport-fit=cover");
    clearTimeout(unzoomT); unzoomT = setTimeout(() => vp.setAttribute("content", riding() ? locked : normal), 300);
  };
  const apply = () => {
    const on = riding();
    vp.setAttribute("content", on ? locked : normal);
    document.documentElement.classList.toggle("nozoom", on);
    if (on && window.visualViewport && visualViewport.scale > 1.02) unzoom();
  };
  if (window.visualViewport) visualViewport.addEventListener("resize", () => { if (riding() && visualViewport.scale > 1.02) setTimeout(() => { if (riding() && visualViewport.scale > 1.02) unzoom(); }, 600); });
  const start = () => { new MutationObserver(apply).observe(document.body, { attributes: true, attributeFilter: ["class"] }); apply(); };
  if (document.body) start(); else document.addEventListener("DOMContentLoaded", start);
})();

// ⏺ Record, bottom left above the saved-map button: tap = start recording the ride (turns location on),
// tap again (red ⏹) = stop, then a box asks for a name and Save… lets the phone pick where the GPX file goes
// (computer and newer Android Chrome: a real save screen; iPhone: the share sheet, "Save to Files").
// The ride is kept in the phone while recording, so a reload or a closed tab doesn't lose it: the box comes back.
// Websites only get GPS while the page is on screen, so the screen is kept awake (location ON does that).
const REC_KEY = "cnx-rec-v1";
// iPhone / iPad (iPadOS reports itself as a Mac with touch): a website can't put a file in Files by itself, it goes
// through the share list, where "Save to Files" sits below the apps (Chu 11/26 ride: it took him a while to find).
const IOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
function addRecord(map) {
  if (!("geolocation" in navigator)) return;
  let rec = null, on = false, casing = null, line = null, btn = null, sign = null, tick = null, sheet = null;
  // Kept in the phone in pieces of 1,000 points (Chu 11/28: after 3 h the whole ride, 330 KB, was re-written on
  // every GPS point onto a full phone). A full piece is written once; only the newest piece is re-written, and
  // at most every 10 s while riding (and at once when the page is hidden or closed), so a crash loses ≤ 10 s.
  const PIECE = 1000;
  let pieces = 0, savedAt = 0;
  const store = () => {
    savedAt = Date.now();
    try {
      if (!rec) return forget();
      rec.on = on;
      for (const n = Math.floor(rec.pts.length / PIECE); pieces < n; pieces++)
        localStorage.setItem(REC_KEY + ":" + pieces, JSON.stringify(rec.pts.slice(pieces * PIECE, (pieces + 1) * PIECE)));
      localStorage.setItem(REC_KEY, JSON.stringify({ ...rec, pts: rec.pts.slice(pieces * PIECE), pieces }));
    } catch (e) {}
  };
  const storeSoon = () => { if (Date.now() - savedAt >= 10000) store(); };
  const forget = () => { try { localStorage.removeItem(REC_KEY); for (let i = 0; localStorage.getItem(REC_KEY + ":" + i) != null; i++) localStorage.removeItem(REC_KEY + ":" + i); } catch (e) {} pieces = 0; };
  const loadRec = () => { try {
    const r = JSON.parse(localStorage.getItem(REC_KEY)); if (!r || !Array.isArray(r.pts)) return null;
    const head = []; for (let i = 0; i < (r.pieces || 0); i++) head.push(...(JSON.parse(localStorage.getItem(REC_KEY + ":" + i)) || []));
    pieces = r.pieces || 0; r.pts = head.concat(r.pts); delete r.pieces; return r;
  } catch (e) { return null; } };
  const flush = () => { if (rec && on) store(); };
  // 💾 Last ride (Chu 12/19): a ride skipped in the end window stays on the phone 7 days; "💾 Last ride" on the map saves it later.
  const LAST_KEY = "cnx-rec-last";
  const getLast = () => { try { const l = JSON.parse(localStorage.getItem(LAST_KEY));
    if (l && Array.isArray(l.pts) && Date.now() - l.kept < 7 * 864e5) return l; localStorage.removeItem(LAST_KEY); } catch (e) {} return null; };
  let lastBtn = null;
  const lastShow = () => { if (lastBtn) lastBtn.parentElement.style.display = !on && !rec && getLast() ? "" : "none"; };
  const keepLast = r => { try { if (r && r.pts.length > 1) localStorage.setItem(LAST_KEY, JSON.stringify({ start: r.start, name: r.name, pts: r.pts, kept: Date.now() })); } catch (e) {} lastShow(); };
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") flush(); });
  addEventListener("pagehide", flush);
  const meters = pts => { let d = 0; for (let i = 1; i < pts.length; i++) d += L.latLng(pts[i - 1][0], pts[i - 1][1]).distanceTo([pts[i][0], pts[i][1]]); return d; };
  const climbOf = pts => {  // GPS height jumps a lot: count a climb only once it's 5 m above the last low point
    const e = pts.map(p => p[2]).filter(v => v != null);
    if (e.length < pts.length * 0.8 || e.length < 2) return null;
    let up = 0, ref = e[0];
    for (const v of e) { if (v > ref + 5) { up += v - ref; ref = v; } else if (v < ref) ref = v; }
    return Math.round(up);
  };
  const dur = ms => { const m = Math.max(0, Math.round(ms / 60000)); return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")}`; };
  const pad = n => String(n).padStart(2, "0");
  const defaultName = r => { const d = new Date(r.start); return `Ride ${d.getDate()} ${d.toLocaleString("en-GB", { month: "short" })} ${d.getFullYear()} ${pad(d.getHours())}-${pad(d.getMinutes())}`; };
  const draw = () => {
    const ll = rec.pts.map(p => [p[0], p[1]]);
    if (!line) {
      casing = L.polyline(ll, { color: "#000", weight: 8, opacity: 0.5, interactive: false }).addTo(map);
      line = L.polyline(ll, { color: "#e53935", weight: 5, opacity: 1, interactive: false }).addTo(map);
    } else { casing.setLatLngs(ll); line.setLatLngs(ll); }
    casing.bringToFront(); line.bringToFront();
  };
  const undraw = () => { if (line) { map.removeLayer(line); map.removeLayer(casing); line = casing = null; } };
  const show = () => {
    lastShow();
    if (!btn) return;
    btn.classList.toggle("on", on); sign.hidden = !on; btn.classList.toggle("auto", !!(on && rec && rec.auto));
    btn.parentElement.style.display = on ? "" : "none";
    btn.parentElement.classList.toggle("autorec", !!(on && rec && rec.auto));  // Navigate: only the time chip shows (Chu 11/27)  // Chu 11/27: no idle ⏺ — it shows only while recording (Navigate records by itself)
    const t = on ? "Recording. Tap to stop" : "Record your ride (GPX)";
    btn.title = t; btn.setAttribute("aria-label", t); btn.setAttribute("aria-pressed", String(on));
    clearInterval(tick);
    if (on) { const up = () => { sign.textContent = dur(Date.now() - rec.start); }; up(); tick = setInterval(up, 15000); }
  };
  map.on("whereupdate", e => {
    if (!on || !e.pos) return;
    const c = e.pos.coords;
    if (c.accuracy > 50) return;  // a wild fix (inside a valley, just woken up): skip it
    const p = [+c.latitude.toFixed(6), +c.longitude.toFixed(6), c.altitude != null ? Math.round(c.altitude * 10) / 10 : null, fixTime(e.pos)];
    const prev = rec.pts[rec.pts.length - 1];
    if (prev && L.latLng(prev[0], prev[1]).distanceTo([p[0], p[1]]) < 4 && p[3] - prev[3] < 15000) return;
    rec.pts.push(p); storeSoon(); draw();
  });
  const gpx = (r, name) => {
    const x = s => String(s).replace(/[<>&"]/g, c => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;" }[c]));
    return `<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="CNX Enduro Tracks" xmlns="http://www.topografix.com/GPX/1/1">\n<trk><name>${x(name)}</name><trkseg>\n` +
      r.pts.map(p => `<trkpt lat="${p[0]}" lon="${p[1]}">${p[2] != null ? `<ele>${p[2]}</ele>` : ""}<time>${new Date(p[3]).toISOString()}</time></trkpt>`).join("\n") +
      `\n</trkseg></trk>\n</gpx>\n`;
  };
  // Where to save: the phone's own screen. "cancel" = the rider closed it (keep the box open).
  const saveFile = async (text, filename, how) => {
    const blob = new Blob([text], { type: "application/gpx+xml" });
    const dl = () => { const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = filename;
      document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 10000); };
    // 📱 Android app (Chu 12/19 ride: "Save GPX did nothing"): straight into Downloads (the app shows "Saved in Downloads"),
    // or the share list, checked: no list within 4 s = it didn't open, say so instead of nothing.
    if (window.CNXApp) {
      if (how !== "share") { dl(); return "saved"; }
      return cnxShareOpened(navigator.share({ files: [new File([blob], filename, { type: "application/gpx+xml" })] }));
    }
    if (window.showSaveFilePicker) {
      try {
        const h = await window.showSaveFilePicker({ suggestedName: filename, types: [{ description: "GPX track", accept: { "application/gpx+xml": [".gpx"] } }] });
        const w = await h.createWritable(); await w.write(blob); await w.close(); return "saved";
      } catch (e) { if (e.name === "AbortError") return "cancel"; }
    }
    const file = new File([blob], filename, { type: "application/gpx+xml" });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file] }); return "saved"; } catch (e) { if (e.name === "AbortError") return "cancel"; }
    }
    dl(); return "saved";
  };
  const closeSheet = () => { if (sheet) { sheet.remove(); sheet = null; } };
  // ⏹ After a ride (Chu 11/28): ONE window, three steps, each with Skip, one at a time:
  //   1 Save your ride (GPX file) → 2 How was the track? (only after Navigate on a track) → 3 Tell home you're done.
  // Steps 2 and 3 come from the page (map.cnxEnd, set in app.js): track() → {id, name, km} or null,
  // post(trackId, report) → Promise, home(ride) → Promise<{ url }>, liveOn() → true when home already follows live.
  // A ride stopped earlier and not saved yet ("unfinished") shows only step 1, as before.
  const openSheet = unfinished => {
    closeSheet();
    const km = meters(rec.pts) / 1000, climb = climbOf(rec.pts), last = rec.pts[rec.pts.length - 1];
    const end = map.cnxEnd || {}, trk = !unfinished && end.track ? end.track() : null;
    const steps = unfinished ? ["save"] : ["save", ...(trk && end.post ? ["track"] : []), ...(end.home ? ["home"] : [])];
    // what steps 2-3 need, kept before the ride itself is let go
    const done = { start: rec.start, end: last ? last[3] : Date.now(), km, climb, line: rec.pts.map(p => [p[0], p[1]]), track: trk };
    sheet = document.createElement("div"); sheet.className = "recsheet";
    sheet.innerHTML = `<div class="recdim"></div><div class="recbox ef" role="dialog" aria-label="After your ride"></div>`;
    document.body.appendChild(sheet);
    const box = sheet.querySelector(".recbox");
    const LABEL = { save: "Save", track: "Track", home: "Home" };
    const bar = i => steps.length < 2 ? "" : `<div class="ef-steps">${steps.map((k, j) =>
      `<span class="${j < i ? "done" : j === i ? "now" : ""}"><b>${j < i ? "✓" : j + 1}</b>${LABEL[k]}</span>`).join("")}</div>`;
    let i = 0;
    const next = () => { i++; if (i >= steps.length) { closeSheet(); show(); return; } render(); };
    const letGo = keep => { const r = rec; rec = null; forget(); if (keep) keepLast(r); undraw(); show(); };  // saved or skipped: off the phone (skipped: kept 7 days as "Last ride")
    const nameRow = () => cnxName.get() ? "" : `<label>Your name on the map<span class="recname"><input class="ef-name" type="text" maxlength="16" autocomplete="given-name" placeholder="e.g. Ben"></span></label>`;
    const takeName = () => { const f = box.querySelector(".ef-name"); if (f && f.value.trim()) cnxName.set(f.value.trim().slice(0, 16)); return cnxName.get(); };
    const render = () => {
      const k = steps[i];
      if (k === "save") {
        box.innerHTML = `${bar(i)}${unfinished ? `<p class="recnote">Your ride wasn't saved yet</p>` : ""}
          <h3 class="ef-h">Save your ride</h3><p class="ef-sub">A GPX file of the way you rode, for your phone or another map app</p>
          <div class="recstats"><span><b>${km.toFixed(1)}</b> km</span><span><b>${dur(done.end - rec.start)}</b></span>${climb != null ? `<span><b>⛰ ${climb}</b> m</span>` : ""}</div>
          <label>File name<span class="recname"><input class="ef-file" type="text" maxlength="80" autocomplete="off" spellcheck="false"><i>.gpx</i></span></label>
          ${IOS ? `<button type="button" class="btn primary recsave ef-go"><b class="ic" data-ic="folder">📁</b> Save GPX to Files…</button>` :  /* the "Next: a list opens…" help line is gone (Chu 16 Dec) */
          window.CNXApp ? `<button type="button" class="btn primary recsave ef-go"><b class="ic" data-ic="save">💾</b> Save to Downloads</button><button type="button" class="btn recsave ef-share" data-how="share">📤 Share GPX…</button>` :
          `<button type="button" class="btn primary recsave ef-go"><b class="ic" data-ic="save">💾</b> Save GPX file…</button>`}
          ${steps.length > 1 ? `<button type="button" class="ef-skip">Skip</button>` : ""}
          <div class="ef-foot"><button type="button" class="reckeep">↩ Keep riding</button><button type="button" class="recdel">Delete ride</button></div>
          <p class="recmsg small" role="status"></p>`;
        const input = box.querySelector(".ef-file"), msg = box.querySelector(".recmsg");
        input.value = rec.name || defaultName(rec);
        input.addEventListener("input", () => { rec.name = input.value; store(); });
        box.querySelectorAll(".recsave").forEach(b => b.onclick = async () => {
          if (!rec.pts.length) { msg.textContent = "Nothing recorded yet: no GPS fix came in."; return; }
          msg.textContent = "";
          let res;
          try {
            const name = (input.value.trim() || defaultName(rec)).replace(/\.gpx$/i, "");
            res = await saveFile(gpx(rec, name), name.replace(/[\\/:*?"<>|]+/g, "-") + ".gpx", b.dataset.how);
          } catch (e) { res = "fail"; }
          if (res === "cancel") return;
          if (res !== "saved") { msg.textContent = res === "noshow" ? "The share list didn't open on this phone. Try 💾 Save to Downloads." : "Couldn't save the file. Your ride is still here: try again."; return; }
          letGo(); next();
        });
        const sk = box.querySelector(".ef-skip");
        if (sk) sk.onclick = () => { letGo(true); next(); };
        box.querySelector(".reckeep").onclick = () => { on = true; if (rec) rec.auto = false; store(); closeSheet(); map.cnxLocate && map.cnxLocate.on(); show(); };
        box.querySelector(".recdel").onclick = async () => {
          if (!await cnxAsk("Delete this ride?", "It can't be brought back.", "Delete ride")) return;
          letGo(); closeSheet();
        };
      } else if (k === "track") {
        let pick = null;
        box.innerHTML = `${bar(i)}<h3 class="ef-h">How was the track?</h3><p class="ef-sub">Track ${esc(trk.id)} · ${esc(trk.name)} · today</p>
          <div class="ef-opts"><button type="button" data-k="good"><i class="efi">👍</i> Good</button><button type="button" data-k="muddy"><i class="efi">🟤</i> Muddy</button>
          <button type="button" class="wide" data-k="closed"><i class="efi">🚧</i> Closed at km <input class="ef-km" inputmode="decimal" maxlength="5" value="${trk.km != null ? trk.km.toFixed(1) : ""}" aria-label="km"></button>
          <button type="button" class="wide" data-k="other"><i class="efi">✏️</i> Other… <small>type your own</small></button></div>
          <textarea class="ef-txt" maxlength="140" rows="2" placeholder="What was it like?" hidden></textarea>
          ${nameRow()}
          <button type="button" class="btn primary ef-go" disabled>Post for other riders</button><button type="button" class="ef-skip">Skip</button>
          <p class="ef-small">Shown on the track page for 14 days, with your first name</p><p class="recmsg small" role="status"></p>`;
        const go = box.querySelector(".ef-go"), txt = box.querySelector(".ef-txt"), msg = box.querySelector(".recmsg");
        box.querySelectorAll(".ef-opts [data-k]").forEach(b => b.onclick = () => {
          pick = b.dataset.k; box.querySelectorAll(".ef-opts [data-k]").forEach(x => x.classList.toggle("on", x === b));
          txt.hidden = pick !== "other"; if (pick === "other") txt.focus();
          go.disabled = false; msg.textContent = "";
        });
        box.querySelector(".ef-km").addEventListener("click", e => { e.stopPropagation(); box.querySelector("[data-k=closed]").click(); box.querySelector(".ef-km").focus(); });
        box.querySelector(".ef-skip").onclick = next;
        go.onclick = async () => {
          const n = takeName();
          if (!n) { msg.textContent = "Add your first name, so riders know who saw it."; return; }
          if (pick === "other" && !txt.value.trim()) { msg.textContent = "Write a few words first."; txt.focus(); return; }
          const kmv = parseFloat((box.querySelector(".ef-km").value || "").replace(",", "."));
          const report = { k: pick, n, ...(pick === "closed" && isFinite(kmv) ? { km: Math.round(kmv * 10) / 10 } : {}), ...(pick === "other" ? { txt: txt.value.trim().slice(0, 140) } : {}) };
          go.disabled = true; go.textContent = "Posting…";
          const r = await end.post(trk.id, report).catch(() => "later");
          cnxToast(r === "later" ? "📵 No signal: it posts by itself when you have signal" : "✓ Posted for other riders", 3500);
          next();
        };
      } else if (k === "home") {
        const live = end.liveOn ? end.liveOn() : false;  // true: home followed the ride · "going": still following, until "I'm home" (app)
        const mini = (() => {  // the ride as a small drawing for the card
          const L0 = done.line.filter((_, j) => j % Math.max(1, Math.floor(done.line.length / 80)) === 0);
          if (L0.length < 2) return "";
          const la = L0.map(p => p[0]), lo = L0.map(p => p[1]), y0 = Math.min(...la), x0 = Math.min(...lo);
          const sc = Math.max(Math.max(...lo) - x0, (Math.max(...la) - y0) * 1.3) || 1;
          const P = p => [(6 + (p[1] - x0) / sc * 80).toFixed(1), (64 - (p[0] - y0) * 1.3 / sc * 58).toFixed(1)];
          const d = L0.map((p, j) => (j ? "L" : "M") + P(p).join(" ")).join(""), a = P(L0[0]), z = P(L0[L0.length - 1]);
          return `<div class="ef-mini"><svg viewBox="0 0 92 70" aria-hidden="true"><path d="${d}" fill="none" stroke="#1f5fff" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/><circle cx="${a[0]}" cy="${a[1]}" r="4.5" fill="#16140f"/><circle cx="${z[0]}" cy="${z[1]}" r="4.5" fill="#1e9e4a"/></svg></div>`;
        })();
        const hm = new Date(done.end).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
        const who = cnxName.get() ? esc(cnxName.get()) + "'s" : "Your";
        // 🧭 Go home (Chu 12/19): Google Maps directions with start AND destination left empty: the start is then
        // "Your location" (so Google Maps offers live turn-by-turn Start; a fixed start point only gives a preview), and each
        // rider picks their own saved Home. Nothing is stored. Opens the Google Maps app on Android (also from the app).
        const goHome = `<a class="btn ef-gohome" href="https://www.google.com/maps/dir/?api=1&travelmode=driving" target="_blank" rel="noopener">🧭 Go home <small>Google Maps</small></a>`;
        box.innerHTML = `${bar(i)}<h3 class="ef-h">${live === "going" ? "Home is still following you" : "Tell home you're done"}</h3>
          <p class="ef-sub">${live === "going" ? "Their page says you're on the way home. Tap I'm home ✓ when you're there." : live ? "Home was following you: their page now says ride ended ✓" : "They get your ride on a map"}</p>
          <div class="ef-card">${mini}<div><b>${who} ride · finished ✓</b><small>${trk ? esc(trk.name) + " · " : ""}${km.toFixed(1)} km · ${hm}</small></div></div>
          ${live === "going" ? `${goHome}<button type="button" class="btn primary ef-go ef-home"><b class="ic" data-ic="home">🏠</b> I'm home ✓</button><button type="button" class="ef-skip">Close · keep sharing</button>` :
          live ? `${goHome}<button type="button" class="btn primary ef-go ef-done">Done</button>` :
          `${nameRow()}<button type="button" class="btn primary ef-go"><b class="ic" data-ic="home">🏠</b> Send to home…</button><div class="ef-linkrow" hidden><input class="ef-link" readonly><button type="button" class="ef-copy">Copy</button></div>
          <p class="ef-small">LINE, WhatsApp, Messages… your phone asks which</p>${goHome}<button type="button" class="ef-skip">Skip · Done</button>`}<p class="recmsg small" role="status"></p>`;
        const msg = box.querySelector(".recmsg");
        if (live === "going") {
          box.querySelector(".ef-home").onclick = () => { end.imHome && end.imHome(); next(); };
          box.querySelector(".ef-skip").onclick = next; return;
        }
        if (live) { box.querySelector(".ef-done").onclick = next; return; }
        box.querySelector(".ef-skip").onclick = next;
        const go = box.querySelector(".ef-go"), row = box.querySelector(".ef-linkrow"), link = box.querySelector(".ef-link");
        box.querySelector(".ef-copy").onclick = async () => {
          link.select(); try { await navigator.clipboard.writeText(link.value); } catch (e) { try { document.execCommand("copy"); } catch (e2) {} }
          cnxToast("✓ Link copied<small>Paste it in a chat</small>", 3000);
        };
        let made = null;
        go.onclick = async () => {
          if (!takeName()) { msg.textContent = "Add your first name, so home knows it's you."; return; }
          msg.textContent = "";
          if (!made) {
            go.disabled = true; go.textContent = "Making the link…";
            try { made = await end.home(done); } catch (e) { made = null; }
            go.disabled = false; go.innerHTML = `<b class="ic" data-ic="home">🏠</b> Send to home…`;
            if (!made || !made.url) { made = null; msg.textContent = "📵 No signal: try again when you have signal."; return; }
            link.value = made.url; row.hidden = false;  // the link stays on screen: copy it by hand if the share list won't open
          }
          const text = `🏠 ${cnxName.get()}: ride finished ✓ ${trk ? trk.name + ", " : ""}${km.toFixed(1)} km`;
          const r = await cnxShareLink(text, made.url);
          if (r === "shared") { go.textContent = "✓ Sent · send again"; box.querySelector(".ef-skip").textContent = "Done"; }
          else if (r === "copied") msg.textContent = "The share list didn't open: the link is copied. Paste it in a chat.";
        };
      }
    };
    render();
  };
  const ctl = L.control({ position: "bottomleft" });
  ctl.onAdd = () => {
    const box = L.DomUtil.create("div", "leaflet-bar recbtn");
    box.innerHTML = `<span class="recsign" hidden></span><a href="#" role="button" aria-pressed="false"><i></i></a>`;
    L.DomEvent.disableClickPropagation(box);
    btn = box.querySelector("a"); sign = box.querySelector(".recsign");
    btn.addEventListener("click", e => {
      e.preventDefault();
      // Navigate records by itself (Chu 11/27): there ⏺ is a status, a tap only says how it works
      if (on && rec && rec.auto && document.body.classList.contains("navmode")) { cnxToast("Recording with Navigate · stops when you stop NAV", 3500); return; }
      if (on) { on = false; store(); show(); openSheet(false); return; }
      if (rec && rec.pts.length) return openSheet(true);  // an unsaved ride is waiting
      forget(); on = true; rec = { start: Date.now(), pts: [] }; store();
      map.cnxLocate && map.cnxLocate.on();
      show();
    });
    show();
    return box;
  };
  ctl.addTo(map);
  const lastCtl = L.control({ position: "bottomleft" });
  lastCtl.onAdd = () => {
    const box = L.DomUtil.create("div", "leaflet-bar reclast");
    box.innerHTML = `<a href="#" role="button">💾 Last ride</a>`;
    L.DomEvent.disableClickPropagation(box);
    lastBtn = box.querySelector("a");
    lastBtn.addEventListener("click", e => {
      e.preventDefault();
      const l = getLast(); if (!l || on || rec) return lastShow();
      rec = { start: l.start, name: l.name, pts: l.pts }; localStorage.removeItem(LAST_KEY); store(); draw(); openSheet(true);
    });
    return box;
  };
  lastCtl.addTo(map); lastShow();
  // A reload / closed tab while recording: it just carries on (Chu 11/21: never ask; only ⏹ stops it).
  // A ride that was stopped but not saved yet: draw it and ask what to do with it.
  const left = loadRec();
  if (left && left.on && Date.now() - left.start < 24 * 3600e3) {
    rec = left; on = true; if (rec.pts.length) draw(); show();
    setTimeout(() => { map.cnxLocate && map.cnxLocate.on(); show(); }, 300);
  } else if (left && left.pts.length) { rec = left; draw(); setTimeout(() => openSheet(true), 600); }
  else if (left) forget();
  map.cnxRecord = {
    isOn: () => on,
    // ▶ Navigate starts the recording and ■ Stop Navigate ends it (Chu 11/27). Ride back / pause / resume keep the same ride.
    startAuto: () => {
      if (on) { if (rec) { rec.auto = true; store(); } show(); return "on"; }
      if (rec && rec.pts.length) return "waiting";  // an earlier ride isn't saved yet: never overwrite it
      forget(); on = true; rec = { start: Date.now(), pts: [], auto: true }; store();
      map.cnxLocate && map.cnxLocate.on(); show(); return "started";
    },
    endAuto: () => {
      if (!on || !rec || !rec.auto) return;
      on = false; store(); show();
      if (rec.pts.length > 1) openSheet(false); else { rec = null; forget(); undraw(); show(); }  // didn't move: nothing to save
    },
    line: () => rec ? rec.pts.map(q => [q[0], q[1]]) : [],
    gpx: () => rec && rec.pts.length ? { text: gpx(rec, rec.name || defaultName(rec)), file: (rec.name || defaultName(rec)).replace(/[\\/:*?"<>|]+/g, "-") + ".gpx" } : null,
  };
}

// No-ride zones, on every map: Doi Suthep-Pui National Park striped red under the tracks, and a "No-ride zone"
// label while the cursor is inside it (a tap on a phone). key: true adds the legend in the corner.
// F1 look: dark green instead of red, as in the ChatGPT picture (Chu 15 Dec, review #5)
const RESTRICTED = "#ff2a2a";  // red everywhere, F1 too (Chu 16 Dec: "it should be red, not green")
let zoneData = null;
function addNoRideZones(map, opts = {}) {
  zoneData = zoneData || fetch("areas/doi-suthep-pui.geojson").then(r => r.json());
  zoneData.then(area => {
    // under the tracks, so a track over the zone stays clickable; inside the rotating layer when the map can turn
    // (leaflet-rotate), or the zone drifts off its real place
    map.createPane("areas", map.getPane("rotatePane") || undefined).style.zIndex = 350;
    // Filled with thin red stripes (an SVG pattern in the zone's own renderer) so it reads as "no riding", not just a border.
    const renderer = L.svg({ pane: "areas" }), patId = "noride" + L.stamp(map);
    L.geoJSON(area, { pane: "areas", renderer, interactive: false,
      style: { color: RESTRICTED, weight: 3, opacity: 1, fillColor: `url(#${patId})`, fillOpacity: 1 } }).addTo(map);
    {  // town names on the paper map stay off the no-ride zone (f1map.js reads cnxAvoid when it loads)
      const rings = []; (area.features || [area]).forEach(f => { const g = f.geometry || f;
        (g.type === "Polygon" ? [g.coordinates] : g.type === "MultiPolygon" ? g.coordinates : []).forEach(poly => rings.push(poly[0].map(([x, y]) => [y, x]))); });
      window.cnxAvoid = Object.assign(window.cnxAvoid || {}, { zones: rings });
      if (window.F1Map && F1Map.avoid) F1Map.avoid(window.cnxAvoid);
    }
    const svg = renderer._container, ns = "http://www.w3.org/2000/svg";
    const pat = document.createElementNS(ns, "pattern");
    Object.entries({ id: patId, width: 8, height: 8, patternUnits: "userSpaceOnUse" }).forEach(([k, v]) => pat.setAttribute(k, v));
    pat.innerHTML = `<rect width="8" height="8" fill="${RESTRICTED}" fill-opacity="0.08"/><path d="M0 4H8" stroke="${RESTRICTED}" stroke-width="1.2" stroke-opacity="0.7"/>`;
    const defs = document.createElementNS(ns, "defs");
    defs.appendChild(pat);
    svg.insertBefore(defs, svg.firstChild);
    if (opts.key) {
      // In the map's bottom row, just before the map credits (Chu 11/19), same small size.
      if (map.attributionControl) map.attributionControl.setPrefix(`<span class="areakey"><i></i>Doi Suthep-Pui National Park: no off-road riding</span>`);
    }

    // The tracks' canvas sits on top and takes every mouse event, so the zone can't have its own hover.
    // Instead test the cursor against the zone's shape, and stay quiet while a track's own label is showing.
    const polys = area.geometry.type === "Polygon" ? [area.geometry.coordinates] : area.geometry.coordinates;
    const inRing = (x, y, ring) => {
      let c = false;
      for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const [x1, y1] = ring[i], [x2, y2] = ring[j];
        if ((y1 > y) !== (y2 > y) && x < (x2 - x1) * (y - y1) / (y2 - y1) + x1) c = !c;
      }
      return c;
    };
    const inZone = ll => polys.some(rings => rings.reduce((c, ring) => c !== inRing(ll.lng, ll.lat, ring), false));
    const zoneTip = L.tooltip({ direction: "top", offset: [0, -10], className: "zonetip" })
      .setContent("No-ride zone<br><span>Doi Suthep-Pui National Park</span>");
    let trackTip = false;
    map.on("tooltipopen", e => { if (e.tooltip !== zoneTip) { trackTip = true; map.closeTooltip(zoneTip); } });
    map.on("tooltipclose", e => { if (e.tooltip !== zoneTip) trackTip = false; });
    const showZone = e => {
      if (!trackTip && inZone(e.latlng)) zoneTip.setLatLng(e.latlng).addTo(map);
      else map.closeTooltip(zoneTip);
    };
    map.on("mousemove", showZone);
    map.on("click", showZone);  // phones have no hover: a tap inside the zone shows it
    map.on("mouseout", () => map.closeTooltip(zoneTip));
  }).catch(() => {});
}

async function loadData() {
  const r = await fetch("data/tracks.json", { cache: "no-cache" });
  if (!r.ok) throw new Error("Could not load track data");
  const data = await r.json();
  // 🧪 Test tracks (site.json testTracks, e.g. Pavel's Red Sands v2 for Chu to try 12/2): only on a phone that opened
  // the site once with ?test (remembered on that phone; ?test=0 turns it off). Everyone else never sees them.
  let test = false;
  try {
    if (/[?&]test=0\b/.test(location.search)) localStorage.removeItem("cnx-test");
    else if (/[?&]test\b/.test(location.search)) localStorage.setItem("cnx-test", "1");
    test = localStorage.getItem("cnx-test") === "1";
  } catch (e) { test = /[?&]test\b(?!=0)/.test(location.search); }
  if (!test) data.tracks = data.tracks.filter(t => !t.test);
  return data;
}

// Parse a GPX file in the browser into [[lat, lon], ...].
function parseGpxText(text) {
  const doc = new DOMParser().parseFromString(text, "application/xml");
  const pts = [];
  for (const el of doc.querySelectorAll("trkpt, rtept")) {
    pts.push([parseFloat(el.getAttribute("lat")), parseFloat(el.getAttribute("lon"))]);
  }
  return pts;
}

// Nearest point on a [[lat, lon], ...] line to `pt`: {lat, lon, dist (m), i (segment start), f (0-1 along it)}.
// 〰 Rounded bends for drawing a track (Chu 11/28: straight pieces with sharp corners read as 90° turns). Each corner is
// cut into a soft curve, at most `r` metres from the corner, so the drawn line stays on the track. Drawing only: km,
// turns, off-track and the GPX files all use the exact line. Returns { pts, at } (at[k] = where point k starts in pts).
function roundLine(line, r = 15) {
  const R = Math.PI / 180, pts = [], at = [];
  const len = (a, b) => Math.hypot((b[0] - a[0]) * 111320, (b[1] - a[1]) * 111320 * Math.cos(a[0] * R));
  for (let k = 0; k < line.length; k++) {
    at[k] = pts.length;
    const B = line[k], A = line[k - 1], C = line[k + 1];
    if (!A || !C) { pts.push(B); continue; }
    const ab = len(A, B), bc = len(B, C), rr = Math.min(r, ab * 0.4, bc * 0.4);
    if (rr < 1) { pts.push(B); continue; }
    const P = [B[0] + (A[0] - B[0]) * rr / ab, B[1] + (A[1] - B[1]) * rr / ab], Q = [B[0] + (C[0] - B[0]) * rr / bc, B[1] + (C[1] - B[1]) * rr / bc];
    for (let s = 0; s <= 4; s++) { const u = s / 4, a = (1 - u) * (1 - u), b = 2 * u * (1 - u), c = u * u;
      pts.push([a * P[0] + b * B[0] + c * Q[0], a * P[1] + b * B[1] + c * Q[1]]); }
  }
  return { pts, at };
}
const roundPts = line => roundLine(line).pts;

function nearestOnLine(line, pt) {
  const kx = 111320 * Math.cos(pt[0] * Math.PI / 180), ky = 110540;
  const px = pt[1] * kx, py = pt[0] * ky;
  let best = { dist: Infinity, i: 0, f: 0, lat: line[0][0], lon: line[0][1] };
  for (let i = 0; i < line.length - 1; i++) {
    const x1 = line[i][1] * kx, y1 = line[i][0] * ky, x2 = line[i + 1][1] * kx, y2 = line[i + 1][0] * ky;
    const dx = x2 - x1, dy = y2 - y1, seg = dx * dx + dy * dy;
    const f = seg ? Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / seg)) : 0;
    const d = Math.hypot(px - (x1 + f * dx), py - (y1 + f * dy));
    if (d < best.dist) best = { dist: d, i, f, lat: (y1 + f * dy) / ky, lon: (x1 + f * dx) / kx };
  }
  return best;
}

// 🚶 Walk (Chu 11/21): exploring the trail on foot. Tap 🚶 when the phone comes off the bike: the bike is pinned
// where you stand, your steps are drawn as orange footprints, the top-left box says how far the bike is, and
// "Find my bike" (bottom row) leads you back along your own steps, with a buzz + beep that gets faster from 100 m
// (iPhone: beeps only, websites can't vibrate it). Works with no signal (GPS + the saved map). Kept in the phone
// ("cnx-walk-v1"), so a refresh or leaving the site loses nothing. The phone's power button pauses the site: when
// the screen is back on, the missing part is joined with a straight dashed line, so Find my bike still works.
// Tap the orange 🚶 twice to end Walk; reaching the bike ends it by itself.
const WALK_KEY = "cnx-walk-v1";
const BIKE_SVG = `<svg class="bikeic" viewBox="0 0 48 30" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="21" r="6.5"/><circle cx="39" cy="21" r="6.5"/><path d="M9 21 18 12h11l10 9M18 12l4 9h7l-6-9M27 7h5l3 6M14 12h7"/></svg>`;
function addWalk(map) {
  if (!("geolocation" in navigator)) return;
  let W = null, btn = null, guiding = false, endAsk = 0, buzzT = null, lastM = null, battery = null, layers = null;
  const load = () => { try { const v = JSON.parse(localStorage.getItem(WALK_KEY)); return v && Date.now() - v.start < 24 * 3600e3 ? v : null; } catch (e) { return null; } };
  const store = () => { try { W ? localStorage.setItem(WALK_KEY, JSON.stringify(W)) : localStorage.removeItem(WALK_KEY); } catch (e) {} };
  const fmt = m => m >= 1000 ? (m / 1000).toFixed(1) + " km" : Math.max(5, Math.round(m / 5) * 5) + " m";
  const status = document.createElement("div"); status.className = "walkst"; status.hidden = true;
  const find = document.createElement("button"); find.type = "button"; find.className = "findbike"; find.hidden = true;
  const warn = document.createElement("div"); warn.className = "walkwarn"; warn.hidden = true;
  warn.innerHTML = `⚠ Don't turn the screen off<small>use 🔒 instead, so your steps keep recording</small>`;
  // While Find my bike guides you, iPhone plays the beeps even with the silent switch on (iOS 17+ "playback");
  // back to normal after, so it doesn't stop the rider's music the rest of the time.
  // After it, back to the sound type Navigate uses when it's running (music + voice sharing), else the phone's normal one.
  const loud = on => { map.cnxLoud = on; try { if (!on && map.cnxSoundBack) map.cnxSoundBack(); else if (navigator.audioSession) navigator.audioSession.type = on ? "playback" : "auto"; } catch (e) {} };
  // F2 (Chu 16 Dec): SOS one tap away while walking or finding the bike too (only Navigate had it); not in the menu
  const sos = document.createElement("button"); sos.type = "button"; sos.className = "walksos"; sos.textContent = "SOS"; sos.setAttribute("aria-label", "SOS: get help");
  sos.onclick = () => window.cnxSOS && window.cnxSOS.open(() => map.cnxLocate && map.cnxLocate.where && map.cnxLocate.where());
  [status, find, warn, sos].forEach(el => { map.getContainer().appendChild(el); L.DomEvent.disableClickPropagation(el); L.DomEvent.disableScrollPropagation(el); });
  if (navigator.getBattery) navigator.getBattery().then(b => { battery = b; }).catch(() => {});
  const bikeIcon = () => L.divIcon({ className: "", iconSize: [44, 44], iconAnchor: [22, 22], html: `<div class="bikepin">${BIKE_SVG}</div>` });
  const ll = p => L.latLng(p[0], p[1]);

  // the way back: from where you are, back along your steps to the bike
  const pathBack = here => {
    const pts = W.pts;
    if (!pts.length) return { path: [here, W.bike], m: here.distanceTo(W.bike) };
    let bi = 0, bd = Infinity;
    pts.forEach((p, i) => { const d = here.distanceTo(ll(p)); if (d < bd) { bd = d; bi = i; } });
    const path = [here], back = [];
    let m = bd;
    for (let i = bi; i >= 0; i--) { back.push(ll(pts[i])); if (i > 0) m += ll(pts[i]).distanceTo(ll(pts[i - 1])); }
    m += ll(pts[0]).distanceTo(W.bike);
    return { path: [...path, ...back, ll(W.bike)], m };
  };
  const draw = () => {
    if (!layers) return;
    const solid = [W.bike ? [ll(W.bike)] : []], dashed = [];
    W.pts.forEach(p => {
      const cur = solid[solid.length - 1];
      if (p[3] && cur.length) { dashed.push([cur[cur.length - 1], ll(p)]); solid.push([ll(p)]); } else cur.push(ll(p));
    });
    layers.steps.setLatLngs(solid); layers.gaps.setLatLngs(dashed);
    layers.feet.clearLayers();
    let acc = 0;
    const from = Math.max(1, W.pts.length - 400);
    for (let i = from; i < W.pts.length; i++) {
      acc += ll(W.pts[i - 1]).distanceTo(ll(W.pts[i]));
      if (acc >= 22 && !W.pts[i][3]) { acc = 0; L.marker(ll(W.pts[i]), { interactive: false, keyboard: false, icon: L.divIcon({ className: "", iconSize: [18, 18], iconAnchor: [9, 9], html: '<span class="foot">👣</span>' }) }).addTo(layers.feet); }
    }
    if (W.bike) { if (!layers.bike) layers.bike = L.marker(W.bike, { icon: bikeIcon(), zIndexOffset: 950, interactive: false }).addTo(layers.g); else layers.bike.setLatLng(W.bike); }
  };
  const paintStatus = () => {
    if (!W) return;
    const bat = battery && battery.level != null && !battery.charging && battery.level < 0.3 ? Math.round(battery.level * 100) : null;
    status.classList.toggle("batlow", bat != null && bat < 15);
    status.innerHTML = `${BIKE_SVG}<span><b>${lastM == null ? "…" : fmt(lastM)}</b><small>${bat != null ? "🔋 " + bat + "% · " : ""}to your bike</small></span>` +
      (guiding && document.body.classList.contains("navmode") ? `<button type="button" class="wnav">▶ Navigate</button>` : "");
    const nb = status.querySelector(".wnav"); if (nb) nb.onclick = () => end(true);
    find.innerHTML = `${BIKE_SVG}<span>${guiding ? "Finding your bike…" : bat != null && bat < 15 ? "🔋 " + bat + "% · Find my bike" : "Find my bike"}</span>`;
    find.classList.toggle("on", guiding); find.classList.toggle("batlow", bat != null && bat < 15);
    status.classList.toggle("wide", guiding);
    const was = document.body.classList.contains("walkguide"); document.body.classList.toggle("walkguide", guiding);
    // F1 (Chu 16 Dec, gpt_F1_findbike): the map fills the screen; top card "Finding your bike…"; you are a walker in a
    // glowing circle; the big bottom card points the way: arrow, metres, "Walk this way", Done (a tap ends, as before)
    if (document.documentElement.classList.contains("f1lay")) {
      const here = map.cnxLocate && map.cnxLocate.where && map.cnxLocate.where();
      if (guiding) {
        let deg = 0;
        if (here && W.bike) {
          const r = Math.PI / 180, p1 = here.lat * r, p2 = W.bike[0] * r, dl = (W.bike[1] - here.lng) * r;
          deg = Math.atan2(Math.sin(dl) * Math.cos(p2), Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dl)) / r;
          if (map.getBearing) deg -= map.getBearing();
        }
        status.innerHTML = `<i class="fbc" aria-hidden="true"></i><b>Finding your bike…</b>`;
        find.innerHTML = `<span class="fb-row"><i class="fb-arrow" style="transform:rotate(${deg.toFixed(0)}deg)" aria-hidden="true"></i><b>${lastM == null ? "…" : fmt(lastM)}</b></span>` +
          `<small>Walk this way</small><span class="fb-done">Done</span>`;
      }
      // you on the map: the glowing walker while finding the bike, GPT's cream walker disc while walking (F2 #17, gpt_F1_walk)
      if (here && layers && W) {
        const kind = guiding ? "fbme" : "wkme", sz = guiding ? 58 : 50;
        const icon = L.divIcon({ className: "", iconSize: [sz, sz], iconAnchor: [sz / 2, sz / 2], html: `<div class="${kind}" aria-hidden="true"></div>` });
        if (!layers.me) { layers.me = L.marker(here, { interactive: false, keyboard: false, zIndexOffset: 1200, icon }).addTo(layers.g); layers.me._k = kind; }
        else { layers.me.setLatLng(here); if (layers.me._k !== kind) { layers.me.setIcon(icon); layers.me._k = kind; } }
      } else if (layers && layers.me) { layers.me.remove(); layers.me = null; }
      if (was !== guiding) setTimeout(() => map.invalidateSize(), 60);
    }
  };
  const tick = () => {  // parking-sensor buzz: from 100 m, faster as you get closer
    clearTimeout(buzzT); buzzT = null;
    if (!W || !guiding || lastM == null || lastM > 100) return;
    try { navigator.vibrate && navigator.vibrate(lastM < 30 ? 60 : 90); } catch (e) {}
    if (map.cnxBeep) map.cnxBeep(1, 2600, 0.09, "square", 1);  // loudest, sharpest: the engine is off, this is how iPhones find the bike
    buzzT = setTimeout(tick, Math.max(250, Math.min(2000, lastM * 18)));
  };
  const update = here => {
    if (!W || !W.bike) return;
    const pb = pathBack(here);
    lastM = pb.m;
    const straight = here.distanceTo(W.bike);
    if (straight > (W.maxAway || 0)) { W.maxAway = Math.round(straight); }
    if (guiding) { layers.guideEdge.setLatLngs(pb.path); layers.guide.setLatLngs(pb.path); if (!buzzT && lastM <= 100) tick(); }
    paintStatus();
    if (straight <= 15 && (guiding || (W.maxAway || 0) > 40)) arrive();
  };
  const arrive = () => {
    try { navigator.vibrate && navigator.vibrate(700); } catch (e) {}
    if (map.cnxBeep) map.cnxBeep(1, 1800, 0.7, "square", 1);
    if (typeof cnxToast === "function") cnxToast(`<span class="tbike">${BIKE_SVG}</span>✓ You're at your bike<small>Walk off${document.body.classList.contains("navmode") ? ". Navigate carries on." : "."}</small>`, 4000);
    end(false);
  };
  map.on("whereupdate", e => {
    if (!W || !e.latlng) return;
    const c = e.pos && e.pos.coords;
    if (c && c.accuracy > 40) return;  // a wild fix under trees: skip
    const here = e.latlng, now = fixTime(e.pos);
    if (!W.bike) { W.bike = [+here.lat.toFixed(6), +here.lng.toFixed(6)]; store(); draw(); paintStatus(); return; }
    const prev = W.pts[W.pts.length - 1], ref = prev ? ll(prev) : ll(W.bike), d = here.distanceTo(ref);
    if (d >= 5) {
      const gap = prev && now - prev[2] > 20000 && d > 25 ? 1 : 0;  // the screen was off: join with a dashed line
      W.pts.push([+here.lat.toFixed(6), +here.lng.toFixed(6), now, gap]);
      if (W.pts.length > 5000) W.pts.splice(0, W.pts.length - 5000);
      store(); draw();
    }
    update(here);
  });
  let walkZoom0 = null;
  const show = () => {
    map.cnxWalking = true; document.body.classList.add("walking");
    if (!layers) {
      const g = L.featureGroup().addTo(map);
      layers = { g,
        guideEdge: L.polyline([], { color: "#fff", weight: 11, opacity: 0.9, interactive: false }).addTo(g),
        guide: L.polyline([], { color: "#1a73ff", weight: 7, interactive: false }).addTo(g),
        steps: L.polyline([], { color: "#ff8a1f", weight: 4, dashArray: "2 8", lineCap: "round", interactive: false }).addTo(g),
        gaps: L.polyline([], { color: "#ff8a1f", weight: 3, dashArray: "10 8", opacity: 0.9, interactive: false }).addTo(g),
        feet: L.layerGroup().addTo(g), bike: null };
      if (document.documentElement.classList.contains("f1lay")) {  // F1 (gpt_F1_findbike): the way to the bike cream, a soft dark edge
        layers.guideEdge.setStyle({ color: "#133d24", weight: 12, opacity: 0.35 }); layers.guide.setStyle({ color: "#fbf3d6", weight: 7 });
      }
    }
    status.hidden = false; find.hidden = false; if (btn) { btn.classList.add("on"); btn.title = "Walk on. Tap twice to end"; }
    draw(); paintStatus(); map.fire("walkchange", { on: true });
    if (document.documentElement.classList.contains("f1lay")) setTimeout(() => map.invalidateSize(), 60);  // F2 #17: Walk fills the screen
  };
  const start = () => {
    if (map.cnxUnlockSound) map.cnxUnlockSound();
    if (map.cnxLocate) map.cnxLocate.on();
    const here = map.cnxLocate && map.cnxLocate.where && map.cnxLocate.where();
    W = { start: Date.now(), bike: here ? [+here.lat.toFixed(6), +here.lng.toFixed(6)] : null, pts: [], maxAway: 0 };
    guiding = false; lastM = W.bike ? 0 : null; store(); show();
    // zoom in close on foot (Chu 11/26): the footprints and the bike read clearly; back to the old zoom when Walk ends
    walkZoom0 = map.getZoom(); if (walkZoom0 < 18) map.setZoom(18);
    warn.hidden = false; clearTimeout(warn._t); warn._t = setTimeout(() => { warn.hidden = true; }, 5000);
  };
  function end() {
    if (guiding) setTimeout(() => loud(false), 1500);  // let the arrival beep finish first
    W = null; guiding = false; lastM = null; store(); clearTimeout(buzzT); buzzT = null;
    if (layers) { layers.g.remove(); layers = null; }
    map.cnxWalking = false; document.body.classList.remove("walking", "walkguide");
    status.hidden = true; find.hidden = true; warn.hidden = true;
    if (btn) { btn.classList.remove("on"); btn.title = "Walk: exploring on foot. Pins your bike"; }
    map.fire("walkchange", { on: false });
    if (document.documentElement.classList.contains("f1lay")) setTimeout(() => map.invalidateSize(), 60);
    if (walkZoom0 != null && map.getZoom() === 18) map.setZoom(walkZoom0);
    walkZoom0 = null;
  }
  find.onclick = () => {
    if (!W) return;
    if (map.cnxUnlockSound) map.cnxUnlockSound();
    guiding = !guiding; loud(guiding);
    if (!guiding) { clearTimeout(buzzT); buzzT = null; layers.guide.setLatLngs([]); layers.guideEdge.setLatLngs([]); }
    const here = map.cnxLocate && map.cnxLocate.where && map.cnxLocate.where();
    if (here && W.bike) { update(here); if (guiding) map.fitBounds(L.latLngBounds([here, ll(W.bike)]).pad(0.3), { animate: true }); }
    paintStatus();
  };
  const ctl = L.control({ position: "bottomleft" });
  ctl.onAdd = () => {
    const box = L.DomUtil.create("div", "leaflet-bar walkbtn");
    box.innerHTML = `<a href="#" role="button" title="Walk: exploring on foot. Pins your bike" aria-label="Walk: exploring on foot. Pins your bike"><span class="wemoji">🚶</span>` +
      // Paper: an ink walker drawing instead of the colour emoji (Chu 11/26)
      `<svg class="wink" viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><circle cx="13.6" cy="3.9" r="2.3" fill="currentColor"/>` +
      `<path d="M12.6 7.6 10.2 13.2l3 3.1V21.5M10.2 13.2 7.8 20.6M12.6 7.6l3.3 3.1 3 .9M12.2 8.4 8.6 10.4 7.2 13.4" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/></svg></a>`;
    L.DomEvent.disableClickPropagation(box);
    btn = box.querySelector("a");
    btn.addEventListener("click", e => {
      e.preventDefault();
      if (!W) return start();
      const walker = `<span class="twalk">${btn.querySelector(".wink").outerHTML}</span>`;
      if (Date.now() - endAsk < 6000) { endAsk = 0; end(); if (typeof cnxToast === "function") cnxToast(`${walker} Walk ended`, 2500); return; }
      endAsk = Date.now(); if (typeof cnxToast === "function") cnxToast(`Tap ${walker} again to end Walk`, 6000);
    });
    return box;
  };
  ctl.addTo(map);
  const left = load();  // a refresh or coming back to the site: still walking, steps and bike kept
  if (left) { W = left; show(); setTimeout(() => { if (map.cnxLocate) map.cnxLocate.on(); }, 350); }
  map.cnxWalk = { isOn: () => !!W, end, _state: () => W, _guide: () => guiding };
}
