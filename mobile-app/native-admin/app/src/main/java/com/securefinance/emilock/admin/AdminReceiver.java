package com.securefinance.emilock.admin;

import android.app.admin.DeviceAdminReceiver;
import android.app.admin.DevicePolicyManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Bundle;
import android.os.UserManager;
import android.util.Log;

public class AdminReceiver extends DeviceAdminReceiver {
    private static final String TAG = "AdminReceiver";

    @Override
    public void onReceive(Context context, Intent intent) {
        String action = intent.getAction();
        Log.i(TAG, "Broadcast received: " + action);

        if ("com.securefinance.emilock.admin.UPDATE_COMPLETE".equals(action)) {
            Log.i(TAG, "🔄 Update session reported finished. Replacement handle will restart service.");
            // The MY_PACKAGE_REPLACED receiver handles the actual restart.
            // This is just a hook for future session-specific logic.
            return;
        }

        super.onReceive(context, intent);
    }

    @Override
    public void onEnabled(Context context, Intent intent) {
        super.onEnabled(context, intent);
        Log.i(TAG, "Device Admin Enabled.");
    }

    @Override
    public void onProfileProvisioningComplete(Context context, Intent intent) {
        super.onProfileProvisioningComplete(context, intent);
        Log.i(TAG, "✅ Device Owner Provisioning Complete!");

        DevicePolicyManager dpm = (DevicePolicyManager) context.getSystemService(Context.DEVICE_POLICY_SERVICE);
        ComponentName admin = getComponentName(context);

        // 1. Extract & Save Configuration from Extras
        Bundle extras = intent.getParcelableExtra(DevicePolicyManager.EXTRA_PROVISIONING_ADMIN_EXTRAS_BUNDLE);
        if (extras != null) {
            String customerId = extras.getString("customerId");
            String serverUrl = extras.getString("serverUrl");

            if (customerId != null) {
                SharedPreferences prefs = context.getSharedPreferences("LockPrefs", Context.MODE_PRIVATE);
                prefs.edit()
                        .putString("customerId", customerId)
                        .putString("serverUrl", serverUrl)
                        .putBoolean("isProvisioned", true)
                        .apply();
                Log.i(TAG, "✅ Configuration saved: " + customerId + " | " + serverUrl);
            }
        }

        // 2. Enable Kiosk & Apply Security Restrictions
        dpm.setLockTaskPackages(admin, new String[] { context.getPackageName() });
        applySecurityRestrictions(context, dpm, admin);
        Log.i(TAG, "✅ Security restrictions and kiosk packages configured");

        // 🛡️ AUTO-GRANT PERMISSIONS 🛡️
        PermissionManager.grantAllPermissions(context);
        Log.i(TAG, "✅ Runtime permissions auto-granted");

        // 3. Start LockEnforcementService (triggers first heartbeat)
        Intent serviceIntent = new Intent(context, LockEnforcementService.class);
        serviceIntent.putExtra("immediateSync", true);
        if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.O) {
            context.startForegroundService(serviceIntent);
        } else {
            context.startService(serviceIntent);
        }
        Log.i(TAG, "✅ LockEnforcementService started for sync");
    }

    private void applySecurityRestrictions(Context context, DevicePolicyManager dpm, ComponentName admin) {
        try {
            UserManager um = (UserManager) context.getSystemService(Context.USER_SERVICE);

            // Prevent factory reset, safe mode, app uninstalls, and adding users
            String[] restrictions = {
                    UserManager.DISALLOW_FACTORY_RESET,
                    UserManager.DISALLOW_SAFE_BOOT,
                    UserManager.DISALLOW_UNINSTALL_APPS,
                    UserManager.DISALLOW_ADD_USER
            };

            for (String restriction : restrictions) {
                dpm.addUserRestriction(admin, restriction);
            }

            // Block this specific app from being uninstalled
            if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.LOLLIPOP) {
                dpm.setUninstallBlocked(admin, context.getPackageName(), true);
            }

            Log.i(TAG, "✅ All security restrictions applied");
        } catch (Exception e) {
            Log.e(TAG, "Failed to apply restrictions", e);
        }
    }

    @Override
    public void onPasswordFailed(Context context, Intent intent) {
        super.onPasswordFailed(context, intent);
        Log.w(TAG, "🚨 ALERT: Password/PIN entry failed!");

        // Report to LockEnforcementService to trigger immediate security event
        Intent serviceIntent = new Intent(context, LockEnforcementService.class);
        serviceIntent.putExtra("immediateSync", true);
        serviceIntent.putExtra("tamperEvent", "UNLOCK_FAILED");
        if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.O) {
            context.startForegroundService(serviceIntent);
        } else {
            context.startService(serviceIntent);
        }
    }

    public static android.content.ComponentName getComponentName(Context context) {
        return new android.content.ComponentName(context.getApplicationContext(), AdminReceiver.class);
    }
}
