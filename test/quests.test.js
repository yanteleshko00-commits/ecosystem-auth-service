import test from 'node:test';
import assert from 'node:assert/strict';
import {grantQuest,rewardReferral,recordReferral,rewardCredits} from '../src/quests.js';
test('quest rewards are server-owned and repeated grants do not increase credits',async()=>{
 const events=new Set();let balance=0;
 const db={async query(sql,args){
   if(sql.startsWith('SELECT id FROM users'))return {rowCount:1};
   if(sql.startsWith('SELECT 1 FROM quest_rewards'))return {rowCount:[...events].some(k=>k.startsWith(args.slice(0,2).join(':')+':'))?1:0};
   if(sql.startsWith('INSERT INTO quest_rewards')){const k=args.slice(0,3).join(':');if(events.has(k))return {rowCount:0};events.add(k);return {rowCount:1};}
   if(sql.startsWith('UPDATE users')){balance+=args[1];return {rowCount:1};}
   throw Error(sql);
 }};
 assert.deepEqual(rewardCredits,{install:1,telegram:2,referral_register:2,referral_purchase:3});
 for(const kind of Object.keys(rewardCredits)){assert.equal(await grantQuest(db,'u',kind,'once'),true);assert.equal(await grantQuest(db,'u',kind,'once'),false);assert.equal(await grantQuest(db,'u',kind,'another-friend'),false);}
 assert.equal(balance,8);
 await assert.rejects(grantQuest(db,'u','fake','once'));
});
test('referral purchase requires attributed registration; no self or same-device referrals',async()=>{
 const calls=[];const db={async query(sql,args){calls.push([sql,args]);if(sql.startsWith('SELECT inviter_id'))return {rowCount:1,rows:[{inviter_id:'inviter'}]};return {rowCount:0};}};
 assert.equal(await rewardReferral(db,'friend','referral_purchase'),false);
 assert.equal(calls.length,2);
 await recordReferral(db,'friend','code','device');
 assert.match(calls[2][0],/c.user_id<>\$1/);
 assert.match(calls[2][0],/NOT EXISTS.*device_accounts/);
 assert.deepEqual(calls[2][1],['friend','code','device']);
});
