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
const $ = selector => document.querySelector(selector);
const params = new URLSearchParams(location.search);
const nextPath = (() => {
  const value = params.get('next') || '/continue';
  return value.startsWith('/') && !value.startsWith('//') && !value.includes('\\') ? value : '/';
})();
const referralCode=(()=>{
 const value=nextPath.startsWith('/oauth/authorize?')?new URLSearchParams(nextPath.slice('/oauth/authorize?'.length)).get('ref'):'';
 return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value||'')?value:undefined;
})();
let mode = 'login';
function showMessage(text, ok = false) {
  const node = $('#message');
  node.textContent = text || '';
  node.classList.toggle('ok', ok);
}
async function requestJson(url, options = {}) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);
  try {
    const response = await fetch(url, { ...options, signal: controller.signal, credentials: 'same-origin' });
    let data = {};
    try { data = await response.json(); } catch {}
    if (!response.ok) throw new Error(data.message || mapError(data.error));
    return data;
  } catch (error) {
    if (error.name === 'AbortError') throw new Error('Сервер долго не отвечает. Проверьте соединение и попробуйте ещё раз.');
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}

function setMode(nextMode) {
  mode = nextMode === 'register' ? 'register' : 'login';
  $('#heading').textContent = mode === 'login' ? 'Войти в NEXORA ID' : 'Создать NEXORA ID';
  $('#subheading').textContent = mode === 'login'
    ? 'Один аккаунт для всех сервисов. Войдите по email и паролю.'
    : 'Для регистрации обязательно подтвердите аккаунт через Telegram.';
  $('#auth-form').classList.toggle('hidden', mode === 'register');
  const tgButton = $('#nx-tg-start span');
  if (tgButton && $('#nx-tg-pending').hidden) tgButton.textContent = mode === 'register' ? 'Зарегистрироваться через Telegram' : 'Войти через Telegram';
  $('#name-field').classList.add('hidden');
  $('#name').required = false;
  $('#password').minLength = mode === 'register' ? 8 : 6;
  $('#password').autocomplete = mode === 'register' ? 'new-password' : 'current-password';
  $('#password').placeholder = 'Не менее ' + $('#password').minLength + ' символов';
  $('#submit').textContent = mode === 'login' ? 'Войти' : 'Создать аккаунт';
  $('#forgot').classList.toggle('hidden', mode !== 'login');
  document.querySelectorAll('.tab').forEach(button =>
    button.classList.toggle('active', button.dataset.mode === mode)
  );
  showMessage('');
}
document.querySelectorAll('.tab').forEach(button =>
  button.addEventListener('click', () => { if (!$('#submit').disabled) setMode(button.dataset.mode); })
);
const post = (url, body) => requestJson(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
$('#auth-form').addEventListener('submit', async event => {
  event.preventDefault();
  const submit = $('#submit');
  if (submit.disabled || mode === 'register') return;
  const email = $('#email').value.trim(), password = $('#password').value;
  if (!event.currentTarget.reportValidity()) return;
  const originalText = submit.textContent;
  submit.disabled = true;
  submit.textContent = mode === 'login' ? 'Проверяем…' : 'Создаём аккаунт…';
  showMessage('');
  try {
    await post('/v1/auth/login',{email,password});
    location.assign(nextPath);
  } catch(error) {
    showMessage(error.message || 'Не удалось выполнить запрос.');
  } finally {
    submit.disabled = false;
    submit.textContent = originalText;
  }
});
$('#forgot').addEventListener('click', async () => {
  const email = $('#email').value.trim();
  if (!email) return showMessage('Сначала укажите email в поле выше.');
  try {
    const data = await requestJson('/v1/auth/forgot-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email })
    });
    showMessage(data.message || 'Если аккаунт существует, на него отправлен код восстановления.');
    const code = prompt('Введите шестизначный код из письма:');
    if (!code) return;
    const newPassword = prompt('Введите новый пароль (не менее 8 символов):');
    if (!newPassword) return;
    await requestJson('/v1/auth/reset-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, code: code.trim(), newPassword })
    });
    setMode('login');
    showMessage('Пароль изменён. Войдите с новым паролем.', true);
  } catch (error) {
    showMessage(error.message || 'Не удалось восстановить пароль.');
  }
});

function mapError(code) {
  const messages = {
    invalid_credentials: 'Неверная почта или пароль.',
    invalid_login_data: 'Проверьте адрес почты и пароль.',
    email_not_verified: 'Сначала подтвердите электронную почту.',
    invalid_or_expired_code: 'Код неверный или срок его действия истёк.',
    invalid_verification_data: 'Введите корректный шестизначный код.',
    email_delivery_unavailable: 'Письмо не отправлено. Проверьте почтовые настройки и адрес отправителя.',
    account_already_exists: 'Аккаунт уже существует. Войдите с паролем.',
    invalid_registration_data: 'Проверьте имя и email. Пароль должен содержать минимум 8 символов.',
    invalid_email: 'Проверьте правильность email.',
    origin_not_allowed: 'Запрос с этого адреса не разрешён.'
  };
  return messages[code] || 'Не удалось выполнить запрос. Проверьте данные и попробуйте ещё раз.';
}

setMode(params.get('mode') === 'register' ? 'register' : 'login');

if(referralCode){
 const banner=$('#referral-banner');
 if(banner){banner.hidden=false;banner.textContent='Проверяем приглашение…';requestJson('/v1/referrals/'+encodeURIComponent(referralCode)).then(data=>{banner.textContent='Вас пригласил '+String(data.name||'пользователь NEXORA');}).catch(()=>{banner.textContent='Приглашение не найдено или временно недоступно.';});}
}
