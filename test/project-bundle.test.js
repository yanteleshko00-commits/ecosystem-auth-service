import test from 'node:test';
import assert from 'node:assert/strict';
import {projectBundleDebit} from '../src/project-bundle.js';
test('exactly nine, mixed free bonus paid, no partial unlock',()=>{
 assert.deepEqual(projectBundleDebit({free_requests_used:0,bonus_generations:'2',paid_credits:4}),{free:3,bonus:2,paid:4,unmetered:false,missing:0});
 assert.equal(projectBundleDebit({free_requests_used:0,bonus_generations:'2',paid_credits:3}).missing,1);
 assert.equal(projectBundleDebit({free_requests_used:3,bonus_generations:'999999999999999999999',paid_credits:0}).bonus,9);
 assert.equal(projectBundleDebit({unlimited_generations:true}).missing,0);
 assert.equal(projectBundleDebit({subscribed:true}).unmetered,true);
});
