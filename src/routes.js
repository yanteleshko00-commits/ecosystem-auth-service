import crypto from 'node:crypto';
import {loginQrMatrix} from './login-qr.js';
import express from 'express';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import { config } from './config.js';
import { pool, transaction } from './db.js';
import { sendCodeEmail } from './mailer.js';
import {
  clearSessionCookie, findSessionUser, hashPassword, normalizeEmail, randomCode,
  randomToken, requireUser, setSessionCookie, sha256, timingSafeEqualText,
  verifyPassword
} from './security.js';
import { requirePaymentWebhook, requireService } from './service-auth.js';
import { accountUsage, packages, resolveUsageBucket, subscriptionStatus, reservationLimit, productNames } from './policy.js';
import { clearAccountRate, takePersistentRate } from './rate-limits.js';
import { isIP } from 'node:net';
import { consolePasskeys } from './console-passkeys.js';
import {grantQuest,recordReferral,rewardReferral,questStatus} from './quests.js';

export const router = express.Router();
const codeTtlMinutes = 15;
const sessionTtlSeconds = config.SESSION_TTL_DAYS * 86400;
const loginSchema = z.object({ email: z.string().email().max(254), password: z.string().min(6).max(128) });
const emailSchema = z.object({ email: z.string().email().max(254) });
const codeSchema = z.object({ email: z.string().email().max(254), code: z.string().regex(/^\d{6}$/) });
const passwordSchema = z.string().min(8).max(128);

function issueCookieSession(res, token) {
  setSessionCookie(res, token, sessionTtlSeconds);
}

async function createEmailToken(userId, purpose) {
  const code = randomCode();
  await transaction(async db => {
    await db.query('SELECT id FROM users WHERE id = $1 FOR UPDATE',[userId]);
    await db.query(
      'UPDATE email_tokens SET used_at = NOW() WHERE user_id = $1 AND purpose = $2 AND used_at IS NULL',
      [userId, purpose]
    );
    await db.query(
      `INSERT INTO email_tokens (user_id, token_hash, purpose, expires_at)
       VALUES ($1, $2, $3, NOW() + ($4 || ' minutes')::interval)`,
      [userId, sha256(code), purpose, String(codeTtlMinutes)]
    );
  });
  return code;
}

async function consumeEmailToken(userId, code, purpose, db = pool) {
  const result = await db.query(
    `UPDATE email_tokens
        SET failed_attempts = failed_attempts + CASE WHEN token_hash = $2 THEN 0 ELSE 1 END,
            used_at = CASE WHEN token_hash = $2 OR failed_attempts >= 4 THEN NOW() ELSE used_at END
      WHERE id = (
        SELECT id FROM email_tokens
         WHERE user_id = $1 AND purpose = $3 AND used_at IS NULL
           AND expires_at > NOW() AND failed_attempts < 5
         ORDER BY created_at DESC LIMIT 1 FOR UPDATE
      ) RETURNING (token_hash = $2) AS matched`,
    [userId, sha256(code), purpose]
  );
  return result.rows[0]?.matched === true;
}

async function makeSession(userId, res) {
  const token = randomToken(48);
  await transaction(async db=>{
    await db.query('INSERT INTO sessions (user_id, token_hash, expires_at) VALUES ($1, $2, NOW() + ($3 || \' seconds\')::interval)',[userId,sha256(token),String(sessionTtlSeconds)]);
    await rewardReferral(db,userId,'referral_register');
  });
  issueCookieSession(res, token);
}

router.get('/health', async (_req, res) => {
  await pool.query('SELECT 1');
  const hasCredentials = Boolean(config.SMTP_USER && config.SMTP_PASSWORD);
  const hasSender = Boolean(
    config.SMTP_FROM_EMAIL || config.SMTP_USER.includes('@') ||
    (config.SMTP_HOST === 'smtp.yandex.ru' && config.SMTP_USER)
  );
  const brevoConfigured = Boolean(config.BREVO_API_KEY && (config.BREVO_FROM_EMAIL || config.SMTP_FROM_EMAIL));
  const emailDeliveryConfigured = brevoConfigured || (hasCredentials && hasSender);
  const emailDeliveryNote = brevoConfigured ? 'https_api_configuration_present' :
    (!hasCredentials ? 'missing_smtp_credentials' :
    (!hasSender ? 'missing_sender_email' : 'smtp_configuration_present'));
  res.json({
    ok: true,
    service: 'ecosystem-auth',
    database: 'connected',
    emailProvider: brevoConfigured ? 'brevo' : 'yandex_smtp',
    emailDeliveryConfigured,
    emailDeliveryMode: brevoConfigured ? 'https_api' : 'smtp',
    emailDeliveryNote,
    emailCodeTtlMinutes: codeTtlMinutes
  });
});

function requireSameOrigin(req, res, next) {
  const origin = req.get('origin');
  if (origin && origin !== config.authOrigin) return res.status(403).json({ error: 'origin_not_allowed' });
  return next();
}


