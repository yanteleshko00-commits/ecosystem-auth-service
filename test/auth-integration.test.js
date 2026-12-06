import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import crypto from 'node:crypto';

test('PostgreSQL: OTP lockout, OAuth, billing and account administration', {skip:process.env.RUN_AUTH_INTEGRATION!=='1',timeout:60000},async()=>{
 const pepper=process.env.TOKEN_PEPPER;
 const key=process.env.NEXORA_SERVICE_API_KEY;
 const secret=process.env.NEXORA_CLIENT_SECRET;
 const webhook=process.env.PAYMENT_WEBHOOK_SECRET;
 const consoleSecret=process.env.NEXORA_CONSOLE_SECRET||'local-integration-console-secret-only';
 const base=process.env.AUTH_PUBLIC_URL;
 const {pool}=await import('../src/db.js');
 const hash=s=>crypto.createHmac('sha256',pepper).update(s).digest('hex');
 const email='integration-'+crypto.randomUUID()+'@example.test';
 let uid,unverifiedId,friendId,secondFriendId,child,nativeBotId;
 const challengeHashes=[];
 const call=async(path,body,headers={})=>{
   const r=await fetch(base+path,{method:'POST',headers:{'Content-Type':'application/json',...headers},body:JSON.stringify(body),signal:AbortSignal.timeout(5000)});
   return {status:r.status,data:await r.json()};
 };
 const svc={'x-service-id':'nexora','x-service-api-key':key};
 async function telegramLogin(telegramId,name,referralCode=null,checkReplay=false,automatic=false){
   const challenge=crypto.randomBytes(24).toString('base64url'),browser=crypto.randomBytes(32).toString('base64url');
   challengeHashes.push(hash(challenge));
   await pool.query("INSERT INTO telegram_login_challenges(challenge_hash,browser_hash,device_hash,referral_code,expires_at,qr_login) VALUES($1,$2,$3,$4,NOW()+INTERVAL '10 minutes',$5)",[hash(challenge),hash(browser),hash(crypto.randomUUID()),referralCode,automatic]);
   const body={challenge,telegramId,name};
   const headers={cookie:'nexora_tg_login='+browser};
   if(automatic)assert.equal((await call('/v1/auth/telegram/finish',{automatic:true},headers)).status,202);
   assert.equal((await call('/v1/internal/telegram-login/confirm',body)).status,401);
   const proof=await call('/v1/internal/telegram-login/confirm',body,svc);
   assert.equal(proof.status,200);assert.match(proof.data.code,/^\d{6}$/);
   assert.equal(proof.data.automatic,automatic);
   if(!automatic)assert.equal((await call('/v1/auth/telegram/finish',{automatic:true},headers)).status,400);
   assert.equal((await call('/v1/auth/telegram/finish',{code:'12345678'},headers)).status,400);
   const finish=automatic?{automatic:true}:{code:proof.data.code};
   assert.equal((await call('/v1/auth/telegram/finish',finish,headers)).status,200);
   if(checkReplay)assert.equal((await call('/v1/auth/telegram/finish',finish,headers)).status,400);
   return (await pool.query('SELECT id FROM users WHERE telegram_user_id=$1',[String(telegramId)])).rows[0].id;
 }
 try{
   const u=await pool.query("INSERT INTO users (name,email,password_hash,email_verified_at) VALUES ('CI test', $1,'not-used',NOW()) RETURNING id",[email]);
   uid=u.rows[0].id;
   await pool.query("INSERT INTO email_tokens (user_id,token_hash,purpose,expires_at) VALUES ($1,$2,'login',NOW()+INTERVAL '15 minutes')",[uid,hash('123456')]);
   child=spawn(process.execPath,['src/server.js'],{env:{...process.env,NEXORA_CONSOLE_SECRET:consoleSecret},stdio:'ignore'});
   let ready=false;for(let i=0;i<50;i++){try{if((await fetch(base+'/health',{signal:AbortSignal.timeout(1000)})).ok){ready=true;break;}}catch{}await new Promise(r=>setTimeout(r,200));}
   assert.equal(ready,true,'auth server must start');
   const freshEmail='password-'+crypto.randomUUID()+'@example.test',password='CI-password-123!';
   const signup=await call('/v1/auth/register',{name:'Password CI',email:freshEmail,password});
   assert.equal(signup.status,403);assert.equal(signup.data.error,'telegram_required');
   assert.equal((await pool.query('SELECT id FROM users WHERE email=$1',[freshEmail])).rowCount,0);
   // Existing email/password accounts must continue to work after registration changes.
   const {hashPassword}=await import('../src/security.js');
   await pool.query('INSERT INTO users(name,email,password_hash) VALUES($1,$2,$3)',['Password CI',freshEmail,await hashPassword(password)]);
   const fresh=(await pool.query('SELECT id,email_verified_at FROM users WHERE email=$1',[freshEmail])).rows[0];
   assert.ok(fresh);unverifiedId=fresh.id;assert.equal(fresh.email_verified_at,null);
   assert.equal((await pool.query('SELECT COUNT(*)::int AS total FROM email_tokens WHERE user_id=$1',[unverifiedId])).rows[0].total,0);
   assert.equal((await call('/v1/auth/login',{email:freshEmail,password:'wrong-password'})).status,401);
   const loginResponse=await fetch(base+'/v1/auth/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:freshEmail,password})});
   assert.equal(loginResponse.status,200);
   const cookie=loginResponse.headers.get('set-cookie').split(';')[0];
   const account=await fetch(base+'/v1/me',{headers:{cookie}});
   assert.equal(account.status,200);
   const liveSession=(await pool.query('SELECT id FROM sessions WHERE user_id=$1',[unverifiedId])).rows[0].id;
   assert.equal((await call('/v1/internal/session/validate',{userId:unverifiedId,sessionId:liveSession},svc)).status,200);
   assert.equal((await call('/v1/auth/resend-verification',{email:freshEmail})).status,401);
   assert.equal((await call('/v1/auth/forgot-password',{email:freshEmail})).status,200);
   assert.equal((await pool.query('SELECT COUNT(*)::int AS total FROM email_tokens WHERE user_id=$1',[unverifiedId])).rows[0].total,0);
   await pool.query('UPDATE users SET banned=true WHERE id=$1',[unverifiedId]);
   assert.equal((await call('/v1/auth/login',{email:freshEmail,password})).status,403);
   assert.equal((await call('/v1/internal/session/validate',{userId:unverifiedId,sessionId:liveSession},svc)).status,401);
   for(let i=0;i<5;i++)assert.equal((await call('/v1/auth/verify-login-code',{email,code:'000000'})).status,400);
   assert.equal((await call('/v1/auth/verify-login-code',{email,code:'123456'})).status,400);
   const locked=await pool.query("SELECT failed_attempts,used_at FROM email_tokens WHERE user_id=$1",[uid]);
   assert.equal(locked.rows[0].failed_attempts,5);assert.ok(locked.rows[0].used_at);
   const session=(await pool.query("INSERT INTO sessions(user_id,token_hash,expires_at) VALUES($1,$2,NOW()+INTERVAL '1 day') RETURNING id",[uid,hash('session-'+crypto.randomUUID())])).rows[0].id;
   const code=crypto.randomBytes(32).toString('base64url'),verifier=crypto.randomBytes(32).toString('base64url');
   const challenge=crypto.createHash('sha256').update(verifier).digest('base64url');
   const redirect=process.env.NEXORA_REDIRECT_URI;
   await pool.query("INSERT INTO oauth_codes (code_hash,user_id,client_id,redirect_uri,code_challenge,expires_at,session_id) VALUES($1,$2,'nexora',$3,$4,NOW()+INTERVAL '2 minutes',$5)",[hash(code),uid,redirect,challenge,session]);
   const body={client_id:'nexora',client_secret:secret,grant_type:'authorization_code',code,code_verifier:verifier,redirect_uri:redirect};
   const oauth=await call('/oauth/token',body);assert.equal(oauth.status,200);assert.equal(oauth.data.sessionId,session);
   assert.equal((await call('/oauth/token',body)).status,400);
   assert.equal((await call('/v1/internal/session/validate',{userId:uid,sessionId:session},svc)).status,200);
   const reservation={userId:uid,sessionId:session,idempotencyKey:crypto.randomUUID()};
   const one=await call('/v1/internal/usage/reserve',reservation,svc);
   const two=await call('/v1/internal/usage/reserve',reservation,svc);
   assert.equal(one.status,200);assert.equal(two.data.reservationId,one.data.reservationId);assert.equal(two.data.replayed,true);
   const finalize='/v1/internal/usage/'+one.data.reservationId+'/finalize';
   assert.equal((await call(finalize,{outcome:'failure'},svc)).data.status,'refunded');
   assert.equal((await call(finalize,{outcome:'failure'},svc)).data.replayed,true);
   const payment={eventId:crypto.randomUUID(),userId:uid,packageId:'mini',amountRub:99};
   const payHeaders={'x-payment-webhook-secret':webhook};
   assert.equal((await call('/v1/internal/payments/grant',payment,payHeaders)).data.creditsGranted,5);
   assert.equal((await call('/v1/internal/payments/grant',payment,payHeaders)).data.duplicate,true);
   const balance=await pool.query('SELECT free_requests_used,paid_credits FROM users WHERE id=$1',[uid]);
   assert.equal(balance.rows[0].free_requests_used,0);assert.equal(balance.rows[0].paid_credits,5);
   await pool.query("UPDATE users SET subscribed_until=NOW()+INTERVAL '1 day' WHERE id=$1",[uid]);
   const live=await call('/v1/internal/session/validate',{userId:uid,sessionId:session},svc);
   assert.equal(live.data.subscription.active,true);
   const reserved=await Promise.all(['chat','image','text','math'].map(product=>call('/v1/internal/usage/reserve',{userId:uid,sessionId:session,idempotencyKey:crypto.randomUUID(),product},svc)));
   assert.ok(reserved.every(r=>r.status===200&&r.data.bucket==='subscription'));
   assert.equal((await call('/v1/internal/usage/reserve',{userId:uid,sessionId:session,idempotencyKey:crypto.randomUUID(),product:'game'},svc)).status,429);
   for(const r of reserved)assert.equal((await call('/v1/internal/usage/'+r.data.reservationId+'/finalize',{outcome:'success'},svc)).status,200);
   const after=await pool.query('SELECT paid_credits FROM users WHERE id=$1',[uid]);assert.equal(after.rows[0].paid_credits,5);
   const questBody={userId:uid,sessionId:session};
   const qs=await call('/v1/internal/quests',{...questBody,action:'status'},svc);
   assert.equal(qs.status,200);assert.ok(qs.data.code);
   assert.equal((await call('/v1/internal/quests',{...questBody,action:'telegram'})).status,401);
   const claims=await Promise.all([1,2,3].map(()=>call('/v1/internal/quests',{...questBody,action:'telegram'},svc)));
   assert.equal(claims.filter(r=>r.data.awarded===true).length,1);
   const friendTelegramId=crypto.randomInt(1000000000,2000000000);
   friendId=await telegramLogin(friendTelegramId,'Referral CI',qs.data.code,true,true);
   assert.equal(await telegramLogin(friendTelegramId,'Referral CI'),friendId);

   const nativeTelegramId=crypto.randomInt(1000000000,2000000000);
   const nativeReg={telegramId:nativeTelegramId,name:'Telegram native CI'};
   assert.equal((await call('/v1/internal/telegram/register',nativeReg)).status,401);
   const registered=await call('/v1/internal/telegram/register',nativeReg,svc);
   assert.equal(registered.status,200);assert.equal(registered.data.created,true);
   const repeated=await call('/v1/internal/telegram/register',nativeReg,svc);
   assert.equal(repeated.status,200);assert.equal(repeated.data.created,false);
   const nativeSession=await call('/v1/internal/telegram/session',{telegramId:nativeTelegramId,updateId:crypto.randomInt(1,1000000000)},svc);
   assert.equal(nativeSession.status,200);nativeBotId=nativeSession.data.user.id;
   assert.equal(await telegramLogin(nativeTelegramId,'Telegram native CI'),nativeBotId);
   const botSessionPath='/v1/internal/telegram/session';
   const updateId=crypto.randomInt(1000000000,2000000000);
   const botRequest={telegramId:friendTelegramId,updateId};
   assert.equal((await call(botSessionPath,botRequest)).status,401);
   assert.equal((await call(botSessionPath,{telegramId:0,updateId},svc)).status,400);
   const botSession=await call(botSessionPath,botRequest,svc);
   assert.equal(botSession.status,200);assert.equal(botSession.data.user.id,friendId);
   assert.equal((await call(botSessionPath,botRequest,svc)).status,409);
   assert.equal((await call('/v1/internal/session/validate',{userId:friendId,sessionId:botSession.data.sessionId},svc)).status,200);
   assert.equal((await call('/v1/internal/session/revoke',{userId:friendId,sessionId:botSession.data.sessionId},svc)).status,200);
   assert.equal((await call('/v1/internal/session/validate',{userId:friendId,sessionId:botSession.data.sessionId},svc)).status,401);
   const linkIdentity={userId:uid,sessionId:session};
   const linkStart='/v1/internal/telegram-link/start',linkConfirm='/v1/internal/telegram-link/confirm',linkFinish='/v1/internal/telegram-link/finish';
   assert.equal((await call(linkStart,linkIdentity)).status,401);
   const linkedTelegram=crypto.randomInt(3000000000,4000000000);
   const linkChallenge=await call(linkStart,linkIdentity,svc);
   assert.equal(linkChallenge.status,200);assert.match(linkChallenge.data.challenge,/^[A-Za-z0-9_-]{32}$/);
   const linkProof=await call(linkConfirm,{challenge:linkChallenge.data.challenge,telegramId:linkedTelegram},svc);
   assert.equal(linkProof.status,200);
   assert.equal((await call(linkFinish,{...linkIdentity,challenge:linkChallenge.data.challenge,code:linkProof.data.code},svc)).status,200);
   assert.equal((await call(linkFinish,{...linkIdentity,challenge:linkChallenge.data.challenge,code:linkProof.data.code},svc)).status,400);
   assert.equal((await call(botSessionPath,{telegramId:linkedTelegram,updateId},svc)).data.user.id,uid);
   assert.equal(await telegramLogin(linkedTelegram,'Existing account CI'),uid);
   const friendPayment={eventId:'yookassa:ci:'+crypto.randomUUID(),userId:friendId,packageId:'mini',amountRub:99};
   assert.equal((await call('/v1/internal/payments/grant',friendPayment,payHeaders)).status,200);
   assert.equal((await call('/v1/internal/payments/grant',friendPayment,payHeaders)).data.duplicate,true);
   assert.equal((await call('/v1/internal/payments/grant',{...friendPayment,eventId:'yookassa:ci:'+crypto.randomUUID()},payHeaders)).status,200);
   const publicInvite=await fetch(base+'/v1/referrals/'+qs.data.code);
   assert.equal(publicInvite.status,200);assert.deepEqual(await publicInvite.json(),{name:'CI test'});
   secondFriendId=await telegramLogin(crypto.randomInt(2000000000,3000000000),'Second referral CI',qs.data.code);
   assert.equal((await call('/v1/internal/payments/grant',{...friendPayment,userId:secondFriendId,eventId:'yookassa:ci:'+crypto.randomUUID()},payHeaders)).status,200);
   const finalQuests=await call('/v1/internal/quests',{...questBody,action:'status'},svc);
   assert.equal(finalQuests.data.earned,7);assert.equal(finalQuests.data.registrations,1);assert.equal(finalQuests.data.purchases,1);
   assert.equal((await pool.query('SELECT paid_credits FROM users WHERE id=$1',[uid])).rows[0].paid_credits,12);
   assert.equal((await call('/v1/internal/session/revoke',{userId:uid,sessionId:session},svc)).status,200);
   assert.equal((await call('/v1/internal/session/validate',{userId:uid,sessionId:session},svc)).status,401);
   assert.equal((await call('/v1/internal/usage/reserve',{...reservation,idempotencyKey:crypto.randomUUID()},svc)).status,404);

   const adminHeaders={Authorization:'Bearer '+consoleSecret};
   const adminPath='/v1/console/users';
   const workspace='/v1/console/workspace/'+secondFriendId;
   const friendSession=(await pool.query('SELECT id FROM sessions WHERE user_id=$1',[secondFriendId])).rows[0].id;
   const large='90071992547409910001';
   const grant={kind:'credits',title:'Тестовое начисление',credits:large,requestId:crypto.randomUUID()};
   assert.equal((await call(workspace,grant)).status,403);
   assert.equal((await call(workspace,{...grant,credits:'0'},adminHeaders)).status,400);
   assert.equal((await call(workspace,{...grant,credits:1,requestId:crypto.randomUUID()},adminHeaders)).status,201);
   const duplicate=await Promise.all([call(workspace,grant,adminHeaders),call(workspace,grant,adminHeaders)]);
   assert.deepEqual(duplicate.map(r=>r.status).sort(),[200,201]);
   assert.equal(duplicate[0].data.item.id,duplicate[1].data.item.id);
   assert.equal((await call(workspace,{...grant,credits:'2'},adminHeaders)).status,409);
   await pool.query('UPDATE users SET free_requests_used=3 WHERE id=$1',[secondFriendId]);
   const reserveFriend=()=>call('/v1/internal/usage/reserve',{
     userId:secondFriendId,sessionId:friendSession,idempotencyKey:crypto.randomUUID()
   },svc);
   const accountBonus=async()=> (await pool.query('SELECT bonus_generations,paid_credits FROM users WHERE id=$1',[secondFriendId])).rows[0];
   const bonusBefore=(BigInt(large)+1n).toString();
   const paidBefore=(await accountBonus()).paid_credits;
   assert.equal((await accountBonus()).bonus_generations,bonusBefore);
   const exactUsage=(await call('/v1/internal/session/validate',{userId:secondFriendId,sessionId:friendSession},svc)).data.usage;
   assert.equal(exactUsage.paidCredits,(BigInt(bonusBefore)+BigInt(paidBefore)).toString());
   assert.equal(exactUsage.unlimitedGenerations,false);

   const mode={kind:'unlimited',title:'Тестовый безлимит'};
   assert.equal((await call(workspace,{...mode,enabled:true},adminHeaders)).status,201);
   const unmetered=await reserveFriend();
   assert.equal(unmetered.status,200);
   assert.equal((await accountBonus()).bonus_generations,bonusBefore);
   assert.equal((await call('/v1/internal/session/validate',{userId:secondFriendId,sessionId:friendSession},svc)).data.usage.unlimitedGenerations,true);
   assert.equal((await call(workspace,{...mode,enabled:false},adminHeaders)).status,201);
   const debited=await reserveFriend();
   assert.equal(debited.status,200);
   assert.deepEqual(await accountBonus(),{paid_credits:paidBefore,bonus_generations:large});
   for(const event of [unmetered,debited]){
     assert.equal((await call('/v1/internal/usage/'+event.data.reservationId+'/finalize',{outcome:'failure'},svc)).status,200);
   }
   assert.deepEqual(await accountBonus(),{paid_credits:paidBefore,bonus_generations:bonusBefore});
   // Account corrections are transactional, never touch purchased credits and replay safely.
   const correction={kind:'debit',title:'Корректировка бонусов',credits:'3',body:'Synthetic duplicate correction',requestId:crypto.randomUUID()};
   assert.equal((await call(workspace,correction)).status,403);
   const corrected=await call(workspace,correction,adminHeaders);
   assert.equal(corrected.status,201);assert.equal(corrected.data.debitConfirmed,true);
   assert.deepEqual(await accountBonus(),{paid_credits:paidBefore,bonus_generations:(BigInt(bonusBefore)-3n).toString()});
   assert.equal((await call(workspace,correction,adminHeaders)).status,200);
   assert.equal((await call(workspace,{...correction,credits:'4'},adminHeaders)).status,409);
   assert.equal((await call(workspace,{...correction,credits:(BigInt(bonusBefore)+1n).toString(),requestId:crypto.randomUUID()},adminHeaders)).status,409);
   assert.deepEqual(await accountBonus(),{paid_credits:paidBefore,bonus_generations:(BigInt(bonusBefore)-3n).toString()});
   const notice={kind:'announcement',title:'Объявление NEXORA',body:'Synthetic test announcement'};
   assert.equal((await call(workspace,notice,adminHeaders)).status,201);
   assert.equal((await call(workspace,notice,adminHeaders)).status,429);
   const noticeIdentity={userId:secondFriendId,sessionId:friendSession};
   assert.equal((await call('/v1/internal/account-announcement',noticeIdentity)).status,401);
   const fetched=await call('/v1/internal/account-announcement',noticeIdentity,svc);
   assert.equal(fetched.status,200);assert.equal(fetched.data.announcement.body,notice.body);
   assert.equal((await call('/v1/internal/account-announcement',{userId:uid,sessionId:friendSession},svc)).status,401);
   const forget={id:uid,action:'forget',confirmation:email};
   assert.equal((await call(adminPath,forget)).status,403);
   assert.equal((await call(adminPath,{id:uid,action:'forget'},adminHeaders)).status,400);
   assert.equal((await call(adminPath,{...forget,confirmation:freshEmail},adminHeaders)).status,409);
   const otherSession=(await pool.query(
     "INSERT INTO sessions(user_id,token_hash,expires_at) VALUES($1,$2,NOW()+INTERVAL '1 day') RETURNING id",
     [uid,hash('session-'+crypto.randomUUID())]
   )).rows[0].id;
   assert.equal((await call(adminPath,{id:uid,action:'sign_out'},adminHeaders)).status,200);
   assert.equal((await call('/v1/internal/session/validate',{userId:uid,sessionId:otherSession},svc)).status,401);
   assert.equal((await pool.query('SELECT id FROM users WHERE id=$1',[uid])).rowCount,1);

   await pool.query("INSERT INTO support_items(user_id,kind,title,body) VALUES($1,'note','CI account','synthetic')",[uid]);
   await pool.query('INSERT INTO device_accounts(device_hash,user_id) VALUES($1,$2)',[hash('device-'+crypto.randomUUID()),uid]);
   const rateKey=hash('auth-email\0'+email);
   assert.equal((await pool.query('SELECT rate_key FROM security_rate_limits WHERE rate_key=$1',[rateKey])).rowCount,1);
   assert.deepEqual(await call(adminPath,forget,adminHeaders),{status:200,data:{forgotten:true}});
   assert.deepEqual(await call(adminPath,forget,adminHeaders),{status:200,data:{forgotten:true}});
   assert.equal((await pool.query('SELECT id FROM users WHERE id=$1',[uid])).rowCount,0);
   assert.equal((await pool.query('SELECT id FROM users WHERE id=$1',[unverifiedId])).rowCount,1);
   for(const table of ['email_tokens','sessions','oauth_codes','usage_events','billing_events','support_items','device_accounts']){
     assert.equal((await pool.query('SELECT user_id FROM '+table+' WHERE user_id=$1',[uid])).rowCount,0,table);
   }
   assert.equal((await pool.query('SELECT rate_key FROM security_rate_limits WHERE rate_key=$1',[rateKey])).rowCount,0);
 }finally{
   if(child){child.kill('SIGTERM');}
   for(const challengeHash of challengeHashes)await pool.query('DELETE FROM telegram_login_challenges WHERE challenge_hash=$1',[challengeHash]);
   if(secondFriendId)await pool.query('DELETE FROM users WHERE id=$1',[secondFriendId]);
   if(nativeBotId)await pool.query('DELETE FROM users WHERE id=$1',[nativeBotId]);
   if(friendId)await pool.query('DELETE FROM users WHERE id=$1',[friendId]);
   if(unverifiedId)await pool.query('DELETE FROM users WHERE id=$1',[unverifiedId]);
   if(uid)await pool.query('DELETE FROM users WHERE id=$1',[uid]);
   await pool.end();
 }
});
