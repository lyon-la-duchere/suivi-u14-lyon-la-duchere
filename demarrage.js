// Chargé avant tout le reste : journal des erreurs, thème et garde-fous. Aucun script dans index.html : la page les refuse (Content-Security-Policy).
// Journal des erreurs : chaque plantage de l'appli est envoyé à Supabase (table client_errors, lisible par les
// administrateurs). 5 erreurs au plus par ouverture ; jamais le contenu saisi, ni l'adresse complète (liens à jeton).
(()=>{const seen=new Set();let count=0;const ignore=/^Script error\.?$|Failed to fetch|Load failed|NetworkError|network error|AbortError|ResizeObserver loop/i;
const report=(message,source,line,col,stack)=>{try{const text=String(message||'').slice(0,500);if(!text||ignore.test(text)||count>=5)return;const key=text+'|'+line;if(seen.has(key))return;seen.add(key);count++;
const row={message:text,source:String(source||'').split('?')[0].slice(0,300),line:Number.isFinite(line)?line:null,col:Number.isFinite(col)?col:null,stack:String(stack||'').slice(0,2000),page:location.pathname.slice(0,120),user_agent:navigator.userAgent.slice(0,300),app_version:((document.querySelector('script[src*="secure-app.js"]')||{}).src||'').split('v=')[1]||''};
let tries=0;const send=()=>{const c=window.WellnessRuntime&&window.WellnessRuntime.client;if(c)c.from('client_errors').insert(row).then(()=>{},()=>{});else if(++tries<10)setTimeout(send,3000)};send()}catch(e){}};
window.addEventListener('error',e=>{if(e.target&&e.target!==window)return;report(e.message,e.filename,e.lineno,e.colno,e.error&&e.error.stack)});
window.addEventListener('unhandledrejection',e=>{const r=e.reason;report(r&&r.message||String(r),'promesse',null,null,r&&r.stack)});})();
window.WellnessAdminReady=false;window.WellnessPlayerReady=false;
document.addEventListener('submit',event=>{
	if(event.target.id==='admin-login'&&!window.WellnessAdminReady){event.preventDefault();event.stopImmediatePropagation();const message=document.querySelector('#login-error');if(message)message.textContent='Console sécurisée indisponible. Recharge la page.'}
	if(event.target.id==='player-questionnaire'&&!window.WellnessPlayerReady){event.preventDefault();event.stopImmediatePropagation();const message=document.querySelector('#player-message');if(message)message.textContent='Questionnaire pas encore chargé. Réessaie dans un instant.'}
},true);
// Thème sombre posé dès l'ouverture, pour éviter un éclair blanc.
try{const {theme}=JSON.parse(localStorage.getItem('suivi-affichage'))||{};if(theme==='dark'||(theme==='auto'&&matchMedia('(prefers-color-scheme: dark)').matches))document.documentElement.classList.add('theme-dark')}catch(e){}
