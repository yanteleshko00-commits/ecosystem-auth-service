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
    : 'Создайте аккаунт без подтверждения почты.';
  $('#name-field').classList.toggle('hidden', mode !== 'register');
  $('#name').required = mode === 'register';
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
  if (submit.disabled) return;
  const email = $('#email').value.trim(), password = $('#password').value;
  if (!event.currentTarget.reportValidity()) return;
  if (mode === 'register' && !$('#name').value.trim()) return showMessage('Введите имя.');
  const originalText = submit.textContent;
  submit.disabled = true;
  $('#forgot').disabled = true;
  submit.textContent = mode === 'login' ? 'Проверяем…' : 'Создаём аккаунт…';
  showMessage('');
  try {
    if(mode === 'register') await post('/v1/auth/register',{name:$('#name').value.trim(),email,password,...(referralCode?{referralCode}:{})});
    await post('/v1/auth/login',{email,password});
    location.assign(nextPath);
  } catch(error) {
    showMessage(error.message || 'Не удалось выполнить запрос.');
  } finally {
    submit.disabled = false;
    $('#forgot').disabled = false;
    submit.textContent = originalText;
  }
});
$('#forgot').addEventListener('click', async () => {
  const submit = $('#submit');
  if (submit.disabled) return;
  const emailInput = $('#email');
  if (!emailInput.reportValidity()) return;
  const email = emailInput.value.trim();
  submit.disabled = true;
  $('#forgot').disabled = true;
  showMessage('Запрашиваем код восстановления…');
  try {
    const data = await post('/v1/auth/forgot-password', { email });
    showMessage(data.message || 'Код восстановления отправляется на подтверждённую почту.');
    const code = prompt('Введите шестизначный код из письма:');
    if (!code) return;
    const newPassword = prompt('Введите новый пароль (не менее 8 символов):');
    if (!newPassword) return;
    await post('/v1/auth/reset-password', { email, code: code.trim(), newPassword });
    setMode('login');
    showMessage('Пароль изменён. Войдите с новым паролем.', true);
  } catch (error) {
    showMessage(error.message || 'Не удалось восстановить пароль.');
  } finally {
    submit.disabled = false;
    $('#forgot').disabled = false;
  }
});

function mapError(code) {
  const messages = {
    invalid_credentials: 'Неверная почта или пароль.',
    invalid_login_data: 'Проверьте адрес почты и пароль.',
    email_not_verified: 'Сначала подтвердите электронную почту.',
    invalid_or_expired_code: 'Код неверный или срок его действия истёк.',
    invalid_verification_data: 'Введите корректный шестизначный код.',
    invalid_reset_data: 'Проверьте шестизначный код и длину нового пароля.',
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
