package expo.modules.ajazanative

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

/**
 * The launcher's answer to a pin request.
 *
 * requestPinAppWidget takes a callback PendingIntent that the launcher fires only when the widget
 * was actually placed, so the tab can stop guessing from a timer. It is delivered through our own
 * PendingIntent, which is why the receiver is not exported.
 */
class AjazaPinReceiver : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent?) {
    context.getSharedPreferences(AjazaNativeModule.WIDGET_PREFS, Context.MODE_PRIVATE)
      .edit()
      .putLong(PINNED_AT, System.currentTimeMillis())
      .apply()
  }

  companion object {
    const val ACTION = "expo.modules.ajazanative.PIN_RESULT"
    const val PINNED_AT = "pinnedAt"
  }
}
