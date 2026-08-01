/*
 * interascii — the wordmark engine
 * A faithful, dependency-free re-implementation of the oversized animated
 * ASCII wordmark footer — inspired by pols.dev/slop. Give it any word; it
 * rasterizes the word on a hidden grid, maps every lit pixel to an ASCII-glyph
 * "dot", then animates the dots with glow, chromatic aberration, a sweeping
 * scan line and mouse-follow brightness.
 */

const RAMP = " .·:-+=*ox%#@";
const JITTER = "01</>{}[]()=+*#%$&|\\~^?!;:01_-01".split("");
const MONO = '"SF Mono", Menlo, Monaco, "Cascadia Mono", monospace';

const GLYPH_COLOR = "rgba(226, 235, 219, 0.44)";
const GLYPH_COLOR_REDUCED = "rgba(226, 235, 219, 0.62)";

function mountWordmark(root, word, { reduced = false } = {}) {
  root.classList.add("interascii");

  const canvas = document.createElement("canvas");
  canvas.className = "interascii__canvas";
  canvas.setAttribute("aria-hidden", "true");
  root.appendChild(canvas);

  const sr = document.createElement("span");
  sr.className = "srOnly";
  sr.textContent = word;
  root.appendChild(sr);

  const ctx = canvas.getContext("2d");
  if (!ctx) return () => root.removeChild(canvas);

  const reduceMotion =
    reduced || window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const dots = [];
  let width = 0;
  let height = 0;
  let cap = 1;
  let cell = 8;
  let base = null;
  let bright = new Float32Array(0);
  let pick = new Uint8Array(0);
  let scan = -1;
  let raf = 0;
  let rafResize = 0;
  const pointer = { x: -9999, y: -9999, on: false };

  function render() {
    const rect = root.getBoundingClientRect();
    width = Math.max(1, Math.floor(rect.width));
    height = Math.max(1, Math.floor(rect.height));
    cap = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.floor(width * cap);
    canvas.height = Math.floor(height * cap);
    canvas.style.width = width + "px";
    canvas.style.height = height + "px";
    cell = Math.max(5, Math.round(width / 190));

    const cols = Math.max(1, Math.floor(width / cell));
    const rows = Math.max(1, Math.floor(height / cell));

    const mini = document.createElement("canvas");
    mini.width = cols;
    mini.height = rows;
    const mc = mini.getContext("2d");
    if (!mc) return;
    mc.clearRect(0, 0, cols, rows);
    mc.fillStyle = "#fff";
    mc.textAlign = "left";
    mc.textBaseline = "alphabetic";

    let size = rows;
    mc.font = `800 ${size}px ${MONO}`;
    let w = mc.measureText(word).width || 1;
    size = Math.min(
      Math.max(4, Math.floor((size * cols * 0.98) / w)),
      Math.floor(rows / 0.74)
    );
    mc.font = `800 ${size}px ${MONO}`;
    w = mc.measureText(word).width;
    const x = Math.max(0, Math.floor((cols - w) / 2));
    const baseline = Math.floor(rows / 2 + 0.34 * size);
    mc.fillText(word, x, baseline);

    const data = mc.getImageData(0, 0, cols, rows).data;
    dots.length = 0;
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        const a = data[(row * cols + col) * 4 + 3] / 255;
        if (a > 0.3) {
          const ch =
            RAMP[Math.min(RAMP.length - 1, Math.max(1, Math.round(1 + a * (RAMP.length - 2))))];
          dots.push({ px: (col + 0.5) * cell, py: (row + 0.5) * cell, ch });
        }
      }
    }

    bright = new Float32Array(dots.length);
    pick = new Uint8Array(dots.length);
    for (let i = 0; i < dots.length; i++) pick[i] = (61 * i) % JITTER.length;

    const off = document.createElement("canvas");
    off.width = canvas.width;
    off.height = canvas.height;
    const oc = off.getContext("2d");
    if (oc) {
      oc.scale(cap, cap);
      oc.font = `${1.15 * cell}px ${MONO}`;
      oc.textAlign = "center";
      oc.textBaseline = "middle";
      oc.fillStyle = reduceMotion ? GLYPH_COLOR_REDUCED : GLYPH_COLOR;
      for (const d of dots) oc.fillText(d.ch, d.px, d.py);
    }
    base = off;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (base) ctx.drawImage(base, 0, 0);
  }

  function frame(now) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (base) ctx.drawImage(base, 0, 0);
    ctx.setTransform(cap, 0, 0, cap, 0, 0);
    ctx.font = `${1.15 * cell}px ${MONO}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    let scanX = null;
    if (scan >= 0) {
      const t = (now - scan) / 1300;
      if (t >= 1) scan = -1;
      else scanX = t * (width + 24 * cell) - 12 * cell;
    }

    const glow = 6 * cell;
    const hot = 9 * cell;

    for (let i = 0; i < dots.length; i++) {
      const d = dots[i];
      let r = 0.9 * bright[i];

      if (pointer.on) {
        const dist = Math.hypot(d.px - pointer.x, d.py - pointer.y);
        if (dist < hot) {
          const t = 1 - dist / hot;
          r = Math.max(r, t * t);
        }
      }
      if (scanX !== null) {
        const dist = Math.abs(d.px - scanX);
        if (dist < glow) {
          const t = 1 - dist / glow;
          r = Math.max(r, t * t);
        }
      }
      if (Math.random() < 0.0004) r = Math.max(r, 0.5);
      bright[i] = r;
      if (r <= 0.05) continue;

      if (Math.random() < 0.5) {
        pick[i] = (pick[i] + 1 + ((5 * Math.random()) | 0)) % JITTER.length;
      }
      const ch = JITTER[pick[i]];
      const jit = 2 * r;
      const fx = d.px + (Math.random() - 0.5) * jit;
      const fy = d.py + (Math.random() - 0.5) * jit;

      ctx.clearRect(d.px - 0.64 * cell, d.py - 0.64 * cell, 1.28 * cell, 1.28 * cell);

      if (r > 0.5) {
        const e = (r - 0.5) * 2;
        ctx.fillStyle = `rgba(120, 205, 190, ${(0.22 * e).toFixed(3)})`;
        ctx.fillText(ch, fx - 1.1, fy);
        ctx.fillStyle = `rgba(226, 140, 128, ${(0.2 * e).toFixed(3)})`;
        ctx.fillText(ch, fx + 1.1, fy);
      }

      ctx.fillStyle = `rgba(240, 246, 230, ${(0.4 + 0.6 * r).toFixed(3)})`;
      ctx.fillText(ch, fx, fy);
    }

    raf = requestAnimationFrame(frame);
  }

  function onMove(e) {
    const rect = root.getBoundingClientRect();
    pointer.x = e.clientX - rect.left;
    pointer.y = e.clientY - rect.top;
    pointer.on = true;
  }
  function onLeave() {
    pointer.on = false;
  }
  function onScan() {
    scan = performance.now();
  }

  render();
  const ro = new ResizeObserver(() => {
    cancelAnimationFrame(rafResize);
    rafResize = requestAnimationFrame(render);
  });
  ro.observe(root);

  if (!reduceMotion) {
    root.addEventListener("pointermove", onMove);
    root.addEventListener("pointerleave", onLeave);
    root.addEventListener("interascii:scan", onScan);
    window.addEventListener("interascii:scan", onScan);
    raf = requestAnimationFrame(frame);
  }

  return () => {
    cancelAnimationFrame(raf);
    cancelAnimationFrame(rafResize);
    ro.disconnect();
    root.removeEventListener("pointermove", onMove);
    root.removeEventListener("pointerleave", onLeave);
    root.removeEventListener("interascii:scan", onScan);
    window.removeEventListener("interascii:scan", onScan);
    root.removeChild(canvas);
    root.removeChild(sr);
    root.classList.remove("interascii");
  };
}

(function attach(global) {
  global.mountWordmark = mountWordmark;
  if (typeof module !== "undefined" && module.exports) module.exports = mountWordmark;
})(typeof window !== "undefined" ? window : this);
