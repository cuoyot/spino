package com.miguecoll.spino;

import android.Manifest;
import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Matrix;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.PorterDuff;
import android.graphics.Rect;
import android.graphics.RectF;
import android.media.AudioManager;
import android.media.MediaFormat;
import android.media.MediaRecorder;
import android.os.Handler;
import android.os.HandlerThread;
import android.view.MotionEvent;
import android.text.TextUtils;
import android.text.TextPaint;
import android.view.Gravity;
import android.view.Surface;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.WebView;
import android.widget.FrameLayout;
import androidx.camera.core.AspectRatio;
import androidx.camera.core.Camera;
import androidx.camera.core.CameraEffect;
import androidx.camera.core.CameraSelector;
import androidx.camera.core.MirrorMode;
import androidx.camera.core.Preview;
import androidx.camera.core.UseCaseGroup;
import androidx.camera.core.resolutionselector.AspectRatioStrategy;
import androidx.camera.core.resolutionselector.ResolutionSelector;
import androidx.camera.effects.Frame;
import androidx.camera.effects.OverlayEffect;
import androidx.camera.lifecycle.ProcessCameraProvider;
import androidx.camera.video.FallbackStrategy;
import androidx.camera.video.FileOutputOptions;
import androidx.camera.video.Quality;
import androidx.camera.video.QualitySelector;
import androidx.camera.video.Recorder;
import androidx.camera.video.Recording;
import androidx.camera.video.VideoCapture;
import androidx.camera.video.VideoRecordEvent;
import androidx.camera.view.PreviewView;
import androidx.core.content.ContextCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

import java.io.File;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.concurrent.Executor;
import org.json.JSONArray;

@CapacitorPlugin(name = "MediaCamera", permissions = {
    @Permission(alias = "capture", strings = {Manifest.permission.CAMERA, Manifest.permission.RECORD_AUDIO})
})
public class MediaCameraPlugin extends Plugin {
    private ProcessCameraProvider provider;
    private Preview preview;
    private PreviewView view;
    private ViewfinderLayer previewLayer;
    private View grid;
    private Camera camera;
    private VideoCapture<Recorder> video;
    private Recording recording;
    private OverlayEffect effect;
    private HandlerThread overlayThread;
    private PluginCall opening;
    private boolean front = true;
    private boolean stopping;
    private boolean paused;
    private long lastLevelMs;
    private volatile String captionTitle = "";
    private volatile String captionDate = "";

    // Read and written only by the thread of the current OverlayEffect.
    private static final class CaptionState {
        String title = "", date = "";
        Rect crop;
        android.util.Size size;
        int rotation;
        boolean mirrored;
    }

    /** The texture is above the WebView, with openings for its visible controls. */
    private static final class ViewfinderLayer extends FrameLayout {
        private final Path cameraArea = new Path();
        private final Path controlArea = new Path();
        private final List<RectF> controlBounds = new ArrayList<>();
        private float frameRadius;

        ViewfinderLayer(Context context) {
            super(context);
        }

        void setControls(JSONArray controls, double scale) {
            frameRadius = (float) (12 * scale);
            controlArea.reset();
            controlBounds.clear();
            if (controls != null) {
                for (int i = 0; i < controls.length(); i++) {
                    JSONArray item = controls.optJSONArray(i);
                    if (item == null || item.length() != 5) continue;
                    float left = (float) (item.optDouble(0) * scale);
                    float top = (float) (item.optDouble(1) * scale);
                    float width = (float) (item.optDouble(2) * scale);
                    float height = (float) (item.optDouble(3) * scale);
                    if (!Float.isFinite(left) || !Float.isFinite(top) || !Float.isFinite(width)
                            || !Float.isFinite(height) || width <= 0 || height <= 0) continue;
                    RectF bounds = new RectF(left, top, left + width, top + height);
                    float radius = item.optBoolean(4) ? (float) (14 * scale) : Math.min(width, height) / 2;
                    controlBounds.add(bounds);
                    controlArea.addRoundRect(bounds, radius, radius, Path.Direction.CW);
                }
            }
            updateClip(getWidth(), getHeight());
            invalidate();
        }

