package com.miguecoll.spino;

import android.app.Activity;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.ClipData;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.os.Handler;
import android.os.Looper;
import android.provider.DocumentsContract;
import android.provider.MediaStore;
import android.util.Base64;
import androidx.activity.result.ActivityResult;
import androidx.core.content.ContextCompat;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.util.ArrayList;
import java.util.Locale;
import java.util.UUID;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.json.JSONObject;

/** One ordered, private staging area per share. No recording or notebook files are exposed. */
@CapacitorPlugin(name = "SocialShare")
public class SocialSharePlugin extends Plugin {
    private static final int CHUNK = 256 * 1024;
    private static final long RETAIN_MS = 24 * 60 * 60 * 1000L;
    private final ExecutorService worker = Executors.newSingleThreadExecutor();
    private final Handler main = new Handler(Looper.getMainLooper());
    private Batch active;
    private BroadcastReceiver chosen;
    private boolean handedOff;

    private static class Item {
        final File file;
        final String mime;
        final long size;

        Item(File folder, int index, String mime, long size) throws IOException {
            this.mime = mime;
            this.size = size;
            String extension;
            switch (mime) {
                case "image/jpeg": extension = "jpg"; break;
                case "image/png": extension = "png"; break;
                case "image/webp": extension = "webp"; break;
                case "video/mp4": extension = "mp4"; break;
                case "video/quicktime": extension = "mov"; break;
                case "video/3gpp": extension = "3gp"; break;
                case "video/webm": extension = "webm"; break;
                case "video/x-matroska": extension = "mkv"; break;
                default: throw new IOException("Unsupported media type.");
            }
            if (size < 1 || size > Integer.MAX_VALUE || (index == 0 && !isImage())) {
                throw new IOException("Invalid media selection.");
            }
            file = new File(folder, String.format(Locale.ROOT, "%02d-SPino.%s", index + 1, extension));
        }

        boolean isImage() { return mime.startsWith("image/"); }

        void prepare() throws IOException {
            if (file.length() != size) throw new IOException("Incomplete selection.");
            if (mime.equals("video/mp4") || mime.equals("video/quicktime") || mime.equals("video/3gpp")) {
                SocialVideoMetadata.clean(file);
            }
        }
    }

    private static class Batch {
        final File folder;
        final ArrayList<Item> files = new ArrayList<>();
        boolean presenting;
        Batch(File folder) { this.folder = folder; }
    }

    private File root() { return new File(getContext().getCacheDir(), "social-share"); }

    private static void discard(File folder) {
        File[] files = folder.listFiles();
        if (files != null) for (File file : files) file.delete();
        folder.delete();
    }

    private void prune() {
        File[] folders = root().listFiles();
        long cutoff = System.currentTimeMillis() - RETAIN_MS;
        if (folders != null) for (File folder : folders) {
            if (folder.lastModified() < cutoff && (active == null || !active.folder.equals(folder))) discard(folder);
        }
    }

    @Override public void load() { worker.execute(this::prune); }

    private Batch batch(PluginCall call) throws IOException {
        if (active == null || !active.folder.getName().equals(call.getString("token")) || active.presenting) {
            throw new IOException("This selection has expired.");
        }
        return active;
    }

    @PluginMethod public void begin(PluginCall call) {
        worker.execute(() -> {
            try {
                if (active != null) throw new IOException("Another selection is being prepared.");
                prune();
                JSArray list = call.getArray("files");
                if (list == null || list.length() == 0) throw new IOException("Empty selection.");
                Batch batch = new Batch(new File(root(), UUID.randomUUID().toString()));
                long bytes = 0;
                for (int i = 0; i < list.length(); i++) {
                    JSONObject data = list.getJSONObject(i);
                    Item item = new Item(batch.folder, i, data.getString("type"), data.getLong("size"));
                    batch.files.add(item);
                    bytes += item.size;
                }
                if (getContext().getCacheDir().getUsableSpace() < bytes + 8L * 1024 * 1024) {
                    throw new IOException("Not enough temporary space.");
                }
                if (!batch.folder.mkdirs()) throw new IOException("Media staging unavailable.");
                active = batch;
                call.resolve(new JSObject().put("token", batch.folder.getName()));
            } catch (Exception error) { call.reject(error.getMessage()); }
        });
    }

