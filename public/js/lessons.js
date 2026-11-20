// Learning modules: concept text, an interactive lab, buy/sell rules,
// research evidence, and a short quiz.

import * as E from "./engine.js";
import { lineChart, syncGroup } from "./chart.js";
import { h, slider, select, segmented, button, stats, tone } from "./ui.js";

const { fmt } = E;
const C = {
  price: "var(--s1)", fast: "var(--s2)", slow: "var(--s3)", hold: "var(--text-muted)",
  strat: "var(--s1)", up: "var(--region-up)", down: "var(--region-down)",
};

// ---------- shared market presets (daily bars, ~5 years) ----------
export const MARKETS = [
  ["cycle", "Full market cycle"],
  ["bull", "Steady bull market"],
  ["bear", "Long bear market"],
  ["choppy", "Choppy / sideways"],
];

export function market(kind, seed) {
  switch (kind) {
    case "bull": return E.genPrices({ seed, regimes: [{ len: 1260, drift: 0.16, vol: 0.17 }] });
    case "bear": return E.genPrices({ seed, regimes: [{ len: 250, drift: 0.05, vol: 0.2 }, { len: 760, drift: -0.28, vol: 0.3 }, { len: 250, drift: 0.05, vol: 0.25 }] });
    case "choppy": return E.genRange({ seed, n: 1261, level: 100, vol: 0.24, revert: 0.03 });
    default: return E.genPrices({ seed, regimes: [
      { len: 380, drift: 0.24, vol: 0.16 }, { len: 170, drift: -0.7, vol: 0.38 },
      { len: 330, drift: 0.32, vol: 0.22 }, { len: 380, drift: 0.02, vol: 0.2 },
    ] });
  }
}

function marketControls(state, redraw) {
  const row = h(`<div class="controls"></div>`);
  row.appendChild(select({ label: "Market scenario", options: MARKETS, value: state.kind, onChange: (v) => { state.kind = v; redraw(); } }));
  const b = button("↻ New random market", () => { state.seed += 1; redraw(); });
  const wrapB = h(`<div class="ctl ctl-btn"></div>`);
  wrapB.appendChild(b);
  row.appendChild(wrapB);
  return row;
}

function chartBox(title, sub = "") {
  return h(`<figure class="chart-box"><figcaption><b>${title}</b>${sub ? `<span>${sub}</span>` : ""}</figcaption><div class="chart-host"></div></figure>`);
}

