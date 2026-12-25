package expo.modules.ajazanative

import android.app.PendingIntent
import android.content.Context
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.RectF
import android.graphics.Typeface
import android.os.Build
import android.util.TypedValue
import android.widget.RemoteViews

/**
 * Draws one of the ten widgets.
 *
 * Everything comes from the payload the app leaves behind: which day it is, what that day's
 * numbers are, the two period colours and the whole plan as a strip. No design has its own data,
 * and nothing here needs the app to be running.
 */
object AjazaWidgetRender {

  fun render(context: Context, widgetId: Int, design: String, layoutId: Int): RemoteViews {
    val views = RemoteViews(context.packageName, layoutId)
    val snap = WidgetSnapshot.read(context)
    val override = context.getSharedPreferences(AjazaNativeModule.WIDGET_PREFS, Context.MODE_PRIVATE)
      .getString("colour_$widgetId", null)

    launchIntent(context)?.let { views.setOnClickPendingIntent(R.id.w_root, it) }

    val day = snap.day
    if (day == null) {
      safe { views.setTextViewText(R.id.w_title, "أجازة") }
      safe { views.setTextViewText(R.id.w_big, "—") }
      safe { views.setTextViewText(R.id.w_unit, "افتح التطبيق") }
      return views
    }

    val accent = override ?: if (day.kind == "leave") snap.leave else snap.stay
    val ink = snap.ink
    val muted = snap.muted

    when (design) {
      "big" -> {
        text(views, R.id.w_title, day.title, muted)
        text(views, R.id.w_big, day.big, accent)
        text(views, R.id.w_unit, day.unit, muted)
        text(views, R.id.w_sub, day.sub, muted)
      }
      "ring" -> {
        val size = dp(context, 132)
        views.setImageViewBitmap(R.id.w_img, ringBitmap(size, day.pct, day.periodPct, day.pctText, day.serviceLbl, ink, accent, snap.page))
        text(views, R.id.w_title, day.title, muted)
        text(views, R.id.w_sub, day.sub, muted)
      }
      "card" -> {
        text(views, R.id.w_title, day.title, ink)
        text(views, R.id.w_big, day.big, accent)
        text(views, R.id.w_unit, day.unit, muted)
        text(views, R.id.w_sub, day.sub, muted)
        text(views, R.id.w_foot, day.foot, muted)
        views.setInt(R.id.w_dot, "setBackgroundColor", Color.parseColor(accent))
      }
      "next" -> {
        text(views, R.id.w_next_name, day.nextName, ink)
        text(views, R.id.w_next_date, day.nextDate, accent)
        text(views, R.id.w_next_in, "${day.nextIn}", muted)
      }
      "leaves" -> {
        text(views, R.id.w_big, "${day.leavesLeft}", accent)
        text(views, R.id.w_leaves, day.title, muted)
        text(views, R.id.w_leaves_last, day.nextDate, muted)
      }
      "periodbar" -> {
        text(views, R.id.w_title, day.title, ink)
        text(views, R.id.w_pct, day.periodPctText, accent)
        views.setProgressBar(R.id.w_prog, 100, day.periodPct, false)
      }
      "today" -> {
        text(views, R.id.w_date_day, day.dateDay, accent)
        text(views, R.id.w_date_month, day.dateMonth, ink)
        text(views, R.id.w_date_of, "${day.dayOfService} / ${day.serviceDays}", muted)
      }
      "strip" -> {
        val w = dp(context, 300)
        val h = dp(context, 26)
        views.setImageViewBitmap(R.id.w_img, stripBitmap(w, h, snap, accent, snap.stay, snap.leave))
        text(views, R.id.w_start, day.dateYear, muted)
        text(views, R.id.w_end, day.foot, muted)
      }
      "nextleave" -> {
        text(views, R.id.w_nextleave_date, day.nextLeaveDate, accent)
        text(views, R.id.w_nextleave_in, "${day.nextLeaveIn}", muted)
        text(views, R.id.w_title, if (day.nextLeaveProjected) "…" else "", muted)
      }
      else -> {
        text(views, R.id.w_big, day.big, accent)
      }
    }
    return views
  }

