package fr.sobrik.belze;

import android.Manifest;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import androidx.core.content.ContextCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.lang.ref.WeakReference;

/**
 * Pont entre la page Belzé et le service de réveil hors ligne (écran éteint).
 */
@CapacitorPlugin(
    name = "Reveil",
    permissions = {
        @Permission(strings = { Manifest.permission.RECORD_AUDIO }, alias = "micro"),
        @Permission(strings = { Manifest.permission.POST_NOTIFICATIONS }, alias = "notif")
    }
)
public class ReveilPlugin extends Plugin {

    private static final String PREFS = "belze_reveil";
    private static final String KEY_ACTIF = "actif";
    private static WeakReference<ReveilPlugin> instance;
    private static volatile boolean reveilEnAttente = false;

    @Override
    public void load() {
        instance = new WeakReference<>(this);
        if (estActif(getContext())) {
            demarrerService(getContext(), ReveilService.ACTION_PAUSE);
        }
        if (reveilEnAttente) {
            reveilEnAttente = false;
            notifyListeners("reveil", new JSObject());
        }
    }

    public static boolean estActif(Context ctx) {
        SharedPreferences sp = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        return sp.getBoolean(KEY_ACTIF, false);
    }

    public static void notifierReveil() {
        ReveilPlugin p = instance != null ? instance.get() : null;
        if (p != null) {
            p.notifyListeners("reveil", new JSObject());
        } else {
            reveilEnAttente = true;
        }
    }

    public static void demarrerService(Context ctx, String action) {
        Intent it = new Intent(ctx, ReveilService.class);
        it.setAction(action);
        if (ReveilService.ACTION_STOP.equals(action)) {
            ctx.stopService(it);
        } else {
            ContextCompat.startForegroundService(ctx, it);
        }
    }

    @PluginMethod
    public void etat(PluginCall call) {
        JSObject r = new JSObject();
        r.put("actif", estActif(getContext()));
        call.resolve(r);
    }

    @PluginMethod
    public void activer(PluginCall call) {
        boolean on = Boolean.TRUE.equals(call.getBoolean("actif", false));
        if (!on) {
            sauver(false);
            demarrerService(getContext(), ReveilService.ACTION_STOP);
            JSObject r = new JSObject();
            r.put("ok", true);
            call.resolve(r);
            return;
        }
        if (getPermissionState("micro") != PermissionState.GRANTED) {
            requestPermissionForAlias("micro", call, "apresMicro");
            return;
        }
        if (Build.VERSION.SDK_INT >= 33 && getPermissionState("notif") != PermissionState.GRANTED) {
            requestPermissionForAlias("notif", call, "apresNotif");
            return;
        }
        finaliserActivation(call);
    }

    @PermissionCallback
    private void apresMicro(PluginCall call) {
        if (getPermissionState("micro") != PermissionState.GRANTED) {
            JSObject r = new JSObject();
            r.put("ok", false);
            r.put("erreur", "autorisation micro refusée");
            call.resolve(r);
            return;
        }
        if (Build.VERSION.SDK_INT >= 33 && getPermissionState("notif") != PermissionState.GRANTED) {
            requestPermissionForAlias("notif", call, "apresNotif");
            return;
        }
        finaliserActivation(call);
    }

    @PermissionCallback
    private void apresNotif(PluginCall call) {
        if (Build.VERSION.SDK_INT >= 33 && getPermissionState("notif") != PermissionState.GRANTED) {
            JSObject r = new JSObject();
            r.put("ok", false);
            r.put("erreur", "autorisation de notification refusée");
            call.resolve(r);
            return;
        }
        finaliserActivation(call);
    }

    private void finaliserActivation(PluginCall call) {
        sauver(true);
        demarrerService(getContext(), ReveilService.ACTION_START);
        JSObject r = new JSObject();
        r.put("ok", true);
        call.resolve(r);
    }

    private void sauver(boolean on) {
        getContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE)
                .edit().putBoolean(KEY_ACTIF, on).apply();
    }
}
