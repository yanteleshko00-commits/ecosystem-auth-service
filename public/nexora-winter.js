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
(function winter(){
'use strict';
if(window.top!==window.self||window.NexoraWinter2026)return;
const deadline=Date.parse('2026-12-15T00:00:00+03:00');
let paidAccess=false;
const activeKey='nx-winter-active-session-2026';
function rememberActive(value){try{if(value)sessionStorage.setItem(activeKey,'1');else sessionStorage.removeItem(activeKey);}catch{}}
function restoreActive(){try{return sessionStorage.getItem(activeKey)==='1';}catch{return false;}}
async function refreshAccess(){try{const r=await fetch('/api/winter/access',{credentials:'same-origin',cache:'no-store'});const d=await r.json();paidAccess=r.ok&&d.authenticated===true&&d.unlocked===true;}catch{paidAccess=false;}if(!paidAccess&&layer)disable();return paidAccess;}
const allowed=()=>paidAccess;
const reduce=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
const palette=['#ffd184','#ff9e92','#a6e5bb','#b6ddff','#f9efcc'];
const page=location.pathname+' '+document.title;
const profiles=[[/math|задач|математ/i,'Снежная математика','#93baff'],[/image|картин|изображ/i,'Зимняя мастерская','#e9a6da'],[/text|текст/i,'Зимние истории','#f1c884'],[/project|проект/i,'Снежная лаборатория','#99d4b8'],[/chat|чат/i,'Зимний чат','#a6c5ff'],[/login|workspace|аккаунт|авторизац/i,'Зимний NEXORA ID','#b6d6f1'],[/billing|генерации/i,'Праздничные покупки','#f3d48f']];
const lobbyPage=Boolean(document.getElementById('nx-secret-protocol'))||/^(?:\/|\/index\.html)$/.test(location.pathname)&&/(?:NEXORA|NEXORA) — проекты/.test(document.title);
const profile=lobbyPage?[null,'Снежный двор NEXORA','#b9e7d0']:profiles.find(p=>p[0].test(page))||[null,'Снежный двор NEXORA','#b9e7d0'];
const css=`
#nxw-layer{position:fixed;inset:0;pointer-events:none;overflow:hidden;isolation:isolate;z-index:2147479000;background:transparent!important} #nxw-layer .nxw-eruption{position:absolute;inset:0;pointer-events:none;z-index:6;opacity:0;visibility:hidden;background:radial-gradient(ellipse at 50% 45%,transparent 20%,rgba(140,45,12,.15) 65%,rgba(91,25,6,.52) 100%),linear-gradient(0deg,rgba(255,105,20,.34),rgba(255,174,61,.10) 50%,rgba(101,31,10,.18));box-shadow:inset 0 0 65px rgba(241,90,16,.42);transition:opacity 1s,visibility 1s} #nxw-layer .nxw-eruption.nxw-erupting{opacity:1;visibility:visible} #nxw-layer .nxw-eruption-notice{position:absolute;top:12%;left:50%;transform:translateX(-50%);max-width:85%;padding:10px 16px;border-radius:16px;background:rgba(76,29,15,.86);border:1px solid #ffbc70;color:#fff2d9;font:600 14px system-ui;text-align:center;white-space:normal;box-shadow:0 5px 24px #772c1450} .nxw-lava-meter{margin:10px 4px 0;font-size:11px;font-weight:600;font-variant-numeric:tabular-nums;opacity:.82} @media(prefers-reduced-motion:reduce){#nxw-layer .nxw-eruption{transition:none}}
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
#nxw-layer .nxw-herd{top:auto;bottom:15px;width:144px;animation:nxw-walk-across 32s linear infinite;opacity:.94}
#nxw-layer .nxw-herd svg{width:72px;overflow:visible}
#nxw-layer .nxw-herd svg:nth-child(2){transform:translateY(-3px)}
#nxw-layer .nxw-herd .nxw-deer-body{animation:nxw-deer-bob .55s ease-in-out infinite alternate;transform-box:fill-box;transform-origin:center}
#nxw-layer .nxw-herd .nxw-leg{transform-box:view-box;animation:nxw-deer-step .56s ease-in-out infinite alternate}
#nxw-layer .nxw-herd .nxw-leg-b{animation-direction:alternate-reverse}
#nxw-layer .nxw-herd svg:nth-child(2) .nxw-leg,#nxw-layer .nxw-herd svg:nth-child(2) .nxw-deer-body{animation-delay:-.22s}
@keyframes nxw-walk-across{0%{transform:translateX(-180px)}48%,100%{transform:translateX(calc(100vw + 30px))}}
@keyframes nxw-deer-step{from{transform:rotate(-18deg)}to{transform:rotate(18deg)}}
@keyframes nxw-deer-bob{from{transform:translateY(0)}to{transform:translateY(-2px)}}
#nxw-layer .nxw-snowcanvas{position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none} #nxw-layer.nxw-viewport-changing .nxw-snowcanvas,#nxw-layer.nxw-viewport-changing .nxw-scroll-snow,#nxw-layer.nxw-viewport-changing .nxw-lava,.nxw-roof-snow.nxw-viewport-changing{visibility:hidden!important} #nxw-layer.nxw-viewport-changing *,#nxw-layer.nxw-viewport-changing *:before,#nxw-layer.nxw-viewport-changing *:after{animation-play-state:paused!important}
#nxw-layer.nxw-scrolling .nxw-snowcanvas,#nxw-layer.nxw-scrolling .nxw-placed-snowman{visibility:hidden!important}
#nxw-layer .nxw-scroll-snow{position:absolute;inset:0;visibility:hidden}#nxw-layer.nxw-scrolling .nxw-scroll-snow{visibility:visible}#nxw-layer .nxw-scroll-snow i{box-shadow:none;background:#eef8ff} :root[data-theme='light'] #nxw-layer .nxw-scroll-snow i{background:#609fce}
.nxw-roof-snow{position:absolute!important;top:0!important;left:0!important;width:0!important;height:0!important;pointer-events:none!important;overflow:visible!important;z-index:2147478999;contain:style}.nxw-card-snow{position:absolute!important;display:block;max-width:none!important;pointer-events:none!important;overflow:visible!important;border:0!important;border-radius:0!important}
@media(max-width:760px),(pointer:coarse){:root.nxw-winter-active :is(.tile[data-tool],.plan-card,.plan,.phone-tile,.nxqp-card){box-shadow:inset 0 1px 0 #b8d7e8!important}#nxw-layer .nxw-light{box-shadow:0 0 4px var(--c)}#nxw-layer .nxw-herd svg{filter:none}}
.nxw-tools{display:flex;align-items:center;gap:6px;margin:6px 0}
.nxw-tools button{flex:1;min-width:0;font-size:12px;padding:7px;line-height:1.2}
.nxw-tools .nxw-tractor{display:flex;align-items:center;justify-content:center;gap:5px;touch-action:none}
.nxw-tools .nxw-tractor svg{width:35px;height:24px;flex-shrink:0;pointer-events:none}
.nxw-tools .nxw-tractor[aria-pressed="true"]{outline:2px solid #639c74;outline-offset:1px}
#nxw-layer .nxw-placement{position:absolute;pointer-events:none;inset:0}
#nxw-layer .nxw-free-placement{pointer-events:auto!important;cursor:crosshair;touch-action:pan-y pinch-zoom;background:transparent}
#nxw-layer .nxw-target{position:absolute;pointer-events:auto!important;border:1.5px dashed #7dd3ad;border-radius:12px;background:#a5e7cc19;color:#0f5237;display:flex;align-items:flex-start;justify-content:center;padding:0;cursor:crosshair;touch-action:manipulation}
#nxw-layer .nxw-target span{pointer-events:none;display:block;margin-top:8px;font:700 11px system-ui;padding:4px 8px;border-radius:12px;background:#d7f7e6;color:#184932;box-shadow:0 2px 6px #0002}
#nxw-layer .nxw-ghost{position:absolute;width:58px;height:42px;transform:translate(-50%,-50%);pointer-events:none;z-index:2;filter:drop-shadow(0 3px 4px #0003)}
#nxw-layer .nxw-ghost svg{width:100%;height:100%}
#nxw-layer .nxw-ghost{width:78px;height:51px} #nxw-layer .nxw-placed-tractor{position:absolute;left:0;top:0;width:78px;height:51px;pointer-events:none;z-index:2;transform-origin:center;contain:layout style} #nxw-layer .nxw-placed-tractor svg{display:block;width:100%;height:100%;overflow:visible} .nxw-jet{display:none} #nxw-layer .nxw-flying .nxw-jet{display:block;animation:nxw-thrust .16s ease-in-out infinite alternate}  #nxw-layer .nxw-struggling svg{animation:nxw-engine-rock .18s ease-in-out infinite alternate;transform-origin:50% 90%} @keyframes nxw-engine-rock{from{transform:rotate(-1.6deg) translateY(0)}to{transform:rotate(1.2deg) translateY(-1.2px)}} @keyframes nxw-thrust{to{opacity:.55}} @media(prefers-reduced-motion:reduce){#nxw-layer .nxw-placed-tractor *{animation:none!important}} #nxw-layer.nxw-viewport-changing .nxw-placed-tractor{visibility:hidden!important} .nxw-panel .nxw-content{overflow:visible!important;max-height:none!important} .nxw-panel .nxw-tools{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:8px 0 0} .nxw-panel .nxw-tools button{display:flex;flex-direction:column;justify-content:center;align-items:center;gap:5px;min-height:77px;touch-action:none;padding:7px 4px;cursor:grab} .nxw-panel .nxw-tools button svg{width:52px;height:42px;pointer-events:none} .nxw-panel .nxw-tools button[aria-pressed=true]{outline:2px solid #639c74;outline-offset:1px}
:root.nxw-winter-active :is(.tile[data-tool],.plan-card,.plan,.phone-tile,.nxqp-card){border-color:#85b7d9!important;box-shadow:inset 0 2px 0 #e1f4ff,inset 0 -2px 0 #a9d0ea,0 6px 24px #4e8db31a!important}
:root.nxw-winter-active :is(.tile[data-tool],.phone-tile,.nxqp-card) :is(.tile-top,.tile-image,.tile-art){outline:1px solid #c8e6fa;outline-offset:-1px}
:root.nxw-winter-active :is(.tile[data-tool],.plan-card,.plan,.phone-tile,.nxqp-card) h3{text-shadow:0 1px 9px #a4d5f330}
:root.nxw-winter-active[data-theme="dark"] :is(.tile[data-tool],.plan-card,.plan,.phone-tile,.nxqp-card){border-color:#638baa!important;box-shadow:inset 0 2px 0 #bfdff87a,0 4px 18px #76b8e523!important}
@media(prefers-color-scheme:dark){:root.nxw-winter-active:not([data-theme="light"]) :is(.tile[data-tool],.plan-card,.plan,.phone-tile,.nxqp-card){border-color:#638baa!important;box-shadow:inset 0 2px 0 #bfdff87a,0 4px 18px #76b8e523!important}}
.nxw-panel .nxw-tip{line-height:1.35}.nxw-panel .nxw-music{width:100%;margin-bottom:8px;font-size:12px}
.nxw-speed{display:flex;align-items:center;justify-content:space-between;gap:6px;margin:6px 0 9px}.nxw-speed button{width:36px;font-size:19px;padding:3px}.nxw-speed-value{width:0;min-width:0;flex:1;font-size:16px;font-weight:650;font-variant-numeric:tabular-nums;text-align:center;padding:6px;border:1px solid #9db9ac;border-radius:8px;background:#fff;color:#1b3029;appearance:textfield}.nxw-speed-value::-webkit-inner-spin-button,.nxw-speed-value::-webkit-outer-spin-button{-webkit-appearance:none;margin:0}.nxw-speed-unit{font-size:13px;font-weight:700}
.nxw-panel .nxw-snowman{background:transparent!important;border:0!important;padding:0;touch-action:none;cursor:grab}
#nxw-layer .nxw-placed-snowman{position:absolute;width:52px;height:71px;transform:translate(-50%,-100%);pointer-events:auto;cursor:grab;touch-action:none;user-select:none;-webkit-user-select:none;z-index:3} #nxw-layer .nxw-placed-tractor{pointer-events:auto;cursor:grab;touch-action:none;user-select:none;-webkit-user-select:none} #nxw-layer .nxw-placed-tractor svg,#nxw-layer .nxw-placed-snowman svg{pointer-events:none} #nxw-layer .nxw-held{cursor:grabbing;z-index:5;filter:drop-shadow(0 4px 6px #253d5650)} .nxw-snow-speed{display:grid;grid-template-columns:1fr auto;gap:7px;margin-top:12px;padding:8px 4px 3px;font-size:12px;font-weight:600} .nxw-snow-speed-value{font-variant-numeric:tabular-nums} .nxw-snow-speed-slider{grid-column:1/-1;width:100%;margin:0;accent-color:#5795be;touch-action:pan-x} .nxw-snow-speed-number{grid-column:1/-1;min-width:0;width:100%;box-sizing:border-box;font:inherit;padding:8px;border:1px solid #8eafc5;border-radius:8px;background:transparent;color:inherit}
#nxw-layer .nxw-placed-snowman .nxw-oh,#nxw-layer .nxw-placed-snowman .nxw-cheek,#nxw-layer .nxw-placed-snowman .nxw-brows{opacity:0} #nxw-layer .nxw-placed-snowman[data-mood=happy] .nxw-cheek{opacity:.9} #nxw-layer .nxw-placed-snowman[data-mood=happy] .nxw-smile{stroke:#923f4a;stroke-width:2} #nxw-layer .nxw-placed-snowman[data-mood=shock] .nxw-oh,#nxw-layer .nxw-placed-snowman[data-mood=shock] .nxw-brows{opacity:1} #nxw-layer .nxw-placed-snowman[data-mood=shock] .nxw-smile{opacity:0} #nxw-layer .nxw-placed-snowman[data-mood=shock] .nxw-eye{animation:none;transform:translateX(var(--nxw-look,0px)) scale(1.4)} #nxw-layer .nxw-placed-snowman[data-mood=shock] .nxw-left-arm{transform-origin:21px 39px;animation:nxw-surprise .3s ease-in-out alternate 3} #nxw-layer .nxw-land svg{animation:nxw-squash .38s ease-out!important} #nxw-layer .nxw-placed-snowman svg{width:100%;height:100%;transform-origin:50% 95%;animation:nxw-man-bob 4.5s ease-in-out infinite;animation-delay:var(--nxw-man-delay,0s)} #nxw-layer .nxw-scarf-tail{transform-origin:45px 39px;animation:nxw-scarf 2.6s ease-in-out infinite alternate} #nxw-layer .nxw-wave .nxw-smile{stroke:#d56f65;stroke-width:1.9} @keyframes nxw-scarf{to{transform:rotate(-17deg)}} @media(prefers-reduced-motion:reduce){#nxw-layer .nxw-scarf-tail{animation:none}} #nxw-layer .nxw-placed-snowman .nxw-eye{transform-box:fill-box;transform-origin:center;animation:nxw-blink 5.2s infinite} #nxw-layer .nxw-wave .nxw-snowman-arm{transform-origin:49px 39px;animation:nxw-wave-arm .52s ease-in-out infinite alternate} #nxw-layer .nxw-hop svg{animation:nxw-hop .65s ease-out} #nxw-layer .nxw-lava{position:absolute;left:0;right:0;bottom:0;height:16px;pointer-events:none;background:linear-gradient(180deg,#ffdf81 0%,#ff981e 22%,#df3a13 58%,#682319 100%);box-shadow:0 -2px 9px #ff8a3545;overflow:hidden} #nxw-layer .nxw-lava:before{content:'';position:absolute;inset:0;background:repeating-linear-gradient(105deg,transparent 0 29px,#ffd08180 32px 38px,transparent 43px 69px);background-size:140px 100%;animation:nxw-lava-flow 5s linear infinite} #nxw-layer .nxw-snowcanvas{z-index:1} @media(max-width:759px){#nxw-layer .nxw-lava{height:11px}} @keyframes nxw-lava-flow{to{background-position:140px 0}} @keyframes nxw-man-bob{50%{transform:rotate(1.7deg)}} @keyframes nxw-blink{0%,44%,48%,100%{transform:translateX(var(--nxw-look,0px)) scaleY(1)}46%{transform:translateX(var(--nxw-look,0px)) scaleY(.12)}} @keyframes nxw-wave-arm{to{transform:rotate(-30deg)}} @keyframes nxw-hop{0%,100%{transform:translateY(0)}18%{transform:scale(1.08,.88)}45%{transform:translateY(-13px) rotate(-5deg) scale(.96,1.04)}76%{transform:translateY(0) scale(1.05,.94)}} @keyframes nxw-squash{0%,100%{transform:scale(1)}35%{transform:scale(1.12,.85)}65%{transform:scale(.97,1.05)}} @keyframes nxw-surprise{to{transform:rotate(42deg)}} @media(prefers-reduced-motion:reduce){#nxw-layer .nxw-land svg,#nxw-layer .nxw-placed-snowman[data-mood=shock] .nxw-left-arm{animation:none!important}} @media(prefers-reduced-motion:reduce){#nxw-layer .nxw-lava:before,#nxw-layer .nxw-placed-snowman svg,#nxw-layer .nxw-placed-snowman .nxw-eye,#nxw-layer .nxw-wave .nxw-snowman-arm{animation:none!important}}
#nxw-layer .nxw-ghost-man{width:52px;height:71px}
:root[data-theme="light"] #nxw-layer .nxw-bank{background:radial-gradient(ellipse at 10% 100%,#94bfe0 0 54%,transparent 56%),radial-gradient(ellipse at 90% 100%,#b4d7ed 0 50%,transparent 52%);background-size:140px 100%,180px 100%}
@media(prefers-color-scheme:light){:root:not([data-theme="dark"]) #nxw-layer .nxw-bank{background:radial-gradient(ellipse at 10% 100%,#94bfe0 0 54%,transparent 56%),radial-gradient(ellipse at 90% 100%,#b4d7ed 0 50%,transparent 52%);background-size:140px 100%,180px 100%}}
@media(max-width:600px){#nxw-layer .nxw-herd{width:124px}#nxw-layer .nxw-herd svg{width:62px}}
@media(prefers-reduced-motion:reduce){#nxw-layer .nxw-herd,#nxw-layer .nxw-herd .nxw-leg,#nxw-layer .nxw-herd .nxw-deer-body{animation:none!important}#nxw-layer .nxw-herd{transform:none;left:8px}}

/* Consistent focus, retaining an accessible rounded keyboard indicator. */
body :is(input:not([type="checkbox"]):not([type="radio"]):not([type="range"]),textarea,[contenteditable="true"]){-webkit-tap-highlight-color:transparent}
body :is(input:not([type="checkbox"]):not([type="radio"]):not([type="range"]),textarea,[contenteditable="true"]):focus{outline:none!important;box-shadow:0 0 0 2px var(--nx-ui-focus,#8094ba) inset!important;border-radius:inherit}
body :is(.argosha-compose,.compose,.composer,.discovery):focus-within{outline:none!important}
:root.nxw-winter-active .argosha-launcher{border-color:#b9e5fc!important;background:#e4f4ff!important}
:root.nxw-winter-active .argosha-mini-orb{position:relative;overflow:visible}
:root.nxw-winter-active .nxw-icon-art{display:inline-grid!important;place-items:center;vertical-align:middle;line-height:1;pointer-events:none}
:root.nxw-winter-active .nxw-icon-art svg{width:100%;height:100%;display:block}
:root.nxw-winter-active .nx-eco-node .nxw-icon-art{width:20px;height:20px;flex:none}
:root.nxw-winter-active .tile-top .nxw-icon-art{position:absolute;inset:auto 10px 10px auto;width:48px;height:48px;z-index:3;filter:drop-shadow(0 3px 6px #163a6355)}
:root.nxw-winter-active .tile-top{position:absolute!important;inset:0!important;width:100%!important;height:100%!important;display:block!important;background-size:cover!important;background-position:center!important}
.nxw-song-link{display:block;padding:9px 10px;margin-bottom:8px;border:1px solid #a1c8df;border-radius:12px;color:inherit;text-decoration:none;font-size:12px;font-weight:650}.nxw-track-credit{display:block;color:inherit;font-size:10px;opacity:.72;margin:-3px 0 9px;overflow-wrap:anywhere}
@media(max-width:760px){body :is(input:not([type="checkbox"]):not([type="radio"]):not([type="range"]),textarea,[contenteditable="true"]){font-size:16px!important}:root.nxw-winter-active .tile-top .nxw-icon-art{width:34px;height:34px}}

.nxw-panel.nxw-collapsed{width:auto!important;padding:0!important;background:transparent!important;border:0!important;box-shadow:none!important}
.nxw-panel .nxw-header,.nxw-launcher .nxw-launch{display:grid!important;place-items:center!important;width:44px!important;height:44px!important;min-width:44px!important;min-height:44px!important;border-radius:50%!important;padding:0!important;margin-left:auto!important;font-size:26px!important;line-height:1!important;letter-spacing:0!important;text-align:center!important;background:#d9efff!important;color:#215d8e!important;border:1px solid #92bddc!important;box-shadow:0 3px 14px #305b822b!important}
.nxw-launcher[hidden],.nxw-panel .nxw-content[hidden]{display:none!important}.nxw-panel .nxw-content{max-height:calc(100dvh - 190px);overflow:auto;overscroll-behavior:contain}
.nxw-launcher{display:flex;flex-direction:column;align-items:flex-end}.nxw-launcher .nxw-code{order:-1}
@media(max-width:600px){.nxw-panel .nxw-header,.nxw-launcher .nxw-launch{width:42px!important;height:42px!important;min-width:42px!important;min-height:42px!important}}
#nxw-layer .nxw-flyby{position:absolute;top:44px;left:0;width:125px;opacity:.85;transform:translateX(-170px);animation:nxw-sleigh-flight 36s linear infinite}#nxw-layer .nxw-flyby svg{display:block;width:100%;height:auto}@keyframes nxw-sleigh-flight{0%{transform:translate(-170px,12px)}34%{transform:translate(calc(100vw + 170px),-5px)}100%{transform:translate(calc(100vw + 170px),-5px)}}@media(prefers-reduced-motion:reduce){#nxw-layer .nxw-flyby{display:none}}
#nxw-layer .nxw-lights:before{display:none!important}.nxw-panel .nxw-content{max-height:min(65dvh,490px)}
:root.nxw-winter-active :is(.nx-argosha-orb,.argosha-face,.argosha-mini-orb,.nx-argosha-face){position:relative!important;overflow:visible!important}
:root.nxw-winter-active .nxw-argosha-hat{position:absolute!important;left:-9%;top:-48%;width:118%!important;height:80%!important;display:block!important;line-height:0;pointer-events:none;z-index:5;overflow:visible!important}
:root.nxw-winter-active .nxw-argosha-hat svg{width:100%;height:100%;display:block;overflow:visible}
:root.nxw-winter-active .nx-argosha-host>summary{overflow:visible!important}
`;
let layer=null,panel=null,launcher=null,interval=0,snow=0,snowmen=0,expanded=false,last=0;
function make(tag,cls,parent,txt){const el=document.createElement(tag);if(cls)el.className=cls;if(txt!==undefined)el.textContent=txt;if(parent)parent.appendChild(el);return el;}
function vars(el,obj){for(const [key,value] of Object.entries(obj))el.style.setProperty(key,String(value));return el;}
function btn(parent,label,cls){const b=make('button',cls,parent,label);b.type='button';return b;}
function update(){}
function collect(n){snow+=Math.max(0,n);}
const snowman='<svg viewBox="0 0 70 95" aria-hidden="true"><ellipse cx="35" cy="89" rx="28" ry="5" fill="#b9d7ed" opacity=".3"/><g stroke="#c3dceb"><circle cx="35" cy="70" r="23" fill="#eefaff"/><circle cx="35" cy="43" r="17" fill="#f3fbff"/><circle cx="35" cy="20" r="13" fill="#fff"/></g><path class="nxw-left-arm" d="M21 39l-15-9" stroke="#99714d" stroke-width="3" stroke-linecap="round"/><path class="nxw-snowman-arm" d="M49 39l15-12" stroke="#99714d" stroke-width="3" stroke-linecap="round"/><path d="M22 33q13 5 26 0v7q-13 5-26 0z" fill="#b54043"/><path class="nxw-scarf-tail" d="M44 38l4 14 6-3-7-13" fill="#c94b55"/><path class="nxw-smile" d="M27 25q8 6 16 0" fill="none" stroke="#667b8c" stroke-width="1.2" stroke-linecap="round"/><ellipse class="nxw-oh" cx="35" cy="27" rx="3" ry="3.6" fill="#58616d"/><circle class="nxw-cheek" cx="25" cy="23" r="2.8" fill="#f3a5a1"/><circle class="nxw-cheek" cx="45" cy="23" r="2.8" fill="#f3a5a1"/><path class="nxw-brows" d="M27 13q3-2 6 0m4 0q3-2 6 0" fill="none" stroke="#546474" stroke-width="1.3" stroke-linecap="round"/><path d="M19 11h32v5H19zM25 0h20v13H25z" fill="#26353e"/><path d="M35 21l12 3-12 3z" fill="#f3a05a"/><g fill="#283c4a"><circle class="nxw-eye" cx="30" cy="18" r="1.8"/><circle class="nxw-eye" cx="40" cy="18" r="1.8"/><circle cx="35" cy="50" r="2"/><circle cx="35" cy="62" r="2"/><circle cx="35" cy="73" r="2"/></g></svg>';
const deer='<svg viewBox="45 0 160 110" aria-hidden="true"><g fill="none" stroke="#b37c4a" stroke-linecap="round" stroke-linejoin="round"><path d="M172 43l-5-20-10-13m10 13-14-2m10-4 3-11m11 32 7-20 11-11m-11 11 15-1m-11-3-2-9" stroke="#b99467" stroke-width="3.5"/><path class="nxw-leg" style="transform-origin:101px 68px" d="M101 68l-8 19 5 14" stroke-width="5"/><path class="nxw-leg nxw-leg-b" style="transform-origin:128px 71px" d="M128 71l9 15-10 15" stroke-width="5"/><path class="nxw-leg nxw-leg-b" style="transform-origin:154px 65px" d="M154 65l9 20 10 15" stroke-width="5"/><path class="nxw-leg" style="transform-origin:118px 68px" d="M118 68l-8 18-11 14" stroke-width="4"/><path d="M77 50l-15-11" stroke-width="7"/></g><g class="nxw-deer-body"><ellipse cx="117" cy="55" rx="45" ry="21" fill="#ae7145"/><path d="M149 62q0-24 13-37l18 13-14 28z" fill="#b98051"/><ellipse cx="180" cy="31" rx="16" ry="12" transform="rotate(-16 180 31)" fill="#b98051"/><path d="M172 21l-11-10 1 17m19-8 10-10 1 14" fill="#9d6340"/><path d="M173 38l19-5 4 5-19 6" fill="#d4ab80"/><circle cx="183" cy="28" r="2" fill="#242b2a"/><circle cx="196" cy="36" r="4" fill="#d34544"/><path d="M156 44l19 5-2 7-19-5z" fill="#b2333b"/><circle cx="165" cy="56" r="4" fill="#ffd88b"/><g fill="#f0d4ad"><ellipse cx="104" cy="50" rx="5" ry="3"/><ellipse cx="118" cy="44" rx="4" ry="2.5"/><ellipse cx="130" cy="51" rx="4" ry="2.5"/></g></g></svg>';
const tree='<svg viewBox="0 0 76 100" aria-hidden="true"><path d="M38 5 18 39h12L10 67h15L4 88h68L51 67h15L46 39h12z" fill="#4a8469" stroke="#d3ede4"/><path d="M38 4l3 7 8 1-6 5 2 7-7-4-7 4 2-7-6-5 8-1z" fill="#f4d184"/><g fill="#eac4a2"><circle cx="26" cy="49" r="3"/><circle cx="48" cy="62" r="3"/><circle cx="21" cy="78" r="3"/></g><g fill="#e68b90"><circle cx="43" cy="38" r="3"/><circle cx="37" cy="70" r="3"/><circle cx="55" cy="80" r="3"/></g><rect x="33" y="88" width="10" height="10" rx="2" fill="#a27b5f"/></svg>';
function snowPhysics(parent,onCollect){
 let held=null,snowSpeed=1;const SNOW_UNITS_PER_KG=100,ERUPTION_MASS=100*SNOW_UNITS_PER_KG,ERUPTION_DURATION=15000,ERUPTION_COOLDOWN=7000;let lavaMass=0,eruptionUntil=0,eruptionReadyAt=0,eruptionTimer=0,lavaMeter=null,lastMeter='',lastHeatSecond=-1;
 function setSnowSpeed(value){const n=Number(value);if(Number.isFinite(n)&&n>=0)snowSpeed=n;return snowSpeed;}
 const cv=document.createElement('canvas');cv.className='nxw-snowcanvas';parent.appendChild(cv);
 const ctx=cv.getContext('2d',{alpha:true});if(!ctx)return {stop(){},choose(){},cancel(){}};
 const capPortal=document.createElement('div');capPortal.className='nxw-roof-snow';capPortal.setAttribute('aria-hidden','true');document.body.appendChild(capPortal);
 const surfaces=new Map(),particles=[],jobs=[],powder=[],balls=[],mounds=[],steam=[],bursts=[],debris=[],touchWaves=[],exhaust=[];let tractorSerial=0;let press=null;let lavaTop=Infinity,surfaceId=0;
 const lava=make('div','nxw-lava',parent);lava.setAttribute('aria-hidden','true');const heat=make('div','nxw-eruption',parent),heatNotice=make('div','nxw-eruption-notice',heat,'🌋 Извержение! 100 кг снега');heat.setAttribute('aria-hidden','true');let visible=[],w=1,h=1,dpr=1,frame=0,last=0,scanAt=-Infinity,spawn=0,stopped=false,placing=false,targets=null,ghost=null,tractorButton=null,drag=null,modeButton=null,staticTimer=0,facing=1,speed=1,scrollLeft=window.scrollX||0,scrollTop=window.scrollY||0;
 const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)').matches;
 let mobile=innerWidth<760||matchMedia('(pointer:coarse)').matches,limit=mobile?40:90,frameStep=1000/30,zoom=1,drawCost=0,layoutPending=false,gesture=false,capCursor=0;const slowDevice=(navigator.hardwareConcurrency||4)<=4;
 let scrolling=false,scrollTimer=0,paintAt=-Infinity,domAt=-Infinity,lightTheme=false,weatherTimer=0,weatherAt=Date.now(),pointer=null,pendingBrush=null,smoothAt=-Infinity;
 const MAX_JET_GAP=100,MAX_JET_RISE=42,BREAK_DROP=90;
 const selector='.tile[data-tool],.plan-card,.plan,.card.composer,.card.preview,.card.preview-card,.card.history,.panel:not(.nxw-panel),.composer-shell,.nx-project-hero,.generator .form,.phone-tile,.tariff,.nxqp-card,#nx-secret-protocol';
 const tractor="<svg viewBox=\"0 0 116 76\" xmlns=\"http://www.w3.org/2000/svg\" aria-hidden=\"true\"><ellipse cx=\"57\" cy=\"70\" rx=\"48\" ry=\"3\" fill=\"#19222e\" opacity=\".23\"/><g stroke=\"#313b42\" stroke-linejoin=\"round\"><path d=\"M12 48V33l8-5h36l12 10h22v18H12z\" fill=\"#e2aa37\" stroke-width=\"1.8\"/><path d=\"M24 28V8h31l13 31H47\" fill=\"#f3c657\" stroke-width=\"1.8\"/><path d=\"M29 12h23l9 23H29z\" fill=\"#c6e8f4\" stroke=\"#688596\" stroke-width=\"1.5\"/><path d=\"M32 14h12L32 29z\" fill=\"#fff\" opacity=\".62\" stroke=\"none\"/><path d=\"M17 33h14v4H17z\" fill=\"#fff0ad\" stroke=\"none\"/><path d=\"M67 40h18v6H67z\" fill=\"#f8cb65\" stroke=\"none\"/><path d=\"M76 37V22h5v15\" fill=\"#52616a\" stroke-width=\"1.2\"/><path d=\"M15 44h7m-7 4h7m-7 4h7\" stroke=\"#8e6428\" stroke-width=\"1.7\"/><path d=\"M85 48l14 3\" fill=\"none\" stroke=\"#53616c\" stroke-width=\"4\"/><path d=\"M100 38l13 6-2 20-17-5z\" fill=\"#a8bac7\" stroke-width=\"1.8\"/><path d=\"M103 41l7 4-2 15-8-3\" fill=\"#dbe7ee\" stroke=\"none\"/><path d=\"M25 42q15-9 30 3\" fill=\"none\" stroke=\"#a57725\" stroke-width=\"4\"/><g transform=\"translate(34 56)\"><g class=\"nxw-wheel-back\"><g transform=\"translate(-34 -56)\"><circle cx=\"34\" cy=\"56\" r=\"15\" fill=\"#26313b\" stroke=\"#172029\" stroke-width=\"1.8\"/><circle cx=\"34\" cy=\"56\" r=\"12\" fill=\"none\" stroke=\"#66727b\" stroke-width=\"2.6\" stroke-dasharray=\"3 4\"/><circle cx=\"34\" cy=\"56\" r=\"7\" fill=\"#a4b3bd\" stroke-width=\"1.5\"/><path d=\"M34 51v10m-5-5h10\" stroke=\"#53616b\" stroke-width=\"1.5\"/><circle cx=\"34\" cy=\"56\" r=\"2\" fill=\"#e5edf1\"/></g></g></g><g transform=\"translate(77 60)\"><g class=\"nxw-wheel-front\"><g transform=\"translate(-77 -60)\"><circle cx=\"77\" cy=\"60\" r=\"11\" fill=\"#26313b\" stroke=\"#172029\" stroke-width=\"1.8\"/><circle cx=\"77\" cy=\"60\" r=\"8\" fill=\"none\" stroke=\"#66727b\" stroke-width=\"2\" stroke-dasharray=\"2 3\"/><circle cx=\"77\" cy=\"60\" r=\"4.8\" fill=\"#b9c9d2\"/><path d=\"M77 57v6m-3-3h6\" stroke=\"#53616b\" stroke-width=\"1.2\"/></g></g></g><path d=\"M84 40h7v4h-7z\" fill=\"#fff0aa\" stroke=\"none\"/></g><g class=\"nxw-jet\"><path d=\"M29 69l4-13h6l4 13-7-3zM65 70l4-13h6l4 13-7-3z\" fill=\"#ffb24c\"/><path d=\"M34 69l2-9 3 9M70 70l2-9 3 9\" fill=\"#fff5c7\"/></g></svg>";
 function lavaY(){return lavaTop;}
 function syncLava(){const height=w<760?11:16,docHeight=Math.max(h,document.documentElement.scrollHeight||h,document.body?.scrollHeight||h);lavaTop=docHeight-(window.scrollY||0)-height;lava.style.top=lavaTop+'px';lava.style.bottom='auto';lava.style.visibility=lavaTop<h&&lavaTop+height>0?'visible':'hidden';}
 function explodeTractor(j){if(j.dead)return;j.dead=true;for(const m of jobs){if(m.kind==='snowman'&&Math.hypot(m.x-j.x,m.y-j.y)<170){m.emotion='shock';m.emotionUntil=m.age+1.8;m.hopUntil=m.age+.6;m.look=j.x<m.x?-1:1;}}const y=lavaY();if(y>=-24&&y<=h+24&&!reducedMotion){bursts.push({x:j.x,y,age:0});for(let i=0;i<18&&debris.length<(mobile?36:72);i++){const angle=Math.PI+Math.random()*Math.PI,v=45+Math.random()*125;debris.push({x:j.x,y:y-3,vx:Math.cos(angle)*v,vy:Math.sin(angle)*v,age:0,life:.45+Math.random()*.55,spin:Math.random()*6.28,turn:(Math.random()-.5)*12,size:2+Math.random()*4,color:['#e7b650','#48525a','#ff9e38','#ffe4a0'][i%4]});}}if(j.ballMass>0)steamAt(j.x,j.ballMass);onCollect(Math.max(0,Math.floor(j.mass/14)));j.ballMass=0;j.mass=0;}
 function paintExplosions(dt){for(let i=bursts.length-1;i>=0;i--){const b=bursts[i];b.age+=dt;if(b.age>.7){bursts.splice(i,1);continue;}const q=b.age/.7,r=8+q*43;ctx.globalAlpha=(1-q)*.8;ctx.strokeStyle=q<.3?'#ffe9a7':'#ff793b';ctx.lineWidth=2+(1-q)*3;ctx.beginPath();ctx.arc(b.x,b.y-5,r,0,Math.PI*2);ctx.stroke();}for(let i=debris.length-1;i>=0;i--){const p=debris[i];p.age+=dt;if(p.age>=p.life){debris.splice(i,1);continue;}p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=250*dt;p.spin+=p.turn*dt;if(p.y>=lavaY()&&p.vy>0){debris.splice(i,1);continue;}ctx.save();ctx.globalAlpha=1-p.age/p.life;ctx.translate(p.x,p.y);ctx.rotate(p.spin);ctx.fillStyle=p.color;ctx.fillRect(-p.size/2,-p.size/2,p.size,p.size);ctx.restore();}ctx.globalAlpha=1;}
 // Game units map to kilograms; the entire mass is counted, even offscreen.
 function updateLavaMeter(){if(!lavaMeter)return;const text='Лава: '+Math.min(100,Math.floor(lavaMass/SNOW_UNITS_PER_KG*10)/10).toLocaleString('ru-RU')+' / 100 кг';if(text!==lastMeter){lastMeter=text;lavaMeter.textContent=text;}}
 function bindLavaMeter(el){lavaMeter=el;lastMeter='';updateLavaMeter();}
 function setLavaTheme(active){document.documentElement.classList.toggle('nxw-lava-active',active);heat.classList.toggle('nxw-erupting',active);if(!active)lastHeatSecond=-1;}
 function eruptionTick(now=Date.now()){
  if(stopped)return;
  if(eruptionUntil&&now>=eruptionUntil){eruptionUntil=0;setLavaTheme(false);}
  if(lavaMass>=ERUPTION_MASS&&now>=eruptionReadyAt){
   lavaMass=0;eruptionUntil=now+ERUPTION_DURATION;eruptionReadyAt=eruptionUntil+ERUPTION_COOLDOWN;
   setLavaTheme(true);for(const j of jobs)if(j.kind==='snowman'){j.emotion='shock';j.emotionUntil=j.age+2;j.hopUntil=j.age+.65;}
   updateLavaMeter();
  }
 }
 function scheduleEruption(){clearTimeout(eruptionTimer);const now=Date.now();let next=eruptionUntil>now?eruptionUntil:Infinity;if(lavaMass>=ERUPTION_MASS&&eruptionReadyAt>now)next=Math.min(next,eruptionReadyAt);if(Number.isFinite(next))eruptionTimer=setTimeout(()=>{eruptionTick();scheduleEruption();wake();},Math.max(1,next-now));}
 function registerMelt(mass){lavaMass=Math.min(Number.MAX_VALUE,lavaMass+mass);updateLavaMeter();eruptionTick();scheduleEruption();}
 function steamAt(x,mass=1){
  if(!(mass>0)||!Number.isFinite(mass))return;
  registerMelt(mass);
  if(!Number.isFinite(lavaY()))return;
  const budget=mobile||slowDevice?32:64,count=reducedMotion?1:Math.max(1,Math.min(8,Math.ceil(Math.cbrt(mass)))),part=mass/count;
  const docHeight=Math.max(h,lavaY()+scrollTop),rise=Math.max(90,docHeight/(reducedMotion?12:8));
  for(let i=0;i<count;i++){
   const px=Math.max(0,Math.min(w,x+(Math.random()-.5)*Math.min(85,6+Math.sqrt(mass)))),parcel={x:px,y:lavaY(),vx:(Math.random()-.5)*18,vy:rise*(.85+Math.random()*.3),age:0,mass:part,travel:0};
   if(steam.length<budget){steam.push(parcel);continue;}
   // Merge nearby parcels without losing the mass or resetting the plume's position.
   let nearest=steam[0],dist=Infinity;for(const p of steam){const d=Math.abs(p.x-px)+Math.abs(p.y-parcel.y)*2;if(d<dist){dist=d;nearest=p;}}
   const total=Math.min(Number.MAX_VALUE,nearest.mass+part),weight=part/total;nearest.x+=(px-nearest.x)*weight;nearest.mass=total;
  }
 }
 function paintSteam(dt){
  const docHeight=Math.max(h,lavaY()+scrollTop);
  for(let i=steam.length-1;i>=0;i--){
   const p=steam[i];p.age+=dt;
   const speed=Math.max(p.vy,docHeight/10);p.y-=speed*dt;p.travel+=speed*dt;p.x+=p.vx*dt;if(p.x<0||p.x>w){p.x=Math.max(0,Math.min(w,p.x));p.vx*=-1;}
   const progress=Math.min(1,p.travel/Math.max(1,docHeight)),r=Math.max(3,Math.min(Math.max(w,h)*.65,Math.sqrt(p.mass/Math.PI)*(1+progress*1.4)+progress*12));
   // Keep the cloud alive until it has passed the TOP of the document, not the viewport.
   if(p.y+scrollTop+r<-20){steam.splice(i,1);continue;}
   if(p.x+r<0||p.x-r>w||p.y+r<0||p.y-r>h)continue;
   const g=ctx.createRadialGradient(p.x,p.y,0,p.x,p.y,r);const light=isLight();g.addColorStop(0,light?'rgba(145,165,183,.44)':'rgba(239,245,250,.54)');g.addColorStop(.55,light?'rgba(164,181,197,.25)':'rgba(230,240,250,.28)');g.addColorStop(1,'rgba(210,225,240,0)');ctx.fillStyle=g;ctx.beginPath();ctx.arc(p.x,p.y,r,0,Math.PI*2);ctx.fill();
  }ctx.globalAlpha=1;
 }
 // Procedural lava fountain, inspired by USGS Kilauea footage and layered game VFX.
 // Cached tiny sprites replace the former solid polygon; no video/network dependency.
 let volcanicSprites=null;
 function volcanicHash(i,salt){const n=Math.sin(i*127.1+salt*311.7+19.19)*43758.5453123;return n-Math.floor(n);}
 function volcanicAtlas(){
  if(volcanicSprites)return volcanicSprites;
  function sprite(size,draw){const c=document.createElement('canvas');c.width=c.height=size;const g=c.getContext('2d');if(!g)return c;draw(g,size);return c;}
  function glow(g,x,y,r,stops){const p=g.createRadialGradient(x,y,0,x,y,r);for(const [a,b] of stops)p.addColorStop(a,b);g.fillStyle=p;g.fillRect(x-r,y-r,r*2,r*2);}
  const hot=[
   ['rgba(255,239,174,1)','rgba(255,176,49,.95)','rgba(255,79,9,.50)'],
   ['rgba(255,190,75,1)','rgba(249,97,19,.94)','rgba(202,40,9,.45)'],
   ['rgba(239,106,38,1)','rgba(184,40,15,.95)','rgba(93,20,9,.38)']
  ].map((colors,k)=>sprite(64,(g,s)=>{
   glow(g,32,32,31,[[0,colors[0]],[.16,colors[1]],[.39,colors[2]],[1,'rgba(255,67,0,0)']]);
   g.fillStyle=k===0?'#fff5cd':k===1?'#ff9b35':'#c84620';g.beginPath();g.moveTo(32,23);g.lineTo(39,29);g.lineTo(37,36);g.lineTo(30,40);g.lineTo(24,33);g.lineTo(27,25);g.closePath();g.fill();
   g.fillStyle=k===0?'#fffef1':k===1?'#ffdb7b':'#ff9142';g.fillRect(29,27,5,4);
  }));
  const smoke=Array.from({length:3},(_,k)=>sprite(96,(g,s)=>{
   for(let j=0;j<13;j++){const a=volcanicHash(j,k+1)*Math.PI*2,d=volcanicHash(j,k+9)*19,x=48+Math.cos(a)*d,y=48+Math.sin(a)*d,r=17+volcanicHash(j,k+20)*16;
    glow(g,x,y,r,[[0,'rgba(48,31,31,.31)'],[.48,'rgba(49,33,33,.18)'],[1,'rgba(45,28,30,0)']]);
   }
   glow(g,48,62,32,[[0,'rgba(195,61,23,.20)'],[.6,'rgba(121,46,25,.07)'],[1,'rgba(115,40,20,0)']]);
  }));
  volcanicSprites={hot,smoke};return volcanicSprites;
 }
 function volcanicParticle(i,t,w,h,base,rate){
  const born=i/rate,age=t-born;if(born<0||born>12.55||age<0)return null;
  const r=s=>volcanicHash(i,s),kind=r(1),gravity=h*(1.60+r(2)*.42);
  // A narrowing high-speed jet surrounded by slower, wide ballistic spatter.
  const burst=.87+.13*Math.sin(born*5.7)+.09*Math.sin(born*13.4),ramp=Math.min(1,.32+born*1.35);
  const reach=kind<.66?( .73+r(3)*.65):(.11+r(3)*.71);
  const vy=Math.sqrt(2*gravity*h*reach)*burst*ramp;
  const vx=(r(4)*2-1)*Math.min(w,h)*(kind<.66?.065:.34),flight=2*vy/gravity;
  if(age>flight||age>3.1)return null;
  const p=age/flight,vent=Math.min(w*.06,43),x=w*.5+(r(5)-.5)*vent+vx*age+Math.sin(age*3.4+r(6)*6.28)*vent*.13;
  const y=base-vy*age+.5*gravity*age*age;
  return {x,y,age,p,vx,dy:-vy+gravity*age,kind,heat:Math.max(0,1-p*.98),size:(.7+r(7)*1.5)*(kind<.66?1:1.55),flight};
 }
 function paintEruption(){
  eruptionTick();if(!eruptionUntil)return;
  const remaining=Math.max(0,eruptionUntil-Date.now()),seconds=Math.ceil(remaining/1000);
  if(seconds!==lastHeatSecond){lastHeatSecond=seconds;heatNotice.textContent='🌋 Лавовый режим · '+seconds+' с';}
  if(reducedMotion)return;
  const t=Math.max(0,(ERUPTION_DURATION-remaining)/1000),fade=Math.max(0,Math.min(1,t/.5,remaining/900));
  const low=slowDevice||mobile||zoom>1.05,rate=low?86:180,base=Math.max(h*.89,Math.min(h+8,lavaY())),cx=w/2;
  const atlas=volcanicAtlas(),scale=Math.max(.65,Math.min(1.35,h/720));
  ctx.save();
  // Broad, soft light from the vent; no opaque central shape.
  const halo=ctx.createRadialGradient(cx,base-22,0,cx,base-22,Math.max(1,Math.min(w*.48,h*.48)));
  halo.addColorStop(0,'rgba(255,133,33,.38)');halo.addColorStop(.4,'rgba(234,53,12,.17)');halo.addColorStop(1,'rgba(255,70,10,0)');
  ctx.globalAlpha=fade;ctx.fillStyle=halo;ctx.fillRect(0,0,w,h);
  // Slowly expanding ash and smoke clouds, behind the molten fragments.
  const smokeRate=low?5:9,smokeLast=Math.floor(Math.min(t,13)*smokeRate);
  for(let i=Math.max(0,smokeLast-Math.ceil(4.5*smokeRate));i<=smokeLast;i++){
   const age=t-i/smokeRate;if(age<0||age>4.5)continue;const q=age/4.5,r=s=>volcanicHash(i,s+31),side=r(1)*2-1;
   const x=cx+side*(18+age*Math.min(w,h)*.07)+Math.sin(age*1.7+r(3)*6.28)*22,y=base-18-age*h*(.25+r(2)*.09);
   const size=(65+q*Math.min(w*.43,280))*(.8+r(4)*.5);
   if(y+size<0||y-size>h)continue;ctx.globalAlpha=fade*Math.min(1,age*3)*(1-q)*.65;ctx.drawImage(atlas.smoke[i%3],x-size/2,y-size/2,size,size);
  }
  // Individually seeded trajectories, stable at all frame rates and screen sizes.
  const last=Math.floor(Math.min(t,12.55)*rate),first=Math.max(0,last-Math.ceil(rate*3.1)),drawables=[];
  for(let i=first;i<=last;i++){const p=volcanicParticle(i,t,w,h,base,rate);if(!p)continue;const size=p.size*scale;if(p.y<-40||p.y>h+35||p.x<-40||p.x>w+40)continue;drawables.push({p,size,i});}
  // Soft red-orange layer first, hot sharp particles second.
  for(const {p,size,i} of drawables){if(i%3!==0)continue;const d=size*10;ctx.globalAlpha=fade*(.22+.24*p.heat);ctx.drawImage(atlas.hot[p.heat>.55?1:2],p.x-d/2,p.y-d/2,d,d);}
  for(const {p,size,i} of drawables){
   const hot=p.heat>.76?0:p.heat>.36?1:2,d=size*5.6,stretch=1+Math.min(2.2,Math.hypot(p.vx,p.dy)/Math.max(1,h)*1.3);
   ctx.globalAlpha=fade*Math.min(1,p.age*12)*(.76+.24*p.heat);
   if(i%3===0){ctx.save();ctx.translate(p.x,p.y);ctx.rotate(Math.atan2(p.dy,p.vx)-Math.PI/2);ctx.drawImage(atlas.hot[hot],-d/2,-d*stretch/2,d,d*stretch);ctx.restore();}
   else ctx.drawImage(atlas.hot[hot],p.x-d/2,p.y-d/2,d,d);
  }
  // Dense vent spray and cooling droplets at the lower edge.
  const ventCount=low?16:30;
  for(let i=0;i<ventCount;i++){const q=(t*(1.4+volcanicHash(i,4)) + volcanicHash(i,5))%1,x=cx+(volcanicHash(i,8)*2-1)*(12+q*Math.min(w*.19,115)),y=base-4-Math.sin(q*Math.PI)*h*.07,d=scale*(5+volcanicHash(i,9)*8);ctx.globalAlpha=fade*Math.min(1,(15-t)/2)*(1-q)*.75;ctx.drawImage(atlas.hot[i%2],x-d/2,y-d/2,d,d);}
  ctx.restore();
 }
 function resize(){const oldW=w;w=Math.max(1,innerWidth);h=Math.max(1,innerHeight);zoom=Math.max(1,window.visualViewport?.scale||1);mobile=w<760||matchMedia('(pointer:coarse)').matches;const budget=mobile||slowDevice?650000:1300000;dpr=Math.max(.35,Math.min(devicePixelRatio||1,mobile||slowDevice?1:1.35,Math.sqrt(budget/(w*h)),1.35/zoom));const bw=Math.max(1,Math.round(w*dpr)),bh=Math.max(1,Math.round(h*dpr));if(cv.width!==bw||cv.height!==bh){cv.width=bw;cv.height=bh;}ctx.setTransform(bw/w,0,0,bh/h,0,0);limit=zoom>1.05||slowDevice?36:mobile?40:90;frameStep=1000/(zoom>1.05||slowDevice?24:30);if(oldW>1&&Math.abs(oldW-w)>1){for(const p of particles){if(!p.falling)p.x*=w/oldW;}for(const j of jobs){if(!j.ground)j.x=Math.max(18,Math.min(w-18,j.x*w/oldW));}}syncLava();scanAt=-Infinity;}
 const cardSelector='.tile[data-tool],.plan-card,.plan,.phone-tile,.nxqp-card,.tariff,.card.composer,.card.preview,.card.preview-card,.card.history,.composer-shell,.nx-project-hero,.generator .form,.panel:not(.nxw-panel),#nx-secret-protocol';
 function removeCap(s){if(s.cap){s.cap.remove();s.cap=null;}}
 function radius(value,width,height){
  const parts=String(value||'0').trim().split(/\s+/);
  const read=(v,max)=>Math.max(0,Math.min(max,String(v).endsWith('%')?parseFloat(v)*max/100:parseFloat(v)||0));
  return {x:Math.min(width/2,read(parts[0],width)),y:Math.min(height/2,read(parts[1]||parts[0],height))};
 }
 function scan(){
  syncLava();const nodes=[...document.querySelectorAll(selector)].filter(el=>!el.closest('#nxw-yard,#nxw-layer,.account-backdrop,[hidden],dialog')&&el.getClientRects().length);
  for(const [el,s] of surfaces)if(!el.isConnected){removeCap(s);surfaces.delete(el);}
  visible=[];const origin=capPortal.getBoundingClientRect(),seen=new Set();
  // Read geometry before performing any writes to the DOM.
  for(const el of nodes.slice(0,100)){
   const r=el.getBoundingClientRect();if(r.width<45||r.height<24||r.right<0||r.left>w)continue;
   const style=getComputedStyle(el);if(style.visibility==='hidden')continue;
   let s=surfaces.get(el);
   if(!s){s={el,bins:new Float64Array(32),r,dirty:true,id:++surfaceId,card:Boolean(el.matches?.(cardSelector))};surfaces.set(el,s);}
   const l=radius(style.borderTopLeftRadius,r.width,r.height),rr=radius(style.borderTopRightRadius,r.width,r.height);
   if(!s.l||s.l.x!==l.x||s.l.y!==l.y||s.rr.x!==rr.x||s.rr.y!==rr.y||Math.abs(s.r.width-r.width)>.5)s.dirty=true;
   if(s.r&&(layoutPending||Math.abs(s.r.top-r.top)>.5||Math.abs(s.r.left-r.left)>.5||Math.abs(s.r.width-r.width)>.5)){for(const j of jobs){if(j.ground===s){const u=Math.max(0,Math.min(1,(j.x-s.r.left)/Math.max(1,s.r.width)));j.x=r.left+u*r.width;j.y=r.top;j.flight=null;}}for(const b of balls){if(b.ground===s){const u=Math.max(0,Math.min(1,(b.x-s.r.left)/Math.max(1,s.r.width)));b.x=r.left+u*r.width;b.y=snowTop(s,s.r.left+u*s.r.width)-ballRadius(b.mass)+(r.top-s.r.top);}}}s.r=r;s.l=l;s.rr=rr;s.hidden=false;seen.add(el);s.layerX=r.left-origin.left;s.layerY=r.top-origin.top;s.docTop=r.top+(window.scrollY||0);s.docLeft=r.left+(window.scrollX||0);if(r.bottom>=-50&&r.top<=h+60)visible.push(s);
  }
  for(const s of surfaces.values())if(!seen.has(s.el)){s.hidden=true;if(s.cap)s.cap.style.display='none';}
  visible.sort((a,b)=>a.r.top-b.r.top);
 }
 function edgeY(s,x){
  const w=s.r.width,left=s.l||{x:0,y:0},right=s.rr||{x:0,y:0};
  if(left.x>0&&x<left.x){const q=Math.min(1,Math.max(0,(left.x-x)/left.x));return left.y*(1-Math.sqrt(Math.max(0,1-q*q)));}
  if(right.x>0&&x>w-right.x){const q=Math.min(1,Math.max(0,(x-(w-right.x))/right.x));return right.y*(1-Math.sqrt(Math.max(0,1-q*q)));}
  return 0;
 }
 function visualDepth(m){return m<=28?m:28+Math.log1p((m-28)/8)*8;}
 function snowTop(s,x){const local=Math.max(0,Math.min(s.r.width,x-s.r.left));return s.r.top+edgeY(s,local)-roofDepth(s,local);}
 function roofDepth(s,x){const i=Math.max(0,Math.min(31,x/s.r.width*31)),a=Math.floor(i),b=Math.min(31,a+1);const amount=s.bins[a]+(s.bins[b]-s.bins[a])*(i-a);const edge=Math.max(0,Math.min(1,i/2.5,(31-i)/2.5)),taper=edge*edge*(3-2*edge);const depth=visualDepth(amount);const texture=Math.min(2.4,depth*.13)*(Math.sin(i*.72+s.id*1.7)+.4*Math.sin(i*1.57+s.id));return Math.max(0,depth+texture)*taper;}
 function capPath(s){
  const width=s.r.width,top=[],bottom=[];
  if(Math.max(...s.bins)<.3)return '';
  for(let i=0;i<32;i++){
   const x=width*i/31,curve=edgeY(s,x);
   top.push([x,curve-roofDepth(s,x)]);
   bottom.push([x,curve]);
  }
  const point=([x,y])=>x.toFixed(1)+' '+y.toFixed(1);
  function smooth(list){let d='';for(let i=1;i<list.length-1;i++){const p=list[i],q=list[i+1];d+=' Q'+point(p)+' '+point([(p[0]+q[0])/2,(p[1]+q[1])/2]);}return d+' L'+point(list.at(-1));}
  return 'M'+point(top[0])+smooth(top)+' L'+point(bottom.at(-1))+smooth(bottom.reverse())+' Z';
 }
 function icePath(s){
  const w=s.r.width,points=[];
  const count=Math.max(3,Math.min(11,Math.floor(w/31)));
  for(let i=0;i<count;i++){
   const x=w*(i+.55)/count,depth=roofDepth(s,x);
   if(depth<3.2||x<5||x>w-5)continue;
   const y=edgeY(s,x)-.4,length=Math.min(20,2+(depth-3)*(.72+((i*7)%5)*.11)),half=Math.min(3.1,1+depth*.095),tip=x+(i%2?.6:-.6);
   points.push('M'+(x-half).toFixed(1)+' '+y.toFixed(1)+' Q'+(x-half*.65).toFixed(1)+' '+(y+length*.45).toFixed(1)+' '+tip.toFixed(1)+' '+(y+length).toFixed(1)+' Q'+(x+half*.7).toFixed(1)+' '+(y+length*.45).toFixed(1)+' '+(x+half).toFixed(1)+' '+y.toFixed(1)+' Z');
  }
  return points.join(' ');
 }
 function renderCardCap(s,light){
  if(!s.card||s.hidden)return;
  if(s.cap&&!s.dirty&&s.capLight===light){if(s.cap.style.display!=='none'){s.cap.style.left=s.layerX+'px';s.cap.style.top=(s.layerY-(s.capAbove||24))+'px';}return;}
  const path=capPath(s);
  if(!path){if(s.cap)s.cap.style.display='none';s.dirty=false;s.capLight=light;return;}
  if(!s.cap){
   const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),ice=document.createElementNS(ns,'path'),shape=document.createElementNS(ns,'path'),grain=document.createElementNS(ns,'path'),defs=document.createElementNS(ns,'defs'),gradient=document.createElementNS(ns,'linearGradient'),pattern=document.createElementNS(ns,'pattern');
   const gid='nxw-grad-'+s.id,pid='nxw-grain-'+s.id;gradient.id=gid;gradient.setAttribute('x1','0');gradient.setAttribute('y1','0');gradient.setAttribute('x2','0');gradient.setAttribute('y2','1');const stops=[];for(const offset of ['0%','48%','100%']){const stop=document.createElementNS(ns,'stop');stop.setAttribute('offset',offset);gradient.appendChild(stop);stops.push(stop);}pattern.id=pid;pattern.setAttribute('patternUnits','userSpaceOnUse');pattern.setAttribute('width','19');pattern.setAttribute('height','13');for(const [x,y,r] of [[2,3,.8],[10,7,.55],[16,2,.75],[5,11,.4]]){const c=document.createElementNS(ns,'circle');c.setAttribute('cx',x);c.setAttribute('cy',y);c.setAttribute('r',r);c.setAttribute('fill','#ffffff');c.setAttribute('opacity','.65');pattern.appendChild(c);}defs.appendChild(gradient);defs.appendChild(pattern);svg.appendChild(defs);s.stops=stops;shape.setAttribute('fill','url(#'+gid+')');grain.setAttribute('fill','url(#'+pid+')');
   svg.classList.add('nxw-card-snow');svg.setAttribute('aria-hidden','true');svg.setAttribute('focusable','false');svg.setAttribute('preserveAspectRatio','none');
   svg.appendChild(ice);svg.appendChild(shape);svg.appendChild(grain);s.ice=ice;s.shape=shape;s.grain=grain;s.cap=svg;capPortal.appendChild(svg);s.dirty=true;
  }
  const above=Math.max(24,Math.ceil(visualDepth(Math.max(...s.bins)))+4),height=above+Math.max(s.l.y,s.rr.y)+24;
  s.cap.style.display='block';s.cap.style.left=s.layerX+'px';s.cap.style.top=(s.layerY-above)+'px';s.cap.style.width=s.r.width+'px';s.cap.style.height=height+'px';
  if(!s.dirty&&s.capLight===light)return;
  s.dirty=false;s.capLight=light;
  s.cap.setAttribute('viewBox','0 -'+above+' '+s.r.width+' '+height);s.capAbove=above;
  s.ice.setAttribute('d',icePath(s));s.ice.setAttribute('fill',light?'#a9d8ee':'#a3d8f6');s.ice.setAttribute('fill-opacity','.86');s.ice.setAttribute('stroke',light?'#78b1d1':'#d9f4ff');s.ice.setAttribute('stroke-width','.65');
  s.shape.setAttribute('d',path);s.grain.setAttribute('d',path);const palettes=light?[['#ffffff','#eef6fb','#c4d9e8'],['#fbfdff','#dcecf4','#a8c8dd'],['#f5fbff','#e1e9f4','#c0ccdf']]:[['#ffffff','#f0f7ff','#b3cde5'],['#f2fcff','#dceefa','#8db2cf'],['#fffdfc','#e4e6f4','#a9b5d3']];const colors=palettes[s.id%3];s.stops.forEach((stop,i)=>stop.setAttribute('stop-color',colors[i]));s.shape.setAttribute('stroke',light?'#a9c5d9':'#d5e8f5');s.shape.setAttribute('stroke-width','.55');
 }
 function refreshCardCaps(){if(!visible.length)return;const batch=slowDevice||zoom>1.05?5:12;for(let i=0;i<Math.min(batch,visible.length);i++){const s=visible[capCursor++%visible.length];renderCardCap(s,lightTheme);}if(capCursor>100000)capCursor=0;}
 function offscreenWeather(){if(stopped)return;if(scrolling||gesture||document.hidden){weatherAt=Date.now();return;}const now=Date.now(),elapsed=Math.max(0,Math.min(120,(now-weatherAt)/1000));weatherAt=now;const top=window.scrollY||0;for(const s of surfaces.values()){if(!s.el.isConnected||s.hidden)continue;const onScreen=s.docTop+ s.r.height>=top&&s.docTop<=top+h;if(onScreen&&!scrolling&&!document.hidden&&!reducedMotion)continue;const total=elapsed*Math.max(.25,s.r.width/600)*snowSpeed+(s.weatherCarry||0);const whole=Math.floor(total),n=Math.min(8,whole),weight=n?whole/n:0;s.weatherCarry=total-whole;for(let k=0;k<n;k++){const i=Math.floor(Math.random()*32);for(let d=-1;d<=1;d++){const idx=i+d;if(idx>=0&&idx<32)s.bins[idx]+=(d===0?.85:.38)*weight;}}if(n){s.dirty=true;s.relaxing=true;}smoothSnow(s);}if(!scrolling&&!document.hidden){readTheme();if(reducedMotion)refreshCardCaps();}}
 function snowmanScale(j){return Math.cbrt(1+(j.snowMass||0)/120);}
 function snowmanBase(j){return j.y-(j.ground?Math.max(0,roofDepth(j.ground,j.x-j.ground.r.left)*.62):0);}
 function snowmanBounds(j){const scale=snowmanScale(j),base=snowmanBase(j);return {left:j.x-26*scale,right:j.x+26*scale,top:base-71*scale,bottom:base};}
 function feedSnowman(j,mass){if(j.kind!=='snowman'||!(mass>0)||!Number.isFinite(mass))return;j.snowMass=(j.snowMass||0)+mass;j.emotion='happy';j.emotionUntil=j.age+1.2;if(j.age>=(j.nextGrowthReaction||0)){j.hopUntil=j.age+.55;j.nextGrowthReaction=j.age+1.4;}}
 function snowmanHit(x0,y0,x1,y1,r,maxT=1){let hit=null,best=maxT;for(const j of jobs){if(j.kind!=='snowman'||j.dead)continue;const b=snowmanBounds(j);if(Math.max(x0,x1)+r<b.left||Math.min(x0,x1)-r>b.right||Math.max(y0,y1)+r<b.top||Math.min(y0,y1)-r>b.bottom)continue;const scale=snowmanScale(j),base=b.bottom;/* Three overlapping body sections avoid catching snow in empty corners. */for(const [half,top,bottom] of [[12,0,24],[17,22,47],[23,43,71]]){let lo=0,hi=best;const ranges=[[x0,x1-x0,j.x-half*scale-r,j.x+half*scale+r],[y0,y1-y0,base-(71-top)*scale-r,base-(71-bottom)*scale+r]];for(const [origin,delta,min,max] of ranges){if(Math.abs(delta)<1e-9){if(origin<min||origin>max){lo=2;break;}}else{const a=(min-origin)/delta,c=(max-origin)/delta;lo=Math.max(lo,Math.min(a,c));hi=Math.min(hi,Math.max(a,c));}}if(lo<=hi&&lo<=best){best=lo;hit={job:j,t:lo};}}}return hit;}
 function flake(){return {x:Math.random()*w,y:-8,v:36+Math.random()*60,r:1+Math.random()*2,drift:(Math.random()-.5)*25,phase:Math.random()*6.28};}
 function snowFactor(s){return Math.max(.5,s.r.width/160);}
 function settle(s,i,amount){
  if(!(amount>0))return 0;let left=amount;
  // Deposit each flake in a rounded footprint, then spread excess over nearby bins.
  const neighbors=[0,-1,1,-2,2,-3,3].map(d=>i+d).filter(k=>k>=0&&k<32);
  const weights=neighbors.map(k=>Math.exp(-((k-i)*(k-i))/3.2)),total=weights.reduce((a,b)=>a+b,0);
  for(let n=0;n<neighbors.length;n++){const k=neighbors[n],add=amount*weights[n]/total;if(add>0){s.bins[k]+=add;left-=add;}}
  if(left>0){s.bins[i]+=left;left=0;}
  if(left<amount-.0001){s.dirty=true;s.relaxing=true;}return Math.max(0,left);
 }
 function smoothSnow(s){
  if(!s.dirty&&!s.relaxing)return;
  let changed=0;
  // Symmetric, conservative redistribution; no snow is created by smoothing.
  for(let pass=0;pass<2;pass++){for(let k=pass;k<31;k+=2){const x1=s.r.width*k/31,x2=s.r.width*(k+1)/31,delta=(visualDepth(s.bins[k])-edgeY(s,x1))-(visualDepth(s.bins[k+1])-edgeY(s,x2)),threshold=Math.max(1.3,s.r.width/31*.52);if(Math.abs(delta)<=threshold)continue;const from=delta>0?k:k+1,to=delta>0?k+1:k,move=Math.min(s.bins[from]*.32,(Math.abs(delta)-threshold)*.45);if(move<.008)continue;s.bins[from]-=move;s.bins[to]+=move;changed+=move;}}
  // Unsupported overhangs naturally shed snow. Keep mass when the visual particle pool is busy.
  if(!s.hidden){for(const [k,dir] of [[0,-1],[1,-1],[30,1],[31,1]]){const mass=s.bins[k],depth=visualDepth(mass),rim=k===0||k===31,threshold=rim?0.08:Math.max(.7,s.r.width/31*.28);if(depth>threshold){const amount=Math.min(mass,Math.max(.08,mass*(rim?.55:.24)));if(spill(s,k,amount,dir)){s.bins[k]-=amount;changed+=amount;}}}}
  s.relaxing=changed>.035;if(changed>.0001)s.dirty=true;
 }
 function deposit(p,s){
  const r=s.r,i=Math.max(0,Math.min(31,Math.round((p.x-r.left)/r.width*31)));
  const mass=p.snowMass??(p.r*p.r*.55),left=settle(s,i,mass/snowFactor(s));
  if(left<.001)return true;
  // A small residual continues falling instead of disappearing.
  p.snowMass=left*snowFactor(s);p.fromSurface=s;p.y=r.top+r.height>r.top+24?r.top+24:r.bottom+1;p.v=Math.max(95,p.v);p.drift=p.x<r.left+r.width/2?-35:35;return false;
 }
 function fallingMass(x,y,mass,drift=0,source=null,velocity=20){
  if(!(mass>0)||!Number.isFinite(mass))return false;
  // Merge only nearby falling snow, never discard mass because a visual budget is full.
  let p=null;if(particles.length>=limit+24)p=particles.find(p=>p.falling&&p.fromSurface===source&&Math.abs(p.x-x)<22&&Math.abs(p.y-y)<24&&Math.sign(p.drift)===Math.sign(drift));
  if(p){p.snowMass+=mass;p.r=Math.max(1.3,Math.min(9,Math.cbrt(p.snowMass)*1.2));return true;}
  particles.push({x,y,v:velocity,r:Math.max(1.3,Math.min(9,Math.cbrt(mass)*1.2)),drift,phase:0,snowMass:mass,fromSurface:source,falling:true});return true;
 }
 function spill(s,k,amount,dir){
  if(!(amount>0))return false;
  const r=s.r,x=dir>0?r.right+2:r.left-2,y=r.top+edgeY(s,dir>0?r.width:0)-roofDepth(s,r.width*k/31);
  return fallingMass(x,y,amount*snowFactor(s),dir*38,s,25);
 }
 function snowPuff(x,y,dx,energy){
  if(reducedMotion)return;
  const count=Math.min(slowDevice?7:13,Math.max(3,Math.round(energy/3)));
  for(let i=0;i<count&&powder.length<(slowDevice?48:96);i++){const sign=dx===0?(i%2?1:-1):Math.sign(dx);powder.push({x:x+(Math.random()-.5)*12,y:y-2-Math.random()*5,vx:sign*(35+Math.random()*Math.min(180,energy*5)),vy:-45-Math.random()*Math.min(150,energy*4),age:0,r:1+Math.random()*2.5});}
 }
 function pushSnow(s,x,dx,power=1,radial=false){
  if(!s.r.width||(!radial&&Math.abs(dx)<.3))return 0;
  const center=Math.max(0,Math.min(31,Math.round((x-s.r.left)/s.r.width*31))),dir=dx<0?-1:1,reach=Math.max(2,Math.min(9,Math.ceil((radial?48:35)/s.r.width*32))),old=Array.from(s.bins);let moved=0;
  for(let k=Math.max(0,center-reach);k<=Math.min(31,center+reach);k++){
   const weight=1-Math.abs(k-center)/(reach+1),direction=radial?(k<center?-1:k>center?1:dir):dir;
   const amount=Math.min(old[k]*Math.min(.94,weight*(radial?.92:.72)*power),s.bins[k],Math.max(1,Math.abs(dx))*power*weight*1.35);
   if(amount<.015)continue;
   const dest=k+direction*Math.max(2,Math.round((radial?4:3)*Math.min(2,power)));
   if(dest<0||dest>=32){if(!spill(s,k,amount,direction))continue;}
   else{s.bins[dest]+=amount;}
   s.bins[k]-=amount;moved+=amount;
  }
  if(moved>0){s.dirty=true;s.relaxing=true;snowPuff(x,snowTop(s,x),radial?0:dx,Math.min(40,moved+Math.abs(dx)*.35));}
  return moved;
 }
 function brushBlocked(e){return stopped||scrolling||gesture||placing||drag||held||e.isPrimary===false||Boolean(e.target?.closest?.('#nxw-yard,.nxw-launcher,.nxw-placement,input,textarea,select,[contenteditable=true]'));}
 function brushMove(e){
  if(brushBlocked(e)){pointer=null;pendingBrush=null;return;}
  if(press&&press.id===e.pointerId&&Math.hypot(e.clientX-press.x,e.clientY-press.y)>12)press.moved=true;
  if(e.pointerType==='touch')return;
  const next={x:e.clientX,y:e.clientY,id:e.pointerId};
  if(pointer&&pointer.id===next.id){const dx=next.x-pointer.x,dy=next.y-pointer.y;if(Math.hypot(dx,dy)>.5){const from=pendingBrush||{fromX:pointer.x,fromY:pointer.y};pendingBrush={fromX:from.fromX,fromY:from.fromY,x:next.x,y:next.y,dx:Math.max(-110,Math.min(110,next.x-from.fromX)),dy:Math.max(-110,Math.min(110,next.y-from.fromY)),pressed:Boolean(e.buttons)};}}
  pointer=next;if(!reducedMotion)for(const m of jobs){if(m.kind==='snowman'&&Math.hypot(m.x-next.x,m.y-35-next.y)<75&&m.age>(m.greetAfter||0)){m.greetAfter=m.age+3;m.waveUntil=m.age+1.6;m.look=next.x<m.x?-1:1;m.emotionUntil=m.age+1.6;m.emotion='happy';m.hopUntil=m.age+.65;}}if(pendingBrush)wake();
 }
 function brushDown(e){if(brushBlocked(e)||e.button!==0)return;press={id:e.pointerId,x:e.clientX,y:e.clientY,moved:false};if(e.pointerType!=='touch'){tapSnow(e.clientX,e.clientY);press=null;}}
 function brushUp(e){const p=press;press=null;if(p&&p.id===e.pointerId&&!p.moved&&!brushBlocked(e)&&Math.hypot(e.clientX-p.x,e.clientY-p.y)<14)tapSnow(e.clientX,e.clientY);clearBrush();}
 function clearBrush(){pointer=null;pendingBrush=null;press=null;}
 function nearestSnow(x,y,radius){
  let best=null,dist=Infinity;
  for(const s of visible){const r=s.r;if(x<r.left-radius||x>r.right+radius)continue;const local=Math.max(r.left,Math.min(r.right,x)),top=snowTop(s,local),bottom=r.top+edgeY(s,local-r.left);if(y<top-radius||y>bottom+radius||Math.max(...s.bins)<.05)continue;const d=Math.hypot(x-local,y-Math.max(top,Math.min(bottom,y)));if(d<dist){dist=d;best=s;}}
  return best;
 }
 function impulse(x,y,dx,dy,power,radial){
  const reach=radial?100:64,force=radial?310:180;
  for(const p of particles){const ax=p.x-x,ay=p.y-y,d=Math.hypot(ax,ay);if(d>=reach)continue;const f=(1-d/reach)*force*power;const direction=radial?(ax<0?-1:1):(dx<0?-1:1);p.kickX=Math.max(-550,Math.min(550,(p.kickX||0)+direction*f));p.kickY=Math.max(-350,Math.min(200,(p.kickY||0)+(radial?-f*.75:Math.max(-1,Math.min(1,dy/30))*f*.45)));}
  for(const b of balls){const d=Math.hypot(b.x-x,b.y-y);if(d>reach+ballRadius(b.mass))continue;const f=(1-d/(reach+ballRadius(b.mass)))*force*power;b.vx=Math.max(-550,Math.min(550,b.vx+(radial?(b.x<x?-1:1):(dx<0?-1:1))*f));if(radial&&f>60){b.ground=null;b.vy=-Math.min(200,f*.5);b.fallStart=b.y+ballRadius(b.mass);}}
 }
 function tapSnow(x,y){
  if(reducedMotion)return;
  const s=nearestSnow(x,y,46);if(s){const local=Math.max(s.r.left,Math.min(s.r.right,x));pushSnow(s,local,36,1.8,true);renderCardCap(s,lightTheme);}
  impulse(x,y,0,-1,1.3,true);snowPuff(x,y,0,28);if(touchWaves.length>=5)touchWaves.shift();touchWaves.push({x,y,age:0});
  for(const m of jobs)if(m.kind==='snowman'&&Math.hypot(m.x-x,m.y-35-y)<100){m.emotion='happy';m.emotionUntil=m.age+1.6;m.hopUntil=m.age+.65;m.waveUntil=m.age+1.6;m.look=x<m.x?-1:1;}
  wake();
 }
 function applyBrush(){
  const q=pendingBrush;pendingBrush=null;if(!q)return;
  const len=Math.hypot(q.x-q.fromX,q.y-q.fromY),steps=Math.max(1,Math.min(9,Math.ceil(len/24))),power=q.pressed?1.7:Math.min(1.45,.75+len/90),dir=Math.abs(q.dx)>.3?q.dx:(q.dy<0?-1:1)*Math.abs(q.dy);
  const changed=new Set();
  for(let i=1;i<=steps;i++){const t=i/steps,x=q.fromX+(q.x-q.fromX)*t,y=q.fromY+(q.y-q.fromY)*t,s=nearestSnow(x,y,30);if(s){const local=Math.max(s.r.left,Math.min(s.r.right,x));if(pushSnow(s,local,dir/steps,power)>0)changed.add(s);}}
  for(const s of changed)renderCardCap(s,lightTheme);
  impulse(q.x,q.y,q.dx,q.dy,power,false);
 }
 function paintTouchWaves(dt){for(let i=touchWaves.length-1;i>=0;i--){const p=touchWaves[i];p.age+=dt;if(p.age>.48){touchWaves.splice(i,1);continue;}const t=p.age/.48;ctx.globalAlpha=(1-t)*.65;ctx.strokeStyle=isLight()?'#77a8cb':'#e5f7ff';ctx.lineWidth=2*(1-t)+.4;ctx.beginPath();ctx.arc(p.x,p.y,8+t*52,0,Math.PI*2);ctx.stroke();}ctx.globalAlpha=1;}
 function surfaceAt(x,y){return visible.filter(s=>x>=s.r.left&&x<=s.r.right&&y>=s.r.top-20&&y<=s.r.bottom).sort((a,b)=>a.r.width*a.r.height-b.r.width*b.r.height)[0];}
 function capHeight(s,x){const i=Math.max(0,Math.min(31,Math.floor((x-s.r.left)/s.r.width*32)));return visualDepth(s.bins[i]||0);}
 function drawCap(s){if(s.card)return;const r=s.r;if(r.top<-25||r.top>h||r.right<0||r.left>w)return;const max=Math.max(...s.bins);if(max<.3)return;
  ctx.beginPath();ctx.moveTo(r.left+4,r.top+2);
  for(let i=0;i<32;i++){const x=r.left+4+(r.width-8)*i/31;const edge=Math.min(1,(i+1)/3,(32-i)/3);const y=r.top+edgeY(s,x-r.left)-visualDepth(s.bins[i])*edge;ctx.lineTo(x,y);}
  for(let i=31;i>=0;i--){const x=r.left+4+(r.width-8)*i/31;ctx.lineTo(x,r.top+edgeY(s,x-r.left)+1);}ctx.closePath();
  const light=isLight();const g=ctx.createLinearGradient(0,r.top-max,0,r.top+2);g.addColorStop(0,light?'#a7d1ef':'#ffffff');g.addColorStop(.65,light?'#79b3dd':'#edf6ff');g.addColorStop(1,light?'#5796c4':'#c9e3f5');ctx.fillStyle=g;ctx.fill();if(light){ctx.strokeStyle='#6ba1ca';ctx.lineWidth=.6;ctx.stroke();}
 }
 function isLight(){return lightTheme;}
 function readTheme(){const theme=document.documentElement.dataset.theme;lightTheme=theme==='light'||(theme!=='dark'&&!matchMedia('(prefers-color-scheme: dark)').matches);}
 function ballRadius(m){return 4+Math.cbrt(Math.max(0,m))*2.35;}
 function paintBall(x,y,m,angle=0){if(m<1)return;const r=ballRadius(m);if(x+r<0||x-r>w||y+r<0||y-r>h)return;const light=isLight(),g=ctx.createRadialGradient(x-r*.28,y-r*.35,1,x,y,r);g.addColorStop(0,light?'#f3faff':'#ffffff');g.addColorStop(.5,light?'#edf6fa':'#e8f3ff');g.addColorStop(1,light?'#a2bbcf':'#92b4d2');ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.translate(-x,-y);ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fillStyle=g;ctx.fill();ctx.strokeStyle=light?'#6599bd':'#c6e8ff';ctx.lineWidth=1;ctx.stroke();ctx.globalAlpha=.35;ctx.strokeStyle=light?'#498cbb':'#9bc7e4';ctx.beginPath();ctx.arc(x-r*.08,y+r*.08,r*.69,.2,2.1);ctx.stroke();ctx.restore();}
 function releaseBall(j,breakOnImpact=false){if(!(j.ballMass>=1))return;const r=ballRadius(j.ballMass);const x=Math.max(0,Math.min(w,j.x+j.dir*(26+r))),g=j.ground;const supported=!breakOnImpact&&g&&!g.hidden&&x>=g.r.left&&x<=g.r.right;balls.push({x,y:j.y-r,mass:j.ballMass,vx:j.dir*52,vy:0,spin:0,ground:supported?g:null,fallStart:j.y,breakOnImpact});j.ballMass=0;}
 function moundSize(m){return {width:Math.min(96,12+Math.sqrt(m)*2.5),height:Math.min(36,4+Math.sqrt(m)*.82)};}
 function moundX(m){return m.ground?m.ground.r.left+m.u*m.ground.r.width:m.x;}
 function moundY(m){return m.ground?m.ground.r.top:h-8;}
 function splitBall(b,ground,y){
  if(!b||b.mass<1)return;
  const r=ballRadius(b.mass),mass=b.mass,count=7;
  // Each fragment is deposited only on a supporting roof, or continues in free fall.
  let remaining=mass;
  for(let i=0;i<count;i++){
   const piece=i===count-1?remaining:mass/count;remaining-=piece;
   const offset=(i-(count-1)/2)*r*.55,x=b.x+offset;
   if(ground&&ground.el.isConnected&&!ground.hidden&&x>=ground.r.left+1&&x<=ground.r.right-1){
    const bin=Math.max(0,Math.min(31,Math.round((x-ground.r.left)/ground.r.width*31)));
    settle(ground,bin,piece/snowFactor(ground));ground.relaxing=true;
   }else{fallingMass(Math.max(0,Math.min(w,x)),y-2,piece,offset*.7,ground,Math.max(20,b.vy*.25));}
  }
  if(!reducedMotion)snowPuff(b.x,y,0,Math.min(48,Math.sqrt(mass)*2));b.mass=0;
 }
 function paintMound(m){const x=moundX(m),y=moundY(m),{width,height}=moundSize(m.mass),light=isLight();if(y<-40||y>h+40)return;const g=ctx.createLinearGradient(0,y-height,0,y);g.addColorStop(0,light?'#d9edfb':'#ffffff');g.addColorStop(.7,light?'#e1eef4':'#e7f2fa');g.addColorStop(1,light?'#b4c9d8':'#96b6ce');ctx.beginPath();ctx.moveTo(x-width/2,y);ctx.quadraticCurveTo(x-width*.28,y-height*.8,x-width*.12,y-height*.75);ctx.quadraticCurveTo(x+width*.08,y-height*1.35,x+width*.24,y-height*.65);ctx.quadraticCurveTo(x+width*.42,y-height*.36,x+width/2,y);ctx.closePath();ctx.fillStyle=g;ctx.fill();ctx.strokeStyle=light?'#719fc3':'#c3dff0';ctx.lineWidth=.6;ctx.stroke();}
 function gatherMounds(j,ground,oldX,newX){
  const front=j.dir*17,a=Math.min(oldX+front,newX+front)-9,b=Math.max(oldX+front,newX+front)+9;
  for(let i=mounds.length-1;i>=0;i--){const m=mounds[i];if(m.ground!==ground)continue;const x=moundX(m),size=moundSize(m.mass).width;if(x+size/2<a||x-size/2>b)continue;j.ballMass+=m.mass;j.mass+=m.mass/Math.max(.5,ground?ground.r.width/160:1);mounds.splice(i,1);}
 }
 function advanceBall(b,dt){
  if(b.mass<1)return;
  const r=ballRadius(b.mass),oldY=b.y,oldX=b.x;
  const ground=b.ground;if(ground&&ground.el.isConnected){const slope=(snowTop(ground,b.x+4)-snowTop(ground,b.x-4))/8;b.vx+=Math.max(-350,Math.min(350,760*slope))*dt;}b.vx*=Math.exp(-(ground?2.1:.12)*dt);b.x+=b.vx*dt;
  if(b.x<0||b.x>w){b.x=Math.max(0,Math.min(w,b.x));b.vx*=-.42;}
  b.spin+=(b.x-oldX)/r;const g=b.ground;
  if(g&&g.el.isConnected&&!g.hidden&&b.x>=g.r.left&&b.x<=g.r.right){b.y=snowTop(g,b.x)-r+Math.min(r*.32,roofDepth(g,b.x-g.r.left)*.35);const hit=snowmanHit(oldX,oldY,b.x,b.y,r);if(hit){feedSnowman(hit.job,b.mass);b.mass=0;return;}b.vy=0;b.fallStart=b.y+r;return;}
  if(g)b.fallStart=oldY+r;
  b.ground=null;b.vy=Math.min(900,b.vy+760*dt);b.y+=b.vy*dt;
  let contact=null,contactY=Infinity;for(const s of surfaces.values()){if(s.hidden||b.x<s.r.left||b.x>s.r.right)continue;const y=snowTop(s,b.x);if(y<lavaY()&&oldY+r<=y+1&&b.y+r>=y&&y<contactY){contact=s;contactY=y;}}const travel=b.y-oldY,stopY=Math.min(contactY,lavaY()),maxT=travel>0?Math.max(0,Math.min(1,(stopY-oldY-r)/travel)):1,manHit=snowmanHit(oldX,oldY,b.x,b.y,r,maxT);if(manHit){feedSnowman(manHit.job,b.mass);b.mass=0;return;}if(contact){if(b.breakOnImpact||contactY-b.fallStart>=BREAK_DROP||b.vy>370){splitBall(b,contact,contactY);return;}b.y=contactY-r+Math.min(r*.32,roofDepth(contact,b.x-contact.r.left)*.35);b.vy=0;b.ground=contact;b.fallStart=contactY;return;}
  if(b.y+r>=lavaY()){steamAt(b.x,b.mass);b.mass=0;}
 }
 const tractorColors=[['#e2aa37','#f3c657','#f8cb65','#a57725'],['#cb4943','#f07965','#fa987d','#923531'],['#397cb5','#68a9e0','#87c5ef','#285c89'],['#36875b','#6ab887','#91d29f','#256242'],['#8a64b7','#b79bde','#ccb5ee','#60458b'],['#e77d31','#ffac64','#ffd099','#a75622']];
 function tractorArt(j){const p=tractorColors[j.colorIndex%tractorColors.length];return tractor.replace('#e2aa37',p[0]).replace('#f3c657',p[1]).replace('#f8cb65',p[2]).replace('#a57725',p[3]);}
 function emitExhaust(j){if(reducedMotion||held?.job===j||(!j.ground&&!j.flight)||speed===0||j.age<(j.nextSmoke||0))return;const struggling=j.resistance>0.15;j.nextSmoke=j.age+(struggling?.10:.24);if(exhaust.length>=(slowDevice?44:90))return;exhaust.push({x:j.x+j.dir*14,y:j.y-36,vx:-j.dir*(10+Math.random()*12),vy:15+Math.random()*12,age:0,life:struggling?1.25:.85,r:struggling?3.5:2.2});}
 function paintExhaust(dt){for(let i=exhaust.length-1;i>=0;i--){const p=exhaust[i];p.age+=dt;if(p.age>=p.life){exhaust.splice(i,1);continue;}p.x+=p.vx*dt;p.y-=p.vy*dt;const q=p.age/p.life;ctx.globalAlpha=(1-q)*.45;ctx.fillStyle=isLight()?'#6c7782':'#c5ccd5';ctx.beginPath();ctx.arc(p.x,p.y,p.r+q*8,0,Math.PI*2);ctx.fill();}ctx.globalAlpha=1;}
 function drawTractor(job){
  if(!job.el){job.el=make('div','nxw-placed-tractor',parent);job.el.setAttribute('aria-hidden','true');job.el.innerHTML=tractorArt(job);job.backWheel=job.el.querySelector('.nxw-wheel-back');job.frontWheel=job.el.querySelector('.nxw-wheel-front');bindPlaced(job);}
  const hidden=job.y<-70||job.y>h+70||job.x<-90||job.x>w+90;
  if(hidden!==job.drawHidden){job.drawHidden=hidden;job.el.style.visibility=hidden?'hidden':'visible';}
  if(hidden)return;
  if(job.ballMass>=1){const r=ballRadius(job.ballMass);paintBall(job.x+job.dir*(26+r),job.y-r,job.ballMass,job.ballSpin||0);}
  const x=Math.round(job.x*10)/10,y=Math.round(job.y*10)/10;
  if(x!==job.drawX||y!==job.drawY||job.dir!==job.drawDir){job.el.style.transform='translate3d('+x+'px,'+y+'px,0) translate(-50%,-94%) scaleX('+job.dir+')';job.drawX=x;job.drawY=y;job.drawDir=job.dir;}
  const flying=Boolean(job.flight),rolling=Boolean(job.ground&&speed>0&&!flying&&held?.job!==job);const struggling=rolling&&job.resistance>.15;if(struggling!==job.drawStruggle){job.drawStruggle=struggling;job.el.classList.toggle('nxw-struggling',struggling);}if(!reducedMotion&&job.drawWheel!==job.wheelAngle){const angle=job.wheelAngle||0;job.backWheel?.setAttribute('transform','rotate('+(angle%360)+')');job.frontWheel?.setAttribute('transform','rotate('+((angle*15/11)%360)+')');job.drawWheel=job.wheelAngle;}emitExhaust(job);
  if(flying!==job.drawFlight){job.el.classList.toggle('nxw-flying',flying);job.drawFlight=flying;}if(rolling!==job.drawRolling){job.el.classList.toggle('nxw-rolling',rolling);job.drawRolling=rolling;}
 }
 function place(x,y,dir,kind='tractor'){
  if(!Number.isFinite(x)||!Number.isFinite(y))return;
  scan();
  const j={kind,x:Math.max(18,Math.min(w-18,x)),y:Math.max(0,Math.min(h-8,y)),dir:dir===-1?-1:1,vx:0,vy:0,ground:null,onFloor:false,age:0,mass:0,ballMass:0,ballSpin:0,flight:null,colorIndex:kind==='tractor'?tractorSerial++%6:0,wheelAngle:0,resistance:0,snowMass:0};
  // A drop just above the roof rests on it; otherwise gravity handles landing.
  for(const s of visible){const r=s.r;if(j.x>=r.left&&j.x<=r.right&&j.y>=r.top-7&&j.y<=r.top+7){j.y=r.top;j.ground=s;break;}}
  jobs.push(j);if(reducedMotion&&!frame){last=0;frame=requestAnimationFrame(run);}return j;
 }
 function retire(j){if(j&&j.kind==='tractor'){j.el?.remove();releaseBall(j);onCollect(Math.max(0,Math.round(j.mass/14)));}}
 function snowResistance(j,s){const front=j.x+j.dir*26,r=s.r;if(front<r.left||front>r.right)return 0;const i=Math.max(0,Math.min(31,Math.round((front-r.left)/r.width*31)));let depth=0;for(let k=Math.max(0,i-1);k<=Math.min(31,i+1);k++)depth=Math.max(depth,visualDepth(s.bins[k]));return Math.max(0,Math.min(1,(depth-13)/32));}
 function scrape(j,s,oldX,newX){
  gatherMounds(j,s,oldX,newX);
  const r=s.r,front=j.dir*17,a=Math.min(oldX+front,newX+front)-8,b=Math.max(oldX+front,newX+front)+8;
  if(b<r.left||a>r.right)return;
  const lo=Math.max(0,Math.min(31,Math.floor((a-r.left)/r.width*32))),hi=Math.max(0,Math.min(31,Math.floor((b-r.left)/r.width*32)));
  for(let k=lo;k<=hi;k++){
   const available=s.bins[k],amount=Math.min(available,Math.max(1.2,available*(j.resistance>.15?.08:.42)));j.mass+=amount;j.ballMass+=amount*Math.max(.5,s.r.width/160);s.bins[k]-=amount;if(amount>0)s.dirty=true;
   if(!reducedMotion&&amount>.25&&powder.length<100)powder.push({x:r.left+r.width*(k+.5)/32,y:r.top-5,vx:j.dir*(20+Math.random()*45),vy:-35-Math.random()*35,age:0});
  }
 }
 function beginFlight(j,s){
  if(speed===0)return false;const dir=j.dir,r=s.r;
  const candidates=visible.filter(q=>q!==s&&Math.abs(q.r.top-r.top)<=MAX_JET_RISE&&q.r.width>=45&&(dir===1?q.r.left>=r.right-2:q.r.right<=r.left+2)).sort((a,b)=>dir===1?a.r.left-b.r.left:b.r.right-a.r.right);
  const next=candidates[0];if(!next)return false;
  const gap=Math.max(0,dir===1?next.r.left-r.right:r.left-next.r.right);
  if(gap>MAX_JET_GAP)return false;
  const tx=dir===1?next.r.left+Math.min(24,next.r.width*.25):next.r.right-Math.min(24,next.r.width*.25);
  if(tx<18||tx>w-18)return false;
  // Retain the snowball for short flights; it will be released only when falling.
  j.flight={fromX:j.x,fromY:j.y,to:next,t:0,duration:Math.max(.42,Math.min(1.05,Math.abs(tx-j.x)/115))};j.ground=null;j.vy=0;return true;
 }
 function advanceFlight(j,dt){const f=j.flight;if(!f)return false;const r=f.to.r;if(!f.to.el.isConnected||f.to.hidden){j.flight=null;j.vy=0;return false;}f.t=Math.min(1,f.t+dt/f.duration);const t=f.t,tx=j.dir===1?r.left+Math.min(24,r.width*.25):r.right-Math.min(24,r.width*.25),ease=t*t*(3-2*t);j.x=f.fromX+(tx-f.fromX)*ease;j.y=f.fromY+(r.top-f.fromY)*ease-(reducedMotion?0:Math.sin(Math.PI*t)*Math.max(28,Math.min(68,Math.abs(tx-f.fromX)*.55)));if(t>=1){j.flight=null;j.ground=f.to;j.y=r.top;j.vy=0;}return true;}
 function setSpeed(v){const n=Number(v);if(Number.isFinite(n)&&n>=0)speed=n;return speed;}
 function clearSnowmen(){for(let i=jobs.length-1;i>=0;i--)if(jobs[i].kind==='snowman'){jobs[i].el?.remove();jobs.splice(i,1);}}
 function meetSnowman(j){if(j.y<-120||j.y>h+120||j.kind!=='tractor'||j.flight||(!j.ground&&!j.onFloor))return;for(const m of jobs){if(m===held?.job||m.kind!=='snowman'||m.ground!==j.ground||m.onFloor!==j.onFloor||Math.abs(m.y-j.y)>18)continue;const dx=m.x-j.x;const width=26*snowmanScale(m);if(Math.abs(dx)>70+width)continue;m.waveUntil=m.age+1.3;m.look=j.x<m.x?-1:1;if(m.emotion!=='shock'||m.age>=m.emotionUntil){m.emotion='happy';m.emotionUntil=m.age+1.3;}if(dx*j.dir>0&&Math.abs(dx)<17+width&&j.age>=(j.turnAfter||0)){j.dir*=-1;j.turnAfter=j.age+.55;m.hopUntil=m.age+.65;m.emotion='shock';m.emotionUntil=m.age+.85;break;}}}
 function advance(j,dt){
  if(held?.job===j)return;
  j.age+=dt;meetSnowman(j);
  if(j.flight&&advanceFlight(j,dt))return;
  const moving=j.kind==='tractor',floor=lavaY()-(moving?0:4),lo=18,hi=Math.max(lo,w-18),span=hi-lo;
  const clip=x=>Math.max(lo,Math.min(hi,x));
  const rate=base=>Math.min(Number.MAX_VALUE,base*speed);
  function reflect(x,dir,distance){
   if(!span||!distance)return {x:clip(x),dir};
   const u=dir===1?clip(x)-lo:2*span-(clip(x)-lo);
   const p=(u+distance%(2*span))%(2*span);
   return p<span?{x:lo+p,dir:1}:{x:hi-(p-span),dir:-1};
  }
  if(j.onFloor){j.y=floor;j.vy=0;if(moving)explodeTractor(j);return;}
  let departed=null,remaining=dt;
  if(j.ground){
   const s=j.ground,r=s.r;
   if(!s.el.isConnected||s.hidden||j.x<r.left-(moving?11:1)||j.x>r.right+(moving?11:1)||Math.abs(j.y-r.top)>24){departed=s;j.ground=null;j.vy=0;j.vx=moving?j.dir*rate(75):0;}
   else{
    j.y=r.top;if(r.bottom<-100||r.top>h+100){j.vx=0;return;}j.resistance=moving?snowResistance(j,s):0;const traction=1-.88*j.resistance;j.vx=moving?j.dir*rate(105)*traction:0;
    const v=Math.abs(j.vx);if(moving&&v>0&&!reducedMotion){j.wheelAngle=((j.wheelAngle||0)+Math.min(1400,rate(105)*6*(1+j.resistance*1.7))*dt)%3960;}
    if(!moving||!v)return;
    const wheel=10,left=Math.max(lo,r.left-wheel),right=Math.min(hi,r.right+wheel);
    if(left<=lo&&right>=hi){
     const dist=v*dt,old=j.x,dir=j.dir,q=reflect(old,dir,dist),edge=dir===1?hi:lo;
     if(dist>=span*2){scrape(j,s,lo,hi);j.dir=-dir;scrape(j,s,hi,lo);}
     else if(dist>=Math.abs(edge-old)){scrape(j,s,old,edge);j.dir=q.dir;scrape(j,s,edge,q.x);}
     else scrape(j,s,old,q.x);
     if(q.dir!==dir)releaseBall(j);j.ballSpin+=(q.x-old)/Math.max(1,ballRadius(j.ballMass));j.x=q.x;j.dir=q.dir;remaining=0;
    }else{
     // At most one wall reflection before leaving a finite platform.
     for(let k=0;k<2&&remaining>0;k++){
      const edge=j.dir===1?right:left,old=j.x,d=Math.max(0,Math.abs(edge-old)),t=d/v;
      if(t>remaining){j.x=clip(old+j.dir*v*remaining);scrape(j,s,old,j.x);j.ballSpin+=(j.x-old)/Math.max(1,ballRadius(j.ballMass));remaining=0;break;}
      j.x=edge;scrape(j,s,old,edge);remaining=Math.max(0,remaining-t);
      if((j.dir===1&&edge===hi)||(j.dir===-1&&edge===lo)){releaseBall(j);j.dir*=-1;continue;}
      if(beginFlight(j,s))return;releaseBall(j,true);
      departed=s;j.ground=null;j.vy=0;j.vx=j.dir*rate(75);break;
     }
    }
    if(j.ground){if(j.mass>=14){const n=Math.floor(j.mass/14);j.mass-=n*14;onCollect(n);}return;}
   }
  }
  const oldX=j.x,oldY=j.y;
  if(moving&&j.vx!==0)j.vx=j.dir*Math.min(180,rate(75));
  const air=t=>reflect(oldX,j.dir,Math.abs(j.vx)*t);
  const dest=air(remaining);j.x=dest.x;
  j.vy=Math.min(900,j.vy+760*remaining);j.y+=j.vy*remaining;
  if(j.y>=oldY){
   let best=null,impact=Infinity,impactState=dest;
   for(const s of surfaces.values()){if(s===departed||s.hidden||!s.el.isConnected)continue;const r=s.r;if(r.top>=lavaY()||oldY>r.top+1||j.y<r.top)continue;const t=Math.max(0,Math.min(1,(r.top-oldY)/Math.max(.001,j.y-oldY)));const q=air(remaining*t);if(q.x<r.left-(moving?8:0)||q.x>r.right+(moving?8:0))continue;if(t<impact){impact=t;impactState=q;best=s;}}
   if(best){const impactSpeed=j.vy;j.y=best.r.top;j.x=impactState.x;j.dir=impactState.dir;j.vy=0;j.ground=best;if(moving)scrape(j,best,j.x,j.x);else if(impactSpeed>90){j.landUntil=j.age+.38;j.emotion='happy';j.emotionUntil=j.age+1.1;}return;}
  }
  j.dir=dest.dir;
  if(j.y>=floor){j.y=floor;j.vy=0;j.ground=null;j.onFloor=true;if(moving)explodeTractor(j);}
 }
 function renderSnowman(j){
  if(!j.el){j.el=document.createElement('div');j.el.className='nxw-placed-snowman';j.el.innerHTML=snowman;j.el.setAttribute('aria-hidden','true');parent.appendChild(j.el);bindPlaced(j);}
  const scale=snowmanScale(j),sy=Math.round(snowmanBase(j)*10)/10,sx=Math.round(j.x*10)/10;if(j.drawScale!==scale){j.drawScale=scale;j.el.style.width=(52*scale)+'px';j.el.style.height=(71*scale)+'px';}if(sx!==j.drawX){j.drawX=sx;j.el.style.left=sx+'px';}if(sy!==j.drawY){j.drawY=sy;j.el.style.top=sy+'px';}if(!j.animationSeed){j.animationSeed=true;j.el.style.setProperty('--nxw-man-delay',-(j.x%47)/10+'s');}
  const reacting=j.age<(j.waveUntil||0);if(reacting!==j.waving){j.waving=reacting;j.el.classList.toggle('nxw-wave',reacting);}
  const hopping=j.age<(j.hopUntil||0);if(hopping!==j.hopping){j.hopping=hopping;j.el.classList.toggle('nxw-hop',hopping);}
  const mood=j.age<(j.emotionUntil||0)?j.emotion:'idle';if(mood!==j.drawMood){j.drawMood=mood;j.el.dataset.mood=mood;}if(j.look!==j.drawLook){j.drawLook=j.look;j.el.style.setProperty('--nxw-look',(j.look||0)+'px');}const landed=j.age<(j.landUntil||0);if(landed!==j.landing){j.landing=landed;j.el.classList.toggle('nxw-land',landed);}const bounds=snowmanBounds(j),hidden=bounds.bottom<-80||bounds.top>h+12||bounds.right<0||bounds.left>w;if(hidden!==j.drawHidden){j.drawHidden=hidden;j.el.style.visibility=hidden?'hidden':'visible';}
 }
 function bindPlaced(j){
  const el=j.el;el.title=j.kind==='tractor'?'Перетащите трактор':'Перетащите снеговика';
  el.addEventListener('pointerdown',e=>{if(stopped||scrolling||gesture||placing||drag||held||e.isPrimary===false||e.button!==0)return;syncScrollCoordinates();const lift=j.kind==='snowman'&&j.ground?Math.max(0,roofDepth(j.ground,j.x-j.ground.r.left)*.62):0;held={job:j,id:e.pointerId,offsetX:j.x-e.clientX,offsetY:j.y-lift-e.clientY,lastX:e.clientX};j.y-=lift;j.ground=null;j.flight=null;j.onFloor=false;j.vx=0;j.vy=0;el.classList.add('nxw-held');clearBrush();try{el.setPointerCapture(e.pointerId);}catch{}e.preventDefault();e.stopPropagation();wake();});
  el.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();});
  el.addEventListener('lostpointercapture',e=>{if(held?.id===e.pointerId&&held.job===j)finishHeld();});
 }
 function moveHeld(e){if(!held||held.id!==e.pointerId)return;const j=held.job;j.x=Math.max(18,Math.min(w-18,e.clientX+held.offsetX));j.y=Math.max(0,Math.min(h-1,e.clientY+held.offsetY));if(j.kind==='tractor'&&Math.abs(e.clientX-held.lastX)>5){j.dir=e.clientX<held.lastX?-1:1;held.lastX=e.clientX;}if(e.cancelable)e.preventDefault();wake();}
 function finishHeld(e){if(!held||(e&&e.pointerId!==held.id))return;const current=held,j=current.job;held=null;j.el?.classList.remove('nxw-held');try{if(j.el?.hasPointerCapture(current.id))j.el.releasePointerCapture(current.id);}catch{}j.vx=0;j.vy=0;j.ground=null;j.flight=null;j.onFloor=false;if(!stopped){for(const s of visible){const r=s.r;if(j.x>=r.left&&j.x<=r.right&&Math.abs(j.y-r.top)<=12){j.y=r.top;j.ground=s;break;}}wake();}}
 function finishHeldOnBlur(){finishHeld();}
 function releaseHeld(e){if(!held||held.id!==e.pointerId)return;moveHeld(e);finishHeld(e);}
 function closePlacement(){placing=false;drag=null;if(targets){targets.remove();targets=null;}if(ghost){ghost.remove();ghost=null;}if(modeButton)modeButton.setAttribute('aria-pressed','false');}
 function createGhost(kind){if(!ghost){ghost=document.createElement('div');ghost.className='nxw-ghost'+(kind==='snowman'?' nxw-ghost-man':'');ghost.innerHTML=kind==='snowman'?snowman:tractor;parent.appendChild(ghost);}}
 function moveGhost(x,y,kind){createGhost(kind);ghost.style.left=x+'px';ghost.style.top=y+'px';ghost.style.transform='translate(-50%,-96%) scaleX('+(kind==='tractor'?facing:1)+')';}
 function turn(dx){if(Math.abs(dx)>=5)facing=dx<0?-1:1;}
 function choose(b,kind='tractor',done){
  if(placing){const same=modeButton===b;closePlacement();if(same)return;}modeButton=b;placing=true;b.setAttribute('aria-pressed','true');
  targets=document.createElement('div');targets.className='nxw-placement nxw-free-placement';targets.setAttribute('role','presentation');targets.setAttribute('aria-label','Поставьте объект в любой точке экрана');
  parent.appendChild(targets);let px=null,down=null;
  targets.addEventListener('pointermove',e=>{if(kind==='tractor'&&px!==null&&Math.abs(e.clientX-px)>=5){turn(e.clientX-px);px=e.clientX;}else if(px===null)px=e.clientX;moveGhost(e.clientX,e.clientY,kind);});
  targets.addEventListener('pointerdown',e=>{if(e.button!==0||e.isPrimary===false)return;down={id:e.pointerId,x:e.clientX,y:e.clientY};px=e.clientX;moveGhost(px,e.clientY,kind);if(e.pointerType!=='touch'){try{targets.setPointerCapture(e.pointerId);}catch{}e.preventDefault();}});
  targets.addEventListener('pointerup',e=>{if(!down||down.id!==e.pointerId)return;if(e.pointerType==='touch'&&Math.hypot(e.clientX-down.x,e.clientY-down.y)>14){closePlacement();return;}const j=place(e.clientX,e.clientY,facing,kind);closePlacement();if(j&&done)done();e.preventDefault();});
  targets.addEventListener('pointercancel',closePlacement);
 }
 function bindObject(b,kind,done){
  b.setAttribute('aria-pressed','false');b.setAttribute('aria-label',kind==='tractor'?'Перетащите трактор куда угодно, поверните движением пальца':'Перетащите снеговика на сайт');let down=null,moved=false,px=0,used=false;
  const finish=()=>{if(done)done();};
  b.addEventListener('pointerdown',e=>{if(used||e.button!==0)return;down={id:e.pointerId,x:e.clientX,y:e.clientY};px=e.clientX;moved=false;try{b.setPointerCapture(e.pointerId);}catch{}});
  b.addEventListener('pointermove',e=>{if(!down||e.pointerId!==down.id)return;if(!moved&&Math.hypot(e.clientX-down.x,e.clientY-down.y)<8)return;if(!moved){moved=true;closePlacement();drag=true;modeButton=b;b.setAttribute('aria-pressed','true');}if(kind==='tractor'&&Math.abs(e.clientX-px)>=5){turn(e.clientX-px);px=e.clientX;}moveGhost(e.clientX,e.clientY,kind);e.preventDefault();});
  b.addEventListener('pointerup',e=>{if(!down||e.pointerId!==down.id)return;down=null;if(moved){const j=place(e.clientX,e.clientY,facing,kind);closePlacement();if(j)finish();e.preventDefault();}});
  b.addEventListener('pointercancel',()=>{down=null;closePlacement();});
  b.addEventListener('click',e=>{if(used||moved){moved=false;e.preventDefault();return;}choose(b,kind,finish);});
 }
 function bindTractor(b){tractorButton=b;b.innerHTML=tractor+'<span>Трактор</span>';bindObject(b,'tractor');}
 function bindSnowman(b,done){b.innerHTML=snowman+'<span>Снеговик</span>';bindObject(b,'snowman',done);}
 function key(e){if(e.key==='Escape'){finishHeld();closePlacement();}}
 function syncScrollCoordinates(){const sx=window.scrollX||0,sy=window.scrollY||0,dx=sx-scrollLeft,dy=sy-scrollTop;if(!dx&&!dy)return;for(const j of jobs){if(held?.job===j)continue;j.x-=dx;j.y-=dy;if(j.flight){j.flight.fromX-=dx;j.flight.fromY-=dy;}}for(const b of balls){b.x-=dx;b.y-=dy;}for(const list of [steam,bursts,debris,powder,touchWaves,exhaust])for(const p of list){p.x-=dx;p.y-=dy;}for(const p of particles)if(p.falling){p.x-=dx;p.y-=dy;}lavaTop-=dy;lava.style.top=lavaTop+'px';lava.style.visibility=lavaTop<h&&lavaTop+(w<760?11:16)>0?'visible':'hidden';visible=[];for(const s of surfaces.values()){if(s.hidden)continue;const r=s.r;s.r={left:r.left-dx,right:r.right-dx,top:r.top-dy,bottom:r.bottom-dy,width:r.width,height:r.height};if(s.r.bottom>=-50&&s.r.top<=h+60)visible.push(s);}visible.sort((a,b)=>a.r.top-b.r.top);scrollLeft=sx;scrollTop=sy;}
 function normalScroll(){if(stopped)return;if(placing&&!drag)closePlacement();clearBrush();wake();}
 function viewportScroll(){if(Math.abs((window.visualViewport?.scale||1)-zoom)>.025||gesture||layoutPending)handleResize();else normalScroll();}
 function run(now){frame=0;if(stopped||scrolling||gesture||document.hidden)return;const workStart=performance.now();if(now-paintAt<frameStep-2){frame=requestAnimationFrame(run);return;}paintAt=now;const dt=Math.min(.065,last?Math.max(0,(now-last)/1000):.016);last=now;syncScrollCoordinates();if(now-scanAt>(slowDevice||zoom>1.05?850:480)){scan();readTheme();scanAt=now;}applyBrush();if(now-smoothAt>120){for(const s of visible)smoothSnow(s);smoothAt=now;}ctx.clearRect(0,0,w,h);
  if(!reducedMotion)spawn+=dt*(zoom>1.05||slowDevice?9:mobile?12:19)*snowSpeed;let fresh=0;for(const p of particles)if(!p.falling)fresh++;const wanted=Math.floor(spawn),batch=Math.max(0,Math.min(wanted,limit-fresh,Math.max(0,limit+48-particles.length),slowDevice?8:16));if(batch>0){const weight=wanted/batch;for(let i=0;i<batch;i++){const p=flake();p.snowMass=p.r*p.r*.55*weight;particles.push(p);}spawn-=wanted;}
  ctx.globalAlpha=.82;ctx.fillStyle=isLight()?'#609fce':'#f7fcff';ctx.beginPath();
  for(let i=particles.length-1;i>=0;i--){const p=particles[i],old=p.y,oldX=p.x;if(p.falling)p.v=Math.min(480,p.v+290*dt);p.kickX=(p.kickX||0)*Math.exp(-3.2*dt);p.kickY=(p.kickY||0)*Math.exp(-3.8*dt);const step=(p.v*dt)*(p.falling?1:snowSpeed)+p.kickY*dt;p.y+=Math.min(step,Math.max(h+40,lavaY()-p.y+40));p.x+=(p.drift+Math.sin(now*.001+p.phase)*10+p.kickX)*dt;let hit=false;
   let contact=null,contactY=Infinity;for(const s of (p.falling||p.y>h+24?surfaces.values():visible)){const r=s.r;if(s.hidden||s===p.fromSurface||p.x<r.left+1||p.x>r.right-1)continue;const top=snowTop(s,p.x);if(old+p.r<=top&&p.y+p.r>=top&&top<lavaY()&&top<contactY){contact=s;contactY=top;}}const travel=p.y-old,stopY=Math.min(contactY,lavaY()),maxT=travel>0?Math.max(0,Math.min(1,(stopY-old-p.r)/travel)):1,manHit=snowmanHit(oldX,old,p.x,p.y,p.r,maxT);if(manHit){feedSnowman(manHit.job,p.snowMass??(p.r*p.r*.55));hit=true;}else if(contact)hit=deposit(p,contact);
   if(!hit&&p.y+p.r>=lavaY()){steamAt(p.x,p.snowMass??(p.r*p.r*.55));hit=true;}
   if(!hit&&!p.falling&&p.y>h+24){p.falling=true;p.snowMass=p.snowMass??(p.r*p.r*.55);p.v=Math.max(45,p.v);}if(p.falling&&!hit&&(p.x<0||p.x>w)){p.x=Math.max(0,Math.min(w,p.x));p.drift*=-.3;}
   if(hit||(!p.falling&&(p.x<-10||p.x>w+10))){particles.splice(i,1);continue;}
   if(p.y>=-12&&p.y<=h+12){ctx.moveTo(p.x+p.r,p.y);ctx.arc(p.x,p.y,p.r,0,Math.PI*2);}
  }
  ctx.fill();ctx.globalAlpha=1;
  for(let i=jobs.length-1;i>=0;i--){const j=jobs[i];advance(j,dt);if(held?.job!==j&&j.kind==='tractor'&&j.y>=lavaY())explodeTractor(j);if(j.dead){j.el?.remove();jobs.splice(i,1);}}for(let i=balls.length-1;i>=0;i--){advanceBall(balls[i],dt);if(balls[i].mass<1)balls.splice(i,1);}for(let i=mounds.length-1;i>=0;i--){const m=mounds[i],s=m.ground,x=moundX(m),y=moundY(m);if(s&&s.el.isConnected&&!s.hidden&&x>=s.r.left&&x<=s.r.right){settle(s,Math.max(0,Math.min(31,Math.round((x-s.r.left)/s.r.width*31))),m.mass/snowFactor(s));}else fallingMass(x,y,m.mass,0,s);mounds.splice(i,1);}

  if(now-domAt>(slowDevice||zoom>1.05?220:140)){refreshCardCaps();domAt=now;}for(const s of visible)drawCap(s);for(const b of balls)paintBall(b.x,b.y,b.mass,b.spin);for(const j of jobs){const bounds=j.kind==='snowman'?snowmanBounds(j):null;if(bounds?(bounds.bottom<-100||bounds.top>h+100||bounds.right<-100||bounds.left>w+100):(j.y<-100||j.y>h+100||j.x<-100||j.x>w+100)){if(j.el){j.el.remove();j.el=null;j.backWheel=j.frontWheel=null;j.drawX=j.drawY=j.drawHidden=j.drawMood=j.drawLook=j.drawDir=j.drawFlight=j.drawRolling=j.drawStruggle=j.drawWheel=j.drawScale=j.animationSeed=j.waving=j.hopping=j.landing=undefined;}continue;}if(j.kind==='snowman')renderSnowman(j);else drawTractor(j);}
  for(let i=powder.length-1;i>=0;i--){const p=powder[i];p.age+=dt;if(p.age>.7){powder.splice(i,1);continue;}p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=95*dt;if(p.y>=lavaY()){powder.splice(i,1);continue;}ctx.globalAlpha=1-p.age/.7;ctx.fillStyle=isLight()?'#609fce':'#fff';ctx.beginPath();ctx.arc(p.x,p.y,p.r||2,0,Math.PI*2);ctx.fill();}
  paintSteam(dt);paintExplosions(dt);paintTouchWaves(dt);paintExhaust(dt);paintEruption();ctx.globalAlpha=1;drawCost=drawCost*.9+(performance.now()-workStart)*.1;if(drawCost>19){frameStep=Math.min(1000/18,frameStep+2);}else if(drawCost<8){frameStep=Math.max(1000/(zoom>1.05||slowDevice?24:30),frameStep-.3);}frame=reducedMotion&&!jobs.length&&!balls.length&&!steam.length&&!particles.length&&!eruptionUntil?0:requestAnimationFrame(run);
 }
 function wake(){if(!stopped&&!scrolling&&!gesture&&!document.hidden&&!frame){last=0;paintAt=-Infinity;frame=requestAnimationFrame(run);}}
 function resumeScroll(){scrollTimer=0;if(stopped||gesture)return;if(layoutPending){syncScrollCoordinates();resize();scan();layoutPending=false;}else syncLava();weatherAt=Date.now();scrolling=false;parent.classList.remove('nxw-scrolling','nxw-viewport-changing');capPortal.classList.remove('nxw-viewport-changing');scanAt=-Infinity;wake();}
 function pauseScroll(){
  if(stopped)return;
  clearBrush();if(!scrolling){scrolling=true;parent.classList.add('nxw-scrolling');if(frame){cancelAnimationFrame(frame);frame=0;}}
  clearTimeout(scrollTimer);scrollTimer=setTimeout(resumeScroll,layoutPending?280:140);
 }
 function handleResize(){if(stopped)return;finishHeld();layoutPending=true;parent.classList.add('nxw-viewport-changing');capPortal.classList.add('nxw-viewport-changing');pauseScroll();}
 function gestureStart(){gesture=true;handleResize();}
 function gestureEnd(){gesture=false;handleResize();}
 function touchStart(e){if(e.touches?.length>1)gestureStart();}
 function touchEnd(e){if(gesture&&e.touches?.length<2)gestureEnd();}
 function visibility(){if(document.hidden){if(frame)cancelAnimationFrame(frame);frame=0;}else{gesture=false;handleResize();}}
 resize();readTheme();scan();weatherTimer=setInterval(offscreenWeather,1500);window.addEventListener('resize',handleResize,{passive:true});window.addEventListener('orientationchange',handleResize,{passive:true});window.addEventListener('gesturestart',gestureStart,{passive:true});window.addEventListener('gestureend',gestureEnd,{passive:true});window.addEventListener('touchstart',touchStart,{passive:true});window.addEventListener('touchend',touchEnd,{passive:true});window.addEventListener('touchcancel',touchEnd,{passive:true});window.addEventListener('scroll',normalScroll,{passive:true});window.visualViewport?.addEventListener('scroll',viewportScroll,{passive:true});window.visualViewport?.addEventListener('resize',handleResize,{passive:true});document.addEventListener('visibilitychange',visibility);document.addEventListener('keydown',key);window.addEventListener('pointermove',moveHeld,{passive:false});window.addEventListener('pointerup',releaseHeld);window.addEventListener('pointercancel',finishHeld);window.addEventListener('blur',finishHeldOnBlur);window.addEventListener('pointermove',brushMove,{passive:true});window.addEventListener('pointerdown',brushDown,{passive:true});window.addEventListener('pointerup',brushUp,{passive:true});window.addEventListener('pointercancel',clearBrush,{passive:true});window.addEventListener('blur',clearBrush);
 if(!reducedMotion)frame=requestAnimationFrame(run);else{staticTimer=setInterval(()=>{if(document.hidden||scrolling||gesture)return;scan();readTheme();if(!jobs.length)ctx.clearRect(0,0,w,h);for(const s of visible){if(!jobs.length)drawCap(s);}refreshCardCaps();},1800);}
 return {bindTractor,bindSnowman,setSpeed,setSnowSpeed,bindLavaMeter,clearSnowmen,choose,cancel:closePlacement,stop(){stopped=true;clearTimeout(eruptionTimer);setLavaTheme(false);heat.remove();finishHeld();cancelAnimationFrame(frame);clearInterval(staticTimer);clearInterval(weatherTimer);clearTimeout(scrollTimer);window.removeEventListener('resize',handleResize);window.removeEventListener('orientationchange',handleResize);window.removeEventListener('gesturestart',gestureStart);window.removeEventListener('gestureend',gestureEnd);window.removeEventListener('touchstart',touchStart);window.removeEventListener('touchend',touchEnd);window.removeEventListener('touchcancel',touchEnd);window.removeEventListener('scroll',normalScroll);window.visualViewport?.removeEventListener('scroll',viewportScroll);window.visualViewport?.removeEventListener('resize',handleResize);document.removeEventListener('visibilitychange',visibility);document.removeEventListener('keydown',key);window.removeEventListener('pointermove',moveHeld);window.removeEventListener('pointerup',releaseHeld);window.removeEventListener('pointercancel',finishHeld);window.removeEventListener('blur',finishHeldOnBlur);window.removeEventListener('pointermove',brushMove);window.removeEventListener('pointerdown',brushDown);window.removeEventListener('pointerup',brushUp);window.removeEventListener('pointercancel',clearBrush);window.removeEventListener('blur',clearBrush);closePlacement();cv.remove();for(const s of surfaces.values())removeCap(s);capPortal.remove();surfaces.clear();balls.length=0;mounds.length=0;steam.length=0;bursts.length=0;debris.length=0;touchWaves.length=0;exhaust.length=0;}};
}
let physics=null;


