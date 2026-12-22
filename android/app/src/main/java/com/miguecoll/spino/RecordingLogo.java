package com.miguecoll.spino;

import android.content.res.AssetManager;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import java.io.IOException;
import java.io.InputStream;

/** Load only the resolution needed for the logo on a video title or end card. */
final class RecordingLogo {
    private static final String ASSET = "public/brand/spino-recording-symbol.png";

    private RecordingLogo() {}

    static int sampleSize(int width, int height, float drawnPixels) {
        int target = Math.max(1, (int) Math.ceil(drawnPixels));
        // Round the sample factor down so neither side falls below the drawn size.
        return Math.max(1, Integer.highestOneBit(Math.min(width, height) / target));
    }

    static Bitmap decode(AssetManager assets, float drawnPixels) throws IOException {
        BitmapFactory.Options options = new BitmapFactory.Options();
        options.inJustDecodeBounds = true;
        try (InputStream input = assets.open(ASSET)) {
            BitmapFactory.decodeStream(input, null, options);
        }
        if (options.outWidth < 1 || options.outHeight < 1) {
            throw new IOException("Invalid recording logo dimensions.");
        }
        options.inJustDecodeBounds = false;
        options.inSampleSize = sampleSize(options.outWidth, options.outHeight, drawnPixels);
        try (InputStream input = assets.open(ASSET)) {
            Bitmap logo = BitmapFactory.decodeStream(input, null, options);
            if (logo == null) throw new IOException("Could not decode the recording logo.");
            return logo;
        }
    }
}
