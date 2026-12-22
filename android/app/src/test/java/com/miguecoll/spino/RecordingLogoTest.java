package com.miguecoll.spino;

import org.junit.Test;
import static org.junit.Assert.assertEquals;

public class RecordingLogoTest {
    @Test public void actualCardPixelsDetermineResolution() {
        assertEquals(2, RecordingLogo.sampleSize(512, 512, 170));
        assertEquals(2, RecordingLogo.sampleSize(512, 512, 230));
        assertEquals(4, RecordingLogo.sampleSize(512, 512, 170 * 0.5f));
        assertEquals(2, RecordingLogo.sampleSize(512, 512, 170 * 1.5f));
        assertEquals(1, RecordingLogo.sampleSize(512, 512, 230 * 1.5f));
    }

    @Test public void neverUndersamplesFractionalOrLargeTargets() {
        assertEquals(4, RecordingLogo.sampleSize(512, 512, 128));
        assertEquals(2, RecordingLogo.sampleSize(512, 512, 128.1f));
        assertEquals(2, RecordingLogo.sampleSize(512, 330, 100));
        assertEquals(1, RecordingLogo.sampleSize(512, 512, 600));
        assertEquals(512, RecordingLogo.sampleSize(512, 512, 0.25f));
    }
}
