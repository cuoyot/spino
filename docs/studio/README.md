# Studio beta plan for SPino

Status | PDF and chat exchange verified in Chromium. Android beta integration awaiting native review
--- | ---
Baseline | `master` at `664c93ae`, SPino 6.2.6-beta.2, Android build 146
Working branch | `codex/studio-beta`
First review | Build a map for one repertoire work, close the score and recover a return from memory
Delivery | [Beta stages, integration decisions and acceptance tests](delivery.md)

Studio is a space within a repertoire work for understanding its structure and practising recall. A pianist should be able to answer three questions away from the written score. Where am I in the piece? What changes on this return? Can I start here without playing from the beginning?

## Try the current browser beta

Run `npm ci` and `npm run dev:studio` on this branch. Open the local URL on port 5187 in a disposable browser profile. For a production-style review run `npm run build:studio` followed by `npm run preview:studio` on port 4187. Each origin has its own local storage. The normal build uses `dist` and loads Studio only when the Android plugin confirms the existing beta application ID. Build the two modes sequentially because both prepare shared resources in `public`.

Open **Library → My repertoire**, add a sample work, then open its **Studio · Beta** resource. **Restore map** can load the [24-bar review example](example.json). Check the destination and block list before confirming. Select **A′ · Regreso** and compare it with **A · Tema**. Edit the cue and check Undo, Redo and Back. The example is an invented exercise.

To start from an unstructured local PDF, open the work and choose **Studio → Create structure with ChatGPT**. Review the prompt, then copy or save it and download the original PDF only if you intend to share it. The PDF includes any identifying information and markings already embedded in the file. Studio makes no provider request. Take both to your own chat, then paste the JSON or choose a file in **Import analysis**. Check bar locations and accept selected sections. The shape and ordering of the sections come from the reply. The optional local geometry detector only estimates bar positions.

Save a separate JSON map copy before changing profiles, replacing a notebook or removing data. It includes block names, ranges, links, notes, cues and optional PDF fingerprint and coordinates. It excludes notebook data, PDF bytes, work ID and history. Recall exercises, manual coordinate adjustments and cross-device study sync remain future work.

See [Android handoff](android-handoff.md) for the updated distribution decision. The original delivery plan below is historical where it conflicts with that handoff.

See the [review record](browser-review.md) for storage decisions, current limits and test commands.

## Entry and language

Add **Studio** as a resource in **Library → My repertoire → work**, between the score and Recordings. Keep Practice and Schedule available. Open a dedicated page with the work title, Back and the current map. Preserve the existing five main destinations and three Library tabs. Evaluate a cross-work shortcut only if finding Studio becomes a problem in testing.

Use the stable route name `studio` and the existing runtime language. Localize the name, actions, help, accessible names, errors and empty states. Keep the notation A′, user labels, musical titles and IDs unchanged. Keep Studio separate from the existing verb “Study”. These are proposed strings for review in context.

| Language | Section | Map | Score | Memory | Entry hint |
| --- | --- | --- | --- | --- | --- |
| English | Studio | Map | Score | Memory | Map the piece and practise from memory |
| Español | Estudio | Esquema | Partitura | Memoria | Organiza la obra y practica de memoria |
| Català | Estudi | Esquema | Partitura | Memòria | Organitza l’obra i practica de memòria |
| Deutsch | Studio | Übersicht | Noten | Gedächtnis | Das Stück gliedern und auswendig üben |
| Magyar | Stúdió | Vázlat | Kotta | Memória | Tagold a darabot, és gyakorolj fejből |

Use an experimental badge only in review builds. The hint explains that this is a place to study the piece, especially in languages where Studio suggests recording.

## What the first review should feel like

Use a disposable 12-bar work with three sections. This is a scripted example, with no claims about a real score. The pianist already knows that the last phrase begins like the first and ends differently.

```text
‹ Work                 Studio · Return study              Saved on device

   Map                Score                Memory

   A · Opening          B · Contrast           A′ · Return
   bars 1–4       →     bars 5–8         →     bars 9–12
                                               ↳ Starts like A
                                               ↳ New ending in bar 12

   Selected     A′ · Return                           Edit block
   Cue          Listen for the change in the bass
   Actions      Compare with A   ·   Show bars   ·   Start here
```

1. Open a work that has no map. Offer **Create first block**. A block needs a name and a written range. Enter a run of bars once, then select ranges by first and last bar. A small excerpt is enough. Never force the user to draw a box around every bar of a score.
2. Make A, B and A′. Link A′ to A with **Same beginning**. Add the changing ending and a personal cue. Fold and expand the phrase list. The map can fill the screen without the PDF.
3. If the PDF is local, choose **Show bars**. Map the region once if needed. Subsequent visits jump directly to it. Return to the same selection in the map. Renaming A′ or adjusting its span is a single edit across both views.
4. Choose **Start here** for A′. Hide the score, continuation, cue and answer-bearing labels. Ask the player to begin at bar 9 and continue through the new ending. Offer **Show cue**, then **Reveal**. Record independent, assisted or unsuccessful recall as a self-assessment.
5. Try the transition from the end of B into A′. Reopen offline and find the map and attempt intact. Returning to the work and then Library restores the originating scroll position.

The first map review covers steps 1–2 and persistence. The first complete practice review includes steps 3–5. Neither requires automatic note recognition or a chat account.

## Interaction decisions

| Situation | Expected behaviour |
| --- | --- |
| No local PDF or a MusicXML-only work | The map and memory practice work from written bar labels. Keep score linking optional. Never fetch a missing score when Studio opens. |
| New PDF or a different edition | Keep the map. Mark mismatched regions for review and offer relinking. Never transfer geometry by title or printed bar number. |
| Pickup, repeated numbers, two movements | Labels can repeat. Resolve by movement and persistent bar ID. Show movement context when needed. |
| Return or first and second endings | Distinguish a written A′ from a repeat of A. Mark a cue for a pass in text until a playback route is available. |
| Difficult join across two sections | Make a practice span that crosses the boundary. Keep both formal sections intact. |
| Dynamic over multiple bars | Allow an independent span such as a crescendo across bars 3–6. Show whether it describes print, interpretation or a personal decision. |
| Narrow phone or keyboard | One view at a time, accessible outline and explicit start/end controls. No action requires dragging or colour recognition. |
| Tablet | Map and inspector side by side where space permits. Full-screen score and map remain available. |
| Failed save or changed underlying work | Preserve the draft, explain the conflict and offer retry or a local copy. Prevent silent loss on Back. |

## Product boundaries

Every action remains usable by hand, free of charge and offline after installation. Keep the existing GPL-3.0-or-later project terms. Studio requires no new account, API key, model, analytics or subscription. A user can later take selected files to a teacher or personal chat. SPino makes no provider request.

Defer free-form canvas layout, automatic PDF analysis, per-note anchoring, inferred harmonic functions, expanded repeats and performance scoring. A later harmony or expression view should read existing annotations. A later MusicXML adapter can suggest anchors. Users should never have to rebuild a second map for a different view.

**Review decision after the first trial** — Can a pianist find the return, describe its different ending and start there without opening the score? Record where they hesitate and how much mapping they had to do. Test a contrasting piece and a second session before drawing conclusions about retention.
