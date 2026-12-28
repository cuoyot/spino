# Manage your repertoire

The bundled catalogue currently contains 129 score editions: 55 MusicXML/MXL and 74 PDF. It includes all 15 Bach two-part inventions and 15 three-part sinfonias and Burgmüller Op.100 studies 1–18, plus 19 pieces from Schumann’s Album für die Jugend Op.68. Albéniz’s original solo-piano Rumores de la Caleta, Op.71 No.6, is also included. Each edition offers an individual download and a preview; PDF previews show the first page. Different editions or arrangements can represent the same underlying composition. The results show a separate count of identified works; the current conservative count is 106, excluding five unresolved original entries. Open More filters to combine a broad musical period with composer, search, format and download state. Satie is grouped under Early modernism; Debussy under Impressionism. These categories do not imply an edition license or difficulty.

The **My repertoire**, **Catalogue** and **Multimedia** tabs remain visible below the app header as you scroll. Scrolled content stays covered by the navigation band.

Open a piece from **Library → Repertoire** to see its study stage, music-stand membership, musical target, next passage/goal and target tempo. Existing notes and printed tempo remain visible when present.

**Practice** is the main action; **Schedule** prepares a practice for the calendar. The separate score row opens the attached PDF or MusicXML score. The print icon beside it prints that score. Without a local score, the row offers **Add PDF** or the catalogue entry as appropriate.

The **Recordings** row shows the piece's recording count and opens Multimedia. **Record** beside it starts recording for that piece. Select **More options** (the three dots) for **Edit**, **Put on / Take off the stand**, and **Delete work**. Deletion still asks for confirmation and moves the work to Trash, preserving its score, annotations, history and plans. A work opened from Trash offers **Restore work** and its retained session history.

**Sessions for this work** uses the same saved-session cards as Progress, Today and Calendar. Worked passages appear within the shared card. Select the card, or focus it and press Enter, to open the session.

Verified against the responsive browser source review at `repertoire/2026-10-19-work-detail-05`, using a disposable synthetic notebook. Native-device and owner visual acceptance remain open.

Library scrolling verified in the responsive browser at `repertoire/2026-10-19-sticky-tabs-02` (both themes, phone/tablet orientations and 320 px). Native-device visual acceptance remains open.

The **Catalogue** combines PDF and MusicXML/MXL scores in one alphabetical list. Search by title or composer, choose **All scores** or **Downloaded**, and optionally filter by format or composer. More results appear as you approach the bottom; **Show more scores** also works with the keyboard. Returning from a score's details keeps your place in the list.

Select the eye icon to inspect a score before saving it. PDF previews show the first page and work offline. MusicXML previews load an opening excerpt using your download network preference. Previews do not add the score to Downloads or your repertoire. Select the download icon to save the complete edition. Once saved, its row offers opening and **Add to repertoire**. Select a title for source/edition details.

**Transfers** combines PDF and MusicXML requests, including progress, retry, pause and completed downloads. The network preference controls transfers; if a browser cannot identify Wi-Fi, allow any connection to download. **View downloaded** returns to your local catalogue.

References without score files, internal analysis reports and editorial research are excluded from the visible catalogue.


2026-11-06 beta115 release: owner accepts the reviewed event/work detail cleanup. Event and work titles stay inside their overview cards, Close is inside the overview, events show a calendar date tile and weeks/days remaining. Work overview includes thumbnail-to-score opening, added date (explicitly unknown for legacy records) and saved attributed practice totals shared with event/repertoire rows. All five work overview actions are in one Actions menu. Shared saved-session design and existing notebook/assets are retained. Source/browser acceptance is recorded in the new dated event and repertoire evidence; native/release verification is recorded separately in docs/releases/6.2.1-beta.3-validation.json.

### Keep both MusicXML and PDF

In the December 2026 browser review, open a complete MusicXML score and choose **Edit score → Framing**. Pause first during practice. Set the zoom, turn the screen to the orientation you want and choose which labels and fingerings to show. Use **Annotate** to add a finger number to an individual note, including a note in a chord.

Select **Convert to PDF**. Check the zoom, orientation and screen dimensions in the warning. **Cancel** leaves the score unchanged. **Create PDF** saves the full score with the selected parts and visible markings fixed on the pages. The PDF opens as the default for this edition. The original and its MIDI following remain available.

