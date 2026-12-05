// All reward amounts are server-owned. Call grantQuest inside the caller's transaction.
export const rewardCredits=Object.freeze({install:1,telegram:2,referral_register:2,referral_purchase:3});
export async function grantQuest(db,userId,kind,subject){
 const credits=rewardCredits[kind];if(!Number.isInteger(credits))throw Error('unknown quest');
 const user=await db.query('SELECT id FROM users WHERE id=$1 AND NOT banned FOR UPDATE',[userId]);if(!user.rowCount)return false;
 // The user row lock serializes all claims, including referrals from different friends.
 const previous=await db.query('SELECT 1 FROM quest_rewards WHERE user_id=$1 AND kind=$2 LIMIT 1',[userId,kind]);if(previous.rowCount)return false;
 const inserted=await db.query('INSERT INTO quest_rewards(user_id,kind,subject,credits) VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING RETURNING credits',[userId,kind,subject,credits]);
 if(!inserted.rowCount)return false;
 await db.query('UPDATE users SET paid_credits=paid_credits+$2,updated_at=now() WHERE id=$1',[userId,credits]);return true;
}
export async function recordReferral(db,invitee,code,deviceHash){
 if(!code)return;
 await db.query(`INSERT INTO quest_referrals(invitee_id,inviter_id)
 SELECT $1,c.user_id FROM quest_referral_codes c JOIN users u ON u.id=c.user_id
 WHERE c.code=$2 AND c.user_id<>$1 AND NOT u.banned
 AND NOT EXISTS(SELECT 1 FROM device_accounts d WHERE d.user_id=c.user_id AND d.device_hash=$3)
 ON CONFLICT DO NOTHING`,[invitee,code,deviceHash]);
}
export async function rewardReferral(db,invitee,kind){
 const r=await db.query('SELECT inviter_id FROM quest_referrals WHERE invitee_id=$1',[invitee]);if(!r.rowCount)return false;
 const inviter=r.rows[0].inviter_id;
 if(kind==='referral_purchase'){
  const registration=await db.query("SELECT 1 FROM quest_rewards WHERE user_id=$1 AND kind='referral_register'",[inviter]);
  if(!registration.rowCount)return false;
 }
 return grantQuest(db,inviter,kind,invitee);
}
export async function questStatus(db,userId){
 const code=await db.query('INSERT INTO quest_referral_codes(user_id) VALUES($1) ON CONFLICT(user_id) DO UPDATE SET user_id=EXCLUDED.user_id RETURNING code',[userId]);
 const events=await db.query('SELECT kind,COUNT(*)::int AS count,COALESCE(SUM(credits),0)::int AS credits FROM quest_rewards WHERE user_id=$1 GROUP BY kind',[userId]);
 const rows=Object.fromEntries(events.rows.map(r=>[r.kind,r]));
 return {code:code.rows[0].code,installed:!!rows.install,telegram:!!rows.telegram,registrations:Math.min(1,rows.referral_register?.count||0),purchases:Math.min(1,rows.referral_purchase?.count||0),earned:events.rows.reduce((sum,r)=>sum+r.credits,0)};
}
