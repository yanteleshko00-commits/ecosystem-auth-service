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
 let uid,unverifiedId,child;
 const call=async(path,body,headers={})=>{
   const r=await fetch(base+path,{method:'POST',headers:{'Content-Type':'application/json',...headers},body:JSON.stringify(body),signal:AbortSignal.timeout(5000)});
   return {status:r.status,data:await r.json()};
 };
 const svc={'x-service-id':'nexora','x-service-api-key':key};
 try{
   const u=await pool.query("INSERT INTO users (name,email,password_hash,email_verified_at) VALUES ('CI test', $1,'not-used',NOW()) RETURNING id",[email]);
   uid=u.rows[0].id;
   await pool.query("INSERT INTO email_tokens (user_id,token_hash,purpose,expires_at) VALUES ($1,$2,'login',NOW()+INTERVAL '15 minutes')",[uid,hash('123456')]);
   child=spawn(process.execPath,['src/server.js'],{env:{...process.env,NEXORA_CONSOLE_SECRET:consoleSecret},stdio:'ignore'});
   let ready=false;for(let i=0;i<50;i++){try{if((await fetch(base+'/health',{signal:AbortSignal.timeout(1000)})).ok){ready=true;break;}}catch{}await new Promise(r=>setTimeout(r,200));}
   assert.equal(ready,true,'auth server must start');
   const freshEmail='password-'+crypto.randomUUID()+'@example.test',password='CI-password-123!';
   const signup=await call('/v1/auth/register',{name:'Password CI',email:freshEmail,password});
   assert.equal(signup.status,201);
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
   // Actual production checkout module, simulated provider, actual isolated PostgreSQL grant.
   const {createBilling}=await import('./fixtures/yookassa-billing.mjs');
   const paymentId=crypto.randomUUID(),orderId=crypto.randomUUID();
   let providerPayment,providerCreates=0,grantCalls=0;
   const env={YOOKASSA_MODE:'live',YOOKASSA_LIVE_APPROVED:'1',YOOKASSA_SHOP_ID:'12345',YOOKASSA_SECRET_KEY:'live_fake_ci_only',PAYMENT_WEBHOOK_SECRET:webhook,YOOKASSA_RETURN_ORIGIN:'https://nexora-lobby.onrender.com',YOOKASSA_PILOT_USER_ID:uid};
   const provider='https://api.yookassa.ru/v3/payments';
   const transport=async(url,opt)=>{
    if(url===base+'/v1/internal/payments/grant'){
     if(opt.body!=='{}')grantCalls++;
     return fetch(url,opt);
    }
    if(url===provider+'?limit=1'&&opt.method==='GET')return Response.json({items:[]});
    if(url===provider&&opt.method==='POST'){
     providerCreates++;
     const payload=JSON.parse(opt.body);
     assert.deepEqual(payload.amount,{value:'99.00',currency:'RUB'});
     assert.equal(payload.confirmation.return_url,'https://nexora-lobby.onrender.com/billing.html?returned=1');
     providerPayment={id:paymentId,status:'pending',paid:false,amount:payload.amount,metadata:payload.metadata,test:false,recipient:{account_id:'12345'},confirmation:{confirmation_url:'https://yookassa.ru/ci-only'}};
     return Response.json(providerPayment);
    }
    if(url===provider+'/'+paymentId&&(!opt.method||opt.method==='GET'))return Response.json(providerPayment);
    throw Error('Unexpected request blocked by isolated transport');
   };
   assert.match(base,/^http:\/\/127\.0\.0\.1:/);
   const billing=createBilling({env,authOrigin:base,fetchImpl:transport});
   assert.equal(billing.canPurchase(uid),true);
   assert.equal(billing.canPurchase(unverifiedId),false);
   await billing.preflight();
   const created=await billing.create(uid,'mini',orderId);
   assert.equal(created.status,'pending');assert.equal(providerCreates,1);
   console.log('QA Mini: created 99 RUB simulated checkout, correct Lobby return');
   const notification={type:'notification',event:'payment.succeeded',object:{id:paymentId,status:'succeeded',paid:true}};
   await assert.rejects(billing.webhook(notification),{status:503});
   assert.equal(grantCalls,0);
   providerPayment.status='succeeded';providerPayment.paid=true;
   await assert.rejects(billing.status(unverifiedId,paymentId),{status:404});
   providerPayment.amount.value='1.00';
   await assert.rejects(billing.status(uid,paymentId),{status:404});
   providerPayment.amount.value='99.00';
   assert.equal(grantCalls,0);
   await Promise.all([billing.webhook(notification),billing.webhook(notification)]);
   const status=await billing.status(uid,paymentId);
   assert.equal(status.credited,true);assert.equal(status.credits,5);
   const rows=await pool.query('SELECT count(*)::int AS events, COALESCE(sum(credits_granted),0)::int AS credits FROM billing_events WHERE user_id=$1',[uid]);
   assert.deepEqual(rows.rows[0],{events:1,credits:5});assert.equal(grantCalls,3);
   console.log('QA Mini: real isolated PostgreSQL grant +5, three deliveries => one record');
   const sandbox=createBilling({env:{...env,YOOKASSA_MODE:'test',YOOKASSA_SECRET_KEY:'test_fake_ci_only'},authOrigin:base,fetchImpl:async(url,opt)=>{
    if(url===provider&&opt.method==='POST'){const payload=JSON.parse(opt.body);providerPayment={...providerPayment,metadata:payload.metadata,test:true,status:'succeeded',paid:true};return Response.json(providerPayment);}
    if(url===provider+'/'+paymentId)return Response.json(providerPayment);
    throw Error('Test payment must never call grant');
   }});
   await sandbox.create(uid,'mini',crypto.randomUUID());
   const fake=await sandbox.status(uid,paymentId);
   assert.equal(fake.test,true);assert.equal(fake.credited,false);
   console.log('QA Mini: sandbox payment cannot increase real balance');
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
   assert.equal((await call('/v1/internal/session/revoke',{userId:uid,sessionId:session},svc)).status,200);
   assert.equal((await call('/v1/internal/session/validate',{userId:uid,sessionId:session},svc)).status,401);
   assert.equal((await call('/v1/internal/usage/reserve',{...reservation,idempotencyKey:crypto.randomUUID()},svc)).status,404);

   const adminHeaders={Authorization:'Bearer '+consoleSecret};
   const adminPath='/v1/console/users';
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
   if(unverifiedId)await pool.query('DELETE FROM users WHERE id=$1',[unverifiedId]);
   if(uid)await pool.query('DELETE FROM users WHERE id=$1',[uid]);
   await pool.end();
 }
});