const telegramChallengePattern=/^[A-Za-z0-9_-]{32}$/;
const telegramBrowserPattern=/^[A-Za-z0-9_-]{43}$/;
const telegramProofPattern=/^\d{6}$/;
const telegramCookie='nexora_tg_login';
const telegramCookieOptions={httpOnly:true,secure:config.cookieSecure,sameSite:'lax',path:'/v1/auth/telegram'};
const telegramUnavailable={error:'telegram_unavailable',message:'Вход через Telegram временно недоступен. Попробуйте позже.'};
router.post('/v1/auth/telegram/start',requireSameOrigin,async(req,res)=>{
 res.set('Cache-Control','no-store');
 if(!await takePersistentRate(pool,'telegram-start',req.clientAddress,12,900))return res.status(429).json({error:'auth_rate_limited',message:'Слишком много попыток. Попробуйте позже.'});
 let username;
 try{
  const response=await fetch('https://nexora-lobby.onrender.com/api/telegram-login/bot',{redirect:'error',signal:AbortSignal.timeout(8000)});
  if(!response.ok)throw Error('bot unavailable');
  const data=await response.json();username=data.username;
  if(typeof username!=='string'||!/^[A-Za-z0-9_]{5,32}$/.test(username))throw Error('invalid bot');
 }catch{return res.status(503).json(telegramUnavailable);}
 const referral=z.string().uuid().optional().safeParse(req.body?.referralCode),qrLogin=req.body?.mode==='qr';
 const rawDevice=req.cookies?.ecosystem_device,validDevice=typeof rawDevice==='string'&&/^[A-Za-z0-9_-]{32,128}$/.test(rawDevice);
 const device=validDevice?rawDevice:randomToken(32),browser=randomToken(32),challenge=randomToken(24);
 if(!validDevice)res.cookie('ecosystem_device',device,{httpOnly:true,secure:config.cookieSecure,sameSite:'lax',path:'/',maxAge:10*365*24*60*60*1000});
 const prior=req.cookies?.[telegramCookie];
 await transaction(async db=>{
  await db.query("DELETE FROM telegram_login_challenges WHERE expires_at < NOW() - INTERVAL '1 hour'");
  if(typeof prior==='string'&&telegramBrowserPattern.test(prior))await db.query('DELETE FROM telegram_login_challenges WHERE browser_hash=$1',[sha256(prior)]);
  await db.query("INSERT INTO telegram_login_challenges(challenge_hash,browser_hash,device_hash,referral_code,expires_at,qr_login) VALUES($1,$2,$3,$4,NOW()+INTERVAL '10 minutes',$5)",[sha256(challenge),sha256(browser),sha256(device),referral.success?referral.data??null:null,qrLogin]);
 });
 res.cookie(telegramCookie,browser,{...telegramCookieOptions,maxAge:600000});
 const botUrl='https://t.me/'+username+'?start=nxlogin_'+challenge;
 return res.json({botUrl,qr:loginQrMatrix(botUrl),expiresIn:600});
});
// Only the authenticated NEXORA bot backend may assert a verified Telegram identity.
// Browser and Telegram use distinct secrets: possession of the deep link cannot create a session.
router.post('/v1/internal/telegram-login/confirm',requireService,async(req,res)=>{
 res.set('Cache-Control','no-store');
 if(req.service?.clientId!=='nexora')return res.status(403).json({error:'forbidden'});
 const {challenge,telegramId,name}=req.body||{};
 if(typeof challenge!=='string'||!telegramChallengePattern.test(challenge)||!Number.isSafeInteger(telegramId)||telegramId<=0)return res.status(400).json({error:'invalid_challenge'});
 const display=String(typeof name==='string'?name:'').replace(/[\u0000-\u001f\u007f]/g,'').trim().slice(0,60)||'Пользователь Telegram';
 const code=String(crypto.randomInt(100000,1000000));
 const result=await pool.query("UPDATE telegram_login_challenges SET telegram_user_id=$2,display_name=$3,proof_hash=$4 WHERE challenge_hash=$1 AND used_at IS NULL AND expires_at>NOW() AND attempts<5 AND (telegram_user_id IS NULL OR telegram_user_id=$2) RETURNING qr_login",[sha256(challenge),String(telegramId),display,sha256(code)]);
 if(!result.rowCount)return res.status(400).json({error:'invalid_challenge'});
 return res.json({code,automatic:result.rows[0].qr_login===true});
});
// A verified private Telegram webhook may obtain a short-lived internal session
// for an already registered user. No account is created and no browser token is issued.
// Explicit in-bot sign-up, only after the trusted webhook verifies channel membership.
router.post('/v1/internal/telegram/register',requireService,async(req,res)=>{
 res.set('Cache-Control','no-store');
 if(req.service?.clientId!=='nexora')return res.status(403).json({error:'forbidden'});
 const p=z.object({telegramId:z.number().int().positive().max(Number.MAX_SAFE_INTEGER),name:z.string().max(120)}).safeParse(req.body);
 if(!p.success)return res.status(400).json({error:'invalid_telegram_id'});
 const id=String(p.data.telegramId),display=p.data.name.replace(/[\u0000-\u001f\u007f]/g,'').trim().slice(0,60)||'Пользователь Telegram';
 if(!await takePersistentRate(pool,'telegram-bot-registration',id,5,3600))return res.status(429).json({error:'rate_limited'});
 const r=await transaction(async db=>{
  await db.query('SELECT pg_advisory_xact_lock(hashtext($1))',['telegram:'+id]);
  const existing=(await db.query('SELECT id,banned FROM users WHERE telegram_user_id=$1',[id])).rows[0];
  if(existing)return {blocked:existing.banned,created:false};
  const email='tg-'+randomToken(18).toLowerCase()+'@telegram.nexora.invalid';
  const password=await hashPassword(randomToken(32));
  await db.query('INSERT INTO users(name,email,password_hash,telegram_user_id) VALUES($1,$2,$3,$4)',[display,email,password,id]);
  return {created:true};
 });
 if(r.blocked)return res.status(403).json({error:'account_blocked'});
 return res.json({ok:true,created:r.created});
});
router.post('/v1/internal/telegram/session',requireService,async(req,res)=>{
 res.set('Cache-Control','no-store');
 if(req.service?.clientId!=='nexora')return res.status(403).json({error:'forbidden'});
 const parsed=z.object({telegramId:z.number().int().positive().max(Number.MAX_SAFE_INTEGER),updateId:z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER)}).safeParse(req.body);
 if(!parsed.success)return res.status(400).json({error:'invalid_telegram_id'});
 const telegramId=String(parsed.data.telegramId);
 if(!await takePersistentRate(pool,'telegram-bot-session',telegramId,30,3600))return res.status(429).json({error:'rate_limited'});
 if(!await takePersistentRate(pool,'telegram-bot-update',telegramId+':'+parsed.data.updateId,1,86400))return res.status(409).json({error:'duplicate_update'});
 const result=await transaction(async db=>{
  const u=(await db.query('SELECT id,name,email,free_requests_used,paid_credits,bonus_generations,unlimited_generations,subscribed_until,banned FROM users WHERE telegram_user_id=$1 FOR UPDATE',[telegramId])).rows[0];
  if(!u||u.banned)return null;
  const token=randomToken(48);
  const s=(await db.query("INSERT INTO sessions(user_id,token_hash,expires_at) VALUES($1,$2,NOW()+INTERVAL '45 minutes') RETURNING id",[u.id,sha256(token)])).rows[0];
  return {user:{id:u.id,name:u.name,email:u.email},sessionId:s.id,usage:accountUsage(u),subscription:subscriptionStatus(u.subscribed_until)};
 });
 if(!result)return res.status(401).json({error:'telegram_account_not_linked'});
 return res.json(result);
});
// Link an existing web account only after proof of both its live session
// and control of the Telegram account. Never silently merge distinct users.
const linkSessionSchema=z.object({userId:z.string().uuid(),sessionId:z.string().uuid()});
async function liveLinkUser(db,userId,sessionId){
 return (await db.query('SELECT u.id,u.telegram_user_id FROM users u JOIN sessions s ON s.user_id=u.id WHERE u.id=$1 AND s.id=$2 AND s.expires_at>NOW() AND NOT u.banned FOR UPDATE OF u',[userId,sessionId])).rows[0];
}
router.post('/v1/internal/telegram-link/start',requireService,async(req,res)=>{
 res.set('Cache-Control','no-store');
 if(req.service?.clientId!=='nexora')return res.status(403).json({error:'forbidden'});
 const p=linkSessionSchema.safeParse(req.body);
 if(!p.success)return res.status(400).json({error:'invalid_session'});
 if(!await takePersistentRate(pool,'telegram-link-start',p.data.userId,5,600))return res.status(429).json({error:'rate_limited'});
 const r=await transaction(async db=>{
  const u=await liveLinkUser(db,p.data.userId,p.data.sessionId);
  if(!u)return null;
  if(u.telegram_user_id)return {alreadyLinked:true};
  const challenge=randomToken(24);
  await db.query("DELETE FROM telegram_link_challenges WHERE expires_at<NOW()-INTERVAL '1 hour' OR (user_id=$1 AND used_at IS NULL)",[u.id]);
  await db.query("INSERT INTO telegram_link_challenges(challenge_hash,user_id,session_id,expires_at) VALUES($1,$2,$3,NOW()+INTERVAL '10 minutes')",[sha256(challenge),u.id,p.data.sessionId]);
  return {challenge,expiresIn:600};
 });
 return r?res.json(r):res.status(401).json({error:'invalid_session'});
});
router.post('/v1/internal/telegram-link/confirm',requireService,async(req,res)=>{
 res.set('Cache-Control','no-store');
 if(req.service?.clientId!=='nexora')return res.status(403).json({error:'forbidden'});
 const {challenge,telegramId}=req.body||{};
 if(typeof challenge!=='string'||!telegramChallengePattern.test(challenge)||!Number.isSafeInteger(telegramId)||telegramId<=0)return res.status(400).json({error:'invalid_challenge'});
 if(!await takePersistentRate(pool,'telegram-link-confirm',String(telegramId),10,600))return res.status(429).json({error:'rate_limited'});
 const code=String(crypto.randomInt(100000,1000000));
 const r=await pool.query("UPDATE telegram_link_challenges c SET telegram_user_id=$2,proof_hash=$3 WHERE challenge_hash=$1 AND used_at IS NULL AND expires_at>NOW() AND attempts<5 AND (c.telegram_user_id IS NULL OR c.telegram_user_id=$2) AND EXISTS(SELECT 1 FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.id=c.session_id AND s.user_id=c.user_id AND s.expires_at>NOW() AND NOT u.banned AND u.telegram_user_id IS NULL) RETURNING challenge_hash",[sha256(challenge),String(telegramId),sha256(code)]);
 return r.rowCount?res.json({code}):res.status(400).json({error:'invalid_challenge'});
});
router.post('/v1/internal/telegram-link/finish',requireService,async(req,res)=>{
 res.set('Cache-Control','no-store');
 if(req.service?.clientId!=='nexora')return res.status(403).json({error:'forbidden'});
 const p=linkSessionSchema.extend({challenge:z.string().regex(telegramChallengePattern),code:z.string().regex(telegramProofPattern)}).safeParse(req.body);
 if(!p.success)return res.status(400).json({error:'invalid_telegram_code'});
 const {userId,sessionId,challenge,code}=p.data;
 const r=await transaction(async db=>{
  const pre=(await db.query('SELECT telegram_user_id FROM telegram_link_challenges WHERE challenge_hash=$1 AND user_id=$2 AND session_id=$3 AND used_at IS NULL AND expires_at>NOW() AND attempts<5',[sha256(challenge),userId,sessionId])).rows[0];
  if(!pre?.telegram_user_id)return {error:'invalid_telegram_code'};
  await db.query('SELECT pg_advisory_xact_lock(hashtext($1))',['telegram:'+pre.telegram_user_id]);
  const u=await liveLinkUser(db,userId,sessionId);
  if(!u)return {error:'invalid_session'};
  const c=(await db.query('SELECT * FROM telegram_link_challenges WHERE challenge_hash=$1 AND user_id=$2 AND session_id=$3 AND used_at IS NULL AND expires_at>NOW() AND attempts<5 FOR UPDATE',[sha256(challenge),userId,sessionId])).rows[0];
  if(!c||!c.proof_hash||c.telegram_user_id!==pre.telegram_user_id)return {error:'invalid_telegram_code'};
  if(!timingSafeEqualText(c.proof_hash,sha256(code))){await db.query('UPDATE telegram_link_challenges SET attempts=attempts+1 WHERE challenge_hash=$1',[c.challenge_hash]);return {error:'invalid_telegram_code'};}
  const other=(await db.query('SELECT id FROM users WHERE telegram_user_id=$1',[c.telegram_user_id])).rows[0];
  if((other&&other.id!==u.id)||(u.telegram_user_id&&u.telegram_user_id!==c.telegram_user_id)){
   await db.query('UPDATE telegram_link_challenges SET used_at=NOW() WHERE challenge_hash=$1',[c.challenge_hash]);
   return {error:'telegram_already_linked'};
  }
  await db.query('UPDATE users SET telegram_user_id=$1 WHERE id=$2',[c.telegram_user_id,u.id]);
  await db.query('UPDATE telegram_link_challenges SET used_at=NOW() WHERE challenge_hash=$1',[c.challenge_hash]);
  return {ok:true};
 });
 return r.error?res.status(r.error==='invalid_session'?401:r.error==='telegram_already_linked'?409:400).json(r):res.json(r);
});
router.post('/v1/auth/telegram/finish',requireSameOrigin,async(req,res)=>{
 res.set('Cache-Control','no-store');
 const browser=req.cookies?.[telegramCookie],code=req.body?.code,automatic=req.body?.automatic===true;
 if(typeof browser!=='string'||!telegramBrowserPattern.test(browser)||(!automatic&&(typeof code!=='string'||!telegramProofPattern.test(code))))return res.status(400).json({error:'invalid_telegram_code',message:'Введите шестизначный код из бота.'});
 const result=await transaction(async db=>{
  const q=await db.query("SELECT * FROM telegram_login_challenges WHERE browser_hash=$1 AND used_at IS NULL AND expires_at>NOW() AND attempts<5 FOR UPDATE",[sha256(browser)]);
  const c=q.rows[0];
  if(!c)return {error:automatic?'qr_expired':'invalid_telegram_code'};
  if(automatic&&!c.qr_login)return {error:'invalid_telegram_code'};
  if(!c.proof_hash||!c.telegram_user_id)return automatic?{pending:true}:{error:'invalid_telegram_code'};
  if(!automatic&&!timingSafeEqualText(c.proof_hash,sha256(code))){await db.query('UPDATE telegram_login_challenges SET attempts=attempts+1 WHERE challenge_hash=$1',[c.challenge_hash]);return {error:'invalid_telegram_code'};}
  await db.query('SELECT pg_advisory_xact_lock(hashtext($1))',['telegram:'+c.telegram_user_id]);
  let u=(await db.query('SELECT id,banned FROM users WHERE telegram_user_id=$1',[c.telegram_user_id])).rows[0];
  if(!u){
   await db.query('SELECT pg_advisory_xact_lock(hashtext($1))',[c.device_hash]);
   const count=await db.query('SELECT COUNT(*)::int AS total FROM device_accounts WHERE device_hash=$1',[c.device_hash]);
   if(count.rows[0].total>=3)return {error:'device_account_limit'};
   // Telegram-only accounts have a private synthetic address and an unknowable random password.
   // Never link to an existing email account automatically.
   const email='tg-'+randomToken(18).toLowerCase()+'@telegram.nexora.invalid';
   const password=await hashPassword(randomToken(32));
   u=(await db.query('INSERT INTO users(name,email,password_hash,telegram_user_id) VALUES($1,$2,$3,$4) RETURNING id,banned',[c.display_name,email,password,c.telegram_user_id])).rows[0];
   await db.query('INSERT INTO device_accounts(device_hash,user_id) VALUES($1,$2)',[c.device_hash,u.id]);
   await recordReferral(db,u.id,c.referral_code||undefined,c.device_hash);
  }
  if(u.banned)return {error:'account_blocked'};
  const token=randomToken(48);
  await db.query("INSERT INTO sessions(user_id,token_hash,expires_at) VALUES($1,$2,NOW()+($3 || ' seconds')::interval)",[u.id,sha256(token),String(sessionTtlSeconds)]);
  await rewardReferral(db,u.id,'referral_register');
  await db.query('UPDATE telegram_login_challenges SET used_at=NOW() WHERE challenge_hash=$1',[c.challenge_hash]);
  return {token};
 });
 if(result.pending)return res.status(202).json({pending:true});
 if(result.error){const messages={qr_expired:'QR-код устарел. Создайте новый.',device_account_limit:'На одном устройстве можно создать не более 3 аккаунтов NEXORA.',account_blocked:'Аккаунт заблокирован.',invalid_telegram_code:'Код неверный или устарел. Получите новый код в боте.'};return res.status(result.error==='device_account_limit'?429:result.error==='account_blocked'?403:400).json({error:result.error,message:messages[result.error]});}
 issueCookieSession(res,result.token);res.clearCookie(telegramCookie,telegramCookieOptions);
 return res.json({ok:true});
});

