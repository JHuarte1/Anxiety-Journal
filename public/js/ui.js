// Small DOM helpers for controls and stat tiles.

export function h(html) {
  const t = document.createElement("template");
  t.innerHTML = html.trim();
  return t.content.firstElementChild;
}

let uid = 0;
export function slider({ label, min, max, step = 1, value, fmt = (v) => v, onInput }) {
  const id = "sl" + ++uid;
  const node = h(`
    <div class="ctl">
      <label for="${id}"><span>${label}</span><output>${fmt(value)}</output></label>
      <input id="${id}" type="range" min="${min}" max="${max}" step="${step}" value="${value}">
    </div>`);
  const input = node.querySelector("input"), out = node.querySelector("output");
  input.addEventListener("input", () => {
    const v = Number(input.value);
    out.textContent = fmt(v);
    onInput(v);
  });
  return node;
}

export function select({ label, options, value, onChange }) {
  const id = "se" + ++uid;
  const node = h(`
    <div class="ctl">
      <label for="${id}"><span>${label}</span></label>
      <select id="${id}">${options.map(([v, l]) => `<option value="${v}" ${v === value ? "selected" : ""}>${l}</option>`).join("")}</select>
    </div>`);
  node.querySelector("select").addEventListener("change", (e) => onChange(e.target.value));
  return node;
}

export function segmented({ label, options, value, onChange }) {
  const node = h(`<div class="ctl"><label><span>${label}</span></label><div class="seg" role="group" aria-label="${label}"></div></div>`);
  const seg = node.querySelector(".seg");
  for (const [v, l] of options) {
    const b = h(`<button type="button" aria-pressed="${v === value}">${l}</button>`);
    b.addEventListener("click", () => {
      seg.querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", "false"));
      b.setAttribute("aria-pressed", "true");
      onChange(v);
    });
    seg.appendChild(b);
  }
  return node;
}

export function button(label, onClick, cls = "btn ghost") {
  const b = h(`<button type="button" class="${cls}">${label}</button>`);
  b.addEventListener("click", onClick);
  return b;
}

export function stats(items) {
  return `<div class="stats">${items
    .map(
      (s) => `<div class="stat ${s.tone || ""}"><div class="stat-label">${s.label}</div><div class="stat-value">${s.value}</div>${s.sub ? `<div class="stat-sub">${s.sub}</div>` : ""}</div>`,
    )
    .join("")}</div>`;
}

export function tone(v) {
  return v > 0.0005 ? "pos" : v < -0.0005 ? "neg" : "";
}

export function escapeHtml(s) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}
