// Blue ">" glyph mosaic for the Our Story timeline.
// Every milestone names a scene in glyphs.json, drawn on one shared grid of
// glyph cells (the "stage") so all years have the same glyph size and pitch:
// - a shape: rows of hex digits, one per cell, 0 = empty and 1-f = glyph strength.
// - a film: a looping glyph animation (2005: two men in conversation), traced cell
//   by cell from the reference clip. Its frames are packed into a greyscale PNG,
//   one pixel per glyph (0-15 strength). It steps at the clip's own 20 fps, with
//   no blending between frames, so every glyph stays crisp.
// Glyphs are pre-drawn once per size and stamped at whole device pixels.
// Changing year scrambles the old scene into the new one, loosely left to right.

// strength 1-15 -> colour: faint navy, KBI accent blue, light blue
const STOPS = [
  [1, [24, 44, 92]],
  [4, [33, 66, 140]],
  [9, [40, 98, 212]],
  [15, [120, 162, 247]],
];
const GLINT = [190, 214, 255];
const SCRAMBLE = 110; // ms of scrambled glyph just before a cell flips
const HANDOVER = 220; // ms between the old scene starting to leave and the new one arriving

function shade(v) {
  for (let s = 1; s < STOPS.length; s++) {
    const [v1, c1] = STOPS[s];
    if (v <= v1) {
      const [v0, c0] = STOPS[s - 1];
      const t = (v - v0) / (v1 - v0);
      return c0.map((c, i) => Math.round(c + (c1[i] - c) * t));
    }
  }
  return STOPS[STOPS.length - 1][1];
}
// cells switch loosely left-to-right with plenty of randomness
const stagger = (c, cols) => 80 + Math.random() * 520 + (c / cols) * 260;

// Unpack the PNG: line r*frames + k holds row r of frame k (so the PNG's "Up"
// filter stores frame-to-frame changes), split into `strips` side-by-side columns.
async function decodeFilm({ src, cols, rows, frames, strips }) {
  const img = new Image();
  img.src = src;
  await img.decode();
  const c = document.createElement("canvas");
  c.width = img.naturalWidth;
  c.height = img.naturalHeight;
  const g = c.getContext("2d", { willReadFrequently: true });
  g.drawImage(img, 0, 0);
  const px = g.getImageData(0, 0, c.width, c.height).data;
  const lines = rows * frames;
  const stripH = Math.ceil(lines / strips);
  const out = new Uint8Array(frames * rows * cols);
  for (let line = 0; line < lines; line++) {
    const s = Math.floor(line / stripH);
    const src0 = ((line % stripH) * c.width + s * cols) * 4;
    const dst0 = ((line % frames) * rows + Math.floor(line / frames)) * cols;
    for (let x = 0; x < cols; x++) out[dst0 + x] = Math.round(px[src0 + x * 4] / 17);
  }
  return out;
}

