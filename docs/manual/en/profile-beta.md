# Profile and the beta introduction

In the 6.0.0 beta, open Profile and choose Appearance to select Light theme, Dark theme or Match device theme. The selection is saved with notebook preferences. Existing notebooks keep their previous dark appearance until you change it. New notebooks follow the device theme.

Android beta 10 appearance (2026-10-15): navigation screens use a quiet background with softly raised weekly summaries and content cards. Headings, context, routine rows and repertoire tables stay flat. Existing activity colors remain. Dark mode uses a deeper background, lighter cards and a subtle light edge to keep the same visual separation. This hierarchy is verified in both themes in responsive browsers and published in Android beta 10/build49. Physical/native visual acceptance remains open; the iOS Simulator download remains beta 9/build48.

## Getting started in the local SPino 7 preview

SPino opens on **Today**. To explore the three starting options, go to **Profile → Welcome**. You can reopen them whenever you like. A new notebook uses the first supported language on your device. Choose **Edit my profile** to change the language, level or weekly goal. You can also skip this step. Existing notebooks keep their settings.

- **I want to learn to read music** opens the reading path. In the first lesson, use the diagram to find C, D and E on your piano. Tap **Listen** to hear the example or **Start reading** for a count-in. SPino uses a connected MIDI piano automatically.
- **I want to practise a piece** opens the file picker. Choose a PDF and save the piece to open it for annotation. Close the form to return to the start screen.
- **I want to organise my repertoire** opens the library so you can add and tag pieces.

**Skip** returns to Profile. You can explore the six main screens later through **Profile → App tour**. Closing the tour returns you to the previous screen.

## Ratings and sharing

In this preview, SPino can ask Google Play for a rating prompt once on this device after you save practices on three different days. Manual entries and sessions with no elapsed time do not count. The request is limited to Google Play installs. Google decides whether to show the prompt.

Rate app opens Google Play on Android or requests Apple's in-app review on iOS. Apple decides whether to display its review panel. Share app opens the system sharing sheet with the public SPino website; notebook contents are not included.

The warm-up introduction opens at its heading and initial scroll position. Targeted iPhone and iPad simulator portrait/landscape checks verified this in the beta.

The beta includes iOS Core MIDI and the Apple Bluetooth MIDI connection panel. USB/Bluetooth instrument and pedal acceptance still requires physical hardware. Local reminder integration is implemented; notification delivery acceptance is recorded separately in the release verification document.


In beta 2, Profile is at the top left of the fixed app header. The page title, relevant library/calendar/Quick practice controls and MIDI stay visible while the middle content scrolls. Main navigation remains at the bottom on portrait phones and at the side in existing tablet/landscape layouts. Fullscreen practice and scores hide or cover both sets of app chrome. MIDI has a pale background in light mode; hold it for instrument settings, or tap while disconnected to attempt reconnection.

The beta header keeps at least 68 px of usable height, plus device safe-area insets. Notch-specific responsive browser checks cover portrait and landscape; these are distinct from physical-device acceptance.

## Connect another device

On the connected device, open Profile → Connect another device → Show my notebook QR. On the new device, open the same Profile option and choose Scan a notebook QR, or Enter a connection code. After reading the QR/code, select the indicated sync file in the same Google Drive/iCloud account. The QR does not sign you into that account or carry its credentials. SPino checks the notebook identity before retaining file access. Wait for your provider's upload to finish before connecting the other device. Camera/provider behavior still requires native-device acceptance.

## Backup formats and conversion

Both formats contain repertoire, practice history, scores and annotations. The default compatible JSON copy retains format 1. An organized format 2 copy separates notebook state, repertoire, scores, annotations and score views into sections inside one file; beta 3 or later can restore it. Older apps cannot open format 2. The export dialog requires acknowledging this before writing a format 2 copy.

Convert a backup creates a separate compatible or organized copy without restoring it or modifying its source. Restore previews the format conversion and annotation count before asking permission to replace the local notebook. Future unsupported formats require updating SPino; no data is changed. Cloud synchronization still uses format 1, so choosing an organized manual copy does not change the shared file format.

Current source follow-up (2026-10-14): Light appearance also applies to floating score tools and their annotation/framing panels. Text labels and selected actions were checked in responsive browser layouts; this correction awaits a later packaged release.

## Synchronization errors

The current source shows update errors directly in Backup & sync, including the failed step when known. Use Try again to retry an enabled connection. Temporary provider read failures receive up to three automatic retries while foreground synchronization is eligible. Invalid notebook data and failed writes still require attention. This behavior is browser/synthetic verified and awaits a native release; the existing beta 5 keeps the detailed message under Manage → Connection details.

## Current source: consistent primary headers

The primary header uses the same 68 px height and title/Profile/MIDI alignment across the main destinations. Library's My repertoire and Catalogue tabs sit below the primary bar and stay available when its page scrolls. Calendar keeps Week/Month beside its title. This correction is included in the signed Android 6.0.0/build53 package and verified in responsive browsers in both themes and three languages. Native installation and first-launch foreground are checked separately; populated native/physical visual acceptance remains open. Public beta 13/build52 retains the preceding layout.


## Beta130 interface refinements

The disconnected MIDI icon opens Instrument settings directly for first-time and keyboard use. A remembered native device keeps tap-to-reconnect; a failed reconnect opens settings. Narrow/touch views hide browsing scrollbars while preserving scrolling.

Verified with synthetic responsive-browser evidence on 26 November 2026. Emulator replacement/data retention is recorded separately; physical-device acceptance remains open.


## Current source review: exact practice tempos

In Practice preferences, tap the displayed reading or technique BPM to enter an exact tempo. Enter applies a valid value; Escape restores the previous value. The slider remains available and **Save changes** persists the preference. Synthetic responsive-browser verification: 27 November 2026; local source, not a new published beta.
