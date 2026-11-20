// "Coach" — the AI tutor chat widget. Streams answers from /api/chat
// (Claude via the server). If the server has no API key, or the site is
// hosted statically, it falls back to built-in answers.

import { escapeHtml } from "./ui.js";

const OFFLINE = [
  { k: ["moving average", "sma", "ema", " ma "], a: "A **moving average** is the average closing price over the last N days, recalculated daily. It smooths noise so you can see the trend. Price above a rising 200-day MA is the classic definition of a long-term uptrend. Try the **Reading Market Trends** module and drag the MA-length slider." },
  { k: ["golden cross", "death cross", "crossover"], a: "A **golden cross** is when the 50-day MA crosses above the 200-day MA — a buy signal in trend-following systems. A **death cross** is the reverse — a signal to move to cash. It's late by design, but historically has helped avoid the worst of long bear markets. See the **Trend Following** module's live backtest." },
  { k: ["rsi", "overbought", "oversold"], a: "**RSI** (Relative Strength Index) compares recent gains to recent losses on a 0–100 scale. Below 30 = oversold, above 70 = overbought. Mean-reversion traders buy oversold dips — but only with a stop-loss, because in a downtrend oversold can get more oversold. Try the **Mean Reversion** module." },
  { k: ["bollinger"], a: "**Bollinger Bands** are lines 2 standard deviations above and below a 20-day average. A close below the lower band means price is statistically stretched; mean-reversion traders buy there and sell back at the middle band. Toggle them on in the **Mean Reversion** module." },
  { k: ["momentum", "relative strength"], a: "**Momentum** investing holds the assets with the best returns over the past 6–12 months and rotates monthly. It's one of the most-replicated findings in finance (Jegadeesh & Titman 1993; Asness, Moskowitz & Pedersen 2013), but it can crash when leadership suddenly reverses. See the **Momentum** module." },
  { k: ["value", "intrinsic", "margin of safety", "p/e", "pe ratio"], a: "**Value investing** means estimating what a business is worth and buying only at a discount — the **margin of safety**. If fair value is $100 and you want a 30% margin, you buy at $70 or less. Watch out for value traps: stocks cheap because the business is shrinking. See the **Value Investing** module." },
  { k: ["dca", "dollar cost", "dollar-cost", "index fund", "etf"], a: "**Dollar-cost averaging** is investing a fixed amount on a schedule regardless of price. You buy more shares when prices are low and never have to time the market. Paired with a low-cost diversified index fund, it's the approach with the strongest long-term evidence. Read **Maya's** case study to see it through a crash." },
  { k: ["stop loss", "stop-loss", "stop"], a: "A **stop-loss** is a pre-set price at which you exit a losing trade. Decide it *before* entering. Place it where your trade idea is proven wrong (e.g. below support), then size the position so hitting it costs only 1–2% of your account. Note: prices can gap past stops." },
  { k: ["position siz", "how much", "1%", "2%", "risk per trade"], a: "**Position size = (account × risk %) ÷ (entry − stop)**. Example: $10,000 account, 1% risk = $100. Entry $50, stop $47 → $3 risk per share → 33 shares. The **Risk Management** module's simulator shows why risking 10%+ per trade leads to ruin even with a good strategy." },
  { k: ["when to buy", "best time to buy", "when should i buy", "invest"], a: "There's no single perfect moment, but evidence-based rules exist:\n\n- **Long-term investors:** buy on a schedule (DCA). Time in the market beats timing.\n- **Trend followers:** buy when price is above a rising 200-day MA or on a golden cross.\n- **Mean reversion:** buy oversold dips (RSI < 30) in range-bound markets, with a stop.\n- **Value:** buy when price is well below your fair-value estimate.\n\nEach module has a \"When to buy / When to sell\" box." },
  { k: ["when to sell", "best time to sell", "when should i sell", "divest", "take profit"], a: "Good sell rules are decided in advance:\n\n- Your **stop-loss** is hit.\n- Your **trend signal** flips (death cross, price below falling 200-day MA).\n- The **target** is reached or price returns to the mean/fair value.\n- Your **thesis breaks** (the business changes).\n- You **need the money** for its goal.\n\nAvoid selling just because of scary headlines — see **Marcus's** case study." },
  { k: ["drawdown"], a: "A **drawdown** is the drop from a peak to a trough. A 50% drawdown needs a +100% gain to recover. Trend following and diversification mainly aim to make drawdowns smaller so you can stick with your plan." },
  { k: ["leverage", "margin", "options"], a: "**Leverage** (margin, many options strategies) multiplies both gains and losses. With 2× margin, a 50% drop wipes out your money, and brokers can force-sell at the worst time (a margin call). **Derek's** case study shows how quickly this goes wrong. Beginners should avoid it." },
  { k: ["diversif"], a: "**Diversification** — owning many uncorrelated assets — lowers risk without proportionally lowering expected return. A total-market index fund owns thousands of companies, so one failure can't sink you. Keeping any single stock under ~5–10% of your portfolio is a common guideline." },
  { k: ["backtest", "overfit"], a: "A **backtest** runs strategy rules over past data. Beware **overfitting**: tweaking parameters until the past looks perfect. Test on many markets (use the \"New random market\" button in the labs), include costs, and prefer simple rules that work across a range of settings." },
  { k: ["trend", "uptrend", "downtrend", "support", "resistance"], a: "An **uptrend** makes higher highs and higher lows; a **downtrend** makes lower highs and lower lows. **Support** is a price floor where buyers have stepped in before; **resistance** is a ceiling. The **Reading Market Trends** module shades trends live and can draw support and resistance." },
];

