import test from 'node:test';
import assert from 'node:assert/strict';
import {removeUnusedRegistration} from '../src/remove-unused-registration.js';
const id='11111111-1111-4111-8111-111111111111';
test('maintenance is disabled unless given a single UUID',async()=>{
 const transaction=()=>{throw Error('must not access DB');};
 assert.equal(await removeUnusedRegistration(transaction,''),'disabled');
 assert.equal(await removeUnusedRegistration(transaction,'all'),'invalid_target');
});
test('maintenance locks only the selected account and protects related data',async()=>{
 for(const [found,deleted,expected] of [[0,0,'already_absent'],[1,0,'protected'],[1,1,'removed']]){
  const calls=[];
  const transaction=fn=>fn({query:async(sql,values)=>{calls.push({sql,values});return {rowCount:calls.length===1?found:deleted};}});
  assert.equal(await removeUnusedRegistration(transaction,id),expected);
  assert.ok(calls.every(x=>x.values.length===1&&x.values[0]===id));
  assert.match(calls[0].sql,/WHERE id=\$1 FOR UPDATE/);
  if(found)for(const guard of ['email_verified_at IS NULL','paid_credits=0','free_requests_used=0','subscribed_until IS NULL','billing_events','usage_events','support_items','sessions'])assert.ok(calls[1].sql.includes(guard));
 }
});
