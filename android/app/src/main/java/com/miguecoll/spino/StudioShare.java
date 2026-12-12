package com.miguecoll.spino;

import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;

final class StudioShare {
    private static final int LIMIT = 250000;

    static String read(Context context, Intent intent) throws IOException {
        String type = intent.getType();
        if (!"application/json".equals(type) && !"text/json".equals(type)
                && !"text/plain".equals(type) && !"application/octet-stream".equals(type)) return "";
        Uri uri = intent.getParcelableExtra(Intent.EXTRA_STREAM);
        if (intent.getClipData() != null) {
            if (intent.getClipData().getItemCount() != 1) return "";
            if (uri == null) uri = intent.getClipData().getItemAt(0).getUri();
        }
        if (uri == null) {
            CharSequence text = intent.getCharSequenceExtra(Intent.EXTRA_TEXT);
            if (text == null && intent.getClipData() != null) text = intent.getClipData().getItemAt(0).getText();
            return text != null && text.length() <= LIMIT ? text.toString() : "";
        }
        if (!"content".equals(uri.getScheme()) || (context.getPackageName()+".fileprovider").equals(uri.getAuthority())) return "";
        try (InputStream input = context.getContentResolver().openInputStream(uri)) {
            if (input == null) return "";
            return readJson(input);
        }
    }

    static String readJson(InputStream input) throws IOException {
        InputStreamReader reader = new InputStreamReader(input, StandardCharsets.UTF_8.newDecoder());
        StringBuilder text = new StringBuilder();
        char[] buffer = new char[4096];
        int n;
        while ((n = reader.read(buffer)) != -1) {
            if (text.length() + n > LIMIT) return "";
            text.append(buffer, 0, n);
        }
        return text.toString();
    }
}
