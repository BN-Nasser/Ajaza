package expo.modules.ajazanative

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.os.Build
import androidx.core.app.NotificationCompat
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import org.json.JSONObject

class AjazaNativeModule : Module() {
  private val ctx: Context
    get() = requireNotNull(appContext.reactContext) { "no react context" }

  override fun definition() = ModuleDefinition {
    Name("AjazaNative")

    Events("onUpdateProgress")

    /**
     * The APK update, on this side of the bridge: download, hash, verify and hand to the
     * installer, all on one background thread. Resolves with what happened so the screen can
     * say it plainly.
     */
    AsyncFunction("installUpdate") { url: String, sha256: String, versionCode: Int, fileName: String ->
      val result = Updater.install(
        ctx,
        url,
        sha256,
        versionCode.toLong(),
        fileName,
        onPhase = { phase -> sendEvent("onUpdateProgress", mapOf("phase" to phase)) },
        onBytes = { got, total ->
          sendEvent("onUpdateProgress", mapOf("phase" to Updater.PHASE_DOWNLOAD, "bytes" to got, "total" to total))
        },
      )
      mapOf(
        "ok" to result.ok,
        "reason" to result.reason,
        "reused" to result.reused,
        "path" to result.path,
      )
    }

    /**
     * The version code Android has installed. An over-the-air bundle can be older than the APK
     * under it, so the update check compares the manifest against this, never against the
     * version constant compiled into the bundle.
     */
    Function("installedVersionCode") {
      val info = ctx.packageManager.getPackageInfo(ctx.packageName, 0)
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) info.longVersionCode.toDouble() else info.versionCode.toDouble()
    }

    // The home screen widget is a native view, so the app hands it a small
    // snapshot of the plan and the widget draws it. Everything it shows is
    // computed in TypeScript; this only stores it and asks launchers to redraw.
    Function("setWidget") { payload: String ->
      val prefs = ctx.getSharedPreferences(WIDGET_PREFS, Context.MODE_PRIVATE)
      prefs.edit().putString(WIDGET_PAYLOAD, payload).apply()
      refreshWidgets()
      true
    }

    // A countdown that ticks on its own: the notification carries a target
    // time and the system counts down to it, so the app does not have to run.
    Function("showCountdown") { title: String, body: String, targetAt: Double ->
      postCountdown(title, body, targetAt.toLong())
      true
    }

    Function("hideCountdown") {
      val manager = ctx.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
      manager.cancel(COUNTDOWN_ID)
      true
    }

    Function("clearWidget") {
      ctx.getSharedPreferences(WIDGET_PREFS, Context.MODE_PRIVATE).edit().clear().apply()
      refreshWidgets()
      true
    }
  }

  private fun refreshWidgets() {
    val manager = AppWidgetManager.getInstance(ctx)
    val ids = manager.getAppWidgetIds(ComponentName(ctx, AjazaWidgetProvider::class.java))
    if (ids.isEmpty()) return
    val intent = Intent(ctx, AjazaWidgetProvider::class.java).apply {
      action = AppWidgetManager.ACTION_APPWIDGET_UPDATE
      putExtra(AppWidgetManager.EXTRA_APPWIDGET_IDS, ids)
    }
    ctx.sendBroadcast(intent)
  }

  private fun postCountdown(title: String, body: String, targetAt: Long) {
    val manager = ctx.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      val channel = NotificationChannel(
        COUNTDOWN_CHANNEL,
        "العدّاد",
        NotificationManager.IMPORTANCE_LOW
      ).apply {
        description = "عدّاد تنازلي لآخر يوم في المدة"
        setShowBadge(false)
      }
      manager.createNotificationChannel(channel)
    }

    val launch = ctx.packageManager.getLaunchIntentForPackage(ctx.packageName)
    val flags = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
    } else {
      PendingIntent.FLAG_UPDATE_CURRENT
    }
    val content = launch?.let { PendingIntent.getActivity(ctx, 0, it, flags) }

    val builder = NotificationCompat.Builder(ctx, COUNTDOWN_CHANNEL)
      .setSmallIcon(ctx.applicationInfo.icon)
      .setContentTitle(title)
      .setContentText(body)
      .setOngoing(true)
      .setOnlyAlertOnce(true)
      .setShowWhen(true)
      .setWhen(targetAt)
      .setUsesChronometer(true)
      .setSilent(true)
      .setPriority(NotificationCompat.PRIORITY_LOW)
      .setCategory(NotificationCompat.CATEGORY_PROGRESS)
      .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)

    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
      builder.setChronometerCountDown(true)
    }
    // The countdown ends when the period does. Without this it keeps counting past its target and
    // reads as a negative time until the app is opened again, so the notification takes itself away
    // at the moment it reaches zero.
    val left = targetAt - System.currentTimeMillis()
    if (left > 0) builder.setTimeoutAfter(left)
    if (content != null) builder.setContentIntent(content)

    manager.notify(COUNTDOWN_ID, builder.build())
  }

  companion object {
    const val WIDGET_PREFS = "ajaza_widget"
    const val WIDGET_PAYLOAD = "payload"
    private const val COUNTDOWN_CHANNEL = "ajaza_countdown"
    private const val COUNTDOWN_ID = 4711
  }
}
