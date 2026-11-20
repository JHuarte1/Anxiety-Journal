// Lightweight responsive SVG line chart with crosshair + tooltip, buy/sell
// markers, shaded regions, bands and reference lines. No dependencies.

const NS = "http://www.w3.org/2000/svg";
const M = { top: 14, right: 16, bottom: 28, left: 58 };

function niceTicks(min, max, count = 5) {
  const span = max - min || 1;
  const step0 = span / count;
  const mag = Math.pow(10, Math.floor(Math.log10(step0)));
  const norm = step0 / mag;
  const step = (norm >= 5 ? 10 : norm >= 2 ? 5 : norm >= 1 ? 2 : 1) * mag;
  const ticks = [];
  for (let v = Math.ceil(min / step) * step; v <= max + 1e-9; v += step) ticks.push(+v.toFixed(10));
  return ticks;
}

function el(tag, attrs = {}, parent) {
  const n = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) if (v != null) n.setAttribute(k, v);
  if (parent) parent.appendChild(n);
  return n;
}

export function syncGroup() {
  const charts = [];
  return {
    add(c) { charts.push(c); },
    hover(i, src) { for (const c of charts) if (c !== src) c.showAt(i, false); },
    leave(src) { for (const c of charts) if (c !== src) c.hide(); },
  };
}

