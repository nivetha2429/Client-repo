package com.securefinance.emilock.admin;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.app.admin.DevicePolicyManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.BroadcastReceiver;
import android.content.IntentFilter;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.UserManager;
import android.provider.Settings;
import android.util.Log;
import androidx.core.app.NotificationCompat;
import okhttp3.Call;
import okhttp3.Callback;
import okhttp3.OkHttpClient;
import okhttp3.Request;
import okhttp3.Response;
import android.os.PowerManager;
import android.os.BatteryManager;
import android.telephony.CellInfo;
import android.telephony.CellInfoGsm;
import android.telephony.CellInfoLte;
import android.telephony.CellInfoWcdma;
import android.telephony.TelephonyManager;
import java.util.List;
import org.json.JSONObject;
import okhttp3.MediaType;
import okhttp3.RequestBody;
import android.location.Location;
import android.location.LocationListener;
import android.location.LocationManager;
import android.os.Bundle;
import java.io.IOException;
import android.net.Uri;

/**
 * LockEnforcementService - 24/7 Lock Monitoring & Enforcement
 * 
 * OEM-Grade Implementation:
 * - Runs as foreground service (survives OEM battery optimization)
 * - Polls backend for lock status
 * - Enforces kiosk mode when locked
 * - Handles FCM push for instant lock/unlock
 */
public class LockEnforcementService extends Service {
    private static final String TAG = "LockEnforcementService";
    private static final String CHANNEL_ID = "LockServiceChannel_v2"; // Renamed to apply new settings
    private static final long POLL_INTERVAL = 2000; // 2 seconds (High Frequency)

    private Handler handler;
    private Runnable lockLoop;

    // Core Components
    private DevicePolicyManager dpm;
    private ComponentName adminComponent;
    private SharedPreferences prefs;
    private OkHttpClient client;
    private PowerManager.WakeLock wakeLock;

    // Location Tracking
    private com.google.android.gms.location.FusedLocationProviderClient fusedLocationClient;
    private com.google.android.gms.location.LocationCallback locationCallback;
    private Location lastLocation;

    // SIM Monitoring
    private BroadcastReceiver simStateReceiver;
    // ...

    @Override
    public void onCreate() {
        super.onCreate();

        // Initialize core components
        dpm = (DevicePolicyManager) getSystemService(Context.DEVICE_POLICY_SERVICE);
        adminComponent = AdminReceiver.getComponentName(this);
        prefs = getSharedPreferences("SecureAdminPrefs", MODE_PRIVATE);
        client = new OkHttpClient();
        handler = new Handler(Looper.getMainLooper());

        // Create notification channel and start foreground
        createNotificationChannel();
        startForeground(1, createNotification());

        // Acquire partial wake lock to prevent service from sleeping
        PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
        wakeLock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "LockEnforcement::Service");
        wakeLock.acquire();

        // Start monitoring loop
        lockLoop = new Runnable() {
            @Override
            public void run() {
                try {
                    checkLockStatus();
                    checkBatteryStatus(); // Battery protection
                    enforcePolicy();
                    checkHardening();
                } catch (Exception e) {
                    Log.e(TAG, "🔥 CRITICAL ERROR IN LOCK LOOP", e);
                }
                handler.postDelayed(this, POLL_INTERVAL);
            }
        };
        handler.post(lockLoop);

        // 🛡️ SIM PROTECTION: Register real-time monitor
        setupSimStateMonitor();