router.post('/v1/auth/register', requireSameOrigin, (_req, res) => {
  return res.status(403).json({error:'telegram_required',message:'Для создания аккаунта подтвердите вход через Telegram.'});
});

router.post('/v1/auth/send-login-code', requireSameOrigin, async (req, res) => {
  const parsed = emailSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'invalid_email' });

  const email = normalizeEmail(parsed.data.email);
  const result = await pool.query(
    'SELECT id FROM users WHERE email = $1 AND email_verified_at IS NOT NULL',
    [email]
  );

  // Do not reveal whether an email address has an account.
  if (result.rowCount) {
    const code = await createEmailToken(result.rows[0].id, 'login');
    try {
      await sendCodeEmail({ to: email, code, purpose: 'login' });
    } catch (error) {
      console.error('Login code email delivery failed:', {
        code: error.code, httpStatus: error.httpStatus, smtpResponseCode: error.smtpResponseCode, message: error.message
      });
      return res.status(503).json({
        error: 'email_delivery_unavailable',
        message: 'Не удалось отправить письмо. Попробуйте позже.'
      });
    }
  }

  return res.json({
    ok: true,
    message: 'Если аккаунт с этим адресом существует и подтверждён, код отправлен на почту. Он действует 15 минут.'
  });
});

router.post('/v1/auth/verify-login-code', requireSameOrigin, async (req, res) => {
  const parsed = codeSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'invalid_verification_data' });

  const email = normalizeEmail(parsed.data.email);
  const user = await pool.query(
    'SELECT id FROM users WHERE email = $1 AND email_verified_at IS NOT NULL',
    [email]
  );
  if (!user.rowCount) return res.status(400).json({ error: 'invalid_or_expired_code' });

  const verified = await transaction(async db =>
    consumeEmailToken(user.rows[0].id, parsed.data.code, 'login', db)
  );
  if (!verified) return res.status(400).json({ error: 'invalid_or_expired_code' });

  await makeSession(user.rows[0].id, res);
  return res.json({ ok: true, message: 'Вход в NEXORA ID выполнен.' });
});

router.post('/v1/auth/resend-verification', requireSameOrigin, requireUser, async (req, res) => {
  const parsed = emailSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'invalid_email' });
  const email = normalizeEmail(parsed.data.email);
  if (email !== req.user.email) return res.status(403).json({ error: 'forbidden' });
  const user = await pool.query('SELECT id, email_verified_at FROM users WHERE email = $1', [email]);
  if (!user.rowCount || user.rows[0].email_verified_at) {
    return res.json({ ok: true, message: 'Если аккаунт требует подтверждения, письмо будет отправлено.' });
  }
  const code = await createEmailToken(user.rows[0].id, 'verify_email');
  try {
    const info = await sendCodeEmail({ to: email, code, purpose: 'verify_email' });
    console.info('Verification email accepted by provider:', {
      messageId: info.messageId,
      acceptedCount: info.accepted?.length ?? 0,
      rejectedCount: info.rejected?.length ?? 0
    });
  } catch (error) {
    console.error('Verification email resend failed:', {
      code: error.code, httpStatus: error.httpStatus, smtpResponseCode: error.smtpResponseCode, message: error.message
    });
    return res.status(503).json({
      error: 'email_delivery_unavailable',
      message: 'Сервер не смог отправить письмо через Яндекс. Проверьте SMTP-настройки и пароль приложения.'
    });
  }
  return res.json({ ok: true, message: 'Код отправлен. Проверьте Входящие и Спам.' });
});

router.post('/v1/auth/verify-email', requireSameOrigin, requireUser, async (req, res) => {
  const parsed = codeSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'invalid_verification_data' });
  const email = normalizeEmail(parsed.data.email);
  if (email !== req.user.email) return res.status(403).json({ error: 'forbidden' });
  const user = await pool.query('SELECT id FROM users WHERE email = $1', [email]);
  if (!user.rowCount) return res.status(400).json({ error: 'invalid_or_expired_code' });
  const verified = await transaction(async db => {
    const consumed = await consumeEmailToken(user.rows[0].id, parsed.data.code, 'verify_email', db);
    if (!consumed) return false;
    await db.query('UPDATE users SET email_verified_at = NOW(), updated_at = NOW() WHERE id = $1', [user.rows[0].id]);
    return true;
  });
  if (!verified) return res.status(400).json({ error: 'invalid_or_expired_code' });
  return res.json({ ok: true, message: 'Email подтверждён.' });
});

router.post('/v1/auth/login', requireSameOrigin, async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'invalid_login_data' });
  const email = normalizeEmail(parsed.data.email);
  if(email.endsWith('@telegram.nexora.invalid'))return res.status(401).json({error:'invalid_credentials',message:'Для этого аккаунта используйте Telegram.'});
  const result = await pool.query('SELECT id, banned, password_hash, email_verified_at FROM users WHERE email = $1', [email]);
  const user = result.rows[0];
  if (!user || !(await verifyPassword(user.password_hash, parsed.data.password))) {
    return res.status(401).json({ error: 'invalid_credentials', message: 'Неверный email или пароль.' });
  }
  if (user.banned) return res.status(403).json({error:'account_blocked'});
  await makeSession(user.id, res);
  return res.json({ ok: true, message: 'Вход выполнен.' });
});

