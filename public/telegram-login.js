(()=>{
 const start=document.getElementById('nx-tg-start'),pending=document.getElementById('nx-tg-pending'),open=document.getElementById('nx-tg-open'),form=document.getElementById('nx-tg-form'),code=document.getElementById('nx-tg-code'),finish=document.getElementById('nx-tg-finish'),message=document.getElementById('nx-tg-message');
 if(!start||!pending||!open||!form||!code||!finish||!message)return;
 const key='nexora-tg-login-pending-v2',params=new URLSearchParams(location.search);
 const raw=params.get('next')||'/continue',next=raw.startsWith('/')&&!raw.startsWith('//')&&!raw.includes('\\')?raw:'/';
 const ref=next.startsWith('/oauth/authorize?')?new URLSearchParams(next.split('?')[1]).get('ref'):null;
 const validRef=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(ref||'');
 const validUrl=url=>typeof url==='string'&&/^https:\/\/t\.me\/[A-Za-z0-9_]{5,32}\?start=nxlogin_[A-Za-z0-9_-]{32}$/.test(url);
 const say=value=>{message.textContent=value||'';};
 function display(data){if(!data||!validUrl(data.botUrl)||data.expires<=Date.now())return false;open.href=data.botUrl;pending.hidden=false;start.querySelector('span').textContent='Получить новый код через Telegram';return true;}
 function restore(){try{display(JSON.parse(sessionStorage.getItem(key)||'null'));}catch{}}
 async function post(url,body){const r=await fetch(url,{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(15000)});const d=await r.json().catch(()=>({}));if(!r.ok)throw Error(d.message||'Не удалось выполнить вход через Telegram.');return d;}
 start.addEventListener('click',async()=>{if(start.disabled)return;start.disabled=true;say('');try{const d=await post('/v1/auth/telegram/start',validRef?{referralCode:ref}:{});const data={botUrl:d.botUrl,expires:Date.now()+600000};if(!display(data))throw Error('Бот временно недоступен.');try{sessionStorage.setItem(key,JSON.stringify(data));}catch{}location.assign(data.botUrl);}catch(e){say(e.message);}finally{start.disabled=false;}});
 form.addEventListener('submit',async e=>{e.preventDefault();if(finish.disabled||!/^\d{6}$/.test(code.value.trim()))return;finish.disabled=true;say('');try{await post('/v1/auth/telegram/finish',{code:code.value.trim()});try{sessionStorage.removeItem(key);}catch{}location.assign(next);}catch(e){say(e.message);}finally{finish.disabled=false;}});
 restore();window.addEventListener('pageshow',restore);
})();