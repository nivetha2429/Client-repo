package com.securefinance.emilock.admin;

import android.app.Activity;
import android.app.admin.DevicePolicyManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.os.Bundle;
import android.util.Log;
import android.view.KeyEvent;
import android.view.View;
import android.view.WindowManager;
import android.widget.Button;
import android.widget.TextView;

/**
 * LockActivity - OEM-Grade Lock Screen
 * 
 * Legal Compliance:
 * - Displays lender name
 * - Shows customer care number (click-to-call)
 * - Explains lock reason
 * - Shows unlock conditions
 * - Allows emergency calls (112/100/108)
 */
public class LockActivity extends Activity {
    private static final String TAG = "LockActivity";
    private DevicePolicyManager dpm;
    private ComponentName adminComponent;
    private SharedPreferences prefs;

    private android.content.BroadcastReceiver stopLockReceiver = new android.content.BroadcastReceiver() {
        @Override
        public void onReceive(Context context, Intent intent) {
            Log.i(TAG, "STOP_LOCK_TASK broadcast received - finishing");
            dismissAndFinish();
        }
    };

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        // Check if we should finish
        boolean isLocked = prefs.getBoolean("DEVICE_LOCKED", false);
        if (!isLocked) {
            dismissAndFinish();
        }
    }

    private void dismissAndFinish() {
        if (isInLockTask()) {
            try {
                stopLockTask();
            } catch (Exception e) {
                Log.w(TAG, "Failed to stop lock task", e);
            }
        }
        finish();
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        dpm = (DevicePolicyManager) getSystemService(Context.DEVICE_POLICY_SERVICE);
        adminComponent = new ComponentName(this, AdminReceiver.class);
        prefs = getSharedPreferences("LockPrefs", Context.MODE_PRIVATE);

        // Register stop lock receiver
        registerReceiver(stopLockReceiver,
                new android.content.IntentFilter("com.securefinance.emilock.admin.STOP_LOCK_TASK"));

        // Setup full-screen lock UI
        setupLockScreen();

        // Block screenshots/recordings (LEGAL & SECURITY)
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);

        // HARDENING: Detect Safe Mode
        if (getPackageManager().isSafeMode()) {
            Log.e(TAG, "⚠️ SAFE MODE DETECTED - Enforcing hard lock");
            forceHardLock();
        }

        // Create UI
        createLockUI();
    }

    @Override
    protected void onDestroy() {
        super.onDestroy();
        try {
            unregisterReceiver(stopLockReceiver);
        } catch (Exception e) {
            // Ignored if already unregistered
        }
    }

    private void setupLockScreen() {
        // Show on lock screen
        if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.O_MR1) {
            setShowWhenLocked(true);
            setTurnScreenOn(true);
        } else {
            getWindow().addFlags(
                    WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED |
                            WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON |
                            WindowManager.LayoutParams.FLAG_DISMISS_KEYGUARD);
        }

        // Keep screen on
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);

        // Full screen
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_FULLSCREEN);

        // 🚀 CRITICAL: Immersive Sticky Mode (Hides Nav Bar & Status Bar hard)
        // Prevents "sliding" or swiping interruptions
        getWindow().getDecorView().setSystemUiVisibility(
                View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                        | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                        | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                        | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION // hide nav bar
                        | View.SYSTEM_UI_FLAG_FULLSCREEN // hide status bar
                        | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY);
    }

    @Override
    public void onUserLeaveHint() {
        super.onUserLeaveHint();
        Log.w(TAG, "User attempting to leave lock screen - forcing return");
        // Immediately bring back to front
        if (!isFinishing()) {
            Intent intent = new Intent(this, LockActivity.class);
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_REORDER_TO_FRONT);
            startActivity(intent);
        }
    }

    private void createLockUI() {
        // Create root layout (Premium Dark Theme)
        android.widget.LinearLayout root = new android.widget.LinearLayout(this);
        root.setOrientation(android.widget.LinearLayout.VERTICAL);
        root.setGravity(android.view.Gravity.CENTER);
        // Deep Night Background
        root.setBackgroundColor(android.graphics.Color.parseColor("#020617")); // Slate-950
        root.setPadding(80, 80, 80, 80);

        // 1. Status Indicator (Modern Capsule)
        android.widget.LinearLayout statusCapsule = new android.widget.LinearLayout(this);
        statusCapsule.setOrientation(android.widget.LinearLayout.HORIZONTAL);
        statusCapsule.setGravity(android.view.Gravity.CENTER);
        statusCapsule.setPadding(30, 10, 30, 10);
        // Semi-transparent red background
        android.graphics.drawable.GradientDrawable capsuleShape = new android.graphics.drawable.GradientDrawable();
        capsuleShape.setCornerRadius(100);
        capsuleShape.setColor(android.graphics.Color.parseColor("#450a0a")); // Red-950
        statusCapsule.setBackground(capsuleShape);

        TextView statusDot = new TextView(this);
        statusDot.setText("● ");
        statusDot.setTextColor(android.graphics.Color.parseColor("#ef4444")); // Red-500
        statusDot.setTextSize(12);
        statusCapsule.addView(statusDot);

        String lockTitle = prefs.getString("LOCK_TITLE", "LOCK SYSTEM ACTIVE");
        String lang = prefs.getString("POLICY_LOCK_LANGUAGE", "EN");

        // Language mapping for Title (Optional refinement)
        if ("TA".equals(lang) && "LOCK SYSTEM ACTIVE".equals(lockTitle))
            lockTitle = "பூட்டு செயலில் உள்ளது";
        if ("HI".equals(lang) && "LOCK SYSTEM ACTIVE".equals(lockTitle))
            lockTitle = "लॉक सिस्टम सक्रिय";

        TextView statusText = new TextView(this);
        statusText.setText(lockTitle.toUpperCase());
        statusText.setTextColor(android.graphics.Color.parseColor("#f87171")); // Red-400
        statusText.setTextSize(12);
        statusText.setTypeface(null, android.graphics.Typeface.BOLD);
        statusCapsule.addView(statusText);

        // --- HIDDEN GESTURE: 5 Taps to Unlock Admin ---
        statusCapsule.setOnClickListener(new android.view.View.OnClickListener() {
            private int taps = 0;
            private long lastTapTime = 0;

            @Override
            public void onClick(android.view.View v) {
                long now = System.currentTimeMillis();
                if (now - lastTapTime < 500) { // 500ms between taps
                    taps++;
                } else {
                    taps = 1;
                }
                lastTapTime = now;

                if (taps >= 5) {
                    taps = 0;
                    android.util.Log.i(TAG, "🕵️ Hidden gesture triggered!");
                    android.content.Intent authIntent = new android.content.Intent(LockActivity.this,
                            AdminAuthActivity.class);
                    authIntent.addFlags(android.content.Intent.FLAG_ACTIVITY_NEW_TASK);
                    startActivity(authIntent);
                }
            }
        });

        android.widget.LinearLayout.LayoutParams capsuleParams = new android.widget.LinearLayout.LayoutParams(
                android.widget.LinearLayout.LayoutParams.WRAP_CONTENT,
                android.widget.LinearLayout.LayoutParams.WRAP_CONTENT);
        capsuleParams.bottomMargin = 80;
        root.addView(statusCapsule, capsuleParams);

        // 2. Alert Illustration / Icon
        android.widget.ImageView icon = new android.widget.ImageView(this);
        icon.setImageResource(android.R.drawable.ic_lock_power_off);
        icon.setColorFilter(android.graphics.Color.WHITE);
        android.graphics.drawable.GradientDrawable iconBg = new android.graphics.drawable.GradientDrawable();
        iconBg.setShape(android.graphics.drawable.GradientDrawable.OVAL);
        iconBg.setColor(android.graphics.Color.parseColor("#ef4444")); // Red-500
        icon.setBackground(iconBg);
        icon.setPadding(40, 40, 40, 40);
        android.widget.LinearLayout.LayoutParams iconParams = new android.widget.LinearLayout.LayoutParams(220, 220);
        iconParams.bottomMargin = 60;
        root.addView(icon, iconParams);

        // 3. Main Message
        String lockMessage = prefs.getString("LOCK_MESSAGE", "Payment Overdue");
        TextView alertMsg = new TextView(this);
        alertMsg.setText(lockMessage.toUpperCase());
        alertMsg.setTextColor(android.graphics.Color.WHITE);
        alertMsg.setTextSize(28);
        alertMsg.setTypeface(null, android.graphics.Typeface.BOLD);
        alertMsg.setGravity(android.view.Gravity.CENTER);
        android.widget.LinearLayout.LayoutParams alertParams = new android.widget.LinearLayout.LayoutParams(
                android.widget.LinearLayout.LayoutParams.MATCH_PARENT,
                android.widget.LinearLayout.LayoutParams.WRAP_CONTENT);
        alertParams.bottomMargin = 20;
        root.addView(alertMsg, alertParams);

        TextView subMsg = new TextView(this);
        String subText = "Please complete your payment to restore full access.";
        if ("TA".equals(lang))
            subText = "அணுகலை மீட்டெடுக்க உங்கள் கட்டணத்தைச் செலுத்தவும்.";
        if ("HI".equals(lang))
            subText = "पहुँच बहाल करने के लिए कृपया अपना भुगतान पूरा करें।";

        subMsg.setText(subText);
        subMsg.setTextColor(android.graphics.Color.parseColor("#94a3b8")); // Slate-400
        subMsg.setTextSize(14);
        subMsg.setGravity(android.view.Gravity.CENTER);
        android.widget.LinearLayout.LayoutParams subParams = new android.widget.LinearLayout.LayoutParams(
                android.widget.LinearLayout.LayoutParams.MATCH_PARENT,
                android.widget.LinearLayout.LayoutParams.WRAP_CONTENT);
        subParams.bottomMargin = 80;
        root.addView(subMsg, subParams);

        // 4. Info Card (Premium Glassmorphism Style)
        android.widget.LinearLayout card = new android.widget.LinearLayout(this);
        card.setOrientation(android.widget.LinearLayout.VERTICAL);
        android.graphics.drawable.GradientDrawable cardBg = new android.graphics.drawable.GradientDrawable();
        cardBg.setCornerRadius(32);
        cardBg.setColor(android.graphics.Color.parseColor("#0f172a")); // Slate-900
        cardBg.setStroke(2, android.graphics.Color.parseColor("#1e293b")); // Slate-800
        card.setBackground(cardBg);
        card.setPadding(50, 50, 50, 50);
        android.widget.LinearLayout.LayoutParams cardParams = new android.widget.LinearLayout.LayoutParams(
                android.widget.LinearLayout.LayoutParams.MATCH_PARENT,
                android.widget.LinearLayout.LayoutParams.WRAP_CONTENT);
        cardParams.bottomMargin = 80;
        root.addView(card, cardParams);

        // Card Details
        addDetailRow(card, "CUSTOMER", prefs.getString("CUSTOMER_NAME", "Valued Customer"));
        addDetailRow(card, "LOAN ID", prefs.getString("LOAN_ID", "EMI-WAITING"));
        addDetailRow(card, "AMOUNT DUE", "₹" + prefs.getString("DUE_AMOUNT", "Pending"));
        addDetailRow(card, "FINANCE BY", prefs.getString("LENDER_NAME", "SecurePro"));

        // 5. Primary Action Button
        String supportPhone = prefs.getString("SUPPORT_PHONE", "8668054205");
        Button supportBtn = new Button(this);
        supportBtn.setText("CONTACT SUPPORT");
        supportBtn.setTextColor(android.graphics.Color.WHITE);
        android.graphics.drawable.GradientDrawable btnBg = new android.graphics.drawable.GradientDrawable();
        btnBg.setCornerRadius(24);
        btnBg.setColor(android.graphics.Color.parseColor("#2563eb")); // Blue-600
        supportBtn.setBackground(btnBg);
        supportBtn.setPadding(40, 40, 40, 40);
        supportBtn.setAllCaps(true);
        supportBtn.setTypeface(null, android.graphics.Typeface.BOLD);
        supportBtn.setOnClickListener(v -> {
            Intent intent = new Intent(Intent.ACTION_DIAL);
            intent.setData(Uri.parse("tel:" + supportPhone));
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            startActivity(intent);
        });
        android.widget.LinearLayout.LayoutParams btnParams = new android.widget.LinearLayout.LayoutParams(
                android.widget.LinearLayout.LayoutParams.MATCH_PARENT,
                android.widget.LinearLayout.LayoutParams.WRAP_CONTENT);
        btnParams.bottomMargin = 30;
        root.addView(supportBtn, btnParams);

        // 5.5. Pay EMI Button (UPI Intent)
        Button payBtn = new Button(this);
        payBtn.setText("PAY EMI NOW");
        payBtn.setTextColor(android.graphics.Color.WHITE);
        android.graphics.drawable.GradientDrawable payBtnBg = new android.graphics.drawable.GradientDrawable();
        payBtnBg.setCornerRadius(24);
        payBtnBg.setColor(android.graphics.Color.parseColor("#16a34a")); // Green-600
        payBtn.setBackground(payBtnBg);
        payBtn.setPadding(40, 40, 40, 40);
        payBtn.setAllCaps(true);
        payBtn.setTypeface(null, android.graphics.Typeface.BOLD);
        payBtn.setOnClickListener(v -> {
            // Launch generic UPI intent
            Uri uri = Uri.parse("upi://pay");
            Intent intent = new Intent(Intent.ACTION_VIEW, uri);
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            try {
                startActivity(intent);
            } catch (Exception e) {
                android.widget.Toast.makeText(this, "No Payment App Found", android.widget.Toast.LENGTH_SHORT).show();
            }
        });
        android.widget.LinearLayout.LayoutParams payParams = new android.widget.LinearLayout.LayoutParams(
                android.widget.LinearLayout.LayoutParams.MATCH_PARENT,
                android.widget.LinearLayout.LayoutParams.WRAP_CONTENT);
        payParams.bottomMargin = 30;
        root.addView(payBtn, payParams);

        // 6. Secondary / Utility Actions
        android.widget.LinearLayout footer = new android.widget.LinearLayout(this);
        footer.setOrientation(android.widget.LinearLayout.HORIZONTAL);
        footer.setGravity(android.view.Gravity.CENTER);

        TextView syncAction = new TextView(this);
        syncAction.setText("RETRY SYNC");
        syncAction.setTextColor(android.graphics.Color.parseColor("#64748b")); // Slate-500
        syncAction.setTextSize(12);
        syncAction.setPadding(30, 20, 30, 20);
        syncAction.setOnClickListener(v -> {
            syncAction.setText("SYNCING...");
            Intent syncIntent = new Intent(this, LockEnforcementService.class);
            syncIntent.putExtra("immediateSync", true);
            startService(syncIntent);
            new android.os.Handler(android.os.Looper.getMainLooper()).postDelayed(() -> {
                syncAction.setText("RETRY SYNC");
            }, 3000);
        });
        footer.addView(syncAction);

        TextView pipe = new TextView(this);
        pipe.setText("|");
        pipe.setTextColor(android.graphics.Color.parseColor("#334155"));
        footer.addView(pipe);

        TextView emergencyAction = new TextView(this);
        emergencyAction.setText("EMERGENCY");
        emergencyAction.setTextColor(android.graphics.Color.parseColor("#ef4444")); // Red-500
        emergencyAction.setTextSize(12);
        emergencyAction.setPadding(30, 20, 30, 20);
        emergencyAction.setOnClickListener(v -> {
            Intent intent = new Intent(Intent.ACTION_DIAL);
            intent.setData(Uri.parse("tel:112"));
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            startActivity(intent);
        });
        footer.addView(emergencyAction);

        root.addView(footer);

        setContentView(root);
    }

    private void addDetailRow(android.widget.LinearLayout parent, String label, String value) {
        android.widget.LinearLayout row = new android.widget.LinearLayout(this);
        row.setOrientation(android.widget.LinearLayout.HORIZONTAL);
        row.setPadding(0, 10, 0, 10);

        TextView lbl = new TextView(this);
        lbl.setText(label);
        lbl.setTextColor(android.graphics.Color.parseColor("#94A3B8")); // Slate-400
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
    public boolean dispatchKeyEvent(KeyEvent event) {
        // Block all keys including volume keys
        // Returning true consumes the event and prevents it from being processed by the
        // system
        return true;
    }

    @Override
    public boolean onKeyDown(int keyCode, KeyEvent event) {
        if (keyCode == KeyEvent.KEYCODE_VOLUME_UP || keyCode == KeyEvent.KEYCODE_VOLUME_DOWN) {
            return true; // Consume
        }
        return super.onKeyDown(keyCode, event);
    }

    @Override
    public boolean onKeyUp(int keyCode, KeyEvent event) {
        if (keyCode == KeyEvent.KEYCODE_VOLUME_UP || keyCode == KeyEvent.KEYCODE_VOLUME_DOWN) {
            return true; // Consume
        }
        return super.onKeyUp(keyCode, event);
    }

    @Override
    public void onBackPressed() {
        // Block back button
        Log.w(TAG, "Back button blocked");
    }

    @Override
    protected void onResume() {
        super.onResume();

        // HARDENING LAYER 1: Bulletproof LockTask enforcement
        if (dpm.isDeviceOwnerApp(getPackageName())) {
            if (!isInLockTask()) {
                Log.i(TAG, "Not in LockTask - entering now");
                try {
                    startLockTask();
                } catch (Exception e) {
                    Log.e(TAG, "Failed to start lock task", e);
                }
            }
        }

        // Re-check lock status
        boolean isLocked = prefs.getBoolean("DEVICE_LOCKED", false);
        boolean isSimLocked = prefs.getBoolean("SIM_LOCKED", false);

        if (!isLocked && !isSimLocked) {
            // Device unlocked - exit lock screen
            Log.i(TAG, "Device unlocked - closing lock screen");
            dismissAndFinish();
        }
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);

        // HARDENING LAYER 2: Prevent escape via window focus loss
        if (!hasFocus && dpm.isDeviceOwnerApp(getPackageName())) {
            Log.w(TAG, "Window focus lost - re-enforcing lock");
            if (!isInLockTask()) {
                try {
                    startLockTask();
                } catch (Exception e) {
                    Log.e(TAG, "Failed to re-enter lock task", e);
                }
            }
        }
    }

    private boolean isInLockTask() {
        android.app.ActivityManager am = (android.app.ActivityManager) getSystemService(Context.ACTIVITY_SERVICE);
        if (am != null) {
            int lockTaskMode = am.getLockTaskModeState();
            return lockTaskMode != android.app.ActivityManager.LOCK_TASK_MODE_NONE;
        }
        return false;
    }

    private void showOfflineUnlockDialog() {
        android.app.AlertDialog.Builder builder = new android.app.AlertDialog.Builder(this,
                android.app.AlertDialog.THEME_DEVICE_DEFAULT_DARK);
        builder.setTitle("Enter Offline Unlock Code");

        final android.widget.EditText input = new android.widget.EditText(this);
        input.setInputType(android.text.InputType.TYPE_CLASS_NUMBER);
        input.setHint("6-digit code");
        builder.setView(input);

        builder.setPositiveButton("UNLOCK", (dialog, which) -> {
            String code = input.getText().toString();
            if (code.length() == 6) {
                // Verify with Service
                Intent syncIntent = new Intent(this, LockEnforcementService.class);
                syncIntent.putExtra("offlineCode", code);
                startService(syncIntent);
            } else {
                android.widget.Toast.makeText(this, "Invalid Code Format", android.widget.Toast.LENGTH_SHORT).show();
            }
        });
        builder.setNegativeButton("CANCEL", (dialog, which) -> dialog.cancel());
        builder.show();
    }

    private void forceHardLock() {
        // Force re-launch this activity to ensure lock
        Intent intent = new Intent(this, LockActivity.class);
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK |
                Intent.FLAG_ACTIVITY_CLEAR_TASK |
                Intent.FLAG_ACTIVITY_NO_ANIMATION);
        startActivity(intent);
    }
}