  private fun text(views: RemoteViews, id: Int, value: String, colour: String) {
    if (value.isEmpty()) return
    runCatching {
      views.setTextViewText(id, value)
      views.setTextColor(id, Color.parseColor(colour))
    }
  }

  private fun safe(block: () -> Unit) {
    runCatching(block)
  }

  private fun dp(context: Context, value: Int): Int =
    TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, value.toFloat(), context.resources.displayMetrics).toInt()

  private fun launchIntent(context: Context): PendingIntent? {
    val launch = context.packageManager.getLaunchIntentForPackage(context.packageName) ?: return null
    val flags = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
    } else {
      PendingIntent.FLAG_UPDATE_CURRENT
    }
    return PendingIntent.getActivity(context, 0, launch, flags)
  }

  /** The dial: the service outside, the period inside, the figure in the middle. */
  private fun ringBitmap(
    size: Int,
    servicePct: Int,
    periodPct: Int,
    label: String,
    caption: String,
    ink: String,
    accent: String,
    page: String,
  ): Bitmap {
    val bmp = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888)
    val canvas = Canvas(bmp)
    val cx = size / 2f
    val cy = size / 2f
    val strokeOuter = size * 0.075f
    val strokeInner = size * 0.05f
    val rOuter = size * 0.42f
    val rInner = size * 0.32f

    val track = Paint(Paint.ANTI_ALIAS_FLAG).apply {
      style = Paint.Style.STROKE
      strokeWidth = strokeOuter
      color = Color.parseColor(page)
      alpha = 255
    }
    canvas.drawCircle(cx, cy, rOuter, track.apply { color = Color.parseColor("#1B1F27") })
    canvas.drawCircle(cx, cy, rInner, track.apply { strokeWidth = strokeInner })

    val arc = Paint(Paint.ANTI_ALIAS_FLAG).apply {
      style = Paint.Style.STROKE
      strokeCap = Paint.Cap.ROUND
      strokeWidth = strokeOuter
      color = Color.parseColor(ink)
    }
    val boxOuter = RectF(cx - rOuter, cy - rOuter, cx + rOuter, cy + rOuter)
    canvas.drawArc(boxOuter, -90f, 360f * (servicePct.coerceIn(0, 100) / 100f), false, arc)

    arc.color = Color.parseColor(accent)
    arc.strokeWidth = strokeInner
    val boxInner = RectF(cx - rInner, cy - rInner, cx + rInner, cy + rInner)
    canvas.drawArc(boxInner, -90f, 360f * (periodPct.coerceIn(0, 100) / 100f), false, arc)

    val figure = Paint(Paint.ANTI_ALIAS_FLAG).apply {
      color = Color.parseColor(ink)
      textAlign = Paint.Align.CENTER
      textSize = size * 0.22f
      typeface = Typeface.create(Typeface.SANS_SERIF, Typeface.NORMAL)
    }
    canvas.drawText(label, cx, cy + figure.textSize * 0.18f, figure)
    val cap = Paint(figure).apply {
      color = Color.parseColor("#9AA0AA")
      textSize = size * 0.075f
    }
    canvas.drawText(caption, cx, cy + size * 0.20f, cap)
    return bmp
  }

  /** The whole plan as one thin strip, with the day he is on marked. */
  private fun stripBitmap(width: Int, height: Int, snap: WidgetSnapshot, accent: String, stay: String, leave: String): Bitmap {
    val bmp = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888)
    val canvas = Canvas(bmp)
    var total = 0
    for (pair in snap.strip) total += if (pair.size > 1) pair[1] else 0
    if (total < 1) total = 1
    var x = 0f
    val gap = height * 0.12f
    for ((index, pair) in snap.strip.withIndex()) {
      val days = (if (pair.size > 1) pair[1] else 0).coerceAtLeast(1)
      val w = width * (days.toFloat() / total)
      val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = Color.parseColor(if (pair.size > 0 && pair[0] == 1) leave else stay)
        if (index == snap.stripAt) {
          // Today's period is the one he is in: it carries the accent so the strip reads at a glance.
          color = Color.parseColor(accent)
        }
      }
      canvas.drawRoundRect(RectF(x, 0f, x + w - gap, height.toFloat()), height / 3f, height / 3f, paint)
      x += w
    }
    return bmp
  }
}