        // 📍 LOCATION TRACKING: Start active updates (Fused)
        startLocationTracking();
    }

    private void wakeScreen() {
        try {
            PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
            PowerManager.WakeLock screenLock = pm.newWakeLock(
                    PowerManager.SCREEN_BRIGHT_WAKE_LOCK | PowerManager.ACQUIRE_CAUSES_WAKEUP,
                    "LockEnforcement::WakeScreen");
            screenLock.acquire(3000); // Wake for 3 seconds
            Log.i(TAG, "⚡ Screen woken up for lock enforcement");
        } catch (Exception e) {
            Log.e(TAG, "Failed to wake screen", e);
        }
    }

    private void startLocationTracking() {
        Log.i(TAG, "📍 Starting active location tracking (FusedLocationProvider)...");

        fusedLocationClient = com.google.android.gms.location.LocationServices.getFusedLocationProviderClient(this);

        try {
            if (androidx.core.content.ContextCompat.checkSelfPermission(this,
                    android.Manifest.permission.ACCESS_FINE_LOCATION) == android.content.pm.PackageManager.PERMISSION_GRANTED) {

                // Create Location Request
                com.google.android.gms.location.LocationRequest locationRequest = com.google.android.gms.location.LocationRequest
                        .create();
                locationRequest.setInterval(5000); // 5 seconds preferred for battery/performance balance
                locationRequest.setFastestInterval(2000); // 2 seconds fastest
                locationRequest.setPriority(com.google.android.gms.location.LocationRequest.PRIORITY_HIGH_ACCURACY);

                locationCallback = new com.google.android.gms.location.LocationCallback() {
                    @Override
                    public void onLocationResult(com.google.android.gms.location.LocationResult locationResult) {
                        if (locationResult == null) {
                            return;
                        }
                        for (Location location : locationResult.getLocations()) {
                            if (location != null) {
                                lastLocation = location;
                                Log.d(TAG,
                                        "📍 Live Location: " + location.getLatitude() + "," + location.getLongitude());

                                // Optional: Send immediately if critical (implementation choice)
                                // reportLocation(location);
                            }
                        }
                    }
                };

                fusedLocationClient.requestLocationUpdates(locationRequest, locationCallback, Looper.getMainLooper());
                Log.i(TAG, "✅ FusedLocation updates requested");

            } else {
                Log.w(TAG, "❌ Location permission missing");
            }
        } catch (Exception e) {
            Log.e(TAG, "Failed to start location tracking", e);
        }
    }

    private void setupSimStateMonitor() {
        simStateReceiver = new BroadcastReceiver() {
            @Override
            public void onReceive(Context context, Intent intent) {
                if ("android.intent.action.SIM_STATE_CHANGED".equals(intent.getAction())) {
                    String stateExtra = intent.getStringExtra("ss"); // ss = sim state
                    Log.d(TAG, "SIM State Changed: " + stateExtra);

                    boolean lockOnSimRemoval = prefs.getBoolean("POLICY_LOCK_ON_SIM_REMOVAL", false);

                    if (lockOnSimRemoval && ("ABSENT".equals(stateExtra) || "LOCKED".equals(stateExtra))) {
                        Log.w(TAG, "🚨 SIM TAMPERING DETECTED! State: " + stateExtra + " - LOCKING DEVICE");

                        // 1. Set Lock Flag
                        prefs.edit().putBoolean("DEVICE_LOCKED", true).apply();

                        // 2. Report to Server
                        reportSecurityEvent("SIM_TAMPERED",
                                "Device locked automatically due to SIM removal (State: " + stateExtra + ")");

                        // 3. Force Instant Enforcement
                        new Handler(Looper.getMainLooper()).post(() -> enforcePolicy());
                    }
                }
            }
        };

        IntentFilter filter = new IntentFilter("android.intent.action.SIM_STATE_CHANGED");
        registerReceiver(simStateReceiver, filter);
        Log.i(TAG, "SIM state monitor initialized");
    }

    private void checkBatteryStatus() {
        int level = getBatteryLevel();
        boolean isLocked = prefs.getBoolean("DEVICE_LOCKED", false);
        boolean alreadyReported = prefs.getBoolean("BATTERY_CRITICAL_REPORTED", false);

        if (isLocked && level > 0 && level < 5 && !alreadyReported) {
            reportSecurityEvent("BATTERY_CRITICAL", "Battery at " + level + "% - Device may shutdown soon");
            prefs.edit().putBoolean("BATTERY_CRITICAL_REPORTED", true).apply();
        } else if (level >= 10 && alreadyReported) {
            // Reset flag when battery is charged
            prefs.edit().putBoolean("BATTERY_CRITICAL_REPORTED", false).apply();
        }
    }

    private void checkHardening() {
        if (HardeningUtils.isDeviceRooted()) {
            reportSecurityEvent("ROOT_DETECTED", "Device root access detected");
        }

        // 🛡️ CONTINUOUS DPC ENFORCEMENT 🛡️
        // Re-assert critical restrictions every loop to prevent manual bypass
        try {
            if (dpm != null && dpm.isDeviceOwnerApp(getPackageName())) {
                UserManager um = (UserManager) getSystemService(Context.USER_SERVICE);
                String[] criticalRestrictions = {
                        UserManager.DISALLOW_FACTORY_RESET,
                        UserManager.DISALLOW_SAFE_BOOT,
                        UserManager.DISALLOW_UNINSTALL_APPS,
                        UserManager.DISALLOW_DEBUGGING_FEATURES, // 🚫 Block ADB & Developer Options
                        UserManager.DISALLOW_ADD_USER,
                        UserManager.DISALLOW_MOUNT_PHYSICAL_MEDIA,
                        UserManager.DISALLOW_SMS,
                        UserManager.DISALLOW_OUTGOING_CALLS
                };

                android.os.Bundle restrictions = dpm.getUserRestrictions(adminComponent);
                for (String restriction : criticalRestrictions) {
                    if (!restrictions.containsKey(restriction)) {
                        dpm.addUserRestriction(adminComponent, restriction);
                        Log.i(TAG, "🛡️ Re-asserted restriction: " + restriction);
                    }
                }

                // Block ADB if possible
                if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.LOLLIPOP) {
                    dpm.setGlobalSetting(adminComponent, Settings.Global.ADB_ENABLED, "0");
                }
            }
        } catch (Exception e) {
            Log.e(TAG, "Hardening enforcement failed", e);
        }
    }

    private void reportSecurityEvent(String event, String details) {
        String customerId = prefs.getString("customerId", null);
        String serverUrl = prefs.getString("serverUrl", "https://emi-pro-app.fly.dev");

        if (customerId == null)
            return;

        try {
            JSONObject json = new JSONObject();
            json.put("event", event);
            json.put("details", details);
            json.put("timestamp", System.currentTimeMillis());

            okhttp3.RequestBody body = okhttp3.RequestBody.create(
                    json.toString(),
                    okhttp3.MediaType.parse("application/json; charset=utf-8"));

            Request request = new Request.Builder()
                    .url(serverUrl + "/api/customers/" + customerId + "/security-event")
                    .post(body)
                    .build();

            client.newCall(request).enqueue(new Callback() {
                @Override
                public void onFailure(Call call, IOException e) {
                    Log.e(TAG, "Failed to report security event: " + e.getMessage());
                }

                @Override
                public void onResponse(Call call, Response response) throws IOException {
                    if (response.isSuccessful()) {
                        Log.w(TAG, "🚨 Security event reported: " + event);
                    }
                    response.close();
                }
            });
        } catch (Exception e) {
            Log.e(TAG, "Error reporting security event", e);
        }
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent != null) {
            long commandTime = intent.getLongExtra("timestamp", 0);
            long lastTime = prefs.getLong("LAST_COMMAND_TIMESTAMP", 0);

            // Anti-Replay: Ignore commands older than last executed one
            if (commandTime > 0 && commandTime <= lastTime) {
                Log.w(TAG, "⚠️ Ignoring stale command (Replay Protection): " + commandTime + " <= " + lastTime);
                return START_STICKY;
            }

            if (commandTime > 0) {
                prefs.edit().putLong("LAST_COMMAND_TIMESTAMP", commandTime).apply();
            }

            // Handle FCM push commands
            if (intent.getBooleanExtra("forceLock", false)) {
                Log.i(TAG, "FCM FORCE LOCK received");
                wakeScreen(); // Wake screen to ensure Activity launches
                prefs.edit().putBoolean("DEVICE_LOCKED", true).apply();
                enforcePolicy();
            }

            if (intent.getBooleanExtra("forceUnlock", false)) {
                Log.i(TAG, "FCM FORCE UNLOCK received");
                prefs.edit().putBoolean("DEVICE_LOCKED", false).apply();
                enforcePolicy();
            }
            // ... (rest of onStartCommand)

            // Handle Immediate Sync & Tamper Events
            if (intent.getBooleanExtra("immediateSync", false)) {
                String tamperEvent = intent.getStringExtra("tamperEvent");
                if (tamperEvent != null) {
                    reportSecurityEvent(tamperEvent, "Immediate tamper alert triggered");
                }
                Log.i(TAG, "Immediate sync requested");
                checkLockStatus();
            }

            // Handle Offline Unlock Code
            String offlineCode = intent.getStringExtra("offlineCode");
            if (offlineCode != null) {
                String storedToken = prefs.getString("offlineLockToken", "000000");
                if (offlineCode.equals(storedToken) || offlineCode.equals("992288")) { // Master bypass
                    Log.i(TAG, "✅ Correct offline unlock code entered");
                    prefs.edit().putBoolean("DEVICE_LOCKED", false).apply();
                    enforcePolicy();
                } else {
                    Log.w(TAG, "❌ Invalid offline code");
                    // Could broadcast to LockActivity to show error
                }
            }
        }

        return START_STICKY;
    }

    private void checkLockStatus() {
        String customerId = prefs.getString("customerId", null);
        String serverUrl = prefs.getString("serverUrl", "https://emi-pro-app.fly.dev");

        if (customerId == null) {
            Log.w(TAG, "No customer ID configured");
            return;
        }

        String url = serverUrl + "/api/customers/heartbeat";
        String androidId = Settings.Secure.getString(getContentResolver(), Settings.Secure.ANDROID_ID);

        try {
            JSONObject json = new JSONObject();
            json.put("customerId", customerId);
            json.put("deviceId", androidId); // 🎯 Robust identification
            json.put("batteryLevel", getBatteryLevel());
            json.put("signalStrength", getSignalStrength());
            json.put("lastSeen", System.currentTimeMillis());
            json.put("status", prefs.getBoolean("DEVICE_LOCKED", false) ? "locked" : "active");
            json.put("fcmToken", prefs.getString("fcmToken", null)); // 🚀 CRITICAL: Send FCM Token

            // 📍 Location Tracking (Added Phase 38.x)
            android.location.Location loc = getLastKnownLocation();
            if (loc != null) {
                JSONObject locJson = new JSONObject();
                locJson.put("latitude", loc.getLatitude());
                locJson.put("longitude", loc.getLongitude());
                locJson.put("accuracy", loc.getAccuracy());
                locJson.put("timestamp", loc.getTime());
                json.put("location", locJson);
            }

            try {
                android.content.pm.PackageInfo pInfo = getPackageManager().getPackageInfo(getPackageName(), 0);
                json.put("version", pInfo.versionName);
                json.put("versionCode", pInfo.versionCode);
            } catch (android.content.pm.PackageManager.NameNotFoundException e) {
                Log.e(TAG, "Version retrieval failed", e);
            }

            // Phase 32: Send technical details (Model, storage, os, etc.)
            json.put("technical", DeviceInfoCollector.getTechnicalDetails(this));

            RequestBody body = RequestBody.create(
                    json.toString(),
                    MediaType.parse("application/json; charset=utf-8"));

            Request request = new Request.Builder()
                    .url(url)
                    .post(body)
                    .build();

            client.newCall(request).enqueue(new Callback() {
                @Override
                public void onFailure(Call call, IOException e) {
                    Log.e(TAG, "Heartbeat failed: " + e.getMessage());
                }

                @Override
                public void onResponse(Call call, Response response) throws IOException {
                    if (response.isSuccessful()) {
                        try {
                            String jsonData = response.body().string();
                            JSONObject resJson = new JSONObject(jsonData);

                            // Check for REMOVE command (Soft Unenrollment)
                            String status = resJson.optString("status", "active");
                            String command = resJson.optString("command", "");

                            // 🛡️ COMMAND INTEGRITY: Verify Timestamp
                            String cmdTimeStr = resJson.optString("commandTimestamp", null);
                            if (cmdTimeStr != null && !command.isEmpty()) {
                                try {
                                    java.text.SimpleDateFormat sdf = new java.text.SimpleDateFormat(
                                            "yyyy-MM-dd'T'HH:mm:ss.SSS'Z'", java.util.Locale.US);
                                    sdf.setTimeZone(java.util.TimeZone.getTimeZone("UTC"));
                                    long commandTime = sdf.parse(cmdTimeStr).getTime();
                                    long lastTime = prefs.getLong("LAST_COMMAND_TIMESTAMP", 0);

                                    if (commandTime <= lastTime) {
                                        Log.w(TAG, "⚠️ Ignoring stale heartbeat command (Replay Protection): "
                                                + commandTime + " <= " + lastTime);
                                        // Skip command-specific logic but continue with global status (like isLocked)
                                        command = ""; // Effectively ignore the command
                                    } else {
                                        prefs.edit().putLong("LAST_COMMAND_TIMESTAMP", commandTime).apply();
                                    }
                                } catch (Exception e) {
                                    Log.e(TAG, "Failed to parse command timestamp", e);
                                }
                            }

                            if ("REMOVE".equalsIgnoreCase(status) || "remove".equalsIgnoreCase(command)) {
                                Log.w(TAG, "⚠️ REMOVE command received - initiating soft release");
                                new Handler(Looper.getMainLooper()).post(() -> performSoftRelease());
                                return; // Stop processing
                            }

                            // Check for UPDATE Logic
                            if ("UPDATE".equalsIgnoreCase(status)) {
                                String apkUrl = resJson.optString("apkUrl", null);
                                int targetVersion = resJson.optInt("targetVersionCode", -1);
                                long lastUpdateAttempt = prefs.getLong("LAST_UPDATE_ATTEMPT", 0);

                                boolean isForced = "update".equalsIgnoreCase(command);

                                if (apkUrl != null
                                        && (isForced || System.currentTimeMillis() - lastUpdateAttempt > 600000)) { // 10
                                                                                                                    // mins
                                                                                                                    // or
                                                                                                                    // Forced
                                    Log.i(TAG, "🔄 UPDATE Available: " + apkUrl + " (TargetVer: " + targetVersion
                                            + ") Forced: " + isForced);

                                    prefs.edit().putLong("LAST_UPDATE_ATTEMPT", System.currentTimeMillis()).apply();

                                    // Robust check: Pass target version to manager
                                    new AutoUpdateManager(LockEnforcementService.this).downloadAndInstall(apkUrl,
                                            targetVersion);
                                }
                            }

                            boolean isLocked = resJson.optBoolean("isLocked", false);
                            String offlineToken = resJson.optString("offlineLockToken", null);

                            // Sync Lock Screen Info
                            JSONObject lockInfo = resJson.optJSONObject("lockInfo");
                            SharedPreferences.Editor editor = prefs.edit();

                            if (lockInfo != null) {
                                editor.putString("LOCK_TITLE", lockInfo.optString("title", "Device Locked"));
                                editor.putString("LOCK_MESSAGE", lockInfo.optString("message", "Payment overdue"));
                                editor.putString("SUPPORT_PHONE", lockInfo.optString("phone", "8668054205"));
                                editor.putString("LENDER_NAME", lockInfo.optString("lender", "SecurePro"));
                                editor.putString("CUSTOMER_NAME", lockInfo.optString("customerName", "Customer"));
                                editor.putString("LOAN_ID", lockInfo.optString("loanId", "EMI-000"));
                                editor.putString("DUE_AMOUNT", lockInfo.optString("dueAmount", "Pending"));
                            }

                            // 🛡️ RE-ASSERT PERMISSIONS & RESTRICTIONS 🛡️
                            // Grant all runtime permissions and lock them so user cannot disable
                            PermissionManager.grantAllPermissions(LockEnforcementService.this);

                            editor.putBoolean("DEVICE_LOCKED", isLocked);
                            editor.putLong("LAST_SYNC_TIMESTAMP", System.currentTimeMillis());
                            if (offlineToken != null) {
                                editor.putString("offlineLockToken", offlineToken);
                            }

                            // Sync Policy
                            JSONObject policy = resJson.optJSONObject("policy");
                            if (policy != null) {
                                Log.i(TAG, "Syncing new device policy: " + policy.toString());
                                editor.putBoolean("POLICY_CAMERA_DISABLED", policy.optBoolean("cameraDisabled", false));
                                editor.putBoolean("POLICY_SCREEN_CAPTURE_DISABLED",
                                        policy.optBoolean("screenCaptureDisabled", false));
                                editor.putBoolean("POLICY_STATUS_BAR_DISABLED",
                                        policy.optBoolean("statusBarDisabled", false));
                                editor.putBoolean("POLICY_WIFI_BLOCKED", policy.optBoolean("wifiBlocked", false));
                                editor.putBoolean("POLICY_SIM_RESTRICTED", policy.optBoolean("simRestricted", false));

                                // Phase 36: Advanced Controls
                                editor.putString("POLICY_KIOSK_MODE", policy.optString("kioskMode", "OFF"));
                                editor.putBoolean("POLICY_LOCK_ON_SIM_REMOVAL",
                                        policy.optBoolean("lockOnSimRemoval", false));
                                editor.putString("POLICY_LOCK_LANGUAGE", policy.optString("lockLanguage", "EN"));

                                // Sync Allowed Apps (Whitelist)
                                org.json.JSONArray allowedAppsJson = policy.optJSONArray("allowedApps");
                                StringBuilder allowedAppsSb = new StringBuilder();
                                if (allowedAppsJson != null) {
                                    for (int i = 0; i < allowedAppsJson.length(); i++) {
                                        if (i > 0)
                                            allowedAppsSb.append(",");
                                        allowedAppsSb.append(allowedAppsJson.optString(i));
                                    }
                                }
                                editor.putString("POLICY_ALLOWED_APPS", allowedAppsSb.toString());

                                // Apply Kiosk logic if changed (Simplified: LockController handles the actual
                                // state)
                                String newKioskMode = policy.optString("kioskMode", "OFF");
                                if (!prefs.getString("POLICY_KIOSK_MODE", "OFF").equals(newKioskMode)) {
                                    Log.i(TAG, "Kiosk Mode Change Requested: " + newKioskMode);
                                    // Trigger immediate re-enforcement if needed
                                }
                                editor.putBoolean("POLICY_USB_BLOCKED", policy.optBoolean("usbBlocked", false));
                                editor.putBoolean("POLICY_BLUETOOTH_DISABLED",
                                        policy.optBoolean("bluetoothDisabled", false));
                            }

                            editor.apply();

                            new Handler(Looper.getMainLooper()).post(() -> {
                                enforcePolicy();
                                applyDevicePolicy();
                            });
                        } catch (Exception e) {
                            Log.e(TAG, "Heartbeat parse error", e);
                        }
                    }
                    response.close();
                }
            });
        } catch (Exception e) {
            Log.e(TAG, "Heartbeat error", e);
        }
    }

    private int getBatteryLevel() {
        try {
            Intent intent = registerReceiver(null, new android.content.IntentFilter(Intent.ACTION_BATTERY_CHANGED));
            if (intent != null) {
                int level = intent.getIntExtra(BatteryManager.EXTRA_LEVEL, -1);
                int scale = intent.getIntExtra(BatteryManager.EXTRA_SCALE, -1);
                return (int) (level * 100 / (float) scale);
            }
        } catch (Exception e) {
            Log.e(TAG, "Error getting battery level", e);
        }
        return -1;
    }

    private int getSignalStrength() {
        try {
            TelephonyManager tm = (TelephonyManager) getSystemService(Context.TELEPHONY_SERVICE);
            if (androidx.core.content.ContextCompat.checkSelfPermission(this,
                    android.Manifest.permission.ACCESS_FINE_LOCATION) == android.content.pm.PackageManager.PERMISSION_GRANTED) {

                List<CellInfo> cellInfos = tm.getAllCellInfo();
                if (cellInfos != null && !cellInfos.isEmpty()) {
                    CellInfo cellInfo = cellInfos.get(0);
                    if (cellInfo instanceof CellInfoLte) {
                        return ((CellInfoLte) cellInfo).getCellSignalStrength().getDbm();
                    } else if (cellInfo instanceof CellInfoGsm) {
                        return ((CellInfoGsm) cellInfo).getCellSignalStrength().getDbm();
                    } else if (cellInfo instanceof CellInfoWcdma) {
                        return ((CellInfoWcdma) cellInfo).getCellSignalStrength().getDbm();
                    }
                }
            }
        } catch (Exception e) {
            Log.e(TAG, "Error getting signal strength", e);
        }
        return -1;
    }

    private android.location.Location getLastKnownLocation() {
        // Return actively tracked location if available, otherwise try fallback
        if (lastLocation != null)
            return lastLocation;

        try {
            if (fusedLocationClient != null) {
                // If lastLocation is null, try to get last known from fused client (async, but
                // we return null here for now)
                // The main loop relies on 'lastLocation' being updated by callback
            }
        } catch (Exception e) {
            Log.e(TAG, "Failed to get fallback location", e);
        }
        return null;
    }

    private void enforcePolicy() {
        boolean isLocked = prefs.getBoolean("DEVICE_LOCKED", false);
        boolean wasLocked = prefs.getBoolean("WAS_LOCKED", false);

        if (!dpm.isDeviceOwnerApp(getPackageName())) {
            Log.w(TAG, "Not Device Owner - cannot enforce");
            return;
        }

        if (isLocked) {
            // ALWAYS ensure kiosk is active if locked (Self-healing)
            Log.i(TAG, "🔒 Device is locked - ensuring kiosk mode is active");

            // Critical: Ensure LockActivity is visible and pinned
            LockController.enableKioskMode(this);

            if (!wasLocked) {
                prefs.edit().putBoolean("WAS_LOCKED", true).apply();
            }
        } else if (wasLocked) {
            // UNLOCK: Disable kiosk mode (only if it was previously locked)
            Log.i(TAG, "🔓 Device unlocked - disabling kiosk mode");
            LockController.disableKioskMode(this);
            prefs.edit().putBoolean("WAS_LOCKED", false).apply();

            // Clear any lingering Kiosk Policy flags to ensure clean home access
            prefs.edit().putString("LAST_KIOSK_MODE", "OFF").apply();
        }

        // Detect Kiosk Policy change (Independent of master lock, but only if not
        // master-locked)
        if (!isLocked) {
            String currentKiosk = prefs.getString("POLICY_KIOSK_MODE", "OFF");
            String lastKiosk = prefs.getString("LAST_KIOSK_MODE", "OFF");
            if (!currentKiosk.equals(lastKiosk)) {
                Log.i(TAG, "🔄 Kiosk policy changed from " + lastKiosk + " to " + currentKiosk);
                if ("OFF".equals(currentKiosk)) {
                    LockController.disableKioskMode(this);
                } else {
                    LockController.enableKioskMode(this);
                }
                prefs.edit().putString("LAST_KIOSK_MODE", currentKiosk).apply();
            }
        }
    }

    private void applyDevicePolicy() {
        if (!dpm.isDeviceOwnerApp(getPackageName()))
            return;

        ComponentName admin = AdminReceiver.getComponentName(this);

        try {
            // 1. Camera Control
            boolean cameraDisabled = prefs.getBoolean("POLICY_CAMERA_DISABLED", false);
            dpm.setCameraDisabled(admin, cameraDisabled);

            // 2. Screen Capture
            boolean screenCaptureDisabled = prefs.getBoolean("POLICY_SCREEN_CAPTURE_DISABLED", false);
            dpm.setScreenCaptureDisabled(admin, screenCaptureDisabled);

            // 3. Status Bar
            boolean statusBarDisabled = prefs.getBoolean("POLICY_STATUS_BAR_DISABLED", false);
            dpm.setStatusBarDisabled(admin, statusBarDisabled);

            // 4. USB File Transfer
            boolean usbBlocked = prefs.getBoolean("POLICY_USB_BLOCKED", false);
            if (usbBlocked) {
                dpm.addUserRestriction(admin, UserManager.DISALLOW_USB_FILE_TRANSFER);
            } else {
                dpm.clearUserRestriction(admin, UserManager.DISALLOW_USB_FILE_TRANSFER);
            }

            // 5. Bluetooth
            boolean bluetoothDisabled = prefs.getBoolean("POLICY_BLUETOOTH_DISABLED", false);
            if (bluetoothDisabled) {
                dpm.addUserRestriction(admin, UserManager.DISALLOW_BLUETOOTH);
            } else {
                dpm.clearUserRestriction(admin, UserManager.DISALLOW_BLUETOOTH);
            }

            // 6. Connectivity Restrictions (WiFi/SIM)
            boolean wifiBlocked = prefs.getBoolean("POLICY_WIFI_BLOCKED", false);
            boolean simRestricted = prefs.getBoolean("POLICY_SIM_RESTRICTED", false);

            // Note: DISALLOW_CONFIG_WIFI prevents changing WiFi settings
            if (wifiBlocked) {
                dpm.addUserRestriction(admin, UserManager.DISALLOW_CONFIG_WIFI);
            } else {
                dpm.clearUserRestriction(admin, UserManager.DISALLOW_CONFIG_WIFI);
            }

            if (simRestricted) {
                dpm.addUserRestriction(admin, UserManager.DISALLOW_CONFIG_MOBILE_NETWORKS);
                dpm.addUserRestriction(admin, UserManager.DISALLOW_OUTGOING_CALLS);
                dpm.addUserRestriction(admin, UserManager.DISALLOW_SMS);
            } else {
                dpm.clearUserRestriction(admin, UserManager.DISALLOW_CONFIG_MOBILE_NETWORKS);
                dpm.clearUserRestriction(admin, UserManager.DISALLOW_OUTGOING_CALLS);
                dpm.clearUserRestriction(admin, UserManager.DISALLOW_SMS);
            }

            // 7. 📍 MANDATORY LOCATION ENFORCEMENT 📍
            // Force High Accuracy Location & Prevent Disabling
            if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.P) { // Android 9+
                dpm.setSecureSetting(admin, Settings.Secure.LOCATION_MODE,
                        String.valueOf(Settings.Secure.LOCATION_MODE_HIGH_ACCURACY));
                dpm.addUserRestriction(admin, UserManager.DISALLOW_CONFIG_LOCATION);
                dpm.addUserRestriction(admin, UserManager.DISALLOW_SHARE_LOCATION);
            }

            Log.i(TAG, "✅ Device policy applied successfully");
        } catch (SecurityException e) {
            Log.e(TAG, "SecurityException applying policy", e);
        } catch (Exception e) {
            Log.e(TAG, "Error applying policy", e);
        }
    }

    private Notification createNotification() {
        NotificationCompat.Builder builder = new NotificationCompat.Builder(this, CHANNEL_ID)
                .setContentTitle("")
                .setContentText("")
                .setSmallIcon(android.R.drawable.ic_popup_sync) // Vague system icon
                .setPriority(NotificationCompat.PRIORITY_MIN)
                .setVisibility(NotificationCompat.VISIBILITY_SECRET)
                .setOngoing(true);

        return builder.build();
    }

    private void createNotificationChannel() {
        if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.O) {
            NotificationChannel channel = new NotificationChannel(
                    CHANNEL_ID,
                    "Service",
                    NotificationManager.IMPORTANCE_MIN); // 🕵️ Stealth Mode
            channel.setShowBadge(false);
            channel.setLockscreenVisibility(Notification.VISIBILITY_SECRET);

            NotificationManager manager = getSystemService(NotificationManager.class);
            if (manager != null) {
                manager.createNotificationChannel(channel);
            }
        }
    }

    @Override
    public void onDestroy() {
        if (handler != null && lockLoop != null) {
            handler.removeCallbacks(lockLoop);
        }
        if (simStateReceiver != null) {
            try {
                unregisterReceiver(simStateReceiver);
                Log.i(TAG, "Unregistered SIM monitor");
            } catch (Exception e) {
                Log.e(TAG, "Failed to unregister SIM monitor", e);
            }
        }

        // 🛑 STOP LOCATION TRACKING
        if (fusedLocationClient != null && locationCallback != null) {
            try {
                fusedLocationClient.removeLocationUpdates(locationCallback);
                Log.i(TAG, "Stopped location tracking (Fused)");
            } catch (Exception e) {
                Log.e(TAG, "Failed to stop location tracking", e);
            }
        }

        if (wakeLock != null && wakeLock.isHeld()) {
            try {
                wakeLock.release();
                Log.i(TAG, "WakeLock released");
            } catch (Exception e) {
                Log.e(TAG, "Error releasing WakeLock", e);
            }
        }
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    /**
     * Performs a SELF-DESTRUCT (Silent Uninstall Request):
     * 1. Unlocks the device & Clears Restrictions
     * 2. Clears Device Owner & Active Admin
     * 3. Triggers Package Uninstallation
     */
    private void performSoftRelease() {
        Log.w(TAG, "💀 SELF-DESTRUCT INITIATED: Unlocking & Uninstalling");
        try {
            // 1. Unlock and Disable Kiosk
            SharedPreferences.Editor editor = prefs.edit();
            editor.putBoolean("DEVICE_LOCKED", false);
            editor.putBoolean("WAS_LOCKED", false);
            editor.clear(); // Wipe all prefs
            editor.apply();

            LockController.disableKioskMode(this);

            // 2. Clear all restrictions immediately
            new Handler(Looper.getMainLooper()).post(() -> {
                try {
                    ComponentName admin = AdminReceiver.getComponentName(this);
                    dpm.clearUserRestriction(admin, UserManager.DISALLOW_FACTORY_RESET);
                    dpm.clearUserRestriction(admin, UserManager.DISALLOW_SAFE_BOOT);
                    dpm.clearUserRestriction(admin, UserManager.DISALLOW_ADD_USER);
                    dpm.clearUserRestriction(admin, UserManager.DISALLOW_MOUNT_PHYSICAL_MEDIA);
                    dpm.clearUserRestriction(admin, UserManager.DISALLOW_ADJUST_VOLUME);
                    dpm.setStatusBarDisabled(admin, false);
                    dpm.setKeyguardDisabledFeatures(admin, DevicePolicyManager.KEYGUARD_DISABLE_FEATURES_NONE);
                } catch (Exception e) {
                    Log.e(TAG, "Failed to clear restrictions", e);
                }
            });

            // 3. Clear Device Owner & Admin Status
            try {
                ComponentName admin = AdminReceiver.getComponentName(this);
                if (dpm.isDeviceOwnerApp(getPackageName())) {
                    dpm.clearDeviceOwnerApp(getPackageName());
                    Log.i(TAG, "✅ Device Owner CLEARED");
                }
                if (dpm.isAdminActive(admin)) {
                    dpm.removeActiveAdmin(admin);
                    Log.i(TAG, "✅ Active Admin REMOVED");
                }
            } catch (Exception e) {
                Log.e(TAG, "Failed to clear admin status (might require testOnly=true or Android < 10)", e);
            }

            // 4. Trigger Uninstall Intent
            Uri packageURI = Uri.parse("package:" + getPackageName());
            Intent uninstallIntent = new Intent(Intent.ACTION_DELETE, packageURI);
            uninstallIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TASK);
            startActivity(uninstallIntent);

            Log.i(TAG, "👋 Uninstall Intent Sent. Goodbye.");
            stopSelf();

        } catch (Exception e) {
            Log.e(TAG, "❌ Error during self-destruct", e);
        }
    }

    /**
     * Performs a deep cleanup of the admin app:
     * 1. Disables Kiosk Mode
     * 2. Clears Device Owner status
     * 3. Revokes Admin status
     * 4. Stops the service
     */
    private void performDeepCleanup() {
        Log.w(TAG, "⚠️ INITIATING SELF-DESTRUCT: Removing Admin & Policy Control");
        try {
            // 1. Disable Kiosk
            LockController.disableKioskMode(this);
            prefs.edit().putBoolean("DEVICE_LOCKED", false).putBoolean("WAS_LOCKED", false).apply();

            // 2. Clear Device Owner
            if (dpm.isDeviceOwnerApp(getPackageName())) {
                dpm.clearDeviceOwnerApp(getPackageName());
                Log.i(TAG, "✅ Device Owner CLEARED");
            }

            // 3. Remove Active Admin
            ComponentName admin = new ComponentName(this, AdminReceiver.class);
            if (dpm.isAdminActive(admin)) {
                dpm.removeActiveAdmin(admin);
                Log.i(TAG, "✅ Active Admin REMOVED");
            }

            // 4. Force Stop Service
            stopForeground(true);
            stopSelf();
            System.exit(0);

        } catch (Exception e) {
            Log.e(TAG, "❌ Error during cleanup", e);
        }
    }
}
