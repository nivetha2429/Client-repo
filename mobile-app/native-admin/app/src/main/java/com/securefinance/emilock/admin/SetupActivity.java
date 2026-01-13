package com.securefinance.emilock.admin;

import android.app.admin.DevicePolicyManager;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.os.Bundle;
import android.provider.Settings;
import android.util.Log;
import android.widget.Button;
import android.widget.EditText;
import android.widget.TextView;
import android.widget.Toast;
import androidx.activity.result.ActivityResultLauncher;
import androidx.appcompat.app.AppCompatActivity;
import com.journeyapps.barcodescanner.ScanContract;
import com.journeyapps.barcodescanner.ScanOptions;
import org.json.JSONObject;
import okhttp3.Call;
import okhttp3.Callback;
import okhttp3.OkHttpClient;
import okhttp3.Request;
import okhttp3.Response;
import okhttp3.ResponseBody;
import java.io.IOException;
import android.os.Handler;
import android.os.Looper;
import android.view.View;

public class SetupActivity extends AppCompatActivity {

    private static final String TAG = "SetupActivity";
    // Internal State (No manual input)
    private String pendingCustomerId = "";
    private String pendingServerUrl = "https://emi-pro-app.fly.dev";
    
    private TextView statusText;
    
    // Verification UI
    private android.widget.LinearLayout verificationLayout;
    private TextView verificationDetailsText;
    private Button confirmButton;
    private Button activateAdminBtn;
    private Button overlayBtn;
    private Button finishBtn;

    private final OkHttpClient client = new OkHttpClient();
    private final Handler mainHandler = new Handler(Looper.getMainLooper());

    private final ActivityResultLauncher<ScanOptions> barcodeLauncher = registerForActivityResult(
            new ScanContract(),
            result -> {
                if (result.getContents() == null) {
                    Toast.makeText(this, "Scan Cancelled", Toast.LENGTH_SHORT).show();
                } else {
                    handleScanResult(result.getContents());
                }
            });

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        // Setup UI
        android.widget.LinearLayout root = new android.widget.LinearLayout(this);
        root.setOrientation(android.widget.LinearLayout.VERTICAL);
        root.setGravity(android.view.Gravity.CENTER_HORIZONTAL);
        root.setPadding(60, 100, 60, 60);
        root.setBackgroundColor(android.graphics.Color.WHITE);

        TextView title = new TextView(this);
        title.setText("EMI Pro Setup");
        title.setTextSize(28);
        title.setTypeface(null, android.graphics.Typeface.BOLD);
        title.setTextColor(android.graphics.Color.BLACK);
        title.setGravity(android.view.Gravity.CENTER);
        title.setPadding(0, 0, 0, 80);
        root.addView(title);

        Button scanQrBtn = new Button(this);
        scanQrBtn.setText("📷  SCAN DASHBOARD QR");
        scanQrBtn.setTextSize(18);
        scanQrBtn.setBackgroundColor(android.graphics.Color.parseColor("#3B82F6"));
        scanQrBtn.setTextColor(android.graphics.Color.WHITE);
        scanQrBtn.setPadding(40, 30, 40, 30);
        scanQrBtn.setOnClickListener(v -> startQRScan());
        
        android.widget.LinearLayout.LayoutParams scanParams = new android.widget.LinearLayout.LayoutParams(
                android.widget.LinearLayout.LayoutParams.MATCH_PARENT,
                android.widget.LinearLayout.LayoutParams.WRAP_CONTENT);
        scanParams.bottomMargin = 50;
        root.addView(scanQrBtn, scanParams);

        statusText = new TextView(this);
        statusText.setGravity(android.view.Gravity.CENTER);
        statusText.setPadding(0, 20, 0, 40);
        root.addView(statusText);

        // Verification UI Panel (Initially Hidden)
        verificationLayout = new android.widget.LinearLayout(this);
        verificationLayout.setOrientation(android.widget.LinearLayout.VERTICAL);
        verificationLayout.setVisibility(View.GONE);
        verificationLayout.setPadding(40, 40, 40, 40);
        verificationLayout.setBackgroundColor(android.graphics.Color.parseColor("#FEF3C7")); // Light yellow
        
        verificationDetailsText = new TextView(this);
        verificationDetailsText.setTextSize(16);
        verificationDetailsText.setTextColor(android.graphics.Color.BLACK);
        verificationDetailsText.setPadding(0, 0, 0, 30);
        verificationLayout.addView(verificationDetailsText);

        confirmButton = new Button(this);
        confirmButton.setText("✅ Confirm & Proceed");
        confirmButton.setBackgroundColor(android.graphics.Color.parseColor("#059669"));
        confirmButton.setTextColor(android.graphics.Color.WHITE);
        confirmButton.setOnClickListener(v -> confirmVerification());
        verificationLayout.addView(confirmButton);
        
        root.addView(verificationLayout);

