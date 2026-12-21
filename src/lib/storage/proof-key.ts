/**
 * Proof object keys. New proofs are grouped per raffle inside the single
 * private bucket: `proofs/<raffleId>/<assetId>`. Historical rows keep the flat
 * `proofs/<assetId>` key and must stay valid (objects are never moved).
 */
export function proofObjectKey(raffleId: string, assetId: string) {
  return `proofs/${raffleId}/${assetId}`
}

export function isProofKeyFor(key: string, raffleId: string, assetId: string) {
  return key === proofObjectKey(raffleId, assetId) || key === `proofs/${assetId}`
}
