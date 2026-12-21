# Developer journal

Readers open **Profile → Developer journal**. Stories in an app build stay available offline. The web journal can publish new entries between app releases. See [independent publication and comments](../journal-comments.md). Preserve each entry ID across languages and releases. The journal never uses a pianist’s saved notes or sync data.

## Before a stable Google Play release

Skip journal questions for beta releases and release candidates.

Ask Miguel once what led to a specific change in this release. For example, “What were you trying to do at the piano when you realised you needed this?” A concrete moment, a failed idea or a decision can tell the whole story. Give him space to answer in his own words. When a stable release follows a beta, ask what changed during testing or why the feature felt ready.

Write a short first-person account from his answer. Check the chronology against the repository. Keep his language, credit any inspirations he names and distinguish plans from shipped features. Leave technical change lists in the release notes. If his answer comes after signing, include the story in a later build. The conversation does not block a release.

## Add an entry

1. Copy a numbered JSON file in this directory. Use the next three-digit prefix in publication order. The highest number appears first, even when entries share a month or have no date. Give the entry a new permanent lowercase, hyphenated `id`.
2. Use `date` (`YYYY-MM-DD`) for a dated entry or `month` (`YYYY-MM`) when only the month is known. Omit both for an undated recollection.
3. Write a `title` and an array of plain-text `paragraphs` for each language. The first paragraph also appears in the index. Keep it short. The app supplies the author and navigation.
4. Include the original Spanish and translate it into English, Catalan, German and Hungarian. While a translation is missing, the reader uses English if available, then Spanish. Keep interview notes and unfinished drafts outside this directory. The build includes every top-level JSON file here.
5. Run `node --test tests/developer-journal.test.js`, build the app and run `node --test tests/developer-journal.browser.test.js` with `BROWSER_PATH` set to a Chromium test executable. For new evidence, set `SPINO_JOURNAL_EVIDENCE` to a new dated folder.