// ======================================================================
// MODULES
// ======================================================================
export const LESSONS = [
  // ------------------------------------------------------------------
  {
    id: "trends",
    title: "Reading Market Trends",
    tag: "Foundations",
    minutes: 8,
    blurb: "Spot uptrends, downtrends and ranges using moving averages, swing highs/lows, and support & resistance.",
    intro: `
      <p>A <b>trend</b> is the market's persistent direction. Before choosing any strategy you need to know
      which kind of market you are in, because strategies that thrive in trends get chopped up in ranges — and vice versa.</p>
      <ul>
        <li><b>Uptrend:</b> a series of <em>higher highs and higher lows</em>; price stays above a rising moving average.</li>
        <li><b>Downtrend:</b> <em>lower highs and lower lows</em>; price stays below a falling moving average.</li>
        <li><b>Range (sideways):</b> price bounces between <em>support</em> (a floor where buyers step in) and <em>resistance</em> (a ceiling where sellers appear).</li>
      </ul>
      <p>A <b>moving average (MA)</b> smooths out daily noise by averaging the last <i>N</i> closing prices. Short MAs (20 days) react fast but give false alarms; long MAs (200 days) are slow but reliable. Professionals widely watch the 50‑day and 200‑day.</p>`,
    labIntro: "Shaded green = price above a <b>rising</b> moving average (uptrend). Shaded red = price below a <b>falling</b> one (downtrend). Unshaded = no clear trend. Drag the slider to see how the MA length changes what counts as a trend.",
    lab(root) {
      const st = { kind: "cycle", seed: 4, n: 100, swings: true, sr: false };
      root.appendChild(marketControls(st, draw));
      const ctl = h(`<div class="controls"></div>`);
      ctl.appendChild(slider({ label: "Moving-average length", min: 10, max: 200, step: 5, value: st.n, fmt: (v) => v + " days", onInput: (v) => { st.n = v; draw(); } }));
      ctl.appendChild(segmented({ label: "Overlay", options: [["swings", "Swing highs/lows"], ["sr", "Support & resistance"], ["none", "None"]], value: "swings", onChange: (v) => { st.swings = v === "swings"; st.sr = v === "sr"; draw(); } }));
      root.appendChild(ctl);
      const box = chartBox("Price with trend shading", "Hover for values");
      root.appendChild(box);
      const out = h(`<div></div>`);
      root.appendChild(out);
      const chart = lineChart(box.querySelector(".chart-host"), { height: 340, series: [], xLabel: E.dayLabel, yFmt: fmt.px });

      function draw() {
        const p = market(st.kind, st.seed);
        const ma = E.sma(p, st.n);
        const regions = [];
        let cur = null;
        let up = 0, down = 0;
        for (let i = st.n + 5; i < p.length; i++) {
          const rising = ma[i] > ma[i - 5];
          const s = p[i] > ma[i] && rising ? "up" : p[i] < ma[i] && !rising ? "down" : null;
          if (s === "up") up++; else if (s === "down") down++;
          if (s !== cur?.s) {
            if (cur?.s) regions.push({ from: cur.from, to: i, color: cur.s === "up" ? C.up : C.down });
            cur = { s, from: i };
          }
        }
        if (cur?.s) regions.push({ from: cur.from, to: p.length - 1, color: cur.s === "up" ? C.up : C.down });

        const markers = [];
        let hlines = [];
        if (st.swings) {
          for (const s of E.swings(p, 25)) markers.push({ i: s.i, y: s.y, type: "dot", r: 4.5, color: s.type === "high" ? "var(--neg)" : "var(--pos)" });
        }
        if (st.sr) {
          // Support/resistance from the last ~120 days' swing points
          const recent = p.slice(-140);
          const lo = Math.min(...recent), hi = Math.max(...recent);
          hlines = [{ y: hi, label: "Resistance (recent high)", color: "var(--neg)" }, { y: lo, label: "Support (recent low)", color: "var(--pos)" }];
        }
        chart.update({
          series: [{ name: "Price", values: p, color: C.price }, { name: `${st.n}-day MA`, values: ma, color: C.fast, width: 2.5 }],
          regions, markers, hlines,
          legendExtra: `<span class="lg-item"><span class="lg-box" style="background:var(--region-up-solid)"></span>Uptrend</span><span class="lg-item"><span class="lg-box" style="background:var(--region-down-solid)"></span>Downtrend</span>` +
            (st.swings ? `<span class="lg-item"><span class="lg-dot" style="background:var(--neg)"></span>Swing high</span><span class="lg-item"><span class="lg-dot" style="background:var(--pos)"></span>Swing low</span>` : ""),
        });
        const total = p.length - st.n - 5;
        out.innerHTML = stats([
          { label: "Time in uptrend", value: fmt.pctAbs(up / total, 0) },
          { label: "Time in downtrend", value: fmt.pctAbs(down / total, 0) },
          { label: "No clear trend", value: fmt.pctAbs(1 - (up + down) / total, 0) },
          { label: "Trend changes", value: String(regions.length), sub: "fewer = smoother signal" },
        ]);
      }
      draw();
    },
    rules: {
      buy: ["Price makes a higher low and then breaks above the prior swing high.", "Price closes above a rising 50- or 200-day moving average.", "In a range: price bounces off well-tested support with a tight stop just below it."],
      sell: ["Price makes a lower high and breaks below the prior swing low.", "Price closes below a falling moving average.", "In a range: price stalls at resistance, or support breaks decisively."],
    },
    evidence: `Trend persistence is one of the best-documented patterns in markets. Moskowitz, Ooi & Pedersen (2012, <i>Journal of Financial Economics</i>) found "time-series momentum" — assets that rose over the past 12 months tended to keep rising over the next month — across 58 futures and currency markets over decades. Trends are not guaranteed to continue, and moving averages always lag: they confirm a trend after it has started.`,
    quiz: [
      { q: "Which pattern defines an uptrend?", options: ["Lower highs and lower lows", "Higher highs and higher lows", "Price touching the same level three times", "A single big green day"], answer: 1, why: "An uptrend is a staircase: each pullback stops higher than the last (higher low) and each rally goes further (higher high)." },
      { q: "Why might you prefer a 200-day MA over a 20-day MA?", options: ["It reacts faster to news", "It produces fewer false trend signals", "It predicts tomorrow's price", "It works only in bear markets"], answer: 1, why: "Longer averages filter out noise. The trade-off is lag — they confirm trends later." },
    ],
  },

  // ------------------------------------------------------------------
  {
    id: "ma-crossover",
    title: "Trend Following: Moving-Average Crossover",
    tag: "Strategy",
    minutes: 10,
    blurb: "Buy when a fast MA crosses above a slow MA (golden cross), sell on the reverse (death cross). Backtest it live.",
    intro: `
      <p>The crossover system turns trend-reading into hard rules — no guessing, no emotions:</p>
      <ul>
        <li><b>Buy (golden cross):</b> the fast MA (e.g. 50-day) crosses <em>above</em> the slow MA (e.g. 200-day).</li>
        <li><b>Sell (death cross):</b> the fast MA crosses <em>below</em> the slow MA. Move to cash.</li>
      </ul>
      <p>The goal is <b>not</b> to buy the exact bottom or sell the exact top. It's to capture the big middle of major trends and
      <b>sidestep the worst crashes</b>. The price you pay: you're late on every turn, and in sideways markets you get "whipsawed" by false signals.</p>`,
    labIntro: "Every trade below pays a 0.10% cost on each side. Compare the strategy to simply buying and holding. Try each market scenario — notice where it shines and where it struggles.",
    lab(root) {
      const st = { kind: "cycle", seed: 4, fast: 50, slow: 200 };
      root.appendChild(marketControls(st, draw));
      const ctl = h(`<div class="controls"></div>`);
      ctl.appendChild(slider({ label: "Fast MA", min: 5, max: 100, step: 5, value: st.fast, fmt: (v) => v + " days", onInput: (v) => { st.fast = v; draw(); } }));
      ctl.appendChild(slider({ label: "Slow MA", min: 50, max: 250, step: 10, value: st.slow, fmt: (v) => v + " days", onInput: (v) => { st.slow = v; draw(); } }));
      root.appendChild(ctl);
      const g = syncGroup();
      const b1 = chartBox("Price, moving averages and signals"), b2 = chartBox("Growth of $10,000", "Strategy vs buy-and-hold");
      root.append(b1, b2);
      const out = h(`<div></div>`);
      root.appendChild(out);
      const c1 = lineChart(b1.querySelector(".chart-host"), { height: 320, series: [], xLabel: E.dayLabel, yFmt: fmt.px, group: g });
      const c2 = lineChart(b2.querySelector(".chart-host"), { height: 240, series: [], xLabel: E.dayLabel, yFmt: fmt.usd0, group: g });
      function draw() {
        const p = market(st.kind, st.seed);
        const slow = Math.max(st.slow, st.fast + 10);
        const r = E.maCrossover(p, st.fast, slow);
        const x0 = slow - 1;
        c1.update({
          xStart: x0,
          series: [{ name: "Price", values: p, color: C.price, width: 1.5 }, { name: `Fast ${st.fast}d`, values: r.fastLine, color: C.fast }, { name: `Slow ${slow}d`, values: r.slowLine, color: C.slow, width: 2.5 }],
          markers: r.markers.map((m) => ({ ...m, tip: m.type === "buy" ? "Golden cross → buy" : "Death cross → sell" })),
        });
        c2.update({ xStart: x0, series: [{ name: "Crossover strategy", values: r.equity, color: C.strat }, { name: "Buy & hold", values: r.hold, color: C.hold, dash: "5 4" }] });
        const s = r.stats;
        out.innerHTML = stats([
          { label: "Strategy return", value: fmt.pct(s.ret), tone: tone(s.ret), sub: `Buy & hold ${fmt.pct(s.holdRet)}` },
          { label: "Worst drawdown", value: fmt.pct(s.mdd), tone: "neg", sub: `Buy & hold ${fmt.pct(s.holdMdd)}` },
          { label: "Trades", value: String(s.trades), sub: `Win rate ${fmt.pctAbs(s.winRate, 0)}` },
          { label: "Time invested", value: fmt.pctAbs(s.exposure, 0), sub: "rest of the time in cash" },
        ]);
      }
      draw();
    },
    rules: {
      buy: ["Fast MA closes above slow MA (classic: 50 above 200).", "Optional filter: only buy if the slow MA itself is rising.", "Size the position so a move back below the slow MA costs ≤ 1–2% of your account."],
      sell: ["Fast MA closes below slow MA — exit, no second-guessing.", "Hold cash (or short-term bonds) until the next golden cross."],
    },
    evidence: `Faber (2007, "A Quantitative Approach to Tactical Asset Allocation") showed that a simple 10-month moving-average rule on US stocks since 1900 produced returns similar to buy-and-hold with <b>roughly half the maximum drawdown</b>. Hurst, Ooi & Pedersen (2017, "A Century of Evidence on Trend-Following Investing") found trend following was profitable in every decade since 1880. Caveats: it usually <i>lags</i> buy-and-hold in strong bull markets, whipsaws in ranges, and taxes on frequent sales can erase much of the benefit in taxable accounts.`,
    quiz: [
      { q: "What is the main benefit of a 50/200 crossover strategy?", options: ["Buying the exact bottom", "Beating buy-and-hold every year", "Avoiding most of a prolonged crash", "Making many small trades"], answer: 2, why: "The strategy is late in and late out, but it exits during long declines — the main win is smaller drawdowns." },
      { q: "In which market does a crossover system perform worst?", options: ["A strong steady trend", "A choppy sideways range", "A long bear market", "A V-shaped recovery after a crash"], answer: 1, why: "In ranges the averages cross repeatedly, so you keep buying high and selling low — the 'whipsaw' effect." },
      { q: "If you shorten both moving averages, you typically get…", options: ["Fewer trades and more lag", "More trades, less lag, more false signals", "No change", "Guaranteed higher returns"], answer: 1, why: "Short averages react faster, which cuts lag but generates more false crossovers and costs." },
    ],
  },

  // ------------------------------------------------------------------
  {
    id: "momentum",
    title: "Momentum & Relative Strength",
    tag: "Strategy",
    minutes: 9,
    blurb: "Rotate into the strongest assets and out of the weakest. One of the most researched effects in finance.",
    intro: `
      <p><b>Relative-strength momentum</b> ranks a group of assets by their recent return and holds only the leaders.
      Winners tend to keep winning for a while because good news is absorbed gradually and investors herd into what's working.</p>
      <p>The rules for a simple sector rotation:</p>
      <ol>
        <li>Every month, measure each sector fund's return over the <b>lookback</b> (commonly 6–12 months).</li>
        <li>Hold the top <b>K</b> sectors in equal amounts.</li>
        <li>Next month, repeat. Sell anything that dropped out of the top K.</li>
      </ol>`,
    labIntro: "Six fictional sector funds. The strategy re-ranks them every month (21 trading days) and holds the leaders; it's compared to owning all six equally.",
    lab(root) {
      const st = { seed: 11, look: 6, k: 2 };
      const row = h(`<div class="controls"></div>`);
      row.appendChild(slider({ label: "Lookback", min: 1, max: 12, value: st.look, fmt: (v) => v + (v === 1 ? " month" : " months"), onInput: (v) => { st.look = v; draw(); } }));
      row.appendChild(slider({ label: "Number of leaders held", min: 1, max: 4, value: st.k, fmt: (v) => String(v), onInput: (v) => { st.k = v; draw(); } }));
      const bw = h(`<div class="ctl ctl-btn"></div>`);
      bw.appendChild(button("↻ New random sectors", () => { st.seed += 1; draw(); }));
      row.appendChild(bw);
      root.appendChild(row);
      const g = syncGroup();
      const b1 = chartBox("Sector funds (start = $100)"), b2 = chartBox("Growth of $10,000", "Momentum rotation vs owning all six");
      root.append(b1, b2);
      const out = h(`<div></div>`);
      root.appendChild(out);
      const colors = ["var(--s1)", "var(--s2)", "var(--s3)", "var(--s4)", "var(--s5)", "var(--s7)"];
      let picksAt = () => [];
      const c1 = lineChart(b1.querySelector(".chart-host"), { height: 300, series: [], xLabel: E.dayLabel, yFmt: fmt.px, group: g });
      const c2 = lineChart(b2.querySelector(".chart-host"), { height: 240, series: [], xLabel: E.dayLabel, yFmt: fmt.usd0, group: g, extraTooltip: (i) => [["Holding", picksAt(i)]] });
      function draw() {
        const u = E.genMomentumUniverse(st.seed);
        const r = E.momentumRotation(u.assets, { lookback: st.look * 21, topK: st.k });
        picksAt = (i) => {
          let last = null;
          for (const pl of r.picksLog) if (pl.i <= i) last = pl;
          return last ? last.picks.map((k) => u.names[k]).join(", ") : "—";
        };
        c1.update({ series: u.assets.map((a, k) => ({ name: u.names[k], values: a, color: colors[k], width: 1.75 })) });
        c2.update({ xStart: r.start, series: [{ name: "Momentum rotation", values: r.equity, color: C.strat }, { name: "Equal weight (all six)", values: r.ew, color: C.hold, dash: "5 4" }] });
        const s = r.stats;
        out.innerHTML = stats([
          { label: "Rotation return", value: fmt.pct(s.ret), tone: tone(s.ret), sub: `Equal weight ${fmt.pct(s.ewRet)}` },
          { label: "Annualized", value: fmt.pct(s.cagr), sub: `Equal weight ${fmt.pct(s.ewCagr)}` },
          { label: "Worst drawdown", value: fmt.pct(s.mdd), tone: "neg", sub: `Equal weight ${fmt.pct(s.ewMdd)}` },
          { label: "Rebalances", value: String(r.picksLog.length), sub: "monthly" },
        ]);
      }
      draw();
    },
    rules: {
      buy: ["Once a month, rank your universe (sectors, ETFs, or stocks) by 6–12-month return.", "Buy the top group in equal amounts.", "Many practitioners skip the most recent month, which tends to reverse briefly."],
      sell: ["Sell any holding that falls out of the top group at the monthly review.", "Optional 'absolute momentum' filter (Antonacci): if even the leaders have negative 12-month returns, hold bonds/cash instead."],
    },
    evidence: `Jegadeesh & Titman (1993, <i>Journal of Finance</i>) showed that buying past 3–12-month winners and selling losers earned about 1% per month in US stocks from 1965–1989; the effect has since been confirmed in international stocks, bonds, currencies and commodities (Asness, Moskowitz & Pedersen, 2013, "Value and Momentum Everywhere"). Caveats: momentum suffers sudden "crashes" at sharp market reversals (e.g. 2009), and high turnover makes costs and taxes significant.`,
    quiz: [
      { q: "A relative-strength strategy holds…", options: ["The assets that fell the most", "The assets with the best recent returns", "Whatever is cheapest by P/E", "A random selection"], answer: 1, why: "Momentum bets that recent leaders keep leading for a while." },
      { q: "Momentum's most notable weakness is…", options: ["It never trades", "Sharp losses when market leadership suddenly reverses", "It only works on bonds", "It requires leverage"], answer: 1, why: "When beaten-down assets snap back violently (often right after a crash), momentum portfolios can lose quickly." },
    ],
  },

  // ------------------------------------------------------------------
  {
    id: "mean-reversion",
    title: "Mean Reversion: RSI & Bollinger Bands",
    tag: "Strategy",
    minutes: 10,
    blurb: "Buy short-term oversold dips and sell into strength — in ranges. Learn why a stop-loss is mandatory.",
    intro: `
      <p>Mean reversion is the opposite bet to trend following: after an unusually sharp move, prices often snap back toward their average.</p>
      <ul>
        <li><b>RSI (Relative Strength Index)</b> scores the last 14 days' gains vs losses from 0–100. Below <b>30</b> = "oversold", above <b>70</b> = "overbought".</li>
        <li><b>Bollinger Bands</b> draw lines 2 standard deviations above and below a 20-day average. A close below the lower band is statistically stretched.</li>
      </ul>
      <p>The catch: in a strong downtrend, "oversold" can become <em>more</em> oversold. That's why every mean-reversion trade needs a <b>stop-loss</b> — a pre-set price where you admit you're wrong.</p>`,
    labIntro: "Try the strategy in a choppy market, then switch to a bear market and set the stop-loss to 0% (off) to see why stops matter.",
    lab(root) {
      const st = { kind: "choppy", seed: 9, mode: "rsi", low: 30, high: 70, stop: 0.08 };
      root.appendChild(marketControls(st, draw));
      const ctl = h(`<div class="controls"></div>`);
      ctl.appendChild(segmented({ label: "Indicator", options: [["rsi", "RSI"], ["bb", "Bollinger Bands"]], value: "rsi", onChange: (v) => { st.mode = v; draw(); } }));
      const sLow = slider({ label: "Buy when RSI below", min: 10, max: 45, value: st.low, onInput: (v) => { st.low = v; draw(); } });
      const sHigh = slider({ label: "Sell when RSI above", min: 50, max: 90, value: st.high, onInput: (v) => { st.high = v; draw(); } });
      ctl.append(sLow, sHigh);
      ctl.appendChild(slider({ label: "Stop-loss", min: 0, max: 0.2, step: 0.01, value: st.stop, fmt: (v) => (v === 0 ? "Off" : "-" + Math.round(v * 100) + "%"), onInput: (v) => { st.stop = v; draw(); } }));
      root.appendChild(ctl);
      const g = syncGroup();
      const b1 = chartBox("Price and signals"), b2 = chartBox("RSI (14-day)"), b3 = chartBox("Growth of $10,000", "Strategy vs buy-and-hold");
      root.append(b1, b2, b3);
      const out = h(`<div></div>`);
      root.appendChild(out);
      const c1 = lineChart(b1.querySelector(".chart-host"), { height: 300, series: [], xLabel: E.dayLabel, yFmt: fmt.px, group: g });
      const c2 = lineChart(b2.querySelector(".chart-host"), { height: 150, series: [], xLabel: E.dayLabel, yFmt: (v) => v.toFixed(0), yDomain: [0, 100], yTicks: 4, group: g });
      const c3 = lineChart(b3.querySelector(".chart-host"), { height: 220, series: [], xLabel: E.dayLabel, yFmt: fmt.usd0, group: g });
      function draw() {
        sLow.style.display = sHigh.style.display = st.mode === "rsi" ? "" : "none";
        const p = market(st.kind, st.seed);
        const rs = E.rsi(p, 14);
        const r = st.mode === "rsi" ? E.rsiReversion(p, { low: st.low, high: st.high, stop: st.stop }) : E.bollingerReversion(p, { stop: st.stop });
        const tip = (m) => (m.type === "buy" ? (st.mode === "rsi" ? "Oversold → buy" : "Below lower band → buy") : "Exit");
        c1.update({
          xStart: 20,
          series: [{ name: "Price", values: p, color: C.price, width: 1.5 }, ...(st.mode === "bb" ? [{ name: "20-day average", values: r.bands.mid, color: C.fast, width: 1.5 }] : [])],
          band: st.mode === "bb" ? { upper: r.bands.upper, lower: r.bands.lower } : null,
          legendExtra: st.mode === "bb" ? `<span class="lg-item"><span class="lg-box" style="background:var(--band-solid)"></span>Bollinger Bands (±2σ)</span>` : "",
          markers: r.markers.map((m) => ({ ...m, tip: tip(m) })),
        });
        c2.update({ xStart: 20, series: [{ name: "RSI", values: rs, color: C.slow, width: 1.5 }], hlines: st.mode === "rsi" ? [{ y: st.high, label: `Overbought ${st.high}`, color: "var(--neg)" }, { y: st.low, label: `Oversold ${st.low}`, color: "var(--pos)" }] : [{ y: 70, color: "var(--text-muted)" }, { y: 30, color: "var(--text-muted)" }] });
        c3.update({ xStart: 20, series: [{ name: "Mean-reversion strategy", values: r.equity, color: C.strat }, { name: "Buy & hold", values: r.hold, color: C.hold, dash: "5 4" }] });
        const s = r.stats;
        const losers = r.trades.filter((t) => t.ret < 0).map((t) => t.ret);
        out.innerHTML = stats([
          { label: "Strategy return", value: fmt.pct(s.ret), tone: tone(s.ret), sub: `Buy & hold ${fmt.pct(s.holdRet)}` },
          { label: "Win rate", value: fmt.pctAbs(s.winRate, 0), sub: `${s.trades} trades` },
          { label: "Biggest losing trade", value: losers.length ? fmt.pct(Math.min(...losers)) : "—", tone: "neg" },
          { label: "Worst drawdown", value: fmt.pct(s.mdd), tone: "neg", sub: `Buy & hold ${fmt.pct(s.holdMdd)}` },
        ]);
      }
      draw();
    },
    rules: {
      buy: ["Market is range-bound (flat 200-day MA) or in an uptrend — avoid buying dips in a downtrend.", "RSI(14) drops below 30, or price closes below the lower Bollinger Band.", "Place a stop-loss 5–10% below entry before you buy."],
      sell: ["RSI rises above 50–70, or price returns to the 20-day average (the 'mean').", "Stop-loss is hit — exit immediately, no averaging down.", "Time stop: if nothing happens within ~10 days, exit."],
    },
    evidence: `Short-term reversal is well documented: Lehmann (1990) and Jegadeesh (1990) found that stocks with the worst returns over the past week or month tend to outperform the following week or month. Connors & Alvarez (2009, <i>Short Term Trading Strategies That Work</i>) popularized RSI dip-buying above the 200-day average. Caveats: mean-reversion profits are small per trade and very sensitive to costs, and the rare large loss (a dip that keeps falling) can wipe out many small wins — hence the stop-loss and trend filter.`,
    quiz: [
      { q: "An RSI reading of 22 means…", options: ["The stock is overbought", "Recent losses have greatly outweighed gains (oversold)", "The stock has a P/E of 22", "The trend is up"], answer: 1, why: "RSI below 30 signals that selling has been unusually strong recently." },
      { q: "Why is a stop-loss essential for mean-reversion trading?", options: ["It increases the win rate", "It prevents a dip that keeps falling from becoming a catastrophic loss", "Brokers require it", "It guarantees profit"], answer: 1, why: "Mean reversion wins often but small; one unchecked loser in a real downtrend can erase many wins." },
    ],
  },

  // ------------------------------------------------------------------
  {
    id: "value",
    title: "Value Investing & Margin of Safety",
    tag: "Strategy",
    minutes: 8,
    blurb: "Estimate what a business is worth, then buy only at a discount. Patience is the edge.",
    intro: `
      <p>Benjamin Graham's idea: a stock's <b>price</b> swings with Mr. Market's moods, while the business's <b>intrinsic value</b> (what its future cash flows are worth) changes slowly.
      Buy when price falls well below value, and sell when it rises well above.</p>
      <p>The <b>margin of safety</b> is the discount you demand. A 30% margin of safety means you only buy at 70% of your fair-value estimate — so even if your estimate is somewhat wrong, you're protected.</p>
      <p>Common fair-value clues: price-to-earnings vs history and peers, discounted cash flow, price-to-book, and free-cash-flow yield.</p>`,
    labIntro: "The dashed line is the company's (fictional) fair value, growing ~8%/yr with its earnings. Price wanders around it with investor sentiment. Raise the margin of safety: you'll trade less, but buy cheaper.",
    lab(root) {
      const st = { seed: 7, mos: 0.2, prem: 0.1 };
      const ctl = h(`<div class="controls"></div>`);
      ctl.appendChild(slider({ label: "Margin of safety (buy below value by)", min: 0.05, max: 0.4, step: 0.05, value: st.mos, fmt: (v) => Math.round(v * 100) + "%", onInput: (v) => { st.mos = v; draw(); } }));
      ctl.appendChild(slider({ label: "Sell when above value by", min: 0, max: 0.4, step: 0.05, value: st.prem, fmt: (v) => Math.round(v * 100) + "%", onInput: (v) => { st.prem = v; draw(); } }));
      const bw = h(`<div class="ctl ctl-btn"></div>`);
      bw.appendChild(button("↻ New random company", () => { st.seed += 1; draw(); }));
      ctl.appendChild(bw);
      root.appendChild(ctl);
      const g = syncGroup();
      const b1 = chartBox("Price vs intrinsic value"), b2 = chartBox("Growth of $10,000", "Value strategy vs buy-and-hold");
      root.append(b1, b2);
      const out = h(`<div></div>`);
      root.appendChild(out);
      const c1 = lineChart(b1.querySelector(".chart-host"), { height: 320, series: [], xLabel: E.dayLabel, yFmt: fmt.px, group: g });
      const c2 = lineChart(b2.querySelector(".chart-host"), { height: 220, series: [], xLabel: E.dayLabel, yFmt: fmt.usd0, group: g });
      function draw() {
        const { fair, price } = E.genValueStock(st.seed);
        const r = E.valueStrategy(price, fair, { mos: st.mos, premium: st.prem });
        c1.update({
          series: [{ name: "Price", values: price, color: C.price, width: 1.5 }, { name: "Intrinsic value", values: fair, color: C.fast, dash: "6 4", width: 2 }, { name: "Buy zone ceiling", values: fair.map((f) => f * (1 - st.mos)), color: "var(--pos)", width: 1.25, dash: "2 3" }],
          markers: r.markers.map((m) => ({ ...m, tip: m.type === "buy" ? "Discount to value → buy" : "Above value → sell" })),
          extraTooltip: (i) => [["Price vs value", fmt.pct(price[i] / fair[i] - 1)]],
        });
        c2.update({ series: [{ name: "Value strategy", values: r.equity, color: C.strat }, { name: "Buy & hold", values: r.hold, color: C.hold, dash: "5 4" }] });
        const s = r.stats;
        const avgEntry = r.trades.length ? r.trades.reduce((a, t) => a + t.entryP / fair[t.entryI], 0) / r.trades.length - 1 : 0;
        out.innerHTML = stats([
          { label: "Strategy return", value: fmt.pct(s.ret), tone: tone(s.ret), sub: `Buy & hold ${fmt.pct(s.holdRet)}` },
          { label: "Trades", value: String(s.trades), sub: `Win rate ${fmt.pctAbs(s.winRate, 0)}` },
          { label: "Avg. entry vs value", value: r.trades.length ? fmt.pct(avgEntry) : "—", sub: "how cheap you bought" },
          { label: "Time invested", value: fmt.pctAbs(s.exposure, 0) },
        ]);
      }
      draw();
    },
    rules: {
      buy: ["Estimate intrinsic value with at least two methods (e.g. P/E vs history and a simple DCF).", "Buy only when price is 20–40% below that estimate.", "Check the business is healthy: stable earnings, manageable debt — cheap for a reason is a 'value trap'."],
      sell: ["Price rises to or above fair value.", "The business deteriorates and your value estimate falls (the thesis broke).", "You find a much better bargain elsewhere."],
    },
    evidence: `Fama & French (1992, 1993) documented that stocks with low price-to-book ratios outperformed expensive "growth" stocks over decades — the value premium. Graham & Dodd (1934) and Buffett's record popularized the margin-of-safety approach. Caveats: value can underperform for a decade or more (as US value did from roughly 2007–2020), requires real skill to estimate intrinsic value, and in reality fair value is uncertain — unlike in this simulation.`,
    quiz: [
      { q: "Fair value is $100 and you require a 25% margin of safety. Your maximum buy price is…", options: ["$125", "$100", "$75", "$25"], answer: 2, why: "$100 × (1 − 0.25) = $75." },
      { q: "A 'value trap' is…", options: ["A stock that looks cheap but keeps getting cheaper because the business is declining", "A stock above fair value", "A trading fee", "A type of stop-loss"], answer: 0, why: "Low price ratios can reflect real problems. Always check why a stock is cheap." },
    ],
  },

  // ------------------------------------------------------------------
  {
    id: "dca",
    title: "Dollar-Cost Averaging & Time in the Market",
    tag: "Strategy",
    minutes: 7,
    blurb: "Invest a fixed amount every month into a diversified index. Simple, low-cost, and very hard to beat.",
    intro: `
      <p><b>Dollar-cost averaging (DCA)</b> means investing the same amount on a schedule — say $500 every month — regardless of price.
      You automatically buy <em>more shares when prices are low</em> and fewer when they're high, and you never have to guess the right moment.</p>
      <p>Combined with a low-cost, broadly diversified <b>index fund</b>, it's the strategy with the strongest evidence for long-term investors.
      The lab compares it with a tempting alternative: <b>waiting for a dip</b> — saving cash and only investing after the market falls a certain amount.</p>`,
    labIntro: "Monthly data over 20 years of a fictional total-market index. The 'dip-waiter' saves the same amount each month but only invests (all saved cash) when the index is at least X% below its all-time high.",
    lab(root) {
      const st = { seed: 21, monthly: 500, dip: 0.15, scen: "normal" };
      const ctl = h(`<div class="controls"></div>`);
      ctl.appendChild(select({ label: "Scenario", options: [["normal", "Typical 20 years"], ["early", "Crash in year 2"], ["late", "Crash in year 18"], ["lost", "Lost decade, then recovery"]], value: st.scen, onChange: (v) => { st.scen = v; draw(); } }));
      ctl.appendChild(slider({ label: "Monthly investment", min: 100, max: 2000, step: 100, value: st.monthly, fmt: fmt.usd0, onInput: (v) => { st.monthly = v; draw(); } }));
      ctl.appendChild(slider({ label: "Dip-waiter buys after a drop of", min: 0.05, max: 0.4, step: 0.05, value: st.dip, fmt: (v) => Math.round(v * 100) + "%", onInput: (v) => { st.dip = v; draw(); } }));
      root.appendChild(ctl);
      const g = syncGroup();
      const b1 = chartBox("Index price (monthly)"), b2 = chartBox("Portfolio value", "Same total contributions, different timing");
      root.append(b1, b2);
      const out = h(`<div></div>`);
      root.appendChild(out);
      const c1 = lineChart(b1.querySelector(".chart-host"), { height: 220, series: [], xLabel: E.monthLabel, yFmt: fmt.px, group: g });
      const c2 = lineChart(b2.querySelector(".chart-host"), { height: 300, series: [], xLabel: E.monthLabel, yFmt: fmt.usd0, group: g });
      function draw() {
        const R = { normal: [{ len: 50, drift: 0.12, vol: 0.15 }, { len: 14, drift: -0.35, vol: 0.25 }, { len: 70, drift: 0.12, vol: 0.15 }, { len: 10, drift: -0.3, vol: 0.2 }, { len: 96, drift: 0.11, vol: 0.15 }],
          early: [{ len: 14, drift: 0.1, vol: 0.15 }, { len: 18, drift: -0.5, vol: 0.28 }, { len: 208, drift: 0.12, vol: 0.15 }],
          late: [{ len: 210, drift: 0.11, vol: 0.15 }, { len: 16, drift: -0.55, vol: 0.28 }, { len: 14, drift: 0.2, vol: 0.18 }],
          lost: [{ len: 20, drift: 0.05, vol: 0.18 }, { len: 24, drift: -0.3, vol: 0.25 }, { len: 40, drift: 0.12, vol: 0.18 }, { len: 18, drift: -0.4, vol: 0.28 }, { len: 138, drift: 0.13, vol: 0.15 }] }[st.scen];
        const p = E.genPrices({ seed: st.seed, regimes: R, periodsPerYear: 12 }).slice(0, 240);
        const d = E.dca(p, { monthly: st.monthly });
        // dip waiter
        let cash = 0, sh = 0, peak = 0;
        const dip = [], buys = [];
        for (let i = 0; i < p.length; i++) {
          cash += st.monthly;
          peak = Math.max(peak, p[i]);
          if (p[i] <= peak * (1 - st.dip) && cash > 0) { sh += cash / p[i]; buys.push({ i, y: p[i], type: "buy", tip: `Dip-waiter invests ${fmt.usd0(cash)}` }); cash = 0; }
          dip.push(cash + sh * p[i]);
        }
        c1.update({ series: [{ name: "Index", values: p, color: C.price }], markers: buys });
        c2.update({ zeroBase: true, series: [{ name: "Monthly DCA", values: d.value, color: C.strat }, { name: "Dip-waiter", values: dip, color: C.fast }, { name: "Total contributed", values: d.contributed, color: C.hold, dash: "5 4" }] });
        const last = p.length - 1, inv = d.contributed[last];
        out.innerHTML = stats([
          { label: "Total contributed", value: fmt.usd0(inv) },
          { label: "DCA ending value", value: fmt.usd0(d.value[last]), tone: tone(d.value[last] / inv - 1), sub: fmt.pct(d.value[last] / inv - 1) + " total gain" },
          { label: "Dip-waiter ending value", value: fmt.usd0(dip[last]), tone: tone(dip[last] / inv - 1), sub: `${buys.length} dip purchases` },
          { label: "DCA advantage", value: fmt.usd0(d.value[last] - dip[last]), tone: tone(d.value[last] - dip[last]) },
        ]);
      }
      draw();
    },
    rules: {
      buy: ["Automate a fixed contribution every payday into a low-cost, diversified index fund.", "Keep buying during crashes — that's when DCA buys the most shares.", "Have 3–6 months of expenses in an emergency fund so you never have to sell in a crash."],
      sell: ["When you need the money for its goal (retirement, house).", "Gradually shift toward bonds as the goal approaches, rather than selling in a panic.", "Rebalance once a year if your stock/bond mix drifts more than ~5%."],
    },
    evidence: `S&P's SPIVA scorecards consistently show that over 15 years roughly 90% of actively managed US large-cap funds underperform the S&P 500 index. Studies of investor behavior (e.g. DALBAR's annual QAIB, Morningstar's "Mind the Gap") find the average fund investor earns less than the funds they own, largely due to poorly timed buying and selling. Note: if you already have a lump sum, investing it all at once has historically beaten spreading it out about two-thirds of the time (Vanguard, 2012), because markets tend to rise — DCA's main strength is turning regular savings into a habit.`,
    quiz: [
      { q: "When the market falls, a dollar-cost averager…", options: ["Stops investing", "Buys more shares with the same dollar amount", "Sells everything", "Switches to options"], answer: 1, why: "A fixed dollar amount buys more shares at lower prices — that's the averaging effect." },
      { q: "Why does 'waiting for a dip' often underperform?", options: ["Dips never happen", "Cash sits uninvested while the market rises, and the dip may come from a higher level", "Fees are higher", "It's illegal"], answer: 1, why: "Markets rise more often than they fall, so time out of the market usually costs more than the dip saves." },
    ],
  },

  // ------------------------------------------------------------------
  {
    id: "risk",
    title: "Risk Management & Position Sizing",
    tag: "Essential",
    minutes: 9,
    blurb: "The strategy behind every strategy: how much to risk per trade so a losing streak can't knock you out.",
    intro: `
      <p>Even a great strategy loses often. What keeps you in the game is <b>position sizing</b>: deciding how much of your account you'll lose if a trade hits its stop.</p>
      <ul>
        <li><b>The 1–2% rule:</b> risk at most 1–2% of your account on any single trade. With $10,000, that's $100–$200 per trade.</li>
        <li><b>Position size</b> = (account × risk %) ÷ (entry price − stop price). Risking $100 with a $5 stop distance = 20 shares.</li>
        <li><b>Reward-to-risk (R):</b> if you risk $100 to make $200, that's 2R. With 2R trades you can be right only 40% of the time and still profit.</li>
        <li><b>Expectancy</b> = win% × average win − loss% × average loss. It must be positive, or no sizing will save you.</li>
      </ul>`,
    labIntro: "Each line is one possible future: 100 trades with the same edge but random luck. Increase the risk per trade and watch how the spread of outcomes — and the chance of losing half your account — explodes.",
    lab(root) {
      const st = { risk: 0.02, win: 0.45, rr: 2, seed: 3 };
      const ctl = h(`<div class="controls"></div>`);
      ctl.appendChild(slider({ label: "Risk per trade", min: 0.005, max: 0.25, step: 0.005, value: st.risk, fmt: (v) => (v * 100).toFixed(1) + "%", onInput: (v) => { st.risk = v; draw(); } }));
      ctl.appendChild(slider({ label: "Win rate", min: 0.25, max: 0.7, step: 0.01, value: st.win, fmt: (v) => Math.round(v * 100) + "%", onInput: (v) => { st.win = v; draw(); } }));
      ctl.appendChild(slider({ label: "Reward : risk", min: 0.5, max: 4, step: 0.25, value: st.rr, fmt: (v) => v.toFixed(2) + " : 1", onInput: (v) => { st.rr = v; draw(); } }));
      const bw = h(`<div class="ctl ctl-btn"></div>`);
      bw.appendChild(button("↻ Re-roll luck", () => { st.seed += 1; draw(); }));
      ctl.appendChild(bw);
      root.appendChild(ctl);
      const b1 = chartBox("100 simulated traders, same strategy", "Account value after each trade (start $10,000)");
      root.appendChild(b1);
      const out = h(`<div></div>`);
      root.appendChild(out);
      const table = h(`<div class="recovery"></div>`);
      root.appendChild(table);
      const c1 = lineChart(b1.querySelector(".chart-host"), { height: 320, series: [], xLabel: (i) => `Trade ${i}`, yFmt: fmt.usd0 });
      function draw() {
        const mc = E.monteCarloRisk({ riskPct: st.risk, winRate: st.win, rr: st.rr, seed: st.seed, paths: 100 });
        const n = mc.curves[0].length;
        const med = [], p10 = [], p90 = [];
        for (let t = 0; t < n; t++) {
          const col = mc.curves.map((c) => c[t]).sort((a, b) => a - b);
          med.push(col[50]); p10.push(col[10]); p90.push(col[90]);
        }
        c1.update({
          series: [
            ...mc.curves.slice(0, 60).map((c) => ({ values: c, color: "var(--s1)", width: 1, opacity: 0.16, faint: true })),
            { name: "Best 10% (90th pct)", values: p90, color: "var(--s3)", width: 2 },
            { name: "Median trader", values: med, color: "var(--s1)", width: 3 },
            { name: "Unlucky 10% (10th pct)", values: p10, color: "var(--s2)", width: 2 },
          ],
          hlines: [{ y: 10000, label: "Starting balance" }, { y: 5000, label: "−50% (ruin line)", color: "var(--neg)" }],
        });
        out.innerHTML = stats([
          { label: "Expectancy per trade", value: (mc.expectancy >= 0 ? "+" : "") + mc.expectancy.toFixed(2) + "R", tone: tone(mc.expectancy), sub: mc.expectancy > 0 ? "positive edge" : "losing system" },
          { label: "Median ending balance", value: fmt.usd0(mc.median), tone: tone(mc.median - 10000) },
          { label: "Unlucky 10% end below", value: fmt.usd0(mc.p10), tone: tone(mc.p10 - 10000) },
          { label: "Traders who hit −50%", value: fmt.pctAbs(mc.ruinedPct, 0), tone: mc.ruinedPct > 0.05 ? "neg" : "" },
        ]);
      }
      table.innerHTML = `<h4>The math of losses</h4><p>Losses hurt more than gains help. After a loss you need a bigger percentage gain just to get back to even:</p>
        <table><thead><tr><th>Loss</th><th>Gain needed to recover</th></tr></thead><tbody>
        ${[0.1, 0.2, 0.3, 0.5, 0.75, 0.9].map((l) => `<tr><td>−${l * 100}%</td><td>+${Math.round((1 / (1 - l) - 1) * 100)}%</td></tr>`).join("")}
        </tbody></table>`;
      draw();
    },
    rules: {
      buy: ["Before entering, define your stop-loss price and target.", "Size the position so hitting the stop loses ≤ 1–2% of your account.", "Only take trades with reward-to-risk of at least ~1.5–2 : 1.", "Diversify: avoid having more than ~5–10% of your account in any single stock."],
      sell: ["Stop-loss hit — exit without exceptions or moving the stop lower.", "Target reached, or a trailing stop locks in gains.", "Pause trading if your account falls 10–15% from its peak and review your process."],
    },
    evidence: `The mathematics here is not opinion: with a fixed edge, the variance of outcomes and the probability of ruin rise sharply with bet size (Kelly, 1956; Thorp's work on the Kelly criterion). Most professional traders risk well under 2% per position. Markowitz (1952) showed that diversification lowers risk without proportionally lowering expected return — "the only free lunch in finance." Caveat: real markets can gap past stop-loss prices, so actual losses can exceed planned risk.`,
    quiz: [
      { q: "Account $20,000, risk 1%, entry $50, stop $46. How many shares?", options: ["40", "50", "100", "400"], answer: 1, why: "Risk = $200. Stop distance = $4. $200 ÷ $4 = 50 shares." },
      { q: "You lose 50% of your account. What gain gets you back to even?", options: ["50%", "75%", "100%", "150%"], answer: 2, why: "Half of the money must double: $5,000 → $10,000 is +100%." },
      { q: "A system wins 40% of trades with 2:1 reward-to-risk. Its expectancy is…", options: ["−0.2R", "0R", "+0.2R", "+0.8R"], answer: 2, why: "0.4 × 2 − 0.6 × 1 = +0.2R per trade — a profitable system despite losing most trades." },
    ],
  },

  // ------------------------------------------------------------------
  {
    id: "plan",
    title: "Build Your Trading Plan",
    tag: "Capstone",
    minutes: 6,
    blurb: "Pull it all together: pick a strategy that fits you and write the rules down before you risk a dollar.",
    intro: `
      <p>Professional traders don't improvise. They follow a written plan and review it. Answer the questions below — your plan is saved in this browser and you can print it.</p>
      <p>A rule of thumb for choosing: if you have a full-time job and a long horizon, <b>DCA into index funds</b> is the core. Active strategies (trend, momentum, mean reversion, value) work best as a smaller "satellite" portion you can afford to experiment with.</p>`,
    labIntro: "",
    lab(root) {
      const KEY = "tw-plan";
      let saved = {};
      try { saved = JSON.parse(localStorage.getItem(KEY) || "{}"); } catch {}
      const fields = [
        ["goal", "What is this money for, and when will you need it?", "e.g. Retirement in 30 years; house deposit in 5 years"],
        ["core", "Core strategy (most of your money)", "e.g. $500/month DCA into a total-market index fund"],
        ["satellite", "Active strategy (if any) and % of portfolio", "e.g. 10% in 50/200 trend-following on a sector ETF"],
        ["entry", "Exact entry rule", "e.g. Buy when 50-day MA crosses above 200-day MA"],
        ["exit", "Exact exit rule and stop-loss", "e.g. Sell on death cross, or −8% from entry"],
        ["risk", "Max risk per trade and per position", "e.g. 1% of account at risk; no position > 10%"],
        ["review", "When will you review results?", "e.g. Last Sunday of each month; journal every trade"],
      ];
      const form = h(`<form class="plan"></form>`);
      for (const [k, label, ph] of fields) {
        const f = h(`<label class="plan-field"><span>${label}</span><textarea rows="2" placeholder="${ph}"></textarea></label>`);
        const ta = f.querySelector("textarea");
        ta.value = saved[k] || "";
        ta.addEventListener("input", () => { saved[k] = ta.value; try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch {} });
        form.appendChild(f);
      }
      const actions = h(`<div class="plan-actions"></div>`);
      actions.appendChild(button("Print my plan", () => window.print(), "btn"));
      actions.appendChild(button("Ask Coach to review my plan", () => {
        const text = fields.map(([k, l]) => `${l}: ${saved[k] || "(blank)"}`).join("\n");
        window.dispatchEvent(new CustomEvent("coach:ask", { detail: `Please review my trading plan and point out any gaps or risks:\n\n${text}` }));
      }));
      form.appendChild(actions);
      root.appendChild(form);
      const checklist = h(`<div class="checklist"><h4>Pre-trade checklist</h4><ul>
        ${["I know which market regime we're in (trend or range).", "My entry is based on my written rule, not a tip or a feeling.", "I've set my stop-loss and know the dollar amount I could lose.", "That amount is ≤ 2% of my account.", "Reward-to-risk is at least 1.5 : 1.", "I'm not trading to win back a recent loss."].map((t) => `<li><label><input type="checkbox"> ${t}</label></li>`).join("")}
      </ul></div>`);
      root.appendChild(checklist);
    },
    rules: null,
    evidence: `Barber & Odean (2000, "Trading Is Hazardous to Your Wealth") found that the most active retail traders earned about 6.5 percentage points less per year than the market, mostly from overtrading and costs. A written plan with fixed rules is the most practical defense against the behavioral biases — overconfidence, loss aversion, chasing — that drive those losses.`,
    quiz: [
      { q: "Which is the best reason to write down exit rules before entering?", options: ["Brokers require it", "It prevents emotional decisions in the moment", "It guarantees the trade wins", "It lowers commissions"], answer: 1, why: "In the heat of a losing trade, people rationalize holding. Pre-committed rules remove that choice." },
    ],
  },
];