let winterAudio=null,musicEnabled=true,musicRunning=false;try{musicEnabled=sessionStorage.getItem('nx-winter-music')!=='off';}catch{}
const trackSource='https://nexora-lobby.onrender.com/nexora-winter.js?track=1';
function unlockMusic(){try{if(!winterAudio){winterAudio=new Audio(trackSource);winterAudio.preload='auto';winterAudio.loop=true;winterAudio.volume=.30;winterAudio.addEventListener('error',()=>{musicRunning=false;const el=panel?.querySelector('.nxw-music');if(el)el.textContent='♪ Музыка: повторить';});}return true;}catch{return false;}}
function playMusic(gesture=false){if(!musicEnabled||document.hidden||(!layer&&!gesture)||!unlockMusic())return;winterAudio.play().then(()=>{musicRunning=true;const el=panel?.querySelector('.nxw-music');if(el)el.textContent='♪ Музыка: вкл.';}).catch(()=>{musicRunning=false;const el=panel?.querySelector('.nxw-music');if(el)el.textContent='♪ Нажмите для музыки';});}
function stopMusic(){musicRunning=false;if(winterAudio){winterAudio.pause();winterAudio=null;}}
document.addEventListener('click',e=>{if(e.isTrusted&&e.target.closest?.('#nx-secret-protocol[data-open="true"] .nx-sp-unlock')&&!layer&&musicEnabled)playMusic(true);},true);
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopMusic();else if(layer&&musicEnabled)playMusic();});
document.addEventListener('pointerdown',e=>{if(e.isTrusted&&layer&&musicEnabled&&!musicRunning&&!e.target.closest?.('.nxw-music'))playMusic(true);},{passive:true,capture:true});

