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

  /** The width each design is drawn for, in dp. Everything else is a multiple of that. */
  private val BASE_WIDTH = mapOf(
    "big" to 180, "ring" to 180, "card" to 250, "next" to 250, "leaves" to 180,
    "periodbar" to 250, "today" to 180, "strip" to 250, "nextleave" to 180, "number" to 110,
  )

  /** Every text size a design uses, in sp at its base width. */
  private val TEXT = mapOf(
    "big" to listOf(R.id.w_title to 11f, R.id.w_big to 30f, R.id.w_unit to 11f, R.id.w_sub to 11f),
    "ring" to listOf(R.id.w_title to 12f, R.id.w_sub to 10f, R.id.w_key_service_lbl to 10f, R.id.w_key_service_pct to 10f, R.id.w_key_period_lbl to 10f, R.id.w_key_period_pct to 10f),
    "card" to listOf(R.id.w_title to 12f, R.id.w_big to 40f, R.id.w_unit to 11f, R.id.w_sub to 11f, R.id.w_foot to 10f, R.id.w_key_service_lbl to 10f, R.id.w_key_service_pct to 10f, R.id.w_key_period_lbl to 10f, R.id.w_key_period_pct to 10f),
    "next" to listOf(R.id.w_next_name to 12f, R.id.w_next_in to 10f, R.id.w_next_date to 14f),
    "leaves" to listOf(R.id.w_big to 30f, R.id.w_leaves to 11f, R.id.w_leaves_last to 10f),
    "periodbar" to listOf(R.id.w_title to 11f, R.id.w_pct to 12f),
    "today" to listOf(R.id.w_date_day to 48f, R.id.w_date_month to 13f, R.id.w_date_of to 10f),
    "strip" to listOf(R.id.w_start to 10f, R.id.w_end to 10f),
    "nextleave" to listOf(R.id.w_title to 10f, R.id.w_nextleave_date to 40f, R.id.w_nextleave_in to 11f),
    "number" to listOf(R.id.w_big to 34f),
  )

  /** How much bigger the widget is than the width its design was drawn for. */
  private fun scaleFor(context: Context, widgetId: Int, design: String): Float {
    val base = BASE_WIDTH[design] ?: return 1f
    val manager = android.appwidget.AppWidgetManager.getInstance(context)
    val options = runCatching { manager.getAppWidgetOptions(widgetId) }.getOrNull() ?: return 1f
    val width = options.getInt(android.appwidget.AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 0)
    if (width <= 0) return 1f
    return (width.toFloat() / base).coerceIn(0.85f, 2.4f)
  }

  /**
   * Grows everything inside with the widget: type, padding and the drawn dial. A widget dragged
   * from 2x2 to 4x4 should read as a 4x4 design, not as a small one in a big frame.
   */
  private fun applyScale(context: Context, views: RemoteViews, design: String, scale: Float) {
    if (scale == 1f) return
    val density = context.resources.displayMetrics.scaledDensity
    for ((id, sp) in TEXT[design].orEmpty()) {
      runCatching { views.setTextViewTextSize(id, TypedValue.COMPLEX_UNIT_PX, sp * scale * density) }
    }
    val pad = dp(context, (12 * scale).toInt())
    runCatching { views.setViewPadding(R.id.w_root, pad, pad, pad, pad) }
  }

  /** The five backgrounds, from solid to nothing. */
  private val BACKGROUNDS = intArrayOf(
    R.drawable.ajaza_widget_bg_0,
    R.drawable.ajaza_widget_bg_1,
    R.drawable.ajaza_widget_bg_2,
    R.drawable.ajaza_widget_bg_3,
    R.drawable.ajaza_widget_bg_4,
  )

  fun render(context: Context, widgetId: Int, design: String, layoutId: Int): RemoteViews {
    val views = RemoteViews(context.packageName, layoutId)
    val snap = WidgetSnapshot.read(context)
    val prefs = context.getSharedPreferences(AjazaNativeModule.WIDGET_PREFS, Context.MODE_PRIVATE)
    val override = prefs.getString("colour_$widgetId", null)
    val serviceOverride = prefs.getString("colourSvc_$widgetId", null)
    // 0 is solid, 4 is nothing at all. The words carry a shadow in the layouts, so the far end
    // of the scale stays readable on a bright wallpaper.
    val step = prefs.getInt("alpha_$widgetId", 0).coerceIn(0, 4)
    views.setInt(R.id.w_root, "setBackgroundResource", BACKGROUNDS[step])

    launchIntent(context)?.let { views.setOnClickPendingIntent(R.id.w_root, it) }

    // Every layout has this line, so no design can ever draw as an empty box.
    safe { views.setViewVisibility(R.id.w_empty, android.view.View.GONE) }
    safe { views.setTextViewText(R.id.w_empty, "") }

    val day = snap.day
    if (day == null) {
      safe { views.setTextViewText(R.id.w_title, "أجازة") }
      safe { views.setTextViewText(R.id.w_big, "—") }
      safe { views.setTextViewText(R.id.w_unit, context.getString(R.string.ajaza_empty_open)) }
      say(context, views, R.string.ajaza_empty_open)
      return views
    }

    val accent = override ?: if (day.kind == "leave") snap.leave else snap.stay
    // The key's two dots: the period dot follows the widget's own colour when he set one, so a
    // recoloured widget has a key that matches it; the service dot keeps the theme's ink.
    val serviceTone = serviceOverride ?: snap.service
    val ink = snap.ink
    val muted = snap.muted

    val scale = scaleFor(context, widgetId, design)
    applyScale(context, views, design, scale)

    try {
    when (design) {
      "big" -> {
        text(views, R.id.w_title, day.title, muted)
        text(views, R.id.w_big, day.big, accent)
        text(views, R.id.w_unit, day.unit, muted)
        text(views, R.id.w_sub, day.sub, muted)
      }
      "ring" -> {
        // The dial grows by drawing a bigger bitmap into an ImageView that wraps it. Setting the
        // view's layout width through RemoteViews would add an action the launcher has to apply
        // itself, and an action it cannot apply fails the whole widget add.
        val size = dp(context, (104 * scale).toInt())
        val dial = runCatching { ringBitmap(size, day.pct, day.periodPct, day.pctText, ink, accent, snap.page) }.getOrNull()
        if (dial != null) safe { views.setImageViewBitmap(R.id.w_img, dial) }
        text(views, R.id.w_title, day.title, muted)
        text(views, R.id.w_sub, day.sub, muted)
        key(views, day, serviceTone, accent, ink, muted)
      }
      "card" -> {
        text(views, R.id.w_title, day.title, ink)
        text(views, R.id.w_big, day.big, accent)
        text(views, R.id.w_unit, day.unit, muted)
        text(views, R.id.w_sub, day.sub, muted)
        text(views, R.id.w_foot, day.foot, muted)
        views.setInt(R.id.w_dot, "setBackgroundColor", Color.parseColor(accent))
        key(views, day, serviceTone, accent, ink, muted)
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
        views.setInt(R.id.w_dot_period, "setBackgroundColor", Color.parseColor(accent))
        views.setProgressBar(R.id.w_prog, 100, day.periodPct, false)
      }
      "today" -> {
        text(views, R.id.w_date_day, day.dateDay, accent)
        text(views, R.id.w_date_month, day.dateMonth, ink)
        // Said in words: a bare 164 / 414 pair is the one thing on a home screen that reads
        // wrong in an Arabic line.
        text(views, R.id.w_date_of, context.getString(R.string.ajaza_day_of, day.dayOfServiceText, day.serviceDaysText), muted)
      }
      "strip" -> {
        val w = dp(context, 300)
        val h = dp(context, (24 * scale).toInt())
        val strip = runCatching { stripBitmap(w, h, snap, accent, snap.stay, snap.leave, ink) }.getOrNull()
        if (strip != null) safe { views.setImageViewBitmap(R.id.w_img, strip) }
        text(views, R.id.w_start, day.planStart, muted)
        text(views, R.id.w_end, day.planEnd, muted)
        if (snap.strip.isEmpty()) say(context, views, R.string.ajaza_empty_plan)
      }
      "nextleave" -> {
        if (day.nextLeaveDate.isEmpty()) say(context, views, R.string.ajaza_empty_no_leave)
        text(views, R.id.w_nextleave_date, day.nextLeaveDate, accent)
        text(views, R.id.w_nextleave_in, "${day.nextLeaveIn}", muted)
        text(views, R.id.w_title, if (day.nextLeaveProjected) context.getString(R.string.ajaza_projected) else "", muted)
      }
      else -> {
        text(views, R.id.w_big, day.big, accent)
      }
    }
    } catch (t: Throwable) {
      // A widget that fails to draw should still be a widget: the launcher reports a failed add
      // for anything thrown out of here, so nothing leaves this function uncaught.
      safe { views.setTextViewText(R.id.w_title, day.title) }
      say(context, views, R.string.ajaza_empty_open)
    }
    return views
  }

  /** Puts one short line under the drawing, so a design with nothing to show still says why. */
  private fun say(context: Context, views: RemoteViews, id: Int) {
    runCatching {
      views.setTextViewText(R.id.w_empty, context.getString(id))
      views.setViewVisibility(R.id.w_empty, android.view.View.VISIBLE)
    }
  }

  /**
   * The key under the drawing: a dot in each colour with its reading beside it, the same three
   * readings the home screen shows. Any percentage on a widget carries a dot, so no number on a
   * widget is unlabelled.
   */
  private fun key(views: RemoteViews, day: WidgetDay, serviceTone: String, periodTone: String, ink: String, muted: String) {
    runCatching {
      views.setInt(R.id.w_dot_service, "setBackgroundColor", Color.parseColor(serviceTone))
      views.setInt(R.id.w_dot_period, "setBackgroundColor", Color.parseColor(periodTone))
      views.setTextViewText(R.id.w_key_service_lbl, day.serviceLbl)
      views.setTextColor(R.id.w_key_service_lbl, Color.parseColor(muted))
      views.setTextViewText(R.id.w_key_service_pct, day.pctText)
      views.setTextColor(R.id.w_key_service_pct, Color.parseColor(ink))
      val periodLbl = if (day.kindLbl.isNotEmpty()) day.kindLbl else day.title
      views.setTextViewText(R.id.w_key_period_lbl, periodLbl)
      views.setTextColor(R.id.w_key_period_lbl, Color.parseColor(muted))
      views.setTextViewText(R.id.w_key_period_pct, day.periodPctText)
      views.setTextColor(R.id.w_key_period_pct, Color.parseColor(ink))
    }
  }

  private fun text(views: RemoteViews, id: Int, value: String, colour: String) {
    // An empty value clears the field. The layouts carry sample text so the launcher's picker has
    // something to draw, and that sample must never survive the first real draw.
    runCatching {
      views.setTextViewText(id, value)
      if (value.isNotEmpty()) views.setTextColor(id, Color.parseColor(colour))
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

    // A dark edge under each arc, so the dial survives a bright wallpaper when the box is gone.
    val halo = Paint(Paint.ANTI_ALIAS_FLAG).apply {
      style = Paint.Style.STROKE
      strokeCap = Paint.Cap.ROUND
      strokeWidth = strokeOuter + size * 0.02f
      color = Color.parseColor("#66000000")
    }
    canvas.drawArc(boxOuterFor(cx, cy, rOuter), -90f, 360f * (servicePct.coerceIn(0, 100) / 100f), false, halo)
    halo.strokeWidth = strokeInner + size * 0.02f
    canvas.drawArc(boxOuterFor(cx, cy, rInner), -90f, 360f * (periodPct.coerceIn(0, 100) / 100f), false, halo)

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
      setShadowLayer(size * 0.03f, 0f, size * 0.01f, Color.parseColor("#CC000000"))
      color = Color.parseColor(ink)
      textAlign = Paint.Align.CENTER
      textSize = size * 0.22f
      typeface = Typeface.create(Typeface.SANS_SERIF, Typeface.NORMAL)
    }
    // The figure is the hero: nothing but the percentage inside the dial. Its name lives in the
    // key beside it, where the other labels are.
    canvas.drawText(label, cx, cy + figure.textSize * 0.36f, figure)
    return bmp
  }

  private fun boxOuterFor(cx: Float, cy: Float, r: Float): RectF = RectF(cx - r, cy - r, cx + r, cy + r)

  /** The whole plan as one thin strip, with the day he is on marked. */
  private fun stripBitmap(width: Int, height: Int, snap: WidgetSnapshot, accent: String, stay: String, leave: String, ink: String): Bitmap {
    val bmp = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888)
    val canvas = Canvas(bmp)
    // A hairline track under the plan: with nothing to draw, the strip still reads as a strip.
    canvas.drawRoundRect(
      RectF(0f, height * 0.42f, width.toFloat(), height * 0.58f),
      height * 0.08f, height * 0.08f,
      Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.parseColor("#1B1F27") },
    )
    var total = 0
    for (pair in snap.strip) total += if (pair.size > 1) pair[1] else 0
    val planDays = total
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
    // Today, as a hairline across the strip: colour alone made it read as a progress bar.
    if (snap.stripToday >= 0 && planDays > 0) {
      val at = width * ((snap.stripToday + 0.5f) / planDays)
      canvas.drawRect(
        at - height * 0.07f, 0f, at + height * 0.07f, height.toFloat(),
        Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.parseColor(ink) },
      )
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
    for (id in ids) {
      prefs.remove("colour_$id")
      prefs.remove("colourSvc_$id")
      prefs.remove("alpha_$id")
    }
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