router.post('/v1/auth/logout', requireSameOrigin, async (req, res) => {
  const token = req.cookies?.[config.SESSION_COOKIE_NAME];
  if (token) await pool.query('DELETE FROM sessions WHERE token_hash = $1', [sha256(token)]);
  clearSessionCookie(res);
  return res.json({ ok: true });
});

router.get('/v1/me', requireUser, (req, res) => {
  const { id, name, email, session_id, subscribed_until } = req.user;
  return res.json({
    sessionId: session_id,
    user: { id, name, email },
    usage: accountUsage(req.user),
    packages, subscription:subscriptionStatus(subscribed_until)
  });
});

router.get('/v1/me/subscription',requireUser,async(req,res)=>{
 res.set('Cache-Control','no-store');
 const u=req.user;
 const counts=await pool.query("SELECT COUNT(*) FILTER (WHERE created_at>NOW()-INTERVAL '1 hour')::int AS hourly,COUNT(*) FILTER (WHERE status='reserved' AND created_at>NOW()-INTERVAL '30 minutes')::int AS active FROM usage_events WHERE user_id=$1 AND created_at>NOW()-INTERVAL '1 hour'",[u.id]);
 res.json({subscription:subscriptionStatus(u.subscribed_until),usage:{...accountUsage(u),...counts.rows[0]},packages});
});

router.patch('/v1/me', requireSameOrigin, requireUser, async (req, res) => {
  const parsed = z.object({ name: z.string().trim().min(1).max(60) }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'invalid_profile_data', message: 'Имя должно содержать от 1 до 60 символов.' });
  const result = await pool.query(
    'UPDATE users SET name = $1, updated_at = NOW() WHERE id = $2 RETURNING id, name, email',
    [parsed.data.name, req.user.id]
  );
  return res.json({ ok: true, user: result.rows[0] });
});

router.post('/v1/auth/forgot-password', requireSameOrigin, async (req, res) => {
  const parsed = emailSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'invalid_email' });
  const email = normalizeEmail(parsed.data.email);
  const result = await pool.query('SELECT id FROM users WHERE email = $1 AND email_verified_at IS NOT NULL AND NOT banned', [email]);
  if (result.rowCount) {
    const code = await createEmailToken(result.rows[0].id, 'reset_password');
    try {
      const receipt = await sendCodeEmail({ to: email, code, purpose: 'reset_password' });
      console.info('Password reset email accepted:', { messageId: receipt.messageId });
    } catch (error) {
      console.error('Password reset email delivery failed:', {
        code: error.code, httpStatus: error.httpStatus, smtpResponseCode: error.smtpResponseCode, message: error.message
      });
      return res.status(503).json({
        error: 'email_delivery_unavailable',
        message: 'Не удалось отправить письмо. Попробуйте позже.'
      });
    }
  }
  return res.json({ ok: true, message: 'Если аккаунт существует, на него отправлен код восстановления.' });
});

router.post('/v1/auth/reset-password', requireSameOrigin, async (req, res) => {
  const schema = codeSchema.extend({ newPassword: passwordSchema });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'invalid_reset_data' });
  const email = normalizeEmail(parsed.data.email);
  const user = await pool.query('SELECT id FROM users WHERE email = $1 AND email_verified_at IS NOT NULL AND NOT banned', [email]);
  if (!user.rowCount) return res.status(400).json({ error: 'invalid_or_expired_code' });
  const passwordHash = await hashPassword(parsed.data.newPassword);
  const changed = await transaction(async db => {
    const consumed = await consumeEmailToken(user.rows[0].id, parsed.data.code, 'reset_password', db);
    if (!consumed) return false;
    await db.query('UPDATE users SET password_hash = $1, email_verified_at = COALESCE(email_verified_at, NOW()), updated_at = NOW() WHERE id = $2', [passwordHash, user.rows[0].id]);
    await db.query('DELETE FROM sessions WHERE user_id = $1', [user.rows[0].id]);
    return true;
  });
  if (!changed) return res.status(400).json({ error: 'invalid_or_expired_code' });
  clearSessionCookie(res);
  return res.json({ ok: true, message: 'Пароль изменён. Войдите с новым паролем.' });
});

router.get('/oauth/authorize', async (req, res) => {
  const { client_id: clientId, redirect_uri: redirectUri, response_type: responseType, state, code_challenge: challenge, code_challenge_method: method, device_id: deviceId, device_signature: deviceSignature } = req.query;
  const client = config.clients.find(item => item.clientId === clientId);
  if (!client || responseType !== 'code' || typeof redirectUri !== 'string' || !client.redirectUris.includes(redirectUri) || typeof state !== 'string' || state.length < 16 || state.length > 512 || typeof challenge !== 'string' || !/^[A-Za-z0-9_-]{43,128}$/.test(challenge) || method !== 'S256') {
    return res.status(400).send('Invalid OAuth authorization request.');
  }
  if (deviceId !== undefined) {
    const expectedDeviceSignature = crypto.createHmac('sha256', client.clientSecret).update(String(deviceId)).digest('hex');
    if (typeof deviceId !== 'string' || !/^[A-Za-z0-9_-]{32,128}$/.test(deviceId) || typeof deviceSignature !== 'string' || !timingSafeEqualText(deviceSignature, expectedDeviceSignature)) {
      return res.status(400).send('Invalid device registration token.');
    }
    res.cookie('ecosystem_device', deviceId, {
      httpOnly: true,
      secure: config.cookieSecure,
      sameSite: 'lax',
      path: '/',
      maxAge: 10 * 365 * 24 * 60 * 60 * 1000
    });
  }
  const user = await findSessionUser(req);
  if (!user) {
    const next = encodeURIComponent(req.originalUrl);
    const mode = req.query.mode === 'register' ? '&mode=register' : '';
    return res.redirect(`/login?next=${next}${mode}`);
  }
  const code = randomToken(32);
  await pool.query(
    `INSERT INTO oauth_codes (code_hash, user_id, client_id, redirect_uri, code_challenge, expires_at, session_id)
     VALUES ($1, $2, $3, $4, $5, NOW() + INTERVAL '2 minutes', $6)`,
    [sha256(code), user.id, clientId, redirectUri, challenge, user.session_id]
  );
  const target = new URL(redirectUri);
  target.searchParams.set('code', code);
  target.searchParams.set('state', state);
  return res.redirect(302, target.toString());
});

router.post('/oauth/token', express.urlencoded({ extended: false }), async (req, res) => {
  const body = req.body ?? {};
  const client = config.clients.find(item => item.clientId === body.client_id);
  if (!client || !timingSafeEqualText(body.client_secret ?? '', client.clientSecret)) {
    return res.status(401).json({ error: 'invalid_client' });
  }
  if (body.grant_type !== 'authorization_code' || typeof body.code !== 'string' || typeof body.redirect_uri !== 'string' || typeof body.code_verifier !== 'string') {
    return res.status(400).json({ error: 'invalid_token_request' });
  }
  const verifier = body.code_verifier;
  if (!/^[A-Za-z0-9._~-]{43,128}$/.test(verifier)) return res.status(400).json({ error: 'invalid_code_verifier' });
  const challenge = crypto.createHash('sha256').update(verifier).digest('base64url');
  const result = await transaction(async db => {
    const found = await db.query(
      `SELECT id, user_id, client_id, redirect_uri, code_challenge, session_id
         FROM oauth_codes WHERE code_hash = $1 AND expires_at > NOW() AND used_at IS NULL
         FOR UPDATE`, [sha256(body.code)]
    );
    const authCode = found.rows[0];
    if (!authCode || authCode.client_id !== client.clientId || authCode.redirect_uri !== body.redirect_uri || !timingSafeEqualText(authCode.code_challenge, challenge)) return null;
    await db.query('UPDATE oauth_codes SET used_at = NOW() WHERE id = $1', [authCode.id]);
    const account = await db.query('SELECT id, name, email, free_requests_used, paid_credits, bonus_generations, unlimited_generations, email_verified_at FROM users WHERE id = $1 AND NOT banned', [authCode.user_id]);
    if (!account.rowCount || !authCode.session_id) return null;
    const live = await db.query('SELECT id FROM sessions WHERE id = $1 AND user_id = $2 AND expires_at > NOW()', [authCode.session_id, authCode.user_id]);
    return live.rowCount ? { ...account.rows[0], sessionId: authCode.session_id } : null;
  });
  if (!result) return res.status(400).json({ error: 'invalid_or_expired_authorization_code' });
  return res.json({
    sessionId: result.sessionId,
    user: { id: result.id, name: result.name, email: result.email, emailVerified: Boolean(result.email_verified_at) },
    usage: accountUsage(result)
  });
});

router.get('/v1/internal/users/:userId/summary', requireService, async (req, res) => {
  const parsedId = z.string().uuid().safeParse(req.params.userId);
  if (!parsedId.success) return res.status(400).json({ error: 'invalid_user_id' });
  const result = await pool.query(
    'SELECT id, name, email, free_requests_used, paid_credits, bonus_generations, unlimited_generations, subscribed_until FROM users WHERE id = $1 AND NOT banned',
    [parsedId.data]
  );
  if (!result.rowCount) return res.status(404).json({ error: 'user_not_found' });
  const user = result.rows[0];
  return res.json({
    user: { id: user.id, name: user.name, email: user.email },
    usage: accountUsage(user),
    packages, subscription:subscriptionStatus(user.subscribed_until)
  });
});