export function lineChart(container, initial) {
  let cfg = initial;
  container.classList.add("chart");
  const wrap = document.createElement("div");
  wrap.className = "chart-plot";
  container.innerHTML = "";
  container.appendChild(wrap);
  const tip = document.createElement("div");
  tip.className = "chart-tip";
  tip.setAttribute("role", "status");
  wrap.appendChild(tip);
  const legend = document.createElement("div");
  legend.className = "chart-legend";
  container.insertBefore(legend, wrap);

  let svg, geom, cross, dots = [];

  function render() {
    const width = Math.max(280, wrap.clientWidth || container.clientWidth || 600);
    const height = cfg.height || 300;
    if (svg) svg.remove();
    svg = el("svg", { width, height, viewBox: `0 0 ${width} ${height}`, role: "img", "aria-label": cfg.ariaLabel || "Line chart" });
    wrap.insertBefore(svg, tip);

    const series = cfg.series.filter((s) => s.values);
    if (!series.length) { geom = null; return; }
    const n =Math.max(...series.map((s) => s.values.length));
    const x0 = cfg.xStart ?? 0;
    let lo = Infinity, hi = -Infinity;
    const scan = (v) => { if (v != null && isFinite(v)) { lo = Math.min(lo, v); hi = Math.max(hi, v); } };
    for (const s of series) for (let i = x0; i < s.values.length; i++) scan(s.values[i]);
    if (cfg.band) for (let i = x0; i < n; i++) { scan(cfg.band.upper[i]); scan(cfg.band.lower[i]); }
    for (const h of cfg.hlines || []) scan(h.y);
    if (cfg.yDomain) [lo, hi] = cfg.yDomain;
    else { const pad = (hi - lo) * 0.06 || 1; lo -= pad; hi += pad; if (cfg.zeroBase && lo > 0) lo = 0; }

    const iw = width - M.left - M.right, ih = height - M.top - M.bottom;
    const xs = (i) => M.left + ((i - x0) / Math.max(1, n - 1 - x0)) * iw;
    const ys = (v) => M.top + (1 - (v - lo) / (hi - lo)) * ih;
    geom = { xs, ys, n, x0, iw, ih, width, height, series };

    // regions
    for (const r of cfg.regions || []) {
      el("rect", { x: xs(Math.max(r.from, x0)), y: M.top, width: Math.max(0, xs(r.to) - xs(Math.max(r.from, x0))), height: ih, fill: r.color, class: "region" }, svg);
      if (r.label && xs(r.to) - xs(r.from) > 60) {
        const t = el("text", { x: xs(Math.max(r.from, x0)) + 6, y: M.top + 14, class: "region-label" }, svg);
        t.textContent = r.label;
      }
    }

    // grid + y axis
    const yf = cfg.yFmt || ((v) => v.toFixed(0));
    for (const t of niceTicks(lo, hi, cfg.yTicks || 5)) {
      el("line", { x1: M.left, x2: width - M.right, y1: ys(t), y2: ys(t), class: "grid" }, svg);
      const tx = el("text", { x: M.left - 8, y: ys(t) + 4, class: "axis-label", "text-anchor": "end" }, svg);
      tx.textContent = yf(t);
    }
    // x axis labels
    const xl = cfg.xLabel || ((i) => String(i));
    const count = Math.max(2, Math.min(7, Math.floor(iw / 95)));
    for (let k = 0; k <= count; k++) {
      const i = Math.round(x0 + ((n - 1 - x0) * k) / count);
      const tx = el("text", { x: xs(i), y: height - 8, class: "axis-label", "text-anchor": k === 0 ? "start" : k === count ? "end" : "middle" }, svg);
      tx.textContent = xl(i);
    }
    el("line", { x1: M.left, x2: width - M.right, y1: M.top + ih, y2: M.top + ih, class: "axis" }, svg);

    // band
    if (cfg.band) {
      let d = "", started = false;
      const pts = [];
      for (let i = x0; i < n; i++) if (cfg.band.upper[i] != null) pts.push(i);
      pts.forEach((i, k) => { d += (k ? "L" : "M") + xs(i) + "," + ys(cfg.band.upper[i]); started = true; });
      for (let k = pts.length - 1; k >= 0; k--) d += "L" + xs(pts[k]) + "," + ys(cfg.band.lower[pts[k]]);
      if (started) el("path", { d: d + "Z", fill: cfg.band.color || "var(--band)", class: "band" }, svg);
    }

    // hlines
    for (const h of cfg.hlines || []) {
      el("line", { x1: M.left, x2: width - M.right, y1: ys(h.y), y2: ys(h.y), stroke: h.color || "var(--text-muted)", "stroke-dasharray": h.dash ?? "4 4", "stroke-width": 1.5 }, svg);
      if (h.label) {
        const t = el("text", { x: width - M.right - 4, y: ys(h.y) - 5, class: "hline-label", "text-anchor": "end" }, svg);
        t.textContent = h.label;
      }
    }

    // series
    for (const s of series) {
      let d = "", pen = false;
      for (let i = x0; i < s.values.length; i++) {
        const v = s.values[i];
        if (v == null || !isFinite(v)) { pen = false; continue; }
        d += (pen ? "L" : "M") + xs(i).toFixed(1) + "," + ys(v).toFixed(1);
        pen = true;
      }
      if (s.area) {
        const first = s.values.findIndex((v, i) => i >= x0 && v != null);
        el("path", { d: d + `L${xs(s.values.length - 1)},${ys(Math.max(lo, 0))}L${xs(first)},${ys(Math.max(lo, 0))}Z`, fill: s.color, opacity: 0.12 }, svg);
      }
      el("path", {
        d, fill: "none", stroke: s.color, "stroke-width": s.width ?? 2, "stroke-dasharray": s.dash,
        "stroke-linejoin": "round", "stroke-linecap": "round", opacity: s.opacity ?? 1,
      }, svg);
    }

    // markers
    for (const m of cfg.markers || []) {
      if (m.i < x0) continue;
      const x = xs(m.i), y = ys(m.y);
      if (m.type === "buy" || m.type === "sell") {
        const up = m.type === "buy";
        const off = up ? 9 : -9;
        const cy = y + off;
        const pts = up ? `${x},${cy - 6} ${x - 6},${cy + 5} ${x + 6},${cy + 5}` : `${x},${cy + 6} ${x - 6},${cy - 5} ${x + 6},${cy - 5}`;
        el("polygon", { points: pts, class: up ? "mk-buy" : "mk-sell" }, svg);
      } else {
        el("circle", { cx: x, cy: y, r: m.r || 5, class: "mk-dot", fill: m.color || "var(--text-primary)" }, svg);
      }
      if (m.label) {
        const t = el("text", { x, y: m.type === "sell" ? y - 20 : y + 28, class: "mk-label", "text-anchor": "middle" }, svg);
        t.textContent = m.label;
      }
    }

    // crosshair layer
    cross = el("line", { y1: M.top, y2: M.top + ih, class: "crosshair", visibility: "hidden" }, svg);
    dots = series.filter((s) => !s.faint).map((s) => el("circle", { r: 4, fill: s.color, class: "cross-dot", visibility: "hidden" }, svg));
    const hit = el("rect", { x: M.left, y: M.top, width: iw, height: ih, fill: "transparent", class: "hit" }, svg);
    hit.addEventListener("pointermove", (e) => {
      const rect = svg.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const i = Math.round(x0 + ((px - M.left) / iw) * (n - 1 - x0));
      api.showAt(Math.max(x0, Math.min(n - 1, i)), true);
    });
    hit.addEventListener("pointerleave", () => { api.hide(); cfg.group?.leave(api); });

    // legend
    legend.innerHTML = "";
    const named = series.filter((s) => s.name && !s.faint);
    if (named.length > 1 || cfg.markers?.length || cfg.legendExtra) {
      for (const s of named) {
        const item = document.createElement("span");
        item.className = "lg-item";
        item.innerHTML = `<span class="lg-swatch" style="background:${s.color}${s.dash ? ";background:repeating-linear-gradient(90deg," + s.color + " 0 5px,transparent 5px 8px)" : ""}"></span>${s.name}`;
        legend.appendChild(item);
      }
      if (cfg.markers?.some((m) => m.type === "buy")) legend.insertAdjacentHTML("beforeend", `<span class="lg-item"><span class="lg-tri buy"></span>Buy</span>`);
      if (cfg.markers?.some((m) => m.type === "sell")) legend.insertAdjacentHTML("beforeend", `<span class="lg-item"><span class="lg-tri sell"></span>Sell</span>`);
      if (cfg.legendExtra) legend.insertAdjacentHTML("beforeend", cfg.legendExtra);
    }
  }

  const api = {
    update(next) { cfg = { ...cfg, ...next }; render(); },
    showAt(i, fromUser) {
      if (!geom) return;
      const { xs, ys, series, width } = geom;
      const x = xs(i);
      cross.setAttribute("x1", x); cross.setAttribute("x2", x); cross.setAttribute("visibility", "visible");
      const visible = series.filter((s) => !s.faint);
      const yf = cfg.tipFmt || cfg.yFmt || ((v) => v.toFixed(2));
      let rows = "";
      visible.forEach((s, k) => {
        const v = s.values[i];
        if (v == null) { dots[k].setAttribute("visibility", "hidden"); return; }
        dots[k].setAttribute("cx", x); dots[k].setAttribute("cy", ys(v)); dots[k].setAttribute("visibility", "visible");
        if (s.name) rows += `<div class="tip-row"><span class="lg-swatch" style="background:${s.color}"></span><span>${s.name}</span><b>${(s.fmt || yf)(v)}</b></div>`;
      });
      for (const m of (cfg.markers || []).filter((m) => m.i === i && (m.type === "buy" || m.type === "sell"))) {
        rows += `<div class="tip-row tip-${m.type}"><span class="lg-tri ${m.type}"></span><span>${m.tip || (m.type === "buy" ? "Buy" : "Sell")}</span><b>${yf(m.y)}</b></div>`;
      }
      if (cfg.extraTooltip) for (const [k, v] of cfg.extraTooltip(i) || []) rows += `<div class="tip-row"><span></span><span>${k}</span><b>${v}</b></div>`;
      tip.innerHTML = `<div class="tip-title">${(cfg.xLabel || String)(i)}</div>${rows}`;
      tip.style.visibility = "visible";
      const tw = tip.offsetWidth;
      tip.style.left = (x + 14 + tw > width ? x - tw - 14 : x + 14) + "px";
      tip.style.top = M.top + 4 + "px";
      if (fromUser) { cfg.group?.hover(i, api); cfg.onHover?.(i); }
    },
    hide() {
      if (!cross) return;
      cross.setAttribute("visibility", "hidden");
      dots.forEach((d) => d.setAttribute("visibility", "hidden"));
      tip.style.visibility = "hidden";
    },
  };
  cfg.group?.add(api);

  render();
  let raf;
  const ro = new ResizeObserver(() => { cancelAnimationFrame(raf); raf = requestAnimationFrame(render); });
  ro.observe(wrap);
  return api;
}
