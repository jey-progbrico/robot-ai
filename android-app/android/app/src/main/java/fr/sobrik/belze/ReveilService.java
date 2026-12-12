package fr.sobrik.belze;

import android.Manifest;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ServiceInfo;
import android.content.res.AssetManager;
import android.media.AudioFormat;
import android.media.AudioRecord;
import android.media.MediaRecorder;
import android.os.Build;
import android.os.IBinder;
import android.os.PowerManager;
import androidx.core.app.ActivityCompat;
import androidx.core.app.NotificationCompat;
import ai.onnxruntime.OnnxTensor;
import ai.onnxruntime.OrtEnvironment;
import ai.onnxruntime.OrtSession;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.nio.FloatBuffer;
import java.util.Collections;

/**
 * Service en premier plan pour le réveil hors ligne (« Belzé ») même écran éteint.
 * Pipeline openWakeWord : melspectrogram.onnx → embedding_model.onnx → belze.onnx.
 * Libère automatiquement le micro dès que l'application repasse au premier plan.
 */
public class ReveilService extends Service {

    public static final String ACTION_START = "fr.sobrik.belze.REVEIL_START";
    public static final String ACTION_STOP = "fr.sobrik.belze.REVEIL_STOP";
    public static final String ACTION_PAUSE = "fr.sobrik.belze.REVEIL_PAUSE";
    public static final String ACTION_RESUME = "fr.sobrik.belze.REVEIL_RESUME";

    private static final String CH_VEILLE = "belze_veille";
    private static final String CH_REVEIL = "belze_reveil";
    private static final int NOTIF_VEILLE = 4101;
    private static final int NOTIF_REVEIL = 4102;

    private static final int SAMPLE_RATE = 16000;
    private static final int CHUNK = 1280;          // 80 ms à 16 kHz
    private static final int MEL_BINS = 32;
    private static final int MEL_WIN = 76;
    private static final int EMB_DIM = 96;
    private static final int EMB_WIN = 16;
    private static final float SEUIL = 0.70f;

    private volatile boolean actif = false;
    private volatile boolean enPause = false;
    private Thread thread;
    private AudioRecord audio;

    private OrtEnvironment env;
    private OrtSession melSess;
    private OrtSession embSess;
    private OrtSession wakeSess;
    private String melIn, embIn, wakeIn;

    private final float[][] melBuf = new float[MEL_WIN][MEL_BINS];
    private int melCount = 0;
    private int melSinceEmb = 0;
    private final float[][] embBuf = new float[EMB_WIN][EMB_DIM];
    private int embCount = 0;
    private int hitsConsecutifs = 0;
    private long dernierReveil = 0;

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        String action = intent != null ? intent.getAction() : ACTION_START;
        if (ACTION_STOP.equals(action)) {
            arreterTout();
            stopSelf();
            return START_NOT_STICKY;
        }

        creerCanaux();
        demarrerNotification();

        if (ACTION_PAUSE.equals(action)) {
            enPause = true;
            arreterCapture();
            return START_STICKY;
        }

        if (ACTION_RESUME.equals(action)) {
            enPause = false;
            annulerNotifReveil();
        } else {
            // Au démarrage depuis les réglages, on reste en pause tant que l'appli est au premier plan
            enPause = MainActivity.appAuPremierPlan;
        }