In either version, open **Framing**. Under **View now**, tap the name of the version you want to open. Under **Default**, tap the star beside the version you want next time. The filled star can be on a different row from the selected circle. Changing the star keeps the current score open. Each version retains its own edits. SPino keeps one linked PDF per edition. Excerpts remain in MusicXML.

### Frame a PDF

In the December 2026 browser review, open **Edit score → Framing**. Use **−** and **+** to adjust the zoom and drag to position the page. Select **Save frame** to remember the view for the current orientation.

- The page inside four corners fits the whole sheet temporarily.
- The diagonal arrows toggle full screen where available.
- The circular arrow resets the saved frame for this orientation.
- **Split page** lets you mark sections by dragging on the score. Finish editing to read the sections one at a time in landscape.

### Add musical notes to a PDF

In the December 2026 browser review, open a PDF and choose **Edit score → Annotate**. During practice, pause first. The floating toolbar stays dark over the white PDF, even in light mode. The selected tool stays highlighted. Choose **Pen** to adjust the color and line thickness in one row.

Choose **Text** and tap the page to write directly on the score. The toolbar hides while you type. Tap another text annotation to save the current one and edit the next. Tap outside or press Enter to finish. On a hardware keyboard, Shift+Enter adds a line and Escape cancels the edit. To remove an annotation, use **Erase**.

Double-tap **Text** or tap **Aa** beside the size slider to preview six styles. Choose **Vintage score** for italic lettering or **Handwritten** for a pencil-like note. To restyle an existing annotation, choose **Select**, tap the text and then tap **Aa**. You can undo the font change.

Select **Musical notes** and choose a value from a whole note to a sixty-fourth note. Pick a color and adjust the size slider to preview the figure. Size is relative to the page width.

Tap where the notehead belongs, or hold and drag it into position before lifting your finger. Use **Select** to change an existing note's value, size or color. **Undo** and **Redo** also work on notes. The marks print with the score and leave the original PDF intact. Use a version that supports musical notes when restoring a backup that contains them.

### Close a score opened for annotation

In the current web review after beta115, **Close** stays visible in the PDF’s floating bar, including while annotating or adjusting framing. It returns to the work after pending annotations/framing have saved. If saving fails, the PDF remains open with its marks and the error; retry Close after resolving the storage issue. This is browser-verified with synthetic data on 6 November 2026, and is not yet included in a newer APK or published download.


2026-11-06 beta116 release follow-up: the owner-authorized standalone PDF Close correction is packaged in Android 6.2.1-beta.4/build116. Reading/editing/framing exit, failed-save retention/retry and unchanged practice exit behavior are browser-verified. Native replacement/data retention/foreground and public delivery are recorded separately in the beta116 release manifests; physical-device acceptance remains open.

## Add a work

Choose **Add work** in your repertoire. **Enter work details** opens the existing work form, including its optional score attachment. **Import PDF** opens the existing PDF picker and then the same editable work form. Cancelling creates no work. The existing metadata suggestions, original score bytes, annotations, save validation and editing flow are retained. This unified entry is available in the 7 November 2026 browser review; APK/publication and owner visual acceptance remain separate.


## MusicXML view options (8 November 2026 browser review)

Open a MusicXML score, then select the pencil to show its options. Zoom accepts **20–300%**. Under **Show in score**, choose whether to show instrument names, title and credits, printed fingering, or your saved fingering. Instrument labels are hidden initially. Hiding saved fingering keeps the annotations; showing it restores them. The score's zoom and visibility choices are remembered on this device. Printing still uses the complete original score and saved fingering.

Use **Choose instruments** in the score details to change the displayed parts. A score held only in Drive is downloaded first. If analysis fails, the previous working selection remains available. **Close score** stays available while standalone options are open. These behaviors are verified in the local responsive browser review; this entry does not claim availability in the installed Android release.


Packaging follow-up: these MusicXML changes are included in the owner-requested local Android 6.2.1-beta.8/build120 review package. Replacement installation and emulator foreground/data retention are verified. Public website/Play delivery and physical-device acceptance remain separate.


## Beta130 interface refinements

An empty collection, empty Trash and a filtered search with no matches show different guidance. Clear filters is available when filters hide all results. Icon actions include the original work title in their accessible names.

