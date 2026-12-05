const TABS = [
  ['home', 'ملخص'],
  ['lines', 'توريد'],
  ['pays', 'دفعات'],
  ['cust', 'العملاء'],
  ['more', 'المزيد'],
]

export default function BottomNav({ tab, onGo }) {
  return (
    <nav>
      {TABS.map(([k, l]) => (
        <button key={k} className={k == tab ? 'on' : ''} onClick={() => onGo(k)}>
          {l}
        </button>
      ))}
    </nav>
  )
}
