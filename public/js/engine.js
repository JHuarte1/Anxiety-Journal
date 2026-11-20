// Market simulation, indicators and backtests. All data is synthetic and
// seeded, so every chart is reproducible.

export const COST = 0.001; // 0.10% cost per buy or sell (commission + spread)

export function rng(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function gaussian(rand) {
  let u = 0, v = 0;
  while (u === 0) u = rand();
  while (v === 0) v = rand();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

/**
 * Generate a price path from a list of regimes.
 * regime: { len, drift (annual), vol (annual) }
 * periodsPerYear: 252 for daily, 12 for monthly.
 */
export function genPrices({ seed = 1, start = 100, regimes, periodsPerYear = 252 }) {
  const rand = rng(seed);
  const out = [start];
  let p = start;
  for (const r of regimes) {
    const mu = r.drift / periodsPerYear;
    const sd = r.vol / Math.sqrt(periodsPerYear);
    for (let i = 0; i < r.len; i++) {
      let ret = mu - 0.5 * sd * sd + sd * gaussian(rand);
      p = p * Math.exp(ret);
      out.push(p);
    }
  }
  return out;
}

// Range-bound market: price oscillates around a level (Ornstein–Uhlenbeck in log space)
export function genRange({ seed = 1, n = 500, level = 100, vol = 0.25, revert = 0.04, drift = 0 }) {
  const rand = rng(seed);
  const sd = vol / Math.sqrt(252);
  const out = [];
  let lp = Math.log(level);
  for (let i = 0; i < n; i++) {
    const center = Math.log(level) + (drift / 252) * i;
    lp += revert * (center - lp) + sd * gaussian(rand);
    out.push(Math.exp(lp));
  }
  return out;
}

// ---------- labels ----------
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export function dayLabel(i) {
  // ~21 trading days per month, fictional calendar starting "Year 1"
  const m = Math.floor(i / 21);
  return `${MONTHS[m % 12]} Y${Math.floor(m / 12) + 1}`;
}
export function monthLabel(i) {
  return `${MONTHS[i % 12]} Y${Math.floor(i / 12) + 1}`;
}

// ---------- formatting ----------
export const fmt = {
  usd: (v) => (v < 0 ? "-" : "") + "$" + Math.abs(v).toLocaleString(undefined, { maximumFractionDigits: Math.abs(v) < 100 ? 2 : 0 }),
  usd0: (v) => (v < 0 ? "-" : "") + "$" + Math.round(Math.abs(v)).toLocaleString(),
  px: (v) => "$" + v.toFixed(2),
  pct: (v, d = 1) => (v > 0 ? "+" : "") + (v * 100).toFixed(d) + "%",
  pctAbs: (v, d = 1) => (v * 100).toFixed(d) + "%",
  num: (v, d = 1) => v.toFixed(d),
};

// ---------- indicators ----------
export function sma(arr, n) {
  const out = new Array(arr.length).fill(null);
  let sum = 0;
  for (let i = 0; i < arr.length; i++) {
    sum += arr[i];
    if (i >= n) sum -= arr[i - n];
    if (i >= n - 1) out[i] = sum / n;
  }
  return out;
}

export function ema(arr, n) {
  const out = new Array(arr.length).fill(null);
  const k = 2 / (n + 1);
  let prev = null;
  for (let i = 0; i < arr.length; i++) {
    if (i === n - 1) {
      let s = 0;
      for (let j = 0; j < n; j++) s += arr[j];
      prev = s / n;
      out[i] = prev;
    } else if (i >= n) {
      prev = arr[i] * k + prev * (1 - k);
      out[i] = prev;
    }
  }
  return out;
}

export function rsi(arr, n = 14) {
  const out = new Array(arr.length).fill(null);
  let gain = 0, loss = 0;
  for (let i = 1; i < arr.length; i++) {
    const ch = arr[i] - arr[i - 1];
    const g = Math.max(ch, 0), l = Math.max(-ch, 0);
    if (i <= n) {
      gain += g / n;
      loss += l / n;
      if (i === n) out[i] = loss === 0 ? 100 : 100 - 100 / (1 + gain / loss);
    } else {
      gain = (gain * (n - 1) + g) / n;
      loss = (loss * (n - 1) + l) / n;
      out[i] = loss === 0 ? 100 : 100 - 100 / (1 + gain / loss);
    }
  }
  return out;
}

export function bollinger(arr, n = 20, k = 2) {
  const mid = sma(arr, n);
  const upper = new Array(arr.length).fill(null);
  const lower = new Array(arr.length).fill(null);
  for (let i = n - 1; i < arr.length; i++) {
    let s = 0;
    for (let j = i - n + 1; j <= i; j++) s += (arr[j] - mid[i]) ** 2;
    const sd = Math.sqrt(s / n);
    upper[i] = mid[i] + k * sd;
    lower[i] = mid[i] - k * sd;
  }
  return { mid, upper, lower };
}

// Swing highs/lows for trend structure (local extrema over a window)
export function swings(arr, w = 15) {
  const pts = [];
  for (let i = w; i < arr.length - w; i++) {
    let hi = true, lo = true;
    for (let j = i - w; j <= i + w; j++) {
      if (arr[j] > arr[i]) hi = false;
      if (arr[j] < arr[i]) lo = false;
    }
    if (hi) pts.push({ i, type: "high", y: arr[i] });
    if (lo) pts.push({ i, type: "low", y: arr[i] });
  }
  return pts;
}

// ---------- stats ----------
export function maxDrawdown(equity) {
  let peak = -Infinity, mdd = 0;
  for (const v of equity) {
    if (v == null) continue;
    peak = Math.max(peak, v);
    mdd = Math.min(mdd, v / peak - 1);
  }
  return mdd;
}

export function drawdownSeries(equity) {
  let peak = -Infinity;
  return equity.map((v) => {
    peak = Math.max(peak, v);
    return v / peak - 1;
  });
}

export function cagr(start, end, years) {
  return years > 0 ? Math.pow(end / start, 1 / years) - 1 : 0;
}

/**
 * Generic long/flat backtest. signal(i) returns true (be long) or false (be flat),
 * decided on bar i's close and executed at bar i's close (we only use data up to i).
 * Returns equity curve, buy-and-hold curve, trades and stats.
 */
export function runLongFlat(prices, wantLong, { capital = 10000, cost = COST, start = 0, alloc = 1 } = {}) {
  const equity = new Array(prices.length).fill(null);
  const hold = new Array(prices.length).fill(null);
  let cash = capital, shares = 0, inPos = false, entry = null;
  const trades = [], markers = [];
  const holdShares = (capital * (1 - cost)) / prices[start];
  for (let i = start; i < prices.length; i++) {
    const p = prices[i];
    const want = wantLong(i);
    if (want && !inPos) {
      const spend = cash * alloc; // alloc < 1 = position sizing (rest stays in cash)
      shares = (spend * (1 - cost)) / p;
      cash -= spend;
      inPos = true;
      entry = { i, p, value: shares * p };
      markers.push({ i, y: p, type: "buy" });
    } else if (!want && inPos) {
      cash += shares * p * (1 - cost);
      shares = 0;
      inPos = false;
      trades.push({ entryI: entry.i, exitI: i, entryP: entry.p, exitP: p, ret: (p * (1 - cost) ** 2) / entry.p - 1 });
      markers.push({ i, y: p, type: "sell" });
    }
    equity[i] = cash + shares * p;
    hold[i] = holdShares * p;
  }
  if (inPos) {
    const last = prices.length - 1;
    trades.push({ entryI: entry.i, exitI: last, entryP: entry.p, exitP: prices[last], ret: prices[last] / entry.p - 1, open: true });
  }
  return summarize({ equity, hold, trades, markers, capital, start, prices });
}

function summarize({ equity, hold, trades, markers, capital, start, prices, periodsPerYear = 252 }) {
  const last = equity.length - 1;
  const years = (last - start) / periodsPerYear;
  const wins = trades.filter((t) => t.ret > 0).length;
  let inMarket = 0;
  for (const t of trades) inMarket += t.exitI - t.entryI;
  return {
    equity, hold, trades, markers,
    stats: {
      final: equity[last],
      ret: equity[last] / capital - 1,
      holdRet: hold[last] / capital - 1,
      cagr: cagr(capital, equity[last], years),
      holdCagr: cagr(capital, hold[last], years),
      mdd: maxDrawdown(equity.slice(start)),
      holdMdd: maxDrawdown(hold.slice(start)),
      trades: trades.length,
      winRate: trades.length ? wins / trades.length : 0,
      exposure: (last - start) > 0 ? inMarket / (last - start) : 0,
    },
  };
}

// ---------- strategies ----------
export function maCrossover(prices, fast, slow, opts) {
  const f = sma(prices, fast), s = sma(prices, slow);
  const res = runLongFlat(prices, (i) => f[i] != null && s[i] != null && f[i] > s[i], { ...opts, start: slow - 1 });
  return { ...res, fastLine: f, slowLine: s };
}

export function rsiReversion(prices, { period = 14, low = 30, high = 70, stop = 0.08 } = {}, opts) {
  const r = rsi(prices, period);
  // After a stop-out, wait for RSI to recover above `low` before re-arming,
  // so we don't instantly re-buy a falling knife.
  let inPos = false, entryP = 0, armed = true;
  const res = runLongFlat(prices, (i) => {
    if (r[i] == null) return false;
    if (!armed && r[i] > low) armed = true;
    if (!inPos && armed && r[i] < low) { inPos = true; entryP = prices[i]; }
    else if (inPos && r[i] > high) inPos = false;
    else if (inPos && stop > 0 && prices[i] < entryP * (1 - stop)) { inPos = false; armed = false; }
    return inPos;
  }, { ...opts, start: period });
  return { ...res, rsi: r };
}

export function bollingerReversion(prices, { n = 20, k = 2, stop = 0.08 } = {}, opts) {
  const b = bollinger(prices, n, k);
  let inPos = false, entryP = 0, armed = true;
  const res = runLongFlat(prices, (i) => {
    if (b.mid[i] == null) return false;
    if (!armed && prices[i] > b.lower[i]) armed = true;
    if (!inPos && armed && prices[i] < b.lower[i]) { inPos = true; entryP = prices[i]; }
    else if (inPos && prices[i] > b.mid[i]) inPos = false;
    else if (inPos && stop > 0 && prices[i] < entryP * (1 - stop)) { inPos = false; armed = false; }
    return inPos;
  }, { ...opts, start: n - 1 });
  return { ...res, bands: b };
}

// Value: price = fair value × noise. Buy below fair×(1-mos), sell above fair×(1+premium).
export function valueStrategy(prices, fair, { mos = 0.2, premium = 0.1 } = {}, opts) {
  let inPos = false;
  return runLongFlat(prices, (i) => {
    if (!inPos && prices[i] < fair[i] * (1 - mos)) inPos = true;
    else if (inPos && prices[i] > fair[i] * (1 + premium)) inPos = false;
    return inPos;
  }, opts);
}

export function genValueStock(seed = 7, n = 1260) {
  const rand = rng(seed);
  const fair = [], price = [];
  let f = 50, dev = 0; // log deviation from fair value
  for (let i = 0; i < n; i++) {
    f *= Math.exp(0.08 / 252 + (0.06 / Math.sqrt(252)) * gaussian(rand)); // business value compounding ~8%/yr
    dev += -0.012 * dev + (0.3 / Math.sqrt(252)) * gaussian(rand); // sentiment swings around fair value
    fair.push(f);
    price.push(f * Math.exp(dev));
  }
  return { fair, price };
}

// Momentum rotation across several assets, monthly rebalance into top K by lookback return.
export function momentumRotation(assets, { lookback = 126, topK = 2, rebalance = 21, capital = 10000, cost = COST } = {}) {
  const n = assets[0].length;
  const start = lookback;
  const equity = new Array(n).fill(null);
  const ew = new Array(n).fill(null);
  let holdings = []; // [{a, shares}]
  let cash = capital;
  const ewShares = assets.map((a) => (capital / assets.length) * (1 - cost) / a[start]);
  const picksLog = [];
  for (let i = start; i < n; i++) {
    if ((i - start) % rebalance === 0) {
      const value = cash + holdings.reduce((s, h) => s + h.shares * assets[h.a][i], 0);
      const ranked = assets
        .map((a, idx) => ({ idx, r: a[i] / a[i - lookback] - 1 }))
        .sort((x, y) => y.r - x.r);
      const picks = ranked.slice(0, topK).map((x) => x.idx);
      const prev = holdings.map((h) => h.a).sort().join(",");
      const changed = prev !== [...picks].sort().join(",");
      const c = changed ? cost : 0;
      holdings = picks.map((a) => ({ a, shares: (value / topK) * (1 - c) / assets[a][i] }));
      cash = 0;
      picksLog.push({ i, picks, ranked });
    }
    equity[i] = cash + holdings.reduce((s, h) => s + h.shares * assets[h.a][i], 0);
    ew[i] = ewShares.reduce((s, sh, idx) => s + sh * assets[idx][i], 0);
  }
  const years = (n - 1 - start) / 252;
  return {
    equity, ew, picksLog, start,
    stats: {
      ret: equity[n - 1] / capital - 1,
      ewRet: ew[n - 1] / capital - 1,
      cagr: cagr(capital, equity[n - 1], years),
      ewCagr: cagr(capital, ew[n - 1], years),
      mdd: maxDrawdown(equity.slice(start)),
      ewMdd: maxDrawdown(ew.slice(start)),
    },
  };
}

export function genMomentumUniverse(seed = 11, n = 1260) {
  // Six fictional sector funds with persistent but changing leadership.
  const names = ["Tech", "Health", "Energy", "Finance", "Utilities", "Consumer"];
  const assets = names.map((_, k) => {
    const rand = rng(seed + k * 101);
    const regimes = [];
    let left = n;
    while (left > 0) {
      const len = Math.min(left, 150 + Math.floor(rand() * 250));
      regimes.push({ len, drift: -0.15 + rand() * 0.45, vol: 0.18 + rand() * 0.12 });
      left -= len;
    }
    return genPrices({ seed: seed * 7 + k, start: 100, regimes }).slice(0, n);
  });
  return { names, assets };
}

// Dollar-cost averaging (monthly prices)
export function dca(prices, { monthly = 500, initial = 0 } = {}) {
  let shares = initial / prices[0], invested = initial;
  const value = [], contributed = [];
  for (let i = 0; i < prices.length; i++) {
    if (i > 0 || initial === 0) {
      shares += monthly / prices[i];
      invested += monthly;
    }
    value.push(shares * prices[i]);
    contributed.push(invested);
  }
  return { value, contributed, shares };
}

// Risk-of-ruin Monte Carlo: fixed-fractional sizing
export function monteCarloRisk({ riskPct = 0.02, winRate = 0.5, rr = 2, trades = 100, paths = 200, seed = 3, ruin = 0.5 }) {
  const rand = rng(seed);
  const curves = [];
  let ruined = 0;
  const finals = [];
  for (let p = 0; p < paths; p++) {
    let eq = 10000;
    const c = [eq];
    let hit = false;
    for (let t = 0; t < trades; t++) {
      const risk = eq * riskPct;
      eq += rand() < winRate ? risk * rr : -risk;
      eq = Math.max(eq, 0);
      if (eq <= 10000 * (1 - ruin)) hit = true;
      c.push(eq);
    }
    if (hit) ruined++;
    finals.push(eq);
    curves.push(c);
  }
  finals.sort((a, b) => a - b);
  const median = finals[Math.floor(finals.length / 2)];
  const expectancy = winRate * rr - (1 - winRate); // in R multiples
  return { curves, ruinedPct: ruined / paths, median, p10: finals[Math.floor(paths * 0.1)], p90: finals[Math.floor(paths * 0.9)], expectancy };
}
