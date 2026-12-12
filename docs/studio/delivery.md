# Studio delivery and review

Implementation sequence for the [Studio design](README.md). The [first browser review](browser-review.md) covers the entry and standalone map. The stage names below are internal review milestones. No version number, public distribution, Play submission or website release is assigned.

## Build isolation

1. Keep all work on `codex/studio-beta`. Sync fixes from master at review boundaries. Keep each milestone small enough to revert separately.
2. Gate Studio with a build-time opt-in that defaults to off. Start with a dedicated Vite mode, port and disposable browser profile. Block Studio entry and module loading in the normal build. A hidden button alone is insufficient. Verify direct navigation, Back and persistence in both modes.
3. Before device trials, add a separate Android review variant and launcher label **SPino Studio Beta**. Candidate application ID is `com.miguecoll.spino.studio`. Preserve the existing release ID and the existing debug suffix `.beta` in [build.gradle](../../android/app/build.gradle). Verify the resolved application ID, provider authorities, app actions, notification routing, backup destinations and packaged web assets. Test the ordinary build again after switching modes. Keep the experimental build out of the usual beta downloads.
4. Use synthetic notebooks. Never link the test installation to a live Drive account. For each APK review, replacement-install on the review emulator, verify foreground activity, notebook preservation and coexistence of all three packages. Record browser evidence separately from emulator and physical-device observations.

## Work packages

| Stage | User outcome | Acceptance gate |
| --- | --- | --- |
| S0 · Entry and isolation | Find Studio from a work in all five languages. | Normal UI unchanged. Correct Back path, trash handling, no automatic downloads, separate local test data. |
| S1 · Standalone map | Create A–B–A′, an inner phrase, a shared-start relation and a cue. | Rename, adjust endpoints, undo, close and reopen offline. Compare passages with the PDF closed. Save and restore a local study document. |
| S2 · PDF links | Link a selected range, see the highlight and jump back to the same block. | Split systems, page breaks, zoom, rotation and a changed PDF work without modifying existing annotations, crops or framing. |
| S3 · Recall | Start at A′, compare endings, reconstruct order and practise the join. | Hide, reveal, rate and revisit. No duplicate minutes, no edits to historical sessions. Test on a phone and tablet. |
| S4 · File exchange | Take an excerpt to a teacher or chat and review suggested additions. | Export preview, offline validation, partial approval, undo and replay pass the cases below. Every proposed mark can be made manually. |
| S5 · Release candidate review | Recover work on a fresh profile and continue with an existing library. | Verify recovery, storage changes, supported languages and ordinary build regressions. Review usability evidence and known limitations before scheduling a release. |

**First implementation change** — Land the gated route and one offline create / reopen flow. In an isolated browser profile, open a synthetic work with no asset, create “Return” at bars 9–12, reload, open it again, press Back and confirm the same work. Compare the original notebook export and cloud-dirty events before and after the Studio edit, ignoring export timestamps. Repeat with the flag off. A preview of the route alone does not close S1.

## Integration points

Paths are relative to [src/companion](../../src/companion). Keep new domain and rendering logic in a small `studio/` directory and connect it through the existing shell.

| Existing surface | Proposed change |
| --- | --- |
| `work-detail.js`, `app.js` | Add a resource scoped to the current work, dispatch through `go('studio', work.id)`, retain Library selection and restore map focus through route history. Leave trashed works on their existing restore screen. |
| `locale.js`, `locale-ca.js`, `locale-de.json`, `locale-hu.json` | Follow the English and Spanish UI helper and its lookup tables. Include all five locales from S0. Check existing dictionary keys before adding context-specific copy. |
| `store.js`, `model.js`, `cloud-merge.js` | Keep Studio state out of the synchronized notebook payload. Isolate study reads and writes as described below. Keep notebook schema version 1 for the experiment. |
| `pdf-viewer.js`, `score-view.js`, `pdf-annotations.js` | Reuse the page transform, zoom and hit testing. Add a transient overlay with a distinct editing mode. Existing score-view sections are landscape reading crops. They have no musical hierarchy. |
| `musicxml-analysis.js`, `musicxml-segments.js` | Later, take written index and label from the selected piano parts. Verify bar alignment across parts. Convert inclusive Studio ranges to the library's zero-based, end-exclusive selection boundaries. Preserve ties and pickup ambiguity for review. |
| `work-practice.js`, `saved-session-card.js` | Keep recall attempts separate from timed sessions. A future explicit “Practise this passage” may prefill a new repertoire draft without overwriting the work goal. Reuse the shared card for saved summaries. |
| `library-contract.js`, `complete-backup.js` | Reuse bundled Ajv 2020 and fflate patterns. Keep import schemas, user-directed exchange and recovery archives distinct. |

