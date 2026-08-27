import { Shell } from '../layout/Shell.jsx'
import { Button } from '../ui/Button.jsx'
import { KycBadge } from './KycBadge.jsx'

export function KycLayout({ status, backTo, backLabel, children }) {
  return (
    <Shell
      nav={
        <>
          <KycBadge status={status} />
          {backTo ? (
            <Button variant="ghost" to={backTo}>
              {backLabel}
            </Button>
          ) : null}
        </>
      }
    >
      {children}
    </Shell>
  )
}
