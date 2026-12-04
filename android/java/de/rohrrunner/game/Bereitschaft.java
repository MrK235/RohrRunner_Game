package de.rohrrunner.game;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;

import org.json.JSONArray;
import org.json.JSONObject;

import java.lang.reflect.Constructor;

/**
 * Bereitschaft: lokale Benachrichtigungen für Notdienst, Wartung und Energie-Check.
 * Das Spiel plant die nächsten Ereignisse (plane), Android weckt zum Zeitpunkt diesen
 * Empfänger, der die Benachrichtigung zeigt. Nach einem Neustart des Geräts wird neu geplant.
 * Es gibt keinen Server und keine Internetverbindung: alles bleibt auf dem Gerät.
 */
public class Bereitschaft extends BroadcastReceiver {
    static final String PREFS = "bereitschaft";
    static final String KANAL = "bereitschaft";
    static final String EXTRA_ID = "ereignis";
    // PendingIntent.FLAG_IMMUTABLE (API 23), ab Android 12 Pflicht
    private static final int IMMUTABLE = 0x04000000;

    @Override
    public void onReceive(Context ctx, Intent intent) {
        String aktion = intent.getAction();
        if (Intent.ACTION_BOOT_COMPLETED.equals(aktion) || "android.intent.action.MY_PACKAGE_REPLACED".equals(aktion)) {
            SharedPreferences p = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
            plane(ctx, p.getString("plan", "[]"));
            return;
        }
        zeige(ctx, intent.getStringExtra(EXTRA_ID), intent.getStringExtra("titel"), intent.getStringExtra("text"));
    }

    /** Ersetzt alle geplanten Benachrichtigungen. json: [{id, zeit (ms), titel, text}] */
    static void plane(Context ctx, String json) {
        SharedPreferences p = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;
        try {
            JSONArray alt = new JSONArray(p.getString("plan", "[]"));
            for (int i = 0; i < alt.length(); i++) am.cancel(absicht(ctx, alt.getJSONObject(i)));
        } catch (Exception ignored) { }
        JSONArray neu;
        try { neu = new JSONArray(json); } catch (Exception e) { neu = new JSONArray(); }
        long jetzt = System.currentTimeMillis();
        JSONArray behalten = new JSONArray();
        for (int i = 0; i < neu.length(); i++) {
            try {
                JSONObject e = neu.getJSONObject(i);
                long zeit = e.getLong("zeit");
                if (zeit <= jetzt) continue;
                // ungenauer Wecker reicht (spart Akku, braucht keine Sonderberechtigung)
                am.set(AlarmManager.RTC_WAKEUP, zeit, absicht(ctx, e));
                behalten.put(e);
            } catch (Exception ignored) { }
        }
        p.edit().putString("plan", behalten.toString()).apply();
    }

    private static PendingIntent absicht(Context ctx, JSONObject e) throws Exception {
        Intent i = new Intent(ctx, Bereitschaft.class);
        i.setAction("de.rohrrunner.game.ERINNERUNG." + e.getString("id"));
        i.putExtra(EXTRA_ID, e.getString("id"));
        i.putExtra("titel", e.optString("titel", "RohrRunner"));
        i.putExtra("text", e.optString("text", ""));
        return PendingIntent.getBroadcast(ctx, e.getString("id").hashCode(), i, PendingIntent.FLAG_UPDATE_CURRENT | IMMUTABLE);
    }

    static void kanal(Context ctx) {
        if (Build.VERSION.SDK_INT < 26) return;
        try {
            NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
            Class<?> c = Class.forName("android.app.NotificationChannel");
            Constructor<?> k = c.getConstructor(String.class, CharSequence.class, int.class);
            Object ch = k.newInstance(KANAL, "Bereitschaft (Notdienst, Wartung)", 4 /* IMPORTANCE_HIGH */);
            c.getMethod("setDescription", String.class).invoke(ch, "Störungen, Wartungen und Energie-Checks deiner Anlage");
            nm.getClass().getMethod("createNotificationChannel", c).invoke(nm, ch);
        } catch (Exception ignored) { }
    }

    static void zeige(Context ctx, String id, String titel, String text) {
        kanal(ctx);
        NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null || id == null) return;
        Intent oeffnen = new Intent(ctx, MainActivity.class);
        oeffnen.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        oeffnen.putExtra(EXTRA_ID, id);
        PendingIntent pi = PendingIntent.getActivity(ctx, id.hashCode(), oeffnen, PendingIntent.FLAG_UPDATE_CURRENT | IMMUTABLE);
        Notification.Builder b = new Notification.Builder(ctx)
            .setSmallIcon(R.drawable.ic_stat)
            .setContentTitle(titel)
            .setContentText(text)
            .setStyle(new Notification.BigTextStyle().bigText(text))
            .setColor(0xFF38BFE0)
            .setAutoCancel(true)
            .setCategory(Notification.CATEGORY_REMINDER)
            .setPriority(Notification.PRIORITY_HIGH)
            .setContentIntent(pi);
        if (Build.VERSION.SDK_INT >= 26) {
            try { b.getClass().getMethod("setChannelId", String.class).invoke(b, KANAL); } catch (Exception ignored) { }
        }
        nm.notify(id.hashCode(), b.build());
    }
}
