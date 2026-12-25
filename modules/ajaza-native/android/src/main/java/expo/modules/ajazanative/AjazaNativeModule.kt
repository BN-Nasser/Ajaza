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
import org.json.JSONArray
import org.json.JSONObject

class AjazaNativeModule : Module() {
  private val ctx: Context
    get() = requireNotNull(appContext.reactContext) { "no react context" }

  override fun definition() = ModuleDefinition {
    Name("AjazaNative")

    Events("onUpdateProgress")

    /**
     * The APK update. The download runs in a foreground service, so it keeps going when the app
     * is not in front, and this call attaches to it: it reports progress until the service
     * reaches a phase that ends the attempt. Calling it again while the same file is coming down
     * attaches to the running download instead of starting a second one, which is what makes the
     * sheet recover when the app comes back.
     */
    AsyncFunction("installUpdate") { url: String, sha256: String, versionCode: Int, fileName: String ->
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && !ctx.packageManager.canRequestPackageInstalls()) {
        return@AsyncFunction mapOf("ok" to false, "reason" to "needPermission", "reused" to false, "path" to null, "phase" to "error")
      }
      // What the last attempt left behind must not be mistaken for this one.
      ctx.getSharedPreferences(UpdateService.PREFS, Context.MODE_PRIVATE).edit()
        .putString("phase", UpdateService.PHASE_DOWNLOAD)
        .putString("reason", null)
        .putLong("updatedAt", System.currentTimeMillis())
        .apply()
      UpdateService.start(ctx, url, sha256, versionCode.toLong(), fileName)
      var lastPhase = ""
      var lastBytes = -1L
      var lastStamp = 0L
      var idle = 0
      while (true) {
        val st = UpdateService.status(ctx)
        val phase = st["phase"] as? String ?: UpdateService.PHASE_IDLE
        val bytes = st["bytes"] as? Long ?: 0L
        val total = st["total"] as? Long ?: 0L
        if (phase == UpdateService.PHASE_DOWNLOAD) {
          if (bytes != lastBytes || lastPhase != phase) {
            lastBytes = bytes
            lastPhase = phase
            sendEvent("onUpdateProgress", mapOf("phase" to "download", "bytes" to bytes, "total" to total))
          }
        } else if (phase != lastPhase) {
          lastPhase = phase
          if (phase == UpdateService.PHASE_VERIFY) sendEvent("onUpdateProgress", mapOf("phase" to "verify"))
        }
        val stamp = st["updatedAt"] as? Long ?: 0L
        // Nothing running, nothing written for ten seconds: the service never got going, and
        // waiting on it would leave the sheet on a number that never moves.
        if (!UpdateService.isRunning() && (phase == UpdateService.PHASE_IDLE || phase == UpdateService.PHASE_DOWNLOAD) && stamp == lastStamp) {
          if (idle++ > 40) {
            return@AsyncFunction mapOf("ok" to false, "reason" to "download", "reused" to false, "path" to null, "phase" to "error")
          }
        } else {
          idle = 0
        }
        if (stamp != lastStamp) lastStamp = stamp
        when (phase) {
          UpdateService.PHASE_INSTALL -> return@AsyncFunction mapOf("ok" to true, "reason" to null, "reused" to true, "path" to st["path"], "phase" to "install")
          UpdateService.PHASE_READY -> return@AsyncFunction mapOf("ok" to true, "reason" to null, "reused" to true, "path" to st["path"], "phase" to "ready")
          UpdateService.PHASE_ERROR -> return@AsyncFunction mapOf("ok" to false, "reason" to (st["reason"] ?: "download"), "reused" to false, "path" to null, "phase" to "error")
        }
        Thread.sleep(250)
      }
      @Suppress("UNREACHABLE_CODE")
      mapOf<String, Any?>()
    }

    /** Where the update is right now, so a sheet that opens late can still say something true. */
    Function("updateStatus") { UpdateService.status(ctx) }

    /** Open the install screen for a file that is already down and checked. */
    AsyncFunction("openUpdateInstaller") {
      val st = UpdateService.status(ctx)
      val path = st["path"] as? String ?: return@AsyncFunction false
      val apk = java.io.File(path)
      val intent = Updater.installerIntent(ctx, apk) ?: return@AsyncFunction false
      runCatching { ctx.startActivity(intent) }.isSuccess
    }

