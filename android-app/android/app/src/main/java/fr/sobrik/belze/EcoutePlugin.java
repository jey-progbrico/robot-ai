package fr.sobrik.belze;

import android.Manifest;
import android.content.Context;
import android.content.Intent;
import android.media.AudioManager;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.util.ArrayList;

/**
 * L'oreille de Belzé dans l'application : la reconnaissance vocale d'Android (le même moteur Google que Chrome),
 * que la page appelle à la place de celle du navigateur (absente dans une application).
 * Événements vers la page : « resultat » {id, textes, final} et « fin » {id, erreur}.
 * Le petit bip de démarrage d'Android est coupé (sons des notifications et du système, et la musique si rien ne joue).
 */
@CapacitorPlugin(name = "Ecoute", permissions = { @Permission(strings = { Manifest.permission.RECORD_AUDIO }, alias = "micro") })
public class EcoutePlugin extends Plugin {

    private SpeechRecognizer reco;
    private int session = 0;
    private final Handler main = new Handler(Looper.getMainLooper());
    private final ArrayList<Integer> coupes = new ArrayList<>();

    @PluginMethod
    public void disponible(PluginCall call) {
        JSObject r = new JSObject();
        r.put("disponible", SpeechRecognizer.isRecognitionAvailable(getContext()));
        call.resolve(r);
    }

    @PluginMethod
    public void autorisation(PluginCall call) {
        if (getPermissionState("micro") == PermissionState.GRANTED) {
            call.resolve(accord(true));
        } else {
            requestPermissionForAlias("micro", call, "apresAutorisation");
        }
    }

    @PermissionCallback
    private void apresAutorisation(PluginCall call) {
        call.resolve(accord(getPermissionState("micro") == PermissionState.GRANTED));
    }

    private JSObject accord(boolean ok) {
        JSObject r = new JSObject();
        r.put("accorde", ok);
        return r;
    }

    @PluginMethod
    public void demarrer(PluginCall call) {
        final String langue = call.getString("langue", "fr-FR");
        final boolean partiel = Boolean.TRUE.equals(call.getBoolean("partiel", true));
        final boolean muet = Boolean.TRUE.equals(call.getBoolean("muet", true));
        final int alternatives = call.getInt("alternatives", 3);
        final int id = ++session;
        main.post(() -> {
            try {
                detruire();
                if (muet) couperBips();
                reco = SpeechRecognizer.createSpeechRecognizer(getContext());
                reco.setRecognitionListener(new Oreille(id));
                Intent it = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
                it.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
                it.putExtra(RecognizerIntent.EXTRA_LANGUAGE, langue);
                it.putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, partiel);
                it.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, alternatives);
                it.putExtra(RecognizerIntent.EXTRA_CALLING_PACKAGE, getContext().getPackageName());
                reco.startListening(it);
                JSObject r = new JSObject();
                r.put("id", id);
                call.resolve(r);
                if (muet) main.postDelayed(this::remettreBips, 900);
            } catch (Exception e) {
                remettreBips();
                call.reject(String.valueOf(e.getMessage()));
            }
        });
    }

    @PluginMethod
    public void arreter(PluginCall call) {
        main.post(() -> {
            try { if (reco != null) reco.stopListening(); } catch (Exception ignored) {}
            call.resolve();
        });
    }

    @PluginMethod
    public void annuler(PluginCall call) {
        session++;
        main.post(() -> {
            detruire();
            call.resolve();
        });
    }

    @Override
    protected void handleOnDestroy() {
        detruire();
        remettreBips();
    }

    private void detruire() {
        if (reco != null) {
            try { reco.cancel(); } catch (Exception ignored) {}
            try { reco.destroy(); } catch (Exception ignored) {}
            reco = null;
        }
    }

    private void couperBips() {
        AudioManager am = (AudioManager) getContext().getSystemService(Context.AUDIO_SERVICE);
        if (am == null) return;
        ArrayList<Integer> flux = new ArrayList<>();
        flux.add(AudioManager.STREAM_NOTIFICATION);
        flux.add(AudioManager.STREAM_SYSTEM);
        if (!am.isMusicActive()) flux.add(AudioManager.STREAM_MUSIC); // jamais pendant qu'il parle
        for (int s : flux) {
            try {
                if (!am.isStreamMute(s)) { am.adjustStreamVolume(s, AudioManager.ADJUST_MUTE, 0); coupes.add(s); }
            } catch (Exception ignored) {}
        }
    }

    private void remettreBips() {
        AudioManager am = (AudioManager) getContext().getSystemService(Context.AUDIO_SERVICE);
        if (am == null) return;
        for (int s : coupes) {
            try { am.adjustStreamVolume(s, AudioManager.ADJUST_UNMUTE, 0); } catch (Exception ignored) {}
        }
        coupes.clear();
    }

    private class Oreille implements RecognitionListener {
        private final int id;
        private boolean fini = false;

        Oreille(int id) { this.id = id; }

        private void textes(Bundle b, boolean fin) {
            if (id != session || b == null) return;
            ArrayList<String> l = b.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
            if (l == null || l.isEmpty()) return;
            JSObject r = new JSObject();
            r.put("id", id);
            r.put("textes", new JSArray(l));
            r.put("final", fin);
            notifyListeners("resultat", r);
        }

        private void terminer(String erreur) {
            if (fini) return;
            fini = true;
            if (id != session) return;
            JSObject r = new JSObject();
            r.put("id", id);
            r.put("erreur", erreur);
            notifyListeners("fin", r);
        }

        @Override public void onReadyForSpeech(Bundle params) {}
        @Override public void onBeginningOfSpeech() {}
        @Override public void onRmsChanged(float rmsdB) {}
        @Override public void onBufferReceived(byte[] buffer) {}
        @Override public void onEndOfSpeech() {}
        @Override public void onEvent(int eventType, Bundle params) {}
        @Override public void onPartialResults(Bundle b) { textes(b, false); }

        @Override
        public void onResults(Bundle b) {
            textes(b, true);
            terminer(null);
        }

        @Override
        public void onError(int error) {
            String e;
            switch (error) {
                case SpeechRecognizer.ERROR_NO_MATCH:
                case SpeechRecognizer.ERROR_SPEECH_TIMEOUT: e = "no-speech"; break;
                case SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS: e = "not-allowed"; break;
                case SpeechRecognizer.ERROR_NETWORK:
                case SpeechRecognizer.ERROR_NETWORK_TIMEOUT: e = "network"; break;
                case SpeechRecognizer.ERROR_CLIENT: e = "aborted"; break;
                case SpeechRecognizer.ERROR_RECOGNIZER_BUSY: e = "busy"; break;
                default: e = "audio-" + error;
            }
            terminer(e);
        }
    }
}