function offlineAnswer(q) {
  const t = " " + q.toLowerCase() + " ";
  const hit = OFFLINE.find((e) => e.k.some((k) => t.includes(k)));
  return (hit ? hit.a : "I'm running in offline mode, so I can only answer common topics: moving averages, golden/death crosses, RSI, Bollinger Bands, momentum, value investing, dollar-cost averaging, stop-losses, position sizing, drawdowns, leverage, diversification, backtesting, and when to buy or sell.") +
    "\n\n_Offline mode — start the server with an ANTHROPIC_API_KEY for full AI answers._";
}

// Minimal, safe markdown: escape first, then bold/italic/lists/paragraphs.
function md(text) {
  const lines = escapeHtml(text).split("\n");
  let html = "", list = null;
  const inline = (s) => s.replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/(^|[^*])\*(?!\s)(.+?)\*/g, "$1<i>$2</i>").replace(/_(.+?)_/g, "<i>$1</i>").replace(/`(.+?)`/g, "<code>$1</code>");
  for (const raw of lines) {
    const line = raw.trimEnd();
    const ul = line.match(/^\s*[-•*]\s+(.*)/), ol = line.match(/^\s*\d+[.)]\s+(.*)/);
    if (ul || ol) {
      const type = ul ? "ul" : "ol";
      if (list !== type) { if (list) html += `</${list}>`; html += `<${type}>`; list = type; }
      html += `<li>${inline((ul || ol)[1])}</li>`;
      continue;
    }
    if (list) { html += `</${list}>`; list = null; }
    if (/^#{1,4}\s/.test(line)) html += `<p><b>${inline(line.replace(/^#+\s/, ""))}</b></p>`;
    else if (line.trim()) html += `<p>${inline(line)}</p>`;
  }
  if (list) html += `</${list}>`;
  return html;
}

export function initChat(getPage) {
  const root = document.getElementById("coach");
  const panel = root.querySelector(".coach-panel");
  const log = root.querySelector(".coach-log");
  const form = root.querySelector("form");
  const input = form.querySelector("textarea");
  const toggle = root.querySelector(".coach-toggle");
  const status = root.querySelector(".coach-status");
  const history = [];
  let busy = false;
  let mode = "checking";

  fetch("/api/status").then((r) => (r.ok ? r.json() : { ai: false })).then((s) => setMode(s.ai ? "ai" : "offline")).catch(() => setMode("offline"));
  function setMode(m) {
    mode = m;
    status.textContent = m === "ai" ? "AI tutor · online" : "Offline answers";
    status.dataset.mode = m;
  }

  function open(v = true) {
    root.classList.toggle("open", v);
    toggle.setAttribute("aria-expanded", String(v));
    panel.hidden = !v;
    if (v) setTimeout(() => input.focus(), 50);
  }
  toggle.addEventListener("click", () => open(!root.classList.contains("open")));
  root.querySelector(".coach-close").addEventListener("click", () => open(false));

  function bubble(role, html) {
    const b = document.createElement("div");
    b.className = "msg " + role;
    b.innerHTML = html;
    log.appendChild(b);
    log.scrollTop = log.scrollHeight;
    return b;
  }

  root.querySelectorAll(".coach-suggest button").forEach((b) => b.addEventListener("click", () => ask(b.textContent)));

  async function ask(q) {
    q = q.trim();
    if (!q || busy) return;
    open(true);
    root.querySelector(".coach-suggest")?.remove();
    busy = true;
    form.querySelector("button").disabled = true;
    bubble("user", md(q));
    history.push({ role: "user", content: q });
    const out = bubble("assistant", `<span class="typing"><i></i><i></i><i></i></span>`);
    let text = "";
    try {
      if (mode === "offline") throw new Error("offline");
      const res = await fetch("/api/chat", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ messages: history, page: getPage() }) });
      if (res.status === 503 || res.status === 404 || res.status === 405) { setMode("offline"); throw new Error("offline"); }
      if (!res.ok || !res.body) {
        const j = await res.json().catch(() => ({}));
        throw Object.assign(new Error(j.message || "Request failed"), { shown: true });
      }
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      let buf = "";
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        let idx;
        while ((idx = buf.indexOf("\n\n")) >= 0) {
          const chunk = buf.slice(0, idx);
          buf = buf.slice(idx + 2);
          const ev = /event: (\w+)/.exec(chunk)?.[1];
          const data = JSON.parse(/data: (.*)/s.exec(chunk)?.[1] || "{}");
          if (ev === "delta") { text += data.text; out.innerHTML = md(text); log.scrollTop = log.scrollHeight; }
          if (ev === "error") throw Object.assign(new Error(data.message), { shown: true });
        }
      }
      if (!text) throw Object.assign(new Error("Empty response — please try again."), { shown: true });
    } catch (err) {
      if (err.shown) {
        text = text || "";
        out.innerHTML = md(text) + `<p class="err">${escapeHtml(err.message)}</p>`;
      } else {
        text = offlineAnswer(q);
        out.innerHTML = md(text);
      }
    }
    history.push({ role: "assistant", content: text || "(no answer)" });
    busy = false;
    form.querySelector("button").disabled = false;
    log.scrollTop = log.scrollHeight;
  }

  form.addEventListener("submit", (e) => { e.preventDefault(); const q = input.value; input.value = ""; ask(q); });
  input.addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); form.requestSubmit(); } });
  window.addEventListener("coach:ask", (e) => ask(e.detail));
}
