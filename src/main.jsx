import { createRoot } from 'react-dom/client'
import App from './App.jsx'
import './styles.css'

createRoot(document.getElementById('root')).render(<App />)

// تحديث الواجهة عن بعد (اختياري، على المنصة الأصلية فقط)
import { initOta } from './ota'
initOta()

// العمل أوفلاين: service worker بيخزّن قشرة التطبيق وأصوله، فالتطبيق يقلع من غير نت.
// على المنصة الأصلية (Capacitor) الواجهة محلية أصلاً، فمش محتاجينه.
const isNative = () => {
  try {
    return !!window.Capacitor?.isNativePlatform?.()
  } catch {
    return false
  }
}
const secureCtx = location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1'
if ('serviceWorker' in navigator && secureCtx && !isNative()) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {})
  })
}
