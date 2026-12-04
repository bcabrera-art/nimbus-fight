/* =====================================================================
   NIMBUS KART · motor Mode 7 (estilo SNES) en Canvas 2D
   - Pista = mapa 2D con textura, proyectado por scanline a 320x180
   - Giro 360°, curvas cerradas, derrape con mini-turbo, turbos, meta
   - Karts 16-bit generados en 16 ángulos con la cara de cada luchador
   - 1 jugador (pantalla completa) o 2 jugadores (pantalla dividida)
   Se engancha a game.js vía window.NIMBUS_KART.init(host)
   ===================================================================== */
(() => {
  "use strict";

  const LW = 320,
    LH = 180,
    SCALE = 4; // 320x180 -> 1280x720
  let MAP = 1024; // lado del mapa de la pista en texeles (cada circuito puede pedir otro)
  const TAU = Math.PI * 2;
  const MAXV = 118; // texeles/seg a tope
  const LAPS = 3;
  const KART_R = 3.6; // radio de colisión del kart
  const NFRAMES = 16;
  const SPR = 40,
    SPR_CX = 20,
    SPR_CY = 27,
    SPR_PX_PER_TEXEL = 2.74;

  let host = null;

  /* ---------------- utilidades ---------------- */
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const wrapAng = (a) => {
    a = (a + Math.PI) % TAU;
    if (a < 0) a += TAU;
    return a - Math.PI;
  };
  const approach = (v, t, d) => (v < t ? Math.min(t, v + d) : Math.max(t, v - d));
  function hexRgb(h) {
    h = String(h || "#888").replace("#", "");
    if (h.length === 3) h = h.split("").map((c) => c + c).join("");
    const n = parseInt(h, 16) || 0x888888;
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  const rgbStr = (c, f = 1) => `rgb(${clamp(c[0] * f, 0, 255) | 0},${clamp(c[1] * f, 0, 255) | 0},${clamp(c[2] * f, 0, 255) | 0})`;
  const pack = (r, g, b) => (0xff000000 | (b << 16) | (g << 8) | r) >>> 0;
  let seed = 1234567;
  const rnd = () => {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    return seed / 0x7fffffff;
  };

  /* ---------------- lienzo de baja resolución ---------------- */
  // El piso Mode 7 se rasteriza al doble de resolución (640x360) para el look 16-bit;
  // sprites, cielo y HUD siguen usando coordenadas lógicas de 320x180 (lctx escalado x2).
  const RS = 2,
    BW = LW * RS,
    BH = LH * RS;
  const low = document.createElement("canvas");
  low.width = BW;
  low.height = BH;
  const lctx = low.getContext("2d");
  lctx.setTransform(RS, 0, 0, RS, 0, 0);
  lctx.imageSmoothingEnabled = false;
  const frameImg = lctx.createImageData(BW, BH);
  const fb = new Uint32Array(frameImg.data.buffer);

  /* ---------------- circuitos ---------------- */
  const TRACKS = [
    {
      id: "manquehue",
      name: "CIRCUITO MANQUEHUE",
      music: "stage_manquehue",
      stageImg: "assets/stages/manquehue/manquehue.png",
      skyBand: [200, 190], // [y inicial, alto] de la franja del escenario usada como horizonte
      width: 52,
      pts: [
        [300, 880], [520, 886], [760, 880], [880, 846], [928, 760], [892, 668], [790, 640], [700, 682],
        [636, 618], [690, 520], [820, 502], [904, 420], [892, 300], [820, 196], [700, 146], [598, 196],
        [590, 300], [520, 384], [420, 362], [402, 250], [332, 150], [200, 136], [118, 230], [150, 352],
        [270, 420], [300, 522], [200, 604], [112, 684], [118, 800], [180, 868],
      ],
      boosts: [0.07, 0.36, 0.585, 0.83],
      pal: {
        grassA: [86, 170, 66], grassB: [74, 154, 58], hedgeA: [34, 92, 40], hedgeB: [26, 74, 34],
        road: [112, 112, 124], roadN: 14, curbA: [232, 56, 79], curbB: [244, 244, 244],
        sidewalk: [206, 196, 176], sky: [96, 170, 240], skyTop: [48, 110, 214], haze: [190, 220, 245],
        flowers: [[255, 210, 59], [255, 120, 160], [250, 250, 250]],
      },
    },
    {
      // Trazado real de Las Condes tomado de OpenStreetMap (© OpenStreetMap contributors, ODbL),
      // simplificado y escalado (~0,77 texeles por metro). Sentido horario visto desde arriba:
      // Colegio San Juan Evangelista (Martín de Zamora) → Bello Horizonte → Av. Cristóbal Colón
      // (pasando por Líquidos) → Rotonda Atenas / paso sobre nivel → Av. Tomás Moro → Av. Francisco
      // Bilbao → Av. Manquehue Sur (Roberto Peragallo, placita del bandejón) → Martín de Zamora → meta.
      id: "sanjuan",
      name: "CIRCUITO SAN JUAN · LAS CONDES",
      credit: "Trazado de calles reales: © OpenStreetMap contributors",
      music: "stage_sanjuan",
      stageImg: "assets/stages/sanjuan/sanjuan.png", // (no se usa: el horizonte se dibuja con la cordillera)
      width: 52,
      map: 1536,
      city: true,
      pts: [
        [476, 86], [509, 86], [556, 96], [582, 135], [564, 228], [590, 268], [681, 287], [772, 305], [862, 324],
        [953, 343], [1044, 361], [1135, 380], [1182, 395], [1195, 402], [1204, 444], [1190, 540], [1176, 637],
        [1162, 734], [1148, 831], [1134, 927], [1127, 995], [1121, 1091], [1114, 1188], [1108, 1285], [1102, 1381],
        [1066, 1417], [971, 1422], [876, 1428], [781, 1433], [687, 1438], [592, 1443], [497, 1449], [402, 1454],
        [362, 1443], [357, 1429], [360, 1383], [375, 1330], [390, 1277], [400, 1210], [405, 1105], [413, 1048],
        [421, 1025], [425, 968], [417, 887], [409, 807], [401, 726], [398, 658], [398, 566], [398, 473],
        [398, 381], [388, 314], [362, 226], [337, 139], [360, 100], [443, 86],
      ],
      boosts: [0.2, 0.42, 0.63, 0.84],
      // hitos: near = punto real (mapa) junto al que se planta, off = distancia extra desde el borde
      landmarks: [
        { kind: "school", near: [467, 165], off: 66 },
        { kind: "liquidos", near: [573, 248], off: 26 },
        { kind: "overpass", near: [1240, 372], off: 40 },
        { kind: "plaza", near: [382, 402], off: 24 },
        { kind: "sign", text: "AV. CRISTÓBAL COLÓN", near: [640, 260], off: 12 },
        { kind: "sign", text: "ROTONDA ATENAS", near: [1230, 420], off: 12 },
        { kind: "sign", text: "AV. TOMÁS MORO", near: [1210, 600], off: 12 },
        { kind: "sign", text: "AV. FRANCISCO BILBAO", near: [1000, 1460], off: 12 },
        { kind: "sign", text: "AV. MANQUEHUE SUR", near: [430, 1300], off: 12 },
        { kind: "sign", text: "ROBERTO PERAGALLO", near: [430, 782], off: 12 },
        { kind: "sign", text: "MARTÍN DE ZAMORA", near: [420, 60], off: 12 },
      ],
      pal: {
        grassA: [178, 174, 166], grassB: [164, 160, 152], hedgeA: [92, 88, 96], hedgeB: [80, 76, 84],
        road: [96, 98, 108], roadN: 12, curbA: [236, 196, 40], curbB: [236, 236, 230],
        sidewalk: [214, 208, 196], sky: [120, 186, 240], skyTop: [60, 130, 220], haze: [200, 226, 245],
        flowers: [[90, 160, 70], [70, 140, 60], [110, 176, 84]],
      },
    },
  ];

  /* ---------------- construcción de la pista ---------------- */
  const T = {
    def: null,
    tex: null, // Uint32Array MAP*MAP
    surf: null, // Uint8Array MAP*MAP : 0 muro, 1 pasto, 2 solera, 3 asfalto, 4 turbo
    cx: [], cy: [], ca: [], n: 0, len: 0,
    objects: [],
    pano: null, panoW: 1280, panoH: 64,
    mini: null,
    outA: 0, outB: 0,
  };

  function catmull(pts, samplesPerSeg) {
    const out = [];
    const n = pts.length;
    for (let i = 0; i < n; i++) {
      const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
      for (let s = 0; s < samplesPerSeg; s++) {
        const t = s / samplesPerSeg, t2 = t * t, t3 = t2 * t;
        const f = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
        out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
      }
    }
    return out;
  }

  function resample(raw, step) {
    // remuestreo a distancia uniforme (circuito cerrado)
    const out = [];
    let acc = 0;
    out.push(raw[0]);
    for (let i = 1; i <= raw.length; i++) {
      const a = raw[i - 1], b = raw[i % raw.length];
      let segLen = Math.hypot(b[0] - a[0], b[1] - a[1]);
      let t0 = 0;
      while (acc + segLen * (1 - t0) >= step) {
        const need = step - acc;
        t0 += need / segLen;
        out.push([lerp(a[0], b[0], t0), lerp(a[1], b[1], t0)]);
        acc = 0;
        if (t0 >= 1) break;
      }
      acc += segLen * (1 - t0);
    }
    if (out.length > 2) {
      const l = out[out.length - 1];
      if (Math.hypot(l[0] - out[0][0], l[1] - out[0][1]) < step * 0.5) out.pop();
    }
    return out;
  }

  function tileCanvas(w, h, painter) {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const g = c.getContext("2d");
    painter(g, w, h);
    return c;
  }

  // niveles de mipmap (promedio 2x2) para el piso a la distancia
  function buildMips(tex) {
    const out = [tex];
    let src = tex, n = MAP;
    for (let l = 1; l <= 3; l++) {
      const m = n >> 1, dst = new Uint32Array(m * m);
      for (let y = 0; y < m; y++)
        for (let x = 0; x < m; x++) {
          const a = src[2 * y * n + 2 * x], b = src[2 * y * n + 2 * x + 1], c = src[(2 * y + 1) * n + 2 * x], d = src[(2 * y + 1) * n + 2 * x + 1];
          const r = ((a & 255) + (b & 255) + (c & 255) + (d & 255)) >> 2;
          const gg = (((a >> 8) & 255) + ((b >> 8) & 255) + ((c >> 8) & 255) + ((d >> 8) & 255)) >> 2;
          const bb = (((a >> 16) & 255) + ((b >> 16) & 255) + ((c >> 16) & 255) + ((d >> 16) & 255)) >> 2;
          dst[y * m + x] = (0xff000000 | (bb << 16) | (gg << 8) | r) >>> 0;
        }
      out.push(dst);
      src = dst;
      n = m;
    }
    return out;
  }

  // ---- ayudantes de texturas 16-bit ----
  const BAYER4 = [
    [0 / 16, 8 / 16, 2 / 16, 10 / 16],
    [12 / 16, 4 / 16, 14 / 16, 6 / 16],
    [3 / 16, 11 / 16, 1 / 16, 9 / 16],
    [15 / 16, 7 / 16, 13 / 16, 5 / 16],
  ];
  const WRAP9 = [];
  for (const ox of [-64, 0, 64]) for (const oy of [-64, 0, 64]) WRAP9.push([ox, oy]);
  const HEDGE_BLOBS = (() => {
    let s0 = 99173;
    const r = () => ((s0 = (s0 * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
    const out = [];
    for (let i = 0; i < 22; i++) out.push([r() * 64, r() * 64, 7 + r() * 7]);
    return out.sort((a, b) => a[1] - b[1]);
  })();
  const shade = (c, f) => [clamp(c[0] * f, 0, 255) | 0, clamp(c[1] * f, 0, 255) | 0, clamp(c[2] * f, 0, 255) | 0];
  // ruido de valor suave y periódico en [0,1]
  function smoothNoise(w, h, cell, sd) {
    let s0 = sd * 7919 + 1;
    const r = () => ((s0 = (s0 * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
    const gw = Math.ceil(w / cell), gh = Math.ceil(h / cell);
    const grid = new Float32Array(gw * gh).map(() => r());
    const out = new Float32Array(w * h);
    const sm = (t) => t * t * (3 - 2 * t);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const gx = x / cell, gy = y / cell;
        const x0 = Math.floor(gx), y0 = Math.floor(gy);
        const tx = sm(gx - x0), ty = sm(gy - y0);
        const v = (i, j) => grid[((j + gh) % gh) * gw + ((i + gw) % gw)];
        out[y * w + x] = lerp(lerp(v(x0, y0), v(x0 + 1, y0), tx), lerp(v(x0, y0 + 1), v(x0 + 1, y0 + 1), tx), ty);
      }
    return out;
  }
  function pixelTile(w, h, painter) {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const g = c.getContext("2d");
    const d = g.createImageData(w, h);
    const put = (x, y, col) => {
      const i = (y * w + x) * 4;
      d.data[i] = col[0];
      d.data[i + 1] = col[1];
      d.data[i + 2] = col[2];
      d.data[i + 3] = 255;
    };
    painter(0, 0, put);
    g.putImageData(d, 0, 0);
    return c;
  }
  // camino paralelo al eje de la pista, desplazado d texeles hacia la derecha
  function pathOffset(g, d) {
    g.beginPath();
    for (let i = 0; i < T.n; i++) {
      const a = T.ca[i];
      const x = T.cx[i] - Math.sin(a) * d, y = T.cy[i] + Math.cos(a) * d;
      if (i) g.lineTo(x, y);
      else g.moveTo(x, y);
    }
    g.closePath();
  }

  function pathOn(g) {
    g.beginPath();
    g.moveTo(T.cx[0], T.cy[0]);
    for (let i = 1; i < T.n; i++) g.lineTo(T.cx[i], T.cy[i]);
    g.closePath();
  }

  function buildTrack(def) {
    T.def = def;
    MAP = def.map || 1024;
    seed = 4242;
    const raw = catmull(def.pts, 24);
    const pts = resample(raw, 4);
    T.n = pts.length;
    T.cx = pts.map((p) => p[0]);
    T.cy = pts.map((p) => p[1]);
    T.ca = pts.map((p, i) => {
      const q = pts[(i + 1) % pts.length];
      return Math.atan2(q[1] - p[1], q[0] - p[0]);
    });
    T.len = T.n * 4;
    const P = def.pal;
    const Wd = def.width;

    /* --- textura visible --- */
    const tc = document.createElement("canvas");
    tc.width = tc.height = MAP;
    const g = tc.getContext("2d");
    const city = !!def.city;
    // --- texturas 16-bit: tonos sombreados, tramado ordenado y ruido de baja frecuencia ---
    const hedge = pixelTile(64, 64, (x, y, put) => {
      // matorrales: copas redondas con luz desde arriba a la izquierda
      const n = smoothNoise(64, 64, 16, 11);
      for (let yy = 0; yy < 64; yy++)
        for (let xx = 0; xx < 64; xx++) {
          let best = null;
          for (const b of HEDGE_BLOBS) {
            for (const [ox, oy] of WRAP9) {
              const dx = xx - (b[0] + ox), dy = yy - (b[1] + oy);
              const d2 = dx * dx + dy * dy;
              if (d2 < b[2] * b[2] && (!best || b[1] + oy > best.cy)) best = { cy: b[1] + oy, dx, dy, r: b[2] };
            }
          }
          let l;
          if (best) {
            const nz = Math.sqrt(Math.max(0, 1 - (best.dx * best.dx + best.dy * best.dy) / (best.r * best.r)));
            l = (-best.dx * 0.5 - best.dy * 0.7) / best.r + nz * 0.6;
          } else l = -0.9;
          l += (n[yy * 64 + xx] - 0.5) * 0.4 + (BAYER4[yy & 3][xx & 3] - 0.5) * 0.35;
          const tone = l > 0.55 ? 1.28 : l > 0.15 ? 1.08 : l > -0.3 ? 0.9 : 0.68;
          put(xx, yy, shade(P.hedgeA, tone));
        }
    });
    const grass = pixelTile(64, 64, (x, y, put) => {
      const n = smoothNoise(64, 64, 16, 23);
      for (let yy = 0; yy < 64; yy++)
        for (let xx = 0; xx < 64; xx++) {
          let c, t = 1 + (n[yy * 64 + xx] - 0.5) * 0.12;
          if (city) {
            // adoquines de plaza (hilada trabada) con junta oscura
            const row = yy >> 2, bx = (xx + (row & 1) * 4) & 7;
            const seam = (yy & 3) === 3 || bx === 7;
            const pid = (row * 13 + ((xx + (row & 1) * 4) >> 3) * 7) % 5;
            c = seam ? shade(P.grassB, 0.82) : shade(pid < 2 ? P.grassA : P.grassB, t + (pid - 2) * 0.025);
            if (!seam && (yy & 3) === 0) c = shade(c, 1.06);
          } else {
            // franjas de corte de pasto en diagonal + briznas
            const band = ((xx + yy) >> 4) & 1;
            c = shade(band ? P.grassA : P.grassB, t + (BAYER4[yy & 3][xx & 3] - 0.5) * 0.05);
          }
          put(xx, yy, c);
        }
      if (!city)
        for (let i = 0; i < 90; i++) {
          const bx = (rnd() * 64) | 0, by = (rnd() * 63) | 0;
          put(bx, by, shade(P.grassA, 1.22));
          put(bx, (by + 1) & 63, shade(P.grassB, 0.78));
        }
    });
    const asphalt = pixelTile(64, 64, (x, y, put) => {
      const n = smoothNoise(64, 64, 32, 37), m = smoothNoise(64, 64, 8, 41);
      for (let yy = 0; yy < 64; yy++)
        for (let xx = 0; xx < 64; xx++) {
          const g0 = (n[yy * 64 + xx] - 0.5) * 0.14 + (m[yy * 64 + xx] - 0.5) * 0.08;
          const grain = rnd();
          let t = 1 + g0 + (grain < 0.12 ? -0.09 : grain > 0.9 ? 0.1 : 0) + (BAYER4[yy & 3][xx & 3] - 0.5) * 0.04;
          put(xx, yy, shade(P.road, t));
        }
      // grietas de alquitrán sellado
      for (let c = 0; c < 2; c++) {
        let cx = rnd() * 64, cy = rnd() * 64, a = rnd() * TAU;
        for (let i = 0; i < 16; i++) {
          put(((cx | 0) + 64) & 63, ((cy | 0) + 64) & 63, shade(P.road, 0.84));
          a += (rnd() - 0.5) * 1.1;
          cx += Math.cos(a);
          cy += Math.sin(a);
        }
      }
    });
    g.fillStyle = g.createPattern(hedge, "repeat");
    g.fillRect(0, 0, MAP, MAP);
    if (city) paintCityBlocks(g);
    g.lineJoin = g.lineCap = "round";
    // franja de pasto (zona lenta), con un borde más oscuro hacia el seto
    pathOn(g);
    g.strokeStyle = rgbStr(P.hedgeB, 0.7);
    g.lineWidth = Wd * 3.3 + 4;
    g.stroke();
    pathOn(g);
    g.strokeStyle = g.createPattern(grass, "repeat");
    g.lineWidth = Wd * 3.3;
    g.stroke();
    // flores / maceteros decorativos en el pasto (con sombra)
    for (let i = 0; i < 300; i++) {
      const k = (rnd() * T.n) | 0;
      const side = rnd() < 0.5 ? -1 : 1;
      const off = Wd * 0.5 + 14 + rnd() * Wd * 0.9;
      const a = T.ca[k] + (Math.PI / 2) * side;
      const x = T.cx[k] + Math.cos(a) * off, y = T.cy[k] + Math.sin(a) * off;
      const fc = P.flowers[(rnd() * P.flowers.length) | 0];
      for (let j = 0; j < 5; j++) {
        const fx = (x + (rnd() - 0.5) * 9) | 0, fy = (y + (rnd() - 0.5) * 9) | 0;
        g.fillStyle = "rgba(0,0,0,0.22)";
        g.fillRect(fx + 1, fy + 1, 2, 2);
        g.fillStyle = rgbStr(fc);
        g.fillRect(fx, fy, 2, 2);
        g.fillStyle = rgbStr(fc, 1.25);
        g.fillRect(fx, fy, 1, 1);
      }
    }
    // vereda con juntas de baldosa
    pathOn(g);
    g.strokeStyle = rgbStr(P.sidewalk, 0.72);
    g.lineWidth = Wd + 22;
    g.stroke();
    pathOn(g);
    g.strokeStyle = rgbStr(P.sidewalk);
    g.lineWidth = Wd + 20;
    g.stroke();
    pathOn(g);
    g.setLineDash([1, 7]);
    g.lineCap = "butt";
    g.strokeStyle = rgbStr(P.sidewalk, 0.84);
    g.stroke();
    g.setLineDash([]);
    g.lineCap = "round";
    // brillo exterior + solera con relieve
    pathOn(g);
    g.strokeStyle = rgbStr(P.curbB, 1.08);
    g.lineWidth = Wd + 12;
    g.stroke();
    pathOn(g);
    g.strokeStyle = rgbStr(P.curbB, 0.86);
    g.lineWidth = Wd + 10;
    g.stroke();
    pathOn(g);
    g.strokeStyle = rgbStr(P.curbB);
    g.lineWidth = Wd + 8;
    g.stroke();
    pathOn(g);
    g.setLineDash([10, 10]);
    g.lineCap = "butt";
    g.strokeStyle = rgbStr(P.curbA, 0.8);
    g.lineWidth = Wd + 10;
    g.stroke();
    g.strokeStyle = rgbStr(P.curbA);
    g.lineWidth = Wd + 8;
    g.stroke();
    g.setLineDash([]);
    g.lineCap = "round";
    // canaleta de sombra entre solera y asfalto
    pathOn(g);
    g.strokeStyle = "rgba(20,16,34,0.55)";
    g.lineWidth = Wd + 3;
    g.stroke();
    // asfalto
    const asP = g.createPattern(asphalt, "repeat");
    pathOn(g);
    g.strokeStyle = asP;
    g.lineWidth = Wd;
    g.stroke();
    // líneas de borde blancas
    pathOn(g);
    g.strokeStyle = "rgba(236,236,228,0.9)";
    g.lineWidth = Wd - 5;
    g.stroke();
    pathOn(g);
    g.strokeStyle = asP;
    g.lineWidth = Wd - 7;
    g.stroke();
    // huellas de neumático (más oscuras en la línea de carrera)
    for (const lane of [-0.22, 0.22]) {
      pathOffset(g, lane * Wd);
      g.strokeStyle = "rgba(10,10,20,0.07)";
      g.lineWidth = 7;
      g.stroke();
      pathOffset(g, lane * Wd);
      g.strokeStyle = "rgba(10,10,20,0.06)";
      g.lineWidth = 3;
      g.stroke();
    }
    // línea central segmentada
    pathOn(g);
    g.setLineDash([12, 20]);
    g.lineCap = "butt";
    g.strokeStyle = "rgba(240,240,232,0.7)";
    g.lineWidth = 2;
    g.stroke();
    g.setLineDash([]);

    // meta a cuadros
    const drawAcross = (k, painter) => {
      g.save();
      g.translate(T.cx[k], T.cy[k]);
      g.rotate(T.ca[k]);
      painter(g);
      g.restore();
    };
    drawAcross(0, (q) => {
      const sq = 4;
      for (let r = -Wd / 2; r < Wd / 2; r += sq)
        for (let c = 0; c < 3; c++) {
          q.fillStyle = ((r / sq + c) & 1) === 0 ? "#111" : "#f4f4f4";
          q.fillRect(c * sq - 6, r, sq, sq);
        }
    });
    // líneas de grilla de largada
    for (let row = 0; row < 4; row++) {
      const k = (T.n - 4 - row * 4) % T.n;
      drawAcross(k, (q) => {
        q.fillStyle = "rgba(255,255,255,0.8)";
        q.fillRect(-1, -Wd * 0.36, 2, 9);
        q.fillRect(-1, Wd * 0.36 - 9, 2, 9);
      });
    }
    // placas de turbo
    T.boostIdx = def.boosts.map((f) => (f * T.n) | 0);
    for (const k of T.boostIdx) {
      for (const lane of [-1, 1]) {
        drawAcross(k, (q) => {
          q.save();
          q.translate(0, lane * Wd * 0.2);
          q.fillStyle = "#ff8a00";
          q.fillRect(-12, -7, 24, 14);
          q.fillStyle = "#ffe14a";
          for (let c = 0; c < 3; c++) {
            q.beginPath();
            q.moveTo(-9 + c * 7, -6);
            q.lineTo(-4 + c * 7, 0);
            q.lineTo(-9 + c * 7, 6);
            q.lineTo(-6 + c * 7, 6);
            q.lineTo(-1 + c * 7, 0);
            q.lineTo(-6 + c * 7, -6);
            q.closePath();
            q.fill();
          }
          q.restore();
        });
      }
    }

    const td = g.getImageData(0, 0, MAP, MAP);
    T.tex = new Uint32Array(td.data.buffer.slice(0));
    T.mips = buildMips(T.tex);
    T.fogRGB = P.haze;

    /* --- mapa de superficies --- */
    const mc = document.createElement("canvas");
    mc.width = mc.height = MAP;
    const m = mc.getContext("2d");
    m.fillStyle = "#000";
    m.fillRect(0, 0, MAP, MAP);
    m.lineJoin = m.lineCap = "round";
    const strokeM = (w, col) => {
      pathOn(m);
      m.strokeStyle = col;
      m.lineWidth = w;
      m.stroke();
    };
    strokeM(Wd * 3.3, "#505050");
    strokeM(Wd + 10, "#a0a0a0");
    strokeM(Wd, "#ffffff");
    m.save();
    for (const k of T.boostIdx) {
      for (const lane of [-1, 1]) {
        m.setTransform(1, 0, 0, 1, 0, 0);
        m.translate(T.cx[k], T.cy[k]);
        m.rotate(T.ca[k]);
        m.translate(0, lane * Wd * 0.2);
        m.fillStyle = "#ff00ff";
        m.fillRect(-12, -7, 24, 14);
      }
    }
    m.restore();
    const md = m.getImageData(0, 0, MAP, MAP).data;
    T.surf = new Uint8Array(MAP * MAP);
    for (let i = 0, j = 0; i < T.surf.length; i++, j += 4) {
      const r = md[j], gg = md[j + 1];
      let s;
      if (r < 40) s = 0;
      else if (r < 120) s = 1;
      else if (gg < 60 && r > 200) s = 4;
      else if (r < 200) s = 2;
      else s = 3;
      T.surf[i] = s;
    }
    T.outA = pack(...P.hedgeA);
    T.outB = pack(...P.hedgeB);

    /* --- objetos (árboles y faroles) --- */
    T.objects = [];
    placeLandmarks(def);
    for (let i = 0; i < 150; i++) {
      const k = (rnd() * T.n) | 0;
      const side = rnd() < 0.5 ? -1 : 1;
      const lamp = rnd() < 0.22;
      const off = lamp ? Wd * 0.5 + 12 : Wd * 0.5 + 26 + rnd() * Wd * 1.3;
      const a = T.ca[k] + (Math.PI / 2) * side;
      const x = T.cx[k] + Math.cos(a) * off, y = T.cy[k] + Math.sin(a) * off;
      if (x < 8 || y < 8 || x > MAP - 8 || y > MAP - 8) continue;
      // no sobre el asfalto ni la solera, y lejos de otros objetos
      let bad = false;
      for (let dy = -6; dy <= 6 && !bad; dy += 3)
        for (let dx = -6; dx <= 6; dx += 3) {
          const s = T.surf[((y + dy) | 0) * MAP + ((x + dx) | 0)];
          if (s >= 2) {
            bad = true;
            break;
          }
        }
      if (bad) continue;
      if (T.objects.some((o) => Math.hypot(o.x - x, o.y - y) < (o.big || 14))) continue;
      T.objects.push({ x, y, kind: lamp ? "lamp" : rnd() < 0.5 ? "tree" : "tree2", r: lamp ? 1.5 : 3.5 });
    }
    // árboles también en el muro de seto (para dar volumen al borde)
    for (let i = 0; i < 120; i++) {
      const x = 20 + rnd() * (MAP - 40), y = 20 + rnd() * (MAP - 40);
      if (T.surf[(y | 0) * MAP + (x | 0)] !== 0) continue;
      let nearGrass = false;
      for (let a = 0; a < TAU && !nearGrass; a += TAU / 8) {
        const s = T.surf[((y + Math.sin(a) * 26) | 0) * MAP + ((x + Math.cos(a) * 26) | 0)];
        if (s === 1) nearGrass = true;
      }
      if (!nearGrass) continue;
      if (T.objects.some((o) => Math.hypot(o.x - x, o.y - y) < (o.big || 16))) continue;
      T.objects.push({ x, y, kind: "tree", r: 0 });
    }

    /* --- minimapa --- */
    T.mini = tileCanvas(200, 200, (q) => {
      q.scale(200 / MAP, 200 / MAP);
      q.lineJoin = q.lineCap = "round";
      pathOn(q);
      q.strokeStyle = "rgba(10,8,24,0.85)";
      q.lineWidth = Wd + 40;
      q.stroke();
      pathOn(q);
      q.strokeStyle = "#e8e8f0";
      q.lineWidth = Wd * 0.75;
      q.stroke();
      q.save();
      q.translate(T.cx[0], T.cy[0]);
      q.rotate(T.ca[0]);
      q.fillStyle = "#ffd23b";
      q.fillRect(-6, -Wd / 2, 12, Wd);
      q.restore();
    });

    buildPanorama(def);
  }

  // manzanas de ciudad vistas desde arriba: techos de distintos colores separados por pasajes
  function paintCityBlocks(g) {
    g.fillStyle = "#4a4852";
    g.fillRect(0, 0, MAP, MAP);
    const roofs = [[168, 84, 60], [150, 72, 54], [190, 182, 168], [140, 140, 150], [120, 124, 136], [206, 196, 170], [96, 120, 92], [176, 150, 120]];
    const cell = 64;
    for (let by = 0; by < MAP; by += cell)
      for (let bx = 0; bx < MAP; bx += cell) {
        // cada manzana se parte en 1–4 lotes
        const split = rnd() < 0.5 ? 1 : 2, splitY = rnd() < 0.5 ? 1 : 2;
        const lw = (cell - 8) / split, lh = (cell - 8) / splitY;
        for (let j = 0; j < splitY; j++)
          for (let i = 0; i < split; i++) {
            const x = bx + 4 + i * lw, y = by + 4 + j * lh;
            const c = roofs[(rnd() * roofs.length) | 0];
            if (rnd() < 0.18) {
              // patio con pasto y un árbol visto desde arriba
              g.fillStyle = rgbStr([84, 140, 64]);
              g.fillRect(x + 1, y + 1, lw - 2, lh - 2);
              g.fillStyle = rgbStr([46, 104, 44]);
              g.beginPath();
              g.arc(x + lw / 2, y + lh / 2, Math.min(lw, lh) * 0.3, 0, TAU);
              g.fill();
              continue;
            }
            g.fillStyle = rgbStr(c, 0.62);
            g.fillRect(x + 1, y + 2, lw - 2, lh - 2);
            g.fillStyle = rgbStr(c);
            g.fillRect(x + 1, y + 1, lw - 3, lh - 3);
            // cumbrera / textura del techo
            g.fillStyle = rgbStr(c, 0.85);
            if (lw > lh) g.fillRect(x + 2, y + lh / 2 - 1, lw - 5, 2);
            else g.fillRect(x + lw / 2 - 1, y + 2, 2, lh - 5);
            for (let k = 0; k < 6; k++) {
              g.fillStyle = rgbStr(c, 0.9 + rnd() * 0.2);
              g.fillRect((x + 2 + rnd() * (lw - 6)) | 0, (y + 2 + rnd() * (lh - 6)) | 0, 2, 2);
            }
          }
      }
  }

  // hitos del circuito real: se plantan al costado de la pista más cercano al punto indicado
  function placeLandmarks(def) {
    if (!def.landmarks) return;
    const Wd = def.width;
    for (const L of def.landmarks) {
      let bi = 0, bd = Infinity;
      for (let i = 0; i < T.n; i++) {
        const d = (T.cx[i] - L.near[0]) ** 2 + (T.cy[i] - L.near[1]) ** 2;
        if (d < bd) {
          bd = d;
          bi = i;
        }
      }
      const a = T.ca[bi];
      const nx = -Math.sin(a), ny = Math.cos(a); // normal (lado derecho del sentido de marcha)
      const side = (L.near[0] - T.cx[bi]) * nx + (L.near[1] - T.cy[bi]) * ny >= 0 ? 1 : -1;
      const spr = landmarkSprite(L);
      const off = Wd * 0.5 + 14 + L.off;
      T.objects.push({
        // los carteles son planos reales en el mundo: miran a los karts que vienen, girados hacia la pista
        face: L.kind === "sign" ? a + Math.PI - side * 0.55 : undefined,
        // los edificios-hito son cajas con fachada mirando a la pista
        bldg: L.kind !== "sign" ? { face: Math.atan2(-ny * side, -nx * side), depth: { school: 34, liquidos: 18, overpass: 12, plaza: 8 }[L.kind] || 12 } : undefined,
        x: T.cx[bi] + nx * side * off,
        y: T.cy[bi] + ny * side * off,
        kind: spr,
        r: L.kind === "sign" ? 1.5 : 6,
        big: L.kind === "sign" ? 18 : 46,
      });
    }
  }

  // horizonte de ciudad en dos capas con parallax:
  //  - lejos (1280 px = 1 vuelta): la cordillera de los Andes al oriente (x del panorama = 0 mirando al este)
  //  - cerca (1920 px = 1,5x): edificios de Las Condes y copas de árboles, que se desplazan más rápido al girar
  function paintAndes(q, w, h) {
    seed = 31337;
    const ridge = [], hills = [];
    for (let x = 0; x < w; x++) {
      const a = (x / w) * TAU;
      const east = Math.max(0, Math.cos(a)) ** 0.7;
      const r = Math.sin(a * 7) * 4 + Math.sin(a * 13 + 1) * 3 + Math.sin(a * 29 + 2) * 1.5 + Math.abs(Math.sin(a * 5)) * 5;
      ridge.push(h - 14 - east * 22 - r * (0.35 + east * 0.7));
      hills.push(h - 6 - Math.abs(Math.sin(a * 9 + 0.5)) * 5 - Math.sin(a * 23) * 1.5);
    }
    const base = [122, 140, 176], dark = [98, 112, 150];
    for (let x = 0; x < w; x++) {
      const top = Math.round(ridge[x]);
      const slope = ridge[(x + 1) % w] - ridge[(x + w - 1) % w];
      for (let y = top; y < h; y++) {
        const depth = (y - top) / Math.max(1, h - top);
        // ladera iluminada (poniente) vs. en sombra, con tramado y neblina hacia la base
        let c = slope > 0.25 ? dark : base;
        const d = BAYER4[y & 3][x & 3];
        if (Math.abs(slope) < 0.25 && d < 0.5) c = dark;
        const hz = clamp(depth * 1.3 - d * 0.3, 0, 1);
        q.fillStyle = rgbStr([lerp(c[0], 176, hz * 0.6), lerp(c[1], 200, hz * 0.6), lerp(c[2], 228, hz * 0.6)]);
        q.fillRect(x, y, 1, 1);
      }
      // nieve en las cumbres altas, con borde tramado
      const snow = h - 40 - top;
      if (snow > 0) {
        const sh = Math.min(7, snow * 0.6 + 1);
        for (let y = 0; y < sh; y++) {
          const edge = y > sh - 2 && BAYER4[(top + y) & 3][x & 3] < 0.5;
          if (edge) continue;
          q.fillStyle = slope > 0.25 ? "#cfd9ec" : "#f4f8fc";
          q.fillRect(x, top + y, 1, 1);
        }
      }
      // cerros más cercanos (precordillera)
      const ht = Math.round(hills[x]);
      for (let y = ht; y < h; y++) {
        q.fillStyle = (y + x) & 1 && y === ht ? "#8fa5a0" : y - ht < 2 ? "#7d958e" : "#6f8781";
        q.fillRect(x, y, 1, 1);
      }
    }
  }
  function paintCityNear(q, w, h) {
    seed = 4711;
    const cols = [[214, 206, 188], [182, 186, 198], [160, 168, 184], [222, 214, 192], [132, 144, 164], [196, 176, 150]];
    const glass = [[92, 140, 196], [70, 112, 168], [120, 170, 214]];
    let x = 2;
    while (x < w - 10) {
      const bw = 12 + ((rnd() * 24) | 0);
      if (x + bw > w - 2) break;
      const tall = rnd() < 0.28, tower = tall && rnd() < 0.45;
      const bh = tall ? 30 + rnd() * 20 : 10 + rnd() * 16;
      const y0 = Math.round(h - bh);
      const c = cols[(rnd() * cols.length) | 0];
      if (tower) {
        // torre de vidrio con reflejo en degradé tramado
        const gc = glass[(rnd() * glass.length) | 0];
        for (let yy = y0; yy < h; yy++)
          for (let xx = x; xx < x + bw; xx++) {
            const t = (yy - y0) / bh;
            const side = xx >= x + bw - 3;
            let f = 1.25 - t * 0.5 + (BAYER4[yy & 3][xx & 3] - 0.5) * 0.12;
            if (side) f *= 0.72;
            if ((xx - x) % 4 === 3) f *= 0.86;
            q.fillStyle = rgbStr(gc, f);
            q.fillRect(xx, yy, 1, 1);
          }
        q.fillStyle = rgbStr(gc, 1.45);
        q.fillRect(x, y0, bw - 3, 1);
        // reflejo diagonal
        q.fillStyle = "rgba(255,255,255,0.28)";
        for (let i = 0; i < bh; i += 1) q.fillRect(x + 2 + ((i * 0.5) | 0) % (bw - 4), y0 + i, 2, 1);
      } else {
        q.fillStyle = rgbStr(c, 0.74);
        q.fillRect(x + bw - 3, y0 + 1, 3, h - y0); // lado en sombra
        q.fillStyle = rgbStr(c);
        q.fillRect(x, y0, bw - 3, h - y0);
        q.fillStyle = rgbStr(c, 1.12);
        q.fillRect(x, y0, bw - 3, 1); // cornisa iluminada
        q.fillStyle = rgbStr(c, 0.86);
        q.fillRect(x, y0 + 1, bw - 3, 1);
        // ventanas con reflejo (claro arriba, oscuro abajo)
        for (let yy = y0 + 4; yy < h - 4; yy += 5)
          for (let xx = x + 2; xx < x + bw - 5; xx += 4) {
            q.fillStyle = "#9cc4e8";
            q.fillRect(xx, yy, 2, 1);
            q.fillStyle = "#4e6688";
            q.fillRect(xx, yy + 1, 2, 2);
          }
        // detalles de techo: estanque de agua o antena
        if (rnd() < 0.5) {
          q.fillStyle = "#6a6f7c";
          q.fillRect(x + 3, y0 - 3, 5, 3);
          q.fillStyle = "#8a90a0";
          q.fillRect(x + 3, y0 - 3, 5, 1);
        } else if (tall) {
          q.fillStyle = "#555a66";
          q.fillRect(x + (bw >> 1), y0 - 6, 1, 6);
          q.fillStyle = "#e8483f";
          q.fillRect(x + (bw >> 1), y0 - 7, 1, 1);
        }
      }
      x += bw + 2 + ((rnd() * 14) | 0);
    }
    // copas de árboles en primer plano, sombreadas
    for (let i = 0; i < 240; i++) {
      const tx = (rnd() * w) | 0, r = 3 + rnd() * 5;
      const cy = h - 1 + rnd() * 2;
      for (let yy = Math.floor(cy - r); yy < h; yy++)
        for (let xx = Math.floor(tx - r); xx <= tx + r; xx++) {
          const dx = xx - tx, dy = yy - cy;
          if (dx * dx + dy * dy > r * r) continue;
          const l = (-dx * 0.5 - dy * 0.8) / r + (BAYER4[yy & 3][(xx + w) & 3] - 0.5) * 0.5;
          q.fillStyle = l > 0.45 ? "#5fae4a" : l > 0 ? "#3f8f3a" : l > -0.4 ? "#2f7532" : "#225a28";
          q.fillRect(((xx % w) + w) % w, yy, 1, 1);
        }
    }
  }
  // nubes pixel-art sombreadas (capa lenta del cielo)
  function paintClouds(q, w, h) {
    seed = 8080;
    for (let c = 0; c < 9; c++) {
      const cx = rnd() * w, cy = 10 + rnd() * (h - 22), n = 4 + ((rnd() * 4) | 0);
      const puffs = [];
      for (let i = 0; i < n; i++) puffs.push([cx + (i - n / 2) * 7 + rnd() * 4, cy - Math.sin((i / (n - 1)) * Math.PI) * 5 + rnd() * 2, 5 + rnd() * 4]);
      const flat = cy + 5;
      for (let yy = 0; yy < h; yy++)
        for (let xx = Math.floor(cx - n * 6 - 10); xx < cx + n * 6 + 10; xx++) {
          if (yy > flat) continue;
          let inside = false, l = -1;
          for (const [px, py, r] of puffs) {
            const dx = xx - px, dy = yy - py;
            if (dx * dx + dy * dy < r * r) {
              inside = true;
              l = Math.max(l, (-dx * 0.3 - dy * 0.9) / r);
            }
          }
          if (!inside) continue;
          const d = BAYER4[yy & 3][(xx + 64) & 3];
          const v = l + (d - 0.5) * 0.5;
          q.fillStyle = yy > flat - 2 ? "#bcd2ec" : v > 0.15 ? "#ffffff" : v > -0.35 ? "#e6eef8" : "#c8daf0";
          q.fillRect(((xx % w) + w) % w, yy, 1, 1);
        }
    }
  }

  function buildPanorama(def) {
    const P = def.pal;
    T.clouds = tileCanvas(960, 48, (q) => paintClouds(q, 960, 48));
    T.panoNear = null;
    T.skyCache = {};
    if (def.city) {
      T.panoH = 64;
      T.pano = tileCanvas(T.panoW, T.panoH, (q) => paintAndes(q, T.panoW, T.panoH));
      T.panoNear = tileCanvas(1920, 52, (q) => paintCityNear(q, 1920, 52));
      T.skyCol = P.sky;
      return;
    }
    T.panoH = 64;
    T.pano = tileCanvas(T.panoW, T.panoH, (q) => {
      // silueta de reserva mientras carga la imagen
      q.fillStyle = rgbStr(P.sky);
      q.fillRect(0, 0, T.panoW, T.panoH);
      seed = 99;
      for (let x = 0; x < T.panoW; x += 6) {
        const h = 14 + ((Math.sin(x * 0.013) + 1) * 12) | 0;
        q.fillStyle = rgbStr([70, 110, 150]);
        q.fillRect(x, T.panoH - h, 6, h);
      }
    });
    const img = new Image();
    img.onload = () => {
      const [sy, sh] = def.skyBand;
      const tw = T.panoW / 2;
      const th = Math.round((sh * tw) / img.width);
      T.panoH = th;
      T.pano = tileCanvas(T.panoW, th, (q) => {
        q.imageSmoothingEnabled = true;
        for (let i = 0; i < 2; i++) {
          q.save();
          if (i % 2 === 1) {
            q.translate((i + 1) * tw, 0);
            q.scale(-1, 1);
            q.drawImage(img, 0, sy, img.width, sh, 0, 0, tw, th);
          } else q.drawImage(img, 0, sy, img.width, sh, i * tw, 0, tw, th);
          q.restore();
        }
        // posterizar a 15 bits para el look 16-bit
        const d = q.getImageData(0, 0, T.panoW, th);
        for (let i = 0; i < d.data.length; i += 4) {
          // color de 15 bits (5 bits por canal), como la paleta de la SNES
          d.data[i] = d.data[i] & 0xf8;
          d.data[i + 1] = d.data[i + 1] & 0xf8;
          d.data[i + 2] = d.data[i + 2] & 0xf8;
        }
        q.putImageData(d, 0, 0);
      });
      // color del cielo tomado de la propia imagen
      const s = tileCanvas(1, 1, (q) => q.drawImage(img, img.width * 0.55, 20, 4, 4, 0, 0, 1, 1));
      const px = s.getContext("2d").getImageData(0, 0, 1, 1).data;
      T.skyCol = [px[0], px[1], px[2]];
    };
    img.src = def.stageImg;
  }

  const surfAt = (x, y) => {
    if (x < 0 || y < 0 || x >= MAP || y >= MAP) return 0;
    return T.surf[(y | 0) * MAP + (x | 0)];
  };

  /* ---------------- sprites: objetos ---------------- */
  function crisp(c, outline = [18, 12, 30]) {
    const g = c.getContext("2d");
    const d = g.getImageData(0, 0, c.width, c.height);
    const a = d.data, w = c.width, h = c.height;
    for (let i = 3; i < a.length; i += 4) a[i] = a[i] >= 110 ? 255 : 0;
    const solid = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) solid[i] = a[i * 4 + 3] ? 1 : 0;
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const i = y * w + x;
        if (solid[i]) continue;
        if ((x > 0 && solid[i - 1]) || (x < w - 1 && solid[i + 1]) || (y > 0 && solid[i - w]) || (y < h - 1 && solid[i + w])) {
          a[i * 4] = outline[0];
          a[i * 4 + 1] = outline[1];
          a[i * 4 + 2] = outline[2];
          a[i * 4 + 3] = 255;
        }
      }
    g.putImageData(d, 0, 0);
    return c;
  }

  const OBJ_SPR = {};
  function buildObjectSprites() {
    seed = 777;
    // árbol frondoso: copa de varias esferas con luz arriba-izquierda, 4 tonos y tramado
    const leafTones = ["#1d5226", "#2a6e30", "#3a8c3a", "#58aa45", "#86cc5c"];
    OBJ_SPR.tree = crisp(
      tileCanvas(28, 40, (q) => {
        q.fillStyle = "#5a3820";
        q.fillRect(12, 24, 5, 15);
        q.fillStyle = "#8a5c33";
        q.fillRect(12, 24, 2, 15);
        q.fillStyle = "#3f2716";
        q.fillRect(16, 26, 1, 13);
        const blobs = [[8, 20, 7], [20, 20, 7], [14, 15, 10], [14, 8, 7]];
        for (let y = 0; y < 30; y++)
          for (let x = 0; x < 28; x++) {
            let hit = null;
            for (const bl of blobs) {
              const dx = x - bl[0], dy = y - bl[1];
              if (dx * dx + dy * dy <= bl[2] * bl[2]) hit = [dx, dy, bl[2]];
            }
            if (!hit) continue;
            const [dx, dy, r] = hit;
            const nz = Math.sqrt(Math.max(0, 1 - (dx * dx + dy * dy) / (r * r)));
            let l = (-dx * 0.55 - dy * 0.75) / r * 0.8 + nz * 0.5 - 0.15 + (BAYER4[y & 3][x & 3] - 0.5) * 0.45 + (rnd() - 0.5) * 0.3;
            const ti = l > 0.75 ? 4 : l > 0.4 ? 3 : l > 0.05 ? 2 : l > -0.35 ? 1 : 0;
            q.fillStyle = leafTones[ti];
            q.fillRect(x, y, 1, 1);
          }
      })
    );
    // pino en capas, cada piso con su sombra hacia la derecha
    OBJ_SPR.tree2 = crisp(
      tileCanvas(24, 44, (q) => {
        q.fillStyle = "#4e321b";
        q.fillRect(10, 30, 4, 13);
        q.fillStyle = "#7a5230";
        q.fillRect(10, 30, 1, 13);
        const pine = ["#123f26", "#1b5a34", "#267a44", "#3a9a58", "#6cc47c"];
        for (let i = 0; i < 4; i++) {
          const y0 = 2 + i * 6, y1 = 16 + i * 5, half = 10 - i;
          for (let y = y0; y <= y1; y++) {
            const t = (y - y0) / (y1 - y0);
            const hw = Math.round(t * half);
            for (let x = 12 - hw; x <= 12 + hw; x++) {
              const u = hw ? (x - 12) / hw : 0; // -1 izquierda (luz) .. 1 derecha (sombra)
              let l = -u * 0.8 + (1 - t) * 0.3 - (t > 0.85 ? 0.5 : 0) + (BAYER4[y & 3][x & 3] - 0.5) * 0.5;
              const ti = l > 0.6 ? 4 : l > 0.2 ? 3 : l > -0.2 ? 2 : l > -0.6 ? 1 : 0;
              q.fillStyle = pine[ti];
              q.fillRect(x, y, 1, 1);
            }
          }
        }
      })
    );
    OBJ_SPR.lamp = crisp(
      tileCanvas(12, 44, (q) => {
        q.fillStyle = "#5d6470";
        q.fillRect(5, 6, 2, 37);
        q.fillStyle = "#8b93a6";
        q.fillRect(5, 6, 1, 37);
        q.fillStyle = "#3a404c";
        q.fillRect(2, 2, 8, 5);
        q.fillStyle = "#ffe9a0";
        q.fillRect(3, 6, 6, 2);
        q.fillStyle = "#3a404c";
        q.fillRect(3, 41, 6, 3);
      })
    );
    OBJ_SPR.size = { tree: 26, tree2: 30, lamp: 26 }; // alto en texeles
  }

  /* ---------------- sprites: hitos del circuito real ---------------- */
  const PIX_FONT = "'Press Start 2P', monospace";
  function landmarkSprite(L) {
    const key = L.kind === "sign" ? "sign:" + L.text : "lm:" + L.kind;
    if (OBJ_SPR[key]) return key;
    let c, h;
    const R = (q, col, x, y, w, hh) => {
      q.fillStyle = col;
      q.fillRect(x, y, w, hh);
    };
    if (L.kind === "school") {
      // Colegio San Juan Evangelista: edificio blanco, techo de madera en ola, balcones azules
      h = 74;
      c = tileCanvas(124, 84, (q) => {
        R(q, "#d9d4c4", 4, 30, 42, 54); // ala izquierda
        R(q, "#efeadb", 6, 30, 38, 52);
        for (let r = 0; r < 3; r++) for (let k = 0; k < 3; k++) R(q, "#3f6fa8", 10 + k * 11, 36 + r * 14, 7, 7);
        R(q, "#e9e4d6", 42, 22, 44, 62); // cuerpo central
        R(q, "#2d6fd6", 46, 42, 34, 4); // balcones azules
        R(q, "#2d6fd6", 46, 54, 34, 4);
        R(q, "#8fc4ea", 48, 30, 30, 10);
        R(q, "#8fc4ea", 48, 47, 30, 6);
        R(q, "#5aa0d8", 54, 64, 18, 20); // acceso vidriado
        R(q, "#2a4f7a", 62, 64, 2, 20);
        R(q, "#ddd6c2", 84, 28, 36, 56); // ala derecha
        R(q, "#f4efe2", 86, 28, 32, 54);
        for (let k = 0; k < 3; k++) {
          q.fillStyle = "#3b4150";
          q.beginPath();
          q.arc(92 + k * 10, 70, 3.5, 0, TAU);
          q.fill();
        }
        for (let k = 0; k < 3; k++) R(q, "#3f6fa8", 89 + k * 10, 38, 6, 12);
        // techo de madera en ola
        q.fillStyle = "#8a4f2a";
        q.beginPath();
        q.moveTo(34, 26);
        q.lineTo(58, 6);
        q.lineTo(122, 20);
        q.lineTo(122, 26);
        q.lineTo(60, 14);
        q.lineTo(40, 30);
        q.closePath();
        q.fill();
        q.fillStyle = "#b9743f";
        q.beginPath();
        q.moveTo(36, 26);
        q.lineTo(58, 8);
        q.lineTo(120, 21);
        q.lineTo(60, 11);
        q.closePath();
        q.fill();
        // letrero
        R(q, "#1d3f8a", 88, 56, 30, 9);
        q.font = `4px ${PIX_FONT}`;
        q.fillStyle = "#fff";
        q.textBaseline = "top";
        q.fillText("SAN JUAN", 89, 58);
        R(q, "#6b6b6b", 0, 82, 124, 2); // vereda
      });
    } else if (L.kind === "liquidos") {
      // botillería de esquina con letrero blanco
      h = 46;
      c = tileCanvas(80, 60, (q) => {
        R(q, "#2b2b33", 2, 14, 76, 46);
        R(q, "#3a3a44", 2, 14, 76, 3);
        R(q, "#f4f4f4", 10, 4, 60, 14);
        R(q, "#1a1a1a", 10, 17, 60, 2);
        q.font = `8px ${PIX_FONT}`;
        q.fillStyle = "#111";
        q.textBaseline = "top";
        q.textAlign = "center";
        q.fillText("LÍQUIDOS", 40, 7);
        R(q, "#ffd98a", 8, 26, 26, 22); // vitrina iluminada
        R(q, "#ffd98a", 46, 26, 26, 22);
        const bott = ["#2f8a3a", "#7a1f2a", "#c9a227", "#3a5fa0", "#d9d9d9"];
        for (let r = 0; r < 2; r++)
          for (let k = 0; k < 6; k++) {
            R(q, bott[(k + r * 2) % bott.length], 10 + k * 4, 30 + r * 9, 2, 6);
            R(q, bott[(k + r * 3 + 1) % bott.length], 48 + k * 4, 30 + r * 9, 2, 6);
          }
        R(q, "#6fa8c8", 35, 30, 10, 30); // puerta
        R(q, "#1c1c22", 39, 30, 2, 30);
      });
    } else if (L.kind === "overpass") {
      // paso sobre nivel de Av. Colón en la Rotonda Atenas
      h = 50;
      c = tileCanvas(140, 64, (q) => {
        for (const x of [14, 66, 118]) {
          R(q, "#9a9aa2", x, 22, 10, 42);
          R(q, "#c2c2c8", x, 22, 3, 42);
        }
        R(q, "#7e7e88", 0, 18, 140, 6); // sombra bajo el tablero
        R(q, "#c8c8cc", 0, 8, 140, 11); // tablero
        R(q, "#e2e2e6", 0, 8, 140, 3);
        for (let x = 0; x < 140; x += 6) R(q, "#6a6a74", x, 2, 2, 7); // baranda
        R(q, "#6a6a74", 0, 2, 140, 2);
        R(q, "#1f7a4a", 34, 26, 72, 18); // letrero verde
        R(q, "#ffffff", 35, 27, 70, 1);
        q.font = `8px ${PIX_FONT}`;
        q.fillStyle = "#fff";
        q.textBaseline = "top";
        q.textAlign = "center";
        q.fillText("ATENAS", 70, 31);
      });
    } else if (L.kind === "plaza") {
      // placita del bandejón de Manquehue
      h = 44;
      c = tileCanvas(84, 60, (q) => {
        q.fillStyle = "#5e9e48";
        q.beginPath();
        q.ellipse(42, 54, 40, 6, 0, 0, TAU);
        q.fill();
        R(q, "#6b4426", 52, 22, 5, 32);
        for (const [x, y, r] of [[54, 16, 14], [44, 22, 9], [64, 22, 9], [54, 6, 8]]) {
          q.fillStyle = "#2f7d32";
          q.beginPath();
          q.arc(x, y, r, 0, TAU);
          q.fill();
        }
        for (let i = 0; i < 50; i++) R(q, rnd() < 0.5 ? "#4caf50" : "#256b29", (42 + rnd() * 24) | 0, (4 + rnd() * 26) | 0, 2, 2);
        R(q, "#8a5a32", 10, 44, 26, 3); // banca
        R(q, "#8a5a32", 10, 39, 26, 2);
        R(q, "#3a3a3a", 12, 47, 2, 5);
        R(q, "#3a3a3a", 32, 47, 2, 5);
        R(q, "#a0a0a8", 66, 46, 14, 6); // pileta
        R(q, "#7fc8f0", 68, 46, 10, 3);
        R(q, "#1f7a4a", 4, 18, 34, 12); // letrero
        q.font = `4px ${PIX_FONT}`;
        q.fillStyle = "#fff";
        q.textBaseline = "top";
        q.fillText("PLACITA", 6, 20);
        q.fillText("MANQUEHUE", 4, 25);
        R(q, "#5d6470", 20, 30, 2, 14);
      });
    } else {
      // letrero de calle: placa verde con letras blancas en un poste
      const lines = L.text.length > 10 ? splitSign(L.text) : [L.text];
      const tw = Math.max(...lines.map((t) => t.length)) * 8 + 8;
      const ph = lines.length * 10 + 4;
      const H = ph + 40;
      h = 22 + lines.length * 4;
      c = tileCanvas(tw, H, (q) => {
        R(q, "#5d6470", tw / 2 - 1, ph, 3, H - ph);
        R(q, "#8b93a6", tw / 2 - 1, ph, 1, H - ph);
        R(q, "#ffffff", 0, 0, tw, ph);
        R(q, "#1f7a4a", 1, 1, tw - 2, ph - 2);
        q.font = `8px ${PIX_FONT}`;
        q.fillStyle = "#fff";
        q.textBaseline = "top";
        q.textAlign = "center";
        lines.forEach((t, i) => q.fillText(t, tw / 2, 3 + i * 10));
      });
    }
    OBJ_SPR[key] = crisp(c);
    OBJ_SPR.size[key] = h;
    return key;
  }
  function splitSign(t) {
    const w = t.split(" ");
    let best = [t], bd = Infinity;
    for (let i = 1; i < w.length; i++) {
      const a = w.slice(0, i).join(" "), b = w.slice(i).join(" ");
      const d = Math.max(a.length, b.length);
      if (d < bd) {
        bd = d;
        best = [a, b];
      }
    }
    return best;
  }

  /* ---------------- sprites: karts 16-bit en 16 ángulos ---------------- */
  const PITCH = 0.42;
  const KART_CACHE = {};
  const HEADS = {};

  function loadHead(key) {
    if (HEADS[key]) return HEADS[key];
    const h = { img: new Image(), face: null, back: null, ready: false };
    HEADS[key] = h;
    h.img.onload = () => {
      const S = 12;
      const face = tileCanvas(S, S, (q) => {
        // recorte redondo de la cabeza (casco/pelo + cara)
        q.beginPath();
        q.ellipse(S / 2, S / 2, S / 2, S / 2 + 0.5, 0, 0, TAU);
        q.clip();
        q.imageSmoothingEnabled = true;
        q.imageSmoothingQuality = "high";
        q.drawImage(h.img, 70, 8, 100, 104, 0, 0, S, S);
      });
      // color del pelo: promedio de la franja superior opaca
      const d = face.getContext("2d").getImageData(0, 0, S, S).data;
      let r = 0, g = 0, b = 0, n = 0;
      for (let y = 0; y < 5; y++)
        for (let x = 2; x < S - 2; x++) {
          const i = (y * S + x) * 4;
          if (d[i + 3] > 140) {
            r += d[i];
            g += d[i + 1];
            b += d[i + 2];
            n++;
          }
        }
      const hair = n ? [r / n, g / n, b / n] : [40, 30, 24];
      const back = tileCanvas(S, S, (q) => {
        q.drawImage(face, 0, 0);
        q.globalCompositeOperation = "source-atop";
        q.fillStyle = rgbStr(hair, 0.9);
        q.fillRect(0, 0, S, S);
        q.fillStyle = rgbStr(hair, 0.65);
        q.fillRect(0, S - 3, S, 3);
      });
      h.face = face;
      h.back = back;
      h.ready = true;
      delete KART_CACHE[key];
    };
    h.img.src = `assets/fighters/${key}/${key}-portrait.png`;
    return h;
  }

  /* --- sprites dibujados a mano (5 ángulos, lado derecho; el izquierdo va en espejo) ---
     Archivos en assets/kart/<pj>/: back, back34, side, front34, front (.png con transparencia).
     Si un luchador no los tiene, se usa el kart generado por código. */
  const KART_ART = {
    ignacioflores: { kartWidth: 8 }, // ancho del kart (vista espalda) en texeles de pista
    paranoia: { kartWidth: 8 },
    pux: { kartWidth: 8 },
    inker69: { ppt: 6.1 }, // scooter eléctrico: misma escala que la bici de Luis, misma velocidad
    benja: { kartWidth: 8 },
    rodri: { kartWidth: 8 },
    javi: { kartWidth: 8 }, // triciclo big wheel (misma velocidad que los karts)
    paputo: { kartWidth: 8 },
    nekevera: { kartWidth: 8 },
    simone: { kartWidth: 8 },
    luisluis: { ppt: 6.1 }, // anda en bici de ruta: misma escala que los karts, misma velocidad
  };
  const ART_CACHE = {};
  // ángulo 0..8 (pasos de 22.5°: espalda -> perfil derecho -> frente) -> imagen
  const ART_MAP = ["back", "back34", "back34", "side", "side", "front34", "front34", "front", "front"];
  function loadKartArt(key) {
    if (ART_CACHE[key] !== undefined) return ART_CACHE[key];
    const spec = KART_ART[key];
    if (!spec) return (ART_CACHE[key] = null);
    ART_CACHE[key] = false; // cargando
    const names = ["back", "back34", "side", "front34", "front"];
    const imgs = {};
    let left = names.length;
    names.forEach((n) => {
      const im = new Image();
      im.onload = () => {
        imgs[n] = im;
        if (--left === 0) {
          const ppt = spec.ppt || imgs.back.width / spec.kartWidth;
          const frames = [];
          for (let fi = 0; fi < NFRAMES; fi++) {
            const mirror = fi > NFRAMES / 2;
            const src = imgs[ART_MAP[mirror ? NFRAMES - fi : fi]];
            const c = tileCanvas(src.width, src.height, (q) => {
              if (mirror) {
                q.translate(src.width, 0);
                q.scale(-1, 1);
              }
              q.drawImage(src, 0, 0);
            });
            c.ax = src.width / 2;
            c.ay = src.height - 2;
            c.ppt = ppt;
            frames.push(c);
          }
          ART_CACHE[key] = frames;
          delete KART_CACHE[key];
        }
      };
      im.onerror = () => {
        ART_CACHE[key] = null;
      };
      im.src = `assets/kart/${key}/${n}.png`;
    });
    return false;
  }

  // dibuja un cuadro del kart con su punto de apoyo (centro del kart en el suelo) en (cx, gy)
  // s = píxeles de pantalla por texel de pista
  function drawKartFrame(g, fr, cx, gy, s) {
    const k = s / (fr.ppt || SPR_PX_PER_TEXEL);
    const w = Math.max(1, Math.round(fr.width * k)), h = Math.max(1, Math.round(fr.height * k));
    const ax = fr.ax != null ? fr.ax : SPR_CX, ay = fr.ay != null ? fr.ay : SPR_CY;
    g.drawImage(fr, Math.round(cx - ax * k), Math.round(gy - ay * k), w, h);
    return { top: gy - ay * k };
  }

  function kartFrames(key) {
    const art = loadKartArt(key);
    if (art) return art;
    if (KART_CACHE[key]) return KART_CACHE[key];
    const ch = (host && host.CHARS && host.CHARS[key]) || {};
    const prim = hexRgb(ch.primaryCol || "#e8384f");
    const sec = hexRgb(ch.secondaryCol || "#ffd23b");
    const shirt = hexRgb(ch.sleeveCol || ch.primaryCol || "#3a6ad9");
    const helmet = hexRgb(ch.helmetCol || "#222");
    const head = loadHead(key);
    const dark = [28, 28, 36];
    const metal = [92, 98, 112];
    const boxes = [
      { f: [-6, 6], r: [-4.2, 4.2], u: [1, 2.8], c: prim },
      { f: [6, 9.5], r: [-3.2, 3.2], u: [1, 2.3], c: prim, k: 0.85 },
      { f: [8.6, 10], r: [-5, 5], u: [0.6, 1.6], c: sec },
      { f: [-8.6, -6], r: [-3.4, 3.4], u: [1.2, 4], c: metal },
      { f: [-9.6, -8], r: [-5.2, 5.2], u: [4.4, 5.4], c: sec },
      { f: [-5.6, -3.6], r: [-3, 3], u: [2.8, 6], c: sec },
      { f: [-4, 0.4], r: [-2.4, 2.4], u: [2.8, 6.8], c: shirt },
      { f: [1.4, 3], r: [-1.6, 1.6], u: [2.8, 4.6], c: dark },
      { f: [3.4, 6.6], r: [4.1, 6.3], u: [0, 3], c: dark },
      { f: [3.4, 6.6], r: [-6.3, -4.1], u: [0, 3], c: dark },
      { f: [-6.8, -3.4], r: [4.1, 6.5], u: [0, 3.4], c: dark },
      { f: [-6.8, -3.4], r: [-6.5, -4.1], u: [0, 3.4], c: dark },
    ];
    const U = 1.55, cP = Math.cos(PITCH), sP = Math.sin(PITCH);
    const L = (() => {
      const v = [-0.45, 0.8, -0.4];
      const m = Math.hypot(...v);
      return v.map((x) => x / m);
    })();
    const frames = [];
    for (let fi = 0; fi < NFRAMES; fi++) {
      const th = (fi / NFRAMES) * TAU, ct = Math.cos(th), st = Math.sin(th);
      const toCam = (f, r, u) => [r * ct + f * st, u, f * ct - r * st]; // X,Y,Z
      const scr = (X, Y, Z) => [SPR_CX + X * U, SPR_CY - (Y * cP + Z * sP) * U];
      const c = tileCanvas(SPR, SPR, (q) => {
        const sorted = boxes
          .map((b) => {
            const cc = toCam((b.f[0] + b.f[1]) / 2, (b.r[0] + b.r[1]) / 2, (b.u[0] + b.u[1]) / 2);
            return { b, d: cc[2] * cP - cc[1] * sP };
          })
          .sort((a, b) => b.d - a.d);
        for (const { b } of sorted) {
          const [f0, f1] = b.f, [r0, r1] = b.r, [u0, u1] = b.u;
          const faces = [
            { n: [1, 0, 0], p: [[f1, r0, u0], [f1, r1, u0], [f1, r1, u1], [f1, r0, u1]] },
            { n: [-1, 0, 0], p: [[f0, r0, u0], [f0, r1, u0], [f0, r1, u1], [f0, r0, u1]] },
            { n: [0, 1, 0], p: [[f0, r1, u0], [f1, r1, u0], [f1, r1, u1], [f0, r1, u1]] },
            { n: [0, -1, 0], p: [[f0, r0, u0], [f1, r0, u0], [f1, r0, u1], [f0, r0, u1]] },
            { n: [0, 0, 1], p: [[f0, r0, u1], [f1, r0, u1], [f1, r1, u1], [f0, r1, u1]] },
            { n: [0, 0, -1], p: [[f0, r0, u0], [f1, r0, u0], [f1, r1, u0], [f0, r1, u0]] },
          ];
          for (const fc of faces) {
            const [nX, nY, nZ] = toCam(fc.n[0], fc.n[1], fc.n[2]);
            if (nY * -sP + nZ * cP >= -0.01) continue;
            const lit = 0.55 + 0.55 * Math.max(0, nX * L[0] + nY * L[1] + nZ * L[2]);
            q.fillStyle = rgbStr(b.c, lit * (b.k || 1));
            q.beginPath();
            fc.p.forEach((p, i) => {
              const [sx, sy] = scr(...toCam(...p));
              if (i) q.lineTo(sx, sy);
              else q.moveTo(sx, sy);
            });
            q.closePath();
            q.fill();
          }
        }
        // cabeza del luchador (cara de frente / pelo de espaldas)
        const [hx, hy] = scr(...toCam(-1.6, 0, 8.9));
        const facing = ct < 0.35;
        if (head.ready) {
          q.save();
          if (facing && st < -0.3) {
            q.translate(Math.round(hx), 0);
            q.scale(-1, 1);
            q.drawImage(head.face, -6, Math.round(hy - 6));
          } else q.drawImage(facing ? head.face : head.back, Math.round(hx - 6), Math.round(hy - 6));
          q.restore();
        } else {
          q.fillStyle = rgbStr(helmet);
          q.beginPath();
          q.arc(hx, hy, 5, 0, TAU);
          q.fill();
        }
        // número del kart en el frente / espalda
        if (Math.abs(ct) > 0.6) {
          const [nx, ny] = scr(...toCam(ct > 0 ? -8.7 : 8.2, 0, ct > 0 ? 2.6 : 1.8));
          q.fillStyle = "#fff";
          q.fillRect(Math.round(nx - 2), Math.round(ny - 1), 4, 3);
        }
      });
      frames.push(crisp(c));
    }
    if (head.ready) KART_CACHE[key] = frames;
    else KART_CACHE[key] = frames; // se invalida cuando carga la cara
    return frames;
  }

  /* ---------------- audio (motor + efectos) ---------------- */
  const AUD = { ctx: null, eng: [], master: null };
  function audioInit() {
    if (AUD.ctx || typeof AudioContext === "undefined") return;
    try {
      AUD.ctx = new AudioContext();
      AUD.master = AUD.ctx.createGain();
      AUD.master.gain.value = 0;
      AUD.master.connect(AUD.ctx.destination);
      for (let i = 0; i < 2; i++) {
        const o = AUD.ctx.createOscillator();
        o.type = "sawtooth";
        o.frequency.value = 60;
        const f = AUD.ctx.createBiquadFilter();
        f.type = "lowpass";
        f.frequency.value = 700;
        const gn = AUD.ctx.createGain();
        gn.gain.value = 0;
        o.connect(f).connect(gn).connect(AUD.master);
        o.start();
        AUD.eng.push({ o, gn });
      }
    } catch (_) {
      AUD.ctx = null;
    }
  }
  function audioUpdate() {
    if (!AUD.ctx) return;
    const muted = host.isMuted && host.isMuted();
    const active = K.state === "race" && !K.paused && !muted;
    AUD.master.gain.setTargetAtTime(active ? 0.05 : 0, AUD.ctx.currentTime, 0.05);
    const humans = K.karts.filter((k) => k.human);
    AUD.eng.forEach((e, i) => {
      const k = humans[i];
      if (!k) {
        e.gn.gain.setTargetAtTime(0, AUD.ctx.currentTime, 0.05);
        return;
      }
      const s = Math.abs(k.speed) / MAXV;
      e.o.frequency.setTargetAtTime(48 + s * 95 + (k.boostT > 0 ? 25 : 0) + (k.drift ? 12 : 0), AUD.ctx.currentTime, 0.04);
      e.gn.gain.setTargetAtTime(0.5 + s * 0.5, AUD.ctx.currentTime, 0.05);
    });
    if (AUD.ctx.state === "suspended" && active) AUD.ctx.resume().catch(() => {});
  }
  const sfx = {
    beep: (hi) => host.tone && host.tone(hi ? 880 : 440, hi ? 0.4 : 0.18, "square", 0.22),
    boost: () => {
      host.noise && host.noise(0.25, 0.25, 2600);
      host.tone && host.tone(300, 0.25, "sawtooth", 0.15, 500);
    },
    spark: () => host.tone && host.tone(1200, 0.05, "square", 0.06),
    bump: () => host.noise && host.noise(0.12, 0.35, 700),
    lap: () => {
      host.tone && host.tone(660, 0.1, "square", 0.2);
      setTimeout(() => host.tone && host.tone(990, 0.18, "square", 0.2), 110);
    },
    move: () => host.tone && host.tone(520, 0.05, "square", 0.15),
    ok: () => host.tone && host.tone(780, 0.1, "square", 0.2, 200),
    back: () => host.tone && host.tone(300, 0.1, "square", 0.18, -120),
    tick: () => host.tone && host.tone(1500, 0.03, "square", 0.05),
    got: () => {
      host.tone && host.tone(880, 0.08, "square", 0.16);
      setTimeout(() => host.tone && host.tone(1320, 0.12, "square", 0.16), 80);
    },
    throw: () => host.tone && host.tone(700, 0.15, "triangle", 0.18, -400),
    hit: () => {
      host.noise && host.noise(0.3, 0.4, 500);
      host.tone && host.tone(180, 0.3, "sawtooth", 0.16, -120);
    },
    shield: () => host.tone && host.tone(500, 0.3, "sine", 0.2, 600),
    quake: () => host.noise && host.noise(1.0, 0.5, 160),
  };

  /* ---------------- voces y líneas de humor Nimbus ---------------- */
  const KART_VOICE_LINES = {
    luisluis: {
      kart_pass: "¡Permiso perkin, que esto queda en Strava y tú quedaste atrás!",
      kart_hit: "¡Oye weón, casi me tirai al suelo y voy sin sillín!",
    },
    benja: {
      kart_pass: "¡Con dieciocho piscolas encima y manejo mejor que voh, papito!",
      kart_hit: "¡Oye, no me choquís el auto que todavía debo las cuotas!",
    },
    ignacioflores: {
      kart_pass: "¡Chao no más, pídanse un Uber a Colón con Málaga que ya me fui!",
      kart_hit: "¡Oye qué onda, me chocaste por atrás y ni me invitaste un trago!",
    },
    paranoia: {
      kart_pass: "¡Mándame la dirección después, porque de aquí atrás ya ni te veo!",
      kart_hit: "¡Me encerraron weón, esto es un complot en mi contra!",
    },
    rodri: {
      kart_pass: "¡Te pasé por la derecha como buen empresario, chao pobre!",
      kart_hit: "¡Oye, ese rayón al parachoques te lo voy a facturar con intereses!",
    },
    inker69: {
      kart_pass: "¡Comete mi polvo, gordo, que voy en primera clase nasheee!",
      kart_hit: "¡Ay, ese golpe por atrás me dejó más dado vuelta que ella!",
    },
    pux: {
      kart_pass: "¡Te paso rueda y hoy día no salgo segundo ni cagando!",
      kart_hit: "¡Oye, no me tirís la chancla que me arruinai el match de Tinder!",
    },
    nekevera: {
      kart_pass: "¡Permiso compadre, que voy apurado a sacar al poroto!",
      kart_hit: "¡Wipi wipi! ¡Casi me dejai mirando pa' atrás con ese pencazo!",
    },
    javi: {
      kart_pass: "¡Córrete machito, que aquí la única que maneja bien soy yo!",
      kart_hit: "¡Ay, qué pesado! ¡Pipe, anótale la patente a este weón!",
    },
    paputo: {
      kart_pass: "¡Abran paso que viene el más grande a fondo desde Arica!",
      kart_hit: "¡Oe calmao nomá, casi se me cae la piscola en la curva!",
    },
    simone: {
      kart_pass: "¡Au revoir mon ami, disfruta la vista de mi combi por detrás!",
      kart_hit: "¡Sacré bleu! ¡Casi me metes la baguette donde no brilla el sol!",
    },
  };

  function kartVoice(k, lineKey, opts = {}) {
    if (!host || !host.speakText || !k) return;
    if (host.isMuted && host.isMuted()) return;
    const now = K.t || 0;
    const cd = opts.cd ?? 3.2;
    const force = !!opts.force;
    if (!force) {
      if ((k._voiceCd || 0) > now) return;
      if ((K.voiceGlobalCd || 0) > now) return;
    }
    const ch = host.CHARS && host.CHARS[k.key];
    const kl = KART_VOICE_LINES[k.key];
    const vl = ch && ch.voiceLines;
    const text = (kl && kl[lineKey]) || (vl && vl[lineKey]) || (ch && ch.win && ch.win[1]) || "";
    if (!text) return;
    const vp = (ch && ch.voiceProfile) || {};
    const audioUrl = host.hasVoiceFile && host.hasVoiceFile(k.key) ? `assets/voices/${k.key}/${lineKey}.mp3?v=el2` : null;
    const P = host.VOICE_PRIO || { AMBIENT: 1, ACTION: 2, IMPACT: 3, CLIMAX: 4, CRITICAL: 5 };
    const prio = opts.prio ?? P.ACTION;
    const isFemale = k.key === "javi";
    k._voiceCd = now + cd;
    K.voiceGlobalCd = now + (opts.globalCd ?? 2.0);
    host.speakText(text, vp.basePitch || 1.0, vp.baseRate || 1.05, prio >= P.CLIMAX, isFemale, {
      speaker: k.key,
      audioUrl,
      prio,
      forceInterrupt: force,
      category: opts.tag || lineKey,
      blipFreq: vp.blipFreq || 200,
      lang: lineKey === "intro" && vp.introLang ? vp.introLang : null,
    });
    K.voiceToast = {
      key: k.key,
      name: (ch && ch.short) || k.name || k.key.toUpperCase(),
      tag: opts.tag || "",
      text,
      col: opts.col || "#ffe14a",
      t: 0,
      life: opts.life || 3.0,
    };
  }

  function kartAnnounce(kind) {
    if (!host || !host.speakText) return;
    if (host.isMuted && host.isMuted()) return;
    const P = host.VOICE_PRIO || { CLIMAX: 4 };
    const MAP = {
      cd_3: ["¡TRES!", "assets/voices/announcer/cd_3.mp3?v=el2"],
      cd_2: ["¡DOS!", "assets/voices/announcer/cd_2.mp3?v=el2"],
      cd_1: ["¡UNO!", "assets/voices/announcer/cd_1.mp3?v=el2"],
      go: ["¡PELEA CONCHETUMADRE!", "assets/voices/announcer/pelea.mp3?v=el2"],
    };
    const entry = MAP[kind];
    if (!entry) return;
    host.speakText(entry[0], 0.85, 1.1, true, false, {
      audioUrl: entry[1],
      prio: P.CLIMAX,
      forceInterrupt: true,
    });
  }

  function drawVoiceToast(split) {
    const vt = K.voiceToast;
    if (!vt) return;
    if (vt.t >= vt.life) {
      K.voiceToast = null;
      return;
    }
    const g = host.ctx;
    const alpha = vt.t < 0.15 ? vt.t / 0.15 : vt.t > vt.life - 0.35 ? clamp((vt.life - vt.t) / 0.35, 0, 1) : 1;
    const bw = 620, bh = 68;
    const bx = 640 - bw / 2;
    const by = split ? 360 - bh / 2 : 636;
    g.save();
    g.globalAlpha = alpha;
    g.fillStyle = "rgba(14, 10, 32, 0.92)";
    g.fillRect(bx, by, bw, bh);
    g.strokeStyle = vt.col;
    g.lineWidth = 3;
    g.strokeRect(bx, by, bw, bh);

    // Retrato pequeño del piloto
    const head = loadHead(vt.key);
    if (head && head.complete && head.naturalWidth > 0) {
      g.drawImage(head, bx + 8, by + 6, 56, 56);
    }
    const tx = bx + 76;
    const header = vt.tag ? `${vt.name}  ·  ${vt.tag}` : vt.name;
    txt(header, tx, by + 20, 10, vt.col, "left");
    const quote = vt.text.length > 52 ? vt.text.slice(0, 50) + "…" : vt.text;
    txt(`"${quote}"`, tx, by + 46, 10, "#ffffff", "left");
    g.restore();
  }

  /* ---------------- entrada ---------------- */
  const down = (...ks) => ks.some((k) => host.keys.has(k));
  const hit = (...ks) => ks.some((k) => host.pressed.has(k));
  const padPrev = [{}, {}];
  const padNow = [{}, {}];
  function readPads() {
    const pads = (navigator.getGamepads && navigator.getGamepads()) || [];
    let slot = 0;
    for (let i = 0; i < pads.length && slot < 2; i++) {
      const p = pads[i];
      if (!p || !p.connected) continue;
      padPrev[slot] = padNow[slot];
      const b = (n) => !!(p.buttons[n] && p.buttons[n].pressed);
      const ax = p.axes[0] || 0;
      padNow[slot] = {
        steer: Math.abs(ax) > 0.18 ? ax : b(14) ? -1 : b(15) ? 1 : 0,
        up: b(12) || (p.axes[1] || 0) < -0.5,
        down: b(13) || (p.axes[1] || 0) > 0.5,
        gas: b(0) || b(7),
        brake: b(1) || b(6),
        drift: b(5) || b(4),
        turbo: b(2) || b(3),
        start: b(9),
        back: b(8),
      };
      slot++;
    }
    for (; slot < 2; slot++) {
      padPrev[slot] = padNow[slot];
      padNow[slot] = {};
    }
  }
  const padHit = (slot, btn) => !!(padNow[slot][btn] && !padPrev[slot][btn]);
  const padHitDir = (slot, dir) => {
    if (dir === "left") return padNow[slot].steer < -0.5 && !(padPrev[slot].steer < -0.5);
    if (dir === "right") return padNow[slot].steer > 0.5 && !(padPrev[slot].steer > 0.5);
    return padHit(slot, dir);
  };

  // slot: 0 = J1, 1 = J2 ; solo = un jugador (acepta ambos esquemas)
  function raceInput(slot, solo) {
    const pd = padNow[slot] || {};
    const pd2 = solo ? padNow[1] || {} : {};
    let L, R, G, B, D, Tb;
    if (solo) {
      L = down("a", "arrowleft");
      R = down("d", "arrowright");
      G = down("w", "arrowup", "x");
      B = down("s", "arrowdown", "z");
      D = down("f", " ", "shift", "k", "c");
      Tb = hit("g", "l", "e", "v");
    } else if (slot === 0) {
      L = down("a");
      R = down("d");
      G = down("w");
      B = down("s");
      D = down("f", "shift");
      Tb = hit("g", "e");
    } else {
      L = down("arrowleft");
      R = down("arrowright");
      G = down("arrowup");
      B = down("arrowdown");
      D = down("k", "enter");
      Tb = hit("l", "o");
    }
    let steer = (R ? 1 : 0) - (L ? 1 : 0);
    if (pd.steer) steer = pd.steer;
    else if (pd2.steer) steer = pd2.steer;
    const tc = (solo || slot === 0) && host && host.touch && host.touch.active ? host.touch : null;
    if (tc) {
      const sx = host.getStickX ? host.getStickX() : 0;
      if (Math.abs(sx) > 0.12) steer = sx;
      if (tc.held && tc.held.has("kartGas")) G = true;
      if (tc.held && tc.held.has("kartBrake")) B = true;
      if (tc.held && tc.held.has("kartDrift")) D = true;
      if (tc.tapped && tc.tapped.has("kartTurbo")) Tb = true;
    }
    return {
      steer: clamp(steer, -1, 1),
      gas: G || !!pd.gas || !!pd2.gas,
      brake: B || !!pd.brake || !!pd2.brake,
      drift: D || !!pd.drift || !!pd2.drift,
      turbo: Tb || padHit(slot, "turbo") || (solo && padHit(1, "turbo")),
    };
  }

  /* ---------------- estado del modo ---------------- */
  const KART_DIFFS = [
    { short: "50CC", name: "50CC · FÁCIL (PASEO)", col: "#59ff9a", speedScale: 0.90, aiSkill: 0.80 },
    { short: "100CC", name: "100CC · NORMAL (ARCADE)", col: "#ffd23b", speedScale: 1.00, aiSkill: 0.90 },
    { short: "150CC", name: "150CC · DIFÍCIL (PRO)", col: "#ff9f3b", speedScale: 1.08, aiSkill: 0.98 },
    { short: "200CC", name: "200CC · BRUTAL (TURBO)", col: "#ff4a5a", speedScale: 1.16, aiSkill: 1.06 },
  ];

  const K = {
    state: "title", // title | select | race | results
    t: 0,
    menuIdx: 0,
    diffIdx: 1,
    trackIdx: 0,
    players: 1,
    sel: [0, 1],
    selReady: [false, false],
    karts: [],
    phase: "count",
    phaseT: 0,
    raceT: 0,
    paused: false,
    pauseIdx: 0,
    finishOrder: [],
    doneT: 0,
    cams: [],
    roster: [],
    particles: [],
  };

  function availableRoster() {
    const R = (host.ROSTER || []).filter((k) => host.CHARS && host.CHARS[k]);
    return R.filter((k) => !(host.isLocked && host.isLocked(k)));
  }

  function makeKart(key, human, slot) {
    return {
      key, human, slot,
      name: (host.CHARS[key] && (host.CHARS[key].short || host.CHARS[key].name)) || key.toUpperCase(),
      col: (host.CHARS[key] && host.CHARS[key].primaryCol) || "#fff",
      x: 0, y: 0, ang: 0, moveAng: 0, speed: 0, z: 0, vz: 0,
      steerVis: 0,
      drift: 0, driftCharge: 0, driftDir: 0,
      boostT: 0, bumpT: 0, spinT: 0,
      item: null, uses: 0, rollT: 0, rollItem: null, shieldT: 0, hitT: 0,
      idx: 0, lap: 0, halfway: false, progress: 0,
      finished: false, finishT: 0, place: 0,
      lapStart: 0, bestLap: 0, lastLapT: 0,
      ai: { off: (rnd() - 0.5) * 0.6, skill: 0.9 + rnd() * 0.08, phase: rnd() * 10, itemCd: 0, itemHeld: 0 },
      startHeld: 0,
    };
  }

  function startRace() {
    buildTrackIfNeeded();
    seed = (Date.now() & 0xffff) + 7;
    const roster = availableRoster();
    const humanKeys = K.players === 2 ? [roster[K.sel[0]], roster[K.sel[1]]] : [roster[K.sel[0]]];
    const cpuKeys = roster.filter((k) => !humanKeys.includes(k));
    for (let i = cpuKeys.length - 1; i > 0; i--) {
      const j = (rnd() * (i + 1)) | 0;
      [cpuKeys[i], cpuKeys[j]] = [cpuKeys[j], cpuKeys[i]];
    }
    const total = 8;
    const list = [];
    cpuKeys.slice(0, total - humanKeys.length).forEach((k) => list.push(makeKart(k, false, -1)));
    humanKeys.forEach((k, i) => list.push(makeKart(k, true, i)));
    // grilla escalonada (los humanos parten atrás, como en el GP clásico)
    const Wd = T.def.width;
    list.forEach((k, i) => {
      const row = i >> 1;
      const lane = i & 1 ? 1 : -1;
      const idx = (T.n - 4 - row * 4 + T.n) % T.n;
      const a = T.ca[idx];
      const off = lane * Wd * 0.22 + (row & 1 ? 3 : 0) * lane;
      k.x = T.cx[idx] + Math.cos(a + Math.PI / 2) * off;
      k.y = T.cy[idx] + Math.sin(a + Math.PI / 2) * off;
      k.ang = k.moveAng = a;
      k.idx = idx;
      k.lap = 0;
      k.progress = idx - T.n;
      kartFrames(k.key);
    });
    K.karts = list;
    K.cams = list.filter((k) => k.human).map((k) => ({ k, x: k.x, y: k.y, ang: k.ang }));
    K.phase = "count";
    K.phaseT = 0;
    K.raceT = 0;
    K.paused = false;
    K.finishOrder = [];
    K.doneT = 0;
    K.particles = [];
    K.items = [];
    K.quakeT = 0;
    K.voiceToast = null;
    K.voiceGlobalCd = 0;
    K.cdVoiced = -1;
    host.clearSpeech && host.clearSpeech();
    buildItemBoxes();
    K.state = "race";
    audioInit();
  }

  let builtFor = null;
  function buildTrackIfNeeded() {
    const def = TRACKS[K.trackIdx] || TRACKS[0];
    if (builtFor === def.id) return;
    buildTrack(def);
    builtFor = def.id;
  }

  /* ---------------- física ---------------- */
  function nearestIdx(k) {
    let best = k.idx, bd = Infinity;
    for (let d = -24; d <= 24; d++) {
      const i = (k.idx + d + T.n) % T.n;
      const dx = T.cx[i] - k.x, dy = T.cy[i] - k.y;
      const dd = dx * dx + dy * dy;
      if (dd < bd) {
        bd = dd;
        best = i;
      }
    }
    if (bd > 160 * 160) {
      for (let i = 0; i < T.n; i++) {
        const dx = T.cx[i] - k.x, dy = T.cy[i] - k.y;
        const dd = dx * dx + dy * dy;
        if (dd < bd) {
          bd = dd;
          best = i;
        }
      }
    }
    return best;
  }

  function aiInput(k, leaderProg, humanProg) {
    const ai = k.ai;
    const look = 10 + ((Math.abs(k.speed) / MAXV) * 9) | 0;
    const ti = (k.idx + look) % T.n;
    const a = T.ca[ti] + Math.PI / 2;
    const lat = (ai.off + Math.sin(K.raceT * 0.35 + ai.phase) * 0.25) * T.def.width * 0.4;
    const tx = T.cx[ti] + Math.cos(a) * lat, ty = T.cy[ti] + Math.sin(a) * lat;
    const want = Math.atan2(ty - k.y, tx - k.x);
    const diff = wrapAng(want - k.ang);
    // curvatura hacia adelante para frenar antes de horquillas
    const ahead = (k.idx + look * 2) % T.n;
    const curv = Math.abs(wrapAng(T.ca[ahead] - T.ca[k.idx]));
    const tooFast = curv > 1.5 && k.speed > MAXV * 0.78;
    const turbo = aiWantsItem(k, curv, diff);
    return { steer: clamp(diff * 2.6, -1, 1), gas: !tooFast || Math.abs(diff) < 0.3, brake: tooFast && Math.abs(diff) > 0.5, drift: false, turbo };
  }

  function updateKart(k, inp, dt) {
    const df = KART_DIFFS[K.diffIdx] || KART_DIFFS[1];
    const s = surfAt(k.x, k.y);
    let maxV = MAXV * df.speedScale * (s === 1 ? 0.45 : s === 2 ? 0.93 : 1);
    if (!k.human) {
      // dificultad + goma elástica respecto al mejor humano
      const hp = K.bestHumanProg;
      const gap = k.progress - hp;
      let rb = 1;
      if (gap > 60) rb = 0.9;
      else if (gap < -60) rb = 1.07;
      maxV *= (k.ai.skill * (df.aiSkill / 0.93)) * rb;
    }
    if (k.boostT > 0) {
      k.boostT -= dt;
      maxV = Math.max(maxV, MAXV * 1.42);
      if (s === 1) maxV = MAXV * 1.1;
      k.speed = Math.max(k.speed, Math.min(maxV, k.speed + MAXV * 3 * dt));
    }
    if (k.spinT > 0) {
      k.spinT -= dt;
      k.ang += 9 * dt;
      inp = { steer: 0, gas: false, brake: false, drift: false, turbo: false };
    }
    if (K.phase !== "go" || k.finished) {
      if (k.finished && !k.human) inp = { ...inp, gas: true };
      else if (k.finished) inp = aiInput(k);
      if (K.phase !== "go") inp = { steer: 0, gas: false, brake: false, drift: false, turbo: false };
    }

    // poder (ítem)
    if (inp.turbo && K.phase === "go" && !k.finished) useItem(k);

    // aceleración
    if (inp.gas) k.speed = approach(k.speed, maxV, (k.speed < maxV * 0.5 ? 92 : 58) * dt);
    else if (inp.brake) k.speed = approach(k.speed, -MAXV * 0.3, 150 * dt);
    else k.speed = approach(k.speed, 0, 42 * dt);
    if (k.speed > maxV) k.speed = approach(k.speed, maxV, 170 * dt);

    // salto / derrape
    const sp = k.speed / MAXV;
    if (inp.drift && !k._driftHeld && k.z <= 0 && sp > 0.35 && K.phase === "go") {
      k.vz = 48;
      if (inp.steer) {
        k.drift = 1;
        k.driftDir = Math.sign(inp.steer);
        k.driftCharge = 0;
      }
    }
    if (k.drift && (!inp.drift || sp < 0.3 || s === 1)) {
      if (k.driftCharge > 1.7 && k.human) {
        k.boostT = Math.max(k.boostT, 0.95);
        sfx.boost();
      } else if (k.driftCharge > 0.85 && k.human) {
        k.boostT = Math.max(k.boostT, 0.5);
        sfx.boost();
      }
      k.drift = 0;
      k.driftCharge = 0;
    }
    k._driftHeld = inp.drift;
    k.vz -= 260 * dt;
    k.z = Math.max(0, k.z + k.vz * dt);
    if (k.z === 0) k.vz = 0;

    // giro
    const turnScale = clamp(Math.abs(k.speed) / (MAXV * 0.32), inp.gas || inp.brake ? 0.4 : 0, 1) * (k.speed < -1 ? -1 : 1);
    let angVel;
    if (k.drift) {
      angVel = k.driftDir * (1.55 + 0.9 * inp.steer * k.driftDir) * turnScale;
      const before = k.driftCharge;
      k.driftCharge += dt * (0.7 + 0.6 * Math.abs(inp.steer));
      if ((before < 0.85 && k.driftCharge >= 0.85) || (before < 1.7 && k.driftCharge >= 1.7)) k.human && sfx.spark();
    } else angVel = inp.steer * 2.25 * turnScale * (k.z > 0 ? 0.6 : 1);
    k.ang = wrapAng(k.ang + angVel * dt);
    k.steerVis = lerp(k.steerVis, k.drift ? k.driftDir * 1.2 : inp.steer, 1 - Math.exp(-10 * dt));

    // deslizamiento: la dirección de movimiento persigue al morro
    const grip = k.drift ? 3.4 : s === 1 ? 5 : 11;
    k.moveAng = wrapAng(k.moveAng + wrapAng(k.ang - k.moveAng) * (1 - Math.exp(-grip * dt)));
    const vx = Math.cos(k.moveAng) * k.speed, vy = Math.sin(k.moveAng) * k.speed;
    let nx = k.x + vx * dt, ny = k.y + vy * dt;

    // muros (seto) y objetos
    const blocked = (x, y) => surfAt(x, y) === 0 || objHit(x, y);
    if (blocked(nx, ny)) {
      if (!blocked(nx, k.y)) ny = k.y;
      else if (!blocked(k.x, ny)) nx = k.x;
      else {
        nx = k.x;
        ny = k.y;
      }
      k.speed *= 0.55;
      if (k.bumpT <= 0) {
        k.bumpT = 0.3;
        if (k.human) sfx.bump();
        if (Math.abs(k.speed) > MAXV * 0.45) k.speed = -k.speed * 0.4;
      }
      k.drift = 0;
    }
    k.bumpT -= dt;
    k.x = nx;
    k.y = ny;

    // placa de turbo
    if (surfAt(k.x, k.y) === 4 && k.z <= 0) {
      if (k.boostT < 0.6 && k.human) sfx.boost();
      k.boostT = Math.max(k.boostT, 0.9);
    }

    // progreso / vueltas
    const prev = k.idx;
    k.idx = nearestIdx(k);
    if (Math.abs(k.idx - T.n / 2) < T.n * 0.08) k.halfway = true;
    if (prev > T.n * 0.85 && k.idx < T.n * 0.15) {
      if (k.halfway || k.lap === 0) {
        k.lap++;
        k.halfway = false;
        if (k.lap > 1) {
          const lt = K.raceT - k.lapStart;
          k.lastLapT = lt;
          if (!k.bestLap || lt < k.bestLap) k.bestLap = lt;
        }
        k.lapStart = K.raceT;
        if (k.lap > LAPS && !k.finished) {
          k.finished = true;
          k.finishT = K.raceT;
          K.finishOrder.push(k);
          const finPlace = K.finishOrder.length;
          if (k.human) {
            sfx.lap();
            const P = (host && host.VOICE_PRIO) || { CLIMAX: 4 };
            if (finPlace === 1) {
              kartVoice(k, "win", { tag: "¡CAMPEÓN 1°!", col: "#ffd23b", prio: P.CLIMAX, force: true, life: 4.2 });
            } else if (finPlace <= 3) {
              kartVoice(k, "win", { tag: `¡PODIO ${finPlace}°!`, col: "#7dff8a", prio: P.CLIMAX, force: true, life: 3.8 });
            } else {
              kartVoice(k, "ko", { tag: `¡META ${finPlace}°!`, col: "#ff5c70", prio: P.CLIMAX, force: true, life: 3.8 });
            }
          }
        } else if (k.human && k.lap > 1) {
          sfx.lap();
          if (k.lap === LAPS) {
            kartVoice(k, "ultra", { tag: "¡ÚLTIMA VUELTA!", col: "#ff66ff", cd: 2.0, life: 3.0 });
          }
        }
      }
    } else if (prev < T.n * 0.15 && k.idx > T.n * 0.85) {
      k.lap--; // marcha atrás por la meta
    }
    k.progress = (k.lap - 1) * T.n + k.idx;

    // partículas: chispas de derrape y fuego de turbo
    if (k.human || Math.random() < 0.4) {
      if (k.drift && k.driftCharge > 0.85 && Math.random() < 0.8) {
        const col = k.driftCharge > 1.7 ? "#ff9a1a" : "#5ad1ff";
        spawnParticle(k, col, -7, 0.25);
      }
      if (k.boostT > 0 && Math.random() < 0.9) spawnParticle(k, Math.random() < 0.5 ? "#ffe14a" : "#ff5a1a", -9, 0.18);
      if (s === 1 && Math.abs(k.speed) > 30 && Math.random() < 0.3) spawnParticle(k, "#6b4a2a", -5, 0.3);
    }
  }

  function objHit(x, y) {
    for (const o of T.objects) {
      if (!o.r) continue;
      const dx = o.x - x, dy = o.y - y;
      if (dx * dx + dy * dy < (o.r + 2.4) * (o.r + 2.4)) return true;
    }
    return false;
  }

  function spawnParticle(k, col, back, life) {
    if (K.particles.length > 400) return;
    const side = (Math.random() - 0.5) * 7;
    const ca = Math.cos(k.ang), sa = Math.sin(k.ang);
    K.particles.push({
      x: k.x + ca * back - sa * side,
      y: k.y + sa * back + ca * side,
      z: 1 + Math.random() * 2,
      vz: 10 + Math.random() * 20,
      col, life, t: 0,
    });
  }

  function kartCollisions() {
    const ks = K.karts;
    for (let i = 0; i < ks.length; i++)
      for (let j = i + 1; j < ks.length; j++) {
        const a = ks[i], b = ks[j];
        const dx = b.x - a.x, dy = b.y - a.y;
        const d2 = dx * dx + dy * dy, R = KART_R * 2;
        if (d2 < R * R && d2 > 0.0001) {
          const d = Math.sqrt(d2), push = (R - d) / 2, nx = dx / d, ny = dy / d;
          a.x -= nx * push;
          a.y -= ny * push;
          b.x += nx * push;
          b.y += ny * push;
          const avg = (a.speed + b.speed) / 2;
          a.speed = lerp(a.speed, avg, 0.5) * 0.96;
          b.speed = lerp(b.speed, avg, 0.5) * 0.96;
          if ((a.human || b.human) && a.bumpT <= 0) {
            sfx.bump();
            a.bumpT = 0.25;
          }
        }
      }
  }

  function updateRace(dt) {
    if (K.phase === "count") {
      K.phaseT += dt;
      const prevSec = Math.floor(K.phaseT - dt);
      const sec = Math.floor(K.phaseT);
      if (K.cdVoiced < 0 && K.phaseT >= 0.05) {
        K.cdVoiced = 0;
        kartAnnounce("cd_3");
      }
      if (sec !== prevSec && sec >= 1 && sec <= 3) {
        sfx.beep(sec === 3);
        if (sec === 1 && K.cdVoiced < 1) { K.cdVoiced = 1; kartAnnounce("cd_2"); }
        else if (sec === 2 && K.cdVoiced < 2) { K.cdVoiced = 2; kartAnnounce("cd_1"); }
      }
      // salida turbo: acelerar justo en el último medio segundo
      for (const k of K.karts) {
        if (!k.human) continue;
        const inp = raceInput(k.slot, K.players === 1);
        if (inp.gas) k.startHeld += dt;
        else k.startHeld = 0;
      }
      if (K.phaseT >= 3) {
        K.phase = "go";
        K.phaseT = 0;
        kartAnnounce("go");
        for (const k of K.karts) {
          k.lapStart = 0;
          if (k.human && k.startHeld > 0.05 && k.startHeld < 0.6) {
            k.boostT = 1.1;
            sfx.boost();
            kartVoice(k, "power", { tag: "¡SALIDA TURBO!", col: "#ffd23b", cd: 2.5 });
          } else if (!k.human && rnd() < 0.5) k.boostT = 0.6;
        }
      }
    } else {
      K.phaseT += dt;
      K.raceT += dt;
    }
    K.bestHumanProg = Math.max(...K.karts.filter((k) => k.human).map((k) => k.progress));
    const leaderProg = Math.max(...K.karts.map((k) => k.progress));
    for (const k of K.karts) {
      const inp = k.human && !k.finished ? raceInput(k.slot, K.players === 1) : aiInput(k, leaderProg);
      updateKart(k, inp, dt);
    }
    kartCollisions();
    updatePowers(dt);
    // posiciones y detección de adelantamientos
    const prevLeader = K.karts.find((k) => k.place === 1);
    const prevLeaderWasHuman = !!(prevLeader && prevLeader.human);
    for (const k of K.karts) k._prevPlace = k.place;
    const order = [...K.karts].sort((a, b) => {
      if (a.finished && b.finished) return a.finishT - b.finishT;
      if (a.finished) return -1;
      if (b.finished) return 1;
      return b.progress - a.progress;
    });
    order.forEach((k, i) => (k.place = i + 1));
    if (K.phase === "go" && K.raceT > 2.5) {
      for (const k of order) {
        if (k.finished || !k._prevPlace || k.place === k._prevPlace) continue;
        if (k.human && k.place < k._prevPlace) {
          k._passCnt = (k._passCnt || 0) + 1;
          if (k.place === 1) {
            kartVoice(k, k._passCnt % 2 === 1 ? "kart_pass" : "super", { tag: "¡1° LUGAR!", col: "#ffd23b", cd: 4.5 });
          } else {
            kartVoice(k, k._passCnt % 3 !== 0 ? "kart_pass" : "taunt", { tag: "¡ADELANTAMIENTO!", col: "#5ad1ff", cd: 4.5 });
          }
          break;
        } else if (!k.human && k.place === 1 && k._prevPlace > 1 && prevLeaderWasHuman) {
          kartVoice(k, "kart_pass", { tag: "¡TE QUITÓ EL 1°!", col: "#ff8a4c", cd: 6.5 });
          break;
        }
      }
    }
    // partículas
    for (const p of K.particles) {
      p.t += dt;
      p.vz -= 80 * dt;
      p.z = Math.max(0, p.z + p.vz * dt);
    }
    K.particles = K.particles.filter((p) => p.t < p.life);
    // cámaras
    for (const c of K.cams) {
      const k = c.k;
      const ta = k.drift ? k.ang - k.driftDir * 0.18 : k.ang;
      c.ang = wrapAng(c.ang + wrapAng(ta - c.ang) * (1 - Math.exp(-7 * dt)));
      c.x = k.x;
      c.y = k.y;
    }
    // fin de carrera
    const humansDone = K.karts.filter((k) => k.human).every((k) => k.finished);
    if (humansDone) {
      K.doneT += dt;
      if (K.doneT > 3.5) {
        K.state = "results";
        K.t = 0;
        K.results = order.map((k) => ({ k, t: k.finished ? k.finishT : null }));
      }
    }
  }

  /* =====================================================================
     PODERES · cajas en la pista, ruleta y poderes con sabor Nimbus
     ===================================================================== */
  const POWERS = {
    nube: { name: "NUBE TURBO", spr: "nube" },
    nube3: { name: "TRIPLE NUBE", spr: "nube", uses: 3 },
    empanada: { name: "EMPANADA", spr: "empanada" },
    chancla: { name: "CHANCLA VOLADORA", spr: "chancla" },
    cono: { name: "CONO", spr: "cono" },
    escudo: { name: "ESCUDO NIMBUS", spr: "escudo" },
    terremoto: { name: "TERREMOTO", spr: "terremoto" },
  };
  const POWER_IDS = Object.keys(POWERS);
  // cómo se dibuja cada cosa activa en la pista: sprite y alto en texeles
  const POWER_DRAW = { empanada: { spr: "empanada", h: 7 }, chancla: { spr: "chancla", h: 7 }, cono: { spr: "cono", h: 8 } };
  const ITEM_SPR = {};

  function buildItemSprites() {
    const px = (q, col, x, y, w = 1, h = 1) => {
      q.fillStyle = col;
      q.fillRect(x, y, w, h);
    };
    const mk = (draw) => crisp(tileCanvas(16, 16, draw));
    ITEM_SPR.box = mk((q) => {
      for (let y = 1; y < 15; y++) px(q, y < 8 ? "#b05cff" : "#7a3cf0", 1, y, 14, 1);
      px(q, "#d9a8ff", 1, 1, 14, 2);
      px(q, "#4a1fa8", 1, 13, 14, 2);
      px(q, "#ffe14a", 1, 1, 1, 14);
      px(q, "#ffe14a", 14, 1, 1, 14);
      // signo de pregunta
      px(q, "#fff", 6, 4, 4, 1);
      px(q, "#fff", 5, 5, 2, 1);
      px(q, "#fff", 9, 5, 2, 2);
      px(q, "#fff", 8, 7, 2, 1);
      px(q, "#fff", 7, 8, 2, 2);
      px(q, "#fff", 7, 11, 2, 2);
    });
    // caras del cubo 3D: vidrio violeta con borde dorado y "?" grande
    ITEM_SPR.boxFace = tileCanvas(16, 16, (q) => {
      for (let y = 0; y < 16; y++) {
        q.fillStyle = rgbStr([lerp(196, 112, y / 15), lerp(120, 60, y / 15), 255]);
        q.fillRect(0, y, 16, 1);
      }
      q.fillStyle = "rgba(255,255,255,0.35)";
      q.fillRect(2, 2, 3, 6);
      q.fillStyle = "#ffd23b";
      q.fillRect(0, 0, 16, 1);
      q.fillRect(0, 15, 16, 1);
      q.fillRect(0, 0, 1, 16);
      q.fillRect(15, 0, 1, 16);
      q.fillStyle = "#b5801a";
      q.fillRect(0, 15, 16, 1);
      q.fillStyle = "#2a0f66";
      for (const [x, y, w, h] of [[6, 4, 4, 1], [5, 5, 2, 1], [9, 5, 2, 2], [8, 7, 2, 1], [7, 8, 2, 2], [7, 11, 2, 2]]) q.fillRect(x + 1, y + 1, w, h);
      q.fillStyle = "#ffffff";
      for (const [x, y, w, h] of [[6, 4, 4, 1], [5, 5, 2, 1], [9, 5, 2, 2], [8, 7, 2, 1], [7, 8, 2, 2], [7, 11, 2, 2]]) q.fillRect(x, y, w, h);
    });
    ITEM_SPR.boxTop = tileCanvas(16, 16, (q) => {
      q.fillStyle = "#d9a8ff";
      q.fillRect(0, 0, 16, 16);
      q.fillStyle = "#c48bff";
      q.fillRect(3, 3, 10, 10);
      q.fillStyle = "#ffe14a";
      q.fillRect(0, 0, 16, 1);
      q.fillRect(0, 0, 1, 16);
      q.fillRect(15, 0, 1, 16);
      q.fillRect(0, 15, 16, 1);
    });
    ITEM_SPR.banner = tileCanvas(96, 16, (q) => {
      for (let y = 0; y < 16; y += 4) for (let x = 0; x < 96; x += 4) {
        q.fillStyle = ((x + y) / 4) & 1 ? "#141018" : "#f4f4f4";
        q.fillRect(x, y, 4, 4);
      }
      q.fillStyle = "#e0303a";
      q.fillRect(22, 2, 52, 12);
      q.fillStyle = "#ffffff";
      q.font = "8px 'Press Start 2P', monospace";
      q.textAlign = "center";
      q.textBaseline = "middle";
      q.fillText("NIMBUS", 48, 9);
    });
    ITEM_SPR.nube = mk((q) => {
      q.fillStyle = "#f4f8ff";
      for (const [x, y, r] of [[5, 8, 3.5], [9, 6, 4], [12, 9, 3], [8, 10, 3.5]]) {
        q.beginPath();
        q.arc(x, y, r, 0, TAU);
        q.fill();
      }
      px(q, "#b8c8e8", 3, 11, 11, 1);
      px(q, "#ffd23b", 8, 7, 3, 1);
      px(q, "#ffd23b", 7, 8, 2, 2);
      px(q, "#ffd23b", 6, 10, 4, 1);
      px(q, "#ffd23b", 8, 11, 2, 2);
      px(q, "#ff8a00", 7, 13, 2, 2);
    });
    ITEM_SPR.empanada = mk((q) => {
      q.fillStyle = "#d9932f";
      q.beginPath();
      q.ellipse(8, 10, 7, 5, 0, Math.PI, TAU);
      q.fill();
      px(q, "#d9932f", 1, 10, 14, 2);
      px(q, "#f2c060", 4, 6, 7, 2);
      px(q, "#9a5a18", 1, 12, 14, 1);
      for (let x = 2; x < 15; x += 2) px(q, "#f7d790", x, 11, 1, 1); // repulgue
      px(q, "#7a4410", 6, 8, 1, 1);
      px(q, "#7a4410", 10, 8, 1, 1);
    });
    ITEM_SPR.chancla = mk((q) => {
      q.fillStyle = "#2f6fd6";
      q.beginPath();
      q.ellipse(8, 8, 4.5, 7, 0.35, 0, TAU);
      q.fill();
      q.fillStyle = "#1d4a9a";
      q.beginPath();
      q.ellipse(8.5, 9, 3, 5, 0.35, 0, TAU);
      q.fill();
      px(q, "#ffffff", 6, 4, 1, 4);
      px(q, "#ffffff", 10, 5, 1, 3);
      px(q, "#ffffff", 7, 3, 3, 1);
    });
    ITEM_SPR.cono = mk((q) => {
      q.fillStyle = "#ff7a1a";
      q.beginPath();
      q.moveTo(8, 1);
      q.lineTo(12, 13);
      q.lineTo(4, 13);
      q.closePath();
      q.fill();
      px(q, "#ffffff", 6, 6, 4, 2);
      px(q, "#ffffff", 5, 10, 6, 1);
      px(q, "#c84a00", 2, 13, 12, 2);
    });
    ITEM_SPR.escudo = mk((q) => {
      q.fillStyle = "rgba(120,230,255,0.45)";
      q.beginPath();
      q.arc(8, 8, 7, 0, TAU);
      q.fill();
      q.strokeStyle = "#7fe8ff";
      q.lineWidth = 1.5;
      q.stroke();
      px(q, "#ffffff", 4, 4, 3, 2);
      px(q, "#ffffff", 4, 6, 1, 2);
      px(q, "#ffe14a", 7, 7, 2, 2);
    });
    ITEM_SPR.terremoto = mk((q) => {
      px(q, "#8a5a32", 1, 9, 14, 6);
      px(q, "#5e9e48", 1, 8, 14, 2);
      // grieta
      px(q, "#2a1608", 7, 8, 2, 2);
      px(q, "#2a1608", 6, 10, 2, 2);
      px(q, "#2a1608", 8, 12, 2, 3);
      // ondas
      px(q, "#ffe14a", 3, 3, 1, 3);
      px(q, "#ffe14a", 12, 3, 1, 3);
      px(q, "#ff5a1a", 1, 2, 1, 4);
      px(q, "#ff5a1a", 14, 2, 1, 4);
      px(q, "#ffffff", 7, 1, 2, 4);
      px(q, "#ffffff", 7, 6, 2, 1);
    });
  }

  function buildItemBoxes() {
    K.boxes = [];
    const rows = T.def.itemRows || [0.14, 0.5, 0.74];
    const Wd = T.def.width;
    for (const f of rows) {
      const i = (f * T.n) | 0;
      const a = T.ca[i] + Math.PI / 2;
      for (const lane of [-0.36, -0.18, 0, 0.18, 0.36]) {
        K.boxes.push({ x: T.cx[i] + Math.cos(a) * lane * Wd, y: T.cy[i] + Math.sin(a) * lane * Wd, respawn: 0 });
      }
    }
  }

  // la ruleta favorece a los de atrás (como manda el género), pero con poderes propios
  function rollPower(k) {
    const n = K.karts.length;
    const f = n > 1 ? (k.place - 1) / (n - 1) : 0.5;
    let table;
    if (f < 0.2) table = { cono: 3, empanada: 3, escudo: 2, nube: 2 };
    else if (f < 0.6) table = { empanada: 3, nube: 3, chancla: 2, cono: 2, escudo: 1 };
    else table = { nube3: 3, chancla: 3, nube: 2, escudo: 1, empanada: 1, terremoto: f > 0.7 ? 1.4 : 0 };
    if (K.quakeT > 0 || K.items.some((it) => it.type === "chancla" && it.owner === k)) table.terremoto = 0;
    let tot = 0;
    for (const id in table) tot += table[id];
    let r = Math.random() * tot;
    for (const id in table) {
      r -= table[id];
      if (r <= 0) return id;
    }
    return "nube";
  }

  function hitKart(v, src) {
    if (v.finished) return false;
    if (v.shieldT > 0) {
      v.shieldT = 0;
      if (v.human) {
        sfx.shield();
        kartVoice(v, "taunt", { tag: "¡BLOQUEO CON ESCUDO!", col: "#7fe8ff", cd: 2.5 });
      }
      return true;
    }
    v.spinT = Math.max(v.spinT, 0.95);
    v.speed *= 0.25;
    v.boostT = 0;
    v.drift = 0;
    v.vz = 40;
    v.hitT = 1.2;
    if (v.human || (src && src.human)) sfx.hit();
    const P = (host && host.VOICE_PRIO) || { IMPACT: 3 };
    if (v.human) {
      v._hurtCnt = (v._hurtCnt || 0) + 1;
      const hKey = v._hurtCnt % 3 === 1 ? "kart_hit" : v._hurtCnt % 3 === 2 ? "hurt" : "dizzy";
      kartVoice(v, hKey, {
        tag: "¡TE LLEGÓ PODER!",
        col: "#ff5c70",
        prio: P.IMPACT,
        force: true,
        cd: 2.2,
      });
    } else if (src && src.human && src !== v) {
      kartVoice(src, Math.random() < 0.5 ? "fatal" : "taunt", {
        tag: "¡LE ACHUNTASTE!",
        col: "#ffd23b",
        prio: P.IMPACT,
        cd: 3.0,
      });
    }
    for (let i = 0; i < 10; i++) spawnParticle(v, i % 2 ? "#ffe14a" : "#ffffff", 0, 0.4);
    return true;
  }

  function useItem(k) {
    if (!k.item || k.rollT > 0 || k._useT === K.t) return;
    k._useT = K.t; // una sola vez por cuadro aunque la física corra en sub-pasos
    const id = k.item;
    const ca = Math.cos(k.ang), sa = Math.sin(k.ang);
    if (id === "nube" || id === "nube3") {
      k.boostT = Math.max(k.boostT, 1.25);
      if (k.human) {
        sfx.boost();
        kartVoice(k, "power", { tag: "¡NUBE TURBO!", col: "#ffe14a", cd: 3.2 });
      }
    } else if (id === "empanada") {
      K.items.push({ type: "empanada", x: k.x + ca * 8, y: k.y + sa * 8, ang: k.ang, speed: MAXV * 1.9 + Math.max(0, k.speed) * 0.4, owner: k, t: 0, bounces: 4, z: 2 });
      if (k.human) {
        sfx.throw();
        kartVoice(k, "power", { tag: "¡EMPANADA!", col: "#f2c060", cd: 3.2 });
      }
    } else if (id === "chancla") {
      const target = K.karts.find((o) => o.place === k.place - 1 && !o.finished);
      K.items.push({ type: "chancla", x: k.x + ca * 8, y: k.y + sa * 8, ang: k.ang, speed: MAXV * 1.75, owner: k, target, idx: k.idx, t: 0, z: 7 });
      if (k.human) {
        sfx.throw();
        kartVoice(k, "super", { tag: "¡CHANCLA VOLADORA!", col: "#5ad1ff", cd: 3.0 });
      }
    } else if (id === "cono") {
      K.items.push({ type: "cono", x: k.x - ca * 9, y: k.y - sa * 9, owner: k, t: 0, z: 0 });
      if (k.human) {
        sfx.ok();
        kartVoice(k, "taunt", { tag: "¡CONO TRAMPA!", col: "#ff7a1a", cd: 3.5 });
      }
    } else if (id === "escudo") {
      k.shieldT = 8;
      if (k.human) {
        sfx.shield();
        kartVoice(k, "power", { tag: "¡ESCUDO NIMBUS!", col: "#7fe8ff", cd: 3.2 });
      }
    } else if (id === "terremoto") {
      K.quakeT = 1.1;
      sfx.quake();
      const P = (host && host.VOICE_PRIO) || { CLIMAX: 4 };
      kartVoice(k, "ultra", { tag: "¡TERREMOTO!", col: "#ff5a1a", prio: P.CLIMAX, force: true, cd: 2.0 });
      for (const o of K.karts) if (o !== k && o.place < k.place) hitKart(o, k);
    }
    k.uses = Math.max(0, (k.uses || 1) - 1);
    if (k.uses <= 0) k.item = null;
    k.ai.itemHeld = 0;
  }

  function aiWantsItem(k, curv, diff) {
    const ai = k.ai;
    if (!k.item || k.rollT > 0 || K.phase !== "go") return false;
    ai.itemHeld += 1 / 60;
    if (ai.itemHeld < ai.itemCd) return false;
    const id = k.item;
    if (id === "nube" || id === "nube3") return curv < 0.3 && Math.abs(diff) < 0.2;
    if (id === "escudo" || id === "terremoto" || id === "chancla") return true;
    if (id === "empanada") {
      if (ai.itemHeld > 4) return true;
      return K.karts.some((o) => {
        if (o === k) return false;
        const dx = o.x - k.x, dy = o.y - k.y, d = Math.hypot(dx, dy);
        return d < 90 && Math.abs(wrapAng(Math.atan2(dy, dx) - k.ang)) < 0.22;
      });
    }
    if (id === "cono") {
      if (ai.itemHeld > 3) return true;
      return K.karts.some((o) => o !== k && o.place === k.place + 1 && Math.hypot(o.x - k.x, o.y - k.y) < 55);
    }
    return true;
  }

  function updatePowers(dt) {
    if (K.quakeT > 0) K.quakeT -= dt;
    // cajas
    for (const b of K.boxes) {
      if (b.respawn > 0) {
        b.respawn -= dt;
        continue;
      }
      for (const k of K.karts) {
        if ((k.x - b.x) ** 2 + (k.y - b.y) ** 2 > 8 * 8) continue;
        b.respawn = 1.4;
        for (let i = 0; i < 8; i++) spawnParticle(k, i % 2 ? "#b05cff" : "#ffe14a", 4, 0.35);
        if (!k.item && k.rollT <= 0 && !k.finished) {
          k.rollT = 1.3;
          k.rollItem = rollPower(k);
          if (k.human) sfx.spark();
        }
        break;
      }
    }
    // ruleta y temporizadores de cada kart
    for (const k of K.karts) {
      if (k.shieldT > 0) k.shieldT -= dt;
      if (k.hitT > 0) k.hitT -= dt;
      if (k.rollT > 0) {
        const before = k.rollT;
        k.rollT -= dt;
        if (k.human && Math.floor(before * 14) !== Math.floor(k.rollT * 14)) sfx.tick();
        if (k.rollT <= 0) {
          k.item = k.rollItem;
          k.uses = POWERS[k.item].uses || 1;
          k.ai.itemCd = 0.6 + Math.random() * 2.5;
          k.ai.itemHeld = 0;
          if (k.human) sfx.got();
        }
      }
    }
    // poderes en la pista
    for (const it of K.items) {
      it.t += dt;
      if (it.type === "empanada") {
        const nx = it.x + Math.cos(it.ang) * it.speed * dt, ny = it.y + Math.sin(it.ang) * it.speed * dt;
        if (surfAt(nx, ny) === 0) {
          // rebote contra el muro
          const bx = surfAt(nx, it.y) === 0, by = surfAt(it.x, ny) === 0;
          let vx = Math.cos(it.ang), vy = Math.sin(it.ang);
          if (bx || (!bx && !by)) vx = -vx;
          if (by || (!bx && !by)) vy = -vy;
          it.ang = Math.atan2(vy, vx);
          it.bounces--;
          if (it.bounces < 0) it.dead = true;
        } else {
          it.x = nx;
          it.y = ny;
        }
        if (it.t > 6) it.dead = true;
      } else if (it.type === "chancla") {
        // vuela siguiendo la pista y se lanza sobre el que va adelante
        const tg = it.target && !it.target.finished ? it.target : null;
        let tx, ty;
        if (tg && Math.hypot(tg.x - it.x, tg.y - it.y) < 70) {
          tx = tg.x;
          ty = tg.y;
        } else {
          let best = it.idx, bd = Infinity;
          for (let d = -6; d <= 30; d++) {
            const i = (it.idx + d + T.n) % T.n;
            const dd = (T.cx[i] - it.x) ** 2 + (T.cy[i] - it.y) ** 2;
            if (dd < bd) {
              bd = dd;
              best = i;
            }
          }
          it.idx = best;
          const ti = (best + 14) % T.n;
          tx = T.cx[ti];
          ty = T.cy[ti];
        }
        const want = Math.atan2(ty - it.y, tx - it.x);
        it.ang = wrapAng(it.ang + clamp(wrapAng(want - it.ang), -7 * dt, 7 * dt));
        it.x += Math.cos(it.ang) * it.speed * dt;
        it.y += Math.sin(it.ang) * it.speed * dt;
        it.z = 7 + Math.sin(it.t * 10) * 1.5;
        if (it.t > 9) it.dead = true;
      } else if (it.type === "cono") {
        if (it.t > 45) it.dead = true;
      }
      if (it.dead) continue;
      // impactos
      for (const k of K.karts) {
        if (k === it.owner && it.t < 0.6) continue;
        if (it.type === "chancla" && it.target && k !== it.target && it.t < 6) continue;
        const r = it.type === "cono" ? 5 : 5.5;
        if ((k.x - it.x) ** 2 + (k.y - it.y) ** 2 < r * r && k.z < 8) {
          hitKart(k, it.owner);
          it.dead = true;
          break;
        }
      }
    }
    // la empanada y la chancla también rompen conos
    for (const a of K.items)
      if (!a.dead && a.type !== "cono")
        for (const c of K.items)
          if (!c.dead && c.type === "cono" && (a.x - c.x) ** 2 + (a.y - c.y) ** 2 < 25) {
            a.dead = c.dead = true;
          }
    K.items = K.items.filter((it) => !it.dead);
  }

  /* ---------- objetos con volumen (polígonos proyectados, no sprites planos) ---------- */
  // punto del mundo (x, y) a altura h -> pantalla (coordenadas lógicas)
  function projH(V, vy, x, y, h) {
    const p = project(V, x, y);
    if (!p) return null;
    return { x: p.sx, y: vy + p.sy - h * p.s, s: p.s, z: p.z };
  }
  // aplica una transformación afín que lleva (0,0)->p0, (w,0)->p1, (0,h)->p3
  function affine(p0, p1, p3, w, h) {
    lctx.setTransform((RS * (p1.x - p0.x)) / w, (RS * (p1.y - p0.y)) / w, (RS * (p3.x - p0.x)) / h, (RS * (p3.y - p0.y)) / h, RS * p0.x, RS * p0.y);
  }
  const resetT = () => lctx.setTransform(RS, 0, 0, RS, 0, 0);
  function groundShadow(p, vy, rTex, a = 0.32) {
    lctx.fillStyle = `rgba(0,0,0,${a})`;
    lctx.beginPath();
    lctx.ellipse(p.sx, vy + p.sy, Math.max(1, rTex * p.s), Math.max(0.6, rTex * p.s * 0.32), 0, 0, TAU);
    lctx.fill();
  }
  // plano vertical entre (x0,y0) y (x1,y1), de altura h0 a h1, con la imagen estirada; en franjas para la perspectiva
  function drawWorldQuad(V, vy, img, x0, y0, x1, y1, h0, h1, strips, shadeA) {
    const W = img.width, H = img.height;
    const NEAR = 7; // recorte cercano: las franjas pegadas a la cámara no se dibujan (evita polígonos gigantes)
    // más franjas cuanto más ancho se ve en pantalla (evita escalones y ventanas torcidas de cerca)
    const e0 = projH(V, vy, x0, y0, h0), e1 = projH(V, vy, x1, y1, h0);
    if (!e0 && !e1) return false;
    strips = e0 && e1 ? clamp(Math.ceil(Math.abs(e1.x - e0.x) / 4), strips, 40) : 24;
    const pts = [];
    for (let i = 0; i <= strips; i++) {
      const t = i / strips;
      const x = lerp(x0, x1, t), y = lerp(y0, y1, t);
      const top = projH(V, vy, x, y, h1), bot = projH(V, vy, x, y, h0);
      pts.push(top && bot && top.z >= NEAR ? [top, bot] : null);
    }
    let any = false;
    for (let i = 0; i < strips; i++) {
      if (!pts[i] || !pts[i + 1]) continue;
      any = true;
      const sx = (W * i) / strips, sw = W / strips;
      affine(pts[i][0], pts[i + 1][0], pts[i][1], sw, H);
      lctx.drawImage(img, sx, 0, sw, H, -0.02, 0, sw + 0.35, H);
      if (shadeA > 0) {
        lctx.fillStyle = `rgba(16,10,40,${shadeA})`;
        lctx.fillRect(-0.02, 0, sw + 0.35, H);
      }
    }
    resetT();
    return any;
  }

  // caja rectangular girada (centro x,y; semiejes hx,hy; de altura z0 a z1). faces: { side: img|color, top: img|color }
  function drawCuboid(V, vy, x, y, z0, z1, hx, hy, rot, faces) {
    const c = Math.cos(rot), sn = Math.sin(rot);
    const corner = (ux, uy) => [x + ux * hx * c - uy * hy * sn, y + ux * hx * sn + uy * hy * c];
    const C = [corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1)];
    const L = [-0.6, -0.75]; // luz que viene de arriba a la izquierda del mundo
    for (let i = 0; i < 4; i++) {
      const a = C[i], b = C[(i + 1) % 4];
      const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
      const nx = mx - x, ny = my - y;
      if (nx * (V.camX - mx) + ny * (V.camY - my) <= 0) continue; // cara de espaldas
      const nl = Math.hypot(nx, ny) || 1;
      const lit = (nx * L[0] + ny * L[1]) / nl; // -1..1
      const shadeA = clamp(0.28 - lit * 0.26, 0, 0.55);
      if (faces.sides) drawWorldQuad(V, vy, faces.sides[i], a[0], a[1], b[0], b[1], z0, z1, 4, shadeA);
      else if (faces.side.width) drawWorldQuad(V, vy, faces.side, a[0], a[1], b[0], b[1], z0, z1, 2, shadeA);
      else {
        const p = [projH(V, vy, a[0], a[1], z1), projH(V, vy, b[0], b[1], z1), projH(V, vy, b[0], b[1], z0), projH(V, vy, a[0], a[1], z0)];
        if (p.some((q) => !q || q.z < 7)) continue;
        lctx.fillStyle = rgbStr(faces.side, 1.15 - shadeA);
        lctx.beginPath();
        p.forEach((q, j) => (j ? lctx.lineTo(q.x, q.y) : lctx.moveTo(q.x, q.y)));
        lctx.closePath();
        lctx.fill();
      }
    }
    // tapa superior (se ve porque la cámara va más alta que las cajas)
    if (z1 >= V.H) return; // la cámara está más baja que el techo: no se ve la tapa
    const t = C.map((q) => projH(V, vy, q[0], q[1], z1));
    if (t.some((q) => !q || q.z < 7)) return;
    if (faces.top.width) {
      affine(t[0], t[1], t[3], faces.top.width, faces.top.height);
      lctx.drawImage(faces.top, -0.2, -0.2, faces.top.width + 0.4, faces.top.height + 0.4);
      resetT();
    } else {
      lctx.fillStyle = rgbStr(faces.top, 1.1);
      lctx.beginPath();
      t.forEach((q, j) => (j ? lctx.lineTo(q.x, q.y) : lctx.moveTo(q.x, q.y)));
      lctx.closePath();
      lctx.fill();
    }
  }
  // caja de poder: cubo translúcido que gira y flota, con "?" en cada cara
  function drawItemCube(V, vy, b, p) {
    const bob = 2.4 + Math.sin(K.t * 3 + b.x) * 1;
    groundShadow(p, vy, 3.6, 0.28 + 0.1 * (1 - bob / 3.4));
    const pop = b.pop > 0 ? 1 + b.pop * 0.6 : 1;
    const hs = 3.3 * pop;
    drawCuboid(V, vy, b.x, b.y, bob, bob + hs * 2, hs, hs, K.t * 1.7 + b.x * 0.37, { side: ITEM_SPR.boxFace, top: ITEM_SPR.boxTop });
    // destello que recorre la caja
    const tp = projH(V, vy, b.x, b.y, bob + hs * 2.3);
    if (tp && Math.floor(K.t * 4 + b.y) % 6 === 0) {
      lctx.fillStyle = "rgba(255,255,255,0.9)";
      const r = Math.max(1, tp.s * 0.7);
      lctx.fillRect(tp.x - r * 2, tp.y - r / 2, r * 4, r);
      lctx.fillRect(tp.x - r / 2, tp.y - r * 2, r, r * 4);
    }
  }
  // cono de tránsito modelado: base cuadrada, cuerpo cónico sombreado y franja reflectante
  function drawCone3D(V, vy, it, p) {
    groundShadow(p, vy, 3.4);
    drawCuboid(V, vy, it.x, it.y, 0, 0.8, 3, 3, 0.4 + it.x, { side: [40, 36, 44], top: [58, 54, 64] });
    const b = projH(V, vy, it.x, it.y, 0.8), a = projH(V, vy, it.x, it.y, 8.5);
    if (!a || !b) return;
    const rx = 2.4 * b.s, ry = Math.max(0.5, rx * (V.H / b.z));
    const g = lctx.createLinearGradient(b.x - rx, 0, b.x + rx, 0);
    g.addColorStop(0, "#ffb35a");
    g.addColorStop(0.35, "#ff7a1a");
    g.addColorStop(1, "#b5420a");
    lctx.fillStyle = g;
    lctx.beginPath();
    lctx.moveTo(a.x - 0.4 * b.s, a.y);
    lctx.lineTo(a.x + 0.4 * b.s, a.y);
    lctx.lineTo(b.x + rx, b.y);
    lctx.ellipse(b.x, b.y, rx, ry, 0, 0, Math.PI);
    lctx.lineTo(b.x - rx, b.y);
    lctx.closePath();
    lctx.fill();
    // franja blanca a media altura
    const f0 = 0.38, f1 = 0.58;
    const yA = lerp(b.y, a.y, f0), yB = lerp(b.y, a.y, f1);
    const wA = lerp(rx, 0.4 * b.s, f0), wB = lerp(rx, 0.4 * b.s, f1);
    const gw = lctx.createLinearGradient(b.x - wA, 0, b.x + wA, 0);
    gw.addColorStop(0, "#ffffff");
    gw.addColorStop(1, "#a9b0c0");
    lctx.fillStyle = gw;
    lctx.beginPath();
    lctx.moveTo(b.x - wB, yB);
    lctx.lineTo(b.x + wB, yB);
    lctx.lineTo(b.x + wA, yA);
    lctx.ellipse(b.x, yA, wA, ry * (wA / rx), 0, 0, Math.PI);
    lctx.closePath();
    lctx.fill();
  }
  // proyectiles: sombra en el piso y giro sobre sí mismos (volumen al rotar)
  function drawSpinItem(spr, p, vy, hTex, z, it) {
    groundShadow(p, vy, it.type === "chancla" ? 2.6 : 3.2, it.type === "chancla" ? 0.22 : 0.3);
    const k = (p.s * hTex) / spr.height;
    const w = spr.width * k, h = spr.height * k;
    const cx = p.sx, cy = vy + p.sy - z * p.s - h / 2;
    lctx.save();
    lctx.translate(cx, cy);
    if (it.type === "chancla") lctx.rotate(K.t * 14 + it.t * 3);
    else {
      // la empanada gira como un disco: se ensancha y adelgaza, y se ve su cara de abajo más oscura
      const c = Math.cos(K.t * 16 + it.t * 5);
      lctx.scale(Math.max(0.22, Math.abs(c)), 1);
      if (c < 0) lctx.filter = "brightness(0.72)";
    }
    lctx.drawImage(spr, -w / 2, -h / 2, w, h);
    lctx.restore();
  }
  // cartel de calle como plano real en el mundo (se ve en perspectiva al pasar); por detrás se ve la plancha gris
  function drawSignPlane(V, vy, o) {
    const img = OBJ_SPR[o.kind], back = OBJ_SPR[o.kind + ":back"] || backOf(o.kind);
    const hT = OBJ_SPR.size[o.kind], wT = (img.width / img.height) * hT;
    const ux = Math.cos(o.face + Math.PI / 2), uy = Math.sin(o.face + Math.PI / 2);
    const front = Math.cos(o.face) * (V.camX - o.x) + Math.sin(o.face) * (V.camY - o.y) > 0;
    const x0 = o.x - (ux * wT) / 2, y0 = o.y - (uy * wT) / 2, x1 = o.x + (ux * wT) / 2, y1 = o.y + (uy * wT) / 2;
    const p = project(V, o.x, o.y);
    if (p) groundShadow(p, vy, wT * 0.35, 0.2);
    // (el lado izquierdo de la imagen va en +u para que el texto no salga en espejo)
    if (front) drawWorldQuad(V, vy, img, x1, y1, x0, y0, 0, hT, 6, 0);
    else drawWorldQuad(V, vy, back, x0, y0, x1, y1, 0, hT, 6, 0.1);
  }
  // edificio-hito en 3D: caja con paredes y techo, y la fachada dibujada en su cara hacia la pista
  function bodyInfo(key) {
    const k2 = key + ":body";
    if (OBJ_SPR[k2]) return OBJ_SPR[k2];
    const img = OBJ_SPR[key];
    const d = img.getContext("2d").getImageData(0, 0, img.width, img.height).data;
    let top = img.height - 1, r = 0, g = 0, b = 0, n = 0;
    for (let y = 0; y < img.height; y++) {
      let op = 0;
      for (let x = 0; x < img.width; x++) if (d[(y * img.width + x) * 4 + 3] > 0) op++;
      if (op > img.width * 0.88) {
        top = y;
        break;
      }
    }
    for (let y = top; y < img.height; y++)
      for (let x = 0; x < img.width; x += 2) {
        const i = (y * img.width + x) * 4;
        if (d[i + 3]) {
          r += d[i];
          g += d[i + 1];
          b += d[i + 2];
          n++;
        }
      }
    const info = { frac: top / img.height, col: n ? [r / n, g / n, b / n] : [180, 180, 190] };
    OBJ_SPR[k2] = info;
    return info;
  }
  function drawBuilding3D(V, vy, o) {
    const img = OBJ_SPR[o.kind];
    const hT = OBJ_SPR.size[o.kind], wT = (img.width / img.height) * hT;
    const info = bodyInfo(o.kind);
    const f = o.bldg.face, D = o.bldg.depth;
    const fx = Math.cos(f), fy = Math.sin(f), ux = -fy, uy = fx;
    const p = project(V, o.x, o.y);
    if (p) groundShadow(p, vy, wT * 0.6, 0.22);
    // caja detrás de la fachada
    const cx = o.x - fx * D / 2, cy = o.y - fy * D / 2;
    const zTop = hT * (1 - info.frac);
    const tx = bldgTextures(o, info, D, wT - 0.6, zTop);
    drawCuboid(V, vy, cx, cy, 0, zTop, D / 2 - 0.05, wT / 2 - 0.3, f, { sides: tx.sides, top: tx.roof });
    // equipos de aire acondicionado / estanque sobre el techo (piezas 3D de verdad)
    for (const u of tx.units) {
      const ux2 = cx + fx * u[0] + ux * u[1], uy2 = cy + fy * u[0] + uy * u[1];
      drawCuboid(V, vy, ux2, uy2, zTop, zTop + u[3], u[2], u[2] * 0.8, f, { side: [150, 156, 166], top: [190, 196, 206] });
    }
    // fachada (si se ve de frente)
    if (fx * (V.camX - o.x) + fy * (V.camY - o.y) > 0)
      drawWorldQuad(V, vy, img, o.x + ux * wT / 2, o.y + uy * wT / 2, o.x - ux * wT / 2, o.y - uy * wT / 2, 0, hT, 8, 0);
  }

  // texturas de muro (pisos, ventanas con marco y reflejo, zócalo, cornisa) y de techo (gravilla con pretil)
  function bldgTextures(o, info, D, W, H) {
    if (o._tx) return o._tx;
    const kind = o.kind.replace("lm:", "");
    const base = info.col;
    const windows = kind === "school" || kind === "liquidos";
    let s0 = (o.x * 7 + o.y * 13) | 0;
    const r = () => ((s0 = (s0 * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
    const wall = (len) => {
      const w = Math.max(8, Math.round(len * 3)), h = Math.max(8, Math.round(H * 3));
      return pixelTile(w, h, (x0, y0, put) => {
        const n = smoothNoise(w, h, 6, (s0 & 255) + 3);
        const floorH = 15, plinth = 5;
        for (let y = 0; y < h; y++)
          for (let x = 0; x < w; x++) {
            let t = 1 + (n[y * w + x] - 0.5) * 0.1 + (BAYER4[y & 3][x & 3] - 0.5) * 0.05;
            let c = base;
            if (y < 2) t *= 1.22; // cornisa iluminada
            else if (y < 4) t *= 0.78; // sombra bajo la cornisa
            if (y >= h - plinth) t *= 0.7; // zócalo
            if (!windows) {
              if (x % 12 === 0) t *= 0.84; // juntas de hormigón
              if (y % 10 === 0) t *= 0.9;
            } else {
              const fy = (y - 4) % floorH;
              if (fy === floorH - 1 && y < h - plinth) t *= 0.86; // línea de losa
              const col = x % 10;
              if (y > 5 && y < h - plinth - 2 && fy >= 3 && fy <= 11 && col >= 2 && col <= 7) {
                // ventana: marco claro, vidrio con reflejo diagonal y alféizar oscuro
                if (fy === 3 || col === 2 || col === 7) c = [226, 228, 232], t = 1;
                else {
                  const refl = ((x + fy) % 9) < 2;
                  c = fy < 7 ? [120, 168, 214] : [62, 92, 140];
                  if (refl) c = [200, 226, 246];
                  t = 1;
                }
                if (fy === 11) (c = [70, 64, 70]), (t = 1);
              }
            }
            put(x, y, shade(c, t));
          }
      });
    };
    const sides = [wall(D), wall(W), wall(D), wall(W)];
    const roof = pixelTile(Math.max(8, Math.round(D * 3)), Math.max(8, Math.round(W * 3)), (x0, y0, put) => {
      const w = Math.max(8, Math.round(D * 3)), h = Math.max(8, Math.round(W * 3));
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
          const edge = x < 3 || y < 3 || x >= w - 3 || y >= h - 3;
          const g = 0.92 + r() * 0.12;
          put(x, y, edge ? shade(base, x < 2 || y < 2 ? 1.12 : 0.95) : shade([128, 126, 124], g + (BAYER4[y & 3][x & 3] - 0.5) * 0.06));
        }
    });
    const units = [];
    if (windows) {
      const nu = kind === "school" ? 3 : 1;
      for (let i = 0; i < nu; i++) units.push([(r() - 0.5) * D * 0.5, (r() - 0.5) * W * 0.6, 1.6 + r() * 1.2, 1.6 + r() * 1.4]);
    }
    o._tx = { sides, roof, units };
    return o._tx;
  }

  function backOf(key) {
    const src = OBJ_SPR[key];
    const c = tileCanvas(src.width, src.height, (q) => {
      q.drawImage(src, 0, 0);
      q.globalCompositeOperation = "source-atop";
      q.fillStyle = "#5c6270";
      q.fillRect(0, 0, src.width, src.height);
      q.fillStyle = "#757c8c";
      q.fillRect(0, 0, src.width, 2);
    });
    OBJ_SPR[key + ":back"] = c;
    return c;
  }
  // arco de meta en 3D: dos pilares y un lienzo a cuadros cruzando la pista
  function addFinishArch(V, vy, list) {
    const W = T.def.width;
    const a = T.ca[0], nx = -Math.sin(a), ny = Math.cos(a);
    const half = W / 2 + 7;
    const L = [T.cx[0] - nx * half, T.cy[0] - ny * half], R = [T.cx[0] + nx * half, T.cy[0] + ny * half];
    for (const P0 of [L, R]) {
      const p = project(V, P0[0], P0[1]);
      if (!p || p.z > 520) continue;
      list.push({ z: p.z, draw: () => { groundShadow(p, vy, 3, 0.3); drawCuboid(V, vy, P0[0], P0[1], 0, 27, 1.6, 1.6, a, { side: [214, 214, 224], top: [240, 240, 248] }); } });
    }
    const c = project(V, T.cx[0], T.cy[0]);
    if (!c || c.z > 520) return;
    list.push({ z: c.z + 0.5, draw: () => {
      // de frente se lee el lienzo; si la cámara está del otro lado, se ve igual (lienzo de dos caras)
      const fwd = Math.cos(a) * (V.camX - T.cx[0]) + Math.sin(a) * (V.camY - T.cy[0]) < 0;
      if (fwd) drawWorldQuad(V, vy, ITEM_SPR.banner, L[0], L[1], R[0], R[1], 19, 27, 8, 0);
      else drawWorldQuad(V, vy, ITEM_SPR.banner, R[0], R[1], L[0], L[1], 19, 27, 8, 0.15);
    } });
  }

  function drawPowerSprite(spr, p, vy, hTex, z) {
    const k = (p.s * hTex) / spr.height;
    const w = Math.max(1, Math.round(spr.width * k)), h = Math.max(1, Math.round(spr.height * k));
    const gy = vy + p.sy;
    lctx.fillStyle = "rgba(0,0,0,0.3)";
    lctx.fillRect(Math.round(p.sx - w * 0.35), Math.round(gy - Math.max(1, k * 0.8)), Math.round(w * 0.7), Math.max(1, Math.round(k * 1.4)));
    lctx.drawImage(spr, Math.round(p.sx - w / 2), Math.round(gy - h - z * p.s), w, h);
  }

  function drawItemSlot(k, y0, h, sz) {
    const g = host.ctx;
    const S = Math.round(76 * sz);
    const x = 28, y = Math.round(y0 + h - S - 28 * sz);
    g.fillStyle = "rgba(18,12,30,0.8)";
    g.fillRect(x, y, S, S);
    g.strokeStyle = k.rollT > 0 ? "#ffe14a" : k.item ? "#ffffff" : "#5a4a8a";
    g.lineWidth = Math.max(2, 4 * sz);
    g.strokeRect(x, y, S, S);
    let id = k.item;
    if (k.rollT > 0) id = POWER_IDS[Math.floor(K.t * 14) % POWER_IDS.length];
    if (id) {
      const spr = ITEM_SPR[POWERS[id].spr];
      g.imageSmoothingEnabled = false;
      g.drawImage(spr, x + 6 * sz, y + 6 * sz, S - 12 * sz, S - 12 * sz);
      if (k.item && k.rollT <= 0) {
        txt(POWERS[id].name, x + S + 12 * sz, y + S / 2, Math.round(11 * sz), "#ffe14a", "left");
        if (k.uses > 1) txt(`x${k.uses}`, x + S - 4 * sz, y + S - 10 * sz, Math.round(12 * sz), "#ffffff", "right");
      }
    } else txt("PODER", x + S / 2, y + S / 2, Math.round(9 * sz), "#5a4a8a");
    if (k.hitT > 0 && k.human) txt("¡AUCH!", 640, y0 + h * 0.42, Math.round(26 * sz), "#ff5a7a");
    if (K.quakeT > 0) txt("¡TERREMOTO!", 640, y0 + h * 0.22, Math.round(34 * sz), "#ffb02e", "center", "#5a2a00");
  }

  /* ---------------- render Mode 7 ---------------- */
  function renderView(cam, vy, vh, P) {
    const k = cam.k;
    const boostFov = k.boostT > 0 ? 0.88 : 1;
    const F = P.F * boostFov;
    const H = P.H;
    const hz = P.hz;
    const dist = P.dist;
    const fx = Math.cos(cam.ang), fy = Math.sin(cam.ang);
    const rx = -fy, ry = fx;
    const camX = cam.x - fx * dist, camY = cam.y - fy * dist;
    const outA = T.outA, outB = T.outB;
    const mips = T.mips;
    const fog = T.fogRGB;
    for (let brow = (hz + 1) * RS; brow < vh * RS; brow++) {
      const dy = brow / RS - hz;
      const z = (H * F) / dy;
      const scale = z / F / RS; // texeles por pixel del buffer
      let wx = camX + fx * z - rx * (LW / 2) * scale * RS;
      let wy = camY + fy * z - ry * (LW / 2) * scale * RS;
      const sx = rx * scale, sy = ry * scale;
      // nivel de mipmap según cuántos texeles cubre cada pixel (evita el "ruido" a lo lejos)
      let lv = 0;
      if (scale > 1.35) lv = scale > 2.7 ? (scale > 5.4 ? 3 : 2) : 1;
      const tex = mips[lv], side = MAP >> lv;
      // neblina de distancia (perspectiva atmosférica)
      const fa = clamp((z - 200) / 640, 0, 0.42);
      const fr = fog[0] * fa, fg = fog[1] * fa, fbb = fog[2] * fa, ka = 1 - fa;
      let o = (vy * RS + brow) * BW;
      for (let col = 0; col < BW; col++) {
        const ix = wx | 0, iy = wy | 0;
        let c;
        if (ix >= 0 && iy >= 0 && ix < MAP && iy < MAP) c = tex[(iy >> lv) * side + (ix >> lv)];
        else c = (((ix >> 3) + (iy >> 3)) & 1) ? outA : outB;
        if (fa > 0) c = 0xff000000 | (((((c >> 16) & 255) * ka + fbb) | 0) << 16) | (((((c >> 8) & 255) * ka + fg) | 0) << 8) | (((c & 255) * ka + fr) | 0);
        fb[o++] = c;
        wx += sx;
        wy += sy;
      }
    }
    return { camX, camY, fx, fy, rx, ry, F, H, hz };
  }

  // cielo en bandas de degradé con tramado ordenado (estilo HDMA de la SNES), cacheado por altura
  function skyBands(hz) {
    const key = hz + ":" + (T.skyCol || []).join(",");
    if (T.skyCache[key]) return T.skyCache[key];
    const top = T.def.pal.skyTop, bot = T.skyCol || T.def.pal.sky, haze = T.def.pal.haze;
    const H = (hz + 1) * RS;
    const c = tileCanvas(BW, H, (q) => {
      const d = q.createImageData(BW, H);
      const bands = 14;
      for (let y = 0; y < H; y++) {
        const t = y / (H - 1);
        const ft = t * bands;
        for (let x = 0; x < BW; x++) {
          let b = Math.floor(ft);
          if (ft - b > BAYER4[y & 3][x & 3]) b++;
          const u = Math.min(1, b / bands);
          // arriba azul intenso -> color de cielo -> neblina clara pegada al horizonte
          const col = u < 0.75 ? [lerp(top[0], bot[0], u / 0.75), lerp(top[1], bot[1], u / 0.75), lerp(top[2], bot[2], u / 0.75)] : [lerp(bot[0], haze[0], (u - 0.75) / 0.25), lerp(bot[1], haze[1], (u - 0.75) / 0.25), lerp(bot[2], haze[2], (u - 0.75) / 0.25)];
          const i = (y * BW + x) * 4;
          d.data[i] = col[0] & 0xf8;
          d.data[i + 1] = col[1] & 0xf8;
          d.data[i + 2] = col[2] & 0xf8;
          d.data[i + 3] = 255;
        }
      }
      q.putImageData(d, 0, 0);
    });
    T.skyCache[key] = c;
    return c;
  }

  // dibuja una capa de 360°: su ancho en px equivale a una vuelta multiplicado por (ancho / 1280)
  function drawLayer(img, ang, y, drift = 0) {
    const w = img.width;
    let off = ((ang / TAU) * w + drift) % w;
    if (off < 0) off += w;
    off = Math.round(off - LW / 2);
    for (let x = -off - w; x < LW; x += w) if (x + w > 0) lctx.drawImage(img, x, y);
  }

  function drawSky(vy, vh, P, cam) {
    const hz = P.hz;
    lctx.save();
    lctx.beginPath();
    lctx.rect(0, vy, LW, vh);
    lctx.clip();
    lctx.drawImage(skyBands(hz), 0, vy, LW, hz + 1);
    // nubes: capa lenta (0,75x) que además avanza con el viento
    drawLayer(T.clouds, cam.ang, vy + Math.max(0, hz - T.panoH - 30), K.t * 2.5);
    // panorama principal: 1280 px = una vuelta completa (FOV 90° = 320 px)
    drawLayer(T.pano, cam.ang, vy + hz + 1 - T.panoH);
    // capa cercana (1,5x): se desplaza más rápido al girar -> parallax
    if (T.panoNear) drawLayer(T.panoNear, cam.ang, vy + hz + 1 - T.panoNear.height);
    // neblina en el horizonte
    const hzG = lctx.createLinearGradient(0, vy + hz - 4, 0, vy + hz + 30);
    const hc = T.def.pal.haze;
    hzG.addColorStop(0, `rgba(${hc[0]},${hc[1]},${hc[2]},0.5)`);
    hzG.addColorStop(0.25, `rgba(${hc[0]},${hc[1]},${hc[2]},0.3)`);
    hzG.addColorStop(1, `rgba(${hc[0]},${hc[1]},${hc[2]},0)`);
    lctx.fillStyle = hzG;
    lctx.fillRect(0, vy + hz - 4, LW, 34);
    lctx.restore();
  }

  function project(V, x, y) {
    const dx = x - V.camX, dy = y - V.camY;
    const z = dx * V.fx + dy * V.fy;
    if (z < 3) return null;
    const lx = dx * V.rx + dy * V.ry;
    const s = V.F / z;
    return { sx: LW / 2 + lx * s, sy: V.hz + V.H * s, s, z };
  }

  function drawSprites(V, vy, vh, cam) {
    const list = [];
    for (const o of T.objects) {
      const p = project(V, o.x, o.y);
      if (!p || p.z > 520) continue;
      if (p.sx < -90 || p.sx > LW + 90) continue;
      if (o.face !== undefined) list.push({ z: p.z, draw: () => drawSignPlane(V, vy, o) });
      else if (o.bldg) list.push({ z: p.z, draw: () => drawBuilding3D(V, vy, o) });
      else list.push({ z: p.z, draw: () => drawObject3D(V, vy, o, p) });
    }
    addFinishArch(V, vy, list);
    for (const k of K.karts) {
      const p = project(V, k.x, k.y);
      if (!p || p.z > 600) continue;
      if (p.sx < -60 || p.sx > LW + 60) continue;
      list.push({ z: p.z, draw: () => drawKart(k, p, V, vy, cam) });
    }
    for (const b of K.boxes || []) {
      if (b.respawn > 0) continue;
      const p = project(V, b.x, b.y);
      if (!p || p.z > 420 || p.sx < -40 || p.sx > LW + 40) continue;
      list.push({ z: p.z, draw: () => drawItemCube(V, vy, b, p) });
    }
    for (const it of K.items || []) {
      const p = project(V, it.x, it.y);
      if (!p || p.z > 420 || p.sx < -40 || p.sx > LW + 40) continue;
      const def = POWER_DRAW[it.type];
      if (it.type === "cono") list.push({ z: p.z - 0.2, draw: () => drawCone3D(V, vy, it, p) });
      else list.push({ z: p.z - 0.2, draw: () => drawSpinItem(ITEM_SPR[def.spr], p, vy, def.h, it.z || 0, it) });
    }
    for (const pt of K.particles) {
      const p = project(V, pt.x, pt.y);
      if (!p || p.z > 200) continue;
      list.push({
        z: p.z - 0.5,
        draw: () => {
          const sz = Math.max(1, Math.round(p.s * 0.35));
          lctx.fillStyle = pt.col;
          lctx.fillRect(Math.round(p.sx - sz / 2), Math.round(vy + p.sy - pt.z * p.s - sz), sz, sz);
        },
      });
    }
    list.sort((a, b) => b.z - a.z);
    lctx.save();
    lctx.beginPath();
    lctx.rect(0, vy, LW, vh);
    lctx.clip();
    for (const it of list) it.draw();
    lctx.restore();
  }

  /* ---------- vegetación y faroles en 3D ---------- */
  const LIGHT = [-0.62, -0.78];
  // esferas de follaje pre-dibujadas con 5 posiciones de la luz (de izquierda a derecha en pantalla)
  const PUFF = {};
  function puffSprites(kind) {
    if (PUFF[kind]) return PUFF[kind];
    const tones = kind === "pine" ? ["#0f3a22", "#18522f", "#226d3e", "#33904f", "#5fbf6f"] : ["#1b4d24", "#28682d", "#38873a", "#55a845", "#8fd062"];
    const out = [];
    for (let v = 0; v < 5; v++) {
      const lx = -1 + v * 0.5; // -1 luz desde la izquierda .. 1 desde la derecha
      let s0 = 4242 + v;
      const r = () => ((s0 = (s0 * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
      const S = 22, c = S / 2;
      const img = tileCanvas(S, S, (q) => {
        // borde irregular de hojas
        const bump = [];
        for (let i = 0; i < 16; i++) bump.push(0.82 + r() * 0.2);
        for (let y = 0; y < S; y++)
          for (let x = 0; x < S; x++) {
            const dx = (x + 0.5 - c) / (c - 1), dy = (y + 0.5 - c) / (c - 1);
            const ang = Math.atan2(dy, dx), d = Math.hypot(dx, dy);
            const bi = ((ang / TAU + 1) * 16) | 0;
            if (d > bump[bi % 16]) continue;
            const nz = Math.sqrt(Math.max(0, 1 - d * d));
            let l = dx * lx * 0.7 - dy * 0.75 + nz * 0.55 - 0.25;
            l += (BAYER4[y & 3][x & 3] - 0.5) * 0.45 + (r() - 0.5) * 0.35;
            // racimos de hojas: pequeños brillos y huecos oscuros
            if (r() < 0.06) l += 0.5;
            if (r() < 0.05) l -= 0.6;
            const ti = l > 0.75 ? 4 : l > 0.35 ? 3 : l > -0.05 ? 2 : l > -0.45 ? 1 : 0;
            q.fillStyle = tones[ti];
            q.fillRect(x, y, 1, 1);
          }
      });
      out.push(crisp(img, [14, 28, 18]));
    }
    PUFF[kind] = out;
    return out;
  }
  // forma de cada copa: [dx, dy, altura, radio] en texeles
  const TREE_PUFFS = [
    [0, 0, 19, 5.4], [3.6, 0.6, 15.5, 4.2], [-3.4, -0.8, 15.8, 4.3], [0.8, 3.4, 15, 4], [-0.6, -3.5, 15.2, 4.1],
    [2.4, 2.2, 21.5, 3.6], [-2.2, 1.8, 21, 3.4], [0.4, -2.4, 22.5, 3.3], [0, 0, 25, 3],
  ];
  function lightVariant(V) {
    const lx = LIGHT[0] * V.rx + LIGHT[1] * V.ry; // luz proyectada al eje horizontal de la pantalla
    return clamp(Math.round((lx + 1) * 2), 0, 4);
  }
  function drawObject3D(V, vy, o, p) {
    if (o.kind === "tree") return drawTree3D(V, vy, o, p);
    if (o.kind === "tree2") return drawPine3D(V, vy, o, p);
    if (o.kind === "lamp") return drawLamp3D(V, vy, o, p);
    return drawObj(o, p, vy);
  }
  function drawTree3D(V, vy, o, p) {
    if (p.z > 340) return drawObj(o, p, vy); // a lo lejos basta el dibujo plano
    if (o.rot === undefined) {
      o.rot = ((o.x * 12.9898 + o.y * 78.233) % TAU + TAU) % TAU;
      o.scl = 0.85 + (((o.x * 3.7 + o.y * 1.3) % 1) + 1) % 1 * 0.35;
    }
    const k = o.scl;
    groundShadow(p, vy, 6.2 * k, 0.3);
    drawCuboid(V, vy, o.x, o.y, 0, 13 * k, 0.9 * k, 0.9 * k, o.rot, { side: [104, 70, 40], top: [80, 52, 30] });
    const spr = puffSprites("leaf")[lightVariant(V)];
    const c = Math.cos(o.rot), sn = Math.sin(o.rot);
    const pts = [];
    for (const [dx, dy, h, r] of TREE_PUFFS) {
      const wx = o.x + (dx * c - dy * sn) * k, wy = o.y + (dx * sn + dy * c) * k;
      const q = projH(V, vy, wx, wy, h * k);
      if (q) pts.push([q, r * k]);
    }
    pts.sort((a, b) => b[0].z - a[0].z);
    for (const [q, r] of pts) {
      const d = 2 * r * q.s;
      lctx.drawImage(spr, q.x - d / 2, q.y - d / 2, d, d);
    }
  }
  function drawPine3D(V, vy, o, p) {
    if (p.z > 340) return drawObj(o, p, vy);
    if (o.scl === undefined) o.scl = 0.85 + (((o.x * 2.3 + o.y * 5.1) % 1) + 1) % 1 * 0.4;
    const k = o.scl;
    groundShadow(p, vy, 5.2 * k, 0.3);
    drawCuboid(V, vy, o.x, o.y, 0, 9 * k, 0.8 * k, 0.8 * k, 0.5, { side: [92, 60, 34], top: [70, 46, 26] });
    const lx = LIGHT[0] * V.rx + LIGHT[1] * V.ry;
    const tiers = [[6, 16, 5.6], [11, 21, 4.6], [16, 26, 3.6], [21, 31, 2.5]];
    for (const [h0, h1, r] of tiers) {
      const b = projH(V, vy, o.x, o.y, h0 * k), a = projH(V, vy, o.x, o.y, h1 * k);
      if (!a || !b) return;
      const rx = r * k * b.s, ry = Math.max(0.6, rx * (V.H - h0 * k) / b.z);
      // bandas duras de color (pixel-art) según de qué lado viene la luz
      const g = lctx.createLinearGradient(b.x - rx, 0, b.x + rx, 0);
      const L0 = lx < 0 ? "#4fae62" : "#16502c", L1 = "#247a42", L2 = lx < 0 ? "#16502c" : "#4fae62";
      g.addColorStop(0, L0);
      g.addColorStop(0.3, L0);
      g.addColorStop(0.31, L1);
      g.addColorStop(0.69, L1);
      g.addColorStop(0.7, L2);
      g.addColorStop(1, L2);
      lctx.fillStyle = g;
      lctx.beginPath();
      lctx.moveTo(a.x, a.y);
      lctx.lineTo(b.x + rx, b.y);
      lctx.ellipse(b.x, b.y, rx, ry, 0, 0, Math.PI);
      lctx.closePath();
      lctx.fill();
      // borde inferior en sombra (las ramas de abajo quedan a la sombra del piso de arriba)
      lctx.strokeStyle = "rgba(8,30,16,0.55)";
      lctx.lineWidth = Math.max(0.5, rx * 0.12);
      lctx.beginPath();
      lctx.ellipse(b.x, b.y, rx * 0.97, ry, 0, 0.1, Math.PI - 0.1);
      lctx.stroke();
    }
  }
  function drawLamp3D(V, vy, o, p) {
    if (p.z > 340) return drawObj(o, p, vy);
    groundShadow(p, vy, 1.8, 0.28);
    drawCuboid(V, vy, o.x, o.y, 0, 1.2, 1.1, 1.1, 0.3, { side: [58, 64, 76], top: [80, 88, 102] });
    drawCuboid(V, vy, o.x, o.y, 1.2, 23, 0.42, 0.42, 0.3, { side: [104, 112, 128], top: [140, 148, 164] });
    drawCuboid(V, vy, o.x, o.y, 23, 25, 1.7, 1.1, 0.3, { side: [52, 58, 70], top: [74, 80, 94] });
    const g = projH(V, vy, o.x, o.y, 22.6);
    if (g) {
      lctx.fillStyle = "rgba(255,233,160,0.95)";
      lctx.beginPath();
      lctx.ellipse(g.x, g.y, Math.max(1, 1.4 * g.s), Math.max(0.5, 0.45 * g.s), 0, 0, TAU);
      lctx.fill();
    }
  }

  function drawObj(o, p, vy) {
    const spr = OBJ_SPR[o.kind];
    const hTex = OBJ_SPR.size[o.kind];
    const k = (p.s * hTex) / spr.height;
    const w = Math.max(1, Math.round(spr.width * k)), h = Math.max(1, Math.round(spr.height * k));
    lctx.fillStyle = "rgba(0,0,0,0.25)";
    lctx.fillRect(Math.round(p.sx - w * 0.35), Math.round(vy + p.sy - Math.max(1, k)), Math.round(w * 0.7), Math.max(1, Math.round(k * 1.5)));
    lctx.drawImage(spr, Math.round(p.sx - w / 2), Math.round(vy + p.sy - h), w, h);
  }

  function drawKart(k, p, V, vy, cam) {
    const frames = kartFrames(k.key);
    const bearing = Math.atan2(k.y - V.camY, k.x - V.camX);
    let rel = wrapAng(k.ang - bearing + k.steerVis * 0.32);
    let fi = Math.round((rel / TAU) * NFRAMES);
    fi = ((fi % NFRAMES) + NFRAMES) % NFRAMES;
    const spr = frames[fi];
    // sombra
    lctx.fillStyle = "rgba(0,0,0,0.35)";
    const shw = Math.round(7.5 * p.s), shh = Math.max(1, Math.round(2.2 * p.s));
    lctx.beginPath();
    lctx.ellipse(Math.round(p.sx), Math.round(vy + p.sy), shw / 2, shh / 2 + 0.5, 0, 0, TAU);
    lctx.fill();
    // traqueteo de motor
    const bob = k.speed > 5 && Math.floor(K.t * 30 + k.slot) % 2 ? 1 : 0;
    const zoff = k.z * p.s;
    const top = drawKartFrame(lctx, spr, p.sx, vy + p.sy - zoff - bob, p.s).top;
    if (k.shieldT > 0 && (k.shieldT > 1.5 || Math.floor(K.t * 12) % 2)) {
      const r = Math.max(3, 5.4 * p.s), cy = vy + p.sy - zoff - r * 0.8;
      lctx.strokeStyle = "rgba(120,230,255,0.9)";
      lctx.fillStyle = "rgba(120,230,255,0.18)";
      lctx.lineWidth = Math.max(1, p.s * 0.6);
      lctx.beginPath();
      lctx.ellipse(Math.round(p.sx), Math.round(cy), r, r * 0.95, 0, 0, TAU);
      lctx.fill();
      lctx.stroke();
    }
    // nombre sobre los rivales cercanos
    if (k !== cam.k && p.z < 90) {
      lctx.fillStyle = k.col;
      lctx.fillRect(Math.round(p.sx - 1), Math.round(top - 4), 3, 2);
    }
  }

  function viewParams(split) {
    return split ? { F: 160, H: 11, hz: 26, dist: 30 } : { F: 160, H: 17, hz: 58, dist: 34 };
  }

  function renderRace() {
    const split = K.players === 2;
    const P = viewParams(split);
    const vh = split ? LH / 2 : LH;
    const views = [];
    K.cams.forEach((cam, i) => {
      const vy = split ? i * vh : 0;
      views.push({ cam, vy, V: renderView(cam, vy, vh, P) });
    });
    lctx.putImageData(frameImg, 0, 0);
    for (const v of views) {
      drawSky(v.vy, vh, P, v.cam);
      drawSprites(v.V, v.vy, vh, v.cam);
    }
    if (split) {
      lctx.fillStyle = "#120c1e";
      lctx.fillRect(0, vh - 1, LW, 2);
    }
    host.ctx.imageSmoothingEnabled = false;
    const shake = K.quakeT > 0 ? Math.round((Math.random() - 0.5) * 14 * Math.min(1, K.quakeT)) : 0;
    host.ctx.drawImage(low, shake, shake ? Math.round((Math.random() - 0.5) * 10) : 0, LW * SCALE, LH * SCALE);
    // HUD en alta resolución
    views.forEach((v) => drawHud(v.cam.k, v.vy * SCALE, vh * SCALE, split));
    drawMinimap(split);
    drawCountdown(split);
    drawVoiceToast(split);
  }

  /* ---------------- HUD / texto ---------------- */
  function txt(s, x, y, size, col = "#fff", align = "center", sh = "#120c1e") {
    const g = host.ctx;
    g.font = `${size}px 'Press Start 2P', monospace`;
    g.textAlign = align;
    g.textBaseline = "middle";
    const o = Math.max(2, Math.round(size / 8));
    g.fillStyle = sh;
    g.fillText(s, x + o, y + o);
    g.fillText(s, x - 1, y + o);
    g.fillStyle = col;
    g.fillText(s, x, y);
  }
  const fmtT = (t) => {
    if (t == null) return "--:--.--";
    const m = Math.floor(t / 60), s = Math.floor(t % 60), c = Math.floor((t * 100) % 100);
    return `${m}:${String(s).padStart(2, "0")}.${String(c).padStart(2, "0")}`;
  };
  const ord = (n) => `${n}°`;

  function drawHud(k, y0, h, split) {
    const sz = split ? 0.72 : 1;
    const g = host.ctx;
    // posición grande
    const placeCol = k.place === 1 ? "#ffd23b" : k.place <= 3 ? "#ffffff" : "#ff8a8a";
    const px = split ? 1280 - 185 : 1280 - 30; // en 2P se corre a la izquierda del minimapa
    txt(`/${K.karts.length}`, px, y0 + h - 40 * sz, Math.round(20 * sz), placeCol, "right");
    txt(String(k.place), px - 64 * sz, y0 + h - 56 * sz, Math.round(64 * sz), placeCol, "right");
    // vuelta y tiempo
    const lap = clamp(k.lap, 1, LAPS);
    txt(`VUELTA ${lap}/${LAPS}`, 28, y0 + 30 * sz, Math.round(20 * sz), "#ffe14a", "left");
    txt(fmtT(k.finished ? k.finishT : K.raceT), 28, y0 + 64 * sz, Math.round(18 * sz), "#ffffff", "left");
    if (k.bestLap) txt(`MEJOR ${fmtT(k.bestLap)}`, 28, y0 + 94 * sz, Math.round(12 * sz), "#9fe3ff", "left");
    drawItemSlot(k, y0, h, sz);
    // velocímetro
    const kmh = Math.max(0, Math.round((k.speed / MAXV) * 150));
    txt(`${kmh} KM/H`, 1280 - 30, y0 + (split ? 30 : 72) * sz, Math.round(14 * sz), k.boostT > 0 ? "#ff9a1a" : "#ffffff", "right");
    if (k.drift) {
      const c = k.driftCharge > 1.7 ? "#ff9a1a" : k.driftCharge > 0.85 ? "#5ad1ff" : "#cccccc";
      txt("DERRAPE", 1280 - 30, y0 + (split ? 60 : 102) * sz, Math.round(12 * sz), c, "right");
    }
    if (split) txt(`J${k.slot + 1} · ${k.name}`, 640, y0 + 22, 12, k.slot ? "#59ff9a" : "#ff6a6a");
    if (k.finished) {
      txt("¡META!", 640, y0 + h / 2 - 20, Math.round(56 * sz), "#ffe14a");
      txt(`${ord(k.place)} LUGAR`, 640, y0 + h / 2 + 40 * sz, Math.round(24 * sz), "#ffffff");
    } else if (k.lap === LAPS && K.raceT - k.lapStart < 2.5 && K.phase === "go") {
      txt("¡ÚLTIMA VUELTA!", 640, y0 + h * 0.3, Math.round(30 * sz), "#ff5a7a");
    } else if (k.lap > 1 && K.raceT - k.lapStart < 2) {
      txt(`VUELTA ${k.lap}`, 640, y0 + h * 0.3, Math.round(28 * sz), "#ffe14a");
    }
  }

  function drawMinimap(split) {
    const g = host.ctx;
    const S = split ? 150 : 190;
    const x0 = split ? 1280 - S - 14 : 1280 - S - 24, y0 = split ? 360 - S / 2 : 720 - S - 150;
    g.globalAlpha = 0.85;
    g.drawImage(T.mini, x0, y0, S, S);
    g.globalAlpha = 1;
    const sc = S / MAP;
    const ks = [...K.karts].sort((a, b) => (a.human ? 1 : 0) - (b.human ? 1 : 0));
    for (const k of ks) {
      const r = k.human ? 6 : 4;
      g.fillStyle = "#120c1e";
      g.fillRect(x0 + k.x * sc - r - 1, y0 + k.y * sc - r - 1, r * 2 + 2, r * 2 + 2);
      g.fillStyle = k.human ? (k.slot ? "#59ff9a" : "#ff4a5a") : k.col;
      g.fillRect(x0 + k.x * sc - r, y0 + k.y * sc - r, r * 2, r * 2);
    }
  }

  function drawCountdown(split) {
    if (K.phase === "count") {
      const n = 3 - Math.floor(K.phaseT);
      const f = K.phaseT % 1;
      const size = Math.round(lerp(150, 90, f));
      if (K.phaseT >= 0.0) txt(String(n), 640, split ? 360 : 300, size, "#ffe14a");
      // semáforo
      const g = host.ctx;
      const bx = 640 - 90, by = split ? 300 : 120;
      if (!split) {
        g.fillStyle = "#120c1e";
        g.fillRect(bx, by - 30, 180, 60);
        for (let i = 0; i < 3; i++) {
          const lit = Math.floor(K.phaseT) >= i;
          g.fillStyle = lit ? "#ff3b3b" : "#3a1a1a";
          g.beginPath();
          g.arc(bx + 30 + i * 60, by, 20, 0, TAU);
          g.fill();
        }
      }
      txt(`${T.def.name}`, 640, split ? 470 : 470, 18, "#ffffff");
      if (T.def.credit) txt(T.def.credit, 640, split ? 500 : 500, 9, "#d8d2f0");
    } else if (K.phase === "go" && K.phaseT < 1.2) {
      txt("¡YA!", 640, split ? 360 : 300, 120, "#7dff8a");
    }
  }

  /* ---------------- pantallas: título del modo ---------------- */
  const BG = { t: 0 };
  function drawMenuBg() {
    const g = host.ctx;
    // fondo: la pista vista en Mode 7 rotando lentamente
    buildTrackIfNeeded();
    BG.t += 1 / 60;
    const k = 60 + ((BG.t * 40) | 0) % T.n;
    const i = Math.floor(BG.t * 10) % T.n;
    const cam = { k: { boostT: 0 }, x: T.cx[i], y: T.cy[i], ang: T.ca[(i + 6) % T.n] };
    const P = { F: 160, H: 40, hz: 50, dist: 40 };
    const V = renderView(cam, 0, LH, P);
    lctx.putImageData(frameImg, 0, 0);
    drawSky(0, LH, P, cam);
    const list = [];
    for (const o of T.objects) {
      const p = project(V, o.x, o.y);
      if (p && p.z < 500 && p.sx > -40 && p.sx < LW + 40) list.push({ z: p.z, o, p });
    }
    list.sort((a, b) => b.z - a.z).forEach((it) => (it.o.face !== undefined ? drawSignPlane(V, 0, it.o) : it.o.bldg ? drawBuilding3D(V, 0, it.o) : drawObject3D(V, 0, it.o, it.p)));
    g.imageSmoothingEnabled = false;
    g.drawImage(low, 0, 0, 1280, 720);
    g.fillStyle = "rgba(14, 10, 34, 0.72)";
    g.fillRect(0, 0, 1280, 720);
    void k;
  }

  function kartRoundRect(g, x, y, w, h, r) {
    g.beginPath();
    g.moveTo(x + r, y);
    g.lineTo(x + w - r, y);
    g.quadraticCurveTo(x + w, y, x + w, y + r);
    g.lineTo(x + w, y + h - r);
    g.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    g.lineTo(x + r, y + h);
    g.quadraticCurveTo(x, y + h, x, y + h - r);
    g.lineTo(x, y + r);
    g.quadraticCurveTo(x, y, x + r, y);
    g.closePath();
  }

  function mouseIn(x, y, w, h) {
    const m = host && host.mouse;
    return !!(m && m.x >= x && m.x <= x + w && m.y >= y && m.y <= y + h);
  }

  function sceneTitle() {
    drawMenuBg();
    const g = host.ctx;
    const m = host && host.mouse;

    // Título estilo Modo Historia Arcade (game.js)
    txt("NIMBUS KART", 640, 52, 50, "#ffd23b", "center", "#b8202f");
    txt("GRAN PREMIO · MODO 7 · 16-BIT", 640, 92, 12, "#9fe3ff");

    // Barra de dificultad / cilindrada (homologada con sceneMenu de game.js)
    const barW = 640;
    const barX = 640 - barW / 2;
    const barY = 114;
    const pillGap = 10;
    const pillW = (barW - pillGap * 3) / 4;
    const pillH = 30;

    if (K.menuIdx !== 2) {
      if (hit("arrowleft", "a") || padHitDir(0, "left")) {
        K.diffIdx = (K.diffIdx + KART_DIFFS.length - 1) % KART_DIFFS.length;
        sfx.move();
      }
      if (hit("arrowright", "d") || padHitDir(0, "right")) {
        K.diffIdx = (K.diffIdx + 1) % KART_DIFFS.length;
        sfx.move();
      }
    }
    if (hit("tab") || padHit(0, "drift")) {
      K.diffIdx = (K.diffIdx + 1) % KART_DIFFS.length;
      sfx.move();
    }

    for (let i = 0; i < KART_DIFFS.length; i++) {
      const df = KART_DIFFS[i];
      const px = barX + i * (pillW + pillGap);
      const active = i === K.diffIdx;
      const hover = mouseIn(px, barY, pillW, pillH);
      g.save();
      kartRoundRect(g, px, barY, pillW, pillH, 8);
      g.fillStyle = active ? df.col : hover ? "rgba(52, 38, 96, 0.95)" : "rgba(24, 18, 52, 0.9)";
      g.fill();
      g.lineWidth = active ? 3 : 1.5;
      g.strokeStyle = active ? "#ffffff" : df.col;
      g.stroke();
      g.restore();
      txt(df.short, px + pillW / 2, barY + pillH / 2 + 1, 11, active ? "#120c24" : df.col, "center", null);
      if (m && m.clicked && hover && K.diffIdx !== i) {
        K.diffIdx = i;
        sfx.ok();
      }
    }

    txt(
      `CILINDRADA (← → / TAB): ${KART_DIFFS[K.diffIdx].name}`,
      640,
      barY + pillH + 18,
      10,
      KART_DIFFS[K.diffIdx].col
    );

    const tr = TRACKS[K.trackIdx];
    const items = [
      { label: "1 JUGADOR · GRAN PREMIO", action: () => startSelect(1) },
      { label: "2 JUGADORES · PANTALLA DIVIDIDA", action: () => startSelect(2), split: true },
      { label: `◀ CIRCUITO: ${tr.name} ▶`, action: () => changeTrack(1), isTrack: true },
      { label: "VOLVER AL MENÚ PRINCIPAL", action: () => exitToGame() },
    ];
    const changeTrack = (d) => {
      K.trackIdx = (K.trackIdx + d + TRACKS.length) % TRACKS.length;
      sfx.move();
      host.setMusic && host.setMusic(TRACKS[K.trackIdx].music);
    };
    const startSelect = (players) => {
      K.players = players;
      K.state = "select";
      K.selReady = [false, false];
      const R = availableRoster();
      K.sel = [0, Math.min(1, R.length - 1)];
      sfx.ok();
      audioInit();
    };

    if (K.menuIdx === 2) {
      if (hit("arrowleft", "a") || padHitDir(0, "left")) changeTrack(-1);
      if (hit("arrowright", "d") || padHitDir(0, "right")) changeTrack(1);
    }
    if (hit("arrowup", "w") || padHitDir(0, "up")) {
      K.menuIdx = (K.menuIdx + items.length - 1) % items.length;
      sfx.move();
    }
    if (hit("arrowdown", "s") || padHitDir(0, "down")) {
      K.menuIdx = (K.menuIdx + 1) % items.length;
      sfx.move();
    }

    const startY = 230, rowH = 60;
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      const y = startY + i * rowH;
      const bw = it.isTrack ? 760 : 580, bh = 44;
      const bx = 640 - bw / 2, by = y - bh / 2;
      if (mouseIn(bx, by, bw, bh) && m && m.moved) {
        K.menuIdx = i;
      }
      const sel = i === K.menuIdx;
      g.save();
      kartRoundRect(g, bx, by, bw, bh, 8);
      g.fillStyle = sel ? "#e8384f" : it.split ? "rgba(42, 24, 82, 0.92)" : "rgba(28, 20, 56, 0.88)";
      g.fill();
      g.lineWidth = sel ? 4 : 2;
      g.strokeStyle = sel ? "#ffd23b" : it.split ? "#3ff0ff" : "#3a2d66";
      g.stroke();
      g.restore();
      txt(
        it.label,
        640,
        y + 1,
        it.isTrack ? (sel ? 15 : 13) : sel ? 18 : 16,
        sel ? "#ffe14a" : it.split ? "#3ff0ff" : "#ffffff"
      );
      if (m && m.clicked && mouseIn(bx, by, bw, bh)) {
        if (it.isTrack) {
          changeTrack(m.x < 640 ? -1 : 1);
        } else {
          it.action();
        }
        return;
      }
    }

    // Panel inferior de info del circuito (homologado con footer de game.js)
    g.save();
    kartRoundRect(g, 260, 470, 760, 82, 10);
    g.fillStyle = "rgba(18, 12, 38, 0.86)";
    g.fill();
    g.lineWidth = 2;
    g.strokeStyle = "#3a2d66";
    g.stroke();
    g.restore();
    txt(`CIRCUITO ${K.trackIdx + 1}/${TRACKS.length}  ·  ${LAPS} VUELTAS  ·  ← → PARA CAMBIAR`, 640, 496, 12, "#ffd23b");
    if (tr.credit) txt(tr.credit, 640, 526, 9, "#cfc8e8");

    txt("ACELERAR W/↑ · FRENAR S/↓ · DOBLAR A D/← → · DERRAPE F/ESPACIO · PODER G", 640, 594, 10, "#9fe3ff");
    txt("2P: J1 WASD + F/G · J2 FLECHAS + K/L · MANDO: A gas, B freno, RB derrape, X poder", 640, 624, 9, "#9fe3ff");
    txt("↑ ↓ O MOUSE: ELEGIR · ← → / TAB: CILINDRADA · ENTER / A: ENTRAR · ESC: VOLVER", 640, 690, 10, "#ffffff");

    if (hit("enter", " ") || padHit(0, "gas") || padHit(0, "start")) {
      items[K.menuIdx].action();
      return;
    }
    if (hit("escape", "backspace") || padHit(0, "back") || padHit(0, "brake")) exitToGame();
  }

  /* ---------------- pantallas: selección de piloto ---------------- */
  function pilotStats(key) {
    // Estadísticas determinísticas por piloto/vehículo para el showcase
    const presets = {
      luisluis: { veh: "BICICLETA GRAVEL", spd: 0.86, acc: 0.92, hdl: 0.94 },
      inker69: { veh: "SCOOTER ELÉCTRICO", spd: 0.82, acc: 0.96, hdl: 0.90 },
      javi: { veh: "TRICICLO TURBO", spd: 0.78, acc: 0.90, hdl: 0.98 },
      benja: { veh: "KART SOLAR", spd: 0.90, acc: 0.86, hdl: 0.86 },
      simone: { veh: "KART PARÍS 16-BIT", spd: 0.96, acc: 0.88, hdl: 0.84 },
    };
    if (presets[key]) return presets[key];
    let h = 0;
    for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) & 0xffff;
    return {
      veh: "KART NIMBUS",
      spd: 0.78 + ((h % 18) / 100),
      acc: 0.78 + (((h >> 4) % 18) / 100),
      hdl: 0.78 + (((h >> 8) % 18) / 100),
    };
  }

  function sceneSelect() {
    drawMenuBg();
    const g = host.ctx;
    const m = host && host.mouse;
    const R = availableRoster();
    const df = KART_DIFFS[K.diffIdx] || KART_DIFFS[1];

    // Header moderno con badge de circuito + cilindrada
    txt("ELIGE TU PILOTO", 640, 44, 34, "#ffd23b", "center", "#b8202f");
    g.save();
    kartRoundRect(g, 410, 72, 460, 28, 14);
    g.fillStyle = "rgba(18, 12, 38, 0.9)";
    g.fill();
    g.lineWidth = 2;
    g.strokeStyle = df.col;
    g.stroke();
    g.restore();
    txt(`${TRACKS[K.trackIdx].name}  ·  ${df.short}`, 640, 87, 10, df.col);

    const cols = 6, cw = 136, chh = 128, gapX = 12, gapY = 10;
    const gy = 114;
    const cellRect = (i) => {
      const row = Math.floor(i / cols);
      const col = i % cols;
      const itemsInRow = Math.min(cols, R.length - row * cols);
      const rowW = itemsInRow * cw + (itemsInRow - 1) * gapX;
      const startX = 640 - rowW / 2;
      return {
        x: startX + col * (cw + gapX),
        y: gy + row * (chh + gapY),
        w: cw,
        h: chh,
      };
    };

    const move = (slot, dx, dy) => {
      let i = K.sel[slot];
      const c = i % cols, r = Math.floor(i / cols);
      let nc = c + dx, nr = r + dy;
      const rows = Math.ceil(R.length / cols);
      nr = (nr + rows) % rows;
      nc = (nc + cols) % cols;
      let ni = nr * cols + nc;
      if (ni >= R.length) ni = dx ? (dx > 0 ? nr * cols : R.length - 1) : nc % R.length;
      K.sel[slot] = clamp(ni, 0, R.length - 1);
      sfx.move();
    };

    const confirmSlot = (s) => {
      if (K.players === 2 && K.selReady[1 - s] && K.sel[s] === K.sel[1 - s]) {
        sfx.back();
        return;
      }
      K.selReady[s] = true;
      sfx.ok();
      const pickKey = R[K.sel[s]];
      if (pickKey) {
        const P = (host && host.VOICE_PRIO) || { ACTION: 2 };
        kartVoice({ key: pickKey, name: (host.CHARS[pickKey] && host.CHARS[pickKey].name) || pickKey }, "intro", {
          tag: `PILOTO J${s + 1}`,
          col: s === 0 ? "#ffd23b" : "#5ad1ff",
          prio: P.ACTION,
          force: true,
          life: 2.6,
        });
      }
    };

    const solo = K.players === 1;
    const ctl = [
      { l: solo ? ["a", "arrowleft"] : ["a"], r: solo ? ["d", "arrowright"] : ["d"], u: solo ? ["w", "arrowup"] : ["w"], d: solo ? ["s", "arrowdown"] : ["s"], ok: solo ? ["enter", " ", "f"] : ["f", " ", "g"], back: solo ? ["escape", "backspace"] : ["escape"] },
      { l: ["arrowleft"], r: ["arrowright"], u: ["arrowup"], d: ["arrowdown"], ok: ["enter", "k", "l"], back: ["backspace"] },
    ];
    for (let s = 0; s < K.players; s++) {
      const c = ctl[s];
      if (!K.selReady[s]) {
        if (hit(...c.l) || padHitDir(s, "left")) move(s, -1, 0);
        if (hit(...c.r) || padHitDir(s, "right")) move(s, 1, 0);
        if (hit(...c.u) || padHitDir(s, "up")) move(s, 0, -1);
        if (hit(...c.d) || padHitDir(s, "down")) move(s, 0, 1);
        if (hit(...c.ok) || padHit(s, "gas")) confirmSlot(s);
      } else if (hit(...c.back) || padHit(s, "brake")) {
        K.selReady[s] = false;
        sfx.back();
      }
    }
    if (!K.selReady[0] && (hit("escape") || padHit(0, "back") || (K.players === 1 && padHit(0, "brake")))) {
      K.state = "title";
      sfx.back();
      return;
    }

    // Grilla moderna de pilotos (centrada por fila + hover/clic)
    R.forEach((key, i) => {
      const rc = cellRect(i);
      const hovered = mouseIn(rc.x, rc.y, rc.w, rc.h);
      const ch = host.CHARS[key] || {};
      const pCol = ch.primaryCol || "#3ff0ff";
      const isP1 = K.sel[0] === i;
      const isP2 = K.players === 2 && K.sel[1] === i;

      if (hovered && m && m.moved) {
        const targetSlot = !K.selReady[0] ? 0 : K.players === 2 && !K.selReady[1] ? 1 : -1;
        if (targetSlot >= 0 && K.sel[targetSlot] !== i) {
          K.sel[targetSlot] = i;
          sfx.move();
        }
      }
      if (hovered && m && m.clicked) {
        const targetSlot = !K.selReady[0] ? 0 : K.players === 2 && !K.selReady[1] ? 1 : -1;
        if (targetSlot >= 0) {
          if (K.sel[targetSlot] === i) confirmSlot(targetSlot);
          else {
            K.sel[targetSlot] = i;
            sfx.move();
          }
        }
      }

      g.save();
      kartRoundRect(g, rc.x, rc.y, rc.w, rc.h, 10);
      const cardGrad = g.createLinearGradient(rc.x, rc.y, rc.x, rc.y + rc.h);
      cardGrad.addColorStop(0, isP1 || isP2 || hovered ? "rgba(48, 32, 88, 0.96)" : "rgba(22, 16, 48, 0.92)");
      cardGrad.addColorStop(1, "rgba(12, 8, 28, 0.96)");
      g.fillStyle = cardGrad;
      g.fill();
      g.lineWidth = isP1 || isP2 ? 3.5 : hovered ? 2.5 : 1.5;
      g.strokeStyle = isP1 ? "#ff4a5a" : isP2 ? "#59ff9a" : hovered ? pCol : "#3a2d66";
      g.stroke();
      g.clip();

      const head = loadHead(key);
      if (head.img.complete && head.img.naturalWidth) {
        g.drawImage(head.img, rc.x + 12, rc.y + 6, rc.w - 24, rc.h - 30);
      }

      // Franja inferior para el nombre
      g.fillStyle = "rgba(8, 5, 20, 0.86)";
      g.fillRect(rc.x, rc.y + rc.h - 24, rc.w, 24);
      g.restore();

      const nm = (ch.short || key).toUpperCase();
      txt(nm.length > 11 ? nm.slice(0, 11) : nm, rc.x + rc.w / 2, rc.y + rc.h - 11, 8, isP1 || isP2 ? "#ffe14a" : "#e2e8f0");

      // Badges J1 / J2
      for (let s = 0; s < K.players; s++) {
        if (K.sel[s] !== i) continue;
        const bx = s === 0 ? rc.x + 6 : rc.x + rc.w - 34;
        g.save();
        kartRoundRect(g, bx, rc.y + 6, 28, 18, 6);
        g.fillStyle = s === 0 ? "#ff4a5a" : "#59ff9a";
        g.fill();
        g.restore();
        txt(`J${s + 1}`, bx + 14, rc.y + 15, 9, "#0b0718", "center", null);
      }
    });

    // Showcase moderno inferior (Podio neón + Kart 360° + Estadísticas)
    for (let s = 0; s < K.players; s++) {
      const key = R[K.sel[s]];
      const ch = host.CHARS[key] || {};
      const pCol = ch.primaryCol || (s === 0 ? "#ffd23b" : "#59ff9a");
      const st = pilotStats(key);
      const cardW = K.players === 1 ? 680 : 540;
      const cardH = 248;
      const cardX = K.players === 1 ? 640 - cardW / 2 : s === 0 ? 70 : 1280 - 70 - cardW;
      const cardY = 404;

      g.save();
      kartRoundRect(g, cardX, cardY, cardW, cardH, 14);
      const bgGrad = g.createLinearGradient(cardX, cardY, cardX, cardY + cardH);
      bgGrad.addColorStop(0, "rgba(26, 18, 56, 0.94)");
      bgGrad.addColorStop(1, "rgba(12, 8, 28, 0.96)");
      g.fillStyle = bgGrad;
      g.fill();
      g.lineWidth = K.selReady[s] ? 4 : 2.5;
      g.strokeStyle = K.selReady[s] ? "#59ff9a" : pCol;
      g.stroke();
      g.restore();

      // Zona izquierda: Podio neón + Kart girando
      const px = cardX + (K.players === 1 ? 155 : 125);
      const py = cardY + 148;
      g.save();
      const glow = g.createRadialGradient(px, py + 32, 8, px, py + 32, 82);
      glow.addColorStop(0, pCol);
      glow.addColorStop(1, "rgba(0,0,0,0)");
      g.globalAlpha = 0.45;
      g.fillStyle = glow;
      g.beginPath();
      g.ellipse(px, py + 32, 84, 24, 0, 0, Math.PI * 2);
      g.fill();
      g.globalAlpha = 1;
      g.strokeStyle = pCol;
      g.lineWidth = 2;
      g.beginPath();
      g.ellipse(px, py + 32, 70, 16, 0, 0, Math.PI * 2);
      g.stroke();
      g.restore();

      const frames = kartFrames(key);
      const fi = Math.floor(K.t * 8) % NFRAMES;
      g.imageSmoothingEnabled = false;
      drawKartFrame(g, frames[fi], px, py, frames[fi].ppt ? frames[fi].ppt * 2.85 : 3.8 * SPR_PX_PER_TEXEL);

      // Zona derecha: Nombre, vehículo, stats y botón confirmar
      const infoX = cardX + (K.players === 1 ? 300 : 240);
      const infoW = cardW - (K.players === 1 ? 330 : 265);
      txt((ch.name || key).toUpperCase(), infoX, cardY + 34, K.players === 1 ? 18 : 15, "#ffe14a", "left");
      txt(st.veh, infoX, cardY + 58, 9, "#9fe3ff", "left");

      const statRows = [
        { lbl: "VELOCIDAD", val: st.spd, col: "#3ff0ff" },
        { lbl: "ACELERAC.", val: st.acc, col: "#ffd23b" },
        { lbl: "MANEJO", val: st.hdl, col: "#59ff9a" },
      ];
      for (let r = 0; r < statRows.length; r++) {
        const sy = cardY + 86 + r * 34;
        const sr = statRows[r];
        txt(sr.lbl, infoX, sy + 7, 8, "#cfc8e8", "left", null);
        const bx = infoX + 96, bw = infoW - 102, bh = 12;
        g.save();
        kartRoundRect(g, bx, sy, bw, bh, 6);
        g.fillStyle = "rgba(8, 5, 20, 0.9)";
        g.fill();
        kartRoundRect(g, bx, sy, Math.max(12, bw * sr.val), bh, 6);
        g.fillStyle = sr.col;
        g.fill();
        g.restore();
      }

      // Botón / Pill de confirmar (clickeable con mouse)
      const btnY = cardY + 194, btnH = 34;
      const btnHover = mouseIn(infoX, btnY, infoW, btnH);
      g.save();
      kartRoundRect(g, infoX, btnY, infoW, btnH, 8);
      g.fillStyle = K.selReady[s] ? "#22c55e" : btnHover ? "#e8384f" : "rgba(46, 30, 88, 0.95)";
      g.fill();
      g.lineWidth = 2;
      g.strokeStyle = K.selReady[s] ? "#ffffff" : "#ffd23b";
      g.stroke();
      g.restore();
      txt(
        K.selReady[s] ? "✅ ¡PILOTO LISTO!" : solo ? "ENTER / CLIC: CONFIRMAR" : s === 0 ? "F / CLIC: LISTO J1" : "K / ENTER: LISTO J2",
        infoX + infoW / 2,
        btnY + btnH / 2 + 1,
        10,
        K.selReady[s] ? "#052e16" : "#ffe14a"
      );
      if (btnHover && m && m.clicked && !K.selReady[s]) confirmSlot(s);
    }

    const allReady = K.selReady.slice(0, K.players).every(Boolean);
    if (allReady) {
      K.readyT = (K.readyT || 0) + 1 / 60;
      txt("¡A CORRER!", 640, 686, 22, "#ffe14a");
      if (K.readyT > 0.6) {
        K.readyT = 0;
        startRace();
      }
    } else {
      K.readyT = 0;
      txt("← → ↑ ↓ O MOUSE: ELEGIR PILOTO  ·  ENTER / CLIC: CONFIRMAR  ·  ESC: VOLVER", 640, 690, 10, "#9fe3ff");
    }
  }

  /* ---------------- pausa y resultados ---------------- */
  function scenePause() {
    const g = host.ctx;
    g.fillStyle = "rgba(10,6,24,0.78)";
    g.fillRect(0, 0, 1280, 720);
    txt("PAUSA", 640, 200, 48, "#ffd23b", "center", "#b8202f");
    const items = ["CONTINUAR", "REINICIAR CARRERA", "SALIR DEL KART"];
    if (hit("arrowup", "w") || padHitDir(0, "up")) {
      K.pauseIdx = (K.pauseIdx + 2) % 3;
      sfx.move();
    }
    if (hit("arrowdown", "s") || padHitDir(0, "down")) {
      K.pauseIdx = (K.pauseIdx + 1) % 3;
      sfx.move();
    }
    items.forEach((s, i) => {
      const y = 315 + i * 64, sel = i === K.pauseIdx;
      g.save();
      kartRoundRect(g, 640 - 240, y - 22, 480, 44, 8);
      g.fillStyle = sel ? "#e8384f" : "rgba(28,20,56,0.9)";
      g.fill();
      g.lineWidth = sel ? 4 : 2;
      g.strokeStyle = sel ? "#ffd23b" : "#3a2d66";
      g.stroke();
      g.restore();
      txt(s, 640, y + 1, sel ? 18 : 16, sel ? "#ffe14a" : "#ffffff");
    });
    txt("ESC / P / START: VOLVER A LA CARRERA", 640, 560, 12, "#9fe3ff");
    if (K.pauseAt === K.t) return;
    if (hit("enter", " ", "f") || padHit(0, "gas")) {
      sfx.ok();
      if (K.pauseIdx === 0) K.paused = false;
      else if (K.pauseIdx === 1) startRace();
      else {
        K.paused = false;
        K.state = "title";
      }
    } else if (hit("escape", "p") || padHit(0, "start")) K.paused = false;
  }

  function sceneResults() {
    renderRace();
    const g = host.ctx;
    g.fillStyle = "rgba(10,6,24,0.78)";
    g.fillRect(0, 0, 1280, 720);
    const df = KART_DIFFS[K.diffIdx] || KART_DIFFS[1];
    txt("RESULTADOS", 640, 70, 40, "#ffd23b", "center", "#b8202f");
    txt(`${T.def.name}  ·  ${df.short}`, 640, 118, 14, df.col);
    K.results.forEach((r, i) => {
      const y = 170 + i * 52;
      const k = r.k;
      g.fillStyle = k.human ? "rgba(232,56,79,0.45)" : "rgba(28,20,56,0.85)";
      g.fillRect(300, y - 22, 680, 44);
      txt(ord(i + 1), 340, y, 18, i === 0 ? "#ffd23b" : "#fff", "left");
      const fr = kartFrames(k.key)[Math.floor(K.t * 8 + i) % NFRAMES];
      drawKartFrame(g, fr, 452, y + 18, fr.ppt ? fr.ppt * 0.85 : 1.6 * SPR_PX_PER_TEXEL);
      txt((k.name.length > 16 ? k.name.slice(0, 16) : k.name) + (k.human ? `  (J${k.slot + 1})` : ""), 500, y, 14, k.human ? "#ffe14a" : "#fff", "left");
      txt(fmtT(r.t), 950, y, 14, "#cfc8e8", "right");
    });
    txt("ENTER / A: OTRA CARRERA  ·  ESC: MENÚ KART", 640, 680, 12, "#ffffff");
    drawVoiceToast(false);
    if (K.t > 1 && (hit("enter", " ", "f") || padHit(0, "gas"))) {
      sfx.ok();
      startRace();
    } else if (K.t > 0.5 && (hit("escape", "backspace") || padHit(0, "back") || padHit(0, "brake"))) {
      sfx.back();
      K.state = "title";
    }
  }

  function exitToGame() {
    sfx.back();
    K.state = "title";
    K.voiceToast = null;
    host.clearSpeech && host.clearSpeech();
    if (AUD.master && AUD.ctx) AUD.master.gain.setTargetAtTime(0, AUD.ctx.currentTime, 0.02);
    host.exit && host.exit();
  }

  /* ---------------- API pública ---------------- */
  const NK = {
    init(h) {
      host = h;
      buildObjectSprites();
      buildItemSprites();
    },
    isRacing() {
      return K.state === "race" && !K.paused;
    },
    isTitle() {
      return K.state === "title";
    },
    enter() {
      K.state = "title";
      K.menuIdx = 0;
      K.t = 0;
      host.setMusic && host.setMusic((TRACKS[K.trackIdx] || TRACKS[0]).music);
      audioInit();
    },
    frame(dt) {
      if (!host) return;
      readPads();
      K.t += dt;
      if (K.voiceToast) K.voiceToast.t += dt;
      if (K.state === "title") sceneTitle();
      else if (K.state === "select") sceneSelect();
      else if (K.state === "race") {
        if (!K.paused) {
          // paso fijo para física estable
          K.acc = (K.acc || 0) + dt;
          let steps = 0;
          while (K.acc >= 1 / 120 && steps < 12) {
            updateRace(1 / 120);
            K.acc -= 1 / 120;
            steps++;
          }
          if (hit("escape", "p") || (K.players === 1 && hit("enter")) || padHit(0, "start") || padHit(1, "start")) {
            K.paused = true;
            K.pauseIdx = 0;
            K.pauseAt = K.t; // la tecla que pausa no debe leerse otra vez en el menú este mismo cuadro
            sfx.ok && sfx.ok();
          }
        }
        renderRace();
        if (K.paused) scenePause();
      } else if (K.state === "results") sceneResults();
      audioUpdate();
    },
    debug: () => ({ K, T }),
  };
  window.NIMBUS_KART = NK;
})();
