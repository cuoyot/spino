# PROFILE-01 · Manual welcome and journal links

Responsive browser review on 21 December 2026. The local SPino 7.0.0-beta.8 (164) working tree based on 8b34dd9e produced app-3jmLj_0J.js and app-BWe7wqp6.css. The owner requested manual welcome access and a link to web stories published between app releases.

Build the app and serve the repository root with Vite. Open [Profile](index.html?view=profile), [Today](index.html?view=start), [the index](index.html) or [the newest bundled article](index.html?view=article). The [responsive run](index.html?check) opens fresh synthetic browser notebooks, with isolated storage, no MIDI access and no suppression of the welcome screen. The fixture loads the current build and prints its JS filename.

| Viewport | Language | Result |
| --- | --- | --- |
| 320 × 568 | German | Passed |
| 390 × 844 | Spanish | Passed |
| 844 × 390 | Catalan | Passed |
| 800 × 1280 | English | Passed |
| 1180 × 820 | Hungarian | Passed |

All five runs started on Today without a welcome dialog or dismissal marker. Welcome opened from Profile with three choices and could be reopened after Skip. App tour remained separate. The index and latest story linked to the localized online index. The latest story also linked to its own comments. Link bounds, minimum height and absence of background requests to spinoapp.com were checked. The Spanish flow was also inspected manually in the browser.

The web preview used an in-memory database and a simulated verification result. A test message stayed hidden until approved, then appeared with the moderator reply. Device navigation to the system browser, production deployment and real Turnstile verification remain open.