## Local document and recovery

- The browser beta uses dedicated IndexedDB keys in the active notebook database. This allows atomic verification of the work, notebook generation and map revision. Keep study records outside the notebook export and synchronization data. Keep recovered notebooks separate. Never attach a map by work title.
- Store movements, ordered bars with stable IDs and editable labels, inclusive single-movement ranges, nested formal blocks, optional overlapping practice spans, relations, cues and annotations. Reject cycles, reversed bounds, missing references and formal children outside a parent. Keep selection, zoom and collapsed state independent of musical revisions.
- Allow map-only documents. A region can refer to a range before individual bars are located. Store page number from 1, normalized coordinates in the same orientation as the viewer, asset ID and hash of the source bytes. One span may need several regions. Require review when bar boundaries move. Direct navigation to an unmapped bar must never imply exact positioning.
- Persist a complete change in one transaction with a revision check. Capture import mappings and history in the same transaction. On failure retain the draft and expose retry. When an edit would leave dangling references, list dependents and offer reassignment or cancellation.
- In the current shell notebook writes can trigger `cloud.markDirty()`. Avoid `store.save`, `saveAnnotations` and `saveScoreView` for Studio changes. Inspect local asset availability before score entry. The existing `ensureScoreAsset` path may request Drive retrieval. Leave retrieval to a separate user action outside Studio.
- Provide a user-initiated local Studio recovery file before accepting important work. Make clear which sources, attempts and documents it contains. Test fresh-profile restoration and relinking. Keep Studio data excluded from automatic Drive transport, diagnostic logs and existing backup formats during trials. Describe the separate copy in the beta. Before general release, settle complete local backup coverage and guard device reset, account changes, restore, trash and permanent deletion against loss or unintended reattachment.

## Adapting the 0.1.0 handoff

The original design package is a draft. Keep its three contracts for document, request and response distinct. Reconcile the following before freezing a new contract version.

| Draft assumption | Change to test |
| --- | --- |
| Every exchange has a PDF hash | Support map-only study with no source. Bind an export to its actual selected context, including attachments if present. Never invent a PDF hash. |
| Regions belong to individual bars | Permit a range-level region while refining an excerpt. Never infer unseen bars. |
| A local file is interchangeable with a chat export | Use an allowlist for the chat request. Default to selected ranges and selected labels. Exclude practice records, profile, paths, unrelated notes, PDFs and cloud metadata by default. Preview dependency expansion and each attachment. |
| A valid JSON response can be applied | Validate version, identity, scope including interior bars, hierarchy and dependencies locally. Explain uncertainties. Show differences in the map and score. Start with no proposals selected. Treat imported text as inert. |
| Accepted proposal IDs are sufficient | Persist temporary-to-local ID mappings, file digest and last applied revision. A second partial acceptance must resolve links to blocks created in the first transaction. |

Allow only additions of blocks, relations and annotations. Preserve printed observations, interpretations and personal choices separately from provenance. The user manually moves files to a service of their choice and decides what leaves the device. Offer instructions and individual files alongside an optional ZIP. Embed validators locally. Missing score content should produce an explicit limitation.

**Replay fixture** — Export at revision 7. Accept only the new A′ block at revision 8. Reopen the identical response, skip the accepted block and attach its cue using the stored ID. A change to the work map between approvals, or different bytes with the same response ID, blocks further application. Undo the second approval and verify the cue and its receipt disappear together. A reference outside the excerpt blocks that proposal and dependents. Wrong piece, unknown export and incompatible version block the batch.
