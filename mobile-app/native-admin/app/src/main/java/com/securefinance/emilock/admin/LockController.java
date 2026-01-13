package com.securefinance.emilock.admin;

import android.app.Activity;
import android.app.ActivityManager;
import android.app.admin.DevicePolicyManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.util.Log;

import android.view.WindowManager;
import android.media.AudioManager;
import android.media.MediaPlayer;
import android.media.RingtoneManager;
import android.net.Uri;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.os.Build;
import androidx.core.app.NotificationCompat;

/**
 * LockController - Central Kiosk Mode Controller
 * 
 * Manages conditional kiosk mode:
 * - UNLOCKED: App hidden, user has normal phone access
 * - LOCKED: App visible, full kiosk mode, EMI lock screen
 */
public class LockController {
    private static final String TAG = "LockController";
    private static MediaPlayer mediaPlayer;

    /**
     * Enable kiosk mode - called when admin locks device
     */
    public static void enableKioskMode(Context context) {
        Log.i(TAG, "🔒 Enabling kiosk mode...");

        DevicePolicyManager dpm = (DevicePolicyManager) context.getSystemService(Context.DEVICE_POLICY_SERVICE);
        ComponentName admin = new ComponentName(context, AdminReceiver.class);

        try {
            // 0. Tamper Alarm removed per user request (Phase 31)

            // 1. Show Admin app (make it visible)
            dpm.setApplicationHidden(admin, context.getPackageName(), false);
            Log.i(TAG, "✅ Admin app shown");

            // 2. Enable MainActivity
            PackageManager pm = context.getPackageManager();
            pm.setComponentEnabledSetting(
                    new ComponentName(context, MainActivity.class),
                    PackageManager.COMPONENT_ENABLED_STATE_ENABLED,
                    PackageManager.DONT_KILL_APP);
            Log.i(TAG, "✅ MainActivity enabled");

            // 3. Apply kiosk restrictions
            applyKioskRestrictions(context, dpm, admin);

            // 4. Launch LockActivity via FullScreenIntent (Android 10+ Compatible)
            launchLockScreenRobustly(context);

            Log.i(TAG, "🔒 Kiosk mode enabled successfully");

        } catch (Exception e) {
            Log.e(TAG, "Failed to enable kiosk mode", e);
        }
    }

    private static void launchLockScreenRobustly(Context context) {
        try {
            Log.i(TAG, "🚀 Launching Lock Screen (Robust Method)");

            // Intent for the Activity
            Intent lockIntent = new Intent(context, LockActivity.class);
            lockIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TASK
                    | Intent.FLAG_ACTIVITY_NO_ANIMATION);

            // PendingIntent for FullScreenIntent
            PendingIntent fullScreenPendingIntent = PendingIntent.getActivity(
                    context,
                    0,
                    lockIntent,
                    PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);

            // Create Notification Channel (High Importance)
            String channelId = "LOCK_CHANNEL";
            NotificationManager nm = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);

