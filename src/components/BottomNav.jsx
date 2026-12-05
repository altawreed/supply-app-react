import { LayoutDashboard, PackagePlus, Wallet, Users, LayoutGrid } from 'lucide-react'

const TABS = [
  ['home', 'ملخص', LayoutDashboard],
  ['lines', 'توريد', PackagePlus],
  ['pays', 'دفعات', Wallet],
  ['cust', 'العملاء', Users],
  ['more', 'المزيد', LayoutGrid],
]

export default function BottomNav({ tab, onGo }) {
  return (
    <nav>
      {TABS.map(([k, l, Icon]) => (
        <button key={k} className={k == tab ? 'on' : ''} onClick={() => onGo(k)}>
          <Icon size={20} strokeWidth={2.1} />
          <span>{l}</span>
        </button>
      ))}
    </nav>
  )
}
