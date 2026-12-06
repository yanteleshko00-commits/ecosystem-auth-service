/* NEXORA browser compatibility: preserve native APIs when present. */
(function(){
  'use strict';
  function define(target,name,fn){if(target&&typeof target[name]!=='function'){try{Object.defineProperty(target,name,{value:fn,writable:true,configurable:true});}catch(e){try{target[name]=fn;}catch(ignore){}}}}
  if(typeof AbortSignal!=='undefined'&&typeof AbortController!=='undefined'){
    define(AbortSignal,'timeout',function(ms){var c=new AbortController();var t=setTimeout(function(){c.abort(typeof DOMException==='function'?new DOMException('Request timed out','TimeoutError'):undefined);},Math.max(0,Number(ms)||0));c.signal.addEventListener('abort',function(){clearTimeout(t);},{once:true});return c.signal;});
    define(AbortSignal,'any',function(signals){var c=new AbortController(),list=Array.from(signals),listeners=[];function cleanup(){listeners.forEach(function(pair){pair[0].removeEventListener('abort',pair[1]);});listeners=[];}function stop(s){cleanup();if(!c.signal.aborted)c.abort(s.reason);}for(var i=0;i<list.length;i++){if(list[i].aborted){stop(list[i]);return c.signal;}}list.forEach(function(s){var listener=function(){stop(s);};listeners.push([s,listener]);s.addEventListener('abort',listener,{once:true});});return c.signal;});
  }
  if(typeof crypto!=='undefined'&&typeof crypto.getRandomValues==='function')define(crypto,'randomUUID',function(){var b=crypto.getRandomValues(new Uint8Array(16));b[6]=(b[6]&15)|64;b[8]=(b[8]&63)|128;return Array.from(b,function(v){return ('0'+v.toString(16)).slice(-2);}).join('').replace(/^(........)(....)(....)(....)/,'$1-$2-$3-$4-');});
  define(Object,'hasOwn',function(o,k){return Object.prototype.hasOwnProperty.call(o,k);});
  function at(i){var n=Number(i)||0;n=n<0?Math.ceil(n):Math.floor(n);if(n<0)n+=this.length;return n>=0&&n<this.length?this[n]:undefined;}
  define(Array.prototype,'at',at);define(String.prototype,'at',at);
  function replaceChildren(){var fragment=document.createDocumentFragment();for(var i=0;i<arguments.length;i++){var item=arguments[i];fragment.appendChild(item instanceof Node?item:document.createTextNode(String(item)));}while(this.firstChild)this.removeChild(this.firstChild);this.appendChild(fragment);}
  if(typeof Element!=='undefined')define(Element.prototype,'replaceChildren',replaceChildren);
  if(typeof DocumentFragment!=='undefined')define(DocumentFragment.prototype,'replaceChildren',replaceChildren);
  if(typeof HTMLFormElement!=='undefined')define(HTMLFormElement.prototype,'requestSubmit',function(submitter){if(submitter){submitter.click();return;}var b=document.createElement('button');b.type='submit';b.hidden=true;this.appendChild(b);try{b.click();}finally{b.remove();}});
})();
(()=>{
 const start=document.getElementById('nx-tg-start'),pending=document.getElementById('nx-tg-pending'),open=document.getElementById('nx-tg-open'),form=document.getElementById('nx-tg-form'),code=document.getElementById('nx-tg-code'),finish=document.getElementById('nx-tg-finish'),message=document.getElementById('nx-tg-message');
 if(!start||!pending||!open||!form||!code||!finish||!message)return;
 const qrStart=document.getElementById('nx-tg-qr-start'),qrPanel=document.getElementById('nx-tg-qr-panel'),qrCanvas=document.getElementById('nx-tg-qr'),expiry=document.getElementById('nx-tg-qr-expiry');
 let countdown=0;
 const key='nexora-tg-login-pending-v3',params=new URLSearchParams(location.search);
 const raw=params.get('next')||'/continue',next=raw.startsWith('/')&&!raw.startsWith('//')&&!raw.includes('\\')?raw:'/';
 const ref=next.startsWith('/oauth/authorize?')?new URLSearchParams(next.split('?')[1]).get('ref'):null;
 const validRef=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(ref||'');
 const validUrl=url=>typeof url==='string'&&/^https:\/\/t\.me\/[A-Za-z0-9_]{5,32}\?start=nxlogin_[A-Za-z0-9_-]{32}$/.test(url);
 const say=value=>{message.textContent=value||'';};
 function showQr(data){if(!qrPanel||!qrCanvas||!expiry)return;qrPanel.hidden=true;clearInterval(countdown);if(!Array.isArray(data.qr)||data.qr.length!==37||!data.qr.every(r=>typeof r==='string'&&/^[01]{37}$/.test(r)))return;const ctx=qrCanvas.getContext('2d');if(!ctx)return;ctx.fillStyle='#fff';ctx.fillRect(0,0,225,225);ctx.fillStyle='#000';data.qr.forEach((r,y)=>{for(let x=0;x<37;x++)if(r[x]==='1')ctx.fillRect((x+4)*5,(y+4)*5,5,5);});qrPanel.hidden=false;const tick=()=>{const left=Math.max(0,Math.ceil((data.expires-Date.now())/1000));expiry.textContent=left?'Действует ещё '+Math.floor(left/60)+':'+String(left%60).padStart(2,'0'):'QR-код истёк. Создайте новый.';if(!left){qrPanel.hidden=true;pending.hidden=true;clearInterval(countdown);}};tick();countdown=setInterval(tick,1000);}
 function display(data){if(!data||!validUrl(data.botUrl)||data.expires<=Date.now())return false;open.href=data.botUrl;pending.hidden=false;showQr(data);start.querySelector('span').textContent='Получить новый код через Telegram';return true;}
 function restore(){try{display(JSON.parse(sessionStorage.getItem(key)||'null'));}catch{}}
 async function post(url,body){const r=await fetch(url,{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(15000)});const d=await r.json().catch(()=>({}));if(!r.ok)throw Error(d.message||'Не удалось выполнить вход через Telegram.');return d;}
 async function begin(openBot){if(start.disabled)return;start.disabled=true;if(qrStart)qrStart.disabled=true;say('');try{const d=await post('/v1/auth/telegram/start',validRef?{referralCode:ref}:{});const data={botUrl:d.botUrl,qr:d.qr,expires:Date.now()+Math.min(600,Number(d.expiresIn)||600)*1000};if(!display(data))throw Error('Бот временно недоступен.');try{sessionStorage.setItem(key,JSON.stringify(data));}catch{}if(openBot)location.assign(data.botUrl);}catch(e){say(e.message);}finally{start.disabled=false;if(qrStart)qrStart.disabled=false;}}
 start.addEventListener('click',()=>void begin(true));qrStart?.addEventListener('click',()=>void begin(false));const data={botUrl:d.botUrl,expires:Date.now()+600000};if(!display(data))throw Error('Бот временно недоступен.');try{sessionStorage.setItem(key,JSON.stringify(data));}catch{}location.assign(data.botUrl);}catch(e){say(e.message);}finally{start.disabled=false;}});
 form.addEventListener('submit',async e=>{e.preventDefault();if(finish.disabled||!/^\d{6}$/.test(code.value.trim()))return;finish.disabled=true;say('');try{await post('/v1/auth/telegram/finish',{code:code.value.trim()});try{sessionStorage.removeItem(key);}catch{}location.assign(next);}catch(e){say(e.message);}finally{finish.disabled=false;}});
 restore();window.addEventListener('pageshow',restore);
})();