// The projects client verifies the central session before any paid operation.
router.post('/v1/internal/session/validate', requireService, async (req, res) => {
  const parsed = z.object({ userId: z.string().uuid(), sessionId: z.string().uuid() }).safeParse(req.body);
  if (!parsed.success) return res.status(401).json({ error: 'invalid_session' });
  const { userId, sessionId } = parsed.data;
  const result = await pool.query(
    `SELECT u.id, u.name, u.email, u.free_requests_used, u.paid_credits, u.bonus_generations, u.unlimited_generations, u.subscribed_until
       FROM sessions s JOIN users u ON u.id = s.user_id
       WHERE s.id = $1 AND u.id = $2 AND s.expires_at > NOW()
         AND NOT u.banned`, [sessionId, userId]);
  if (!result.rowCount) return res.status(401).json({ error: 'invalid_session' });
  const u = result.rows[0];
  res.json({ user: { id: u.id, name: u.name, email: u.email },
    usage: accountUsage(u), packages,subscription:subscriptionStatus(u.subscribed_until) });
});
// Account-only profile; successful project reservations are not individual cash payments.
router.post('/v1/internal/profile',requireService,async(req,res)=>{
 res.set('Cache-Control','no-store');
 if(req.service.clientId!=='nexora')return res.status(403).json({error:'forbidden'});
 const parsed=z.object({userId:z.string().uuid(),sessionId:z.string().uuid()}).safeParse(req.body);
 if(!parsed.success)return res.status(401).json({error:'invalid_session'});
 const {userId,sessionId}=parsed.data;
 const live=await pool.query(`SELECT u.id,u.name,u.email,u.created_at,u.free_requests_used,u.paid_credits,u.bonus_generations,u.unlimited_generations,u.subscribed_until,u.telegram_user_id IS NOT NULL AS telegram_linked FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.id=$1 AND u.id=$2 AND s.expires_at>NOW() AND NOT u.banned`,[sessionId,userId]);
 if(!live.rowCount)return res.status(401).json({error:'invalid_session'});
 const u=live.rows[0];
 const [projects,purchases,totals]=await Promise.all([
  pool.query(`SELECT project_job_id AS "jobId",project_title AS title,created_at AS "createdAt",CASE WHEN used_bonus_generation THEN 'bonus' ELSE bucket END AS funding FROM usage_events WHERE user_id=$1 AND product='project' AND status='succeeded' AND project_job_id IS NOT NULL AND project_title IS NOT NULL ORDER BY created_at DESC LIMIT 100`,[userId]),
  pool.query(`SELECT package_id AS product,amount_rub AS "amountRub",credits_granted AS credits,created_at AS "createdAt" FROM billing_events WHERE user_id=$1 ORDER BY created_at DESC LIMIT 100`,[userId]),
  pool.query(`SELECT COUNT(*) FILTER(WHERE bucket='paid' AND NOT used_bonus_generation)::int AS paid,COUNT(*) FILTER(WHERE bucket='paid' AND NOT used_bonus_generation AND project_job_id IS NULL)::int AS "legacyPaid",COUNT(*)::int AS total FROM usage_events WHERE user_id=$1 AND product='project' AND status='succeeded'`,[userId])
 ]);
 return res.json({user:{id:u.id,name:u.name,email:u.email,createdAt:u.created_at,telegramLinked:u.telegram_linked},usage:accountUsage(u),subscription:subscriptionStatus(u.subscribed_until),purchasedCreditsRemaining:String(u.paid_credits),bonusCreditsRemaining:String(u.bonus_generations),projects:projects.rows,purchases:purchases.rows,projectTotals:totals.rows[0]});
});
// A public invitation exposes the display name only, never email or account IDs.
router.get('/v1/referrals/:code',async(req,res)=>{
 res.set('Cache-Control','no-store');
 const code=z.string().uuid().safeParse(req.params.code);
 if(!code.success)return res.status(404).json({error:'not_found'});
 const found=await pool.query('SELECT u.name FROM quest_referral_codes c JOIN users u ON u.id=c.user_id WHERE c.code=$1 AND NOT u.banned',[code.data]);
 if(!found.rowCount)return res.status(404).json({error:'not_found'});
 return res.json({name:found.rows[0].name});
});
// Only the trusted Lobby may request user quests. No client-supplied credit amounts.
router.post('/v1/internal/quests',requireService,async(req,res)=>{
  if(req.service.clientId!=='nexora')return res.status(403).json({error:'forbidden'});
  const parsed=z.object({userId:z.string().uuid(),sessionId:z.string().uuid(),action:z.enum(['status','install','telegram'])}).safeParse(req.body);
  if(!parsed.success)return res.status(400).json({error:'invalid_quest'});
  const {userId,sessionId,action}=parsed.data;
  const result=await transaction(async db=>{
    const live=await db.query('SELECT u.id FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.id=$1 AND u.id=$2 AND s.expires_at>now() AND NOT u.banned FOR UPDATE OF u',[sessionId,userId]);
    if(!live.rowCount)return null;
    const awarded=action==='status'?false:await grantQuest(db,userId,action,'once');
    return {...await questStatus(db,userId),awarded};
  });
  res.set('Cache-Control','no-store');
  if(!result)return res.status(401).json({error:'invalid_session'});
  return res.json(result);
});
// Durable per-address admin throttle, shared by all instances and across restarts.
router.post('/v1/internal/admin/attempt', requireService, async (req,res)=>{
  if(req.service.clientId!=='nexora')return res.status(403).json({error:'forbidden'});
  const parsed=z.object({ip:z.string().max(100),kind:z.enum(['password','totp'])}).safeParse(req.body);
  if(!parsed.success||!isIP(parsed.data.ip))return res.status(400).json({error:'invalid_request'});
  // TOTP codes rotate every 30 seconds. Keep a short, durable anti-brute-force
  // window instead of a 15-minute lockout; use a fresh scope to retire old blocks.
  const isTotp=parsed.data.kind==='totp';
  const allowed=await takePersistentRate(pool,isTotp?'admin-totp-v2':'admin-password',parsed.data.ip,5,isTotp?60:900);
  return res.status(allowed?200:429).json({allowed});
});
router.post('/v1/internal/session/revoke', requireService, async (req, res) => {
  const parsed = z.object({ userId: z.string().uuid(), sessionId: z.string().uuid() }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'invalid_session' });
  await pool.query('DELETE FROM sessions WHERE id = $1 AND user_id = $2', [parsed.data.sessionId, parsed.data.userId]);
  res.json({ ok: true });
});

router.post('/v1/internal/usage/reserve', requireService, async (req, res) => {
  const schema = z.object({ userId: z.string().uuid(), idempotencyKey: z.string().min(8).max(128), sessionId: z.string().uuid().optional(), product:z.enum(productNames).optional(),projectJob:z.string().uuid().optional(),projectTitle:z.string().trim().min(1).max(180).optional() });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'invalid_usage_reservation' });
  const { userId, idempotencyKey } = parsed.data;
  const product=req.service.clientId==='projects-ian'?'project':(parsed.data.product||'argosha');
  const {projectJob,projectTitle}=parsed.data;
  if((projectJob||projectTitle)&&(product!=='project'||!projectJob||!projectTitle||!parsed.data.sessionId))return res.status(400).json({error:'invalid_project_reference'});
  const reservation = await transaction(async db => {
    const account = await db.query(`SELECT free_requests_used, paid_credits, bonus_generations > 0 AS has_bonus,
      unlimited_generations, subscribed_until > NOW() AS subscribed FROM users WHERE id = $1 AND NOT banned FOR UPDATE`, [userId]);
    if (!account.rowCount) return { notFound: true };
    if(parsed.data.sessionId){const live=await db.query('SELECT id FROM sessions WHERE id=$1 AND user_id=$2 AND expires_at>NOW()',[parsed.data.sessionId,userId]);if(!live.rowCount)return {notFound:true};}
    const existing = await db.query(
      `SELECT id, bucket, status FROM usage_events
        WHERE user_id = $1 AND service_id = $2 AND idempotency_key = $3`,
      [userId, req.service.clientId, idempotencyKey]
    );
    if (existing.rowCount) return { ...existing.rows[0], replayed: true };
    const row = account.rows[0];
    const counts=await db.query("SELECT COUNT(*) FILTER (WHERE created_at>NOW()-INTERVAL '1 hour')::int AS hourly, COUNT(*) FILTER (WHERE status='reserved' AND created_at>NOW()-INTERVAL '30 minutes')::int AS active FROM usage_events WHERE user_id=$1 AND created_at>NOW()-INTERVAL '1 hour'",[userId]);
    const limited=reservationLimit(counts.rows[0]);
    if(limited)return {limited};
    const bucket = resolveUsageBucket({
      unmetered: row.unlimited_generations || row.subscribed,
      freeRequestsUsed: row.free_requests_used,
      paidCredits: row.has_bonus ? 1 : row.paid_credits
    });
    const usedBonus = bucket === 'paid' && row.has_bonus;
    if (bucket === 'free') {
      await db.query('UPDATE users SET free_requests_used = free_requests_used + 1, updated_at = NOW() WHERE id = $1', [userId]);
    } else if (usedBonus) {
      await db.query('UPDATE users SET bonus_generations = bonus_generations - 1, updated_at = NOW() WHERE id = $1', [userId]);
    } else if (bucket === 'paid') {
      await db.query('UPDATE users SET paid_credits = paid_credits - 1, updated_at = NOW() WHERE id = $1', [userId]);
    } else if (!bucket) {
      return { insufficient: true };
    }
    const inserted = await db.query(
      `INSERT INTO usage_events (user_id, service_id, idempotency_key, bucket, status, product, used_bonus_generation, project_job_id, project_title)
       VALUES ($1, $2, $3, $4, 'reserved', $5, $6, $7, $8) RETURNING id, bucket, status`,
      [userId, req.service.clientId, idempotencyKey, bucket, product, usedBonus,projectJob||null,projectTitle||null]
    );
    return { ...inserted.rows[0], replayed: false };
  });
  if (reservation.notFound) return res.status(404).json({ error: 'user_not_found' });
  if(reservation.limited)return res.status(429).set('Retry-After','60').json({error:reservation.limited,message:'Слишком много генераций. Дождитесь завершения текущих заданий или повторите позже.'});
  if (reservation.insufficient) return res.status(402).json({ error: 'no_credits', message: 'Бесплатные запросы закончились. Выберите пакет.' });
  return res.json({ reservationId: reservation.id, bucket: reservation.bucket, status: reservation.status, replayed: reservation.replayed });
});

