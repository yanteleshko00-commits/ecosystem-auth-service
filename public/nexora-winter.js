(function winter(){
'use strict';
if(window.top!==window.self||window.NexoraWinter2026)return;
const deadline=Date.parse('2026-12-15T00:00:00+03:00');
let preview=false;
const allowed=()=>{try{return preview||Date.now()>=deadline||sessionStorage.getItem('nx-winter-preview-2026')==='1';}catch{return preview||Date.now()>=deadline;}};
const reduce=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
const palette=['#ffd184','#ff9e92','#a6e5bb','#b6ddff','#f9efcc'];
const page=location.pathname+' '+document.title;
const profiles=[[/math|задач|математ/i,'Снежная математика','#93baff'],[/image|картин|изображ/i,'Зимняя мастерская','#e9a6da'],[/text|текст/i,'Зимние истории','#f1c884'],[/project|проект/i,'Снежная лаборатория','#99d4b8'],[/chat|чат/i,'Зимний чат','#a6c5ff'],[/login|workspace|аккаунт|авторизац/i,'Зимний NEXORA ID','#b6d6f1'],[/billing|генерации/i,'Праздничные покупки','#f3d48f']];
const profile=profiles.find(p=>p[0].test(page))||[null,'Снежный двор NEXORA','#b9e7d0'];
const css=`
#nxw-layer{position:fixed;inset:0;pointer-events:none;overflow:hidden;isolation:isolate;z-index:2147479000;background:transparent!important}
#nxw-layer *{pointer-events:none;box-sizing:border-box}
#nxw-layer .nxw-lights{position:absolute;top:0;left:0;right:0;height:30px;display:flex;justify-content:space-around;overflow:hidden}
#nxw-layer .nxw-lights:before{content:"";position:absolute;top:-15px;left:-2%;width:104%;height:24px;border-bottom:1px solid #587467;border-radius:0 0 50% 50%}
#nxw-layer .nxw-light{position:relative;width:7px;height:11px;margin-top:var(--offset);border-radius:3px 3px 5px 5px;background:var(--c);box-shadow:0 0 10px 1px var(--c);animation:nxw-glow 3.2s ease-in-out infinite alternate;animation-delay:var(--delay)}
@keyframes nxw-glow{0%,100%{opacity:.7}50%{opacity:1}}
#nxw-layer .nxw-flake{position:absolute;top:-10px;left:var(--x);width:var(--size);height:var(--size);background:#effaff;border-radius:50%;box-shadow:0 0 3px #8cb7d2;animation:nxw-fall var(--speed) linear infinite;animation-delay:var(--delay)}
@keyframes nxw-fall{0%{transform:translate3d(0,0,0);opacity:0}10%{opacity:.8}90%{opacity:.6}100%{transform:translate3d(var(--drift),calc(100vh + 22px),0);opacity:0}}
#nxw-layer .nxw-bank{position:absolute;bottom:0;left:0;width:100%;height:var(--nxw-bank);opacity:.63;background:radial-gradient(ellipse at 10% 100%,#e0f1fc 0 54%,transparent 56%),radial-gradient(ellipse at 90% 100%,#fff 0 50%,transparent 52%);background-size:140px 100%,180px 100%;transition:height .7s ease}
#nxw-layer .nxw-forest{position:absolute;bottom:6px;left:8px;width:46px;opacity:.85}
#nxw-layer .nxw-forest svg{display:block;width:100%}
#nxw-layer .nxw-herd{position:absolute;top:48px;left:0;width:210px;display:flex;align-items:center;gap:0;animation:nxw-deer 26s linear infinite;transform:translateX(-240px)}
#nxw-layer .nxw-herd svg{width:105px;flex:none;filter:drop-shadow(0 2px 3px #2b2b2b35)}
#nxw-layer .nxw-herd svg:nth-child(2){transform:translateY(-7px)}
@keyframes nxw-deer{0%{transform:translateX(-240px)}35%{transform:translateX(calc(100vw + 30px))}100%{transform:translateX(calc(100vw + 30px))}}
.nxw-panel,.nxw-launcher{position:fixed;right:max(12px,env(safe-area-inset-right));bottom:calc(86px + env(safe-area-inset-bottom));z-index:2147479001;width:min(280px,calc(100vw - 24px));font:14px/1.35 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;color:#20382c}
.nxw-panel *,.nxw-launcher *{box-sizing:border-box}
.nxw-panel{padding:9px;border:1px solid #a4baa8;border-radius:19px;background:#f6faf8;box-shadow:0 8px 26px #162b2428}
.nxw-launcher{width:auto;max-width:calc(100vw - 24px);bottom:calc(54px + env(safe-area-inset-bottom))}
.nxw-panel button,.nxw-launcher button{font:inherit;cursor:pointer;min-height:36px;border-radius:12px;border:1px solid #bfd4c6;padding:8px 11px;background:#e8f4ec;color:#234833;font-weight:650;touch-action:manipulation}
.nxw-panel button:focus-visible,.nxw-launcher button:focus-visible{outline:2px solid #42865c;outline-offset:2px}
.nxw-panel button:disabled{opacity:.48;cursor:default}
.nxw-header{width:100%;text-align:left;background:linear-gradient(110deg,#e1f4e9,var(--nxw-accent))!important;color:#173c2a!important}
.nxw-content{padding:9px 3px 2px}
.nxw-content[hidden],.nxw-code[hidden]{display:none!important}
.nxw-top,.nxw-actions{display:flex;align-items:center;justify-content:space-between;gap:7px}
.nxw-count{font-variant-numeric:tabular-nums}
.nxw-pile{position:relative;overflow:hidden;isolation:isolate;width:100%;height:68px;margin:9px 0;background:#cbe1ec!important;color:#163d50!important}
.nxw-pile:before{content:"";position:absolute;z-index:-1;bottom:0;left:0;right:0;height:var(--pile,0%);border-radius:50% 70% 0 0/24% 26% 0 0;background:linear-gradient(#fff,#e1f0fc);transition:height .45s}
.nxw-figures{min-height:12px;display:flex;align-items:flex-end;justify-content:center;gap:4px;background:linear-gradient(transparent 75%,#dceef8 75%);border-radius:10px}
.nxw-snowman{display:block;width:60px;height:82px;animation:nxw-pop .3s ease-out}
.nxw-snowman svg{width:100%;height:100%}
@keyframes nxw-pop{from{transform:scale(.3);opacity:.2}to{transform:scale(1);opacity:1}}
.nxw-tip{margin:8px 0!important;font-size:12px!important;color:inherit!important;opacity:.8}
.nxw-build{width:100%;margin-bottom:7px;background:#d9ebdd!important;color:#234833!important}
.nxw-actions button{flex:1;font-size:11px;min-height:33px;padding:5px}
.nxw-code{width:min(245px,calc(100vw - 24px));padding:10px;margin-bottom:8px;border-radius:14px;background:#f6faf8;color:#18392d;box-shadow:0 6px 24px #172f2828}
.nxw-code label{display:block;font-size:12px;font-weight:650}
.nxw-code input{display:block;width:100%;min-width:0;margin:6px 0;padding:8px;border:1px solid #b1c6b7;border-radius:8px;font-size:16px;background:#fff;color:#20382c}
.nxw-code p{font-size:12px;margin:6px 0 0}
:root[data-theme="dark"] .nxw-panel,:root[data-theme="dark"] .nxw-code{background:#1b3029;color:#e5f4ed;border-color:#416353}
@media(prefers-color-scheme:dark){:root:not([data-theme="light"]) .nxw-panel,:root:not([data-theme="light"]) .nxw-code{background:#1b3029;color:#e5f4ed;border-color:#416353}}
@media(max-width:600px){.nxw-panel{width:min(235px,calc(100vw - 24px));bottom:calc(80px + env(safe-area-inset-bottom))}.nxw-launcher{bottom:calc(49px + env(safe-area-inset-bottom))}#nxw-layer .nxw-herd{width:170px}#nxw-layer .nxw-herd svg{width:85px}}
@media(prefers-reduced-motion:reduce){#nxw-layer .nxw-light,#nxw-layer .nxw-herd,.nxw-snowman{animation:none!important}#nxw-layer .nxw-flake{display:none!important}#nxw-layer .nxw-herd{left:10px;transform:none;width:130px}#nxw-layer .nxw-herd svg{width:65px}}
`;
let layer=null,panel=null,launcher=null,interval=0,snow=0,snowmen=0,expanded=false,last=0;
function make(tag,cls,parent,txt){const el=document.createElement(tag);if(cls)el.className=cls;if(txt!==undefined)el.textContent=txt;if(parent)parent.appendChild(el);return el;}
function vars(el,obj){for(const [key,value] of Object.entries(obj))el.style.setProperty(key,String(value));return el;}
function btn(parent,label,cls){const b=make('button',cls,parent,label);b.type='button';return b;}
function update(){if(!panel)return;panel.querySelector('.nxw-count').textContent=snow+' / 100';const build=panel.querySelector('.nxw-build');build.disabled=snow<20||snowmen>=3;build.textContent=snowmen>=3?'Двор заполнен':'Слепить снеговика · 20';panel.querySelector('.nxw-pile').style.setProperty('--pile',Math.min(100,snow)+'%');panel.querySelector('.nxw-pile').setAttribute('aria-label','Собрать снег. Запас '+snow+' из 100');layer.style.setProperty('--nxw-bank',Math.min(28,4+snow*.24)+'px');}
function collect(n){snow=Math.min(100,snow+n);update();}
const snowman='<svg viewBox="0 0 70 95" aria-hidden="true"><ellipse cx="35" cy="89" rx="28" ry="5" fill="#b9d7ed" opacity=".3"/><g stroke="#c3dceb"><circle cx="35" cy="70" r="23" fill="#eefaff"/><circle cx="35" cy="43" r="17" fill="#f3fbff"/><circle cx="35" cy="20" r="13" fill="#fff"/></g><path d="M21 39l-15-9m43 9 15-12" stroke="#99714d" stroke-width="3" stroke-linecap="round"/><path d="M22 33q13 5 26 0v7q-13 5-26 0zM44 38l4 14 6-3-7-13" fill="#b54043"/><path d="M19 11h32v5H19zM25 0h20v13H25z" fill="#26353e"/><path d="M35 21l12 3-12 3z" fill="#f3a05a"/><g fill="#283c4a"><circle cx="30" cy="18" r="1.8"/><circle cx="40" cy="18" r="1.8"/><circle cx="35" cy="50" r="2"/><circle cx="35" cy="62" r="2"/><circle cx="35" cy="73" r="2"/></g></svg>';
const deer='<svg viewBox="45 0 160 110" aria-hidden="true"><g fill="none" stroke="#b37c4a" stroke-linecap="round" stroke-linejoin="round"><path d="M172 43l-5-20-10-13m10 13-14-2m10-4 3-11m11 32 7-20 11-11m-11 11 15-1m-11-3-2-9" stroke="#b99467" stroke-width="3.5"/><path d="M101 68l-13 19 10 14m30-30 10 17-11 13m26-36 12 20 16 11m-63-23-8 17-16 9" stroke-width="6"/><path d="M77 50l-15-11" stroke-width="7"/></g><ellipse cx="117" cy="55" rx="45" ry="21" fill="#ae7145"/><path d="M149 62q0-24 13-37l18 13-14 28z" fill="#b98051"/><ellipse cx="180" cy="31" rx="16" ry="12" transform="rotate(-16 180 31)" fill="#b98051"/><path d="M172 21l-11-10 1 17m19-8 10-10 1 14" fill="#9d6340"/><path d="M173 38l19-5 4 5-19 6" fill="#d4ab80"/><circle cx="183" cy="28" r="2" fill="#242b2a"/><circle cx="196" cy="36" r="4" fill="#d34544"/><path d="M156 44l19 5-2 7-19-5z" fill="#b2333b"/><circle cx="165" cy="56" r="4" fill="#ffd88b"/><g fill="#f0d4ad"><ellipse cx="104" cy="50" rx="5" ry="3"/><ellipse cx="118" cy="44" rx="4" ry="2.5"/><ellipse cx="130" cy="51" rx="4" ry="2.5"/></g></svg>';
const tree='<svg viewBox="0 0 76 100" aria-hidden="true"><path d="M38 5 18 39h12L10 67h15L4 88h68L51 67h15L46 39h12z" fill="#4a8469" stroke="#d3ede4"/><path d="M38 4l3 7 8 1-6 5 2 7-7-4-7 4 2-7-6-5 8-1z" fill="#f4d184"/><g fill="#eac4a2"><circle cx="26" cy="49" r="3"/><circle cx="48" cy="62" r="3"/><circle cx="21" cy="78" r="3"/></g><g fill="#e68b90"><circle cx="43" cy="38" r="3"/><circle cx="37" cy="70" r="3"/><circle cx="55" cy="80" r="3"/></g><rect x="33" y="88" width="10" height="10" rx="2" fill="#a27b5f"/></svg>';
function setExpanded(v){expanded=v;if(panel){panel.querySelector('.nxw-content').hidden=!v;panel.querySelector('.nxw-header').setAttribute('aria-expanded',String(v));}}
function enable(){
 if(layer||!allowed()||!document.body)return false;
 snow=0;snowmen=0;last=Date.now();expanded=false;
 layer=make('div','',document.body);layer.id='nxw-layer';layer.setAttribute('aria-hidden','true');vars(layer,{'--nxw-accent':profile[2],'--nxw-bank':'4px'});
 const lights=make('div','nxw-lights',layer),small=innerWidth<600;
 for(let i=0;i<(small?22:42);i++)vars(make('i','nxw-light',lights),{'--c':palette[i%5],'--delay':-(i%8)*.41+'s','--offset':(5+6*Math.sin(i*.27))+'px'});
 if(!reduce())for(let i=0;i<(small?32:55);i++)vars(make('i','nxw-flake',layer),{'--x':((i*37+7)%100)+'%','--size':(2+i%4)+'px','--speed':(9+i%13)+'s','--delay':-(i*1.73%17)+'s','--drift':(i%2?25:-25)+'px'});
 make('div','nxw-bank',layer);make('div','nxw-forest',layer).innerHTML=tree;make('div','nxw-herd',layer).innerHTML=deer+deer;
 panel=make('aside','nxw-panel',document.body);panel.id='nxw-yard';panel.setAttribute('aria-label','Интерактивный снежный двор');vars(panel,{'--nxw-accent':profile[2]});
 const header=btn(panel,'❄ '+profile[1],'nxw-header');header.setAttribute('aria-expanded','false');
 const content=make('div','nxw-content',panel);content.hidden=true;
 const top=make('div','nxw-top',content);make('strong','',top,'Запас снега');make('span','nxw-count',top,'0 / 100');
 const pile=btn(content,'Собрать снег','nxw-pile');const yard=make('div','nxw-figures',content);yard.setAttribute('aria-label','Ваши снеговики');
 make('p','nxw-tip',content,'Снег копится сам. Нажимайте на сугроб, чтобы собрать быстрее.');
 const build=btn(content,'Слепить снеговика · 20','nxw-build');
 const actions=make('div','nxw-actions',content);const clear=btn(actions,'Очистить двор','nxw-small'),stop=btn(actions,'Выключить','nxw-small');
 header.addEventListener('click',()=>setExpanded(!expanded));pile.addEventListener('click',()=>collect(4));
 build.addEventListener('click',()=>{if(snow<20||snowmen>=3)return;snow-=20;snowmen++;make('span','nxw-snowman',yard).innerHTML=snowman;update();});
 clear.addEventListener('click',()=>{snowmen=0;yard.replaceChildren();update();});stop.addEventListener('click',disable);
 interval=setInterval(()=>{const now=Date.now();if(document.hidden){last=now;return;}const gain=Math.min(5,Math.floor((now-last)/1800));if(gain>0){last+=gain*1800;collect(gain);}},650);
 if(launcher)launcher.textContent='Выключить зимний режим';update();return true;
}
function disable(){
 const wasActive=Boolean(layer);
 if(interval){clearInterval(interval);interval=0;}if(layer){layer.remove();layer=null;}if(panel){panel.remove();panel=null;}if(launcher)launcher.textContent='❄ Зимний режим';
 if(wasActive)window.dispatchEvent(new Event('nexora:winter:closed'));
}
function init(){
 if(!document.body||document.getElementById('nxw-style'))return;
 const style=make('style','',document.head||document.documentElement);style.id='nxw-style';style.textContent=css;
 if(document.getElementById('nx-secret-protocol'))return;
 const dock=make('div','nxw-launcher',document.body);
 launcher=btn(dock,'❄ Зимний режим','nxw-launch');
 const form=make('form','nxw-code',dock);form.hidden=true;
 const label=make('label','',form,'Промокод зимнего ивента'),input=make('input','',label);input.type='text';input.inputMode='numeric';input.autocomplete='off';input.maxLength=24;
 const apply=btn(form,'Применить','nxw-small');apply.type='submit';const message=make('p','',form);message.setAttribute('role','status');
 launcher.addEventListener('click',e=>{if(!e.isTrusted)return;if(layer){disable();return;}if(allowed()){form.hidden=true;enable();return;}form.hidden=!form.hidden;if(!form.hidden)input.focus();});
 form.addEventListener('submit',e=>{e.preventDefault();if(!e.isTrusted)return;if(input.value.trim()!=='67'){message.textContent='Промокод не найден.';return;}preview=true;try{sessionStorage.setItem('nx-winter-preview-2026','1');}catch{}message.textContent='Скидка 100%. Нажмите «Зимний режим».';});
}
window.NexoraWinter2026={enable,disable,isActive:()=>Boolean(layer)};
window.addEventListener('pagehide',disable);
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
