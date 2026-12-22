# SPino website review, 22 December 2026

The largest speed improvement came from loading smaller images on the homepage. The four new practice tools give a teacher a specific page to share. See the [outreach calendar, sample posts and measurement guide](website-growth.md).

## Public baseline

The starting point was website commit `69c3a2f40f5a1b8eab929158383f78cf5dc59582`. All 85 sitemap destinations returned HTTP 200 and matched that revision. The site served `robots.txt` and `sitemap.xml` with the appropriate content types, redirected `/en/index.html` to `/en/` and returned 404 for a missing page. The journal comments endpoint for the Bach article returned JSON and HTTP 200.

Google’s [mobile PageSpeed report](https://pagespeed.web.dev/analysis/https-spinoapp-com-en/zef3pv6jcl96jva4ta26ex?form_factor=mobile) for the existing English homepage measured 93 for performance, 100 for SEO and 3.2 seconds for Largest Contentful Paint (LCP). [Desktop](https://pagespeed.web.dev/analysis/https-spinoapp-com-en/zef3pv6jcl96jva4ta26ex?form_factor=desktop) measured 100 for performance and SEO. PageSpeed reported no real-user data on either device. Treat the results as lab measurements. [Google explains the difference between field and lab data](https://developers.google.com/speed/docs/insights/v5/about).

## Controlled comparison

Lighthouse 13.9.1 used the same local server configuration, gzip compression, test browser and mobile settings for the prior revision and the updated build. The English homepage results repeated in two runs per revision. Production CDN timing can differ.

| Mobile page | Performance | SEO | LCP | Transfer |
| --- | ---: | ---: | ---: | ---: |
| English home before | 81 | 100 | 5.1 s | 1,245,683 B |
| English home after | 99 | 100 | 1.8 s | 413,174 B |
| Weekly tracker | 100 | 100 | 0.9 s | 31,343 B |
| Sight reading | 100 | 100 | 0.9 s | 34,338 B |
| Score annotation | 100 | 100 | 0.9 s | 32,477 B |
| Hanon | 100 | 100 | 0.9 s | 33,135 B |

- The homepage transferred 66.8% fewer bytes. It now uses a small brand mark, responsive phone screenshot and lossless WebP score. It defers inactive screenshots and the Hanon video poster. Release history enters the active document when opened.
- All five homepages scored 99 for mobile performance and 100 for SEO. The English homepage and the four exercises scored 100 for both on desktop.
- The journal index, a representative article, Arcade landing page and both privacy pages scored 100 for mobile performance and SEO. The static server lacks the journal API, which cost the sample article four Best Practices points. The live endpoint was verified separately. The Arcade privacy page passed the accessibility retest after underlining its email link.
- The separate, deliberately unindexed Arcade Flow game previously requested 259 audio samples on its menu. It now starts with 37 piano samples and loads the other six banks after Play. Its initial transfer fell from 5,825,967 to 986,238 bytes and performance rose from 81 to 88. Total blocking time was still 476 ms in the retest. Check first-note latency on slower devices before deferring the opening piano sounds further. Preserve `noindex` on this game.

## Search and answer visibility

- The updated build has 109 HTML documents. All 105 indexable URLs have an `index.html` and are reachable from the homepage. Four excluded documents cover the error page, moderation, Flow and its bundled duplicate privacy notice.
- The crawl checked 4,562 local references, including link targets and fragments. No orphan pages or duplicate titles or descriptions were found. Every sitemap URL had a matching canonical, one primary heading and the expected language alternates. The build contains 5 homepages, 20 exercise pages, 75 journal pages, 3 Arcade landing pages and 2 privacy pages.
- JSON-LD parsed on every public page. A local check against the [Schema.org vocabulary](https://schema.org/version/latest/schemaorg-current-https.jsonld) recognized all 12 types and 32 properties, including their declared domains. Regression tests compare the visible FAQs, exercise answers, release claims, article copy and linked store identities with the markup. Search features and AI citations remain discretionary. [Google’s AI search guidance](https://developers.google.com/search/docs/appearance/ai-features) emphasizes helpful, accessible content.
- The [US App Store listing](https://apps.apple.com/us/app/spino-piano-notebook/id6828008840) was available for iPhone and iPad at version 6.2.3 during this review. Android downloads were at 7.0.0 (173). Pages identify each platform separately and avoid applying Android’s build number to Apple. Arcade is a separate Android app.
- A responsive browser loaded every sitemap page at 360 and 1,366 pixels, with no overflow, broken loaded images or script errors. The test suite also exercised the controls in all five languages, checked both stores’ campaign parameters and verified the current download artifacts. These are website checks. Native app acceptance is separate.

## Follow-up after publication

Verify the deployed commit and public bytes using the [deployment procedure](website-deployment.md). Inspect the four new English URLs in Search Console and repeat the PageSpeed measurements on the public URLs. Compare the first 28 complete days with the prior period. Prioritize attributed store results and useful teacher referrals over raw page views. The [growth guide](website-growth.md) distinguishes Play install clicks from completed downloads and explains Apple’s reporting threshold.
