import { kycBadgeLabel, kycBadgeVariant } from '../../lib/kycLabels.js'
import { Badge } from '../ui/Badge.jsx'

export function KycBadge({ status }) {
  return <Badge variant={kycBadgeVariant(status)}>{kycBadgeLabel(status)}</Badge>
}
