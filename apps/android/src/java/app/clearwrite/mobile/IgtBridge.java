package app.clearwrite.mobile;

import android.app.Activity;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.Intent;
import android.content.res.Configuration;
import android.net.Uri;
import android.os.Bundle;
import android.speech.tts.TextToSpeech;
import android.view.HapticFeedbackConstants;
import android.view.View;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;

import java.util.Locale;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.function.Consumer;

/** Native capabilities exposed to the standalone mobile UI.
 *  The interface is attached only while an app-owned URL is loaded. */
public final class IgtBridge {
    static final int REQUEST_SAVE_MARKDOWN = 4103;
    private static final int MAX_MARKDOWN_BYTES = 8 * 1024 * 1024;
    private final Activity activity;
    private final View hapticView;
    private final Consumer<String> exportResult;
    private byte[] pendingMarkdown;
    private TextToSpeech tts;
    private boolean ttsReady;
    private String sharedText;

    IgtBridge(Activity activity, View hapticView, String sharedText, Consumer<String> exportResult) {
        this.activity = activity;
        this.hapticView = hapticView;
        this.exportResult = exportResult;
        this.sharedText = sharedText == null ? "" : sharedText;
        hapticView.setHapticFeedbackEnabled(true);
        tts = new TextToSpeech(activity, status -> {
            if (status == TextToSpeech.SUCCESS) {
                try {
                    tts.setLanguage(Locale.US);
                    ttsReady = true;
                } catch (RuntimeException ignored) {
                    ttsReady = false;
                }
            }
        });
    }

    @JavascriptInterface
    public void haptic(String kind) {
        activity.runOnUiThread(() -> {
            int feedback = "err".equals(kind)
                ? HapticFeedbackConstants.LONG_PRESS
                : "ok".equals(kind)
                    ? HapticFeedbackConstants.VIRTUAL_KEY
                    : HapticFeedbackConstants.KEYBOARD_TAP;
            hapticView.performHapticFeedback(feedback, HapticFeedbackConstants.FLAG_IGNORE_GLOBAL_SETTING);
        });
    }

    /** Offline, system-level pronunciation. The web layer falls back to the
     *  Local Runtime TTS endpoint when no native bridge is present. */
    @JavascriptInterface
    public void speak(String text) {
        if (text == null || text.trim().isEmpty()) return;
        activity.runOnUiThread(() -> {
            if (!ttsReady) return;
            Bundle params = new Bundle();
            params.putInt(TextToSpeech.Engine.KEY_PARAM_STREAM, 3);
            tts.speak(text, TextToSpeech.QUEUE_FLUSH, params, "igt-mobile");
        });
    }

    @JavascriptInterface
    public void copy(String text) {
        if (text == null) return;
        activity.runOnUiThread(() -> {
            ClipboardManager manager = (ClipboardManager) activity.getSystemService(Context.CLIPBOARD_SERVICE);
            if (manager != null) manager.setPrimaryClip(ClipData.newPlainText("ClearWrite", text));
        });
    }

    @JavascriptInterface
    public void share(String text) {
        if (text == null || text.isEmpty()) return;
        activity.runOnUiThread(() -> {
            Intent send = new Intent(Intent.ACTION_SEND);
            send.setType("text/plain");
            send.putExtra(Intent.EXTRA_TEXT, text);
            try {
                activity.startActivity(Intent.createChooser(send, null));
            } catch (RuntimeException ignored) {
                // No activity can handle the share intent.
            }
        });
    }

    /** User-selected document location only. No storage permission, file path
     * supplied by the page, or general-purpose download URL is accepted. */
    @JavascriptInterface
    public synchronized boolean saveMarkdown(String filename, String markdown) {
        if (pendingMarkdown != null || filename == null || !filename.matches("[a-zA-Z0-9_-]{1,80}\\.md")
                || markdown == null || markdown.trim().isEmpty() || markdown.length() > MAX_MARKDOWN_BYTES) return false;
        byte[] payload = markdown.getBytes(StandardCharsets.UTF_8);
        if (payload.length > MAX_MARKDOWN_BYTES) return false;
        pendingMarkdown = payload;
        activity.runOnUiThread(() -> {
            Intent create = new Intent(Intent.ACTION_CREATE_DOCUMENT);
            create.addCategory(Intent.CATEGORY_OPENABLE);
            create.setType("text/markdown");
            create.putExtra(Intent.EXTRA_TITLE, filename);
            try { activity.startActivityForResult(create, REQUEST_SAVE_MARKDOWN); }
            catch (RuntimeException ignored) { finishExport("failed"); }
        });
        return true;
    }

    void onMarkdownResult(int resultCode, Intent data) {
        final byte[] payload;
        synchronized (this) { payload = pendingMarkdown; }
        if (payload == null) return;
        if (resultCode != Activity.RESULT_OK) { finishExport("cancelled"); return; }
        Uri uri = data == null ? null : data.getData();
        if (uri == null || !"content".equals(uri.getScheme())) { finishExport("failed"); return; }
        new Thread(() -> {
            String result = "failed";
            try (OutputStream stream = activity.getContentResolver().openOutputStream(uri, "wt")) {
                if (stream != null) { stream.write(payload); stream.flush(); result = "saved"; }
            } catch (Exception ignored) { result = "failed"; }
            finishExport(result);
        }, "clearwrite-markdown-export").start();
    }

    private void finishExport(String result) {
        synchronized (this) { pendingMarkdown = null; }
        activity.runOnUiThread(() -> exportResult.accept(result));
    }

    @JavascriptInterface
    public String paste() {
        try {
            ClipboardManager manager = (ClipboardManager) activity.getSystemService(Context.CLIPBOARD_SERVICE);
            ClipData clip = manager == null ? null : manager.getPrimaryClip();
            if (clip != null && clip.getItemCount() > 0 && clip.getItemAt(0).getText() != null) {
                return clip.getItemAt(0).getText().toString();
            }
        } catch (RuntimeException ignored) {
            // Clipboard access is denied on locked screens.
        }
        return "";
    }

    @JavascriptInterface
    public String sharedText() {
        return sharedText;
    }

    void setSharedText(String value) {
        sharedText = value == null ? "" : value;
    }

    @JavascriptInterface
    public String locale() {
        return Locale.getDefault().getLanguage().equals("zh") ? "zh" : "en";
    }

    @JavascriptInterface
    public String theme() {
        int mode = activity.getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK;
        return mode == Configuration.UI_MODE_NIGHT_YES ? "dark" : "light";
    }

    @JavascriptInterface
    public void setKeepScreenOn(boolean on) {
        activity.runOnUiThread(() -> {
            if (on) activity.getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            else activity.getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        });
    }

    void destroy() {
        synchronized (this) { pendingMarkdown = null; }
        if (tts != null) {
            tts.stop();
            tts.shutdown();
            tts = null;
        }
        ttsReady = false;
    }
}
