package com.securefinance.emilock.admin;

import android.app.Activity;
import android.app.admin.DevicePolicyManager;
import android.content.ComponentName;
import android.content.Intent;
import android.os.Bundle;
import android.util.Log;

/**
 * AdminPolicyComplianceActivity
 * 
 * Required for Android 12+ (API 31+) QR Code Provisioning.
 * This activity is launched after provisioning to allow the admin to
 * review and accept device policies.
 * 
 * For EMI Pro, we automatically accept all policies since this is a
 * controlled environment for device financing.
 */
public class AdminPolicyComplianceActivity extends Activity {
    private static final String TAG = "AdminPolicyCompliance";

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        Log.d(TAG, "AdminPolicyComplianceActivity launched");

        try {
            DevicePolicyManager dpm = (DevicePolicyManager) getSystemService(DEVICE_POLICY_SERVICE);
            ComponentName adminComponent = new ComponentName(this, AdminReceiver.class);

            // Check if we're the device owner
            if (dpm.isDeviceOwnerApp(getPackageName())) {
                Log.d(TAG, "Device Owner confirmed - Auto-accepting policies");

                // Set the result to indicate policy compliance
                Intent result = new Intent();
                result.putExtra(
                        DevicePolicyManager.EXTRA_PROVISIONING_ADMIN_EXTRAS_BUNDLE,
                        getIntent().getBundleExtra(DevicePolicyManager.EXTRA_PROVISIONING_ADMIN_EXTRAS_BUNDLE));

                setResult(RESULT_OK, result);

                Log.d(TAG, "Policy compliance accepted");
            } else {
                Log.w(TAG, "Not device owner - cannot accept policies");
                setResult(RESULT_CANCELED);
            }
        } catch (Exception e) {
            Log.e(TAG, "Error in policy compliance", e);
            setResult(RESULT_CANCELED);
        }

        finish();
    }
}
