package fr.sobrik.belze;

import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import android.os.Bundle;
import android.view.WindowManager;
import android.Manifest;
import android.content.pm.PackageManager;
import android.webkit.PermissionRequest;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebView;
import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.contract.ActivityResultContracts;
import androidx.appcompat.app.AlertDialog;
import androidx.core.content.ContextCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.BridgeWebChromeClient;
import com.getcapacitor.WebViewListener;
import java.io.File;
import java.io.FileOutputStream;
import java.io.PrintWriter;
import java.io.StringWriter;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

// Belzé : la page belzebuth.vercel.app en plein écran, écran toujours allumé, avec l'oreille native (EcoutePlugin).
// Filet de sécurité : si l'appli plante, la cause est gardée et affichée à l'ouverture suivante (bouton « Copier »).
// Si la page s'arrête (manque de mémoire), on la relance au lieu de fermer l'appli.
public class MainActivity extends BridgeActivity {

    public static volatile boolean appAuPremierPlan = false;
    private static final String TRACE = "belze-plantage.txt";
    private static long relanceA = 0;
    private static int relances = 0;

    // ---- Caméra et micro demandés par la page ----
    // Capacitor plante quand la page demande la caméra et le micro en même temps (« grant() déjà appelé »).
    // Ici : si Android a déjà donné l'accès, on accorde tout de suite ; sinon on garde les demandes,
    // on pose la question une seule fois, puis on répond à toutes, sans jamais répondre deux fois.
    private final List<PermissionRequest> enAttente = new ArrayList<>();
    private boolean questionPosee = false;
    private final ActivityResultLauncher<String[]> demandeAcces = registerForActivityResult(
        new ActivityResultContracts.RequestMultiplePermissions(), res -> {
            questionPosee = false;
            List<PermissionRequest> l = new ArrayList<>(enAttente);
            enAttente.clear();
            for (PermissionRequest r : l) repondre(r);
        });

    private String[] accesNecessaires(PermissionRequest r) {
        List<String> res = Arrays.asList(r.getResources()), p = new ArrayList<>();
        if (res.contains(PermissionRequest.RESOURCE_VIDEO_CAPTURE)) p.add(Manifest.permission.CAMERA);
        if (res.contains(PermissionRequest.RESOURCE_AUDIO_CAPTURE)) p.add(Manifest.permission.RECORD_AUDIO);
        return p.toArray(new String[0]);
    }

    private boolean accorde(String[] perms) {
        for (String p : perms) if (ContextCompat.checkSelfPermission(this, p) != PackageManager.PERMISSION_GRANTED) return false;
        return true;
    }

    private void repondre(PermissionRequest r) {
        try {
            if (accorde(accesNecessaires(r))) r.grant(r.getResources()); else r.deny();
        } catch (IllegalStateException deja) { /* la page a déjà eu sa réponse */ }
    }

    private void demandePage(PermissionRequest r) {
        String[] perms = accesNecessaires(r);
        if (perms.length == 0 || accorde(perms)) { repondre(r); return; }
        enAttente.add(r);
        if (!questionPosee) {
            questionPosee = true;
            demandeAcces.launch(new String[] { Manifest.permission.CAMERA, Manifest.permission.RECORD_AUDIO });
        }
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        filetDeSecurite();
        registerPlugin(EcoutePlugin.class); // avant super.onCreate
        registerPlugin(ReveilPlugin.class);
        super.onCreate(savedInstanceState);
        if (Build.VERSION.SDK_INT >= 27) {
            setShowWhenLocked(true);
            setTurnScreenOn(true);
        }
        try {
            getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            pleinEcran();
        } catch (Throwable t) { noter("Plein écran", t); }
        try {
            if (bridge != null) bridge.getWebView().setWebChromeClient(new BridgeWebChromeClient(bridge) {
                @Override
                public void onPermissionRequest(PermissionRequest request) { demandePage(request); }

                @Override
                public void onPermissionRequestCanceled(PermissionRequest request) { enAttente.remove(request); }
            });
        } catch (Throwable t) { noter("Accès caméra et micro", t); }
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
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        verifierReveilIntent(intent);
    }

    @Override
    public void onResume() {
        super.onResume();
        appAuPremierPlan = true;
        if (ReveilPlugin.estActif(this)) {
            ReveilPlugin.demarrerService(this, ReveilService.ACTION_PAUSE);
        }
        verifierReveilIntent(getIntent());
    }

    @Override
    public void onPause() {
        appAuPremierPlan = false;
        if (ReveilPlugin.estActif(this)) {
            ReveilPlugin.demarrerService(this, ReveilService.ACTION_RESUME);
        }
        super.onPause();
    }

    private void verifierReveilIntent(Intent it) {
        if (it != null && it.getBooleanExtra("reveil_auto", false)) {
            it.removeExtra("reveil_auto");
            ReveilPlugin.notifierReveil();
        }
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
