# Clear to Pass ✈️

A calm practice space for pilots getting ready for the **oral portion of their checkride**.
You've done the work. Clear to Pass helps you practice *saying it* so you walk in confident.

## How it works

1. Pick a checkride: **Private Pilot, Instrument Rating, Commercial Pilot, or Flight Instructor (CFI)**.
2. Choose how many questions, a think time, and topics. The bank is shuffled every time, with standard and "deep dive" questions mixed together like a real oral.
3. Read the examiner's question while a gauge-style timer counts down, then **answer out loud**. You can also **record yourself**.
4. See the checkride-ready answer, the key points the examiner wants to hear, and the reference. Play back your recording, rewrite the answer in your own words, and rate yourself honestly.

### Checkride scenarios
Each certificate has twelve realistic, chained scenarios set at real airports (Catalina, Oshkosh, the Hudson River corridor, Arcata, Telluride, Leadville, and more), including a Pacific Northwest set: the San Juan Islands, Snoqualmie Pass, the Columbia River Gorge, winter IFR from Paine Field, crossing the Cascades, coastal fog at Astoria, Mt. Rainier tours, Boeing Field, Bend, and Hillsboro. Each one starts with an examiner briefing (aircraft, route, people on board, METAR/TAF/NOTAMs), and the situation changes as the questions go on. Weather is practice weather; always check current charts and the Chart Supplement for real flights.

### Visual drills
Examiners love to hand you a picture. Each checkride has a **Visual drills** page with drawn, randomly generated practice, so it never runs out:

- **VOR:** read a CDI with TO/FROM flags ("which radial?") and match an indication to a position on the chart
- **Holding entries:** a real-style hold clearance plus your heading; pick direct, teardrop, or parallel, then see it drawn
- **Approach plate:** a practice ILS/LOC plate (DA, MDA, glideslope intercept, MSA, missed approach)
- **Sectional chart:** airspace symbols, Class B/C/D floors and ceilings, airport data blocks, obstacles and MEFs
- **Airport signs, hold-short markings, and light gun signals**
- **Instrument failures:** a full six-pack to diagnose (blocked pitot or static, vacuum, electrical, unusual attitudes)

Plates, holds, and instrument failures ask you to **say your answer out loud first**, then check yourself. Charts and plates are drawn practice versions, not real FAA charts.

### Points, Hold Short, and the sign-off
| Earn points | |
|---|---|
| 😌 Nailed it | +10 |
| 🙂 Mostly | +5 |
| 😬 Needs work | +2 |
| 🎙️ Recorded your answer | +3 |
| ✍️ Wrote it in your own words (first time) | +5 |
| 🗺️ Completed a scenario | +50 (repeat +10) |
| 🧭 Correct visual drill (up to 40 a day) | +2 |
| 🛫 Finished a flight of 5+ questions | +15 |
| 📅 Practiced on a new day | +10 |

Rating points count once per question per day, so points can't be farmed.

A module shows **HOLD SHORT: not ready yet** until all six requirements are met. That status means: go back to your study materials and your CFI. When all six are met it raises the gold **READY FOR CHECKRIDE** flag and unlocks a printable confidence sign-off:

1. Reach the point goal (PPL 2,500 · IR 2,200 · CPL 2,000 · CFI 3,000)
2. Practice at least 80% of the questions in every topic
3. Master 75% of the bank ("Nailed it" on two different days)
4. Complete every checkride scenario
5. Pass the Mock Oral (25 random questions + 1 scenario, at least 80% rated "Mostly" or better). It unlocks at 75% of the point goal.
6. Read the visuals: get every visual drill type right at least 3 times, and score 80% or better on your last 30 drill answers

The sign-off is a personal confidence milestone, **not an FAA endorsement**.

### Saving progress
The pilot's name, points, ratings, notes, and sign-offs save automatically in the browser (localStorage). Voice recordings are stored on the device (IndexedDB) and are never uploaded. **Settings → Download backup** exports progress to a file that can be restored on any device.

## Running it
It's a static site with no build step and no server. Open `index.html` in a browser, or host it anywhere.

**GitHub Pages:** in the repo go to **Settings → Pages**, set **Source** to "Deploy from a branch", pick the branch and `/ (root)`, then save. The site will be at `https://<username>.github.io/<repo>/`.
(Voice recording needs HTTPS, which GitHub Pages provides.)

## Adding questions
Questions live in `data/*.js`, one file per certificate. Add an entry to `questions`:

```js
{ id: 'p084',                 // unique and never reused (progress is keyed by id)
  t: 'Airspace',              // topic (new topics appear automatically)
  d: 'hard',                  // optional: marks a "Deep dive" question
  q: 'The question as the examiner would ask it',
  a: 'The checkride-ready answer, in first person',
  k: ['Key point 1', 'Key point 2'],
  r: '14 CFR 91.155' }        // reference to study
```

Scenarios follow the same pattern (see any `scenarios` array).

## Project layout
```
index.html          app shell
css/styles.css      dawn / night-flight themes
js/core.js          module registry
js/storage.js       progress, points, readiness rules
js/recorder.js      voice recording (device-only)
js/drills.js        visual drill generators (VOR, holds, charts, signs, plates, six-pack)
js/app.js           views and practice sessions
data/*.js           question banks + scenarios
```

## Accuracy
Answers are written from the FARs, AIM, and FAA handbooks, but regulations change. Have a CFI review the content, and always verify against current official sources.
