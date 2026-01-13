package com.securefinance.emilock.admin;

import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.os.Bundle;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.view.WindowManager;
import android.widget.GridLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.Toast;

import java.util.Objects;

public class AdminAuthActivity extends Activity {

    private StringBuilder currentPin = new StringBuilder();
    private static final String CORRECT_PIN = "1234"; // Default PIN
    private LinearLayout dotsLayout;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        // Fullscreen & Secure
        requestWindowFeature(Window.FEATURE_NO_TITLE);
        getWindow().setFlags(WindowManager.LayoutParams.FLAG_FULLSCREEN, WindowManager.LayoutParams.FLAG_FULLSCREEN);
        getWindow().setFlags(WindowManager.LayoutParams.FLAG_SECURE, WindowManager.LayoutParams.FLAG_SECURE);

        createUI();
    }

    private void createUI() {
        // Root Layout (Slate-950)
        LinearLayout root = new LinearLayout(this);
        root.setOrientation(LinearLayout.VERTICAL);
        root.setGravity(Gravity.CENTER);
        root.setBackgroundColor(Color.parseColor("#020617")); // Slate-950
        root.setLayoutParams(
                new ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));

        // 1. Icon & Title
        ImageView icon = new ImageView(this);
        icon.setImageResource(android.R.drawable.ic_lock_lock); // Replace with your icon resource if available
        icon.setColorFilter(Color.parseColor("#6366f1")); // Indigo-500
        LinearLayout.LayoutParams iconParams = new LinearLayout.LayoutParams(120, 120);
        iconParams.bottomMargin = 40;
        root.addView(icon, iconParams);

        TextView title = new TextView(this);
        title.setText("SECURITY ACCESS");
        title.setTextColor(Color.WHITE);
        title.setTextSize(14);
        title.setLetterSpacing(0.2f);
        title.setTypeface(null, Typeface.BOLD);
        title.setGravity(Gravity.CENTER);
        root.addView(title);

        TextView subtitle = new TextView(this);
        subtitle.setText("Enter Admin PIN");
        subtitle.setTextColor(Color.parseColor("#64748b")); // Slate-500
        subtitle.setTextSize(12);
        subtitle.setGravity(Gravity.CENTER);
        root.addView(subtitle);

        // 2. Dots Display
        dotsLayout = new LinearLayout(this);
        dotsLayout.setOrientation(LinearLayout.HORIZONTAL);
        dotsLayout.setGravity(Gravity.CENTER);
        LinearLayout.LayoutParams dotsParams = new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, 100);
        dotsParams.topMargin = 60;
        dotsParams.bottomMargin = 60;
        root.addView(dotsLayout, dotsParams);

        updateDots();

        // 3. Keypad
        GridLayout keypad = new GridLayout(this);
        keypad.setColumnCount(3);
        keypad.setRowCount(4);
        keypad.setAlignmentMode(GridLayout.ALIGN_BOUNDS);

        String[] keys = { "1", "2", "3", "4", "5", "6", "7", "8", "9", "CLR", "0", "<" };

        for (String key : keys) {
            TextView btn = new TextView(this);
            btn.setText(key);
            btn.setTextColor(Color.WHITE);
            btn.setTextSize(24);
            btn.setTypeface(null, Typeface.BOLD);
            btn.setGravity(Gravity.CENTER);

            GradientDrawable btnBg = new GradientDrawable();
            btnBg.setColor(Color.parseColor("#0f172a")); // Slate-900
            btnBg.setCornerRadius(100);
            btnBg.setStroke(2, Color.parseColor("#1e293b")); // Slate-800
            btn.setBackground(btnBg);

            GridLayout.LayoutParams params = new GridLayout.LayoutParams();
            params.width = 180;
            params.height = 180;
            params.setMargins(20, 20, 20, 20);
            btn.setLayoutParams(params);

            btn.setOnClickListener(v -> handleKey(key));
            keypad.addView(btn);
        }

        root.addView(keypad);

        setContentView(root);
    }

    private void updateDots() {
        dotsLayout.removeAllViews();
        for (int i = 0; i < 4; i++) {
            View dot = new View(this);
            LinearLayout.LayoutParams params = new LinearLayout.LayoutParams(30, 30);
            params.setMargins(20, 0, 20, 0);
            dot.setLayoutParams(params);

            GradientDrawable shape = new GradientDrawable();
            shape.setShape(GradientDrawable.OVAL);

            if (i < currentPin.length()) {
                shape.setColor(Color.parseColor("#6366f1")); // Filled Indigo
            } else {
                shape.setColor(Color.parseColor("#1e293b")); // Empty Slate-800
            }
            dot.setBackground(shape);
            dotsLayout.addView(dot);
        }
    }

    private void handleKey(String key) {
        if (key.equals("CLR")) {
            currentPin.setLength(0);
        } else if (key.equals("<")) {
            if (currentPin.length() > 0) {
                currentPin.setLength(currentPin.length() - 1);
            }
        } else {
            if (currentPin.length() < 4) {
                currentPin.append(key);
            }
        }
        updateDots();

        if (currentPin.length() == 4) {
            verifyPin();
        }
    }

    private static final int MAX_ATTEMPTS = 5;
    private int failedAttempts = 0;
    private android.os.Handler inactivityHandler = new android.os.Handler();
    private Runnable inactivityRunnable = new Runnable() {
        @Override
        public void run() {
            Toast.makeText(AdminAuthActivity.this, "Session Timed Out", Toast.LENGTH_SHORT).show();
            finish();
        }
    };

    @Override
    public void onUserInteraction() {
        super.onUserInteraction();
        resetInactivityTimer();
    }

    private void resetInactivityTimer() {
        inactivityHandler.removeCallbacks(inactivityRunnable);
        inactivityHandler.postDelayed(inactivityRunnable, 30000); // 30 seconds timeout
    }

    @Override
    protected void onResume() {
        super.onResume();
        resetInactivityTimer();
    }

    @Override
    protected void onPause() {
        super.onPause();
        inactivityHandler.removeCallbacks(inactivityRunnable);
    }

    private void verifyPin() {
        if (currentPin.toString().equals(CORRECT_PIN)) {
            // Success
            Intent intent = new Intent(this, MainActivity.class);
            startActivity(intent);
            finish();
        } else {
            failedAttempts++;
            if (failedAttempts >= MAX_ATTEMPTS) {
                Toast.makeText(this, "Too many failed attempts. Locked.", Toast.LENGTH_LONG).show();
                finish(); // Close admin interface
            } else {
                Toast.makeText(this, "Invalid PIN (" + (MAX_ATTEMPTS - failedAttempts) + " attempts left)",
                        Toast.LENGTH_SHORT).show();
                currentPin.setLength(0);
                updateDots();
            }
        }
    }
}
