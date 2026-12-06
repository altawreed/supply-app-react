export default function KeyPoint({ label, value, cls, icon: Icon, tint }) {
  return (
    <div className={"k" + (tint ? " t-" + tint : "")}>
      {Icon ? (
        <span className={'ic ' + (tint || '')}>
          <Icon size={16} strokeWidth={2.2} />
        </span>
      ) : null}
      <div className="kv">
        <span>{label}</span>
        <b className={cls}>{value}</b>
      </div>
    </div>
  )
}
