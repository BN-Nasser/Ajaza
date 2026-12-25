package expo.modules.ajazanative

import android.app.PendingIntent
import android.content.ComponentName
import android.content.Intent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.Context
import android.os.Build
import android.widget.RemoteViews
import org.json.JSONObject
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

class AjazaWidgetProvider : AppWidgetProvider() {

  override fun onUpdate(context: Context, manager: AppWidgetManager, ids: IntArray) {
    for (id in ids) manager.updateAppWidget(id, build(context))
  }

  /**
   * The day changes while the app is closed, so redraw when the system says the date moved
   * instead of waiting for the launcher's own thirty-minute tick.
   */
  override fun onReceive(context: Context, intent: Intent) {
    super.onReceive(context, intent)
    val action = intent.action ?: return
    if (action == Intent.ACTION_DATE_CHANGED ||
      action == Intent.ACTION_TIME_CHANGED ||
      action == Intent.ACTION_TIMEZONE_CHANGED ||
      action == Intent.ACTION_LOCALE_CHANGED
    ) {
      val manager = AppWidgetManager.getInstance(context)
      val ids = manager.getAppWidgetIds(ComponentName(context, AjazaWidgetProvider::class.java))
      for (id in ids) manager.updateAppWidget(id, build(context))
    }
  }

  companion object {
    private fun build(context: Context): RemoteViews {
      val views = RemoteViews(context.packageName, R.layout.ajaza_widget)
      val raw = context.getSharedPreferences(AjazaNativeModule.WIDGET_PREFS, Context.MODE_PRIVATE)
        .getString(AjazaNativeModule.WIDGET_PAYLOAD, null)

      val launch = context.packageManager.getLaunchIntentForPackage(context.packageName)
      if (launch != null) {
        val flags = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
          PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        } else {
          PendingIntent.FLAG_UPDATE_CURRENT
        }
        views.setOnClickPendingIntent(
          R.id.ajaza_w_root,
          PendingIntent.getActivity(context, 0, launch, flags)
        )
      }

      if (raw == null) {
        views.setTextViewText(R.id.ajaza_w_title, "أجازة")
        views.setTextViewText(R.id.ajaza_w_big, "—")
        views.setTextViewText(R.id.ajaza_w_unit, "افتح التطبيق")
        views.setTextViewText(R.id.ajaza_w_sub, "")
        views.setTextViewText(R.id.ajaza_w_foot, "")
        return views
      }

      val json = runCatching { JSONObject(raw) }.getOrNull()
      // The app leaves one finished payload per day, so the widget can draw today without the
      // app running. A payload written by an older version has no day map and is drawn as is.
      val day = SimpleDateFormat("yyyy-MM-dd", Locale.US).format(Date())
      val today = json?.optJSONObject("days")?.optJSONObject(day) ?: json?.takeIf { !it.has("days") }
      if (today == null) {
        views.setTextViewText(R.id.ajaza_w_title, "أجازة")
        views.setTextViewText(R.id.ajaza_w_big, "—")
        views.setTextViewText(R.id.ajaza_w_unit, "")
        views.setTextViewText(R.id.ajaza_w_sub, "")
        views.setTextViewText(R.id.ajaza_w_foot, "")
        return views
      }

      views.setTextViewText(R.id.ajaza_w_title, today.optString("title", "أجازة"))
      views.setTextViewText(R.id.ajaza_w_big, today.optString("big", "—"))
      views.setTextViewText(R.id.ajaza_w_unit, today.optString("unit", ""))
      views.setTextViewText(R.id.ajaza_w_sub, today.optString("sub", ""))
      views.setTextViewText(R.id.ajaza_w_foot, today.optString("foot", ""))
      return views
    }
  }
}
