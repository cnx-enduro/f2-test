(async function () {
  const $ = id => document.getElementById(id);
  let data;
  try {
    data = await loadData();
  } catch (e) {
    $("list").innerHTML = `<li class="muted">Couldn't load the tracks. Please reload the page.</li>`;
    return;
  }
  const { site, tracks } = data;
  // 🔒 My tracks (mytracks.js): the rider's own GPX files, kept only on this phone. They join the track list as
  // t.mine tracks (id "my-…"), so the track page, Navigate, Ride together and the saved map work the same way.
  const isMine = id => /^my-/.test(id || "");
  try { for (const t of await CNXMy.all()) { t.category = site.sections[0].id; tracks.push(t); } } catch (e) {}

  $("title").textContent = site.title;
  $("restricted").textContent = site.restricted;
  if (site.noRide) $("noRide").querySelector("span").textContent = site.noRide; else $("noRide").hidden = true;
  // Main notice as a headline plus one row per point (icon, bold first line, small grey rest), so it can be
  // scanned at a glance (site.json "notice"). Without it the older plain paragraphs show.
  if (site.notice) {
    const n = site.notice, icon = r => r.icon === "park" ? `<i class="sw"></i>` : esc(r.icon || "");
    $("noticeRows").innerHTML = `<p class="nhead">${esc(n.title)}</p>` + (n.sub ? `<p class="nsub">${esc(n.sub)}</p>` : "") +
      n.rows.map(r => `<div class="nrow${r.red ? " red" : ""}" data-art="${{ park: "park", "🔒": "gpx", "⚠️": "risk" }[r.icon] || ""}"><span class="nic" aria-hidden="true">${icon(r)}</span><span><b>${esc(r.bold)}</b>${r.text ? `<span>${esc(r.text)}</span>` : ""}</span></div>`).join("");
    $("noticeRows").hidden = false;
    document.querySelector(".notice").classList.add("rowsmode");
    firstRun(n, icon);
  }
  // ✋ First open (Chu 12/8, for the Play app and the site alike): the "Read before you ride" points pop up one at a
  // time, the last one has "I agree", and only then the tracks page can be used. Once per phone. The saved key is
  // made from the rules' words, so changing a rule in site.json shows it to everyone again once.
  // ?firstrun = show it again. Test browsers (navigator.webdriver) skip it, so the device tests aren't blocked.
  function firstRun(n, icon) {
    const words = n.rows.map(r => r.bold + "|" + (r.text || "")).join("||");
    let h = 0; for (let i = 0; i < words.length; i++) h = (h * 31 + words.charCodeAt(i)) | 0;
    const KEY = "cnx-agreed", val = String(h >>> 0), force = /[?&]firstrun\b/.test(location.search);
    let seen = ""; try { seen = localStorage.getItem(KEY) || ""; } catch (e) {}
    if (!force && (seen === val || navigator.webdriver)) return;
    const box = document.createElement("div");
    box.className = "agree"; box.setAttribute("role", "dialog"); box.setAttribute("aria-modal", "true"); box.setAttribute("aria-labelledby", "agHead");
    box.innerHTML = `<div class="ag-box"><p class="ag-head" id="agHead">${esc(n.title)}</p>${n.sub ? `<p class="ag-sub">${esc(n.sub)}</p>` : ""}` +
      `<div class="ag-dots" aria-hidden="true">${n.rows.map(() => "<i></i>").join("")}</div><div class="ag-card"></div>` +
      `<div class="ag-btns"><button type="button" class="ag-back">← Back</button><button type="button" class="ag-next"></button></div></div>`;
    document.body.appendChild(box); document.documentElement.classList.add("agreeing");
    const card = box.querySelector(".ag-card"), next = box.querySelector(".ag-next"), back = box.querySelector(".ag-back");
    let step = 0;
    const show = () => {
      const r = n.rows[step], last = step === n.rows.length - 1;
      card.className = "ag-card" + (r.red ? " red" : "");
      // F1: a picture per point (no words in it), cut from the mockups; the old icon stays for the other looks
      const art = { park: "park", "🔒": "gpx", "⚠️": "risk" }[r.icon] || "";
      card.innerHTML = `${art ? `<div class="ag-art ${art}" aria-hidden="true"></div>` : ""}<div class="ag-ic" aria-hidden="true">${icon(r)}</div><b>${esc(r.bold)}</b>${r.text ? `<span>${esc(r.text)}</span>` : ""}`;
      void card.offsetWidth; card.classList.add("pop");  // the card pops in each step
      box.querySelectorAll(".ag-dots i").forEach((d, i) => d.classList.toggle("on", i <= step));
      next.textContent = last ? "I agree" : "Next →"; next.classList.toggle("ok", last);
      back.style.visibility = step ? "visible" : "hidden";
      next.focus({ preventScroll: true });
    };
    next.onclick = () => {
      if (step < n.rows.length - 1) { step++; show(); return; }
      try { localStorage.setItem(KEY, val); } catch (e) {}
      box.classList.add("bye"); document.documentElement.classList.remove("agreeing");
      setTimeout(() => box.remove(), 250);
    };
    back.onclick = () => { if (step) { step--; show(); } };
    show();
  }
  for (const k of ["shareNotice", "riskNotice"]) if (site[k]) { $(k).textContent = site[k]; $(k).hidden = false; }
  $("contribute").textContent = site.contribute;
  // One scannable row: icon, bold short line, small grey rest (same look as the notice box).
  // r.app + r.c: the app's name in its own colour (WhatsApp green, Google Maps blue, Messenger purple) with a matching dot.
  const iconRow = r => r.head ? `<div class="nhead">${esc(r.head)}</div>` : `<div class="nrow"><span class="nic" aria-hidden="true"${f1Key(r.icon) ? ` data-ic="${f1Key(r.icon)}"` : ""}>${r.c ? `<i class="adot" style="background:${esc(r.c)}"></i>` : esc(r.icon)}</span>` +
    `<span><b>${r.app ? `<span class="app" style="color:${esc(r.c)}">${esc(r.app)}</span> · ` : ""}${esc(r.bold)}</b>${r.text ? `<span>${esc(r.text)}</span>` : ""}</span></div>`;
  // Guide tiles: a tile opens its text under the tiles and closes the others; tap again to close.
  document.querySelectorAll("#guides button").forEach(b => b.addEventListener("click", () => {
    const d = $(b.dataset.open), open = !d.open;
    document.querySelectorAll("#guides button").forEach(x => { x.classList.remove("on"); x.setAttribute("aria-expanded", "false"); $(x.dataset.open).open = false; });
    d.open = open; b.classList.toggle("on", open); b.setAttribute("aria-expanded", String(open));
  }));
  // Navigate tip (site.json navTip): how the site's own ▶ Navigate works.
  if (site.navTip && $("navTip")) {
    const g = $("navTip");
    g.querySelector("summary").textContent = site.navTip.title;
    g.querySelector("div").innerHTML = `<div class="brows">${site.navTip.rows.map(iconRow).join("")}</div>`;
    g.hidden = false;
  }
  // Tip for groups: share live location in an app the riders already have (site.json groupTip).
  if (site.groupTip && $("groupTip")) {
    const g = $("groupTip");
    g.querySelector("summary").textContent = site.groupTip.title;
    const more = site.groupTip.more;  // other apps tucked behind a small "Other apps" button (Chu 11/25: Ride together is the one option shown)
    g.querySelector("div").innerHTML = site.groupTip.rows ? `<div class="brows">${site.groupTip.rows.map(iconRow).join("")}</div>` +
      (more ? `<button type="button" class="morebtn" aria-expanded="false">${esc(more.label)} ›</button><div class="brows moreapps" hidden>${more.rows.map(iconRow).join("")}</div>` : "") :
      `<ul>${site.groupTip.items.map(i => `<li>${esc(i)}</li>`).join("")}</ul>` + (site.groupTip.note ? `<p class="muted">${esc(site.groupTip.note)}</p>` : "");
    const mb = g.querySelector(".morebtn");
    if (mb) mb.onclick = () => { const box = g.querySelector(".moreapps"), show = box.hidden; box.hidden = !show; mb.setAttribute("aria-expanded", String(show)); mb.textContent = `${more.label} ${show ? "⌄" : "›"}`; };
    g.hidden = false;
  }
  // "How to share GPX responsibly": a rider's own post, word for word, with its photo (site.json shareGuide).
  if (site.shareGuide && $("shareGuide")) {
    const sg = site.shareGuide, g = $("shareGuide"), ps = a => (a || []).map(x => `<p>${esc(x)}</p>`).join("");
    g.querySelector("summary").textContent = sg.title;
    const full = (sg.byline ? `<p class="muted small">${esc(sg.byline)}</p>` : "") + ps(sg.intro) +
      (sg.rules ? `<ol>${sg.rules.map(r => `<li>${esc(r)}</li>`).join("")}</ol>` : "") + ps(sg.outro) +
      (sg.photo ? `<img src="${esc(sg.photo)}" alt="${esc(sg.photoAlt || "")}" loading="lazy">` : "");
    // Short version first (icon rows); the rider's own post, word for word, folds out under it.
    g.querySelector("div").innerHTML = sg.summary ? `<p class="bhead">${esc(sg.summary.head)}</p><div class="brows">${sg.summary.rows.map(iconRow).join("")}</div>` +
      `<details class="fullpost"><summary>${esc(sg.summary.more)}</summary>${full}</details>` : full;
    g.hidden = false;
  }
  // Footer on every page: who looks after the site and where comments go. The address is put together here,
  // not written in the page, so it's a little harder for spam robots to pick up.
  if (site.footer) {
    const [user, domain] = (site.contact || "").split("@");
    const mail = domain ? `<a href="mailto:${esc(user)}&#64;${esc(domain)}">${esc(user)}&#64;${esc(domain)}</a>` : "";
    $("siteFoot").innerHTML = esc(site.footer).replace("{email}", mail) + (site.footNote ? `<br>${esc(site.footNote)}` : "");
    $("siteFoot").hidden = false;
  }

  // Visitor count (GoatCounter, free account "cnx-enduro", owner Chu; stats at https://test-site.invalid).
  // Counting happens only on the real site, never on test copies or test robots. The list and every track page
  // are counted separately, so the stats show which tracks riders open. No cookies, nothing personal.
  const liveSite = location.hostname === "cnx-enduro.github.io" && !navigator.webdriver;
  if (liveSite) {
    const page = () => location.pathname + location.hash;
    // The row's title line names the track (Chu 12/13: names, not numbers). The path stays "/#06" so past counts stay on one row.
    const title = () => { const t = tracks.find(x => "#" + x.id === location.hash); return t ? t.name : location.hash ? location.hash.slice(1) : "All tracks"; };
    window.goatcounter = { no_onload: true };
    const s = document.createElement("script");
    s.async = true; s.src = "https://gc.zgo.at/count.js";
    s.dataset.goatcounter = "https://test-site.invalid/count";
    const count = () => { if (isMine(location.hash.slice(1))) return;  // 🔒 a private track is never counted, not even its id
      try { window.goatcounter.count({ path: page(), title: title() }); } catch (e) {} };
    s.onload = () => {
      count();
      window.addEventListener("hashchange", count);
    };
    document.head.appendChild(s);
  }
  // 📊 Who uses Navigate and Ride together, counted per track and per day (Chu 12/13: "how many people use Navigate,
  // what day", the two kept apart). No place, no rider name: only "Navigate: Mae Wang" or "Ride together: Mae Wang". Navigate = the
  // ▶ Navigate button, a fresh start only (a resume after a reload or the ride-back flip isn't a new ride). Ride together
  // = each rider who starts or joins a ride (ride.js). Shows as event rows on test-site.invalid.
  const countUse = (kind, id) => { if (liveSite && !isMine(id)) try { const t = tracks.find(x => x.id === id);
    window.goatcounter.count({ path: kind + ": " + (t ? t.name : id), title: "Track " + id, event: true }); } catch (e) {} };
  // The total at the very end of the footer, kept quiet: tiny grey text that appears only once the total reaches 100
  // (Chu 11/24: no tiny numbers). GoatCounter refreshes the total every few hours.
  // Two sources (Chu 12/12: no count on his iPhone, whose browser blocks counters): the site's own copy,
  // visits.json, refreshed once a day by GitHub (.github/workflows/visits.yml), which no blocker stops; then
  // GoatCounter itself, fresher, where the browser allows it. The bigger number wins.
  if (site.footer) (async () => {
    let el = null, best = 0;
    const show = v => {
      if (!(v >= 100) || v <= best) return;
      best = v;
      if (!el) { el = document.createElement("span"); el.className = "visits"; $("siteFoot").append(document.createElement("br"), el); }
      el.textContent = `${v.toLocaleString("en-US")} visit${v === 1 ? "" : "s"}`;
    };
    const get = async (url, opts) => {
      const stop = new AbortController(); setTimeout(() => stop.abort(), 20000);
      try { const r = await fetch(url, { ...opts, signal: stop.signal }); show(Number(String((await r.json()).count).replace(/\D/g, ""))); } catch (e) {}
    };
    await get("visits.json", { cache: "no-cache" });
    get("https://test-site.invalid/counter/TOTAL.json");
  })();

  // "QR code" in the header: a code for the page that's open (the list or one track), so a rider looking at
  // the site on a computer, or on a friend's phone, can scan it and open the same page on their own phone.
  // The QR maker is only downloaded the first time someone taps the button.
  let qrLib = null;
  const loadQr = () => qrLib || (qrLib = new Promise((ok, fail) => {
    const s = document.createElement("script");
    s.src = "vendor/qrcode.js"; s.onload = ok; s.onerror = () => { qrLib = null; s.remove(); fail(); };
    document.head.appendChild(s);
  }));
  // Top bar (Chu 11/25: everything on top, no Menu): pages open directly; tips open under the notice area in the panel.
  // Tap the same link again to close it.
  const gm = $("guideMenu");
  document.querySelectorAll("#topLinks [data-tip]").forEach(l => l.addEventListener("click", e => {
    e.preventDefault();
    const tip = l.dataset.tip, onTrack = location.hash && location.hash !== "#";
    const wasOpen = !onTrack && gm.open && (tip === "safety" ? gm.classList.contains("safety") : $(tip) && $(tip).open);
    document.querySelectorAll("#topLinks a").forEach(x => x.classList.remove("on"));
    document.querySelectorAll("#guides button").forEach(b => { b.classList.remove("on"); $(b.dataset.open).open = false; });
    if (wasOpen) { gm.open = false; gm.classList.remove("safety"); return; }
    if (onTrack) location.hash = "";
    setTimeout(() => {
      gm.open = true; gm.classList.toggle("safety", tip === "safety"); l.classList.add("on");
      if (rf) rf.setAttribute("aria-expanded", "false");
      if (tip !== "safety") $(tip).open = true;
      // phones: the map sticks to the top, so stop just under it, not behind it
      const mw = document.querySelector(".mapwrap"), stick = mw && getComputedStyle(mw).position === "sticky" ? mw.getBoundingClientRect().height : 0;
      window.scrollTo({ top: gm.getBoundingClientRect().top + window.scrollY - stick - 8, behavior: "instant" });
    }, onTrack ? 450 : 0);
  }));
  // "Read before you ride" (Chu 11/25, where the red no-ride line was): opens the safety notice + the gear/supplies text.
  const rf = $("readFirst");
  if (rf) rf.onclick = () => {
    const open = !(gm.open && gm.classList.contains("safety"));
    document.querySelectorAll("#topLinks a").forEach(x => x.classList.remove("on"));
    document.querySelectorAll("#guides button").forEach(b => { b.classList.remove("on"); $(b.dataset.open).open = false; });
    gm.open = open; gm.classList.toggle("safety", open); if ($("rules")) $("rules").open = open;
    rf.setAttribute("aria-expanded", String(open));
  };
  gm.addEventListener("toggle", () => { if (!gm.open || !gm.classList.contains("safety")) rf && rf.setAttribute("aria-expanded", "false"); });
  // "Share" on each track page (Chu 11/25: the top-bar button is gone): a code for the page that's open.
  const showQr = async (home) => {
    // Always the public address (a test copy on a computer would otherwise give a link phones can't open).
    const url = (site.siteUrl || location.origin + location.pathname) + (home === true ? "" : location.hash);
    try {
      await loadQr();
      const q = qrcode(0, "M"); q.addData(url); q.make();
      $("qrImg").innerHTML = q.createSvgTag({ cellSize: 4, margin: 0, scalable: true });
      $("qrImg").hidden = false;
      $("qrUrl").textContent = url.replace(/^https?:\/\//, "");
      // On a track page the code opens that track: say which one above the code.
      const tr = home === true ? "CNX Enduro tracks: all tracks" : current ? `${current.id} ${current.name}` : "";
      $("qrTrackName").textContent = tr; $("qrTrackName").hidden = !tr;
    } catch (e) {
      $("qrImg").hidden = true;
      $("qrUrl").textContent = "Couldn't load the QR code. Check your internet and try again.";
    }
    shareUrl = url;
    $("qrTitle").textContent = home === true ? "Share this website" : current ? "Share this track" : "Share this page";
    $("qrCopy").textContent = "Copy link";
    $("qrSend").hidden = !navigator.share;
    $("qrBox").showModal();
  };
  // Share box (Chu 11/25): one Share button = QR code (in person) + Copy link + the phone's own share menu (LINE, WhatsApp…).
  let shareUrl = "";
  $("qrCopy").onclick = async () => {
    try { await navigator.clipboard.writeText(shareUrl); $("qrCopy").textContent = "Copied ✓"; }
    catch (e) { $("qrCopy").textContent = "Couldn't copy"; }
  };
  $("qrSend").onclick = async () => {
    const name = $("qrTrackName").hidden ? "" : $("qrTrackName").textContent;
    try { await navigator.share({ title: name || document.title, text: name ? `Track ${name}` : "", url: shareUrl }); } catch (e) {}
  };
  document.addEventListener("click", e => { if (!e.target.closest) return; if (e.target.closest("#qrBtn")) showQr(); else if (e.target.closest("#siteShare")) { e.preventDefault(); showQr(true); } });
  $("qrClose").onclick = () => $("qrBox").close();
  $("qrBox").addEventListener("click", e => {  // a tap outside the box closes it (a tap on its own edge doesn't)
    const b = $("qrBox").getBoundingClientRect();
    if (e.target === $("qrBox") && (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom)) $("qrBox").close();
  });

  // Sections come from site.json; each track's Category line in NOTES.txt picks one. The first section is
  // the main page (#); every other section is its own page (#adventure) with its own map, list and rules.
  const sections = site.sections;
  const main = sections[0];
  const sectionOf = id => sections.find(s => s.id === id) || main;
  const sectionHash = id => (id === main.id ? "" : id);
  let section = null;

  // Top-right section menu: buttons on a computer, a dropdown on a phone. Only shown once a second section has tracks.
  const navSecs = sections.filter(s => s === main || tracks.some(t => t.category === s.id));
  if (navSecs.length > 1) {
    $("secNav").hidden = false;
    $("secTabs").innerHTML = navSecs.map(s => `<a href="#${sectionHash(s.id)}" data-sec="${s.id}">${esc(s.title)}</a>`).join("");
    $("secPick").innerHTML = navSecs.map(s => `<option value="${s.id}">${esc(s.title)}</option>`).join("");
    $("secPick").addEventListener("change", e => go(sectionHash(e.target.value)));
  }

  const rulesHtml = blocks => blocks.map(b => {
    if (b.type === "ul") return `<ul>${b.items.map(i => `<li>${esc(i)}</li>`).join("")}</ul>`;
    if (b.type === "scale") return `<div class="scale">${b.items.map(([n, t]) => `${dots(n)}<span>${esc(t)}</span>`).join("")}</div>`;
    return `<p>${esc(b.text)}</p>`;
  }).join("");

  // "Before you ride", scannable (site.json beforeRide): icon rows like the notice box, then the L0–L4 levels
  // as coloured badges (same colours as the /difficulty page), then the wet rule.
  const beforeRideHtml = b => {
    const row = iconRow;
    return `<div class="brows">${b.gear.map(row).join("")}</div>`;
  };
  // Difficulty levels box, right above the track list (main section only): L0–L4 badges → /difficulty, then the wet rule.
  // One "Difficulty levels" button that opens the list (Chu 11/25); the closed button still shows the 5 level colours.
  const levelsHtml = b => `<details class="lvfold"><summary><span class="lvf-t">${esc(b.levelsTitle)}</span><span class="lvf-dots">${b.levels.map(l => `<i style="background:${esc(l.c)};color:${esc(l.t)}">${esc(l.l)}</i>`).join("")}</span></summary><a class="lvlist" href="difficulty/">` +
    b.levels.map(l => `<span class="lv"><span class="lvb" style="background:${esc(l.c)};color:${esc(l.t)}">${esc(l.l)}</span><b>${esc(l.name)}</b><span>${esc(l.text)}</span></span>`).join("") +
    `<span class="lvmore">${esc(b.levelsLink)}</span></a><div class="brows lvwet">${iconRow(b.wet)}</div></details>`;

  // ---------- map ----------
  // Blue-dot label on a track page: how far along this track the rider is (or how far off it).
  // Compass "route up": the open track's direction at the rider's spot (within 200 m of it), in degrees from north,
  // aimed at the track about 80 m ahead so the map doesn't jump at every zigzag.
  // Riding the track backwards (km going down since the last fix) aims back along the track instead.
  const routeBearing = (ll, before) => {
    if (!current) return null;
    const line = current.line, n = nearestOnLine(line, [ll.lat, ll.lng]);
    if (n.dist > 200 || line.length < 2) return null;
    let back = false;
    if (before) {
      const k = kmAlong(current), m = nearestOnLine(line, [before.lat, before.lng]);
      back = m.dist <= 200 && k(n) < k(m);
    }
    const from = L.latLng(n.lat, n.lon);
    let to = null, d = 0, prevPt = from;
    for (let i = back ? n.i : n.i + 1; back ? i >= 0 : i < line.length; i += back ? -1 : 1) {
      const p = L.latLng(line[i][0], line[i][1]);
      d += prevPt.distanceTo(p); prevPt = p; to = p;
      if (d >= 80) break;
    }
    if (!to || from.distanceTo(to) < 5) return null;
    const y = Math.sin((to.lng - from.lng) * Math.PI / 180) * Math.cos(to.lat * Math.PI / 180);
    const x = Math.cos(from.lat * Math.PI / 180) * Math.sin(to.lat * Math.PI / 180) - Math.sin(from.lat * Math.PI / 180) * Math.cos(to.lat * Math.PI / 180) * Math.cos((to.lng - from.lng) * Math.PI / 180);
    return (Math.atan2(y, x) * 180 / Math.PI + 360) % 360;
  };
  // 💾 what the saved-map button needs; a private track brings its own list of map pieces (worked out on the phone)
  const offDesc = t => ({ id: t.id, name: t.name, file: t.file, ...(t.mine ? { mine: true, tiles: t.tiles } : {}) });
  const map = baseMap("map", { satelliteKey: site.satelliteKey, routeBearing, record: true,
    offlineTrack: () => { try { return current && offDesc(current); } catch (e) { return null; } }, offlineLookup: id => { const t = tracks.find(x => x.id === id); return t && offDesc(t); }, whereText: ll => {
    if (!current) return "";
    const n = nearestOnLine(current.line, [ll.lat, ll.lng]);
    const km = kmAlong(current)(n).toFixed(1);
    return n.dist <= 200 ? `${km} km` : `${n.dist >= 1000 ? (n.dist / 1000).toFixed(1) + " km" : Math.round(n.dist) + " m"} off track`;
  } });
  // Offline: a small background helper (sw.js) keeps a copy of the page so it opens with no signal.
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
  if (/[?&]cnxtest\b/.test(location.search)) window.__cnx = { map };  // only for the automatic device tests
  addNoRideZones(map, { key: true });
  const layers = {};
  const all = L.featureGroup().addTo(map);
  // Track colour = its difficulty level (site.json colorBy "level"; brighter "map" shade of the level colour so the
  // line shows over green forest), else one colour per track. The start dot carries the track number so tracks
  // of the same colour can still be told apart.
  const levelOf = t => { const l = (site.trackLevels || {})[t.id]; return l && ((site.beforeRide || {}).levels || []).find(x => x.l === l); };
  // Line colour + edge for the current look; also run again when Night switches on/off live (cnxnight, see below)
  const trackLook = (t, i) => {
    const lv = site.colorBy === "level" && levelOf(t);
    let color = (lv && (lv.map || lv.c)) || colorFor(i);
    // Paper: L1 stays green, L2 deeper blue, with a light paper edge instead of the dark one
    const paper = document.documentElement.classList.contains("paper");
    const night = paper && document.documentElement.classList.contains("night");  // Night look: lifted colours, dark edge
    if (t.mine) color = night ? "#c77dff" : "#8e24aa";  // 🔒 my tracks: their own violet, never a level colour
    else if (paper && lv) color = (night ? { L1: "#35c46b", L2: "#5b8dff" } : { L1: "#1e9e4a", L2: "#1446c8" })[lv.l] || color;  // one green: the darker L1 badge green on lines too
    // F1 day map: a cream casing (2.5 px each side) and a thin dark-green rim outside it, so the L1 green doesn't sink into the green hills
    const edge = night ? { color: "#0d0c0b", weight: 8 } : paper ? { color: "#fbf3d6", weight: 10 } : { color: "#000", weight: 7 };
    const rim = paper && !night ? 0.6 : 0;
    return { color, edge, rim, edgeOpacity: night ? 0.85 : paper ? 1 : 0.55, overOpacity: night ? 0.85 : paper ? 1 : 0.55 };
  };
  // 🔒 a small white lock instead of a number on my tracks' start pin
  const LOCK = `<svg viewBox="0 0 16 16" width="11" height="11" aria-hidden="true"><rect x="3" y="7" width="10" height="7.5" rx="1.5" fill="#fff"/><path d="M5.2 7V5.2a2.8 2.8 0 0 1 5.6 0V7" fill="none" stroke="#fff" stroke-width="1.8"/></svg>`;
  const pinLabel = t => t.mine ? LOCK : Number(t.id);
  const tipName = t => t.mine ? `🔒 ${esc(t.name)}` : `${t.id} · ${esc(t.name)}`;
  const addLayers = (t, i) => {
    const look = trackLook(t, i);
    t.color = look.color;
    const drawn = roundPts(t.line);  // 〰 rounded bends on every track (Chu 11/28)
    const outer = L.polyline(drawn, { color: "#133d24", weight: 12.5, opacity: look.rim, interactive: false, lineJoin: "round" });
    const casing = L.polyline(drawn, { ...look.edge, opacity: look.edgeOpacity, interactive: false, lineJoin: "round" });
    const line = L.polyline(drawn, { color: t.color, weight: 5, opacity: 0.95, lineJoin: "round" });
    const start = L.marker(t.start, { icon: L.divIcon({ className: "tstart", iconSize: [24, 24], iconAnchor: [12, 12],
      html: `<span style="background:${t.color}">${pinLabel(t)}</span>` }) });
    line.bindTooltip(tipName(t), { sticky: true });
    start.bindTooltip(`Start · ${esc(t.name)}`);
    const g = L.featureGroup([outer, casing, line, start]).addTo(all);
    g.on("click", () => go(t.id));
    g.on("mouseover", () => highlight(t.id, true));
    g.on("mouseout", () => highlight(t.id, false));
    layers[t.id] = { g, line, casing, outer, start };
  };
  tracks.forEach(addLayers);
  // town names on the paper map stay off the pins and lines (thinned lines are plenty for this)
  window.cnxAvoid = Object.assign(window.cnxAvoid || {}, { pins: tracks.map(t => [+(t.start.lat ?? t.start[0]), +(t.start.lng ?? t.start[1])]),
    lines: tracks.map(t => t.line.filter((p, i) => i % 8 === 0 || i === t.line.length - 1).map(p => [p[0], p[1]])) });
  if (window.F1Map && F1Map.avoid) F1Map.avoid(window.cnxAvoid);  // f1map.js may load later: it reads cnxAvoid then
  // 🌙 Night on/off live (phone switches at sunset / sunrise): repaint lines, number pins and surface colours in place,
  // nothing reloads and Navigate keeps running (Chu 11/26: seamless). The rest of the look is CSS.
  // 🌙 Night only while Navigate runs (Chu 11/27): on when Navigate starts on a phone in dark mode, off when it stops/pauses
  // 🌙 Night = Navigate running on a phone AND it's dark where you are: from 30 min before sunset (the mountains get dark
  // early) to 30 min after sunrise (Chu 11/28). Checked each minute while navigating, so it switches mid-ride by itself.
  const isDark = () => {
    const ll = youAt || (navTrack && navTrack.start); if (!ll) return false;
    const now = new Date(), lat = ll.lat ?? ll[0], lon = ll.lng ?? ll[1], s = sunTimes(now, lat, lon);
    return now >= s.set - 30 * 60000 || now < s.rise.getTime() + 30 * 60000;
  };
  let nightT = 0;
  const nightNav = () => {
    const h = document.documentElement, set = localStorage.getItem("cnx-night") || "auto";
    clearInterval(nightT); if (nav) nightT = setInterval(nightNav, 60000);
    if (set === "1") return;  // test switch: Night everywhere
    const want = !!(nav && set !== "0" && matchMedia("(pointer: coarse)").matches && isDark());
    if (want === h.classList.contains("night")) return;
    h.classList.toggle("night", want); dispatchEvent(new Event("cnxnight"));
  };
  addEventListener("cnxnight", () => {
    tracks.forEach((t, i) => {
      const look = trackLook(t, i), l = layers[t.id];
      t.color = look.color;
      l.line.setStyle({ color: look.color }); l.casing.setStyle(look.edge); l.outer.setStyle({ opacity: l.casing.options.opacity ? look.rim : 0 });
      const el = l.start.getElement(); if (el && el.firstElementChild) el.firstElementChild.style.background = look.color;
      l.start.options.icon.options.html = `<span style="background:${look.color}">${pinLabel(t)}</span>`;
    });
    setSurfaceColors();
    if (surfaceLayer) surfaceLayer.eachLayer(g => g.eachLayer && g.eachLayer(p => { if (p.options.cls) p.setStyle({ color: surfaceColor[p.options.cls] }); }));
    document.querySelectorAll("[data-surf]").forEach(e => { e.style.background = surfaceColor[e.dataset.surf]; });
  });
  const boundsOf = sec => L.latLngBounds(tracks.filter(t => t.category === sec && !t.mine).flatMap(t => t.line));
  // A map fitted while its box still has no size zooms all the way in; wait for layout first.
  let fitTimer = null;
  const fitTo = (bounds, pad) => {
    clearTimeout(fitTimer);
    map.invalidateSize();
    const size = map.getSize();
    if (size.x < 100 || size.y < 100) { fitTimer = setTimeout(() => fitTo(bounds, pad), 100); return; }
    // no animation: a fit requested while the previous zoom is still animating gets dropped
    map.stop();
    map.fitBounds(bounds, { padding: [pad, pad], animate: false });
  };
  const fitAll = () => fitTo(boundsOf(section), 24);

  // Phones, track page: the map and height chart open tall, filling the screen down to the track's name.
  // Scrolling down to read shrinks them back to the normal size; scrolling back to the very top makes them tall again.
  const phone = window.matchMedia("(max-width: 820px)");
  const wrap = document.querySelector(".mapwrap");
  const setTall = on => {
    if (wrap.classList.contains("tall") === on) return;
    wrap.classList.toggle("tall", on);
    clearTimeout(setTall.t);
    setTall.t = setTimeout(() => map.invalidateSize(), 260);  // after the 0.2 s size change
  };
  const tallGap = () => {  // the header plus the lines down to the track's name stay on screen
    // F1 layout (gpt_F1_track): down to the Navigate / Ride together / GPX buttons, so they show on the first screen too
    const h2 = (document.documentElement.classList.contains("f1lay") && document.querySelector("#detail .actions")) || document.querySelector("#detail .detail-head h2");
    if (!h2) return;
    const gap = document.querySelector(".top").offsetHeight + (h2.getBoundingClientRect().bottom - wrap.getBoundingClientRect().bottom) + 12;
    wrap.style.setProperty("--tallgap", Math.round(gap) + "px");
  };
  window.addEventListener("scroll", () => {
    if (!current || !phone.matches) return;
    if (window.scrollY > 30) setTall(false);
    else if (window.scrollY <= 0) setTall(true);
  }, { passive: true });

  function highlight(id, on) {
    const card = document.querySelector(`.card[data-id="${id}"]`);
    if (card) card.classList.toggle("hl", on);
    const l = layers[id];
    if (l && !current) l.line.setStyle({ weight: on ? 7 : 4 });
    if (l && on && !current) l.g.bringToFront();  // on a track page this would cover the surface colours
  }

  // ---------- list ----------
  const stat = (label, val) => val == null ? "" : `<span>${label} <b>${val}</b></span>`;
  const latest = t => t.history[t.history.length - 1];
  const verLine = t => {
    const h = latest(t);
    return h ? `Map v${h.version} · ${fmtDate(h.date)}${h.by ? ` · by ${esc(h.by)}` : ""}` : "";  // who made the map (Chu 12/12)
  };
  const field = (t, key) => (t.fields.find(f => f[0].toLowerCase() === key) || [])[1];
  const hours = t => (field(t, "length") || "").match(/\(([^)]*)\)/)?.[1];

  // Main list: paved vs off-road at a glance (Pavel); the full breakdown and wet conditions are on the track page.
  // Off-road = single + double + the bits not on the map (usually trails).
  // Warning chips: the smoke-season closure gets the same 🔥 as its row in the notice box at the top.
  const flagText = f => (/smoke season/i.test(f.text) ? "🔥 " : "") + esc(f.text);
  const surfaceChip = t => {
    if (!t.surface) return "";
    // concrete lanes (two strips) are neither paved nor off-road: shown on their own when a track has them (Jul)
    const paved = t.surface.shares.paved, lanes = t.surface.shares.lanes || 0;
    // F1 draws it as a two-tone bar (light = paved, dark = off-road) sized by the %, the same words inside
    return `<span class="chip surf" style="--p:${paved}%;--q:${paved + lanes}%">Paved ${paved}%${lanes ? ` · Concrete lanes ${lanes}%` : ""} · Off-road ${100 - paved - lanes}%</span>`;
  };
  // a small map of the track for the card (F1 only, CSS hides it elsewhere): the line in its level colour on a cream casing
  const thumb = t => {
    const L0 = t.line || []; if (L0.length < 2) return "";
    const k = Math.cos(L0[0][0] * Math.PI / 180), step = Math.max(1, Math.floor(L0.length / 70));
    const pts = L0.filter((p, i) => i % step === 0 || i === L0.length - 1).map(p => [p[1] * k, -p[0]]);
    const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), W = 96, H = 64, pad = 9;
    const x0 = Math.min(...xs), y0 = Math.min(...ys), sc = Math.min((W - 2 * pad) / (Math.max(...xs) - x0 || 1), (H - 2 * pad) / (Math.max(...ys) - y0 || 1));
    const ox = (W - (Math.max(...xs) - x0) * sc) / 2, oy = (H - (Math.max(...ys) - y0) * sc) / 2;
    const d = pts.map((p, i) => (i ? "L" : "M") + ((p[0] - x0) * sc + ox).toFixed(1) + " " + ((p[1] - y0) * sc + oy).toFixed(1)).join("");
    return `<span class="thumb" aria-hidden="true"><svg viewBox="0 0 ${W} ${H}"><path d="${d}" fill="none" stroke="#fbf3d6" stroke-width="7.5" stroke-linejoin="round" stroke-linecap="round"/>` +
      `<path d="${d}" fill="none" stroke="${esc(t.color)}" stroke-width="3.6" stroke-linejoin="round" stroke-linecap="round"/></svg></span>`;
  };
  // Difficulty as Jul's L0–L4 level (site.json trackLevels, colours from beforeRide.levels) instead of the old 1–5 dots.
  // The badge links to that level on the /difficulty page. A track without a level keeps the dots.
  // (cards are buttons, so there the badge is plain; on the track page it's a link)
  const level = (t, link) => {
    const l = (site.trackLevels || {})[t.id], d = l && ((site.beforeRide || {}).levels || []).find(x => x.l === l);
    if (!d) return "";
    const st = `class="lvtag" style="background:${esc(d.c)};color:${esc(d.t)}"`;
    // Just the code, "L1" (Chu 11/26); the name stays in the hover text
    return link ? `<a ${st} href="difficulty/#${l.toLowerCase()}" title="${esc(l + " " + d.name)}: see the difficulty page">${esc(l)} →</a>` : `<span ${st} title="${esc(l + " " + d.name)}">${esc(l)}</span>`;
  };
  const card = t => `
    <li><button class="card" data-id="${t.id}">
      <span class="swatch" style="background:${t.color}"></span>
      <span>
        <h3><span class="num">${t.id}</span>${esc(t.name)}</h3>${thumb(t)}
        <span class="stats">
          <span>${level(t) || dots(t.difficulty)}</span>
          ${stat("", t.km + " km")}
          ${hours(t) ? stat("", esc(hours(t))) : ""}
          ${stat("↑ ≈", t.climb != null ? t.climb + " m" : null)}
          ${stat("", t.loop ? "Loop" : "One way")}
        </span>
        <span class="chips">${surfaceChip(t)}${t.flags.filter(f => f.kind === "legal" || f.kind === "card").map(f => `<span class="chip ${f.level}">${flagText(f)}</span>`).join("")}</span>
        <span class="ver" style="display:block">${verLine(t)}</span>
        <span class="card-news" data-news="${t.id}" hidden></span>
      </span>
    </button></li>`;
  // 🔒 My tracks: under the last public track, same card look, a lock and "Only on this phone" instead of a level
  const myCard = t => `
    <li><button class="card mine" data-id="${t.id}">
      <span class="swatch" style="background:${t.color}"></span>
      <span>
        <h3><span class="num mylock" aria-hidden="true"><svg viewBox="0 0 24 28"><path d="M7 13V8.5a5 5 0 0 1 10 0V13" fill="none" stroke="currentColor" stroke-width="3.4"/><rect x="2.5" y="12" width="19" height="15" rx="3.5" fill="currentColor"/><circle cx="12" cy="18.6" r="2.4" fill="#fbf3d6"/></svg></span>${esc(t.name)}</h3>${thumb(t)}
        <span class="stats">
          <span class="onlyhere">Only on this phone</span>
          ${stat("", t.km + " km")}
          <span class="nohours"></span>
          ${stat("↑ ≈", t.climb != null ? t.climb + " m" : null)}
          ${stat("", t.loop ? "Loop" : "One way")}
        </span>
      </span>
    </button></li>`;
  const myList = () => { const m = tracks.filter(t => t.mine); return m.length ? `<li class="myhead"><h2 class="section">My tracks</h2></li>` + m.map(myCard).join("") : ""; };
  // Switch the page to one section: header, menu, intro, rules, list, updates and which tracks are on the map.
  function setSection(id) {
    if (section === id) return;
    section = id;
    const sec = sectionOf(id);
    const isMain = id === main.id;
    document.title = isMain ? site.title : `${sec.title} · ${site.title}`;
    // "Beginner-friendly" shows as the green L1 badge (Chu 11/25); the badge links to the L1 photos
    const sub = sec.subtitle || "";
    if (/^Beginner-friendly /.test(sub)) $("subtitle").innerHTML = `<a class="l1tag" href="difficulty/#l1">L1</a> ${esc(sub.replace(/^Beginner-friendly /, ""))}`;
    else $("subtitle").textContent = sub;
    $("intro").textContent = sec.intro;
    $("rulesSummary").textContent = sec.rulesSummary;
    $("rulesBody").innerHTML = isMain && site.beforeRide ? beforeRideHtml(site.beforeRide) : rulesHtml(data.rules[id] || []);
    $("toMain").hidden = isMain;
    $("secPick").value = id;
    document.querySelectorAll("#secTabs a").forEach(a => {
      const on = a.dataset.sec === id;
      a.classList.toggle("on", on);
      if (on) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
    });
    $("listHead").textContent = isMain ? "Tracks" : sec.title;
    if (site.beforeRide && site.beforeRide.levels) { $("levelsBox").innerHTML = isMain ? levelsHtml(site.beforeRide) : ""; $("levelsBox").hidden = !isMain; }

    const others = sections.filter(s => s.id !== id && s.id !== main.id && tracks.some(t => t.category === s.id));
    setTimeout(() => { try { cardNews(); } catch (e) {} }, 0);  // newest rider's report on each card
    $("addMine").hidden = !isMain;
    $("list").innerHTML = tracks.filter(t => t.category === id && !t.mine).map(card).join("") + (isMain ? myList() : "") +
      (isMain ? others.map(s => `
        <li><a class="card seclink" href="#${s.id}">
          <span class="swatch"></span>
          <span><h3>${esc(s.title)} →</h3><span class="stats">${esc(s.teaser || s.intro)}
            · ${(n => `${n} track${n === 1 ? "" : "s"}`)(tracks.filter(t => t.category === s.id).length)}</span></span>
        </a></li>`).join("") : "");
    document.querySelectorAll(".card[data-id]").forEach(c => {
      c.addEventListener("click", () => go(c.dataset.id));
      c.addEventListener("mouseenter", () => highlight(c.dataset.id, true));
      c.addEventListener("mouseleave", () => highlight(c.dataset.id, false));
    });

    const changes = data.changes.filter(c => !c.track || tracks.find(t => t.id === c.track)?.category === id);
    // "Recent updates" stays folded: one line until someone taps it, then the whole list.
    $("changesHead").hidden = !changes.length;
    $("changes").innerHTML = changes.slice(0, 40).map(c => `
      <li><time>${fmtDate(c.date)}</time>
      <span>${c.track ? `<a href="#${c.track}">${esc(c.what)}</a>` : `<b>${esc(c.what)}</b>`}
      — ${esc(c.note)}</span></li>`).join("");

    for (const t of tracks) {
      if (t.category === id) all.addLayer(layers[t.id].g);
      else all.removeLayer(layers[t.id].g);
    }
  }

  // ---------- detail ----------
  let current = null;
  let hoverMarker = null;
  // Location ON: a blue dot on the height chart at the rider's km, when they're within 200 m of the open track.
  let youAt = null, youMark = () => {};  // youMark(km or null) is set by drawProfile
  const updateYou = () => {
    if (!current || !youAt) return youMark(null);
    const n = nearestOnLine(current.line, [youAt.lat, youAt.lng]);
    youMark(n.dist <= 200 ? kmAlong(current)(n) : null);
  };
  map.on("whereupdate", e => { youAt = e.latlng; updateYou(); });
  // Track page: the open track drawn in surface colours (from OpenStreetMap, see surfaces.py).
  // Paper test (?beta): deeper shades, because white and bright orange vanish on a light map (Chu 11/26)
  // Night look uses the bright (old dark-look) shades again: they were made for a dark map
  const SURF = [  // [key, label, Paper colour, bright colour (dark map)]
    ["single", "Single track", "#c2185b", "#e5397a"],
    ["double", "Double track / dirt", "#d96c00", "#ff9800"],
    ["lanes", "Concrete lanes (two strips)", "#1683b5", "#33d6ff"],
    ["paved", "Paved", "#5e574a", "#f4f4f4"],
    ["unknown", "Not on the map", "#8a8f98", "#8a8f98"],
  ];
  const paperMap = () => document.documentElement.classList.contains("paper") && !document.documentElement.classList.contains("night");
  let SURFACES = [], surfaceColor = {};
  const setSurfaceColors = () => {
    SURFACES = SURF.map(([k, label, pc, bc]) => [k, label, paperMap() ? pc : bc]);
    surfaceColor = Object.fromEntries(SURFACES.map(([k, , c]) => [k, c]));
  };
  setSurfaceColors();
  const LATERITE = "#7a1408";
  const surfaceLabel = Object.fromEntries(SURFACES.map(([k, label]) => [k, label]));
  // Point on the track → km along it (the display line is simplified, so scale to the GPX's real length).
  const kmAlong = t => {
    const cum = [0];
    for (let i = 1; i < t.line.length; i++) cum.push(cum[i - 1] + L.latLng(t.line[i - 1]).distanceTo(t.line[i]));
    const kmScale = t.km / (cum[cum.length - 1] / 1000 || 1);
    return n => ((cum[n.i] + n.f * (cum[n.i + 1] - cum[n.i])) / 1000) * kmScale;
  };
  // Track page hover: what the ground is like under the cursor, instead of the track's name. It listens on the
  // coloured pieces themselves (full detail), not the simplified track line, which drifts a few pixels off them.
  let surfaceTip = null;
  const surfaceHover = (t, pieces) => {
    const kmOf = kmAlong(t), line = layers[t.id].line;
    line.unbindTooltip();
    pieces.bindTooltip("", { sticky: true });
    pieces.on("mousemove", e => {
      const pt = [e.latlng.lat, e.latlng.lng];
      let best = { dist: Infinity, cls: "unknown" };
      for (const p of t.surface.pieces) {
        const n = nearestOnLine(p.line, pt);
        if (n.dist < best.dist) best = { dist: n.dist, cls: p.cls };
      }
      const laterite = (t.surface.laterite || []).some(l => nearestOnLine(l, pt).dist <= best.dist + 10);
      const km = kmOf(nearestOnLine(t.line, pt));
      const labels = t.labels.filter(l => km >= l.from && km <= l.to).map(l => `<br><b>${esc(l.text)}</b>`).join("");
      pieces.setTooltipContent(`km ${km.toFixed(1)} · ${surfaceLabel[best.cls]}` +
        (laterite ? `<br>Laterite, slippery when wet` : "") + labels);
    });
    surfaceTip = () => { line.bindTooltip(tipName(t), { sticky: true }); surfaceTip = null; };
  };
  let surfaceLayer = null;
  // Points of interest saved in the GPX (parking, viewpoints, temples): pins on the track page only.
  let poiLayer = null;
  const POI_GLYPH = { parking: "P", water: "≈", dust: "💨" };
  const poiIcon = p => L.divIcon({ className: `poi ${p.kind}`, html: POI_GLYPH[p.kind] || "★", iconSize: [22, 22] });
  const clearSurface = () => {
    if (poiLayer) { poiLayer.remove(); poiLayer = null; }
    if (surfaceLayer) { surfaceLayer.remove(); surfaceLayer = null; }
    if (surfaceTip) surfaceTip();
  };
  const surfaceKey = t => {
    const sh = t.surface.shares;
    const used = SURFACES.filter(([k]) => sh[k] > 0);
    return `<h2 class="section">Surface</h2>
      <div class="surfbar" aria-hidden="true">${used.map(([k, , c]) => `<span data-surf="${k}" style="flex:${sh[k]};background:${c}"></span>`).join("")}</div>
      <ul class="surfkey">${used.map(([k, label, c]) => `<li><i data-surf="${k}" style="background:${c}"></i>${label} <b>${sh[k]}%</b></li>`).join("")}</ul>
      ${t.surface.lateriteShare ? `<p class="laterite"><i></i>Laterite (pig skin), slippery when wet <b>${t.surface.lateriteShare}%</b><br>
        <span class="muted small">Marked only where the map knows it. Other parts may be laterite too.</span></p>` : ""}
      <p class="muted small">From OpenStreetMap, so it can be out of date. The notes above are the riders' own word.</p>`;
  };

  // Directions to start first, a little stronger than Download GPX, with the Google Maps pin so riders know where it
  // opens (Chu 11/26). The pin is drawn here (red / yellow / green / blue with a white dot), no image to load.
  const GMAPS_PIN = `<svg class="gpin" viewBox="0 0 24 34" width="17" height="24" aria-hidden="true"><defs><clipPath id="gpc"><path d="M12 0C5.4 0 0 5.3 0 11.9 0 20.8 12 34 12 34s12-13.2 12-22.1C24 5.3 18.6 0 12 0z"/></clipPath></defs>` +
    `<g clip-path="url(#gpc)"><path d="M0 0h24v34H0z" fill="#34a853"/><path d="M-2 -2h28L4 22-2 16z" fill="#4285f4"/><path d="M8 -2h18v14L14 6z" fill="#ea4335"/><path d="M26 12v6L13 34 9 30z" fill="#fbbc04"/></g>` +
    `<circle cx="12" cy="11.6" r="4.4" fill="#fff"/></svg>`;
  function go(id) { location.hash = id ? "#" + id : ""; }

  // ▶ Navigate (nav.js): the map fills the phone screen, surface colours off, the route drawn blue / grey.
  // ■ NAV stops it. Leaving it any other way (☰ → Back to track page, another page, a refresh, Android Back) only
  // pauses it: its state stays in the phone ("cnx-nav") and the blue "▶ Back to Navigate" bar brings it back.
  let nav = null;
  const navState = () => { try { const v = JSON.parse(localStorage.getItem("cnx-nav") || "null"); return v && Date.now() - v.at < 12 * 3600e3 ? v : null; } catch (e) { return null; } };
  const markPaused = () => { const v = navState(); if (v) try { localStorage.setItem("cnx-nav", JSON.stringify({ ...v, paused: true })); } catch (e) {} };
  const pauseNav = () => { if (nav) { nav.pause(); nav = null; markPaused(); } wrap.style.height = ""; nightNav(); backBar(); cnxAwake.off("nav"); };
  let beepCtx = null;
  const unlockSound = () => { try {
    beepCtx = beepCtx || new (window.AudioContext || window.webkitAudioContext)(); beepCtx.resume();
    // iPhone (Chu 11/27, no voice in Chrome): play a silent sound inside the tap itself — the reliable way iOS lets a page make sound
    const b = beepCtx.createBuffer(1, 1, 22050), s = beepCtx.createBufferSource(); s.buffer = b; s.connect(beepCtx.destination); s.start(0);
  } catch (e) {} };
  // 🎵 Sound with the rider's music (Chu 11/28 ride 4: starting music stopped the voice for good — Navigate played
  // "like a music app" ("playback"), which can't share the sound with Music/Spotify). Now, on an iPhone:
  //   duck (normal): between phrases Navigate shares the sound ("ambient") so the music plays on; for each phrase it
  //     asks "transient" = the music goes quiet, the voice speaks, then the music comes back.
  //   mix: never quiets the music, the voice speaks over it.   solo: pauses the music for the phrase.   loud: the old way.
  // Test switch: open the site once with ?sound=duck|mix|solo|loud (remembered on that phone as "cnx-sound").
  // Note: duck/mix/solo follow the phone's silent switch (silent = no voice), like other apps' short sounds.
  const SOUND_MODES = { duck: ["ambient", "transient"], mix: ["ambient", "ambient"], solo: ["ambient", "transient-solo"], loud: ["playback", "playback"] };
  const soundMode = () => {
    const m = (location.search.match(/[?&]sound=(\w+)/) || [])[1];
    try { if (m && SOUND_MODES[m]) localStorage.setItem("cnx-sound", m); return SOUND_MODES[localStorage.getItem("cnx-sound")] ? localStorage.getItem("cnx-sound") : "duck"; } catch (e) { return m && SOUND_MODES[m] ? m : "duck"; }
  };
  const setSession = type => { try { if (navigator.audioSession && navigator.audioSession.type !== type) navigator.audioSession.type = type; } catch (e) {} };
  let navSoundOn = false;
  const navSound = on => { navSoundOn = on; setSession(on ? SOUND_MODES[soundMode()][0] : "auto"); };
  map.cnxSoundBack = () => setSession(navSoundOn ? SOUND_MODES[soundMode()][0] : "auto");  // Find my bike's loud beeps end (common.js)
  const beep = (n = 1, hz = 880, len = 0.25, wave = "sine", vol = 0.3) => { try { if (!beepCtx) return; for (let k = 0; k < n; k++) { const o = beepCtx.createOscillator(), v = beepCtx.createGain();
    o.type = wave; o.frequency.value = hz; v.gain.value = vol; o.connect(v); v.connect(beepCtx.destination); o.start(beepCtx.currentTime + k * 0.5); o.stop(beepCtx.currentTime + k * 0.5 + len); } } catch (e) {} };
  map.cnxBeep = beep; map.cnxUnlockSound = unlockSound;
  // 🗣 Voice navigation (Chu 11/27): short phrases in the Irish voice he picked (edge-tts en-IE-EmilyNeural, site/audio/voice/),
  // saved with the offline map. Same sound path as the beeps, a short tone first; if a clip can't play, Navigate beeps instead.
  const VOICE = CNX_VOICE_KEYS;
  const voiceBuf = {};
  // a quiet (suspended) sound engine decodes fine before any tap, so the clips are ready when ▶ Navigate is tapped
  const loadVoice = () => { if (!beepCtx) try { beepCtx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
    VOICE.forEach(k => { if (!voiceBuf[k]) voiceBuf[k] = fetch(`audio/voice/${k}.mp3`).then(r => r.ok ? r.arrayBuffer() : null)
    .then(b => b && new Promise((ok, bad) => beepCtx.decodeAudioData(b, ok, bad))).catch(() => null); }); };
  // One phrase after another, never on top of each other (Chu 11/28: two voices at once after re-starting Navigate).
  // The sound engine can be asleep (screen was off, another app took the sound): wake it first; if it stays asleep the
  // phrase is dropped, never stored up to play together later. A phrase that waited over 8 s in line is old news: dropped.
  let sayQ = Promise.resolve(true);
  const wakeSound = async () => {
    if (!beepCtx) return false;
    if (beepCtx.state !== "running") try { await Promise.race([beepCtx.resume(), new Promise(r => setTimeout(r, 800))]); } catch (e) {}
    if (beepCtx.state !== "running") cnxLog("sound asleep: " + beepCtx.state);
    return beepCtx.state === "running";
  };
  // the phone applies a new sound type when the engine starts again: pause it, switch, start it
  const switchSound = async type => {
    if (!navigator.audioSession || navigator.audioSession.type === type || !beepCtx) return;
    try { if (beepCtx.state === "running") await Promise.race([beepCtx.suspend(), new Promise(r => setTimeout(r, 400))]); } catch (e) {}
    setSession(type);
  };
  if (navigator.audioSession) try { navigator.audioSession.addEventListener("statechange", () => cnxLog("sound " + navigator.audioSession.state)); } catch (e) {}
  const sayVoice = (...keys) => { const asked = Date.now(); return (sayQ = sayQ.then(async () => {
    try {
      if (!beepCtx || Date.now() - asked > 8000) return false;
      const bufs = await Promise.all(keys.map(k => voiceBuf[k] || null));
      if (!bufs.length || bufs.some(b => !b)) return false;
      const [calm, talk] = SOUND_MODES[soundMode()];
      const duck = navSoundOn && calm !== talk && !map.cnxLoud;  // not while Find my bike holds the loud sound
      if (duck) await switchSound(talk);  // music quiet / paused for the phrase
      if (!(await wakeSound())) { if (duck) await switchSound(calm); return false; }
      beep(1, 880, 0.12);
      let t = beepCtx.currentTime + 0.25, last = null;
      for (const b of bufs) { last = beepCtx.createBufferSource(); last.buffer = b; last.connect(beepCtx.destination); last.start(t); t += b.duration + 0.05; }
      if (window.__cnxVoiceLog) window.__cnxVoiceLog.push(keys.join("+"));  // the device tests read this
      const len = (t - beepCtx.currentTime) * 1000;
      await new Promise(r => { last.onended = r; setTimeout(r, len + 1500); });  // really finished (or the engine stalled)
      if (duck) await switchSound(calm);  // music back
      return true;
    } catch (e) { try { if (navSoundOn && !map.cnxLoud) setSession(SOUND_MODES[soundMode()][0]); } catch (x) {} return false; }
  })); };
  // 🕐 Tap the arrival box in Navigate = the voice says the time now and the arrival time (Chu 11/28: a hidden voice
  // check, no extra button): "It's fifteen twenty two · You arrive around seventeen oh three". No arrival yet → time only.
  const two = n => String(n).padStart(2, "0");
  const sayArrival = when => {
    unlockSound(); loadVoice();
    const n = new Date(), keys = ["clk_" + two(n.getHours()), "m" + two(n.getMinutes())];
    if (when) { const d = new Date(when); keys.push("arr_" + two(d.getHours()), "m" + two(d.getMinutes())); }
    return sayVoice(...keys);
  };
  // Only one tab navigates (Chu 11/28 had 13 tabs open): starting Navigate in one tab stops it in the others, so two voices can't talk.
  const navBus = "BroadcastChannel" in window ? new BroadcastChannel("cnx-nav") : null;
  if (navBus) navBus.onmessage = e => { if (e.data === "navstart" && nav) pauseNav(); };
  // ↩ Ride back the way I came (Chu 11/26: a trail closed mid-ride, U-turn home the same way). The same track turned
  // around: line reversed, stops / laterite / height chart counted from the other end, turns flipped left ↔ right, so
  // the arrows, turn alerts, arrival time (= back at the start) and stops ahead all work backwards with nothing new.
  const reversedTrack = t => {
    const K = t.km, flip = k => Math.max(0, +(K - k).toFixed(3));
    return { ...t, back: true, line: [...t.line].reverse(), start: t.end || t.line[t.line.length - 1], end: t.start,
      climb: t.descent ?? t.climb, descent: t.climb,
      pois: (t.pois || []).map(p => ({ ...p, km: flip(p.kmTo ?? p.km), kmTo: p.kmTo != null ? flip(p.km) : undefined })),
      turns: (t.turns || []).map(x => ({ ...x, km: flip(x.km), dir: x.dir === "L" ? "R" : "L" })),
      news: (t.news || []).map(x => x.km != null ? { ...x, km: flip(x.km) } : x),
      profile: (t.profile || []).map(([k, ...r]) => [flip(k), ...r]).reverse() };
  };
  let navTrack = null, navBack = false;
  function startNav(t, restore, back) {
    if (nav) return;
    unlockSound();
    navTrack = t; navBack = !!back;
    const nt = back ? reversedTrack(t) : t;
    loadVoice(); navSound(true);
    if (navBus) navBus.postMessage("navstart");
    cnxAwake.on("nav");  // 🔆 straight from the tap (the backup video may only start from a tap)
    // Not in the Android app (it keeps the screen on itself). Android phones have their own wording (Chu 12/8).
    setTimeout(() => { if (nav && !window.CNXApp && cnxAwake.state() === "none")  // neither way works on this phone: the one sure fix is the phone's own setting
      cnxToast("🔆 This phone may turn the screen off<small>For the ride: " + (/Android/i.test(navigator.userAgent)
        ? "Settings → Display → Screen timeout → longest" : "Settings → Display → Auto-Lock → Never") + "</small>", 8000); }, 4000);
    const o = { map, t: nt, kmOf: kmAlong(nt), length: field(t, "length"), youAt, restore, beep, say: sayVoice, sayArrival, onMenu: openMenu, onNavBtn: navChoice,
      onExit: () => {
        const nk = nav && nav.info ? nav.info().km : null;  // where the rider stopped (km on the track, its own direction)
        endTrack = navTrack && !navTrack.mine ? { id: navTrack.id, name: navTrack.name, km: nk == null ? null : navBack ? Math.max(0, navTrack.km - nk) : nk, at: Date.now() } : null;
        if (homeStore.get()) { if (window.CNXApp) homeGoing(homeStore.get()); else homeLiveEnd(map.cnxRecord && map.cnxRecord.line ? map.cnxRecord.line() : []); }
        nav = null; navTrack = null; navBack = false; wrap.style.height = ""; nightNav(); showTrack(t); backBar(); navSound(false); cnxAwake.off("nav");
        if (map.cnxRecord) map.cnxRecord.endAuto(); } };  // ■ Stop Navigate also stops the recording → save box
    if (navigator.getBattery) navigator.getBattery().then(b => { o.battery = b; }).catch(() => {});
    if (phone.matches) { window.scrollTo({ top: 0 }); wrap.style.height = "100svh"; }
    if (surfaceLayer) map.removeLayer(surfaceLayer);
    layers[t.id].line.setStyle({ opacity: 0 }); layers[t.id].casing.setStyle({ opacity: 0 }); layers[t.id].outer.setStyle({ opacity: 0 });
    if (hoverMarker) { hoverMarker.remove(); hoverMarker = null; }
    map.setView(youAt || t.start, 16, { animate: false });
    nav = startNavigate(o);  // straight from the tap: the iPhone compass question needs it
    nightNav();  // 🌙
    sayVoice(back ? "rideback" : "navon");  // 🗣 so the rider knows the voice reaches the headphones (Chu 11/27)
    if (map.cnxRecord && map.cnxRecord.startAuto() === "waiting") cnxToast("Your last ride isn't saved yet: tap ⏺ to save it", 4500);  // Navigate records by itself
    setTimeout(() => map.invalidateSize(), 260);
    { const h = homeStore.get();  // 🏠 home was following this track: carry on
      if (h && h.going) imHome();
      else if (h && h.track === t.id && Date.now() - h.start < 12 * 3600e3) { homeWasLive = true; clearInterval(homeT); homeT = setInterval(homeTick, HOME_MS); setTimeout(() => homeChipShow(true), 50); homeTick(); }
      else if (h) homeLiveEnd([], true); }
    if (/[?&]cnxtest\b/.test(location.search)) window.__cnx.nav = nav;
    backBar(); armBack();
  }
  function resumeNav() {
    const v = navState(), t = v && tracks.find(x => x.id === v.track);
    if (!t) { backBar(); return; }
    if (!current || current.id !== t.id) { pendingResume = v; go(t.id); return; }
    startNav(t, v, v.back);
  }
  let pendingResume = null;

  // Blue "▶ Back to Navigate" bar on every page while a Navigate is paused (Chu 11/21).
  const bar = document.createElement("button");
  bar.type = "button"; bar.className = "navbackbar"; bar.hidden = true;
  bar.onclick = () => resumeNav();
  document.body.appendChild(bar);
  function backBar() {
    const v = navState(), t = v && v.paused && !nav && tracks.find(x => x.id === v.track);
    bar.hidden = !t; document.body.classList.toggle("hasbackbar", !!t);
    if (t) bar.innerHTML = `▶ Back to Navigate <small>${v.back ? "↩ riding back · " : ""}${esc(t.id)} · ${esc(t.name)}</small>`;
  }

  // ■ NAV (Chu 11/26): a tap no longer stops at once (a tap by mistake ended the ride); it asks:
  // ■ Stop Navigate · ↩ Ride back the way I came (or ▶ Ride forward again) · ✕ Cancel (Chu: Stop first).
  function navChoice() {
    if (!nav || !navTrack) return;
    mbox.innerHTML = `<button class="rs-x" type="button" aria-label="Close">✕</button><h2>Navigate</h2>
      <button class="rs-b s mchoice navend" data-n="stop" type="button"><i>■</i><span>Stop Navigate<small>back to the track page</small></span></button>
      <button class="rs-b s mchoice navturn" data-n="turn" type="button"><i>${navBack ? "▶" : "↩"}</i><span>${navBack ? "Ride forward again" : "Ride back the way I came"}<small>${navBack ? "the track the normal way, from here" : "the same track turned around, from here to the start"}</small></span></button>
      <button class="rs-b s mchoice" data-n="cancel" type="button"><i>✕</i><span>Cancel<small>keep going</small></span></button>`;
    menu.hidden = false;
    mbox.querySelector(".rs-x").onclick = closeMenu;
    mbox.querySelector("[data-n=cancel]").onclick = closeMenu;
    mbox.querySelector("[data-n=stop]").onclick = () => { closeMenu(); if (nav) nav.end(); };
    mbox.querySelector("[data-n=turn]").onclick = () => {
      closeMenu();
      const t = navTrack, back = !navBack, ll = here();
      let restore = null;
      if (ll) {
        const nt = back ? reversedTrack(t) : t, n = nearestOnLine(nt.line, [ll.lat, ll.lng]);
        if (n.dist <= 200) restore = { track: t.id, i: n.i, km: kmAlong(nt)(n), joined: true, warnAt: 0 };
      }
      nav.stop(); nav = null;
      startNav(t, restore, back);
      cnxToast(back ? "↩ Riding back to the start" : "▶ Riding forward again", 3000);
    };
  }

  // 🗂 Map type inside ☰ while navigating (Chu 11/27): the layers corner button is hidden in Navigate (style.css)
  const mapLayers = () => ((map.cnxLayersCtl && map.cnxLayersCtl._layers) || []).filter(l => !l.overlay);
  const mapName = n => document.documentElement.classList.contains("f1lay") && n === "Paper hills" ? "Track" : n;  // F2 (Chu 17 Dec): Paper hills is called "Track" in this menu
  const mapTypeNow = () => { const on = mapLayers().find(l => map.hasLayer(l.layer)); return on ? mapName(on.name) : ""; };
  function mapTypes() {
    // F2 (Chu 17 Dec): only Track (= Paper hills), Streets, Satellite here. Topo and the saved offline map stay on the map
    // (no signal still switches to the saved map by itself); one of them shows here only while it's the one in use.
    const keep = l => !document.documentElement.classList.contains("f1lay") || !/^(Topo|Saved map)/.test(l.name) || map.hasLayer(l.layer);
    // same order and pictures as the map-type picker on the track page: Streets, Satellite, Track
    const f1 = document.documentElement.classList.contains("f1lay"), PIC = { "Streets": "streets", "Satellite": "sat", "Paper hills": "paper" };
    const rank = l => f1 ? ({ "Streets": 1, "Satellite": 2, "Paper hills": 3 }[l.name] || 4) : 0;
    const rows = mapLayers().map((l, k) => [l, k]).filter(([l]) => keep(l)).sort((a, b) => rank(a[0]) - rank(b[0])).map(([l, k]) =>
      `<button class="rs-b s mchoice" data-k="${k}" type="button"><i>${map.hasLayer(l.layer) ? "✓" : ""}</i>${f1 && PIC[l.name] ? `<img class="mpic" src="img/f1/lay-${PIC[l.name]}.webp" alt="">` : ""}<span>${esc(mapName(l.name))}</span></button>`).join("");
    mbox.innerHTML = `<button class="rs-x" type="button" aria-label="Close">✕</button><h2>🗂 Map type</h2>${rows}`;
    mbox.querySelector(".rs-x").onclick = closeMenu;
    mbox.querySelectorAll("[data-k]").forEach(b => b.onclick = () => {
      const pick = mapLayers()[+b.dataset.k];
      map.cnxPicked(() => {  // the rider's pick: remembered on the phone (common.js), the offline auto-switch leaves it alone
        mapLayers().forEach(l => { if (l !== pick && map.hasLayer(l.layer)) map.removeLayer(l.layer); });
        if (!map.hasLayer(pick.layer)) map.addLayer(pick.layer);
        map.fire("baselayerchange", { layer: pick.layer, name: pick.name });
      });
      closeMenu();
    });
  }

  // ☰ Menu in Navigate (Chu 11/21, in his order). Navigate keeps running behind every row.
  const menu = document.createElement("div");
  menu.className = "ridesheet navmenusheet"; menu.hidden = true;
  menu.innerHTML = `<div class="rs-dim"></div><div class="rs-box"></div>`;
  document.body.appendChild(menu);
  const mbox = menu.querySelector(".rs-box");
  const closeMenu = () => { menu.hidden = true; mbox.innerHTML = ""; };
  menu.querySelector(".rs-dim").onclick = closeMenu;
  const here = () => (map.cnxLocate && map.cnxLocate.where && map.cnxLocate.where()) || youAt;
  const camIn = document.createElement("input");
  // no "capture": the phone then offers both Take Photo and Photo Library (Chu 11/28: he couldn't pick from the library);
  // kept on the page but invisible, not display:none, which an iPhone may refuse to open
  camIn.type = "file"; camIn.accept = "image/*"; camIn.className = "vh-file"; camIn.setAttribute("aria-hidden", "true"); camIn.tabIndex = -1;
  document.body.appendChild(camIn);
  const gpxIn = document.createElement("input");
  gpxIn.type = "file"; gpxIn.accept = ".gpx,application/gpx+xml"; gpxIn.hidden = true;
  document.body.appendChild(gpxIn);
  const shareFile = async (blob, name) => {
    const file = new File([blob], name, { type: "application/gpx+xml" });
    try { if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file] }); return; } } catch (e) { if (e.name === "AbortError") return; }
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  };
  // ---- 📝 Riders' reports: "How was the track?" (Chu 11/28) ----
  // Stored in Firebase trailnews/<track>; read with a plain web address (no sign-in, no download), kept on the phone
  // so the track page and Navigate show them with no signal. Shown 14 days, newest first, above ▶ Navigate; a
  // "Closed at km" warns in Navigate from 2 km before. Posting with no signal waits in the phone (cnx-tn-out).
  const TN_DAYS = 14, TN_KIND = { good: "👍 Good", muddy: "🟤 Muddy", closed: "🚧 Closed", other: "✏️" };
  const tnCache = id => { try { return JSON.parse(localStorage.getItem("cnx-tn-" + id) || "[]"); } catch (e) { return []; } };
  const tnFresh = list => list.filter(x => Date.now() - x.t < TN_DAYS * 864e5).sort((a, b) => b.t - a.t);
  const tnLoad = async id => {
    try {
      const since = Date.now() - TN_DAYS * 864e5;
      const r = await fetch(cnxDbUrl(`trailnews/${encodeURIComponent(id)}`) + `?orderBy=%22t%22&startAt=${since}`, { cache: "no-store" });
      if (!r.ok) return tnFresh(tnCache(id));
      const list = tnFresh(Object.values((await r.json()) || {}));
      try { localStorage.setItem("cnx-tn-" + id, JSON.stringify(list)); } catch (e) {}
      return list;
    } catch (e) { return tnFresh(tnCache(id)); }
  };
  // By the calendar, not 24-hour blocks (Chu 12/12: a note from yesterday afternoon must not still say "today"):
  // today, yesterday, then the date ("10 Dec").
  const ago = t => {
    const day = x => { const d = new Date(x); return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5; };
    const n = day(Date.now()) - day(t);
    return n <= 0 ? "today" : n === 1 ? "yesterday" : new Date(t).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
  };
  const tnLine = x => x.k === "closed" ? `🚧 Closed${x.km != null ? " at km " + x.km : ""}` : x.k === "other" ? `✏️ ${esc(x.txt || "")}` : TN_KIND[x.k] || "";
  const tnShow = (t, list) => {
    const el = document.getElementById("tnNews"); if (!el || !current || current.id !== t.id) return;
    t.news = list;
    el.hidden = !list.length;
    el.innerHTML = list.length ? `<p class="tn-head">Riders' reports · last ${TN_DAYS} days</p>` + list.slice(0, 4).map(x =>
      `<div class="${x.k === "closed" ? "closed" : ""}"><span>${tnLine(x)}</span><small>${esc(x.n)} · ${ago(x.t)}</small></div>`).join("") : "";
  };
  // The newest report (last 14 days) also sits on the track's card in the list: what, who, when (Chu 12/12:
  // "latest update, who wrote it, and what did he say").
  function cardNews() {
    document.querySelectorAll(".card-news[data-news]").forEach(el => {
      const id = el.dataset.news;
      const put = list => {
        const x = list[0]; el.hidden = !x; if (!x) return;
        el.className = "card-news" + (x.k === "closed" ? " closed" : "");
        el.innerHTML = `<span>${tnLine(x)}</span> <small>Rider's note · ${esc(x.n)} · ${ago(x.t)}</small>`;
      };
      put(tnFresh(tnCache(id))); tnLoad(id).then(put);
    });
  }
  const tnOut = { get: () => { try { return JSON.parse(localStorage.getItem("cnx-tn-out") || "[]"); } catch (e) { return []; } },
    set: v => { try { v.length ? localStorage.setItem("cnx-tn-out", JSON.stringify(v)) : localStorage.removeItem("cnx-tn-out"); } catch (e) {} } };
  const tnSend = async (id, rep) => {
    const f = await Promise.race([cnxFire(), new Promise((_, no) => setTimeout(() => no(new Error("slow")), 8000))]);
    const at = rep.at || Date.now();
    const data = { ...rep, uid: f.uid, t: at > Date.now() - 60000 ? f.D.serverTimestamp() : at };
    delete data.at;
    if (/[?&]cnxtest\b/.test(location.search)) data.test = true;  // automatic tests: marked, never real news
    await Promise.race([f.D.set(f.D.push(f.r(`trailnews/${id}`)), data), new Promise((_, no) => setTimeout(() => no(new Error("slow")), 8000))]);
    const mine = { ...rep, t: at }; delete mine.at;
    try { localStorage.setItem("cnx-tn-" + id, JSON.stringify(tnFresh([mine, ...tnCache(id)]))); } catch (e) {}
  };
  const tnPost = async (id, rep) => {
    const item = { id, rep: { ...rep, at: Date.now() } };
    try { await tnSend(id, item.rep); return "posted"; }
    catch (e) { tnOut.set([...tnOut.get(), item]); throw e; }
  };
  const tnFlush = async () => {
    const q = tnOut.get(); if (!q.length || navigator.onLine === false) return;
    const left = [];
    for (const it of q) { try { await tnSend(it.id, it.rep); } catch (e) { left.push(it); } }
    tnOut.set(left);
  };
  window.addEventListener("online", tnFlush); setTimeout(tnFlush, 4000);

  // ---- 🏠 Send home a link (Chu 11/28) ----
  // Live: ☰ → Send home a live link (during Navigate). The phone makes a long random link (only who has it can open
  // it), copies it and opens the share window. While Navigate runs it sends where you are about once a minute
  // (when there's signal) to Firebase home/<id>; the family page (home/?id=…) shows the dot, km, arrival time.
  // ■ Stop NAV ends it: their page says "Ride ended ✓" with the ride drawn, and nothing more is sent.
  // After a ride (step 3 of the end window): the same page, sent once, already ended.
  const HOME_MS = 60000;
  // Chu 11/29: live link HIDDEN for now — a web page only gets GPS while it's on screen, so switching to Google Maps
  // (or the drive home) stops it. Built and tested; open the site with ?homelive to try it. Step 3 (finished ride) stays.
  // Chu 12/19: in the Android app it's ON: the app's own GPS keeps going with Google Maps in front or the screen off.
  const HOME_LIVE = /[?&]homelive\b/.test(location.search) || !!window.CNXApp;
  const HOME_GOING_MS = 6 * 3600e3;  // 🏠 on the way home: stops by itself after 6 h if "I'm home" is never tapped
  const homeStore = { get: () => { try { return JSON.parse(localStorage.getItem("cnx-home") || "null"); } catch (e) { return null; } },
    set: v => { try { v ? localStorage.setItem("cnx-home", JSON.stringify(v)) : localStorage.removeItem("cnx-home"); } catch (e) {} } };
  let homeT = null, homeChip = null, homeWasLive = false;
  const newId = () => { const a = new Uint8Array(15); crypto.getRandomValues(a); return [...a].map(b => "abcdefghijkmnpqrstuvwxyz23456789"[b % 32]).join("") + "x"; };
  const homeUrl = id => new URL(`home/?id=${id}`, location.href.split("#")[0].replace(/\?.*$/, "")).href;
  const thin = (line, max) => { const st = Math.max(1, Math.ceil(line.length / max)); const o = line.filter((_, j) => j % st === 0); if (line.length) o.push(line[line.length - 1]);
    return o.map(p => [+p[0].toFixed(5), +p[1].toFixed(5)]); };
  const homeWrite = async (id, data) => {
    const f = await Promise.race([cnxFire(), new Promise((_, no) => setTimeout(() => no(new Error("slow")), 8000))]);
    const row = { ...data, uid: f.uid, t: f.D.serverTimestamp() };
    if (/[?&]cnxtest\b/.test(location.search)) row.test = true;
    await Promise.race([f.D.update(f.r(`home/${id}`), row), new Promise((_, no) => setTimeout(() => no(new Error("slow")), 8000))]);
  };
  let homeBat = null; if (navigator.getBattery) navigator.getBattery().then(b => { homeBat = b; }).catch(() => {});
  const homeNow = () => {
    const ll = here(), info = nav && nav.info ? nav.info() : {};
    return { ...(ll ? { lat: +ll.lat.toFixed(5), lng: +ll.lng.toFixed(5) } : {}), ...(nav ? { done: info.km != null ? +info.km.toFixed(2) : null,
      arr: info.arrive || null, on: !!info.onTrack } : {}), ...(homeBat && homeBat.level != null ? { bat: Math.round(homeBat.level * 100) } : {}) };
  };
  const homeTick = () => { const h = homeStore.get(); if (!h || (!nav && !h.going)) return;
    if (h.going && Date.now() - h.going > HOME_GOING_MS) return imHome();
    homeWrite(h.id, homeNow()).catch(() => {}); };
  // 🏠 On the way home (Chu 12/19, app only): ■ Stop NAV ends the ride but home keeps following until "I'm home ✓".
  // Location stays on, so the app's GPS (and its "using GPS" notification) keeps going with Google Maps in front.
  let goingBar = null;
  const goingShow = on => {
    if (!on) { if (goingBar) { goingBar.remove(); goingBar = null; } return; }
    if (goingBar && goingBar.isConnected) return;
    goingBar = document.createElement("div"); goingBar.className = "homegoing";
    goingBar.innerHTML = `<span><i class="dot"></i>🏠 Home is following you</span><button type="button">I'm home ✓</button>`;
    goingBar.querySelector("button").onclick = imHome; document.body.appendChild(goingBar);
  };
  const homeGoing = h => {
    if (!h.going) { h.going = Date.now(); h.done = homeNow().done ?? null; }  // km ridden on the track, kept for their page
    homeStore.set(h); homeWasLive = "going";
    clearInterval(homeT); homeT = setInterval(homeTick, HOME_MS); goingShow(true);
    map.cnxLocate && map.cnxLocate.on();
    homeWrite(h.id, { ...homeNow(), going: "home", done: h.done ?? null, arr: null, on: null }).catch(() => {});
  };
  const imHome = () => {
    const h = homeStore.get(); clearInterval(homeT); homeT = null; goingShow(false); homeWasLive = false;
    if (!h) return; homeStore.set(null);
    homeWrite(h.id, { ...homeNow(), ended: Date.now(), home: true, ...(h.done != null ? { done: h.done } : {}) }).catch(() => {});
    cnxToast("🏠 Home ✓<small>Sharing stopped</small>", 3000);
  };
  { const h = homeStore.get(); if (h && h.going) setTimeout(() => homeGoing(h), 300); }  // the app was closed on the way home: carry on
  const homeChipShow = on => {
    if (!on) { if (homeChip) { homeChip.remove(); homeChip = null; } return; }
    const ui = document.querySelector(".navui"); if (!ui || (homeChip && homeChip.isConnected)) return;
    homeChip = document.createElement("button"); homeChip.type = "button"; homeChip.className = "homechip";
    homeChip.innerHTML = `<i class="dot"></i>🏠<span>Home</span>`; homeChip.setAttribute("aria-label", "Home is following");
    homeChip.onclick = () => homeSheet(); ui.appendChild(homeChip);
  };
  const homeLiveStart = async () => {
    const t = navTrack; if (!t || !nav) return cnxToast("Start ▶ Navigate first", 3000);
    let h = homeStore.get();
    if (!h || h.track !== t.id) {
      h = { id: newId(), track: t.id, start: Date.now() };
      try { await homeWrite(h.id, { n: cnxName.get(), track: t.id, tn: t.name, km: t.km, start: h.start, ended: null, line: null, ...homeNow() }); }
      catch (e) { return cnxToast("📵 No signal<small>Try again when you have signal</small>", 4000); }
      homeStore.set(h);
    }
    homeWasLive = true;
    clearInterval(homeT); homeT = setInterval(homeTick, HOME_MS); homeChipShow(true);
    await cnxShareLink(`🏠 ${cnxName.get()} is riding ${t.name}: see where I am`, homeUrl(h.id));
  };
  const homeLiveEnd = async (line, ok = true) => {
    const h = homeStore.get(); clearInterval(homeT); homeT = null; homeChipShow(false);
    if (!h) return;
    homeStore.set(null);
    if (ok) await homeWrite(h.id, { ...homeNow(), ended: Date.now(), line: thin(line || [], 300) }).catch(() => {});
  };
  // ask for the name first (the family page says "<name> is riding")
  const homeAsk = () => {
    if (cnxName.get()) return homeLiveStart();
    mbox.innerHTML = `<button class="rs-x" type="button" aria-label="Close">✕</button><h2>🏠 Send home a live link</h2>
      <label class="rs-l">Your first name</label><input class="rs-name" maxlength="16" autocomplete="given-name" placeholder="e.g. Ben">
      <button class="rs-b homego" type="button">Make the link</button>`;
    menu.hidden = false; mbox.querySelector(".rs-x").onclick = closeMenu;
    mbox.querySelector(".homego").onclick = () => { const v = mbox.querySelector(".rs-name").value.trim(); if (!v) return; cnxName.set(v.slice(0, 16)); closeMenu(); homeLiveStart(); };
  };
  const homeSheet = () => {
    const h = homeStore.get(); if (!h) return;
    mbox.innerHTML = `<button class="rs-x" type="button" aria-label="Close">✕</button><h2>🏠 Home is following</h2>
      <p class="rs-small" style="text-align:left">Your spot goes to their page about once a minute while you have signal. ${window.CNXApp ? "After ■ Stop NAV it keeps going until you tap I'm home ✓." : "It stops by itself when you stop NAV."}</p>
      <button class="rs-b homeagain" type="button">Send the link again</button><button class="rs-b s homestop" type="button">Stop sharing now</button>`;
    menu.hidden = false; mbox.querySelector(".rs-x").onclick = closeMenu;
    mbox.querySelector(".homeagain").onclick = () => { closeMenu(); cnxShareLink(`🏠 ${cnxName.get()} is riding: see where I am`, homeUrl(h.id)); };
    mbox.querySelector(".homestop").onclick = () => { closeMenu(); homeLiveEnd([], true); homeWasLive = false; cnxToast("Sharing stopped", 2500); };
  };
  // the end window's steps 2-3 (common.js openSheet)
  let endTrack = null;
  map.cnxEnd = {
    track: () => { const e = endTrack; endTrack = null; return e && Date.now() - e.at < 15000 ? e : null; },  // only the ride that just stopped
    post: tnPost,
    liveOn: () => { const w = homeWasLive; homeWasLive = false; return w; },
    imHome: () => imHome(),
    home: async done => {
      const id = newId();
      await homeWrite(id, { n: cnxName.get(), ...(done.track ? { track: done.track.id, tn: done.track.name } : {}), km: +done.km.toFixed(1),
        start: done.start, ended: done.end, done: +done.km.toFixed(2), line: thin(done.line, 300) });
      return { url: homeUrl(id) };
    },
  };

  function openMenu() {
    const t = current;
    mbox.innerHTML = `<button class="rs-x" type="button" aria-label="Close">✕</button><h2>☰ Menu</h2>
      <button class="mrow" data-m="page" type="button"><i>⬅</i><span>Back to track page<small>Navigate keeps running</small></span></button>
      ${nav && !(t && t.mine) ? `<button class="mrow" data-m="rep" type="button"><i>📝</i><span>Report a change<small>sign, closed trail, paved… Navigate keeps running</small></span></button>` : ""}
      ${nav && HOME_LIVE ? `<button class="mrow" data-m="home" type="button"><i>🏠</i><span>${homeStore.get() ? "Home is following" : "Send home a live link"}<small>${homeStore.get() ? "send the link again, or stop sharing" : (window.CNXApp ? "family see where you are until you're home" : "family see where you are until you stop NAV")}</small></span></button>` : ""}
      <button class="mrow" data-m="map" type="button"><i>🗂</i><span>Map type<small>${esc(mapTypeNow())}</small></span></button>
      <button class="mrow" data-m="gpx" type="button"><i>📤</i><span>Share GPX</span></button>
      <button class="mrow" data-m="loc" type="button"><i>📍</i><span>Send my location</span></button>
      <p class="rs-small">Navigate keeps running. Come back here when done.</p>`;
    menu.hidden = false;
    mbox.querySelector(".rs-x").onclick = closeMenu;
    mbox.querySelector("[data-m=page]").onclick = () => { closeMenu(); const tt = current; pauseNav(); if (tt) showTrack(tt); backBar(); };
    mbox.querySelector("[data-m=map]").onclick = () => mapTypes();
    const hm = mbox.querySelector("[data-m=home]"); if (hm) hm.onclick = () => { if (homeStore.get()) homeSheet(); else { closeMenu(); homeAsk(); } };
    const rep = mbox.querySelector("[data-m=rep]"); if (rep) rep.onclick = () => navReport();
    mbox.querySelector("[data-m=loc]").onclick = async () => {
      closeMenu(); const ll = here();
      if (!ll) return cnxToast("Waiting for GPS…", 3000);
      const url = `https://www.google.com/maps?q=${ll.lat.toFixed(6)},${ll.lng.toFixed(6)}`;
      try { if (navigator.share) return await navigator.share({ title: "My location", text: "📍 I'm here:", url }); } catch (e) { if (e.name === "AbortError") return; }
      try { await navigator.clipboard.writeText(`📍 I'm here: ${url}`); cnxToast("Location copied. Paste it in the chat.", 4000); } catch (e) { cnxToast(url, 8000); }
    };
    mbox.querySelector("[data-m=gpx]").onclick = () => {
      const rec = map.cnxRecord && map.cnxRecord.gpx();
      mbox.innerHTML = `<button class="rs-x" type="button" aria-label="Close">✕</button><h2>📤 Share GPX</h2>
        <button class="rs-b s mchoice" data-g="rec" type="button" ${rec ? "" : "disabled"}><i>⏺</i><span>My ride so far<small>${rec ? "recording keeps going" : "nothing recorded yet: tap ⏺ on the map"}</small></span></button>
        ${t ? `<button class="rs-b s mchoice" data-g="trk" type="button"><i>🛤</i><span>This track (${t.mine ? "🔒" : esc(t.id)})<small>for a friend to load</small></span></button>` : ""}
        <button class="rs-b s mchoice" data-g="file" type="button"><i>📂</i><span>From my phone<small>pick any GPX file</small></span></button>
        <p class="rs-small">Then: WhatsApp · Messenger · LINE · AirDrop · Files</p>`;
      mbox.querySelector(".rs-x").onclick = closeMenu;
      const r = mbox.querySelector("[data-g=rec]"); if (r && rec) r.onclick = () => { closeMenu(); shareFile(new Blob([rec.text], { type: "application/gpx+xml" }), rec.file); };
      const k = mbox.querySelector("[data-g=trk]"); if (k) k.onclick = async () => {
        closeMenu();
        try { const b = t.mine ? new Blob([await CNXMy.gpx(t.id)], { type: "application/gpx+xml" }) : await (await fetch(`gpx/${encodeURIComponent(t.file)}`)).blob(); shareFile(b, t.file); } catch (e) { cnxToast("Couldn't open the track file", 4000); }
      };
      mbox.querySelector("[data-g=file]").onclick = () => { closeMenu(); gpxIn.value = ""; gpxIn.click(); };
    };
  }
  gpxIn.onchange = () => { const f = gpxIn.files && gpxIn.files[0]; if (f) shareFile(f, f.name); };
  // 📷 Camera: the photo goes straight into this track's report, the spot marked where you're standing.
  camIn.onchange = () => {
    const f = camIn.files && camIn.files[0], t = current; if (!f || !t) return;
    if (t.mine) return cnxToast("Reports are for the site's tracks", 3000);
    if (nav) return navReport(f);  // while riding: the report sheet over Navigate, photo already in it
    pauseNav(); showTrack(t);
    setTimeout(() => {
      const box = $("sendbox"); if (!box) return;
      box.open = true;
      const ph = $("sendForm").querySelector("input[name=photo]");
      try { const dt = new DataTransfer(); dt.items.add(f); ph.files = dt.files; ph.dispatchEvent(new Event("change")); } catch (e) {}
      setTimeout(() => { if ($("spotGps")) $("spotGps").click(); box.scrollIntoView({ behavior: "smooth", block: "start" }); }, 350);
    }, 300);
  };

  // 📝 Report while riding (Chu 11/28): from ☰ or 📷 during Navigate, a sheet over the map; Navigate keeps running and the
  // map shrinks to the top third so the form has room (and the keyboard doesn't cover it all). The spot = where you are.
  // Name remembered from last time. Sends like the track page form: kept in the phone first, sent when there's signal.
  const REP_KINDS = [["🚫", 'New "no off-road" sign'], ["🛣", "Now paved"], ["⛔", "Trail blocked or closed"], ["↪", "Better line or reroute"], ["✓", "Track is fine, just confirming"], ["✎", "Other"]];
  let repSheet = null;
  function navReport(photo) {
    closeMenu();
    const t = navTrack || current; if (!t) return;
    if (t.mine) return cnxToast("Reports are for the site's tracks<small>Your own tracks stay on this phone</small>", 3500);
    if (repSheet) repSheet.remove();
    let name = ""; try { name = localStorage.getItem("cnx-repname") || ""; } catch (e) {}
    const s = repSheet = document.createElement("div"); s.className = "navrep"; s.setAttribute("role", "dialog"); s.setAttribute("aria-label", "Report a change");
    s.innerHTML = `<div class="nr-head"><b>📝 Report a change</b><span class="nr-where">📍 Finding you…</span><button type="button" class="nr-x" aria-label="Close">✕</button></div>
      <div class="nr-kinds">${REP_KINDS.map(([i, k], n) => `<button type="button" class="nr-kind" data-k="${n}"><i>${i}</i>${esc(k)}</button>`).join("")}</div>
      <textarea class="nr-note" rows="2" maxlength="4000" placeholder="What you saw (optional)"></textarea>
      <div class="nr-photo"><label class="nr-pbtn"><input type="file" accept="image/*" class="vh-file"><span>📷 Add a photo</span></label><img alt="" hidden><button type="button" class="nr-pdel" hidden>Remove</button></div>
      <input class="nr-name" maxlength="80" autocomplete="name" placeholder="Your name" value="${esc(name)}">
      <button type="button" class="nr-send">Send</button><p class="nr-msg" role="status"></p>`;
    document.body.appendChild(s); document.body.classList.add("reporting");
    wrap.style.height = "34svh"; setTimeout(() => map.invalidateSize(), 50);
    const q = c => s.querySelector(c), img = q(".nr-photo img"), pin = q(".nr-photo input"), del = q(".nr-pdel"), msg = q(".nr-msg");
    let kind = null, pic = photo || null, spot = null;
    const where = () => {
      const ll = here(); if (!ll) return;
      const n = nearestOnLine(t.line, [ll.lat, ll.lng]), km = kmAlong(t)(n);
      spot = { lat: +ll.lat.toFixed(6), lon: +ll.lng.toFixed(6), km: +km.toFixed(1), off: Math.round(n.dist) };
      q(".nr-where").textContent = `📍 km ${spot.km}${spot.off > 50 ? ` · ${spot.off} m off the track` : ""} · where you are`;
    };
    where(); const whereT = setInterval(where, 5000);
    const showPic = () => {
      img.hidden = del.hidden = !pic; q(".nr-pbtn span").textContent = pic ? "📷 Change photo" : "📷 Add a photo";
      if (img.src) URL.revokeObjectURL(img.src); img.src = pic ? URL.createObjectURL(pic) : "";
    };
    showPic();
    pin.onchange = () => { if (pin.files && pin.files[0]) { pic = pin.files[0]; showPic(); } };
    del.onclick = () => { pic = null; pin.value = ""; showPic(); };
    s.querySelectorAll(".nr-kind").forEach(b => b.onclick = () => { kind = REP_KINDS[+b.dataset.k][1]; s.querySelectorAll(".nr-kind").forEach(x => x.classList.toggle("on", x === b)); });
    const close = () => {
      clearInterval(whereT); if (img.src) URL.revokeObjectURL(img.src); s.remove(); repSheet = null;
      document.body.classList.remove("reporting"); wrap.style.height = nav && phone.matches ? "100svh" : ""; setTimeout(() => map.invalidateSize(), 50);
    };
    q(".nr-x").onclick = close;
    q(".nr-send").onclick = async () => {
      const nm = q(".nr-name").value.trim(), note = q(".nr-note").value.trim();
      msg.className = "nr-msg warn";
      if (!kind) return (msg.textContent = "Tap what changed first.");
      if (!nm) { q(".nr-name").focus(); return (msg.textContent = "Please add your name."); }
      if (!spot) return (msg.textContent = "Waiting for GPS. Try again in a moment.");
      try { localStorage.setItem("cnx-repname", nm); } catch (e) {}
      q(".nr-send").disabled = true; msg.className = "nr-msg"; msg.textContent = "Sending…";
      let payload;
      try {
        payload = { rid: Date.now().toString(36) + Math.random().toString(36).slice(2, 7), at: new Date().toISOString(),
          track: `${t.id} ${t.name}`, trackId: t.id, name: nm, contact: "", kind, note, website: "", spot, gpx: null,
          photo: pic ? await shrinkPhoto(pic) : null, from: "navigate" };
      } catch (e) { q(".nr-send").disabled = false; msg.className = "nr-msg warn"; return (msg.textContent = "Couldn't read that photo. Try another one."); }
      const r = await queueReport(payload);
      if (r === "fail") { q(".nr-send").disabled = false; msg.className = "nr-msg warn"; return (msg.textContent = "Couldn't send. Try again where there's signal."); }
      close(); cnxToast(r === "sent" ? "✓ Report sent. Thank you!" : "📤 Saved<small>Sends when there's signal.</small>", 4000);
    };
  }
  // keep it in the phone, then send; "sent" | "saved" (sends later by itself) | "fail"
  async function queueReport(payload) {
    const kept = await outbox.put(payload).then(() => true).catch(() => false);
    if (navigator.onLine === false && kept) { outboxBadge(); return "saved"; }
    const sending = postReport(payload).then(async () => { await outbox.del(payload.rid).catch(() => {}); return "sent"; }, () => "fail");
    const first = await Promise.race([sending, new Promise(r => setTimeout(r, 3000, "slow"))]);
    if (first === "sent") { outboxBadge(); return "sent"; }
    if (!kept) return (first === "slow" ? await sending : first);
    outboxBadge(); sending.then(r => { if (r === "sent") { cnxToast("✓ Report sent", 3000); outboxBadge(); } });
    return "saved";
  }

  // Android Back (Chu 11/21: one tap and the whole ride was gone): while Navigate or 🚶 Walk runs, a spare step in
  // the history takes the first Back and the page stays; leaving the site asks "Leave site?" (Android Chrome);
  // and if someone leaves anyway, coming back brings Navigate, Walk, the ride and the recording back.
  const busy = () => !!nav || !!map.cnxWalking;
  function armBack() {
    if (!busy() || document.body.classList.contains("rainlocked")) return;
    if (history.state && history.state.cnxTrap) return;
    try { history.pushState({ cnxTrap: 1 }, ""); } catch (e) {}
  }
  document.addEventListener("click", armBack, true);
  map.on("walkchange", armBack);
  window.addEventListener("popstate", e => {
    if (document.body.classList.contains("rainlocked")) return;  // the lock has its own Back
    if (e.state && (e.state.cnxTrap || e.state.cnxLock)) return;
    if (!busy() || location.hash.slice(1) !== (current ? current.id : location.hash.slice(1))) return;
    try { history.pushState({ cnxTrap: 1 }, ""); } catch (er) {}
    cnxToast(nav ? "To stop, tap ■ NAV" : "To end Walk, tap 🚶", 3000);
  });
  window.addEventListener("beforeunload", e => {
    const rec = map.cnxRecord && map.cnxRecord.isOn();
    if (busy() || rec || (ride && ride.inRide())) { e.preventDefault(); e.returnValue = ""; }
  });

  function showOverview(id) {
    current = null;
    $("map").classList.remove("ontrack");  // park banner back on the overview map
    document.body.classList.remove("trackpage");  // site title and QR button back (phones hide them on a track page)
    setTall(false);
    map.fire("whererefresh");
    const changed = section !== id;
    setSection(id);
    if (changed && window.innerWidth <= 820) window.scrollTo({ top: 0 });
    $("detail").hidden = true;
    $("overview").hidden = false;
    $("profile").hidden = true;
    if (hoverMarker) { hoverMarker.remove(); hoverMarker = null; }
    clearSurface();
    for (const [id, l] of Object.entries(layers)) {
      const look = trackLook(tracks.find(x => x.id === id), 0);
      l.line.setStyle({ opacity: 0.95, weight: 5 });
      l.casing.setStyle({ opacity: look.overOpacity }); l.outer.setStyle({ opacity: look.rim });
      l.start.setOpacity(1); l.start.setZIndexOffset(0);
    }
    fitAll();
  }

  function showTrack(t) {
    loadVoice();  // 🗣 clips ready before ▶ Navigate is tapped, so "Navigation is on." plays at once
    current = t;
    $("map").classList.add("ontrack");  // one track open: hide the park banner (the red stripes stay)
    document.body.classList.add("trackpage");  // phones: no site title bar on a track page, more room for the map
    map.fire("whererefresh");
    if (hoverMarker) { hoverMarker.remove(); hoverMarker = null; }  // left over from the previous track's profile
    setSection(t.category);
    for (const [id, l] of Object.entries(layers)) {
      const on = id === t.id;
      l.line.setStyle({ opacity: on ? 1 : 0.25, weight: on ? 5 : 3 });
      l.casing.setStyle({ opacity: on ? 0.85 : 0 }); l.outer.setStyle({ opacity: on ? trackLook(t, 0).rim : 0 });
      l.start.setOpacity(on ? 1 : 0.3); l.start.setZIndexOffset(on ? 1000 : 0);
    }
    layers[t.id].g.bringToFront();
    clearSurface();
    if (t.surface) {
      layers[t.id].line.setStyle({ opacity: 0 });
      const casings = L.featureGroup(t.surface.pieces.map(p =>
        L.polyline(roundPts(p.line), { color: "#000", weight: 8, opacity: 0.75, interactive: false, lineJoin: "round" })));
      const pieces = L.featureGroup(t.surface.pieces.map(p =>
        L.polyline(roundPts(p.line), { color: surfaceColor[p.cls], weight: 5, opacity: 1, lineJoin: "round", dashArray: p.cls === "unknown" ? "6 6" : null, cls: p.cls })));
      const laterite = L.featureGroup((t.surface.laterite || []).map(line =>  // laterite: dashes over the surface colour
        L.polyline(roundPts(line), { color: LATERITE, weight: 5, opacity: 1, interactive: false, dashArray: "4 8", lineCap: "butt", lineJoin: "round" })));
      surfaceLayer = L.featureGroup([casings, pieces, laterite]).addTo(map);
      // a nested group doesn't keep its drawing order, so stack them explicitly: outline, colour, laterite, start
      pieces.bringToFront();
      laterite.bringToFront();
      surfaceHover(t, pieces);
    }
    if (t.pois.length) {
      poiLayer = L.featureGroup(t.pois.map(p => L.marker([p.lat, p.lon], { icon: poiIcon(p), zIndexOffset: 500 })
        .bindTooltip(`${esc(p.name)} · km ${p.km}${p.kmTo != null ? "–" + p.kmTo : ""}`, { direction: "top", offset: [0, -10] }))).addTo(map);
      // a label opened from the Stops list stays up until its own pin is left; close it when another pin is hovered
      poiLayer.on("mouseover", e => poiLayer.eachLayer(l => { if (l !== e.layer) l.closeTooltip(); }));
    }
    // village names on the paper map stay off this track's stops (★, water…) too
    window.cnxAvoid = Object.assign(window.cnxAvoid || {}, { pois: t.pois.map(p => [p.lat, p.lon]) });
    if (window.F1Map && F1Map.avoid) F1Map.avoid(window.cnxAvoid);

    const h = latest(t);
    const legalIdx = t.fields.findIndex(f => f[0].toLowerCase() === "legal");
    const gmaps = `https://www.google.com/maps/dir/?api=1&destination=${t.start[0]},${t.start[1]}`;
    $("detail").innerHTML = t.mine ? myDetail(t, gmaps) : `
      <button class="back" id="back">← All ${t.category === main.id ? "" : esc(sectionOf(t.category).title) + " "}tracks</button>
      <div class="detail-head">
        <div class="muted small">${t.category !== sections[0].id ? esc(sectionOf(t.category).title) + " · " : ""}Track ${t.id} · ${level(t, true) || `${dots(t.difficulty)} ${t.difficulty ? t.difficulty + "/5" : ""}`}</div>
        <h2>${esc(t.name)}</h2>
        <div class="chips">${t.flags.filter(f => f.kind !== "card").map(f => `<span class="chip ${f.level}">${flagText(f)}</span>`).join("")}</div>
      </div>
      <div class="tn-news" id="tnNews" hidden></div>
      <div class="actions">
        ${CNX_BETA ? `<button class="btn navgo" id="navGo" type="button">▶ Navigate</button><button class="btn ridego" id="rideGo" type="button">👥 Ride together</button>` : ""}
        <a class="btn primary dirgo" href="${gmaps}" target="_blank" rel="noopener">${GMAPS_PIN}Directions to start</a>
        <a class="btn" href="gpx/${encodeURIComponent(t.file)}" download>Download GPX</a>
        <button class="btn" id="qrBtn" type="button">Share</button>
      </div>
      ${site.shareNotice ? `<p class="share small">${esc(site.shareNotice)}</p>` : ""}
      <div class="facts">
        <div class="fact"><span>Distance</span><b>${t.km} km</b></div>
        <div class="fact"><span>Climbing (est.)</span><b>${t.climb != null ? "≈" + t.climb + " m" : "—"}</b></div>
        <div class="fact"><span>Highest</span><b>${t.maxEle != null ? t.maxEle + " m" : "—"}</b></div>
        <div class="fact"><span>Route</span><b>${t.loop ? "Loop" : "One way"}</b></div>
      </div>
      ${t.pois.length ? `<h2 class="section">Stops</h2><ul class="pois">${t.pois.map((p, i) => `
        <li><button class="poirow" data-i="${i}"><i class="poi ${p.kind}">${POI_GLYPH[p.kind] || "★"}</i>${esc(p.name)} <span class="muted">km ${p.km}${p.kmTo != null ? "–" + p.kmTo : ""}</span></button></li>`).join("")}</ul>` : ""}
      <dl class="desc">${t.fields.map((f, i) => `<dt>${esc(f[0])}</dt><dd class="${i === legalIdx ? "legal" : ""}">${esc(f[1])}</dd>`).join("")}</dl>
      ${t.surface ? surfaceKey(t) : ""}
      <h2 class="section">Version history</h2>
      <ul class="history">${[...t.history].reverse().map(v => `
        <li><b>v${v.version}</b> · ${fmtDate(v.date)} · ${esc(v.by)}<br><span class="muted">${esc(v.note)}</span></li>`).join("")}</ul>
      <p class="muted small">Current file: ${esc(t.file)}${h ? ` (v${h.version})` : ""}.
        Notes last changed ${t.notesUpdated ? fmtDate(t.notesUpdated.date) : "—"}.</p>
      ${site.submitUrl ? `<details class="sendbox" id="sendbox">
        <summary>Found a change on this track? Send it to us</summary>
        <form id="sendForm">
          <p class="muted small">New "no off-road" sign, now paved, blocked trail? Mark the spot or send your ride recording.
            We check it and update the track. Nothing goes on the site until we do.</p>
          <div class="spotpick">
            <div class="spotrow"><span>Where is it? <span class="muted">Tap the track on the map</span></span>
              <button type="button" class="btn small" id="spotGps">Use my location</button></div>
            <div id="spotMap"></div>
            <p id="spotInfo" class="small muted">No spot marked yet.</p>
          </div>
          <label>What changed
            <select name="kind">
              <option>New "no off-road" sign</option>
              <option>Now paved</option>
              <option>Trail blocked or closed</option>
              <option>Better line or reroute</option>
              <option>Track is fine, just confirming</option>
              <option>Other</option>
            </select></label>
          <label>Note <span class="muted">(what you saw)</span><textarea name="note" rows="3" maxlength="4000"></textarea></label>
          <label>Your name<input name="name" required maxlength="80" autocomplete="name"></label>
          <label>Contact, so we can ask questions <span class="muted">(optional: email or LINE)</span><input name="contact" maxlength="120"></label>
          <label>Your GPX recording <span class="muted">(optional if you marked the spot)</span><input type="file" name="gpx" accept=".gpx,application/gpx+xml"></label>
          <div class="nr-photo sf-photo"><label class="nr-pbtn"><input type="file" name="photo" accept="image/*" class="vh-file"><span>📷 Add a photo <small>(optional, e.g. the sign)</small></span></label><img alt="" hidden></div>
          <input name="website" tabindex="-1" autocomplete="off" class="trap" aria-hidden="true">
          <button class="btn primary" type="submit">Send to us</button>
          <p id="sendStatus" class="small" role="status"></p>
        </form>
      </details>` : `<p class="muted small">${esc(site.contribute)}</p>`}`;
    $("overview").hidden = true;
    $("detail").hidden = false;
    $("back").onclick = () => go(sectionHash(t.category));
    if (!t.mine) { tnShow(t, tnFresh(tnCache(t.id))); tnLoad(t.id).then(l => tnShow(t, l)); }  // 📝 riders' reports (never asked for a private track)
    if (t.mine) myTools(t);
    if ($("navGo")) $("navGo").onclick = () => { if (!nav) countUse("Navigate", t.id); startNav(t); };
    if ($("rideGo")) $("rideGo").onclick = () => ride && ride.open();
    if ($("sendForm")) setupSendForm(t);
    document.querySelectorAll(".poirow").forEach(b => b.onclick = () => {  // a stop in the list → show it on the map
      const m = poiLayer.getLayers()[+b.dataset.i];
      poiLayer.eachLayer(l => l.closeTooltip());  // one label at a time, not a pile of every stop clicked
      map.setView(m.getLatLng(), Math.max(map.getZoom(), 14));
      m.openTooltip();
      if (window.innerWidth <= 820) window.scrollTo({ top: 0, behavior: "smooth" });
    });
    document.querySelector(".panel").scrollTop = 0;
    if (window.innerWidth <= 820) window.scrollTo({ top: 0 });

    drawProfile(t);
    if (phone.matches) {  // straight to tall with no slide, so the fit below uses the tall size
      tallGap();
      wrap.style.transition = "none";
      wrap.classList.add("tall");
      void wrap.offsetHeight;  // apply the new height now
      wrap.style.transition = "";
    }
    fitTo(L.latLngBounds(t.line), 30);
  }

  // 🔒 A private track's page: like a public one, minus notes, warnings, level, surface, history and reports.
  const myDetail = (t, gmaps) => `
      <button class="back" id="back">← All tracks</button>
      <div class="detail-head">
        <div class="muted small">🔒 Only on this phone</div>
        <h2>${esc(t.name)}</h2>
      </div>
      <div class="actions">
        ${CNX_BETA ? `<button class="btn navgo" id="navGo" type="button">▶ Navigate</button><button class="btn ridego" id="rideGo" type="button">👥 Ride together</button>` : ""}
        <a class="btn primary dirgo" href="${gmaps}" target="_blank" rel="noopener">${GMAPS_PIN}Directions to start</a>
        <button class="btn" id="myGpx" type="button">Share GPX</button>
      </div>
      <div class="facts">
        <div class="fact"><span>Distance</span><b>${t.km} km</b></div>
        <div class="fact"><span>Climbing (est.)</span><b>${t.climb != null ? "≈" + t.climb + " m" : "—"}</b></div>
        <div class="fact"><span>Highest</span><b>${t.maxEle != null ? t.maxEle + " m" : "—"}</b></div>
        <div class="fact"><span>Route</span><b>${t.loop ? "Loop" : "One way"}</b></div>
      </div>
      ${t.pois.length ? `<h2 class="section">Stops</h2><ul class="pois">${t.pois.map((p, i) => `
        <li><button class="poirow" data-i="${i}"><i class="poi ${p.kind}">${POI_GLYPH[p.kind] || "★"}</i>${esc(p.name)} <span class="muted">km ${p.km}</span></button></li>`).join("")}</ul>` : ""}
      <p class="muted small myabout">Your own GPX (${esc(t.file)}), kept only in this browser on this phone. It's not on the site and is never sent anywhere.
        Clearing the browser's data deletes it.${t.profile.length ? "" : " This file has no heights, so there's no climb or height chart."}</p>
      <p class="muted small">👥 Ride together: friends see you on the map. To see this track too, they add the same GPX file on their phone.</p>
      <div class="mytools"><button class="btn" id="myRename" type="button">Rename</button><button class="btn" id="myDelete" type="button">Delete from this phone</button></div>`;
  function myTools(t) {
    $("myGpx").onclick = async () => { const g = await CNXMy.gpx(t.id).catch(() => null); if (g) shareFile(new Blob([g], { type: "application/gpx+xml" }), t.file); };
    $("myRename").onclick = async () => {
      const n = (prompt("New name for this track", t.name) || "").trim(); if (!n || n === t.name) return;
      await CNXMy.rename(t.id, n).catch(() => {}); t.name = n.slice(0, 80);
      layers[t.id].line.setTooltipContent(tipName(t)); section = null; showTrack(t);
    };
    $("myDelete").onclick = async () => {
      // Two taps, no pop-up box (some app/browser views never show confirm boxes): 1st tap arms, 2nd tap deletes.
      const b = $("myDelete");
      if (!b.classList.contains("armed")) { b.classList.add("armed"); b.textContent = "Tap again to delete"; clearTimeout(b._t); b._t = setTimeout(() => { b.classList.remove("armed"); b.textContent = "Delete from this phone"; }, 4000); return; }
      clearTimeout(b._t);
      await CNXMy.remove(t.id).catch(() => {});
      all.removeLayer(layers[t.id].g); delete layers[t.id];
      tracks.splice(tracks.indexOf(t), 1); section = null; go("");
      cnxToast("Deleted from this phone", 2500);
    };
  }
  // + Add my own GPX: several files at once; each becomes a card under "My tracks". Read and saved on the phone only.
  const myIn = document.createElement("input");
  myIn.type = "file"; myIn.multiple = true; myIn.accept = ".gpx,application/gpx+xml,application/octet-stream,text/xml"; myIn.className = "vh-file"; myIn.setAttribute("aria-hidden", "true"); myIn.tabIndex = -1;
  document.body.appendChild(myIn);
  $("addMine").onclick = () => { myIn.value = ""; myIn.click(); };
  myIn.onchange = () => importGpx([...(myIn.files || [])]);
  async function importGpx(files) {
    if (!files.length) return;
    const added = [], bad = []; let dups = 0;
    cnxToast("Adding…", 1500);
    for (const f of files) {
      try {
        const { track: t, dup } = await CNXMy.add(f);
        if (dup) { dups++; added.push(tracks.find(x => x.id === t.id) || t); continue; }
        t.category = main.id; tracks.push(t); addLayers(t, tracks.length - 1); added.push(t);
      } catch (e) { bad.push(e.message || String(e)); }
    }
    section = null;
    if (added.length === 1 && !bad.length) go(added[0].id);
    else { if (current) go(""); else setSection(main.id); }
    if (bad.length) cnxToast(`⚠ Couldn't add ${bad.length} file${bad.length > 1 ? "s" : ""}<small>${esc(bad[0])}</small>`, 6000);
    else if (dups && dups === added.length) cnxToast(dups > 1 ? "Already in My tracks" : "Already in My tracks: opened it", 3000);
    else if (added.length > 1) cnxToast(`✓ ${added.length - dups} track${added.length - dups > 1 ? "s" : ""} added<small>Only on this phone</small>`, 3500);
    else if (added.length) cnxToast("✓ Added<small>Only on this phone</small>", 2500);
  }
  // The Android app (later) can hand a shared .gpx to the page: window.cnxImportGpx(fileName, gpxText)
  window.cnxImportGpx = (name, text) => importGpx([new File([text], name || "shared.gpx", { type: "application/gpx+xml" })]);
  // Turn alerts for tracks added with no signal: worked out once the signal is back
  const fillTurns = () => CNXMy.fillTurns((id, turns) => { const t = tracks.find(x => x.id === id); if (t) t.turns = turns; }).catch(() => {});
  setTimeout(fillTurns, 3000); window.addEventListener("online", fillTurns);

  // ---------- rider updates → emailed to Pavel by the Google Apps Script in apps-script/ ----------

  const readDataUrl = file => new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(r.result);
    r.onerror = () => rej(r.error);
    r.readAsDataURL(file);
  });

  // Phone photos are several MB; shrink to 1600 px JPEG before sending.
  async function shrinkPhoto(file) {
    try {
      const img = await createImageBitmap(file);
      const scale = Math.min(1, 1600 / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * scale);
      c.height = Math.round(img.height * scale);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      return { name: file.name.replace(/\.\w+$/, "") + ".jpg", type: "image/jpeg", data: c.toDataURL("image/jpeg", 0.82) };
    } catch {
      return { name: file.name, type: file.type, data: await readDataUrl(file) };
    }
  }

  // Spot picker: a small map of the track inside the form. A tap (or the phone's GPS) is snapped to
  // the nearest point on the track, so the report says "km 12.4" rather than loose coordinates.
  function setupSendForm(t) {
    const form = $("sendForm");
    const ph = form.querySelector(".sf-photo input"), phImg = form.querySelector(".sf-photo img");  // 📷 show the picked photo
    const phShow = () => { const f = ph.files && ph.files[0]; if (phImg.src) URL.revokeObjectURL(phImg.src);
      phImg.hidden = !f; phImg.src = f ? URL.createObjectURL(f) : ""; form.querySelector(".sf-photo .nr-pbtn span").firstChild.textContent = f ? "📷 Change photo " : "📷 Add a photo "; };
    ph.onchange = phShow; form.addEventListener("reset", () => setTimeout(phShow, 0));
    let spot = null, spotMap = null, pin = null;
    const kmOf = kmAlong(t);

    function setSpot(latlng) {
      const n = nearestOnLine(t.line, [latlng.lat, latlng.lng]);
      const km = kmOf(n);
      spot = { lat: +n.lat.toFixed(6), lon: +n.lon.toFixed(6), km: +km.toFixed(1), off: Math.round(n.dist) };
      if (!pin) pin = L.marker([n.lat, n.lon]).addTo(spotMap);
      else pin.setLatLng([n.lat, n.lon]);
      $("spotInfo").className = "small";
      $("spotInfo").innerHTML = `📍 <b>km ${spot.km}</b>` + (spot.off > 150 ? ` <span class="muted">(nearest point on the track, ${spot.off} m away)</span>` : "");
    }

    $("sendbox").addEventListener("toggle", () => {
      if (!$("sendbox").open) return;
      if (spotMap) { spotMap.invalidateSize(); return; }
      spotMap = baseMap("spotMap", { layersControl: false, locate: false });
      addNoRideZones(spotMap);
      L.polyline(roundPts(t.line), { color: "#000", weight: 7, opacity: 0.5, lineJoin: "round" }).addTo(spotMap);
      L.polyline(roundPts(t.line), { color: t.color, weight: 4, lineJoin: "round" }).addTo(spotMap);
      spotMap.fitBounds(L.latLngBounds(t.line), { padding: [16, 16] });
      spotMap.on("click", e => setSpot(e.latlng));
    });
    $("spotGps").onclick = () => {
      const known = map.cnxLocate && map.cnxLocate.where && map.cnxLocate.where();  // location already on (Navigate): use it, instantly
      if (known) { setSpot(known); spotMap.setView(known, 15); return; }
      if (!navigator.geolocation) { $("spotInfo").textContent = "This phone can't share its location here."; return; }
      $("spotInfo").textContent = "Finding you…";
      navigator.geolocation.getCurrentPosition(
        p => { const ll = L.latLng(p.coords.latitude, p.coords.longitude); setSpot(ll); spotMap.setView(ll, 15); },
        () => { $("spotInfo").textContent = spot ? `Couldn't get your location. Still marked: km ${spot.km}.` : "Couldn't get your location. Tap the map instead."; },
        { enableHighAccuracy: true, timeout: 15000 });
    };
    form.onsubmit = ev => { ev.preventDefault(); sendUpdate(t, form, spot, () => { spot = null; if (pin) { pin.remove(); pin = null; } $("spotInfo").className = "small muted"; $("spotInfo").textContent = "No spot marked yet."; }); };
  }

  // 📤 Reports keep until there's signal (Chu 11/21: one got lost in the hills). Every report is kept in the phone
  // first (IndexedDB "cnx-outbox"), then sent. No answer within 3 s (or no signal at all): "📤 Saved on your phone",
  // the form clears, and it sends by itself when signal comes back (📤 badge on the map until then). Each report
  // carries its own number (rid) so a late double send can be spotted.
  async function sendUpdate(t, form, spot, onSent) {
    const status = $("sendStatus");
    const btn = form.querySelector("button[type=submit]");
    const f = new FormData(form);
    const gpx = f.get("gpx"), photo = f.get("photo");
    const hasGpx = gpx && gpx.size;
    status.style.color = "var(--warn)";
    if (!spot && !hasGpx) { status.textContent = "Mark the spot on the map, or add your GPX."; return; }
    if (hasGpx && gpx.size > 10 * 1024 * 1024) { status.textContent = "GPX over 10 MB. Send a shorter one."; return; }
    btn.disabled = true;
    status.style.color = "";
    status.textContent = "Sending…";
    let payload;
    try {
      payload = {
        rid: Date.now().toString(36) + Math.random().toString(36).slice(2, 7), at: new Date().toISOString(),
        track: `${t.id} ${t.name}`, trackId: t.id,
        name: f.get("name"), contact: f.get("contact"), kind: f.get("kind"), note: f.get("note"),
        website: f.get("website"),
        spot,
        gpx: hasGpx ? { name: gpx.name, type: "application/gpx+xml", data: await readDataUrl(gpx) } : null,
        photo: photo && photo.size ? await shrinkPhoto(photo) : null,
      };
    } catch (e) { btn.disabled = false; status.style.color = "var(--warn)"; status.textContent = "Couldn't read the photo or GPX. Try another file."; return; }
    const kept = await outbox.put(payload).then(() => true).catch(() => false);
    const done = (msg, color) => {
      form.reset(); onSent(); btn.disabled = false;
      status.style.color = color; status.textContent = msg;
      const v = navState(); if (v && v.paused && !nav) setTimeout(resumeNav, 2000);  // reporting from Navigate: back riding
    };
    if (navigator.onLine === false && kept) { done("📤 Saved. Sends when there's signal.", "var(--ok)"); savedNote(); outboxBadge(); return; }
    const sending = postReport(payload).then(async () => { await outbox.del(payload.rid).catch(() => {}); return "sent"; }, () => "fail");
    const first = await Promise.race([sending, new Promise(r => setTimeout(r, 3000, "slow"))]);
    if (first === "sent") { done("Sent. Thanks!", "var(--ok)"); outboxBadge(); return; }
    if (!kept) {  // this phone can't keep it: the old way, say it failed
      const r = first === "slow" ? await sending : first;
      if (r === "sent") return done("Sent. Thanks!", "var(--ok)");
      btn.disabled = false; status.style.color = "var(--warn)"; status.textContent = "Couldn't send. Please try again where there's signal.";
      return;
    }
    done("📤 Saved. Sends when there's signal.", "var(--ok)"); savedNote(); outboxBadge();
    sending.then(r => { if (r === "sent") { cnxToast("✓ Report sent", 3000); outboxBadge(); } });
  }
  const savedNote = () => cnxToast("📤 Saved<small>No signal. Sends when there's signal.</small>", 4000);
  async function postReport(payload) {
    // automatic device tests (?cnxtest): always marked test, so the server sends them to the setup inbox, never to the
    // reviewer (Chu 11/28: a test run's reports reached the real inbox when the offline worker bypassed the test's fake server)
    if (/[?&]cnxtest\b/.test(location.search)) payload = { ...payload, test: true };
    // text/plain keeps this a "simple" request, so the browser skips the CORS preflight Apps Script can't answer
    const r = await fetch(site.submitUrl, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(payload) });
    // a sign-in or error page from Google comes back as HTML
    const out = await r.json().catch(() => ({ ok: false, error: "the server didn't answer properly" }));
    if (!out.ok) throw new Error(out.error || "Failed");
  }
  const outbox = (() => {
    const db = () => new Promise((ok, bad) => { const r = indexedDB.open("cnx-outbox", 1);
      r.onupgradeneeded = () => r.result.createObjectStore("r", { keyPath: "rid" }); r.onsuccess = () => ok(r.result); r.onerror = () => bad(r.error); });
    const run = async (mode, fn) => { const d = await db(); return new Promise((ok, bad) => {
      const tx = d.transaction("r", mode), req = fn(tx.objectStore("r")); tx.oncomplete = () => ok(req && req.result); tx.onerror = () => bad(tx.error); }); };
    return { put: p => run("readwrite", st => st.put(p)), del: id => run("readwrite", st => st.delete(id)), all: () => run("readonly", st => st.getAll()) };
  })();
  const badge = document.createElement("div");
  badge.className = "outboxbadge"; badge.hidden = true; badge.title = "Reports waiting for signal";
  document.querySelector("#map").appendChild(badge);
  async function outboxBadge() {
    const n = (await outbox.all().catch(() => [])).length;
    badge.hidden = !n; badge.textContent = `📤 ${n}`;
  }
  let flushing = false;
  async function outboxFlush() {
    outboxBadge();
    if (flushing || navigator.onLine === false || !site.submitUrl) return;
    flushing = true;
    try {
      for (const p of await outbox.all().catch(() => [])) {
        if (Date.now() - parseInt(p.rid.slice(0, -5), 36) < 4000) { setTimeout(outboxFlush, 4500); continue; }  // the form is still sending this one: look again soon
        try { await postReport(p); await outbox.del(p.rid); cnxToast("✓ Report sent", 3000); } catch (e) { break; }
      }
    } finally { flushing = false; outboxBadge(); }
  }
  window.addEventListener("online", outboxFlush);
  setInterval(outboxFlush, 30000);


  function drawProfile(t) {
    const box = $("profile");
    box.hidden = false;
    const p = t.profile;
    youMark = () => {};
    if (!p.length) {
      box.innerHTML = `<div class="none">No elevation data in this GPX file.</div>`;
      return;
    }
    const W = 1000, H = 128, padT = 8, padB = 18, GUT = 52;  // GUT: px gutter left of the chart for the height scale
    const maxKm = p[p.length - 1][0];
    let lo = Math.min(...p.map(q => q[1])), hi = Math.max(...p.map(q => q[1]));
    // round the scale to a step that gives 2-4 labelled heights
    const yStep = [20, 50, 100, 200, 250, 500, 1000].find(s => (hi - lo) / s <= 4) || 1000;
    lo = Math.floor(lo / yStep) * yStep;
    hi = Math.max(Math.ceil(hi / yStep) * yStep, lo + yStep);
    const yTicks = [];
    for (let v = lo; v <= hi; v += yStep) yTicks.push(v);
    const x = km => (km / maxKm) * W;
    const y = e => padT + (1 - (e - lo) / (hi - lo)) * (H - padT - padB);
    const pts = p.map(q => `${x(q[0]).toFixed(1)},${y(q[1]).toFixed(1)}`).join(" ");
    // paper look: two lower paper layers under the profile, smoothed and pressed toward the base (gpt_F1_track; CSS shows them)
    const base = H - padB, layer = (f, w) => p.map((q, j) => {
      let s = 0, n = 0; for (let k = Math.max(0, j - w); k <= Math.min(p.length - 1, j + w); k++) { s += p[k][1]; n++; }
      return `${x(q[0]).toFixed(1)},${(base - (base - y(s / n)) * f).toFixed(1)}`; }).join(" ");
    const sm = Math.max(1, Math.round(p.length / 120));
    const ticks = [];
    const step = maxKm > 80 ? 20 : maxKm > 30 ? 10 : 5;
    for (let k = step; k < maxKm; k += step) ticks.push(k);
    box.innerHTML = `
      <svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-label="Elevation profile">
        ${yTicks.map(v => `<line x1="0" x2="${W}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)" stroke-width="1" vector-effect="non-scaling-stroke"/>`).join("")}
        <polygon class="pl1" points="0,${H - padB} ${pts} ${W},${H - padB}" fill="${t.color}" fill-opacity="0.22"/>
        <polygon class="pl2" points="0,${base} ${layer(0.68, sm * 2)} ${W},${base}"/>
        <polygon class="pl3" points="0,${base} ${layer(0.36, sm * 4)} ${W},${base}"/>
        <polyline class="pline" points="${pts}" fill="none" stroke="${t.color}" stroke-width="2" vector-effect="non-scaling-stroke"/>
        ${ticks.map(k => `<line x1="${x(k)}" x2="${x(k)}" y1="${H - padB}" y2="${H - padB + 4}" stroke="var(--muted)" vector-effect="non-scaling-stroke"/>`).join("")}
        <line id="cursor" y1="0" y2="${H - padB}" stroke="var(--text)" stroke-width="1" vector-effect="non-scaling-stroke" visibility="hidden"/>
      </svg>
      ${ticks.map(k => `<span class="axis" style="bottom:0;left:calc(${GUT}px + (100% - ${GUT}px) * ${k / maxKm});transform:translateX(-50%)">${k} km</span>`).join("")}
      ${yTicks.map(v => `<span class="axis" style="right:calc(100% - ${GUT - 6}px);top:${(y(v) / H) * 100}%;transform:translateY(-50%)">${v} m</span>`).join("")}
      <div class="tip" hidden></div><div class="pyou" hidden title="You are here"></div>`;
    const svg = box.querySelector("svg"), cur = box.querySelector("#cursor"), tip = box.querySelector(".tip");
    const move = ev => {
      const r = svg.getBoundingClientRect();
      const fx = Math.max(0, Math.min(1, (ev.clientX - r.left) / r.width));
      const km = fx * maxKm;
      let q = p[0];
      for (const s of p) { if (s[0] > km) break; q = s; }
      cur.setAttribute("x1", x(q[0])); cur.setAttribute("x2", x(q[0]));
      cur.setAttribute("visibility", "visible");
      tip.hidden = false;
      tip.textContent = `km ${q[0].toFixed(1)} · ${q[1]} m`;
      tip.style.left = GUT + Math.min(r.width - 120, Math.max(4, fx * r.width - 50)) + "px";
      if (!hoverMarker) hoverMarker = L.circleMarker([q[2], q[3]], { radius: 7, color: "#fff", weight: 2, fillColor: t.color, fillOpacity: 1 }).addTo(map);
      else hoverMarker.setLatLng([q[2], q[3]]);
    };
    const leave = () => {
      cur.setAttribute("visibility", "hidden");
      tip.hidden = true;
      if (hoverMarker) { hoverMarker.remove(); hoverMarker = null; }
    };
    const you = box.querySelector(".pyou");
    youMark = km => {
      if (km == null) { you.hidden = true; return; }
      let q = p[0];
      for (const s of p) { if (s[0] > km) break; q = s; }
      const r = svg.getBoundingClientRect(), b = box.getBoundingClientRect();
      you.style.left = (r.left - b.left + (q[0] / maxKm) * r.width) + "px";
      you.style.top = (r.top - b.top + (y(q[1]) / H) * r.height) + "px";
      you.hidden = false;
    };
    updateYou();
    svg.addEventListener("pointermove", move);
    svg.addEventListener("pointerdown", move);
    svg.addEventListener("pointerleave", leave);
  }

  // 👥 Ride together (ride.js): needs the track page's map, Navigate and the km-along helper.
  const kmCache = {};
  const ride = CNX_BETA && window.CNX_FIREBASE && typeof setupRide === "function" ? setupRide({
    map, current: () => current, navOn: () => !!nav, startNav: () => { if (current) startNav(current); }, count: id => countUse("Ride together", id), beep, unlockSound, say: sayVoice,
    kmAt: (t, ll) => (kmCache[t.id] || (kmCache[t.id] = kmAlong(t)))(nearestOnLine(t.line, ll)),
    loadQr, siteUrl: () => site.siteUrl || location.origin + location.pathname,
  }) : null;
  if (/[?&]cnxtest\b/.test(location.search)) window.__cnx = Object.assign(window.__cnx || {}, { ride });

  function route() {
    pauseNav();
    const id = location.hash.slice(1);
    const t = tracks.find(t => t.id === id);
    if (!t && isMine(id)) cnxToast("🔒 This is a private track<small>It's only on the phone that added it. Ask for the GPX file, then add it under the track list.</small>", 7000);
    if (t) showTrack(t);
    // an unknown or empty section (old #adventure links) falls back to the main page
    else showOverview(tracks.some(t => t.category === id) ? id : main.id);
    if (t && pendingResume && pendingResume.track === t.id) { const v = pendingResume; pendingResume = null; setTimeout(() => startNav(t, v, v.back), 50); }
    backBar();
  }
  window.addEventListener("hashchange", route);
  route();
  // A refresh, a reload by the phone, or coming back after leaving the site: straight back into Navigate.
  { const v = navState(); if (v && !v.paused && !nav) resumeNav(); else backBar(); }
  outboxFlush();

})();
