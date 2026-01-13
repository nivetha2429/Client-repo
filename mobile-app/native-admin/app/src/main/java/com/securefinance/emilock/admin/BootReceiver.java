package com.securefinance.emilock.admin;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.util.Log;

/**
 * BootReceiver - OEM-Grade Boot Persistence
 * 
 * HARDENING LAYER 4: Reboot Persistence
 * - Survives power off/on
 * - Auto-launches lock screen if device is locked
 * - Identical to Samsung Finance Lock behavior
 */
public class BootReceiver extends BroadcastReceiver {
    private static final String TAG = "BootReceiver";

    @Override
    public void onReceive(Context context, Intent intent) {
        if (Intent.ACTION_BOOT_COMPLETED.equals(intent.getAction())) {
            Log.i(TAG, "Boot completed - checking lock status");

            // Acquire WakeLock to ensure execution
            android.os.PowerManager pm = (android.os.PowerManager) context.getSystemService(Context.POWER_SERVICE);
            android.os.PowerManager.WakeLock wakeLock = pm.newWakeLock(android.os.PowerManager.PARTIAL_WAKE_LOCK,
                    "SecureAdmin:BootLock");
            wakeLock.acquire(10 * 1000L); // 10 seconds timeout

            SharedPreferences prefs = context.getSharedPreferences("LockPrefs", Context.MODE_PRIVATE);
            boolean isLocked = prefs.getBoolean("DEVICE_LOCKED", false);
            boolean isSimLocked = prefs.getBoolean("SIM_LOCKED", false);

            if (isLocked || isSimLocked) {
                Log.i(TAG,
                        "Device is locked (Admin: " + isLocked + ", SIM: " + isSimLocked + ") - launching lock screen");
                // Use robust controller which handles Android 10+ fullScreenIntent
                LockController.enableKioskMode(context);
            }

            // Always start the lock enforcement service
            Intent serviceIntent = new Intent(context, LockEnforcementService.class);
            if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.O) {
                context.startForegroundService(serviceIntent);
            } else {
                context.startService(serviceIntent);
            }

            Log.i(TAG, "Boot persistence complete");
        }
    }
}
