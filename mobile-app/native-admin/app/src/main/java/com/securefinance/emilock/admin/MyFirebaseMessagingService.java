package com.securefinance.emilock.admin;

import android.content.Intent;
import android.content.Context;
import android.util.Log;
import com.google.firebase.messaging.FirebaseMessagingService;
import com.google.firebase.messaging.RemoteMessage;
import java.util.Map;

/**
 * MyFirebaseMessagingService - Handles FCM Commands with Integrity Check
 */
public class MyFirebaseMessagingService extends FirebaseMessagingService {
    private static final String TAG = "MyFCMService";

    @Override
    public void onMessageReceived(RemoteMessage remoteMessage) {
        if (remoteMessage.getData().size() > 0) {
            Map<String, String> data = remoteMessage.getData();
            String action = data.get("action");
            String timestampStr = data.get("timestamp");

            Log.i(TAG, "📩 FCM Message Received: " + action + " (TS: " + timestampStr + ")");

            Intent intent = new Intent(this, LockEnforcementService.class);

            // Pass timestamp for Anti-Replay check
            if (timestampStr != null) {
                try {
                    long timestamp = Long.parseLong(timestampStr);
                    intent.putExtra("timestamp", timestamp);
                } catch (NumberFormatException e) {
                    Log.e(TAG, "Invalid timestamp format", e);
                }
            }

            if ("LOCK_NOW".equals(action)) {
                intent.putExtra("forceLock", true);
            } else if ("UNLOCK_NOW".equals(action)) {
                intent.putExtra("forceUnlock", true);
            } else if ("SYNC_POLICY".equals(action) || "UPDATE_NOW".equals(action) || "update".equals(action)) {
                intent.putExtra("immediateSync", true);
            }

            // Start service to process command
            if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.O) {
                startForegroundService(intent);
            } else {
                startService(intent);
            }
        }
    }

    @Override
    public void onNewToken(String token) {
        Log.d(TAG, "Refreshed token: " + token);
        // Token sync handling is done in LockEnforcementService heartbeat
        getSharedPreferences("LockPrefs", MODE_PRIVATE)
                .edit()
                .putString("fcmToken", token)
                .putBoolean("fcmTokenSynced", false)
                .apply();
    }
}
