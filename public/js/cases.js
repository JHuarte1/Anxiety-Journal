// Case studies: fictional investors whose results come from running their
// actual decisions through simulated markets. Every number in the stories is
// computed, not hard-coded.

import * as E from "./engine.js";
import { lineChart, syncGroup } from "./chart.js";
import { h, stats, tone } from "./ui.js";

const { fmt } = E;

// ---- shared market paths ----
function indexMonthly() {
  return E.genPrices({ seed: 5, periodsPerYear: 12, regimes: [
    { len: 30, drift: 0.13, vol: 0.13 }, { len: 16, drift: -0.55, vol: 0.22 }, { len: 40, drift: 0.24, vol: 0.15 }, { len: 94, drift: 0.1, vol: 0.14 },
  ] }).slice(0, 181);
}
function indexDaily() {
  return E.genPrices({ seed: 31, regimes: [
    { len: 420, drift: 0.2, vol: 0.15 }, { len: 220, drift: -0.62, vol: 0.34 }, { len: 420, drift: 0.42, vol: 0.2 }, { len: 200, drift: 0.04, vol: 0.18 },
  ] });
}

export const CASES = [
  // ------------------------------------------------------------------
  {
    id: "maya",
    name: "Maya Torres",
    role: "Nurse, 29",
    avatar: "MT",
    result: "gain",
    strategy: "Dollar-cost averaging into an index fund",
    module: "dca",
    headline: "Kept investing $400 a month straight through a market crash that halved prices.",
    run() {
      const p = indexMonthly();
      const d = E.dca(p, { monthly: 400 });
      const last = p.length - 1;
      let crashLow = 0, peakBefore = 0;
      for (let i = 0; i < 60; i++) { if (p[i] > p[peakBefore]) peakBefore = i; }
      crashLow = peakBefore;
      for (let i = peakBefore; i < 70; i++) if (p[i] < p[crashLow]) crashLow = i;
      const crashDrop = p[crashLow] / p[peakBefore] - 1;
      const sharesDuringCrash = 400 / p[crashLow], sharesAtPeak = 400 / p[peakBefore];
      return {
        n: { invested: d.contributed[last], final: d.value[last], gain: d.value[last] - d.contributed[last], crashDrop, crashLow, peakBefore, extraShares: sharesDuringCrash / sharesAtPeak - 1, valueAtLow: d.value[crashLow], contribAtLow: d.contributed[crashLow] },
        charts: [
          { title: "Index fund price (monthly)", height: 220, xLabel: E.monthLabel, yFmt: E.fmt.px,
            series: [{ name: "Index", values: p, color: "var(--s1)" }],
            markers: [{ i: peakBefore, y: p[peakBefore], type: "dot", color: "var(--text-primary)", label: "Peak" }, { i: crashLow, y: p[crashLow], type: "dot", color: "var(--text-primary)", label: "Crash low" }] },
          { title: "Maya's account", height: 260, xLabel: E.monthLabel, yFmt: fmt.usd0, zeroBase: true,
            series: [{ name: "Account value", values: d.value, color: "var(--s1)" }, { name: "Money contributed", values: d.contributed, color: "var(--text-muted)", dash: "5 4" }] },
        ],
      };
    },
    story: (n) => `
      <p>Maya started investing at 29 with a simple rule: <b>$400 from every month's paycheck goes into a total-market index fund</b>, automatically. She never checked prices.</p>
      <p>In year ${Math.floor(n.peakBefore / 12) + 1} the market crashed <b>${fmt.pctAbs(-n.crashDrop, 0)}</b>. Her account showed ${fmt.usd0(n.valueAtLow)} after contributing ${fmt.usd0(n.contribAtLow)} — friends told her to stop. She didn't. At the bottom, each $400 bought <b>${fmt.pctAbs(n.extraShares, 0)} more shares</b> than it had at the peak.</p>
      <p>After 15 years she had contributed <b>${fmt.usd0(n.invested)}</b> and her account was worth <b>${fmt.usd0(n.final)}</b> — a gain of ${fmt.usd0(n.gain)}. The crash turned out to be the best buying opportunity of her life.</p>`,
    lessons: ["Automation beats willpower — she never had to decide whether to invest.", "Crashes are when DCA does its best work: the same dollars buy more shares.", "A diversified index fund can fall hard, but historically has recovered; a single stock may not."],
    stats: (n) => [
      { label: "Contributed", value: fmt.usd0(n.invested) },
      { label: "Final value", value: fmt.usd0(n.final), tone: "pos" },
      { label: "Total gain", value: fmt.pct(n.final / n.invested - 1), tone: "pos" },
      { label: "Worst moment", value: fmt.pct(n.crashDrop, 0), sub: "index drop she held through", tone: "neg" },
    ],
  },

  // ------------------------------------------------------------------
  {
    id: "marcus",
    name: "Marcus Bell",
    role: "Sales manager, 45",
    avatar: "MB",
    result: "loss",
    strategy: "Buy-and-hold… until panic",
    module: "dca",
    headline: "Sold everything near the bottom, then waited for 'things to feel safe'.",
    run() {
      const p = indexMonthly();
      const cap = 50000;
      const shares0 = cap / p[0];
      let shares = shares0, cash = 0, peak = p[0], sold = null, bought = null;
      const value = [], hold = [];
      for (let i = 0; i < p.length; i++) {
        peak = Math.max(peak, p[i]);
        if (!sold && p[i] <= peak * 0.7) { cash = shares * p[i]; shares = 0; sold = { i, y: p[i], peak }; }
        else if (sold && !bought && p[i] >= sold.peak) { shares = cash / p[i]; cash = 0; bought = { i, y: p[i] }; }
        value.push(cash + shares * p[i]);
        hold.push(shares0 * p[i]);
      }
      const last = p.length - 1;
      return {
        n: { cap, final: value[last], hold: hold[last], sold, bought, missed: hold[last] - value[last], soldValue: sold ? value[sold.i] : 0, monthsOut: bought ? bought.i - sold.i : 0 },
        charts: [
          { title: "Index fund price with Marcus's trades", height: 240, xLabel: E.monthLabel, yFmt: fmt.px,
            series: [{ name: "Index", values: p, color: "var(--s1)" }],
            markers: [sold && { ...sold, type: "sell", tip: "Panic sale" }, bought && { ...bought, type: "buy", tip: "Bought back" }].filter(Boolean) },
          { title: "Marcus vs. if he had just held", height: 260, xLabel: E.monthLabel, yFmt: fmt.usd0,
            series: [{ name: "Marcus", values: value, color: "var(--s2)" }, { name: "Just holding", values: hold, color: "var(--s1)", dash: "5 4" }] },
        ],
      };
    },
    story: (n) => `
      <p>Marcus invested a <b>${fmt.usd0(n.cap)}</b> bonus in the same index fund as Maya. When the crash hit and his account fell 30% from its high, the headlines were terrifying. He <b>sold everything at ${fmt.px(n.sold.y)}</b>, locking in ${fmt.usd0(n.soldValue)}.</p>
      <p>His plan was to "get back in when it feels safe." It never felt safe at the bottom, or during the rebound. He finally bought back <b>${n.monthsOut} months later at ${fmt.px(n.bought.y)}</b>, once prices had already returned to their old high — buying back fewer shares than he sold.</p>
      <p>He ended with <b>${fmt.usd0(n.final)}</b>. Had he done nothing at all, he'd have <b>${fmt.usd0(n.hold)}</b>. The panic cost him <b>${fmt.usd0(n.missed)}</b>.</p>`,
    lessons: ["Selling after a big drop converts a temporary paper loss into a permanent real one.", "The strongest rebound days often come right after the worst days — being out means missing them.", "If you can't stomach a 30–50% drop, own less stock (more bonds) <em>before</em> the crash, not after."],
    stats: (n) => [
      { label: "Invested", value: fmt.usd0(n.cap) },
      { label: "Final value", value: fmt.usd0(n.final), tone: tone(n.final - n.cap) },
      { label: "If he'd held", value: fmt.usd0(n.hold) },
      { label: "Cost of panic", value: "−" + fmt.usd0(n.missed), tone: "neg" },
    ],
  },

  // ------------------------------------------------------------------
  {
    id: "derek",
    name: "Derek Kim",
    role: "Software developer, 26",
    avatar: "DK",
    result: "loss",
    strategy: "FOMO + margin, no stop-loss",
    module: "risk",
    headline: "Bought a hyped stock after it tripled, on 2× margin, with no stop-loss.",
    run() {
      const p = E.genPrices({ seed: 77, start: 10, regimes: [{ len: 60, drift: 0.3, vol: 0.5 }, { len: 120, drift: 2.6, vol: 0.6 }, { len: 40, drift: 0, vol: 0.7 }, { len: 160, drift: -2.4, vol: 0.75 }, { len: 120, drift: -0.2, vol: 0.6 }] });
      const own = 20000;
      let entry = null, add = null, call = null;
      let shares = 0, loan = 0;
      const equity = new Array(p.length).fill(null);
      for (let i = 0; i < p.length; i++) {
        if (!entry && p[i] >= p[0] * 3) { shares = (own * 2) / p[i]; loan = own; entry = { i, y: p[i] }; }
        else if (entry && !add && !call && p[i] <= entry.y * 0.7) {
          // averages down: borrows another $10k
          shares += 10000 / p[i]; loan += 10000; add = { i, y: p[i] };
        }
        if (entry && !call && i !== add?.i) {
          const eq = shares * p[i] - loan;
          if (eq <= shares * p[i] * 0.25) { call = { i, y: p[i], eq }; } // 25% maintenance margin
          equity[i] = eq;
        } else if (call) equity[i] = call.eq;
        else if (entry) equity[i] = shares * p[i] - loan;
      }
      const left = call ? call.eq : shares * p[p.length - 1] - loan;
      const peakI = p.indexOf(Math.max(...p));
      return {
        n: { own, entry, add, call, left, loss: left - own, runup: entry.y / p[0] - 1, peak: p[peakI], fall: Math.min(...p.slice(peakI)) / p[peakI] - 1 },
        charts: [
          { title: "ZPHR share price", height: 260, xLabel: E.dayLabel, yFmt: fmt.px,
            series: [{ name: "ZPHR", values: p, color: "var(--s1)" }],
            markers: [{ ...entry, type: "buy", tip: "Buys $40k with 2× margin" }, add && { ...add, type: "buy", tip: "Averages down (+$10k borrowed)" }, call && { ...call, type: "sell", tip: "Margin call — forced sale" }].filter(Boolean) },
          { title: "Derek's equity (his own money)", height: 220, xLabel: E.dayLabel, yFmt: fmt.usd0, xStart: entry.i,
            series: [{ name: "Equity", values: equity, color: "var(--s2)" }], hlines: [{ y: own, label: "His $20,000" }] },
        ],
      };
    },
    story: (n) => `
      <p>Derek's group chat was buzzing about <b>ZPHR</b>, a small company that had already risen <b>${fmt.pctAbs(n.runup, 0)}</b>. Afraid of missing out, he put in his <b>${fmt.usd0(n.own)}</b> savings and <b>borrowed the same amount on margin</b> to buy ${fmt.usd0(n.own * 2)} worth at ${fmt.px(n.entry.y)}. He set no stop-loss — "it's going to the moon."</p>
      ${n.add ? `<p>When it dropped 30%, he was sure it was a bargain and <b>borrowed another $10,000 to average down</b> at ${fmt.px(n.add.y)}.</p>` : ""}
      <p>${n.call ? (n.add && n.call.i - n.add.i <= 5 ? `The extra debt left him almost no cushion. Just ${n.call.i - n.add.i} trading day${n.call.i - n.add.i > 1 ? "s" : ""} later his broker issued a <b>margin call</b> and force-sold everything at ${fmt.px(n.call.y)}.` : `As the fall continued, his broker issued a <b>margin call</b> and force-sold his shares at ${fmt.px(n.call.y)}.`) : "The stock kept sliding."} From its peak, ZPHR eventually fell <b>${fmt.pctAbs(-n.fall, 0)}</b>.</p>
      <p>Derek was left with <b>${fmt.usd0(Math.max(0, n.left))}</b> of his ${fmt.usd0(n.own)} — a loss of <b>${fmt.usd0(-n.loss)}</b>, or ${fmt.pctAbs(-n.loss / n.own, 0)} of his savings.</p>`,
    lessons: ["Buying <em>because</em> something already went up a lot is chasing, not a strategy.", "Leverage multiplies losses: a 50% drop on 2× margin wipes you out.", "Averaging down without a plan is how a bad trade becomes a disaster.", "A 1–2% risk rule with a stop-loss would have capped his loss at a few hundred dollars."],
    stats: (n) => [
      { label: "His own money", value: fmt.usd0(n.own) },
      { label: "Left after margin call", value: fmt.usd0(Math.max(0, n.left)), tone: "neg" },
      { label: "Loss", value: fmt.pct(n.loss / n.own, 0), tone: "neg" },
      { label: "Stock's fall from peak", value: fmt.pct(n.fall, 0), tone: "neg" },
    ],
  },

  // ------------------------------------------------------------------
  {
    id: "priya",
    name: "Priya Shah",
    role: "Engineer, 38",
    avatar: "PS",
    result: "gain",
    strategy: "50/200-day trend following",
    module: "ma-crossover",
    headline: "Followed the death cross out of the market and dodged most of a crash.",
    run() {
      const p = indexDaily();
      const r = E.maCrossover(p, 50, 200, { capital: 25000 });
      return {
        n: { ...r.stats, cap: 25000, finalHold: r.hold[p.length - 1], whipsaws: r.trades.filter((t) => t.ret < 0).length },
        charts: [
          { title: "Index with Priya's 50/200 signals", height: 280, xLabel: E.dayLabel, yFmt: fmt.px, xStart: 199,
            series: [{ name: "Index", values: p, color: "var(--s1)", width: 1.5 }, { name: "50-day", values: r.fastLine, color: "var(--s2)" }, { name: "200-day", values: r.slowLine, color: "var(--s3)", width: 2.5 }],
            markers: r.markers.map((m) => ({ ...m, tip: m.type === "buy" ? "Golden cross" : "Death cross" })) },
          { title: "Priya vs. buy-and-hold ($25,000 start)", height: 240, xLabel: E.dayLabel, yFmt: fmt.usd0, xStart: 199,
            series: [{ name: "Priya (trend following)", values: r.equity, color: "var(--s1)" }, { name: "Buy & hold", values: r.hold, color: "var(--text-muted)", dash: "5 4" }] },
        ],
      };
    },
    story: (n) => `
      <p>Priya wanted to stay invested in good times but not ride a crash all the way down. She wrote one rule on a sticky note: <b>"Own the index when the 50-day average is above the 200-day. Otherwise, hold cash."</b></p>
      <p>When the market rolled over, the death cross got her out. She sold below the top — trend following is always late — but avoided the worst of the decline. Her worst drawdown was <b>${fmt.pct(n.mdd, 0)}</b> versus <b>${fmt.pct(n.holdMdd, 0)}</b> for buy-and-hold.</p>
      <p>It wasn't free: ${n.whipsaws} of her ${n.trades} trades were small losers from false signals, and she re-entered the recovery late. She ended with <b>${fmt.usd0(n.final)}</b> (${fmt.pct(n.ret)}) versus ${fmt.usd0(n.finalHold)} (${fmt.pct(n.holdRet)}) for holding — and slept far better during the crash.</p>`,
    lessons: ["A mechanical rule removes the hardest part — deciding when to sell — from the moment of fear.", "Trend following trades a little upside for much smaller drawdowns.", "Expect whipsaws. Small losses from false signals are the insurance premium."],
    stats: (n) => [
      { label: "Final value", value: fmt.usd0(n.final), tone: tone(n.ret), sub: fmt.pct(n.ret) },
      { label: "Buy & hold", value: fmt.usd0(n.finalHold), sub: fmt.pct(n.holdRet) },
      { label: "Her worst drawdown", value: fmt.pct(n.mdd, 0), tone: "neg" },
      { label: "Buy & hold drawdown", value: fmt.pct(n.holdMdd, 0), tone: "neg" },
    ],
  },

  // ------------------------------------------------------------------
  {
    id: "lena",
    name: "Lena Novak",
    role: "Accountant, 52",
    avatar: "LN",
    result: "gain",
    strategy: "RSI mean reversion with stop-losses and small positions",
    module: "mean-reversion",
    headline: "Bought dips in a range-bound stock — and her stop-loss saved her when the range broke.",
    run() {
      const range = E.genRange({ seed: 32, n: 900, level: 60, vol: 0.22, revert: 0.1 });
      const tail = E.genPrices({ seed: 132, start: range[range.length - 1], regimes: [{ len: 160, drift: -1.1, vol: 0.18 }] }).slice(1);
      const p = range.concat(tail);
      const rules = { low: 35, high: 55 };
      const sizing = { capital: 30000, alloc: 0.25 }; // 25% position × 7% stop ≈ 1.75% of account at risk
      const withStop = E.rsiReversion(p, { ...rules, stop: 0.07 }, sizing);
      const noStop = E.rsiReversion(p, { ...rules, stop: 0 }, sizing);
      const last = p.length - 1;
      return {
        n: { ...withStop.stats, noStopFinal: noStop.equity[last], noStopRet: noStop.stats.ret, cap: 30000, breakI: range.length, stopsHit: withStop.trades.filter((t) => t.ret < -0.05).length },
        charts: [
          { title: "UTLX share price with Lena's trades", height: 280, xLabel: E.dayLabel, yFmt: fmt.px, xStart: 14,
            series: [{ name: "UTLX", values: p, color: "var(--s1)", width: 1.5 }],
            regions: [{ from: range.length, to: last, color: "var(--region-down)", label: "Range breaks down" }],
            markers: withStop.markers.map((m) => ({ ...m, tip: m.type === "buy" ? "RSI < 35 → buy" : "Exit (target or stop)" })) },
          { title: "Lena's account: with stop-loss vs. without", height: 240, xLabel: E.dayLabel, yFmt: fmt.usd0, xStart: 14,
            series: [{ name: "With 7% stop-loss", values: withStop.equity, color: "var(--s1)" }, { name: "Same trades, no stop", values: noStop.equity, color: "var(--s2)", dash: "5 4" }] },
        ],
      };
    },
    story: (n) => `
      <p>Lena noticed that UTLX, a sleepy utility stock, had traded in a range for years. Her plan: <b>buy when the 14-day RSI drops below 35, sell when it recovers above 55, and always place a 7% stop-loss</b>. Each position was 25% of her ${fmt.usd0(n.cap)} account, so a stopped-out trade cost her under 2% of the account.</p>
      <p>For three and a half years it worked quietly: ${n.trades} trades with a ${fmt.pctAbs(n.winRate, 0)} win rate — small, frequent gains.</p>
      <p>Then a regulatory change hit the company and the range broke. RSI said "oversold" again and again as the price kept falling. Lena's stop-loss took her out${n.stopsHit ? ` (${n.stopsHit} stop${n.stopsHit > 1 ? "s" : ""} hit in total)` : ""} — annoying, but small. She finished at <b>${fmt.usd0(n.final)}</b> (${fmt.pct(n.ret)}). Running the exact same entries <b>without a stop</b> would have ended at ${fmt.usd0(n.noStopFinal)} (${fmt.pct(n.noStopRet)}).</p>`,
    lessons: ["Mean reversion works in ranges and fails in trends — know which you're in.", "Many small wins can be erased by one unmanaged loser; the stop-loss is part of the strategy, not optional.", "Conservative position sizing let her keep trading through the bad stretch."],
    stats: (n) => [
      { label: "Final (with stops)", value: fmt.usd0(n.final), tone: tone(n.ret), sub: fmt.pct(n.ret) },
      { label: "Without stops", value: fmt.usd0(n.noStopFinal), tone: tone(n.noStopRet), sub: fmt.pct(n.noStopRet) },
      { label: "Trades", value: String(n.trades), sub: `Win rate ${fmt.pctAbs(n.winRate, 0)}` },
      { label: "Worst drawdown", value: fmt.pct(n.mdd, 0), tone: "neg" },
    ],
  },

  // ------------------------------------------------------------------
  {
    id: "sam",
    name: "Sam Okafor",
    role: "College student, 21",
    avatar: "SO",
    result: "loss",
    strategy: "Gut-feel day trading",
    module: "plan",
    headline: "Traded on gut feel, chasing yesterday's move. Costs and bad timing ate his returns.",
    run() {
      const p = E.genPrices({ seed: 42, regimes: [{ len: 504, drift: 0.12, vol: 0.22 }] });
      const rand = E.rng(99);
      const cap = 10000, cost = 0.0025; // small, illiquid trades: bid-ask spread + fees ≈ 0.25% per trade
      let cash = cap, sh = 0, trades = 0, fees = 0;
      const eq = [], hold = [], markers = [];
      const hs = cap / p[0];
      for (let i = 0; i < p.length; i++) {
        if (i > 1) {
          const up = p[i - 1] > p[i - 2];
          // chases: buys after up days, dumps after down days, acts on a whim ~70% of the time
          if (rand() < 0.7) {
            if (up && sh === 0) { fees += cash * cost; sh = (cash * (1 - cost)) / p[i]; cash = 0; trades++; markers.push({ i, y: p[i], type: "buy" }); }
            else if (!up && sh > 0) { const v = sh * p[i]; fees += v * cost; cash = v * (1 - cost); sh = 0; trades++; markers.push({ i, y: p[i], type: "sell" }); }
          }
        }
        eq.push(cash + sh * p[i]);
        hold.push(hs * p[i]);
      }
      const last = p.length - 1;
      return {
        n: { cap, final: eq[last], hold: hold[last], trades, fees },
        charts: [
          { title: "Stock price with Sam's trades (first 6 months shown in detail)", height: 260, xLabel: E.dayLabel, yFmt: fmt.px,
            series: [{ name: "Price", values: p.slice(0, 126), color: "var(--s1)" }], markers: markers.filter((m) => m.i < 126) },
          { title: "Sam vs. buying once and holding", height: 240, xLabel: E.dayLabel, yFmt: fmt.usd0,
            series: [{ name: "Sam", values: eq, color: "var(--s2)" }, { name: "Buy & hold", values: hold, color: "var(--s1)", dash: "5 4" }] },
        ],
      };
    },
    story: (n) => `
      <p>Sam downloaded a commission-free trading app and started with <b>${fmt.usd0(n.cap)}</b>. His "strategy": if the stock went up yesterday, buy — it's hot. If it went down, sell before it gets worse. No written rules, no journal.</p>
      <p>Over two years he made <b>${n.trades} trades</b>. "Free" trading wasn't free: bid-ask spreads and fees averaged about 0.25% per trade, adding up to <b>${fmt.usd0(n.fees)}</b>. Worse, reacting to yesterday's move meant he constantly bought after rises and sold after dips — buying high and selling low, hundreds of times.</p>
      <p>The stock itself rose; buying once and holding would have grown his money to <b>${fmt.usd0(n.hold)}</b>. Sam ended with <b>${fmt.usd0(n.final)}</b>.</p>`,
    lessons: ["Activity is not a strategy. Without a tested edge, more trades just means more costs.", "Day-to-day price moves are mostly noise; reacting to them is gambling.", "Write rules, journal every trade, and compare your results to a simple index benchmark."],
    stats: (n) => [
      { label: "Started with", value: fmt.usd0(n.cap) },
      { label: "Ended with", value: fmt.usd0(n.final), tone: tone(n.final - n.cap) },
      { label: "Buy & hold", value: fmt.usd0(n.hold), tone: tone(n.hold - n.cap) },
      { label: "Trades / costs", value: `${n.trades} / ${fmt.usd0(n.fees)}`, tone: "neg" },
    ],
  },
];

