package com.cineai.camerapro

import android.graphics.Color
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.widget.Button
import android.widget.LinearLayout
import android.widget.ScrollView
import androidx.camera.view.PreviewView

/** Shared responsive camera chrome; changes orientation without reparenting the preview. */
internal object NativeCameraChrome {
    fun attach(root: LinearLayout, preview: PreviewView, tools: View, actions: View, initiallyExpanded: Boolean) {
        val context = root.context
        val body = LinearLayout(context).apply { gravity = Gravity.CENTER; layoutDirection = View.LAYOUT_DIRECTION_LTR }
        val scroll = ScrollView(context).apply {
            isFillViewport = false
            addView(tools, ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT))
            setBackgroundColor(Color.rgb(18, 18, 20))
        }
        val toggle = Button(context).apply { isAllCaps = false }
        body.addView(preview)
        body.addView(scroll)
        root.addView(body, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f))
        root.addView(toggle, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT))
        root.addView(actions, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT))
        var expanded = initiallyExpanded
        var wide = context.resources.configuration.orientation == android.content.res.Configuration.ORIENTATION_LANDSCAPE
        fun update() {
            body.orientation = if (wide) LinearLayout.HORIZONTAL else LinearLayout.VERTICAL
            preview.layoutParams = if (wide) LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.MATCH_PARENT, 2f)
                else LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 3f)
            scroll.layoutParams = if (wide) LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.MATCH_PARENT, 1f)
                else LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 2f)
            scroll.visibility = if (expanded) View.VISIBLE else View.GONE
            toggle.text = if (expanded) "إخفاء الإعدادات" else "إظهار الإعدادات"
            toggle.contentDescription = toggle.text
        }
        toggle.setOnClickListener { expanded = !expanded; update() }
        root.addOnLayoutChangeListener { _, left, top, right, bottom, _, _, _, _ ->
            val landscape = right - left > bottom - top
            if (landscape != wide && right > left && bottom > top) { wide = landscape; update() }
        }
        update()
    }
}