router.post('/v1/internal/usage/:reservationId/finalize', requireService, async (req, res) => {
  const schema = z.object({ outcome: z.enum(['success', 'failure']) });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success || !z.string().uuid().safeParse(req.params.reservationId).success) {
    return res.status(400).json({ error: 'invalid_finalization' });
  }
  const result = await transaction(async db => {
    const eventResult = await db.query(
      `SELECT id, user_id, bucket, status, used_bonus_generation FROM usage_events
        WHERE id = $1 AND service_id = $2 FOR UPDATE`,
      [req.params.reservationId, req.service.clientId]
    );
    const event = eventResult.rows[0];
    if (!event) return { notFound: true };
    if (event.status !== 'reserved') return { status: event.status, replayed: true };
    if (parsed.data.outcome === 'success') {
      await db.query("UPDATE usage_events SET status = 'succeeded', finalized_at = NOW() WHERE id = $1", [event.id]);
      return { status: 'succeeded', replayed: false };
    }
    if (event.bucket === 'free') {
      await db.query('UPDATE users SET free_requests_used = GREATEST(0, free_requests_used - 1), updated_at = NOW() WHERE id = $1', [event.user_id]);
    } else if (event.used_bonus_generation) {
      await db.query('UPDATE users SET bonus_generations = bonus_generations + 1, updated_at = NOW() WHERE id = $1', [event.user_id]);
    } else if (event.bucket === 'paid') {
      await db.query('UPDATE users SET paid_credits = paid_credits + 1, updated_at = NOW() WHERE id = $1', [event.user_id]);
    }
    await db.query("UPDATE usage_events SET status = 'refunded', finalized_at = NOW() WHERE id = $1", [event.id]);
    return { status: 'refunded', replayed: false };
  });
  if (result.notFound) return res.status(404).json({ error: 'reservation_not_found' });
  return res.json(result);
});

// Separate one-time winter access, never credited as generation packages.
router.post('/v1/internal/winter/grant', requirePaymentWebhook, async(req,res)=>{
 res.set('Cache-Control','no-store');
 const schema=z.object({eventId:z.string().regex(/^yookassa:\d+:[a-f0-9-]{36}$/i),userId:z.string().uuid(),amountRub:z.union([z.literal(149),z.literal(150)])});
 const parsed=schema.safeParse(req.body);
 if(!parsed.success)return res.status(400).json({error:'invalid_winter_payment'});
 const {eventId,userId,amountRub}=parsed.data;
 const result=await transaction(async db=>{
  const u=await db.query('SELECT id FROM users WHERE id=$1 FOR UPDATE',[userId]);
  if(!u.rowCount)return {missing:true};
  await db.query('INSERT INTO winter_payment_events(id,user_id,amount_rub) VALUES($1,$2,$3) ON CONFLICT(id) DO NOTHING',[eventId,userId,parsed.data.amountRub]);
  const event=await db.query('SELECT user_id FROM winter_payment_events WHERE id=$1',[eventId]);
  if(event.rows[0]?.user_id!==userId)return {conflict:true};
  return {ok:true};
 });
 if(result.missing)return res.status(404).json({error:'user_not_found'});
 if(result.conflict)return res.status(409).json({error:'payment_conflict'});
 return res.json({ok:true});
});
router.post('/v1/internal/winter/promo',requireService,async(req,res)=>{
 res.set('Cache-Control','no-store');
 if(req.service.clientId!=='nexora')return res.status(403).json({error:'forbidden'});
 const parsed=z.object({userId:z.string().uuid(),sessionId:z.string().uuid(),code:z.string().trim().min(1).max(24)}).safeParse(req.body);
 if(!parsed.success)return res.status(400).json({error:'invalid_request'});
 const {userId,sessionId,code}=parsed.data;
 const session=await pool.query('SELECT u.id FROM users u JOIN sessions s ON s.user_id=u.id WHERE u.id=$1 AND s.id=$2 AND s.expires_at>NOW() AND NOT u.banned',[userId,sessionId]);
 if(!session.rowCount)return res.status(401).json({error:'invalid_session'});
 if(!await takePersistentRate(pool,'winter-promo',userId,5,900))return res.status(429).json({error:'too_many_attempts'});
 const expected=process.env.NEXORA_WINTER_PROMO_CODE;
 if(!expected||!timingSafeEqualText(sha256(code),sha256(expected)))return res.status(403).json({error:'invalid_promo'});
 await pool.query('INSERT INTO winter_promo_grants(user_id) VALUES($1) ON CONFLICT DO NOTHING',[userId]);
 return res.json({unlocked:true});
});
router.post('/v1/internal/winter/access',requireService,async(req,res)=>{
 res.set('Cache-Control','no-store');
 const parsed=z.object({userId:z.string().uuid(),sessionId:z.string().uuid()}).safeParse(req.body);
 if(!parsed.success)return res.status(401).json({error:'invalid_session'});
 const {userId,sessionId}=parsed.data;
 const result=await pool.query('SELECT (EXISTS(SELECT 1 FROM winter_payment_events w WHERE w.user_id=u.id) OR EXISTS(SELECT 1 FROM winter_promo_grants p WHERE p.user_id=u.id)) AS unlocked FROM users u JOIN sessions s ON s.user_id=u.id WHERE u.id=$1 AND s.id=$2 AND s.expires_at>NOW() AND NOT u.banned',[userId,sessionId]);
 if(!result.rowCount)return res.status(401).json({error:'invalid_session'});
 return res.json({unlocked:result.rows[0].unlocked===true});
});

router.post('/v1/internal/payments/grant', requirePaymentWebhook, async (req, res) => {
  const schema = z.object({ eventId: z.string().min(8).max(200), userId: z.string().uuid(), packageId: z.enum(['mini', 'pro', 'max']), amountRub: z.number().int().positive() });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'invalid_payment_event' });
  const pack = packages[parsed.data.packageId];
  if (pack.priceRub !== parsed.data.amountRub) return res.status(400).json({ error: 'payment_amount_mismatch' });
  const granted = await transaction(async db => {
    const account = await db.query('SELECT id FROM users WHERE id = $1 FOR UPDATE', [parsed.data.userId]);
    if (!account.rowCount) return { notFound: true };
    const inserted = await db.query(
      `INSERT INTO billing_events (id, user_id, package_id, amount_rub, credits_granted)
       VALUES ($1, $2, $3, $4, $5) ON CONFLICT (id) DO NOTHING RETURNING id`,
      [parsed.data.eventId, parsed.data.userId, parsed.data.packageId, pack.priceRub, pack.credits]
    );
    if (!inserted.rowCount) return { duplicate: true };
    await db.query('UPDATE users SET paid_credits = paid_credits + $1, updated_at = NOW() WHERE id = $2', [pack.credits, parsed.data.userId]);
    if(parsed.data.eventId.startsWith('yookassa:'))await rewardReferral(db,parsed.data.userId,'referral_purchase');
    return { duplicate: false, creditsGranted: pack.credits };
  });
  if (granted.notFound) return res.status(404).json({ error: 'user_not_found' });
  return res.json({ ok: true, ...granted });
});