export function renderCaseIndex(root) {
  root.innerHTML = `
    <section class="page-head">
      <h1>Case studies</h1>
      <p class="lede">Six fictional investors, six real lessons. Each story is generated by running the person's actual decisions through a simulated market — the numbers are computed, not made up.</p>
    </section>
    <div class="grid cards">
      ${CASES.map((c) => `
        <a class="card case-card" href="#/cases/${c.id}">
          <div class="cc-top"><span class="avatar ${c.result}">${c.avatar}</span><div><h3>${c.name}</h3><span class="meta">${c.role}</span></div>
          <span class="badge ${c.result}">${c.result === "gain" ? "▲ Gain" : "▼ Loss"}</span></div>
          <p class="cc-strat">${c.strategy}</p>
          <p>${c.headline}</p>
        </a>`).join("")}
    </div>`;
}

export function renderCase(root, id, lessonsById) {
  const idx = CASES.findIndex((c) => c.id === id);
  const c = CASES[idx];
  if (!c) { root.innerHTML = `<p>Case not found. <a href="#/cases">Back</a></p>`; return; }
  const r = c.run();
  const next = CASES[(idx + 1) % CASES.length];
  const mod = lessonsById[c.module];
  root.innerHTML = "";
  const art = h(`
    <article class="case">
      <nav class="crumbs"><a href="#/cases">Case studies</a> <span>›</span> ${c.name}</nav>
      <header class="case-head">
        <span class="avatar lg ${c.result}">${c.avatar}</span>
        <div><h1>${c.name}</h1><p class="meta">${c.role} · <b>${c.strategy}</b></p></div>
        <span class="badge ${c.result}">${c.result === "gain" ? "▲ Good strategy" : "▼ Costly mistake"}</span>
      </header>
      ${stats(c.stats(r.n))}
      <div class="case-body">
        <section class="prose story">${c.story(r.n)}</section>
        <div class="case-charts"></div>
      </div>
      <aside class="takeaways ${c.result}"><h3>${c.result === "gain" ? "What went right" : "What went wrong"}</h3><ul>${c.lessons.map((l) => `<li>${l}</li>`).join("")}</ul></aside>
      <div class="ask-row">
        ${mod ? `<a class="btn ghost" href="#/learn/${mod.id}">Learn: ${mod.title}</a>` : ""}
        <button type="button" class="btn ghost ask-coach">💬 Ask Coach about ${c.name.split(" ")[0]}'s story</button>
      </div>
      <nav class="pager"><span></span><a class="btn" href="#/cases/${next.id}">Next case: ${next.name} →</a></nav>
    </article>`);
  root.appendChild(art);
  const host = art.querySelector(".case-charts");
  const g = syncGroup();
  for (const cfg of r.charts) {
    const box = h(`<figure class="chart-box"><figcaption><b>${cfg.title}</b></figcaption><div class="chart-host"></div></figure>`);
    host.appendChild(box);
    const sameAxis = r.charts.every((x) => x.xLabel === cfg.xLabel && (x.series[0].values.length === cfg.series[0].values.length));
    lineChart(box.querySelector(".chart-host"), { ...cfg, group: sameAxis ? g : null });
  }
  art.querySelector(".ask-coach").addEventListener("click", () =>
    window.dispatchEvent(new CustomEvent("coach:ask", { detail: `In the ${c.name} case study (${c.strategy}), what should ${c.name.split(" ")[0]} have done differently, or why did the strategy work?` })),
  );
}
