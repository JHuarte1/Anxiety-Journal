import { LESSONS, renderLesson, renderLessonIndex, progress, market } from "./lessons.js";
import { CASES, renderCase, renderCaseIndex } from "./cases.js";
import { initChat } from "./chat.js";
import { lineChart } from "./chart.js";
import * as E from "./engine.js";

const view = document.getElementById("view");
const lessonsById = Object.fromEntries(LESSONS.map((l) => [l.id, l]));

const STRATEGIES = [
  { name: "Dollar-cost averaging into index funds", id: "dca", market: "Any — long horizon", hold: "Years to decades", effort: "Very low", evidence: 5, note: "Most investors' best core strategy; beats most active funds after costs." },
  { name: "Trend following (MA crossover)", id: "ma-crossover", market: "Strong trends & crashes", hold: "Months", effort: "Low", evidence: 4, note: "Similar returns to holding, much smaller drawdowns; lags in bull markets." },
  { name: "Momentum / relative strength", id: "momentum", market: "Persistent leadership", hold: "1–12 months", effort: "Medium", evidence: 4, note: "Documented worldwide since 1993; prone to sudden crashes." },
  { name: "Value investing", id: "value", market: "After sell-offs; patient investors", hold: "1–5 years", effort: "High (research)", evidence: 4, note: "Long-run premium, but can underperform for a decade." },
  { name: "Mean reversion (RSI / Bollinger)", id: "mean-reversion", market: "Range-bound", hold: "Days to weeks", effort: "High (active)", evidence: 3, note: "Small, frequent wins; very cost-sensitive; needs stops." },
];

function dots(n) {
  return `<span class="evd" aria-label="${n} of 5">${"●".repeat(n)}<span>${"●".repeat(5 - n)}</span></span>`;
}

function renderHome() {
  const prog = progress();
  const done = LESSONS.filter((l) => prog[l.id]?.done).length;
  view.innerHTML = `
    <section class="hero">
      <div class="hero-text">
        <p class="eyebrow">Learn to trade with evidence, not hype</p>
        <h1>Build trading strategies that actually hold up.</h1>
        <p class="lede">Interactive lessons on trends, entries and exits. Backtest five research-backed strategies on simulated markets, study investors who won and lost, and ask an AI coach anything.</p>
        <div class="hero-cta">
          <a class="btn" href="#/learn/${LESSONS.find((l) => !prog[l.id]?.done)?.id || "trends"}">${done ? "Continue learning" : "Start the first module"} →</a>
          <a class="btn ghost" href="#/cases">Read the case studies</a>
        </div>
        ${done ? `<p class="meta">${done} of ${LESSONS.length} modules complete</p>` : ""}
      </div>
      <figure class="hero-chart card"><figcaption><b>Golden cross &amp; death cross</b><span>Hover the chart · 50/200-day moving averages</span></figcaption><div class="chart-host"></div></figure>
    </section>

    <section class="features">
      <div class="feature"><span class="f-ico">📈</span><h3>Interactive labs</h3><p>Drag sliders and switch market scenarios to see exactly when each strategy buys and sells — and what it does to your money.</p></div>
      <div class="feature"><span class="f-ico">🔬</span><h3>Backed by research</h3><p>Every strategy comes with the academic evidence behind it and an honest list of when it fails.</p></div>
      <div class="feature"><span class="f-ico">👥</span><h3>Real-world stories</h3><p>Follow six fictional investors through crashes, bubbles and ranges to see good and bad decisions play out.</p></div>
      <div class="feature"><span class="f-ico">💬</span><h3>AI coach</h3><p>Stuck on a concept? Ask Coach, the built-in AI tutor, from any page.</p></div>
    </section>

    <section>
      <div class="section-head"><h2>The strategies at a glance</h2><a href="#/learn">All modules →</a></div>
      <div class="table-wrap card">
        <table class="strat-table">
          <thead><tr><th>Strategy</th><th>Works best in</th><th>Typical hold</th><th>Effort</th><th>Evidence</th></tr></thead>
          <tbody>${STRATEGIES.map((s) => `<tr><td><a href="#/learn/${s.id}"><b>${s.name}</b></a><small>${s.note}</small></td><td>${s.market}</td><td>${s.hold}</td><td>${s.effort}</td><td>${dots(s.evidence)}</td></tr>`).join("")}</tbody>
        </table>
      </div>
      <p class="meta">Evidence rating reflects the strength and consistency of published research, not a promise of future returns. All strategies need risk management — see <a href="#/learn/risk">Risk Management &amp; Position Sizing</a>.</p>
    </section>

    <section>
      <div class="section-head"><h2>Case studies</h2><a href="#/cases">All six →</a></div>
      <div class="grid cards three">
        ${CASES.slice(0, 3).map((c) => `
          <a class="card case-card" href="#/cases/${c.id}">
            <div class="cc-top"><span class="avatar ${c.result}">${c.avatar}</span><div><h3>${c.name}</h3><span class="meta">${c.role}</span></div><span class="badge ${c.result}">${c.result === "gain" ? "▲ Gain" : "▼ Loss"}</span></div>
            <p class="cc-strat">${c.strategy}</p><p>${c.headline}</p>
          </a>`).join("")}
      </div>
    </section>`;

  const p = market("cycle", 4);
  const r = E.maCrossover(p, 50, 200);
  lineChart(view.querySelector(".hero-chart .chart-host"), {
    height: 260, xStart: 199, xLabel: E.dayLabel, yFmt: E.fmt.px,
    series: [{ name: "Price", values: p, color: "var(--s1)", width: 1.5 }, { name: "50-day", values: r.fastLine, color: "var(--s2)" }, { name: "200-day", values: r.slowLine, color: "var(--s3)", width: 2.5 }],
    markers: r.markers.map((m) => ({ ...m, tip: m.type === "buy" ? "Golden cross → buy" : "Death cross → sell" })),
  });
}

