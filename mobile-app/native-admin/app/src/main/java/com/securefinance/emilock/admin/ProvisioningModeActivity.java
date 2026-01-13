package com.securefinance.emilock.admin;

import android.app.Activity;
import android.app.admin.DevicePolicyManager;
import android.content.Intent;
import android.os.Bundle;
import android.util.Log;

/**
 * ProvisioningModeActivity
 * 
 * Required for Android 12+ (API 31+) QR Code Provisioning.
 * This activity is launched during the provisioning flow to allow the admin
 * to select the provisioning mode (fully managed device, work profile, etc.).
 * 
 * For EMI Pro, we always use FULLY_MANAGED_DEVICE mode.
 */
public class ProvisioningModeActivity extends Activity {
    private static final String TAG = "ProvisioningMode";

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        Log.d(TAG, "ProvisioningModeActivity launched");

        // For Android 12+, we need to declare the provisioning mode
        Intent result = new Intent();

        // Set provisioning mode to FULLY_MANAGED_DEVICE (Device Owner)
        result.putExtra(
                DevicePolicyManager.EXTRA_PROVISIONING_MODE,
                DevicePolicyManager.PROVISIONING_MODE_FULLY_MANAGED_DEVICE);

        Log.d(TAG, "Setting provisioning mode: FULLY_MANAGED_DEVICE");

        setResult(RESULT_OK, result);
        finish();
    }
}
