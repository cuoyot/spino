# Studio browser review, 2026-12-12

This review covers the opt-in browser build on `codex/studio-beta`, based on `664c93ae` (6.2.6-beta.2). Use the [sample map](example.json) with a disposable work named “Vals de otoño”. The review used Chromium and synthetic notebooks with no account, physical instrument or PDF required.

## Storage and scope

- A study key consists of a version, local generation, work ID and addition timestamp where available. Keeping it in the notebook's IndexedDB database lets the write check for a live work and matching generation and revision within one transaction. Saving bypasses notebook change notifications. A manual restore retires the generation. Clearing the database clears the maps. A retired map is inaccessible through Studio. Decide how to clean up orphaned records on permanent deletion before device trials.
- A map has up to 1,000 blocks with stable IDs. Movements are positive integers. Written bars run from 0 (pickup) to 9999 inclusive. A phrase belongs to one section. Practice passages may cross formal boundaries. A block can point to one comparison. Cycles, missing references and formal overlaps are rejected.
- The summary strip shows a connector for a selected linked section when both fit in the same movement of up to three sections. Use the details panel to compare longer forms or links across movements. The outline also works without relying on colour.
- Save a copy creates a version 1 `spino-studio-map` JSON file. Restore validates the file, previews the list and asks before replacing the current work's map. Undo and Redo keep up to 40 recent changes while the page is open. The file is for local recovery. It grants no automatic permission to apply suggestions from another source.
- Defer stable per-bar identities, repeated labels in one movement, PDF anchoring, recall attempts, incremental file exchange and native packaging. The five interface languages use the current runtime locale. The example stays in Spanish.

## Reproduce

1. Run `node --test tests/studio.test.js`.
2. Run `npm run build` then `node --test tests/studio.browser.test.js` with the default browser root. Check that the ordinary work has no Studio resource.
3. Run `npm run build:studio`, set `SPINO_BROWSER_ROOT` to `dist-studio` and repeat the browser test. Set `BROWSER_PATH` to the local Chromium executable if needed. The test edits a map with network access disabled after loading the shell, checks two works with the same title, reloads the app and rejects an edit from an obsolete generation.
4. Use the sample to check phone and tablet layouts. Capture the work entry, empty state, outline, comparison and edit form. Repeat in portrait and landscape. Review device-specific actions separately before Android distribution.

## Observations

- Both builds succeeded sequentially. Studio tests passed in both modes. The targeted 22 unit checks covering Studio, notebook records, backups, locale and practice passed.
- Browser checks of the storage module confirmed unchanged notebook exports apart from the timestamp, no change notification, rejection of stale writes and separation after clear or manual restore. The map survived a same-notebook sync update.
- The Spanish responsive review used 320 × 700, 390 × 844, 844 × 390, 820 × 1100 and 1080 × 800 viewports. No horizontal page overflow was observed. No Android emulator or device was tested.
- Existing browser tests at `tests/navigation.browser.test.js:19` (catalogue navigation) and `tests/work-detail.browser.test.js:82` (Calendar summary) failed on both this ordinary build and a separate build of the base revision. Keep them open for regression review. This partial checkout excluded optional media. These results cover the web editor only.