function renderAbout() {
  view.innerHTML = `
    <article class="prose narrow">
      <h1>About TradeWise Academy</h1>
      <p>TradeWise is an educational site. Its goal is to help you understand how well-researched trading and investing strategies work, when they tend to succeed or fail, and how to manage risk.</p>
      <h2>About the data</h2>
      <p>All charts use <b>simulated</b> price data generated from statistical models with fixed random seeds, so results are reproducible. Simulations let you see how a strategy behaves in different market regimes, but they are not historical prices, and results in real markets will differ. Backtests include a 0.10% cost per buy and sell, but ignore taxes, slippage on gaps, and dividends.</p>
      <h2>About the case studies</h2>
      <p>Maya, Marcus, Derek, Priya, Lena and Sam are fictional. Their stories are generated by applying each person's decision rules to a simulated market, so every number in a story is computed from the chart you see.</p>
      <h2>About Coach, the AI tutor</h2>
      <p>Coach is powered by Claude, an AI model by Anthropic. It explains concepts but can make mistakes, has no live market data, and does not give personalized financial advice. Don't share personal financial details in the chat.</p>
      <h2>Important disclaimer</h2>
      <p class="disclaimer">Nothing on this site is financial, investment, tax or legal advice, or a recommendation to buy or sell any security. Trading involves risk, including the loss of principal. Past performance — real or simulated — does not guarantee future results. Consider speaking with a licensed financial adviser before making investment decisions.</p>
    </article>`;
}

function route() {
  const hash = location.hash.replace(/^#\/?/, "");
  const [section, id] = hash.split("/");
  document.querySelectorAll(".nav a").forEach((a) => a.classList.toggle("active", a.dataset.nav === (section || "home")));
  window.scrollTo(0, 0);
  if (section === "learn" && id) renderLesson(view, id);
  else if (section === "learn") renderLessonIndex(view);
  else if (section === "cases" && id) renderCase(view, id, lessonsById);
  else if (section === "cases") renderCaseIndex(view);
  else if (section === "about") renderAbout();
  else renderHome();
  const title = view.querySelector("h1")?.textContent;
  document.title = title && section ? `${title} · TradeWise Academy` : "TradeWise Academy";
  view.focus({ preventScroll: true });
}

function currentPage() {
  const h1 = view.querySelector("h1")?.textContent || "Home";
  const hash = location.hash || "#/";
  return `${h1} (${hash})`;
}

// theme toggle
const themeBtn = document.getElementById("theme");
function applyTheme(t) {
  if (t) document.documentElement.dataset.theme = t; else delete document.documentElement.dataset.theme;
  const dark = t ? t === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
  themeBtn.textContent = dark ? "☀︎" : "☾";
  themeBtn.setAttribute("aria-label", dark ? "Switch to light theme" : "Switch to dark theme");
}
let saved = null;
try { saved = localStorage.getItem("tw-theme"); } catch {}
applyTheme(saved);
themeBtn.addEventListener("click", () => {
  const dark = document.documentElement.dataset.theme ? document.documentElement.dataset.theme === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
  const next = dark ? "light" : "dark";
  try { localStorage.setItem("tw-theme", next); } catch {}
  applyTheme(next);
});

// mobile nav
document.querySelector(".nav-toggle").addEventListener("click", (e) => {
  const nav = document.querySelector(".nav");
  const open = nav.classList.toggle("open");
  e.currentTarget.setAttribute("aria-expanded", String(open));
});
document.querySelector(".nav").addEventListener("click", (e) => { if (e.target.closest("a")) e.currentTarget.classList.remove("open"); });

window.addEventListener("hashchange", route);
route();
initChat(currentPage);
