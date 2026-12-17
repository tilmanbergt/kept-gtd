package eu.embodyagile.gtdpara

import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.DashPathEffect
import android.graphics.Paint
import android.graphics.Typeface
import org.json.JSONObject
import java.io.File
import java.io.FileOutputStream

/**
 * Draws the day page's background template (docs/dev/history/technical-design-day-page.md §3.3,
 * D10; technical-design-day-page-layouts.md §3.1) from the spec `src/domain/dayPage/layout.ts`
 * builds: a white page of `width` × `height` pixels with grey `lines` (dashed with `dash: [on,
 * off]`), `rects` (outlines) and `texts` (baseline at `y`, bold with `bold`). Greys are 0-255.
 * The settings page's preview is drawn the same way, with Kept's printed content in black.
 * The PNG is drawn into the plugin's private temp folder and then copied over `out`, so a failed
 * draw leaves the old template in place. Nothing here knows about days or hours.
 */
object DayTemplateRenderer {
    fun render(spec: JSONObject, out: File, tmpDir: File): Long {
        val width = spec.getInt("width")
        val height = spec.getInt("height")
        val bmp = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888)
        try {
            val canvas = Canvas(bmp)
            canvas.drawColor(Color.WHITE)
            val paint = Paint(Paint.ANTI_ALIAS_FLAG)
            paint.style = Paint.Style.STROKE
            val lines = spec.optJSONArray("lines")
            for (i in 0 until (lines?.length() ?: 0)) {
                val l = lines!!.getJSONObject(i)
                paint.color = grey(l.getInt("grey"))
                paint.strokeWidth = l.getDouble("width").toFloat()
                val dash = l.optJSONArray("dash")
                paint.pathEffect = if (dash != null && dash.length() == 2) {
                    DashPathEffect(floatArrayOf(dash.getDouble(0).toFloat(), dash.getDouble(1).toFloat()), 0f)
                } else {
                    null
                }
                canvas.drawLine(
                    l.getDouble("x1").toFloat(), l.getDouble("y1").toFloat(),
                    l.getDouble("x2").toFloat(), l.getDouble("y2").toFloat(), paint,
                )
            }
            paint.pathEffect = null
            val rects = spec.optJSONArray("rects")
            for (i in 0 until (rects?.length() ?: 0)) {
                val r = rects!!.getJSONObject(i)
                paint.color = grey(r.getInt("grey"))
                paint.strokeWidth = r.getDouble("width").toFloat()
                canvas.drawRect(
                    r.getDouble("left").toFloat(), r.getDouble("top").toFloat(),
                    r.getDouble("right").toFloat(), r.getDouble("bottom").toFloat(), paint,
                )
            }
            val textPaint = Paint(Paint.ANTI_ALIAS_FLAG)
            textPaint.style = Paint.Style.FILL
            val texts = spec.optJSONArray("texts")
            for (i in 0 until (texts?.length() ?: 0)) {
                val t = texts!!.getJSONObject(i)
                textPaint.color = grey(t.getInt("grey"))
                textPaint.textSize = t.getDouble("size").toFloat()
                textPaint.typeface = if (t.optBoolean("bold", false)) Typeface.DEFAULT_BOLD else Typeface.DEFAULT
                canvas.drawText(t.getString("text"), t.getDouble("x").toFloat(), t.getDouble("y").toFloat(), textPaint)
            }
            tmpDir.mkdirs()
            val part = File(tmpDir, "day-template.png.part")
            if (part.exists()) part.delete()
            FileOutputStream(part).use { bmp.compress(Bitmap.CompressFormat.PNG, 100, it) }
            out.parentFile?.mkdirs()
            part.inputStream().use { input -> FileOutputStream(out, false).use { output -> input.copyTo(output) } }
            part.delete()
            return out.length()
        } finally {
            bmp.recycle()
        }
    }

    private fun grey(value: Int): Int {
        val v = value.coerceIn(0, 255)
        return Color.rgb(v, v, v)
    }
}
