# SPino 7 website beta 172

The Android website beta combines the social editor and carousel from 55a0d1f9, technique from 7947104b, local progress work from cddd2496 and the original saved practice detail from 8a032f91. The app merge is 7a78ec8d. The final package includes the four-highlight update with sharing and a local acknowledgement for testers who previously saw the three-highlight version.

The synthetic notebook in tests/saved-session-detail.browser.test.js contains a timed reading and a repertoire block. Browser captures use the packaged web files, Node 22 and isolated Chromium. Run the saved session detail and social media browser tests with DETAIL_CAPTURE and SOCIAL_CAPTURE set to empty directories.

- [Phone portrait](browser-detail-384x750.png) and [landscape](browser-detail-750x384.png)
- [Tablet portrait](browser-detail-800x1280.png) and [landscape](browser-detail-1280x800.png)
- [Carousel](browser-carousel.png)

## Android evidence

The earlier integrated APK (SHA-256 d189ef5d9c9edff21553c0ac03927049ec3221736b21364a831764cfe7477299) was exercised in a disposable Android 14 emulator with a synthetic notebook. [Practice](android-session-detail.png), [scale preview](android-scale-keyboard.png) and [sharing](android-share-after.png) cover the merged detail, technique and carousel. The exercise reached thirds at note 64. A system full-screen tutorial interrupted the next check, so the scale reference interaction is covered separately in the browser.

The final APK (SHA-256 5b29b85ad37b8a3ad974df6cd8456bdf32f5a2444ebe51c05f143368b33d0562) adds the update page with sharing. It has separate replacement-install, foreground and browser checks. The browser suite uses simulated MIDI. Physical MIDI, speaker latency and actual delivery inside third-party social apps remain device checks.
