package expo.modules.ajazanative

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.SharedPreferences
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.IBinder
import androidx.core.app.NotificationCompat
import java.io.File
import java.io.FileOutputStream
import java.net.HttpURLConnection
import java.net.URL
import java.util.concurrent.atomic.AtomicBoolean

/**
 * The update download, run where Android lets it finish.
 *
 * The download used to sit on a plain thread inside the app. Leaving the app could stop it, and
 * the installer it opened at the end was refused while the app was in the background - so the
 * sheet stayed on a number that never moved, and a finished download did nothing at all. A
 * foreground service keeps the bytes moving behind a notification, keeps the partial file when
 * the process is killed, and offers the finished file as a notification the user taps.
 */
class UpdateService : Service() {

  companion object {
    const val PREFS = "ajaza_update_state"
    const val PHASE_IDLE = "idle"
    const val PHASE_DOWNLOAD = "download"
    const val PHASE_VERIFY = "verify"
    const val PHASE_READY = "ready"
    const val PHASE_INSTALL = "install"
    const val PHASE_ERROR = "error"

    private const val CHANNEL_PROGRESS = "ajaza_update_progress"
    private const val CHANNEL_READY = "ajaza_update_ready"
    private const val NOTIF_PROGRESS = 7101
    private const val NOTIF_READY = 7102

    private val worker = AtomicBoolean(false)

    fun start(context: Context, url: String, sha256: String, versionCode: Long, fileName: String) {
      val intent = Intent(context, UpdateService::class.java).apply {
        putExtra("url", url)
        putExtra("sha", sha256)
        putExtra("code", versionCode)
        putExtra("name", fileName)
      }
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        context.startForegroundService(intent)
      } else {
        context.startService(intent)
      }
    }

    /** True while a download or its checks are still running. */
    fun isRunning(): Boolean = worker.get()

    /** Everything the app needs to draw the sheet honestly, whether or not it was open. */
    fun status(context: Context): Map<String, Any?> {
      val p = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
      return mapOf(
        "phase" to (p.getString("phase", PHASE_IDLE) ?: PHASE_IDLE),
        "bytes" to p.getLong("bytes", 0L),
        "total" to p.getLong("total", 0L),
        "reason" to p.getString("reason", null),
        "code" to p.getLong("code", 0L),
        "updatedAt" to p.getLong("updatedAt", 0L),
        "path" to p.getString("path", null),
      )
    }

