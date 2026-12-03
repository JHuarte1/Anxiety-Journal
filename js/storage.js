// Progress, points, and readiness. Everything is saved in this browser's localStorage.
(function () {
  'use strict';

  const KEY = 'clear-to-pass-v1';

  // Requirements for the "Ready for Checkride" sign-off.
  const REQ = {
    coverage: 0.8,       // practice at least 80% of each topic's questions
    mastery: 0.75,       // master 75% of the bank
    masteryDays: 2,      // "Nailed it" on this many different days = mastered
    mockSize: 25,        // questions in the Mock Oral (plus one scenario)
    mockPass: 0.8,       // 80% graded "Mostly" or better
    mockUnlock: 0.75,    // Mock Oral unlocks at 75% of the point goal
    refresherDays: 14,
    drillEach: 3,        // get every visual drill type right at least 3 times
    drillRecent: 30,     // and score 80%+ on the last 30 drill answers
    drillPass: 0.8
  };

  const RATING = {
    nail:   { label: 'Nailed it',  emoji: '😌', pts: 10, score: 1 },
    mostly: { label: 'Mostly',     emoji: '🙂', pts: 5,  score: 0.6 },
    needs:  { label: 'Needs work', emoji: '😬', pts: 2,  score: 0 }
  };

  const BONUS = { record: 3, notes: 5, session: 15, scenarioFirst: 50, scenarioRepeat: 10, dailyPractice: 10, drill: 2, drillDailyCap: 40 };

  const RANKS = [
    { at: 0,    name: 'Student Pilot',  badge: '🪽' },
    { at: 0.25, name: 'First Solo',     badge: '👕' },
    { at: 0.5,  name: 'Cross-Country',  badge: '🧭' },
    { at: 0.75, name: 'Stage Check',    badge: '📋' }
  ];

  function dayStr(d) {
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  const today = () => dayStr(new Date());
  const yesterday = () => dayStr(new Date(Date.now() - 864e5));
  function daysSince(ds) {
    if (!ds) return Infinity;
    const [y, m, d] = ds.split('-').map(Number);
    return Math.floor((new Date(new Date().toDateString()) - new Date(y, m - 1, d)) / 864e5);
  }

  function fresh() {
    return { profile: { name: '' }, settings: { theme: 'auto', think: 20, count: 10, breathe: true }, modules: {}, streak: { last: null, count: 0 }, created: Date.now() };
  }

  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return fresh();
      const s = JSON.parse(raw);
      const f = fresh();
      return { ...f, ...s, profile: { ...f.profile, ...s.profile }, settings: { ...f.settings, ...s.settings }, streak: { ...f.streak, ...s.streak }, modules: s.modules || {} };
    } catch (e) {
      return fresh();
    }
  }

  let S = load();
  let storageOk = true;

  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(S)); storageOk = true; }
    catch (e) { storageOk = false; }
  }

  function mod(id) {
    if (!S.modules[id]) S.modules[id] = { points: 0, q: {}, scen: {}, mock: [], sessions: 0, ms: 0, last: null, readyOn: null };
    return S.modules[id];
  }

  // Called once at the start of each session: daily streak + daily practice bonus.
  function touch(mid) {
    const t = today();
    if (S.streak.last !== t) {
      S.streak.count = S.streak.last === yesterday() ? S.streak.count + 1 : 1;
      S.streak.last = t;
    }
    const m = mod(mid);
    let pts = 0;
    if (m.last !== t) { pts = BONUS.dailyPractice; m.points += pts; }
    m.last = t;
    save();
    return pts;
  }

  // Rating points count once per question per day, so repeating one question can't farm points.
  function rate(mid, qid, v, recorded) {
    const m = mod(mid);
    const rec = m.q[qid] || (m.q[qid] = { r: [], notes: '', nb: false });
    const t = today();
    const already = rec.r.some(x => x.d === t);
    rec.r.push({ v, d: t });
    if (rec.r.length > 30) rec.r = rec.r.slice(-30);
    let pts = 0;
    if (!already) pts = RATING[v].pts + (recorded ? BONUS.record : 0);
    m.points += pts;
    save();
    return pts;
  }

  function saveNotes(mid, qid, text) {
    const m = mod(mid);
    const rec = m.q[qid] || (m.q[qid] = { r: [], notes: '', nb: false });
    rec.notes = text;
    let pts = 0;
    if (!rec.nb && text.trim().length >= 20) { rec.nb = true; pts = BONUS.notes; m.points += pts; }
    save();
    return pts;
  }

  function getNotes(mid, qid) { return (mod(mid).q[qid] || {}).notes || ''; }
  function history(mid, qid) { return (mod(mid).q[qid] || {}).r || []; }

  function isMastered(rec) {
    if (!rec || !rec.r) return false;
    return new Set(rec.r.filter(x => x.v === 'nail').map(x => x.d)).size >= REQ.masteryDays;
  }
  const latest = rec => (rec && rec.r && rec.r.length ? rec.r[rec.r.length - 1].v : null);

  function finishSession(mid, count, ms) {
    const m = mod(mid);
    m.sessions += 1;
    m.ms += Math.min(ms, 4 * 3600e3);
    let pts = 0;
    if (count >= 5) { pts = BONUS.session; m.points += pts; }
    save();
    return pts;
  }

  // Visual drills: +2 per correct answer, capped per module per day so they can't be farmed.
  function drill(mid, type, correct) {
    const m = mod(mid);
    const dr = m.drills || (m.drills = { stats: {}, day: null, today: 0 });
    const st = dr.stats[type] || (dr.stats[type] = { n: 0, c: 0 });
    st.n++; if (correct) st.c++;
    dr.recent = (dr.recent || []).concat(correct ? 1 : 0).slice(-REQ.drillRecent);
    const t = today();
    if (dr.day !== t) { dr.day = t; dr.today = 0; }
    let pts = 0;
    if (correct && dr.today < BONUS.drillDailyCap) { pts = Math.min(BONUS.drill, BONUS.drillDailyCap - dr.today); dr.today += pts; m.points += pts; }
    save();
    return pts;
  }
  function drillStats(mid) {
    const dr = mod(mid).drills || { stats: {}, day: null, today: 0 };
    return { stats: dr.stats, today: dr.day === today() ? dr.today : 0 };
  }

  function completeScenario(mid, sid) {
    const m = mod(mid);
    const first = !m.scen[sid];
    m.scen[sid] = (m.scen[sid] || 0) + 1;
    const pts = first ? BONUS.scenarioFirst : BONUS.scenarioRepeat;
    m.points += pts;
    save();
    return pts;
  }

  function recordMock(mid, pct, pass) {
    const m = mod(mid);
    m.mock.push({ d: today(), pct, pass });
    save();
  }

  function markReady(mid) {
    const m = mod(mid);
    if (!m.readyOn) { m.readyOn = today(); save(); return true; }
    return false;
  }

  function reviewDeck(mid) {
    const def = CTP.modules[mid], m = mod(mid);
    return def.questions.filter(q => latest(m.q[q.id]) === 'needs');
  }

  // Full readiness picture for a module.
  function status(mid) {
    const def = CTP.modules[mid], m = mod(mid), qs = def.questions;
    const topics = [...new Set(qs.map(q => q.t))];
    const topicStats = topics.map(t => {
      const tq = qs.filter(q => q.t === t);
      const practiced = tq.filter(q => m.q[q.id] && m.q[q.id].r.length).length;
      const lat = tq.map(q => latest(m.q[q.id])).filter(Boolean);
      const score = lat.length ? lat.reduce((s, v) => s + RATING[v].score, 0) / lat.length : null;
      const needsQs = tq.filter(q => latest(m.q[q.id]) === 'needs');
      const refs = [...new Set(needsQs.map(q => q.r))];
      return { t, total: tq.length, practiced, cov: practiced / tq.length, score, needs: needsQs.length, refs, weak: (score !== null && score < 0.6) || needsQs.length > 0 };
    });
    const mastered = qs.filter(q => isMastered(m.q[q.id])).length;
    const masteryNeed = Math.ceil(qs.length * REQ.mastery);
    const covered = topicStats.filter(s => s.cov >= REQ.coverage).length;
    const scenDone = def.scenarios.filter(s => m.scen[s.id]).length;
    const bestMock = m.mock.reduce((b, x) => Math.max(b, x.pct), 0);
    const mockPassed = m.mock.some(x => x.pass);
    const ptsPct = Math.min(1, m.points / def.goal);
    const dTypes = (window.Drills && Drills.FOR_MODULE[mid]) || [];
    const dr = m.drills || { stats: {}, recent: [] };
    const recent = dr.recent || [];
    const dRecentPct = recent.length ? recent.reduce((a, b) => a + b, 0) / recent.length : 0;
    const dTypesDone = dTypes.filter(k => (dr.stats[k] || {}).c >= REQ.drillEach).length;
    const dEachPct = dTypes.length ? dTypes.reduce((a, k) => a + Math.min(1, ((dr.stats[k] || {}).c || 0) / REQ.drillEach), 0) / dTypes.length : 1;
    const dRecentOk = recent.length >= REQ.drillRecent && dRecentPct >= REQ.drillPass;
    const drillsOk = dTypesDone === dTypes.length && dRecentOk;
    const weakDrills = dTypes.filter(k => { const x = dr.stats[k]; return x && x.n >= 5 && x.c / x.n < 0.7; });

    const reqs = [
      { key: 'points', label: `Earn ${def.goal.toLocaleString()} points`, ok: m.points >= def.goal,
        detail: `${m.points.toLocaleString()} / ${def.goal.toLocaleString()} points`, pct: ptsPct },
      { key: 'coverage', label: 'Cover every topic', ok: covered === topics.length,
        detail: `${covered} of ${topics.length} topics with at least 80% of questions practiced`,
        pct: topicStats.reduce((s, x) => s + Math.min(1, x.cov / REQ.coverage), 0) / topics.length },
      { key: 'mastery', label: 'Master the questions', ok: mastered >= masteryNeed,
        detail: `${mastered} mastered, ${masteryNeed} needed (75% of the bank). "Nailed it" on two different days = mastered`, pct: Math.min(1, mastered / masteryNeed) },
      { key: 'scenarios', label: 'Complete every checkride scenario', ok: scenDone === def.scenarios.length,
        detail: `${scenDone} of ${def.scenarios.length} scenarios`, pct: scenDone / def.scenarios.length },
      { key: 'mock', label: 'Pass the Mock Oral', ok: mockPassed,
        detail: mockPassed ? `Passed (best ${Math.round(bestMock * 100)}%)` : (m.mock.length ? `Best so far ${Math.round(bestMock * 100)}%. Need 80% "Mostly" or better` : `Unlocks at ${Math.round(def.goal * REQ.mockUnlock).toLocaleString()} points. Need 80% "Mostly" or better`),
        pct: mockPassed ? 1 : Math.min(0.99, bestMock / REQ.mockPass) },
      { key: 'drills', label: 'Read the visuals', ok: drillsOk,
        detail: `${dTypesDone} of ${dTypes.length} drill types right ${REQ.drillEach}+ times. Last ${REQ.drillRecent} answers: ${recent.length < REQ.drillRecent ? `${recent.length} so far` : `${Math.round(dRecentPct * 100)}%`} (need ${Math.round(REQ.drillPass * 100)}%)`,
        pct: drillsOk ? 1 : Math.min(0.99, (dEachPct + Math.min(1, recent.length / REQ.drillRecent) * Math.min(1, dRecentPct / REQ.drillPass)) / 2) }
    ];
    const ready = reqs.every(r => r.ok);
    const readiness = reqs.reduce((s, r) => s + r.pct, 0) / reqs.length;
    let rank = RANKS[0];
    RANKS.forEach(r => { if (ptsPct >= r.at) rank = r; });
    if (ready) rank = { name: 'Checkride Ready', badge: '🏅' };

    return {
      def, m, topics, topicStats, weakDrills, mastered, masteryNeed, scenDone, mockPassed, bestMock, reqs, ready, readiness, rank,
      mockUnlocked: m.points >= def.goal * REQ.mockUnlock,
      refresher: ready && daysSince(m.last) >= REQ.refresherDays,
      practiced: Object.keys(m.q).filter(id => qs.some(q => q.id === id)).length
    };
  }

  function totalPoints() { return Object.values(S.modules).reduce((s, m) => s + (m.points || 0), 0); }

  function exportData() { return JSON.stringify({ app: 'clear-to-pass', version: 1, exported: new Date().toISOString(), data: S }, null, 2); }
  function importData(text) {
    const obj = JSON.parse(text);
    const data = obj && obj.app === 'clear-to-pass' ? obj.data : obj;
    if (!data || typeof data !== 'object' || !data.modules) throw new Error('This file doesn\'t look like a Cleared to Pass backup.');
    localStorage.setItem(KEY, JSON.stringify(data));
    S = load();
  }
  function resetModule(mid) { delete S.modules[mid]; save(); }
  function resetAll() { S = fresh(); save(); }

  window.Store = {
    REQ, RATING, BONUS,
    get state() { return S; },
    get storageOk() { return storageOk; },
    save, mod, touch, rate, drill, drillStats, saveNotes, getNotes, history, finishSession, completeScenario, recordMock, markReady,
    reviewDeck, status, totalPoints, exportData, importData, resetModule, resetAll, today, daysSince
  };
})();
