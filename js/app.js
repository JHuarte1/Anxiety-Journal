// Cleared to Pass: views, practice sessions, and navigation.
(function () {
  'use strict';

  const app = document.getElementById('app');
  const { RATING, REQ, BONUS } = Store;
  const $ = (s, el = document) => el.querySelector(s);
  const PLANE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5l8 2.5z"/></svg>';

  const ENCOURAGE = [
    'You\'ve done the work. Now just say it.',
    'Examiners want you to pass.',
    'Slow is smooth, and smooth is fast.',
    '"Let me look that up" is a great answer.',
    'Answer what was asked, then stop talking.',
    'Breathe. You know more than you think.',
    'Think like the pilot in command.',
    'Every answer out loud makes the real one easier.',
    'Confidence comes from repetition, and you\'re repeating.',
    'It\'s a conversation, not an interrogation.',
    'Safety first, then the regulation. That\'s how examiners think.',
    'Nerves mean you care. Use them.'
  ];

  const TIPS = [
    'If you don\'t know, say so and show where you\'d find it. That\'s good judgment, not a failure.',
    'Answer the question, then pause. Over-answering opens doors you don\'t need to open.',
    'Tie answers back to safety and risk management whenever you can.',
    'Bring tabbed references (FAR/AIM, POH, Chart Supplement) and know where things are.',
    'It\'s okay to ask the examiner to repeat or rephrase a question.',
    'Correct yourself if you misspeak. Examiners respect that.'
  ];

  let session = null;
  let tick = null;
  let objectUrls = [];
  let notesTimer = null;

  // ---------- helpers
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  function shuffle(a) {
    a = a.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  const fmt = n => Number(n || 0).toLocaleString();
  const pct = x => Math.round(x * 100);
  const pick = a => a[Math.floor(Math.random() * a.length)];
  function fmtDate(ds) {
    if (!ds) return '';
    const [y, m, d] = ds.split('-').map(Number);
    return new Date(y, m - 1, d).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' });
  }

  function toast(msg) {
    const t = document.getElementById('toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toast._t);
    toast._t = setTimeout(() => t.classList.remove('show'), 3200);
  }

  function celebrate() {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const fly = document.createElement('div');
    fly.className = 'flyby';
    fly.innerHTML = PLANE;
    document.body.appendChild(fly);
    const colors = ['#f2c14e', '#ffffff', '#8fb4ff', '#ffd98f'];
    for (let i = 0; i < 40; i++) {
      const c = document.createElement('div');
      c.className = 'confetti';
      c.style.left = Math.random() * 100 + 'vw';
      c.style.background = pick(colors);
      c.style.animationDuration = 2.5 + Math.random() * 2.5 + 's';
      c.style.animationDelay = Math.random() * 0.8 + 's';
      document.body.appendChild(c);
      setTimeout(() => c.remove(), 6000);
    }
    setTimeout(() => fly.remove(), 3500);
  }

  function applyTheme() {
    const t = Store.state.settings.theme;
    if (t === 'night') document.documentElement.dataset.theme = 'dark';
    else if (t === 'day') document.documentElement.dataset.theme = 'light';
    else delete document.documentElement.dataset.theme;
  }

  function stopTick() { if (tick) { clearInterval(tick); tick = null; } }
  function revokeUrls() { objectUrls.forEach(u => URL.revokeObjectURL(u)); objectUrls = []; }

  // ---------- routing
  // Each new view rises in. Re-renders inside the same view stay still.
  function animateIn() {
    if (!app) return;
    app.classList.remove('enter');
    void app.offsetWidth;
    app.classList.add('enter');
    clearTimeout(animateIn.t);
    animateIn.t = setTimeout(() => app.classList.remove('enter'), 900);
  }

  function route() {
    animateIn();
    stopTick();
    revokeUrls();
    const parts = location.hash.replace(/^#\/?/, '').split('/');
    if (parts[0] !== 'session' && session && !session.done) abandonSession();
    window.scrollTo(0, 0);
    if (parts[0] === 'm' && CTP.modules[parts[1]]) {
      const mid = parts[1];
      if (!isUnlocked(mid)) {
        if (goalId()) toast(`${CTP.modules[mid].name} is locked. To open it, change your checkride in Settings.`);
        location.hash = '#/';
        return;
      }
      if (parts[2] === 'practice') return viewSetup(mid);
      if (parts[2] === 'scenarios') return viewScenarios(mid);
      if (parts[2] === 'signoff') return viewSignoff(mid);
      if (parts[2] === 'drills') return parts[3] ? viewDrill(mid, parts[3]) : viewDrills(mid);
      return viewModule(mid);
    }
    if (parts[0] === 'session') return session ? renderSession() : (location.hash = '#/');
    if (parts[0] === 'settings') return viewSettings();
    if (parts[0] === 'about') return viewAbout();
    return viewHome();
  }

  function abandonSession() {
    Listen.stop(); Speak.stop();
    if (Voice.Rec.active) Voice.Rec.stop();
    session = null;
  }

  // ---------- checkride goal and unlocks
  // The pilot picks the certificate they're working toward when they create their profile.
  // That certificate and every one before it (Private, Instrument, Commercial, CFI) are unlocked.
  const goalId = () => (CTP.modules[Store.state.profile.goal] ? Store.state.profile.goal : null);
  const unlocksFor = id => CTP.order.slice(0, CTP.order.indexOf(id) + 1);
  const unlockedIds = () => (goalId() ? unlocksFor(goalId()) : []);
  const isUnlocked = mid => unlockedIds().includes(mid);

  // Side view of a small jet for the takeoff animation.
  const SIDE_PLANE = `<svg viewBox="0 0 160 60" aria-hidden="true">
    <path class="p-stab" d="M10 30 L1 26 L1 34 L16 34 Z"/>
    <path class="p-fin" d="M17 26 L8 5 L22 5 L42 23 Z"/>
    <path class="p-body" d="M14 30 C14 25 22 23 34 23 L118 23 C134 23 148 26 157 31 C148 35 134 37 118 37 L34 37 C22 37 14 35 14 30 Z"/>
    <rect class="p-stripe" x="30" y="32" width="96" height="2" rx="1"/>
    <path class="p-glass" d="M137 25.5 L148 28.5 L146 31 L135 29.5 Z"/>
    <g class="p-wins">${[46, 56, 66, 76, 86, 96, 106, 116].map(x => `<circle cx="${x}" cy="28" r="1.8"/>`).join('')}</g>
    <path class="p-wing" d="M64 31 L100 31 L86 47 L73 47 Z"/>
  </svg>`;

  // The takeoff: the jet rolls, rotates, and climbs out, and the next screen appears underneath.
  function takeoff(done) {
    const reduced = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return done();
    const el = document.createElement('div');
    el.className = 'takeoff';
    el.setAttribute('aria-hidden', 'true');
    el.innerHTML = `<div class="to-glow"></div><div class="to-cloud c1"></div><div class="to-cloud c2"></div><div class="to-cloud c3"></div>
      <div class="to-ground"><div class="to-runway"><div class="to-center"></div><div class="to-edge"></div></div></div>
      <div class="to-plane">${SIDE_PLANE}</div>
      <p class="to-text"><span>Cleared for takeoff</span></p>`;
    document.body.appendChild(el);
    setTimeout(done, 1500);
    setTimeout(() => el.classList.add('out'), 1560);
    setTimeout(() => el.remove(), 2200);
  }

  function ringSvg(p) {
    const r = 52, c = 2 * Math.PI * r;
    return `<svg class="ring" viewBox="0 0 120 120" aria-hidden="true">
      <defs><linearGradient id="ring-g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f2c14e"/><stop offset="1" stop-color="#d1952a"/></linearGradient></defs>
      <circle class="ring-track" cx="60" cy="60" r="${r}"/>
      <circle class="ring-fill" cx="60" cy="60" r="${r}" style="--c:${c.toFixed(1)};--off:${(c * (1 - Math.min(1, p))).toFixed(1)}"/>
    </svg>`;
  }

  // Count numbers up when the dashboard appears.
  function countUp(root) {
    const reduced = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    root.querySelectorAll('[data-count]').forEach(el => {
      const to = Number(el.dataset.count);
      if (reduced || !to) { el.textContent = fmt(to); return; }
      const t0 = performance.now(), dur = 1100;
      const step = now => {
        const k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 3);
        el.textContent = fmt(Math.round(to * e));
        if (k < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
  }

  const HOW = [
    { title: 'Hear the question', text: 'An examiner-style question, just like the real oral.',
      svg: `<svg viewBox="0 0 120 84" aria-hidden="true"><rect class="il-card" x="8" y="10" width="86" height="54" rx="10"/><path class="il-card" d="M26 62 L20 77 L42 63 Z"/><rect class="il-line" x="20" y="23" width="54" height="6" rx="3"/><rect class="il-line soft" x="20" y="35" width="42" height="6" rx="3"/><rect class="il-line soft" x="20" y="47" width="28" height="6" rx="3"/><g class="il-bob"><circle class="il-gold" cx="98" cy="20" r="14"/><text x="98" y="26" text-anchor="middle" class="il-q">?</text></g></svg>` },
    { title: 'Think it through', text: 'A short timer gives you a moment to gather your answer.',
      svg: `<svg viewBox="0 0 120 84" aria-hidden="true"><circle class="il-dial" cx="60" cy="44" r="32"/>${[0, 45, 90, 135, 180, 225, 270, 315].map(a => `<line class="il-tick" x1="60" y1="16" x2="60" y2="21" transform="rotate(${a} 60 44)"/>`).join('')}<circle class="il-arc" cx="60" cy="44" r="25" pathLength="100" transform="rotate(-90 60 44)"/><line class="il-needle" x1="60" y1="44" x2="60" y2="22"/><circle class="il-hub" cx="60" cy="44" r="4"/></svg>` },
    { title: 'Answer out loud', text: 'Say it like you would to the examiner. The mic writes it down.',
      svg: `<svg viewBox="0 0 120 84" aria-hidden="true"><path class="il-wave w2" d="M27 14 q-13 20 0 40"/><path class="il-wave w1" d="M35 20 q-8 14 0 28"/><path class="il-wave w1" d="M85 20 q8 14 0 28"/><path class="il-wave w2" d="M93 14 q13 20 0 40"/><rect class="il-mic" x="50" y="10" width="20" height="38" rx="10"/><path class="il-stroke" d="M42 36 a18 18 0 0 0 36 0"/><line class="il-stroke" x1="60" y1="54" x2="60" y2="68"/><line class="il-stroke" x1="49" y1="70" x2="71" y2="70"/></svg>` },
    { title: 'Get graded', text: 'See which key points you hit, then hear the simple answer.',
      svg: `<svg viewBox="0 0 120 84" aria-hidden="true"><rect class="il-card" x="6" y="12" width="72" height="62" rx="10"/>${[28, 44, 60].map((y, i) => `<circle class="${i < 2 ? 'il-ok' : 'il-miss'}" cx="20" cy="${y}" r="6"/><path class="il-mark" d="${i < 2 ? `M17 ${y} l2.5 2.5 l4.5 -5` : `M17.5 ${y - 2.5} l5 5 M22.5 ${y - 2.5} l-5 5`}"/><rect class="il-line ${i ? 'soft' : ''}" x="31" y="${y - 3}" width="${[38, 32, 26][i]}" height="6" rx="3"/>`).join('')}<g class="il-pop"><circle class="il-badge" cx="96" cy="28" r="16"/><path class="il-mark big" d="M89 28 l5 5 l9 -10"/></g><path class="il-spk" d="M86 58 h5 l7 -6 v20 l-7 -6 h-5 z"/><path class="il-wave w1" d="M103 56 q4 6 0 12"/><path class="il-wave w2" d="M108 52 q7 10 0 20"/></svg>` }
  ];

  // ---------- home: a focused dashboard for the pilot's own checkride
  function viewHome() {
    const mid = goalId();
    if (!mid) {
      app.innerHTML = `<section class="hero"><p class="eyebrow">Welcome aboard</p><h1>Let's set up<br><span>your checkride.</span></h1></section>`;
      return;
    }
    const S = Store.state, st = Store.status(mid), d = st.def, m = st.m;
    const h = new Date().getHours();
    const greet = h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
    const streak = S.streak.last && Store.daysSince(S.streak.last) <= 1 ? S.streak.count : 0;
    const mockAt = Math.round(d.goal * REQ.mockUnlock);
    const toMock = Math.max(0, mockAt - m.points);
    const reqsDone = st.reqs.filter(r => r.ok).length;
    const review = Store.reviewDeck(mid).length;
    const others = unlockedIds().filter(id => id !== mid);
    const mockStat = st.mockPassed
      ? `<div class="stat good"><b>Passed</b><small>Mock Oral, best ${pct(st.bestMock)}%</small></div>`
      : st.mockUnlocked
        ? `<div class="stat good"><b>Unlocked</b><small>Mock Oral is ready</small></div>`
        : `<div class="stat accent"><b data-count="${toMock}">0</b><small>points to the Mock Oral</small></div>`;

    app.innerHTML = `
      <section class="hero home-hero">
        <p class="eyebrow">${greet}, ${esc(S.profile.name || 'Captain')}</p>
        <h1>Your road to the<br><span>${esc(d.name)} checkride</span></h1>
        <div class="chips">
          <span class="chip">🔥 ${streak}-day streak</span>
          <span class="chip">⭐ ${fmt(m.points)} points</span>
          <span class="chip">${st.rank.badge} ${esc(st.rank.name)}</span>
        </div>
      </section>
      <section class="card dash">
        <div class="dash-top">
          <div class="ring-wrap">${ringSvg(st.readiness)}<div class="ring-label"><b><span data-count="${pct(st.readiness)}">0</span>%</b><small>ready</small></div></div>
          <div class="dash-info">
            <div class="dash-cert"><span class="mcard-icon" aria-hidden="true">${d.icon}</span><div><strong>${esc(d.name)}</strong><small>${d.code} · ${d.questions.length} questions · ${d.scenarios.length} scenarios</small></div></div>
            <div>${st.ready ? '<span class="flag ready">Ready for checkride</span>' : '<span class="flag hold">Hold short: not ready yet</span>'}</div>
            <div class="dash-stats">
              <div class="stat"><b data-count="${m.points}">0</b><small>of ${fmt(d.goal)} points</small></div>
              ${mockStat}
              <div class="stat"><b>${reqsDone}<i>/${st.reqs.length}</i></b><small>sign-off steps done</small></div>
            </div>
          </div>
        </div>
        ${st.mockUnlocked ? '' : `
        <div class="mock-track">
          <div class="mock-head"><span>📋 Road to the Mock Oral</span><span>${fmt(Math.min(m.points, mockAt))} / ${fmt(mockAt)}</span></div>
          <div class="mock-bar"><span style="width:${Math.min(100, pct(m.points / mockAt))}%"></span><i class="mock-pin" aria-hidden="true">${PLANE}</i></div>
        </div>`}
        <button class="btn big block continue-btn" data-act="continue"><span>Continue practicing</span><span class="cb-plane" aria-hidden="true">${PLANE}</span></button>
        <div class="dash-links">
          <a href="#/m/${mid}">📊 Full progress</a>
          <a href="#/m/${mid}/practice">🎛️ Custom flight</a>
          <a href="#/m/${mid}/drills">🧭 Visual drills</a>
          <a href="#/m/${mid}/scenarios">🗺️ Scenarios</a>
          ${review ? `<button data-act="review" data-mid="${mid}">🔁 Review ${review}</button>` : ''}
          ${st.mockUnlocked ? `<button data-act="mock" data-mid="${mid}">📋 Mock Oral</button>` : ''}
        </div>
      </section>
      ${others.length ? `<section class="also">
        <p class="eyebrow">Also unlocked for review</p>
        <div class="also-list">${others.map(id => { const o = Store.status(id); return `<a class="also-item" href="#/m/${id}"><span class="mcard-icon" aria-hidden="true">${o.def.icon}</span><span><strong>${esc(o.def.name)}</strong><small>${pct(o.readiness)}% ready · ${fmt(o.m.points)} pts</small></span><span class="go" aria-hidden="true">→</span></a>`; }).join('')}</div>
      </section>` : ''}
      <section class="card how">
        <p class="eyebrow">How it works</p>
        <h2>One question at a time, out loud</h2>
        <ol class="how-flow">${HOW.map((s, i) => `<li><div class="how-art">${s.svg}</div><span class="how-n">${i + 1}</span><strong>${s.title}</strong><small>${s.text}</small></li>`).join('')}</ol>
        <p class="faint" style="margin:14px 0 0">Earn points, master each topic, fly every checkride scenario, and pass the Mock Oral to unlock your <strong>Ready for Checkride</strong> sign-off.</p>
      </section>
      <section class="banner hold compact">
        <h2><span class="sign-hold">HOLD SHORT</span> means back to the books</h2>
        <p>Cleared to Pass helps you <strong>say</strong> what you already know. If you're on Hold Short, go back to your study materials and your CFI first, then come back here to practice.</p>
      </section>`;
    countUp(app);
  }

  // ---------- module dashboard
  function studyListHtml(st) {
    const weak = st.topicStats.filter(t => t.weak);
    const uncovered = st.topicStats.filter(t => t.cov < REQ.coverage).map(t => t.t);
    if (!st.practiced) return '<p><strong>Where to start:</strong> fly a 10-question practice flight to see where you stand. Anything graded "Needs work" will show up here with the reference to study.</p>';
    let html = '';
    if (weak.length) {
      html += '<p><strong>Study these before practicing them again:</strong></p><ul class="study-list">' +
        weak.map(t => `<li><strong>${esc(t.t)}</strong>${t.needs ? `: ${t.needs} question${t.needs > 1 ? 's' : ''} graded "Needs work"` : ': scores are low'}${t.refs.length ? `<br><span class="ref">📖 ${t.refs.map(esc).join(' · ')}</span>` : ''}</li>`).join('') + '</ul>';
    }
    if (uncovered.length) html += `<p class="faint" style="margin-top:10px">Not practiced enough yet: ${uncovered.map(esc).join(', ')}.</p>`;
    if (st.weakDrills.length) html += `<p style="margin-top:10px"><strong>Visuals to review:</strong> ${st.weakDrills.map(k => `<a href="#/m/${st.def.id}/drills/${k}">${esc(Drills.TYPES[k].name)}</a>`).join(', ')}. Review them in the FAA Chart User's Guide, the AIM, or the Instrument Flying Handbook, then try again.</p>`;
    return html;
  }

  function viewModule(mid) {
    const st = Store.status(mid), d = st.def, m = st.m;
    const review = Store.reviewDeck(mid).length;
    const banner = st.ready ? `
      <section class="banner ready">
        <h2><span class="sign-ready">CLEARED</span> Ready for checkride</h2>
        <p>You met every requirement. You've practiced saying it out loud, mastered the material, flown every scenario, and passed the Mock Oral. Walk in confident.</p>
        <a class="btn gold" href="#/m/${mid}/signoff">View your sign-off</a>
      </section>
      ${st.refresher ? `<section class="banner note"><h2>⏱️ Quick refresher recommended</h2><p>It's been ${Store.daysSince(m.last)} days since you practiced. Your sign-off stands, but a quick 10-question warm-up before your ride will keep it fresh.</p><button class="btn" data-act="warmup" data-mid="${mid}">10-question warm-up</button></section>` : ''}` : `
      <section class="banner hold">
        <h2><span class="sign-hold">HOLD SHORT</span> Not checkride ready yet</h2>
        <p>${m.points === 0 ? 'You\'re just getting started, and that\'s fine.' : 'You\'re making progress.'} Being honest about readiness is what makes the sign-off mean something. <strong>If questions keep coming up "Needs work," go back to your study materials and your CFI first</strong>, then come back to practice saying it.</p>
        ${studyListHtml(st)}
      </section>`;

    app.innerHTML = `
      <a class="back" href="#/">← Home</a>
      <div class="page-title">
        <p class="eyebrow" style="color:#ffd98f">${d.code} · ${st.rank.badge} ${esc(st.rank.name)}</p>
        <h1>${d.icon} ${esc(d.name)}</h1>
        <p>${esc(d.blurb)}</p>
      </div>
      ${banner}
      <div class="actions">
        <a class="tile" href="#/m/${mid}/practice"><span class="t-icon">✈️</span><strong>Practice</strong><small>Shuffled questions with a think timer</small></a>
        <a class="tile" href="#/m/${mid}/drills"><span class="t-icon">🧭</span><strong>Visual drills</strong><small>VORs, charts, signs${mid === 'instrument' ? ', holds, plates' : ''}, and instruments</small></a>
        <a class="tile" href="#/m/${mid}/scenarios"><span class="t-icon">🗺️</span><strong>Checkride scenarios</strong><small>${st.scenDone} of ${d.scenarios.length} complete</small></a>
        <button class="tile" data-act="review" data-mid="${mid}" ${review ? '' : 'aria-disabled="true"'}><span class="t-icon">🔁</span><strong>Review pattern</strong><small>${review ? `${review} question${review > 1 ? 's' : ''} graded "Needs work"` : 'Nothing to review right now'}</small></button>
        <button class="tile" data-act="mock" data-mid="${mid}" ${st.mockUnlocked ? '' : 'aria-disabled="true"'}><span class="t-icon">📋</span><strong>Mock Oral</strong><small>${st.mockUnlocked ? `${REQ.mockSize} questions + 1 scenario, no topic filter` : `🔒 Unlocks at ${fmt(Math.round(d.goal * REQ.mockUnlock))} points`}</small></button>
      </div>
      <section class="card">
        <div class="row"><h2 style="margin:0">Sign-off requirements</h2><span class="spacer"></span><span class="faint">${st.reqs.filter(r => r.ok).length} of ${st.reqs.length} complete</span></div>
        <div class="fuel" style="margin:12px 0 18px"><span class="fuel-label">READINESS</span><div class="bar"><span style="width:${pct(st.readiness)}%"></span></div><span>${pct(st.readiness)}%</span></div>
        <ul class="req-list">${st.reqs.map(r => `
          <li class="req ${r.ok ? 'done' : ''}"><span class="tick">${r.ok ? '✓' : ''}</span>
            <div><div class="req-title">${esc(r.label)}</div><div class="req-detail">${esc(r.detail)}</div><div class="bar ${r.ok ? 'ok' : ''}"><span style="width:${pct(r.pct)}%"></span></div></div>
          </li>`).join('')}</ul>
      </section>
      <section class="card">
        <h2>Topics</h2>
        <table class="topic-table">
          <thead><tr><th>Topic</th><th>Practiced</th><th class="hide-sm">Confidence</th><th>Status</th></tr></thead>
          <tbody>${st.topicStats.map(t => `
            <tr><td>${esc(t.t)}</td><td>${t.practiced}/${t.total}</td>
            <td class="hide-sm"><div class="bar"><span style="width:${t.score === null ? 0 : pct(t.score)}%"></span></div></td>
            <td>${t.weak ? '<span class="pill study">Study first</span>' : t.cov >= REQ.coverage ? '<span class="pill good">Solid</span>' : '<span class="pill new">In progress</span>'}</td></tr>`).join('')}</tbody>
        </table>
      </section>
      <section class="card">
        <h2>How points work</h2>
        <p class="faint">Rating points count once per question per day, so steady practice beats cramming.</p>
        <div class="how-steps">
          <div><b>😌 +${RATING.nail.pts}</b>Nailed it</div>
          <div><b>🙂 +${RATING.mostly.pts}</b>Mostly</div>
          <div><b>😬 +${RATING.needs.pts}</b>Needs work (practice still counts)</div>
          <div><b>🎙️ +${BONUS.record}</b>Record your answer</div>
          <div><b>✍️ +${BONUS.notes}</b>Write it in your own words</div>
          <div><b>🗺️ +${BONUS.scenarioFirst}</b>Complete a scenario</div>
          <div><b>🧭 +${BONUS.drill}</b>Each correct visual drill (up to ${BONUS.drillDailyCap} a day)</div>
          <div><b>🛫 +${BONUS.session}</b>Finish a flight of 5+ questions</div>
          <div><b>📅 +${BONUS.dailyPractice}</b>Practice on a new day</div>
        </div>
      </section>`;
  }

  // ---------- practice setup
  function viewSetup(mid) {
    const d = CTP.modules[mid], S = Store.state;
    const topics = [...new Set(d.questions.map(q => q.t))];
    const counts = [5, 10, 15, 20, 25];
    app.innerHTML = `
      <a class="back" href="#/m/${mid}">← ${esc(d.name)}</a>
      <div class="page-title"><p class="eyebrow" style="color:#ffd98f">Preflight</p><h1>Set up your practice flight</h1></div>
      <form class="card" id="setup">
        <fieldset><legend>How many questions?</legend><div class="seg">
          ${counts.map(c => `<label><input type="radio" name="count" value="${c}" ${String(S.settings.count) === String(c) ? 'checked' : ''}>${c}</label>`).join('')}
          <label><input type="radio" name="count" value="all" ${S.settings.count === 'all' ? 'checked' : ''}>All ${d.questions.length}</label>
        </div></fieldset>
        <fieldset><legend>Think time before you answer</legend><div class="seg">
          ${[10, 20, 30, 60].map(t => `<label><input type="radio" name="think" value="${t}" ${Number(S.settings.think) === t ? 'checked' : ''}>${t}s</label>`).join('')}
        </div></fieldset>
        <fieldset><legend>Topics</legend>
          <div class="row" style="margin-bottom:10px"><button type="button" class="btn small ghost" data-act="topics" data-on="1">Select all</button><button type="button" class="btn small ghost" data-act="topics" data-on="0">Clear</button></div>
          <div class="seg">${topics.map(t => `<label><input type="checkbox" name="topic" value="${esc(t)}" checked>${esc(t)}</label>`).join('')}</div>
        </fieldset>
        <fieldset><label class="switch"><input type="checkbox" name="breathe" ${S.settings.breathe ? 'checked' : ''}> Start with a 30-second breathing exercise</label></fieldset>
        <p class="tip">💡 ${esc(pick(TIPS))}</p>
        <p class="faint">Questions are shuffled every time, with standard and deep-dive questions mixed together just like a real oral.</p>
        <button class="btn big block" type="submit">Shuffle &amp; Depart ✈</button>
      </form>`;
    $('#setup').addEventListener('submit', e => {
      e.preventDefault();
      const f = new FormData(e.target);
      const chosen = f.getAll('topic');
      if (!chosen.length) return toast('Pick at least one topic.');
      S.settings.count = f.get('count') === 'all' ? 'all' : Number(f.get('count'));
      S.settings.think = Number(f.get('think'));
      S.settings.breathe = !!f.get('breathe');
      Store.save();
      takeoff(() => startSession(mid, 'practice', { count: S.settings.count, think: S.settings.think, topics: chosen, breathe: S.settings.breathe }));
    });
  }

  // ---------- scenarios list
  function viewScenarios(mid) {
    const d = CTP.modules[mid], m = Store.mod(mid);
    app.innerHTML = `
      <a class="back" href="#/m/${mid}">← ${esc(d.name)}</a>
      <div class="page-title"><p class="eyebrow" style="color:#ffd98f">${d.code} · Checkride scenarios</p><h1>Fly a realistic oral</h1>
        <p>Real orals are often built around one flight. You'll get an examiner briefing, then a chain of questions where things change as you go.</p></div>
      <p class="tip" style="margin-bottom:16px">🗺️ Scenarios use real airports with practice weather. Airport details and procedures change, so always check current charts, NOTAMs, and the Chart Supplement before flying anywhere for real.</p>
      <div class="grid grid-2">${d.scenarios.map(s => `
        <article class="card scen-card">
          <div class="row"><span class="pill ${s.difficulty === 'Deep dive' ? 'hard' : 'new'}">${esc(s.difficulty)}</span>${m.scen[s.id] ? `<span class="pill good">✓ Flown ${m.scen[s.id]}×</span>` : ''}</div>
          <h3>${esc(s.title)}</h3>
          <p class="muted" style="font-size:.95rem">${esc(s.brief)}</p>
          <p class="faint">${esc(s.route)} · ${s.steps.length} questions</p>
          <div class="row"><button class="btn" data-act="scenario" data-mid="${mid}" data-sid="${s.id}">${m.scen[s.id] ? 'Fly it again' : 'Start scenario'}</button></div>
        </article>`).join('')}</div>`;
  }

  // ---------- visual drills
  let drill = null;
  const OUT_LOUD = new Set(['plate', 'rnav-plate', 'sixpack', 'holding']);

  function viewDrills(mid) {
    const d = CTP.modules[mid], ds = Store.drillStats(mid);
    const types = Drills.FOR_MODULE[mid] || [];
    app.innerHTML = `
      <a class="back" href="#/m/${mid}">← ${esc(d.name)}</a>
      <div class="page-title"><p class="eyebrow" style="color:#ffd98f">${d.code} · Visual drills</p><h1>Read it, then say it</h1>
        <p>Examiners love to hand you a chart, a plate, or a picture of the panel. Every drill is drawn fresh each time, so you can't run out.</p></div>
      <p class="tip" style="margin-bottom:16px">🗺️ Charts and plates here are drawn practice versions, not real FAA charts. Use them to build the habit, then practice on current charts with your CFI. +${BONUS.drill} points per correct answer, up to ${BONUS.drillDailyCap} a day (${ds.today} earned today).</p>
      ${(() => { const r = Store.status(mid).reqs.find(x => x.key === 'drills'); return `<section class="card"><div class="row"><h2 style="margin:0">${r.ok ? '✓ ' : ''}Sign-off: read the visuals</h2></div><p class="faint" style="margin:6px 0 10px">Get every drill type right ${Store.REQ.drillEach} times, and score ${Math.round(Store.REQ.drillPass * 100)}% or better on your last ${Store.REQ.drillRecent} answers.</p><p style="margin:0 0 8px">${esc(r.detail)}</p><div class="bar ${r.ok ? 'ok' : ''}"><span style="width:${pct(r.pct)}%"></span></div></section>`; })()}
      <div class="grid grid-2 drill-list">
        <a class="card drill-tile mix" href="#/m/${mid}/drills/mix"><span class="t-icon">🎲</span><div><strong>Mixed drills</strong><small>A random mix of everything below, like an examiner flipping through pictures</small></div></a>
        ${types.map(k => { const t = Drills.TYPES[k], s = ds.stats[k]; return `
        <a class="card drill-tile" href="#/m/${mid}/drills/${k}"><span class="t-icon">${t.icon}</span><div><strong>${esc(t.name)}</strong><small>${esc(t.desc)}</small>
          ${s ? `<small class="faint">${s.c} of ${s.n} correct (${pct(s.c / s.n)}%)${s.c >= Store.REQ.drillEach ? ' ✓' : ` · ${Store.REQ.drillEach - s.c} more for sign-off`}</small>` : `<small class="faint">0 of ${Store.REQ.drillEach} for sign-off</small>`}</div></a>`; }).join('')}
      </div>`;
  }

  function newDrill() {
    const pool = Drills.FOR_MODULE[drill.mid];
    const type = drill.type === 'mix' ? pick(pool) : drill.type;
    drill.p = Drills.make(type);
    drill.picked = null;
    drill.said = !OUT_LOUD.has(type);
  }

  function viewDrill(mid, type) {
    if (type !== 'mix' && !(Drills.FOR_MODULE[mid] || []).includes(type)) { location.hash = `#/m/${mid}/drills`; return; }
    if (!drill || drill.mid !== mid || drill.type !== type) { drill = { mid, type, n: 0, c: 0, streak: 0, pts: 0 }; newDrill(); }
    renderDrill();
  }

  function renderDrill() {
    const { mid, p } = drill, d = CTP.modules[mid], t = Drills.TYPES[p.type];
    const answered = drill.picked !== null;
    const ok = answered && drill.picked === p.answer;
    const choices = !drill.said ? `
        <div class="say-first"><p>🎙️ <strong>Say it out loud first.</strong> Brief what you see like you're talking to the examiner, then check yourself.</p>
        <button class="btn" data-act="drill-said">I've said it. Show the choices</button></div>` : `
        <div class="choices" role="group" aria-label="Answer choices">${p.choices.map((c, i) => `
          <button class="choice ${answered ? (i === p.answer ? 'right' : i === drill.picked ? 'wrong' : 'dim') : ''}" data-act="drill-pick" data-i="${i}" ${answered ? 'disabled' : ''}>${esc(c)}</button>`).join('')}</div>`;
    app.innerHTML = `
      <a class="back" href="#/m/${mid}/drills">← Visual drills</a>
      <div class="strip drill-strip"><span>${d.code} · ${t.icon} ${esc(drill.type === 'mix' ? 'Mixed drills' : t.name)}</span><span class="spacer"></span><span>${drill.c}/${drill.n} correct</span>${drill.streak >= 3 ? `<span>🔥 ${drill.streak} in a row</span>` : ''}<span>+${drill.pts} pts</span></div>
      <section class="card drill-card">
        ${drill.type === 'mix' ? `<p class="eyebrow">${t.icon} ${esc(t.name)}</p>` : ''}
        <div class="drill-visual">${answered && p.after ? p.after : p.visual}</div>
        <h2 class="drill-q">${esc(p.prompt)}</h2>
        ${choices}
        ${answered ? `
        <div class="drill-result ${ok ? 'ok' : 'miss'}" role="status">
          <strong>${ok ? '✓ Correct.' : '✗ Not quite.'}</strong> ${esc(p.explain)}
        </div>
        ${p.after ? '<p class="faint">The picture above now shows the answer.</p>' : ''}
        <div class="row"><button class="btn" data-act="drill-next" autofocus>Next drill →</button><a class="btn ghost" href="#/m/${mid}/drills">Done</a></div>` : ''}
      </section>`;
    if (answered) { const nb = $('[data-act="drill-next"]'); if (nb) nb.focus({ preventScroll: true }); }
  }

  // ---------- sign-off certificate
  function viewSignoff(mid) {
    const st = Store.status(mid), d = st.def, S = Store.state;
    if (!st.ready) {
      app.innerHTML = `
        <a class="back" href="#/m/${mid}">← ${esc(d.name)}</a>
        <section class="banner hold">
          <h2><span class="sign-hold">HOLD SHORT</span> Sign-off not available yet</h2>
          <p>You haven't met every requirement for the ${esc(d.name)} sign-off. That isn't a failure. It means there's more studying and practice to do. <strong>Go back to your study materials and your CFI</strong> on the items below, then keep practicing here.</p>
          <ul class="study-list">${st.reqs.filter(r => !r.ok).map(r => `<li><strong>${esc(r.label)}</strong>: ${esc(r.detail)}</li>`).join('')}</ul>
          ${studyListHtml(st)}
        </section>`;
      return;
    }
    const name = S.profile.name || 'Pilot';
    const hours = (st.m.ms / 3600e3).toFixed(1);
    app.innerHTML = `
      <a class="back no-print" href="#/m/${mid}">← ${esc(d.name)}</a>
      <div class="cert">
        <div class="wings" aria-hidden="true">🪽 ✈️ 🪽</div>
        <p class="eyebrow" style="color:#b0821f">Cleared to Pass · Confidence Sign-off</p>
        <h1>${esc(d.name)} Oral Readiness</h1>
        <p>This recognizes that</p>
        <div class="name">${esc(name)}</div>
        <p>has practiced the ${esc(d.name)} oral exam out loud, mastered ${st.mastered} of ${d.questions.length} questions,<br>flown all ${d.scenarios.length} checkride scenarios, and passed a full Mock Oral.<br><strong>The knowledge is there, along with the confidence to share it.</strong></p>
        <div class="cert-stats"><span>POINTS ${fmt(st.m.points)}</span><span>MOCK ORAL ${pct(st.bestMock)}%</span><span>PRACTICE ${hours} HRS</span><span>${esc(fmtDate(st.m.readyOn || Store.today()))}</span></div>
        <div class="cleared">Cleared for the oral</div>
        <div class="sig"><div>${esc(name)}, Pilot</div><div>Cleared to Pass</div></div>
        <p class="disclaimer">This is a personal confidence milestone, not an FAA endorsement. Your practical test endorsement under 14 CFR 61.39 comes from your authorized instructor.</p>
      </div>
      <div class="row no-print"><button class="btn gold" data-act="print">Print or save as PDF</button>${S.profile.name ? '' : '<a class="btn ghost" href="#/settings">Add your name</a>'}</div>`;
  }

  // ---------- settings
  function viewSettings() {
    const S = Store.state;
    app.innerHTML = `
      <a class="back" href="#/">← Home</a>
      <div class="page-title"><h1>Settings</h1></div>
      <section class="card">
        <h2>Your name</h2>
        <p class="faint">Used for greetings and on your sign-off certificate. Stored only on this device.</p>
        <div class="row"><input type="text" id="name" maxlength="40" value="${esc(S.profile.name)}" placeholder="Your name" style="flex:1;min-width:180px"><button class="btn" data-act="save-name">Save</button></div>
      </section>
      <section class="card">
        <h2>Your checkride</h2>
        <p class="faint">The checkride you're working toward. It unlocks that checkride and the ones before it, so you can stay focused. Progress in every checkride is kept, even when it's locked.</p>
        <div class="goal-grid small">${CTP.order.map(id => goalCard(id, goalId() === id)).join('')}</div>
      </section>
      <section class="card">
        <h2>Appearance & practice</h2>
        <fieldset><legend>Theme</legend><div class="seg">
          ${[['auto', 'Match device'], ['day', '☀️ Dawn'], ['night', '🌙 Night flight']].map(([v, l]) => `<label><input type="radio" name="theme" value="${v}" ${S.settings.theme === v ? 'checked' : ''}>${l}</label>`).join('')}
        </div></fieldset>
        <label class="switch"><input type="checkbox" id="autosay" ${S.settings.autoSay !== false ? 'checked' : ''}> Read the simple answer out loud after each question is graded</label>
        <label class="switch"><input type="checkbox" id="autorec" ${S.settings.autoRec ? 'checked' : ''}> Also save an audio recording of every answer to play back</label>
        <fieldset><legend>⛽ Fuel stop reminder</legend><div class="seg">
          ${[[0, 'Off'], [30, '30 min'], [45, '45 min'], [60, '60 min'], [90, '90 min']].map(([v, l]) => `<label><input type="radio" name="fuel" value="${v}" ${fuelMins() === v ? 'checked' : ''}>${l}</label>`).join('')}
        </div><p class="faint" style="margin:6px 0 0">After this much study time without a break, you'll get a fuel stop flag suggesting a short break. You can always keep flying.</p></fieldset>
      </section>
      <section class="card">
        <h2>💾 Back up your progress</h2>
        <p>Your name, points, grades, notes, and sign-offs save automatically in this browser. Clearing browser data or switching devices will lose them, so download a backup now and then. Restore it on any device.</p>
        <div class="row"><button class="btn" data-act="export">Download backup</button><label class="btn ghost" tabindex="0">Restore from backup<input type="file" id="import" accept=".json,application/json" hidden></label></div>
        <p class="faint" style="margin-top:10px">Voice recordings stay on this device and aren't included in backups.</p>
      </section>
      <section class="card">
        <h2>Start over</h2>
        <div class="row">
          <select id="reset-mid" style="max-width:260px">${unlockedIds().map(id => `<option value="${id}">${esc(CTP.modules[id].name)}</option>`).join('')}</select>
          <button class="btn ghost" data-act="reset-mod">Reset this module</button>
        </div>
        <div class="row" style="margin-top:12px"><button class="btn ghost" data-act="clear-audio">Delete all voice recordings</button><button class="btn ghost" data-act="reset-all">Erase everything</button></div>
      </section>
      <section class="card disclaimer">
        <h2>Disclaimer</h2>
        <p>Cleared to Pass is a confidence tool for practicing oral exam answers out loud. It doesn't replace your study materials, ground school, or your instructor. Answers are written from the FARs, AIM, and FAA handbooks, but regulations change, so always verify answers against current FAA regulations and publications.</p>
        <p>Grading is automatic: your spoken or typed answer is checked against the key points an examiner wants to hear. It's a practice score, not a judgment of your knowledge. The charts and instrument pictures are drawn for training and are not for navigation. The sign-off is a personal milestone, not an FAA endorsement.</p>
        <p class="faint" style="margin:0">Speech-to-text uses your browser's built-in speech recognition. Some browsers (like Chrome) send the audio to their own speech service to turn it into text. Saved recordings stay on this device.</p>
      </section>`;
    document.querySelectorAll('.goal-card').forEach(b => b.addEventListener('click', () => {
      if (b.dataset.goal === goalId()) return;
      S.profile.goal = b.dataset.goal;
      Store.save();
      toast(`Now working toward ${CTP.modules[b.dataset.goal].name}. Unlocked: ${unlocksFor(b.dataset.goal).map(id => CTP.modules[id].code).join(', ')}.`);
      viewSettings();
    }));
    document.querySelectorAll('input[name="theme"]').forEach(r => r.addEventListener('change', () => { S.settings.theme = r.value; Store.save(); applyTheme(); }));
    $('#autorec').addEventListener('change', e => { S.settings.autoRec = e.target.checked; Store.save(); });
    $('#autosay').addEventListener('change', e => { S.settings.autoSay = e.target.checked; Store.save(); });
    document.querySelectorAll('input[name="fuel"]').forEach(r => r.addEventListener('change', () => { S.settings.fuelMins = Number(r.value); Store.save(); }));
    $('#import').addEventListener('change', e => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try { Store.importData(reader.result); applyTheme(); toast('Progress restored. Welcome back!'); viewSettings(); onboarding(); }
        catch (err) { toast(err.message || 'That file couldn\'t be restored.'); }
      };
      reader.readAsText(file);
    });
  }

  // ---------- about
  function viewAbout() {
    app.innerHTML = `
      <a class="back" href="#/">← Home</a>
      <section class="about-hero">
        <div class="about-mark" aria-hidden="true">${PLANE}</div>
        <p class="eyebrow">About Cleared to Pass</p>
        <h1>Built by a pilot who knows<br><span>the checkride nerves.</span></h1>
      </section>
      <section class="card about">
        <h2>Meet Jack</h2>
        <p>Cleared to Pass was created by Jack, an instrument-rated pilot who loves everything about aviation: the planning, the radios, the weather, the approaches, and the feeling of the wheels leaving the runway. He built this site for one reason: to help other pilots get past their checkride nerves and walk into the oral feeling calm and ready.</p>
        <p>Jack uses Cleared to Pass himself to prepare for his own checkrides. Every feature here started as something he wanted for his own study: a timer to think before answering, a way to practice out loud instead of just reading, honest grading, and charts that look like the real ones you'll use on the day.</p>
      </section>
      <section class="card about">
        <h2>Why practicing out loud matters</h2>
        <p>Most pilots know far more than they can say under pressure. You can read a regulation ten times and still freeze when an examiner asks about it across the table. The oral isn't only a test of what you know. It's a test of whether you can explain it clearly while you're nervous.</p>
        <p>The fix is practice that feels like the real thing. When you've already said an answer out loud dozens of times, the words are there when you need them. That's what Cleared to Pass is for: turning the knowledge you've already studied into answers you can say with confidence.</p>
      </section>
      <section class="card about">
        <h2>What Jack believes</h2>
        <div class="beliefs">
          <div><b>Nerves are normal.</b>Every pilot feels them. Preparation is how you fly through them.</div>
          <div><b>Know where you stand.</b>Honest grading and the Hold Short flag tell you when it's time to go back to the books.</div>
          <div><b>Learn what you'll actually use.</b>Plates, Chart Supplement entries, and instruments follow the real FAA layouts.</div>
          <div><b>Take care of the pilot.</b>Breathing before a session and fuel stops during long ones keep studying sustainable.</div>
        </div>
      </section>
      <section class="card about">
        <h2>From one pilot to another</h2>
        <p>Whether you're working on your private, your instrument rating, your commercial, or your CFI, you've already done the hard part. You've put in the hours and the study. Now practice saying it, trust your training, and go get that checkride.</p>
        <p class="sig-line">Blue skies,<br><b>Jack</b></p>
        <div class="row" style="margin-top:14px"><a class="btn" href="#/">Start practicing</a><a class="btn ghost" href="#/settings">Settings &amp; disclaimer</a></div>
      </section>`;
  }

  // ---------- create your pilot profile
  function goalCard(id, on) {
    const d = CTP.modules[id];
    return `<button type="button" class="goal-card ${on ? 'on' : ''}" role="radio" aria-checked="${on}" data-goal="${id}">
      <span class="mcard-icon" aria-hidden="true">${d.icon}</span>
      <span class="goal-text"><strong>${esc(d.name)}</strong><small>Unlocks ${unlocksFor(id).map(x => CTP.modules[x].code).join(' + ')}</small></span>
      <span class="goal-check" aria-hidden="true">✓</span>
    </button>`;
  }

  // New pilots enter a name and must choose the checkride they're working toward.
  // Pilots from before checkride goals existed are only asked for the checkride.
  function onboarding() {
    const S = Store.state;
    if (goalId() || document.querySelector('.onboard')) return;
    const returning = !!(S.profile.name || S.profile.welcomed);
    let step = returning ? 2 : 1, choice = null;
    const back = document.createElement('div');
    back.className = 'modal-back onboard';
    document.body.appendChild(back);
    const draw = () => {
      back.innerHTML = step === 1 ? `<div class="modal" role="dialog" aria-modal="true" aria-labelledby="w-title">
        <div class="ob-steps"><span class="on"></span><span></span></div>
        <p class="eyebrow">Create your pilot profile</p>
        <h2 id="w-title">What should we call you?</h2>
        <p class="muted">Your name appears in greetings and on your checkride sign-off. Everything saves on this device.</p>
        <input type="text" id="w-name" maxlength="40" placeholder="Your name" autocomplete="given-name" value="${esc(S.profile.name)}">
        <div class="row" style="margin-top:16px"><button class="btn" id="w-next">Next →</button></div>
      </div>` : `<div class="modal wide" role="dialog" aria-modal="true" aria-labelledby="w-title">
        ${returning ? '' : '<div class="ob-steps"><span class="on"></span><span class="on"></span></div>'}
        <p class="eyebrow">${returning ? 'One quick thing' : 'Create your pilot profile'}</p>
        <h2 id="w-title">Which checkride are you working toward?</h2>
        <p class="muted">We'll unlock that checkride and the ones before it, so you can stay focused. You can change it later in Settings.</p>
        <div class="goal-grid" role="radiogroup" aria-labelledby="w-title">${CTP.order.map(id => goalCard(id, choice === id)).join('')}</div>
        <div class="row" style="margin-top:16px">${returning ? '' : '<button class="btn ghost" id="w-back">← Back</button>'}<span class="spacer"></span><button class="btn" id="w-go" ${choice ? '' : 'disabled'}>Start flying ✈</button></div>
      </div>`;
      if (step === 1) {
        const input = $('#w-name', back);
        input.focus();
        const next = () => { S.profile.name = input.value.trim(); step = 2; draw(); };
        $('#w-next', back).onclick = next;
        input.addEventListener('keydown', e => { if (e.key === 'Enter') next(); });
      } else {
        back.querySelectorAll('.goal-card').forEach(b => b.addEventListener('click', () => { choice = b.dataset.goal; draw(); $('#w-go', back).focus(); }));
        if ($('#w-back', back)) $('#w-back', back).onclick = () => { step = 1; draw(); };
        $('#w-go', back).onclick = () => {
          if (!choice) return;
          S.profile.goal = choice;
          S.profile.welcomed = true;
          Store.save();
          takeoff(() => { back.remove(); location.hash = '#/'; route(); });
        };
      }
    };
    draw();
  }

  // ---------- sessions
  function scenarioItems(s) {
    return [{ type: 'brief', s }].concat(s.steps.map((st, i) => ({ type: 'q', scen: s.id, q: { ...st, id: s.id + '-' + (i + 1), t: 'Scenario: ' + s.title } })));
  }

  function startSession(mid, kind, opts = {}) {
    const d = CTP.modules[mid];
    let items = [];
    let sid = opts.sid || null;
    if (kind === 'practice') {
      let pool = shuffle(d.questions.filter(q => !opts.topics || opts.topics.includes(q.t)));
      if (opts.smart) {
        // Continue practicing: new questions and ones graded "Needs work" come first.
        const rank = q => { const r = Store.history(mid, q.id); if (!r.length) return 0; const v = r[r.length - 1].v; return v === 'needs' ? 0.5 : v === 'mostly' ? 1 : 2; };
        pool = pool.map(q => [rank(q) + Math.random() * 0.9, q]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
      }
      const n = opts.count === 'all' ? pool.length : Math.min(Number(opts.count) || 10, pool.length);
      items = pool.slice(0, n).map(q => ({ type: 'q', q }));
    } else if (kind === 'review') {
      items = shuffle(Store.reviewDeck(mid)).map(q => ({ type: 'q', q }));
    } else if (kind === 'scenario') {
      const s = d.scenarios.find(x => x.id === sid);
      if (s) items = scenarioItems(s);
    } else if (kind === 'mock') {
      const s = pick(d.scenarios);
      sid = s.id;
      items = shuffle(d.questions).slice(0, REQ.mockSize).map(q => ({ type: 'q', q })).concat(scenarioItems(s));
    }
    if (!items.length) return toast('Nothing to practice here yet.');
    session = {
      mid, kind, items, sid, opts,
      idx: 0, think: Number(opts.think) || Number(Store.state.settings.think) || 20,
      results: [], earned: 0, start: Date.now(), done: false,
      breathe: !!opts.breathe, wasReady: Store.status(mid).ready
    };
    session.earned += Store.touch(mid);
    resetPhase();
    if (location.hash !== '#/session') history.pushState(null, '', '#/session');
    window.scrollTo(0, 0);
    renderSession();
  }

  function resetPhase() {
    session.phase = 'think';
    session.remaining = session.think;
    session.total = session.think;
    session.paused = false;
    session.take = null;
    session.recorded = false;
    session.answer = '';
    session.graded = null;
    session.encourage = pick(ENCOURAGE);
  }

  const current = () => session && session.items[session.idx];

  function renderSession() {
    stopTick();
    revokeUrls();
    if (!session) { location.hash = '#/'; return; }
    if (session.breathe) return viewBreathing();
    const it = current();
    if (!it) return viewDebrief();
    if (it.type === 'brief') return viewBrief(it.s);
    if (session.phase === 'reveal') return viewReveal(it);
    return viewQuestion(it);
  }

  function sessionHeader(landed) {
    const d = CTP.modules[session.mid];
    const total = session.items.filter(i => i.type === 'q').length;
    const qNum = Math.max(1, session.items.slice(0, session.idx + 1).filter(i => i.type === 'q').length);
    const p = total ? session.results.length / total : 0;
    const label = { practice: 'PRACTICE', review: 'REVIEW', scenario: 'SCENARIO', mock: 'MOCK ORAL' }[session.kind];
    return `<div class="strip"><b>${d.code}-${label}</b><span>${landed ? 'LANDED' : `Q ${Math.min(qNum, total)}/${total}`}</span><span>+${session.earned} PTS</span><span class="spacer"></span>${landed ? '' : '<button class="btn small ghost" data-act="exit">Exit</button>'}</div>
      <div class="route" aria-hidden="true"><span class="route-code from">${d.code}</span><span class="route-line"></span><span class="route-done" style="width:calc((100% - 68px) * ${p})"></span><span class="route-plane" style="left:calc(34px + (100% - 68px) * ${p})">${PLANE}</span><span class="route-code to">PASS</span></div>`;
  }

  function briefDetails(sid) {
    const s = CTP.modules[session.mid].scenarios.find(x => x.id === sid);
    if (!s) return '';
    return `<details class="card"><summary><strong>Scenario briefing:</strong> ${esc(s.title)}</summary>
      <p style="margin-top:10px">${esc(s.brief)}</p>
      <div class="brief-grid"><div class="brief-item"><b>Aircraft</b>${esc(s.aircraft)}</div><div class="brief-item"><b>Route</b>${esc(s.route)}</div><div class="brief-item"><b>On board</b>${esc(s.people)}</div></div>
      <div class="wx">${s.wx.map(esc).join('\n')}</div></details>`;
  }

  function viewBreathing() {
    const steps = ['Breathe in', 'Hold', 'Breathe out', 'Hold'];
    app.innerHTML = `
      <section class="card breathe">
        <p class="eyebrow">Before takeoff checklist: Pilot</p>
        <h1>Let's settle in</h1>
        <p class="muted">Box breathing: in for 4, hold for 4, out for 4, hold for 4. Follow the dot around the box.</p>
        <div class="box-wrap" aria-hidden="true"><span class="box-dot"></span></div>
        <div class="breath-word" id="bw" aria-live="polite">Breathe in</div>
        <p class="faint" id="bc">Cycle 1 of 2</p>
        <button class="btn ghost" data-act="skip-breathe">I'm ready</button>
      </section>`;
    let n = 0;
    tick = setInterval(() => {
      n++;
      if (n >= 8) { session.breathe = false; renderSession(); return; }
      $('#bw').textContent = steps[n % 4];
      $('#bc').textContent = `Cycle ${Math.floor(n / 4) + 1} of 2`;
    }, 4000);
  }

  function viewBrief(s) {
    app.innerHTML = sessionHeader() + `
      <section class="card">
        <p class="eyebrow">Examiner briefing</p>
        <div class="row"><h1 style="margin:0">${esc(s.title)}</h1><span class="pill ${s.difficulty === 'Deep dive' ? 'hard' : 'new'}">${esc(s.difficulty)}</span></div>
        <p style="margin-top:12px;font-size:1.05rem">${esc(s.brief)}</p>
        <div class="brief-grid">
          <div class="brief-item"><b>Aircraft</b>${esc(s.aircraft)}</div>
          <div class="brief-item"><b>Route</b>${esc(s.route)}</div>
          <div class="brief-item"><b>On board</b>${esc(s.people)}</div>
        </div>
        <p class="eyebrow">Weather &amp; notes <span class="faint" style="text-transform:none;letter-spacing:0;font-weight:600">(practice weather)</span></p>
        <div class="wx">${s.wx.map(esc).join('\n')}</div>
        <p class="tip">The examiner will walk you through this flight with ${s.steps.length} questions. Things will change as you go. Think like the pilot in command.</p>
        <button class="btn big" data-act="begin">Begin the oral</button>
      </section>`;
  }

  function gaugeSvg() {
    let ticks = '';
    for (let i = 0; i < 60; i++) {
      const major = i % 5 === 0;
      const a = (i / 60) * Math.PI * 2;
      const r1 = major ? 86 : 90, r2 = 96;
      ticks += `<line class="tick ${major ? 'major' : ''}" x1="${100 + r1 * Math.sin(a)}" y1="${100 - r1 * Math.cos(a)}" x2="${100 + r2 * Math.sin(a)}" y2="${100 - r2 * Math.cos(a)}"/>`;
    }
    const C = 2 * Math.PI * 74;
    return `<svg class="gauge" viewBox="0 0 200 200" role="img" aria-label="Think timer">
      <circle class="face" cx="100" cy="100" r="98"/>
      ${ticks}
      <circle class="track" cx="100" cy="100" r="74"/>
      <circle class="arc" id="g-arc" cx="100" cy="100" r="74" stroke-dasharray="${C}" stroke-dashoffset="0" transform="rotate(-90 100 100)"/>
      <text class="lbl" x="100" y="68">THINK</text>
      <line class="needle" id="g-needle" x1="100" y1="100" x2="100" y2="40"/>
      <circle class="hub" cx="100" cy="100" r="6"/>
      <text class="num" id="g-num" x="100" y="148">${Math.ceil(session.remaining)}</text>
    </svg>`;
  }

  function drawGauge() {
    const arc = $('#g-arc'), needle = $('#g-needle'), num = $('#g-num');
    if (!arc) return;
    const C = 2 * Math.PI * 74;
    const frac = session.total ? session.remaining / session.total : 0;
    arc.setAttribute('stroke-dashoffset', String(C * (1 - frac)));
    needle.style.transform = `rotate(${360 * (1 - frac)}deg)`;
    num.textContent = Math.ceil(session.remaining);
  }

  function viewQuestion(it) {
    const q = it.q;
    const think = session.phase === 'think';
    const recBtn = Voice.Rec.supported
      ? `<button class="btn ghost small rec-btn ${Voice.Rec.active ? 'recording' : ''}" data-act="rec">${Voice.Rec.active ? '<span class="rec-dot"></span> Stop saving recording' : '💾 Also save a recording to play back'}</button>`
      : '';
    app.innerHTML = sessionHeader() + `
      <section class="card qcard">
        <div class="qtopic"><span class="pill new">${esc(q.t)}</span>${q.d === 'hard' ? '<span class="pill hard">Deep dive</span>' : ''}</div>
        <p class="examiner">The examiner asks:</p>
        <h1 class="qtext">${esc(q.q)}</h1>
        ${think ? `
          <div class="gauge-wrap">${gaugeSvg()}</div>
          <p class="encourage">${esc(session.encourage)}</p>
          <div class="row" style="justify-content:center;margin-top:14px">
            <button class="btn ghost small" data-act="pause">${session.paused ? 'Resume' : 'Pause'}</button>
            <button class="btn ghost small" data-act="more">+15 seconds</button>
            <button class="btn" data-act="ready">I'm ready to answer</button>
          </div>` : `
          <div class="speak">
            <h2>Your turn. Answer out loud.</h2>
            <p class="muted">Speak as if the examiner is across the table. Slow is smooth, and smooth is fast.</p>
            ${answerBox()}
            <div class="row" style="justify-content:center;margin:14px 0 4px">${recBtn}</div>
            <p class="faint" aria-live="polite">${Voice.Rec.active ? 'Saving a recording… it stops when you grade.' : session.recorded ? 'Recording saved ✓' : ''}</p>
            <button class="btn big" data-act="reveal">I'm done. Grade my answer</button>
            <button class="linkbtn" data-act="giveup" style="display:block;margin:10px auto 0">I don't know this one. Show me the answer</button>
          </div>`}
      </section>
      ${it.scen ? briefDetails(it.scen) : ''}`;
    if (think) startTick();
    else wireAnswer();
  }

  // ---------- answering: speech-to-text (or typing) feeds the grader
  function answerBox() {
    const typing = session.typing || !Listen.supported;
    const listening = Listen.on && !typing;
    return `<div class="answer-in ${listening ? 'listening' : ''}">
      <div class="answer-in-head">${answerHead()}</div>
      <textarea id="said" rows="4" placeholder="${typing ? 'Type your answer the way you would say it to the examiner.' : 'Your words show up here as you speak. Fix anything the mic misheard.'}">${esc(session.answer || '')}</textarea>
      ${!Listen.supported ? '<p class="faint" style="margin:6px 0 0">This browser can\'t turn speech into text. Chrome, Edge, and Safari can. Say your answer out loud first, then type it here to be graded.</p>' : ''}
      ${session.micBlocked ? '<p class="faint" style="margin:6px 0 0">The microphone was blocked, so you can type your answer instead. To use your voice, allow the microphone for this site in your browser settings.</p>' : ''}
    </div>`;
  }

  function answerHead() {
    const typing = session.typing || !Listen.supported;
    const listening = Listen.on && !typing;
    return `${typing ? `<span class="mic off" aria-hidden="true">⌨️</span><b>${Listen.supported ? 'Type your answer' : 'Type what you said'}</b>`
          : `<span class="mic ${listening ? 'on' : ''}" aria-hidden="true"><i></i>🎤</span><b>${listening ? 'Listening…' : 'Microphone paused'}</b>`}
        <span class="spacer"></span>
        ${Listen.supported ? (typing ? '<button class="linkbtn" data-act="use-mic">Use the microphone</button>'
          : `${listening ? '<button class="linkbtn" data-act="mic-pause">Pause</button>' : '<button class="linkbtn" data-act="mic-on">Resume</button>'}<button class="linkbtn" data-act="type">Type instead</button>`) : ''}`;
  }

  function startListening() {
    if (!Listen.supported || session.typing) return;
    const base = session.answer ? session.answer + ' ' : '';
    Listen.start(text => {
      session.answer = (base + text).trim();
      const ta = $('#said');
      if (ta && document.activeElement !== ta) { ta.value = session.answer; ta.scrollTop = ta.scrollHeight; }
    }, () => {
      session.micBlocked = true; session.typing = true;
      if (session.phase === 'speak') renderSession();
    });
  }

  function wireAnswer() {
    const ta = $('#said');
    if (!ta) return;
    ta.addEventListener('input', () => { session.answer = ta.value; });
    // Editing pauses the mic so the fix isn't overwritten.
    ta.addEventListener('focus', () => { if (Listen.on) { Listen.stop(); session.answer = ta.value; refreshAnswerHead(); } });
    if (session.typing || !Listen.supported) ta.focus();
  }
  function refreshAnswerHead() {
    const box = $('.answer-in');
    if (!box) return;
    box.classList.toggle('listening', Listen.on && !session.typing);
    $('.answer-in-head', box).innerHTML = answerHead();
  }

  function comfortOf(mid, qid) {
    const h = Store.history(mid, qid).slice(-5);
    if (!h.length) return null;
    const avg = h.reduce((s, x) => s + RATING[x.v].score, 0) / h.length;
    return avg >= 0.8 ? { cls: 'good', label: 'Comfortable', pct: avg } : avg >= 0.45 ? { cls: 'mid', label: 'Getting comfortable', pct: avg } : { cls: 'low', label: 'Not comfortable yet', pct: avg };
  }

  function startTick() {
    stopTick();
    let last = performance.now();
    drawGauge();
    tick = setInterval(() => {
      const now = performance.now();
      const dt = (now - last) / 1000;
      last = now;
      if (session.paused) return;
      session.remaining = Math.max(0, session.remaining - dt);
      drawGauge();
      if (session.remaining <= 0) toSpeak();
    }, 100);
  }

  async function toSpeak() {
    stopTick();
    session.phase = 'speak';
    if (Store.state.settings.autoRec && Voice.Rec.supported && !Voice.Rec.active) {
      try { await Voice.Rec.start(); } catch (e) { /* mic declined; answering out loud still works */ }
    }
    startListening();
    renderSession();
  }

  async function stopRecording() {
    const it = current();
    const blob = await Voice.Rec.stop();
    if (blob && it) {
      session.take = blob;
      session.recorded = true;
      await Voice.DB.add(it.q.id, blob);
    }
  }

  function viewReveal(it) {
    const q = it.q, mid = session.mid, g = session.graded;
    const notes = Store.getNotes(mid, q.id);
    const hist = Store.history(mid, q.id);
    const rec = Store.mod(mid).q[q.id];
    const notesBonus = !(rec && rec.nb);
    const R = RATING[g.v];
    const comfort = comfortOf(mid, q.id);
    const simple = q.s || q.a;
    const last = session.idx + 1 >= session.items.length;
    app.innerHTML = sessionHeader() + `
      <section class="card grade-card grade-${g.v}">
        <div class="grade-top">
          <div class="grade-badge" aria-hidden="true">${R.emoji}</div>
          <div class="grade-main">
            <p class="eyebrow">Graded by Cleared to Pass</p>
            <h2>${g.skipped ? 'Let\'s learn this one' : R.label}</h2>
            <p class="muted" style="margin:0">${g.skipped ? 'No problem. Listen to the answer, then look it up in the reference.' : `You covered <b>${g.covered} of ${g.total}</b> key points the examiner wants to hear.`}</p>
          </div>
          <div class="grade-pts">${g.pts ? `+${g.pts}<small>pts</small>` : '<small>points already<br>counted today</small>'}</div>
        </div>
        <div class="meter" role="img" aria-label="${pct(g.score)}% of key points covered"><span style="--w:${pct(g.score)}%"></span><i style="left:${pct(Grader.MOSTLY)}%"></i><i style="left:${pct(Grader.NAIL)}%"></i></div>
        ${comfort ? `<div class="comfort ${comfort.cls}"><span>Your comfort with this question</span><b>${comfort.label}</b><span class="hist">${hist.slice(-8).map(h => `<i title="${esc(RATING[h.v].label)}">${RATING[h.v].emoji}</i>`).join('')}</span></div>` : ''}
      </section>
      <section class="card">
        <h2 class="q-again">${esc(q.q)}</h2>
        <div class="simple-box">
          <div class="row" style="justify-content:space-between;align-items:center;gap:8px">
            <p class="eyebrow" style="margin:0">The simple answer</p>
            ${Speak.supported ? '<button class="btn small listen-btn" data-act="say"><span class="eq" aria-hidden="true"><i></i><i></i><i></i></span> <span class="lbl">Hear it</span></button>' : ''}
          </div>
          <p class="simple">${esc(simple)}</p>
        </div>
        <h3>Key points</h3>
        <ul class="keypoints graded">${q.k.map((k, i) => `<li class="${g.hits[i] ? 'hit' : 'miss'}"><span class="mark" aria-label="${g.hits[i] ? 'You said this' : 'Missed'}">${g.hits[i] ? '✓' : '✗'}</span><span>${esc(k)}</span></li>`).join('')}</ul>
        ${q.s ? `<details class="full-answer"><summary>Full checkride answer</summary><p class="answer">${esc(q.a)}</p></details>` : ''}
        ${g.answer ? `<details class="full-answer"><summary>What you said</summary><p class="said">${esc(g.answer)}</p></details>` : ''}
        <p style="margin-top:12px"><span class="ref">📖 ${esc(q.r)}</span></p>
      </section>
      <section class="card">
        <h3>🎙️ Your recordings</h3>
        <div id="takes" class="takes"><span class="faint">Loading…</span></div>
      </section>
      <section class="card">
        <h3>✍️ Your answer, in your own words</h3>
        <p class="faint">Rework the answer into something that sounds like you. It's saved on this device and shown here next time.${notesBonus ? ` Earn +${BONUS.notes} the first time.` : ''}</p>
        <textarea id="notes" placeholder="How do you want to say it on checkride day?">${esc(notes)}</textarea>
        <div class="save-note" id="save-note" aria-live="polite"></div>
      </section>
      <div class="next-bar"><button class="btn big" data-act="next">${last ? 'Finish the flight' : 'Next question →'}</button></div>
      ${it.scen ? briefDetails(it.scen) : ''}`;
    if (session.autoSay) { session.autoSay = false; setTimeout(() => ACTIONS.say($('[data-act="say"]')), 250); }

    const ta = $('#notes');
    ta.addEventListener('input', () => {
      clearTimeout(notesTimer);
      $('#save-note').textContent = '';
      notesTimer = setTimeout(() => flushNotes(q.id), 700);
    });
    loadTakes(q.id);
  }

  function flushNotes(qid) {
    clearTimeout(notesTimer);
    const ta = $('#notes');
    if (!ta || !session) return;
    if (ta.value === Store.getNotes(session.mid, qid)) return;
    const pts = Store.saveNotes(session.mid, qid, ta.value);
    const note = $('#save-note');
    if (note) note.textContent = 'Saved ✓';
    if (pts) { session.earned += pts; toast(`+${pts} for putting it in your own words`); }
  }

  async function loadTakes(qid) {
    const box = $('#takes');
    if (!box) return;
    if (!Voice.Rec.supported) { box.innerHTML = '<span class="faint">Recording isn\'t available in this browser.</span>'; return; }
    const takes = (await Voice.DB.get(qid)).slice().reverse();
    const box2 = $('#takes');
    if (!box2 || !current() || current().q.id !== qid) return;
    if (!takes.length) { box2.innerHTML = '<span class="faint">No recordings yet. While you answer, tap "Also save a recording" to hear yourself next to the simple answer.</span>'; return; }
    box2.innerHTML = takes.map((t, i) => {
      const url = URL.createObjectURL(t.blob);
      objectUrls.push(url);
      const label = i === 0 && session.recorded ? 'This answer' : new Date(t.ts).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
      return `<div class="take"><span class="pill ${i === 0 && session.recorded ? 'good' : 'new'}">${esc(label)}</span><audio controls preload="metadata" src="${url}"></audio></div>`;
    }).join('') + (takes.length > 1 ? '<p class="faint">Listen to an older take, then this one. Hear the difference?</p>' : '');
  }

  // ---------- debrief
  function finalize() {
    session.done = true;
    const mid = session.mid, n = session.results.length, ms = Date.now() - session.start;
    if (session.kind === 'scenario') {
      session.earned += Store.completeScenario(mid, session.sid);
      Store.finishSession(mid, 0, ms);
    } else {
      if (session.kind === 'mock') {
        const good = session.results.filter(r => r.v !== 'needs').length;
        session.mockPct = n ? good / n : 0;
        session.mockPass = session.mockPct >= REQ.mockPass;
        Store.recordMock(mid, session.mockPct, session.mockPass);
        session.earned += Store.completeScenario(mid, session.sid);
      }
      session.earned += Store.finishSession(mid, n, ms);
    }
    const st = Store.status(mid);
    session.becameReady = st.ready && !session.wasReady;
    if (st.ready) Store.markReady(mid);
  }

  function viewDebrief() {
    if (!session.done) finalize();
    const mid = session.mid, d = CTP.modules[mid], st = Store.status(mid);
    const res = session.results, n = res.length;
    const count = v => res.filter(r => r.v === v).length;
    const needs = res.filter(r => r.v === 'needs');
    const scen = session.sid ? d.scenarios.find(s => s.id === session.sid) : null;

    let mockHtml = '';
    if (session.kind === 'mock') {
      const topics = {};
      needs.forEach(r => { (topics[r.q.t] = topics[r.q.t] || new Set()).add(r.q.r); });
      mockHtml = session.mockPass ? `
        <section class="banner ready"><h2><span class="sign-ready">STAGE CHECK PASSED</span></h2>
        <p>${pct(session.mockPct)}% of your Mock Oral answers were graded "Mostly" or better. That's what a confident oral looks like.</p></section>` : `
        <section class="banner hold"><h2><span class="sign-hold">HOLD SHORT</span> Not ready yet</h2>
        <p>${pct(session.mockPct)}% of your answers were graded "Mostly" or better, and the standard is ${pct(REQ.mockPass)}%. <strong>That means it's time to go back to your study materials</strong> (and your CFI) on the topics below before trying the Mock Oral again. This is exactly why we practice here first.</p>
        ${Object.keys(topics).length ? `<ul class="study-list">${Object.entries(topics).map(([t, refs]) => `<li><strong>${esc(t)}</strong><br><span class="ref">📖 ${[...refs].map(esc).join(' · ')}</span></li>`).join('')}</ul>` : ''}
        </section>`;
    }

    const title = session.kind === 'mock' ? 'Mock Oral complete' : session.kind === 'scenario' ? `Scenario complete: ${scen ? scen.title : ''}` : 'Nice flying';
    app.innerHTML = sessionHeader(true) + `
      ${session.becameReady ? `<section class="banner ready"><h2><span class="sign-ready">CLEARED</span> You're ready for your ${esc(d.name)} checkride!</h2><p>Every requirement is met. You did the work, and you've proven you can say it. Go get it.</p><a class="btn gold" href="#/m/${mid}/signoff">See your sign-off</a></section>` : ''}
      <section class="card">
        <p class="eyebrow">Debrief</p>
        <h1>${esc(title)}</h1>
        <p class="muted" style="font-size:1.05rem">${n} question${n === 1 ? '' : 's'} answered out loud. That's ${n} fewer surprise${n === 1 ? '' : 's'} on checkride day.</p>
        <div class="stats">
          <div class="stat"><div class="v">${count('nail')}</div><div class="l">😌 Nailed it</div></div>
          <div class="stat"><div class="v">${count('mostly')}</div><div class="l">🙂 Mostly</div></div>
          <div class="stat"><div class="v">${count('needs')}</div><div class="l">😬 Needs work</div></div>
          <div class="stat"><div class="v">+${fmt(session.earned)}</div><div class="l">Points this flight</div></div>
          <div class="stat"><div class="v">${pct(st.readiness)}%</div><div class="l">${st.rank.badge} Readiness</div></div>
        </div>
      </section>
      ${mockHtml}
      ${scen && session.kind === 'scenario' ? `<section class="card"><h2>What the examiner was looking for</h2><ul class="study-list">${scen.debrief.map(p => `<li>${esc(p)}</li>`).join('')}</ul></section>` : ''}
      <section class="card">
        <h2>📚 Back to the books</h2>
        ${needs.length ? `<p>These came up "Needs work." Look each one up in the reference before you practice it again. Reading the source is how the answer sticks.</p>
          <ul class="study-list">${needs.map(r => `<li><strong>${esc(r.q.q)}</strong><br><span class="ref">📖 ${esc(r.q.r)}</span></li>`).join('')}</ul>` :
          '<p>Nothing graded "Needs work" on this flight. Keep it up.</p>'}
      </section>
      ${!st.ready ? `<section class="banner hold"><h2><span class="sign-hold">HOLD SHORT</span> ${esc(d.name)}: not ready yet</h2><p>${st.reqs.filter(r => r.ok).length} of ${st.reqs.length} sign-off requirements met. Keep studying the weak spots and practicing. Your sign-off unlocks when every requirement is met.</p></section>` : ''}
      <div class="row" style="margin-bottom:24px">
        ${session.kind !== 'mock' ? `<button class="btn" data-act="again">${session.kind === 'scenario' ? 'Fly it again' : 'Another flight'}</button>` : ''}
        ${Store.reviewDeck(mid).length ? `<button class="btn ghost" data-act="review" data-mid="${mid}" style="background:var(--card-solid)">Review pattern (${Store.reviewDeck(mid).length})</button>` : ''}
        <a class="btn ghost" style="background:var(--card-solid)" href="#/m/${mid}">${esc(d.name)} home</a>
      </div>`;
    if (session.becameReady) { session.becameReady = false; setTimeout(celebrate, 300); }
  }

  // The site grades every answer: speech (or typing) is checked against the key points.
  async function gradeAnswer(skipped) {
    const it = current();
    if (!it || !it.q || session.phase === 'reveal') return;
    const ta = $('#said');
    if (Listen.on) Listen.stop();
    const answer = ((ta ? ta.value : session.answer) || '').trim();
    if (!skipped && answer.split(/\s+/).filter(Boolean).length < 3) {
      toast(Listen.supported && !session.typing ? 'I didn\'t catch an answer yet. Say it out loud, or tap "Type instead".' : 'Type your answer first, or tap "I don\'t know this one."');
      if (Listen.supported && !session.typing) { startListening(); refreshAnswerHead(); }
      return;
    }
    if (Voice.Rec.active) await stopRecording();
    const g = skipped ? { hits: it.q.k.map(() => false), covered: 0, total: it.q.k.length, score: 0, v: 'needs', skipped: true } : Grader.grade(it.q, answer);
    g.answer = skipped ? '' : answer;
    g.pts = Store.rate(session.mid, it.q.id, g.v, session.recorded);
    session.earned += g.pts;
    session.results.push({ q: it.q, v: g.v, scen: it.scen, score: g.score });
    session.graded = g;
    session.phase = 'reveal';
    session.autoSay = Store.state.settings.autoSay !== false && Speak.supported;
    if (g.v === 'nail') toast(`Nailed it. +${g.pts} points`);
    window.scrollTo(0, 0);
    animateIn();
    renderSession();
  }

  // ---------- actions (event delegation)
  const ACTIONS = {
    'drill-said'() { drill.said = true; renderDrill(); },
    'drill-pick'(b) {
      if (!drill || drill.picked !== null) return;
      drill.picked = Number(b.dataset.i);
      const ok = drill.picked === drill.p.answer;
      drill.n++; if (ok) { drill.c++; drill.streak++; } else drill.streak = 0;
      const pts = Store.drill(drill.mid, drill.p.type, ok);
      drill.pts += pts;
      if (ok && drill.streak > 0 && drill.streak % 5 === 0) celebrate();
      renderDrill();
    },
    zoom(b) {
      const v = b.closest('.drill-visual');
      const on = v.classList.toggle('zoomed');
      b.textContent = on ? '🔍 Fit to screen' : '🔍 Enlarge chart';
    },
    'drill-next'() { newDrill(); animateIn(); renderDrill(); window.scrollTo(0, 0); setTimeout(fuelCheck, 400); },
    async rec() {
      if (Voice.Rec.active) { await stopRecording(); renderSession(); return; }
      try { await Voice.Rec.start(); renderSession(); }
      catch (e) { toast('Microphone isn\'t available. Answering out loud works just as well.'); }
    },
    pause() { session.paused = !session.paused; renderSession(); },
    more() { session.remaining += 15; session.total = Math.max(session.total, session.remaining); drawGauge(); },
    ready() { toSpeak(); },
    async reveal() { await gradeAnswer(false); },
    async giveup() { await gradeAnswer(true); },
    type() { Listen.stop(); session.typing = true; renderSession(); },
    'use-mic'() { session.typing = false; session.micBlocked = false; startListening(); renderSession(); },
    'mic-pause'() { Listen.stop(); refreshAnswerHead(); },
    'mic-on'() { const ta = $('#said'); if (ta) session.answer = ta.value; startListening(); refreshAnswerHead(); },
    say(b) {
      if (!b) return;
      const it = current();
      if (!it || !it.q) return;
      if (b.classList.contains('playing')) { Speak.stop(); b.classList.remove('playing'); $('.lbl', b).textContent = 'Hear it'; return; }
      document.querySelectorAll('.listen-btn.playing').forEach(x => x.classList.remove('playing'));
      const ok = Speak.say(it.q.s || it.q.a, () => { b.classList.remove('playing'); const l = $('.lbl', b); if (l) l.textContent = 'Hear it again'; });
      if (ok) { b.classList.add('playing'); $('.lbl', b).textContent = 'Stop'; }
    },
    next() {
      const it = current();
      Speak.stop();
      if (it && it.q) flushNotes(it.q.id);
      session.idx++;
      resetPhase();
      if (current() && fuelDue()) { showFuelStop(Math.round((Date.now() - fuelState.start) / 60e3), () => renderSession()); return; }
      window.scrollTo(0, 0);
      animateIn();
      renderSession();
    },
    begin() { session.idx++; resetPhase(); renderSession(); },
    'skip-breathe'() { session.breathe = false; renderSession(); },
    async exit() {
      if (!confirm('End this flight? Answers already graded are saved.')) return;
      Listen.stop(); Speak.stop();
      if (Voice.Rec.active) await Voice.Rec.stop();
      const mid = session.mid;
      session = null;
      location.hash = '#/m/' + mid;
    },
    again() {
      const { mid, kind, opts } = session;
      session = null;
      startSession(mid, kind, { ...opts, breathe: false });
    },
    review(b) {
      if (b.getAttribute('aria-disabled') === 'true') return toast('Nothing to review. Questions graded "Needs work" land here.');
      startSession(b.dataset.mid, 'review', { breathe: false });
    },
    mock(b) {
      const mid = b.dataset.mid;
      if (b.getAttribute('aria-disabled') === 'true') return toast(`The Mock Oral unlocks at ${fmt(Math.round(CTP.modules[mid].goal * REQ.mockUnlock))} points. Keep practicing!`);
      startSession(mid, 'mock', { breathe: Store.state.settings.breathe });
    },
    continue() {
      const mid = goalId(), S = Store.state;
      if (!mid) return onboarding();
      const count = S.settings.count === 'all' ? 10 : S.settings.count;
      takeoff(() => startSession(mid, 'practice', { count, think: S.settings.think, breathe: S.settings.breathe, smart: true }));
    },
    warmup(b) { startSession(b.dataset.mid, 'practice', { count: 10, breathe: true }); },
    scenario(b) { startSession(b.dataset.mid, 'scenario', { sid: b.dataset.sid, breathe: false }); },
    topics(b) { document.querySelectorAll('input[name="topic"]').forEach(c => { c.checked = b.dataset.on === '1'; }); },
    print() { window.print(); },
    'save-name'() {
      Store.state.profile.name = $('#name').value.trim();
      Store.state.profile.welcomed = true;
      Store.save();
      toast(Store.storageOk ? 'Name saved.' : 'This browser isn\'t allowing saves right now.');
    },
    export() {
      const blob = new Blob([Store.exportData()], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `cleared-to-pass-backup-${Store.today()}.json`;
      document.body.appendChild(a);
      a.click();
      setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    },
    'reset-mod'() {
      const mid = $('#reset-mid').value;
      if (confirm(`Reset all ${CTP.modules[mid].name} progress? Points, grades, notes, and sign-off for this module will be erased.`)) { Store.resetModule(mid); toast('Module reset.'); }
    },
    async 'clear-audio'() {
      if (confirm('Delete all voice recordings on this device?')) { await Voice.DB.clear(); toast('Recordings deleted.'); }
    },
    'reset-all'() {
      if (confirm('Erase everything, including your name, progress, and notes? Consider downloading a backup first.')) { Store.resetAll(); applyTheme(); location.hash = '#/'; route(); onboarding(); }
    }
  };

  document.addEventListener('click', e => {
    const b = e.target.closest('[data-act]');
    if (!b || !ACTIONS[b.dataset.act]) return;
    e.preventDefault();
    ACTIONS[b.dataset.act](b, e);
  });

  // Keyboard: the space bar moves the think timer along when not typing.
  document.addEventListener('keydown', e => {
    if (!session || location.hash !== '#/session') return;
    if (/INPUT|TEXTAREA|SELECT|BUTTON/.test(document.activeElement.tagName)) return;
    if (e.key === ' ' && session.phase === 'think' && current() && current().type === 'q') { e.preventDefault(); toSpeak(); }
  });


  // ---------- Fuel stop: a gentle break reminder after long study stretches
  // Continuous study time is measured from activity. A 10-minute gap counts as a break and resets it.
  const FUEL_KEY = 'clear-to-pass-fuel';
  const FUEL_IDLE = 10 * 60e3, FUEL_SNOOZE = 20 * 60e3;
  const FUEL_IDEAS = ['Stand up and stretch your back and shoulders', 'Drink a glass of water', 'Look out a window at something far away to rest your eyes', 'Take a short walk', 'Take five slow breaths', 'Grab a snack'];
  let fuelState = (() => { try { return JSON.parse(localStorage.getItem(FUEL_KEY)) || {}; } catch (e) { return {}; } })();
  let fuelOpen = false;
  const fuelSave = () => { try { localStorage.setItem(FUEL_KEY, JSON.stringify(fuelState)); } catch (e) { /* reminder still works for this visit */ } };
  const fuelMins = () => { const v = Store.state.settings.fuelMins; return v === undefined ? 45 : Number(v); };
  function fuelMark() {
    const now = Date.now();
    if (fuelOpen) return;
    if (!fuelState.start || now - (fuelState.last || 0) > FUEL_IDLE) { fuelState.start = now; fuelState.snooze = 0; }
    fuelState.last = now;
    fuelSave();
  }
  function fuelSafeMoment() {
    if (fuelOpen || document.querySelector('.modal-back')) return false;
    if (window.Voice && Voice.Rec.active) return false;
    if (session && !session.done) {
      if (session.breathe) return false;
      const it = current();
      if (it && it.type === 'q' && session.phase !== 'reveal') return false; // never interrupt thinking or speaking
    }
    return true;
  }
  function fuelDue() {
    const mins = fuelMins();
    if (!mins || !fuelState.start || fuelOpen) return false;
    const now = Date.now();
    if (now - (fuelState.last || 0) > FUEL_IDLE) return false; // already resting
    return now - fuelState.start >= mins * 60e3 && now >= (fuelState.snooze || 0);
  }
  function fuelCheck() {
    if (fuelDue() && fuelSafeMoment()) showFuelStop(Math.round((Date.now() - fuelState.start) / 60e3));
  }
  let fuelOnDone = null;
  function fuelDone() { const f = fuelOnDone; fuelOnDone = null; if (f) f(); }
  function showFuelStop(studied, onDone) {
    fuelOpen = true;
    fuelOnDone = onDone || null;
    const back = document.createElement('div');
    back.className = 'modal-back fuel-back';
    const ideas = shuffle(FUEL_IDEAS).slice(0, 3);
    back.innerHTML = `<div class="modal fuel-modal" role="dialog" aria-modal="true" aria-labelledby="f-title">
      <div class="fuel-sign" aria-hidden="true"><span class="fuel-icon">⛽</span><span>FUEL STOP</span></div>
      <h2 id="f-title">You've been studying for ${studied} minutes</h2>
      <p class="muted">Pilots plan fuel stops before the tanks run low. Your brain works the same way: a short break helps what you just practiced stick, and you'll come back sharper.</p>
      <ul class="fuel-ideas">${ideas.map(i => `<li>${esc(i)}</li>`).join('')}</ul>
      <p class="fuel-label">Take a break:</p>
      <div class="row fuel-btns">${[5, 10, 15].map(m => `<button class="btn ${m === 10 ? '' : 'ghost'}" data-fuel="${m}">${m} min</button>`).join('')}</div>
      <div class="fuel-skip"><button class="linkbtn" data-fuel="skip">Keep flying</button><span class="faint">It's your call. I'll check in again in ${FUEL_SNOOZE / 60e3} minutes.</span></div>
    </div>`;
    document.body.appendChild(back);
    const first = back.querySelector('[data-fuel="10"]');
    if (first) first.focus();
    const keep = () => { fuelState.snooze = Date.now() + FUEL_SNOOZE; fuelSave(); back.remove(); fuelOpen = false; toast(`Roger. Fuel stop reminder in ${FUEL_SNOOZE / 60e3} minutes.`); fuelDone(); };
    back.addEventListener('keydown', e => { if (e.key === 'Escape' && !back.querySelector('.fuel-break')) keep(); });
    back.addEventListener('click', e => {
      const b = e.target.closest('[data-fuel]');
      if (!b) return;
      if (b.dataset.fuel === 'skip') return keep();
      if (b.dataset.fuel === 'back') return endBreak(back);
      startBreak(back, Number(b.dataset.fuel));
    });
  }
  function startBreak(back, mins) {
    const until = Date.now() + mins * 60e3, total = mins * 60e3;
    const ideas = shuffle(FUEL_IDEAS);
    const box = back.querySelector('.fuel-modal');
    box.innerHTML = `<div class="fuel-break">
      <div class="fuel-sign" aria-hidden="true"><span class="fuel-icon">⛽</span><span>REFUELING</span></div>
      <div class="fuel-gauge" aria-hidden="true"><span class="fg-e">E</span><div class="bar"><span id="fg-fill" style="width:0%"></span></div><span class="fg-f">F</span></div>
      <p class="fuel-clock" id="fg-clock" role="timer" aria-live="off">${mins}:00</p>
      <p class="muted" id="fg-idea">${esc(ideas[0])}</p>
      <div class="row"><button class="btn ghost" data-fuel="back">I'm back early</button></div>
    </div>`;
    let n = 0;
    const tick = () => {
      if (!document.body.contains(back)) return clearInterval(timer);
      const left = Math.max(0, until - Date.now());
      const pctFull = Math.round((1 - left / total) * 100);
      $('#fg-fill', back).style.width = pctFull + '%';
      $('#fg-clock', back).textContent = `${Math.floor(left / 60e3)}:${String(Math.floor(left / 1000) % 60).padStart(2, '0')}`;
      if (++n % 20 === 0) $('#fg-idea', back).textContent = ideas[(n / 20) % ideas.length];
      if (!left) {
        clearInterval(timer);
        box.innerHTML = `<div class="fuel-break"><div class="fuel-sign ok" aria-hidden="true"><span class="fuel-icon">✈️</span><span>TOPPED OFF</span></div>
          <h2>Welcome back</h2><p class="muted">Tanks are full. Pick up right where you left off.</p>
          <div class="row"><button class="btn" data-fuel="back">Back to studying</button></div></div>`;
        const b = back.querySelector('[data-fuel="back"]'); if (b) b.focus();
      }
    };
    const timer = setInterval(tick, 500);
    tick();
  }
  function endBreak(back) {
    fuelState = { start: Date.now(), last: Date.now(), snooze: 0 };
    fuelSave();
    back.remove();
    fuelOpen = false;
    fuelDone();
  }
  ['click', 'keydown', 'touchstart'].forEach(ev => document.addEventListener(ev, fuelMark, { passive: true, capture: true }));
  setInterval(fuelCheck, 30e3);
  window.CTPFuel = { check: fuelCheck, state: () => fuelState };

  window.addEventListener('hashchange', () => { route(); setTimeout(fuelCheck, 400); });
  window.addEventListener('beforeunload', e => {
    if (session && !session.done && session.results.length) { e.preventDefault(); e.returnValue = ''; }
  });

  applyTheme();
  route();
  onboarding();
  if (!Store.storageOk) toast('Heads up: this browser isn\'t allowing saves, so progress may not stick.');
  Store.save();
})();
