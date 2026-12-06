import {
  generateAuthenticationOptions, generateRegistrationOptions,
  verifyAuthenticationResponse, verifyRegistrationResponse
} from '@simplewebauthn/server';
import { pool, transaction } from './db.js';

const ownerHandle = Buffer.from('nexora-developer-console');
const maxCredentials = 10;
const validId = value => typeof value === 'string' && /^[a-zA-Z0-9_-]{1,2048}$/.test(value);

function relyingParty() {
  try {
    const url = new URL(process.env.NEXORA_PASSKEY_ORIGIN || 'https://nexora-lobby.onrender.com');
    const local = process.env.NODE_ENV !== 'production' && url.protocol === 'http:' && url.hostname === 'localhost';
    if ((!local && url.protocol !== 'https:') || url.href !== url.origin + '/') return null;
    return url;
  } catch {
    return null;
  }
}

export async function consolePasskeys(req, res) {
  const rp = relyingParty();
  if (!rp) return res.status(503).json({error: 'passkeys_unavailable'});
  const {action, id, response, challenge} = req.body ?? {};

  if (action === 'list') {
    const result = await pool.query('SELECT credential_id AS id, created_at FROM console_passkeys ORDER BY created_at DESC');
    return res.json({keys: result.rows});
  }
  if (action === 'remove' && validId(id)) {
    await pool.query('DELETE FROM console_passkeys WHERE credential_id=$1', [id]);
    return res.json({ok: true});
  }
  if (action === 'register_options') {
    const existing = await pool.query('SELECT credential_id FROM console_passkeys');
    if (existing.rowCount >= maxCredentials) return res.status(409).json({error: 'passkey_limit'});
    const options = await generateRegistrationOptions({
      rpName: 'NEXALVI', rpID: rp.hostname, userID: ownerHandle,
      userName: 'developer', userDisplayName: 'Администратор NEXALVI',
      attestationType: 'none', timeout: 60000,
      excludeCredentials: existing.rows.map(row => ({id: row.credential_id})),
      authenticatorSelection: {
        authenticatorAttachment: 'platform', residentKey: 'required', userVerification: 'required'
      }
    });
    return res.json(options);
  }
  if (action === 'login_options') {
    return res.json(await generateAuthenticationOptions({
      rpID: rp.hostname, timeout: 60000, userVerification: 'required'
    }));
  }
  if (!validId(response?.id) || typeof challenge !== 'string' || !/^[a-zA-Z0-9_-]{43,128}$/.test(challenge)) {
    return res.status(400).json({error: 'invalid_request'});
  }
  if (action === 'register_verify') {
    let result;
    try {
      result = await verifyRegistrationResponse({
        response, expectedChallenge: challenge, expectedOrigin: rp.origin, expectedRPID: rp.hostname,
        requireUserVerification: true
      });
    } catch {
      return res.status(400).json({error: 'invalid_passkey'});
    }
    if (!result.verified) return res.status(400).json({error: 'invalid_passkey'});
    const credential = result.registrationInfo.credential;
    const inserted = await transaction(async db => {
      await db.query("SELECT pg_advisory_xact_lock(hashtext('nexora_console_passkey_registration'))");
      const {rows: [count]} = await db.query('SELECT count(*)::int AS total FROM console_passkeys');
      if (count.total >= maxCredentials) return false;
      const result = await db.query(
        'INSERT INTO console_passkeys (credential_id,public_key,counter) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING',
        [credential.id, Buffer.from(credential.publicKey), credential.counter]
      );
      return result.rowCount === 1;
    });
    return inserted ? res.json({ok: true}) : res.status(409).json({error: 'passkey_not_added'});
  }
  if (action === 'login_verify') {
    const {rows: [key]} = await pool.query('SELECT public_key,counter FROM console_passkeys WHERE credential_id=$1', [response.id]);
    if (!key || (response.response?.userHandle && response.response.userHandle !== ownerHandle.toString('base64url'))) {
      return res.status(401).json({error: 'invalid_passkey'});
    }
    let result;
    const counter = Number(key.counter);
    try {
      result = await verifyAuthenticationResponse({
        response, expectedChallenge: challenge, expectedOrigin: rp.origin, expectedRPID: rp.hostname,
        credential: {id: response.id, publicKey: key.public_key, counter},
        requireUserVerification: true
      });
    } catch {
      return res.status(401).json({error: 'invalid_passkey'});
    }
    if (!result.verified) return res.status(401).json({error: 'invalid_passkey'});
    const updated = await pool.query('UPDATE console_passkeys SET counter=$2 WHERE credential_id=$1 AND counter=$3',
      [response.id, result.authenticationInfo.newCounter, counter]);
    return updated.rowCount === 1 ? res.json({ok: true}) : res.status(401).json({error: 'invalid_passkey'});
  }
  return res.status(400).json({error: 'invalid_request'});
}
