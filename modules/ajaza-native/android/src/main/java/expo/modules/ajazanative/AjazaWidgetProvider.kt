package expo.modules.ajazanative

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.Context
import android.os.Build
import android.widget.RemoteViews
import org.json.JSONObject

class AjazaWidgetProvider : AppWidgetProvider() {

  override fun onUpdate(context: Context, manager: AppWidgetManager, ids: IntArray) {
    for (id in ids) manager.updateAppWidget(id, build(context))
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
      if (json == null) {
        views.setTextViewText(R.id.ajaza_w_title, "أجازة")
        views.setTextViewText(R.id.ajaza_w_big, "—")
        views.setTextViewText(R.id.ajaza_w_unit, "")
        views.setTextViewText(R.id.ajaza_w_sub, "")
        views.setTextViewText(R.id.ajaza_w_foot, "")
        return views
      }

      views.setTextViewText(R.id.ajaza_w_title, json.optString("title", "أجازة"))
      views.setTextViewText(R.id.ajaza_w_big, json.optString("big", "—"))
      views.setTextViewText(R.id.ajaza_w_unit, json.optString("unit", ""))
      views.setTextViewText(R.id.ajaza_w_sub, json.optString("sub", ""))
      views.setTextViewText(R.id.ajaza_w_foot, json.optString("foot", ""))
      return views
    }
  }
}
