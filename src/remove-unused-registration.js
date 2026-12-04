// Operator-only startup maintenance; no HTTP endpoint, disabled by default.
export async function removeUnusedRegistration(transaction, rawId) {
  if (!rawId) return 'disabled';
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(rawId)) return 'invalid_target';
  return transaction(async db => {
    const locked = await db.query('SELECT id FROM users WHERE id=$1 FOR UPDATE', [rawId]);
    if (!locked.rowCount) return 'already_absent';
    const removed = await db.query(`DELETE FROM users u WHERE u.id=$1
      AND u.email_verified_at IS NULL AND NOT u.banned
      AND u.paid_credits=0 AND u.free_requests_used=0 AND u.subscribed_until IS NULL
      AND NOT EXISTS (SELECT 1 FROM billing_events WHERE user_id=u.id)
      AND NOT EXISTS (SELECT 1 FROM usage_events WHERE user_id=u.id)
      AND NOT EXISTS (SELECT 1 FROM support_items WHERE user_id=u.id)
      AND NOT EXISTS (SELECT 1 FROM sessions WHERE user_id=u.id)
      RETURNING u.id`, [rawId]);
    return removed.rowCount===1?'removed':'protected';
  });
}
