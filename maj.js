// Service worker : appli disponible tout de suite (cache) ; une nouvelle version s'installe en arrière-plan,
// puis un bandeau propose de l'utiliser. On vérifie les mises à jour à l'ouverture et à chaque retour dans l'appli.
if('serviceWorker' in navigator)window.addEventListener('load',async()=>{
  let reg;try{reg=await navigator.serviceWorker.register('sw.js')}catch(e){return}
  let accepted=false;
  const show=worker=>{
    if(document.getElementById('sw-update'))return;
    const bar=document.createElement('button');
    bar.id='sw-update';bar.type='button';
    bar.textContent='Nouvelle version disponible · toucher pour la charger';
    bar.style.cssText='position:fixed;left:50%;bottom:calc(76px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:9999;max-width:92vw;padding:12px 18px;border:0;border-radius:999px;background:#a60f24;color:#fff;font:600 14px system-ui,sans-serif;box-shadow:0 6px 20px rgba(0,0,0,.25);cursor:pointer';
    bar.onclick=()=>{accepted=true;bar.textContent='Chargement…';worker.postMessage('skipWaiting')};
    document.body.appendChild(bar);
  };
  const watch=worker=>worker&&worker.addEventListener('statechange',()=>{if(worker.state==='installed'&&navigator.serviceWorker.controller)show(worker)});
  if(reg.waiting&&navigator.serviceWorker.controller)show(reg.waiting);
  watch(reg.installing);
  reg.addEventListener('updatefound',()=>watch(reg.installing));
  navigator.serviceWorker.addEventListener('controllerchange',()=>{if(accepted)location.reload()});
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')reg.update().catch(()=>{})});
});
