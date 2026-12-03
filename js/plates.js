// FAA-format practice charts: Terminal Procedures (approach plates), Chart Supplement entries, and an HSI.
// Layouts follow the FAA's published formats so students practice on the charts they'll actually use.
// Airports are fictional and every chart is marked NOT FOR NAVIGATION.
(function () {
  'use strict';
  if (!window.Drills) return;

  // ---------- helpers
  const R = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const n360 = x => ((x % 360) + 360) % 360;
  const rad = d => d * Math.PI / 180;
  const deg = r => r * 180 / Math.PI;
  const p3 = n => { const v = n360(Math.round(n)); return v === 0 ? '360' : String(v).padStart(3, '0'); };
  const f1 = n => Math.round(n * 10) / 10;
  const c20 = n => Math.ceil(n / 20) * 20;
  const c100 = n => Math.ceil(n / 100) * 100;
  const c10 = n => Math.ceil(n / 10) * 10;
  const fmt = n => Number(n).toLocaleString();
  const FR = { 0.5: '½', 0.75: '¾', 1: '1', 1.25: '1¼', 1.5: '1½', 1.75: '1¾', 2: '2' };
  const mmss = min => `${Math.floor(min)}:${String(Math.round((min % 1) * 60)).padStart(2, '0')}`.replace(/:60$/, ':59');
  let uid = 0;

  function choiceSet(correct, distractors, n = 4) {
    const out = [correct];
    for (const d of shuffle(distractors)) { if (out.length >= n) break; if (!out.includes(d) && d) out.push(d); }
    const s = shuffle(out);
    return { choices: s, answer: s.indexOf(correct) };
  }
  // position in NM (x east, y north) and bearings (north-up chart; magnetic = true here for simplicity)
  const off = (p, brg, d) => ({ x: p.x + d * Math.sin(rad(brg)), y: p.y + d * Math.cos(rad(brg)) });
  const brgTo = (a, b) => n360(deg(Math.atan2(b.x - a.x, b.y - a.y)));
  const dist = (a, b) => Math.hypot(b.x - a.x, b.y - a.y);

  const MORSE = { A: '.-', B: '-...', C: '-.-.', D: '-..', E: '.', F: '..-.', G: '--.', H: '....', I: '..', J: '.---', K: '-.-', L: '.-..', M: '--', N: '-.', O: '---', P: '.--.', Q: '--.-', R: '.-.', S: '...', T: '-', U: '..-', V: '...-', W: '.--', X: '-..-', Y: '-.--', Z: '--..' };
  // Morse code drawn the way NACO charts show it beside an ident
  function morse(x, y, ident) {
    let s = '', cx = x;
    for (const ch of ident.replace(/[^A-Z]/g, '')) {
      for (const sym of MORSE[ch]) {
        if (sym === '.') { s += `<circle cx="${f1(cx + 1)}" cy="${y}" r="0.9"/>`; cx += 3.2; }
        else { s += `<rect x="${f1(cx)}" y="${y - 0.8}" width="4.2" height="1.6"/>`; cx += 5.6; }
      }
      cx += 3.5;
    }
    return { svg: `<g fill="#000">${s}</g>`, w: cx - x };
  }
  function dmeChan(f) {
    f = Math.round(f * 10) / 10;
    if (f < 112.25) return Math.round((f - 108) * 10) + 17;
    return Math.round((f - 112.3) * 10) + 70;
  }

  const FONT = 'Arial, Helvetica, sans-serif';
  const T = (x, y, s, o = {}) => `<text x="${f1(x)}" y="${f1(y)}" font-size="${o.size || 8}"${o.bold ? ' font-weight="700"' : ''}${o.anchor ? ` text-anchor="${o.anchor}"` : ''}${o.rot !== undefined ? ` transform="rotate(${f1(o.rot)} ${f1(x)} ${f1(y)})"` : ''}${o.fill ? ` fill="${o.fill}"` : ''}${o.italic ? ' font-style="italic"' : ''}>${s}</text>`;
  // Altitude with FAA under/over lines: min (underline), max (overline), mandatory (both)
  function altTxt(x, y, alt, kind = 'min', size = 9, anchor = 'middle') {
    const w = String(alt).length * size * 0.56;
    const x0 = anchor === 'middle' ? x - w / 2 : anchor === 'end' ? x - w : x;
    let l = '';
    if (kind === 'min' || kind === 'mand') l += `<line x1="${f1(x0)}" y1="${f1(y + 2.2)}" x2="${f1(x0 + w)}" y2="${f1(y + 2.2)}" stroke="#000" stroke-width="0.9"/>`;
    if (kind === 'max' || kind === 'mand') l += `<line x1="${f1(x0)}" y1="${f1(y - size + 0.5)}" x2="${f1(x0 + w)}" y2="${f1(y - size + 0.5)}" stroke="#000" stroke-width="0.9"/>`;
    return T(x, y, alt, { size, bold: true, anchor }) + l;
  }

  const AIRPORTS = [
    { n: 'CEDAR RIDGE RGNL', id: 'CDX', city: 'PORT HADLEY', st: 'WASHINGTON', lat: '47°31', lon: '122°18' },
    { n: 'SKAGIT VALLEY MUNI', id: 'SQV', city: 'MOUNT CORLISS', st: 'WASHINGTON', lat: '48°27', lon: '122°25' },
    { n: 'HARBOR VIEW FLD', id: 'HQV', city: 'GRAYS POINT', st: 'WASHINGTON', lat: '46°58', lon: '123°49' },
    { n: 'WILLAMETTE RGNL', id: 'WQM', city: 'SALEM HEIGHTS', st: 'OREGON', lat: '44°55', lon: '123°01' },
    { n: 'TIMBERLINE COUNTY', id: 'TQL', city: 'FIR CREEK', st: 'OREGON', lat: '45°34', lon: '122°15' },
    { n: 'KETTLE FALLS RGNL', id: 'KQF', city: 'COLVILLE FLATS', st: 'WASHINGTON', lat: '48°36', lon: '118°03' },
    { n: 'SNAKE RIVER MUNI', id: 'SXR', city: 'TWIN BUTTES', st: 'IDAHO', lat: '42°29', lon: '114°29' },
    { n: 'DESCHUTES CO', id: 'DQS', city: 'JUNIPER', st: 'OREGON', lat: '44°15', lon: '121°09' }
  ];
  const VORS = [['KESTREL', 'KQS'], ['TIMBERLINE', 'TQB'], ['NARROWS', 'NQW'], ['HALIBUT', 'HQB'], ['OSPREY', 'OQP'], ['CASCADE', 'CQD']];
  const FIXN = ['MOSSY', 'RAINR', 'FERNY', 'ALDER', 'CEDRA', 'BOWEN', 'KEELR', 'SALMN', 'ORCAS', 'HEMLK', 'TIDES', 'OSPRY', 'BRANT', 'KELPS', 'SITKA', 'DUWAM', 'YAKMA', 'PUGET'];
  const MON = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

  // ---------- approach data
  function genApproach(kind) {
    const ap = pick(AIRPORTS);
    const crs = n360(R(1, 36) * 10 + R(-4, 4));
    const rwyN = Math.round(crs / 10) || 36;
    const sfx = Math.random() < 0.3 ? pick(['L', 'R']) : '';
    const rwy = String(rwyN).padStart(2, '0') + sfx;
    const elev = Math.random() < 0.6 ? R(2, 60) * 10 + R(0, 9) : R(100, 280) * 10 + R(0, 9);
    const tdze = elev - R(1, 6);
    const rwyLen = R(50, 110) * 100 + R(0, 9);
    const dspl = Math.random() < 0.5 ? R(2, 6) * 100 : 0;
    const ldg = rwyLen - dspl;
    const rwyW = rwyLen > 8000 ? 150 : 100;
    const fx = shuffle(FIXN);
    const [vorName, vorId] = pick(VORS);
    const vorF = R(112, 117) + R(0, 9) / 10;
    const turn = pick(['right', 'left']);
    const thr = { x: 0, y: 0 };
    const D = { kind, ap, crs, rwy, rwyN, sfx, elev, tdze, rwyLen, ldg, dspl, rwyW, turn, thr, vorName, vorId, vorF: vorF.toFixed(1), vorCh: dmeChan(vorF) };
    D.tch = R(40, 60);
    D.dF = R(48, 66) / 10;          // FAF distance from threshold
    D.dI = R(120, 160) / 10;        // IAF / IF
    D.dS = R(18, 32) / 10;          // stepdown (LOC/LNAV only)
    D.fafAlt = c100(tdze + D.tch + 318 * D.dF);
    D.iafAlt = c100(D.fafAlt + R(12, 22) * 100);
    D.stepAlt = c20(tdze + 318 * D.dS + R(40, 90));
    D.lights = Math.random() < 0.75 ? 'MALSR' : null;
    D.tdzcl = D.lights && Math.random() < 0.3;
    const vis = D.tdzcl ? '18' : '24';
    D.da = tdze + 200;
    D.daVis = vis;
    D.mda = c20(tdze + R(36, 50) * 10);
    if (D.mda >= D.stepAlt - 100) D.stepAlt = c20(D.mda + 200);
    D.cA = Math.max(D.mda + 40, c20(elev + R(40, 52) * 10));
    D.cC = D.cA + R(2, 5) * 20;
    D.cD = D.cC + R(1, 4) * 20;
    D.cat = { A: { m: D.cA, v: 1 }, B: { m: D.cA, v: 1 }, C: { m: D.cC, v: 1.5 }, D: { m: D.cD, v: 2 } };
    // positions
    const back = n360(crs + 180);
    D.faf = { ...off(thr, back, D.dF), name: fx[0] };
    D.iaf = { ...off(thr, back, D.dI), name: fx[1] };
    D.step = off(thr, back, D.dS);
    D.vor = off(thr, n360(crs + pick([75, 105, -75, -105]) + R(-10, 10)), R(45, 80) / 10);
    D.vorToFld = brgTo(D.vor, thr);
    D.vorFldDist = f1(dist(D.vor, thr));
    D.var = R(14, 20);
    D.feedCrs = brgTo(D.vor, D.iaf);
    D.feedDist = f1(dist(D.vor, D.iaf));
    D.ma1 = c100(elev + R(5, 10) * 100);
    D.ma2 = c100(D.iafAlt + R(0, 10) * 100);
    D.maHdg = n360(Math.round((crs + (turn === 'right' ? 1 : -1) * R(50, 110)) / 5) * 5);
    D.maTurnPt = off(thr, crs, 1.6);
    for (let i = 0; i < 40; i++) {
      D.hold = { ...off(D.maTurnPt, D.maHdg, R(70, 100) / 10), name: fx[2] };
      if (dist(D.vor, D.hold) >= 5 && dist(D.iaf, D.hold) >= 5 && distToSeg(D.vor, D.maTurnPt, D.hold) >= 2.5) break;
      D.maHdg = n360(Math.round((crs + (turn === 'right' ? 1 : -1) * R(50, 120)) / 5) * 5);
      D.vor = off(thr, n360(crs + pick([75, 105, -75, -105]) + R(-10, 10)), R(45, 80) / 10);
    }
    D.vorToFld = brgTo(D.vor, thr);
    D.vorFldDist = f1(dist(D.vor, thr));
    D.feedCrs = brgTo(D.vor, D.iaf);
    D.feedDist = f1(dist(D.vor, D.iaf));
    D.holdRad = Math.round(brgTo(D.vor, D.hold));
    D.holdDme = f1(dist(D.vor, D.hold));
    D.holdIn = D.maHdg;
    // MSA: two sectors, boundaries are bearings TO the facility
    D.msaB = R(0, 17) * 10;
    D.msaLo = c100(elev + R(22, 32) * 100);
    D.msaHi = c100(D.msaLo + R(14, 38) * 100);
    // In which geographic half is the high sector? sector from bearing-to b..b+180 clockwise
    D.msaHiFirst = Math.random() < 0.5;
    D.hilptTurn = pick(['R', 'L']);
    // dates and numbers
    const yr = 25 + R(0, 1);
    D.amdt = `Amdt ${R(1, 6)}${Math.random() < 0.3 ? pick(['A', 'B']) : ''}  ${String(R(1, 28)).padStart(2, '0')}${pick(MON)}${yr}`;
    D.alNo = `AL-${R(1000, 9999)} (FAA)`;
    D.cycle = `${yr}${String(R(1, 365)).padStart(3, '0')}`;
    D.notes = [];
    D.ana = Math.random() < 0.35;
    D.tko = Math.random() < 0.6;
    D.circNA = Math.random() < 0.5 ? pick(['northeast', 'southeast', 'southwest', 'northwest']) : null;
    D.remote = Math.random() < 0.4 ? pick(['Olympia', 'Bremerton', 'Portland', 'Yakima']) : null;
    D.comm = {
      atis: `${R(124, 135)}.${pick(['05', '25', '45', '65', '75', '85', '15', '35'])}`,
      app: `${pick(['SEATTLE', 'PORTLAND', 'WHIDBEY', 'CHINOOK'])} APPROACH ${R(119, 128)}.${R(0, 9)}${Math.random() < 0.5 ? '5' : ''}`,
      twr: `${R(118, 120)}.${R(0, 9)}`, gnd: `121.${R(6, 9)}`, clnc: `${pick([121, 132, 133])}.${R(0, 9)}`, unicom: pick(['122.95', '122.8', '123.0'])
    };
    D.twrHrs = Math.random() < 0.5;
    if (kind === 'ils') {
      D.locF = (R(108, 111) + pick([1, 3, 5, 7, 9]) / 10).toFixed(1);
      D.locId = 'I-' + ap.id;
      D.locCh = dmeChan(Number(D.locF));
      D.dmeOff = R(2, 7) / 10;
      D.title = `ILS or LOC RWY ${rwy}`;
      if (D.lights) D.notes.push(`For inoperative MALSR, increase S-ILS ${rwy} all Cats visibility to RVR 4000 and S-LOC ${rwy} all Cats visibility to RVR 5000.`);
    } else {
      D.title = `RNAV (GPS) RWY ${rwy}`;
      D.waas = R(40000, 99999);
      D.waasId = `W${rwy}${pick(['A', 'B'])}`;
      D.lpv = tdze + 200 + (Math.random() < 0.4 ? R(1, 5) * 10 : 0);
      D.lpvHat = D.lpv - tdze;
      D.vnav = c20(D.lpv + R(5, 12) * 10);
      D.lnav = c20(Math.max(D.vnav + 40, tdze + R(36, 48) * 10));
      D.mda = D.lnav;
      if (D.mda >= D.stepAlt - 100) D.stepAlt = c20(D.mda + 200);
      D.cA = Math.max(D.mda + 40, D.cA); D.cC = Math.max(D.cA + 40, D.cC); D.cD = Math.max(D.cC + 20, D.cD);
      D.cat = { A: { m: D.cA, v: 1 }, B: { m: D.cA, v: 1 }, C: { m: D.cC, v: 1.5 }, D: { m: D.cD, v: 2 } };
      D.vdp = f1(Math.max(1, (D.lnav - tdze - 50) / 318));
      D.side = [{ ...off(D.iaf, n360(crs - 90), 6), name: fx[3] }, { ...off(D.iaf, n360(crs + 90), 6), name: fx[4] }];
      D.step.name = fx[5];
      D.notes.push('For uncompensated Baro-VNAV systems, LNAV/VNAV NA below -15°C or above 54°C.');
      D.notes.push('DME/DME RNP 0.3 NA.');
    }
    D.notes.push(pick([`Rwy ${rwy} helicopter visibility reduction below ¾ SM NA.`, `Activate MALSR Rwy ${rwy} and HIRL Rwy ${rwy}-${recip(rwy)}—CTAF.`.replace(D.lights ? '' : 'MALSR', D.lights ? '' : 'REIL'), `Procedure NA for arrivals on ${vorId} VORTAC airway radials ${p3(R(0, 17) * 10)} CW ${p3(R(18, 35) * 10)}.`]));
    if (D.circNA) D.notes.push(`Circling NA ${D.circNA} of Rwy ${rwy}.`);
    if (D.remote) D.notes.push(`When local altimeter setting not received, use ${D.remote} altimeter setting and increase all DA 60 feet and all MDA 60 feet${kind === 'rnav' ? '; LPV and LNAV/VNAV NA' : ''}.`);
    return D;
  }

  // ---------- plate drawing (FAA Terminal Procedures layout, 540 x 864)
  const W = 540;
  function plateSvg(D) {
    const ils = D.kind === 'ils';
    let s = '';
    // ---- top margin
    s += T(10, 13, D.alNo, { size: 7.5 }) + T(92, 13, D.cycle, { size: 7.5 });
    s += T(530, 14, D.title, { size: 12, bold: true, anchor: 'end' });
    s += T(530, 26, `${D.ap.n} (${D.ap.id})`, { size: 8.5, anchor: 'end' });
    s += T(10, 26, 'PRACTICE CHART · NOT FOR NAVIGATION', { size: 7, bold: true, fill: '#b3261e' });
    // ---- briefing strip
    const y0 = 32, xL = 10, xR = 530;
    s += `<rect x="${xL}" y="${y0}" width="${xR - xL}" height="146" fill="none" stroke="#000" stroke-width="1"/>`;
    // row 1
    const r1 = y0, r1h = 34;
    s += `<line x1="${xL}" y1="${r1 + r1h}" x2="${xR}" y2="${r1 + r1h}" stroke="#000" stroke-width=".8"/>`;
    if (ils) {
      s += T(xL + 4, r1 + 13, `LOC/DME ${D.locId}`, { size: 8.5, bold: true }) + T(xL + 4, r1 + 26, `${D.locF}`, { size: 8.5, bold: true }) + T(xL + 44, r1 + 26, `Chan ${D.locCh}`, { size: 7.5 });
      s += `<line x1="${xL + 118}" y1="${r1}" x2="${xL + 118}" y2="${r1 + r1h}" stroke="#000" stroke-width=".8"/>`;
      s += T(xL + 152, r1 + 13, 'APP CRS', { size: 7.5, anchor: 'middle' }) + T(xL + 152, r1 + 27, `${p3(D.crs)}°`, { size: 11, bold: true, anchor: 'middle' });
      s += `<line x1="${xL + 186}" y1="${r1}" x2="${xL + 186}" y2="${r1 + r1h}" stroke="#000" stroke-width=".8"/>`;
    } else {
      s += T(xL + 4, r1 + 13, 'WAAS', { size: 7.5 }) + T(xL + 4, r1 + 26, `CH ${D.waas}`, { size: 8.5, bold: true });
      s += T(xL + 70, r1 + 26, D.waasId, { size: 8.5, bold: true });
      s += `<line x1="${xL + 118}" y1="${r1}" x2="${xL + 118}" y2="${r1 + r1h}" stroke="#000" stroke-width=".8"/>`;
      s += T(xL + 152, r1 + 13, 'APP CRS', { size: 7.5, anchor: 'middle' }) + T(xL + 152, r1 + 27, `${p3(D.crs)}°`, { size: 11, bold: true, anchor: 'middle' });
      s += `<line x1="${xL + 186}" y1="${r1}" x2="${xL + 186}" y2="${r1 + r1h}" stroke="#000" stroke-width=".8"/>`;
    }
    s += T(xR - 70, r1 + 11, `Rwy Idg`, { size: 7.5, anchor: 'end' }) + T(xR - 6, r1 + 11, `${D.ldg}`, { size: 8.5, bold: true, anchor: 'end' });
    s += T(xR - 70, r1 + 21, `TDZE`, { size: 7.5, anchor: 'end' }) + T(xR - 6, r1 + 21, `${D.tdze}`, { size: 8.5, bold: true, anchor: 'end' });
    s += T(xR - 70, r1 + 31, `Apt Elev`, { size: 7.5, anchor: 'end' }) + T(xR - 6, r1 + 31, `${D.elev}`, { size: 8.5, bold: true, anchor: 'end' });
    // row 2: notes with symbols
    const r2 = r1 + r1h, r2h = 38;
    s += `<line x1="${xL}" y1="${r2 + r2h}" x2="${xR}" y2="${r2 + r2h}" stroke="#000" stroke-width=".8"/>`;
    let sx = xL + 6;
    if (D.tko) { s += `<path d="M${sx},${r2 + 7} h14 l-7,12 z" fill="#000"/><text x="${sx + 7}" y="${r2 + 15}" font-size="7" font-weight="700" fill="#fff" text-anchor="middle">T</text>`; sx += 18; }
    if (D.ana) { s += `<path d="M${sx},${r2 + 7} h14 l-7,12 z" fill="#000"/><text x="${sx + 7}" y="${r2 + 15}" font-size="7" font-weight="700" fill="#fff" text-anchor="middle">A</text>` + T(sx + 17, r2 + 16, 'NA', { size: 8, bold: true }); sx += 34; }
    const noteX = Math.max(sx + 6, xL + 44);
    const lines = wrap(D.notes.join(' '), Math.floor((xR - noteX - 6) / 4.3));
    lines.slice(0, 4).forEach((l, i) => { s += T(noteX, r2 + 11 + i * 8.6, l, { size: 7.3 }); });
    // row 3: approach lights | missed approach | MSA
    const r3 = r2 + r2h, r3h = 56;
    s += `<line x1="${xL}" y1="${r3 + r3h}" x2="${xR}" y2="${r3 + r3h}" stroke="#000" stroke-width=".8"/>`;
    s += `<line x1="${xL + 52}" y1="${r3}" x2="${xL + 52}" y2="${r3 + r3h}" stroke="#000" stroke-width=".8"/>`;
    if (D.lights) s += `<circle cx="${xL + 26}" cy="${r3 + 19}" r="11" fill="none" stroke="#000"/>` + T(xL + 26, r3 + 22, 'A5', { size: 8.5, bold: true, anchor: 'middle' }) + `<circle cx="${xL + 34}" cy="${r3 + 11}" r="2.2" fill="#000"/>` + T(xL + 26, r3 + 42, 'MALSR', { size: 6.8, anchor: 'middle' });
    const maTxt = missedText(D);
    s += T(xL + 58, r3 + 11, 'MISSED APPROACH:', { size: 7.5, bold: true });
    wrap(maTxt, 72).slice(0, 4).forEach((l, i) => { s += T(xL + 58 + (i === 0 ? 78 : 0), r3 + 11 + i * 9, l, { size: 7.5 }); });
    s += `<line x1="${xR - 96}" y1="${r3}" x2="${xR - 96}" y2="${r3 + r3h}" stroke="#000" stroke-width=".8"/>`;
    s += msaSvg(D, xR - 48, r3 + 35, 19, r3, r3 + r3h);
    // row 4: communications
    const r4 = r3 + r3h;
    const cm = D.comm, cells = [`ATIS ${cm.atis}`, cm.app, `${D.ap.n.split(' ')[0]} TOWER ${cm.twr}${D.twrHrs ? '*' : ''}`, `GND CON ${cm.gnd}`, `CLNC DEL ${cm.clnc}`, `UNICOM ${cm.unicom}`];
    const totalChars = cells.reduce((a, c) => a + c.length, 0);
    const fs = Math.min(7.2, (xR - xL - 8 - cells.length * 8) / (totalChars * 0.6));
    let cx = xL + 4;
    cells.forEach((c, i) => {
      s += T(cx, r4 + 12, c, { size: f1(fs) });
      cx += c.length * fs * 0.6 + 8;
      if (i < cells.length - 1) s += `<line x1="${f1(cx - 4)}" y1="${r4}" x2="${f1(cx - 4)}" y2="${r4 + 18}" stroke="#000" stroke-width=".6"/>`;
    });
    // ---- plan view
    s += planSvg(D, 10, 182, 520, 300);
    // ---- profile
    s += profileSvg(D, 10, 486, 520, 164);
    // ---- minimums
    s += minsSvg(D, 10, 654, 520);
    const yB = 654 + D._minsH + 6, H = yB + 96 + 22;
    // ---- bottom: timing / lighting notes + airport sketch
    s += bottomSvg(D, 10, yB);
    // ---- bottom margin
    s += T(10, H - 8, `${D.ap.city}, ${D.ap.st}`, { size: 8.5, bold: true }) + T(10 + (D.ap.city.length + D.ap.st.length + 2) * 5.8 + 8, H - 8, D.amdt, { size: 7.5 });
    s += T(530, H - 8, `${D.ap.lat}'N-${D.ap.lon}'W    ${D.ap.n} (${D.ap.id})    ${D.title}`, { size: 7.5, anchor: 'end' });
    return `<svg viewBox="0 0 ${W} ${H}" class="drill-svg faa-plate" role="img" aria-label="Practice ${D.title} approach chart, FAA format" font-family="${FONT}"><rect width="${W}" height="${H}" fill="#fff"/>${s}</svg>`;
  }

  function wrap(text, n) {
    const out = []; let line = '';
    text.split(' ').forEach(w => { if ((line + ' ' + w).trim().length > n) { out.push(line.trim()); line = w; } else line += ' ' + w; });
    if (line.trim()) out.push(line.trim());
    return out;
  }
  function missedText(D) {
    if (D.kind === 'ils') return `Climb to ${D.ma1} then climbing ${D.turn} turn to ${D.ma2} on heading ${p3(D.maHdg)}° and ${D.vorId} VORTAC R-${p3(D.holdRad)} to ${D.hold.name} INT/${D.vorId} ${D.holdDme} DME and hold.`;
    return `Climb to ${D.ma1} then climbing ${D.turn} turn to ${D.ma2} direct ${D.hold.name} and hold.`;
  }

  function msaSvg(D, cx, cy, r, yTop, yBot) {
    const b = D.msaB, geo1 = n360(b + 180), geo2 = n360(b);
    // Sector "1": bearings-to b..b+180 => geographic directions b+180..b+360
    const a1 = D.msaHiFirst ? D.msaHi : D.msaLo, a2 = D.msaHiFirst ? D.msaLo : D.msaHi;
    const pt = a => [cx + r * Math.sin(rad(a)), cy - r * Math.cos(rad(a))];
    const [x1, y1] = pt(geo1), [x2, y2] = pt(geo2);
    const lab = (a, v) => {
      // keep the two sector altitudes apart: push sideways when the dividing line is near vertical
      const sx = Math.sin(rad(a)), cy2 = Math.cos(rad(a));
      const k = Math.abs(sx) > 0.6 ? r * 0.56 : r * 0.5;
      const p = [cx + k * sx, cy - k * cy2];
      return T(p[0], p[1] + 2.6, v, { size: 6.6, bold: true, anchor: 'middle' });
    };
    const arrow = a => { const [x, y] = pt(a), [xi, yi] = [cx + (r - 6) * Math.sin(rad(a)), cy - (r - 6) * Math.cos(rad(a))]; return `<path d="M${f1(xi)},${f1(yi)} L${f1(x + (xi - x) * 0.2 + 2.5 * Math.cos(rad(a)))},${f1(y + (yi - y) * 0.2 + 2.5 * Math.sin(rad(a)))} L${f1(x + (xi - x) * 0.2 - 2.5 * Math.cos(rad(a)))},${f1(y + (yi - y) * 0.2 - 2.5 * Math.sin(rad(a)))} z" fill="#000"/>`; };
    const bl = (a, v) => {
      let x = cx + (r + 12) * Math.sin(rad(a)), y = cy - (r + 6) * Math.cos(rad(a)) + 3;
      if (Math.abs(Math.sin(rad(a))) < 0.6) { x = cx + (Math.sin(rad(a)) >= 0 ? 1 : -1) * (r + 14) * (Math.sin(rad(a)) === 0 ? 1 : 1); x = cx + (Math.cos(rad(a)) > 0 ? 1 : -1) * (r + 14); y = cy - Math.cos(rad(a)) * (r - 4) + 3; }
      y = Math.max(yTop + 18, Math.min(yBot - 3, y));
      return T(x, y, `${p3(v)}°`, { size: 6.5, anchor: 'middle' });
    };
    return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="#000" stroke-width="1"/>
      <line x1="${f1(x1)}" y1="${f1(y1)}" x2="${f1(x2)}" y2="${f1(y2)}" stroke="#000" stroke-width=".8"/>${arrow(geo1)}${arrow(geo2)}
      ${lab(n360(geo1 + 90), a1)}${lab(n360(geo2 + 90), a2)}${bl(geo1, b)}${bl(geo2, n360(b + 180))}
      ${T(cx, yTop + 8.5, `MSA ${D.kind === 'ils' ? D.vorId : D.iaf.name} 25 NM`, { size: 6.2, anchor: 'middle' })}`;
  }
  // which MSA applies on a given radial (geographic direction from facility)
  function msaFor(D, radial) {
    const geo1 = n360(D.msaB + 180);
    const inFirst = n360(radial - geo1) < 180;
    return inFirst ? (D.msaHiFirst ? D.msaHi : D.msaLo) : (D.msaHiFirst ? D.msaLo : D.msaHi);
  }

  // Fix symbols
  const triFix = (x, y, filled = true) => `<path d="M${f1(x)},${f1(y - 5.5)} L${f1(x + 5)},${f1(y + 3.5)} L${f1(x - 5)},${f1(y + 3.5)} Z" fill="${filled ? '#000' : '#fff'}" stroke="#000" stroke-width="1"/>`;
  const wpt = (x, y) => `<path d="M${f1(x)},${f1(y - 6)} L${f1(x + 1.6)},${f1(y - 1.6)} L${f1(x + 6)},${f1(y)} L${f1(x + 1.6)},${f1(y + 1.6)} L${f1(x)},${f1(y + 6)} L${f1(x - 1.6)},${f1(y + 1.6)} L${f1(x - 6)},${f1(y)} L${f1(x - 1.6)},${f1(y - 1.6)} Z" fill="#000"/>`;
  const vortac = (x, y) => `<g transform="translate(${f1(x)} ${f1(y)})"><path d="M-5,-8.6 L5,-8.6 L10,0 L5,8.6 L-5,8.6 L-10,0 Z" fill="#fff" stroke="#000" stroke-width="1.1"/>${[0, 120, 240].map(a => `<rect x="-5" y="-12.6" width="10" height="4" fill="#000" transform="rotate(${a})"/>`).join('')}<circle r="1.3" fill="#000"/></g>`;

  // Label placer: keeps text off lines, symbols, and other text, the way NACO charts do.
  function Placer(bx, by, bw, bh) {
    const rects = [];
    const ov = (a, b) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
    return {
      rect(x, y, w, h) { rects.push({ x, y, w, h }); },
      seg(x1, y1, x2, y2, pad = 3) {
        const n = Math.max(1, Math.ceil(Math.hypot(x2 - x1, y2 - y1) / 5));
        for (let i = 0; i <= n; i++) { const x = x1 + (x2 - x1) * i / n, y = y1 + (y2 - y1) * i / n; rects.push({ x: x - pad, y: y - pad, w: 2 * pad, h: 2 * pad }); }
      },
      poly(pts, pad) { for (let i = 1; i < pts.length; i++) this.seg(pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1], pad); },
      // find a spot for a w x h box near (ax, ay); returns top-left or null
      place(ax, ay, w, h, { radii = [8, 14, 22, 32, 44, 58], must = true, margin = 4 } = {}) {
        let best = null, bestScore = Infinity;
        for (const r of radii) {
          for (let k = 0; k < 16; k++) {
            const ang = k * 22.5 * Math.PI / 180;
            const cx = ax + Math.cos(ang) * (r + w / 2), cy = ay + Math.sin(ang) * (r + h / 2);
            const c = { x: cx - w / 2, y: cy - h / 2, w, h };
            if (c.x < bx + margin || c.y < by + margin || c.x + w > bx + bw - margin || c.y + h > by + bh - margin) continue;
            const g = { x: c.x - 1.5, y: c.y - 1.5, w: w + 3, h: h + 3 };
            const score = rects.reduce((sum, q) => sum + ov(g, q), 0) + r * 0.5;
            if (score < bestScore) { bestScore = score; best = c; }
            if (score === r * 0.5) { rects.push(c); return c; }
          }
        }
        if (!best || (!must && bestScore > 8 + 30)) return null;
        rects.push(best);
        return best;
      }
    };
  }
  const tw = (str, size, bold) => String(str).length * size * (bold ? 0.6 : 0.54);
  // multi-line label block: lines = [[text, size, bold]]
  function block(P, ax, ay, lines, opt = {}) {
    const w = Math.max(...lines.map(l => tw(l[0], l[1], l[2]))) + 2, h = lines.reduce((a, l) => a + l[1] + 1.5, 0) + 1;
    const c = P.place(ax, ay, w, h, opt);
    if (!c) return '';
    let y = c.y, out = '';
    lines.forEach(l => { y += l[1] + 0.5; out += l[3] === 'alt' ? altTxt(c.x + w / 2, y - 1, l[0], l[4] || 'min', l[1]) : T(c.x + w / 2, y - 1, l[0], { size: l[1], bold: l[2], anchor: 'middle' }); y += 1; });
    return out;
  }

  function planSvg(D, bx, by, bw, bh) {
    const ils = D.kind === 'ils';
    const hilptFar = off(D.iaf, n360(D.crs + 180), 2.6);
    const pts = [D.thr, D.faf, D.iaf, hilptFar, D.hold, off(D.hold, n360(D.holdIn + 180), 2.6), D.maTurnPt, ...(ils ? [D.vor] : D.side), off(D.thr, D.crs, 2.5)];
    const xs = pts.map(p => p.x), ys = pts.map(p => p.y);
    const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
    const padX = 78, padY = 52;
    const sc = Math.min(19, (bw - 2 * padX) / Math.max(1, maxX - minX), (bh - 2 * padY) / Math.max(1, maxY - minY));
    const mx = (minX + maxX) / 2, my = (minY + maxY) / 2;
    const M = p => [bx + bw / 2 + (p.x - mx) * sc, by + bh / 2 - (p.y - my) * sc];
    const P = Placer(bx, by, bw, bh);
    const id = 'pv' + (uid++);
    let g = '', lbl = '';
    // lat/long ticks
    for (let i = 1; i < 6; i++) { const x = bx + i * bw / 6; g += `<line x1="${f1(x)}" y1="${by}" x2="${f1(x)}" y2="${by + 5}" stroke="#000" stroke-width=".7"/><line x1="${f1(x)}" y1="${by + bh}" x2="${f1(x)}" y2="${by + bh - 5}" stroke="#000" stroke-width=".7"/>`; }
    for (let i = 1; i < 5; i++) { const y = by + i * bh / 5; g += `<line x1="${bx}" y1="${f1(y)}" x2="${bx + 5}" y2="${f1(y)}" stroke="#000" stroke-width=".7"/><line x1="${bx + bw}" y1="${f1(y)}" x2="${bx + bw - 5}" y2="${f1(y)}" stroke="#000" stroke-width=".7"/>`; }
    const lonM = (Number(D.ap.lon.split('°')[1]) + 10) % 60, latM = (Number(D.ap.lat.split('°')[1]) + 10) % 60;
    g += T(bx + bw / 6, by + bh - 8, `${D.ap.lon.split('°')[0]}°${String(lonM).padStart(2, '0')}'W`, { size: 6.5, anchor: 'middle' });
    g += T(bx + 8, by + bh / 5 - 3, `${D.ap.lat.split('°')[0]}°${String(latM).padStart(2, '0')}'N`, { size: 6.5 });
    P.rect(bx + bw / 6 - 22, by + bh - 16, 44, 10); P.rect(bx + 6, by + bh / 5 - 11, 50, 10);

    // ---- geometry
    const [tx, ty] = M(D.thr), [ix, iy] = M(D.iaf), [fx, fy] = M(D.faf);
    const stop = off(D.thr, D.crs, D.rwyLen / 6076), [sx2, sy2] = M(stop);
    if (ils) {
      const endPt = off(D.thr, n360(D.crs + 180), Math.min(D.dI - 1.5, 8)), [ex, ey] = M(endPt);
      const perp = rad(D.crs + 90), hw = 5, px = Math.sin(perp) * hw, py = -Math.cos(perp) * hw;
      g += `<path d="M${f1(sx2)},${f1(sy2)} L${f1(ex + px)},${f1(ey + py)} L${f1(ex)},${f1(ey)} Z" fill="#000"/><path d="M${f1(sx2)},${f1(sy2)} L${f1(ex - px)},${f1(ey - py)} L${f1(ex)},${f1(ey)} Z" fill="#fff" stroke="#000" stroke-width=".8"/>`;
      P.seg(sx2, sy2, ex, ey, 6);
    }
    g += `<line x1="${f1(ix)}" y1="${f1(iy)}" x2="${f1(tx)}" y2="${f1(ty)}" stroke="#000" stroke-width="1.6"/>`;
    P.seg(ix, iy, tx, ty, 4);
    g += `<line x1="${f1(tx)}" y1="${f1(ty)}" x2="${f1(sx2)}" y2="${f1(sy2)}" stroke="#000" stroke-width="4.5"/>`;
    P.seg(tx, ty, sx2, sy2, 5);
    const midP = off(D.faf, n360(D.crs + 180), (D.dI - D.dF) * 0.45), [amx, amy] = M(midP);
    g += arrowHead(amx, amy, D.crs, 6);
    // missed approach
    const [mtx, mty] = M(D.maTurnPt), [hx, hy] = M(D.hold);
    g += `<path d="M${f1(sx2)},${f1(sy2)} L${f1(mtx)},${f1(mty)} L${f1(hx)},${f1(hy)}" fill="none" stroke="#000" stroke-width="1" stroke-dasharray="5 3"/>`;
    P.poly([[sx2, sy2], [mtx, mty], [hx, hy]], 3);
    const mmP = off(D.maTurnPt, D.maHdg, dist(D.maTurnPt, D.hold) * 0.55), [mmx, mmy] = M(mmP);
    g += arrowHead(mmx, mmy, D.maHdg, 5, true);
    const mh = holdSvg(hx, hy, D.holdIn, D.turn === 'right' ? 'R' : 'L', sc, true);
    g += mh.svg; P.poly(mh.pts, 3);
    // HILPT
    const hp = holdSvg(ix, iy, D.crs, D.hilptTurn, sc, false);
    g += hp.svg; P.poly(hp.pts, 3);
    let vx, vy;
    if (ils) {
      [vx, vy] = M(D.vor);
      g += `<line x1="${f1(vx)}" y1="${f1(vy)}" x2="${f1(ix)}" y2="${f1(iy)}" stroke="#000" stroke-width="1"/>`;
      P.seg(vx, vy, ix, iy, 3);
      g += `<line x1="${f1(vx)}" y1="${f1(vy)}" x2="${f1(hx)}" y2="${f1(hy)}" stroke="#000" stroke-width=".5"/>`;
      P.seg(vx, vy, hx, hy, 2);
      const fmP = off(D.vor, D.feedCrs, D.feedDist / 2), [fmx, fmy] = M(fmP);
      g += arrowHead(fmx, fmy, D.feedCrs, 5);
      g += vortac(vx, vy); P.rect(vx - 13, vy - 14, 26, 28);
    } else {
      D.side.forEach(p => {
        const [px, py] = M(p), c = brgTo(p, D.iaf);
        g += `<line x1="${f1(px)}" y1="${f1(py)}" x2="${f1(ix)}" y2="${f1(iy)}" stroke="#000" stroke-width="1.2"/>`;
        P.seg(px, py, ix, iy, 3);
        const [am, an] = M(off(p, c, 3.2));
        g += arrowHead(am, an, c, 5);
        g += wpt(px, py); P.rect(px - 7, py - 7, 14, 14);
      });
    }
    // fix symbols
    const fixSym = (x, y, kind) => { P.rect(x - 7, y - 7, 14, 14); return kind === 'w' ? wpt(x, y) : triFix(x, y, kind === 'f'); };
    g += fixSym(ix, iy, ils ? 'o' : 'w') + fixSym(fx, fy, ils ? 'f' : 'w') + fixSym(hx, hy, ils ? 'o' : 'w');
    if (!ils) g += fixSym(tx, ty, 'w');

    // terrain and obstacles (symbols first so labels avoid them)
    const spots = [];
    for (let i = 0; i < 60 && spots.length < 6; i++) {
      const p = { x: minX - 3 + Math.random() * (maxX - minX + 6), y: minY - 2 + Math.random() * (maxY - minY + 4) };
      const [x, y] = M(p);
      if (x < bx + 16 || x > bx + bw - 50 || y < by + 16 || y > by + bh - 14) continue;
      const near = [D.thr, D.faf, D.iaf, D.hold, ...(ils ? [D.vor] : D.side)].some(q => dist(p, q) < 2.4) || distToSeg(p, D.iaf, off(D.thr, D.crs, 3)) < 1.6 || distToSeg(p, D.maTurnPt, D.hold) < 1.2 || (ils && distToSeg(p, D.vor, D.iaf) < 1.2);
      if (near || spots.some(q => dist(p, q) < 3)) continue;
      spots.push({ x, y, e: D.elev + R(3, 32) * 50 + R(0, 49), obs: Math.random() < 0.4 });
    }
    const hi = spots.reduce((m, p) => (p.e > (m ? m.e : -1) ? p : m), null);
    spots.forEach(p => { P.rect(p.x - 4, p.y - 6, 8, 10); });

    // ---- labels
    const lp = (b, d) => [Math.sin(rad(b)) * d, -Math.cos(rad(b)) * d];
    // final course
    {
      const o = lp(D.crs - 90, 1);
      lbl += block(P, amx + o[0] * 10, amy + o[1] * 10, [[`${p3(D.crs)}°`, 9, true]], { radii: [4, 10, 18, 28] });
      const segP = M(off(D.faf, n360(D.crs + 180), (D.dI - D.dF) * 0.7));
      lbl += block(P, segP[0], segP[1], [[`(${(Math.round((D.dI - D.dF) * 10) / 10).toFixed(1)})`, 7.5, false]], { radii: [6, 12, 20, 30] });
    }
    if (ils) {
      lbl += block(P, ix, iy, [[D.iaf.name, 8, true], ['(IAF)', 6.5, false], [`${D.locId} ${f1(D.dI + D.dmeOff)}`, 6.8, false]]);
      lbl += block(P, fx, fy, [[D.faf.name, 8, true], [`${D.locId} ${f1(D.dF + D.dmeOff)}`, 6.8, false]]);
      lbl += block(P, hx, hy, [[D.hold.name, 8, true], [`${D.vorId} ${D.holdDme}`, 6.8, false]]);
      const fmP = M(off(D.vor, D.feedCrs, D.feedDist / 2));
      lbl += block(P, fmP[0], fmP[1], [['NoPT', 7, false], [String(D.iafAlt), 8, true, 'alt', 'min'], [`${p3(D.feedCrs)}° (${D.feedDist})`, 7, false]]);
      const rmP = M(off(D.vor, D.holdRad, D.holdDme * 0.5));
      lbl += block(P, rmP[0], rmP[1], [[`R-${p3(D.holdRad)}`, 6.8, false]], { radii: [3, 8, 14, 22] });
      // navaid info boxes
      const box = (ax, ay, rows, idx) => {
        const w = 112, h = rows.length * 9.5 + 5;
        const c = P.place(ax, ay, w, h, { radii: [10, 20, 34, 50, 70, 95, 125, 160] });
        if (!c) return '';
        let o = `<rect x="${f1(c.x)}" y="${f1(c.y)}" width="${w}" height="${f1(h)}" fill="#fff" stroke="#000" stroke-width=".9"/>`;
        rows.forEach((r, i) => {
          const y = c.y + 9.5 * (i + 1);
          o += T(c.x + 4, y, r[0], { size: r[1], bold: r[2] });
          if (r[3]) { const m = morse(c.x + 6 + tw(r[0], r[1], r[2]), y - 3, r[3]); o += m.svg; }
          if (r[4]) o += T(c.x + w - 4, y, r[4], { size: 6.8, anchor: 'end' });
        });
        return o;
      };
      lbl += box(fx + lp(D.crs + 90, 30)[0], fy + lp(D.crs + 90, 30)[1], [['LOC/DME', 7.5, true], [`${D.locF} ${D.locId}`, 7.5, true, 'I' + D.ap.id], ['', 6.8, false, null, `Chan ${D.locCh}`]]);
      lbl += box(vx, vy, [[D.vorName, 7.5, true], [`${D.vorF} ${D.vorId}`, 7.5, true, D.vorId], ['', 6.8, false, null, `Chan ${D.vorCh}`]]);
    } else {
      lbl += block(P, ix, iy, [[D.iaf.name, 8, true], ['(IAF)(IF)', 6.5, false]]);
      lbl += block(P, fx, fy, [[D.faf.name, 8, true]]);
      lbl += block(P, tx, ty, [[`RW${D.rwy}`, 8, true]]);
      lbl += block(P, hx, hy, [[D.hold.name, 8, true]]);
      D.side.forEach(p => {
        const [px, py] = M(p), c = brgTo(p, D.iaf);
        lbl += block(P, px, py, [[p.name, 8, true], ['(IAF)', 6.5, false]]);
        const [am, an] = M(off(p, c, 3.2));
        lbl += block(P, am, an, [['NoPT', 7, false], [String(D.iafAlt), 8, true, 'alt', 'min'], [`${p3(c)}° (6)`, 7, false]]);
      });
    }
    // HILPT label
    {
      const back = n360(D.crs + 180), side = n360(D.crs + (D.hilptTurn === 'R' ? 90 : -90));
      const a1 = lp(back, 24), a2 = lp(side, 10);
      lbl += block(P, ix + a1[0] + a2[0], iy + a1[1] + a2[1], [[`${p3(back)}°`, 7, false], [String(D.iafAlt), 8, true, 'alt', 'min'], ['1 Min', 6.5, false]]);
    }
    lbl += block(P, mmx, mmy, [[`${p3(D.maHdg)}°`, 7, false]], { radii: [4, 9, 16, 26] });
    // spot elevations
    spots.forEach(p => {
      const big = p === hi;
      const lab = block(P, p.x, p.y, [[String(p.e), big ? 8.5 : 7, big]], { radii: [3, 7], must: false });
      if (!lab) return;
      g += p.obs ? `<path d="M${f1(p.x - 3)},${f1(p.y + 3)} L${f1(p.x)},${f1(p.y - 5)} L${f1(p.x + 3)},${f1(p.y + 3)}" fill="none" stroke="#000" stroke-width="${big ? 1.6 : 1}"/><circle cx="${f1(p.x)}" cy="${f1(p.y + 3)}" r=".9"/>` : `<circle cx="${f1(p.x)}" cy="${f1(p.y)}" r="${big ? 2.4 : 1.3}" fill="#000"/>`;
      if (big) g += `<path d="M${f1(p.x - 13)},${f1(p.y - 9)} l8,6 m0,0 l-1,-4 m1,4 l-4,1" fill="none" stroke="#000" stroke-width="1.3"/>`;
      lbl += lab;
    });
    return `<defs><clipPath id="${id}"><rect x="${bx}" y="${by}" width="${bw}" height="${bh}"/></clipPath></defs><rect x="${bx}" y="${by}" width="${bw}" height="${bh}" fill="none" stroke="#000" stroke-width="1"/><g clip-path="url(#${id})">${g}${lbl}</g>`;
  }
  function textRot(b) { let r = b - 90; if (r > 90) r -= 180; if (r < -90) r += 180; return r; }
  function distToSeg(p, a, b) {
    const dx = b.x - a.x, dy = b.y - a.y, t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy)));
    return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
  }
  function arrowHead(x, y, brg, size, open) {
    const a = rad(brg), ux = Math.sin(a), uy = -Math.cos(a), px = -uy, py = ux;
    const tipX = x + ux * size, tipY = y + uy * size, bx1 = x - ux * size + px * size * 0.6, by1 = y - uy * size + py * size * 0.6, bx2 = x - ux * size - px * size * 0.6, by2 = y - uy * size - py * size * 0.6;
    return `<path d="M${f1(tipX)},${f1(tipY)} L${f1(bx1)},${f1(by1)} L${f1(bx2)},${f1(by2)} Z" fill="${open ? '#fff' : '#000'}" stroke="#000" stroke-width=".8"/>`;
  }
  // racetrack: fix at (x,y), inbound course, turn side; dashed for missed-approach holds
  function holdSvg(x, y, inbound, turns, sc, dashed) {
    const L = Math.max(24, Math.min(42, sc * 2.3)), w = L * 0.45;
    const a = rad(inbound), ux = Math.sin(a), uy = -Math.cos(a);
    const sd = rad(inbound + 90 * (turns === 'R' ? 1 : -1)), rx = Math.sin(sd), ry = -Math.cos(sd);
    const A = [x - ux * L, y - uy * L], F2 = [x + rx * w, y + ry * w], A2 = [A[0] + rx * w, A[1] + ry * w];
    const sw = turns === 'R' ? 1 : 0;
    const svg = `<path d="M${f1(A[0])},${f1(A[1])} L${f1(x)},${f1(y)} A${f1(w / 2)},${f1(w / 2)} 0 0 ${sw} ${f1(F2[0])},${f1(F2[1])} L${f1(A2[0])},${f1(A2[1])} A${f1(w / 2)},${f1(w / 2)} 0 0 ${sw} ${f1(A[0])},${f1(A[1])}" fill="none" stroke="#000" stroke-width="${dashed ? 0.9 : 1.3}"${dashed ? ' stroke-dasharray="4 2.5"' : ''}/>` + (dashed ? '' : arrowHead((x + A[0]) / 2, (y + A[1]) / 2, inbound, 3.5) + arrowHead((F2[0] + A2[0]) / 2, (F2[1] + A2[1]) / 2, inbound + 180, 3.5));
    const ext = [x + ux * w * 0.5 + rx * w * 0.5, y + uy * w * 0.5 + ry * w * 0.5], ext2 = [A[0] - ux * w * 0.5 + rx * w * 0.5, A[1] - uy * w * 0.5 + ry * w * 0.5];
    return { svg, pts: [A, [x, y], ext, F2, A2, ext2, A] };
  }
  // ---------- profile view
  function profileSvg(D, bx, by, bw, bh) {
    const ils = D.kind === 'ils';
    let s = `<rect x="${bx}" y="${by}" width="${bw}" height="${bh}" fill="none" stroke="#000" stroke-width="1"/>`;
    const ground = by + bh - 22;
    const top = by + 26;
    const altY = a => ground - (a - D.tdze) / (D.iafAlt + 400 - D.tdze) * (ground - top);
    const xI = bx + 70, xF = bx + 240, xS = bx + 352, xT = bx + 430, xEnd = bx + 470;
    // ground line + runway
    s += `<line x1="${bx + 8}" y1="${ground}" x2="${bx + bw - 8}" y2="${ground}" stroke="#000" stroke-width="1"/><rect x="${xT}" y="${ground - 3}" width="${xEnd - xT}" height="4" fill="#000"/>`;
    s += T(xT + 20, ground + 13, `TDZE ${D.tdze}`, { size: 7.5, anchor: 'middle' });
    // vertical fix lines
    const vline = x => `<line x1="${x}" y1="${by + 31}" x2="${x}" y2="${ground}" stroke="#000" stroke-width=".6"/>`;
    s += vline(xI) + vline(xF) + vline(xS);
    // HILPT symbol at IAF
    s += `<path d="M${xI - 40},${altY(D.iafAlt) - 10} h30 a5,5 0 0 1 0,10 h-30 a5,5 0 0 1 0,-10" fill="none" stroke="#000" stroke-width="1"/>`;
    s += T(xI - 25, altY(D.iafAlt) - 14, `${p3(D.crs + 180)}°`, { size: 6.8, anchor: 'middle' });
    s += T(xI - 6, altY(D.iafAlt) + 14, `${p3(D.crs)}°`, { size: 6.8, anchor: 'end' });
    // path: IAF level, descend to FAF altitude
    const yI = altY(D.iafAlt), yF = altY(D.fafAlt), yS = altY(D.stepAlt), yT = altY(D.tdze + D.tch);
    s += `<path d="M${xI},${f1(yI)} L${xI + 40},${f1(yI)} L${xF - 30},${f1(yF)} L${xF},${f1(yF)}" fill="none" stroke="#000" stroke-width="1.4"/>`;
    s += arrowHead(xI + 20, yI, 90, 4) + altTxt(xI + 26, yI - 7, D.iafAlt, 'min', 8.5);
    s += altTxt(xF - 6, yF - 26, D.fafAlt, 'min', 8.5, 'end');
    // glideslope / glidepath
    s += `<line x1="${xF}" y1="${f1(yF)}" x2="${xT}" y2="${f1(yT)}" stroke="#000" stroke-width="1.4"/>`;
    // FAF symbols: Maltese cross for non-precision FAF, lightning bolt for GS/GP intercept
    s += maltese(xF, yF - 14) + bolt(xF - 14, yF - 3);
    const gx = xF + 18, gy = yF + (yT - yF) * (18 / (xT - xF));
    s += T(gx, gy + 20, ils ? 'GS 3.00°' : 'GP 3.00°', { size: 7.5, bold: true }) + T(gx, gy + 29, `TCH ${D.tch}`, { size: 7.5 });
    // stepdown (LOC / LNAV only)
    s += `<line x1="${xS - 22}" y1="${f1(yS)}" x2="${xS}" y2="${f1(yS)}" stroke="#000" stroke-width=".9" stroke-dasharray="3 2"/>`;
    s += altTxt(xS - 4, yS - 6, D.stepAlt, 'min', 8, 'end');
    s += T(xS + 4, yS - 6, ils ? '*LOC only' : '*LNAV only', { size: 6.5, italic: true });
    if (!ils) {
      // VDP
      const xV = xT - (xT - xS) * Math.min(0.9, D.vdp / D.dS);
      s += `<line x1="${f1(xV)}" y1="${ground - 6}" x2="${f1(xV)}" y2="${ground}" stroke="#000"/>` + T(xV, ground - 9, 'V', { size: 8, bold: true, anchor: 'middle' });
    }
    // fix labels
    const lab = (x, a, b, c) => T(x, by + 12, a, { size: 7.5, bold: true, anchor: 'middle' }) + (b ? T(x, by + 20, b, { size: 6.5, anchor: 'middle' }) : '') + (c ? T(x, by + 28, c, { size: 6.5, anchor: 'middle' }) : '');
    if (ils) {
      s += lab(xI, D.iaf.name, `${D.locId} ${f1(D.dI + D.dmeOff)}`);
      s += lab(xF, D.faf.name, `${D.locId} ${f1(D.dF + D.dmeOff)}`);
      s += lab(xS, `${D.locId} ${f1(D.dS + D.dmeOff)}`, '');
    } else {
      s += lab(xI, D.iaf.name, '(IF)') + lab(xF, D.faf.name, '') + lab(xS, D.step.name, '') + lab(xT + 6, `RW${D.rwy}`, '');
    }
    // distances along bottom
    const dl = (x1, x2, t) => T((x1 + x2) / 2, ground + 13, t, { size: 7, anchor: 'middle' });
    const nm = v => (Math.round(v * 10) / 10).toFixed(1);
    s += dl(xI, xF, `${nm(D.dI - D.dF)} NM`) + dl(xF, xS, `${nm(D.dF - D.dS)} NM`) + dl(xS, xT, `${nm(D.dS)} NM`);
    // missed approach (dashed climb) and icons
    s += `<path d="M${xT - 18},${f1(altY(D.tdze + 260))} q22,-8 40,-40" fill="none" stroke="#000" stroke-width="1" stroke-dasharray="4 2.5"/>`;
    s += maIcons(D, bx + bw - 150, by + 30);
    return s;
  }
  const maltese = (x, y) => `<g transform="translate(${x} ${y})" fill="#000">${[0, 90, 180, 270].map(r => `<path d="M0,-1.2 L-3.2,-6.5 Q0,-5.2 3.2,-6.5 Z" transform="rotate(${r})"/>`).join('')}</g>`;
  const bolt = (x, y) => `<path d="M${x},${y - 7} l5,4 l-2,1 l6,5 l-1,-4 l2,-1 z" fill="#000"/>`;
  function maIcons(D, x, y) {
    const box = (bx, by, icon, l1, l2) => `<rect x="${bx}" y="${by}" width="44" height="40" fill="#fff" stroke="#000" stroke-width=".8"/>${icon}` + T(bx + 22, by + 30, l1, { size: 6.5, anchor: 'middle', bold: true }) + T(bx + 22, by + 37.5, l2 || '', { size: 6, anchor: 'middle' });
    const up = (bx, by) => `<path d="M${bx + 22},${by + 4} l-5,7 h3.5 v9 h3 v-9 h3.5 z" fill="#000"/>`;
    const turnIc = (bx, by) => D.turn === 'right' ? `<path d="M${bx + 16},${by + 21} v-8 q0,-5 6,-5 h4" fill="none" stroke="#000" stroke-width="2.2"/><path d="M${bx + 26},${by + 4} l6,4 l-6,4 z" fill="#000"/>` : `<path d="M${bx + 28},${by + 21} v-8 q0,-5 -6,-5 h-4" fill="none" stroke="#000" stroke-width="2.2"/><path d="M${bx + 18},${by + 4} l-6,4 l6,4 z" fill="#000"/>`;
    const holdIc = (bx, by) => `<rect x="${bx + 10}" y="${by + 7}" width="24" height="12" rx="6" fill="none" stroke="#000" stroke-width="1.6"/>`;
    return box(x, y, up(x, y), String(D.ma1), '') + box(x + 48, y, turnIc(x + 48, y), String(D.ma2), D.kind === 'ils' ? `${p3(D.maHdg)}°` : `${D.hold.name}`) + box(x + 96, y, holdIc(x + 96, y), D.hold.name, '');
  }

  // ---------- minimums
  function minsSvg(D, bx, by, bw) {
    const rowH = 22, cols = [bx, bx + 118, bx + 118 + 100.5, bx + 118 + 201, bx + 118 + 301.5, bx + bw];
    const rows = [];
    const cell = (v) => v;
    const vis = v => FR[v] || v;
    const ceil = h => c100(h);
    if (D.kind === 'ils') {
      rows.push([`S-ILS ${D.rwy}`, [[0, 4, `${D.da}/${D.daVis}    200 (200-½)`]]]);
      const h = D.mda - D.tdze;
      rows.push([`S-LOC ${D.rwy}`, [[0, 2, `${D.mda}/24    ${h} (${ceil(h)}-½)`], [2, 3, `${D.mda}/40  ${h} (${ceil(h)}-¾)`], [3, 4, `${D.mda}/50  ${h} (${ceil(h)}-1)`]]]);
    } else {
      rows.push(['LPV  DA', [[0, 4, `${D.lpv}/${D.daVis}    ${D.lpvHat} (${ceil(D.lpvHat)}-½)`]]]);
      const hv = D.vnav - D.tdze, hl = D.lnav - D.tdze;
      rows.push(['LNAV/VNAV  DA', [[0, 4, `${D.vnav}/40    ${hv} (${ceil(hv)}-¾)`]]]);
      rows.push(['LNAV  MDA', [[0, 2, `${D.lnav}/24    ${hl} (${ceil(hl)}-½)`], [2, 3, `${D.lnav}/40  ${hl} (${ceil(hl)}-¾)`], [3, 4, `${D.lnav}/50  ${hl} (${ceil(hl)}-1)`]]]);
    }
    const hA = D.cA - D.elev, hC = D.cC - D.elev, hD = D.cD - D.elev;
    rows.push(['CIRCLING', [[0, 2, `${D.cA}-1    ${hA} (${ceil(hA)}-1)`], [2, 3, `${D.cC}-1½  ${hC} (${ceil(hC)}-1½)`], [3, 4, `${D.cD}-2  ${hD} (${ceil(hD)}-2)`]]]);
    const h = rowH * (rows.length + 1);
    let s = `<rect x="${bx}" y="${by}" width="${bw}" height="${h}" fill="none" stroke="#000" stroke-width="1"/>`;
    s += T(bx + 6, by + 15, 'CATEGORY', { size: 8.5, bold: true });
    ['A', 'B', 'C', 'D'].forEach((c, i) => { s += T((cols[i + 1] + cols[i + 2]) / 2, by + 15, c, { size: 9, bold: true, anchor: 'middle' }); });
    for (let i = 1; i <= 4; i++) s += `<line x1="${cols[i]}" y1="${by}" x2="${cols[i]}" y2="${by + rowH}" stroke="#000" stroke-width=".6"/>`;
    rows.forEach((r, k) => {
      const ry = by + rowH * (k + 1);
      s += `<line x1="${bx}" y1="${ry}" x2="${bx + bw}" y2="${ry}" stroke="#000" stroke-width=".7"/>` + T(bx + 6, ry + 15, r[0], { size: 8.5, bold: true });
      s += `<line x1="${cols[1]}" y1="${ry}" x2="${cols[1]}" y2="${ry + rowH}" stroke="#000" stroke-width=".6"/>`;
      r[1].forEach(([a, b, t]) => {
        if (b < 4) s += `<line x1="${cols[b + 1]}" y1="${ry}" x2="${cols[b + 1]}" y2="${ry + rowH}" stroke="#000" stroke-width=".6"/>`;
        s += T((cols[a + 1] + cols[b + 1]) / 2, ry + 15, cell(t), { size: 8.3, anchor: 'middle' });
      });
    });
    D._minsH = h;
    return s;
  }

  // ---------- bottom: timing table, lighting, airport sketch
  function bottomSvg(D, bx, by) {
    const h = 96, top = by;
    let s = '';
    // timing table (FAF to MAP) — shown for LOC on ILS charts
    if (D.kind === 'ils') {
      const kts = [60, 90, 120, 150, 180];
      const tx = bx, ty = top + 8;
      s += `<rect x="${tx}" y="${ty}" width="250" height="44" fill="none" stroke="#000" stroke-width=".8"/>`;
      s += T(tx + 4, ty + 11, `FAF to MAP ${D.dF.toFixed(1)} NM`, { size: 7.5, bold: true });
      s += `<line x1="${tx}" y1="${ty + 15}" x2="${tx + 250}" y2="${ty + 15}" stroke="#000" stroke-width=".6"/><line x1="${tx}" y1="${ty + 29}" x2="${tx + 250}" y2="${ty + 29}" stroke="#000" stroke-width=".6"/>`;
      s += T(tx + 4, ty + 25, 'Knots', { size: 7.5 }) + T(tx + 4, ty + 39, 'Min:Sec', { size: 7.5 });
      kts.forEach((k, i) => { const x = tx + 66 + i * 38; s += `<line x1="${x - 8}" y1="${ty + 15}" x2="${x - 8}" y2="${ty + 44}" stroke="#000" stroke-width=".5"/>` + T(x + 11, ty + 25, k, { size: 7.5, anchor: 'middle' }) + T(x + 11, ty + 39, mmss(D.dF / k * 60), { size: 7.5, anchor: 'middle' }); });
      D.timing = kts.map(k => mmss(D.dF / k * 60));
    }
    s += T(bx + 2, top + 66, `HIRL Rwy ${D.rwy}-${recip(D.rwy)}${D.tdzcl ? `   TDZL Rwy ${D.rwy}` : ''}`, { size: 7.3 });
    s += T(bx + 2, top + 76, `REIL Rwy ${recip(D.rwy)}`, { size: 7.3 });
    // airport sketch
    const sx = bx + 262, sw = 258;
    s += `<rect x="${sx}" y="${by}" width="${sw}" height="${h}" fill="none" stroke="#000" stroke-width=".9"/>`;
    s += T(sx + 5, by + 11, `ELEV ${D.elev}`, { size: 7.5, bold: true });
    const cx = sx + sw / 2 + 8, cy = by + h / 2 + 2, L = 50;
    const a = rad(D.crs), ux = Math.sin(a), uy = -Math.cos(a);
    const A = [cx - ux * L / 2, cy - uy * L / 2], B = [cx + ux * L / 2, cy + uy * L / 2];
    s += `<line x1="${f1(A[0])}" y1="${f1(A[1])}" x2="${f1(B[0])}" y2="${f1(B[1])}" stroke="#000" stroke-width="5"/>`;
    // crosswind runway
    const xa = rad(D.crs + 70);
    s += `<line x1="${f1(cx - Math.sin(xa) * 22)}" y1="${f1(cy + Math.cos(xa) * 22)}" x2="${f1(cx + Math.sin(xa) * 22)}" y2="${f1(cy - Math.cos(xa) * 22)}" stroke="#000" stroke-width="3"/>`;
    // approach lights at approach end
    if (D.lights) { s += `<line x1="${f1(A[0])}" y1="${f1(A[1])}" x2="${f1(A[0] - ux * 11.5)}" y2="${f1(A[1] - uy * 11.5)}" stroke="#000" stroke-width="1"/><circle cx="${f1(A[0] - ux * 17)}" cy="${f1(A[1] - uy * 17)}" r="5.5" fill="#fff" stroke="#000"/>` + T(A[0] - ux * 17, A[1] - uy * 17 + 2.5, 'A5', { size: 5.5, bold: true, anchor: 'middle' }); }
    if (D.dspl) s += `<line x1="${f1(A[0] + ux * 5 - uy * 5)}" y1="${f1(A[1] + uy * 5 + ux * 5)}" x2="${f1(A[0] + ux * 5 + uy * 5)}" y2="${f1(A[1] + uy * 5 - ux * 5)}" stroke="#000" stroke-width="1"/>`;
    s += T(A[0] - ux * 6 + uy * 14, A[1] - uy * 6 - ux * 14 + 3, D.rwy, { size: 7.5, bold: true, anchor: 'middle' });
    s += T(B[0] + ux * 6 + uy * 14, B[1] + uy * 6 - ux * 14 + 3, recip(D.rwy), { size: 7.5, bold: true, anchor: 'middle' });
    s += T(cx - uy * 16 + ux * 16, cy + ux * 16 + uy * 16 + 3, `${D.rwyLen} X ${D.rwyW}`, { size: 6.8, anchor: 'middle', rot: textRot(D.crs) });
    s += T(sx + 5, by + h - 6, `TDZE ${D.tdze}`, { size: 7.5, bold: true });
    if (D.dspl) s += T(sx + sw - 5, by + h - 6, `Thld dsplcd ${D.dspl}`, { size: 6.8, anchor: 'end' });
    s += `<path d="M${sx + sw - 14},${by + 20} l4,-10 l4,10 l-4,-3 z" fill="#000"/>`;
    return s;
  }
  function recip(r) {
    const n = parseInt(r, 10), sf = r.replace(/\d/g, '');
    const m = ((n + 18 - 1) % 36) + 1;
    return String(m).padStart(2, '0') + (sf === 'L' ? 'R' : sf === 'R' ? 'L' : '');
  }

  // ---------- plate questions
  function plateQuestions(D) {
    const ils = D.kind === 'ils';
    const Q = [];
    const add = (prompt, correct, wrong, explain) => Q.push({ prompt, ...choiceSet(correct, wrong), explain });
    const cat = pick(['A', 'B', 'C', 'D']);
    if (ils) {
      add(`What is the decision altitude for the ILS?`, `${fmt(D.da)} ft MSL`, [`200 ft MSL`, `${fmt(D.mda)} ft MSL`, `${fmt(D.fafAlt)} ft MSL`, `${fmt(D.da - D.tdze + D.elev + 100)} ft MSL`],
        `Read the S-ILS ${D.rwy} line: "${D.da}/${D.daVis}" is the DA (${D.da} ft MSL) and the visibility (RVR ${D.daVis}00). The "200" after it is the height above touchdown (HAT), and "(200-½)" is the military-style ceiling and visibility.`);
      const h = D.mda - D.tdze;
      const v = { A: ['24', '½ SM'], B: ['24', '½ SM'], C: ['40', '¾ SM'], D: ['50', '1 SM'] }[cat];
      add(`You're flying Category ${cat}. The glideslope is out of service. What are your minimums?`, `MDA ${fmt(D.mda)} ft, RVR ${v[0]}00 (${v[1]})`, [`DA ${fmt(D.da)} ft, RVR ${D.daVis}00`, `MDA ${fmt(D.cat[cat].m)} ft (circling)`, `MDA ${fmt(h)} ft, RVR ${v[0]}00`, `DA ${fmt(D.mda)} ft, RVR 1800`],
        `Without the glideslope it's a localizer approach. Use the S-LOC ${D.rwy} line for Category ${cat}: MDA ${D.mda}, RVR ${v[0]}00 (${v[1]}). The ${h} is the height above touchdown.`);
      add(`Before you reach ${D.locId} ${f1(D.dS + D.dmeOff)} DME on the localizer approach, how low can you descend?`, `${fmt(D.stepAlt)} ft MSL`, [`${fmt(D.mda)} ft MSL`, `${fmt(D.fafAlt)} ft MSL`, `${fmt(D.da)} ft MSL`],
        `The profile shows a stepdown fix at ${D.locId} ${f1(D.dS + D.dmeOff)} DME with ${D.stepAlt} underlined and marked "LOC only." Underlined means minimum altitude, so stay at or above ${D.stepAlt} until passing that fix, then descend to the MDA.`);
      add(`The DME fails while you're flying the localizer at 90 knots groundspeed. How long from the FAF to the missed approach point?`, D.timing[1], [D.timing[0], D.timing[2], D.timing[3]],
        `Use the timing table: FAF to MAP ${D.dF} NM. At 90 knots it's ${D.timing[1]}. Start timing when you cross the FAF (${D.faf.name}).`);
      add(`Arriving from ${D.vorId} VORTAC on the feeder route, do you fly the hold-in-lieu of procedure turn at ${D.iaf.name}?`, `No. The route is marked NoPT, so proceed straight in`, [`Yes. Always fly the course reversal at the IAF`, `Only if you're above ${fmt(D.iafAlt)}`, `Yes, one turn in the hold to slow down`],
        `"NoPT" on the feeder means no procedure turn. Don't fly the course reversal without a clearance from ATC (14 CFR 91.175(j)). Pilots arriving from other directions without vectors would fly the hold-in-lieu of PT.`);
      add(`How is the missed approach holding fix ${D.hold.name} defined?`, `${D.vorId} VORTAC R-${p3(D.holdRad)} at ${D.holdDme} DME`, [`${D.locId} ${D.holdDme} DME on the localizer`, `${D.vorId} VORTAC R-${p3(D.holdRad + 180)} at ${D.holdDme} DME`, `${D.vorId} VORTAC R-${p3(D.maHdg)} at ${D.holdDme} DME`],
        `The missed approach text and the plan view both show ${D.hold.name} at the intersection of ${D.vorId} R-${p3(D.holdRad)} and ${D.holdDme} DME.`);
      add(`What does the localizer box in the plan view tell you?`, `LOC ${D.locF}, ident ${D.locId}, DME channel ${D.locCh}`, [`LOC ${D.vorF}, ident ${D.vorId}, DME channel ${D.vorCh}`, `LOC ${D.locF}, ident ${D.vorId}, DME channel ${D.locCh}`, `VOR ${D.locF}, ident ${D.locId}`],
        `The box shows the localizer frequency (${D.locF}), the identifier (${D.locId}) with its Morse code, and the paired DME channel (${D.locCh}). Always identify the localizer before using it.`);
      if (D.lights) add(`The MALSR is NOTAMed out of service. What visibility do you need for the ILS?`, 'RVR 4000', [`RVR ${D.daVis}00`, 'RVR 5000', 'RVR 1800', '1 SM'],
        `The notes box says: for an inoperative MALSR, increase S-ILS ${D.rwy} visibility to RVR 4000 (and S-LOC to RVR 5000). The DA stays the same.`);
      add(`The missed approach says to hold at ${D.hold.name}. What's the MSA if you're on the ${D.vorId} R-${p3(D.holdRad)}?`, `${fmt(msaFor(D, D.holdRad))} ft`, [`${fmt(msaFor(D, D.holdRad + 180))} ft`, `${fmt(D.ma2)} ft`, `${fmt(D.iafAlt)} ft`, `${fmt(msaFor(D, D.holdRad) + 1000)} ft`, `${fmt(msaFor(D, D.holdRad) - 1000)} ft`],
        `The MSA circle is centered on ${D.vorId}. Sector boundaries are labeled with bearings TO the facility. On R-${p3(D.holdRad)} you're ${p3(D.holdRad)}° from the station, which falls in the ${fmt(msaFor(D, D.holdRad))} ft sector. MSA gives 1,000 ft of obstacle clearance within 25 NM, for emergencies only.`);
    } else {
      add(`What is the LPV decision altitude?`, `${fmt(D.lpv)} ft MSL`, [`${fmt(D.vnav)} ft MSL`, `${fmt(D.lnav)} ft MSL`, `${fmt(D.lpvHat)} ft MSL`],
        `The LPV DA line reads "${D.lpv}/${D.daVis}": DA ${D.lpv} ft MSL with RVR ${D.daVis}00. ${D.lpvHat} is the height above touchdown.`);
      add(`Before the FAF, your GPS annunciates LNAV instead of LPV. What are your minimums (Category ${cat === 'D' ? 'A' : cat})?`, `MDA ${fmt(D.lnav)} ft`, [`DA ${fmt(D.lpv)} ft`, `DA ${fmt(D.vnav)} ft`, `MDA ${fmt(D.cA)} ft`],
        `Fly the minimums for the level of service the GPS annunciates. LNAV has no vertical guidance, so use the LNAV MDA (${D.lnav}). Re-brief before the FAF. If it downgrades after the FAF, most WAAS units let you continue to LNAV minimums only if they annunciate it; when in doubt, go missed.`);
      add(`What do "WAAS CH ${D.waas}" and "${D.waasId}" in the briefing strip mean?`, 'The WAAS channel number and the approach ID, used to select and verify the approach in some GPS units', ['The localizer frequency and identifier', 'The ATIS channel and the airport ID', 'The GPS satellite numbers required'],
        `Some WAAS receivers can select an approach with its 5-digit channel. The approach ID (${D.waasId}) identifies the final approach segment data. Most pilots load the approach by name, but you should know what they are.`);
      add(`It's -22°C at the airport and your airplane has an uncompensated Baro-VNAV system. Can you use the LNAV/VNAV minimums?`, 'No. The note says LNAV/VNAV is NA below -15°C', ['Yes, temperature doesn\'t affect VNAV', 'Yes, if you add 60 ft to the DA', 'Only during daylight'],
        `Cold air makes a barometric altimeter read higher than you actually are, so a Baro-VNAV glidepath would be too low. The note restricts LNAV/VNAV below -15°C for uncompensated systems. A WAAS LPV path isn't affected the same way.`);
      add(`Arriving at ${D.side[0].name} from the side, do you fly the hold-in-lieu of procedure turn at ${D.iaf.name}?`, `No. The route from ${D.side[0].name} is NoPT`, ['Yes, always at the IF', `Yes, if you're above ${fmt(D.iafAlt)}`, 'Only if ATC says "straight in"'],
        `This is a "T" design. The side IAFs (${D.side[0].name} and ${D.side[1].name}) are marked NoPT, so you turn onto final at ${D.iaf.name} without a course reversal. You'd fly the hold only from the straight-in IAF when you need to reverse course, or if ATC clears you for it.`);
      add(`What does the "V" in the profile view mean?`, 'Visual descent point: don\'t descend below the MDA before it unless you can make a normal descent to land', ['VOR station location', 'Visual approach is required', 'VNAV glidepath begins'],
        `The VDP is a point on the final approach from which a normal descent from the MDA to the runway can begin. It's for LNAV minimums. Descending below the MDA before the VDP may put you below a safe path.`);
      add(`What is the four-pointed star symbol at ${D.faf.name}?`, 'A fly-by waypoint', ['A fly-over waypoint', 'A compulsory reporting point', 'A VOR'],
        `A four-pointed star is a fly-by waypoint: the GPS leads the turn. A fly-over waypoint has the star inside a circle, and you must cross it before turning.`);
    }
    add(`What does it mean that ${fmt(D.fafAlt)} is underlined in the profile view?`, 'Minimum altitude: cross at or above it', ['Mandatory altitude: cross exactly at it', 'Maximum altitude: cross at or below it', 'Recommended altitude only'],
      'An underline means minimum (at or above), an overline means maximum (at or below), and both lines mean mandatory. This matches the FAA Terminal Procedures legend.');
    add(`What is the touchdown zone elevation, and what is the airport elevation?`, `TDZE ${D.tdze}, airport ${D.elev}`, [`TDZE ${D.elev}, airport ${D.tdze}`, `TDZE ${D.tch}, airport ${D.elev}`, `TDZE ${D.tdze}, airport ${D.ldg}`],
      `Both are in the briefing strip. TDZE is the highest elevation in the first 3,000 ft of the landing surface; straight-in minimums use it for HAT. Circling minimums use the airport elevation for HAA.`);
    const c = cat, hA = D.cat[c].m - D.elev;
    add(`You're Category ${c} and need to circle. What are your minimums, and what is ${hA} measured from?`, `MDA ${fmt(D.cat[c].m)}, ${FR[D.cat[c].v] || D.cat[c].v} SM; ${hA} ft above the airport elevation`, [`MDA ${fmt(D.cat[c].m)}, ${FR[D.cat[c].v] || D.cat[c].v} SM; ${hA} ft above the touchdown zone`, `MDA ${fmt(D.mda)}, ½ SM; height above touchdown`, `MDA ${fmt(hA)}, ${FR[D.cat[c].v] || D.cat[c].v} SM; height above airport`],
      `Read the CIRCLING line for Category ${c}: MDA ${D.cat[c].m} with ${FR[D.cat[c].v] || D.cat[c].v} SM visibility. For circling, the second number is HAA, height above airport elevation (${D.elev}).`);
    add(`What is the first thing the missed approach tells you to do?`, `Climb to ${fmt(D.ma1)}`, [`Climbing ${D.turn} turn to ${fmt(D.ma2)}`, `Direct ${D.hold.name} and hold`, `Climb to ${fmt(D.msaLo)}`],
      `Missed approach: ${missedText(D)} The icons in the profile view show the same steps in order. Brief it before the approach.`);
    if (D.ana) add(`What does the black "A" symbol with "NA" in the notes box mean?`, 'Alternate minimums are not authorized: you can\'t list this airport as an alternate', ['The approach is not authorized at night', 'Takeoff minimums are not standard', 'ATIS is not available'],
      `▲A with NA means alternate minimums not authorized (often because there's no weather reporting or the facility isn't monitored). A plain ▲A means non-standard alternate minimums; look them up in the front of the Terminal Procedures book.`);
    if (D.tko) add(`What does the black triangle with a "T" in the notes box mean?`, 'Takeoff minimums are not standard and/or a departure procedure is published', ['Tower is part time', 'The TDZE is different from airport elevation', 'Terrain is higher than the MSA'],
      `▼T means there are non-standard takeoff minimums or departure procedures for this airport, listed in the front of the Terminal Procedures book. Under Part 91 they're not mandatory, but they're the obstacle-safe way out.`);
    if (D.remote) add(`You can't get the local altimeter setting. What happens to the approach?`, `Use the ${D.remote} altimeter setting and raise all DA and MDA by 60 ft${ils ? '' : '; LPV and LNAV/VNAV are NA'}`, ['The approach is not authorized', 'Use 29.92 and fly the published minimums', `Use the ${D.remote} setting with no change to minimums`],
      `The notes box gives a remote altimeter source and an adjustment: increase all DA and MDA by 60 ft${ils ? '' : ', and vertically guided minimums (LPV and LNAV/VNAV) aren\'t authorized'}.`);
    if (D.circNA) add(`You're planning to circle to land. Is there any restriction?`, `Yes. Circling is not authorized ${D.circNA} of Rwy ${D.rwy}`, ['No. Circling is authorized in all directions', 'Circling is only allowed for Category A', 'Circling requires a tower'],
      `The notes say "Circling NA ${D.circNA} of Rwy ${D.rwy}," usually because of terrain or obstacles. Plan your circling maneuver on the other side.`);
    add(`How much runway is available for landing on Runway ${D.rwy}?`, `${fmt(D.ldg)} ft`, [`${fmt(D.rwyLen)} ft`, `${fmt(D.ldg - 1000)} ft`, `${fmt(D.rwyW * 10)} ft`],
      `The briefing strip shows "Rwy Idg ${D.ldg}": landing distance available.${D.dspl ? ` The runway is ${D.rwyLen} ft long, but the threshold is displaced ${D.dspl} ft (see the airport sketch).` : ''}`);
    add(`Which frequency would you use to talk to the tower?`, D.comm.twr, [D.comm.gnd, D.comm.atis, D.comm.unicom, D.comm.clnc],
      `The communications row in the briefing strip lists ATIS, approach, tower (${D.comm.twr}), ground, clearance delivery, and UNICOM in the order you'd use them.${D.twrHrs ? ' The asterisk means the tower is part time; check the Chart Supplement for hours and use the tower frequency as CTAF when it\'s closed.' : ''}`);
    return Q;
  }

  function genPlateDrill(kind) {
    const D = genApproach(kind);
    const svg = plateSvg(D);
    const q = pick(plateQuestions(D));
    return { visual: `<div class="plate-wrap">${svg}</div><button class="btn ghost small" data-act="zoom">🔍 Enlarge chart</button>`, prompt: q.prompt, choices: q.choices, answer: q.answer, explain: q.explain };
  }

  // ---------- Chart Supplement (FAA "Airport/Facility Directory" format)
  function genSupplement() {
    const ap = pick(AIRPORTS);
    const elev = R(1, 260) * 10 + R(0, 9);
    const tpa = elev + 1000;
    const rwyN = R(1, 18);
    const r1 = String(rwyN).padStart(2, '0'), r2 = String(rwyN + 18).padStart(2, '0');
    const len = R(40, 90) * 100 + R(0, 9) * 10, wid = pick([75, 100, 150]);
    const xN = ((rwyN + R(4, 9) - 1) % 18) + 1;
    const x1 = String(xN).padStart(2, '0'), x2 = String(xN + 18).padStart(2, '0');
    const xLen = R(25, 45) * 100, xWid = pick([50, 60, 75]);
    const rgt = pick([r1, r2]);
    const towered = Math.random() < 0.6;
    const hrsZ = [R(13, 15), R(3, 5)];
    const twr = `${R(118, 120)}.${R(0, 9)}`, ctaf = towered ? twr : pick(['122.8', '123.0', '122.725']);
    const atis = `${R(124, 135)}.${pick(['05', '25', '45', '65', '75', '85'])}`;
    const unicom = '122.95';
    const fuel = pick(['100LL', '100LL, JET A', '100LL, JET A+', 'JET A']);
    const [vn, vid] = pick(VORS);
    const vf = (R(112, 117) + R(0, 9) / 10).toFixed(1);
    const vb = R(0, 71) * 5, vd = R(30, 140) / 10;
    const vr = R(15, 20);
    const dir = pick(['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW']), dmi = R(2, 9);
    const pcl = Math.random() < 0.6;
    const gs = pick(['3.0', '3.0', '3.5']), tch = R(36, 60);
    const dsp = Math.random() < 0.5 ? R(2, 5) * 100 : 0;
    const surf = pick(['ASPH', 'ASPH-GRVD', 'CONC-GRVD']);
    const wt = R(20, 60);
    const ldl = len - dsp;
    const latS = `N${ap.lat.replace("'", '')}.${R(10, 99)}´`, lonS = `W${ap.lon}.${R(10, 99)}´`;
    const z = (n) => String(n).padStart(2, '0') + '00';
    const hrs = `${z(hrsZ[0])}–${z(hrsZ[1])}Z‡`;
    const locStart = String((hrsZ[0] - 8 + 24) % 24).padStart(2, '0') + '00', locEnd = String((hrsZ[1] - 8 + 24) % 24).padStart(2, '0') + '00';
    const lines = [];
    const L = (txt, cls = '') => lines.push(`<div class="cs-l ${cls}">${txt}</div>`);
    const html = `
      <div class="cs-sheet" role="img" aria-label="Practice Chart Supplement entry for ${ap.n}">
        <div class="cs-head"><span>${ap.st}</span><span class="cs-prac">PRACTICE · NOT FOR NAVIGATION</span></div>
        <div class="cs-entry">
          <div class="cs-row"><span><b>${ap.city}</b></span></div>
          <div class="cs-row cs-name"><span><b>${ap.n}</b>  (${ap.id})(K${ap.id})  ${dmi} ${dir}  UTC–8(–7DT)  ${latS} ${lonS}</span><span class="cs-r">SEATTLE</span></div>
          <div class="cs-row cs-i1"><span>${elev}  B  TPA—${tpa}(1000)  NOTAM FILE ${ap.id}</span><span class="cs-r">H–1C, L–1B<br>IAP, AD</span></div>
          <div class="cs-row cs-i1"><span><b>RWY ${r1}–${r2}:</b> H${len}X${wid} (${surf})  S–${wt}, D–${wt + 30}  HIRL</span></div>
          <div class="cs-row cs-i2"><span><b>RWY ${r1}:</b> ${towered ? 'MALSR. ' : 'REIL. '}PAPI(P4L)—GA ${gs}° TCH ${tch}´.${dsp ? ` Thld dsplcd ${dsp}´.` : ''} Trees.${rgt === r1 ? ' Rgt tfc.' : ''}</span></div>
          <div class="cs-row cs-i2"><span><b>RWY ${r2}:</b> REIL. PAPI(P4L)—GA 3.0° TCH ${tch + R(-6, 6)}´. Road.${rgt === r2 ? ' Rgt tfc.' : ''}</span></div>
          <div class="cs-row cs-i1"><span><b>RWY ${x1}–${x2}:</b> H${xLen}X${xWid} (ASPH)  S–12.5  MIRL</span></div>
          <div class="cs-row cs-i2"><span><b>RWY ${x1}:</b> Tree.  <b>RWY ${x2}:</b> Fence. Rgt tfc.</span></div>
          ${dsp ? `<div class="cs-row cs-i1"><span><b>RUNWAY DECLARED DISTANCE INFORMATION</b></span></div><div class="cs-row cs-i2"><span><b>RWY ${r1}:</b> TORA–${len} TODA–${len} ASDA–${len} LDA–${ldl}</span></div>` : ''}
          <div class="cs-row cs-i1"><span><b>SERVICE:</b>  S4  <b>FUEL</b>  ${fuel}  <b>OX</b> 1, 2${(pcl && towered) || !towered ? `  <b>LGT</b> ${pcl && towered ? `When ATCT clsd ACTVT MALSR Rwy ${r1}; HIRL Rwy ${r1}–${r2}—CTAF.` : `ACTVT REIL Rwy ${r1}; HIRL Rwy ${r1}–${r2}—CTAF.`}` : ''}</span></div>
          <div class="cs-row cs-i1"><span><b>AIRPORT REMARKS:</b> Attended ${z(hrsZ[0])}–${z(hrsZ[1])}Z‡. Deer and elk on and invof arpt. Glider ops on and invof arpt weekends. Rwy ${x1}–${x2} CLOSED to acft over 12,500 lbs.</span></div>
          <div class="cs-row cs-i1"><span><b>AIRPORT MANAGER:</b> 360-555-0${R(100, 199)}</span></div>
          <div class="cs-row cs-i1"><span><b>WEATHER DATA SOURCES:</b> ASOS ${R(118, 135)}.${pick(['025', '275', '675', '125'])} (360) 555–0${R(200, 299)}.</span></div>
          <div class="cs-row cs-i1"><span><b>COMMUNICATIONS: CTAF</b> ${ctaf}  ${towered ? `<b>ATIS</b> ${atis}  ` : ''}<b>UNICOM</b> ${unicom}</span></div>
          <div class="cs-row cs-i2"><span>® <b>SEATTLE APP/DEP CON</b> ${R(119, 128)}.${R(0, 9)}</span></div>
          ${towered ? `<div class="cs-row cs-i2"><span><b>TOWER</b> ${twr} (${hrs})  <b>GND CON</b> 121.${R(6, 9)}  <b>CLNC DEL</b> 121.${R(6, 9)}5</span></div>` : ''}
          <div class="cs-row cs-i1"><span><b>AIRSPACE:</b> ${towered ? `CLASS D svc ${hrs} other times CLASS E.` : 'CLASS E svc continuous.'}</span></div>
          <div class="cs-row cs-i1"><span><b>RADIO AIDS TO NAVIGATION:</b> NOTAM FILE ${vid}.</span></div>
          <div class="cs-row cs-i2"><span>${vn} (H) VORTACW ${vf}  ${vid}  Chan ${dmeChan(Number(vf))}  ${n360(vb) ? '' : ''}N47°${R(10, 59)}.${R(10, 99)}´ W122°${R(10, 59)}.${R(10, 99)}´  ${p3(vb)}° ${vd} NM to fld. ${R(100, 3000)}/${vr}E.</span></div>
        </div>
      </div>`;
    const Q = [];
    const add = (prompt, correct, wrong, explain) => Q.push({ prompt, ...choiceSet(correct, wrong), explain });
    add(`What is the traffic pattern altitude?`, `${fmt(tpa)} ft MSL (1,000 ft AGL)`, [`${fmt(elev)} ft MSL`, `1,000 ft MSL`, `${fmt(tpa + 1000)} ft MSL (1,000 ft AGL)`], `"TPA—${tpa}(1000)" means traffic pattern altitude ${tpa} ft MSL, 1,000 ft above the airport elevation (${elev}).`);
    add(`Which runway(s) use right traffic?`, `Rwy ${rgt} and Rwy ${x2}`, [`Rwy ${rgt === r1 ? r2 : r1} and Rwy ${x1}`, `All runways (standard)`, `Rwy ${x1} only`], `Look for "Rgt tfc." in each runway end's remarks. Here it's listed for Rwy ${rgt} and Rwy ${x2}; all others use the standard left pattern.`);
    add(`How long and wide is Runway ${r1}–${r2}, and what's it made of?`, `${fmt(len)} by ${wid} ft, ${surf.replace('-GRVD', ', grooved').replace('ASPH', 'asphalt').replace('CONC', 'concrete')}`, [`${fmt(wid * 100)} by ${len} ft, asphalt`, `${fmt(xLen)} by ${xWid} ft, asphalt`, `${fmt(len)} by ${wid} ft, turf`], `"H${len}X${wid} (${surf})": H = hard surface, length × width in feet, then the surface type.`);
    if (dsp) add(`How much runway is available for landing on Runway ${r1}?`, `${fmt(ldl)} ft`, [`${fmt(len)} ft`, `${fmt(len + dsp)} ft`, `${fmt(dsp)} ft`], `The threshold is displaced ${dsp} ft, and the declared distances list LDA (landing distance available) as ${ldl} ft.`);
    if (towered) {
      add(`The tower hours are ${hrs}. When is the tower open in local time?`, `${locStart} to ${locEnd} local, all year`, [`${z(hrsZ[0])} to ${z(hrsZ[1])} local`, `${String((hrsZ[0] - 7 + 24) % 24).padStart(2, '0')}00 to ${String((hrsZ[1] - 7 + 24) % 24).padStart(2, '0')}00 local in summer only`, 'Continuously'], `The airport is UTC–8 (–7 during daylight time). The ‡ means the Zulu times shift one hour earlier during daylight saving time, so the local hours stay the same: ${locStart}–${locEnd}.`);
      add(`The tower is closed. Which frequency do you use, and what airspace are you in?`, `CTAF ${ctaf}; Class E`, [`UNICOM ${unicom}; Class G`, `CTAF ${ctaf}; Class D`, `121.5; Class E`], `When the tower is closed, use the CTAF (${ctaf}, the tower frequency). The AIRSPACE line says Class D during tower hours, "other times CLASS E."`);
      if (pcl) add(`Arriving at night after the tower closes, how do you turn on the runway lights?`, `Click the mic on the CTAF (${ctaf})`, [`Call UNICOM ${unicom}`, 'They are on continuously', `Call Seattle Approach`], `"When ATCT clsd ACTVT MALSR Rwy ${r1}; HIRL Rwy ${r1}–${r2}—CTAF" means pilot-controlled lighting on the CTAF: typically 7 clicks within 5 seconds for high intensity, 5 for medium, 3 for low (AIM 2-1-9).`);
    } else {
      add(`Which frequency do you use to self-announce in the pattern?`, `CTAF ${ctaf}`, [`UNICOM ${unicom}`, '121.5', `ASOS frequency`], `The COMMUNICATIONS line lists the CTAF (${ctaf}). UNICOM (${unicom}) is for things like fuel and services.`);
    }
    add(`Where is the airport relative to the ${vid} VORTAC?`, `On the ${p3(vb)} radial, ${vd} NM from the VORTAC`, [`On the ${p3(vb + 180)} radial, ${vd} NM from the VORTAC`, `${vd} NM ${dir} of the city`, `On the ${p3(vb)} radial, ${Math.round(vd * 10)} NM away`], `"${p3(vb)}° ${vd} NM to fld" gives the bearing and distance from the navaid to the field. The airport is on the ${p3(vb)} radial at ${vd} NM. The "(H)" means a high-altitude service volume.`);
    add(`What fuel is available?`, fuel, shuffle(['100LL', '100LL, JET A', 'JET A', 'MOGAS', 'None']).filter(f => f !== fuel), `The SERVICE line lists FUEL: ${fuel}. "OX 1, 2" are oxygen services and "S4" is the service code for repair capability.`);
    add(`What does "${dmi} ${dir}" after the airport identifier mean?`, `The airport is ${dmi} NM ${dir} of ${ap.city.toLowerCase().replace(/\b\w/g, c => c.toUpperCase())}`, [`Runway ${dmi} is on the ${dir} side`, `The VOR is ${dmi} NM ${dir}`, `Magnetic variation`], 'It\'s the airport\'s distance and direction from the city it\'s listed under.');
    add(`What visual glide slope indicator does Runway ${r1} have, and what's the angle?`, `A 4-light PAPI on the left, ${gs}°`, [`A VASI, ${gs}°`, `A 2-light PAPI on the right, 3.0°`, `MALSR, ${gs}°`], `"PAPI(P4L)—GA ${gs}° TCH ${tch}´" means a 4-box PAPI on the left side, glide angle ${gs}°, threshold crossing height ${tch} ft.`);
    add(`What does "B" after the airport elevation mean?`, 'The airport has a rotating beacon', ['There\'s a Class B airspace nearby', 'Fuel type B is available', 'Runway lights are on a timer'], `Elevation ${elev}, then "B" for rotating beacon (sunset to sunrise), then TPA.`);
    const q = pick(Q);
    return { visual: html, prompt: q.prompt, choices: q.choices, answer: q.answer, explain: q.explain + ' (Format follows the FAA Chart Supplement legend.)' };
  }

  // ---------- HSI
  const IC = { bezel: '#2b303a', face: '#0b0e13', white: '#f3f4f6', dim: '#9aa3b2', yellow: '#f5c542', mag: '#d65bd1', cyan: '#4fd1ff', green: '#3ddc84' };
  function card(cx, cy, r, hdg) {
    let s = '';
    for (let d = 0; d < 360; d += 5) {
      const len = d % 30 === 0 ? 12 : d % 10 === 0 ? 8 : 5;
      s += `<line x1="${cx}" y1="${cy - r}" x2="${cx}" y2="${cy - r + len}" stroke="${IC.white}" stroke-width="${d % 10 === 0 ? 2 : 1}" transform="rotate(${d - hdg} ${cx} ${cy})"/>`;
    }
    ['N', '3', '6', 'E', '12', '15', 'S', '21', '24', 'W', '30', '33'].forEach((l, i) => {
      s += `<text x="${cx}" y="${cy - r + 27}" fill="${IC.white}" font-size="14" font-weight="700" text-anchor="middle" transform="rotate(${i * 30 - hdg} ${cx} ${cy})">${l}</text>`;
    });
    return s;
  }
  function hsiSvg(hdg, crs, ind, bug) {
    const cx = 150, cy = 150, r = 118;
    const rel = crs - hdg;
    let dots = '';
    for (let k = -2; k <= 2; k++) if (k) dots += `<circle cx="${cx + k * 26}" cy="${cy}" r="4" fill="none" stroke="${IC.white}" stroke-width="1.6"/>`;
    const dev = ind.dev / 10 * 52; // full scale = 2 dots
    const flag = ind.flag === 'TO' ? `<path d="M${cx},${cy - 42} l-8,12 h16 z" fill="${IC.white}"/>` : ind.flag === 'FROM' ? `<path d="M${cx},${cy + 42} l-8,-12 h16 z" fill="${IC.white}"/>` : '';
    return `<svg viewBox="0 0 300 310" class="drill-svg inst" role="img" aria-label="Horizontal situation indicator: heading ${p3(hdg)}, course ${p3(crs)}, ${ind.flag}" font-family="${FONT}">
      <circle cx="${cx}" cy="${cy}" r="${r + 26}" fill="${IC.bezel}"/><circle cx="${cx}" cy="${cy}" r="${r + 18}" fill="${IC.face}"/>
      ${[45, 135, 225, 315].map(a => `<line x1="${cx}" y1="${cy - r - 18}" x2="${cx}" y2="${cy - r - 8}" stroke="${IC.white}" stroke-width="2.5" transform="rotate(${a} ${cx} ${cy})"/>`).join('')}
      ${card(cx, cy, r, hdg)}
      <path d="M${cx},${cy - r - 4} l-7,-11 h14 z" fill="${IC.white}"/>
      <g transform="rotate(${bug - hdg} ${cx} ${cy})"><path d="M${cx - 9},${cy - r - 1} v-9 h5 l4,6 l4,-6 h5 v9 z" fill="${IC.cyan}"/></g>
      <g transform="rotate(${rel} ${cx} ${cy})">
        ${dots}
        <path d="M${cx},${cy - r + 30} l-9,14 h6 v34 h6 v-34 h6 z" fill="${IC.mag}"/>
        <rect x="${cx - 3}" y="${cy + 46}" width="6" height="${r - 78}" fill="${IC.mag}"/>
        <rect x="${f1(cx - 3 + dev)}" y="${cy - 42}" width="6" height="84" fill="${IC.mag}"/>
        ${flag}
      </g>
      <g transform="translate(${cx} ${cy})"><path d="M0,-16 L2.5,-5 L18,2 L18,5 L2.5,2 L2,11 L7,14 L7,16 L0,14.5 L-7,16 L-7,14 L-2,11 L-2.5,2 L-18,5 L-18,2 L-2.5,-5 Z" fill="${IC.white}"/></g>
      <text x="16" y="300" fill="${IC.dim}" font-size="11">HDG ${p3(hdg)}</text><text x="284" y="300" fill="${IC.mag}" font-size="11" text-anchor="end">CRS ${p3(crs)}</text>
    </svg>`;
  }
  function vorIndication(radial, obs) {
    const diff = ((radial - obs) % 360 + 540) % 360 - 180;
    const flag = Math.abs(diff) < 90 ? 'FROM' : 'TO';
    const ang = flag === 'FROM' ? Math.abs(diff) : 180 - Math.abs(diff);
    const sgn = Math.sin(rad(radial - obs)) > 0 ? -1 : 1;
    return { flag, dev: sgn * Math.min(10, ang) };
  }
  function hsiMap(obs, points, highlight, ident) {
    const cx = 130, cy = 130, CH = { paper: '#f6f1e3', blue: '#1f5fae', mag: '#a3247f', ink: '#1d2433' };
    const pt = (r, a) => [cx + r * Math.sin(rad(a)), cy - r * Math.cos(rad(a))];
    const [x1, y1] = pt(120, obs), [x2, y2] = pt(120, obs + 180);
    const id = 'hm' + (uid++);
    const ps = points.map(p => { const [x, y] = pt(p.dist, p.radial); const hl = p.letter === highlight; return `<g transform="translate(${f1(x)} ${f1(y)}) rotate(${p.hdg})"><path d="M0,-11 L2,-4 L10,1 L10,3 L2,1 L1.5,7 L4.5,9 L4.5,10.5 L0,9.5 L-4.5,10.5 L-4.5,9 L-1.5,7 L-2,1 L-10,3 L-10,1 L-2,-4 Z" fill="${hl ? '#2e7d32' : CH.ink}"/></g><text x="${f1(x + 13)}" y="${f1(y - 8)}" font-size="13" font-weight="800" fill="${hl ? '#2e7d32' : CH.ink}">${p.letter}</text>`; }).join('');
    return `<svg viewBox="0 0 260 260" class="drill-svg chart" role="img" aria-label="Map of positions around the VOR" font-family="${FONT}">
      <defs><marker id="${id}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="${CH.mag}"/></marker></defs>
      <rect width="260" height="260" fill="${CH.paper}"/><path d="M244,14 l6,16 l-6,-4 l-6,4 z" fill="${CH.ink}"/><text x="244" y="44" font-size="10" text-anchor="middle" fill="${CH.ink}" font-weight="700">N</text>
      <line x1="${f1(x2)}" y1="${f1(y2)}" x2="${f1(x1)}" y2="${f1(y1)}" stroke="${CH.mag}" stroke-width="2" stroke-dasharray="6 4" marker-end="url(#${id})"/>
      ${vortac(cx, cy).replace(/#fff/g, CH.paper).replace(/#000/g, CH.blue)}<text x="${cx + 14}" y="${cy + 22}" font-size="10" fill="${CH.blue}" font-weight="700">${ident}</text>
      ${ps}</svg>`;
  }
  function genHsi() {
    const crs = R(0, 35) * 10;
    const ident = pick(VORS)[1];
    const letters = ['A', 'B', 'C', 'D'];
    const offs = shuffle([35, -35, 145, -145].map(o => o + R(-12, 12)));
    const points = offs.map((o, i) => ({ letter: letters[i], radial: n360(crs + o), dist: R(76, 102) }));
    const target = pick(points);
    const ind = vorIndication(target.radial, crs);
    // heading is arbitrary on a VOR, but an HSI shows it; give each airplane a different heading
    points.forEach(p => { p.hdg = R(0, 35) * 10; });
    const hdg = target.hdg;
    const svg = hsiSvg(hdg, crs, ind, n360(hdg + R(-4, 4) * 10));
    const side = ind.dev < 0 ? 'left' : 'right';
    return {
      visual: `<div class="drill-pair">${svg}${hsiMap(crs, points, null, ident)}</div>`,
      prompt: `Your HSI is set to the ${ident} VOR. Which airplane is you? (Check both position and heading.)`,
      choices: letters.map(l => `Airplane ${l}`), answer: letters.indexOf(target.letter),
      explain: `On an HSI the card rotates with your heading (${p3(hdg)}), so the course needle and deviation bar show the picture as you'd see it from above. Course ${p3(crs)} with a ${ind.flag} indication puts you on the ${ind.flag === 'FROM' ? 'far' : 'near'} side of the station, and the deviation bar ${side} of center means the course line is to the ${side} of the course arrow, so you're ${side === 'left' ? 'right' : 'left'} of course. Airplane ${target.letter} matches the position and is heading ${p3(hdg)}.`,
      after: `<div class="drill-pair">${svg}${hsiMap(crs, points, target.letter, ident)}</div>`
    };
  }

  // ---------- register
  const D = window.Drills;
  D.TYPES.plate = { name: 'ILS approach plate', icon: '🛬', desc: 'FAA-format ILS or LOC plate: briefing strip, plan and profile views, minimums.', gen: () => genPlateDrill('ils') };
  D.TYPES['rnav-plate'] = { name: 'RNAV (GPS) approach plate', icon: '🛰️', desc: 'FAA-format RNAV plate: LPV, LNAV/VNAV, and LNAV minimums, T-design IAFs, VDP.', gen: () => genPlateDrill('rnav') };
  D.TYPES['chart-supp'] = { name: 'Chart Supplement', icon: '📘', desc: 'Read an FAA-format airport entry: runways, TPA, lighting, frequencies, tower hours.', gen: genSupplement };
  D.TYPES.hsi = { name: 'HSI: where am I?', icon: '🧭', desc: 'Read a horizontal situation indicator and find your position and heading.', gen: genHsi };
  D.TYPES['vor-radial'].icon = '📡';
  const addTo = (mid, types) => types.forEach(t => { if (!D.FOR_MODULE[mid].includes(t)) D.FOR_MODULE[mid].push(t); });
  addTo('private', ['chart-supp', 'hsi']);
  addTo('instrument', ['rnav-plate', 'hsi', 'chart-supp']);
  addTo('commercial', ['chart-supp', 'hsi']);
  addTo('cfi', ['chart-supp', 'hsi']);
  D._plates = { genApproach, plateSvg, plateQuestions, genSupplement, msaFor, recip, dmeChan };
})();
