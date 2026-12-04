import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const html=readFileSync(new URL('../public/login.html',import.meta.url),'utf8');
const js=readFileSync(new URL('../public/auth.js',import.meta.url),'utf8');
test('login uses password; registration verifies email before login',async()=>{
 assert.doesNotMatch(html,/verify-modal|verify-email-action|login-code-field|password-login-toggle/);
 for(const [mode,next,expected] of [['login','','/continue'],['register','','/continue'],['login','&next=%2Fworkspace','/workspace'],['register','&next=%2Foauth%2Fauthorize%3Fstate%3Dabc','/oauth/authorize?state=abc']]){
  const nodes=new Map(),calls=[],redirects=[];
  const node=()=>({value:'',classList:{toggle(){}},addEventListener(name,fn){this[name]=fn;},reportValidity(){return true;}});
  const get=id=>{assert.ok(html.includes('id="'+id.slice(1)+'"'),id);if(!nodes.has(id))nodes.set(id,node());return nodes.get(id);};
  vm.runInNewContext(js,{document:{querySelector:get,querySelectorAll:()=>[]},location:{search:'?mode='+mode+next,assign:p=>redirects.push(p)},URLSearchParams,AbortController,setTimeout,clearTimeout,prompt:()=> '123456',fetch:async(url,options)=>{calls.push({url,body:JSON.parse(options.body)});return {ok:true,json:async()=>({ok:true})};}});
  get('#email').value='example@example.test';get('#name').value='Example';get('#password').value='test-password';
  await get('#auth-form').submit({preventDefault(){},currentTarget:get('#auth-form')});
  assert.deepEqual(calls.map(x=>x.url),mode==='register'?['/v1/auth/register','/v1/auth/reset-password','/v1/auth/login']:['/v1/auth/login']);
  if(mode==='register') assert.deepEqual(calls[1].body,{email:'example@example.test',code:'123456',newPassword:'test-password'});
  assert.deepEqual(redirects,[expected]);
 }
});
