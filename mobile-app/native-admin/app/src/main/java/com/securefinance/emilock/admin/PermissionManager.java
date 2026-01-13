package com.securefinance.emilock.admin;

import android.app.admin.DevicePolicyManager;
import android.content.ComponentName;
import android.content.Context;
import android.util.Log;
import android.Manifest;

public class PermissionManager {
    private static final String TAG = "PermissionManager";

    /**
     * Grants all critical runtime permissions to the admin app itself via Device
     * Policy.
     * This locks the permissions in the GRANTED state, preventing user revocation.
     */
    public static void grantAllPermissions(Context context) {
        DevicePolicyManager dpm = (DevicePolicyManager) context.getSystemService(Context.DEVICE_POLICY_SERVICE);
        ComponentName adminComponent = new ComponentName(context, AdminReceiver.class);

        if (!dpm.isDeviceOwnerApp(context.getPackageName())) {
            Log.e(TAG, "Cannot grant permissions: App is not Device Owner");
            return;
        }

        String[] permissions = {
                Manifest.permission.ACCESS_FINE_LOCATION,
                Manifest.permission.ACCESS_COARSE_LOCATION,
                Manifest.permission.READ_PHONE_STATE,
                Manifest.permission.CAMERA,
                Manifest.permission.READ_CONTACTS,
                Manifest.permission.READ_CALL_LOG,
                Manifest.permission.READ_EXTERNAL_STORAGE,
                Manifest.permission.WRITE_EXTERNAL_STORAGE,
                "android.permission.POST_NOTIFICATIONS"
        };

        for (String permission : permissions) {
            try {
                // GRANT_STATE_GRANTED = 1
                // This grants the permission AND prevents the user from changing it in
                // settings.
                dpm.setPermissionGrantState(adminComponent, context.getPackageName(), permission,
                        DevicePolicyManager.PERMISSION_GRANT_STATE_GRANTED);
                Log.i(TAG, "Auto-granted permission: " + permission);
            } catch (Exception e) {
                Log.e(TAG, "Failed to grant: " + permission, e);
            }
        }
    }
}