        private void updateClip(int width, int height) {
            cameraArea.reset();
            cameraArea.addRoundRect(0, 0, width, height, frameRadius, frameRadius, Path.Direction.CW);
            cameraArea.op(controlArea, Path.Op.DIFFERENCE);
        }

        @Override protected void onSizeChanged(int width, int height, int oldWidth, int oldHeight) {
            super.onSizeChanged(width, height, oldWidth, oldHeight);
            updateClip(width, height);
        }

        @Override protected void dispatchDraw(Canvas canvas) {
            int save = canvas.save();
            canvas.clipPath(cameraArea);
            canvas.drawColor(Color.rgb(8, 9, 12));
            super.dispatchDraw(canvas);
            canvas.restoreToCount(save);
        }

        @Override public boolean dispatchTouchEvent(MotionEvent event) {
            if (event.getActionMasked() == MotionEvent.ACTION_DOWN) {
                for (RectF bounds : controlBounds) {
                    if (bounds.contains(event.getX(), event.getY())) return false;
                }
            }
            return super.dispatchTouchEvent(event);
        }
    }

    private Executor main() {
        return ContextCompat.getMainExecutor(getContext());
    }

    @PluginMethod public void open(PluginCall call) {
        main().execute(() -> {
            if (opening != null || view != null || recording != null) {
                call.reject("The camera is already open.");
                return;
            }
            opening = call;
            if (getPermissionState("capture") != PermissionState.GRANTED) {
                requestPermissionForAlias("capture", call, "capturePermission");
            } else {
                connect(call);
            }
        });
    }

    @PermissionCallback private void capturePermission(PluginCall call) {
        main().execute(() -> {
            if (opening != call) return;
            if (getPermissionState("capture") == PermissionState.GRANTED) connect(call);
            else {
                opening = null;
                call.reject("Camera and microphone permission is required.", "PERMISSION");
            }
        });
    }

    private void connect(PluginCall call) {
        var future = ProcessCameraProvider.getInstance(getContext());
        future.addListener(() -> {
            if (opening != call) return;
            opening = null;
            try {
                provider = future.get();
                front = provider.hasCamera(CameraSelector.DEFAULT_FRONT_CAMERA);
                createPreview();
                bind();
                call.resolve(cameraInfo());
            } catch (Exception error) {
                detach();
                call.reject("Could not open the native camera.", "CAMERA", error);
            }
        }, main());
    }

