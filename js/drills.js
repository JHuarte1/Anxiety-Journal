// Visual drills: drawn instruments, charts, signs, and plates with tap-to-answer questions.
// Every drill is generated randomly, so practice never runs out.
(function () {
  'use strict';

  // ---------- helpers
  const R = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const n360 = x => ((x % 360) + 360) % 360;
  const n180 = x => { x = n360(x); return x > 180 ? x - 360 : x; };
  const rad = d => d * Math.PI / 180;
  const p3 = n => { const v = n360(Math.round(n)); return v === 0 ? '360' : String(v).padStart(3, '0'); };
  const fmt = n => Number(n).toLocaleString();
  const r100 = n => Math.round(n / 100) * 100;
  const pt = (cx, cy, r, a) => [cx + r * Math.sin(rad(a)), cy - r * Math.cos(rad(a))];
  const f1 = n => Math.round(n * 10) / 10;
  let uid = 0;

  function arcPath(cx, cy, r, a1, a2) {
    const [x1, y1] = pt(cx, cy, r, a1), [x2, y2] = pt(cx, cy, r, a2);
    return `M${f1(x1)},${f1(y1)} A${r},${r} 0 ${a2 - a1 > 180 ? 1 : 0} 1 ${f1(x2)},${f1(y2)}`;
  }

  // Build a multiple-choice set: correct answer plus unique distractors.
  function choiceSet(correct, distractors, n = 4) {
    const out = [correct];
    for (const d of shuffle(distractors)) { if (out.length >= n) break; if (!out.includes(d)) out.push(d); }
    const s = shuffle(out);
    return { choices: s, answer: s.indexOf(correct) };
  }

  const IC = { bezel: '#2b303a', face: '#0e1117', white: '#f3f4f6', dim: '#9aa3b2', yellow: '#f5c542', sky: '#3f82d6', ground: '#8b5a2b', red: '#e53935', green: '#43a047' };
  const CH = { paper: '#f6f1e3', blue: '#1f5fae', magenta: '#a3247f', ink: '#1d2433', water: '#cfe3f2' };

  // Sectional-style chart background (terrain tint, water, roads, lat/long ticks) from sectional.js
  const chartBg = (w, h) => (window.Drills && window.Drills._sectional) ? window.Drills._sectional.baseMap({ w, h }).svg : `<rect width="${w}" height="${h}" fill="${CH.paper}"/>`;

  // ---------- shared instrument parts
  function compassCard(cx, cy, r, heading, color = IC.white) {
    let s = '';
    for (let d = 0; d < 360; d += 5) {
      const len = d % 30 === 0 ? 11 : d % 10 === 0 ? 8 : 5;
      s += `<line x1="${cx}" y1="${cy - r}" x2="${cx}" y2="${cy - r + len}" stroke="${color}" stroke-width="${d % 10 === 0 ? 2 : 1}" transform="rotate(${d - heading} ${cx} ${cy})"/>`;
    }
    const labels = ['N', '3', '6', 'E', '12', '15', 'S', '21', '24', 'W', '30', '33'];
    labels.forEach((l, i) => {
      s += `<text x="${cx}" y="${cy - r + 26}" fill="${color}" font-size="13" font-weight="700" text-anchor="middle" font-family="B612, sans-serif" transform="rotate(${i * 30 - heading} ${cx} ${cy})">${l}</text>`;
    });
    return s;
  }
  const bezel = (cx, cy, r = 74) => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${IC.bezel}"/><circle cx="${cx}" cy="${cy}" r="${r - 6}" fill="${IC.face}"/>`;
  const planeTop = (cx, cy, s = 1, color = IC.yellow) => `<g transform="translate(${cx} ${cy}) scale(${s})"><path d="M0,-18 L3,-6 L16,2 L16,5 L3,1 L2,11 L7,15 L7,17 L0,15 L-7,17 L-7,15 L-2,11 L-3,1 L-16,5 L-16,2 L-3,-6 Z" fill="${color}"/></g>`;

  // ---------- VOR / CDI
  function vorIndication(radial, obs) {
    const diff = n180(radial - obs);
    if (Math.abs(Math.abs(diff) - 90) < 8) return { flag: 'OFF', dev: 0 };
    const flag = Math.abs(diff) < 90 ? 'FROM' : 'TO';
    const ang = flag === 'FROM' ? Math.abs(diff) : 180 - Math.abs(diff);
    const s = Math.sin(rad(radial - obs)); // > 0: aircraft is right of the course line
    return { flag, dev: (s > 0 ? -1 : 1) * Math.min(10, ang) };
  }

  function cdiSvg(obs, ind, label = 'VOR 1') {
    const cx = 120, cy = 120;
    let dots = '';
    for (let k = 1; k <= 5; k++) dots += `<circle cx="${cx + 12 * k}" cy="${cy}" r="3.2" fill="${IC.white}"/><circle cx="${cx - 12 * k}" cy="${cy}" r="3.2" fill="${IC.white}"/>`;
    const nx = cx + ind.dev * 6;
    let flag = '';
    if (ind.flag === 'TO') flag = `<path d="M${cx + 34},${cy - 14} l10,-16 l10,16 z" fill="${IC.white}"/><text x="${cx + 44}" y="${cy - 36}" fill="${IC.white}" font-size="10" font-weight="700" text-anchor="middle" font-family="B612 Mono, monospace">TO</text>`;
    if (ind.flag === 'FROM') flag = `<path d="M${cx + 34},${cy + 14} l10,16 l10,-16 z" fill="${IC.white}"/><text x="${cx + 44}" y="${cy + 42}" fill="${IC.white}" font-size="10" font-weight="700" text-anchor="middle" font-family="B612 Mono, monospace">FROM</text>`;
    if (ind.flag === 'OFF') flag = `<rect x="${cx + 36}" y="${cy - 30}" width="36" height="18" fill="${IC.red}"/><text x="${cx + 54}" y="${cy - 17}" fill="#fff" font-size="11" font-weight="700" text-anchor="middle">OFF</text>`;
    return `<svg viewBox="0 0 240 250" class="drill-svg inst" role="img" aria-label="Course deviation indicator: course ${p3(obs)}, ${ind.flag} flag, needle ${ind.dev === 0 ? 'centered' : ind.dev < 0 ? 'left' : 'right'}">
      ${bezel(cx, cy, 112)}
      ${compassCard(cx, cy, 100, obs)}
      <path d="M${cx},${cy - 106} l-7,-0 l7,12 l7,-12 z" fill="${IC.yellow}"/>
      <path d="M${cx},${cy + 106} l-5,0 l5,-9 l5,9 z" fill="${IC.dim}"/>
      ${dots}
      <circle cx="${cx}" cy="${cy}" r="5" fill="none" stroke="${IC.white}" stroke-width="2"/>
      <line x1="${nx}" y1="${cy - 62}" x2="${nx}" y2="${cy + 62}" stroke="${IC.yellow}" stroke-width="4" stroke-linecap="round" opacity="${ind.flag === 'OFF' ? 0.5 : 1}"/>
      ${flag}
      <rect x="4" y="4" width="62" height="24" rx="4" fill="${IC.face}" stroke="${IC.dim}"/><text x="35" y="21" fill="${IC.white}" font-size="14" text-anchor="middle" font-family="B612 Mono, monospace">${p3(obs)}</text>
      <circle cx="20" cy="228" r="16" fill="#444b57" stroke="${IC.dim}"/><text x="20" y="232" fill="${IC.white}" font-size="9" text-anchor="middle" font-weight="700">OBS</text>
      <text x="222" y="240" fill="${IC.dim}" font-size="10" text-anchor="end" font-family="B612, sans-serif">${label}</text>
    </svg>`;
  }

  function vorMap({ obs = null, points = [], highlight = null, radial = null, ident = 'VOR' }) {
    const cx = 130, cy = 130;
    let rose = '';
    for (let d = 0; d < 360; d += 10) rose += `<line x1="${cx}" y1="${cy - 42}" x2="${cx}" y2="${cy - (d % 30 ? 38 : 34)}" stroke="${CH.blue}" stroke-width="1" transform="rotate(${d} ${cx} ${cy})"/>`;
    for (let d = 0; d < 360; d += 90) { const [lx, ly] = pt(cx, cy, 52, d); rose += `<text x="${f1(lx)}" y="${f1(ly) + 3}" fill="${CH.blue}" font-size="9" text-anchor="middle">${d === 0 ? '360' : String(d).padStart(3, '0')}</text>`; }
    let course = '';
    if (obs !== null) {
      const [x1, y1] = pt(cx, cy, 120, obs), [x2, y2] = pt(cx, cy, 120, obs + 180);
      const [lx, ly] = pt(cx, cy, 104, obs + 8);
      course = `<line x1="${f1(x2)}" y1="${f1(y2)}" x2="${f1(x1)}" y2="${f1(y1)}" stroke="${CH.magenta}" stroke-width="2" stroke-dasharray="6 4" marker-end="url(#arr${uid})"/><text x="${f1(lx)}" y="${f1(ly)}" fill="${CH.magenta}" font-size="11" font-weight="700" text-anchor="middle">${p3(obs)}</text>`;
    }
    let rad1 = '';
    if (radial !== null) {
      const [x, y] = pt(cx, cy, 92, radial);
      const [lx, ly] = pt(cx, cy, 112, radial);
      rad1 = `<line x1="${cx}" y1="${cy}" x2="${f1(x)}" y2="${f1(y)}" stroke="${CH.ink}" stroke-width="2"/><g transform="translate(${f1(x)} ${f1(y)}) rotate(${radial})">${planeTop(0, 0, 0.7, CH.magenta)}</g><text x="${f1(lx)}" y="${f1(ly) + 4}" fill="${CH.ink}" font-size="11" font-weight="700" text-anchor="middle">R-${p3(radial)}</text>`;
    }
    const pts = points.map(p => {
      const [x, y] = pt(cx, cy, p.dist, p.radial);
      const hl = highlight === p.letter;
      return `<circle cx="${f1(x)}" cy="${f1(y)}" r="12" fill="${hl ? IC.green : '#fff'}" stroke="${CH.ink}" stroke-width="2"/><text x="${f1(x)}" y="${f1(y) + 5}" font-size="14" font-weight="800" text-anchor="middle" fill="${hl ? '#fff' : CH.ink}">${p.letter}</text>`;
    }).join('');
    uid++;
    return `<svg viewBox="0 0 260 260" class="drill-svg chart" role="img" aria-label="Chart of VOR station and positions">
      <defs><marker id="arr${uid - 1}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="${CH.magenta}"/></marker></defs>
      ${chartBg(260, 260)}
      <path d="M244,14 l6,16 l-6,-4 l-6,4 z" fill="${CH.ink}"/><text x="244" y="44" font-size="10" text-anchor="middle" fill="${CH.ink}" font-weight="700">N</text>
      <circle cx="${cx}" cy="${cy}" r="42" fill="none" stroke="${CH.blue}" stroke-width="1.2"/>${rose}
      ${course}${rad1}
      <path d="M${cx - 7},${cy - 4} L${cx},${cy - 8} L${cx + 7},${cy - 4} L${cx + 7},${cy + 4} L${cx},${cy + 8} L${cx - 7},${cy + 4} Z" fill="none" stroke="${CH.blue}" stroke-width="2"/><circle cx="${cx}" cy="${cy}" r="1.8" fill="${CH.blue}"/>
      <text x="${cx + 12}" y="${cy + 20}" font-size="10" fill="${CH.blue}" font-weight="700">${ident}</text>
      ${pts}
    </svg>`;
  }

  const VORS = ['SEA', 'BTG', 'OLM', 'PAE', 'YKM', 'EUG', 'ELN', 'BLI', 'HQM', 'UBG'];

  function genVorRadial() {
    const r = R(0, 71) * 5;
    const useTo = Math.random() < 0.5;
    const obs = n360(useTo ? r + 180 : r);
    const ident = pick(VORS);
    const correct = `Radial ${p3(r)}`;
    const { choices, answer } = choiceSet(correct, [r + 180, r + 10, r - 10, r + 20, r - 20, r + 90].map(v => `Radial ${p3(v)}`));
    return {
      visual: cdiSvg(obs, { flag: useTo ? 'TO' : 'FROM', dev: 0 }, ident),
      prompt: `You're tuned to the ${ident} VOR. The needle is centered. Which radial are you on?`,
      choices, answer,
      explain: useTo
        ? `With ${p3(obs)} set and a TO flag, flying ${p3(obs)} takes you to the station, so you're on the opposite side: the ${p3(r)} radial. Radials always point FROM the station.`
        : `A FROM flag with a centered needle means you're on the radial you've set: ${p3(r)}. Radials always point FROM the station.`,
      after: `<div class="drill-pair">${cdiSvg(obs, { flag: useTo ? 'TO' : 'FROM', dev: 0 }, ident)}${vorMap({ radial: r, ident })}</div>`
    };
  }

  function genVorPosition() {
    const obs = R(0, 35) * 10;
    const ident = pick(VORS);
    const letters = ['A', 'B', 'C', 'D'];
    const offs = shuffle([35, -35, 145, -145].map(o => o + R(-12, 12)));
    const points = offs.map((o, i) => ({ letter: letters[i], radial: n360(obs + o), dist: R(78, 104) }));
    const target = pick(points);
    const ind = vorIndication(target.radial, obs);
    const side = ind.dev < 0 ? 'left' : 'right';
    return {
      visual: `<div class="drill-pair">${cdiSvg(obs, ind, ident)}${vorMap({ points, ident })}</div>`,
      prompt: `Which position matches this VOR indication? (Heading doesn't matter to a VOR.)`,
      choices: letters.map(l => `Position ${l}`), answer: letters.indexOf(target.letter),
      explain: `Picture yourself facing the course arrow (${p3(obs)}). A ${ind.flag} flag means you're ${ind.flag === 'FROM' ? 'past the station, on the side the arrow points to' : 'before the station, on the side opposite the arrow'}. The needle ${side} means the course line is to your ${side}, so you're to the ${side === 'left' ? 'right' : 'left'} of it. That's position ${target.letter}.`,
      after: `<div class="drill-pair">${cdiSvg(obs, ind, ident)}${vorMap({ obs, points, highlight: target.letter, ident })}</div>`
    };
  }

  // ---------- Heading indicator & holding
  function hiSvg(hdg) {
    return `<svg viewBox="0 0 160 160" class="drill-svg inst small" role="img" aria-label="Heading indicator showing ${p3(hdg)}">
      ${bezel(80, 80, 76)}${compassCard(80, 80, 66, hdg)}
      <path d="M80,8 l-6,0 l6,10 l6,-10 z" fill="${IC.yellow}"/>${planeTop(80, 82, 1.1)}
      <text x="80" y="156" fill="${IC.dim}" font-size="9" text-anchor="middle">HEADING ${p3(hdg)}</text></svg>`;
  }

  function holdEntry(d, turns) {
    if (turns === 'L') d = n360(-d);
    if (d >= 290 || d <= 110) return 'Direct';
    if (d <= 180) return 'Teardrop';
    return 'Parallel';
  }

  function holdMap({ R0, turns, heading, show, ident }) {
    const F = [150, 150], L = 78, w = 34;
    const dir = b => [Math.sin(rad(b)), -Math.cos(rad(b))];
    const add = (p, v, k) => [p[0] + v[0] * k, p[1] + v[1] * k];
    const inbound = n360(R0 + 180);
    const side = dir(turns === 'R' ? inbound + 90 : inbound - 90);
    const A = add(F, dir(R0), L), F2 = add(F, side, w), A2 = add(A, side, w);
    const sw = turns === 'R' ? 1 : 0;
    const radEnd = add(F, dir(R0), 130);
    const from = add(F, dir(heading + 180), 118);
    const mid = add(F, dir(heading + 180), 70);
    let extra = '';
    if (show) {
      extra += `<path d="M${f1(A[0])},${f1(A[1])} L${F[0]},${F[1]} A${w / 2},${w / 2} 0 0 ${sw} ${f1(F2[0])},${f1(F2[1])} L${f1(A2[0])},${f1(A2[1])} A${w / 2},${w / 2} 0 0 ${sw} ${f1(A[0])},${f1(A[1])}" fill="none" stroke="${IC.green}" stroke-width="3"/>`;
      if (show === 'Teardrop') { const t = add(F, dir(turns === 'R' ? R0 - 30 : R0 + 30), L); extra += `<line x1="${F[0]}" y1="${F[1]}" x2="${f1(t[0])}" y2="${f1(t[1])}" stroke="#e07b00" stroke-width="3" stroke-dasharray="7 5"/>`; }
      if (show === 'Parallel') { const t = add(A, side, -w * 0.7); extra += `<line x1="${F[0]}" y1="${F[1]}" x2="${f1(t[0])}" y2="${f1(t[1])}" stroke="#e07b00" stroke-width="3" stroke-dasharray="7 5"/>`; }
    }
    return `<svg viewBox="0 0 300 300" class="drill-svg chart" role="img" aria-label="Holding pattern diagram">
      ${chartBg(300, 300)}
      <path d="M284,12 l6,16 l-6,-4 l-6,4 z" fill="${CH.ink}"/><text x="284" y="42" font-size="10" text-anchor="middle" fill="${CH.ink}" font-weight="700">N</text>
      <line x1="${F[0]}" y1="${F[1]}" x2="${f1(radEnd[0])}" y2="${f1(radEnd[1])}" stroke="${CH.blue}" stroke-width="1.5" stroke-dasharray="3 3"/>
      <text x="${f1(radEnd[0])}" y="${f1(radEnd[1]) + (radEnd[1] < F[1] ? -4 : 12)}" font-size="11" text-anchor="middle" fill="${CH.blue}" font-weight="700">R-${p3(R0)}</text>
      ${extra}
      <line x1="${f1(from[0])}" y1="${f1(from[1])}" x2="${f1(mid[0])}" y2="${f1(mid[1])}" stroke="${CH.magenta}" stroke-width="2" stroke-dasharray="5 4"/>
      <g transform="translate(${f1(from[0])} ${f1(from[1])}) rotate(${heading})">${planeTop(0, 0, 0.9, CH.magenta)}</g>
      <path d="M${F[0] - 7},${F[1] - 4} L${F[0]},${F[1] - 8} L${F[0] + 7},${F[1] - 4} L${F[0] + 7},${F[1] + 4} L${F[0]},${F[1] + 8} L${F[0] - 7},${F[1] + 4} Z" fill="#fff" stroke="${CH.blue}" stroke-width="2"/>
      <text x="${F[0] + 12}" y="${F[1] - 10}" font-size="11" fill="${CH.blue}" font-weight="700">${ident}</text>
    </svg>`;
  }

  function genHolding() {
    const R0 = R(0, 35) * 10;
    const turns = Math.random() < 0.65 ? 'R' : 'L';
    const inbound = n360(R0 + 180);
    let d, guard = 0;
    do { d = R(0, 71) * 5; guard++; } while (guard < 50 && (() => { const m = turns === 'L' ? n360(-d) : d; return [110, 180, 290].some(b => Math.abs(m - b) < 10); })());
    const heading = n360(inbound + d);
    const entry = holdEntry(d, turns);
    const ident = pick(VORS);
    const dirs = ['north', 'northeast', 'east', 'southeast', 'south', 'southwest', 'west', 'northwest'];
    const hdir = dirs[Math.round(R0 / 45) % 8];
    const offset = p3(turns === 'R' ? R0 - 30 : R0 + 30);
    const how = {
      Direct: `Fly to the fix and turn ${turns === 'R' ? 'right' : 'left'} to the outbound heading (${p3(R0)}). You're already on the holding side or along the inbound course.`,
      Teardrop: `Cross the fix, turn to a heading about 30° off the outbound course toward the holding side (${offset}) for one minute, then turn ${turns === 'R' ? 'right' : 'left'} to intercept the inbound course (${p3(inbound)}).`,
      Parallel: `Cross the fix, turn to the outbound heading (${p3(R0)}) on the non-holding side for one minute, then turn ${turns === 'R' ? 'left' : 'right'} (toward the holding side) more than 180° to intercept the inbound course or return to the fix.`
    }[entry];
    const clr = `<div class="clearance">"Cleared to the ${ident} VOR. Hold ${hdir} of the ${ident} VOR on the ${p3(R0)} radial${turns === 'L' ? ', left turns' : ''}. Expect further clearance at ${String(R(13, 22)).padStart(2, '0')}${pick(['05', '15', '25', '35', '45', '55'])} Zulu."</div>`;
    return {
      visual: `${clr}<div class="drill-pair">${hiSvg(heading)}${holdMap({ R0, turns, heading, ident })}</div>`,
      prompt: `You're flying heading ${p3(heading)} direct to ${ident}. Which entry would you use?`,
      choices: ['Direct', 'Teardrop', 'Parallel'], answer: ['Direct', 'Teardrop', 'Parallel'].indexOf(entry),
      explain: `The inbound course is ${p3(inbound)} with ${turns === 'R' ? 'standard right' : 'left'} turns. Your heading is ${Math.abs(n180(heading - inbound))}° ${n180(heading - inbound) >= 0 ? 'right' : 'left'} of the inbound course, which puts you in the ${entry.toLowerCase()} sector. ${how} (These are the AIM's recommended entries; small deviations near sector lines are acceptable.)`,
      after: `${clr}<div class="drill-pair">${hiSvg(heading)}${holdMap({ R0, turns, heading, show: entry, ident })}</div>`
    };
  }

  // ---------- Sectional chart drills
  function chartFrame(inner, h = 220, label = 'Practice chart, not for navigation') {
    return `<svg viewBox="0 0 320 ${h}" class="drill-svg chart" role="img" aria-label="Sectional chart excerpt">
      <rect width="320" height="${h}" fill="${CH.paper}"/>
      <path d="M0,${h - 40} C60,${h - 60} 90,${h - 20} 150,${h - 35} S260,${h - 70} 320,${h - 50} L320,${h} L0,${h} Z" fill="${CH.water}" opacity=".7"/>
      ${inner}
      <text x="316" y="${h - 6}" font-size="8" text-anchor="end" fill="#7a7466">${label}</text></svg>`;
  }
  const towered = (x, y, c) => `<circle cx="${x}" cy="${y}" r="9" fill="${c}"/><rect x="${x - 2}" y="${y - 7}" width="4" height="14" fill="#fff" transform="rotate(-30 ${x} ${y})"/>`;

  const AIRSPACE = {
    B: { name: 'Class B airspace', draw: () => `<circle cx="160" cy="105" r="80" fill="none" stroke="${CH.blue}" stroke-width="5"/><circle cx="160" cy="105" r="42" fill="none" stroke="${CH.blue}" stroke-width="5"/>${towered(160, 105, CH.blue)}<g font-family="B612, sans-serif" fill="${CH.blue}" font-weight="700" font-size="13" text-anchor="middle"><text x="160" y="40">100</text><line x1="146" y1="44" x2="174" y2="44" stroke="${CH.blue}" stroke-width="2"/><text x="160" y="58">40</text></g>`, why: 'A solid, wide blue line marks Class B. The numbers in the shelf show the ceiling over the floor in hundreds of feet MSL.' },
    C: { name: 'Class C airspace', draw: () => `<circle cx="160" cy="105" r="80" fill="none" stroke="${CH.magenta}" stroke-width="4"/><circle cx="160" cy="105" r="40" fill="none" stroke="${CH.magenta}" stroke-width="4"/>${towered(160, 105, CH.blue)}<g font-family="B612, sans-serif" fill="${CH.magenta}" font-weight="700" font-size="13" text-anchor="middle"><text x="160" y="40">48</text><line x1="148" y1="44" x2="172" y2="44" stroke="${CH.magenta}" stroke-width="2"/><text x="160" y="58">15</text></g>`, why: 'A solid magenta line marks Class C, usually with an inner core and an outer shelf.' },
    D: { name: 'Class D airspace', draw: () => `<circle cx="160" cy="105" r="55" fill="none" stroke="${CH.blue}" stroke-width="2.5" stroke-dasharray="9 6"/>${towered(160, 105, CH.blue)}<rect x="195" y="40" width="34" height="20" fill="none" stroke="${CH.blue}" stroke-dasharray="4 3"/><text x="212" y="55" font-size="13" font-weight="700" text-anchor="middle" fill="${CH.blue}">28</text>`, why: 'A dashed blue line marks Class D. The boxed number is the ceiling in hundreds of feet MSL.' },
    E2: { name: 'Class E starting at the surface', draw: () => `<circle cx="160" cy="105" r="50" fill="none" stroke="${CH.magenta}" stroke-width="2.5" stroke-dasharray="9 6"/><circle cx="160" cy="105" r="9" fill="${CH.magenta}"/>`, why: 'A dashed magenta line marks Class E that begins at the surface, often around non-towered airports with instrument approaches.' },
    E7: { name: 'Class E starting at 700 ft AGL', draw: () => `<defs><radialGradient id="vm${uid}"><stop offset="72%" stop-color="${CH.magenta}" stop-opacity="0"/><stop offset="86%" stop-color="${CH.magenta}" stop-opacity=".45"/><stop offset="100%" stop-color="${CH.magenta}" stop-opacity="0"/></radialGradient></defs><circle cx="160" cy="105" r="85" fill="url(#vm${uid})"/><circle cx="160" cy="105" r="9" fill="${CH.magenta}"/>`, why: 'A fuzzy magenta band (vignette) shows where Class E begins at 700 ft AGL instead of the usual 1,200 ft. Below that, it\'s Class G.' },
    E12: { name: 'Class E starting at 1,200 ft AGL (bordering Class G above)', draw: () => `<defs><linearGradient id="vb${uid}" x1="0" x2="1"><stop offset="0" stop-color="${CH.blue}" stop-opacity="0"/><stop offset=".45" stop-color="${CH.blue}" stop-opacity=".5"/><stop offset=".5" stop-color="${CH.blue}" stop-opacity="0"/></linearGradient></defs><rect x="40" y="20" width="240" height="150" fill="url(#vb${uid})"/><text x="230" y="100" font-size="10" fill="${CH.ink}">Class G</text><text x="60" y="100" font-size="10" fill="${CH.ink}">Class E</text>`, why: 'A fuzzy blue band marks where Class E with a 1,200 ft AGL floor meets Class G that goes higher, like 14,500 ft MSL. On the sharp side, Class G extends up to 14,500 MSL.' }
  };

  function genAirspace() {
    const key = pick(Object.keys(AIRSPACE));
    uid++;
    const a = AIRSPACE[key];
    const { choices, answer } = choiceSet(a.name, Object.values(AIRSPACE).map(x => x.name));
    return { visual: chartFrame(a.draw()), prompt: 'What does this chart symbol show?', choices, answer, explain: a.why };
  }

  function genFloors() {
    const kind = pick(['B', 'C', 'D', 'Dm']);
    let label, correct, wrong, explain, draw;
    if (kind === 'B') {
      const top = pick([80, 90, 100, 120]), bot = pick([20, 30, 40, 50, 60, 70].filter(x => x < top));
      draw = `<circle cx="160" cy="110" r="90" fill="none" stroke="${CH.blue}" stroke-width="5"/>${towered(160, 110, CH.blue)}<g font-family="B612, sans-serif" fill="${CH.blue}" font-weight="700" font-size="15" text-anchor="middle"><text x="160" y="52">${top}</text><line x1="144" y1="57" x2="176" y2="57" stroke="${CH.blue}" stroke-width="2"/><text x="160" y="74">${bot}</text></g>`;
      correct = `${fmt(bot * 100)} to ${fmt(top * 100)} ft MSL`;
      wrong = [`${fmt(bot * 100)} to ${fmt(top * 100)} ft AGL`, `${fmt(top * 100)} to ${fmt(bot * 100)} ft MSL`, `Surface to ${fmt(top * 100)} ft MSL`, `${fmt(bot * 10)} to ${fmt(top * 10)} ft MSL`];
      explain = `In this Class B shelf, the top number is the ceiling (${fmt(top * 100)} MSL) and the bottom is the floor (${fmt(bot * 100)} MSL). Numbers are in hundreds of feet MSL.`;
    } else if (kind === 'C') {
      const top = pick([40, 41, 43, 44, 46, 48, 50]), bot = pick([12, 14, 15, 17, 18, 20, 21]);
      draw = `<circle cx="160" cy="110" r="90" fill="none" stroke="${CH.magenta}" stroke-width="4"/><circle cx="160" cy="110" r="45" fill="none" stroke="${CH.magenta}" stroke-width="4"/>${towered(160, 110, CH.blue)}<g font-family="B612, sans-serif" fill="${CH.magenta}" font-weight="700" font-size="15" text-anchor="middle"><text x="160" y="40">${top}</text><line x1="146" y1="45" x2="174" y2="45" stroke="${CH.magenta}" stroke-width="2"/><text x="160" y="62">${bot}</text></g>`;
      correct = `${fmt(bot * 100)} to ${fmt(top * 100)} ft MSL`;
      wrong = [`${fmt(bot * 100)} to ${fmt(top * 100)} ft AGL`, `Surface to ${fmt(top * 100)} ft MSL`, `${fmt(top * 100)} to ${fmt(bot * 100)} ft MSL`, `${fmt(bot * 10)} to ${fmt(top * 10)} ft MSL`];
      explain = `This label is in the outer shelf of a Class C: floor ${fmt(bot * 100)} MSL, ceiling ${fmt(top * 100)} MSL. The inner core would show "SFC" as the floor.`;
    } else {
      const top = pick([25, 26, 28, 30, 32, 35, 38, 41]);
      const minus = kind === 'Dm';
      draw = `<circle cx="160" cy="110" r="62" fill="none" stroke="${CH.blue}" stroke-width="2.5" stroke-dasharray="9 6"/>${towered(160, 110, CH.blue)}<rect x="200" y="38" width="44" height="24" fill="none" stroke="${CH.blue}" stroke-dasharray="4 3"/><text x="222" y="56" font-size="15" font-weight="700" text-anchor="middle" fill="${CH.blue}">${minus ? '-' : ''}${top}</text>`;
      correct = minus ? `Surface up to but not including ${fmt(top * 100)} ft MSL` : `Surface to ${fmt(top * 100)} ft MSL`;
      wrong = [minus ? `Surface to ${fmt(top * 100)} ft MSL` : `Surface up to but not including ${fmt(top * 100)} ft MSL`, `Surface to ${fmt(top * 100)} ft AGL`, `${fmt(top * 100)} ft MSL and above`, `Surface to ${fmt(top * 10)} ft MSL`];
      explain = minus ? `A minus sign means "up to but not including": usually because Class B or C sits on top. Class D goes from the surface up to, but not including, ${fmt(top * 100)} MSL.` : `The boxed number is the Class D ceiling in hundreds of feet MSL: surface to ${fmt(top * 100)} MSL.`;
    }
    const { choices, answer } = choiceSet(correct, wrong);
    return { visual: chartFrame(draw), prompt: 'Where does this airspace begin and end?', choices, answer, explain };
  }

  const FIELD_NAMES = ['CEDAR RIDGE', 'HARBOR VIEW', 'MILL CREEK', 'SKAGIT FLATS', 'OSPREY POINT', 'BIG FIR', 'RIVERBEND', 'KETTLE VALLEY', 'SALMON BAY', 'TIMBER LAKE'];
  function genAirportData() {
    const isTower = Math.random() < 0.5;
    const partTime = isTower && Math.random() < 0.6;
    const name = pick(FIELD_NAMES);
    const id = pick(['S', 'W', 'O', 'T']) + R(10, 99);
    const elev = R(1, 48) * (Math.random() < 0.5 ? 10 : 37) + R(0, 9);
    const len = pick([24, 28, 31, 34, 39, 42, 50, 55, 61, 70]);
    const twr = `${pick([118, 119, 120, 124, 126])}.${pick(['1', '2', '3', '5', '6', '7', '8', '9'])}`;
    const unicom = pick(['122.7', '122.8', '123.0', '122.725', '122.975']);
    const lighted = Math.random() < 0.7;
    const color = isTower ? CH.blue : CH.magenta;
    const line2 = isTower ? `CT - ${twr}${partTime ? ' ★' : ''} ©` : `${unicom} ©`;
    const line3 = `${elev} ${lighted ? 'L' : ''} ${len}${isTower ? ' ' + unicom : ''}`;
    const draw = `<g transform="translate(70 95)"><circle r="20" fill="${color}"/><rect x="-3" y="-15" width="6" height="30" fill="#fff" transform="rotate(-35)"/><rect x="-3" y="-12" width="6" height="24" fill="#fff" transform="rotate(50)"/><path d="M0,-26 v-6 M0,26 v6 M-26,0 h-6 M26,0 h6" stroke="${color}" stroke-width="3"/></g>
      <g font-family="B612, sans-serif" fill="${color}" font-weight="700"><text x="112" y="70" font-size="15">${name} (${id})</text><text x="112" y="92" font-size="14">${line2}</text><text x="112" y="114" font-size="14">${line3}</text></g>`;
    const q = pick(['elev', 'len', 'ctaf', 'tower', isTower ? 'unicom' : 'elev']);
    let prompt, correct, wrong, explain;
    if (q === 'elev') { prompt = 'What is the field elevation?'; correct = `${fmt(elev)} ft MSL`; wrong = [`${fmt(len * 100)} ft MSL`, `${fmt(elev * 10)} ft MSL`, `${fmt(elev)} ft AGL`, `${fmt(elev + 1000)} ft MSL`]; explain = `The first number on the bottom line is the field elevation in feet MSL: ${fmt(elev)}.`; }
    else if (q === 'len') { prompt = 'How long is the longest runway?'; correct = `${fmt(len * 100)} ft`; wrong = [`${len} ft`, `${fmt(len * 10)} ft`, `${fmt(elev)} ft`, `${fmt(len * 1000)} ft`]; explain = `The runway length is shown in hundreds of feet: ${len} means ${fmt(len * 100)} feet for the longest runway.`; }
    else if (q === 'ctaf') { prompt = isTower ? 'When the tower is closed, which frequency do you use to self-announce?' : 'Which frequency is the CTAF?'; correct = isTower ? `${twr}` : unicom; wrong = [isTower ? unicom : '121.5', '121.5', '122.0', isTower ? '123.45' : '118.0', '120.5']; explain = `The © symbol marks the CTAF. ${isTower ? `Here it's next to the tower frequency, so when the tower is closed you self-announce on ${twr}.` : `On this non-towered airport the CTAF is ${unicom}.`}`; if (isTower && !partTime) { prompt = 'Is the tower open full time or part time?'; correct = 'Full time (no star)'; wrong = ['Part time', 'No tower', 'Only at night']; explain = 'A star (★) after the tower frequency means part-time operation. No star means the tower operates full time; check the Chart Supplement for hours anyway.'; } }
    else if (q === 'tower') { prompt = 'What does this airport\'s color and data block tell you?'; correct = isTower ? (partTime ? 'Towered airport; the tower is part time' : 'Towered airport; the tower is full time') : 'Non-towered airport'; wrong = ['Towered airport; the tower is part time', 'Towered airport; the tower is full time', 'Non-towered airport', 'Private airport, permission required']; explain = `Blue airport symbols have a control tower; magenta ones don't. ${isTower ? (partTime ? 'The ★ after the tower frequency means part-time hours.' : 'No ★ after the tower frequency means it\'s open full time.') : 'This one shows a CTAF (©) instead of a tower frequency.'}`; }
    else { prompt = 'What is the UNICOM frequency?'; correct = unicom; wrong = [twr, '121.5', '122.0', '123.45', '120.5']; explain = `The last number on the bottom line is UNICOM: ${unicom}.`; }
    const { choices, answer } = choiceSet(correct, wrong);
    return { visual: chartFrame(draw, 190), prompt, choices, answer, explain: explain + ' "L" means runway lighting (sunset to sunrise).' };
  }

  function genObstacle() {
    const useMef = Math.random() < 0.35;
    if (useMef) {
      const big = R(2, 12), small = R(0, 9);
      const val = big * 1000 + small * 100;
      const draw = `<line x1="0" y1="0" x2="320" y2="0" stroke="#bdb6a3"/><line x1="160" y1="0" x2="160" y2="220" stroke="#bdb6a3" stroke-dasharray="2 4"/><text x="80" y="120" font-size="54" font-weight="700" fill="${CH.blue}" font-family="B612, sans-serif">${big}</text><text x="${big >= 10 ? 142 : 116}" y="96" font-size="30" font-weight="700" fill="${CH.blue}" font-family="B612, sans-serif">${small}</text>`;
      const { choices, answer } = choiceSet(`${fmt(val)} ft MSL: clears the highest terrain and obstacles in this quadrangle`, [`${fmt(val)} ft AGL: minimum altitude for VFR flight`, `${big}${small} ft MSL: highest obstacle`, `${fmt(val)} ft MSL: the floor of Class E airspace`, `${fmt(val * 10)} ft MSL: maximum altitude`]);
      return { visual: chartFrame(draw), prompt: 'What does this large blue number in the grid tell you?', choices, answer, explain: `It's a Maximum Elevation Figure (MEF): ${fmt(val)} ft MSL. It's based on the highest known feature in that latitude/longitude quadrangle, plus a buffer. It's a planning tool, not an assigned altitude.` };
    }
    const agl = R(2, 18) * 50 + R(0, 49);
    const base = R(1, 50) * 50 + R(0, 49);
    const msl = base + agl;
    const tall = agl >= 1000;
    const sym = tall ? `<path d="M140,140 L160,70 L180,140" fill="none" stroke="${CH.blue}" stroke-width="3"/><path d="M152,98 l8,-18 l8,18" fill="none" stroke="${CH.blue}" stroke-width="2"/><circle cx="160" cy="140" r="3" fill="${CH.blue}"/>` : `<path d="M145,140 L160,85 L175,140" fill="none" stroke="${CH.blue}" stroke-width="3"/><circle cx="160" cy="140" r="3" fill="${CH.blue}"/>`;
    const draw = `${sym}<g font-family="B612, sans-serif" fill="${CH.blue}" font-weight="700" text-anchor="middle"><text x="160" y="40" font-size="18">${msl}</text><text x="160" y="62" font-size="15">(${agl})</text></g>`;
    const askAgl = Math.random() < 0.5;
    const { choices, answer } = askAgl
      ? choiceSet(`${fmt(agl)} ft above the ground`, [`${fmt(msl)} ft above the ground`, `${fmt(msl - agl)} ft above the ground`, `${fmt(agl)} ft MSL`])
      : choiceSet(`${fmt(msl)} ft MSL`, [`${fmt(agl)} ft MSL`, `${fmt(msl + agl)} ft MSL`, `${fmt(msl)} ft AGL`]);
    return { visual: chartFrame(draw), prompt: askAgl ? 'How tall is this obstacle above the ground?' : 'What is the elevation of the top of this obstacle?', choices, answer, explain: `The top number is the obstacle's top in feet MSL (${fmt(msl)}). The number in parentheses is its height above ground level (${fmt(agl)}).${tall ? ' The double-peak symbol is used for obstacles 1,000 ft AGL or taller.' : ''} Over congested areas you need 1,000 ft above the highest obstacle within 2,000 ft.` };
  }

  // ---------- Airport signs & markings
  // Airfield signs as they look on the field: a lit panel in a dark housing on frangible legs, at the taxiway edge.
  function signSvg(parts, w = 220, h = 70) {
    const W2 = w + 40, H2 = h + 70;
    // fit the housing to the sign faces
    const faces = [...parts.matchAll(/<rect x="(\d+)" y="8" width="(\d+)"/g)].map(m => [Number(m[1]), Number(m[1]) + Number(m[2])]);
    const fx0 = faces.length ? Math.min(...faces.map(f => f[0])) : 0, fx1 = faces.length ? Math.max(...faces.map(f => f[1])) : w;
    const hx = 20 + fx0 - 5, hw = fx1 - fx0 + 10;
    return `<svg viewBox="0 0 ${W2} ${H2}" class="drill-svg sign" role="img" aria-label="Airport sign">
      <defs><linearGradient id="sky${++uid}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9cc3e6"/><stop offset="1" stop-color="#dbe9f3"/></linearGradient></defs>
      <rect width="${W2}" height="${H2}" fill="url(#sky${uid})"/>
      <rect y="${h + 30}" width="${W2}" height="${H2 - h - 30}" fill="#6f9a4a"/><rect y="${h + 52}" width="${W2}" height="${H2 - h - 52}" fill="#55595f"/>
      <rect x="${hx + hw * 0.2}" y="${h + 10}" width="5" height="30" fill="#b8bcc2"/><rect x="${hx + hw * 0.8 - 5}" y="${h + 10}" width="5" height="30" fill="#b8bcc2"/>
      <ellipse cx="${hx + hw / 2}" cy="${h + 41}" rx="${hw / 2 + 6}" ry="4" fill="#000" opacity=".18"/>
      <rect x="${hx}" y="9" width="${hw}" height="${h - 3}" rx="3" fill="#2b2e33"/>
      <g transform="translate(20 6)">${parts}</g>
    </svg>`;
  }
  const panel = (x, w, bg, fg, txt, border) => `<rect x="${x}" y="8" width="${w}" height="54" fill="${bg}"/>${border ? `<rect x="${x + 4}" y="12" width="${w - 8}" height="46" fill="none" stroke="${border}" stroke-width="3"/>` : ''}<text x="${x + w / 2}" y="46" font-size="30" font-weight="700" text-anchor="middle" fill="${fg}" font-family="'Helvetica Neue', Arial, Helvetica, sans-serif" letter-spacing="1">${txt}</text>`;

  function genSign() {
    const rwy = R(1, 18), rwy2 = rwy + 18;
    const tw = pick(['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'K']);
    const tw2 = pick(['A', 'B', 'C', 'D', 'E', 'F'].filter(x => x !== tw));
    const arrow = pick(['←', '→']);
    const types = [
      { k: 'hold', name: 'Runway holding position sign: hold short of the runway unless cleared', svg: signSvg(panel(20, 180, '#c62828', '#fff', `${rwy}-${rwy2}`, '#fff')), why: `Mandatory signs are red with white text. "${rwy}-${rwy2}" means you're at the holding position for runway ${rwy}-${rwy2}. Don't cross without a clearance.` },
      { k: 'loc', name: `Location sign: you are on taxiway ${tw}`, svg: signSvg(panel(70, 80, '#111', '#f5c542', tw, '#f5c542')), why: 'Black with yellow text and a yellow border is a location sign. It tells you which taxiway or runway you\'re on.' },
      { k: 'dir', name: `Direction sign: taxiway ${tw2} is ${arrow === '←' ? 'to the left' : 'to the right'}`, svg: signSvg(panel(50, 120, '#f5c542', '#111', arrow === '←' ? `← ${tw2}` : `${tw2} →`)), why: 'Yellow with black text and an arrow is a direction sign. It shows which way to turn to reach the named taxiway.' },
      { k: 'dist', name: `Runway distance remaining: about ${R(2, 7)},000 ft left`, svg: null, why: '' },
      { k: 'noentry', name: 'No entry: aircraft may not enter this area', svg: signSvg(`<rect x="70" y="8" width="80" height="54" fill="#c62828"/><circle cx="110" cy="35" r="20" fill="none" stroke="#fff" stroke-width="6"/><rect x="92" y="31" width="36" height="8" fill="#fff"/>`), why: 'A red sign with a white circle and bar means no entry for aircraft, often at one-way taxiways or roads.' },
      { k: 'ils', name: 'ILS critical area holding position sign: hold here when instructed', svg: signSvg(panel(60, 100, '#c62828', '#fff', 'ILS', '#fff')), why: 'Red "ILS" marks where to hold so you don\'t interfere with the ILS signal, when ATC tells you to (usually in low weather).' },
      { k: 'rloc', name: `Runway location sign: you are on runway ${rwy}`, svg: signSvg(panel(70, 80, '#111', '#f5c542', String(rwy), '#f5c542')), why: 'Black with a yellow number and border is a location sign. A runway number means you\'re on that runway.' }
    ];
    const d = types.find(t => t.k === 'dist');
    const n = Number(d.name.match(/about (\d)/)[1]);
    d.svg = signSvg(panel(80, 60, '#111', '#fff', String(n)));
    d.why = `A black sign with a white number shows runway distance remaining in thousands of feet: ${n} means about ${n},000 feet left.`;
    const t = pick(types);
    const { choices, answer } = choiceSet(t.name, types.filter(x => x !== t).map(x => x.name));
    return { visual: t.svg, prompt: 'What does this sign mean?', choices, answer, explain: t.why };
  }

  function genMarking() {
    const solidNear = Math.random() < 0.5;
    const TX = 120, TW = 80; // taxiway
    const line = (y, solid) => solid ? `<rect x="${TX}" y="${y}" width="${TW}" height="4" fill="#f2c230"/>` : [0, 1, 2, 3].map(i => `<rect x="${TX + 2 + i * 20}" y="${y}" width="12" height="4" fill="#f2c230"/>`).join('');
    const ys = [100, 108, 118, 126];
    const lines = solidNear ? [line(ys[0], false), line(ys[1], false), line(ys[2], true), line(ys[3], true)] : [line(ys[0], true), line(ys[1], true), line(ys[2], false), line(ys[3], false)];
    let rwyDash = '';
    for (let x = 4; x < 320; x += 40) rwyDash += `<rect x="${x}" y="47" width="22" height="3" fill="#fff"/>`;
    const svg = `<svg viewBox="0 0 320 230" class="drill-svg" role="img" aria-label="Runway holding position markings seen from above">
      <rect width="320" height="230" fill="#6f9a4a"/>
      <rect x="0" y="14" width="320" height="72" fill="#4c5056"/><rect x="0" y="18" width="320" height="2" fill="#fff"/><rect x="0" y="80" width="320" height="2" fill="#fff"/>${rwyDash}
      <text x="312" y="40" font-size="10" fill="#fff" font-weight="700" font-family="Arial, sans-serif" opacity=".85" text-anchor="end">RUNWAY 16-34</text>
      <path d="M${TX - 30},86 Q${TX},88 ${TX},116 L${TX},230 L${TX + TW},230 L${TX + TW},116 Q${TX + TW},88 ${TX + TW + 30},86 Z" fill="#55595f"/>
      <rect x="${TX - 2}" y="112" width="2" height="118" fill="#f2c230"/><rect x="${TX - 6}" y="112" width="2" height="118" fill="#f2c230"/>
      <rect x="${TX + TW}" y="112" width="2" height="118" fill="#f2c230"/><rect x="${TX + TW + 4}" y="112" width="2" height="118" fill="#f2c230"/>
      <rect x="${TX + TW / 2 - 1.5}" y="86" width="3" height="144" fill="#f2c230"/>
      ${lines.join('')}
      <rect x="${TX + TW + 12}" y="136" width="42" height="18" fill="#2b2e33"/><rect x="${TX + TW + 14}" y="138" width="38" height="14" fill="#c62828"/><text x="${TX + TW + 33}" y="149" font-size="10" fill="#fff" text-anchor="middle" font-weight="700" font-family="Arial, sans-serif">16-34</text>
      ${planeTop(TX + TW / 2, 196, 1.15, '#fff')}
      <rect x="6" y="204" width="98" height="20" rx="4" fill="#000" opacity=".45"/><text x="55" y="218" font-size="10" fill="#fff" text-anchor="middle" font-weight="700" font-family="Arial, sans-serif">You, taxiing north ↑</text>
    </svg>`;
    const correct = solidNear ? 'Hold short: stop before these lines until cleared onto or across the runway' : 'You\'re on the runway side: you\'re exiting and these lines aren\'t a stop for you';
    return {
      visual: svg,
      prompt: 'You\'re taxiing toward the runway from the bottom of the picture. What do these markings mean for you?',
      choices: shuffle([correct, solidNear ? 'You\'re on the runway side: you\'re exiting and these lines aren\'t a stop for you' : 'Hold short: stop before these lines until cleared onto or across the runway', 'They mark an ILS critical area', 'They mark the edge of the taxiway']).slice(0, 4),
      answer: null, correct,
      explain: 'Runway holding position markings are two solid and two dashed yellow lines. If the solid lines are on your side, you must stop and hold short. The dashed side faces the runway: an aircraft exiting the runway is clear once it\'s fully across them.'
    };
  }

  // ---------- Light gun signals
  const LIGHTS = {
    air: { 'steady-green': 'Cleared to land', 'flashing-green': 'Return for landing (to be followed by steady green)', 'steady-red': 'Give way to other aircraft and continue circling', 'flashing-red': 'Airport unsafe, do not land', 'alternating': 'Exercise extreme caution' },
    ground: { 'steady-green': 'Cleared for takeoff', 'flashing-green': 'Cleared to taxi', 'steady-red': 'Stop', 'flashing-red': 'Taxi clear of the runway in use', 'flashing-white': 'Return to starting point on airport', 'alternating': 'Exercise extreme caution' }
  };
  function genLightGun() {
    const where = Math.random() < 0.5 ? 'air' : 'ground';
    const sig = pick(Object.keys(LIGHTS[where]));
    const color = sig.includes('green') ? '#43e05a' : sig.includes('red') ? '#ff3b30' : '#ffffff';
    const anim = sig.startsWith('flashing') ? `<animate attributeName="opacity" values="1;1;0.08;0.08" dur="1s" repeatCount="indefinite"/>` : sig === 'alternating' ? `<animate attributeName="fill" values="#ff3b30;#43e05a" dur="1.2s" calcMode="discrete" repeatCount="indefinite"/>` : '';
    const label = sig.replace('-', ' ');
    const c0 = sig === 'alternating' ? '#ff3b30' : color;
    const gid = 'lg' + (++uid);
    const svg = `<svg viewBox="0 0 320 210" class="drill-svg" role="img" aria-label="Light gun signal: ${label}">
      <defs>
        <linearGradient id="${gid}s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0a1428"/><stop offset=".7" stop-color="#22355c"/><stop offset="1" stop-color="#3d4e72"/></linearGradient>
        <linearGradient id="${gid}b" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${c0}" stop-opacity=".9">${anim.replace('opacity', 'stop-opacity').replace('fill', 'stop-color')}</stop><stop offset="1" stop-color="${c0}" stop-opacity="0"/></linearGradient>
        <filter id="${gid}g" x="-1" y="-1" width="3" height="3"><feGaussianBlur stdDeviation="5"/></filter>
      </defs>
      <rect width="320" height="210" fill="url(#${gid}s)"/>
      ${[[30, 20], [90, 40], [150, 14], [280, 30], [240, 55], [200, 22]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r=".9" fill="#fff" opacity=".7"/>`).join('')}
      <rect y="168" width="320" height="42" fill="#1b2619"/><rect y="176" width="320" height="10" fill="#2f3338"/>
      <path d="M58,168 L64,92 L88,92 L94,168 Z" fill="#3a4150"/><rect x="66" y="110" width="20" height="3" fill="#59627a"/><rect x="66" y="130" width="20" height="3" fill="#59627a"/>
      <path d="M48,92 L104,92 L98,70 L54,70 Z" fill="#9fc3ff" opacity=".55"/><path d="M48,92 L104,92 L98,70 L54,70 Z" fill="none" stroke="#2b3140" stroke-width="2"/>
      <rect x="50" y="62" width="52" height="9" fill="#2b3140"/><line x1="76" y1="62" x2="76" y2="46" stroke="#2b3140" stroke-width="2"/><circle cx="76" cy="45" r="2" fill="#ff3b30"/>
      <path d="M100,80 L${where === 'air' ? '235,52 L235,96' : '238,162 L216,176'} Z" fill="url(#${gid}b)" opacity=".5"/>
      <circle cx="100" cy="80" r="7" fill="${c0}" filter="url(#${gid}g)">${anim}</circle><circle cx="100" cy="80" r="3.5" fill="#fff">${anim.includes('opacity') ? anim : ''}</circle>
      ${where === 'air' ? `<g transform="translate(248 72) rotate(-100)">${planeTop(0, 0, 1.1, '#e8eef8')}</g>` : `<g transform="translate(236 170) rotate(-90)">${planeTop(0, 0, 0.9, '#e8eef8')}</g>`}
      <rect x="0" y="190" width="320" height="20" fill="#000" opacity=".35"/>
      <text x="160" y="204" font-size="11" fill="#fff" text-anchor="middle" font-weight="700" font-family="Arial, sans-serif">${where === 'air' ? 'You are in the air' : 'You are on the ground'} · signal: ${label}</text></svg>`;
    const correct = LIGHTS[where][sig];
    const { choices, answer } = choiceSet(correct, Object.values(LIGHTS[where]).concat(Object.values(LIGHTS[where === 'air' ? 'ground' : 'air'])));
    return { visual: svg, prompt: `The tower shines a ${label} light at you. What does it mean?`, choices, answer, explain: `${where === 'air' ? 'In the air' : 'On the ground'}, ${label} means: ${correct}. Acknowledge in the air by rocking your wings (day) or flashing your landing or nav lights (night); on the ground, move your ailerons or rudder (day) or flash your lights (night).` };
  }

  // ---------- Six-pack instrument failures
  function asi(cx, cy, ias) {
    const a = v => Math.min(330, v * 1.6);
    let s = bezel(cx, cy);
    s += `<path d="${arcPath(cx, cy, 60, a(40), a(85))}" stroke="#fff" stroke-width="6" fill="none"/><path d="${arcPath(cx, cy, 54, a(48), a(129))}" stroke="${IC.green}" stroke-width="6" fill="none"/><path d="${arcPath(cx, cy, 54, a(129), a(163))}" stroke="${IC.yellow}" stroke-width="6" fill="none"/>`;
    const [rx1, ry1] = pt(cx, cy, 50, a(163)), [rx2, ry2] = pt(cx, cy, 64, a(163));
    s += `<line x1="${f1(rx1)}" y1="${f1(ry1)}" x2="${f1(rx2)}" y2="${f1(ry2)}" stroke="${IC.red}" stroke-width="3"/>`;
    for (let v = 40; v <= 200; v += 20) { const [x, y] = pt(cx, cy, 38, a(v)); s += `<text x="${f1(x)}" y="${f1(y) + 4}" fill="#fff" font-size="10" text-anchor="middle">${v}</text>`; }
    const [nx, ny] = pt(cx, cy, 56, a(Math.max(0, ias)));
    s += `<line x1="${cx}" y1="${cy}" x2="${f1(nx)}" y2="${f1(ny)}" stroke="#fff" stroke-width="3" stroke-linecap="round"/><circle cx="${cx}" cy="${cy}" r="4" fill="#666"/><text x="${cx}" y="${cy + 22}" fill="${IC.dim}" font-size="8" text-anchor="middle">KNOTS</text>`;
    return s;
  }
  function ai(cx, cy, pitch, bank) {
    const id = 'ai' + (uid++);
    return `${bezel(cx, cy)}<defs><clipPath id="${id}"><circle cx="${cx}" cy="${cy}" r="62"/></clipPath></defs>
      <g clip-path="url(#${id})"><g transform="translate(${cx} ${cy}) rotate(${-bank})"><g transform="translate(0 ${pitch * 3})">
        <rect x="-150" y="-300" width="300" height="300" fill="${IC.sky}"/><rect x="-150" y="0" width="300" height="300" fill="${IC.ground}"/><line x1="-150" y1="0" x2="150" y2="0" stroke="#fff" stroke-width="2"/>
        ${[5, 10, 15, 20].map(p => `<line x1="${p % 10 ? -8 : -16}" y1="${-p * 3}" x2="${p % 10 ? 8 : 16}" y2="${-p * 3}" stroke="#fff" stroke-width="1.5"/><line x1="${p % 10 ? -8 : -16}" y1="${p * 3}" x2="${p % 10 ? 8 : 16}" y2="${p * 3}" stroke="#fff" stroke-width="1.5"/>`).join('')}
      </g><path d="M0,-58 l-6,10 h12 z" fill="#fff"/></g></g>
      ${[-60, -30, -20, -10, 10, 20, 30, 60].map(b => `<line x1="${cx}" y1="${cy - 66}" x2="${cx}" y2="${cy - (Math.abs(b) % 30 ? 60 : 56)}" stroke="#fff" stroke-width="2" transform="rotate(${b} ${cx} ${cy})"/>`).join('')}
      <path d="M${cx},${cy - 68} l-5,-0 l5,8 l5,-8 z" fill="${IC.yellow}"/>
      <path d="M${cx - 34},${cy} h22 l6,6 l6,-6 h22" stroke="${IC.yellow}" stroke-width="4" fill="none"/><circle cx="${cx}" cy="${cy}" r="3" fill="${IC.yellow}"/>`;
  }
  function alt(cx, cy, ft) {
    let s = bezel(cx, cy);
    for (let i = 0; i < 50; i++) s += `<line x1="${cx}" y1="${cy - 66}" x2="${cx}" y2="${cy - (i % 5 ? 61 : 56)}" stroke="#fff" stroke-width="${i % 5 ? 1 : 2}" transform="rotate(${i * 7.2} ${cx} ${cy})"/>`;
    for (let i = 0; i < 10; i++) { const [x, y] = pt(cx, cy, 46, i * 36); s += `<text x="${f1(x)}" y="${f1(y) + 5}" fill="#fff" font-size="13" font-weight="700" text-anchor="middle">${i}</text>`; }
    const hund = (ft % 1000) / 1000 * 360, thou = (ft % 10000) / 10000 * 360;
    const [hx, hy] = pt(cx, cy, 58, hund), [tx, ty] = pt(cx, cy, 34, thou);
    s += `<rect x="${cx + 18}" y="${cy - 8}" width="32" height="16" fill="#222" stroke="#555"/><text x="${cx + 34}" y="${cy + 4}" fill="#fff" font-size="9" text-anchor="middle">29.92</text>`;
    s += `<line x1="${cx}" y1="${cy}" x2="${f1(tx)}" y2="${f1(ty)}" stroke="#fff" stroke-width="6" stroke-linecap="round"/><line x1="${cx}" y1="${cy}" x2="${f1(hx)}" y2="${f1(hy)}" stroke="#fff" stroke-width="3" stroke-linecap="round"/><circle cx="${cx}" cy="${cy}" r="4" fill="#666"/><text x="${cx}" y="${cy + 26}" fill="${IC.dim}" font-size="8" text-anchor="middle">${fmt(Math.round(ft))} FT</text>`;
    return s;
  }
  function tc(cx, cy, turn, off) {
    return `${bezel(cx, cy)}<text x="${cx - 46}" y="${cy + 30}" fill="#fff" font-size="11" font-weight="700">L</text><text x="${cx + 40}" y="${cy + 30}" fill="#fff" font-size="11" font-weight="700">R</text>
      ${[-20, 0, 20].map(b => `<line x1="${cx - 56}" y1="${cy}" x2="${cx - 46}" y2="${cy}" stroke="#fff" stroke-width="3" transform="rotate(${b} ${cx} ${cy})"/><line x1="${cx + 46}" y1="${cy}" x2="${cx + 56}" y2="${cy}" stroke="#fff" stroke-width="3" transform="rotate(${b} ${cx} ${cy})"/>`).join('')}
      <g transform="rotate(${turn * 20} ${cx} ${cy})"><path d="M${cx - 44},${cy} h34 M${cx + 10},${cy} h34" stroke="#fff" stroke-width="5" stroke-linecap="round"/><circle cx="${cx}" cy="${cy}" r="8" fill="#fff"/><line x1="${cx}" y1="${cy - 8}" x2="${cx}" y2="${cy - 18}" stroke="#fff" stroke-width="3"/></g>
      <rect x="${cx - 30}" y="${cy + 34}" width="60" height="12" rx="6" fill="#ddd"/><line x1="${cx - 7}" y1="${cy + 34}" x2="${cx - 7}" y2="${cy + 46}" stroke="#222"/><line x1="${cx + 7}" y1="${cy + 34}" x2="${cx + 7}" y2="${cy + 46}" stroke="#222"/><circle cx="${cx}" cy="${cy + 40}" r="5" fill="#111"/>
      <text x="${cx}" y="${cy - 30}" fill="${IC.dim}" font-size="7" text-anchor="middle">D.C. ELEC · 2 MIN</text>
      ${off ? `<rect x="${cx + 14}" y="${cy - 26}" width="34" height="16" fill="${IC.red}" transform="rotate(-20 ${cx + 30} ${cy - 18})"/><text x="${cx + 31}" y="${cy - 14}" fill="#fff" font-size="10" font-weight="800" text-anchor="middle" transform="rotate(-20 ${cx + 30} ${cy - 18})">OFF</text>` : ''}`;
  }
  function hi(cx, cy, hdg) { return `${bezel(cx, cy)}<g>${compassCard(cx, cy, 64, hdg)}</g><path d="M${cx},${cy - 70} l-5,0 l5,8 l5,-8 z" fill="${IC.yellow}"/>${planeTop(cx, cy + 2, 1)}`; }
  function vsi(cx, cy, fpm) {
    let s = bezel(cx, cy);
    const a = v => 270 + Math.max(-2000, Math.min(2000, v)) * 0.078;
    [-20, -15, -10, -5, 0, 5, 10, 15, 20].forEach(v => {
      s += `<line x1="${cx}" y1="${cy - 66}" x2="${cx}" y2="${cy - 56}" stroke="#fff" stroke-width="2" transform="rotate(${a(v * 100)} ${cx} ${cy})"/>`;
      const [x, y] = pt(cx, cy, 44, a(v * 100)); s += `<text x="${f1(x)}" y="${f1(y) + 4}" fill="#fff" font-size="11" text-anchor="middle">${Math.abs(v)}</text>`;
    });
    const [nx, ny] = pt(cx, cy, 58, a(fpm));
    s += `<text x="${cx + 8}" y="${cy - 18}" fill="${IC.dim}" font-size="8">UP</text><text x="${cx + 8}" y="${cy + 24}" fill="${IC.dim}" font-size="8">DOWN</text><text x="${cx + 10}" y="${cy + 4}" fill="${IC.dim}" font-size="6">100 FT/MIN</text>`;
    s += `<line x1="${cx}" y1="${cy}" x2="${f1(nx)}" y2="${f1(ny)}" stroke="#fff" stroke-width="3" stroke-linecap="round"/><circle cx="${cx}" cy="${cy}" r="4" fill="#666"/>`;
    return s;
  }
  function sixPack(v) {
    return `<svg viewBox="0 0 480 330" class="drill-svg inst six" role="img" aria-label="Six-pack flight instruments">
      <rect width="480" height="330" rx="14" fill="#1a1d23"/>
      ${asi(80, 82, v.ias)}${ai(240, 82, v.pitch, v.bank)}${alt(400, 82, v.alt)}
      ${tc(80, 246, v.turn, v.tcOff)}${hi(240, 246, v.hdg)}${vsi(400, 246, v.vsi)}
    </svg>`;
  }

  const SIX = [
    { k: 'static', name: 'Static port blocked', make: () => { const a = R(3, 7) * 1000 + 500; return { ctx: `You've been climbing in cloud with full power and a climb attitude for two minutes. The altimeter hasn't moved from ${fmt(a)} ft and the airspeed seems low.`, v: { ias: R(55, 62), pitch: 8, bank: 0, alt: a, turn: 0, hdg: R(0, 35) * 10, vsi: 0 } }; }, why: 'A blocked static port freezes the altimeter and zeroes the VSI. The airspeed still works but reads low in a climb (and high in a descent). Open the alternate static source.' },
    { k: 'pitot', name: 'Pitot tube blocked (ram air inlet and drain hole)', make: () => { const a = R(3, 6) * 1000 + R(0, 9) * 100; return { ctx: `You're descending with power reduced and the nose down, flying through visible moisture near freezing. The airspeed has been decreasing steadily as you descend, even though the nose is low.`, v: { ias: R(60, 70), pitch: -5, bank: 0, alt: a, turn: 0, hdg: R(0, 35) * 10, vsi: -700 } }; }, why: 'With both the pitot inlet and drain blocked, the airspeed indicator acts like an altimeter: it decreases as you descend and increases as you climb. The altimeter and VSI are fine. Turn on pitot heat.' },
    { k: 'pitot-inlet', name: 'Pitot inlet blocked (drain hole open)', make: () => ({ ctx: 'Cruising level in light rain near freezing, the airspeed indicator slowly drops to zero over about a minute. Power, attitude, altitude, and vertical speed are all unchanged.', v: { ias: 0, pitch: 0, bank: 0, alt: R(4, 8) * 1000 + 500, turn: 0, hdg: R(0, 35) * 10, vsi: 0 } }), why: 'If only the ram air inlet is blocked and the drain hole is open, pressure leaks out and the airspeed drops to zero. Turn on pitot heat and fly by known pitch and power settings.' },
    { k: 'vacuum', name: 'Vacuum system failure', make: () => { const b = pick([-1, 1]) * R(18, 28); return { ctx: 'In cloud, you notice the attitude indicator showing a bank, but the turn coordinator shows wings level, the altimeter and VSI are steady, and the compass isn\'t moving. The suction gauge reads low.', v: { ias: R(100, 110), pitch: R(-3, 3), bank: b, alt: R(5, 9) * 1000, turn: 0, hdg: R(0, 35) * 10, vsi: 0 } }; }, why: 'The attitude and heading indicators are vacuum-driven; the turn coordinator is electric. When the AI disagrees with the turn coordinator, altimeter, and VSI (and suction is low), the vacuum system has failed. Cover the failed instruments and fly partial panel.' },
    { k: 'elec', name: 'Electrical failure', make: () => ({ ctx: 'The low-voltage light is on and the ammeter shows a discharge. A red flag has appeared on one instrument.', v: { ias: R(100, 110), pitch: 0, bank: 0, alt: R(4, 9) * 1000, turn: 0, hdg: R(0, 35) * 10, vsi: 0, tcOff: true } }), why: 'The turn coordinator is electric. Its OFF flag, plus the low-voltage light and ammeter discharge, point to an electrical (alternator) failure. Shed load and land as soon as practical.' },
    { k: 'nose-low', name: 'Nothing failed: nose-low unusual attitude', make: () => { const d = pick([-1, 1]); return { ctx: 'You looked down at a chart in turbulent cloud. When you look up, the instruments show this. They all agree with each other.', v: { ias: R(145, 160), pitch: -12, bank: d * R(35, 45), alt: R(4, 8) * 1000 + R(0, 9) * 100, turn: d * 1.2, hdg: R(0, 35) * 10, vsi: -1600 } }; }, why: 'Airspeed high, altitude dropping, VSI pegged down, banked: a nose-low spiral. Recover: reduce power, level the wings, then gently raise the nose to level flight.' },
    { k: 'nose-high', name: 'Nothing failed: nose-high unusual attitude', make: () => { const d = pick([-1, 1]); return { ctx: 'After a distraction in cloud, the instruments show this. They all agree with each other.', v: { ias: R(55, 62), pitch: 15, bank: d * R(15, 25), alt: R(4, 8) * 1000 + R(0, 9) * 100, turn: d * 0.6, hdg: R(0, 35) * 10, vsi: 1200 } }; }, why: 'Airspeed low and decreasing with a climb: a nose-high attitude near a stall. Recover: add power, lower the nose, and level the wings (in that order is common; follow your training).' }
  ];
  function genSixPack() {
    const s = pick(SIX), m = s.make();
    const { choices, answer } = choiceSet(s.name, SIX.map(x => x.name));
    return { visual: `<p class="drill-ctx">${m.ctx}</p>${sixPack(m.v)}`, prompt: 'What\'s going on?', choices, answer, explain: s.why };
  }

  // ---------- Practice approach plate
  const FIXES = ['BOWEN', 'KEELR', 'ALDER', 'MOSSY', 'CEDRA', 'FERNY', 'SALMN', 'ORCAS', 'RAINR', 'TIDES', 'OSPRY', 'HEMLK'];
  function genPlate() {
    const rwy = R(1, 36);
    const crs = n360(rwy * 10 + R(-4, 4));
    const tdze = R(2, 90) * 10 + R(0, 9);
    const faf = Math.ceil((tdze + R(15, 22) * 100) / 100) * 100;
    const da = tdze + 200;
    const mda = Math.ceil((tdze + R(40, 55) * 10 * 10 / 10) / 20) * 20 + 100;
    const circ = Math.ceil((mda + R(10, 30) * 10) / 20) * 20;
    const rvr = pick(['1800', '2400']);
    const freq = `${R(108, 111)}.${pick([1, 3, 5, 7, 9])}`;
    const [fFix, iFix, mFix] = shuffle(FIXES);
    const msa = r100(tdze + R(30, 55) * 100);
    const ma1 = r100(tdze + R(8, 14) * 100);
    const ma2 = r100(faf + R(5, 15) * 100);
    const turn = pick(['right', 'left']);
    const dist = pick([4.6, 5.1, 5.4, 5.8, 6.2]);
    const W = 400;
    // plan view geometry
    const cxR = 200, cyR = 70;
    const dv = (b, k) => [Math.sin(rad(b)) * k, -Math.cos(rad(b)) * k];
    const back = n360(crs + 180);
    const [fx, fy] = dv(back, 70), [ix, iy] = dv(back, 120);
    const plan = `<rect x="10" y="40" width="${W - 20}" height="230" fill="#fff" stroke="#222"/>
      <g transform="translate(${cxR} ${cyR + 90})">
        <line x1="${f1(ix)}" y1="${f1(iy)}" x2="0" y2="0" stroke="#111" stroke-width="2"/>
        <path d="M0,0 L${f1(dv(back - 3, 70)[0])},${f1(dv(back - 3, 70)[1])} L${f1(dv(back + 3, 70)[0])},${f1(dv(back + 3, 70)[1])} Z" fill="#111" opacity=".15"/>
        <rect x="-3" y="-14" width="6" height="28" fill="#111" transform="rotate(${crs})"/>
        <g transform="translate(${f1(fx)} ${f1(fy)})"><path d="M0,-8 L8,6 L-8,6 Z" fill="#111"/><text x="12" y="-6" font-size="12" font-weight="700">${fFix}</text><text x="12" y="8" font-size="9">FAF</text></g>
        <g transform="translate(${f1(ix)} ${f1(iy)})"><path d="M0,-8 L8,6 L-8,6 Z" fill="none" stroke="#111" stroke-width="2"/><text x="12" y="-4" font-size="12" font-weight="700">${iFix}</text><text x="12" y="10" font-size="9">IAF</text></g>
        <text x="${f1(dv(back, 40)[0]) + 12}" y="${f1(dv(back, 40)[1])}" font-size="12" font-weight="700">${p3(crs)}°</text>
      </g>
      <text x="20" y="62" font-size="11" font-weight="700">LOC I-PRX ${freq}</text>
      <circle cx="${W - 60}" cy="90" r="34" fill="none" stroke="#111"/><text x="${W - 60}" y="86" font-size="9" text-anchor="middle">MSA 25 NM</text><text x="${W - 60}" y="102" font-size="13" font-weight="700" text-anchor="middle">${fmt(msa)}</text>`;
    const prof = `<rect x="10" y="278" width="${W - 20}" height="120" fill="#fff" stroke="#222"/>
      <line x1="40" y1="300" x2="350" y2="380" stroke="#111" stroke-width="2"/><line x1="20" y1="300" x2="40" y2="300" stroke="#111" stroke-width="2"/>
      <rect x="350" y="378" width="30" height="5" fill="#111"/>
      <path d="M40,300 l-6,-10 h12 z" fill="#111"/><text x="48" y="296" font-size="11" font-weight="700">${fFix}</text>
      <text x="30" y="330" font-size="12" font-weight="700">GS ${fmt(faf)}</text>
      <text x="190" y="372" font-size="10">${dist} NM to RW${String(rwy).padStart(2, '0')}</text>
      <text x="300" y="300" font-size="10">TDZE ${tdze}</text>
      <text x="20" y="392" font-size="9">Missed approach: climb to ${fmt(ma1)}, then climbing ${turn} turn to ${fmt(ma2)} direct ${mFix} and hold.</text>`;
    const mins = `<rect x="10" y="406" width="${W - 20}" height="96" fill="#fff" stroke="#222"/>
      <g font-size="11" font-family="B612 Mono, monospace"><text x="20" y="426" font-weight="700">CATEGORY</text><text x="180" y="426" font-weight="700">A / B</text>
      <text x="20" y="448">S-ILS ${String(rwy).padStart(2, '0')}</text><text x="180" y="448">${da}/${rvr}  200</text>
      <text x="20" y="470">S-LOC ${String(rwy).padStart(2, '0')}</text><text x="180" y="470">${mda}/24  ${mda - tdze}</text>
      <text x="20" y="492">CIRCLING</text><text x="180" y="492">${circ}-1  ${circ - Math.round(tdze / 10) * 10}</text></g>`;
    const svg = `<svg viewBox="0 0 ${W} 520" class="drill-svg plate" role="img" aria-label="Practice ILS approach plate">
      <rect width="${W}" height="520" fill="#fbfbf7"/>
      <text x="${W / 2}" y="20" font-size="14" font-weight="800" text-anchor="middle">ILS or LOC RWY ${String(rwy).padStart(2, '0')}</text>
      <text x="${W / 2}" y="34" font-size="9" text-anchor="middle" fill="#b3261e" font-weight="700">PRACTICE FIELD · PRACTICE PLATE, NOT FOR NAVIGATION</text>
      ${plan}${prof}${mins}</svg>`;
    const Qs = [
      () => ({ prompt: 'What is the decision altitude for the ILS?', ...choiceSet(`${fmt(da)} ft MSL`, [`${fmt(mda)} ft MSL`, '200 ft MSL', `${fmt(circ)} ft MSL`, `${fmt(faf)} ft MSL`]), explain: `On the S-ILS line, ${da}/${rvr} means DA ${da} ft MSL with ${rvr} RVR. The "200" after it is the height above touchdown (HAT).` }),
      () => ({ prompt: 'The glideslope fails inside the FAF. What are your new minimums?', ...choiceSet(`MDA ${fmt(mda)} ft (LOC)`, [`DA ${fmt(da)} ft (ILS)`, `MDA ${fmt(circ)} ft (circling)`, `${fmt(faf)} ft`, 'Go missed: no other minimums']), explain: `Without the glideslope it's a localizer approach: S-LOC minimums, MDA ${mda} ft. Many pilots would go missed and re-brief rather than switch inside the FAF; either way, know the LOC numbers.` }),
      () => ({ prompt: 'At what altitude do you intercept the glideslope?', ...choiceSet(`${fmt(faf)} ft MSL at ${fFix}`, [`${fmt(msa)} ft MSL`, `${fmt(ma1)} ft MSL`, `${fmt(da)} ft MSL`, `${fmt(ma2)} ft MSL`]), explain: `The profile view shows "GS ${fmt(faf)}" at ${fFix}: glideslope intercept at ${fmt(faf)} ft MSL.` }),
      () => ({ prompt: 'What is the localizer frequency?', ...choiceSet(freq, [`${R(108, 111)}.${pick([0, 2, 4, 6, 8])}`, `${R(112, 117)}.${R(0, 9)}`, '121.5', `${R(108, 111)}.${pick([1, 3, 5, 7, 9])}5`]), explain: `It's in the plan view: LOC ${freq}. Localizer frequencies are 108.10–111.95 with an odd tenths digit.` }),
      () => ({ prompt: 'What is the minimum safe altitude within 25 NM?', ...choiceSet(`${fmt(msa)} ft MSL`, [`${fmt(faf)} ft MSL`, `${fmt(ma2)} ft MSL`, `${fmt(msa - 1000)} ft MSL`]), explain: `The MSA circle shows ${fmt(msa)} ft: 1,000 ft of obstacle clearance within 25 NM of the navaid. It's for emergencies, not navigation signal coverage.` }),
      () => ({ prompt: 'What is the first thing the missed approach procedure tells you to do?', ...choiceSet(`Climb to ${fmt(ma1)}`, [`Climbing ${turn} turn to ${fmt(ma2)}`, `Direct ${mFix} and hold`, `Climb to ${fmt(msa)}`]), explain: `The missed approach text says: climb to ${fmt(ma1)} first, then the ${turn} turn to ${fmt(ma2)} direct ${mFix}. Brief it before the approach so it's automatic.` }),
      () => ({ prompt: 'How high above the touchdown zone are you at the DA?', ...choiceSet('200 ft', ['100 ft', '250 ft', `${mda - tdze} ft`, `${da} ft`]), explain: `DA ${da} minus TDZE ${tdze} = 200 ft, which is printed as the HAT next to the ILS minimums.` })
    ];
    const q = pick(Qs)();
    return { visual: svg, prompt: q.prompt, choices: q.choices, answer: q.answer, explain: q.explain };
  }

  // ---------- registry
  const TYPES = {
    'vor-radial': { name: 'VOR: which radial?', icon: '🧭', desc: 'Read a centered CDI and TO/FROM flag.', gen: genVorRadial },
    'vor-position': { name: 'VOR: where am I?', icon: '📍', desc: 'Match a CDI indication to a position on the chart.', gen: genVorPosition },
    'holding': { name: 'Holding entries', icon: '🔁', desc: 'Pick direct, teardrop, or parallel from a real-style clearance.', gen: genHolding },
    'plate': { name: 'Approach plate', icon: '🛬', desc: 'Read a practice ILS plate: DA, MDA, FAF, MSA, missed approach.', gen: genPlate },
    'airspace': { name: 'Chart: airspace symbols', icon: '🗺️', desc: 'Identify airspace classes from sectional symbols.', gen: genAirspace },
    'floors': { name: 'Chart: floors & ceilings', icon: '📶', desc: 'Read Class B, C, and D altitude labels.', gen: genFloors },
    'airport-data': { name: 'Chart: airport data', icon: '🛩️', desc: 'Elevation, runway length, CTAF, tower hours, UNICOM.', gen: genAirportData },
    'obstacles': { name: 'Chart: obstacles & MEF', icon: '🗼', desc: 'Obstacle heights (MSL vs AGL) and maximum elevation figures.', gen: genObstacle },
    'signs': { name: 'Airport signs', icon: '🪧', desc: 'Mandatory, location, direction, and distance signs.', gen: genSign },
    'markings': { name: 'Hold-short markings', icon: '🟨', desc: 'Which side of the lines do you stop on?', gen: genMarking },
    'lightgun': { name: 'Light gun signals', icon: '🚦', desc: 'Tower light signals in the air and on the ground.', gen: genLightGun },
    'sixpack': { name: 'Instrument failures', icon: '🛞', desc: 'Read the six-pack: blocked pitot or static, vacuum, electrical, unusual attitudes.', gen: genSixPack }
  };
  TYPES.sixpack.icon = '🎛️';

  const FOR_MODULE = {
    private: ['vor-radial', 'vor-position', 'airspace', 'floors', 'airport-data', 'obstacles', 'signs', 'markings', 'lightgun', 'sixpack'],
    instrument: ['vor-radial', 'vor-position', 'holding', 'plate', 'sixpack', 'signs', 'markings'],
    commercial: ['vor-radial', 'vor-position', 'airspace', 'floors', 'airport-data', 'obstacles', 'signs', 'markings', 'lightgun', 'sixpack', 'holding'],
    cfi: ['vor-radial', 'vor-position', 'airspace', 'floors', 'airport-data', 'obstacles', 'signs', 'markings', 'lightgun', 'sixpack']
  };

  function make(type) {
    const p = TYPES[type].gen();
    if (p.answer === null || p.answer === undefined) p.answer = p.choices.indexOf(p.correct);
    p.type = type;
    return p;
  }

  window.Drills = { TYPES, FOR_MODULE, make, _test: { vorIndication, holdEntry } };
})();
