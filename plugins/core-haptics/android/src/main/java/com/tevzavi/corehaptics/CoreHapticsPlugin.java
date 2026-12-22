package com.tevzavi.corehaptics;

import android.content.Context;
import android.os.Build;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.os.VibratorManager;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.List;
import org.json.JSONException;
import org.json.JSONObject;

@CapacitorPlugin(name = "CoreHaptics")
public class CoreHapticsPlugin extends Plugin {

    private Vibrator getVibrator() {
        Context ctx = getContext();
        if (ctx == null) return null;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            VibratorManager vm = (VibratorManager) ctx.getSystemService(Context.VIBRATOR_MANAGER_SERVICE);
            return vm != null ? vm.getDefaultVibrator() : null;
        } else {
            return (Vibrator) ctx.getSystemService(Context.VIBRATOR_SERVICE);
        }
    }

    private static float clamp01(double v) {
        if (Double.isNaN(v)) return 0f;
        return (float) Math.max(0.0, Math.min(1.0, v));
    }

    private static int toAmplitude(float intensity01) {
        if (intensity01 < 0.04f) return 0;
        return Math.max(1, Math.min(255, Math.round(intensity01 * 255f)));
    }

    private void playOneShot(long durationMs, int amplitude) {
        Vibrator vibrator = getVibrator();
        if (vibrator == null || !vibrator.hasVibrator() || durationMs <= 0 || amplitude <= 0) {
            return;
        }
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                int finalAmp = vibrator.hasAmplitudeControl() ? amplitude : VibrationEffect.DEFAULT_AMPLITUDE;
                vibrator.vibrate(VibrationEffect.createOneShot(durationMs, finalAmp));
            } else {
                vibrator.vibrate(durationMs);
            }
        } catch (Exception ignored) {
            // Safe fallback if vibration service refuses request
        }
    }

    @PluginMethod
    public void isSupported(PluginCall call) {
        Vibrator v = getVibrator();
        boolean supported = v != null && v.hasVibrator();
        JSObject ret = new JSObject();
        ret.put("supported", supported);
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
        int amp = toAmplitude(intensity);
        long durationMs = Math.round(28.0 - sharpness * 16.0);
        if (amp > 0) {
            playOneShot(Math.max(10L, durationMs), amp);
        }
        JSObject ret = new JSObject();
        ret.put("played", amp > 0);
        call.resolve(ret);
    }

    @PluginMethod
    public void continuous(PluginCall call) {
        float intensity = clamp01(call.getDouble("intensity", 0.4));
        long durationMs = Math.max(15L, Math.min(2000L, Math.round(call.getDouble("durationMs", 60.0))));
        int amp = toAmplitude(intensity);
        if (amp > 0) {
            playOneShot(durationMs, amp);
        }
        JSObject ret = new JSObject();
        ret.put("played", amp > 0);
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
        Vibrator vibrator = getVibrator();
        if (events == null || events.length() == 0 || vibrator == null || !vibrator.hasVibrator()) {
            JSObject ret = new JSObject();
            ret.put("played", false);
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
                    : Math.max(10L, Math.round(28.0 - sharpness * 16.0));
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

        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                if (vibrator.hasAmplitudeControl()) {
                    vibrator.vibrate(VibrationEffect.createWaveform(timings, amps, -1));
                } else {
                    long[] legacyPattern = new long[timings.length + 1];
                    legacyPattern[0] = 0L;
                    System.arraycopy(timings, 0, legacyPattern, 1, timings.length);
                    vibrator.vibrate(legacyPattern, -1);
                }
            } else {
                long[] legacyPattern = new long[timings.length + 1];
                legacyPattern[0] = 0L;
                System.arraycopy(timings, 0, legacyPattern, 1, timings.length);
                vibrator.vibrate(legacyPattern, -1);
            }
        } catch (Exception ignored) {
        }

        JSObject ret = new JSObject();
        ret.put("played", true);
        call.resolve(ret);
    }
}
