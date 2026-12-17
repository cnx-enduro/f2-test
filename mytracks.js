// 🔒 My tracks (Chu 12/18): a rider's own GPX files, kept ONLY on this phone. The site is public, so these files are
// never uploaded, never sent anywhere, never in the repo. They live in the phone's own store (IndexedDB "cnx-my").
// Each one is turned into the same shape as a public track (distance, climb, heights, start/end, line, stops, turns),
// worked out here in the browser the same way build.py and tools/turns.py do it for public tracks, so the track page,
// ▶ Navigate, 👥 Ride together and 💾 Save map all work with it. Left out: notes, warnings, levels, surface colours,
// riders' reports (those come from servers or from Pavel's notes).
// The id is made from the track's points ("my-…"), so the same GPX on a friend's phone gets the same id: a 👥 Ride
// together link to a private track opens it for every rider who added the same file.
// The only things fetched for a private track are this site's own offline map pieces (offline/tiles/…), to find
// the junctions for turn alerts and to save the map for no signal. No track data goes out with them.
const CNXMy = (() => {
  const DB = "cnx-my", STORE = "tracks", CALC = 3;  // CALC: bump when the sums below change, so old saves are worked out again
  const open = () => new Promise((ok, bad) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE, { keyPath: "id" });
    r.onsuccess = () => ok(r.result); r.onerror = () => bad(r.error);
  });
  const tx = async (mode, fn) => {
    const db = await open();
    return new Promise((ok, bad) => {
      const t = db.transaction(STORE, mode), s = t.objectStore(STORE); let out;
      Promise.resolve(fn(s)).then(v => { out = v; });
      t.oncomplete = () => { db.close(); ok(out); }; t.onerror = t.onabort = () => { db.close(); bad(t.error); };
    });
  };
  const req = r => new Promise((ok, bad) => { r.onsuccess = () => ok(r.result); r.onerror = () => bad(r.error); });
  const getAll = () => tx("readonly", s => req(s.getAll()));
  const put = rec => tx("readwrite", s => req(s.put(rec)));
  const del = id => tx("readwrite", s => req(s.delete(id)));

  // ---------- GPX ----------
  const R = Math.PI / 180;
  const hav = (a, b) => {
    const p1 = a[0] * R, p2 = b[0] * R, dp = p2 - p1, dl = (b[1] - a[1]) * R;
    const h = Math.sin(dp / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) ** 2;
    return 2 * 6371000 * Math.asin(Math.sqrt(h));
  };
  const local = el => el.localName || el.nodeName.replace(/^.*:/, "");
  const kids = (el, name) => [...el.children].filter(c => local(c) === name);
  const text = (el, name) => { const c = el && kids(el, name)[0]; return c ? c.textContent.trim() : ""; };
  function readGpx(src, fileName) {
    const doc = new DOMParser().parseFromString(src, "application/xml");
    if (doc.getElementsByTagName("parsererror").length) throw new Error("not a GPX file");
    const all = [...doc.getElementsByTagName("*")];
    let pts = all.filter(e => local(e) === "trkpt");
    if (pts.length < 2) pts = all.filter(e => local(e) === "rtept");
    pts = pts.map(e => { const ele = parseFloat(text(e, "ele")); return [parseFloat(e.getAttribute("lat")), parseFloat(e.getAttribute("lon")), ele || null]; })
      .filter(p => isFinite(p[0]) && isFinite(p[1]));
    if (pts.length < 2) throw new Error("no track in this file");
    const trk = all.find(e => local(e) === "trk") || all.find(e => local(e) === "rte"), meta = all.find(e => local(e) === "metadata");
    // the track's own name; planners' stock names ("Route 1", "Track 001", "Untitled") read worse than the file name
    const stock = n => !n || /^(route|track|trk|rte|activity|untitled|new route|new track)\s*\d*$/i.test(n);
    const fromFile = fileName.replace(/\.gpx$/i, "").replace(/[-_]+/g, " ").trim();
    const name = [text(trk, "name"), text(meta, "name")].find(n => !stock(n)) || fromFile || text(trk, "name") || "My track";
    const wpts = all.filter(e => local(e) === "wpt").map(e => ({ lat: parseFloat(e.getAttribute("lat")), lon: parseFloat(e.getAttribute("lon")), name: text(e, "name"), sym: text(e, "sym") }))
      .filter(w => isFinite(w.lat) && isFinite(w.lon));
    return { pts, name: name.slice(0, 80), wpts };
  }
  // same id for the same track on any phone: a short hash of its points
  const idOf = pts => {
    const s = pts.map(p => p[0].toFixed(5) + "," + p[1].toFixed(5)).join(";");
    let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
    for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); h1 = Math.imul(h1 ^ c, 2654435761); h2 = Math.imul(h2 ^ c, 1597334677); }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return "my-" + (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
  };

  // ---------- the sums, as build.py does them ----------
  function simplify(pts, tol = 4) {  // Douglas-Peucker on a flat local map, returns the kept indices
    if (pts.length < 3) return pts.map((_, i) => i);
    const c = Math.cos(pts[0][0] * R), xy = pts.map(p => [p[1] * 111320 * c, p[0] * 110540]);
    const keep = new Uint8Array(pts.length); keep[0] = keep[pts.length - 1] = 1;
    const stack = [[0, pts.length - 1]];
    while (stack.length) {
      const [s, e] = stack.pop(), [x1, y1] = xy[s], [x2, y2] = xy[e], dx = x2 - x1, dy = y2 - y1, seg = dx * dx + dy * dy;
      let best = -1, idx = -1;
      for (let i = s + 1; i < e; i++) {
        const [px, py] = xy[i];
        let d;
        if (!seg) d = Math.hypot(px - x1, py - y1);
        else { const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / seg)); d = Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy)); }
        if (d > best) { best = d; idx = i; }
      }
      if (best > tol) { keep[idx] = 1; stack.push([s, idx], [idx, e]); }
    }
    return [...keep].map((k, i) => k ? i : -1).filter(i => i >= 0);
  }
  const r5 = v => Math.round(v * 1e5) / 1e5;
  function stats(pts) {
    const cum = [0];
    for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + hav(pts[i - 1], pts[i]));
    const eles = pts.map(p => p[2]).filter(e => e != null);
    const hasEle = eles.length > pts.length * 0.8;
    let gain = 0, loss = 0;
    if (hasEle) {  // resample every 50 m, smooth over 250 m, ignore wiggles under 3 m (build.py track_stats)
      const res = []; let nxt = 0;
      pts.forEach((p, i) => { if (cum[i] >= nxt && p[2] != null) { res.push(p[2]); nxt = cum[i] + 50; } });
      const sm = res.map((_, i) => { const w = res.slice(Math.max(0, i - 2), i + 3); return w.reduce((a, b) => a + b, 0) / w.length; });
      let ref = sm[0];
      for (const e of sm.slice(1)) { if (e > ref + 3) { gain += e - ref; ref = e; } else if (e < ref - 3) { loss += ref - e; ref = e; } }
    }
    const total = cum[cum.length - 1], profile = [];
    if (hasEle) {
      const step = total / 400; let nxt = 0;
      pts.forEach((p, i) => { if (cum[i] >= nxt && p[2] != null) { profile.push([Math.round(cum[i] / 10) / 100, Math.round(p[2]), r5(p[0]), r5(p[1])]); nxt = cum[i] + step; } });
    }
    let lo = Infinity, hi = -Infinity; for (const e of eles) { if (e < lo) lo = e; if (e > hi) hi = e; }
    return {
      km: Math.round(total / 100) / 10,
      climb: hasEle ? Math.round(gain) : null, descent: hasEle ? Math.round(loss) : null,
      minEle: hasEle ? Math.round(lo) : null, maxEle: hasEle ? Math.round(hi) : null,
      loop: hav(pts[0], pts[pts.length - 1]) < 1000,
      start: [r5(pts[0][0]), r5(pts[0][1])], end: [r5(pts[pts.length - 1][0]), r5(pts[pts.length - 1][1])],
      line: simplify(pts).map(i => [r5(pts[i][0]), r5(pts[i][1])]),
      profile, cum,
    };
  }
  // waypoints saved in the GPX → stops on the track page (build.py read_pois)
  function pois(wpts, pts, cum) {
    return wpts.map(w => {
      const d = pts.map(q => hav(q, [w.lat, w.lon])), m = Math.min(...d), i = d.findIndex(x => x <= m + 30);
      let name = w.name || "Point of interest";
      const kind = /parking/i.test(w.sym) ? "parking" : "stop";
      if (kind === "parking" && /^(start|end|start\s*\/\s*end)$/i.test(name)) name = "Parking (start and finish)";
      return { name, kind, lat: +w.lat.toFixed(6), lon: +w.lon.toFixed(6), km: Math.round(cum[i] / 100) / 10 };
    }).sort((a, b) => a.km - b.km);
  }

  // ---------- 💾 which offline map pieces a track needs (tools/offline-tiles/cut.mjs) ----------
  const BUF = { 15: 1, 14: 2, 13: 4, 12: 8, 11: 12, 10: 20 };
  const lon2x = (lon, z) => (lon + 180) / 360 * 2 ** z;
  const lat2y = (lat, z) => (1 - Math.log(Math.tan(lat * R) + 1 / Math.cos(lat * R)) / Math.PI) / 2 * 2 ** z;
  const box = (set, z, s, n, w, e) => {
    for (let x = Math.floor(lon2x(w, z)); x <= Math.floor(lon2x(e, z)); x++)
      for (let y = Math.floor(lat2y(n, z)); y <= Math.floor(lat2y(s, z)); y++) set.add(`${z}/${x}/${y}`);
  };
  function tilesFor(line) {
    const set = new Set();
    let S = 90, N = -90, W = 180, E = -180;
    for (const [la, lo] of line) { S = Math.min(S, la); N = Math.max(N, la); W = Math.min(W, lo); E = Math.max(E, lo); }
    for (let z = 6; z <= 9; z++) box(set, z, S - 0.2, N + 0.2, W - 0.2, E + 0.2);
    for (const [zs, km] of Object.entries(BUF)) for (const [la, lo] of line) {
      const dLa = km / 111, dLo = km / (111 * Math.cos(la * R));
      box(set, +zs, la - dLa, la + dLa, lo - dLo, lo + dLo);
    }
    return [...set];
  }

  // ---------- turn alerts (tools/turns.py, in the browser) ----------
  // A turn = the track changes direction by 35°+ AND the offline map shows 3+ ways meeting there. Where this site has
  // no map pieces (far from the public tracks) only sharp turns (75°+) are kept, since junctions can't be checked.
  const T = { MIN: 35, LOOK: 35, GROUP: 60, NEAR: 20, ARM: 30, MERGE: 30, BLIND: 75 };
  const brg = (a, b) => {
    const p1 = a[0] * R, p2 = b[0] * R, dl = (b[1] - a[1]) * R;
    return (Math.atan2(Math.sin(dl) * Math.cos(p2), Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dl)) / R + 360) % 360;
  };
  const dang = (a, b) => ((b - a + 540) % 360) - 180;
  const cumul = l => { const c = [0]; for (let i = 1; i < l.length; i++) c.push(c[i - 1] + hav(l[i - 1], l[i])); return c; };
  const atDist = (l, c, m) => {
    m = Math.max(0, Math.min(c[c.length - 1], m));
    let lo = 0, hi = c.length - 1;
    while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (c[mid] <= m) lo = mid; else hi = mid; }
    const f = (m - c[lo]) / ((c[hi] - c[lo]) || 1);
    return [l[lo][0] + (l[hi][0] - l[lo][0]) * f, l[lo][1] + (l[hi][1] - l[lo][1]) * f];
  };
  // minimal vector tile reader: the "roads" layer's lines
  function readRoads(buf) {
    const b = new Uint8Array(buf);
    const varint = st => { let r = 0, s = 0, x; do { x = b[st.i++]; r += (x & 0x7f) * 2 ** s; s += 7; } while (x >= 0x80); return r; };
    const fields = (start, end, cb) => {
      const st = { i: start };
      while (st.i < end) {
        const key = varint(st), f = Math.floor(key / 8), w = key & 7;
        if (w === 0) cb(f, w, varint(st));
        else if (w === 2) { const n = varint(st); cb(f, w, [st.i, st.i + n]); st.i += n; }
        else if (w === 1) st.i += 8; else if (w === 5) st.i += 4; else throw new Error("wire " + w);
      }
    };
    const packed = ([s, e]) => { const st = { i: s }, out = []; while (st.i < e) out.push(varint(st)); return out; };
    const zz = n => (n % 2 ? -(n + 1) / 2 : n / 2);
    const out = []; let extent = 4096;
    fields(0, b.length, (f, w, v) => {
      if (f !== 3 || w !== 2) return;
      let name = "", feats = [];
      fields(v[0], v[1], (lf, lw, lv) => {
        if (lf === 1) name = new TextDecoder().decode(b.subarray(lv[0], lv[1]));
        else if (lf === 2) feats.push(lv);
        else if (lf === 5) extent = lv;
      });
      if (name !== "roads") return;
      for (const fr of feats) {
        let type = 0, geom = [];
        fields(fr[0], fr[1], (ff, fw, fv) => { if (ff === 3) type = fv; else if (ff === 4) geom = packed(fv); });
        if (type !== 2) continue;
        let x = 0, y = 0, cur = null; const lines = [];
        for (let i = 0; i < geom.length;) {
          const cmd = geom[i] & 7, cnt = geom[i] >> 3; i++;
          if (cmd === 7) continue;
          for (let k = 0; k < cnt; k++) { x += zz(geom[i]); y += zz(geom[i + 1]); i += 2; if (cmd === 1) { cur = [[x, y]]; lines.push(cur); } else cur.push([x, y]); }
        }
        lines.filter(l => l.length > 1).forEach(l => out.push(l));
      }
    });
    return { lines: out, extent };
  }
  const Z = 15;
  const toLL = (tx, ty, px, py, ext) => {
    const n = 2 ** Z, x = tx + px / ext, y = ty + py / ext;
    return [Math.atan(Math.sinh(Math.PI * (1 - 2 * y / n))) / R, x / n * 360 - 180];
  };
  async function turnsFor(t, have) {
    const line = t.line, cum = cumul(line), scale = t.km / ((cum[cum.length - 1] / 1000) || 1), cache = {};
    const roadsNear = async P => {
      const tx = Math.floor(lon2x(P[1], Z)), ty = Math.floor(lat2y(P[0], Z));
      let lines = [], known = false;
      for (const dx of [-1, 0, 1]) for (const dy of [-1, 0, 1]) {
        const k = `${Z}/${tx + dx}/${ty + dy}`;
        if (!have.has(k)) continue;
        known = true;
        if (!(k in cache)) cache[k] = fetch(`offline/tiles/${k}.mvt`).then(r => r.ok ? r.arrayBuffer() : null).then(buf => {
          if (!buf) return [];
          const { lines: ls, extent } = readRoads(buf);
          return ls.map(l => l.map(([x, y]) => toLL(tx + dx, ty + dy, x, y, extent)));
        }).catch(() => []);
        lines = lines.concat(await cache[k]);
      }
      return { lines, known };
    };
    const armsAt = (P, lines, own) => {
      const arms = [...own], kx = 111320 * Math.cos(P[0] * R), ky = 110540;
      for (const l of lines) {
        let best = [1e9, 0, 0];
        for (let i = 0; i < l.length - 1; i++) {
          const x1 = (l[i][1] - P[1]) * kx, y1 = (l[i][0] - P[0]) * ky, x2 = (l[i + 1][1] - P[1]) * kx, y2 = (l[i + 1][0] - P[0]) * ky;
          const dx = x2 - x1, dy = y2 - y1, s = dx * dx + dy * dy, f = s ? Math.max(0, Math.min(1, (-x1 * dx - y1 * dy) / s)) : 0;
          const d = Math.hypot(x1 + f * dx, y1 + f * dy);
          if (d < best[0]) best = [d, i, f];
        }
        if (best[0] > T.NEAR) continue;
        const c = cumul(l), here = c[best[1]] + best[2] * (c[best[1] + 1] - c[best[1]]), end = c[c.length - 1];
        for (const sign of [-1, 1]) {
          const far = here + sign * T.ARM;
          if (far < -5 || far > end + 5) continue;
          if ((sign < 0 && here < T.ARM * 0.5) || (sign > 0 && end - here < T.ARM * 0.5)) continue;
          arms.push(brg(P, atDist(l, c, far)));
        }
      }
      arms.sort((a, b) => a - b);
      const groups = [];
      for (const a of arms) { if (groups.length && Math.abs(dang(groups[groups.length - 1].at(-1), a)) <= T.MERGE) groups[groups.length - 1].push(a); else groups.push([a]); }
      if (groups.length > 1 && Math.abs(dang(groups[groups.length - 1].at(-1), groups[0][0])) <= T.MERGE) groups[0] = groups.pop().concat(groups[0]);
      return groups.length;
    };
    const cands = [];
    for (let i = 1; i < line.length - 1; i++) {
      const m = cum[i]; if (m < T.LOOK || cum[cum.length - 1] - m < T.LOOK) continue;
      const P = line[i], bin = brg(atDist(line, cum, m - T.LOOK), P), bout = brg(P, atDist(line, cum, m + T.LOOK)), d = dang(bin, bout);
      if (Math.abs(d) >= T.MIN) cands.push([m, d, P, bin, bout]);
    }
    const best = [];
    for (const c of cands) { if (best.length && c[0] - best[best.length - 1][0] < T.GROUP) { if (Math.abs(c[1]) > Math.abs(best[best.length - 1][1])) best[best.length - 1] = c; } else best.push(c); }
    const out = [];
    for (const [m, d, P, bin, bout] of best) {
      const { lines, known } = await roadsNear(P);
      const ok = known ? armsAt(P, lines, [(bin + 180) % 360, bout]) >= 3 : Math.abs(d) >= T.BLIND;
      if (ok) out.push({ km: Math.round(m / 1000 * scale * 1000) / 1000, dir: d < 0 ? "L" : "R", deg: Math.round(Math.abs(d)) });
    }
    return out;
  }
  let haveP = null;  // every offline map piece this site has (the pieces cut for the public tracks)
  const have = () => haveP || (haveP = fetch("offline/tracks.json").then(r => r.json())
    .then(d => new Set(Object.values(d.tracks).flatMap(x => x.tiles))).catch(() => { haveP = null; return null; }));

  // ---------- saved record → track (same shape as a public track) ----------
  function work(rec) {
    const { pts, wpts } = readGpx(rec.gpx, rec.file);
    const st = stats(pts);
    const { cum, ...rest } = st;
    return { ...rest, pois: pois(wpts, pts, cum) };
  }
  const toTrack = rec => ({
    id: rec.id, mine: true, name: rec.name, file: rec.file, added: rec.added,
    category: null, difficulty: null, fields: [], labels: [], flags: [], history: [], surface: null, notesUpdated: null,
    ...rec.calc, turns: rec.turns || [], tiles: tilesFor(rec.calc.line),
  });
  // turns need this site's map pieces: worked out once, when there's signal (or they're saved for no signal)
  async function addTurns(rec) {
    const h = await have(); if (!h) return rec;
    try { rec.turns = await turnsFor({ line: rec.calc.line, km: rec.calc.km }, h); rec.turnsDone = true; await put(rec); } catch (e) {}
    return rec;
  }

  return {
    // every saved track, oldest first
    async all() {
      const recs = (await getAll()).sort((a, b) => a.added - b.added);
      for (const r of recs) if (r.calc_v !== CALC) { try { r.calc = work(r); r.calc_v = CALC; r.turnsDone = false; await put(r); } catch (e) {} }
      return recs.filter(r => r.calc).map(toTrack);
    },
    // a GPX file → saved on this phone; { track, dup } or throws with a reason a rider can read
    async add(file) {
      const src = typeof file === "string" ? file : await file.text();
      const fname = (file.name || "my-track.gpx").replace(/[\\/]+/g, "-");
      let g;
      try { g = readGpx(src, fname); } catch (e) { throw new Error(`${fname}: ${e.message}`); }
      const id = idOf(g.pts), old = (await getAll()).find(r => r.id === id);
      if (old) return { track: toTrack(old), dup: true };
      const rec = { id, name: g.name, file: /\.gpx$/i.test(fname) ? fname : fname + ".gpx", gpx: src, added: Date.now(), calc_v: CALC };
      rec.calc = work(rec);
      await put(rec);
      await addTurns(rec);
      return { track: toTrack(rec), dup: false };
    },
    // turn alerts for tracks added with no signal
    async fillTurns(onDone) {
      for (const r of await getAll()) if (!r.turnsDone && r.calc && navigator.onLine !== false) {
        const r2 = await addTurns(r); if (r2.turnsDone && onDone) onDone(r2.id, r2.turns);
      }
    },
    async rename(id, name) { const r = (await getAll()).find(x => x.id === id); if (!r) return; r.name = name.slice(0, 80); await put(r); },
    remove: del,
    async gpx(id) { const r = (await getAll()).find(x => x.id === id); return r ? r.gpx : null; },
    tilesFor, have,
  };
})();
