import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

test('QR browser waits for Telegram approval then redirects without entering digits',async()=>{
 const source=readFileSync(new URL('../public/telegram-login.js',import.meta.url),'utf8');
 const els=new Map(),storage=new Map(),calls=[],timers=[],redirects=[];
 const canvas={fillRect(){}};
 function element(id){if(!els.has(id))els.set(id,{hidden:true,disabled:false,textContent:'',value:'',events:{},querySelector(){return this;},addEventListener(n,fn){this.events[n]=fn;},getContext(){return canvas;}});return els.get(id);}
 const location={search:'?next=%2Fcontinue',assign:url=>redirects.push(url)};
 let approved=false;
 vm.runInNewContext(source,{document:{getElementById:element},window:{addEventListener(){}},location,URLSearchParams,AbortSignal,AbortController,sessionStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},setInterval:()=>1,clearInterval(){},setTimeout:fn=>{timers.push(fn);return timers.length;},clearTimeout(){},fetch:async(url,request)=>{
   const body=JSON.parse(request.body);calls.push({url,body,credentials:request.credentials});
   const data=url.endsWith('/start')?{botUrl:'https://t.me/TestNexoraBot?start=nxlogin_'+'a'.repeat(32),qr:Array(37).fill('0'.repeat(37)),expiresIn:600}:approved?{ok:true}:{pending:true};
   return {ok:true,status:200,json:async()=>data};
 }});
 element('nx-tg-qr-start').events.click();
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(calls[0].body.mode,'qr');
 assert.equal(calls[1].body.automatic,true);
 assert.equal(calls[1].credentials,'same-origin');
 assert.equal(element('nx-tg-form').hidden,true);
 assert.equal(redirects.length,0);
 approved=true;
 await timers.shift()();
 assert.deepEqual(redirects,['/continue']);
 assert.equal(storage.size,0);
});
