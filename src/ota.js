// تحديث الواجهة عن بعد (OTA) — Capacitor Updater في الوضع الذاتي (بدون خدمة مدفوعة).
// الواجهة المدمجة في التطبيق تبقى الأساس؛ التحديث يُنزّل ويتحقق ثم يُطبّق،
// وإذا لم يبدأ الحزمة الجديدة بنجاح يرجع تلقائياً للحزمة السابقة.
import { CapacitorUpdater } from '@capgo/capacitor-updater'

const MANIFEST_URL =
  import.meta.env.VITE_OTA_URL || 'https://supply-ota.pages.dev/manifest.json'

const isNative = () => {
  try {
    return !!window.Capacitor?.isNativePlatform?.()
  } catch {
    return false
  }
}

async function currentVersion() {
  try {
    const res = await CapacitorUpdater.current()
    return res?.bundle?.version || res?.version || null
  } catch {
    return null
  }
}

export async function checkForUiUpdate() {
  if (!isNative()) return null

  const res = await fetch(MANIFEST_URL + '?t=' + Date.now(), { cache: 'no-store' })
  if (!res.ok) return null

  const manifest = await res.json()
  if (!manifest?.url || !manifest?.version) return null
  if (manifest.version === (await currentVersion())) return null

  const bundle = await CapacitorUpdater.download({
    url: manifest.url,
    version: manifest.version,
    checksum: manifest.checksum,
  })

  // set() يعيد تشغيل التطبيق على الحزمة الجديدة. لو لم تُنادَ notifyAppReady
  // بعد الإقلاع، يرجّع المحرّك الحزمة السابقة تلقائياً.
  await CapacitorUpdater.set({ id: bundle.id })
  return bundle
}

export async function initOta() {
  if (!isNative()) return
  try {
    await CapacitorUpdater.notifyAppReady()
  } catch {
    /* ليست منصة أصلية أو المحرّك غير متاح */
  }
  try {
    await checkForUiUpdate()
  } catch (err) {
    console.warn('OTA: تم تخطي التحديث', err)
  }
}
