package expo.modules.ajazanative

import android.content.Context
import org.json.JSONObject
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

/** One day of the schedule the app hands over. Every design reads the same object. */
class WidgetDay(o: JSONObject) {
  val title: String = o.optString("title", "أجازة")
  val big: String = o.optString("big", "—")
  val unit: String = o.optString("unit", "")
  val sub: String = o.optString("sub", "")
  val foot: String = o.optString("foot", "")
  val pct: Int = o.optInt("pct", 0)
  val pctText: String = o.optString("pctText", "${o.optInt("pct", 0)}%")
  val serviceLbl: String = o.optString("serviceLbl", "")
  val periodPct: Int = o.optInt("periodPct", 0)
  val periodPctText: String = o.optString("periodPctText", "${o.optInt("periodPct", 0)}%")
  val leavesLeft: Int = o.optInt("leavesLeft", 0)
  val dayOfService: Int = o.optInt("dayOfService", 0)
  val serviceDays: Int = o.optInt("serviceDays", 0)
  val dayOfServiceText: String = o.optString("dayOfServiceText", "${o.optInt("dayOfService", 0)}")
  val serviceDaysText: String = o.optString("serviceDaysText", "${o.optInt("serviceDays", 0)}")
  val nextName: String = o.optString("nextName", "")
  val nextDate: String = o.optString("nextDate", "")
  val nextIn: Int = o.optInt("nextIn", 0)
  val nextLeaveDate: String = o.optString("nextLeaveDate", "")
  val nextLeaveIn: Int = o.optInt("nextLeaveIn", 0)
  val nextLeaveProjected: Boolean = o.optBoolean("nextLeaveProjected", false)
  val dateDay: String = o.optString("dateDay", "")
  val dateMonth: String = o.optString("dateMonth", "")
  val dateYear: String = o.optString("dateYear", "")
  /** The plan's first and last day, written out, for the strip's two ends. */
  val planStart: String = o.optString("planStart", "")
  val planEnd: String = o.optString("planEnd", "")
  val kind: String = o.optString("kind", "none")
  val kindLbl: String = o.optString("kindLbl", "")
}

/**
 * Everything a widget needs to draw itself, read from the one place the app writes it.
 * The app leaves a payload for every day of the plan, so a widget is correct on any redraw
 * without the app having run - including after a restore or an edit, which rewrites the payload.
 */
class WidgetSnapshot(
  val day: WidgetDay?,
  val strip: List<IntArray>,
  val stripAt: Int,
  /** How many days into the plan today is; -1 when the payload predates the tick. */
  val stripToday: Int,
  val page: String,
  val ink: String,
  val muted: String,
  val stay: String,
  val leave: String,
  val service: String,
) {
  companion object {
    private const val PAGE = "#08090B"
    private const val INK = "#F4F1E9"
    private const val MUTED = "#8E8879"
    private const val STAY = "#4F8CFF"
    private const val LEAVE = "#19889f"

    fun read(context: Context): WidgetSnapshot {
      val raw = context.getSharedPreferences(AjazaNativeModule.WIDGET_PREFS, Context.MODE_PRIVATE)
        .getString(AjazaNativeModule.WIDGET_PAYLOAD, null)
      if (raw == null) return WidgetSnapshot(null, emptyList(), 0, -1, PAGE, INK, MUTED, STAY, LEAVE, INK)
      val json = runCatching { JSONObject(raw) }.getOrNull()
        ?: return WidgetSnapshot(null, emptyList(), 0, -1, PAGE, INK, MUTED, STAY, LEAVE, INK)
      val today = SimpleDateFormat("yyyy-MM-dd", Locale.US).format(Date())
      val dayJson = json.optJSONObject("days")?.optJSONObject(today)
      val c = json.optJSONObject("colours")
      val stripJson = json.optJSONArray("strip")
      val strip = ArrayList<IntArray>()
      if (stripJson != null) {
        for (i in 0 until stripJson.length()) {
          val pair = stripJson.optJSONArray(i) ?: continue
          strip.add(intArrayOf(pair.optInt(0), pair.optInt(1)))
        }
      }
      return WidgetSnapshot(
        day = dayJson?.let { WidgetDay(it) },
        strip = strip,
        stripAt = json.optInt("stripAt", 0),
        stripToday = json.optInt("stripToday", -1),
        page = c?.optString("page", PAGE) ?: PAGE,
        ink = c?.optString("ink", INK) ?: INK,
        muted = c?.optString("muted", MUTED) ?: MUTED,
        stay = c?.optString("stay", STAY) ?: STAY,
        leave = c?.optString("leave", LEAVE) ?: LEAVE,
        service = c?.optString("service", INK) ?: INK,
      )
    }
  }
}
