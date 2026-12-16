// F1 "paper hills" map, TEST ONLY (f1-map-test.html; the real map doesn't use this yet).
// Hills: real height data (free AWS Terrarium elevation tiles, no key) cut into height bands, each band painted
// with a paper texture in its shade of green (img/f1/map/tex1-5), lit from the top left: every higher layer
// throws a soft shadow down-right and has a light cut edge, like stacked paper.
// On top: rivers, roads and village names from the saved offline map pieces (offline/tiles), drawn in the
// F1 palette (cream roads with a brown edge, cream name chips).
(function () {
  const PAL = {
    water: "#65BCBA", roadFill: "#FBF0C4", roadEdge: "#A8873E", small: "#FFF1BC", smallEdge: "#C9A96A",
    town: "#ECD7AD", chip: "#FFF2CB", chipEdge: "#BFA86A", chipText: "#073D20",
  };
  const DPR = 2;                                          // drawn at 2x for sharp phones (from zoom 12)
  const ELEV = "https://elevation-tiles-prod.s3.amazonaws.com/terrarium/{z}/{x}/{y}.png";

  // ---- textures: 5 land shades (low → high) ----
  const texP = Promise.all([1, 2, 3, 4, 5].map(i => new Promise((ok, bad) => {
    const im = new Image(); im.onload = () => {
      const c = document.createElement("canvas"); c.width = im.width; c.height = im.height;
      const g = c.getContext("2d"); g.drawImage(im, 0, 0);
      const d = g.getImageData(0, 0, im.width, im.height).data; let m = 0; for (let k = 1; k < d.length; k += 4) m += d[k];
      ok({ w: im.width, d, mean: m / (d.length / 4) });
    }; im.onerror = bad; im.src = `img/f1/map/tex${i}.webp`;
  })));

  // ---- elevation tiles, decoded once ----
  // A track's heights are saved with its offline map (site/offline/elev, tools/offline-tiles/elev.py): read those first
  // (with no signal they come from the phone), anything else straight from AWS. A failed piece is tried again later.
  const cache = new Map();
  const decode = url => fetch(url).then(r => { if (!r.ok) throw 0; return r.blob(); })
    .then(b => { if (!b.size) throw 0; return createImageBitmap(b, { premultiplyAlpha: "none", colorSpaceConversion: "none" }); })
    .then(bm => {
      const c = document.createElement("canvas"); c.width = c.height = 256;
      const g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(bm, 0, 0);
      const d = g.getImageData(0, 0, 256, 256).data, e = new Float32Array(65536);
      for (let i = 0; i < 65536; i++) e[i] = d[i * 4] * 256 + d[i * 4 + 1] + d[i * 4 + 2] / 256 - 32768;
      return e;
    });
  const elevTile = (z, x, y) => {
    const n = 2 ** z; x = ((x % n) + n) % n;
    const k = `${z}/${x}/${y}`;
    if (!cache.has(k)) cache.set(k, (async () => {
      const ix = window.cnxOfflineIndex ? await window.cnxOfflineIndex() : null;
      if (ix && ix.elev.has(k)) try { return await decode(`offline/elev/${k}.webp`); } catch (e) {}
      return await decode(ELEV.replace("{z}", z).replace("{x}", x).replace("{y}", y));
    })().catch(() => { setTimeout(() => cache.delete(k), 30000); return new Float32Array(65536); }));
    return cache.get(k);
  };

  // ---- three looks by zoom, as in the ChatGPT mockups (Chu 12/14), blended in between ----
  // overview (home map, zoom 10 and out): pale, narrow greens, few wide layers, light shadows
  // whole track (track page, ~12.5): forest greens, many thin layers, medium contrast
  // close-up (Navigate, Ride together, Walk, 14.5 and in): bright lime, cream cut edges, mid contrast
  const LOOKS = [
    // overview: mid greens only, a few steps apart (sampled from gpt_phone_F1_paperhills), soft shadows, grain showing
    { z: 10,   shades: ["#9ccf56", "#8dc34e", "#7eb848", "#6fac42", "#61a13a"], shadow: 0.14, rim: [244, 240, 196, 0.24], edge: 0.91, grain: 1.7 },
    // whole track: a little softer (Chu 12/14): darkest greens lifted so flat valley floors don't read as water or holes
    { z: 12.5, shades: ["#9ed656", "#84c64b", "#6bb444", "#56a238", "#418c2f"], shadow: 0.25, rim: [200, 236, 130, 0.22], edge: 0.89, grain: 1.2 },
    { z: 14.5, shades: ["#c2dc45", "#a1c934", "#74b72b", "#46a227", "#25801d"], shadow: 0.26, rim: [246, 237, 192, 0.55], edge: 0.86, grain: 1 },
  ];
  const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  LOOKS.forEach(l => { l.rgb = l.shades.map(hex); });
  const lookAt = z => {
    let a = LOOKS[0], b = LOOKS[0];
    for (let i = 0; i < LOOKS.length; i++) if (z >= LOOKS[i].z) { a = LOOKS[i]; b = LOOKS[Math.min(i + 1, LOOKS.length - 1)]; }
    const t = b === a ? 0 : Math.min(1, Math.max(0, (z - a.z) / (b.z - a.z))), m = (u, v) => u + (v - u) * t;
    return { rgb: a.rgb.map((c, i) => c.map((v, k) => m(v, b.rgb[i][k]))), shadow: m(a.shadow, b.shadow),
      rim: a.rim.map((v, k) => m(v, b.rim[k])), edge: m(a.edge, b.edge), grain: m(a.grain, b.grain) };
  };
  // height step between paper layers, by zoom: many thin wavy layers everywhere (Chu 12/14: no big flat blobs on the home map)
  const stepFor = z => z >= 17 ? 10 : z >= 16 ? 15 : z >= 15 ? 20 : z >= 14 ? 30 : z >= 13 ? 40 : z >= 12 ? 60 : z >= 11 ? 55 : z >= 10 ? 65 : z >= 9 ? 80 : z >= 8 ? 90 : 110;
  // shade order: valley → top, then back down, so neighbouring layers always differ (the mockup's stripes)
  const SHADE = [0, 1, 2, 3, 4, 3, 2, 1];
  // The flat valley floor (Chiang Mai basin, 290-330 m) is one calm band: thin layers there only drew bright lime and
  // green patches from small bumps (Chu's phone, 12/15). Layers start above it.
  const LOW = 340;

  const PaperHills = L.GridLayer.extend({
    options: { tileSize: 256, maxZoom: 19, updateWhenZooming: false, keepBuffer: 2, className: "f1hills" },
    createTile(coords, done) {
      const c = document.createElement("canvas");
      this._draw(c, coords).then(() => done(null, c), e => done(e, c));
      return c;
    },
    async _draw(c, { x, y, z }) {
      // zoomed out: drawn at normal sharpness (1/4 of the work: phones stay smooth on the home map)
      const D = z >= 12 ? DPR : 1, T = 256 * D;
      c.width = c.height = T;
      const zs = Math.max(6, Math.min(z - 2, 12));         // smooth source: 2 zoom levels coarser = soft paper curves
      const sc = 2 ** (z - zs), PAD = 7 * D;               // PAD canvas px around the tile for shadows
      // the tile (plus padding) in source-zoom pixels
      const px0 = (x * 256 - PAD / D) / sc, py0 = (y * 256 - PAD / D) / sc;
      const px1 = ((x + 1) * 256 + PAD / D) / sc, py1 = ((y + 1) * 256 + PAD / D) / sc;
      const tx0 = Math.floor((px0 - 1) / 256), ty0 = Math.floor((py0 - 1) / 256);
      const tx1 = Math.floor((px1 + 1) / 256), ty1 = Math.floor((py1 + 1) / 256);
      const cols = tx1 - tx0 + 1, rows = ty1 - ty0 + 1, MW = cols * 256;
      const parts = [];
      for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) parts.push(elevTile(zs, tx0 + i, ty0 + j));
      const [tiles, tex] = await Promise.all([Promise.all(parts), texP]);
      const mos = new Float32Array(MW * rows * 256);
      tiles.forEach((e, k) => {
        const ox = (k % cols) * 256, oy = Math.floor(k / cols) * 256;
        for (let r = 0; r < 256; r++) mos.set(e.subarray(r * 256, r * 256 + 256), (oy + r) * MW + ox);
      });
      // soften the heights (light blurs): smooth paper curves instead of steps, most needed zoomed out
      const H = rows * 256, tmp = new Float32Array(mos.length);
      for (let pass = 0; pass < (z < 11 ? 2 : 1); pass++) {
        for (let r = 0; r < H; r++) { const o = r * MW; for (let i = 1; i < MW - 1; i++) tmp[o + i] = (mos[o + i - 1] + 2 * mos[o + i] + mos[o + i + 1]) / 4; tmp[o] = mos[o]; tmp[o + MW - 1] = mos[o + MW - 1]; }
        for (let r = 1; r < H - 1; r++) { const o = r * MW; for (let i = 0; i < MW; i++) mos[o + i] = (tmp[o + i - MW] + 2 * tmp[o + i] + tmp[o + i + MW]) / 4; }
      }
      const step = stepFor(z), N = T + PAD * 2, band = new Int16Array(N * N);
      for (let j = 0; j < N; j++) {
        const sy = (y * 256 + (j - PAD + 0.5) / D) / sc - ty0 * 256 - 0.5;
        const y0 = Math.max(0, Math.floor(sy)), fy = sy - y0;
        for (let i = 0; i < N; i++) {
          const sx = (x * 256 + (i - PAD + 0.5) / D) / sc - tx0 * 256 - 0.5;
          const x0 = Math.max(0, Math.floor(sx)), fx = sx - x0, o = y0 * MW + x0;
          const e = (mos[o] * (1 - fx) + mos[o + 1] * fx) * (1 - fy) + (mos[o + MW] * (1 - fx) + mos[o + MW + 1] * fx) * fy;
          band[j * N + i] = e < LOW ? 0 : 1 + Math.floor((e - LOW) / step);
        }
      }
      const L0 = lookAt(z), rgb = L0.rgb, [rr, rg, rb, ra] = L0.rim;
      // valley floor: between the two lowest shades, a little greyer (calm, not lime)
      const flat = rgb[0].map((v, k) => { const m = (v + rgb[1][k]) / 2, gr = (rgb[0][0] + rgb[0][1] + rgb[0][2]) / 3; return m + (gr - m) * 0.18; });
      const grain = tex[2], gw = grain.w, gm = grain.mean;
      const g = c.getContext("2d"), img = g.createImageData(T, T), out = img.data;
      const gx0 = x * T, gy0 = y * T, r1 = D, r2 = 2 * D;
      for (let j = 0; j < T; j++) for (let i = 0; i < T; i++) {
        const bi = (j + PAD) * N + (i + PAD), b = band[bi];
        // shadow from higher layers up-left of here (soft: further = lighter)
        let sh = 0;
        for (let k = 1; k <= 6; k++) { const d = k * D; if (band[bi - d * N - d] > b) { sh = 1 - (k - 1) / 6; break; } }
        const rim = band[bi - r1 * N - r1] < b;              // lit cut edge facing the light
        const low = !rim && band[bi + r2 * N + r2] < b;      // this layer's own edge on the shadow side
        const col = b ? rgb[SHADE[b % 8]] : flat;
        const gi = (((gy0 + j) % gw) * gw + ((gx0 + i) % gw)) * 4;
        const h = Math.sin((gx0 + i) * 12.9898 + (gy0 + j) * 78.233) * 43758.5453;
        let f = (1 - L0.shadow * sh) * (low ? L0.edge : 1) * (1 + L0.grain * (grain.d[gi + 1] / gm - 1)) * (0.975 + 0.05 * (h - Math.floor(h)));
        let R = col[0] * f, G = col[1] * f, B = col[2] * f;
        if (rim) { R += (rr - R) * ra; G += (rg - G) * ra; B += (rb - B) * ra; }
        const o = (j * T + i) * 4;
        out[o] = R > 255 ? 255 : R; out[o + 1] = G > 255 ? 255 : G; out[o + 2] = B > 255 ? 255 : B; out[o + 3] = 255;
      }
      g.putImageData(img, 0, 0);
    },
  });

  // ---- what town chips must not cover when zoomed out (Chu 12/14): track pins, track lines, no-ride zones ----
  // set by the page: F1Map.avoid({ pins: [[lat,lng]…], pois: [[lat,lng]…], lines: [[[lat,lng]…]…], zones: [[[lat,lng]…]…] })
  const AV = Object.assign({ pins: [], pois: [], lines: [], zones: [] }, window.cnxAvoid || {}), roadLayers = new Set(), projCache = new Map();
  const proj = (ll, z) => { const p = L.CRS.EPSG3857.latLngToPoint(L.latLng(ll[0], ll[1]), z); return [p.x, p.y]; };
  const projected = z => {
    if (!projCache.has(z)) projCache.set(z, {
      pins: AV.pins.concat(AV.pois).map(p => proj(p, z)),
      lines: AV.lines.map(l => l.map(p => proj(p, z))),
      zones: AV.zones.map(l => l.map(p => proj(p, z))),
    });
    return projCache.get(z);
  };
  const inRing = (x, y, r) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const [xi, yi] = r[i], [xj, yj] = r[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; };
  function clash(b, z, all) {  // all: lines and zones too, not only pins and stops
    const P = projected(z), near = (x, y, r) => x > b.minX - r && x < b.maxX + r && y > b.minY - r && y < b.maxY + r;
    if (P.pins.some(([x, y]) => near(x, y, 15))) return true;
    if (!all) return false;
    for (const l of P.lines) for (let i = 1; i < l.length; i++) {  // the segment's sample points, every few px
      const [x0, y0] = l[i - 1], [x1, y1] = l[i], n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 4));
      for (let k = 0; k <= n; k++) if (near(x0 + (x1 - x0) * k / n, y0 + (y1 - y0) * k / n, 4)) return true;
    }
    const cx = (b.minX + b.maxX) / 2, cy = (b.minY + b.maxY) / 2;
    for (const r of z <= 11 ? P.zones : []) {  // closer in, village names inside the park stay
      if ([[b.minX, b.minY], [b.maxX, b.minY], [b.minX, b.maxY], [b.maxX, b.maxY], [cx, cy]].some(([x, y]) => inRing(x, y, r))) return true;
      if (r.some(([x, y]) => near(x, y, 0))) return true;
    }
    return false;
  }
  function avoid(a) {
    Object.assign(AV, a); projCache.clear();
    roadLayers.forEach(l => { try { l.clearLayout(); l.rerenderTiles(); } catch (e) {} });
  }

  // ---- roads, rivers and village names from the offline map pieces ----
  function paperRoads(P) {
    const roads = (kinds, w, fill, edge, extra = {}) => [
      { dataLayer: "roads", filter: (z, f) => kinds.includes(f.props.kind), symbolizer: new P.LineSymbolizer({ color: edge, width: z => w(z) + (z < 13 ? 1 : z < 15 ? 1.6 : 2.2), lineCap: "round", lineJoin: "round" }) },
      { dataLayer: "roads", filter: (z, f) => kinds.includes(f.props.kind), symbolizer: new P.LineSymbolizer({ color: fill, width: z => w(z), lineCap: "round", lineJoin: "round", ...extra }) },
    ];
    const paint = [
      { dataLayer: "landuse", filter: (z, f) => ["residential", "urban_area"].includes(f.props.kind), symbolizer: new P.PolygonSymbolizer({ fill: PAL.town, opacity: 0.55 }) },
      { dataLayer: "water", filter: (z, f) => f.geomType === 3, symbolizer: new P.PolygonSymbolizer({ fill: PAL.water, stroke: "#3f8f8c", width: 1.2 }) },
      { dataLayer: "water", filter: (z, f) => f.geomType === 2, symbolizer: new P.LineSymbolizer({ color: PAL.water, width: z => (z < 13 ? 1.5 : 2.5) }) },
      { dataLayer: "roads", filter: (z, f) => z >= 12 && f.props.kind === "path", symbolizer: new P.LineSymbolizer({ color: PAL.small, width: z => (z < 14 ? 1.2 : 2), dash: [5, 4], lineCap: "round" }) },
      ...roads(["minor_road", "other"], z => (z < 13 ? 0.9 : z < 14 ? 1.5 : z < 15 ? 2.4 : 4), PAL.small, PAL.smallEdge).map(r => ({ ...r, filter: (z, f) => z >= 12 && r.filter(z, f) })),
      ...roads(["major_road", "highway"], z => (z < 10 ? 1.8 : z < 11 ? 2.2 : z < 13 ? 2.6 : z < 15 ? 4 : 6.5), PAL.roadFill, PAL.roadEdge),
    ];
    // town names in big cream chips (condensed capitals) when zoomed out; village names from zoom 12
    const town = f => f.props.kind === "locality" && (["city", "town"].includes(f.props.kind_detail) || f.props.population >= 20000);
    const font = (z, f) => z <= 11 ? `900 ${f.props.population > 100000 ? 17 : 15}px "Barlow Cond F1", "Arial Narrow", sans-serif`
      : `800 ${town(f) ? 14 : 12}px "Nunito F1", ui-rounded, sans-serif`;
    const text = new P.CenteredTextSymbolizer({ labelProps: ["name:en", "name"], font, fill: PAL.chipText, maxLineChars: 40,
      textTransform: z => (z <= 11 ? "uppercase" : "none") });
    const chip = {
      place(layout, geom, feature) {
        const r = text.place(layout, geom, feature);
        if (!r) return r;
        return r.map(l => {
          // keep the chip clear of track pins, stops, track lines and the no-ride zone; nudge it, else leave it out
          {
            const bb = l.bboxes[0], pad = 4, h = bb.maxY - bb.minY, w = bb.maxX - bb.minX;
            const tries = [[0, 0], [0, -(h + 10)], [0, h + 10], [w / 2 + 16, 0], [-(w / 2 + 16), 0], [0, -(2 * h + 16)], [0, 2 * h + 16]];
            const box = ([dx, dy]) => ({ minX: bb.minX + dx - pad, minY: bb.minY + dy - pad, maxX: bb.maxX + dx + pad, maxY: bb.maxY + dy + pad });
            // zoomed out a town name may go; closer in a village name stays (riders use them): off pins and stops if it can
            const hit = tries.find(t => !clash(box(t), layout.zoom, true)) ||
              (layout.zoom > 11 && (tries.find(t => !clash(box(t), layout.zoom, false)) || [0, 0]));
            if (!hit) return null;
            const [dx, dy] = hit;
            if (dx || dy) { const d0 = l.draw; l = { ...l, anchor: new l.anchor.constructor(l.anchor.x + dx, l.anchor.y + dy), draw: d0,
              bboxes: [{ minX: bb.minX + dx, minY: bb.minY + dy, maxX: bb.maxX + dx, maxY: bb.maxY + dy }] }; }
          }
          const bb = l.bboxes[0], a = l.anchor, draw = l.draw;
          const x0 = bb.minX - a.x - 7, y0 = bb.minY - a.y - 3, w = bb.maxX - bb.minX + 14, h = bb.maxY - bb.minY + 6;
          return { ...l, bboxes: [{ minX: a.x + x0, minY: a.y + y0, maxX: a.x + x0 + w, maxY: a.y + y0 + h }], draw: ctx => {
            ctx.save();
            ctx.fillStyle = "rgba(19,61,36,.25)"; ctx.beginPath(); ctx.roundRect(x0 + 1, y0 + 2, w, h, h / 2); ctx.fill();
            ctx.fillStyle = PAL.chip; ctx.strokeStyle = PAL.chipEdge; ctx.lineWidth = 1.2;
            ctx.beginPath(); ctx.roundRect(x0, y0, w, h, h / 2); ctx.fill(); ctx.stroke(); ctx.restore();
            draw(ctx);
          } };
        }).filter(Boolean);
      },
    };
    const labels = [
      { dataLayer: "places", filter: (z, f) => z <= 11 ? town(f) : ["locality", "neighbourhood"].includes(f.props.kind), symbolizer: chip },
    ];
    const layer = P.leafletLayer({ url: "offline/tiles/{z}/{x}/{y}.mvt", maxDataZoom: 15, maxZoom: 19, paintRules: paint, labelRules: labels,
      attribution: 'Heights: <a href="https://registry.opendata.aws/terrain-tiles/">AWS Terrain Tiles</a> · <a href="https://protomaps.com">Protomaps</a> &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' });
    roadLayers.add(layer);
    fillGaps(P, layer);
    return layer;
  }

  // The saved map pieces cover a strip around each track at the close zooms (offline/tracks.json), so outside it
  // the roads and names stopped in a hard box (Chu's phone, 12/15). A piece that isn't saved is cut from the nearest
  // bigger saved piece instead (fewer small roads, but never empty land or a straight edge).
  function fillGaps(P, layer) {
    const ixP = window.cnxOfflineIndex ? window.cnxOfflineIndex() : Promise.resolve(null);
    const big = new P.ZxySource("offline/tiles/{z}/{x}/{y}.mvt", false), got = new Map();  // false: never cancels the piece asked for
    const bigPiece = (z, x, y, size) => {
      const k = `${z}/${x}/${y}@${size}`;
      if (!got.has(k)) {
        got.set(k, big.get({ z, x, y }, size).then(d => { if (!d.size) got.delete(k); return d; }));
        if (got.size > 24) got.delete(got.keys().next().value);
      }
      return got.get(k);
    };
    (layer.views || new Map()).forEach(v => {
      const src = v.tileCache && v.tileCache.source; if (!src) return;
      const get0 = src.get.bind(src);
      src.get = async (c, size) => {
        const ix = await ixP;
        if (!ix || ix.tiles.has(`${c.z}/${c.x}/${c.y}`)) return get0(c, size);
        for (let dz = 1; dz <= c.z; dz++) {
          const z = c.z - dz, x = c.x >> dz, y = c.y >> dz;
          if (!ix.tiles.has(`${z}/${x}/${y}`)) continue;
          const d = await bigPiece(z, x, y, size << dz), ox = (c.x - (x << dz)) * size, oy = (c.y - (y << dz)) * size, pad = size / 4;
          const out = new Map();
          d.forEach((fs, name) => out.set(name, fs
            .filter(f => f.bbox.maxX >= ox - pad && f.bbox.minX <= ox + size + pad && f.bbox.maxY >= oy - pad && f.bbox.minY <= oy + size + pad)
            .map(f => ({ ...f, geom: f.geom.map(r => r.map(p => new p.constructor(p.x - ox, p.y - oy))),
              bbox: { minX: f.bbox.minX - ox, minY: f.bbox.minY - oy, maxX: f.bbox.maxX - ox, maxY: f.bbox.maxY - oy } }))));
          return out;
        }
        return new Map();
      };
    });
  }

  // ---- big lakes and reservoirs (areas/water.geojson, tools/water/make_water.py) ----
  // The saved map pieces miss some big water surfaces (Mae Kuang Udom Thara reservoir showed as flat green land),
  // so these are drawn on top of the paper, in their own layer under the tracks.
  let waterP = null;
  function bigWater() {
    const grp = L.layerGroup();
    grp.on("add", () => {
      const m = grp._map;
      if (!m.getPane("f1water")) m.createPane("f1water", m.getPane("rotatePane") || undefined).style.zIndex = 250;
      (waterP = waterP || fetch("areas/water.geojson").then(r => r.json())).then(d => {
        if (grp.cnxDone || !grp._map) return; grp.cnxDone = true;
        grp.addLayer(L.geoJSON(d, { pane: "f1water", interactive: false, renderer: L.svg({ pane: "f1water" }),
          style: { color: "#3f8f8c", weight: 1.2, opacity: 1, fillColor: PAL.water, fillOpacity: 1 } }));
      }).catch(() => { waterP = null; });
    });
    return grp;
  }

  window.F1Map = { PaperHills, paperRoads, bigWater, avoid };
})();
