const { getApkChecksum } = require('./backend/utils/checksum');
const path = require('path');

try {
    const apkPath = path.join(__dirname, 'backend/public/apk/admin-dpc-v3.10.5.apk');
    console.log('Checking APK at:', apkPath);
    const checksum = getApkChecksum(apkPath);
    console.log('APK Checksum:', checksum);
} catch (e) {
    console.error('Error:', e.message);
}
