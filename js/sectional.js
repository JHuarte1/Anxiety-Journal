// Sectional chart drills drawn in the FAA Sectional Aeronautical Chart style: terrain tints, water,
// towns, roads, lat/long ticks, and airspace symbols that follow the FAA Aeronautical Chart User's Guide.
// Places are fictional and every excerpt is marked NOT FOR NAVIGATION.
(function () {
  'use strict';
  if (!window.Drills) return;
  const D = window.Drills;

  const R = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const rad = d => d * Math.PI / 180;
  const f1 = n => Math.round(n * 10) / 10;
  const fmt = n => Number(n).toLocaleString();
  let uid = 0;

  function choiceSet(correct, distractors, n = 4) {
    const out = [correct];
    for (const d of shuffle(distractors)) { if (out.length >= n) break; if (d && !out.includes(d)) out.push(d); }
    const s = shuffle(out);
    return { choices: s, answer: s.indexOf(correct) };
  }

  // FAA sectional colors
  const C = {
    green: '#dde8c8', tan: '#ece2c2', tan2: '#e3d4ac', contour: '#c3a777',
    water: '#bcd9ef', shore: '#2c6fb3', blue: '#0b5fb0', blueBand: '#8fb8e6', magenta: '#a6267f', magentaBand: '#d9a3c8',
    ink: '#111', road: '#5b5b5b', town: '#f5df6e', townLine: '#8f7a1f', gray: '#6d6d6d', grid: '#2b2b2b'
  };
  const W = 360, H = 240;
  const FONT = `'Arial Narrow', 'Roboto Condensed', 'Helvetica Neue', Arial, sans-serif`;
  const T = (x, y, txt, o = {}) => `<text x="${f1(x)}" y="${f1(y)}" font-family="${FONT}" font-size="${o.size || 9}" font-weight="${o.weight || 700}" fill="${o.fill || C.ink}" text-anchor="${o.anchor || 'middle'}"${o.ls ? ` letter-spacing="${o.ls}"` : ''}${o.italic ? ' font-style="italic"' : ''}${o.halo ? ` stroke="${o.halo}" stroke-width="2.6" paint-order="stroke" stroke-linejoin="round"` : ''}>${txt}</text>`;
  const TOWNS = ['CEDAR RIDGE', 'MILL CREEK', 'OSPREY', 'BIG FIR', 'RIVERBEND', 'KETTLE', 'SALMON BAY', 'TIMBER LAKE', 'ALDER', 'GRANITE FALLS', 'HAWK SPRINGS', 'FERNDALE', 'WILLOW', 'BLUE MESA', 'PINE BLUFF'];

  // Wavy closed blob for towns and lakes
  function blob(cx, cy, rx, ry, n = 9, jit = 0.22) {
    const pts = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2, k = 1 + (Math.random() * 2 - 1) * jit;
      pts.push([cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k]);
    }
    let d = `M${f1((pts[0][0] + pts[n - 1][0]) / 2)},${f1((pts[0][1] + pts[n - 1][1]) / 2)}`;
    for (let i = 0; i < n; i++) {
      const p = pts[i], q = pts[(i + 1) % n];
      d += ` Q${f1(p[0])},${f1(p[1])} ${f1((p[0] + q[0]) / 2)},${f1((p[1] + q[1]) / 2)}`;
    }
    return d + 'Z';
  }
  function wiggle(x1, y1, x2, y2, amp = 10, n = 5) {
    let d = `M${f1(x1)},${f1(y1)}`;
    for (let i = 1; i <= n; i++) {
      const t = i / n, x = x1 + (x2 - x1) * t, y = y1 + (y2 - y1) * t;
      const nx = -(y2 - y1), ny = x2 - x1, L = Math.hypot(nx, ny) || 1;
      const a = (Math.random() * 2 - 1) * amp;
      const cx = x1 + (x2 - x1) * (t - 0.5 / n) + nx / L * a, cy = y1 + (y2 - y1) * (t - 0.5 / n) + ny / L * a;
      d += ` Q${f1(cx)},${f1(cy)} ${f1(x)},${f1(y)}`;
    }
    return d;
  }

  // Base map: terrain tints and contours, water, roads, railroad, a town, and lat/long ticks.
  function baseMap(o = {}) {
    const id = ++uid;
    const W = o.w || 360, H = o.h || 240; // eslint-disable-line no-shadow
    let s = `<rect width="${W}" height="${H}" fill="${C.green}"/>`;
    // higher terrain in one corner with contour lines
    const corner = pick([[W, 0], [0, 0], [W, H]]);
    s += `<path d="${blob(corner[0], corner[1], 150, 110, 10, 0.18)}" fill="${C.tan}"/>`;
    s += `<path d="${blob(corner[0], corner[1], 95, 70, 9, 0.2)}" fill="${C.tan2}"/>`;
    s += `<path d="${blob(corner[0], corner[1], 150, 110, 10, 0.18)}" fill="none" stroke="${C.contour}" stroke-width=".6"/>`;
    s += `<path d="${blob(corner[0], corner[1], 122, 90, 10, 0.18)}" fill="none" stroke="${C.contour}" stroke-width=".5"/>`;
    s += `<path d="${blob(corner[0], corner[1], 95, 70, 9, 0.2)}" fill="none" stroke="${C.contour}" stroke-width=".6"/>`;
    // water
    if (o.coast) {
      const shore = wiggle(0, H - 62, W, H - 48, 9, 7);
      s += `<path d="${shore} L${W},${H} L0,${H} Z" fill="${C.water}"/><path d="${shore}" fill="none" stroke="${C.shore}" stroke-width=".9"/>`;
    } else {
      const lx = R(40, 110), ly = R(160, 200);
      s += `<path d="${blob(lx, ly, R(20, 30), R(9, 14), 8, 0.25)}" fill="${C.water}" stroke="${C.shore}" stroke-width=".8"/>`;
      s += `<path d="${wiggle(lx + 18, ly - 4, W, R(120, 200), 12, 6)}" fill="none" stroke="${C.shore}" stroke-width="1.1"/>`;
    }
    // roads, highway shield, and a railroad
    const ry = R(40, 90);
    s += `<path d="${wiggle(0, ry, W, ry + R(-30, 40), 6, 4)}" fill="none" stroke="${C.road}" stroke-width="1.1"/>`;
    s += `<path d="${wiggle(R(200, 300), 0, R(160, 260), H, 6, 4)}" fill="none" stroke="${C.road}" stroke-width=".7"/>`;
    const rrY = R(110, 150);
    s += `<path d="M0,${rrY} L${W},${rrY + R(-20, 20)}" fill="none" stroke="#222" stroke-width=".7" stroke-dasharray="0.7 5" stroke-linecap="butt"/>`;
    s += `<path d="M0,${rrY} L${W},${rrY + R(-20, 20)}" fill="none" stroke="#222" stroke-width=".6"/>`;
    // lat/long lines with minute ticks
    const gx = o.gridX || R(70, 110), gy = o.gridY || R(26, 46);
    s += `<line x1="${gx}" y1="0" x2="${gx}" y2="${H}" stroke="${C.grid}" stroke-width=".6"/><line x1="0" y1="${gy}" x2="${W}" y2="${gy}" stroke="${C.grid}" stroke-width=".6"/>`;
    for (let y = gy % 9; y < H; y += 9) { const L = Math.round((y - gy) / 9) % 5 === 0 ? 5 : 2.5; s += `<line x1="${gx - L}" y1="${y}" x2="${gx + L}" y2="${y}" stroke="${C.grid}" stroke-width=".5"/>`; }
    for (let x = gx % 9; x < W; x += 9) { const L = Math.round((x - gx) / 9) % 5 === 0 ? 5 : 2.5; s += `<line x1="${x}" y1="${gy - L}" x2="${x}" y2="${gy + L}" stroke="${C.grid}" stroke-width=".5"/>`; }
    return { svg: s, id };
  }

  function town(x, y, name, big = true) {
    return big
      ? `<path d="${blob(x, y, 15, 10, 9, 0.28)}" fill="${C.town}" stroke="${C.townLine}" stroke-width=".6"/>${T(x, y + 21, name, { size: 8, weight: 700, halo: C.green })}`
      : `<circle cx="${x}" cy="${y}" r="3.2" fill="${C.town}" stroke="${C.townLine}" stroke-width=".6"/>${T(x, y + 12, name, { size: 7.5, halo: C.green })}`;
  }

  // Airport symbols per the Chart User's Guide: blue = towered, magenta = non-towered.
  // Hard-surfaced 1,500–8,069 ft: filled circle with runway pattern; tick marks = fuel/services.
  function airport(x, y, color, o = {}) {
    const a = o.rwy != null ? o.rwy : R(0, 17) * 10;
    const r = o.r || 8.5;
    let s = '';
    if (o.services !== false) for (let k = 0; k < 4; k++) s += `<line x1="0" y1="${-r - .5}" x2="0" y2="${-r - 3.6}" stroke="${color}" stroke-width="1.8" transform="rotate(${k * 90 + 45})"/>`;
    s += `<circle r="${r}" fill="${color}"/>`;
    s += `<rect x="-1.25" y="${-r + 2}" width="2.5" height="${2 * r - 4}" fill="#fff" transform="rotate(${a})"/>`;
    if (o.two) s += `<rect x="-1.1" y="${-r + 3}" width="2.2" height="${2 * r - 6}" fill="#fff" transform="rotate(${a + 60})"/>`;
    return `<g transform="translate(${f1(x)} ${f1(y)})">${s}</g>`;
  }

  // Stacked altitude label: ceiling over floor, hundreds of feet MSL
  function stack(x, y, top, bot, color, halo) {
    const w = Math.max(String(top).length, String(bot).length) * 5.6 + 6;
    return `<g>${halo ? `<rect x="${f1(x - w / 2 - 2)}" y="${f1(y - 11)}" width="${f1(w + 4)}" height="25" fill="${halo}" opacity=".85" rx="2"/>` : ''}${T(x, y, top, { size: 10.5, fill: color })}<line x1="${f1(x - w / 2)}" y1="${f1(y + 2.5)}" x2="${f1(x + w / 2)}" y2="${f1(y + 2.5)}" stroke="${color}" stroke-width="1.1"/>${T(x, y + 12.5, bot, { size: 10.5, fill: color })}</g>`;
  }

  // Special use airspace boundary: solid line with hatch ticks on the inside
  function suaPath(d, color, id) {
    return `<defs><clipPath id="sua${id}"><path d="${d}"/></clipPath></defs>
      <path d="${d}" fill="none" stroke="${color}" stroke-width="9" stroke-dasharray="1.3 3.2" clip-path="url(#sua${id})" opacity=".9"/>
      <path d="${d}" fill="none" stroke="${color}" stroke-width="1.3"/>`;
  }
  const rectPath = (x, y, w, h) => `M${x},${y} h${w} v${h} h${-w} Z`;
  const polyPath = pts => 'M' + pts.map(p => p.map(f1).join(',')).join(' L') + ' Z';

  function frame(inner, label = 'PRACTICE CHART: NOT FOR NAVIGATION') {
    return `<svg viewBox="0 0 ${W} ${H}" class="drill-svg chart sectional" role="img" aria-label="Sectional chart excerpt">
      ${inner}
      <rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" fill="none" stroke="#333" stroke-width="1"/>
      <rect x="${W - 150}" y="${H - 13}" width="149" height="12" fill="#fff" opacity=".85"/>
      ${T(W - 5, H - 4, label, { size: 7, anchor: 'end', fill: '#a12', weight: 700 })}
    </svg>`;
  }

  // ---------- Airspace symbols
  const AIR = {
    B: {
      name: 'Class B airspace',
      why: 'Solid blue lines mark Class B. Each sector shows its ceiling over its floor in hundreds of feet MSL ("100 over SFC" = surface to 10,000 MSL). You need an ATC clearance ("cleared into the Class B") to enter.',
      draw(id) {
        const cx = 190, cy = 112;
        let s = '';
        [100, 66, 36].forEach(r => { s += `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${C.blueBand}" stroke-width="5" opacity=".55"/><circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${C.blue}" stroke-width="2.2"/>`; });
        s += `<line x1="${cx}" y1="${cy - 100}" x2="${cx}" y2="${cy - 66}" stroke="${C.blue}" stroke-width="2.2"/><line x1="${cx + 66}" y1="${cy}" x2="${cx + 100}" y2="${cy}" stroke="${C.blue}" stroke-width="2.2"/>`;
        s += airport(cx, cy, C.blue, { two: true }) + stack(cx - 20, cy + 10, 100, 'SFC', C.blue, C.green) + stack(cx - 26, cy - 47, 100, 30, C.blue, C.green) + stack(cx - 50, cy - 74, 100, 50, C.blue, C.green) + stack(cx + 40, cy - 72, 100, 60, C.blue, C.green);
        s += T(cx + 52, cy + 64, 'KETTLE CLASS B', { size: 8, fill: C.blue, halo: C.green, ls: '.5' });
        return s;
      }
    },
    C: {
      name: 'Class C airspace',
      why: 'Solid magenta lines mark Class C: usually a 5 NM core from the surface and a 10 NM shelf. The labels are ceiling over floor in hundreds of feet MSL. Establish two-way radio contact before entering.',
      draw() {
        const cx = 190, cy = 112;
        let s = '';
        [92, 46].forEach(r => { s += `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${C.magentaBand}" stroke-width="4" opacity=".6"/><circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${C.magenta}" stroke-width="2"/>`; });
        s += airport(cx, cy, C.blue, { two: true }) + stack(cx + 22, cy - 16, 40, 'SFC', C.magenta, C.green) + stack(cx - 4, cy - 64, 40, 15, C.magenta, C.green);
        s += T(cx + 40, cy + 72, 'OSPREY CLASS C', { size: 8, fill: C.magenta, halo: C.green, ls: '.5' });
        return s;
      }
    },
    D: {
      name: 'Class D airspace',
      why: 'A dashed blue line marks Class D around a towered airport. The number in the dashed box is the ceiling in hundreds of feet MSL. Establish two-way radio contact with the tower before entering.',
      draw() {
        const cx = 180, cy = 115;
        return `<circle cx="${cx}" cy="${cy}" r="58" fill="none" stroke="${C.blue}" stroke-width="1.8" stroke-dasharray="7 4"/>${airport(cx, cy, C.blue)}
          <rect x="${cx + 26}" y="${cy - 52}" width="24" height="15" fill="${C.green}" stroke="${C.blue}" stroke-width="1" stroke-dasharray="3 2"/>${T(cx + 38, cy - 41, '28', { size: 10.5, fill: C.blue })}
          ${T(cx, cy + 22, 'ALDER (ADR)', { size: 8, fill: C.blue, halo: C.green })}`;
      }
    },
    E2: {
      name: 'Class E starting at the surface',
      why: 'A dashed magenta line marks Class E that starts at the surface, usually around a non-towered airport with an instrument approach. Basic VFR weather minimums apply down to the ground.',
      draw() {
        const cx = 180, cy = 115;
        return `<circle cx="${cx}" cy="${cy}" r="44" fill="none" stroke="${C.magenta}" stroke-width="1.8" stroke-dasharray="7 4"/>
          <path d="M${cx + 30},${cy - 32} L${cx + 70},${cy - 62} L${cx + 84},${cy - 44} L${cx + 42},${cy - 18}" fill="none" stroke="${C.magenta}" stroke-width="1.8" stroke-dasharray="7 4"/>
          ${airport(cx, cy, C.magenta)}${T(cx, cy + 22, 'BIG FIR (BGF)', { size: 8, fill: C.magenta, halo: C.green })}`;
      }
    },
    E7: {
      name: 'Class E starting at 700 ft AGL',
      why: 'The shaded magenta band (vignette) marks where Class E begins at 700 ft AGL. Inside the shaded side, Class E starts at 700 AGL. Outside it, the floor is usually 1,200 AGL. Below the floor is Class G.',
      draw(id) {
        const cx = 180, cy = 112;
        return `<defs><radialGradient id="v7${id}" cx="${cx}" cy="${cy}" r="80" gradientUnits="userSpaceOnUse"><stop offset=".74" stop-color="${C.magenta}" stop-opacity="0"/><stop offset=".96" stop-color="${C.magenta}" stop-opacity=".42"/><stop offset="1" stop-color="${C.magenta}" stop-opacity=".5"/></radialGradient></defs>
          <circle cx="${cx}" cy="${cy}" r="80" fill="url(#v7${id})"/>${airport(cx, cy, C.magenta)}${T(cx, cy + 22, 'TIMBER LAKE (TML)', { size: 8, fill: C.magenta, halo: C.green })}`;
      }
    },
    E12: {
      name: 'Class E starting at 1,200 ft AGL (bordering Class G above)',
      why: 'A shaded blue band marks the edge of Class E that starts at 1,200 ft AGL. On the shaded side the floor is 1,200 AGL. On the sharp side, Class G goes all the way up to 14,500 MSL, which is common in remote areas.',
      draw(id) {
        return `<defs><linearGradient id="v12${id}" x1="0" x2="1"><stop offset="0" stop-color="${C.blue}" stop-opacity="0"/><stop offset=".8" stop-color="${C.blue}" stop-opacity=".22"/><stop offset="1" stop-color="${C.blue}" stop-opacity=".34"/></linearGradient></defs>
          <path d="M160,0 C180,60 150,140 185,${H} L157,${H} C122,140 152,60 132,0 Z" fill="url(#v12${id})"/>
          ${T(70, 120, 'Class E floor', { size: 8, fill: '#333', weight: 400, italic: true })}${T(70, 131, '1,200 AGL', { size: 8, fill: '#333', weight: 400, italic: true })}
          ${T(262, 120, 'Class G up to', { size: 8, fill: '#333', weight: 400, italic: true })}${T(262, 131, '14,500 MSL', { size: 8, fill: '#333', weight: 400, italic: true })}`;
      }
    },
    MOA: {
      name: 'Military Operations Area (MOA)',
      why: 'A magenta hatched boundary with a name like "TIMBER MOA" marks a Military Operations Area. VFR flight is allowed, but check with the controlling agency or Flight Service, because military aircraft may be maneuvering. Altitudes and times are in the chart\'s Special Use Airspace table.',
      draw(id) {
        const d = polyPath([[60, 30], [300, 22], [322, 150], [210, 200], [44, 168]]);
        return suaPath(d, C.magenta, id) + T(185, 105, 'TIMBER MOA', { size: 11, fill: C.magenta, ls: '1', halo: C.green }) + airport(110, 190, C.magenta, { services: false });
      }
    },
    R: {
      name: 'Restricted area',
      why: 'A blue hatched boundary with an "R-" number marks a restricted area. Entry is not allowed while it\'s active without permission from the controlling agency. Hazards like artillery or missile firing may be invisible. Check the Special Use Airspace table for times and altitudes.',
      draw(id) {
        const d = polyPath([[80, 40], [280, 40], [280, 180], [80, 180]]);
        return suaPath(d, C.blue, id) + T(180, 106, 'R-4402', { size: 12, fill: C.blue, ls: '1', halo: C.green }) + T(180, 120, 'A & B', { size: 8, fill: C.blue, halo: C.green });
      }
    },
    P: {
      name: 'Prohibited area',
      why: 'A blue hatched boundary with a "P-" number marks a prohibited area. Flight is not allowed at any time without permission from the using agency, usually for national security (for example P-56 over Washington, DC).',
      draw(id) {
        const d = `M180,45 a55,55 0 1,0 0.1,0 Z`;
        return suaPath(d, C.blue, id) + town(180, 88, '', true) + T(180, 128, 'P-49', { size: 12, fill: C.blue, ls: '1', halo: C.green });
      }
    },
    A: {
      name: 'Alert area',
      why: 'A magenta hatched boundary with an "A-" number marks an alert area: lots of pilot training or unusual activity. It\'s not restricted, but be extra vigilant. All pilots in it are equally responsible for collision avoidance.',
      draw(id) {
        const d = polyPath([[70, 50], [290, 60], [270, 190], [90, 175]]);
        return suaPath(d, C.magenta, id) + T(180, 118, 'A-541', { size: 12, fill: C.magenta, ls: '1', halo: C.green }) + airport(150, 150, C.blue);
      }
    },
    W: {
      name: 'Warning area',
      why: 'A blue hatched boundary with a "W-" number, offshore beyond 3 NM from the coast, marks a warning area. It contains hazards like those in a restricted area, but in international airspace it can\'t be legally restricted. Check if it\'s active before flying through.',
      coast: true,
      draw(id) {
        const d = polyPath([[30, 200], [330, 196], [330, 300], [30, 300]]);
        return suaPath(d, C.blue, id) + T(180, 226, 'W-237', { size: 12, fill: C.blue, ls: '1', halo: C.water }) + town(120, 110, 'SALMON BAY');
      }
    },
    MODEC: {
      name: 'Mode C veil (30 NM around Class B)',
      why: 'A thin solid magenta circle labeled "MODE C" marks the 30 NM veil around a Class B primary airport. Inside it, from the surface up to 10,000 MSL, you need an altitude-reporting (Mode C) transponder and ADS-B Out.',
      draw() {
        return `<path d="M-20,${H - 10} A230,230 0 0,1 ${W + 20},${H - 30}" fill="none" stroke="${C.magenta}" stroke-width="1.2"/>
          ${T(180, 62, 'MODE C', { size: 9, fill: C.magenta, halo: C.green })}${T(180, 73, '30 NM', { size: 9, fill: C.magenta, halo: C.green })}
          <path d="M-20,${H + 40} A160,160 0 0,1 ${W + 20},${H + 30}" fill="none" stroke="${C.blue}" stroke-width="2.2"/>`;
      }
    },
    V: {
      name: 'Victor airway (Class E from 1,200 ft AGL)',
      why: 'Faint blue lines between VORs with a "V" number are Victor airways. They are Class E from 1,200 ft AGL up to (not including) 18,000 MSL, 4 NM either side of centerline, unless otherwise noted.',
      draw() {
        return `<line x1="0" y1="190" x2="${W}" y2="50" stroke="${C.blueBand}" stroke-width="6" opacity=".7"/><line x1="0" y1="190" x2="${W}" y2="50" stroke="${C.blue}" stroke-width=".8"/>
          <rect x="157" y="108" width="34" height="14" rx="2" fill="#fff" stroke="${C.blue}" stroke-width=".8"/>${T(174, 118.5, 'V 27', { size: 9, fill: C.blue })}
          ${T(232, 92, '047°', { size: 8, fill: C.blue, halo: C.green })}`;
      }
    },
    MTR: {
      name: 'Military training route',
      why: 'Thin gray lines labeled "IR" or "VR" with a number are Military Training Routes. Military jets may fly them at high speed, often below 1,500 ft AGL. Four digits means the route is entirely at or below 1,500 AGL. Three digits means some segments are above.',
      draw() {
        return `<path d="M0,70 L120,95 L250,80 L${W},130" fill="none" stroke="${C.gray}" stroke-width="1.3"/>${T(180, 76, 'IR-115', { size: 9, fill: C.gray, halo: C.green })}
          <path d="M60,${H} L150,150 L${W},170" fill="none" stroke="${C.gray}" stroke-width="1.3"/>${T(240, 157, 'VR-1260', { size: 9, fill: C.gray, halo: C.green })}`;
      }
    },
    PARA: {
      name: 'Parachute jumping area',
      why: 'The small parachute symbol marks a parachute jumping area. Look for jumpers, listen on the frequency in the Chart Supplement, and expect jump aircraft climbing and descending nearby.',
      draw() {
        const x = 200, y = 92;
        return `${airport(150, 140, C.magenta)}${T(150, 162, 'HAWK SPRINGS (HKS)', { size: 8, fill: C.magenta, halo: C.green })}
          <g transform="translate(${x} ${y})" fill="none" stroke="${C.blue}" stroke-width="1.4"><path d="M-12,0 A12,10 0 0,1 12,0 Z" fill="${C.blue}" fill-opacity=".9"/><line x1="-12" y1="0" x2="0" y2="16"/><line x1="12" y1="0" x2="0" y2="16"/><line x1="-4" y1="0" x2="0" y2="16"/><line x1="4" y1="0" x2="0" y2="16"/><circle cx="0" cy="18" r="2.2" fill="${C.blue}"/></g>`;
      }
    }
  };

  function genAirspace() {
    const key = pick(Object.keys(AIR));
    const a = AIR[key];
    const id = ++uid;
    const base = baseMap({ coast: !!a.coast });
    const names = Object.values(AIR).map(x => x.name);
    const { choices, answer } = choiceSet(a.name, names);
    return { visual: frame(base.svg + a.draw(id)), prompt: 'What does this chart symbol show?', choices, answer, explain: a.why };
  }

  // ---------- Floors and ceilings: you're over a town. What's above you?
  function genFloors() {
    const kind = pick(['B', 'C', 'D', 'Dm', 'B']);
    const base = baseMap();
    const cx = 196, cy = 116;
    let s = '', correct, wrong, explain, prompt;
    const name = pick(TOWNS);
    if (kind === 'B') {
      const top = pick([80, 90, 100, 120]);
      const floors = [null, pick([20, 25, 30]), pick([40, 45, 50]), pick([60, 70])];
      const radii = [38, 64, 90, 115];
      radii.forEach(r => { s += `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${C.blueBand}" stroke-width="5" opacity=".55"/><circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${C.blue}" stroke-width="2.1"/>`; });
      s += airport(cx, cy, C.blue, { two: true });
      s += stack(cx - 21, cy + 9, top, 'SFC', C.blue, C.green);
      const ring = R(1, 3);
      const ang = rad(pick([200, 225, 300, 320]));
      const lab = [];
      for (let i = 1; i <= 3; i++) {
        const rr = (radii[i - 1] + radii[i]) / 2, la = rad(i === ring ? 30 : 40 + i * 50);
        lab.push(stack(cx + Math.sin(la) * rr, cy - Math.cos(la) * rr - 4, top, floors[i], C.blue, C.green));
      }
      s += lab.join('');
      const rr = (radii[ring - 1] + radii[ring]) / 2;
      const tx = cx + Math.sin(ang) * rr, ty = cy - Math.cos(ang) * rr;
      s += town(tx, ty, name, false);
      prompt = `You're flying over ${name}. Where does the Class B begin and end above you?`;
      correct = `${fmt(floors[ring] * 100)} to ${fmt(top * 100)} ft MSL`;
      wrong = [`${fmt(floors[ring] * 100)} to ${fmt(top * 100)} ft AGL`, 'Surface to ' + fmt(top * 100) + ' ft MSL', ...floors.filter((f, i) => f && i !== ring).map(f => `${fmt(f * 100)} to ${fmt(top * 100)} ft MSL`), `${fmt(top * 100)} to ${fmt(floors[ring] * 100)} ft MSL`];
      explain = `${name} sits in the ring labeled ${top} over ${floors[ring]}: Class B from ${fmt(floors[ring] * 100)} to ${fmt(top * 100)} ft MSL. Below ${fmt(floors[ring] * 100)} MSL you're under the shelf and don't need a Class B clearance. Labels are ceiling over floor, in hundreds of feet MSL.`;
    } else if (kind === 'C') {
      const top = pick([40, 41, 43, 44, 46, 48, 50]), bot = pick([12, 14, 15, 17, 18, 20, 21]);
      [96, 48].forEach(r => { s += `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${C.magentaBand}" stroke-width="4" opacity=".6"/><circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${C.magenta}" stroke-width="2"/>`; });
      s += airport(cx, cy, C.blue, { two: true }) + stack(cx + 24, cy - 16, top, 'SFC', C.magenta, C.green) + stack(cx + 48, cy - 62, top, bot, C.magenta, C.green);
      const inCore = Math.random() < 0.35;
      const ang = rad(pick([210, 240, 300, 330]));
      const rr = inCore ? 30 : 72;
      s += town(cx + Math.sin(ang) * rr, cy - Math.cos(ang) * rr, name, false);
      prompt = `You're flying over ${name}. Where does the Class C begin and end above you?`;
      correct = inCore ? `Surface to ${fmt(top * 100)} ft MSL` : `${fmt(bot * 100)} to ${fmt(top * 100)} ft MSL`;
      wrong = [inCore ? `${fmt(bot * 100)} to ${fmt(top * 100)} ft MSL` : `Surface to ${fmt(top * 100)} ft MSL`, `${fmt(bot * 100)} to ${fmt(top * 100)} ft AGL`, `${fmt(top * 100)} to ${fmt(bot * 100)} ft MSL`, `${fmt(bot * 10)} to ${fmt(top * 10)} ft MSL`];
      explain = inCore ? `${name} is inside the inner core, labeled ${top} over SFC: Class C from the surface to ${fmt(top * 100)} MSL. You need two-way radio contact before entering.` : `${name} is under the outer shelf, labeled ${top} over ${bot}: Class C from ${fmt(bot * 100)} to ${fmt(top * 100)} MSL. You can fly below ${fmt(bot * 100)} MSL there without talking to approach (though it's a good idea).`;
    } else {
      const top = pick([25, 26, 28, 30, 32, 35, 38, 41]);
      const minus = kind === 'Dm';
      s += `<circle cx="${cx}" cy="${cy}" r="62" fill="none" stroke="${C.blue}" stroke-width="1.8" stroke-dasharray="7 4"/>${airport(cx, cy, C.blue)}`;
      if (minus) s += `<circle cx="${cx + 30}" cy="${cy - 10}" r="150" fill="none" stroke="${C.blue}" stroke-width="2.1"/>${T(cx - 112, cy - 92, 'CLASS B', { size: 8, fill: C.blue, halo: C.green })}`;
      s += `<rect x="${cx + 30}" y="${cy - 56}" width="${minus ? 30 : 24}" height="15" fill="${C.green}" stroke="${C.blue}" stroke-width="1" stroke-dasharray="3 2"/>${T(cx + (minus ? 45 : 42), cy - 45, (minus ? '-' : '') + top, { size: 10.5, fill: C.blue })}`;
      s += T(cx, cy + 22, `${pick(TOWNS)} (${pick(['S', 'W', 'T'])}${R(10, 99)})`, { size: 8, fill: C.blue, halo: C.green });
      prompt = 'Where does this Class D airspace begin and end?';
      correct = minus ? `Surface up to but not including ${fmt(top * 100)} ft MSL` : `Surface to ${fmt(top * 100)} ft MSL`;
      wrong = [minus ? `Surface to ${fmt(top * 100)} ft MSL` : `Surface up to but not including ${fmt(top * 100)} ft MSL`, `Surface to ${fmt(top * 100)} ft AGL`, `${fmt(top * 100)} ft MSL and above`, `Surface to ${fmt(top * 10)} ft MSL`];
      explain = minus ? `A minus sign in the box means "up to but not including." Here Class B sits on top, so Class D goes from the surface up to, but not including, ${fmt(top * 100)} MSL.` : `The number in the dashed box is the Class D ceiling in hundreds of feet MSL: surface to ${fmt(top * 100)} MSL.`;
    }
    const { choices, answer } = choiceSet(correct, wrong);
    return { visual: frame(base.svg + s), prompt, choices, answer, explain };
  }

  // ---------- Airport data blocks
  function genAirportData() {
    const isTower = Math.random() < 0.5;
    const partTime = isTower && Math.random() < 0.6;
    const name = pick(TOWNS);
    const id = (isTower ? 'K' : '') + pick(['S', 'W', 'O', 'T', 'H']) + pick(['A', 'E', 'R', 'L', 'N']) + pick(['B', 'D', 'K', 'M', 'P', 'X']);
    const elev = R(1, 48) * (Math.random() < 0.5 ? 10 : 37) + R(0, 9);
    const len = pick([24, 28, 31, 34, 39, 42, 50, 55, 61, 70]);
    const twr = `${pick([118, 119, 120, 124, 126])}.${pick(['1', '2', '3', '5', '6', '7', '8', '9'])}`;
    const unicom = pick(['122.7', '122.8', '123.0', '122.725', '122.975']);
    const atis = isTower ? `${pick([124, 125, 126, 127, 128])}.${pick(['05', '25', '45', '65', '85'])}` : null;
    const lighted = Math.random() < 0.7;
    const color = isTower ? C.blue : C.magenta;
    const base = baseMap();
    const ax = 110, ay = 120;
    let s = isTower ? `<circle cx="${ax}" cy="${ay}" r="46" fill="none" stroke="${C.blue}" stroke-width="1.8" stroke-dasharray="7 4"/>` : '';
    s += airport(ax, ay, color, { two: Math.random() < 0.5 });
    const lines = [`${name} (${id})`];
    if (isTower) { lines.push(`CT - ${twr}${partTime ? '★' : ''} ©`); lines.push(`ATIS ${atis}`); } else lines.push(`${unicom} ©`);
    lines.push(`${elev}${lighted ? ' L' : ''} ${len}${isTower ? ' ' + unicom : ''}`);
    const bx = 168;
    s += `<rect x="${bx - 6}" y="${ay - 34}" width="${Math.max(...lines.map(l => l.length)) * 5.9 + 14}" height="${lines.length * 14 + 8}" fill="${C.green}" opacity=".8"/>`;
    lines.forEach((l, i) => { s += T(bx, ay - 20 + i * 14, l.replace('©', '<tspan font-size="11">©</tspan>').replace('★', '<tspan font-size="10">★</tspan>'), { size: 10.5, fill: color, anchor: 'start' }); });
    const q = pick(['elev', 'len', 'ctaf', 'tower', isTower ? 'unicom' : 'elev']);
    let prompt, correct, wrong, explain;
    if (q === 'elev') { prompt = 'What is the field elevation?'; correct = `${fmt(elev)} ft MSL`; wrong = [`${fmt(len * 100)} ft MSL`, `${fmt(elev * 10)} ft MSL`, `${fmt(elev)} ft AGL`, `${fmt(elev + 1000)} ft MSL`]; explain = `The first number on the bottom line is the field elevation in feet MSL: ${fmt(elev)}.`; }
    else if (q === 'len') { prompt = 'How long is the longest runway?'; correct = `${fmt(len * 100)} ft`; wrong = [`${len} ft`, `${fmt(len * 10)} ft`, `${fmt(elev)} ft`, `${fmt(len * 1000)} ft`]; explain = `Runway length is shown in hundreds of feet: ${len} means ${fmt(len * 100)} feet for the longest runway.`; }
    else if (q === 'ctaf') {
      if (isTower && !partTime) { prompt = 'Is the tower open full time or part time?'; correct = 'Full time (no star)'; wrong = ['Part time', 'No tower', 'Only at night']; explain = 'A star (★) after the tower frequency means part-time operation. No star means full time. Check the Chart Supplement for hours anyway.'; }
      else { prompt = isTower ? 'When the tower is closed, which frequency do you use to self-announce?' : 'Which frequency is the CTAF?'; correct = isTower ? twr : unicom; wrong = [isTower ? unicom : '121.5', '121.5', '122.0', isTower ? atis : '118.0', '120.5']; explain = `The © symbol marks the CTAF. ${isTower ? `Here it follows the tower frequency, so when the tower is closed you self-announce on ${twr}.` : `On this non-towered airport the CTAF is ${unicom}.`}`; }
    }
    else if (q === 'tower') { prompt = 'What do this airport\'s color and data block tell you?'; correct = isTower ? (partTime ? 'Towered airport; the tower is part time' : 'Towered airport; the tower is full time') : 'Non-towered airport'; wrong = ['Towered airport; the tower is part time', 'Towered airport; the tower is full time', 'Non-towered airport', 'Private airport, permission required']; explain = `Blue airport symbols have a control tower; magenta ones don't. ${isTower ? (partTime ? 'The ★ after the tower frequency means part-time hours.' : 'No ★ after the tower frequency means it\'s open full time.') : 'This one shows a CTAF (©) instead of a tower frequency.'}`; }
    else { prompt = 'What is the UNICOM frequency?'; correct = unicom; wrong = [twr, '121.5', atis, '123.45', '120.5']; explain = `The last number on the bottom line is UNICOM: ${unicom}.`; }
    const { choices, answer } = choiceSet(correct, wrong);
    return { visual: frame(base.svg + s), prompt, choices, answer, explain: explain + ' "L" means runway lighting (sunset to sunrise). The tick marks around the airport symbol mean fuel and services are available.' };
  }

  // ---------- Obstacles and maximum elevation figures
  function obstacleSym(x, y, tall, lit, group) {
    const h = tall ? 36 : 26, w = tall ? 8 : 6;
    const one = dx => `<path d="M${x + dx - w},${y} L${x + dx},${y - h} L${x + dx + w},${y}" fill="none" stroke="${C.blue}" stroke-width="${tall ? 1.6 : 1.3}"/><circle cx="${x + dx}" cy="${y}" r="1.6" fill="${C.blue}"/>`;
    let s = group ? one(-5) + one(5) : one(0);
    if (lit) s += `<g stroke="${C.blue}" stroke-width="1"><line x1="${x}" y1="${y - h - 3}" x2="${x}" y2="${y - h - 8}"/><line x1="${x - 4}" y1="${y - h - 1}" x2="${x - 8}" y2="${y - h - 5}"/><line x1="${x + 4}" y1="${y - h - 1}" x2="${x + 8}" y2="${y - h - 5}"/></g>`;
    return s;
  }
  function genObstacle() {
    const base = baseMap({ gridX: 180, gridY: 120 });
    if (Math.random() < 0.35) {
      const big = R(2, 12), small = R(0, 9);
      const val = big * 1000 + small * 100;
      const s = `<text x="${big >= 10 ? 238 : 250}" y="${86}" font-family="${FONT}" font-size="42" font-weight="700" fill="${C.blue}" stroke="${C.green}" stroke-width="3" paint-order="stroke">${big}</text><text x="${big >= 10 ? 285 : 276}" y="${66}" font-family="${FONT}" font-size="24" font-weight="700" fill="${C.blue}" stroke="${C.green}" stroke-width="3" paint-order="stroke">${small}</text>`;
      const { choices, answer } = choiceSet(`${fmt(val)} ft MSL: clears the highest terrain and obstacles in this quadrangle`, [`${fmt(val)} ft AGL: minimum altitude for VFR flight`, `${big}${small} ft MSL: highest obstacle`, `${fmt(val)} ft MSL: the floor of Class E airspace`, `${fmt(val * 10)} ft MSL: maximum altitude`]);
      return { visual: frame(base.svg + s), prompt: 'What does the large blue number in this grid square tell you?', choices, answer, explain: `It's a Maximum Elevation Figure (MEF): ${fmt(val)} ft MSL, shown in thousands and hundreds of feet. It's based on the highest known terrain or obstacle in the latitude/longitude quadrangle, plus a buffer. It's a planning tool, not an assigned altitude.` };
    }
    const agl = R(2, 18) * 50 + R(0, 49);
    const msl = R(1, 50) * 50 + R(0, 49) + agl;
    const tall = agl >= 1000, lit = Math.random() < 0.5, group = !tall && Math.random() < 0.3;
    const ox = 236, oy = 168;
    const s = obstacleSym(ox, oy, tall, lit, group) + T(ox + 30, oy - 24, String(msl), { size: 11.5, fill: C.blue, halo: C.green }) + T(ox + 30, oy - 11, `(${agl})`, { size: 10, fill: C.blue, halo: C.green });
    const askAgl = Math.random() < 0.5;
    const { choices, answer } = askAgl
      ? choiceSet(`${fmt(agl)} ft above the ground`, [`${fmt(msl)} ft above the ground`, `${fmt(msl - agl)} ft above the ground`, `${fmt(agl)} ft MSL`])
      : choiceSet(`${fmt(msl)} ft MSL`, [`${fmt(agl)} ft MSL`, `${fmt(msl + agl)} ft MSL`, `${fmt(msl)} ft AGL`]);
    return { visual: frame(base.svg + s), prompt: askAgl ? 'How tall is this obstacle above the ground?' : 'What is the elevation of the top of this obstacle?', choices, answer, explain: `The bold number is the top of the obstacle in feet MSL (${fmt(msl)}). The number in parentheses is its height above ground level (${fmt(agl)}).${tall ? ' The taller symbol is used for obstacles 1,000 ft AGL or higher.' : ''}${group ? ' Two symbols together mean a group of obstacles.' : ''}${lit ? ' The short lines at the top mean the obstacle is lighted.' : ''} Over congested areas you need 1,000 ft above the highest obstacle within 2,000 ft.` };
  }

  D.TYPES.airspace.gen = genAirspace;
  D.TYPES.airspace.desc = 'Identify airspace and special use areas from sectional chart symbols.';
  D.TYPES.floors.gen = genFloors;
  D.TYPES.floors.desc = 'You\'re over a town: where do Class B, C, and D begin and end above you?';
  D.TYPES['airport-data'].gen = genAirportData;
  D.TYPES.obstacles.gen = genObstacle;
  D._sectional = { AIR, baseMap, genAirspace, genFloors, genAirportData, genObstacle };
})();