export function createGlyphArt(canvas, data, sceneNames, { reduceMotion = false } = {}) {
  const { cols: SC, rows: SR } = data.stage;
  const n = SC * SR;
  const ctx = canvas.getContext("2d");

  // place a cols x rows block in the middle of the stage
  const placer = (cols, rows) => {
    const x0 = Math.floor((SC - cols) / 2), y0 = Math.floor((SR - rows) / 2);
    return (r, c) => (y0 + r) * SC + x0 + c;
  };

  const scenes = sceneNames.map((name) => {
    const film = data.films?.[name];
    if (film) return { film, frames: null, loading: null, start: 0 };
    const rows = data.shapes[name];
    const at = placer(rows[0].length, rows.length);
    const grid = new Uint8Array(n);
    rows.forEach((line, r) => [...line].forEach((h, c) => (grid[at(r, c)] = parseInt(h, 16))));
    // right-hand edge cells, where drifting glyphs set off from
    const edges = [];
    for (let i = 0; i < n; i++) if (grid[i] && (i % SC === SC - 1 || !grid[i + 1])) edges.push(i);
    return { grid, edges };
  });

  // per-cell transition state: the scene shown before and after `switchAt`
  const fromS = new Int8Array(n).fill(-1);
  const toS = new Int8Array(n).fill(-1);
  const switchAt = new Float64Array(n);

  let current = -1;
  let w = 0, h = 0, dpr = 1, pitch = 0, ox = 0, oy = 0;
  let running = false, raf = 0, last = 0, lastFilmFrame = -1, busyUntil = 0;
  const glints = []; // { i, until }
  const drifters = []; // { r, c, born, life, step }

  /* ---------------- films ---------------- */
  function loadFrames(s) {
    if (!s.film || s.frames || s.loading) return;
    const f = s.film;
    s.loading = decodeFilm(f)
      .then((raw) => {
        // spread the clip over the stage so it shares the shapes' cells
        const at = placer(f.cols, f.rows);
        const frames = new Uint8Array(f.frames * n);
        for (let k = 0; k < f.frames; k++)
          for (let r = 0; r < f.rows; r++)
            for (let c = 0; c < f.cols; c++) frames[k * n + at(r, c)] = raw[(k * f.rows + r) * f.cols + c];
        s.frames = frames;
        draw(performance.now());
      })
      .catch(() => { s.loading = null; });
  }
  const filmFrame = (s, now) =>
    reduceMotion ? 0 : Math.floor(Math.max(0, now - s.start) / (1000 / s.film.fps)) % s.film.frames;

  function value(si, i, now) {
    if (si < 0) return 0;
    const s = scenes[si];
    if (s.grid) return s.grid[i];
    return s.frames ? s.frames[filmFrame(s, now) * n + i] : 0;
  }

  /* ---------------- glyph sprites ---------------- */
  // one strip per pitch: row 0 holds ">" in strengths 1-15, then the glint;
  // row 1 holds the "·" used while a cell scrambles
  let sheet = null, sheetKey = "", S = 0;
  function sprites() {
    const key = `${pitch}`;
    if (key === sheetKey) return sheet;
    S = pitch + 4;
    const c = document.createElement("canvas");
    c.width = S * 17;
    c.height = S * 2;
    const g = c.getContext("2d");
    g.lineJoin = "miter";
    g.lineCap = "butt";
    g.lineWidth = Math.max(1.5, pitch * 0.18);
    const a = pitch * 0.26, b = pitch * 0.32;
    for (let k = 1; k <= 16; k++) {
      const [r, gg, bb] = k === 16 ? GLINT : shade(k);
      g.strokeStyle = g.fillStyle = `rgb(${r},${gg},${bb})`;
      const cx = k * S + S / 2, cy = S / 2;
      g.beginPath();
      g.moveTo(cx - a, cy - b);
      g.lineTo(cx + a, cy);
      g.lineTo(cx - a, cy + b);
      g.stroke();
      g.beginPath();
      g.arc(cx, S + S / 2, Math.max(1, pitch * 0.1), 0, Math.PI * 2);
      g.fill();
    }
    sheet = c; sheetKey = key;
    return c;
  }

  /* ---------------- layout ---------------- */
  function resize() {
    const rect = canvas.getBoundingClientRect();
    dpr = Math.min(2, window.devicePixelRatio || 1);
    w = Math.round(rect.width * dpr);
    h = Math.round(rect.height * dpr);
    canvas.width = w;
    canvas.height = h;
    // a whole number of device pixels per cell keeps every glyph identical
    pitch = Math.max(4, Math.floor(Math.min(w / SC, h / SR)));
    ox = Math.round((w - pitch * SC) / 2);
    oy = Math.round((h - pitch * SR) / 2);
    draw(performance.now());
  }

  /* ---------------- drawing ---------------- */
  function stamp(img, k, row, i) {
    const x = ox + (i % SC) * pitch + (pitch >> 1) - (S >> 1);
    const y = oy + Math.floor(i / SC) * pitch + (pitch >> 1) - (S >> 1);
    ctx.drawImage(img, k * S, row * S, S, S, x, y, S, S);
  }

  function draw(now) {
    if (!pitch) return;
    const img = sprites();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, w, h);
    for (let i = 0; i < n; i++) {
      const dt = now - switchAt[i];
      if (dt >= -SCRAMBLE && dt < 0) {
        if (!value(fromS[i], i, now) && !value(toS[i], i, now)) continue;
        // scramble just before the cell flips
        if (Math.random() < 0.5) stamp(img, 6 + Math.floor(Math.random() * 10), 0, i);
        else stamp(img, 9 + Math.floor(Math.random() * 7), 1, i);
        continue;
      }
      const v = value(dt < 0 ? fromS[i] : toS[i], i, now);
      if (v) stamp(img, v, 0, i);
    }
    for (const gl of glints) if (now < gl.until && now >= switchAt[gl.i]) stamp(img, 16, 0, gl.i);

    // drifting glyphs leaving the shape's right edge
    for (let k = drifters.length - 1; k >= 0; k--) {
      const d = drifters[k];
      const age = now - d.born;
      const c = d.c + Math.floor(age / d.step);
      if (age > d.life || c >= SC) { drifters.splice(k, 1); continue; }
      ctx.globalAlpha = 0.85 * (1 - age / d.life);
      stamp(img, 12, 0, d.r * SC + c);
      ctx.globalAlpha = 1;
    }
  }

  // a static shape gets a little life: the odd glint and a few drifting glyphs
  function liven(now, dt) {
    for (let k = glints.length - 1; k >= 0; k--) if (now > glints[k].until) glints.splice(k, 1);
    const s = scenes[current];
    if (!s?.grid || now < busyUntil) return;
    const p = Math.min(1, dt / 33);
    if (glints.length < 6 && Math.random() < 0.5 * p) {
      const i = Math.floor(Math.random() * n);
      if (s.grid[i]) glints.push({ i, until: now + 120 + Math.random() * 180 });
    }
    if (drifters.length < 10 && s.edges.length && Math.random() < 0.3 * p) {
      const i = s.edges[Math.floor(Math.random() * s.edges.length)];
      drifters.push({ r: Math.floor(i / SC), c: (i % SC) + 1, born: now, life: 900 + Math.random() * 1300, step: 140 + Math.random() * 120 });
    }
  }

  function frame(now) {
    if (!running) return;
    raf = requestAnimationFrame(frame);
    const s = scenes[current];
    const filmOn = s?.film && s.frames;
    const ff = filmOn ? filmFrame(s, now) : -1;
    const dt = now - last;
    // films redraw when their frame steps; transitions and shapes at ~30 fps
    const due = ff !== lastFilmFrame || ((now < busyUntil || !filmOn) && dt >= 33);
    if (!due) return;
    lastFilmFrame = ff;
    last = now;
    liven(now, dt);
    draw(now);
  }

  function setScene(index, now, instant) {
    if (index === current) return;
    const prev = scenes[current];
    const next = scenes[index];
    // shapes morph straight into each other; a film hands over after the other scene leaves
    const delay = prev && (prev.film || next.film) ? HANDOVER : 0;
    for (let i = 0; i < n; i++) {
      const shown = now >= switchAt[i] ? toS[i] : fromS[i];
      fromS[i] = shown;
      toS[i] = index;
      switchAt[i] = instant || shown === index ? 0 : now + delay + stagger(i % SC, SC);
    }
    if (next.film) {
      next.start = instant ? 0 : now + delay;
      loadFrames(next);
    }
    busyUntil = instant ? 0 : now + delay + 80 + 520 + 260;
    glints.length = 0;
    drifters.length = 0;
    current = index;
  }

  function start() {
    if (running || reduceMotion) return;
    running = true;
    raf = requestAnimationFrame(frame);
  }
  function stop() {
    running = false;
    cancelAnimationFrame(raf);
  }

  setScene(0, 0, true);
  resize();
  window.addEventListener("resize", resize);
  const io = new IntersectionObserver((entries) =>
    entries.forEach((e) => {
      if (e.isIntersecting) {
        scenes.forEach(loadFrames); // fetch film frames once the art is on screen
        start();
      } else stop();
    })
  );
  io.observe(canvas);

  return {
    setShape(index) {
      setScene(index, performance.now(), reduceMotion);
      if (reduceMotion) draw(performance.now());
    },
    resize,
  };
}