Verified with synthetic responsive-browser evidence on 26 November 2026. Emulator replacement/data retention is recorded separately; physical-device acceptance remains open.


## Current source review: adding works and library navigation

Add work opens the work form directly. Enter the details, optionally select a PDF for local detection, and Save. The preceding manual-entry/PDF choice is removed. Cancelling leaves the repertoire unchanged.

The three Library tabs use the same surface as the app header, with an underline identifying the current section. On scrolling, the space above them moves away and the tabs stay directly beneath the header. This applies to My repertoire, Catalogue and Multimedia.

Verified in a synthetic responsive-browser review on 26 November 2026 (`repertoire/2026-11-26-add-work-docking-01`). This follow-up is local source only and is not included in the already-published beta130. Native/physical acceptance remains open.


## Current source: integrated page navigation

Calendar, Progress and Library share a compact header-colored navigation strip. Scrolling removes the small leading space and joins the strip directly to the app header, without a divider or shadow. The current tab remains underlined. Calendar keeps Week/Month and Plan your week; Progress keeps Activity/Repertoire/Technique. Today returns to the current week rather than preserving the previous scroll position.

Verified with synthetic responsive-browser evidence on 26 November 2026 (`navigation/2026-11-26-calendar-progress-docking-01`). This local follow-up is not included in the already-published beta130. Physical/native and final owner visual acceptance remain open.


Local source follow-up (26 November 2026): the navigation background starts transparent and progressively takes the header color across its 8 px approach. At the dock it is fully opaque; scrolling back reverses the fade. Text and icons stay fully opaque. Verified in `navigation/2026-11-26-header-background-fade-01`; not included in published beta130.


Release follow-up: the verified source refinements above are packaged in Android website beta 6.2.4-beta.3/build131. Installation/data retention and foreground pass on the existing emulator; public delivery is recorded in its release publication manifest. Physical acceptance remains open.


## Current source review: compact sorting targets

Title, Composer and Stage keep their quiet appearance with larger touch areas. Sorting remains available on the stand and collection. Verified in synthetic responsive browsers, including narrow translated layouts, on 27 November 2026. Local source only; physical acceptance and new packaging remain open.

## Follow the beat in a PDF

Open a PDF in reading mode and tap **Metronome** on the floating toolbar. SPino scans the pages on your device. Each rectangle represents a main beat. Look below a single staff or between the two staves of a piano score. The darker rectangles mark the start of each bar.

SPino starts at the tempo it recognizes in the first-page heading, including a marking read during import. If it cannot identify a single number between 30 and 240, it starts at 60. When you change the tempo, SPino remembers your choice for that PDF in both reading and practice. The work’s target tempo stays the same.

The menu and toolbar show a note followed by **=** and the tempo. In the menu, type a number or tap **+** or **−**. Tap **Metronome** again or press **Escape** to close the menu and keep the beats visible. Drag the dotted handle to move the toolbar and its menu together. During practice, double-tap the handle to minimize or restore the toolbar while the metronome keeps playing.

The note shows what counts as one beat. In 3/8, a tempo of 136 means 136 eighth notes per minute. Changing the meter updates the note and keeps the number.

Tap a rectangle and tap **Play** to start there. To start from the first playable beat of the PDF, hold **Play** for just over half a second. You can release it when the countdown appears.

The button counts **4, 3, 2, 1** at your chosen tempo. Tap it again to cancel. A paused practice timer starts when the count ends. A running timer keeps going. Turn off **Sound** for a silent countdown and visual beats.

The orange highlight moves with each main beat. **Clicks per beat** subdivides the beat without changing the tempo. Extra clicks begin after the count. For a run of eight 32nd notes in one quarter-note beat, choose **8** under **Clicks per beat**. You still see one rectangle for that beat. **Repeat bar** loops the selected measure without counting in again. Pausing practice stops the metronome.

Keep **All bars** on **Auto** for time changes. The beat is a quarter note in 2/4, 3/4 and 4/4, an eighth note in 2/8, 3/8 and 4/8, and a half note in 2/2 and 3/2. Count dotted quarter notes in 6/8 (two beats), 9/8 (three) and 12/8 (four). If the opening meter is unreadable, the guide starts with an estimated 4/4. The guide can misread pickups, dense music, missing barlines and uneven scans.

