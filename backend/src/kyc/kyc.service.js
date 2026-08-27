import { pool } from '../db.js'
import { kycStatusFromLatest } from './kycStatus.js'

export { KYC_ROW_STATUSES, KYC_SOURCES, PROFILE_KYC_NONE, kycStatusFromLatest } from './kycStatus.js'

export async function getLatestKycForProfile(profileId) {
  const result = await pool.query(
    `SELECT id, status, source, requested_at, resolved_at
     FROM kyc_verifications
     WHERE aspirant_profile_id = $1
     ORDER BY requested_at DESC
     LIMIT 1`,
    [profileId],
  )
  return result.rows[0] || null
}

export async function getProfileKycStatus(profileId) {
  const latest = await getLatestKycForProfile(profileId)
  return kycStatusFromLatest(latest)
}