router.get('/logout', async (req, res) => {
  const token = req.cookies?.[config.SESSION_COOKIE_NAME];
  if (token) await pool.query('DELETE FROM sessions WHERE token_hash = $1', [sha256(token)]);
  clearSessionCookie(res);

  const clientId = typeof req.query.client_id === 'string' ? req.query.client_id : '';
  const returnTo = typeof req.query.return_to === 'string' ? req.query.return_to : '';
  const client = config.clients.find(item => item.clientId === clientId);
  let target = '/login';
  if (client && returnTo) {
    try {
      const requested = new URL(returnTo);
      const allowedOrigins = new Set(client.redirectUris.map(uri => new URL(uri).origin));
      if (requested.protocol === 'https:' && allowedOrigins.has(requested.origin)) {
        target = requested.origin + '/';
      }
    } catch {}
  }
  return res.redirect(302, target);
});

router.get('/login', (_req, res) => res.sendFile(fileURLToPath(new URL('../public/login.html', import.meta.url))));
router.get('/assets/auth.js', (_req, res) => res.sendFile(fileURLToPath(new URL('../public/auth.js', import.meta.url))));
router.get('/assets/auth.css', (_req, res) => res.sendFile(fileURLToPath(new URL('../public/auth.css', import.meta.url))));

function consoleOwner(req, res, next) {
  const key = process.env.NEXORA_CONSOLE_SECRET;
  res.set('Cache-Control', 'no-store');
  if (!key || key.length < 32 || !timingSafeEqualText(req.get('authorization'), 'Bearer ' + key)) {
    return res.status(403).json({error: 'forbidden'});
  }
  next();
}
router.post('/v1/console/passkeys', consoleOwner, requireService, (req, res, next) => {
  if (req.service.clientId !== 'nexora') return res.status(403).json({error: 'forbidden'});
  return consolePasskeys(req, res, next);
});
router.get('/v1/console/users', consoleOwner, async (req, res) => {
  const list = await pool.query(`SELECT u.id, u.name, u.email, u.banned, u.created_at, u.subscribed_until, u.free_requests_used, u.paid_credits, u.bonus_generations, u.unlimited_generations,
    (SELECT MAX(e.created_at) FROM usage_events e WHERE e.user_id=u.id) AS last_usage,
    (SELECT COUNT(*) FROM usage_events e WHERE e.user_id=u.id) AS usage_event_count,
    (SELECT COUNT(*) FROM billing_events b WHERE b.user_id=u.id) AS package_purchase_count,
    (SELECT COALESCE(SUM(b.amount_rub),0) FROM billing_events b WHERE b.user_id=u.id) AS package_spent_rub,
    (SELECT COUNT(*) FROM winter_payment_events w WHERE w.user_id=u.id) AS winter_purchase_count,
    (SELECT COALESCE(SUM(w.amount_rub),0) FROM winter_payment_events w WHERE w.user_id=u.id) AS winter_spent_rub
    FROM users u ORDER BY u.created_at DESC`);
  res.json({users:list.rows.map(({free_requests_used,paid_credits,bonus_generations,unlimited_generations,...user})=>({...user,usage:accountUsage({free_requests_used,paid_credits,bonus_generations,unlimited_generations}),purchasedCreditsRemaining:String(paid_credits),bonusCreditsRemaining:String(bonus_generations),subscription:subscriptionStatus(user.subscribed_until)}))});
});
router.post('/v1/console/users', consoleOwner, async (req,res) => {
  const parsed = z.object({
    id: z.string().uuid(),
    action: z.enum(['ban', 'unban', 'subscribe', 'revoke', 'sign_out', 'forget']),
    until: z.string().datetime().optional(),
    confirmation: z.string().trim().min(1).max(254).optional()
  }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({error:'invalid_request'});
  const {id,action,until,confirmation}=parsed.data;
  if (action==='subscribe' && (!until || Date.parse(until)<=Date.now() || Date.parse(until)>Date.now()+366*86400000)) return res.status(400).json({error:'invalid_date'});
  if (action === 'forget') {
    if (!confirmation) return res.status(400).json({error:'confirmation_required'});
    const confirmed = await transaction(async db => {
      const {rows: [account]} = await db.query('SELECT email FROM users WHERE id=$1 FOR UPDATE', [id]);
      if (!account) return true;
      if (account.email !== confirmation) return false;
      // The foreign keys also remove sessions, tokens, usage, billing and support records.
      await db.query('DELETE FROM users WHERE id=$1', [id]);
      await clearAccountRate(db, account.email);
      return true;
    });
    if (!confirmed) return res.status(409).json({error:'confirmation_mismatch'});
    return res.json({forgotten:true});
  }
  const result=await transaction(async db=>{
    let result;
    if (action === 'sign_out') {
      result = await db.query('SELECT id,banned,subscribed_until FROM users WHERE id=$1 FOR UPDATE', [id]);
    } else if (['ban', 'unban'].includes(action)) {
      result = await db.query('UPDATE users SET banned=$2 WHERE id=$1 RETURNING id,banned,subscribed_until', [id, action === 'ban']);
    } else {
      result = await db.query('UPDATE users SET subscribed_until=$2 WHERE id=$1 RETURNING id,banned,subscribed_until', [id, action === 'subscribe' ? until : null]);
    }
    if (!result.rowCount) return null;
    if (action === 'ban' || action === 'sign_out') {
      await db.query('DELETE FROM sessions WHERE user_id=$1',[id]);
      await db.query('DELETE FROM oauth_codes WHERE user_id=$1',[id]);
    }
    return result.rows[0];
  });
  if(!result) return res.status(404).json({error:'user_not_found'});
  res.json({user:result});
});

router.get('/v1/console/usage-history', consoleOwner, async (_req,res) => {
  const data=await pool.query(
    "SELECT (created_at AT TIME ZONE 'UTC')::date::text AS day, service_id, status, COUNT(*)::int AS count, COUNT(DISTINCT user_id)::int AS accounts FROM usage_events WHERE created_at >= date_trunc('day', NOW() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC' - INTERVAL '29 days' GROUP BY 1,2,3 ORDER BY 1 DESC,2,3"
  );
  const totals=await pool.query(
    "SELECT service_id, COUNT(*)::int AS requests, COUNT(*) FILTER (WHERE status='succeeded')::int AS succeeded, COUNT(*) FILTER (WHERE status='refunded')::int AS refunded, COUNT(*) FILTER (WHERE status='reserved')::int AS reserved, COUNT(DISTINCT user_id)::int AS accounts FROM usage_events WHERE created_at >= date_trunc('day', NOW() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC' - INTERVAL '29 days' GROUP BY service_id ORDER BY requests DESC"
  );
  const products=await pool.query("SELECT product, COUNT(*)::int AS requests, COUNT(*) FILTER (WHERE status='succeeded')::int AS succeeded, COUNT(*) FILTER (WHERE status='refunded')::int AS refunded FROM usage_events WHERE created_at>=NOW()-INTERVAL '30 days' GROUP BY product ORDER BY requests DESC");
  res.json({scope:'registered_usage_events',days:30,timezone:'UTC',daily:data.rows,services:totals.rows,products:products.rows});
});


const workspaceIdSchema=z.string().uuid();
const supportSelect='id,kind,title,body,project_job,created_at,read_at';
const projectOrigins=new Set(['https://vse-proekty-ian.onrender.com','https://vse-proekty-ian-1.onrender.com']);
// Direct login continues to the project OAuth start, not the support workspace.
router.get('/continue', (req,res)=>{
  res.set('Cache-Control','no-store');
  return res.redirect(302,process.env.NEXORA_RENDER_PROJECT_FLOW === '1'
    ? 'https://nexora-lobby.onrender.com/auth/start' : '/workspace');
});
router.get('/workspace',async(req,res)=>{res.set('Cache-Control','no-store');if(!await findSessionUser(req))return res.redirect('/login?next=%2Fworkspace');return res.sendFile(fileURLToPath(new URL('../public/workspace.html',import.meta.url)));});
router.get('/v1/me/workspace',requireUser,async(req,res)=>{res.set('Cache-Control','no-store');const data=await pool.query('SELECT '+supportSelect+" FROM support_items WHERE user_id=$1 AND kind<>'note' ORDER BY created_at DESC LIMIT 100",[req.user.id]);res.json({items:data.rows,user:{name:req.user.name}});});
router.post('/v1/me/workspace',requireSameOrigin,requireUser,async(req,res)=>{
 const parsed=z.object({message:z.string().trim().min(1).max(2000)}).safeParse(req.body);if(!parsed.success)return res.status(400).json({error:'invalid_message'});
 if(!await takePersistentRateForWorkspace(req.user.id))return res.status(429).json({error:'Слишком много сообщений. Повторите позже.'});
 const data=await pool.query("INSERT INTO support_items(user_id,kind,title,body) VALUES($1,'reply','Ответ пользователя',$2) RETURNING "+supportSelect,[req.user.id,parsed.data.message]);res.status(201).json({item:data.rows[0]});
});
async function takePersistentRateForWorkspace(id){const q=await pool.query("SELECT count(*)::int AS n FROM support_items WHERE user_id=$1 AND kind='reply' AND created_at>now()-interval '1 hour'",[id]);return q.rows[0].n<20;}
router.post('/v1/me/workspace/:id/read',requireSameOrigin,requireUser,async(req,res)=>{if(!workspaceIdSchema.safeParse(req.params.id).success)return res.status(404).json({error:'not_found'});await pool.query("UPDATE support_items SET read_at=coalesce(read_at,now()) WHERE id=$1 AND user_id=$2 AND kind<>'note'",[req.params.id,req.user.id]);res.json({ok:true});});
// Private, service-authenticated notice lookup. Never accept a browser-supplied account identity.
router.post('/v1/internal/account-announcement',requireService,async(req,res)=>{
 res.set('Cache-Control','no-store');
 const parsed=z.object({userId:z.string().uuid(),sessionId:z.string().uuid()}).safeParse(req.body);
 if(!parsed.success)return res.status(400).json({error:'invalid_session'});
 const {userId,sessionId}=parsed.data;
 const session=await pool.query('SELECT 1 FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.id=$1 AND s.user_id=$2 AND s.expires_at>NOW() AND NOT u.banned',[sessionId,userId]);
 if(!session.rowCount)return res.status(401).json({error:'invalid_session'});
 const result=await pool.query("SELECT id,body,created_at FROM support_items WHERE user_id=$1 AND kind='message' AND title='Объявление NEXORA' AND created_at>NOW()-INTERVAL '10 minutes' ORDER BY created_at DESC LIMIT 1",[userId]);
 return res.json({announcement:result.rows[0]||null});
});
router.get('/v1/console/workspace/:id',consoleOwner,async(req,res)=>{
 if(!workspaceIdSchema.safeParse(req.params.id).success)return res.status(400).json({error:'invalid_id'});
 const {rows:[account]} = await pool.query(`SELECT id,name,email,banned,paid_credits,bonus_generations,
   unlimited_generations,free_requests_used,subscribed_until,created_at FROM users WHERE id=$1`, [req.params.id]);
 if (!account) return res.status(404).json({error:'user_not_found'});
 const user = {...account, paid_credits:accountUsage(account).paidCredits,usage:accountUsage(account),purchasedCreditsRemaining:String(account.paid_credits),bonusCreditsRemaining:String(account.bonus_generations),subscription:subscriptionStatus(account.subscribed_until)};
 const [data,purchases,totals]=await Promise.all([
 pool.query('SELECT '+supportSelect+' FROM support_items WHERE user_id=$1 ORDER BY created_at DESC LIMIT 100',[req.params.id]),
 pool.query("SELECT package_id AS product,amount_rub,credits_granted,created_at FROM billing_events WHERE user_id=$1 UNION ALL SELECT 'winter' AS product,amount_rub,0 AS credits_granted,created_at FROM winter_payment_events WHERE user_id=$1 ORDER BY created_at DESC LIMIT 100",[req.params.id]),
 pool.query("SELECT COUNT(*) AS count,COALESCE(SUM(amount_rub),0) AS spent_rub FROM (SELECT amount_rub FROM billing_events WHERE user_id=$1 UNION ALL SELECT amount_rub FROM winter_payment_events WHERE user_id=$1) AS payments",[req.params.id])
 ]);res.json({user,items:data.rows,purchases:purchases.rows,purchaseSummary:totals.rows[0]});
});
router.post('/v1/console/workspace/:id',consoleOwner,async(req,res)=>{
 if(!workspaceIdSchema.safeParse(req.params.id).success)return res.status(400).json({error:'invalid_id'});
 const parsed = z.object({
   kind:z.enum(['message','note','credits','debit','announcement','unlimited','project']),
   title:z.string().trim().min(1).max(180),
   body:z.string().trim().max(2000).default(''),
   credits:z.union([z.number().int().positive().safe(), z.string().regex(/^[1-9]\d{0,99}$/)]).optional(),
   enabled:z.boolean().optional(),
   requestId:z.string().uuid().optional(),
   projectJob:z.string().uuid().optional(),
   projectCap:z.string().max(512).optional(),
   projectOrigin:z.string().optional()
 }).safeParse(req.body);
 if(!parsed.success)return res.status(400).json({error:'invalid_request'});
 const d=parsed.data,id=req.params.id;
 if ((['credits','debit'].includes(d.kind) && d.credits === undefined) ||
     (d.kind === 'debit' && (!d.requestId || !d.body.trim() || d.body.length>300)) ||
     (d.kind === 'announcement' && (!d.body.trim() || d.body.length>200)) ||
     (d.kind === 'unlimited' && d.enabled === undefined) ||
     (d.kind === 'project' && (!d.projectJob || !d.projectCap || !projectOrigins.has(d.projectOrigin)))) {
   return res.status(400).json({error:'invalid_request'});
 }

 const grant = d.kind === 'credits', debit=d.kind==='debit', adjustment=grant||debit, announcement=d.kind==='announcement';
 const unlimited = d.kind === 'unlimited';
 const project = d.kind === 'project';
 const note = debit ? 'Списано бонусных генераций: '+d.credits+' · Причина: '+d.body : grant ? 'Начислено дополнительных генераций: ' + d.credits
   : unlimited ? (d.enabled ? 'Безлимит генераций включён.' : 'Безлимит генераций отключён.') : d.body;
 const outcome = await transaction(async db => {
   const user = await db.query('SELECT id,bonus_generations FROM users WHERE id=$1 FOR UPDATE', [id]);
   if (!user.rowCount) return {missing:true};
   if(debit){const {rows:[prior]}=await db.query('SELECT '+supportSelect+' FROM support_items WHERE id=$1',[d.requestId]);if(prior){const same=await db.query("SELECT id FROM support_items WHERE id=$1 AND user_id=$2 AND kind='credits' AND body=$3",[d.requestId,id,note]);return same.rowCount?{item:prior,replayed:true}:{collision:true};}if(BigInt(user.rows[0].bonus_generations)<BigInt(d.credits))return {insufficient:true};}
   if(announcement){const recent=await db.query("SELECT id FROM support_items WHERE user_id=$1 AND kind='message' AND title='Объявление NEXORA' AND created_at>NOW()-INTERVAL '1 minute'",[id]);if(recent.rowCount)return {limited:true};}
   const {rows:[item]} = await db.query(
     `INSERT INTO support_items(id,user_id,kind,title,body,project_job,project_cap,project_origin)
      VALUES(COALESCE($8::uuid,gen_random_uuid()),$1,$2,$3,$4,$5,$6,$7)
      ON CONFLICT (id) DO NOTHING RETURNING ` + supportSelect,
     [id, unlimited||debit ? 'credits' : announcement?'message':d.kind, announcement?'Объявление NEXORA':d.title, note,
      project ? d.projectJob : null, project ? d.projectCap : null, project ? d.projectOrigin : null, adjustment ? d.requestId ?? null : null]
   );
   if (!item) {
     const {rows:[previous]} = await db.query(
       'SELECT '+supportSelect+" FROM support_items WHERE id=$1 AND user_id=$2 AND kind='credits' AND body=$3",
       [d.requestId,id,note]
     );
     return previous ? {item:previous,replayed:true} : {collision:true};
   }
   if (grant) {
     await db.query('UPDATE users SET bonus_generations=bonus_generations+$2::numeric,updated_at=now() WHERE id=$1', [id,String(d.credits)]);
   }
   if(debit){await db.query('UPDATE users SET bonus_generations=bonus_generations-$2::numeric,updated_at=now() WHERE id=$1',[id,String(d.credits)]);}
   if (unlimited) {
     await db.query('UPDATE users SET unlimited_generations=$2,updated_at=now() WHERE id=$1', [id,d.enabled]);
   }
   return {item};
 });
 if (outcome.missing) return res.status(404).json({error:'user_not_found'});
 if (outcome.collision) return res.status(409).json({error:'grant_conflict'});
 if(outcome.insufficient)return res.status(409).json({error:'insufficient_bonus_credits'});
 if(outcome.limited)return res.status(429).json({error:'announcement_rate_limited'});
 const balance=adjustment?await pool.query('SELECT paid_credits,bonus_generations,free_requests_used,unlimited_generations,subscribed_until FROM users WHERE id=$1',[id]):null;
 res.status(outcome.replayed ? 200 : 201).json({item:outcome.item,...(adjustment&&balance.rows[0]?{grantConfirmed:grant,debitConfirmed:debit,replayed:Boolean(outcome.replayed),usage:accountUsage(balance.rows[0]),bonusCreditsRemaining:String(balance.rows[0].bonus_generations)}:{})});
});
router.get('/v1/me/workspace/:id/project',requireUser,async(req,res)=>{
 res.set('Cache-Control','no-store');if(!workspaceIdSchema.safeParse(req.params.id).success)return res.status(404).json({error:'not_found'});
 const q=await pool.query("SELECT project_job,project_cap,project_origin FROM support_items WHERE id=$1 AND user_id=$2 AND kind='project'",[req.params.id,req.user.id]);const item=q.rows[0];if(!item||!projectOrigins.has(item.project_origin))return res.status(404).json({error:'not_found'});
 try{const r=await fetch(item.project_origin+'/internal/support-project/'+item.project_job,{headers:{'x-nexora-delivery':item.project_cap},redirect:'error',signal:AbortSignal.timeout(30000)});if(!r.ok)return res.status(r.status===404?404:502).json({error:r.status===404?'Проект больше не хранится на сервере.':'Генератор временно недоступен.'});return res.json(await r.json());}catch{return res.status(502).json({error:'Генератор временно недоступен.'});}
});