export default function SectionTitle({ icon: Icon, children, tint }) {
  return (
    <h2>
      {Icon ? (
        <span className={'ic sm ' + (tint || '')}>
          <Icon size={15} strokeWidth={2.3} />
        </span>
      ) : null}
      <span>{children}</span>
    </h2>
  )
}
