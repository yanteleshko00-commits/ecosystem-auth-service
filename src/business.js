import crypto from 'node:crypto';
import {z} from 'zod';
import {pool,transaction} from './db.js';
import {config} from './config.js';
import {requireUser,randomToken} from './security.js';
import {packages} from './policy.js';
import {takePersistentRate} from './rate-limits.js';

const uuid=z.string().uuid();
const material=z.object({title:z.string().trim().min(1).max(160),kind:z.enum(['text','math','chat','project','game','image_prompt','other']),content:z.string().max(65536).refine(v=>Buffer.byteLength(v,'utf8')<=65536)});
const selectMaterial='id,title,kind,content,revision,created_at,updated_at';
const orderSchema=z.object({id:uuid,packageId:z.enum(['mini','pro','max'])});
const paymentStatus=new Set(['pending','waiting_for_capture','succeeded','canceled']);
const referralEnabled=()=>process.env.NEXORA_REFERRALS_ENABLED==='true';
const testEnabled=user=>process.env.YOOKASSA_TEST_ENABLED==='true'&&Boolean(process.env.YOOKASSA_TEST_SHOP_ID)&&/^test_[A-Za-z0-9_-]+$/.test(process.env.YOOKASSA_TEST_SECRET_KEY||'')&&user?.email_verified_at&&String(user.email).toLowerCase()===String(process.env.YOOKASSA_TEST_OWNER_EMAIL||'').trim().toLowerCase();
export function paymentMatchesOrder(payment,order){
 return Boolean(payment&&payment.test===true&&typeof payment.id==='string'&&(!order.provider_id||payment.id===order.provider_id)&&payment.amount?.currency==='RUB'&&payment.amount?.value===Number(order.amount_rub).toFixed(2)&&payment.metadata?.order_id===order.id&&payment.metadata?.package_id===order.package_id&&paymentStatus.has(payment.status)&& (payment.status!=='succeeded'||payment.paid===true));
}
function safeConfirmation(value){
 try{const u=new URL(value);return u.protocol==='https:'&&['yoomoney.ru','yookassa.ru'].some(d=>u.hostname===d||u.hostname.endsWith('.'+d))&&!u.username&&!u.password?u.href:null}catch{return null}
}
async function yoo(path,method='GET',body,key){
 const auth=Buffer.from(process.env.YOOKASSA_TEST_SHOP_ID+':'+process.env.YOOKASSA_TEST_SECRET_KEY).toString('base64');
 const headers={Authorization:'Basic '+auth,Accept:'application/json'};
 if(body){headers['Content-Type']='application/json';headers['Idempotence-Key']=key}
 const r=await fetch('https://api.yookassa.ru/v3/payments'+path,{method,headers,body:body?JSON.stringify(body):undefined,redirect:'error',signal:AbortSignal.timeout(12000)});
 if(!r.ok)throw Object.assign(new Error('Payment provider unavailable'),{code:'payment_provider_error'});
 return r.json();
}
export async function rewardReferral(db,userId){
 if(!referralEnabled())return;
 // Caller holds the purchased user's row lock and has recorded a trusted, unique billing event.
 const paid=await db.query('SELECT COUNT(*)::int AS n FROM billing_events WHERE user_id=$1',[userId]);
 if(paid.rows[0].n!==1)return;
 const q=await db.query(`UPDATE referral_claims r SET awarded_at=NOW() WHERE r.referred_id=$1 AND r.awarded_at IS NULL
 AND NOT EXISTS(SELECT 1 FROM device_accounts a JOIN device_accounts b ON a.device_hash=b.device_hash WHERE a.user_id=r.referred_id AND b.user_id=r.inviter_id)
 AND EXISTS(SELECT 1 FROM users u WHERE u.id=r.inviter_id AND NOT u.banned) RETURNING inviter_id`,[userId]);
 if(q.rowCount)await db.query('UPDATE users SET paid_credits=paid_credits+1,updated_at=NOW() WHERE id=$1 AND NOT banned',[q.rows[0].inviter_id]);
}
export function estimateCosts(rows,prices){
 const byProduct=rows.map(row=>{const rate=prices?.[row.product];const configured=typeof rate==='number'&&Number.isFinite(rate)&&rate>=0;return {...row,estimatedRub:configured?Math.round(rate*Number(row.requests)*100)/100:null}});
 return {byProduct,totalRub:byProduct.every(r=>r.estimatedRub!==null)?Math.round(byProduct.reduce((a,r)=>a+r.estimatedRub,0)*100)/100:null};
}
export function installBusinessRoutes(router,requireSameOrigin,consoleOwner){
 router.get('/v1/me/activity',requireUser,async(req,res)=>{
  res.set('Cache-Control','no-store');
  const [usage,purchases]=await Promise.all([
   pool.query('SELECT id,product,status,bucket,created_at,finalized_at FROM usage_events WHERE user_id=$1 ORDER BY created_at DESC LIMIT 100',[req.user.id]),
   pool.query('SELECT package_id,amount_rub,credits_granted,created_at FROM billing_events WHERE user_id=$1 ORDER BY created_at DESC LIMIT 100',[req.user.id])
  ]);
  res.json({usage:usage.rows,purchases:purchases.rows});
 });
 router.get('/v1/me/cloud',requireUser,async(req,res)=>{
  res.set('Cache-Control','no-store');
  const q=await pool.query('SELECT id,title,kind,revision,created_at,updated_at FROM cloud_materials WHERE user_id=$1 ORDER BY updated_at DESC LIMIT 100',[req.user.id]);res.json({items:q.rows,limit:100});
 });
 router.get('/v1/me/cloud/:id',requireUser,async(req,res)=>{
  res.set('Cache-Control','no-store');if(!uuid.safeParse(req.params.id).success)return res.status(404).json({error:'not_found'});
  const q=await pool.query('SELECT '+selectMaterial+' FROM cloud_materials WHERE id=$1 AND user_id=$2',[req.params.id,req.user.id]);if(!q.rowCount)return res.status(404).json({error:'not_found'});res.json({item:q.rows[0]});
 });
 router.post('/v1/me/cloud',requireSameOrigin,requireUser,async(req,res)=>{
  const d=material.safeParse(req.body);if(!d.success)return res.status(400).json({error:'invalid_material'});
  const q=await transaction(async db=>{await db.query('SELECT id FROM users WHERE id=$1 FOR UPDATE',[req.user.id]);const n=await db.query('SELECT COUNT(*)::int AS n FROM cloud_materials WHERE user_id=$1',[req.user.id]);if(n.rows[0].n>=100)return null;return db.query('INSERT INTO cloud_materials(user_id,title,kind,content) VALUES($1,$2,$3,$4) RETURNING '+selectMaterial,[req.user.id,d.data.title,d.data.kind,d.data.content])});
  if(!q)return res.status(409).json({error:'cloud_limit'});res.status(201).json({item:q.rows[0]});
 });
 router.patch('/v1/me/cloud/:id',requireSameOrigin,requireUser,async(req,res)=>{
  const d=material.extend({revision:z.number().int().positive()}).safeParse(req.body);if(!d.success||!uuid.safeParse(req.params.id).success)return res.status(400).json({error:'invalid_material'});
  const q=await pool.query('UPDATE cloud_materials SET title=$3,kind=$4,content=$5,revision=revision+1,updated_at=NOW() WHERE id=$1 AND user_id=$2 AND revision=$6 RETURNING '+selectMaterial,[req.params.id,req.user.id,d.data.title,d.data.kind,d.data.content,d.data.revision]);
  if(!q.rowCount)return res.status(409).json({error:'not_found_or_revision_conflict'});res.json({item:q.rows[0]});
 });
 router.delete('/v1/me/cloud/:id',requireSameOrigin,requireUser,async(req,res)=>{
  if(!uuid.safeParse(req.params.id).success)return res.status(404).json({error:'not_found'});const q=await pool.query('DELETE FROM cloud_materials WHERE id=$1 AND user_id=$2 RETURNING id',[req.params.id,req.user.id]);if(!q.rowCount)return res.status(404).json({error:'not_found'});res.json({ok:true});
 });
 router.get('/v1/me/referrals',requireUser,async(req,res)=>{
  res.set('Cache-Control','no-store');await pool.query('INSERT INTO referral_codes(user_id,code) VALUES($1,$2) ON CONFLICT(user_id) DO NOTHING',[req.user.id,randomToken(18)]);
  const q=await pool.query('SELECT c.code,(SELECT COUNT(*)::int FROM referral_claims WHERE inviter_id=c.user_id AND awarded_at IS NOT NULL) AS rewarded,(SELECT COUNT(*)::int FROM referral_claims WHERE inviter_id=c.user_id) AS invited FROM referral_codes c WHERE c.user_id=$1',[req.user.id]);res.json({...q.rows[0],enabled:referralEnabled(),bonusCredits:1});
 });
 router.post('/v1/me/referrals',requireSameOrigin,requireUser,async(req,res)=>{
  if(!referralEnabled())return res.status(503).json({error:'referrals_disabled'});
  const d=z.object({code:z.string().regex(/^[A-Za-z0-9_-]{24}$/)}).safeParse(req.body);if(!d.success)return res.status(400).json({error:'invalid_code'});
  const q=await transaction(async db=>{
   await db.query('SELECT id FROM users WHERE id=$1 FOR UPDATE',[req.user.id]);
   return db.query(`INSERT INTO referral_claims(referred_id,inviter_id) SELECT $1,c.user_id FROM referral_codes c JOIN users u ON u.id=c.user_id WHERE c.code=$2 AND c.user_id<>$1 AND NOT u.banned AND NOT EXISTS(SELECT 1 FROM billing_events WHERE user_id=$1) AND NOT EXISTS(SELECT 1 FROM device_accounts a JOIN device_accounts b ON a.device_hash=b.device_hash WHERE a.user_id=$1 AND b.user_id=c.user_id) ON CONFLICT(referred_id) DO NOTHING RETURNING referred_id`,[req.user.id,d.data.code]);
  });if(!q.rowCount)return res.status(409).json({error:'referral_unavailable'});res.json({ok:true});
 });
 router.get('/v1/me/payment-test',requireUser,(req,res)=>{res.set('Cache-Control','no-store');res.json({enabled:Boolean(testEnabled(req.user)),mode:'test',realCredits:false,packages});});
 router.post('/v1/me/payment-test',requireSameOrigin,requireUser,async(req,res)=>{
  if(!testEnabled(req.user))return res.status(403).json({error:'payment_test_disabled'});
  const d=orderSchema.safeParse(req.body);if(!d.success)return res.status(400).json({error:'invalid_order'});
  if(!await takePersistentRate(pool,'payment-test',req.user.id,10,3600))return res.status(429).json({error:'payment_rate_limited'});
  const pack=packages[d.data.packageId];await pool.query('INSERT INTO test_payment_orders(id,user_id,package_id,amount_rub,credits) VALUES($1,$2,$3,$4,$5) ON CONFLICT(id) DO NOTHING',[d.data.id,req.user.id,d.data.packageId,pack.priceRub,pack.credits]);
  const q=await pool.query('SELECT * FROM test_payment_orders WHERE id=$1 AND user_id=$2',[d.data.id,req.user.id]);const order=q.rows[0];
  if(!order||order.package_id!==d.data.packageId)return res.status(409).json({error:'order_conflict'});
  if(order.provider_id)return res.json({id:order.id,status:order.status,confirmationUrl:order.confirmation_url,test:true});
  if(Date.now()-new Date(order.created_at).getTime()>23*3600000)return res.status(409).json({error:'order_expired'});
  const p=await yoo('','POST',{amount:{value:Number(order.amount_rub).toFixed(2),currency:'RUB'},capture:true,confirmation:{type:'redirect',return_url:config.authOrigin+'/workspace?payment='+order.id},description:'NEXORA '+order.package_id+' (TEST)',metadata:{order_id:order.id,package_id:order.package_id}},order.id);
  if(!paymentMatchesOrder(p,order))return res.status(502).json({error:'payment_verification_failed'});
  const url=safeConfirmation(p.confirmation?.confirmation_url);
  if(p.status==='pending'&&!url)return res.status(502).json({error:'payment_confirmation_invalid'});
  await pool.query('UPDATE test_payment_orders SET provider_id=$2,status=$3,confirmation_url=$4,updated_at=NOW() WHERE id=$1 AND (provider_id IS NULL OR provider_id=$2)',[order.id,p.id,p.status,url]);
  res.json({id:order.id,status:p.status,confirmationUrl:url,test:true});
 });
 router.get('/v1/me/payment-test/:id',requireUser,async(req,res)=>{
  res.set('Cache-Control','no-store');if(!testEnabled(req.user)||!uuid.safeParse(req.params.id).success)return res.status(404).json({error:'not_found'});
  const q=await pool.query('SELECT * FROM test_payment_orders WHERE id=$1 AND user_id=$2',[req.params.id,req.user.id]);const o=q.rows[0];if(!o)return res.status(404).json({error:'not_found'});
  if(!o.provider_id)return res.json({id:o.id,status:o.status,test:true,realCredits:false});
  const p=await yoo('/'+encodeURIComponent(o.provider_id));if(!paymentMatchesOrder(p,o))return res.status(502).json({error:'payment_verification_failed'});
  await pool.query('UPDATE test_payment_orders SET status=$2,updated_at=NOW() WHERE id=$1',[o.id,p.status]);res.json({id:o.id,status:p.status,test:true,realCredits:false});
 });
 router.get('/v1/console/business',consoleOwner,async(_req,res)=>{
  const [sales,usage,users]=await Promise.all([
   pool.query('SELECT COUNT(*)::int AS purchases,COALESCE(SUM(amount_rub),0)::text AS gross_rub,COALESCE(SUM(credits_granted),0)::text AS credits FROM billing_events WHERE created_at>=NOW()-INTERVAL \'30 days\''),
   pool.query("SELECT product,COUNT(*)::int AS requests,COUNT(*) FILTER(WHERE status='succeeded')::int AS succeeded,COUNT(*) FILTER(WHERE status='refunded')::int AS refunded FROM usage_events WHERE created_at>=NOW()-INTERVAL '30 days' GROUP BY product"),
   pool.query("SELECT COUNT(*)::int AS accounts,COUNT(*) FILTER(WHERE created_at>=NOW()-INTERVAL '30 days')::int AS new_accounts FROM users")
  ]);
  let prices={};try{prices=JSON.parse(process.env.NEXORA_COST_ESTIMATES_JSON||'{}')}catch{}
  res.json({days:30,sales:sales.rows[0],users:users.rows[0],estimatedCosts:estimateCosts(usage.rows,prices),scope:'registered_usage_only',note:'Gross sales exclude fees, refunds and taxes; costs are estimates, not provider invoices. Guest usage not counted.'});
 });
}
