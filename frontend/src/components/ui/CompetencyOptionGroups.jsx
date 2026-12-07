import { COMPETENCY_CATALOG, COMPETENCY_GROUPS } from '../../lib/profileLabels.js'

export function CompetencyOptionGroups({ current }) {
  const legacy = current && !COMPETENCY_CATALOG.includes(current) ? current : ''

  return (
    <>
      {legacy ? <option value={legacy}>{legacy}</option> : null}
      {COMPETENCY_GROUPS.map((group) => (
        <optgroup key={group.title} label={group.title}>
          {group.items.map((item) => (
            <option key={`${group.title}-${item}`} value={item}>
              {item}
            </option>
          ))}
        </optgroup>
      ))}
    </>
  )
}
