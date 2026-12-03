import { SPECIALTIES, SPECIALTY_GROUPS } from '../../lib/profileLabels.js'

export function SpecialtyOptionGroups({ current }) {
  const legacy = current && !SPECIALTIES.includes(current) ? current : ''

  return (
    <>
      {legacy ? <option value={legacy}>{legacy}</option> : null}
      {SPECIALTY_GROUPS.map((group) => (
        <optgroup key={group.title} label={group.title}>
          {group.items.map((item) => (
            <option key={item} value={item}>
              {item}
            </option>
          ))}
        </optgroup>
      ))}
    </>
  )
}
