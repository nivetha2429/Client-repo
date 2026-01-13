package com.securefinance.emilock.admin;

import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInstaller;
import android.util.Log;
import android.widget.Toast;

import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.concurrent.TimeUnit;

import okhttp3.Call;
import okhttp3.Callback;
import okhttp3.OkHttpClient;
import okhttp3.Request;
import okhttp3.Response;

public class AutoUpdateManager {
    private static final String TAG = "AutoUpdateManager";
    private static boolean isDownloading = false;
    private Context context;
    private OkHttpClient client;

    public AutoUpdateManager(Context context) {
        this.context = context;
        this.client = new OkHttpClient.Builder()
                .connectTimeout(30, TimeUnit.SECONDS)
                .readTimeout(30, TimeUnit.SECONDS)
                .build();
    }

    public void downloadAndInstall(String apkUrl, int targetVersionCode) {
        if (isDownloading) {
            Log.w(TAG, "Update already in progress, skipping duplicated request.");
            return;
        }

        try {
            int currentVersionCode = context.getPackageManager().getPackageInfo(context.getPackageName(),
                    0).versionCode;

            if (targetVersionCode != -1 && targetVersionCode <= currentVersionCode) {
                Log.i(TAG, "✅ App is already up-to-date (Current: " + currentVersionCode + " >= Target: "
                        + targetVersionCode + "). Skipping download.");
                return;
            }

            Log.i(TAG, "🚀 Starting update: v" + currentVersionCode + " -> v" + targetVersionCode);

        } catch (Exception e) {
            Log.w(TAG, "Failed to check version code, proceeding with update anyway: " + e.getMessage());
        }

        isDownloading = true;
        Log.i(TAG, "Starting update download: " + apkUrl);

        Request request = new Request.Builder().url(apkUrl).build();

        client.newCall(request).enqueue(new Callback() {
            @Override
            public void onFailure(Call call, IOException e) {
                isDownloading = false;
                Log.e(TAG, "Update download failed", e);
            }

            @Override
            public void onResponse(Call call, Response response) throws IOException {
                if (!response.isSuccessful()) {
                    isDownloading = false;
                    Log.e(TAG, "Update download failed with HTTP " + response.code());
                    return;
                }

                File file = new File(context.getCacheDir(), "update.apk");
                try (InputStream is = response.body().byteStream();
                        FileOutputStream fos = new FileOutputStream(file)) {

                    byte[] buffer = new byte[8192];
                    int len;
                    while ((len = is.read(buffer)) != -1) {
                        fos.write(buffer, 0, len);
                    }
                    fos.flush();

                    Log.i(TAG, "Download complete. Starting install...");
                    installApk(file);

                } catch (Exception e) {
                    isDownloading = false;
                    Log.e(TAG, "Error saving update", e);
                }
            }
        });
    }

    private void installApk(File file) {
        try {
            PackageInstaller installer = context.getPackageManager().getPackageInstaller();
            PackageInstaller.SessionParams params = new PackageInstaller.SessionParams(
                    PackageInstaller.SessionParams.MODE_FULL_INSTALL);

            if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.O) {
                params.setInstallReason(android.content.pm.PackageManager.INSTALL_REASON_POLICY);
            }

            // Allow silent install (Device Owner requires setting the package name)
            params.setAppPackageName(context.getPackageName());

            int sessionId = installer.createSession(params);
            PackageInstaller.Session session = installer.openSession(sessionId);

            try (OutputStream out = session.openWrite("COSU_Update", 0, -1);
                    InputStream in = new java.io.FileInputStream(file)) {

                byte[] buffer = new byte[65536];
                int c;
                while ((c = in.read(buffer)) != -1) {
                    out.write(buffer, 0, c);
                }
                session.fsync(out);
            }

            // Create pending intent for result
            Intent intent = new Intent(context, AdminReceiver.class);
            intent.setAction("com.securefinance.emilock.admin.UPDATE_COMPLETE");

            android.app.PendingIntent pendingIntent = android.app.PendingIntent.getBroadcast(
                    context, 0, intent,
                    android.app.PendingIntent.FLAG_UPDATE_CURRENT | android.app.PendingIntent.FLAG_MUTABLE);

            session.commit(pendingIntent.getIntentSender());
            Log.i(TAG, "Install session committed");

        } catch (Exception e) {
            isDownloading = false;
            Log.e(TAG, "Install failed", e);
        }
    }
}
