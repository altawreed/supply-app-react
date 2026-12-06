package com.altawreed.supply

import android.content.Context
import android.graphics.Color
import android.os.Bundle
import android.view.View
import com.getcapacitor.BridgeActivity

/**
 * الهيكل الأندرويدي: واجهة React تعمل داخل WebView، واللغة العربية RTL افتراضياً.
 * Android shell for «Supply»: the React UI runs in Capacitor's WebView.
 */
class MainActivity : BridgeActivity() {

    override fun attachBaseContext(newBase: Context) {
        super.attachBaseContext(AppLocale.wrap(newBase))
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        bridge?.webView?.apply {
            setBackgroundColor(Color.parseColor("#F6F7F9"))
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            isVerticalScrollBarEnabled = false
            isHorizontalScrollBarEnabled = false
        }
    }
}
