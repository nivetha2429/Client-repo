package com.securefinance.emilock.admin;

import android.app.Activity;
import android.app.admin.DevicePolicyManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Bundle;
import android.util.Log;
import android.view.KeyEvent;
import android.view.WindowManager;
import android.widget.Button;
import android.widget.TextView;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;

/**
 * MainActivity - Kiosk Launcher
 * 
 * This activity serves as the device's HOME launcher after Device Owner
 * provisioning.
 * It integrates with LockEnforcementService to show lock screen when device is
 * locked.
 */
public class MainActivity extends Activity {
    private static final String TAG = "MainActivity";
    private DevicePolicyManager dpm;
    private ComponentName adminComponent;
    private SharedPreferences prefs;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        dpm = (DevicePolicyManager) getSystemService(Context.DEVICE_POLICY_SERVICE);
        adminComponent = new ComponentName(this, AdminReceiver.class);
        prefs = getSharedPreferences("LockPrefs", Context.MODE_PRIVATE);

        // Block screenshots/recordings
        getWindow().addFlags(android.view.WindowManager.LayoutParams.FLAG_SECURE);

        // Setup full-screen
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_FULLSCREEN);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);

        Log.i(TAG, "MainActivity started");

        // Check lock status and show appropriate UI
        checkLockStatus();

        // Start LockEnforcementService if not running
        Intent serviceIntent = new Intent(this, LockEnforcementService.class);
        startService(serviceIntent);
    }

    private void checkLockStatus() {
        boolean isProvisioned = prefs.getBoolean("isProvisioned", false);
        if (!isProvisioned) {
            Log.w(TAG, "Device not provisioned. Redirecting to setup.");
            Intent setupIntent = new Intent(this, SetupActivity.class);
            setupIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TASK);
            startActivity(setupIntent);
            finish();
            return;
        }

        boolean isLocked = prefs.getBoolean("DEVICE_LOCKED", false);

        if (isLocked) {
            // Launch lock screen ON TOP (don't finish MainActivity)
            // This prevents escape via back button or task switcher
            Intent lockIntent = new Intent(this, LockActivity.class);
            lockIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK
                    | Intent.FLAG_ACTIVITY_CLEAR_TOP
                    | Intent.FLAG_ACTIVITY_NO_ANIMATION);
            startActivity(lockIntent);
            // DO NOT call finish() - keep MainActivity alive in background
            Log.i(TAG, "Lock screen launched (MainActivity kept alive)");
        } else {
            // Show minimal home screen
            createHomeUI();
        }
    }

    private void createHomeUI() {
        // Create simple info screen UI
        android.widget.LinearLayout root = new android.widget.LinearLayout(this);
        root.setOrientation(android.widget.LinearLayout.VERTICAL);
        root.setGravity(android.view.Gravity.CENTER);
        root.setBackgroundColor(android.graphics.Color.parseColor("#020617")); // Slate-950
        root.setPadding(80, 80, 80, 80);

        // 1. App Icon / Header
        android.widget.ImageView icon = new android.widget.ImageView(this);
        icon.setImageResource(android.R.drawable.ic_lock_lock);
        icon.setColorFilter(android.graphics.Color.parseColor("#10B981"));
        android.widget.LinearLayout.LayoutParams iconParams = new android.widget.LinearLayout.LayoutParams(220, 220);
        iconParams.bottomMargin = 40;
        root.addView(icon, iconParams);

        // 2. Title
        android.widget.TextView title = new android.widget.TextView(this);
        title.setText("EMI Pro - Protected");
        title.setTextColor(android.graphics.Color.WHITE);
        title.setTextSize(26);
        title.setTypeface(null, android.graphics.Typeface.BOLD);
        title.setGravity(android.view.Gravity.CENTER);
        android.widget.LinearLayout.LayoutParams titleParams = new android.widget.LinearLayout.LayoutParams(
                android.widget.LinearLayout.LayoutParams.MATCH_PARENT,
                android.widget.LinearLayout.LayoutParams.WRAP_CONTENT);
        titleParams.bottomMargin = 20;
        root.addView(title, titleParams);

        // 3. Status Badge
        TextView status = new TextView(this);
        status.setText("DEVICE IS SECURE");
        status.setTextColor(android.graphics.Color.parseColor("#10B981"));
        status.setTextSize(12);
        status.setTypeface(null, android.graphics.Typeface.BOLD);
        status.setGravity(android.view.Gravity.CENTER);
        android.graphics.drawable.GradientDrawable badge = new android.graphics.drawable.GradientDrawable();
        badge.setCornerRadius(100);
        badge.setColor(android.graphics.Color.parseColor("#064e3b"));
        status.setBackground(badge);
        status.setPadding(40, 10, 40, 10);
        android.widget.LinearLayout.LayoutParams badgeParams = new android.widget.LinearLayout.LayoutParams(
                android.widget.LinearLayout.LayoutParams.WRAP_CONTENT,
                android.widget.LinearLayout.LayoutParams.WRAP_CONTENT);
        badgeParams.bottomMargin = 80;
        root.addView(status, badgeParams);

        // 4. System Info Card
        android.widget.LinearLayout card = new android.widget.LinearLayout(this);
        card.setOrientation(android.widget.LinearLayout.VERTICAL);
        android.graphics.drawable.GradientDrawable cardBg = new android.graphics.drawable.GradientDrawable();
        cardBg.setCornerRadius(32);
        cardBg.setColor(android.graphics.Color.parseColor("#0f172a"));
        cardBg.setStroke(2, android.graphics.Color.parseColor("#1e293b"));
        card.setBackground(cardBg);
        card.setPadding(50, 50, 50, 50);
        android.widget.LinearLayout.LayoutParams cardParams = new android.widget.LinearLayout.LayoutParams(
                android.widget.LinearLayout.LayoutParams.MATCH_PARENT,
                android.widget.LinearLayout.LayoutParams.WRAP_CONTENT);
        cardParams.bottomMargin = 80;
        root.addView(card, cardParams);

        TextView sysTitle = new TextView(this);
        sysTitle.setText("SYSTEM INFORMATION");
        sysTitle.setTextColor(android.graphics.Color.parseColor("#64748b"));
        sysTitle.setTextSize(10);
        sysTitle.setGravity(android.view.Gravity.START);
        sysTitle.setAllCaps(true);
        sysTitle.setPadding(0, 0, 0, 20);
        card.addView(sysTitle);

        // Version Info
        String versionName = "Unknown";
        int versionCode = 0;
        try {
            android.content.pm.PackageInfo pInfo = getPackageManager().getPackageInfo(getPackageName(), 0);
            versionName = pInfo.versionName;
            versionCode = pInfo.versionCode;
        } catch (Exception e) {
        }

        addInfoRow(card, "Application Version", "v" + versionName);
        addInfoRow(card, "Internal Build", String.valueOf(versionCode));

        long lastSync = prefs.getLong("LAST_SYNC_TIMESTAMP", 0);
        String syncText = "Never";
        if (lastSync > 0) {
            SimpleDateFormat sdf = new SimpleDateFormat("MMM dd, HH:mm", Locale.getDefault());
            syncText = sdf.format(new Date(lastSync));
        }
        addInfoRow(card, "Last Cloud Sync", syncText);

        // 5. Update Button
        Button updateBtn = new Button(this);
        updateBtn.setText("CHECK FOR SYSTEM UPDATES");
        updateBtn.setTextColor(android.graphics.Color.WHITE);
        android.graphics.drawable.GradientDrawable btnBg = new android.graphics.drawable.GradientDrawable();
        btnBg.setCornerRadius(24);
        btnBg.setColor(android.graphics.Color.parseColor("#334155")); // Slate-700
        updateBtn.setBackground(btnBg);
        updateBtn.setPadding(40, 40, 40, 40);
        updateBtn.setAllCaps(true);
        updateBtn.setTypeface(null, android.graphics.Typeface.BOLD);
        updateBtn.setOnClickListener(v -> {
            updateBtn.setText("CHECKING...");
            updateBtn.setEnabled(false);
            Intent syncIntent = new Intent(this, LockEnforcementService.class);
            syncIntent.putExtra("immediateSync", true);
            startService(syncIntent);

            new android.os.Handler(android.os.Looper.getMainLooper()).postDelayed(() -> {
                updateBtn.setText("CHECK FOR SYSTEM UPDATES");
                updateBtn.setEnabled(true);
                // Removed hardcoded "Up to date" message. The service will show
                // "Downloading..." if found.
                android.widget.Toast.makeText(this, "Check complete.", android.widget.Toast.LENGTH_SHORT).show();
            }, 3000);
        });
        root.addView(updateBtn, new android.widget.LinearLayout.LayoutParams(
                android.widget.LinearLayout.LayoutParams.MATCH_PARENT,
                android.widget.LinearLayout.LayoutParams.WRAP_CONTENT));

        setContentView(root);
    }

    private void addInfoRow(android.widget.LinearLayout parent, String label, String value) {
        android.widget.LinearLayout row = new android.widget.LinearLayout(this);
        row.setOrientation(android.widget.LinearLayout.HORIZONTAL);
        row.setPadding(0, 15, 0, 15);

        TextView lbl = new TextView(this);
        lbl.setText(label);
        lbl.setTextColor(android.graphics.Color.parseColor("#94a3b8"));
        lbl.setTextSize(14);
        lbl.setLayoutParams(new android.widget.LinearLayout.LayoutParams(0,
                android.widget.LinearLayout.LayoutParams.WRAP_CONTENT, 1f));

        TextView val = new TextView(this);
        val.setText(value);
        val.setTextColor(android.graphics.Color.WHITE);
        val.setTextSize(14);
        val.setTypeface(null, android.graphics.Typeface.BOLD);
        val.setGravity(android.view.Gravity.END);
        val.setLayoutParams(new android.widget.LinearLayout.LayoutParams(0,
                android.widget.LinearLayout.LayoutParams.WRAP_CONTENT, 1f));

        row.addView(lbl);
        row.addView(val);
        parent.addView(row);
    }

    @Override
    protected void onResume() {
        super.onResume();

        // Check lock status to decide if we should STAY in MainActivity or launch
        // LockActivity
        checkLockStatus();
    }

    @Override
    public boolean dispatchKeyEvent(KeyEvent event) {
        // Block all keys except volume
        int keyCode = event.getKeyCode();

        if (keyCode == KeyEvent.KEYCODE_VOLUME_DOWN ||
                keyCode == KeyEvent.KEYCODE_VOLUME_UP) {
            return super.dispatchKeyEvent(event);
        }

        // Block everything else
        return true;
    }

    @Override
    public void onBackPressed() {
        // Block back button
        Log.w(TAG, "Back button blocked");
    }

    private boolean isInLockTask() {
        android.app.ActivityManager am = (android.app.ActivityManager) getSystemService(Context.ACTIVITY_SERVICE);
        if (am != null) {
            int lockTaskMode = am.getLockTaskModeState();
            return lockTaskMode != android.app.ActivityManager.LOCK_TASK_MODE_NONE;
        }
        return false;
    }
}
