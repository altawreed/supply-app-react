export default function Segmented({ items, value, onPick }) {
  return (
    <div className="seg">
      {items.map(([k, l]) => (
        <button key={k} className={k == value ? 'on' : ''} onClick={() => onPick(k)}>
          {l}
        </button>
      ))}
    </div>
  )
}
