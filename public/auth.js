const $ = selector => document.querySelector(selector);
const params = new URLSearchParams(location.search);
const value = params.get('next') || '/';
const nextPath = value.startsWith('/') && !value.startsWith('//') && !value.includes('\\') ? value : '/';
let mode = 'login';
function showMessage(text, ok = false) {
  $('#message').textContent = text || '';
  $('#message').classList.toggle('ok', ok);
}
async function requestJson(path, payload) {
  const response = await fetch(path, {
    method:'POST', credentials:'same-origin', headers:{'Content-Type':'application/json'},
    body:JSON.stringify(payload), signal:AbortSignal.timeout(15000)
  });
  const data = await response.json().catch(()=>({}));
  if (!response.ok) {
    const err = new Error(data.message || ({
      invalid_credentials:'Неверная почта или пароль.',
      invalid_registration_data:'Введите корректную почту и пароль от 8 символов.',
      invalid_login_data:'Проверьте почту и пароль.',
      account_blocked:'Аккаунт заблокирован.',
      invalid_or_expired_code:'Неверный или просроченный код.'
    }[data.error]) || 'Не удалось выполнить запрос.');
    err.code = data.error; throw err;
  }
  return data;
}
function setMode(nextMode) {
  mode = nextMode;
  $('#heading').textContent = mode === 'login' ? 'Войти в NEXORA ID' : 'Создать NEXORA ID';
  $('#subheading').textContent = mode === 'login' ? 'Один аккаунт для всех сервисов.' : 'Укажите электронную почту и пароль.';
  $('#password').autocomplete = mode === 'login' ? 'current-password' : 'new-password';
  $('#password').minLength = mode === 'login' ? 6 : 8;
  $('#password').placeholder = mode === 'login' ? 'Ваш пароль' : 'Не менее 8 символов';
  $('#submit').textContent = mode === 'login' ? 'Войти' : 'Создать аккаунт';
  $('#forgot').classList.toggle('hidden',mode !== 'login');
  document.querySelectorAll('.tab').forEach(button=>button.classList.toggle('active',button.dataset.mode===mode));
  showMessage('');
}
document.querySelectorAll('.tab').forEach(button=>button.addEventListener('click',()=>setMode(button.dataset.mode)));
$('#auth-form').addEventListener('submit',async event=>{
  event.preventDefault();
  const submit=$('#submit');
  if(submit.disabled)return;
  const email=$('#email').value.trim(),password=$('#password').value;
  if(!$('#email').checkValidity() || password.length < (mode==='register'?8:6)) return showMessage('Проверьте почту и пароль.');
  const currentMode=mode, label=submit.textContent;
  submit.disabled=true;
  submit.textContent=currentMode==='register'?'Создаём аккаунт…':'Входим…';
  showMessage('');
  try{
    const path='/v1/auth/'+(currentMode==='register'?'register':'login');
    try{await requestJson(path,{email,password});}
    catch(error){
      if(currentMode!=='register'||error.code!=='device_cookie_required')throw error;
      await requestJson(path,{email,password});
    }
    location.assign(nextPath);
  }catch(error){showMessage(error.message||'Ошибка соединения.');}
  finally{submit.disabled=false;submit.textContent=label;}
});
$('#forgot').addEventListener('click',async()=>{
  const email=$('#email').value.trim();
  if(!$('#email').checkValidity())return showMessage('Сначала укажите email.');
  try{
    const data=await requestJson('/v1/auth/forgot-password',{email});
    showMessage(data.message,true);
    const code=prompt('Введите код восстановления из письма:');
    if(!code)return;
    const newPassword=prompt('Введите новый пароль (не менее 8 символов):');
    if(!newPassword)return;
    await requestJson('/v1/auth/reset-password',{email,code:code.trim(),newPassword});
    showMessage('Пароль изменён. Войдите с новым паролем.',true);
  }catch(error){showMessage(error.message);}
});
setMode(params.get('mode')==='register'?'register':'login');