    @PluginMethod public void append(PluginCall call) {
        worker.execute(() -> {
            try {
                Item item = batch(call).files.get(call.getInt("index", -1));
                long offset = call.getData().getLong("offset");
                String encoded = call.getString("base64", "");
                if (offset != item.file.length() || encoded.length() > 4 * ((CHUNK + 2) / 3)) {
                    throw new IOException("Invalid selection offset.");
                }
                byte[] chunk = Base64.decode(encoded, Base64.NO_WRAP);
                if (chunk.length == 0 || chunk.length > CHUNK || offset + chunk.length > item.size) {
                    throw new IOException("Invalid media chunk.");
                }
                try (FileOutputStream stream = new FileOutputStream(item.file, true)) { stream.write(chunk); }
                call.resolve();
            } catch (Exception error) { call.reject(error.getMessage()); }
        });
    }

    @PluginMethod public void abort(PluginCall call) {
        worker.execute(() -> {
            if (active != null && !active.presenting && active.folder.getName().equals(call.getString("token"))) {
                discard(active.folder);
                active = null;
            }
            call.resolve();
        });
    }

    @PluginMethod public void deliver(PluginCall call) {
        worker.execute(() -> {
            try {
                Batch batch = batch(call);
                for (Item item : batch.files) item.prepare();
                if ("share".equals(call.getString("action"))) {
                    Intent send = makeIntent(batch);
                    batch.presenting = true;
                    main.post(() -> choose(call, send));
                } else if ("save".equals(call.getString("action"))) {
                    batch.presenting = true;
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) save(call, null);
                    else main.post(() -> {
                        try {
                            startActivityForResult(call, new Intent(Intent.ACTION_OPEN_DOCUMENT_TREE), "folderResult");
                        } catch (Exception error) { worker.execute(() -> failed(call)); }
                    });
                } else throw new IOException("Unknown selection action.");
            } catch (Exception error) { call.reject(error.getMessage()); }
        });
    }

    private Intent makeIntent(Batch batch) {
        ArrayList<Uri> uris = new ArrayList<>();
        Item first = batch.files.get(0);
        String type = first.mime;
        for (Item item : batch.files) {
            uris.add(FileProvider.getUriForFile(getContext(), getAppId() + ".fileprovider", item.file));
            if (!item.isImage()) type = "*/*";
            else if (!type.equals("*/*") && !type.equals(item.mime)) type = "image/*";
        }
        Intent send = new Intent().setType(type).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        if (uris.size() == 1) send.setAction(Intent.ACTION_SEND).putExtra(Intent.EXTRA_STREAM, uris.get(0));
        else send.setAction(Intent.ACTION_SEND_MULTIPLE).putParcelableArrayListExtra(Intent.EXTRA_STREAM, uris);
        ClipData clip = ClipData.newUri(getContext().getContentResolver(), "SPino", uris.get(0));
        for (int i = 1; i < uris.size(); i++) clip.addItem(new ClipData.Item(uris.get(i)));
        send.setClipData(clip);
        return send;
    }

    private void choose(PluginCall call, Intent send) {
        try {
            // The one-shot sender signals selection without learning the target app's identity.
            String action = getAppId() + ".share." + UUID.randomUUID();
            PendingIntent signal = PendingIntent.getBroadcast(getContext(), 0, new Intent(action).setPackage(getAppId()),
                    PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_ONE_SHOT);
            handedOff = false;
            chosen = new BroadcastReceiver() {
                @Override public void onReceive(Context context, Intent intent) { handedOff = true; }
            };
            ContextCompat.registerReceiver(getContext(), chosen, new IntentFilter(action), ContextCompat.RECEIVER_NOT_EXPORTED);
            Intent chooser = Intent.createChooser(send, call.getString("title", "Share"), signal.getIntentSender());
            startActivityForResult(call, chooser, "shareResult");
        } catch (Exception error) {
            stopListening();
            worker.execute(() -> failed(call));
        }
    }

    private void stopListening() {
        if (chosen == null) return;
        try { getContext().unregisterReceiver(chosen); } catch (IllegalArgumentException ignored) {}
        chosen = null;
    }

    @ActivityCallback private void shareResult(PluginCall call, ActivityResult result) {
        // The chooser result itself is ambiguous. Allow its selection broadcast to arrive first.
        main.postDelayed(() -> {
            boolean confirmed = handedOff;
            stopListening();
            if (call != null && !worker.isShutdown()) worker.execute(() -> finish(call, confirmed, true));
        }, 300);
    }

    @ActivityCallback private void folderResult(PluginCall call, ActivityResult result) {
        if (call == null) return;
        Uri tree = result.getData() == null ? null : result.getData().getData();
        worker.execute(() -> {
            if (result.getResultCode() == Activity.RESULT_OK && tree != null) save(call, tree);
            else finish(call, false, false);
        });
    }

    private Uri newDestination(Item item, Uri tree, long date) throws IOException {
        ContentResolver resolver = getContext().getContentResolver();
        if (tree != null) {
            Uri parent = DocumentsContract.buildDocumentUriUsingTree(tree, DocumentsContract.getTreeDocumentId(tree));
            return DocumentsContract.createDocument(resolver, parent, item.mime, item.file.getName());
        }
        ContentValues row = new ContentValues();
        row.put(MediaStore.MediaColumns.DISPLAY_NAME, item.file.getName());
        row.put(MediaStore.MediaColumns.MIME_TYPE, item.mime);
        row.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DCIM + "/SPino");
        row.put(MediaStore.MediaColumns.DATE_TAKEN, date);
        row.put(MediaStore.MediaColumns.IS_PENDING, 1);
        return resolver.insert(item.isImage() ? MediaStore.Images.Media.EXTERNAL_CONTENT_URI
                : MediaStore.Video.Media.EXTERNAL_CONTENT_URI, row);
    }

    private void save(PluginCall call, Uri tree) {
        ContentResolver resolver = getContext().getContentResolver();
        ArrayList<Uri> created = new ArrayList<>();
        try {
            long date = System.currentTimeMillis();
            for (Item item : active.files) {
                Uri uri = newDestination(item, tree, date - created.size() * 1000L);
                if (uri == null) throw new IOException("Destination unavailable.");
                created.add(uri);
                DocumentExport.write(new FileInputStream(item.file), () -> resolver.openOutputStream(uri, "w"), item.size);
            }
            if (tree == null) {
                ContentValues ready = new ContentValues();
                ready.put(MediaStore.MediaColumns.IS_PENDING, 0);
                for (Uri uri : created) if (resolver.update(uri, ready, null, null) != 1) {
                    throw new IOException("Could not save to gallery.");
                }
            }
            finish(call, true, false);
        } catch (Exception error) {
            // Roll back only entries created by this request, including incomplete provider writes.
            for (Uri uri : created) try {
                if (tree == null) resolver.delete(uri, null, null);
                else DocumentsContract.deleteDocument(resolver, uri);
            } catch (Exception ignored) {}
            failed(call);
        }
    }

    private void finish(PluginCall call, boolean completed, boolean retain) {
        if (active != null) {
            if (retain) active.folder.setLastModified(System.currentTimeMillis());
            else discard(active.folder);
            active = null;
        }
        call.resolve(new JSObject().put("completed", completed));
    }

    private void failed(PluginCall call) {
        if (active != null) discard(active.folder);
        active = null;
        call.reject("Could not deliver the selection.");
    }

    @Override protected void handleOnDestroy() {
        main.removeCallbacksAndMessages(null);
        stopListening();
        worker.shutdownNow();
    }
}