// ======================================================================
// Rendering
// ======================================================================
export function progress() {
  try { return JSON.parse(localStorage.getItem("tw-progress") || "{}"); } catch { return {}; }
}
function saveProgress(p) { try { localStorage.setItem("tw-progress", JSON.stringify(p)); } catch {} }

export function renderLesson(root, id) {
  const idx = LESSONS.findIndex((l) => l.id === id);
  const L = LESSONS[idx];
  if (!L) { root.innerHTML = `<p>Module not found. <a href="#/learn">Back to modules</a></p>`; return; }
  const prev = LESSONS[idx - 1], next = LESSONS[idx + 1];
  root.innerHTML = "";
  const art = h(`
    <article class="lesson">
      <nav class="crumbs"><a href="#/learn">Learn</a> <span>›</span> ${L.title}</nav>
      <header class="lesson-head">
        <span class="pill">${L.tag}</span><span class="meta">Module ${idx + 1} of ${LESSONS.length} · ${L.minutes} min</span>
        <h1>${L.title}</h1>
        <p class="lede">${L.blurb}</p>
      </header>
      <section class="prose">${L.intro}</section>
      <section class="lab card"><h2>${L.id === "plan" ? "Your plan" : "Interactive lab"}</h2>${L.labIntro ? `<p class="muted">${L.labIntro}</p>` : ""}<div class="lab-body"></div></section>
      ${L.rules ? `<section class="rules"><div class="rule buy"><h3><span class="lg-tri buy"></span>When to buy</h3><ul>${L.rules.buy.map((r) => `<li>${r}</li>`).join("")}</ul></div><div class="rule sell"><h3><span class="lg-tri sell"></span>When to sell</h3><ul>${L.rules.sell.map((r) => `<li>${r}</li>`).join("")}</ul></div></section>` : ""}
      <aside class="evidence"><h3>What the research says</h3><p>${L.evidence}</p></aside>
      <section class="quiz card"><h2>Check your understanding</h2><div class="quiz-body"></div></section>
      <div class="ask-row"><button type="button" class="btn ghost ask-coach">💬 Ask Coach about ${L.title.split(":")[0]}</button></div>
      <nav class="pager">
        ${prev ? `<a class="btn ghost" href="#/learn/${prev.id}">← ${prev.title}</a>` : "<span></span>"}
        ${next ? `<a class="btn" href="#/learn/${next.id}">Next: ${next.title} →</a>` : `<a class="btn" href="#/cases">See the case studies →</a>`}
      </nav>
    </article>`);
  root.appendChild(art);
  L.lab(art.querySelector(".lab-body"));
  renderQuiz(art.querySelector(".quiz-body"), L);
  art.querySelector(".ask-coach").addEventListener("click", () =>
    window.dispatchEvent(new CustomEvent("coach:ask", { detail: `Can you explain the key ideas of "${L.title}" with a simple example?` })),
  );
}