    private void createPreview() {
        FrameLayout root = getActivity().findViewById(android.R.id.content);
        previewLayer = new ViewfinderLayer(getContext());
        previewLayer.setVisibility(View.INVISIBLE);
        previewLayer.setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_NO_HIDE_DESCENDANTS);
        root.addView(previewLayer, new FrameLayout.LayoutParams(1, 1, Gravity.TOP | Gravity.LEFT));
        view = new PreviewView(getContext());
        view.setImplementationMode(PreviewView.ImplementationMode.COMPATIBLE);
        view.setScaleType(PreviewView.ScaleType.FIT_CENTER);
        previewLayer.addView(view, new FrameLayout.LayoutParams(-1, -1));
        grid = new View(getContext()) {
            private final Paint lines = new Paint(Paint.ANTI_ALIAS_FLAG);

            @Override protected void onDraw(Canvas canvas) {
                if (preview == null || view == null || view.getOutputTransform() == null) return;
                var resolution = preview.getResolutionInfo();
                if (resolution == null) return;
                var size = resolution.getResolution();
                boolean quarterTurn = resolution.getRotationDegrees() % 180 != 0;
                float width = quarterTurn ? size.getHeight() : size.getWidth();
                float height = quarterTurn ? size.getWidth() : size.getHeight();
                float scale = Math.min(getWidth() / width, getHeight() / height);
                width *= scale;
                height *= scale;
                float left = (getWidth() - width) / 2;
                float top = (getHeight() - height) / 2;
                lines.setColor(0xaaffffff);
                lines.setStrokeWidth(getResources().getDisplayMetrics().density);
                for (int i = 1; i <= 2; i++) {
                    canvas.drawLine(left + width * i / 3, top, left + width * i / 3, top + height, lines);
                    canvas.drawLine(left, top + height * i / 3, left + width, top + height * i / 3, lines);
                }
            }
        };
        grid.setVisibility(View.GONE);
        previewLayer.addView(grid, new FrameLayout.LayoutParams(-1, -1));
        view.getPreviewStreamState().observe(getActivity(), state -> {
            if (grid != null) grid.invalidate();
        });
        view.setOnTouchListener((target, event) -> {
            if (event.getActionMasked() == MotionEvent.ACTION_UP && camera != null) {
                var point = view.getMeteringPointFactory().createPoint(event.getX(), event.getY());
                camera.getCameraControl().startFocusAndMetering(new androidx.camera.core.FocusMeteringAction.Builder(point).build());
                target.performClick();
            }
            return true;
        });
    }

    private void bind() {
        unbind();
        int rotation = displayRotation();
        QualitySelector quality = QualitySelector.fromOrderedList(Arrays.asList(Quality.FHD, Quality.HD),
                FallbackStrategy.lowerQualityThan(Quality.HD));
        AudioManager audio = getContext().getSystemService(AudioManager.class);
        boolean unprocessed = audio != null && "true".equals(audio.getProperty(AudioManager.PROPERTY_SUPPORT_AUDIO_SOURCE_UNPROCESSED));
        Recorder recorder = new Recorder.Builder()
                .setQualitySelector(quality)
                .setVideoMimeType(MediaFormat.MIMETYPE_VIDEO_AVC)
                .setAudioMimeType(MediaFormat.MIMETYPE_AUDIO_AAC)
                .setTargetVideoEncodingBitRate(6_000_000)
                .setTargetAudioEncodingBitRate(192_000)
                .setAudioSource(unprocessed ? MediaRecorder.AudioSource.UNPROCESSED : MediaRecorder.AudioSource.VOICE_RECOGNITION)
                .build();
        video = new VideoCapture.Builder<>(recorder).setTargetRotation(rotation)
                .setMirrorMode(MirrorMode.MIRROR_MODE_ON_FRONT_ONLY).build();
        ResolutionSelector previewResolution = new ResolutionSelector.Builder()
                .setAspectRatioStrategy(new AspectRatioStrategy(AspectRatio.RATIO_16_9, AspectRatioStrategy.FALLBACK_RULE_AUTO))
                .build();
        preview = new Preview.Builder().setTargetRotation(rotation).setResolutionSelector(previewResolution).build();
        preview.setSurfaceProvider(view.getSurfaceProvider());
        if (overlayThread == null) {
            overlayThread = new HandlerThread("SPino camera overlay");
            overlayThread.start();
        }
        effect = new OverlayEffect(CameraEffect.PREVIEW | CameraEffect.VIDEO_CAPTURE, 0,
                new Handler(overlayThread.getLooper()), error ->
                    main().execute(() -> notifyListeners("cameraError", new JSObject().put("code", "EFFECT"))));
        CaptionState caption = new CaptionState();
        effect.setOnDrawListener(frame -> drawCaption(frame, caption));
        UseCaseGroup group = new UseCaseGroup.Builder().addUseCase(preview).addUseCase(video).addEffect(effect).build();
        camera = provider.bindToLifecycle(getActivity(), front ? CameraSelector.DEFAULT_FRONT_CAMERA : CameraSelector.DEFAULT_BACK_CAMERA, group);
    }

    private int displayRotation() {
        return view != null && view.getDisplay() != null ? view.getDisplay().getRotation() : Surface.ROTATION_0;
    }

    private boolean drawCaption(Frame frame, CaptionState state) {
        String date = captionDate;
        String titleText = captionTitle;
        if (date.isEmpty() && state.date.isEmpty()) return true;
        Rect frameCrop = frame.getCropRect();
        // Reuse the GPU overlay until content or the camera transform changes.
        if (date.equals(state.date) && titleText.equals(state.title) && frameCrop.equals(state.crop)
                && frame.getSize().equals(state.size) && frame.getRotationDegrees() == state.rotation
                && frame.isMirroring() == state.mirrored) return true;
        state.date = date;
        state.title = titleText;
        state.crop = new Rect(frameCrop);
        state.size = frame.getSize();
        state.rotation = frame.getRotationDegrees();
        state.mirrored = frame.isMirroring();
        Canvas canvas = frame.getOverlayCanvas();
        canvas.drawColor(Color.TRANSPARENT, PorterDuff.Mode.CLEAR);
        if (date.isEmpty()) return true;
        Matrix display = new Matrix();
        display.setRotate(frame.getRotationDegrees());
        RectF crop = new RectF(frameCrop);
        display.mapRect(crop);
        display.postTranslate(-crop.left, -crop.top);
        if (frame.isMirroring()) display.postScale(-1, 1, crop.width() / 2, crop.height() / 2);
        Matrix inverse = new Matrix();
        if (!display.invert(inverse)) return true;
        canvas.save();
        canvas.concat(inverse);
        float font = Math.min(crop.width(), crop.height()) / 36f;
        float padding = font * .65f;
        TextPaint text = new TextPaint(Paint.ANTI_ALIAS_FLAG);
        text.setColor(Color.WHITE);
        text.setTextSize(font);
        String title = TextUtils.ellipsize(titleText, text, crop.width() * .82f - 2 * padding, TextUtils.TruncateAt.END).toString();
        float width = Math.max(text.measureText(title), text.measureText(date)) + 2 * padding;
        float height = font * (title.isEmpty() ? 1.3f : 2.6f) + 2 * padding;
        float left = Math.min(crop.width(), crop.height()) * .03f;
        float bottom = crop.height() * .9f;
        Paint background = new Paint(Paint.ANTI_ALIAS_FLAG);
        background.setColor(0xe60a121e);
        canvas.drawRoundRect(left, bottom - height, left + width, bottom, padding, padding, background);
        float baseline = bottom - height + padding - text.ascent();
        if (!title.isEmpty()) {
            canvas.drawText(title, left + padding, baseline, text);
            baseline += font * 1.3f;
        }
        canvas.drawText(date, left + padding, baseline, text);
        canvas.restore();
        return true;
    }

    private JSObject cameraInfo() throws Exception {
        var zoom = camera.getCameraInfo().getZoomState().getValue();
        var exposure = camera.getCameraInfo().getExposureState();
        var compensation = exposure.getExposureCompensationRange();
        return new JSObject().put("front", front)
                .put("canSwitch", provider.hasCamera(CameraSelector.DEFAULT_FRONT_CAMERA) && provider.hasCamera(CameraSelector.DEFAULT_BACK_CAMERA))
                .put("minZoom", zoom == null ? 1 : zoom.getMinZoomRatio())
                .put("maxZoom", zoom == null ? 1 : zoom.getMaxZoomRatio())
                .put("zoom", zoom == null ? 1 : zoom.getZoomRatio())
                .put("exposureMin", compensation.getLower())
                .put("exposureMax", compensation.getUpper())
                .put("exposureStep", exposure.getExposureCompensationStep().doubleValue())
                .put("exposure", exposure.getExposureCompensationIndex());
    }

    @PluginMethod public void flip(PluginCall call) {
        main().execute(() -> {
            if (view == null || recording != null) {
                call.reject("Switch cameras before recording.");
                return;
            }
            try {
                front = !front;
                bind();
                call.resolve(cameraInfo());
            } catch (Exception error) {
                front = !front;
                try { bind(); } catch (Exception ignored) { detach(); }
                call.reject("Could not switch cameras.", "CAMERA", error);
            }
        });
    }

    @PluginMethod public void zoom(PluginCall call) {
        main().execute(() -> {
            if (camera == null) {
                call.reject("The camera is closed.");
                return;
            }
            var future = camera.getCameraControl().setZoomRatio(call.getFloat("ratio", 1f));
            future.addListener(() -> {
                try { future.get(); call.resolve(); }
                catch (Exception error) { call.reject("Could not apply zoom."); }
            }, main());
        });
    }

    @PluginMethod public void exposure(PluginCall call) {
        main().execute(() -> {
            if (camera == null || !camera.getCameraInfo().getExposureState().isExposureCompensationSupported()) {
                call.reject("Exposure compensation is unavailable.");
                return;
            }
            var future = camera.getCameraControl().setExposureCompensationIndex(call.getInt("index", 0));
            future.addListener(() -> {
                try { call.resolve(new JSObject().put("index", future.get())); }
                catch (Exception error) { call.reject("Could not apply brightness."); }
            }, main());
        });
    }

    @PluginMethod public void layout(PluginCall call) {
        main().execute(() -> {
            if (previewLayer != null) {
                double width = call.getDouble("width", 0d);
                double height = call.getDouble("height", 0d);
                if (width > 0 && height > 0) {
                    WebView web = getBridge().getWebView();
                    View root = (View) previewLayer.getParent();
                    int[] origin = new int[2];
                    int[] webOrigin = new int[2];
                    root.getLocationOnScreen(origin);
                    web.getLocationOnScreen(webOrigin);
                    double scale = web.getWidth() / Math.max(1d, call.getDouble("viewport", 1d));
                    FrameLayout.LayoutParams bounds = new FrameLayout.LayoutParams(
                            Math.max(1, (int) Math.round(width * scale)),
                            Math.max(1, (int) Math.round(height * scale)), Gravity.TOP | Gravity.LEFT);
                    bounds.leftMargin = webOrigin[0] - origin[0] + (int) Math.round(call.getDouble("left", 0d) * scale);
                    bounds.topMargin = webOrigin[1] - origin[1] + (int) Math.round(call.getDouble("top", 0d) * scale);
                    FrameLayout.LayoutParams previous = (FrameLayout.LayoutParams) previewLayer.getLayoutParams();
                    if (bounds.width != previous.width || bounds.height != previous.height
                            || bounds.leftMargin != previous.leftMargin || bounds.topMargin != previous.topMargin) {
                        previewLayer.setLayoutParams(bounds);
                    }
                    previewLayer.setControls(call.getData().optJSONArray("controls"), scale);
                    previewLayer.setVisibility(View.VISIBLE);
                    grid.setVisibility(Boolean.TRUE.equals(call.getBoolean("grid", false)) ? View.VISIBLE : View.GONE);
                    grid.invalidate();
                    int rotation = displayRotation();
                    preview.setTargetRotation(rotation);
                    if (recording == null) video.setTargetRotation(rotation);
                } else {
                    previewLayer.setVisibility(View.INVISIBLE);
                }
            }
            call.resolve();
        });
    }

    @PluginMethod public void start(PluginCall call) {
        main().execute(() -> {
            if (video == null || recording != null) {
                call.reject("The camera is not ready.");
                return;
            }
            File file = null;
            try {
                String token = call.getString("token", "");
                file = NativeVideoFiles.newOutput(getContext(), token);
                File output = file;
                captionTitle = call.getString("title", "");
                captionDate = call.getString("date", "");
                lastLevelMs = 0;
                paused = false;
                stopping = false;
                video.setTargetRotation(displayRotation());
                FileOutputOptions options = new FileOutputOptions.Builder(output)
                        .setFileSizeLimit(NativeVideoFiles.LIMIT).setDurationLimitMillis(15 * 60 * 1000).build();
                recording = video.getOutput().prepareRecording(getContext(), options).withAudioEnabled()
                        .start(main(), event -> recordingEvent(event, output, token));
                call.resolve();
            } catch (Exception error) {
                if (file != null) file.delete();
                captionDate = "";
                call.reject("Could not start recording.", "CAMERA", error);
            }
        });
    }

    private void recordingEvent(VideoRecordEvent event, File file, String token) {
        var stats = event.getRecordingStats();
        long duration = stats.getRecordedDurationNanos() / 1_000_000;
        if (event instanceof VideoRecordEvent.Finalize) {
            var finalized = (VideoRecordEvent.Finalize) event;
            int error = finalized.getError();
            recording = null;
            stopping = false;
            captionDate = "";
            long size = file.length();
            boolean valid = size > 0 && size <= NativeVideoFiles.LIMIT && duration > 0
                    && (error == VideoRecordEvent.Finalize.ERROR_NONE
                        || error == VideoRecordEvent.Finalize.ERROR_FILE_SIZE_LIMIT_REACHED
                        || error == VideoRecordEvent.Finalize.ERROR_SOURCE_INACTIVE
                        || error == VideoRecordEvent.Finalize.ERROR_INSUFFICIENT_STORAGE
                        || error == VideoRecordEvent.Finalize.ERROR_DURATION_LIMIT_REACHED);
            JSObject result = new JSObject().put("token", token).put("durationMs", duration).put("error", error)
                    .put("limited", error == VideoRecordEvent.Finalize.ERROR_FILE_SIZE_LIMIT_REACHED)
                    .put("timedOut", error == VideoRecordEvent.Finalize.ERROR_DURATION_LIMIT_REACHED)
                    .put("interrupted", error == VideoRecordEvent.Finalize.ERROR_SOURCE_INACTIVE
                            || error == VideoRecordEvent.Finalize.ERROR_INSUFFICIENT_STORAGE);
            if (valid) result.put("bytes", size).put("path", file.getAbsolutePath());
            else file.delete();
            detach();
            notifyListeners("finalized", result);
        } else if (event instanceof VideoRecordEvent.Status) {
            double level = stats.getAudioStats().getAudioAmplitude();
            if (duration - lastLevelMs >= 95 && !paused && !stopping) {
                lastLevelMs = duration;
                notifyListeners("level", new JSObject().put("token", token).put("level", Double.isFinite(level) ? level : 0));
            }
        }
    }

    @PluginMethod public void pause(PluginCall call) {
        main().execute(() -> {
            if (recording == null || stopping) {
                call.reject("There is no active recording.");
                return;
            }
            paused = Boolean.TRUE.equals(call.getBoolean("paused", false));
            if (paused) recording.pause(); else recording.resume();
            call.resolve();
        });
    }

    @PluginMethod public void stop(PluginCall call) {
        main().execute(() -> {
            stopRecording();
            call.resolve();
        });
    }

    private void stopRecording() {
        if (recording != null && !stopping) {
            stopping = true;
            recording.stop();
        }
        if (previewLayer != null) previewLayer.setVisibility(View.INVISIBLE);
    }

    @PluginMethod public void close(PluginCall call) {
        main().execute(() -> {
            if (opening != null) {
                PluginCall pending = opening;
                opening = null;
                pending.reject("Camera cancelled.", "CANCELLED");
            }
            if (recording != null) stopRecording(); else detach();
            call.resolve();
        });
    }

    private void unbind() {
        if (provider != null && preview != null && video != null) provider.unbind(preview, video);
        if (effect != null) effect.close();
        effect = null;
        preview = null;
        video = null;
        camera = null;
    }

    private void detach() {
        unbind();
        if (view != null) view.getPreviewStreamState().removeObservers(getActivity());
        if (previewLayer != null && previewLayer.getParent() instanceof ViewGroup parent) parent.removeView(previewLayer);
        grid = null;
        view = null;
        previewLayer = null;
        if (overlayThread != null) overlayThread.quitSafely();
        overlayThread = null;
    }

    @Override protected void handleOnPause() {
        main().execute(() -> { if (recording != null) stopRecording(); });
    }

    @Override protected void handleOnDestroy() {
        main().execute(() -> {
            stopRecording();
            detach();
        });
    }
}
