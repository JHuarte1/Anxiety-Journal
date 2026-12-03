// Automatic grading, speech-to-text, and the read-aloud voice.
// Grader: compares what the student said with the key points the examiner wants to hear.
// Listen: browser speech recognition (Chrome, Edge, Safari). Other browsers type their answer.
// Speak: reads the simple answer out loud with the clearest voice the device has.
(function () {
  'use strict';

  // ---------- text normalizing
  const ONES = { zero: 0, oh: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19 };
  const TENS = { twenty: 20, thirty: 30, forty: 40, fourty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
  const ORD = { first: 1, second: 2, third: 3, fourth: 4, fifth: 5, sixth: 6, seventh: 7, eighth: 8, ninth: 9, tenth: 10, twelfth: 12, thirtieth: 30, sixtieth: 60, ninetieth: 90 };

  // "one thousand five hundred" -> 1500, "twenty four" -> 24, "sixty" -> 60
  function wordsToNumbers(text) {
    const w = text.split(' ');
    const out = [];
    let i = 0;
    while (i < w.length) {
      const t = w[i];
      if (!(t in ONES) && !(t in TENS) && t !== 'hundred' && t !== 'thousand' && !(t in ORD)) { out.push(t); i++; continue; }
      if (t in ORD) { out.push(String(ORD[t])); i++; continue; }
      let total = 0, cur = 0, used = 0;
      while (i < w.length) {
        const x = w[i];
        if (x in ONES) { cur += ONES[x]; }
        else if (x in TENS) { cur += TENS[x]; }
        else if (x === 'hundred') { cur = (cur || 1) * 100; }
        else if (x === 'thousand') { total += (cur || 1) * 1000; cur = 0; }
        else if (x === 'and' && used && i + 1 < w.length && (w[i + 1] in ONES || w[i + 1] in TENS)) { /* "one hundred and twenty" */ }
        else break;
        used++; i++;
      }
      out.push(String(total + cur));
    }
    return out.join(' ');
  }

  // Phrases folded into one canonical token, applied to both the key points and the answer.
  const PHRASES = [
    [/\bpilot in command\b/g, 'pic'], [/\bvisual flight rules\b/g, 'vfr'], [/\binstrument flight rules\b/g, 'ifr'],
    [/\binstrument meteorological conditions\b/g, 'imc'], [/\bvisual meteorological conditions\b/g, 'vmc'],
    [/\babove ground level\b/g, 'agl'], [/\bmean sea level\b/g, 'msl'], [/\bnautical miles?\b/g, 'nm'], [/\bstatute miles?\b/g, 'sm'],
    [/\bhalf an hour\b/g, '30 min'], [/\b(an|one|a single) hours?\b/g, '1 hr'],
    [/\bknots?\b/g, 'kt'], [/\bkts\b/g, 'kt'], [/\bfeet\b|\bfoot\b|\bft\b/g, 'ft'], [/\bminutes?\b|\bmins?\b/g, 'min'], [/\bhours?\b|\bhrs?\b/g, 'hr'],
    [/\bseconds?\b|\bsecs?\b/g, 'sec'], [/\bdegrees?\b|°/g, ' deg '], [/\bfahrenheit\b/g, 'f'], [/\bcelsius\b|\bcentigrade\b/g, 'c'], [/\bgs\b|\bg s\b|\bg forces?\b|\bg loads?\b/g, 'g'], [/\btemperatures?\b|\btemps\b/g, 'temp'],
    [/\b152\b/g, '500 1000 2000'], [/\b1000 1000 1 sm\b/g, '1000 1000 1 sm'], [/\bpercent\b|%/g, ' pct'], [/\bcalendar months?\b/g, 'calmonth'],
    [/\bair traffic control\b/g, 'atc'], [/\bflight instructor\b|\bcertificated flight instructor\b/g, 'cfi'], [/\bdesignated pilot examiner\b/g, 'dpe'],
    [/\bairworthiness directives?\b/g, 'ad'], [/\bminimum equipment list\b/g, 'mel'], [/\bpilot.s operating handbook\b/g, 'poh'],
    [/\bdecision altitude\b/g, 'da'], [/\bdecision height\b/g, 'dh'], [/\bminimum descent altitude\b/g, 'mda'], [/\bmissed approach point\b/g, 'map'],
    [/\bfinal approach fix\b/g, 'faf'], [/\binitial approach fix\b/g, 'iaf'], [/\bvisual descent point\b/g, 'vdp'], [/\bminimum safe altitude\b/g, 'msa'],
    [/\bminimum enroute altitude\b/g, 'mea'], [/\bminimum obstruction clearance altitude\b/g, 'moca'], [/\bminimum reception altitude\b/g, 'mra'],
    [/\bvery high frequency omni ?directional range\b|\bomni\b/g, 'vor'], [/\bdistance measuring equipment\b/g, 'dme'],
    [/\bglide ?slope\b|\bglide ?path\b/g, 'glideslope'], [/\blocali[sz]er\b/g, 'loc'], [/\bnon ?directional beacon\b/g, 'ndb'],
    [/\bemergency locator transmitter\b/g, 'elt'], [/\bnotices? to air ?(men|missions)\b|\bnotams?\b/g, 'notam'],
    [/\btemporary flight restrictions?\b/g, 'tfr'], [/\bautomatic dependent surveillance broadcast\b|\bads ?b\b/g, 'adsb'],
    [/\bcarbon monoxide\b/g, 'co'], [/\bcenter of gravity\b|\bc ?g\b/g, 'cg'], [/\bangle of attack\b/g, 'aoa'], [/\bmaximum takeoff weight\b/g, 'mtow'],
    [/\bmulti ?engine\b/g, 'multiengine'], [/\bsingle ?engine\b/g, 'singleengine'], [/\btake ?offs?\b/g, 'takeoff'], [/\bcross ?country\b/g, 'crosscountry'],
    [/\bgo ?around\b/g, 'goaround'], [/\bwind ?shear\b/g, 'windshear'], [/\bair ?speed\b/g, 'airspeed'], [/\bhead ?wind\b/g, 'headwind'], [/\btail ?wind\b/g, 'tailwind'],
    [/\bcross ?wind\b/g, 'crosswind'], [/\bover ?the ?top\b/g, 'overthetop'], [/\bclass ([a-g])\b/g, 'class$1'], [/\bmode ?c\b/g, 'modec'],
    [/\bpre ?flight\b/g, 'preflight'], [/\bin ?flight\b/g, 'inflight'], [/\bfull ?stop\b/g, 'fullstop'], [/\btail ?wheel\b/g, 'tailwheel'],
    [/\bself ?brief\b/g, 'selfbrief'], [/\bweight and balance\b/g, 'weightbalance'], [/\bw ?& ?b\b/g, 'weightbalance'],
    [/\bvisual approach slope indicator\b/g, 'vasi'], [/\bprecision approach path indicator\b/g, 'papi'],
    [/\bspecial vfr\b/g, 'svfr'], [/\bflight review\b|\bbfr\b/g, 'flightreview'], [/\binstrument proficiency check\b/g, 'ipc'],
    [/\bsunset\b/g, 'sunset'], [/\bsunrise\b/g, 'sunrise'], [/\ba half\b|\bhalf\b/g, 'half'],
    [/\bft per min\b|\bft a min\b|\bft min\b/g, 'fpm'], [/\bkias\b|\bkt indicated\b|\bktas\b/g, 'kt'], [/\bft per nm\b/g, 'ftpernm'],
    [/\bads\b/g, 'ad'], [/\bvors\b/g, 'vor'], [/\bnotam s\b/g, 'notam'], [/\bblood alcohol\b|\bbac\b/g, 'bac'],
    [/\bcannot\b|\bcan'?t\b/g, 'not'], [/\bdon'?t\b|\bdoesn'?t\b|\bwon'?t\b|\bisn'?t\b|\baren'?t\b|\bnever\b/g, 'not'],
    [/\bmust\b|\brequired?\b|\brequires\b|\bneeds?\b|\bhave to\b|\bhas to\b/g, 'require']
  ];

  // Spelled-out letters from speech recognition ("v o r") become one word.
  function joinLetters(t) {
    return t.replace(/\b(?:[a-z] ){1,5}[a-z]\b/g, m => m.replace(/ /g, ''));
  }

  function normalize(text) {
    let t = ' ' + String(text || '').toLowerCase() + ' ';
    t = t.replace(/&/g, ' and ').replace(/[’‘`]/g, "'").replace(/[–—]/g, ' ').replace(/(\d),(\d{3})/g, '$1$2');
    t = t.replace(/(\d)\s*(?:st|nd|rd|th)\b/g, '$1');
    t = t.replace(/(\d)([a-z])/g, '$1 $2').replace(/([a-z])(\d)/g, '$1 $2');
    t = t.replace(/[^a-z0-9.%°'&\s]/g, ' ').replace(/\.(?!\d)/g, ' ').replace(/'s\b/g, '');
    t = joinLetters(t.replace(/\s+/g, ' '));
    t = wordsToNumbers(t.trim());
    t = ' ' + t + ' ';
    for (const [re, rep] of PHRASES) t = t.replace(re, rep);
    return t.replace(/'/g, '').replace(/\s+/g, ' ').trim();
  }

  const STOP = new Set(('a an the and or of to in on at for by with from is are be been being it its this that these those as into than then there their your you my me we our i ' +
    'if so do does did can could would should will shall may might also any each every all some such about per when what which who whom how up out over under ' +
    'only just not no yes plus via etc i use using used get got make made keep go going have has had let lets like say said am was were').split(' '));
  STOP.delete('not'); // handled separately below

  function stem(w) {
    if (/^\d/.test(w) || w.length <= 3) return w;
    return w.replace(/(ies)$/, 'y').replace(/(ing|ed|es|ly|s)$/, '').replace(/(e)$/, '');
  }

  function tokens(text) {
    return normalize(text).split(' ').filter(w => w && !STOP.has(w) && w !== 'not').map(stem).filter(Boolean);
  }

  function editDistance1(a, b) {
    if (Math.abs(a.length - b.length) > 1) return false;
    let i = 0, j = 0, diff = 0;
    while (i < a.length && j < b.length) {
      if (a[i] === b[j]) { i++; j++; continue; }
      if (++diff > 1) return false;
      if (a.length > b.length) i++; else if (b.length > a.length) j++; else { i++; j++; }
    }
    return diff + (a.length - i) + (b.length - j) <= 1;
  }

  function wordHit(w, said) {
    if (said.has(w)) return true;
    if (/^\d/.test(w)) return false;
    for (const s of said) {
      if (/^\d/.test(s)) continue;
      if (w.length >= 5 && s.length >= 5 && (s.startsWith(w.slice(0, 5)) && w.startsWith(s.slice(0, 5)))) return true;
      if (w.length >= 5 && editDistance1(w, s)) return true;
    }
    return false;
  }

  // Grade one key point against the words the student said.
  function pointCovered(point, said) {
    const main = point.replace(/\([^)]*\)/g, ' ');           // parentheses hold optional detail
    const toks = [...new Set(tokens(main))];
    if (!toks.length) return true;
    const nums = toks.filter(w => /^\d/.test(w));
    const words = toks.filter(w => !/^\d/.test(w));
    const numHits = nums.filter(n => said.has(n)).length;
    const wordHits = words.filter(w => wordHit(w, said)).length;
    if (nums.length && numHits < Math.ceil(nums.length * 0.75)) return false;
    if (!words.length) return true;
    const need = words.length <= 2 ? 1 : Math.ceil(words.length * 0.5);
    return wordHits >= need || (nums.length > 0 && numHits === nums.length && wordHits >= Math.min(need, 1));
  }

  const NAIL = 0.75, MOSTLY = 0.4;

  // Each key point also gets the sentence of the model answer that explains it, so a student
  // who says it the way the model answer does still gets credit.
  const altCache = new WeakMap();
  function altFor(q) {
    if (altCache.has(q)) return altCache.get(q);
    const sents = String(q.a || '').split(/(?<=[.!?:;])\s+/).map(s => [...new Set(tokens(s))]).filter(t => t.length);
    const alts = q.k.map(p => {
      const kt = new Set(tokens(p.replace(/\([^)]*\)/g, ' ')));
      let best = null, bestN = 0;
      sents.forEach(st => { const n = st.filter(w => kt.has(w)).length; if (n > bestN) { bestN = n; best = st; } });
      return bestN ? best : null;
    });
    altCache.set(q, alts);
    return alts;
  }
  function altCovered(point, alt, said) {
    if (!alt) return false;
    const nums = tokens(point).filter(w => /^\d/.test(w));
    if (nums.some(n => !said.has(n))) return false;
    const words = alt.filter(w => !/^\d/.test(w));
    if (words.length < 3) return false;
    return words.filter(w => wordHit(w, said)).length >= Math.ceil(words.length * 0.6);
  }

  function grade(q, answer) {
    const said = new Set(tokens(answer));
    const wordCount = String(answer || '').trim().split(/\s+/).filter(Boolean).length;
    const alts = altFor(q);
    const hits = q.k.map((p, i) => wordCount >= 3 && (pointCovered(p, said) || altCovered(p, alts[i], said)));
    const n = hits.filter(Boolean).length;
    const score = q.k.length ? n / q.k.length : 0;
    const v = score >= NAIL ? 'nail' : score >= MOSTLY ? 'mostly' : 'needs';
    return { hits, covered: n, total: q.k.length, score, v, words: wordCount };
  }

  // ---------- speech recognition
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const Listen = {
    supported: !!SR,
    rec: null, on: false, finalText: '', interim: '', onUpdate: null, onError: null,
    start(onUpdate, onError) {
      if (!SR) return false;
      this.stop();
      this.finalText = ''; this.interim = '';
      this.onUpdate = onUpdate; this.onError = onError;
      this.on = true;
      this._spawn();
      return true;
    },
    _spawn() {
      const r = new SR();
      r.lang = 'en-US';
      r.continuous = true;
      r.interimResults = true;
      r.onresult = e => {
        let interim = '';
        for (let i = e.resultIndex; i < e.results.length; i++) {
          const res = e.results[i];
          if (res.isFinal) this.finalText += (this.finalText ? ' ' : '') + res[0].transcript.trim();
          else interim += res[0].transcript;
        }
        this.interim = interim.trim();
        if (this.onUpdate) this.onUpdate(this.text);
      };
      r.onerror = e => {
        if (e.error === 'not-allowed' || e.error === 'service-not-allowed' || e.error === 'audio-capture') {
          this.on = false;
          if (this.onError) this.onError(e.error);
        }
      };
      // Browsers end recognition after a pause. Keep listening until the student is done.
      r.onend = () => {
        if (this.interim) { this.finalText += (this.finalText ? ' ' : '') + this.interim; this.interim = ''; }
        if (this.on) { try { this._spawn(); } catch (e) { this.on = false; } }
      };
      this.rec = r;
      try { r.start(); } catch (e) { /* already started */ }
    },
    get text() { return (this.finalText + (this.interim ? ' ' + this.interim : '')).trim(); },
    stop() {
      this.on = false;
      if (this.rec) { try { this.rec.stop(); } catch (e) { /* ignore */ } }
      this.rec = null;
      if (this.interim) { this.finalText += (this.finalText ? ' ' : '') + this.interim; this.interim = ''; }
      return this.finalText.trim();
    }
  };

  // ---------- read aloud
  const SPEAK_FIX = [
    [/\b14 CFR\s*/g, 'Part '], [/\bCFR\b/g, 'C F R'], [/\bAGL\b/g, 'A G L'], [/\bMSL\b/g, 'M S L'], [/\bNM\b/g, 'nautical miles'], [/\bSM\b/g, 'statute miles'],
    [/(\d)\s?kt\b/g, '$1 knots'], [/(\d)\s?KIAS\b/g, '$1 knots indicated'], [/(\d)\s?ft\b/g, '$1 feet'], [/(\d)\s?nm\b/gi, '$1 nautical miles'], [/°/g, ' degrees'],
    [/\bPIC\b/g, 'P I C'], [/\bCFI\b/g, 'C F I'], [/\bCFII\b/g, 'C F I I'], [/\bATC\b/g, 'A T C'], [/\bIFR\b/g, 'I F R'], [/\bVFR\b/g, 'V F R'], [/\bPOH\b/g, 'P O H'],
    [/\bAFM\b/g, 'A F M'], [/\bMEL\b/g, 'M E L'], [/\bELT\b/g, 'E L T'], [/\bADs\b/g, 'A Ds'], [/\bAD\b/g, 'A D'], [/\bVOR\b/g, 'V O R'], [/\bDME\b/g, 'D M E'],
    [/\bILS\b/g, 'I L S'], [/\bGPS\b/g, 'G P S'], [/\bRNAV\b/g, 'R-NAV'], [/\bLPV\b/g, 'L P V'], [/\bLNAV\b/g, 'L-NAV'], [/\bVNAV\b/g, 'V-NAV'], [/\bMDA\b/g, 'M D A'],
    [/\bDA\b/g, 'D A'], [/\bFAF\b/g, 'F A F'], [/\bIAF\b/g, 'I A F'], [/\bMEA\b/g, 'M E A'], [/\bMOCA\b/g, 'MOCA'], [/\bTAF\b/g, 'taff'], [/\bMETAR\b/g, 'meetar'],
    [/\bPIREP\b/g, 'pie-rep'], [/\bSIGMET\b/g, 'sig-met'], [/\bAIRMET\b/g, 'air-met'], [/\bADS-B\b/g, 'A D S B'], [/\bTFR\b/g, 'T F R'], [/\bCG\b/g, 'C G'],
    [/\bVMC\b/g, 'V M C'], [/\bIMC\b/g, 'I M C'], [/\bDPE\b/g, 'D P E'], [/\bACS\b/g, 'A C S'], [/\bIPC\b/g, 'I P C'], [/\bFAA\b/g, 'F A A'],
    [/\bV([A-Z]{1,3})\b/g, (m, s) => 'V ' + s.split('').join(' ')], [/\//g, ' or '], [/\s+/g, ' ']
  ];
  function speakable(text) {
    let t = String(text || '');
    for (const [re, rep] of SPEAK_FIX) t = t.replace(re, rep);
    return t.trim();
  }

  const GOOD_VOICE = [/natural/i, /neural/i, /premium/i, /enhanced/i, /google us english/i, /samantha/i, /aria/i, /jenny/i, /guy/i, /ava/i, /allison/i, /alex/i, /daniel/i];
  const Speak = {
    supported: 'speechSynthesis' in window,
    voice: null,
    pickVoice() {
      if (!this.supported) return null;
      const all = speechSynthesis.getVoices().filter(v => /^en[-_]/i.test(v.lang));
      if (!all.length) return null;
      const us = all.filter(v => /en[-_]US/i.test(v.lang));
      for (const re of GOOD_VOICE) {
        const v = us.find(x => re.test(x.name)) || all.find(x => re.test(x.name));
        if (v) return (this.voice = v);
      }
      return (this.voice = us.find(v => v.localService) || us[0] || all[0]);
    },
    say(text, onEnd) {
      if (!this.supported) return false;
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(speakable(text));
      const v = this.voice || this.pickVoice();
      if (v) u.voice = v;
      u.lang = 'en-US';
      u.rate = 0.95;
      u.pitch = 1;
      u.onend = u.onerror = () => { if (onEnd) onEnd(); };
      speechSynthesis.speak(u);
      return true;
    },
    stop() { if (this.supported) speechSynthesis.cancel(); },
    get speaking() { return this.supported && speechSynthesis.speaking; }
  };
  if (Speak.supported) {
    Speak.pickVoice();
    speechSynthesis.addEventListener && speechSynthesis.addEventListener('voiceschanged', () => Speak.pickVoice());
  }

  window.Grader = { grade, normalize, tokens, pointCovered, speakable, NAIL, MOSTLY };
  window.Listen = Listen;
  window.Speak = Speak;
})();
