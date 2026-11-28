// Applies Baitna's icons, splash and permissions to the generated Capacitor Android project.
import fs from 'fs';
const mf = 'android/app/src/main/AndroidManifest.xml';
let x = fs.readFileSync(mf, 'utf8');
if (!x.includes('USE_BIOMETRIC')) {
  x = x.replace('<uses-permission android:name="android.permission.INTERNET" />', `<uses-permission android:name="android.permission.INTERNET" />
    <uses-permission android:name="android.permission.POST_NOTIFICATIONS" />
    <uses-permission android:name="android.permission.SCHEDULE_EXACT_ALARM" />
    <uses-permission android:name="android.permission.USE_EXACT_ALARM" />
    <uses-permission android:name="android.permission.RECEIVE_BOOT_COMPLETED" />
    <uses-permission android:name="android.permission.WAKE_LOCK" />
    <uses-permission android:name="android.permission.VIBRATE" />
    <uses-permission android:name="android.permission.USE_BIOMETRIC" />
    <uses-permission android:name="android.permission.RECORD_AUDIO" />
    <uses-permission android:name="android.permission.REQUEST_INSTALL_PACKAGES" />

    <queries>
        <intent>
            <action android:name="android.intent.action.TTS_SERVICE" />
        </intent>
        <intent>
            <action android:name="android.speech.RecognitionService" />
        </intent>
    </queries>`);
  fs.writeFileSync(mf, x);
}
console.log('android prepared');

// Fixed signing key (so every new build installs as an update over the old one) + growing version number.
const gradle = 'android/app/build.gradle';
let g = fs.readFileSync(gradle, 'utf8');
const run = parseInt(process.env.GITHUB_RUN_NUMBER || '1', 10);
g = g.replace(/versionCode \d+/, 'versionCode ' + (100 + run)).replace(/versionName "[^"]*"/, 'versionName "1.' + run + '"');
if (!g.includes('signingConfigs')) {
  g = g.replace('    buildTypes {', `    signingConfigs {
        family {
            storeFile file('../../baitna.keystore')
            storePassword 'baitna-family-2026'
            keyAlias 'baitna'
            keyPassword 'baitna-family-2026'
        }
    }
    buildTypes {
        debug {
            signingConfig signingConfigs.family
        }`);
}
fs.writeFileSync(gradle, g);
console.log('signing + version set:', 100 + run);

// Native contact picker (one contact, once — no permanent contacts permission).
const pkg = JSON.parse(fs.readFileSync('capacitor.config.json', 'utf8')).appId;
const javaDir = 'android/app/src/main/java/' + pkg.replace(/\./g, '/');
fs.writeFileSync(javaDir + '/ContactPickerPlugin.java', `package ${pkg};

import android.app.Activity;
import android.content.Intent;
import android.database.Cursor;
import android.net.Uri;
import android.provider.ContactsContract;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "ContactPicker")
public class ContactPickerPlugin extends Plugin {
    @PluginMethod
    public void pick(PluginCall call) {
        Intent intent = new Intent(Intent.ACTION_PICK, ContactsContract.CommonDataKinds.Phone.CONTENT_URI);
        startActivityForResult(call, intent, "picked");
    }

    @ActivityCallback
    private void picked(PluginCall call, ActivityResult result) {
        if (call == null) return;
        if (result.getResultCode() != Activity.RESULT_OK || result.getData() == null || result.getData().getData() == null) {
            call.reject("cancelled");
            return;
        }
        Uri uri = result.getData().getData();
        String[] projection = { ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME, ContactsContract.CommonDataKinds.Phone.NUMBER };
        Cursor cursor = null;
        try {
            cursor = getContext().getContentResolver().query(uri, projection, null, null, null);
            if (cursor != null && cursor.moveToFirst()) {
                JSObject ret = new JSObject();
                ret.put("name", cursor.getString(0));
                ret.put("phone", cursor.getString(1));
                call.resolve(ret);
                return;
            }
            call.reject("not found");
        } catch (Exception e) {
            call.reject(e.getMessage() == null ? "error" : e.getMessage());
        } finally {
            if (cursor != null) cursor.close();
        }
    }
}
`);
// In-app updater: downloads the new APK into the app's cache and opens Android's install screen (one tap).
fs.writeFileSync(javaDir + '/ApkInstallerPlugin.java', `package ${pkg};

import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;

@CapacitorPlugin(name = "ApkInstaller")
public class ApkInstallerPlugin extends Plugin {
    @PluginMethod
    public void install(PluginCall call) {
        final String url = call.getString("url");
        if (url == null || !url.startsWith("https://github.com/")) { call.reject("bad url"); return; }
        if (Build.VERSION.SDK_INT >= 26 && !getContext().getPackageManager().canRequestPackageInstalls()) {
            Intent s = new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + getContext().getPackageName()));
            s.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(s);
            JSObject r = new JSObject();
            r.put("needsPermission", true);
            call.resolve(r);
            return;
        }
        new Thread(() -> {
            HttpURLConnection c = null;
            try {
                String u = url;
                for (int i = 0; i < 6; i++) {
                    c = (HttpURLConnection) new URL(u).openConnection();
                    c.setInstanceFollowRedirects(false);
                    c.setConnectTimeout(20000);
                    c.setReadTimeout(60000);
                    int code = c.getResponseCode();
                    if (code >= 300 && code < 400) { u = c.getHeaderField("Location"); c.disconnect(); c = null; continue; }
                    if (code != 200) throw new Exception("http " + code);
                    break;
                }
                if (c == null) throw new Exception("too many redirects");
                long total = c.getContentLengthLong();
                File f = new File(getContext().getCacheDir(), "baitna-update.apk");
                try (InputStream in = c.getInputStream(); OutputStream out = new FileOutputStream(f)) {
                    byte[] buf = new byte[65536];
                    long done = 0; int n; int last = -1;
                    while ((n = in.read(buf)) > 0) {
                        out.write(buf, 0, n);
                        done += n;
                        if (total > 0) {
                            int p = (int) (done * 100 / total);
                            if (p != last) { last = p; JSObject ev = new JSObject(); ev.put("p", p); notifyListeners("progress", ev); }
                        }
                    }
                }
                Uri uri = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", f);
                Intent i = new Intent(Intent.ACTION_VIEW);
                i.setDataAndType(uri, "application/vnd.android.package-archive");
                i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
                getContext().startActivity(i);
                call.resolve();
            } catch (Exception e) {
                call.reject(e.getMessage() == null ? "error" : e.getMessage());
            } finally {
                if (c != null) c.disconnect();
            }
        }).start();
    }
}
`);
const mainAct = javaDir + '/MainActivity.java';
let ma = fs.readFileSync(mainAct, 'utf8');
if (!ma.includes('ContactPickerPlugin')) {
  ma = ma.replace(/public class MainActivity extends BridgeActivity\s*\{\s*\}/, `public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(android.os.Bundle savedInstanceState) {
        registerPlugin(ContactPickerPlugin.class);
        registerPlugin(ApkInstallerPlugin.class);
        super.onCreate(savedInstanceState);
    }
}`);
  if (ma.includes('ContactPickerPlugin')) fs.writeFileSync(mainAct, ma);
  else { console.warn('WARNING: could not patch MainActivity; contact picker + in-app updater disabled'); fs.unlinkSync(javaDir + '/ContactPickerPlugin.java'); fs.unlinkSync(javaDir + '/ApkInstallerPlugin.java'); }
}
console.log('contact picker + in-app updater added');
