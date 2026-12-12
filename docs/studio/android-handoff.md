# Studio handoff for the existing SPino Beta

## Decision on 12 December 2026

The requested target is the existing Android beta, `com.miguecoll.spino.beta`, with the player's current notebook and repertoire. This supersedes the earlier separate Android variant plan. The native Notebook plugin exposes the package check. A regular web build and the stable Android package keep Studio hidden. The web-only Vite mode is for disposable review. No version bump, APK, AAB, installation or deployment has been completed here.

## Continue on the release computer

1. Inspect the local tree, latest master and branch before integration. Keep unrelated work intact. Base at handoff was 6.2.6-beta.2 (146) from `664c93ae`. Check the live website and history before choosing the next available version and code.
2. Use a complete checkout including the warm-up media. Follow AGENTS.md. Run `npm ci`, `npm run build` and the normal tests. The Studio unit tests are `tests/studio.test.js` and `tests/studio-exchange.test.js`. Run the Studio browser test against both regular dist and dist-studio. Build these sequentially and use the normal dist for Capacitor sync.
3. Before any replacement install, compare the beta signing certificate with the installed beta or the previous published beta APK. A fresh Android debug key cannot update that installation. Preserve the existing notebook and never uninstall or clear storage to resolve a mismatch. Check the existing emulator with `scripts/review/install-beta-preserving-notebook.py` and a private recovery archive. Test with disposable data and keep private materials outside source control.
4. Verify a work with an existing local PDF opens without fetching a cloud asset. Exercise the Android document picker for TXT, original PDF, excerpt PDF and map JSON, clipboard, pasted and file-based replies, back navigation, rotation, offline reopen and Undo. Confirm that the notebook export and cloud change counter remain unaffected. Confirm the stable package stays hidden.
5. For the requested website beta, follow the project signing, release notes, artifact checks, site generation and Wrangler verification in [website deployment](../website-deployment.md). A push to the feature branch is only a source handoff. There is no request for a stable Play rollout.

## Current behavior and limits

- A new work starts with zero blocks. Prompt scope `structure` accepts independently selected sections and keeps a comparison only if both endpoints are selected. Subsequent exchanges can add phrases, practice spans, notes, cues and comparisons. A token binds the reply to its work, local revision, scope and PDF context. Export again after any accepted change. This is a narrow beta contract, separate from the earlier design draft.
- Bar detection estimates paired piano staves and continuous barlines using local PDF pixels. It assumes a single movement starting at 1 and at most 16 pages. Pickups, other layouts, skewed scans and repeated labels may need manual work. Failure to localize bars leaves the editable text map. Check the preview before sharing an excerpt. This feature does not recognize pitches or chords.
- The web-only test with a four-page piano PDF started with no structure, exported a prompt and PDF, reviewed an answer, applied seven sections, displayed the selected bars across a page break and exercised Undo and Redo. Detected 19 systems and 44 written bars. No real notebook was used. The Android Java bridge and signing still require device verification.
- Baseline failures previously reproduced on both the base and feature browser builds are recorded in [browser review](browser-review.md). The optional Studio documents stay local and outside notebook backups. Confirm manual map recovery before relying on them.
