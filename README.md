# Overtone

A free piano tuning web app that measures each piano's inharmonicity and calculates a custom stretch tuning, built as an alternative to paid tuning apps.

## Features
- Measures string stiffness (inharmonicity) on sample notes and keeps learning while you tune
- Solves a tuning curve for all 88 keys that minimises beating in octaves, twelfths, double/triple octaves, fifths and fourths
- Piano sizes (spinet to concert grand) with typical stiffness profiles; bass-bridge, wound/plain and strut breaks
- Strobe rings per partial, needle, 2-second history, peak views, live spectrum, full-screen strobe
- Automatic / stepwise / manual note switching; treble strike averaging; attack skip and adjustable response
- Unison helper that counts beats between two strings
- Pitch raise with section-based overpull, weighted reading history and safety caps
- Temperaments, any A4, phone calibration, reference tone, mic level meter
- Client log: client details, piano notes, visit notes and tuning history, backups

- Works offline after the first visit (service worker + web app manifest); installable to the home screen
- AudioWorklet capture, adaptive analysis load, follows pianos far off pitch, troubleshooting sample recorder

## Layout
- `src/core.js`: DSP, inharmonicity, curve solver, beat analysis (runs in Node for tests)
- `src/app.html`: the interface (core is inlined at build time)
- `build.py`: builds `index.html`, the single file to host or open
- `sw.js`, `manifest.json`, `icon-*.png`: offline support and install
- `tests/`: synthetic piano audio generators and headless-browser tests

## Use
The microphone needs an https page. Host `index.html` (GitHub Pages, Netlify) and open it on your phone, then Add to Home Screen.

## Develop
```
python3 build.py
node tests/test.js          # DSP checks
node tests/mkwav.js && python3 tests/e2e.py   # browser test with fake mic (needs Chrome + Playwright)
```
