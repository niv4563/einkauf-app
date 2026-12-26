package ch.nivaram.einkauf;

import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.PackageInstaller;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import androidx.core.content.ContextCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;

/** Lädt eine veröffentlichte Version nur aus dem eigenen GitHub-Projekt und übergibt sie Android zur Installation.
    Android nimmt sie nur an, wenn sie mit demselben Schlüssel unterschrieben und nicht älter ist. */
@CapacitorPlugin(name = "AppUpdate")
public class AppUpdatePlugin extends Plugin {
    private static final String QUELLE = "https://github.com/niv4563/einkauf-app/releases/download/v";
    private static final String AKTION = "ch.nivaram.einkauf.INSTALLATION";
    private static final long MAX = 100L * 1024 * 1024;
    private boolean laeuft = false;
    private BroadcastReceiver empfaenger;

    @PluginMethod
    public void installieren(PluginCall call) {
        final String v = call.getString("version", "");
        if (v == null || !v.matches("\\d{1,3}\\.\\d{1,3}\\.\\d{1,3}")) { call.reject("Ungültige Version."); return; }
        if (!getContext().getPackageManager().canRequestPackageInstalls()) {
            Intent i = new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + getContext().getPackageName()));
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(i);
            JSObject o = new JSObject(); o.put("status", "erlaubnis"); call.resolve(o); return;
        }
        synchronized (this) { if (laeuft) { call.reject("Das Update läuft schon."); return; } laeuft = true; }
        new Thread(() -> lade(call, v)).start();
    }

    private void lade(PluginCall call, String v) {
        PackageInstaller pi = getContext().getPackageManager().getPackageInstaller();
        int id = -1;
        HttpURLConnection c = null;
        try {
            c = (HttpURLConnection) new URL(QUELLE + v + "/Einkauf-" + v + ".apk").openConnection();
            c.setConnectTimeout(20000); c.setReadTimeout(30000);
            if (c.getResponseCode() != 200) throw new Exception("Antwort " + c.getResponseCode());
            long gesamt = c.getContentLengthLong();
            if (gesamt > MAX) throw new Exception("Datei zu gross");
            PackageInstaller.SessionParams p = new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
            p.setAppPackageName(getContext().getPackageName());
            if (Build.VERSION.SDK_INT >= 31) p.setRequireUserAction(PackageInstaller.SessionParams.USER_ACTION_NOT_REQUIRED);
            id = pi.createSession(p);
            try (PackageInstaller.Session s = pi.openSession(id)) {
                long n = 0; int zuletzt = -1;
                try (InputStream in = c.getInputStream(); OutputStream out = s.openWrite("einkauf", 0, gesamt > 0 ? gesamt : -1)) {
                    byte[] b = new byte[65536]; int k;
                    while ((k = in.read(b)) > 0) {
                        out.write(b, 0, k); n += k;
                        if (n > MAX) throw new Exception("Datei zu gross");
                        int prozent = gesamt > 0 ? (int) Math.min(99, n * 100 / gesamt) : 0;
                        if (prozent != zuletzt) { zuletzt = prozent; melde(prozent); }
                    }
                    s.fsync(out);
                }
                if (gesamt > 0 && n != gesamt) throw new Exception("Download unvollständig");
                melde(100);
                warteAufErgebnis(call);
                Intent i = new Intent(AKTION).setPackage(getContext().getPackageName());
                int f = PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0);
                s.commit(PendingIntent.getBroadcast(getContext(), id, i, f).getIntentSender());
            }
        } catch (Exception e) {
            if (id >= 0) try { pi.abandonSession(id); } catch (Exception x) { /* schon beendet */ }
            fertig();
            call.reject("Das Update liess sich nicht laden. Prüfe die Internetverbindung und versuche es nochmals.", e);
        } finally { if (c != null) c.disconnect(); }
    }

    private void melde(int p) { JSObject o = new JSObject(); o.put("p", p); notifyListeners("fortschritt", o); }

    private synchronized void fertig() {
        laeuft = false;
        if (empfaenger != null) { try { getContext().unregisterReceiver(empfaenger); } catch (Exception e) { /* schon weg */ } empfaenger = null; }
    }

    private synchronized void warteAufErgebnis(PluginCall call) {
        empfaenger = new BroadcastReceiver() {
            @Override
            public void onReceive(Context ctx, Intent i) {
                int st = i.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE);
                if (st == PackageInstaller.STATUS_PENDING_USER_ACTION) {
                    Intent frage = i.getParcelableExtra(Intent.EXTRA_INTENT);
                    if (frage != null) { frage.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK); getContext().startActivity(frage); }
                    return;
                }
                fertig();
                if (st == PackageInstaller.STATUS_SUCCESS) call.resolve();
                else if (st == PackageInstaller.STATUS_FAILURE_ABORTED) call.reject("Das Update wurde abgebrochen. Du kannst es jederzeit nochmals starten.");
                else if (st == PackageInstaller.STATUS_FAILURE_STORAGE) call.reject("Auf dem Handy ist zu wenig Speicher frei.");
                else if (st == PackageInstaller.STATUS_FAILURE_BLOCKED) call.reject("Android hat die Installation blockiert. Auf Samsung kann das die Einstellung «Automatische Sperre» sein.");
                else call.reject("Android hat das Update nicht angenommen.");
            }
        };
        ContextCompat.registerReceiver(getContext(), empfaenger, new IntentFilter(AKTION), ContextCompat.RECEIVER_NOT_EXPORTED);
    }

    @Override
    protected void handleOnDestroy() { fertig(); }
}