        activateAdminBtn = new Button(this);
        activateAdminBtn.setText("1. Activate Device Admin");
        activateAdminBtn.setEnabled(false); // Disabled until verified
        activateAdminBtn.setOnClickListener(v -> {
            Intent intent = new Intent(DevicePolicyManager.ACTION_ADD_DEVICE_ADMIN);
            intent.putExtra(DevicePolicyManager.EXTRA_DEVICE_ADMIN, AdminReceiver.getComponentName(this));
            intent.putExtra(DevicePolicyManager.EXTRA_ADD_EXPLANATION, "Required for EMI Lock enforcement");
            startActivity(intent);
        });
        root.addView(activateAdminBtn);

        overlayBtn = new Button(this);
        overlayBtn.setText("2. Allow Draw Over Apps");
        overlayBtn.setEnabled(false); // Disabled until verified
        overlayBtn.setOnClickListener(v -> {
            if (!Settings.canDrawOverlays(this)) {
                Intent intent = new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
                        Uri.parse("package:" + getPackageName()));
                startActivity(intent);
            } else {
                Toast.makeText(this, "Permission already granted", Toast.LENGTH_SHORT).show();
            }
        });
        root.addView(overlayBtn);

        finishBtn = new Button(this);
        finishBtn.setText("3. COMPLETE SETUP");
        finishBtn.setBackgroundColor(android.graphics.Color.GRAY); // Gray until ready
        finishBtn.setTextColor(android.graphics.Color.WHITE);
        finishBtn.setEnabled(false); // Disabled until verified
        finishBtn.setOnClickListener(v -> completeSetup());
        root.addView(finishBtn);

        setContentView(root);
        checkPermissions();
    }

    @Override
    protected void onResume() {
        super.onResume();
        checkPermissions();
    }

    private void checkPermissions() {
        DevicePolicyManager dpm = (DevicePolicyManager) getSystemService(Context.DEVICE_POLICY_SERVICE);
        boolean isAdmin = dpm.isAdminActive(AdminReceiver.getComponentName(this));
        boolean isOverlay = Settings.canDrawOverlays(this);

        StringBuilder status = new StringBuilder("Status:\n");
        status.append("Device Admin: ").append(isAdmin ? "✅ ACTIVE" : "❌ INACTIVE").append("\n");
        status.append("Overlay Permission: ").append(isOverlay ? "✅ GRANTED" : "❌ MISSING").append("\n");

        statusText.setText(status.toString());
        statusText.setTextColor(
                isAdmin && isOverlay ? android.graphics.Color.parseColor("#059669") : android.graphics.Color.RED);
    }

    private void completeSetup() {
        if (pendingCustomerId.isEmpty()) {
            Toast.makeText(this, "Error: No Customer ID found. Scan QR again.", Toast.LENGTH_SHORT).show();
            return;
        }

        // Save Config
        SharedPreferences.Editor editor = getSharedPreferences("LockPrefs", MODE_PRIVATE).edit();
        editor.putString("customerId", pendingCustomerId);
        editor.putString("serverUrl", pendingServerUrl);
        editor.putBoolean("isProvisioned", true);
        editor.apply();

        // Start Service
        Intent serviceIntent = new Intent(this, LockEnforcementService.class);
        startForegroundService(serviceIntent);

        // Hide App Icon (make it behave like a background system app)
        // getPackageManager().setComponentEnabledSetting(
        // getComponentName(),
        // PackageManager.COMPONENT_ENABLED_STATE_DISABLED,
        // PackageManager.DONT_KILL_APP);

        // Report Provisioning Complete to Backend
        reportProvisioningComplete();

        Toast.makeText(this, "Setup Complete. Launching Service...", Toast.LENGTH_LONG).show();
        finish();
    }

    private void reportProvisioningComplete() {
        if (pendingCustomerId.isEmpty()) return;

        String url = pendingServerUrl + "/api/provisioning/status/" + pendingCustomerId;
        try {
            JSONObject json = new JSONObject();
            json.put("stage", "PROVISIONING_COMPLETE");
            json.put("status", "success");
            json.put("message", "Manual setup completed via Admin App");

            okhttp3.RequestBody body = okhttp3.RequestBody.create(
                    json.toString(),
                    okhttp3.MediaType.parse("application/json; charset=utf-8"));

            Request request = new Request.Builder()
                    .url(url)
                    .post(body)
                    .build();

            // Fire and forget (Service will handle heartbeats anyway)
            client.newCall(request).enqueue(new Callback() {
                @Override
                public void onFailure(Call call, IOException e) {
                    Log.e(TAG, "Failed to report provisioning complete: " + e.getMessage());
                }

                @Override
                public void onResponse(Call call, Response response) {
                    Log.i(TAG, "Provisioning Complete reported: " + response.code());
                    response.close();
                }
            });
        } catch (Exception e) {
            Log.e(TAG, "Error reporting provisioning", e);
        }
    }

    private void startQRScan() {
        ScanOptions options = new ScanOptions();
        options.setDesiredBarcodeFormats(ScanOptions.QR_CODE);
        options.setPrompt("Align QR code from dashboard within the frame");
        options.setCameraId(0);
        options.setBeepEnabled(true);
        options.setBarcodeImageEnabled(true);
        options.setOrientationLocked(false);
        barcodeLauncher.launch(options);
    }

    private void handleScanResult(String rawValue) {
        try {
            JSONObject json = new JSONObject(rawValue);
            
            // 1. Try Top-Level (Simple V2 QR)
            String cid = json.optString("customerId", "");
            String url = json.optString("serverUrl", "");

            // 2. Try Nested Bundle (Factory Reset Provisioning QR)
            if (cid.isEmpty()) {
                JSONObject extras = json.optJSONObject("android.app.extra.PROVISIONING_ADMIN_EXTRAS_BUNDLE");
                if (extras != null) {
                    cid = extras.optString("customerId", "");
                    url = extras.optString("serverUrl", "");
                }
            }

            if (cid.isEmpty()) {
                Toast.makeText(this, "Invalid QR: Missing Customer ID", Toast.LENGTH_SHORT).show();
                return;
            }

            // Update Internal State
            pendingCustomerId = cid;
            if (!url.isEmpty()) {
                pendingServerUrl = url;
            }

            Toast.makeText(this, "✅ QR Scanned. Verifying...", Toast.LENGTH_SHORT).show();
            verifyCustomer(pendingCustomerId); // Auto-trigger verification

        } catch (Exception e) {
            Log.e(TAG, "Failed to parse QR code: " + rawValue);
            Toast.makeText(this, "Invalid QR Code format", Toast.LENGTH_SHORT).show();
        }
    }

    private void verifyCustomer(String customerId) {
        if (pendingServerUrl.isEmpty()) return;

        // Show loading state
        mainHandler.post(() -> {
            verificationLayout.setVisibility(View.VISIBLE);
            verificationDetailsText.setText("Verifying Customer...");
            confirmButton.setEnabled(false);
            
            // Disable permissions
            activateAdminBtn.setEnabled(false);
            overlayBtn.setEnabled(false);
            finishBtn.setEnabled(false);
        });

        String url = pendingServerUrl + "/api/customers/" + customerId;
        Request request = new Request.Builder().url(url).build();

        client.newCall(request).enqueue(new Callback() {
            @Override
            public void onFailure(Call call, IOException e) {
                mainHandler.post(() -> {
                    verificationDetailsText.setText("Error: " + e.getMessage());
                    Toast.makeText(SetupActivity.this, "Verification Failed", Toast.LENGTH_SHORT).show();
                });
            }

            @Override
            public void onResponse(Call call, Response response) throws IOException {
                if (!response.isSuccessful()) {
                    mainHandler.post(() -> {
                        verificationDetailsText.setText("Customer Not Found (Code " + response.code() + ")");
                    });
                    return;
                }

                try (ResponseBody body = response.body()) {
                    String jsonStr = body.string();
                    JSONObject json = new JSONObject(jsonStr);
                    String name = json.optString("name", "Unknown");
                    String phone = json.optString("phone", "Unknown");
                    
                    // Expanded Details
                    String emiAmount = json.optString("emiAmount", "N/A");
                    String address = json.optString("address", "");
                    String city = json.optString("city", "");
                    String state = json.optString("state", "");
                    String fullAddress = (city + ", " + state + " " + address).trim();
                    if (fullAddress.equals(",")) fullAddress = "N/A";
                    
                    String imei = json.optString("imei1", json.optString("imei2", "N/A"));

                    String finalMsg = String.format(
                        "👤 Name: %s\n" +
                        "📱 Mobile: %s\n" +
                        "💰 EMI Amount: %s\n" +
                        "📍 Loc: %s\n" +
                        "📟 IMEI: %s\n\n" +
                        "Please confirm these details match the customer.",
                        name, phone, emiAmount, fullAddress, imei
                    );

                    mainHandler.post(() -> {
                        verificationDetailsText.setText(finalMsg);
                        confirmButton.setEnabled(true);
                        
                        // No EditText to highlight anymore
                    });
                } catch (Exception e) {
                    mainHandler.post(() -> verificationDetailsText.setText("Error parsing details"));
                }
            }
        });
    }

    private void confirmVerification() {
        verificationLayout.setVisibility(View.GONE);
        
        // Enable setup buttons
        activateAdminBtn.setEnabled(true);
        overlayBtn.setEnabled(true);
        finishBtn.setEnabled(true);
        finishBtn.setBackgroundColor(android.graphics.Color.parseColor("#059669")); // Active Green

        Toast.makeText(this, "✅ Details Confirmed! Proceed with permissions.", Toast.LENGTH_LONG).show();
        checkPermissions();
    }
}