function setExpanded(v){expanded=Boolean(v);if(!panel)return;panel.querySelector('.nxw-content').hidden=!expanded;panel.classList.toggle('nxw-collapsed',!expanded);const h=panel.querySelector('.nxw-header');h.setAttribute('aria-expanded',String(expanded));h.setAttribute('aria-label',expanded?'Закрыть зимнее меню':'Открыть зимнее меню');}

const iconShapes={
 chat:'<path d="M12 14h30a7 7 0 0 1 7 7v13a7 7 0 0 1-7 7H25l-9 7v-7h-4a7 7 0 0 1-7-7V21a7 7 0 0 1 7-7Z" fill="#6d6ad2"/><g fill="#fff"><circle cx="17" cy="27" r="2"/><circle cx="27" cy="27" r="2"/><circle cx="37" cy="27" r="2"/></g>',
 image:'<rect x="7" y="16" width="44" height="31" rx="8" fill="#4590b6"/><path d="m8 39 13-13 9 10 8-7 12 12v4H8" fill="#d2ebff"/><circle cx="40" cy="24" r="4" fill="#ffdb8d"/>',
 math:'<rect x="13" y="12" width="32" height="39" rx="7" fill="#5b7db9"/><rect x="18" y="17" width="22" height="9" rx="2" fill="#c6f2ec"/><g fill="#fff"><rect x="19" y="31" width="7" height="7" rx="2"/><rect x="32" y="31" width="7" height="7" rx="2"/><rect x="19" y="41" width="7" height="6" rx="2"/><rect x="32" y="41" width="7" height="6" rx="2"/></g>',
 text:'<path d="M12 12h25l9 9v29H12z" fill="#dbeaf8"/><path d="M37 12v10h9" fill="#91bddc"/><path d="M19 30h20M19 37h20M19 44h13" stroke="#6885ae" stroke-width="2.7" stroke-linecap="round"/>',
 project:'<path d="M8 16h19l5 6h19v26H8z" fill="#d29b4a"/><path d="M8 26h43v23H8z" fill="#efbf73"/><path d="m18 44 12-17 12 17z" fill="#558b6e"/><circle cx="30" cy="27" r="2.5" fill="#fff0b5"/>',
 earn:'<rect x="9" y="22" width="40" height="27" rx="5" fill="#b64559"/><rect x="6" y="16" width="46" height="10" rx="4" fill="#dc6174"/><path d="M26 16h7v33h-7" fill="#f3cd7b"/><path d="M29 17C8 16 13 3 22 7l7 10c17-17 27-2 0 0" fill="none" stroke="#f3cd7b" stroke-width="4"/>',
 presentation:'<rect x="6" y="14" width="46" height="32" rx="6" fill="#5c8cae"/><rect x="10" y="18" width="38" height="24" rx="3" fill="#d6eafb"/><path d="M29 46v8M17 54h24" stroke="#6b8495" stroke-width="3"/><path d="m20 37 9-16 9 16z" fill="#45866a"/>'
};
const skinNodes=[];const hatArt="<svg viewBox=\"0 0 66 44\" aria-hidden=\"true\"><path d=\"M7 32Q8 10 26 5Q43-1 52 12L57 23Q44 13 40 14L43 32Z\" fill=\"#d82f46\" stroke=\"#ad2033\" stroke-width=\"1.5\"/><path d=\"M10 28Q29 23 48 30L48 35Q29 29 9 36Q5 34 10 28Z\" fill=\"#fff\" stroke=\"#d7e7ef\" stroke-width=\"1\"/><circle cx=\"56\" cy=\"24\" r=\"6.5\" fill=\"#fff\" stroke=\"#d7e7ef\" stroke-width=\"1\"/><path d=\"M15 22Q20 11 31 9\" fill=\"none\" stroke=\"#fa7782\" stroke-width=\"2.2\" stroke-linecap=\"round\"/></svg>";
function addArgoshaHats(){for(const orb of document.querySelectorAll('.nx-argosha-orb,.argosha-face,.argosha-mini-orb,.nx-argosha-face')){if(orb.querySelector('.nxw-argosha-hat'))continue;const hat=make('span','nxw-argosha-hat',orb);hat.setAttribute('aria-hidden','true');hat.innerHTML=hatArt;skinNodes.push(hat);}}
function skinFor(key){const k=key==='solve'?'math':key;return '<svg viewBox="0 0 58 58" aria-hidden="true"><rect x="1" y="1" width="56" height="56" rx="15" fill="#e1f3ff" stroke="#9fc5e2"/>'+(iconShapes[k]||iconShapes.project)+'<path d="M10 15Q17 5 24 11Q29 5 37 10Q44 8 49 15L49 19Q40 20 34 17Q26 20 19 17Q13 19 10 15" fill="#fff"/><path d="M49 4v11m-5-5h10m-9-4 8 8m0-8-8 8" stroke="#7ab5e0" stroke-width="1.5" stroke-linecap="round"/></svg>';}
function applySkins(){addArgoshaHats();for(const el of document.querySelectorAll('.tile[data-tool] .tile-top,.nx-eco-node b')){if(el.querySelector('.nxw-icon-art'))continue;const tile=el.closest('.tile[data-tool]'),node=el.closest('.nx-eco-node'),href=node?.getAttribute('href')||'';const key=tile?.dataset.tool||(/image/.test(href)?'image':/math/.test(href)?'math':/text/.test(href)?'text':/earn/.test(href)?'earn':/chat/.test(href)?'chat':'project');const art=make('span','nxw-icon-art',el);art.setAttribute('aria-hidden','true');art.innerHTML=skinFor(key);skinNodes.push(art);if(node){for(const c of el.childNodes){if(c.nodeType===3&&c.textContent.trim()){const wrap=document.createElement('span');wrap.className='nxw-old-icon';wrap.hidden=true;el.insertBefore(wrap,c);wrap.appendChild(c);skinNodes.push(wrap);break;}}}}}
function clearSkins(){for(const node of skinNodes.splice(0)){if(node.classList.contains('nxw-old-icon'))node.replaceWith(...node.childNodes);else node.remove();}}
function assistantOrigin(frame){try{const raw=frame.getAttribute('src')||frame.dataset.src||'';if(!raw)return null;const u=new URL(raw,location.href);return u.pathname==='/argosha/embed'&&(u.origin===location.origin||u.origin==='https://nexora-lobby.onrender.com'||u.origin==='https://nexora-lobby-yan12312.msk1.amvera.tech')?u.origin:null;}catch{return null;}}
function tellFrames(active){for(const frame of document.querySelectorAll('.nx-argosha-frame iframe,iframe[title*="Аргоша"]')){const origin=assistantOrigin(frame);if(origin)try{frame.contentWindow?.postMessage({type:'nx-winter-skin',active},origin);}catch{}}}
document.addEventListener('load',e=>{if(e.target?.tagName==='IFRAME')tellFrames(Boolean(layer));},true);
document.addEventListener('toggle',e=>{if(e.target?.matches?.('.nx-argosha-host')&&layer){addArgoshaHats();tellFrames(true);}},true);
window.addEventListener('message',e=>{if(e.data?.type!=='nx-winter-ready')return;for(const f of document.querySelectorAll('.nx-argosha-frame iframe,iframe[title*="Аргоша"]'))if(f.contentWindow===e.source&&assistantOrigin(f)===e.origin){tellFrames(Boolean(layer));break;}});

