package com.miguecoll.spino;

import android.content.res.AssetManager;
import android.graphics.Bitmap;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import org.junit.Test;
import org.junit.runner.RunWith;
import static org.junit.Assert.*;

@RunWith(AndroidJUnit4.class)
public class RecordingLogoInstrumentedTest {
    @Test public void bundledLogoIsSampledDuringDecode() throws Exception {
        AssetManager assets = InstrumentationRegistry.getInstrumentation().getTargetContext().getAssets();
        for (int[] example : new int[][] {{85, 128}, {170, 256}, {230, 256}, {255, 256}, {345, 512}}) {
            Bitmap logo = RecordingLogo.decode(assets, example[0]);
            try {
                assertEquals(example[1], logo.getWidth());
                assertEquals(example[1], logo.getHeight());
                assertTrue(logo.hasAlpha());
                assertTrue(logo.getAllocationByteCount() <= example[1] * example[1] * 4);
            } finally {
                logo.recycle();
            }
        }
    }
}
