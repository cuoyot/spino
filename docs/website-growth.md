# A month of finding pianists for SPino

Start with piano teachers who already share practice materials. Give them one useful exercise their students can try in a browser. The first question is whether anyone would use it between lessons. The second is which exercises lead people to install SPino.

These are draft messages and suggested activities. Nothing has been sent, posted or booked. This plan needs no ad spend.

## Pick the page that answers the question

| What the pianist needs | Link to share | What to show |
| --- | --- | --- |
| Where to start tomorrow | [Piano practice tracker](https://spinoapp.com/en/piano-practice-tracker/) | Five 20-minute sessions and the bar to start with tomorrow |
| A quick reading challenge | [Piano sight reading](https://spinoapp.com/en/piano-sight-reading/) | Play eight notes, hide the names and try a fresh phrase |
| Help remembering fingerings | [Annotate sheet music](https://spinoapp.com/en/annotate-sheet-music/) | Mark the opening of Petzold’s *Menuet in G* and change one finger |
| A warm-up to play along with | [Hanon exercises](https://spinoapp.com/en/hanon-exercises/) | Slow down the first bar and follow the right-hand fingering |

Use the language picker to copy the matching URL for each audience. Before sharing, open the public link on a phone, try the exercise and check where its store buttons lead.

## The first 30 days

| Days | Suggested action | What to keep |
| --- | --- | --- |
| 1–3 | Save the last 28 complete days of website and store reports. Check the [sitemap](https://spinoapp.com/sitemap.xml) and inspect the four URLs in Search Console. Record a 15-second phone clip showing the reading exercise with and without hints. | Launch date, report dates and any indexing issues. Mark previously unpublished pages as new. |
| 4–7 | Pick three independent teachers with public student resource pages and two music schools with newsletters. Read a relevant lesson from each. Send an individual note where contributions are welcome. | Page URL, what made it relevant, date and question asked. |
| 8–14 | Share the reading clip on Instagram. A few days later, answer a real fingering question in a Facebook piano group that permits self-promotion. Offer the exercise in context. | Post URLs, link taps where available, saves and useful questions. |
| 15–21 | Share the practice plan on LinkedIn. Send one brief follow-up to interested teachers. Offer an exercise for their next resource roundup and ask what needs explaining. | Replies, corrections, and links actually published by teachers or schools. |
| 22–27 | Make a short Hanon clip for Instagram or YouTube Shorts. Start on C, pause at A, then play the whole bar. Use captions so it also works silently. Revisit the question that came up most often. | Which example prompted people to try it or ask for another one. |
| 28–30 | Compare the first 28 complete days with the prior 28, allowing for reporting delays. Choose one page to improve and one outreach channel to repeat. | The evidence behind each decision and any simultaneous releases or listing changes. |

Let editors decide whether to recommend SPino. A useful mention in a studio’s homework guide gives future students a reason to visit. Avoid purchased links, reciprocal link deals and repeated promotional comments. [Google’s link spam guidance](https://developers.google.com/search/docs/essentials/spam-policies#link-spam) explains the risks.

## Copy to adapt

### A personal note to a teacher

**Subject** — An eight-note exercise for your beginner resources

> Hi [name], I’m Miguel, the developer of SPino. Your lesson on [specific topic] made me wonder when you take the note names away. I built a [short reading exercise](https://spinoapp.com/en/piano-sight-reading/) that lets students switch the names off and try another phrase in their browser. Would this fit your students’ homework? I’d love to hear which part you’d change. If it helps, you’re welcome to include it in your resource list.

### Instagram Reel and Story

> Eight notes. Five keys. Can you play a new phrase without the note names? Try the first phrase with hints, switch them off, then tap New notes. I made this little exercise for SPino.

Use the [reading exercise](https://spinoapp.com/en/piano-sight-reading/) as the Story link. Show the on-screen keys and keep the result visible for a moment.

### Facebook piano group

> How much fingering do you write into a score? Try marking just the first note of the run in Petzold’s *Menuet in G*, then add the places where your hand hesitates. I built this [interactive example in SPino](https://spinoapp.com/en/annotate-sheet-music/). Which finger would you mark next?

### LinkedIn

> What would you write down at the end of a piano lesson if you wanted tomorrow’s practice to start smoothly? Here’s a 20-minute plan to try. Spend 3 minutes warming up, 5 reading, 10 on a tricky passage and 2 deciding where to begin next time. I made a [piano practice tracker](https://spinoapp.com/en/piano-practice-tracker/) for SPino. Teachers, what would you change for an adult beginner?

### Hanon clip

> C, E, F, G, A, G, F, E. The first jump skips D. Slow the bar down, then follow fingers 1, 2, 3, 4, 5, 4, 3, 2. Try [Hanon No. 1 with SPino](https://spinoapp.com/en/hanon-exercises/).

## Read the results

### Personal LinkedIn post, 28 December 2026

Compare the [post](https://www.linkedin.com/feed/update/urn:li:activity:7543315365435617280/) totals with the **Event count** for each name in the SPino GA4 Events report. Filter event names by `linkedin_`. Count arrivals separately even when both links open in one session.

| Destination | GA4 event | Manual ad content |
| --- | --- | --- |
| [English home page](https://spinoapp.com/en/?utm_source=linkedin&utm_medium=social&utm_campaign=spino_social&utm_content=personal_20261228_web) | `linkedin_web` | `personal_20261228_web` |
| [GitHub via SPino](https://spinoapp.com/go/github/?utm_source=linkedin&utm_medium=social&utm_campaign=spino_social&utm_content=personal_20261228_github) | `linkedin_github` | `personal_20261228_github` |

Both use `linkedin / social` and campaign `spino_social`. GA4 counts visits after analytics consent. Reloads and history navigation skip the named events. The GitHub event records arrival at the redirect page. It cannot confirm that GitHub loaded. The page opens the fixed repository even with cookies declined, no response, a blocked tag or JavaScript disabled. The redirect skips the usual page view.

The counts start with the tagged links. People can share the same URLs elsewhere. LinkedIn counts repeat clicks and GA4 can miss visits, so the totals may differ. Store clicks and installs remain separate.

### Search and store reports

**Website discovery.** In [Search Console](https://search.google.com/search-console), open Performance → Search results. Filter by exact page and compare impressions, clicks and click-through rate. Look at the queries for that page, separating searches for SPino from searches for the task. [Google omits some queries](https://support.google.com/webmasters/answer/17011259?hl=en), so filtered totals can differ. These figures describe Google Search traffic to the website. Play Store search has its own report. If a page has no impressions, check [URL Inspection and crawling](https://developers.google.com/search/docs/crawling-indexing/ask-google-to-recrawl) before changing its copy.

**Store attribution.** The website’s [store links](../scripts/site/store-links.mjs) use the same campaign name in Google Play’s `utm_campaign` and Apple’s `ct`. Play also receives `utm_source=spinoapp.com` and `utm_medium=referral`.

| Store button location | Campaign |
| --- | --- |
| General website download | `spino_web` |
| Practice tracker page | `spino_tracker` |
| Sight-reading page | `spino_reading` |
| Sheet music annotation page | `spino_score` |
| Hanon page | `spino_hanon` |
| Homepage reading demo | `spino_demo` |
| Homepage catalogue | `spino_catalogue` |

- **Google Play.** In the [listing conversion report](https://support.google.com/googleplay/android-developer/answer/9859173), filter by UTM source and campaign. Record impressions or visitors, unique Install clicks and click-through rate. A click records intent. Count completed installs separately using a report that explicitly shows acquisitions or installers for the campaign. Leave that cell blank when the report only has clicks. Keep organic Play search and explore traffic separate. The [traffic-source export](https://support.google.com/googleplay/android-developer/answer/6135870?hl=en) may group small campaigns under Other.
- **Apple.** In App Store Connect → Analytics → Acquisition → Campaigns, compare product page views and first-time downloads. [Apple’s campaign rules](https://developer.apple.com/help/app-store-connect-analytics/acquisition/campaign-links/) use a 24-hour window for first-time downloads. Allow at least 24 hours for reporting. A campaign needs five first-time downloaders to appear, and individual metrics below five can be hidden for the selected period.
- **Social and outreach.** The token identifies the store button used. Someone who follows a teacher’s link to the reading page and installs through the homepage may count under `spino_web`. These tokens combine languages and cannot identify the original teacher, post or search query. Direct APK downloads bypass store reporting. Compare platform link taps and teacher replies separately. A missing row means unknown.

Keep one row per week and campaign. Record the date range, page, activity, search clicks, Play visitors, unique Install clicks, confirmed Play acquisitions where available, Apple first-time downloads, and the next action. Use counts alongside percentages. If impressions rise but clicks stay flat, compare the page title with actual queries. If store visitors rise but acquisitions stay flat, check that the first screenshots show the activity promised on the page. If counts are sparse, extend the window before drawing conclusions. A rise during a release week alone cannot establish what caused it.