function enable(){
 if(layer||!allowed()||!document.body)return false;
 document.documentElement.classList.add('nxw-winter-active');rememberActive(true);applySkins();tellFrames(true);
 snow=0;snowmen=0;last=Date.now();expanded=false;
 layer=make('div','',document.body);layer.id='nxw-layer';layer.setAttribute('aria-hidden','true');vars(layer,{'--nxw-accent':profile[2],'--nxw-bank':'0px'});
 const lights=make('div','nxw-lights',layer),small=innerWidth<600;
 for(let i=0;i<(small?22:42);i++)vars(make('i','nxw-light',lights),{'--c':palette[i%5],'--delay':-(i%8)*.41+'s','--offset':(5+6*Math.sin(i*.27))+'px'});
 physics=snowPhysics(layer,collect);

 const sleigh=make('div','nxw-flyby',layer);sleigh.innerHTML='<svg viewBox="0 0 170 56" aria-hidden="true"><path d="M8 37h30m-20 8h32m8-10h22" stroke="#e9c473" stroke-width="2" stroke-linecap="round" opacity=".8"/><path d="M86 34q-5 10 5 13h49q12 0 14-8" fill="none" stroke="#edc46f" stroke-width="3" stroke-linecap="round"/><path d="M83 23h51l10-8-4 23H89z" fill="#be3547" stroke="#f3d18b" stroke-width="2"/><rect x="99" y="10" width="17" height="18" rx="3" fill="#4c8b74"/><path d="M106 10h4v18" stroke="#f4d68c" stroke-width="3"/><path d="M128 12q-7-10 5-11q8 1 11 13" fill="#c84051"/><circle cx="144" cy="13" r="3" fill="#fff"/><path d="M126 12h14v4h-14" fill="#fff"/><circle cx="132" cy="19" r="6" fill="#ffe4ca"/><path d="M128 22q6 8 10-1" fill="#fff"/></svg>';
 panel=make('aside','nxw-panel',document.body);panel.id='nxw-yard';panel.setAttribute('aria-label','Интерактивный снежный двор');vars(panel,{'--nxw-accent':profile[2]});
 const header=btn(panel,'❄','nxw-header');header.setAttribute('aria-label','Открыть зимнее меню');header.setAttribute('aria-expanded','false');panel.classList.add('nxw-collapsed');
 const content=make('div','nxw-content',panel);content.hidden=true;
 const tools=make('div','nxw-tools',content);
 const tractor=btn(tools,'Трактор','nxw-tractor');physics?.bindTractor?.(tractor);
 const man=btn(tools,'Снеговик','nxw-man-tool');physics?.bindSnowman?.(man,()=>setExpanded(false));
 const lavaMeter=make('div','nxw-lava-meter',content,'Лава: 0 / 100 кг');physics?.bindLavaMeter?.(lavaMeter);
 const settings=make('div','nxw-snow-speed',content),caption=make('label','nxw-snow-speed-caption',settings,'Скорость снегопада'),readout=make('output','nxw-snow-speed-value',settings),slider=make('input','nxw-snow-speed-slider',settings),number=make('input','nxw-snow-speed-number',settings);slider.type='range';slider.min='0';slider.max='3';slider.step='.25';slider.setAttribute('aria-label','Быстрая настройка скорости снегопада');number.type='number';number.min='0';number.step='any';number.inputMode='decimal';number.id='nxw-snow-speed-custom';caption.htmlFor=number.id;number.setAttribute('aria-label','Скорость снегопада без верхнего ограничения');number.placeholder='Любая скорость';let saved=1;try{saved=Number(localStorage.getItem('nxw-snow-speed')||1);}catch{}function adjust(value,fromNumber=false){const n=physics?.setSnowSpeed?.(value)??1;slider.value=String(Math.min(3,n));if(!fromNumber)number.value=String(n);readout.textContent=n.toLocaleString('ru-RU',{maximumFractionDigits:4})+'×';try{localStorage.setItem('nxw-snow-speed',String(n));}catch{}}adjust(saved);slider.addEventListener('input',()=>adjust(slider.value));number.addEventListener('input',()=>{if(number.value!==''&&Number.isFinite(Number(number.value))&&Number(number.value)>=0)adjust(number.value,true);});number.addEventListener('change',()=>adjust(number.value===''?saved:number.value));
 header.addEventListener('click',()=>{if(expanded)physics?.cancel?.();setExpanded(!expanded);});
 header.addEventListener('contextmenu',e=>{e.preventDefault();disable();});header.title='Зимнее меню. Удержание — выключить зимний режим.';
 const credit=make('a','nxw-track-credit',document.body,'We Wish You a Merry Christmas · Starlifter & Roots in Blue');credit.href='https://commons.wikimedia.org/wiki/File:We_Wish_You_a_Merry_Christmas_(2020)_-_Starlifter_and_Roots_in_Blue_-_United_States_Air_Force_Band_of_Mid-America.mp3';credit.hidden=true;credit.id='nxw-audio-credit';
 if(launcher){launcher.closest('.nxw-launcher').hidden=true;}update();playMusic();window.dispatchEvent(new Event('nexora:winter:opened'));return true;
}
function disable(preserve=false){
 if(preserve!==true)rememberActive(false);const wasActive=Boolean(layer);stopMusic();document.documentElement.classList.remove('nxw-winter-active','nxw-lava-active');clearSkins();tellFrames(false);
 if(interval){clearInterval(interval);interval=0;}if(physics){physics.stop();physics=null;}if(layer){layer.remove();layer=null;}if(panel){panel.remove();panel=null;}document.getElementById('nxw-audio-credit')?.remove();if(launcher){launcher.closest('.nxw-launcher').hidden=false;launcher.textContent='❄';launcher.setAttribute('aria-expanded','false');}
 if(wasActive)window.dispatchEvent(new Event('nexora:winter:closed'));
}
function init(){
 if(!document.body||document.getElementById('nxw-style'))return;
 const style=make('style','',document.head||document.documentElement);style.id='nxw-style';style.textContent=css+"\n/* Temporary volcanic skin. No permanent changes to user theme or page contents. */\n:root.nxw-winter-active.nxw-lava-active{color-scheme:dark;background:#1c100e!important}\n:root.nxw-winter-active.nxw-lava-active body{background:radial-gradient(ellipse at 50% 100%,#642717 0%,#2b1915 38%,#171214 84%)!important;color:#ffe9d7!important}\n:root.nxw-winter-active.nxw-lava-active body :is(.tile[data-tool],.plan-card,.plan,.phone-tile,.tariff,.nxqp-card,.card,.panel:not(.nxw-panel),.composer-shell,.nx-project-hero,.generator .form,#nx-secret-protocol,.nx-eco-node){\n background-color:#291a16!important;background-image:radial-gradient(ellipse at 12% 4%,#b54a222e 0%,transparent 48%),radial-gradient(ellipse at 95% 100%,#f3762a32 0%,transparent 38%),linear-gradient(155deg,#3a251f 0%,#201719 46%,#38221c 75%,#170f10 100%)!important;\n color:#ffe9d7!important;border-color:#bd623a!important;box-shadow:inset 0 1px 0 #ffb26a8c,inset 0 -4px 16px #170b09bb,0 0 0 1px #e2572226,0 4px 18px #ce4b2229!important;\n}\n:root.nxw-winter-active.nxw-lava-active body :is(.tile[data-tool],.phone-tile,.nxqp-card) :is(.tile-top,.tile-image,.tile-art){filter:sepia(.8) saturate(1.35) brightness(.66)!important;outline-color:#e27641!important}\n:root.nxw-winter-active.nxw-lava-active body :is(h1,h2,h3,h4,h5,h6,strong,b,label,summary){color:#fff0df!important;text-shadow:0 1px 3px #1e100c}\n:root.nxw-winter-active.nxw-lava-active body :is(p,small,.muted,.caption,.subtitle,.description,.tile-desc,.plan-note){color:#e8c2aa!important}\n:root.nxw-winter-active.nxw-lava-active body :is(a){color:#ffcb90!important}\n:root.nxw-winter-active.nxw-lava-active body :is(header,footer,.site-footer,.footer,.topbar,.nav-bar,.navbar,.bottom-nav){background-color:#261916!important;border-color:#71402b!important;color:#f9d9bf!important}\n:root.nxw-winter-active.nxw-lava-active body :is(button,.btn,[role=\"button\"],input[type=\"submit\"]):not(:disabled){background-color:#52291d!important;background-image:linear-gradient(155deg,#97451f,#482319)!important;border-color:#ec8b4b!important;color:#fff2db!important}\n:root.nxw-winter-active.nxw-lava-active body :is(input:not([type=\"checkbox\"]):not([type=\"radio\"]):not([type=\"range\"]),textarea,select,[contenteditable=\"true\"]){background-color:#221616!important;color:#fff0df!important;border-color:#a85934!important}\n:root.nxw-winter-active.nxw-lava-active body :is(input,textarea)::placeholder{color:#c4a394!important}\n:root.nxw-winter-active.nxw-lava-active body :is(.nxw-panel,.nxw-launcher,.argosha-launcher){background:#321f19!important;color:#ffdfbc!important;border-color:#ef9251!important}\n:root.nxw-winter-active.nxw-lava-active .nxw-roof-snow .nxw-card-snow{filter:sepia(.9) saturate(1.1) brightness(.73)}\n:root.nxw-winter-active.nxw-lava-active #nxw-layer .nxw-light{background:#ffad51!important;box-shadow:0 0 7px #ff642d!important}\n:root.nxw-winter-active.nxw-lava-active #nxw-layer .nxw-lava{background:linear-gradient(#ffe3a5,#ff8c32 30%,#c32e12 75%,#5e170d)!important;box-shadow:0 -3px 18px #ff681d!important}\n:root.nxw-winter-active.nxw-lava-active #nxw-layer .nxw-eruption{background:radial-gradient(ellipse at 50% 48%,transparent 40%,rgba(140,45,12,.08) 70%,rgba(91,25,6,.35) 100%),linear-gradient(0deg,rgba(255,105,20,.16),transparent 50%,rgba(101,31,10,.10));box-shadow:inset 0 0 55px rgba(241,90,16,.32)}\n#nxw-layer .nxw-eruption-notice{top:9%;font-variant-numeric:tabular-nums}\n";
 void refreshAccess().then(()=>{if(restoreActive()&&allowed()&&!layer)enable();});if(document.getElementById('nx-secret-protocol'))return;
 const dock=make('div','nxw-launcher',document.body);
 launcher=btn(dock,'❄','nxw-launch');launcher.setAttribute('aria-label','Открыть зимнее меню');launcher.setAttribute('aria-expanded','false');
 const form=make('form','nxw-code',dock);form.hidden=true;
 const label=make('p','',form,'Войдите в NEXORA, оплатите доступ или примените промокод в лобби.');
 const buyLink=make('a','nxw-small',form,'Купить ранний доступ · 149 ₽');buyLink.href='https://nexora-lobby.onrender.com/#nx-secret-protocol';const apply=btn(form,'Перейти в лобби','nxw-small');apply.type='submit';const message=make('p','',form);message.setAttribute('role','status');
 launcher.addEventListener('click',async e=>{if(!e.isTrusted)return;await refreshAccess();if(layer){setExpanded(!expanded);return;}form.hidden=!form.hidden;launcher.setAttribute('aria-expanded',String(!form.hidden));if(!form.hidden&&allowed()){form.hidden=true;enable();setExpanded(true);}});
 form.addEventListener('submit',e=>{e.preventDefault();location.assign('https://nexora-lobby.onrender.com/#nx-secret-protocol');});
}
window.NexoraWinter2026={enable,disable,refreshAccess,isActive:()=>Boolean(layer)};
document.addEventListener('visibilitychange',()=>{if(!document.hidden)void refreshAccess();});window.addEventListener('pagehide',()=>disable(true));window.addEventListener('pageshow',e=>{if(e.persisted&&restoreActive())void refreshAccess().then(()=>{if(allowed())enable();});});
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
