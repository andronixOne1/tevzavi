package com.tevzavi.corehaptics;

import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.media.AudioAttributes;
import android.media.AudioManager;
import android.net.Uri;
import android.os.Build;
import android.os.CombinedVibration;
import android.os.VibrationAttributes;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.os.VibratorManager;
import android.provider.Settings;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.List;
import org.json.JSONException;
import org.json.JSONObject;

@CapacitorPlugin(name = "CoreHaptics")
public class CoreHapticsPlugin extends Plugin {

    private static final int NATIVE_APP_VERSION_CODE = 2;
    private static final String NATIVE_APP_VERSION_NAME = "1.2.0";

    private VibratorManager getVibratorManager() {
        Context ctx = getContext();
        if (ctx == null || Build.VERSION.SDK_INT < Build.VERSION_CODES.S) return null;
        return (VibratorManager) ctx.getSystemService(Context.VIBRATOR_MANAGER_SERVICE);
    }

    private Vibrator getVibrator() {
        Context ctx = getContext();
        if (ctx == null) return null;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            VibratorManager vm = getVibratorManager();
            return vm != null ? vm.getDefaultVibrator() : null;
        } else {
            return getLegacyVibrator(ctx);
        }
    }

    @SuppressWarnings("deprecation")
    private Vibrator getLegacyVibrator(Context ctx) {
        return (Vibrator) ctx.getSystemService(Context.VIBRATOR_SERVICE);
    }

    private static float clamp01(double v) {
        if (Double.isNaN(v)) return 0f;
        return (float) Math.max(0.0, Math.min(1.0, v));
    }

    /**
     * Maps [0.04..1.0] smoothly onto [48..255] so subtle bites/pulls overcome Android
     * ERM and HyperOS linear-motor static friction while preserving ~208 amplitude levels.
     */
    private static int toAmplitude(float intensity01) {
        if (intensity01 < 0.04f) return 0;
        float norm = (intensity01 - 0.04f) / 0.96f;
        return Math.max(48, Math.min(255, 48 + Math.round((float) Math.pow(norm, 0.85) * 207f)));
    }

    private static long transientDurationMs(float sharpness) {
        // 22..42ms gives Android motors enough spin-up time to feel crisp & distinct
        return Math.max(20L, Math.round(42.0 - sharpness * 20.0));
    }

    /**
     * Dispatches a VibrationEffect tagged with VibrationAttributes.USAGE_MEDIA (Android 13+)
     * via VibratorManager.vibrate(CombinedVibration.createParallel(...), attrs) so Android 13–16
     * and Xiaomi HyperOS treat haptics as active game/media feedback instead of dropping USAGE_UNKNOWN.
     *
     * @return null on success, or an error string if the vibration service refused/threw.
     */
    private String vibrateEffect(VibrationEffect effect, String usageMode) {
        Vibrator vibrator = getVibrator();
        if (vibrator == null || !vibrator.hasVibrator()) {
            return "No vibrator available";
        }
        String mode = usageMode != null ? usageMode : "media";
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                int usage;
                if ("alarm".equals(mode)) {
                    usage = VibrationAttributes.USAGE_ALARM;
                } else if ("touch".equals(mode)) {
                    usage = VibrationAttributes.USAGE_TOUCH;
                } else {
                    usage = VibrationAttributes.USAGE_MEDIA;
                }
                VibrationAttributes attrs = new VibrationAttributes.Builder()
                    .setUsage(usage)
                    .build();
                VibratorManager vm = getVibratorManager();
                if (vm != null) {
                    vm.vibrate(CombinedVibration.createParallel(effect), attrs);
                } else {
                    vibrator.vibrate(effect, attrs);
                }
            } else {
                vibrateLegacyWithAudioAttrs(vibrator, effect, mode);
            }
            return null;
        } catch (Throwable e) {
            return e.getClass().getSimpleName() + ": " + e.getMessage();
        }
    }

    @SuppressWarnings("deprecation")
    private void vibrateLegacyWithAudioAttrs(Vibrator vibrator, VibrationEffect effect, String mode) {
        int usage = "alarm".equals(mode)
            ? AudioAttributes.USAGE_ALARM
            : AudioAttributes.USAGE_GAME;
        AudioAttributes audioAttrs = new AudioAttributes.Builder()
            .setUsage(usage)
            .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
            .build();
        vibrator.vibrate(effect, audioAttrs);
    }

    private String playOneShot(long durationMs, int amplitude, String usageMode) {
        Vibrator vibrator = getVibrator();
        if (vibrator == null || !vibrator.hasVibrator()) {
            return "No vibrator available";
        }
        if (durationMs <= 0 || amplitude <= 0) {
            return null;
        }
        int finalAmp = vibrator.hasAmplitudeControl() ? amplitude : VibrationEffect.DEFAULT_AMPLITUDE;
        VibrationEffect effect = VibrationEffect.createOneShot(durationMs, finalAmp);
        return vibrateEffect(effect, usageMode);
    }

    @PluginMethod
    public void getAppInfo(PluginCall call) {
        Context ctx = getContext();
        String androidId = "";
        String pkgVersionName = NATIVE_APP_VERSION_NAME;
        if (ctx != null) {
            try {
                String raw = Settings.Secure.getString(
                    ctx.getContentResolver(),
                    Settings.Secure.ANDROID_ID
                );
                if (raw != null) androidId = raw;
            } catch (Throwable ignored) {
            }
            try {
                PackageInfo pi = ctx.getPackageManager().getPackageInfo(ctx.getPackageName(), 0);
                if (pi != null && pi.versionName != null) {
                    pkgVersionName = pi.versionName;
                }
            } catch (Throwable ignored) {
            }
        }
        JSObject ret = new JSObject();
        ret.put("nativeVersionCode", NATIVE_APP_VERSION_CODE);
        ret.put("nativeVersionName", NATIVE_APP_VERSION_NAME);
        ret.put("versionName", pkgVersionName);
        ret.put("androidId", androidId);
        call.resolve(ret);
    }

    @PluginMethod
    public void downloadAndInstallApk(PluginCall call) {
        Context ctx = getContext();
        String apkUrl = call.getString("url");
        if (ctx == null || apkUrl == null || apkUrl.trim().isEmpty()) {
            JSObject ret = new JSObject();
            ret.put("status", "error");
            ret.put("error", "Missing APK download URL");
            call.resolve(ret);
            return;
        }

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            try {
                if (!ctx.getPackageManager().canRequestPackageInstalls()) {
                    Intent permIntent = new Intent(
                        Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                        Uri.parse("package:" + ctx.getPackageName())
                    );
                    permIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    ctx.startActivity(permIntent);
                    JSObject ret = new JSObject();
                    ret.put("status", "needs_permission");
                    call.resolve(ret);
                    return;
                }
            } catch (Throwable e) {
                JSObject ret = new JSObject();
                ret.put("status", "error");
                ret.put("error", e.getClass().getSimpleName() + ": " + e.getMessage());
                call.resolve(ret);
                return;
            }
        }

        final Context appCtx = ctx.getApplicationContext();
        final String startUrl = apkUrl.trim();
        new Thread(() -> {
            HttpURLConnection conn = null;
            InputStream in = null;
            FileOutputStream out = null;
            try {
                String currentUrl = startUrl;
                int redirects = 0;
                while (true) {
                    URL url = new URL(currentUrl);
                    conn = (HttpURLConnection) url.openConnection();
                    conn.setInstanceFollowRedirects(false);
                    conn.setConnectTimeout(15000);
                    conn.setReadTimeout(30000);
                    conn.setRequestProperty("User-Agent", "Tevzavi-Android-Updater/" + NATIVE_APP_VERSION_NAME);
                    conn.connect();

                    int code = conn.getResponseCode();
                    if (
                        code == HttpURLConnection.HTTP_MOVED_PERM ||
                        code == HttpURLConnection.HTTP_MOVED_TEMP ||
                        code == HttpURLConnection.HTTP_SEE_OTHER ||
                        code == 307 ||
                        code == 308
                    ) {
                        String location = conn.getHeaderField("Location");
                        conn.disconnect();
                        conn = null;
                        if (location == null || location.isEmpty() || redirects >= 6) {
                            throw new IllegalStateException("Invalid redirect chain (HTTP " + code + ")");
                        }
                        currentUrl = new URL(url, location).toString();
                        redirects++;
                        continue;
                    }
                    if (code < 200 || code >= 300) {
                        throw new IllegalStateException("HTTP " + code + " downloading APK");
                    }
                    break;
                }

                long totalBytes = conn.getContentLengthLong();
                File outFile = new File(appCtx.getCacheDir(), "Tevzavi-Update.apk");
                if (outFile.exists()) {
                    //noinspection ResultOfMethodCallIgnored
                    outFile.delete();
                }

                in = conn.getInputStream();
                out = new FileOutputStream(outFile);
                byte[] buffer = new byte[16384];
                long downloaded = 0L;
                int lastPercent = -1;
                long lastEmitMs = 0L;
                int read;
                while ((read = in.read(buffer)) != -1) {
                    out.write(buffer, 0, read);
                    downloaded += read;
                    int percent = totalBytes > 0
                        ? (int) Math.min(100L, Math.round((downloaded * 100.0) / totalBytes))
                        : -1;
                    long now = System.currentTimeMillis();
                    if (percent != lastPercent && (now - lastEmitMs >= 120L || percent == 100)) {
                        lastPercent = percent;
                        lastEmitMs = now;
                        JSObject prog = new JSObject();
                        prog.put("percent", percent);
                        prog.put("downloadedBytes", downloaded);
                        prog.put("totalBytes", totalBytes);
                        notifyListeners("apkDownloadProgress", prog);
                    }
                }
                out.flush();
                out.close();
                out = null;
                in.close();
                in = null;
                conn.disconnect();
                conn = null;

                Uri apkUri = FileProvider.getUriForFile(
                    appCtx,
                    appCtx.getPackageName() + ".fileprovider",
                    outFile
                );
                Intent installIntent = new Intent(Intent.ACTION_VIEW);
                installIntent.setDataAndType(apkUri, "application/vnd.android.package-archive");
                installIntent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
                appCtx.startActivity(installIntent);

                JSObject ret = new JSObject();
                ret.put("status", "installer_launched");
                call.resolve(ret);
            } catch (Throwable e) {
                JSObject ret = new JSObject();
                ret.put("status", "error");
                ret.put("error", e.getClass().getSimpleName() + ": " + e.getMessage());
                call.resolve(ret);
            } finally {
                try {
                    if (out != null) out.close();
                } catch (Throwable ignored) {
                }
                try {
                    if (in != null) in.close();
                } catch (Throwable ignored) {
                }
                if (conn != null) conn.disconnect();
            }
        }).start();
    }

    @PluginMethod
    public void isSupported(PluginCall call) {
        Context ctx = getContext();
        Vibrator v = getVibrator();
        VibratorManager vm = getVibratorManager();
        boolean supported = v != null && v.hasVibrator();
        boolean hasAmp = v != null && v.hasAmplitudeControl();
        int vibratorCount = (vm != null) ? vm.getVibratorIds().length : (supported ? 1 : 0);

        int hapticFeedbackEnabled = -1;
        int ringerMode = -1;
        if (ctx != null) {
            try {
                hapticFeedbackEnabled = Settings.System.getInt(
                    ctx.getContentResolver(),
                    Settings.System.HAPTIC_FEEDBACK_ENABLED,
                    -1
                );
            } catch (Throwable ignored) {
            }
            try {
                AudioManager am = (AudioManager) ctx.getSystemService(Context.AUDIO_SERVICE);
                if (am != null) {
                    ringerMode = am.getRingerMode();
                }
            } catch (Throwable ignored) {
            }
        }

        JSObject ret = new JSObject();
        ret.put("supported", supported);
        ret.put("sdkInt", Build.VERSION.SDK_INT);
        ret.put("hasAmplitudeControl", hasAmp);
        ret.put("vibratorCount", vibratorCount);
        ret.put("hapticFeedbackEnabled", hapticFeedbackEnabled);
        ret.put("ringerMode", ringerMode);
        call.resolve(ret);
    }

    @PluginMethod
    public void prepare(PluginCall call) {
        Vibrator v = getVibrator();
        boolean ready = v != null && v.hasVibrator();
        JSObject ret = new JSObject();
        ret.put("ready", ready);
        call.resolve(ret);
    }

    @PluginMethod
    public void playTransient(PluginCall call) {
        float intensity = clamp01(call.getDouble("intensity", 0.5));
        float sharpness = clamp01(call.getDouble("sharpness", 0.5));
        String usage = call.getString("usage", "media");
        int amp = toAmplitude(intensity);
        long durationMs = transientDurationMs(sharpness);

        String err = null;
        if (amp > 0) {
            err = playOneShot(durationMs, amp, usage);
        }

        JSObject ret = new JSObject();
        ret.put("played", amp > 0 && err == null);
        if (err != null) {
            ret.put("error", err);
        }
        call.resolve(ret);
    }

    @PluginMethod
    public void continuous(PluginCall call) {
        float intensity = clamp01(call.getDouble("intensity", 0.4));
        long durationMs = Math.max(15L, Math.min(2000L, Math.round(call.getDouble("durationMs", 60.0))));
        String usage = call.getString("usage", "media");
        int amp = toAmplitude(intensity);

        String err = null;
        if (amp > 0) {
            err = playOneShot(durationMs, amp, usage);
        }

        JSObject ret = new JSObject();
        ret.put("played", amp > 0 && err == null);
        if (err != null) {
            ret.put("error", err);
        }
        call.resolve(ret);
    }

    private static class EventItem {
        long timeMs;
        long durationMs;
        int amplitude;
    }

    @PluginMethod
    public void pattern(PluginCall call) {
        JSArray events = call.getArray("events");
        String usage = call.getString("usage", "media");
        Vibrator vibrator = getVibrator();
        if (events == null || events.length() == 0 || vibrator == null || !vibrator.hasVibrator()) {
            JSObject ret = new JSObject();
            ret.put("played", false);
            if (vibrator == null || !vibrator.hasVibrator()) {
                ret.put("error", "No vibrator available");
            }
            call.resolve(ret);
            return;
        }

        List<EventItem> parsed = new ArrayList<>();
        for (int i = 0; i < events.length(); i++) {
            try {
                JSONObject obj = events.getJSONObject(i);
                String type = obj.optString("type", "transient");
                long timeMs = Math.max(0L, Math.round(obj.optDouble("timeMs", 0.0)));
                float intensity = clamp01(obj.optDouble("intensity", 0.5));
                float sharpness = clamp01(obj.optDouble("sharpness", 0.5));
                long dur = "continuous".equals(type)
                    ? Math.max(15L, Math.min(1000L, Math.round(obj.optDouble("durationMs", 60.0))))
                    : transientDurationMs(sharpness);
                int amp = toAmplitude(intensity);
                if (amp > 0) {
                    EventItem item = new EventItem();
                    item.timeMs = timeMs;
                    item.durationMs = dur;
                    item.amplitude = amp;
                    parsed.add(item);
                }
            } catch (JSONException ignored) {
            }
        }

        if (parsed.isEmpty()) {
            JSObject ret = new JSObject();
            ret.put("played", false);
            call.resolve(ret);
            return;
        }

        Collections.sort(parsed, Comparator.comparingLong(a -> a.timeMs));

        VibrationEffect effect;
        if (vibrator.hasAmplitudeControl()) {
            List<Long> timingsList = new ArrayList<>();
            List<Integer> ampsList = new ArrayList<>();
            long cursor = 0L;

            for (EventItem ev : parsed) {
                long gap = ev.timeMs - cursor;
                if (gap > 0L) {
                    timingsList.add(gap);
                    ampsList.add(0);
                    cursor += gap;
                }
                timingsList.add(ev.durationMs);
                ampsList.add(ev.amplitude);
                cursor += ev.durationMs;
            }

            long[] timings = new long[timingsList.size()];
            int[] amps = new int[ampsList.size()];
            for (int i = 0; i < timings.length; i++) {
                timings[i] = timingsList.get(i);
                amps[i] = ampsList.get(i);
            }
            effect = VibrationEffect.createWaveform(timings, amps, -1);
        } else {
            // Strictly alternating [off, on, off, on, ...] timings for non-amplitude motors
            List<Long> offOnList = new ArrayList<>();
            long cursor = 0L;
            boolean haveOn = false;

            for (EventItem ev : parsed) {
                long gap = ev.timeMs - cursor;
                if (!haveOn) {
                    offOnList.add(Math.max(0L, gap));
                    offOnList.add(ev.durationMs);
                    cursor = Math.max(cursor, ev.timeMs) + ev.durationMs;
                    haveOn = true;
                } else if (gap <= 0L) {
                    int lastIdx = offOnList.size() - 1;
                    offOnList.set(lastIdx, offOnList.get(lastIdx) + ev.durationMs);
                    cursor += ev.durationMs;
                } else {
                    offOnList.add(gap);
                    offOnList.add(ev.durationMs);
                    cursor += gap + ev.durationMs;
                }
            }

            long[] offOn = new long[offOnList.size()];
            for (int i = 0; i < offOn.length; i++) {
                offOn[i] = offOnList.get(i);
            }
            effect = VibrationEffect.createWaveform(offOn, -1);
        }

        String err = vibrateEffect(effect, usage);

        JSObject ret = new JSObject();
        ret.put("played", err == null);
        if (err != null) {
            ret.put("error", err);
        }
        call.resolve(ret);
    }
}