            if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.O) {
                NotificationChannel channel = new NotificationChannel(
                        channelId,
                        "Device Lock",
                        NotificationManager.IMPORTANCE_HIGH); // High importance for popup
                channel.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
                if (nm != null) {
                    nm.createNotificationChannel(channel);
                }
            }

            // Build Notification with FullScreenIntent
            androidx.core.app.NotificationCompat.Builder builder = new androidx.core.app.NotificationCompat.Builder(
                    context, channelId)
                    .setSmallIcon(android.R.drawable.ic_lock_lock)
                    .setContentTitle("Device Locked")
                    .setContentText("Access restricted by admin")
                    .setPriority(androidx.core.app.NotificationCompat.PRIORITY_MAX)
                    .setCategory(androidx.core.app.NotificationCompat.CATEGORY_ALARM)
                    .setForegroundServiceBehavior(androidx.core.app.NotificationCompat.FOREGROUND_SERVICE_IMMEDIATE)
                    .setFullScreenIntent(fullScreenPendingIntent, true) // 🚀 CRITICAL for Android 10+
                    .setVisibility(androidx.core.app.NotificationCompat.VISIBILITY_PUBLIC)
                    .setOngoing(true);

            // Notify
            if (nm != null) {
                nm.notify(9999, builder.build());
                Log.i(TAG, "✅ Lock notification issued with fullScreenIntent");
            }

            // Also try legacy startActivity as fallback
            context.startActivity(lockIntent);

        } catch (Exception e) {
            Log.e(TAG, "Failed to launch lock screen robustly", e);
        }
    }

    /**
     * Disable kiosk mode - called when admin unlocks device
     */
    public static void disableKioskMode(Context context) {
        Log.i(TAG, "🔓 Disabling kiosk mode...");

        DevicePolicyManager dpm = (DevicePolicyManager) context.getSystemService(Context.DEVICE_POLICY_SERVICE);
        ComponentName admin = new ComponentName(context, AdminReceiver.class);

        try {
            // 0. Stop Alarm
            stopTamperAlarm();

            // 1. Cancel Lock Notification
            NotificationManager nm = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm != null) {
                nm.cancel(9999);
                Log.i(TAG, "✅ Lock notification cancelled");
            }

            // 2. Stop LockTask if running
            stopLockTaskIfRunning(context);

            // 3. Remove kiosk restrictions
            removeKioskRestrictions(context, dpm, admin);

            // 4. Return to system launcher
            Intent homeIntent = new Intent(Intent.ACTION_MAIN);
            homeIntent.addCategory(Intent.CATEGORY_HOME);
            homeIntent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            context.startActivity(homeIntent);
            Log.i(TAG, "✅ System launcher restored");

            Log.i(TAG, "🔓 Kiosk mode disabled successfully");

        } catch (Exception e) {
            Log.e(TAG, "Failed to disable kiosk mode", e);
        }
    }

    private static void applyKioskRestrictions(Context context, DevicePolicyManager dpm, ComponentName admin) {
        try {
            android.content.SharedPreferences prefs = context.getSharedPreferences("LockPrefs", Context.MODE_PRIVATE);
            String kioskMode = prefs.getString("POLICY_KIOSK_MODE", "OFF");
            boolean isDeviceLocked = prefs.getBoolean("DEVICE_LOCKED", false);

            // 🔒 CRITICAL: If device is locked for debt, FORCE SINGLE APP MODE
            // This overrides any user policy
            if (isDeviceLocked) {
                Log.w(TAG, "🔒 DEVICE LOCKED (Debt) - Forcing SINGLE Kiosk Mode");
                kioskMode = "SINGLE";
            } else if ("OFF".equals(kioskMode)) {
                Log.i(TAG, "Kiosk Mode is OFF - skipping restrictions");
                removeKioskRestrictions(context, dpm, admin);
                return;
            }

            // Set lock task packages based on mode
            String[] packages;
            if ("SINGLE".equals(kioskMode)) {
                // Lock to THIS app only
                packages = new String[] { context.getPackageName() };
            } else {
                // MULTI mode - Use whitelist from policy
                java.util.List<String> allowedList = new java.util.ArrayList<>();
                allowedList.add(context.getPackageName()); // Always allow self

                // Default Essential Whitelist (Phone, SMS, Settings)
                allowedList.add("com.android.dialer");
                allowedList.add("com.google.android.dialer");
                allowedList.add("com.android.server.telecom");
                allowedList.add("com.android.mms");
                allowedList.add("com.google.android.apps.messaging");
                allowedList.add("com.android.settings"); // Settings (often needed for wifi/bt)

                // Common UPI Apps (India)
                allowedList.add("com.google.android.apps.nbu.paisa.user"); // GPay
                allowedList.add("net.one97.paytm"); // Paytm
                allowedList.add("com.phonepe.app"); // PhonePe
                allowedList.add("in.org.npci.upiapp"); // BHIM

                // Add Whitelisted Apps from Policy
                String allowedAppsStr = prefs.getString("POLICY_ALLOWED_APPS", "");
                if (!allowedAppsStr.isEmpty()) {
                    String[] apps = allowedAppsStr.split(",");
                    for (String app : apps) {
                        if (!app.trim().isEmpty()) {
                            allowedList.add(app.trim());
                        }
                    }
                }

                packages = allowedList.toArray(new String[0]);
            }
            dpm.setLockTaskPackages(admin, packages);

            // Block factory reset
            dpm.addUserRestriction(admin, android.os.UserManager.DISALLOW_FACTORY_RESET);

            // Block safe mode
            dpm.addUserRestriction(admin, android.os.UserManager.DISALLOW_SAFE_BOOT);

            // Block app uninstall
            dpm.addUserRestriction(admin, android.os.UserManager.DISALLOW_UNINSTALL_APPS);

            // HARDWARE RESTRICTIONS: Block Power Menu (Global Actions) & Notifications
            if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.P) {
                // LOCK_TASK_FEATURE_NONE blocks Global Actions, Notifications, Home, Recent,
                // etc.
                dpm.setLockTaskFeatures(admin, DevicePolicyManager.LOCK_TASK_FEATURE_NONE);
                Log.i(TAG, "🔒 LockTask features set to NONE (Power Menu blocked)");
            }

            // Disable status bar (Forced for all kiosk sessions for security)
            dpm.setStatusBarDisabled(admin, true);
            Log.i(TAG, "🔒 Status bar disabled explicitly");

            // Disable keyguard
            if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.M) {
                dpm.setKeyguardDisabled(admin, true);
            }

            // Performance: Hide non-essential system apps if in SINGLE mode
            if ("SINGLE".equals(kioskMode)) {
                try {
                    dpm.setApplicationHidden(admin, "com.android.settings", true);
                    dpm.setApplicationHidden(admin, "com.android.launcher3", true);
                } catch (Exception e) {
                    Log.w(TAG, "Could not hide some system apps: " + e.getMessage());
                }
            } else {
                // In MULTI mode, keep settings visible or based on policy
                dpm.setApplicationHidden(admin, "com.android.settings", false);
            }

            Log.i(TAG, "✅ Kiosk restrictions applied for mode: " + kioskMode);

        } catch (Exception e) {
            Log.e(TAG, "Failed to apply kiosk restrictions", e);
        }
    }

    private static void removeKioskRestrictions(Context context, DevicePolicyManager dpm, ComponentName admin) {
        try {
            // Clear lock task packages
            dpm.setLockTaskPackages(admin, new String[] {});

            // Remove user restrictions
            dpm.clearUserRestriction(admin, android.os.UserManager.DISALLOW_FACTORY_RESET);
            dpm.clearUserRestriction(admin, android.os.UserManager.DISALLOW_SAFE_BOOT);
            dpm.clearUserRestriction(admin, android.os.UserManager.DISALLOW_UNINSTALL_APPS);

            // Enable status bar
            dpm.setStatusBarDisabled(admin, false);

            // Enable keyguard
            if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.M) {
                dpm.setKeyguardDisabled(admin, false);
            }

            // Show system apps
            try {
                dpm.setApplicationHidden(admin, "com.android.settings", false);
                dpm.setApplicationHidden(admin, "com.android.launcher3", false);
                dpm.setApplicationHidden(admin, "com.google.android.googlequicksearchbox", false);
            } catch (Exception e) {
                Log.w(TAG, "Could not show some system apps: " + e.getMessage());
            }

            Log.i(TAG, "✅ Kiosk restrictions removed");

        } catch (Exception e) {
            Log.e(TAG, "Failed to remove kiosk restrictions", e);
        }
    }

    private static void stopLockTaskIfRunning(Context context) {
        try {
            ActivityManager am = (ActivityManager) context.getSystemService(Context.ACTIVITY_SERVICE);
            if (am != null) {
                int lockTaskMode = am.getLockTaskModeState();
                if (lockTaskMode != ActivityManager.LOCK_TASK_MODE_NONE) {
                    // Send broadcast to stop lock task
                    Intent stopIntent = new Intent("com.securefinance.emilock.admin.STOP_LOCK_TASK");
                    context.sendBroadcast(stopIntent);
                    Log.i(TAG, "✅ LockTask stop requested");
                }
            }
        } catch (Exception e) {
            Log.w(TAG, "Could not stop lock task: " + e.getMessage());
        }
    }

    /**
     * Start loud tamper alarm
     */
    public static void startTamperAlarm(Context context) {
        // Disabled in Phase 31
        Log.i(TAG, "Tamper alarm disabled per user request");
    }

    /**
     * Stop tamper alarm
     */
    public static void stopTamperAlarm() {
        try {
            if (mediaPlayer != null) {
                if (mediaPlayer.isPlaying()) {
                    mediaPlayer.stop();
                }
                mediaPlayer.release();
                mediaPlayer = null;
                Log.i(TAG, "🔕 Alarm stopped");
            }
        } catch (Exception e) {
            Log.e(TAG, "Failed to stop alarm", e);
        }
    }
}
