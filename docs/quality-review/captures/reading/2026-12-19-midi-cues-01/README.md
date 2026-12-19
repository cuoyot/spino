# PRACTICE-02 · MIDI and guided reading

Responsive browser review, 19 December 2026. Local integrated 7.0.0-beta.3 tree based on 752b80db with the pending reading and white paper changes. Run Vite and open this directory's index.html. The fixture uses an in-memory block, Spanish, La campanilla (seed -101), 60 bpm and simulated MIDI. A, S and D send C4, D4 and E4. No notebook is persisted.

Ready, disconnected, playing and paused states cover 390×844, 844×390, 768×1024 and 1024×768. Disconnecting during the count interrupted practice and reconnecting restored the start instruction. D4 instead of C4 displayed both pitches. After a restart the complete melody scored 8/8 notes and 8/8 on time. The fixture does not add the block to notebook history, so its repeat count is synthetic.

Listen decoded the Arcade C4, D4 and E4 samples in a real browser AudioContext. Stopping after the first attack prevented further attacks. Replay produced eight attacks at one-second intervals. All 37 MP3s and the notice match Arcade in the production build. The 88 focused reading tests passed. Physical MIDI, native audio and tablet acceptance remain open.
