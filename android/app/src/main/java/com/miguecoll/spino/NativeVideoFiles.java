package com.miguecoll.spino;

import android.content.Context;

import java.io.File;
import java.io.IOException;
import java.util.Arrays;
import java.util.Comparator;
import java.util.UUID;

final class NativeVideoFiles {
    static final long LIMIT = 250L * 1024 * 1024;
    private static final long MAX_AGE = 24L * 60 * 60 * 1000;
    private static final int MAX_FILES = 6;

    private NativeVideoFiles() {}

    static File newOutput(Context context, String token) throws IOException {
        File dir = new File(context.getCacheDir(), "spino-camera");
        if (!dir.isDirectory() && !dir.mkdirs()) throw new IOException("Video cache unavailable.");
        File[] files = dir.listFiles();
        if (files != null) {
            Arrays.sort(files, Comparator.comparingLong(File::lastModified).reversed());
            long cutoff = System.currentTimeMillis() - MAX_AGE;
            for (int i = 0; i < files.length; i++) {
                if (i >= MAX_FILES - 1 || files[i].lastModified() < cutoff) files[i].delete();
            }
        }
        return new File(dir, UUID.fromString(token) + ".mp4");
    }

    static File find(Context context, String token, long size) {
        if (token == null || token.length() != 36) return null;
        try {
            File file = new File(context.getCacheDir(), "spino-camera/" + UUID.fromString(token) + ".mp4");
            if (size < 1 || size > LIMIT || !file.isFile() || file.length() != size) return null;
            file.setLastModified(System.currentTimeMillis());
            return file;
        } catch (IllegalArgumentException error) {
            return null;
        }
    }
}