/** Every design shares this: the same redraw rules, the same click, the same cleanup. */
abstract class AjazaWidgetBase : android.appwidget.AppWidgetProvider() {
  abstract val design: String
  abstract val layoutId: Int

  override fun onUpdate(context: Context, manager: android.appwidget.AppWidgetManager, ids: IntArray) {
    for (id in ids) manager.updateAppWidget(id, AjazaWidgetRender.render(context, id, design, layoutId))
  }

  override fun onAppWidgetOptionsChanged(
    context: Context,
    manager: android.appwidget.AppWidgetManager,
    id: Int,
    newOptions: android.os.Bundle,
  ) {
    manager.updateAppWidget(id, AjazaWidgetRender.render(context, id, design, layoutId))
  }

  override fun onDeleted(context: Context, ids: IntArray) {
    val prefs = context.getSharedPreferences(AjazaNativeModule.WIDGET_PREFS, Context.MODE_PRIVATE).edit()
    for (id in ids) prefs.remove("colour_$id")
    prefs.apply()
  }

  override fun onReceive(context: Context, intent: android.content.Intent) {
    super.onReceive(context, intent)
    val action = intent.action ?: return
    if (action == android.content.Intent.ACTION_DATE_CHANGED ||
      action == android.content.Intent.ACTION_TIME_CHANGED ||
      action == android.content.Intent.ACTION_TIMEZONE_CHANGED ||
      action == android.content.Intent.ACTION_LOCALE_CHANGED
    ) {
      val manager = android.appwidget.AppWidgetManager.getInstance(context)
      val ids = manager.getAppWidgetIds(android.content.ComponentName(context, this.javaClass))
      for (id in ids) manager.updateAppWidget(id, AjazaWidgetRender.render(context, id, design, layoutId))
    }
  }
}

class AjazaBigWidget : AjazaWidgetBase() {
  override val design = "big"
  override val layoutId = R.layout.ajaza_widget_big
}

class AjazaRingWidget : AjazaWidgetBase() {
  override val design = "ring"
  override val layoutId = R.layout.ajaza_widget_ring
}

class AjazaCardWidget : AjazaWidgetBase() {
  override val design = "card"
  override val layoutId = R.layout.ajaza_widget_card
}

class AjazaNextWidget : AjazaWidgetBase() {
  override val design = "next"
  override val layoutId = R.layout.ajaza_widget_next
}

class AjazaLeavesWidget : AjazaWidgetBase() {
  override val design = "leaves"
  override val layoutId = R.layout.ajaza_widget_leaves
}

class AjazaPeriodBarWidget : AjazaWidgetBase() {
  override val design = "periodbar"
  override val layoutId = R.layout.ajaza_widget_periodbar
}

class AjazaTodayWidget : AjazaWidgetBase() {
  override val design = "today"
  override val layoutId = R.layout.ajaza_widget_today
}

class AjazaStripWidget : AjazaWidgetBase() {
  override val design = "strip"
  override val layoutId = R.layout.ajaza_widget_strip
}

class AjazaNextLeaveWidget : AjazaWidgetBase() {
  override val design = "nextleave"
  override val layoutId = R.layout.ajaza_widget_nextleave
}

class AjazaNumberWidget : AjazaWidgetBase() {
  override val design = "number"
  override val layoutId = R.layout.ajaza_widget_number
}