To correct one measure, stop the metronome, tap its rectangle and open **Adjust bar**. Set the meter first, then select a beat and use the arrows to move its start. The correction stays with that PDF in your notebook. **Reset bar** removes the local correction. Neither action changes the original PDF or your annotations. **Hide beats** removes the overlay from the screen.

### Add a phrase within a section

Select a section and choose **Add phrase**, or choose **New block → Phrase** in Studio or the PDF study menu. The phrase uses the selected section’s movement and bar limits. An empty section starts with its full range. If there are already phrases, SPino suggests the bars after the last one or an earlier gap when available. You can shorten this range before saving. Phrases in the same section cannot overlap.

### Practice a Studio block in a loop

Select a section, phrase or passage in **Studio** and choose **Loop block**. During PDF practice, tap the block’s label or find it in **Form map**, then choose **Loop block** on its card.

Set the tempo and tap **Play**. The first pass starts with a four-beat count-in and no rest. The guide follows the selected bars across page turns and visits each printed bar once per pass, including both endings.

After each pass, the guide returns to the start of the block. SPino waits **10 seconds** by default, then counts four beats before you play again. Tap **Rest** to skip the remaining wait and start the count-in.

Adjust **Rest between repeats** in Studio, on the block’s PDF card or in the metronome. Tap **−** or **+** for five-second steps, or type a whole number from **0 to 300** seconds. Choose **0** to keep just the four-beat count-in. **Repeat bar** still repeats a single measure continuously.

The first time, the loop uses the PDF tempo. After you play, **Last practice tempo** appears in the block details and becomes the starting tempo for that block. Changing the number while stopped or cancelling the count leaves the previous practice tempo in place.

Opening another block’s details pauses playback. Only the active block’s card shows **Exit loop**. Choose it there or in the metronome to return to the whole score and its tempo.

If the guide cannot find the whole block, check the bar numbers and the block’s location in **Studio**. Play stays unavailable for an incomplete range.

### Keep a Studio map with its work

Studio saves edits to the notebook even when offline. With notebook sync enabled, the next sync sends the map, including each block’s rest duration and last practice tempo, to the other devices linked to that notebook. You can also use **Save a copy** to keep a separate JSON file for one piece. **Restore map** replaces only that piece’s map after you confirm.

### Use the same bar numbers in Studio and the PDF metronome

**Locate bars** in Studio uses the same page analysis as **Metronome**. A confirmed opening pickup is bar zero in both views. Look for bar one at the first full measure. When there is insufficient printed evidence for a pickup, numbering starts at one.

The metronome follows detected repeat signs once. When the score has two one-bar endings, both carry the same number. On the first pass, the guide returns at the repeat sign. On the second, it skips the first ending. **Repeat bar** loops only the ending you selected.

In the 1867 edition of *Für Elise*, the first ending of bar 8 takes two eighth-note beats. The pickup supplies the third, and the next accent falls on bar 1. The second ending of bar 8 takes all three beats. The next repeat returns from 22 to 9. Check the guide against your edition, especially for faint dots, longer endings or nested repeats.

Open **View PDF with study** to see the sections and bar ranges on the score. An outline marks the selected block. A bracket in the section color marks each phrase. The label shows its number, name and bars when space allows. Numbering starts again in each section and stays the same when a phrase continues on another line or page.

Tap the colored section name to select the whole section, including its phrases. Tap the phrase number or name to select only that phrase. The selected bars stay at full contrast while the rest of the page fades.

Only the selected block’s card opens. A blue **Section** label or a violet **Phrase** label identifies the selection. Choose **Form map** to see all blocks. To keep reading, tap **×** or tap outside the card. The selection stays in place. Tap **Studio** to hide the labels and restore full contrast.

**New block**, **Edit block** and **Study notes** open in the same window. **Cancel** returns you to your place in the list or block details. **Save** shows the updated block.

For an existing study, choose **Locate bars** to refresh the saved map. **Undo** restores the previous map. If a page cannot be read, the previous map stays in place. Automatic location in Studio supports up to 16 pages. Use **View PDF with study → Mark start** to place a block yourself. A manual start moves that block’s link. **Adjust bar** in the metronome changes the meter or beat positions within a bar. Both kinds of edits stay with their respective tools.