    Function("clearUpdateState") {
      UpdateService.clear(ctx)
      true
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

    // Ask the launcher to place one of the widgets. It has to come from the running activity:
    // some launchers - Samsung's among them - refuse a pin request that arrives from the
    // application context with no callback. Returns whether the request was dispatched, not
    // whether it was accepted; the tab checks the result and falls back to the manual steps.
    Function("pinWidget") { provider: String ->
      if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return@Function false
      val manager = ctx.getSystemService(Context.APPWIDGET_SERVICE) as AppWidgetManager
      if (!manager.isRequestPinAppWidgetSupported) return@Function false
      val cls = runCatching { Class.forName(provider) }.getOrNull() ?: return@Function false
      val component = ComponentName(ctx, cls)
      // The launcher fires this only when the widget was really placed, so the tab can stop
      // guessing from a timer. Delivered through our own PendingIntent, so it runs as us.
      val flags = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
      } else {
        PendingIntent.FLAG_UPDATE_CURRENT
      }
      val callback = PendingIntent.getBroadcast(
        ctx,
        0,
        Intent(ctx, AjazaPinReceiver::class.java).setAction(AjazaPinReceiver.ACTION),
        flags,
      )
      ctx.getSharedPreferences(WIDGET_PREFS, Context.MODE_PRIVATE).edit()
        .putLong(AjazaPinReceiver.PINNED_AT, 0L).apply()
      val activity = appContext.currentActivity
      if (activity != null) {
        activity.runOnUiThread {
          runCatching { manager.requestPinAppWidget(component, null, callback) }
        }
        return@Function true
      }
      runCatching { manager.requestPinAppWidget(component, null, callback) }.getOrDefault(false)
    }

    // When the launcher last confirmed a pin, as epoch ms, or 0 when it never did.
    Function("pinResultAt") {
      ctx.getSharedPreferences(WIDGET_PREFS, Context.MODE_PRIVATE)
        .getLong(AjazaPinReceiver.PINNED_AT, 0L)
        .toDouble()
    }

    // Where a launcher will not honour a pin request, the honest next step is the widget picker
    // itself rather than an error dialog.
    Function("openWidgetPicker") {
      val intent = Intent(AppWidgetManager.ACTION_APPWIDGET_PICK).apply {
        putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, 0)
        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      }
      val activity = appContext.currentActivity
      runCatching { (activity ?: ctx).startActivity(intent) }.isSuccess
    }

    // The widgets actually on the screen, so the app can colour each one on its own.
    Function("listWidgets") {
      val manager = ctx.getSystemService(Context.APPWIDGET_SERVICE) as AppWidgetManager
      val prefs = ctx.getSharedPreferences(WIDGET_PREFS, Context.MODE_PRIVATE)
      val out = JSONArray()
      for ((design, cls) in DESIGNS) {
        val ids = runCatching { manager.getAppWidgetIds(ComponentName(ctx, cls)) }.getOrDefault(IntArray(0))
        for (id in ids) {
          val o = JSONObject()
          o.put("id", id)
          o.put("design", design)
          val colour = prefs.getString("colour_$id", null)
          if (colour != null) o.put("colour", colour)
          val service = prefs.getString("colourSvc_$id", null)
          if (service != null) o.put("serviceColour", service)
          o.put("alpha", prefs.getInt("alpha_$id", 0))
          out.put(o)
        }
      }
      out.toString()
    }

    // Each placed widget carries two colours of its own: the period's and the service's, so its
    // key can match it rather than the app's theme.
    Function("setWidgetColour") { id: Int, slot: String, colour: String ->
      val key = if (slot == "service") "colourSvc_$id" else "colour_$id"
      val prefs = ctx.getSharedPreferences(WIDGET_PREFS, Context.MODE_PRIVATE).edit()
      if (colour.isEmpty()) prefs.remove(key) else prefs.putString(key, colour)
      prefs.apply()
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
      // The app's own mark, drawn for a silhouette. The launcher icon flattens to a white blob.
      .setSmallIcon(R.drawable.ic_ajaza_notification)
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

    /** The ten designs, by the name the app knows them by, with the class Android knows them by. */
    val DESIGNS: Map<String, Class<*>> = mapOf(
      "big" to AjazaBigWidget::class.java,
      "ring" to AjazaDialWidget::class.java,
      "card" to AjazaCardWidget::class.java,
      "next" to AjazaNextWidget::class.java,
      "leaves" to AjazaLeavesWidget::class.java,
      "periodbar" to AjazaPeriodBarWidget::class.java,
      "today" to AjazaTodayWidget::class.java,
      "strip" to AjazaStripWidget::class.java,
      "nextleave" to AjazaNextLeaveWidget::class.java,
      "number" to AjazaNumberWidget::class.java,
    )
    private const val COUNTDOWN_CHANNEL = "ajaza_countdown"
    private const val COUNTDOWN_ID = 4711
  }
}
