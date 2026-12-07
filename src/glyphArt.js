// Blue ">" glyph mosaic for the Our Story timeline.
// Each milestone names a scene in glyphs.json:
// - a shape: a grid of 0-9 intensities, generated from KBI product cut-outs and
//   partner marks. Glyphs flicker, a few drift off the edges, and the mosaic
//   scrambles into the next shape when the year changes.
// - a film: a looping glyph animation (2005: two men in conversation). Its frames
//   are packed into a greyscale PNG, one pixel per glyph (0-15 shade). Playback
//   eases each glyph from one frame to the next, so the motion stays smooth at
//   any refresh rate, and the loop is seamless.

const COLORS = {
  low: [38, 84, 168],    // deep KBI blue
  mid: [31, 95, 209],    // accent
  high: [150, 190, 255], // highlight
};
const FONT = 'ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace';

const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
const ramp = (t) => (t < 0.6 ? mix(COLORS.low, COLORS.mid, t / 0.6) : mix(COLORS.mid, COLORS.high, (t - 0.6) / 0.4));
// cells switch loosely left-to-right with plenty of randomness
const stagger = (c, cols) => 80 + Math.random() * 520 + (c / cols) * 260;
const SCRAMBLE = 110; // ms of scrambled glyph just before a cell flips
const HANDOVER = 220; // ms between one kind of scene leaving and the other arriving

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
  const { cols, rows } = data;
  const ctx = canvas.getContext("2d");
  const n = cols * rows;
  const EMPTY = Array.from({ length: rows }, () => new Array(cols).fill(0));

  const scenes = sceneNames.map((name) => {
    const film = data.films?.[name];
    if (film) {
      return { film: { meta: film, frames: null, loading: null, mode: "off", start: 0, end: 0, at: new Float64Array(film.cols * film.rows) } };
    }
    return { grid: data.shapes[name].map((row) => [...row].map(Number)) };
  });
  const films = scenes.filter((s) => s.film).map((s) => s.film);

  // per-cell state of the shape grid
  const from = new Uint8Array(n);       // value shown before a switch
  const to = new Uint8Array(n);         // value after the switch
  const switchAt = new Float64Array(n); // time the cell flips to `to`
  const flick = new Float32Array(n);    // current flicker multiplier
  const flickNext = new Float64Array(n);
  for (let i = 0; i < n; i++) { flick[i] = 1; flickNext[i] = 0; }

  let shapeIndex = -1;
  let w = 0, h = 0, cw = 0, ch = 0, ox = 0, oy = 0, dpr = 1;
  let running = false;
  let raf = 0;
  let last = 0;
  const drifters = [];

  function loadGrid(grid, now, instant, delay = 0) {
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const i = r * cols + c;
        const shown = now >= switchAt[i] ? to[i] : from[i];
        from[i] = shown;
        to[i] = grid[r][c];
        switchAt[i] = instant ? 0 : now + delay + stagger(c, cols);
      }
    }
  }

  /* ---------------- films ---------------- */
  function loadFrames(f) {
    if (f.frames || f.loading) return;
    f.loading = decodeFilm(f.meta)
      .then((frames) => {
        f.frames = frames;
        // asked for before the frames arrived: bring it in now
        if (f.mode === "in") filmIn(f, performance.now(), 0, reduceMotion);
        draw(performance.now());
      })
      .catch(() => { f.loading = null; });
  }

  function filmIn(f, now, delay, instant) {
    const fc = f.meta.cols;
    // called back while still leaving: glyphs not yet gone stay, and playback carries on
    const back = !instant && f.mode === "out" && now < f.end;
    f.mode = "in";
    if (!back) f.start = instant ? 0 : now + delay;
    for (let i = 0; i < f.at.length; i++) {
      if (instant) f.at[i] = 0;
      else if (back && now < f.at[i] - SCRAMBLE) f.at[i] = -Infinity;
      else f.at[i] = now + delay + stagger(i % fc, fc);
    }
    loadFrames(f);
  }

  function filmOut(f, now, instant) {
    if (f.mode === "off") return;
    if (instant || !f.frames) { f.mode = "off"; return; }
    const fc = f.meta.cols;
    const wasIn = f.mode === "in";
    f.mode = "out";
    f.end = now + 80 + 520 + 260;
    for (let i = 0; i < f.at.length; i++) {
      // a cell that had not appeared yet simply stays hidden
      f.at[i] = wasIn && now < f.at[i] ? -Infinity : now + stagger(i % fc, fc);
    }
  }

  // one sprite strip per glyph size: ">" and "·" in STEPS shades of the ramp
  const STEPS = 24;
  let spr = null, sprKey = "", sprPx = 0;
  function sprites(cell) {
    const key = `${cell.toFixed(3)}|${dpr}`;
    if (key === sprKey) return spr;
    const px = Math.ceil(cell * dpr) + 2;
    const c = document.createElement("canvas");
    c.width = px * (STEPS + 1);
    c.height = px * 2;
    const g = c.getContext("2d");
    g.font = `700 ${cell * 1.2 * dpr}px ${FONT}`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    for (let s = 0; s <= STEPS; s++) {
      const [r, gg, b] = ramp(s / STEPS);
      g.fillStyle = `rgb(${r},${gg},${b})`;
      g.fillText(">", s * px + px / 2, px / 2);
      g.fillText("·", s * px + px / 2, px * 1.5);
    }
    spr = c; sprKey = key; sprPx = px;
    return c;
  }

  function drawFilm(f, now) {
    if (f.mode === "off" || !f.frames) return;
    if (f.mode === "out" && now > f.end) { f.mode = "off"; return; }
    const { cols: fc, rows: fr, frames: N, duration } = f.meta;
    const cell = Math.min(w / fc, h / fr);
    const fx = (w - cell * fc) / 2 + cell / 2;
    const fy = (h - cell * fr) / 2 + cell / 2;
    const sheet = sprites(cell);
    const size = sprPx / dpr;
    const half = size / 2;

    // position in the loop, eased between neighbouring frames
    const secs = reduceMotion ? 0 : Math.max(0, now - f.start) / 1000;
    const pos = ((secs % duration) / duration) * N;
    const k = Math.floor(pos) % N;
    const frac = pos - Math.floor(pos);
    const fn = fc * fr;
    const A = k * fn, B = ((k + 1) % N) * fn;
    const px = f.frames;
    const entering = f.mode === "in";

    for (let i = 0; i < fn; i++) {
      const a = px[A + i], b = px[B + i];
      if (!a && !b) continue;
      const v = a + (b - a) * frac;
      const dt = now - f.at[i];
      let t, alpha, glyph = 0;
      if (dt >= -SCRAMBLE && dt < 0) {
        // scramble just before the cell flips in or out
        t = 0.33 + Math.random() * 0.5;
        alpha = 0.55 + t * 0.45;
        glyph = Math.random() < 0.5 ? 0 : 1;
      } else {
        if (entering ? dt < 0 : dt >= 0) continue;
        if (v < 0.2) continue;
        t = Math.min(1, Math.max(0, (v - 2) / 13));
        alpha = (0.55 + t * 0.45) * Math.min(1, v / 2);
      }
      const x = fx + (i % fc) * cell, y = fy + Math.floor(i / fc) * cell;
      ctx.globalAlpha = alpha;
      ctx.drawImage(sheet, Math.round(t * STEPS) * sprPx, glyph * sprPx, sprPx, sprPx, x - half, y - half, size, size);
    }
    ctx.globalAlpha = 1;
  }

  /* ---------------- shape grid ---------------- */
  function resize() {
    const rect = canvas.getBoundingClientRect();
    dpr = Math.min(2, window.devicePixelRatio || 1);
    w = rect.width;
    h = rect.height;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    cw = Math.min(w / cols, h / (rows * 1.15));
    ch = cw * 1.15;
    ox = (w - cw * cols) / 2;
    oy = (h - ch * rows) / 2;
    ctx.font = `700 ${Math.max(8, ch * 1.05)}px ${FONT}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    draw(performance.now());
  }

  function isEdge(i, grid) {
    const r = Math.floor(i / cols), c = i % cols;
    return grid[r][c] > 0 && (c === cols - 1 || grid[r][c + 1] === 0);
  }

  function spawnDrifter(now) {
    const grid = scenes[shapeIndex]?.grid;
    if (drifters.length > 14 || !grid) return;
    for (let tries = 0; tries < 30; tries++) {
      const i = Math.floor(Math.random() * n);
      if (now < switchAt[i] || !isEdge(i, grid)) continue;
      drifters.push({ r: Math.floor(i / cols), c: (i % cols) + 1, born: now, life: 900 + Math.random() * 1300, step: 140 + Math.random() * 120 });
      return;
    }
  }

  function glyphColor(v, f) {
    const t = Math.min(1, Math.max(0, (v - 3) / 6));
    let rgb = ramp(t);
    if (f > 1.15) rgb = mix(rgb, COLORS.high, 0.6);
    const a = Math.min(1, (0.55 + t * 0.45) * f);
    return `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${a.toFixed(3)})`;
  }

  function drawGrid(now) {
    for (let i = 0; i < n; i++) {
      const r = Math.floor(i / cols), c = i % cols;
      const x = ox + c * cw + cw / 2;
      const y = oy + r * ch + ch / 2;
      const dt = now - switchAt[i];
      let v, glyph = ">";
      if (dt < -SCRAMBLE) v = from[i];
      else if (dt < 0) {
        if (!from[i] && !to[i]) continue;
        v = 5 + Math.floor(Math.random() * 4);
        glyph = Math.random() < 0.5 ? ">" : "·";
      } else v = to[i];
      if (!v) continue;

      if (!reduceMotion && now > flickNext[i]) {
        const roll = Math.random();
        flick[i] = roll < 0.03 ? 1.35 : roll < 0.12 ? 0.45 : 0.82 + Math.random() * 0.22;
        flickNext[i] = now + 160 + Math.random() * 900;
      }
      ctx.fillStyle = glyphColor(v, reduceMotion ? 1 : flick[i]);
      ctx.fillText(glyph, x, y);
    }

    // drifting glyphs leaving the shape's right edge
    for (let k = drifters.length - 1; k >= 0; k--) {
      const d = drifters[k];
      const age = now - d.born;
      if (age > d.life) { drifters.splice(k, 1); continue; }
      const steps = Math.floor(age / d.step);
      const x = ox + (d.c + steps) * cw + cw / 2;
      if (x > w - cw / 2) { drifters.splice(k, 1); continue; }
      const y = oy + d.r * ch + ch / 2;
      ctx.fillStyle = `rgba(110,160,240,${(0.75 * (1 - age / d.life)).toFixed(3)})`;
      ctx.fillText(">", x, y);
    }
  }

  function draw(now) {
    ctx.clearRect(0, 0, w, h);
    drawGrid(now);
    films.forEach((f) => drawFilm(f, now));
  }

  function setScene(index, now, instant) {
    if (index === shapeIndex) return;
    const prev = scenes[shapeIndex];
    const next = scenes[index];
    // shapes morph straight into each other; a film hands over after the other scene leaves
    const delay = prev && (prev.film || next.film) ? HANDOVER : 0;
    if (prev?.film) filmOut(prev.film, now, instant);
    if (next.grid) loadGrid(next.grid, now, instant, delay);
    else {
      loadGrid(EMPTY, now, instant);
      filmIn(next.film, now, delay, instant);
    }
    shapeIndex = index;
  }

  function frame(now) {
    if (!running) return;
    raf = requestAnimationFrame(frame);
    // a film is eased every frame; shapes only flicker, so ~30 fps is plenty
    const filmOn = films.some((f) => f.mode !== "off");
    const dt = now - last;
    if (!filmOn && dt < 33) return;
    last = now;
    if (Math.random() < 0.35 * Math.min(1, dt / 33)) spawnDrifter(now);
    draw(now);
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
        films.forEach(loadFrames); // fetch film frames once the art is on screen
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