function renderQuiz(root, L) {
  const prog = progress();
  let correct = 0;
  const answered = new Set();
  L.quiz.forEach((q, qi) => {
    const block = h(`<div class="q"><p class="q-text"><b>${qi + 1}.</b> ${q.q}</p><div class="q-opts"></div><p class="q-why" hidden></p></div>`);
    const opts = block.querySelector(".q-opts"), why = block.querySelector(".q-why");
    q.options.forEach((o, oi) => {
      const b = h(`<button type="button" class="q-opt">${o}</button>`);
      b.addEventListener("click", () => {
        if (answered.has(qi)) return;
        answered.add(qi);
        const ok = oi === q.answer;
        if (ok) correct++;
        b.classList.add(ok ? "right" : "wrong");
        opts.children[q.answer].classList.add("right");
        [...opts.children].forEach((c) => (c.disabled = true));
        why.hidden = false;
        why.innerHTML = `<b>${ok ? "✓ Correct." : "✗ Not quite."}</b> ${q.why}`;
        if (answered.size === L.quiz.length) {
          prog[L.id] = { done: true, score: correct, of: L.quiz.length };
          saveProgress(prog);
          root.insertAdjacentHTML("beforeend", `<p class="q-done">Module complete — you scored ${correct}/${L.quiz.length}.</p>`);
          window.dispatchEvent(new Event("progress:changed"));
        }
      });
      opts.appendChild(b);
    });
    root.appendChild(block);
  });
}

export function renderLessonIndex(root) {
  const prog = progress();
  const done = LESSONS.filter((l) => prog[l.id]?.done).length;
  root.innerHTML = `
    <section class="page-head">
      <h1>Learning modules</h1>
      <p class="lede">Eight short modules. Each has an interactive lab running on simulated markets, clear buy/sell rules, the research behind it, and a quick quiz.</p>
      <div class="progress"><div class="bar"><span style="width:${(done / LESSONS.length) * 100}%"></span></div><span>${done} of ${LESSONS.length} complete</span></div>
    </section>
    <div class="grid cards">
      ${LESSONS.map((l, i) => `
        <a class="card module-card" href="#/learn/${l.id}">
          <div class="mc-top"><span class="pill">${l.tag}</span>${prog[l.id]?.done ? `<span class="done">✓ ${prog[l.id].score}/${prog[l.id].of}</span>` : `<span class="meta">${l.minutes} min</span>`}</div>
          <h3>${i + 1}. ${l.title}</h3>
          <p>${l.blurb}</p>
        </a>`).join("")}
    </div>`;
}