    fun clear(context: Context) {
      context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().clear().apply()
    }
  }

  override fun onBind(intent: Intent?): IBinder? = null

  override fun onDestroy() {
    worker.set(false)
    super.onDestroy()
  }

  override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
    val url = intent?.getStringExtra("url")
    val sha = intent?.getStringExtra("sha")
    val name = intent?.getStringExtra("name")
    val code = intent?.getLongExtra("code", 0L) ?: 0L
    if (url == null || sha == null || name == null) {
      stopSelf()
      return START_NOT_STICKY
    }
    // A service started with startForegroundService has to be in the foreground within seconds,
    // on every start - including the one that only attaches to a download already running.
    val known = getSharedPreferences(PREFS, Context.MODE_PRIVATE)
    progressNotice(getString(R.string.ajaza_upd_starting), known.getLong("bytes", 0L), known.getLong("total", 0L))
    // A second tap while the same file is already coming down must not start it twice.
    if (!worker.compareAndSet(false, true)) return START_NOT_STICKY
    Thread { work(url, sha, code, name) }.start()
    return START_NOT_STICKY
  }

  private fun work(url: String, sha: String, code: Long, name: String) {
    val prefs = getSharedPreferences(PREFS, Context.MODE_PRIVATE)
    val dir = File(cacheDir, "updates").apply { mkdirs() }
    val apk = File(dir, name)
    val part = File(dir, "$name.part")
    var reason: String? = null
    try {
      prefs.edit()
        .putString("phase", PHASE_DOWNLOAD)
        .putLong("bytes", if (part.exists()) part.length() else 0L)
        .putLong("total", 0L)
        .putString("reason", null)
        .putString("path", null)
        .putLong("code", code)
        .putLong("updatedAt", System.currentTimeMillis())
        .apply()

      val already = apk.exists() && runCatching { Updater.sha256Of(apk) }.getOrDefault("").equals(sha, ignoreCase = true)
      if (!already) {
        download(url, part, prefs)
        if (!part.renameTo(apk)) {
          part.delete()
          throw IllegalStateException("store")
        }
      }

      prefs.edit().putString("phase", PHASE_VERIFY).putLong("updatedAt", System.currentTimeMillis()).apply()
      progressNotice(getString(R.string.ajaza_upd_verify), 0L, 0L)

      val check = Updater.verifyArchive(this, apk, sha, code)
      if (!check.ok) {
        apk.delete()
        reason = check.reason ?: "package"
      } else {
        val opened = Updater.openInstallerIfForeground(this, apk)
        prefs.edit()
          .putString("phase", if (opened) PHASE_INSTALL else PHASE_READY)
          .putString("path", apk.absolutePath)
          .putLong("updatedAt", System.currentTimeMillis())
          .apply()
        if (!opened) readyNotice(apk)
      }
    } catch (e: Exception) {
      reason = "download"
    } finally {
      if (reason != null) {
        prefs.edit()
          .putString("phase", PHASE_ERROR)
          .putString("reason", reason)
          .putLong("updatedAt", System.currentTimeMillis())
          .apply()
      }
      worker.set(false)
      stopForeground(true)
      stopSelf()
    }
  }

  /**
   * Straight to a file, and if a partial file is already there, from where it stopped. A server
   * that ignores the range header answers with the whole file, which is handled by starting again.
   */
  private fun download(url: String, part: File, prefs: SharedPreferences) {
    var start = if (part.exists()) part.length() else 0L
    val connection = (URL(url).openConnection() as HttpURLConnection).apply {
      connectTimeout = 20000
      readTimeout = 30000
      instanceFollowRedirects = true
      if (start > 0) setRequestProperty("Range", "bytes=$start-")
    }
    try {
      val code = connection.responseCode
      if (code == HttpURLConnection.HTTP_OK) {
        start = 0L
        part.delete()
      } else if (code != HttpURLConnection.HTTP_PARTIAL) {
        throw IllegalStateException("http")
      }
      val total = if (connection.contentLengthLong > 0) connection.contentLengthLong + start else 0L
      prefs.edit().putLong("total", total).putLong("bytes", start).putLong("updatedAt", System.currentTimeMillis()).apply()
      var got = start
      var lastNotice = 0L
      connection.inputStream.use { input ->
        FileOutputStream(part, start > 0).use { out ->
          val buf = ByteArray(64 * 1024)
          while (true) {
            val n = input.read(buf)
            if (n <= 0) break
            out.write(buf, 0, n)
            got += n
            if (got - lastNotice >= 512 * 1024) {
              lastNotice = got
              prefs.edit().putLong("bytes", got).putLong("updatedAt", System.currentTimeMillis()).apply()
              progressNotice(getString(R.string.ajaza_upd_downloading), got, total)
            }
          }
        }
      }
      prefs.edit().putLong("bytes", got).putLong("total", if (total > 0) total else got).putLong("updatedAt", System.currentTimeMillis()).apply()
    } finally {
      connection.disconnect()
    }
  }

  private fun progressNotice(text: String, bytes: Long, total: Long) {
    val manager = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      manager.createNotificationChannel(
        NotificationChannel(CHANNEL_PROGRESS, getString(R.string.ajaza_upd_channel), NotificationManager.IMPORTANCE_LOW).apply {
          setShowBadge(false)
        },
      )
    }
    val builder = NotificationCompat.Builder(this, CHANNEL_PROGRESS)
      .setSmallIcon(R.drawable.ic_ajaza_notification)
      .setContentTitle(getString(R.string.ajaza_upd_title))
      .setContentText(if (total > 0) "$text · ${(bytes * 100 / total)}%" else text)
      .setOngoing(true)
      .setOnlyAlertOnce(true)
      .setSilent(true)
      .setPriority(NotificationCompat.PRIORITY_LOW)
      .setCategory(NotificationCompat.CATEGORY_PROGRESS)
    if (total > 0) {
      builder.setProgress(100, ((bytes * 100) / total).toInt().coerceIn(0, 100), false)
    } else {
      builder.setProgress(0, 0, true)
    }
    val notification = builder.build()
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
      startForeground(NOTIF_PROGRESS, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC)
    } else {
      startForeground(NOTIF_PROGRESS, notification)
    }
  }

  /**
   * The finished file, behind a tap. A notification's own activity intent is allowed to open the
   * install screen even though the app is not in front, which is the case this exists for.
   */
  private fun readyNotice(apk: File) {
    val manager = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
      manager.createNotificationChannel(
        NotificationChannel(CHANNEL_READY, getString(R.string.ajaza_upd_ready_channel), NotificationManager.IMPORTANCE_DEFAULT),
      )
    }
    val builder = NotificationCompat.Builder(this, CHANNEL_READY)
      .setSmallIcon(R.drawable.ic_ajaza_notification)
      .setContentTitle(getString(R.string.ajaza_upd_ready))
      .setContentText(getString(R.string.ajaza_upd_ready_body))
      .setAutoCancel(true)
      .setPriority(NotificationCompat.PRIORITY_DEFAULT)
    val open = Updater.installerIntent(this, apk)
    if (open != null) {
      val flags = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
      } else {
        PendingIntent.FLAG_UPDATE_CURRENT
      }
      builder.setContentIntent(PendingIntent.getActivity(this, 42, open, flags))
    }
    manager.notify(NOTIF_READY, builder.build())
  }
}
