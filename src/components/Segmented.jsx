export default function Segmented({ items, value, onPick }) {
  return (
    <div className="seg">
      {items.map(([k, l, Icon]) => (
        <button key={k} className={k == value ? 'on' : ''} onClick={() => onPick(k)}>
          {Icon ? <Icon size={15} strokeWidth={2.2} /> : null}
          <span>{l}</span>
        </button>
      ))}
    </div>
  )
}
