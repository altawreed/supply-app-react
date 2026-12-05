export default function KeyPoint({ label, value, cls }) {
  return (
    <div className="k">
      <span>{label}</span>
      <b className={cls}>{value}</b>
    </div>
  )
}
