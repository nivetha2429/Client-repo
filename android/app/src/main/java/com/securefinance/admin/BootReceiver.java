package com.securefinance.admin;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.util.Log;

public class BootReceiver extends BroadcastReceiver {
    private static final String TAG = "BootReceiver";

    @Override
    public void onReceive(Context context, Intent intent) {
        if (Intent.ACTION_BOOT_COMPLETED.equals(intent.getAction()) ||
                "android.intent.action.QUICKBOOT_POWERON".equals(intent.getAction())) {

            Log.d(TAG, "Boot completed. Checking lock status...");

            SharedPreferences prefs = context.getSharedPreferences("LockPrefs", Context.MODE_PRIVATE);
            boolean isLocked = prefs.getBoolean("isLocked", false);

            if (isLocked) {
                // 🛡️ CRITICAL FIX: Check if Admin DPC is actually installed/present
                // If "Hard Release" happened (Admin uninstall), we MUST NOT loop.
                try {
                    context.getPackageManager().getPackageInfo("com.securefinance.emilock.admin", 0);

                    Log.d(TAG, "Device is LOCKED. Launching Lock Screen...");
                    Intent i = new Intent(context, MainActivity.class);
                    i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    i.addFlags(Intent.FLAG_ACTIVITY_BROUGHT_TO_FRONT);
                    i.putExtra("forceLock", true);
                    context.startActivity(i);
                } catch (android.content.pm.PackageManager.NameNotFoundException e) {
                    Log.e(TAG, "🚨 Admin DPC missing! Assuming HARD RELEASE. Disabling lock.");
                    prefs.edit().putBoolean("isLocked", false).apply();
                    // Do NOT launch MainActivity
                }
            }
        }
    }
}
