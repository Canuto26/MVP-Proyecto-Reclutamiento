export function Checkbox({ id, children, ...props }) {
  return (
    <label className="checkbox" htmlFor={id}>
      <input id={id} type="checkbox" {...props} />
      <span>{children}</span>
    </label>
  )
}
