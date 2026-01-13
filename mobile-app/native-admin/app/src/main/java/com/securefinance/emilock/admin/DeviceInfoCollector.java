package com.securefinance.emilock.admin;

import android.content.Context;
import android.os.Build;
import android.os.Environment;
import android.os.StatFs;
import android.util.Log;
import org.json.JSONObject;
import java.io.File;

public class DeviceInfoCollector {
    private static final String TAG = "DeviceInfoCollector";

    public static JSONObject getTechnicalDetails(Context context) {
        JSONObject technical = new JSONObject();
        try {
            technical.put("brand", Build.BRAND);
            technical.put("model", Build.MODEL);
            technical.put("deviceName", Build.DEVICE);
            technical.put("manufacturer", Build.MANUFACTURER);
            technical.put("osVersion", Build.VERSION.RELEASE);
            technical.put("sdkLevel", Build.VERSION.SDK_INT);
            technical.put("serial", Build.getRadioVersion()); // Serial is restricted in Android 10+, RadioVersion is a
                                                              // fallback

            // Storage Stats
            technical.put("totalStorage", getTotalStorage());
            technical.put("availableStorage", getAvailableStorage());

            // Memory Stats
            technical.put("totalMemory", getTotalMemory(context));

            // Identification
            String androidId = android.provider.Settings.Secure.getString(
                    context.getContentResolver(), android.provider.Settings.Secure.ANDROID_ID);
            technical.put("androidId", androidId);

        } catch (Exception e) {
            Log.e(TAG, "Error collecting technical details", e);
        }
        return technical;
    }

    private static String getTotalStorage() {
        try {
            File path = Environment.getDataDirectory();
            StatFs stat = new StatFs(path.getPath());
            long blockSize = stat.getBlockSizeLong();
            long totalBlocks = stat.getBlockCountLong();
            return formatSize(totalBlocks * blockSize);
        } catch (Exception e) {
            return "Unknown";
        }
    }

    private static String getAvailableStorage() {
        try {
            File path = Environment.getDataDirectory();
            StatFs stat = new StatFs(path.getPath());
            long blockSize = stat.getBlockSizeLong();
            long availableBlocks = stat.getAvailableBlocksLong();
            return formatSize(availableBlocks * blockSize);
        } catch (Exception e) {
            return "Unknown";
        }
    }

    private static String getTotalMemory(Context context) {
        try {
            android.app.ActivityManager.MemoryInfo mi = new android.app.ActivityManager.MemoryInfo();
            android.app.ActivityManager activityManager = (android.app.ActivityManager) context
                    .getSystemService(Context.ACTIVITY_SERVICE);
            activityManager.getMemoryInfo(mi);
            return formatSize(mi.totalMem);
        } catch (Exception e) {
            return "Unknown";
        }
    }

    private static String formatSize(long size) {
        if (size <= 0)
            return "0";
        final String[] units = new String[] { "B", "KB", "MB", "GB", "TB" };
        int digitGroups = (int) (Math.log10(size) / Math.log10(1024));
        return new java.text.DecimalFormat("#,##0.#").format(size / Math.pow(1024, digitGroups)) + " "
                + units[digitGroups];
    }
}
