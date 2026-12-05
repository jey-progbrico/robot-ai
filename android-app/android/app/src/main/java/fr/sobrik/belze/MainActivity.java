package fr.sobrik.belze;

import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.os.Build;
import android.os.Bundle;
import android.view.WindowManager;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebView;
import androidx.appcompat.app.AlertDialog;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.WebViewListener;
import java.io.File;
import java.io.FileOutputStream;
import java.io.PrintWriter;
import java.io.StringWriter;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;

// Belzé : la page belzebuth.vercel.app en plein écran, écran toujours allumé, avec l'oreille native (EcoutePlugin).
// Filet de sécurité : si l'appli plante, la cause est gardée et affichée à l'ouverture suivante (bouton « Copier »).
// Si la page s'arrête (manque de mémoire), on la relance au lieu de fermer l'appli.
public class MainActivity extends BridgeActivity {

    private static final String TRACE = "belze-plantage.txt";
    private static long relanceA = 0;
    private static int relances = 0;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        filetDeSecurite();
        registerPlugin(EcoutePlugin.class); // avant super.onCreate
        super.onCreate(savedInstanceState);
        try {
            getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            pleinEcran();
        } catch (Throwable t) { noter("Plein écran", t); }
        try {
            if (bridge != null) bridge.addWebViewListener(new WebViewListener() {
                @Override
                public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
                    boolean plante = Build.VERSION.SDK_INT >= 26 && detail != null && detail.didCrash();
                    long now = System.currentTimeMillis();
                    if (now - relanceA > 60000) relances = 0;
                    relanceA = now; relances++;
                    ecrire("La page s'est arrêtée (" + (plante ? "plantage du moteur de la page" : "manque de mémoire") + "), relance n° " + relances + ".");
                    if (relances <= 3) runOnUiThread(MainActivity.this::recreate); else finish();
                    return true; // ne pas fermer l'appli
                }
            });
        } catch (Throwable t) { noter("Surveillance de la page", t); }
        montrerDernierPlantage();
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) { try { pleinEcran(); } catch (Throwable ignored) {} }
    }

    // barres d'état et de navigation cachées ; un glissement depuis le bord les fait réapparaître un instant
    private void pleinEcran() {
        WindowCompat.setDecorFitsSystemWindows(getWindow(), false);
        WindowInsetsControllerCompat c = WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        c.hide(WindowInsetsCompat.Type.systemBars());
        c.setSystemBarsBehavior(WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
    }

    private void filetDeSecurite() {
        final Thread.UncaughtExceptionHandler avant = Thread.getDefaultUncaughtExceptionHandler();
        Thread.setDefaultUncaughtExceptionHandler((th, e) -> {
            noter("Plantage", e);
            if (avant != null) avant.uncaughtException(th, e);
        });
    }

    private void noter(String ou, Throwable e) {
        StringWriter sw = new StringWriter();
        e.printStackTrace(new PrintWriter(sw));
        ecrire(ou + " : " + sw);
    }

    private void ecrire(String texte) {
        String version = "?";
        try { version = getPackageManager().getPackageInfo(getPackageName(), 0).versionName; } catch (Exception ignored) {}
        try (FileOutputStream f = openFileOutput(TRACE, Context.MODE_PRIVATE)) {
            f.write(("Belzé " + version + " · Android " + Build.VERSION.RELEASE + " · " + Build.MODEL + "\n" + texte).getBytes(StandardCharsets.UTF_8));
        } catch (Exception ignored) {}
    }

    private void montrerDernierPlantage() {
        try {
            File f = new File(getFilesDir(), TRACE);
            if (!f.exists()) return;
            final String t = new String(Files.readAllBytes(f.toPath()), StandardCharsets.UTF_8);
            f.delete();
            new AlertDialog.Builder(this)
                .setTitle("Belzé a planté la dernière fois")
                .setMessage(t.length() > 2500 ? t.substring(0, 2500) : t)
                .setPositiveButton("Copier", (d, w) -> {
                    ClipboardManager cm = (ClipboardManager) getSystemService(Context.CLIPBOARD_SERVICE);
                    if (cm != null) cm.setPrimaryClip(ClipData.newPlainText("Belzé", t));
                })
                .setNegativeButton("Fermer", null)
                .show();
        } catch (Throwable ignored) {}
    }
}
