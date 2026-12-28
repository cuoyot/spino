# Phrase defaults · responsive browser review

28 December 2026 · SCORE-01 and PRACTICE-05 · 7.1.1-beta.2 (188) with local changes based on 3702ef0e. See build.log and sources.sha256. Native Android acceptance remains open.

The Studio fixture in tests/studio.browser.test.js selects section B (59–81) in a work ending at 105. The editor offers bar 106 for a new standalone block and 59–81 when the user selects Phrase. After saving 59–64, Add phrase proposes 65–81. The test also covers a gap, switching to a movement starting at zero, draft restoration and editing saved phrases. Set STUDIO_PHRASE_CAPTURE to a fresh directory to capture the Studio form.

For the PDF example, use the [synthetic PDF and notebook](../2026-12-28-studio-loop-01/README.md) with sections.json as the study snapshot. These section numbers exercise the form independently of the short PDF. Open section B, then the study list, New block and Phrase. The editor showed 59–81 and saved a shorter phrase at 59–67. The PDF integration in tests/studio-loop.browser.test.js also verifies switching between sections and changing comparison links.

| View | Studio | PDF |
| --- | --- | --- |
| Phone portrait | [Form](phrase-390x844.png) | [Form](pdf-390x844.png) |
| Phone landscape | [Form](phrase-844x390.png) | [Form](pdf-844x390.png) |
| Tablet portrait | [Form](phrase-768x1024.png) | [Form](pdf-768x1024.png) |
| Tablet landscape | [Form](phrase-1024x768.png) | [Form](pdf-1024x768.png) |
