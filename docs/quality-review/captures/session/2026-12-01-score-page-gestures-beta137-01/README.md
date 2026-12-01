# Beta137 integrated score gestures

Responsive Chromium evidence on the beta136 release base with only the reviewed score-gesture patch, app version 6.2.4-beta.9/build137. Eight synthetic PDF/MusicXML frames cover phone/tablet portrait/landscape; source/build/browser hashes and frame states are in verification.json. Tests use tests/score-gestures.browser.test.js and the independent PDF/MusicXML fixtures. Physical-device gesture acceptance remains open.

Focused unit, annotation/framing, MusicXML view and isolated score-clock checks pass. The older PDF backup test still expects a removed export-backup action; the production app.js is identical to beta136. All earlier mark/reload checks in that test pass. Full release scope, retained first-attempt emulator files through safe installation retry and signing are recorded in docs/releases/6.2.4-beta.9-validation.json. No clean full-suite claim.