        if (!enPause) {
            demarrerCapture();
        }
        return START_STICKY;
    }

    @Override
    public void onDestroy() {
        arreterTout();
        super.onDestroy();
    }

    private void creerCanaux() {
        if (Build.VERSION.SDK_INT < 26) return;
        NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;
        if (nm.getNotificationChannel(CH_VEILLE) == null) {
            NotificationChannel c = new NotificationChannel(CH_VEILLE, "Veille vocale Belzé", NotificationManager.IMPORTANCE_LOW);
            c.setShowBadge(false);
            c.setSound(null, null);
            nm.createNotificationChannel(c);
        }
        if (nm.getNotificationChannel(CH_REVEIL) == null) {
            NotificationChannel c = new NotificationChannel(CH_REVEIL, "Réveil Belzé", NotificationManager.IMPORTANCE_HIGH);
            c.setSound(null, null);
            nm.createNotificationChannel(c);
        }
    }

    private void demarrerNotification() {
        Intent open = new Intent(this, MainActivity.class);
        open.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        int pf = PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 23 ? PendingIntent.FLAG_IMMUTABLE : 0);
        PendingIntent pi = PendingIntent.getActivity(this, 0, open, pf);

        Notification n = new NotificationCompat.Builder(this, CH_VEILLE)
                .setSmallIcon(R.mipmap.ic_launcher)
                .setContentTitle("Belzé écoute en veille")
                .setContentText("Dis « Belzé » pour le réveiller (hors ligne)")
                .setOngoing(true)
                .setSilent(true)
                .setContentIntent(pi)
                .build();

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            startForeground(NOTIF_VEILLE, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE);
        } else {
            startForeground(NOTIF_VEILLE, n);
        }
    }

    private void annulerNotifReveil() {
        NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm != null) nm.cancel(NOTIF_REVEIL);
    }

    private synchronized void demarrerCapture() {
        if (actif || enPause) return;
        if (ActivityCompat.checkSelfPermission(this, Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) return;
        actif = true;
        thread = new Thread(this::boucleAudio, "BelzeWake");
        thread.start();
    }

    private synchronized void arreterCapture() {
        actif = false;
        AudioRecord a = audio;
        audio = null;
        if (a != null) {
            try { a.stop(); } catch (Exception ignored) {}
            try { a.release(); } catch (Exception ignored) {}
        }
        Thread t = thread;
        thread = null;
        if (t != null && t != Thread.currentThread()) {
            try { t.join(400); } catch (InterruptedException ignored) {}
        }
    }

    private void arreterTout() {
        arreterCapture();
        fermerOnnx();
        if (Build.VERSION.SDK_INT >= 24) stopForeground(STOP_FOREGROUND_REMOVE);
        else stopForeground(true);
    }

    private boolean chargerOnnx() {
        if (wakeSess != null) return true;
        try {
            env = OrtEnvironment.getEnvironment();
            OrtSession.SessionOptions opts = new OrtSession.SessionOptions();
            opts.setIntraOpNumThreads(1);
            AssetManager am = getAssets();
            melSess = env.createSession(lireAsset(am, "wake/melspectrogram.onnx"), opts);
            embSess = env.createSession(lireAsset(am, "wake/embedding_model.onnx"), opts);
            wakeSess = env.createSession(lireAsset(am, "wake/belze.onnx"), opts);
            melIn = melSess.getInputNames().iterator().next();
            embIn = embSess.getInputNames().iterator().next();
            wakeIn = wakeSess.getInputNames().iterator().next();
            return true;
        } catch (Throwable t) {
            fermerOnnx();
            return false;
        }
    }

    private void fermerOnnx() {
        try { if (melSess != null) melSess.close(); } catch (Exception ignored) {}
        try { if (embSess != null) embSess.close(); } catch (Exception ignored) {}
        try { if (wakeSess != null) wakeSess.close(); } catch (Exception ignored) {}
        melSess = embSess = wakeSess = null;
    }

    private byte[] lireAsset(AssetManager am, String nom) throws Exception {
        try (InputStream is = am.open(nom); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            byte[] buf = new byte[16384];
            int n;
            while ((n = is.read(buf)) != -1) out.write(buf, 0, n);
            return out.toByteArray();
        }
    }

    private void razTampons() {
        melCount = 0;
        melSinceEmb = 0;
        embCount = 0;
        hitsConsecutifs = 0;
    }

    private void boucleAudio() {
        if (!chargerOnnx()) {
            actif = false;
            return;
        }
        razTampons();

        int minBuf = AudioRecord.getMinBufferSize(SAMPLE_RATE, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT);
        int bufSize = Math.max(minBuf, CHUNK * 4);
        AudioRecord rec;
        try {
            rec = new AudioRecord(MediaRecorder.AudioSource.VOICE_RECOGNITION, SAMPLE_RATE, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT, bufSize);
            if (rec.getState() != AudioRecord.STATE_INITIALIZED) {
                rec.release();
                rec = new AudioRecord(MediaRecorder.AudioSource.MIC, SAMPLE_RATE, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT, bufSize);
            }
            if (rec.getState() != AudioRecord.STATE_INITIALIZED) {
                rec.release();
                actif = false;
                return;
            }
            audio = rec;
            rec.startRecording();
        } catch (Throwable t) {
            actif = false;
            return;
        }

        short[] pcm = new short[CHUNK];
        float[] fAudio = new float[CHUNK];
        float[] flatMel = new float[MEL_WIN * MEL_BINS];
        float[] flatEmb = new float[EMB_WIN * EMB_DIM];

        while (actif && !enPause) {
            int lu = 0;
            while (lu < CHUNK && actif && !enPause) {
                int r = rec.read(pcm, lu, CHUNK - lu);
                if (r <= 0) break;
                lu += r;
            }
            if (!actif || enPause || lu < CHUNK) break;

            for (int i = 0; i < CHUNK; i++) fAudio[i] = (float) pcm[i];

            try {
                float[] mels;
                try (OnnxTensor tIn = OnnxTensor.createTensor(env, FloatBuffer.wrap(fAudio), new long[]{1, CHUNK});
                     OrtSession.Result res = melSess.run(Collections.singletonMap(melIn, tIn))) {
                    FloatBuffer fb = ((OnnxTensor) res.get(0)).getFloatBuffer();
                    mels = new float[fb.remaining()];
                    fb.get(mels);
                }

                int frames = mels.length / MEL_BINS;
                for (int f = 0; f < frames; f++) {
                    if (melCount == MEL_WIN) {
                        for (int k = 0; k < MEL_WIN - 1; k++) System.arraycopy(melBuf[k + 1], 0, melBuf[k], 0, MEL_BINS);
                        melCount--;
                    }
                    int idx = melCount++;
                    for (int b = 0; b < MEL_BINS; b++) {
                        melBuf[idx][b] = mels[f * MEL_BINS + b] / 10.0f + 2.0f;
                    }
                    melSinceEmb++;

                    if (melCount == MEL_WIN && melSinceEmb >= 8) {
                        melSinceEmb = 0;
                        for (int r = 0; r < MEL_WIN; r++) {
                            System.arraycopy(melBuf[r], 0, flatMel, r * MEL_BINS, MEL_BINS);
                        }
                        float[] emb;
                        try (OnnxTensor tMel = OnnxTensor.createTensor(env, FloatBuffer.wrap(flatMel), new long[]{1, MEL_WIN, MEL_BINS, 1});
                             OrtSession.Result resEmb = embSess.run(Collections.singletonMap(embIn, tMel))) {
                            FloatBuffer fb = ((OnnxTensor) resEmb.get(0)).getFloatBuffer();
                            emb = new float[Math.min(EMB_DIM, fb.remaining())];
                            fb.get(emb);
                        }
                        if (emb.length == EMB_DIM) {
                            if (embCount == EMB_WIN) {
                                for (int k = 0; k < EMB_WIN - 1; k++) System.arraycopy(embBuf[k + 1], 0, embBuf[k], 0, EMB_DIM);
                                embCount--;
                            }
                            System.arraycopy(emb, 0, embBuf[embCount++], 0, EMB_DIM);

                            if (embCount == EMB_WIN) {
                                for (int r = 0; r < EMB_WIN; r++) {
                                    System.arraycopy(embBuf[r], 0, flatEmb, r * EMB_DIM, EMB_DIM);
                                }
                                float score;
                                try (OnnxTensor tEmb = OnnxTensor.createTensor(env, FloatBuffer.wrap(flatEmb), new long[]{1, EMB_WIN, EMB_DIM});
                                     OrtSession.Result resW = wakeSess.run(Collections.singletonMap(wakeIn, tEmb))) {
                                    FloatBuffer fb = ((OnnxTensor) resW.get(0)).getFloatBuffer();
                                    score = fb.remaining() > 0 ? fb.get(0) : 0f;
                                }
                                if (score >= SEUIL) {
                                    hitsConsecutifs++;
                                    long now = System.currentTimeMillis();
                                    if (hitsConsecutifs >= 2 && now - dernierReveil > 5000) {
                                        dernierReveil = now;
                                        hitsConsecutifs = 0;
                                        enPause = true;
                                        declencherReveil();
                                        break;
                                    }
                                } else {
                                    hitsConsecutifs = 0;
                                }
                            }
                        }
                    }
                }
            } catch (Throwable ignored) {}
        }

        try { rec.stop(); } catch (Exception ignored) {}
        try { rec.release(); } catch (Exception ignored) {}
        if (audio == rec) audio = null;
        actif = false;
    }

    @SuppressWarnings("deprecation")
    private void declencherReveil() {
        try {
            PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
            if (pm != null) {
                PowerManager.WakeLock wl = pm.newWakeLock(PowerManager.SCREEN_BRIGHT_WAKE_LOCK | PowerManager.ACQUIRE_CAUSES_WAKEUP, "belze:reveil");
                wl.acquire(5000);
            }
        } catch (Throwable ignored) {}

        Intent it = new Intent(this, MainActivity.class);
        it.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        it.putExtra("reveil_auto", true);

        int pf = PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 23 ? PendingIntent.FLAG_IMMUTABLE : 0);
        PendingIntent pi = PendingIntent.getActivity(this, 1, it, pf);

        NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm != null) {
            Notification n = new NotificationCompat.Builder(this, CH_REVEIL)
                    .setSmallIcon(R.mipmap.ic_launcher)
                    .setContentTitle("Belzé se réveille")
                    .setContentText("Il t’écoute…")
                    .setPriority(NotificationCompat.PRIORITY_HIGH)
                    .setCategory(NotificationCompat.CATEGORY_CALL)
                    .setAutoCancel(true)
                    .setTimeoutAfter(4500)
                    .setFullScreenIntent(pi, true)
                    .setContentIntent(pi)
                    .build();
            nm.notify(NOTIF_REVEIL, n);
        }

        try { startActivity(it); } catch (Throwable ignored) {}
    }
}
